// Coins em jogo quando a temporada vira ou o servidor fecha, e a mesma conta em duas janelas.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FichasStore } from '../server/jogos/fichas-store.js';
import { BancaStore } from '../server/jogos/banca-store.js';
import { PlacarStore } from '../server/jogos/placar-store.js';
import { criarMesas21 } from '../server/jogos/vinte-e-um.js';
import { criarMesasPoker } from '../server/jogos/poker.js';
import { criarMesasRoleta } from '../server/jogos/roleta.js';
import { criarAviaozinho } from '../server/jogos/aviaozinho.js';
import { criarMesasBacara } from '../server/jogos/bacara.js';
import { criarMesasDados } from '../server/jogos/dados.js';
import { criarMesasCavalos } from '../server/jogos/cavalos.js';
import { criarMesasXadrez } from '../server/jogos/xadrez.js';
import { criarApostas } from '../server/jogos/apostas.js';
import { criarCassino } from '../server/jogos/cassino.js';

function mundo() {
  const channels = new Map([['g', { users: new Map() }]]), sockets = new Map();
  let t = 1e6;
  const timers = new Set();
  const relogio = { setTimeout: (fn, ms) => { const x = { fn, em: t + ms }; timers.add(x); return x; }, clearTimeout: x => timers.delete(x) };
  const fichas = new FichasStore(), placar = new PlacarStore('', { temporada: () => 2, nomeDe: k => k });
  const deps = { io: { sockets: { sockets }, to: () => ({ emit() {} }) }, channels, fichas, lucroBanca: new BancaStore(), relogio, agora: () => t,
    aoAcertar: (...a) => placar.registrarJogo(...a) };
  function entrar(jogo, ev, id, conta = id, saldo = 10000) {
    const ouvintes = new Map(), socket = { id, on: (e, f) => ouvintes.set(e, f), emit() {} };
    const user = { name: conta, channelId: 'g', accountId: conta, accessId: conta };
    sockets.set(id, socket); channels.get('g').users.set(id, user); jogo.conectar(socket, user);
    fichas.pegar(conta, conta).saldo = saldo;
    return d => { let r; ouvintes.get(ev)({ canal: 'g', ...d }, x => { r = x; }); return r; };
  }
  const passar = ms => { t += ms; for (const x of [...timers]) if (x.em <= t && timers.delete(x)) x.fn(); };
  return { deps, fichas, placar, entrar, passar, saldo: c => fichas.pegar(c, c).saldo };
}
const certo = r => { assert.equal(r?.erro, undefined); return r; };

const CASAS = [['roleta', criarMesasRoleta, 'vermelho', 'preto'], ['bacara', criarMesasBacara, 'jogador', 'banca']];
for (const [nome, criar, um, outro] of CASAS) {
  test(`${nome}: a mesma conta não aposta por duas janelas na mesma rodada`, () => {
    const m = mundo(), jogo = criar(m.deps);
    const a = m.entrar(jogo, 'jogar-' + nome, 's1', 'Ana'), b = m.entrar(jogo, 'jogar-' + nome, 's2', 'Ana'), c = m.entrar(jogo, 'jogar-' + nome, 's3', 'Bia');
    const rodada = () => a({ acao: 'ver' }).mesa?.rodada;
    certo(a({ acao: 'apostar', alvo: um, valor: 1000, rodada: rodada() }));
    assert.match(b({ acao: 'apostar', alvo: outro, valor: 1000, rodada: rodada() }).erro, /outra janela/);
    certo(c({ acao: 'apostar', alvo: outro, valor: 1000, rodada: rodada() }));
    a({ acao: 'limpar', rodada: rodada() });
    certo(b({ acao: 'apostar', alvo: outro, valor: 1000, rodada: rodada() })); // tirou de lá, pode pôr aqui
    assert.equal(m.saldo('Ana'), 9000);
  });
}

