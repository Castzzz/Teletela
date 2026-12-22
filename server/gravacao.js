// Gravação de reunião (estilo Craig). O SFU grava a voz de cada pessoa numa faixa própria;
// aqui fica quem está na call, quem falou quando (pelo indicador de voz do app) e o envio
// do .zip final pro canal de texto escolhido.
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

// Header torto não pode derrubar uma gravação que já foi baixada.
export function textoDoHeader(valor) {
  const texto = valor.replace(/\+/g, ' ');
  try { return decodeURIComponent(texto); } catch { return texto; }
}

export const MAX_GRAVACAO_MS = 12 * 60 * 60 * 1000;
// Voz a 64 kbps ≈ 29 MB por pessoa por hora falando sem parar: 12 h com 10 pessoas ainda cabe. Acima disso é erro, não reunião.
export const MAX_ZIP_BYTES = 4 * 1024 ** 3;
const RENOVAR_MS = 20000; // o SFU descarta gravação sem renovação em 90 s
const TOLERANCIA_INICIO_MS = 15000;
const MAX_TEXTO_BYTES = 8 * 1024 * 1024; // metade do limite do pedido no SFU
const FUSO = 'America/Sao_Paulo';

const relogio = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':');
};
const duracao = (ms) => {
  const min = Math.round(ms / 60000);
  return min < 1 ? `${Math.max(1, Math.round(ms / 1000))} s` : min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
};
const dataHora = (ms) => new Date(ms).toLocaleString('pt-BR', { timeZone: FUSO, dateStyle: 'short', timeStyle: 'short' });
export const nomeDoZip = (rec) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(rec.inicio).map(({ type, value }) => [type, value]));
  return `reuniao-${p.year}-${p.month}-${p.day}-${p.hour}h${p.minute}.zip`;
};

// Junta falas com pausa curta (respiração) e ignora estalos do detector de voz.
function falasDe(pessoa, fim) {
  const trechos = pessoa.falando != null ? [...pessoa.falas, [pessoa.falando, fim]] : pessoa.falas;
  const juntas = [];
  for (const [ini, ate] of trechos) {
    const ultima = juntas.at(-1);
    if (ultima && ini - ultima[1] < 2000) ultima[1] = Math.max(ultima[1], ate);
    else juntas.push([ini, ate]);
  }
  return juntas.filter(([ini, ate]) => ate - ini >= 700);
}

export function textoDaGravacao(rec, fim, motivo) {
  const pessoas = [...rec.pessoas.values()];
  const presencas = pessoas.map(p => {
    const trechos = p.dentroDesde != null ? [...p.presencas, [p.dentroDesde, fim]] : p.presencas;
    return `- ${p.nome}: ${trechos.map(([a, b]) => `${relogio(a - rec.inicio)}–${relogio(b - rec.inicio)}`).join(', ')}`;
  });
  const falas = pessoas.flatMap(p => falasDe(p, fim).map(([a, b]) => ({ a, b, nome: p.nome }))).sort((x, y) => x.a - y.a);
  return [
    'Reunião gravada no Teletela',
    `Canal: ${rec.canalNome}`,
    `Quando: ${dataHora(rec.inicio)} até ${dataHora(fim)} (${duracao(fim - rec.inicio)})`,
    `Gravada por: ${rec.porNome}. ${motivo}`,
    '',
    'Uma faixa de áudio por pessoa (o nome do arquivo diz quem fala). Todas começam no mesmo',
    'instante, então dá pra abrir juntas no Audacity ou transcrever cada uma separada.',
    '',
    'Quem estava na call:',
    ...presencas,
    '',
    'Quem falou quando (pelo indicador de voz do app, aproximado):',
    ...(falas.length ? falas.map(f => `${relogio(f.a - rec.inicio)}  ${f.nome} (${duracao(f.b - f.a)})`) : ['(ninguém falou)']),
    ''
  ].join('\n');
}

