import test from 'node:test';
import assert from 'node:assert/strict';
import { criarMotor, faixaDoPremio, MAX_WILD_MULT, COLS, LINS, TETO, CONSOLO_MAX, precoCompra, premioInteiro, pagaCluster, IDS_PAGANTES, PISO_BONUS, PISO_GIRO, girosPorScatter, WILD } from '../public/portais-motor.js';
import { criarPortais, APOSTAS, INTERVALO, PITY_SECOS } from '../server/jogos/portais.js';
import { FichasStore } from '../server/jogos/fichas-store.js';

function semente(s) {
  let a = s >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function socketFalso() {
  const ouvintes = new Map();
  return {
    on(ev, fn) { ouvintes.set(ev, fn); },
    pedir(ev, dados) {
      return new Promise(resolve => ouvintes.get(ev)(dados, resolve));
    },
  };
}

test('portais-motor (Fire Portals 7×7): determinístico com mesma semente e respeita teto', () => {
  const m1 = criarMotor({ aleatorio: semente(42) });
  const m2 = criarMotor({ aleatorio: semente(42) });
  const j1 = m1.jogar(10, 'girar');
  const j2 = m2.jogar(10, 'girar');
  assert.deepEqual(j1, j2);
  const inicio = j1.base.eventos[0];
  assert.equal(inicio.tipo, 'inicio');
  assert.equal(inicio.grade.length, COLS);
  assert.equal(inicio.grade[0].length, LINS);
  assert.equal(COLS, 7);
  assert.equal(LINS, 7);
  assert.ok(j1.total >= 0 && j1.total <= 10 * TETO);
});

test('portais-motor: tabelas de cluster 5..15+ e giros grátis por 3..7+ scatters', () => {
  assert.equal(pagaCluster('pocao', 4), 0);
  assert.ok(pagaCluster('pocao', 5) > 0);
  assert.ok(pagaCluster('pocao', 10) > pagaCluster('pocao', 5));
  assert.ok(pagaCluster('pocao', 15) > pagaCluster('pocao', 10));
  // tabela oficial do Fire Portals: 15 ou mais paga de 20× a 150× a aposta
  assert.deepEqual([5, 10, 15, 30].map(n => pagaCluster('pocao', n)), [0.2, 0.6, 20, 20]);
  assert.deepEqual([5, 10, 15, 49].map(n => pagaCluster('ceifador', n)), [0.75, 5, 150, 150]);
  for (const id of IDS_PAGANTES) for (let n = 6; n <= 15; n++) assert.ok(pagaCluster(id, n) > pagaCluster(id, n - 1), `${id} ${n}`);
  assert.equal(girosPorScatter(2), 0);
  assert.equal(girosPorScatter(3), 10);
  assert.equal(girosPorScatter(4), 12);
  assert.equal(girosPorScatter(5), 14);
  assert.equal(girosPorScatter(6), 16);
  assert.equal(girosPorScatter(7), 18);
});

test('portais-motor: cluster cria Portal Wild ×1, participa sobe +1× e 2+ Portais se fundem multiplicando', () => {
  const m = criarMotor({ aleatorio: semente(202612) });
  let viuNascer = false, viuMover = false, viuFusao = false, viuPersistente = false;
  for (let i = 0; i < 60; i++) {
    const r = m.jogar(10, 'bonus');
    assert.ok(r.bonus.length >= 10, 'bônus deve ter ao menos 10 giros grátis');
    let wildsAntes = 0;
    for (const g of r.bonus) {
      if (g.eventos[0].wilds.length > 0 && wildsAntes > 0) viuPersistente = true;
      for (const ev of g.eventos) {
        if (ev.tipo === 'cluster') {
          if (ev.nascidos.length) viuNascer = true;
          if (ev.movidos.length) viuMover = true;
          if (ev.fundidos.length) {
            viuFusao = true;
            for (const f of ev.fundidos) {
              assert.ok(f.origens.length >= 2);
              assert.ok(f.destino.mult >= 2);
            }
          }
        }
      }
      const fim = g.eventos.at(-1);
      wildsAntes = fim.wilds.length;
    }
    if (viuNascer && viuMover && viuFusao && viuPersistente) break;
  }
  assert.ok(viuNascer, 'deve nascer Portal Wild ×1 em cluster vencedor');
  assert.ok(viuMover, 'Portal Wild deve mover e subir +1× ao vencer');
  assert.ok(viuFusao, '2+ Portais no mesmo cluster devem se fundir multiplicando');
  assert.ok(viuPersistente, 'Portais devem persistir entre os giros grátis');
});

test('portais-motor: 4× e 5× somam +1 cada e se multiplicam (5 · 6 = 30×); Portal em 2 ou 3 naipes soma +2 ou +3', () => {
  const m = criarMotor({ aleatorio: semente(101) });

  // 1) Fusão exata: Portal 4× + Portal 5× no mesmo cluster de frascos → 5 · 6 = 30×!
  const gradeFusao = Array.from({ length: COLS }, (_, c) =>
    Array.from({ length: LINS }, (_, l) => ['ampulheta', 'livro', 'anel', 'borboleta'][(c + l) % 4])
  );
  // Cluster de 5: (0,0)=pocao, (1,0)=WILD(4×), (2,0)=pocao, (3,0)=WILD(5×), (4,0)=pocao
  gradeFusao[0][0] = 'pocao';
  gradeFusao[1][0] = WILD;
  gradeFusao[2][0] = 'pocao';
  gradeFusao[3][0] = WILD;
  gradeFusao[4][0] = 'pocao';
  const wildsFusao = new Map([['1,0', { id: 1, mult: 4 }], ['3,0', { id: 2, mult: 5 }]]);
  const rFus = m.rodarGiro(10, { gradeInicial: gradeFusao, wilds: wildsFusao });
  const evFus = rFus.eventos.find(e => e.tipo === 'cluster');
  assert.equal(evFus.fundidos.length, 1);
  assert.equal(evFus.fundidos[0].destino.mult, 30, 'cada um soma antes de multiplicar: 5 · 6');
  assert.equal(evFus.clusters[0].mult, 20, 'o prêmio usa os valores que estavam na tela: 4 · 5');

  // 2) Portal conectando em 2 naipes diferentes ao mesmo tempo soma +2 (3× → 5×)
  const grade2 = Array.from({ length: COLS }, (_, c) =>
    Array.from({ length: LINS }, (_, l) => ['ampulheta', 'livro', 'anel', 'ceifador'][(c * 2 + l) % 4])
  );
  // Portal em (2,2) com mult 3×: esquerda/cima tem 4 frascos, direita/baixo tem 4 calices
  grade2[2][2] = WILD;
  for (const [c, l] of [[1, 2], [0, 2], [1, 1], [0, 1]]) grade2[c][l] = 'pocao';
  for (const [c, l] of [[3, 2], [4, 2], [3, 3], [4, 3]]) grade2[c][l] = 'borboleta';
  const r2 = m.rodarGiro(10, { gradeInicial: grade2, wilds: new Map([['2,2', { id: 1, mult: 3 }]]) });
  const ev2 = r2.eventos.find(e => e.tipo === 'cluster');
  assert.equal(ev2.movidos.length, 1);
  assert.equal(ev2.movidos[0].somou, 2);
  assert.equal(ev2.movidos[0].mult, 5, 'Portal 3× conectando em 2 naipes deve somar +2 e virar 5×');

  // 3) Portal conectando em 3 naipes diferentes ao mesmo tempo soma +3 (2× → 5×)
  const grade3 = Array.from({ length: COLS }, (_, c) =>
    Array.from({ length: LINS }, (_, l) => ['ampulheta', 'livro', 'anel', 'ceifador'][(c * 2 + l) % 4])
  );
  grade3[3][3] = WILD;
  for (const [c, l] of [[2, 3], [1, 3], [0, 3], [0, 2]]) grade3[c][l] = 'pocao';
  for (const [c, l] of [[4, 3], [5, 3], [6, 3], [6, 2]]) grade3[c][l] = 'borboleta';
  for (const [c, l] of [[3, 4], [3, 5], [3, 6], [4, 6]]) grade3[c][l] = 'cristal';
  const r3 = m.rodarGiro(10, { gradeInicial: grade3, wilds: new Map([['3,3', { id: 1, mult: 2 }]]) });
  const ev3 = r3.eventos.find(e => e.tipo === 'cluster');
  assert.equal(ev3.movidos.length, 1);
  assert.equal(ev3.movidos[0].somou, 3);
  assert.equal(ev3.movidos[0].mult, 5, 'Portal 2× conectando em 3 naipes deve somar +3 e virar 5×');
});

test('portais-motor: Wilds ficam marcados corretamente na grade após queda', () => {
  const m = criarMotor({ aleatorio: semente(555) });
  for (let i = 0; i < 40; i++) {
    const r = m.jogar(10, 'girar');
    for (const ev of r.base.eventos) {
      if (ev.tipo === 'queda') {
        for (const w of ev.wilds) {
          assert.equal(ev.grade[w.c][w.l], WILD);
        }
      }
    }
  }
});

test('portais servidor: valida conta, aposta, intervalo, ante, bonus, saldo, fama e placar', async () => {
  let t = 1_000_000;
  const fichas = new FichasStore();
  const apostasReg = [];
  const acertosReg = [];
  const srv = criarPortais({
    fichas,
    aleatorio: semente(777),
    agora: () => t,
    aoApostar: (ch, jogo, v) => apostasReg.push({ ch, jogo, v }),
    aoAcertar: (ch, jogo, a, p) => acertosReg.push({ ch, jogo, a, p }),
  });

  const sVis = socketFalso();
  srv.conectar(sVis, { name: 'Vis' });
  assert.ok((await sVis.pedir('portais', { acao: 'girar', aposta: 5 })).erro);

  const s = socketFalso();
  srv.conectar(s, { name: 'Cast', accountId: 'acc1', accessId: 'key1' });
  const ver = await s.pedir('portais', { acao: 'ver' });
  const saldoInicial = ver.carteira.saldo;
  assert.ok(saldoInicial >= 1000);

  assert.ok((await s.pedir('portais', { acao: 'girar', aposta: 999 })).erro);

  const r1 = await s.pedir('portais', { acao: 'girar', aposta: APOSTAS[1] });
  assert.ok(!r1.erro);
  assert.equal(r1.carteira.saldo, saldoInicial - 10 + r1.premio);
  assert.equal(apostasReg[0].jogo, 'caca');
  assert.equal(acertosReg[0].jogo, 'portais');

  t += INTERVALO - 10;
  assert.ok((await s.pedir('portais', { acao: 'girar', aposta: 10 })).erro);

  // Aposta Ante (+25%)
  t += 50;
  const saldoAntesAnte = r1.carteira.saldo;
  const rAnte = await s.pedir('portais', { acao: 'comprar', modo: 'ante', aposta: 10 });
  assert.ok(!rAnte.erro);
  assert.equal(rAnte.carteira.saldo, saldoAntesAnte - precoCompra('ante', 10) + rAnte.premio);

  // Sem saldo suficiente pro bônus em aposta 100 (10.000 coins)
  t += 500;
  assert.ok((await s.pedir('portais', { acao: 'comprar', modo: 'bonus', aposta: 100 })).erro);

  // Apostas até 10.000 e giros grátis a 100× a aposta, como no Fire Portals
  assert.equal(APOSTAS.at(-1), 10000);
  assert.equal(precoCompra('bonus', 5000), 500_000);
  fichas.mover('key1', 10000);
  t += 500;
  const rAlto = await s.pedir('portais', { acao: 'girar', aposta: 2500 });
  assert.ok(!rAlto.erro);
});

test('portais servidor: pity de 5 secos seguidos na mesma aposta', async () => {
  let t = 5_000_000;
  const fichas = new FichasStore();
  const srv = criarPortais({ fichas, aleatorio: semente(2026), agora: () => (t += 1000) });
  const s = socketFalso();
  srv.conectar(s, { name: 'Cast', accountId: 'acc2', accessId: 'key2' });
  let secos = 0, maxSecos = 0;
  for (let i = 0; i < 60; i++) {
    const r = await s.pedir('portais', { acao: 'girar', aposta: 5 });
    assert.ok(!r.erro);
    if (r.premio === 0) secos++; else secos = 0;
    if (secos > maxSecos) maxSecos = secos;
  }
  assert.ok(maxSecos <= PITY_SECOS + 1, `sequência seca longa demais: ${maxSecos}`);
});

test('portais-motor: giro garantido paga pouco e nunca abre bônus (senão o RTP passa de 100%)', () => {
  const m = criarMotor({ aleatorio: semente(7) });
  for (let i = 0; i < 400; i++) {
    const j = m.jogar(100, 'girar', { semMorto: true });
    assert.ok(j.total > 0 && j.total <= 100 * CONSOLO_MAX, String(j.total));
    assert.equal(j.bonus.length, 0);
  }
});

test('portais-motor: o bônus começa sem Portal nenhum e nenhum Portal passa do limite', () => {
  const m = criarMotor({ aleatorio: semente(77) });
  let vistos = 0;
  for (let i = 0; i < 400; i++) {
    const r = m.jogar(10, i % 2 ? 'bonus' : 'ante');
    if (!r.bonus.length) continue;
    vistos++;
    const inicio = r.bonus[0].eventos.find(e => e.tipo === 'inicio');
    assert.equal(inicio.grade.flat().filter(c => (c?.id ?? c) === WILD).length, 0, 'primeiro giro sem Portal na grade');
    for (const g of r.bonus) for (const w of g.wilds.values()) assert.ok(w.mult <= MAX_WILD_MULT);
  }
  assert.ok(vistos >= 200);
});

test('portais-motor: Portal de 500× é raro e paga muito; nenhuma compra volta menos que o piso', () => {
  const m = criarMotor({ aleatorio: semente(2027) });
  const maior = j => Math.max(0, ...j.bonus.flatMap(g => g.eventos.flatMap(e => e.wilds?.map(w => w.mult) || [])));
  const v = Array.from({ length: 3000 }, () => { const j = m.jogar(100, 'bonus'); return { paga: j.total / 100, portal: maior(j) }; });
  const parte = f => v.filter(f).length / v.length, mediana = v.map(x => x.paga).sort((a, b) => a - b)[1500];
  const media = v.reduce((s, x) => s + x.paga, 0) / v.length;
  assert.ok(media > 75 && media < 112, `média de ${media.toFixed(1)}× numa compra de 100×`); // a cauda grande faz a média oscilar
  assert.ok(Math.min(...v.map(x => x.paga)) >= PISO_BONUS);
  assert.ok(mediana > 50, `metade das compras paga menos de ${mediana}×`);
  const limite = v.filter(x => x.portal >= MAX_WILD_MULT);
  assert.ok(limite.length && limite.length / v.length < 0.025, `Portal no limite em ${(limite.length / v.length * 100).toFixed(1)}% dos bônus`);
  const lucro = parte(x => x.paga > 100);
  assert.ok(lucro > 0.27 && lucro < 0.36, `${(lucro * 100).toFixed(1)}% das compras dão lucro, era pra ser 1 em 3`);
  assert.ok(limite.every(x => x.paga >= 100), 'chegar em 500× paga pelo menos o preço da compra');
  assert.ok(parte(x => x.portal >= 100) < 0.16, 'Portal de 3 dígitos é exceção');
});

test('portais-motor: todo giro devolve pelo menos o piso, sem mexer no que saiu maior', () => {
  const m = criarMotor({ aleatorio: semente(99) });
  let soma = 0, acima = 0;
  for (let i = 0; i < 6000; i++) {
    const j = m.jogar(100, i % 2 ? 'girar' : 'ante');
    if (!j.base.girosGanhos) assert.ok(j.total >= 100 * PISO_GIRO, String(j.total));
    soma += j.base.total; acima += j.base.total >= 100;
  }
  assert.ok(soma / 6000 > 65 && soma / 6000 < 90, `grade devolve ${(soma / 6000).toFixed(1)}%`);
  assert.ok(acima / 6000 > 0.1);
});

test('portais: arredondar pra coins inteiros não dá lucro na aposta pequena', () => {
  const r = semente(5);
  let soma = 0;
  for (let i = 0; i < 20000; i++) soma += premioInteiro(1.5, r);
  assert.ok(Math.abs(soma / 20000 - 1.5) < 0.02, String(soma / 20000));
  assert.equal(premioInteiro(7, () => 0.999999), 7, 'valor inteiro não muda');
  assert.deepEqual([5, 10, 25, 50, 100].map(a => precoCompra('ante', a)), [7, 13, 32, 63, 125]);
});

test('portais: a comemoração compara o prêmio com o que foi pago, não com a aposta', () => {
  const compra = { modo: 'bonus', aposta: 10_000 };
  assert.equal(faixaDoPremio(500_000, 1_000_000, compra), null, 'metade do dinheiro de volta não é vitória');
  assert.equal(faixaDoPremio(1_000_000, 1_000_000, compra), 'Vitória!');
  assert.equal(faixaDoPremio(3_000_000, 1_000_000, compra), 'Grande vitória!');
  assert.equal(faixaDoPremio(50_000_000, 1_000_000, compra), 'Prêmio máximo!');
  assert.equal(faixaDoPremio(90, 10), null);
  assert.equal(faixaDoPremio(150, 10), 'Grande vitória!');
});

test('presente: um bônus grátis por conta nos Portais, uma vez só, mesmo reiniciando', async () => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-portais-presente-'));
  const fichas = new FichasStore(), fama = [];
  const abrir = () => {
    const p = criarPortais({ fichas, diretorio, aleatorio: semente(3), agora: () => 1e12, aoApostar: (...a) => fama.push(a) });
    return nome => { const s = socketFalso(); p.conectar(s, { name: nome, accessId: nome, accountId: nome }); return d => s.pedir('portais', d); };
  };
  // quem já abriu o presente da 6.0 ganha outro
  fs.writeFileSync(path.join(diretorio, 'portais.json'), JSON.stringify({ version: 1, presente: '6.0', usaram: ['Ana'] }));
  const ana = abrir()('Ana');
  assert.equal((await ana({ acao: 'ver' })).presente, true);
  const antes = fichas.pegar('Ana').saldo;
  // a aposta e o modo mandados pelo app não valem: o presente é sempre o bônus na aposta de 5
  const r = await ana({ acao: 'presente', modo: 'girar', aposta: 10000 });
  assert.equal(r.erro, undefined);
  assert.equal(r.jogada.modo, 'bonus');
  assert.ok(r.jogada.bonus.length >= 10);
  assert.ok(r.premio >= 150, `o presente de 500 voltou só ${r.premio}`);
  assert.equal(fichas.pegar('Ana').saldo, antes + r.premio, 'não cobra nada');
  assert.deepEqual(fama, [], 'não sobe a fama');
  assert.equal(r.presente, false);
  const conectar = abrir();
  assert.equal((await conectar('Ana')({ acao: 'presente' })).erro, 'Você já abriu o seu presente.');
  assert.equal(fichas.pegar('Ana').saldo, antes + r.premio);
  assert.equal((await conectar('Bia')({ acao: 'ver' })).presente, true);
  fs.rmSync(diretorio, { recursive: true });
});

