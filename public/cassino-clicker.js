// Cassino clicker (temporada 2): as máquinas faturam fichas do cassino (F$, moeda própria e
// sem limite). Coins só saem pelo câmbio (pacotes que ficam mais caros a cada compra no dia)
// e pelo bar. Assim o F$ explode e as coins da carteira crescem devagar.
// Arquivo separado do cassino-regras.js de propósito: aqui nada importa de lá; o que vem da
// conta (fama, equipe, cardápio do bar) chega pelo "ctx".

export const SEG = 1e3, MIN = 60e3, HORA = 3600e3;

// Andares do prédio: do boteco caindo aos pedaços até a Sala VIP. Cada andar tem 3 jogos só dele.
export const ANDARES = [
  { id: 'terreo', nome: 'Térreo',   sigla: 'T',   tema: 'Boteco',            custo: 0 },
  { id: 'a1',     nome: '1º andar', sigla: '1',   tema: 'Cassino de bairro', custo: 67e3 },
  { id: 'a2',     nome: '2º andar', sigla: '2',   tema: 'Grande Salão',      custo: 2e9 },
  { id: 'vip',    nome: 'Sala VIP', sigla: 'VIP', tema: 'Salão Imperial',    custo: 3e12,   vip: true },
];
export const ANDAR = Object.fromEntries(ANDARES.map(a => [a.id, a]));
export const COMUNS = ANDARES.filter(a => !a.vip).length - 1; // andares comuns compráveis

// 12 jogos. custo/fps são da 1ª unidade; o boteco e o 1º andar sobem rápido (~16 a 30×) e o
// Grande Salão e a VIP esticam a temporada: o último jogo sai perto do dia 13 pra quem joga 8 h por dia, 15 pra
// 2 h e 23 pra quem joga 15 min, sem passar de uns 5 dias sem nada novo (RESUMO=1 em scripts/simular-temporada.mjs). Cada andar custa o mesmo que o 1º jogo que
// libera. libera = andares comuns comprados que ele pede (ou 'vip'). O id é também a peça do salão (PECAS em cassino-regras.js).
// pecas: com quantas unidades aparece cada mesa no salão (a 1ª com 1, a 2ª com…). Depois disso a
// compra melhora o material das que já estão lá (materialDe).
export const MAQ = {
  domino:     { nome: 'Dominó',             libera: 0,     custo: 15,     fps: 0.1,   pecas: [1, 5, 10, 20, 35, 60] },
  truco:      { nome: 'Truco',              libera: 0,     custo: 250,    fps: 0.7,   pecas: [1, 8, 20, 40] },
  sinuca:     { nome: 'Sinuca',             libera: 0,     custo: 4.1e3,  fps: 4.9,   pecas: [1, 10, 20, 35, 60] },
  caca:       { nome: 'Caça-níquel',        libera: 1,     custo: 67e3,   fps: 34,    pecas: [1, 2, 3, 4, 6, 8, 10, 12, 15, 18, 21, 24, 28, 32, 36, 40, 45, 50, 55, 60, 65, 70, 75, 80] },
  vinte:      { nome: 'Mesa de 21',         libera: 1,     custo: 2e6,    fps: 240,   pecas: [1, 8, 20, 40] },
  roleta:     { nome: 'Roleta',             libera: 1,     custo: 60e6,   fps: 1.7e3, pecas: [1, 15, 40] },
  mesadados:  { nome: 'Mesa de dados',      libera: 2,     custo: 2e9,    fps: 12e3,  pecas: [1, 8, 20, 40] },
  cavalos:    { nome: 'Corrida de cavalos', libera: 2,     custo: 60e9,   fps: 82e3,  pecas: [1, 20] },
  poker:      { nome: 'Mesa de poker',      libera: 2,     custo: 500e9,  fps: 580e3, pecas: [1, 10, 20, 35, 60] },
  bacara:     { nome: 'Bacará',             libera: 'vip', custo: 3e12,   fps: 4e6,   pecas: [1, 8, 20, 40], vip: true },
  roletavip:  { nome: 'Roleta VIP',         libera: 'vip', custo: 40e12,  fps: 28e6,  pecas: [1, 15, 35], vip: true },
  pokervip:   { nome: 'Poker VIP',          libera: 'vip', custo: 300e12, fps: 180e6, pecas: [1, 12, 30], vip: true },
};
export const IDS = Object.keys(MAQ);
export const CRESCE = 1.15;
export const maqLiberada = (c, id) => MAQ[id].libera === 'vip' ? Boolean(c.vip) : (c.andares || 0) >= MAQ[id].libera;
export const andarDe = id => MAQ[id].vip ? 'vip' : ANDARES[MAQ[id].libera].id;
export const jogosDo = andar => IDS.filter(id => andarDe(id) === andar);
// Mesas no salão com n unidades compradas, e quantas faltam pra próxima aparecer.
export const mesasDe = (id, n) => MAQ[id].pecas.filter(q => n >= q).length;
export const proximaMesa = (id, n) => MAQ[id].pecas.find(q => q > n) || null;
// Material das mesas: muda nos mesmos marcos em que o jogo passa a render o dobro.
export const MATERIAIS = [{ em: 0, nome: 'Gasta' }, { em: 25, nome: 'Bronze' }, { em: 50, nome: 'Prata' }, { em: 100, nome: 'Ouro' }, { em: 200, nome: 'Diamante' }];
export const materialDe = n => MATERIAIS.filter(m => n >= m.em).length - 1;
// O boteco se conserta sozinho conforme ele cresce (soma das unidades dos jogos do térreo).
export const REFORMA = [
  { id: 'goteira', em: 10, nome: 'goteira consertada' }, { id: 'luz', em: 30, nome: 'luz arrumada' },
  { id: 'reboco', em: 60, nome: 'parede rebocada' },     { id: 'piso', em: 100, nome: 'piso trocado' },
  { id: 'lixo', em: 150, nome: 'lixo pra fora, TV na parede' }, { id: 'letreiro', em: 200, nome: 'letreiro aceso e caça-níquel consertado' },
];
export const unidadesBoteco = c => jogosDo('terreo').reduce((t, id) => t + (c.maq[id] || 0), 0);
export const reformas = c => REFORMA.filter(r => unidadesBoteco(c) >= r.em).length;
// O caça-níquel torto do boteco (e a alavanca do painel, que é ele) fica novo no fim da reforma.
export const maquinaTorta = c => reformas(c) < REFORMA.length;
// Andares abertos, de baixo pra cima.
export const andaresAbertos = c => ANDARES.filter(a => a.id === 'terreo' || (a.vip ? c.vip : ANDARES.indexOf(a) <= (c.andares || 0)));
export const andarAberto = (c, id) => andaresAbertos(c).some(a => a.id === id);
// O próximo andar à venda (os comuns em ordem; a VIP depois do último comum).
export function proximoAndar(c) {
  if ((c.andares || 0) < COMUNS) return ANDARES[(c.andares || 0) + 1];
  return c.vip ? null : ANDAR.vip;
}
// Marcos por quantidade: ao chegar em cada número, aquela máquina rende o dobro.
export const MARCOS = [25, 50, 100, 150, 200, 300, 400, 500];
// Com TODAS as máquinas comuns acima de um marco, tudo rende mais.
export const MARCO_GERAL = 1.5;

