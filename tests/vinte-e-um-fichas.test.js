import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarMesas21, tempoDoResultado } from '../server/jogos/vinte-e-um.js';
import { FichasStore } from '../server/jogos/fichas-store.js';

function montar(cartas, fichas = new FichasStore(), relogio, aoApostar) {
  const users = new Map(), sockets = new Map();
  const mesas = criarMesas21({ channels: new Map([['geral', { users }]]), io: { sockets: { sockets } }, novoBaralho: () => cartas.slice(), fichas, relogio, aoApostar });
  function conectar(id, accountId = id, accessId = id) {
    const ouvintes = {};
    let estado;
    const socket = { id, on(nome, fn) { ouvintes[nome] = fn; }, emit(_, dados) { estado = dados.mesa; } };
    sockets.set(id, socket);
    users.set(id, {});
    mesas.conectar(socket, { channelId: 'geral', name: id, accessId, accountId });
    return { get mesa() { return estado; }, jogar(acao, opcoes = {}) {
      let resposta;
      ouvintes['jogar-21']({ canal: 'geral', rodada: estado?.rodada, quantidade: estado?.pessoas.find(p => p.id === id)?.cartas.length, acao, ...opcoes }, r => { resposta = r; });
      return resposta;
    }, ranking() { let r; ouvintes['ranking-fichas'](x => { r = x; }); return r.lista; } };
  }
  return conectar;
}
const saldos = m => m.pessoas.map(p => p.saldo);

test('aposta montada com fichas, validada contra o saldo', () => {
  const a = montar(['10♣','K♦','10♠','8♥'])('Ana');
  a.jogar('criar', { modo: 'banca' });
  assert.ok(a.jogar('iniciar').erro, 'sem pilha não vale');
  assert.ok(a.jogar('iniciar', { pilha: [7] }).erro, 'ficha inexistente');
  assert.ok(a.jogar('iniciar', { pilha: Array(11).fill(100) }).erro, 'mais que o saldo');
  a.jogar('iniciar', { pilha: [100, 50, 25, 10, 5] });
  assert.equal(a.mesa.fase, 'jogando');
  assert.equal(a.mesa.pessoas[0].aposta, 190);
  assert.deepEqual(saldos(a.mesa), [810]);
  a.jogar('parar');
  assert.deepEqual(saldos(a.mesa), [1190], 'vitória paga o dobro');
});

test('all-in de bilhões vai contado por ficha e cabe na mensagem', () => {
  const fichas = new FichasStore('', Date.now, () => null, { inicial: 2065585235 });
  const a = montar(['10♣','K♦','10♠','8♥'], fichas)('Ana');
  a.jogar('criar', { modo: 'banca' });
  // O app manda [valor, quantas]: 20.655 fichas de 100k + o resto, em poucas linhas.
  const pilha = [[100000, 20655], [10000, 8], [5000, 1], [100, 2], [25, 1], [10, 1]];
  assert.ok(JSON.stringify(pilha).length < 200);
  assert.ok(a.jogar('iniciar', { pilha: [[100000, 20656]] }).erro, 'mais que o saldo');
  assert.ok(a.jogar('iniciar', { pilha: [[100000, 0]] }).erro, 'quantidade zero');
  assert.ok(a.jogar('iniciar', { pilha: [[100000, 1.5]] }).erro, 'quantidade quebrada');
  assert.ok(a.jogar('iniciar', { pilha: [[7, 1]] }).erro, 'ficha inexistente');
  a.jogar('iniciar', { pilha });
  assert.equal(a.mesa.fase, 'jogando');
  assert.equal(a.mesa.pessoas[0].aposta, 2065585235);
  assert.deepEqual(saldos(a.mesa), [0]);
  a.jogar('parar');
  assert.deepEqual(saldos(a.mesa), [2 * 2065585235]);
});

