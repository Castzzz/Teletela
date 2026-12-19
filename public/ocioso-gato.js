// Gato da tela parada: entra andando pela borda de baixo da janela, para, senta, se lambe,
// espreguiça, deita e dorme (com os "z" subindo). Mexeu no app, ele levanta e sai correndo.
// Arte: "Pet Cats Pack" do LuizMelo (CC0), montada por scripts/gato-sprite.py.
// Custo: um canvas pequeno que só se move por transform e redesenha no ritmo da animação
// (8 a 16 quadros/s); dormindo, só os "z" mexem, a ~6 quadros/s.

const CEL = { w: 30, h: 17 }; // tamanho de cada quadro na folha (pés na última linha)
// Mesma ordem de scripts/gato-sprite.py: [primeira coluna, quantidade].
const ANIM = { andar: [0, 8], correr: [8, 8], deitar: [16, 8], sentado: [24, 1], lamber: [25, 5],
  espreguicar: [30, 13], dormir: [43, 1], dormirEsticado: [44, 1], parado: [45, 10] };
const GATOS = 6;
const PRETO = 1; // some no tema escuro
const BRANCO = 4; // some no tema claro
const ESCALA = 4;
const ZZZ = 34; // espaço em cima pros "z"
const VEL_ANDAR = 50; // px/s, casado com o ciclo de 8 quadros a 9/s (pés sem escorregar)
const VEL_CORRER = 260;

const ritmo = () => window.__ociosoRitmo || 1;
const sorte = (min, max) => min + Math.random() * (max - min);
let folha = null;

export function carregarFolhaGato() {
  // Folha que falhou (arquivo faltando) tenta de novo na próxima vez.
  if (!folha || (folha.complete && !folha.naturalWidth)) {
    folha = new Image();
    folha.src = 'cassino-local/ocioso/gatos.png';
  }
  return folha;
}

