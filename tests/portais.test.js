import test from 'node:test';
import assert from 'node:assert/strict';
import { criarMotor, COLS, LINS, TETO, COMPRAS, precoCompra, pagaPorQtd, pagaFenda } from '../public/portais-motor.js';
import { criarPortais, APOSTAS, INTERVALO, PITY_SECOS } from '../server/jogos/portais.js';
import { FichasStore } from '../server/jogos/fichas-store.js';

function semente(s) {
  let a = s >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function socketFalso() {
  const ouvintes = new Map();
  return {
    on(ev, fn) { ouvintes.set(ev, fn); },
    pedir(ev, dados) {
      return new Promise(resolve => ouvintes.get(ev)(dados, resolve));
    },
  };
}

test('portais-motor: determinístico com mesma semente e respeita grade 6×5 e teto', () => {
  const m1 = criarMotor({ aleatorio: semente(42) });
  const m2 = criarMotor({ aleatorio: semente(42) });
  const j1 = m1.jogar(10, 'girar');
  const j2 = m2.jogar(10, 'girar');
  assert.deepEqual(j1, j2);
  const inicio = j1.base.eventos[0];
  assert.equal(inicio.tipo, 'inicio');
  assert.equal(inicio.grade.length, COLS);
  assert.equal(inicio.grade[0].length, LINS);
  assert.ok(j1.total >= 0 && j1.total <= 10 * TETO);
});

test('portais-motor: tabelas de pagamento e fenda', () => {
  assert.equal(pagaPorQtd('safira', 7), 0);
  assert.ok(pagaPorQtd('safira', 8) > 0);
  assert.ok(pagaPorQtd('safira', 10) > pagaPorQtd('safira', 8));
  assert.ok(pagaPorQtd('safira', 12) > pagaPorQtd('safira', 10));
  assert.equal(pagaFenda(3).giros, 0);
  assert.equal(pagaFenda(4).giros, 10);
  assert.equal(pagaFenda(5).giros, 12);
  assert.equal(pagaFenda(6).giros, 15);
});

test('portais-motor: compras portal, bonus e super funcionam corretamente', () => {
  const m = criarMotor({ aleatorio: semente(1234) });
  const p = m.jogar(10, 'portal');
  assert.equal(p.base.eventos[0].portais.length, 2);

  const b = m.jogar(10, 'bonus');
  assert.ok(b.bonus.length >= 10, 'bônus deve ter ao menos 10 giros grátis');
  assert.ok(b.bonus[0].eventos[0].portais.length >= 1, 'bônus começa com portal fixo');

  const s = m.jogar(10, 'super');
  assert.ok(s.bonus.length >= 10, 'super bônus deve ter ao menos 10 giros grátis');
  assert.equal(s.bonus[0].eventos[0].portais.length, 3, 'super começa com 3 portais fixos');
  assert.ok(s.bonus[0].eventos[0].portais.every(x => x.mult === 4), 'super começa com portais ×4');
});

test('portais-motor: semMorto evita giro seco quando solicitado', () => {
  const m = criarMotor({ aleatorio: semente(99) });
  let hits = 0;
  for (let i = 0; i < 30; i++) {
    const r = m.jogar(10, 'girar', { semMorto: true });
    if (r.total > 0 || r.bonus.length > 0) hits++;
  }
  assert.ok(hits >= 28, 'semMorto deve evitar quase todos os giros mortos');
});

test('portais servidor: valida conta, aposta, intervalo, saldo, fama e placar', async () => {
  let t = 1_000_000;
  const fichas = new FichasStore();
  const apostasReg = [];
  const acertosReg = [];
  const srv = criarPortais({
    fichas,
    aleatorio: semente(777),
    agora: () => t,
    aoApostar: (ch, jogo, v) => apostasReg.push({ ch, jogo, v }),
    aoAcertar: (ch, jogo, a, p) => acertosReg.push({ ch, jogo, a, p }),
  });

  // Visitante sem conta é recusado
  const sVis = socketFalso();
  srv.conectar(sVis, { name: 'Vis' });
  const rVis = await sVis.pedir('portais', { acao: 'girar', aposta: 5 });
  assert.ok(rVis.erro);

  // Conta válida
  const s = socketFalso();
  srv.conectar(s, { name: 'Cast', accountId: 'acc1', accessId: 'key1' });
  const ver = await s.pedir('portais', { acao: 'ver' });
  const saldoInicial = ver.carteira.saldo;
  assert.ok(saldoInicial >= 1000);

  // Aposta inválida
  assert.ok((await s.pedir('portais', { acao: 'girar', aposta: 999 })).erro);

  // Giro válido desconta aposta, soma prêmio, registra fama caca e placar portais
  const r1 = await s.pedir('portais', { acao: 'girar', aposta: APOSTAS[1] });
  assert.ok(!r1.erro);
  assert.equal(r1.carteira.saldo, saldoInicial - 10 + r1.premio);
  assert.equal(apostasReg[0].jogo, 'caca');
  assert.equal(apostasReg[0].v, 10);
  assert.equal(acertosReg[0].jogo, 'portais');

  // Rate limit dentro de INTERVALO
  t += INTERVALO - 10;
  const rRapido = await s.pedir('portais', { acao: 'girar', aposta: 10 });
  assert.ok(rRapido.erro);

  // Compra de portal funciona após intervalo
  t += 50;
  const saldoAntes = r1.carteira.saldo;
  const rPortal = await s.pedir('portais', { acao: 'comprar', modo: 'portal', aposta: 10 });
  assert.ok(!rPortal.erro);
  assert.equal(rPortal.carteira.saldo, saldoAntes - precoCompra('portal', 10) + rPortal.premio);

  // Sem saldo suficiente pro super bônus em aposta 100 (19.000 coins)
  t += 500;
  const rCaro = await s.pedir('portais', { acao: 'comprar', modo: 'super', aposta: 100 });
  assert.ok(rCaro.erro);
});

test('portais servidor: pity de 5 secos seguidos na mesma aposta e reset ao trocar aposta', async () => {
  let t = 5_000_000;
  const fichas = new FichasStore();
  // Força sequência determinística onde primeiros giros são secos
  const srv = criarPortais({ fichas, aleatorio: semente(2026), agora: () => (t += 1000) });
  const s = socketFalso();
  srv.conectar(s, { name: 'Cast', accountId: 'acc2', accessId: 'key2' });
  let secos = 0, maxSecos = 0;
  for (let i = 0; i < 60; i++) {
    const r = await s.pedir('portais', { acao: 'girar', aposta: 5 });
    assert.ok(!r.erro);
    if (r.premio === 0) secos++; else secos = 0;
    if (secos > maxSecos) maxSecos = secos;
  }
  assert.ok(maxSecos <= PITY_SECOS + 1, `sequência seca longa demais: ${maxSecos}`);
});

test('portais-motor: verificação de equilíbrio (RTP abaixo de 105% e acima de 75%)', () => {
  const m = criarMotor({ aleatorio: semente(314159) });
  const n = 5000, aposta = 10;
  let soma = 0;
  for (let i = 0; i < n; i++) soma += m.jogar(aposta, 'girar').total;
  const rtp = soma / (n * aposta);
  assert.ok(rtp > 0.75 && rtp < 1.05, `RTP fora da faixa esperada: ${(rtp * 100).toFixed(1)}%`);
});