// Melhorias de máquina: liberam com N unidades e dobram a produção daquela máquina.
export const TIERS = [
  { tem: 1, custo: 10 }, { tem: 5, custo: 50 }, { tem: 25, custo: 500 },
  { tem: 50, custo: 5e4 }, { tem: 100, custo: 5e6 }, { tem: 150, custo: 5e8 },
];
// Nos jogos do boteco e do 1º andar, as três últimas também melhoram a casa inteira: sozinho, o dobro
// de uma mesa antiga vira troco perto das novas e a melhoria demorava dias pra se pagar.
export const CASA_TIER = [0, 0, 0, 0.03, 0.05, 0.08];
const NOMES_TIER = {
  caca:       ['Alavanca lubrificada', 'Moeda de chocolate', 'Luzinha piscando', 'Paraguaio original', 'Trevo no painel', 'Caça-níquel que fala'],
  roleta:     ['Bolinha de gude', 'Pano verde novinho', 'Crupiê de bigode', 'Roleta sem o zero', 'Roleta de duas bolas', 'Roleta que gira sozinha'],
  vinte:      ['Baralho novo', 'Embaralhador automático', 'Contador de cartas aposentado', 'Mesa de 21 que vai até 22', 'Ás na manga (legalizado)', 'Baralho infinito'],
  mesadados:  ['Dado de osso', 'Copo de couro', 'Mesa acolchoada', 'Grito de "sete!"', 'Dado viciado (só um pouco)', 'Dado de ouro maciço'],
  domino:     ['Pedra de osso', 'Banquinho firme', 'Dupla de aposentados', 'Bateu de carroça', 'Campeonato da praça', 'Dominó de marfim'],
  truco:      ['Baralho engordurado', 'Feijão pra marcar ponto', 'Grito de "truco!"', 'Sinal combinado', 'Zap escondido', 'Pediu seis, levou doze'],
  sinuca:     ['Giz novo', 'Taco reto', 'Pano trocado', 'Bola oito da sorte', 'Tabela de três', 'Tacada na TV'],
  poker:      ['Fichas de cerâmica', 'Óculos escuros', 'Cara de paisagem', 'Torneio de domingo', 'Royal flush de brinde', 'Mesa final na TV'],
  cavalos:    ['Ferradura da sorte', 'Pangaré veloz', 'Jóquei peso-pena', 'Cavalo que lê jornal', 'Pista de grama sintética', 'Tríplice coroa'],
  bacara:     ['Sapato de cartas', 'Crupiê de luvas', 'Pano de veludo', 'Banca do milionário', 'Mesa de mármore', 'Bacará à meia-luz'],
  roletavip:  ['Bolinha de marfim', 'Roda de mogno', 'Champanhe na mesa', 'Aposta mínima absurda', 'Roleta folheada a ouro', 'Roleta de cristal'],
  pokervip:   ['Fichas de platina', 'Segurança na porta', 'Charuto cubano', 'Mala de dinheiro', 'Aposta da mansão', 'Tudo ou nada'],
};

// Alavanca: o clique vale CLIQUE_BASE × (dobros) + % do F$/s. Sem limite de cliques por dia;
// o teto por segundo é só contra autoclicker.
export const CLIQUE_BASE = 1;
export const CLIQUES_POR_SEGUNDO = 12; // acima disso o servidor descarta (autoclicker)
export const LOTE_JANELA = 3 * SEG;    // o app manda os cliques juntos; o servidor credita até 3 s de uma vez

// Os rolos da alavanca: cada giro tem número (c.stats.giros) e o resultado sai da semente,
// então o app mostra os mesmos símbolos que o servidor conta. 7-7-7 dobra o clique.
export const SIMBOLOS = ['cereja', 'limao', 'sino', 'bar', 'sete'];
export const GIRO = { chance777: 0.08, mult777: 2 };

