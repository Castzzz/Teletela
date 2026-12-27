import { confirmar } from './confirmar.js';
import { hasPermission } from './permissions.js';
import { attachmentDraft, attachmentPayload } from './chat-attachments.js';
import { ehMidia, midiaEl } from './midia.js';

// Bugs e ideias: qualquer pessoa escreve pelas configurações. O dono e quem tem a permissão
// readFeedback leem todas; os outros veem só as próprias e se já foram resolvidas.
export const SUGESTAO_MAX = 1000;
const VISTAS = 'teletela-sugestoes-vistas';
const svg = d => `<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONES = {
  bug: svg('<path d="M8.5 8a3.5 3.5 0 0 1 7 0M7 8h10v6a5 5 0 0 1-10 0zM12 12v7M3 13h4M17 13h4M4 6l3 3M20 6l-3 3M4 20l3.8-3M20 20l-3.8-3"/>'),
  ideia: svg('<path d="M9 18h6M10 21.5h4M15.5 14.5a6 6 0 1 0-7 0c.6.5.9 1.2 1 2h5c.1-.8.4-1.5 1-2z"/>'),
};
const EXEMPLOS = { bug: 'Ex.: o ovo ficou pronto e o aviso não apareceu na fazenda', ideia: 'Ex.: dava pra ter um atalho pra trocar de call' };
const sistemaDaqui = () => {
  if (window.TeletelaAndroid) return 'Android';
  const nome = window.electronAPI?.platform || navigator.userAgent;
  return /win/i.test(nome) && !/darwin/i.test(nome) ? 'Windows' : /android/i.test(nome) ? 'Android' : /linux/i.test(nome) ? 'Linux' : /darwin|mac/i.test(nome) ? 'macOS' : 'Navegador';
};

export function setupSugestoes({ socket, state, showToast, versao, urlDaSala, abrirImagem }) {
  const $ = id => document.getElementById(id);
  const secao = document.querySelector('[data-settings-section="sugestoes"]'), form = $('sug-form'), texto = $('sug-texto'), enviar = $('sug-enviar');
  let lista = [], suportado = false, ocupado = false, filtro = 'abertas', pedido = 0, vistas = 0;
  try { vistas = Number(localStorage.getItem(VISTAS)) || 0; } catch {}
  const anexo = attachmentDraft({ picker: $('sug-arquivo'), input: texto, preview: $('sug-anexo'), dropZone: form, destination: () => 'sugestao', aceita: ehMidia, report: msg => showToast(msg, 'error') });
  const leitor = () => hasPermission(state, 'readFeedback');
  const aberta = () => Boolean(secao.offsetParent);

  async function pedir(evento, dados = {}) {
    try {
      const res = await socket.timeout(dados.data ? 90000 : 8000).emitWithAck(evento, dados);
      if (!res?.success) throw new Error(res?.error);
      return res;
    } catch (err) {
      showToast(err?.message && !/timed out/.test(err.message) ? err.message : 'O servidor não respondeu. Tente de novo.', 'error');
    }
  }
  async function carregar() {
    if (!suportado || !socket.connected) return;
    const vez = ++pedido, res = await pedir('sugestoes-lista');
    if (vez !== pedido || !res) return;
    lista = res.lista; render();
  }
  function contar() {
    if (aberta() && lista.length && lista[0].criadoEm > vistas) {
      vistas = lista[0].criadoEm;
      try { localStorage.setItem(VISTAS, String(vistas)); } catch {}
    }
    const novas = leitor() ? lista.filter(s => !s.minha && !s.feita && s.criadoEm > vistas).length : 0;
    for (const el of document.querySelectorAll('.sug-conta')) { el.hidden = !novas; el.textContent = novas; }
    $('btn-open-settings').classList.toggle('tem-novas', novas > 0);
  }
  function item(s) {
    const li = document.createElement('li'); li.className = 'sug-item'; li.dataset.tipo = s.tipo;
    li.innerHTML = `${ICONES[s.tipo] || ICONES.bug}<div><p></p><small></small></div>`;
    li.querySelector('p').textContent = s.texto;
    if (s.midia) li.querySelector('small').before(midiaEl(s.midia, urlDaSala(`/api/sugestao-midia/${s.midia.file}`), { abrirImagem }));
    const quando = new Date(s.criadoEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    const info = li.querySelector('small'), nome = document.createElement('b');
    if (leitor()) { nome.textContent = s.nome; info.append(nome, ' · '); }
    info.append([s.tipo === 'bug' ? 'Bug' : 'Ideia', quando, leitor() && s.versao, leitor() && s.sistema].filter(Boolean).join(' · '));
    if (!leitor()) return li;
    const acoes = document.createElement('div'); acoes.className = 'sug-acoes';
    const botao = (rotulo, acao) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn-secondary'; b.textContent = rotulo; b.addEventListener('click', acao); acoes.append(b); };
    botao(s.feita ? 'Reabrir' : 'Resolvido', () => pedir('sugestao-marcar', { id: s.id, feita: !s.feita }));
    if (s.feita) botao('Apagar', async () => { if (await confirmar('Apagar essa mensagem? Quem mandou também deixa de ver.', { confirmar: 'Apagar' })) pedir('sugestao-apagar', { id: s.id }); });
    li.append(acoes);
    return li;
  }
  function renderForm() {
    texto.placeholder = EXEMPLOS[form.elements['sug-tipo'].value];
    $('sug-letras').textContent = `${texto.value.length}/${SUGESTAO_MAX}`;
    enviar.disabled = ocupado || !suportado || !socket.connected || !texto.value.trim();
    enviar.textContent = ocupado && anexo.file ? 'Enviando…' : 'Enviar';
    $('sug-status').textContent = !socket.connected ? 'Sem conexão com o servidor.' : suportado ? '' : 'O servidor precisa ser atualizado pra receber mensagens.';
  }
  function render() {
    renderForm();
    secao.classList.toggle('sug-leitor', leitor());
    $('sug-titulo').textContent = leitor() ? 'O que a galera mandou' : 'O que você já mandou';
    const visiveis = lista.filter(s => s.feita === (filtro === 'feitas'));
    for (const b of secao.querySelectorAll('[data-sug-filtro]')) {
      const feitas = b.dataset.sugFiltro === 'feitas', total = lista.filter(s => s.feita === feitas).length;
      b.setAttribute('aria-pressed', String(b.dataset.sugFiltro === filtro));
      b.textContent = `${feitas ? 'Resolvidas' : 'Abertas'}${total ? ` ${total}` : ''}`;
    }
    $('sug-lista').replaceChildren(...visiveis.map(item));
    $('sug-vazia').textContent = visiveis.length ? '' : filtro === 'feitas' ? 'Nada resolvido ainda.' : leitor() ? 'Nenhuma mensagem em aberto.' : 'Nada em aberto.';
    contar();
  }
  form.addEventListener('input', renderForm);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (enviar.disabled) return;
    ocupado = true; renderForm();
    const dados = { tipo: form.elements['sug-tipo'].value, texto: texto.value, versao, sistema: sistemaDaqui() };
    try { if (anexo.file) Object.assign(dados, await attachmentPayload(anexo.file)); }
    catch (err) { ocupado = false; renderForm(); return showToast(err.message, 'error'); }
    const res = await pedir('sugestao-enviar', dados);
    ocupado = false;
    if (res) { texto.value = ''; anexo.clear(); filtro = 'abertas'; showToast('Mensagem enviada. Valeu!', 'success'); }
    render();
  });
  for (const b of secao.querySelectorAll('[data-sug-filtro]')) b.addEventListener('click', () => { filtro = b.dataset.sugFiltro; render(); });
  // Abrir a aba conta como lida, venha de onde vier (clique, celular ou última aba usada).
  new IntersectionObserver(([e]) => { if (e.isIntersecting) contar(); }).observe($('sug-titulo'));

  socket.on('room-info', info => {
    if (!info?.assetKey) return;
    suportado = info.sugestoes === true;
    if (!suportado) lista = [];
    render(); carregar();
  });
  socket.on('sugestoes-mudou', ({ nova } = {}) => {
    if (nova && !aberta()) showToast(`${nova.nome} mandou ${nova.tipo === 'bug' ? 'um bug' : 'uma ideia'}. Está em Configurações → Bugs e ideias.`, 'normal', 6000);
    carregar();
  });
  // Cargo mudou: quem ganhou a permissão passa a ver tudo, quem perdeu deixa de ver.
  let lia = leitor();
  socket.on('permissions-state', () => queueMicrotask(() => { if (leitor() === lia) return; lia = leitor(); lista = []; render(); carregar(); }));
  socket.on('disconnect', renderForm); socket.on('connect', renderForm);
  render();
}
