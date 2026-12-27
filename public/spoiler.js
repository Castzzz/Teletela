// Spoiler no jeito do Discord: ||texto|| no meio da mensagem, ou a foto/vídeo marcado no envio.
// Fica tapado até a pessoa clicar. O servidor também importa daqui, então nada de DOM no topo.
const TRECHO = /\|\|([\s\S]+?)\|\|/g;
const OLHO = '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4l16 16M9.9 5.2A10 10 0 0 1 12 5c5 0 8.5 4 10 7a15 15 0 0 1-3 4M6.3 6.8A15 15 0 0 0 2 12c1.5 3 5 7 10 7a10 10 0 0 0 4.4-1M10 10.2a3 3 0 0 0 4 4"/></svg>';

export function partesSpoiler(texto) {
  const partes = []; let fim = 0;
  for (const m of String(texto || '').matchAll(TRECHO)) {
    if (m.index > fim) partes.push({ texto: texto.slice(fim, m.index), spoiler: false });
    partes.push({ texto: m[1], spoiler: true });
    fim = m.index + m[0].length;
  }
  if (fim < String(texto || '').length) partes.push({ texto: texto.slice(fim), spoiler: false });
  return partes;
}
// Notificação, resposta e busca mostram o texto fora da mensagem: lá o trecho sai de vez.
export const semSpoiler = texto => String(texto || '').replace(TRECHO, '[spoiler]');
export const nomeAnexo = anexo => (anexo?.spoiler ? 'Arquivo com spoiler' : anexo?.name || '');
// Cortar no meio de um spoiler deixaria o começo dele à mostra: fecha de novo.
export function cortarTexto(texto, max) {
  if (texto.length <= max) return texto;
  const corte = texto.slice(0, max);
  return corte.split('||').length % 2 ? corte : `${corte.replace(/\|$/, '')}||`;
}

// Reagir ou editar redesenha a mensagem: o que a pessoa já abriu continua aberto.
const abertos = new Set();
export function spoilerHtml(dentro, chave = '', midia = false) {
  const aberto = Boolean(chave) && abertos.has(chave);
  const rotulo = midia ? `<span class="spoiler-rotulo">${OLHO}<b>Spoiler</b><small>Clique pra ver</small></span>` : '';
  // `chave` é sempre id de mensagem ou de aviso, mas vai num atributo: só o que é de id passa.
  return `<span class="spoiler${midia ? ' spoiler-midia' : ''}${aberto ? ' aberto' : ''}" data-spoiler="${chave.replace(/[^\w:-]/g, '')}"${aberto ? '' : ' role="button" tabindex="0" aria-label="Spoiler escondido. Clique pra ver"'}><span class="spoiler-dentro"${aberto ? '' : ' inert'}>${dentro}</span>${rotulo}</span>`;
}
function abrir(el) {
  if (el.dataset.spoiler) abertos.add(el.dataset.spoiler);
  el.classList.add('aberto');
  for (const nome of ['role', 'tabindex', 'aria-label']) el.removeAttribute(nome);
  const dentro = el.querySelector('.spoiler-dentro'); dentro.inert = false;
  const video = dentro.querySelector('video'); if (video) video.preload = 'metadata';
}
export function setupSpoilers() {
  // Na captura: o primeiro clique só abre, sem seguir o link nem ampliar a foto.
  document.addEventListener('click', event => {
    const el = event.target.closest?.('.spoiler:not(.aberto)');
    if (!el) return;
    event.preventDefault(); event.stopPropagation(); abrir(el);
  }, true);
  document.addEventListener('keydown', event => {
    if (!['Enter', ' '].includes(event.key) || !event.target.matches?.('.spoiler:not(.aberto)')) return;
    event.preventDefault(); event.stopPropagation(); abrir(event.target);
  }, true);
}
// Escreve num elemento um texto simples com os trechos tapados.
export function escreverComSpoiler(el, texto, chave) {
  el.replaceChildren(...partesSpoiler(texto).map((parte, i) => {
    if (!parte.spoiler) return document.createTextNode(parte.texto);
    const molde = document.createElement('template'); molde.innerHTML = spoilerHtml('', chave ? `${chave}:${i}` : '');
    molde.content.querySelector('.spoiler-dentro').textContent = parte.texto;
    return molde.content.firstChild;
  }));
}
// Botão do campo de mensagem: tapa o trecho selecionado ou abre um par vazio pra escrever dentro.
export function ligarBotaoSpoiler(botao, campo) {
  botao.insertAdjacentHTML('afterbegin', OLHO);
  botao.addEventListener('mousedown', event => event.preventDefault());
  botao.addEventListener('click', () => {
    if (campo.disabled) return;
    const { selectionStart: de, selectionEnd: ate, value } = campo, trecho = value.slice(de, ate);
    if (campo.maxLength > 0 && value.length + 4 > campo.maxLength) return;
    campo.focus(); campo.setRangeText(`||${trecho}||`, de, ate, 'end');
    if (!trecho) campo.setSelectionRange(de + 2, de + 2);
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
