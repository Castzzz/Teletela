// Tela do cassino clicker (temporada 2). Regras em cassino-clicker.js; aqui só desenha e manda
// as ações. O salão é o de sempre (cassino.js desenha a sala do andar escolhido). Este módulo põe:
//  - no painel da direita: o placar de fichas do cassino (F$), multiplicador total, máquina da alavanca e compras;
//  - em cima do salão: o elevador, a placa do andar, os eventos (com rótulo/tempo) e o F$ saindo das máquinas;
//  - no editor do salão: quanto cada mesa rende a mais pelo lugar em que está, ao vivo;
//  - na Loja: as abas em F$ (máquinas, melhorias, prédio, conquistas) e o câmbio.
// O contador anda sozinho entre as respostas do servidor; os cliques vão juntos a cada segundo.
import * as K from './cassino-clicker.js';
import * as R from './cassino-regras.js';
import { sprite, simbolo } from './cassino-clicker-arte.js';

const GRANDES = ['', 'mil', 'mi', 'bi', 'tri', 'quatri', 'quinti', 'sexti', 'septi', 'octi', 'noni', 'deci'];
// 1,5 · 999 · 12.345 · 1,23 mi · 45,6 bi …
export function fmtF(v) {
  if (!Number.isFinite(v)) return '∞';
  if (v < 0) return '−' + fmtF(-v);
  if (v < 10) return (Math.floor(v * 10) / 10).toLocaleString('pt-BR');
  if (v < 1e6) return Math.floor(v).toLocaleString('pt-BR');
  const g = Math.floor(Math.log10(v) / 3);
  if (g >= GRANDES.length) return v.toExponential(2).replace('.', ',');
  const x = v / 10 ** (3 * g), casas = x < 10 ? 2 : x < 100 ? 1 : 0;
  return `${(Math.floor(x * 10 ** casas) / 10 ** casas).toLocaleString('pt-BR')} ${GRANDES[g]}`;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const nomeAndar = id => K.ANDAR[id]?.nome || 'Térreo';
const FS = tam => sprite('fs', tam, 'ck-px ck-fs');
const ICONE_TROCA = '<img class="px-ic" src="cassino/ui/ic-troca.png" alt="" draggable="false">';
const ICONE_TROFEU = sprite('trofeu', 16, 'ck-px');
const TIPO_EVENTO = Object.keys(K.EVENTOS);
const arteEvento = (tipo, tam = 38) => sprite(TIPO_EVENTO.includes(tipo) ? tipo : 'fs', tam);
const arteMelhoria = (m, tam) => m.tipo === 'maq' || m.tipo === 'guarda' ? sprite(m.maq, tam)
  : m.tipo === 'sete' ? `<img class="ck-px" src="${simbolo('sete')}" width="${tam}" height="${tam}" alt="" draggable="false">`
  : sprite(m.tipo === 'clique' ? 'dedo' : 'trevo', tam);

// Abas da Loja em F$ (as em coins continuam no cassino.js). "moeda" pinta a aba.
export const ABAS_F = [
  { id: 'maquinas', nome: 'Jogos', moeda: 'f' },
  { id: 'melhoriasF', nome: 'Melhorias', moeda: 'f' },
  { id: 'predioF', nome: 'Prédio', moeda: 'f' },
  { id: 'cambio', nome: 'Economia', moeda: 'troca' },
  { id: 'conquistasF', nome: 'Conquistas', moeda: 'f' },
];
// Uma linha da Loja (mais compacta que os cartões antigos: arte, texto e botões na mesma linha).
export function linhaLoja({ arte, nome, texto = '', extra = '', selo = '', botoes = '', classe = '' }) {
  return `<li class="loja-linha${classe}"><div class="loja-linha-arte">${arte}</div>`
    + `<div class="loja-linha-info"><strong>${nome}${selo ? ` <span class="loja-linha-selo">${selo}</span>` : ''}</strong>`
    + `${texto ? `<p>${texto}</p>` : ''}${extra}</div><div class="loja-linha-acoes">${botoes}</div></li>`;
}
// Que jogos cada andar libera (texto da loja e do elevador).
const liberaDo = a => K.jogosDo(a.id);
const bonusPct = v => `+${Math.round(v * 100)}%`;
const listaNomes = ids => ids.map(id => K.MAQ[id].nome).join(ids.length > 2 ? ', ' : ' e ').replace(/, ([^,]*)$/, ' e $1');
const TOTAL_CONQ = Object.keys(K.CONQUISTAS).length;

export function criarClickerUI({ painel, cenaEl, estado, agora, acao, showToast, voar, tocar, fx, teste, visivel, editando, abrirLoja, abrirCardapio, andar, irAndar, visita = () => null, aoConquista = null }) {
  // cliques ainda não mandados e os que estão a caminho (somam no contador até a resposta chegar)
  let pend = 0, pendValor = 0, enviando = 0, enviandoN = 0, timerLote = 0, sementeVista = null;
  let qtd = 1; // 1, 10, 100 ou 'max' nas compras do painel
  let bannerEvTimer = 0;
  // Painel Arrumação do editor: onde a pessoa deixou (distância da direita e de baixo) e se está minimizado.
  const CHAVE_ARRUMACAO = 'teletela-arrumacao';
  let guardadas = { dir: 8, baixo: 8, recolhida: false };
  try {
    const g = JSON.parse(localStorage.getItem(CHAVE_ARRUMACAO));
    if (Number.isFinite(g?.dir) && Number.isFinite(g?.baixo)) guardadas = { dir: g.dir, baixo: g.baixo, recolhida: g.recolhida === true };
  } catch {}
  const guardarArrumacao = () => { try { localStorage.setItem(CHAVE_ARRUMACAO, JSON.stringify(guardadas)); } catch {} };
  let fatVisual = null, ritmoCliques = 0, ultCliqueMs = 0, streakAudio = 0;
  const semMov = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const recentes = [];
  const cache = new WeakMap();
  const por = (alvo, html) => { if (alvo && cache.get(alvo) !== html) { alvo.innerHTML = html; cache.set(alvo, html); } };

  painel.innerHTML = `
    <div class="ck-placar" aria-live="off">
      <div class="ck-placar-topo">
        <span class="ck-placar-rotulo">Fichas do cassino <span class="ck-ajuda" tabindex="0" title="F$ é a moeda do cassino: as máquinas faturam sozinhas e a alavanca soma na hora. Use pra comprar máquinas, andares e melhorias, ou troque por coins no Câmbio.">?</span></span>
        <button type="button" class="ck-mult-pilula" data-ck-loja="conquistasF" title="Bônus geral nas máquinas (clique pra ver conquistas)"></button>
      </div>
      <span class="ck-placar-valor"><span class="ck-placar-moeda">${FS(30)}</span><b class="ck-fat">0</b></span>
      <div class="ck-placar-rodape">
        <span class="ck-fps"></span>
      </div>
      <div class="ck-buff" hidden></div>
      <div class="ck-sinergia-bar">
        <button type="button" class="ck-sin-chip" data-ck-cardapio title="Abrir Cardápio do Bar e Harmonização"></button>
        <button type="button" class="ck-sin-chip" data-ck-loja="cambio" title="Abrir Economia (Câmbio e Patrocínios em F$)"></button>
      </div>
    </div>
    <div class="ck-slot-palco">
      <button type="button" class="ck-slot">
        <span class="ck-slot-topo" aria-hidden="true"><i></i><b class="ck-slot-letreiro">7·7·7</b><i></i></span>
        <span class="ck-slot-janela" aria-hidden="true">
          ${['cereja', 'sete', 'sino'].map(s => `<span class="ck-rolo"><img src="${simbolo(s)}" alt="" draggable="false"></span>`).join('')}
        </span>
        <span class="ck-slot-base">
          <span class="ck-slot-valor"></span>
        </span>
        <span class="ck-slot-alavanca" aria-hidden="true"></span>
        <img class="ck-slot-win" src="cassino/alavanca/ganhou.png" alt="" draggable="false" hidden>
      </button>
      <p class="ck-slot-dica"></p>
    </div>
    <div class="ck-compras"></div>
    <div class="ck-teste-barra" hidden>
      <button type="button" class="cassino-botao pequeno ouro ck-teste" data-ck-teste>+F$ (teste)</button>
      <button type="button" class="cassino-botao pequeno ck-teste-ev" data-ck-teste-ev>+Cliente</button>
    </div>`;
  const camada = document.createElement('div');
  camada.className = 'ck-camada';
  camada.innerHTML = `
    <nav class="ck-elevador" aria-label="Elevador: andares do cassino"><button type="button" class="ck-elevador-titulo" data-ck-elev-toggle aria-expanded="true" title="Minimizar ou expandir o elevador">Andar ▾</button><ol class="ck-pisos"></ol></nav>
    <p class="ck-placa-andar"></p>
    <div class="ck-ev-banner" role="status" aria-live="polite" hidden></div>
    <div class="ck-faz-boost" role="status" aria-live="polite" hidden></div>
    <div class="ck-guardadas" hidden></div>
    <div class="ck-ganhos" aria-hidden="true"></div>`;
  cenaEl.append(camada);
  // Dá pra arrastar o painel Arrumação pra alcançar a mesa que ficou atrás dele. Nunca sai da cena.
  const gEl = camada.querySelector('.ck-guardadas');
  let pegouArrumacao = null;
  function posicionarArrumacao() {
    const dir = Math.max(0, Math.min(camada.clientWidth - gEl.offsetWidth, guardadas.dir)), baixo = Math.max(0, Math.min(camada.clientHeight - gEl.offsetHeight, guardadas.baixo));
    gEl.style.right = `${dir}px`; gEl.style.bottom = `${baixo}px`;
    return { dir, baixo };
  }
  gEl.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || ev.target.closest('button')) return;
    ev.preventDefault();
    const { dir, baixo } = posicionarArrumacao();
    pegouArrumacao = { x: ev.clientX + dir, y: ev.clientY + baixo };
    gEl.setPointerCapture(ev.pointerId); gEl.classList.add('movendo');
  });
  gEl.addEventListener('pointermove', ev => {
    if (!pegouArrumacao) return;
    Object.assign(guardadas, { dir: pegouArrumacao.x - ev.clientX, baixo: pegouArrumacao.y - ev.clientY });
    Object.assign(guardadas, posicionarArrumacao());
  });
  const soltarArrumacao = () => { if (pegouArrumacao) { pegouArrumacao = null; gEl.classList.remove('movendo'); guardarArrumacao(); } };
  gEl.addEventListener('pointerup', soltarArrumacao);
  gEl.addEventListener('pointercancel', soltarArrumacao);
  let fazBoostTimer = 0;
  function mostrarBoostFazenda(rotulo, detalhe = '') {
    const el = $('.ck-faz-boost');
    if (!el) return;
    el.innerHTML = `<img class="px-ic" src="cassino/ui/ic-fazenda.png" alt="" draggable="false"><span class="ck-fb-txt"><b>${esc(rotulo)}</b>${detalhe ? `<small>${esc(detalhe)}</small>` : ''}</span>`;
    el.hidden = false;
    el.classList.remove('mostra'); void el.offsetWidth; el.classList.add('mostra');
    clearTimeout(fazBoostTimer);
    fazBoostTimer = setTimeout(() => { el.hidden = true; el.classList.remove('mostra'); }, 2600);
  }
  const conqEl = document.createElement('button');
  conqEl.type = 'button';
  conqEl.className = 'ck-conq-banner';
  conqEl.hidden = true;
  conqEl.setAttribute('aria-live', 'polite');
  conqEl.title = 'Clique para ver todas as conquistas';
  conqEl.addEventListener('click', () => { abrirLoja('conquistasF'); esconderConqBanner(); });
  cenaEl.closest('#jogo-cassino')?.append(conqEl);
  let filaConq = [], timerConq = 0;
  let filaVista = 0; // a fila na porta que já foi avisada
  const tempoFila = ms => { const m = Math.max(1, Math.ceil(ms / 60e3)); return m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`; };
  function iconeConquista(id, tam = 36) {
    if (id.startsWith('andar_')) return `<span class="ck-andar-arte${id === 'andar_vip' ? ' vip' : ''}" data-andar="${id.slice(6)}"><span class="ck-sigla">${K.ANDAR[id.slice(6)]?.sigla || '?'}</span></span>`;
    if (id.includes('_')) return sprite(id.split('_')[0], tam);
    if (id.startsWith('sete')) return `<img class="ck-px" src="${simbolo('sete')}" width="${tam}" height="${tam}" alt="" draggable="false">`;
    if (id.startsWith('clique')) return sprite('dedo', tam);
    if (id.startsWith('baleia')) return sprite('baleia', tam);
    if (id.startsWith('fiscal')) return sprite('fiscal', tam);
    if (id === 'gerentes') return sprite('gerente', tam);
    return sprite('trofeu', tam);
  }
  function esconderConqBanner() {
    clearTimeout(timerConq); timerConq = 0;
    conqEl.classList.remove('mostra');
    conqEl.hidden = true;
    if (filaConq.length) setTimeout(proximoConqBanner, 180);
  }
  function proximoConqBanner() {
    if (!filaConq.length || !conqEl.hidden) return;
    const id = filaConq.shift();
    const q = K.CONQUISTAS[id];
    if (!q) return proximoConqBanner();
    const c = estado()?.clicker;
    const feitas = Object.keys(c?.conq || {}).length;
    conqEl.innerHTML = `<span class="ck-cb-brilho" aria-hidden="true"></span>`
      + `<span class="ck-cb-ic">${iconeConquista(id, 38)}</span>`
      + `<span class="ck-cb-corpo">`
      + `<span class="ck-cb-tag">★ Conquista desbloqueada · ${feitas}/${TOTAL_CONQ}</span>`
      + `<strong class="ck-cb-nome">${esc(q.nome)}</strong>`
      + `<span class="ck-cb-desc">${esc(q.desc)}</span>`
      + `</span>`
      + `<span class="ck-cb-bonus">+${Math.round(q.bonus * 100)}% F$/s</span>`;
    conqEl.hidden = false;
    conqEl.classList.remove('mostra'); void conqEl.offsetWidth; conqEl.classList.add('mostra');
    som.conquista();
    clearTimeout(timerConq);
    timerConq = setTimeout(esconderConqBanner, 4200);
  }
  const $ = s => painel.querySelector(s) || camada.querySelector(s);
  const ctxDe = e => R.ctxClicker(e, agora());
  const slot = $('.ck-slot');

  // F$ na tela agora: o que o servidor mandou + o que rendeu desde então + cliques pendentes.
  function fatAgora(e, t) {
    const c = e.clicker;
    return c.fat + K.fpsAgora(c, ctxDe(e), t) * Math.max(0, t - c.ultimo) / 1000 + pendValor + enviando;
  }
  const fatGasto = (e, t) => fatAgora(e, t);

  async function mandarCliques() {
    timerLote = 0;
    if (!pend || enviando) { if (pend) timerLote = setTimeout(mandarCliques, 400); return; }
    const n = Math.min(pend, 36);
    const v = pendValor * (n / pend);
    pend -= n; pendValor -= v; enviando = v; enviandoN = n;
    const r = await acao('clicker', { op: 'cliques', n });
    enviando = 0; enviandoN = 0;
    desenhar(); // a resposta desenhou com estes cliques contados em dobro, e o botão de comprar acendia sem ter F$
    if (r?.fazendaMin) mostrarBoostFazenda(`Fazenda +${r.fazendaMin} min!`, '7-7-7 adiantou plantações e fábricas');
    if (r?.novas?.length) avisarConquistas(r.novas, r.pioneiros);
    if (pend) timerLote = setTimeout(mandarCliques, 1000);
  }
  // Antes de comprar, os cliques pendentes têm que chegar (senão o F$ ainda não está lá).
  async function esvaziarCliques() {
    clearTimeout(timerLote); timerLote = 0;
    while (pend || enviando) {
      if (enviando) await new Promise(r => setTimeout(r, 50));
      else await mandarCliques();
    }
  }
  function avisarConquistas(ids, pioneiros = null) {
    if (!ids?.length) return;
    if (aoConquista) {
      for (const id of ids) {
        const q = K.CONQUISTAS[id];
        if (!q) continue;
        aoConquista({
          origem: 'cassino',
          id,
          nome: q.nome,
          desc: q.desc || 'Conquista do Cassino desbloqueada',
          bonusTxt: `+${Math.round((q.bonus || 0.01) * 100)}% F$/s`,
          iconeHtml: iconeConquista(id, 38),
          raridade: K.raridadeConquistaCas(q),
          pioneiroPos: pioneiros?.[id] || null,
        });
      }
      return;
    }
    filaConq.push(...ids);
    proximoConqBanner();
  }
  function mostrarBannerEvento(tipo, texto) {
    const el = $('.ck-ev-banner');
    if (!el) return;
    el.dataset.tipo = tipo;
    el.innerHTML = `${arteEvento(tipo)}<span>${esc(texto)}</span>`;
    el.hidden = false;
    el.classList.remove('mostra'); void el.offsetWidth; el.classList.add('mostra');
    clearTimeout(bannerEvTimer);
    bannerEvTimer = setTimeout(() => { el.hidden = true; }, 3200);
  }

  // ---- Sons (gerados na hora; as moedas são arquivos CC0) ----
  const ESCALA_CLIQUE = [523, 587, 659, 784, 880, 1047, 1175, 1319];
  const som = {
    puxar: (streak = 0, quente = false) => {
      tocar.tom([[150, 0], [95, .035]], { onda: 'square', dura: .065, volume: .024 });
      const nota = ESCALA_CLIQUE[Math.min(ESCALA_CLIQUE.length - 1, streak)];
      tocar.tom([[nota, 0], [nota * (quente ? 1.5 : 1.25), .028]], { onda: 'triangle', dura: .065, volume: .026, atraso: 18 });
    },
    plim: (i = 0) => tocar.tom([[988 + i * 110, 0], [1480 + i * 130, .025]], { onda: 'triangle', dura: .055, volume: .02 }),
    parar: i => tocar.tom([[660 + i * 110, 0]], { onda: 'triangle', dura: .05, volume: .028, atraso: 70 + i * 55 }),
    sete: () => {
      tocar.tom([[784, 0], [988, .07], [1175, .14], [1568, .22], [2093, .32]], { onda: 'square', dura: .16, volume: .038 });
      tocar('cassino/sons/moedas-4.ogg', 100, .55);
    },
    comprar: () => tocar(`cassino/sons/moedas-${1 + Math.floor(Math.random() * 3)}.ogg`, 0, .45),
    andar: () => tocar.tom([[523, 0], [659, .1], [784, .2]], { onda: 'sine', dura: .3, volume: .05 }),
    elevador: () => tocar.tom([[880, 0], [660, .12]], { onda: 'sine', dura: .25, volume: .04 }),
    conquista: () => {
      tocar.tom([[523, 0], [659, .08], [784, .16], [1047, .24]], { onda: 'triangle', dura: .22, volume: .05 });
      tocar('cassino/sons/moedas-4.ogg', 160, .35);
    },
  };

  // ---- Camada de FX de F$ (números com arco, faíscas pixeladas e moedas voando pro placar) ----
  const fxCamada = (() => {
    const doc = painel.ownerDocument;
    let el = doc.querySelector('.ck-fx-camada');
    if (!el) {
      el = doc.createElement('div');
      el.className = 'ck-fx-camada';
      el.setAttribute('aria-hidden', 'true');
      doc.body.append(el);
    }
    return el;
  })();
  function limparFxSeLotado(limite = 48) {
    while (fxCamada.childElementCount > limite) fxCamada.firstElementChild?.remove();
  }
  let ultGiros = null, ultSetes = null;
  function pulsarPlacar(tipo = 'clique') {
    const fatEl = $('.ck-fat'), moedaEl = $('.ck-placar-moeda'), placarEl = $('.ck-placar');
    if (!fatEl || !placarEl) return;
    const cls = tipo === 'jackpot' ? 'jackpot' : tipo === 'quente' ? 'quente' : 'pulso';
    fatEl.classList.remove('pulso', 'quente', 'jackpot');
    void fatEl.offsetWidth;
    fatEl.classList.add(cls);
    if (moedaEl) {
      moedaEl.classList.remove('pula', 'gira');
      void moedaEl.offsetWidth;
      moedaEl.classList.add(tipo === 'jackpot' ? 'gira' : 'pula');
    }
    if (tipo === 'jackpot') {
      placarEl.classList.remove('explosao');
      void placarEl.offsetWidth;
      placarEl.classList.add('explosao');
    }
  }
  function soltarPopF(texto, x, y, nivel = 'normal') {
    if (semMov?.matches) { voar(texto, x, y); return; }
    limparFxSeLotado(44);
    const el = document.createElement('div');
    el.className = `ck-pop-f ${nivel}`;
    const dx = Math.round((Math.random() - .5) * (nivel === 'sete' ? 42 : 72));
    const dy = nivel === 'sete' ? -105 : nivel === 'evento' ? -92 : -68 - Math.round(Math.random() * 24);
    const rot = ((Math.random() - .5) * (nivel === 'sete' ? 8 : 14)).toFixed(1);
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.setProperty('--dx', `${dx}px`);
    el.style.setProperty('--dy', `${dy}px`);
    el.style.setProperty('--rot', `${rot}deg`);
    el.innerHTML = `${FS(nivel === 'sete' ? 20 : 15)}<span>${esc(texto)}</span>`;
    fxCamada.append(el);
    setTimeout(() => el.remove(), nivel === 'sete' ? 1250 : 920);
  }
  function estourarParticulas(x, y, qtdPart = 4, tipo = 'ouro') {
    if (semMov?.matches) return;
    limparFxSeLotado(40);
    for (let i = 0; i < qtdPart; i++) {
      const p = document.createElement('i');
      p.className = `ck-spark ${tipo}${i % 3 === 0 ? ' estrela' : ''}`;
      const ang = (Math.PI * 2 * i / qtdPart) + (Math.random() - .5) * 0.55;
      const dist = (tipo === 'sete' ? 54 : 30) + Math.random() * (tipo === 'sete' ? 56 : 34);
      p.style.left = `${x}px`;
      p.style.top = `${y}px`;
      p.style.setProperty('--sx', `${Math.round(Math.cos(ang) * dist)}px`);
      p.style.setProperty('--sy', `${Math.round(Math.sin(ang) * dist - 18)}px`);
      p.style.setProperty('--dur', `${(420 + Math.random() * 240).toFixed(0)}ms`);
      fxCamada.append(p);
      setTimeout(() => p.remove(), 700);
    }
  }
  function voarMoedasPlacar(x, y, qtdMoedas = 4, comSom = true) {
    if (semMov?.matches) return;
    const alvo = $('.ck-placar-moeda');
    if (!alvo) return;
    const ra = alvo.getBoundingClientRect();
    const tx = ra.left + ra.width / 2, ty = ra.top + ra.height / 2;
    limparFxSeLotado(42);
    for (let i = 0; i < qtdMoedas; i++) {
      const atraso = i * 48;
      setTimeout(() => {
        if (!painel.isConnected) return;
        const m = document.createElement('span');
        m.className = 'ck-moeda-voo';
        m.innerHTML = FS(18);
        const ox = x + (Math.random() - .5) * 26;
        const oy = y + (Math.random() - .5) * 18;
        const dx = tx - ox, dy = ty - oy;
        const midX = dx * 0.45 + (Math.random() - .5) * 70;
        const midY = Math.min(dy * 0.45, -40) - 35 - Math.random() * 35;
        m.style.left = `${ox}px`;
        m.style.top = `${oy}px`;
        m.style.setProperty('--mx', `${Math.round(midX)}px`);
        m.style.setProperty('--my', `${Math.round(midY)}px`);
        m.style.setProperty('--tx', `${Math.round(dx)}px`);
        m.style.setProperty('--ty', `${Math.round(dy)}px`);
        fxCamada.append(m);
        setTimeout(() => {
          m.remove();
          pulsarPlacar(qtdMoedas >= 4 ? 'quente' : 'clique');
          if (comSom && i < 3) som.plim(i);
        }, 420);
      }, atraso);
    }
  }

  // ---- Alavanca: cada clique é um giro numerado; os rolos mostram o mesmo resultado que o
  // servidor vai contar (cassino-clicker.js, giro). 7-7-7 multiplica o clique. ----
  function girarRolos(simbolos) {
    const rolos = camada.ownerDocument.querySelectorAll('.ck-painel .ck-rolo');
    const doisSetes = simbolos.filter(s => s === 'sete').length === 2;
    slot.classList.toggle('quase', doisSetes);
    rolos.forEach((rolo, i) => {
      const img = rolo.firstElementChild;
      rolo.classList.remove('gira', 'eh-sete'); void rolo.offsetWidth; rolo.classList.add('gira');
      clearTimeout(rolo._t1); clearTimeout(rolo._t2);
      rolo._t1 = setTimeout(() => {
        img.src = simbolo(simbolos[i]);
        rolo.classList.toggle('eh-sete', simbolos[i] === 'sete');
      }, 50 + i * 55);
      // tira a classe por tempo, não por animationend: com a janela escondida a animação não anda
      rolo._t2 = setTimeout(() => rolo.classList.remove('gira'), 260 + i * 55);
      som.parar(i);
    });
  }
  function mostrarWin() {
    const win = $('.ck-slot-win');
    win.hidden = false; win.classList.remove('mostra'); void win.offsetWidth; win.classList.add('mostra');
    slot.classList.remove('premio'); void slot.offsetWidth; slot.classList.add('premio');
    clearTimeout(win._t); win._t = setTimeout(() => { win.hidden = true; slot.classList.remove('premio'); }, 1250);
  }
  function clicar(ev) {
    const e = estado();
    if (!e?.clicker) return;
    const t = agora(), c = e.clicker;
    while (recentes.length && t - recentes[0] > 1000) recentes.shift();
    if (recentes.length >= K.CLIQUES_POR_SEGUNDO) return; // o servidor não aceitaria
    recentes.push(t);
    const k = (c.stats.giros || 0) + enviandoN + pend;
    const rolos = K.giro(c, k), sete = K.eh777(rolos);
    const v = K.valorClique(c, ctxDe(e), t) * (sete ? K.mult777(c) : 1);
    pend++; pendValor += v;
    const agoraMs = performance.now();
    streakAudio = agoraMs - ultCliqueMs < 650 ? Math.min(ESCALA_CLIQUE.length - 1, streakAudio + 1) : 0;
    ultCliqueMs = agoraMs;
    ritmoCliques = Math.min(1, ritmoCliques + (sete ? 0.55 : 0.16));
    const aq = R.alavancaQuenteRestante(e, t) > 0;
    const azarao = K.buffDe(c, 'azarao', t);
    const r = slot.getBoundingClientRect();
    const x = ev?.clientX || r.left + r.width / 2, y = ev?.clientY || r.top + r.height / 3;
    const nivelPop = sete ? 'sete' : (azarao || aq || ritmoCliques >= 0.65) ? 'quente' : 'normal';
    soltarPopF(sete ? `7-7-7! +${fmtF(v)}` : `+${fmtF(v)}`, x + (Math.random() - .5) * 26, y - 10, nivelPop);
    estourarParticulas(x, y, sete ? 14 : (aq || azarao) ? 6 : 4, sete ? 'sete' : (aq || azarao) ? 'quente' : 'ouro');
    if (sete) {
      voarMoedasPlacar(x, y, 5, true);
      pulsarPlacar('jackpot');
    } else {
      pulsarPlacar(aq || azarao ? 'quente' : 'clique');
      if (streakAudio >= 3 && streakAudio % 2 === 1) voarMoedasPlacar(x, y, 1, false);
    }
    som.puxar(streakAudio, aq || azarao);
    slot.classList.remove('puxou'); void slot.offsetWidth; slot.classList.add('puxou');
    girarRolos(rolos);
    if (sete) { mostrarWin(); som.sete(); }
    const atrasoLote = azarao && azarao.ate - t < 1100 ? Math.max(60, azarao.ate - t - 180) : 1000;
    if (!timerLote) timerLote = setTimeout(mandarCliques, atrasoLote);
    desenharContador();
  }

  function pulsarFps(delta) {
    if (!(delta > 0) || semMov?.matches) return;
    const fpsEl = $('.ck-fps');
    if (!fpsEl) return;
    fpsEl.classList.remove('ck-fps-pulso');
    void fpsEl.offsetWidth;
    fpsEl.classList.add('ck-fps-pulso');
    const r = fpsEl.getBoundingClientRect();
    if (r.width > 0) {
      const pop = document.createElement('div');
      pop.className = 'ck-fps-delta';
      pop.textContent = `+${fmtF(delta)} F$/s`;
      pop.style.left = `${r.left + Math.min(r.width * 0.65, 110)}px`;
      pop.style.top = `${r.top - 4}px`;
      fxCamada.append(pop);
      setTimeout(() => pop.remove(), 1050);
    }
  }
  function animarNovaMesa(id) {
    if (semMov?.matches) return;
    requestAnimationFrame(() => {
      const pcs = cenaEl.querySelectorAll(`.cassino-obj[data-tipo="${id}"]`);
      const ultima = pcs[pcs.length - 1];
      if (!ultima) return;
      ultima.classList.remove('cas-cai');
      void ultima.offsetWidth;
      ultima.classList.add('cas-cai');
      const r = ultima.getBoundingClientRect();
      if (r.width > 0) estourarParticulas(r.left + r.width / 2, r.top + r.height * 0.6, 10, 'ouro');
    });
  }

  async function comprar(id, q) {
    await esvaziarCliques();
    const eAntes = estado();
    const antes = eAntes.clicker.maq[id] || 0, reformaAntes = K.reformas(eAntes.clicker);
    const fpsAntes = K.fpsAgora(eAntes.clicker, ctxDe(eAntes), agora());
    const r = await acao('clicker', { op: 'comprar', id, qtd: q });
    if (!r) return;
    som.comprar();
    const eDepois = estado(), c = eDepois.clicker;
    const fpsDepois = K.fpsAgora(c, ctxDe(eDepois), agora());
    // o que mudou no salão com esta compra, do mais raro pro mais comum
    const nome = K.MAQ[id].nome, n = c.maq[id], obra = K.reformas(c), mat = K.materialDe(n);
    const subiuMesa = !antes || mat > K.materialDe(antes) || K.mesasDe(id, n) > K.mesasDe(id, antes);
    if (obra > reformaAntes) {
      showToast(`Boteco: ${K.REFORMA[obra - 1].nome}!`, 'success', 3500);
      fx?.estourarTela(window.innerWidth * 0.4, window.innerHeight * 0.45, 'confete', 20);
    }
    if (!antes) showToast(`${nome} chegou! Já está no ${nomeAndar(K.andarDe(id))}.`, 'success', 3500);
    else if (mat > K.materialDe(antes)) showToast(`${nome}: acabamento em ${K.MATERIAIS[mat].nome.toLowerCase()} nas mesas, e rende o dobro!`, 'success', 3500);
    else if (r.marco) showToast(`${nome} chegou a ${n}: rende o dobro!`, 'success', 3500);
    else if (K.mesasDe(id, n) > K.mesasDe(id, antes)) {
      const fora = R.semLugar(estado(), id);
      showToast(fora ? `Mais uma mesa de ${nome.toLowerCase()}, mas não coube. Amplie o salão na Loja ou abra espaço em Editar.` : `Mais uma mesa de ${nome.toLowerCase()} no salão.`, fora ? 'info' : 'success', 3500);
    }
    if (r.novas?.length) avisarConquistas(r.novas, r.pioneiros);
    desenhar();
    pulsarFps(fpsDepois - fpsAntes);
    if (subiuMesa) animarNovaMesa(id);
  }
  async function comprarAndar() {
    await esvaziarCliques();
    const r = await acao('clicker', { op: 'andar' });
    if (!r) return;
    som.andar();
    const a = K.ANDAR[r.andar];
    fx?.estourarTela(window.innerWidth * 0.42, window.innerHeight * 0.42, 'confete', 24);
    showToast(`${a.nome} (${a.tema}) aberto! Libera ${listaNomes(liberaDo(a))}.`, 'success', 4500);
    if (r.novas?.length) avisarConquistas(r.novas, r.pioneiros);
    irAndar(r.andar);
    desenhar();
  }
  async function simples(op, id, msg) {
    await esvaziarCliques();
    const eAntes = estado();
    const fpsAntes = K.fpsAgora(eAntes.clicker, ctxDe(eAntes), agora());
    const r = await acao('clicker', { op, id });
    if (!r) return;
    som.comprar();
    showToast(msg, 'success', 3000);
    if (r.novas?.length) avisarConquistas(r.novas, r.pioneiros);
    desenhar();
    const eDepois = estado();
    pulsarFps(K.fpsAgora(eDepois.clicker, ctxDe(eDepois), agora()) - fpsAntes);
  }
  async function cambio() {
    await esvaziarCliques();
    const r = await acao('clicker', { op: 'cambio' });
    if (!r) return;
    tocar('cassino/sons/moedas-4.ogg', 0, .55);
    const placar = $('.ck-placar-moeda')?.getBoundingClientRect();
    const ox = placar ? placar.left + placar.width / 2 : window.innerWidth * 0.5;
    const oy = placar ? placar.top + placar.height / 2 : window.innerHeight * 0.35;
    estourarParticulas(ox, oy, 10, 'ouro');
    fx?.voarCoinsHud(ox, oy, 6);
    voar(`+${r.coins.toLocaleString('pt-BR')} coins`, window.innerWidth * 0.5, window.innerHeight * 0.36, 'coin');
    showToast(`Câmbio: ${fmtF(r.preco)} F$ viraram ${r.coins.toLocaleString('pt-BR')} coins na carteira.`, 'success', 3500);
    if (r.novas?.length) avisarConquistas(r.novas, r.pioneiros);
    desenhar();
  }
  async function patrocinar(id) {
    await esvaziarCliques();
    const r = await acao('patrocinio', { id });
    if (!r) return;
    som.andar();
    fx?.estourarTela(window.innerWidth * 0.5, window.innerHeight * 0.42, 'ouro', 14);
    const p = R.PATROCINIOS[id];
    showToast(`Patrocínio ativado: ${p.nome} (${p.desc})!`, 'success', 4000);
    desenhar();
  }
  const fmtMult = m => (Math.round(m * 10) / 10).toLocaleString('pt-BR');
  async function pegarEvento(id, ev) {
    const r = await acao('clicker', { op: 'evento', id, prato: 'auto' });
    if (!r) return;
    const nomePrato = r.pratoServido ? (R.COZINHA[r.pratoServido]?.nome || R.ITENS[r.pratoServido]?.nome || r.pratoServido) : '';
    const limite = r.menor ? ` (mais fraco: os ${K.EVENTOS[r.tipo].cota} inteiros de hoje já foram)`
      : r.restam === 0 ? ' Foi o último inteiro dele por hoje.' : '';
    const turboNoiteTxt = r.turboNoite ? ` · 🔥 Noite Lotada: +${r.turboNoite}m Turbo 2× na Fazenda!` : '';
    const msg = (r.tipo === 'baleia'
      ? (r.pratoServido
        ? `Serviu ${nomePrato} pra Baleia! Tudo rende ×${fmtMult(r.buff.mult)} e ganhou +${(r.coinsPrato || 0).toLocaleString('pt-BR')} coins!`
        : `A baleia sentou pra jogar! Tudo rende ×${fmtMult(r.buff.mult)} enquanto ela ficar.`)
      : r.tipo === 'azarao' ? `O azarão apostou tudo: alavanca ×${fmtMult(r.buff.mult)} por ${Math.round(r.buff.dura / 1000)} s!`
      : r.tipo === 'fiado' ? `O freguês pagou o fiado: +${fmtF(r.valor)} F$${r.fazendaMin ? ` e +${r.fazendaMin} min na Fazenda!` : '.'}`
      : r.tipo === 'trapaceiro' ? `Pegou o trapaceiro! +${fmtF(r.valor)} F$${r.fazendaMin ? ` e +${r.fazendaMin} min na Fazenda!` : '.'}`
      : r.jeitinho ? `${r.pratoServido ? `Serviu ${nomePrato}: o ` : 'O '}fiscal deu um jeitinho: +${fmtF(r.valor)} F$.`
      : `${r.pratoServido ? `Mesmo com ${nomePrato}, o ` : 'O '}fiscal da Receita levou ${fmtF(r.perdeu)} F$.`) + turboNoiteTxt + limite;
    showToast(msg, r.tipo === 'fiscal' && !r.jeitinho ? 'error' : 'success', 4800);
    mostrarBannerEvento(r.tipo, msg);
    if (r.fazendaMin) mostrarBoostFazenda(`Fazenda +${r.fazendaMin} min!`, 'Plantações e fábricas adiantadas');
    else if (r.turboNoite) mostrarBoostFazenda(`🔥 Noite Lotada!`, `+${r.turboNoite} min Adubo Turbo 2× na Fazenda`);
    if (r.valor) {
      soltarPopF(`+${fmtF(r.valor)} F$`, ev.clientX, ev.clientY, 'evento');
      estourarParticulas(ev.clientX, ev.clientY, 12, 'sete');
      voarMoedasPlacar(ev.clientX, ev.clientY, 5, true);
      pulsarPlacar('jackpot');
    }
    if (r.tipo === 'fiscal' && !r.jeitinho) tocar.tom([[330, 0], [247, .12]], { onda: 'sawtooth', dura: .22, volume: .03 });
    else som.sete();
    if (r.novas?.length) avisarConquistas(r.novas, r.pioneiros);
    desenhar();
  }
  // Botões do clicker (painel, salão e Loja). Devolve true se tratou.
  function aoClicar(ev) {
    const b = ev.target.closest('button');
    if (!b) return false;
    const d = b.dataset;
    if (b === slot) { clicar(ev); return true; }
    if (!Object.keys(d).some(k => /^ck[A-Z]/.test(k))) return false;
    if (b.disabled) return true;
    const travado = b.getAttribute('aria-disabled') === 'true';
    const semF = () => {
      b.classList.remove('ck-shake'); void b.offsetWidth; b.classList.add('ck-shake');
      showToast('F$ insuficiente. Puxe a alavanca ou espere render.', 'error');
    };
    if (d.ckQtd && d.ckComprar == null) { qtd = d.ckQtd === 'max' ? 'max' : Number(d.ckQtd); desenhar(); if (d.ckLojaQtd != null) abrirLoja('maquinas'); return true; }
    if (d.ckAndarIr) { irAndar(d.ckAndarIr); som.elevador(); return true; }
    if (d.ckVelha != null) { clicar(ev); b.classList.remove('tapa'); void b.offsetWidth; b.classList.add('tapa'); return true; }
    if (d.ckComprar) { if (travado) semF(); else comprar(d.ckComprar, d.ckQtd === 'max' ? 'max' : Number(d.ckQtd || 1)); return true; }
    if (d.ckAndar != null) { if (travado) semF(); else comprarAndar(); return true; }
    if (d.ckMel) { if (travado) semF(); else simples('melhoria', d.ckMel, `${K.MELHORIAS[d.ckMel].nome}: ${K.MELHORIAS[d.ckMel].efeito.toLowerCase()}.`); return true; }
    if (d.ckGer) { if (travado) semF(); else simples('gerente', d.ckGer, `${K.MAQ[d.ckGer].nome} tem supervisor: rende mesmo com você fora.`); return true; }
    if (d.ckCambio != null) { if (travado) semF(); else cambio(); return true; }
    if (d.ckBonusDia != null) { if (travado) semF(); else comprarBonusDia(); return true; }
    if (d.ckAbrirSlot) { document.querySelector(`.salao-cartao[data-jogo="${d.ckAbrirSlot}"]`)?.click(); return true; }
    if (d.ckPat) { if (travado) semF(); else patrocinar(d.ckPat); return true; }
    if (d.ckEvento) { pegarEvento(Number(d.ckEvento), ev); return true; }
    if (d.ckCardapio != null) { if (abrirCardapio) abrirCardapio(); return true; }
    if (d.ckLoja) { abrirLoja(d.ckLoja); return true; }
    if (d.ckGToggle != null) { guardadas.recolhida = !guardadas.recolhida; guardarArrumacao(); desenhar(); return true; }
    if (d.ckElevToggle != null) {
      const recolhido = $('.ck-elevador').classList.toggle('recolhido');
      b.textContent = recolhido ? 'Andar ▸' : 'Andar ▾'; b.setAttribute('aria-expanded', String(!recolhido));
      return true;
    }
    if (d.ckTeste != null) { acao('injetarTeste', { tipo: 'fat' }).then(() => desenhar()); return true; }
    if (d.ckTesteEv != null) { acao('injetarTeste', { tipo: 'evento' }).then(() => desenhar()); return true; }
    return true;
  }
  painel.addEventListener('click', aoClicar);
  camada.addEventListener('click', aoClicar);
  // Segurar espaço/enter na máquina não vira autoclicker: só conta o aperto.
  slot.addEventListener('keydown', ev => { if (ev.repeat && (ev.key === ' ' || ev.key === 'Enter')) ev.preventDefault(); });

  // Segurar o clique do mouse/toque na alavanca (quando tiver upgrade Mola/Motor)
  let holdDelay = 0, holdInt = 0, holdX = 0, holdY = 0, holdAtivo = false;
  function pararSegurar() {
    if (!holdAtivo && !holdDelay && !holdInt) return;
    holdAtivo = false;
    clearTimeout(holdDelay); holdDelay = 0;
    clearInterval(holdInt); holdInt = 0;
    slot.classList.remove('segurando');
  }
  slot.addEventListener('pointerdown', ev => {
    if (ev.button != null && ev.button !== 0) return;
    const e = estado();
    const cps = K.velocidadeSegurar(e?.clicker);
    if (cps <= 0) return;
    pararSegurar();
    holdAtivo = true;
    holdX = ev.clientX; holdY = ev.clientY;
    const intervalo = Math.max(85, Math.round(1000 / cps));
    holdDelay = setTimeout(() => {
      holdDelay = 0;
      if (!holdAtivo) return;
      slot.classList.add('segurando');
      clicar({ clientX: holdX, clientY: holdY });
      holdInt = setInterval(() => {
        if (!holdAtivo || document.hidden || !slot.isConnected) { pararSegurar(); return; }
        clicar({ clientX: holdX, clientY: holdY });
      }, intervalo);
    }, 180);
  });
  slot.addEventListener('pointermove', ev => { if (holdAtivo) { holdX = ev.clientX; holdY = ev.clientY; } });
  slot.addEventListener('pointerup', pararSegurar);
  slot.addEventListener('pointercancel', pararSegurar);
  slot.addEventListener('pointerleave', pararSegurar);
  window.addEventListener('pointerup', pararSegurar);
  window.addEventListener('blur', pararSegurar);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pararSegurar(); });

  // ---- Desenho ----
  function desenharContador() {
    const e = estado();
    if (!e?.clicker) return;
    const t = agora(), c = e.clicker;
    const real = fatAgora(e, t);
    if (!Number.isFinite(fatVisual) || real < fatVisual || Math.abs(real - fatVisual) <= Math.max(0.5, real * 0.0015)) {
      fatVisual = real;
    } else {
      fatVisual += (real - fatVisual) * 0.28;
    }
    $('.ck-fat').textContent = fmtF(fatVisual);
    const baleia = K.buffDe(c, 'baleia', t), azarao = K.buffDe(c, 'azarao', t), b = azarao || baleia; // os dois juntos: a barra é do mais curto
    const aqMs = R.alavancaQuenteRestante(e, t);
    const placarEl = $('.ck-placar');
    if (placarEl) {
      const calorEfetivo = Math.max(ritmoCliques, b ? 0.9 : aqMs ? 0.72 : 0);
      placarEl.style.setProperty('--calor', calorEfetivo.toFixed(2));
      placarEl.classList.toggle('em-chamas', calorEfetivo >= 0.45);
    }
    const buff = $('.ck-buff');
    const fila = K.temFila(c, t) ? c.fila : null;
    if (fila && fila.ate !== filaVista) {
      if (fila.dura - (fila.ate - t) < 15e3) showToast(`Juntou fila na porta enquanto você esteve fora: tudo rende ×${K.FILA.mult} por ${tempoFila(fila.dura)}!`, 'success', 5000);
      filaVista = fila.ate;
    }
    buff.hidden = !b && !aqMs && !fila;
    if (b) {
      const s = Math.ceil((b.ate - t) / 1000);
      const total = b.dura || K.EVENTOS[b.tipo].dura; // sem dura: efeito de antes da atualização
      const pct = Math.max(0, Math.min(100, (b.ate - t) / total * 100));
      buff.style.setProperty('--pct', `${pct.toFixed(1)}%`);
      const segs = x => Math.ceil((x.ate - t) / 1000);
      por(buff, `${sprite(b.tipo, 22)}<span>${azarao && baleia ? `Azarão: alavanca <b>×${fmtMult(azarao.mult)}</b> · ${s} s<br>Baleia: tudo <b>×${fmtMult(baleia.mult)}</b> · ${segs(baleia)} s`
        : baleia ? `Baleia na casa: tudo <b>×${fmtMult(b.mult)}</b> · ${s} s` : `Sorte do azarão: alavanca <b>×${fmtMult(b.mult)}</b> · ${s} s`}</span>`
        + '<span class="ck-buff-barra" aria-hidden="true"><i></i></span>');
    } else if (aqMs) {
      const s = Math.ceil(aqMs / 1000);
      const pct = Math.max(0, Math.min(100, aqMs / R.ALAVANCA_QUENTE_MAX * 100));
      buff.style.setProperty('--pct', `${pct.toFixed(1)}%`);
      por(buff, `<img class="px-ic" src="cassino/ui/ic-fazenda.png" alt="" draggable="false"><span>Alavanca Quente (da Fazenda): clique <b>×2</b> · ${s}s</span><span class="ck-buff-barra" aria-hidden="true"><i></i></span>`);
    } else if (fila) {
      buff.style.setProperty('--pct', `${Math.max(0, Math.min(100, (fila.ate - t) / fila.dura * 100)).toFixed(1)}%`);
      por(buff, `${sprite('fiado', 22)}<span>Fila na porta: tudo <b>×${K.FILA.mult}</b> · ${tempoFila(fila.ate - t)}</span><span class="ck-buff-barra" aria-hidden="true"><i></i></span>`);
    }
    painel.classList.toggle('ck-com-baleia', Boolean(baleia) && !azarao);
    painel.classList.toggle('ck-com-jackpot', Boolean(azarao));
  }

  const nNoAndar = (e, id) => {
    const q = id === 'terreo' ? e.maquinas : e.andaresMaq?.[id] || {};
    return K.jogosDo(id).reduce((s, t) => s + (q[t] || 0), 0);
  };
  function htmlElevador(e, c, fat) {
    const prox = K.proximoAndar(c), atual = andar();
    return [...K.ANDARES].reverse().map(a => {
      const aberto = K.andarAberto(c, a.id);
      if (!aberto && a !== prox) {
        return `<li><button type="button" class="ck-piso fechado" data-andar="${a.id}" disabled title="${esc(a.nome)} (${esc(a.tema)}): abre depois" aria-label="${esc(a.nome)}, ainda fechado"><span class="ck-sigla">${a.sigla}</span></button></li>`;
      }
      if (!aberto) {
        const pode = a.custo <= fat;
        const dica = `${a.nome} (${a.tema}): à venda por ${fmtF(a.custo)} F$ (libera ${listaNomes(liberaDo(a))})`;
        return `<li><button type="button" class="ck-piso proximo${pode ? ' pode' : ''}" data-andar="${a.id}" data-ck-loja="predioF" title="${esc(dica)}" aria-label="${esc(dica)}"><span class="ck-sigla">${a.sigla}</span><small>${pode ? 'Abrir' : fmtF(a.custo)}</small></button></li>`;
      }
      return pisoAberto(e, a, atual);
    }).join('');
  }
  function pisoAberto(e, a, atual) {
    const n = nNoAndar(e, a.id), dica = `${a.nome} — ${a.tema}: ${n} ${n === 1 ? 'mesa' : 'mesas'}`;
    return `<li><button type="button" class="ck-piso${a.vip ? ' vip' : ''}" data-andar="${a.id}" data-ck-andar-ir="${a.id}" aria-pressed="${a.id === atual}" title="${esc(dica)}" aria-label="${esc(dica)}"><span class="ck-sigla">${a.sigla}</span><small>${n}</small></button></li>`;
  }

  const marcoInfo = n => {
    const prox = K.MARCOS.find(x => x > n), ant = [...K.MARCOS].reverse().find(x => x <= n) || 0;
    return { prox, pct: prox ? (n - ant) / (prox - ant) * 100 : 100 };
  };
  const qtdDe = (c, id, fat, q = qtd) => q === 'max' ? Math.max(1, K.maxCompravel({ maq: c.maq, fat }, id)) : q;
  function botaoCompra(c, id, fat, q = qtd, classe = '') {
    const qq = qtdDe(c, id, fat, q), custo = K.custoMaq(c, id, qq), pode = custo <= fat;
    return `<button type="button" class="cassino-preco ck-preco${pode ? ' pode' : ''}${classe}" data-ck-comprar="${id}" data-ck-qtd="${q}" ${pode ? '' : 'aria-disabled="true"'} aria-label="Comprar ${qq} ${esc(K.MAQ[id].nome)} por ${fmtF(custo)} F$" title="${qq} por ${fmtF(custo)} F$">`
      + `${q === 'max' ? `<span class="ck-preco-q">Máx${qq > 1 ? ` ${qq}` : ''}</span>` : q !== 1 ? `<span class="ck-preco-q">+${qq}</span>` : ''}<span class="ck-preco-v">${FS(13)}${fmtF(custo)}</span></button>`;
  }

  // Fama de um jogo: apostar nele de verdade faz a mesa daqui faturar mais.
  function famaDe(e, id) {
    const f = R.FAMA[id];
    if (!f) return null;
    const n = R.nivelFama(e, id), lenda = R.nivelLenda(e, id), feito = Math.floor(e.fama?.[id] || 0), meta = f.metas[n] ?? R.metaLenda(e, id);
    const conta = `${fmtF(feito)} de ${fmtF(meta)}`, casa = Math.round(R.LENDA_BONUS * 100);
    const bonus = [n ? `+${Math.round(n * K.FAMA_MULT * 100)}%` : '', lenda ? `casa +${lenda * casa}%` : ''].filter(Boolean).join(' · ');
    return { n, lenda, bonus, resumo: f.maos ? `${conta} mãos` : `${conta} ${f.jogo}`,
      dica: `Fama: ${f.maos ? 'jogue poker valendo coins' : 'aposte ' + f.jogo}. Cada estrela dá +${Math.round(K.FAMA_MULT * 100)}% de F$ neste jogo; depois da 5ª, cada vez que o total dobra a casa toda ganha +${casa}%, sem limite. Com ${R.MESA_CHEIA.pessoas} pessoas ou mais na mesa sobe mais rápido. Zera na temporada.`,
      estrelas: `<span class="cassino-fama">${'★'.repeat(n)}<i>${'★'.repeat(f.metas.length - n)}</i>${lenda ? ` +${lenda}` : ''}</span>` };
  }
  // Bônus do dia: 1 hora de produção vira um bônus dos slots, guardado até abrir.
  function htmlBonusDia(e, fat, t) {
    const b = R.BONUS_DIA, aposta = b.aposta.toLocaleString('pt-BR'), libera = R.bonusDiaLiberado(e), guardado = R.bonusDiaGuardado(e), hoje = e.bonusDia?.dia === R.diaDe(t);
    const custo = libera ? R.custoBonusDia(e, t) : 0;
    return linhaLoja({
      arte: '<img class="ck-px" src="cassino/bau.png" width="32" height="32" alt="" draggable="false">',
      nome: guardado ? 'Seu bônus está guardado' : 'Bônus do dia', selo: guardado ? 'Pronto' : '',
      texto: guardado ? `Escolha onde abrir. A aposta é de ${aposta} coins e já está paga.`
        : !libera ? `Um bônus por dia nos Portais ou nos Paraguaios, pago com F$. Libera com a primeira mesa de ${esc(K.MAQ[b.maquina].nome)}.`
        : `Um bônus nos Portais ou nos Paraguaios com aposta de ${aposta}, pago com ${b.horas} hora de produção. Um por dia.`,
      botoes: guardado ? '<button type="button" class="cassino-preco pode" data-ck-abrir-slot="portais">Portais</button><button type="button" class="cassino-preco pode" data-ck-abrir-slot="comilanca">Paraguaios</button>'
        : !libera ? '<span class="loja-dica-estado">Bloqueado</span>'
        : hoje ? '<span class="loja-dica-estado">Amanhã tem outro</span>'
        : botaoF(`data-ck-bonus-dia aria-label="Comprar o bônus do dia por ${fmtF(custo)} F$"`, custo, fat, 'Comprar'),
      classe: guardado ? ' concluido' : libera ? '' : ' bloqueado',
    });
  }
  async function comprarBonusDia() {
    await esvaziarCliques();
    const r = await acao('bonusDia');
    if (!r) return;
    som.andar();
    fx?.estourarTela(window.innerWidth * 0.5, window.innerHeight * 0.42, 'ouro', 14);
    showToast('Bônus do dia guardado! Escolha onde abrir: Portais ou Paraguaios.', 'success', 4500);
    desenhar();
  }
  // Compras no painel: bandeja de upgrades 1-clique (Cookie Clicker), máquinas liberadas e próximo andar.
  function htmlCompras(e, c, fat) {
    const ctx = ctxDe(e), geral = K.multGeral(c, ctx);
    const seletor = [1, 10, 100, 'max'].map(q => `<button type="button" class="ck-qtd" data-ck-qtd="${q}" aria-pressed="${q === qtd}">${q === 'max' ? 'Máx' : `×${q}`}</button>`).join('');
    let h = '';
    // Bandeja rápida de upgrades liberados (estilo Cookie Clicker: 1 clique compra direto)
    const upLib = Object.keys(K.MELHORIAS)
      .filter(id => !c.mel[id] && K.melhoriaLiberada(c, id))
      .sort((a, b) => K.MELHORIAS[a].custo - K.MELHORIAS[b].custo);
    if (upLib.length) {
      const prontosUp = upLib.filter(id => K.MELHORIAS[id].custo <= fat).length;
      h += `<div class="ck-up-bandeja"><div class="ck-up-cab"><span>Melhorias rápidas${prontosUp ? ` <b>(${prontosUp})</b>` : ''}</span>`
        + `<button type="button" class="ck-up-ver" data-ck-loja="melhoriasF">Ver todas (${upLib.length})</button></div><div class="ck-up-grade">`
        + upLib.slice(0, 6).map(id => {
          const m = K.MELHORIAS[id], pode = m.custo <= fat;
          return `<button type="button" class="ck-up-slot${pode ? ' pode' : ''}" data-ck-mel="${id}" ${pode ? '' : 'aria-disabled="true"'} title="${esc(m.nome)} — ${esc(m.efeito)} · ${fmtF(m.custo)} F$" aria-label="Comprar ${esc(m.nome)} por ${fmtF(m.custo)} F$">${arteMelhoria(m, 26)}<small>${fmtF(m.custo)}</small></button>`;
        }).join('') + `</div></div>`;
    }
    h += `<div class="ck-compras-cab"><span>Jogos</span><span class="ck-qtds" role="group" aria-label="Quantas comprar">${seletor}</span></div>`;
    const liberadas = K.IDS.filter(id => K.maqLiberada(c, id));
    for (const id of liberadas) {
      const n = c.maq[id] || 0, { prox, pct } = marcoInfo(n), g = R.semLugar(e, id), mat = K.materialDe(n), mesa = K.proximaMesa(id, n), fama = famaDe(e, id);
      const qq = qtdDe(c, id, fat, qtd), pode = K.custoMaq(c, id, qq) <= fat;
      const rende = n ? `${fmtF(K.fpsMaquina(c, id, ctx, geral))} F$/s` : `cada uma ${fmtF(K.MAQ[id].fps * K.multMaquina(c, id, ctx) * geral)} F$/s`;
      h += `<div class="ck-compra${n ? '' : ' nova'}${pode ? ' pode-comprar' : ''}">${sprite(id, 30)}`
        + `<span class="ck-compra-nome"><span class="ck-compra-topo"><b>${esc(K.MAQ[id].nome)}</b>${n ? `<span class="ck-qtd-tem">${n.toLocaleString('pt-BR')}</span>` : ''}</span><small>${rende}${fama?.n ? ` · <span class="cassino-fama" title="${esc(fama.dica)}">${fama.n}★${fama.lenda ? `+${fama.lenda}` : ''}</span>` : ''}${ctx.lugar[id] ? ` · <span class="ck-lugar-tag" title="Bônus pela arrumação do salão">${bonusPct(ctx.lugar[id])}</span>` : ''}${g ? ` · <span class="ck-guardada" title="O jogo rende igual. Abra espaço em Editar salão pra mesa aparecer">${g} mesa${g > 1 ? 's' : ''} sem lugar</span>` : ''}</small></span>`
        + botaoCompra(c, id, fat)
        + (n ? `<div class="ck-marco-linha" title="${mesa ? `Com ${mesa} chega mais uma mesa. ` : ''}${prox ? `Com ${prox} rende o dobro${K.materialDe(prox) > mat ? ` e as mesas ganham acabamento em ${K.MATERIAIS[mat + 1].nome.toLowerCase()}` : ''}` : 'Todos os marcos alcançados'}"><span class="ck-marco"><i style="width:${pct}%"></i></span><small>${prox ? `${n}/${prox}` : 'MAX'}</small></div>` : '')
        + '</div>';
    }
    const missao = R.verMissao(e, agora());
    h += `<p class="ck-missao${missao.pronta ? ' pronta' : ''}"><b>Missão do dia</b> ${esc(missao.texto)} <span>${missao.pronta ? `feita, +${fmtF(missao.premio)} F$` : `${missao.feito}/${missao.meta}`}</span></p>`;
    h += `<div class="ck-clientes" title="Prêmios inteiros que cada um ainda tem. Todo dia chegam mais, e o que sobra fica guardado por até ${K.EVENTO_GUARDA} dias"><b>Clientes especiais</b><ul>${K.eventosDisponiveis(c).map(tipo => {
      const n = K.eventosInteiros(c, agora(), tipo), nome = K.EVENTOS[tipo].nome;
      return `<li class="${n ? '' : 'acabou'}" title="${esc(nome)}: ${esc(K.ofertaEvento(c, tipo))}. ${n ? `${n} ${n > 1 ? 'inteiros' : 'inteiro'} hoje` : 'Os inteiros de hoje acabaram: até amanhã ele vem mais fraco'}">${sprite(tipo, 22)}<span>${n}</span></li>`;
    }).join('')}</ul></div>`;
    const obra = K.REFORMA[K.reformas(c)];
    if (obra && andar() === 'terreo') h += `<p class="ck-obra" title="O boteco se conserta conforme cresce">Reforma do boteco ${K.reformas(c)}/${K.REFORMA.length} · com mais ${obra.em - K.unidadesBoteco(c)}: ${esc(obra.nome)}</p>`;
    const trancada = K.IDS.find(id => !K.maqLiberada(c, id));
    const a = K.proximoAndar(c);
    if (a) {
      const pode = a.custo <= fat;
      h += `<div class="ck-compra ck-compra-andar${pode ? ' pode-comprar' : ''}">${sprite(trancada || 'cadeado', 30)}`
        + `<span class="ck-compra-nome"><b>${esc(a.nome)} · ${esc(a.tema)}</b><small>Libera ${esc(listaNomes(liberaDo(a)))}</small></span>`
        + `<button type="button" class="cassino-preco ck-preco${pode ? ' pode' : ''}" data-ck-andar ${pode ? '' : 'aria-disabled="true"'} aria-label="Abrir o ${esc(a.nome)} por ${fmtF(a.custo)} F$"><span class="ck-preco-q">Abrir</span><span class="ck-preco-v">${FS(13)}${fmtF(a.custo)}</span></button></div>`;
    }
    const prontas = Object.keys(K.MELHORIAS).filter(id => !c.mel[id] && K.melhoriaLiberada(c, id) && K.MELHORIAS[id].custo <= fat).length;
    const feitas = Object.keys(c.conq || {}).length;
    h += `<div class="ck-compras-pe">`
      + `<button type="button" class="ck-link${prontas ? ' chama' : ''}" data-ck-loja="melhoriasF">${prontas ? `${prontas} ${prontas > 1 ? 'melhorias' : 'melhoria'}!` : 'Melhorias'}</button>`
      + `<button type="button" class="ck-link" data-ck-loja="conquistasF" title="Ver conquistas do clicker">${ICONE_TROFEU}${feitas}/${TOTAL_CONQ}</button>`
      + `<button type="button" class="ck-link" data-ck-loja="cambio">${ICONE_TROCA}Economia</button></div>`;
    return h;
  }

  // Editor do salão: a regra de cada jogo do andar e quanto a arrumação está rendendo. Enquanto
  // arrasta, `layout` é como ficaria se soltasse agora.
  let previa = null; // fica guardada: a tela se redesenha sozinha no meio do arrasto
  function previaLugar(layout = null) {
    previa = layout;
    const e = estado(), c = e?.clicker, aqui = andar();
    if (!c || !editando()) return;
    const atual = aqui === 'terreo' ? e.layout : e.andaresLayout?.[aqui];
    const mesas = R.lugaresDe(e, layout || atual), ctx = ctxDe(e);
    const agoraFps = K.fpsBase(c, ctx), lugar = layout ? R.bonusLugar(e, { andar: aqui, layout }) : ctx.lugar;
    const novoFps = layout ? K.fpsBase(c, { ...ctx, lugar }) : agoraFps, dif = novoFps - agoraFps;
    for (const m of mesas) {
      const el = cenaEl.querySelector(`.cassino-obj[data-tipo="${m.tipo}"][data-i="${m.i}"]`);
      if (!el) continue;
      let tag = el.querySelector('.ck-bonus');
      if (!tag) { tag = document.createElement('span'); tag.className = 'ck-bonus'; el.append(tag); }
      tag.textContent = bonusPct(m.bonus); tag.dataset.ok = m.bonus >= R.REGRAS_LUGAR[m.tipo].max - 1e-9 ? 'cheio' : m.bonus ? 'meio' : 'nada';
    }
    const tem = K.jogosDo(aqui).filter(id => c.maq[id] > 0);
    gEl.classList.toggle('recolhida', guardadas.recolhida);
    const difTxt = Math.abs(dif) < agoraFps * 1e-6 ? '' : `${dif > 0 ? '+' : ''}${(dif / agoraFps * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
    const btnsG = `<span class="ck-guardadas-acoes">`
      + `<button type="button" class="ck-g-btn" data-ck-g-toggle title="${guardadas.recolhida ? 'Abrir a Arrumação' : 'Minimizar a Arrumação'}" aria-label="${guardadas.recolhida ? 'Abrir a Arrumação' : 'Minimizar a Arrumação'}">${guardadas.recolhida ? '+' : '−'}</button>`
      + `</span>`;
    por(gEl, `<p class="ck-guardadas-titulo" title="Arraste pra mudar de lugar"><span>Arrumação <small>${fmtF(novoFps)} F$/s</small></span>`
      + `<b class="ck-dif${Math.abs(dif) < agoraFps * 1e-6 ? '' : dif > 0 ? ' sobe' : ' desce'}">${difTxt}</b>${btnsG}</p>`
      + (guardadas.recolhida ? '' : (tem.length ? `<ul>${tem.map(id => {
        const g = R.REGRAS_LUGAR[id], fora = R.semLugar(e, id), v = lugar[id] || 0;
        return `<li>${sprite(id, 24)}<span><b>${esc(K.MAQ[id].nome)}</b><small>${esc(g.dica)}${fora ? ` · ${fora} sem lugar` : ''}</small></span><em data-ok="${v >= g.max - 1e-9 ? 'cheio' : v ? 'meio' : 'nada'}">${bonusPct(v)}</em></li>`;
      }).join('')}</ul>` : '<p class="ck-guardadas-vazio">Compre um jogo deste andar pra arrumar.</p>')));
    posicionarArrumacao(); // aberto ou com mais jogos ele cresce: confere a borda
  }

  function detalheMult(c, ctx) {
    const partes = [];
    const nConq = Object.keys(c.conq || {}).length;
    if (nConq) partes.push(`Conquistas: +${Math.round(K.bonusConquistas(c) * 100)}%`);
    const casa = K.bonusCasa(c);
    if (casa) partes.push(`Mesas antigas: +${Math.round(casa * 100)}%`);
    const mg = K.marcosGerais(c);
    if (mg) partes.push(`Marcos gerais: ×${(K.MARCO_GERAL ** mg).toFixed(2).replace('.', ',')}`);
    const bCard = ctx.cardapioBonus != null ? ctx.cardapioBonus : (ctx.cardapio || 0) * K.CARDAPIO_MULT;
    if (bCard > 0) partes.push(`Cardápio: +${Math.round(bCard * 100)}%`);
    if (ctx.imperioFps > 0) partes.push(`Império: +${Math.round(ctx.imperioFps * 100)}%`);
    if (ctx.cast) partes.push(`Gerente: +${Math.round((K.GERENTE_GERAL - 1) * 100)}%`);
    return partes.length ? partes.join(' · ') : 'Ganhe conquistas e ative o cardápio do bar pra multiplicar!';
  }

  // Na casa de um amigo: só o elevador (dos andares que essa pessoa já abriu) e a placa.
  function desenharVisita(e) {
    painel.hidden = true; camada.hidden = !e.clicker;
    cenaEl.classList.toggle('com-clicker', Boolean(e.clicker));
    if (!e.clicker) return;
    const abertos = K.andaresAbertos(e.clicker), aqui = abertos.find(a => a.id === andar()) || K.ANDAR.terreo;
    por($('.ck-pisos'), [...abertos].reverse().map(a => pisoAberto(e, a, aqui.id)).join(''));
    const placa = $('.ck-placa-andar');
    placa.dataset.andar = aqui.id; placa.hidden = false;
    por(placa, `<span class="ck-sigla">${aqui.sigla}</span><span class="ck-placa-txt"><b>${esc(aqui.nome)}</b><small>${esc(aqui.tema)}</small></span>`);
  }

  function desenhar() {
    const amigo = visita();
    camada.classList.toggle('visita', Boolean(amigo));
    if (amigo) return desenharVisita(amigo.estado);
    const e = estado();
    const ligado = Boolean(e?.clicker) && visivel();
    painel.hidden = !ligado; camada.hidden = !ligado;
    cenaEl.classList.toggle('com-clicker', ligado);
    if (!ligado) return;
    const c = e.clicker, t = agora(), ctx = ctxDe(e), fat = fatGasto(e, t);
    // temporada nova (clicker zerado): esquece os cliques pendentes e volta pro térreo
    if (sementeVista !== c.semente) {
      if (sementeVista != null && andar() !== 'terreo') irAndar('terreo');
      sementeVista = c.semente; pend = 0; pendValor = 0;
    }
    desenharContador();
    const mult = K.multGeral(c, ctx);
    const multBtn = $('.ck-mult-pilula');
    if (multBtn) {
      multBtn.title = `${detalheMult(c, ctx)} — clique pra ver conquistas`;
      por(multBtn, `×${mult.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
    }
    por($('.ck-fps'), `<b>${fmtF(K.fpsAgora(c, ctx, t))}</b> F$/s faturando sozinho`);
    const imp = R.nivelImperio(e);
    const harmTodos = R.harmonizacaoAtiva(e, t);
    const harmAqui = harmTodos[andar()];
    const ativosPat = Object.keys(R.PATROCINIOS).filter(id => R.patrocinioAtivo(e, id, t)).length;
    const chipBar = $('[data-ck-cardapio]');
    const chipEco = $('.ck-sinergia-bar [data-ck-loja="cambio"]');
    if (chipBar) {
      por(chipBar, `<img class="px-ic" src="cassino/bar_cerveja.png" alt="" draggable="false"><span class="ck-sin-txt"><span>Bar <b>+${Math.round((ctx.cardapioBonus || 0) * 100)}%</b></span>${harmAqui?.bonus ? `<small class="ok">Andar +${Math.round(harmAqui.bonus * 100)}%</small>` : ''}</span>`);
    }
    if (chipEco) {
      por(chipEco, `<img class="px-ic" src="cassino/ui/ic-coroa.png" alt="" draggable="false"><span class="ck-sin-txt"><span><b>${esc(imp.nome)}</b>${imp.fps ? ` +${Math.round(imp.fps * 100)}%` : ''}</span>${ativosPat ? `<small class="ativo">${ativosPat} patrocínio${ativosPat > 1 ? 's' : ''}</small>` : '<small>Patrocínios</small>'}</span>`);
    }
    const vc = K.valorClique(c, ctx, t), m7 = K.mult777(c);
    slot.setAttribute('aria-label', `Puxar a alavanca: +${fmtF(vc)} F$ por giro, 7-7-7 vale ${m7}×`);
    $('.ck-slot-letreiro').textContent = K.maquinaTorta(c) ? 'NO TAPA' : `7·7·7 ×${m7}`;
    $('.ck-slot-valor').textContent = `+${fmtF(vc)} F$`;
    const giros = c.stats.giros || 0, setes = c.stats.setes || 0;
    const subiuGiro = ultGiros !== null && giros > ultGiros;
    const subiuSete = ultSetes !== null && setes > ultSetes;
    ultGiros = giros;
    ultSetes = setes;
    const dicaEl = $('.ck-slot-dica');
    const cpsHold = K.velocidadeSegurar(c);
    por(dicaEl, `<b>7-7-7</b> (${Math.round(K.chance777(c) * 100)}%) paga <b>${m7}×</b>${giros ? ` · <span class="ck-giros-num">${giros.toLocaleString('pt-BR')}</span> giros (<span class="ck-setes-num">${setes}× 777</span>)` : ''}${cpsHold ? ` · <span class="ck-hold-tag" title="Mantenha o clique pressionado na alavanca para puxar automaticamente">Segurar <b>${cpsHold}/s</b></span>` : ''}`);
    if (subiuGiro) {
      const gNum = dicaEl?.querySelector('.ck-giros-num');
      if (gNum) { gNum.classList.remove('pulso'); void gNum.offsetWidth; gNum.classList.add('pulso'); }
    }
    if (subiuSete) {
      const sNum = dicaEl?.querySelector('.ck-setes-num');
      if (sNum) { sNum.classList.remove('jackpot'); void sNum.offsetWidth; sNum.classList.add('jackpot'); }
    }
    por($('.ck-compras'), htmlCompras(e, c, fat));
    por($('.ck-pisos'), htmlElevador(e, c, fat));
    const aqui = K.ANDAR[andar()] || K.ANDAR.terreo;
    const placa = $('.ck-placa-andar');
    placa.dataset.andar = aqui.id;
    const iconeDe = id => R.CULTURAS[id]?.icone || R.ITENS[id]?.icone || '';
    const nomeDe = id => R.CULTURAS[id]?.produto || R.COZINHA[id]?.nome || id;
    const harmIcons = harmAqui ? `<button type="button" class="ck-placa-harm${harmAqui.noiteLotada ? ' noite-lotada' : ''}" data-ck-cardapio title="Harmonização do ${esc(aqui.nome)} (+${Math.round(harmAqui.bonus * 100)}% F$/s${harmAqui.noiteLotada ? ' · 🔥 Noite Lotada ativa!' : ''} · gira em ${R.diasRestantesHarm(t)}d) — clique pra abrir o Cardápio">`
      + (harmAqui.noiteLotada ? `<span class="ck-placa-noite" title="Noite Lotada 3/3 ativa">🔥</span>` : '')
      + harmAqui.favoritos.map(id => {
        const ehEst = id === harmAqui.estrela;
        return `<span class="ck-ph-ic${harmAqui.ativos.includes(id) ? ' ok' : ''}${ehEst ? ' estrela' : ''}" title="${ehEst ? '★ Prato Estrela: ' : ''}${esc(nomeDe(id))}${harmAqui.ativos.includes(id) ? ' (no cardápio ✓)' : ' (faltando no cardápio)'}"><img src="cassino/${iconeDe(id)}.png" alt="" draggable="false"></span>`;
      }).join('')
      + `<b class="ck-ph-pct${harmAqui.bonus ? ' ok' : ''}">+${Math.round(harmAqui.bonus * 100)}%</b></button>` : '';
    por(placa, `<span class="ck-sigla">${aqui.sigla}</span><span class="ck-placa-txt"><b>${esc(aqui.nome)}</b><small>${esc(aqui.tema)}</small></span>${harmIcons}`);
    placa.hidden = editando();
    gEl.hidden = !editando();
    if (editando()) previaLugar(previa);
    else previa = null;
    $('.ck-teste-barra').hidden = !teste();
    slot.classList.toggle('velha', K.maquinaTorta(c));
  }

  // ---- Renda passiva: as máquinas do andar soltam o que renderam (a cada 1 s) ----
  function soltarGanho() {
    const e = estado();
    if (!e?.clicker || document.hidden) return;
    const c = e.clicker;
    const pecas = [...cenaEl.querySelectorAll('.cassino-obj')].filter(p => K.MAQ[p.dataset.tipo] && c.maq[p.dataset.tipo] > 0);
    if (!pecas.length) return;
    const p = pecas[Math.floor(Math.random() * pecas.length)], tipo = p.dataset.tipo, t = agora();
    const baleia = K.buffDe(c, 'baleia', t)?.mult || 1;
    // o que UMA máquina daquele tipo rende por segundo
    const v = K.fpsMaquina(c, tipo, ctxDe(e)) / c.maq[tipo] * baleia;
    if (!(v > 0)) return;
    const rc = cenaEl.getBoundingClientRect(), rp = p.getBoundingClientRect();
    const g = document.createElement('span');
    g.className = `ck-ganho${baleia > 1 ? ' baleia' : ''}`;
    g.innerHTML = `${FS(14)}+${fmtF(v)}`;
    g.style.left = `${rp.left - rc.left + rp.width / 2}px`;
    g.style.top = `${Math.max(4, rp.top - rc.top - 6)}px`;
    g.style.setProperty('--dx', `${Math.round((Math.random() - .5) * 28)}px`);
    $('.ck-ganhos').append(g);
    setTimeout(() => g.remove(), 1400);
  }

  // ---- Loja: abas em F$ ----
  function botaoF(attr, custo, fat, rotulo = '') {
    const pode = custo <= fat;
    return `<button type="button" class="cassino-preco ck-preco${pode ? ' pode' : ''}" ${attr} ${pode ? '' : 'aria-disabled="true"'}>${rotulo ? `<span class="ck-preco-q">${rotulo}</span>` : ''}<span class="ck-preco-v">${FS(14)}${fmtF(custo)}</span></button>`;
  }
  function loja(aba) {
    const e = estado();
    if (!e?.clicker) return { faixa: '', html: '' };
    const c = e.clicker, t = agora(), ctx = ctxDe(e), fat = fatGasto(e, t), geral = K.multGeral(c, ctx);
    let faixa = `<div class="loja-faixa-info ck-loja-faixa"><span class="loja-saldo-pilula ck-saldo-f">${FS(18)}<b>${fmtF(fat)}</b> F$</span>`
      + `<span>Faturando <b>${fmtF(K.fpsAgora(c, ctx, t))}</b> F$/s</span>`;
    let html = '';
    if (aba === 'maquinas') {
      const seletorLoja = [1, 10, 100, 'max'].map(q => `<button type="button" class="ck-qtd" data-ck-qtd="${q}" data-ck-loja-qtd aria-pressed="${q === qtd}">${q === 'max' ? 'Máx' : `×${q}`}</button>`).join('');
      faixa += `<span class="ck-faixa-dica">Supervisor faz a máquina faturar com você fora.</span>`
        + `<span class="ck-qtds ck-loja-qtds" role="group" aria-label="Lote de compra">${seletorLoja}</span></div>`;
      const prox = K.proximoAndar(c), doProx = prox ? liberaDo(prox) : [];
      const escondidas = K.IDS.filter(id => !K.maqLiberada(c, id) && !doProx.includes(id)).length;
      for (const id of K.IDS) {
        const m = K.MAQ[id], n = c.maq[id] || 0, lib = K.maqLiberada(c, id);
        if (!lib) {
          if (doProx.includes(id)) html += linhaLoja({ arte: sprite('cadeado', 40), nome: m.vip ? 'Mesa VIP' : '???', classe: ' bloqueado',
            texto: `Abre com o ${prox.nome} (${fmtF(prox.custo)} F$, na aba Prédio)` });
          continue;
        }
        const { prox: proxMarco } = marcoInfo(n), sup = c.ger[id], custoSup = K.custoGerente(id), fama = famaDe(e, id);
        const qq = qtdDe(c, id, fat, qtd), podeComprar = K.custoMaq(c, id, qq) <= fat;
        const supBtn = !n ? '' : sup ? '<span class="ck-sup-ok" title="Tem supervisor: fatura mesmo com você fora">Supervisor ✓</span>'
          : botaoF(`data-ck-ger="${id}" aria-label="Contratar supervisor pro ${esc(m.nome)} por ${fmtF(custoSup)} F$" title="Supervisor: fatura mesmo com você fora"`, custoSup, fat, 'Supervisor');
        html += linhaLoja({
          arte: sprite(id, 44), nome: m.nome, selo: n ? n.toLocaleString('pt-BR') : 'Nova',
          texto: n ? `${fmtF(K.fpsMaquina(c, id, ctx, geral))} F$/s no total · ${fmtF(m.fps * K.multMaquina(c, id, ctx) * geral)} cada${proxMarco ? ` · com ${proxMarco} dobra` : ''}`
            : `Cada uma fatura ${fmtF(m.fps * K.multMaquina(c, id, ctx) * geral)} F$/s${m.vip ? ' · só na Sala VIP' : ''}`,
          extra: fama ? `<div class="loja-fama" title="${esc(fama.dica)}">${fama.estrelas}<span class="loja-fama-meta">${fama.bonus ? `${fama.bonus} · ` : ''}${esc(fama.resumo)}</span></div>` : '',
          botoes: botaoCompra(c, id, fat, qtd, ' pequeno') + supBtn,
          classe: ` larga${podeComprar ? ' pode-item' : ''}`,
        });
      }
      if (escondidas) html += `<li class="ck-loja-nota">E mais ${escondidas} ${escondidas > 1 ? 'jogos' : 'jogo'} nos andares de cima.</li>`;
    } else if (aba === 'melhoriasF') {
      faixa += '<span class="ck-faixa-dica">Compra única. As de máquina dobram aquela máquina (as últimas do boteco e do 1º andar melhoram a casa toda); as da velha guarda fazem cada mesa do boteco puxar a casa; as da alavanca valem pro clique.</span></div>';
      const todas = Object.keys(K.MELHORIAS).filter(id => !c.mel[id]);
      const ordem = (a, b) => K.MELHORIAS[a].custo - K.MELHORIAS[b].custo;
      for (const id of todas.filter(id => K.melhoriaLiberada(c, id)).sort(ordem)) {
        const m = K.MELHORIAS[id];
        html += linhaLoja({ arte: arteMelhoria(m, 40), nome: m.nome, texto: m.efeito,
          botoes: botaoF(`data-ck-mel="${id}" aria-label="Comprar ${esc(m.nome)} por ${fmtF(m.custo)} F$"`, m.custo, fat) });
      }
      // as 3 próximas que ainda não liberaram, pra saber o que vem
      for (const id of todas.filter(id => !K.melhoriaLiberada(c, id)).sort(ordem).slice(0, 3)) {
        const m = K.MELHORIAS[id];
        const falta = m.tipo === 'maq' || m.tipo === 'guarda' ? `Libera com ${m.tem} ${K.MAQ[m.maq].nome.toLowerCase()}` : m.tipo === 'clique' ? `Libera com ${m.cliques.toLocaleString('pt-BR')} giros`
          : m.tipo === 'sete' ? `Libera com ${m.setes} vezes 7-7-7` : `Libera com ${m.eventos} eventos pegos`;
        html += linhaLoja({ arte: arteMelhoria(m, 40), nome: m.nome, texto: m.efeito, extra: `<p class="loja-dica-estado">${falta}</p>`, classe: ' bloqueado' });
      }
      if (!html) html = '<li class="ck-loja-vazio">Tudo comprado por enquanto. Compre mais máquinas pra liberar mais.</li>';
    } else if (aba === 'predioF') {
      faixa += '<span class="ck-faixa-dica">Cada andar abre com visual próprio, libera 3 jogos novos e tem 3 pratos favoritos de Harmonização que giram a cada 2 dias.</span></div>';
      const prox = K.proximoAndar(c), harm = R.harmonizacaoAtiva(e, t), diasH = R.diasRestantesHarm(t);
      const nomeItem = id => R.CULTURAS[id]?.produto || R.COZINHA[id]?.nome || id;
      for (const a of [...K.ANDARES].reverse()) {
        const aberto = K.andarAberto(c, a.id), n = nNoAndar(e, a.id), libera = liberaDo(a);
        const lug = liberaDo(a).map(id => ctx.lugar[id]).filter(v => v != null);
        const ha = harm[a.id];
        const favTxt = ha ? `🥂 Harmonização (${bonusPct(ha.bonus)} · gira em ${diasH}d): ${ha.favoritos.map(id => ha.ativos.includes(id) ? `<b>${esc(nomeItem(id))} ✓</b>` : esc(nomeItem(id))).join(', ')}` : '';
        html += linhaLoja({
          arte: `<span class="ck-andar-arte${a.vip ? ' vip' : ''}" data-andar="${a.id}"><span class="ck-sigla">${a.sigla}</span></span>`,
          nome: `${a.nome} — ${a.tema}`, selo: aberto ? 'Aberto' : '', classe: aberto ? '' : a === prox ? '' : ' bloqueado',
          texto: aberto ? `${n} ${n === 1 ? 'mesa' : 'mesas'} · arrumação ${bonusPct(lug.length ? lug.reduce((s, v) => s + v, 0) / lug.length : 0)}` : libera.length ? `Libera ${listaNomes(libera)}` : 'O andar de entrada',
          extra: aberto && favTxt ? `<p class="ck-harm-dica">${favTxt}</p>` : '',
          botoes: aberto ? `<button type="button" class="cassino-botao pequeno" data-ck-andar-ir="${a.id}">Ir pra lá</button>`
            : a === prox ? botaoF(`data-ck-andar aria-label="Abrir o ${esc(a.nome)} por ${fmtF(a.custo)} F$"`, a.custo, fat, 'Abrir') : '<span class="loja-dica-estado">Abra o de baixo antes</span>',
        });
      }
    } else if (aba === 'conquistasF') {
      const feitas = Object.keys(c.conq || {}).length;
      const bonus = Math.round(K.bonusConquistas(c) * 100);
      const est = K.estrelasFaturamento(c);
      faixa += `<span><b>${feitas} de ${TOTAL_CONQ}</b> conquistas (+${bonus}% F$/s)</span><button type="button" class="ck-link" data-ver-conquistas="cas">Comparar com amigos</button>`
        + `<span class="ck-faixa-dica">Multiplicador geral: <b>×${geral.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b> (${detalheMult(c, ctx)}).</span></div>`;
      // Cartão de progresso das ★ extras de faturamento na temporada + estatísticas rápidas
      const marcosEst = K.ESTRELAS_FATURAMENTO.map((v, i) => `<span class="ck-est-marco${c.total >= v ? ' ok' : ''}">★${i + 1} · ${fmtF(v)}</span>`).join('');
      html += `<li class="ck-conq-resumo">`
        + `<div class="ck-conq-topo"><strong>Estrelas de faturamento na temporada: ★ ${est} de ${K.ESTRELAS_FATURAMENTO.length}</strong>`
        + `<small>Faturado na temporada: <b>${fmtF(c.total)} F$</b> · ${(c.stats.giros || 0).toLocaleString('pt-BR')} giros · ${(c.stats.setes || 0).toLocaleString('pt-BR')}× 7-7-7 · ${(c.stats.eventos || 0).toLocaleString('pt-BR')} eventos · ${(c.stats.cambios || 0).toLocaleString('pt-BR')} câmbios</small></div>`
        + `<div class="ck-est-lista">${marcosEst}</div>`
        + `</li>`;
      for (const cat of K.CONQ_CATS) {
        const itens = Object.entries(K.CONQUISTAS).filter(([, q]) => q.cat === cat.id);
        const nCat = itens.filter(([id]) => c.conq[id]).length;
        html += `<li class="loja-grupo">${esc(cat.nome)} · ${nCat}/${itens.length}</li>`;
        for (const [id, q] of itens) {
          const ok = Boolean(c.conq[id]);
          const icone = ok ? iconeConquista(id, 34) : sprite('fs', 34);
          html += linhaLoja({
            arte: icone, nome: q.nome, texto: q.desc,
            selo: `+${Math.round(q.bonus * 100)}% F$`,
            classe: ok ? ' concluido ck-conq-ok' : ' bloqueado',
            botoes: ok ? '<span class="ck-sup-ok">Feita ✓</span>' : '<span class="loja-dica-estado">Pendente</span>',
          });
        }
      }
    } else if (aba === 'cambio' || aba === 'patrociniosF') {
      const dia = R.diaDe(t);
      const n = K.comprasHoje(c, dia), preco = K.precoCambio(n), coins = K.coinsCambio(n, ctx.famaTotal || 0, ctx.bonusFazenda || 0);
      const proxCoins = K.coinsCambio(n + 1, ctx.famaTotal || 0, ctx.bonusFazenda || 0);
      const imp = R.nivelImperio(e);
      const proxImp = R.NIVEIS_IMPERIO[imp.nivel + 1];
      faixa += `<span class="ck-faixa-dica">Converta F$ em <b>coins</b> no Câmbio ou invista em <b>Patrocínios</b> que turbinam sua Fazenda.`
        + `${ctx.famaTotal ? ` · Fama: +${Math.round(ctx.famaTotal * K.CAMBIO.famaPorNivel * 100)}%` : ''}`
        + `${ctx.bonusFazenda ? ` · Fazenda e árvore: <b>+${Math.round(ctx.bonusFazenda * 100)}% coins</b>` : ''}</span></div>`;
      html += `<li class="loja-grupo">Câmbio do dia (F$ → Coins)</li>`;
      html += linhaLoja({
        arte: `<span class="ck-cambio-arte">${FS(22)}${ICONE_TROCA}<img class="loja-coin" src="fichas/roxa-1.png" alt="" draggable="false"></span>`,
        nome: `Pacote ${n + 1} de hoje`, selo: n ? `${n} trocado${n > 1 ? 's' : ''} hoje` : '',
        texto: `${fmtF(preco)} F$ → <b>${coins.toLocaleString('pt-BR')} coins</b>. Próximo: ${fmtF(K.precoCambio(n + 1))} F$ → ${proxCoins.toLocaleString('pt-BR')} coins. Na temporada: ${(c.stats.coinsCambio || 0).toLocaleString('pt-BR')} coins.`,
        botoes: botaoF('data-ck-cambio aria-label="Trocar"', preco, fat, 'Trocar'),
        classe: ' ck-cambio',
      });
      html += `<li class="loja-grupo">Bônus do dia (F$ → rodada nos slots)</li>` + htmlBonusDia(e, fat, t);
      const resImp = R.resumoImperio(e);
      html += `<li class="loja-grupo">Nível do Império (Cassino + Fazenda)</li>`;
      html += `<li class="ck-conq-resumo ck-imp-card">`
        + `<div class="ck-conq-topo"><strong>👑 Império: ${esc(imp.nome)} (Nv. ${imp.nivel}/4)</strong>`
        + `<small>Ativo: <b>+${Math.round(imp.fps * 100)}% F$/s</b> · <b>+${Math.round(imp.bar * 100)}% Bar</b> · <b>+${imp.vagasCardapio} vagas no Cardápio</b></small></div>`
        + (proxImp
          ? `<div class="ck-est-lista">`
            + `<span class="ck-est-marco${resImp.okFazenda ? ' ok' : ''}">${resImp.okFazenda ? '✓' : '○'} Fazenda: Marco ${resImp.marcoAtual}/${proxImp.marco}</span>`
            + `<span class="ck-est-marco${resImp.okCassino ? ' ok' : ''}">${resImp.okCassino ? '✓' : '○'} Cassino: ${proxImp.vip ? 'Sala VIP' : proxImp.andares === 0 ? 'Térreo' : `${resImp.andaresAtual}/${proxImp.andares}º andar`}</span>`
            + (resImp.faltaFazenda ? `<button type="button" class="imperio-ir-btn" data-ir-fazenda>Ir pra Fazenda →</button>` : '')
            + `<span class="ck-est-marco">Recompensa (${esc(proxImp.nome)}): +${Math.round(proxImp.fps * 100)}% F$, +${Math.round(proxImp.bar * 100)}% Bar${proxImp.vagasCardapio ? `, +${proxImp.vagasCardapio} vagas` : ''}</span>`
            + `</div>`
          : '<div class="ck-est-lista"><span class="ck-est-marco ok">★ Nível máximo do Império alcançado!</span></div>')
        + `</li>`;
      html += `<li class="loja-grupo">Patrocínios em F$ para a Fazenda (recarga de 4h)</li>`;
      const tempoMin = ms => {
        const min = Math.max(1, Math.ceil(ms / 60e3));
        return min >= 60 ? `${Math.floor(min / 60)}h ${min % 60 ? `${min % 60}m` : ''}`.trim() : `${min}m`;
      };
      const artePat = {
        colheita: '<img class="ck-px" src="cassino/celeiro.png" width="32" height="38" alt="" draggable="false">',
        fabricas: sprite('trevo', 34),
        feira: '<img class="ck-px" src="cassino/jornal.png" width="34" height="34" alt="" draggable="false">',
        ministro: sprite('gerente', 34),
      };
      for (const p of Object.values(R.PATROCINIOS)) {
        const reg = e.patrocinios?.[p.id];
        const ativo = R.patrocinioAtivo(e, p.id, t);
        const emRecarga = !ativo && reg?.prox && t < reg.prox;
        const custo = R.custoPatrocinio(e, p.id, t);
        const botoes = ativo
          ? `<span class="ck-sup-ok">Ativo · ${tempoMin(reg.ate - t)}</span>`
          : emRecarga
            ? `<span class="loja-dica-estado">Recarga · ${tempoMin(reg.prox - t)}</span>`
            : botaoF(`data-ck-pat="${p.id}" aria-label="Ativar ${esc(p.nome)} por ${fmtF(custo)} F$"`, custo, fat, 'Ativar');
        html += linhaLoja({
          arte: `<span class="ck-pat-ic">${artePat[p.id] || sprite('fs', 30)}</span>`,
          nome: p.nome,
          selo: ativo ? 'Ativo' : '',
          texto: p.desc,
          classe: ativo ? ' concluido' : '',
          botoes,
        });
      }
    }
    return { faixa, html };
  }

  // O contador, os eventos e a renda passiva andam entre os desenhos. Quem chama é o quadro do cassino, só com ele aberto.
  let ultGanho = 0, ultQuadro = 0;
  function quadro(ms) {
    const dt = ultQuadro ? Math.min(100, ms - ultQuadro) : 16;
    ultQuadro = ms;
    if (ritmoCliques > 0 && ms - ultCliqueMs > 420) {
      ritmoCliques = Math.max(0, ritmoCliques - dt * 0.00055);
    }
    if (visivel() && estado()?.clicker) {
      desenharContador();
      const c = estado().clicker;
      const baleiaAtiva = K.buffDe(c, 'baleia', agora());
      if (ms - ultGanho > (baleiaAtiva ? 460 : 950)) { ultGanho = ms; soltarGanho(); }
    }
  }

  return { desenhar, quadro, loja, aoClicar, previaLugar, iconeConquista, fatAgora: () => { const e = estado(); return e?.clicker ? fatAgora(e, agora()) : 0; } };
}
