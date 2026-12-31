// Regras do cassino e da roça (atividade idle). Sem tela e sem relógio próprio: tudo
// recebe "agora" em ms. O servidor (cassino.js) é quem conta as fichas de verdade; o
// app usa as mesmas contas só pra mostrar o cofre enchendo e as plantas crescendo.
// e.fichas é o saldo da carteira, posto pelo servidor antes de cada ação.
import * as CK from './cassino-clicker.js';
export { CK };
// Chave do clicker (temporada 2): desligada, o cassino volta a ser o de antes (máquinas compradas
// com coins rendendo coins). Os testes antigos rodam assim; os saves com clicker continuam com ele.
let clickerLigado = true;
export function usarClicker(ligado) { clickerLigado = Boolean(ligado); }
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
  uva:     { nome: 'Uva',     tempo: 4 * HORA, porcoes: 48, preco: 8,  produto: 'Vinho da casa',       icone: 'bar_vinho_casa',     desbloqueio: 15000,  folha: [5, 1] },
  abacaxi: { nome: 'Abacaxi', tempo: 8 * HORA, porcoes: 96, preco: 10, produto: 'Drink de abacaxi',    icone: 'drink_pinacolada',   desbloqueio: 35000,  folha: [4, 0] },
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
  canteiros: { nome: 'Mais canteiros',    valores: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20], custo: [315, 390, 490, 610, 765, 955, 1200, 1500, 1850, 2350, 2900, 3650, 4550, 5700, 7100], unidade: 'canteiros' }, // 6.0: começa com 5 (1 fileira cheia)
  // 6.0: o fazendeiro começa desbloqueável cedo (350 coins) pra dar agência manual no início.
  fazendeiro: { nome: 'Fazendeiro',       valores: [0, 6, 8, 10, 12],          custo: [350, 800, 4000, 15000],      unidade: 'h' },
  adubo:     { nome: 'Adubo',             valores: [0, 5, 10, 15, 20],         custo: [1500, 5000, 12000, 30000],   unidade: '% mais rápido' },
  celeiro:   { nome: 'Celeiro',           valores: [60, 100, 150, 200, 300, 400, 550, 750, 1000, 1250, 1500], custo: [300, 500, 800, 1200, 1700, 2400, 3300, 4500, 6000, 8000], unidade: 'porções' },
  // 5.2/6.0: nível 2 (Cozinha caprichada) sobe os pratos da cozinha de 1,4× pra 2,2× o valor do item (equilibrado com Balcão/Cargas)
  bar:       { nome: 'Abrir o bar',       valores: [0, 1, 2],                  custo: [1500, 20000],                unidade: '' },
  // temporada 2: o bar só vende o que está no cardápio; mais vagas pra variar (cada item diferente
  // vendendo também dá +5% na produção das máquinas do cassino)
  cardapio:  { nome: 'Cardápio maior',    valores: [3, 5, 8, 12, 16, 20],       custo: [2500, 7000, 16000, 35000, 70000],  unidade: 'itens no cardápio' },
  // 5.2: a despensa guarda o que vem dos bichos e das fábricas (o celeiro segue só pra colheita).
  // 5.2: fila maior só no moinho (com o Tratador, a ração vira o gargalo dos bichos)
  moinho:    { nome: 'Moinho maior',      valores: [3, 6, 10, 15],             custo: [1200, 4000, 10000],          unidade: 'receitas na fila' },
  // 5.2: dá ração e recolhe ovo e leite sozinho, nas mesmas horas do fazendeiro (não faz ração)
  tratador:  { nome: 'Tratador',          valores: [0, 1],                     custo: [6000],                       unidade: '' },
  // 6.0: recolhe produtos prontos de todas as fábricas e dá +1 espaço automático pros Mestres de Fábrica
  coletor:   { nome: 'Supervisor',         valores: [0, 1],                    custo: [10000],                      unidade: '' },
  // 6.2.4: vende sozinho o que passar do limite que o dono puser em cada item da despensa (fora por enquanto, ver LIGADO)
  despenseiro: { nome: 'Despenseiro',     valores: [0, 1],                     custo: [8000],                       unidade: '' },
  despensa:  { nome: 'Despensa',          valores: [60, 100, 150, 220, 310, 420, 550, 720, 920, 1200], custo: [400, 900, 1800, 3500, 6000, 10000, 15000, 22000, 32000], unidade: 'itens' },
  // 6.0: terreno da fazenda cresce pra direita e pra baixo (como o salão), abrindo espaço pras novas fábricas, cercados e decoração
  terreno:   { nome: 'Ampliar terreno',   valores: [0, 1, 2, 3, 4],            custo: [4000, 14000, 28000, 50000],  unidade: '' },
  // 6.0: mais vagas pra anunciar itens na barraquinha (de 4 até 8)
  barraca:   { nome: 'Vagas na barraquinha', valores: [4, 5, 6, 7, 8],         custo: [800, 1800, 3500, 6500],      unidade: 'vagas' },
  // 6.0: conjunto extra móvel de 10 canteiros (2×5) na fazenda (total até 30 canteiros)
  horta:     { nome: 'Conjunto extra de canteiros', valores: [0, 1],           custo: [8500],                  unidade: 'conjunto' },
};
export const HORTA_CANTEIROS = 10;

// ---- Marcos de progressão da fazenda (5 estágios calibrados para ~21 dias na temporada de 30 dias) ----
// O ritmo vem dos selos, que são iguais pra quem joga 8 h ou 15 min: cada dia que a pessoa aparece vale 2 e a
// missão do dia vale mais 1. Só com quantidade (cargas, produções) quem jogava muito fechava em 5 dias e quem
// jogava pouco não chegava no Marco 5; só com dias, a lista ficava pronta e sobrava esperar (reclamação do neves).
// Quem faz a missão todo dia junta os 24 selos do Marco 5 no dia 8; quem só aparece, no dia 12, como antes.
// Derivado do estado real (infra + ações reais) + e.marcoMax (nunca regride um Marco já atingido na temporada).
export const SELOS = { dia: 2, missao: 1 };
export const selosDe = e => (e.clicker?.stats?.dias || 0) * SELOS.dia + (e.stats?.missoes || 0) * SELOS.missao;
const reqSelos = n => ({ texto: `Juntar ${n} selos: cada dia que você aparece vale ${SELOS.dia} e a missão do dia vale mais ${SELOS.missao}`, dica: `Cada dia vale ${SELOS.dia}, a missão do dia mais ${SELOS.missao}`,
  prog: e => [Math.min(n, selosDe(e)), n], rotulo: e => `${n} selos (${Math.min(n, selosDe(e))}/${n})`, ok: e => selosDe(e) >= n });
// A Vila entra no caminho: quem está na frente ajuda a turma em vez de fechar a fazenda antes de a 1ª obra ficar
// pronta. Ninguém fica preso, porque toda obra tem um dia em que sai sozinha (COOPERATIVA_ESTAGIOS, prazo).
const reqObra = (n, nome) => ({ texto: `Vila com ${nome} (obra ${n})`, atalho: 'vila', prog: e => [Math.min(n, e.vilaNivel || 0), n],
  rotulo: e => `Vila: ${nome} (${Math.min(n, e.vilaNivel || 0)}/${n})`, ok: e => (e.vilaNivel || 0) >= n });
const qtdMaestrias = (e, niv) => Object.keys(FABRICAS).filter(f => nivelMaestria(e, f) >= niv).length;
export const MARCOS_FAZENDA = [
  {
    nivel: 1, nome: 'Roça Inicial',
    libera: 'Trigo, Milho, Cana, Galinha e Moinho',
    reqs: [],
  },
  {
    nivel: 2, nome: 'Sítio',
    libera: 'Obra da Vila, Fazendeiro, Morango, Abelha e Padaria',
    reqs: [
      { texto: 'Fazer 35 colheitas', prog: e => [Math.min(35, e.stats?.colheitas || 0), 35], rotulo: e => `35 colheitas (${Math.min(35, e.stats?.colheitas || 0)}/35)`, ok: e => (e.stats?.colheitas || 0) >= 35 },
      { texto: 'Construir o Moinho', atalho: 'loja:construcoes', ok: e => Boolean(e.fabricas?.moinho) },
      { texto: 'Ter 2 Galinhas', atalho: 'loja:bichos', prog: e => [Math.min(2, e.bichos?.galinha?.length || 0), 2], rotulo: e => `2 Galinhas (${Math.min(2, e.bichos?.galinha?.length || 0)}/2)`, ok: e => (e.bichos?.galinha?.length || 0) >= 2 },
      { texto: '10 produções nas fábricas', prog: e => [Math.min(10, e.stats?.fabricas || 0), 10], rotulo: e => `10 produções (${Math.min(10, e.stats?.fabricas || 0)}/10)`, ok: e => (e.stats?.fabricas || 0) >= 10 },
    ],
  },
  {
    nivel: 3, nome: 'Estância',
    libera: 'Laranja, Cafeteria & Sucos, Tratador, Pomar (Laranjeira) e Ministro Nv. 1 (Feitor)',
    reqs: [
      reqSelos(6),
      { texto: 'Construir a Padaria', atalho: 'loja:construcoes', ok: e => Boolean(e.fabricas?.padaria) },
      { texto: '60 produções nas fábricas', prog: e => [Math.min(60, e.stats?.fabricas || 0), 60], rotulo: e => `60 produções (${Math.min(60, e.stats?.fabricas || 0)}/60)`, ok: e => (e.stats?.fabricas || 0) >= 60 },
      { texto: 'Ter 10 canteiros', atalho: 'loja:melhorias', prog: e => [Math.min(10, e.canteiros?.length || 0), 10], rotulo: e => `10 canteiros (${Math.min(10, e.canteiros?.length || 0)}/10)`, ok: e => (e.canteiros?.length || 0) >= 10 },
      { texto: 'Despachar 3 Cargas', atalho: 'carga', prog: e => [Math.min(3, e.stats?.cargas || 0), 3], rotulo: e => `3 Cargas (${Math.min(3, e.stats?.cargas || 0)}/3)`, ok: e => (e.stats?.cargas || 0) >= 3 },
      { texto: 'Maestria ★ em 1 fábrica', prog: e => [Math.min(1, qtdMaestrias(e, 1)), 1], rotulo: e => `Maestria ★ (${Math.min(1, qtdMaestrias(e, 1))}/1)`, ok: e => qtdMaestrias(e, 1) >= 1 },
    ],
  },
  {
    nivel: 4, nome: 'Fazenda',
    libera: 'Café, Vaca, Laticínio, Confeitaria, Supervisor, Ministro Nv. 2 (Logística), Croissant e Cappuccino',
    reqs: [
      reqSelos(12),
      reqObra(1, 'Poço da Praça'),
      { texto: 'Construir a Cafeteria', atalho: 'loja:construcoes', ok: e => Boolean(e.fabricas?.cafeteria) },
      { texto: 'Plantar 2 árvores no Pomar', atalho: 'loja:pomar', prog: e => [Math.min(2, e.arvores?.length || 0), 2], rotulo: e => `2 árvores (${Math.min(2, e.arvores?.length || 0)}/2)`, ok: e => (e.arvores?.length || 0) >= 2 },
      { texto: 'Ampliar terreno (Nv. 1)', atalho: 'loja:melhorias', prog: e => [Math.min(1, e.niveis?.terreno || 0), 1], rotulo: e => `Terreno Nv.1 (${Math.min(1, e.niveis?.terreno || 0)}/1)`, ok: e => (e.niveis?.terreno || 0) >= 1 },
      { texto: 'Despachar 6 Cargas', atalho: 'carga', prog: e => [Math.min(6, e.stats?.cargas || 0), 6], rotulo: e => `6 Cargas (${Math.min(6, e.stats?.cargas || 0)}/6)`, ok: e => (e.stats?.cargas || 0) >= 6 },
      { texto: '200 produções nas fábricas', prog: e => [Math.min(200, e.stats?.fabricas || 0), 200], rotulo: e => `200 produções (${Math.min(200, e.stats?.fabricas || 0)}/200)`, ok: e => (e.stats?.fabricas || 0) >= 200 },
      { texto: 'Maestria ★★ em 1 fábrica', prog: e => [Math.min(1, qtdMaestrias(e, 2)), 1], rotulo: e => `Maestria ★★ (${Math.min(1, qtdMaestrias(e, 2))}/1)`, ok: e => qtdMaestrias(e, 2) >= 1 },
    ],
  },
  {
    nivel: 5, nome: 'Fazenda Fartus',
    libera: 'Uva, Abacaxi, Porco, Cozinha Rústica, Ministro Pleno (Nv. 3), Banquete Gourmet e receitas de topo',
    reqs: [
      reqSelos(24),
      reqObra(3, 'Armazém Comunitário'),
      { texto: 'Laticínio e Confeitaria', atalho: 'loja:construcoes', prog: e => [(e.fabricas?.laticinio ? 1 : 0) + (e.fabricas?.confeitaria ? 1 : 0), 2], rotulo: e => `Laticínio + Confeitaria (${(e.fabricas?.laticinio ? 1 : 0) + (e.fabricas?.confeitaria ? 1 : 0)}/2)`, ok: e => Boolean(e.fabricas?.laticinio && e.fabricas?.confeitaria) },
      { texto: 'Ter 4 Vacas', atalho: 'loja:bichos', prog: e => [Math.min(4, e.bichos?.vaca?.length || 0), 4], rotulo: e => `4 Vacas (${Math.min(4, e.bichos?.vaca?.length || 0)}/4)`, ok: e => (e.bichos?.vaca?.length || 0) >= 4 },
      { texto: 'Ter 16 canteiros', atalho: 'loja:melhorias', prog: e => [Math.min(16, e.canteiros?.length || 0), 16], rotulo: e => `16 canteiros (${Math.min(16, e.canteiros?.length || 0)}/16)`, ok: e => (e.canteiros?.length || 0) >= 16 },
      { texto: 'Ampliar terreno (Nv. 2)', atalho: 'loja:melhorias', prog: e => [Math.min(2, e.niveis?.terreno || 0), 2], rotulo: e => `Terreno Nv.2 (${Math.min(2, e.niveis?.terreno || 0)}/2)`, ok: e => (e.niveis?.terreno || 0) >= 2 },
      { texto: 'Despachar 10 Cargas', atalho: 'carga', prog: e => [Math.min(10, e.stats?.cargas || 0), 10], rotulo: e => `10 Cargas (${Math.min(10, e.stats?.cargas || 0)}/10)`, ok: e => (e.stats?.cargas || 0) >= 10 },
      { texto: 'Maestria ★★ em 2 fábricas', prog: e => [Math.min(2, qtdMaestrias(e, 2)), 2], rotulo: e => `Maestria ★★ (${Math.min(2, qtdMaestrias(e, 2))}/2)`, ok: e => qtdMaestrias(e, 2) >= 2 },
    ],
  },
];
export const MARCO_REQUERIDO = {
  cultura:  { morango: 2, laranja: 3, cafe: 4, uva: 5, abacaxi: 5 },
  bicho:    { abelha: 2, vaca: 4, porco: 5 },
  fabrica:  { padaria: 2, cafeteria: 3, laticinio: 4, confeitaria: 4, cozinha: 5 },
  melhoria: { fazendeiro: 2, tratador: 3, despenseiro: 3, coletor: 4, horta: 5 },
  receita:  { croissant: 4, cappuccino: 4, focaccia: 5, vinho_art: 5, vitamina: 5, geleia_uva: 5, torta_tropical: 5 },
};
export function marcoFazenda(e) {
  let atual = 1;
  for (let i = 1; i < MARCOS_FAZENDA.length; i++) {
    if (MARCOS_FAZENDA[i].reqs.every(r => r.ok(e))) atual = MARCOS_FAZENDA[i].nivel;
    else break;
  }
  const salvo = Math.min(MARCOS_FAZENDA.length, Math.max(1, Math.floor(e?.marcoMax || 1)));
  return Math.max(atual, salvo);
}
// Conta de antes das exigências de janeiro: vale o Marco que ela já tinha pelas regras da 6.0.
function marcoDa60(e) {
  const f = e.fabricas || {}, s = e.stats || {}, n = x => x?.length || 0;
  const passou = [
    (s.colheitas || 0) >= 15 && f.moinho && n(e.bichos?.galinha) >= 1,
    f.padaria && (s.fabricas || 0) >= 20 && n(e.canteiros) >= 8,
    f.cafeteria && (e.niveis?.terreno || 0) >= 1 && (s.cargas || 0) >= 4 && qtdMaestrias(e, 1) >= 1,
    f.laticinio && n(e.bichos?.vaca) >= 3 && n(e.canteiros) >= 14 && (s.cargas || 0) >= 10 && qtdMaestrias(e, 1) >= 2,
  ];
  const falta = passou.findIndex(ok => !ok);
  return falta < 0 ? 5 : falta + 1;
}
export function marcoNecessario(categoria, id) {
  return MARCO_REQUERIDO[categoria]?.[id] || 1;
}
export function erroMarco(e, categoria, id) {
  const req = marcoNecessario(categoria, id);
  if (marcoFazenda(e) >= req) return null;
  const m = MARCOS_FAZENDA[req - 1];
  return `Requer Marco ${m.nivel} (${m.nome}).`;
}

// Fama das mesas (5.1.6): apostar no jogo de verdade dá fama ao tipo de máquina daquele
// jogo, +5% por nível na renda dela. Conta o apostado (Colheita → caça-níquel, 21 contra a
// banca; na roleta só o que arrisca de verdade, ver apostaArriscada em server/jogos/roleta.js) ou, no poker, as mãos jogadas valendo coins (até 100 por dia). As
// apostas da call e o 21 entre amigos não contam. Zera a cada temporada.
export const FAMA = {
  caca:   { jogo: 'nos Paraguaios ou nos Portais',        metas: [10e3, 50e3, 150e3, 400e3, 1e6] },
  roleta: { jogo: 'na roleta',            metas: [10e3, 50e3, 150e3, 400e3, 1e6] },
  vinte:  { jogo: 'no 21 (banca)',       metas: [10e3, 50e3, 150e3, 400e3, 1e6] },
  poker:  { jogo: 'mãos de poker',        metas: [30, 100, 250, 500, 1000], maos: true, porDia: 100 },
  mesadados: { jogo: 'nos Dados',         metas: [10e3, 50e3, 150e3, 400e3, 1e6] },
  cavalos:   { jogo: 'nos Cavalos',       metas: [10e3, 50e3, 150e3, 400e3, 1e6] },
  bacara:    { jogo: 'no Bacará',         metas: [10e3, 50e3, 150e3, 400e3, 1e6] },
};
export const FAMA_BONUS = 0.05;
export const nivelFama = (e, id) => FAMA[id].metas.filter(m => (e.fama?.[id] || 0) >= m).length;
// Depois das 5 estrelas a fama não para: cada vez que o total daquele jogo dobra vale um nível de lenda,
// +3% de F$ na casa toda. Dobrar segura sozinho: quem aposta muito mais ganha só uns níveis a mais.
export const LENDA_BONUS = 0.03;
export function nivelLenda(e, id) {
  const topo = FAMA[id].metas.at(-1), feito = e.fama?.[id] || 0;
  return feito < topo * 2 ? 0 : Math.floor(Math.log2(feito / topo));
}
export const metaLenda = (e, id) => FAMA[id].metas.at(-1) * 2 ** (nivelLenda(e, id) + 1);
export const lendaTotal = e => Object.keys(FAMA).reduce((t, id) => t + nivelLenda(e, id), 0);
// Soma o que foi apostado (ou 1 mão). Devolve o nível novo quando subiu (6 em diante é lenda), senão 0.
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
  const nivel = () => nivelFama(e, id) + nivelLenda(e, id), antes = nivel();
  e.fama[id] = (e.fama[id] || 0) + quanto;
  const depois = nivel();
  return depois > antes ? depois : 0;
}

// Mesa cheia: com 3 contas ou mais apostando na mesma rodada, a fama de todas sobe mais rápido.
export const MESA_CHEIA = { pessoas: 3, mult: 1.5 };

// Missão do dia: a mesma pra turma toda, pra call jogar junta. Conta rodada, não valor (ficha de 5
// serve). O prêmio é em F$: uma hora do que o cassino fatura, na hora em que a missão termina, até 10%
// de tudo que ele já faturou. Sem o teto, no dia 1 ela sozinha valia 4× o resto do dia (27/12/2026).
// O poker fica de fora porque não dá pra jogar sozinho. Seis missões: o dia da semana vai mudando.
export const MISSOES = [
  { tipo: 'cavalos',   meta: 5,  texto: 'Aposte em 5 páreos nos Cavalos' },
  { tipo: 'vinte',     meta: 6,  texto: 'Jogue 6 mãos de 21 contra a banca' },
  { tipo: 'bacara',    meta: 6,  texto: 'Aposte em 6 mãos de Bacará' },
  { tipo: 'caca',      meta: 20, texto: 'Gire 20 vezes nos Paraguaios ou nos Portais' },
  { tipo: 'mesadados', meta: 6,  texto: 'Aposte em 6 rodadas de Dados' },
  { tipo: 'roleta',    meta: 6,  texto: 'Aposte em 6 giros da Roleta' },
];
export const MISSAO = { minutos: 60, teto: 0.1, piso: 300 };
export const missaoDoDia = dia => MISSOES[dia % MISSOES.length];
// Como está a missão de hoje pra essa conta (e pode ser null: conta sem cassino ainda).
export function verMissao(e, agora) {
  const dia = diaDe(agora), m = missaoDoDia(dia), minha = e?.missao?.dia === dia ? e.missao : null;
  return { ...m, feito: minha?.feito || 0, pronta: Boolean(minha && minha.feito >= m.meta), premio: minha?.premio || 0 };
}
// Uma rodada jogada. Devolve a missão se ela andou, senão null.
export function registrarMissao(e, tipo, agora) {
  const antes = verMissao(e, agora);
  if (antes.tipo !== tipo || antes.pronta) return null;
  e.missao = { dia: diaDe(agora), feito: antes.feito + 1, premio: 0 };
  if (e.missao.feito >= antes.meta) contarStat(e, 'missoes');
  if (e.missao.feito >= antes.meta && e.clicker) {
    const c = e.clicker, producao = CK.fpsBase(c, ctxClicker(e, agora)) * 60 * MISSAO.minutos;
    e.missao.premio = Math.max(MISSAO.piso, Math.floor(Math.min(producao, c.total * MISSAO.teto) * (1 + arvore(e, 'missao'))));
    CK.receber(e.clicker, e.missao.premio);
    CK.conferirConquistas(e.clicker);
  }
  return verMissao(e, agora);
}

// 5.2.7: o bar virou só uma loja (sem % nas máquinas). Cada produto sai por valor + BAR_EXTRA;
// o Barman faz o bar inteiro (colheita e pratos) vender BARMAN× mais caro.
export const BAR_EXTRA = 1, BARMAN = 1.25;
export const CELEIRO_RESERVA = 10; // porções guardadas pras fábricas quando já existe alguma fábrica construída
// Receitas artesanais que substituem a fruta crua no Bar (o bar para de consumir a fruta e serve o prato).
export const UPGRADE_BAR = {
  trigo:   ['pao', 'broa_milho', 'biscoito', 'croissant', 'pao_mel', 'focaccia'],
  milho:   ['broa_milho', 'pizza'],
  cana:    ['biscoito', 'creme', 'suco_morango', 'suco_laranja'],
  morango: ['suco_morango', 'iogurte', 'bolo_morango'],
  laranja: ['suco_laranja', 'cha_mel'],
  cafe:    ['cappuccino', 'bolo_cafe'],
  uva:     ['vinho_art', 'geleia_uva', 'tabua_frios'],
  abacaxi: ['vitamina', 'torta_tropical'],
};
export const reservaCeleiro = e => Object.keys(e.fabricas || {}).length > 0 ? CELEIRO_RESERVA + (e.niveis?.moinho || 0) * 5 : 0;

// Equipe contratável (corpo = boneco de cassino/gente/, feito por scripts/arte-gente.py). Só o cargo aparece;
// as chaves antigas (neves, ll…) ficam porque estão nos saves.
export const FUNCIONARIOS = {
  neves:   { cargo: 'Barman',    custo: 5000,  corpo: 'barman', efeito: `O bar vende a colheita ${Math.round((BARMAN - 1) * 100)}% mais cara` },
  ll:      { cargo: 'Crupiê',    custo: 15000, corpo: 'crupie', efeito: '+20% nas mesas de 21 e poker' },
  gg:      { cargo: 'Segurança', custo: 20000, corpo: 'seguranca', efeito: '+30% nos caça-níqueis e roletas' }, // 5.2: era +4 h de cofre (quase ninguém aproveitava)
  cast:    { cargo: 'Gerente',   custo: 50000, corpo: 'gerente', efeito: '+10% em tudo' },
};

// Árvore das estrelas: o que se aprende aqui fica pra sempre, passando por todo reset. Cada poder se
// aprende uma vez e o preço vem da camada dele: 1, 2 ou 3 estrelas, e 5 nas copas. `liga` são os
// vizinhos no mapa (vale pros dois lados): o caminho abre com UM vizinho aprendido, e os poderes com
// `raiz` saem direto do tronco. As copas são o fim de cada galho: pedem COPA_ESTRELAS gastas nele, só
// dá pra ter uma por galho e cada uma tira alguma coisa em troca do que dá. Mexeu nelas, confira com
// COPAS=1 node scripts/simular-temporada.mjs: nenhuma pode ser a pior pra todo tipo de jogador.
// `da` é o que o poder muda: arvore(e, chave) soma tudo que a pessoa aprendeu. Pra crescer a árvore basta
// pôr mais linhas aqui (x/y no mapa de MAPA_ARVORE) e o ícone em scripts/arte-arvore.py.
// Os ids não podem mudar depois de lançados: estão nos saves.
export const RAMOS = { cassino: 'Cassino', imperio: 'Império', fazenda: 'Fazenda' };
export const MAPA_ARVORE = { w: 1600, h: 1000, raiz: { x: 800, y: 830 } };
export const CUSTO_CAMADA = { 1: 1, 2: 2, 3: 3, copa: 5 };
export const COPA_ESTRELAS = 10;
const no = (ramo, camada, x, y, liga, nome, efeito, da, resto = {}) => ({ ramo, camada, x, y, liga, nome, efeito, da, copa: camada === 'copa', custo: CUSTO_CAMADA[camada], ...resto });
export const LEGADO = {
  // Cassino (galho da esquerda)
  alavanca:   no('cassino', 1, 590, 750, [], 'Mão pesada', '+10% de F$ em cada puxada da alavanca', { clique: 0.10 }, { raiz: true }),
  mesas:      no('cassino', 1, 480, 700, ['alavanca'], 'Casa cheia', 'As máquinas faturam +3% de F$', { fps: 0.03 }),
  boteco:     no('cassino', 1, 385, 780, ['mesas'], 'Freguês fiel', 'Os jogos do Boteco faturam +10%', { fps_terreo: 0.10 }),
  troco:      no('cassino', 1, 375, 625, ['mesas'], 'Troco certo', 'O câmbio paga +2% de coins', { cambio: 0.02 }),
  cofre:      no('cassino', 1, 490, 580, ['mesas'], 'Cofre reforçado', 'O cofre guarda +2 h', { cofre: 2 }),
  turno:      no('cassino', 1, 270, 740, ['boteco'], 'Turno da noite', 'Máquina sem gerente trabalha +1 h depois que você sai', { offline: 1 }),
  fiado:      no('cassino', 1, 250, 610, ['troco', 'turno'], 'Caderneta do fiado', 'Os clientes especiais pagam +15%', { eventos: 0.15 }),
  calo:       no('cassino', 2, 590, 640, ['alavanca', 'cofre'], 'Calo na mão', '+15% de F$ em cada puxada da alavanca', { clique: 0.15 }),
  socio:      no('cassino', 2, 400, 490, ['troco', 'cofre'], 'Sócio do banco', 'O câmbio paga +4% de coins', { cambio: 0.04 }),
  bairro:     no('cassino', 2, 145, 680, ['turno', 'fiado'], 'Salão da moda', 'Os jogos do 1º andar faturam +15%', { fps_a1: 0.15 }),
  baleia:     no('cassino', 2, 165, 500, ['fiado', 'bairro'], 'Tapete vermelho', 'A Baleia fica 25% mais tempo', { baleia: 0.25 }),
  heranca:    no('cassino', 3, 290, 420, ['socio', 'baleia'], 'Herança', 'Começa cada temporada com 1 milhão de F$', { heranca: 1e6 }),
  lustre:     no('cassino', 3, 110, 380, ['baleia'], 'Lustre de cristal', 'Os jogos do 2º andar faturam +15%', { fps_a2: 0.15 }),
  copa_mao:   no('cassino', 'copa', 400, 320, ['heranca'], 'Rei da alavanca', 'Cada puxada vale +300%, mas as máquinas faturam 3% menos', { clique: 3, fps: -0.03 }),
  copa_casa:  no('cassino', 'copa', 200, 260, ['heranca', 'lustre'], 'A casa sempre ganha', 'As máquinas faturam +10%, mas cada puxada vale 40% menos', { fps: 0.10, clique: -0.40 }),

  // Império (o meio: o bar, as vendas e o que liga os dois lados)
  fama:       no('imperio', 1, 800, 690, [], 'Fama', '+3% de coins em tudo que o cassino e a fazenda vendem', { coins: 0.03 }, { raiz: true }),
  bar:        no('imperio', 1, 710, 610, ['fama'], 'Bar da casa', 'O bar vende tudo 5% mais caro', { bar: 0.05 }),
  conversa:   no('imperio', 1, 890, 610, ['fama'], 'Boa conversa', 'Balcão e cargas pagam +5%', { vendas: 0.05 }),
  missao:     no('imperio', 1, 800, 540, ['bar', 'conversa'], 'Serviço extra', 'A missão do dia paga +50%', { missao: 0.50 }),
  vizinho:    no('imperio', 1, 650, 510, ['bar'], 'Bom vizinho', 'Você recebe +25% quando um amigo te ajuda', { ajuda: 0.25 }),
  feirante:   no('imperio', 1, 950, 510, ['conversa'], 'Feirante', '+1 vaga na barraquinha, além do máximo da loja', { barraca: 1 }),
  cartaz:     no('imperio', 1, 800, 430, ['missao'], 'Cartaz na estrada', '+2% de coins em tudo que o cassino e a fazenda vendem', { coins: 0.02 }),
  praca:      no('imperio', 2, 600, 390, ['vizinho'], 'Nome na praça', '+4% de coins em tudo que o cassino e a fazenda vendem', { coins: 0.04 }),
  cozinha:    no('imperio', 2, 700, 380, ['praca', 'cartaz'], 'Tempero do chef', 'Os pratos do bar saem 10% mais caros', { prato: 0.10 }),
  padrinho:   no('imperio', 2, 900, 380, ['cartaz', 'pechincha'], 'Tadeu', 'Os patrocínios de 2 h duram +30 min', { padrinho: 30 }),
  pechincha:  no('imperio', 2, 1000, 390, ['feirante'], 'Pechincha', 'Os patrocínios custam 20% menos F$', { pechincha: 0.20 }),
  cardapio:   no('imperio', 3, 720, 270, ['cozinha'], 'Receita da Selma', '+1 vaga no cardápio do bar', { cardapio: 1 }),
  contrato:   no('imperio', 3, 880, 270, ['padrinho', 'cardapio'], 'Contrato assinado', 'Balcão e cargas pagam +12%', { vendas: 0.12 }),
  copa_banco: no('imperio', 'copa', 690, 150, ['cardapio'], 'Magnata', 'O câmbio paga +35% de coins, mas o bar vende 5% mais barato', { cambio: 0.35, bar: -0.05 }),
  copa_bar:   no('imperio', 'copa', 910, 150, ['contrato'], 'Taberneiro', 'O bar vende 12% mais caro, mas o câmbio paga 5% menos', { bar: 0.12, cambio: -0.05 }),

  // Fazenda (galho da direita)
  canteiros:  no('fazenda', 1, 1010, 750, [], 'Terra boa', '+1 canteiro, além do máximo da loja', { canteiros: 1 }, { raiz: true }),
  adubo:      no('fazenda', 1, 1120, 700, ['canteiros'], 'Adubo da casa', 'As plantas crescem 3% mais rápido', { cultura: 0.03 }),
  racao:      no('fazenda', 1, 1215, 780, ['adubo'], 'Ração boa', 'Os bichos produzem 5% mais rápido', { bicho: 0.05 }),
  engrenagem: no('fazenda', 1, 1225, 625, ['adubo'], 'Engrenagem', 'As fábricas produzem 3% mais rápido', { fabrica: 0.03 }),
  mao_boa:    no('fazenda', 1, 1110, 580, ['adubo'], 'Mão boa', '+10% de chance de achar materiais de construção', { drop: 0.10 }),
  celeiro:    no('fazenda', 1, 1330, 740, ['racao'], 'Celeiro de família', 'Celeiro e Despensa guardam 20% mais', { celeiro: 0.20 }),
  ferramentas: no('fazenda', 1, 1350, 610, ['engrenagem', 'celeiro'], 'Caixa de ferramentas', 'Começa cada temporada com 3 de cada material', { materiais: 3 }),
  terra_preta: no('fazenda', 2, 1010, 640, ['canteiros', 'mao_boa'], 'Terra preta', 'As plantas crescem 5% mais rápido', { cultura: 0.05 }),
  oficina:    no('fazenda', 2, 1200, 490, ['engrenagem', 'mao_boa'], 'Oficina', '+1 vaga na fila de cada fábrica', { fila: 1 }),
  pasto:      no('fazenda', 2, 1455, 680, ['celeiro', 'ferramentas'], 'Pasto verde', 'Os bichos produzem 8% mais rápido', { bicho: 0.08 }),
  sementes:   no('fazenda', 2, 1435, 500, ['ferramentas', 'pasto'], 'Banco de sementes', 'As sementes liberadas voltam de graça, cada uma no seu Marco', { sementes: 1 }),
  sitio:      no('fazenda', 3, 1310, 420, ['oficina', 'sementes'], 'Sítio do avô', '+2 canteiros, além do máximo da loja', { canteiros: 2 }),
  turbina:    no('fazenda', 3, 1490, 380, ['sementes'], 'Roda-d’água', 'As fábricas produzem 6% mais rápido', { fabrica: 0.06 }),
  copa_safra: no('fazenda', 'copa', 1200, 320, ['sitio'], 'Safra dourada', 'As plantas crescem 15% mais rápido, mas as fábricas ficam 8% mais lentas', { cultura: 0.15, fabrica: -0.08 }),
  copa_linha: no('fazenda', 'copa', 1400, 260, ['sitio', 'turbina'], 'Linha de montagem', 'As fábricas produzem 15% mais rápido, mas as plantas crescem 8% mais devagar', { fabrica: 0.15, cultura: -0.08 }),

  // Pontes: atalho de um galho pro outro
  quente:     no('imperio', 2, 520, 440, ['socio', 'vizinho'], 'Mão quente', 'A Alavanca Quente (da fazenda) pode durar +1 min', { quente: 1 }),
  entrega:    no('imperio', 2, 1090, 450, ['feirante', 'oficina'], 'Entrega rápida', 'Balcão e cargas pagam +8%', { vendas: 0.08 }),
};
const somaArvore = (tem, chave) => Object.entries(tem || {}).reduce((t, [id, n]) => t + (n ? LEGADO[id]?.da[chave] || 0 : 0), 0);
export const arvore = (e, chave) => somaArvore(e?.legado, chave);
export const legado = (e, id) => e.legado?.[id] ? 1 : 0;
export const custoLegado = (e, id) => legado(e, id) ? null : LEGADO[id].custo;
export const vizinhosLegado = Object.fromEntries(Object.keys(LEGADO).map(id => [id, [...new Set([...LEGADO[id].liga, ...Object.keys(LEGADO).filter(k => LEGADO[k].liga.includes(id))])]]));
// Estrelas já gastas na árvore toda ou só num galho.
export const estrelasNaArvore = (e, ramo = null) => Object.entries(LEGADO)
  .reduce((t, [id, l]) => t + (legado(e, id) && (!ramo || l.ramo === ramo) ? l.custo : 0), 0);
