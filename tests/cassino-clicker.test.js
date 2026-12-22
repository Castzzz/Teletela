import test from 'node:test';
import assert from 'node:assert/strict';
import { criarCassino } from '../server/jogos/cassino.js';
import { FichasStore } from '../server/jogos/fichas-store.js';
import * as R from '../public/cassino-regras.js';
import * as K from '../public/cassino-clicker.js';

const T0 = Date.UTC(2027, 0, 3, 6);
const perto = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

function montar({ teste = false } = {}) {
  let relogio = T0 + 3600e3;
  const agora = () => relogio;
  const fichas = new FichasStore('', agora);
  const cassino = criarCassino({ io: {}, fichas, diretorio: '', agora, teste, perfilDe: () => null });
  function conectar(nome) {
    const ouvintes = {};
    const socket = { id: nome, on(ev, fn) { ouvintes[ev] = fn; }, emit() {} };
    cassino.conectar(socket, { name: nome, accessId: nome, accountId: nome });
    const pedir = (acao, extra = {}) => { let r; ouvintes.cassino({ acao, ...extra }, x => { r = x; }); return r; };
    return { pedir, get saldo() { return fichas.resumo(nome).saldo; } };
  }
  return { conectar, passar: ms => { relogio += ms; }, get agora() { return relogio; } };
}

test('estado novo: 1 mesa de dominó no boteco, F$ entra e as máquinas não dão coins direto', () => {
  const e = R.novoEstado(T0);
  assert.equal(e.clicker.maq.domino, 1);
  assert.equal(e.clicker.fat, 0);
  assert.deepEqual(e.maquinas, { domino: 1 }, 'a mesa aparece no térreo');
  assert.equal(e.layout.domino.length, 1);
  assert.ok(e.layout.velha.length === 1 && !e.layout.dados, 'o caça-níquel velho no lugar dos dados');
  assert.equal(e.decoracao.chao, 'caquinho');
  assert.equal(R.taxaBase(e), 0, 'máquina não dá coin');
  const fps = K.fpsBase(e.clicker, R.ctxClicker(e));
  perto(fps, 0.1 * (1 + K.CONQ_BONUS), 1e-9); // a conquista da 1ª máquina já dá +1%
  R.avancar(e, T0 + 3600e3);
  perto(e.clicker.fat, fps * 3600, 1e-9);
  assert.equal(e.cofre, 0, 'sem bar, o cofre fica parado');
});

test('compra: preço sobe 15% por unidade, lote de 10 é a soma, "max" gasta o que dá e marco dobra a máquina', () => {
  const c = K.novoClicker(T0);
  assert.equal(K.custoMaq(c, 'domino'), 15 * 1.15);
  const dez = Array.from({ length: 10 }, (_, i) => 15 * 1.15 ** (1 + i)).reduce((a, b) => a + b);
  perto(K.custoMaq(c, 'domino', 10), dez);
  c.fat = dez;
  const r = K.acoesClicker.comprar(c, 'domino', 10);
  assert.ok(r.ok);
  assert.equal(c.maq.domino, 11);
  assert.ok(c.fat < 1e-9);
  assert.equal(K.acoesClicker.comprar(c, 'domino', 1).erro, 'F$ insuficiente.');
  assert.equal(K.acoesClicker.comprar(c, 'domino', 'max').erro, 'F$ insuficiente.');
  c.fat = 1e6;
  const m = K.acoesClicker.comprar(c, 'domino', 'max');
  assert.ok(m.ok && m.qtd > 1);
  assert.ok(c.fat < K.custoMaq(c, 'domino'), 'depois do máx não dá pra comprar mais uma');
  // marco de 25: dobra
  const d = K.novoClicker(T0);
  d.maq.domino = 24;
  const antes = K.fpsMaquina(d, 'domino', {}) / 24;
  d.maq.domino = 25;
  perto(K.fpsMaquina(d, 'domino', {}) / 25, antes * 2 * (1 + K.CONQ_BONUS * 0)); // sem conquista ainda
  assert.equal(K.acoesClicker.comprar(d, 'nada', 1).erro, '?');
});

