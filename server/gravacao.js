// Gravação de reunião (estilo Craig). O SFU grava a voz de cada pessoa numa faixa própria;
// aqui fica quem está na call, quem falou quando (pelo indicador de voz do app) e o envio
// do .zip final pro canal de texto escolhido.
import { randomBytes } from 'node:crypto';

export const MAX_GRAVACAO_MS = 6 * 60 * 60 * 1000;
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

export function criarGravacoes({ secret, sfuUrl, publicar, avisar, log = console }) {
  const ativas = new Map(); // canal de voz -> gravação

  async function sfu(corpo, resposta = false) {
    const res = await fetch(`${sfuUrl}/gravar`, {
      method: 'POST', headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo), signal: AbortSignal.timeout(resposta ? 120000 : 5000)
    });
    if (!res.ok) throw new Error((await res.text().catch(() => '')).trim() || `SFU respondeu ${res.status}`);
    return resposta ? Buffer.from(await res.arrayBuffer()) : null;
  }

  const chave = (socketId, user) => user.accessId || socketId;
  function anotarEntrada(rec, socketId, user, agora) {
    const k = chave(socketId, user);
    rec.sockets.set(socketId, k);
    let p = rec.pessoas.get(k);
    if (!p) rec.pessoas.set(k, p = { nome: user.name || 'Pessoa', presencas: [], falas: [], dentroDesde: null, falando: null });
    p.nome = user.name || p.nome;
    p.dentroDesde ??= agora;
    return { [socketId]: { chave: k, nome: p.nome } };
  }

  function estado(channelId) {
    const rec = ativas.get(channelId);
    return rec ? { startedAt: rec.inicio, by: rec.porNome, pending: Boolean(rec.parando) } : null;
  }

  async function iniciar({ channel, textChannelId, user, socketId, base }) {
    if (!secret) throw new Error('A gravação só funciona na sala com servidor de mídia.');
    if (ativas.has(channel.id)) throw new Error('Essa call já está sendo gravada.');
    const agora = Date.now();
    const rec = { id: randomBytes(12).toString('hex'), channelId: channel.id, canalNome: channel.name, textChannelId,
      inicio: agora, porNome: user.name || 'Alguém', base, pessoas: new Map(), sockets: new Map(), iniciando: true };
    const pessoas = {};
    for (const [id, u] of channel.users) Object.assign(pessoas, anotarEntrada(rec, id, u, agora));
    ativas.set(channel.id, rec);
    try {
      await sfu({ acao: 'iniciar', id: rec.id, canal: channel.id, pessoas });
    } catch (err) {
      if (ativas.get(channel.id) === rec) ativas.delete(channel.id);
      log.error('⚠️ [Gravação] O SFU não começou a gravar:', err.message);
      throw new Error('O servidor de mídia não conseguiu começar a gravar.');
    }
    rec.iniciando = false;
    if (!rec.sockets.size) {
      parar(channel.id, 'Parou sozinha quando todo mundo saiu da call.');
      return rec;
    }
    // Quem entrou enquanto o SFU respondia.
    const atrasados = Object.fromEntries([...rec.sockets].filter(([id]) => !pessoas[id]).map(([id, k]) => [id, { chave: k, nome: rec.pessoas.get(k).nome }]));
    if (Object.keys(atrasados).length) sfu({ acao: 'pessoas', id: rec.id, pessoas: atrasados }).catch(() => {});
    rec.limite = setTimeout(() => parar(channel.id, 'Parou sozinha no limite de 6 horas.'), MAX_GRAVACAO_MS);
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

  async function parar(channelId, motivo) {
    const rec = ativas.get(channelId);
    if (!rec || rec.parando || rec.iniciando) return false;
    rec.parando = true;
    clearTimeout(rec.limite);
    const fim = Date.now();
    avisar(channelId, { channelId, estado: 'salvando', por: rec.porNome });
    const texto = textoDaGravacao(rec, fim, motivo);
    let zip = null;
    try {
      zip = await sfu({ acao: 'parar', id: rec.id, extras: { 'quem-falou.txt': texto } }, true);
    } catch (err) {
      log.error('⚠️ [Gravação] Não consegui buscar a gravação no SFU:', err.message);
    }
    ativas.delete(channelId);
    let ok = false;
    if (zip?.length) {
      try { ok = publicar(rec, zip, { nome: nomeDoZip(rec), duracao: duracao(fim - rec.inicio) }); }
      catch (err) { log.error('⚠️ [Gravação] Não consegui guardar o arquivo:', err.message); }
    }
    avisar(channelId, { channelId, estado: ok ? 'salva' : 'falhou', por: rec.porNome });
    return ok;
  }

  return { estado, iniciar, entrou, falando, saiu, parar, ativas };
}
