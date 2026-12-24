// Virada da temporada 1 → 2 junto com o deploy da 6.0, nas duas ordens possíveis às 03h.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarCassino } from '../server/jogos/cassino.js';
import { FichasStore } from '../server/jogos/fichas-store.js';
import * as R from '../public/cassino-regras.js';

const FIM = Date.UTC(2027, 0, 3, 6), INICIO = FIM - 30 * R.DIA;
// Como a 5.5 gravava: sem fazenda5, clicker, cardápio nem nada da 6.0.
function estado55(temporada, inicio, extra = {}) {
  return {
    versao: 1, salao2: true, salao3: true, fazenda2: true, fazenda3: true, temporada, estrelas: 0, legado: {}, inicio, ultimo: inicio, visto: inicio,
    inauguracao: { de: inicio, ate: inicio + 48 * R.HORA }, cofre: 0, ganhoTemporada: 0, maquinas: { caca: 0, roleta: 0, vinte: 0, poker: 0 },
    niveis: { salao: 0, cofre: 0, canteiros: 0, fazendeiro: 0, adubo: 0, celeiro: 0, bar: 0, moinho: 0, tratador: 0, despensa: 0 },
    culturas: { milho: true }, canteiros: [null, null, null], estoque: {}, funcionarios: {}, bichos: { galinha: [], vaca: [] }, fabricas: {}, despensa: {},
    balcao: [], balcaoN: 0, barraca: [null, null, null, null], gorjetasHoje: 0, gorjetasPegas: [], dia: 0, cliquesHoje: 0, visitasHoje: 0, ajudasHoje: {}, cliquesRecentes: [], fama: {}, famaHoje: {}, ...extra,
  };
}
const CASSINO = { maquinas: { caca: 12, roleta: 8, vinte: 4, poker: 2 }, funcionarios: { neves: true, ll: true, gg: true, cast: true } };
const NV_CASSINO = { salao: 5, cofre: 3, bar: 2 };
const NV_FAZENDA = { canteiros: 17, fazendeiro: 3, adubo: 4, celeiro: 10, moinho: 3, tratador: 1, despensa: 6 };
const FAZENDA = {
  culturas: Object.fromEntries(['milho', 'morango', 'laranja', 'cafe', 'uva', 'abacaxi'].map(c => [c, true])),
  bichos: { galinha: Array.from({ length: 6 }, () => ({})), vaca: Array.from({ length: 5 }, () => ({})) },
  fabricas: { moinho: { fila: [] }, padaria: { fila: [] }, laticinio: { fila: [] } },
};
function comPasta(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'virada-'));
  try { return fn(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
function abrir(dir, agora) {
  const fichas = new FichasStore(dir, () => agora, () => null, { inicial: 5000 });
  const cassino = criarCassino({ io: {}, fichas, diretorio: dir, agora: () => agora, relancamento: '5.2.0' });
  cassino.parar();
  const ler = () => JSON.parse(fs.readFileSync(path.join(dir, 'cassino.json'), 'utf8'));
  const ver = nome => {
    let ouvir, r; cassino.conectar({ id: nome, on(ev, f) { if (ev === 'cassino') ouvir = f; }, emit() {} }, { name: nome, accessId: nome, accountId: nome });
    ouvir({ acao: 'ver' }, x => { r = x; }); return r;
  };
  return { fichas, ler, ver };
}
const salvar = (dir, temporada, jogadores) => fs.writeFileSync(path.join(dir, 'cassino.json'), JSON.stringify({
  version: 1, relancamento: '5.2.0', temporada, jogadores: Object.fromEntries(Object.entries(jogadores).map(([k, estado]) => [k, { nome: k, estado }])),
}));

test('a 6.0 fecha a temporada 1 com as estrelas das regras antigas', () => comPasta(dir => {
  const nv = (...n) => Object.assign(estado55(1, INICIO).niveis, ...n);
  salvar(dir, { numero: 1, inicio: INICIO, fim: FIM }, {
    nada: estado55(1, INICIO),
    cassino: estado55(1, INICIO, { ...CASSINO, niveis: nv(NV_CASSINO) }),
    fazenda: estado55(1, INICIO, { ...FAZENDA, niveis: nv(NV_FAZENDA) }),
    tudo: estado55(1, INICIO, { ...CASSINO, ...FAZENDA, niveis: nv(NV_CASSINO, NV_FAZENDA) }),
    quase: estado55(1, INICIO, { ...CASSINO, ...FAZENDA, niveis: nv(NV_CASSINO, NV_FAZENDA, { adubo: 3 }) }),
  });
  const { jogadores, temporada } = abrir(dir, FIM + 20 * 60e3).ler();
  assert.equal(temporada.numero, 2);
  assert.deepEqual(Object.fromEntries(Object.entries(jogadores).map(([k, j]) => [k, j.fimTemporada.novas])), { nada: 1, cassino: 2, fazenda: 2, tudo: 3, quase: 2 });
  for (const j of Object.values(jogadores)) {
    assert.ok(j.estado.clicker);
    assert.equal(j.estado.estrelas, j.fimTemporada.novas);
    assert.equal(j.estado.estrelasGarantidas, undefined, 'a garantia vale só pra temporada 1');
  }
}));

test('a 6.0 entra antes do prazo esticado (10/01): fecha a temporada 1 na hora, e a 2 vai até 01/02', () => {
  for (const t of [Date.UTC(2026, 11, 26, 6, 5), FIM - 4 * R.DIA, FIM + 3 * R.DIA]) comPasta(dir => {
    salvar(dir, { numero: 1, inicio: INICIO, fim: FIM + 7 * R.DIA }, { ana: estado55(1, INICIO, { ...FAZENDA, ultimo: t - R.HORA, visto: t - R.HORA, niveis: { ...estado55(1, INICIO).niveis, ...NV_FAZENDA } }) });
    const { jogadores, temporada } = abrir(dir, t).ler();
    assert.deepEqual([temporada.numero, temporada.inicio], [2, t]);
    assert.equal(temporada.fim, Date.UTC(2027, 1, 1, 6));
    assert.equal(jogadores.ana.estado.temporada, 2);
    assert.equal(jogadores.ana.fimTemporada.novas, 2);
    assert.ok(jogadores.ana.estado.clicker);
    assert.deepEqual(abrir(dir, t + 60e3).ler().temporada, temporada, 'reiniciar não fecha de novo');
  });
});

test('o servidor antigo abriu a temporada 2: a 6.0 põe o cassino novo e devolve as máquinas uma vez só', () => comPasta(dir => {
  salvar(dir, { numero: 2, inicio: FIM, fim: FIM + 30 * R.DIA }, {
    novo: estado55(2, FIM, { estrelas: 3 }),
    comprou: estado55(2, FIM, { estrelas: 1, maquinas: { caca: 3, roleta: 1, vinte: 0, poker: 0 } }),
    sementes: estado55(2, FIM, { estrelas: 2, legado: { sementes: 1 }, culturas: { ...FAZENDA.culturas } }),
  });
  const t = FIM + 20 * 60e3, a = abrir(dir, t);
  const novo = a.ver('novo');
  assert.equal(novo.erro, undefined);
  assert.equal(novo.temporada.numero, 2);
  assert.equal(novo.estado.estrelas, 3);
  assert.ok(novo.estado.clicker.maq.domino === 1 && novo.estado.maquinas.domino === 1 && novo.estado.layout.velha);
  assert.equal(novo.carteira.saldo, 5000);
  // 200 + 240 + 290 dos caça-níqueis (20% mais caro a cada um) + 1.000 da roleta
  const devolvido = a.ver('comprou').carteira.saldo - 5000;
  assert.equal(devolvido, 200 + 240 + 290 + 1000);
  assert.deepEqual(a.ver('comprou').estado.maquinas, { domino: 1 });
  const s = a.ver('sementes').estado;
  assert.deepEqual(Object.keys(s.culturas).sort(), ['milho', 'trigo']);
  assert.equal(s.niveis.bar, 1, 'o bar já nasce aberto');
  assert.equal(s.estrelas, 3, 'a estrela gasta no Banco voltou');
  assert.ok(!s.sementesGuardadas && s.sementesReplante.uva, 'então as sementes esperam o Banco ser reaprendido');
  assert.equal(abrir(dir, t + 60e3).ver('comprou').carteira.saldo, 5000 + devolvido, 'reiniciar não devolve de novo');
}));