// publicar(rec, arquivo, info) guarda o zip já baixado ({ caminho, tamanho, incompleta }) e
// devolve 'salva' | 'sem-destino'; espaco(tamanho) diz se cabe; pastaTemp recebe o download.
export function criarGravacoes({ secret, sfuUrl, publicar, avisar, espaco = () => true, pastaTemp, log = console }) {
  const ativas = new Map(); // canal de voz -> gravação

  async function pedir(corpo, timeout = 5000) {
    const res = await fetch(`${sfuUrl}/gravar`, {
      method: 'POST', headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo), signal: AbortSignal.timeout(timeout)
    });
    if (!res.ok) throw Object.assign(new Error((await res.text().catch(() => '')).trim() || `SFU respondeu ${res.status}`), { status: res.status });
    return res;
  }
  const sfu = async corpo => { await pedir(corpo); };

  // O zip vai do SFU direto pro disco (nunca inteiro na memória), com o tamanho conferido.
  async function baixar(rec, extras) {
    const res = await pedir({ acao: 'parar', id: rec.id, extras }, 10 * 60 * 1000);
    const tamanho = Number(res.headers.get('content-length'));
    if (!Number.isFinite(tamanho) || tamanho <= 0 || tamanho > MAX_ZIP_BYTES) {
      await res.body?.cancel();
      throw new Error(`tamanho inválido (${res.headers.get('content-length')})`);
    }
    if (!espaco(tamanho)) {
      await res.body?.cancel();
      throw Object.assign(new Error('sem espaço no servidor'), { semEspaco: true });
    }
    fs.mkdirSync(pastaTemp, { recursive: true });
    const caminho = path.join(pastaTemp, `.parcial-${rec.id}`);
    let recebidos = 0;
    const contar = new Transform({ transform(pedaco, _enc, feito) {
      recebidos += pedaco.length;
      feito(recebidos > tamanho ? new Error('o SFU mandou mais do que avisou') : null, pedaco);
    } });
    try {
      await pipeline(Readable.fromWeb(res.body), contar, fs.createWriteStream(caminho, { flags: 'wx', mode: 0o600 }));
      if (recebidos !== tamanho) throw new Error(`chegaram ${recebidos} de ${tamanho} bytes`);
    } catch (err) {
      fs.rmSync(caminho, { force: true });
      throw err;
    }
    const problema = res.headers.get('x-gravacao-incompleta');
    return { caminho, tamanho, incompleta: problema ? textoDoHeader(problema) : '' };
  }

  // Renova a licença das gravações no SFU e descobre as que ele perdeu (reiniciou).
  async function renovar() {
    if (!secret) return;
    const ids = [...ativas.values()].map(r => r.id);
    let existem;
    try { existem = new Set((await (await pedir({ acao: 'manter', ids })).json()).ativas || []); }
    catch { return; } // SFU fora do ar: a próxima rodada descobre se ele voltou sem a gravação
    const agora = Date.now();
    for (const [channelId, rec] of ativas) {
      if (existem.has(rec.id) || rec.iniciando || rec.parando || agora - rec.inicio < TOLERANCIA_INICIO_MS) continue;
      log.error(`⚠️ [Gravação] O SFU perdeu a gravação de ${rec.canalNome}.`);
      clearTimeout(rec.limite);
      ativas.delete(channelId);
      avisar(channelId, { channelId, estado: 'perdida', por: rec.porNome });
    }
  }
  // Na largada, a lista vazia faz o SFU descartar o que sobrou de um server.js anterior.
  if (secret) {
    renovar();
    setInterval(renovar, RENOVAR_MS).unref?.();
  }

  const chave = (socketId, user) => user.accessId || socketId;
  function anotarEntrada(rec, socketId, user, agora) {
    const k = chave(socketId, user);
    rec.sockets.set(socketId, k);
    let p = rec.pessoas.get(k);
    if (!p) rec.pessoas.set(k, p = { nome: user.name || 'Pessoa', presencas: [], falas: [], dentroDesde: null, falando: null });
    p.nome = user.name || p.nome;
    p.dentroDesde ??= agora;
    // Quem já estava falando quando a gravação começou (ou entrou falando) conta desde agora.
    if (user.isSpeaking) p.falando ??= agora;
    return { [socketId]: { chave: k, nome: p.nome } };
  }

  function estado(channelId) {
    const rec = ativas.get(channelId);
    return rec ? { startedAt: rec.inicio, by: rec.porNome, pending: Boolean(rec.parando || rec.pararDepois), textChannelId: rec.textChannelId } : null;
  }

  async function iniciar({ channel, textChannel, user, base }) {
    if (!secret) throw new Error('A gravação só funciona na sala com servidor de mídia.');
    if (ativas.has(channel.id)) throw new Error('Essa call já está sendo gravada.');
    if (!espaco(0)) throw new Error('O servidor está sem espaço para guardar gravações agora.');
    const agora = Date.now();
    // Guarda o próprio objeto do canal de texto e quem começou: na hora de publicar, o canal
    // tem que ser o mesmo (não um recriado com o mesmo nome) e a pessoa ainda poder escrever nele.
    const rec = { id: randomBytes(12).toString('hex'), channelId: channel.id, canalNome: channel.name,
      textChannelId: textChannel.id, textChannel, autor: user,
      inicio: agora, porNome: user.name || 'Alguém', base, pessoas: new Map(), sockets: new Map(), iniciando: true };
    const pessoas = {};
    for (const [id, u] of channel.users) Object.assign(pessoas, anotarEntrada(rec, id, u, agora));
    ativas.set(channel.id, rec);
    try {
      await sfu({ acao: 'iniciar', id: rec.id, canal: channel.id, pessoas });
    } catch (err) {
      if (ativas.get(channel.id) === rec) ativas.delete(channel.id);
      renovar(); // se o SFU começou mas a resposta se perdeu, ele descarta na hora
      log.error('⚠️ [Gravação] O SFU não começou a gravar:', err.message);
      throw new Error('O servidor de mídia não conseguiu começar a gravar.');
    }
    rec.iniciando = false;
    // Pediram pra parar (ou todo mundo saiu) enquanto o SFU respondia.
    if (rec.pararDepois || !rec.sockets.size) {
      finalizar(rec, rec.pararDepois || 'Parou sozinha quando todo mundo saiu da call.');
      return rec;
    }
    // Quem entrou enquanto o SFU respondia.
    const atrasados = Object.fromEntries([...rec.sockets].filter(([id]) => !pessoas[id]).map(([id, k]) => [id, { chave: k, nome: rec.pessoas.get(k).nome }]));
    if (Object.keys(atrasados).length) sfu({ acao: 'pessoas', id: rec.id, pessoas: atrasados }).catch(() => {});
    rec.limite = setTimeout(() => parar(channel.id, 'Parou sozinha no limite de 12 horas.'), MAX_GRAVACAO_MS);
    rec.limite.unref?.();
    avisar(channel.id, { channelId: channel.id, estado: 'gravando', por: rec.porNome });
    return rec;
  }

  function entrou(channelId, socketId, user) {
    const rec = ativas.get(channelId);
    if (!rec || rec.parando) return;
    const pessoas = anotarEntrada(rec, socketId, user, Date.now());
    if (!rec.iniciando) sfu({ acao: 'pessoas', id: rec.id, pessoas }).catch(err => log.error('⚠️ [Gravação] Não avisei o SFU de quem entrou:', err.message));
  }

  function falando(channelId, socketId, sim) {
    const rec = ativas.get(channelId);
    const p = rec && rec.pessoas.get(rec.sockets.get(socketId));
    if (!p) return;
    const agora = Date.now();
    if (sim) p.falando ??= agora;
    else if (p.falando != null) { p.falas.push([p.falando, agora]); p.falando = null; }
  }

  function saiu(channelId, socketId, restantes) {
    const rec = ativas.get(channelId);
    if (!rec) return;
    const k = rec.sockets.get(socketId);
    rec.sockets.delete(socketId);
    const p = rec.pessoas.get(k);
    // A mesma pessoa pode estar com outro aparelho ainda na call.
    if (p && ![...rec.sockets.values()].includes(k)) {
      const agora = Date.now();
      if (p.falando != null) { p.falas.push([p.falando, agora]); p.falando = null; }
      if (p.dentroDesde != null) { p.presencas.push([p.dentroDesde, agora]); p.dentroDesde = null; }
    }
    if (restantes === 0) parar(channelId, 'Parou sozinha quando todo mundo saiu da call.');
  }

  // Devolve true se o pedido foi aceito (parando agora ou assim que o SFU confirmar o início).
  function parar(channelId, motivo) {
    const rec = ativas.get(channelId);
    if (!rec || rec.parando || rec.pararDepois) return false;
    if (rec.iniciando) { rec.pararDepois = motivo; return true; }
    finalizar(rec, motivo);
    return true;
  }

  async function finalizar(rec, motivo) {
    const channelId = rec.channelId;
    rec.parando = true;
    clearTimeout(rec.limite);
    const fim = Date.now();
    avisar(channelId, { channelId, estado: 'salvando', por: rec.porNome });
    let texto = textoDaGravacao(rec, fim, motivo);
    // O SFU aceita até 16 MiB no pedido de parar; o áudio vale mais que a lista de falas.
    if (Buffer.byteLength(texto) > MAX_TEXTO_BYTES) {
      texto = Buffer.from(texto).subarray(0, MAX_TEXTO_BYTES).toString().replace(/\n[^\n]*$/, '')
        + '\n(… a lista de quem falou quando era grande demais e foi cortada aqui)\n';
    }
    let arquivo = null, estadoFinal = 'falhou';
    try {
      arquivo = await baixar(rec, { 'quem-falou.txt': texto }).catch(err => {
        // Pedido recusado (a gravação continua lá): tenta de novo só com o áudio.
        if (err.status !== 400) throw err;
        log.error('⚠️ [Gravação] O SFU recusou o quem-falou.txt; parando só com o áudio.');
        return baixar(rec, { 'quem-falou.txt': `Reunião gravada no Teletela (${rec.canalNome}). A lista de quem falou quando não coube.\n` });
      });
    } catch (err) {
      if (err.semEspaco) estadoFinal = 'sem-espaco';
      log.error('⚠️ [Gravação] Não consegui buscar a gravação no SFU:', err.message);
    }
    if (ativas.get(channelId) === rec) ativas.delete(channelId);
    if (arquivo) {
      try {
        const r = publicar(rec, arquivo, { nome: nomeDoZip(rec), duracao: duracao(fim - rec.inicio) });
        estadoFinal = r === 'salva' && arquivo.incompleta ? 'incompleta' : r;
      } catch (err) {
        log.error('⚠️ [Gravação] Não consegui guardar o arquivo:', err.message);
      } finally {
        fs.rmSync(arquivo.caminho, { force: true }); // publicar move o arquivo; se falhou, limpa
      }
    }
    avisar(channelId, { channelId, estado: estadoFinal, por: rec.porNome, incompleta: arquivo?.incompleta || '' });
    return estadoFinal;
  }

  return { estado, iniciar, entrou, falando, saiu, parar, ativas, renovar };
}
