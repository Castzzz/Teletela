// O servidor soma o prêmio na hora do sorteio, antes da animação. Estas travas impedem o contador de
// coins de entregar o final: enquanto o giro não termina, ele mostra só a aposta saindo.
let preso = 0, esperando = 0;

export const premioPreso = () => preso;
export const contadorParado = () => esperando > 0; // pediu o giro e ainda não sabe o prêmio

// Sem valor: trava já no clique, porque o saldo novo pode chegar antes da resposta. Depois, chegou(prêmio).
export function prenderCarteira(premio = null) {
  let valor = premio, solta = false;
  if (valor == null) esperando++; else preso += valor;
  return {
    chegou(p) { if (solta || valor != null) return; valor = p; esperando--; preso += p; },
    soltar() {
      if (solta) return;
      solta = true;
      if (valor == null) esperando--; else preso -= valor;
      window.dispatchEvent(new Event('teletela-carteira-solta'));
    },
  };
}