test('bônus do dia: depois do presente, gasta o guardado na aposta dele e fica fora do ranking', async () => {
  const fichas = new FichasStore(''), s = socketFalso(), acertos = [];
  let guardado = true, relogio = 1e6;
  const bonusDia = { aposta: 1000, tem: () => guardado, usar: () => { guardado = false; return true; } };
  const portais = criarPortais({ fichas, bonusDia, agora: () => (relogio += 1000), aoAcertar: (...a) => acertos.push(a), aleatorio: semente(5) });
  portais.conectar(s, { name: 'Ana', accessId: 'Ana', accountId: 'Ana' });
  const pedir = d => s.pedir('portais', d);
  assert.deepEqual((({ presente, presenteDia, presenteAposta }) => [presente, presenteDia, presenteAposta])(await pedir({ acao: 'ver' })), [true, false, 5]);
  let r = await pedir({ acao: 'presente' }); // primeiro o presente da versão
  assert.ok(guardado); assert.deepEqual([r.presente, r.presenteDia, r.presenteAposta], [true, true, 1000]);
  const antes = fichas.resumo('Ana').saldo, n = acertos.length;
  r = await pedir({ acao: 'presente' });
  assert.equal(guardado, false); assert.equal(r.presente, false);
  assert.ok(r.premio >= 40000, `piso de 40% de 100 mil: ${r.premio}`);
  assert.equal(fichas.resumo('Ana').saldo, antes + r.premio, 'sem cobrar nada');
  assert.equal(acertos.length, n);
  assert.ok((await pedir({ acao: 'presente' })).erro);
});
