// Mede o retorno (RTP) do Portais como no servidor, com o giro garantido e o arredondamento.
// Uso: node scripts/simular-portais.mjs [aposta] [segundos] [processos]
// O bônus é raro e varia muito, então medir só girando oscila uns 5 pontos. Aqui metade dos processos
// gira (retorno da grade + chance de abrir cada bônus) e a outra metade só compra bônus (quanto cada
// tamanho rende). O retorno do giro e da Ante sai da soma das duas partes.
// Pra testar outros números sem mexer no motor: AJUSTES='{"repetir":0.03}' node scripts/simular-portais.mjs
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { criarMotor, precoCompra, premioInteiro, TETO, MAX_WILD_MULT } from '../public/portais-motor.js';
import { PITY_SECOS } from '../server/jogos/portais.js';

const pc = x => (x * 100).toFixed(1) + '%';

if (!isMainThread) {
  const { modo, A, fim } = workerData;
  const motor = criarMotor({ ajustes: JSON.parse(process.env.AJUSTES || '{}') }), r = { portais: [], modo, n: 0, base: 0, base2: 0, zeros: 0, lucro: 0, giros: {}, valores: [] };
  const custo = modo === 'girar' ? A : precoCompra(modo, A);
  let secos = 0;
  while (Date.now() < fim) {
    const j = motor.jogar(A, modo, { semMorto: modo === 'girar' && secos >= PITY_SECOS });
    const premio = premioInteiro(j.total), base = premioInteiro(j.base.total);
    secos = premio ? 0 : secos + 1;
    r.n++; r.base += base; r.base2 += base * base;
    if (!premio) r.zeros++;
    if (premio >= custo) r.lucro++;
    if (j.base.girosGanhos) {
      const g = r.giros[j.base.girosGanhos] ??= { n: 0, soma: 0 };
      g.n++; g.soma += j.total - j.base.total;
    }
    if (modo === 'bonus') r.portais.push([Math.max(0, ...j.bonus.flatMap(g => g.eventos.flatMap(e => (e.wilds || []).map(w => w.mult)))), premio / A]);
    if (modo === 'bonus' || r.n % 10 === 0) r.valores.push(premio / A);
  }
  parentPort.postMessage(r);
} else {
  const [aposta = '100', segundos = '40', processos = '9'] = process.argv.slice(2);
  const A = Number(aposta), P = Number(processos), fim = Date.now() + Number(segundos) * 1000;
  const modos = Array.from({ length: P }, (_, i) => ['bonus', 'girar', 'bonus', 'ante'][i % 4]);
  const partes = await Promise.all(modos.map(modo => new Promise((ok, erro) => {
    new Worker(new URL(import.meta.url), { workerData: { modo, A, fim } }).once('message', ok).once('error', erro);
  })));
  const junto = {};
  for (const p of partes) {
    const t = junto[p.modo] ??= { n: 0, base: 0, base2: 0, zeros: 0, lucro: 0, giros: {}, valores: [], portais: [] };
    for (const k of ['n', 'base', 'base2', 'zeros', 'lucro']) t[k] += p[k];
    for (const v of p.valores) t.valores.push(v);
    for (const v of p.portais) t.portais.push(v);
    for (const [g, x] of Object.entries(p.giros)) { const y = t.giros[g] ??= { n: 0, soma: 0 }; y.n += x.n; y.soma += x.soma; }
  }
  const rende = g => junto.bonus.giros[g].soma / junto.bonus.giros[g].n; // coins de um bônus de g giros
  for (const [modo, t] of Object.entries(junto)) {
    const custo = modo === 'girar' ? A : precoCompra(modo, A), v = t.valores.sort((a, b) => a - b);
    const q = p => v[Math.floor(v.length * p)].toFixed(modo === 'bonus' ? 0 : 2) + '×';
    let rtp, margem;
    if (modo === 'bonus') {
      const m = v.reduce((a, b) => a + b, 0) / v.length;
      rtp = m * A / custo;
      margem = 1.96 * Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0)) / v.length * A / custo;
    } else {
      const base = t.base / t.n, dp = Math.sqrt(t.base2 / t.n - base * base) / Math.sqrt(t.n);
      const abre = Object.values(t.giros).reduce((s, x) => s + x.n, 0);
      const bonus = Object.entries(t.giros).reduce((s, [g, x]) => s + x.n * rende(g), 0) / t.n;
      rtp = (base + bonus) / custo;
      margem = 1.96 * (dp + bonus / Math.sqrt(abre)) / custo;
      console.log(`${modo}: grade ${pc(base / custo)} + bônus ${pc(bonus / custo)} · bônus 1 em ${Math.round(t.n / abre)} · zero ${pc(t.zeros / t.n)}`);
    }
    console.log(`${modo} aposta ${A}: ${t.n} jogadas · RTP ${pc(rtp)} ± ${pc(margem)} · paga o custo ou mais ${pc(t.lucro / t.n)} · p10 ${q(.1)} · mediana ${q(.5)} · p90 ${q(.9)} · p99 ${q(.99)} · maior ${v.at(-1).toFixed(0)}×`);
    if (modo === 'bonus') console.log('bonus: ' + [500, 1000, 2500, TETO].map(x => { const n = v.filter(y => y >= x).length; return `${x}× ou mais ${n ? '1 em ' + Math.round(v.length / n) : 'nenhum'}`; }).join(' · '));
    if (modo === 'bonus') {
      for (const [de, ate] of [[0, 10], [10, 50], [50, 100], [100, MAX_WILD_MULT], [MAX_WILD_MULT, Infinity]]) {
        const x = t.portais.filter(([m]) => m >= de && m < ate).map(([, p]) => p).sort((a, b) => a - b);
        if (x.length) console.log(`  maior Portal ${ate === Infinity ? 'no limite de ' + de : de + ' a ' + (ate - 1)}×: ${pc(x.length / t.portais.length)} dos bônus · menor ${x[0].toFixed(0)}× · mediana ${x[x.length >> 1].toFixed(0)}×`);
      }
    }
  }
}
