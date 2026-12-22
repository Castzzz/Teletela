// Portais: interface do 2º caça-níquel inspirado em Fire Portals (grade 7×7 Cluster Pays).
// O servidor sorteia a jogada inteira (server/jogos/portais.js) e devolve os eventos;
// aqui animamos queda por coluna, clusters 5+ com popup no centro, explosão, nascimento/salto
// físico/fusão de Fire Portal Wilds com raios convergentes, gravidade real (tumble) e Giros Grátis.
import { COLS, LINS, SIMBOLOS, IDS_PAGANTES, SCATTER, WILD, COMPRAS, precoCompra } from './portais-motor.js';

const APOSTAS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];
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
  const fxEl = $('.portais-fx');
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
  const apostaMenos = $('[data-aposta-delta="-1"]');
  const apostaMais = $('[data-aposta-delta="1"]');
  const apostaValBtn = $('.portais-aposta-val');
  const apostaMenu = $('.portais-aposta-menu');
  const autoBtn = $('.portais-auto-botao');
  const autoMenu = $('.portais-auto-menu');
  const turboBtn = $('.portais-turbo');
  const somBtn = $('.portais-som-botao');
  const somMenu = $('.portais-som-menu');
  const somRange = $('.portais-som-vol');
  const histEl = $('.portais-historico');

  let iAposta = 0;
  const aposta = () => APOSTAS[iAposta];
  let ante = false;
  let rodando = false;
  let turbo = false;
  let autoRestantes = 0;
  let pularVitoria = null;
  let saldo = null;
  let ganhoMostrado = 0;
  let rafGanho = 0;
  const historico = [];

  // ---- Áudio WebAudio com pacing de Fire Portals ----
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
    girar: () => {
      for (let c = 0; c < COLS; c++) {
        nota(135 + c * 14, { dura: 0.06, onda: 'triangle', ganho: 0.04, atraso: c * (turbo ? 0.018 : 0.042), fimFreq: 95 });
      }
    },
    hit: passo => {
      const base = 330 * Math.pow(1.09, Math.min(passo - 1, 10));
      nota(base, { dura: 0.13, onda: 'triangle', ganho: 0.07 });
      nota(base * 1.25, { dura: 0.16, onda: 'sine', ganho: 0.06, atraso: 0.045 });
    },
    explode: () => nota(190, { dura: 0.11, onda: 'sawtooth', ganho: 0.035, fimFreq: 85 }),
    tumble: () => nota(160, { dura: 0.07, onda: 'triangle', ganho: 0.045, fimFreq: 110 }),
    portal: () => {
      nota(310, { dura: 0.25, onda: 'sawtooth', ganho: 0.042, fimFreq: 740 });
      nota(620, { dura: 0.22, onda: 'triangle', ganho: 0.06, atraso: 0.05, fimFreq: 960 });
    },
    fusao: () => {
      [392, 523, 659, 784, 1175].forEach((f, i) => nota(f, { dura: 0.24, onda: 'triangle', ganho: 0.085, atraso: i * 0.045 }));
    },
    bonus: () => [523, 659, 784, 1046, 1318].forEach((f, i) => nota(f, { dura: 0.24, onda: 'triangle', ganho: 0.08, atraso: i * 0.075 })),
    vitoria: () => [523, 659, 784, 988, 1318, 1568].forEach((f, i) => nota(f, { dura: 0.28, onda: 'triangle', ganho: 0.08, atraso: i * 0.065 })),
  };

  // ---- Contador suave do placar de ganho ----
  function animarGanhoAte(alvo, duraMs = 340) {
    cancelAnimationFrame(rafGanho);
    const ini = ganhoMostrado;
    if (Math.abs(alvo - ini) < 0.01) {
      ganhoMostrado = alvo;
      ganhoEl.textContent = fmtDec(alvo);
      return;
    }
    const t0 = performance.now();
    const d = turbo ? Math.max(90, duraMs * 0.45) : duraMs;
    const passo = t => {
      const k = Math.min(1, (t - t0) / d);
      const ease = 1 - (1 - k) ** 3;
      ganhoMostrado = ini + (alvo - ini) * ease;
      ganhoEl.textContent = fmtDec(k >= 1 ? alvo : ganhoMostrado);
      if (k < 1) rafGanho = requestAnimationFrame(passo);
      else ganhoMostrado = alvo;
    };
    rafGanho = requestAnimationFrame(passo);
  }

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

  // ---- Camada FX sobre a grade (popups de cluster, ondas de portal e feixes de fusão) ----
  const centroCelPct = (c, l) => [((c + 0.5) / COLS) * 100, ((l + 0.5) / LINS) * 100];

  function soltarPopupCluster(cl) {
    if (!fxEl || !cl.casas.length) return;
    let sx = 0, sy = 0;
    for (const [c, l] of cl.casas) { sx += c; sy += l; }
    const [x, y] = centroCelPct(sx / cl.casas.length, sy / cl.casas.length);
    const pop = document.createElement('span');
    pop.className = 'portais-pop-valor' + (cl.mult > 1 ? ' com-mult' : '');
    pop.style.left = `${x}%`;
    pop.style.top = `${y}%`;
    pop.innerHTML = `+${fmtDec(cl.valor)}${cl.mult > 1 ? ` <i>×${cl.mult}</i>` : ''}`;
    fxEl.append(pop);
    setTimeout(() => pop.remove(), turbo ? 520 : 1050);
  }

  function soltarOndaPortal(c, l, tipo = 'nasce', texto = '') {
    if (!fxEl) return;
    const [x, y] = centroCelPct(c, l);
    const onda = document.createElement('span');
    onda.className = `portais-onda ${tipo}`;
    onda.style.left = `${x}%`;
    onda.style.top = `${y}%`;
    fxEl.append(onda);
    setTimeout(() => onda.remove(), turbo ? 360 : 680);
    if (texto) {
      const tag = document.createElement('span');
      tag.className = 'portais-pop-fusao';
      tag.style.left = `${x}%`;
      tag.style.top = `${y}%`;
      tag.textContent = texto;
      fxEl.append(tag);
      setTimeout(() => tag.remove(), turbo ? 580 : 1150);
    }
  }

  function soltarFeixesFusao(f) {
    if (!fxEl) return;
    const [tx, ty] = centroCelPct(f.destino.c, f.destino.l);
    for (const o of f.origens) {
      const [ox, oy] = centroCelPct(o.c, o.l);
      const orbe = document.createElement('span');
      orbe.className = 'portais-feixe';
      orbe.style.setProperty('--ox', `${ox}%`);
      orbe.style.setProperty('--oy', `${oy}%`);
      orbe.style.setProperty('--tx', `${tx}%`);
      orbe.style.setProperty('--ty', `${ty}%`);
      orbe.textContent = `×${o.mult}`;
      fxEl.append(orbe);
      setTimeout(() => orbe.remove(), turbo ? 260 : 480);
    }
  }

  function desenharGrade(g, wilds = [], {
    quedaInicial = false,
    quedas = null,
    nascidos = null,
    movidos = null,
    fundidos = null,
  } = {}) {
    const mapaW = new Map(wilds.map(w => [`${w.c},${w.l}`, w]));
    const setNasc = new Set((nascidos || []).map(n => `${n.c},${n.l}`));
    const mapMov = new Map((movidos || []).map(m => [`${m.para[0]},${m.para[1]}`, m]));
    const setFus = new Set((fundidos || []).map(f => `${f.destino.c},${f.destino.l}`));

    for (let c = 0; c < COLS; c++) {
      for (let l = 0; l < LINS; l++) {
        const el = celulas[c][l];
        const sym = g[c][l];
        const chave = `${c},${l}`;
        const w = mapaW.get(chave);
        const symEl = el.querySelector('.portais-sym');
        const multBadge = el.querySelector('.portais-wild-mult');

        if (symEl.dataset.sym !== sym) {
          symEl.dataset.sym = sym;
          symEl.innerHTML = htmlArte(sym);
        }
        el.classList.remove('cluster-hit', 'explodindo', 'caindo', 'tumble', 'fenda-ativa', 'portal-nasce', 'portal-salto', 'portal-fusao');
        el.style.removeProperty('--dx');
        el.style.removeProperty('--dy');
        el.style.removeProperty('--queda');
        el.style.removeProperty('--atraso');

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

        if (setFus.has(chave)) {
          void el.offsetWidth;
          el.classList.add('portal-fusao');
        } else if (mapMov.has(chave)) {
          const m = mapMov.get(chave);
          el.style.setProperty('--dx', `${(m.de[0] - m.para[0]) * 108}%`);
          el.style.setProperty('--dy', `${(m.de[1] - m.para[1]) * 108}%`);
          void el.offsetWidth;
          el.classList.add('portal-salto');
        } else if (setNasc.has(chave)) {
          void el.offsetWidth;
          el.classList.add('portal-nasce');
        } else if (quedaInicial && !ehWild) {
          // Stagger por coluna (esquerda → direita, de baixo pra cima) estilo Pragmatic Play
          const atraso = c * (turbo ? 16 : 44) + (LINS - 1 - l) * (turbo ? 7 : 18);
          el.style.setProperty('--atraso', `${atraso}ms`);
          void el.offsetWidth;
          el.classList.add('caindo');
        } else if (quedas && quedas[c][l] > 0 && !ehWild) {
          const dist = quedas[c][l];
          el.style.setProperty('--queda', String(dist));
          el.style.setProperty('--atraso', `${c * (turbo ? 8 : 18)}ms`);
          void el.offsetWidth;
          el.classList.add('tumble');
        }
      }
    }
  }
  desenharGrade(GRADE_DEMO, []);

  // ---- Tabela de pagamentos, apostas e compras ----
  function montarInfo() {
    const lista = $('.portais-tabela');
    if (lista) {
      lista.innerHTML = IDS_PAGANTES.slice().reverse().map(id => {
        const s = SIMBOLOS[id];
        return `<li><span class="portais-mini-ic">${htmlArte(id)}</span><b>${s.nome}</b><small>5 iguais: ${fmtDec(s.paga5)}× · 15+: ${s.paga15.toLocaleString('pt-BR')}×</small></li>`;
      }).join('')
        + `<li><span class="portais-mini-ic">${htmlArte(WILD)}</span><b>Portal Wild</b><small>Nasce em ×1, soma +1× por naipe conectado (+2×/+3× em vários) e 2+ no mesmo cluster se multiplicam (4× e 5× → 20×), até 500× cada!</small></li>`
        + `<li><span class="portais-mini-ic">${htmlArte(SCATTER)}</span><b>Fenda (Scatter)</b><small>3 = 10 Giros Grátis (4=12, 5=14, 6=16, 7+=18) começando sem Portal; os que nascem ficam até o fim</small></li>`;
    }
    if (apostaMenu) {
      apostaMenu.innerHTML = APOSTAS.map((v, i) =>
        `<button type="button" data-aposta-idx="${i}">${fmt(v)}</button>`
      ).join('');
    }
    atualizarComprasMenu();
  }

  function atualizarComprasMenu() {
    if (!comprasMenu) return;
    const ap = aposta();
    comprasMenu.innerHTML = Object.entries(COMPRAS).map(([id, c]) => {
      const preco = precoCompra(id, ap);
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
    statusCartao.textContent = comConta() ? 'Solo · aposta de 5 a 5.000 · 7×7' : 'Entre na sua conta pra jogar';
  }

  function custoGiroAtual() {
    const ap = aposta();
    return ante ? precoCompra('ante', ap) : ap;
  }

  function atualizarBotoes() {
    const logado = comConta();
    const ap = aposta();
    if (contaEl) contaEl.textContent = logado ? '' : 'Entre na sua conta pra girar os Portais.';
    if (girarBtn) {
      girarBtn.disabled = !logado || rodando;
      const lbl = ante ? `Girar (${fmt(custoGiroAtual())})` : 'Girar';
      girarBtn.textContent = rodando ? 'Girando…' : autoRestantes > 0 ? `Auto (${autoRestantes === Infinity ? '∞' : autoRestantes})` : lbl;
    }
    if (anteBtn) {
      anteBtn.disabled = !logado || rodando;
      anteBtn.setAttribute('aria-pressed', String(ante));
      anteBtn.title = `Aposta Ante (+25% = ${fmt(precoCompra('ante', ap))} coins): dobra a chance de Giros Grátis`;
    }
    if (comprarBtn) {
      comprarBtn.disabled = !logado || rodando;
      comprarBtn.textContent = `Bônus (${fmt(precoCompra('bonus', ap))})`;
    }
    if (apostaValBtn) {
      apostaValBtn.textContent = fmt(ap);
      apostaValBtn.disabled = rodando || autoRestantes > 0;
    }
    if (apostaMenos) apostaMenos.disabled = rodando || autoRestantes > 0 || iAposta === 0;
    if (apostaMais) apostaMais.disabled = rodando || autoRestantes > 0 || iAposta === APOSTAS.length - 1;
    if (apostaMenu) {
      for (const b of apostaMenu.querySelectorAll('[data-aposta-idx]')) {
        b.setAttribute('aria-pressed', String(Number(b.dataset.apostaIdx) === iAposta));
      }
    }
    if (autoBtn) {
      autoBtn.classList.toggle('ativo', autoRestantes > 0);
      autoBtn.textContent = autoRestantes > 0 ? 'Parar' : 'Auto';
    }
    atualizarComprasMenu();
  }

  const espera = ms => new Promise(r => setTimeout(r, turbo ? Math.max(35, Math.round(ms * 0.42)) : ms));

  function mostrarAviso(tituloTxt, subTxt, ms = 1500) {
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

  // ---- Reprodução cadenciada estilo Fire Portals ----
  async function animarGiro(eventos, ganhoAcumuladoRef) {
    let pendNasc = null, pendMov = null, pendFus = null;
    for (const ev of eventos) {
      if (ev.tipo === 'inicio') {
        desenharGrade(ev.grade, ev.wilds, { quedaInicial: true });
        await espera(480);
      } else if (ev.tipo === 'cluster') {
        // Fase 1: destaca os clusters vencedores + solta popup de valor no centro de cada um
        som.hit(ev.passo);
        for (const cl of ev.clusters) {
          for (const [c, l] of cl.casas) celulas[c][l].classList.add('cluster-hit');
          soltarPopupCluster(cl);
        }
        animarGanhoAte(ganhoAcumuladoRef.v + ev.totalParcial, 360);
        await espera(330);

        // Fase 2: explosão dos símbolos + feixes de fusão se 2+ portais se fundiram
        som.explode();
        for (const cl of ev.clusters) {
          for (const [c, l] of cl.casas) {
            celulas[c][l].classList.remove('cluster-hit');
            celulas[c][l].classList.add('explodindo');
          }
        }
        if (ev.fundidos?.length) {
          som.fusao();
          for (const f of ev.fundidos) soltarFeixesFusao(f);
          const maior = Math.max(...ev.fundidos.map(f => f.destino.mult));
          multEl.hidden = false;
          multEl.textContent = `FUSÃO ×${maior}!`;
          multEl.classList.remove('pulsa'); void multEl.offsetWidth; multEl.classList.add('pulsa');
          await espera(360);
        } else {
          if (ev.wilds?.length) {
            const maior = Math.max(...ev.wilds.map(w => w.mult));
            if (maior > 1) {
              multEl.hidden = false;
              multEl.textContent = `Maior Portal ×${maior}`;
            }
          }
          await espera(250);
        }
        pendNasc = ev.nascidos;
        pendMov = ev.movidos;
        pendFus = ev.fundidos;
      } else if (ev.tipo === 'queda') {
        // Fase 3: Portais nascem / saltam / fundem com ondas + gravidade real nos símbolos que caíram
        desenharGrade(ev.grade, ev.wilds, {
          quedas: ev.quedas,
          nascidos: pendNasc,
          movidos: pendMov,
          fundidos: pendFus,
        });
        if (pendNasc?.length) {
          som.portal();
          for (const n of pendNasc) soltarOndaPortal(n.c, n.l, 'nasce');
        }
        if (pendMov?.length) {
          for (const m of pendMov) {
            if (m.somou >= 2) soltarOndaPortal(m.para[0], m.para[1], 'nasce', `+${m.somou}× → ×${m.mult}`);
          }
        }
        if (pendFus?.length) {
          for (const f of pendFus) {
            const conta = f.origens.map(o => `${o.mult}×`).join('·');
            soltarOndaPortal(f.destino.c, f.destino.l, 'fusao', `${conta} = ×${f.destino.mult}!`);
          }
        }
        som.tumble();
        pendNasc = pendMov = pendFus = null;
        await espera(340);
      } else if (ev.tipo === 'fim') {
        ganhoAcumuladoRef.v = +(ganhoAcumuladoRef.v + ev.total).toFixed(2);
        animarGanhoAte(ganhoAcumuladoRef.v, 220);
        if (ev.scatters?.length >= 3) {
          for (const [sc, sl] of ev.scatters) celulas[sc][sl].classList.add('fenda-ativa');
          if (ev.girosGanhos > 0) {
            som.bonus();
            await espera(580);
          }
        }
      }
    }
  }

  function fecharMenus() {
    if (comprasMenu) { comprasMenu.hidden = true; comprarBtn?.setAttribute('aria-expanded', 'false'); }
    if (autoMenu) { autoMenu.hidden = true; autoBtn?.setAttribute('aria-expanded', 'false'); }
    if (somMenu) { somMenu.hidden = true; somBtn?.setAttribute('aria-expanded', 'false'); }
    if (apostaMenu) { apostaMenu.hidden = true; apostaValBtn?.setAttribute('aria-expanded', 'false'); }
  }

  async function jogar(modoPedido = null) {
    if (rodando) return;
    if (!comConta()) return showToast('Entre na sua conta pra jogar Portais.', 'error');
    const modo = modoPedido || (ante ? 'ante' : 'girar');
    fecharMenus();

    const ap = aposta();
    const custo = modo === 'girar' ? ap : precoCompra(modo, ap);
    rodando = true;
    multEl.hidden = true;
    girosEl.hidden = true;
    ganhoMostrado = 0;
    ganhoEl.textContent = '0';
    atualizarBotoes();
    som.girar();

    const pedido = modo === 'girar' ? { acao: 'girar', aposta: ap } : { acao: 'comprar', modo, aposta: ap };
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
          som.girar();
          await animarGiro(r.jogada.bonus[i].eventos, acum);
          await espera(260);
        }
        girosEl.hidden = true;
      }
      animarGanhoAte(r.premio, 200);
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
        setTimeout(() => { if (!rodando && autoRestantes > 0 && !painel.hidden) jogar(); }, turbo ? 160 : 400);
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
  for (const b of [apostaMenos, apostaMais]) {
    b?.addEventListener('click', () => {
      if (rodando || autoRestantes > 0) return;
      iAposta = Math.max(0, Math.min(APOSTAS.length - 1, iAposta + Number(b.dataset.apostaDelta)));
      atualizarBotoes();
    });
  }
  apostaValBtn?.addEventListener('click', () => {
    if (rodando || autoRestantes > 0) return;
    const abrir = apostaMenu.hidden;
    fecharMenus();
    apostaMenu.hidden = !abrir;
    apostaValBtn.setAttribute('aria-expanded', String(abrir));
  });
  apostaMenu?.addEventListener('click', ev => {
    const b = ev.target.closest('[data-aposta-idx]');
    if (!b) return;
    iAposta = Number(b.dataset.apostaIdx);
    fecharMenus();
    atualizarBotoes();
  });
  comprarBtn?.addEventListener('click', () => {
    const abrir = comprasMenu.hidden;
    fecharMenus();
    comprasMenu.hidden = !abrir;
    comprarBtn.setAttribute('aria-expanded', String(abrir));
  });
  comprasMenu?.addEventListener('click', ev => {
    const b = ev.target.closest('[data-comprar]');
    if (!b || b.disabled) return;
    jogar(b.dataset.comprar);
  });
  autoBtn?.addEventListener('click', () => {
    if (autoRestantes > 0) { autoRestantes = 0; atualizarBotoes(); return; }
    const abrir = autoMenu.hidden;
    fecharMenus();
    autoMenu.hidden = !abrir;
    autoBtn.setAttribute('aria-expanded', String(abrir));
  });
  autoMenu?.addEventListener('click', ev => {
    const b = ev.target.closest('[data-auto]');
    if (!b) return;
    autoRestantes = b.dataset.auto === 'inf' ? Infinity : Number(b.dataset.auto);
    fecharMenus();
    jogar();
  });
  turboBtn?.addEventListener('click', () => {
    turbo = !turbo;
    turboBtn.setAttribute('aria-pressed', String(turbo));
  });
  somBtn?.addEventListener('click', () => {
    const abrir = somMenu.hidden;
    fecharMenus();
    somMenu.hidden = !abrir;
    somBtn.setAttribute('aria-expanded', String(abrir));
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
    else { autoRestantes = 0; fecharMenus(); }
  });
  new MutationObserver(() => {
    if (!palco.hidden) { atualizarStatusSalao(); atualizarBotoes(); }
  }).observe(palco, { attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('teletela-account-changed', () => { atualizarStatusSalao(); atualizarBotoes(); });

  montarInfo();
  atualizarStatusSalao();
  atualizarBotoes();
}
