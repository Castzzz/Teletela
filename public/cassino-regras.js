// Regras do cassino e da roça (atividade idle). Sem tela e sem relógio próprio: tudo
// recebe "agora" em ms. O servidor (cassino.js) é quem conta as fichas de verdade; o
// app usa as mesmas contas só pra mostrar o cofre enchendo e as plantas crescendo.
// e.fichas é o saldo da carteira, posto pelo servidor antes de cada ação.
export const MIN = 60e3, HORA = 3600e3, DIA = 86400e3;

// Cada plantio rende porções proporcionais ao tempo (1 porção a cada 5 min).
// preco = quanto o bar cobra por porção: semente cara vale mais por canteiro.
export const CULTURAS = {
  milho:   { nome: 'Milho',   tempo: 5 * MIN,  porcoes: 1,  preco: 2, produto: 'Pipoca',            icone: 'snack_popcorn',     desbloqueio: 0,      folha: [9, 0] },
  morango: { nome: 'Morango', tempo: 20 * MIN, porcoes: 4,  preco: 3, produto: 'Bolo de morango',   icone: 'cake_strawberry',    desbloqueio: 300,    folha: [6, 0] },
  laranja: { nome: 'Laranja', tempo: 1 * HORA, porcoes: 12, preco: 4, produto: 'Suco de laranja',   icone: 'fruit_orange_slice', desbloqueio: 1500,   folha: [8, 0] },
  cafe:    { nome: 'Café',    tempo: 2 * HORA, porcoes: 24, preco: 6, produto: 'Expresso',          icone: 'coffee_espresso',    desbloqueio: 5000,  folha: [7, 1] },
  uva:     { nome: 'Uva',     tempo: 4 * HORA, porcoes: 48, preco: 8, produto: 'Vinho',             icone: 'drink_wine',          desbloqueio: 15000,  folha: [5, 1] },
  abacaxi: { nome: 'Abacaxi', tempo: 8 * HORA, porcoes: 96, preco: 10, produto: 'Piña colada',       icone: 'drink_pinacolada',    desbloqueio: 35000, folha: [4, 0] },
};
export const VENDA_DIRETA = 0.5; // a feira (vender direto) paga metade do preço do bar (40% até a 5.1.6)
export const precoVenda = c => CULTURAS[c].preco * VENDA_DIRETA;

export const MAQUINAS = {
  caca:   { nome: 'Caça-níquel',   taxa: 26, custo: 200,   max: 12, mesa: false }, // 12 + 8 + 4 + 2 = 26, o salão cheio (5.2.6: 11 → 12)
  roleta: { nome: 'Roleta',        taxa: 52, custo: 1000,  max: 8,  mesa: false },
  vinte:  { nome: 'Mesa de 21',    taxa: 143, custo: 4000,  max: 4,  mesa: true },
  poker:  { nome: 'Mesa de poker', taxa: 325, custo: 10000, max: 2,  mesa: true },
};
// 5.1.6: a máquina barata se paga mais rápido e a cara rende mais por lugar; cada tipo
// cheio rende parecido (220 a 500/h), pra fama de qualquer jogo valer.
// 5.2.8: +30% em todas (20/40/110/250 → 26/52/143/325): o cassino volta a ser a renda fixa
// e o bar (que vende mais devagar) fica como extra.
export const CRESCE = 1.20; // cada máquina igual custa 20% a mais que a anterior (15% até a 5.1.6)
export const DEVOLVE = 0.7;  // vender devolve 70% do que a última custou

// Melhorias com níveis: custo[n] é o preço pra ir do nível n pro n+1.
export const MELHORIAS = {
  salao:     { nome: 'Ampliar o salão',   valores: [6, 10, 14, 18, 21, 26],    custo: [800, 1800, 7000, 10000, 15000], unidade: 'lugares' }, // 5.1.5: mais degraus, começo mais leve
  cofre:     { nome: 'Cofre maior',       valores: [6, 8, 10, 12],             custo: [800, 4000, 15000],           unidade: 'h' },
  canteiros: { nome: 'Mais canteiros',    valores: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20], custo: [200, 250, 315, 390, 490, 610, 765, 955, 1200, 1500, 1850, 2350, 2900, 3650, 4550, 5700, 7100], unidade: 'canteiros' }, // +25% por canteiro
  // 5.1.6: com tudo vendendo (feira), o adubo vai até 20% (era 40%) e o celeiro sobe em
  // degraus menores (eram 4 níveis: 60, 200, 600 e 1.500). A irrigação saiu: o fazendeiro
  // colhe e replanta sozinho desde o começo, por tantas horas depois que você sai.
  fazendeiro: { nome: 'Fazendeiro',       valores: [6, 8, 10, 12],             custo: [800, 4000, 15000],           unidade: 'h' },
  adubo:     { nome: 'Adubo',             valores: [0, 5, 10, 15, 20],         custo: [1500, 5000, 12000, 30000],   unidade: '% mais rápido' },
  celeiro:   { nome: 'Celeiro',           valores: [60, 100, 150, 200, 300, 400, 550, 750, 1000, 1250, 1500], custo: [300, 500, 800, 1200, 1700, 2400, 3300, 4500, 6000, 8000], unidade: 'porções' },
  // 5.2: nível 2 (Cozinha caprichada) sobe os pratos da cozinha pra 3× o valor do item (1,4× sem ela; 1,2× até a 5.2.6)
  bar:       { nome: 'Abrir o bar',       valores: [0, 1, 2],                  custo: [1500, 20000],                unidade: '' },
  // 5.2: a despensa guarda o que vem dos bichos e das fábricas (o celeiro segue só pra colheita).
  // 5.2: fila maior só no moinho (com o Tratador, a ração vira o gargalo dos bichos)
  moinho:    { nome: 'Moinho maior',      valores: [3, 6, 10, 15],             custo: [1200, 4000, 10000],          unidade: 'receitas na fila' },
  // 5.2: dá ração e recolhe ovo e leite sozinho, nas mesmas horas do fazendeiro (não faz ração)
  tratador:  { nome: 'Tratador',          valores: [0, 1],                     custo: [6000],                       unidade: '' },
  despensa:  { nome: 'Despensa',          valores: [30, 50, 80, 120, 170, 230, 300], custo: [400, 900, 1800, 3500, 6000, 10000], unidade: 'itens' },
};

// Fama das mesas (5.1.6): apostar no jogo de verdade dá fama ao tipo de máquina daquele
// jogo, +5% por nível na renda dela. Conta o apostado (Colheita → caça-níquel, roleta,
// 21 contra a banca) ou, no poker, as mãos jogadas valendo coins (até 100 por dia). As
// apostas da call e o 21 entre amigos não contam. Zera a cada temporada.
export const FAMA = {
  caca:   { jogo: 'nos Paraguaios',        metas: [10e3, 50e3, 150e3, 400e3, 1e6] },
  roleta: { jogo: 'na roleta',            metas: [10e3, 50e3, 150e3, 400e3, 1e6] },
  vinte:  { jogo: 'no 21 (banca)',       metas: [10e3, 50e3, 150e3, 400e3, 1e6] },
  poker:  { jogo: 'mãos de poker',        metas: [30, 100, 250, 500, 1000], maos: true, porDia: 100 },
};
export const FAMA_BONUS = 0.05;
export const nivelFama = (e, id) => FAMA[id].metas.filter(m => (e.fama?.[id] || 0) >= m).length;
// Soma o que foi apostado (ou 1 mão). Devolve o nível novo quando subiu, senão 0.
export function registrarFama(e, id, quanto, agora) {
  const f = FAMA[id];
  if (!f || !(quanto > 0)) return 0;
  virarDia(e, agora);
  e.fama ??= {};
  if (f.porDia) {
    e.famaHoje ??= {};
    quanto = Math.min(quanto, f.porDia - (e.famaHoje[id] || 0));
    if (quanto <= 0) return 0;
    e.famaHoje[id] = (e.famaHoje[id] || 0) + quanto;
  }
  const antes = nivelFama(e, id);
  e.fama[id] = (e.fama[id] || 0) + quanto;
  const depois = nivelFama(e, id);
  return depois > antes ? depois : 0;
}

// 5.2.7: o bar virou só uma loja (antes dava +5%/+7% nas máquinas por produto, e ninguém entendia).
// Cada produto da colheita sai pelo valor da cultura; o Barman faz a colheita vender BARMAN× mais
// caro (5.2.8: os pratos não, senão a cozinha passava as máquinas; o bônus antigo foi pras máquinas).
export const BARMAN = 1.25;

// Equipe contratável (corpo = boneco de cassino/corpo0N.png). Só o cargo aparece;
// as chaves antigas (neves, ll…) ficam porque estão nos saves.
export const FUNCIONARIOS = {
  neves:   { cargo: 'Barman',    custo: 5000,  corpo: 1, efeito: `O bar vende a colheita ${Math.round((BARMAN - 1) * 100)}% mais cara` },
  ll:      { cargo: 'Crupiê',    custo: 15000, corpo: 2, efeito: '+20% nas mesas de 21 e poker' },
  gg:      { cargo: 'Segurança', custo: 20000, corpo: 3, efeito: '+30% nos caça-níqueis e roletas' }, // 5.2: era +4 h de cofre (quase ninguém aproveitava)
  cast:    { cargo: 'Gerente',   custo: 50000, corpo: 1, efeito: '+10% em tudo' },
};

// Lojinha das estrelas: o que se compra aqui fica pra sempre, passando por todo reset.
// As estrelas são a moeda (gastou, saiu); custo[n] leva do nível n pro n+1.
export const LEGADO = {
  fama:      { nome: 'Fama',              custo: [1, 1, 1, 2, 2], efeito: n => `+${n * 10}% em tudo` },
  bar:       { nome: 'Bar da casa',       custo: [1],             efeito: () => 'O bar já começa aberto' },
  canteiros: { nome: 'Terra boa',         custo: [1, 1],          efeito: n => `Começa com +${n * 2} canteiros` },
  cofre:     { nome: 'Cofre reforçado',   custo: [1, 1],          efeito: n => `Cofre guarda +${n * 2} h` },
  sementes:  { nome: 'Banco de sementes', custo: [1],             efeito: () => 'As sementes liberadas continuam no reset' },
  celeiro:   { nome: 'Celeiro de família', custo: [1, 1],         efeito: n => `Começa com o celeiro no nível ${n * 2 + 1}` },
};
export const legado = (e, id) => e.legado?.[id] || 0;
export const custoLegado = (e, id) => LEGADO[id].custo[legado(e, id)] ?? null;
// Aplica o que vale desde o 1º dia (bar, canteiros, celeiro). Roda no estado novo e ao comprar.
function aplicarLegado(e) {
  if (legado(e, 'bar')) e.niveis.bar = Math.max(e.niveis.bar, 1);
  e.niveis.celeiro = Math.max(e.niveis.celeiro, legado(e, 'celeiro') * 2);
  while (e.niveis.canteiros < legado(e, 'canteiros') * 2) { e.niveis.canteiros++; e.canteiros.push(null); }
  return e;
}

