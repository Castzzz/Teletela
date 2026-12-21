// Portais: interface do 2º caça-níquel original (grade 6×5 em cascata + Portais Dimensionais).
// O servidor sorteia a jogada inteira (server/jogos/portais.js) e devolve os eventos;
// aqui só animamos a grade, os portais, os teleportes e o ganho.
import { COLS, LINS, SIMBOLOS, IDS_PAGANTES, FENDA, COMPRAS, precoCompra } from './portais-motor.js';

const APOSTAS = [5, 10, 25, 50, 100];
const fmt = n => Math.round(n).toLocaleString('pt-BR');
const fmtDec = n => Number.isInteger(n) ? fmt(n) : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Arte vetorial nítida pra cada relíquia/gema e pra Fenda Dimensional (cores diretas sem
// IDs de gradiente duplicados, pra nunca sumir quando células animam ou explodem na grade).
const SVG_SIMBOLO = {
  safira:    '<svg viewBox="0 0 48 48" aria-hidden="true"><polygon points="24,4 42,24 24,44 6,24" fill="#1e88e5" stroke="#b6f0ff" stroke-width="2"/><polygon points="24,10 36,24 24,38 12,24" fill="#4fc3f7"/><polygon points="24,4 33,24 24,17 15,24" fill="#e1f5fe" opacity=".7"/></svg>',
  esmeralda: '<svg viewBox="0 0 48 48" aria-hidden="true"><polygon points="15,6 33,6 42,17 42,31 33,42 15,42 6,31 6,17" fill="#1faa59" stroke="#b5ffcb" stroke-width="2"/><polygon points="18,12 30,12 36,19 36,29 30,36 18,36 12,29 12,19" fill="#5ce68d"/><polygon points="15,6 33,6 28,15 20,15" fill="#e8fff0" opacity=".65"/></svg>',
  rubi:      '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5 L39 17 L34 41 L14 41 L9 17 Z" fill="#d9233d" stroke="#ffb8c0" stroke-width="2" stroke-linejoin="round"/><path d="M24 11 L33 19 L30 35 L18 35 L15 19 Z" fill="#ff5c72"/><polygon points="24,5 39,17 24,17" fill="#ffe0e4" opacity=".55"/></svg>',
  ametista:  '<svg viewBox="0 0 48 48" aria-hidden="true"><polygon points="24,5 41,19 35,41 13,41 7,19" fill="#8e2de2" stroke="#f5c9ff" stroke-width="2" stroke-linejoin="round"/><polygon points="24,12 34,21 30,35 18,35 14,21" fill="#c77dff"/><polygon points="24,5 15,20 24,18" fill="#fae8ff" opacity=".6"/></svg>',
  ampulheta: '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="11" y="6" width="26" height="5" rx="2" fill="#f7c85c" stroke="#7d4a10" stroke-width="1.5"/><rect x="11" y="37" width="26" height="5" rx="2" fill="#f7c85c" stroke="#7d4a10" stroke-width="1.5"/><path d="M15 11 H33 L26 24 L33 37 H15 L22 24 Z" fill="#2ce8f5" fill-opacity=".35" stroke="#aef8ff" stroke-width="2" stroke-linejoin="round"/><path d="M18 14 H30 L24 22 Z" fill="#fee761"/><path d="M19 35 H29 L24 28 Z" fill="#feae34"/></svg>',
  calice:    '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M12 8 H36 V18 C36 25 31 29 24 29 C17 29 12 25 12 18 Z" fill="#e59724" stroke="#fff0b0" stroke-width="1.8"/><path d="M15 10 H33 V17 C33 22 29 25 24 25 C19 25 15 22 15 17 Z" fill="#ffd15c" opacity=".55"/><rect x="21" y="28" width="6" height="9" fill="#d9851e"/><rect x="14" y="36" width="20" height="5" rx="2" fill="#e59724" stroke="#fff0b0" stroke-width="1.5"/><circle cx="24" cy="18" r="4.5" fill="#e43b44" stroke="#ffd2d6" stroke-width="1.2"/></svg>',
  coroa:     '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 34 L10 14 L19 23 L24 10 L29 23 L38 14 L42 34 Z" fill="#feae34" stroke="#fff6be" stroke-width="2" stroke-linejoin="round"/><path d="M11 32 L13 20 L20 26 L24 16 L28 26 L35 20 L37 32 Z" fill="#fee761" opacity=".55"/><rect x="8" y="34" width="32" height="6" rx="2" fill="#d47218" stroke="#fff0a6" stroke-width="1.5"/><circle cx="24" cy="25" r="3" fill="#2ce8f5"/><circle cx="15" cy="28" r="2.2" fill="#e43b44"/><circle cx="33" cy="28" r="2.2" fill="#63c74d"/></svg>',
  estrela:   '<svg viewBox="0 0 48 48" aria-hidden="true"><polygon points="24,4 29.5,16.5 43,18 33,27 35.8,41 24,34 12.2,41 15,27 5,18 18.5,16.5" fill="#feae34" stroke="#fff8c4" stroke-width="2" stroke-linejoin="round"/><polygon points="24,10 27.8,18.5 36.8,19.6 30,25.6 31.9,34.5 24,29.8 16.1,34.5 18,25.6 11.2,19.6 20.2,18.5" fill="#fee761"/><circle cx="24" cy="23" r="4.5" fill="#fff" opacity=".88"/></svg>',
  fenda:     '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" fill="#4b147a" stroke="#7af6ff" stroke-width="2.2"/><circle cx="24" cy="24" r="13" fill="#9e3be8"/><circle cx="24" cy="24" r="8" fill="#2ce8f5"/><path d="M10 24 C14 14, 34 14, 38 24 C34 34, 14 34, 10 24 Z" fill="none" stroke="#fff" stroke-width="2" opacity=".85"/><circle cx="24" cy="24" r="4" fill="#fff"/></svg>',
};

// Grade inicial decorativa (antes do primeiro giro)
const GRADE_DEMO = Array.from({ length: COLS }, (_, c) =>
  Array.from({ length: LINS }, (_, l) => IDS_PAGANTES[(c * 3 + l * 2) % IDS_PAGANTES.length])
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
  let rodando = false;
  let turbo = false;
  let autoRestantes = 0; // 0 = desligado, Infinity = infinito
  let pularVitoria = null;
  let saldo = null;
  const historico = [];

  // ---- Áudio WebAudio temático (sintetizado limpo, sem depender de arquivos) ----
  let audioCtx = null;
  let volume = Number(localStorage.getItem('teletela-portais-vol') ?? 0.5);
  let mudo = localStorage.getItem('teletela-portais-mudo') === '1';
  if (somRange) somRange.value = String(Math.round(volume * 100));

  function atualizarIconeSom() {
    if (!somBtn) return;
    somBtn.classList.toggle('mudo', mudo || volume <= 0);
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
    girar: () => nota(220, { dura: 0.12, onda: 'triangle', ganho: 0.06, fimFreq: 340 }),
    cascata: passo => {
      const base = 360 * Math.pow(1.12, Math.min(passo - 1, 8));
      nota(base, { dura: 0.14, onda: 'triangle', ganho: 0.07 });
      nota(base * 1.25, { dura: 0.18, onda: 'sine', ganho: 0.06, atraso: 0.05 });
    },
    portal: () => {
      nota(320, { dura: 0.25, onda: 'sine', ganho: 0.08, fimFreq: 760 });
      nota(640, { dura: 0.22, onda: 'triangle', ganho: 0.05, atraso: 0.06, fimFreq: 960 });
    },
    teleporte: () => nota(520, { dura: 0.16, onda: 'sine', ganho: 0.06, fimFreq: 1040 }),
    bonus: () => [523, 659, 784, 1046].forEach((f, i) => nota(f, { dura: 0.22, onda: 'triangle', ganho: 0.08, atraso: i * 0.08 })),
    vitoria: () => [523, 659, 784, 988, 1318].forEach((f, i) => nota(f, { dura: 0.26, onda: 'triangle', ganho: 0.08, atraso: i * 0.07 })),
  };

  // ---- Construção da grade 6×5 ----
  const celulas = Array.from({ length: COLS }, () => Array(LINS).fill(null));
  function montarGradeDOM() {
    gradeEl.innerHTML = '';
    for (let l = 0; l < LINS; l++) {
      for (let c = 0; c < COLS; c++) {
        const el = document.createElement('div');
        el.className = 'portais-cel';
        el.dataset.c = String(c);
        el.dataset.l = String(l);
        el.innerHTML = '<span class="portais-portal" hidden><i class="portais-vortice"></i><b></b></span><span class="portais-sym"></span>';
        gradeEl.append(el);
        celulas[c][l] = el;
      }
    }
  }
  montarGradeDOM();

  function desenharGrade(g, portais = [], { cair = false, novasCasas = null } = {}) {
    const mapaP = new Map(portais.map(p => [`${p.c},${p.l}`, p]));
    const mapaNovas = novasCasas ? new Map(novasCasas.map(n => [n.c, n.qtd])) : null;
    for (let c = 0; c < COLS; c++) {
      const qtdNova = mapaNovas ? (mapaNovas.get(c) || 0) : 0;
      for (let l = 0; l < LINS; l++) {
        const el = celulas[c][l];
        const sym = g[c][l];
        const symEl = el.querySelector('.portais-sym');
        if (symEl.dataset.sym !== sym) {
          symEl.dataset.sym = sym;
          symEl.innerHTML = SVG_SIMBOLO[sym] || '';
        }
        el.classList.remove('explodindo', 'teleporte', 'caindo', 'fenda-ativa');
        if (cair || (mapaNovas && l < qtdNova)) {
          el.style.setProperty('--atraso', `${(c * 24 + l * 16)}ms`);
          void el.offsetWidth;
          el.classList.add('caindo');
        }
        const p = mapaP.get(`${c},${l}`);
        const pEl = el.querySelector('.portais-portal');
        el.classList.toggle('tem-portal', Boolean(p));
        pEl.hidden = !p;
        if (p) {
          pEl.querySelector('b').textContent = `×${p.mult}`;
          pEl.dataset.nivel = p.mult >= 12 ? 'alto' : p.mult >= 6 ? 'medio' : 'base';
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
        return `<li><span class="portais-mini-ic">${SVG_SIMBOLO[id]}</span><b>${s.nome}</b><small>8–9: ${s.paga[0]}× · 10–11: ${s.paga[1]}× · 12+: ${s.paga[2]}×</small></li>`;
      }).join('') + `<li><span class="portais-mini-ic">${SVG_SIMBOLO[FENDA]}</span><b>Fenda (Scatter)</b><small>4+ abre 10–15 Giros Grátis (3+ no bônus = +5)</small></li>`;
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
    statusCartao.textContent = comConta() ? 'Solo · grade 6×5 com portais' : 'Entre na sua conta pra jogar';
  }

  function atualizarBotoes() {
    const logado = comConta();
    if (contaEl) contaEl.textContent = logado ? '' : 'Entre na sua conta pra girar os Portais.';
    if (girarBtn) {
      girarBtn.disabled = !logado || rodando;
      girarBtn.textContent = rodando ? 'Girando…' : autoRestantes > 0 ? `Auto (${autoRestantes === Infinity ? '∞' : autoRestantes})` : 'Girar';
    }
    if (comprarBtn) comprarBtn.disabled = !logado || rodando;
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
      const faixa = fator >= 100 ? 'PORTAL MÁXIMO!' : fator >= 40 ? 'MEGA VITÓRIA!' : fator >= 15 ? 'GRANDE VITÓRIA!' : 'VITÓRIA!';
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
    const rotulo = modo === 'girar' ? `${fmt(custo)}` : `${COMPRAS[modo]?.nome || modo} (${fmt(custo)})`;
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
    let multAtual = 1;
    for (const ev of eventos) {
      if (ev.tipo === 'inicio') {
        desenharGrade(ev.grade, ev.portais, { cair: true });
        if (ev.novosPortais?.length) som.portal();
        await espera(360);
      } else if (ev.tipo === 'cascata') {
        som.cascata(ev.passo);
        for (const v of ev.vencedores) {
          for (const [c, l] of v.casas) celulas[c][l].classList.add('explodindo');
        }
        if (ev.carregados?.length) {
          som.portal();
          for (const p of ev.carregados) {
            const cel = celulas[p.c][p.l];
            cel.classList.remove('portal-pulso'); void cel.offsetWidth; cel.classList.add('portal-pulso');
          }
        }
        if (ev.portalNovo) som.portal();
        ganhoEl.textContent = fmtDec(ganhoAcumuladoRef.v + ev.subtotal);
        await espera(420);
      } else if (ev.tipo === 'queda') {
        desenharGrade(ev.grade, ev.portais, { novasCasas: ev.novasCasas });
        if (ev.teleportes?.length) {
          som.teleporte();
          for (const tp of ev.teleportes) {
            const [tc, tl] = tp.para;
            celulas[tc][tl].classList.add('teleporte');
          }
        }
        await espera(340);
      } else if (ev.tipo === 'fim') {
        multAtual = ev.multPortais || 1;
        if (multAtual > 1 && ev.subtotal > 0) {
          multEl.hidden = false;
          multEl.textContent = `Portais ×${multAtual}`;
          multEl.classList.remove('pulsa'); void multEl.offsetWidth; multEl.classList.add('pulsa');
          som.portal();
          await espera(420);
        }
        ganhoAcumuladoRef.v = +(ganhoAcumuladoRef.v + ev.total).toFixed(2);
        ganhoEl.textContent = fmtDec(ganhoAcumuladoRef.v);
        if (ev.fendas?.length >= 3) {
          for (const [fc, fl] of ev.fendas) celulas[fc][fl].classList.add('fenda-ativa');
          if (ev.girosGanhos > 0) {
            som.bonus();
            await espera(520);
          }
        }
      }
    }
  }

  async function jogar(modo = 'girar') {
    if (rodando) return;
    if (!comConta()) return showToast('Entre na sua conta pra jogar Portais.', 'error');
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
        await mostrarAviso('DIMENSÃO DOS PORTAIS!', `${totalGiros} Giros Grátis · Portais fixos e crescentes!`, 1600);
        girosEl.hidden = false;
        for (let i = 0; i < totalGiros; i++) {
          girosEl.textContent = `Giro grátis ${i + 1} / ${totalGiros}`;
          multEl.hidden = true;
          await animarGiro(r.jogada.bonus[i].eventos, acum);
          await espera(260);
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

    // Próximo giro do modo Auto (só no giro normal, e só enquanto o painel estiver aberto)
    if (autoRestantes > 0 && modo === 'girar' && !painel.hidden && !palco.hidden) {
      if (autoRestantes !== Infinity) autoRestantes--;
      if (autoRestantes > 0 && (saldo == null || saldo >= aposta)) {
        atualizarBotoes();
        setTimeout(() => { if (!rodando && autoRestantes > 0 && !painel.hidden) jogar('girar'); }, turbo ? 160 : 420);
      } else {
        autoRestantes = 0;
        atualizarBotoes();
      }
    }
  }

  // ---- Eventos de UI ----
  girarBtn?.addEventListener('click', () => {
    if (autoRestantes > 0) { autoRestantes = 0; atualizarBotoes(); return; }
    jogar('girar');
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
    jogar('girar');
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

  // Atalho de teclado: Espaço gira quando Portais está aberto
  window.addEventListener('keydown', ev => {
    if (ev.code !== 'Space' || ev.repeat) return;
    if (painel.hidden || palco.hidden) return;
    if (ev.target.closest('input, textarea, select, button')) return;
    ev.preventDefault();
    if (pularVitoria) pularVitoria();
    else if (!rodando) jogar('girar');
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
