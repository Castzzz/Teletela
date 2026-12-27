import test from 'node:test';
import assert from 'node:assert/strict';
import { criarMesasXadrez, CHEFAO, VOLTA_MS } from '../server/jogos/xadrez.js';
import { escolherLanceBot } from '../server/jogos/xadrez-bot.js';
import { FichasStore } from '../server/jogos/fichas-store.js';
import * as X from '../public/xadrez-regras.js';

function montar({ botFn, bolao = true } = {}) {
  const fichas = new FichasStore();
  const channels = new Map([['geral', { users: new Map() }], ['privado', { users: new Map() }]]);
  let relogio = 1e6;
  const timers = new Set();
  const eventos = [];
  const io = { to: id => ({ emit: (ev, d) => eventos.push({ id, ev, d }) }) };
  const acertos = [];
  const xadrez = criarMesasXadrez({
    io, channels, fichas, agora: () => relogio,
    aoAcertar: (ch, jogo, a, p) => acertos.push({ ch, jogo, a, p }),
    ...(botFn ? { botFn } : {}),
    bolaoAberto: () => bolao,
    // Relógio de mentira: os temporizadores disparam no passar().
    relogio: { setTimeout: (fn, ms) => { const t = { fn, em: relogio + ms }; timers.add(t); return t; }, clearTimeout: t => timers.delete(t) },
  });
  function conectar(id, nome, { conta = true, canal = 'geral', pessoa = id } = {}) {
    const ouvintes = new Map();
    const socket = {
      id,
      on(ev, fn) { ouvintes.set(ev, fn); },
      emit(ev, d) { eventos.push({ id, ev, d }); },
    };
    const user = { name: nome, channelId: canal, ...(conta ? { accountId: 'acc-' + pessoa, accessId: 'key-' + pessoa } : {}) };
    if (canal) channels.get(canal).users.set(id, user);
    xadrez.conectar(socket, user);
    return {
      pedir: dados => new Promise(r => ouvintes.get('jogar-xadrez')(dados, r)),
      saldo: () => fichas.pegar('key-' + pessoa, nome).saldo,
      sair: () => { xadrez.sairDaCall(id, canal); channels.get(canal).users.delete(id); },
    };
  }
  return { xadrez, fichas, conectar, acertos, eventos, passar: ms => { relogio += ms; for (const t of [...timers]) if (t.em <= relogio && timers.delete(t)) t.fn(); } };
}

test('xadrez servidor PvP: sentar com aposta, Mate do Pastor paga pote 2×, empate devolve coins e revanche troca cores', async () => {
  const { conectar, acertos } = montar();
  const ana = conectar('s1', 'Ana');
  const bob = conectar('s2', 'Bob');
  const sAna0 = ana.saldo(), sBob0 = bob.saldo();

  await ana.pedir({ acao: 'configurar', aposta: 250, tempoId: '5+0' });
  const rS1 = await ana.pedir({ acao: 'sentar', cor: 'w', aposta: 250 });
  assert.equal(rS1.mesa.fase, 'espera');
  const rS2 = await bob.pedir({ acao: 'sentar', cor: 'b', aposta: 250 });
  assert.equal(rS2.mesa.fase, 'jogando');
  assert.equal(ana.saldo(), sAna0 - 250);
  assert.equal(bob.saldo(), sBob0 - 250);

  // Mate do Pastor
  const seq = [
    [ana, 'e2', 'e4'], [bob, 'e7', 'e5'],
    [ana, 'f1', 'c4'], [bob, 'b8', 'c6'],
    [ana, 'd1', 'h5'], [bob, 'g8', 'f6'],
    [ana, 'h5', 'f7'],
  ];
  let ult;
  for (const [jog, de, para] of seq) {
    ult = await jog.pedir({ acao: 'mover', de, para });
    assert.ok(!ult.erro, ult.erro);
  }
  assert.equal(ult.mesa.fase, 'fim');
  assert.equal(ult.mesa.resultado.vencedor, 'w');
  assert.equal(ult.mesa.resultado.motivo, 'mate');
  assert.equal(ana.saldo(), sAna0 + 250, 'Ana ganhou +250 líquidos');
  assert.equal(bob.saldo(), sBob0 - 250, 'Bob perdeu 250');
  assert.ok(acertos.some(a => a.jogo === 'xadrez' && a.p === 500));

  // Revanche troca cores e empate por acordo devolve coins pros dois
  const so = await ana.pedir({ acao: 'pronto', aposta: 250 });
  assert.equal(so.mesa.fase, 'fim', 'revanche espera o outro aceitar');
  assert.equal(ana.saldo(), sAna0 + 250);
  await bob.pedir({ acao: 'pronto', aposta: 250 });
  const rev = await ana.pedir({ acao: 'ver' });
  assert.equal(rev.mesa.fase, 'jogando');
  assert.equal(rev.mesa.assentos.b.nome, 'Ana', 'revanche inverteu as cores');
  await ana.pedir({ acao: 'propor-empate' });
  const emp = await bob.pedir({ acao: 'aceitar-empate' });
  assert.equal(emp.mesa.fase, 'fim');
  assert.equal(emp.mesa.resultado.vencedor, null);
  assert.equal(ana.saldo(), sAna0 + 250, 'empate devolveu a aposta da Ana');
  assert.equal(bob.saldo(), sBob0 - 250, 'empate devolveu a aposta do Bob');
});

