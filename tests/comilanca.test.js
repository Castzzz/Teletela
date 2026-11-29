import test from 'node:test';
import assert from 'node:assert/strict';
import { criarComilanca, INTERVALO } from '../comilanca.js';
import { criarMotor, TETO, FAIXAS_BONUS, sortearPremioBonus } from '../public/comilanca-motor.js';
import { FichasStore } from '../fichas-store.js';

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

test('amigo termina a trilha mesmo quando outro já tem pedra ao alcance', () => {
  const { eventos } = criarMotor({ aleatorio: semente(42) }).rodada(10);
  const passos = eventos.filter(ev => ev.t === 'comer').slice(0, 3);
  assert.deepEqual(passos.map(ev => ev.amigo), [0, 0, 2]);
  assert.deepEqual(passos[0].para, passos[1].de);
});

// Um símbolo inerte isola as casas da trilha neste tabuleiro de teste.
function rodadaMontada(casas, bonus) {
  const sorteios = [];
  for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
    const t = casas[x + ',' + y];
    if (t === 'vermelho') sorteios.push(0, 0);
    else if (typeof t === 'number') sorteios.push(.8, t);
    else sorteios.push(t === 'prisma' ? .3 : t === 'trevo' ? .6 : .999);
  }
  // Vermelho em (1,1); os outros três no fim da última linha.
  sorteios.push(7.5 / 36, .999, .999, .999);
  const sorteio = [['gema', .25], ['prisma', .25], ['trevo', .25], ['moeda', .125], ['inerte', .125]];
  return criarMotor({ sorteio, aleatorio: () => sorteios.shift() ?? .999 }).rodada(10, bonus);
}

test('a moeda paga o valor gravado vezes a aposta apenas ao ser recolhida', () => {
  const bilhetes = [[0, 2], [.81, 5], [.96, 10], [.994, 25], [.999, 50], [.9999, 100], [.999999, 500]];
  for (const [bilhete, vezes] of bilhetes) {
    const bonus = { lado: 6, niveis: { vermelho: 6, verde: 4, azul: 3, roxo: 0 } };
    for (const estado of [null, bonus]) {
      const r = rodadaMontada({ '1,0': bilhete, '0,5': bilhete }, estado);
      const coletas = r.eventos.filter(ev => ev.simbolo?.t === 'moeda');
      assert.equal(coletas.length, 1);
      assert.equal(coletas[0].simbolo.multiplicador, vezes);
      assert.equal(r.ganho, 10 * vezes);
    }
  }
});

test('volta à bifurcação e paga uma vez por pedra', () => {
  const r = rodadaMontada({ '1,0': 'vermelho', '2,1': 'vermelho', '3,1': 'vermelho' });
  const caminho = r.eventos.filter(ev => ['voltar', 'comer'].includes(ev.t));
  assert.deepEqual(caminho.map(ev => [ev.t, ev.para]), [
    ['comer', [1, 0]], ['voltar', [1, 1]], ['comer', [2, 1]], ['comer', [3, 1]],
  ]);
  assert.equal(r.ganho, Math.round(100 * caminho.reduce((s, ev) => s + (ev.valor ?? 0), 0)) / 100);
});

test('prisma melhora as quatro cores respeitando o máximo e vale já na próxima pedra', () => {
  const niveis = { vermelho: 0, azul: 6, verde: 4, roxo: 1 };
  const r = rodadaMontada({ '1,0': 'prisma', '2,0': 'vermelho' }, { lado: 6, niveis });
  assert.deepEqual(r.niveis, { vermelho: 1, azul: 6, verde: 5, roxo: 2 });
  assert.deepEqual(r.eventos.find(ev => ev.t === 'prisma').niveis, r.niveis);
  assert.equal(r.ganho, Math.round(criarMotor().valor(1) * 10 * 100) / 100);
});

