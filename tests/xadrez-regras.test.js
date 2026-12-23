import test from 'node:test';
import assert from 'node:assert/strict';
import * as X from '../public/xadrez-regras.js';
import { reconstruirJogoAte, gerarPGN } from '../public/xadrez-extra.js';

function jogarSeq(fen, lances) {
  let j = fen ? X.deFEN(fen) : X.novoJogo();
  for (const l of lances) {
    const r = X.aplicarLance(j, l);
    assert.ok(r.ok, `Lance falhou: ${l} (${r.erro})`);
    j = r.estado;
  }
  return j;
}

test('xadrez-regras: posição inicial tem 20 lances legais e FEN roundtrip', () => {
  const j = X.novoJogo();
  assert.equal(X.paraFEN(j), X.FEN_INICIAL);
  assert.equal(X.lancesLegais(j).length, 20);
  assert.equal(X.resultado(j), null);
});

test('xadrez-regras: Mate do Pastor (4 lances) detecta xeque-mate corretamente', () => {
  const j = jogarSeq(null, ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7']);
  const res = X.resultado(j);
  assert.deepEqual(res, { fim: true, vencedor: 'w', motivo: 'mate' });
  assert.ok(j.historico.at(-1).san.endsWith('#'));
});

test('xadrez-regras: roque pequeno/grande válido e bloqueado quando passa por xeque', () => {
  // Roque pequeno livre
  const j1 = X.deFEN('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  assert.ok(X.aplicarLance(j1, 'e1g1').ok);
  assert.ok(X.aplicarLance(j1, 'e1c1').ok);
  const apos = X.aplicarLance(j1, 'e1g1').estado;
  assert.equal(apos.tab[X.nomeParaIdx('g1')], 'wK');
  assert.equal(apos.tab[X.nomeParaIdx('f1')], 'wR');
  assert.equal(apos.roque.wK, false);

  // Torre preta em f8 ataca f1: roque pequeno das brancas deve ser proibido
  const j2 = X.deFEN('5r2/8/8/8/8/8/8/R3K2R w KQ - 0 1');
  assert.equal(X.aplicarLance(j2, 'e1g1').ok, false);
  assert.equal(X.aplicarLance(j2, 'e1c1').ok, true);
});

test('xadrez-regras: en passant funciona e respeita pino descoberto no rei', () => {
  const j = jogarSeq(null, ['e2e4', 'a7a6', 'e4e5', 'd7d5']);
  assert.equal(X.casaNome(j.ep), 'd6');
  const ep = X.aplicarLance(j, 'e5d6');
  assert.ok(ep.ok);
  assert.equal(ep.estado.tab[X.nomeParaIdx('d5')], null, 'peão preto capturado em d5');
  assert.equal(ep.estado.tab[X.nomeParaIdx('d6')], 'wP');

  // Pino horizontal: rei branco em a5, torre preta em h5 -> en passant d5xe6 deixaria rei em xeque
  const pino = X.deFEN('4k3/8/8/K2pP2r/8/8/8/8 w - d6 0 1');
  assert.equal(X.aplicarLance(pino, 'e5d6').ok, false);
});

test('xadrez-regras: promoção para Dama e Cavalo', () => {
  const j = X.deFEN('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
  const rQ = X.aplicarLance(j, 'a7a8q');
  assert.ok(rQ.ok && rQ.estado.tab[X.nomeParaIdx('a8')] === 'wQ');
  const rN = X.aplicarLance(j, 'a7a8n');
  assert.ok(rN.ok && rN.estado.tab[X.nomeParaIdx('a8')] === 'wN');
});

test('xadrez-regras: afogamento, material insuficiente e repetição tripla', () => {
  const afog = X.deFEN('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  assert.deepEqual(X.resultado(afog), { fim: true, vencedor: null, motivo: 'afogamento' });

  const mat = X.deFEN('4k3/8/8/8/8/8/8/4KB2 w - - 0 1');
  assert.deepEqual(X.resultado(mat), { fim: true, vencedor: null, motivo: 'material' });

  const rep = jogarSeq(null, ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8']);
  assert.deepEqual(X.resultado(rep), { fim: true, vencedor: null, motivo: 'repeticao' });
});

test('xadrez-extra: reconstruirJogoAte e gerarPGN em notação padrão internacional', () => {
  const j = jogarSeq(null, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4']);
  const j2 = reconstruirJogoAte(j.historico, 2);
  assert.equal(j2.historico.length, 2);
  assert.equal(j2.tab[X.nomeParaIdx('e4')], 'wP');
  assert.equal(j2.tab[X.nomeParaIdx('e5')], 'bP');
  assert.equal(j2.tab[X.nomeParaIdx('f3')], null);
  const pgn = gerarPGN({ historico: j.historico, brancas: 'Neves', pretas: 'Chefão', abertura: { eco: 'C50', nome: 'Partida Italiana' } });
  assert.ok(pgn.includes('[ECO "C50"]'));
  assert.ok(pgn.includes('[Opening "Partida Italiana"]'));
  assert.ok(pgn.includes('1. e4 e5 2. Nf3 Nc6 3. Bc4 *'));
});