test('xadrez servidor: Desafio do Chefão (Bot) cobra entrada, responde lances e paga bolão 1× só se vencer', async () => {
  // Bot controlado que joga f7f6 e g7g5 (Mate do Louco em 2 lances pras Brancas!)
  const respostas = ['f7f6', 'g7g5'];
  const { conectar } = montar({ botFn: async () => respostas.shift() || null });
  const ana = conectar('s1', 'Ana', { canal: null }); // funciona FORA da call!
  const saldo0 = ana.saldo();

  const ini = await ana.pedir({ acao: 'iniciar-bot', valendo: true, cor: 'w' });
  assert.ok(!ini.erro);
  assert.equal(ana.saldo(), saldo0 - CHEFAO.entrada);

  await ana.pedir({ acao: 'mover-bot', de: 'e2', para: 'e4' });
  await new Promise(r => setTimeout(r, 20));
  await ana.pedir({ acao: 'mover-bot', de: 'd2', para: 'd4' });
  await new Promise(r => setTimeout(r, 20));
  const mate = await ana.pedir({ acao: 'mover-bot', de: 'd1', para: 'h5' });
  assert.equal(mate.bot.fase, 'fim');
  assert.equal(mate.bot.resultado.vencedor, 'w');
  assert.equal(mate.bot.resultado.premio, CHEFAO.premio);
  assert.equal(ana.saldo(), saldo0 - CHEFAO.entrada + CHEFAO.premio);
  assert.equal(mate.bot.jaVenceu, true);
});

test('xadrez-bot: encontra xeque-mate em 1 lance', async () => {
  const j = X.deFEN('6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1');
  const uci = await escolherLanceBot(j, { movetimeMs: 250 });
  assert.equal(uci, 'e1e8', 'bot deve encontrar Te8# imediatamente');
});

