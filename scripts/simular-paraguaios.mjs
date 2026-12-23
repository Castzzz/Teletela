// Mede o retorno (RTP) dos Paraguaios como no servidor, com a proteção contra giro seco e o arredondamento.
// Uso: node scripts/simular-paraguaios.mjs [modos separados por vírgula] [segundos] [processos] [motor]
// Ex.: node scripts/simular-paraguaios.mjs bonus,super 45 10
// Mostra quanto volta do preço em cada faixa de sorte (p10 = as 10% piores) e o nível médio da turma no fim.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const A = 100;
if (!isMainThread) {
  const { modo, fim, arquivo } = workerData;
  const { criarMotor, precoCompra } = await import(arquivo);
  const { PITY_SECOS } = await import('../server/jogos/comilanca.js');
  const motor = criarMotor(), custo = modo === 'girar' ? A : precoCompra(modo, A);
  const v = [], niveis = [0, 0, 0, 0, 0, 0, 0, 0]; let secos = 0, saideiras = 0;
  while (Date.now() < fim) {
    const j = motor.jogar(A, modo, { semMorto: modo === 'girar' && secos >= PITY_SECOS });
    const premio = Math.round(j.total);
    secos = premio ? 0 : secos + 1;
    v.push(premio / custo); saideiras += j.saideiras;
    [j.base, ...j.bonus].slice(0, 8).forEach((r, i, todas) => { niveis[i] += Object.values((todas[i] ?? r).niveis).reduce((a, b) => a + b, 0) / 4 + 1; });
    for (let i = 1 + j.bonus.length; i < 8; i++) niveis[i] += Object.values((j.bonus.at(-1) ?? j.base).niveis).reduce((a, b) => a + b, 0) / 4 + 1;
  }
  parentPort.postMessage({ modo, v, niveis, saideiras });
} else {
  const [lista = 'girar,caca,pipoca,grade,urubu,bonus,super', segundos = '45', processos = '10', motor = 'public/comilanca-motor.js'] = process.argv.slice(2);
  const modos = lista.split(','), fim = Date.now() + Number(segundos) * 1000, arquivo = pathToFileURL(resolve(motor)).href;
  const partes = await Promise.all(Array.from({ length: Math.max(modos.length, Number(processos)) }, (_, i) => new Promise((ok, erro) => {
    new Worker(new URL(import.meta.url), { workerData: { modo: modos[i % modos.length], fim, arquivo } }).once('message', ok).once('error', erro);
  })));
  const pc = x => (x * 100).toFixed(x < .1 ? 1 : 0) + '%';
  for (const modo of modos) {
    const minhas = partes.filter(p => p.modo === modo), v = minhas.flatMap(p => p.v).sort((a, b) => a - b), n = v.length;
    const m = v.reduce((a, b) => a + b, 0) / n, dp = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / n);
    const q = p => pc(v[Math.floor(n * p)]), acima = x => pc(v.filter(y => y >= x).length / n);
    console.log(`${modo}: ${n} jogadas · RTP ${(m * 100).toFixed(1)}% ± ${(196 * dp / Math.sqrt(n)).toFixed(1)} · zero ${pc(v.filter(x => !x).length / n)} · volta do preço: p10 ${q(.1)} p25 ${q(.25)} mediana ${q(.5)} p75 ${q(.75)} p90 ${q(.9)} p99 ${q(.99)} · metade ou mais ${acima(.5)} · se paga ${acima(1)} · 3× ou mais ${acima(3)} · maior ${v.at(-1).toFixed(1)}×`);
    if (modo === 'bonus' || modo === 'super') console.log(`  nível médio por giro (entrada, 1º…): ${minhas.reduce((t, p) => t.map((x, i) => x + p.niveis[i]), [0, 0, 0, 0, 0, 0, 0, 0]).map(x => (x / n).toFixed(1)).join(' ')} · saideira ${pc(minhas.reduce((t, p) => t + p.saideiras, 0) / n)}`);
  }
}
