// Controles próprios dos vídeos do chat no visual Vidro (como o player do iPhone).
// Nos outros visuais o vídeo continua com os controles do navegador (se o Vidro foi
// desligado, o invólucro e os botões ficam escondidos pelo CSS e o atributo `controls` volta).
// Triângulo do play no meio do caminho entre o centro da caixa e o centro de massa (que fica
// mais à esquerda): assim ele parece centralizado no círculo, como o do iPhone.
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.75 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L8.25 4.64A1 1 0 0 0 6.75 5.5z"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect fill="currentColor" x="6" y="5" width="4" height="14" rx="1.2"/><rect fill="currentColor" x="14" y="5" width="4" height="14" rx="1.2"/></svg>';
const SOM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path fill="currentColor" stroke="none" d="M4 9h3l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>';
const MUDO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path fill="currentColor" stroke="none" d="M4 9h3l5-4v14l-5-4H4z"/><path d="m16 9 5 6m0-6-5 6"/></svg>';
const TELA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';

const tempo = (s) => {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const m = Math.floor(s / 60), seg = Math.floor(s % 60);
  return `${m}:${String(seg).padStart(2, '0')}`;
};
const vidroLigado = () => document.documentElement.hasAttribute('data-vidro');

function montar(video) {
  if (video.closest('.vv')) return;
  const caixa = document.createElement('div');
  caixa.className = 'vv';
  caixa.dataset.parado = '';
  video.before(caixa);
  caixa.append(video);
  caixa.insertAdjacentHTML('beforeend', `
    <button type="button" class="vv-centro" aria-label="Reproduzir">${PLAY}</button>
    <div class="vv-barra">
      <button type="button" class="vv-play" aria-label="Reproduzir">${PLAY}</button>
      <span class="vv-agora">0:00</span>
      <input type="range" class="vv-trilha" min="0" max="1000" value="0" step="1" aria-label="Posição do vídeo">
      <span class="vv-resta">-0:00</span>
      <span class="vv-volume">
        <button type="button" class="vv-som" aria-label="Silenciar">${SOM}</button>
        <input type="range" class="vv-nivel" min="0" max="100" value="100" step="1" aria-label="Volume do vídeo">
      </span>
      <button type="button" class="vv-tela" aria-label="Tela cheia">${TELA}</button>
    </div>`);
  const $ = (s) => caixa.querySelector(s);
  const centro = $('.vv-centro'), play = $('.vv-play'), trilha = $('.vv-trilha');
  const agora = $('.vv-agora'), resta = $('.vv-resta'), som = $('.vv-som'), nivel = $('.vv-nivel');
  let arrastando = false, sumir = 0;

  const alternar = () => (video.paused || video.ended ? video.play().catch(() => {}) : video.pause());
  const desenharTempo = () => {
    const d = video.duration || 0, t = video.currentTime || 0;
    agora.textContent = tempo(t);
    resta.textContent = '-' + tempo(Math.ceil(d - t)); // arredonda pra cima, como o iPhone
    if (!arrastando) trilha.value = d ? Math.round((t / d) * 1000) : 0;
    trilha.style.setProperty('--progresso', `${(trilha.value / 10).toFixed(1)}%`);
  };
  const desenharEstado = () => {
    const parado = video.paused || video.ended;
    caixa.toggleAttribute('data-parado', parado);
    for (const b of [centro, play]) { b.innerHTML = parado ? PLAY : PAUSE; b.setAttribute('aria-label', parado ? 'Reproduzir' : 'Pausar'); }
    som.innerHTML = video.muted || video.volume === 0 ? MUDO : SOM;
    nivel.value = video.muted ? 0 : Math.round(video.volume * 100);
    nivel.style.setProperty('--progresso', `${nivel.value}%`);
    som.setAttribute('aria-label', video.muted ? 'Ativar som' : 'Silenciar');
  };
  // Tocando, a barra some depois de 2,5 s parado com o mouse; mexeu, ela volta.
  const acordar = () => {
    caixa.removeAttribute('data-quieto');
    clearTimeout(sumir);
    sumir = setTimeout(() => { if (!video.paused && !caixa.matches(':focus-within')) caixa.setAttribute('data-quieto', ''); }, 2500);
  };

  centro.addEventListener('click', alternar);
  play.addEventListener('click', alternar);
  video.addEventListener('click', () => { if (vidroLigado()) alternar(); });
  som.addEventListener('click', () => {
    // Desmutar com o volume no zero volta pra um volume que dá pra ouvir.
    if (video.muted || video.volume === 0) { video.muted = false; if (video.volume === 0) video.volume = 0.5; }
    else video.muted = true;
  });
  nivel.addEventListener('input', () => {
    video.volume = nivel.value / 100;
    video.muted = video.volume === 0;
    try { localStorage.setItem('vv-volume', String(video.volume)); } catch {}
  });
  $('.vv-tela').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : caixa.requestFullscreen?.()).catch?.(() => {}));
  trilha.addEventListener('input', () => {
    arrastando = true;
    if (video.duration) video.currentTime = (trilha.value / 1000) * video.duration;
    desenharTempo();
  });
  trilha.addEventListener('change', () => { arrastando = false; });
  caixa.addEventListener('pointermove', acordar);
  caixa.addEventListener('keydown', (e) => {
    if (e.target === trilha || e.target === nivel) return;
    if (e.key === ' ' || e.key === 'k') { e.preventDefault(); alternar(); }
  });
  for (const ev of ['play', 'pause', 'ended', 'volumechange']) video.addEventListener(ev, () => { desenharEstado(); acordar(); });
  for (const ev of ['timeupdate', 'loadedmetadata', 'durationchange', 'seeked']) video.addEventListener(ev, desenharTempo);
  // Lembra o último volume escolhido nos vídeos do chat.
  const salvo = Number(localStorage.getItem('vv-volume'));
  if (Number.isFinite(salvo) && localStorage.getItem('vv-volume') !== null) video.volume = Math.min(1, Math.max(0, salvo));
  aplicar(video);
  desenharEstado();
  desenharTempo();
}

// Com o Vidro ligado os controles do navegador saem; desligou, eles voltam.
function aplicar(video) {
  if (vidroLigado()) video.removeAttribute('controls');
  else video.setAttribute('controls', '');
}

function varrer(raiz = document) {
  for (const video of raiz.querySelectorAll?.('video.chat-video') || []) montar(video);
}

// Só monta com o Vidro ligado: nos outros visuais o vídeo fica 100% do navegador (volume
// salvo do player e atalhos não vazam pra lá) e o observador não trabalha à toa.
new MutationObserver((mudancas) => {
  if (!vidroLigado()) return;
  for (const m of mudancas) for (const no of m.addedNodes) {
    if (no.nodeType !== 1) continue;
    if (no.matches('video.chat-video')) montar(no);
    else varrer(no);
  }
}).observe(document.body, { childList: true, subtree: true });

new MutationObserver(() => {
  for (const video of document.querySelectorAll('.vv > video.chat-video')) aplicar(video);
  if (vidroLigado()) varrer(); // os vídeos que já estavam na tela ganham o player
}).observe(document.documentElement, { attributes: true, attributeFilter: ['data-vidro'] });

if (vidroLigado()) varrer();
