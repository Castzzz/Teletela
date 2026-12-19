// Aviãozinho no palco das Atividades, aberto pelo salão (salao.js). O servidor
// (server/jogos/aviaozinho.js) guarda as apostas e sabe onde o avião some; aqui a gente
// anima o céu em camadas, a câmera que acompanha a decolagem, os paraquedistas de quem
// saca e o som contínuo do motor via Web Audio.
import { criarSons, somDeFicha, somLigado } from './sons-mesa.js';
import { numero, brilhar, semMovimento } from './mesa-pecas.js';
import { imageCropRect } from './image-crop.js';

const VELOCIDADE = 1e-4; // mesmo VELOCIDADE do servidor: multiplicador = e^(VELOCIDADE × ms)
const TEMPO_APOSTAS = 15e3;
const PAUSA_RESULTADO = 5e3;
// O teto de verdade é o saldo; este é o técnico do servidor (aposta × 1.000 num inteiro seguro).
const APOSTA_MIN = 5, APOSTA_MAX = 1e12, TETO = 1000;
const CHAVE = 'teletela-aviaozinho';
const multEm = ms => Math.floor(Math.exp(VELOCIDADE * Math.max(0, ms)) * 100 + 1e-9) / 100;
const tempoAte = m => Math.log(Math.max(1, m)) / VELOCIDADE;
// Mesmo cálculo inteiro do servidor pra o botão Sacar bater no último coin.
const pagar = (valor, mult) => Number(BigInt(valor) * BigInt(Math.round(mult * 100)) / 100n);
const fmt = m => m.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '×';
const faixa = m => m < 2 ? 'baixo' : m < 10 ? 'bom' : 'alto';
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;
const escapar = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const semAnimacao = () => Boolean(semMovimento?.matches);

const BASE_CENARIOS = 'cassino-local/aviaozinho/cenarios';

// 6 mundos em pixel art que alternam automaticamente a cada rodada (mesmo cenário pra
// toda a call, calculado pelo ID da rodada). Cada mundo decola sobre uma cidade em
// parallax, rasga camadas de nuvens e chega ao céu alto/noturno em multiplicadores altos.
const CENARIOS = [
  { id: 'entardecer', nome: 'Pôr do sol',   chao: { pasta: 'city2',    n: 6 }, nuvens: { pasta: 'clouds7', n: 4 }, alto: { pasta: 'noite',   n: 4 }, vinheta: 0.24 },
  { id: 'noite',      nome: 'Metrópole',    chao: { pasta: 'city1',    n: 6 }, nuvens: { pasta: 'clouds3', n: 4 }, alto: { pasta: 'noite',   n: 4 }, vinheta: 0.14 },
  { id: 'dia',        nome: 'Céu aberto',   chao: { pasta: 'city4',    n: 5 }, nuvens: { pasta: 'clouds1', n: 4 }, alto: { pasta: 'ouro',    n: 4 }, vinheta: 0.30 },
  { id: 'crepusculo', nome: 'Crepúsculo',   chao: { pasta: 'cityland', n: 7 }, nuvens: { pasta: 'clouds8', n: 6 }, alto: { pasta: 'clouds3', n: 4 }, vinheta: 0.20 },
  { id: 'tempestade', nome: 'Tempestade',   chao: { pasta: 'city1',    n: 6 }, nuvens: { pasta: 'raio',    n: 4 }, alto: { pasta: 'clouds3', n: 4 }, vinheta: 0.18 },
  { id: 'alba',       nome: 'Alba dourada', chao: { pasta: 'city2',    n: 6 }, nuvens: { pasta: 'ouro',    n: 4 }, alto: { pasta: 'clouds4', n: 4 }, vinheta: 0.26 },
];

