// A barra continua no caminho do Tab mesmo quando a imagem ocupa a tela inteira.
export function setupStageControls({ fullscreen, delay = 3000 }) {
  const bar = document.getElementById('stage-controls-bar');
  const stage = document.getElementById('stage-section');
  if (!bar || !stage) return;
  const mais = document.getElementById('stage-more');
  const gatilho = mais.querySelector('summary');
  document.addEventListener('pointerdown', event => {
    if (mais.open && !mais.contains(event.target)) mais.open = false;
  }, true);
  mais.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !mais.open) return;
    event.preventDefault(); event.stopPropagation();
    mais.open = false; gatilho.focus();
  });
  mais.addEventListener('focusout', event => {
    if (event.relatedTarget && !mais.contains(event.relatedTarget)) mais.open = false;
  });
  mais.addEventListener('click', event => {
    if (!event.target.closest('button')) return;
    mais.open = false;
    if (mais.contains(document.activeElement)) gatilho.focus();
  });
  // Volume: o botão abre o controle em cima dele (no palco estreito o controle fica sempre à vista).
  const volume = document.getElementById('stage-volume');
  const botaoVolume = document.getElementById('btn-stage-volume');
  const abrirVolume = aberto => { volume.classList.toggle('aberto', aberto); botaoVolume.setAttribute('aria-expanded', String(aberto)); };
  botaoVolume.addEventListener('click', () => abrirVolume(!volume.classList.contains('aberto')));
  document.addEventListener('pointerdown', event => { if (!volume.contains(event.target)) abrirVolume(false); }, true);
  volume.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !volume.classList.contains('aberto')) return;
    event.preventDefault(); event.stopPropagation();
    abrirVolume(false); botaoVolume.focus();
  });
  volume.addEventListener('focusout', event => { if (event.relatedTarget && !volume.contains(event.relatedTarget)) abrirVolume(false); });
  let timer, hovering = false, pressing = false;
  const reveal = () => {
    clearTimeout(timer);
    document.body.classList.remove('stage-controls-idle');
    if (!fullscreen()) return;
    timer = setTimeout(() => {
      if (!fullscreen()) return;
      if (hovering || pressing || bar.querySelector(':focus-visible, [aria-expanded="true"], details[open]')) return reveal();
      document.body.classList.add('stage-controls-idle');
    }, delay);
  };
  const move = event => {
    if (!fullscreen()) return;
    hovering = event.pointerType === 'mouse' && bar.contains(event.target);
    reveal();
  };
  document.addEventListener('pointermove', move, { passive: true, capture: true });
  document.addEventListener('mousemove', event => {
    if (!fullscreen()) return;
    hovering = bar.contains(event.target); reveal();
  }, { passive: true, capture: true });
  document.addEventListener('pointerdown', () => { if (fullscreen()) reveal(); }, { passive: true, capture: true });
  bar.addEventListener('pointerenter', event => { hovering = event.pointerType === 'mouse'; reveal(); });
  bar.addEventListener('pointerleave', () => { hovering = false; reveal(); });
  bar.addEventListener('pointerdown', () => { pressing = true; reveal(); });
  document.addEventListener('pointerup', () => { if (pressing) { pressing = false; reveal(); } });
  document.addEventListener('pointercancel', () => { pressing = false; reveal(); });
  bar.addEventListener('focusin', reveal);
  bar.addEventListener('focusout', reveal);
  document.addEventListener('keydown', () => { if (fullscreen()) reveal(); });
  const changed = () => { hovering = false; pressing = false; reveal(); };
  document.addEventListener('fullscreenchange', changed);
  document.addEventListener('webkitfullscreenchange', changed);
  let wasFullscreen = fullscreen();
  new MutationObserver(() => {
    const active = fullscreen();
    if (wasFullscreen !== active) { wasFullscreen = active; changed(); }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  reveal();
}
