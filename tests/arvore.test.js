import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../public/cassino-regras.js';
import * as K from '../public/cassino-clicker.js';

const T0 = Date.UTC(2027, 0, 12, 15);
const com = (legado, estrelas = 50) => { const e = R.novoEstado(T0, estrelas, 2, legado); return e; };
const perto = (a, b) => assert.ok(Math.abs(a - b) <= Math.abs(b) * 1e-9 + 1e-9, `${a} ≠ ${b}`);

test('árvore: todo nó existe, tem caminho até o tronco e cabe na tela sem encostar em outro', () => {
  const ids = Object.keys(R.LEGADO);
  const alcancados = new Set();
  for (let mudou = true; mudou;) {
    mudou = false;
    for (const id of ids) if (!alcancados.has(id) && (!R.LEGADO[id].pede.length || R.LEGADO[id].pede.some(k => alcancados.has(k)))) { alcancados.add(id); mudou = true; }
  }
  assert.equal(alcancados.size, ids.length);
  for (const a of ids) {
    const l = R.LEGADO[a];
    assert.ok(R.RAMOS[l.ramo] && l.pede.every(k => R.LEGADO[k].ramo === l.ramo), a);
    for (const b of ids) if (a !== b) assert.ok(Math.abs(l.x - R.LEGADO[b].x) >= 8 || Math.abs(l.y - R.LEGADO[b].y) >= 15, `${a} encosta em ${b}`);
    for (let n = 1; n <= l.custo.length; n++) assert.ok(l.efeito(n).length > 5);
  }
});

test('árvore: caminho, copa só com 5 estrelas no galho e uma por galho', () => {
  const e = com({});
  assert.match(R.acoes.legado(e, 'mesas').erro, /Aprenda antes/);
  for (const id of ['alavanca', 'mesas', 'socio']) assert.ok(R.acoes.legado(e, id).ok, id);
  assert.match(R.acoes.legado(e, 'copa_mao').erro, /5 ★ no galho Cassino \(tem 3\)/);
  R.acoes.legado(e, 'mesas');
  assert.equal(R.estrelasNaArvore(e, 'cassino'), 5);
  assert.ok(R.acoes.legado(e, 'copa_mao').ok);
  assert.match(R.acoes.legado(e, 'copa_casa').erro, /uma copa por galho/);
  assert.equal(e.estrelas, 50 - 8);
  assert.equal(R.estrelasNaArvore(e), 8);
});

test('árvore: cada galho mexe no que promete', () => {
  const zero = com({}), ctx0 = R.ctxClicker(zero, T0);
  const cas = com({ alavanca: 2, mesas: 2, copa_mao: 1, socio: 2 }), ctx = R.ctxClicker(cas, T0);
  perto(K.fpsBase(cas.clicker, ctx), K.fpsBase(zero.clicker, ctx0) * 1.2);
  perto(K.valorClique(cas.clicker, ctx, T0), K.valorClique(zero.clicker, ctx0, T0) * 1.5 * 2);
  perto(ctx.bonusFazenda - ctx0.bonusFazenda, 0.2);
  assert.equal(com({ heranca: 2 }).clicker.fat, 100e3);
  assert.equal(com({ heranca: 2 }).clicker.total, 0, 'herança não conta como faturamento');
  perto(R.precoBar(com({ bar: 1, copa_bar: 1 }), 'trigo'), R.precoBar(zero, 'trigo') * 1.55);
  assert.equal(R.vagasCardapio(com({ cardapio: 2 })), R.vagasCardapio(zero) + 2);
  assert.equal(R.estrelasGanhas(com({ guia: 1 })), R.estrelasGanhas(zero) + 1);
  perto(R.tempoCultura(com({ adubo: 3, copa_safra: 1 }), 'milho', T0), R.tempoCultura(zero, 'milho', T0) * 0.85 * 0.8);
  assert.ok(Math.abs(R.tempoReceita(com({ engrenagem: 2, copa_linha: 1 }), 'pao', T0) - R.tempoReceita(zero, 'pao', T0) * 0.72) <= 2);
  const p = com({ padrinho: 1 }); p.clicker.fat = 1e9;
  assert.equal(R.acoes.patrocinio(p, 'feira', T0).ate, T0 + 3 * R.HORA);
  assert.equal(R.acoes.patrocinio(p, 'ministro', T0).ate, T0 + 4 * R.HORA);
});

test('árvore: replantar devolve tudo só na virada, sem dobrar nada', () => {
  const e = com({ canteiros: 2, adubo: 1, sementes: 1, fama: 4 }, 3);
  e.culturas.uva = true;
  const gastas = R.estrelasNaArvore(e);
  assert.equal(gastas, 2 + 1 + 1 + 5);
  R.acoes.replantar(e, true);
  assert.equal(e.estrelas, 3, 'nada volta antes da virada');
  const { novas, estado } = R.fimTemporada(e, T0 + R.DIA);
  assert.equal(estado.estrelas, 3 + novas + gastas);
  assert.deepEqual(estado.legado, {});
  assert.equal(estado.canteiros.length, 5);
  assert.ok(!estado.replantar && !estado.culturas.uva);
  // aprendeu o Banco de sementes de novo: as sementes de antes voltam pra fila dos Marcos
  for (const id of ['canteiros', 'adubo', 'sementes']) assert.ok(R.acoes.legado(estado, id).ok, id);
  assert.ok(estado.sementesGuardadas.uva);
  // sem replantar, a árvore atravessa a virada
  R.acoes.replantar(e, false);
  assert.equal(R.fimTemporada(e, T0 + R.DIA).estado.legado.fama, 4);
});