// Inauguração: o cassino rende em dobro nas primeiras 48 h (72 h até a 5.2) (de cada um, então quem
// chega no meio da temporada também ganha). e.inauguracao = { de, ate } em ms.
export const INAUGURACAO = 48 * HORA, INAUGURACAO_FATOR = 2;
export const novaInauguracao = agora => ({ de: agora, ate: agora + INAUGURACAO });
export const emInauguracao = (e, t) => t != null && e.inauguracao != null && t >= e.inauguracao.de && t < e.inauguracao.ate;

export const FICHAS_TEMPORADA = 5000;
export const DIAS_TEMPORADA = 30; // 60 até a 5.2: quem joga sério completa tudo em ~2 semanas
export const CLIQUES_DIA = 300;
export const VISITAS_DIA = 8;
export const CLIQUES_POR_SEGUNDO = 12;  // acima disso o servidor ignora (autoclicker)
const BRASILIA = -3 * HORA;

export function diaDe(ms) { return Math.floor((ms + BRASILIA) / DIA); }

// legado: o que foi comprado na lojinha das estrelas; culturas só passam com o Banco de sementes.
// decoracao: cosmético do salão; por padrão zera na temporada (passar e.decoracao em fimTemporada se virar legado).
export function novoEstado(agora, estrelas = 0, temporada = 1, legado = {}, culturas = { milho: true }, decoracao = null) {
  return garantirEncomendas(garantirFazenda(garantirLayout(aplicarLegado({
    versao: 1, salao2: true, salao3: true, fazenda2: true, fazenda4: true, temporada, estrelas, legado: { ...legado }, inicio: agora, ultimo: agora, visto: agora, inauguracao: novaInauguracao(agora),
    fichas: FICHAS_TEMPORADA, cofre: 0, ganhoTemporada: 0,
    maquinas: { caca: 0, roleta: 0, vinte: 0, poker: 0 },
    niveis: { salao: 0, cofre: 0, canteiros: 0, adubo: 0, celeiro: 0, bar: 0, fazendeiro: 0, despensa: 0, moinho: 0, tratador: 0 },
    culturas: { ...culturas, milho: true },
    canteiros: [null, null, null], // { cultura, plantado }
    estoque: {},                    // porções por cultura (fração conta)
    funcionarios: {},
    decoracao: decoracao ? structuredClone(decoracao) : novaDecoracao(),
    fazendaLayout: {},
    dia: diaDe(agora), cliquesHoje: 0, visitasHoje: 0, ajudasHoje: {},
    cliquesRecentes: [],
    encomendas: [], encomendasN: 0,
    fama: {}, famaHoje: {},
  })), agora), agora);
}

export const nivel = (e, id) => MELHORIAS[id].valores[e.niveis[id]];

// ---- Layout do salão ----
// O salão é uma grade de células de 8 px (no tamanho original da arte). Cada peça
// ocupa um retângulo; ninguém anda por cima delas e duas não se sobrepõem.
export const CELULA = 8;
export const PECAS = {
  caca: {
    nome: 'Caça-níquel', w: 2, h: 6, px: [16, 48],
    giros: [
      { w: 2, h: 6, px: [16, 48], frente: 'baixo' },
      { w: 2, h: 6, px: [16, 48], img: 'caca-esq', frente: 'esquerda' },
      { w: 2, h: 6, px: [16, 48], img: 'caca-costas', frente: 'cima' },
      { w: 2, h: 6, px: [16, 48], img: 'caca-dir', frente: 'direita' },
    ],
  },
  roleta: {
    nome: 'Roleta', w: 15, h: 7, px: [118, 54],
    giros: [
      { w: 15, h: 7, px: [118, 54], img: 'roleta', frente: 'baixo' },
      { w: 14, h: 8, px: [112, 60], img: 'roleta-esq', frente: 'baixo' },
    ],
  },
  vinte: {
    nome: 'Mesa de 21', w: 12, h: 7, px: [96, 50],
    giros: [
      { w: 12, h: 7,  px: [96, 50], img: 'blackjack', frente: 'baixo', atras: 'cima' },
      { w: 6,  h: 11, px: [48, 83], img: 'blackjack-esq', frente: 'esquerda', atras: 'direita' },
      { w: 6,  h: 11, px: [48, 83], img: 'blackjack-dir', frente: 'direita', atras: 'esquerda' },
    ],
  },
  poker: { nome: 'Mesa de poker', w: 14, h: 11, px: [110, 83] },
  bar: {
    nome: 'Bar', w: 18, h: 6, px: [144, 44],
    giros: [
      { w: 18, h: 6, px: [144, 44], img: 'balcao', frente: 'baixo' },
      { w: 18, h: 6, px: [144, 44], img: 'balcao', espelhar: true, frente: 'baixo' },
    ],
  },
  vaso: {
    nome: 'Planta', w: 5, h: 8, px: [36, 62],
    giros: [
      { w: 5, h: 8, px: [36, 62], img: 'planta' },
      { w: 5, h: 8, px: [36, 62], img: 'planta', espelhar: true },
    ],
  },
  dados:     { nome: 'Dado',            w: 2,  h: 3,  px: [14, 24] },
  banquinho: { nome: 'Banquinho',       w: 2,  h: 3,  px: [16, 20] },
  cadeira: {
    nome: 'Cadeira', w: 2, h: 4, px: [13, 27],
    giros: [
      { w: 2, h: 4, px: [13, 27], img: 'cadeira' },
      { w: 2, h: 4, px: [14, 27], img: 'cadeira-esq' },
      { w: 2, h: 4, px: [13, 27], img: 'cadeira-costas' },
      { w: 2, h: 4, px: [15, 27], img: 'cadeira-dir' },
    ],
  },
  grade:     { nome: 'Grade de naipes', w: 8,  h: 2,  px: [64, 16] }, // a vertical do pacote é só uma barrinha, sem os naipes
  luz: { nome: 'Luminária', w: 2, h: 3, px: [14, 24] },
};
export function giroValido(peca, g = 0) {
  const n = peca?.giros?.length || 1;
  return Number.isInteger(g) && g >= 0 && g < n ? g : 0;
}
export function pecaNoGiro(peca, giro = 0) {
  if (!peca) return null;
  const g = giroValido(peca, giro);
  return peca.giros ? peca.giros[g] : peca;
}
export const podeGirar = tipo => Boolean(Object.hasOwn(PECAS, tipo) && PECAS[tipo].giros?.length > 1);
// ---- Decoração do salão (cosmético; zera junto na temporada) ----
// Mantido isolado em e.decoracao: pra virar legado no futuro, basta passar e.decoracao em fimTemporada().
export const CHAOS = {
  vermelho: { nome: 'Tapete vermelho', custo: 0 },
  azul:     { nome: 'Tapete azul',     custo: 250 },
};
export const PAREDES = {
  preta:    { nome: 'Parede preta',    custo: 0 },
  vermelha: { nome: 'Parede vermelha', custo: 200 },
  bege:     { nome: 'Parede bege',     custo: 200 },
};
export const DECOR_PECAS = {
  banquinho: { nome: 'Banquinho',       custo: 80,  max: 6 },
  cadeira:   { nome: 'Cadeira',         custo: 100, max: 6 },
  grade:     { nome: 'Grade de naipes', custo: 150, max: 4 },
  luz:       { nome: 'Luminária',       custo: 120, max: 6 },
};
export function novaDecoracao() {
  return {
    chao: 'vermelho',
    parede: 'preta',
    chaos: { vermelho: true },
    paredes: { preta: true },
    pecas: { banquinho: 0, cadeira: 0, grade: 0, luz: 0 },
  };
}
export function garantirDecoracao(e) {
  if (!e.decoracao || typeof e.decoracao !== 'object') e.decoracao = novaDecoracao();
  const d = e.decoracao;
  if (!Object.hasOwn(CHAOS, d.chao)) d.chao = 'vermelho';
  if (!Object.hasOwn(PAREDES, d.parede)) d.parede = 'preta';
  d.chaos = { vermelho: true, ...(d.chaos || {}), [d.chao]: true };
  d.paredes = { preta: true, ...(d.paredes || {}), [d.parede]: true };
  d.pecas = d.pecas && typeof d.pecas === 'object' ? d.pecas : {};
  for (const [id, p] of Object.entries(DECOR_PECAS)) d.pecas[id] = Math.max(0, Math.min(p.max, Math.floor(d.pecas[id] || 0)));
  return e;
}
export const valorRemoverDecoracao = id => Math.round(DECOR_PECAS[id].custo * DEVOLVE);
// A sala cresce com "Ampliar o salão" (só pra baixo e pra direita, então nada sai dela).
const SALAS = [[56, 34], [64, 38], [72, 42], [84, 48], [88, 50], [96, 56]];
export const PAREDE = 2; // linhas de parede no topo
export function sala(e) {
  const [w, h] = SALAS[Math.min(e.niveis.salao, SALAS.length - 1)];
  return { w, h, porta: { x: Math.floor(w / 2) - 4, y: h - 4, w: 8, h: 4 } };
}
const quantasPecas = e => {
  const q = { ...e.maquinas, bar: 1, vaso: 2, dados: 2 };
  for (const id of Object.keys(DECOR_PECAS)) q[id] = e.decoracao?.pecas?.[id] || 0;
  return q;
};
const cruza = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
// Motor de grade compartilhado pelo salão e pela fazenda (células de 8 px da arte).
// Cada posição é [x, y] ou [x, y, giro] (giro opcional; saves antigos [x, y] valem como 0).
function retangulosDe(layout, pecas, exceto = null) {
  const lista = [];
  for (const [tipo, posicoes] of Object.entries(layout || {})) {
    const p = pecas[tipo];
    if (!p || !Array.isArray(posicoes)) continue;
    posicoes.forEach((pos, i) => {
      if (exceto && exceto.tipo === tipo && exceto.i === i) return;
      const [x, y, gRaw = 0] = pos;
      const giro = giroValido(p, gRaw);
      const d = pecaNoGiro(p, giro);
      lista.push({ tipo, i, x, y, w: d.w, h: d.h, giro });
    });
  }
  return lista;
}
function cabeNaGrade(area, layout, pecas, tipo, x, y, exceto = null, folga = 0, coladoTipo = null, giro = 0) {
  const p = pecas[tipo];
  if (!p || !Number.isInteger(x) || !Number.isInteger(y)) return false;
  const d = pecaNoGiro(p, giro);
  if (x < 0 || y < area.topo || x + d.w > area.w || y + d.h > area.h) return false;
  const r = { x, y, w: d.w, h: d.h };
  if (area.fixos.some(f => cruza(r, f))) return false;
  const largo = { x: x - folga, y: y - folga, w: d.w + folga * 2, h: d.h + folga * 2 };
  const coladoX = { x, y: y - folga, w: d.w, h: d.h + folga * 2 };
  return !retangulosDe(layout, pecas, exceto).some(o => cruza(coladoTipo && tipo === coladoTipo && o.tipo === coladoTipo ? coladoX : largo, o));
}
function lugarLivreNaGrade(area, layout, pecas, tipo, coladoTipo = null) {
  for (const folga of [2, 1, 0]) {
    for (let y = area.topo + 1; y < area.h; y++) {
      for (let x = 1; x < area.w; x++) if (cabeNaGrade(area, layout, pecas, tipo, x, y, null, folga, coladoTipo)) return [x, y];
    }
  }
  return null;
}
function encaixarNaGrade(area, layout, pecas, quantas, ordem, coladoTipo = null, preferidas = null) {
  for (const tipo of ordem) {
    const alvo = quantas[tipo] || 0;
    const lista = layout[tipo] = (layout[tipo] || []).slice(0, alvo);
    // posição que deixou de valer (arquivo mexido) volta pra fila
    for (let i = lista.length - 1; i >= 0; i--) {
      const pos = lista[i];
      if (!Array.isArray(pos)) { lista.splice(i, 1); continue; }
      const g = giroValido(pecas[tipo], pos[2] ?? 0);
      if (!cabeNaGrade(area, layout, pecas, tipo, pos[0], pos[1], { tipo, i }, 0, coladoTipo, g)) {
        lista.splice(i, 1);
      } else if (pos.length > 2 && pos[2] !== g) {
        lista[i] = g ? [pos[0], pos[1], g] : [pos[0], pos[1]];
      }
    }
    while (lista.length < alvo) {
      const pref = preferidas?.[tipo];
      const lugar = pref && cabeNaGrade(area, layout, pecas, tipo, pref[0], pref[1], null, 0, coladoTipo)
        ? [...pref]
        : lugarLivreNaGrade(area, layout, pecas, tipo, coladoTipo);
      if (!lugar) return false;
      lista.push(lugar);
    }
  }
  return true;
}
const areaSala = e => { const s = sala(e); return { w: s.w, h: s.h, topo: PAREDE, fixos: [s.porta] }; };
export function retangulos(e, exceto) { return retangulosDe(e.layout, PECAS, exceto); }
// Cabe ali? Dentro da sala, abaixo da parede, fora da porta e sem encostar em outra
// peça (folga = células livres em volta, pra sobrar corredor). Dois caça-níqueis podem
// ficar colados lado a lado (folga horizontal 0) mantendo o corredor na frente deles.
export function cabe(e, tipo, x, y, exceto = null, folga = 0, giro = null) {
  const g = giro != null ? giro : (exceto && exceto.tipo === tipo ? (e.layout?.[tipo]?.[exceto.i]?.[2] ?? 0) : 0);
  return cabeNaGrade(areaSala(e), e.layout, PECAS, tipo, x, y, exceto, folga, 'caca', g);
}
function lugarLivre(e, tipo) { return lugarLivreNaGrade(areaSala(e), e.layout, PECAS, tipo, 'caca'); }
// Põe no lugar o que ainda não tem posição (máquina nova, estado antigo, sala maior).
const layoutInicial = e => {
  const { w, h, porta } = sala(e);
  return {
    bar: [[w - PECAS.bar.w - 2, PAREDE + 1]],
    dados: [[porta.x - PECAS.dados.w - 1, h - PECAS.dados.h - 1], [porta.x + porta.w + 1, h - PECAS.dados.h - 1]],
    vaso: [[1, h - PECAS.vaso.h - 1], [w - PECAS.vaso.w - 1, h - PECAS.vaso.h - 1]],
  };
};
// Encaixa o que falta, na ordem dada. Devolve false se alguma peça ficou sem lugar.
function encaixar(e, ordem) {
  return encaixarNaGrade(areaSala(e), e.layout, PECAS, quantasPecas(e), ordem, 'caca');
}