test('confirmou e gastou os coins em outro jogo antes das cartas: perde a confirmação', () => {
  const fichas = new FichasStore();
  const conectar = montar(['10♣','K♦','10♠','8♥','9♣','9♦'], fichas);
  const ana = conectar('Ana'), bia = conectar('Bia');
  ana.jogar('criar', { modo: 'banca' });
  bia.jogar('entrar');
  ana.jogar('iniciar', { pilha: [[100, 10]] });
  fichas.mover('Ana', -950); // gastou quase tudo na roleta enquanto a Bia montava
  bia.jogar('iniciar', { pilha: [[100, 1]] });
  assert.equal(bia.mesa.fase, 'espera', 'não dá as cartas com aposta sem coins');
  assert.equal(bia.mesa.pessoas.find(p => p.id === 'Ana').confirmou, false);
  assert.ok(ana.jogar('iniciar', { pilha: [[100, 10]] }).erro);
});

test('banca devolve empate, recolhe derrota uma vez e aceita tudo numa mão', () => {
  for (const [mao, saldo] of [[['10♣','8♦'], 1000], [['10♣','6♦'], 0]]) {
    const a = montar([...mao,'10♠','8♥'])('Ana');
    a.jogar('criar', { modo: 'banca' });
    a.jogar('iniciar', { pilha: Array(10).fill(100) });
    a.jogar('parar');
    assert.deepEqual(saldos(a.mesa), [saldo]);
    assert.ok(a.jogar('parar').erro);
    assert.deepEqual(saldos(a.mesa), [saldo]);
  }
});

test('depois do resultado a mesa se limpa e cada um monta a aposta de novo', () => {
  const agendados = [];
  const relogio = { setTimeout: (fn, ms) => { const t = { fn, ms, vivo: true }; agendados.push(t); return t; }, clearTimeout: t => { if (t) t.vivo = false; } };
  const conectar = montar(['10♣','K♦','10♠','8♥','10♣','K♦','10♠','8♥'], new FichasStore(), relogio);
  const a = conectar('Ana');
  a.jogar('criar', { modo: 'banca' });
  a.jogar('iniciar', { pilha: [100] });
  a.jogar('parar');
  assert.equal(a.mesa.fase, 'resultado');
  assert.ok(a.jogar('iniciar', { pilha: [100] }).erro, 'com o resultado na mesa ainda não aposta');
  const limpeza = agendados.at(-1);
  assert.equal(limpeza.ms, 5550, 'banca sem comprar: o placar sai logo e fica 5 s');
  assert.equal(tempoDoResultado({ modo: 'banca', banca: ['2♣', '3♦', '4♠', '5♥'] }), 700 + 650 + 550 + 5000, 'duas compras da banca');
  limpeza.fn();
  assert.equal(a.mesa.fase, 'espera');
  assert.deepEqual(a.mesa.banca, []);
  assert.deepEqual(a.mesa.pessoas.map(p => [p.cartas.length, p.aposta, p.pilha.length, p.resultado]), [[0, 0, 0, '']]);
  assert.deepEqual(saldos(a.mesa), [1100], 'o ganho continua na carteira');
  a.jogar('iniciar', { pilha: [50] });
  assert.equal(a.mesa.fase, 'jogando');
  // Quem sai antes da limpeza leva o relógio junto.
  a.jogar('parar');
  a.jogar('sair');
  assert.equal(agendados.at(-1).vivo, false);
});

test('entre amigos o pote vai pros vencedores na proporção da aposta', () => {
  // Ana e Bia fazem 20, Caio 13: Ana apostou 10, Bia 30, Caio 60. Pote 100 -> 25 e 75.
  const conectar = montar(['3♣','K♥','Q♠','J♦','10♥','K♣']);
  const a = conectar('Ana'), b = conectar('Bia'), c = conectar('Caio');
  a.jogar('criar', { modo: 'amigos' }); b.jogar('entrar'); c.jogar('entrar');
  a.jogar('iniciar', { pilha: [10] }); a.jogar('cancelar');
  b.jogar('iniciar', { pilha: [25, 5] }); c.jogar('iniciar', { pilha: [50, 10] });
  assert.equal(a.mesa.fase, 'espera');
  a.jogar('iniciar', { pilha: [5, 5] });
  assert.equal(a.mesa.pote, 100);
  for (const p of [a, b, c]) p.jogar('parar');
  assert.deepEqual(saldos(a.mesa), [1015, 1045, 940]);
});

