// Fotos do chat, da mensagem privada, dos avisos e dos relatos de bug: o visualizador com zoom e o
// menu do botão direito (copiar, baixar).
const $ = sel => document.querySelector(sel);
const FOTOS = '.chat-image, .dm-image, .midia img, #image-viewer-img';
const ZOOM_MAX = 8;
const ICONE = {
  abrir: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M11 8v6M8 11h6"/>',
  copiar: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  baixar: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>'
};
const icone = nome => `<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONE[nome]}</svg>`;

let zoom = 1, pan = { x: 0, y: 0 };

// ---------- Visualizador ----------
// É um <dialog> modal pra abrir por cima de tudo, inclusive da conversa privada e da transmissão em tela cheia.
export function abrirImagem(src, { baixar = '', rotulo = 'Foto ampliada', escopo = '', canal = '', estilo = '', avatar = false } = {}) {
  const viewer = $('#image-viewer'), img = $('#image-viewer-img'), link = $('#image-viewer-download');
  img.style.cssText = estilo;
  img.src = src;
  link.classList.toggle('hidden', !baixar);
  if (baixar) link.href = baixar; else link.removeAttribute('href');
  $('#image-viewer-copy').classList.toggle('hidden', avatar);
  viewer.dataset.chatScope = escopo; viewer.dataset.chatChannel = canal;
  viewer.setAttribute('aria-label', rotulo);
  viewer.classList.toggle('avatar-view', avatar);
  viewer.classList.remove('hidden', 'com-zoom');
  zoom = 1; pan = { x: 0, y: 0 };
  if (!viewer.open) viewer.showModal();
}
export function fecharImagem() {
  const viewer = $('#image-viewer');
  viewer.classList.add('hidden');
  if (viewer.open) viewer.close();
}

function aplicarZoom() {
  const viewer = $('#image-viewer'), img = $('#image-viewer-img');
  // A foto não some pela borda: anda só o que passa do tamanho da tela.
  const maxX = Math.max(0, (img.offsetWidth * zoom - viewer.clientWidth) / 2), maxY = Math.max(0, (img.offsetHeight * zoom - viewer.clientHeight) / 2);
  pan.x = Math.max(-maxX, Math.min(maxX, pan.x)); pan.y = Math.max(-maxY, Math.min(maxY, pan.y));
  img.style.transform = zoom === 1 ? '' : `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`;
  viewer.classList.toggle('com-zoom', zoom > 1);
}
// O ponto embaixo do mouse fica parado.
function zoomEm(novo, ev) {
  const r = $('#image-viewer').getBoundingClientRect(), antes = zoom;
  const x = ev.clientX - r.left - r.width / 2, y = ev.clientY - r.top - r.height / 2;
  zoom = Math.max(1, Math.min(ZOOM_MAX, novo));
  pan = { x: (pan.x - x) * zoom / antes + x, y: (pan.y - y) * zoom / antes + y };
  aplicarZoom();
}

function ligarVisualizador() {
  const viewer = $('#image-viewer'), img = $('#image-viewer-img');
  let arrasto = null, arrastou = false;
  viewer.addEventListener('close', () => viewer.classList.add('hidden')); // Esc fecha pelo próprio dialog
  viewer.addEventListener('keydown', ev => { if (ev.key === 'Escape') ev.stopPropagation(); }); // e só a foto, não o que está atrás
  viewer.addEventListener('click', ev => {
    if (ev.target.closest('.image-viewer-actions, .menu-imagem')) return;
    if (ev.target !== img || viewer.classList.contains('avatar-view')) { if (!arrastou) fecharImagem(); arrastou = false; return; }
    if (arrastou) { arrastou = false; return; }
    if (zoom > 1) zoomEm(1, ev);
    else zoomEm(Math.max(2.5, img.naturalWidth / (img.offsetWidth || 1)), ev); // foto grande vai pro tamanho real
  });
  viewer.addEventListener('wheel', ev => {
    ev.preventDefault();
    if (!viewer.classList.contains('avatar-view')) zoomEm(zoom * (ev.deltaY < 0 ? 1.25 : 0.8), ev);
  }, { passive: false });
  img.addEventListener('pointerdown', ev => {
    arrastou = false;
    if (ev.button !== 0 || zoom === 1) return;
    ev.preventDefault();
    arrasto = { x: ev.clientX - pan.x, y: ev.clientY - pan.y, x0: ev.clientX, y0: ev.clientY };
    img.setPointerCapture(ev.pointerId);
  });
  img.addEventListener('pointermove', ev => {
    if (!arrasto) return;
    if (!arrastou && Math.hypot(ev.clientX - arrasto.x0, ev.clientY - arrasto.y0) < 5) return;
    arrastou = true; viewer.classList.add('arrastando');
    pan = { x: ev.clientX - arrasto.x, y: ev.clientY - arrasto.y };
    aplicarZoom();
  });
  const soltar = () => { arrasto = null; viewer.classList.remove('arrastando'); };
  img.addEventListener('pointerup', soltar);
  img.addEventListener('pointercancel', soltar);
  window.addEventListener('resize', () => { if (viewer.open && zoom > 1) aplicarZoom(); });
  $('#image-viewer-close').addEventListener('click', fecharImagem);
  $('#image-viewer-copy').addEventListener('click', ev => copiarComAviso(img.src, ev.currentTarget));
}

