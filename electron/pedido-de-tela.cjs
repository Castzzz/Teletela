// Responde ao getDisplayMedia do app: qual tela ou janela vai ser capturada.
// No Wayland quem escolhe é a janelinha do sistema (portal), que abre a cada captura. Listar as telas antes já é
// uma captura: a pessoa escolhia, a lista era jogada fora e a janelinha abria de novo pra transmissão de verdade.
// Lá vai só um id qualquer, e o portal pergunta uma vez.
function criarPedidoDeTela({ desktopCapturer, wayland, pegarEscolhida = () => null, plataforma = process.platform }) {
  let pedido = 1000; // um por vez: com id repetido, "lembrar a escolha" faria a 2ª tela copiar a 1ª sem perguntar
  return async (request, callback) => {
    try {
      if (wayland) return callback({ video: { id: `screen:${++pedido}:0`, name: 'Tela' } });
      const sources = await desktopCapturer.getSources({ types: ['screen', 'window'] });
      if (!sources || sources.length === 0) return callback({});
      const id = pegarEscolhida();
      const video = (id && sources.find(s => s.id === id)) || sources[0];
      // Windows/macOS: loopback pega o som do PC inteiro.
      // Linux: o som vem do "som_do_pc" (PipeWire/PulseAudio), anexado pela interface.
      if (plataforma === 'linux' || !request.audioRequested) callback({ video });
      else callback({ video, audio: 'loopback' });
    } catch (err) {
      console.error('[Electron] Erro no setDisplayMediaRequestHandler:', err);
      callback({});
    }
  };
}

module.exports = { criarPedidoDeTela };