test('saldo vale fora da mesa e não tem mais crédito toda segunda', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'fichas-'));
  let agora = Date.UTC(2026, 10, 25, 15); // quarta-feira
  const loja = new FichasStore(pasta, () => agora);
  loja.pegar('Bia', 'Bia'); loja.mover('Bia', 250);
  const a = montar(['10♣','6♦','10♠','8♥'], loja)('Ana');
  a.jogar('criar', { modo: 'banca' });
  a.jogar('iniciar', { pilha: Array(10).fill(100) });
  a.jogar('parar');
  a.jogar('sair');
  assert.ok(a.jogar('criar', { modo: 'banca' }).erro, 'sem fichas não senta');
  agora = Date.UTC(2026, 11, 15, 12); // segundas depois
  const depois = new FichasStore(pasta, () => agora);
  assert.equal(depois.resumo('Ana').saldo, 0, 'quem zerou continua zerado');
  assert.equal(depois.ranking('Ana')[0].saldo, 1250);
  fs.rmSync(pasta, { recursive: true, force: true });
});

test('ranking ordena por fichas e marca quem pediu', () => {
  const conectar = montar(['10♣','K♦','10♠','8♥']);
  const a = conectar('Ana'), b = conectar('Bia');
  a.jogar('criar', { modo: 'banca' });
  a.jogar('iniciar', { pilha: [100] });
  a.jogar('parar');
  b.jogar('ver');
  assert.deepEqual(b.ranking().map(p => [p.nome, p.saldo, p.voce]), [['Ana', 1100, false], ['Bia', 1000, true]]);
});

test('dono recarrega todo mundo e soma ou tira fichas de uma pessoa', () => {
  const loja = new FichasStore();
  loja.pegar('a', 'Ana'); loja.pegar('b', 'Bia');
  loja.mover('a', -1000); loja.mover('b', -300);
  assert.equal(loja.resetar('x'), false);
  assert.equal(loja.resetar('a'), true);
  assert.deepEqual(loja.lista().map(p => [p.nome, p.saldo, p.zerado]), [['Ana', 1000, false], ['Bia', 700, false]]);
  assert.equal(loja.resetarTodas(), 2);
  assert.deepEqual(loja.lista().map(p => p.saldo), [1000, 1000]);
  // Somar ou tirar qualquer quantidade; tirar demais zera, sem ficar negativo.
  assert.equal(loja.ajustar('a', 1234), 2234);
  assert.equal(loja.ajustar('b', -300), 700);
  assert.equal(loja.ajustar('b', -5000), 0);
  assert.equal(loja.ajustar('x', 10), null);
  assert.equal(loja.ajustar('a', 1.5), null);
});

test('visitante acompanha o ranking e joga só por diversão sem abrir carteira', () => {
  const fichas = new FichasStore();
  const conectar = montar([], fichas);
  const visita = conectar('Visita', null);
  assert.equal(visita.jogar('ver').carteira, null);
  assert.deepEqual(visita.ranking(), []);
  assert.match(visita.jogar('criar', { modo: 'banca' }).erro, /conta/);
  assert.ok(!visita.jogar('criar', { modo: 'banca', fichas: false }).erro);
  visita.jogar('sair');
  conectar('Ana').jogar('criar', { modo: 'banca' });
  assert.match(visita.jogar('entrar', { fichas: false }).erro, /conta/);
  assert.deepEqual(visita.ranking().map(p => p.nome), ['Ana']);
});

