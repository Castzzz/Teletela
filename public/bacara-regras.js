// Regras do bacará, iguais no servidor (server/jogos/bacara.js) e na tela (bacara.js). Cada lado
// recebe duas cartas e quem chega mais perto de 9 ganha; a terceira carta sai sozinha, pela tabela.
// Pagamentos em décimos e já com a aposta: 20 = ×2. No empate, jogador e banca devolvem a aposta.
export const PAGA = { jogador: 20, banca: 19.5, empate: 100, parj: 130, parb: 130 };
export const TEMPO_APOSTAS = 20e3; // a partir da primeira ficha da rodada
export const PAUSA_RESULTADO = 6e3;
export const BARALHOS = 8;

export const casaValida = alvo => typeof alvo === 'string' && Object.hasOwn(PAGA, alvo);
const valorCarta = c => { const v = c.slice(0, -1); return v === 'A' ? 1 : Number(v) % 10 || 0; }; // 10 e figuras valem 0
export const pontos = cartas => cartas.reduce((t, c) => t + valorCarta(c), 0) % 10;
const par = cartas => cartas[0].slice(0, -1) === cartas[1].slice(0, -1);

// A banca puxa ou não conforme a terceira carta do jogador.
function bancaPuxa(pb, terceira) {
  if (terceira == null) return pb <= 5;
  const t = valorCarta(terceira);
  return pb <= 2 || (pb === 3 && t !== 8) || (pb === 4 && t >= 2 && t <= 7) || (pb === 5 && t >= 4 && t <= 7) || (pb === 6 && (t === 6 || t === 7));
}
// Recebe até 6 cartas na ordem em que saem do sapato e devolve a mão inteira.
export function jogarMao([j1, b1, j2, b2, ...resto]) {
  const jogador = [j1, j2], banca = [b1, b2];
  const natural = pontos(jogador) >= 8 || pontos(banca) >= 8;
  if (!natural) {
    if (pontos(jogador) <= 5) jogador.push(resto.shift());
    if (bancaPuxa(pontos(banca), jogador[2])) banca.push(resto.shift());
  }
  const pj = pontos(jogador), pb = pontos(banca);
  return { jogador, banca, vencedor: pj > pb ? 'jogador' : pb > pj ? 'banca' : 'empate', parj: par(jogador), parb: par(banca) };
}
export function pagaCasa(alvo, { vencedor, parj, parb }) {
  if (alvo === 'parj') return parj ? PAGA.parj : 0;
  if (alvo === 'parb') return parb ? PAGA.parb : 0;
  if (vencedor === alvo) return PAGA[alvo];
  return vencedor === 'empate' ? 10 : 0;
}

// Quando cada carta chega e vira, em ms desde que as apostas fecharam. As duas do jogador, as duas
// da banca e só então as terceiras, uma por vez, que é onde a mão se decide.
export function roteiro({ jogador, banca }) {
  const cartas = [['jogador', 0, 0, 1500], ['banca', 0, 300, 2600], ['jogador', 1, 600, 1800], ['banca', 1, 900, 2900]];
  let t = 3900;
  if (jogador[2]) { cartas.push(['jogador', 2, t, t + 900]); t += 1900; }
  if (banca[2]) { cartas.push(['banca', 2, t, t + 900]); t += 1900; }
  return { cartas: cartas.map(([lado, i, chega, vira]) => ({ lado, i, chega, vira })), fim: t };
}
