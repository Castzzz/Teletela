// Cassino clicker (6.0): o salão vira um clicker. As máquinas faturam F$ (o "Faturamento",
// moeda própria e sem limite) e o cassino repassa coins pro cofre numa curva logarítmica
// do tamanho do faturamento: o F$ explode, as coins crescem devagar.
// Arquivo separado do cassino-regras.js de propósito (o neves mexe muito lá). Aqui nada
// importa de lá: o que vem da conta (fama, equipe) chega pelo "ctx".

export const SEG = 1e3, MIN = 60e3, HORA = 3600e3;

// 12 máquinas, cada uma num andar ou sala. custo/fps são da 1ª unidade.
// Cada andar custa ~15× o anterior e rende ~7× (calibrado no scripts/simular-clicker.mjs:
// o jogador ativo abre ~6 andares no 1º dia, ~10 na 1ª semana e o último perto do dia 25).
export const MAQ = {
  caca:       { nome: 'Caça-níquel',               andar: 'Térreo',            custo: 15,    fps: 0.1 },
  roleta:     { nome: 'Roleta',                    andar: 'Térreo',            custo: 225,   fps: 0.7 },
  vinte:      { nome: 'Mesa de 21',                andar: 'Térreo',            custo: 3.4e3, fps: 5 },
  bingo:      { nome: 'Bingo da Vó',               andar: '1º andar',          custo: 50e3,  fps: 34 },
  poker:      { nome: 'Mesa de poker',             andar: '1º andar',          custo: 760e3, fps: 240 },
  cavalos:    { nome: 'Corrida de cavalos',        andar: 'Hipódromo',         custo: 11e6, fps: 1.7e3 },
  camarote:   { nome: 'Camarote VIP',              andar: 'Cobertura',         custo: 170e6,  fps: 12e3 },
  navio:      { nome: 'Cassino flutuante',         andar: 'Navio no porto',    custo: 2.6e9, fps: 82e3 },
  lua:        { nome: 'Cassino na Lua',            andar: 'Lua',               custo: 38e9, fps: 580e3 },
  quantica:   { nome: 'Roleta quântica',           andar: 'Laboratório',       custo: 580e9,  fps: 4e6 },
  passado:    { nome: 'Apostas no passado',        andar: 'Máquina do tempo',  custo: 8.6e12,  fps: 28e6 },
  multiverso: { nome: 'O cassino dentro do cassino', andar: 'Multiverso',      custo: 130e12, fps: 200e6 },
};
export const IDS = Object.keys(MAQ);
export const CRESCE = 1.15;

// Marcos por quantidade: ao chegar em cada número, aquela máquina rende o dobro.
export const MARCOS = [25, 50, 100, 150, 200, 300, 400, 500];
// Com TODAS as máquinas acima de um marco, tudo rende mais.
export const MARCO_GERAL = 1.5;