// Quanto custa a árvore toda (só uma copa por galho).
export const ARVORE_TOTAL = Object.values(LEGADO).reduce((t, l) => t + (l.copa ? 0 : l.custo), 0) + Object.keys(RAMOS).length * CUSTO_CAMADA.copa;
// A outra copa do mesmo galho: aprender uma tranca a outra.
export const rivalCopa = id => LEGADO[id].copa ? Object.keys(LEGADO).find(k => k !== id && LEGADO[k].copa && LEGADO[k].ramo === LEGADO[id].ramo) : null;
// Por que ainda não dá pra aprender (sem contar as estrelas no bolso); null = caminho aberto.
export function travaLegado(e, id) {
  const l = LEGADO[id];
  if (legado(e, id)) return null;
  if (l.copa) {
    const rival = rivalCopa(id);
    if (legado(e, rival)) return `Trancado: você escolheu ${LEGADO[rival].nome}. Só dá pra ter uma copa por galho.`;
  }
  // copa não serve de caminho pra ninguém
  const perto = vizinhosLegado[id].filter(k => !LEGADO[k].copa);
  if (!l.raiz && !perto.some(k => legado(e, k))) return `Aprenda antes: ${perto.map(k => LEGADO[k].nome).join(' ou ')}.`;
  const gastas = l.copa ? estrelasNaArvore(e, l.ramo) : COPA_ESTRELAS;
  return gastas < COPA_ESTRELAS ? `Precisa de ${COPA_ESTRELAS} ★ gastas no galho ${RAMOS[l.ramo]} (tem ${gastas}).` : null;
}
// Até a 5.5 a loja das estrelas era uma lista com níveis e outros preços: devolve o que foi gasto nela
// pra pessoa escolher de novo na árvore. O que já valeu nesta temporada (canteiros, celeiro) continua.
const CUSTO_ATE_55 = { fama: [1, 1, 1, 2, 2], oficina: [1, 2] }; // o resto era 1 por nível
export function acertarArvore(e) {
  if (e.arvore2) return 0;
  e.arvore2 = true;
  let volta = 0;
  for (const [id, n] of Object.entries(e.legado || {})) for (let i = 0; i < n; i++) volta += CUSTO_ATE_55[id]?.[i] ?? 1;
  if (legado(e, 'sementes') && e.culturas) { e.sementesReplante = { ...e.sementesGuardadas, ...e.culturas }; delete e.sementesGuardadas; }
  e.estrelas += volta; e.legado = {};
  return volta;
}
const bonusVendas = (e, agora) => (patrocinioAtivo(e, 'feira', agora) ? 1.30 : 1) * (1 + arvore(e, 'vendas'));
// Canteiros fora do conjunto extra: os da loja mais os da árvore das estrelas.
export const canteirosCampo = e => Math.max(0, e.canteiros.length - (e.niveis?.horta || 0) * HORTA_CANTEIROS);
const blocosCampo = n => Math.max(1, Math.ceil(n / 10));
function garantirCanteiros(e) {
  const alvo = nivel(e, 'canteiros') + arvore(e, 'canteiros');
  // entra no fim do campo, pra não deslocar as plantas do conjunto extra
  for (let n = canteirosCampo(e); n < alvo; n++) e.canteiros.splice(n, 0, null);
}
// Aplica o que vale desde o 1º dia (canteiros, barraca). Roda no estado novo e ao aprender.
function aplicarLegado(e) {
  garantirCanteiros(e);
  if (Array.isArray(e.barraca)) garantirBarracaVagas(e);
  // Quem replantou a árvore e aprendeu o Banco de sementes de novo não perde as sementes de antes.
  if (legado(e, 'sementes') && e.sementesReplante) {
    e.sementesGuardadas = { ...e.sementesGuardadas, ...e.sementesReplante };
    delete e.sementesReplante;
    liberarGuardadas(e);
  }
  return e;
}

export const FICHAS_TEMPORADA = 5000;
export const MIN_DIAS_TEMPORADA = 20; // a temporada vai de dia 1 a dia 1; começando no meio do mês, dura pelo menos isso
export const DIAS_TEMPORADA = 30; // 60 até a 5.2: quem joga sério completa tudo em ~2 semanas
export const CLIQUES_DIA = 300;
export const VISITAS_DIA = 8;
export const CLIQUES_POR_SEGUNDO = 12;  // acima disso o servidor ignora (autoclicker)
const BRASILIA = -3 * HORA;

export function diaDe(ms) { return Math.floor((ms + BRASILIA) / DIA); }

// legado: o que foi comprado na árvore das estrelas; culturas só passam com o Banco de sementes.
// decoracao: cosmético do salão; por padrão zera na temporada (passar e.decoracao em fimTemporada se virar legado).
// Herança: F$ pra gastar no 1º dia. Não entra no total faturado, senão contaria pras conquistas.
const comHeranca = (c, legado) => { c.fat += somaArvore(legado, 'heranca'); return c; };
export function novoEstado(agora, estrelas = 0, temporada = 1, legado = {}, culturas = { milho: true, trigo: true }, decoracao = null) {
  return garantirFazenda(garantirAndares(garantirLayout(aplicarLegado({
    versao: 1, arvore2: true, salao2: true, salao3: true, fazenda2: true, fazenda4: true, fazenda5: true, temporada, estrelas, legado: { ...legado }, inicio: agora, ultimo: agora, visto: agora,
    fichas: FICHAS_TEMPORADA, cofre: 0, ganhoTemporada: 0,
    maquinas: { caca: 0, roleta: 0, vinte: 0, poker: 0 },
    niveis: { salao: 0, cofre: 0, canteiros: 0, adubo: 0, celeiro: 0, bar: clickerLigado ? 1 : 0, cardapio: 0, fazendeiro: 0, despensa: 0, moinho: 0, tratador: 0, coletor: 0, terreno: 0, barraca: 0, horta: 0, despenseiro: 0 },
    culturas: { ...culturas, milho: true, trigo: true },
    canteiros: [null, null, null, null, null], // { cultura, plantado }
    estoque: {},                    // porções por cultura (fração conta)
    funcionarios: {},
    decoracao: decoracao ? structuredClone(decoracao) : novaDecoracao(clickerLigado ? 'boteco' : null),
    fazendaLayout: {},
    dia: diaDe(agora), cliquesHoje: 0, visitasHoje: 0, ajudasHoje: {}, bausHoje: {},
    stats: { colheitas: 0, bichos: 0, fabricas: 0, cargas: 0, ajudas: 0, baus: 0, trocas: 0 },
    conquistas: {}, conqEm: {},
    cliquesRecentes: [],
    fama: {}, famaHoje: {},
    tutorial: novoTutorial(),
    cardapio: ['trigo', 'milho'],
    ...(clickerLigado ? { clicker: comHeranca(CK.novoClicker(agora), legado), maquinas: { domino: 1 } } : {}),
  }))), agora);
}

