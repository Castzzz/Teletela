import test from 'node:test';
import assert from 'node:assert/strict';
import { criarMotor, COLS, LINS, TETO, precoCompra, pagaCluster, girosPorScatter, WILD } from '../public/portais-motor.js';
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

test('portais-motor (Fire Portals 7×7): determinístico com mesma semente e respeita teto', () => {
  const m1 = criarMotor({ aleatorio: semente(42) });
  const m2 = criarMotor({ aleatorio: semente(42) });
  const j1 = m1.jogar(10, 'girar');
  const j2 = m2.jogar(10, 'girar');
  assert.deepEqual(j1, j2);
  const inicio = j1.base.eventos[0];
  assert.equal(inicio.tipo, 'inicio');
  assert.equal(inicio.grade.length, COLS);
  assert.equal(inicio.grade[0].length, LINS);
  assert.equal(COLS, 7);
  assert.equal(LINS, 7);
  assert.ok(j1.total >= 0 && j1.total <= 10 * TETO);
});

test('portais-motor: tabelas de cluster 5..15+ e giros grátis por 3..7+ scatters', () => {
  assert.equal(pagaCluster('frasco', 4), 0);
  assert.ok(pagaCluster('frasco', 5) > 0);
  assert.ok(pagaCluster('frasco', 10) > pagaCluster('frasco', 5));
  assert.ok(pagaCluster('frasco', 15) > pagaCluster('frasco', 10));
  assert.equal(girosPorScatter(2), 0);
  assert.equal(girosPorScatter(3), 10);
  assert.equal(girosPorScatter(4), 12);
  assert.equal(girosPorScatter(5), 14);
  assert.equal(girosPorScatter(6), 16);
  assert.equal(girosPorScatter(7), 18);
});

test('portais-motor: cluster cria Portal Wild ×1, participa sobe +1× e 2+ Portais se fundem multiplicando', () => {
  const m = criarMotor({ aleatorio: semente(202612) });
  let viuNascer = false, viuMover = false, viuFusao = false, viuPersistente = false;
  for (let i = 0; i < 60; i++) {
    const r = m.jogar(10, 'bonus');
    assert.ok(r.bonus.length >= 10, 'bônus deve ter ao menos 10 giros grátis');
    let wildsAntes = 0;
    for (const g of r.bonus) {
      if (g.eventos[0].wilds.length > 0 && wildsAntes > 0) viuPersistente = true;
      for (const ev of g.eventos) {
        if (ev.tipo === 'cluster') {
          if (ev.nascidos.length) viuNascer = true;
          if (ev.movidos.length) viuMover = true;
          if (ev.fundidos.length) {
            viuFusao = true;
            for (const f of ev.fundidos) {
              assert.ok(f.origens.length >= 2);
              assert.ok(f.destino.mult >= 2);
            }
          }
        }
      }
      const fim = g.eventos.at(-1);
      wildsAntes = fim.wilds.length;
    }
    if (viuNascer && viuMover && viuFusao && viuPersistente) break;
  }
  assert.ok(viuNascer, 'deve nascer Portal Wild ×1 em cluster vencedor');
  assert.ok(viuMover, 'Portal Wild deve mover e subir +1× ao vencer');
  assert.ok(viuFusao, '2+ Portais no mesmo cluster devem se fundir multiplicando');
  assert.ok(viuPersistente, 'Portais devem persistir entre os giros grátis');
});

test('portais-motor: Wilds ficam marcados corretamente na grade após queda', () => {
  const m = criarMotor({ aleatorio: semente(555) });
  for (let i = 0; i < 40; i++) {
    const r = m.jogar(10, 'girar');
    for (const ev of r.base.eventos) {
      if (ev.tipo === 'queda') {
        for (const w of ev.wilds) {
          assert.equal(ev.grade[w.c][w.l], WILD);
        }
      }
    }
  }
});

test('portais servidor: valida conta, aposta, intervalo, ante, bonus, saldo, fama e placar', async () => {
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

  const sVis = socketFalso();
  srv.conectar(sVis, { name: 'Vis' });
  assert.ok((await sVis.pedir('portais', { acao: 'girar', aposta: 5 })).erro);

  const s = socketFalso();
  srv.conectar(s, { name: 'Cast', accountId: 'acc1', accessId: 'key1' });
  const ver = await s.pedir('portais', { acao: 'ver' });
  const saldoInicial = ver.carteira.saldo;
  assert.ok(saldoInicial >= 1000);

  assert.ok((await s.pedir('portais', { acao: 'girar', aposta: 999 })).erro);

  const r1 = await s.pedir('portais', { acao: 'girar', aposta: APOSTAS[1] });
  assert.ok(!r1.erro);
  assert.equal(r1.carteira.saldo, saldoInicial - 10 + r1.premio);
  assert.equal(apostasReg[0].jogo, 'caca');
  assert.equal(acertosReg[0].jogo, 'portais');

  t += INTERVALO - 10;
  assert.ok((await s.pedir('portais', { acao: 'girar', aposta: 10 })).erro);

  // Aposta Ante (+25%)
  t += 50;
  const saldoAntesAnte = r1.carteira.saldo;
  const rAnte = await s.pedir('portais', { acao: 'comprar', modo: 'ante', aposta: 10 });
  assert.ok(!rAnte.erro);
  assert.equal(rAnte.carteira.saldo, saldoAntesAnte - precoCompra('ante', 10) + rAnte.premio);

  // Sem saldo suficiente pro bônus em aposta 100 (8.000 coins)
  t += 500;
  assert.ok((await s.pedir('portais', { acao: 'comprar', modo: 'bonus', aposta: 100 })).erro);

  // Faixa de apostas estendida (até 5.000 coins) funciona quando há saldo
  assert.ok(APOSTAS.includes(500) && APOSTAS.includes(5000));
  fichas.mover('key1', 10000);
  t += 500;
  const rAlto = await s.pedir('portais', { acao: 'girar', aposta: 2500 });
  assert.ok(!rAlto.erro);
});

test('portais servidor: pity de 5 secos seguidos na mesma aposta', async () => {
  let t = 5_000_000;
  const fichas = new FichasStore();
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
