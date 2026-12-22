// Simulador de balanço do cassino clicker: joga 30 dias com perfis diferentes e mostra,
// por dia, o F$/s, os andares e máquinas abertos e as coins que saem do câmbio (que têm que
// seguir mais ou menos a curva das máquinas antigas, que davam até ~2 mil coins/h).
// Uso: node scripts/simular-clicker.mjs [dias]   (CAMBIO=0.1: troca enquanto o pacote custa
// até 10% do F$ guardado, no fim de cada sessão)
import * as K from '../public/cassino-clicker.js';

const DIAS = Number(process.argv[2]) || 30;
// Pra calibrar: R=razão de custo entre andares, S=razão de produção (sobrescreve a tabela).
const R = Number(process.env.R) || 0, S = Number(process.env.S) || 0;
if (R && S) {
  K.IDS.forEach((id, k) => { K.MAQ[id].custo = 15 * R ** k; K.MAQ[id].fps = 0.1 * S ** k; });
  const pos = { a1: 'caca', a2: 'mesadados', vip: 'bacara' }; // andar custa ~1× a máquina que libera
  for (const a of K.ANDARES) if (pos[a.id]) a.custo = K.MAQ[pos[a.id]].custo;
  for (const m of Object.values(K.MELHORIAS)) if (m.tipo === 'maq') m.custo = K.MAQ[m.maq].custo * K.TIERS[K.TIERS.findIndex(t => t.tem === m.tem)].custo;
}
const SO = process.env.PERFIL;
const FRACAO = Number(process.env.CAMBIO) || 0.1;
if (process.env.CC) K.CAMBIO.cresce = Number(process.env.CC); // pra calibrar o câmbio
const DIA = 24 * K.HORA;

const PERFIS = {
  // joga 3× por dia, 30 min cada, clicando 6/s e pegando todo evento que aparece
  ativo:   { sessoes: [9, 14, 21], minutos: 30, cps: 6 },
  // abre 4× por dia, 3 min, clica pouco
  casual:  { sessoes: [8, 12, 18, 22], minutos: 3, cps: 1 },
  // abre 1× por dia, 2 min
  sumido:  { sessoes: [20], minutos: 2, cps: 0.5 },
};

function ganhoDe(c, ctx, f) {
  const antes = K.fpsBase(c, ctx);
  const copia = structuredClone(c);
  f(copia);
  return K.fpsBase(copia, ctx) - antes;
}
// Compra gulosa: sempre o que se paga mais rápido (custo / F$/s a mais).
function comprar(c, ctx) {
  for (let volta = 0; volta < 500; volta++) {
    const opcoes = [];
    for (const id of K.IDS) {
      if (!K.maqLiberada(c, id)) continue;
      const custo = K.custoMaq(c, id);
      const d = ganhoDe(c, ctx, x => { x.maq[id]++; K.conferirConquistas(x); });
      if (d > 0) opcoes.push({ custo, nota: custo / d, f: () => K.acoesClicker.comprar(c, id, 1, ctx) });
      if (c.maq[id] > 0 && !c.ger[id] && K.custoGerente(id) <= c.fat && K.custoGerente(id) < K.fpsMaquina(c, id, ctx) * 8 * 3600) {
        opcoes.push({ custo: K.custoGerente(id), nota: 0, f: () => K.acoesClicker.gerente(c, id) });
      }
    }
    for (const [id, m] of Object.entries(K.MELHORIAS)) {
      if (c.mel[id] || !K.melhoriaLiberada(c, id)) continue;
      if (m.tipo === 'maq') {
        const d = ganhoDe(c, ctx, x => { x.mel[id] = true; });
        if (d > 0) opcoes.push({ custo: m.custo, nota: m.custo / d, f: () => K.acoesClicker.melhoria(c, id) });
      } else if (m.custo <= c.fat * 0.2) opcoes.push({ custo: m.custo, nota: 0, f: () => K.acoesClicker.melhoria(c, id) });
    }
    // andar novo: conta junto com a 1ª máquina que ele libera
    const prox = K.proximoAndar(c);
    if (prox) {
      const libera = K.IDS.find(id => !K.maqLiberada(c, id) && (prox.vip ? K.MAQ[id].vip : K.MAQ[id].libera === K.ANDARES.indexOf(prox)));
      if (libera) {
        const custo = prox.custo + K.MAQ[libera].custo;
        const d = ganhoDe(c, ctx, x => { if (prox.vip) x.vip = true; else x.andares++; x.maq[libera]++; });
        if (d > 0) opcoes.push({ custo, nota: custo / d, f: () => K.acoesClicker.andar(c) });
      }
    }
    opcoes.sort((a, b) => a.nota - b.nota);
    const melhor = opcoes[0];
    if (!melhor || melhor.custo > c.fat) return;
    if (!melhor.f().ok) return;
  }
}

