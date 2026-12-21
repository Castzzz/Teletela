import test from 'node:test';
import assert from 'node:assert/strict';
import { criarMesasXadrez, CHEFAO } from '../server/jogos/xadrez.js';
import { escolherLanceBot } from '../server/jogos/xadrez-bot.js';
import { FichasStore } from '../server/jogos/fichas-store.js';
import * as X from '../public/xadrez-regras.js';

function montar({ botFn } = {}) {
  const fichas = new FichasStore();
  const channels = new Map([['geral', { users: new Map() }]]);
  const eventos = [];
  const io = { to: id => ({ emit: (ev, d) => eventos.push({ id, ev, d }) }) };
  const acertos = [];
  const xadrez = criarMesasXadrez({
    io, channels, fichas,
    aoAcertar: (ch, jogo, a, p) => acertos.push({ ch, jogo, a, p }),
    ...(botFn ? { botFn } : {}),
  });
  function conectar(id, nome, { conta = true, canal = 'geral' } = {}) {
    const ouvintes = new Map();
    const socket = {
      id,
      on(ev, fn) { ouvintes.set(ev, fn); },
      emit(ev, d) { eventos.push({ id, ev, d }); },
    };
    const user = { name: nome, currentChannel: canal, ...(conta ? { accountId: 'acc-' + id, accessId: 'key-' + id } : {}) };
    if (canal) channels.get(canal).users.set(id, user);
    xadrez.conectar(socket, user);
    return {
      pedir: dados => new Promise(r => ouvintes.get('jogar-xadrez')(dados, r)),
      saldo: () => fichas.pegar('key-' + id, nome).saldo,
      sair: () => xadrez.sairDaCall(id, canal),
    };
  }
  return { xadrez, fichas, conectar, acertos, eventos };
}

test('xadrez servidor PvP: sentar com aposta, Mate do Pastor paga pote 2×, empate devolve coins e revanche troca cores', async () => {
  const { conectar, acertos } = montar();
  const ana = conectar('s1', 'Ana');
  const bob = conectar('s2', 'Bob');
  const sAna0 = ana.saldo(), sBob0 = bob.saldo();

  await ana.pedir({ acao: 'configurar', aposta: 250, tempoId: '5+0' });
  const rS1 = await ana.pedir({ acao: 'sentar', cor: 'w' });
  assert.equal(rS1.mesa.fase, 'espera');
  const rS2 = await bob.pedir({ acao: 'sentar', cor: 'b' });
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
  const rev = await ana.pedir({ acao: 'revanche' });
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