// ---- Layout da fazenda (mesma grade de 8 px do salão) ----
// Só os canteiros são fixos; celeiro e barraquinha já vêm de padrão e podem ser movidos;
// moinho, padaria, laticínio, galinheiro e curral são construções compradas e móveis.
export const FAZ_TOPO = 3; // linhas dos pinheiros no fundo
export const PECAS_FAZENDA = {
  // celeiro com feno, caixotes e caixa de venda na frente; o telhado sai 20 px pra cima (pinheiros)
  celeiro:    { nome: 'Celeiro',         w: 15, h: 18, px: [120, 144] },
  moinho:     { nome: 'Moinho de ração', w: 8,  h: 12, px: [60, 96] },
  padaria:    { nome: 'Padaria',         w: 10, h: 12, px: [78, 93] },
  laticinio:  { nome: 'Laticínio',       w: 10, h: 10, px: [78, 75] },
  // cercados maiores que a cerca original (112×47): as vacas precisam de espaço pra andar
  galinheiro: { nome: 'Galinheiro',      w: 16, h: 8,  px: [128, 63] },
  curral:     { nome: 'Curral',          w: 22, h: 9,  px: [176, 71] },
  barraquinha: { nome: 'Barraquinha',    w: 8,  h: 7,  px: [64, 56] },
};
// Área da fazenda em células de 8 px (64×44 = 512×352 px da arte; era 58×40 até a 5.2, só cresceu
// pra direita e pra baixo, então as posições salvas continuam valendo). Os fixos protegem
// os 20 canteiros (mais 1 linha da etiqueta de tempo). O celeiro era fixo até a 5.2.
const TERRENO_FAZENDA = {
  w: 64, h: 44, topo: FAZ_TOPO,
  fixos: [
    { id: 'campo',   x: 1,  y: 4, w: 30, h: 11 },
  ],
};
export const terrenoFazenda = () => TERRENO_FAZENDA;
const PREF_FAZENDA = {
  celeiro:    [42, 3], // onde ficava quando era fixo
  moinho:     [33, 5],
  galinheiro: [2, 17],
  curral:     [2, 27],
  padaria:    [35, 22],
  laticinio:  [47, 24],
  barraquinha: [25, 19],
};
const quantasPecasFazenda = e => ({
  celeiro:    1,
  moinho:     e.fabricas?.moinho ? 1 : 0,
  padaria:    e.fabricas?.padaria ? 1 : 0,
  laticinio:  e.fabricas?.laticinio ? 1 : 0,
  galinheiro: (e.bichos?.galinha?.length || 0) > 0 ? 1 : 0,
  curral:     (e.bichos?.vaca?.length || 0) > 0 ? 1 : 0,
  barraquinha: 1,
});
const FAZ_PELO_TAMANHO = Object.keys(PECAS_FAZENDA).sort((a, b) => PECAS_FAZENDA[b].w * PECAS_FAZENDA[b].h - PECAS_FAZENDA[a].w * PECAS_FAZENDA[a].h);
export function retangulosFazenda(e, exceto = null) { return retangulosDe(e.fazendaLayout, PECAS_FAZENDA, exceto); }
export function cabeFazenda(e, tipo, x, y, exceto = null, folga = 0) {
  return cabeNaGrade(TERRENO_FAZENDA, e.fazendaLayout, PECAS_FAZENDA, tipo, x, y, exceto, folga);
}
function lugarLivreFazenda(e, tipo) {
  const pref = PREF_FAZENDA[tipo];
  if (pref && cabeFazenda(e, tipo, pref[0], pref[1])) return [...pref];
  return lugarLivreNaGrade(TERRENO_FAZENDA, e.fazendaLayout, PECAS_FAZENDA, tipo);
}
export function garantirFazendaLayout(e) {
  if (!e.fazendaLayout || typeof e.fazendaLayout !== 'object') e.fazendaLayout = {};
  const q = quantasPecasFazenda(e);
  for (const tipo of Object.keys(e.fazendaLayout)) if (!Object.hasOwn(PECAS_FAZENDA, tipo)) delete e.fazendaLayout[tipo];
  if (!encaixarNaGrade(TERRENO_FAZENDA, e.fazendaLayout, PECAS_FAZENDA, q, Object.keys(PECAS_FAZENDA), null, PREF_FAZENDA)) {
    e.fazendaLayout = {};
    encaixarNaGrade(TERRENO_FAZENDA, e.fazendaLayout, PECAS_FAZENDA, q, FAZ_PELO_TAMANHO, null, PREF_FAZENDA);
  }
  e.fazenda4 = true;
  return e;
}
// Peças maiores primeiro: é a ordem que mais aproveita a sala.
const PELO_TAMANHO = Object.keys(PECAS).sort((a, b) => PECAS[b].w * PECAS[b].h - PECAS[a].w * PECAS[a].h);
// Põe no lugar o que ainda não tem posição (máquina nova, estado antigo, sala maior).
// Se não couber do jeito que a pessoa arrumou (salão pequeno com muita mesa grande),
// reorganiza a sala inteira, maiores primeiro.
export function garantirLayout(e) {
  garantirDecoracao(e);
  if (!e.layout) e.layout = layoutInicial(e);
  // 5.2: caça-níquel ficou mais estreito (2×6) e cola lado a lado, e os dados rosas viraram
  // 2 peças (uma de cada lado da porta). Em saves antigos, reencaixa os dois sem mexer no resto.
  if (!e.salao3) {
    if (Array.isArray(e.layout.caca)) e.layout.caca = [];
    e.layout.dados = [];
    for (const [dx, dy] of layoutInicial(e).dados) if (cabe(e, 'dados', dx, dy)) e.layout.dados.push([dx, dy]);
    e.salao3 = true;
  }
  if (encaixar(e, Object.keys(quantasPecas(e)))) return e;
  e.layout = layoutInicial(e);
  if (!encaixar(e, PELO_TAMANHO)) { e.layout = {}; encaixar(e, PELO_TAMANHO); }
  return e;
}
export const lugares = e => nivel(e, 'salao');
// 5.1.5 pôs um degrau a mais no salão (antes 6/10/14/19/24). Quem já tinha 19 ou 24
// lugares sobe pro nível de 21 ou 25, pra ninguém ficar com máquina sobrando.
export function migrarSalao(e) {
  if (e.salao2) return e;
  if (e.niveis.salao >= 3) e.niveis.salao += 1;
  e.salao2 = true;
  return e;
}
// 5.1.6: a fazenda nova. O celeiro de 4 níveis vira o de 10 sem perder espaço (200 → 200,
// 600 → 750, 1.500 → 1.500), e quem pagou a irrigação, que saiu, recebe os 6.000 de volta.
// Devolve quanto volta pra carteira (o servidor é quem mexe nela).
const CELEIRO_ANTIGO = [0, 3, 7, 10];
export function migrarFazenda(e) {
  if (e.fazenda2) return 0;
  e.niveis.celeiro = CELEIRO_ANTIGO[e.niveis.celeiro] ?? 10;
  const devolve = e.niveis.irrigacao ? 6000 : 0;
  delete e.niveis.irrigacao;
  if (e.legado) delete e.legado.irrigacao;
  e.encomendas ??= []; e.encomendasN ??= 0; e.visto ??= e.ultimo; e.niveis.fazendeiro ??= 0;
  e.fazenda2 = true;
  garantirEncomendas(e, e.ultimo);
  return devolve;
}

