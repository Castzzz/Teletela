// Sons do Xadrez (tema Moderno do Lance Claro):
// reproduz os 6 efeitos MP3 em public/xadrez/sons/ via Web Audio com compressor dinâmico,
// controle de sobreposição, mudo e volume salvos no localStorage (com fallback percussivo local).

const STORAGE = 'teletela-xadrez-som-v1';
const ARQUIVOS = Object.freeze({
  lance:    'move-self',
  captura:  'capture',
  roque:    'castle',
  xeque:    'move-check',
  promocao: 'promote',
  fim:      'game-end',
});

const clamp = v => Math.max(0, Math.min(1, v));

export function criarSonsXadrez() {
  let cfg = { mudo: false, volume: 0.7 };
  try {
    const salvo = JSON.parse(localStorage.getItem(STORAGE));
    if (salvo) {
      if (typeof salvo.mudo === 'boolean') cfg.mudo = salvo.mudo;
      if (typeof salvo.volume === 'number' && Number.isFinite(salvo.volume)) cfg.volume = clamp(salvo.volume);
    }
  } catch {}

  let ctx = null, master = null, carregando = null;
  const amostras = new Map();
  const grupos = new Set();

  function pararGrupo(g) {
    for (const s of g.fontes) { try { s.stop(); } catch {} try { s.disconnect(); } catch {} }
    g.fontes.clear();
    grupos.delete(g);
  }
  function silenciar() {
    for (const g of [...grupos]) pararGrupo(g);
  }
  function atualizarGanho() {
    if (!master || !ctx) return;
    try {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(cfg.mudo ? 0 : cfg.volume * 0.75, ctx.currentTime, 0.008);
    } catch {}
  }

  function prepararAmostras(audio) {
    if (carregando) return carregando;
    carregando = Promise.all(Object.entries(ARQUIVOS).map(async ([tipo, arq]) => {
      try {
        const res = await fetch(`xadrez/sons/${arq}.mp3`);
        if (!res.ok) return;
        const buf = await audio.decodeAudioData(await res.arrayBuffer());
        if (ctx === audio) amostras.set(tipo, buf);
      } catch {}
    }));
    return carregando;
  }

  function garantirCtx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx || ctx.state === 'closed') {
      ctx = new AC({ latencyHint: 'interactive' });
      master = ctx.createGain();
      master.gain.value = cfg.mudo ? 0 : cfg.volume * 0.75;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 8;
      comp.ratio.value = 12;
      comp.attack.value = 0.002;
      comp.release.value = 0.09;
      master.connect(comp);
      comp.connect(ctx.destination);
      amostras.clear();
      carregando = null;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    prepararAmostras(ctx);
    return ctx;
  }

  function tocarFallback(audio, quando, grupo, tipo) {
    const freq = tipo === 'xeque' ? 980 : tipo === 'captura' ? 480 : tipo === 'fim' ? 420 : 720;
    const dura = tipo === 'fim' ? 0.22 : 0.12;
    const tam = Math.ceil(audio.sampleRate * dura);
    const buf = audio.createBuffer(1, tam, audio.sampleRate);
    const dados = buf.getChannelData(0);
    for (let i = 0; i < tam; i++) {
      const t = i / audio.sampleRate;
      dados[i] = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t / 0.024) * 0.45;
    }
    const src = audio.createBufferSource();
    src.buffer = buf;
    src.connect(master);
    grupo.fontes.add(src);
    src.onended = () => {
      grupo.fontes.delete(src);
      try { src.disconnect(); } catch {}
      if (!grupo.fontes.size) grupos.delete(grupo);
    };
    src.start(quando);
  }

  async function tocar(tipo) {
    if (!Object.hasOwn(ARQUIVOS, tipo) || cfg.mudo || cfg.volume <= 0 || document.hidden) return false;
    try {
      const audio = garantirCtx();
      if (!audio) return false;
      if (!amostras.has(tipo) && carregando) await carregando;
      if (cfg.mudo || cfg.volume <= 0 || ctx !== audio) return false;
      while (grupos.size >= 3) pararGrupo(grupos.values().next().value);
      const grupo = { fontes: new Set() };
      grupos.add(grupo);
      const agora = audio.currentTime + 0.005;
      const buf = amostras.get(tipo);
      if (buf) {
        const src = audio.createBufferSource();
        src.buffer = buf;
        src.connect(master);
        grupo.fontes.add(src);
        src.onended = () => {
          grupo.fontes.delete(src);
          try { src.disconnect(); } catch {}
          if (!grupo.fontes.size) grupos.delete(grupo);
        };
        src.start(agora);
      } else {
        tocarFallback(audio, agora, grupo, tipo);
      }
      return true;
    } catch {
      silenciar();
      return false;
    }
  }

  function configurar(prox = {}) {
    if (typeof prox.mudo === 'boolean') cfg.mudo = prox.mudo;
    if (typeof prox.volume === 'number' && Number.isFinite(prox.volume)) cfg.volume = clamp(prox.volume);
    if (cfg.mudo || cfg.volume === 0) silenciar();
    atualizarGanho();
    try { localStorage.setItem(STORAGE, JSON.stringify(cfg)); } catch {}
    return { ...cfg };
  }

  return {
    tocar,
    configurar,
    precarregar: () => { if (!cfg.mudo) garantirCtx(); },
    preferencias: () => ({ ...cfg }),
  };
}
