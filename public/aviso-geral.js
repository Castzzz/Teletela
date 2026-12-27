import { confirmar } from './confirmar.js';
import { attachmentDraft, attachmentPayload } from './chat-attachments.js';
import { ehMidia, midiaEl, nomeMidia } from './midia.js';
import { escreverComSpoiler, ligarBotaoSpoiler } from './spoiler.js';

// Avisos gerais do dono (até 3): a faixa embaixo da barra de cima mostra o mais importante ainda não
// lido, o ícone na barra abre a lista e, nas configurações, fica a aba Avisos (só do dono). As regras (quem pode, quando some) ficam no servidor.
const MIN = 60_000;
const VISTO = 'teletela-avisos-lidos';
const NA_TELA_CHEIA = 14_000;
export const AVISOS_MAX = 3;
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

export function setupAvisoGeral({ socket, state, showToast, urlDaSala, abrirImagem }) {
  const $ = id => document.getElementById(id);
  const raiz = document.documentElement, faixa = $('aviso-geral');
  let avisos = [], aviso = null, suportado = false, desvio = 0, ocupado = false, relogioCheia = 0;
  const agora = () => Date.now() + desvio;

  // ---------- Faixa ----------
  function preencher(el, a, quando) {
    el.dataset.tipo = a.tipo;
    el.querySelector('.aviso-icone').innerHTML = ICONES[a.tipo];
    el.querySelector('.aviso-titulo').textContent = TITULOS[a.tipo];
    // Redesenha a cada 5 s por causa da contagem: o texto só muda quando muda, pro spoiler aberto não fechar.
    const texto = el.querySelector('.aviso-texto'), marca = `${a.id}|${a.texto}`;
    if (texto.dataset.marca !== marca) { texto.dataset.marca = marca; escreverComSpoiler(texto, a.texto, a.id); }
    const ver = el.querySelector('.aviso-ver');
    if (ver) { ver.hidden = !a.midia; ver.textContent = a.midia ? `Ver ${nomeMidia(a.midia)}` : ''; }
    const q = el.querySelector('.aviso-quando');
    if (q.textContent !== quando) q.textContent = quando;
    q.hidden = !quando;
  }
  // Quem fechou a faixa cedo ainda precisa saber que a atualização é agora: ela volta uma vez no fim.
  const chave = a => `${a.id}:${a.em && a.em - agora() <= 2 * MIN ? 'fim' : 'inicio'}`;
  let lidos = [];
  try { const salvo = JSON.parse(localStorage.getItem(VISTO)); if (Array.isArray(salvo)) lidos = salvo; } catch {}
  const lido = a => lidos.includes(chave(a));
  function ler(quais) {
    lidos = [...lidos.filter(c => avisos.some(a => c.startsWith(a.id))), ...quais.map(chave)];
    try { localStorage.setItem(VISTO, JSON.stringify(lidos)); } catch {}
    desenhar();
  }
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
    const caiu = !socket.connected && avisos.find(a => a.tipo === 'atualizacao' && (!a.em || a.em - agora() <= 15 * MIN));
    const novos = avisos.filter(a => !lido(a));
    aviso = caiu || novos.find(a => a.tipo === 'atualizacao') || novos[0] || null;
    desenharLista(novos.length);
    if (!aviso) { soltar(); faixa.hidden = true; mostrada = ''; medir(); return; }
    preencher(faixa, aviso, caiu ? 'atualizando, já volta' : textoQuando(aviso.em, agora()));
    const outros = novos.filter(a => a !== aviso).length;
    mais.hidden = !outros || telaCheia(); mais.textContent = `+${outros}`;
    mais.setAttribute('aria-label', `Ver mais ${outros} ${outros === 1 ? 'aviso' : 'avisos'}`);
    if (telaCheia()) ver.hidden = true;
    faixa.hidden = false;
    const nova = mostrada !== chave(aviso);
    mostrada = chave(aviso);
    if (!telaCheia()) soltar();
    else if (nova) flutuar();
    medir();
  }
  faixa.querySelector('.aviso-fechar').addEventListener('click', () => { if (aviso) ler([aviso]); });

  // ---------- Ícone na barra de cima e lista ----------
  const mais = faixa.querySelector('.aviso-mais'), ver = faixa.querySelector('.aviso-ver'), lista = $('avisos-lista'), botoes = [$('btn-avisos'), $('btn-mobile-avisos')];
  let desenhados = '';
  const quandoDe = a => (a.em ? textoQuando(a.em, agora()) : '');
  function desenharLista(novos) {
    const dono = state.isOwner === true;
    for (const botao of botoes) {
      // Sem aviso o ícone some; pro dono ele fica, como atalho pra escrever.
      botao.classList.toggle('hidden', !avisos.length && !(dono && suportado));
      botao.classList.toggle('tem-novo', novos > 0);
      botao.setAttribute('aria-label', novos ? `Avisos, ${novos} ${novos === 1 ? 'novo' : 'novos'}` : 'Avisos');
    }
    $('avisos-lista-vazia').hidden = avisos.length > 0;
    $('avisos-lista-editar').hidden = !dono;
    const itens = $('avisos-lista-itens'), marca = avisos.map(a => a.id).join();
    if (marca !== desenhados) {
      desenhados = marca;
      itens.replaceChildren(...avisos.map(a => {
        const li = document.createElement('li');
        li.innerHTML = '<span class="aviso-icone" aria-hidden="true"></span><div><strong class="aviso-titulo"></strong><span class="aviso-quando"></span><p class="aviso-texto"></p><small></small></div>';
        if (a.midia) li.querySelector('small').before(midiaEl(a.midia, urlDaSala(`/api/aviso-midia/${a.midia.file}`), { chave: `${a.id}:midia`, abrirImagem: src => { lista.hidePopover(); abrirImagem(src); } }));
        return li;
      }));
    }
    avisos.forEach((a, i) => {
      preencher(itens.children[i], a, quandoDe(a));
      itens.children[i].querySelector(':scope > div > small').textContent = publicadoEm(a);
    });
  }
  const publicadoEm = a => {
    const dia = new Date(a.criadoEm), hoje = dia.toDateString() === new Date(agora()).toDateString();
    return `${hoje ? 'Hoje' : dia.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, ${horaDe(a.criadoEm)}`;
  };
  for (const botao of botoes) botao.popoverTargetElement = lista;
  for (const b of [mais, ver]) b.addEventListener('click', () => lista.showPopover());
  lista.addEventListener('beforetoggle', event => {
    if (event.newState !== 'open') return;
    // Escondido, o botão mede zero; vale o que estiver na tela.
    const r = botoes.map(b => b.getBoundingClientRect()).find(b => b.width) || { right: innerWidth - 12, bottom: 56 };
    lista.style.top = `${Math.round(r.bottom + 8)}px`;
    // No celular a lista ocupa a largura toda, esteja o botão onde estiver.
    lista.style.right = `${innerWidth <= 760 ? 12 : Math.max(12, Math.round(innerWidth - r.right))}px`;
  });
  lista.addEventListener('toggle', event => {
    for (const botao of botoes) botao.setAttribute('aria-expanded', String(event.newState === 'open'));
    if (event.newState === 'open') ler(avisos);
    else for (const video of lista.querySelectorAll('video')) video.pause();
  });
  $('avisos-lista-editar').addEventListener('click', () => {
    lista.hidePopover(); $('btn-open-settings').click(); $('settings-tab-avisos').click();
  });
  // Entrar na tela cheia com o aviso já lido não repete; sair devolve a faixa pro lugar.
  document.addEventListener('fullscreenchange', desenhar);
  new ResizeObserver(() => requestAnimationFrame(medir)).observe(faixa);
  setInterval(() => { if (avisos.length) { desenhar(); renderNoAr(); } }, 5000);

  function receber(novos) {
    // Atualização sempre em cima: é a que tem hora.
    avisos = Array.isArray(novos?.lista) ? [...novos.lista].sort((a, b) => (b.tipo === 'atualizacao') - (a.tipo === 'atualizacao')) : [];
    if (novos) desvio = novos.agora - Date.now();
    // Aviso que chega com a lista aberta já está sendo lido.
    if (lista.matches(':popover-open')) ler(avisos); else desenhar();
    render();
  }
  socket.on('room-info', info => {
    if (!info?.assetKey) return;
    suportado = 'avisosGerais' in info;
    receber(info.avisosGerais);
  });
  socket.on('avisos-gerais', receber);
  socket.on('connect', desenhar);
  socket.on('disconnect', () => { desenhar(); render(); });

  // ---------- Aba Avisos (dono) ----------
  const form = $('aviso-form'), texto = $('aviso-texto'), quando = $('aviso-quando'), hora = $('aviso-hora'), dura = $('aviso-dura');
  const publicar = $('aviso-publicar'), status = $('aviso-status'), previa = $('aviso-previa');
  const tipo = () => form.elements['aviso-tipo'].value;
  const anexo = attachmentDraft({ picker: $('aviso-arquivo'), input: texto, preview: $('aviso-anexo'), dropZone: form, destination: () => 'aviso', aceita: ehMidia,
    report: msg => showToast(msg, 'error'), podeSpoiler: () => true, aoMudar: () => render() });
  ligarBotaoSpoiler($('aviso-spoiler'), texto);
  const daqui = () => (quando.value === 'hora' ? minutosAte(hora.value) : quando.value === '' ? null : Number(quando.value));

  let noAr = '';
  function renderNoAr() {
    const el = $('aviso-no-ar'), t = agora(), marca = avisos.map(a => a.id).join();
    el.hidden = !avisos.length;
    $('aviso-no-ar-conta').textContent = `${avisos.length} de ${AVISOS_MAX}`;
    if (marca !== noAr) {
      noAr = marca;
      $('aviso-no-ar-lista').replaceChildren(...avisos.map(a => {
        const li = document.createElement('li');
        li.innerHTML = `<span class="aviso-icone" aria-hidden="true">${ICONES[a.tipo]}</span><div><p></p><small></small></div><button type="button" class="btn-secondary">Tirar do ar</button>`;
        li.dataset.tipo = a.tipo; li.querySelector('p').textContent = a.texto;
        li.querySelector('button').addEventListener('click', async () => {
          if (await confirmar('Tirar o aviso do ar? Ele some da tela de todo mundo.', { confirmar: 'Tirar do ar' })) pedir('aviso-geral-tirar', { id: a.id }, 'Aviso tirado do ar.');
        });
        return li;
      }));
    }
    avisos.forEach((a, i) => {
      const li = $('aviso-no-ar-lista').children[i];
      li.querySelector('button').disabled = ocupado || !socket.connected;
      li.querySelector('small').textContent = [TITULOS[a.tipo], a.midia && `com ${nomeMidia(a.midia)}${a.midia.spoiler ? ' em spoiler' : ''}`, quandoDe(a),
        a.tipo === 'atualizacao' ? 'some quando o servidor voltar' : a.ate ? `some ${textoQuando(a.ate, t)}` : 'fica até você tirar'].filter(Boolean).join(' · ');
    });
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
    preencher(previa, { tipo: tipo(), texto: conteudo || 'Seu aviso aparece assim.', midia: anexo.file && { mime: anexo.file.type } }, min === null ? '' : textoQuando(Date.now() + min * MIN, Date.now()));
    // Atualização é uma só: a nova troca a que está no ar e não gasta vaga.
    const troca = atualiza && avisos.some(a => a.tipo === 'atualizacao'), cheio = !troca && avisos.length >= AVISOS_MAX;
    publicar.disabled = ocupado || !suportado || !socket.connected || !conteudo || semHora || cheio;
    publicar.textContent = ocupado && anexo.file ? 'Enviando…' : troca ? 'Trocar a atualização no ar' : 'Mostrar pra todo mundo';
    status.textContent = !suportado ? 'O servidor precisa ser atualizado pra mostrar avisos.' : cheio ? `Já tem ${AVISOS_MAX} avisos no ar. Tire um pra colocar outro.` : '';
    renderNoAr();
  }
  async function pedir(evento, dados, certo) {
    ocupado = true; render();
    try {
      const res = await socket.timeout(dados.data ? 90000 : 8000).emitWithAck(evento, dados);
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
    const dados = { tipo: tipo(), texto: texto.value, ...(tipo() === 'atualizacao' ? { daqui: daqui() } : { dura: Number(dura.value) }) };
    // Preparar a foto leva um instante: trava já, pra dois cliques não publicarem duas vezes.
    ocupado = true; render();
    try { if (anexo.file) Object.assign(dados, await attachmentPayload(anexo.file), { spoiler: anexo.spoiler }); }
    catch (err) { ocupado = false; render(); return showToast(err.message, 'error'); }
    if (await pedir('aviso-geral-publicar', dados, 'Aviso no ar pra todo mundo.')) { texto.value = ''; anexo.clear(); }
  });
  socket.on('permissions-state', () => queueMicrotask(() => { desenhar(); render(); }));
  desenhar(); render();
}
