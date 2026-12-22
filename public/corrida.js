// A corrida de cavalos em números, sem desenho: quem são os cavalos, os tempos e onde cada um
// está em cada instante. O servidor sorteia a ordem de chegada e uma semente; com as duas, todo
// mundo da call vê exatamente a mesma corrida, com as mesmas ultrapassagens.
export const CAVALOS = ['Pangaré Turbo', 'Boleto Vencido', 'Dona Encrenca', 'Café sem Açúcar', 'Trovão de Chinelo', 'Vovô Ligeiro'];
export const TEMPO_APOSTAS = 30e3;
export const LARGADA = 1800;          // a buzina antes de o portão abrir
export const CORRENDO = 13e3;         // do portão até o vencedor cruzar
export const CHEGADA = 2700;          // os outros cruzam e o galope acalma
export const TEMPO_CORRIDA = LARGADA + CORRENDO + CHEGADA;
export const PAUSA_RESULTADO = 8e3;

// Sorteio com semente (mulberry32): o mesmo número dá sempre a mesma sequência.
function comSemente(a) {
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Devolve posicoes(ms desde a largada) → pra cada cavalo (0 a 5), 0 no portão e 1 na linha de chegada.
export function montarCorrida(ordem, semente) {
  const r = comSemente(semente);
  let atraso = 0;
  const cavalos = [];
  ordem.forEach((cavalo, lugar) => {
    if (lugar) atraso += .006 + r() * .02;
    // Três ondas que somem na largada e na chegada: é o que faz um passar o outro no meio.
    // A soma das inclinações fica abaixo de 1, então ninguém anda pra trás.
    cavalos[cavalo] = { fim: 1 + atraso, ondas: [.055, .035, .022].map(a => (r() * 2 - 1) * a) };
  });
  return ms => cavalos.map(({ fim, ondas }) => {
    const u = Math.max(0, ms) / CORRENDO / fim;
    if (u >= 1) {
      // Passou da linha: continua galopando e vai perdendo o embalo.
      const s = (u - 1) * fim, passo = 1 + ondas.reduce((t, a, k) => t + a * (k + 1) * Math.PI * Math.cos((k + 1) * Math.PI), 0);
      return 1 + passo * (s - s * s * 1.6);
    }
    // Arranca de parado nos primeiros instantes.
    const arranque = u < .06 ? u * u / .12 : u - .03;
    return arranque / .97 + ondas.reduce((t, a, k) => t + a * Math.sin((k + 1) * Math.PI * u), 0) * Math.min(1, u / .1);
  });
}
