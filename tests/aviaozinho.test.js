import test from 'node:test';
import assert from 'node:assert/strict';
import { criarAviaozinho, multEm, tempoAte, pontoDoSorteio, autoValido, pagar, TEMPO_APOSTAS, PAUSA_RESULTADO, MARGEM, TETO } from '../server/jogos/aviaozinho.js';
import { FichasStore } from '../server/jogos/fichas-store.js';

// Sorteio que dá exatamente o ponto pedido: P(ponto ≥ x) = 0,97/x, então u = 1 - 0,97/x.
const uPara = ponto => 1 - MARGEM / (ponto + .001);

// Relógio de mentira: os timers só rodam quando o teste manda o tempo andar.
function montar(ponto = 2) {
  let agora = 1e12;
  const timers = new Set();
  const relogio = {
    setTimeout(fn, ms) { const t = { fn, quando: agora + ms }; timers.add(t); return t; },
    clearTimeout(t) { timers.delete(t); },
  };
  const passar = ms => {
    const fim = agora + ms;
    for (;;) {
      const t = [...timers].sort((a, b) => a.quando - b.quando)[0];
      if (!t || t.quando > fim) break;
      agora = Math.max(agora, t.quando);
      timers.delete(t);
      t.fn();
    }
    agora = fim;
  };
  const users = new Map(), sockets = new Map();
  const fichas = new FichasStore();
  const sorteio = { ponto };
  const jogo = criarAviaozinho({ channels: new Map([['geral', { users }]]), io: { sockets: { sockets } }, fichas, relogio, agora: () => agora, sortear: () => uPara(sorteio.ponto) });
  function conectar(id, accountId = id, accessId = id) {
    const ouvintes = {};
    let estado;
    const socket = { id, on(nome, fn) { ouvintes[nome] = fn; }, emit(_, dados) { estado = dados; } };
    sockets.set(id, socket);
    users.set(id, {});
    jogo.conectar(socket, { channelId: 'geral', name: id, accessId, accountId });
    const jogar = (acao, opcoes = {}) => {
      let r;
      ouvintes['jogar-aviaozinho']({ canal: 'geral', rodada: estado?.mesa?.rodada, acao, ...opcoes }, x => { r = x; if (x.mesa !== undefined) estado = { ...x }; });
      return r;
    };
    return { jogar, get mesa() { return estado?.mesa; }, get saldo() { return fichas.resumo(accessId).saldo; }, get eu() { return estado?.mesa?.apostas.find(a => a.id === id); } };
  }
  // Anda o relógio sem rodar os timers (servidor ocupado, timer atrasado).
  const pular = ms => { agora += ms; };
  return { conectar, passar, pular, sorteio, jogo, users, timers, fichas };
}

test('curva e sorteio', () => {
  assert.equal(multEm(0), 1);
  assert.equal(multEm(tempoAte(2)), 2);
  assert.equal(multEm(tempoAte(2.5) - 20), 2.49);
  assert.equal(pontoDoSorteio(0), 1, 'cai na decolagem');
  assert.equal(pontoDoSorteio(.5), 1.94);
  assert.equal(pontoDoSorteio(1 - 1e-9), TETO);
  for (const x of [1.5, 2, 10, 100]) assert.equal(pontoDoSorteio(uPara(x)), x);
  // A casa fica com ~3% em qualquer alvo: chance de passar de x vezes x.
  for (const x of [1.01, 1.5, 2, 5, 20]) {
    let passou = 0;
    const n = 200000;
    for (let i = 0; i < n; i++) if (pontoDoSorteio((i + .5) / n) >= x) passou++;
    assert.ok(Math.abs(passou / n * x - MARGEM) < .01, `retorno em ${x}×: ${passou / n * x}`);
  }
  assert.ok(autoValido(null) && autoValido(2) && autoValido(1.01) && autoValido(TETO));
  assert.ok(!autoValido(1) && !autoValido(2.005) && !autoValido('2') && !autoValido(NaN) && !autoValido(TETO + 1));
});