test('xadrez servidor: ninguém entra numa aposta que não aceitou', async () => {
  const { conectar } = montar();
  const ana = conectar('s1', 'Ana'), bob = conectar('s2', 'Bob');
  const saldo = ana.saldo(); bob.saldo();
  await ana.pedir({ acao: 'configurar', aposta: 0, tempoId: 'sem' });
  await ana.pedir({ acao: 'sentar', cor: 'w', aposta: 0 });
  assert.ok((await bob.pedir({ acao: 'configurar', aposta: 1000 })).erro, 'de fora não muda a mesa de quem sentou');
  await ana.pedir({ acao: 'configurar', aposta: 500 });
  assert.ok((await bob.pedir({ acao: 'sentar', cor: 'b', aposta: 0 })).erro, 'sentar com a aposta velha na tela não vale');
  await ana.pedir({ acao: 'configurar', aposta: 0 });
  assert.equal((await bob.pedir({ acao: 'sentar', cor: 'b', aposta: 0 })).mesa.fase, 'jogando');
  await ana.pedir({ acao: 'desistir' });

  // Revanche: mudar a aposta desfaz o "pronto" dos dois.
  await ana.pedir({ acao: 'pronto', aposta: 0 });
  await bob.pedir({ acao: 'configurar', aposta: 1000 });
  const r = await bob.pedir({ acao: 'pronto', aposta: 1000 });
  assert.equal(r.mesa.fase, 'fim');
  assert.equal(r.mesa.assentos.w.pronto, false);
  assert.equal(ana.saldo(), saldo);
  // Aposta maior que o saldo: erro, e ninguém paga.
  await bob.pedir({ acao: 'configurar', aposta: 5000 });
  await bob.pedir({ acao: 'pronto', aposta: 5000 });
  assert.ok((await ana.pedir({ acao: 'pronto', aposta: 5000 })).erro);
  assert.equal(ana.saldo(), saldo);

  // Bob sai e Caio senta: a Ana, que ficou da partida anterior, ainda precisa confirmar.
  await ana.pedir({ acao: 'configurar', aposta: 100 });
  bob.sair();
  const caio = conectar('s3', 'Caio'); caio.saldo();
  const c = await caio.pedir({ acao: 'sentar', cor: 'b', aposta: 100 });
  assert.equal(c.mesa.fase, 'espera');
  assert.equal(ana.saldo(), saldo);
  assert.equal((await ana.pedir({ acao: 'pronto', aposta: 100 })).mesa.fase, 'jogando');
  await ana.pedir({ acao: 'desistir' });
});

test('xadrez servidor: só a mesa da própria call; lance ilegal não gasta relógio em dobro', async () => {
  const { conectar, passar } = montar();
  const fora = conectar('s9', 'Fora', { canal: null });
  assert.ok((await fora.pedir({ acao: 'ver', canal: 'privado' })).erro);
  const ana = conectar('s1', 'Ana'), bob = conectar('s2', 'Bob');
  assert.ok((await ana.pedir({ acao: 'sentar', cor: 'w', aposta: 0, canal: 'privado' })).erro);
  await ana.pedir({ acao: 'configurar', aposta: 0, tempoId: '5+0' });
  await ana.pedir({ acao: 'sentar', cor: 'w', aposta: 0 });
  await bob.pedir({ acao: 'sentar', cor: 'b', aposta: 0 });
  passar(10e3);
  assert.ok((await ana.pedir({ acao: 'mover', de: 'e2', para: 'e5' })).erro);
  const r = await ana.pedir({ acao: 'mover', de: 'e2', para: 'e4' });
  assert.equal(r.mesa.relogios.w, 290e3);
  await ana.pedir({ acao: 'desistir' });
});

test('xadrez servidor: quem ganha por desistência do outro recebe o saldo novo', async () => {
  const { conectar, eventos } = montar();
  const ana = conectar('s1', 'Ana'), bob = conectar('s2', 'Bob');
  const saldo = ana.saldo(); bob.saldo();
  await ana.pedir({ acao: 'sentar', cor: 'w', aposta: 100 });
  await bob.pedir({ acao: 'sentar', cor: 'b', aposta: 100 });
  await bob.pedir({ acao: 'desistir' });
  assert.equal(eventos.filter(e => e.id === 's1' && e.ev === 'mesa-xadrez').at(-1).d.carteira.saldo, saldo + 100);
});

