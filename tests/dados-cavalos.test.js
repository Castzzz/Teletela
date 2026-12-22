import test from 'node:test';
import assert from 'node:assert/strict';
import { criarMesasDados } from '../server/jogos/dados.js';
import { criarMesasCavalos, chances, cotacoes, sortearPesos, sortearChegada } from '../server/jogos/cavalos.js';
import * as D from '../public/dados-regras.js';
import * as C from '../public/corrida.js';
import { BancaStore } from '../server/jogos/banca-store.js';
import { FichasStore } from '../server/jogos/fichas-store.js';

// Relógio de mentira: os timers só rodam quando o teste manda o tempo andar.
function montar(criar, nome, opcoes = {}) {
  let agora = 1e12;
  const timers = new Set();
  const relogio = {
    setTimeout(fn, ms) { const t = { fn, quando: agora + ms }; timers.add(t); return t; },
    clearTimeout(t) { timers.delete(t); },
  };
  const passar = ms => {
    agora += ms;
    for (const t of [...timers].sort((a, b) => a.quando - b.quando)) if (t.quando <= agora && timers.delete(t)) t.fn();
  };
  const users = new Map(), sockets = new Map(), acertos = [];
  const fichas = new FichasStore(), lucroBanca = new BancaStore();
  const mesas = criar({ channels: new Map([['geral', { users }]]), io: { sockets: { sockets } }, fichas, lucroBanca, relogio, agora: () => agora,
    aoAcertar: (...a) => acertos.push(a), ...opcoes });
  function conectar(id, accountId = id) {
    const ouvintes = {};
    let estado;
    sockets.set(id, { id, on(n, fn) { ouvintes[n] = fn; }, emit(_, dados) { estado = dados; } });
    users.set(id, {});
    mesas.conectar(sockets.get(id), { channelId: 'geral', name: id, accessId: id, accountId });
    const jogar = (acao, extra = {}) => {
      let r;
      ouvintes['jogar-' + nome]({ canal: 'geral', rodada: estado?.mesa?.rodada, acao, ...extra }, x => { r = x; if (x.mesa !== undefined) estado = { ...x }; });
      return r;
    };
    jogar('ver');
    return { jogar, sair() { mesas.sair('geral', id); users.delete(id); }, get mesa() { return estado.mesa; }, get saldo() { return fichas.resumo(id).saldo; } };
  }
  return { conectar, passar, mesas, users, acertos, lucroBanca };
}

test('dados: toda casa devolve entre 94% e 98% em média', () => {
  for (const [alvo, paga] of Object.entries(D.PAGA)) {
    let ganha = 0;
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (D.casaGanha(alvo, [a, b])) ganha++;
    const volta = ganha / 36 * paga / 10;
    assert.ok(volta >= .94 && volta <= .98, alvo + ' ' + volta);
  }
  assert.ok(D.casaValida('s12') && !D.casaValida('s7') && !D.casaValida('__proto__') && !D.casaValida('constructor'));
  assert.equal(D.casaGanha('sete', [3, 4]), true);
  assert.equal(D.casaGanha('baixo', [3, 4]), false);
});