test('aposta, decola no fim do tempo, saca e quem fica perde', () => {
  const { conectar, passar } = montar(3);
  const ana = conectar('Ana'), bia = conectar('Bia');
  assert.ok(ana.jogar('apostar', { valor: 4 }).erro, 'abaixo do mínimo');
  assert.ok(ana.jogar('apostar', { valor: 10.5 }).erro, 'quebrado');
  assert.ok(ana.jogar('apostar', { valor: 100, auto: 1 }).erro, 'auto abaixo de 1,01');
  ana.jogar('apostar', { valor: 100 });
  assert.equal(ana.mesa.fase, 'apostando');
  assert.equal(ana.saldo, 900, 'a aposta sai da carteira na hora');
  bia.jogar('apostar', { valor: 50 });
  passar(TEMPO_APOSTAS);
  assert.equal(ana.mesa.fase, 'voando');
  assert.equal(ana.mesa.ponto, null, 'o ponto é segredo durante o voo');
  assert.ok(bia.jogar('apostar', { valor: 10 }).erro, 'já decolou');
  passar(tempoAte(2.5));
  const r = ana.jogar('sacar');
  assert.ok(!r.erro);
  assert.equal(ana.eu.saiu, 2.5);
  assert.equal(ana.saldo, 1150);
  assert.ok(ana.jogar('sacar').erro, 'não saca duas vezes');
  passar(tempoAte(3) - tempoAte(2.5));
  assert.equal(ana.mesa.fase, 'caiu');
  assert.equal(ana.mesa.ponto, 3);
  assert.equal(bia.saldo, 950, 'ficou e perdeu');
  assert.deepEqual(ana.mesa.historico, [3]);
  passar(PAUSA_RESULTADO);
  assert.equal(ana.mesa.fase, 'espera');
  assert.equal(ana.mesa.apostas.length, 0);
});

test('saque automático sai no valor marcado e só se o avião chegar lá', () => {
  const { conectar, passar } = montar(2);
  const ana = conectar('Ana'), bia = conectar('Bia'), cid = conectar('Cid');
  ana.jogar('apostar', { valor: 100, auto: 1.5 });
  bia.jogar('apostar', { valor: 100, auto: 2 });
  cid.jogar('apostar', { valor: 100, auto: 2.01 });
  assert.equal(bia.mesa.apostas.find(a => a.id === 'Ana').auto, null, 'o saque automático dos outros não aparece');
  for (const p of [ana, bia, cid]) p.jogar('pronto');
  assert.equal(ana.mesa.fase, 'voando', 'todos prontos decolam antes');
  passar(tempoAte(1.5));
  assert.equal(ana.eu.saiu, 1.5);
  assert.equal(ana.saldo, 1050);
  passar(tempoAte(2.01) - tempoAte(1.5));
  assert.equal(ana.mesa.fase, 'caiu');
  assert.equal(bia.saldo, 1100, 'saque em 2× com o avião sumindo em 2×');
  assert.equal(cid.saldo, 900);
});

test('cai na decolagem em 1,00×', () => {
  const { conectar, passar } = montar(1);
  const ana = conectar('Ana');
  ana.jogar('apostar', { valor: 100, auto: 1.01 });
  ana.jogar('pronto');
  passar(0);
  assert.equal(ana.mesa.fase, 'caiu');
  assert.equal(ana.mesa.ponto, 1);
  assert.equal(ana.saldo, 900);
});

test('trocar, cancelar e sair devolvem certo', () => {
  const { conectar, passar, jogo, users } = montar(5);
  const ana = conectar('Ana'), bia = conectar('Bia');
  ana.jogar('apostar', { valor: 100 });
  ana.jogar('apostar', { valor: 300, auto: 4 });
  assert.equal(ana.saldo, 700, 'a aposta nova troca a antiga');
  assert.ok(ana.jogar('apostar', { valor: 1301 }).erro, 'conta a aposta antiga no saldo');
  ana.jogar('apostar', { valor: 1000 });
  assert.equal(ana.saldo, 0);
  ana.jogar('apostar', { valor: 300, auto: 4 });
  bia.jogar('apostar', { valor: 50 });
  bia.jogar('cancelar');
  assert.equal(bia.saldo, 1000);
  bia.jogar('apostar', { valor: 50 });
  // Ordem real do server.js: sair() roda antes de channel.users.delete().
  jogo.sair('geral', 'Bia');
  users.delete('Bia');
  assert.equal(bia.saldo, 1000, 'saiu antes de decolar: volta');
  ana.jogar('pronto');
  assert.equal(ana.mesa.fase, 'voando', 'quem ficou estava pronto');
  passar(tempoAte(1.8));
  jogo.sair('geral', 'Ana');
  assert.equal(ana.saldo, 700 + 540, 'saiu com o avião no ar: saca na hora');
  const visitante = conectar('Visita', null);
  assert.ok(visitante.jogar('apostar', { valor: 10 }).erro, 'sem conta só assiste');
});

test('saque que chega depois da queda não vale, mesmo com o timer atrasado', () => {
  const { conectar, pular } = montar(1.5);
  const ana = conectar('Ana'), bia = conectar('Bia');
  ana.jogar('apostar', { valor: 100 });
  bia.jogar('apostar', { valor: 100, auto: 1.4 });
  ana.jogar('pronto');
  bia.jogar('pronto');
  pular(tempoAte(1.6));
  const r = ana.jogar('sacar');
  assert.ok(r.erro);
  assert.equal(r.mesa.fase, 'caiu');
  assert.equal(ana.saldo, 900);
  assert.equal(bia.saldo, 1040, 'o saque automático atrasado sai no valor marcado');
});

