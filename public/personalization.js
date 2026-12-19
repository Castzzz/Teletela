const DEFAULTS = { themeColor: '', accent: '', secondary: '', wallpaper: '', intensity: 15, vidroCores: [], vidroEstilo: 'padrao', vidroIcones: 'colorido' };
const VIDRO_ESTILOS = ['transparente', 'padrao', 'fosco', 'colorido'], VIDRO_ICONES = ['colorido', 'escuro', 'tingido'];
// Cores do fundo do Vidro quando a pessoa não escolheu nenhuma (a primeira é a cor do tema).
const VIDRO_CORES_PADRAO = ['#7c3aed', '#3884ff', '#ff5ca8', '#28c8b4'];
const COLOR = /^#[0-9a-f]{6}$/i;
const IMAGE = /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i;
export function normalizeAppearance(value = {}) {
  return { themeColor: COLOR.test(value?.themeColor) ? value.themeColor : '',
    accent: COLOR.test(value?.accent) ? value.accent : '',
    secondary: COLOR.test(value?.secondary) ? value.secondary : '',
    wallpaper: typeof value?.wallpaper === 'string' && value.wallpaper.length <= 3 * 1024 * 1024 && IMAGE.test(value.wallpaper) ? value.wallpaper : '',
    intensity: Number.isFinite(value?.intensity) ? Math.max(5, Math.min(30, Math.round(value.intensity))) : DEFAULTS.intensity,
    vidroCores: Array.isArray(value?.vidroCores) && value.vidroCores.length === 4 && value.vidroCores.every(cor => COLOR.test(cor)) ? [...value.vidroCores] : [],
    vidroEstilo: VIDRO_ESTILOS.includes(value?.vidroEstilo) ? value.vidroEstilo : DEFAULTS.vidroEstilo,
    vidroIcones: VIDRO_ICONES.includes(value?.vidroIcones) ? value.vidroIcones : DEFAULTS.vidroIcones };
}
// Mantém contraste nos botões que usam texto branco, inclusive ao escolher cores claras.
export function readableAccent(color) {
  if (!COLOR.test(color)) return '';
  let rgb = [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16));
  const luminance = channels => channels.map(value => value / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4).reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
  while (1.05 / (luminance(rgb) + .05) < 4.5) rgb = rgb.map(value => Math.floor(value * .95));
  return '#' + rgb.map(value => value.toString(16).padStart(2, '0')).join('');
}
export function applyAppearanceColors(state) {
  const root = document.documentElement;
  const themeColor = COLOR.test(state?.themeColor) ? state.themeColor : '';
  root.classList.toggle('has-theme-color', Boolean(themeColor));
  const primary = readableAccent(state?.accent) || readableAccent(themeColor);
  const secondary = COLOR.test(state?.secondary) ? state.secondary : '';
  const tokens = {
    '--theme-color': themeColor,
    '--accent-brand': primary,
    '--accent-brand-hover': primary && `color-mix(in srgb, ${primary} 85%, black)`,
    '--interface-ink': secondary && `color-mix(in srgb, ${secondary} 52%, var(--text-header))`,
    '--interface-line': secondary && `color-mix(in srgb, ${secondary} 50%, var(--border-medium))`,
    '--interface-tint': secondary && `color-mix(in srgb, ${secondary} 16%, var(--bg-secondary))`,
    '--accent-soft': secondary && `color-mix(in srgb, ${secondary} 20%, transparent)`,
    '--accent-softer': secondary && `color-mix(in srgb, ${secondary} 12%, transparent)`
  };
  // Visual Vidro: cores do fundo e estilos. A tela de entrada também passa por aqui.
  const cores = Array.isArray(state?.vidroCores) && state.vidroCores.length === 4 && state.vidroCores.every(cor => COLOR.test(cor)) ? state.vidroCores : [];
  cores.forEach((cor, i) => { tokens[`--vidro-c${i + 1}`] = cor; });
  if (!cores.length) for (let i = 1; i <= 4; i++) tokens[`--vidro-c${i}`] = '';
  root.dataset.vidroEstilo = VIDRO_ESTILOS.includes(state?.vidroEstilo) ? state.vidroEstilo : DEFAULTS.vidroEstilo;
  root.dataset.vidroIcones = VIDRO_ICONES.includes(state?.vidroIcones) ? state.vidroIcones : DEFAULTS.vidroIcones;
  for (const [name, color] of Object.entries(tokens)) {
    if (color) root.style.setProperty(name, color);
    else root.style.removeProperty(name);
  }
}
export function applyAppearance(value) {
  const state = normalizeAppearance(value), root = document.documentElement;
  applyAppearanceColors(state);
  root.classList.toggle('has-personal-wallpaper', Boolean(state.wallpaper));
  root.style.setProperty('--personal-wallpaper-strength', state.intensity + '%');
  if (state.wallpaper) root.style.setProperty('--personal-wallpaper', `url("${state.wallpaper}")`);
  else root.style.removeProperty('--personal-wallpaper');
  return state;
}