function cenarioDaRodada(rodada) {
  if (!rodada) return CENARIOS[Math.floor(Date.now() / 86400000) % CENARIOS.length];
  let h = 2166136261;
  for (let i = 0; i < rodada.length; i++) {
    h ^= rodada.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return CENARIOS[h % CENARIOS.length];
}

// Cores de apoio (fallback caso a pasta cassino-local não exista num clone novo).
const CAMADAS_CEU = [
  { alt: 0.00, topo: [26, 54, 96],   meio: [76, 118, 164], base: [236, 152, 86] },
  { alt: 0.55, topo: [15, 58, 122],  meio: [35, 112, 188], base: [122, 186, 232] },
  { alt: 1.45, topo: [13, 24, 68],   meio: [39, 54, 120],  base: [188, 96, 112] },
  { alt: 2.35, topo: [7, 13, 39],    meio: [18, 30, 78],   base: [44, 62, 118] },
  { alt: 3.70, topo: [4, 7, 18],     meio: [10, 15, 38],   base: [23, 26, 58] },
];

const CORES_PARAQUEDAS = ['#66d4f7', '#ff8775', '#6fe3a8', '#d2a8ff', '#ffbe6b'];

function misturarCor(a, b, t) {
  return `rgb(${Math.round(lerp(a[0], b[0], t))} ${Math.round(lerp(a[1], b[1], t))} ${Math.round(lerp(a[2], b[2], t))})`;
}

function coresDoCeu(alt) {
  let i = 0;
  while (i < CAMADAS_CEU.length - 2 && alt > CAMADAS_CEU[i + 1].alt) i++;
  const a = CAMADAS_CEU[i], b = CAMADAS_CEU[i + 1];
  const t = clamp((alt - a.alt) / (b.alt - a.alt), 0, 1);
  return {
    topo: misturarCor(a.topo, b.topo, t),
    meio: misturarCor(a.meio, b.meio, t),
    base: misturarCor(a.base, b.base, t),
  };
}

function zonaAltitude(fase, m) {
  if (fase === 'caiu') return { rotulo: 'Voou!', nivel: 'caiu' };
  if (fase === 'espera') return { rotulo: 'Na pista', nivel: 'pista' };
  if (fase === 'apostando') return { rotulo: 'Embarcando', nivel: 'pista' };
  if (m < 1.4) return { rotulo: 'Decolando', nivel: 'baixo' };
  if (m < 3.5) return { rotulo: 'Nuvens', nivel: 'nuvens' };
  if (m < 10) return { rotulo: 'Estratosfera', nivel: 'alto' };
  if (m < 40) return { rotulo: 'Aurora', nivel: 'aurora' };
  return { rotulo: 'Espaço', nivel: 'espaco' };
}

// ---------- Motor de áudio procedural (Web Audio, no mesmo mixer da call) ----------
function criarAudioAviao(appState, podeTocar) {
  let motor = null;
  let bufferRuido = null;

  function saida() {
    const mixer = appState.mixerManager;
    return mixer?.audioContext && mixer.masterDeafenGain ? [mixer.audioContext, mixer.masterDeafenGain] : [];
  }
  function permitido() {
    return somLigado() && podeTocar() && !appState.myUser?.isDeafened;
  }
  function pegarRuido(ctx) {
    if (bufferRuido && bufferRuido.sampleRate === ctx.sampleRate) return bufferRuido;
    const tam = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, tam, ctx.sampleRate);
    const dados = buf.getChannelData(0);
    // Ruído rosa suave pra vento/hélice não soar estridente no fone.
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < tam; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      dados[i] = (b0 + b1 + b2 + w * 0.08) * 1.4;
    }
    bufferRuido = buf;
    return buf;
  }

  function garantirMotor() {
    const [ctx, destino] = saida();
    if (!ctx || ctx.state === 'closed') { pararMotor(0.01); return null; }
    if (motor) {
      if (motor.ctx === ctx && motor.ctx.state !== 'closed') return motor;
      pararMotor(0.01);
    }

    const master = ctx.createGain();
    master.gain.value = 0.0001;

    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = 260;
    filtro.Q.value = 1.4;

    const oscPrincipal = ctx.createOscillator();
    oscPrincipal.type = 'sawtooth';
    oscPrincipal.frequency.value = 56;
    const ganhoPrincipal = ctx.createGain();
    ganhoPrincipal.gain.value = 0.55;

    const oscSub = ctx.createOscillator();
    oscSub.type = 'triangle';
    oscSub.frequency.value = 28;
    const ganhoSub = ctx.createGain();
    ganhoSub.gain.value = 0.45;

    // LFO simula as pás da hélice cortando o ar.
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 15;
    const ganhoLfo = ctx.createGain();
    ganhoLfo.gain.value = 0.18;
    const modHelice = ctx.createGain();
    modHelice.gain.value = 0.85;
    lfo.connect(ganhoLfo).connect(modHelice.gain);

    // Vento/ar da hélice em paralelo.
    const ruido = ctx.createBufferSource();
    ruido.buffer = pegarRuido(ctx);
    ruido.loop = true;
    const filtroVento = ctx.createBiquadFilter();
    filtroVento.type = 'bandpass';
    filtroVento.frequency.value = 460;
    filtroVento.Q.value = 0.9;
    const ganhoVento = ctx.createGain();
    ganhoVento.gain.value = 0.0001;

    oscPrincipal.connect(ganhoPrincipal).connect(filtro);
    oscSub.connect(ganhoSub).connect(filtro);
    filtro.connect(modHelice).connect(master);
    ruido.connect(filtroVento).connect(ganhoVento).connect(master);
    master.connect(destino);

    const t = ctx.currentTime;
    oscPrincipal.start(t);
    oscSub.start(t);
    lfo.start(t);
    ruido.start(t);

    motor = { ctx, master, filtro, oscPrincipal, oscSub, lfo, ruido, filtroVento, ganhoVento };
    return motor;
  }

  function atualizarMotor(modo, intensidade = 0) {
    if (!permitido() || modo === 'parado') return pararMotor();
    const m = garantirMotor();
    if (!m) return;
    const t = m.ctx.currentTime;
    if (m.ctx.state === 'suspended') m.ctx.resume().catch(() => {});

    if (modo === 'pista') {
      // Motor embalando na pista (mais forte nos últimos segundos do embarque).
      const k = clamp(intensidade, 0, 1);
      m.oscPrincipal.frequency.setTargetAtTime(48 + k * 34, t, 0.08);
      m.oscSub.frequency.setTargetAtTime(24 + k * 17, t, 0.08);
      m.lfo.frequency.setTargetAtTime(12 + k * 10, t, 0.08);
      m.filtro.frequency.setTargetAtTime(210 + k * 240, t, 0.08);
      m.filtroVento.frequency.setTargetAtTime(340 + k * 380, t, 0.08);
      m.ganhoVento.gain.setTargetAtTime(0.08 + k * 0.22, t, 0.1);
      m.master.gain.setTargetAtTime(0.022 + k * 0.036, t, 0.12);
    } else if (modo === 'voando') {
      // Intensidade baseada no log do multiplicador: sobe o giro e o vento suavemente.
      const k = clamp(intensidade / 3.4, 0, 1);
      m.oscPrincipal.frequency.setTargetAtTime(76 + k * 96, t, 0.07);
      m.oscSub.frequency.setTargetAtTime(38 + k * 48, t, 0.07);
      m.lfo.frequency.setTargetAtTime(20 + k * 20, t, 0.08);
      m.filtro.frequency.setTargetAtTime(360 + k * 780, t, 0.08);
      m.filtroVento.frequency.setTargetAtTime(520 + k * 1450, t, 0.08);
      m.ganhoVento.gain.setTargetAtTime(0.24 + k * 0.42, t, 0.1);
      m.master.gain.setTargetAtTime(0.056 + k * 0.044, t, 0.1);
    }
  }

  function pararMotor(suave = 0.06) {
    if (!motor) return;
    const m = motor;
    motor = null;
    try {
      const t = m.ctx.currentTime;
      m.master.gain.cancelScheduledValues(t);
      m.master.gain.setValueAtTime(Math.max(0.0001, m.master.gain.value), t);
      m.master.gain.linearRampToValueAtTime(0.0001, t + suave);
      const fim = t + suave + 0.04;
      m.oscPrincipal.stop(fim);
      m.oscSub.stop(fim);
      m.lfo.stop(fim);
      m.ruido.stop(fim);
      setTimeout(() => { try { m.master.disconnect(); } catch {} }, (suave + 0.1) * 1000);
    } catch {}
  }

  function contagem(seg) {
    if (!permitido()) return;
    const [ctx, destino] = saida();
    if (!ctx) return;
    const freq = seg === 1 ? 740 : seg === 2 ? 622 : 523;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.07, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    osc.connect(g).connect(destino);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  function decolagem() {
    if (!permitido()) return;
    const [ctx, destino] = saida();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Rajada de ar subindo na decolagem
    const r = ctx.createBufferSource();
    r.buffer = pegarRuido(ctx);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(1600, t + 0.55);
    f.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.09, t + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
    r.connect(f).connect(g).connect(destino);
    r.start(t);
    r.stop(t + 0.7);
    // Acorde curto de impulso
    for (const [nota, atraso] of [[330, 0], [440, 0.08], [554.37, 0.16]]) {
      const gn = ctx.createGain();
      gn.gain.setValueAtTime(0.0001, t + atraso);
      gn.gain.linearRampToValueAtTime(0.055, t + atraso + 0.015);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + atraso + 0.28);
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = nota;
      o.connect(gn).connect(destino);
      o.start(t + atraso);
      o.stop(t + atraso + 0.3);
    }
  }

  function marco(indice) {
    if (!permitido()) return;
    const [ctx, destino] = saida();
    if (!ctx) return;
    // Escala pentatônica ascendente: soa festivo e cristalino ao cruzar 2×, 3×, 5×, 10×...
    const notas = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98];
    const base = notas[Math.min(indice, notas.length - 1)];
    const t = ctx.currentTime;
    for (const [mult, vol, dur] of [[1, 0.065, 0.34], [2, 0.025, 0.24]]) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = base * mult;
      o.connect(g).connect(destino);
      o.start(t);
      o.stop(t + dur + 0.02);
    }
  }

  function saque(meu) {
    if (!permitido()) return;
    const [ctx, destino] = saida();
    if (!ctx) return;
    const t = ctx.currentTime;
    if (meu) {
      // Sino duplo luminoso de vitória
      for (const [freq, dt] of [[880, 0], [1174.66, 0.075], [1760, 0.15]]) {
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t + dt);
        g.gain.linearRampToValueAtTime(0.095, t + dt + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.45);
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = freq;
        o.connect(g).connect(destino);
        o.start(t + dt);
        o.stop(t + dt + 0.48);
      }
    } else {
      // Estalo leve de paraquedas abrindo quando um amigo da call saca
      const r = ctx.createBufferSource();
      r.buffer = pegarRuido(ctx);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(900, t);
      f.frequency.exponentialRampToValueAtTime(420, t + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      r.connect(f).connect(g).connect(destino);
      r.start(t);
      r.stop(t + 0.18);
      const go = ctx.createGain();
      go.gain.setValueAtTime(0.0001, t + 0.03);
      go.gain.linearRampToValueAtTime(0.035, t + 0.04);
      go.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = 987.77;
      o.connect(go).connect(destino);
      o.start(t + 0.03);
      o.stop(t + 0.25);
    }
  }

  function fuga(perdi) {
    pararMotor(0.03);
    if (!permitido()) return;
    const [ctx, destino] = saida();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Whoosh Doppler do avião indo embora + corte de turbina
    const r = ctx.createBufferSource();
    r.buffer = pegarRuido(ctx);
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1800, t);
    f.frequency.exponentialRampToValueAtTime(180, t + 0.62);
    f.Q.value = 1.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.13, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.68);
    r.connect(f).connect(g).connect(destino);
    r.start(t);
    r.stop(t + 0.72);

    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(320, t);
    o.frequency.exponentialRampToValueAtTime(68, t + 0.48);
    const fo = ctx.createBiquadFilter();
    fo.type = 'lowpass';
    fo.frequency.setValueAtTime(900, t);
    fo.frequency.exponentialRampToValueAtTime(160, t + 0.48);
    const go = ctx.createGain();
    go.gain.setValueAtTime(0.0001, t);
    go.gain.linearRampToValueAtTime(perdi ? 0.09 : 0.06, t + 0.02);
    go.gain.exponentialRampToValueAtTime(0.0001, t + 0.52);
    o.connect(fo).connect(go).connect(destino);
    o.start(t);
    o.stop(t + 0.55);
  }

  return { atualizarMotor, pararMotor, contagem, decolagem, marco, saque, fuga };
}

