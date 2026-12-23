// Corrida de cavalos na call: seis cavalos, cotação nova a cada páreo. Dá pra apostar em quem
// vence (v1 a v6) ou em quem chega no pódio, entre os três primeiros (p1 a p6). A corrida é
// sorteada aqui com os mesmos pesos que viram cotação; a tela só anima (public/corrida.js).
import { randomInt } from 'node:crypto';
import { criarMesaDeCasas } from './mesa-de-casas.js';
import { TEMPO_APOSTAS, TEMPO_CORRIDA, PAUSA_RESULTADO } from '../../public/corrida.js';

const PESOS = [28, 22, 17, 14, 11, 8]; // do favorito ao azarão, antes de embaralhar
export const VOLTA = .95;              // quanto volta, em média, pra quem aposta

const entre0e1 = () => randomInt(2 ** 32) / 2 ** 32;

// Chance de cada um vencer e de ficar entre os três, tirando um cavalo por vez na proporção dos pesos.
export function chances(pesos) {
  const total = pesos.reduce((a, b) => a + b, 0);
  const vence = pesos.map(p => p / total), podio = [...vence];
  for (let a = 0; a < pesos.length; a++) for (let b = 0; b < pesos.length; b++) {
    if (b === a) continue;
    const segundo = vence[a] * pesos[b] / (total - pesos[a]);
    podio[b] += segundo;
    for (let c = 0; c < pesos.length; c++) if (c !== a && c !== b) podio[c] += segundo * pesos[c] / (total - pesos[a] - pesos[b]);
  }
  return { vence, podio };
}
// Os 120 pódios possíveis com a chance de cada um (quem ficou de fora vem depois, em qualquer ordem).
export function podios(pesos) {
  const total = pesos.reduce((a, b) => a + b, 0), lista = [], cavalos = pesos.map((_, i) => i);
  for (const a of cavalos) for (const b of cavalos) for (const c of cavalos) {
    if (a === b || b === c || a === c) continue;
    const chance = pesos[a] / total * pesos[b] / (total - pesos[a]) * pesos[c] / (total - pesos[a] - pesos[b]);
    lista.push([chance, { ordem: [a, b, c, ...cavalos.filter(i => i !== a && i !== b && i !== c)] }]);
  }
  return lista;
}
// Cotação em décimos, sempre arredondada pra baixo.
export function cotacoes(pesos) {
  const { vence, podio } = chances(pesos);
  return { v: vence.map(p => Math.floor(VOLTA / p * 10)), p: podio.map(p => Math.floor(VOLTA / p * 10)) };
}
export function sortearPesos(aleatorio = entre0e1) {
  const pesos = PESOS.map(p => p * (.88 + aleatorio() * .24));
  for (let i = pesos.length - 1; i > 0; i--) { const j = Math.floor(aleatorio() * (i + 1)); [pesos[i], pesos[j]] = [pesos[j], pesos[i]]; }
  return pesos;
}
export function sortearChegada(pesos, aleatorio = entre0e1) {
  const resto = pesos.map((_, i) => i), ordem = [];
  while (resto.length) {
    let alvo = aleatorio() * resto.reduce((t, i) => t + pesos[i], 0);
    let k = 0;
    while (k < resto.length - 1 && (alvo -= pesos[resto[k]]) >= 0) k++;
    ordem.push(resto.splice(k, 1)[0]);
  }
  return ordem;
}

export function criarMesasCavalos({ aleatorio = entre0e1, ...opcoes }) {
  return criarMesaDeCasas({ ...opcoes, regras: {
    nome: 'cavalos', fama: 'cavalos', tempoApostas: TEMPO_APOSTAS, pausaResultado: PAUSA_RESULTADO,
    preparar(mesa) {
      mesa.pesos = sortearPesos(aleatorio);
      mesa.cotacoes = cotacoes(mesa.pesos);
      mesa.ordem = null;
    },
    alvoValido: alvo => typeof alvo === 'string' && /^[vp][1-6]$/.test(alvo),
    fechar(mesa, { agendar, pagar }) {
      mesa.fase = 'correndo';
      mesa.ordem = sortearChegada(mesa.pesos, aleatorio);
      mesa.semente = randomInt(1e6);
      agendar(TEMPO_CORRIDA, pagar);
    },
    paga(mesa, alvo) {
      const cavalo = Number(alvo[1]) - 1, lugar = mesa.ordem.indexOf(cavalo);
      return lugar < (alvo[0] === 'v' ? 1 : 3) ? mesa.cotacoes[alvo[0]][cavalo] : 0;
    },
    desfechos: mesa => podios(mesa.pesos),
    // O histórico guarda a chegada inteira: dele sai a "forma" de cada cavalo na tela.
    resumo: mesa => ({ ordem: mesa.ordem, cotacao: mesa.cotacoes.v[mesa.ordem[0]] }),
    visivel: mesa => ({ cotacoes: mesa.cotacoes, ordem: mesa.ordem, semente: mesa.ordem ? mesa.semente : 0 }),
  } });
}