// Todas as melhorias de compra única. tipo: maq (×2 numa máquina), clique (×2 na base ou +% do F$/s),
// sete (rolos), sorte (eventos). O campo de número diz quando aparece na loja.
export const MELHORIAS = {};
for (const id of IDS) {
  TIERS.forEach((t, i) => {
    const casa = MAQ[id].libera <= 1 ? CASA_TIER[i] : 0; // 'vip' <= 1 é falso
    MELHORIAS[`${id}${i + 1}`] = { nome: NOMES_TIER[id][i], tipo: 'maq', maq: id, tem: t.tem, custo: MAQ[id].custo * t.custo, casa,
      efeito: `${MAQ[id].nome} rende o dobro${casa ? ` e a casa toda, +${Math.round(casa * 100)}%` : ''}` };
  });
}
Object.assign(MELHORIAS, {
  dedo1:  { nome: 'Dedo treinado',          tipo: 'clique', dobra: true, cliques: 10,    custo: 100,   efeito: 'Clique vale o dobro' },
  dedo2:  { nome: 'Alavanca de duas mãos',  tipo: 'clique', dobra: true, cliques: 100,   custo: 500,   efeito: 'Clique vale o dobro' },
  dedo3:  { nome: 'Luva da sorte',          tipo: 'clique', pct: 0.01, cliques: 500,   custo: 10e3,  efeito: 'Clique ganha +1% do F$/s' },
  dedo4:  { nome: 'Alavanca hidráulica',    tipo: 'clique', pct: 0.01, cliques: 1e3,   custo: 1e6,   efeito: 'Clique ganha +1% do F$/s' },
  dedo5:  { nome: 'Alavanca a jato',        tipo: 'clique', pct: 0.01, cliques: 2.5e3, custo: 100e6, efeito: 'Clique ganha +1% do F$/s' },
  dedo6:  { nome: 'Alavanca de ouro',       tipo: 'clique', pct: 0.01, cliques: 5e3,   custo: 10e9,  efeito: 'Clique ganha +1% do F$/s' },
  dedo7:  { nome: 'Alavanca de platina',    tipo: 'clique', pct: 0.01, cliques: 10e3,  custo: 10e12, efeito: 'Clique ganha +1% do F$/s' },
  dedo8:  { nome: 'Alavanca de diamante',   tipo: 'clique', pct: 0.01, cliques: 25e3,  custo: 10e15, efeito: 'Clique ganha +1% do F$/s' },
  sete1:  { nome: 'Rolo calibrado',         tipo: 'sete', chance: 0.04, setes: 10,  custo: 7.777e3,  efeito: '7-7-7 sai mais vezes' },
  sete2:  { nome: 'Sete de ouro',           tipo: 'sete', mult: 3,      setes: 50,  custo: 777.777e3, efeito: '7-7-7 vale o triplo (em vez do dobro)' },
  sete3:  { nome: 'Rolo da sorte grande',   tipo: 'sete', chance: 0.04, setes: 200, custo: 77.777e6, efeito: '7-7-7 sai mais vezes' },
  // Velha guarda (as "vovós" do Cookie Clicker): a mesa barata do boteco empurra a casa inteira, então
  // comprar mais dominó continua valendo no fim da temporada.
  guarda1: { nome: 'Dominó da velha guarda',  tipo: 'guarda', maq: 'domino', tem: 60, custo: 20e6,  efeito: 'Cada mesa de dominó melhora a casa toda em 0,1%' },
  guarda2: { nome: 'Truco da velha guarda',   tipo: 'guarda', maq: 'truco',  tem: 60, custo: 5e9,   efeito: 'Cada mesa de truco melhora a casa toda em 0,1%' },
  guarda3: { nome: 'Sinuca da velha guarda',  tipo: 'guarda', maq: 'sinuca', tem: 60, custo: 500e9, efeito: 'Cada mesa de sinuca melhora a casa toda em 0,1%' },
  sorte1: { nome: 'Ferradura no tapete',    tipo: 'sorte', eventos: 3,  custo: 7.777e3,  efeito: 'Eventos aparecem 30% mais' },
  sorte2: { nome: 'Cadeira cativa',         tipo: 'sorte', eventos: 10, custo: 777.777e3, efeito: 'Clientes especiais esperam o dobro do tempo, e a Baleia joga o dobro' },
  sorte3: { nome: 'Trevo de cinco folhas',  tipo: 'sorte', eventos: 30, custo: 77.777e6, efeito: 'Eventos aparecem 30% mais' },
});
export const melhoriaLiberada = (c, id) => {
  const m = MELHORIAS[id];
  if (m.tipo === 'maq' || m.tipo === 'guarda') return (c.maq[m.maq] || 0) >= m.tem;
  if (m.tipo === 'clique') return (c.stats.cliques || 0) >= m.cliques;
  if (m.tipo === 'sete') return (c.stats.setes || 0) >= m.setes;
  if (m.tipo === 'sorte') return (c.stats.eventos || 0) >= m.eventos;
  return true;
};

// Gerente: sem ele, a máquina só fatura até OFFLINE_BASE depois da sua última visita.
export const OFFLINE_BASE = 2 * HORA;
export const GERENTE_CUSTO = 300; // × o custo base da máquina
export const custoGerente = id => MAQ[id].custo * GERENTE_CUSTO;

// Eventos: clientes especiais que entram andando no salão; clicar neles antes de irem embora vale o
// prêmio. Sorteados com semente, como as gorjetas: o app mostra e o servidor confere. `abre` = só
// aparecem depois que aquele andar abriu: cada andar traz gente nova, e a Baleia, rica demais pra
// boteco, é rara e só vem do Grande Salão pra cima (pedido do dono em 26/12/2026).
export const EVENTO = { intervalo: 60e3, chance: 0.2, dura: 22e3, folga: 3e3 };
export const EVENTOS = {
  fiado:      { nome: 'Freguês do fiado',  peso: 45, minutos: 5, tetoSaldo: 0.08 },
  trapaceiro: { nome: 'Trapaceiro',        peso: 25, abre: 'a1', minutos: 8, tetoSaldo: 0.12 },
  // a sorte dele cresce com a casa: ×7 no boteco, ×21 com o 1º andar, ×77 com o 2º
  azarao:     { nome: 'Azarão',            peso: 30, clique: [7, 21, 77], dura: 13e3 },
  baleia:     { nome: 'Baleia',            peso: 10, abre: 'a2', mult: 4, comPrato: 6, dura: 77e3 },
  fiscal:     { nome: 'Fiscal da Receita', peso: 15, abre: 'a1', leva: 0.05, levaHoras: 1, jeitinho: 0.4, minutos: 5, tetoSaldo: 0.08 },
};

