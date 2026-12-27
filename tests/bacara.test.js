import test from 'node:test';
import assert from 'node:assert/strict';
import { criarMesasBacara, puxarCartas } from '../server/jogos/bacara.js';
import { criarMesasDados } from '../server/jogos/dados.js';
import { criarMesasCavalos, podios, sortearPesos } from '../server/jogos/cavalos.js';
import { criarCassino } from '../server/jogos/cassino.js';
import { BancaStore } from '../server/jogos/banca-store.js';
import { FichasStore, VALORES_FICHA } from '../server/jogos/fichas-store.js';
import * as B from '../public/bacara-regras.js';
import * as R from '../public/cassino-regras.js';

const cartas = texto => texto.split(' ').map(v => v + '♠');

// Relógio de mentira: os timers só rodam quando o teste manda o tempo andar.
function montar(criar, nome, opcoes = {}) {
  let agora = 1e12;
  const timers = new Set(), users = new Map(), sockets = new Map(), apostas = [];
  const relogio = {
    setTimeout(fn, ms) { const t = { fn, quando: agora + ms }; timers.add(t); return t; },
    clearTimeout(t) { timers.delete(t); },
  };
  const passar = ms => {
    agora += ms;
    for (const t of [...timers].sort((a, b) => a.quando - b.quando)) if (t.quando <= agora && timers.delete(t)) t.fn();
  };
  const fichas = new FichasStore(), lucroBanca = new BancaStore();
  const mesas = criar({ channels: new Map([['geral', { users }]]), io: { sockets: { sockets } }, fichas, lucroBanca, relogio, agora: () => agora,
    aoApostar: (...a) => apostas.push(a), ...opcoes });
  function conectar(id, conta = id) {
    const ouvintes = {};
    let estado;
    sockets.set(id, { id, on(n, fn) { ouvintes[n] = fn; }, emit(_, dados) { estado = dados; } });
    users.set(id, {});
    mesas.conectar(sockets.get(id), { channelId: 'geral', name: id, accessId: conta, accountId: conta });
    const jogar = (acao, extra = {}) => {
      let r;
      ouvintes['jogar-' + nome]({ canal: 'geral', rodada: estado?.mesa?.rodada, acao, ...extra }, x => { r = x; if (x.mesa !== undefined) estado = { ...x }; });
      return r;
    };
    jogar('ver');
    return { jogar, get mesa() { return estado.mesa; }, get saldo() { return fichas.resumo(conta).saldo; } };
  }
  return { conectar, passar, apostas, fichas };
}

test('bacará: a terceira carta sai pela tabela do jogo de verdade', () => {
  // [ordem do sapato, cartas do jogador, cartas da banca, quem vence]
  for (const [sapato, j, b, vencedor] of [
    ['9 K K 5 2 2', 2, 2, 'jogador'],   // natural 9: ninguém puxa
    ['2 8 3 K 9 9', 2, 2, 'banca'],     // natural da banca para tudo
    ['K 2 6 3 4 9', 2, 3, 'banca'],     // jogador para com 6; a banca com 5 puxa
    ['K K 7 6 2 2', 2, 2, 'jogador'],   // jogador para com 7; a banca com 6 para
    ['2 K 3 3 8 5', 3, 2, 'empate'],    // banca com 3 não puxa contra um 8
    ['2 K 3 3 9 5', 3, 3, 'banca'],     // …e puxa contra um 9
    ['K K 2 6 6 A', 3, 3, 'jogador'],   // banca com 6 puxa contra 6 ou 7
    ['K K 2 6 5 A', 3, 2, 'jogador'],
    ['K K 2 4 A 9', 3, 2, 'banca'],     // banca com 4 para contra um ás
    ['K K 2 5 3 9', 3, 2, 'empate'],    // banca com 5 para contra um 3
  ]) {
    const m = B.jogarMao(cartas(sapato));
    assert.deepEqual([m.jogador.length, m.banca.length, m.vencedor], [j, b, vencedor], sapato);
  }
  assert.equal(B.pontos(cartas('K 10 A')), 1);
  assert.ok(B.casaValida('parj') && !B.casaValida('constructor') && !B.casaValida(null));
  assert.equal(new Set(puxarCartas()).size <= 6 && puxarCartas().length, 6);
});