test('dados: aposta, quem está com os dados joga e a mesa paga', () => {
  let cai = [4, 4];
  const { conectar, passar, acertos, lucroBanca } = montar(criarMesasDados, 'dados', { sortear: () => cai });
  const ana = conectar('Ana'), bia = conectar('Bia'), leo = conectar('Leo', null);
  assert.ok(leo.jogar('apostar', { alvo: 'alto', valor: 5 }).erro, 'sem conta só assiste');
  assert.ok(ana.jogar('apostar', { alvo: 's7', valor: 5 }).erro);
  for (let i = 0; i < 10; i++) ana.jogar('apostar', { alvo: 'alto', valor: 5 });
  bia.jogar('apostar', { alvo: 'dupla', valor: 100 });
  assert.equal(ana.saldo, 950, 'a ficha sai da carteira na hora');
  ana.jogar('pronto'); bia.jogar('pronto');
  assert.equal(ana.mesa.fase, 'mao', 'todo mundo pronto fecha antes da hora');
  assert.equal(ana.mesa.dados, null, 'ninguém sabe o número antes de jogar');
  assert.equal(ana.mesa.lancador, 'Ana');
  assert.ok(bia.jogar('jogar').erro, 'só joga quem está com os dados');
  ana.jogar('jogar');
  assert.equal(bia.mesa.fase, 'rolando');
  assert.deepEqual(bia.mesa.dados, [4, 4]);
  assert.ok(ana.jogar('jogar').erro, 'não joga duas vezes');
  passar(D.TEMPO_ROLANDO);
  assert.equal(ana.saldo, 950 + 115, 'as fichas da casa somam antes de arredondar');
  assert.equal(bia.saldo, 900 + 580);
  assert.deepEqual(acertos, [['Ana', 'dados', 50, 115], ['Bia', 'dados', 100, 580]]);
  assert.equal(lucroBanca.resumo('dados').total, 150 - 695);
  passar(D.PAUSA_RESULTADO);
  assert.equal(ana.mesa.fase, 'espera');
  assert.equal(ana.mesa.sequencia, 1);

  // Sem 7 os dados continuam com a mesma pessoa; com 7, passam.
  cai = [3, 4];
  bia.jogar('apostar', { alvo: 'sete', valor: 10 }); ana.jogar('apostar', { alvo: 'par', valor: 10 });
  passar(D.TEMPO_APOSTAS);
  assert.equal(ana.mesa.lancador, 'Ana');
  passar(D.TEMPO_MAO);
  assert.equal(ana.mesa.fase, 'rolando', 'demorou: os dados rolam sozinhos');
  passar(D.TEMPO_ROLANDO); passar(D.PAUSA_RESULTADO);
  ana.jogar('apostar', { alvo: 'par', valor: 10 }); bia.jogar('apostar', { alvo: 'par', valor: 10 });
  passar(D.TEMPO_APOSTAS);
  assert.equal(ana.mesa.lancador, 'Bia');
  assert.equal(ana.mesa.sequencia, 0);
  // Quem ia jogar sai da call: a mão passa, e a aposta que já estava fechada continua valendo.
  bia.sair();
  assert.equal(ana.mesa.lancador, 'Ana');
  assert.equal(ana.mesa.fase, 'mao');
  ana.sair();
  passar(D.TEMPO_ROLANDO);
  assert.equal(acertos.length, 6);
});

test('dados e cavalos: sair com as apostas abertas devolve as fichas; desfazer e limpar também', () => {
  for (const [criar, nome, alvo] of [[criarMesasDados, 'dados', 'par'], [criarMesasCavalos, 'cavalos', 'v1']]) {
    const { conectar, passar } = montar(criar, nome);
    const ana = conectar('Ana'), bia = conectar('Bia');
    const cotacoesAntes = JSON.stringify(ana.mesa.cotacoes);
    ana.jogar('apostar', { alvo, valor: 100 }); ana.jogar('apostar', { alvo, valor: 50 });
    ana.jogar('desfazer');
    assert.equal(ana.saldo, 900);
    ana.jogar('limpar');
    assert.equal(ana.saldo, 1000);
    assert.equal(ana.mesa.fase, 'espera');
    assert.equal(JSON.stringify(ana.mesa.cotacoes), cotacoesAntes, 'pôr e tirar ficha não sorteia cotação nova');
    ana.jogar('apostar', { alvo, valor: 100 });
    ana.sair();
    assert.equal(ana.saldo, 1000);
    assert.equal(bia.mesa.fase, 'espera');
    passar(60e3);
    assert.equal(bia.mesa.fase, 'espera');
    assert.ok(bia.jogar('apostar', { alvo, valor: 7 }).erro);
    assert.ok(bia.jogar('constructor').erro);
    assert.ok(bia.jogar('apostar', { alvo, valor: 5, rodada: 'velha' }).erro);
  }
});