export function criarGato({ aoSumir }) {
  const img = carregarFolhaGato();
  const claro = document.documentElement.dataset.theme === 'claro';
  const opcoes = [...Array(GATOS).keys()].filter((g) => g !== (claro ? BRANCO : PRETO));
  const gato = Number.isInteger(window.__ociosoGato) ? window.__ociosoGato : opcoes[Math.floor(Math.random() * opcoes.length)];
  const W = CEL.w * ESCALA;
  const H = CEL.h * ESCALA + ZZZ;
  const dpr = Math.min(devicePixelRatio || 1, 2);

  const canvas = document.createElement('canvas');
  canvas.className = 'ocioso-canvas ocioso-gato';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.imageSmoothingEnabled = false;
  const corZ = claro ? 'rgba(40, 42, 60, 0.75)' : 'rgba(240, 242, 255, 0.8)';
  document.body.append(canvas);

  // Entra por um lado sorteado e para num ponto do meio da janela.
  const daEsquerda = Math.random() < 0.5;
  let x = daEsquerda ? -W : innerWidth;
  let olhaDireita = daEsquerda;
  let anim = 'andar';
  let quadro = 0;
  let zs = [];
  let timer = null;
  let pausada = false;
  let fugindo = false;
  // Fila de ações: cada uma roda a animação no ritmo dela até acabar (ou anda até um alvo).
  const fila = [];

  function desenhar() {
    ctx.clearRect(0, 0, W, H);
    const [col, n] = ANIM[anim];
    const c = col + Math.min(quadro, n - 1);
    ctx.save();
    if (!olhaDireita) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    if (img.complete && img.naturalWidth) {
      ctx.drawImage(img, c * CEL.w, gato * CEL.h, CEL.w, CEL.h, 0, ZZZ, W, CEL.h * ESCALA);
    }
    ctx.restore();
    if (zs.length) {
      ctx.fillStyle = corZ;
      for (const z of zs) {
        ctx.globalAlpha = Math.max(0, 1 - z.t);
        ctx.font = `700 ${Math.round(9 + z.t * 7)}px system-ui, sans-serif`;
        ctx.fillText('z', z.x, z.y);
      }
      ctx.globalAlpha = 1;
    }
    canvas.style.transform = `translateX(${Math.round(x)}px)`;
    canvas.dataset.anim = anim; // os testes leem pra saber em que parte ele está
  }

  function agendar(ms, fn) {
    clearTimeout(timer);
    timer = setTimeout(() => { timer = null; if (!pausada) fn(); }, ms / ritmo());
  }

  // Cada passo da fila: { anim, fps, vezes } toca a animação; { anim, fps, ate, vel } anda;
  // { anim, ms } segura um quadro parado; { anim:'dormir' } dorme até ser espantado.
  let passo = null;
  let ultimo = 0;
  function proximo() {
    passo = fila.shift();
    if (!passo) { passo = { anim: 'dormir', dormir: true }; }
    anim = passo.anim;
    quadro = passo.reverso ? ANIM[anim][1] - 1 : 0;
    passo.feitas = 0;
    passo.inicio = performance.now();
    if (passo.ate !== undefined) olhaDireita = passo.ate > x;
    ultimo = performance.now();
    tique();
  }

  function tique() {
    if (pausada) return;
    const agora = performance.now();
    const dt = Math.min(0.2, (agora - ultimo) / 1000) * ritmo();
    ultimo = agora;
    const n = ANIM[anim][1];
    if (passo.dormir) {
      // Dormindo: os "z" sobem da cabeça; de vez em quando ele se estica e depois se enrola de novo.
      for (const z of zs) { z.t += dt / 2.4; z.y -= dt * 10; z.x += dt * 4; }
      zs = zs.filter((z) => z.t < 1);
      const cabeca = olhaDireita ? W * 0.72 : W * 0.16;
      if (!zs.length || zs[zs.length - 1].t > 0.36) zs.push({ x: cabeca, y: ZZZ + 8, t: 0 });
      if (!passo.troca) passo.troca = agora + sorte(90_000, 240_000);
      if (agora > passo.troca) { anim = anim === 'dormir' ? 'dormirEsticado' : 'dormir'; passo.troca = agora + sorte(60_000, 200_000); }
      desenhar();
      agendar(160, tique);
      return;
    }
    zs = [];
    if (passo.ate !== undefined) {
      const dir = Math.sign(passo.ate - x);
      x += dir * passo.vel * dt;
      if (Math.sign(passo.ate - x) !== dir) x = passo.ate;
      quadro = (quadro + 1) % n;
      desenhar();
      if (x === passo.ate) { if (passo.fim) passo.fim(); else proximo(); return; }
      agendar(1000 / passo.fps, tique);
      return;
    }
    if (passo.ms) {
      desenhar();
      if (agora - passo.inicio >= passo.ms / ritmo()) { proximo(); return; }
      agendar(Math.min(250, passo.ms), tique);
      return;
    }
    desenhar();
    const acabou = passo.reverso ? quadro <= 0 : quadro >= n - 1;
    if (acabou) {
      passo.feitas++;
      if (passo.feitas >= (passo.vezes || 1)) { agendar(1000 / passo.fps, proximo); return; }
      quadro = passo.reverso ? n - 1 : 0;
    } else quadro += passo.reverso ? -1 : 1;
    agendar(1000 / passo.fps, tique);
  }

  // Roteiro: chega, olha em volta, senta e se lambe, espreguiça, deita e dorme.
  const alvo = Math.round(innerWidth * sorte(0.25, 0.7));
  fila.push(
    { anim: 'andar', fps: 9, ate: alvo, vel: VEL_ANDAR },
    { anim: 'parado', fps: 8, vezes: 2 },
    { anim: 'sentado', ms: sorte(1200, 2500) },
    { anim: 'lamber', fps: 8, vezes: 3 + Math.floor(Math.random() * 3) },
    { anim: 'sentado', ms: sorte(1500, 3000) },
    { anim: 'espreguicar', fps: 10 },
    { anim: 'deitar', fps: 7 },
  );

  let removido = false, seguranca = null;
  function remover() {
    if (removido) return;
    removido = true;
    pausada = true;
    clearTimeout(timer);
    clearTimeout(seguranca);
    canvas.remove();
    aoSumir?.();
  }

  function espantar() {
    if (fugindo) return;
    fugindo = true;
    pausada = false;
    clearTimeout(timer);
    fila.length = 0;
    // Corre pro lado mais perto; se estava deitado, levanta rapidinho antes.
    const saida = x + W / 2 < innerWidth / 2 ? -W - 10 : innerWidth + 10;
    if (['deitar', 'dormir', 'dormirEsticado'].includes(anim)) fila.push({ anim: 'deitar', fps: 22, reverso: true });
    fila.push({ anim: 'correr', fps: 16, ate: saida, vel: VEL_CORRER, fim: remover });
    canvas.classList.add('sumindo');
    proximo();
    seguranca = setTimeout(remover, 2500); // garante a saída mesmo com a janela escondida
  }

  // Sem a arte não tem gato: sai em vez de ficar animando só os "z".
  if (img.complete && img.naturalWidth) proximo();
  else if (img.complete) setTimeout(remover);
  else { img.addEventListener('load', proximo, { once: true }); img.addEventListener('error', remover, { once: true }); }

  return {
    espantar,
    remover,
    pausar() { pausada = true; clearTimeout(timer); },
    continuar() {
      if (!pausada) return;
      pausada = false;
      ultimo = performance.now();
      tique();
    },
  };
}