test('a mesma conta retoma saldo e posição em outro aparelho, mesmo com outro apelido', () => {
  const contas = new Set(['membro']);
  const fichas = new FichasStore('', Date.now, () => contas);
  fichas.pegar('visita-antiga', 'Ana');
  const conectar = montar([], fichas);
  const primeiro = conectar('Ana', 'conta', 'membro');
  assert.equal(primeiro.jogar('ver').carteira.saldo, 1000);
  fichas.mover('membro', -180);
  const segundo = conectar('Outro apelido', 'conta', 'membro');
  assert.equal(segundo.jogar('ver').carteira.saldo, 820);
  assert.deepEqual(segundo.ranking().map(p => [p.nome, p.saldo, p.voce]), [['Outro apelido', 820, true]]);
});

test('21 de cara paga 3:2 e ganha de outro 21; o da banca leva o 21 comum', () => {
  // O fim do baralho sai primeiro: banca, depois você, depois as compras
  for (const [baralho, aposta, acoes, saldo] of [
    [['A♠','K♦','10♠','8♥'], [100], [], 1150],
    [['A♠','K♦','10♠','8♥'], [25], [], 1040],
    [['5♣','A♠','K♦','10♠','6♥'], [100], [], 1150],
    [['A♣','10♣','K♦','A♠','K♥'], [100], ['pedir'], 900],
    [['A♠','K♦','A♥','Q♥'], [100], [], 1000]
  ]) {
    const a = montar(baralho)('Ana');
    a.jogar('criar', { modo: 'banca' });
    a.jogar('iniciar', { pilha: aposta });
    for (const acao of acoes) a.jogar(acao);
    assert.equal(a.mesa.fase, 'resultado');
    assert.deepEqual(saldos(a.mesa), [saldo], baralho.join(' '));
    assert.deepEqual(a.mesa.lucroBanca, { hoje: 1000 - saldo, total: 1000 - saldo });
  }
});

test('dobrar: aposta em dobro, uma carta só, e só nas duas primeiras', () => {
  const a = montar(['10♣','6♣','5♦','10♠','8♥'])('Ana');
  a.jogar('criar', { modo: 'banca' });
  a.jogar('iniciar', { pilha: [100] });
  assert.ok(!a.jogar('dobrar').erro);
  assert.equal(a.mesa.fase, 'resultado');
  const eu = a.mesa.pessoas[0];
  assert.equal(eu.cartas.length, 3);
  assert.equal(eu.aposta, 200);
  assert.ok(eu.dobrou);
  assert.deepEqual(saldos(a.mesa), [1200]);

  const b = montar(['2♣','3♣','6♣','5♦','10♠','8♥'])('Bia');
  b.jogar('criar', { modo: 'banca' });
  b.jogar('iniciar', { pilha: [100] });
  b.jogar('pedir');
  assert.ok(b.jogar('dobrar').erro, 'depois de pedir não dobra');

  const c = montar(['10♣','6♣','5♦','10♠','8♥'])('Caio');
  c.jogar('criar', { modo: 'banca' });
  c.jogar('iniciar', { pilha: Array(6).fill(100) });
  assert.match(c.jogar('dobrar').erro, /coins/);
  assert.deepEqual(saldos(c.mesa), [400]);
});

test('entre amigos não tem dobrar', () => {
  const conectar = montar(['6♣','5♦','10♠','8♥']);
  const a = conectar('Ana'), b = conectar('Bia');
  a.jogar('criar', { modo: 'amigos' });
  b.jogar('entrar');
  a.jogar('iniciar', { pilha: [100] });
  b.jogar('iniciar', { pilha: [100] });
  assert.equal(a.mesa.fase, 'jogando');
  assert.ok(a.jogar('dobrar').erro);
});

