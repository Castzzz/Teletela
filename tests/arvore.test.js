import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as R from '../public/cassino-regras.js';
import * as K from '../public/cassino-clicker.js';

const T0 = Date.UTC(2027, 0, 12, 15);
const com = (legado, estrelas = 50) => { const e = R.novoEstado(T0, estrelas, 2, legado); return e; };
const perto = (a, b) => assert.ok(Math.abs(a - b) <= Math.abs(b) * 1e-9 + 1e-9, `${a} ≠ ${b}`);

// Aprende o caminho mais curto até `id` (respeitando as regras de verdade).
function aprenderAte(e, id) {
  const veio = {}, fila = Object.keys(R.LEGADO).filter(k => R.LEGADO[k].raiz || R.legado(e, k));
  const visto = new Set(fila);
  while (fila.length && !visto.has(id)) {
    const k = fila.shift();
    for (const v of R.vizinhosLegado[k]) if (!visto.has(v) && !R.LEGADO[k].copa) { visto.add(v); veio[v] = k; fila.push(v); }
  }
  const caminho = [];
  for (let k = id; k; k = veio[k]) caminho.unshift(k);
  for (const k of caminho) if (!R.legado(e, k)) assert.ok(R.acoes.legado(e, k).ok, k);
}

test('árvore: todo poder tem caminho, ícone, efeito e lugar próprio no mapa', () => {
  const ids = Object.keys(R.LEGADO), M = R.MAPA_ARVORE;
  const alcancados = new Set(ids.filter(id => R.LEGADO[id].raiz));
  for (const id of alcancados) for (const v of R.vizinhosLegado[id]) if (!R.LEGADO[id].copa) alcancados.add(v);
  assert.equal(alcancados.size, ids.length);
  for (const a of ids) {
    const l = R.LEGADO[a];
    assert.ok(R.RAMOS[l.ramo] && l.liga.every(k => R.LEGADO[k]), a);
    assert.ok(fs.existsSync(new URL(`../public/cassino/arvore/${a}.png`, import.meta.url)), `falta o ícone de ${a}`);
    assert.ok(l.x > 60 && l.x < M.w - 60 && l.y > 60 && l.y < M.h - 60, a);
    assert.ok(Object.values(l.da).some(v => v > 0), a);
    assert.equal(l.custo, { 1: 1, 2: 2, 3: 3, copa: 5 }[l.camada]);
    if (l.copa) assert.ok(Object.values(l.da).some(v => v < 0), `${a}: copa sem contrapartida`);
    for (const b of ids) if (a < b) assert.ok(Math.hypot(l.x - R.LEGADO[b].x, l.y - R.LEGADO[b].y) >= 88, `${a} encosta em ${b}`);
  }
});

test('árvore: fazendo tudo, todo mês, leva no mínimo 6 temporadas pra completar', () => {
  assert.ok(R.ARVORE_TOTAL / R.ESTRELAS_TETO >= 6, `${R.ARVORE_TOTAL} estrelas dá ${(R.ARVORE_TOTAL / R.ESTRELAS_TETO).toFixed(1)} temporadas`);
  // o teto é de verdade: tudo no máximo e a árvore cheia não passam dele
  const e = com(Object.fromEntries(Object.keys(R.LEGADO).map(id => [id, 1])));
  for (const [id, m] of Object.entries(R.MELHORIAS)) e.niveis[id] = m.valores.length - 1;
  for (const id of Object.keys(R.FUNCIONARIOS)) e.funcionarios[id] = true;
  for (const c of Object.keys(R.CULTURAS)) e.culturas[c] = true;
  for (const [id, b] of Object.entries(R.BICHOS)) e.bichos[id] = Array.from({ length: b.max }, () => ({ comeu: null }));
  for (const id of Object.keys(R.FABRICAS)) e.fabricas[id] = { fila: [] };
  for (const id of K.IDS) e.clicker.maq[id] = 1;
  Object.assign(e.clicker, { andares: K.COMUNS, vip: true, total: 1e30 });
  for (let i = 0; i < 40; i++) e.conquistas[`c${i}`] = true;
  e.vilaNivel = 5; e.vilaPontos = 1e6;
  e.stats = Object.fromEntries(Object.keys(e.stats).map(k => [k, 1e9]));
  assert.deepEqual(R.faltamPorLado(e), { cassino: 0, fazenda: 0 });
  assert.ok(R.estrelasGanhas(e) <= R.ESTRELAS_TETO && R.estrelasGanhas(e) >= R.ESTRELAS_TETO - 1, String(R.estrelasGanhas(e)));
});

