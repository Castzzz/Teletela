import test from 'node:test';
import assert from 'node:assert/strict';
import { criarComilanca, INTERVALO } from '../server/jogos/comilanca.js';
import { criarMotor, TETO, COMPRAS, MEDIDOR, MAX_LADO, PAGA, GIROS_BONUS } from '../public/comilanca-motor.js';
import { FichasStore } from '../server/jogos/fichas-store.js';

// Sorteio repetível (mulberry32), pra simulação e o teste não variarem.
function semente(n) {
  return () => { n |= 0; n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

function montar() {
  let agora = 1e12;
  const fichas = new FichasStore();
  const c = criarComilanca({ fichas, aleatorio: semente(7), agora: () => agora });
  function conectar(nome, accountId = nome) {
    const ouvintes = {};
    c.conectar({ on(ev, fn) { ouvintes[ev] = fn; } }, { name: nome, accessId: nome, accountId });
    return pedido => { let resposta; ouvintes.comilanca(pedido, r => { resposta = r; }); return resposta; };
  }
  return { conectar, fichas, passar: ms => { agora += ms; } };
}

test('giro cobra a aposta, paga o prêmio e devolve os eventos', () => {
  const { conectar, fichas, passar } = montar();
  const ana = conectar('Ana');
  assert.equal(conectar('Anon', null)({ acao: 'girar', aposta: 10 }).erro, 'Entre na sua conta pra jogar.');
  assert.ok(ana({ acao: 'girar', aposta: 7 }).erro, 'aposta fora da lista');
  let saldo = fichas.resumo('Ana').saldo;
  for (let i = 0; i < 30; i++) {
    const r = ana({ acao: 'girar', aposta: 10 });
    assert.ok(!r.erro, r.erro);
    assert.equal(r.carteira.saldo, saldo - 10 + r.premio);
    assert.equal(r.jogada.base.eventos[0].t, 'inicio');
    assert.equal(r.jogada.base.eventos.at(-1).t, 'fim');
    saldo = r.carteira.saldo;
    assert.equal(ana({ acao: 'girar', aposta: 10 }).erro, 'Calma, a turma ainda está comendo.');
    passar(INTERVALO);
  }
  fichas.mover('Ana', -fichas.resumo('Ana').saldo);
  assert.equal(ana({ acao: 'girar', aposta: 5 }).erro, 'Você não tem coins pra essa aposta.');
});

// Confere as regras em cada evento de uma jogada.
function conferir(j, aposta) {
  assert.ok(j.total <= TETO * aposta + 1e-6, 'passou do teto');
  for (const r of [j.base, ...j.bonus]) {
    const amigos = r.eventos[0].amigos;
    for (const [k, ev] of r.eventos.entries()) {
      if (ev.t === 'trocar') {
        const [a, b] = ev.posicoes;
        assert.equal(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), 1, 'troca só entre amigos encostados');
        assert.ok(['comer', 'atravessar'].includes(r.eventos[k + 1].t), 'troca sempre destrava alguém');
      }
      if (ev.t === 'comer' || ev.t === 'atravessar') assert.equal(Math.abs(ev.de[0] - ev.para[0]) + Math.abs(ev.de[1] - ev.para[1]), 1, 'anda uma casa');
      if (ev.t === 'comer') assert.ok(ev.simbolo.t !== 'gema' || ev.simbolo.cor === amigos[ev.amigo].cor, 'comeu pedra de outra cor');
    }
  }
}

test('motor: só come a cor dele, anda uma casa, troca só quando destrava e retorno ~94%', () => {
  const m = criarMotor({ aleatorio: semente(42) });
  let apostado = 0, ganho = 0;
  const vistos = new Set();
  for (let i = 0; i < 40000; i++) {
    const j = m.jogar(10);
    apostado += 10; ganho += Math.round(j.total);
    if (i < 600) { conferir(j, 10); for (const r of [j.base, ...j.bonus]) for (const ev of r.eventos) vistos.add(ev.t); }
  }
  for (const t of ['trocar', 'abrir', 'transformar', 'espantar', 'explodir', 'pipoca', 'atravessar', 'briga']) assert.ok(vistos.has(t), 'nunca apareceu: ' + t);
  const rtp = ganho / apostado;
  assert.ok(rtp > 0.8 && rtp < 1.1, 'retorno ' + rtp.toFixed(3));
});

test('quem paga mais anda primeiro', () => {
  const m = criarMotor({ aleatorio: semente(3) });
  for (let i = 0; i < 300; i++) {
    const r = m.rodada(10);
    const amigos = r.eventos[0].amigos, primeiro = r.eventos.find(ev => ev.t === 'comer');
    if (!primeiro) continue;
    // No começo todos estão no nível 1: ninguém que paga mais que o primeiro tinha o que comer.
    const valor = a => PAGA[a.cor][0];
    const grade = r.eventos[0].grade;
    const podia = a => [[0, -1], [1, 0], [0, 1], [-1, 0]].some(([dx, dy]) => {
      const s = grade[a.y + dy]?.[a.x + dx];
      return s && !amigos.some(b => b.x === a.x + dx && b.y === a.y + dy) && (s.t !== 'gema' || s.cor === a.cor);
    });
    for (const a of amigos) if (valor(a) > valor(amigos[primeiro.amigo])) assert.ok(!podia(a), 'andou fora da ordem');
  }
});

test('medidor enche um baú a cada ' + MEDIDOR + ' pedras e o baú vira 3 pedras em especiais', () => {
  const m = criarMotor({ aleatorio: semente(9) });
  let viu = 0;
  for (let i = 0; i < 400 && viu < 5; i++) {
    const r = m.rodada(10);
    let pedras = 0, cheios = 0;
    for (const ev of r.eventos) {
      if (ev.t === 'comer' && (ev.simbolo.t === 'gema' || ev.simbolo.t === 'curinga')) pedras++;
      // Com 3 baús esperando o medidor para; então é "pelo menos".
      if (ev.t === 'bau') { cheios++; assert.ok(pedras >= cheios * MEDIDOR); }
      if (ev.t === 'abrir') { viu++; assert.ok(ev.casas.length <= ev.baus * 3 && ev.casas.length > 0); assert.ok(ev.casas.every(([, , s]) => s.t !== 'gema')); }
    }
  }
  assert.ok(viu >= 5, 'baú quase nunca abre');
});

test('bomba aumenta a grade até 8×8 e o bônus guarda grade, níveis e medidor', () => {
  const m = criarMotor({ aleatorio: semente(8) });
  let cresceu = false, guardou = false;
  for (let i = 0; i < 4000 && !(cresceu && guardou); i++) {
    const j = m.jogar(10);
    for (const r of [j.base, ...j.bonus]) for (const ev of r.eventos) if (ev.t === 'explodir') { assert.ok(ev.lado <= MAX_LADO); cresceu ||= ev.lado > 6; }
    if (j.bonus.length) {
      const antes = j.base, depois = j.bonus[0].eventos[0];
      assert.equal(depois.lado, antes.lado);
      assert.deepEqual(depois.niveis, antes.niveis);
      assert.equal(depois.medidor, antes.medidor);
      guardou = true;
    }
  }
  assert.ok(cresceu && guardou);
});

test('compras cobram o preço e o bônus/super entram nos giros grátis', () => {
  for (const [modo, c] of Object.entries(COMPRAS)) {
    const { conectar, fichas, passar } = montar();
    const ana = conectar('Ana');
    fichas.pegar('Ana', 'Ana'); fichas.mover('Ana', 100000);
    const saldo = fichas.resumo('Ana').saldo;
    assert.ok(ana({ acao: 'comprar', modo, aposta: 7 }).erro);
    assert.ok(ana({ acao: 'comprar', modo: 'constructor', aposta: 10 }).erro);
    const r = ana({ acao: 'comprar', modo, aposta: 10 });
    assert.ok(!r.erro, r.erro);
    assert.equal(r.carteira.saldo, saldo - c.preco * 10 + r.premio);
    assert.equal(r.jogada.modo, modo);
    if (modo === 'bonus' || modo === 'super') assert.ok(r.jogada.bonus.length >= GIROS_BONUS);
    if (modo === 'grade' || modo === 'super') assert.equal(r.jogada.base.eventos[0].lado, MAX_LADO);
    if (modo === 'super') for (const g of r.jogada.bonus) assert.equal(g.eventos[0].lado, MAX_LADO);
    passar(INTERVALO);
    fichas.mover('Ana', c.preco * 10 - 1 - fichas.resumo('Ana').saldo);
    assert.equal(ana({ acao: 'comprar', modo, aposta: 10 }).erro, 'Você não tem coins pra essa aposta.');
  }
  // Nome antigo do bônus continua valendo.
  const { conectar, fichas } = montar();
  fichas.pegar('Ana', 'Ana'); fichas.mover('Ana', 5000);
  assert.ok(conectar('Ana')({ acao: 'comprar-bonus', aposta: 10 }).jogada.bonus.length >= GIROS_BONUS);
});

test('moeda MAX paga o que falta pro teto da jogada', () => {
  const sorteio = [['moeda', 1]];
  const sorteios = [];
  // Toda casa é moeda; o primeiro bilhete de cada moeda cai na MAX.
  const m = criarMotor({ sorteio, aleatorio: () => sorteios.shift() ?? 0.9999999 });
  const j = m.jogar(10);
  assert.equal(j.total, TETO * 10);
  const comidas = j.base.eventos.filter(ev => ev.t === 'comer');
  assert.equal(comidas.at(-1).total, TETO * 10);
});