test('fama do 21: só a aposta contra a banca conta', () => {
  const avisos = [];
  const a = montar(['10♣','K♦','10♠','8♥'], new FichasStore(), undefined, (...x) => avisos.push(x))('Ana');
  a.jogar('criar', { modo: 'banca' });
  a.jogar('iniciar', { pilha: [100, 25] });
  assert.deepEqual(avisos, [['Ana', 'vinte', 125, { pessoas: 1 }]]);
  const conectar = montar(['10♣','K♦','10♠','8♥','2♣','3♦'], new FichasStore(), undefined, (...x) => avisos.push(x));
  const b = conectar('Bia'), c = conectar('Caio');
  b.jogar('criar', { modo: 'amigos' }); c.jogar('entrar');
  b.jogar('iniciar', { pilha: [50] }); c.jogar('iniciar', { pilha: [50] });
  assert.equal(avisos.length, 1, 'entre amigos não conta');
});

test('várias mesas na mesma call: quem fica parado numa não trava a outra', () => {
  const conectar = montar(['10♣','K♦','10♠','8♥','9♣','7♦','2♠','3♥']);
  const ana = conectar('Ana'), bia = conectar('Bia'), caio = conectar('Caio');
  ana.jogar('criar', { modo: 'banca' });
  bia.jogar('entrar');
  assert.equal(bia.mesa.numero, 1);
  bia.jogar('iniciar', { pilha: [5] }); // Ana fica parada sem apostar
  // Caio vê a mesa 1 e abre a 2 pela tela de mesa nova.
  assert.equal(caio.jogar('ver').numero, 1);
  assert.equal(caio.jogar('ver', { mesa: 0 }).mesa, null);
  caio.jogar('criar', { modo: 'banca', mesa: 0 });
  assert.equal(caio.mesa.numero, 2);
  assert.deepEqual(caio.jogar('ver').mesas.map(m => [m.numero, m.pessoas, m.voce]), [[1, 2, false], [2, 1, true]]);
  // Bia não senta em duas: sai da 1 e entra na 2.
  assert.match(bia.jogar('entrar', { mesa: 2 }).erro, /mesa 1/);
  bia.jogar('sair', { mesa: 1 });
  bia.jogar('entrar', { mesa: 2, rodada: caio.mesa.rodada });
  assert.equal(bia.mesa.pessoas.length, 2);
  bia.jogar('iniciar', { pilha: [5] });
  caio.jogar('iniciar', { pilha: [5] });
  assert.equal(caio.mesa.fase, 'jogando', 'a mesa 2 joga sem esperar a Ana');
  assert.equal(ana.jogar('ver').mesa.fase, 'espera');
  // Quinta mesa não abre.
  const outros = ['Davi', 'Eva', 'Fabi'].map(n => conectar(n));
  outros[0].jogar('criar', { modo: 'banca', mesa: 0 });
  outros[1].jogar('criar', { modo: 'amigos', mesa: 0 });
  assert.match(outros[2].jogar('criar', { modo: 'banca', mesa: 0 }).erro, /4 mesas/);
  // A mesa vazia some e o número volta a ficar livre.
  ana.jogar('sair', { mesa: 1 });
  assert.deepEqual(outros[2].jogar('ver', { mesa: 0 }).mesas.map(m => m.numero), [2, 3, 4]);
  outros[2].jogar('criar', { modo: 'banca', mesa: 0 });
  assert.equal(outros[2].mesa.numero, 1);
});