test('casas: aposta aberta ou rodada rolando volta inteira pra carteira, uma vez só', () => {
  for (const [nome, criar, alvo] of [...CASAS, ['dados', criarMesasDados], ['cavalos', criarMesasCavalos]]) for (const rolando of [false, true]) {
    const m = mundo(), jogo = criar(m.deps), a = m.entrar(jogo, 'jogar-' + nome, 's1', 'Ana');
    const rodada = () => a({ acao: 'ver' }).mesa?.rodada;
    const casa = alvo || [...Array(40).keys()].flatMap(i => [i, 'v' + i, 'c' + i, 'par', 'sete', 'baixo', 'menos', 'alto', 'mais'].filter(x => x !== undefined))
      .find(x => !a({ acao: 'apostar', alvo: x, valor: 5, rodada: rodada() }).erro);
    assert.notEqual(casa, undefined, nome + ': achou uma casa');
    certo(a({ acao: 'apostar', alvo: casa, valor: 1000, rodada: rodada() }));
    if (rolando) { certo(a({ acao: 'pronto', rodada: rodada() })); assert.notEqual(a({ acao: 'ver' }).mesa.fase, 'apostando', nome); }
    jogo.encerrarRodadas(); jogo.encerrarRodadas();
    assert.equal(m.saldo('Ana'), 10000, `${nome}, rolando: ${rolando}`);
    for (let i = 0; i < 5; i++) m.passar(60e3);
    assert.equal(m.saldo('Ana'), 10000, nome + ': o relógio antigo não paga depois');
    assert.equal(a({ acao: 'ver' }).mesa?.fase ?? 'espera', 'espera');
  }
});

test('aviãozinho: no ar, volta a aposta de quem ainda não sacou', () => {
  const m = mundo(), jogo = criarAviaozinho({ ...m.deps, sortear: () => 0.99 });
  const a = m.entrar(jogo, 'jogar-aviaozinho', 's1', 'Ana'), b = m.entrar(jogo, 'jogar-aviaozinho', 's2', 'Bia');
  certo(a({ acao: 'apostar', valor: 1000, rodada: a({ acao: 'ver' }).mesa?.rodada }));
  certo(b({ acao: 'apostar', valor: 1000, rodada: b({ acao: 'ver' }).mesa.rodada }));
  jogo.encerrarRodadas();
  assert.deepEqual([m.saldo('Ana'), m.saldo('Bia')], [10000, 10000]);
});

test('21: rodada no meio volta a aposta, e entre amigos não conta pro ranking', () => {
  for (const modo of ['amigos', 'banca']) {
    // 10 e 9 pra um, 10 e 8 pro outro: ninguém tem 21 de cara
    const m = mundo(), jogo = criarMesas21({ ...m.deps, novoBaralho: () => Array.from({ length: 40 }, (_, i) => (i % 2 ? '9♠' : 'K♠')) });
    const a = m.entrar(jogo, 'jogar-21', 's1', 'Ana'), b = m.entrar(jogo, 'jogar-21', 's2', 'Bia');
    const ver = () => a({ acao: 'ver' }).mesa;
    certo(a({ acao: 'criar', modo })); certo(b({ acao: 'entrar', mesa: 1, rodada: ver().rodada }));
    const comecar = () => { for (const p of [a, b]) certo(p({ acao: 'iniciar', pilha: [1000], rodada: ver().rodada })); assert.equal(ver().fase, 'jogando'); };
    comecar();
    if (modo === 'banca') { certo(a({ acao: 'dobrar', rodada: ver().rodada, quantidade: 2 })); assert.equal(m.saldo('Ana'), 8000); }
    jogo.encerrarRodadas(); jogo.encerrarRodadas();
    assert.deepEqual([m.saldo('Ana'), m.saldo('Bia'), ver().fase], [10000, 10000, 'espera'], modo);
    if (modo === 'banca') continue;
    comecar();
    certo(b({ acao: 'sair', rodada: ver().rodada }));
    assert.equal(m.saldo('Ana'), 11000);
    assert.equal(m.placar.ranking().find(x => x.nome === 'Ana').ganhos, 0);
  }
});

test('poker: a mão para e cada um recebe o que pôs; sem coins não dá pra aumentar', () => {
  const m = mundo(), jogo = criarMesasPoker(m.deps);
  const p = { Ana: m.entrar(jogo, 'jogar-poker', 's1', 'Ana', 1000), Bia: m.entrar(jogo, 'jogar-poker', 's2', 'Bia', 1000) };
  const ver = () => p.Ana({ acao: 'ver' }).mesa;
  const jogar = (q, acao, extra = {}) => p[q]({ acao, passo: ver()?.passo, ...extra });
  certo(jogar('Ana', 'sentar', { valor: 1000 })); certo(jogar('Bia', 'sentar', { valor: 1000 })); certo(jogar('Ana', 'comecar'));
  const vez = ver().lugares[ver().vez].nome, guardado = m.fichas.pegar(vez).saldo;
  m.fichas.pegar(vez).saldo = 0; // gastou tudo em outro jogo no meio da mão
  assert.ok(jogar(vez, 'aumentar', { valor: 1000 }).erro);
  assert.equal(ver().apostaAtual ?? 10, 10, 'a mesa continua cobrando só o big blind');
  m.fichas.pegar(vez).saldo = guardado;
  jogo.encerrarRodadas(); jogo.encerrarRodadas();
  assert.deepEqual([m.saldo('Ana'), m.saldo('Bia'), ver().fase], [1000, 1000, 'espera']);
  certo(jogar('Ana', 'voltar')); // a próxima mão sai normal
  assert.equal(ver().fase, 'jogando');
});