// Todo dia (de Brasília) dá direito a 15 prêmios inteiros; depois, 1/10. Cada prêmio vira mesa nova, que
// aumenta o prêmio seguinte: quem ficava 6 h seguidas atendendo todo mundo fechava o cassino em dias.
// O que sobrou fica guardado até 45, pra quem joga um dia sim e outro não não sair perdendo.
export const EVENTOS_DIA = 15, EVENTOS_GUARDA = 45, EVENTO_MENOR = 0.1;
const diaBrasilia = t => Math.floor((t - 3 * HORA) / (24 * HORA));
export function eventosInteiros(c, agora) {
  const dia = diaBrasilia(agora), g = c.eventosDia;
  if (!Number.isFinite(g?.resta)) return EVENTOS_DIA;
  return Math.min(EVENTOS_GUARDA, g.resta + EVENTOS_DIA * Math.max(0, dia - g.dia));
}

// Fila na porta: enquanto você está fora junta freguês, e na volta tudo rende o dobro por um tempo
// (15 min por hora fora, a partir de 4 h fora, até 6 h de fila). Vale mesmo que você saia de novo, até em jogo
// sem supervisor. O mínimo era 1 h e a fila aparecia toda hora pra quem joga o dia inteiro.
export const FILA = { mult: 2, porHora: 15 * MIN, minimo: 4 * HORA, teto: 6 * HORA };
export function chegar(c, fora, agora) {
  const dia = diaBrasilia(agora);
  if (c.ultDia !== dia) { c.ultDia = dia; c.stats.dias = (c.stats.dias || 0) + 1; conferirConquistas(c); }
  if (!(fora >= FILA.minimo)) return 0;
  const dura = Math.min(FILA.teto, fora / HORA * FILA.porHora), resta = Math.max(0, (c.fila?.ate || 0) - agora);
  if (dura <= resta) return 0;
  c.fila = { dura, ate: agora + dura };
  return dura;
}

// Câmbio: troca F$ por pacotes de coins. O n-ésimo pacote do dia (n = 0, 1, 2…) custa
// base × cresce^n F$ e dá coins × (n + 1). Volta ao começo todo dia. Sem limite: só fica caro,
// então as coins crescem com o log do faturamento (100 coins e ×1,8 são pedido do dono). A Fazenda turbina a cotação via ctx.bonusFazenda.
export const CAMBIO = { base: 1e3, cresce: 1.8, coins: 100, famaPorNivel: 0.01, marcoFazenda: 0.05, maestriaPorEstrela: 0.015 };
export const precoCambio = n => CAMBIO.base * CAMBIO.cresce ** n;
export const coinsCambio = (n, famaTotal = 0, bonusFazenda = 0) => Math.round(CAMBIO.coins * (n + 1) * (1 + famaTotal * CAMBIO.famaPorNivel + bonusFazenda));
export const comprasHoje = (c, dia) => c.cambio?.dia === dia ? c.cambio.n : 0;

// Conquistas: cada uma melhora o F$/s, e a mais difícil vale mais (de +1% a +8%).
export const CONQ_CATS = [
  { id: 'fat',      nome: 'Faturamento' },
  { id: 'predio',   nome: 'Prédio e equipe' },
  { id: 'maquinas', nome: 'Máquinas' },
  { id: 'alavanca', nome: 'Alavanca e 7-7-7' },
  { id: 'eventos',  nome: 'Eventos e câmbio' },
  { id: 'dias',     nome: 'Freguesia fiel' },
];
export const CONQUISTAS = {};
const conq = (id, nome, teste, cat = 'fat', desc = '', bonus = 0.01) => { CONQUISTAS[id] = { nome, teste, cat, desc, bonus }; };
[[1e3, 'Mil conto', 'Fature 1.000 F$ na temporada'], [1e6, 'Milionário', 'Fature 1 mi F$ na temporada'], [1e9, 'Bilionário', 'Fature 1 bi F$ na temporada'], [1e12, 'Trilionário', 'Fature 1 tri F$ na temporada'], [1e15, 'Quatrilionário', 'Fature 1 quatri F$ na temporada'], [1e18, 'Dono do dinheiro', 'Fature 1 quinti F$ na temporada']]
  .forEach(([v, nome, desc], i) => conq(`fat${i + 1}`, nome, c => c.total >= v, 'fat', desc, [0.01, 0.01, 0.02, 0.03, 0.05, 0.08][i]));
