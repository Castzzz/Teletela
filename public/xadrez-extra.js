// Recursos inspirados no Lance Claro para o Xadrez do Teletela:
// - Animação FLIP de deslizamento das peças + fade das capturadas (motion.js)
// - Setas estilo Chess.com (polígono contínuo, inclusive em L pro Cavalo) e círculos com botão direito (planning.js)
// - Reconhecimento de abertura em português (aberturas.json) e exportação PGN
import * as X from './xadrez-regras.js';

const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- 1. Animação FLIP de peças e capturas (baseado em motion.js) ----
export function capturarPosicoes(tabEl, virado) {
  if (reduzido() || !tabEl) return { virado, pecas: [] };
  const pecas = [];
  for (const casa of tabEl.querySelectorAll('[data-casa]')) {
    const img = casa.querySelector('.xd-peca');
    if (!img) continue;
    pecas.push({
      idx: Number(casa.dataset.casa),
      peca: img.alt,
      rect: img.getBoundingClientRect(),
      clone: img.cloneNode(true),
    });
  }
  return { virado, pecas };
}

function rodarAnim(el, quadros, opcoes, fim = () => {}) {
  if (reduzido() || !el?.animate) { fim(); return; }
  const a = el.animate(quadros, opcoes);
  a.finished.then(fim, fim);
}