test('árvore: caminho, copa só com 10 estrelas no galho, uma por galho e sem servir de passagem', () => {
  const e = com({});
  assert.match(R.acoes.legado(e, 'mesas').erro, /Aprenda antes/);
  aprenderAte(e, 'heranca');
  const tem = R.estrelasNaArvore(e, 'cassino');
  assert.match(R.acoes.legado(e, 'copa_mao').erro, new RegExp(`10 ★ gastas no galho Cassino \\(tem ${tem}\\)`));
  for (const id of ['cofre', 'boteco', 'turno', 'fiado', 'calo']) R.acoes.legado(e, id);
  assert.ok(R.acoes.legado(e, 'copa_mao').ok);
  assert.match(R.acoes.legado(e, 'copa_casa').erro, /Trancado: você escolheu Rei da alavanca/);
  for (const id of Object.keys(R.LEGADO)) if (R.LEGADO[id].copa) assert.equal(R.rivalCopa(R.rivalCopa(id)), id);
  assert.equal(R.acoes.legado(e, 'copa_mao').erro, 'Você já aprendeu.');
  assert.equal(e.estrelas, 50 - R.estrelasNaArvore(e));
  // a ponte leva de um galho pro outro sem passar pelo tronco do vizinho
  assert.ok(R.acoes.legado(e, 'quente').ok && R.acoes.legado(e, 'vizinho').ok);
});

test('árvore: cada poder mexe no que promete', () => {
  const zero = com({}), ctx0 = R.ctxClicker(zero, T0);
  const cas = com({ alavanca: 1, calo: 1, mesas: 1, copa_mao: 1, socio: 1, boteco: 1 }), ctx = R.ctxClicker(cas, T0);
  perto(K.fpsBase(cas.clicker, ctx), K.fpsBase(zero.clicker, ctx0) * (1 + 0.03 - 0.03) * 1.10);
  perto(K.valorClique(cas.clicker, { ...ctx, arvoreFps: 0, arvoreAndar: null }, T0), K.valorClique(zero.clicker, ctx0, T0) * 4.25);
  perto(ctx.bonusFazenda - ctx0.bonusFazenda, 0.04);
  assert.equal(com({ heranca: 1 }).clicker.fat, 1e6);
  assert.equal(com({ heranca: 1 }).clicker.total, 0, 'herança não conta como faturamento');
  perto(R.precoBar(com({ bar: 1, copa_bar: 1 }), 'trigo'), R.precoBar(zero, 'trigo') * 1.17);
  perto(R.precoPrato(com({ cozinha: 1 }), 'pao'), R.precoPrato(zero, 'pao') * 1.10);
  perto(R.multiplicadorGeral(com({ fama: 1, cartaz: 1, praca: 1 })), 1.09);
  assert.equal(R.vagasCardapio(com({ cardapio: 1 })), R.vagasCardapio(zero) + 1);
  assert.equal(R.vagasBarraca(com({ feirante: 1 })), R.vagasBarraca(zero) + 1);
  assert.equal(R.filaDe(com({ oficina: 1 }), 'padaria'), R.filaDe(zero, 'padaria') + 1);
  assert.equal(R.cofreHoras(com({ cofre: 1 })), R.cofreHoras(zero) + 2);
  assert.equal(com({ canteiros: 1, sitio: 1 }).canteiros.length, zero.canteiros.length + 3);
  assert.equal(R.capacidadeCeleiro(com({ celeiro: 1 })), R.capacidadeCeleiro(zero) * 1.2);
  perto(R.tempoCultura(com({ adubo: 1, copa_safra: 1 }), 'milho', T0), R.tempoCultura(zero, 'milho', T0) * 0.82);
  assert.ok(R.tempoReceita(com({ copa_safra: 1 }), 'pao', T0) > R.tempoReceita(zero, 'pao', T0), 'a copa da safra atrasa as fábricas');
  assert.ok(Math.abs(R.tempoReceita(com({ engrenagem: 1, turbina: 1, copa_linha: 1 }), 'pao', T0) - R.tempoReceita(zero, 'pao', T0) * 0.76) <= 2);
  assert.ok(Math.abs(R.tempoBicho(com({ racao: 1, pasto: 1 }), 'galinha', T0) - R.tempoBicho(zero, 'galinha', T0) * 0.87) <= 2);
  const p = com({ padrinho: 1, pechincha: 1 }); p.clicker.fat = 1e9;
  assert.ok(R.custoPatrocinio(p, 'feira', T0) < R.custoPatrocinio(zero, 'feira', T0));
  assert.equal(R.acoes.patrocinio(p, 'feira', T0).ate, T0 + 2.5 * R.HORA);
  assert.equal(R.acoes.patrocinio(p, 'ministro', T0).ate, T0 + 4 * R.HORA);
  assert.equal(R.receberAjuda(com({ vizinho: 1 }), 100), 125);
  assert.equal(R.ativarAlavancaQuente(com({ quente: 1 }), 9999, T0) - T0, 4 * R.MIN);
  // Turno da noite: 3 h fora sem gerente rendem 3 h, não 2
  const noite = com({ turno: 1 }), dorme = com({});
  for (const e of [noite, dorme]) K.avancarClicker(e.clicker, T0 + 4 * R.HORA, R.ctxClicker(e, T0), T0);
  perto(noite.clicker.total, dorme.clicker.total * 1.5);
});

