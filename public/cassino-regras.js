// Regras do cassino e da roça (atividade idle). Sem tela e sem relógio próprio: tudo
// recebe "agora" em ms. O servidor (cassino.js) é quem conta as fichas de verdade; o
// app usa as mesmas contas só pra mostrar o cofre enchendo e as plantas crescendo.
// e.fichas é o saldo da carteira, posto pelo servidor antes de cada ação.
export const MIN = 60e3, HORA = 3600e3, DIA = 86400e3;

// Cada plantio rende porções proporcionais ao tempo (1 porção a cada 5 min).
// preco = quanto o bar cobra por porção: semente cara vale mais por canteiro.
export const CULTURAS = {
  trigo:   { nome: 'Trigo',   tempo: 2 * MIN,  porcoes: 1,  preco: 1,  produto: 'Chopp de trigo',      icone: 'bar_cerveja',        desbloqueio: 0,      folha: [5, 0] },
  milho:   { nome: 'Milho',   tempo: 5 * MIN,  porcoes: 1,  preco: 2,  produto: 'Pipoca de balcão',    icone: 'snack_popcorn',      desbloqueio: 0,      folha: [9, 0] },
  cana:    { nome: 'Cana',    tempo: 12 * MIN, porcoes: 2,  preco: 3,  produto: 'Caldo de cana',       icone: 'bar_garapa',         desbloqueio: 150,    folha: [4, 1] },
  morango: { nome: 'Morango', tempo: 20 * MIN, porcoes: 4,  preco: 3,  produto: 'Batida de morango',   icone: 'soymilk_strawberry', desbloqueio: 300,    folha: [6, 0] },
  laranja: { nome: 'Laranja', tempo: 1 * HORA, porcoes: 12, preco: 4,  produto: 'Refresco de laranja', icone: 'fruit_orange_slice', desbloqueio: 1500,   folha: [8, 0] },
  cafe:    { nome: 'Café',    tempo: 2 * HORA, porcoes: 24, preco: 6,  produto: 'Cafezinho coado',     icone: 'coffee_espresso',    desbloqueio: 5000,   folha: [7, 1] },
  uva:     { nome: 'Uva',     tempo: 4 * HORA, porcoes: 48, preco: 8,  produto: 'Vinho da casa',       icone: 'drink_wine',         desbloqueio: 15000,  folha: [5, 1] },
  abacaxi: { nome: 'Abacaxi', tempo: 8 * HORA, porcoes: 96, preco: 10, produto: 'Drink de abacaxi',    icone: 'drink_pinacolada',   desbloqueio: 35000,  folha: [4, 0] },
};
export const VENDA_DIRETA = 0.5; // a feira (vender direto) paga metade do preço do bar (40% até a 5.1.6)
export const precoVenda = c => CULTURAS[c].preco * VENDA_DIRETA;

export const MAQUINAS = {
  caca:   { nome: 'Caça-níquel',   taxa: 20, custo: 200,   max: 12, mesa: false }, // 12 + 8 + 4 + 2 = 26, o salão cheio (5.2.6: 11 → 12)
  roleta: { nome: 'Roleta',        taxa: 40, custo: 1000,  max: 8,  mesa: false },
  vinte:  { nome: 'Mesa de 21',    taxa: 110, custo: 4000,  max: 4,  mesa: true },
  poker:  { nome: 'Mesa de poker', taxa: 250, custo: 10000, max: 2,  mesa: true },
};
// 5.1.6: a máquina barata se paga mais rápido e a cara rende mais por lugar; cada tipo
// cheio rende parecido (220 a 500/h), pra fama de qualquer jogo valer.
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
  // 5.2/6.0: nível 2 (Cozinha caprichada) sobe os pratos da cozinha de 1,4× pra 2,2× o valor do item (equilibrado com Balcão/Cargas)
  bar:       { nome: 'Abrir o bar',       valores: [0, 1, 2],                  custo: [1500, 20000],                unidade: '' },
  // 5.2: a despensa guarda o que vem dos bichos e das fábricas (o celeiro segue só pra colheita).
  // 5.2: fila maior só no moinho (com o Tratador, a ração vira o gargalo dos bichos)
  moinho:    { nome: 'Moinho maior',      valores: [3, 6, 10, 15],             custo: [1200, 4000, 10000],          unidade: 'receitas na fila' },
  // 5.2: dá ração e recolhe ovo e leite sozinho, nas mesmas horas do fazendeiro (não faz ração)
  tratador:  { nome: 'Tratador',          valores: [0, 1],                     custo: [6000],                       unidade: '' },
  // 6.0: recolhe produtos prontos de todas as fábricas e dá +1 espaço automático pros Mestres de Fábrica
  coletor:   { nome: 'Supervisor',         valores: [0, 1],                    custo: [10000],                      unidade: '' },
  despensa:  { nome: 'Despensa',          valores: [30, 50, 80, 120, 170, 230, 300], custo: [400, 900, 1800, 3500, 6000, 10000], unidade: 'itens' },
  // 6.0: terreno da fazenda cresce pra direita e pra baixo (como o salão), abrindo espaço pras novas fábricas e cercados
  terreno:   { nome: 'Ampliar terreno',   valores: [0, 1, 2],                  custo: [4000, 14000],                unidade: '' },
  // 6.0: mais vagas pra anunciar itens na barraquinha (de 4 até 8)
  barraca:   { nome: 'Vagas na barraquinha', valores: [4, 5, 6, 7, 8],         custo: [800, 1800, 3500, 6500],      unidade: 'vagas' },
  // 6.0: conjunto extra móvel de 10 canteiros (2×5) na fazenda (total até 30 canteiros)
  horta:     { nome: 'Conjunto extra de canteiros', valores: [0, 1],           custo: [8500],                  unidade: 'conjunto' },
};
export const HORTA_CANTEIROS = 10;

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

// 5.2.7: o bar virou só uma loja (sem % nas máquinas). Cada produto sai por valor + BAR_EXTRA;
// o Barman faz o bar inteiro (colheita e pratos) vender BARMAN× mais caro.
export const BAR_EXTRA = 1, BARMAN = 1.25;
export const CELEIRO_RESERVA = 10; // porções guardadas pras fábricas quando já existe alguma fábrica construída
// Receitas artesanais que substituem a fruta crua no Bar (o bar para de consumir a fruta e serve o prato).
export const UPGRADE_BAR = {
  trigo:   ['pao', 'croissant', 'pao_mel', 'focaccia'],
  milho:   ['pizza'],
  cana:    ['creme', 'suco_laranja'],
  morango: ['iogurte', 'bolo_morango'],
  laranja: ['suco_laranja'],
  cafe:    ['cappuccino', 'bolo_cafe'],
  uva:     ['vinho_art', 'geleia_uva', 'tabua_frios'],
  abacaxi: ['vitamina', 'torta_tropical'],
};
export const reservaCeleiro = e => Object.keys(e.fabricas || {}).length > 0 ? CELEIRO_RESERVA + (e.niveis?.moinho || 0) * 5 : 0;

