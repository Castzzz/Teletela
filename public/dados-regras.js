// Regras da mesa de dados, iguais no servidor (server/jogos/dados.js) e na tela (dados.js).
// Pagamentos em décimos e já com a aposta: 23 = ×2,3. A banca fica com uns 3% a 5% em toda casa.
export const PAGA = { baixo: 23, sete: 58, alto: 23, par: 19, dupla: 58, impar: 19,
  s2: 350, s3: 175, s4: 116, s5: 87, s6: 70, s8: 70, s9: 87, s10: 116, s11: 175, s12: 350 };
export const TEMPO_APOSTAS = 20e3; // a partir da primeira ficha da rodada
export const TEMPO_MAO = 10e3;     // quem está com os dados tem esse tempo; depois rolam sozinhos
export const TEMPO_ROLANDO = 2600; // os dados quicando na mesa
export const PAUSA_RESULTADO = 5e3;

export const casaValida = alvo => typeof alvo === 'string' && Object.hasOwn(PAGA, alvo);
export function casaGanha(alvo, [a, b]) {
  const n = a + b;
  if (alvo[0] === 's' && alvo !== 'sete') return Number(alvo.slice(1)) === n;
  return { baixo: n < 7, sete: n === 7, alto: n > 7, par: n % 2 === 0, impar: n % 2 === 1, dupla: a === b }[alvo];
}