// Melhorias de máquina: liberam com N unidades e dobram a produção daquela máquina.
export const TIERS = [
  { tem: 1, custo: 10 }, { tem: 5, custo: 50 }, { tem: 25, custo: 500 },
  { tem: 50, custo: 5e4 }, { tem: 100, custo: 5e6 }, { tem: 150, custo: 5e8 },
];
const NOMES_TIER = {
  caca:       ['Alavanca lubrificada', 'Moeda de chocolate', 'Luzinha piscando', 'Paraguaio original', 'Trevo no painel', 'Caça-níquel que fala'],
  roleta:     ['Bolinha de gude', 'Pano verde novinho', 'Crupiê de bigode', 'Roleta sem o zero', 'Roleta de duas bolas', 'Roleta que gira sozinha'],
  vinte:      ['Baralho novo', 'Embaralhador automático', 'Contador de cartas aposentado', 'Mesa de 21 que vai até 22', 'Ás na manga (legalizado)', 'Baralho infinito'],
  bingo:      ['Cartela da sorte', 'Globo turbo', 'Vó com megafone', 'Prêmio de bolo de fubá', 'Excursão da terceira idade', 'Bingo na TV aberta'],
  poker:      ['Fichas de cerâmica', 'Óculos escuros', 'Cara de paisagem', 'Torneio de domingo', 'Royal flush de brinde', 'Blefe quântico'],
  cavalos:    ['Ferradura da sorte', 'Pangaré veloz', 'Jóquei peso-pena', 'Cavalo que lê jornal', 'Pista de grama sintética', 'Cavalo alado'],
  camarote:   ['Tapete vermelho', 'Espumante de brinde', 'Show sertanejo ao vivo', 'Elevador privativo', 'Heliponto no teto', 'Camarote do camarote'],
  navio:      ['Boia de salva-vidas', 'Capitão apostador', 'Roleta no convés', 'Navio de cruzeiro', 'Frota inteira', 'Navio que voa'],
  lua:        ['Traje espacial de gala', 'Dado em gravidade baixa', 'Foguete fretado', 'Roleta na cratera', 'Hotel lunar', 'A Lua vira uma ficha'],
  quantica:   ['Gato da casa (talvez)', 'Ficha em superposição', 'Aposta nos dois resultados', 'Túnel quântico no cofre', 'Bola em todos os números', 'Universo onde a casa sempre ganha'],
  passado:    ['Calendário velho', 'Almanaque do futuro', 'Paradoxo controlado', 'Aposta no descobrimento', 'Bisavô sócio', 'Loop temporal lucrativo'],
  multiverso: ['Espelho no salão', 'Cassino em miniatura', 'Fichas que têm fichas dentro', 'Cassino³', 'Recursão sem fim', 'Você é o cassino'],
};

// Alavanca: o clique vale CLIQUE_BASE × (dobros) + % do F$/s.
export const CLIQUE_BASE = 1;
export const CLIQUES_POR_SEGUNDO = 12; // acima disso o servidor descarta (autoclicker)
export const LOTE_JANELA = 3 * SEG;    // o app manda os cliques juntos; o servidor credita até 3 s de uma vez

// Todas as melhorias de compra única. tipo: maq (×2 numa máquina), clique (×2 na base ou +% do F$/s),
// sorte (eventos). "libera" diz quando aparece na loja.
export const MELHORIAS = {};
for (const id of IDS) {
  TIERS.forEach((t, i) => {
    MELHORIAS[`${id}${i + 1}`] = { nome: NOMES_TIER[id][i], tipo: 'maq', maq: id, tem: t.tem, custo: MAQ[id].custo * t.custo,
      efeito: `${MAQ[id].nome} rende o dobro` };
  });
}
Object.assign(MELHORIAS, {
  dedo1:    { nome: 'Dedo treinado',          tipo: 'clique', dobra: true, cliques: 10,    custo: 100,   efeito: 'Clique vale o dobro' },
  dedo2:    { nome: 'Alavanca de duas mãos',  tipo: 'clique', dobra: true, cliques: 100,   custo: 500,   efeito: 'Clique vale o dobro' },
  dedo3:    { nome: 'Luva da sorte',          tipo: 'clique', pct: 0.01, cliques: 500,   custo: 10e3,  efeito: 'Clique ganha +1% do F$/s' },
  dedo4:    { nome: 'Alavanca hidráulica',    tipo: 'clique', pct: 0.01, cliques: 1e3,   custo: 1e6,   efeito: 'Clique ganha +1% do F$/s' },
  dedo5:    { nome: 'Alavanca a jato',        tipo: 'clique', pct: 0.01, cliques: 2.5e3, custo: 100e6, efeito: 'Clique ganha +1% do F$/s' },
  dedo6:    { nome: 'Alavanca de ouro',       tipo: 'clique', pct: 0.01, cliques: 5e3,   custo: 10e9,  efeito: 'Clique ganha +1% do F$/s' },
  dedo7:    { nome: 'Alavanca cósmica',       tipo: 'clique', pct: 0.01, cliques: 10e3,  custo: 10e12, efeito: 'Clique ganha +1% do F$/s' },
  dedo8:    { nome: 'Alavanca do multiverso', tipo: 'clique', pct: 0.01, cliques: 25e3,  custo: 10e15, efeito: 'Clique ganha +1% do F$/s' },
  sorte1:   { nome: 'Ferradura no tapete',    tipo: 'sorte', eventos: 3,  custo: 7.777e3,  efeito: 'Eventos aparecem 30% mais' },
  sorte2:   { nome: 'Baleia fiel',            tipo: 'sorte', eventos: 10, custo: 777.777e3, efeito: 'Eventos duram o dobro na tela e a baleia fica o dobro' },
  sorte3:   { nome: 'Trevo de cinco folhas',  tipo: 'sorte', eventos: 30, custo: 77.777e6, efeito: 'Eventos aparecem 30% mais' },
});
export const melhoriaLiberada = (c, id) => {
  const m = MELHORIAS[id];
  if (m.tipo === 'maq') return (c.maq[m.maq] || 0) >= m.tem;
  if (m.tipo === 'clique') return (c.stats.cliques || 0) >= m.cliques;
  if (m.tipo === 'sorte') return (c.stats.eventos || 0) >= m.eventos;
  return true;
};

