// Placar por temporada (a mesma do Seu cassino) e semanal (zera segunda 00h de Brasília).
// Guarda em placar.json no diretório de dados o total apostado, o que voltou nos jogos, o lucro
// das rodadas vencidas, a maior sorte (quantas vezes a aposta voltou) e a renda do Seu cassino por conta. Guarda também o pódio
// de cada temporada que acabou (as medalhas do perfil e a coroa do campeão).
import fs from 'node:fs';
import path from 'node:path';

const diaBrasilia = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// Segunda-feira (AAAA-MM-DD) da semana de `ms` no horário de Brasília.
export function semanaDe(ms = Date.now()) {
  const [ano, mes, dia] = diaBrasilia.format(ms).split('-').map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  const deslocamento = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - deslocamento);
  return d.toISOString().slice(0, 10);
}

// Só a temporada 1: lucro nos jogos (pago - apostado) + 5% do apostado + ganho do cassino, arredondado.
export function calcularPontos({ apostado = 0, pago = 0, cassino = 0 } = {}) {
  return Math.round((pago - apostado) + apostado * 0.05 + cassino);
}

// Da temporada 2 em diante são três partes de até 1.000 pontos, sempre contra o melhor da lista.
// A raiz é o freio: ganhar 4× mais vale o dobro, e quem só gira dinheiro não dispara.
export const PARTES = { renda: 'cassino', ganhos: 'ganhos', sorte: 'sorte' };
export function pontuar(registros) {
  const topo = Object.fromEntries(Object.values(PARTES).map(campo => [campo, Math.max(0, ...registros.map(r => r[campo] || 0))]));
  return registros.map(r => {
    const partes = Object.fromEntries(Object.entries(PARTES).map(([nome, campo]) =>
      [nome, topo[campo] ? Math.round(1000 * Math.sqrt((r[campo] || 0) / topo[campo])) : 0]));
    return { partes, pontos: partes.renda + partes.ganhos + partes.sorte };
  });
}

// Entre amigos dá pra combinar quem ganha e passar os mesmos coins de um pro outro. Poker e xadrez
// contam mesmo assim (decisão do dono).
const SEM_RANKING = new Set(['vinte-amigos', 'apostas', 'xadrez-palpite']);

// Sorte = quantas vezes a aposta voltou, em centésimos (350 = 3,5×), pra carteira cheia não decidir.
// Abaixo da aposta mínima não vale, senão bastava girar de 5 em 5. O Chefão do xadrez paga 1 milhão
// de vezes a entrada e não é sorte: conta só nos ganhos.
export const SORTE_MIN = 100;
const SEM_SORTE = new Set(['xadrez-bot']);

const PARTICIPOU = 1; // só a primeira temporada deu medalha pra quem participou

const ehObjeto = v => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const registroValido = r => ehObjeto(r)
  && Number.isSafeInteger(r.apostado) && r.apostado >= 0
  && Number.isSafeInteger(r.pago) && r.pago >= 0
  && Number.isSafeInteger(r.cassino) && r.cassino >= 0;
const inteiro = n => (Number.isSafeInteger(n) && n >= 0 ? n : 0);

function carregarPeriodos(origem) {
  const destino = new Map();
  for (const [periodo, contas] of Object.entries(origem)) {
    if (!ehObjeto(contas)) continue;
    const mapa = new Map();
    for (const [chave, r] of Object.entries(contas)) {
      if (!registroValido(r)) continue;
      mapa.set(chave, { apostado: r.apostado, pago: r.pago, cassino: r.cassino, ganhos: inteiro(r.ganhos), sorte: inteiro(r.sorte) });
    }
    if (mapa.size) destino.set(periodo, mapa);
  }
  return destino;
}

export class PlacarStore {
  constructor(diretorio = '', { agora = Date.now, temporada = () => 1, contas = () => null, nomeDe = () => '' } = {}) {
    this.agora = agora;
    this.temporada = temporada;
    this.contas = contas;
    this.nomeDe = nomeDe;
    this.arquivo = diretorio ? path.join(diretorio, 'placar.json') : null;
    this.temporadas = new Map();
    this.semanas = new Map();
    this.premios = {};  // temporada -> { podio: [1º, 2º, 3º], participou: [] }, congelado quando ela acaba
    this.campeao = null; // conta que venceu a temporada passada: usa a coroa até a próxima virada
    if (!this.arquivo || !fs.existsSync(this.arquivo)) return;
    const dados = JSON.parse(fs.readFileSync(this.arquivo, 'utf8'));
    if (dados.version !== 1 || !ehObjeto(dados.temporadas) || !ehObjeto(dados.semanas)) {
      throw new Error('Placar inválido. Restaure o backup.');
    }
    this.temporadas = carregarPeriodos(dados.temporadas);
    this.semanas = carregarPeriodos(dados.semanas);
    const chaves = v => (Array.isArray(v) ? v.filter(k => typeof k === 'string' && k) : []);
    for (const [t, p] of Object.entries(ehObjeto(dados.premios) ? dados.premios : {})) {
      if (ehObjeto(p)) this.premios[t] = { podio: chaves(p.podio).slice(0, 3), participou: chaves(p.participou) };
    }
  }

  semanaAtual() {
    return semanaDe(this.agora());
  }

  pegarRegistro(periodos, chavePeriodo, chave) {
    let mapa = periodos.get(chavePeriodo);
    if (!mapa) {
      mapa = new Map();
      periodos.set(chavePeriodo, mapa);
    }
    let reg = mapa.get(chave);
    if (!reg) {
      reg = { apostado: 0, pago: 0, cassino: 0, ganhos: 0, sorte: 0 };
      mapa.set(chave, reg);
    }
    return reg;
  }

