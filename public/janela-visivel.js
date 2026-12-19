// No app do PC a janela roda com backgroundThrottling desligado (a voz e o detector de fala não
// podem parar em segundo plano), e aí o Chromium diz que a página está sempre visível, mesmo
// minimizada. O Electron avisa quando a janela some de verdade; aqui document.hidden e
// visibilityState passam a refletir isso e o visibilitychange dispara, então tudo que já pausa
// "com a página escondida" (bichos, cassino, prévias, relógios, leitura de mensagens) pausa.
// No navegador e no celular nada muda.
const api = window.electronAPI;
if (api?.onJanelaVisivel) {
  const hidden = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden');
  const estado = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState');
  let escondida = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get() { return escondida || hidden.get.call(this); } });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get() { return escondida ? 'hidden' : estado.get.call(this); } });
  api.onJanelaVisivel((visivel) => {
    if (escondida === !visivel) return;
    escondida = !visivel;
    document.dispatchEvent(new Event('visibilitychange'));
  });
}