test('cavalos: as cotações batem com o sorteio e nunca passam de 95% de volta', () => {
  const { vence, podio } = chances([28, 22, 17, 14, 11, 8]);
  assert.ok(Math.abs(vence.reduce((a, b) => a + b) - 1) < 1e-9);
  assert.ok(Math.abs(podio.reduce((a, b) => a + b) - 3) < 1e-9);
  for (let i = 0; i < 2000; i++) {
    const pesos = sortearPesos(Math.random), c = chances(pesos), { v, p } = cotacoes(pesos);
    for (let k = 0; k < 6; k++) {
      assert.ok(v[k] / 10 * c.vence[k] <= .95 && v[k] / 10 * c.vence[k] > .9);
      assert.ok(p[k] / 10 * c.podio[k] <= .95 && p[k] >= 11, 'pódio paga pelo menos ×1,1');
    }
  }
  // O sorteio de verdade segue as mesmas chances.
  const pesos = [28, 22, 17, 14, 11, 8], N = 60000, v = Array(6).fill(0), p = Array(6).fill(0);
  for (let i = 0; i < N; i++) sortearChegada(pesos, Math.random).forEach((cavalo, lugar) => { if (!lugar) v[cavalo]++; if (lugar < 3) p[cavalo]++; });
  for (let k = 0; k < 6; k++) { assert.ok(Math.abs(v[k] / N - vence[k]) < .012); assert.ok(Math.abs(p[k] / N - podio[k]) < .012); }
});

test('cavalos: corre, paga vencedor e pódio, e sorteia cotação nova', () => {
  const { conectar, passar, acertos } = montar(criarMesasCavalos, 'cavalos');
  const ana = conectar('Ana');
  const rodada = ana.mesa.rodada;
  assert.equal(ana.mesa.ordem, null);
  for (const letra of 'vp') for (let n = 1; n <= 6; n++) assert.ok(!ana.jogar('apostar', { alvo: letra + n, valor: 10 }).erro);
  assert.ok(ana.jogar('apostar', { alvo: 'v7', valor: 10 }).erro);
  const { cotacoes: c } = ana.mesa;
  ana.jogar('pronto');
  assert.equal(ana.mesa.fase, 'correndo');
  assert.ok(ana.jogar('apostar', { alvo: 'v1', valor: 10 }).erro, 'apostas fechadas');
  const { ordem } = ana.mesa;
  passar(C.TEMPO_CORRIDA);
  const esperado = c.v[ordem[0]] + ordem.slice(0, 3).reduce((t, i) => t + c.p[i], 0);
  assert.deepEqual(acertos, [['Ana', 'cavalos', 120, esperado]]);
  assert.equal(ana.saldo, 1000 - 120 + esperado);
  assert.deepEqual(ana.mesa.historico[0], { ordem, cotacao: c.v[ordem[0]] });
  passar(C.PAUSA_RESULTADO);
  assert.notEqual(ana.mesa.rodada, rodada);
  assert.equal(ana.mesa.ordem, null);
});

test('a corrida animada respeita a ordem sorteada e ninguém anda pra trás', () => {
  let trocas = 0;
  for (let semente = 0; semente < 400; semente++) {
    const ordem = sortearChegada([1, 1, 1, 1, 1, 1], Math.random);
    const posicoes = C.montarCorrida(ordem, semente);
    assert.deepEqual(posicoes(0), Array(6).fill(0));
    let antes = posicoes(0), lider = -1;
    const cruzou = [];
    for (let ms = 0; ms <= C.CORRENDO + C.CHEGADA; ms += 20) {
      const agora = posicoes(ms);
      agora.forEach((x, i) => {
        assert.ok(x >= antes[i] - 1e-9, `semente ${semente}: o cavalo ${i} voltou em ${ms}`);
        if (x >= 1 && !cruzou.includes(i)) cruzou.push(i);
      });
      const l = agora.indexOf(Math.max(...agora));
      if (ms > 2000 && ms < C.CORRENDO && l !== lider) { if (lider >= 0) trocas++; lider = l; }
      antes = agora;
    }
    assert.equal(cruzou.length, 6, 'todo mundo cruza antes do resultado');
    assert.equal(cruzou[0], ordem[0]);
  }
  assert.ok(trocas / 400 >= 1, 'em média a liderança troca pelo menos uma vez: ' + trocas / 400);
});
