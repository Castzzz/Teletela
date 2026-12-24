import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PlacarStore, calcularPontos, pontuar, semanaDe } from '../server/jogos/placar-store.js';
import { FichasStore } from '../server/jogos/fichas-store.js';
import { criarMesas21 } from '../server/jogos/vinte-e-um.js';
import { criarCassino } from '../server/jogos/cassino.js';
import { usarClicker } from '../public/cassino-regras.js';

test('conta dos pontos: lucro + 5% do apostado + cassino, arredondado', () => {
  assert.equal(calcularPontos({ apostado: 1000, pago: 1500, cassino: 0 }), 550);
  assert.equal(calcularPontos({ apostado: 1000, pago: 0, cassino: 0 }), -950);
  assert.equal(calcularPontos({ apostado: 50, pago: 50, cassino: 0 }), 3, '2,5 arredonda pra cima');
  assert.equal(calcularPontos({ apostado: 1000, pago: 800, cassino: 300 }), 150);
  assert.equal(calcularPontos({ apostado: 0, pago: 0, cassino: 420 }), 420);
});

test('troca de semana zera segunda 00h de Brasília e mantém a temporada', () => {
  // Domingo 2026-11-29 23:59:59 em Brasília = segunda 2026-11-30 02:59:59 UTC
  let agora = Date.UTC(2026, 10, 30, 2, 59, 59);
  assert.equal(semanaDe(agora), '2026-11-23');

  const nomes = { ana: 'Ana', bia: 'Bia' };
  const placar = new PlacarStore('', { agora: () => agora, temporada: () => 1, nomeDe: k => nomes[k] });
  placar.registrarJogo('ana', 'vinte', 200, 400); // lucro +200, 5% = 10 -> 210 pts
  placar.registrarCassino('bia', 300);            // 300 pts

  assert.deepEqual(
    placar.ranking('semana', 'ana').map(p => [p.posicao, p.nome, p.pontos, p.voce]),
    [[1, 'Bia', 300, false], [2, 'Ana', 210, true]]
  );

  // Segunda 2026-11-30 00:00:00 em Brasília = 03:00:00 UTC
  agora = Date.UTC(2026, 10, 30, 3, 0, 0);
  assert.equal(semanaDe(agora), '2026-11-30');
  assert.deepEqual(placar.ranking('semana', 'ana'), [], 'semana nova começa vazia');
  assert.equal(placar.ranking('temporada', 'ana').length, 2, 'temporada continua igual');

  placar.registrarJogo('ana', 'roleta', 100, 200); // +105 na semana e na temporada
  assert.deepEqual(
    placar.ranking('semana', 'ana').map(p => [p.nome, p.pontos, p.apostado, p.lucro, p.cassino]),
    [['Ana', 105, 100, 100, 0]]
  );
  assert.deepEqual(
    placar.ranking('temporada', 'ana').map(p => [p.nome, p.pontos]),
    [['Ana', 315], ['Bia', 300]]
  );
});

test('troca de temporada zera o placar da temporada e persiste em disco', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'placar-'));
  let temp = 1;
  const agora = Date.UTC(2026, 11, 2, 15, 0, 0);
  try {
    const p1 = new PlacarStore(pasta, { agora: () => agora, temporada: () => temp, nomeDe: k => k });
    p1.registrarJogo('Ana', 'poker', 500, 800);
    p1.registrarCassino('Ana', 100);

    // Recarrega do disco na mesma temporada
    const p2 = new PlacarStore(pasta, { agora: () => agora, temporada: () => temp, nomeDe: k => k });
    assert.deepEqual(p2.ranking('temporada', 'Ana').map(x => [x.pontos, x.apostado, x.lucro, x.cassino]), [[425, 500, 300, 100]]);

    // Vira pra temporada 2: temporada zera, semana mantém e passa a usar a conta de três partes
    temp = 2;
    assert.deepEqual(p2.ranking('temporada', 'Ana'), []);
    assert.deepEqual(p2.ranking('semana', 'Ana')[0].partes, { renda: 1000, ganhos: 1000, sorte: 1000 });

    // Arquivo corrompido falha na carga
    fs.writeFileSync(path.join(pasta, 'placar.json'), JSON.stringify({ version: 99 }));
    assert.throws(() => new PlacarStore(pasta), /Placar inválido/);
  } finally {
    fs.rmSync(pasta, { recursive: true, force: true });
  }
});

test('top 20 inclui o próprio jogador no fim se estiver fora e filtra contas', () => {
  const contas = new Set(Array.from({ length: 25 }, (_, i) => `c${i + 1}`));
  const placar = new PlacarStore('', { contas: () => contas, nomeDe: k => k });
  for (let i = 1; i <= 25; i++) placar.registrarCassino(`c${i}`, (26 - i) * 10);
  placar.registrarCassino('sem-conta', 999999);

  const lista = placar.ranking('temporada', 'c25', 20);
  assert.equal(lista.length, 21);
  assert.equal(lista[0].nome, 'c1');
  assert.equal(lista[0].posicao, 1);
  assert.equal(lista.at(-1).nome, 'c25');
  assert.equal(lista.at(-1).posicao, 25);
  assert.equal(lista.at(-1).voce, true);
});

