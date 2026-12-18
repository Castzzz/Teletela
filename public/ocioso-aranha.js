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

export function criarAranha({ aoSumir }) {
  const canto = ['tl', 'tr', 'bl', 'br'][Math.floor(Math.random() * 4)];
  const R = Math.max(140, Math.min(230, Math.min(innerWidth, innerHeight) * 0.22));
  // Centro colado no canto da janela: os raios saem do canto, como teia de canto de verdade.
  const hub = { x: sorte(3, 6), y: sorte(3, 6) };
  const RAIOS = 9;
  const raios = Array.from({ length: RAIOS }, (_, i) => {
    const ang = ((4 + (i * 82) / (RAIOS - 1) + sorte(-2, 2)) * Math.PI) / 180;
    return { dx: Math.cos(ang), dy: Math.sin(ang), len: R * sorte(0.8, 1) };
  });
  // A área cobre a ponta mais distante da teia mais meia aranha, senão ela some pela metade.
  const S = Math.ceil(Math.max(...raios.map((r) => Math.max(hub.x + r.dx * r.len, hub.y + r.dy * r.len))) + MARGEM);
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

  // A teia é montada como se o canto fosse o de cima à esquerda; P() espelha pro canto sorteado.
  const fx = canto.includes('r');
  const fy = canto.includes('b');
  const P = (x, y) => ({ x: fx ? S - x : x, y: fy ? S - y : y });
  const noRaio = (i, r) => P(hub.x + raios[i].dx * r, hub.y + raios[i].dy * r);
  const ponta = (i) => noRaio(i, raios[i].len);
  const centro = P(hub.x, hub.y);
  // Com o centro no canto, ela descansa um pouco pra fora, inteira na tela.
  const repouso = () => noRaio(Math.floor(RAIOS / 2), TAM * 0.75);

  const passos = [];
  const tece = (de, para, fino = false) => passos.push({ de, para, tece: true, fino, vel: VEL_TECENDO });
  const anda = (de, para) => passos.push({ de, para, vel: VEL_ANDANDO });

  // Desce da borda num fio e vai até o centro.
  const topo = P(R * 0.45, -18);
  const pouso = P(R * 0.45, R * 0.3);
  tece(topo, pouso);
  tece(pouso, centro);
  // Raios e moldura: sai pelo raio, segue a moldura até a próxima ponta e volta pelo raio.
  tece(centro, ponta(0));
  tece(ponta(0), P(hub.x + raios[0].dx * raios[0].len, 0));
  anda(P(hub.x + raios[0].dx * raios[0].len, 0), ponta(0));
  for (let i = 1; i < RAIOS; i++) {
    tece(ponta(i - 1), ponta(i));
    if (i === RAIOS - 1) {
      const parede = P(0, hub.y + raios[i].dy * raios[i].len);
      tece(ponta(i), parede);
      anda(parede, ponta(i));
    }
    tece(ponta(i), centro);
    if (i < RAIOS - 1) anda(centro, ponta(i));
  }
  // Espiral em zigue-zague, de dentro pra fora (teia de canto não dá a volta inteira).
  const rMax = Math.min(...raios.map((r) => r.len)) * 0.93;
  const passo = R * 0.075;
  let r = R * 0.2;
  let ida = true;
  anda(centro, noRaio(0, r));
  while (r <= rMax) {
    const ordem = [...Array(RAIOS).keys()];
    if (!ida) ordem.reverse();
    for (let k = 0; k < RAIOS - 1; k++) tece(noRaio(ordem[k], r), noRaio(ordem[k + 1], r), true);
    const fim = ordem[RAIOS - 1];
    if (r + passo <= rMax) anda(noRaio(fim, r), noRaio(fim, r + passo));
    else { anda(noRaio(fim, r), centro); anda(centro, repouso()); }
    r += passo;
    ida = !ida;
  }

  // Aranha: posição, direção e fase do passo (avança com a distância andada).
  const aranha = { x: topo.x, y: topo.y, rumo: Math.atan2(pouso.y - topo.y, pouso.x - topo.x), fase: 0, ciclo: 0 };
  let atual = null;
  let feito = 0;
  let estado = 'tecendo'; // tecendo | descansando | fugindo
  let raf = null;
  let espera = null;
  let ultimo = 0;
  let pausada = false;

  function riscar(c, de, para, fino) {
    c.strokeStyle = corFio;
    c.shadowColor = brilho;
    c.shadowBlur = 2;
    c.globalAlpha = fino ? 0.62 : 0.82;
    c.lineWidth = fino ? 0.85 : 1.15;
    c.beginPath();
    c.moveTo(de.x, de.y);
    c.lineTo(para.x, para.y);
    c.stroke();
    c.globalAlpha = 1;
    c.shadowBlur = 0;
  }

  function avancar(dt) {
    if (!atual) {
      atual = passos.shift();
      if (!atual) return false;
      feito = 0;
    }
    const total = dist(atual.de, atual.para);
    const alvo = Math.atan2(atual.para.y - atual.de.y, atual.para.x - atual.de.x);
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
    const t = total ? feito / total : 1;
    aranha.x = atual.de.x + (atual.para.x - atual.de.x) * t;
    aranha.y = atual.de.y + (atual.para.y - atual.de.y) * t;
    if (feito >= total) {
      if (atual.tece) riscar(fios, atual.de, atual.para, atual.fino);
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
    if (atual?.tece && feito > 0) {
      riscar(ctx, atual.de, { x: aranha.x, y: aranha.y }, atual.fino);
    }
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
    // De tempos em tempos ela dá uma volta por um raio e retorna ao centro.
    agendar(sorte(20_000, 50_000), () => {
      const i = Math.floor(Math.random() * RAIOS);
      const ate = noRaio(i, raios[i].len * sorte(0.5, 0.95));
      anda(repouso(), centro);
      anda(centro, ate);
      anda(ate, centro);
      anda(centro, repouso());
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

  function remover() {
    pausada = true;
    cancelAnimationFrame(raf);
    clearTimeout(espera);
    canvas.remove();
    aoSumir?.();
  }

  function espantar() {
    if (estado === 'fugindo') return;
    estado = 'fugindo';
    passos.length = 0;
    const saida = P(-40, -40);
    atual = { de: { x: aranha.x, y: aranha.y }, para: saida, vel: VEL_FUGINDO };
    feito = 0;
    canvas.classList.add('sumindo');
    clearTimeout(espera);
    pausada = false;
    rodar();
    setTimeout(remover, 1600); // garante a saída mesmo com a janela escondida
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