// As fatias vêm do simulador (COPAS=1): a alavanca dá de 0% a 10% do F$ do dia, e o câmbio de 20% a 100% das coins.
test('árvore: nenhuma copa é sempre pior que a rival', () => {
  const galho = { alavanca: 1, calo: 1, mesas: 1, bar: 1 }, tem = k => R.arvore({ legado: galho }, k), da = (id, k) => R.LEGADO[id].da[k] || 0;
  const cassino = (id, mao) => (1 + tem('fps') + da(id, 'fps')) * ((1 - mao) + mao * (1 + tem('clique') + da(id, 'clique')) / (1 + tem('clique')));
  const imperio = (id, bar, cambio) => 1 + bar * da(id, 'bar') / (1 + tem('bar')) + cambio * da(id, 'cambio') / 1.5;
  assert.ok(cassino('copa_mao', .10) > cassino('copa_casa', .10), 'quem vive na alavanca');
  assert.ok(cassino('copa_casa', .01) > cassino('copa_mao', .01), 'quem deixa as máquinas trabalhando');
  assert.ok(imperio('copa_banco', .50, .46) > imperio('copa_bar', .50, .46), 'quem vive do câmbio');
  assert.ok(imperio('copa_bar', .67, .20) > imperio('copa_banco', .67, .20), 'quem vive do bar');
  // e pro jogador normal a diferença é pequena: escolher "errado" não estraga a temporada
  assert.ok(Math.abs(cassino('copa_mao', .04) / cassino('copa_casa', .04) - 1) < .05);
  assert.ok(Math.abs(imperio('copa_bar', .67, .25) - imperio('copa_banco', .67, .25)) < .06);
});

test('árvore: replantar devolve tudo só na virada, sem dobrar nada', () => {
  const e = com({}, 30);
  for (const id of ['fama', 'sementes', 'sitio', 'ferramentas']) aprenderAte(e, id);
  e.culturas.uva = true;
  const gastas = R.estrelasNaArvore(e), bolso = e.estrelas;
  R.acoes.replantar(e, true);
  assert.equal(e.estrelas, bolso, 'nada volta antes da virada');
  const { novas, estado } = R.fimTemporada(e, T0 + R.DIA);
  assert.equal(estado.estrelas, bolso + novas + gastas);
  assert.deepEqual(estado.legado, {});
  assert.equal(estado.canteiros.length, 5);
  assert.ok(!estado.replantar && !estado.culturas.uva);
  // quem demora uma temporada pra reaprender o Banco ainda acha as sementes lá
  const depois = R.fimTemporada(estado, T0 + 2 * R.DIA).estado;
  aprenderAte(depois, 'sementes');
  assert.ok(depois.sementesGuardadas.uva);
  // sem replantar, a árvore atravessa a virada e já entrega o começo da temporada
  R.acoes.replantar(e, false);
  const segue = R.fimTemporada(e, T0 + R.DIA).estado;
  assert.equal(segue.legado.sitio, 1);
  assert.equal(segue.canteiros.length, 8);
  assert.ok(Object.values(segue.materiais).every(q => q === 3));
});

