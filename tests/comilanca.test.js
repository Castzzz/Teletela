import test from 'node:test';
import assert from 'node:assert/strict';
import { criarComilanca, INTERVALO, BUGADO } from '../server/jogos/comilanca.js';
import { criarMotor, melhorVizinho, CORES, TETO, COMPRAS, MEDIDOR, MAX_LADO, PAGA, GIROS_BONUS } from '../public/comilanca-motor.js';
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

test('bônus comprado paga tudo dentro das jogadas (sem prêmio nos trevos) com retorno ~113% (decisão do dono)', () => {
  const motor = criarMotor({ aleatorio: semente(171) });
  const aposta = 10, custo = COMPRAS.bonus.preco * aposta;
  let soma = 0;
  const N = 2000;
  for (let i = 0; i < N; i++) {
    const jogada = motor.jogar(aposta, 'bonus');
    let total = 0;
    for (const rodada of [jogada.base, ...jogada.bonus]) {
      const fim = rodada.eventos.at(-1);
      assert.equal(fim.premioTrevos, undefined);
      const coletas = rodada.eventos.filter(e => e.t === 'comer' || e.t === 'briga');
      const ganho = coletas.at(-1)?.total || 0;
      assert.equal(Math.round(ganho * 100), Math.round(rodada.ganho * 100));
      total = Math.round((total + rodada.ganho) * 100) / 100;
    }
    assert.equal(Math.round(jogada.total), Math.round(total));
    soma += jogada.total;
  }
  const rtp = soma / (N * custo);
  assert.ok(rtp > 0.95 && rtp < 1.3, 'retorno do bônus ' + rtp.toFixed(3));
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
      assert.equal(j.bonus.length, Math.min(60, GIROS_BONUS + extras));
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
        if (ev.t === 'comer' || ev.t === 'voltar' || ev.t === 'atravessar') pos[ev.amigo] = ev.para;
        else if (ev.t === 'trocar') { pos[ev.amigos[0]] = ev.posicoes[0]; pos[ev.amigos[1]] = ev.posicoes[1]; }
        else if (ev.t === 'espantar' || ev.t === 'explodir') ev.amigos.forEach((p, idx) => { pos[idx] = p; });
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

test('presente: um Super bônus grátis por conta, uma vez só, mesmo reiniciando', async () => {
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
  assert.equal(r.jogada.modo, 'super');
  assert.ok(r.jogada.bonus.length > 0, 'é um Super bônus de verdade');
  assert.equal(fichas.pegar('Ana').saldo, antes + r.premio, 'não cobra nada');
  assert.equal(ana({ acao: 'ver' }).presente, false);
  assert.equal(ana({ acao: 'presente' }).erro, 'Você já abriu o seu presente.');
  // reiniciar o servidor não devolve o presente; quem não usou continua com ele
  const conectar = abrir();
  assert.equal(conectar('Ana')({ acao: 'presente' }).erro, 'Você já abriu o seu presente.');
  assert.equal(conectar('Bia')({ acao: 'ver' }).presente, true);
});

test('cada espantalho pego espanta a turma uma vez (dois na rodada = duas vezes)', () => {
  const motor = criarMotor({ aleatorio: semente(31) });
  let comDois = 0;
  for (let i = 0; i < 3000; i++) {
    const { eventos, ganho } = motor.rodada(1, null, 'grade');
    if (ganho >= TETO - 1e-9) continue; // no teto a rodada para antes de usar tudo
    const pegos = eventos.reduce((n, ev) => n
      + (ev.t === 'comer' && ev.simbolo.t === 'espantalho' ? 1 : 0)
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
      const comeu = eventos.slice(0, eventos.indexOf(ev)).findLast(e => e.t === 'comer' && e.amigo === ev.amigo);
      assert.equal(comeu.simbolo.t, 'cogumelo');
      assert.equal(Math.abs(comeu.para[0] - x) + Math.abs(comeu.para[1] - y), 1);
    }
  }
  assert.ok(buffs >= 5, 'a simulação precisa ter cogumelo virando especial');
});

test('5.2.4: horário bugado — uma janela secreta por dia, de 10 a 15 min, que paga pelo menos 1,5×', () => {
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
  // dentro da janela: nenhum giro paga menos de 15 (1,5 × 10); a diferença vem em "falha"
  agora = janela.inicio + 60e3;
  let completados = 0;
  for (let i = 0; i < 40; i++) {
    agora += INTERVALO;
    const r = pedir({ acao: 'girar', aposta: 10 });
    assert.ok(r.premio >= 10 * BUGADO.piso, `pagou ${r.premio}`);
    if (r.jogada.falha) completados++;
  }
  assert.ok(completados > 10);
  // a janela fica guardada: um servidor novo no mesmo dia não sorteia outra
  let podeSortear = false;
  const c2 = criarComilanca({ fichas, diretorio: dir, agora: () => agora, sortearInt: (a, b) => { assert.ok(podeSortear, 'não devia sortear'); return a + Math.floor(Math.random() * (b - a)); }, log: () => {} });
  assert.deepEqual(c2.horarioBugado(agora), janela);
  podeSortear = true;
  // no dia seguinte sorteia de novo, dentro do dia e com 10 a 15 min
  const amanha = c2.horarioBugado(meiaNoite + DIA + 60e3);
  assert.notEqual(amanha.dia, janela.dia);
  assert.ok(amanha.inicio >= meiaNoite + DIA && amanha.fim <= meiaNoite + 2 * DIA);
  const dura = (amanha.fim - amanha.inicio) / 60e3;
  assert.ok(dura >= BUGADO.minMin && dura <= BUGADO.maxMin);
  fs.rmSync(dir, { recursive: true });
});