export function animarMovimento(tabEl, wrapEl, antes, ultLance, virado) {
  if (reduzido() || !antes?.pecas?.length) return;
  if (antes.virado !== virado) {
    rodarAnim(tabEl, [{ opacity: 0.6 }, { opacity: 1 }], { duration: 150 });
    return;
  }
  const atuais = [];
  for (const casa of tabEl.querySelectorAll('[data-casa]')) {
    const img = casa.querySelector('.xd-peca');
    if (!img) continue;
    atuais.push({ idx: Number(casa.dataset.casa), peca: img.alt, img, casa });
  }
  const antigas = antes.pecas.filter(p => !atuais.some(n => n.idx === p.idx && n.peca === p.peca));
  const novas = atuais.filter(p => !antes.pecas.some(a => a.idx === p.idx && a.peca === p.peca));
  if (!antigas.length && !novas.length) return;
  if (antigas.length + novas.length > 12) {
    rodarAnim(tabEl, [{ opacity: 0.65 }, { opacity: 1 }], { duration: 170 });
    return;
  }
  for (const prox of novas) {
    let i = ultLance
      ? antigas.findIndex(p => p.idx === ultLance.de && prox.idx === ultLance.para && (p.peca === prox.peca || ultLance.promo))
      : -1;
    if (i < 0) i = antigas.findIndex(p => p.peca === prox.peca);
    if (i < 0) {
      rodarAnim(prox.img, [{ opacity: 0, transform: 'scale(.78)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 180 });
      continue;
    }
    const [origem] = antigas.splice(i, 1);
    const destino = prox.img.getBoundingClientRect();
    const dx = origem.rect.left - destino.left;
    const dy = origem.rect.top - destino.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
    prox.casa.style.zIndex = '6';
    rodarAnim(
      prox.img,
      [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
      { duration: 240, easing: 'cubic-bezier(.2, .75, .25, 1)' },
      () => { prox.casa.style.zIndex = ''; },
    );
  }
  if (wrapEl && antigas.length) {
    const rWrap = wrapEl.getBoundingClientRect();
    for (const cap of antigas) {
      const ghost = cap.clone;
      ghost.className = 'xd-peca xd-capturada-ghost';
      Object.assign(ghost.style, {
        position: 'absolute',
        left: `${cap.rect.left - rWrap.left}px`,
        top: `${cap.rect.top - rWrap.top}px`,
        width: `${cap.rect.width}px`,
        height: `${cap.rect.height}px`,
        zIndex: '7',
        pointerEvents: 'none',
      });
      wrapEl.append(ghost);
      rodarAnim(
        ghost,
        [{ opacity: 0.95, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.68)' }],
        { duration: 170, easing: 'ease-out' },
        () => ghost.remove(),
      );
    }
  }
}

// ---- 2. Setas estilo Chess.com e círculos com botão direito (baseado em planning.js) ----
const PALETA = Object.freeze({
  orange: '#ffa800',
  green:  '#8cc64a',
  red:    '#eb4d3d',
  blue:   '#3fa3e8',
});

function caminhoReto(x1, y1, x2, y2, shaftHalf, headHalf, headLen, startOff, tipOff) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
  if (len < 1) return '';
  const ux = dx / len, uy = dy / len, px = -uy, py = ux;
  const sx = x1 + ux * Math.min(startOff, len * 0.25);
  const sy = y1 + uy * Math.min(startOff, len * 0.25);
  const tx = x2 - ux * Math.min(tipOff, len * 0.15);
  const ty = y2 - uy * Math.min(tipOff, len * 0.15);
  const bx = tx - ux * headLen, by = ty - uy * headLen;
  const pts = [
    [sx + px * shaftHalf, sy + py * shaftHalf],
    [bx + px * shaftHalf, by + py * shaftHalf],
    [bx + px * headHalf,  by + py * headHalf],
    [tx, ty],
    [bx - px * headHalf,  by - py * headHalf],
    [bx - px * shaftHalf, by - py * shaftHalf],
    [sx - px * shaftHalf, sy - py * shaftHalf],
  ];
  return 'M' + pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' L') + ' Z';
}

function caminhoCavalo(x1, y1, x2, y2, shaftHalf, headHalf, headLen, startOff, tipOff) {
  const dx = x2 - x1, dy = y2 - y1;
  const horiz = Math.abs(dx) > Math.abs(dy);
  const bx = horiz ? x2 : x1, by = horiz ? y1 : y2;
  const u1x = Math.sign(bx - x1), u1y = Math.sign(by - y1);
  const u2x = Math.sign(x2 - bx), u2y = Math.sign(y2 - by);
  const sign = (u1x * u2y - u1y * u2x) >= 0 ? 1 : -1;
  const p1x = -u1y * sign, p1y = u1x * sign;
  const p2x = -u2y * sign, p2y = u2x * sign;
  const sx = x1 + u1x * startOff, sy = y1 + u1y * startOff;
  const tx = x2 - u2x * tipOff, ty = y2 - u2y * tipOff;
  const hx = tx - u2x * headLen, hy = ty - u2y * headLen;
  const ox = bx + u1x * shaftHalf - p1x * shaftHalf;
  const oy = by + u1y * shaftHalf - p1y * shaftHalf;
  const ix = bx - u1x * shaftHalf + p1x * shaftHalf;
  const iy = by - u1y * shaftHalf + p1y * shaftHalf;
  const pts = [
    [sx - p1x * shaftHalf, sy - p1y * shaftHalf],
    [ox, oy],
    [hx - p2x * shaftHalf, hy - p2y * shaftHalf],
    [hx - p2x * headHalf,  hy - p2y * headHalf],
    [tx, ty],
    [hx + p2x * headHalf,  hy + p2y * headHalf],
    [hx + p2x * shaftHalf, hy + p2y * shaftHalf],
    [ix, iy],
    [sx + p1x * shaftHalf, sy + p1y * shaftHalf],
  ];
  return 'M' + pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' L') + ' Z';
}

function montarSeta(x1, y1, x2, y2) {
  const ehCavalo = [Math.round(Math.abs(x2 - x1)), Math.round(Math.abs(y2 - y1))].sort((a, b) => a - b).join(',') === '100,200';
  return ehCavalo
    ? caminhoCavalo(x1, y1, x2, y2, 11, 25, 38, 22, 6)
    : caminhoReto(x1, y1, x2, y2, 11, 25, 38, 22, 6);
}

export function criarPlanejamento({ tabEl, svgEl, viradoFn }) {
  let setas = [], circulos = [], gesto = null;
  const corEvento = ev => (ev.shiftKey ? 'green' : (ev.ctrlKey || ev.metaKey) ? 'red' : ev.altKey ? 'blue' : 'orange');

  function idxNoPonto(x, y) {
    const r = tabEl.getBoundingClientRect();
    if (!r.width || !r.height || x < r.left || x >= r.right || y < r.top || y >= r.bottom) return null;
    let visCol = Math.floor(((x - r.left) / r.width) * 8);
    let visLin = Math.floor(((y - r.top) / r.height) * 8);
    visCol = Math.max(0, Math.min(7, visCol));
    visLin = Math.max(0, Math.min(7, visLin));
    const rev = viradoFn();
    return X.idxDe(rev ? 7 - visLin : visLin, rev ? 7 - visCol : visCol);
  }

  function centroSvg(idx) {
    const rev = viradoFn();
    const l = X.linDe(idx), c = X.colDe(idx);
    const visCol = rev ? 7 - c : c;
    const visLin = rev ? 7 - l : l;
    return [(visCol + 0.5) * 100, (visLin + 0.5) * 100];
  }

  function repintar() {
    if (!svgEl) return;
    let h = '';
    for (const c of circulos) {
      const [x, y] = centroSvg(c.idx);
      const cor = PALETA[c.cor];
      h += `<circle cx="${x}" cy="${y}" r="42" fill="${cor}" fill-opacity=".12" stroke="${cor}" stroke-width="8.5" opacity=".88"/>`;
    }
    const desenharSeta = (m, previa = false) => {
      const [x1, y1] = centroSvg(m.de), [x2, y2] = centroSvg(m.para);
      const d = montarSeta(x1, y1, x2, y2);
      return d ? `<path d="${d}" fill="${PALETA[m.cor]}" opacity="${previa ? '.66' : '.84'}"/>` : '';
    };
    for (const s of setas) h += desenharSeta(s);
    if (gesto && gesto.para != null && gesto.para !== gesto.de) h += desenharSeta(gesto, true);
    svgEl.innerHTML = h;
  }

  function limpar() {
    if (!setas.length && !circulos.length && !gesto) return;
    setas = []; circulos = []; gesto = null;
    repintar();
  }

  tabEl.addEventListener('contextmenu', ev => ev.preventDefault());
  tabEl.addEventListener('pointerdown', ev => {
    if (!ev.isPrimary) return;
    if (ev.button === 0) { if (setas.length || circulos.length) limpar(); return; }
    if (ev.button !== 2) return;
    const de = idxNoPonto(ev.clientX, ev.clientY);
    if (de == null) return;
    ev.preventDefault();
    gesto = { id: ev.pointerId, de, para: de, cor: corEvento(ev) };
    try { tabEl.setPointerCapture(ev.pointerId); } catch {}
    repintar();
  });
  tabEl.addEventListener('pointermove', ev => {
    if (!gesto || gesto.id !== ev.pointerId) return;
    gesto.para = idxNoPonto(ev.clientX, ev.clientY);
    repintar();
  });
  const terminar = ev => {
    if (!gesto || gesto.id !== ev.pointerId) return;
    const g = gesto;
    gesto = null;
    try { if (tabEl.hasPointerCapture(ev.pointerId)) tabEl.releasePointerCapture(ev.pointerId); } catch {}
    const para = idxNoPonto(ev.clientX, ev.clientY);
    if (para != null) {
      if (para === g.de) {
        const i = circulos.findIndex(c => c.idx === para);
        if (i >= 0 && circulos[i].cor === g.cor) circulos.splice(i, 1);
        else if (i >= 0) circulos[i].cor = g.cor;
        else circulos.push({ idx: para, cor: g.cor });
      } else {
        const i = setas.findIndex(s => s.de === g.de && s.para === para);
        if (i >= 0 && setas[i].cor === g.cor) setas.splice(i, 1);
        else if (i >= 0) setas[i].cor = g.cor;
        else setas.push({ de: g.de, para, cor: g.cor });
      }
    }
    repintar();
  };
  tabEl.addEventListener('pointerup', terminar);
  tabEl.addEventListener('pointercancel', () => { gesto = null; repintar(); });

  return { repintar, limpar, temMarcacoes: () => Boolean(setas.length || circulos.length) };
}

// ---- 3. Reconhecimento de abertura (PT-BR) + reconstrução de histórico + PGN ----
const TRADUCOES = {
  'Italian Game': 'Partida Italiana',
  'Sicilian Defense': 'Defesa Siciliana',
  'French Defense': 'Defesa Francesa',
  'Caro-Kann Defense': 'Defesa Caro-Kann',
  'Philidor Defense': 'Defesa Philidor',
  'Scandinavian Defense': 'Defesa Escandinava',
  "Petrov's Defense": 'Defesa Petroff',
  'Russian Game': 'Defesa Petroff',
  'Ruy Lopez': 'Abertura Espanhola (Ruy López)',
  'Scotch Game': 'Abertura Escocesa',
  'English Opening': 'Abertura Inglesa',
  "Queen's Gambit": 'Gambito da Dama',
  "Queen's Gambit Declined": 'Gambito da Dama Recusado',
  "Queen's Gambit Accepted": 'Gambito da Dama Aceito',
  'Indian Defense': 'Defesa Indiana',
  "King's Indian Defense": 'Defesa Índia do Rei',
  "Queen's Indian Defense": 'Defesa Índia da Dama',
  'Nimzo-Indian Defense': 'Defesa Nimzo-Índia',
  'Slav Defense': 'Defesa Eslava',
  'Semi-Slav Defense': 'Defesa Semi-Eslava',
  'Pirc Defense': 'Defesa Pirc',
  'Modern Defense': 'Defesa Moderna',
  "Alekhine's Defense": 'Defesa Alekhine',
  'Alekhine Defense': 'Defesa Alekhine',
  'Grünfeld Defense': 'Defesa Grünfeld',
  'Grunfeld Defense': 'Defesa Grünfeld',
  'Dutch Defense': 'Defesa Holandesa',
  'Benoni Defense': 'Defesa Benoni',
  'Catalan Opening': 'Abertura Catalã',
  'London System': 'Sistema Londres',
  "King's Pawn Game": 'Abertura do Peão do Rei',
  "Queen's Pawn Game": 'Abertura do Peão da Dama',
  'Four Knights Game': 'Abertura dos Quatro Cavalos',
  'Three Knights Opening': 'Abertura dos Três Cavalos',
  'Vienna Game': 'Abertura Vienense',
  "King's Gambit": 'Gambito do Rei',
  "Bishop's Opening": 'Abertura do Bispo',
  'Center Game': 'Abertura do Centro',
  'Danish Gambit': 'Gambito Dinamarquês',
  'Two Knights Defense': 'Defesa dos Dois Cavalos',
  "Bird's Opening": 'Abertura Bird',
  'Réti Opening': 'Abertura Réti',
  'Reti Opening': 'Abertura Réti',
  'Trompowsky Attack': 'Ataque Trompowsky',
  'Torre Attack': 'Ataque Torre',
  'Colle System': 'Sistema Colle',
};

let mapaAberturas = null;
let promessaAberturas = null;

export function carregarAberturas() {
  if (mapaAberturas) return Promise.resolve(mapaAberturas);
  if (!promessaAberturas) {
    promessaAberturas = fetch('xadrez/aberturas.json')
      .then(r => (r.ok ? r.json() : null))
      .then(d => { mapaAberturas = d || {}; return mapaAberturas; })
      .catch(() => { mapaAberturas = {}; return mapaAberturas; });
  }
  return promessaAberturas;
}

function traduzirAbertura(entry) {
  if (!entry?.name) return null;
  const idx = entry.name.indexOf(':');
  const familia = idx >= 0 ? entry.name.slice(0, idx) : entry.name;
  const variacao = idx >= 0 ? entry.name.slice(idx + 1).trim() : '';
  const nomePt = TRADUCOES[familia] || familia;
  return { eco: entry.eco || '', nome: variacao ? `${nomePt}: ${variacao}` : nomePt };
}

export function reconstruirJogoAte(historico = [], ply = historico.length) {
  let j = X.novoJogo();
  const lim = Math.max(0, Math.min(ply, historico.length));
  for (let i = 0; i < lim; i++) {
    const l = historico[i];
    const r = X.aplicarLance(j, { de: l.de, para: l.para, promo: l.promo });
    if (!r.ok) break;
    j = r.estado;
  }
  return j;
}

export function identificarAbertura(historico = [], atePly = historico.length) {
  if (!mapaAberturas || !historico.length) return null;
  let j = X.novoJogo(), achada = null;
  const lim = Math.min(atePly, historico.length, 30);
  for (let i = 0; i < lim; i++) {
    const l = historico[i];
    const r = X.aplicarLance(j, { de: l.de, para: l.para, promo: l.promo });
    if (!r.ok) break;
    j = r.estado;
    const chave = X.paraFEN(j).split(' ').slice(0, 4).join(' ');
    if (mapaAberturas[chave]) achada = mapaAberturas[chave];
  }
  return traduzirAbertura(achada);
}

// Converte SAN em português (R/D/T/B/C) para SAN padrão PGN (K/Q/R/B/N), compatível com Lance Claro e Chess.com.
const SAN_EN = { R: 'K', D: 'Q', T: 'R', B: 'B', C: 'N' };
function sanParaPGN(san) {
  if (!san || san.startsWith('O-')) return san || '';
  return san.replace(/^[RDTBC]/, m => SAN_EN[m]).replace(/=([RDTBC])/, (_, m) => '=' + SAN_EN[m]);
}

export function gerarPGN({ historico = [], brancas = 'Brancas', pretas = 'Pretas', resultado = null, abertura = null } = {}) {
  const res = resultado
    ? (resultado.vencedor === 'w' ? '1-0' : resultado.vencedor === 'b' ? '0-1' : '1/2-1/2')
    : '*';
  const hoje = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
  const cab = [
    '[Event "Teletela Xadrez"]',
    '[Site "Teletela"]',
    `[Date "${hoje}"]`,
    `[White "${String(brancas).replace(/"/g, "'")}"]`,
    `[Black "${String(pretas).replace(/"/g, "'")}"]`,
    `[Result "${res}"]`,
  ];
  if (abertura?.eco) cab.push(`[ECO "${abertura.eco}"]`);
  if (abertura?.nome) cab.push(`[Opening "${abertura.nome.replace(/"/g, "'")}"]`);
  const lances = [];
  for (let i = 0; i < historico.length; i += 2) {
    const n = Math.floor(i / 2) + 1;
    const w = sanParaPGN(historico[i]?.san);
    const b = sanParaPGN(historico[i + 1]?.san);
    lances.push(b ? `${n}. ${w} ${b}` : `${n}. ${w}`);
  }
  return `${cab.join('\n')}\n\n${lances.join(' ')}${lances.length ? ' ' : ''}${res}\n`;
}