// Gerente do andar: sem ele, a máquina só fatura até OFFLINE_BASE depois da sua última visita.
export const OFFLINE_BASE = 2 * HORA;
export const GERENTE_CUSTO = 1000; // × o custo base da máquina
export const custoGerente = id => MAQ[id].custo * GERENTE_CUSTO;

// Eventos aleatórios (sorteados com semente, como as gorjetas: o app mostra e o servidor confere).
export const EVENTO = { intervalo: 60e3, chance: 0.2, dura: 13e3, folga: 3e3 };
export const EVENTOS = {
  baleia:  { nome: 'Baleia VIP',         peso: 45, mult: 7,  dura: 77e3 },
  chuva:   { nome: 'Chuva de fichas',    peso: 30, minutos: 15, tetoSaldo: 0.15 },
  jackpot: { nome: 'Jackpot',            peso: 15, clique: 77, dura: 13e3 },
  fiscal:  { nome: 'Fiscal da Receita',  peso: 10, leva: 0.05, levaHoras: 1, jeitinho: 0.4, premioMin: 30 },
};

// Conquistas: cada uma +1% no F$/s.
export const CONQ_BONUS = 0.01;
export const CONQUISTAS = {};
const conq = (id, nome, teste) => { CONQUISTAS[id] = { nome, teste }; };
[[1e3, 'Mil conto'], [1e6, 'Milionário'], [1e9, 'Bilionário'], [1e12, 'Trilionário'], [1e15, 'Quatrilionário'], [1e18, 'Dono do dinheiro']]
  .forEach(([v, nome], i) => conq(`fat${i + 1}`, nome, c => c.total >= v));
for (const id of IDS) {
  conq(`${id}_1`, `Abriu: ${MAQ[id].andar === 'Térreo' || MAQ[id].andar === '1º andar' ? MAQ[id].nome : MAQ[id].andar}`, c => (c.maq[id] || 0) >= 1);
  conq(`${id}_100`, `100× ${MAQ[id].nome}`, c => (c.maq[id] || 0) >= 100);
}
[[100, 'Dedo nervoso'], [1e3, 'Tendinite'], [10e3, 'Alavanca gasta'], [50e3, 'Braço biônico']]
  .forEach(([v, nome], i) => conq(`clique${i + 1}`, nome, c => (c.stats.cliques || 0) >= v));
[[1, 'Avistou uma baleia'], [25, 'Pescador de baleia'], [100, 'Arpão de ouro']]
  .forEach(([v, nome], i) => conq(`baleia${i + 1}`, nome, c => (c.stats.baleias || 0) >= v));
conq('fiscal1', 'Deu um jeitinho', c => (c.stats.jeitinhos || 0) >= 1);
conq('gerentes', 'Todo andar tem chefe', c => IDS.every(id => c.ger[id]));

// ★ extras na virada da temporada pelo faturamento total.
export const ESTRELAS_FATURAMENTO = [1e9, 1e12, 1e15, 1e18];
export const estrelasFaturamento = c => c ? ESTRELAS_FATURAMENTO.filter(v => c.total >= v).length : 0;

// Repasse pro cofre (coins/h). Calibrado no scripts/simular-clicker.mjs pra seguir a curva das
// máquinas antigas (caça-níquel a 20/h … salão cheio ~1.500/h).
export const REPASSE = { k: 2, p: 3, famaPorNivel: 0.01 };
export const repasseHora = (fpsBase, famaTotal = 0) =>
  REPASSE.k * Math.log10(1 + Math.max(0, fpsBase)) ** REPASSE.p * (1 + famaTotal * REPASSE.famaPorNivel);