test('sem gerente a máquina para 2 h depois da visita; com gerente segue rendendo', () => {
  const c = K.novoClicker(T0);
  c.maq.domino = 10; c.maq.truco = 10;
  const ctx = {};
  const fpsC = K.fpsMaquina(c, 'domino', ctx), fpsR = K.fpsMaquina(c, 'truco', ctx);
  c.ger.truco = true;
  K.avancarClicker(c, T0 + 10 * 3600e3, ctx, T0);
  perto(c.fat, fpsC * 2 * 3600 + fpsR * 10 * 3600);
});

test('baleia: ×7 só dentro dos 77 s, mesmo quando o avanço passa do fim', () => {
  const c = K.novoClicker(T0);
  c.maq.caca = 10;
  const f = K.fpsBase(c, {});
  c.buff = { tipo: 'baleia', mult: 7, ate: T0 + 77e3 };
  K.avancarClicker(c, T0 + 100e3, {}, T0);
  perto(c.fat, f * (77 * 7 + 23));
  assert.equal(c.buff, null, 'acabou, sai');
});

test('cliques: até 12 por segundo desde o último lote (no máx. 3 s), azarão ×77 e melhorias da alavanca', () => {
  const c = K.novoClicker(T0);
  c.ultLote = T0;
  let r = K.acoesClicker.cliques(c, 100, {}, T0 + 1000);
  assert.equal(r.aceitos, 12);
  r = K.acoesClicker.cliques(c, 100, {}, T0 + 60e3);
  assert.equal(r.aceitos, 36, 'janela de 3 s');
  r = K.acoesClicker.cliques(c, 5, {}, T0 + 60e3);
  assert.equal(r.ok, false, 'no mesmo instante, nada');
  assert.equal(c.stats.cliques, 48);
  assert.equal(c.stats.giros, 48);
  perto(c.fat, 48 + c.stats.setes, 1e-9);
  c.mel.dedo1 = true; c.mel.dedo3 = true;
  c.maq.caca = 100;
  const v = K.valorClique(c, {}, T0);
  perto(v, 2 + 0.01 * K.fpsBase(c, {}));
  c.buff = { tipo: 'azarao', mult: 77, ate: T0 + 13e3 };
  perto(K.valorClique(c, {}, T0 + 1000), v * 77);
  perto(K.valorClique(c, {}, T0 + 13e3), v);
});

test('eventos: sorteio fixo pela semente, pega uma vez só, dentro do tempo; fiscal leva no máx. 1 h', () => {
  const c = K.novoClicker(T0);
  c.maq.domino = 50;
  // só com o boteco, trapaceiro e azarão ainda não aparecem
  const s0 = Math.floor(T0 / K.EVENTO.intervalo);
  const tipos = () => new Set(Array.from({ length: 2000 }, (_, i) => K.sorteioEvento(c, s0 + i)?.tipo).filter(Boolean));
  assert.deepEqual([...tipos()].sort(), ['baleia', 'fiado', 'fiscal']);
  c.andares = 1; assert.ok(tipos().has('trapaceiro') && !tipos().has('azarao'));
  c.andares = 2; assert.equal(tipos().size, 5);
  // acha um evento de cada tipo
  const achados = {};
  for (let s = Math.floor(T0 / K.EVENTO.intervalo); Object.keys(achados).length < 5; s++) {
    const ev = K.sorteioEvento(c, s);
    if (ev && !achados[ev.tipo]) achados[ev.tipo] = ev;
  }
  assert.deepEqual(K.sorteioEvento(c, achados.baleia.id), achados.baleia, 'mesmo resultado no app e no servidor');
  assert.equal(K.acoesClicker.evento(c, achados.baleia.id, {}, achados.baleia.ate + 10e3).ok, false, 'já foi');
  const r = K.acoesClicker.evento(c, achados.baleia.id, {}, achados.baleia.de + 1000);
  assert.ok(r.ok && c.buff.tipo === 'baleia' && c.buff.mult === 7);
  assert.equal(K.acoesClicker.evento(c, achados.baleia.id, {}, achados.baleia.de + 2000).ok, false, 'uma vez só');
  assert.ok(K.eventosEm(c, achados.baleia.de + 1000).every(ev => ev.id !== achados.baleia.id));
  // fiscal: leva 5% do saldo, no máximo 1 h de produção; ou dá um jeitinho e paga 30 min
  const fis = achados.fiscal;
  c.fat = 1e12;
  const fps = K.fpsBase(c, {});
  const antes = c.fat;
  const rf = K.acoesClicker.evento(c, fis.id, {}, fis.de);
  if (rf.jeitinho) perto(c.fat - antes, fps * 1800);
  else perto(antes - c.fat, Math.min(antes * 0.05, fps * 3600));
  // fiado: 15 min de produção, no máximo 15% do saldo
  const ch = achados.fiado;
  c.fat = 100;
  const rc = K.acoesClicker.evento(c, ch.id, {}, ch.de);
  perto(rc.valor, 13 + Math.min(fps * 900, 100 * 0.15));
});