test('bacará: toda casa devolve entre 95% e 99,5% em média', () => {
  let s = 20261222;
  const sorte = n => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return Math.floor(s / 2 ** 32 * n); };
  const n = 300000, volta = Object.fromEntries(Object.keys(B.PAGA).map(a => [a, 0]));
  for (let i = 0; i < n; i++) { const m = B.jogarMao(puxarCartas(sorte)); for (const a in volta) volta[a] += B.pagaCasa(a, m) / 10; }
  for (const a in volta) assert.ok(volta[a] / n > .93 && volta[a] / n < .995, a + ' ' + volta[a] / n);
});

test('bacará: a call aposta, as cartas saem e a mesa paga; no empate a aposta volta', () => {
  let sapato = cartas('9 K K 5 2 2');
  const { conectar, passar } = montar(criarMesasBacara, 'bacara', { puxar: () => sapato });
  const ana = conectar('Ana'), bia = conectar('Bia');
  assert.ok(ana.jogar('apostar', { alvo: 'x', valor: 5 }).erro);
  ana.jogar('apostar', { alvo: 'jogador', valor: 100 }); bia.jogar('apostar', { alvo: 'banca', valor: 100 });
  ana.jogar('pronto'); bia.jogar('pronto');
  assert.equal(ana.mesa.fase, 'cartas');
  passar(B.roteiro(ana.mesa.mao).fim);
  assert.equal(ana.mesa.fase, 'resultado');
  assert.deepEqual([ana.saldo, bia.saldo], [1100, 900]);
  assert.deepEqual(ana.mesa.historico[0], { vencedor: 'jogador', pontos: [9, 5] });
  passar(B.PAUSA_RESULTADO);
  sapato = cartas('2 K 3 3 8 5'); // 3 a 3
  ana.jogar('apostar', { alvo: 'jogador', valor: 100 }); ana.jogar('apostar', { alvo: 'empate', valor: 10 });
  ana.jogar('pronto'); passar(B.roteiro(ana.mesa.mao).fim);
  assert.equal(ana.saldo, 1100 - 10 + 100);
  passar(B.PAUSA_RESULTADO);
  sapato = cartas('K 9 2 K 2 2'); // banca paga 0,95 pra 1
  bia.jogar('apostar', { alvo: 'banca', valor: 100 }); bia.jogar('pronto'); passar(B.roteiro(bia.mesa.mao).fim);
  assert.equal(bia.saldo, 995);
});

test('fama das mesas: conta o que corre risco, e a call junta vai junto no aviso', () => {
  const casos = [
    [criarMesasBacara, 'bacara', 'bacara', ['jogador'], ['jogador', 'banca']],
    [criarMesasDados, 'dados', 'mesadados', ['alto'], ['par', 'impar']],
    [criarMesasCavalos, 'cavalos', 'cavalos', ['v1'], ['v1', 'v2', 'v3', 'v4', 'v5', 'v6']],
  ];
  for (const [criar, nome, tipo, simples, coberta] of casos) {
    const { conectar, passar, apostas, fichas } = montar(criar, nome, nome === 'cavalos' ? { aleatorio: () => .5 } : {});
    const ana = conectar('Ana'), bia = conectar('Bia'), aba = conectar('Bia2', 'Bia');
    fichas.pegar('Ana', 'Ana'); fichas.mover('Ana', 1e6);
    for (const alvo of simples) ana.jogar('apostar', { alvo, valor: 1000 });
    for (const alvo of coberta) bia.jogar('apostar', { alvo, valor: 100 });
    aba.jogar('apostar', { alvo: simples[0], valor: 5 });
    passar(30e3);
    const [a, b] = apostas;
    assert.deepEqual([a[0], a[1], a[3]], ['Ana', tipo, { pessoas: 2 }], 'a mesma conta em dois aparelhos é uma pessoa só');
    assert.ok(a[2] >= 900 && a[2] <= 1000, nome + ' simples ' + a[2]);
    // Cobrir os seis cavalos ainda perde quando dá o favorito, então conta mais que par e ímpar.
    assert.ok(b[2] < coberta.length * 100 * (nome === 'cavalos' ? .5 : .15), nome + ' coberta ' + b[2]);
  }
  const lista = podios(sortearPesos());
  assert.equal(lista.length, 120);
  assert.ok(Math.abs(lista.reduce((t, [p]) => t + p, 0) - 1) < 1e-9);
});

