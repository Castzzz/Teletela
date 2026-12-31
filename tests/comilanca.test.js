import test from 'node:test';
import assert from 'node:assert/strict';
import { criarComilanca, INTERVALO, BUGADO, PITY_SECOS } from '../server/jogos/comilanca.js';
import { criarMotor, melhorVizinho, CORES, TETO, COMPRAS, MEDIDOR, MAX_LADO, MAX_BAUS, MAX_NIVEL, PAGA, GIROS_BONUS, PERFIS, SAIDEIRA, TREVOS_BONUS } from '../public/comilanca-motor.js';
import { FichasStore } from '../server/jogos/fichas-store.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Sorteio repetível (mulberry32), pra simulação e o teste não variarem.
function semente(n) {
  return () => { n |= 0; n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

function montar(aoApostar) {
  let agora = 1e12;
  const fichas = new FichasStore();
  const c = criarComilanca({ fichas, aleatorio: semente(7), agora: () => agora, aoApostar });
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
  let apostado = 0, ganho = 0, secos = 0;
  const vistos = new Set();
  for (let i = 0; i < 40000; i++) {
    const j = m.jogar(10, 'girar', { semMorto: secos >= PITY_SECOS });
    const g = Math.round(j.total);
    secos = g === 0 ? secos + 1 : 0;
    apostado += 10; ganho += g;
    if (i < 600) { conferir(j, 10); for (const r of [j.base, ...j.bonus]) for (const ev of r.eventos) vistos.add(ev.t); }
  }
  for (const t of ['trocar', 'abrir', 'transformar', 'espantar', 'explodir', 'pipoca', 'atravessar', 'briga']) assert.ok(vistos.has(t), 'nunca apareceu: ' + t);
  const rtp = ganho / apostado;
  assert.ok(rtp > 0.8 && rtp < 1.05, 'retorno ' + rtp.toFixed(3));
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
      if ((ev.t === 'comer' || ev.t === 'urubu_anda') && ev.simbolo && (ev.simbolo.t === 'gema' || ev.simbolo.t === 'curinga')) pedras++;
      if (ev.t === 'trem' && ev.chegada?.simbolo && (ev.chegada.simbolo.t === 'gema' || ev.chegada.simbolo.t === 'curinga')) pedras++;
      // Um 4º+ trevo na rodada base emite 'bau' com motivo: 'trevo' (sem depender do medidor).
      if (ev.t === 'bau' && ev.motivo !== 'trevo') { cheios++; assert.ok(pedras >= cheios * MEDIDOR); }
      if (ev.t === 'abrir') { viu++; assert.ok(ev.casas.length <= ev.baus * 3 && ev.casas.length > 0); assert.ok(ev.casas.every(([, , s]) => s.t !== 'gema')); }
    }
  }
  assert.ok(viu >= 5, 'baú quase nunca abre');
});