test('melhorias: liberam com N máquinas, dobram a máquina e não compram duas vezes', () => {
  const c = K.novoClicker(T0);
  c.fat = 1e6;
  assert.equal(K.acoesClicker.melhoria(c, 'truco1').erro, 'Ainda não liberou.');
  c.maq.truco = 1;
  K.conferirConquistas(c);
  const f = K.fpsMaquina(c, 'truco', {});
  assert.ok(K.acoesClicker.melhoria(c, 'truco1').ok);
  perto(K.fpsMaquina(c, 'truco', {}), f * 2);
  assert.equal(K.acoesClicker.melhoria(c, 'truco1').erro, 'Já comprada.');
  assert.equal(K.acoesClicker.gerente(c, 'bacara').erro, 'Compre a máquina primeiro.');
  assert.equal(Object.keys(K.MELHORIAS).filter(k => K.MELHORIAS[k].tipo === 'maq').length, K.IDS.length * K.TIERS.length);
});

test('7-7-7: rolos fixos pela semente, saem ~8% das vezes, dobram o clique e o Sete de ouro triplica', () => {
  const c = K.novoClicker(T0);
  assert.deepEqual(K.giro(c, 5), K.giro(c, 5), 'mesmo giro, mesmos símbolos (app e servidor)');
  let setes = 0, doisSetes = 0;
  for (let k = 0; k < 20000; k++) {
    const r = K.giro(c, k);
    assert.equal(r.length, 3);
    if (K.eh777(r)) setes++;
    else if (r.filter(x => x === 'sete').length === 2) doisSetes++;
  }
  assert.ok(Math.abs(setes / 20000 - K.GIRO.chance777) < 0.01, String(setes / 20000));
  assert.ok(doisSetes > 0, 'dois setes aparece (dá o quase)');
  // num lote, cada 7-7-7 vale o dobro do clique
  c.ultLote = T0 - 3000;
  const r = K.acoesClicker.cliques(c, 36, {}, T0);
  let esperados = 0;
  for (let k = 0; k < 36; k++) if (K.eh777(K.giro(c, k))) esperados++;
  assert.equal(r.setes, esperados);
  assert.equal(r.primeiro, 0);
  perto(r.valor, 36 + esperados);
  c.mel.sete2 = true;
  assert.equal(K.mult777(c), 3);
  c.mel.sete1 = true;
  perto(K.chance777(c), K.GIRO.chance777 + 0.04);
});

test('câmbio: o pacote fica mais caro a cada compra no dia, dá mais coins e volta ao começo no outro dia', () => {
  const e = R.novoEstado(T0);
  e.fichas = 0;
  const c = e.clicker;
  c.fat = K.precoCambio(0) + K.precoCambio(1) + K.precoCambio(2);
  const dia = R.diaDe(T0);
  let r = R.acoes.clicker(e, 'cambio', [], T0);
  assert.ok(r.ok && r.coins === 100 && r.preco === K.CAMBIO.base && r.proximo === K.CAMBIO.base * K.CAMBIO.cresce);
  r = R.acoes.clicker(e, 'cambio', [], T0);
  assert.equal(r.coins, 200);
  r = R.acoes.clicker(e, 'cambio', [], T0);
  assert.equal(r.coins, 300);
  assert.equal(e.fichas, 600, 'coins na carteira');
  assert.equal(e.ganhoTemporada, 600, 'contam como ganho da temporada');
  assert.equal(R.acoes.clicker(e, 'cambio', [], T0).erro, 'F$ insuficiente.');
  assert.equal(K.comprasHoje(c, dia), 3);
  assert.equal(K.comprasHoje(c, dia + 1), 0, 'outro dia, preço volta');
  // fama dos jogos dá +1% nas coins por nível
  assert.equal(K.coinsCambio(0, 10), 110);
});