for (const id of IDS) {
  conq(`${id}_1`, `Estreia: ${MAQ[id].nome}`, c => (c.maq[id] || 0) >= 1, 'maquinas', `Tenha pelo menos 1 ${MAQ[id].nome}`, MAQ[id].vip ? 0.03 : 0.01);
  conq(`${id}_100`, `100× ${MAQ[id].nome}`, c => (c.maq[id] || 0) >= 100, 'maquinas', `Chegue a 100 unidades de ${MAQ[id].nome}`, 0.02);
}
ANDARES.slice(1).forEach(a => conq(`andar_${a.id}`, `Abriu: ${a.nome}`, c => andarAberto(c, a.id), 'predio', `Abra o ${a.nome} (${a.tema})`, { a1: 0.01, a2: 0.02, vip: 0.05 }[a.id]));
[[100, 'Dedo nervoso', 'Puxe a alavanca 100 vezes'], [1e3, 'Tendinite', 'Puxe a alavanca 1.000 vezes'], [10e3, 'Alavanca gasta', 'Puxe a alavanca 10.000 vezes'], [50e3, 'Braço biônico', 'Puxe a alavanca 50.000 vezes']]
  .forEach(([v, nome, desc], i) => conq(`clique${i + 1}`, nome, c => (c.stats.cliques || 0) >= v, 'alavanca', desc, [0.01, 0.01, 0.02, 0.02][i]));
[[1, 'Sete, sete, sete!', 'Tire 7-7-7 pela primeira vez'], [100, 'Caçador de setes', 'Tire 7-7-7 cem vezes'], [1e3, 'O sete mora aqui', 'Tire 7-7-7 mil vezes']]
  .forEach(([v, nome, desc], i) => conq(`sete${i + 1}`, nome, c => (c.stats.setes || 0) >= v, 'alavanca', desc, [0.01, 0.01, 0.02][i]));
[[1, 'Avistou uma baleia', 'Atenda 1 baleia'], [10, 'Pescador de baleia', 'Atenda 10 baleias'], [30, 'Arpão de ouro', 'Atenda 30 baleias']]
  .forEach(([v, nome, desc], i) => conq(`baleia${i + 1}`, nome, c => (c.stats.baleias || 0) >= v, 'eventos', desc, [0.01, 0.02, 0.03][i]));
[[10, 'Casa de câmbio', 'Faça 10 trocas no Câmbio'], [100, 'Doleiro', 'Faça 100 trocas no Câmbio']]
  .forEach(([v, nome, desc], i) => conq(`cambio${i + 1}`, nome, c => (c.stats.cambios || 0) >= v, 'eventos', desc, [0.01, 0.02][i]));
conq('fiscal1', 'Deu um jeitinho', c => (c.stats.jeitinhos || 0) >= 1, 'eventos', 'Saia no lucro ao clicar no Fiscal da Receita');
conq('gerentes', 'Toda máquina tem chefe', c => IDS.every(id => c.ger[id]), 'predio', 'Contrate supervisor pros 12 jogos', 0.05);
// Aparecer vale tanto quanto passar o dia jogando.
[[3, 'Já é de casa', 'Passe no cassino em 3 dias diferentes'], [7, 'Freguês de carteirinha', 'Passe no cassino em 7 dias diferentes'], [14, 'Cadeira com o nome', 'Passe no cassino em 14 dias diferentes'], [21, 'Patrimônio da casa', 'Passe no cassino em 21 dias diferentes']]
  .forEach(([v, nome, desc], i) => conq(`dias${i + 1}`, nome, c => (c.stats.dias || 0) >= v, 'dias', desc, [0.03, 0.05, 0.06, 0.08][i]));
export const bonusConquistas = c => { let t = 0; for (const id in c.conq) t += CONQUISTAS[id]?.bonus || 0; return t; };

// ★ extras na virada da temporada pelo faturamento total.
export const ESTRELAS_FATURAMENTO = [1e12, 1e15];
export const estrelasFaturamento = c => c ? ESTRELAS_FATURAMENTO.filter(v => c.total >= v).length : 0;

// Movimento do cassino visto pelo bar (clientes por hora, em "coins equivalentes"): cresce com
// o log do F$/s, pra o bar vender mais conforme o cassino cresce sem explodir junto.
export const MOVIMENTO = { k: 2, p: 3 };
export const movimento = fps => MOVIMENTO.k * Math.log10(1 + Math.max(0, fps)) ** MOVIMENTO.p;

// Equipe, fama e bar vindos da conta:
// ctx = { fama: { caca: 0..5, ... }, gg, ll, cardapio: itens diferentes vendendo, famaTotal, lenda: +% na casa toda }.
export const FAMA_MULT = 0.25;    // +25% por nível de fama no F$ da máquina daquele jogo
export const CARDAPIO_MULT = 0.05; // +5% no F$/s por item diferente vendendo no bar
const EQUIPE = { gg: { maqs: ['sinuca', 'caca', 'roleta'], mult: 1.5 }, ll: { maqs: ['truco', 'domino', 'vinte', 'mesadados', 'poker'], mult: 1.5 } };

export function novoClicker(agora) {
  const c = {
    v: 3, fat: 0, total: 0, semente: Math.floor(agora / 1000) >>> 0, ultimo: agora,
    maq: Object.fromEntries(IDS.map(id => [id, id === 'domino' ? 1 : 0])),
    andares: 0, vip: false,
    mel: {}, ger: {}, conq: {},
    buff: null,          // { tipo, mult, ate } baleia (F$/s) ou azarão (clique)
    eventosPegos: [], ultLote: agora,
    cambio: { dia: null, n: 0 },
    stats: { cliques: 0, giros: 0, setes: 0, eventos: 0, baleias: 0, jeitinhos: 0, fatClique: 0, cambios: 0, coinsCambio: 0 },
  };
  conferirConquistas(c); // a mesa de dominó de presente já conta
  return c;
}
// O clicker v1 e o v2 (dezembro, nunca lançados) são trocados por um novo.
export function garantirClicker(e, agora) {
  if (!e.clicker || typeof e.clicker !== 'object' || e.clicker.v !== 3) e.clicker = novoClicker(agora);
  const c = e.clicker;
  for (const id of IDS) if (!Number.isFinite(c.maq[id])) c.maq[id] = 0;
  c.andares = Math.max(0, Math.min(COMUNS, Math.floor(c.andares || 0)));
  c.vip = Boolean(c.vip);
  c.mel ??= {}; c.ger ??= {}; c.conq ??= {}; c.stats ??= {}; c.eventosPegos ??= [];
  c.cambio ??= { dia: null, n: 0 };
  return c;
}