test('bomba aumenta a grade até 8×8 e o bônus guarda grade, níveis e medidor', () => {
  const m = criarMotor({ aleatorio: semente(8) });
  let cresceu = false, guardou = false;
  for (let i = 0; i < 20000 && !(cresceu && guardou); i++) {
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

test('bônus e super comprados pagam tudo dentro das jogadas com vantagem da banca e Super > Bônus', () => {
  const motor = criarMotor({ aleatorio: semente(171) });
  const aposta = 10;
  const rodar = (modo, n) => {
    const custo = COMPRAS[modo].preco * aposta;
    let soma = 0;
    for (let i = 0; i < n; i++) {
      const jogada = motor.jogar(aposta, modo);
      assert.ok(jogada.saideiras <= SAIDEIRA.max, 'saideira não pode passar do limite');
      assert.deepEqual(Object.values(jogada.base.eventos[0].niveis), [0, 0, 0, 0], 'a compra começa no nível 1');
      let total = 0;
      for (const rodada of [jogada.base, ...jogada.bonus]) {
        const fim = rodada.eventos.at(-1);
        assert.equal(fim.premioTrevos, undefined);
        const coletas = rodada.eventos.filter(e => e.t === 'comer' || e.t === 'briga' || e.t === 'trem' || e.t === 'urubu_anda' || (e.t === 'urubu_duelo' && e.vencedor === 'amigo') || e.t === 'jogo_moedas');
        const ganho = coletas.at(-1)?.total || 0;
        assert.equal(Math.round(ganho * 100), Math.round(rodada.ganho * 100));
        total = Math.round((total + rodada.ganho) * 100) / 100;
      }
      assert.equal(Math.round(jogada.total), Math.round(total));
      soma += jogada.total;
    }
    return soma / (n * custo);
  };
  const rtpBonus = rodar('bonus', 2000);
  const rtpSuper = rodar('super', 1500);
  assert.ok(rtpBonus > 0.85 && rtpBonus < 1.02, 'retorno do bônus ' + rtpBonus.toFixed(3));
  assert.ok(rtpSuper > 0.88 && rtpSuper < 1.03, 'retorno do super ' + rtpSuper.toFixed(3));
  assert.ok(rtpSuper > rtpBonus, `Super (${rtpSuper.toFixed(3)}) deve render mais que Bônus (${rtpBonus.toFixed(3)})`);
});

test('bônus e super esquentam: medalhas de +1 no começo, e quase toda compra devolve algo perto do preço', () => {
  const motor = criarMotor({ aleatorio: semente(612) });
  for (const [modo, n, nivelNoFim] of [['bonus', 700, 2.3], ['super', 500, 5.5]]) {
    const peso = (tabela, t) => tabela.find(([x]) => x === t)?.[1] ?? 0;
    assert.ok(peso(PERFIS[modo].esquenta.sorteio, 'nivel') > 0.006 && !peso(PERFIS[modo].sorteioBonus, 'nivel'), 'medalha solta só no começo');
    const custo = COMPRAS[modo].preco * 10, volta = [];
    let niveis = 0;
    for (let i = 0; i < n; i++) {
      const j = motor.jogar(10, modo);
      for (const linha of j.base.eventos[0].grade) for (const s of linha) if (s?.t === 'nivel' || s?.t === 'prisma') assert.equal(s.passos, 1);
      volta.push(j.total / custo);
      niveis += Object.values(j.bonus.at(-1).niveis).reduce((a, b) => a + b, 0) / 4 + 1;
    }
    volta.sort((a, b) => a - b);
    assert.ok(volta[0] > 0, modo + ' nunca devolve zero');
    assert.ok(volta[Math.floor(n * .1)] > 0.28, `${modo}: as 10% piores devolvem ${volta[Math.floor(n * .1)].toFixed(2)}`);
    assert.ok(volta[Math.floor(n * .5)] > 0.55, `${modo}: mediana ${volta[Math.floor(n * .5)].toFixed(2)}`);
    assert.ok(niveis / n > nivelNoFim, `${modo}: a turma termina no nível ${(niveis / n).toFixed(1)}`);
  }
});

test('fama dos caça-níqueis: cada giro avisa o custo', () => {
  const avisos = [];
  const { conectar } = montar((...a) => avisos.push(a));
  assert.ok(!conectar('Ana')({ acao: 'girar', aposta: 10 }).erro);
  assert.deepEqual(avisos, [['Ana', 'caca', 10]]);
});

test('paytable fixa (fator 1) em todos os modos, igual Pirots 2', () => {
  const motor = criarMotor({ aleatorio: semente(321) });
  for (const modo of ['girar', 'caca', 'pipoca', 'grade', 'bonus', 'super']) {
    const j = motor.jogar(10, modo);
    assert.equal(j.fator, 1, 'modo ' + modo + ' mudou a escala das pedras');
  }
});

test('dentro do bônus, cada trevo coletado dá +1 giro grátis', () => {
  const motor = criarMotor({ aleatorio: semente(99) });
  let viuExtra = false;
  for (let i = 0; i < 400 && !viuExtra; i++) {
    const j = motor.jogar(10, 'bonus');
    let extras = 0;
    for (const r of j.bonus) {
      const fim = r.eventos.at(-1);
      assert.equal(fim.giros, fim.trevos, 'no bônus cada trevo deve dar +1 giro');
      extras += fim.giros;
    }
    if (extras > 0) {
      assert.equal(j.bonus.length, Math.min(60, GIROS_BONUS + extras + j.saideiras));
      viuExtra = true;
    }
  }
  assert.ok(viuExtra, 'nenhum trevo apareceu no bônus');
});

test('giros secos não deixam espaços vazios na grade fora dos 4 amigos', () => {
  const motor = criarMotor({ aleatorio: semente(42) });
  for (let i = 0; i < 500; i++) {
    const j = motor.jogar(10, 'girar');
    const inicio = j.base.eventos[0];
    const posAmigos = new Set(inicio.amigos.map(a => `${a.x},${a.y}`));
    assert.equal(posAmigos.size, 4, 'devem existir 4 amigos em casas distintas');
    for (let y = 0; y < inicio.lado; y++) {
      for (let x = 0; x < inicio.lado; x++) {
        const celula = inicio.grade[y][x];
        if (posAmigos.has(`${x},${y}`)) assert.equal(celula, null);
        else assert.ok(celula !== null, `espaço vazio em (${x},${y}) no giro ${i}`);
      }
    }
  }
});

test('briga só ocorre entre amigos grudados, percorre caminho contínuo e não move quem ficou de fora', () => {
  const motor = criarMotor({ aleatorio: semente(123) });
  let viuDupla = 0, viuTrio = 0;
  for (let i = 0; i < 600; i++) {
    const j = motor.jogar(10, 'bonus');
    for (const r of [j.base, ...j.bonus]) {
      const pos = r.eventos[0].amigos.map(a => [a.x, a.y]);
      for (const ev of r.eventos) {
        if (ev.t === 'comer' || ev.t === 'voltar' || ev.t === 'atravessar' || ev.t === 'trem') pos[ev.amigo] = ev.para;
        else if (ev.t === 'trocar') { pos[ev.amigos[0]] = ev.posicoes[0]; pos[ev.amigos[1]] = ev.posicoes[1]; }
        else if (ev.t === 'espantar' || ev.t === 'explodir') ev.amigos.forEach((p, idx) => { pos[idx] = p; });
        else if (ev.t === 'urubu_fim' && ev.retorno) { for (const [idx, rx, ry] of ev.retorno) pos[idx] = [rx, ry]; }
        else if (ev.t === 'jogo_moedas' && ev.amigos) { ev.amigos.forEach((p, idx) => { pos[idx] = p; }); }
        else if (ev.t === 'briga') {
          assert.ok(ev.participantes.length >= 2, 'briga precisa de ao menos 2 amigos');
          if (ev.participantes.length === 2) viuDupla++; else viuTrio++;
          // Origem deve bater com a posição real dos participantes e formar grupo conexo.
          ev.participantes.forEach((idx, k) => assert.deepEqual(ev.origem[k], pos[idx], 'origem diferente da posição real'));
          const visit = new Set([0]), fila = [0];
          while (fila.length) {
            const u = fila.shift();
            for (let v = 0; v < ev.origem.length; v++) {
              if (!visit.has(v) && Math.abs(ev.origem[u][0] - ev.origem[v][0]) + Math.abs(ev.origem[u][1] - ev.origem[v][1]) === 1) {
                visit.add(v); fila.push(v);
              }
            }
          }
          assert.equal(visit.size, ev.origem.length, 'participantes da briga não estão grudados');
          // Caminho contínuo começando no grupo, sem atropelar amigos de fora.
          assert.deepEqual(ev.caminho[0], ev.origem[0], 'caminho deve começar no grupo');
          const foraPos = new Set(pos.map((p, idx) => (ev.participantes.includes(idx) ? null : p.join(','))).filter(Boolean));
          for (let k = 0; k < ev.caminho.length; k++) {
            assert.ok(!foraPos.has(ev.caminho[k].join(',')), 'briga atropelou amigo de fora');
            if (k > 0) {
              const d = Math.abs(ev.caminho[k][0] - ev.caminho[k - 1][0]) + Math.abs(ev.caminho[k][1] - ev.caminho[k - 1][1]);
              assert.equal(d, 1, 'briga deve andar de casa em casa');
            }
          }
          // Quem não participou continua exatamente na mesma casa.
          for (let idx = 0; idx < 4; idx++) {
            if (!ev.participantes.includes(idx)) assert.deepEqual(ev.amigos[idx], pos[idx], 'amigo de fora não deve mudar de lugar');
            pos[idx] = ev.amigos[idx];
          }
        }
      }
    }
  }
  assert.ok(viuDupla > 0, 'nenhuma briga em dupla apareceu');
  assert.ok(viuTrio > 0, 'nenhuma briga de 3+ apareceu');
});

test('o amigo vai primeiro na medalha, depois pipoca/bomba e só então na pedra', () => {
  const gema = { t: 'gema', cor: 'vermelho' };
  assert.deepEqual(melhorVizinho([[0, 0, gema], [1, 0, { t: 'bomba' }], [2, 0, { t: 'nivel', passos: 1 }]]), [2, 0]);
  assert.deepEqual(melhorVizinho([[0, 0, gema], [1, 0, { t: 'pipoca' }], [2, 0, { t: 'moeda', multiplicador: 2 }]]), [1, 0]);
  assert.deepEqual(melhorVizinho([[0, 0, gema], [1, 0, { t: 'curinga' }]]), [0, 0], 'empate: ordem dos vizinhos');
  assert.equal(melhorVizinho([]), null);
});

test('todas as cores pagam igual', () => {
  for (const cor of CORES) assert.deepEqual(PAGA[cor], PAGA.vermelho);
});

test('presente: um Bônus grátis por conta, uma vez só, mesmo reiniciando', async () => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-presente-'));
  const fichas = new FichasStore();
  const abrir = () => {
    const c = criarComilanca({ fichas, diretorio, aleatorio: semente(3), agora: () => 1e12 });
    return nome => { const o = {}; c.conectar({ on(ev, fn) { o[ev] = fn; } }, { name: nome, accessId: nome, accountId: nome }); return p => { let r; o.comilanca(p, x => { r = x; }); return r; }; };
  };
  let ana = abrir()('Ana');
  assert.equal(ana({ acao: 'ver' }).presente, true);
  const antes = fichas.pegar('Ana').saldo;
  const r = ana({ acao: 'presente' });
  assert.equal(r.erro, undefined);
  assert.equal(r.jogada.modo, 'bonus');
  assert.ok(r.jogada.bonus.length > 0, 'é um Bônus de verdade');
  assert.equal(fichas.pegar('Ana').saldo, antes + r.premio, 'não cobra nada');
  assert.equal(ana({ acao: 'ver' }).presente, false);
  assert.equal(ana({ acao: 'presente' }).erro, 'Você já abriu o seu presente.');
  // reiniciar o servidor não devolve o presente; quem não usou continua com ele
  const conectar = abrir();
  assert.equal(conectar('Ana')({ acao: 'presente' }).erro, 'Você já abriu o seu presente.');
  assert.equal(conectar('Bia')({ acao: 'ver' }).presente, true);
  // quem já tinha usado o presente antigo (5.2.1) ganha o da 6.0
  fs.writeFileSync(path.join(diretorio, 'comilanca.json'), JSON.stringify({ version: 1, presente: '5.2.1', usaram: ['Ana'], feitos: [] }));
  assert.equal(abrir()('Ana')({ acao: 'ver' }).presente, true);
});

test('cada espantalho pego espanta a turma uma vez (dois na rodada = duas vezes)', () => {
  const motor = criarMotor({ aleatorio: semente(31) });
  let comDois = 0;
  for (let i = 0; i < 3000; i++) {
    const { eventos, ganho } = motor.rodada(1, null, 'grade');
    if (ganho >= TETO - 1e-9) continue; // no teto a rodada para antes de usar tudo
    const pegos = eventos.reduce((n, ev) => n
      + (ev.t === 'comer' && ev.simbolo.t === 'espantalho' ? 1 : 0)
      + (ev.t === 'trem' && ev.chegada?.simbolo?.t === 'espantalho' ? 1 : 0)
      + (ev.t === 'urubu_anda' && ev.simbolo?.t === 'espantalho' ? 1 : 0)
      + (ev.t === 'briga' ? ev.coletados.filter(c => c.simbolo.t === 'espantalho').length : 0), 0);
    const espantou = eventos.filter(ev => ev.t === 'espantar').length;
    assert.equal(espantou, pegos);
    if (pegos >= 2) comDois++;
  }
  assert.ok(comDois > 0, 'a simulação precisa ter rodada com 2+ espantalhos');
});

test('5.2.4: cogumelo sem pedra de outra cor em volta vira um especial aleatório ao lado', () => {
  const motor = criarMotor({ aleatorio: semente(5) });
  let buffs = 0;
  for (let i = 0; i < 2000 && buffs < 5; i++) {
    const { eventos } = motor.rodada(1, null, 'grade');
    for (const ev of eventos) {
      if (ev.t !== 'transformar' || ev.casas.length !== 1) continue;
      const [[x, y, s]] = ev.casas;
      if (s.t === 'gema') continue;
      buffs++;
      // fica encostado no amigo que comeu o cogumelo
      const comeu = eventos.slice(0, eventos.indexOf(ev)).findLast(e => (e.t === 'comer' || (e.t === 'trem' && e.chegada)) && e.amigo === ev.amigo);
      const simb = comeu.t === 'trem' ? comeu.chegada.simbolo : comeu.simbolo;
      assert.equal(simb.t, 'cogumelo');
      assert.equal(Math.abs(comeu.para[0] - x) + Math.abs(comeu.para[1] - y), 1);
    }
  }
  assert.ok(buffs >= 5, 'a simulação precisa ter cogumelo virando especial');
});

test('5.2.4: horário bugado — uma janela secreta por dia, de 10 a 15 min, que paga pelo menos 1,5×', () => {
  BUGADO.ligado = true; // desligado por padrão desde 07/12
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'comilanca-bug-'));
  const DIA = 864e5, meiaNoite = Date.UTC(2026, 11, 4, 3); // 04/12 00h de Brasília
  let agora = meiaNoite + 5 * 60e3;
  const fichas = new FichasStore();
  const sorteios = [12, 600]; // 12 min, começando às 10h00 (600 min depois da meia-noite)
  const c = criarComilanca({ fichas, diretorio: dir, aleatorio: semente(3), agora: () => agora, sortearInt: () => sorteios.shift(), log: () => {} });
  const janela = c.horarioBugado(agora);
  assert.equal(janela.inicio, meiaNoite + 600 * 60e3);
  assert.equal(janela.fim - janela.inicio, 12 * 60e3);
  const ouvintes = {};
  c.conectar({ on(ev, fn) { ouvintes[ev] = fn; } }, { name: 'Ana', accessId: 'Ana', accountId: 'Ana' });
  const pedir = p => { let r; ouvintes.comilanca(p, x => { r = x; }); return r; };
  // fora da janela: paga o que a jogada pagou (giro seco = 0)
  let secos = 0;
  for (let i = 0; i < 40; i++) { agora += INTERVALO; const r = pedir({ acao: 'girar', aposta: 10 }); if (r.premio === 0) secos++; assert.equal(r.jogada.falha, undefined); }
  assert.ok(secos > 10, 'fora da janela tem giro que não paga nada');
  // dentro da janela: as primeiras BUGADO.maxCreditos jogadas (peso 1 cada no girar) pagam >= 1,5×;
  // depois de esgotar os créditos diários da conta, as jogadas seguintes voltam ao normal sem 'falha'.
  agora = janela.inicio + 60e3;
  let completados = 0;
  for (let i = 0; i < BUGADO.maxCreditos; i++) {
    agora += INTERVALO;
    const r = pedir({ acao: 'girar', aposta: 10 });
    assert.ok(r.premio >= 10 * BUGADO.piso, `pagou ${r.premio} na jogada bugada ${i + 1}`);
    if (r.jogada.falha) completados++;
  }
  assert.ok(completados >= 4, 'pelo menos algumas jogadas bugadas precisam ser completadas');
  let secosAposTeto = 0;
  for (let i = 0; i < 25; i++) {
    agora += INTERVALO;
    const r = pedir({ acao: 'girar', aposta: 10 });
    assert.equal(r.jogada.falha, undefined, 'após estourar maxCreditos não pode mais aplicar falha');
    if (r.premio === 0) secosAposTeto++;
  }
  assert.ok(secosAposTeto > 5, 'após o teto de créditos voltam a ocorrer giros zerados');
  // a janela (e os usos já consumidos) ficam guardados: servidor novo no mesmo dia não sorteia outra
  let podeSortear = false;
  const c2 = criarComilanca({ fichas, diretorio: dir, agora: () => agora, sortearInt: (a, b) => { assert.ok(podeSortear, 'não devia sortear'); return a + Math.floor(Math.random() * (b - a)); }, log: () => {} });
  const janela2 = c2.horarioBugado(agora);
  assert.equal(janela2.dia, janela.dia);
  assert.equal(janela2.inicio, janela.inicio);
  assert.equal(janela2.fim, janela.fim);
  assert.equal(janela2.usos.Ana, BUGADO.maxCreditos);
  podeSortear = true;
  // no dia seguinte sorteia de novo, dentro do dia e com 10 a 15 min
  const amanha = c2.horarioBugado(meiaNoite + DIA + 60e3);
  assert.notEqual(amanha.dia, janela.dia);
  assert.ok(amanha.inicio >= meiaNoite + DIA && amanha.fim <= meiaNoite + 2 * DIA);
  const dura = (amanha.fim - amanha.inicio) / 60e3;
  assert.ok(dura >= BUGADO.minMin && dura <= BUGADO.maxMin);
  fs.rmSync(dir, { recursive: true });
  BUGADO.ligado = false;
});