test('21 registra no placar e ranking-fichas aceita periodo (sem nada = carteira)', () => {
  const fichas = new FichasStore();
  const placar = new PlacarStore('', {
    temporada: () => 3,
    nomeDe: k => fichas.carteiras.get(k)?.nome || '',
  });
  const users = new Map(), sockets = new Map();
  const mesas = criarMesas21({
    channels: new Map([['geral', { users }]]),
    io: { sockets: { sockets } },
    novoBaralho: () => ['10♣', 'K♦', '10♠', '8♥'],
    fichas,
    placar,
    aoAcertar: (chave, jogo, apostado, pago) => placar.registrarJogo(chave, jogo, apostado, pago),
  });
  function conectar(id) {
    const ouvintes = {};
    let estado;
    const socket = { id, on(nome, fn) { ouvintes[nome] = fn; }, emit(_, dados) { estado = dados.mesa; } };
    sockets.set(id, socket);
    users.set(id, {});
    mesas.conectar(socket, { channelId: 'geral', name: id, accessId: id, accountId: id });
    return {
      jogar(acao, opcoes = {}) {
        let resposta;
        ouvintes['jogar-21']({ canal: 'geral', rodada: estado?.rodada, quantidade: estado?.pessoas.find(p => p.id === id)?.cartas.length, acao, ...opcoes }, r => { resposta = r; });
        return resposta;
      },
      ranking(pedido) {
        let r;
        if (pedido === undefined) ouvintes['ranking-fichas'](x => { r = x; });
        else ouvintes['ranking-fichas'](pedido, x => { r = x; });
        return r;
      },
    };
  }

  const ana = conectar('Ana');
  const bia = conectar('Bia');
  ana.jogar('criar', { modo: 'banca' });
  ana.jogar('iniciar', { pilha: [100] });
  ana.jogar('parar'); // Ana ganha 200 -> lucro +100: a única com ganho e com prêmio

  const temp = ana.ranking({ periodo: 'temporada' });
  assert.equal(temp.periodo, 'temporada');
  assert.equal(temp.temporada, 3);
  assert.deepEqual(temp.lista.map(p => [p.nome, p.pontos, p.apostado, p.lucro, p.cassino]), [['Ana', 2000, 100, 100, 0]]);
  assert.equal(temp.podio, null);
  assert.ok(!JSON.stringify(temp).includes('"chave"'), 'o id da conta não sai do servidor');

  const sem = bia.ranking({ periodo: 'semana' });
  assert.equal(sem.periodo, 'semana');
  assert.equal(sem.lista[0].nome, 'Ana');

  // Sem payload continua devolvendo a carteira (compatibilidade)
  const legado = bia.ranking();
  assert.equal(legado.periodo, 'carteira');
  assert.deepEqual(legado.lista.map(p => [p.nome, p.saldo]), [['Ana', 1100], ['Bia', 1000]]);
});

test('Seu cassino registra renda no placar mas ignora venda de máquina', (t) => {
  // cassino antigo (máquinas em coins); com o clicker as máquinas não dão coin
  usarClicker(false);
  t.after(() => usarClicker(true));
  let agora = Date.UTC(2026, 11, 2, 12, 0, 0);
  const fichas = new FichasStore('', () => agora, () => null, { inicial: 5000 });
  const placar = new PlacarStore('', { agora: () => agora, nomeDe: k => fichas.carteiras.get(k)?.nome || '' });
  const cassino = criarCassino({
    io: { sockets: { sockets: new Map() } },
    fichas,
    agora: () => agora,
    aoGanhar: (chave, valor) => placar.registrarCassino(chave, valor),
  });
  const ouvintes = {};
  const socket = { id: 's1', on(nome, fn) { ouvintes[nome] = fn; }, emit() {} };
  cassino.conectar(socket, { name: 'Ana', accessId: 'ana', accountId: 'ana' });
  const pedir = p => { let r; ouvintes.cassino(p, x => { r = x; }); return r; };

  pedir({ acao: 'maquina', id: 'caca' }); // compra máquina (gasto)
  agora += 2 * 3600e3; // 2 horas de produção
  const col = pedir({ acao: 'coletar' });
  assert.ok(col.resultado.valor > 0);
  const pontosAposColeta = placar.ranking('temporada', 'ana')[0].cassino;
  assert.equal(pontosAposColeta, col.resultado.valor);

  // Vender máquina devolve coins pra carteira mas NÃO soma no placar
  const venda = pedir({ acao: 'venderMaquina', id: 'caca' });
  assert.ok(venda.resultado.valor > 0);
  assert.equal(placar.ranking('temporada', 'ana')[0].cassino, pontosAposColeta);
  cassino.parar();
});