export function configurarAviaozinho({ socket, appState, showToast, pessoaDaCall = () => null }) {
  const palco = document.querySelector('#mesa-21');
  const titulo = document.querySelector('#titulo-21');
  const jogo = document.querySelector('#jogo-aviaozinho');
  const ceu = jogo.querySelector('.ceu-aviao');
  const canvas = jogo.querySelector('.cena-aviao');
  const ctx2d = canvas.getContext('2d');
  const aviao = jogo.querySelector('.aviao');
  const multEl = jogo.querySelector('.mult-aviao');
  const barraEmbarque = multEl.querySelector('.barra-embarque');
  const barraPreenchida = barraEmbarque.querySelector('i');
  const faixaAlt = jogo.querySelector('.faixa-altitude');
  const bannerSaque = jogo.querySelector('.banner-saque-aviao');
  const saquesEl = jogo.querySelector('.saques-aviao');
  const historico = jogo.querySelector('.historico-aviao');
  const aviso = jogo.querySelector('#aviso-aviao');
  const apostadores = jogo.querySelector('#apostadores-aviao');
  const montar = jogo.querySelector('#montar-aviao');
  const valorInput = jogo.querySelector('#valor-aviao-input');
  const acoes = jogo.querySelector('#acoes-aviao');
  const autoLigado = jogo.querySelector('#auto-aviao-ligado');
  const autoValor = jogo.querySelector('#auto-aviao-valor');
  const botao = acao => acoes.querySelector(`[data-acao="${acao}"]`);

  let aba = palco.dataset.jogo;
  let canal = null, mesa = null, carteira = null, recebidoEm = 0;
  let seqBroadcast = 0, desconectado = false, enviandoAcao = false;
  let decolouRodada = null, caiuRodada = null, saqueiRodada = null, ultimoMarco = 1, quadro = 0;
  let ultimoSegundoContagem = null;
  let bannerTimer = null;

  // Estado da cena animada (câmera, partículas, nuvens, estrelas, paraquedistas, ondas de crash).
  let ultimoFrame = 0;
  let camX = 0, camY = 0;
  let ultimoAviaoX = 0, ultimoAviaoY = 0;
  let tempoTremor = 0;
  let rodadaCena = null;
  const saquesVistos = new Set();
  const fumaca = [];
  const paraquedistas = [];
  const ondasCrash = [];
  const imagensAvatar = new Map(); // src -> HTMLImageElement
  const imagensCenario = new Map(); // "pasta/i" -> HTMLImageElement
  const padroesCenario = new WeakMap();
  const imgPista = new Image();
  imgPista.decoding = 'async';
  imgPista.src = `${BASE_CENARIOS}/pista.png`;
  let cenarioAtual = cenarioDaRodada(null);
  let acumuladorFumaca = 0;

  function pegarCamada(pasta, i) {
    const chave = `${pasta}/${i}`;
    let img = imagensCenario.get(chave);
    if (!img) {
      img = new Image();
      img.decoding = 'async';
      img.src = `${BASE_CENARIOS}/${pasta}/${i}.png`;
      imagensCenario.set(chave, img);
    }
    return img.complete && img.naturalWidth > 0 ? img : null;
  }

  function precarregarCenario(cen) {
    for (const bloco of [cen.chao, cen.nuvens, cen.alto]) {
      for (let i = 1; i <= bloco.n; i++) pegarCamada(bloco.pasta, i);
    }
  }
  // O cenário só é baixado quando a aba do avião abre (antes era no boot do app, mesmo sem jogar).

  // Uma pintura por camada evita somar a opacidade na emenda entre duas cópias.
  function repetirCamada(c, img, x, y, tileW, tileH, largura) {
    let padrao = padroesCenario.get(img);
    if (!padrao) {
      padrao = c.createPattern(img, 'repeat-x');
      padroesCenario.set(img, padrao);
    }
    const escalaX = tileW / img.naturalWidth;
    c.save();
    c.translate(x, y);
    c.scale(escalaX, tileH / img.naturalHeight);
    c.fillStyle = padrao;
    c.fillRect(0, 0, (largura - x) / escalaX, img.naturalHeight);
    c.restore();
  }

  // Desenha um pacote de camadas pixel art em parallax horizontal contínuo (sem emendas).
  function desenharPacote(c, pacote, w, h, alfa, deslVertical = 0, fixarFundo = false) {
    if (alfa <= 0.01) return false;
    let desenhou = false;
    c.save();
    c.globalAlpha = alfa;
    c.imageSmoothingEnabled = false;
    for (let i = 1; i <= pacote.n; i++) {
      const img = pegarCamada(pacote.pasta, i);
      if (!img) continue;
      desenhou = true;
      const frac = pacote.n > 1 ? (i - 1) / (pacote.n - 1) : 0;
      const vel = i === 1 ? 0.03 : 0.09 + Math.pow(frac, 1.35) * 0.92;
      const tileH = h;
      const tileW = Math.max(1, Math.ceil(img.naturalWidth * (tileH / img.naturalHeight)));
      const off = ((camX * vel) % tileW + tileW) % tileW;
      const yOff = (fixarFundo && i === 1) ? 0 : deslVertical * (0.28 + frac * 0.72);
      if (yOff > h + 40) continue;
      repetirCamada(c, img, Math.floor(-off), Math.floor(yOff), tileW, tileH, w);
    }
    c.restore();
    return desenhou;
  }

  function pegarImagemAvatar(src) {
    if (!src) return null;
    let img = imagensAvatar.get(src);
    if (!img) {
      img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.src = src;
      imagensAvatar.set(src, img);
    }
    return img.complete && img.naturalWidth > 0 ? img : null;
  }

  // Nuvens e estrelas determinísticas pra não piscarem nem sumirem no resize.
  const nuvens = Array.from({ length: 18 }, (_, i) => ({
    x: (i * 0.193 + 0.05) % 1.35 - 0.15,
    y: 0.08 + ((i * 0.371) % 0.64),
    camada: i % 3, // 0 fundo, 1 meio, 2 perto
    escala: 0.55 + (i % 3) * 0.38 + ((i * 17) % 10) * 0.03,
    forma: i % 4,
  }));
  const estrelas = Array.from({ length: 64 }, (_, i) => ({
    x: ((i * 0.6180339) % 1),
    y: ((i * 0.381966 + 0.07) % 0.88),
    r: 0.7 + (i % 3) * 0.55,
    fase: i * 1.7,
    vel: 0.3 + (i % 4) * 0.25,
  }));
  const linhasVento = Array.from({ length: 14 }, (_, i) => ({
    x: (i * 0.17) % 1,
    y: 0.08 + ((i * 0.29) % 0.84),
    comp: 42 + (i % 4) * 26,
    vel: 1 + (i % 3) * 0.35,
  }));

  // Aposta e saque automático da última vez ficam guardados no aparelho.
  let salvo = {};
  try { salvo = JSON.parse(localStorage.getItem(CHAVE) || '{}') || {}; } catch {}
  let valor = Number.isSafeInteger(salvo.valor) && salvo.valor >= 0 && salvo.valor <= APOSTA_MAX ? salvo.valor : 10;
  valorInput.value = valor > 0 ? String(valor) : '';
  const autoSalvo = Number(salvo.auto);
  autoLigado.checked = Number.isFinite(autoSalvo) && autoSalvo >= 1.01 && autoSalvo <= TETO;
  if (autoLigado.checked) autoValor.value = autoSalvo.toFixed(2);
  const guardar = () => {
    try { localStorage.setItem(CHAVE, JSON.stringify({ valor, auto: autoLigado.checked ? lerAuto() : null })); } catch {}
  };

  const ativo = () => !palco.hidden && aba === 'aviaozinho';
  const tocar = criarSons(appState, ativo);
  const audio = criarAudioAviao(appState, ativo);
  const comConta = () => Boolean(appState.myUser?.accountId);
  const minha = () => mesa?.apostas.find(a => a.id === socket.id);
  const voo = () => (mesa?.voo ?? 0) + (performance.now() - recebidoEm);
  const restante = () => Math.max(0, (mesa?.restante ?? 0) - (performance.now() - recebidoEm));
  const saldoDisponivel = () => carteira?.saldo == null ? 0 : Math.min(APOSTA_MAX, carteira.saldo + (minha()?.valor || 0));

  function lerAuto() {
    const n = Math.round(Number(String(autoValor.value).replace(',', '.')) * 100) / 100;
    return Number.isFinite(n) ? Math.min(TETO, Math.max(1.01, n)) : 2;
  }

  function sincronizarInputValor() {
    if (document.activeElement !== valorInput) valorInput.value = valor > 0 ? String(valor) : '';
  }

  // ---------- Conversa com o servidor ----------
  function pedir(acao, extra = {}) {
    const canalPedido = canal;
    if (!canalPedido) return Promise.resolve({ erro: 'Entre num canal de voz.' });
    if (acao !== 'ver') tocar.precarregar();
    const seqAntes = seqBroadcast;
    return new Promise(resolve => {
      socket.timeout(6000).emit('jogar-aviaozinho', { canal: canalPedido, acao, rodada: mesa?.rodada, ...extra },
        (erro, r) => resolve(erro
          ? { erro: 'O avião não respondeu.', _canal: canalPedido, _seq: seqAntes }
          : { ...(r || {}), _canal: canalPedido, _seq: seqAntes }));
    });
  }
  async function jogar(acao, extra) {
    const r = await pedir(acao, extra);
    // Ignora resposta se mudou de canal ou se um broadcast mais recente já atualizou a mesa.
    if (r.mesa !== undefined && r._canal === canal && r._seq === seqBroadcast) receber({ canal: r._canal, ...r });
    if (r.erro && r._canal === canal) { showToast(r.erro, 'error'); tocar('bater', 0, .25); }
    return !r.erro;
  }
  function receber(dados) {
    if (!dados || dados.canal !== canal) return;
    mesa = dados.mesa;
    recebidoEm = performance.now();
    if (dados.carteira) novaCarteira(dados.carteira);
    if (ativo()) desenhar();
  }
  function novaCarteira(c) {
    carteira = c;
    window.dispatchEvent(new CustomEvent('teletela-carteira', { detail: { carteira: c, de: 'aviaozinho' } }));
  }
  window.addEventListener('teletela-carteira', ev => {
    if (ev.detail.de === 'aviaozinho') return;
    carteira = ev.detail.carteira;
    if (ativo()) desenharPainel();
  });
  socket.on('mesa-aviaozinho', dados => {
    if (dados?.canal === canal) seqBroadcast++;
    receber(dados);
  });

  function entrarNoCanal() {
    canal = appState.currentChannelId || null;
    mesa = null;
    rodadaCena = null;
    seqBroadcast++;
    limparCenaRodada();
    encerrarLoop();
    if (canal) {
      pedir('ver').then(r => {
        if (r.mesa !== undefined && r._canal === canal && r._seq === seqBroadcast) receber({ canal: r._canal, ...r });
      });
    } else if (ativo()) {
      desenhar();
    }
  }
  window.addEventListener('teletela-call-joined', entrarNoCanal);
  window.addEventListener('teletela-call-left', entrarNoCanal);
  socket.on('connect', () => {
    desconectado = false;
    if (appState.currentChannelId) entrarNoCanal();
    else if (ativo()) desenharPainel();
  });
  socket.on('disconnect', () => {
    desconectado = true;
    encerrarLoop();
    if (ativo()) {
      aviso.textContent = 'Conexão perdida. Reconectando…';
      botao('sacar').disabled = true;
    }
  });

  // Voltou a aparecer: retoma do estado atual da mesa (o voo é calculado pelo relógio).
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ativo() && !quadro) desenhar(); });

  function encerrarLoop() {
    cancelAnimationFrame(quadro);
    quadro = 0;
    clearInterval(desenharPainel.contagem);
    audio.pararMotor();
    // Devolve a memória de vídeo do canvas (em 2K ocupa dezenas de MB); volta ao tamanho no próximo quadro.
    if (!ativo() && largCanvas) { canvas.width = canvas.height = 1; largCanvas = altCanvas = 0; }
  }
  window.addEventListener('teletela-aba-jogo', ev => {
    aba = ev.detail.jogo;
    if (!ativo()) return encerrarLoop();
    precarregarCenario(cenarioAtual);
    titulo.textContent = 'Aviãozinho';
    if (canal !== appState.currentChannelId) entrarNoCanal();
    desenhar();
  });
  // Se o palco inteiro fechar (botão fechar Atividades), cala o motor na hora.
  new MutationObserver(() => { if (!ativo()) encerrarLoop(); }).observe(palco, { attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('beforeunload', () => audio.pararMotor(0.01));

  // ---------- Cena em Canvas ----------
  let largCanvas = 0, altCanvas = 0, dprCanvas = 1;
  // Tamanhos vêm do ResizeObserver: medir com getBoundingClientRect em todo quadro forçava
  // o navegador a refazer o layout logo depois de mexer no painel (era o maior gasto do avião).
  let largCeu = 0, altCeu = 0, largAviaoCache = 140, altAviaoCache = 47;
  const observarTamanho = new ResizeObserver(entradas => {
    for (const e of entradas) {
      const box = e.borderBoxSize?.[0];
      const lw = box ? box.inlineSize : e.contentRect.width;
      const lh = box ? box.blockSize : e.contentRect.height;
      if (e.target === ceu) { largCeu = lw; altCeu = lh; }
      else { largAviaoCache = lw || 140; altAviaoCache = lh || 47; }
    }
  });
  observarTamanho.observe(ceu);
  observarTamanho.observe(aviao);
  function ajustarCanvas() {
    if (!largCeu) { const r = ceu.getBoundingClientRect(); largCeu = r.width; altCeu = r.height; }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(largCeu));
    const h = Math.max(1, Math.round(altCeu));
    if (w !== largCanvas || h !== altCanvas || dpr !== dprCanvas) {
      largCanvas = w; altCanvas = h; dprCanvas = dpr;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    return { w, h, dpr };
  }

  function limparCenaRodada() {
    camX = 0;
    camY = 0;
    ultimoAviaoX = 0;
    ultimoAviaoY = 0;
    tempoTremor = 0;
    fumaca.length = 0;
    paraquedistas.length = 0;
    ondasCrash.length = 0;
    saquesVistos.clear();
    ultimoSegundoContagem = null;
    bannerSaque.hidden = true;
    clearTimeout(bannerTimer);
  }

  function mostrarBannerSaque(a) {
    const lucro = a.ganho - a.valor;
    bannerSaque.innerHTML = `<strong>Sacou em ${fmt(a.saiu)}</strong><span>+${numero(lucro)} coins (${numero(a.ganho)} total)</span>`;
    bannerSaque.hidden = false;
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { bannerSaque.hidden = true; }, 3800);
  }

  function soltarParaquedista(a, x, y, indice) {
    const meu = a.id === socket.id;
    const cor = meu ? '#f4c95d' : CORES_PARAQUEDAS[indice % CORES_PARAQUEDAS.length];
    const pessoa = pessoaDaCall(a.id);
    if (pessoa?.src) pegarImagemAvatar(pessoa.src);
    paraquedistas.push({
      nome: a.nome,
      mult: fmt(a.saiu),
      lucro: '+' + numero(a.ganho - a.valor),
      meu,
      cor,
      src: pessoa?.src || null,
      corAvatar: pessoa?.cor || (meu ? '#c97b18' : '#3a5988'),
      iniciais: pessoa?.iniciais || String(a.nome || '?').trim().slice(0, 2).toUpperCase(),
      crop: pessoa?.crop || null,
      x: x - 22,
      y: y + 10,
      vx: -36 - Math.random() * 20,
      vy: -24,
      vida: 0,
      maxVida: 7.2,
      fase: Math.random() * Math.PI * 2,
    });
  }

  // Calcula posição do avião na tela pra começar de perto na pista e subir rápido pro foco.
  function posicaoAviao(fase, ms, m, w, h, agoraS) {
    const pistaBaseY = h * 0.80;
    const xBase = w * 0.21;
    if (fase === 'espera' || fase === 'apostando' || ms <= 0) {
      const embalo = fase === 'apostando' ? clamp(1 - restante() / 4000, 0, 1) : 0;
      const tremor = semAnimacao() ? 0 : Math.sin(agoraS * (18 + embalo * 24)) * (0.35 + embalo * 2.0);
      return {
        x: xBase + tremor * 0.5,
        y: pistaBaseY + 2 + tremor,
        inclinacao: -3.5 - embalo * 2,
        progX: 0,
        progY: 0,
      };
    }
    const progX = 1 - Math.exp(-ms / 2200);
    const progY = 1 - Math.exp(-ms / 2600);
    const onda = semAnimacao() ? 0 : Math.sin(agoraS * 2.6) * 5.5 * progY;
    const turbulencia = !semAnimacao() && fase === 'voando' && m > 2.2
      ? Math.sin(agoraS * 31) * clamp((Math.log(m) - 0.7) * 0.9, 0, 2.2) : 0;
    const x = w * (0.21 + 0.50 * progX);
    const y = h * (0.79 - 0.45 * progY) + onda + turbulencia;
    // Inclinação natural: nariz empina firme na decolagem e estabiliza subindo.
    const angulo = 8 + 20 * (1 - Math.exp(-ms / 850)) + clamp(Math.log(m) * 4.5, 0, 14);
    return { x, y, inclinacao: -Math.min(40, angulo), progX, progY };
  }

  function desenharNuvem(c, x, y, s, alfa, forma, corBase, corTopo) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.globalAlpha = alfa;
    const bolhas = forma === 0
      ? [[-34, 4, 17], [-12, -8, 25], [16, -4, 22], [38, 6, 15]]
      : forma === 1
      ? [[-26, 4, 16], [0, -9, 26], [26, 4, 17]]
      : forma === 2
      ? [[-40, 6, 15], [-17, -4, 22], [9, -11, 28], [34, 2, 19], [50, 8, 13]]
      : [[-22, 4, 15], [2, -6, 21], [24, 5, 14]];
    const largBase = forma === 2 ? 104 : forma === 0 ? 86 : 68;
    // Silhueta contínua com base plana suave (estilo nuvem de ilustração, sem recortes).
    const gradNuvem = c.createLinearGradient(0, -34, 0, 18);
    gradNuvem.addColorStop(0, corTopo);
    gradNuvem.addColorStop(0.68, corTopo);
    gradNuvem.addColorStop(1, corBase);
    c.fillStyle = gradNuvem;
    c.beginPath();
    for (const [bx, by, br] of bolhas) { c.moveTo(bx + br, by); c.arc(bx, by, br, 0, Math.PI * 2); }
    c.roundRect(-largBase / 2, 2, largBase, 16, 8);
    c.fill();
    c.restore();
  }

  // Gradiente só é recriado quando a chave (tamanho/cores) muda; antes eram vários por quadro.
  const gradientes = new Map();
  function gradienteEmCache(nome, chave, criar) {
    const g = gradientes.get(nome);
    if (g && g.chave === chave) return g.valor;
    const valor = criar();
    gradientes.set(nome, { chave, valor });
    return valor;
  }

  function desenharCena(fase, ms, m, dt, agoraS) {
    const { w, h, dpr } = ajustarCanvas();
    const c = ctx2d;
    c.save();
    c.scale(dpr, dpr);

    // Pequeno tremor de tela no momento da fuga/crash.
    if (tempoTremor > 0 && !semAnimacao()) {
      tempoTremor = Math.max(0, tempoTremor - dt);
      const amp = (tempoTremor / 0.28) * 7;
      c.translate((Math.random() - 0.5) * amp * 2, (Math.random() - 0.5) * amp * 2);
    }

    const alt = Math.log(Math.max(1, m));
    const cores = coresDoCeu(alt);

    // 1. Gradiente atmosférico de apoio (fallback se o parallax local ainda estiver carregando)
    c.fillStyle = gradienteEmCache('ceu', `${h}|${cores.topo}|${cores.meio}|${cores.base}`, () => {
      const grad = c.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, cores.topo);
      grad.addColorStop(0.56, cores.meio);
      grad.addColorStop(1, cores.base);
      return grad;
    });
    c.fillRect(0, 0, w, h);

    // 2. Camadas reais de parallax pixel-art (cidade na decolagem -> nuvens -> céu alto)
    const kNuvens = clamp((alt - 0.18) / 0.72, 0, 1);
    const kAlto = clamp((alt - 1.55) / 1.05, 0, 1);
    const temChao = desenharPacote(c, cenarioAtual.chao, w, h, 1 - kNuvens * 0.92, camY * 0.58, true);
    const temNuvens = desenharPacote(c, cenarioAtual.nuvens, w, h, kNuvens * (1 - kAlto * 0.88), 0, false);
    const temAlto = desenharPacote(c, cenarioAtual.alto, w, h, kAlto, 0, false);
    const usandoParallax = temChao || temNuvens || temAlto;

    // Clarão rápido e sutil de relâmpago no cenário de Tempestade enquanto corta as nuvens
    if (cenarioAtual.id === 'tempestade' && kNuvens > 0.25 && kAlto < 0.75 && !semAnimacao()) {
      const pulsoRaio = Math.sin(agoraS * 3.7) * Math.sin(agoraS * 11.3);
      if (pulsoRaio > 0.94) {
        c.fillStyle = `rgba(205, 238, 255, ${((pulsoRaio - 0.94) * 2.4).toFixed(3)})`;
        c.fillRect(0, 0, w, h);
      }
    }

    // 3. Estrelas (reforçam a estratosfera e o espaço em multiplicadores altos)
    const alfaEstrelas = clamp((alt - 1.35) / 1.35, 0, 1);
    if (alfaEstrelas > 0.01) {
      for (const e of estrelas) {
        const sx = ((e.x * w - camX * 0.08 * e.vel) % w + w) % w;
        const sy = ((e.y * h + camY * 0.06 * e.vel) % h + h) % h;
        const piscar = semAnimacao() ? 0.85 : 0.55 + 0.45 * Math.sin(agoraS * 2.2 + e.fase);
        c.fillStyle = `rgba(255, 250, 232, ${(alfaEstrelas * piscar).toFixed(3)})`;
        c.beginPath();
        c.arc(sx, sy, e.r, 0, Math.PI * 2);
        c.fill();
      }
    }

    // 4. Faixas suaves de aurora boreal (10×+)
    const alfaAurora = clamp((alt - 2.15) / 1.1, 0, 1) * clamp(1 - (alt - 4.4) / 1.4, 0.25, 1);
    if (alfaAurora > 0.01) {
      c.save();
      c.globalCompositeOperation = 'screen';
      for (let k = 0; k < 2; k++) {
        const gAur = c.createLinearGradient(0, h * 0.1, w, h * 0.55);
        gAur.addColorStop(0, 'rgba(72, 236, 178, 0)');
        gAur.addColorStop(0.42, `rgba(${k === 0 ? '74, 236, 186' : '244, 201, 93'}, ${0.22 * alfaAurora})`);
        gAur.addColorStop(0.72, `rgba(${k === 0 ? '118, 174, 255' : '152, 240, 198'}, ${0.14 * alfaAurora})`);
        gAur.addColorStop(1, 'rgba(118, 174, 255, 0)');
        c.fillStyle = gAur;
        c.beginPath();
        const baseY = h * (0.2 + k * 0.14);
        c.moveTo(0, baseY);
        for (let x = 0; x <= w; x += 48) {
          const y = baseY + Math.sin(x * 0.008 + agoraS * (0.7 + k * 0.3) + k * 2) * 28;
          c.lineTo(x, y);
        }
        c.lineTo(w, baseY + 110);
        c.lineTo(0, baseY + 110);
        c.closePath();
        c.fill();
      }
      c.restore();
    }

    // 5. Fallback de nuvens vetoriais só se os PNGs de parallax não estiverem no disco
    if (!usandoParallax) {
      const alfaNuvemGlobal = clamp(1 - (alt - 1.7) / 1.3, 0, 1);
      if (alfaNuvemGlobal > 0.02) {
        const corTopo = alt < 0.45 ? '#fff3d6' : alt < 1.3 ? '#f7fbff' : '#d8c5d9';
        const corBase = alt < 0.45 ? '#d9a47c' : alt < 1.3 ? '#9ec0dc' : '#6c6896';
        for (const n of nuvens) {
          const fator = n.camada === 0 ? 0.18 : n.camada === 1 ? 0.44 : 0.85;
          const pad = 160;
          const nx = (((n.x * (w + pad * 2)) - camX * fator) % (w + pad * 2) + (w + pad * 2)) % (w + pad * 2) - pad;
          const ny = (((n.y * (h + pad)) + camY * fator * 0.55) % (h + pad) + (h + pad)) % (h + pad) - pad * 0.5;
          const alfa = (n.camada === 0 ? 0.22 : n.camada === 1 ? 0.38 : 0.55) * alfaNuvemGlobal;
          desenharNuvem(c, nx, ny, n.escala, alfa, n.forma, corBase, corTopo);
        }
      }
    }

    // Véu atmosférico sutil pra manter o multiplicador legível mesmo nos céus claros
    const alfaVeu = lerp(cenarioAtual.vinheta, 0.14, kAlto);
    c.fillStyle = gradienteEmCache('veu', `${w}|${h}|${alfaVeu.toFixed(3)}`, () => {
      const veu = c.createRadialGradient(w * 0.5, h * 0.30, w * 0.04, w * 0.5, h * 0.38, w * 0.62);
      veu.addColorStop(0, `rgba(7, 13, 28, ${(alfaVeu * 0.95).toFixed(3)})`);
      veu.addColorStop(0.55, `rgba(7, 13, 28, ${(alfaVeu * 0.42).toFixed(3)})`);
      veu.addColorStop(1, 'rgba(7, 13, 28, 0.08)');
      return veu;
    });
    c.fillRect(0, 0, w, h);

    // 6. Pista de decolagem em pixel art (desce e sai do quadro logo após a decolagem!)
    const pistaY = h * 0.77 + camY;
    if (pistaY < h + 180) {
      c.save();
      const pulsando = fase === 'apostando' ? 0.55 + 0.45 * Math.sin(agoraS * (restante() < 3500 ? 14 : 5)) : 0.85;
      if (imgPista.complete && imgPista.naturalWidth > 0) {
        c.imageSmoothingEnabled = false;
        // Mesma escala de pixel dos cenários 576×324 (com piso de altura pra sempre cobrir até a borda inferior)
        const esc = Math.max(h / 324, (h - pistaY + 26) / (imgPista.naturalHeight - 16));
        const tileW = Math.max(1, Math.round(imgPista.naturalWidth * esc));
        const tileH = Math.max(1, Math.round(imgPista.naturalHeight * esc));
        const off = ((camX * 1.25) % tileW + tileW) % tileW;
        const topoPista = Math.floor(pistaY - 18 * esc);
        repetirCamada(c, imgPista, Math.floor(-off), topoPista, tileW, tileH, w);
        // Brilho quente nas luminárias pixeladas dos postes (8 postes por 576px, em x = b*72 + 36, y = 15)
        const passoLuz = 72 * esc;
        const offsetLuz = ((camX * 1.25 - 36.5 * esc) % passoLuz + passoLuz) % passoLuz;
        const yLuz = topoPista + 15.5 * esc;
        const raio = Math.max(10, 8.5 * esc);
        c.fillStyle = gradienteEmCache('luz', `${raio.toFixed(1)}|${pulsando.toFixed(2)}`, () => {
          const brilho = c.createRadialGradient(0, 0, 1, 0, 0, raio);
          brilho.addColorStop(0, `rgba(255, 224, 128, ${(0.82 * pulsando).toFixed(3)})`);
          brilho.addColorStop(0.45, `rgba(255, 178, 64, ${(0.28 * pulsando).toFixed(3)})`);
          brilho.addColorStop(1, 'rgba(255, 178, 64, 0)');
          return brilho;
        });
        for (let lx = -passoLuz; lx < w + passoLuz; lx += passoLuz) {
          const pxLuz = lx - offsetLuz;
          c.translate(pxLuz, yLuz);
          c.beginPath();
          c.arc(0, 0, raio, 0, Math.PI * 2);
          c.fill();
          c.translate(-pxLuz, -yLuz);
        }
      } else {
        // Fallback vetorial se pista.png não existir num clone novo
        const gradGrama = c.createLinearGradient(0, pistaY - 2, 0, pistaY + 140);
        gradGrama.addColorStop(0, '#1e282e');
        gradGrama.addColorStop(1, '#10161c');
        c.fillStyle = gradGrama;
        c.fillRect(0, pistaY - 2, w, h - pistaY + 160);
        c.fillStyle = '#242934';
        c.fillRect(0, pistaY, w, 58);
        const passoFaixa = 64;
        const offsetFaixa = ((camX * 1.25) % passoFaixa + passoFaixa) % passoFaixa;
        c.fillStyle = 'rgba(251, 245, 230, 0.68)';
        for (let fx = -passoFaixa; fx < w + passoFaixa; fx += passoFaixa) c.fillRect(fx - offsetFaixa, pistaY + 26, 30, 4);
      }
      c.restore();
    }

    // 7. Linhas de velocidade / vento quando o voo esquenta (m > 1.8×)
    const alfaVento = fase === 'voando' ? clamp((alt - 0.55) / 1.4, 0, 0.45) : 0;
    if (alfaVento > 0.01 && !semAnimacao()) {
      c.save();
      c.strokeStyle = `rgba(255, 248, 226, ${alfaVento.toFixed(3)})`;
      c.lineWidth = 1.5;
      c.lineCap = 'round';
      for (const lv of linhasVento) {
        const lx = (((lv.x * (w + 140)) - camX * 2.1 * lv.vel) % (w + 140) + (w + 140)) % (w + 140) - 70;
        const ly = (((lv.y * (h + 80)) + camY * 0.7 * lv.vel) % (h + 80) + (h + 80)) % (h + 80) - 40;
        c.beginPath();
        c.moveTo(lx, ly);
        c.lineTo(lx + lv.comp, ly - lv.comp * 0.24);
        c.stroke();
      }
      c.restore();
    }

    // 8. Régua do altímetro na borda direita (mostra a subida desde 1,01×!)
    c.save();
    const rx = w - 12;
    c.strokeStyle = 'rgba(251, 245, 230, 0.22)';
    const espacoTick = 36;
    const deslocTick = (camY * 0.65) % espacoTick;
    for (let y = -espacoTick + deslocTick; y < h + espacoTick; y += espacoTick) {
      const grande = Math.round((y - deslocTick) / espacoTick) % 2 === 0;
      c.beginPath();
      c.moveTo(rx - (grande ? 10 : 5), y);
      c.lineTo(rx, y);
      c.stroke();
    }
    c.restore();

    // 9. Posição do avião + curva luminosa do voo
    const pos = posicaoAviao(fase, ms, m, w, h, agoraS);
    ultimoAviaoX = pos.x;
    ultimoAviaoY = pos.y;

    if (ms > 0) {
      const origX = Math.max(-24, w * 0.21 - camX * 0.52);
      const origY = Math.min(h + 16, h * 0.81 + camY * 0.52);
      const pontaX = pos.x - 16;
      const pontaY = pos.y + 4;
      const passos = 42;
      const caiu = fase === 'caiu';

      const caminhoLinha = new Path2D();
      caminhoLinha.moveTo(origX, origY);
      for (let i = 1; i <= passos; i++) {
        const u = i / passos;
        const cx = lerp(origX, pontaX, u);
        // Curva côncava pra cima acompanhando o empuxo exponencial
        const curvaU = Math.pow(u, 1.55);
        const cy = lerp(origY, pontaY, curvaU);
        caminhoLinha.lineTo(cx, cy);
      }

      // Área preenchida suave abaixo da curva (Path2D separado pra não riscar as laterais!)
      const caminhoArea = new Path2D(caminhoLinha);
      caminhoArea.lineTo(pontaX, h + 20);
      caminhoArea.lineTo(origX, h + 20);
      caminhoArea.closePath();

      c.save();
      const gradArea = c.createLinearGradient(0, pontaY, 0, h);
      if (caiu) {
        gradArea.addColorStop(0, 'rgba(255, 110, 99, 0.28)');
        gradArea.addColorStop(1, 'rgba(255, 110, 99, 0.01)');
      } else {
        gradArea.addColorStop(0, 'rgba(244, 201, 93, 0.34)');
        gradArea.addColorStop(0.65, 'rgba(244, 201, 93, 0.08)');
        gradArea.addColorStop(1, 'rgba(244, 201, 93, 0)');
      }
      c.fillStyle = gradArea;
      c.fill(caminhoArea);

      // Halo + traço principal somente na curva aberta
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.strokeStyle = caiu ? 'rgba(255, 108, 96, 0.32)' : 'rgba(244, 201, 93, 0.34)';
      c.lineWidth = 10;
      c.stroke(caminhoLinha);

      c.strokeStyle = caiu ? '#ff7d73' : '#ffd56b';
      c.lineWidth = 3.8;
      c.stroke(caminhoLinha);
      c.restore();
    }

    // 10. Chama da turbina do caça + partículas de fumaça / rastro
    if (fase === 'voando' || fase === 'apostando') {
      const rad = pos.inclinacao * Math.PI / 180;
      const largAviao = largAviaoCache;
      const altAviao = altAviaoCache;
      // Bocal traseiro do caça 180×60 (74% pra trás do ponto de âncora e levemente abaixo do eixo)
      const distBocal = largAviao * 0.72;
      const desvioY = altAviao * 0.06;
      const bocalX = pos.x - Math.cos(rad) * distBocal - Math.sin(rad) * desvioY;
      const bocalY = pos.y - Math.sin(rad) * distBocal + Math.cos(rad) * desvioY;
      const embalo = fase === 'voando' ? clamp(0.65 + alt * 0.35, 0.65, 1.45) : clamp(0.18 + (1 - restante() / 6000) * 0.35, 0.18, 0.55);
      const pulsa = semAnimacao() ? 1 : 0.86 + 0.24 * Math.sin(agoraS * 48);

      c.save();
      c.translate(bocalX, bocalY);
      c.rotate(rad);
      const compChama = (fase === 'voando' ? 30 : 14) * embalo * pulsa;
      const largChama = (fase === 'voando' ? 9.5 : 5.5) * Math.min(1.25, embalo);

      // Halo quente da turbina
      const halo = c.createRadialGradient(-compChama * 0.35, 0, 2, -compChama * 0.35, 0, compChama * 1.15);
      halo.addColorStop(0, 'rgba(255, 198, 92, 0.72)');
      halo.addColorStop(0.55, 'rgba(255, 118, 52, 0.28)');
      halo.addColorStop(1, 'rgba(255, 90, 40, 0)');
      c.fillStyle = halo;
      c.beginPath();
      c.arc(-compChama * 0.35, 0, compChama * 1.15, 0, Math.PI * 2);
      c.fill();

      // Cone externo laranja-dourado
      c.fillStyle = 'rgba(255, 152, 56, 0.92)';
      c.beginPath();
      c.moveTo(2, -largChama * 0.55);
      c.quadraticCurveTo(-compChama * 0.6, -largChama * 0.35, -compChama, 0);
      c.quadraticCurveTo(-compChama * 0.6, largChama * 0.35, 2, largChama * 0.55);
      c.closePath();
      c.fill();

      // Núcleo branco-azulado quente
      c.fillStyle = 'rgba(224, 246, 255, 0.96)';
      c.beginPath();
      c.moveTo(2, -largChama * 0.28);
      c.quadraticCurveTo(-compChama * 0.32, -largChama * 0.18, -compChama * 0.58, 0);
      c.quadraticCurveTo(-compChama * 0.32, largChama * 0.18, 2, largChama * 0.28);
      c.closePath();
      c.fill();
      c.restore();

      if (!semAnimacao()) {
        const taxa = fase === 'voando' ? 0.032 : (restante() < 4000 ? 0.09 : 0.22);
        acumuladorFumaca += dt;
        while (acumuladorFumaca >= taxa) {
          acumuladorFumaca -= taxa;
          fumaca.push({
            x: bocalX + (Math.random() - 0.5) * 4,
            y: bocalY + (Math.random() - 0.5) * 4,
            vx: fase === 'voando' ? -(110 + alt * 50) : -36,
            vy: fase === 'voando' ? (24 + Math.random() * 18) : -(5 + Math.random() * 9),
            r: fase === 'voando' ? 5.5 + Math.random() * 3.5 : 4 + Math.random() * 2.5,
            vida: 0,
            maxVida: fase === 'voando' ? 0.72 : 0.9,
            quente: fase === 'voando' && m >= 5,
          });
        }
      }
    }
    for (let i = fumaca.length - 1; i >= 0; i--) {
      const p = fumaca[i];
      p.vida += dt;
      if (p.vida >= p.maxVida) { fumaca.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = p.vida / p.maxVida;
      const r = p.r * (1 + k * 2.1);
      c.fillStyle = p.quente
        ? `rgba(255, 224, 138, ${((1 - k) * 0.42).toFixed(3)})`
        : `rgba(251, 245, 230, ${((1 - k) * 0.36).toFixed(3)})`;
      c.beginPath();
      c.arc(p.x, p.y, r, 0, Math.PI * 2);
      c.fill();
    }

    // 11. Ondas de choque quando o avião some (caiu)
    for (let i = ondasCrash.length - 1; i >= 0; i--) {
      const o = ondasCrash[i];
      o.vida += dt;
      if (o.vida < 0) continue;
      if (o.vida >= o.maxVida) { ondasCrash.splice(i, 1); continue; }
      const k = o.vida / o.maxVida;
      c.save();
      c.strokeStyle = `rgba(255, 138, 127, ${((1 - k) * 0.75).toFixed(3)})`;
      c.lineWidth = 3 * (1 - k) + 0.8;
      c.beginPath();
      c.arc(o.x, o.y, 14 + k * 82, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    // 12. Paraquedistas maiores com a foto de cada pessoa que sacou!
    // Canvas 2D não resolve var() em c.font; lê o token computado uma vez por quadro.
    const familiaFonte = paraquedistas.length
      ? (getComputedStyle(jogo).getPropertyValue('--fonte-titulo').trim() || 'system-ui, sans-serif')
      : '';
    for (let i = paraquedistas.length - 1; i >= 0; i--) {
      const pq = paraquedistas[i];
      pq.vida += dt;
      if (pq.vida >= pq.maxVida || pq.y > h + 120 || pq.x < -150) { paraquedistas.splice(i, 1); continue; }
      const abrir = clamp(pq.vida / 0.28, 0, 1);
      // Desacelera a queda assim que o paraquedas abre
      pq.vx = lerp(pq.vx, -22, dt * 1.8);
      pq.vy = lerp(pq.vy, 34, dt * 2.4);
      pq.x += pq.vx * dt;
      pq.y += pq.vy * dt;
      const balanco = Math.sin(pq.vida * 3.4 + pq.fase) * 0.14;
      const alfa = clamp((pq.maxVida - pq.vida) / 0.95, 0, 1);

      c.save();
      c.translate(pq.x, pq.y);
      c.rotate(balanco);
      c.globalAlpha = alfa;
      const esc = 0.35 + 0.65 * (1 - Math.pow(1 - abrir, 3));

      // Velame maior do paraquedas
      c.save();
      c.scale(esc, esc);
      c.fillStyle = pq.cor;
      c.beginPath();
      c.arc(0, -29, 24, Math.PI, 0);
      c.closePath();
      c.fill();
      // Gomo central claro
      c.fillStyle = 'rgba(255, 250, 236, 0.45)';
      c.beginPath();
      c.ellipse(0, -29, 8.5, 24, 0, Math.PI, 0);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(18, 22, 34, 0.52)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(0, -29, 24, Math.PI, 0);
      c.stroke();
      // Cordas descendo até a foto da pessoa
      c.strokeStyle = 'rgba(251, 245, 230, 0.82)';
      c.lineWidth = 1.25;
      c.beginPath();
      c.moveTo(-22, -29); c.lineTo(-9, -8);
      c.moveTo(-8, -29);  c.lineTo(-3, -10);
      c.moveTo(8, -29);   c.lineTo(3, -10);
      c.moveTo(22, -29);  c.lineTo(9, -8);
      c.stroke();
      c.restore();

      // Retrato circular da pessoa (foto real da call ou iniciais coloridas)
      const raioFoto = 15;
      const fotoY = 4;
      c.save();
      c.shadowColor = 'rgba(0, 0, 0, 0.48)';
      c.shadowBlur = 8;
      c.shadowOffsetY = 3;
      c.beginPath();
      c.arc(0, fotoY, raioFoto, 0, Math.PI * 2);
      c.fillStyle = pq.corAvatar;
      c.fill();
      c.restore();

      const img = pegarImagemAvatar(pq.src);
      c.save();
      c.beginPath();
      c.arc(0, fotoY, raioFoto, 0, Math.PI * 2);
      c.clip();
      if (img) {
        const rec = imageCropRect(img.naturalWidth, img.naturalHeight, 1, pq.crop);
        c.drawImage(img, rec.x, rec.y, rec.width, rec.height, -raioFoto, fotoY - raioFoto, raioFoto * 2, raioFoto * 2);
      } else {
        c.fillStyle = pq.corAvatar;
        c.fillRect(-raioFoto, fotoY - raioFoto, raioFoto * 2, raioFoto * 2);
        c.fillStyle = '#fffaf0';
        c.font = `800 12px ${familiaFonte}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(pq.iniciais, 0, fotoY + 0.5);
      }
      c.restore();

      // Aro em volta da foto
      c.strokeStyle = pq.meu ? '#f4c95d' : '#fff8ea';
      c.lineWidth = pq.meu ? 2.4 : 2;
      c.beginPath();
      c.arc(0, fotoY, raioFoto, 0, Math.PI * 2);
      c.stroke();

      // Etiqueta com nome e multiplicador logo abaixo da foto
      const texto = `${pq.nome} · ${pq.mult}`;
      c.font = `750 12px ${familiaFonte}`;
      const largTxt = c.measureText(texto).width;
      const bw = largTxt + 16;
      const by = fotoY + raioFoto + 5;
      c.fillStyle = pq.meu ? 'rgba(34, 24, 10, 0.9)' : 'rgba(11, 18, 34, 0.86)';
      c.strokeStyle = pq.meu ? '#f4c95d' : 'rgba(251, 245, 230, 0.4)';
      c.lineWidth = pq.meu ? 1.6 : 1.1;
      c.beginPath();
      c.roundRect(-bw / 2, by, bw, 22, 7);
      c.fill();
      c.stroke();
      c.fillStyle = pq.meu ? '#fff3c9' : '#fbf5e6';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(texto, 0, by + 11.5);
      c.restore();
    }

    c.restore();

    // Posiciona o SVG do avião exatamente na ponta (mantém a transição .aviao.foi pro teste!).
    aviao.style.setProperty('--x', pos.x.toFixed(1) + 'px');
    aviao.style.setProperty('--y', pos.y.toFixed(1) + 'px');
    aviao.style.rotate = fase === 'caiu' ? '' : pos.inclinacao.toFixed(1) + 'deg';
    aviao.classList.toggle('foi', fase === 'caiu');
  }

  // ---------- O voo ----------
  function desenhar() {
    const fase = mesa?.fase || 'espera';
    if (mesa?.rodada && mesa.rodada !== rodadaCena) {
      rodadaCena = mesa.rodada;
      cenarioAtual = cenarioDaRodada(mesa.rodada);
      precarregarCenario(cenarioAtual);
      limparCenaRodada();
    }
    jogo.dataset.fase = fase;
    historico.innerHTML = (mesa?.historico || []).map(m => `<li class="${faixa(m)}">${fmt(m)}</li>`).join('');
    historico.hidden = !mesa?.historico?.length;

    if (fase === 'voando' && decolouRodada !== mesa.rodada) {
      decolouRodada = mesa.rodada;
      ultimoMarco = 1;
      if (voo() < 1500) audio.decolagem();
    }

    // Detecta novos saques (seu ou de amigos na call) pra soltar paraquedista + som.
    // Também pré-carrega a foto de quem está a bordo pra abrir instantânea no paraquedas.
    if (mesa?.apostas) {
      mesa.apostas.forEach((a, idx) => {
        const pessoa = pessoaDaCall(a.id);
        if (pessoa?.src) pegarImagemAvatar(pessoa.src);
        if (a.saiu == null) return;
        const chave = `${mesa.rodada}:${a.id}`;
        if (saquesVistos.has(chave)) return;
        saquesVistos.add(chave);
        const meu = a.id === socket.id;
        if (fase === 'voando' && ultimoAviaoX > 0) {
          soltarParaquedista(a, ultimoAviaoX, ultimoAviaoY, idx);
        }
        if (meu && saqueiRodada !== mesa.rodada) {
          saqueiRodada = mesa.rodada;
          tocar('pote', 0, .55);
          audio.saque(true);
          brilhar(multEl);
          mostrarBannerSaque(a);
        } else if (!meu && fase === 'voando') {
          audio.saque(false);
        }
      });
    }

    if (fase === 'caiu' && caiuRodada !== mesa.rodada) {
      caiuRodada = mesa.rodada;
      const eu = minha();
      const perdi = Boolean(eu && eu.saiu == null);
      audio.fuga(perdi);
      if (perdi) tocar('bater', 240, .28);
      tempoTremor = semAnimacao() ? 0 : 0.28;
      if (ultimoAviaoX > 0) {
        ondasCrash.push({ x: ultimoAviaoX, y: ultimoAviaoY, vida: 0, maxVida: 0.65 });
        ondasCrash.push({ x: ultimoAviaoX, y: ultimoAviaoY, vida: -0.1, maxVida: 0.72 });
      }
    }

    // Etiquetas fixas de quem já sacou nessa rodada (canto inferior esquerdo do céu).
    const saques = (mesa?.apostas || []).filter(a => a.saiu != null);
    saquesEl.innerHTML = saques.map(a =>
      `<span class="${a.id === socket.id ? 'meu' : ''}"><b>${escapar(a.nome)}</b> ${fmt(a.saiu)} <em>+${numero(a.ganho - a.valor)}</em></span>`
    ).join('');

    cancelAnimationFrame(quadro);
    ultimoFrame = performance.now();
    passoQuadro(ultimoFrame, true);
    desenharPainel();
  }

  // Só troca o texto quando muda (trocar, mesmo igual, refaz o layout do painel).
  function porTexto(el, t) { if (el.textContent !== t) el.textContent = t; }
  // Mesmo motivo: escrever atributo igual já invalida o estilo e custa um recálculo por quadro.
  function porDado(el, chave, v) { if (el.dataset[chave] !== v) el.dataset[chave] = v; }
  function porEscondido(el, v) { if (el.hidden !== v) el.hidden = v; }

  function passoQuadro(agora, forcar = false) {
    // Minimizado não desenha (o backgroundThrottling do app está desligado pra voz não falhar).
    if (!ativo() || desconectado || document.hidden) return encerrarLoop();
    const fase = mesa?.fase || 'espera';
    // Teto de quadros: em monitor de 144/180 Hz o rAF vinha na taxa da tela. Voo e embarque
    // até 60/s; na espera (só nuvens passando) ou com a janela sem foco, 30/s basta.
    const efeitos = paraquedistas.length > 0 || ondasCrash.length > 0 || tempoTremor > 0;
    const corrido = (fase === 'voando' || fase === 'apostando' || efeitos) && document.hasFocus();
    const intervalo = corrido ? 1000 / 60 : 1000 / 30;
    if (!forcar && agora - ultimoFrame < intervalo - 2) { quadro = requestAnimationFrame(passoQuadro); return; }
    const dt = clamp((agora - ultimoFrame) / 1000, 0.001, 0.08);
    ultimoFrame = agora;

    let ms = 0, m = 1;
    if (fase === 'voando') { ms = voo(); m = Math.min(TETO, multEm(ms)); }
    else if (fase === 'caiu') { m = mesa.ponto; ms = tempoAte(m); }

    const alt = Math.log(Math.max(1, m));
    // Câmera avança conforme a velocidade real do avião (rápido na decolagem, acelerando no alto).
    if (fase === 'voando') {
      const vel = 190 + alt * 230;
      camX += vel * dt;
      camY += (72 + alt * 125) * dt;
      audio.atualizarMotor('voando', alt);
    } else if (fase === 'apostando') {
      const rest = restante();
      const embalo = clamp(1 - rest / 5000, 0, 1);
      camX += (12 + embalo * 38) * dt;
      camY = lerp(camY, 0, dt * 6);
      audio.atualizarMotor('pista', embalo);
      const seg = Math.ceil(rest / 1000);
      if (seg >= 1 && seg <= 3 && seg !== ultimoSegundoContagem) {
        ultimoSegundoContagem = seg;
        audio.contagem(seg);
      }
    } else if (fase === 'espera') {
      camX += 10 * dt;
      camY = lerp(camY, 0, dt * 6);
      audio.pararMotor();
    } else {
      audio.pararMotor();
    }

    desenharCena(fase, ms, m, dt, agora / 1000);

    // Multiplicador, faixa de altitude e barra de contagem.
    const forte = multEl.querySelector('strong'), sub = multEl.querySelector('span');
    const zona = zonaAltitude(fase, m);
    porDado(multEl, 'fase', fase);
    porDado(multEl, 'nivel', String(zona.nivel));
    porTexto(faixaAlt, fase === 'caiu' ? zona.rotulo : `${cenarioAtual.nome} · ${zona.rotulo}`);
    porDado(faixaAlt, 'nivel', String(zona.nivel));

    if (fase === 'caiu') {
      porTexto(forte, fmt(m));
      porTexto(sub, 'Voou pra longe!');
      const p = clamp(restante() / PAUSA_RESULTADO, 0, 1);
      porEscondido(barraEmbarque, false);
      barraPreenchida.style.transform = `scaleX(${p.toFixed(3)})`;
    } else if (fase === 'voando') {
      porTexto(forte, fmt(m));
      porTexto(sub, '');
      porEscondido(barraEmbarque, true);
      marcos(m);
    } else if (fase === 'apostando') {
      const rest = restante();
      porTexto(forte, Math.ceil(rest / 1000) + ' s');
      porTexto(sub, 'Embarque aberto · preparando decolagem');
      porEscondido(barraEmbarque, false);
      barraPreenchida.style.transform = `scaleX(${clamp(rest / TEMPO_APOSTAS, 0, 1).toFixed(3)})`;
    } else {
      porTexto(forte, fmt(1));
      porTexto(sub, comConta() ? 'Aposte pra decolar' : 'Esperando apostas');
      porEscondido(barraEmbarque, true);
    }

    // Botão SACAR atualizado ao vivo com o valor da hora.
    const eu = minha();
    if (fase === 'voando' && eu && eu.saiu == null) {
      porTexto(botao('sacar').querySelector('small'), numero(pagar(eu.valor, m)) + ' coins');
    }

    // Continua animando quando voando, embarcando, na espera (nuvens/pista vivas) ou enquanto houver efeitos de queda.
    const animar = fase === 'voando' || fase === 'apostando' || !semAnimacao() || paraquedistas.length > 0 || ondasCrash.length > 0 || tempoTremor > 0;
    if (animar) quadro = requestAnimationFrame(passoQuadro);
  }

  // Um sino cristalino a cada marco (2×, 3×, 5×, 10×…), mais agudo quanto mais alto.
  function marcos(m) {
    const lista = [2, 3, 5, 10, 20, 50, 100, 200, 500];
    const passou = lista.filter(x => x <= m && x > ultimoMarco);
    if (!passou.length) return;
    ultimoMarco = passou.at(-1);
    audio.marco(lista.indexOf(ultimoMarco));
    brilhar(multEl);
  }

  // ---------- Painel ----------
  function desenharPainel() {
    const fase = mesa?.fase || 'espera';
    const eu = minha();
    const saldo = carteira?.saldo;
    const aberto = comConta() && (fase === 'espera' || fase === 'apostando');
    montar.hidden = !aberto;
    sincronizarInputValor();

    for (const b of montar.querySelectorAll('[data-ficha]')) {
      b.disabled = saldo != null && saldo + (eu?.valor || 0) < valor + Number(b.dataset.ficha);
    }
    for (const b of montar.querySelectorAll('[data-ajuste="dobro"], [data-ajuste="max"]')) {
      b.disabled = saldo == null;
    }
    const auto = autoLigado.checked ? lerAuto() : null;
    for (const b of montar.querySelectorAll('[data-auto-preset]')) {
      const ativoPreset = auto != null && Math.abs(auto - Number(b.dataset.autoPreset)) < 0.001;
      b.setAttribute('aria-pressed', String(ativoPreset));
    }

    const igual = eu && eu.valor === valor && (eu.auto ?? null) === auto;
    const apostar = botao('apostar');
    apostar.hidden = !aberto || igual;
    apostar.firstChild.textContent = eu ? 'Trocar aposta' : 'Apostar';
    apostar.querySelector('small').textContent = numero(valor) + ' coins' + (auto ? ' · saca em ' + fmt(auto) : '');
    apostar.disabled = valor < APOSTA_MIN || valor > APOSTA_MAX || (saldo != null && saldo + (eu?.valor || 0) < valor);

    botao('cancelar').hidden = !(fase === 'apostando' && eu);
    botao('pronto').hidden = !(fase === 'apostando' && eu);
    botao('pronto').disabled = Boolean(eu?.pronto);
    botao('pronto').firstChild.textContent = eu?.pronto ? 'Pronto ✓' : 'Pronto';

    const podeSacar = fase === 'voando' && eu && eu.saiu == null;
    botao('sacar').hidden = !podeSacar;
    botao('sacar').disabled = desconectado || enviandoAcao;
    acoes.hidden = [...acoes.children].every(b => b.hidden);

    apostadores.innerHTML = (mesa?.apostas || []).map(a => {
      const estadoCls = a.saiu != null ? ' sacou' : fase === 'caiu' ? ' perdeu' : a.pronto && fase === 'apostando' ? ' pronto' : '';
      const euCls = a.id === socket.id ? ' meu' : '';
      const extra = a.saiu != null
        ? ` <b class="ganho">${fmt(a.saiu)} +${numero(a.ganho - a.valor)}</b>`
        : fase === 'caiu'
          ? ' <span class="estado-tag">perdeu</span>'
          : a.pronto && fase === 'apostando'
            ? ' <span class="estado-tag">pronto</span>'
            : fase === 'voando'
              ? ' <span class="estado-tag">no ar</span>'
              : '';
      return `<span class="apostador${estadoCls}${euCls}"><strong>${escapar(a.nome)}</strong> <span class="aposta-val">${numero(a.valor)}</span>${extra}</span>`;
    }).join('');

    const texto = () => {
      if (desconectado) return 'Conexão perdida. Reconectando…';
      if (!comConta()) return 'Entre na sua conta pra apostar. Dá pra assistir o voo daqui.';
      if (fase === 'espera') return `Monte sua aposta (a partir de ${APOSTA_MIN} coins). A primeira abre 15 s de embarque pra call.`;
      if (fase === 'apostando') return eu
        ? `A bordo com ${numero(eu.valor)} coins${eu.auto ? ' · saque automático em ' + fmt(eu.auto) : ''}. Decola em ${Math.ceil(restante() / 1000)} s.`
        : `Embarque aberto: ${Math.ceil(restante() / 1000)} s pra entrar no voo.`;
      if (fase === 'voando') return !eu
        ? 'O avião está no ar. Prepare a aposta pro próximo voo.'
        : eu.saiu != null
          ? `Você pulou em ${fmt(eu.saiu)} e levou ${numero(eu.ganho)} coins.`
          : 'Saque antes que ele voe pra longe! (Espaço saca na hora)';
      if (!eu) return `O avião voou em ${fmt(mesa.ponto)}. Próxima decolagem já já.`;
      return eu.saiu != null
        ? `Você pulou em ${fmt(eu.saiu)} e levou ${numero(eu.ganho)} coins.`
        : `Voou em ${fmt(mesa.ponto)} com seus ${numero(eu.valor)} coins.`;
    };
    aviso.textContent = texto();
    clearInterval(desenharPainel.contagem);
    if (fase === 'apostando') desenharPainel.contagem = setInterval(() => { if (ativo()) aviso.textContent = texto(); }, 500);
  }

  // ---------- Cliques e teclado ----------
  montar.addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.autoPreset) {
      autoLigado.checked = true;
      autoValor.value = Number(b.dataset.autoPreset).toFixed(2);
      tocar(somDeFicha(), 0, .25);
      guardar();
      desenharPainel();
      return;
    }
    if (b.dataset.montar === 'limpar') {
      valor = 0;
    } else if (b.dataset.ajuste === 'metade') {
      valor = Math.max(APOSTA_MIN, Math.floor(valor / 2));
    } else if (b.dataset.ajuste === 'dobro') {
      valor = Math.max(APOSTA_MIN, Math.min(saldoDisponivel(), Math.max(APOSTA_MIN, valor * 2)));
    } else if (b.dataset.ajuste === 'max') {
      valor = Math.max(APOSTA_MIN, saldoDisponivel());
    } else if (b.dataset.ficha) {
      valor = Math.min(APOSTA_MAX, valor + Number(b.dataset.ficha));
    } else {
      return;
    }
    valorInput.value = valor > 0 ? String(valor) : '';
    tocar(somDeFicha(), 0, .3);
    guardar();
    desenharPainel();
  });

  valorInput.addEventListener('input', () => {
    const n = Math.floor(Number(valorInput.value));
    valor = Number.isFinite(n) && n > 0 ? Math.min(APOSTA_MAX, n) : 0;
    guardar();
    desenharPainel();
  });
  valorInput.addEventListener('blur', sincronizarInputValor);

  autoValor.addEventListener('input', () => {
    guardar();
    desenharPainel();
  });
  for (const el of [autoLigado, autoValor]) el.addEventListener('change', () => {
    if (autoLigado.checked) autoValor.value = lerAuto().toFixed(2);
    guardar();
    desenharPainel();
  });

  acoes.addEventListener('click', async ev => {
    const b = ev.target.closest('button');
    if (!b || b.disabled || enviandoAcao) return;
    const acao = b.dataset.acao;
    enviandoAcao = true;
    b.disabled = true;
    try {
      if (acao === 'apostar') {
        if (await jogar('apostar', { valor, auto: autoLigado.checked ? lerAuto() : null })) tocar('fichas', 0, .35);
      } else if (acao === 'sacar') {
        await jogar('sacar');
      } else if (await jogar(acao) && acao === 'cancelar') {
        tocar('fichas', 0, .35);
      }
    } finally {
      enviandoAcao = false;
      if (ativo()) desenharPainel();
      else b.disabled = false;
    }
  });

  // Espaço saca, pra não ter que mirar no botão com o avião subindo.
  document.addEventListener('keydown', ev => {
    if (!ativo() || ev.key !== ' ' || ev.repeat || ev.target.closest('input, textarea, [contenteditable="true"]')) return;
    const b = botao('sacar');
    if (b.hidden || b.disabled) return;
    ev.preventDefault();
    b.click();
  });

  entrarNoCanal();
}