test('pathfinding prioriza medalha alcançável a 2+ passos antes de comer gemas laterais', () => {
  const VIZ = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const motor = criarMotor({ aleatorio: semente(77), sorteio: [['gema', 0.90], ['nivel', 0.10]] });
  let casos = 0;
  for (let i = 0; i < 600 && casos < 25; i++) {
    const { eventos } = motor.rodada(10);
    const ini = eventos[0], primeiro = eventos.find(ev => ev.t === 'comer');
    if (!primeiro) continue;
    const { lado, grade, amigos } = ini;
    const a = amigos[primeiro.amigo];
    const ocup = (x, y) => amigos.some(b => b.x === x && b.y === y);
    const dentro = (x, y) => x >= 0 && y >= 0 && x < lado && y < lado;
    const come = s => s && (s.t !== 'gema' || s.cor === a.cor);
    // BFS a partir de (sx, sy) devolvendo a menor distância até qualquer medalha alcançável.
    const distMedalha = (sx, sy) => {
      if (grade[sy][sx]?.t === 'nivel') return 0;
      const visto = new Set([`${a.x},${a.y}`, `${sx},${sy}`]);
      const fila = [[sx, sy, 0]];
      while (fila.length) {
        const [x, y, d] = fila.shift();
        for (const [dx, dy] of VIZ) {
          const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
          if (!dentro(nx, ny) || visto.has(k) || ocup(nx, ny) || !come(grade[ny][nx])) continue;
          if (grade[ny][nx].t === 'nivel') return d + 1;
          visto.add(k); fila.push([nx, ny, d + 1]);
        }
      }
      return Infinity;
    };
    const vizComiveis = VIZ.map(([dx, dy]) => [a.x + dx, a.y + dy])
      .filter(([x, y]) => dentro(x, y) && !ocup(x, y) && come(grade[y][x]));
    const dists = vizComiveis.map(([x, y]) => ({ x, y, d: distMedalha(x, y) + 1 }));
    const minDist = Math.min(...dists.map(v => v.d));
    const temRamoLateral = dists.some(v => v.d > minDist && grade[v.y][v.x]?.t === 'gema');
    if (minDist >= 2 && Number.isFinite(minDist) && temRamoLateral) {
      casos++;
      const escolhido = dists.find(v => v.x === primeiro.para[0] && v.y === primeiro.para[1]);
      assert.equal(escolhido.d, minDist, `escolheu passo com distância ${escolhido.d} em vez de ${minDist}`);
    }
  }
  assert.ok(casos >= 15, `poucos cenários de pathfinding encontrados (${casos})`);
});