test('xadrez: mesma conta nos dois lados não joga; partida valendo e Chefão devolvem', () => {
  const m = mundo(), jogo = criarMesasXadrez({ ...m.deps, bolaoAberto: () => true });
  const a = m.entrar(jogo, 'jogar-xadrez', 's1', 'Ana'), a2 = m.entrar(jogo, 'jogar-xadrez', 's2', 'Ana'), b = m.entrar(jogo, 'jogar-xadrez', 's3', 'Bia');
  certo(a({ acao: 'configurar', aposta: 0 })); certo(a({ acao: 'sentar', cor: 'w', aposta: 0 }));
  assert.match(a2({ acao: 'sentar', cor: 'b', aposta: 0 }).erro, /outro lado/);
  certo(a({ acao: 'configurar', aposta: 5000 })); certo(b({ acao: 'sentar', cor: 'b', aposta: 5000 }));
  assert.equal(a({ acao: 'ver' }).mesa.fase, 'jogando');
  assert.deepEqual([m.saldo('Ana'), m.saldo('Bia')], [5000, 5000]);
  certo(b({ acao: 'iniciar-bot', valendo: true, cor: 'w' }));
  jogo.encerrarRodadas(); jogo.encerrarRodadas();
  assert.deepEqual([m.saldo('Ana'), m.saldo('Bia')], [10000, 10000]);
});

test('ranking: aposta da call e 21 entre amigos não contam; poker e xadrez contam', () => {
  const placar = new PlacarStore('', { temporada: () => 2, nomeDe: k => k });
  for (const jogo of ['apostas', 'vinte-amigos', 'xadrez-palpite']) placar.registrarJogo('Ana', jogo, 5, 50005);
  assert.deepEqual([placar.ranking()[0].ganhos, placar.ranking()[0].sorte, placar.ranking()[0].apostado], [0, 0, 15]);
  for (const jogo of ['poker', 'xadrez', 'vinte']) placar.registrarJogo('Ana', jogo, 100, 300);
  assert.deepEqual([placar.ranking()[0].ganhos, placar.ranking()[0].sorte], [600, 300]);
});

test('virada: aposta da call aberta não leva coins da temporada velha pra nova', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rodadas-'));
  try {
    let t = Date.UTC(2027, 1, 10);
    const m = mundo(), agora = () => t;
    const abrir = () => {
      const fichas = new FichasStore(dir, agora, () => null, { inicial: 5000 });
      const apostas = criarApostas({ ...m.deps, fichas, diretorio: dir, agora });
      const cassino = criarCassino({ io: {}, fichas, diretorio: dir, agora, relancamento: '5.2.0', antesDeVirar: () => apostas.encerrarTodas() });
      cassino.parar();
      return { fichas, apostas, cassino };
    };
    let s = abrir();
    const a = m.entrar(s.apostas, 'aposta', 's1', 'Ana');
    s.fichas.pegar('Ana', 'Ana').saldo = 500000;
    a({ acao: 'criar', titulo: 'Quem ganha?', opcoes: ['Ana', 'Bia'], segundos: 1800 });
    const id = a({ acao: 'ver' }).aposta.id;
    certo(a({ acao: 'palpitar', id, opcao: 'o1', valor: 500000 }));
    assert.equal(s.fichas.pegar('Ana').saldo, 0);
    s.cassino.gravar();
    t = Date.UTC(2027, 3, 1, 7); // o servidor volta já na temporada nova
    s = abrir();
    assert.ok(s.cassino.temporada().numero > 1);
    assert.equal(s.fichas.pegar('Ana').saldo, 5000);
    const a2 = m.entrar(s.apostas, 'aposta', 's2', 'Ana');
    assert.ok(a2({ acao: 'cancelar', id }).erro);
    assert.equal(s.fichas.pegar('Ana').saldo, 5000);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
