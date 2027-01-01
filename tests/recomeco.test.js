// A temporada 2 volta do zero em 27/12/2026 (teste da 6.1, às 03h) e em 02/01/2027 (pra valer, às 12h).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { criarCassino, RECOMECOS } from '../server/jogos/cassino.js';
import { FichasStore } from '../server/jogos/fichas-store.js';
import { PlacarStore } from '../server/jogos/placar-store.js';
import { criarPortais } from '../server/jogos/portais.js';
import * as R from '../public/cassino-regras.js';

const [TESTE, VALENDO] = RECOMECOS, EM = TESTE.em, FIM = Date.UTC(2027, 1, 1, 6), T0 = EM - R.DIA;
const NAMES = ['ana', 'bia', 'cris'];
function comPasta(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'recomeco-'));
  try { return fn(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
function semear(dir, temporada = { numero: 2, inicio: T0, fim: FIM }) {
  const jogou = (estrelas, legado) => {
    const e = R.novoEstado(T0, estrelas, temporada.numero, legado);
    delete e.fichas;
    e.ganhoTemporada = 9e6; e.clicker.total = 1e13; e.niveis.canteiros = 9; e.conquistas = { alguma: 1 }; e.tutorial = { ...R.novoTutorial(), visto: true };
    return e;
  };
  // ana gastou as 3 na árvore; bia guardou 1; cris entrou na semana de teste, sem estrela
  const jogadores = { ana: jogou(1, { fama: 1, canteiros: 1 }), bia: jogou(1, {}), cris: jogou(0, {}) };
  const soma = R.estrelasNaArvore(jogadores.ana);
  assert.ok(soma > 0);
  fs.writeFileSync(path.join(dir, 'cassino.json'), JSON.stringify({ version: 1, relancamento: '5.2.0', temporada, vila: { temporada: 2, pontos: 99, nivel: 3, contribuicoes: {} }, mural: [{ id: 1, tipo: 'x', aplausos: [] }],
    jogadores: Object.fromEntries(Object.entries(jogadores).map(([k, estado]) => [k, { nome: k, estado, fimTemporada: { numero: 1, novas: 3, ganho: 5 } }])) }));
  fs.writeFileSync(path.join(dir, 'fichas.json'), JSON.stringify({ version: 1, carteiras: {} }));
  return soma;
}
function abrir(dir, relogio, extra = {}) {
  const agora = () => relogio.t, fichas = new FichasStore(dir, agora, () => null, { inicial: 5000 });
  const placar = new PlacarStore(dir, { agora, temporada: () => cassino.temporada().numero });
  const portais = criarPortais({ fichas, diretorio: dir });
  const chamadas = [];
  const cassino = criarCassino({ io: {}, fichas, diretorio: dir, agora, relancamento: '5.2.0', recomecos: RECOMECOS,
    antesDeVirar: () => chamadas.push('devolve'),
    aoRecomecar: n => { chamadas.push('recomeca'); placar.recomecar(n); portais.renovarPresente(); }, ...extra });
  cassino.parar();
  const ver = nome => {
    let ouvir, r; cassino.conectar({ id: nome, on(ev, f) { if (ev === 'cassino') ouvir = f; }, emit() {} }, { name: nome, accessId: nome, accountId: nome });
    ouvir({ acao: 'ver' }, x => { r = x; }); return r;
  };
  const amigos = nome => {
    let ouvir, r; cassino.conectar({ id: nome, on(ev, f) { if (ev === 'cassino') ouvir = f; }, emit() {} }, { name: nome, accessId: nome, accountId: nome });
    ouvir({ acao: 'amigos' }, x => { r = x.amigos.map(y => y.chave).sort(); }); return r;
  };
  return { amigos, cassino, fichas, placar, portais, chamadas, ver, ler: () => JSON.parse(fs.readFileSync(path.join(dir, 'cassino.json'), 'utf8')) };
}

test('recomeço: na hora marcada zera tudo, devolve as estrelas com mais uma e só acontece uma vez', () => comPasta(dir => {
  const naArvore = semear(dir), relogio = { t: EM - 1000 };
  const a = abrir(dir, relogio);
  for (const n of NAMES) a.fichas.pegar(n, n);
  a.fichas.mover('ana', 1e6);
  a.placar.temporadas.set('1', new Map([['bia', { apostado: 1, pago: 5, cassino: 9, ganhos: 0, sorte: 0 }]]));
  a.placar.premiar(2);
  a.placar.registrarCassino('ana', 5000);
  assert.equal(a.ver('ana').temporada.fim, EM, 'antes, o relógio do app conta até o recomeço');
  a.cassino.verificarTemporada();
  assert.deepEqual(a.chamadas, [], 'um segundo antes ainda não');
  assert.equal(a.ler().jogadores.ana.estado.ganhoTemporada, 9e6);

  relogio.t = EM + 30e3;
  a.cassino.verificarTemporada(); a.cassino.verificarTemporada();
  assert.deepEqual(a.chamadas, ['devolve', 'recomeca']);
  const d = a.ler();
  assert.deepEqual(d.temporada, { numero: 2, inicio: EM, fim: FIM });
  assert.deepEqual([d.vila.pontos, d.mural.length, d.pedidos.length], [0, 0, 0]);
  assert.deepEqual(NAMES.map(n => d.jogadores[n].estado.estrelas), [1 + naArvore + 1, 2, 1]);
  for (const n of NAMES) {
    const { estado: e, fimTemporada } = d.jogadores[n], novo = R.novoEstado(relogio.t);
    assert.deepEqual([e.legado, e.ganhoTemporada, e.clicker.total, e.niveis, e.conquistas, e.tutorial, e.temporada], [{}, 0, 0, novo.niveis, novo.conquistas, R.novoTutorial(), 2], n);
    assert.equal(fimTemporada, undefined);
    assert.equal(a.fichas.pegar(n, n).saldo, 5000);
  }
  const r = a.ver('ana');
  assert.deepEqual([r.temporada.fim, r.recomeco], [VALENDO.em, { id: TESTE.id, estrelas: 2 + naArvore, teste: true }], 'o relógio passa a contar até o dia 1º');
  assert.equal(a.placar.temporadas.has('2'), false);
  assert.equal(a.placar.semanas.size, 0);
  assert.deepEqual([a.placar.campeao, a.placar.medalhas('bia').map(m => m.temporada)], ['bia', [1, 1]], 'medalhas e coroa da temporada 1 ficam');

  a.fichas.mover('ana', 777); a.cassino.gravar();
  relogio.t += R.HORA;
  const b = abrir(dir, relogio);
  assert.deepEqual(b.chamadas, [], 'religar o servidor não zera de novo');
  assert.equal(b.fichas.pegar('ana', 'ana').saldo, 5777);

  // Dia 1º: zera de novo, e a estrela de presente não soma outra vez
  const d2 = b.ler(); d2.jogadores.ana.estado.legado = { fama: 1 }; d2.jogadores.ana.estado.estrelas -= R.LEGADO.fama.custo ?? 1;
  const total = d2.jogadores.ana.estado.estrelas + R.estrelasNaArvore(d2.jogadores.ana.estado);
  fs.writeFileSync(path.join(dir, 'cassino.json'), JSON.stringify(d2));
  b.fichas.mover('ana', 1e5); b.placar.registrarCassino('ana', 50);
  relogio.t = VALENDO.em - 1000;
  const c = abrir(dir, relogio);
  assert.deepEqual(c.chamadas, []);
  relogio.t = VALENDO.em + 30e3;
  c.cassino.verificarTemporada(); c.cassino.verificarTemporada();
  assert.deepEqual(c.chamadas, ['devolve', 'recomeca']);
  const f = c.ler();
  assert.deepEqual([f.temporada, f.recomeco], [{ numero: 2, inicio: VALENDO.em, fim: FIM }, VALENDO.id]);
  assert.deepEqual([f.jogadores.ana.estado.estrelas, f.jogadores.ana.estado.legado, f.jogadores.bia.estado.estrelas], [total, {}, 2]);
  assert.deepEqual(c.ver('ana').recomeco, { id: VALENDO.id, estrelas: total, teste: false });
  assert.equal(c.ver('ana').temporada.fim, FIM);
  assert.equal(c.fichas.pegar('ana', 'ana').saldo, 5000);
  assert.equal(c.placar.temporadas.has('2'), false);
  assert.deepEqual(abrir(dir, relogio).chamadas, []);
}));

test('recomeço: o de janeiro é às 12h do dia 2 em Brasília, e nada zera antes', () => comPasta(dir => {
  assert.equal(new Date(VALENDO.em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }), '02/01/2027, 12:00:00');
  semear(dir, { numero: 2, inicio: EM, fim: FIM });
  const d = JSON.parse(fs.readFileSync(path.join(dir, 'cassino.json'), 'utf8'));
  fs.writeFileSync(path.join(dir, 'cassino.json'), JSON.stringify({ ...d, recomeco: TESTE.id }));
  for (const hora of [3, 4, 12, 15, 16, 24, 27, 35.99]) assert.deepEqual(abrir(dir, { t: Date.UTC(2027, 0, 1, 3) + hora * R.HORA }).chamadas, [], `${hora}h`);
  assert.deepEqual(abrir(dir, { t: VALENDO.em }).chamadas, ['devolve', 'recomeca']);
}));

test('recomeço: servidor desligado às 03h recomeça ao ligar, e a temporada segue até 1º de fevereiro', () => comPasta(dir => {
  for (const atraso of [20 * 60e3, 3 * R.DIA, 7 * R.DIA]) { // o deploy só termina depois das 03h; no último, passaram os dois
    semear(dir);
    const { temporada, jogadores } = abrir(dir, { t: EM + atraso }).ler();
    assert.deepEqual([temporada.numero, temporada.fim], [2, FIM]);
    assert.equal(jogadores.bia.estado.estrelas, 2);
  }
  // a virada seguinte é a normal: fecha a 2, dá estrela e abre a 3
  const c = abrir(dir, { t: FIM + 60e3 }).ler();
  assert.equal(c.temporada.numero, 3);
  assert.ok(c.jogadores.bia.estado.estrelas >= 3);
}));

test('recomeço: outra temporada e instalação nova não são tocadas', () => comPasta(dir => {
  semear(dir, { numero: 3, inicio: FIM, fim: Date.UTC(2027, 2, 1, 6) });
  assert.deepEqual(abrir(dir, { t: FIM + R.DIA }).chamadas, []);
  fs.rmSync(path.join(dir, 'cassino.json'));
  const nova = abrir(dir, { t: EM - R.DIA });
  assert.equal(nova.ler().recomeco, VALENDO.id);
}));

test('presente dos Portais volta pra quem já usou, e continua um só', () => comPasta(dir => {
  fs.writeFileSync(path.join(dir, 'portais.json'), JSON.stringify({ version: 1, presente: '6.0.1', usaram: ['ana'] }));
  const abre = () => {
    const portais = criarPortais({ fichas: new FichasStore(dir, Date.now, () => null, { inicial: 5000 }), diretorio: dir });
    let ouvir; portais.conectar({ on(_e, f) { ouvir = f; } }, { name: 'ana', accessId: 'ana', accountId: 'ana' });
    return { portais, pedir: p => { let r; ouvir(p, x => { r = x; }); return r; } };
  };
  const a = abre();
  assert.equal(a.pedir({ acao: 'ver' }).presente, false);
  a.portais.renovarPresente();
  assert.equal(abre().pedir({ acao: 'ver' }).presente, true, 'vale depois de religar');
  assert.ok(a.pedir({ acao: 'presente' }).jogada);
  assert.equal(abre().pedir({ acao: 'ver' }).presente, false);
}));

test('aba Amigos: a virada zera todo mundo, mas quem jogou nos últimos 30 dias continua na lista', () => comPasta(dir => {
  semear(dir);
  const arq = path.join(dir, 'cassino.json'), d = JSON.parse(fs.readFileSync(arq, 'utf8'));
  d.jogadores.bia.estado.stats.colheitas = 5; // a cris nunca mexeu em nada
  fs.writeFileSync(arq, JSON.stringify(d));
  const relogio = { t: EM - 1000 }, a = abrir(dir, relogio);
  assert.deepEqual(a.amigos('ana'), ['bia']);
  relogio.t = VALENDO.em + 30e3; a.cassino.verificarTemporada(); // recomeço
  assert.equal(a.ler().jogadores.bia.estado.stats.colheitas, 0);
  assert.deepEqual(a.amigos('ana'), ['bia']);
  assert.deepEqual(abrir(dir, relogio).amigos('ana'), ['bia'], 'vale depois de religar o servidor');
  relogio.t = T0 + 31 * R.DIA;
  assert.deepEqual(a.amigos('ana'), [], 'parou há mais de 30 dias');
  // virada normal, de uma temporada pra outra
  semear(dir, { numero: 3, inicio: T0, fim: FIM });
  const n = JSON.parse(fs.readFileSync(arq, 'utf8')); n.jogadores.bia.estado.stats.colheitas = 5; n.jogadores.bia.estado.visto = FIM - R.DIA;
  fs.writeFileSync(arq, JSON.stringify(n));
  const b = abrir(dir, { t: FIM + 60e3 });
  assert.equal(b.ler().temporada.numero, 4);
  assert.deepEqual(b.amigos('ana'), ['bia']);
}));