test('andares: compra em ordem, cada um libera 3 jogos e tem decoração própria', () => {
  const e = R.novoEstado(T0);
  const c = e.clicker;
  c.fat = 1e15;
  for (const a of K.ANDARES) assert.equal(K.jogosDo(a.id).length, 3, a.id);
  assert.equal(K.acoesClicker.comprar(c, 'caca', 1).erro, 'Abra o 1º andar primeiro.');
  assert.deepEqual(R.acoes.clicker(e, 'andar', [], T0), { ok: true, andar: 'a1', novas: ['andar_a1'] });
  assert.ok(R.acoes.clicker(e, 'comprar', ['caca', 1], T0).ok);
  assert.equal(K.acoesClicker.comprar(c, 'bacara', 1).erro, 'Abra a Sala VIP primeiro.');
  for (let i = 0; i < 2; i++) assert.ok(R.acoes.clicker(e, 'andar', [], T0).ok);
  assert.ok(c.vip, 'depois do 2º andar vem a VIP');
  assert.equal(R.acoes.clicker(e, 'andar', [], T0).erro, 'O prédio já está completo.');
  assert.ok(R.acoes.clicker(e, 'comprar', ['bacara', 1], T0).ok);
  assert.equal(e.andaresMaq.vip.bacara, 1);
  assert.equal(e.andaresLayout.a1.caca.length, 1, 'a peça entra na grade do andar dela');
  e.fichas = 1e6;
  assert.ok(R.acoes.decoracao(e, 'chao', 'azul', 'a2').ok);
  assert.equal(e.decoracao.andares.a2.chao, 'azul');
  assert.equal(e.decoracao.chao, 'caquinho', 'o térreo continua igual');
  // save mexido: nada além do comprado nem fora do andar certo
  e.andaresMaq.a1 = { caca: 999, bacara: 1 }; e.andaresMaq.a9 = { caca: 1 }; e.maquinas.caca = 5;
  R.garantirAndares(e);
  assert.deepEqual(e.andaresMaq.a1, { caca: 1 });
  e.maquinas.roleta = 8; e.layout.roleta = [[2, 12]];
  R.garantirAndares(e);
  assert.ok(!e.maquinas.roleta && !e.layout.roleta, 'roleta não fica no boteco nem com o save mexido');
  assert.ok(!e.andaresMaq.a9 && !e.maquinas.caca);
});

test('toda compra aparece: chega mesa nova ou troca o material, sem mexer na arrumação', () => {
  const e = R.novoEstado(T0), c = e.clicker;
  c.fat = 1e12;
  assert.ok(R.acoes.mover(e, 'domino', 0, 20, 20).ok);
  R.acoes.clicker(e, 'comprar', ['domino', 10], T0);
  assert.equal(e.maquinas.domino, 2, 'com 5 chega a 2ª mesa');
  assert.deepEqual(e.layout.domino[0], [20, 20], 'a que já estava não sai do lugar');
  assert.deepEqual([1, 24, 25, 50, 100, 200, 500].map(K.materialDe), [0, 0, 1, 2, 3, 4, 4]);
  // cabe tudo o que dá pra ter, nos quatro andares, mesmo no salão pequeno
  c.andares = K.COMUNS; c.vip = true;
  for (const id of K.IDS) c.maq[id] = 500;
  R.porMesas(e);
  assert.deepEqual(K.IDS.filter(id => R.semLugar(e, id)), []);
  // sem espaço: a mesa fica de fora e entra sozinha quando abrir um buraco
  const f = R.novoEstado(T0);
  f.clicker.maq.sinuca = 1;
  const cheio = []; // engradados fechando o salão inteiro
  for (let y = 2; y + 5 <= 34; y += 5) for (let x = 0; x + 5 <= 56; x += 5) cheio.push([x, y]);
  f.layout = { engradado: cheio };
  R.porMesas(f);
  assert.equal(R.semLugar(f, 'sinuca'), 1);
  f.layout.engradado = [[50, 28]];
  assert.ok(R.acoes.mover(f, 'engradado', 0, 49, 28).ok);
  assert.equal(R.semLugar(f, 'sinuca'), 0);
});