test('cogumelo escolhe o maior bloco adjacente em vez de 1 gema solta', () => {
  const VIZ = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const motor = criarMotor({ aleatorio: semente(55), sorteio: [['gema', 0.84], ['cogumelo', 0.16]] });
  let casos = 0;
  for (let i = 0; i < 2000 && casos < 25; i++) {
    const { eventos } = motor.rodada(10);
    const ini = eventos[0];
    // Analisa quando o primeiro movimento já come um cogumelo (grade exata conhecida).
    if (eventos[1]?.t !== 'comer' || eventos[1].simbolo.t !== 'cogumelo' || eventos[2]?.t !== 'transformar') continue;
    const { lado, grade, amigos } = ini;
    const [cx, cy] = eventos[1].para;
    const corAmigo = amigos[eventos[1].amigo].cor;
    const posAmigos = amigos.map((a, idx) => (idx === eventos[1].amigo ? [cx, cy] : [a.x, a.y]));
    const ocup = (x, y) => posAmigos.some(([ax, ay]) => ax === x && ay === y);
    const dentro = (x, y) => x >= 0 && y >= 0 && x < lado && y < lado;
    const viz = VIZ.map(([dx, dy]) => [cx + dx, cy + dy])
      .filter(([x, y]) => dentro(x, y) && !ocup(x, y) && grade[y][x]?.t === 'gema' && grade[y][x].cor !== corAmigo);
    const vistos = new Set(), grupos = [];
    for (const [sx, sy] of viz) {
      if (vistos.has(`${sx},${sy}`)) continue;
      const cor = grade[sy][sx].cor, fila = [[sx, sy]], nos = [];
      vistos.add(`${sx},${sy}`);
      while (fila.length) {
        const [x, y] = fila.shift(); nos.push([x, y]);
        for (const [dx, dy] of VIZ) {
          const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
          if (dentro(nx, ny) && !vistos.has(k) && !ocup(nx, ny) && grade[ny][nx]?.t === 'gema' && grade[ny][nx].cor === cor) {
            vistos.add(k); fila.push([nx, ny]);
          }
        }
      }
      // Só compara com gema solta sem especial encostado (bônus de especial pode legitimamente vencer um bloco puro).
      const tocaEsp = nos.some(([x, y]) => VIZ.some(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        return dentro(nx, ny) && !ocup(nx, ny) && grade[ny][nx] && grade[ny][nx].t !== 'gema';
      }));
      grupos.push({ tam: nos.length, tocaEsp });
    }
    if (grupos.some(g => g.tam === 1 && !g.tocaEsp) && grupos.some(g => g.tam >= 3)) {
      casos++;
      assert.ok(eventos[2].casas.length > 1, `cogumelo escolheu 1 gema solta sem especial tendo bloco >= 3`);
    }
  }
  assert.ok(casos >= 10, `poucos cenários de cogumelo encontrados (${casos})`);
});

