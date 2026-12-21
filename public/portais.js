// Portais: interface do 2º caça-níquel inspirado em Fire Portals (grade 7×7 Cluster Pays).
// O servidor sorteia a jogada inteira (server/jogos/portais.js) e devolve os eventos;
// aqui animamos clusters 5+, tumbles, nascimento/salto/fusão de Fire Portal Wilds e Giros Grátis.
import { COLS, LINS, SIMBOLOS, IDS_PAGANTES, SCATTER, WILD, COMPRAS, precoCompra } from './portais-motor.js';

const APOSTAS = [5, 10, 25, 50, 100];
const fmt = n => Math.round(n).toLocaleString('pt-BR');
const fmtDec = n => Number.isInteger(n) ? fmt(n) : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Mapa pronto pra plugar os assets personalizados do dono quando ele enviar
// (ex.: { frasco: 'cassino-local/portais/frasco.png', ... }). Se null, usa o SVG provisório.
export const ASSETS_SIMBOLO = {
  frasco: null,
  ampulheta: null,
  pergaminho: null,
  anel: null,
  calice: null,
  espada: null,
  amuleto: null,
  fenda: null,
  portal: null,
};

// Arte vetorial provisória (cores diretas sem IDs de gradiente duplicados).
const SVG_SIMBOLO = {
  frasco:     '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="19" y="6" width="10" height="5" rx="2" fill="#d9a05b" stroke="#6e4214" stroke-width="1.5"/><path d="M20 11 H28 V17 L37 31 C39 35 36 42 30 42 H18 C12 42 9 35 11 31 L20 17 Z" fill="#1e88e5" stroke="#b6f0ff" stroke-width="2"/><path d="M14 31 H34 C35 35 33 39 29 39 H19 C15 39 13 35 14 31 Z" fill="#63d2ff"/><circle cx="21" cy="34" r="2.2" fill="#e1f5fe"/><circle cx="28" cy="30" r="1.6" fill="#e1f5fe"/></svg>',
  ampulheta:  '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="11" y="6" width="26" height="5" rx="2" fill="#f7c85c" stroke="#7d4a10" stroke-width="1.5"/><rect x="11" y="37" width="26" height="5" rx="2" fill="#f7c85c" stroke="#7d4a10" stroke-width="1.5"/><path d="M15 11 H33 L26 24 L33 37 H15 L22 24 Z" fill="#2ce8f5" fill-opacity=".35" stroke="#aef8ff" stroke-width="2" stroke-linejoin="round"/><path d="M18 14 H30 L24 22 Z" fill="#fee761"/><path d="M19 35 H29 L24 28 Z" fill="#feae34"/></svg>',
  pergaminho: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="10" y="9" width="28" height="30" rx="5" fill="#f2dcb3" stroke="#8a5a2b" stroke-width="2"/><rect x="7" y="8" width="34" height="6" rx="3" fill="#d9a760" stroke="#6e4214" stroke-width="1.6"/><rect x="7" y="34" width="34" height="6" rx="3" fill="#d9a760" stroke="#6e4214" stroke-width="1.6"/><path d="M16 19 H32 M16 24 H29 M16 29 H25" stroke="#7c471e" stroke-width="2.2" stroke-linecap="round"/></svg>',
  anel:       '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="27" r="13" fill="none" stroke="#feae34" stroke-width="5"/><circle cx="24" cy="27" r="13" fill="none" stroke="#fff3a8" stroke-width="1.6"/><polygon points="24,6 32,14 24,22 16,14" fill="#22b563" stroke="#b5ffcb" stroke-width="1.8"/><polygon points="24,9 29,14 24,18 19,14" fill="#7cff9d"/></svg>',
  calice:     '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 8 H36 V18 C36 25 31 29 24 29 C17 29 12 25 12 18 Z" fill="#e59724" stroke="#fff0b0" stroke-width="1.8"/><path d="M15 10 H33 V17 C33 22 29 25 24 25 C19 25 15 22 15 17 Z" fill="#ffd15c" opacity=".55"/><rect x="21" y="28" width="6" height="9" fill="#d9851e"/><rect x="14" y="36" width="20" height="5" rx="2" fill="#e59724" stroke="#fff0b0" stroke-width="1.5"/><circle cx="24" cy="18" r="4.5" fill="#e43b44" stroke="#ffd2d6" stroke-width="1.2"/></svg>',
  espada:     '<svg viewBox="0 0 48 48" aria-hidden="true"><polygon points="38,7 41,10 21,30 17,26" fill="#e6f2ff" stroke="#5a6988" stroke-width="1.6"/><polygon points="38,7 40,9 21,28 19,26" fill="#ffffff"/><path d="M12 22 L26 36" stroke="#feae34" stroke-width="4.5" stroke-linecap="round"/><path d="M16 32 L9 39" stroke="#a22633" stroke-width="5" stroke-linecap="round"/><circle cx="8" cy="40" r="3" fill="#fee761" stroke="#7d4a10" stroke-width="1.4"/></svg>',
  amuleto:    '<svg viewBox="0 0 48 48" aria-hidden="true"><polygon points="24,4 39,14 39,34 24,44 9,34 9,14" fill="#9e3be8" stroke="#fee761" stroke-width="2.4"/><polygon points="24,10 34,17 34,31 24,38 14,31 14,17" fill="#d98aff"/><polygon points="24,14 27.5,21 35,22 29.5,27 31,34 24,30.5 17,34 18.5,27 13,22 20.5,21" fill="#fee761"/></svg>',
  fenda:      '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" fill="#4b147a" stroke="#fee761" stroke-width="2.4"/><circle cx="24" cy="24" r="13" fill="#e43b44"/><circle cx="24" cy="24" r="8" fill="#feae34"/><circle cx="24" cy="24" r="4" fill="#ffffff"/></svg>',
  portal:     '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" fill="#2a0a18" stroke="#feae34" stroke-width="2.6"/><circle cx="24" cy="24" r="15" fill="none" stroke="#ff5e1a" stroke-width="3.5" stroke-dasharray="9 4"/><circle cx="24" cy="24" r="10" fill="#e43b44" opacity=".65"/><circle cx="24" cy="24" r="6" fill="#fee761"/></svg>',
};