test('lugar no salão: cada jogo tem a sua regra e o bônus entra no F$', () => {
  const e = R.novoEstado(T0), c = e.clicker;
  c.andares = 1;
  const b = (layout, tipo, i = 0) => R.lugaresDe(e, layout).find(m => m.tipo === tipo && m.i === i).bonus;
  const bar = [[36, 3]];
  assert.equal(b({ bar, truco: [[26, 3]] }, 'truco'), 0.3, 'perto do balcão');
  assert.equal(b({ bar, truco: [[10, 20]] }, 'truco'), 0);
  assert.equal(b({ domino: [[5, 5]] }, 'domino'), 0);
  assert.equal(b({ domino: [[5, 5], [14, 5]] }, 'domino'), 0.15);
  assert.equal(b({ domino: [[5, 5], [14, 5]], truco: [[5, 14]] }, 'domino'), 0.3);
  assert.equal(b({ sinuca: [[5, 5]], domino: [[21, 5]] }, 'sinuca'), 0.3);
  assert.equal(b({ sinuca: [[5, 5]], domino: [[20, 5]] }, 'sinuca'), 0, 'taco batendo na mesa do lado');
  assert.equal(b({ sinuca: [[5, 5, 1]], domino: [[15, 5]] }, 'sinuca'), 0.3, 'em pé ocupa menos');
  const fila = { caca: [[2, 3], [4, 3], [6, 3], [8, 3], [20, 3]] };
  assert.equal(b(fila, 'caca', 0), 0.3); assert.equal(b(fila, 'caca', 4), 0);
  assert.equal(b({ vinte: [[2, 4]] }, 'vinte'), 0.3); assert.equal(b({ vinte: [[2, 9]] }, 'vinte'), 0);
  assert.equal(b({ roleta: [[20, 20]] }, 'roleta'), 0.3); assert.equal(b({ roleta: [[1, 3]] }, 'roleta'), 0);
  for (const id of K.IDS) assert.ok(R.REGRAS_LUGAR[id].max === 0.3 && R.REGRAS_LUGAR[id].dica, id);
  // mover muda o faturamento, e a prévia da tela dá o mesmo número que o servidor
  c.maq.truco = 1; R.porMesas(e);
  assert.ok(R.acoes.mover(e, 'truco', 0, 10, 22).ok);
  const longe = K.fpsMaquina(c, 'truco', R.ctxClicker(e));
  const previa = R.bonusLugar(e, { andar: 'terreo', layout: { ...e.layout, truco: [[38, 12]] } });
  assert.ok(R.acoes.mover(e, 'truco', 0, 38, 12).ok);
  assert.deepEqual(R.bonusLugar(e), previa);
  perto(K.fpsMaquina(c, 'truco', R.ctxClicker(e)), longe * 1.3);
});

test('bar em todos os andares: só visual', () => {
  const e = R.novoEstado(T0), c = e.clicker;
  c.andares = K.COMUNS; c.vip = true;
  const antes = JSON.stringify(R.previsao?.(e, T0) ?? R.taxaHora(e, T0));
  for (const id of R.ANDARES_CIMA) assert.equal(R.vistaAndar(e, id).layout.bar.length, 1, id);
  assert.equal(JSON.stringify(R.previsao?.(e, T0) ?? R.taxaHora(e, T0)), antes, 'não rende nada a mais');
  const b = layout => R.lugaresDe(e, layout).find(m => m.tipo === 'pokervip').bonus;
  assert.equal(b({ pokervip: [[5, 5]], bar: [[20, 5]] }), 0.3, 'nem atrapalha o lugar das mesas');
});

test('servidor de teste: Evolução completa deixa cada jogo no andar dele', () => {
  const s = montar({ teste: true }), a = s.conectar('Duda');
  const r = a.pedir('maximizarTeste');
  assert.ok(!r.erro, r.erro);
  const v = a.pedir('ver').estado;
  assert.deepEqual(Object.keys(v.maquinas).sort(), ['domino', 'sinuca', 'truco']);
  assert.ok(['caca', 'roleta', 'vinte', 'poker'].every(id => !v.layout[id]?.length));
});