// Equipe contratável (corpo = boneco de cassino/corpo0N.png). Só o cargo aparece;
// as chaves antigas (neves, ll…) ficam porque estão nos saves.
export const FUNCIONARIOS = {
  neves:   { cargo: 'Barman',    custo: 5000,  corpo: 1, efeito: `O bar vende tudo ${Math.round((BARMAN - 1) * 100)}% mais caro` },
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
  oficina:   { nome: 'Oficina de família', custo: [1, 2],         efeito: n => `+${n} vaga nas fábricas e na barraquinha` },
  mao_boa:   { nome: 'Mão boa',           custo: [1],             efeito: () => '+25% de chance de achar materiais de construção' },
};
export const legado = (e, id) => e.legado?.[id] || 0;
export const custoLegado = (e, id) => LEGADO[id].custo[legado(e, id)] ?? null;
// Aplica o que vale desde o 1º dia (bar, canteiros, celeiro). Roda no estado novo e ao comprar.
function aplicarLegado(e) {
  if (legado(e, 'bar')) e.niveis.bar = Math.max(e.niveis.bar, 1);
  e.niveis.celeiro = Math.max(e.niveis.celeiro, legado(e, 'celeiro') * 2);
  while (e.niveis.canteiros < legado(e, 'canteiros') * 2) { e.niveis.canteiros++; e.canteiros.push(null); }
  if (Array.isArray(e.barraca)) garantirBarracaVagas(e);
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
export function novoEstado(agora, estrelas = 0, temporada = 1, legado = {}, culturas = { milho: true, trigo: true }, decoracao = null) {
  return garantirFazenda(garantirLayout(aplicarLegado({
    versao: 1, salao2: true, salao3: true, fazenda2: true, fazenda4: true, fazenda5: true, temporada, estrelas, legado: { ...legado }, inicio: agora, ultimo: agora, visto: agora, inauguracao: novaInauguracao(agora),
    fichas: FICHAS_TEMPORADA, cofre: 0, ganhoTemporada: 0,
    maquinas: { caca: 0, roleta: 0, vinte: 0, poker: 0 },
    niveis: { salao: 0, cofre: 0, canteiros: 0, adubo: 0, celeiro: 0, bar: 0, fazendeiro: 0, despensa: 0, moinho: 0, tratador: 0, coletor: 0, terreno: 0, barraca: 0, horta: 0 },
    culturas: { ...culturas, milho: true, trigo: true },
    canteiros: [null, null, null], // { cultura, plantado }
    estoque: {},                    // porções por cultura (fração conta)
    funcionarios: {},
    decoracao: decoracao ? structuredClone(decoracao) : novaDecoracao(),
    fazendaLayout: {},
    dia: diaDe(agora), cliquesHoje: 0, visitasHoje: 0, ajudasHoje: {}, bausHoje: {},
    stats: { colheitas: 0, bichos: 0, fabricas: 0, cargas: 0, ajudas: 0, baus: 0, trocas: 0 },
    conquistas: {},
    cliquesRecentes: [],
    fama: {}, famaHoje: {},
  })), agora);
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
  celeiro:     { nome: 'Celeiro',           w: 15, h: 18, px: [120, 144] },
  moinho:      { nome: 'Moinho de ração',   w: 8,  h: 12, px: [60, 96] },
  padaria:     { nome: 'Padaria',           w: 10, h: 12, px: [78, 93] },
  laticinio:   { nome: 'Laticínio',         w: 10, h: 10, px: [78, 75] },
  cafeteria:   { nome: 'Cafeteria & Sucos', w: 10, h: 10, px: [78, 78] },
  confeitaria: { nome: 'Confeitaria',       w: 10, h: 10, px: [78, 78] },
  cozinha:     { nome: 'Cozinha Rústica',   w: 10, h: 10, px: [78, 78] },
  // cercados maiores que a cerca original (112×47): os bichos precisam de espaço pra andar
  galinheiro:  { nome: 'Galinheiro',        w: 16, h: 8,  px: [128, 63] },
  curral:      { nome: 'Curral',            w: 22, h: 9,  px: [176, 71] },
  apiario:     { nome: 'Apiário',           w: 12, h: 8,  px: [96, 63] },
  chiqueiro:   { nome: 'Chiqueiro',         w: 16, h: 8,  px: [128, 63] },
  pomar:       { nome: 'Pomar',             w: 14, h: 8,  px: [112, 63] },
  barraquinha: { nome: 'Barraquinha',       w: 8,  h: 7,  px: [64, 56] },
  correio:     { nome: 'Correio',           w: 3,  h: 4,  px: [16, 34] },
  // 6.0: todos os canteiros são conjuntos móveis de 10 (2×5) na grade da fazenda
  campo:       { nome: 'Conjunto de canteiros', w: 16, h: 10, px: [128, 80], campo: true },
  // 6.0: decorações da fazenda são peças móveis na grade (dá pra arrastar em "Editar fazenda")
  decor_flores:     { nome: 'Canteiro de flores',   w: 4, h: 3, px: [32, 24], decor: true },
  decor_espantalho: { nome: 'Espantalho',           w: 3, h: 4, px: [24, 32], decor: true },
  decor_barris:     { nome: 'Barris de grãos',      w: 3, h: 3, px: [24, 24], decor: true },
  decor_banco:      { nome: 'Banco com flores',     w: 5, h: 3, px: [40, 22], decor: true },
  decor_fogueira:   { nome: 'Fogueira da roça',     w: 3, h: 3, px: [20, 20], decor: true },
  decor_poco:       { nome: 'Poço de pedra',        w: 3, h: 3, px: [20, 28], decor: true },
  decor_cerejeira:  { nome: 'Cerejeira ornamental', w: 4, h: 4, px: [30, 38], decor: true },
  decor_chafariz:   { nome: 'Chafariz',             w: 4, h: 4, px: [28, 28], decor: true },
};
// Área da fazenda em células de 8 px: cresce só pra direita e pra baixo com "Ampliar terreno",
// mantendo todas as posições salvas válidas.
const TERRENOS_FAZENDA = [[64, 44], [72, 48], [78, 52]];
const FIXOS_FAZENDA = [];
export function terrenoFazenda(e) {
  const n = Math.min(e?.niveis?.terreno || 0, TERRENOS_FAZENDA.length - 1);
  const [w, h] = TERRENOS_FAZENDA[n];
  return { w, h, topo: FAZ_TOPO, fixos: FIXOS_FAZENDA };
}
const PREF_FAZENDA = {
  celeiro:     [42, 3], // posição clássica da 5.2
  moinho:      [33, 5],
  barraquinha: [25, 19],
  correio:     [21, 19],
  galinheiro:  [2, 16],
  curral:      [2, 25],
  padaria:     [34, 18],
  laticinio:   [44, 21],
  cafeteria:   [54, 21],
  chiqueiro:   [2, 35],
  apiario:     [18, 35],
  confeitaria: [30, 33],
  cozinha:     [40, 33],
  pomar:       [50, 35],
  campo:       [1, 4],
  decor_flores:     [22, 15],
  decor_espantalho: [28, 15],
  decor_barris:     [36, 14],
  decor_banco:      [20, 24],
  decor_fogueira:   [26, 28],
  decor_poco:       [25, 15],
  decor_cerejeira:  [56, 3],
  decor_chafariz:   [58, 14],
};
const quantasPecasFazenda = e => ({
  celeiro:     1,
  moinho:      e.fabricas?.moinho ? 1 : 0,
  padaria:     e.fabricas?.padaria ? 1 : 0,
  laticinio:   e.fabricas?.laticinio ? 1 : 0,
  cafeteria:   e.fabricas?.cafeteria ? 1 : 0,
  confeitaria: e.fabricas?.confeitaria ? 1 : 0,
  cozinha:     e.fabricas?.cozinha ? 1 : 0,
  galinheiro:  (e.bichos?.galinha?.length || 0) > 0 ? 1 : 0,
  curral:      (e.bichos?.vaca?.length || 0) > 0 ? 1 : 0,
  apiario:     (e.bichos?.abelha?.length || 0) > 0 ? 1 : 0,
  chiqueiro:   (e.bichos?.porco?.length || 0) > 0 ? 1 : 0,
  pomar:       (e.arvores?.length || 0) > 0 ? 1 : 0,
  barraquinha: 1,
  correio:     1,
  campo:       Math.max(1, Math.ceil(nivel(e, 'canteiros') / 10)) + (e.niveis?.horta || 0),
  decor_flores:     e.fazendaDecor?.flores ? 1 : 0,
  decor_espantalho: e.fazendaDecor?.espantalho ? 1 : 0,
  decor_barris:     e.fazendaDecor?.barris ? 1 : 0,
  decor_banco:      e.fazendaDecor?.banco ? 1 : 0,
  decor_fogueira:   e.fazendaDecor?.fogueira ? 1 : 0,
  decor_poco:       e.fazendaDecor?.poco ? 1 : 0,
  decor_cerejeira:  e.fazendaDecor?.cerejeira ? 1 : 0,
  decor_chafariz:   e.fazendaDecor?.chafariz ? 1 : 0,
});
const FAZ_PELO_TAMANHO = Object.keys(PECAS_FAZENDA).sort((a, b) => PECAS_FAZENDA[b].w * PECAS_FAZENDA[b].h - PECAS_FAZENDA[a].w * PECAS_FAZENDA[a].h);
export function retangulosFazenda(e, exceto = null) { return retangulosDe(e.fazendaLayout, PECAS_FAZENDA, exceto); }
export function cabeFazenda(e, tipo, x, y, exceto = null, folga = 0) {
  return cabeNaGrade(terrenoFazenda(e), e.fazendaLayout, PECAS_FAZENDA, tipo, x, y, exceto, folga);
}
function lugarLivreFazenda(e, tipo) {
  const pref = PREF_FAZENDA[tipo];
  if (pref && cabeFazenda(e, tipo, pref[0], pref[1])) return [...pref];
  return lugarLivreNaGrade(terrenoFazenda(e), e.fazendaLayout, PECAS_FAZENDA, tipo);
}
// Se o terreno fragmentou mas a nova construção cabe reorganizando, confirma antes de recusar.
function cabeComCompactacaoFazenda(e, tipoExtra) {
  const q = quantasPecasFazenda(e);
  q[tipoExtra] = (q[tipoExtra] || 0) + 1;
  return encaixarNaGrade(terrenoFazenda(e), {}, PECAS_FAZENDA, q, FAZ_PELO_TAMANHO, null, PREF_FAZENDA);
}
// Conjuntos de canteiros: todos em blocos móveis de 10 (2×5).
// Cada bloco em `blocos[b]` corresponde à peça `e.fazendaLayout.campo[b]`.
export function conjuntosCanteiros(e) {
  const nCampo = Math.min(e.canteiros.length, nivel(e, 'canteiros'));
  const nHortas = e.niveis?.horta || 0;
  const principal = Array.from({ length: nCampo }, (_, i) => i);
  const blocos = [];
  const nBlocosCampo = Math.max(1, Math.ceil(nCampo / 10));
  for (let b = 0; b < nBlocosCampo; b++) {
    const ini = b * 10;
    const idxs = [];
    for (let k = 0; k < 10 && ini + k < nCampo; k++) idxs.push(ini + k);
    blocos.push(idxs);
  }
  for (let h = 0; h < nHortas; h++) {
    const ini = nCampo + h * HORTA_CANTEIROS;
    const idxs = [];
    for (let k = 0; k < HORTA_CANTEIROS && ini + k < e.canteiros.length; k++) idxs.push(ini + k);
    if (idxs.length) blocos.push(idxs);
  }
  return { principal, blocos, nBlocosCampo };
}
export function garantirFazendaLayout(e) {
  if (!e.fazendaLayout || typeof e.fazendaLayout !== 'object') e.fazendaLayout = {};
  const q = quantasPecasFazenda(e);
  const area = terrenoFazenda(e);
  for (const tipo of Object.keys(e.fazendaLayout)) if (!Object.hasOwn(PECAS_FAZENDA, tipo)) delete e.fazendaLayout[tipo];
  if (!encaixarNaGrade(area, e.fazendaLayout, PECAS_FAZENDA, q, Object.keys(PECAS_FAZENDA), null, PREF_FAZENDA)) {
    e.fazendaLayout = {};
    encaixarNaGrade(area, e.fazendaLayout, PECAS_FAZENDA, q, FAZ_PELO_TAMANHO, null, PREF_FAZENDA);
  }
  e.fazenda4 = true;
  garantirNomesBichos(e);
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
  e.visto ??= e.ultimo; e.niveis.fazendeiro ??= 0;
  e.fazenda2 = true;
  return devolve;
}

// Sorteio com semente (mesmo resultado no app e no servidor).
function sorteador(semente) {
  let a = semente >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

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
export const tempoCultura = (e, c, agora = null) => {
  const base = CULTURAS[c].tempo * (1 - nivel(e, 'adubo') / 100);
  return agora != null && e.turboAte && agora < e.turboAte ? base * 0.5 : base;
};

export function multiplicadorGeral(e) {
  let m = 1 + legado(e, 'fama') * 0.10;
  if (e.funcionarios.cast) m *= 1.10;
  return m;
}
export function upgradeBarDe(e, cultura) {
  if (!e.niveis.bar || !UPGRADE_BAR[cultura]) return null;
  return UPGRADE_BAR[cultura].find(k => !e.barTravados?.[k] && (e.despensa?.[k] || 0) > COZINHA_RESERVA + 0.01) || null;
}
export function upgradesBarAtivos(e) {
  if (!e.niveis.bar) return [];
  return Object.keys(UPGRADE_BAR).filter(c => Boolean(upgradeBarDe(e, c)));
}
export function produtosNoBar(e) {
  if (!e.niveis.bar) return [];
  const res = reservaCeleiro(e);
  return Object.keys(e.estoque).filter(c => !upgradeBarDe(e, c) && (e.estoque[c] || 0) > res + 0.01);
}
const fatorBarman = e => e.funcionarios.neves ? BARMAN : 1;
// Preço de uma porção no bar (já com o Barman, sem a fama/gerente e a inauguração).
export const precoBar = (e, c) => (CULTURAS[c].preco + BAR_EXTRA) * fatorBarman(e);
// ---- Cozinha do bar (5.2) ----
// O bar também serve pratos feitos com o que está na despensa. Cada prato vendido paga
// o valor do item × 1,4 (1,2 até a 5.2.6, quando a cozinha ainda dava bônus) e o
// bar sempre deixa 3 de cada guardados pro balcão e pras receitas.
export const COZINHA = {
  ovo:           { nome: 'Ovos mexidos' },
  leite:         { nome: 'Copo de leite' },
  mel:           { nome: 'Pote de mel' },
  trufa:         { nome: 'Porção de trufa' },
  manteiga:      { nome: 'Torrada c/ manteiga' },
  creme:         { nome: 'Taça de creme' },
  pao:           { nome: 'Pão na chapa' },
  iogurte:       { nome: 'Milkshake de morango' },
  croissant:     { nome: 'Croissant' },
  queijo:        { nome: 'Porção de queijo' },
  pao_mel:       { nome: 'Pão de mel' },
  focaccia:      { nome: 'Focaccia de trufa' },
  suco_laranja:  { nome: 'Suco natural' },
  cappuccino:    { nome: 'Cappuccino' },
  vinho_art:     { nome: 'Taça artesanal' },
  vitamina:      { nome: 'Vitamina tropical' },
  bolo_morango:  { nome: 'Fatia de bolo' },
  bolo_cafe:     { nome: 'Bolo de café' },
  geleia_uva:    { nome: 'Torrada c/ geleia' },
  torta_tropical:{ nome: 'Torta tropical' },
  omelete:       { nome: 'Omelete c/ queijo' },
  tabua_frios:   { nome: 'Tábua de frios' },
  pizza:         { nome: 'Pizza da roça' },
};
export const COZINHA_PRECO = 1.4, COZINHA_CAPRICHADA = 1.8, COZINHA_RESERVA = 2;
export const precoCozinha = e => e.niveis.bar >= 2 ? COZINHA_CAPRICHADA : COZINHA_PRECO;
// pratos de cada tipo por hora: sustentável pra 1 leva da fábrica alimentar o Bar por horas (1 a 3/h)
export const porHoraCozinha = e => Math.min(3, Math.max(1, consumoBar(e) / 15));
export const precoPrato = (e, k) => ITENS[k].valor * precoCozinha(e) * fatorBarman(e);
export function pratosNoBar(e) {
  if (!e.niveis.bar) return [];
  return Object.keys(COZINHA).filter(k => !e.barTravados?.[k] && (e.despensa?.[k] || 0) > COZINHA_RESERVA + 0.01);
}
export function rendaCozinha(e) {
  return pratosNoBar(e).reduce((t, k) => t + porHoraCozinha(e) * precoPrato(e, k), 0) * multiplicadorGeral(e);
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
// 5.2.7: /90 (era /120) pra o bar-loja render no fim do jogo o mesmo que o bar com bônus.
export const BAR_MOV = 90;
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

function virarDia(e, agora) {
  const d = diaDe(agora);
  if (d !== e.dia) { e.dia = d; e.cliquesHoje = 0; e.visitasHoje = 0; e.ajudasHoje = {}; e.bausHoje = {}; e.famaHoje = {}; e.gorjetasHoje = 0; e.valesHoje = 0; e.caixasHoje = 0; }
}
function contarStat(e, k, q = 1) {
  if (!q) return;
  e.stats ??= {};
  e.stats[k] = (e.stats[k] || 0) + q;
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
      const resCel = reservaCeleiro(e);
      for (const c of produtosNoBar(e)) {
        const resta = e.estoque[c] - gasto;
        e.estoque[c] = resta < resCel + 0.01 ? resCel : resta;
      }
      // cozinha: tira os pratos vendidos da despensa, sem passar da reserva
      for (const k of pratosNoBar(e)) {
        const resta = e.despensa[k] - porHoraCozinha(e) * h;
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
      if (e.niveis.coletor || Object.keys(e.especialistas || {}).length) coletarFabricasAuto(e, t);
      if (Object.keys(e.especialistas || {}).length) operarEspecialistas(e, t);
      e.canteiros.forEach(cant => {
        if (!cant) return;
        const dur = tempoCultura(e, cant.cultura, t);
        while (cant.plantado + dur <= t) {
          const { sobra, saiu } = guardarColheita(e, cant.cultura, CULTURAS[cant.cultura].porcoes);
          if (sobra) e.cofre += sobra * precoVenda(cant.cultura);
          for (const [k, q] of Object.entries(saiu)) e.cofre += q * precoVenda(k);
          const pronto = cant.plantado + dur;
          contarStat(e, 'colheitas', 1);
          e.autoColheitas = (e.autoColheitas || 0) + 1;
          tentarDropMaterial(e, pronto, 0.04, false, 'colheita_auto', DROP_COOLDOWN_AUTO);
          cant.plantado = pronto < retomou ? retomou : pronto;
          replantar(cant);
        }
      });
    }
  }
  e.ultimo = agora;
  virarDia(e, agora);
  garantirBalcao(e, agora);
  garantirCarga(e, agora);
  return e;
}

// Tratador: recolhe o que ficou pronto (se couber na despensa) e dá ração a quem tem fome.
function tratar(e, t) {
  for (const [tipo, b] of Object.entries(BICHOS)) for (const bicho of e.bichos?.[tipo] || []) {
    if (bichoPronto(bicho, tipo, t) && livreDespensa(e) >= qtdBicho(tipo)) {
      guardar(e, b.da, qtdBicho(tipo));
      bicho.comeu = null;
      contarStat(e, 'bichos', 1);
      tentarDropMaterial(e, t, 0.05, false, 'bicho_auto', DROP_COOLDOWN_AUTO);
    }
    if (bicho.comeu == null && quanto(e, 'racao') >= b.come) {
      tirar(e, 'racao', b.come);
      bicho.comeu = t;
      contarStat(e, 'bichos', 1);
    }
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
    if (cant.plantado + tempoCultura(e, cant.cultura, agora) > agora) return { ok: false, erro: 'Ainda não está pronto.' };
    const { sobra, saiu } = guardarColheita(e, cant.cultura, CULTURAS[cant.cultura].porcoes);
    // O que não coube no celeiro (e o mais barato que saiu pra dar lugar) é vendido na hora, barato.
    let venda = sobra ? venderPorcoes(e, cant.cultura, sobra) : 0;
    for (const [k, q] of Object.entries(saiu)) venda += venderPorcoes(e, k, q);
    e.canteiros[i] = replantar({ ...cant, plantado: agora });
    const drop = tentarDropMaterial(e, agora, 0.22, false, 'colheita');
    contarStat(e, 'colheitas', 1);
    return { ok: true, porcoes: CULTURAS[cant.cultura].porcoes - sobra, venda, drop };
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
  // Ação em lote sobre vários canteiros selecionados (plantar vazios + trocar próxima dos ocupados, ou arrancar).
  loteCanteiros(e, indices, modo, cultura, agora) {
    if (!Array.isArray(indices) || !indices.length) return { ok: false, erro: 'Selecione pelo menos um canteiro.' };
    const unicos = [...new Set(indices.filter(i => Number.isSafeInteger(i) && i >= 0 && i < e.canteiros.length))];
    if (!unicos.length) return { ok: false, erro: 'Nenhum canteiro válido selecionado.' };
    if (modo === 'semente') {
      if (!CULTURAS[cultura]) return { ok: false, erro: 'Escolha uma semente.' };
      if (!e.culturas[cultura]) return { ok: false, erro: 'Semente ainda não liberada.' };
      let plantados = 0, trocados = 0;
      for (const i of unicos) {
        if (!e.canteiros[i]) {
          e.canteiros[i] = { cultura, plantado: agora };
          plantados++;
        } else {
          const cant = e.canteiros[i];
          if (cultura === cant.cultura) delete cant.proxima;
          else cant.proxima = cultura;
          trocados++;
        }
      }
      return { ok: true, plantados, trocados };
    }
    if (modo === 'arrancar') {
      let arrancados = 0;
      for (const i of unicos) {
        if (e.canteiros[i]) { e.canteiros[i] = null; arrancados++; }
      }
      return arrancados ? { ok: true, arrancados } : { ok: false, erro: 'Os canteiros selecionados já estão vazios.' };
    }
    return { ok: false, erro: 'Ação em lote desconhecida.' };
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
    if (id === 'coletor' && !e.niveis.tratador) return { ok: false, erro: 'Contrate o Tratador primeiro.' };
    const nCampoAntes = nivel(e, 'canteiros');
    const precisaNovoBloco = id === 'horta' || (id === 'canteiros' && Math.ceil((nCampoAntes + 1) / 10) > Math.ceil(nCampoAntes / 10));
    if (precisaNovoBloco && !lugarLivreFazenda(e, 'campo') && !cabeComCompactacaoFazenda(e, 'campo')) {
      return { ok: false, erro: 'Sem espaço na fazenda. Amplie o terreno na Loja!' };
    }
    const mat = materiaisMelhoria(e, id);
    if (mat && !temMateriais(e, mat)) return { ok: false, erro: 'Faltam materiais de construção (troque com amigos!).' };
    if (e.fichas < c) return { ok: false, erro: 'Coins insuficientes.' };
    e.fichas -= c;
    if (mat) gastarMateriais(e, mat);
    e.niveis[id] = (e.niveis[id] || 0) + 1;
    if (id === 'canteiros') {
      // Insere no final dos blocos principais pra não deslocar os canteiros de conjuntos extras.
      e.canteiros.splice(Math.min(e.canteiros.length, nCampoAntes), 0, null);
      if (precisaNovoBloco) garantirFazendaLayout(e);
    }
    if (id === 'horta') {
      for (let k = 0; k < HORTA_CANTEIROS; k++) e.canteiros.push(null);
      garantirFazendaLayout(e);
    }
    if (id === 'barraca') garantirBarracaVagas(e);
    if (id === 'terreno') garantirFazendaLayout(e);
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
  // Ajudar um amigo: uma vez por dia por amigo, os dois ganham 30 min e quem ajuda ganha 1 vale.
  ajudar(e, amigo, agora) {
    virarDia(e, agora);
    if (e.ajudasHoje[amigo]) return { ok: false, erro: 'Você já ajudou hoje.' };
    e.ajudasHoje[amigo] = true;
    const v = Math.max(15, Math.floor(taxaHora(e, agora) / 2));
    ganhar(e, v);
    const vales = darVales(e, 1, agora);
    return { ok: true, valor: v, vales };
  },
};

// Estrelas da temporada: 1 pra todo mundo, 2 com um dos lados no máximo (cassino ou
// fazenda) e 3 com os dois. Os lados custam parecido (~230 mil e ~255 mil), então
// especializar vale tanto num quanto no outro.
export const ESTRELAS_MAXIMO = 3, ESTRELAS_LADO = 2, ESTRELAS_BASE = 1;
// Melhorias que ficam no salão; melhorias opcionais de conforto/expansão não travam a estrela.
const MELHORIAS_CASSINO = new Set(['salao', 'cofre', 'bar']);
const MELHORIAS_OPCIONAIS = new Set(['terreno', 'barraca', 'coletor', 'horta']);
export function faltamPorLado(e) {
  let cassino = 0, fazenda = 0;
  for (const [id, m] of Object.entries(MAQUINAS)) cassino += m.max - e.maquinas[id];
  for (const id of Object.keys(FUNCIONARIOS)) if (!e.funcionarios[id]) cassino++;
  for (const [id, m] of Object.entries(MELHORIAS)) {
    if (MELHORIAS_OPCIONAIS.has(id)) continue;
    const f = m.valores.length - 1 - (e.niveis[id] || 0);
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
  const estado = novoEstado(agora, e.estrelas + novas, e.temporada + 1, e.legado, culturas);
  // Preserva o perfil assimétrico como padrão (o servidor também rebalanceia entre jogadores).
  if (Array.isArray(e.perfilDrop) && e.perfilDrop.length === 3) estado.perfilDrop = [...e.perfilDrop];
  return { novas, estado };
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
  for (const lista of Object.values(e.bichos || {})) for (const b of lista) if (b.comeu != null) b.comeu -= ms;
  for (const f of Object.values(e.fabricas || {})) for (const p of f.fila) p.fim -= ms;
  for (const v of e.balcao || []) { if (v.ate != null) v.ate -= ms; if (v.volta != null) v.volta -= ms; }
  if (e.carga) { if (e.carga.vence != null) e.carga.vence -= ms; if (e.carga.volta != null) e.carga.volta -= ms; }
  for (const a of e.arvores || []) if (a.pronto != null) a.pronto -= ms;
  if (e.turboAte != null) e.turboAte -= ms;
  if (e.dropAte != null) e.dropAte -= ms;
  if (e.dropAteCat) for (const k of Object.keys(e.dropAteCat)) e.dropAteCat[k] -= ms;
  if (e.barracaDestaque?.em != null) e.barracaDestaque.em -= ms;
}

// ==== Fazenda 6.0: cadeias completas, drops assimétricos, cargas coop, pomar e trocas ====
// Materiais de construção (drops assimétricos por conta pra estimular trocas 1:1 entre amigos).
export const MATERIAIS = {
  tabua: { nome: 'Tábua', valor: 45, icone: 'tabua' },
  prego: { nome: 'Prego', valor: 45, icone: 'prego' },
  corda: { nome: 'Corda', valor: 45, icone: 'corda' },
};
export const ehMaterial = k => Object.hasOwn(MATERIAIS, k);
export const PERFIS_DROP = [
  ['tabua', 'prego', 'corda'],
  ['tabua', 'corda', 'prego'],
  ['prego', 'tabua', 'corda'],
  ['prego', 'corda', 'tabua'],
  ['corda', 'tabua', 'prego'],
  ['corda', 'prego', 'tabua'],
];
export const DROP_PESOS = [0.45, 0.33, 0.22]; // Comum, Médio, Raro
export const DROP_COOLDOWN = 2 * MIN;
export const DROP_COOLDOWN_AUTO = 12 * MIN;
export function perfilDropPadrao(e) {
  const s = Math.abs(Math.floor((e.inicio || 1) / 1000)) % PERFIS_DROP.length;
  return [...PERFIS_DROP[s]];
}
export function materiaisMelhoria(e, id) {
  const n = e.niveis?.[id] || 0;
  if (id === 'terreno') return [{ tabua: 2, prego: 2, corda: 2 }, { tabua: 4, prego: 4, corda: 4 }][n] || null;
  if (id === 'horta') return [{ tabua: 3, prego: 2, corda: 1 }][n] || null;
  if (id === 'barraca') return [{ tabua: 1, prego: 1 }, { tabua: 2, prego: 1, corda: 1 }, { tabua: 2, prego: 2, corda: 1 }, { tabua: 3, prego: 3, corda: 2 }][n] || null;
  if (id === 'celeiro' && n >= 6 && n < MELHORIAS.celeiro.custo.length) {
    const q = n - 5;
    return { tabua: q, prego: q, corda: Math.max(1, q - 1) };
  }
  if (id === 'despensa' && n >= 4 && n < MELHORIAS.despensa.custo.length) {
    const q = n - 3;
    return { tabua: q, prego: q, corda: q };
  }
  return null;
}
export const temMateriais = (e, mat) => !mat || Object.entries(mat).every(([k, q]) => (e.materiais?.[k] || 0) >= q);
function gastarMateriais(e, mat) {
  e.materiais ??= { tabua: 0, prego: 0, corda: 0 };
  for (const [k, q] of Object.entries(mat)) e.materiais[k] = Math.max(0, (e.materiais[k] || 0) - q);
}
export function sortearMaterial(e, semente = null) {
  const perfil = Array.isArray(e.perfilDrop) && e.perfilDrop.length === 3 ? e.perfilDrop : perfilDropPadrao(e);
  const rnd = semente != null ? sorteador(semente)() : Math.random();
  if (rnd < DROP_PESOS[0]) return perfil[0];
  if (rnd < DROP_PESOS[0] + DROP_PESOS[1]) return perfil[1];
  return perfil[2];
}
export function tentarDropMaterial(e, agora, chance = 0.25, ignorarCooldown = false, cat = 'geral', cooldownMs = DROP_COOLDOWN) {
  e.dropAteCat ??= {};
  if (!ignorarCooldown && e.dropAteCat[cat] && agora < e.dropAteCat[cat]) return null;
  const efetiva = Math.min(0.95, chance * (legado(e, 'mao_boa') ? 1.25 : 1));
  const n = (e.dropN || 0) + 1;
  const rnd = sorteador(Math.floor((e.inicio || 1) / 1000) ^ Math.imul(n, 1597334677) ^ Math.floor(agora / 1000));
  if (rnd() >= efetiva) return null;
  e.dropN = n;
  if (!ignorarCooldown) e.dropAteCat[cat] = agora + cooldownMs;
  const mat = sortearMaterial(e, Math.floor(agora / 1000) ^ Math.imul(n + 19, 2246822519));
  e.materiais ??= { tabua: 0, prego: 0, corda: 0 };
  e.materiais[mat] = (e.materiais[mat] || 0) + 1;
  return mat;
}
function materialMaisEscasso(e) {
  const m = e.materiais || {};
  return Object.keys(MATERIAIS).sort((a, b) => (m[a] || 0) - (m[b] || 0))[0];
}

export const ITENS = {
  // Base / Moinho
  racao:          { nome: 'Ração',              valor: 1,   icone: 'feno' },
  farinha:        { nome: 'Farinha',            valor: 6,   icone: 'food_flour' },
  acucar:         { nome: 'Açúcar',             valor: 10,  icone: 'food_sugar' },
  // Animais
  ovo:            { nome: 'Ovo',                valor: 12,  icone: 'eggs_brown' },
  mel:            { nome: 'Mel',                valor: 24,  icone: 'food_honey' },
  leite:          { nome: 'Leite',              valor: 30,  icone: 'coffee_milkjug' },
  trufa:          { nome: 'Trufa',              valor: 50,  icone: 'food_truffle' },
  // Laticínio
  manteiga:       { nome: 'Manteiga',           valor: 72,  icone: 'food_butter' },
  creme:          { nome: 'Creme doce',         valor: 52,  icone: 'food_cream' },
  iogurte:        { nome: 'Iogurte de morango', valor: 60,  icone: 'soymilk_strawberry' },
  queijo:         { nome: 'Queijo',             valor: 120, icone: 'cheese_gouda' },
  // Padaria
  pao:            { nome: 'Pão caseiro',        valor: 30,  icone: 'pastry_bread' },
  croissant:      { nome: 'Croissant',          valor: 92,  icone: 'pastry_croissant' },
  pao_mel:        { nome: 'Pão de mel',         valor: 72,  icone: 'food_honeybread' },
  focaccia:       { nome: 'Focaccia de trufa',  valor: 235, icone: 'food_focaccia' },
  // Cafeteria & Sucos
  suco_laranja:   { nome: 'Suco de laranja',    valor: 46,  icone: 'fruit_orange_slice' },
  cappuccino:     { nome: 'Cappuccino',         valor: 115, icone: 'coffee_espresso' },
  vinho_art:      { nome: 'Vinho artesanal',    valor: 175, icone: 'drink_wine' },
  vitamina:       { nome: 'Vitamina tropical',  valor: 210, icone: 'drink_pinacolada' },
  // Confeitaria
  bolo_morango:   { nome: 'Bolo de morango',    valor: 125, icone: 'cake_strawberry' },
  bolo_cafe:      { nome: 'Bolo de café e mel', valor: 235, icone: 'food_cake_coffee' },
  geleia_uva:     { nome: 'Geleia de uva',      valor: 195, icone: 'food_jam' },
  torta_tropical: { nome: 'Torta tropical',     valor: 340, icone: 'food_pie' },
  // Cozinha Rústica
  omelete:        { nome: 'Omelete c/ queijo',  valor: 185, icone: 'food_omelette' },
  tabua_frios:    { nome: 'Tábua de frios',     valor: 300, icone: 'food_cheeseboard' },
  pizza:          { nome: 'Pizza da roça',      valor: 285, icone: 'food_pizza' },
};
// come: ração por refeição; tempo: da comida até o produto ficar pronto.
// Quanto sai de cada refeição (1 se a espécie não disser).
export const BICHOS = {
  galinha: { nome: 'Galinha', come: 1, tempo: 15 * MIN, da: 'ovo',   custo: [250, 400, 600, 850, 1200, 1700], max: 6 },
  abelha:  { nome: 'Abelha',  come: 1, tempo: 25 * MIN, da: 'mel',   qtd: 2, custo: [600, 950, 1400, 2000],           max: 4 },
  // qtd: quanto sai por refeição. 5.2.6: a vaca dá 3 leites (com 1 rendia igual a uma galinha
  // custando até 7×; com 3 rende ~135/h, umas 3× a galinha) e vai até 5 vacas.
  vaca:    { nome: 'Vaca',    come: 2, tempo: 40 * MIN, da: 'leite', qtd: 3, custo: [1800, 2600, 3600, 5000, 7000], max: 5 },
  porco:   { nome: 'Porco',   come: 2, tempo: 60 * MIN, da: 'trufa', qtd: 2, custo: [2400, 3400, 4800, 6500],         max: 4 },
};
export const qtdBicho = tipo => BICHOS[tipo].qtd ?? 1;
export const NOMES_BICHOS = {
  galinha: [
    'Cocó', 'Pipoca', 'Juju', 'Penosa', 'Clotilde', 'Bolinha', 'Nugget', 'Zizi', 'Filó', 'Canjica', 'Tica', 'Lola',
    'Pintadinha', 'Amora', 'Cacau', 'Fubá', 'Dona Benta', 'Jujuba', 'Pamonha', 'Lili', 'Margarida', 'Tapioca', 'Bibi', 'Rosinha',
    'Cremosa', 'Bela', 'Chica', 'Nina', 'Peteca', 'Quindim', 'Sereia', 'Tutu', 'Xuxa', 'Zefa', 'Farofa', 'Paçoquinha',
  ],
  vaca: [
    'Mimosa', 'Malhada', 'Estrela', 'Belinha', 'Mumu', 'Pudim', 'Clarabela', 'Nuvem', 'Dengosa', 'Paçoca', 'Luna', 'Bela',
    'Manchinha', 'Baunilha', 'Brigadeiro', 'Canela', 'Doce de Leite', 'Esmeralda', 'Flor', 'Geleia', 'Hortênsia', 'Iolanda', 'Jade', 'Kika',
    'Latte', 'Manteiguinha', 'Nata', 'Oreo', 'Pérola', 'Queijadinha', 'Ritinha', 'Soneca', 'Tereza', 'Violeta', 'Xodó', 'Zulmira',
  ],
  abelha: [
    'Zuzu', 'Melina', 'Bzz', 'Amora', 'Dourada', 'Pólen', 'Mimi', 'Brisa', 'Sol', 'Pitanga', 'Fifi', 'Néctar',
    'Abelhinha', 'Açafrão', 'Bolinha', 'Cera', 'Dália', 'Faísca', 'Girassol', 'Hibisco', 'Íris', 'Jasmim', 'Kiwi', 'Lavanda',
    'Mel', 'Nuvem', 'Orquídea', 'Pétala', 'Quim', 'Rosa', 'Safira', 'Tulipa', 'Uva', 'Vesper', 'Yara', 'Zumbida',
  ],
  porco: [
    'Torresmo', 'Bacon', 'Gordinho', 'Focinho', 'Bisteca', 'Tutu', 'Pingo', 'Trufinha', 'Bolota', 'Zeca', 'Chico', 'Pumba',
    'Azeitona', 'Batata', 'Costelinha', 'Dudu', 'Empada', 'Feijoada', 'Gugu', 'Hambúrguer', 'Inácio', 'Jiló', 'Kibe', 'Linguiça',
    'Mandioca', 'Nhoque', 'Orelha', 'Panceta', 'Quentão', 'Rabicó', 'Salame', 'Tico', 'Urubu', 'Vavá', 'Xisto', 'Zé Porco',
  ],
};
export function nomeBicho(bicho, tipo, idx = 0) {
  if (bicho?.nome) return bicho.nome;
  const pool = NOMES_BICHOS[tipo] || [];
  return pool[idx % pool.length] || `${BICHOS[tipo]?.nome || 'Bicho'} #${idx + 1}`;
}
function sortearNomeBicho(e, tipo, semente = null) {
  const pool = NOMES_BICHOS[tipo] || [];
  const usados = new Set((e.bichos?.[tipo] || []).map(b => b.nome).filter(Boolean));
  const livres = pool.filter(n => !usados.has(n));
  const base = livres.length ? livres : pool;
  const r = semente != null ? sorteador(semente)() : Math.random();
  return base[Math.floor(r * base.length)] || BICHOS[tipo].nome;
}
function garantirNomesBichos(e) {
  if (!e?.bichos) return;
  let seq = 0;
  for (const tipo of Object.keys(BICHOS)) {
    for (const b of e.bichos[tipo] || []) {
      seq++;
      if (!b.nome) b.nome = sortearNomeBicho(e, tipo, Math.floor((e.inicio || 1) / 1000) ^ Math.imul(seq, 2654435761));
    }
  }
}
export const FABRICAS = {
  moinho:      { nome: 'Moinho de ração',   custo: 300 },
  padaria:     { nome: 'Padaria',           custo: 1500 },
  cafeteria:   { nome: 'Cafeteria & Sucos', custo: 2500 },
  laticinio:   { nome: 'Laticínio',         custo: 4000 },
  confeitaria: { nome: 'Confeitaria',       custo: 6000 },
  cozinha:     { nome: 'Cozinha Rústica',   custo: 8000 },
};
// Mestres de Fábrica: 1 especialista por fábrica, liberado em Maestria ★ (4h).
// Opera 1/2/3 espaços automáticos em ★/★★/★★★ (+1 com Supervisor), respeitando a meta de estoque.
export const ESPECIALISTAS = {
  moinho:      { nome: 'Moleiro',      custo: 2500,  vales: 2, corpo: 1, hue: 0 },
  padaria:     { nome: 'Padeiro',      custo: 4000,  vales: 3, corpo: 2, hue: 30 },
  cafeteria:   { nome: 'Barista',      custo: 5500,  vales: 4, corpo: 3, hue: 195 },
  laticinio:   { nome: 'Queijeiro',    custo: 7000,  vales: 5, corpo: 1, hue: 115 },
  confeitaria: { nome: 'Confeiteiro',  custo: 9500,  vales: 6, corpo: 2, hue: 315 },
  cozinha:     { nome: 'Chef da Roça', custo: 12000, vales: 8, corpo: 3, hue: 350 },
};
export const METAS_ESTOQUE = [5, 10, 20, 0]; // 0 = sem limite
export function vagasAutoEspecialista(e, fabricaId) {
  if (!e?.especialistas?.[fabricaId] || !e?.fabricas?.[fabricaId]) return 0;
  const base = Math.max(1, nivelMaestria(e, fabricaId));
  return Math.min(filaDe(e, fabricaId), base + (e.niveis?.coletor ? 1 : 0));
}
// pede: da colheita (celeiro) ou da despensa; faz: quantos saem de uma vez.
export const RECEITAS = {
  // Moinho
  racao:          { fabrica: 'moinho',      tempo: 2 * MIN,  faz: 3, pede: { milho: 2 } },
  farinha:        { fabrica: 'moinho',      tempo: 3 * MIN,  faz: 2, pede: { trigo: 3 } },
  acucar:         { fabrica: 'moinho',      tempo: 4 * MIN,  faz: 2, pede: { cana: 2 } },
  // Padaria (toda baseada em Farinha desde o início: Trigo → Farinha + bichos/laticínio)
  pao:            { fabrica: 'padaria',     tempo: 5 * MIN,  faz: 1, pede: { farinha: 2, ovo: 1 } },
  pao_mel:        { fabrica: 'padaria',     tempo: 15 * MIN, faz: 1, pede: { farinha: 2, mel: 1, ovo: 1 } },
  croissant:      { fabrica: 'padaria',     tempo: 15 * MIN, faz: 1, pede: { farinha: 2, leite: 2 } },
  focaccia:       { fabrica: 'padaria',     tempo: 20 * MIN, faz: 1, pede: { farinha: 2, trufa: 1, queijo: 1 } },
  // Laticínio
  manteiga:       { fabrica: 'laticinio',   tempo: 6 * MIN,  faz: 1, pede: { leite: 2 } },
  creme:          { fabrica: 'laticinio',   tempo: 8 * MIN,  faz: 1, pede: { leite: 1, acucar: 1 } },
  iogurte:        { fabrica: 'laticinio',   tempo: 10 * MIN, faz: 1, pede: { morango: 4, leite: 1 } },
  queijo:         { fabrica: 'laticinio',   tempo: 15 * MIN, faz: 1, pede: { leite: 3 } },
  // Cafeteria & Sucos
  suco_laranja:   { fabrica: 'cafeteria',   tempo: 8 * MIN,  faz: 1, pede: { laranja: 6, acucar: 1 } },
  cappuccino:     { fabrica: 'cafeteria',   tempo: 15 * MIN, faz: 1, pede: { cafe: 8, leite: 1, acucar: 1 } },
  vinho_art:      { fabrica: 'cafeteria',   tempo: 25 * MIN, faz: 1, pede: { uva: 16, acucar: 1 } },
  vitamina:       { fabrica: 'cafeteria',   tempo: 25 * MIN, faz: 1, pede: { abacaxi: 12, laranja: 4, mel: 1 } },
  // Confeitaria
  bolo_morango:   { fabrica: 'confeitaria', tempo: 20 * MIN, faz: 1, pede: { farinha: 2, ovo: 1, creme: 1, morango: 4 } },
  bolo_cafe:      { fabrica: 'confeitaria', tempo: 30 * MIN, faz: 1, pede: { farinha: 2, manteiga: 1, cafe: 8, mel: 2 } },
  geleia_uva:     { fabrica: 'confeitaria', tempo: 35 * MIN, faz: 1, pede: { uva: 12, acucar: 2, mel: 1 } },
  torta_tropical: { fabrica: 'confeitaria', tempo: 40 * MIN, faz: 1, pede: { farinha: 2, manteiga: 1, abacaxi: 16, ovo: 1 } },
  // Cozinha Rústica
  omelete:        { fabrica: 'cozinha',     tempo: 10 * MIN, faz: 1, pede: { ovo: 2, queijo: 1 } },
  tabua_frios:    { fabrica: 'cozinha',     tempo: 25 * MIN, faz: 1, pede: { queijo: 1, trufa: 1, uva: 8 } },
  pizza:          { fabrica: 'cozinha',     tempo: 30 * MIN, faz: 1, pede: { farinha: 2, queijo: 1, trufa: 1, milho: 4 } },
};
export const FILA = 3; // receitas base na fila de cada fábrica
export const FILA_EXTRA_MAX = 3; // até +3 slots extras por fábrica (3 -> 6)
export const CUSTO_FILA_EXTRA = [1000, 2800, 6000];
export const MAT_FILA_EXTRA = [
  { tabua: 1, prego: 1, corda: 1 },
  { tabua: 2, prego: 2, corda: 1 },
  { tabua: 3, prego: 2, corda: 2 },
];
export const filaDe = (e, id) => (id === 'moinho' ? nivel(e, 'moinho') : FILA + (e.filas?.[id] || 0)) + legado(e, 'oficina');
export const custoFila = (e, id) => id === 'moinho' ? null : (CUSTO_FILA_EXTRA[e.filas?.[id] || 0] ?? null);
export const materiaisFila = (e, id) => id === 'moinho' ? null : (MAT_FILA_EXTRA[e.filas?.[id] || 0] ?? null);
// ...e cada receita de ração rende mais: 3/4/5/6 (no máximo, 90+ rações por visita)
export const fazDe = (e, receita) => RECEITAS[receita].faz + (receita === 'racao' ? e.niveis.moinho || 0 : 0);

// ---- Maestria de fábricas (★ / ★★ / ★★★) ----
export const MAESTRIA_METAS = [4 * HORA, 16 * HORA, 40 * HORA];
export const nivelMaestria = (e, id) => MAESTRIA_METAS.filter(m => (e.maestria?.[id] || 0) >= m).length;
export const tempoReceita = (e, receita) => {
  const r = RECEITAS[receita];
  return nivelMaestria(e, r.fabrica) >= 2 ? Math.round(r.tempo * 0.85) : r.tempo;
};
export function bonusMaestriaItem(e, k) {
  const r = RECEITAS[k];
  return r && nivelMaestria(e, r.fabrica) >= 1 ? 1.10 : 1;
}

const CERCADO_DE = { galinha: 'galinheiro', vaca: 'curral', abelha: 'apiario', porco: 'chiqueiro' };

export const ehCultura = k => Object.hasOwn(CULTURAS, k);
export const ehItem = k => Object.hasOwn(ITENS, k);
export const ehNegociavel = k => ehCultura(k) || ehItem(k) || ehMaterial(k);
export const valorDe = k => ehCultura(k) ? CULTURAS[k].preco : ehItem(k) ? ITENS[k].valor : MATERIAIS[k].valor;
export const nomeDe = k => ehCultura(k) ? CULTURAS[k].nome : ehItem(k) ? ITENS[k].nome : MATERIAIS[k].nome;
export const capacidadeDespensa = e => nivel(e, 'despensa');
export const totalDespensa = e => Object.values(e.despensa || {}).reduce((a, b) => a + b, 0);
export const quanto = (e, k) => ehCultura(k) ? (e.estoque[k] || 0) : ehMaterial(k) ? (e.materiais?.[k] || 0) : (e.despensa?.[k] || 0);
const livreDespensa = e => Math.floor(capacidadeDespensa(e) - totalDespensa(e) + 1e-9);
function tirar(e, k, q) {
  if (ehCultura(k)) e.estoque[k] -= q;
  else if (ehMaterial(k)) { e.materiais ??= { tabua: 0, prego: 0, corda: 0 }; e.materiais[k] -= q; }
  else e.despensa[k] -= q;
}
// Guarda na despensa (itens), no celeiro (colheita) ou no depósito de materiais (sem teto); devolve quanto coube.
function guardar(e, k, q) {
  if (ehMaterial(k)) {
    e.materiais ??= { tabua: 0, prego: 0, corda: 0 };
    e.materiais[k] = (e.materiais[k] || 0) + q;
    return q;
  }
  const livre = ehCultura(k) ? capacidadeCeleiro(e) - totalEstoque(e) : capacidadeDespensa(e) - totalDespensa(e);
  const cabe = Math.max(0, Math.min(q, Math.floor(livre + 1e-9)));
  if (ehCultura(k)) e.estoque[k] = (e.estoque[k] || 0) + cabe; else e.despensa[k] = (e.despensa[k] || 0) + cabe;
  return cabe;
}
const temTudo = (e, pede, vezes = 1) => Object.entries(pede).every(([k, q]) => quanto(e, k) >= q * vezes - 1e-9);

export const vagasBarraca = e => Math.min(8, nivel(e, 'barraca') + legado(e, 'oficina'));
function garantirBarracaVagas(e) {
  const v = vagasBarraca(e);
  e.barraca ??= [];
  while (e.barraca.length < v) e.barraca.push(null);
}

export function garantirFazenda(e, agora = e.ultimo) {
  for (const id of Object.keys(MELHORIAS)) if (!Number.isFinite(e.niveis[id])) e.niveis[id] = 0;
  const esperadoCanteiros = nivel(e, 'canteiros') + (e.niveis.horta || 0) * HORTA_CANTEIROS;
  while (e.canteiros.length < esperadoCanteiros) e.canteiros.push(null);
  if (!e.fazenda3) {
    e.despensa ??= {};
    e.bichos ??= { galinha: [], vaca: [], abelha: [], porco: [] };
    e.fabricas ??= {};
    e.balcao ??= []; e.balcaoN ??= 0;
    e.barraca ??= [null, null, null, null];
    e.gorjetasHoje ??= 0; e.gorjetasPegas ??= [];
    e.fazenda3 = true;
    garantirBalcao(e, agora);
  }
  // 6.0 (fazenda5): novos bichos, materiais assimétricos, vales, carga coop, maestria, filas, trocas, pomar e decoração
  if (!e.fazenda5) {
    delete e.encomendas; delete e.encomendasN; // 6.0: a Carga substituiu as encomendas
    e.culturas ??= { milho: true };
    e.culturas.trigo = true;
    e.fazenda5 = true;
  }
  e.bichos ??= {};
  for (const tipo of Object.keys(BICHOS)) if (!Array.isArray(e.bichos[tipo])) e.bichos[tipo] = [];
  e.materiais ??= { tabua: 0, prego: 0, corda: 0 };
  for (const m of Object.keys(MATERIAIS)) if (!Number.isFinite(e.materiais[m])) e.materiais[m] = 0;
  if (!Array.isArray(e.perfilDrop) || e.perfilDrop.length !== 3) e.perfilDrop = perfilDropPadrao(e);
  e.vales ??= 0; e.valesHoje ??= 0;
  e.maestria ??= {};
  e.filas ??= {};
  e.trocas ??= []; e.trocasN ??= 0;
  e.arvores ??= [];
  e.fazendaDecor ??= {};
  e.fazendaTema ??= 'primavera';
  e.fazendaTemas ??= { primavera: true };
  e.fazendaTemas.primavera = true;
  e.bausHoje ??= {};
  e.stats ??= { colheitas: 0, bichos: 0, fabricas: 0, cargas: 0, ajudas: 0, baus: 0, trocas: 0 };
  e.conquistas ??= {};
  e.especialistas ??= {};
  e.barTravados ??= {};
  e.cargaN ??= 0;
  garantirBarracaVagas(e);
  garantirCarga(e, agora);
  garantirFazendaLayout(e);
  return e;
}

// Coletor automático de fábricas (Supervisor ou Mestre contratado na fábrica):
// roda nas horas do fazendeiro, respeita Maestria ★★★ (15% dobro) e contabiliza pro Mutirão.
function coletarFabricasAuto(e, t) {
  for (const [id, f] of Object.entries(e.fabricas || {})) {
    if (!e.niveis?.coletor && !e.especialistas?.[id]) continue;
    const mestre3 = nivelMaestria(e, id) >= 3;
    let seq = 0;
    const restantes = [];
    for (const p of f.fila) {
      if (p.fim > t) { restantes.push(p); continue; }
      const espaco = livreDespensa(e);
      let faz = fazDe(e, p.receita);
      if (espaco < faz) { restantes.push(p); continue; }
      if (mestre3 && espaco >= faz * 2 && sorteador(Math.floor(p.fim / 1000) ^ Math.imul(++seq + 3, 2654435761))() < 0.15) {
        faz *= 2;
      }
      guardar(e, p.receita, faz);
      e.maestria ??= {};
      e.maestria[id] = (e.maestria[id] || 0) + RECEITAS[p.receita].tempo;
      e.autoProducoes = (e.autoProducoes || 0) + 1;
      contarStat(e, 'fabricas', 1);
      tentarDropMaterial(e, p.fim, 0.06, false, 'fabrica_auto', DROP_COOLDOWN_AUTO);
    }
    f.fila = restantes;
  }
}
// Mestres de Fábrica: iniciam receitas automaticamente nas vagas disponíveis respeitando
// a lista de receitas escolhidas e a meta de estoque definida pelo jogador.
function operarEspecialistas(e, t) {
  for (const [id, cfg] of Object.entries(e.especialistas || {})) {
    const f = e.fabricas?.[id];
    if (!f || cfg.pausado || !Array.isArray(cfg.receitas) || !cfg.receitas.length) continue;
    const vagas = vagasAutoEspecialista(e, id);
    const meta = cfg.meta || 0;
    while (f.fila.length < vagas) {
      // Prioriza a receita configurada com menor estoque (+ em produção) que ainda está abaixo da meta.
      let escolhida = null, menorQtd = Infinity;
      for (const rec of cfg.receitas) {
        const r = RECEITAS[rec];
        if (!r || r.fabrica !== id) continue;
        if (!Object.entries(r.pede).every(([k, q]) => quanto(e, k) >= q)) continue;
        const emFila = f.fila.filter(p => p.receita === rec).length * fazDe(e, rec);
        const total = Math.floor(quanto(e, rec)) + emFila;
        if (meta > 0 && total >= meta) continue;
        if (total < menorQtd) { menorQtd = total; escolhida = rec; }
      }
      if (!escolhida) break;
      const r = RECEITAS[escolhida];
      for (const [k, q] of Object.entries(r.pede)) tirar(e, k, q);
      f.fila.push({ receita: escolhida, fim: t + tempoReceita(e, escolhida), auto: true });
    }
  }
}

// Bicho pronto: comeu e já passou o tempo. Com fome: comeu === null.
export const bichoPronto = (b, tipo, agora) => b.comeu != null && b.comeu + BICHOS[tipo].tempo <= agora;
export const custoBicho = (e, tipo) => BICHOS[tipo].custo[e.bichos[tipo].length] ?? null;
// Fila da fábrica: cada receita começa quando a anterior acaba.
export const prontosFabrica = (f, agora) => f.fila.filter(p => p.fim <= agora);

// ---- Itens que o jogador já consegue produzir (usado por Balcão e Cargas) ----
function possiveis(e) {
  const l = Object.keys(CULTURAS).filter(c => e.culturas[c]);
  const b = e.bichos || {}, f = e.fabricas || {};
  const temGal = (b.galinha?.length || 0) > 0;
  const temVac = (b.vaca?.length || 0) > 0;
  const temAbe = (b.abelha?.length || 0) > 0;
  const temPor = (b.porco?.length || 0) > 0;
  if (f.moinho) { l.push('racao', 'farinha'); if (e.culturas.cana) l.push('acucar'); }
  if (temGal) l.push('ovo');
  if (temAbe) l.push('mel');
  if (temVac) l.push('leite');
  if (temPor) l.push('trufa');
  if (f.laticinio && temVac) {
    l.push('manteiga', 'queijo');
    if (f.moinho && e.culturas.cana) l.push('creme');
    if (e.culturas.morango) l.push('iogurte');
  }
  if (f.padaria && temGal) l.push('pao');
  if (f.padaria && temVac) l.push('croissant');
  if (f.padaria && f.moinho && temAbe && temGal) l.push('pao_mel');
  if (f.padaria && f.moinho && f.laticinio && temPor && temVac) l.push('focaccia');
  if (f.cafeteria && f.moinho && e.culturas.cana) {
    if (e.culturas.laranja) l.push('suco_laranja');
    if (e.culturas.cafe && temVac) l.push('cappuccino');
    if (e.culturas.uva) l.push('vinho_art');
  }
  if (f.cafeteria && e.culturas.abacaxi && e.culturas.laranja && temAbe) l.push('vitamina');
  if (f.confeitaria && f.moinho && f.laticinio && temVac) {
    if (e.culturas.morango && temGal && e.culturas.cana) l.push('bolo_morango');
    if (e.culturas.cafe && temAbe) l.push('bolo_cafe');
    if (e.culturas.uva && e.culturas.cana && temAbe) l.push('geleia_uva');
    if (e.culturas.abacaxi && temGal) l.push('torta_tropical');
  }
  if (f.cozinha && f.laticinio && temVac) {
    if (temGal) l.push('omelete');
    if (temPor && e.culturas.uva) l.push('tabua_frios');
    if (temPor && f.moinho) l.push('pizza');
  }
  return l;
}

// ---- Balcão: vizinhos chegam com pedidos rápidos e esperam um pouco ----
// 6.0: sobe pra 2,0× (mais que a Cozinha Caprichada passiva) + 25% chance de Material.
export const BALCAO = { vagas: 3, prazo: 25 * MIN, espera: 90e3, premio: 2.0 };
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
    const q = ehCultura(c) || c === 'racao' ? 3 + Math.floor(rnd() * 6) : 1 + Math.floor(rnd() * 3);
    itens[c] = q; valor += q * valorDe(c) * bonusMaestriaItem(e, c);
  }
  return { n, itens, paga: Math.max(5, Math.round(valor * BALCAO.premio * multiplicadorGeral(e))), ate: chega + BALCAO.prazo };
}
export function garantirBalcao(e, agora) {
  if (!e.bichos) return e;
  for (let i = 0; i < BALCAO.vagas; i++) {
    let v = e.balcao[i];
    if (v?.ate != null && v.ate <= agora) v = e.balcao[i] = { volta: v.ate + BALCAO.espera };
    if (!v || v.volta <= agora) e.balcao[i] = novoPedido(e, v && v.volta + BALCAO.prazo > agora ? v.volta : agora);
  }
  return e;
}
export const podeAtender = (e, p) => Boolean(p?.itens) && temTudo(e, p.itens);

// ---- Cargas Cooperativas ("Caminhão de Carga", estilo Barco do Hay Day) ----
// 3 a 6 caixas misturando culturas + produtos das fábricas liberadas.
// O dono pode marcar até 2 caixas com `!` (Pedir Ajuda); amigos enchem e ganham coins + 2 Vales.
// Quando todas as caixas estão cheias, despachar dá Bônus de Carga Completa + 1 a 2 Materiais garantidos!
// ajudasDia: quantas caixas de amigos cada pessoa pode encher por dia (ajudar paga 1,8× o valor e a feira 0,5×:
// sem teto, dois amigos combinando trocavam produto por coin o dia todo).
export const CARGA = { prazo: 8 * HORA, espera: 90 * MIN, troca: 30 * MIN, premio: 2.2, premioAjuda: 1.8, bonusCompleto: 0.35, maxAjudas: 2, ajudasDia: 5 };
function gerarCaixasCarga(e, n) {
  const rnd = sorteador(Math.floor((e.inicio || 1) / 1000) ^ Math.imul(n + 31, 2654435761));
  const opcoes = possiveis(e);
  const emEstoque = opcoes.filter(c => quanto(e, c) >= (ehCultura(c) ? 4 : 1));
  const qtdTipos = opcoes.length >= 6 ? 3 : opcoes.length >= 3 ? 2 : 1;
  const escolhidos = [];
  if (emEstoque.length) escolhidos.push(emEstoque[Math.floor(rnd() * emEstoque.length)]);
  while (escolhidos.length < qtdTipos) {
    const livres = opcoes.filter(c => !escolhidos.includes(c));
    if (!livres.length) break;
    escolhidos.push(livres[Math.floor(rnd() * livres.length)]);
  }
  const maxCaixas = Object.keys(e.fabricas || {}).length >= 3 ? 4 : 3;
  const caixas = [];
  for (let idx = 0; caixas.length < maxCaixas; idx++) {
    const item = escolhidos[idx % escolhidos.length] || 'milho';
    const baseQ = ehCultura(item)
      ? Math.max(4, Math.min(30, Math.round(capacidadeCeleiro(e) * (0.04 + rnd() * 0.05))))
      : item === 'racao' ? 4 + Math.floor(rnd() * 4) : 1 + Math.floor(rnd() * 2);
    const paga = Math.max(10, Math.round(baseQ * valorDe(item) * bonusMaestriaItem(e, item) * CARGA.premio * multiplicadorGeral(e)));
    caixas.push({ item, qtd: baseQ, paga, cheia: false, ajuda: false, ajudouPor: null });
  }
  return caixas;
}
function novaCarga(e, agora) {
  const n = e.cargaN++;
  const caixas = gerarCaixasCarga(e, n);
  const proxima = gerarCaixasCarga(e, n + 1).reduce((acc, c) => { if (!acc.includes(c.item)) acc.push(c.item); return acc; }, []);
  const bonus = Math.max(30, Math.round(caixas.reduce((s, c) => s + c.paga, 0) * CARGA.bonusCompleto));
  return { n, caixas, bonus, proxima, vence: agora + CARGA.prazo };
}
export function garantirCarga(e, agora) {
  if (!e.bichos) return e;
  const c = e.carga;
  if (!c || (c.volta != null && c.volta <= agora) || (c.vence != null && c.vence <= agora)) {
    e.carga = novaCarga(e, agora);
  }
  return e;
}
export const cargaCompleta = c => Boolean(c?.caixas?.length) && c.caixas.every(x => x.cheia);
export const ajudasAbertasCarga = e => (e.carga?.caixas || []).map((c, i) => ({ ...c, i })).filter(c => c.ajuda && !c.cheia);

// ---- Vales-Agradecimento & Correio da Fazenda ----
export const VALES_DIA = 15;
export const PACOTES_VALES = {
  pequeno: { nome: 'Pacote Simples',    custo: 5,  materiais: 1, turboMin: 10, horasCoins: 0.5, minCoins: 150 },
  medio:   { nome: 'Pacote Caprichado', custo: 12, materiais: 2, turboMin: 30, horasCoins: 1.0, minCoins: 350 },
  grande:  { nome: 'Caixa Dourada',     custo: 25, materiais: 4, turboMin: 60, horasCoins: 1.8, minCoins: 750 },
};
export function darVales(e, n, agora) {
  virarDia(e, agora);
  const pode = Math.max(0, VALES_DIA - (e.valesHoje || 0));
  const ganho = Math.min(pode, n);
  if (ganho > 0) {
    e.vales = (e.vales || 0) + ganho;
    e.valesHoje = (e.valesHoje || 0) + ganho;
  }
  return ganho;
}

// ---- Pomar (Árvores frutíferas com sistema de reviver `!` por amigos) ----
export const POMAR_MAX = 6;
export const ARVORES = {
  laranjeira: { nome: 'Laranjeira', cultura: 'laranja', custo: 600,  tempo: 45 * MIN, rende: 14, colheitas: 3 },
  cafeeiro:   { nome: 'Cafeeiro',   cultura: 'cafe',    custo: 1800, tempo: 90 * MIN, rende: 22, colheitas: 3 },
  parreira:   { nome: 'Parreira',   cultura: 'uva',     custo: 4500, tempo: 2 * HORA, rende: 36, colheitas: 3 },
};
export const arvorePronta = (a, agora) => Boolean(a && !a.murcha && a.pronto <= agora);

// ---- Trocas Diretas 1:1 (item x item, sem coins) ----
export const TROCAS_MAX = 2;

// ---- Decoração da Fazenda (cosmético que não bloqueia a estrela) ----
// ---- Baú Misterioso nas visitas (estilo Mystery Box do Hay Day) ----
export const BAU_DIA = 2;
function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}
export function podeAbrirBau(eVisitante, chaveAmigo, agora) {
  if (!eVisitante || !chaveAmigo) return false;
  const mesmoDia = eVisitante.dia === diaDe(agora);
  const baus = mesmoDia ? (eVisitante.bausHoje || {}) : {};
  return Object.keys(baus).length < BAU_DIA && !baus[chaveAmigo];
}
export function bauVisitaEm(eVisitado, chaveVisitado, dia) {
  if (!eVisitado || !chaveVisitado) return null;
  const ter = terrenoFazenda(eVisitado);
  const s = hashStr(`${chaveVisitado}:${dia}:bau`);
  // Tenta achar uma célula livre no gramado (longe do topo dos pinheiros e dos canteiros)
  const ocup = new Set();
  for (const r of [...ter.fixos, ...retangulosFazenda(eVisitado)]) {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) ocup.add(y * ter.w + x);
  }
  for (let k = 0; k < 40; k++) {
    const h = Math.imul(s ^ (k * 2654435761), 1597334677) >>> 0;
    const gx = 2 + (h % Math.max(1, ter.w - 6));
    const gy = 15 + ((h >>> 8) % Math.max(1, ter.h - 18));
    if (!ocup.has(gy * ter.w + gx) && !ocup.has(gy * ter.w + gx + 1) && !ocup.has((gy + 1) * ter.w + gx)) {
      return { x: gx * CELULA + 8, y: gy * CELULA + 8 };
    }
  }
  return { x: 264, y: 136 };
}

// ---- Conquistas / Medalhas da Fazenda ----
export const CONQUISTAS = [
  { id: 'safra',    nome: 'Primeira Safra',      desc: 'Colha 500 vezes na fazenda',                 meta: 500, coins: 400,  vales: 2, prog: e => e.stats?.colheitas || 0 },
  { id: 'bichos',   nome: 'Amigo dos Bichos',    desc: 'Alimente ou recolha 20 vezes nos cercados',  meta: 20,  coins: 500,  vales: 2, prog: e => e.stats?.bichos || 0 },
  { id: 'fabricas', nome: 'Mão na Massa',        desc: 'Produza 100 receitas nas fábricas',          meta: 100, coins: 700,  vales: 3, prog: e => e.stats?.fabricas || 0 },
  { id: 'cargas',   nome: 'Despachante da Roça', desc: 'Despache 3 Cargas Cooperativas completas',   meta: 3,   coins: 1200, vales: 5, prog: e => e.stats?.cargas || 0 },
  { id: 'ajudas',   nome: 'Bom Vizinho',         desc: 'Ajude 4 caixas (!) ou árvores de amigos',    meta: 4,   coins: 1000, vales: 5, prog: e => e.stats?.ajudas || 0 },
  { id: 'baus',     nome: 'Caçador de Baús',     desc: 'Abra 15 Baús Misteriosos em visitas',        meta: 15,  coins: 900,  vales: 4, prog: e => e.stats?.baus || 0 },
  { id: 'trocas',   nome: 'Rei do Escambo',      desc: 'Conclua 10 trocas 1:1 no Jornal',            meta: 10,  coins: 900,  vales: 4, prog: e => e.stats?.trocas || 0 },
  { id: 'maestria', nome: 'Mestre Artesão',      desc: 'Alcance Maestria ★ em qualquer fábrica',     meta: 1,   coins: 1000, vales: 5, prog: e => Object.keys(FABRICAS).some(f => nivelMaestria(e, f) >= 1) ? 1 : 0 },
];
export function conquistasProntas(e) {
  if (!e) return 0;
  return CONQUISTAS.filter(c => !e.conquistas?.[c.id] && c.prog(e) >= c.meta).length;
}

export const TEMAS_FAZENDA = {
  primavera: { nome: 'Primavera', custo: 0,    desc: 'Grama verde clássica e flores pelo campo' },
  verao:     { nome: 'Verão',     custo: 1200, desc: 'Sol quente e gramado vibrante de tarde ensolarada' },
  outono:    { nome: 'Outono',    custo: 1800, desc: 'Folhas alaranjadas de outono caindo suavemente' },
  inverno:   { nome: 'Inverno',   custo: 2500, desc: 'Clima gelado com flocos de neve sobre a fazenda' },
};
export const DECOR_FAZENDA = {
  flores:     { nome: 'Canteiro de flores',   custo: 250 },
  espantalho: { nome: 'Espantalho',           custo: 600 },
  barris:     { nome: 'Barris de grãos',      custo: 800 },
  banco:      { nome: 'Banco com flores',     custo: 950 },
  fogueira:   { nome: 'Fogueira da roça',     custo: 1100 },
  poco:       { nome: 'Poço de pedra',        custo: 1400 },
  cerejeira:  { nome: 'Cerejeira ornamental', custo: 1800 },
  chafariz:   { nome: 'Chafariz da praça',    custo: 3500 },
};

// ---- Barraquinha: você põe à venda e os amigos que visitam ou veem no Jornal compram ----
export const BARRACA = { vagas: 4, maxQtd: 20, min: 0, max: 10, destaqueCooldown: 5 * MIN, destaqueDura: 35 * MIN };
export const faixaPreco = (k, qtd) => [Math.max(1, Math.ceil(valorDe(k) * qtd * BARRACA.min)), Math.max(1, Math.floor(valorDe(k) * qtd * BARRACA.max))];

// ---- Gorjetas do salão: clientes chamam com uma moeda e quem clica leva ----
export const GORJETA = { intervalo: 12e3, dura: 10e3, chance: 0.5, vip: 0.06, porDia: 250, folga: 3e3 };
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
  // Comprar o 1º bicho de um tipo também constrói o cercado dele na grade.
  comprarBicho(e, tipo, pos = null) {
    if (!Object.hasOwn(BICHOS, tipo)) return { ok: false, erro: 'Bicho desconhecido.' };
    const c = custoBicho(e, tipo);
    if (c == null) return { ok: false, erro: 'Já tem o máximo.' };
    if (tipo !== 'galinha' && !e.fabricas.moinho) return { ok: false, erro: 'Construa o moinho primeiro.' };
    const primeiro = e.bichos[tipo].length === 0;
    const cercado = CERCADO_DE[tipo];
    if (primeiro) {
      garantirFazendaLayout(e);
      if (pos) {
        if (!cabeFazenda(e, cercado, pos[0], pos[1])) return { ok: false, erro: 'Não cabe aí.' };
      } else if (!lugarLivreFazenda(e, cercado) && !cabeComCompactacaoFazenda(e, cercado)) {
        return { ok: false, erro: 'Sem espaço na fazenda. Amplie o terreno.' };
      }
    }
    if (e.fichas < c) return { ok: false, erro: 'Coins insuficientes.' };
    const nome = sortearNomeBicho(e, tipo);
    e.fichas -= c; e.bichos[tipo].push({ comeu: null, nome });
    if (primeiro) {
      if (pos) e.fazendaLayout[cercado] = [[pos[0], pos[1]]];
      garantirFazendaLayout(e);
    }
    return { ok: true, construiu: primeiro ? cercado : null, nome };
  },
  alimentar(e, tipo, i, agora) {
    const b = BICHOS[tipo];
    if (!b) return { ok: false, erro: 'Bicho desconhecido.' };
    const lista = i == null ? e.bichos[tipo].map((_, k) => k) : [i];
    let n = 0;
    for (const k of lista) {
      const bicho = e.bichos[tipo][k];
      if (!bicho || bicho.comeu != null) continue;
      if (quanto(e, 'racao') < b.come) return n ? { ok: true, alimentados: n, faltou: true } : { ok: false, erro: 'Falta ração. Faça no moinho.' };
      tirar(e, 'racao', b.come); bicho.comeu = agora; n++;
    }
    if (n) contarStat(e, 'bichos', n);
    return n ? { ok: true, alimentados: n } : { ok: false, erro: 'Ninguém com fome agora.' };
  },
  recolher(e, tipo, i, agora) {
    if (!BICHOS[tipo]) return { ok: false, erro: 'Bicho desconhecido.' };
    const lista = i == null ? e.bichos[tipo].map((_, k) => k) : [i];
    let n = 0, bichosRec = 0;
    for (const k of lista) {
      const bicho = e.bichos[tipo][k];
      if (!bicho || !bichoPronto(bicho, tipo, agora)) continue;
      // só recolhe se couber a leva inteira (senão sobrava leite pela metade sumindo)
      const q = qtdBicho(tipo);
      if (livreDespensa(e) < q) return n ? { ok: true, recolhidos: n, cheia: true } : { ok: false, erro: 'Despensa cheia.' };
      guardar(e, BICHOS[tipo].da, q); bicho.comeu = null; n += q; bichosRec++;
    }
    if (!n) return { ok: false, erro: 'Nada pronto ainda.' };
    const drop = tentarDropMaterial(e, agora, 0.25, false, 'bicho');
    contarStat(e, 'bichos', bichosRec);
    return { ok: true, recolhidos: n, item: BICHOS[tipo].da, drop };
  },
  construir(e, id, pos = null) {
    const f = FABRICAS[id];
    if (!f) return { ok: false, erro: 'Escolha a fábrica.' };
    if (e.fabricas[id]) return { ok: false, erro: 'Já construída.' };
    garantirFazendaLayout(e);
    if (pos) {
      if (!cabeFazenda(e, id, pos[0], pos[1])) return { ok: false, erro: 'Não cabe aí.' };
    } else if (!lugarLivreFazenda(e, id) && !cabeComCompactacaoFazenda(e, id)) {
      return { ok: false, erro: 'Sem espaço na fazenda. Amplie o terreno.' };
    }
    if (e.fichas < f.custo) return { ok: false, erro: 'Coins insuficientes.' };
    e.fichas -= f.custo; e.fabricas[id] = { fila: [] };
    if (pos) e.fazendaLayout[id] = [[pos[0], pos[1]]];
    garantirFazendaLayout(e);
    return { ok: true };
  },
  expandirFila(e, id) {
    if (!e.fabricas?.[id] || id === 'moinho') return { ok: false, erro: 'Fábrica indisponível.' };
    const c = custoFila(e, id), mat = materiaisFila(e, id);
    if (c == null) return { ok: false, erro: 'Fila já está no máximo.' };
    if (!temMateriais(e, mat)) return { ok: false, erro: 'Faltam materiais de construção.' };
    if (e.fichas < c) return { ok: false, erro: 'Coins insuficientes.' };
    e.fichas -= c;
    gastarMateriais(e, mat);
    e.filas ??= {};
    e.filas[id] = (e.filas[id] || 0) + 1;
    return { ok: true, fila: filaDe(e, id) };
  },
  produzir(e, receita, agora) {
    const r = RECEITAS[receita];
    if (!r) return { ok: false, erro: 'Receita desconhecida.' };
    const f = e.fabricas[r.fabrica];
    if (!f) return { ok: false, erro: `Construa ${FABRICAS[r.fabrica].nome.toLowerCase()} primeiro.` };
    if (f.fila.length >= filaDe(e, r.fabrica)) return { ok: false, erro: 'Todos os espaços estão ocupados. Recolha o que ficou pronto.' };
    if (!temTudo(e, r.pede)) return { ok: false, erro: 'Faltam ingredientes.' };
    for (const [k, q] of Object.entries(r.pede)) tirar(e, k, q);
    // Produção paralela: cada espaço da fábrica começa a produzir na hora!
    f.fila.push({ receita, fim: agora + tempoReceita(e, receita) });
    return { ok: true };
  },
  // Tira da fábrica tudo o que ficou pronto (o que não couber fica esperando lá). Acumula Maestria!
  recolherFabrica(e, id, agora) {
    const f = e.fabricas[id];
    if (!f) return { ok: false, erro: 'Fábrica não construída.' };
    let n = 0, receitasRec = 0, cheia = false, extras = 0;
    const mestre3 = nivelMaestria(e, id) >= 3;
    const restantes = [];
    for (const p of f.fila) {
      if (p.fim > agora) { restantes.push(p); continue; }
      const espaco = livreDespensa(e);
      let faz = fazDe(e, p.receita);
      if (espaco < faz) { cheia = true; restantes.push(p); continue; }
      // ★★★ de Maestria: 15% de chance de sair em dobro (se couber)
      if (mestre3 && espaco >= faz * 2 && sorteador(Math.floor(p.fim / 1000) ^ Math.imul(n + 3, 2654435761))() < 0.15) {
        extras += faz;
        faz *= 2;
      }
      guardar(e, p.receita, faz);
      e.maestria ??= {};
      e.maestria[id] = (e.maestria[id] || 0) + RECEITAS[p.receita].tempo;
      n += faz; receitasRec++;
    }
    f.fila = restantes;
    if (!n) return { ok: false, erro: cheia ? 'Despensa cheia.' : 'Nada pronto ainda.' };
    const drop = tentarDropMaterial(e, agora, 0.28, false, 'fabrica');
    contarStat(e, 'fabricas', receitasRec);
    return { ok: true, recolhidos: n, receitas: receitasRec, extras, cheia, drop };
  },
  venderItem(e, item, n) {
    const tem = Math.floor(quanto(e, item));
    const q = Math.min(tem, n ?? tem);
    if (!ehItem(item) || q < 1) return { ok: false, erro: 'Nada pra vender.' };
    tirar(e, item, q);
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
    const drop = tentarDropMaterial(e, agora, 0.25, true);
    return { ok: true, valor: p.paga, drop };
  },
  dispensar(e, i, agora) {
    if (!e.balcao[i]?.itens) return { ok: false, erro: 'Não tem ninguém aí.' };
    e.balcao[i] = { volta: agora + BALCAO.espera };
    return { ok: true };
  },
  // ---- Ações das Cargas Cooperativas ----
  encherCaixa(e, i, agora) {
    garantirCarga(e, agora);
    const c = e.carga?.caixas?.[i];
    if (!c) return { ok: false, erro: 'Essa caixa não existe.' };
    if (c.cheia) return { ok: false, erro: 'Essa caixa já está cheia.' };
    if (quanto(e, c.item) < c.qtd - 1e-9) return { ok: false, erro: `Falta ${nomeDe(c.item)}.` };
    tirar(e, c.item, c.qtd);
    c.cheia = true;
    c.ajuda = false;
    ganhar(e, c.paga);
    return { ok: true, valor: c.paga, completa: cargaCompleta(e.carga) };
  },
  pedirAjudaCaixa(e, i, agora) {
    garantirCarga(e, agora);
    const c = e.carga?.caixas?.[i];
    if (!c) return { ok: false, erro: 'Essa caixa não existe.' };
    if (c.cheia) return { ok: false, erro: 'Essa caixa já está cheia.' };
    if (c.ajuda) return { ok: false, erro: 'Já pediu ajuda nessa caixa.' };
    const abertas = e.carga.caixas.filter(x => x.ajuda && !x.cheia).length;
    if (abertas >= CARGA.maxAjudas) return { ok: false, erro: `Limite de ${CARGA.maxAjudas} pedidos de ajuda por carga.` };
    c.ajuda = true;
    return { ok: true };
  },
  // Amigo enche a caixa `!` de outro jogador: roda na conta do ajudante pra validar/tirar estoque e pagar.
  ajudarCaixa(e, caixa, agora) {
    if (!caixa || caixa.cheia || !caixa.ajuda) return { ok: false, erro: 'Essa caixa não precisa mais de ajuda.' };
    virarDia(e, agora);
    if ((e.caixasHoje || 0) >= CARGA.ajudasDia) return { ok: false, erro: `Você já encheu ${CARGA.ajudasDia} caixas de amigos hoje. Amanhã tem mais.` };
    if (quanto(e, caixa.item) < caixa.qtd - 1e-9) return { ok: false, erro: `Você não tem ${caixa.qtd}× ${nomeDe(caixa.item)}.` };
    tirar(e, caixa.item, caixa.qtd);
    e.caixasHoje = (e.caixasHoje || 0) + 1;
    const valor = Math.max(10, Math.round(caixa.qtd * valorDe(caixa.item) * CARGA.premioAjuda * multiplicadorGeral(e)));
    ganhar(e, valor);
    const vales = darVales(e, 2, agora);
    const drop = tentarDropMaterial(e, agora, 0.30, true);
    contarStat(e, 'ajudas', 1);
    return { ok: true, valor, vales, drop };
  },
  despacharCarga(e, agora) {
    garantirCarga(e, agora);
    if (!cargaCompleta(e.carga)) return { ok: false, erro: 'Encha todas as caixas antes de despachar.' };
    const bonus = e.carga.bonus;
    ganhar(e, bonus);
    const mats = [];
    const qtdMat = e.carga.caixas.length >= 5 ? 2 : 1;
    for (let k = 0; k < qtdMat; k++) {
      const m = sortearMaterial(e, Math.floor(agora / 1000) ^ Math.imul(e.carga.n + k + 7, 2246822519));
      guardar(e, m, 1);
      mats.push(m);
    }
    e.carga = { volta: agora + CARGA.espera, proxima: e.carga.proxima };
    contarStat(e, 'cargas', 1);
    return { ok: true, bonus, materiais: mats };
  },
  trocarCarga(e, agora) {
    garantirCarga(e, agora);
    if (!e.carga?.caixas) return { ok: false, erro: 'Nenhuma carga ativa.' };
    e.carga = { volta: agora + CARGA.troca, proxima: e.carga.proxima };
    return { ok: true };
  },
  // ---- Correio: abrir pacote de Vales-Agradecimento ----
  abrirPacote(e, tipo, agora) {
    const p = PACOTES_VALES[tipo];
    if (!p) return { ok: false, erro: 'Pacote desconhecido.' };
    if ((e.vales || 0) < p.custo) return { ok: false, erro: 'Vales-agradecimento insuficientes.' };
    e.vales -= p.custo;
    const valor = Math.max(p.minCoins, Math.floor(taxaHora(e, agora) * p.horasCoins));
    ganhar(e, valor);
    const mats = [];
    for (let k = 0; k < p.materiais; k++) {
      // Primeiro material do pacote prioriza o que o jogador menos tem (evita travar na 3ª estrela!)
      const m = k === 0 ? materialMaisEscasso(e) : sortearMaterial(e, Math.floor(agora / 1000) ^ Math.imul(e.vales + k + 13, 1597334677));
      guardar(e, m, 1);
      mats.push(m);
    }
    if (p.turboMin > 0) e.turboAte = Math.max(agora, e.turboAte || 0) + p.turboMin * MIN;
    return { ok: true, valor, materiais: mats, turboMin: p.turboMin };
  },
  // ---- Pomar (Árvores Frutíferas) ----
  plantarArvore(e, tipo, agora, pos = null) {
    const a = ARVORES[tipo];
    if (!a) return { ok: false, erro: 'Árvore desconhecida.' };
    if (!e.culturas[a.cultura]) return { ok: false, erro: `Libere ${CULTURAS[a.cultura].nome} primeiro.` };
    e.arvores ??= [];
    if (e.arvores.length >= POMAR_MAX) return { ok: false, erro: `Pomar cheio (máx. ${POMAR_MAX} árvores).` };
    const primeiro = e.arvores.length === 0;
    if (primeiro) {
      garantirFazendaLayout(e);
      if (pos) {
        if (!cabeFazenda(e, 'pomar', pos[0], pos[1])) return { ok: false, erro: 'Não cabe aí.' };
      } else if (!lugarLivreFazenda(e, 'pomar') && !cabeComCompactacaoFazenda(e, 'pomar')) {
        return { ok: false, erro: 'Sem espaço na fazenda. Amplie o terreno.' };
      }
    }
    if (e.fichas < a.custo) return { ok: false, erro: 'Coins insuficientes.' };
    e.fichas -= a.custo;
    e.arvores.push({ tipo, colheitas: a.colheitas, murcha: false, revivida: false, ajuda: false, pronto: agora + a.tempo });
    if (primeiro) {
      if (pos) e.fazendaLayout.pomar = [[pos[0], pos[1]]];
      garantirFazendaLayout(e);
    }
    return { ok: true };
  },
  colherArvore(e, i, agora) {
    const ar = e.arvores?.[i];
    if (!ar) return { ok: false, erro: 'Árvore não encontrada.' };
    if (ar.murcha) return { ok: false, erro: 'Árvore murcha. Peça ajuda de um amigo ou corte.' };
    if (ar.pronto > agora) return { ok: false, erro: 'Ainda crescendo.' };
    const cfg = ARVORES[ar.tipo];
    const { sobra, saiu } = guardarColheita(e, cfg.cultura, cfg.rende);
    let venda = sobra ? venderPorcoes(e, cfg.cultura, sobra) : 0;
    for (const [k, q] of Object.entries(saiu)) venda += venderPorcoes(e, k, q);
    ar.colheitas--;
    if (ar.colheitas <= 0) {
      ar.murcha = true;
      ar.pronto = null;
    } else {
      ar.pronto = agora + cfg.tempo;
    }
    const drop = tentarDropMaterial(e, agora, 0.30, false, 'arvore');
    contarStat(e, 'colheitas', 1);
    return { ok: true, porcoes: cfg.rende - sobra, venda, murcha: ar.murcha, drop };
  },
  pedirAjudaArvore(e, i) {
    const ar = e.arvores?.[i];
    if (!ar || !ar.murcha) return { ok: false, erro: 'Essa árvore não está murcha.' };
    if (ar.revivida) return { ok: false, erro: 'Já foi revivida uma vez. Pode cortar e plantar outra.' };
    if (ar.ajuda) return { ok: false, erro: 'Já pediu ajuda nessa árvore.' };
    ar.ajuda = true;
    return { ok: true };
  },
  cortarArvore(e, i) {
    if (!e.arvores?.[i]) return { ok: false, erro: 'Árvore não encontrada.' };
    e.arvores.splice(i, 1);
    garantirFazendaLayout(e);
    return { ok: true };
  },
  // ---- Trocas Diretas 1:1 ----
  proporTroca(e, daItem, daQtd, querItem, querQtd) {
    e.trocas ??= [];
    if (e.trocas.length >= TROCAS_MAX) return { ok: false, erro: `Limite de ${TROCAS_MAX} trocas abertas.` };
    if (!ehNegociavel(daItem) || !ehNegociavel(querItem) || daItem === querItem) return { ok: false, erro: 'Escolha dois itens diferentes.' };
    if (!Number.isInteger(daQtd) || daQtd < 1 || daQtd > 20 || !Number.isInteger(querQtd) || querQtd < 1 || querQtd > 20) {
      return { ok: false, erro: 'Quantidade deve ser entre 1 e 20.' };
    }
    if (quanto(e, daItem) < daQtd - 1e-9) return { ok: false, erro: `Você não tem ${daQtd}× ${nomeDe(daItem)}.` };
    tirar(e, daItem, daQtd);
    const id = ++e.trocasN;
    e.trocas.push({ id, da: { item: daItem, qtd: daQtd }, quer: { item: querItem, qtd: querQtd } });
    return { ok: true, id };
  },
  cancelarTroca(e, id) {
    const idx = (e.trocas || []).findIndex(t => t.id === id);
    if (idx < 0) return { ok: false, erro: 'Troca não encontrada.' };
    const t = e.trocas[idx];
    if (!ehMaterial(t.da.item)) {
      const livre = ehCultura(t.da.item) ? capacidadeCeleiro(e) - totalEstoque(e) : capacidadeDespensa(e) - totalDespensa(e);
      if (livre < t.da.qtd) return { ok: false, erro: 'Sem espaço pra devolver os itens.' };
    }
    guardar(e, t.da.item, t.da.qtd);
    e.trocas.splice(idx, 1);
    return { ok: true };
  },
  aceitarTroca(e, oferta) {
    if (!oferta?.da || !oferta?.quer) return { ok: false, erro: 'Troca indisponível.' };
    if (quanto(e, oferta.quer.item) < oferta.quer.qtd - 1e-9) return { ok: false, erro: `Você precisa de ${oferta.quer.qtd}× ${nomeDe(oferta.quer.item)}.` };
    if (!ehMaterial(oferta.da.item)) {
      const livre = ehCultura(oferta.da.item) ? capacidadeCeleiro(e) - totalEstoque(e) : capacidadeDespensa(e) - totalDespensa(e);
      if (livre < oferta.da.qtd) return { ok: false, erro: ehCultura(oferta.da.item) ? 'Seu celeiro não tem espaço.' : 'Sua despensa não tem espaço.' };
    }
    tirar(e, oferta.quer.item, oferta.quer.qtd);
    guardar(e, oferta.da.item, oferta.da.qtd);
    contarStat(e, 'trocas', 1);
    return { ok: true };
  },
  // ---- Baú Misterioso & Conquistas ----
  abrirBau(e, chaveAmigo, agora) {
    virarDia(e, agora);
    if (!chaveAmigo || typeof chaveAmigo !== 'string') return { ok: false, erro: 'Amigo inválido.' };
    e.bausHoje ??= {};
    if (e.bausHoje[chaveAmigo]) return { ok: false, erro: 'Você já abriu o baú desta fazenda hoje.' };
    if (Object.keys(e.bausHoje).length >= BAU_DIA) return { ok: false, erro: `Você já abriu ${BAU_DIA} baús hoje. Amanhã tem mais!` };
    e.bausHoje[chaveAmigo] = true;
    contarStat(e, 'baus', 1);
    const r = Math.random();
    if (r < 0.40) {
      const mat = sortearMaterial(e, Math.floor(agora / 1000) ^ Math.floor(Math.random() * 1e9));
      e.materiais ??= { tabua: 0, prego: 0, corda: 0 };
      e.materiais[mat] = (e.materiais[mat] || 0) + 1;
      return { ok: true, premio: { tipo: 'material', item: mat } };
    }
    if (r < 0.65) {
      e.vales = (e.vales || 0) + 2;
      return { ok: true, premio: { tipo: 'vales', vales: 2 } };
    }
    if (r < 0.85) {
      e.turboAte = Math.max(agora, e.turboAte || 0) + 15 * MIN;
      return { ok: true, premio: { tipo: 'turbo', turboMin: 15 } };
    }
    const valor = Math.max(150, Math.round(taxaHora(e, agora) * 0.4));
    ganhar(e, valor);
    return { ok: true, premio: { tipo: 'coins', valor } };
  },
  resgatarConquista(e, id) {
    const c = CONQUISTAS.find(x => x.id === id);
    if (!c) return { ok: false, erro: 'Conquista desconhecida.' };
    e.conquistas ??= {};
    if (e.conquistas[id]) return { ok: false, erro: 'Conquista já resgatada.' };
    if (c.prog(e) < c.meta) return { ok: false, erro: 'Meta ainda não alcançada.' };
    e.conquistas[id] = true;
    ganhar(e, c.coins);
    e.vales = (e.vales || 0) + c.vales;
    return { ok: true, id, nome: c.nome, coins: c.coins, vales: c.vales };
  },
  // ---- Mestres de Fábrica (Especialistas) & Trava do Bar ----
  contratarEspecialista(e, fabricaId, agora) {
    const esp = ESPECIALISTAS[fabricaId];
    if (!esp || !e.fabricas?.[fabricaId]) return { ok: false, erro: 'Construa essa fábrica primeiro.' };
    e.especialistas ??= {};
    if (e.especialistas[fabricaId]) return { ok: false, erro: `${esp.nome} já trabalha aqui.` };
    if (nivelMaestria(e, fabricaId) < 1) return { ok: false, erro: 'Alcance Maestria ★ (4h) nessa fábrica primeiro.' };
    if (e.fichas < esp.custo) return { ok: false, erro: 'Coins insuficientes.' };
    if ((e.vales || 0) < esp.vales) return { ok: false, erro: `Faltam Vales-Agradecimento (precisa de ${esp.vales} — ajude amigos no Jornal!).` };
    e.fichas -= esp.custo;
    e.vales -= esp.vales;
    const primeira = Object.entries(RECEITAS).find(([, r]) => r.fabrica === fabricaId)?.[0];
    e.especialistas[fabricaId] = { pausado: false, receitas: primeira ? [primeira] : [], meta: 10 };
    if (agora != null) operarEspecialistas(e, agora);
    return { ok: true, fabrica: fabricaId, nome: esp.nome };
  },
  configurarEspecialista(e, fabricaId, cfg, agora) {
    const atual = e.especialistas?.[fabricaId];
    if (!atual) return { ok: false, erro: 'Contrate o especialista dessa fábrica primeiro.' };
    if (typeof cfg?.pausado === 'boolean') atual.pausado = cfg.pausado;
    if (Array.isArray(cfg?.receitas)) {
      const validas = [...new Set(cfg.receitas.filter(r => RECEITAS[r]?.fabrica === fabricaId))].slice(0, 4);
      atual.receitas = validas;
    }
    if (cfg?.meta != null && METAS_ESTOQUE.includes(Number(cfg.meta))) {
      atual.meta = Number(cfg.meta);
    }
    if (agora != null && !atual.pausado) operarEspecialistas(e, agora);
    return { ok: true, config: { ...atual } };
  },
  travarBar(e, item) {
    if (!COZINHA[item]) return { ok: false, erro: 'Esse item não é servido na cozinha do Bar.' };
    e.barTravados ??= {};
    if (e.barTravados[item]) delete e.barTravados[item];
    else e.barTravados[item] = true;
    return { ok: true, item, travado: Boolean(e.barTravados[item]) };
  },
  // ---- Decoração da Fazenda (peças móveis na grade) ----
  decoracaoFazenda(e, id) {
    const d = DECOR_FAZENDA[id];
    if (!d) return { ok: false, erro: 'Decoração desconhecida.' };
    e.fazendaDecor ??= {};
  e.fazendaTema ??= 'primavera';
  e.fazendaTemas ??= { primavera: true };
  e.fazendaTemas.primavera = true;
    if (e.fazendaDecor[id]) return { ok: false, erro: 'Já comprada.' };
    if (e.fichas < d.custo) return { ok: false, erro: 'Coins insuficientes.' };
    const peca = `decor_${id}`;
    garantirFazendaLayout(e);
    if (!lugarLivreFazenda(e, peca) && !cabeComCompactacaoFazenda(e, peca)) {
      return { ok: false, erro: 'Sem espaço na fazenda. Amplie o terreno ou rearrume em Editar fazenda.' };
    }
    e.fichas -= d.custo;
    e.fazendaDecor[id] = true;
    garantirFazendaLayout(e);
    return { ok: true };
  },
  temaFazenda(e, id) {
    const t = TEMAS_FAZENDA[id];
    if (!t) return { ok: false, erro: 'Estação desconhecida.' };
    e.fazendaTemas ??= { primavera: true };
    e.fazendaTemas.primavera = true;
    if (e.fazendaTemas[id]) {
      e.fazendaTema = id;
      return { ok: true, id, comprou: false };
    }
    if (e.fichas < t.custo) return { ok: false, erro: 'Coins insuficientes.' };
    e.fichas -= t.custo;
    e.fazendaTemas[id] = true;
    e.fazendaTema = id;
    return { ok: true, id, comprou: true };
  },
  // ---- Barraquinha ----
  porNaBarraca(e, vaga, item, qtd, preco) {
    garantirBarracaVagas(e);
    if (!(vaga >= 0 && vaga < e.barraca.length) || e.barraca[vaga]) return { ok: false, erro: 'Essa vaga está ocupada.' };
    if (!ehNegociavel(item) || !Number.isInteger(qtd) || qtd < 1 || qtd > BARRACA.maxQtd) return { ok: false, erro: 'Escolha o que vender.' };
    const [min, max] = faixaPreco(item, qtd);
    if (!Number.isInteger(preco) || preco < min || preco > max) return { ok: false, erro: `O preço vai de ${min} a ${max}.` };
    if (quanto(e, item) < qtd - 1e-9) return { ok: false, erro: 'Você não tem isso tudo.' };
    tirar(e, item, qtd);
    e.barraca[vaga] = { item, qtd, preco };
    return { ok: true };
  },
  destacarBarraca(e, vaga, agora) {
    const o = e.barraca?.[vaga];
    if (!o) return { ok: false, erro: 'Escolha uma vaga com item à venda.' };
    if (e.barracaDestaque?.em && agora - e.barracaDestaque.em < BARRACA.destaqueCooldown) {
      return { ok: false, erro: 'Aguarde 5 min entre destaques no Jornal.' };
    }
    e.barracaDestaque = { vaga, em: agora };
    return { ok: true, oferta: o };
  },
  tirarDaBarraca(e, vaga) {
    const o = e.barraca[vaga];
    if (!o) return { ok: false, erro: 'Vaga vazia.' };
    if (!ehMaterial(o.item)) {
      const livre = ehCultura(o.item) ? capacidadeCeleiro(e) - totalEstoque(e) : capacidadeDespensa(e) - totalDespensa(e);
      if (livre < o.qtd) return { ok: false, erro: 'Não cabe de volta.' };
    }
    guardar(e, o.item, o.qtd);
    e.barraca[vaga] = null;
    if (e.barracaDestaque?.vaga === vaga) e.barracaDestaque = null;
    return { ok: true };
  },
  comprarDaBarraca(e, oferta) {
    if (e.fichas < oferta.preco) return { ok: false, erro: 'Coins insuficientes.' };
    if (!ehMaterial(oferta.item)) {
      const livre = ehCultura(oferta.item) ? capacidadeCeleiro(e) - totalEstoque(e) : capacidadeDespensa(e) - totalDespensa(e);
      if (livre < oferta.qtd) return { ok: false, erro: ehCultura(oferta.item) ? 'Seu celeiro não tem espaço.' : 'Sua despensa não tem espaço.' };
    }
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
  if (e.barracaDestaque?.vaga === vaga) e.barracaDestaque = null;
  ganhar(e, o.preco);
  return o;
}
// No dono da carga, marca a caixa como cheia pelo amigo.
export function concluirAjudaCaixaDono(e, i, nomeAmigo) {
  const c = e.carga?.caixas?.[i];
  if (!c || c.cheia || !c.ajuda) return null;
  c.cheia = true;
  c.ajuda = false;
  c.ajudouPor = nomeAmigo;
  return c;
}
// No dono do pomar, revive a árvore murcha pra +1 colheita cheia; no ajudante, dá coins + 1 Vale.
export function reviverArvoreDono(e, i, agora) {
  const ar = e.arvores?.[i];
  if (!ar || !ar.murcha || !ar.ajuda || ar.revivida) return null;
  ar.murcha = false;
  ar.ajuda = false;
  ar.revivida = true;
  ar.colheitas = 1;
  ar.pronto = agora + ARVORES[ar.tipo].tempo;
  return ar;
}
export function recompensarReviverArvore(e, agora) {
  const valor = Math.max(25, Math.floor(taxaHora(e, agora) / 3));
  ganhar(e, valor);
  const vales = darVales(e, 1, agora);
  const drop = tentarDropMaterial(e, agora, 0.25, true);
  contarStat(e, 'ajudas', 1);
  return { valor, vales, drop };
}
// No dono da troca 1:1, remove a oferta e entrega o item que ele pediu (se não couber, ainda cabe material ou guarda o máximo).
export function concluirTrocaDono(e, id) {
  const idx = (e.trocas || []).findIndex(t => t.id === id);
  if (idx < 0) return null;
  const t = e.trocas[idx];
  e.trocas.splice(idx, 1);
  // Se o dono estiver com celeiro/despensa cheia, ainda recebe (extrapolando brevemente pra não perder item na troca)
  if (ehMaterial(t.quer.item)) {
    e.materiais ??= { tabua: 0, prego: 0, corda: 0 };
    e.materiais[t.quer.item] = (e.materiais[t.quer.item] || 0) + t.quer.qtd;
  } else if (ehCultura(t.quer.item)) {
    e.estoque[t.quer.item] = (e.estoque[t.quer.item] || 0) + t.quer.qtd;
  } else {
    e.despensa[t.quer.item] = (e.despensa[t.quer.item] || 0) + t.quer.qtd;
  }
  contarStat(e, 'trocas', 1);
  return t;
}