// Equipe e fama vindas da conta: ctx = { fama: { caca: 0..5, ... }, gg: bool, ll: bool }.
export const FAMA_MULT = 0.25; // +25% por nível de fama no F$ da máquina daquele jogo
const EQUIPE = { gg: { maqs: ['caca', 'roleta'], mult: 1.5 }, ll: { maqs: ['vinte', 'poker', 'bingo'], mult: 1.5 } };

export function novoClicker(agora) {
  return {
    v: 1, fat: 0, total: 0, semente: Math.floor(agora / 1000) >>> 0, ultimo: agora,
    maq: Object.fromEntries(IDS.map(id => [id, id === 'caca' ? 1 : 0])),
    mel: {}, ger: {}, conq: {},
    buff: null,          // { tipo, mult, ate } baleia (F$/s) ou jackpot (clique)
    eventosPegos: [], ultLote: agora,
    stats: { cliques: 0, eventos: 0, baleias: 0, jeitinhos: 0, fatClique: 0 },
  };
}
export function garantirClicker(e, agora) {
  if (!e.clicker || typeof e.clicker !== 'object') e.clicker = novoClicker(agora);
  const c = e.clicker;
  for (const id of IDS) if (!Number.isFinite(c.maq[id])) c.maq[id] = 0;
  c.mel ??= {}; c.ger ??= {}; c.conq ??= {}; c.stats ??= {}; c.eventosPegos ??= [];
  return c;
}

// ---- Produção ----
export const marcosDe = n => MARCOS.filter(m => n >= m).length;
export function marcosGerais(c) {
  const menor = Math.min(...IDS.map(id => c.maq[id] || 0));
  return marcosDe(menor);
}
const TIER_IDS = Object.fromEntries(IDS.map(id => [id, TIERS.map((_, i) => `${id}${i + 1}`)]));
export function multMaquina(c, id, ctx = {}) {
  let m = 2 ** marcosDe(c.maq[id] || 0);
  for (const t of TIER_IDS[id]) if (c.mel[t]) m *= 2;
  m *= 1 + (ctx.fama?.[id] || 0) * FAMA_MULT;
  for (const [k, q] of Object.entries(EQUIPE)) if (ctx[k] && q.maqs.includes(id)) m *= q.mult;
  return m;
}
export const multGeral = c => (1 + Object.keys(c.conq).length * CONQ_BONUS) * MARCO_GERAL ** marcosGerais(c);
export const fpsMaquina = (c, id, ctx, geral = multGeral(c)) => (c.maq[id] || 0) * MAQ[id].fps * multMaquina(c, id, ctx) * geral;
// F$/s sem eventos (é o que vale pro repasse de coins e pra "rende X/s" da tela).
export function fpsBase(c, ctx) {
  const geral = multGeral(c);
  let t = 0;
  for (const id of IDS) if (c.maq[id]) t += fpsMaquina(c, id, ctx, geral);
  return t;
}
const buffAtivo = (c, tipo, t) => c.buff && c.buff.tipo === tipo && t < c.buff.ate;
export const fpsAgora = (c, ctx, t) => fpsBase(c, ctx) * (buffAtivo(c, 'baleia', t) ? c.buff.mult : 1);

export function valorClique(c, ctx, t) {
  let base = CLIQUE_BASE, pct = 0;
  for (const [id, m] of Object.entries(MELHORIAS)) {
    if (m.tipo !== 'clique' || !c.mel[id]) continue;
    if (m.dobra) base *= 2; else pct += m.pct;
  }
  const v = base + pct * fpsBase(c, ctx);
  return v * (buffAtivo(c, 'jackpot', t) ? c.buff.mult : 1);
}

// Até quando cada máquina fatura sem você: com gerente, sempre; sem, OFFLINE_BASE depois da visita.
const ativaAte = (c, id, visto) => c.ger[id] ? Infinity : visto + OFFLINE_BASE;
const sobra = (a, b, ini, fim) => Math.max(0, Math.min(b, fim) - Math.max(a, ini));