test('motor: amigo só come a cor dele, troca só quando destrava e o retorno fica perto de 95%', () => {
  const m = criarMotor({ aleatorio: semente(42) });
  let apostado = 0, ganho = 0, trocas = 0;
  for (let i = 0; i < 60000; i++) {
    const j = m.jogar(10);
    apostado += 10; ganho += Math.round(j.total);
    assert.ok(j.total <= TETO * 10);
    if (i < 300) for (const r of [j.base, ...j.bonus]) {
      const amigos = r.eventos[0].amigos;
      for (const [k, ev] of r.eventos.entries()) {
        if (ev.t === 'trocar') {
          trocas++;
          const [a, b] = ev.posicoes;
          assert.equal(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]), 1, 'troca só entre amigos encostados');
          assert.equal(r.eventos[k + 1].t, 'comer', 'troca sempre destrava alguém');
        }
        if (ev.t !== 'comer') continue;
        const cor = amigos[ev.amigo].cor;
        assert.ok(ev.simbolo.t !== 'gema' || ev.simbolo.cor === cor, 'comeu pedra de outra cor');
        assert.equal(Math.abs(ev.de[0] - ev.para[0]) + Math.abs(ev.de[1] - ev.para[1]), 1, 'anda uma casa');
      }
    }
  }
  assert.ok(trocas > 0, 'nenhuma troca em 300 jogadas');
  const rtp = ganho / apostado;
  assert.ok(rtp > 0.85 && rtp < 1.05, 'retorno ' + rtp.toFixed(3));
});

test('só trevos recolhidos contam para os giros grátis', () => {
  const casas = { '0,5': 'trevo', '0,4': 'trevo', '0,3': 'trevo' };
  assert.equal(rodadaMontada(casas).giros, 0);
  Object.assign(casas, { '1,0': 'trevo', '2,1': 'trevo' });
  assert.equal(rodadaMontada(casas).giros, 0);
  casas['3,1'] = 'trevo';
  assert.equal(rodadaMontada(casas).giros, 6);
  assert.equal(rodadaMontada(casas, { lado: 6, niveis: { vermelho: 0, verde: 0, azul: 0, roxo: 0 } }).giros, 3);
});

test('bônus custa dez apostas e inclui a coleta e o prêmio da entrada', () => {
  for (const aposta of [5, 10, 25, 50, 100]) {
    const { conectar, fichas, passar } = montar();
    const ana = conectar('Ana');
    const saldo = fichas.resumo('Ana').saldo;
    const pedido = { acao: 'comprar-bonus', aposta, custo: 1 };
    assert.ok(ana({ ...pedido, aposta: 7 }).erro);
    const r = ana(pedido);
    const eventos = r.jogada.base.eventos;
    assert.equal(eventos[0].grade.flat().filter(s => s?.t === 'trevo').length, 3);
    assert.ok(eventos.filter(ev => ev.simbolo?.t === 'trevo').length >= 3);
    assert.equal(eventos.at(-1).giros, 6);
    assert.ok(r.jogada.bonus.length >= 6);
    const total = [r.jogada.base, ...r.jogada.bonus].reduce((v, giro) => v + giro.eventos.at(-1).ganho, 0);
    assert.equal(r.premio, Math.round(Math.min(TETO * aposta, total)));
    assert.equal(r.carteira.saldo, saldo - 10 * aposta + r.premio);
    assert.ok(ana(pedido).erro);
    passar(INTERVALO);
    fichas.mover('Ana', 10 * aposta - 1 - r.carteira.saldo);
    assert.ok(ana(pedido).erro);
  }
});

test('bônus comprado segue as faixas de prêmio, fecha a conta das pedras e respeita o teto', () => {
  const aleatorio = semente(11), preco = 1000, contagem = FAIXAS_BONUS.map(() => 0);
  let soma = 0;
  const n = 200000;
  for (let i = 0; i < n; i++) {
    const v = sortearPremioBonus(100, aleatorio);
    soma += v;
    const k = FAIXAS_BONUS.findIndex(([, de, ate]) => v >= Math.ceil(de * preco) && v <= Math.floor(ate * preco));
    assert.ok(k >= 0, `prêmio ${v} fora das faixas`);
    contagem[k]++;
  }
  // As faixas comuns batem com a chance pedida; o retorno fica perto de 95%.
  for (const k of [1, 2, 3, 4]) assert.ok(Math.abs(contagem[k] / n - FAIXAS_BONUS[k][0]) < 0.005);
  assert.ok(soma / n / preco > 0.92 && soma / n / preco < 1);
  const motor = criarMotor({ aleatorio: semente(5) });
  for (let i = 0; i < 40; i++) {
    const j = motor.comprarBonus(10);
    const total = [j.base, ...j.bonus].reduce((t, r) => t + r.eventos.at(-1).ganho, 0);
    assert.ok(Math.abs(total - j.total) < 1e-6 && Number.isInteger(j.total) && j.total <= TETO * 10);
    for (const r of [j.base, ...j.bonus]) for (const ev of r.eventos) if (ev.t === 'comer' && ev.simbolo.t === 'moeda') assert.equal(ev.valor, 10 * ev.simbolo.multiplicador);
  }
});