test('reforma do boteco: conta os jogos do térreo', () => {
  const c = K.novoClicker(T0);
  assert.equal(K.reformas(c), 0);
  c.maq.caca = 500; assert.equal(K.reformas(c), 0, 'jogo de cima não conserta o boteco');
  c.maq.domino = 60; c.maq.sinuca = 40; assert.equal(K.reformas(c), 4);
  assert.ok(K.maquinaTorta(c));
  c.maq.truco = 100; assert.equal(K.reformas(c), K.REFORMA.length);
  assert.equal(K.maquinaTorta(c), false, 'boteco pronto, caça-níquel consertado');
});

test('movimento: o bar vende mais com o cassino maior; equipe, fama e cardápio mexem no F$', () => {
  const e = R.novoEstado(T0);
  const pouco = R.consumoBar(e);
  e.clicker.maq.caca = 100; e.clicker.maq.roleta = 50;
  assert.ok(R.consumoBar(e) > pouco);
  assert.equal(K.movimento(0), 0);
  const m6 = K.movimento(1e6), m9 = K.movimento(1e9);
  assert.ok(m9 > m6 && m9 < m6 * 4, 'mil vezes mais F$ não chega a 4× o movimento');
  e.clicker.maq.caca = 10;
  const sem = K.fpsMaquina(e.clicker, 'caca', R.ctxClicker(e));
  e.funcionarios.gg = true;
  perto(K.fpsMaquina(e.clicker, 'caca', R.ctxClicker(e)), sem * 1.5);
  e.fama = { caca: 10e3 };
  perto(K.fpsMaquina(e.clicker, 'caca', R.ctxClicker(e)), sem * 1.5 * 1.25);
  // cada item diferente vendendo no bar: +5% em tudo
  const antes = K.fpsMaquina(e.clicker, 'caca', R.ctxClicker(e));
  e.niveis.bar = 1; e.estoque = { trigo: 10, milho: 10 };
  assert.equal(R.ctxClicker(e).cardapio, 2);
  perto(K.fpsMaquina(e.clicker, 'caca', R.ctxClicker(e)), antes * 1.1);
});

test('com clicker, máquina em coins é recusada e a alavanca antiga vira clique em F$', () => {
  const e = R.novoEstado(T0);
  e.fichas = 1e6;
  assert.match(R.acoes.comprarMaquina(e, 'caca').erro, /F\$/);
  assert.match(R.acoes.venderMaquina(e, 'caca').erro, /clicker/);
  const r = R.acoes.clicar(e, T0 + 1000);
  assert.ok(r.ok);
  assert.equal(e.fichas, 1e6, 'não dá coin');
  assert.ok(e.clicker.fat >= 1);
});

test('estrelas: lado do cassino pede o prédio inteiro e 1 de cada máquina; faturamento dá ★ extras', () => {
  const e = R.novoEstado(T0);
  for (const id of ['salao', 'cofre', 'bar', 'cardapio']) e.niveis[id] = R.MELHORIAS[id].valores.length - 1;
  for (const id of Object.keys(R.FUNCIONARIOS)) e.funcionarios[id] = true;
  assert.equal(R.faltamPorLado(e).cassino, K.IDS.length - 1 + K.COMUNS + 1);
  for (const id of K.IDS) e.clicker.maq[id] = 1;
  e.clicker.andares = K.COMUNS; e.clicker.vip = true;
  assert.equal(R.faltamPorLado(e).cassino, 0);
  const base = R.estrelasGanhas(e);
  e.clicker.total = 2e12;
  assert.equal(R.estrelasGanhas(e), base + 2);
  const { estado } = R.fimTemporada(e, T0 + 30 * 86400e3);
  assert.equal(estado.clicker.total, 0);
  assert.equal(estado.clicker.maq.bacara, 0);
  assert.equal(estado.clicker.vip, false);
});

