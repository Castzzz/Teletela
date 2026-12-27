import { spoilerHtml } from './spoiler.js';

// Foto ou vídeo de um aviso ou de um relato de bug. `midia` vem do servidor: { file, mime, width, height, spoiler }.
export const ehMidia = file => /^(image\/(png|jpeg|webp|gif)|video\/(mp4|webm))$/.test(file.type);
export const nomeMidia = midia => (midia.mime.startsWith('video/') ? 'vídeo' : 'foto');
export function midiaEl(midia, url, { chave = '', abrirImagem }) {
  const caixa = document.createElement('div'); caixa.className = 'midia';
  let peca;
  if (midia.mime.startsWith('video/')) {
    peca = document.createElement('video'); peca.controls = true; peca.playsInline = true; peca.preload = midia.spoiler ? 'none' : 'metadata';
    peca.setAttribute('aria-label', 'Vídeo'); peca.src = url;
  } else {
    peca = document.createElement('button'); peca.type = 'button'; peca.title = 'Ver maior';
    const img = document.createElement('img'); img.alt = 'Foto'; img.loading = 'lazy';
    if (midia.width && midia.height) { img.width = midia.width; img.height = midia.height; }
    img.src = url; peca.append(img);
    peca.addEventListener('click', () => abrirImagem(url));
  }
  if (!midia.spoiler) { caixa.append(peca); return caixa; }
  caixa.innerHTML = spoilerHtml('', chave, true);
  caixa.querySelector('.spoiler-dentro').append(peca);
  return caixa;
}