test('4º+ trevo na rodada base dá +1 baú (ou +1 nível em todas as cores se baús cheios)', () => {
  const motor = criarMotor({ aleatorio: semente(19), sorteio: [['gema', 0.72], ['trevo', 0.28]] });
  let viuBauTrevo = 0, viuPrismaTrevo = 0;
  for (let i = 0; i < 400 && (viuBauTrevo < 5 || viuPrismaTrevo < 2); i++) {
    const r = motor.rodada(10);
    let trevos = 0, baus = r.eventos[0].baus;
    const niveis = { ...r.eventos[0].niveis };
    for (let k = 0; k < r.eventos.length; k++) {
      const ev = r.eventos[k];
      if (ev.t === 'abrir') baus = 0;
      if (ev.t === 'nivel') niveis[ev.cor] = ev.nivel;
      if (ev.t === 'prisma') Object.assign(niveis, ev.niveis);
      if (ev.t === 'comer' && ev.simbolo.t === 'trevo') {
        trevos++;
        if (trevos > TREVOS_BONUS && (baus < MAX_BAUS || CORES.some(c => niveis[c] < MAX_NIVEL))) {
          const prox = r.eventos[k + 1];
          assert.ok(prox && (prox.t === 'bau' || prox.t === 'prisma'), '4º+ trevo deve dar baú ou prisma');
          assert.equal(prox.motivo, 'trevo', 'evento do 4º+ trevo deve carregar motivo: trevo');
          if (prox.t === 'bau') { viuBauTrevo++; baus = prox.baus; }
          if (prox.t === 'prisma') { viuPrismaTrevo++; Object.assign(niveis, prox.niveis); }
        }
      } else if (ev.t === 'bau') {
        baus = ev.baus;
      }
    }
  }
  assert.ok(viuBauTrevo >= 5, 'nenhum 4º+ trevo gerou baú');
  assert.ok(viuPrismaTrevo >= 2, 'nenhum 4º+ trevo com baús cheios gerou prisma');
});