test('servidor: clicker valida a entrada, só o câmbio mexe na carteira; cardápio', () => {
  const s = montar();
  const a = s.conectar('Ana');
  const saldo = a.saldo;
  assert.ok(a.pedir('clicker', { op: 'comprar', id: 'constructor', qtd: 1 }).erro);
  assert.ok(a.pedir('clicker', { op: 'comprar', id: 'domino', qtd: 7 }).erro);
  assert.ok(a.pedir('clicker', { op: 'cliques', n: 1e9 }).erro);
  assert.ok(a.pedir('clicker', { op: 'hack' }).erro);
  s.passar(3000);
  const r = a.pedir('clicker', { op: 'cliques', n: 30 }).resultado;
  assert.equal(r.aceitos, 30);
  s.passar(1000);
  const comprou = a.pedir('clicker', { op: 'comprar', id: 'domino', qtd: 1 });
  assert.ok(!comprou.erro && comprou.resultado.qtd === 1, comprou.erro);
  const v = a.pedir('ver');
  assert.equal(v.estado.clicker.maq.domino, 2);
  assert.equal(v.estado.maquinas.domino, 1, 'a 2ª mesa só com 5');
  assert.equal(a.saldo, saldo, 'comprar e clicar não mexem na carteira');
  // câmbio: precisa de F$; com F$ põe coins na carteira
  assert.ok(a.pedir('clicker', { op: 'cambio' }).erro);
  s.passar(3 * 3600e3);
  for (let i = 0; i < 20 && a.pedir('clicker', { op: 'cliques', n: 36 }); i++) s.passar(3000);
  const w = a.pedir('ver');
  assert.ok(w.estado.clicker.fat >= 1e3, String(w.estado.clicker.fat));
  const cb = a.pedir('clicker', { op: 'cambio' });
  assert.ok(!cb.erro, cb.erro);
  assert.equal(a.saldo, saldo + 100);
  // cardápio
  assert.ok(a.pedir('cardapio', { lista: 'trigo' }).erro);
  assert.equal(a.pedir('cardapio', { lista: ['trigo'] }).erro, 'Abra o bar primeiro.');
});

test('servidor de teste: pular o tempo também fatura no clicker', () => {
  const s = montar({ teste: true });
  const a = s.conectar('Bia');
  const antes = a.pedir('ver').estado.clicker.fat;
  const r = a.pedir('pular', { ms: R.HORA });
  assert.ok(!r.erro, JSON.stringify(r).slice(0, 200));
  const depois = a.pedir('ver').estado.clicker.fat;
  assert.ok(depois > antes + 300, `${antes} → ${depois}`);
});

test('Gerente da equipe dá +10% de F$', () => {
  const c = K.novoClicker(T0);
  perto(K.multGeral(c, { cast: true }) / K.multGeral(c, {}), K.GERENTE_GERAL);
});

test('andares nascem com tema próprio (DECOR_ANDAR), conquistas têm categoria e servidor de teste dispara eventoTeste', () => {
  const e = R.novoEstado(T0);
  e.clicker.andares = K.COMUNS; e.clicker.vip = true;
  for (const id of ['a1', 'a2', 'vip']) {
    const v = R.vistaAndar(e, id);
    assert.equal(v.decoracao.chao, R.DECOR_ANDAR[id].chao);
    assert.equal(v.decoracao.parede, R.DECOR_ANDAR[id].parede);
    assert.ok(v.decoracao.chaos[R.DECOR_ANDAR[id].chao]);
    assert.ok(v.decoracao.paredes[R.DECOR_ANDAR[id].parede]);
  }
  const cats = new Set(K.CONQ_CATS.map(x => x.id));
  for (const [id, q] of Object.entries(K.CONQUISTAS)) {
    assert.ok(cats.has(q.cat), `conquista ${id} sem categoria válida`);
    assert.ok(q.desc && q.desc.length > 5, `conquista ${id} sem descrição`);
  }
  const s = montar({ teste: true });
  const a = s.conectar('Cris');
  assert.ok(!a.pedir('injetarTeste', { tipo: 'evento', evento: 'baleia' }).erro);
  const v1 = a.pedir('ver').estado.clicker;
  assert.ok(v1.eventoTeste && v1.eventoTeste.tipo === 'baleia');
  const peg = a.pedir('clicker', { op: 'evento', id: v1.eventoTeste.id });
  assert.ok(!peg.erro && peg.resultado.tipo === 'baleia');
  assert.equal(a.pedir('ver').estado.clicker.eventoTeste, null);
});