export function setupPersonalization({ prefs, savePrefs, showToast }) {
  const $ = id => document.getElementById(id);
  let state = applyAppearance(prefs.appearanceExperiment), imageRequest = 0;
  const color = $('personal-accent'), intensity = $('personal-wallpaper-intensity'), status = $('personal-status');
  const secondary = $('personal-secondary');
  const themePicker = $('personal-theme-color'), clearTheme = $('personal-clear-theme-color');
  const themeSwatches = document.querySelectorAll('[data-theme-swatch]');
  function sync() {
    const root = document.documentElement;
    themePicker.value = state.themeColor || '#8951b5';
    clearTheme.disabled = !state.themeColor;
    for (const button of themeSwatches) button.setAttribute('aria-pressed', String(state.themeColor.toLowerCase() === button.dataset.themeSwatch));
    const tintaPadrao = '#7c3aed';
    secondary.value = state.secondary || (root.dataset.visual === 'terminal' ? '#b3e89e' : tintaPadrao);
    color.value = state.accent || '#745af6'; intensity.value = state.intensity;
    $('personal-wallpaper-value').textContent = state.intensity + '%';
    $('personal-remove-wallpaper').disabled = !state.wallpaper;
    $('personal-wallpaper-name').textContent = state.wallpaper ? 'Fundo salvo neste aparelho' : 'Nenhuma imagem escolhida';
    intensity.disabled = !state.wallpaper;
    for (const button of document.querySelectorAll('[data-personal-accent]')) button.setAttribute('aria-pressed', String(state.accent.toLowerCase() === button.dataset.personalAccent));
    const escolhido = state.vidroCores.join(',').toLowerCase();
    for (const button of document.querySelectorAll('[data-vidro-fundo]')) button.setAttribute('aria-pressed', String(button.dataset.vidroFundo === escolhido));
    coresVidro().forEach((cor, i) => { $(`vidro-cor-${i + 1}`).value = cor; });
    for (const button of document.querySelectorAll('button[data-vidro-estilo]')) button.setAttribute('aria-pressed', String(button.dataset.vidroEstilo === state.vidroEstilo));
    for (const button of document.querySelectorAll('button[data-vidro-icones]')) button.setAttribute('aria-pressed', String(button.dataset.vidroIcones === state.vidroIcones));
  }
  // Sem cores escolhidas, os seletores mostram o fundo padrão (com a cor do tema na primeira).
  function coresVidro() {
    if (state.vidroCores.length) return state.vidroCores;
    const tema = getComputedStyle(document.documentElement).getPropertyValue('--accent-brand').trim();
    return [/^#[0-9a-f]{6}$/i.test(tema) ? tema : VIDRO_CORES_PADRAO[0], ...VIDRO_CORES_PADRAO.slice(1)];
  }
  let saving = Promise.resolve(), ultimaEscolha;
  function commit(next) {
    const desired = normalizeAppearance(next);
    ultimaEscolha = desired;
    state = applyAppearance(desired);
    saving = saving.then(async () => {
      const previous = normalizeAppearance(prefs.appearanceExperiment);
      if (await savePrefs({ appearanceExperiment: desired })) {
        if (desired !== ultimaEscolha) return;
        status.textContent = 'Personalização salva só neste aparelho.';
      } else {
        prefs.appearanceExperiment = previous;
        if (desired !== ultimaEscolha) return;
        state = applyAppearance(previous);
        status.textContent = 'Não consegui salvar. A aparência anterior foi restaurada.'; showToast(status.textContent, 'error');
      }
      sync();
    });
    return saving;
  }
  for (const button of document.querySelectorAll('[data-personal-accent]')) button.addEventListener('click', () => commit({ ...state, accent: button.dataset.personalAccent }));
  for (const button of themeSwatches) button.addEventListener('click', () => commit({ ...state, themeColor: button.dataset.themeSwatch }));
  clearTheme.addEventListener('click', () => commit({ ...state, themeColor: '' }));
  themePicker.addEventListener('input', () => { state = applyAppearance({ ...state, themeColor: themePicker.value }); });
  themePicker.addEventListener('change', () => commit(state));
  color.addEventListener('input', () => { state = applyAppearance({ ...state, accent: color.value }); });
  color.addEventListener('change', () => commit(state));
  secondary.addEventListener('input', () => { state = applyAppearance({ ...state, secondary: secondary.value }); });
  secondary.addEventListener('change', () => commit(state));
  intensity.addEventListener('input', () => { state = applyAppearance({ ...state, intensity: Number(intensity.value) }); $('personal-wallpaper-value').textContent = state.intensity + '%'; });
  intensity.addEventListener('change', () => commit(state));
  $('personal-remove-wallpaper').addEventListener('click', () => { imageRequest++; commit({ ...state, wallpaper: '' }); });
  $('personal-reset').addEventListener('click', () => { imageRequest++; commit(DEFAULTS); });
  $('personal-choose-wallpaper').addEventListener('click', () => $('personal-wallpaper-file').click());
  $('personal-wallpaper-file').addEventListener('change', async event => {
    const file = event.target.files[0], version = ++imageRequest; event.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      status.textContent = 'Escolha PNG, JPG ou WebP com até 2 MB.'; return;
    }
    let bitmap;
    try {
      bitmap = await createImageBitmap(file);
      if (version !== imageRequest) return;
      const scale = Math.min(1, 1920 / bitmap.width, 1080 / bitmap.height);
      const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const wallpaper = canvas.toDataURL('image/webp', .82);
      if (wallpaper.length > 3 * 1024 * 1024) throw new Error('Imagem grande demais');
      await commit({ ...state, wallpaper });
    } catch { status.textContent = 'Não consegui abrir essa imagem. Tente outro arquivo.'; }
    finally { bitmap?.close(); }
  });
  for (const button of document.querySelectorAll('[data-vidro-fundo]')) button.addEventListener('click', () => commit({ ...state, vidroCores: button.dataset.vidroFundo ? button.dataset.vidroFundo.split(',') : [] }));
  for (let i = 1; i <= 4; i++) {
    const seletor = $(`vidro-cor-${i}`);
    const comCor = () => { const cores = [...coresVidro()]; cores[i - 1] = seletor.value; return { ...state, vidroCores: cores }; };
    seletor.addEventListener('input', () => { state = applyAppearance(comCor()); });
    seletor.addEventListener('change', () => commit(comCor()));
  }
  // A pílula anda primeiro e o app só recolore quando ela chega (280ms): repintar tudo no
  // render por software travava os quadros e a cor mudava antes da pílula sair do lugar.
  const segmento = (button, aplicar) => {
    for (const irmao of button.parentElement.querySelectorAll('button')) irmao.setAttribute('aria-pressed', String(irmao === button));
    setTimeout(aplicar, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 280);
  };
  for (const button of document.querySelectorAll('button[data-vidro-estilo]')) button.addEventListener('click', () => segmento(button, () => commit({ ...state, vidroEstilo: button.dataset.vidroEstilo })));
  for (const button of document.querySelectorAll('button[data-vidro-icones]')) button.addEventListener('click', () => segmento(button, () => commit({ ...state, vidroIcones: button.dataset.vidroIcones })));
  for (const controle of document.querySelectorAll('.visual-choice input, #select-theme')) controle.addEventListener('change', sync);
  sync();
}
