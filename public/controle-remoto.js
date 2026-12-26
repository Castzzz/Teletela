// Passar o controle (estilo Parsec): até 4 amigos jogam pelo PC de quem transmite (Windows ou Linux).
// Vídeo, som e comandos vão direto entre os PCs, pra ter o menor atraso possível. Se a internet
// deles não deixar, o ICE cai sozinho no repasse do servidor.
import {
  pacoteTecla, pacoteMouse, pacoteMouseRel, pacoteBotao, pacoteRoda, pacoteSoltar, pacoteVivo, pacotePad,
  pacoteValido, seqDe, maisNovo, pontoNaImagem, SCANCODES, TIPO
} from './controle-protocolo.js';

const ICONE = '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h10a5 5 0 0 1 5 5l-1 5a2.5 2.5 0 0 1-4.5 1L15 16H9l-1.5 2A2.5 2.5 0 0 1 3 17l-1-5a5 5 0 0 1 5-5Z"/><path d="M7 10v4M5 12h4M16 11h.01M18 13h.01"/></svg>';
const FIM = {
  parou: 'A partida acabou.', tempo: 'Ninguém respondeu o pedido.', nao: 'Agora não: o pedido foi recusado.',
  sistema: 'Essa pessoa precisa estar no app de PC (Windows ou Linux) pra passar o controle.', ocupado: 'Essa pessoa já está passando o controle.',
  erro: 'O controle não ligou no PC dela.', conexao: 'Não consegui ligar no PC dela, nem direto nem pelo servidor.'
};
const LIGAR_MS = 15000;
const MAX_BITRATE = 20_000_000;
const MIN_BITRATE = 3_000_000;
const MAX_JOGADORES = 4;

