// Conta pro servidor por que a conexão caiu ou ficou instável, pra dar pra separar internet ruim de app travado.
// Um relógio de meio segundo que atrasa mostra quanto tempo o app ficou sem responder.
const PASSO = 500, MEMORIA = 60e3;

export function criarSaudeConexao({ enviar, agora = () => performance.now(), oculto = () => document.hidden }) {
  let ultimo = agora(), estavaOculto = oculto(), travadas = [], falhas = 0, caiu = null;
  function bater() {
    const t = agora(), escondido = oculto(), atraso = Math.round(t - ultimo - PASSO);
    // Janela escondida tem o relógio atrasado de propósito pelo sistema: não é travada.
    if (atraso > 300 && !escondido && !estavaOculto) travadas.push({ t, atraso });
    travadas = travadas.filter(x => t - x.t < MEMORIA);
    ultimo = t; estavaOculto = escondido;
  }
  const pior = () => { bater(); return travadas.reduce((m, x) => Math.max(m, x.atraso), 0); };
  return {
    bater,
    pingFalhou() { falhas++; },
    pingVoltou() {
      if (!falhas) return;
      enviar({ tipo: 'instavel', falhas, travou: pior() });
      falhas = 0;
    },
    caiu(motivo) { if (!caiu) caiu = { motivo, t: agora(), travou: pior() }; falhas = 0; },
    voltou() {
      if (!caiu) return;
      enviar({ tipo: 'queda', motivo: caiu.motivo, fora: Math.round(agora() - caiu.t), travou: caiu.travou });
      caiu = null;
    },
    ligar() { return setInterval(bater, PASSO); },
  };
}