// ---------- Copiar e baixar ----------
async function buscar(src) {
  const r = await fetch(src);
  if (!r.ok) throw new Error('Imagem indisponível');
  return r.blob();
}
// A área de transferência só aceita PNG: JPG e WebP são convertidos, e do GIF vai o primeiro quadro.
async function emPng(src) {
  const blob = await buscar(src);
  if (blob.type === 'image/png') return blob;
  const bitmap = await createImageBitmap(blob), tela = document.createElement('canvas');
  tela.width = bitmap.width; tela.height = bitmap.height;
  tela.getContext('2d').drawImage(bitmap, 0, 0); bitmap.close();
  return new Promise((ok, erro) => tela.toBlob(b => b ? ok(b) : erro(new Error('PNG')), 'image/png'));
}
// O recado aparece no próprio botão: os avisos do app ficam atrás da foto aberta.
async function copiarComAviso(src, botao) {
  const texto = botao.querySelector('span') || botao;
  botao.dataset.rotulo ||= texto.textContent;
  let ok = true;
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': emPng(src) })]); } catch { ok = false; }
  texto.textContent = ok ? 'Copiada!' : 'Não deu pra copiar';
  clearTimeout(botao.voltar);
  await new Promise(r => { botao.voltar = setTimeout(r, ok ? 900 : 2000); });
  texto.textContent = botao.dataset.rotulo;
}
async function baixarImagem(img) {
  const link = img.id === 'image-viewer-img' ? $('#image-viewer-download[href]') : img.closest('.chat-image-wrap')?.querySelector('a') || img.parentElement.querySelector('.dm-file');
  if (link) return link.click();
  const blob = await buscar(img.src), url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = 'teletela-imagem.' + (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 30e3);
}

// ---------- Menu do botão direito ----------
function ligarMenu() {
  const menu = document.createElement('div');
  let alvo = null;
  menu.className = 'menu-imagem'; menu.popover = 'manual';
  menu.setAttribute('role', 'group'); menu.setAttribute('aria-label', 'Opções da imagem');
  menu.innerHTML = [['abrir', 'Ver maior'], ['copiar', 'Copiar imagem'], ['baixar', 'Baixar imagem']]
    .map(([acao, nome]) => `<button type="button" data-imagem="${acao}">${icone(acao)}<span>${nome}</span></button>`).join('');
  document.body.append(menu);
  const aberto = () => menu.matches(':popover-open'), fechar = () => { if (aberto()) menu.hidePopover(); };

  document.addEventListener('contextmenu', ev => {
    if (ev.target.closest?.('.menu-imagem')) return ev.preventDefault();
    const img = ev.target.closest?.(FOTOS);
    if (!img || img.closest('.avatar-view')) return;
    ev.preventDefault();
    fechar();
    alvo = img;
    menu.querySelector('[data-imagem="abrir"]').hidden = img.id === 'image-viewer-img';
    // Com uma janela modal aberta, o que está fora dela não recebe clique.
    (img.closest('dialog') || document.body).append(menu);
    menu.showPopover();
    menu.style.left = `${Math.max(8, Math.min(ev.clientX, innerWidth - menu.offsetWidth - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(ev.clientY, innerHeight - menu.offsetHeight - 8))}px`;
  });
  menu.addEventListener('click', async ev => {
    const botao = ev.target.closest('[data-imagem]'), img = alvo;
    if (!botao || !img) return;
    if (botao.dataset.imagem === 'copiar') { await copiarComAviso(img.src, botao); if (alvo === img) fechar(); return; }
    fechar();
    if (botao.dataset.imagem === 'abrir') img.click();
    else baixarImagem(img).catch(() => {});
  });
  // Fecha como qualquer menu: clique fora, Esc, rolagem ou janela sem foco.
  document.addEventListener('pointerdown', ev => { if (!menu.contains(ev.target)) fechar(); }, true);
  document.addEventListener('scroll', fechar, true);
  document.addEventListener('wheel', fechar, { capture: true, passive: true });
  window.addEventListener('blur', fechar); window.addEventListener('resize', fechar);
  window.addEventListener('keydown', ev => {
    if (ev.key !== 'Escape' || !aberto()) return;
    ev.preventDefault(); ev.stopPropagation(); fechar();
  }, true);
}

export function setupImagens() { ligarVisualizador(); ligarMenu(); }