test('proteção contra sequência seca (pity): nunca excede PITY_SECOS + 1 giros zerados seguidos', () => {
  const { conectar, fichas, passar } = montar();
  const ana = conectar('Ana');
  fichas.pegar('Ana', 'Ana'); fichas.mover('Ana', 50000);
  let secos = 0, maxSecos = 0;
  for (let i = 0; i < 200; i++) {
    const r = ana({ acao: 'girar', aposta: 10 });
    assert.ok(!r.erro, r.erro);
    if (r.premio === 0) { secos++; maxSecos = Math.max(maxSecos, secos); }
    else secos = 0;
    passar(INTERVALO);
  }
  assert.ok(maxSecos <= PITY_SECOS + 1, `sequência seca chegou a ${maxSecos} (limite ${PITY_SECOS + 1})`);
});

test('pity não vale trocando a aposta: secos no 5 não garantem o giro de 100', () => {
  // aleatorio sempre 0: todo giro sai seco, a não ser o garantido (que com tudo da mesma cor paga muito).
  let agora = 1e12;
  const fichas = new FichasStore();
  const c = criarComilanca({ fichas, aleatorio: () => 0, agora: () => agora });
  const ouvintes = {};
  c.conectar({ on(ev, fn) { ouvintes[ev] = fn; } }, { name: 'Ana', accessId: 'Ana', accountId: 'Ana' });
  const girar = aposta => { let r; agora += INTERVALO; ouvintes.comilanca({ acao: 'girar', aposta }, x => { r = x; }); assert.ok(!r.erro, r.erro); return r.premio; };
  fichas.pegar('Ana', 'Ana'); fichas.mover('Ana', 50000);
  for (let i = 0; i < PITY_SECOS; i++) assert.equal(girar(5), 0);
  assert.equal(girar(100), 0, 'trocou a aposta: o giro garantido não pode vir');
  for (let i = 1; i < PITY_SECOS; i++) assert.equal(girar(100), 0);
  assert.ok(girar(100) > 0, '5 secos na mesma aposta: o próximo é garantido');
});

test('Grade máxima começa abrindo 1 baú e Saideira marca rodada com saideira: true', () => {
  const motor = criarMotor({ aleatorio: semente(88) });
  const g = motor.jogar(10, 'grade');
  assert.equal(g.base.eventos[0].baus, 1, 'grade deve iniciar com 1 baú pronto');
  assert.equal(g.base.eventos[1].t, 'abrir', 'grade deve abrir o baú imediatamente');
  assert.equal(g.base.eventos[1].baus, 1);
  let viuSaideira = false;
  for (let i = 0; i < 40 && !viuSaideira; i++) {
    const j = motor.jogar(10, 'bonus');
    if (j.saideiras > 0) {
      const marcadas = j.bonus.filter(r => r.saideira === true);
      assert.equal(marcadas.length, j.saideiras, 'cada giro de saideira deve ter saideira: true');
      viuSaideira = true;
    }
  }
  assert.ok(viuSaideira, 'nenhuma saideira disparou na amostra');
});

test('pipoca multi-casa: amigo atravessa 2+ casas de pipoca seguidas de 1 em 1 passo', () => {
  const motor = criarMotor({ aleatorio: semente(33) });
  let multiCasas = 0;
  for (let i = 0; i < 400 && multiCasas < 10; i++) {
    const j = motor.jogar(10, 'pipoca');
    conferir(j, 10);
    const evs = j.base.eventos;
    for (let k = 1; k < evs.length; k++) {
      if (evs[k].t === 'atravessar' && evs[k - 1].t === 'atravessar' && evs[k].amigo === evs[k - 1].amigo) {
        assert.deepEqual(evs[k].de, evs[k - 1].para, 'travessia multi-casa deve ser contínua');
        multiCasas++;
      }
    }
  }
  assert.ok(multiCasas >= 10, `poucas travessias multi-casa encontradas (${multiCasas})`);
});