test('temporada 2 em diante: três partes de até 1.000, só rodada vencida conta e a raiz freia o volume', () => {
  const placar = new PlacarStore('', { temporada: () => 2, nomeDe: k => k });
  placar.registrarCassino('fazenda', 4000);
  placar.registrarCassino('mesa', 1000);
  placar.registrarJogo('mesa', 'roleta', 100, 500);   // venceu: +400
  placar.registrarJogo('mesa', 'roleta', 5000, 0);    // perdeu: não desconta
  placar.registrarJogo('fazenda', 'roleta', 100, 200); // +100, um quarto do outro
  placar.registrarJogo('esperto', 'roleta', 9000, 8900); // cobriu a mesa toda: sem lucro, sem ponto
  assert.deepEqual(placar.ranking('temporada', 'mesa').map(p => [p.nome, p.partes, p.pontos]), [
    ['mesa', { renda: 500, ganhos: 1000, sorte: 1000 }, 2500],
    ['fazenda', { renda: 1000, ganhos: 500, sorte: 632 }, 2132],
    ['esperto', { renda: 0, ganhos: 0, sorte: 0 }, 0],
  ]);
  // sorte é quantas vezes a aposta voltou: a carteira cheia não ganha da aposta pequena com mais sorte
  placar.registrarJogo('mesa', 'roleta', 10_000_000, 20_000_000);
  placar.registrarJogo('fazenda', 'portais', 100, 1250);
  placar.registrarJogo('esperto', 'portais', 5, 5000);        // abaixo da aposta mínima
  placar.registrarJogo('esperto', 'comilanca', 0, 9000);      // giro de presente
  placar.registrarJogo('esperto', 'xadrez-bot', 100, 100e6);  // Chefão: ganhos sim, sorte não
  const de = nome => placar.ranking().find(p => p.nome === nome);
  assert.deepEqual([de('mesa').sorte, de('fazenda').sorte, de('esperto').sorte], [500, 1250, 0]);
  assert.equal(de('fazenda').partes.sorte, 1000);
  assert.equal(de('esperto').ganhos, 4995 + 9000 + 100e6 - 100);
  assert.deepEqual(pontuar([]), []);
});

test('virada: a temporada 1 premia pela conta antiga, o pódio não muda mais e a coroa passa adiante', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'podio-'));
  let temp = 1, contas = new Set(['gira', 'lucra', 'planta', 'pouco']);
  const abrir = () => new PlacarStore(pasta, { temporada: () => temp, contas: () => contas, nomeDe: k => k.toUpperCase() });
  try {
    let p = abrir();
    p.registrarJogo('gira', 'vinte', 100_000, 99_000); // -1.000 + 5.000 dos 5%
    p.registrarJogo('lucra', 'vinte', 1000, 4000);     // +3.000 + 50
    p.registrarCassino('planta', 2000);
    p.registrarCassino('pouco', 10);
    p.registrarCassino('apagada', 99_999);
    assert.equal(p.premiar(1), false, 'a temporada ainda está rolando');
    assert.deepEqual([p.medalhas('gira'), p.campeao], [[], null]);
    temp = 2;
    assert.equal(p.premiar(2), true);
    assert.equal(p.campeao, 'gira');
    assert.deepEqual(p.medalhas('gira'), [{ temporada: 1, lugar: 1 }, { temporada: 1, lugar: 0 }]);
    assert.deepEqual(p.medalhas('pouco'), [{ temporada: 1, lugar: 0 }], 'fora do pódio, mas esteve no começo');
    assert.deepEqual(p.medalhas('apagada'), []);
    assert.deepEqual(p.podioPassado(), { temporada: 1, nomes: [{ lugar: 1, nome: 'GIRA' }, { lugar: 2, nome: 'LUCRA' }, { lugar: 3, nome: 'PLANTA' }] });
    p = abrir();
    assert.equal(p.premiar(2), false, 'reiniciar não premia de novo');
    assert.equal(p.campeao, 'gira');
    p.registrarJogo('lucra', 'vinte', 10, 500);
    temp = 3; p.premiar(3);
    assert.equal(p.campeao, 'lucra');
    assert.deepEqual(p.medalhas('lucra'), [{ temporada: 2, lugar: 1 }, { temporada: 1, lugar: 2 }, { temporada: 1, lugar: 0 }]);
    assert.deepEqual(p.medalhas('gira').length, 2, 'as antigas ficam pra sempre, e a 2 não dá medalha por participar');
    temp = 4; p.premiar(4);
    assert.equal(p.campeao, null, 'temporada sem ninguém não tem campeão');
    contas = new Set(['gira']); temp = 2;
    assert.deepEqual(p.podioPassado().nomes, [{ lugar: 1, nome: 'GIRA' }], 'conta apagada some do pódio');
  } finally { fs.rmSync(pasta, { recursive: true, force: true }); }
});