test('dividir par contra a banca: duas mãos, dobrar depois de dividir', () => {
  // Do fim pro começo: banca 10♠ 7♥ (17), Ana 8♣ 8♦; depois saem 3♠ (2ª mão), K♣ (1ª) e 10♥ (dobrar).
  const a = montar(['10♥', 'K♣', '3♠', '8♣', '8♦', '10♠', '7♥'])('Ana');
  a.jogar('criar', { modo: 'banca' });
  a.jogar('iniciar', { pilha: [100] });
  assert.ok(montar(['2♣', '3♦', '8♣', '9♦', '10♠', '7♥'])('Bia').jogar('dividir', { quantidade: 2 }).erro);
  a.jogar('dividir', { quantidade: 2 });
  const eu = () => a.mesa.pessoas[0];
  assert.deepEqual(eu().cartas, ['8♣', 'K♣']);
  assert.deepEqual(eu().segunda.cartas, ['8♦', '3♠']);
  assert.equal(eu().saldo, 800, 'a segunda mão paga a mesma aposta');
  assert.ok(a.jogar('dividir', { quantidade: 2 }).erro, 'uma divisão só');
  a.jogar('parar', { quantidade: 2 });
  assert.equal(eu().naSegunda, true);
  a.jogar('dobrar', { quantidade: 2 });
  assert.equal(a.mesa.fase, 'resultado');
  assert.equal(eu().segunda.pontos, 21);
  assert.equal(eu().resultado, 'Ganhou');
  assert.equal(eu().aposta, 300);
  assert.equal(eu().ganho, 600, '18 contra 17 paga 200; a 2ª dobrada com 21 paga 400');
  assert.equal(eu().saldo, 1300);
  assert.deepEqual(a.mesa.lucroBanca, { hoje: -300, total: -300 });
});

test('par de ases dividido: uma carta cada e 21 paga 1:1', () => {
  const a = montar(['K♦', 'Q♣', 'A♣', 'A♦', '10♠', '7♥'])('Ana');
  a.jogar('criar', { modo: 'banca' });
  a.jogar('iniciar', { pilha: [100] });
  a.jogar('dividir', { quantidade: 2 });
  assert.equal(a.mesa.fase, 'resultado', 'as duas mãos param sozinhas');
  const eu = a.mesa.pessoas[0];
  assert.deepEqual([eu.pontos, eu.segunda.pontos], [21, 21]);
  assert.equal(eu.ganho, 400, 'não é 21 de cara: 200 por mão');
  assert.equal(eu.saldo, 1200);
});

test('a banca recolhe a aposta abandonada uma vez e ignora o pote entre amigos', () => {
  const conectar = montar(['K♣','Q♦','10♣','9♦','10♠','8♥']);
  const ana = conectar('Ana'), bia = conectar('Bia');
  ana.jogar('criar', { modo: 'banca' });
  ana.jogar('iniciar', { pilha: [50] });
  ana.jogar('sair');
  ana.jogar('criar', { modo: 'amigos' });
  bia.jogar('entrar');
  ana.jogar('iniciar', { pilha: [100] });
  bia.jogar('iniciar', { pilha: [100] });
  ana.jogar('pedir');
  bia.jogar('pedir');
  assert.equal(ana.mesa.fase, 'resultado');
  assert.equal(ana.mesa.lucroBanca, null);
  ana.jogar('sair');
  ana.jogar('criar', { modo: 'banca', mesa: 0 });
  assert.deepEqual(ana.mesa.lucroBanca, { hoje: 50, total: 50 });
});

test('entre amigos, todo mundo estourou: cada um recebe a própria aposta de volta', () => {
  const conectar = montar(['10♣', '9♦', '10♠', '8♥', 'K♣', 'Q♦', 'J♠', 'K♥']);
  const a = conectar('Ana'), b = conectar('Bia');
  a.jogar('criar', { modo: 'amigos' });
  b.jogar('entrar');
  a.jogar('iniciar', { pilha: [100] });
  b.jogar('iniciar', { pilha: [50, 10] });
  for (const p of [a, b, a, b]) if (p.mesa.fase === 'jogando') p.jogar('pedir');
  assert.equal(a.mesa.fase, 'resultado');
  assert.deepEqual(a.mesa.pessoas.map(p => p.resultado), ['Estourou', 'Estourou']);
  assert.deepEqual(saldos(a.mesa), [1000, 1000]);
});
