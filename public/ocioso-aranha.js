// A aranha da tela parada: desce num canto, estica os raios, faz a moldura e depois a espiral
// em zigue-zague (teia de canto), fio por fio. Quando termina, descansa perto do canto e de vez em
// quando dá uma volta pelos raios. A aranha é uma folha vista de cima (gira pra qualquer
// direção); sem a folha (pasta local ausente), cai no desenho feito por código.

const QUADRO_MS = 33; // ~30 quadros/s bastam pra um bicho lento e custam bem menos que 180 Hz
const VEL_TECENDO = 38; // px/s
const VEL_ANDANDO = 70; // em cima de fio que já existe
const VEL_FUGINDO = 280;

// Os testes aceleram o tempo com window.__ociosoRitmo (sem ele, ritmo normal).
const ritmo = () => window.__ociosoRitmo || 1;
const sorte = (min, max) => min + Math.random() * (max - min);
const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

// Folha gerada por scripts/aranha-sprite.py: 10 colunas de 112 px, Walk (0–19) e Idle (20–39).
const FOLHA = { celula: 112, colunas: 10, andar: 20, parada: 20 };
const TAM = 50; // px na tela
const CICLO_PX = 34; // quanto ela anda num ciclo de passos (pés sem escorregar)
const MARGEM = 34; // meia aranha + folga: nada sai cortado da área de desenho
let folha = null;
export function carregarFolha() {
  if (folha) return folha;
  folha = new Image();
  folha.src = 'cassino-local/ocioso/aranha.png';
  return folha;
}

// ---- Geometria dos fios (reta ou curva quadrática) ----
function ponto(p, t) {
  if (!p.c) return { x: p.de.x + (p.para.x - p.de.x) * t, y: p.de.y + (p.para.y - p.de.y) * t };
  const u = 1 - t;
  return { x: u * u * p.de.x + 2 * u * t * p.c.x + t * t * p.para.x, y: u * u * p.de.y + 2 * u * t * p.c.y + t * t * p.para.y };
}
function tangente(p, t) {
  if (!p.c) return { x: p.para.x - p.de.x, y: p.para.y - p.de.y };
  return { x: 2 * (1 - t) * (p.c.x - p.de.x) + 2 * t * (p.para.x - p.c.x), y: 2 * (1 - t) * (p.c.y - p.de.y) + 2 * t * (p.para.y - p.c.y) };
}
function comprimento(de, para, c) {
  if (!c) return dist(de, para);
  let total = 0;
  let antes = de;
  for (let i = 1; i <= 8; i++) {
    const q = ponto({ de, para, c }, i / 8);
    total += dist(antes, q);
    antes = q;
  }
  return total;
}
// Cada tipo de fio tem espessura e brilho próprios, com um pouco de variação.
function estilo(tipo) {
  const base = { raio: [1.15, 0.85], moldura: [1.3, 0.88], espiral: [0.8, 0.62], solto: [0.9, 0.6], descida: [0.9, 0.7] }[tipo];
  return { tipo, largura: base[0] * sorte(0.85, 1.15), alfa: Math.min(0.95, base[1] * sorte(0.8, 1.1)) };
}

// Planejador: monta a lista de passos (tecer ou andar) em coordenadas do canto de cima à esquerda.
function planejador() {
  const passos = [];
  const pontos = [];
  const marca = (p, no = true) => { pontos.push({ ...p, no }); return p; };
  return {
    passos,
    pontos,
    marca,
    tece(de, para, tipo, barriga = null, extra = {}) {
      marca(de); marca(para);
      passos.push({ de, para, tece: true, barriga, ...estilo(tipo), ...extra });
    },
    anda(de, para) { passos.push({ de, para }); },
  };
}

// Chega descendo num fio de uma das paredes do canto até o primeiro ponto de trabalho.
function descida(pl, R, ate) {
  const naCima = Math.random() < 0.5;
  const ao = sorte(0.3, 0.7) * R;
  const de = naCima ? { x: ao, y: -18 } : { x: -18, y: ao };
  const meio = naCima ? { x: ao + sorte(-10, 10), y: sorte(0.2, 0.4) * R } : { x: sorte(0.2, 0.4) * R, y: ao + sorte(-10, 10) };
  pl.passos.push({ de, para: meio, tece: true, ...estilo('descida') });
  pl.marca(meio);
  pl.tece(meio, ate, 'descida');
}