function simular(nome, p) {
  const t0 = Date.UTC(2027, 0, 3, 6);
  const c = K.novoClicker(t0);
  // metade do bônus de lugar: quem não caprichou na arrumação
  const ctx = { cardapio: 3, famaTotal: 0, lugar: Object.fromEntries(K.IDS.map(id => [id, 0.15])) };
  let visto = t0, coins = 0, eventos = 0, coinsDia = 0;
  const linhas = [];
  let clickAcum = 0;
  for (let d = 0; d < DIAS; d++) {
    for (const h of p.sessoes) {
      const ini = t0 + d * DIA + (h - 9) * K.HORA;
      // tempo fora: só rende quem tem gerente depois de 2 h
      if (ini > c.ultimo) K.avancarClicker(c, ini, ctx, visto);
      visto = ini;
      for (let s = 0; s < p.minutos * 60; s++) {
        const t = ini + s * 1000;
        K.avancarClicker(c, t, ctx, t);
        clickAcum += p.cps;
        if (clickAcum >= 1) { const n = Math.floor(clickAcum); clickAcum -= n; c.ultLote = t - 1000; K.acoesClicker.cliques(c, n, ctx, t); }
        for (const ev of K.eventosEm(c, t)) { K.acoesClicker.evento(c, ev.id, ctx, t); eventos++; }
        if (s % 30 === 0) comprar(c, ctx);
      }
      // câmbio no fim da sessão: troca enquanto o pacote custa até FRACAO do F$ guardado
      const dia = d;
      while (K.precoCambio(K.comprasHoje(c, dia)) <= c.fat * FRACAO) {
        const r = K.acoesClicker.cambio(c, dia, ctx);
        coins += r.coins; coinsDia += r.coins;
      }
      visto = ini + p.minutos * 60e3;
    }
    const fps = K.fpsBase(c, ctx);
    linhas.push({ dia: d + 1, fps: fps.toExponential(2), total: c.total.toExponential(2),
      predio: K.andaresAbertos(c).map(a => a.sigla).join(''), tipos: K.IDS.filter(id => c.maq[id] > 0).length,
      maq: K.IDS.filter(id => c.maq[id] > 0).map(id => c.maq[id]).join('/'), pacotes: K.comprasHoje(c, d), coinsDia,
      coins: Math.round(coins), conq: Object.keys(c.conq).length, ger: Object.keys(c.ger).length,
      mel: Object.keys(c.mel).length, setes: c.stats.setes, eventos });
    coinsDia = 0;
  }
  console.log(`\n== ${nome} ==`);
  console.table(linhas.filter(l => [1, 2, 3, 5, 7, 10, 14, 18, 21, 25, 30].includes(l.dia) || l.dia === DIAS));
  console.log('★ extras pelo faturamento:', K.estrelasFaturamento(c));
}

for (const [nome, p] of Object.entries(PERFIS)) if (!SO || SO === nome) simular(nome, p);