// Mexeu mesmo no cassino ou na fazenda nesta temporada? Toda conta é recriada na virada, com uma mesa de dominó
// que fatura sozinha, então ter F$ ou coins não quer dizer que a pessoa jogou.
export const jogouNaTemporada = e => (e.clicker?.stats?.cliques || 0) > 0
  || Object.values(e.clicker?.maq || {}).reduce((t, n) => t + n, 0) > 1
  || Object.values(e.stats || {}).some(n => n > 0)
  || (e.canteiros || []).some(Boolean);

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
  // Boteco (térreo da 6.0): arte de scripts/arte-boteco.py, um desenho por material (sufixo -0 a -4).
  // assentos: onde o cliente senta, em px da peça [x do meio, y do pé, pra onde olha].
  sinuca: {
    nome: 'Sinuca', w: 14, h: 8, px: [110, 62], pasta: 'boteco',
    giros: [
      { w: 14, h: 8, px: [110, 62], img: 'sinuca', assentos: [[-6, 40, 2], [116, 40, 1], [40, 69, 3]] },
      { w: 8, h: 13, px: [62, 104], img: 'sinuca-pe', assentos: [[-6, 60, 2], [68, 60, 1], [30, 111, 3]] },
    ],
  },
  truco:  { nome: 'Truco',  w: 8, h: 8, px: [64, 62], img: 'truco',  pasta: 'boteco', assentos: [[31, 17, 0], [8, 38, 2], [56, 38, 1], [31, 62, 3]] },
  domino: { nome: 'Dominó', w: 8, h: 8, px: [62, 60], img: 'domino', pasta: 'boteco', assentos: [[31, 15, 0], [8, 36, 2], [54, 36, 1], [31, 59, 3]] },
  velha:     { nome: 'Caça-níquel do boteco', w: 2, h: 6, px: [16, 48] },
  engradado: { nome: 'Engradado de cerveja', w: 5, h: 5, px: [38, 40], pasta: 'boteco', img: 'engradado' },
  // Grande Salão e Sala VIP: arte de scripts/arte-andares.py, também com um desenho por material.
  mesadados: { nome: 'Mesa de dados',      w: 12, h: 7,  px: [96, 50],  img: 'mesadados', pasta: 'andares' },
  cavalos:   { nome: 'Corrida de cavalos', w: 15, h: 7,  px: [118, 54], img: 'cavalos',   pasta: 'andares' },
  bacara:    { nome: 'Bacará',             w: 12, h: 7,  px: [96, 50],  img: 'bacara',    pasta: 'andares' },
  roletavip: { nome: 'Roleta VIP',         w: 15, h: 7,  px: [118, 54], img: 'roletavip', pasta: 'andares' },
  pokervip:  { nome: 'Poker VIP',          w: 14, h: 11, px: [110, 83], img: 'pokervip',  pasta: 'andares',
    assentos: [[32, 14, 0], [77, 14, 0], [8, 39, 2], [102, 39, 1], [32, 80, 3], [54, 80, 3], [77, 80, 3]] },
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
  vermelho: { nome: 'Tapete vermelho',  custo: 0 },
  azul:     { nome: 'Tapete azul',      custo: 250 },
  verde:    { nome: 'Tapete esmeralda', custo: 250 },
  dourado:  { nome: 'Tapete dourado',   custo: 350 },
  vip:      { nome: 'Tapete imperial',  custo: 500 },
  caquinho: { nome: 'Piso de caquinho', custo: 200 },
};
export const PAREDES = {
  preta:    { nome: 'Parede preta',    custo: 0 },
  vermelha: { nome: 'Parede vermelha', custo: 200 },
  bege:     { nome: 'Parede bege',     custo: 200 },
  azul:     { nome: 'Parede safira',   custo: 250 },
  vip:      { nome: 'Parede imperial', custo: 400 },
  azulejo:  { nome: 'Azulejo de boteco', custo: 200 },
};
export const DECOR_ANDAR = {
  terreo: { chao: 'vermelho', parede: 'preta' },
  boteco: { chao: 'caquinho', parede: 'azulejo' }, // o térreo com o clicker
  a1:     { chao: 'vermelho', parede: 'preta' },
  a2:     { chao: 'dourado',  parede: 'vermelha' },
  vip:    { chao: 'vip',      parede: 'vip' },
};
export const DECOR_PECAS = {
  banquinho: { nome: 'Banquinho',       custo: 80,  max: 6 },
  cadeira:   { nome: 'Cadeira',         custo: 100, max: 6 },
  grade:     { nome: 'Grade de naipes', custo: 150, max: 4 },
  luz:       { nome: 'Luminária',       custo: 120, max: 6 },
};
export function novaDecoracao(andarId = null) {
  const pad = DECOR_ANDAR[andarId] || DECOR_ANDAR.terreo;
  return {
    chao: pad.chao,
    parede: pad.parede,
    chaos: { vermelho: true, [pad.chao]: true },
    paredes: { preta: true, [pad.parede]: true },
    pecas: { banquinho: 0, cadeira: 0, grade: 0, luz: 0 },
  };
}
export function garantirDecoracao(e) {
  if (!e.decoracao || typeof e.decoracao !== 'object') e.decoracao = novaDecoracao(e.clicker ? 'boteco' : null);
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
  const q = e.andar === 'a1' ? { ...e.maquinas, bar: 1, vaso: 2, dados: 2 } : e.andar ? { ...e.maquinas, bar: 1, vaso: 2 }
    : e.clicker ? { ...e.maquinas, bar: 1, velha: 1, engradado: 2 } : { ...e.maquinas, bar: 1, vaso: 2, dados: 2 };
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
function cabeNaGrade(area, layout, pecas, tipo, x, y, exceto = null, folga = 0, coladoTipo = null, giro = 0, postas = null) {
  const p = pecas[tipo];
  if (!p || !Number.isInteger(x) || !Number.isInteger(y)) return false;
  const d = pecaNoGiro(p, giro);
  if (x < 0 || y < area.topo || x + d.w > area.w || y + d.h > area.h) return false;
  const r = { x, y, w: d.w, h: d.h };
  if (area.fixos.some(f => cruza(r, f))) return false;
  const largo = { x: x - folga, y: y - folga, w: d.w + folga * 2, h: d.h + folga * 2 };
  const coladoX = { x, y: y - folga, w: d.w, h: d.h + folga * 2 };
  return !(postas || retangulosDe(layout, pecas, exceto)).some(o => cruza(coladoTipo && tipo === coladoTipo && o.tipo === coladoTipo ? coladoX : largo, o));
}
function lugarLivreNaGrade(area, layout, pecas, tipo, coladoTipo = null, folgas = [2, 1, 0]) {
  const postas = retangulosDe(layout, pecas); // uma vez só: refazer a cada célula pesava com a sala cheia
  for (const folga of folgas) {
    for (let y = area.topo + 1; y < area.h; y++) {
      for (let x = 1; x < area.w; x++) if (cabeNaGrade(area, layout, pecas, tipo, x, y, null, folga, coladoTipo, 0, postas)) return [x, y];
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
  const bar = [[w - PECAS.bar.w - 2, PAREDE + 1]];
  const cantos = p => [[1, h - PECAS[p].h - 1], [w - PECAS[p].w - 1, h - PECAS[p].h - 1]];
  const dados = [[porta.x - PECAS.dados.w - 1, h - PECAS.dados.h - 1], [porta.x + porta.w + 1, h - PECAS.dados.h - 1]];
  if (e.andar) return { bar, vaso: cantos('vaso'), ...(e.andar === 'a1' ? { dados } : {}) };
  if (e.clicker) return { bar, velha: [[1, PAREDE + 1]], engradado: cantos('engradado') };
  return { bar, dados, vaso: cantos('vaso') };
};
// Encaixa o que falta, na ordem dada. Devolve false se alguma peça ficou sem lugar.
function encaixar(e, ordem) {
  return encaixarNaGrade(areaSala(e), e.layout, PECAS, quantasPecas(e), ordem, 'caca');
}
// Planta pronta de cada andar do clicker: fileiras alinhadas, com corredor entre elas. A de baixo
// ladeia a porta. `q` = mesas de cada jogo. Diz qual `faltou` se alguma não tiver lugar na fileira;
// com `aperta`, ela vai pro primeiro canto livre.
function planta(e, q, aperta = false) {
  const { w, h, porta } = sala(e), area = areaSala(e), l = layoutInicial(e);
  const esq = w >= 72 ? 9 : 5, fundo = PAREDE + 2, noBar = w - PECAS.bar.w - 4; // na esquerda fica o elevador
  let faltou = null;
  const poe = (tipo, x, y) => {
    if (faltou) return;
    if (cabeNaGrade(area, l, PECAS, tipo, x, y, null, 1, 'caca')) return (l[tipo] ??= []).push([x, y]);
    const lugar = aperta && lugarLivreNaGrade(area, l, PECAS, tipo, 'caca');
    if (lugar) (l[tipo] ??= []).push(lugar); else faltou = tipo;
  };
  // n conjuntos de `cada` peças coladas, espalhados por igual entre x0 e x1
  const fileira = (tipo, n, x0, x1, y, cada = 1) => {
    const grupos = Math.ceil(n / cada), largo = PECAS[tipo].w * cada, sobra = (x1 - x0 - grupos * largo) / grupos;
    for (let i = 0; i < n; i++) {
      const g = Math.floor(i / cada);
      poe(tipo, Math.round(x0 + sobra / 2 + g * (largo + sobra)) + (i % cada) * PECAS[tipo].w, y);
    }
  };
  // y de cada fileira, da parede até o pé da sala, com o mesmo corredor entre todas
  const alturas = (hs, y0, y1) => { const vao = Math.max(1, Math.floor((y1 - y0 - hs.reduce((a, b) => a + b, 0)) / Math.max(1, hs.length - 1))); let y = y0; return hs.map(a => { const v = y; y += a + vao; return v; }); };
  // peças dos dois lados da porta: metade pra cada um
  const portaDosLados = (tipo, n, y) => { fileira(tipo, Math.ceil(n / 2), esq, porta.x - 2, y); if (n > 1) fileira(tipo, Math.floor(n / 2), porta.x + porta.w + 2, w - esq, y); };
  const n = t => q[t] || 0;
  if (!e.andar) {
    const [a, b, c, d] = alturas([8, 8, 8, 8], fundo, h - 7), meio = Math.floor(w * 0.5);
    for (let i = 0; i < n('domino'); i++) poe('domino', esq + (i % 3) * 13, i < 3 ? a : b);
    if (n('truco')) { fileira('truco', Math.min(3, n('truco')), Math.max(meio, w - 38), w - 1, Math.min(b, PAREDE + 15)); if (n('truco') > 3) poe('truco', noBar - PECAS.truco.w - 1, a); }
    const cima = Math.ceil(n('sinuca') / 2);
    if (cima) fileira('sinuca', cima, esq, w - esq, c);
    portaDosLados('sinuca', n('sinuca') - cima, d);
  } else if (e.andar === 'a1') {
    const filas = Math.ceil(n('caca') / 12), ys = alturas([7, ...Array(filas).fill(6), 7], fundo, h - 6), porFila = Math.ceil(n('caca') / filas / 4) * 4;
    if (n('vinte')) fileira('vinte', n('vinte'), esq, noBar, fundo);
    for (let f = 0; f < filas; f++) fileira('caca', Math.min(porFila, n('caca') - f * porFila), esq, w - esq, ys[1 + f], 4);
    const y = ys.at(-1);
    if (n('roleta')) poe('roleta', Math.max(7, porta.x - PECAS.roleta.w - 5), y);
    if (n('roleta') > 1) poe('roleta', Math.min(w - 7 - PECAS.roleta.w, porta.x + porta.w + 5), y);
    for (let i = 2; i < n('roleta'); i++) poe('roleta', Math.floor(w / 2 - PECAS.roleta.w / 2), porta.y - PECAS.roleta.h - 5);
  } else if (e.andar === 'a2') {
    const cav = n('cavalos'), dados = n('mesadados'), pk = n('poker'), vao = h >= 50 ? 4 : 2;
    if (cav) fileira('cavalos', cav, esq, noBar, fundo);
    const y = fundo + PECAS.cavalos.h + vao; // os dados ficam embaixo das pistas, junto da torcida
    if (dados) fileira('mesadados', dados, esq, dados > 3 ? w - esq : noBar, y);
    const [c, d] = alturas([11, 11], y + PECAS.mesadados.h + vao, h - 2);
    const cima = d + 11 <= h - 1 ? Math.ceil(pk / 2) : pk; // sala baixa: uma fileira só
    if (cima) fileira('poker', cima, esq, w - esq, c);
    if (pk > cima) portaDosLados('poker', pk - cima, d);
  } else {
    const [, b, c] = alturas([7, 7, 11], fundo, h - 6);
    if (n('bacara')) fileira('bacara', n('bacara'), esq, noBar, fundo);
    if (n('roletavip')) fileira('roletavip', n('roletavip'), esq, w - esq, b);
    if (n('pokervip')) fileira('pokervip', n('pokervip'), esq, w - esq, c);
  }
  return faltou ? { faltou } : { layout: l };
}
// A planta com o máximo de mesas que cabe alinhado (pelo menos uma de cada jogo, nem que seja espremida).
function plantaCheia(e, q) {
  const mesas = Object.fromEntries(Object.entries(q).filter(([t, n]) => CK.MAQ[t] && n));
  for (;;) {
    const r = planta(e, mesas);
    if (r.layout) return { layout: r.layout, mesas };
    const corta = mesas[r.faltou] > 1 ? r.faltou : Object.keys(mesas).reduce((a, b) => mesas[b] > mesas[a] ? b : a);
    if (mesas[corta] === 1) break;
    mesas[corta]--;
  }
  const { layout } = planta(e, mesas, true);
  return layout ? { layout, mesas } : null;
}
// Pro Organizar: as mesas que já estão no andar, todas.
const plantaToda = e => planta(e, e.maquinas).layout || planta(e, e.maquinas, true).layout;
// A pessoa nunca mexeu nas mesas deste andar? Então a planta pode se refazer sozinha.
function naPlanta(e) {
  const p = plantaCheia(e, e.maquinas || {})?.layout;
  if (!p) return false;
  const chave = l => Object.keys(l).filter(t => !DECOR_PECAS[t] && l[t].length).sort().map(t => t + JSON.stringify(l[t].map(x => x.join()).sort())).join();
  return chave(p) === chave(e.layout || {});
}
// Devolve um Set com as chaves "tipo:i" de todas as peças do salão fora da sala, na porta ou sobrepostas.
export function conflitosLayoutSalao(e, layout = null, andar = null) {
  const v = ehAndar(andar) ? vistaAndar(e, andar) : e;
  const area = areaSala(v);
  const lista = retangulosDe(layout || v.layout, PECAS);
  const conf = new Set();
  for (let a = 0; a < lista.length; a++) {
    const r = lista[a];
    const kA = `${r.tipo}:${r.i}`;
    if (!Number.isInteger(r.x) || !Number.isInteger(r.y)
      || r.x < 0 || r.y < area.topo || r.x + r.w > area.w || r.y + r.h > area.h
      || area.fixos.some(f => cruza(r, f))) {
      conf.add(kA);
    }
    for (let b = a + 1; b < lista.length; b++) {
      const o = lista[b];
      if (cruza(r, o)) {
        conf.add(kA);
        conf.add(`${o.tipo}:${o.i}`);
      }
    }
  }
  return conf;
}
// Gera uma sugestão de layout limpo (sem conflitos) para todas as peças do andar atual, sem alterar o estado.
export function autoOrganizarSalao(e, andar = null) {
  const v = ehAndar(andar) ? vistaAndar(e, andar) : e;
  const q = quantasPecas(v);
  const area = areaSala(v);
  const ordem = Object.keys(PECAS).sort((a, b) => (PECAS[b].w * PECAS[b].h) - (PECAS[a].w * PECAS[a].h));
  const novo = (e.clicker && plantaToda(v)) || layoutInicial(v);
  if (encaixarNaGrade(area, novo, PECAS, q, ordem, 'caca')) return novo;
  const fallback = {};
  encaixarNaGrade(area, fallback, PECAS, q, ordem, 'caca');
  return fallback;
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
  laticinio:   { nome: 'Laticínio',         w: 10, h: 10, px: [56, 91] },
  cafeteria:   { nome: 'Cafeteria & Sucos', w: 10, h: 10, px: [88, 91] },
  confeitaria: { nome: 'Confeitaria',       w: 10, h: 10, px: [74, 90] },
  cozinha:     { nome: 'Cozinha Rústica',   w: 10, h: 10, px: [62, 96] },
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
  decor_espantalho: { nome: 'Espantalho',           w: 3, h: 4, px: [24, 34], decor: true },
  decor_barris:     { nome: 'Barris de grãos',      w: 3, h: 3, px: [26, 24], decor: true },
  decor_banco:      { nome: 'Banco com flores',     w: 5, h: 3, px: [40, 25], decor: true },
  decor_fogueira:   { nome: 'Fogueira da roça',     w: 3, h: 3, px: [24, 26], decor: true },
  decor_poco:       { nome: 'Poço de pedra',        w: 3, h: 3, px: [26, 34], decor: true },
  decor_cerejeira:  { nome: 'Cerejeira ornamental', w: 4, h: 4, px: [40, 47], decor: true },
  decor_chafariz:   { nome: 'Chafariz',             w: 4, h: 4, px: [34, 36], decor: true },
};
// Área da fazenda em células de 8 px: cresce só pra direita e pra baixo com "Ampliar terreno",
// mantendo todas as posições salvas válidas.
const TERRENOS_FAZENDA = [[64, 44], [72, 48], [78, 52], [86, 58], [96, 64]];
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
  decor_espantalho: [17, 9],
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
  campo:       blocosCampo(canteirosCampo(e)) + (e.niveis?.horta || 0),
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
// Devolve um Set com as chaves "tipo:i" de todas as peças fora do terreno ou sobrepostas.
export function conflitosLayoutFazenda(e, layout = e.fazendaLayout) {
  const area = terrenoFazenda(e);
  const lista = retangulosDe(layout, PECAS_FAZENDA);
  const conf = new Set();
  for (let a = 0; a < lista.length; a++) {
    const r = lista[a];
    const kA = `${r.tipo}:${r.i}`;
    if (!Number.isInteger(r.x) || !Number.isInteger(r.y)
      || r.x < 0 || r.y < area.topo || r.x + r.w > area.w || r.y + r.h > area.h
      || area.fixos.some(f => cruza(r, f))) {
      conf.add(kA);
    }
    for (let b = a + 1; b < lista.length; b++) {
      const o = lista[b];
      if (cruza(r, o)) {
        conf.add(kA);
        conf.add(`${o.tipo}:${o.i}`);
      }
    }
  }
  return conf;
}
// Gera uma sugestão de layout limpo (sem conflitos) para todas as peças da fazenda, sem alterar o estado.
export function autoOrganizarFazenda(e) {
  const q = quantasPecasFazenda(e);
  const area = terrenoFazenda(e);
  const novo = {};
  if (!encaixarNaGrade(area, novo, PECAS_FAZENDA, q, FAZ_PELO_TAMANHO, null, PREF_FAZENDA)) {
    const fallback = {};
    encaixarNaGrade(area, fallback, PECAS_FAZENDA, q, FAZ_PELO_TAMANHO, null, null);
    return fallback;
  }
  return novo;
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
  const nCampo = canteirosCampo(e);
  const nHortas = e.niveis?.horta || 0;
  const principal = Array.from({ length: nCampo }, (_, i) => i);
  const blocos = [];
  const nBlocosCampo = blocosCampo(nCampo);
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
  if (!e.layout) e.layout = (e.clicker && plantaToda(e)) || layoutInicial(e);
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

// ---- Virada pra 6.0 (temporada 1 → 2) ----
// A temporada vira às 03h e o deploy da 6.0 sai logo depois: tanto o servidor antigo quanto o
// novo podem fechar a temporada 1. Estado sem `fazenda5` veio da versão antiga (até a 5.5).
const MAXIMO_ATE_55 = {
  maquinas: { caca: 12, roleta: 8, vinte: 4, poker: 2 }, funcionarios: ['neves', 'll', 'gg', 'cast'],
  cassino: { salao: 5, cofre: 3, bar: 2 },
  fazenda: { canteiros: 17, fazendeiro: 3, adubo: 4, celeiro: 10, moinho: 3, tratador: 1, despensa: 6 },
  culturas: ['milho', 'morango', 'laranja', 'cafe', 'uva', 'abacaxi'], bichos: { galinha: 6, vaca: 5 }, fabricas: ['moinho', 'padaria', 'laticinio'],
};
// Quem jogou a temporada 1 pelas regras antigas ganha as estrelas delas (1, 2 ou 3): pelas da 6.0
// uma fazenda completa deixaria de estar completa, por não ter porco nem abelha.
export function estrelasAte55(e) {
  const M = MAXIMO_ATE_55, tem = (mapa, onde) => Object.entries(mapa).every(([id, n]) => (onde?.[id] || 0) >= n);
  const cassino = tem(M.maquinas, e.maquinas) && tem(M.cassino, e.niveis) && M.funcionarios.every(id => e.funcionarios?.[id]);
  const fazenda = tem(M.fazenda, e.niveis) && M.culturas.every(id => e.culturas?.[id]) && M.fabricas.every(id => e.fabricas?.[id])
    && Object.entries(M.bichos).every(([id, n]) => (e.bichos?.[id]?.length || 0) >= n);
  return ESTRELAS_BASE + (cassino ? 1 : 0) + (fazenda ? 1 : 0);
}
// Temporada 2 aberta pelo servidor antigo: ganha o cassino da 6.0 (F$, andares, o boteco com um dominó).
// As máquinas compradas com coins nesse meio-tempo não existem mais: devolve quanto custaram.
export function entrarNa60(e, agora) {
  if (!clickerLigado || e.clicker) return 0;
  let devolve = 0;
  for (const [id, m] of Object.entries(MAQUINAS)) {
    for (let i = 0; i < (e.maquinas[id] || 0); i++) devolve += redondo(m.custo * CRESCE ** i);
  }
  e.maquinas = { domino: 1 }; e.layout = null; e.decoracao = novaDecoracao('boteco');
  e.clicker = CK.novoClicker(agora);
  e.niveis.bar = Math.max(1, e.niveis.bar || 0); // na 6.0 o bar já nasce aberto
  if (legado(e, 'sementes')) { e.sementesGuardadas = { ...e.culturas }; e.culturas = { milho: true, trigo: true }; }
  garantirFazenda(garantirAndares(garantirLayout(e)), agora);
  liberarGuardadas(e);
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
export const cofreHoras = e => nivel(e, 'cofre') + arvore(e, 'cofre');
export const capacidadeCeleiro = e => Math.round(nivel(e, 'celeiro') * (1 + arvore(e, 'celeiro')));
// Até quando o fazendeiro trabalha sozinho: as horas dele (melhoria própria, separada do
// cofre) depois da última vez que você abriu o cassino.
export const fazendeiroAte = e => {
  const horas = nivel(e, 'fazendeiro');
  if (!(horas > 0)) return 0;
  return Math.max((e.visto ?? e.ultimo) + horas * HORA, e.fazendeiroBonusAte || 0);
};
export const totalEstoque = e => Object.values(e.estoque).reduce((a, b) => a + b, 0);
// Bônus Diário do Jornal ("Edição Especial do Dia"): 12 temas em rotação fixa (não repete em dias seguidos).
export const BONUS_DIARIOS = [
  { id: 'colheita',   titulo: 'Dia da Colheita Farta',  desc: 'Canteiros crescem 15% mais rápido hoje' },
  { id: 'balcao',     titulo: 'Dia da Feira Cheia',     desc: 'Pedidos do Balcão pagam +25% coins hoje' },
  { id: 'solidario',  titulo: 'Dia Solidário',          desc: 'Ajudar caixas (!) e árvores (!) dá +1 Vale extra hoje' },
  { id: 'artesao',    titulo: 'Dia do Artesão',         desc: 'Todas as fábricas produzem 15% mais rápido hoje' },
  { id: 'cargas',     titulo: 'Dia do Expresso',        desc: 'Despachar Carga completa paga +25% de bônus hoje' },
  { id: 'bichos',     titulo: 'Dia da Bicharada Feliz', desc: 'Galinhas, Abelhas, Vacas e Porcos produzem 20% mais rápido hoje' },
  { id: 'pomar',      titulo: 'Dia do Pomar Dourado',   desc: 'Árvores frutíferas amadurecem 25% mais rápido hoje' },
  { id: 'madeireira', titulo: 'Dia da Oficina Farta',   desc: '+35% de chance de achar Tábuas, Pregos e Cordas hoje' },
  { id: 'bar',        titulo: 'Dia do Happy Hour',      desc: 'Bar e Cozinha do Bar rendem +20% mais coins/h hoje' },
  { id: 'maestria',   titulo: 'Dia do Mestre',          desc: 'Fábricas ganham +50% de experiência de Maestria hoje' },
  { id: 'banquete',   titulo: 'Dia do Festival Gourmet', desc: 'Banquete Gourmet da Vila paga +25% mais coins hoje' },
  { id: 'visitas',    titulo: 'Dia da Boa Vizinhança',  desc: 'Baús Misteriosos nas visitas dão +1 Vale extra hoje' },
];
export function bonusDoDia(agora, e = null) {
  if (agora == null) return null;
  const dia = diaDe(agora) + (e?.diasPuladosTeste || 0);
  const idx = (((dia + 2) % BONUS_DIARIOS.length) + BONUS_DIARIOS.length) % BONUS_DIARIOS.length;
  return BONUS_DIARIOS[idx];
}
export const tempoCultura = (e, c, agora = null) => {
  let base = CULTURAS[c].tempo * (1 - nivel(e, 'adubo') / 100);
  if ((e?.vilaNivel || 0) >= 1) base *= 0.95;
  base *= 1 - arvore(e, 'cultura');
  if (agora != null && bonusDoDia(agora, e)?.id === 'colheita') base *= 0.85;
  if (agora != null && patrocinioAtivo(e, 'colheita', agora)) base *= 0.75;
  return agora != null && e.turboAte && agora < e.turboAte ? base * 0.5 : base;
};

export function multiplicadorGeral(e) {
  let m = 1 + arvore(e, 'coins');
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
// ---- Cardápio do bar (temporada 2) ----
// O bar só vende o que você pôs no cardápio, sem regra escondida (antes guardava reserva no
// celeiro e trocava a fruta pelo prato sozinho). Colheita sai consumoBar por hora; prato sai
// porHoraCozinha por hora. Vende até zerar.
export const vagasCardapio = e => e.niveis.bar ? nivel(e, 'cardapio') + arvore(e, 'cardapio') + nivelImperio(e).vagasCardapio : 0;
export const ehDoCardapio = id => Object.hasOwn(CULTURAS, id) || Object.hasOwn(COZINHA, id);
export function garantirCardapio(e) {
  if (!Array.isArray(e.cardapio)) e.cardapio = ['trigo', 'milho'];
  const max = Math.max(nivel(e, 'cardapio') + arvore(e, 'cardapio') + nivelImperio(e).vagasCardapio, MELHORIAS.cardapio.valores[0]);
  e.cardapio = [...new Set(e.cardapio.filter(id => typeof id === 'string' && ehDoCardapio(id)))].slice(0, max);
  return e;
}
const noCardapio = e => (e.cardapio || []).slice(0, vagasCardapio(e));
export function produtosNoBar(e) {
  if (!e.niveis.bar) return [];
  return noCardapio(e).filter(c => Object.hasOwn(CULTURAS, c) && (e.estoque[c] || 0) > 0.01);
}
// Uma linha por item do cardápio, pra tela mostrar sem conta escondida.
export function linhasCardapio(e, agora = e?.ultimo || Date.now()) {
  const harm = harmonizacaoAtiva(e, agora);
  const multImp = 1 + nivelImperio(e).bar;
  return noCardapio(e).map(id => {
    const colheita = Object.hasOwn(CULTURAS, id);
    const estoque = colheita ? (e.estoque[id] || 0) : (e.despensa?.[id] || 0);
    const porHora = colheita ? consumoBar(e) : porHoraCozinha(e);
    const preco = (colheita ? precoBar(e, id) : precoPrato(e, id)) * multiplicadorGeral(e) * multImp;
    const vendendo = estoque > 0.01;
    const tier = tierCardapio(id);
    const andaresFav = CK.ANDARES.filter(a => andarAbertoPara(e, a.id) && harm[a.id]?.favoritos.includes(id)).map(a => a.id);
    return { id, colheita, nome: colheita ? CULTURAS[id].produto : COZINHA[id].nome, icone: colheita ? CULTURAS[id].icone : ITENS[id].icone,
      estoque, porHora, preco, vendendo, rendeHora: vendendo ? porHora * preco : 0, acabaEm: vendendo ? estoque / porHora : 0,
      tier: tier.tier, tierNome: tier.nome, bonusFps: tier.bonus, andaresFav };
  });
}
const fatorBarman = e => (e.funcionarios.neves ? BARMAN : 1) * (1 + arvore(e, 'bar'));
// Preço de uma porção no bar (já com o Barman, sem a fama/gerente).
export const precoBar = (e, c) => (CULTURAS[c].preco + BAR_EXTRA) * fatorBarman(e);
// ---- Cozinha do bar (5.2) ----
// O bar também serve pratos feitos com o que está na despensa. Cada prato vendido paga
// o valor do item × 1,4 (1,2 até a 5.2.6, quando a cozinha ainda dava bônus) e o
// bar sempre deixa 3 de cada guardados pro balcão e pras receitas.
// 5.2.8/6.0: vende devagar e sem parar (1 a 3 de cada por hora, porHoraCozinha).
// Antes eram ~15 de cada por hora e a despensa zerava em 1 h.
export const COZINHA = {
  ovo:           { nome: 'Ovos mexidos' },
  leite:         { nome: 'Copo de leite' },
  mel:           { nome: 'Pote de mel' },
  trufa:         { nome: 'Porção de trufa' },
  manteiga:      { nome: 'Manteiga' },
  creme:         { nome: 'Creme doce' },
  pao:           { nome: 'Pão caseiro' },
  broa_milho:    { nome: 'Broa de milho' },
  biscoito:      { nome: 'Biscoito doce' },
  iogurte:       { nome: 'Iogurte de morango' },
  croissant:     { nome: 'Croissant' },
  queijo:        { nome: 'Queijo' },
  pao_mel:       { nome: 'Pão de mel' },
  focaccia:      { nome: 'Focaccia de trufa' },
  suco_morango:  { nome: 'Suco de morango' },
  suco_laranja:  { nome: 'Suco de laranja' },
  cha_mel:       { nome: 'Chá de mel e laranja' },
  cappuccino:    { nome: 'Cappuccino' },
  vinho_art:     { nome: 'Vinho artesanal' },
  vitamina:      { nome: 'Vitamina tropical' },
  bolo_morango:  { nome: 'Bolo de morango' },
  bolo_cafe:     { nome: 'Bolo de café e mel' },
  geleia_uva:    { nome: 'Geleia de uva' },
  torta_tropical:{ nome: 'Torta tropical' },
  omelete:       { nome: 'Omelete cremosa' },
  tabua_frios:   { nome: 'Tábua de frios' },
  pizza:         { nome: 'Pizza da roça' },
  sopa_trufa:    { nome: 'Sopa trufada' },
};
export const COZINHA_PRECO = 1.4, COZINHA_CAPRICHADA = 1.8, COZINHA_RESERVA = 2;
export const precoCozinha = e => e.niveis.bar >= 2 ? COZINHA_CAPRICHADA : COZINHA_PRECO;
// pratos de cada tipo por hora: escala com moderação pelos andares abertos (3 -> 4 -> 5 -> 6,5/h)
// pra escoar fábricas avançadas sem inflacionar coins.
export const TETO_COZINHA = [3, 4, 5, 6.5];
export const andaresAbertosQtd = e => e?.clicker ? Math.min(3, (e.clicker.andares || 0) + (e.clicker.vip ? 1 : 0)) : 0;
export const porHoraCozinha = e => {
  const and = andaresAbertosQtd(e);
  const teto = TETO_COZINHA[and] || 3;
  const base = e?.clicker ? (consumoBar(e) / 10 + and * 0.6) : (consumoBar(e) / 15);
  return Math.min(teto, Math.max(1, base));
};
export const precoPrato = (e, k) => ITENS[k].valor * precoCozinha(e) * fatorBarman(e) * (1 + arvore(e, 'prato')) * (1 + ARTESANAL_BONUS[maiorNivelArtesanal(e, k)]);
export function pratosNoBar(e) {
  if (!e.niveis.bar) return [];
  return noCardapio(e).filter(k => Object.hasOwn(COZINHA, k) && (e.despensa?.[k] || 0) > 0.01);
}
export function rendaCozinha(e) {
  return pratosNoBar(e).reduce((t, k) => t + porHoraCozinha(e) * precoPrato(e, k), 0) * multiplicadorGeral(e) * (1 + nivelImperio(e).bar);
}

// ---- Integração Cassino <-> Fazenda (6.0) ----
// 1) Cardápio por Tier: pratos mais elaborados dão muito mais F$/s no cassino que colheita crua.
export const TIER_CARDAPIO = {
  1: { tier: 1, nome: 'Colheita',  bonus: 0.03 },
  2: { tier: 2, nome: 'Básico',    bonus: 0.06 },
  3: { tier: 3, nome: 'Artesanal', bonus: 0.11 },
  4: { tier: 4, nome: 'Gourmet',   bonus: 0.18 },
};
const ITENS_TIER_3 = new Set(['iogurte', 'croissant', 'queijo', 'pao_mel', 'cha_mel', 'cappuccino', 'bolo_morango']);
const ITENS_TIER_4 = new Set(['focaccia', 'vinho_art', 'vitamina', 'bolo_cafe', 'geleia_uva', 'torta_tropical', 'tabua_frios', 'pizza', 'sopa_trufa']);
export function tierCardapio(id) {
  if (Object.hasOwn(CULTURAS, id)) return TIER_CARDAPIO[1];
  if (ITENS_TIER_4.has(id)) return TIER_CARDAPIO[4];
  if (ITENS_TIER_3.has(id)) return TIER_CARDAPIO[3];
  return TIER_CARDAPIO[2];
}
export function bonusCardapio(e) {
  const itens = [...produtosNoBar(e), ...pratosNoBar(e)];
  return itens.reduce((t, id) => t + tierCardapio(id).bonus, 0);
}

// 2) Harmonização por Andar (6.3 — 2 Camadas): cada andar tem 3 pratos/bebidas favoritos que giram
// a cada 2 dias: 2 "Da Casa" sempre alcançáveis no Marco atual do jogador + 1 "Prato Estrela" nobre
// do pool do andar (que premia quem evoluiu a fazenda, comprou de um amigo ou usou Importação do Maitre).
export const HARMONIZACAO_DIAS = 2;
export const HARMONIZACAO_BONUS = [0, 0.25, 0.45, 0.65];
export const NOITE_LOTADA_BONUS = 0.10; // +10% extra ao bater 3/3 (total +75%)
export const NOITE_LOTADA_TURBO_MIN = 10; // +10 min Adubo Turbo 2× ao servir Baleia/Fiscal com Noite Lotada
export const HARMONIZACAO_POOLS = {
  terreo: ['trigo', 'milho', 'cana', 'pao', 'broa_milho', 'ovo'],
  a1:     ['morango', 'suco_morango', 'suco_laranja', 'biscoito', 'cha_mel', 'pao_mel'],
  a2:     ['cappuccino', 'croissant', 'queijo', 'bolo_morango', 'iogurte', 'cafe'],
  vip:    ['vinho_art', 'tabua_frios', 'focaccia', 'sopa_trufa', 'torta_tropical', 'bolo_cafe', 'omelete'],
};
export function marcoDeItemBar(id) {
  if (Object.hasOwn(CULTURAS, id)) return marcoNecessario('cultura', id);
  const rec = RECEITAS[id];
  if (rec) return Math.max(marcoNecessario('fabrica', rec.fabrica), marcoNecessario('receita', id));
  const bichoId = Object.keys(BICHOS).find(b => BICHOS[b].da === id);
  if (bichoId) return marcoNecessario('bicho', bichoId);
  return 1;
}
export function origemItemBar(id) {
  const marco = marcoDeItemBar(id);
  if (Object.hasOwn(CULTURAS, id)) return { tipo: 'cultura', cultura: id, marco, rotulo: 'Roça' };
  const rec = RECEITAS[id];
  if (rec) return { tipo: 'fabrica', fabrica: rec.fabrica, marco, rotulo: FABRICAS[rec.fabrica]?.nome || rec.fabrica };
  const bichoId = Object.keys(BICHOS).find(b => BICHOS[b].da === id);
  if (bichoId) return { tipo: 'bicho', bicho: bichoId, marco, rotulo: BICHOS[bichoId]?.nome || bichoId };
  return { tipo: 'desconhecido', marco, rotulo: 'Fazenda' };
}
export function cicloHarmonizacao(agora) {
  return Math.floor(diaDe(agora) / HARMONIZACAO_DIAS);
}
export function diasRestantesHarm(agora) {
  return HARMONIZACAO_DIAS - (((diaDe(agora) % HARMONIZACAO_DIAS) + HARMONIZACAO_DIAS) % HARMONIZACAO_DIAS);
}
export function hashChaveHarm(chave) {
  const s = String(chave ?? '');
  let h = 0x811C9DC5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
export function seedHarmonizacao(e) {
  if (Number.isInteger(e?.harmSeed)) return e.harmSeed >>> 0;
  return 0;
}
function embaralharCom(lista, rnd) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}
export function favoritosAndar(andarId, agora, seed = 0, marco = 5) {
  const pool = HARMONIZACAO_POOLS[andarId];
  if (!pool) return [];
  const idx = CK.ANDARES.findIndex(a => a.id === andarId);
  const ciclo = cicloHarmonizacao(agora);
  const s = (Math.imul(ciclo + 17, 0x9E3779B1) ^ Math.imul(idx + 3, 0x85EBCA6B) ^ Math.imul((seed >>> 0) + 1, 0xC2B2AE35)) >>> 0;
  const rnd = sorteador(s);
  const emb = embaralharCom(pool, rnd);
  // 1) Prato Estrela (sempre do pool nobre do andar)
  const estrela = emb[0];
  // 2) Dois pratos "Da Casa" sempre alcançáveis no Marco atual do jogador
  const casaDoPool = emb.slice(1).filter(id => marcoDeItemBar(id) <= marco);
  const escolhidos = casaDoPool.slice(0, 2);
  if (escolhidos.length < 2) {
    const fallback = [];
    for (const a of CK.ANDARES) {
      for (const id of HARMONIZACAO_POOLS[a.id] || []) {
        if (id !== estrela && !escolhidos.includes(id) && !fallback.includes(id) && marcoDeItemBar(id) <= marco) {
          fallback.push(id);
        }
      }
    }
    const embFallback = embaralharCom(fallback, rnd);
    for (const id of embFallback) {
      if (escolhidos.length >= 2) break;
      escolhidos.push(id);
    }
  }
  // Fallback extremo caso algum pool tenha menos de 3 itens
  for (const id of emb.slice(1)) {
    if (escolhidos.length >= 2) break;
    if (!escolhidos.includes(id)) escolhidos.push(id);
  }
  return [...escolhidos.slice(0, 2), estrela];
}
export function andarAbertoPara(e, andarId) {
  if (!e?.clicker) return andarId === 'terreo';
  if (andarId === 'terreo') return true;
  if (andarId === 'a1') return (e.clicker.andares || 0) >= 1;
  if (andarId === 'a2') return (e.clicker.andares || 0) >= 2;
  if (andarId === 'vip') return Boolean(e.clicker.vip);
  return false;
}
export function jogadorPodeProduzir(e, id) {
  if (!e || !id) return false;
  if (Object.hasOwn(CULTURAS, id)) return Boolean(e.culturas?.[id]);
  const rec = RECEITAS[id];
  if (rec) return Boolean(e.fabricas?.[rec.fabrica]) && !erroMarco(e, 'receita', id);
  const bichoId = Object.keys(BICHOS).find(b => BICHOS[b].da === id);
  if (bichoId) return (e.bichos?.[bichoId]?.length || 0) > 0;
  return false;
}
export function contratoMaitreAtivo(e, andarId, agora = e?.ultimo || Date.now(), estrela = null) {
  const reg = e?.importacaoMaitre?.[andarId];
  if (!reg || typeof reg !== 'object') return null;
  if (!(reg.ate > agora)) return null;
  if (estrela && reg.item && reg.item !== estrela) return null;
  return reg;
}
export function harmonizacaoAtiva(e, agora = e?.ultimo || Date.now()) {
  const vendendo = new Set([...produtosNoBar(e), ...pratosNoBar(e)]);
  const seed = seedHarmonizacao(e);
  const marco = marcoFazenda(e);
  const out = {};
  for (const a of CK.ANDARES) {
    const favoritos = favoritosAndar(a.id, agora, seed, marco);
    const estrela = favoritos[2] || null;
    const maitre = contratoMaitreAtivo(e, a.id, agora, estrela);
    const ativos = favoritos.filter(id => vendendo.has(id) || (id === estrela && Boolean(maitre)));
    const noiteLotada = favoritos.length === 3 && ativos.length === 3;
    const bonus = (HARMONIZACAO_BONUS[ativos.length] || 0) + (noiteLotada ? NOITE_LOTADA_BONUS : 0);
    out[a.id] = {
      favoritos, estrela, ativos, noiteLotada, bonus,
      maitreAte: maitre?.ate || 0,
      viaMaitre: Boolean(maitre) && !vendendo.has(estrela),
    };
  }
  return out;
}
export function temNoiteLotada(e, agora = e?.ultimo || Date.now()) {
  const h = harmonizacaoAtiva(e, agora);
  return CK.ANDARES.some(a => andarAbertoPara(e, a.id) && h[a.id]?.noiteLotada);
}
// Contrato do Maitre (6h): garante a Harmonização + Noite Lotada com ROI positivo em F$
// (18 min de F$/s, ou 9 min com -50% quando ninguém no servidor consegue produzir o prato),
// sem entregar itens soltos no estoque (evita exploit de revenda e mantém o comércio entre amigos melhor).
export const IMPORTACAO_MAITRE = { dura: 6 * HORA, minFps: 18, piso: 5000, cooldown: 6 * HORA, descontoEscassez: 0.5 };
export function custoImportacaoMaitre(e, agora = e?.ultimo || Date.now(), { escasso = false } = {}) {
  const fator = escasso ? (1 - IMPORTACAO_MAITRE.descontoEscassez) : 1;
  const piso = Math.round(IMPORTACAO_MAITRE.piso * fator);
  if (!e?.clicker) return piso;
  const fps = fpsDoPreco(e, agora);
  const bruto = Math.max(piso, fps * 60 * IMPORTACAO_MAITRE.minFps * fator);
  const passo = 10 ** Math.max(0, Math.floor(Math.log10(bruto)) - 1);
  return Math.round(bruto / passo) * passo;
}
export function importacaoCooldownRestante(e, andarId, agora = e?.ultimo || Date.now()) {
  const reg = e?.importacaoMaitre?.[andarId];
  const ate = reg && typeof reg === 'object' ? (reg.ate || 0) : (reg || 0);
  return Math.max(0, ate - agora);
}

// 3) Nível do Império: marcos combinados (Fazenda + Cassino). Só sinergia, sem trava dura.
export const NIVEIS_IMPERIO = [
  { nivel: 0, nome: 'Começo de Tudo',     marco: 1, andares: 0, vip: false, fps: 0,    bar: 0,    vagasCardapio: 0 },
  { nivel: 1, nome: 'Boteco da Roça',     marco: 2, andares: 0, vip: false, fps: 0.08, bar: 0.08, vagasCardapio: 0 },
  { nivel: 2, nome: 'Complexo do Bairro', marco: 3, andares: 1, vip: false, fps: 0.18, bar: 0.12, vagasCardapio: 1 },
  { nivel: 3, nome: 'Resort da Estância', marco: 4, andares: 2, vip: false, fps: 0.30, bar: 0.18, vagasCardapio: 2 },
  { nivel: 4, nome: 'Império Fartus',     marco: 5, andares: 2, vip: true,  fps: 0.50, bar: 0.25, vagasCardapio: 3 },
];
export function nivelImperio(e) {
  if (!e?.clicker) return NIVEIS_IMPERIO[0];
  const m = marcoFazenda(e);
  const and = e.clicker.andares || 0;
  const vip = Boolean(e.clicker.vip);
  let atual = NIVEIS_IMPERIO[0];
  for (let i = 1; i < NIVEIS_IMPERIO.length; i++) {
    const n = NIVEIS_IMPERIO[i];
    if (m >= n.marco && and >= n.andares && (!n.vip || vip)) atual = n;
    else break;
  }
  return atual;
}
export function resumoImperio(e) {
  const atual = nivelImperio(e);
  const proximo = NIVEIS_IMPERIO[atual.nivel + 1] || null;
  const marcoAtual = marcoFazenda(e);
  const andaresAtual = e?.clicker?.andares || 0;
  const vipAtual = Boolean(e?.clicker?.vip);
  if (!proximo) {
    return { atual, proximo: null, marcoAtual, andaresAtual, vipAtual, okFazenda: true, okCassino: true, faltaFazenda: false, faltaCassino: false };
  }
  const okFazenda = marcoAtual >= proximo.marco;
  const okCassino = andaresAtual >= proximo.andares && (!proximo.vip || vipAtual);
  return {
    atual, proximo, marcoAtual, andaresAtual, vipAtual,
    okFazenda, okCassino,
    faltaFazenda: !okFazenda,
    faltaCassino: !okCassino,
  };
}
export function bonusFazendaCambio(e) {
  const m = Math.max(0, marcoFazenda(e) - 1);
  const maestrias = Object.keys(FABRICAS).reduce((t, f) => t + nivelMaestria(e, f), 0);
  return m * CK.CAMBIO.marcoFazenda + maestrias * CK.CAMBIO.maestriaPorEstrela;
}

// 4) Patrocínios em F$: buffs pagos com F$ do cassino que turbinam a Fazenda (2h de duração, 4h de recarga).
// Crescimento sublinear em relação ao F$/s base (fps^0,84): sobe bem mais devagar que seu faturamento,
// então evoluir o cassino torna os patrocínios cada vez mais fáceis de manter (o controle é a recarga de 4h).
export const PATROCINIOS = {
  colheita: { id: 'colheita', nome: 'Festival da Colheita',     desc: '-25% no tempo das culturas por 2h',                piso: 1500,  ref: 15, exp: 0.84, dura: 2 * HORA, cooldown: 4 * HORA },
  fabricas: { id: 'fabricas', nome: 'Turno Extra nas Fábricas', desc: '-25% no tempo de produção nas fábricas por 2h',    piso: 4000,  ref: 15, exp: 0.84, dura: 2 * HORA, cooldown: 4 * HORA },
  feira:    { id: 'feira',    nome: 'Feira VIP',                desc: '+30% de coins no Balcão e nas Cargas por 2h',      piso: 9000,  ref: 15, exp: 0.84, dura: 2 * HORA, cooldown: 4 * HORA },
  ministro: { id: 'ministro', nome: 'Bônus de Expediente',      desc: '+4h de Fazendeiro/Tratador (e Ministro se ativo)', piso: 16000, ref: 15, exp: 0.84, dura: 4 * HORA, cooldown: 4 * HORA },
};
// Micro-sinergia Dia 1+: interações ativas na Fazenda aquecem a alavanca do Cassino (×2 por até 3 min).
export const ALAVANCA_QUENTE_MAX = 3 * MIN;
export function ativarAlavancaQuente(e, segs, agora) {
  if (!e?.clicker || !(segs > 0) || agora == null) return 0;
  const base = Math.max(agora, e.alavancaQuenteAte || 0);
  e.alavancaQuenteAte = Math.min(agora + ALAVANCA_QUENTE_MAX + arvore(e, 'quente') * MIN, base + segs * 1000);
  return e.alavancaQuenteAte;
}
export function alavancaQuenteRestante(e, agora) {
  return e?.alavancaQuenteAte && agora < e.alavancaQuenteAte ? e.alavancaQuenteAte - agora : 0;
}

// Tutorial (cassino-tutorial.js): o passo a passo é todo da tela. Aqui fica só o que mexe na conta: a ajuda de
// custo (uma por temporada), o adubo que deixa a primeira plantação pronta e as dicas que a pessoa já viu.
export const TUTORIAL = { premioF: 1850, premioCoins: 650, vales: 2 };
export const novoTutorial = () => ({ visto: false, premio: false, adubo: false, semDicas: false, dicas: [] });
export const patrocinioAtivo = (e, id, agora) => Boolean(agora != null && e?.patrocinios?.[id]?.ate && agora < e.patrocinios[id].ate);
// O preço em F$ segue a melhor produção das últimas 24 h: esvaziar o cardápio na hora de pagar não dá desconto.
const PICO_DURA = 24 * HORA;
function anotarPicoFps(e, agora) {
  if (!e.clicker) return;
  const fps = CK.fpsBase(e.clicker, ctxClicker(e, agora));
  if (!e.picoFps || fps >= e.picoFps.fps || agora - e.picoFps.em > PICO_DURA) e.picoFps = { fps, em: agora };
}
const fpsDoPreco = (e, agora) => Math.max(CK.fpsBase(e.clicker, ctxClicker(e, agora)), e.picoFps && agora - e.picoFps.em <= PICO_DURA ? e.picoFps.fps : 0);
export function custoPatrocinio(e, id, agora = e?.ultimo || Date.now()) {
  const p = PATROCINIOS[id];
  if (!p || !e?.clicker) return 0;
  const fps = fpsDoPreco(e, agora);
  const bruto = p.piso * Math.max(1, fps / p.ref) ** p.exp * (1 - arvore(e, 'pechincha'));
  if (bruto < 1000) return Math.round(bruto / 50) * 50;
  const passo = 10 ** (Math.floor(Math.log10(bruto)) - 1);
  return Math.round(bruto / passo) * passo;
}
// Bônus do dia (6.1): com o Poker VIP comprado, 1 hora de produção em F$ vira um bônus dos slots, um por dia.
// Fica guardado até abrir, nos Portais ou nos Paraguaios, e não entra no ranking. A aposta é 1.000 porque
// com 5.000 ele sozinho dava uns 4 milhões de coins no mês (scripts/simular-temporada.mjs).
export const BONUS_DIA = { maquina: 'pokervip', horas: 1, aposta: 1000 };
export const bonusDiaLiberado = e => (e?.clicker?.maq?.[BONUS_DIA.maquina] || 0) > 0;
export const bonusDiaGuardado = e => Boolean(e?.bonusDia?.guardado);
export function custoBonusDia(e, agora = e?.ultimo || Date.now()) {
  const bruto = fpsDoPreco(e, agora) * 3600 * BONUS_DIA.horas;
  const passo = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, bruto))) - 1);
  return Math.max(1, Math.round(bruto / passo) * passo);
}
// O 7-7-7 da alavanca adianta a roça e as fábricas, mas só um a cada 30 s: clicar mais rápido não rende mais.
export const SETE_FAZENDA = { min: 2, espera: 30e3 };
export function avancarFazendaMinutos(e, minutos, agora) {
  const ms = minutos * MIN;
  if (!(ms > 0)) return 0;
  let afetados = 0;
  for (const c of e.canteiros || []) if (c && c.plantado + tempoCultura(e, c.cultura, agora) > agora) { c.plantado -= ms; afetados++; }
  for (const f of Object.values(e.fabricas || {})) {
    for (const p of f.fila || []) if (p.fim > agora) { p.fim = Math.max(agora, p.fim - ms); afetados++; }
  }
  return afetados;
}
export const FISCAL_SUBORNOS = ['cappuccino', 'vinho_art', 'tabua_frios'];
export function melhorPratoBaleia(e) {
  return Object.keys(COZINHA)
    .filter(k => tierCardapio(k).tier >= 3 && (e.despensa?.[k] || 0) >= 1)
    .sort((a, b) => (ITENS[b]?.valor || 0) - (ITENS[a]?.valor || 0))[0] || null;
}
export function melhorSubornoFiscal(e) {
  return FISCAL_SUBORNOS.find(k => (e.despensa?.[k] || 0) >= 1) || null;
}

// Temporada 2 (clicker): as máquinas faturam F$ (cassino-clicker.js) e não dão mais coins
// direto; coins vêm do câmbio e do bar. Fama, equipe, cardápio, harmonização e império mexem no F$ (ctxClicker).
export const famaTotal = e => Object.keys(FAMA).reduce((t, id) => t + nivelFama(e, id), 0);
export function ctxClicker(e, agora = e?.ultimo || Date.now()) {
  const h = harmonizacaoAtiva(e, agora);
  const harm = Object.fromEntries(CK.ANDARES.map(a => [a.id, h[a.id].bonus]));
  const imp = nivelImperio(e);
  return {
    fama: Object.fromEntries(Object.keys(FAMA).map(id => [id, nivelFama(e, id)])),
    gg: Boolean(e.funcionarios?.gg), ll: Boolean(e.funcionarios?.ll), cast: Boolean(e.funcionarios?.cast),
    cardapio: produtosNoBar(e).length + pratosNoBar(e).length,
    cardapioBonus: bonusCardapio(e),
    harm,
    imperioFps: imp.fps,
    bonusFazenda: bonusFazendaCambio(e) + arvore(e, 'cambio'),
    arvoreFps: arvore(e, 'fps'),
    arvoreAndar: { terreo: arvore(e, 'fps_terreo'), a1: arvore(e, 'fps_a1'), a2: arvore(e, 'fps_a2') },
    arvoreClique: 1 + arvore(e, 'clique'),
    arvoreEventos: arvore(e, 'eventos'),
    arvoreOffline: arvore(e, 'offline') * HORA,
    baleiaDura: 1 + arvore(e, 'baleia'),
    alavancaQuente: Boolean(e.alavancaQuenteAte && agora < e.alavancaQuenteAte),
    famaTotal: famaTotal(e),
    lenda: lendaTotal(e) * LENDA_BONUS,
    lugar: bonusLugar(e),
  };
}
// ---- Andares do prédio ----
// O térreo é o salão de sempre (e.maquinas = as mesas que estão nele). Os andares de cima
// reaproveitam todas as regras do salão: a "vista" é o estado com o layout, a decoração e as
// mesas daquele andar por cima (protótipo = o estado de verdade, então coins, níveis e equipe
// são os mesmos). Cada jogo mora no andar dele, e toda compra aparece: ou chega mais uma mesa
// (CK.mesasDe) ou as que estão lá trocam de material (CK.materialDe).
export const ANDARES_CIMA = CK.ANDARES.filter(a => a.id !== 'terreo').map(a => a.id);
export const ehAndar = id => ANDARES_CIMA.includes(id);
export function garantirAndares(e) {
  if (!e.clicker) return e;
  e.andaresMaq = e.andaresMaq && typeof e.andaresMaq === 'object' ? e.andaresMaq : {};
  e.andaresLayout = e.andaresLayout && typeof e.andaresLayout === 'object' ? e.andaresLayout : {};
  for (const k of Object.keys(e.andaresMaq)) if (!ehAndar(k)) delete e.andaresMaq[k];
  // nada fora do andar certo nem além do que as compras dão
  for (const [andar, q] of [['terreo', e.maquinas], ...Object.entries(e.andaresMaq)]) {
    for (const [t, n] of Object.entries(q)) {
      const max = CK.MAQ[t] && CK.andarDe(t) === andar ? CK.mesasDe(t, e.clicker.maq[t] || 0) : 0;
      if (!max || !(n > 0)) delete q[t]; else if (n > max || !Number.isSafeInteger(n)) q[t] = max;
    }
    // e a peça some do chão junto
    const chao = (andar === 'terreo' ? e.layout : e.andaresLayout[andar]) || {};
    for (const t of Object.keys(chao)) if ((CK.MAQ[t] || MAQUINAS[t]) && !q[t]) delete chao[t];
  }
  return e;
}
const mesasNoAndar = (e, andar) => (andar === 'terreo' ? e.maquinas : e.andaresMaq?.[andar]) || {};
// Mesas que ainda não couberam no salão (o jogo rende igual; é só abrir espaço).
export const semLugar = (e, id) => Math.max(0, CK.mesasDe(id, e.clicker?.maq[id] || 0) - (mesasNoAndar(e, CK.andarDe(id))[id] || 0));
// Põe no salão as mesas que faltam. Quem arrumou do seu jeito não tem nada tirado do lugar (se não
// couber, fica pra depois); quem nunca mexeu ganha a planta do andar refeita com as mesas novas.
export function porMesas(e, refazer = null) {
  for (const { id: andar } of CK.andaresAbertos(e.clicker)) {
    const jogos = CK.jogosDo(andar), faltam = jogos.filter(id => semLugar(e, id));
    if (!faltam.length && !refazer?.has(andar)) continue;
    const v = andar === 'terreo' ? e : vistaAndar(e, andar);
    if (refazer ? refazer.has(andar) : naPlanta(v)) {
      const nova = plantaCheia(v, Object.fromEntries(jogos.map(id => [id, CK.mesasDe(id, e.clicker.maq[id] || 0)])));
      if (nova) {
        for (const id of Object.keys(DECOR_PECAS)) if (v.layout[id]) nova.layout[id] = v.layout[id]; // o enfeite fica onde está, se der
        v.layout = nova.layout;
        for (const id of jogos) if (nova.mesas[id]) v.maquinas[id] = nova.mesas[id]; else delete v.maquinas[id];
        garantirLayout(v);
        salvarAndar(e, v);
        continue;
      }
    }
    for (const tipo of faltam) for (let n = semLugar(e, tipo); n > 0; n--) {
      // a 1ª mesa entra até espremida; as outras só com corredor em volta
      const pos = lugarLivreNaGrade(areaSala(v), v.layout, PECAS, tipo, 'caca', v.maquinas[tipo] ? [2, 1] : [2, 1, 0]);
      if (!pos) break;
      (v.layout[tipo] ??= []).push(pos);
      v.maquinas[tipo] = (v.maquinas[tipo] || 0) + 1;
    }
    salvarAndar(e, v);
  }
  return e;
}

// ---- Lugar no salão: cada jogo tem um jeito de render mais ----
// folga: n células livres em volta · perto: até n células de uma dessas peças · turma: cada
// vizinha dessas a até n células conta · fila: coladas lado a lado · parede/porta: até n células.
export const REGRAS_LUGAR = {
  domino:    { tipo: 'turma', de: ['domino', 'truco'], n: 6, cada: 0.15, max: 0.3, dica: 'Perto de outras mesas de dominó ou truco' },
  truco:     { tipo: 'perto', de: ['bar'], n: 8, max: 0.3, dica: 'Perto do balcão' },
  sinuca:    { tipo: 'folga', n: 2, max: 0.3, dica: 'Espaço em volta pro taco' },
  caca:      { tipo: 'fila', cada: 0.1, max: 0.3, dica: 'Em fileira, um colado no outro' },
  vinte:     { tipo: 'parede', n: 2, max: 0.3, dica: 'Encostada na parede do fundo' },
  roleta:    { tipo: 'porta', n: 8, max: 0.3, dica: 'Perto da porta, pra chamar gente' },
  mesadados: { tipo: 'perto', de: ['bar', 'cavalos'], n: 6, max: 0.3, dica: 'Perto do bar ou da torcida dos cavalos' },
  cavalos:   { tipo: 'parede', n: 2, max: 0.3, dica: 'Telão na parede do fundo' },
  poker:     { tipo: 'folga', n: 4, max: 0.3, dica: 'No sossego, longe das outras mesas' },
  bacara:    { tipo: 'folga', n: 3, max: 0.3, dica: 'Bem espaçada das outras mesas' },
  roletavip: { tipo: 'folga', n: 3, max: 0.3, dica: 'Bem espaçada das outras mesas' },
  pokervip:  { tipo: 'folga', n: 3, max: 0.3, dica: 'Bem espaçada das outras mesas' },
};
// Células livres entre dois retângulos (0 = encostados), na horizontal ou na vertical, a maior.
const distancia = (a, b) => Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w, a.y - b.y - b.h, b.y - a.y - a.h);
// O bônus de cada mesa de um layout: [{ tipo, i, bonus }].
export function lugaresDe(e, layout) {
  const pecas = retangulosDe(layout, PECAS), jogos = pecas.filter(r => CK.MAQ[r.tipo]), { porta } = sala(e);
  return jogos.map(r => {
    const g = REGRAS_LUGAR[r.tipo], outras = pecas.filter(o => o !== r);
    let bonus = 0;
    if (g.tipo === 'folga') bonus = outras.some(o => (CK.MAQ[o.tipo] || (o.tipo === 'bar' && r.tipo === 'sinuca')) && distancia(r, o) < g.n) ? 0 : g.max;
    else if (g.tipo === 'perto') bonus = outras.some(o => g.de.includes(o.tipo) && distancia(r, o) <= g.n) ? g.max : 0;
    else if (g.tipo === 'turma') bonus = outras.filter(o => g.de.includes(o.tipo) && distancia(r, o) <= g.n).length * g.cada;
    else if (g.tipo === 'parede') bonus = r.y - PAREDE <= g.n ? g.max : 0;
    else if (g.tipo === 'porta') bonus = distancia(r, porta) <= g.n ? g.max : 0;
    else { // fila: anda pros dois lados enquanto houver outro colado na mesma linha
      const linha = outras.filter(o => o.tipo === r.tipo && o.y === r.y);
      let n = 0;
      for (let x = r.x + r.w, o; (o = linha.find(p => p.x === x)); x += o.w) n++;
      for (let x = r.x, o; (o = linha.find(p => p.x + p.w === x)); x = o.x) n++;
      bonus = n * g.cada;
    }
    return { tipo: r.tipo, i: r.i, bonus: Math.min(g.max, bonus) };
  });
}
// Média do bônus das mesas de cada jogo, somando no F$ dele (ctx.lugar). `troca` = { andar, layout }
// pra ver quanto daria com outra arrumação (enquanto arrasta).
export function bonusLugar(e, troca = null) {
  const lugar = {};
  if (!e.clicker) return lugar;
  for (const { id: andar } of CK.andaresAbertos(e.clicker)) {
    const layout = troca?.andar === andar ? troca.layout : andar === 'terreo' ? e.layout : e.andaresLayout?.[andar];
    const soma = {};
    for (const { tipo, bonus } of lugaresDe(e, layout)) { const s = soma[tipo] ??= [0, 0]; s[0] += bonus; s[1]++; }
    for (const [tipo, [b, n]] of Object.entries(soma)) lugar[tipo] = b / n;
  }
  return lugar;
}
export function vistaAndar(e, id) {
  if (!ehAndar(id)) return e;
  garantirDecoracao(e);
  const d = e.decoracao;
  d.andares = d.andares && typeof d.andares === 'object' ? d.andares : {};
  if (!d.andares[id]) d.andares[id] = novaDecoracao(id);
  const da = d.andares[id];
  if (!Object.hasOwn(CHAOS, da.chao)) da.chao = (DECOR_ANDAR[id] || DECOR_ANDAR.terreo).chao;
  if (!Object.hasOwn(PAREDES, da.parede)) da.parede = (DECOR_ANDAR[id] || DECOR_ANDAR.terreo).parede;
  e.andaresMaq ??= {}; e.andaresLayout ??= {};
  if (!e.andaresMaq[id]) e.andaresMaq[id] = {};
  const v = Object.create(e);
  Object.defineProperty(v, 'fichas', { get: () => e.fichas, set: x => { e.fichas = x; }, enumerable: true });
  v.andar = id; v.salao3 = true;
  v.decoracao = d.andares[id];
  v.layout = e.andaresLayout[id] || null;
  v.maquinas = e.andaresMaq[id];
  garantirLayout(v);
  e.andaresLayout[id] = v.layout;
  return v;
}
function salvarAndar(e, v) { if (v !== e && v.andar) e.andaresLayout[v.andar] = v.layout; }
const noAndar = (e, andar, f) => { const v = vistaAndar(e, andar); const r = f(v); salvarAndar(e, v); return r; };
// Dentro do avancar o clicker não muda: o movimento do cassino (que o bar usa) é calculado
// uma vez e guardado aqui (sem isso, 14 dias de avanço refaziam a conta dezenas de vezes por minuto).
let movimentoFixo = null;
export function movimentoCassino(e) {
  if (!e.clicker) return taxaBase(e);
  if (movimentoFixo?.e === e) return movimentoFixo.v;
  return CK.movimento(CK.fpsBase(e.clicker, ctxClicker(e)));
}
export function taxaBase(e) {
  if (e.clicker) return 0;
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
export function consumoBar(e) { return 4 + e.canteiros.length + movimentoCassino(e) / BAR_MOV; }
// Fichas por hora que o bar fatura vendendo o que tem no celeiro.
export function rendaBar(e) {
  const pedido = consumoBar(e);
  return produtosNoBar(e).reduce((t, c) => t + pedido * precoBar(e, c), 0) * multiplicadorGeral(e) * (1 + nivelImperio(e).bar);
}
// Fichas por hora: as máquinas mais as vendas do bar. Com "agora",
// conta também o bônus do dia.
export function taxaHora(e, agora) {
  const bId = agora != null ? bonusDoDia(agora, e)?.id : null;
  const bar = (rendaBar(e) + rendaCozinha(e)) * (bId === 'bar' ? 1.2 : 1);
  return taxaBase(e) * multiplicadorGeral(e) + bar;
}
// 5.2.8: o coin/h que aparece na tela é a média das próximas PREVISAO_HORAS se você não voltar,
// com as regras de verdade (prato vendendo menos, celeiro esvaziando, fazendeiro).
// A taxaHora é a deste minuto e continua valendo pro cofre, as gorjetas e as ajudas.
// bar = só o bar (colheita + cozinha), como a etiqueta do bar no salão.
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
  if (d !== e.dia) {
    e.dia = d; e.cliquesHoje = 0; e.visitasHoje = 0; e.ajudasHoje = {}; e.bausHoje = {};
    e.famaHoje = {}; e.gorjetasHoje = 0; e.valesHoje = 0; e.caixasHoje = 0;
    e.trocasValeHoje = {}; e.regadasDadasHoje = {}; e.regadasRecebidasHoje = 0; e.vilaDoacaoHoje = 0; e.aplausosHoje = 0;
    e.vendasSociaisHoje = {}; e.comprasSociaisHoje = {};
  }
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
  garantirCardapio(e);
  liberarGuardadas(e);
  if (e.clicker) {
    CK.garantirClicker(e, agora);
    CK.avancarClicker(e.clicker, agora, ctxClicker(e, agora), e.visto ?? e.ultimo);
    garantirAndares(e);
  }
  if (agora <= e.ultimo) return e;
  if (!e.clicker) return avancarMinutos(e, agora);
  movimentoFixo = { e, v: movimentoCassino(e) };
  try { return avancarMinutos(e, agora); } finally { movimentoFixo = null; }
}
function avancarMinutos(e, agora) {
  let t = e.ultimo;
  const fim = Math.min(agora, t + 14 * DIA);
  const fazAte = fazendeiroAte(e);
  const autoAte = Math.max(fazAte, e.ministro?.ate || 0);
  while (t < fim) {
    const passo = Math.min(MIN, fim - t);
    const h = passo / HORA;
    // Cassino: produção vai pro cofre até o limite de horas.
    const taxa = taxaHora(e, t);
    const limite = taxa * cofreHoras(e);
    const cheio = e.cofre >= limite;
    // Fast-forward: se o cofre já encheu e o fazendeiro/ministro já terminou o expediente, pula direto (evita 20k iterações ociosas).
    if (cheio && t > autoAte) {
      if (!e.niveis.bar || e.cofre >= limite * 1.25) break;
      t = Math.min(fim, t + HORA);
      continue;
    }
    if (!cheio) e.cofre = Math.min(limite, e.cofre + taxa * h);
    // Bar vende um pouco de cada produto (com o cofre cheio ele fecha e não gasta).
    if (e.niveis.bar && !cheio) {
      // só o que está no cardápio, até zerar (quem escolhe o que guardar é você)
      const gasto = consumoBar(e) * h, gastoPrato = porHoraCozinha(e) * h;
      const baixar = (v, q) => v - q < 0.01 ? 0 : v - q; // sem sobrar 0,0000001 de soma de minutos
      for (const c of produtosNoBar(e)) e.estoque[c] = baixar(e.estoque[c], gasto);
      for (const k of pratosNoBar(e)) {
        const antes = e.despensa[k] || 0;
        e.despensa[k] = baixar(antes, gastoPrato);
        const usado = antes - e.despensa[k];
        if (usado > 0 && e.artesanais?.[k]) consumirArtesanal(e, k, usado);
      }
    }
    t += passo;
    // Fazendeiro: colhe e replanta o que ficou pronto até as horas dele depois da sua
    // última visita (e.visto); depois disso a colheita espera você. O que não cabe no
    // celeiro vai pra feira e o dinheiro cai no cofre, mesmo acima do limite das máquinas.
    if (t <= autoAte) {
      const retomou = e.visto ?? e.ultimo;
      if (ministroAtivo(e, t)) operarMinistro(e, t); else devolverReceitasMestres(e);
      venderExcedente(e); // antes de recolher, pra sempre ter lugar
      if (e.niveis.tratador) tratar(e, t);
      if (e.niveis.coletor || Object.keys(e.especialistas || {}).length) coletarFabricasAuto(e, t);
      if (Object.keys(e.especialistas || {}).length) operarEspecialistas(e, t);
      if (nivel(e, 'fazendeiro') > 0 || ministroAtivo(e, t)) e.canteiros.forEach(cant => {
        if (!cant) return;
        const dur = tempoCultura(e, cant.cultura, t);
        while (cant.plantado + dur <= t) {
          const { sobra, saiu } = guardarColheita(e, cant.cultura, CULTURAS[cant.cultura].porcoes);
          if (sobra) e.cofre += sobra * precoVenda(cant.cultura);
          for (const [k, q] of Object.entries(saiu)) e.cofre += q * precoVenda(k);
          const pronto = cant.plantado + dur;
          contarStat(e, 'colheitas', 1);
          e.autoColheitas = (e.autoColheitas || 0) + 1;
          tentarDropMaterial(e, pronto, 0.02, false, 'auto', DROP_COOLDOWN_AUTO);
          cant.plantado = pronto < retomou ? retomou : pronto;
          replantar(cant);
        }
      });
    }
  }
  if (!ministroAtivo(e, agora)) devolverReceitasMestres(e);
  venderExcedente(e);
  e.ultimo = agora;
  virarDia(e, agora);
  garantirBalcao(e, agora);
  garantirCarga(e, agora);
  garantirBanquete(e, agora);
  avancarBarracaNpc(e, agora);
  apararArtesanais(e);
  const mAtual = marcoFazenda(e);
  if (mAtual > (e.marcoMax || 1)) e.marcoMax = mAtual;
  anotarPicoFps(e, agora);
  return e;
}

// ---- Despenseiro: o dono põe um limite por item e o que passar vai pra feira ----
// Tirado do jogo por enquanto (31/12/2026): quem cuida da despensa é o Ministro. Pra voltar, ligar aqui
// e pôr o nome dele de novo no `libera` do Marco 3.
export const LIGADO = { despenseiro: false };
// Quem já tinha contratado recebe o preço de volta. Devolve quanto vai pra carteira (o servidor é quem mexe nela).
export function tirarDespenseiro(e) {
  if (LIGADO.despenseiro || !e.niveis?.despenseiro) return 0;
  e.niveis.despenseiro = 0;
  delete e.limitesDespensa; delete e.vendasDespensa; // o que ele já vendeu continua na caixa, e sai com o cofre
  return MELHORIAS.despenseiro.custo[0];
}
export const LIMITES_DESPENSA = [0, 20, 40, 80, 150, 300]; // 0 = sem limite
export const RACAO_HORAS = 4; // ração que ninguém vende sozinho: 4 h de comida pros bichos
export function racaoPorHora(e, t) {
  let q = 0;
  for (const [tipo, b] of Object.entries(BICHOS)) q += (e.bichos?.[tipo]?.length || 0) * b.come * HORA / tempoBicho(e, tipo, t);
  return q;
}
export const reservaRacao = (e, t) => Math.ceil(racaoPorHora(e, t) * RACAO_HORAS);
// Milho que ainda falta virar ração pra fechar a reserva. O Ministro planta e guarda esse tanto.
const milhoPorRacao = () => RECEITAS.racao.pede.milho / RECEITAS.racao.faz;
const milhoDaRacao = (e, t) => Math.ceil(Math.max(0, reservaRacao(e, t) - quanto(e, 'racao')) * milhoPorRacao());
// O que a Carga e o Banquete ainda pedem do item: com limite menor que o pedido, ele nunca juntaria.
function pedidoAberto(e, k) {
  let q = 0;
  if (e.carga && e.carga.volta == null) for (const cx of e.carga.caixas || []) if (!cx.cheia && cx.item === k) q += cx.qtd;
  if (e.banquete && !e.banquete.entregue) for (const it of e.banquete.itens || []) if (it.item === k) q += Math.max(0, it.qtd - (it.entregue || 0));
  return q;
}
// Quanto o despenseiro segura de verdade (o limite, a ração dos bichos e o que foi pedido).
export const seguraDespensa = (e, k, t = e.ultimo) => Math.max(e.limitesDespensa?.[k] || 0, k === 'racao' ? reservaRacao(e, t) : 0, pedidoAberto(e, k));
// O dinheiro fica numa caixa à parte: no cofre ele tomaria o lugar da renda das máquinas e fecharia o bar.
function venderExcedente(e) {
  if (!e.niveis?.despenseiro || !e.despensa) return;
  for (const [k, lim] of Object.entries(e.limitesDespensa || {})) {
    if (!lim || !ITENS[k] || !((e.despensa[k] || 0) >= lim + 1)) continue;
    const q = Math.floor(e.despensa[k] - seguraDespensa(e, k));
    if (q <= 0) continue;
    e.despensa[k] -= q;
    const valor = q * ITENS[k].valor * VENDA_DIRETA;
    e.caixaDespensa = (e.caixaDespensa || 0) + valor;
    const log = (e.vendasDespensa ??= { qtd: 0, coins: 0 });
    log.qtd += q; log.coins += valor;
  }
}

// Tratador: recolhe o que ficou pronto (se couber na despensa) e dá ração a quem tem fome.
function tratar(e, t) {
  for (const [tipo, b] of Object.entries(BICHOS)) for (const bicho of e.bichos?.[tipo] || []) {
    if (bichoPronto(bicho, tipo, t, e) && livreDespensa(e) >= qtdBicho(tipo, e)) {
      guardar(e, b.da, qtdBicho(tipo, e));
      bicho.comeu = null;
      contarStat(e, 'bichos', 1);
      tentarDropMaterial(e, t, 0.025, false, 'auto', DROP_COOLDOWN_AUTO);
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
    const caixa = Math.floor((e.caixaDespensa || 0) + 1e-6), doCofre = Math.floor(e.cofre + 1e-6); // soma de minutos deixa 5,9999…
    const v = doCofre + caixa;
    if (v < 1) return { ok: false, erro: 'O cofre está vazio.' };
    e.cofre -= doCofre; ganhar(e, v);
    if (caixa) e.caixaDespensa -= caixa;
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
    const drop = tentarDropMaterial(e, agora, 0.10);
    contarStat(e, 'colheitas', 1);
    ativarAlavancaQuente(e, 30, agora);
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
    const blq = erroMarco(e, 'cultura', cultura);
    if (blq) return { ok: false, erro: blq };
    if (e.fichas < c.desbloqueio) return { ok: false, erro: 'Coins insuficientes.' };
    e.fichas -= c.desbloqueio; e.culturas[cultura] = true;
    return { ok: true };
  },
  comprarMaquina(e, id) {
    const m = MAQUINAS[id];
    if (!m) return { ok: false, erro: '?' };
    if (e.clicker) return { ok: false, erro: 'As máquinas agora são compradas com F$.' };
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
    if (e.clicker) return { ok: false, erro: 'As máquinas do clicker não são vendidas.' };
    const v = valorVendaMaquina(e, id);
    if (v == null) return { ok: false, erro: 'Você não tem essa máquina.' };
    e.maquinas[id]--; e.fichas += v;
    garantirLayout(e);
    return { ok: true, valor: v };
  },
  melhorar(e, id) {
    const c = custoMelhoria(e, id);
    if (c == null) return { ok: false, erro: 'Já está no máximo.' };
    if (id === 'despenseiro' && !LIGADO.despenseiro) return { ok: false, erro: 'O Despenseiro saiu por enquanto. O Ministro cuida da despensa.' };
    const blq = erroMarco(e, 'melhoria', id);
    if (blq) return { ok: false, erro: blq };
    if (id === 'moinho' && !e.fabricas?.moinho) return { ok: false, erro: 'Construa o moinho primeiro.' };
    if (id === 'tratador' && !e.niveis.fazendeiro) return { ok: false, erro: 'Contrate o Fazendeiro primeiro.' };
    if (id === 'coletor' && !e.niveis.tratador) return { ok: false, erro: 'Contrate o Tratador primeiro.' };
    const nCampoAntes = canteirosCampo(e);
    const precisaNovoBloco = id === 'horta' || (id === 'canteiros' && blocosCampo(nCampoAntes + 1) > blocosCampo(nCampoAntes));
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
      e.canteiros.splice(nCampoAntes, 0, null);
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
  // Árvore das estrelas: paga em estrelas, não em coins.
  legado(e, id) {
    const c = custoLegado(e, id);
    if (c == null) return { ok: false, erro: 'Você já aprendeu.' };
    const trava = travaLegado(e, id);
    if (trava) return { ok: false, erro: trava };
    if (e.estrelas < c) return { ok: false, erro: 'Estrelas insuficientes.' };
    const nCampo = canteirosCampo(e);
    if (blocosCampo(nCampo + (LEGADO[id].da?.canteiros || 0)) > blocosCampo(nCampo)
      && !lugarLivreFazenda(e, 'campo') && !cabeComCompactacaoFazenda(e, 'campo')) return { ok: false, erro: 'Sem espaço na fazenda. Amplie o terreno na Loja!' };
    e.estrelas -= c; e.legado = { ...e.legado, [id]: 1 };
    aplicarLegado(e); garantirLayout(e);
    if (e.fazendaLayout) garantirFazendaLayout(e);
    return { ok: true };
  },
  // Replantar: na próxima virada a árvore volta vazia com todas as estrelas no bolso. Só na virada,
  // senão dava pra pegar os canteiros e o celeiro, devolver e gastar as mesmas estrelas em outra coisa.
  replantar(e, ligar) {
    if (ligar) e.replantar = true; else delete e.replantar;
    return { ok: true, replantar: Boolean(ligar) };
  },
  contratar(e, id) {
    const f = FUNCIONARIOS[id];
    if (!f || e.funcionarios[id]) return { ok: false, erro: 'Já contratado.' };
    if (e.fichas < f.custo) return { ok: false, erro: 'Coins insuficientes.' };
    e.fichas -= f.custo; e.funcionarios[id] = true;
    return { ok: true };
  },
  // Salva o layout completo da fazenda de uma vez (modo rascunho): só valida ao confirmar.
  salvarLayoutFazenda(e, novoLayout) {
    garantirFazendaLayout(e);
    if (!novoLayout || typeof novoLayout !== 'object' || Array.isArray(novoLayout)) {
      return { ok: false, erro: 'Layout inválido.' };
    }
    const q = quantasPecasFazenda(e);
    const limpo = {};
    for (const tipo of Object.keys(novoLayout)) {
      if (!Object.hasOwn(PECAS_FAZENDA, tipo)) return { ok: false, erro: 'Construção desconhecida no layout.' };
    }
    for (const tipo of Object.keys(PECAS_FAZENDA)) {
      const alvo = q[tipo] || 0;
      const lista = Array.isArray(novoLayout[tipo]) ? novoLayout[tipo] : [];
      if (lista.length !== alvo) return { ok: false, erro: 'O layout não bate com as construções atuais da fazenda.' };
      if (!alvo) { limpo[tipo] = []; continue; }
      limpo[tipo] = [];
      for (const pos of lista) {
        if (!Array.isArray(pos) || pos.length < 2 || !Number.isInteger(pos[0]) || !Number.isInteger(pos[1])) {
          return { ok: false, erro: 'Posição inválida no layout.' };
        }
        limpo[tipo].push([pos[0], pos[1]]);
      }
    }
    if (conflitosLayoutFazenda(e, limpo).size > 0) {
      return { ok: false, erro: 'Ainda há peças sobrepostas ou fora do terreno.' };
    }
    e.fazendaLayout = limpo;
    return { ok: true };
  },
  // Salva o layout completo de um andar do salão de uma vez (modo rascunho): só valida ao confirmar.
  salvarLayoutSalao(e, novoLayout, andar = null) {
    if (ehAndar(andar)) return noAndar(e, andar, v => acoes.salvarLayoutSalao(v, novoLayout));
    garantirLayout(e);
    if (!novoLayout || typeof novoLayout !== 'object' || Array.isArray(novoLayout)) {
      return { ok: false, erro: 'Layout inválido.' };
    }
    const q = quantasPecas(e);
    const limpo = {};
    for (const tipo of Object.keys(novoLayout)) {
      if (!Object.hasOwn(PECAS, tipo)) return { ok: false, erro: 'Peça desconhecida no layout.' };
    }
    for (const tipo of Object.keys(PECAS)) {
      const alvo = q[tipo] || 0;
      const lista = Array.isArray(novoLayout[tipo]) ? novoLayout[tipo] : [];
      if (lista.length !== alvo) return { ok: false, erro: 'O layout não bate com as peças atuais deste andar.' };
      if (!alvo) continue;
      limpo[tipo] = [];
      for (const pos of lista) {
        if (!Array.isArray(pos) || pos.length < 2 || !Number.isInteger(pos[0]) || !Number.isInteger(pos[1])) {
          return { ok: false, erro: 'Posição inválida no layout.' };
        }
        const g = giroValido(PECAS[tipo], pos[2] ?? 0);
        limpo[tipo].push(g ? [pos[0], pos[1], g] : [pos[0], pos[1]]);
      }
    }
    if (conflitosLayoutSalao(e, limpo).size > 0) {
      return { ok: false, erro: 'Ainda há peças sobrepostas, na porta ou fora do salão.' };
    }
    e.layout = limpo;
    return { ok: true };
  },
  // Arrastar uma peça no modo de editar o salão ou a fazenda.
  mover(e, tipo, i, x, y, mapa = 'cassino', andar = null) {
    if (mapa !== 'fazenda' && ehAndar(andar)) return noAndar(e, andar, v => acoes.mover(v, tipo, i, x, y));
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
  girar(e, tipo, i, andar = null) {
    if (ehAndar(andar)) return noAndar(e, andar, v => acoes.girar(v, tipo, i));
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
  decoracao(e, categoria, id, andar = null) {
    if (ehAndar(andar)) return noAndar(e, andar, v => acoes.decoracao(v, categoria, id));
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
  removerDecoracao(e, id, andar = null) {
    if (ehAndar(andar)) return noAndar(e, andar, v => acoes.removerDecoracao(v, id));
    garantirDecoracao(e);
    if (!Object.hasOwn(DECOR_PECAS, id)) return { ok: false, erro: 'Decoração desconhecida.' };
    if (!(e.decoracao.pecas[id] > 0)) return { ok: false, erro: 'Você não tem essa decoração.' };
    const valor = valorRemoverDecoracao(id);
    e.decoracao.pecas[id]--;
    e.fichas += valor;
    garantirLayout(e);
    return { ok: true, valor };
  },
  // Cardápio do bar: a lista toda de uma vez (na ordem que aparece), até as vagas.
  cardapio(e, lista) {
    if (!e.niveis.bar) return { ok: false, erro: 'Abra o bar primeiro.' };
    if (!Array.isArray(lista) || lista.some(id => typeof id !== 'string' || !ehDoCardapio(id))) return { ok: false, erro: 'Item desconhecido.' };
    const nova = [...new Set(lista)];
    if (nova.length > vagasCardapio(e)) return { ok: false, erro: `O cardápio tem ${vagasCardapio(e)} vagas.` };
    for (const id of nova) {
      if (Object.hasOwn(CULTURAS, id) && !e.culturas[id]) return { ok: false, erro: 'Você ainda não planta isso.' };
    }
    e.cardapio = nova;
    return { ok: true };
  },
  // Alavanca: vale 30 s de produção (mínimo 1), até CLIQUES_DIA por dia (só no cassino antigo).
  clicar(e, agora) {
    if (e.clicker) return acoes.clicker(e, 'cliques', [1], agora);
    virarDia(e, agora);
    e.cliquesRecentes = e.cliquesRecentes.filter(t => agora - t < 1000);
    if (e.cliquesRecentes.length >= CLIQUES_POR_SEGUNDO) return { ok: false, erro: 'Calma!' };
    if (e.cliquesHoje >= CLIQUES_DIA) return { ok: false, erro: 'A alavanca esfriou. Volta amanhã.' };
    e.cliquesRecentes.push(agora); e.cliquesHoje++;
    const v = Math.max(1, Math.floor(taxaHora(e, agora) / 120 * (e.funcionarios.cast ? 2 : 1)));
    ganhar(e, v);
    return { ok: true, valor: v };
  },
  // Clicker: op = comprar(id, qtd|'max') | andar() | melhoria(id) | gerente(id) | cliques(n)
  // | evento(id) | cambio(). Só o câmbio mexe na carteira (coins como ganho da temporada).
  clicker(e, op, args, agora) {
    if (!e.clicker || !Object.hasOwn(CK.acoesClicker, op)) return { ok: false, erro: '?' };
    const c = CK.garantirClicker(e, agora);
    const ctx = ctxClicker(e, agora);
    CK.avancarClicker(c, agora, ctx, agora);
    let r;
    if (op === 'comprar') {
      r = CK.acoesClicker.comprar(c, args[0], args[1]);
      if (r.ok) porMesas(e);
    } else if (op === 'cliques') {
      r = CK.acoesClicker.cliques(c, args[0], ctx, agora);
      // Só conta (e só gasta a espera) quando tem alguma coisa crescendo ou produzindo.
      if (r.ok && r.setes > 0 && agora >= (e.seteFazendaAte || 0) && avancarFazendaMinutos(e, SETE_FAZENDA.min, agora)) {
        e.seteFazendaAte = agora + SETE_FAZENDA.espera;
        r.fazendaMin = SETE_FAZENDA.min;
      }
    } else if (op === 'evento') {
      const idEv = args[0], pratoArg = args[1] || null;
      const ehTeste = Boolean(c.eventoTeste && c.eventoTeste.id === idEv);
      const evPrev = Number.isSafeInteger(idEv) ? (ehTeste ? c.eventoTeste : CK.sorteioEvento(c, idEv)) : null;
      let opts = null, pratoServido = null, coinsPrato = 0;
      if (evPrev?.tipo === 'baleia' && pratoArg) {
        const k = pratoArg === 'auto' ? melhorPratoBaleia(e) : pratoArg;
        if (k && Object.hasOwn(COZINHA, k) && tierCardapio(k).tier >= 3 && (e.despensa?.[k] || 0) >= 1) {
          pratoServido = k;
          opts = { baleiaMult: CK.EVENTOS.baleia.comPrato };
        }
      } else if (evPrev?.tipo === 'fiscal' && pratoArg) {
        const k = pratoArg === 'auto' ? melhorSubornoFiscal(e) : pratoArg;
        if (k && FISCAL_SUBORNOS.includes(k) && (e.despensa?.[k] || 0) >= 1) {
          pratoServido = k;
          opts = { jeitinhoChance: CK.EVENTOS.fiscal.comAgrado };
        }
      }
      r = CK.acoesClicker.evento(c, idEv, ctx, agora, opts);
      if (r.ok) {
        if (pratoServido) {
          tirar(e, pratoServido, 1);
          r.pratoServido = pratoServido;
          if (r.tipo === 'baleia') {
            coinsPrato = Math.round((ITENS[pratoServido]?.valor || 0) * 3);
            ganhar(e, coinsPrato);
            r.coinsPrato = coinsPrato;
          }
          if (temNoiteLotada(e, agora)) {
            // segue os prêmios do dia: acabou os inteiros, vale 1/10 (senão quem atende o dia todo ganhava 5 h de turbo)
            r.turboNoite = NOITE_LOTADA_TURBO_MIN * (r.menor ? CK.EVENTO_MENOR : 1);
            e.turboAte = Math.max(agora, e.turboAte || 0) + r.turboNoite * MIN;
          }
        }
        if (r.tipo === 'fiado' || r.tipo === 'trapaceiro') {
          avancarFazendaMinutos(e, 5, agora);
          r.fazendaMin = 5;
        }
      }
    } else if (op === 'cambio') {
      r = CK.acoesClicker.cambio(c, diaDe(agora), ctx);
      if (r.ok) ganhar(e, r.coins);
    } else if (op === 'andar') r = CK.acoesClicker.andar(c);
    else r = CK.acoesClicker[op](c, args[0]);
    return r;
  },
  patrocinio(e, id, agora) {
    const p = PATROCINIOS[id];
    if (!p || !e.clicker) return { ok: false, erro: 'Patrocínio inválido.' };
    const c = CK.garantirClicker(e, agora);
    const ctx = ctxClicker(e, agora);
    CK.avancarClicker(c, agora, ctx, agora);
    e.patrocinios ??= {};
    const atual = e.patrocinios[id];
    if (atual?.prox && agora < atual.prox) return { ok: false, erro: 'Patrocínio em recarga. Aguarde um pouco.' };
    const custo = custoPatrocinio(e, id, agora);
    if (c.fat < custo) return { ok: false, erro: 'F$ insuficiente.' };
    c.fat -= custo;
    // o Tadeu estica só os de 2 h (o Bônus de Expediente já dá as horas de uma vez)
    const dura = p.dura < p.cooldown && arvore(e, 'padrinho') ? p.dura + arvore(e, 'padrinho') * MIN : p.dura;
    e.patrocinios[id] = { ate: agora + dura, prox: agora + p.cooldown };
    if (id === 'ministro') {
      if (nivel(e, 'fazendeiro') > 0) e.fazendeiroBonusAte = Math.max(fazendeiroAte(e), agora) + 4 * HORA;
      if (ministroAtivo(e, agora)) e.ministro.ate += 4 * HORA;
    }
    return { ok: true, id, custo, ate: e.patrocinios[id].ate, prox: e.patrocinios[id].prox };
  },
  importarDegustacao(e, andarId, agora, { escasso = false } = {}) {
    if (!e.clicker) return { ok: false, erro: 'Cassino não iniciado.' };
    if (!CK.ANDARES.some(a => a.id === andarId)) return { ok: false, erro: 'Andar inválido.' };
    if (!andarAbertoPara(e, andarId)) return { ok: false, erro: 'Abra esse andar primeiro.' };
    const harm = harmonizacaoAtiva(e, agora);
    const estrela = harm[andarId]?.estrela;
    if (!estrela) return { ok: false, erro: 'Sem Prato Estrela disponível.' };
    const ativoMaitre = contratoMaitreAtivo(e, andarId, agora, estrela);
    if (ativoMaitre) return { ok: false, erro: 'Contrato do Maitre já está ativo nesse andar.' };
    const c = CK.garantirClicker(e, agora);
    const ctx = ctxClicker(e, agora);
    CK.avancarClicker(c, agora, ctx, agora);
    const custo = custoImportacaoMaitre(e, agora, { escasso });
    if (c.fat < custo) return { ok: false, erro: 'F$ insuficiente.' };
    c.fat -= custo;
    const ate = agora + IMPORTACAO_MAITRE.dura;
    e.importacaoMaitre ??= {};
    e.importacaoMaitre[andarId] = { item: estrela, ate };
    return { ok: true, andarId, item: estrela, dura: IMPORTACAO_MAITRE.dura, custo, escasso: Boolean(escasso), ate, prox: ate };
  },
  bonusDia(e, agora) {
    if (!e.clicker || !bonusDiaLiberado(e)) return { ok: false, erro: `Libera com a primeira mesa de ${CK.MAQ[BONUS_DIA.maquina].nome}.` };
    if (bonusDiaGuardado(e)) return { ok: false, erro: 'Você já tem um bônus guardado: abra nos Portais ou nos Paraguaios.' };
    if (e.bonusDia?.dia === diaDe(agora)) return { ok: false, erro: 'O bônus de hoje já foi. Amanhã tem outro.' };
    const c = CK.garantirClicker(e, agora);
    CK.avancarClicker(c, agora, ctxClicker(e, agora), agora);
    const custo = custoBonusDia(e, agora);
    if (c.fat < custo) return { ok: false, erro: 'F$ insuficiente.' };
    c.fat -= custo;
    e.bonusDia = { dia: diaDe(agora), guardado: true };
    return { ok: true, custo };
  },
  tutorial(e, op, id, agora) {
    const tut = e.tutorial ??= novoTutorial();
    if (op === 'dica') { // a tela já mostrou essa
      if (typeof id !== 'string' || !/^[a-z]{2,16}$/.test(id)) return { ok: false, erro: 'Dica inválida.' };
      if (!tut.dicas.includes(id) && tut.dicas.length < 60) tut.dicas.push(id);
      return { ok: true };
    }
    if (op === 'dicas') { tut.semDicas = !tut.semDicas; return { ok: true, semDicas: tut.semDicas }; }
    if (op === 'adubo') { // só no primeiro tutorial, uma vez
      if (tut.adubo || tut.visto) return { ok: true, prontos: 0 };
      tut.adubo = true;
      let prontos = 0;
      for (const c of e.canteiros) if (c) { c.plantado = Math.min(c.plantado, agora - tempoCultura(e, c.cultura, agora)); prontos++; }
      return { ok: true, prontos };
    }
    if (op !== 'fim' && op !== 'pular') return { ok: false, erro: 'Ação inválida.' };
    tut.visto = true;
    if (tut.premio) return { ok: true }; // já terminou em outra janela
    if (op === 'pular') tut.semDicas = true; // quem já sabe jogar não quer dica pulando na tela
    tut.premio = true;
    if (e.clicker) { CK.receber(e.clicker, TUTORIAL.premioF); CK.conferirConquistas(e.clicker); }
    ganhar(e, TUTORIAL.premioCoins);
    e.vales = (e.vales || 0) + TUTORIAL.vales;
    return { ok: true, ...TUTORIAL };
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
    const vales = darVales(e, 1 + (bonusDoDia(agora)?.id === 'solidario' ? 1 : 0), agora);
    return { ok: true, valor: v, vales };
  },
};
// Arrumou, tirou enfeite ou ampliou: as mesas que estavam sem lugar tentam entrar.
for (const nome of ['mover', 'girar', 'removerDecoracao', 'melhorar']) {
  const original = acoes[nome];
  acoes[nome] = (e, ...args) => {
    // sala maior: os andares que a pessoa nunca arrumou se espalham pelo espaço novo
    const refazer = nome === 'melhorar' && args[0] === 'salao' && e.clicker
      ? new Set(CK.andaresAbertos(e.clicker).map(a => a.id).filter(a => naPlanta(a === 'terreo' ? e : vistaAndar(e, a)))) : null;
    const r = original(e, ...args);
    if (r.ok && e.clicker && !e.andar) porMesas(e, refazer);
    return r;
  };
}

// Estrelas da temporada: 1 pra todo mundo, 2 com um dos lados no máximo (cassino ou
// fazenda) e 3 com os dois. Os lados custam parecido (~230 mil e ~255 mil), então
// especializar vale tanto num quanto no outro.
// Teto de 8 por temporada (1 base, 2 dos lados, Marco 5, 30 conquistas, Vila e 2 do faturamento): fazendo
// tudo, todo mês, a árvore leva umas 10 temporadas; o combinado com o dono é nunca menos de 6.
export const ESTRELAS_TETO = 8;
export const ESTRELAS_MAXIMO = 3, ESTRELAS_LADO = 2, ESTRELAS_BASE = 1;
// Melhorias que ficam no salão; melhorias opcionais de conforto/expansão não travam a estrela.
const MELHORIAS_CASSINO = new Set(['salao', 'cofre', 'bar', 'cardapio']);
const MELHORIAS_OPCIONAIS = new Set(['terreno', 'barraca', 'coletor', 'horta', 'despenseiro']);
export function faltamPorLado(e) {
  let cassino = 0, fazenda = 0;
  // Clicker: o lado do cassino pede o prédio inteiro (andares e Sala VIP) e 1 máquina de cada.
  if (e.clicker) cassino += CK.IDS.filter(id => !(e.clicker.maq[id] > 0)).length + (CK.COMUNS - e.clicker.andares) + (e.clicker.vip ? 0 : 1);
  else for (const [id, m] of Object.entries(MAQUINAS)) cassino += m.max - e.maquinas[id];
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
export const CONQUISTAS_META_ESTRELA = 30;
export function estrelasGanhas(e) {
  const f = faltamPorLado(e);
  const conqs = Object.keys(e.conquistas || {}).length;
  return Math.max(e.estrelasGarantidas || 0, ESTRELAS_BASE
    + (f.cassino === 0 ? 1 : 0)
    + (f.fazenda === 0 ? 1 : 0)
    + (marcoFazenda(e) >= 5 ? 1 : 0)
    + (conqs >= CONQUISTAS_META_ESTRELA ? 1 : 0)
    + ((e.vilaNivel || 0) >= 5 && (e.vilaPontos || 0) >= VILA_MIN_ESTRELA ? 1 : 0)
    + CK.estrelasFaturamento(e.clicker));
}
export function liberarGuardadas(e) {
  if (!e.sementesGuardadas) return;
  const marco = marcoFazenda(e);
  for (const id of Object.keys(e.sementesGuardadas)) {
    if (marcoNecessario('cultura', id) > marco) continue;
    if (Object.hasOwn(CULTURAS, id)) e.culturas[id] = true;
    delete e.sementesGuardadas[id];
  }
  if (!Object.keys(e.sementesGuardadas).length) delete e.sementesGuardadas;
}
export function fimTemporada(e, agora) {
  const novas = estrelasGanhas(e);
  const devolvidas = e.replantar ? estrelasNaArvore(e) : 0;
  const estado = novoEstado(agora, e.estrelas + novas + devolvidas, e.temporada + 1, e.replantar ? {} : e.legado);
  // Banco de sementes: o que já era seu fica guardado e volta sem pagar quando chegar o Marco dela.
  if (legado(e, 'sementes')) {
    estado[e.replantar ? 'sementesReplante' : 'sementesGuardadas'] = { ...e.sementesGuardadas, ...e.culturas };
    liberarGuardadas(estado);
  } else if (e.sementesReplante) estado.sementesReplante = e.sementesReplante; // ainda não reaprendeu o Banco
  const mat = arvore(estado, 'materiais');
  if (mat) estado.materiais = Object.fromEntries(Object.keys(MATERIAIS).map(k => [k, mat]));
  // Preserva o perfil assimétrico como padrão (o servidor também rebalanceia entre jogadores).
  if (Array.isArray(e.perfilDrop) && e.perfilDrop.length === 3) estado.perfilDrop = [...e.perfilDrop];
  if (Number.isInteger(e.harmSeed)) estado.harmSeed = e.harmSeed >>> 0;
  // Temporada nova não repete o tutorial de quem já fez: só dá a ajuda de custo de novo.
  if (e.tutorial?.visto) estado.tutorial = { ...novoTutorial(), visto: true, semDicas: Boolean(e.tutorial.semDicas), dicas: [...(e.tutorial.dicas || [])] };
  return { novas, estado };
}
export function diaTemporada(e, agora) { return Math.floor((agora - e.inicio) / DIA) + 1; }

// O amigo que recebe a ajuda ganha meia hora da produção dele.
// Quem recebe ganha o mesmo que quem ajudou: metade da renda por hora de quem ajuda (5.2.3).
// Antes era metade da renda de quem recebe, e ajudar um amigo pequeno quase não fazia diferença.
export function receberAjuda(e, valor) {
  const v = Math.floor(Math.max(15, Math.floor(Number(valor) || 0)) * (1 + arvore(e, 'ajuda')));
  ganhar(e, v);
  return v;
}

// Só no servidor de teste: faz o tempo "ter passado" recuando todas as marcas.
export function recuarTempo(e, ms) {
  e.inicio -= ms; e.ultimo -= ms; if (e.visto != null) e.visto -= ms; if (e.presente != null) e.presente -= ms;
  for (const c of e.canteiros) if (c) c.plantado -= ms;
  for (const lista of Object.values(e.bichos || {})) for (const b of lista) if (b.comeu != null) b.comeu -= ms;
  for (const f of Object.values(e.fabricas || {})) for (const p of f.fila) p.fim -= ms;
  for (const v of e.balcao || []) { if (v.ate != null) v.ate -= ms; if (v.volta != null) v.volta -= ms; }
  for (const o of e.barraca || []) { if (o?.em != null) o.em -= ms; }
  if (e.carga) { if (e.carga.vence != null) e.carga.vence -= ms; if (e.carga.volta != null) e.carga.volta -= ms; if (e.carga.expressoAte != null) e.carga.expressoAte -= ms; }
  if (e.banquete) { if (e.banquete.vence != null) e.banquete.vence -= ms; if (e.banquete.volta != null) e.banquete.volta -= ms; }
  if (e.checkin?.ultimoDia != null && ms >= DIA) e.checkin.ultimoDia -= Math.floor(ms / DIA);
  if (e.pedidoProxEm != null) e.pedidoProxEm -= ms;
  if (e.bonusDia && ms >= DIA) e.bonusDia.dia -= Math.floor(ms / DIA);
  if (ms >= DIA) e.diasPuladosTeste = (e.diasPuladosTeste || 0) + Math.floor(ms / DIA);
  for (const a of e.arvores || []) if (a.pronto != null) a.pronto -= ms;
  if (e.turboAte != null) e.turboAte -= ms;
  if (e.ministro) {
    if (e.ministro.ate) e.ministro.ate -= ms;
    if (e.ministro.ultimoCiclo) e.ministro.ultimoCiclo -= ms;
  }
  if (e.dropAte != null) e.dropAte -= ms;
  if (e.dropAteCat) for (const k of Object.keys(e.dropAteCat)) e.dropAteCat[k] -= ms;
  if (e.barracaDestaque?.em != null) e.barracaDestaque.em -= ms;
  if (e.fazendeiroBonusAte != null) e.fazendeiroBonusAte -= ms;
  if (e.alavancaQuenteAte != null) e.alavancaQuenteAte -= ms;
  if (e.seteFazendaAte != null) e.seteFazendaAte -= ms;
  if (e.patrocinios) for (const p of Object.values(e.patrocinios)) { if (p.ate) p.ate -= ms; if (p.prox) p.prox -= ms; }
  if (e.importacaoMaitre) {
    for (const k of Object.keys(e.importacaoMaitre)) {
      const reg = e.importacaoMaitre[k];
      if (reg && typeof reg === 'object') reg.ate -= ms;
      else if (typeof reg === 'number') e.importacaoMaitre[k] = reg - ms;
    }
  }
  if (e.clicker) { e.clicker.ultimo -= ms; e.clicker.ultLote -= ms; for (const b of [e.clicker.buff, e.clicker.buffMao]) if (b) b.ate -= ms; if (e.clicker.fila) e.clicker.fila.ate -= ms; }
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
export const DROP_PESOS = [0.62, 0.30, 0.08]; // Comum, Médio, Raro (o raro é pra sair de troca com amigo)
// Tudo que a pessoa faz na própria fazenda divide o mesmo ritmo: 1 material a cada DROP_COOLDOWN, e o
// tempo longe junta até DROP_FOLGA (quem entra de vez em quando não perde pra quem fica colhendo o dia todo).
export const DROP_COOLDOWN = 30 * MIN;
export const DROP_FOLGA = 3;
export const DROP_COOLDOWN_AUTO = 90 * MIN;
export function perfilDropPadrao(e) {
  const s = Math.abs(Math.floor((e.inicio || 1) / 1000)) % PERFIS_DROP.length;
  return [...PERFIS_DROP[s]];
}
export function materiaisMelhoria(e, id) {
  const n = e.niveis?.[id] || 0;
  if (id === 'terreno') return [
    { tabua: 2, prego: 2, corda: 2 },
    { tabua: 4, prego: 4, corda: 4 },
    { tabua: 6, prego: 6, corda: 6 },
    { tabua: 8, prego: 8, corda: 8 },
  ][n] || null;
  if (id === 'horta') return [{ tabua: 3, prego: 2, corda: 1 }][n] || null;
  if (id === 'barraca') return [{ tabua: 1, prego: 1 }, { tabua: 2, prego: 1, corda: 1 }, { tabua: 2, prego: 2, corda: 1 }, { tabua: 3, prego: 3, corda: 2 }][n] || null;
  if (id === 'celeiro' && n >= 6 && n < MELHORIAS.celeiro.custo.length) {
    const q = n - 5;
    return { tabua: q, prego: q, corda: Math.max(1, q - 1) };
  }
  if (id === 'despensa' && n >= 6 && n < MELHORIAS.despensa.custo.length) {
    const q = n - 5;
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
export function tentarDropMaterial(e, agora, chance = 0.25, ignorarCooldown = false, cat = 'mao', cooldownMs = DROP_COOLDOWN) {
  e.dropAteCat ??= {};
  const folga = cat === 'mao' ? (DROP_FOLGA - 1) * cooldownMs : 0;
  if (!ignorarCooldown && e.dropAteCat[cat] && agora < e.dropAteCat[cat] - folga) return null;
  const fatorDia = bonusDoDia(agora, e)?.id === 'madeireira' ? 1.35 : 1;
  const efetiva = Math.min(0.95, chance * (1 + arvore(e, 'drop')) * fatorDia);
  const n = (e.dropN || 0) + 1;
  const rnd = sorteador(Math.floor((e.inicio || 1) / 1000) ^ Math.imul(n, 1597334677) ^ Math.floor(agora / 1000));
  if (rnd() >= efetiva) return null;
  e.dropN = n;
  if (!ignorarCooldown) e.dropAteCat[cat] = Math.max(agora, e.dropAteCat[cat] || 0) + cooldownMs;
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
  creme:          { nome: 'Creme doce',         valor: 58,  icone: 'food_cream' },
  iogurte:        { nome: 'Iogurte de morango', valor: 68,  icone: 'food_iogurte' },
  queijo:         { nome: 'Queijo',             valor: 135, icone: 'cheese_gouda' },
  // Padaria
  pao:            { nome: 'Pão caseiro',        valor: 30,  icone: 'pastry_bread' },
  broa_milho:     { nome: 'Broa de milho',      valor: 42,  icone: 'food_broa' },
  biscoito:       { nome: 'Biscoito doce',      valor: 54,  icone: 'food_cookie' },
  croissant:      { nome: 'Croissant',          valor: 108, icone: 'pastry_croissant' },
  pao_mel:        { nome: 'Pão de mel',         valor: 80,  icone: 'food_honeybread' },
  focaccia:       { nome: 'Focaccia de trufa',  valor: 270, icone: 'food_focaccia' },
  // Cafeteria & Sucos
  suco_morango:   { nome: 'Suco de morango',    valor: 32,  icone: 'food_suco_morango' },
  suco_laranja:   { nome: 'Suco de laranja',    valor: 50,  icone: 'food_suco_laranja' },
  cha_mel:        { nome: 'Chá de mel e laranja', valor: 64, icone: 'food_cha_mel' },
  cappuccino:     { nome: 'Cappuccino',         valor: 130, icone: 'food_cappuccino' },
  vinho_art:      { nome: 'Vinho artesanal',    valor: 225, icone: 'drink_wine' },
  vitamina:       { nome: 'Vitamina tropical',  valor: 255, icone: 'food_vitamina' },
  // Confeitaria
  bolo_morango:   { nome: 'Bolo de morango',    valor: 150, icone: 'cake_strawberry' },
  bolo_cafe:      { nome: 'Bolo de café e mel', valor: 280, icone: 'food_cake_coffee' },
  geleia_uva:     { nome: 'Geleia de uva',      valor: 275, icone: 'food_jam' },
  torta_tropical: { nome: 'Torta tropical',     valor: 440, icone: 'food_pie' },
  // Cozinha Rústica
  omelete:        { nome: 'Omelete cremosa',    valor: 86,  icone: 'food_omelette' },
  tabua_frios:    { nome: 'Tábua de frios',     valor: 355, icone: 'food_cheeseboard' },
  pizza:          { nome: 'Pizza da roça',      valor: 350, icone: 'food_pizza' },
  sopa_trufa:     { nome: 'Sopa trufada',       valor: 540, icone: 'food_trufflesoup' },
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
export const CERCADO_EFEITOS = [
  { vel: 1.0, extra: 0, desc: 'Padrão' },
  { vel: 0.9, extra: 0, desc: '-10% tempo' },
  { vel: 0.8, extra: 0, desc: '-20% tempo' },
  { vel: 0.8, extra: 1, desc: '-20% tempo e +1 produto' },
  { vel: 0.7, extra: 1, desc: '-30% tempo e +1 produto' },
];
export const CERCADO_MAX = CERCADO_EFEITOS.length - 1;
export const CERCADO_CUSTO = {
  galinha: [600, 1400, 3200, 6500],
  abelha:  [900, 2000, 4500, 8500],
  vaca:    [1500, 3200, 6500, 12000],
  porco:   [2000, 4200, 8500, 15000],
};
export const CERCADO_MAT = [
  { tabua: 1 },
  { tabua: 1, prego: 1 },
  { tabua: 2, prego: 2, corda: 1 },
  { tabua: 3, prego: 3, corda: 2 },
];
// Trava de Marco por cercado (acompanha a era de cada animal, sem segurar Galinheiro pro Marco 5)
export const CERCADO_MARCO = {
  galinha: [1, 2, 3, 4],
  abelha:  [2, 3, 4, 4],
  vaca:    [4, 4, 5, 5],
  porco:   [5, 5, 5, 5],
};
export const nivelCercado = (e, tipo) => Math.min(CERCADO_MAX, Math.max(0, e?.cercados?.[tipo] || 0));
export const custoCercado = (e, tipo) => CERCADO_CUSTO[tipo]?.[nivelCercado(e, tipo)] ?? null;
export const matCercado = (e, tipo) => (custoCercado(e, tipo) != null ? CERCADO_MAT[nivelCercado(e, tipo)] : null);
export const marcoCercado = (e, tipo) => (custoCercado(e, tipo) != null ? (CERCADO_MARCO[tipo]?.[nivelCercado(e, tipo)] || 1) : null);
export const tempoBicho = (e, tipo, agora) => Math.round(
  BICHOS[tipo].tempo
  * CERCADO_EFEITOS[nivelCercado(e, tipo)].vel
  * (bonusDoDia(agora, e)?.id === 'bichos' ? 0.8 : 1)
  * (1 - arvore(e, 'bicho'))
);
export const qtdBicho = (tipo, e = null) => (BICHOS[tipo].qtd ?? 1) + CERCADO_EFEITOS[nivelCercado(e, tipo)].extra;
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
  broa_milho:     { fabrica: 'padaria',     tempo: 8 * MIN,  faz: 1, pede: { farinha: 2, milho: 2, ovo: 1 } },
  biscoito:       { fabrica: 'padaria',     tempo: 10 * MIN, faz: 1, pede: { farinha: 2, acucar: 1, ovo: 1 } },
  pao_mel:        { fabrica: 'padaria',     tempo: 15 * MIN, faz: 1, pede: { farinha: 2, mel: 1, ovo: 1 } },
  croissant:      { fabrica: 'padaria',     tempo: 15 * MIN, faz: 1, pede: { farinha: 2, leite: 2 } },
  focaccia:       { fabrica: 'padaria',     tempo: 20 * MIN, faz: 1, pede: { farinha: 2, trufa: 1, queijo: 1 } },
  // Laticínio
  manteiga:       { fabrica: 'laticinio',   tempo: 6 * MIN,  faz: 1, pede: { leite: 2 } },
  creme:          { fabrica: 'laticinio',   tempo: 8 * MIN,  faz: 1, pede: { leite: 1, acucar: 1 } },
  iogurte:        { fabrica: 'laticinio',   tempo: 10 * MIN, faz: 1, pede: { morango: 4, leite: 1 } },
  queijo:         { fabrica: 'laticinio',   tempo: 15 * MIN, faz: 1, pede: { leite: 3 } },
  // Cafeteria & Sucos
  suco_morango:   { fabrica: 'cafeteria',   tempo: 6 * MIN,  faz: 1, pede: { morango: 4, acucar: 1 } },
  suco_laranja:   { fabrica: 'cafeteria',   tempo: 8 * MIN,  faz: 1, pede: { laranja: 6, acucar: 1 } },
  cha_mel:        { fabrica: 'cafeteria',   tempo: 10 * MIN, faz: 1, pede: { laranja: 4, mel: 1 } },
  cappuccino:     { fabrica: 'cafeteria',   tempo: 15 * MIN, faz: 1, pede: { cafe: 8, leite: 1, acucar: 1 } },
  vinho_art:      { fabrica: 'cafeteria',   tempo: 25 * MIN, faz: 1, pede: { uva: 16, acucar: 1 } },
  vitamina:       { fabrica: 'cafeteria',   tempo: 25 * MIN, faz: 1, pede: { abacaxi: 12, laranja: 4, mel: 1 } },
  // Confeitaria
  bolo_morango:   { fabrica: 'confeitaria', tempo: 20 * MIN, faz: 1, pede: { farinha: 2, ovo: 1, creme: 1, morango: 4 } },
  bolo_cafe:      { fabrica: 'confeitaria', tempo: 30 * MIN, faz: 1, pede: { farinha: 2, manteiga: 1, cafe: 8, mel: 2 } },
  geleia_uva:     { fabrica: 'confeitaria', tempo: 35 * MIN, faz: 1, pede: { uva: 12, acucar: 2, mel: 1 } },
  torta_tropical: { fabrica: 'confeitaria', tempo: 40 * MIN, faz: 1, pede: { farinha: 2, manteiga: 1, abacaxi: 16, ovo: 1 } },
  // Cozinha Rústica
  omelete:        { fabrica: 'cozinha',     tempo: 10 * MIN, faz: 1, pede: { ovo: 2, leite: 1 } },
  tabua_frios:    { fabrica: 'cozinha',     tempo: 25 * MIN, faz: 1, pede: { queijo: 1, trufa: 1, uva: 8 } },
  pizza:          { fabrica: 'cozinha',     tempo: 30 * MIN, faz: 1, pede: { farinha: 2, queijo: 1, trufa: 1, milho: 4 } },
  sopa_trufa:     { fabrica: 'cozinha',     tempo: 40 * MIN, faz: 1, pede: { manteiga: 1, creme: 1, queijo: 1, trufa: 1 } },
};
export const FILA = 3; // receitas base na fila de cada fábrica
export const FILA_EXTRA_MAX = 3; // até +3 slots extras por fábrica (3 -> 6)
export const CUSTO_FILA_EXTRA = [1000, 2800, 6000];
export const MAT_FILA_EXTRA = [
  { tabua: 1, prego: 1, corda: 1 },
  { tabua: 2, prego: 2, corda: 1 },
  { tabua: 3, prego: 2, corda: 2 },
];
export const filaDe = (e, id) => (id === 'moinho' ? nivel(e, 'moinho') : FILA + (e.filas?.[id] || 0)) + arvore(e, 'fila');
export const custoFila = (e, id) => id === 'moinho' ? null : (CUSTO_FILA_EXTRA[e.filas?.[id] || 0] ?? null);
export const materiaisFila = (e, id) => id === 'moinho' ? null : (MAT_FILA_EXTRA[e.filas?.[id] || 0] ?? null);
// Cada melhoria do moinho acelera tudo (-10%/-20%/-30%), aumenta ração (3/4/5/6)
// e dá +1 Farinha e Açúcar a partir do Nv. 2 (2 -> 3, sem entupir a despensa).
export const fazDe = (e, receita) => {
  const nvM = e?.niveis?.moinho || 0;
  const extra = receita === 'racao' ? nvM : ((receita === 'farinha' || receita === 'acucar') && nvM >= 2 ? 1 : 0);
  return RECEITAS[receita].faz + extra;
};

// ---- Maestria de fábricas (★ / ★★ / ★★★) ----
export const MAESTRIA_METAS = [6 * HORA, 20 * HORA, 120 * HORA];
export const nivelMaestria = (e, id) => MAESTRIA_METAS.filter(m => (e.maestria?.[id] || 0) >= m).length;
export const tempoReceita = (e, receita, agora = null) => {
  const r = RECEITAS[receita];
  let t = r.tempo;
  if (r.fabrica === 'moinho' && (e?.niveis?.moinho || 0) > 0) {
    t = Math.round(t * (1 - Math.min(3, e.niveis.moinho) * 0.1));
  }
  if (nivelMaestria(e, r.fabrica) >= 2) t = Math.round(t * 0.85);
  if ((e?.vilaNivel || 0) >= 4) t = Math.round(t * 0.92);
  t = Math.round(t * (1 - arvore(e, 'fabrica')));
  if (agora != null && bonusDoDia(agora, e)?.id === 'artesao') t = Math.round(t * 0.85);
  if (agora != null && patrocinioAtivo(e, 'fabricas', agora)) t = Math.round(t * 0.75);
  return t;
};
// Tudo que o Mestre pode fazer agora: o que o Ministro escolheu e o que o dono marcou.
export const receitasMestre = cfg => [...new Set([...(cfg?.receitas || []), ...(cfg?.dono || [])])];
export function statusEspecialista(e, fabricaId, agora) {
  const cfg = e?.especialistas?.[fabricaId];
  const f = e?.fabricas?.[fabricaId];
  if (!cfg || !f) return null;
  if (cfg.pausado) return 'pausado';
  const prontos = prontosFabrica(f, agora);
  if (prontos.some(p => livreDespensa(e) < fazDe(e, p.receita))) return 'despensa';
  const vagas = vagasAutoEspecialista(e, fabricaId);
  if (f.fila.length >= vagas) return 'ok';
  const recs = receitasMestre(cfg).filter(r => RECEITAS[r]?.fabrica === fabricaId);
  if (!recs.length) return 'pausado';
  const meta = cfg.meta || 0;
  let precisa = false, podeAlguma = false;
  for (const rec of recs) {
    const emFila = f.fila.filter(p => p.receita === rec).length * fazDe(e, rec);
    const total = Math.floor(quanto(e, rec)) + emFila;
    if (meta > 0 && total >= meta) continue;
    precisa = true;
    if (Object.entries(RECEITAS[rec].pede).every(([k, q]) => quanto(e, k) >= q)) podeAlguma = true;
  }
  if (precisa && !podeAlguma) return 'ingrediente';
  return 'ok';
}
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
export const DESPENSA_BONUS_MARCO = 25; // +25 espaços grátis na Despensa a cada Marco acima do 1 (M2..M5 -> até +100)
export const capacidadeDespensa = e => Math.round((nivel(e, 'despensa') + Math.max(0, marcoFazenda(e) - 1) * DESPENSA_BONUS_MARCO) * (1 + arvore(e, 'celeiro')));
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

export const vagasBarraca = e => Math.min(8, nivel(e, 'barraca') + ((e?.vilaNivel || 0) >= 3 ? 1 : 0)) + arvore(e, 'barraca');
export function garantirBarracaVagas(e) {
  const v = vagasBarraca(e);
  e.barraca ??= [];
  while (e.barraca.length < v) e.barraca.push(null);
  // Vaga que deixou de existir (ex.: a Vila caiu de nível ou virou a temporada): some quando
  // ficar vazia; a oferta que estiver lá continua até vender ou ser tirada.
  while (e.barraca.length > v && e.barraca.at(-1) == null) e.barraca.pop();
}

export function garantirFazenda(e, agora = e.ultimo) {
  if (!e.tutorial && e.marcoMax == null) e.marcoMax = marcoDa60(e);
  // conta de antes do tutorial: já sabe jogar e já ganhou os prêmios do roteiro antigo
  e.tutorial ??= { ...novoTutorial(), visto: true, premio: true, semDicas: true };
  for (const [id, m] of Object.entries(MELHORIAS)) {
    if (!Number.isFinite(e.niveis[id])) e.niveis[id] = 0;
    else if (e.niveis[id] >= m.valores.length) e.niveis[id] = m.valores.length - 1;
  }
  garantirCanteiros(e);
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
  e.banqueteN ??= 0;
  garantirBarracaVagas(e);
  garantirCarga(e, agora);
  garantirBanquete(e, agora);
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
      const multM = bonusDoDia(t, e)?.id === 'maestria' ? 1.5 : 1;
      e.maestria[id] = (e.maestria[id] || 0) + Math.round(RECEITAS[p.receita].tempo * multM);
      e.autoProducoes = (e.autoProducoes || 0) + 1;
      contarStat(e, 'fabricas', 1);
      tentarDropMaterial(e, p.fim, 0.03, false, 'auto', DROP_COOLDOWN_AUTO);
    }
    f.fila = restantes;
  }
}
// Mestres de Fábrica: iniciam receitas automaticamente nas vagas disponíveis respeitando
// a lista de receitas escolhidas e a meta de estoque definida pelo jogador.
// Com o Ministro, a escolha dele vem primeiro; se ela não dá (meta cheia, falta ingrediente),
// valem as receitas do dono (cfg.dono), senão a fábrica parava à toa.
function operarEspecialistas(e, t) {
  const comMinistro = ministroAtivo(e, t);
  for (const [id, cfg] of Object.entries(e.especialistas || {})) {
    const f = e.fabricas?.[id];
    if (!f || cfg.pausado || !Array.isArray(cfg.receitas) || !(cfg.receitas.length || cfg.dono?.length)) continue;
    const vagas = vagasAutoEspecialista(e, id);
    while (f.fila.length < vagas) {
      const escolhida = (comMinistro && id === 'moinho' && faltaRacao(e, f, t) ? 'racao' : null)
        || escolherReceita(e, id, cfg, cfg.receitas) || (cfg.dono && escolherReceita(e, id, cfg, cfg.dono));
      if (!escolhida) break;
      const r = RECEITAS[escolhida];
      for (const [k, q] of Object.entries(r.pede)) tirar(e, k, q);
      f.fila.push({ receita: escolhida, fim: t + tempoReceita(e, escolhida, t), auto: true });
    }
  }
}
const temIngredientes = (e, rec) => Object.entries(RECEITAS[rec].pede).every(([ing, q]) => quanto(e, ing) >= q);
const comFila = (e, f, rec) => Math.floor(quanto(e, rec)) + f.fila.filter(p => p.receita === rec).length * fazDe(e, rec);
const faltaRacao = (e, f, t) => comFila(e, f, 'racao') < reservaRacao(e, t) && temIngredientes(e, 'racao');
function escolherReceita(e, id, cfg, receitas) {
  // com o Ministro, broa e pizza não comem o milho que ainda falta virar ração
  const guardaMilho = cfg.dono ? milhoDaRacao(e, e.ultimo) : 0;
  const pode = rec => RECEITAS[rec]?.fabrica === id && !erroMarco(e, 'receita', rec) && temIngredientes(e, rec)
    && !(guardaMilho && rec !== 'racao' && RECEITAS[rec].pede.milho && quanto(e, 'milho') < guardaMilho + RECEITAS[rec].pede.milho);
  const meta = cfg.meta || 0, n = receitas.length;
  if (meta === 0) {
    // Sem limite (∞): alterna em rodízio (round-robin) entre todas as receitas marcadas,
    // pra uma receita com estoque menor (ou consumida pelo Bar) nunca travar as outras.
    const ini = n ? ((cfg.vez || 0) % n + n) % n : 0;
    for (let k = 0; k < n; k++) {
      const idx = (ini + k) % n;
      if (!pode(receitas[idx])) continue;
      cfg.vez = (idx + 1) % n;
      return receitas[idx];
    }
    return null;
  }
  // Com meta de estoque (5/10/20): prioriza a receita com menor estoque (+ em produção) abaixo da meta.
  let escolhida = null, menorQtd = Infinity;
  for (const rec of receitas) {
    if (!pode(rec)) continue;
    const total = comFila(e, e.fabricas[id], rec);
    if (total < meta && total < menorQtd) { menorQtd = total; escolhida = rec; }
  }
  return escolhida;
}
// Acabou o contrato do Ministro: cada Mestre volta pras receitas que o dono marcou.
function devolverReceitasMestres(e) {
  for (const cfg of Object.values(e.especialistas || {})) if (cfg.dono) { cfg.receitas = cfg.dono; delete cfg.dono; }
}

// ---- Ministro da Colheita (Automação Progressiva: Marco 3 → 4 → 5 · contrato 24h em coins + Vales) ----
export const MINISTRO_NIVEIS = {
  3: {
    nivel: 1, titulo: 'Feitor da Roça', ciclo: 40 * MIN,
    profCadeia: 0, maxReceitas: 1, protegeCadeia: false,
    diretrizes: ['lucro', 'equilibrio'],
    escoaDespensa: 0.95, alvoDespensa: 0.88, escoaCeleiro: 0.95, alvoCeleiro: 0.88,
    diagNivel: 0, custoCoins: 3500,
  },
  4: {
    nivel: 2, titulo: 'Gestor de Logística', ciclo: 25 * MIN,
    profCadeia: 1, maxReceitas: 2, protegeCadeia: true,
    diretrizes: ['lucro', 'equilibrio', 'entregas'],
    escoaDespensa: 0.82, alvoDespensa: 0.72, escoaCeleiro: 0.85, alvoCeleiro: 0.75,
    diagNivel: 1, custoCoins: 5000,
  },
  5: {
    nivel: 3, titulo: 'Ministro Pleno', ciclo: 15 * MIN,
    profCadeia: 2, maxReceitas: 4, protegeCadeia: true,
    diretrizes: ['lucro', 'equilibrio', 'entregas', 'cassino'],
    escoaDespensa: 0.70, alvoDespensa: 0.60, escoaCeleiro: 0.78, alvoCeleiro: 0.68,
    diagNivel: 2, custoCoins: 7000,
  },
};
export const MINISTRO_DIR_MARCO = { lucro: 3, equilibrio: 3, entregas: 4, cassino: 5 };
export function nivelMinistro(e) {
  const m = Math.max(3, Math.min(5, marcoFazenda(e)));
  return MINISTRO_NIVEIS[m] || MINISTRO_NIVEIS[3];
}
export const MINISTRO = {
  nome: 'Ministro da Colheita',
  custoCoins: 7000,
  custoVales: 2,
  renovarVales: 1, // renovação diária custa 1 Vale (1ª contratação custa 2)
  duracao: 24 * HORA,
  renovarAntes: 4 * HORA, // permite renovar quando faltam <= 4h (evita empilhar semanas sem entrar)
  marco: 3,
  ciclo: 15 * MIN,
};
export const MINISTRO_DIRETRIZES = {
  lucro:      { nome: 'Lucro máximo',        curto: 'Lucro',    faz: 'Planta e produz o que dá mais coins.', desc: 'Prioriza culturas e receitas de maior ganho por hora.' },
  entregas:   { nome: 'Foco em entregas',    curto: 'Entregas', faz: 'Faz primeiro o que a Carga e o Banquete pedem.', desc: 'Direciona canteiros e fábricas pro que falta no Comboio e Banquete.' },
  equilibrio: { nome: 'Estoque equilibrado', curto: 'Estoque',  faz: 'Guarda um pouco de tudo pros pedidos.', desc: 'Mantém celeiro e despensa variados pro Balcão e Pedidos.' },
  cassino:    { nome: 'Abastecer Cassino',   curto: 'Cassino',  faz: 'Faz os pratos favoritos do cassino e do Bar.', desc: 'Prioriza os pratos favoritos da Harmonização dos andares abertos e o cardápio do Bar.' },
};
export const ministroAtivo = (e, agora) => Boolean(e?.ministro?.ate && e.ministro.ate > agora);

// Favoritos da Harmonização dos andares abertos do cassino + itens do cardápio ativo do Bar.
function itensCassinoMinistro(e, t) {
  const favs = new Set(), card = new Set();
  if (!e?.niveis?.bar) return { favs, card };
  for (const id of noCardapio(e)) card.add(id);
  if (e.clicker) {
    const harm = harmonizacaoAtiva(e, t);
    for (const a of CK.andaresAbertos(e.clicker)) {
      for (const id of harm[a.id]?.favoritos || []) favs.add(id);
    }
  }
  return { favs, card };
}

// Itens protegidos de venda pelo Ministro (faltam no Comboio/Banquete, favoritos do Cassino ou insumos deles)
function itensProtegidosMinistro(e, incluirBalcao = false, t = e?.ultimo || Date.now(), { profMax = 2, incluirCassino = true } = {}) {
  const prot = new Set();
  const adicionar = (item, prof = 0) => {
    if (!item || prof > profMax) return;
    prot.add(item);
    const rec = RECEITAS[item];
    if (rec && prof < profMax) for (const k of Object.keys(rec.pede)) adicionar(k, prof + 1);
  };
  if (e.carga && !e.carga.volta) {
    for (const cx of e.carga.caixas || []) if (!cx.cheia) adicionar(cx.item);
  }
  if (e.banquete && !e.banquete.entregue) {
    for (const it of e.banquete.itens || []) {
      if ((it.entregue || 0) < it.qtd) adicionar(it.item);
    }
  }
  if (incluirBalcao && Array.isArray(e.balcao)) {
    for (const ped of e.balcao) {
      if (ped && quanto(e, ped.item) < ped.qtd) adicionar(ped.item);
    }
  }
  if (incluirCassino) {
    const { favs, card } = itensCassinoMinistro(e, t);
    for (const id of favs) if (quanto(e, id) < (CULTURAS[id] ? 30 : 10)) adicionar(id);
    for (const id of card) if (quanto(e, id) < (CULTURAS[id] ? 20 : 6)) adicionar(id);
  }
  return prot;
}

function lucroHoraReceita(e, id, t) {
  const rec = RECEITAS[id], item = ITENS[id];
  if (!rec || !item) return 0;
  const custo = Object.entries(rec.pede).reduce((s, [k, q]) => s + (CULTURAS[k]?.preco ?? ITENS[k]?.valor ?? 0) * q, 0);
  const bruta = item.valor * fazDe(e, id);
  const horas = Math.max(1 / 60, tempoReceita(e, id, t) / HORA);
  return (bruta - custo) / horas;
}

function operarMinistro(e, t, forcar = false) {
  if (!e.ministro || (!forcar && e.ministro.ate <= t)) return;
  const nv = nivelMinistro(e);
  if (!forcar && e.ministro.ultimoCiclo && t - e.ministro.ultimoCiclo < nv.ciclo) return;
  e.ministro.ultimoCiclo = t;
  const log = (e.ministro.log ??= { canteiros: 0, fabricas: 0, vendas: 0, coins: 0 });
  const dirBruta = MINISTRO_DIRETRIZES[e.ministro.diretriz] ? e.ministro.diretriz : 'lucro';
  const dir = nv.diretrizes.includes(dirBruta) ? dirBruta : 'lucro';
  const prot = nv.protegeCadeia
    ? itensProtegidosMinistro(e, dir === 'entregas', t, { profMax: nv.profCadeia, incluirCassino: nv.nivel >= 3 })
    : new Set();
  const { favs: favsCassino, card: cardCassino } = nv.nivel >= 3
    ? itensCassinoMinistro(e, t)
    : { favs: new Set(), card: new Set() };
  const diaBonus = bonusDoDia(t, e)?.id || '';
  const temInsumos = recId => Object.entries(RECEITAS[recId]?.pede || {}).every(([k, q]) => quanto(e, k) >= q);

  // 1) Cadeia de suprimentos (M3: desativada/reativo · M4: 1 nível direto · M5: profunda até 3 níveis)
  const demanda = {}; // item/cultura -> peso de urgência
  const somarDemanda = (k, peso, prof = 0) => {
    if (!k || nv.profCadeia <= 0 || prof > nv.profCadeia) return;
    demanda[k] = (demanda[k] || 0) + peso;
    const rec = RECEITAS[k];
    if (rec && prof < nv.profCadeia && quanto(e, k) < 6) {
      for (const [ing, q] of Object.entries(rec.pede)) {
        if (quanto(e, ing) < q * 3) somarDemanda(ing, peso * 0.85, prof + 1);
      }
    }
  };
  let gargaloDetectado = null;
  if (nv.profCadeia > 0) {
    // Demanda direta do Comboio/Banquete (especialmente forte em 'entregas')
    for (const k of prot) somarDemanda(k, dir === 'entregas' ? 4 : 1.2);
    // Demanda dos pratos/bebidas favoritos da Harmonização dos andares abertos e do cardápio do Bar (M5)
    for (const k of favsCassino) {
      const meta = CULTURAS[k] ? 30 : 8;
      if (quanto(e, k) < meta) somarDemanda(k, dir === 'cassino' ? 6 : 2.2);
    }
    for (const k of cardCassino) {
      if (favsCassino.has(k)) continue;
      const meta = CULTURAS[k] ? 20 : 6;
      if (quanto(e, k) < meta) somarDemanda(k, dir === 'cassino' ? 3.5 : 1.0);
    }
    // Demanda de ração se houver animais
    const qtdBichos = Object.values(e.bichos || {}).reduce((s, l) => s + l.length, 0);
    if (qtdBichos > 0 && quanto(e, 'racao') < Math.max(12, qtdBichos * 2)) somarDemanda('racao', 5);

    const fabsPonta = ['cozinha', 'confeitaria', 'cafeteria', 'padaria'];
    for (const fabId of fabsPonta) {
      const cfg = e.especialistas?.[fabId];
      if (!e.fabricas?.[fabId] || !cfg || cfg.pausado) continue;
      const cands = Object.entries(RECEITAS)
        .filter(([recId, r]) => r.fabrica === fabId && !erroMarco(e, 'receita', recId))
        .map(([recId]) => recId);
      if (!cands.length) continue;
      const alvo = cands.slice().sort((a, b) => {
        if (dir === 'entregas') {
          const pa = prot.has(a) ? 1 : 0, pb = prot.has(b) ? 1 : 0;
          if (pa !== pb) return pb - pa;
        } else if (dir === 'equilibrio') {
          return quanto(e, a) - quanto(e, b);
        }
        return lucroHoraReceita(e, b, t) - lucroHoraReceita(e, a, t);
      })[0];
      if (alvo) {
        for (const [ing, q] of Object.entries(RECEITAS[alvo].pede)) {
          const tem = quanto(e, ing);
          if (tem < q && !gargaloDetectado) {
            gargaloDetectado = { fab: fabId, receita: alvo, item: ing, tem: Math.floor(tem), precisa: q };
          }
          if (tem < q * 3) somarDemanda(ing, 3);
        }
      }
    }
  }

  // 2) Gerencia Mestres de Fábrica (M3: 1 receita sem fallback · M4: 2 com fallback · M5: 4 com fallback)
  const capD = capacidadeDespensa(e);
  const tetoPorPrato = Math.max(10, Math.floor(capD / 14));
  for (const [fabId, cfg] of Object.entries(e.especialistas || {})) {
    if (!e.fabricas?.[fabId] || cfg.pausado) continue;
    const candidatas = Object.entries(RECEITAS)
      .filter(([recId, r]) => r.fabrica === fabId && !erroMarco(e, 'receita', recId))
      .map(([recId]) => recId);
    if (!candidatas.length) continue;

    const usaFallback = nv.maxReceitas > 1;
    const score = recId => {
      const podeAgora = temInsumos(recId) ? 1 : 0;
      const est = quanto(e, recId);
      const saturado = est >= tetoPorPrato && !prot.has(recId) && !demanda[recId] ? 1 : 0;
      const dem = demanda[recId] || 0;
      let base = 0;
      if (nv.profCadeia > 0 && (fabId === 'moinho' || fabId === 'laticinio')) {
        // Fábricas de insumos priorizam demanda da cadeia e estoques baixos
        base = dem * 100 - est * 3 + lucroHoraReceita(e, recId, t) * 0.1;
      } else if (dir === 'cassino') {
        const bFav = favsCassino.has(recId) ? 600 : cardCassino.has(recId) ? 250 : 0;
        base = bFav + dem * 50 - est * 6 + lucroHoraReceita(e, recId, t) * 0.4;
      } else if (dir === 'entregas') {
        base = (prot.has(recId) ? 500 : 0) + dem * 40 + lucroHoraReceita(e, recId, t);
      } else if (dir === 'equilibrio') {
        base = -est * 20 + dem * 15 + lucroHoraReceita(e, recId, t) * 0.25;
      } else {
        const multDiaFab = (diaBonus === 'fabricas' || diaBonus === fabId) ? 1.2 : 1;
        base = lucroHoraReceita(e, recId, t) * multDiaFab + dem * 20 - est * 2;
      }
      // Fallback anti-ociosidade a partir do Marco 4 (Nv. 2+)
      return (usaFallback && podeAgora ? 10000 : 0) - (saturado ? 5000 : 0) + base;
    };

    const ordenadas = candidatas.slice().sort((a, b) => score(b) - score(a));
    const escolhidas = ordenadas.slice(0, Math.min(nv.maxReceitas, ordenadas.length));
    // Garante meta saudável para o Mestre não travar em estoque baixo demais (só valores de METAS_ESTOQUE)
    if (nv.profCadeia > 0) {
      const metaAlvo = Math.max(cfg.meta || 0, fabId === 'moinho' || fabId === 'laticinio' ? 20 : 10);
      if (cfg.meta > 0 && cfg.meta < metaAlvo) cfg.meta = metaAlvo;
    }
    cfg.dono ??= [...(cfg.receitas || [])]; // as que o dono marcou: voltam no fim do contrato e cobrem a fábrica parada
    if (cfg.receitas?.[0] !== escolhidas[0]) {
      cfg.receitas = escolhidas;
      log.fabricas++;
    } else {
      cfg.receitas = escolhidas;
    }
  }

  // 3) Gerencia Canteiros (distribuição inteligente por cadeia de suprimentos + teto anti-monopólio)
  const capC = capacidadeCeleiro(e);
  const desbloq = Object.keys(CULTURAS).filter(c => e.culturas?.[c]);
  if (desbloq.length && Array.isArray(e.canteiros) && e.canteiros.length) {
    const tetoCultura = Math.max(30, Math.floor((capC / Math.max(3, desbloq.length)) * 1.45));
    const scoreCultura = c => {
      const est = e.estoque?.[c] || 0;
      const saturada = est >= tetoCultura && !prot.has(c) ? 1 : 0;
      const dem = demanda[c] || 0;
      const lucroH = (CULTURAS[c].preco * CULTURAS[c].porcoes) / Math.max(1 / 60, tempoCultura(e, c, t) / HORA);
      const basicaFalta = (c === 'milho' || c === 'trigo' || c === 'cana') && est < 18 ? 1 : 0;
      if (dir === 'entregas') {
        return -(saturada * 5000) + (prot.has(c) ? 1500 : 0) + dem * 250 + basicaFalta * 300 - est * 3 + lucroH;
      }
      if (dir === 'equilibrio') {
        return -(saturada * 5000) - est * 25 + dem * 120 + basicaFalta * 200;
      }
      // 'lucro': equilibra demanda da cadeia (pra fábricas de alto valor nunca pararem!) + culturas de maior lucro/h
      return -(saturada * 5000) + dem * 280 + basicaFalta * 260 + lucroH * 6 - est * 1.5;
    };

    const ranqueadas = desbloq.slice().sort((a, b) => scoreCultura(b) - scoreCultura(a));
    // Distribui entre 4 a 6 culturas de topo de forma estável (sem fica-troca inútil a cada 15 min)
    const qtdAlvos = Math.min(ranqueadas.length, dir === 'equilibrio' ? Math.min(6, ranqueadas.length) : Math.min(4, ranqueadas.length));
    const alvos = ranqueadas.slice(0, Math.max(1, qtdAlvos));
    const setAlvos = new Set(alvos);
    const cotaMax = Math.ceil(e.canteiros.length / alvos.length);
    const contAlvo = Object.fromEntries(alvos.map(a => [a, 0]));
    // 1ª passada: mantém canteiros que já apontam pra uma cultura válida dentro da cota
    const pendentes = [];
    e.canteiros.forEach((cant, idx) => {
      if (!cant) return;
      const atualProx = cant.proxima || cant.cultura;
      if (setAlvos.has(atualProx) && contAlvo[atualProx] < cotaMax) {
        contAlvo[atualProx]++;
      } else {
        pendentes.push(idx);
      }
    });
    // 2ª passada: realoca só os canteiros fora do plano pro alvo com menos canteiros
    for (const idx of pendentes) {
      const cant = e.canteiros[idx];
      const nova = alvos.slice().sort((a, b) => contAlvo[a] - contAlvo[b])[0];
      contAlvo[nova]++;
      const atualProx = cant.proxima || cant.cultura;
      if (atualProx !== nova) {
        cant.proxima = nova;
        log.canteiros++;
      }
    }
  }

  // Com pouca comida guardada, garante os canteiros de milho que os bichos comem por hora (até metade da roça).
  // Troca primeiro os que ficam prontos antes, senão o milho só entraria depois de um abacaxi inteiro.
  if (e.culturas?.milho && quanto(e, 'milho') < milhoDaRacao(e, t) + racaoPorHora(e, t) * milhoPorRacao()) {
    const canteiros = e.canteiros.filter(Boolean), porHora = CULTURAS.milho.porcoes * HORA / tempoCultura(e, 'milho', t);
    let faltam = Math.min(Math.ceil(canteiros.length / 2), Math.ceil(racaoPorHora(e, t) * milhoPorRacao() / porHora * 1.25))
      - canteiros.filter(c => (c.proxima || c.cultura) === 'milho').length;
    const pronto = c => c.plantado + tempoCultura(e, c.cultura, t);
    for (const c of canteiros.filter(c => (c.proxima || c.cultura) !== 'milho').sort((a, b) => pronto(a) - pronto(b))) {
      if (faltam-- <= 0) break;
      c.proxima = 'milho'; log.canteiros++;
    }
  }

  // 4) Contabilidade da Despensa (M3: emergência >95% · M4: >82% com proteção · M5: proativa >70% -> 60%)
  if (totalDespensa(e) >= capD * nv.escoaDespensa) {
    let liberar = Math.max(1, Math.ceil(totalDespensa(e) - capD * nv.alvoDespensa));
    const insumosBase = new Set(['racao', 'farinha', 'acucar', 'ovo', 'leite', 'mel', 'trufa']);
    const temBar = (e.niveis?.bar || 0) >= 1;
    const reservaItem = k => {
      if (k === 'racao') return Math.max(14, reservaRacao(e, t)); // vender a ração matava os bichos de fome
      if (insumosBase.has(k)) return 14;
      if (demanda[k]) return 10;
      if (temBar && (ITENS[k]?.valor || 0) >= 150) return 10;
      return 6;
    };
    const candidatos = Object.entries(e.despensa || {})
      .filter(([k, q]) => q > reservaItem(k) && !prot.has(k) && !e.barTravados?.[k] && ITENS[k])
      // Escoa primeiro itens com maior excedente real (preferindo não sacrificar pratos nobres do Bar)
      .sort((a, b) => {
        const exA = a[1] - reservaItem(a[0]) - (temBar && ITENS[a[0]].valor >= 150 ? 6 : 0);
        const exB = b[1] - reservaItem(b[0]) - (temBar && ITENS[b[0]].valor >= 150 ? 6 : 0);
        return exB - exA;
      });
    for (const [k, q] of candidatos) {
      if (liberar <= 0) break;
      const res = reservaItem(k);
      const qtd = Math.min(liberar, Math.floor(q - res));
      if (qtd <= 0) continue;
      e.despensa[k] -= qtd;
      const valor = Math.round(qtd * ITENS[k].valor * VENDA_DIRETA); // preço da feira, como no celeiro logo abaixo
      e.cofre += valor;
      log.vendas += qtd;
      log.coins += valor;
      liberar -= qtd;
    }
  }

  // 5) Contabilidade do Celeiro (M3: emergência >95% · M4: >85% -> 75% · M5: >78% -> 68%)
  if (totalEstoque(e) >= capC * nv.escoaCeleiro) {
    let liberar = Math.max(1, Math.ceil(totalEstoque(e) - capC * nv.alvoCeleiro));
    const candidatos = Object.entries(e.estoque || {})
      .filter(([k, q]) => q > (demanda[k] ? 28 : 18) && !prot.has(k) && CULTURAS[k])
      .sort((a, b) => b[1] - a[1]);
    for (const [k, q] of candidatos) {
      if (liberar <= 0) break;
      const res = Math.max(demanda[k] ? 28 : 18, k === 'milho' ? milhoDaRacao(e, t) : 0);
      const qtd = Math.min(liberar, Math.floor(q - res));
      if (qtd <= 0) continue;
      e.estoque[k] -= qtd;
      const valor = Math.round(qtd * precoVenda(k));
      e.cofre += valor;
      log.vendas += qtd;
      log.coins += valor;
      liberar -= qtd;
    }
  }

  // 6) Raio-X de Diagnóstico (M4: foco da cadeia · M5: foco + principal gargalo detectado)
  if (nv.diagNivel >= 1) {
    const foco = Object.entries(demanda)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([k]) => k);
    e.ministro.diag = {
      foco,
      gargalo: nv.diagNivel >= 2 ? gargaloDetectado : null,
    };
  } else {
    e.ministro.diag = null;
  }
}

// Bicho pronto: comeu e já passou o tempo. Com fome: comeu === null.
export const bichoPronto = (b, tipo, agora, e = null) => b.comeu != null && b.comeu + tempoBicho(e, tipo, agora) <= agora;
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
  if (f.padaria && temGal) l.push('pao', 'broa_milho');
  if (f.padaria && temVac) l.push('croissant');
  if (f.padaria && f.moinho && temAbe && temGal) l.push('pao_mel');
  if (f.padaria && f.moinho && f.laticinio && temPor && temVac) l.push('focaccia');
  if (f.cafeteria && f.moinho && e.culturas.cana) {
    if (e.culturas.morango) l.push('suco_morango');
    if (e.culturas.laranja) l.push('suco_laranja');
    if (e.culturas.cafe && temVac) l.push('cappuccino');
    if (e.culturas.uva) l.push('vinho_art');
  }
  if (f.cafeteria && e.culturas.laranja && temAbe) l.push('cha_mel');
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
    if (temPor && f.moinho && e.culturas.cana) l.push('sopa_trufa');
  }
  return l.filter(k => !RECEITAS[k] || !erroMarco(e, 'receita', k));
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
export const CARGA_DESTINOS = [
  { id: 'porto',   icone: '⚓', nome: 'Porto do Sol',    tag: '+2 Vales extras',         vales: 2, turboMin: 0,  matExtra: 0, multCoins: 1.0 },
  { id: 'serra',   icone: '⛰️', nome: 'Feira da Serra',  tag: '+20m Turbo 2×',           vales: 0, turboMin: 20, matExtra: 0, multCoins: 1.0 },
  { id: 'oficina', icone: '🪵', nome: 'Oficina do Vale', tag: '+1 Material raro extra',  vales: 0, turboMin: 0,  matExtra: 1, multCoins: 1.0 },
  { id: 'mercado', icone: '🏛️', nome: 'Mercado Central', tag: '+30% Coins no despacho',  vales: 0, turboMin: 0,  matExtra: 0, multCoins: 1.3 },
];
export function destinoCarga(id) {
  return CARGA_DESTINOS.find(d => d.id === id) || CARGA_DESTINOS[0];
}
function novaCarga(e, agora) {
  const n = e.cargaN++;
  const caixas = gerarCaixasCarga(e, n);
  const proxima = gerarCaixasCarga(e, n + 1).reduce((acc, c) => { if (!acc.includes(c.item)) acc.push(c.item); return acc; }, []);
  const bonus = Math.max(30, Math.round(caixas.reduce((s, c) => s + c.paga, 0) * CARGA.bonusCompleto));
  const dest = CARGA_DESTINOS[hashStr(`${Math.floor((e.inicio || 1) / 1000)}:dest:${n}`) % CARGA_DESTINOS.length];
  return { n, destino: dest.id, caixas, bonus, proxima, criadoEm: agora, expressoAte: agora + Math.round(CARGA.prazo / 2), vence: agora + CARGA.prazo };
}
export function garantirCarga(e, agora) {
  if (!e.bichos) return e;
  const c = e.carga;
  if (!c || (c.volta != null && c.volta <= agora) || (c.vence != null && c.vence <= agora)) {
    if (c && c.vence != null && c.vence <= agora && !cargaCompleta(c)) e.cargaSeq = 0;
    e.carga = novaCarga(e, agora);
  }
  return e;
}
export const cargaCompleta = c => Boolean(c?.caixas?.length) && c.caixas.every(x => x.cheia);
export const ajudasAbertasCarga = e => (e.carga?.caixas || []).map((c, i) => ({ ...c, i })).filter(c => c.ajuda && !c.cheia);

// ---- Banquete Gourmet da Vila (atividade extra late game · desbloqueia no Marco 5) ----
export const BANQUETE = {
  prazo: 24 * HORA,
  espera: 8 * HORA,
  troca: 2 * HORA,
  premio: 4.5,
  vales: 5,
  materiais: 2,
  turboMin: 60,
  escalaChef: 0.05,
  escalaChefMax: 0.50,
};
export const BANQUETES_TEMAS = [
  { id: 'cafe_colonia',   nome: 'Café Colonial da Fazenda', itens: [['croissant', 2], ['cappuccino', 1], ['queijo', 2]] },
  { id: 'cafe_real',      nome: 'Café da Manhã Real',       itens: [['croissant', 2], ['cappuccino', 1], ['bolo_cafe', 1]] },
  { id: 'cha_tarde',      nome: 'Chá da Tarde Artesanal',   itens: [['bolo_morango', 1], ['pao_mel', 2], ['cha_mel', 2]] },
  { id: 'pizza_vinho',    nome: 'Noite da Pizza & Vinho',   itens: [['pizza', 1], ['vinho_art', 1], ['tabua_frios', 1]] },
  { id: 'festa_tropical', nome: 'Festa Tropical',           itens: [['torta_tropical', 1], ['vitamina', 1], ['cha_mel', 2]] },
  { id: 'mesa_trufas',    nome: 'Mesa de Queijos & Trufas', itens: [['sopa_trufa', 1], ['focaccia', 1], ['tabua_frios', 1]] },
  { id: 'festa_fartus',   nome: 'Banquete Fartus',          itens: [['pizza', 1], ['torta_tropical', 1], ['focaccia', 1]] },
];
function novoBanquete(e, agora) {
  const n = (e.banqueteN = (e.banqueteN || 0) + 1);
  const disp = new Set(possiveis(e));
  const viaveis = BANQUETES_TEMAS.filter(tm => tm.itens.every(([item]) => disp.has(item)));
  const pool = viaveis.length ? viaveis : [BANQUETES_TEMAS[0]];
  const idx = hashStr(`${Math.floor((e.inicio || 1) / 1000)}:banq:${n}`) % pool.length;
  const tema = pool[idx];
  const pratos = tema.itens.map(([item, qtd]) => ({ item, qtd, entregue: false }));
  const soma = pratos.reduce((s, p) => s + valorDe(p.item) * p.qtd * bonusMaestriaItem(e, p.item), 0);
  const multChef = 1 + Math.min(BANQUETE.escalaChefMax, (e.stats?.banquetes || 0) * BANQUETE.escalaChef);
  const paga = Math.max(800, Math.round(soma * BANQUETE.premio * multChef * multiplicadorGeral(e)));
  return { n, temaId: tema.id, nome: tema.nome, pratos, paga, vence: agora + BANQUETE.prazo };
}
export function garantirBanquete(e, agora) {
  if (!e?.bichos || marcoFazenda(e) < 5) return e;
  const b = e.banquete;
  if (!b || (b.volta != null && b.volta <= agora) || (b.vence != null && b.vence <= agora)) {
    e.banquete = novoBanquete(e, agora);
  }
  return e;
}

// ---- Vales-Agradecimento & Correio da Fazenda ----
export const VALES_DIA = 10;
export const PACOTES_VALES = {
  pequeno: { nome: 'Pacote Simples',    custo: 5,  materiais: 1, turboMin: 10,  horasCoins: 0.5, minCoins: 150 },
  medio:   { nome: 'Pacote Caprichado', custo: 12, materiais: 2, turboMin: 30,  horasCoins: 1.0, minCoins: 350 },
  grande:  { nome: 'Caixa Dourada',     custo: 25, materiais: 4, turboMin: 60,  horasCoins: 1.8, minCoins: 750 },
  festa:   { nome: 'Festa na Roça',     custo: 40, materiais: 3, turboMin: 120, horasCoins: 3.0, minCoins: 2500 },
};

// ---- Check-in Diário da Fazenda (Sequência de 7 dias · Personalizado e Misterioso) ----
export const CHECKIN_DIARIO = [
  { dia: 1, tipo: 'caixa',    nome: 'Dia 1', titulo: 'Reforço de Caixa',   dica: 'Moedas na medida da sua fazenda' },
  { dia: 2, tipo: 'colheita', nome: 'Dia 2', titulo: 'Colheita Surpresa',  dica: 'Algo da roça ou dos bichos em falta' },
  { dia: 3, tipo: 'obra',     nome: 'Dia 3', titulo: 'Encomenda da Obra',  dica: 'Um material raro pro seu terreno' },
  { dia: 4, tipo: 'carta',    nome: 'Dia 4', titulo: 'Carta da Vila',      dica: 'Presente dos vizinhos no Correio' },
  { dia: 5, tipo: 'chef',     nome: 'Dia 5', titulo: 'Especial do Chef',   dica: 'Prato artesanal da sua fazenda' },
  { dia: 6, tipo: 'impulso',  nome: 'Dia 6', titulo: 'Impulso Misterioso', dica: 'Energia extra pra acelerar tudo' },
  { dia: 7, tipo: 'fartus',   nome: 'Dia 7 · Caixa Fartus', titulo: 'Caixa Fartus', dica: 'O grande baú secreto da semana!' },
];
function escolherMaisEscasso(e, opcoes, seedTag) {
  if (!opcoes.length) return null;
  const base = Math.floor((e?.inicio || 1) / 1000);
  return [...opcoes].sort((a, b) => {
    if (a.tem !== b.tem) return a.tem - b.tem;
    return hashStr(`${base}:${seedTag}:${a.id}`) - hashStr(`${base}:${seedTag}:${b.id}`);
  })[0];
}
export function premioCheckinDia(e, dia, agora) {
  const cfg = CHECKIN_DIARIO[Math.max(0, Math.min(CHECKIN_DIARIO.length - 1, dia - 1))];
  const hoje = diaDe(agora);
  const taxa = e ? taxaHora(e, agora) : 0;
  const base = { dia: cfg.dia, tipo: cfg.tipo, nome: cfg.nome, titulo: cfg.titulo, dica: cfg.dica, coins: 0, materiais: 0, matId: null, vales: 0, turboMin: 0, item: null, itemQtd: 0, desc: '' };
  if (cfg.tipo === 'caixa') {
    const coins = Math.max(250, Math.round((taxa * 0.5) / 10) * 10);
    return { ...base, coins, desc: `+${coins} coins` };
  }
  if (cfg.tipo === 'colheita') {
    const cands = [];
    for (const [k, c] of Object.entries(CULTURAS)) {
      if (e?.culturas?.[k]) cands.push({ id: k, nome: c.nome, qtd: 8, tem: Math.floor(e.estoque?.[k] || 0), fonte: 'estoque' });
    }
    const bichoQtd = { ovo: 4, mel: 3, leite: 4, trufa: 2 };
    for (const [bk, b] of Object.entries(BICHOS)) {
      if ((e?.bichos?.[bk]?.length || 0) > 0 && ITENS[b.da]) {
        cands.push({ id: b.da, nome: ITENS[b.da].nome, qtd: bichoQtd[b.da] || 3, tem: Math.floor(e.despensa?.[b.da] || 0), fonte: 'despensa' });
      }
    }
    const esc = escolherMaisEscasso(e, cands, `ck2:${hoje}`) || { id: 'trigo', nome: CULTURAS.trigo.nome, qtd: 8 };
    return { ...base, item: esc.id, itemQtd: esc.qtd, desc: `+${esc.qtd} ${esc.nome}` };
  }
  if (cfg.tipo === 'obra') {
    const mat = e ? materialMaisEscasso(e) : 'tabua';
    return { ...base, materiais: 1, matId: mat, desc: `+1 ${MATERIAIS[mat]?.nome || 'Material'}` };
  }
  if (cfg.tipo === 'carta') {
    return { ...base, vales: 3, desc: '+3 Vales' };
  }
  if (cfg.tipo === 'chef') {
    const pratos = (e ? possiveis(e) : []).filter(id => RECEITAS[id] && RECEITAS[id].fabrica !== 'moinho' && ITENS[id]);
    const cands = pratos.map(id => ({ id, nome: ITENS[id].nome, qtd: 2, tem: Math.floor(e.despensa?.[id] || 0) }));
    const esc = escolherMaisEscasso(e, cands, `ck5:${hoje}`);
    if (esc) return { ...base, item: esc.id, itemQtd: esc.qtd, desc: `+${esc.qtd} ${esc.nome}` };
    return { ...base, coins: 150, turboMin: 30, desc: '+150 coins e +30m Turbo 2×' };
  }
  if (cfg.tipo === 'impulso') {
    return { ...base, vales: 3, turboMin: 45, desc: '+45m Turbo 2× e +3 Vales' };
  }
  // Dia 7 · Caixa Fartus
  const coins = Math.max(1500, Math.round((taxa * 2) / 50) * 50);
  return { ...base, coins, materiais: 2, turboMin: 60, desc: `+${coins} coins, +2 Materiais e +60m Turbo 2×` };
}
export function statusCheckin(e, agora) {
  const hoje = diaDe(agora);
  const ck = e?.checkin || { ultimoDia: null, seq: 0, ganhos: {} };
  const disponivel = ck.ultimoDia !== hoje;
  const seqAtual = ck.ultimoDia === hoje ? ck.seq : (ck.ultimoDia === hoje - 1 ? ck.seq : 0);
  const proxDia = disponivel ? ((seqAtual % CHECKIN_DIARIO.length) + 1) : Math.max(1, ((seqAtual - 1) % CHECKIN_DIARIO.length) + 1);
  const ganhos = (seqAtual === 0 || (disponivel && seqAtual >= CHECKIN_DIARIO.length)) ? {} : (ck.ganhos || {});
  const premio = (!disponivel && ganhos[proxDia]) ? ganhos[proxDia] : premioCheckinDia(e, proxDia, agora);
  return { disponivel, seq: seqAtual, hoje, premio, ganhos };
}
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
  laranjeira: { nome: 'Laranjeira', cultura: 'laranja', custo: 500,  tempo: 45 * MIN, rende: 14, colheitas: 3 },
  cafeeiro:   { nome: 'Cafeeiro',   cultura: 'cafe',    custo: 1500, tempo: 90 * MIN, rende: 22, colheitas: 3 },
  parreira:   { nome: 'Parreira',   cultura: 'uva',     custo: 3700, tempo: 2 * HORA, rende: 36, colheitas: 3 },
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
export const CONQ_FAZ_CATS = [
  { id: 'roca',     nome: 'Roça' },
  { id: 'fabricas', nome: 'Fábricas' },
  { id: 'bichos',   nome: 'Bichos' },
  { id: 'cargas',   nome: 'Entregas' },
  { id: 'social',   nome: 'Social' },
  { id: 'imperio',  nome: 'Império' },
];
// Vales: as de ajudar e trocar (social) pagam bem; as outras, só um agrado (6.2: eram 260 no total e
// sobrava vale sem ninguém precisar ajudar ninguém).
export const CONQUISTAS = [
  // ---- Roça & Colheita (10) ----
  { id: 'safra_1',        cat: 'roca',     nome: 'Mãos na Terra',        desc: 'Colha 25 vezes na fazenda',                       meta: 25,    coins: 150,  vales: 0,  prog: e => e.stats?.colheitas || 0 },
  { id: 'safra_2',        cat: 'roca',     nome: 'Roça Produtiva',       desc: 'Colha 150 vezes na fazenda',                      meta: 150,   coins: 250,  vales: 0,  prog: e => e.stats?.colheitas || 0 },
  { id: 'safra',          cat: 'roca',     nome: 'Primeira Safra',       desc: 'Colha 500 vezes na fazenda',                      meta: 500,   coins: 400,  vales: 1,  prog: e => e.stats?.colheitas || 0 },
  { id: 'safra_4',        cat: 'roca',     nome: 'Colheitadeira Humana', desc: 'Colha 2.500 vezes na fazenda',                    meta: 2500,  coins: 1200, vales: 1,  prog: e => e.stats?.colheitas || 0 },
  { id: 'colheita_10k',   cat: 'roca',     nome: 'Grande Colheita',      desc: 'Colha 10.000 vezes na fazenda',                   meta: 10000, coins: 2500, vales: 3,  prog: e => e.stats?.colheitas || 0 },
  { id: 'canteiros_10',   cat: 'roca',     nome: 'Horta Dobrada',        desc: 'Alcance 10 canteiros na fazenda',                 meta: 10,    coins: 350,  vales: 1,  prog: e => (e.canteiros || []).length },
  { id: 'canteiros_20',   cat: 'roca',     nome: 'Latifúndio',           desc: 'Alcance 20 canteiros na fazenda',                 meta: 20,    coins: 1000, vales: 1,  prog: e => (e.canteiros || []).length },
  { id: 'imperio_roca',   cat: 'roca',     nome: 'Império da Roça',      desc: 'Alcance 30 canteiros na fazenda',                 meta: 30,    coins: 2500, vales: 3,  prog: e => (e.canteiros || []).length },
  { id: 'sementes_5',     cat: 'roca',     nome: 'Variedade no Campo',   desc: 'Libere 5 culturas diferentes na fazenda',         meta: 5,     coins: 450,  vales: 1,  prog: e => Object.keys(CULTURAS).filter(k => e.culturas?.[k]).length },
  { id: 'sementes_todas', cat: 'roca',     nome: 'Catálogo Completo',    desc: 'Libere todas as culturas da fazenda',             meta: Object.keys(CULTURAS).length,     coins: 1800, vales: 2,  prog: e => Object.keys(CULTURAS).filter(k => e.culturas?.[k]).length },

  // ---- Fábricas & Maestria (13) ----
  { id: 'fab_1',          cat: 'fabricas', nome: 'Primeira Fornada',     desc: 'Produza 15 receitas nas fábricas',                meta: 15,    coins: 200,  vales: 0,  prog: e => e.stats?.fabricas || 0 },
  { id: 'fabricas',       cat: 'fabricas', nome: 'Mão na Massa',         desc: 'Produza 100 receitas nas fábricas',               meta: 100,   coins: 700,  vales: 1,  prog: e => e.stats?.fabricas || 0 },
  { id: 'fab_400',        cat: 'fabricas', nome: 'Linha de Produção',    desc: 'Produza 400 receitas nas fábricas',               meta: 400,   coins: 1400, vales: 2,  prog: e => e.stats?.fabricas || 0 },
  { id: 'fab_1200',       cat: 'fabricas', nome: 'Indústria Rural',      desc: 'Produza 1.200 receitas nas fábricas',             meta: 1200,  coins: 2500, vales: 3,  prog: e => e.stats?.fabricas || 0 },
  { id: 'const_2',        cat: 'fabricas', nome: 'Obra a Todo Vapor',    desc: 'Construa 2 fábricas na fazenda',                  meta: 2,     coins: 350,  vales: 1,  prog: e => Object.keys(FABRICAS).filter(f => e.fabricas?.[f]).length },
  { id: 'const_4',        cat: 'fabricas', nome: 'Polo Artesanal',       desc: 'Construa 4 fábricas na fazenda',                  meta: 4,     coins: 1000, vales: 1,  prog: e => Object.keys(FABRICAS).filter(f => e.fabricas?.[f]).length },
  { id: 'const_todas',    cat: 'fabricas', nome: 'Parque Industrial',    desc: 'Construa todas as 6 fábricas da fazenda',         meta: 6,     coins: 2200, vales: 2,  prog: e => Object.keys(FABRICAS).filter(f => e.fabricas?.[f]).length },
  { id: 'maestria',       cat: 'fabricas', nome: 'Mestre Artesão',       desc: 'Alcance Maestria ★ em qualquer fábrica',          meta: 1,     coins: 1000, vales: 2,  prog: e => Object.keys(FABRICAS).some(f => nivelMaestria(e, f) >= 1) ? 1 : 0 },
  { id: 'maestria_2',     cat: 'fabricas', nome: 'Artesão Experiente',   desc: 'Alcance Maestria ★★ em qualquer fábrica',         meta: 1,     coins: 1800, vales: 2,  prog: e => Object.keys(FABRICAS).some(f => nivelMaestria(e, f) >= 2) ? 1 : 0 },
  { id: 'lenda',          cat: 'fabricas', nome: 'Lenda da Roça',        desc: 'Alcance Maestria ★★★ em qualquer fábrica',        meta: 1,     coins: 3000, vales: 3,   prog: e => Object.keys(FABRICAS).some(f => nivelMaestria(e, f) >= 3) ? 1 : 0 },
  { id: 'mestre_tudo',    cat: 'fabricas', nome: 'Mestre de Tudo',       desc: 'Alcance Maestria ★ em todas as 6 fábricas',       meta: 6,     coins: 3500, vales: 3,   prog: e => Object.keys(FABRICAS).filter(f => nivelMaestria(e, f) >= 1).length },
  { id: 'mestres_1',      cat: 'fabricas', nome: 'Primeiro Especialista',desc: 'Contrate 1 Mestre de Fábrica',                    meta: 1,     coins: 600,  vales: 1,  prog: e => Object.keys(e.especialistas || {}).length },
  { id: 'mestres',        cat: 'fabricas', nome: 'Equipe de Elite',      desc: 'Contrate 3 Mestres de Fábrica',                   meta: 3,     coins: 2000, vales: 2,  prog: e => Object.keys(e.especialistas || {}).length },

  // ---- Bichos & Pomar (8) ----
  { id: 'bichos_5',       cat: 'bichos',   nome: 'Bicho Feliz',          desc: 'Alimente ou recolha 5 vezes nos cercados',        meta: 5,     coins: 150,  vales: 0,  prog: e => e.stats?.bichos || 0 },
  { id: 'bichos',         cat: 'bichos',   nome: 'Amigo dos Bichos',     desc: 'Alimente ou recolha 20 vezes nos cercados',       meta: 20,    coins: 500,  vales: 1,  prog: e => e.stats?.bichos || 0 },
  { id: 'bichos_100',     cat: 'bichos',   nome: 'Pecuarista',           desc: 'Alimente ou recolha 100 vezes nos cercados',      meta: 100,   coins: 1200, vales: 1,  prog: e => e.stats?.bichos || 0 },
  { id: 'bichos_350',     cat: 'bichos',   nome: 'Rei do Curral',        desc: 'Alimente ou recolha 350 vezes nos cercados',      meta: 350,   coins: 2200, vales: 2,  prog: e => e.stats?.bichos || 0 },
  { id: 'bicharada_2',    cat: 'bichos',   nome: 'Bicharada Crescendo',  desc: 'Tenha 2 tipos diferentes de animais na fazenda',  meta: 2,     coins: 450,  vales: 1,  prog: e => Object.keys(BICHOS).filter(b => (e.bichos?.[b]?.length || 0) > 0).length },
  { id: 'bicharada',      cat: 'bichos',   nome: 'Bicharada Completa',   desc: 'Tenha Galinha, Abelha, Vaca e Porco na fazenda',  meta: 4,     coins: 1500, vales: 2,  prog: e => Object.keys(BICHOS).filter(b => (e.bichos?.[b]?.length || 0) > 0).length },
  { id: 'pomar_2',        cat: 'bichos',   nome: 'Sombra e Água Fresca', desc: 'Tenha 2 árvores plantadas no Pomar',              meta: 2,     coins: 500,  vales: 1,  prog: e => (e.arvores || []).length },
  { id: 'pomar_farto',    cat: 'bichos',   nome: 'Pomar Farto',          desc: 'Tenha 6 árvores plantadas no Pomar',              meta: 6,     coins: 1200, vales: 1,  prog: e => (e.arvores || []).length },

  // ---- Cargas, Balcão & Banquete (9) ----
  { id: 'carga_1',        cat: 'cargas',   nome: 'Primeira Entrega',     desc: 'Despache 1 Carga Cooperativa completa',           meta: 1,     coins: 450,  vales: 1,  prog: e => e.stats?.cargas || 0 },
  { id: 'cargas',         cat: 'cargas',   nome: 'Despachante da Roça',  desc: 'Despache 3 Cargas Cooperativas completas',        meta: 3,     coins: 1200, vales: 2,  prog: e => e.stats?.cargas || 0 },
  { id: 'cargas_12',      cat: 'cargas',   nome: 'Rota Expressa',        desc: 'Despache 12 Cargas Cooperativas completas',       meta: 12,    coins: 1800, vales: 2,  prog: e => e.stats?.cargas || 0 },
  { id: 'cargas_30',      cat: 'cargas',   nome: 'Barão da Logística',   desc: 'Despache 30 Cargas Cooperativas completas',       meta: 30,    coins: 2800, vales: 3,  prog: e => e.stats?.cargas || 0 },
  { id: 'balcao_5',       cat: 'cargas',   nome: 'Bom Atendimento',      desc: 'Atenda 5 vizinhos no Balcão da fazenda',          meta: 5,     coins: 250,  vales: 0,  prog: e => e.stats?.balcao || 0 },
  { id: 'balcao_25',      cat: 'cargas',   nome: 'Balcão Movimentado',   desc: 'Atenda 25 vizinhos no Balcão da fazenda',         meta: 25,    coins: 800,  vales: 1,  prog: e => e.stats?.balcao || 0 },
  { id: 'balcao_80',      cat: 'cargas',   nome: 'Queridinho da Vila',   desc: 'Atenda 80 vizinhos no Balcão da fazenda',         meta: 80,    coins: 1800, vales: 2,  prog: e => e.stats?.balcao || 0 },
  { id: 'gourmet_1',      cat: 'cargas',   nome: 'Primeiro Banquete',    desc: 'Complete 1 Banquete Gourmet da Vila',             meta: 1,     coins: 1500, vales: 2,  prog: e => e.stats?.banquetes || 0 },
  { id: 'gourmet',        cat: 'cargas',   nome: 'Chef Gourmet',         desc: 'Complete 3 Banquetes Gourmet da Vila',            meta: 3,     coins: 3000, vales: 3,   prog: e => e.stats?.banquetes || 0 },

  // ---- Social, Comércio & Visitas (9) ----
  { id: 'ajudas_1',       cat: 'social',   nome: 'Mão Amiga',            desc: 'Ajude 1 caixa (!) ou árvore de um amigo',         meta: 1,     coins: 250,  vales: 1,  prog: e => e.stats?.ajudas || 0 },
  { id: 'ajudas',         cat: 'social',   nome: 'Bom Vizinho',          desc: 'Ajude 4 caixas (!) ou árvores de amigos',         meta: 4,     coins: 1000, vales: 5,  prog: e => e.stats?.ajudas || 0 },
  { id: 'ajudas_12',      cat: 'social',   nome: 'Pilar da Vizinhança',  desc: 'Ajude 12 caixas (!) ou árvores de amigos',        meta: 12,    coins: 1800, vales: 6,  prog: e => e.stats?.ajudas || 0 },
  { id: 'baus_3',         cat: 'social',   nome: 'Olho Vivo',            desc: 'Abra 3 Baús Misteriosos em visitas',              meta: 3,     coins: 300,  vales: 1,  prog: e => e.stats?.baus || 0 },
  { id: 'baus',           cat: 'social',   nome: 'Caçador de Baús',      desc: 'Abra 15 Baús Misteriosos em visitas',             meta: 15,    coins: 900,  vales: 4,  prog: e => e.stats?.baus || 0 },
  { id: 'baus_40',        cat: 'social',   nome: 'Explorador Nato',      desc: 'Abra 40 Baús Misteriosos em visitas',             meta: 40,    coins: 1800, vales: 6,  prog: e => e.stats?.baus || 0 },
  { id: 'trocas_1',       cat: 'social',   nome: 'Primeiro Escambo',     desc: 'Conclua 1 troca 1:1 no Jornal',                   meta: 1,     coins: 300,  vales: 2,  prog: e => e.stats?.trocas || 0 },
  { id: 'trocas',         cat: 'social',   nome: 'Rei do Escambo',       desc: 'Conclua 6 trocas 1:1 no Jornal',                  meta: 6,     coins: 900,  vales: 4,  prog: e => e.stats?.trocas || 0 },
  { id: 'barraca_5',      cat: 'social',   nome: 'Feirante de Sucesso',  desc: 'Faça 5 vendas na sua Barraquinha',                meta: 5,     coins: 700,  vales: 3,  prog: e => e.stats?.vendasBarraca || 0 },

  // ---- Marcos, Império & Estilo (11) ----
  { id: 'marco_2',        cat: 'imperio',  nome: 'Sítio Inaugurado',     desc: 'Alcance o Marco 2 (Sítio)',                       meta: 2,     coins: 300,  vales: 1,  prog: e => marcoFazenda(e) },
  { id: 'marco_3',        cat: 'imperio',  nome: 'Estância Próspera',    desc: 'Alcance o Marco 3 (Estância)',                    meta: 3,     coins: 800,  vales: 1,  prog: e => marcoFazenda(e) },
  { id: 'marco_4',        cat: 'imperio',  nome: 'Grande Fazenda',       desc: 'Alcance o Marco 4 (Fazenda)',                     meta: 4,     coins: 1500, vales: 2,  prog: e => marcoFazenda(e) },
  { id: 'fartus',         cat: 'imperio',  nome: 'Fazenda Fartus',       desc: 'Alcance o Marco 5 (Fazenda Fartus)',              meta: 5,     coins: 2500, vales: 3,  prog: e => marcoFazenda(e) },
  { id: 'terreno_2',      cat: 'imperio',  nome: 'Mais Espaço',          desc: 'Amplie o terreno da fazenda pro Nível 2',         meta: 2,     coins: 600,  vales: 1,  prog: e => e.niveis?.terreno || 0 },
  { id: 'terreno_4',      cat: 'imperio',  nome: 'Estância Monumental',  desc: 'Amplie o terreno da fazenda pro Nível 4',         meta: 4,     coins: 2000, vales: 2,  prog: e => e.niveis?.terreno || 0 },
  { id: 'bar_caprichado', cat: 'imperio',  nome: 'Bar Caprichado',       desc: 'Melhore o Bar até o nível 2 (Cozinha caprichada)',meta: 2,     coins: 1800, vales: 2,  prog: e => e.niveis?.bar || 0 },
  { id: 'decorador_1',    cat: 'imperio',  nome: 'Toque Pessoal',        desc: 'Coloque 1 decoração na fazenda',                  meta: 1,     coins: 250,  vales: 0,  prog: e => Object.keys(e.fazendaDecor || {}).filter(k => e.fazendaDecor[k]).length },
  { id: 'decorador',      cat: 'imperio',  nome: 'Fazenda Decorada',     desc: 'Coloque 4 decorações diferentes na fazenda',      meta: 4,     coins: 1000, vales: 1,  prog: e => Object.keys(e.fazendaDecor || {}).filter(k => e.fazendaDecor[k]).length },
  { id: 'estacoes',       cat: 'imperio',  nome: 'Quatro Estações',      desc: 'Libere todas as 4 estações do ano',               meta: 4,     coins: 1500, vales: 2,  prog: e => Object.keys(TEMAS_FAZENDA).filter(t => e.fazendaTemas?.[t]).length },
  { id: 'checkin_7',      cat: 'imperio',  nome: 'Semana Completa',      desc: 'Chegue ao Dia 7 no Calendário Diário',            meta: 7,     coins: 1200, vales: 1,  prog: e => Math.max(e.stats?.checkin || 0, e.checkin?.seq || 0) },
];
// O que os amigos veem: feita é a resgatada ou a que já bateu a meta (o resgate é só pegar o prêmio).
export const conquistasFeitas = e => ({
  faz: CONQUISTAS.filter(c => e.conquistas?.[c.id] || c.prog(e) >= c.meta).map(c => c.id),
  cas: e.clicker ? Object.entries(CK.CONQUISTAS).filter(([id, q]) => e.clicker.conq?.[id] || q.teste(e.clicker)).map(([id]) => id) : [],
});
// Quando cada uma foi feita (bateu a meta), pra data e pro pódio: o resgate pode ser dias depois.
// 0 = já estava feita antes de guardar a data (conta de antes da 6.2.4).
export function anotarConquistas(e, agora) {
  const antiga = !e.conqEm;
  e.conqEm ??= {};
  for (const c of CONQUISTAS) if (e.conqEm[c.id] == null && (e.conquistas?.[c.id] || c.prog(e) >= c.meta)) e.conqEm[c.id] = antiga ? 0 : agora;
}
export const RARIDADES_CONQ = {
  comum:    { id: 'comum',    nome: 'Comum',    ordem: 1 },
  incomum:  { id: 'incomum',  nome: 'Incomum',  ordem: 2 },
  rara:     { id: 'rara',     nome: 'Rara',     ordem: 3 },
  lendaria: { id: 'lendaria', nome: 'Lendária', ordem: 4 },
};
export function raridadeConquistaFaz(c) {
  if (!c) return 'comum';
  if (c.coins >= 2500 || (c.vales || 0) >= 5 || c.id === 'marco_5' || c.id === 'banquete_5' || c.id === 'maestria_todas') return 'lendaria';
  if (c.coins >= 1400 || (c.vales || 0) >= 3 || c.id === 'marco_4' || c.id === 'estacoes' || c.id === 'bar_caprichado') return 'rara';
  if (c.coins >= 600 || (c.vales || 0) >= 2) return 'incomum';
  return 'comum';
}
export function conquistasProntas(e) {
  if (!e) return 0;
  return CONQUISTAS.filter(c => !e.conquistas?.[c.id] && c.prog(e) >= c.meta).length;
}

export const TEMAS_FAZENDA = {
  primavera: { nome: 'Primavera', custo: 0,    desc: 'Grama verde clássica e flores pelo campo' },
  verao:     { nome: 'Verão',     custo: 1500, desc: 'Sol quente e gramado vibrante de tarde ensolarada' },
  outono:    { nome: 'Outono',    custo: 1500, desc: 'Folhas alaranjadas de outono caindo suavemente' },
  inverno:   { nome: 'Inverno',   custo: 1500, desc: 'Clima gelado com flocos de neve sobre a fazenda' },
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
// Se ninguém comprar em 6h (e o preço for justo, até 1,2× o valor base), um morador da vila compra.
export const BARRACA = { vagas: 4, maxQtd: 50, min: 0, max: 10, destaqueCooldown: 5 * MIN, destaqueDura: 35 * MIN, npcApos: 6 * HORA, npcMaxMult: 1.2 };
export const ARTESANAL_BONUS = [0, 0.20, 0.35, 0.50];
export const BARRACA_SOCIAL = { minPreco: 25, minValorBase: 20, valesVendedor: 1, vilaVendedor: 5, vilaComprador: 3 };
export const nivelArtesanalItem = (e, item) => {
  const fab = RECEITAS[item]?.fabrica;
  return fab ? nivelMaestria(e, fab) : 0;
};
export const qtdArtesanal = (e, item) => {
  const a = e?.artesanais?.[item];
  if (!Array.isArray(a)) return 0;
  return Math.floor((a[0] || 0) + (a[1] || 0) + (a[2] || 0) + 1e-6);
};
export const maiorNivelArtesanal = (e, item) => {
  const a = e?.artesanais?.[item];
  if (!Array.isArray(a)) return 0;
  if ((a[2] || 0) > 0.01) return 3;
  if ((a[1] || 0) > 0.01) return 2;
  if ((a[0] || 0) > 0.01) return 1;
  return 0;
};
export function registrarArtesanal(e, item, qtd, nivel) {
  const nv = Math.min(3, Math.max(0, Math.floor(nivel || 0)));
  if (!nv || !(qtd > 0)) return;
  e.artesanais ??= {};
  const a = Array.isArray(e.artesanais[item]) ? e.artesanais[item] : [0, 0, 0];
  a[nv - 1] = (a[nv - 1] || 0) + qtd;
  e.artesanais[item] = a;
}
export function consumirArtesanal(e, item, qtd) {
  const a = e?.artesanais?.[item];
  if (!Array.isArray(a) || !(qtd > 0)) return 0;
  let falta = qtd, bonusSoma = 0;
  for (let i = 2; i >= 0 && falta > 1e-6; i--) {
    const tem = a[i] || 0;
    if (tem <= 1e-6) continue;
    const usa = Math.min(tem, falta);
    a[i] = tem - usa < 0.01 ? 0 : tem - usa;
    falta -= usa;
    bonusSoma += usa * ARTESANAL_BONUS[i + 1];
  }
  if ((a[0] || 0) <= 0 && (a[1] || 0) <= 0 && (a[2] || 0) <= 0) delete e.artesanais[item];
  return bonusSoma / qtd;
}
// O selo sai junto com o item: o que foi embora por um caminho que não paga bônus (feira, barraquinha,
// receita) não pode deixar selo sobrando pros itens comuns que chegarem depois.
export function apararArtesanais(e) {
  for (const [item, a] of Object.entries(e.artesanais || {})) {
    let sobra = (a[0] || 0) + (a[1] || 0) + (a[2] || 0) - (e.despensa?.[item] || 0);
    for (let i = 0; i < 3 && sobra > 1e-6; i++) { const sai = Math.min(a[i] || 0, sobra); a[i] -= sai; sobra -= sai; }
    if (!(a[0] > 0.01 || a[1] > 0.01 || a[2] > 0.01)) delete e.artesanais[item];
  }
}
export function recompensaSocialBarraca(vendedor, comprador, oferta, vendedorChave, compradorChave, agora) {
  virarDia(vendedor, agora);
  virarDia(comprador, agora);
  const valorBase = valorDe(oferta.item) * oferta.qtd;
  if (oferta.preco < BARRACA_SOCIAL.minPreco || valorBase < BARRACA_SOCIAL.minValorBase) {
    return { valesVendedor: 0, vilaVendedor: 0, vilaComprador: 0 };
  }
  vendedor.vendasSociaisHoje ??= {};
  comprador.comprasSociaisHoje ??= {};
  let valesVendedor = 0, vilaVendedor = 0, vilaComprador = 0;
  if (!vendedor.vendasSociaisHoje[compradorChave]) {
    vendedor.vendasSociaisHoje[compradorChave] = true;
    valesVendedor = darVales(vendedor, BARRACA_SOCIAL.valesVendedor, agora);
    vilaVendedor = BARRACA_SOCIAL.vilaVendedor;
  }
  if (!comprador.comprasSociaisHoje[vendedorChave]) {
    comprador.comprasSociaisHoje[vendedorChave] = true;
    vilaComprador = BARRACA_SOCIAL.vilaComprador;
  }
  return { valesVendedor, vilaVendedor, vilaComprador };
}
export const faixaPreco = (k, qtd) => [Math.max(1, Math.ceil(valorDe(k) * qtd * BARRACA.min)), Math.max(1, Math.floor(valorDe(k) * qtd * BARRACA.max))];
export const tetoNpcBarraca = (k, qtd) => Math.max(1, Math.ceil(valorDe(k) * qtd * BARRACA.npcMaxMult));

function avancarBarracaNpc(e, agora) {
  if (!Array.isArray(e.barraca)) return;
  for (let vaga = 0; vaga < e.barraca.length; vaga++) {
    const o = e.barraca[vaga];
    if (!o) continue;
    if (o.em == null) { o.em = agora; continue; }
    if (agora - o.em < BARRACA.npcApos) continue;
    if (o.preco > tetoNpcBarraca(o.item, o.qtd)) continue;
    const npc = NPCS_BALCAO[Math.abs(Math.floor(o.em / 1000) + vaga * 7) % NPCS_BALCAO.length]?.nome || 'Um morador';
    // Vai pro cofre (como a feira do fazendeiro): o avancar roda fora da carteira no servidor,
    // e e.fichas aqui não existe; com ganhar() as coins sumiam.
    e.cofre += o.preco;
    e.barraca[vaga] = null;
    if (e.barracaDestaque?.vaga === vaga) e.barracaDestaque = null;
    e.barracaVendasNpc ??= [];
    e.barracaVendasNpc.push({ id: Math.floor(agora) * 10 + vaga, npc, item: o.item, qtd: o.qtd, preco: o.preco, em: agora });
    if (e.barracaVendasNpc.length > 5) e.barracaVendasNpc = e.barracaVendasNpc.slice(-5);
  }
}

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
    const blq = erroMarco(e, 'bicho', tipo);
    if (blq) return { ok: false, erro: blq };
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
      if (!bicho || !bichoPronto(bicho, tipo, agora, e)) continue;
      // só recolhe se couber a leva inteira (senão sobrava leite pela metade sumindo)
      const q = qtdBicho(tipo, e);
      if (livreDespensa(e) < q) return n ? { ok: true, recolhidos: n, cheia: true } : { ok: false, erro: 'Despensa cheia.' };
      guardar(e, BICHOS[tipo].da, q); bicho.comeu = null; n += q; bichosRec++;
    }
    if (!n) return { ok: false, erro: 'Nada pronto ainda.' };
    const drop = tentarDropMaterial(e, agora, 0.12);
    contarStat(e, 'bichos', bichosRec);
    return { ok: true, recolhidos: n, item: BICHOS[tipo].da, drop };
  },
  melhorarCercado(e, tipo) {
    if (!BICHOS[tipo]) return { ok: false, erro: 'Cercado desconhecido.' };
    if (!(e.bichos?.[tipo]?.length > 0)) return { ok: false, erro: 'Compre ao menos 1 animal aqui primeiro.' };
    const custo = custoCercado(e, tipo);
    if (custo == null) return { ok: false, erro: 'Esse cercado já está no nível máximo!' };
    const mReq = marcoCercado(e, tipo);
    if (mReq && marcoFazenda(e) < mReq) {
      return { ok: false, erro: `Desbloqueia no Marco ${mReq} (${MARCOS_FAZENDA[mReq - 1].nome}).` };
    }
    const mat = matCercado(e, tipo);
    if (!temMateriais(e, mat)) return { ok: false, erro: 'Faltam materiais (tábua/prego/corda).' };
    if (e.fichas < custo) return { ok: false, erro: 'Coins insuficientes.' };
    e.fichas -= custo;
    gastarMateriais(e, mat);
    e.cercados ??= {};
    e.cercados[tipo] = nivelCercado(e, tipo) + 1;
    return { ok: true, tipo, nivel: e.cercados[tipo] };
  },
  construir(e, id, pos = null) {
    const f = FABRICAS[id];
    if (!f) return { ok: false, erro: 'Escolha a fábrica.' };
    if (e.fabricas[id]) return { ok: false, erro: 'Já construída.' };
    const blq = erroMarco(e, 'fabrica', id);
    if (blq) return { ok: false, erro: blq };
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
    const blq = erroMarco(e, 'receita', receita);
    if (blq) return { ok: false, erro: blq };
    const f = e.fabricas[r.fabrica];
    if (!f) return { ok: false, erro: `Construa ${FABRICAS[r.fabrica].nome.toLowerCase()} primeiro.` };
    if (f.fila.length >= filaDe(e, r.fabrica)) return { ok: false, erro: 'Todos os espaços estão ocupados. Recolha o que ficou pronto.' };
    if (!temTudo(e, r.pede)) return { ok: false, erro: 'Faltam ingredientes.' };
    for (const [k, q] of Object.entries(r.pede)) tirar(e, k, q);
    // Produção paralela: cada espaço da fábrica começa a produzir na hora!
    f.fila.push({ receita, fim: agora + tempoReceita(e, receita, agora) });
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
      const multM = bonusDoDia(agora, e)?.id === 'maestria' ? 1.5 : 1;
      e.maestria[id] = (e.maestria[id] || 0) + Math.round(RECEITAS[p.receita].tempo * multM);
      n += faz; receitasRec++;
    }
    f.fila = restantes;
    if (!n) return { ok: false, erro: cheia ? 'Despensa cheia.' : 'Nada pronto ainda.' };
    const drop = tentarDropMaterial(e, agora, 0.14);
    contarStat(e, 'fabricas', receitasRec);
    ativarAlavancaQuente(e, 45, agora);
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
    let bonusArt = 0, totalVal = 0;
    for (const [k, q] of Object.entries(p.itens)) {
      tirar(e, k, q);
      const vItem = valorDe(k) * q;
      totalVal += vItem;
      if (e.artesanais?.[k]) bonusArt += consumirArtesanal(e, k, q) * vItem;
    }
    const multArt = totalVal > 0 ? 1 + (bonusArt / totalVal) : 1;
    const multDia = bonusDoDia(agora, e)?.id === 'balcao' ? 1.25 : 1;
    const multVila = (e?.vilaNivel || 0) >= 2 ? 1.10 : 1;
    const multPat = bonusVendas(e, agora);
    const mult = multDia * multVila * multPat * multArt;
    const paga = Math.round(p.paga * mult);
    ganhar(e, paga);
    e.balcao[i] = { volta: agora + BALCAO.espera };
    const drop = tentarDropMaterial(e, agora, 0.12);
    contarStat(e, 'balcao', 1);
    ativarAlavancaQuente(e, 60, agora);
    return { ok: true, valor: paga, drop };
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
    const bonusArt = e.artesanais?.[c.item] ? consumirArtesanal(e, c.item, c.qtd) : 0;
    c.cheia = true;
    c.ajuda = false;
    const paga = Math.round(c.paga * bonusVendas(e, agora) * (1 + bonusArt));
    ganhar(e, paga);
    ativarAlavancaQuente(e, 60, agora);
    return { ok: true, valor: paga, completa: cargaCompleta(e.carga), bonusArt: Math.round(bonusArt * 100) };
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
    const vales = darVales(e, 2 + (bonusDoDia(agora)?.id === 'solidario' ? 1 : 0), agora);
    const drop = tentarDropMaterial(e, agora, 0.30, true);
    contarStat(e, 'ajudas', 1);
    return { ok: true, valor, vales, drop };
  },
  despacharCarga(e, agora) {
    garantirCarga(e, agora);
    if (!cargaCompleta(e.carga)) return { ok: false, erro: 'Encha todas as caixas antes de despachar.' };
    const dest = destinoCarga(e.carga.destino);
    const expresso = Boolean(e.carga.expressoAte && agora <= e.carga.expressoAte);
    const seqAtual = e.cargaSeq || 0;
    const multSeq = 1 + Math.min(0.40, seqAtual * 0.10);
    const multDia = bonusDoDia(agora, e)?.id === 'cargas' ? 1.25 : 1;
    const multExp = expresso ? 1.25 : 1;
    const multPat = bonusVendas(e, agora);
    const bonus = Math.round(e.carga.bonus * multDia * multExp * multSeq * dest.multCoins * multPat);
    ganhar(e, bonus);
    const mats = [];
    const qtdMat = (e.carga.caixas.length >= 5 ? 2 : 1) + (dest.matExtra || 0);
    for (let k = 0; k < qtdMat; k++) {
      const m = (k > 0 && dest.matExtra) ? materialMaisEscasso(e) : sortearMaterial(e, Math.floor(agora / 1000) ^ Math.imul(e.carga.n + k + 7, 2246822519));
      guardar(e, m, 1);
      mats.push(m);
    }
    let valesExtra = 0;
    if (dest.vales > 0) { e.vales = (e.vales || 0) + dest.vales; valesExtra = dest.vales; }
    let turboMin = 0;
    if (dest.turboMin > 0) { e.turboAte = Math.max(agora, e.turboAte || 0) + dest.turboMin * MIN; turboMin = dest.turboMin; }
    e.cargaSeq = seqAtual + 1;
    e.carga = { volta: agora + CARGA.espera, proxima: e.carga.proxima };
    contarStat(e, 'cargas', 1);
    ativarAlavancaQuente(e, 60, agora);
    return { ok: true, bonus, materiais: mats, destino: dest.nome, expresso, seq: e.cargaSeq, valesExtra, turboMin };
  },
  trocarCarga(e, agora) {
    garantirCarga(e, agora);
    if (!e.carga?.caixas) return { ok: false, erro: 'Nenhuma carga ativa.' };
    e.cargaSeq = 0;
    e.carga = { volta: agora + CARGA.troca, proxima: e.carga.proxima };
    return { ok: true };
  },
  // ---- Banquete Gourmet da Vila (Marco 5) ----
  entregarPratoBanquete(e, i, agora) {
    if (marcoFazenda(e) < 5) return { ok: false, erro: 'Requer Marco 5 (Fazenda Fartus).' };
    garantirBanquete(e, agora);
    const b = e.banquete;
    const p = b?.pratos?.[i];
    if (!p) return { ok: false, erro: 'Esse prato não faz parte do banquete.' };
    if (p.entregue) return { ok: false, erro: 'Prato já entregue.' };
    if (quanto(e, p.item) < p.qtd - 1e-9) return { ok: false, erro: `Falta ${p.qtd}× ${nomeDe(p.item)}.` };
    tirar(e, p.item, p.qtd);
    p.entregue = true;
    const completo = b.pratos.every(x => x.entregue);
    if (!completo) return { ok: true, completo: false };
    const valorPago = bonusDoDia(agora, e)?.id === 'banquete' ? Math.round(b.paga * 1.25) : b.paga;
    ganhar(e, valorPago);
    e.vales = (e.vales || 0) + BANQUETE.vales;
    const mats = [];
    for (let k = 0; k < BANQUETE.materiais; k++) {
      const m = materialMaisEscasso(e);
      guardar(e, m, 1);
      mats.push(m);
    }
    e.turboAte = Math.max(agora, e.turboAte || 0) + BANQUETE.turboMin * MIN;
    contarStat(e, 'banquetes', 1);
    const nomeTema = b.nome;
    e.banquete = { volta: agora + BANQUETE.espera };
    return { ok: true, completo: true, valor: valorPago, vales: BANQUETE.vales, material: mats[0], materiais: mats, turboMin: BANQUETE.turboMin, nome: nomeTema };
  },
  trocarBanquete(e, agora) {
    if (marcoFazenda(e) < 5) return { ok: false, erro: 'Requer Marco 5 (Fazenda Fartus).' };
    garantirBanquete(e, agora);
    if (!e.banquete?.pratos) return { ok: false, erro: 'Nenhum banquete ativo.' };
    e.banquete = { volta: agora + BANQUETE.troca };
    return { ok: true };
  },
  resgatarCheckin(e, agora) {
    const st = statusCheckin(e, agora);
    if (!st.disponivel) return { ok: false, erro: 'Você já resgatou o bônus diário hoje. Volte amanhã!' };
    const novoSeq = (st.seq % CHECKIN_DIARIO.length) + 1;
    const p = premioCheckinDia(e, novoSeq, agora);
    if (p.coins > 0) ganhar(e, p.coins);
    if (p.vales > 0) e.vales = (e.vales || 0) + p.vales;
    const mats = [];
    for (let k = 0; k < p.materiais; k++) {
      const m = (k === 0 && p.matId) ? p.matId : materialMaisEscasso(e);
      guardar(e, m, 1);
      mats.push(m);
    }
    if (p.item && p.itemQtd > 0) {
      if (CULTURAS[p.item]) e.estoque[p.item] = (e.estoque[p.item] || 0) + p.itemQtd;
      else if (ITENS[p.item]) e.despensa[p.item] = (e.despensa[p.item] || 0) + p.itemQtd;
    }
    if (p.turboMin > 0) e.turboAte = Math.max(agora, e.turboAte || 0) + p.turboMin * MIN;
    const ganhos = novoSeq === 1 ? {} : { ...(st.ganhos || {}) };
    ganhos[novoSeq] = { ...p, mats };
    e.checkin = { ultimoDia: st.hoje, seq: novoSeq, ganhos };
    e.stats ??= {}; e.stats.checkin = Math.max(e.stats.checkin || 0, novoSeq); // o dia 8 volta pro 1, e a conquista não pode voltar junto
    return {
      ok: true, dia: novoSeq, nome: p.nome, titulo: p.titulo, desc: p.desc,
      coins: p.coins, vales: p.vales, materiais: mats, turboMin: p.turboMin,
      item: p.item, itemQtd: p.itemQtd,
    };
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
      // Mesmo sorteio da fazenda: se o pacote desse justo o que falta, ninguém precisaria trocar.
      const m = sortearMaterial(e, Math.floor(agora / 1000) ^ Math.imul(e.vales + k + 13, 1597334677));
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
    const fatorPomar = bonusDoDia(agora, e)?.id === 'pomar' ? 0.75 : 1;
    e.arvores.push({ tipo, colheitas: a.colheitas, murcha: false, revivida: false, ajuda: false, pronto: agora + Math.round(a.tempo * fatorPomar) });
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
    const bonusRevivida = Boolean(ar.revivida);
    const rende = bonusRevivida ? Math.round(cfg.rende * 1.3) : cfg.rende;
    const { sobra, saiu } = guardarColheita(e, cfg.cultura, rende);
    let venda = sobra ? venderPorcoes(e, cfg.cultura, sobra) : 0;
    for (const [k, q] of Object.entries(saiu)) venda += venderPorcoes(e, k, q);
    ar.colheitas--;
    if (ar.colheitas <= 0) {
      ar.murcha = true;
      ar.pronto = null;
    } else {
      ar.pronto = agora + Math.round(cfg.tempo * (bonusDoDia(agora, e)?.id === 'pomar' ? 0.75 : 1));
    }
    const drop = tentarDropMaterial(e, agora, 0.15);
    contarStat(e, 'colheitas', 1);
    return { ok: true, porcoes: rende - sobra, venda, murcha: ar.murcha, bonusRevivida, drop };
  },
  pedirAjudaArvore(e, i) {
    const ar = e.arvores?.[i];
    if (!ar || !ar.murcha) return { ok: false, erro: 'Essa árvore não está murcha.' };
    if (ar.revivida) return { ok: false, erro: 'Já foi revivida uma vez. Pode cortar e plantar outra.' };
    if (ar.ajuda) return { ok: false, erro: 'Já pediu ajuda nessa árvore.' };
    ar.ajuda = true;
    return { ok: true };
  },
  cortarArvore(e, i, agora = e.ultimo) {
    const ar = e.arvores?.[i];
    if (!ar) return { ok: false, erro: 'Árvore não encontrada.' };
    let tabua = false;
    if (ar.murcha) {
      const rnd = sorteador(Math.floor((e.inicio || 1) / 1000) ^ Math.floor((agora || 1) / 1000) ^ Math.imul(i + 7, 2654435761))();
      if (rnd < 0.35) {
        guardar(e, 'tabua', 1);
        tabua = true;
      }
    }
    e.arvores.splice(i, 1);
    garantirFazendaLayout(e);
    return { ok: true, tabua };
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
    const extraVale = bonusDoDia(agora, e)?.id === 'visitas' ? 1 : 0;
    if (extraVale) e.vales = (e.vales || 0) + extraVale;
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
    return { ok: true, id, nome: c.nome, desc: c.desc, coins: c.coins, vales: c.vales, raridade: raridadeConquistaFaz(c) };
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
      if (atual.dono) atual.dono = validas; else atual.receitas = validas; // com o Ministro, mexe só nas do dono
    }
    if (cfg?.meta != null && METAS_ESTOQUE.includes(Number(cfg.meta))) {
      atual.meta = Number(cfg.meta);
    }
    if (agora != null && !atual.pausado) operarEspecialistas(e, agora);
    return { ok: true, config: { ...atual } };
  },
  // ---- Ministro da Colheita (Automação Progressiva: Marco 3 → 4 → 5 · contrato 24h) ----
  contratarMinistro(e, diretriz, agora) {
    if (marcoFazenda(e) < MINISTRO.marco) {
      return { ok: false, erro: `Desbloqueia no Marco ${MINISTRO.marco} (${MARCOS_FAZENDA[MINISTRO.marco - 1].nome}).` };
    }
    const nv = nivelMinistro(e);
    const ativo = ministroAtivo(e, agora);
    if (ativo && e.ministro.ate - agora > MINISTRO.renovarAntes) {
      return { ok: false, erro: 'O Ministro já está em expediente. Renove quando faltarem menos de 4h.' };
    }
    const primeiraVez = !e.ministro?.contratado;
    const custoV = primeiraVez ? MINISTRO.custoVales : MINISTRO.renovarVales;
    const custoC = nv.custoCoins;
    if (e.fichas < custoC) return { ok: false, erro: `Precisa de ${custoC} coins.` };
    if ((e.vales || 0) < custoV) {
      return { ok: false, erro: `Precisa de ${custoV} ${custoV === 1 ? 'Vale' : 'Vales'}-Agradecimento (ajude amigos e a Vila!).` };
    }
    const dirPedida = MINISTRO_DIRETRIZES[diretriz] ? diretriz : (e.ministro?.diretriz || 'lucro');
    const dir = nv.diretrizes.includes(dirPedida) ? dirPedida : 'lucro';
    e.fichas -= custoC;
    e.vales -= custoV;
    const base = ativo ? e.ministro.ate : agora;
    e.ministro = {
      contratado: true,
      ate: Math.min(agora + MINISTRO.duracao, base + MINISTRO.duracao),
      diretriz: dir,
      ultimoCiclo: 0,
      log: { canteiros: 0, fabricas: 0, vendas: 0, coins: 0 },
      diag: null,
    };
    operarMinistro(e, agora, true);
    return { ok: true, primeiraVez, ministro: e.ministro, nivel: nv.nivel, titulo: nv.titulo, custoCoins: custoC };
  },
  diretrizMinistro(e, diretriz, agora) {
    if (!MINISTRO_DIRETRIZES[diretriz]) return { ok: false, erro: 'Diretriz desconhecida.' };
    const reqM = MINISTRO_DIR_MARCO[diretriz] || MINISTRO.marco;
    if (marcoFazenda(e) < reqM) {
      return { ok: false, erro: `A diretriz "${MINISTRO_DIRETRIZES[diretriz].nome}" libera no Marco ${reqM}.` };
    }
    e.ministro ??= { contratado: false, ate: 0, diretriz, ultimoCiclo: 0, log: { canteiros: 0, fabricas: 0, vendas: 0, coins: 0 }, diag: null };
    e.ministro.diretriz = diretriz;
    if (ministroAtivo(e, agora)) operarMinistro(e, agora, true);
    return { ok: true, diretriz };
  },
  limiteDespensa(e, item, limite) {
    if (!e.niveis?.despenseiro) return { ok: false, erro: 'Contrate o Despenseiro primeiro.' };
    if (!ehItem(item) || !LIMITES_DESPENSA.includes(limite)) return { ok: false, erro: 'Limite inválido.' };
    e.limitesDespensa ??= {};
    if (limite) e.limitesDespensa[item] = limite; else delete e.limitesDespensa[item];
    const antes = e.vendasDespensa?.qtd || 0;
    venderExcedente(e);
    return { ok: true, item, limite, vendidos: (e.vendasDespensa?.qtd || 0) - antes };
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
  porNaBarraca(e, vaga, item, qtd, preco, agora = Date.now()) {
    garantirBarracaVagas(e);
    if (!(vaga >= 0 && vaga < vagasBarraca(e)) || e.barraca[vaga]) return { ok: false, erro: 'Essa vaga está ocupada.' };
    if (!ehNegociavel(item) || !Number.isInteger(qtd) || qtd < 1 || qtd > BARRACA.maxQtd) return { ok: false, erro: 'Escolha o que vender.' };
    const [min, max] = faixaPreco(item, qtd);
    if (!Number.isInteger(preco) || preco < min || preco > max) return { ok: false, erro: `O preço vai de ${min} a ${max}.` };
    if (quanto(e, item) < qtd - 1e-9) return { ok: false, erro: 'Você não tem isso tudo.' };
    tirar(e, item, qtd);
    const art = nivelArtesanalItem(e, item);
    e.barraca[vaga] = art > 0 ? { item, qtd, preco, em: agora, artesanal: art } : { item, qtd, preco, em: agora };
    return { ok: true, artesanal: art };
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
    if (oferta.artesanal > 0) registrarArtesanal(e, oferta.item, oferta.qtd, oferta.artesanal);
    return { ok: true, artesanal: oferta.artesanal || 0 };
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
  contarStat(e, 'vendasBarraca', 1);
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
  ar.pronto = agora + Math.round(ARVORES[ar.tipo].tempo * (bonusDoDia(agora, e)?.id === 'pomar' ? 0.75 : 1));
  return ar;
}
export function recompensarReviverArvore(e, agora) {
  const valor = Math.max(25, Math.floor(taxaHora(e, agora) / 3));
  ganhar(e, valor);
  const vales = darVales(e, 1 + (bonusDoDia(agora)?.id === 'solidario' ? 1 : 0), agora);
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
// Troca fechada dá 1 Vale pros dois, só na primeira do dia entre a mesma dupla (e dentro do VALES_DIA).
export function premiarTroca(a, b, chaveA, chaveB, agora) {
  virarDia(a, agora); virarDia(b, agora);
  a.trocasValeHoje ??= {}; b.trocasValeHoje ??= {};
  if (a.trocasValeHoje[chaveB] || b.trocasValeHoje[chaveA]) return { a: 0, b: 0 };
  a.trocasValeHoje[chaveB] = true; b.trocasValeHoje[chaveA] = true;
  return { a: darVales(a, 1, agora), b: darVales(b, 1, agora) };
}

// ==== Social Cooperativo: Cooperativa da Vila (Marco 2), Pedidos da Vizinhança (Marco 2), Regar e NPCs do Balcão ====

export const VILA_MARCO = 2;
export const VILA_DOACAO_DIA = 35;
export const VILA_MIN_ESTRELA = 150;
export const VILA_PONTOS = {
  caixa: 8, arvore: 6, pedido: 6, pedidoMax: 18, regar: 5, carga: 6, banquete: 15, aplauso: 2,
  material: 12,
};
// Doação pra obra: a porção de cada tipo e os pontos dela. Os pontos crescem com a raiz do valor em coins: 2 rações
// (2 coins) dão 1 ponto, 2 sucos dão 8 e 2 tortas tropicais, 30. Direto pelo valor, uma torta fecharia o dia sozinha.
export const porcaoDoacao = item => ehMaterial(item) ? 1 : ehCultura(item) ? 5 : 2;
export const pontosDoacao = item => ehMaterial(item) ? VILA_PONTOS.material : Math.max(1, Math.round(Math.sqrt(valorDe(item) * porcaoDoacao(item))));
// metaBase é por pessoa que já pode ajudar. prazo: dias de temporada até a obra sair sozinha, se faltar ponto.
export const COOPERATIVA_ESTAGIOS = [
  { nivel: 0, nome: 'Canteiro de Obras',   sprite: 'cassino/vila_0_obra.png',      metaBase: 0,    buff: 'A obra da Colheita está começando!' },
  { nivel: 1, nome: 'Poço da Praça',       sprite: 'cassino/vila_1_poco.png',      metaBase: 110,  prazo: 6,  buff: '+5% velocidade nos canteiros pra todos' },
  { nivel: 2, nome: 'Fonte dos Amigos',    sprite: 'cassino/vila_2_fonte.png',     metaBase: 250,  prazo: 10, buff: '+10% coins no Balcão pra todos' },
  { nivel: 3, nome: 'Armazém Comunitário', sprite: 'cassino/vila_3_armazem.png',   metaBase: 430,  prazo: 14, buff: '+1 vaga extra na Barraquinha pra todos' },
  { nivel: 4, nome: 'Praça da Vila',       sprite: 'cassino/vila_4_praca.png',     metaBase: 700,  prazo: 21, buff: '+8% velocidade nas fábricas pra todos' },
  { nivel: 5, nome: 'Monumento Fartus',    sprite: 'cassino/vila_5_monumento.png', metaBase: 1050, prazo: 28, buff: '+1 ★ bônus no fim da temporada (≥ 150 pts)' },
];
export const nivelVilaPrazo = ms => COOPERATIVA_ESTAGIOS.filter(s => s.prazo && ms >= s.prazo * DIA).length;
// nivelMin: o maior nível já alcançado na temporada. A meta cresce com quem está ativo,
// então sem isso a Vila descia de nível (e perdia os bônus) quando mais amigos voltavam a jogar.
export function estagioVila(pontos, ativos = 1, nivelMin = 0) {
  const n = Math.max(1, Math.min(10, Math.floor(ativos || 1)));
  let atual = COOPERATIVA_ESTAGIOS[Math.max(0, Math.min(COOPERATIVA_ESTAGIOS.length - 1, Math.floor(nivelMin) || 0))];
  for (const st of COOPERATIVA_ESTAGIOS) {
    if (st.nivel > atual.nivel && pontos >= st.metaBase * n) atual = st;
  }
  const prox = COOPERATIVA_ESTAGIOS[atual.nivel + 1] || null;
  const metaAtual = atual.metaBase * n;
  const metaProx = prox ? prox.metaBase * n : metaAtual;
  const pct = prox ? Math.max(0, Math.min(100, ((pontos - metaAtual) / Math.max(1, metaProx - metaAtual)) * 100)) : 100;
  return { nivel: atual.nivel, atual, prox, metaAtual, metaProx, pct, ativos: n };
}

export const PEDIDO_VIZ = {
  marco: 2,
  cooldown: 8 * HORA,
  validade: 24 * HORA,
  coinsFator: 0.30,
  limites: { cultura: 8, basico: 4, prato: 2, material: 2 },
};
const ITENS_BASICOS_PEDIDO = new Set(['ovo', 'mel', 'leite', 'trufa', 'racao', 'farinha', 'acucar']);
export function limitePedidoItem(item) {
  if (ehCultura(item)) return PEDIDO_VIZ.limites.cultura;
  if (ehMaterial(item)) return PEDIDO_VIZ.limites.material;
  if (ITENS_BASICOS_PEDIDO.has(item)) return PEDIDO_VIZ.limites.basico;
  if (RECEITAS[item] && ITENS[item]) return PEDIDO_VIZ.limites.prato;
  return 0;
}
export function itensPediveis(e) {
  if (!e || marcoFazenda(e) < PEDIDO_VIZ.marco) return [];
  const lista = [];
  for (const k of Object.keys(CULTURAS)) if (e.culturas?.[k]) lista.push(k);
  const poss = new Set(possiveis(e));
  for (const k of Object.keys(ITENS)) if (poss.has(k) && limitePedidoItem(k) > 0) lista.push(k);
  for (const k of Object.keys(MATERIAIS)) lista.push(k);
  return lista;
}
export function podePedirItem(e, item) {
  if (!e || marcoFazenda(e) < PEDIDO_VIZ.marco) return false;
  if (limitePedidoItem(item) <= 0) return false;
  if (ehMaterial(item)) return true;
  if (ehCultura(item)) return Boolean(e.culturas?.[item]);
  return possiveis(e).includes(item);
}
export function coinsDoacaoPedido(item, qtd = 1) {
  return Math.max(5, Math.round(valorDe(item) * qtd * PEDIDO_VIZ.coinsFator));
}

export const REGAR = { turboMin: 15, maxRecebidasDia: 3 };
export const APLAUSOS_DIA = 5;

export function doarParaVila(e, item, agora) {
  virarDia(e, agora);
  if (marcoFazenda(e) < VILA_MARCO) return { ok: false, erro: `A Cooperativa da Vila libera no Marco ${VILA_MARCO} (${MARCOS_FAZENDA[VILA_MARCO - 1].nome}).` };
  if (!ehNegociavel(item)) return { ok: false, erro: 'Escolha um item pra doar.' };
  const usado = e.vilaDoacaoHoje || 0;
  if (usado >= VILA_DOACAO_DIA) return { ok: false, erro: `Você já doou o máximo de hoje (${VILA_DOACAO_DIA} pts). Amanhã tem mais!` };
  const qtd = porcaoDoacao(item), pts = pontosDoacao(item);
  if (quanto(e, item) < qtd - 1e-9) return { ok: false, erro: `Precisa de ${qtd}× ${nomeDe(item)} pra doar.` };
  // Nunca joga pontos fora na última doação do dia: entrega o valor cheio do item doado e fecha o limite diário.
  tirar(e, item, qtd);
  e.vilaDoacaoHoje = usado + pts;
  e.vilaPontos = (e.vilaPontos || 0) + pts;
  return { ok: true, item, qtd, pts, vales: 0, restanteHoje: Math.max(0, VILA_DOACAO_DIA - e.vilaDoacaoHoje) };
}

// jaDoado: quanto esse doador já tinha posto nesse pedido. Doar aos poucos rende o mesmo
// que doar tudo de uma vez: coins pelo total, e o Vale e a ajuda só na primeira doação.
export function doarNoPedido(e, item, qtd, agora, jaDoado = 0) {
  virarDia(e, agora);
  if (!ehNegociavel(item) || !Number.isInteger(qtd) || qtd < 1) return { ok: false, erro: 'Quantidade inválida.' };
  if (quanto(e, item) < qtd - 1e-9) return { ok: false, erro: `Você não tem ${qtd}× ${nomeDe(item)}.` };
  tirar(e, item, qtd);
  const valor = coinsDoacaoPedido(item, jaDoado + qtd) - (jaDoado > 0 ? coinsDoacaoPedido(item, jaDoado) : 0);
  if (valor > 0) ganhar(e, valor);
  const primeira = !(jaDoado > 0);
  const vales = primeira ? darVales(e, 1, agora) : 0;
  if (primeira) contarStat(e, 'ajudas', 1);
  return { ok: true, valor, vales };
}
export function entregarNoPedidoDono(e, item, qtd) {
  if (ehMaterial(item)) {
    e.materiais ??= { tabua: 0, prego: 0, corda: 0 };
    e.materiais[item] = (e.materiais[item] || 0) + qtd;
  } else if (ehCultura(item)) {
    e.estoque[item] = (e.estoque[item] || 0) + qtd;
  } else if (ITENS[item]) {
    e.despensa[item] = (e.despensa[item] || 0) + qtd;
  }
}

export function regarFazendaAmigo(eVisitante, eDono, chaveAmigo, agora) {
  virarDia(eVisitante, agora);
  virarDia(eDono, agora);
  eVisitante.regadasDadasHoje ??= {};
  if (eVisitante.regadasDadasHoje[chaveAmigo]) return { ok: false, erro: 'Você já deu uma mão nesta fazenda hoje!' };
  if ((eDono.regadasRecebidasHoje || 0) >= REGAR.maxRecebidasDia) {
    return { ok: false, erro: 'Essa fazenda já recebeu todas as ajudas de rega de hoje!' };
  }
  eVisitante.regadasDadasHoje[chaveAmigo] = true;
  eDono.regadasRecebidasHoje = (eDono.regadasRecebidasHoje || 0) + 1;
  eDono.turboAte = Math.max(agora, eDono.turboAte || 0) + REGAR.turboMin * MIN;
  const vales = darVales(eVisitante, 1, agora);
  contarStat(eVisitante, 'ajudas', 1);
  return { ok: true, turboMin: REGAR.turboMin, vales };
}

// Clientes fixos carismáticos do Balcão (NPCs da vila — grade 6×4 em cassino/npcs.png)
export const NPCS_BALCAO = [
  { nome: 'Sr. Carlos',   sprite: [1, 0], cor: '#5c7a4d' },
  { nome: 'Dona Márcia',  sprite: [3, 2], cor: '#b85d6f' },
  { nome: 'Atanael',      sprite: [3, 0], cor: '#4a7fa5' },
  { nome: 'Ângela',       sprite: [0, 0], cor: '#9c66a8' },
  { nome: 'Tadeu',        sprite: [4, 2], cor: '#a87842' },
  { nome: 'Milena',       sprite: [1, 1], cor: '#d47e42' },
  { nome: 'Luffy',        sprite: [1, 2], cor: '#c93c3c' },
  { nome: 'Sr. Gato',     sprite: [4, 0], cor: '#6c7a89' },
  { nome: 'Branquinha',   sprite: [5, 1], cor: '#8e9e82' },
  { nome: 'Seu Zé',       sprite: [2, 2], cor: '#7d6644' },
  { nome: 'Tia Neide',    sprite: [5, 2], cor: '#c26d8a' },
  { nome: 'Bento',        sprite: [2, 1], cor: '#4f8f7a' },
  { nome: 'Cacau',        sprite: [3, 1], cor: '#8a5634' },
  { nome: 'Dudu',         sprite: [0, 3], cor: '#5a6fb8' },
  { nome: 'Dona Lúcia',   sprite: [0, 1], cor: '#a68238' },
  { nome: 'Chico',        sprite: [2, 3], cor: '#588a48' },
  { nome: 'Pipoca',       sprite: [4, 1], cor: '#d49a38' },
];