// Teia orbicular de canto: raios a partir do canto, moldura, ancoragens e espiral em zigue-zague,
// tudo com ângulos, comprimentos, espaçamentos e falhas sorteados.
function planoOrbicular(R) {
  const pl = planejador();
  const hub = { x: sorte(3, 6), y: sorte(3, 6) };
  const n = 7 + Math.floor(Math.random() * 5);
  // Ângulos irregulares entre 3° e 87°: pesos aleatórios viram as folgas entre os raios.
  const pesos = Array.from({ length: n - 1 }, () => sorte(0.6, 1.4));
  const soma = pesos.reduce((a, b) => a + b, 0);
  let ang = 3 + sorte(-1, 2);
  const raios = [];
  for (let i = 0; i < n; i++) {
    const rad = (ang * Math.PI) / 180;
    raios.push({ dx: Math.cos(rad), dy: Math.sin(rad), len: R * sorte(0.62, 1) });
    if (i < n - 1) ang += (pesos[i] / soma) * 84;
  }
  const em = (i, r) => ({ x: hub.x + raios[i].dx * r, y: hub.y + raios[i].dy * r });
  const ponta = (i) => em(i, raios[i].len);
  const paraDentro = (k) => ({ para: hub, k });

  descida(pl, R, hub);
  // Raios e moldura numa ordem sorteada (de um lado pro outro ou ao contrário).
  const ordem = [...Array(n).keys()];
  if (Math.random() < 0.5) ordem.reverse();
  pl.tece(hub, ponta(ordem[0]), 'raio');
  for (let k = 1; k < n; k++) {
    const a = ordem[k - 1];
    const b = ordem[k];
    pl.tece(ponta(a), ponta(b), 'moldura', paraDentro(sorte(0.04, 0.12)));
    // Às vezes a moldura também se prende na parede mais próxima.
    if (Math.random() < 0.3) {
      const p = ponta(b);
      const parede = p.x < p.y ? { x: 0, y: p.y + sorte(-20, 20) } : { x: p.x + sorte(-20, 20), y: 0 };
      pl.tece(p, parede, 'moldura');
      pl.anda(parede, p);
    }
    pl.tece(ponta(b), hub, 'raio');
    if (k < n - 1) pl.anda(hub, ponta(b));
  }
  // As pontas dos raios das beiradas se prendem nas paredes.
  for (const i of [0, n - 1]) {
    const p = ponta(i);
    const parede = i === 0 ? { x: p.x + sorte(5, 30), y: 0 } : { x: 0, y: p.y + sorte(5, 30) };
    pl.anda(hub, p);
    pl.tece(p, parede, 'moldura');
    pl.anda(parede, p);
    pl.anda(p, hub);
  }
  // Espiral: anéis com espaçamento irregular, pontos tremidos e algumas falhas.
  let r = R * sorte(0.14, 0.24);
  const passo = R * sorte(0.055, 0.085);
  let ida = Math.random() < 0.5;
  let aqui = hub;
  while (true) {
    const validos = [...Array(n).keys()].filter((i) => raios[i].len * 0.94 > r);
    if (validos.length < 2) break;
    if (!ida) validos.reverse();
    const anel = validos.map((i) => em(i, r * sorte(0.96, 1.04)));
    pl.anda(aqui, anel[0]);
    for (let k = 1; k < anel.length; k++) {
      const vizinhos = Math.abs(validos[k] - validos[k - 1]) === 1;
      if (!vizinhos || Math.random() < 0.06) { pl.anda(anel[k - 1], anel[k]); continue; }
      const gotas = Math.random() < 0.3 ? Array.from({ length: 2 + Math.floor(Math.random() * 3) }, () => sorte(0.15, 0.85)) : null;
      pl.tece(anel[k - 1], anel[k], 'espiral', paraDentro(sorte(0.02, 0.07)), { gotas });
    }
    aqui = anel[anel.length - 1];
    r += passo * sorte(0.75, 1.3);
    ida = !ida;
  }
  // Volta pro canto e descansa um pouco pra fora, inteira na tela.
  const repouso = em(Math.floor(n / 2), TAM * 0.75);
  pl.anda(aqui, hub);
  pl.anda(hub, repouso);
  pl.marca(repouso, false);
  return { passos: pl.passos, pontos: pl.pontos, repouso };
}

