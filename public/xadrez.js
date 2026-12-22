// Xadrez (xadrez.js): interface do Xadrez na call (Amigos com aposta de Colheita Coins)
// e Desafio do Chefão (Bot Impossível, funciona dentro ou fora da call).
// Usa as mesmas regras puras de xadrez-regras.js pra destacar lances legais na hora;
// o servidor (server/jogos/xadrez.js) valida tudo, controla relógio e mexe na carteira.
import * as X from './xadrez-regras.js';

const APOSTAS = [0, 50, 100, 250, 500, 1000, 2500, 5000];
const TEMPOS = [
  { id: 'sem',  nome: 'Sem relógio' },
  { id: '1+0',  nome: '1 min' },
  { id: '3+2',  nome: '3+2' },
  { id: '5+0',  nome: '5 min' },
  { id: '10+0', nome: '10 min' },
];
const MOTIVOS = {
  mate: 'Xeque-mate!',
  afogamento: 'Empate por afogamento',
  material: 'Empate por material insuficiente',
  '50lances': 'Empate pela regra dos 50 lances',
  repeticao: 'Empate por repetição tripla',
  acordo: 'Empate por comum acordo',
  'erro-bot': 'O Chefão travou e a entrada voltou',
  desistencia: 'Desistência',
  abandono: 'O outro saiu e não voltou a tempo',
  tempo: 'Tempo esgotado',
  'tempo-material': 'Tempo esgotado (sem material pra mate — empate)',
};
const fmt = n => Math.round(n).toLocaleString('pt-BR');
const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function fmtRelogio(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function configurarXadrez({ socket, appState, showToast }) {
  const painel = document.querySelector('#jogo-xadrez');
  if (!painel) return;

  const $ = s => painel.querySelector(s);
  const palco = document.querySelector('#mesa-21');
  const titulo = document.querySelector('#titulo-21');
  const carteiraEl = document.querySelector('#carteira-21');
  const tabEl = $('.xadrez-tabuleiro');
  const promoEl = $('.xadrez-promo');
  const topoJogEl = $('.xadrez-jog-topo');
  const baseJogEl = $('.xadrez-jog-base');
  const statusEl = $('.xadrez-status');
  const painelControles = $('.xadrez-controles');
  const lancesEl = $('.xadrez-lances');
  const tabBtnAmigos = $('[data-xd-modo="amigos"]');
  const tabBtnBot = $('[data-xd-modo="bot"]');

  let modo = 'amigos'; // 'amigos' | 'bot'
  let mesa = null;
  let bot = null;
  let recebidoEm = performance.now();
  let invertidoManual = false;
  let selecionada = null; // índice 0..63
  let promoPendente = null; // { de, para }
  let valorPalpite = 100;
  let ignorarClique = false;
  let arraste = null; // { de, x, y, fantasma }: peça sendo arrastada

  let estiloPecas = localStorage.getItem('teletela-xadrez-pecas') || 'chessnut'; // 'chessnut' | 'pecas'
  let temaTab = localStorage.getItem('teletela-xadrez-tema') || 'madeira'; // 'madeira' | 'torneio' | 'noite'
  tabEl.dataset.tema = temaTab;

  // ---- Áudio WebAudio discreto (madeira/captura/xeque) ----
  let audioCtx = null;
  function som(tipo) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const t0 = audioCtx.currentTime;
      const tocarNota = (f, d, onda = 'triangle', g = 0.06, at = 0, fim = null) => {
        const o = audioCtx.createOscillator(), gn = audioCtx.createGain();
        o.type = onda; o.frequency.setValueAtTime(f, t0 + at);
        if (fim) o.frequency.exponentialRampToValueAtTime(fim, t0 + at + d);
        gn.gain.setValueAtTime(0.0001, t0 + at);
        gn.gain.exponentialRampToValueAtTime(g, t0 + at + 0.01);
        gn.gain.exponentialRampToValueAtTime(0.0001, t0 + at + d);
        o.connect(gn).connect(audioCtx.destination);
        o.start(t0 + at); o.stop(t0 + at + d + 0.02);
      };
      if (tipo === 'lance') tocarNota(240, 0.065, 'triangle', 0.06, 0, 150);
      else if (tipo === 'captura') { tocarNota(190, 0.09, 'sawtooth', 0.05, 0, 90); tocarNota(340, 0.06, 'triangle', 0.05, 0.02, 180); }
      else if (tipo === 'xeque') { tocarNota(587, 0.12, 'triangle', 0.07, 0); tocarNota(784, 0.16, 'triangle', 0.07, 0.09); }
      else if (tipo === 'fim') [523, 659, 784].forEach((f, i) => tocarNota(f, 0.22, 'triangle', 0.06, i * 0.08));
    } catch {}
  }

  const pecaUrl = p => `xadrez/${estiloPecas}/${p}.svg`;
  const estadoAtivo = () => {
    if (modo === 'bot') return bot?.ativo ? bot : null;
    return mesa;
  };
  const minhaCor = () => {
    if (modo === 'bot') return bot?.ativo ? bot.corJogador : 'w';
    return mesa?.eu || null;
  };
  const virado = () => {
    const cor = minhaCor();
    const pad = cor === 'b';
    return invertidoManual ? !pad : pad;
  };

  function jogoLocal(st) {
    if (!st?.tab) return X.novoJogo();
    return {
      tab: st.tab,
      vez: st.vez || 'w',
      roque: st.roque || { wK: false, wQ: false, bK: false, bQ: false },
      ep: st.ep ?? null,
      meios: 0,
      lance: 1,
      posicoes: {},
      historico: st.historico || [],
      capturas: st.capturas || { w: [], b: [] },
    };
  }

  function podeJogarAgora() {
    const st = estadoAtivo();
    if (!st || st.fase !== 'jogando') return false;
    if (modo === 'bot') return !st.pensando && st.vez === st.corJogador;
    return Boolean(st.eu) && st.vez === st.eu;
  }

  function atualizarCarteira(c) {
    if (!c || !carteiraEl) return;
    const val = carteiraEl.lastElementChild;
    if (val) val.textContent = fmt(c.saldo);
  }

  function pedir(dados) {
    const canal = appState.currentChannelId || null;
    return new Promise(resolve => {
      socket.timeout(10000).emit('jogar-xadrez', { ...(canal ? { canal } : {}), ...dados }, (err, r) => {
        if (err) resolve({ erro: 'Servidor não respondeu.' });
        else resolve(r || {});
      });
    });
  }

  function atualizarRelogiosDOM() {
    const st = estadoAtivo();
    if (!st) return;
    const decorrido = Math.max(0, performance.now() - recebidoEm);
    for (const el of painel.querySelectorAll('[data-relogio-cor]')) {
      const cor = el.dataset.relogioCor;
      if (modo === 'bot') {
        if (cor !== st.corJogador || !st.valendo) { el.hidden = true; continue; }
        el.hidden = false;
        const ms = st.fase === 'jogando' && st.vez === st.corJogador && !st.pensando
          ? Math.max(0, (st.relogioJog || 0) - decorrido) : (st.relogioJog || 0);
        el.textContent = fmtRelogio(ms);
        el.classList.toggle('baixo', ms > 0 && ms <= 20000);
        el.classList.toggle('ativo', st.fase === 'jogando' && st.vez === cor);
      } else {
        if (!st.tempoTotal) { el.hidden = true; continue; }
        el.hidden = false;
        const base = st.relogios?.[cor] ?? st.tempoTotal;
        const ms = st.fase === 'jogando' && st.vez === cor ? Math.max(0, base - decorrido) : base;
        el.textContent = fmtRelogio(ms);
        el.classList.toggle('baixo', ms > 0 && ms <= 20000);
        el.classList.toggle('ativo', st.fase === 'jogando' && st.vez === cor);
      }
    }
  }

  function htmlJogador(cor, st) {
    const caps = st?.capturas?.[cor] || [];
    const vant = st?.vantagem?.[cor] || 0;
    const capsHtml = caps.map(p => `<img src="${pecaUrl(p)}" alt="" draggable="false">`).join('')
      + (vant > 0 ? `<b class="xd-vant">+${vant}</b>` : '');
    let nome = cor === 'w' ? 'Brancas (livre)' : 'Pretas (livre)';
    let sub = '';
    if (modo === 'bot') {
      if (st?.ativo) {
        if (cor === st.corJogador) {
          nome = st.nomeJogador || appState.myUser?.name || 'Você';
          sub = cor === 'w' ? 'Brancas' : 'Pretas';
        } else {
          nome = `Chefão (${st.info?.motor || 'Bot'})`;
          sub = st.pensando ? 'Pensando…' : (st.info?.elo ? `Elo ${st.info.elo}` : '');
        }
      } else {
        nome = cor === 'b' ? `Chefão (${bot?.info?.motor || 'Bot'})` : (appState.myUser?.name || 'Você');
      }
    } else if (st?.assentos?.[cor]) {
      nome = st.assentos[cor].nome;
      sub = cor === 'w' ? 'Brancas' : 'Pretas';
      if (st.assentos[cor].volta != null) sub = 'Caiu…';
    }
    const vezAtiva = st?.fase === 'jogando' && st.vez === cor;
    return `<div class="xd-jog-esq"><span class="xd-bola ${cor}${vezAtiva ? ' vez' : ''}"></span><div class="xd-jog-info"><strong>${esc(nome)}</strong><small>${esc(sub)}</small></div></div>`
      + `<div class="xd-caps">${capsHtml}</div>`
      + `<span class="xd-relogio" data-relogio-cor="${cor}" hidden>0:00</span>`;
  }

  // Contagem de quem caiu, ao vivo na linha de status.
  function textoQueda() {
    const cor = modo === 'amigos' && mesa?.fase === 'jogando' && ['w', 'b'].find(c => mesa.assentos[c]?.volta != null);
    if (!cor) return '';
    const s = Math.max(0, Math.ceil((mesa.assentos[cor].volta - (performance.now() - recebidoEm)) / 1000));
    return `${mesa.assentos[cor].nome} caiu. Tem ${s} s pra voltar.`;
  }

  // Plateia: quem assiste aposta num dos dois; o pote é dividido entre quem acertou.
  function htmlPalpites(m) {
    const p = m.palpites;
    if (!p || m.fase !== 'jogando' || (!p.abertos && !p.w.total && !p.b.total)) return '';
    const paga = cor => p[cor].paga ? `paga ${p[cor].paga.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}×` : 'ninguém ainda';
    const linha = cor => {
      const quem = p[cor].pessoas.map(x => `${esc(x.nome)} ${fmt(x.valor)}`).join(', ');
      const pode = !m.eu && p.abertos && (!p.meu || p.meu.cor === cor);
      const miolo = `<span class="xd-bola ${cor}"></span><span class="xd-palpite-txt"><b>${esc(m.assentos[cor]?.nome || '')}</b><small>${fmt(p[cor].total)} coins · ${paga(cor)}${quem ? `<br>${quem}` : ''}</small></span>`;
      return pode ? `<button type="button" class="xd-palpite" data-xd-palpite="${cor}">${miolo}<i>${p.meu ? '+' : 'Apostar '}${fmt(valorPalpite)}</i></button>` : `<div class="xd-palpite">${miolo}</div>`;
    };
    const jogadas = Math.ceil(p.faltam / 2);
    return `<div class="xd-palpites"><div class="xd-palpites-topo"><b>Apostas da plateia</b><small>${p.abertos ? `fecham em ${jogadas} ${jogadas === 1 ? 'lance' : 'lances'}` : 'fechadas'}</small></div>
      ${linha('w')}${linha('b')}
      ${!m.eu && p.abertos ? `<label class="xd-palpite-valor"><span>Valor</span><select data-xd-valor-palpite>${APOSTAS.filter(Boolean).map(v => `<option value="${v}"${v === valorPalpite ? ' selected' : ''}>${fmt(v)} coins</option>`).join('')}</select></label>` : ''}
    </div>`;
  }

  function textoPalpites(r) {
    if (!r) return '';
    if (r.devolvido) return ' As apostas da plateia voltaram.';
    return ' Plateia: ' + r.pessoas.filter(p => p.pago > 0).map(p => `${p.nome} +${fmt(p.pago - p.valor)}`).join(', ') + '.';
  }

  function desenharTabuleiro() {
    const st = estadoAtivo();
    const j = jogoLocal(st);
    const rev = virado();
    const ult = st?.historico?.length ? st.historico.at(-1) : null;
    const reiXeque = st?.xeque ? X.acharRei(j.tab, j.vez) : -1;
    const legaisSel = selecionada != null && podeJogarAgora()
      ? new Map(X.lancesLegais(j, selecionada).map(l => [l.para, l]))
      : new Map();

    const corTopo = rev ? 'w' : 'b';
    const corBase = rev ? 'b' : 'w';
    topoJogEl.innerHTML = htmlJogador(corTopo, st);
    baseJogEl.innerHTML = htmlJogador(corBase, st);
    atualizarRelogiosDOM();

    const COLS = 'abcdefgh';
    let h = '';
    for (let visLin = 0; visLin < 8; visLin++) {
      for (let visCol = 0; visCol < 8; visCol++) {
        const l = rev ? 7 - visLin : visLin;
        const c = rev ? 7 - visCol : visCol;
        const idx = X.idxDe(l, c);
        const clara = (l + c) % 2 === 0;
        const p = j.tab[idx];
        const ehUlt = ult && (ult.de === idx || ult.para === idx);
        const ehSel = selecionada === idx && podeJogarAgora();
        const alvo = legaisSel.get(idx);
        const ehXeque = idx === reiXeque;
        const coordLin = visCol === 0 ? `<span class="xd-c-lin">${8 - l}</span>` : '';
        const coordCol = visLin === 7 ? `<span class="xd-c-col">${COLS[c]}</span>` : '';
        const pecaHtml = p
          ? `<img class="xd-peca" src="${pecaUrl(p)}" alt="${p}" draggable="false">`
          : '';
        const marca = alvo ? `<span class="xd-alvo${alvo.captura ? ' cap' : ''}"></span>` : '';
        h += `<button type="button" class="xd-casa ${clara ? 'clara' : 'escura'}${ehUlt ? ' ult' : ''}${ehSel ? ' sel' : ''}${ehXeque ? ' xeque' : ''}" data-casa="${idx}" aria-label="${X.casaNome(idx)}">${coordLin}${coordCol}${marca}${pecaHtml}</button>`;
      }
    }
    tabEl.innerHTML = h;
    tabEl.dataset.tema = temaTab;
  }

  function desenharLances() {
    const st = estadoAtivo();
    const hist = st?.historico || [];
    if (!hist.length) {
      lancesEl.innerHTML = '<p class="xd-vazio">Nenhum lance ainda.</p>';
      return;
    }
    let h = '<ol class="xd-lances-lista">';
    for (let i = 0; i < hist.length; i += 2) {
      const w = hist[i], b = hist[i + 1];
      h += `<li><span class="xd-num">${Math.floor(i / 2) + 1}.</span><b>${esc(w.san)}</b><b>${b ? esc(b.san) : ''}</b></li>`;
    }
    h += '</ol>';
    lancesEl.innerHTML = h;
    lancesEl.scrollTop = lancesEl.scrollHeight;
  }

  function desenharPainel() {
    const naCall = Boolean(appState.currentChannelId);
    tabBtnAmigos.setAttribute('aria-selected', String(modo === 'amigos'));
    tabBtnBot.setAttribute('aria-selected', String(modo === 'bot'));
    tabBtnAmigos.disabled = !naCall;

    if (modo === 'bot') {
      const b = bot || { ativo: false, bolao: false, info: { motor: 'Bot' }, chefao: { entrada: 100, premio: 50000 } };
      const ch = b.chefao || { entrada: 100, premio: 50000 };
      if (!b.ativo) {
        statusEl.textContent = `Enfrente o Chefão (${b.info?.motor || 'Bot'}${b.info?.elo ? `, Elo ${b.info.elo}` : ''}).`;
      } else if (b.fase === 'jogando') {
        statusEl.textContent = b.pensando ? 'O Chefão está pensando…' : b.vez === b.corJogador ? (b.xeque ? 'Xeque! Sua vez.' : 'Sua vez de jogar.') : 'Vez do Chefão…';
      } else if (b.resultado) {
        const ganhou = b.resultado.vencedor === b.corJogador;
        const emp = b.resultado.vencedor === null;
        statusEl.textContent = (ganhou ? 'VOCÊ VENCEU O CHEFÃO! ' : emp ? 'Empate! ' : 'O Chefão venceu. ')
          + (MOTIVOS[b.resultado.motivo] || '')
          + (b.resultado.premio ? ` (+${fmt(b.resultado.premio)} coins)` : '');
      }
      const jogando = b.ativo && b.fase === 'jogando';
      painelControles.innerHTML = `
        <div class="xd-bloco-chefao">
          <p class="xd-chefao-desc"><b>Bolão do Chefão:</b> entre com <b>${fmt(ch.entrada)} coins</b> (3 min sem acréscimo). Se derrotar o Chefão, leva <b>${fmt(ch.premio)} coins</b>${b.jaVenceu ? ' (bolão já conquistado)' : ''}! Empate devolve a entrada.${ch && b.bolao === false ? ' <b>O bolão está fechado agora</b>, só treino.' : ''}</p>
          ${!jogando ? `
            <div class="xd-linha-btns">
              <button type="button" class="xd-btn ouro" data-xd-bot-valendo="1" data-xd-cor="w"${b.bolao === false ? ' disabled' : ''}>Desafiar (${fmt(ch.entrada)} coins)</button>
              <button type="button" class="xd-btn" data-xd-bot-valendo="0" data-xd-cor="w">Treino grátis (Brancas)</button>
              <button type="button" class="xd-btn" data-xd-bot-valendo="0" data-xd-cor="b">Treino grátis (Pretas)</button>
            </div>
          ` : `
            <div class="xd-linha-btns">
              <button type="button" class="xd-btn perigo" data-xd-desistir-bot>Desistir</button>
            </div>
          `}
        </div>`;
    } else {
      const m = mesa;
      if (!naCall || !m) {
        statusEl.textContent = 'Entre numa call pra jogar na mesa dos amigos (ou desafie o Chefão!).';
        painelControles.innerHTML = '<button type="button" class="xd-btn ouro" data-xd-modo="bot">Ir pro Desafio do Chefão</button>';
        return;
      }
      if (m.fase === 'espera') {
        const n = (m.assentos.w ? 1 : 0) + (m.assentos.b ? 1 : 0);
        statusEl.textContent = n === 0 ? 'Mesa livre. Escolha aposta, tempo e sente de um lado.'
          : n === 1 ? 'Aguardando o segundo jogador sentar…'
          : 'Os dois confirmam a aposta pra começar.';
      } else if (m.fase === 'jogando') {
        const nomeVez = m.assentos[m.vez]?.nome || (m.vez === 'w' ? 'Brancas' : 'Pretas');
        statusEl.textContent = (m.xeque ? 'Xeque! ' : '') + (m.eu === m.vez ? 'Sua vez de jogar.' : `Vez de ${nomeVez}.`)
          + (m.aposta > 0 ? ` · Pote: ${fmt(m.aposta * 2)} coins` : ' · Amistoso');
      } else if (m.fase === 'fim' && m.resultado) {
        const vencNome = m.resultado.vencedor ? (m.resultado.nomes?.[m.resultado.vencedor] || (m.resultado.vencedor === 'w' ? 'Brancas' : 'Pretas')) : null;
        statusEl.textContent = (vencNome ? `${vencNome} venceu! ` : 'Empate! ')
          + (MOTIVOS[m.resultado.motivo] || '')
          + (m.resultado.premio ? ` (+${fmt(m.resultado.premio)} coins)` : '') + textoPalpites(m.resultado.palpites);
      }
      const queda = textoQueda();
      if (queda) statusEl.textContent = queda;

      let h = '';
      if (m.fase !== 'jogando') {
        // Só quem está sentado (ou a mesa vazia) muda aposta e relógio.
        const trava = !m.eu && (m.assentos.w || m.assentos.b) ? ' disabled' : '';
        h += `<div class="xd-cfg">
          <label><span>Aposta (cada)</span><select data-xd-cfg="aposta"${trava}>${APOSTAS.map(v => `<option value="${v}"${v === m.aposta ? ' selected' : ''}>${v === 0 ? 'Amistoso (0)' : `${fmt(v)} coins`}</option>`).join('')}</select></label>
          <label><span>Relógio</span><select data-xd-cfg="tempoId"${trava}>${TEMPOS.map(t => `<option value="${t.id}"${t.id === m.tempoId ? ' selected' : ''}>${t.nome}</option>`).join('')}</select></label>
        </div>`;
        h += `<div class="xd-linha-btns">
          <button type="button" class="xd-btn${m.eu === 'w' ? ' ativo' : ''}" data-xd-sentar="w" ${m.assentos.w && m.eu !== 'w' ? 'disabled' : ''}>${m.assentos.w ? `Brancas: ${esc(m.assentos.w.nome)}` : 'Sentar Brancas'}</button>
          <button type="button" class="xd-btn${m.eu === 'b' ? ' ativo' : ''}" data-xd-sentar="b" ${m.assentos.b && m.eu !== 'b' ? 'disabled' : ''}>${m.assentos.b ? `Pretas: ${esc(m.assentos.b.nome)}` : 'Sentar Pretas'}</button>
          ${m.eu ? '<button type="button" class="xd-btn" data-xd-levantar>Levantar</button>' : ''}
        </div>`;
        if (m.eu && m.assentos.w && m.assentos.b) {
          const euPronto = m.assentos[m.eu].pronto, rival = m.assentos[X.oposta(m.eu)];
          const valor = m.aposta > 0 ? ` · ${fmt(m.aposta)} coins` : ' · amistoso';
          h += euPronto
            ? `<div class="xd-linha-btns"><button type="button" class="xd-btn" data-xd-pronto="0">Esperando ${esc(rival.nome)}… (cancelar)</button></div>`
            : `${rival.pronto ? `<p class="xd-espectador"><b>${esc(rival.nome)}</b> quer ${m.fase === 'fim' ? 'revanche' : 'jogar'}.</p>` : ''}
              <div class="xd-linha-btns"><button type="button" class="xd-btn ouro" data-xd-pronto="1">${m.fase === 'fim' ? 'Revanche, cores trocadas' : 'Pronto'}${valor}</button></div>`;
        }
      } else if (m.eu) {
        const ofertaRecebida = m.empatePropostoPor && m.empatePropostoPor !== m.eu;
        const ofertaEnviada = m.empatePropostoPor === m.eu;
        h += ofertaRecebida
          ? `<div class="xd-empate-aviso"><span>Adversário propôs empate</span><button type="button" class="xd-btn verde" data-xd-aceitar-empate>Aceitar</button><button type="button" class="xd-btn" data-xd-recusar-empate>Recusar</button></div>`
          : `<div class="xd-linha-btns">
              <button type="button" class="xd-btn" data-xd-propor-empate ${ofertaEnviada ? 'disabled' : ''}>${ofertaEnviada ? 'Empate proposto…' : 'Propor empate'}</button>
              <button type="button" class="xd-btn perigo" data-xd-desistir>Desistir</button>
            </div>`;
      } else {
        h += `<p class="xd-espectador">Você está assistindo${m.palpites?.meu ? ` e apostou ${fmt(m.palpites.meu.valor)} em <b>${esc(m.assentos[m.palpites.meu.cor]?.nome || '')}</b>` : ''}.</p>`;
      }
      painelControles.innerHTML = h + htmlPalpites(m);
    }
  }

  function desenhar() {
    desenharPainel();
    desenharTabuleiro();
    desenharLances();
  }

  // ---- Envio de lance (com popup de promoção quando peão chega na última fileira) ----
  async function enviarLance(de, para, promo = null) {
    selecionada = null;
    promoPendente = null;
    promoEl.hidden = true;
    const acao = modo === 'bot' ? 'mover-bot' : 'mover';
    const r = await pedir({ acao, de, para, ...(promo ? { promo } : {}) });
    if (r.erro) { showToast(r.erro, 'error'); return desenhar(); }
    if (r.carteira) atualizarCarteira(r.carteira);
    aplicarEstado(r);
  }

  function tentarMover(de, para) {
    const st = estadoAtivo();
    if (!st || !podeJogarAgora()) return;
    const j = jogoLocal(st);
    const cands = X.lancesLegais(j, de).filter(l => l.para === para);
    if (!cands.length) return;
    if (cands.length > 1 && cands[0].promo) {
      // Promoção: abre escolha de Dama / Torre / Bispo / Cavalo
      promoPendente = { de, para };
      const cor = j.vez;
      promoEl.innerHTML = `<div class="xd-promo-box"><p>Promover peão para:</p><div class="xd-promo-opcoes">`
        + ['Q', 'R', 'B', 'N'].map(t => `<button type="button" data-xd-promo="${t}"><img src="${pecaUrl(cor + t)}" alt="${t}"></button>`).join('')
        + `</div></div>`;
      promoEl.hidden = false;
      return;
    }
    enviarLance(de, para);
  }

  function tocarSomDoUltimo(antesHistLen, depois) {
    const hist = depois?.historico || [];
    if (hist.length <= antesHistLen) return;
    const ult = hist.at(-1);
    if (depois.fase === 'fim') som('fim');
    else if (ult.xeque) som('xeque');
    else if (ult.captura) som('captura');
    else som('lance');
  }

  function aplicarEstado(d) {
    recebidoEm = performance.now();
    if (promoPendente && (modo === 'bot' ? d.bot : d.mesa)?.fase === 'fim') { promoPendente = null; promoEl.hidden = true; }
    if (d.mesa) {
      const ant = mesa?.historico?.length || 0;
      mesa = d.mesa;
      if (modo === 'amigos') tocarSomDoUltimo(ant, mesa);
    }
    if (d.bot) {
      const ant = bot?.historico?.length || 0;
      bot = d.bot;
      if (modo === 'bot') tocarSomDoUltimo(ant, bot);
    }
    desenhar();
  }

  // ---- Cliques e arrastar no tabuleiro ----
  tabEl.addEventListener('click', ev => {
    const b = ev.target.closest('[data-casa]');
    if (!b || ignorarClique || !podeJogarAgora()) return;
    const idx = Number(b.dataset.casa);
    const st = estadoAtivo(), j = jogoLocal(st);
    if (selecionada != null) {
      if (selecionada === idx) { selecionada = null; return desenharTabuleiro(); }
      const cands = X.lancesLegais(j, selecionada).filter(l => l.para === idx);
      if (cands.length) return tentarMover(selecionada, idx);
    }
    const p = j.tab[idx];
    if (p && p[0] === j.vez) { selecionada = idx; desenharTabuleiro(); }
    else if (selecionada != null) { selecionada = null; desenharTabuleiro(); }
  });

  // Arrastar com o ponteiro (mouse e toque): o arrastar nativo do HTML não funciona dentro de
  // <button> e quebraria quando o tabuleiro é redesenhado no meio.
  const casaEm = (x, y) => {
    const c = document.elementFromPoint(x, y)?.closest('[data-casa]');
    return c && tabEl.contains(c) ? Number(c.dataset.casa) : null;
  };
  function soltarArraste() {
    arraste?.fantasma?.remove();
    tabEl.classList.remove('arrastando');
    arraste = null;
  }
  tabEl.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || !ev.isPrimary || !podeJogarAgora()) return;
    const idx = casaEm(ev.clientX, ev.clientY), st = estadoAtivo();
    if (idx == null || st.tab[idx]?.[0] !== st.vez) return;
    arraste = { de: idx, x: ev.clientX, y: ev.clientY, fantasma: null };
  });
  window.addEventListener('pointermove', ev => {
    if (!arraste) return;
    if (!arraste.fantasma) {
      if (Math.hypot(ev.clientX - arraste.x, ev.clientY - arraste.y) < 6) return; // ainda é clique
      selecionada = arraste.de;
      desenharTabuleiro();
      const img = tabEl.querySelector(`[data-casa="${arraste.de}"] .xd-peca`);
      if (!img) return soltarArraste();
      const r = img.getBoundingClientRect();
      arraste.fantasma = img.cloneNode();
      arraste.fantasma.className = 'xd-fantasma';
      arraste.fantasma.style.width = r.width + 'px';
      document.body.append(arraste.fantasma);
      tabEl.classList.add('arrastando');
    }
    arraste.fantasma.style.transform = `translate(${ev.clientX}px, ${ev.clientY}px) translate(-50%, -50%)`;
  });
  window.addEventListener('pointerup', ev => {
    if (!arraste) return;
    const { de, fantasma } = arraste;
    soltarArraste();
    if (!fantasma) return; // foi só um clique
    // O clique que vem logo depois de soltar não pode mexer na seleção.
    ignorarClique = true;
    setTimeout(() => { ignorarClique = false; });
    const para = casaEm(ev.clientX, ev.clientY);
    if (para != null && para !== de) tentarMover(de, para);
  });
  window.addEventListener('pointercancel', soltarArraste);

  promoEl.addEventListener('click', ev => {
    const b = ev.target.closest('[data-xd-promo]');
    if (!b || !promoPendente) return;
    enviarLance(promoPendente.de, promoPendente.para, b.dataset.xdPromo);
  });

  // ---- Eventos de botões e seletores ----
  painel.addEventListener('click', async ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.xdModo) {
      if (d.xdModo === 'amigos' && !appState.currentChannelId) return showToast('Entre numa call pra jogar na mesa dos amigos.', 'info');
      modo = d.xdModo;
      selecionada = promoPendente = null;
      promoEl.hidden = true;
      invertidoManual = false;
      consultar();
      desenhar();
      return;
    }
    if (d.xdInverter != null) { invertidoManual = !invertidoManual; desenharTabuleiro(); return; }
    if (d.xdSentar) {
      const r = await pedir({ acao: 'sentar', cor: d.xdSentar, aposta: mesa?.aposta });
      if (r.erro) showToast(r.erro, 'error');
      if (r.carteira) atualizarCarteira(r.carteira);
      aplicarEstado(r);
      return;
    }
    if (d.xdLevantar != null) { const r = await pedir({ acao: 'levantar' }); if (r.erro) showToast(r.erro, 'error'); aplicarEstado(r); return; }
    if (d.xdPronto) { const r = await pedir({ acao: 'pronto', aposta: mesa?.aposta, pronto: d.xdPronto === '1' }); if (r.erro) showToast(r.erro, 'error'); if (r.carteira) atualizarCarteira(r.carteira); aplicarEstado(r); return; }
    if (d.xdPalpite) {
      const r = await pedir({ acao: 'palpite', cor: d.xdPalpite, valor: valorPalpite, partida: mesa?.partida });
      if (r.erro) showToast(r.erro, 'error');
      if (r.carteira) atualizarCarteira(r.carteira);
      aplicarEstado(r);
      return;
    }
    if (d.xdDesistir != null) { const r = await pedir({ acao: 'desistir' }); if (r.erro) showToast(r.erro, 'error'); if (r.carteira) atualizarCarteira(r.carteira); aplicarEstado(r); return; }
    if (d.xdProporEmpate != null) { const r = await pedir({ acao: 'propor-empate' }); if (r.erro) showToast(r.erro, 'error'); aplicarEstado(r); return; }
    if (d.xdAceitarEmpate != null) { const r = await pedir({ acao: 'aceitar-empate' }); if (r.erro) showToast(r.erro, 'error'); if (r.carteira) atualizarCarteira(r.carteira); aplicarEstado(r); return; }
    if (d.xdRecusarEmpate != null) { const r = await pedir({ acao: 'recusar-empate' }); if (r.erro) showToast(r.erro, 'error'); aplicarEstado(r); return; }
    if (d.xdBotValendo != null) {
      const r = await pedir({ acao: 'iniciar-bot', valendo: d.xdBotValendo === '1', cor: d.xdCor || 'w' });
      if (r.erro) return showToast(r.erro, 'error');
      if (r.carteira) atualizarCarteira(r.carteira);
      invertidoManual = false;
      selecionada = null;
      aplicarEstado(r);
      return;
    }
    if (d.xdDesistirBot != null) {
      const r = await pedir({ acao: 'desistir-bot' });
      if (r.erro) showToast(r.erro, 'error');
      if (r.carteira) atualizarCarteira(r.carteira);
      aplicarEstado(r);
    }
  });

  painel.addEventListener('change', async ev => {
    const sel = ev.target.closest('select');
    if (!sel) return;
    if (sel.dataset.xdValorPalpite != null) { valorPalpite = Number(sel.value); desenharPainel(); return; }
    if (sel.dataset.xdCfg === 'aposta') {
      const r = await pedir({ acao: 'configurar', aposta: Number(sel.value) });
      if (r.erro) showToast(r.erro, 'error');
      aplicarEstado(r);
    } else if (sel.dataset.xdCfg === 'tempoId') {
      const r = await pedir({ acao: 'configurar', tempoId: sel.value });
      if (r.erro) showToast(r.erro, 'error');
      aplicarEstado(r);
    } else if (sel.dataset.xdEstilo === 'pecas') {
      estiloPecas = sel.value;
      localStorage.setItem('teletela-xadrez-pecas', estiloPecas);
      desenharTabuleiro();
    } else if (sel.dataset.xdEstilo === 'tema') {
      temaTab = sel.value;
      localStorage.setItem('teletela-xadrez-tema', temaTab);
      desenharTabuleiro();
    }
  });

  // Inicializa selects de aparência
  const selPecas = $('[data-xd-estilo="pecas"]');
  const selTema = $('[data-xd-estilo="tema"]');
  if (selPecas) selPecas.value = estiloPecas;
  if (selTema) selTema.value = temaTab;

  async function consultar() {
    if (appState.currentChannelId) {
      const r = await pedir({ acao: 'ver' });
      if (r.carteira) atualizarCarteira(r.carteira);
      if (r.mesa) { recebidoEm = performance.now(); mesa = r.mesa; }
    } else {
      mesa = null;
      modo = 'bot';
    }
    const rb = await pedir({ acao: 'ver-bot' });
    if (rb.carteira) atualizarCarteira(rb.carteira);
    if (rb.bot) { recebidoEm = performance.now(); bot = rb.bot; }
    desenhar();
  }

  socket.on('mesa-xadrez', d => {
    if (d?.canal !== appState.currentChannelId || !d.mesa) return;
    if (d.carteira) atualizarCarteira(d.carteira);
    aplicarEstado({ mesa: d.mesa });
  });
  socket.on('xadrez-bot', d => {
    if (d?.carteira) atualizarCarteira(d.carteira);
    if (d?.bot) aplicarEstado({ bot: d.bot });
  });

  // Atualiza relógios ao vivo 4× por segundo só enquanto o Xadrez está aberto
  setInterval(() => {
    if (painel.hidden || palco.hidden) return;
    atualizarRelogiosDOM();
    const queda = textoQueda();
    if (queda && statusEl.textContent !== queda) statusEl.textContent = queda;
  }, 250);

  window.addEventListener('teletela-aba-jogo', ev => {
    if (ev.detail?.jogo === 'xadrez') {
      titulo.textContent = 'Xadrez';
      if (!appState.currentChannelId) modo = 'bot';
      consultar();
    }
  });
  window.addEventListener('teletela-call-joined', () => { if (!painel.hidden) consultar(); });
  window.addEventListener('teletela-call-left', () => { mesa = null; if (!painel.hidden) { modo = 'bot'; consultar(); } });
}