export function setupControleRemoto({ socket, streamKind, streamOwner, localStreamFor, naCall, unwatchScreen, openStream, showToast, tocarAviso, rtcConfig, servidorUrl, preferirCodecVideo, setInitialVideoDescription, applySenderBitrates, bitrateAtual }) {
  const api = window.electronAPI;
  const noApp = typeof api?.controleDados === 'function';
  const ehLinux = api?.platform === 'linux';
  const atalhoTexto = ehLinux ? 'Ctrl+Shift+F12' : 'Ctrl+Alt+F12';
  // No Wayland a tecla global é do compositor e pode não estar ligada: não promete o que talvez não funcione.
  const comoTomar = api?.isWayland ? 'pelo botão do Teletela' : `com ${atalhoTexto}`;
  const $ = id => document.getElementById(id);
  let suportado = false; // o servidor já sabe apresentar os dois?
  let jogo = null;       // eu jogando no PC de alguém
  const emprestando = new Map(); // jogadorId -> sessão ativa no meu PC (até 4)
  let pedido = null, recebido = null;

  const enviar = dados => socket.timeout(7000).emitWithAck('controle-remoto', dados).catch(() => ({ success: false, error: 'O servidor não respondeu.' }));
  // O navegador tenta tudo ao mesmo tempo e dá preferência ao caminho direto.
  function config(repasse) {
    const base = { ...rtcConfig, iceCandidatePoolSize: 0 };
    if (!repasse) return base;
    const host = new URL(servidorUrl).hostname;
    return { ...base, iceServers: [...rtcConfig.iceServers, { urls: ['udp', 'tcp'].map(t => `turn:${host}:${repasse.porta}?transport=${t}`), username: repasse.usuario, credential: repasse.senha }] };
  }
  const sinal = (dados, para = null) => enviar(para ? { acao: 'sinal', para, dados } : { acao: 'sinal', dados });

  document.body.insertAdjacentHTML('beforeend', `
    <dialog id="controle-pedir" class="acesso-transmissao controle-dialogo" aria-labelledby="controle-pedir-titulo"><form method="dialog">
      <div class="acesso-titulo"><h3 id="controle-pedir-titulo">Jogar no PC</h3><button type="button" data-fechar aria-label="Fechar">✕</button></div>
      <p>Você joga daqui e o jogo roda lá. A pessoa precisa deixar, e pode tomar de volta quando quiser.</p>
      <button type="button" class="btn-primary" data-pedir="0">Pedir só com controle de videogame</button>
      <button type="button" class="btn-secondary" data-pedir="1">Pedir com teclado e mouse também</button>
      <p class="acesso-ajuda" id="controle-pedir-pad"></p></form></dialog>
    <dialog id="controle-recebido" class="acesso-transmissao controle-dialogo" aria-labelledby="controle-recebido-titulo"><form method="dialog">
      <div class="acesso-titulo"><h3 id="controle-recebido-titulo"></h3></div>
      <p id="controle-recebido-texto"></p>
      <p class="controle-alerta" id="controle-recebido-alerta" hidden></p>
      <div id="controle-sem-driver" hidden><p id="controle-sem-driver-texto">Pro controle funcionar, instale uma vez o ViGEmBus, o driver gratuito do controle virtual. Depois peça de novo.</p>
        <button type="button" class="btn-secondary" id="controle-driver">Abrir a página do ViGEmBus</button></div>
      <label class="controle-qual-tela" id="controle-qual-tela" hidden>Qual monitor você está transmitindo? <select></select></label>
      <button type="button" class="btn-primary" data-deixar="0">Deixar, só com controle</button>
      <button type="button" class="btn-secondary" data-deixar="1">Deixar com teclado e mouse</button>
      <button type="button" class="btn-secondary" data-deixar="nao">Não deixar</button></form></dialog>
    <div id="controle-emprestando" class="controle-emprestando" role="status" hidden>${ICONE}<span></span><button type="button">Tomar de volta</button></div>
    <section id="controle-jogo" class="controle-jogo" aria-label="Jogando no PC de outra pessoa" tabindex="-1" hidden>
      <header><strong></strong><span class="controle-modo"></span><span class="controle-medida" title="Atraso estimado: rede, codificação, jitter buffer e decodificação"></span>
        <label>Volume <input type="range" min="0" max="100" value="100" aria-label="Volume do jogo"></label>
        <button type="button" data-prender aria-pressed="false" title="Pra jogos em que o mouse gira a câmera (Ctrl+Shift+M)" hidden>Prender mouse</button>
        <button type="button" data-cheia>Tela cheia</button><button type="button" data-sair>Sair do jogo</button></header>
      <div class="controle-tela"><video playsinline autoplay muted></video><audio autoplay></audio><p class="controle-aviso" role="status"></p></div></section>`);
  const dPedir = $('controle-pedir'), dRecebido = $('controle-recebido'), faixa = $('controle-emprestando'), tela = $('controle-jogo');
  const video = tela.querySelector('video'), audio = tela.querySelector('audio'), aviso = tela.querySelector('.controle-aviso'), botaoPrender = tela.querySelector('[data-prender]');

  function atualizarFaixa() {
    if (!emprestando.size) { faixa.hidden = true; return; }
    const nomes = [...emprestando.values()].map(s => s.nome);
    const temAtalho = [...emprestando.values()].some(s => s.atalho);
    const plural = nomes.length > 1;
    const texto = plural
      ? `${nomes.join(', ')} estão jogando no seu PC (${nomes.length}/${MAX_JOGADORES})`
      : `${nomes[0]} está jogando no seu PC`;
    faixa.querySelector('span').textContent = `${texto}${temAtalho && !api?.isWayland ? ` · ${atalhoTexto} toma de volta` : ''}`;
    faixa.hidden = false;
  }

  // ---------- Quem joga ----------
  const pads = () => [...(navigator.getGamepads?.() || [])].filter(p => p?.connected);
  const padAtual = () => pads().find(p => p.mapping === 'standard') || null;

  function pedirPara(key, nome) {
    if (jogo || pedido?.enviado || emprestando.size) return showToast('Você já está em outra partida.', 'error');
    pedido = { key, nome, enviado: false };
    $('controle-pedir-titulo').textContent = `Jogar no PC de ${nome}`;
    $('controle-pedir-pad').textContent = padAtual() ? 'Controle encontrado.' : 'Nenhum controle encontrado ainda. Ligue o seu e aperte um botão.';
    dPedir.showModal();
  }
  dPedir.querySelector('[data-fechar]').onclick = () => dPedir.close();
  dPedir.addEventListener('close', () => { if (!dPedir.open && pedido && !pedido.enviado) pedido = null; }); // o evento chega depois: pode já ter aberto outro
  window.addEventListener('gamepadconnected', () => { if (dPedir.open && padAtual()) $('controle-pedir-pad').textContent = 'Controle encontrado.'; });
  dPedir.addEventListener('click', async e => {
    const botao = e.target.closest('[data-pedir]');
    if (!botao || !pedido) return;
    const meu = pedido;
    meu.enviado = true;
    dPedir.close();
    const r = await enviar({ acao: 'pedir', ownerId: streamOwner(meu.key), kind: streamKind(meu.key), teclado: botao.dataset.pedir === '1' });
    if (!r.success) { if (pedido === meu) pedido = null; return showToast(r.error, 'error'); }
    showToast(`Pedido enviado. Esperando ${meu.nome} deixar…`, 'normal', 6000);
  });

  function dizer(texto) { aviso.textContent = texto || ''; }
  function comandos(pacote) { if (pacote && jogo?.comandos?.readyState === 'open') jogo.comandos.send(pacote); }
  function comecarJogo({ teclado, controle, repasse }) {
    const { key, nome } = pedido;
    pedido = null;
    const pc = new RTCPeerConnection(config(repasse));
    jogo = { key, nome, teclado, controle, pc, seq: 0, ultimoPad: '', ultimoEnvio: 0, preso: false, foco: true, apertadas: new Set(), gelo: [], timers: [] };
    const meu = jogo;
    unwatchScreen(key); // não baixa a mesma tela duas vezes
    tela.querySelector('strong').textContent = `PC de ${nome}`;
    tela.querySelector('.controle-modo').textContent = teclado ? (controle ? 'Controle, teclado e mouse' : 'Teclado e mouse') : 'Só controle';
    tela.classList.toggle('com-mouse', teclado);
    botaoPrender.hidden = true; botaoPrender.textContent = 'Prender mouse'; botaoPrender.setAttribute('aria-pressed', 'false');
    tela.hidden = false;
    tela.focus();
    dizer('Ligando no PC…');
    pc.onicecandidate = e => { if (e.candidate) sinal({ candidate: e.candidate.toJSON() }); };
    pc.ontrack = e => {
      // 0 = mostra o quadro assim que chega, sem guardar reserva
      e.receiver.jitterBufferTarget = 0;
      if ('playoutDelayHint' in e.receiver) e.receiver.playoutDelayHint = 0;
      const saida = e.track.kind === 'video' ? video : audio;
      saida.srcObject = new MediaStream([e.track]);
      saida.play().catch(() => {});
    };
    pc.ondatachannel = ({ channel }) => {
      channel.binaryType = 'arraybuffer';
      if (channel.label === 'controle') meu.pad = channel;
      else if (channel.label === 'comandos') {
        meu.comandos = channel;
        channel.onmessage = e => { if (typeof e.data === 'string') noticia(meu, e.data); };
      }
    };
    pc.onconnectionstatechange = () => {
      if (jogo !== meu) return;
      if (pc.connectionState === 'connected') { meu.ligou = true; dizer(teclado ? `${atalhoTexto} sai do jogo` : ''); setTimeout(() => jogo === meu && meu.foco && dizer(''), 5000); }
      if (pc.connectionState === 'failed') sair(meu.ligou ? 'A conexão com o PC caiu.' : FIM.conexao);
    };
    meu.timers.push(setTimeout(() => { if (jogo === meu && !meu.ligou) sair(FIM.conexao); }, LIGAR_MS));
    // 250 Hz (4 ms) pra diminuir latência de entrada do controle
    meu.timers.push(setInterval(lerPad, 4), setInterval(medir, 1000));
  }
  function noticia(meu, texto) {
    let n; try { n = JSON.parse(texto); } catch { return; }
    if (jogo !== meu) return;
    if (n.tipo === 'mouse') prenderOuSoltar(n.preso === true);
    if (n.tipo === 'mouse-manual') { meu.manual = true; botaoPrender.hidden = false; }
    if (n.tipo === 'foco') { meu.foco = n.foco === true; dizer(meu.foco ? '' : `${meu.nome} saiu da janela do jogo. Teclado e mouse voltam quando ela estiver na frente.`); }
    if (n.tipo === 'codificar') meu.codificar = Number(n.ms) || 0;
    if (n.tipo === 'vibra') padAtual()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 400, strongMagnitude: Math.min(1, n.forte / 255), weakMagnitude: Math.min(1, n.fraco / 255) }).catch(() => {});
  }
  function lerPad() {
    if (jogo?.pad?.readyState !== 'open') return;
    // Repete de tempos em tempos: um pacote perdido não deixa botão preso, e o silêncio solta tudo lá.
    const agora = performance.now(), pad = document.hasFocus() ? padAtual() : null;
    const estado = pacotePad(pad, 0), igual = estado.join();
    if (igual === jogo.ultimoPad && agora - jogo.ultimoEnvio < 100) return;
    if (jogo.pad.bufferedAmount > 4096) return;
    jogo.ultimoPad = igual; jogo.ultimoEnvio = agora;
    if (jogo.controle) jogo.pad.send(pacotePad(pad, jogo.seq = jogo.seq + 1 & 0xFFFF));
    else jogo.pad.send(pacoteVivo());
  }
  async function medir() {
    const meu = jogo;
    if (!meu?.ligou) return;
    const st = await meu.pc.getStats().catch(() => null);
    if (!st || jogo !== meu) return;
    let ida = 0, v = null, par = null;
    st.forEach(s => {
      if (s.type === 'candidate-pair' && s.state === 'succeeded' && s.nominated) { ida = (s.currentRoundTripTime || 0) * 500; par = s; }
      if (s.type === 'inbound-rtp' && s.kind === 'video') v = s;
    });
    if (!v) return;
    const a = meu.antes || {}, d = nome => (v[nome] || 0) - (a[nome] || 0);
    meu.antes = v;
    const espera = d('jitterBufferEmittedCount') > 0 ? d('jitterBufferDelay') / d('jitterBufferEmittedCount') * 1000 : 0;
    const abrir = d('framesDecoded') > 0 ? d('totalDecodeTime') / d('framesDecoded') * 1000 : 0;
    const enc = meu.codificar || 0;
    meu.peloServidor = st.get(par?.localCandidateId)?.candidateType === 'relay';
    meu.atraso = Math.round(ida + espera + abrir + enc);
    const detalhe = `rede ${Math.round(ida)} · enc ${Math.round(enc)} · buf ${Math.round(espera)} · dec ${Math.round(abrir)}`;
    tela.querySelector('.controle-medida').textContent = `${detalhe} · ~${meu.atraso} ms · ${Math.round(v.framesPerSecond || 0)} qps · ${v.frameHeight || 0}p · ${meu.peloServidor ? 'pelo servidor' : 'direto'}`;
  }
  function prenderOuSoltar(preso) {
    jogo.preso = preso;
    botaoPrender.setAttribute('aria-pressed', String(preso));
    botaoPrender.textContent = preso ? 'Soltar mouse' : 'Prender mouse';
    preso ? prender() : document.pointerLockElement === tela && soltarMouse();
  }
  // O Windows avisa sozinho quando o jogo prende o mouse. No Linux não dá pra saber: quem joga escolhe.
  function trocarPreso() {
    if (!jogo?.manual) return;
    soltarTudo(); // o Ctrl e o Shift do atalho já tinham ido pro jogo
    prenderOuSoltar(!jogo.preso);
    dizer(jogo.preso ? 'Mouse preso no jogo. Ctrl+Shift+M solta.' : '');
    const meu = jogo; setTimeout(() => jogo === meu && dizer(''), 4000);
    tela.focus();
  }
  function soltarTudo() { if (jogo) { jogo.apertadas.clear(); comandos(pacoteSoltar()); } }
  function prender() { if (jogo?.teclado && document.hasFocus()) Promise.resolve(tela.requestPointerLock({ unadjustedMovement: true })).catch(() => dizer('Clique na imagem pra prender o mouse no jogo.')); }
  function soltarMouse() { if (jogo) jogo.euSoltei = true; document.exitPointerLock(); }

  async function sair(motivo, { avisar = true } = {}) {
    if (!jogo) return;
    const { key, pc, timers } = jogo;
    soltarTudo();
    if (document.pointerLockElement === tela) soltarMouse();
    jogo = null;
    timers.forEach(t => { clearTimeout(t); clearInterval(t); });
    // dá tempo do "soltar tudo" sair antes de fechar
    setTimeout(() => pc.close(), 80);
    video.srcObject = audio.srcObject = null;
    tela.hidden = true;
    dizer(''); tela.querySelector('.controle-medida').textContent = '';
    if (document.fullscreenElement === tela) document.exitFullscreen().catch(() => {});
    if (avisar) enviar({ acao: 'parar' });
    if (motivo) showToast(motivo);
    if (naCall(key)) openStream(key).catch(() => {}); // volta a assistir, se ainda estiver ao vivo
  }
  tela.querySelector('[data-sair]').onclick = () => sair('Você saiu do jogo.');
  botaoPrender.onclick = trocarPreso;
  tela.querySelector('[data-cheia]').onclick = async () => {
    if (document.fullscreenElement === tela) return document.exitFullscreen();
    await tela.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    navigator.keyboard?.lock?.().catch(() => {}); // Esc e Alt+Tab vão pro jogo
    tela.focus();
  };
  tela.querySelector('input').oninput = e => { audio.volume = e.target.value / 100; };

  // Captura antes dos atalhos do Teletela: jogando, a tecla é do jogo.
  function naTecla(e) {
    if (!jogo) return;
    const desce = e.type === 'keydown';
    if (desce && e.code === 'F12' && e.ctrlKey && (ehLinux ? e.shiftKey : e.altKey)) { e.preventDefault(); e.stopImmediatePropagation(); return sair('Você saiu do jogo.'); }
    if (desce && e.code === 'KeyM' && e.ctrlKey && e.shiftKey && jogo.manual) { e.preventDefault(); e.stopImmediatePropagation(); return e.repeat || trocarPreso(); }
    // Os botões do cabeçalho ficam com estas teclas, menos ao soltar uma que já foi pro jogo: ela ficaria presa lá.
    if ((desce || !jogo.apertadas.has(e.code)) && e.target.closest?.('#controle-jogo header') && ['Tab', 'Enter', 'Space', 'ArrowLeft', 'ArrowRight'].includes(e.code)) return e.stopImmediatePropagation();
    e.stopImmediatePropagation();
    if (!jogo.teclado || !SCANCODES[e.code]) return;
    e.preventDefault();
    if (!desce && !jogo.apertadas.has(e.code)) return;
    desce ? jogo.apertadas.add(e.code) : jogo.apertadas.delete(e.code);
    comandos(pacoteTecla(e.code, desce));
    if (e.code === 'Escape') jogo.esc = performance.now();
  }
  window.addEventListener('keydown', naTecla, true);
  window.addEventListener('keyup', naTecla, true);
  window.addEventListener('blur', soltarTudo);
  const area = tela.querySelector('.controle-tela');
  area.addEventListener('mousemove', e => {
    if (!jogo?.teclado) return;
    if (document.pointerLockElement === tela) return;
    const p = pontoNaImagem(e.clientX, e.clientY, video.getBoundingClientRect(), video.videoWidth, video.videoHeight);
    if (p && !jogo.preso) comandos(pacoteMouse(p.x, p.y));
  });
  tela.addEventListener('mousemove', e => {
    if (jogo?.teclado && document.pointerLockElement === tela && (e.movementX || e.movementY)) comandos(pacoteMouseRel(e.movementX, e.movementY));
  });
  tela.addEventListener('mousedown', e => {
    if (!jogo?.teclado || e.target.closest('header')) return;
    e.preventDefault();
    tela.focus();
    if (jogo.preso && document.pointerLockElement !== tela) { dizer(''); return prender(); }
    comandos(pacoteBotao(e.button, true));
  });
  window.addEventListener('mouseup', e => { if (jogo?.teclado) comandos(pacoteBotao(e.button, false)); });
  area.addEventListener('wheel', e => {
    if (!jogo?.teclado) return;
    e.preventDefault();
    const passo = e.deltaMode ? 40 : 1.2;
    comandos(pacoteRoda(e.deltaY * passo, e.deltaX * passo));
  }, { passive: false });
  area.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('pointerlockchange', () => {
    if (!jogo || document.pointerLockElement === tela) { if (jogo) jogo.euSoltei = false; return; }
    // Fora da tela cheia o Esc é do navegador e só solta o mouse; repassa pro jogo abrir o menu dele.
    if (!jogo.euSoltei && document.hasFocus() && performance.now() - (jogo.esc || 0) > 150) { comandos(pacoteTecla('Escape', true)); comandos(pacoteTecla('Escape', false)); }
    jogo.euSoltei = false;
  });

  // ---------- Quem empresta (até 4 jogadores) ----------
  async function chegouPedido({ de, nome, kind, teclado }) {
    const recusar = motivo => enviar({ acao: 'responder', de, aceitar: false, motivo });
    const fonte = localStreamFor(kind);
    if (!noApp || jogo || recebido || emprestando.size >= MAX_JOGADORES || !fonte) {
      return recusar(noApp && fonte ? 'ocupado' : 'sistema');
    }
    const meu = recebido = { de: de || 'default', nome, kind, teclado };
    const { suportado: sistemaOk, driver, telas = [] } = await api.controleChecar();
    if (recebido !== meu) return;
    if (!sistemaOk) { recebido = null; return recusar('sistema'); }
    const jaTemTeclado = [...emprestando.values()].some(s => s.teclado);
    const podeTeclado = teclado && !jaTemTeclado;
    // No Linux não dá pra prender teclado e mouse numa janela: ou é o PC inteiro, ou só controle.
    const janela = String(fonte.fonteId || '').startsWith('window:') || (ehLinux && fonte.getVideoTracks()[0]?.getSettings().displaySurface === 'window');
    const temAlvo = ehLinux ? !janela && telas.length > 0 : /^(window|screen):/.test(fonte.fonteId || '');
    const escolherTela = ehLinux && podeTeclado && temAlvo && telas.length > 1 && !fonte.fonteId;
    $('controle-qual-tela').hidden = !escolherTela;
    if (escolherTela) $('controle-qual-tela').querySelector('select').replaceChildren(...telas.map(t => new Option(t.nome, t.id)));
    const slotNum = emprestando.size + 1;
    $('controle-recebido-titulo').textContent = emprestando.size
      ? `${nome} quer entrar como Jogador ${slotNum}`
      : `${nome} quer jogar no seu PC`;
    $('controle-recebido-texto').textContent = `Você continua vendo tudo e toma de volta ${comoTomar}.${podeTeclado && temAlvo ? '' : ' O controle só mexe no jogo.'}${ehLinux && podeTeclado && janela ? ' Teclado e mouse, no Linux, só transmitindo a tela inteira.' : ''}`;
    const alerta = $('controle-recebido-alerta');
    alerta.hidden = !(podeTeclado && temAlvo);
    alerta.textContent = janela ? 'Teclado e mouse só funcionam no programa da janela que você está transmitindo, enquanto ele estiver na frente.'
      : ehLinux ? 'Com teclado e mouse, a pessoa pode abrir e mexer em qualquer coisa do seu PC, mesmo que você só mostre uma janela. Só deixe se confiar.'
      : 'Você está transmitindo a tela inteira: com teclado e mouse, a pessoa pode abrir e mexer em qualquer coisa do seu PC. Só deixe se confiar, ou transmita só a janela do jogo.';
    $('controle-sem-driver').hidden = driver;
    if (ehLinux) {
      $('controle-sem-driver-texto').textContent = 'Pro controle funcionar no Linux, seu usuário precisa de permissão de leitura/escrita em /dev/uinput.';
      $('controle-driver').hidden = true;
    } else {
      $('controle-driver').hidden = false;
    }
    dRecebido.querySelector('[data-deixar="0"]').hidden = !driver;
    dRecebido.querySelector('[data-deixar="1"]').hidden = !(podeTeclado && temAlvo);
    dRecebido.showModal();
    tocarAviso(`${nome} quer jogar no seu PC`, 'Abra o Teletela pra deixar ou não.');
  }
  $('controle-driver').onclick = () => api.controleDriver();
  dRecebido.addEventListener('cancel', e => { e.preventDefault(); responder('nao'); });
  dRecebido.addEventListener('click', e => { const b = e.target.closest('[data-deixar]'); if (b) responder(b.dataset.deixar); });
  async function responder(escolha) {
    const meu = recebido;
    if (!meu) return dRecebido.close();
    recebido = null;
    dRecebido.close();
    if (escolha === 'nao') return enviar({ acao: 'responder', de: meu.de, aceitar: false, motivo: 'nao' });
    const fonte = localStreamFor(meu.kind), teclado = escolha === '1' && meu.teclado;
    const slot = meu.de, tela = $('controle-qual-tela').hidden ? null : $('controle-qual-tela').querySelector('select').value;
    const ligado = fonte ? await api.controleIniciar({ sourceId: fonte.fonteId, teclado, tela, slot }) : { ok: false, erro: 'A transmissão já terminou.' };
    if (!ligado.ok) { showToast(ligado.erro, 'error'); return enviar({ acao: 'responder', de: meu.de, aceitar: false, motivo: 'erro' }); }
    const sessao = { ...meu, slot, teclado, atalho: ligado.atalho, seq: null, conta: 0, contaDesde: 0, gelo: [], timers: [] };
    emprestando.set(slot, sessao);
    const r = await enviar({ acao: 'responder', de: meu.de, aceitar: true, teclado, controle: ligado.controle });
    if (emprestando.get(slot) !== sessao) return; // tomou de volta (ou a pessoa saiu) antes da resposta
    if (!r.success) return devolverUm(slot, r.error);
    sessao.teclado = teclado && r.teclado !== false; // o servidor pode ter liberado só o controle
    atualizarFaixa();
    await transmitirDireto(sessao, fonte, r.repasse);
  }
  async function transmitirDireto(meu, fonte, repasse) {
    try {
      const pc = meu.pc = new RTCPeerConnection(config(repasse));
      // Canal próprio pro controle: sem ordem nem reenvio, estado velho não atrasa o novo.
      const pad = pc.createDataChannel('controle', { ordered: false, maxRetransmits: 0 });
      const cmd = meu.comandos = pc.createDataChannel('comandos', { ordered: true });
      for (const canal of [pad, cmd]) { canal.binaryType = 'arraybuffer'; canal.onmessage = e => chegouComando(meu, e.data); }
      cmd.onopen = () => { if (ehLinux && meu.teclado) contar(meu, { tipo: 'mouse-manual' }); if (meu.mouse) contar(meu, meu.mouse); if (meu.foco) contar(meu, meu.foco); };
      // Cada faixa num stream próprio: juntas, o navegador atrasa a imagem pra casar com o som.
      meu.faixas = fonte.getTracks().map(t => t.clone());
      for (const t of meu.faixas) { if (t.kind === 'video') t.contentHint = 'motion'; pc.addTrack(t, new MediaStream([t])); }
      pc.onicecandidate = e => { if (e.candidate) sinal({ candidate: e.candidate.toJSON() }, meu.slot); };
      pc.onconnectionstatechange = () => {
        if (emprestando.get(meu.slot) !== meu) return;
        if (pc.connectionState === 'connected') meu.ligou = true;
        if (pc.connectionState === 'failed') devolverUm(meu.slot, `A conexão com ${meu.nome} caiu.`);
      };
      meu.timers.push(setTimeout(() => { if (emprestando.get(meu.slot) === meu && !meu.ligou) devolverUm(meu.slot, `Não consegui ligar com ${meu.nome}, nem direto nem pelo servidor.`); }, LIGAR_MS));
      meu.timers.push(setInterval(() => medirCodificador(meu), 1000));
      await preferirCodecVideo(pc);
      const bitrate = taxaPorJogador();
      await setInitialVideoDescription(pc, await pc.createOffer(), bitrate, { effectiveType: navigator.connection?.effectiveType });
      meu.ofertou = true;
      await repartirTaxa();
      if (emprestando.get(meu.slot) === meu) sinal({ sdp: pc.localDescription.toJSON() }, meu.slot);
    } catch (err) {
      console.error('[Controle] Não montei a conexão direta:', err);
      if (emprestando.get(meu.slot) === meu) devolverUm(meu.slot, 'Não consegui começar. O controle voltou pra você.');
    }
  }
  // Cada jogador recebe um vídeo próprio: a taxa é dividida, senão 4 pessoas pediriam 4 vezes o upload.
  const taxaPorJogador = () => Math.max(MIN_BITRATE, Math.round(Math.min(MAX_BITRATE, bitrateAtual() * 1.8) / Math.max(1, emprestando.size)));
  async function repartirTaxa() {
    for (const { pc, ofertou } of [...emprestando.values()]) {
      if (!ofertou || pc.connectionState === 'closed') continue;
      await applySenderBitrates(pc, taxaPorJogador(), 160000);
      // Rede apertou: perde qualidade, não resolução, e marca prioridade alta nos pacotes de vídeo.
      for (const s of pc.getSenders()) if (s.track?.kind === 'video') {
        const p = s.getParameters();
        p.degradationPreference = 'maintain-resolution';
        if (p.encodings?.[0]) p.encodings[0].networkPriority = 'high';
        await s.setParameters(p).catch(() => {});
      }
    }
  }
  function chegouComando(meu, bruto) {
    if (emprestando.get(meu.slot) !== meu || !(bruto instanceof ArrayBuffer)) return;
    const dados = new Uint8Array(bruto);
    if (!pacoteValido(dados, { teclado: meu.teclado })) return;
    const agora = performance.now();
    if (agora - meu.contaDesde > 1000) { meu.contaDesde = agora; meu.conta = 0; }
    if (++meu.conta > 3000 && dados[0] !== TIPO.SOLTAR) return;
    if (dados[0] === TIPO.PAD) { const seq = seqDe(dados); if (!maisNovo(seq, meu.seq)) return; meu.seq = seq; }
    api.controleDados(dados, meu.slot);
  }
  function contar(meu, n) { if (meu?.comandos?.readyState === 'open') meu.comandos.send(JSON.stringify(n)); }
  async function medirCodificador(meu) {
    const st = await meu.pc.getStats().catch(() => null);
    if (!st || emprestando.get(meu.slot) !== meu) return;
    st.forEach(s => {
      if (s.type !== 'outbound-rtp' || s.kind !== 'video') return;
      const a = meu.antes || {}, quadros = (s.framesEncoded || 0) - (a.framesEncoded || 0);
      if (quadros > 0) contar(meu, { tipo: 'codificar', ms: ((s.totalEncodeTime || 0) - (a.totalEncodeTime || 0)) / quadros * 1000 });
      meu.antes = s;
    });
  }
  function devolverUm(slot, motivo, { avisar = true } = {}) {
    const meu = emprestando.get(slot);
    if (!meu) return;
    emprestando.delete(slot);
    api.controleParar(slot); // primeiro solta tudo, depois arruma o resto
    meu.timers.forEach(t => { clearTimeout(t); clearInterval(t); });
    meu.faixas?.forEach(t => t.stop());
    meu.pc?.close();
    atualizarFaixa();
    repartirTaxa(); // sobrou upload pra quem ficou
    if (avisar) enviar({ acao: 'parar', para: slot });
    if (motivo) showToast(motivo);
  }
  function devolver(motivo, { avisar = true } = {}) {
    if (!emprestando.size) return;
    for (const slot of [...emprestando.keys()]) devolverUm(slot, null, { avisar: false });
    api.controleParar();
    if (avisar) enviar({ acao: 'parar' });
    showToast(motivo || 'O controle voltou pra você.');
  }
  faixa.querySelector('button').onclick = () => devolver();
  api?.onControleAviso?.(n => {
    if (!emprestando.size) return;
    if (n.tipo === 'tomar') { devolver(); tocarAviso('O controle voltou pra você', '', { so: 'som' }); return; }
    const alvo = n.slot ? emprestando.get(n.slot) : [...emprestando.values()][0];
    if (!alvo) return;
    if (n.tipo === 'fim') devolverUm(alvo.slot, 'A janela do jogo fechou. O controle voltou pra você.');
    else { if (n.tipo === 'mouse' || n.tipo === 'foco') alvo[n.tipo] = n; contar(alvo, n); }
  });

  // ---------- Os dois ----------
  async function chegouSinal(dados, de) {
    const lado = jogo || (de ? emprestando.get(de) : [...emprestando.values()][0]);
    const pc = lado?.pc;
    if (!pc) return;
    try {
      if (dados.sdp) {
        if (dados.sdp.type !== (jogo ? 'offer' : 'answer')) return;
        await pc.setRemoteDescription(dados.sdp);
        if (jogo) { await pc.setLocalDescription(await pc.createAnswer()); sinal({ sdp: pc.localDescription.toJSON() }); }
        for (const c of lado.gelo.splice(0)) await pc.addIceCandidate(c);
      } else if (dados.candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(dados.candidate); else lado.gelo.push(dados.candidate);
      }
    } catch (err) { console.warn('[Controle] Sinal recusado:', err); }
  }
  socket.on('controle-remoto', m => {
    if (m.acao === 'pedido') chegouPedido(m);
    else if (m.acao === 'aceito' && pedido) comecarJogo(m);
    else if (m.acao === 'sinal') chegouSinal(m.dados, m.de);
    else if (m.acao === 'fim') {
      if (recebido && (!m.de || recebido.de === m.de)) { recebido = null; dRecebido.close(); }
      if (pedido) { pedido = null; showToast(FIM[m.motivo] || FIM.parou, m.motivo === 'parou' ? 'normal' : 'error', 6000); }
      sair(FIM[m.motivo] || FIM.parou, { avisar: false });
      // Com nome, é só aquela pessoa: um pedido que venceu não tira quem já está jogando.
      if (!m.de) devolver(null, { avisar: false });
      else if (emprestando.has(m.de)) devolverUm(m.de, `${emprestando.get(m.de).nome} saiu do jogo.`, { avisar: false });
    }
  });
  socket.on('room-info', info => { suportado = info?.controleRemoto === true; document.querySelectorAll('[data-controle-jogar]').forEach(b => { b.hidden = !suportado; }); });
  // Sair da call devolve o PC na hora, sem esperar o servidor.
  window.addEventListener('teletela-call-left', () => {
    pedido = recebido = null;
    dRecebido.close(); dPedir.close();
    sair('Você saiu da call.', { avisar: false });
    devolver('Você saiu da call. O controle voltou pra você.', { avisar: false });
  });
  socket.on('disconnect', () => {
    suportado = false; pedido = recebido = null;
    dRecebido.close(); dPedir.close();
    sair('A conexão com a sala caiu.', { avisar: false });
    devolver('A conexão com a sala caiu. O controle voltou pra você.', { avisar: false });
  });

  return {
    // Botão que aparece em cima da transmissão de um amigo
    botao(key, nome) {
      if (!noApp || !/^screen[23]?$/.test(streamKind(key))) return null;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tile-btn tile-fullscreen-btn tile-controle-btn';
      b.dataset.controleJogar = key;
      b.hidden = !suportado;
      b.title = `Jogar no PC de ${nome}`;
      b.setAttribute('aria-label', b.title);
      b.innerHTML = ICONE;
      for (const evento of ['click', 'dblclick', 'pointerdown']) b.addEventListener(evento, e => e.stopPropagation());
      b.addEventListener('click', () => pedirPara(key, nome));
      return b;
    },
    get estado() {
      const ativo = jogo || [...emprestando.values()][0];
      return { jogando: Boolean(jogo), emprestando: emprestando.size > 0, jogadores: emprestando.size, ligou: Boolean(ativo?.ligou), atraso: jogo?.atraso, preso: jogo?.preso };
    }
  };
}
