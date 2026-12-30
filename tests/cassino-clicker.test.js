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
  return { conectar, cassino, passar: ms => { relogio += ms; }, get agora() { return relogio; } };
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
  perto(fps, 0.1 * 1.01, 1e-9); // a conquista da 1ª máquina já dá +1%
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
  perto(K.fpsMaquina(d, 'domino', {}) / 25, antes * 2); // sem conquista ainda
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

test('cliques: pedido a cada milissegundo continua em 12 por segundo', () => {
  const c = K.novoClicker(T0);
  K.acoesClicker.cliques(c, 100, {}, T0 + 3000);
  const antes = c.stats.cliques;
  for (let i = 1; i <= 10000; i++) K.acoesClicker.cliques(c, 1, {}, T0 + 3000 + i);
  assert.equal(c.stats.cliques - antes, 120);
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

test('eventos: sorteio fixo pela semente, pega uma vez só, dentro do tempo; fiscal paga 14 min ou leva 2', () => {
  const c = K.novoClicker(T0);
  c.maq.domino = 50;
  // cada andar traz gente nova: a baleia é rica demais pro boteco
  const s0 = Math.floor(T0 / K.EVENTO.intervalo);
  const tipos = () => new Set(Array.from({ length: 2000 }, (_, i) => K.sorteioEvento(c, s0 + i)?.tipo).filter(Boolean));
  assert.deepEqual([...tipos()].sort(), ['azarao', 'fiado']);
  c.andares = 1; assert.deepEqual([...tipos()].sort(), ['azarao', 'fiado', 'fiscal', 'trapaceiro']);
  c.andares = 2; assert.equal(tipos().size, 5);
  const sorteados = Array.from({ length: 40000 }, (_, i) => K.sorteioEvento(c, s0 + i)?.tipo).filter(Boolean);
  const parte = sorteados.filter(t => t === 'baleia').length / sorteados.length;
  assert.ok(parte > 0.05 && parte < 0.11, `a baleia é ${(parte * 100).toFixed(1)}% dos eventos`);
  assert.deepEqual([0, 1, 2].map(andares => K.cliqueAzarao({ andares })), [7, 49, 77], 'a sorte do azarão cresce com a casa');
  // acha um evento de cada tipo
  const achados = {};
  for (let s = Math.floor(T0 / K.EVENTO.intervalo); Object.keys(achados).length < 5; s++) {
    const ev = K.sorteioEvento(c, s);
    if (ev && !achados[ev.tipo]) achados[ev.tipo] = ev;
  }
  assert.deepEqual(K.sorteioEvento(c, achados.baleia.id), achados.baleia, 'mesmo resultado no app e no servidor');
  assert.equal(K.acoesClicker.evento(c, achados.baleia.id, {}, achados.baleia.ate + 10e3).ok, false, 'já foi');
  const r = K.acoesClicker.evento(c, achados.baleia.id, {}, achados.baleia.de + 1000);
  assert.ok(r.ok && c.buff.tipo === 'baleia' && c.buff.mult === 4);
  assert.equal(K.acoesClicker.evento(c, achados.baleia.id, {}, achados.baleia.de + 2000).ok, false, 'uma vez só');
  assert.ok(K.eventosEm(c, achados.baleia.de + 1000).every(ev => ev.id !== achados.baleia.id));
  // fiscal: metade das vezes paga 14 min; na outra leva 2 min, nunca mais do que tem
  c.conq.fiscal1 = true; K.conferirConquistas(c);
  c.total = 1e18; K.conferirConquistas(c);
  const fps = K.fpsBase(c, {}), chama = sorte => { c.eventoTeste = { id: 7e6 + Math.floor(sorte * 100), tipo: 'fiscal', sorte, de: T0, ate: T0 + 20e3 }; return K.acoesClicker.evento(c, c.eventoTeste.id, {}, T0 + 1000); };
  c.fat = 1e12; c.eventosDia = null;
  let f = chama(0.49); assert.ok(f.jeitinho); perto(f.valor, fps * 14 * 60);
  f = chama(0.51); assert.ok(!f.jeitinho); perto(f.perdeu, fps * 2 * 60);
  c.fat = 5; c.eventosDia = null; f = chama(0.52); assert.equal(f.perdeu, 5); assert.equal(c.fat, 0);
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
  assert.ok(r.ok && r.coins === K.CAMBIO.coins && r.preco === K.CAMBIO.base && r.proximo === K.CAMBIO.base * K.CAMBIO.cresce);
  r = R.acoes.clicker(e, 'cambio', [], T0);
  assert.equal(r.coins, K.CAMBIO.coins * 2);
  r = R.acoes.clicker(e, 'cambio', [], T0);
  assert.equal(r.coins, K.CAMBIO.coins * 3);
  assert.equal(e.fichas, K.CAMBIO.coins * 6, 'coins na carteira');
  assert.equal(e.ganhoTemporada, K.CAMBIO.coins * 6, 'contam como ganho da temporada');
  assert.equal(R.acoes.clicker(e, 'cambio', [], T0).erro, 'F$ insuficiente.');
  assert.equal(K.comprasHoje(c, dia), 3);
  assert.equal(K.comprasHoje(c, dia + 1), 0, 'outro dia, preço volta');
  // fama dos jogos dá +1% nas coins por nível; Fazenda (Marcos + Maestrias) soma em cima
  assert.equal(K.coinsCambio(0, 10), Math.round(K.CAMBIO.coins * 1.1));
  assert.equal(K.coinsCambio(0, 0, 0.25), Math.round(K.CAMBIO.coins * 1.25));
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
  R.acoes.clicker(e, 'comprar', ['domino', 5], T0);
  assert.equal(e.maquinas.domino, 2, 'com 5 chega a 2ª mesa');
  assert.deepEqual(e.layout.domino[0], [20, 20], 'a que já estava não sai do lugar');
  assert.deepEqual([1, 24, 25, 50, 100, 200, 500].map(K.materialDe), [0, 0, 1, 2, 3, 4, 4]);
  // no salão pequeno entra pelo menos uma mesa de cada jogo; no maior cabe tudo o que dá pra ter
  c.andares = K.COMUNS; c.vip = true;
  for (const id of K.IDS) c.maq[id] = 500;
  R.porMesas(e);
  assert.ok(K.IDS.every(id => K.mesasDe(id, 500) > R.semLugar(e, id)), 'todo jogo aparece');
  assert.deepEqual(e.layout.domino[0], [20, 20]);
  const g = R.novoEstado(T0);
  g.clicker.andares = K.COMUNS; g.clicker.vip = true; g.fichas = 1e9;
  for (const id of K.IDS) g.clicker.maq[id] = 500;
  while (g.niveis.salao < 5) assert.ok(R.acoes.melhorar(g, 'salao').ok);
  assert.deepEqual(K.IDS.filter(id => R.semLugar(g, id)), []);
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

test('planta dos andares: alinhada em toda sala, cresce com ela e respeita quem arrumou à mão', () => {
  for (let nivel = 0; nivel <= 5; nivel++) for (const un of [1, 5, 20, 60, 500]) {
    const e = R.novoEstado(T0), c = e.clicker;
    c.andares = K.COMUNS; c.vip = true; e.fichas = 1e9;
    for (const id of K.IDS) c.maq[id] = un;
    R.porMesas(e);
    while (e.niveis.salao < nivel) assert.ok(R.acoes.melhorar(e, 'salao').ok);
    for (const a of K.ANDARES) assert.equal(R.conflitosLayoutSalao(e, null, a.id).size, 0, `${a.id} sala ${nivel} com ${un}`);
    for (const id of K.IDS) assert.ok(K.mesasDe(id, un) > R.semLugar(e, id), `${id} sala ${nivel} com ${un}`);
  }
  // ninguém mexeu: ao ampliar, o andar se espalha. Mexeu em uma mesa: tudo fica onde a pessoa deixou
  const e = R.novoEstado(T0), c = e.clicker;
  c.andares = 1; e.fichas = 1e9;
  Object.assign(c.maq, { domino: 5, truco: 1, caca: 6, vinte: 1 });
  R.porMesas(e);
  const [x, y] = e.andaresLayout.a1.vinte[0];
  assert.ok(R.acoes.mover(e, 'vinte', 0, x - 1, y, 'cassino', 'a1').ok);
  const terreo = JSON.stringify(e.layout), a1 = JSON.stringify(e.andaresLayout.a1);
  assert.ok(R.acoes.melhorar(e, 'salao').ok);
  assert.notEqual(JSON.stringify(e.layout), terreo);
  assert.equal(JSON.stringify(e.andaresLayout.a1), a1);
  // Organizar + salvar volta pra planta, e daí ela se refaz de novo
  assert.ok(R.acoes.salvarLayoutSalao(e, R.autoOrganizarSalao(e, 'a1'), 'a1').ok);
  const planta = JSON.stringify(e.andaresLayout.a1);
  assert.ok(R.acoes.melhorar(e, 'salao').ok);
  assert.notEqual(JSON.stringify(e.andaresLayout.a1), planta);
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
  // dados: perto do bar ou dos cavalos
  assert.equal(b({ bar: [[40, 10]], mesadados: [[40, 10 + R.PECAS.bar.h + 6]] }, 'mesadados'), 0.3);
  assert.equal(b({ bar: [[40, 10]], mesadados: [[40, 10 + R.PECAS.bar.h + 7]] }, 'mesadados'), 0);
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
  // cada item vendendo no bar dá bônus por tier (colheita +3% cada) + harmonização do andar (a1)
  const antes = K.fpsMaquina(e.clicker, 'caca', R.ctxClicker(e, T0));
  e.niveis.bar = 1; e.estoque = { trigo: 10, milho: 10 };
  const ctxComBar = R.ctxClicker(e, T0);
  assert.equal(ctxComBar.cardapio, 2);
  perto(ctxComBar.cardapioBonus, 0.06);
  perto(K.fpsMaquina(e.clicker, 'caca', ctxComBar), antes * 1.06 * (1 + (ctxComBar.harm.a1 || 0)));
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
  e.clicker.total = 2e15;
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
  assert.equal(a.saldo, saldo + K.CAMBIO.coins);
  // cardápio (no modo clicker o Balcão do Boteco já começa aberto no Dia 1)
  assert.ok(a.pedir('cardapio', { lista: 'trigo' }).erro);
  assert.ok(!a.pedir('cardapio', { lista: ['trigo'] }).erro);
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

test('integração 6.0: cardápio por tier, harmonização rotativa (2 dias), teto da cozinha e nível do império', () => {
  const e = R.novoEstado(T0);
  e.niveis.bar = 1;
  e.cardapio = ['trigo', 'pao', 'cappuccino', 'sopa_trufa'];
  e.niveis.cardapio = 2; // 8 vagas
  e.estoque.trigo = 20;
  e.despensa = { pao: 5, cappuccino: 5, sopa_trufa: 5 };
  // Tiers: Colheita (+3%) + Básico (+6%) + Artesanal (+11%) + Gourmet (+18%) = +38%
  perto(R.bonusCardapio(e), 0.03 + 0.06 + 0.11 + 0.18);

  // Harmonização: individual por conta (harmSeed), determinística no ciclo de 2 dias
  const tCiclo = R.diaDe(T0) % 2 === 0 ? T0 : T0 + R.DIA;
  e.harmSeed = R.hashChaveHarm('conta-ana');
  const favDia0 = R.favoritosAndar('terreo', tCiclo, e.harmSeed);
  const favDia1 = R.favoritosAndar('terreo', tCiclo + R.DIA, e.harmSeed);
  assert.deepEqual(favDia0, favDia1, 'mesmos favoritos por 2 dias para a mesma conta');
  assert.equal(favDia0.length, 3);
  assert.equal(R.diasRestantesHarm(tCiclo), 2);
  assert.equal(R.diasRestantesHarm(tCiclo + R.DIA), 1);
  // Contas diferentes recebem harmonizações distintas entre os andares
  const eOutro = R.novoEstado(T0);
  eOutro.harmSeed = R.hashChaveHarm('conta-bruno');
  const hAna = R.harmonizacaoAtiva(e, tCiclo);
  const hBruno = R.harmonizacaoAtiva(eOutro, tCiclo);
  const algumDiferente = R.CK.ANDARES.some(a => hAna[a.id].favoritos.join(',') !== hBruno[a.id].favoritos.join(','));
  assert.ok(algumDiferente, 'contas diferentes devem ter harmonizações diferentes');
  // Ativando 2 favoritos do térreo no cardápio, o térreo ganha +45% (HARMONIZACAO_BONUS[2])
  e.cardapio = [...favDia0.slice(0, 2)];
  for (const id of e.cardapio) { if (R.CULTURAS[id]) e.estoque[id] = 20; else e.despensa[id] = 10; }
  const h = R.harmonizacaoAtiva(e, tCiclo);
  perto(h.terreo.bonus, R.HARMONIZACAO_BONUS[2]);

  // Teto da cozinha escala com os andares abertos (3 -> 4 -> 5 -> 6.5/h)
  e.clicker.maq.domino = 500;
  e.clicker.andares = 0; e.clicker.vip = false;
  assert.ok(R.porHoraCozinha(e) <= 3);
  e.clicker.andares = 2; e.clicker.vip = true;
  e.clicker.maq.pokervip = 50;
  assert.ok(R.porHoraCozinha(e) > 3 && R.porHoraCozinha(e) <= 6.5);

  // Nível do Império (Marco 5 + Sala VIP -> Império Fartus, +3 vagas, +1 estrela)
  const vagasAntes = R.vagasCardapio(e);
  e.stats = { colheitas: 50, fabricas: 500, cargas: 50 };
  e.clicker.stats.dias = 12;
  e.fabricas = { moinho: { fila: [] }, padaria: { fila: [] }, cafeteria: { fila: [] }, laticinio: { fila: [] }, confeitaria: { fila: [] } };
  e.arvores = [{ tipo: 'laranjeira' }, { tipo: 'laranjeira' }];
  e.bichos = { galinha: [{}, {}], vaca: [{}, {}, {}, {}] };
  e.canteiros = Array(18).fill(null);
  e.niveis.terreno = 3;
  e.maestria = { moinho: R.MAESTRIA_METAS[1], padaria: R.MAESTRIA_METAS[1], cafeteria: R.MAESTRIA_METAS[1] };
  e.vilaNivel = 3;
  assert.equal(R.marcoFazenda(e), 5);
  // Proteção marcoMax: nunca regride um Marco já atingido
  e.marcoMax = 5;
  e.stats.cargas = 0;
  assert.equal(R.marcoFazenda(e), 5, 'marcoMax protege saves já avançados contra regressão');
  const imp = R.nivelImperio(e);
  assert.equal(imp.nivel, 4);
  assert.equal(R.vagasCardapio(e), vagasAntes + 3);
  assert.ok(R.bonusFazendaCambio(e) > 0.2, 'Marco 5 + Maestrias turbinam o Câmbio');
});

test('integração 6.0: patrocínios em F$ (buffs na Fazenda e recarga) e eventos cruzados', () => {
  const e = R.novoEstado(T0);
  e.clicker.fat = 1e7;
  const tBase = R.tempoCultura(e, 'milho', T0);
  const rPat = R.acoes.patrocinio(e, 'colheita', T0);
  assert.ok(rPat.ok);
  assert.ok(R.patrocinioAtivo(e, 'colheita', T0 + R.MIN));
  perto(R.tempoCultura(e, 'milho', T0 + R.MIN), tBase * 0.75);
  // Recarga de 4h impede ativar novamente antes da hora
  assert.match(R.acoes.patrocinio(e, 'colheita', T0 + R.HORA).erro, /recarga/i);
  assert.ok(R.acoes.patrocinio(e, 'colheita', T0 + 4 * R.HORA + 1000).ok);

  // Turno Extra nas Fábricas (-25%)
  const tRecBase = R.tempoReceita(e, 'pao', T0);
  assert.ok(R.acoes.patrocinio(e, 'fabricas', T0).ok);
  assert.equal(R.tempoReceita(e, 'pao', T0 + R.MIN), Math.round(tRecBase * 0.75));

  // Baleia servida com prato gourmet da despensa: ×6 F$/s e paga 3× o valor em coins
  e.despensa = { sopa_trufa: 2 };
  e.fichas = 0;
  e.clicker.eventoTeste = { id: 9991, tipo: 'baleia', lugar: 0.5, sorte: 0.5, de: T0, ate: T0 + 20e3 };
  const rBal = R.acoes.clicker(e, 'evento', [9991, 'auto'], T0 + 1000);
  assert.ok(rBal.ok && rBal.pratoServido === 'sopa_trufa');
  assert.equal(rBal.buff.mult, 6);
  assert.equal(rBal.coinsPrato, R.ITENS.sopa_trufa.valor * 3);
  assert.equal(e.despensa.sopa_trufa, 1);
  assert.equal(e.fichas, R.ITENS.sopa_trufa.valor * 3);

  // Fiado adianta +5 min nas plantações sem dropar materiais
  e.canteiros[0] = { cultura: 'milho', plantado: T0 };
  const matsAntes = { ...e.materiais };
  e.clicker.eventoTeste = { id: 9992, tipo: 'fiado', lugar: 0.5, sorte: 0.5, de: T0, ate: T0 + 20e3 };
  const rFia = R.acoes.clicker(e, 'evento', [9992], T0 + 1000);
  assert.ok(rFia.ok && rFia.fazendaMin === 5);
  assert.equal(e.canteiros[0].plantado, T0 - 5 * R.MIN);
  assert.deepEqual(e.materiais, matsAntes, 'não dropa materiais pra preservar trocas na barraquinha');

  // Fiscal com cappuccino da despensa: chance de jeitinho sobe de 50% para 85%
  e.despensa.cappuccino = 1;
  e.clicker.eventoTeste = { id: 9993, tipo: 'fiscal', lugar: 0.5, sorte: 0.70, de: T0, ate: T0 + 20e3 };
  const rFis = R.acoes.clicker(e, 'evento', [9993, 'auto'], T0 + 1000);
  assert.ok(rFis.ok && rFis.pratoServido === 'cappuccino' && rFis.jeitinho === true);
  assert.equal(e.despensa.cappuccino, 0);
});

test('editor do salão em rascunho: conflitosLayoutSalao, autoOrganizarSalao e salvarLayoutSalao (térreo e andares)', () => {
  const e = R.novoEstado(T0);
  e.clicker.fat = 1e10;
  R.acoes.clicker(e, 'comprar', ['domino', 5], T0);
  R.acoes.clicker(e, 'comprar', ['truco', 1], T0);
  R.acoes.clicker(e, 'andar', [], T0);
  R.acoes.clicker(e, 'comprar', ['caca', 3], T0);

  // Auto-organizar gera layout sem conflitos no térreo e no 1º andar
  const orgT = R.autoOrganizarSalao(e);
  assert.equal(R.conflitosLayoutSalao(e, orgT).size, 0);
  assert.ok(R.acoes.salvarLayoutSalao(e, orgT).ok);

  // Sobreposição proposital é detectada e recusada ao salvar
  const ruim = structuredClone(orgT);
  ruim.truco[0] = [...ruim.domino[0]];
  const conf = R.conflitosLayoutSalao(e, ruim);
  assert.ok(conf.has('truco:0') && conf.has('domino:0'));
  assert.match(R.acoes.salvarLayoutSalao(e, ruim).erro, /sobrepostas/i);

  // Funciona também no 1º andar ('a1')
  const orgA1 = R.autoOrganizarSalao(e, 'a1');
  assert.equal(R.conflitosLayoutSalao(e, orgA1, 'a1').size, 0);
  assert.ok(R.acoes.salvarLayoutSalao(e, orgA1, 'a1').ok);
});

test('onboarding Dia 1: bar já aberto, Alavanca Quente (×2), 7-7-7 adianta plantações', () => {
  const e = R.novoEstado(T0);
  assert.equal(e.niveis.bar, 1, 'Balcão do Boteco já começa aberto no modo clicker');

  // Alavanca Quente: colher na Fazenda ativa ×2 no clique (acumula até 3 min)
  const cliqueAntes = K.valorClique(e.clicker, R.ctxClicker(e, T0), T0);
  R.ativarAlavancaQuente(e, 60, T0);
  assert.equal(R.alavancaQuenteRestante(e, T0), 60e3);
  perto(K.valorClique(e.clicker, R.ctxClicker(e, T0), T0), cliqueAntes * 2);
  R.ativarAlavancaQuente(e, 300, T0);
  assert.equal(R.alavancaQuenteRestante(e, T0), R.ALAVANCA_QUENTE_MAX, 'teto de 3 min');

  // 7-7-7 na alavanca adianta plantações ativas na Fazenda (+2 min, no máximo um a cada 30 s)
  e.canteiros[0] = { cultura: 'milho', plantado: T0 };
  e.clicker.ultLote = T0 - 3000;
  const vezes = [];
  let setes = 0;
  for (let t = T0 + 3000; t <= T0 + 90e3; t += 3000) {
    e.canteiros[0].plantado = t; // sempre crescendo
    const r = R.acoes.clicker(e, 'cliques', [36], t);
    setes += r.setes;
    if (r.fazendaMin) {
      assert.equal(r.fazendaMin, 2);
      assert.equal(e.canteiros[0].plantado, t - 2 * R.MIN);
      vezes.push(t);
    } else assert.equal(e.canteiros[0].plantado, t);
  }
  assert.ok(setes > vezes.length && vezes.length >= 2, 'saiu mais 7-7-7 do que adiantou');
  for (let i = 1; i < vezes.length; i++) assert.ok(vezes[i] - vezes[i - 1] >= 30e3, 'um a cada 30 s');
  // Com tudo pronto não tem o que adiantar, e a espera não é gasta
  e.canteiros[0].plantado = T0; e.seteFazendaAte = 0;
  for (let t = T0 + R.HORA; t < T0 + R.HORA + 30e3; t += 3000) assert.equal(R.acoes.clicker(e, 'cliques', [36], t).fazendaMin, undefined);
  assert.equal(e.seteFazendaAte, 0);
});

test('mesas antigas: as três últimas melhorias do boteco e do 1º andar também melhoram a casa toda', () => {
  const c = K.novoClicker(T0);
  c.andares = 2; Object.assign(c.maq, { truco: 100, poker: 5 });
  assert.equal(K.bonusCasa(c), 0);
  const poker = K.fpsMaquina(c, 'poker', {}), truco = K.fpsMaquina(c, 'truco', {});
  c.mel.truco5 = true;
  perto(K.bonusCasa(c), 0.05);
  perto(K.fpsMaquina(c, 'poker', {}), poker * 1.05);
  perto(K.fpsMaquina(c, 'truco', {}), truco * 2 * 1.05);
  assert.match(K.MELHORIAS.truco5.efeito, /casa toda, \+5%/);
  // só os 6 jogos de baixo, e só do 4º nível em diante
  const comCasa = Object.keys(K.MELHORIAS).filter(id => K.MELHORIAS[id].casa);
  assert.deepEqual(comCasa.sort(), ['domino', 'truco', 'sinuca', 'caca', 'vinte', 'roleta'].flatMap(id => [`${id}4`, `${id}5`, `${id}6`]).sort());
});

test('personagens: cada um tem a cota dele, e depois dela o efeito dura o mesmo tempo e fica mais fraco', () => {
  const c = K.novoClicker(T0);
  c.andares = 2; Object.assign(c.maq, { roleta: 20 });
  c.total = 1e18; K.conferirConquistas(c); // conquista no meio mudaria a renda
  let id = 1e6;
  const atender = (tipo, em, extra = {}) => {
    c.eventoTeste = { id: ++id, tipo, lugar: 0.5, sorte: 0, de: em, ate: em + 20e3, ...extra };
    return K.acoesClicker.evento(c, id, {}, em);
  };
  const min = K.fpsBase(c, {}) * 60;
  // o prêmio não depende do F$ guardado: quem gasta tudo em mesa ganha igual
  c.fat = 0; perto(atender('fiado', T0).valor, 13 + 6 * min);
  c.fat = 1e15; perto(atender('fiado', T0).valor, 13 + 6 * min);
  for (let n = 3; n <= 5; n++) assert.deepEqual([5 - n, false], (r => [r.restam, r.menor])(atender('fiado', T0 + n)));
  const sexto = atender('fiado', T0 + 9); assert.ok(sexto.menor); perto(sexto.valor, 13 + 0.6 * min);
  // acabou o Freguês, os outros continuam inteiros
  assert.deepEqual(['trapaceiro', 'azarao', 'baleia', 'fiscal'].map(k => K.eventosInteiros(c, T0 + 9, k)), [3, 4, 2, 2]);
  // trapaceiro: 10 min na hora, 7 na metade, 4 no fim
  for (const [parte, minutos] of [[0, 10], [0.5, 7], [1, 4]]) perto(atender('trapaceiro', T0 + 20e3, { de: T0 + 20e3 - 20e3 * parte, ate: T0 + 40e3 - 20e3 * parte }).valor, 13 + minutos * min);
  // azarão: sempre 13 s, nunca 1 segundo
  let t = T0 + 60e3;
  for (let n = 1; n <= 6; n++, t += 60e3) {
    K.avancarClicker(c, t, {}, t);
    const b = atender('azarao', t).buff; assert.equal(b.ate - t, 13e3); perto(b.mult, n <= 4 ? 77 : 8.6);
  }
  // meia-noite de Brasília (T0 são 3h) repõe a cota de cada um, guardada por até 3 dias
  assert.equal(K.eventosInteiros(c, T0 + 20 * K.HORA, 'fiado'), 0);
  assert.equal(K.eventosInteiros(c, T0 + 21 * K.HORA, 'fiado'), 5);
  assert.equal(K.eventosInteiros(c, T0 + 45 * K.HORA, 'fiado'), 10);
  assert.equal(K.eventosInteiros(c, T0 + 300 * K.HORA, 'fiado'), 15);
  assert.equal(K.eventosInteiros({ eventosDia: { dia: 1, resta: 0 } }, T0, 'baleia'), 2, 'conta com o estoque único de antes começa com a cota cheia');
});

test('personagens: Azarão e Baleia valem juntos, e um igual em cima do outro soma em vez de trocar', () => {
  const c = K.novoClicker(T0); c.andares = 2; c.maq.roleta = 20;
  let id = 2e6;
  const atender = (tipo, em) => { c.eventoTeste = { id: ++id, tipo, sorte: 0, de: em, ate: em + 20e3 }; return K.acoesClicker.evento(c, id, {}, em); };
  atender('baleia', T0); atender('azarao', T0);
  const base = K.fpsBase(c, {}), clique = K.valorClique({ ...c, buff: null, buffMao: null }, {}, T0);
  perto(K.fpsAgora(c, {}, T0 + 1), base * 4); perto(K.valorClique(c, {}, T0 + 1), clique * 77);
  perto(atender('baleia', T0 + 7e3).buff.ate - T0, 154e3); // 70 s que faltavam + 77
  const fraca = atender('baleia', T0 + 14e3).buff; // passou da cota: não derruba a forte, só estica um pouco
  assert.equal(fraca.mult, 4); perto(fraca.ate - T0, 154e3 + 7.7e3);
  // o que a tela promete é o que a regra paga
  assert.match(K.ofertaEvento(c, 'azarao'), /×77 por 13 s/); assert.match(K.ofertaEvento(c, 'azarao', { menor: true }), /×8,6 por 13 s/);
  assert.match(K.ofertaEvento(c, 'baleia', { ev: {} }), /^tudo ×4$/);
});

test('fila na porta: 15 min de ×2 por hora fora, a partir de 4 h e até 6 h de fila, vale junto com a baleia e sem supervisor', () => {
  const novo = () => { const c = K.novoClicker(T0); c.maq.domino = 20; return c; };
  const c = novo();
  assert.equal(K.chegar(c, 30 * K.MIN, T0), 0, 'saiu rapidinho: nada');
  assert.equal(K.chegar(c, 4 * K.HORA - 1, T0), 0, 'menos de 4 h: nada');
  assert.equal(K.chegar(c, 4 * K.HORA, T0), K.HORA);
  K.chegar(c, 8 * K.HORA, T0); assert.equal(K.chegar(c, 4 * K.HORA, T0 + K.MIN), 0, 'fila menor não corta a maior');
  c.fila = null; K.chegar(c, 4 * K.HORA, T0);
  assert.equal(K.chegar(novo(), 200 * K.HORA, T0), 6 * K.HORA);
  // 2 h depois: 1 h em dobro e 1 h normal
  const fps = K.fpsBase(c, {});
  perto(K.fpsAgora(c, {}, T0), fps * 2);
  perto(K.avancarClicker(c, T0 + 2 * K.HORA, {}, T0 + 2 * K.HORA), fps * 3 * 3600);
  assert.equal(c.fila, null);
  // com a baleia: ×8 só enquanto as duas valem
  const d = novo(); K.chegar(d, 6 * K.HORA, T0); d.buff = { tipo: 'baleia', mult: 4, ate: T0 + 100e3 };
  perto(K.avancarClicker(d, T0 + 200e3, {}, T0 + 200e3), fps * (100 * 8 + 100 * 2), 1e-6);
  // fechou o app logo depois de chegar: a casa segue aberta as 6 h da fila, e não só as 2 h de sempre
  const f = novo(); K.chegar(f, 24 * K.HORA, T0);
  perto(K.avancarClicker(f, T0 + 10 * K.HORA, {}, T0), fps * 2 * 6 * 3600, 1e-6);
});

test('servidor: voltar depois de horas junta fila e conta o dia', () => {
  const sala = montar(), ana = sala.conectar('Ana');
  let c = ana.pedir('ver').estado.clicker;
  assert.equal(c.stats.dias, 1); assert.ok(!c.fila);
  sala.passar(12 * K.HORA);
  c = ana.pedir('ver').estado.clicker;
  assert.equal(c.fila.dura, 3 * K.HORA);
  assert.equal(c.stats.dias, 1, 'ainda é o mesmo dia');
  sala.passar(24 * K.HORA);
  assert.equal(ana.pedir('ver').estado.clicker.stats.dias, 2);
});

test('servidor: jogar nas mesas não é estar fora, e o app aberto com o cassino fechado não gasta a fila', () => {
  const sala = montar(), ana = sala.conectar('Ana');
  ana.pedir('ver');
  // 6 h jogando 21, sem abrir o cassino
  for (let i = 0; i < 6; i++) { sala.passar(K.HORA); sala.cassino.fama('Ana', 'vinte', 50); }
  assert.ok(!ana.pedir('ver').estado.clicker.fila, 'estava aqui o tempo todo');
  // 8 h fora: o app conecta sozinho, ela só abre o cassino 20 min depois
  sala.passar(8 * K.HORA);
  assert.ok(!ana.pedir('ver', { fundo: true }).estado.clicker.fila);
  sala.passar(20 * K.MIN);
  assert.equal(ana.pedir('ver').estado.clicker.fila.dura, (8 + 1 / 3) * 15 * K.MIN);
});

test('velha guarda e conquistas: mesa do boteco puxa a casa e conquista difícil vale mais', () => {
  const c = K.novoClicker(T0);
  c.andares = 2; Object.assign(c.maq, { domino: 100, poker: 5 });
  assert.ok(K.melhoriaLiberada(c, 'guarda1') && !K.melhoriaLiberada(c, 'guarda2'));
  const antes = K.fpsMaquina(c, 'poker', {});
  c.mel.guarda1 = true;
  perto(K.fpsMaquina(c, 'poker', {}), antes * 1.1);
  c.conq = { fat1: true, fat6: true, dias4: true };
  perto(K.bonusConquistas(c), 0.01 + 0.08 + 0.08);
  for (const q of Object.values(K.CONQUISTAS)) assert.ok(q.bonus >= 0.01 && q.bonus <= 0.08);
  c.stats.dias = 7; c.conq = {}; K.conferirConquistas(c);
  assert.ok(c.conq.dias1 && c.conq.dias2 && !c.conq.dias3);
});

test('tutorial: ajuda de custo uma vez por temporada, adubo só no primeiro e quem já fez não repete', () => {
  const e = R.novoEstado(T0), fat = e.clicker.fat, coins = e.fichas, vales = e.vales || 0;
  assert.deepEqual([e.tutorial.visto, e.tutorial.premio], [false, false]);
  for (let i = 0; i < 3; i++) assert.ok(R.acoes.plantar(e, i, 'trigo', T0).ok);
  assert.equal(R.acoes.tutorial(e, 'adubo', null, T0).prontos, 3);
  assert.equal(R.acoes.colher(e, 0, T0).erro, undefined, 'já dá pra colher');
  assert.equal(e.stats.colheitas, 1); assert.ok(e.canteiros[0], 'replanta sozinho');
  assert.equal(R.acoes.tutorial(e, 'adubo', null, T0).prontos, 0, 'só uma vez');
  assert.ok(R.acoes.tutorial(e, 'fim', null, T0).premioF);
  assert.equal(e.clicker.fat - fat, R.TUTORIAL.premioF); assert.equal(e.fichas - coins, R.TUTORIAL.premioCoins); assert.equal(e.vales - vales, R.TUTORIAL.vales);
  assert.equal(R.acoes.tutorial(e, 'pular', null, T0).premioF, undefined, 'não paga de novo');
  // dicas vistas: só nomes simples e sem repetir
  R.acoes.tutorial(e, 'dica', 'cofre', T0); R.acoes.tutorial(e, 'dica', 'cofre', T0);
  assert.deepEqual(e.tutorial.dicas, ['cofre']);
  for (const ruim of [null, 7, '__proto__', 'x'.repeat(50)]) assert.ok(R.acoes.tutorial(e, 'dica', ruim, T0).erro);
  assert.ok(R.acoes.tutorial(e, 'outra', null, T0).erro);
  // temporada nova: já viu, lembra das dicas e a ajuda de custo volta
  const { estado } = R.fimTemporada(e, T0 + 30 * 24 * K.HORA);
  assert.deepEqual([estado.tutorial.visto, estado.tutorial.premio, estado.tutorial.dicas], [true, false, ['cofre']]);
  assert.equal(R.acoes.tutorial(estado, 'adubo', null, T0).prontos, 0);
  // conta de antes do tutorial: não aparece nem paga
  const velha = R.novoEstado(T0); delete velha.tutorial; R.garantirFazenda(velha, T0);
  assert.equal(velha.tutorial.premio, true);
});

test('fama sem limite: depois das 5 estrelas, cada vez que o total dobra a casa toda ganha +3%', () => {
  const e = R.novoEstado(T0);
  R.registrarFama(e, 'roleta', 1e6, T0);
  assert.deepEqual([R.nivelFama(e, 'roleta'), R.nivelLenda(e, 'roleta'), R.metaLenda(e, 'roleta')], [5, 0, 2e6]);
  const antes = K.fpsBase(e.clicker, R.ctxClicker(e, T0));
  assert.equal(R.registrarFama(e, 'roleta', 999999, T0), 0);
  assert.equal(R.registrarFama(e, 'roleta', 1, T0), 6, 'avisa como nível 6');
  perto(K.fpsBase(e.clicker, R.ctxClicker(e, T0)), antes * 1.03);
  R.registrarFama(e, 'roleta', 14e6, T0);
  assert.equal(R.nivelLenda(e, 'roleta'), 4, '16 milhões = dobrou 4 vezes');
  // poker conta mãos: 1.000 fecha as estrelas e 2.000 dá o primeiro nível
  e.fama.poker = 1999; assert.equal(R.nivelLenda(e, 'poker'), 0);
  R.registrarFama(e, 'poker', 1, T0); assert.equal(R.nivelLenda(e, 'poker'), 1);
  perto(R.ctxClicker(e, T0).lenda, 5 * R.LENDA_BONUS);
});

test('bônus do dia: só com o Poker VIP, 1 h de produção em F$, um por dia e guardado até abrir', () => {
  const sala = montar(), ana = sala.conectar('Ana');
  assert.match(ana.pedir('bonusDia').erro, /Poker VIP/);
  const e = ana.pedir('ver').estado;
  e.clicker.andares = 2; e.clicker.vip = true; e.clicker.maq.pokervip = 1; e.clicker.maq.domino = 0;
  const T1 = e.ultimo, fps = K.fpsBase(e.clicker, R.ctxClicker(e, T1)), custo = R.custoBonusDia(e, T1);
  assert.ok(Math.abs(custo / (fps * 3600) - 1) < 0.05);
  e.clicker.fat = 0; assert.match(R.acoes.bonusDia(e, T1).erro, /insuficiente/);
  e.clicker.fat = custo * 3;
  assert.ok(R.acoes.bonusDia(e, T1).ok); perto(e.clicker.fat, custo * 2, custo / 100);
  assert.match(R.acoes.bonusDia(e, T1 + 24 * K.HORA).erro, /guardado/, 'não acumula');
  e.bonusDia.guardado = false;
  assert.match(R.acoes.bonusDia(e, T1).erro, /Amanhã/);
  assert.ok(R.acoes.bonusDia(e, T1 + 24 * K.HORA).ok);
});

test('tutorial em duas janelas: pular depois de terminar não desliga as dicas', () => {
  const e = R.novoEstado(T0);
  R.acoes.tutorial(e, 'fim', null, T0); R.acoes.tutorial(e, 'pular', null, T0);
  assert.equal(e.tutorial.semDicas, false);
  const outra = R.novoEstado(T0); R.acoes.tutorial(outra, 'pular', null, T0);
  assert.equal(outra.tutorial.semDicas, true, 'pular de verdade desliga');
});

test('preço do bônus do dia e dos patrocínios não cai esvaziando o cardápio', () => {
  const e = R.novoEstado(T0);
  e.clicker.andares = 2; e.clicker.vip = true; e.clicker.maq.pokervip = 1; e.clicker.maq.domino = 50;
  e.niveis.bar = 3; e.niveis.cardapio = 3; e.cardapio = ['trigo', 'milho']; e.estoque.trigo = e.estoque.milho = 50;
  R.avancar(e, T0 + 1000);
  const fps = () => K.fpsBase(e.clicker, R.ctxClicker(e, e.ultimo));
  const pat = Object.keys(R.PATROCINIOS)[0], cheio = fps(), bonus = R.custoBonusDia(e, e.ultimo), patro = R.custoPatrocinio(e, pat, e.ultimo);
  assert.ok(R.acoes.cardapio(e, []).ok);
  assert.ok(fps() < cheio, 'sem cardápio a produção cai');
  assert.deepEqual([R.custoBonusDia(e, e.ultimo), R.custoPatrocinio(e, pat, e.ultimo)], [bonus, patro]);
  assert.ok(R.custoBonusDia(e, e.ultimo + 25 * K.HORA) < bonus, 'depois de um dia vale a produção nova');
});

test('conta de antes de janeiro mantém o Marco que já tinha; conta nova segue as exigências novas', () => {
  const infra = e => {
    e.stats.colheitas = 15; e.stats.fabricas = 20; e.stats.cargas = 4;
    e.fabricas = { moinho: {}, padaria: {}, cafeteria: {} }; e.bichos.galinha = [{}]; e.niveis.terreno = 1;
    while (e.canteiros.length < 8) e.canteiros.push(null);
    e.maestria = { moinho: 1e6 };
  };
  const velha = R.novoEstado(T0); delete velha.tutorial; infra(velha);
  const nova = R.novoEstado(T0); infra(nova);
  R.garantirFazenda(velha, T0); R.garantirFazenda(nova, T0);
  assert.ok(R.marcoFazenda(velha) >= 3, `ficou no ${R.marcoFazenda(velha)}`);
  assert.equal(R.marcoFazenda(nova), 1);
});

test('azarão: último lote de cliques que chega logo após o fim do buff mantém o bônus proporcional', () => {
  const c = K.novoClicker(T0);
  c.buff = { tipo: 'azarao', mult: 77, ate: T0 + 10_000 };
  c.ultLote = T0 + 9_200; // último lote foi 800ms antes do fim
  // O lote chega 200ms depois do fim do Azarão (80% da janela de 1s ainda estava no Azarão)
  K.avancarClicker(c, T0 + 10_200, {});
  assert.equal(c.buff, null, 'buff já expirou no avancarClicker');
  const r = K.acoesClicker.cliques(c, 10, {}, T0 + 10_200);
  assert.equal(r.ok, true);
  assert.ok(r.valor > 10 * K.CLIQUE_BASE * 50, `esperava bônus proporcional do Azarão, veio ${r.valor}`);
  // Lote seguinte (já fora do Azarão) não recebe bônus
  const r2 = K.acoesClicker.cliques(c, 10, {}, T0 + 11_200);
  assert.equal(r2.ok, true);
  assert.ok(r2.valor <= 10 * K.CLIQUE_BASE * K.GIRO.mult777, `lote após o fim não pode manter Azarão: ${r2.valor}`);
});

test('6.2: a lista de amigos mostra o mesmo ganho que a pessoa vê na tela dela', () => {
  const { conectar, passar } = montar({ teste: true });
  const a = conectar('Ana'), b = conectar('Beto');
  a.pedir('ver'); b.pedir('ver');
  b.pedir('maximizarTeste');
  const dela = b.pedir('ver').estado, t = dela.ultimo;
  const vejo = a.pedir('amigos').amigos.find(x => x.nome === 'Beto');
  const conta = R.previsao(dela, t).total;
  assert.ok(conta > 0 && Math.abs(vejo.taxa - conta) <= Math.max(2, conta * 0.02), `lista ${vejo.taxa}, tela dela ${conta}`);
  assert.ok(Math.abs(vejo.fps / K.fpsAgora(dela.clicker, R.ctxClicker(dela, t), t) - 1) < 0.02, 'F$/s igual ao do cassino dela');
  assert.equal(vejo.maquinas, Object.values(dela.clicker.maq).reduce((s, n) => s + n, 0), 'conta as máquinas de todos os andares');
  const antes = b.pedir('ver').estado;
  a.pedir('amigos'); passar(2 * R.MIN); a.pedir('amigos');
  assert.equal(b.pedir('ver').estado.dropN, antes.dropN, 'olhar a lista não mexe no jogo do amigo');
});

test('6.3: harmonização em 2 camadas adapta 2 favoritos ao Marco e mantém 1 Prato Estrela nobre', () => {
  const e = R.novoEstado(T0);
  e.clicker.andares = 2; // abriu 1º e 2º andar ainda no Marco 1
  assert.equal(R.marcoFazenda(e), 1);
  assert.ok(!R.HARMONIZACAO_POOLS.a2.includes('omelete'), 'omelete (M5) não deve estar no pool do 2º andar');
  assert.ok(R.HARMONIZACAO_POOLS.vip.includes('omelete'), 'omelete foi pro pool da Sala VIP');

  const h = R.harmonizacaoAtiva(e, T0);
  for (const andarId of ['terreo', 'a1', 'a2']) {
    const ha = h[andarId];
    assert.equal(ha.favoritos.length, 3, `${andarId} tem 3 favoritos`);
    assert.equal(new Set(ha.favoritos).size, 3, `${andarId} tem 3 favoritos distintos`);
    const daCasa = ha.favoritos.slice(0, 2);
    for (const id of daCasa) {
      assert.ok(R.marcoDeItemBar(id) <= 1, `${andarId}: Da Casa ${id} deve ser alcançável no Marco 1`);
    }
    assert.ok(R.HARMONIZACAO_POOLS[andarId].includes(ha.estrela), `${andarId}: Estrela ${ha.estrela} vem do pool nobre do andar`);
  }

  // No Marco 5, todos os 3 favoritos do andar vêm do pool nobre do próprio andar
  e.marcoMax = 5;
  const h5 = R.harmonizacaoAtiva(e, T0);
  for (const id of h5.a2.favoritos) {
    assert.ok(R.HARMONIZACAO_POOLS.a2.includes(id), `Marco 5: ${id} deve vir do pool de a2`);
  }
});

test('6.3: Noite Lotada (3/3) dá +75% F$/s e +10m Turbo 2× ao servir Baleia sem dropar material', () => {
  const e = R.novoEstado(T0);
  e.niveis.bar = 1;
  e.niveis.cardapio = 2; // vagas suficientes
  const h0 = R.harmonizacaoAtiva(e, T0);
  const favsTerreo = h0.terreo.favoritos;
  e.cardapio = [...favsTerreo];
  for (const id of favsTerreo) {
    if (Object.hasOwn(R.CULTURAS, id)) e.estoque[id] = 10;
    else e.despensa[id] = 10;
  }
  const h1 = R.harmonizacaoAtiva(e, T0);
  assert.equal(h1.terreo.noiteLotada, true);
  perto(h1.terreo.bonus, 0.75);
  assert.equal(R.temNoiteLotada(e, T0), true);

  // Servir prato Tier 3+ pra Baleia durante Noite Lotada dá +10 min de Turbo 2× e zero material extra
  e.despensa.cappuccino = 2;
  e.materiais = { tabua: 0, prego: 0, corda: 0 };
  e.clicker.eventoTeste = { id: 99, tipo: 'baleia', nasce: T0, some: T0 + 60e3 };
  const r = R.acoes.clicker(e, 'evento', [99, 'cappuccino'], T0 + 1000);
  assert.equal(r.ok, true);
  assert.equal(r.pratoServido, 'cappuccino');
  assert.equal(r.turboNoite, R.NOITE_LOTADA_TURBO_MIN);
  assert.ok(e.turboAte >= T0 + 1000 + R.NOITE_LOTADA_TURBO_MIN * R.MIN);
  assert.deepEqual(e.materiais, { tabua: 0, prego: 0, corda: 0 }, 'não pode dropar material extra');

  // Acabaram os prêmios inteiros do dia: o turbo também vale 1/10
  e.clicker.eventosDia.resta.baleia = 0;
  e.clicker.eventoTeste = { id: 100, tipo: 'baleia', nasce: T0, some: T0 + 60e3 };
  const antes = e.turboAte;
  const m = R.acoes.clicker(e, 'evento', [100, 'cappuccino'], T0 + 2000);
  assert.equal(m.menor, true);
  assert.equal(m.turboNoite, 1);
  assert.equal(e.turboAte - antes, R.MIN);
});

test('6.3: Contrato do Maitre (6h) cobra 18 min de F$/s (-50% em escassez), ativa Harmonização + Noite Lotada sem ocupar estoque e expira em 6h', () => {
  const { conectar } = montar({ teste: true });
  const a = conectar('MaitreTester');
  a.pedir('ver');
  const e = R.novoEstado(T0);
  e.niveis.bar = 1;
  e.niveis.cardapio = 4;
  e.clicker.andares = 1;
  e.clicker.maq.caca = 20;
  const harm0 = R.harmonizacaoAtiva(e, T0).a1;
  const [casa1, casa2, estrela] = harm0.favoritos;
  // Coloca os 2 pratos Da Casa no bar para testar que o Maitre fecha 3/3 (Noite Lotada)
  const porNoEstoque = id => { if (Object.hasOwn(R.CULTURAS, id)) e.estoque[id] = 10; else e.despensa[id] = 10; };
  porNoEstoque(casa1);
  porNoEstoque(casa2);
  e.cardapio = [casa1, casa2];

  const custoNormal = R.custoImportacaoMaitre(e, T0);
  const custoEscasso = R.custoImportacaoMaitre(e, T0, { escasso: true });
  assert.ok(custoNormal >= R.IMPORTACAO_MAITRE.piso);
  assert.ok(custoEscasso <= Math.ceil(custoNormal * 0.55), 'escassez deve dar ~50% de desconto');
  e.clicker.fat = custoEscasso - 1;
  assert.equal(R.acoes.importarDegustacao(e, 'a1', T0, { escasso: true }).ok, false, 'sem F$ suficiente recusa');

  e.clicker.fat = custoNormal * 2;
  const estAntes = R.quanto(e, estrela);
  const r = R.acoes.importarDegustacao(e, 'a1', T0, { escasso: true });
  assert.equal(r.ok, true);
  assert.equal(r.item, estrela);
  assert.equal(r.escasso, true);
  assert.equal(r.custo, custoEscasso);
  assert.equal(r.dura, 6 * R.HORA);
  // Não despeja itens soltos no Celeiro/Despensa (sem exploit de revenda)
  assert.equal(R.quanto(e, estrela), estAntes);
  // Mas ativa a Harmonização 3/3 e Noite Lotada!
  const harm1 = R.harmonizacaoAtiva(e, T0 + R.HORA).a1;
  assert.equal(harm1.ativos.length, 3);
  assert.equal(harm1.noiteLotada, true);
  assert.equal(harm1.viaMaitre, true);
  // Enquanto contrato estiver ativo, recusa renovar
  assert.equal(R.acoes.importarDegustacao(e, 'a1', T0 + R.HORA).ok, false);
  // Após 6h expira e libera de novo
  const harmExp = R.harmonizacaoAtiva(e, T0 + 6 * R.HORA + 1000).a1;
  assert.equal(harmExp.noiteLotada, false);
  assert.equal(R.acoes.importarDegustacao(e, 'a1', T0 + 6 * R.HORA + 1000).ok, true);
});

test('6.2.2: o desconto do Maitre só vale quando ninguém ativo produz o Prato Estrela', () => {
  const { conectar } = montar({ teste: true });
  const a = conectar('Ana'), b = conectar('Beto');
  a.pedir('ver');
  assert.equal(b.pedir('ver').produtoresHarm.trigo, 0, 'quem nunca jogou não conta');
  assert.ok(!a.pedir('plantar', { i: 0, cultura: 'trigo' }).erro);
  const { produtoresHarm } = b.pedir('ver');
  assert.equal(produtoresHarm.trigo, 1, 'a Ana joga e planta trigo');
  assert.equal(produtoresHarm.vinho_art, 0, 'prato avançado ainda sem produtor');
});

test('upgrades de segurar o clique na alavanca (Mola → Sobrecarga) escalam de 3/s até 11/s em ordem', () => {
  const c = K.novoClicker(T0);
  assert.equal(K.velocidadeSegurar(c), 0);
  assert.equal(K.melhoriaLiberada(c, 'mola1'), false);
  c.stats.cliques = 200;
  assert.equal(K.melhoriaLiberada(c, 'mola1'), true);
  assert.equal(K.melhoriaLiberada(c, 'mola2'), false);
  c.fat = 1e15;
  assert.equal(K.acoesClicker.melhoria(c, 'mola1').ok, true);
  assert.equal(K.velocidadeSegurar(c), 3);
  assert.ok(Number.isFinite(K.valorClique(c, {}, T0)) && K.valorClique(c, {}, T0) > 0, 'mola1 não pode deixar valorClique NaN');
  c.stats.cliques = 20000;
  // mola3 exige mola2 comprada antes
  assert.equal(K.melhoriaLiberada(c, 'mola3'), false);
  assert.equal(K.acoesClicker.melhoria(c, 'mola2').ok, true);
  assert.equal(K.velocidadeSegurar(c), 5);
  assert.equal(K.acoesClicker.melhoria(c, 'mola3').ok, true);
  assert.equal(K.velocidadeSegurar(c), 7);
  assert.equal(K.acoesClicker.melhoria(c, 'mola4').ok, true);
  assert.equal(K.velocidadeSegurar(c), 9);
  assert.equal(K.acoesClicker.melhoria(c, 'mola5').ok, true);
  assert.equal(K.velocidadeSegurar(c), 11);
});