// Avança o faturamento de c.ultimo até agora (fórmula fechada: nada muda entre duas ações,
// só o fim do efeito da baleia e o fim do expediente de quem não tem gerente).
export function avancarClicker(c, agora, ctx = {}, visto = c.ultimo) {
  if (!(agora > c.ultimo)) return 0;
  const a = c.ultimo;
  const baleia = c.buff?.tipo === 'baleia' ? c.buff : null;
  let ganho = 0;
  for (const id of IDS) {
    const r = fpsMaquina(c, id, ctx);
    if (!r) continue;
    const fim = Math.min(agora, ativaAte(c, id, visto));
    let s = sobra(a, fim, a, agora);
    if (baleia) s += (baleia.mult - 1) * sobra(a, fim, a, baleia.ate);
    ganho += r * s / SEG;
  }
  c.ultimo = agora;
  if (c.buff && agora >= c.buff.ate) c.buff = null;
  receber(c, ganho);
  conferirConquistas(c);
  return ganho;
}
function receber(c, v) {
  if (!(v > 0)) return;
  c.fat += v; c.total += v;
}
export function conferirConquistas(c) {
  const novas = [];
  for (const [id, q] of Object.entries(CONQUISTAS)) if (!c.conq[id] && q.teste(c)) { c.conq[id] = true; novas.push(id); }
  return novas;
}