test('4.7: avalanche nunca deixa pipoca caindo com gravidade e medalha no nível máximo conta no medidor', () => {
  const motor = criarMotor({ aleatorio: semente(44) });
  for (let i = 0; i < 300; i++) {
    const j = motor.jogar(10, 'pipoca');
    for (const r of [j.base, ...j.bonus]) {
      for (const ev of r.eventos) {
        if (ev.t === 'avalanche') {
          for (const linha of ev.grade) {
            for (const cel of linha) assert.notEqual(cel?.t, 'ponte', 'pipoca não deve sobreviver à avalanche');
          }
        }
      }
    }
  }
  const motorNivel = criarMotor({ aleatorio: semente(71), sorteio: [['nivel', 0.5], ['gema', 0.5]] });
  const r = motorNivel.rodada(10, {
    bonus: true, super: false, lado: 6,
    niveis: { vermelho: MAX_NIVEL, azul: MAX_NIVEL, verde: MAX_NIVEL, roxo: MAX_NIVEL },
    medidor: 0, baus: 0, acumulado: 0,
  });
  const primeiroNivel = r.eventos.find(ev => ev.t === 'comer' && ev.simbolo.t === 'nivel');
  assert.ok(primeiroNivel, 'precisa comer medalha no nível máximo');
  assert.ok(primeiroNivel.medidor > 0 || primeiroNivel.baus > 0, 'medalha no nível máximo deve contar no medidor');
});


test('Pirots 3: Trem Locomotivo transporta amigo entre bordas opostas só quando pode comer do outro lado e joga especiais', () => {
  const motor = criarMotor({ aleatorio: semente(314) });
  let viagens = 0;
  for (let i = 0; i < 600 && viagens < 5; i++) {
    const r = motor.rodada(10, null, 'grade');
    const evTrem = r.eventos.find(ev => ev.t === 'trem');
    if (!evTrem) continue;
    viagens++;
    // Sai de uma borda (0 ou lado-1) e vai pra borda oposta
    assert.notEqual(evTrem.de[0], evTrem.para[0], 'trem deve cruzar de uma borda para a oposta');
    assert.ok(evTrem.especiais.length >= 1 && evTrem.especiais.length <= 3, 'trem deve soltar de 1 a 3 especiais');
    // Deve haver chegada comestível OU evento 'comer' daquele amigo logo após desembarcar
    const idx = r.eventos.indexOf(evTrem);
    const comeuDepois = Boolean(evTrem.chegada) || r.eventos.slice(idx + 1, idx + 6).some(e => e.t === 'comer' && e.amigo === evTrem.amigo);
    assert.ok(comeuDepois, 'amigo só deve embarcar no trem se puder comer do outro lado');
  }
  assert.ok(viagens >= 3, `esperava pelo menos 3 viagens de trem (teve ${viagens})`);
});

test('Pirots 3: Chave libera o Urubu multi-cor, acumula recompensa, duela com amigos e pode disparar Jogo das Moedas', () => {
  const motor = criarMotor({ aleatorio: semente(888), sorteio: [['chave', 0.08], ['gema', 0.92]] });
  let soltas = 0, duelos = 0, recompensasPagas = 0, jogosMoedas = 0;
  for (let i = 0; i < 1600; i++) {
    const r = motor.rodada(10);
    if (r.eventos.some(e => e.t === 'urubu_solta')) soltas++;
    if (r.eventos.some(e => e.t === 'urubu_duelo')) duelos++;
    const derrota = r.eventos.find(e => e.t === 'urubu_duelo' && e.vencedor === 'amigo');
    if (derrota && derrota.recompensa > 0) recompensasPagas++;
    if (r.eventos.some(e => e.t === 'jogo_moedas')) jogosMoedas++;
    assert.ok(r.ganho <= 10 * 10000 + 1e-6, 'respeita o teto de 10.000×');
  }
  assert.ok(soltas >= 50, `esperava >= 50 fugas do Urubu (teve ${soltas})`);
  assert.ok(duelos >= 30, `esperava >= 30 duelos do Urubu (teve ${duelos})`);
  assert.ok(recompensasPagas >= 20, `esperava >= 20 recompensas pagas em duelos (teve ${recompensasPagas})`);
  assert.ok(jogosMoedas >= 1, `esperava pelo menos 1 Jogo das Moedas em 1600 giros com chave alta (teve ${jogosMoedas})`);
});

test('bônus do dia: vem depois do presente, na aposta dele, sem cobrar e fora do ranking', () => {
  let agora = 1e12, guardado = true; const ouvintes = {}, acertos = [], fichas = new FichasStore();
  const c = criarComilanca({ fichas, aleatorio: semente(9), agora: () => agora, aoAcertar: (...a) => acertos.push(a),
    bonusDia: { aposta: 1000, tem: () => guardado, usar: () => { guardado = false; return true; } } });
  c.conectar({ on(ev, fn) { ouvintes[ev] = fn; } }, { name: 'Ana', accessId: 'Ana', accountId: 'Ana' });
  const ana = pedido => { let r; ouvintes.comilanca(pedido, x => { r = x; }); agora += 10 * 60e3; return r; };
  assert.equal(ana({ acao: 'ver' }).presenteDia, false, 'o presente da versão vem primeiro');
  let r = ana({ acao: 'presente' });
  assert.ok(guardado); assert.deepEqual([r.presente, r.presenteDia, r.presenteAposta], [true, true, 1000]);
  const saldo = fichas.resumo('Ana').saldo, n = acertos.length;
  r = ana({ acao: 'presente' });
  assert.equal(guardado, false); assert.equal(r.presente, false);
  assert.equal(fichas.resumo('Ana').saldo, saldo + r.premio);
  assert.equal(acertos.length, n);
  assert.ok(ana({ acao: 'presente' }).erro);
});

