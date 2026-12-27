import { confirmar } from './confirmar.js';

// Aviso geral do dono: a faixa que todo mundo vê embaixo da barra de cima e, nas configurações,
// a aba Avisos (só do dono). As regras (quem pode, quando some) ficam no servidor.
const MIN = 60_000;
const VISTO = 'teletela-aviso-fechado';
const NA_TELA_CHEIA = 14_000;
export const AVISO_MAX = 240;
export const TEXTO_ATUALIZACAO = 'Vou atualizar o servidor. A conexão cai por alguns segundos e volta sozinha.';
const svg = d => `<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONES = {
  aviso: svg('<path d="M3 11v3a1 1 0 0 0 1 1h3l8 4V6L7 10H4a1 1 0 0 0-1 1z"/><path d="M18.5 9.5a4 4 0 0 1 0 6M7 15v4a1.5 1.5 0 0 0 3 0v-2.5"/>'),
  atualizacao: svg('<path d="M20 11a8 8 0 0 0-14.3-4L3 9.5M4 13a8 8 0 0 0 14.3 4L21 14.5"/><path d="M3 4.5v5h5M21 19.5v-5h-5"/>'),
  fechar: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
};
const TITULOS = { aviso: 'Aviso', atualizacao: 'Atualização' };

const horaDe = ms => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
// "em 12 min" quando está perto; a hora quando está longe.
export function textoQuando(em, agora) {
  if (!em) return '';
  const falta = em - agora;
  if (falta <= 0) return 'agora';
  if (falta < MIN) return 'em menos de 1 min';
  if (falta < 60 * MIN) return `em ${Math.ceil(falta / MIN)} min`;
  const amanha = new Date(em).toDateString() !== new Date(agora).toDateString();
  return `${amanha ? 'amanhã' : 'hoje'} às ${horaDe(em)}`;
}
// Minutos até a próxima vez que o relógio marcar "HH:MM".
export function minutosAte(hora, agora = new Date()) {
  const [h, m] = hora.split(':').map(Number);
  if (!Number.isInteger(h) || !Number.isInteger(m)) return null;
  const alvo = new Date(agora); alvo.setHours(h, m, 0, 0);
  if (alvo <= agora) alvo.setDate(alvo.getDate() + 1);
  return Math.max(1, Math.round((alvo - agora) / MIN));
}

export function setupAvisoGeral({ socket, state, showToast }) {
  const $ = id => document.getElementById(id);
  const raiz = document.documentElement, faixa = $('aviso-geral');
  let aviso = null, suportado = false, desvio = 0, ocupado = false, relogioCheia = 0;
  const agora = () => Date.now() + desvio;

  // ---------- Faixa ----------
  function preencher(el, a, quando) {
    el.dataset.tipo = a.tipo;
    el.querySelector('.aviso-icone').innerHTML = ICONES[a.tipo];
    el.querySelector('.aviso-titulo').textContent = TITULOS[a.tipo];
    el.querySelector('.aviso-texto').textContent = a.texto;
    const q = el.querySelector('.aviso-quando');
    if (q.textContent !== quando) q.textContent = quando;
    q.hidden = !quando;
  }
  // Quem fechou a faixa cedo ainda precisa saber que a atualização é agora: ela volta uma vez no fim.
  const fase = () => (aviso?.em && aviso.em - agora() <= 2 * MIN ? 'fim' : 'inicio');
  const chave = () => `${aviso.id}:${fase()}`;
  const fechado = () => { try { return localStorage.getItem(VISTO) === chave(); } catch { return false; } };
  const telaCheia = () => Boolean(document.fullscreenElement) || document.body.classList.contains('stage-fullscreen');

  function medir() {
    const ocupa = !faixa.hidden && !faixa.hasAttribute('popover');
    raiz.style.setProperty('--aviso-h', ocupa ? `${Math.ceil(faixa.getBoundingClientRect().height) + 8}px` : '0px');
  }
  function soltar() {
    clearTimeout(relogioCheia); relogioCheia = 0;
    if (faixa.matches(':popover-open')) faixa.hidePopover();
    faixa.removeAttribute('popover');
  }
  // Em tela cheia só aparece o que está dentro dela: o aviso sobe como popover, fica um pouco e sai.
  function flutuar() {
    faixa.setAttribute('popover', 'manual');
    faixa.showPopover();
    clearTimeout(relogioCheia);
    relogioCheia = setTimeout(() => { if (faixa.matches(':popover-open')) faixa.hidePopover(); }, NA_TELA_CHEIA);
  }
  let mostrada = '';
  function desenhar() {
    // Caiu perto da hora marcada: é a atualização. Longe dela é só a internet da pessoa.
    const caiu = aviso?.tipo === 'atualizacao' && !socket.connected && (!aviso.em || aviso.em - agora() <= 15 * MIN);
    const visivel = Boolean(aviso) && (caiu || !fechado());
    if (!visivel) { soltar(); faixa.hidden = true; mostrada = ''; medir(); return; }
    preencher(faixa, aviso, caiu ? 'atualizando, já volta' : textoQuando(aviso.em, agora()));
    faixa.hidden = false;
    const nova = mostrada !== chave();
    mostrada = chave();
    if (!telaCheia()) soltar();
    else if (nova) flutuar();
    medir();
  }
  faixa.querySelector('.aviso-fechar').addEventListener('click', () => {
    try { localStorage.setItem(VISTO, chave()); } catch {}
    soltar(); faixa.hidden = true; mostrada = ''; medir();
  });
  // Entrar na tela cheia com o aviso já lido não repete; sair devolve a faixa pro lugar.
  document.addEventListener('fullscreenchange', desenhar);
  new ResizeObserver(() => requestAnimationFrame(medir)).observe(faixa);
  setInterval(() => { if (aviso) { desenhar(); renderNoAr(); } }, 5000);

  function receber(novo) {
    aviso = novo || null;
    if (aviso) desvio = aviso.agora - Date.now();
    desenhar(); render();
  }
  socket.on('room-info', info => {
    if (!info?.assetKey) return;
    suportado = 'avisoGeral' in info;
    receber(info.avisoGeral);
  });
  socket.on('aviso-geral', receber);
  socket.on('connect', desenhar);
  socket.on('disconnect', () => { desenhar(); render(); });

  // ---------- Aba Avisos (dono) ----------
  const form = $('aviso-form'), texto = $('aviso-texto'), quando = $('aviso-quando'), hora = $('aviso-hora'), dura = $('aviso-dura');
  const publicar = $('aviso-publicar'), status = $('aviso-status'), previa = $('aviso-previa');
  const tipo = () => form.elements['aviso-tipo'].value;
  const daqui = () => (quando.value === 'hora' ? minutosAte(hora.value) : quando.value === '' ? null : Number(quando.value));

  function renderNoAr() {
    const el = $('aviso-no-ar');
    el.hidden = !aviso;
    if (!aviso) return;
    const t = agora();
    $('aviso-no-ar-texto').textContent = aviso.texto;
    $('aviso-no-ar-info').textContent = `${TITULOS[aviso.tipo]} publicada às ${horaDe(aviso.criadoEm)}`.replace('Aviso publicada', 'Aviso publicado')
      + (aviso.em ? ` · ${textoQuando(aviso.em, t)}` : '')
      + (aviso.tipo === 'atualizacao' ? ' · some quando o servidor voltar' : aviso.ate ? ` · some ${textoQuando(aviso.ate, t)}` : ' · fica até você tirar');
  }
  function render() {
    const dono = state.isOwner === true;
    $('settings-tab-avisos').classList.toggle('hidden', !dono);
    if (!dono) return;
    const atualiza = tipo() === 'atualizacao';
    $('aviso-campo-quando').hidden = !atualiza;
    $('aviso-campo-dura').hidden = atualiza;
    $('aviso-campo-hora').hidden = quando.value !== 'hora';
    texto.placeholder = atualiza ? TEXTO_ATUALIZACAO : 'Ex.: hoje tem torneio de 21 às 22h';
    $('aviso-letras').textContent = `${texto.value.length}/${texto.maxLength}`;
    const conteudo = texto.value.trim() || (atualiza ? TEXTO_ATUALIZACAO : '');
    const min = atualiza ? daqui() : null, semHora = atualiza && quando.value === 'hora' && min === null;
    preencher(previa, { tipo: tipo(), texto: conteudo || 'Seu aviso aparece assim.' }, min === null ? '' : textoQuando(Date.now() + min * MIN, Date.now()));
    publicar.disabled = ocupado || !suportado || !socket.connected || !conteudo || semHora;
    publicar.textContent = aviso ? 'Trocar o aviso no ar' : 'Mostrar pra todo mundo';
    $('aviso-tirar').disabled = ocupado || !socket.connected;
    status.textContent = suportado ? '' : 'O servidor precisa ser atualizado pra mostrar avisos.';
    renderNoAr();
  }
  async function pedir(evento, dados, certo) {
    ocupado = true; render();
    try {
      const res = await socket.timeout(8000).emitWithAck(evento, dados);
      if (!res?.success) throw new Error(res?.error);
      showToast(certo, 'success');
      return true;
    } catch (err) {
      showToast(err?.message && !/timed out/.test(err.message) ? err.message : 'O servidor não respondeu. Tente de novo.', 'error');
    } finally { ocupado = false; render(); }
  }
  form.addEventListener('input', render);
  quando.addEventListener('change', () => { if (quando.value === 'hora') hora.focus(); });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (publicar.disabled) return;
    const dados = tipo() === 'atualizacao' ? { daqui: daqui() } : { dura: Number(dura.value) };
    if (await pedir('aviso-geral-publicar', { tipo: tipo(), texto: texto.value, ...dados }, 'Aviso no ar pra todo mundo.')) { texto.value = ''; render(); }
  });
  $('aviso-tirar').addEventListener('click', async () => {
    if (await confirmar('Tirar o aviso do ar? Ele some da tela de todo mundo.', { confirmar: 'Tirar do ar' })) pedir('aviso-geral-tirar', {}, 'Aviso tirado do ar.');
  });
  socket.on('permissions-state', () => queueMicrotask(render));
  render();
}