// ---- Encomendas ----
// Quadro com 3 pedidos que pagam 1,75× o preço do bar. Entregou ou trocou, a vaga
// espera um pouco e chega outro; pedido parado vence em 6 h (senão ficava pra sempre o
// mesmo, sem as culturas novas). O tamanho acompanha o celeiro (10% a 30% dele por
// pedido), pra valer no começo e no fim. Pensadas pra somar uns 5% da renda de quem
// entrega 3 a 5 por dia. O sorteio é fixo pela conta e pelo número do pedido, então o
// app e o servidor mostram o mesmo pedido sem combinar.
export const ENCOMENDAS = { vagas: 3, premio: 1.75, espera: 3 * HORA, troca: 30 * MIN, validade: 6 * HORA };
function sorteador(semente) {
  let a = semente >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function novaEncomenda(e, agora) {
  const n = e.encomendasN++;
  const rnd = sorteador(Math.floor(e.inicio / 1000) ^ Math.imul(n + 1, 2654435761));
  const liberadas = Object.keys(CULTURAS).filter(c => e.culturas[c]);
  const tipos = liberadas.length > 1 && rnd() < 0.5 ? 2 : 1;
  const itens = {};
  let valor = 0;
  for (let k = 0; k < tipos; k++) {
    const opcoes = liberadas.filter(c => !itens[c]);
    const c = opcoes[Math.floor(rnd() * opcoes.length)];
    const q = Math.max(5, Math.round(capacidadeCeleiro(e) * (0.10 + rnd() * 0.20) / tipos / 5) * 5);
    itens[c] = q; valor += q * CULTURAS[c].preco;
  }
  // Proporcional ao pedido: arredondar pra 5 fazia 5 milhos pagarem mais por milho que 10.
  return { itens, paga: Math.max(5, Math.round(valor * ENCOMENDAS.premio * multiplicadorGeral(e))), vence: agora + ENCOMENDAS.validade };
}
export function garantirEncomendas(e, agora) {
  e.encomendas ??= []; e.encomendasN ??= 0;
  for (let i = 0; i < ENCOMENDAS.vagas; i++) {
    const v = e.encomendas[i];
    // Pedido de antes da 5.2.3 (sem prazo) ganha 1 h antes de vencer.
    if (v?.itens && v.vence == null) v.vence = agora + HORA;
    if (!v || (v.volta != null && v.volta <= agora) || (v.vence != null && v.vence <= agora)) e.encomendas[i] = novaEncomenda(e, agora);
  }
  return e;
}
export const podeEntregar = (e, enc) => Boolean(enc?.itens) && Object.entries(enc.itens).every(([c, q]) => (e.estoque[c] || 0) >= q - 1e-9);

export const usados = e => Object.values(e.maquinas).reduce((a, b) => a + b, 0);
// Preço redondo: de 5 em 5 até 1.000, de 50 em 50 até 10.000, depois de 100 em 100.
const redondo = v => { const p = v < 1000 ? 5 : v < 10000 ? 50 : 100; return Math.round(v / p) * p; };
export const custoMaquina = (e, id) => redondo(MAQUINAS[id].custo * CRESCE ** e.maquinas[id]);
// Quanto volta ao vender a última máquina desse tipo (null se não tem nenhuma).
export const valorVendaMaquina = (e, id) => e.maquinas[id] ? redondo(MAQUINAS[id].custo * CRESCE ** (e.maquinas[id] - 1) * DEVOLVE) : null;
export const custoMelhoria = (e, id) => MELHORIAS[id].custo[e.niveis[id]] ?? null;
export const cofreHoras = e => nivel(e, 'cofre') + legado(e, 'cofre') * 2;
export const capacidadeCeleiro = e => nivel(e, 'celeiro');
// Até quando o fazendeiro trabalha sozinho: as horas dele (melhoria própria, separada do
// cofre) depois da última vez que você abriu o cassino.
export const fazendeiroAte = e => (e.visto ?? e.ultimo) + nivel(e, 'fazendeiro') * HORA;
export const totalEstoque = e => Object.values(e.estoque).reduce((a, b) => a + b, 0);
export const tempoCultura = (e, c) => CULTURAS[c].tempo * (1 - nivel(e, 'adubo') / 100);

export function multiplicadorGeral(e) {
  let m = 1 + legado(e, 'fama') * 0.10;
  if (e.funcionarios.cast) m *= 1.10;
  return m;
}
export function produtosNoBar(e) {
  if (!e.niveis.bar) return [];
  return Object.keys(e.estoque).filter(c => e.estoque[c] >= 0.01);
}
const fatorBarman = e => e.funcionarios.neves ? BARMAN : 1;
// Preço de uma porção no bar (já com o Barman, sem a fama/gerente e a inauguração).
export const precoBar = (e, c) => CULTURAS[c].preco * fatorBarman(e);
// ---- Cozinha do bar (5.2) ----
// O bar também serve pratos feitos com o que está na despensa. Cada prato vendido paga
// o valor do item × 1,4 (1,2 até a 5.2.6, quando a cozinha ainda dava bônus) e o
// bar sempre deixa 3 de cada guardados pro balcão e pras receitas.
// 5.2.8: vende devagar e sem parar: 1/COZINHA_HORAS do que tem a mais que a reserva, por hora.
// Antes eram ~15 de cada por hora, a despensa zerava em 1 h e o coin/h nunca era de verdade.
export const COZINHA = {
  ovo:       { nome: 'Ovos mexidos' },
  leite:     { nome: 'Copo de leite' },
  pao:       { nome: 'Pão na chapa' },
  iogurte:   { nome: 'Milkshake de morango' },
  croissant: { nome: 'Croissant' },
  queijo:    { nome: 'Porção de queijo' },
};
export const COZINHA_PRECO = 1.4, COZINHA_CAPRICHADA = 3, COZINHA_RESERVA = 3, COZINHA_HORAS = 4;
export const precoCozinha = e => e.niveis.bar >= 2 ? COZINHA_CAPRICHADA : COZINHA_PRECO;
// quantos pratos daquele item saem por hora (cai junto com o estoque, nunca zera)
export const porHoraPrato = (e, k) => Math.max(0, (e.despensa?.[k] || 0) - COZINHA_RESERVA) / COZINHA_HORAS;
export const precoPrato = (e, k) => ITENS[k].valor * precoCozinha(e);
export function pratosNoBar(e) {
  if (!e.niveis.bar) return [];
  return Object.keys(COZINHA).filter(k => (e.despensa?.[k] || 0) > COZINHA_RESERVA + 0.01);
}
export function rendaCozinha(e) {
  return pratosNoBar(e).reduce((t, k) => t + porHoraPrato(e, k) * precoPrato(e, k), 0) * multiplicadorGeral(e);
}
export function taxaBase(e) {
  let t = 0;
  for (const [id, m] of Object.entries(MAQUINAS)) {
    const equipe = m.mesa ? (e.funcionarios.ll ? 1.2 : 1) : (e.funcionarios.gg ? 1.3 : 1);
    t += e.maquinas[id] * m.taxa * equipe * (1 + nivelFama(e, id) * FAMA_BONUS);
  }
  return t;
}
// Quantas porções de cada produto os clientes do bar pedem por hora. A parte fixa
// faz o bar valer a pena já no começo, cada canteiro traz mais freguês (quem joga
// pela fazenda vende mais) e o resto cresce com o movimento do cassino.
// 5.1.4: a renda dobrou; o /120 mantém o gasto do celeiro igual ao de antes.
// 5.1.6: cada canteiro traz 1 porção/h de pedido (era 0,5), pra os canteiros caros valerem.
// 5.2.8: /120 de novo (na 5.2.7 foi /90); o que o bar perdeu foi pras máquinas.
export const BAR_MOV = 120;
export function consumoBar(e) { return 4 + e.canteiros.length + taxaBase(e) / BAR_MOV; }
// Fichas por hora que o bar fatura vendendo o que tem no celeiro.
export function rendaBar(e) {
  const pedido = consumoBar(e);
  return produtosNoBar(e).reduce((t, c) => t + pedido * precoBar(e, c), 0) * multiplicadorGeral(e);
}
// Fichas por hora: as máquinas mais as vendas do bar. Com "agora",
// conta também a inauguração (×2 nas primeiras 48 h).
export function taxaHora(e, agora) {
  const t = taxaBase(e) * multiplicadorGeral(e) + rendaBar(e) + rendaCozinha(e);
  return emInauguracao(e, agora) ? t * INAUGURACAO_FATOR : t;
}
// 5.2.8: o coin/h que aparece na tela é a média das próximas PREVISAO_HORAS se você não voltar,
// com as regras de verdade (prato vendendo menos, celeiro esvaziando, fazendeiro, inauguração).
// A taxaHora é a deste minuto e continua valendo pro cofre, as gorjetas e as ajudas.
// bar = só o bar (colheita + cozinha), sem a inauguração, como a etiqueta do bar no salão.
export const PREVISAO_HORAS = 3;
export function previsao(e, agora) {
  const x = structuredClone(e);
  avancar(x, agora);
  x.cofre = 0;
  const passo = 10 * MIN, fim = agora + PREVISAO_HORAS * HORA;
  let bar = 0;
  for (let t = agora; t < fim; t += passo) {
    bar += (rendaBar(x) + rendaCozinha(x)) * passo / HORA;
    avancar(x, t + passo);
  }
  return { total: x.cofre / PREVISAO_HORAS, bar: bar / PREVISAO_HORAS };
}

function virarDia(e, agora) {
  const d = diaDe(agora);
  if (d !== e.dia) { e.dia = d; e.cliquesHoje = 0; e.visitasHoje = 0; e.ajudasHoje = {}; e.famaHoje = {}; e.gorjetasHoje = 0; }
}

// Na colheita o canteiro é replantado: a "próxima" escolhida pelo jogador, ou a mesma.
function replantar(cant) {
  if (cant.proxima) { cant.cultura = cant.proxima; delete cant.proxima; }
  return cant;
}
// Venda direta: a fração de coin que sobra fica guardada pra próxima venda.
function venderPorcoes(e, c, n) {
  const total = n * precoVenda(c) + (e.troco || 0);
  const v = Math.floor(total + 1e-6);
  e.troco = total - v;
  if (v) ganhar(e, v);
  return v;
}
// Guarda a colheita no celeiro. Cheio, o que chegou toma o lugar do produto que tem mais
// guardado, até os dois ficarem iguais (5.2.4: antes saía sempre o mais barato, e de noite
// o milho zerava e saía do bar). Devolve o que não coube e o que saiu pra dar lugar, pra
// quem chamou vender na feira.
function guardarColheita(e, c, porcoes) {
  const livre = Math.max(0, capacidadeCeleiro(e) - totalEstoque(e));
  const guarda = Math.min(livre, porcoes);
  e.estoque[c] = (e.estoque[c] || 0) + guarda;
  let sobra = porcoes - guarda;
  const saiu = {};
  for (let volta = 0; sobra > 1e-9 && volta < 200; volta++) {
    const maior = Object.keys(e.estoque).filter(k => k !== c && e.estoque[k] > e.estoque[c] + 1e-6)
      .sort((a, b) => e.estoque[b] - e.estoque[a] || CULTURAS[a].preco - CULTURAS[b].preco)[0];
    if (!maior) break;
    // metade da diferença: depois da troca os dois ficam iguais
    const q = Math.min(sobra, (e.estoque[maior] - e.estoque[c]) / 2);
    e.estoque[maior] -= q; e.estoque[c] += q; sobra -= q;
    saiu[maior] = (saiu[maior] || 0) + q;
  }
  return { sobra, saiu };
}

// Avança o tempo de "e.ultimo" até "agora", de minuto em minuto. Máximo 14 dias
// de uma vez (o cofre enche muito antes disso).
export function avancar(e, agora) {
  garantirLayout(e); garantirFazenda(e, agora);
  if (agora <= e.ultimo) return e;
  let t = e.ultimo;
  const fim = Math.min(agora, t + 14 * DIA);
  while (t < fim) {
    const passo = Math.min(MIN, fim - t);
    const h = passo / HORA;
    // Cassino: produção vai pro cofre até o limite de horas.
    const taxa = taxaHora(e, t);
    const limite = taxa * cofreHoras(e);
    const cheio = e.cofre >= limite;
    if (!cheio) e.cofre = Math.min(limite, e.cofre + taxa * h);
    // Bar vende um pouco de cada produto (com o cofre cheio ele fecha e não gasta).
    if (e.niveis.bar && !cheio) {
      const gasto = consumoBar(e) * h;
      for (const c of produtosNoBar(e)) e.estoque[c] = Math.max(0, e.estoque[c] - gasto);
      // cozinha: tira os pratos vendidos da despensa, sem passar da reserva
      for (const k of pratosNoBar(e)) {
        const resta = e.despensa[k] - porHoraPrato(e, k) * h;
        e.despensa[k] = resta < COZINHA_RESERVA + 0.01 ? COZINHA_RESERVA : resta;
      }
    }
    t += passo;
    // Fazendeiro: colhe e replanta o que ficou pronto até as horas dele depois da sua
    // última visita (e.visto); depois disso a colheita espera você. O que não cabe no
    // celeiro vai pra feira e o dinheiro cai no cofre, mesmo acima do limite das máquinas.
    if (t <= fazendeiroAte(e)) {
      const retomou = e.visto ?? e.ultimo;
      if (e.niveis.tratador) tratar(e, t);
      e.canteiros.forEach(cant => {
        if (!cant) return;
        while (cant.plantado + tempoCultura(e, cant.cultura) <= t) {
          const { sobra, saiu } = guardarColheita(e, cant.cultura, CULTURAS[cant.cultura].porcoes);
          if (sobra) e.cofre += sobra * precoVenda(cant.cultura);
          for (const [k, q] of Object.entries(saiu)) e.cofre += q * precoVenda(k);
          // Ficou pronto antes da sua visita (esperando você): é uma colheita só, e o
          // replantio conta da visita. Senão ele colhia de uma vez todas as horas em que
          // esteve parado, e aparecia uma segunda coleta logo depois da primeira.
          const pronto = cant.plantado + tempoCultura(e, cant.cultura);
          cant.plantado = pronto < retomou ? retomou : pronto;
          replantar(cant);
        }
      });
    }
  }
  e.ultimo = agora;
  virarDia(e, agora);
  garantirBalcao(e, agora);
  return garantirEncomendas(e, agora);
}

// Tratador: recolhe o que ficou pronto (se couber na despensa) e dá ração a quem tem fome.
function tratar(e, t) {
  for (const [tipo, b] of Object.entries(BICHOS)) for (const bicho of e.bichos?.[tipo] || []) {
    if (bichoPronto(bicho, tipo, t) && livreDespensa(e) >= qtdBicho(tipo)) { guardar(e, b.da, qtdBicho(tipo)); bicho.comeu = null; }
    if (bicho.comeu == null && quanto(e, 'racao') >= b.come) { tirar(e, 'racao', b.come); bicho.comeu = t; }
  }
}

function ganhar(e, valor) {
  e.fichas += valor;
  e.ganhoTemporada += valor;
}

// ---- Ações (cada uma devolve { ok, erro?, ... }) ----
export const acoes = {
  coletar(e) {
    const v = Math.floor(e.cofre + 1e-6); // soma de minutos deixa 5,9999…
    if (v < 1) return { ok: false, erro: 'O cofre está vazio.' };
    e.cofre -= v; ganhar(e, v);
    return { ok: true, valor: v };
  },
  plantar(e, i, cultura, agora) {
    if (!e.culturas[cultura]) return { ok: false, erro: 'Semente ainda não liberada.' };
    if (i < 0 || i >= e.canteiros.length || e.canteiros[i]) return { ok: false, erro: 'Canteiro ocupado.' };
    e.canteiros[i] = { cultura, plantado: agora };
    return { ok: true };
  },
  colher(e, i, agora) {
    const cant = e.canteiros[i];
    if (!cant) return { ok: false, erro: 'Nada plantado.' };
    if (cant.plantado + tempoCultura(e, cant.cultura) > agora) return { ok: false, erro: 'Ainda não está pronto.' };
    const { sobra, saiu } = guardarColheita(e, cant.cultura, CULTURAS[cant.cultura].porcoes);
    // O que não coube no celeiro (e o mais barato que saiu pra dar lugar) é vendido na hora, barato.
    let venda = sobra ? venderPorcoes(e, cant.cultura, sobra) : 0;
    for (const [k, q] of Object.entries(saiu)) venda += venderPorcoes(e, k, q);
    e.canteiros[i] = replantar({ ...cant, plantado: agora });
    return { ok: true, porcoes: CULTURAS[cant.cultura].porcoes - sobra, venda };
  },
  // Escolhe o que entra no lugar quando este canteiro for colhido (null volta pra mesma).
  proxima(e, i, cultura) {
    const cant = e.canteiros[i];
    if (!cant) return { ok: false, erro: 'Canteiro vazio: é só plantar.' };
    if (cultura != null && !e.culturas[cultura]) return { ok: false, erro: 'Semente ainda não liberada.' };
    if (cultura == null || cultura === cant.cultura) delete cant.proxima; else cant.proxima = cultura;
    return { ok: true };
  },
  // Tira o que está plantado (perde o que estava crescendo).
  arrancar(e, i) {
    if (!e.canteiros[i]) return { ok: false, erro: 'Canteiro já está vazio.' };
    e.canteiros[i] = null;
    return { ok: true };
  },
  // Entrega uma encomenda com o que tem no celeiro.
  entregar(e, i, agora) {
    const enc = e.encomendas?.[i];
    if (!enc?.itens) return { ok: false, erro: 'Esse pedido ainda não chegou.' };
    if (!podeEntregar(e, enc)) return { ok: false, erro: 'Falta coisa no celeiro.' };
    for (const [c, q] of Object.entries(enc.itens)) e.estoque[c] -= q;
    ganhar(e, enc.paga);
    e.encomendas[i] = { volta: agora + ENCOMENDAS.espera };
    return { ok: true, valor: enc.paga };
  },
  // Descarta o pedido; outro chega em meia hora.
  trocarEncomenda(e, i, agora) {
    if (!e.encomendas?.[i]?.itens) return { ok: false, erro: 'Esse pedido ainda não chegou.' };
    e.encomendas[i] = { volta: agora + ENCOMENDAS.troca };
    return { ok: true };
  },
  // n: quantas porções (5.2.4); sem n vende tudo, como antes.
  vender(e, cultura, quantas = null) {
    const tem = Math.floor(e.estoque[cultura] || 0);
    const n = Math.min(tem, quantas ?? tem);
    if (n < 1) return { ok: false, erro: 'Nada pra vender.' };
    e.estoque[cultura] -= n;
    return { ok: true, valor: venderPorcoes(e, cultura, n) };
  },
  liberar(e, cultura) {
    const c = CULTURAS[cultura];
    if (!c || e.culturas[cultura]) return { ok: false, erro: 'Já liberada.' };
    if (e.fichas < c.desbloqueio) return { ok: false, erro: 'Coins insuficientes.' };
    e.fichas -= c.desbloqueio; e.culturas[cultura] = true;
    return { ok: true };
  },
  comprarMaquina(e, id) {
    const m = MAQUINAS[id];
    if (!m) return { ok: false, erro: '?' };
    if (e.maquinas[id] >= m.max) return { ok: false, erro: 'Já tem o máximo.' };
    if (usados(e) >= lugares(e)) return { ok: false, erro: 'Salão cheio. Amplie o salão.' };
    const c = custoMaquina(e, id);
    if (e.fichas < c) return { ok: false, erro: 'Coins insuficientes.' };
    e.fichas -= c; e.maquinas[id]++;
    garantirLayout(e);
    return { ok: true };
  },
  // Volta pra carteira sem contar como ganho da temporada (não é renda).
  venderMaquina(e, id) {
    if (!MAQUINAS[id]) return { ok: false, erro: '?' };
    const v = valorVendaMaquina(e, id);
    if (v == null) return { ok: false, erro: 'Você não tem essa máquina.' };
    e.maquinas[id]--; e.fichas += v;
    garantirLayout(e);
    return { ok: true, valor: v };
  },
  melhorar(e, id) {
    const c = custoMelhoria(e, id);
    if (c == null) return { ok: false, erro: 'Já está no máximo.' };
    if (id === 'moinho' && !e.fabricas?.moinho) return { ok: false, erro: 'Construa o moinho primeiro.' };
    if (e.fichas < c) return { ok: false, erro: 'Coins insuficientes.' };
    e.fichas -= c; e.niveis[id] = (e.niveis[id] || 0) + 1;
    if (id === 'canteiros') e.canteiros.push(null);
    garantirLayout(e);
    return { ok: true };
  },
  // Lojinha das estrelas: paga em estrelas, não em coins.
  legado(e, id) {
    const c = custoLegado(e, id);
    if (c == null) return { ok: false, erro: 'Já está no máximo.' };
    if (e.estrelas < c) return { ok: false, erro: 'Estrelas insuficientes.' };
    e.estrelas -= c; e.legado = { ...e.legado, [id]: legado(e, id) + 1 };
    aplicarLegado(e); garantirLayout(e);
    return { ok: true };
  },
  contratar(e, id) {
    const f = FUNCIONARIOS[id];
    if (!f || e.funcionarios[id]) return { ok: false, erro: 'Já contratado.' };
    if (e.fichas < f.custo) return { ok: false, erro: 'Coins insuficientes.' };
    e.fichas -= f.custo; e.funcionarios[id] = true;
    return { ok: true };
  },
  // Arrastar uma peça no modo de editar o salão ou a fazenda.
  mover(e, tipo, i, x, y, mapa = 'cassino') {
    if (mapa === 'fazenda') {
      garantirFazendaLayout(e);
      const lista = e.fazendaLayout?.[tipo];
      if (!lista || !Number.isInteger(i) || !lista[i]) return { ok: false, erro: 'Essa construção não existe.' };
      if (!cabeFazenda(e, tipo, x, y, { tipo, i })) return { ok: false, erro: 'Não cabe aí.' };
      lista[i] = [x, y];
      return { ok: true };
    }
    const lista = e.layout?.[tipo];
    if (!lista || !Number.isInteger(i) || !lista[i]) return { ok: false, erro: 'Essa peça não existe.' };
    const giro = giroValido(PECAS[tipo], lista[i][2] ?? 0);
    if (!cabe(e, tipo, x, y, { tipo, i }, 0, giro)) return { ok: false, erro: 'Não cabe aí.' };
    lista[i] = giro ? [x, y, giro] : [x, y];
    return { ok: true };
  },
  // Girar uma peça do salão pro próximo desenho disponível (só se couber no mesmo lugar).
  girar(e, tipo, i) {
    const p = Object.hasOwn(PECAS, tipo) ? PECAS[tipo] : null;
    const lista = p ? e.layout?.[tipo] : null;
    if (!lista || !Number.isInteger(i) || !lista[i]) return { ok: false, erro: 'Essa peça não existe.' };
    if (!p.giros || p.giros.length < 2) return { ok: false, erro: 'Essa peça não gira.' };
    const [x, y, atualRaw = 0] = lista[i];
    const proximo = (giroValido(p, atualRaw) + 1) % p.giros.length;
    if (!cabe(e, tipo, x, y, { tipo, i }, 0, proximo)) return { ok: false, erro: 'Não cabe aí.' };
    lista[i] = proximo ? [x, y, proximo] : [x, y];
    return { ok: true, giro: proximo };
  },
  // Decoração cosmética do salão (chão, parede ou peça solta na grade).
  decoracao(e, categoria, id) {
    garantirDecoracao(e);
    const d = e.decoracao;
    if (categoria === 'chao' || categoria === 'parede') {
      const mapa = categoria === 'chao' ? CHAOS : PAREDES;
      const tem = categoria === 'chao' ? d.chaos : d.paredes;
      const item = Object.hasOwn(mapa, id) ? mapa[id] : null;
      if (!item) return { ok: false, erro: 'Decoração desconhecida.' };
      if (!tem[id]) {
        if (e.fichas < item.custo) return { ok: false, erro: 'Coins insuficientes.' };
        e.fichas -= item.custo;
        tem[id] = true;
      }
      d[categoria] = id;
      return { ok: true, comprou: item.custo > 0 };
    }
    if (categoria === 'peca') {
      const item = Object.hasOwn(DECOR_PECAS, id) ? DECOR_PECAS[id] : null;
      if (!item) return { ok: false, erro: 'Decoração desconhecida.' };
      if (d.pecas[id] >= item.max) return { ok: false, erro: 'Já tem o máximo.' };
      garantirLayout(e);
      if (!lugarLivre(e, id)) return { ok: false, erro: 'Sem espaço no salão. Amplie o salão.' };
      if (e.fichas < item.custo) return { ok: false, erro: 'Coins insuficientes.' };
      e.fichas -= item.custo;
      d.pecas[id]++;
      garantirLayout(e);
      return { ok: true, comprou: true };
    }
    return { ok: false, erro: 'Decoração desconhecida.' };
  },
  // Remove uma peça decorativa do salão e devolve parte dos coins (não conta como renda).
  removerDecoracao(e, id) {
    garantirDecoracao(e);
    if (!Object.hasOwn(DECOR_PECAS, id)) return { ok: false, erro: 'Decoração desconhecida.' };
    if (!(e.decoracao.pecas[id] > 0)) return { ok: false, erro: 'Você não tem essa decoração.' };
    const valor = valorRemoverDecoracao(id);
    e.decoracao.pecas[id]--;
    e.fichas += valor;
    garantirLayout(e);
    return { ok: true, valor };
  },
  // Alavanca: vale 30 s de produção (mínimo 1), até CLIQUES_DIA por dia.
  clicar(e, agora) {
    virarDia(e, agora);
    e.cliquesRecentes = e.cliquesRecentes.filter(t => agora - t < 1000);
    if (e.cliquesRecentes.length >= CLIQUES_POR_SEGUNDO) return { ok: false, erro: 'Calma!' };
    if (e.cliquesHoje >= CLIQUES_DIA) return { ok: false, erro: 'A alavanca esfriou. Volta amanhã.' };
    e.cliquesRecentes.push(agora); e.cliquesHoje++;
    const v = Math.max(1, Math.floor(taxaHora(e, agora) / 120 * (e.funcionarios.cast ? 2 : 1)));
    ganhar(e, v);
    return { ok: true, valor: v };
  },
  // Visita surpresa: um amigo atravessa a tela; pegar vale 20 min de produção.
  visita(e, agora) {
    virarDia(e, agora);
    if (e.visitasHoje >= VISITAS_DIA) return { ok: false, erro: 'Chega de visita hoje.' };
    e.visitasHoje++;
    const v = Math.max(10, Math.floor(taxaHora(e, agora) / 3));
    ganhar(e, v);
    return { ok: true, valor: v };
  },
  // Ajudar um amigo: uma vez por dia por amigo, os dois ganham 30 min.
  ajudar(e, amigo, agora) {
    virarDia(e, agora);
    if (e.ajudasHoje[amigo]) return { ok: false, erro: 'Você já ajudou hoje.' };
    e.ajudasHoje[amigo] = true;
    const v = Math.max(15, Math.floor(taxaHora(e, agora) / 2));
    ganhar(e, v);
    return { ok: true, valor: v };
  },
};

// Estrelas da temporada: 1 pra todo mundo, 2 com um dos lados no máximo (cassino ou
// fazenda) e 3 com os dois. Os lados custam parecido (~230 mil e ~255 mil), então
// especializar vale tanto num quanto no outro.
export const ESTRELAS_MAXIMO = 3, ESTRELAS_LADO = 2, ESTRELAS_BASE = 1;
// Melhorias que ficam no salão; o resto é da fazenda.
const MELHORIAS_CASSINO = new Set(['salao', 'cofre', 'bar']);
export function faltamPorLado(e) {
  let cassino = 0, fazenda = 0;
  for (const [id, m] of Object.entries(MAQUINAS)) cassino += m.max - e.maquinas[id];
  for (const id of Object.keys(FUNCIONARIOS)) if (!e.funcionarios[id]) cassino++;
  for (const [id, m] of Object.entries(MELHORIAS)) {
    const f = m.valores.length - 1 - e.niveis[id];
    if (MELHORIAS_CASSINO.has(id)) cassino += f; else fazenda += f;
  }
  for (const id of Object.keys(CULTURAS)) if (!e.culturas[id]) fazenda++;
  for (const [id, b] of Object.entries(BICHOS)) fazenda += b.max - (e.bichos?.[id]?.length || 0);
  for (const id of Object.keys(FABRICAS)) if (!e.fabricas?.[id]) fazenda++;
  return { cassino, fazenda };
}
export function faltamProMaximo(e) {
  const f = faltamPorLado(e);
  return f.cassino + f.fazenda;
}
export function estrelasGanhas(e) {
  const f = faltamPorLado(e);
  return ESTRELAS_BASE + (f.cassino === 0) + (f.fazenda === 0);
}
export function fimTemporada(e, agora) {
  const novas = estrelasGanhas(e);
  const culturas = legado(e, 'sementes') ? e.culturas : undefined;
  return { novas, estado: novoEstado(agora, e.estrelas + novas, e.temporada + 1, e.legado, culturas) };
}
export function diaTemporada(e, agora) { return Math.floor((agora - e.inicio) / DIA) + 1; }

// O amigo que recebe a ajuda ganha meia hora da produção dele.
// Quem recebe ganha o mesmo que quem ajudou: metade da renda por hora de quem ajuda (5.2.3).
// Antes era metade da renda de quem recebe, e ajudar um amigo pequeno quase não fazia diferença.
export function receberAjuda(e, valor) {
  const v = Math.max(15, Math.floor(Number(valor) || 0));
  ganhar(e, v);
  return v;
}

// Só no servidor de teste: faz o tempo "ter passado" recuando todas as marcas.
export function recuarTempo(e, ms) {
  e.inicio -= ms; e.ultimo -= ms; if (e.visto != null) e.visto -= ms;
  // a inauguração anda junto, senão o tempo pulado cai antes dela e rende sem o ×2
  if (e.inauguracao) { e.inauguracao.de -= ms; e.inauguracao.ate -= ms; }
  for (const c of e.canteiros) if (c) c.plantado -= ms;
  for (const v of e.encomendas || []) { if (v.volta != null) v.volta -= ms; if (v.vence != null) v.vence -= ms; }
  for (const lista of Object.values(e.bichos || {})) for (const b of lista) if (b.comeu != null) b.comeu -= ms;
  for (const f of Object.values(e.fabricas || {})) for (const p of f.fila) p.fim -= ms;
  for (const v of e.balcao || []) { if (v.ate != null) v.ate -= ms; if (v.volta != null) v.volta -= ms; }
}

// ==== Fazenda de verdade (5.2): bichos, fábricas, balcão e barraquinha ====
// Inspirada nas fazendas de celular: a colheita vira ração, a ração alimenta os bichos,
// os bichos dão ovo e leite e as fábricas transformam tudo em produto que vale mais.
// É a parte "ativa" da fazenda: os canteiros continuam rendendo sozinhos (fazendeiro),
// mas bicho só produz se alguém der comida, e o que fica pronto espera você recolher.
// Ovo, leite e produtos ficam na despensa; a colheita continua no celeiro (e no bar).
export const ITENS = {
  racao:     { nome: 'Ração',             valor: 1,  icone: 'feno' },
  ovo:       { nome: 'Ovo',               valor: 12, icone: 'eggs_brown' }, // 5.2: ovo e leite 1,5× (e o que leva eles, mantendo a margem),
  leite:     { nome: 'Leite',             valor: 30, icone: 'coffee_milkjug' },
  pao:       { nome: 'Pão de milho',      valor: 28, icone: 'pastry_bread' },
  iogurte:   { nome: 'Iogurte de morango', valor: 60, icone: 'soymilk_strawberry' },
  croissant: { nome: 'Croissant',         valor: 85, icone: 'pastry_croissant' },
  queijo:    { nome: 'Queijo',            valor: 120, icone: 'cheese_gouda' },
};
// come: ração por refeição; tempo: da comida até o produto ficar pronto.
// Quanto sai de cada refeição (1 se a espécie não disser).
export const BICHOS = {
  galinha: { nome: 'Galinha', come: 1, tempo: 15 * MIN, da: 'ovo',   custo: [250, 400, 600, 850, 1200, 1700], max: 6 },
  // qtd: quanto sai por refeição. 5.2.6: a vaca dá 3 leites (com 1 rendia igual a uma galinha
  // custando até 7×; com 3 rende ~135/h, umas 3× a galinha) e vai até 5 vacas.
  vaca:    { nome: 'Vaca',    come: 2, tempo: 40 * MIN, da: 'leite', qtd: 3, custo: [1800, 2600, 3600, 5000, 7000], max: 5 },
};
export const qtdBicho = tipo => BICHOS[tipo].qtd ?? 1;
export const FABRICAS = {
  moinho:    { nome: 'Moinho de ração', custo: 300 },
  padaria:   { nome: 'Padaria',          custo: 1500 },
  laticinio: { nome: 'Laticínio',        custo: 4000 },
};
// pede: da colheita (celeiro) ou da despensa; faz: quantos saem de uma vez.
export const RECEITAS = {
  racao:     { fabrica: 'moinho',    tempo: 2 * MIN,  faz: 3, pede: { milho: 2 } },
  pao:       { fabrica: 'padaria',   tempo: 5 * MIN,  faz: 1, pede: { milho: 3, ovo: 1 } },
  croissant: { fabrica: 'padaria',   tempo: 15 * MIN, faz: 1, pede: { milho: 2, leite: 2 } },
  iogurte:   { fabrica: 'laticinio', tempo: 10 * MIN, faz: 1, pede: { morango: 4, leite: 1 } },
  queijo:    { fabrica: 'laticinio', tempo: 15 * MIN, faz: 1, pede: { leite: 3 } },
};
export const FILA = 3; // receitas na fila de cada fábrica
export const filaDe = (e, id) => id === 'moinho' ? nivel(e, 'moinho') : FILA; // o moinho cresce com a melhoria
// ...e cada receita de ração rende mais: 3/4/5/6 (no máximo, 90 rações por visita em vez de 9)
export const fazDe = (e, receita) => RECEITAS[receita].faz + (receita === 'racao' ? e.niveis.moinho || 0 : 0);
// Fazenda construída (5.2, 03/12): só o celeiro e os canteiros vêm de padrão;
// galinheiro, curral, moinho, padaria e laticínio são construídos pelo jogador.
const CERCADO_DE = { galinha: 'galinheiro', vaca: 'curral' };

export const ehCultura = k => Object.hasOwn(CULTURAS, k);
export const ehItem = k => Object.hasOwn(ITENS, k);
export const valorDe = k => ehCultura(k) ? CULTURAS[k].preco : ITENS[k].valor;
export const nomeDe = k => ehCultura(k) ? CULTURAS[k].nome : ITENS[k].nome;
export const capacidadeDespensa = e => nivel(e, 'despensa');
export const totalDespensa = e => Object.values(e.despensa || {}).reduce((a, b) => a + b, 0);
export const quanto = (e, k) => ehCultura(k) ? (e.estoque[k] || 0) : (e.despensa?.[k] || 0);
const livreDespensa = e => Math.floor(capacidadeDespensa(e) - totalDespensa(e) + 1e-9);
function tirar(e, k, q) { if (ehCultura(k)) e.estoque[k] -= q; else e.despensa[k] -= q; }
// Guarda na despensa (itens) ou no celeiro (colheita); devolve quanto coube.
function guardar(e, k, q) {
  const livre = ehCultura(k) ? capacidadeCeleiro(e) - totalEstoque(e) : capacidadeDespensa(e) - totalDespensa(e);
  const cabe = Math.max(0, Math.min(q, Math.floor(livre + 1e-9)));
  if (ehCultura(k)) e.estoque[k] = (e.estoque[k] || 0) + cabe; else e.despensa[k] = (e.despensa[k] || 0) + cabe;
  return cabe;
}
const temTudo = (e, pede, vezes = 1) => Object.entries(pede).every(([k, q]) => quanto(e, k) >= q * vezes - 1e-9);

export function garantirFazenda(e, agora = e.ultimo) {
  // Melhoria nova (moinho, tratador) em save que já tinha passado pela migração: ausente vale 0
  // (sem isso a fila do moinho ficava sem tamanho e a loja dava a melhoria como já comprada).
  for (const id of Object.keys(MELHORIAS)) if (!Number.isFinite(e.niveis[id])) e.niveis[id] = 0;
  if (!e.fazenda3) {
    e.niveis.despensa ??= 0; e.niveis.moinho ??= 0; e.niveis.tratador ??= 0;
    e.despensa ??= {};
    e.bichos ??= { galinha: [], vaca: [] };
    e.fabricas ??= {};
    e.balcao ??= []; e.balcaoN ??= 0;
    e.barraca ??= [null, null, null, null];
    e.gorjetasHoje ??= 0; e.gorjetasPegas ??= [];
    e.fazenda3 = true;
    garantirBalcao(e, agora);
  }
  // 5.2 (fazenda construída, flag fazenda4): saves que já tinham galinhas, vacas,
  // moinho, padaria ou laticínio ganham as construções posicionadas automaticamente
  // na grade, sem perder bicho, item, fila nem coin.
  garantirFazendaLayout(e);
  return e;
}

// Bicho pronto: comeu e já passou o tempo. Com fome: comeu === null.
export const bichoPronto = (b, tipo, agora) => b.comeu != null && b.comeu + BICHOS[tipo].tempo <= agora;
export const custoBicho = (e, tipo) => BICHOS[tipo].custo[e.bichos[tipo].length] ?? null;
// Fila da fábrica: cada receita começa quando a anterior acaba.
export const prontosFabrica = (f, agora) => f.fila.filter(p => p.fim <= agora);

// ---- Balcão: vizinhos chegam com pedidos rápidos e esperam um pouco ----
// Paga 1,6× o valor, mas só no prazo; quando um vai embora (ou é atendido), outro chega
// logo. Os pedidos usam só o que você já consegue fazer. Sorteio fixo pela conta e pelo
// número do pedido (como as encomendas), então o app mostra o mesmo que o servidor.
export const BALCAO = { vagas: 3, prazo: 10 * MIN, espera: 90e3, premio: 1.6 };
function possiveis(e) {
  const l = Object.keys(CULTURAS).filter(c => e.culturas[c]);
  const vacas = e.bichos.vaca.length, galinhas = e.bichos.galinha.length, f = e.fabricas;
  if (f.moinho) l.push('racao');
  if (galinhas) l.push('ovo');
  if (vacas) l.push('leite');
  if (f.padaria && galinhas) l.push('pao');
  if (f.padaria && vacas) l.push('croissant');
  if (f.laticinio && vacas) l.push('queijo');
  if (f.laticinio && vacas && e.culturas.morango) l.push('iogurte');
  return l;
}
function novoPedido(e, chega) {
  const n = e.balcaoN++;
  const rnd = sorteador(Math.floor(e.inicio / 1000) ^ Math.imul(n + 7, 2246822519));
  const opcoes = possiveis(e);
  const tipos = opcoes.length > 2 && rnd() < 0.45 ? 2 : 1;
  const itens = {};
  let valor = 0;
  for (let k = 0; k < tipos; k++) {
    const livres = opcoes.filter(c => !itens[c]);
    const c = livres[Math.floor(rnd() * livres.length)];
    // colheita e ração em porções maiores; produto de 1 a 3
    const q = ehCultura(c) || c === 'racao' ? 3 + Math.floor(rnd() * 6) : 1 + Math.floor(rnd() * 3);
    itens[c] = q; valor += q * valorDe(c);
  }
  // `n` identifica o pedido (o app e o servidor contam igual) pra não atender o vizinho errado.
  return { n, itens, paga: Math.max(5, Math.round(valor * BALCAO.premio * multiplicadorGeral(e))), ate: chega + BALCAO.prazo };
}
export function garantirBalcao(e, agora) {
  if (!e.bichos) return e;
  for (let i = 0; i < BALCAO.vagas; i++) {
    let v = e.balcao[i];
    // foi embora sem ser atendido: a vaga espera um pouco
    if (v?.ate != null && v.ate <= agora) v = e.balcao[i] = { volta: v.ate + BALCAO.espera };
    // quem chegou enquanto você estava fora já foi embora: o próximo chega agora
    if (!v || v.volta <= agora) e.balcao[i] = novoPedido(e, v && v.volta + BALCAO.prazo > agora ? v.volta : agora);
  }
  return e;
}
export const podeAtender = (e, p) => Boolean(p?.itens) && temTudo(e, p.itens);

// ---- Barraquinha: você põe à venda e os amigos que visitam compram ----
// 5.2.4: preço livre de 1 coin até 10× o valor justo (antes 0,5× a 2×). O teto fica pra
// barraquinha não virar transferência de coins entre contas (1 milho por 100 mil).
export const BARRACA = { vagas: 4, maxQtd: 20, min: 0, max: 10 };
export const faixaPreco = (k, qtd) => [Math.max(1, Math.ceil(valorDe(k) * qtd * BARRACA.min)), Math.max(1, Math.floor(valorDe(k) * qtd * BARRACA.max))];

// ---- Gorjetas do salão: clientes chamam com uma moeda e quem clica leva ----
// Pra quem fica com o cassino aberto ter o que fazer. A cada `intervalo` pode aparecer
// uma (sorteio fixo pela conta e pela hora, igual no app e no servidor), que some em
// `dura`. Às vezes é um VIP, que paga bem mais. Limite por dia contra autoclicker.
export const GORJETA = { intervalo: 12e3, dura: 10e3, chance: 0.5, vip: 0.06, porDia: 250, folga: 3e3 }; // 250 (5.2.5): 150 acabava em ~1 h de cassino aberto
function sorteioGorjeta(e, s) {
  const rnd = sorteador(Math.floor(e.inicio / 1000) ^ Math.imul(s, 2654435761));
  const r = rnd();
  return r < GORJETA.chance ? { id: s, vip: r < GORJETA.chance * GORJETA.vip, lugar: rnd(), de: s * GORJETA.intervalo, ate: s * GORJETA.intervalo + GORJETA.dura } : null;
}
export function gorjetasEm(e, agora) {
  if (!usados(e) || (e.gorjetasHoje || 0) >= GORJETA.porDia) return [];
  const lista = [];
  for (let s = Math.floor((agora - GORJETA.dura) / GORJETA.intervalo); s <= Math.floor(agora / GORJETA.intervalo); s++) {
    const g = sorteioGorjeta(e, s);
    if (g && g.de <= agora && agora < g.ate && !e.gorjetasPegas?.includes(s)) lista.push(g);
  }
  return lista;
}
export const valorGorjeta = (e, vip, agora) => vip ? Math.max(40, Math.floor(taxaHora(e, agora) / 6)) : Math.max(2, Math.floor(taxaHora(e, agora) / 80));

Object.assign(acoes, {
  // Comprar o 1º bicho de um tipo também constrói o cercado dele (galinheiro ou curral) na grade.
  comprarBicho(e, tipo, pos = null) {
    const c = custoBicho(e, tipo);
    if (c == null) return { ok: false, erro: 'Já tem o máximo.' };
    if (tipo === 'vaca' && !e.fabricas.moinho) return { ok: false, erro: 'Construa o moinho primeiro.' };
    const primeiro = e.bichos[tipo].length === 0;
    const cercado = CERCADO_DE[tipo];
    if (primeiro) {
      garantirFazendaLayout(e);
      if (pos) {
        if (!cabeFazenda(e, cercado, pos[0], pos[1])) return { ok: false, erro: 'Não cabe aí.' };
      } else if (!lugarLivreFazenda(e, cercado)) {
        return { ok: false, erro: 'Sem espaço na fazenda.' };
      }
    }
    if (e.fichas < c) return { ok: false, erro: 'Coins insuficientes.' };
    e.fichas -= c; e.bichos[tipo].push({ comeu: null });
    if (primeiro) {
      if (pos) e.fazendaLayout[cercado] = [[pos[0], pos[1]]];
      garantirFazendaLayout(e);
    }
    return { ok: true, construiu: primeiro ? cercado : null };
  },
  // Alimenta os bichos com fome daquele tipo (i = um só) com a ração da despensa.
  alimentar(e, tipo, i, agora) {
    const b = BICHOS[tipo], lista = i == null ? e.bichos[tipo].map((_, k) => k) : [i];
    let n = 0;
    for (const k of lista) {
      const bicho = e.bichos[tipo][k];
      if (!bicho || bicho.comeu != null) continue;
      if (quanto(e, 'racao') < b.come) return n ? { ok: true, alimentados: n, faltou: true } : { ok: false, erro: 'Falta ração. Faça no moinho.' };
      tirar(e, 'racao', b.come); bicho.comeu = agora; n++;
    }
    return n ? { ok: true, alimentados: n } : { ok: false, erro: 'Ninguém com fome agora.' };
  },
  // Recolhe ovo/leite dos que estão prontos; eles voltam a ter fome.
  recolher(e, tipo, i, agora) {
    const lista = i == null ? e.bichos[tipo].map((_, k) => k) : [i];
    let n = 0;
    for (const k of lista) {
      const bicho = e.bichos[tipo][k];
      if (!bicho || !bichoPronto(bicho, tipo, agora)) continue;
      // só recolhe se couber a leva inteira (senão sobrava leite pela metade sumindo)
      const q = qtdBicho(tipo);
      if (livreDespensa(e) < q) return n ? { ok: true, recolhidos: n, cheia: true } : { ok: false, erro: 'Despensa cheia.' };
      guardar(e, BICHOS[tipo].da, q); bicho.comeu = null; n += q;
    }
    return n ? { ok: true, recolhidos: n, item: BICHOS[tipo].da } : { ok: false, erro: 'Nada pronto ainda.' };
  },
  construir(e, id, pos = null) {
    const f = FABRICAS[id];
    if (!f) return { ok: false, erro: 'Escolha a fábrica.' };
    if (e.fabricas[id]) return { ok: false, erro: 'Já construída.' };
    garantirFazendaLayout(e);
    if (pos) {
      if (!cabeFazenda(e, id, pos[0], pos[1])) return { ok: false, erro: 'Não cabe aí.' };
    } else if (!lugarLivreFazenda(e, id)) {
      return { ok: false, erro: 'Sem espaço na fazenda.' };
    }
    if (e.fichas < f.custo) return { ok: false, erro: 'Coins insuficientes.' };
    e.fichas -= f.custo; e.fabricas[id] = { fila: [] };
    if (pos) e.fazendaLayout[id] = [[pos[0], pos[1]]];
    garantirFazendaLayout(e);
    return { ok: true };
  },
  produzir(e, receita, agora) {
    const r = RECEITAS[receita], f = e.fabricas[r.fabrica];
    if (!f) return { ok: false, erro: `Construa ${FABRICAS[r.fabrica].nome.toLowerCase()} primeiro.` };
    if (f.fila.length >= filaDe(e, r.fabrica)) return { ok: false, erro: 'A fila está cheia. Recolha o que ficou pronto.' };
    if (!temTudo(e, r.pede)) return { ok: false, erro: 'Faltam ingredientes.' };
    for (const [k, q] of Object.entries(r.pede)) tirar(e, k, q);
    const inicio = Math.max(agora, f.fila.at(-1)?.fim ?? agora);
    f.fila.push({ receita, fim: inicio + r.tempo });
    return { ok: true };
  },
  // Tira da fábrica o que ficou pronto (o que não couber fica esperando lá).
  recolherFabrica(e, id, agora) {
    const f = e.fabricas[id];
    if (!f) return { ok: false, erro: 'Fábrica não construída.' };
    let n = 0, cheia = false;
    while (f.fila[0]?.fim <= agora) {
      const r = RECEITAS[f.fila[0].receita];
      const espaco = capacidadeDespensa(e) - totalDespensa(e);
      const faz = fazDe(e, f.fila[0].receita);
      if (espaco < faz) { cheia = true; break; }
      guardar(e, f.fila[0].receita, faz); f.fila.shift(); n += faz;
    }
    return n ? { ok: true, recolhidos: n, cheia } : { ok: false, erro: cheia ? 'Despensa cheia.' : 'Nada pronto ainda.' };
  },
  venderItem(e, item, n) {
    const tem = Math.floor(quanto(e, item));
    const q = Math.min(tem, n ?? tem);
    if (!ehItem(item) || q < 1) return { ok: false, erro: 'Nada pra vender.' };
    tirar(e, item, q);
    // Sem piso por venda (vender de 1 em 1 pagava mais): a fração fica no troco, como na colheita.
    const total = q * ITENS[item].valor * VENDA_DIRETA + (e.troco || 0);
    const v = Math.floor(total + 1e-6);
    e.troco = total - v;
    if (v) ganhar(e, v);
    return { ok: true, valor: v };
  },
  atender(e, i, agora) {
    const p = e.balcao[i];
    if (!p?.itens || p.ate <= agora) return { ok: false, erro: 'Esse vizinho já foi embora.' };
    if (!podeAtender(e, p)) return { ok: false, erro: 'Falta coisa pra esse pedido.' };
    for (const [k, q] of Object.entries(p.itens)) tirar(e, k, q);
    ganhar(e, p.paga);
    e.balcao[i] = { volta: agora + BALCAO.espera };
    return { ok: true, valor: p.paga };
  },
  dispensar(e, i, agora) {
    if (!e.balcao[i]?.itens) return { ok: false, erro: 'Não tem ninguém aí.' };
    e.balcao[i] = { volta: agora + BALCAO.espera };
    return { ok: true };
  },
  porNaBarraca(e, vaga, item, qtd, preco) {
    if (!(vaga >= 0 && vaga < BARRACA.vagas) || e.barraca[vaga]) return { ok: false, erro: 'Essa vaga está ocupada.' };
    if (!(ehItem(item) || ehCultura(item)) || !Number.isInteger(qtd) || qtd < 1 || qtd > BARRACA.maxQtd) return { ok: false, erro: 'Escolha o que vender.' };
    const [min, max] = faixaPreco(item, qtd);
    if (!Number.isInteger(preco) || preco < min || preco > max) return { ok: false, erro: `O preço vai de ${min} a ${max}.` };
    if (quanto(e, item) < qtd - 1e-9) return { ok: false, erro: 'Você não tem isso tudo.' };
    tirar(e, item, qtd);
    e.barraca[vaga] = { item, qtd, preco };
    return { ok: true };
  },
  tirarDaBarraca(e, vaga) {
    const o = e.barraca[vaga];
    if (!o) return { ok: false, erro: 'Vaga vazia.' };
    if (guardar(e, o.item, 0) === 0 && (ehCultura(o.item) ? capacidadeCeleiro(e) - totalEstoque(e) : capacidadeDespensa(e) - totalDespensa(e)) < o.qtd) return { ok: false, erro: 'Não cabe de volta.' };
    guardar(e, o.item, o.qtd);
    e.barraca[vaga] = null;
    return { ok: true };
  },
  // Quem compra: paga e leva pra casa. `oferta` é a que a pessoa viu (protege de troca no meio).
  comprarDaBarraca(e, oferta) {
    if (e.fichas < oferta.preco) return { ok: false, erro: 'Coins insuficientes.' };
    const livre = ehCultura(oferta.item) ? capacidadeCeleiro(e) - totalEstoque(e) : capacidadeDespensa(e) - totalDespensa(e);
    if (livre < oferta.qtd) return { ok: false, erro: ehCultura(oferta.item) ? 'Seu celeiro não tem espaço.' : 'Sua despensa não tem espaço.' };
    e.fichas -= oferta.preco;
    guardar(e, oferta.item, oferta.qtd);
    return { ok: true };
  },
  gorjeta(e, id, agora) {
    virarDia(e, agora);
    if (!Number.isSafeInteger(id)) return { ok: false, erro: '?' };
    if ((e.gorjetasHoje || 0) >= GORJETA.porDia) return { ok: false, erro: 'Os clientes já deram gorjeta demais hoje.' };
    const g = sorteioGorjeta(e, id);
    if (!g || e.gorjetasPegas.includes(id) || !usados(e) || agora < g.de - GORJETA.folga || agora > g.ate + GORJETA.folga) return { ok: false, erro: 'O cliente já foi.' };
    e.gorjetasPegas = [...e.gorjetasPegas.slice(-11), id];
    e.gorjetasHoje = (e.gorjetasHoje || 0) + 1;
    const v = valorGorjeta(e, g.vip, agora);
    ganhar(e, v);
    return { ok: true, valor: v, vip: g.vip };
  },
});
// Quem vendeu na barraquinha: a vaga esvazia e o dinheiro entra como ganho.
export function venderDaBarraca(e, vaga) {
  const o = e.barraca[vaga];
  e.barraca[vaga] = null;
  ganhar(e, o.preco);
  return o;
}
