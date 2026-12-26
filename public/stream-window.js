import { acompanharAparencia } from './window-appearance.js';
import { setupStreamVolumeControl, syncStreamVolumeControl, volumeNaRodinha } from './stream-volume-control.js';

const FIXADA = 'teletela_transmissao_fixada';

// Fixar por cima: só no app do PC, e não no Wayland (lá o compositor não deixa a janela escolher).
// A escolha fica guardada e vale pra próxima janela aberta.
function ligarFixar(janela) {
  const api = window.electronAPI;
  const botao = janela.document.querySelector('#pin-on-top');
  const selo = janela.document.querySelector('#titlebar-pinned');
  if (!botao || !api?.fixarTransmissao || api.isWayland) return;
  botao.hidden = false;
  const mostrar = (fixada) => {
    botao.setAttribute('aria-pressed', String(fixada));
    const texto = fixada ? 'Soltar (deixar de ficar por cima)' : 'Fixar por cima das outras janelas';
    botao.title = texto;
    botao.setAttribute('aria-label', texto);
    selo.hidden = !fixada;
  };
  let pendente = false;
  const aplicar = async (ligar) => {
    if (pendente) return; // clique repetido enquanto o app responde
    pendente = true;
    botao.disabled = true;
    let fixada;
    try { fixada = Boolean(await api.fixarTransmissao(ligar)); } catch { fixada = null; }
    pendente = false;
    if (janela.closed) return;
    botao.disabled = false;
    // Falha na conversa com o app não é "ficou solta": mostra solta, mas guarda a escolha.
    if (fixada === null) return mostrar(false);
    mostrar(fixada);
    try { localStorage.setItem(FIXADA, fixada ? '1' : '0'); } catch {}
  };
  botao.addEventListener('click', () => aplicar(botao.getAttribute('aria-pressed') !== 'true'));
  let salva = false;
  try { salva = localStorage.getItem(FIXADA) === '1'; } catch {}
  if (salva) aplicar(true); else mostrar(false);
}

// O vídeo compartilha o MediaStream recebido. O áudio continua no mixer da sala: o volume daqui é o mesmo de lá.
export function createStreamWindow(onChange = () => {}, { lerVolume = () => 100, mudarVolume = () => {} } = {}) {
  let player = null;
  let currentId = null;
  let currentInfo = null;
  const isOpen = () => Boolean(player && !player.closed);

  function syncVolume(userId) {
    if (!isOpen() || currentId !== userId) return;
    const controle = player.document.querySelector('#player-volume');
    if (!controle) return; // a janela ainda está carregando
    controle.classList.toggle('hidden', Boolean(currentInfo?.isLocal)); // a sua não toca som pra você
    syncStreamVolumeControl(controle, lerVolume(userId), userId);
  }
  // Barra, rodinha em cima do vídeo e teclado (setas e M).
  function ligarVolume(janela) {
    const controle = janela.document.querySelector('#player-volume'), palco = janela.document.querySelector('#stream-player');
    const mudar = pct => { if (currentId && !currentInfo?.isLocal) mudarVolume(currentId, pct); };
    setupStreamVolumeControl(controle, mudar);
    volumeNaRodinha(palco, controle, mudar);
    janela.addEventListener('keydown', event => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      const passo = { ArrowUp: 5, ArrowDown: -5 }[event.key];
      if (passo && event.target.type !== 'range') { event.preventDefault(); mudar(Math.max(0, Math.min(300, lerVolume(currentId) + passo))); }
      else if (event.key.toLowerCase() === 'm' && !event.repeat) controle.querySelector('[data-volume-mute]').click();
    });
  }

  function update(userId, info) {
    if (!isOpen() || currentId !== userId) return;
    currentInfo = info;
    const video = player.document.querySelector('video');
    if (!video) return;
    player.document.title = `${info.userName} — Teletela`;
    player.document.querySelector('#stream-name').textContent = info.userName;
    player.document.querySelector('#window-stream-name').textContent = info.userName;
    video.muted = true;
    if (video.srcObject !== info.stream) video.srcObject = info.stream;
    video.play().catch(() => {});
    syncVolume(userId);
  }

  function close(userId = currentId) {
    if (userId !== currentId) return;
    if (isOpen()) player.close();
    player = null;
    currentId = null;
    currentInfo = null;
    onChange();
  }

  function toggle(userId, info) {
    if (isOpen() && currentId === userId) { close(); return true; }
    if (isOpen()) {
      currentId = userId;
      update(userId, info);
      onChange();
      player.focus();
      return true;
    }
    player = window.open(new URL('./stream-window.html', import.meta.url).href,
      'teletela-stream', 'popup,width=960,height=580');
    if (!player) return false;
    currentId = userId;
    currentInfo = info;
    const opened = player;
    opened.addEventListener('DOMContentLoaded', () => {
      if (player !== opened || opened.closed) return;
      acompanharAparencia(opened);
      ligarFixar(opened);
      ligarVolume(opened);
      update(currentId, currentInfo);
      opened.addEventListener('pagehide', () => {
        if (player !== opened) return;
        player = null;
        currentId = null;
        currentInfo = null;
        onChange();
      }, { once: true });
    }, { once: true });
    onChange();
    return true;
  }

  window.addEventListener('pagehide', () => close());
  return { toggle, update, close, syncVolume, contains: userId => isOpen() && currentId === userId };
}
