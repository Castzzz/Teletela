// Bacará na call: a mesa inteira aposta no jogador, na banca, no empate ou nos pares, e as cartas
// saem sozinhas. O sapato tem 8 baralhos e é novo a cada mão, então não adianta contar carta.
import { randomInt } from 'node:crypto';
import { criarMesaDeCasas } from './mesa-de-casas.js';
import { TEMPO_APOSTAS, PAUSA_RESULTADO, BARALHOS, casaValida, jogarMao, pagaCasa, pontos, roteiro } from '../../public/bacara-regras.js';

const BARALHO = ['♠', '♥', '♦', '♣'].flatMap(n => ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].map(v => v + n));
export function puxarCartas(sorte = randomInt) {
  const tiradas = new Set();
  while (tiradas.size < 6) tiradas.add(sorte(BARALHO.length * BARALHOS));
  return [...tiradas].map(n => BARALHO[n % BARALHO.length]);
}
// Chances com 8 baralhos (os pares quase não mudam com quem vence): só pra saber quanto da aposta corre risco.
const VENCE = { jogador: .4462, banca: .4586, empate: .0952 }, PAR = .0747;
const DESFECHOS = Object.entries(VENCE).flatMap(([vencedor, p]) => [true, false].flatMap(parj => [true, false].map(parb =>
  [p * (parj ? PAR : 1 - PAR) * (parb ? PAR : 1 - PAR), { mao: { vencedor, parj, parb } }])));

export function criarMesasBacara({ puxar = puxarCartas, ...opcoes }) {
  return criarMesaDeCasas({ ...opcoes, regras: {
    nome: 'bacara', fama: 'bacara', tempoApostas: TEMPO_APOSTAS, pausaResultado: PAUSA_RESULTADO, historico: 48,
    preparar(mesa) { mesa.mao = null; },
    alvoValido: casaValida,
    fechar(mesa, { agendar, pagar }) {
      mesa.fase = 'cartas';
      mesa.mao = jogarMao(puxar());
      agendar(roteiro(mesa.mao).fim, pagar);
    },
    paga: (mesa, alvo) => pagaCasa(alvo, mesa.mao),
    desfechos: () => DESFECHOS,
    resumo: ({ mao }) => ({ vencedor: mao.vencedor, pontos: [pontos(mao.jogador), pontos(mao.banca)] }),
    visivel: mesa => ({ mao: mesa.mao }),
  } });
}