// ---- Produção ----
export const marcosDe = n => MARCOS.filter(m => n >= m).length;
export function marcosGerais(c) {
  const menor = Math.min(...IDS.filter(id => !MAQ[id].vip).map(id => c.maq[id] || 0));
  return marcosDe(menor);
}
const TIER_IDS = Object.fromEntries(IDS.map(id => [id, TIERS.map((_, i) => `${id}${i + 1}`)]));
export function multMaquina(c, id, ctx = {}) {
  let m = 2 ** marcosDe(c.maq[id] || 0);
  for (const t of TIER_IDS[id]) if (c.mel[t]) m *= 2;
  m *= 1 + (ctx.fama?.[id] || 0) * FAMA_MULT;
  m *= 1 + (ctx.lugar?.[id] || 0); // onde as mesas estão no salão (cassino-regras.js, REGRAS_LUGAR)
  m *= 1 + (ctx.harm?.[andarDe(id)] || 0); // harmonização do cardápio com os favoritos do andar
  m *= 1 + (ctx.arvoreAndar?.[andarDe(id)] || 0);
  for (const [k, q] of Object.entries(EQUIPE)) if (ctx[k] && q.maqs.includes(id)) m *= q.mult;
  return m;
}
export const GERENTE_GERAL = 1.1; // o Gerente da equipe (coins) dá +10% em tudo, F$ incluído
const MEL_CASA = Object.entries(MELHORIAS).filter(([, m]) => m.casa);
export const GUARDA_MULT = 0.001;
const MEL_GUARDA = Object.entries(MELHORIAS).filter(([, m]) => m.tipo === 'guarda');
export const bonusGuarda = c => MEL_GUARDA.reduce((t, [id, m]) => t + (c.mel[id] ? (c.maq[m.maq] || 0) * GUARDA_MULT : 0), 0);
export const bonusCasa = c => MEL_CASA.reduce((t, [id, m]) => t + (c.mel[id] ? m.casa : 0), 0) + bonusGuarda(c);
export const multGeral = (c, ctx = {}) => {
  const bCard = ctx.cardapioBonus != null ? ctx.cardapioBonus : (ctx.cardapio || 0) * CARDAPIO_MULT;
  return (1 + bonusCasa(c)) * (1 + bonusConquistas(c)) * MARCO_GERAL ** marcosGerais(c)
    * (1 + bCard) * (1 + (ctx.imperioFps || 0)) * (1 + (ctx.arvoreFps || 0)) * (1 + (ctx.lenda || 0)) * (ctx.cast ? GERENTE_GERAL : 1);
};
export const fpsMaquina = (c, id, ctx, geral = multGeral(c, ctx)) => (c.maq[id] || 0) * MAQ[id].fps * multMaquina(c, id, ctx) * geral;
// F$/s sem eventos (o "rende X/s" da tela e o movimento do bar).
export function fpsBase(c, ctx) {
  const geral = multGeral(c, ctx);
  let t = 0;
  for (const id of IDS) if (c.maq[id]) t += fpsMaquina(c, id, ctx, geral);
  return t;
}
const buffAtivo = (c, tipo, t) => c.buff && c.buff.tipo === tipo && t < c.buff.ate;
export const temFila = (c, t) => Boolean(c.fila && t < c.fila.ate);
export const fpsAgora = (c, ctx, t) => fpsBase(c, ctx) * (buffAtivo(c, 'baleia', t) ? c.buff.mult : 1) * (temFila(c, t) ? FILA.mult : 1);

// Valor de um clique sem os rolos (o 7-7-7 multiplica por cima).
export function valorClique(c, ctx, t) {
  let base = CLIQUE_BASE, pct = 0;
  for (const [id, m] of Object.entries(MELHORIAS)) {
    if (m.tipo !== 'clique' || !c.mel[id]) continue;
    if (m.dobra) base *= 2; else pct += m.pct;
  }
  const v = base + pct * fpsBase(c, ctx);
  return v * (buffAtivo(c, 'azarao', t) ? c.buff.mult : 1) * (ctx?.alavancaQuente ? 2 : 1) * (ctx?.arvoreClique || 1);
}
export const chance777 = c => GIRO.chance777 + (c.mel.sete1 ? MELHORIAS.sete1.chance : 0) + (c.mel.sete3 ? MELHORIAS.sete3.chance : 0);
export const mult777 = c => c.mel.sete2 ? MELHORIAS.sete2.mult : GIRO.mult777;
// Os três símbolos do giro número k. Só sai 7-7-7 pela chance; nos outros giros o sorteio
// livre pode dar dois setes, nunca três.
export function giro(c, k) {
  const rnd = sorteador((c.semente ^ Math.imul(k + 1, 0x9E3779B1)) >>> 0);
  if (rnd() < chance777(c)) return ['sete', 'sete', 'sete'];
  const r = [0, 0, 0].map(() => SIMBOLOS[Math.floor(rnd() * SIMBOLOS.length)]);
  if (r.every(s => s === 'sete')) r[2] = 'bar';
  return r;
}
export const eh777 = r => r.every(s => s === 'sete');

// Até quando cada máquina fatura sem você: com gerente, sempre; sem, OFFLINE_BASE depois da visita.
const ativaAte = (c, id, visto, ctx) => c.ger[id] ? Infinity : Math.max(visto + OFFLINE_BASE + (ctx.arvoreOffline || 0), c.fila?.ate || 0);
const sobra = (a, b, ini, fim) => Math.max(0, Math.min(b, fim) - Math.max(a, ini));