function htmlArte(sym) {
  const arq = ASSETS_SIMBOLO[sym];
  if (arq) return `<img class="portais-img" src="${arq}" alt="" draggable="false">`;
  return SVG_SIMBOLO[sym] || '';
}

// Grade inicial decorativa 7×7 (antes do primeiro giro)
const GRADE_DEMO = Array.from({ length: COLS }, (_, c) =>
  Array.from({ length: LINS }, (_, l) => IDS_PAGANTES[(c * 2 + l * 3) % IDS_PAGANTES.length])
);

export function configurarPortais({ socket, appState, showToast }) {
  const painel = document.querySelector('#jogo-portais');
  if (!painel) return;

  const $ = s => painel.querySelector(s);
  const palco = document.querySelector('#mesa-21');
  const titulo = document.querySelector('#titulo-21');
  const carteiraEl = document.querySelector('#carteira-21');
  const statusCartao = document.querySelector('.salao-cartao[data-jogo="portais"] .salao-status');
  const gradeEl = $('.portais-grade');
  const ganhoEl = $('.portais-ganho');
  const multEl = $('.portais-mult-atual');
  const girosEl = $('.portais-giros');
  const avisoEl = $('.portais-aviso');
  const vitoriaEl = $('.portais-vitoria');
  const contaEl = $('.portais-aviso-conta');
  const girarBtn = $('.portais-girar');
  const anteBtn = $('.portais-ante');
  const comprarBtn = $('.portais-comprar');
  const comprasMenu = $('.portais-compras-menu');
  const autoBtn = $('.portais-auto-botao');
  const autoMenu = $('.portais-auto-menu');
  const turboBtn = $('.portais-turbo');
  const somBtn = $('.portais-som-botao');
  const somMenu = $('.portais-som-menu');
  const somRange = $('.portais-som-vol');
  const histEl = $('.portais-historico');

  let aposta = APOSTAS[0];
  let ante = false;
  let rodando = false;
  let turbo = false;
  let autoRestantes = 0;
  let pularVitoria = null;
  let saldo = null;
  const historico = [];

  // ---- Áudio WebAudio temático ----
  let audioCtx = null;
  let volume = Number(localStorage.getItem('teletela-portais-vol') ?? 0.5);
  let mudo = localStorage.getItem('teletela-portais-mudo') === '1';
  if (somRange) somRange.value = String(Math.round(volume * 100));

  function atualizarIconeSom() {
    if (somBtn) somBtn.classList.toggle('mudo', mudo || volume <= 0);
  }
  atualizarIconeSom();

  function ctxAudio() {
    if (mudo || volume <= 0) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function nota(freq, { dura = 0.14, onda = 'sine', ganho = 0.08, atraso = 0, fimFreq = null } = {}) {
    const ac = ctxAudio();
    if (!ac) return;
    const t0 = ac.currentTime + atraso;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = onda;
    osc.frequency.setValueAtTime(freq, t0);
    if (fimFreq) osc.frequency.exponentialRampToValueAtTime(fimFreq, t0 + dura);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, ganho * volume), t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dura);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dura + 0.02);
  }

  const som = {
    girar: () => nota(210, { dura: 0.12, onda: 'triangle', ganho: 0.06, fimFreq: 320 }),
    cluster: passo => {
      const base = 340 * Math.pow(1.11, Math.min(passo - 1, 9));
      nota(base, { dura: 0.14, onda: 'triangle', ganho: 0.07 });
      nota(base * 1.25, { dura: 0.18, onda: 'sine', ganho: 0.06, atraso: 0.045 });
    },
    portal: () => {
      nota(290, { dura: 0.24, onda: 'sawtooth', ganho: 0.045, fimFreq: 680 });
      nota(580, { dura: 0.2, onda: 'triangle', ganho: 0.06, atraso: 0.05, fimFreq: 880 });
    },
    fusao: () => {
      [440, 660, 880, 1320].forEach((f, i) => nota(f, { dura: 0.22, onda: 'triangle', ganho: 0.08, atraso: i * 0.05 }));
    },
    bonus: () => [523, 659, 784, 1046].forEach((f, i) => nota(f, { dura: 0.22, onda: 'triangle', ganho: 0.08, atraso: i * 0.08 })),
    vitoria: () => [523, 659, 784, 988, 1318].forEach((f, i) => nota(f, { dura: 0.26, onda: 'triangle', ganho: 0.08, atraso: i * 0.07 })),
  };

  // ---- Construção da grade 7×7 ----
  const celulas = Array.from({ length: COLS }, () => Array(LINS).fill(null));
  function montarGradeDOM() {
    gradeEl.innerHTML = '';
    for (let l = 0; l < LINS; l++) {
      for (let c = 0; c < COLS; c++) {
        const el = document.createElement('div');
        el.className = 'portais-cel';
        el.dataset.c = String(c);
        el.dataset.l = String(l);
        el.innerHTML = '<span class="portais-sym"></span><span class="portais-wild-mult" hidden></span>';
        gradeEl.append(el);
        celulas[c][l] = el;
      }
    }
  }
  montarGradeDOM();

  function desenharGrade(g, wilds = [], { cair = false, novasCasas = null, destaqueWilds = null } = {}) {
    const mapaW = new Map(wilds.map(w => [`${w.c},${w.l}`, w]));
    const mapaNovas = novasCasas ? new Map(novasCasas.map(n => [n.c, n.qtd])) : null;
    for (let c = 0; c < COLS; c++) {
      const qtdNova = mapaNovas ? (mapaNovas.get(c) || 0) : 0;
      for (let l = 0; l < LINS; l++) {
        const el = celulas[c][l];
        const sym = g[c][l];
        const w = mapaW.get(`${c},${l}`);
        const symEl = el.querySelector('.portais-sym');
        const multBadge = el.querySelector('.portais-wild-mult');

        if (symEl.dataset.sym !== sym) {
          symEl.dataset.sym = sym;
          symEl.innerHTML = htmlArte(sym);
        }
        el.classList.remove('explodindo', 'caindo', 'fenda-ativa', 'portal-nasce', 'portal-fusao');
        const ehWild = sym === WILD && Boolean(w);
        el.classList.toggle('eh-portal', ehWild);
        el.classList.toggle('eh-scatter', sym === SCATTER);

        if (ehWild) {
          multBadge.hidden = false;
          multBadge.textContent = `×${w.mult}`;
          el.dataset.nivel = w.mult >= 20 ? 'max' : w.mult >= 6 ? 'alto' : w.mult >= 2 ? 'medio' : 'base';
        } else {
          multBadge.hidden = true;
          delete el.dataset.nivel;
        }

        if (destaqueWilds?.has(`${c},${l}`)) {
          const tipo = destaqueWilds.get(`${c},${l}`);
          el.classList.add(tipo === 'fusao' ? 'portal-fusao' : 'portal-nasce');
        } else if (!ehWild && (cair || (mapaNovas && l < qtdNova))) {
          el.style.setProperty('--atraso', `${(c * 18 + l * 14)}ms`);
          void el.offsetWidth;
          el.classList.add('caindo');
        }
      }
    }
  }
  desenharGrade(GRADE_DEMO, []);

  // ---- Tabela de pagamentos e compras ----
  function montarInfo() {
    const lista = $('.portais-tabela');
    if (lista) {
      lista.innerHTML = IDS_PAGANTES.slice().reverse().map(id => {
        const s = SIMBOLOS[id];
        return `<li><span class="portais-mini-ic">${htmlArte(id)}</span><b>${s.nome}</b><small>5 iguais: ${s.paga5}× · 15+: ${s.paga15}×</small></li>`;
      }).join('')
        + `<li><span class="portais-mini-ic">${htmlArte(WILD)}</span><b>Portal Wild</b><small>Nasce em ×1, sobe +1× e salta; 2+ no mesmo cluster se fundem multiplicando!</small></li>`
        + `<li><span class="portais-mini-ic">${htmlArte(SCATTER)}</span><b>Fenda (Scatter)</b><small>3 a 7+ abrem 10 a 18 Giros Grátis com Portais persistentes</small></li>`;
    }
    atualizarComprasMenu();
  }

  function atualizarComprasMenu() {
    if (!comprasMenu) return;
    comprasMenu.innerHTML = Object.entries(COMPRAS).map(([id, c]) => {
      const preco = precoCompra(id, aposta);
      const pode = saldo == null || saldo >= preco;
      return `<button type="button" class="portais-compra-item" data-comprar="${id}" ${pode && !rodando ? '' : 'disabled'}>`
        + `<strong>${c.nome}<span>${fmt(preco)} coins</span></strong><small>${c.desc}</small></button>`;
    }).join('');
  }

  function atualizarCarteira(c) {
    if (!c) return;
    saldo = c.saldo;
    if (carteiraEl) {
      const val = carteiraEl.lastElementChild;
      if (val) val.textContent = fmt(c.saldo);
    }
    atualizarComprasMenu();
  }

  const comConta = () => Boolean(appState.myUser?.accountId);
  function atualizarStatusSalao() {
    if (!statusCartao) return;
    statusCartao.textContent = comConta() ? 'Solo · 7×7 clusters e fusão de portais' : 'Entre na sua conta pra jogar';
  }

  function custoGiroAtual() {
    return ante ? precoCompra('ante', aposta) : aposta;
  }

  function atualizarBotoes() {
    const logado = comConta();
    if (contaEl) contaEl.textContent = logado ? '' : 'Entre na sua conta pra girar os Portais.';
    if (girarBtn) {
      girarBtn.disabled = !logado || rodando;
      const lbl = ante ? `Girar (${fmt(custoGiroAtual())})` : 'Girar';
      girarBtn.textContent = rodando ? 'Girando…' : autoRestantes > 0 ? `Auto (${autoRestantes === Infinity ? '∞' : autoRestantes})` : lbl;
    }
    if (anteBtn) {
      anteBtn.disabled = !logado || rodando;
      anteBtn.setAttribute('aria-pressed', String(ante));
      anteBtn.title = `Aposta Ante (+25% = ${fmt(precoCompra('ante', aposta))} coins): dobra a chance de Giros Grátis`;
    }
    if (comprarBtn) {
      comprarBtn.disabled = !logado || rodando;
      comprarBtn.textContent = `Bônus (${fmt(precoCompra('bonus', aposta))})`;
    }
    for (const b of painel.querySelectorAll('[data-aposta]')) {
      b.disabled = rodando;
      b.setAttribute('aria-pressed', String(Number(b.dataset.aposta) === aposta));
    }
    if (autoBtn) {
      autoBtn.classList.toggle('ativo', autoRestantes > 0);
      autoBtn.textContent = autoRestantes > 0 ? 'Parar' : 'Auto';
    }
    atualizarComprasMenu();
  }

  const espera = ms => new Promise(r => setTimeout(r, turbo ? Math.max(40, Math.round(ms * 0.42)) : ms));

  function mostrarAviso(tituloTxt, subTxt, ms = 1400) {
    avisoEl.hidden = false;
    avisoEl.querySelector('strong').textContent = tituloTxt;
    avisoEl.querySelector('span').textContent = subTxt;
    return espera(ms).then(() => { avisoEl.hidden = true; });
  }

  function mostrarVitoria(total, fator) {
    return new Promise(resolve => {
      const faixa = fator >= 100 ? 'PORTAL SUPREMO!' : fator >= 40 ? 'MEGA VITÓRIA!' : fator >= 15 ? 'GRANDE VITÓRIA!' : 'VITÓRIA!';
      vitoriaEl.hidden = false;
      vitoriaEl.querySelector('.portais-faixa').textContent = faixa;
      vitoriaEl.querySelector('.portais-contador').textContent = `+${fmt(total)} coins (${fator.toLocaleString('pt-BR')}×)`;
      som.vitoria();
      const terminar = () => {
        if (!pularVitoria) return;
        pularVitoria = null;
        clearTimeout(t);
        vitoriaEl.hidden = true;
        resolve();
      };
      pularVitoria = terminar;
      const t = setTimeout(terminar, turbo ? 1200 : 2800);
    });
  }
  vitoriaEl.addEventListener('click', () => pularVitoria?.());

  function registrarHistorico(modo, custo, premio, fator) {
    const rotulo = modo === 'girar' ? `${fmt(custo)}` : modo === 'ante' ? `Ante ${fmt(custo)}` : `Bônus (${fmt(custo)})`;
    historico.unshift({ rotulo, premio, fator });
    if (historico.length > 10) historico.pop();
    if (histEl) {
      histEl.innerHTML = historico.map(h =>
        `<span class="portais-hist-item${h.premio > 0 ? ' ganhou' : ''}">${h.rotulo} → <b>${fmt(h.premio)}</b>${h.fator >= 10 ? ` (${h.fator}×)` : ''}</span>`
      ).join('');
    }
  }

  // ---- Reprodução animada dos eventos de um giro ----
  async function animarGiro(eventos, ganhoAcumuladoRef) {
    let ultDestaque = null;
    for (const ev of eventos) {
      if (ev.tipo === 'inicio') {
        desenharGrade(ev.grade, ev.wilds, { cair: true });
        await espera(320);
      } else if (ev.tipo === 'cluster') {
        som.cluster(ev.passo);
        for (const cl of ev.clusters) {
          for (const [c, l] of cl.casas) celulas[c][l].classList.add('explodindo');
        }
        ultDestaque = new Map();
        if (ev.nascidos?.length) {
          som.portal();
          for (const n of ev.nascidos) ultDestaque.set(`${n.c},${n.l}`, 'nasce');
        }
        if (ev.fundidos?.length) {
          som.fusao();
          const maior = Math.max(...ev.fundidos.map(f => f.destino.mult));
          multEl.hidden = false;
          multEl.textContent = `FUSÃO ×${maior}!`;
          multEl.classList.remove('pulsa'); void multEl.offsetWidth; multEl.classList.add('pulsa');
          for (const f of ev.fundidos) ultDestaque.set(`${f.destino.c},${f.destino.l}`, 'fusao');
        } else if (ev.wilds?.length) {
          const maior = Math.max(...ev.wilds.map(w => w.mult));
          if (maior > 1) {
            multEl.hidden = false;
            multEl.textContent = `Maior Portal ×${maior}`;
          }
        }
        ganhoEl.textContent = fmtDec(ganhoAcumuladoRef.v + ev.totalParcial);
        await espera(390);
      } else if (ev.tipo === 'queda') {
        desenharGrade(ev.grade, ev.wilds, { novasCasas: ev.novasCasas, destaqueWilds: ultDestaque });
        ultDestaque = null;
        await espera(310);
      } else if (ev.tipo === 'fim') {
        ganhoAcumuladoRef.v = +(ganhoAcumuladoRef.v + ev.total).toFixed(2);
        ganhoEl.textContent = fmtDec(ganhoAcumuladoRef.v);
        if (ev.scatters?.length >= 3) {
          for (const [sc, sl] of ev.scatters) celulas[sc][sl].classList.add('fenda-ativa');
          if (ev.girosGanhos > 0) {
            som.bonus();
            await espera(520);
          }
        }
      }
    }
  }

  async function jogar(modoPedido = null) {
    if (rodando) return;
    if (!comConta()) return showToast('Entre na sua conta pra jogar Portais.', 'error');
    const modo = modoPedido || (ante ? 'ante' : 'girar');
    comprasMenu.hidden = true;
    comprarBtn.setAttribute('aria-expanded', 'false');
    autoMenu.hidden = true;
    autoBtn.setAttribute('aria-expanded', 'false');

    const custo = modo === 'girar' ? aposta : precoCompra(modo, aposta);
    rodando = true;
    multEl.hidden = true;
    girosEl.hidden = true;
    ganhoEl.textContent = '0';
    atualizarBotoes();
    som.girar();

    const pedido = modo === 'girar' ? { acao: 'girar', aposta } : { acao: 'comprar', modo, aposta };
    const r = await new Promise(resolve => {
      socket.timeout(10000).emit('portais', pedido, (err, resp) => resolve(err ? { erro: 'Servidor não respondeu.' } : resp));
    });

    if (!r || r.erro) {
      rodando = false;
      autoRestantes = 0;
      if (r?.carteira) atualizarCarteira(r.carteira);
      atualizarBotoes();
      showToast(r?.erro || 'Não foi possível girar.', 'error');
      return;
    }

    const acum = { v: 0 };
    try {
      await animarGiro(r.jogada.base.eventos, acum);
      if (r.jogada.bonus?.length) {
        const totalGiros = r.jogada.bonus.length;
        await mostrarAviso('PORTAIS PERSISTENTES!', `${totalGiros} Giros Grátis · Portais ficam na grade e se fundem!`, 1600);
        girosEl.hidden = false;
        for (let i = 0; i < totalGiros; i++) {
          girosEl.textContent = `Giro grátis ${i + 1} / ${totalGiros}`;
          await animarGiro(r.jogada.bonus[i].eventos, acum);
          await espera(240);
        }
        girosEl.hidden = true;
      }
      ganhoEl.textContent = fmt(r.premio);
      atualizarCarteira(r.carteira);
      registrarHistorico(modo, custo, r.premio, r.jogada.fator);
      if (r.jogada.fator >= 10) await mostrarVitoria(r.premio, r.jogada.fator);
    } finally {
      rodando = false;
      atualizarBotoes();
    }

    if (autoRestantes > 0 && (modo === 'girar' || modo === 'ante') && !painel.hidden && !palco.hidden) {
      if (autoRestantes !== Infinity) autoRestantes--;
      if (autoRestantes > 0 && (saldo == null || saldo >= custoGiroAtual())) {
        atualizarBotoes();
        setTimeout(() => { if (!rodando && autoRestantes > 0 && !painel.hidden) jogar(); }, turbo ? 150 : 380);
      } else {
        autoRestantes = 0;
        atualizarBotoes();
      }
    }
  }

  // ---- Eventos de UI ----
  girarBtn?.addEventListener('click', () => {
    if (autoRestantes > 0) { autoRestantes = 0; atualizarBotoes(); return; }
    jogar();
  });
  anteBtn?.addEventListener('click', () => {
    if (rodando) return;
    ante = !ante;
    atualizarBotoes();
  });
  for (const b of painel.querySelectorAll('[data-aposta]')) {
    b.addEventListener('click', () => {
      if (rodando) return;
      aposta = Number(b.dataset.aposta);
      atualizarBotoes();
    });
  }
  comprarBtn?.addEventListener('click', () => {
    const abrir = comprasMenu.hidden;
    comprasMenu.hidden = !abrir;
    comprarBtn.setAttribute('aria-expanded', String(abrir));
    autoMenu.hidden = true; somMenu.hidden = true;
  });
  comprasMenu?.addEventListener('click', ev => {
    const b = ev.target.closest('[data-comprar]');
    if (!b || b.disabled) return;
    jogar(b.dataset.comprar);
  });
  autoBtn?.addEventListener('click', () => {
    if (autoRestantes > 0) { autoRestantes = 0; atualizarBotoes(); return; }
    const abrir = autoMenu.hidden;
    autoMenu.hidden = !abrir;
    autoBtn.setAttribute('aria-expanded', String(abrir));
    comprasMenu.hidden = true; somMenu.hidden = true;
  });
  autoMenu?.addEventListener('click', ev => {
    const b = ev.target.closest('[data-auto]');
    if (!b) return;
    autoRestantes = b.dataset.auto === 'inf' ? Infinity : Number(b.dataset.auto);
    autoMenu.hidden = true;
    autoBtn.setAttribute('aria-expanded', 'false');
    jogar();
  });
  turboBtn?.addEventListener('click', () => {
    turbo = !turbo;
    turboBtn.setAttribute('aria-pressed', String(turbo));
  });
  somBtn?.addEventListener('click', () => {
    const abrir = somMenu.hidden;
    somMenu.hidden = !abrir;
    somBtn.setAttribute('aria-expanded', String(abrir));
    comprasMenu.hidden = true; autoMenu.hidden = true;
  });
  somRange?.addEventListener('input', () => {
    volume = Number(somRange.value) / 100;
    mudo = volume <= 0;
    localStorage.setItem('teletela-portais-vol', String(volume));
    localStorage.setItem('teletela-portais-mudo', mudo ? '1' : '0');
    atualizarIconeSom();
  });

  window.addEventListener('keydown', ev => {
    if (ev.code !== 'Space' || ev.repeat) return;
    if (painel.hidden || palco.hidden) return;
    if (ev.target.closest('input, textarea, select, button')) return;
    ev.preventDefault();
    if (pularVitoria) pularVitoria();
    else if (!rodando) jogar();
  });

  function aoAbrir() {
    titulo.textContent = 'Portais';
    atualizarStatusSalao();
    atualizarBotoes();
    if (comConta()) {
      socket.timeout(6000).emit('portais', { acao: 'ver' }, (err, r) => {
        if (!err && r?.carteira) atualizarCarteira(r.carteira);
      });
    }
  }

  window.addEventListener('teletela-aba-jogo', ev => {
    atualizarStatusSalao();
    if (ev.detail?.jogo === 'portais') aoAbrir();
    else { autoRestantes = 0; comprasMenu.hidden = true; autoMenu.hidden = true; somMenu.hidden = true; }
  });
  new MutationObserver(() => {
    if (!palco.hidden) { atualizarStatusSalao(); atualizarBotoes(); }
  }).observe(palco, { attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('teletela-account-changed', () => { atualizarStatusSalao(); atualizarBotoes(); });

  montarInfo();
  atualizarStatusSalao();
  atualizarBotoes();
}