  // Registra o acerto de uma rodada/jogada (quanto saiu em aposta e quanto voltou).
  registrarJogo(chave, jogo, apostado, pago) {
    if (typeof chave !== 'string' || !chave) return;
    const a = Math.round(Number(apostado) || 0);
    const p = Math.round(Number(pago) || 0);
    if (a < 0 || p < 0 || (!a && !p)) return;
    const temp = String(this.temporada());
    const sem = this.semanaAtual();
    for (const [mapa, periodo] of [[this.temporadas, temp], [this.semanas, sem]]) {
      const reg = this.pegarRegistro(mapa, periodo, chave);
      reg.apostado += a;
      reg.pago += p;
      // Rodada perdida não desconta. Vale o lucro: cobrir a mesa toda não dá ponto.
      if (p > a && !SEM_RANKING.has(jogo)) {
        reg.ganhos += p - a;
        if (a >= SORTE_MIN && !SEM_SORTE.has(jogo)) reg.sorte = Math.max(reg.sorte, Math.round(100 * p / a));
      }
    }
    this.salvar();
  }

  // Registra renda do Seu cassino (vender máquina não conta).
  registrarCassino(chave, ganho) {
    if (typeof chave !== 'string' || !chave) return;
    const g = Math.round(Number(ganho) || 0);
    if (g <= 0) return;
    const temp = String(this.temporada());
    const sem = this.semanaAtual();
    for (const [mapa, periodo] of [[this.temporadas, temp], [this.semanas, sem]]) {
      const reg = this.pegarRegistro(mapa, periodo, chave);
      reg.cassino += g;
    }
    this.salvar();
  }

  // Todo mundo do período em ordem, com a conta da temporada pedida.
  classificar(origem, temporada) {
    if (!origem) return [];
    const contas = this.contas();
    const linhas = [...origem].filter(([k]) => !contas || contas.has(k));
    const notas = temporada > 1 ? pontuar(linhas.map(([, r]) => r)) : linhas.map(([, r]) => ({ pontos: calcularPontos(r) }));
    const todos = linhas.map(([chave, r], i) => ({ chave, nome: this.nomeDe(chave) || 'Alguém', ...notas[i], ...r }))
      .sort((a, b) => b.pontos - a.pontos || b.apostado - a.apostado || a.nome.localeCompare(b.nome, 'pt-BR'));
    todos.forEach((p, i) => { p.posicao = i + 1; });
    return todos;
  }

  // Fecha o pódio das temporadas que já acabaram. Uma vez feito, não muda mais.
  premiar(atual) {
    let mudou = false;
    for (const [t, origem] of this.temporadas) {
      if (Number(t) >= atual || this.premios[t]) continue;
      const todos = this.classificar(origem, Number(t));
      this.premios[t] = {
        podio: todos.filter(p => p.pontos > 0).slice(0, 3).map(p => p.chave),
        participou: Number(t) === PARTICIPOU ? todos.map(p => p.chave) : [],
      };
      mudou = true;
    }
    this.campeao = this.premios[atual - 1]?.podio[0] || null;
    if (mudou) this.salvar();
    return mudou;
  }

  // A temporada voltou do zero: some o que foi feito nela. Pódios e medalhas das que acabaram ficam.
  recomecar(numero) {
    this.temporadas.delete(String(numero));
    this.semanas.clear();
    this.salvar();
  }

  // [{ temporada, lugar }], a mais nova primeiro; lugar 0 = participou da temporada 1.
  medalhas(chave) {
    const lista = [];
    for (const [t, p] of Object.entries(this.premios)) {
      const lugar = p.podio.indexOf(chave) + 1;
      if (lugar) lista.push({ temporada: Number(t), lugar });
      if (p.participou.includes(chave)) lista.push({ temporada: Number(t), lugar: 0 });
    }
    return lista.sort((a, b) => b.temporada - a.temporada || (a.lugar || 9) - (b.lugar || 9));
  }

  podioPassado() {
    const t = this.temporada() - 1, contas = this.contas();
    const nomes = (this.premios[t]?.podio || []).map((k, i) => ({ lugar: i + 1, nome: !contas || contas.has(k) ? this.nomeDe(k) || 'Alguém' : '' })).filter(p => p.nome);
    return nomes.length ? { temporada: t, nomes } : null;
  }

  ranking(periodo = 'temporada', chave = null, limite = 20) {
    const temporada = this.temporada();
    const origem = periodo === 'semana' ? this.semanas.get(this.semanaAtual()) : this.temporadas.get(String(temporada));
    // `chave` é o id da conta: não sai daqui
    const todos = this.classificar(origem, temporada).map(({ chave: k, ...p }) => ({ ...p, lucro: p.pago - p.apostado, voce: k === chave }));
    const lista = todos.slice(0, limite);
    const minha = todos.find(p => p.voce);
    if (minha && minha.posicao > limite) lista.push(minha);
    return lista;
  }

  salvar() {
    if (!this.arquivo) return;
    const serializar = periodos => Object.fromEntries(
      [...periodos].map(([p, mapa]) => [p, Object.fromEntries(mapa)])
    );
    const dados = {
      version: 1,
      temporadas: serializar(this.temporadas),
      semanas: serializar(this.semanas),
      premios: this.premios,
    };
    const temporario = this.arquivo + '.tmp';
    fs.writeFileSync(temporario, JSON.stringify(dados), { mode: 0o600 });
    fs.renameSync(temporario, this.arquivo);
  }
}