// Avança o faturamento de c.ultimo até agora (fórmula fechada: nada muda entre duas ações,
// só o fim do efeito da baleia e da fila na porta e o fim do expediente de quem não tem gerente).
export function avancarClicker(c, agora, ctx = {}, visto = c.ultimo) {
  if (!(agora > c.ultimo)) return 0;
  const a = c.ultimo;
  const baleia = c.buff?.tipo === 'baleia' ? c.buff : null;
  const geral = multGeral(c, ctx);
  let ganho = 0;
  for (const id of IDS) {
    const r = fpsMaquina(c, id, ctx, geral);
    if (!r) continue;
    const fim = Math.min(agora, ativaAte(c, id, visto, ctx));
    let s = sobra(a, fim, a, agora);
    if (baleia) s += (baleia.mult - 1) * sobra(a, fim, a, baleia.ate);
    if (c.fila) { // as duas juntas se multiplicam só enquanto as duas valem
      s += (FILA.mult - 1) * sobra(a, fim, a, c.fila.ate);
      if (baleia) s += (baleia.mult - 1) * (FILA.mult - 1) * sobra(a, fim, a, Math.min(baleia.ate, c.fila.ate));
    }
    ganho += r * s / SEG;
  }
  c.ultimo = agora;
  if (c.buff && agora >= c.buff.ate) {
    if (c.buff.tipo === 'azarao') c.ultAzarao = { mult: c.buff.mult, ate: c.buff.ate };
    c.buff = null;
  }
  if (c.ultAzarao && agora > c.ultAzarao.ate + LOTE_JANELA) delete c.ultAzarao;
  if (c.fila && agora >= c.fila.ate) c.fila = null;
  receber(c, ganho);
  conferirConquistas(c);
  return ganho;
}
export function receber(c, v) {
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
  return Math.min(q, 1000);
}
// Sorteios com semente (eventos e rolos): o app e o servidor chegam no mesmo resultado.
function sorteador(semente) {
  let a = semente >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const chanceEvento = c => EVENTO.chance * (c.mel.sorte1 ? 1.3 : 1) * (c.mel.sorte3 ? 1.3 : 1);
export const cliqueAzarao = c => EVENTOS.azarao.clique[Math.min(c.andares || 0, EVENTOS.azarao.clique.length - 1)];
export const duraEvento = c => EVENTO.dura * (c.mel.sorte2 ? 2 : 1);
export function sorteioEvento(c, s) {
  const rnd = sorteador(c.semente ^ Math.imul(s, 2654435761));
  if (rnd() >= chanceEvento(c)) return null;
  const podem = Object.entries(EVENTOS).filter(([, x]) => !x.abre || andarAberto(c, x.abre));
  let r = rnd() * podem.reduce((t, [, x]) => t + x.peso, 0);
  let tipo = 'fiado';
  for (const [k, x] of podem) { if (r < x.peso) { tipo = k; break; } r -= x.peso; }
  return { id: s, tipo, lugar: rnd(), sorte: rnd(), de: s * EVENTO.intervalo, ate: s * EVENTO.intervalo + duraEvento(c) };
}
export function eventosEm(c, agora) {
  const lista = [];
  for (let s = Math.floor((agora - duraEvento(c)) / EVENTO.intervalo); s <= Math.floor(agora / EVENTO.intervalo); s++) {
    const ev = sorteioEvento(c, s);
    if (ev && ev.de <= agora && agora < ev.ate && !c.eventosPegos.includes(s)) lista.push(ev);
  }
  const tEv = c.eventoTeste;
  if (tEv && tEv.de <= agora && agora < tEv.ate && !c.eventosPegos.includes(tEv.id)) lista.push(tEv);
  return lista;
}

// Ações: todas recebem o estado do clicker já avançado até "agora".
export const acoesClicker = {
  comprar(c, id, q) {
    if (!Object.hasOwn(MAQ, id)) return { ok: false, erro: '?' };
    if (!maqLiberada(c, id)) return { ok: false, erro: MAQ[id].vip ? 'Abra a Sala VIP primeiro.' : `Abra o ${ANDARES[MAQ[id].libera].nome} primeiro.` };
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
  andar(c) {
    const a = proximoAndar(c);
    if (!a) return { ok: false, erro: 'O prédio já está completo.' };
    if (c.fat < a.custo) return { ok: false, erro: 'F$ insuficiente.' };
    c.fat -= a.custo;
    if (a.vip) c.vip = true; else c.andares++;
    return { ok: true, andar: a.id, novas: conferirConquistas(c) };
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
    if (c.ger[id]) return { ok: false, erro: 'Essa máquina já tem gerente.' };
    if (!(c.maq[id] > 0)) return { ok: false, erro: 'Compre a máquina primeiro.' };
    const custo = custoGerente(id);
    if (c.fat < custo) return { ok: false, erro: 'F$ insuficiente.' };
    c.fat -= custo; c.ger[id] = true;
    return { ok: true, novas: conferirConquistas(c) };
  },
  // O app junta os cliques e manda de tempos em tempos; vale no máximo CLIQUES_POR_SEGUNDO
  // pelo tempo desde o último lote (até LOTE_JANELA). Cada clique é um giro dos rolos.
  cliques(c, n, ctx, agora) {
    if (!Number.isSafeInteger(n) || n < 1) return { ok: false, erro: '?' };
    const janela = Math.min(LOTE_JANELA, Math.max(0, agora - (c.ultLote ?? agora - LOTE_JANELA)));
    const inicioJanela = agora - janela;
    // A sobra fica guardada: arredondar cada lote pra cima deixava passar 1.000 por segundo.
    const cabem = Math.min(CLIQUES_POR_SEGUNDO * LOTE_JANELA / SEG, (c.cliquesSobra || 0) + CLIQUES_POR_SEGUNDO * janela / SEG);
    const aceitos = Math.min(n, Math.floor(cabem + 1e-9));
    c.cliquesSobra = Math.max(0, cabem - aceitos);
    c.ultLote = agora;
    if (aceitos < 1) return { ok: false, erro: 'Calma!' };
    let um = valorClique(c, ctx, agora);
    // Se o Azarão acabou enquanto o último lote de cliques ainda estava a caminho, aplica
    // proporcionalmente à fração da janela em que o buff ainda estava ativo (como na baleia).
    const azFim = c.buff?.tipo === 'azarao' && agora >= c.buff.ate ? c.buff : c.ultAzarao;
    if (azFim && !(c.buff?.tipo === 'azarao' && agora < c.buff.ate)) {
      if (inicioJanela < azFim.ate && agora - azFim.ate <= LOTE_JANELA) {
        const fracAz = janela > 0 ? Math.min(1, Math.max(0, (azFim.ate - inicioJanela) / janela)) : 1;
        um *= 1 + (azFim.mult - 1) * fracAz;
      }
      delete c.ultAzarao;
    }
    const x7 = mult777(c);
    const primeiro = c.stats.giros || 0;
    let setes = 0;
    for (let k = primeiro; k < primeiro + aceitos; k++) if (eh777(giro(c, k))) setes++;
    const v = um * (aceitos + setes * (x7 - 1));
    receber(c, v);
    c.stats.giros = primeiro + aceitos;
    c.stats.cliques = (c.stats.cliques || 0) + aceitos;
    c.stats.setes = (c.stats.setes || 0) + setes;
    c.stats.fatClique = (c.stats.fatClique || 0) + v;
    return { ok: true, aceitos, valor: v, primeiro, setes, novas: conferirConquistas(c) };
  },
  // Troca F$ pelo próximo pacote de coins do dia. Quem chama põe as coins na carteira.
  cambio(c, dia, ctx) {
    const n = comprasHoje(c, dia);
    const preco = precoCambio(n);
    if (c.fat + 1e-9 < preco) return { ok: false, erro: 'F$ insuficiente.' };
    const coins = coinsCambio(n, ctx?.famaTotal || 0, ctx?.bonusFazenda || 0);
    c.fat = Math.max(0, c.fat - preco);
    c.cambio = { dia, n: n + 1 };
    c.stats.cambios = (c.stats.cambios || 0) + 1;
    c.stats.coinsCambio = (c.stats.coinsCambio || 0) + coins;
    return { ok: true, coins, preco, proximo: precoCambio(n + 1), novas: conferirConquistas(c) };
  },
  evento(c, id, ctx, agora, opts = null) {
    if (!Number.isSafeInteger(id)) return { ok: false, erro: '?' };
    const ehTeste = Boolean(c.eventoTeste && c.eventoTeste.id === id);
    const ev = ehTeste ? c.eventoTeste : sorteioEvento(c, id);
    if (!ev || c.eventosPegos.includes(id) || agora < ev.de - EVENTO.folga || agora > ev.ate + EVENTO.folga) return { ok: false, erro: 'Sumiu!' };
    if (ehTeste) c.eventoTeste = null;
    c.eventosPegos = [...c.eventosPegos.slice(-11), id];
    c.stats.eventos = (c.stats.eventos || 0) + 1;
    const tinha = eventosInteiros(c, agora), menor = tinha < 1, parte = menor ? EVENTO_MENOR : 1, restam = Math.max(0, tinha - 1);
    c.eventosDia = { dia: diaBrasilia(agora), resta: restam };
    const fps = fpsBase(c, ctx);
    const x = EVENTOS[ev.tipo];
    let valor = 0, perdeu = 0, jeitinho = false;
    if (ev.tipo === 'baleia') {
      const mult = opts?.baleiaMult || x.mult;
      const dura = x.dura * (c.mel.sorte2 ? 2 : 1) * (ctx?.baleiaDura || 1) * parte;
      c.buff = { tipo: 'baleia', mult, dura, ate: agora + dura };
      c.stats.baleias = (c.stats.baleias || 0) + 1;
    } else if (ev.tipo === 'azarao') {
      c.buff = { tipo: 'azarao', mult: cliqueAzarao(c), dura: x.dura * parte, ate: agora + x.dura * parte };
    } else if (ev.tipo === 'fiado' || ev.tipo === 'trapaceiro') {
      valor = 13 + Math.min(fps * x.minutos * 60, c.fat * x.tetoSaldo) * parte * (1 + (ctx?.arvoreEventos || 0));
      receber(c, valor);
    } else if (ev.tipo === 'fiscal') {
      const chance = opts?.jeitinhoChance ?? x.jeitinho;
      if (ev.sorte < chance) {
        jeitinho = true;
        // mesmo teto do freguês: sem ele, quem gastava tudo antes de clicar levava meia hora de renda sem risco
        valor = Math.min(fps * x.minutos * 60, c.fat * x.tetoSaldo) * parte * (1 + (ctx?.arvoreEventos || 0));
        receber(c, valor);
        c.stats.jeitinhos = (c.stats.jeitinhos || 0) + 1;
      } else {
        // Leva 5% do saldo, no máximo 1 h de produção (pra não doer demais em quem junta).
        perdeu = Math.min(c.fat * x.leva, fps * x.levaHoras * 3600) * parte;
        c.fat -= perdeu;
      }
    }
    return { ok: true, tipo: ev.tipo, valor, perdeu, jeitinho, buff: c.buff, restam, menor, novas: conferirConquistas(c) };
  },
};
