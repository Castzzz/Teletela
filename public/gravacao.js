// Gravar reunião (estilo Craig): o servidor grava uma faixa por pessoa e, ao parar, manda um
// .zip no canal de texto escolhido, com as faixas e quem falou quando. Qualquer um na call
// começa ou para; todo mundo da call vê o REC.
export function setupGravacao({ appState, socket, showToast, tocar = () => {} }) {
  const dialog = document.querySelector('#gravacao-dialog');
  const form = dialog.querySelector('form');
  const info = dialog.querySelector('.gravacao-info');
  const escolha = dialog.querySelector('.gravacao-canal');
  const select = form.elements.channel;
  const submit = form.querySelector('[type="submit"]');
  const botoes = document.querySelectorAll('#btn-gravar, #mobile-gravar');
  let destino = '', enviando = false;

  const atual = () => appState.channels.get(appState.currentChannelId)?.recording || null;
  const hora = ms => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  function preencher() {
    const rec = atual();
    escolha.classList.toggle('hidden', Boolean(rec));
    select.disabled = Boolean(rec); // escondido e obrigatório travaria o Parar
    submit.classList.toggle('btn-danger', Boolean(rec));
    if (rec) {
      // Só mostra o nome se a pessoa enxerga o canal (canal privado não vaza pra call toda).
      const para = appState.textChannels.get(rec.textChannelId);
      const onde = para ? `#${para.name}` : 'o canal de texto escolhido no início';
      info.textContent = rec.pending ? 'Gravação parada. Salvando o arquivo…'
        : `Gravando desde ${hora(rec.startedAt)} (começou com ${rec.by}). Ao parar, o arquivo vai pra ${onde}.`;
      submit.textContent = 'Parar gravação';
    } else {
      const canais = [...appState.textChannels.values()].filter(ch => ch.canWrite !== false);
      info.textContent = 'Grava a voz de cada pessoa numa faixa separada e anota quem falou quando, pra ajudar na ata. '
        + 'Todo mundo na call vê que está gravando. Ao parar, um .zip vai pro canal escolhido.'
        + (canais.length ? '' : ' Antes, crie um canal de texto (ou peça pra quem pode): é nele que o arquivo chega.');
      // A lista é refeita a cada channels-list (alguém mutou, entrou...): a escolha atual vale
      // mais que a da última gravação. Se o canal escolhido sumiu, ninguém escolhe por ela.
      const escolhido = select.options.length ? select.value : destino;
      const opcoes = canais.map(ch => new Option('#' + ch.name, ch.id));
      if (!canais.some(ch => ch.id === escolhido)) opcoes.unshift(new Option(canais.length ? 'Escolha o canal de texto' : 'Nenhum canal de texto', '', true, true));
      select.replaceChildren(...opcoes);
      select.value = canais.some(ch => ch.id === escolhido) ? escolhido : '';
      submit.textContent = 'Começar a gravar';
    }
    submit.disabled = enviando || Boolean(rec?.pending) || (!rec && !select.value);
  }

  let canalVisto = null;
  function render() {
    const rec = atual();
    document.querySelector('#mobile-rec')?.classList.toggle('hidden', !rec);
    // Quem entra numa call que já está gravando não recebeu o aviso do começo (quem já estava
    // recebe pelo evento 'gravacao').
    if (rec && appState.currentChannelId !== canalVisto) {
      showToast(`Esta call está sendo gravada (começou com ${rec.by}).`, 'normal', 7000);
    }
    canalVisto = appState.currentChannelId;
    for (const botao of botoes) {
      botao.classList.toggle('hidden', !appState.sfuEnabled || !appState.currentChannelId);
      botao.classList.toggle('is-recording', Boolean(rec));
      const rotulo = botao.id === 'btn-gravar' && botao.querySelector('span');
      if (rotulo) rotulo.textContent = rec ? 'Gravando reunião…' : 'Gravar reunião';
    }
    if (dialog.open) {
      if (!appState.currentChannelId) dialog.close();
      else preencher();
    }
  }

  function abrir() {
    select.replaceChildren(); // abre sempre a partir do último destino usado
    document.querySelector('#mobile-call-options')?.close();
    document.querySelector('#stage-more')?.removeAttribute('open');
    if (!appState.currentChannelId) return showToast('Entre numa call pra gravar.', 'error');
    preencher();
    dialog.showModal();
  }

  form.onsubmit = async event => {
    event.preventDefault();
    const rec = atual();
    if (enviando || rec?.pending) return;
    enviando = true;
    submit.disabled = true;
    try {
      const resposta = await socket.timeout(15000).emitWithAck(rec ? 'gravacao-parar' : 'gravacao-iniciar', rec ? {} : { textChannelId: select.value });
      if (!resposta?.success) throw new Error(resposta?.error || 'Não deu pra mexer na gravação.');
      if (!rec) destino = select.value;
      dialog.close();
    } catch (err) {
      showToast(err.message === 'operation has timed out' ? 'O servidor não respondeu. Tente de novo.' : err.message, 'error');
    } finally {
      enviando = false;
      if (dialog.open) preencher();
    }
  };

  const avisos = {
    gravando: por => [`${por} começou a gravar a call.`, 'normal'],
    salvando: () => ['Gravação parada. Salvando o arquivo…', 'normal'],
    salva: () => ['Gravação salva no canal de texto.', 'success'],
    falhou: () => ['A gravação não pôde ser salva.', 'error'],
    incompleta: (_por, quem) => [`Gravação salva, mas a faixa de ${quem} pode estar incompleta.`, 'error'],
    'sem-espaco': () => ['A gravação não foi salva: o servidor ficou sem espaço.', 'error'],
    'sem-destino': () => ['O canal de texto escolhido sumiu. A gravação ficou guardada no servidor; fale com quem administra a sala.', 'error'],
    perdida: () => ['A gravação parou: o servidor de mídia reiniciou e o que foi gravado se perdeu.', 'error']
  };
  socket.on('gravacao', ({ channelId, estado, por, incompleta } = {}) => {
    if (channelId !== appState.currentChannelId || !avisos[estado]) return;
    const [texto, tipo] = avisos[estado](por, incompleta);
    showToast(texto, tipo, tipo === 'error' ? 9000 : 5000);
    // Todo mundo da call ouve quando começa e quando para (inclusive se parar por falha).
    if (estado === 'gravando') tocar('recStart');
    else if (estado === 'salvando' || estado === 'perdida') tocar('recStop');
  });
  // Roda depois do app.js atualizar appState.channels.
  socket.on('channels-list', () => queueMicrotask(render));
  // Criar ou apagar canal de texto só manda text-channels: a janela aberta acompanha.
  socket.on('text-channels', () => queueMicrotask(render));

  for (const botao of botoes) botao.onclick = abrir;
  document.addEventListener('click', event => { if (event.target.closest?.('[data-gravacao-abrir]')) abrir(); });
  dialog.querySelector('.modal-close-btn').onclick = () => dialog.close();
  select.onchange = () => { submit.disabled = !select.value; };
  return { render };
}
