// Mede o RTP do Portais como no servidor (com o giro garantido e o arredondamento).
// Uso: node scripts/simular-portais.mjs [girar|ante|bonus] [segundos] [aposta]
// O prêmio varia muito: 50 s dão uma margem de ~2,5 pontos; rode vários em paralelo e tire a média.
import { criarMotor, precoCompra } from '../public/portais-motor.js';
import { PITY_SECOS } from '../server/jogos/portais.js';

const [modo = 'girar', segundos = '50', aposta = '100'] = process.argv.slice(2);
const A = Number(aposta), custo = modo === 'girar' ? A : precoCompra(modo, A);
const motor = criarMotor();
let n = 0, pago = 0, secos = 0, zeros = 0, lucro = 0, bonus = 0, lote = 0, maior = 0;
const valores = [];
const lotes = [], fim = Date.now() + Number(segundos) * 1000;
while (Date.now() < fim) {
  const j = motor.jogar(A, modo, { semMorto: modo === 'girar' && secos >= PITY_SECOS });
  const p = Math.round(j.total);
  secos = p ? 0 : secos + 1;
  n++; pago += p; lote += p; maior = Math.max(maior, p / A);
  valores.push(p / custo);
  if (!p) zeros++;
  if (p >= custo) lucro++;
  if (j.bonus.length) bonus++;
  if (n % 2000 === 0) { lotes.push(lote / (2000 * custo)); lote = 0; }
}
const rtp = pago / (n * custo);
const desvio = Math.sqrt(lotes.reduce((s, x) => s + (x - rtp) ** 2, 0) / Math.max(1, lotes.length - 1));
const pc = x => (x * 100).toFixed(1) + '%';
const med = valores.sort((a, b) => a - b)[valores.length >> 1];
console.log(`${modo} aposta ${A}: ${n} jogadas · RTP ${pc(rtp)} ± ${pc(1.96 * desvio / Math.sqrt(lotes.length))} · zero ${pc(zeros / n)} · paga o custo ou mais ${pc(lucro / n)} · mediana ${med.toFixed(2)}× · maior ${Math.round(maior)}× · bônus 1 em ${Math.round(n / Math.max(1, bonus))}`);