test('briga paga gemas no caminho; urubu ativa cogumelo (até 3 especiais), pipoca e limpa a cor antes de duelar', () => {
  // 1) Briga paga gemas no caminho
  const mBriga = criarMotor({ aleatorio: semente(42) });
  let brigaPagouGema = false;
  for (let i = 0; i < 600 && !brigaPagouGema; i++) {
    const r = mBriga.rodada(10);
    for (const ev of r.eventos) {
      if (ev.t === 'briga' && ev.coletados.some(c => (c.simbolo.t === 'gema' || c.simbolo.t === 'curinga') && c.valor > 0)) {
        brigaPagouGema = true;
        break;
      }
    }
  }
  assert.ok(brigaPagouGema, 'briga deveria pagar valor pelas gemas/curingas no caminho');

  // 2) Urubu ativa cogumelo (até 3 especiais, motivo: 'urubu') e pipoca
  const mUrubu = criarMotor({ aleatorio: semente(777), sorteio: [['cogumelo', 0.14], ['pipoca', 0.10], ['gema', 0.76]] });
  let viuCoguUrubu = false, viuPipocaUrubu = false, viuDuelo = false;
  for (let i = 0; i < 400 && !(viuCoguUrubu && viuPipocaUrubu && viuDuelo); i++) {
    const r = mUrubu.rodada(10, null, 'urubu');
    for (let k = 0; k < r.eventos.length; k++) {
      const ev = r.eventos[k];
      if (ev.t === 'transformar' && ev.motivo === 'urubu') {
        assert.ok(ev.casas.length >= 1 && ev.casas.length <= 3, 'cogumelo do urubu deve transformar até 3 casas');
        assert.ok(ev.casas.every(([, , s]) => s.t !== 'gema'), 'casas do cogumelo do urubu devem virar especiais');
        viuCoguUrubu = true;
      }
      if (ev.t === 'urubu_anda' && ev.simbolo?.t === 'pipoca') {
        const prox = r.eventos[k + 1];
        if (prox?.t === 'pipoca' && prox.casas.length > 0) viuPipocaUrubu = true;
      }
      if (ev.t === 'urubu_duelo') {
        viuDuelo = true;
      }
    }
  }
  assert.ok(viuCoguUrubu, 'urubu deveria ativar cogumelo transformando até 3 casas em especiais');
  assert.ok(viuPipocaUrubu, 'urubu deveria ativar pipoca enchendo espaços vazios');
  assert.ok(viuDuelo, 'urubu ainda deve duelar após limpar a cor');

  // 3) Pegar outra chave depois do Urubu fugir libera o Urubu novamente na mesma rodada
  const m2Chaves = criarMotor({ aleatorio: semente(123), sorteio: [['chave', 0.14], ['gema', 0.86]] });
  let viuDuploUrubu = false;
  for (let i = 0; i < 400 && !viuDuploUrubu; i++) {
    const r = m2Chaves.rodada(10);
    const soltas = r.eventos.filter(e => e.t === 'urubu_solta').length;
    if (soltas >= 2) viuDuploUrubu = true;
  }
  assert.ok(viuDuploUrubu, 'pegar uma segunda chave na rodada deve liberar o Urubu novamente');
});

test('trem: ninguém acaba o giro parado na estação com comida do outro lado', () => {
  // Bug do 'O' em 30/12: o roxo caiu na frente do túnel, a tela acendeu o trem e o giro acabou sem ele embarcar.
  const motor = criarMotor({ aleatorio: semente(3012) }), viz = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  let conferidos = 0, semComer = 0;
  for (const modo of ['girar', 'pipoca', 'grade', 'bonus']) for (let i = 0; i < 400; i++) {
    const j = motor.jogar(10, modo, { semMorto: true });
    for (const { eventos } of [j.base, ...j.bonus]) {
      let pos = eventos[0].amigos.map(a => [a.x, a.y]), trilhos = eventos[0].trilhos || [], usado = false;
      eventos.forEach((e, k) => {
        if (['comer', 'voltar', 'atravessar', 'trem'].includes(e.t)) pos[e.amigo] = e.para;
        else if (e.t === 'trocar') e.amigos.forEach((q, n) => { pos[q] = e.posicoes[n]; });
        else if (e.t === 'urubu_fim') for (const [q, x, y] of e.retorno || []) pos[q] = [x, y];
        else if (['espantar', 'explodir', 'briga', 'jogo_moedas'].includes(e.t) && e.amigos) pos = e.amigos.map(p => [...p]);
        if (e.trilhos) trilhos = e.trilhos;
        if (e.t === 'trem') {
          usado = true;
          const antes = eventos.slice(0, k).findLast(x => !['bau', 'nivel', 'prisma', 'transformar', 'pipoca'].includes(x.t));
          if (antes.t !== 'comer' || antes.amigo !== e.amigo) semComer++;
        }
      });
      const cheia = eventos.at(-2); // só dá pra conferir quando a grade final veio inteira no evento
      if (usado || !cheia.grade) continue;
      conferidos++;
      const g = cheia.grade, tem = (x, y) => pos.some(p => p[0] === x && p[1] === y);
      const come = (cor, x, y) => g[y]?.[x] && !tem(x, y) && g[y][x].t !== 'ponte' && (g[y][x].t !== 'gema' || g[y][x].cor === cor);
      for (const { esq, dir } of trilhos) for (const [de, para] of [[esq, dir], [dir, esq]]) {
        const q = pos.findIndex(p => p[0] === de[0] && p[1] === de[1]);
        if (q < 0 || tem(...para)) continue;
        const [x, y] = para, embarcava = come(CORES[q], x, y) || (!g[y][x] && viz.some(([dx, dy]) => come(CORES[q], x + dx, y + dy)));
        assert.ok(!embarcava, `${modo}: o ${CORES[q]} ficou parado na estação ${de} com comida em ${para}`);
      }
    }
  }
  assert.ok(conferidos > 200, 'conferiu ' + conferidos);
  assert.ok(semComer > 5, 'quem cai na estação sem comer também embarca: ' + semComer);
});