test('xadrez servidor: lance inválido do bot devolve a entrada em vez de pagar o bolão', async () => {
  const { conectar } = montar({ botFn: async () => 'a1a1' });
  const ana = conectar('s1', 'Ana', { canal: null });
  const saldo = ana.saldo();
  await ana.pedir({ acao: 'iniciar-bot', valendo: true, cor: 'w' });
  await ana.pedir({ acao: 'mover-bot', de: 'e2', para: 'e4' });
  await new Promise(r => setTimeout(r, 20));
  assert.equal(ana.saldo(), saldo);
});

test('xadrez-bot: pensar não trava o servidor', async () => {
  let maior = 0, antes = performance.now();
  const t = setInterval(() => { const n = performance.now(); maior = Math.max(maior, n - antes); antes = n; }, 5);
  const uci = await escolherLanceBot(X.novoJogo(), { movetimeMs: 400 });
  clearInterval(t);
  assert.match(uci, /^[a-h][1-8][a-h][1-8]$/);
  assert.ok(maior < 200, `parou ${Math.round(maior)} ms`);
});

async function partida(mundo, aposta = 100, tempoId = '5+0') {
  const ana = mundo.conectar('s1', 'Ana'), bob = mundo.conectar('s2', 'Bob');
  ana.saldo(); bob.saldo();
  await ana.pedir({ acao: 'configurar', aposta, tempoId });
  await ana.pedir({ acao: 'sentar', cor: 'w', aposta });
  await bob.pedir({ acao: 'sentar', cor: 'b', aposta });
  return { ana, bob };
}

test('xadrez servidor: quem cai volta pra mesma cadeira; passou do tempo, perde', async () => {
  const mundo = montar();
  const { ana, bob } = await partida(mundo);
  const antes = ana.saldo();
  bob.sair();
  let r = await ana.pedir({ acao: 'ver' });
  assert.equal(r.mesa.fase, 'jogando');
  assert.equal(r.mesa.assentos.b.volta, VOLTA_MS);
  mundo.passar(VOLTA_MS - 1000);
  const bob2 = mundo.conectar('s2b', 'Bob', { pessoa: 's2' });
  r = await bob2.pedir({ acao: 'ver' });
  assert.equal(r.mesa.eu, 'b');
  assert.equal(r.mesa.assentos.b.volta, null);
  mundo.passar(2000);
  assert.equal((await ana.pedir({ acao: 'ver' })).mesa.fase, 'jogando', 'o prazo antigo foi cancelado');
  bob2.sair();
  mundo.passar(VOLTA_MS);
  r = await ana.pedir({ acao: 'ver' });
  assert.equal(r.mesa.resultado.motivo, 'abandono');
  assert.equal(r.mesa.resultado.nomes.b, 'Bob');
  assert.equal(r.mesa.assentos.b, null, 'a cadeira fica livre');
  assert.equal(ana.saldo(), antes + 200);
});

test('xadrez servidor: conexão nova antes de a antiga cair assume a cadeira; os dois fora empata', async () => {
  const mundo = montar();
  const { ana, bob } = await partida(mundo, 100, 'sem');
  const a0 = ana.saldo(), b0 = bob.saldo();
  const bob2 = mundo.conectar('s2b', 'Bob', { pessoa: 's2' });
  bob.sair();
  assert.equal((await bob2.pedir({ acao: 'ver' })).mesa.eu, 'b');
  ana.sair(); bob2.sair();
  mundo.passar(VOLTA_MS);
  assert.equal(ana.saldo(), a0 + 100);
  assert.equal(bob.saldo(), b0 + 100);
});