// ---- Compra ----
export const custoMaq = (c, id, q = 1) => {
  const b = MAQ[id].custo * CRESCE ** (c.maq[id] || 0);
  return q === 1 ? b : b * (CRESCE ** q - 1) / (CRESCE - 1);
};
export function maxCompravel(c, id) {
  const b = MAQ[id].custo * CRESCE ** (c.maq[id] || 0);
  if (c.fat < b) return 0;
  let q = Math.floor(Math.log(c.fat * (CRESCE - 1) / b + 1) / Math.log(CRESCE));
  while (q > 0 && custoMaq(c, id, q) > c.fat * (1 + 1e-12)) q--; // arredondamento
  return q;
}
// Eventos sorteados por janela de tempo, com a semente do cassino.
function sorteador(semente) {
  let a = semente >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const chanceEvento = c => EVENTO.chance * (c.mel.sorte1 ? 1.3 : 1) * (c.mel.sorte3 ? 1.3 : 1);
export const duraEvento = c => EVENTO.dura * (c.mel.sorte2 ? 2 : 1);
export function sorteioEvento(c, s) {
  const rnd = sorteador(c.semente ^ Math.imul(s, 2654435761));
  if (rnd() >= chanceEvento(c)) return null;
  let r = rnd() * Object.values(EVENTOS).reduce((t, x) => t + x.peso, 0);
  let tipo = 'baleia';
  for (const [k, x] of Object.entries(EVENTOS)) { if (r < x.peso) { tipo = k; break; } r -= x.peso; }
  return { id: s, tipo, lugar: rnd(), sorte: rnd(), de: s * EVENTO.intervalo, ate: s * EVENTO.intervalo + duraEvento(c) };
}
export function eventosEm(c, agora) {
  const lista = [];
  for (let s = Math.floor((agora - duraEvento(c)) / EVENTO.intervalo); s <= Math.floor(agora / EVENTO.intervalo); s++) {
    const ev = sorteioEvento(c, s);
    if (ev && ev.de <= agora && agora < ev.ate && !c.eventosPegos.includes(s)) lista.push(ev);
  }
  return lista;
}

// Ações: todas recebem o estado do clicker já avançado até "agora".
export const acoesClicker = {
  comprar(c, id, q, ctx) {
    if (!Object.hasOwn(MAQ, id)) return { ok: false, erro: '?' };
    const n = q === 'max' ? maxCompravel(c, id) : q;
    if (!Number.isSafeInteger(n) || n < 1 || n > 1000) return { ok: false, erro: 'F$ insuficiente.' };
    const custo = custoMaq(c, id, n);
    if (custo > c.fat * (1 + 1e-12)) return { ok: false, erro: 'F$ insuficiente.' };
    c.fat = Math.max(0, c.fat - custo);
    const antes = c.maq[id] || 0;
    c.maq[id] = antes + n;
    const marco = marcosDe(c.maq[id]) > marcosDe(antes);
    return { ok: true, qtd: n, custo, marco, novas: conferirConquistas(c) };
  },
  melhoria(c, id) {
    const m = MELHORIAS[id];
    if (!m) return { ok: false, erro: '?' };
    if (c.mel[id]) return { ok: false, erro: 'Já comprada.' };
    if (!melhoriaLiberada(c, id)) return { ok: false, erro: 'Ainda não liberou.' };
    if (c.fat < m.custo) return { ok: false, erro: 'F$ insuficiente.' };
    c.fat -= m.custo; c.mel[id] = true;
    return { ok: true, novas: conferirConquistas(c) };
  },
  gerente(c, id) {
    if (!Object.hasOwn(MAQ, id)) return { ok: false, erro: '?' };
    if (c.ger[id]) return { ok: false, erro: 'Esse andar já tem gerente.' };
    if (!(c.maq[id] > 0)) return { ok: false, erro: 'Compre a máquina primeiro.' };
    const custo = custoGerente(id);
    if (c.fat < custo) return { ok: false, erro: 'F$ insuficiente.' };
    c.fat -= custo; c.ger[id] = true;
    return { ok: true, novas: conferirConquistas(c) };
  },
  // O app junta os cliques e manda de tempos em tempos; vale no máximo CLIQUES_POR_SEGUNDO
  // pelo tempo desde o último lote (até LOTE_JANELA).
  cliques(c, n, ctx, agora) {
    if (!Number.isSafeInteger(n) || n < 1) return { ok: false, erro: '?' };
    const janela = Math.min(LOTE_JANELA, Math.max(0, agora - (c.ultLote ?? agora - LOTE_JANELA)));
    const aceitos = Math.min(n, Math.ceil(CLIQUES_POR_SEGUNDO * janela / SEG));
    c.ultLote = agora;
    if (aceitos < 1) return { ok: false, erro: 'Calma!' };
    const v = valorClique(c, ctx, agora) * aceitos;
    receber(c, v);
    c.stats.cliques = (c.stats.cliques || 0) + aceitos;
    c.stats.fatClique = (c.stats.fatClique || 0) + v;
    return { ok: true, aceitos, valor: v, novas: conferirConquistas(c) };
  },
  evento(c, id, ctx, agora) {
    if (!Number.isSafeInteger(id)) return { ok: false, erro: '?' };
    const ev = sorteioEvento(c, id);
    if (!ev || c.eventosPegos.includes(id) || agora < ev.de - EVENTO.folga || agora > ev.ate + EVENTO.folga) return { ok: false, erro: 'Sumiu!' };
    c.eventosPegos = [...c.eventosPegos.slice(-11), id];
    c.stats.eventos = (c.stats.eventos || 0) + 1;
    const fps = fpsBase(c, ctx);
    const x = EVENTOS[ev.tipo];
    let valor = 0, perdeu = 0, jeitinho = false;
    if (ev.tipo === 'baleia') {
      c.buff = { tipo: 'baleia', mult: x.mult, ate: agora + x.dura * (c.mel.sorte2 ? 2 : 1) };
      c.stats.baleias = (c.stats.baleias || 0) + 1;
    } else if (ev.tipo === 'jackpot') {
      c.buff = { tipo: 'jackpot', mult: x.clique, ate: agora + x.dura };
    } else if (ev.tipo === 'chuva') {
      valor = 13 + Math.min(fps * x.minutos * 60, c.fat * x.tetoSaldo);
      receber(c, valor);
    } else if (ev.tipo === 'fiscal') {
      if (ev.sorte < x.jeitinho) {
        jeitinho = true;
        valor = fps * x.premioMin * 60;
        receber(c, valor);
        c.stats.jeitinhos = (c.stats.jeitinhos || 0) + 1;
      } else {
        // Leva 5% do saldo, no máximo 1 h de produção (pra não doer demais em quem junta).
        perdeu = Math.min(c.fat * x.leva, fps * x.levaHoras * 3600);
        c.fat -= perdeu;
      }
    }
    return { ok: true, tipo: ev.tipo, valor, perdeu, jeitinho, buff: c.buff, novas: conferirConquistas(c) };
  },
};