test('pagamento inteiro sem erro de ponto flutuante (100 × 1,14)', () => {
  assert.equal(pagar(100, 1.13), 113);
  assert.equal(pagar(100, 1.14), 114);
  assert.equal(pagar(100, 1.15), 115);
  assert.equal(pagar(100, 2.3), 230);
  assert.equal(pagar(1e12, 1000), 1e15);
  const { conectar, passar } = montar(2);
  const ana = conectar('Ana');
  ana.jogar('apostar', { valor: 100, auto: 1.14 });
  ana.jogar('pronto');
  passar(tempoAte(1.14));
  assert.equal(ana.eu.saiu, 1.14);
  assert.equal(ana.eu.ganho, 114);
  assert.equal(ana.saldo, 1014);
});

test('mesa vazia e timers são removidos na ordem real do server.js', () => {
  const { conectar, passar, jogo, users, timers } = montar(5);
  // Saiu durante embarque (sair antes de users.delete).
  const ana = conectar('Ana');
  ana.jogar('apostar', { valor: 100 });
  assert.equal(timers.size, 1);
  jogo.sair('geral', 'Ana');
  users.delete('Ana');
  assert.equal(ana.saldo, 1000, 'aposta devolvida');
  assert.equal(timers.size, 0, 'timer de embarque cancelado');
  const bia = conectar('Bia');
  assert.equal(bia.jogar('ver').mesa, null, 'mesa vazia removida após sair no embarque');

  // Saiu durante o voo.
  bia.jogar('apostar', { valor: 100 });
  bia.jogar('pronto');
  passar(Math.ceil(tempoAte(2))); // o relógio anda em ms inteiros
  jogo.sair('geral', 'Bia');
  users.delete('Bia');
  assert.equal(bia.saldo, 1100, 'sacou ao sair do voo');
  assert.equal(timers.size, 0, 'timer de voo cancelado quando o canal esvazia');
  const cid = conectar('Cid');
  assert.equal(cid.jogar('ver').mesa, null, 'mesa vazia removida após sair no voo');

  // Saiu já em espera.
  cid.jogar('apostar', { valor: 50 });
  cid.jogar('cancelar');
  assert.equal(cid.jogar('ver').mesa.fase, 'espera');
  jogo.sair('geral', 'Cid');
  users.delete('Cid');
  const dan = conectar('Dan');
  assert.equal(dan.jogar('ver').mesa, null, 'mesa em espera removida ao sair o último');
});

test('saque automático com fração extra é normalizado pra centésimos', () => {
  const { conectar, passar } = montar(5);
  const ana = conectar('Ana');
  const antes = ana.saldo;
  const r = ana.jogar('apostar', { valor: 500, auto: 2.0000000099 });
  assert.ok(!r.erro, r.erro);
  assert.equal(ana.eu.auto, 2);
  ana.jogar('pronto');
  passar(Math.ceil(tempoAte(2.05)));
  assert.equal(ana.eu.saiu, 2);
  assert.equal(ana.eu.ganho, 1000);
  assert.equal(ana.saldo, antes + 500);
});

test('duas sessões da mesma conta não apostam duas vezes na mesma rodada', () => {
  const { conectar } = montar(3);
  const aba1 = conectar('Ana-1', 'conta-ana', 'conta-ana');
  const aba2 = conectar('Ana-2', 'conta-ana', 'conta-ana');
  assert.ok(!aba1.jogar('apostar', { valor: 100, auto: 2 }).erro);
  assert.ok(aba2.jogar('apostar', { valor: 50, auto: 3 }).erro, 'segunda janela da mesma conta bloqueada');
  assert.equal(aba1.mesa.apostas.length, 1);
  assert.ok(!aba1.jogar('apostar', { valor: 100, auto: 3 }).erro, 'a própria janela ainda troca a aposta');
  assert.equal(aba1.saldo, 900);
});

test('primeira aposta simultânea sem rodada e limite de frequência', () => {
  const { conectar, passar } = montar(3);
  const ana = conectar('Ana'), bia = conectar('Bia');
  assert.ok(!ana.jogar('apostar', { valor: 50 }).erro);
  assert.ok(!bia.jogar('apostar', { valor: 50, rodada: undefined }).erro, 'segunda aposta simultânea aceita');
  for (let i = 0; i < 14; i++) assert.ok(!ana.jogar('ver').erro);
  assert.ok(ana.jogar('ver').erro, 'excesso de pedidos no mesmo segundo é bloqueado');
  passar(1000);
  assert.ok(!ana.jogar('ver').erro, 'após 1 s volta a aceitar');
});