// Teia de canto bagunçada (aquela teia velha de casa): fios cruzados entre as paredes e outros
// fios, mais densos perto do canto.
function planoBaguncado(R) {
  const pl = planejador();
  const ancoras = [];
  for (let i = 0, q = 4 + Math.floor(Math.random() * 3); i < q; i++) ancoras.push({ x: sorte(0.1, 1) * R, y: 0 });
  for (let i = 0, q = 4 + Math.floor(Math.random() * 3); i < q; i++) ancoras.push({ x: 0, y: sorte(0.1, 1) * R });
  const nos = [];
  const fiosFeitos = [];
  let aqui = { x: sorte(0.15, 0.3) * R, y: sorte(0.15, 0.3) * R };
  descida(pl, R, aqui);
  nos.push(aqui);
  const total = 34 + Math.floor(Math.random() * 16);
  for (let i = 0; i < total; i++) {
    let alvo = null;
    for (let tentativa = 0; tentativa < 12 && !alvo; tentativa++) {
      const sorteio = Math.random();
      let c;
      if (sorteio < 0.45 && fiosFeitos.length) {
        const f = fiosFeitos[Math.floor(Math.random() * fiosFeitos.length)];
        const t = sorte(0.2, 0.8);
        c = { x: f.de.x + (f.para.x - f.de.x) * t, y: f.de.y + (f.para.y - f.de.y) * t };
      } else if (sorteio < 0.8) {
        c = ancoras[Math.floor(Math.random() * ancoras.length)];
      } else {
        // Ponto solto, puxado pro canto (o canto fica mais fechado).
        const ang = sorte(0.05, 1.5);
        const raio = R * Math.random() ** 1.4 * 0.9;
        c = { x: Math.cos(ang) * raio, y: Math.sin(ang) * raio };
      }
      const d = dist(aqui, c);
      if (d > 18 && d < R * 0.75 && Math.hypot(c.x, c.y) < R) alvo = c;
    }
    if (!alvo) continue;
    pl.tece(aqui, alvo, 'solto', { gravidade: true, k: sorte(0.02, 0.1) });
    fiosFeitos.push({ de: aqui, para: alvo });
    nos.push(alvo);
    aqui = alvo;
    // Às vezes ela volta por cima dos fios até outro ponto antes de puxar o próximo.
    if (Math.random() < 0.3) {
      const outro = nos[Math.floor(Math.random() * nos.length)];
      pl.anda(aqui, outro);
      aqui = outro;
    }
  }
  const repouso = { x: TAM * 0.6 + sorte(0, 15), y: TAM * 0.6 + sorte(0, 15) };
  pl.anda(aqui, repouso);
  pl.marca(repouso, false);
  return { passos: pl.passos, pontos: pl.pontos, repouso };
}