test('árvore: quem gastou na lista antiga recebe as estrelas de volta uma vez só', () => {
  const e = com({ fama: 4, celeiro: 2, sementes: 1 }, 2);
  delete e.arvore2; e.culturas.uva = true;
  assert.equal(R.acertarArvore(e), 5 + 2 + 1);
  assert.equal(e.estrelas, 10);
  assert.deepEqual(e.legado, {});
  assert.ok(e.sementesReplante.uva, 'as sementes esperam o Banco ser reaprendido');
  assert.equal(R.acertarArvore(e), 0);
  assert.equal(e.estrelas, 10);
});

// Um nome errado só quebrava quando o sorteio passava por ali (material caindo na colheita).
test('cassino: a tela e o servidor só usam nomes que existem nas regras', () => {
  for (const arq of ['public/cassino.js', 'public/cassino-clicker-ui.js', 'server/jogos/cassino.js']) {
    const fonte = fs.readFileSync(new URL(`../${arq}`, import.meta.url), 'utf8');
    const faltam = (regex, modulo) => [...new Set([...fonte.matchAll(regex)].map(m => m[1]))].filter(n => !(n in modulo));
    assert.deepEqual(faltam(/\bR\.([\w$]+)/g, R), [], arq);
    assert.deepEqual(faltam(/\b(?:CK|K)\.([\w$]+)/g, K), [], arq);
  }
});

test('árvore: canteiros, vaga e celeiro valem além do máximo da loja, e a fazenda cheia comporta', () => {
  const e = com({ feirante: 1, celeiro: 1 });
  e.estrelas = 50; e.fichas = 1e9; e.vilaNivel = 3;
  e.niveis.terreno = 4; e.niveis.barraca = 4; e.niveis.celeiro = 10; e.niveis.horta = 1;
  assert.equal(R.vagasBarraca(e), 9);
  assert.equal(R.capacidadeCeleiro(e), 1800);
  for (const id of Object.keys(R.FABRICAS)) e.fabricas[id] ??= { fila: [] };
  for (const [tipo, b] of Object.entries(R.BICHOS)) while (e.bichos[tipo].length < b.max) e.bichos[tipo].push({ comeu: null, nome: 'x' });
  e.arvores = [{ tipo: 'laranjeira', plantado: T0, colhidas: 0 }];
  e.fazendaDecor = Object.fromEntries(Object.keys(R.DECOR_FAZENDA).map(k => [k, true]));
  for (let i = 0; i < 10; i++) e.canteiros.push({ cultura: 'trigo', plantado: T0 });
  R.garantirFazendaLayout(e);
  while (R.custoMelhoria(e, 'canteiros') != null) {
    e.materiais = Object.fromEntries(Object.keys(R.MATERIAIS).map(k => [k, 99]));
    assert.ok(R.acoes.melhorar(e, 'canteiros').ok);
  }
  assert.equal(e.canteiros.length, 30);
  // aprende com tudo comprado: entram no campo, sem empurrar as plantas do conjunto extra
  for (const id of ['canteiros', 'adubo', 'engrenagem', 'mao_boa', 'oficina', 'sitio']) assert.ok(R.acoes.legado(e, id).ok, id);
  const { blocos } = R.conjuntosCanteiros(e);
  assert.deepEqual(blocos.map(b => b.length), [10, 10, 3, 10]);
  assert.ok(blocos.at(-1).every(i => e.canteiros[i]?.cultura === 'trigo'));
  assert.equal(e.fazendaLayout.campo.length, 4);
  assert.equal(R.conflitosLayoutFazenda(e).size, 0);
  R.garantirFazenda(e);
  assert.equal(e.canteiros.length, 33, 'abrir de novo não cria mais canteiro');
});

test('árvore: sem espaço pro conjunto novo, a estrela não é gasta', () => {
  const e = com({}); e.estrelas = 5; e.fichas = 1e9;
  e.niveis.canteiros = 15; while (e.canteiros.length < 20) e.canteiros.push(null);
  for (const id of Object.keys(R.FABRICAS)) e.fabricas[id] ??= { fila: [] };
  for (const [tipo] of Object.entries(R.BICHOS)) e.bichos[tipo].push({ comeu: null, nome: 'x' });
  R.garantirFazendaLayout(e);
  assert.match(R.acoes.legado(e, 'canteiros').erro, /Sem espaço/);
  assert.deepEqual([e.estrelas, e.canteiros.length], [5, 20]);
});