test('xadrez servidor: plateia divide o pote, não aposta dos dois lados e fecha depois de 5 lances', async () => {
  const mundo = montar();
  const { ana, bob } = await partida(mundo, 0);
  const caio = mundo.conectar('s3', 'Caio'), duda = mundo.conectar('s4', 'Duda'), edu = mundo.conectar('s5', 'Edu');
  const s0 = caio.saldo(); duda.saldo(); edu.saldo();
  const n = (await caio.pedir({ acao: 'ver' })).mesa.partida;
  const palpite = (q, cor, valor, partida = n) => q.pedir({ acao: 'palpite', cor, valor, partida });
  assert.ok((await palpite(ana, 'b', 100)).erro, 'jogador não aposta');
  assert.ok((await palpite(caio, 'w', 100, n - 1)).erro, 'partida velha');
  assert.ok((await palpite(caio, 'w', -50)).erro);
  await palpite(caio, 'w', 100);
  assert.ok((await palpite(caio, 'b', 100)).erro, 'não troca de lado');
  await palpite(duda, 'w', 50);
  const r = await palpite(edu, 'b', 100);
  assert.equal(r.mesa.palpites.w.total, 150);
  assert.equal(r.mesa.palpites.b.paga, 2.5);
  for (const [q, de, para] of [[ana, 'e2', 'e4'], [bob, 'e7', 'e5'], [ana, 'g1', 'f3'], [bob, 'b8', 'c6'], [ana, 'f1', 'c4'], [bob, 'f8', 'c5'], [ana, 'c2', 'c3'], [bob, 'g8', 'f6'], [ana, 'd2', 'd3'], [bob, 'd7', 'd6']]) {
    assert.ok(!(await q.pedir({ acao: 'mover', de, para })).erro);
  }
  assert.ok((await palpite(caio, 'w', 100)).erro, 'fechou');
  await bob.pedir({ acao: 'desistir' });
  // Pote 250: Caio leva 2/3 (166 + a sobra do arredondamento), Duda 1/3 (83).
  assert.equal(caio.saldo(), s0 - 100 + 167);
  assert.equal(duda.saldo(), s0 - 50 + 83);
  assert.equal(edu.saldo(), s0 - 100);
});

test('xadrez servidor: plateia recebe de volta se desistirem cedo ou se ninguém apostou contra', async () => {
  const mundo = montar();
  const { ana } = await partida(mundo, 0);
  const caio = mundo.conectar('s3', 'Caio'), duda = mundo.conectar('s4', 'Duda');
  const s0 = caio.saldo(); duda.saldo();
  const n = (await caio.pedir({ acao: 'ver' })).mesa.partida;
  await caio.pedir({ acao: 'palpite', cor: 'b', valor: 500, partida: n });
  await duda.pedir({ acao: 'palpite', cor: 'w', valor: 500, partida: n });
  await ana.pedir({ acao: 'desistir' });
  assert.equal(caio.saldo(), s0);
  assert.equal(duda.saldo(), s0);
  assert.equal((await ana.pedir({ acao: 'ver' })).mesa.resultado.palpites.devolvido, true);
});

test('xadrez servidor: sem Stockfish o bolão fica fechado e o treino aberto', async () => {
  const { conectar } = montar({ botFn: async () => null, bolao: false });
  const ana = conectar('s1', 'Ana', { canal: null });
  const saldo = ana.saldo();
  assert.ok((await ana.pedir({ acao: 'iniciar-bot', valendo: true, cor: 'w' })).erro);
  assert.equal(ana.saldo(), saldo);
  assert.ok(!(await ana.pedir({ acao: 'iniciar-bot', valendo: false, cor: 'w' })).erro);
});

test('só quem joga recusa o empate, e apagar o canal devolve a aposta e some com a mesa', async () => {
  const mundo = montar();
  const { ana, bob } = await partida(mundo);
  const plateia = mundo.conectar('s3', 'Caio');
  await ana.pedir({ acao: 'propor-empate' });
  assert.match((await plateia.pedir({ acao: 'recusar-empate' })).erro, /não está jogando/);
  assert.equal((await bob.pedir({ acao: 'recusar-empate' })).erro, undefined);
  const antes = [ana.saldo(), bob.saldo()];
  mundo.xadrez.encerrarCanal('geral');
  assert.deepEqual([ana.saldo() - antes[0], bob.saldo() - antes[1]], [100, 100]);
  assert.equal((await ana.pedir({ acao: 'ver' })).mesa.fase, 'espera');
});