export function criarAranha({ aoSumir }) {
  const canto = ['tl', 'tr', 'bl', 'br'][Math.floor(Math.random() * 4)];
  const R = Math.max(140, Math.min(230, Math.min(innerWidth, innerHeight) * 0.22));
  // A teia é planejada como se o canto fosse o de cima à esquerda (coordenadas "u") e depois
  // espelhada pro canto sorteado. Cada teia sai diferente: tipo, raios, espiral e fios soltos.
  // Os testes escolhem o tipo com window.__ociosoTipo ('orbicular' ou 'baguncada').
  const tipo = window.__ociosoTipo || (Math.random() < 0.65 ? 'orbicular' : 'baguncada');
  const plano = tipo === 'orbicular' ? planoOrbicular(R) : planoBaguncado(R);
  // A área cobre o ponto mais distante da teia mais meia aranha, senão ela some pela metade.
  const S = Math.ceil(Math.max(...plano.pontos.flatMap((p) => [p.x, p.y])) + MARGEM);
  const sprite = carregarFolha();
  const dpr = Math.min(devicePixelRatio || 1, 2);

  const canvas = document.createElement('canvas');
  canvas.className = 'ocioso-canvas';
  canvas.dataset.canto = canto;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.width = canvas.style.height = `${S}px`;
  canvas.width = canvas.height = Math.round(S * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  // Os fios prontos ficam numa camada à parte: cada quadro só cola a imagem e desenha a aranha.
  const camada = document.createElement('canvas');
  camada.width = camada.height = canvas.width;
  const fios = camada.getContext('2d');
  fios.scale(dpr, dpr);
  fios.lineCap = 'round';
  // Fio quase branco no escuro (o cinza do texto sumia) e grafite no claro.
  const claro = document.documentElement.dataset.theme === 'claro';
  const corFio = claro ? '#3b3e45' : '#f2f4f8';
  const brilho = claro ? 'rgba(255, 255, 255, 0.6)' : 'rgba(255, 255, 255, 0.35)';
  document.body.append(canvas);

  const fx = canto.includes('r');
  const fy = canto.includes('b');
  const P = (p) => ({ x: fx ? S - p.x : p.x, y: fy ? S - p.y : p.y });
  // Fio esticado faz barriga: pra dentro da teia (raio/espiral) ou pra baixo (fio solto).
  function curva(de, para, barriga) {
    if (!barriga) return null;
    const meio = { x: (de.x + para.x) / 2, y: (de.y + para.y) / 2 };
    const d = dist(de, para);
    if (barriga.gravidade) return { x: meio.x, y: meio.y + d * barriga.k };
    const alvo = P(barriga.para);
    const a = dist(meio, alvo) || 1;
    return { x: meio.x + ((alvo.x - meio.x) / a) * d * barriga.k, y: meio.y + ((alvo.y - meio.y) / a) * d * barriga.k };
  }
  const passos = plano.passos.map((p) => {
    const de = P(p.de);
    const para = P(p.para);
    const c = p.tece ? curva(de, para, p.barriga) : null;
    return { ...p, de, para, c, len: comprimento(de, para, c), vel: p.tece ? VEL_TECENDO : VEL_ANDANDO };
  });
  const nos = plano.pontos.filter((p) => p.no).map(P);
  const repouso = P(plano.repouso);
  let extras = 0;

  // Aranha: posição, direção e fase do passo (avança com a distância andada).
  const inicio = passos[0];
  const aranha = { x: inicio.de.x, y: inicio.de.y, rumo: Math.atan2(inicio.para.y - inicio.de.y, inicio.para.x - inicio.de.x), fase: 0, ciclo: 0 };
  let atual = null;
  let feito = 0;
  let estado = 'tecendo'; // tecendo | descansando | fugindo
  let raf = null;
  let espera = null;
  let ultimo = 0;
  let pausada = false;

  function riscar(c, p, t = 1) {
    c.strokeStyle = corFio;
    c.shadowColor = brilho;
    c.shadowBlur = 2;
    c.globalAlpha = p.alfa;
    c.lineWidth = p.largura;
    c.beginPath();
    c.moveTo(p.de.x, p.de.y);
    const fim = ponto(p, t);
    if (p.c) {
      // Pedaço da curva até t (de Casteljau): controle no meio do caminho entre o início e o controle.
      c.quadraticCurveTo(p.de.x + (p.c.x - p.de.x) * t, p.de.y + (p.c.y - p.de.y) * t, fim.x, fim.y);
    } else c.lineTo(fim.x, fim.y);
    c.stroke();
    c.shadowBlur = 0;
    // Gotinhas de cola da espiral, só no fio pronto.
    if (t === 1 && p.gotas) {
      c.fillStyle = corFio;
      c.globalAlpha = p.alfa * 0.8;
      for (const g of p.gotas) {
        const q = ponto(p, g);
        c.beginPath();
        c.arc(q.x, q.y, 0.9, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  function avancar(dt) {
    if (!atual) {
      atual = passos.shift();
      if (!atual) return false;
      feito = 0;
    }
    const total = atual.len;
    const tan = tangente(atual, total ? feito / total : 1);
    const alvo = Math.atan2(tan.y, tan.x);
    let giro = Math.atan2(Math.sin(alvo - aranha.rumo), Math.cos(alvo - aranha.rumo));
    const virar = Math.sign(giro) * Math.min(Math.abs(giro), 7 * dt);
    aranha.rumo += virar;
    aranha.fase += Math.abs(virar) * 0.6;
    aranha.ciclo += Math.abs(virar) * 0.3;
    giro -= virar;
    // Vira no lugar antes de sair andando, como aranha de verdade.
    if (Math.abs(giro) < 0.5 && total > 0) {
      const anda = Math.min(atual.vel * dt, total - feito);
      feito += anda;
      aranha.fase += anda / 13;
      aranha.ciclo += anda / CICLO_PX;
    }
    const q = ponto(atual, total ? feito / total : 1);
    aranha.x = q.x;
    aranha.y = q.y;
    if (feito >= total) {
      if (atual.tece) riscar(fios, atual);
      atual = null;
      return 'fim';
    }
    return true;
  }

  function desenharPerna(lado, j, k) {
    const fx2 = Math.cos(aranha.rumo);
    const fy2 = Math.sin(aranha.rumo);
    const base = [0.6, 1.2, 1.9, 2.5][j];
    const alcance = [21, 17, 17, 22][j] * k;
    const quadril = {
      x: aranha.x + fx2 * [3, 1, -1, -3][j] * k - fy2 * lado * 2 * k,
      y: aranha.y + fy2 * [3, 1, -1, -3][j] * k + fx2 * lado * 2 * k,
    };
    const ang = aranha.rumo + lado * base;
    // Duas turmas de quatro pernas alternadas (marcha das aranhas).
    const ph = aranha.fase * Math.PI * 2 + (((j + (lado > 0 ? 1 : 0)) % 2) * Math.PI);
    const ergue = Math.max(0, Math.cos(ph)) * 2.5 * k;
    const pe = {
      x: aranha.x + Math.cos(ang) * (alcance - ergue) + fx2 * Math.sin(ph) * 4.5 * k,
      y: aranha.y + Math.sin(ang) * (alcance - ergue) + fy2 * Math.sin(ph) * 4.5 * k,
    };
    const seg = alcance * 0.62;
    const meio = { x: (quadril.x + pe.x) / 2, y: (quadril.y + pe.y) / 2 };
    const d = dist(quadril, pe);
    const h = Math.sqrt(Math.max(0, seg * seg - (d / 2) * (d / 2)));
    let nx = -(pe.y - quadril.y) / (d || 1);
    let ny = (pe.x - quadril.x) / (d || 1);
    if (nx * (meio.x - aranha.x) + ny * (meio.y - aranha.y) < 0) { nx = -nx; ny = -ny; }
    const joelho = { x: meio.x + nx * h, y: meio.y + ny * h };
    ctx.strokeStyle = '#3f2615';
    ctx.lineWidth = 1.7 * k;
    ctx.beginPath();
    ctx.moveTo(quadril.x, quadril.y);
    ctx.lineTo(joelho.x, joelho.y);
    ctx.stroke();
    ctx.lineWidth = 1.2 * k;
    ctx.beginPath();
    ctx.moveTo(joelho.x, joelho.y);
    ctx.lineTo(pe.x, pe.y);
    ctx.stroke();
  }

  function desenharAranha() {
    if (sprite.complete && sprite.naturalWidth) {
      // Quadro da caminhada pela distância andada; a folha olha pra cima, daí o +90°.
      const q = Math.floor(aranha.ciclo * FOLHA.andar) % FOLHA.andar;
      const c = FOLHA.celula;
      ctx.save();
      ctx.translate(aranha.x, aranha.y);
      ctx.rotate(aranha.rumo + Math.PI / 2);
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 2;
      ctx.drawImage(sprite, (q % FOLHA.colunas) * c, Math.floor(q / FOLHA.colunas) * c, c, c, -TAM / 2, -TAM / 2, TAM, TAM);
      ctx.restore();
      return;
    }
    desenharAranhaCodigo();
  }

  function desenharAranhaCodigo() {
    const k = 1.2;
    const { x, y, rumo } = aranha;
    ctx.lineCap = 'round';
    // Sombra leve: parece que ela está em cima da tela, não dentro.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath();
    ctx.ellipse(x + 2 - Math.cos(rumo) * 5 * k, y + 3 - Math.sin(rumo) * 5 * k, 12 * k, 8 * k, rumo, 0, Math.PI * 2);
    ctx.fill();
    for (const lado of [-1, 1]) for (let j = 0; j < 4; j++) desenharPerna(lado, j, k);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rumo);
    // Abdômen com desenho claro nas costas.
    const barriga = ctx.createRadialGradient(-10 * k, -2 * k, 1, -9 * k, 0, 9 * k);
    barriga.addColorStop(0, '#d38b4c');
    barriga.addColorStop(1, '#6e3a1b');
    ctx.fillStyle = barriga;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(-9 * k, 0, 8.5 * k, 6.8 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(244, 206, 160, 0.75)';
    for (const [px, py, pr] of [[-6, 0, 1.6], [-10, -2.4, 1.2], [-10, 2.4, 1.2], [-13.5, 0, 1]]) {
      ctx.beginPath();
      ctx.arc(px * k, py * k, pr * k, 0, Math.PI * 2);
      ctx.fill();
    }
    // Cabeça com palpos e olhos.
    ctx.strokeStyle = '#3f2615';
    ctx.lineWidth = 1.3 * k;
    for (const l of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(4 * k, l * 1.5 * k);
      ctx.lineTo(7.5 * k, l * 2.6 * k);
      ctx.stroke();
    }
    ctx.fillStyle = '#8f5128';
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(1 * k, 0, 5.2 * k, 4.4 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#140b05';
    for (const l of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(4.2 * k, l * 1.3 * k, 0.9 * k, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function desenhar() {
    ctx.clearRect(0, 0, S, S);
    ctx.drawImage(camada, 0, 0, S, S);
    if (atual?.tece && feito > 0) riscar(ctx, atual, feito / atual.len);
    desenharAranha();
  }

  function agendar(ms, fn) {
    clearTimeout(espera);
    espera = setTimeout(() => { espera = null; if (!pausada) fn(); }, ms / ritmo());
  }

  function rodar() {
    if (!raf && !pausada) { ultimo = 0; raf = requestAnimationFrame(quadro); }
  }

  function descansar() {
    estado = 'descansando';
    // De tempos em tempos ela dá uma volta e às vezes puxa um fio novo: a teia vai crescendo.
    agendar(sorte(20_000, 50_000), () => {
      const a = nos[Math.floor(Math.random() * nos.length)];
      const andar = (de, para) => passos.push({ de, para, len: dist(de, para), vel: VEL_ANDANDO });
      andar(repouso, a);
      const perto = nos.filter((b) => b !== a && dist(a, b) > 20 && dist(a, b) < R * 0.6);
      if (extras < 15 && perto.length && Math.random() < 0.5) {
        const b = perto[Math.floor(Math.random() * perto.length)];
        const c = curva(a, b, { gravidade: true, k: sorte(0.03, 0.09) });
        passos.push({ de: a, para: b, c, len: comprimento(a, b, c), tece: true, vel: VEL_TECENDO, ...estilo('solto') });
        extras++;
        andar(b, repouso);
      } else andar(a, repouso);
      estado = 'tecendo';
      rodar();
    });
  }

  function quadro(t) {
    raf = null;
    if (pausada) return;
    if (ultimo && t - ultimo < QUADRO_MS) { raf = requestAnimationFrame(quadro); return; }
    const dt = (ultimo ? Math.min(0.1, (t - ultimo) / 1000) : QUADRO_MS / 1000) * ritmo();
    ultimo = t;
    const r = avancar(dt);
    desenhar();
    if (r === false) {
      if (estado === 'fugindo') remover();
      else descansar();
      return;
    }
    // Pausinhas entre um fio e outro; sem nada mudando, nem pede quadro.
    if (r === 'fim' && estado === 'tecendo') { agendar(sorte(120, 700), rodar); return; }
    raf = requestAnimationFrame(quadro);
  }

  let removida = false, seguranca = null;
  function remover() {
    if (removida) return;
    removida = true;
    pausada = true;
    cancelAnimationFrame(raf);
    clearTimeout(espera);
    clearTimeout(seguranca);
    canvas.remove();
    aoSumir?.();
  }

  function espantar() {
    if (estado === 'fugindo') return;
    estado = 'fugindo';
    passos.length = 0;
    const saida = P({ x: -40, y: -40 });
    const daqui = { x: aranha.x, y: aranha.y };
    atual = { de: daqui, para: saida, len: dist(daqui, saida), vel: VEL_FUGINDO };
    feito = 0;
    canvas.classList.add('sumindo');
    clearTimeout(espera);
    pausada = false;
    rodar();
    seguranca = setTimeout(remover, 1600); // garante a saída mesmo com a janela escondida
  }

  desenhar();
  rodar();

  return {
    espantar,
    remover,
    pausar() { pausada = true; cancelAnimationFrame(raf); raf = null; clearTimeout(espera); },
    continuar() {
      if (!pausada) return;
      pausada = false;
      if (estado === 'descansando') descansar();
      else rodar();
    },
  };
}