function cassinoDe() {
  let relogio = Date.UTC(2027, 0, 12, 15);
  const agora = () => relogio;
  const cassino = criarCassino({ io: {}, fichas: new FichasStore('', agora), diretorio: '', agora });
  const conectar = nome => {
    const ouvintes = {}, avisos = [];
    cassino.conectar({ id: nome, on(ev, fn) { ouvintes[ev] = fn; }, emit(ev, d) { avisos.push([ev, d]); } }, { name: nome, accessId: nome, accountId: nome });
    return { avisos, missao: () => { let r; ouvintes['missao-do-dia'](x => { r = x; }); return r; }, ver: () => { let r; ouvintes.cassino({ acao: 'ver' }, x => { r = x; }); return r.estado; } };
  };
  return { cassino, conectar, agora, passar: ms => { relogio += ms; } };
}

test('mesa cheia: com 3 contas a fama sobe 1,5×', () => {
  const { cassino, conectar } = cassinoDe();
  const a = conectar('Ana'); a.ver();
  cassino.fama('Ana', 'bacara', 1000, { pessoas: 2 });
  assert.equal(a.ver().fama.bacara, 1000);
  cassino.fama('Ana', 'bacara', 1000, { pessoas: 3 });
  assert.equal(a.ver().fama.bacara, 2500);
  cassino.fama('Ana', 'bacara', 5000, { pessoas: 3 });
  assert.deepEqual(a.avisos.find(([ev]) => ev === 'cassino-fama'), ['cassino-fama', { tipo: 'bacara', nivel: 1 }]);
});

test('missão do dia: igual pra todo mundo, conta rodada, paga F$ uma vez e troca no dia seguinte', () => {
  const { cassino, conectar, agora, passar } = cassinoDe();
  const a = conectar('Ana');
  const m = a.missao(), outro = R.MISSOES.find(x => x.tipo !== m.tipo).tipo;
  assert.deepEqual([m.feito, m.pronta], [0, false], 'quem nunca abriu o cassino também vê');
  assert.deepEqual(conectar('Bia').missao(), m);
  const antes = a.ver().clicker.fat;
  cassino.fama('Ana', outro, 1e5);
  cassino.fama('Ana', m.tipo, 5, { mesmaMao: true });
  assert.equal(a.missao().feito, 0);
  for (let i = 0; i < m.meta - 1; i++) cassino.fama('Ana', m.tipo, 5);
  assert.deepEqual([a.missao().feito, a.missao().pronta, a.ver().clicker.fat], [m.meta - 1, false, antes]);
  for (let i = 0; i < 5; i++) cassino.fama('Ana', m.tipo, 5);
  assert.equal(a.missao().pronta, true);
  assert.equal(a.ver().clicker.fat, antes + a.missao().premio);
  assert.ok(a.missao().premio >= R.MISSAO.piso);
  assert.equal(a.avisos.filter(([ev, d]) => ev === 'cassino-missao' && d.pronta).length, 1);
  passar(R.DIA);
  assert.notEqual(a.missao().tipo, m.tipo);
  assert.equal(a.missao().feito, 0);
  assert.equal(R.diaDe(agora()) % R.MISSOES.length, R.MISSOES.indexOf(R.missaoDoDia(R.diaDe(agora()))));
});

test('missão do dia: o prêmio é uma hora do que o cassino fatura, até 10% do que ele já fez', () => {
  const e = R.novoEstado(Date.UTC(2027, 0, 12, 15)), t = Date.UTC(2027, 0, 12, 15), m = R.missaoDoDia(R.diaDe(t));
  e.clicker.maq.domino = 200;
  e.clicker.total = 1e15; // casa velha: o teto não pega
  const hora = R.CK.fpsBase(e.clicker, R.ctxClicker(e)) * 3600, antes = e.clicker.fat;
  let r;
  for (let i = 0; i < m.meta; i++) r = R.registrarMissao(e, m.tipo, t);
  assert.equal(r.premio, Math.floor(hora));
  assert.equal(e.clicker.fat, antes + r.premio);
  // casa nova que acabou de crescer: uma hora valeria mais que tudo que ela já fez
  const fazer = total => { const n = R.novoEstado(t); n.clicker.maq.domino = 200; n.clicker.total = total; let x; for (let i = 0; i < m.meta; i++) x = R.registrarMissao(n, m.tipo, t); return x.premio; };
  assert.equal(fazer(hora / 2), Math.floor(hora / 2 * R.MISSAO.teto));
  assert.equal(fazer(0), R.MISSAO.piso);
});

test('as fichas da tela são as mesmas que o servidor aceita', async () => {
  globalThis.matchMedia ??= () => ({ matches: false }); // mesa-pecas.js é da tela
  const { FICHAS } = await import('../public/mesa-pecas.js');
  assert.deepEqual(FICHAS.map(([v]) => v).sort((a, b) => a - b), VALORES_FICHA);
});
