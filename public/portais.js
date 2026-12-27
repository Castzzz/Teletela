// Portais: interface do 2º caça-níquel inspirado em Fire Portals (grade 7×7 Cluster Pays).
// O servidor sorteia a jogada inteira (server/jogos/portais.js) e devolve os eventos;
// aqui animamos queda por coluna, clusters 5+ com popup no centro, explosão, nascimento/salto
// físico/fusão de Fire Portal Wilds com raios convergentes, gravidade real (tumble) e Giros Grátis.
import { COLS, LINS, SIMBOLOS, IDS_PAGANTES, SCATTER, WILD, COMPRAS, precoCompra, pagaCluster, faixaDoPremio, MAX_WILD_MULT, PAGA_BONUS, CHANCE_DOURADO } from './portais-motor.js';
import { prenderCarteira } from './carteira-segura.js';

const APOSTAS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000];
// Fora do turbo tudo roda mais devagar, pra dar tempo de ver os Portais somando e se juntando.
const RITMO = 1.25;
const fmt = n => Math.round(n).toLocaleString('pt-BR');
const fmtDec = n => Number.isInteger(n) ? fmt(n) : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Ícones de Kelano Studio em cassino-local/portais (fora do git, ver LICENCA.txt de lá); o Portal é nosso.
function htmlArte(sym) {
  if (sym === WILD) return '<span class="portais-portal"></span>';
  const nome = sym === SCATTER ? 'Chave' : SIMBOLOS[sym]?.nome;
  return nome ? `<img class="portais-img" src="cassino-local/portais/${sym}.png" alt="${nome}" draggable="false">` : '';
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
  const presenteBtn = $('.portais-presente');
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
  let presente = false; // ainda tem um bônus grátis (o servidor diz): o presente ou o bônus do dia
  let presenteAposta = 5, presenteDia = false;
  function lerPresente(r) {
    if (typeof r?.presente !== 'boolean') return;
    presente = r.presente; presenteDia = Boolean(r.presenteDia); presenteAposta = r.presenteAposta || 5;
  }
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
    // Fechou o jogo no meio do bônus: a animação segue muda até o fim, que é quando o prêmio aparece no saldo.
    if (painel.hidden || palco.hidden || appState.myUser?.isDeafened) return;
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
        nota(135 + c * 14, { dura: 0.06, onda: 'triangle', ganho: 0.04, atraso: c * (turbo ? 0.018 : 0.05), fimFreq: 95 });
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
    const d = turbo ? Math.max(90, duraMs * 0.45) : duraMs * RITMO;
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
    setTimeout(() => pop.remove(), turbo ? 520 : 1050 * RITMO);
  }

  function soltarOndaPortal(c, l, tipo = 'nasce', texto = '') {
    if (!fxEl) return;
    const [x, y] = centroCelPct(c, l);
    const onda = document.createElement('span');
    onda.className = `portais-onda ${tipo}`;
    onda.style.left = `${x}%`;
    onda.style.top = `${y}%`;
    fxEl.append(onda);
    setTimeout(() => onda.remove(), turbo ? 360 : 680 * RITMO);
    if (texto) {
      const tag = document.createElement('span');
      tag.className = 'portais-pop-fusao';
      tag.style.left = `${x}%`;
      tag.style.top = `${y}%`;
      tag.textContent = texto;
      fxEl.append(tag);
      setTimeout(() => tag.remove(), turbo ? 580 : 1150 * RITMO);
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
      orbe.textContent = `×${o.somado}`;
      fxEl.append(orbe);
      setTimeout(() => orbe.remove(), turbo ? 260 : 480 * RITMO);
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
        el.classList.remove('cluster-hit', 'explodindo', 'caindo', 'tumble', 'chave-ativa', 'portal-nasce', 'portal-salto', 'portal-fusao');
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
          el.style.setProperty('--dx', `${(m.de[0] - m.para[0]) * 100}%`);
          el.style.setProperty('--dy', `${(m.de[1] - m.para[1]) * 100}%`);
          void el.offsetWidth;
          el.classList.add('portal-salto');
        } else if (setNasc.has(chave)) {
          void el.offsetWidth;
          el.classList.add('portal-nasce');
        } else if (quedaInicial && !ehWild) {
          // Stagger por coluna (esquerda → direita, de baixo pra cima) estilo Pragmatic Play
          const atraso = c * (turbo ? 16 : 52) + (LINS - 1 - l) * (turbo ? 7 : 21);
          el.style.setProperty('--atraso', `${atraso}ms`);
          void el.offsetWidth;
          el.classList.add('caindo');
        } else if (quedas && quedas[c][l] > 0 && !ehWild) {
          const dist = quedas[c][l];
          el.style.setProperty('--queda', String(dist));
          el.style.setProperty('--atraso', `${c * (turbo ? 8 : 21)}ms`);
          void el.offsetWidth;
          el.classList.add('tumble');
        }
      }
    }
  }
  desenharGrade(GRADE_DEMO, []);

  // ---- Tabela de pagamentos, apostas e compras ----
  const PASSOS = [
    ['livro', '<b>5 ou mais iguais</b> encostados explodem, pagam e deixam cair peças novas.'],
    [WILD, 'Se o grupo não tinha Portal, nasce um <b>Portal ×1</b> no lugar. Ele serve como qualquer símbolo.', '×1'],
    [WILD, 'Cada tipo de símbolo que se liga ao Portal soma <b>+1×</b> nele, e o Portal salta pra outra casa.', '×3'],
    [WILD, `Portais no mesmo grupo <b>somam +1× cada um e depois se multiplicam</b>: 4× com 5× vira 5 · 6 = 30×. Vão até ${MAX_WILD_MULT}×.`, '×30'],
    [SCATTER, `<b>3 Chaves</b> abrem 10 giros grátis, e 7 ou mais abrem 18. Neles, os Portais que nascem ficam até o fim, e mais 3 Chaves num giro dão outros 10. 1 em ${Math.round(1 / CHANCE_DOURADO)} bônus é <b>dourado</b> e paga a tabela cheia.`],
  ];
  function montarInfo() {
    const passos = $('.portais-passos');
    if (passos) {
      passos.innerHTML = PASSOS.map(([sym, txt, mult]) =>
        `<li><span class="portais-mini-ic">${htmlArte(sym)}${mult ? `<i>${mult}</i>` : ''}</span><p>${txt}</p></li>`).join('');
    }
    if (apostaMenu) {
      apostaMenu.innerHTML = APOSTAS.map((v, i) =>
        `<button type="button" data-aposta-idx="${i}">${fmt(v)}</button>`
      ).join('');
    }
    atualizarValores();
    atualizarComprasMenu();
  }

  // Quanto cada símbolo paga já na aposta escolhida, sem a pessoa ter que multiplicar de cabeça.
  let apostaNaTabela = null;
  function atualizarValores() {
    const corpo = $('.portais-tabela tbody');
    const ap = aposta();
    if (!corpo || apostaNaTabela === ap) return;
    apostaNaTabela = ap;
    $('.portais-pag-nota').textContent = `Em coins, na aposta de ${fmt(ap)}. Um Portal no grupo multiplica o valor. Nos giros grátis os grupos pagam ${Math.round(PAGA_BONUS * 100)}% disto (no bônus dourado, tudo).`;
    const valor = (id, n) => fmtDec(+(pagaCluster(id, n) * ap).toFixed(2));
    corpo.innerHTML = IDS_PAGANTES.slice().reverse().map(id =>
      `<tr><th scope="row" title="${SIMBOLOS[id].nome}"><span class="portais-mini-ic">${htmlArte(id)}</span></th>`
      + [5, 10, 15].map(n => `<td>${valor(id, n)}</td>`).join('') + '</tr>').join('');
  }

  // Confirmação da compra, por cima da grade: custa 100 apostas, não pode sair num clique só.
  function atualizarComprasMenu() {
    if (!comprasMenu) return;
    const preco = precoCompra('bonus', aposta());
    const pode = saldo == null || saldo >= preco;
    comprasMenu.innerHTML = `<div><strong>Abrir os giros grátis?</strong><p>${COMPRAS.bonus.desc}</p>`
      + `<b class="portais-confirma-preco">${fmt(preco)} coins</b>${pode ? '' : '<p>Seu saldo não dá pra essa compra.</p>'}`
      + `<div class="portais-confirma-botoes"><button type="button" class="portais-btn" data-cancelar>Voltar</button>`
      + `<button type="button" class="portais-confirmar" data-comprar="bonus" ${pode && !rodando ? '' : 'disabled'}>Comprar</button></div></div>`;
  }

  function atualizarCarteira(c) {
    if (!c) return;
    saldo = c.saldo;
    // Quem escreve no contador é a mesa (vinte-e-um.js), que respeita a trava do prêmio.
    window.dispatchEvent(new CustomEvent('teletela-carteira', { detail: { carteira: c, de: 'portais' } }));
    atualizarComprasMenu();
  }

  const comConta = () => Boolean(appState.myUser?.accountId);
  function atualizarStatusSalao() {
    if (!statusCartao) return;
    statusCartao.textContent = comConta() ? 'Solo · aposta de 5 a 10.000 · 7×7' : 'Entre na sua conta pra jogar';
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
      anteBtn.querySelector('.portais-laje-preco').textContent = `${fmt(precoCompra('ante', ap))} por giro`;
      anteBtn.querySelector('.portais-ante-estado').textContent = ante ? 'Ligada' : 'Desligada';
    }
    if (comprarBtn) {
      comprarBtn.disabled = !logado || rodando;
      comprarBtn.querySelector('.portais-laje-preco').textContent = fmt(precoCompra('bonus', ap));
    }
    if (presenteBtn) {
      presenteBtn.hidden = !presente || !logado;
      presenteBtn.disabled = rodando || autoRestantes > 0;
      presenteBtn.querySelector('strong').textContent = presenteDia ? 'Bônus do dia' : 'Bônus grátis';
      presenteBtn.querySelector('small').textContent = presenteDia ? `aposta de ${fmt(presenteAposta)}, já pago` : 'presente da casa';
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
    atualizarValores();
    atualizarComprasMenu();
  }

  const espera = ms => new Promise(r => setTimeout(r, turbo ? Math.max(35, Math.round(ms * 0.42)) : ms * RITMO));

  function mostrarAviso(tituloTxt, subTxt, ms = 1500) {
    avisoEl.hidden = false;
    avisoEl.querySelector('strong').textContent = tituloTxt;
    avisoEl.querySelector('span').textContent = subTxt;
    return espera(ms).then(() => { avisoEl.hidden = true; });
  }

  function mostrarVitoria(total, custo, modo, brinde) {
    return new Promise(resolve => {
      const faixa = faixaDoPremio(total, custo, { modo, aposta: aposta() });
      vitoriaEl.hidden = false;
      vitoriaEl.querySelector('.portais-faixa').textContent = faixa || 'Fim do bônus';
      vitoriaEl.querySelector('.portais-contador').textContent = brinde ? `+${fmt(total)} coins de presente`
        : modo === 'bonus' && total < custo
        ? `Voltaram ${fmt(total)} dos ${fmt(custo)} coins da compra`
        : `+${fmt(total)} coins (${(total / custo).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}× o que você pagou)`;
      if (faixa) som.vitoria();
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
    const rotulo = custo === 0 ? 'Presente' : modo === 'girar' ? `${fmt(custo)}` : modo === 'ante' ? `Ante ${fmt(custo)}` : `Bônus ${fmt(custo)}`;
    historico.unshift({ rotulo, premio, custo });
    if (historico.length > 10) historico.pop();
    if (histEl) {
      histEl.innerHTML = historico.map(h =>
        `<span class="portais-hist-item${h.premio > h.custo ? ' ganhou' : ''}"><span>${h.rotulo}</span><b>${fmt(h.premio)}</b></span>`
      ).join('');
    }
  }

  // ---- Reprodução cadenciada estilo Fire Portals ----
  async function animarGiro(eventos, ganhoAcumuladoRef) {
    let pendNasc = null, pendMov = null, pendFus = null;
    for (const ev of eventos) {
      if (ev.tipo === 'inicio') {
        desenharGrade(ev.grade, ev.wilds, { quedaInicial: true });
        await espera(turbo ? 480 : 560);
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
          // Primeiro cada Portal soma o dele, à vista; só depois eles se juntam multiplicando
          for (const f of ev.fundidos) for (const o of f.origens) {
            const selo = celulas[o.c][o.l].querySelector('.portais-wild-mult');
            selo.textContent = `×${o.somado}`;
            selo.classList.remove('somou'); void selo.offsetWidth; selo.classList.add('somou');
          }
          som.portal();
          await espera(340);
          som.fusao();
          for (const f of ev.fundidos) soltarFeixesFusao(f);
          const maior = Math.max(...ev.fundidos.map(f => f.destino.mult));
          multEl.hidden = false;
          multEl.textContent = `Fusão ×${maior}`;
          multEl.classList.remove('pulsa'); void multEl.offsetWidth; multEl.classList.add('pulsa');
          await espera(360);
        } else {
          if (ev.wilds?.length) {
            const maior = Math.max(...ev.wilds.map(w => w.mult));
            if (maior > 1) {
              multEl.hidden = false;
              multEl.textContent = `Portal ×${maior}`;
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
            const conta = f.origens.map(o => `${o.somado}×`).join(' · ');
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
          for (const [sc, sl] of ev.scatters) celulas[sc][sl].classList.add('chave-ativa');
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

  async function jogar(modoPedido = null, brinde = false) {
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

    const trava = prenderCarteira();
    const pedido = brinde ? { acao: 'presente' } : modo === 'girar' ? { acao: 'girar', aposta: ap } : { acao: 'comprar', modo, aposta: ap };
    const r = await new Promise(resolve => {
      socket.timeout(10000).emit('portais', pedido, (err, resp) => resolve(err ? { erro: 'Servidor não respondeu.' } : resp));
    });

    lerPresente(r);
    if (!r || r.erro) {
      rodando = false;
      autoRestantes = 0;
      trava.soltar();
      if (r?.carteira) atualizarCarteira(r.carteira);
      atualizarBotoes();
      showToast(r?.erro || 'Não foi possível girar.', 'error');
      return;
    }

    trava.chegou(r.premio);
    atualizarCarteira(r.carteira); // por enquanto só a aposta saindo
    const acum = { v: 0 };
    try {
      await animarGiro(r.jogada.base.eventos, acum);
      if (r.jogada.bonus?.length) {
        // As Chaves do meio do bônus só somam na tela quando caem: contar tudo na abertura entregava a sorte
        let totalGiros = r.jogada.base.eventos.at(-1).girosGanhos;
        painel.classList.add('em-bonus');
        painel.classList.toggle('bonus-dourado', Boolean(r.jogada.dourado));
        await mostrarAviso(r.jogada.dourado ? 'Bônus dourado!' : 'Giros grátis!', r.jogada.dourado ? `São ${totalGiros} giros pagando a tabela cheia. Boa sorte!` : `São ${totalGiros} giros. Os Portais que nascerem ficam na grade até o fim.`, 1600);
        girosEl.hidden = false;
        for (let i = 0; i < r.jogada.bonus.length; i++) {
          girosEl.textContent = `Grátis ${i + 1}/${totalGiros}`;
          som.girar();
          await animarGiro(r.jogada.bonus[i].eventos, acum);
          const mais = r.jogada.bonus[i].eventos.at(-1).girosGanhos;
          if (mais && r.jogada.bonus[i + 1]) {
            totalGiros += mais;
            girosEl.textContent = `Grátis ${i + 1}/${totalGiros}`;
            await mostrarAviso(`+${mais} giros!`, `Caíram ${r.jogada.bonus[i].eventos.at(-1).scatters.length} Chaves no meio do bônus.`, 1100);
          }
          await espera(260);
        }
        girosEl.hidden = true;
      }
      animarGanhoAte(r.premio, 200);
      registrarHistorico(modo, brinde ? 0 : custo, r.premio, r.jogada.fator);
      if (r.jogada.bonus?.length || faixaDoPremio(r.premio, custo, { modo, aposta: ap })) await mostrarVitoria(r.premio, custo, modo, brinde);
    } finally {
      rodando = false;
      trava.soltar(); // só depois da contagem do prêmio grande
      painel.classList.remove('em-bonus', 'bonus-dourado');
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
  // Presente: abre o bônus na aposta dele, sem cobrar.
  presenteBtn?.addEventListener('click', () => {
    if (rodando || autoRestantes > 0 || !presente) return;
    const antes = iAposta; // volta pra aposta de antes: o próximo giro não pode sair caro sem querer
    iAposta = APOSTAS.indexOf(presenteAposta);
    jogar('bonus', true).finally(() => { iAposta = antes; atualizarBotoes(); });
  });
  comprarBtn?.addEventListener('click', () => {
    const abrir = comprasMenu.hidden;
    fecharMenus();
    comprasMenu.hidden = !abrir;
    comprarBtn.setAttribute('aria-expanded', String(abrir));
    if (abrir) comprasMenu.querySelector('[data-cancelar]')?.focus();
  });
  comprasMenu?.addEventListener('click', ev => {
    if (ev.target === comprasMenu || ev.target.closest('[data-cancelar]')) { fecharMenus(); comprarBtn?.focus(); return; }
    const b = ev.target.closest('[data-comprar]');
    if (!b || b.disabled) return;
    jogar(b.dataset.comprar);
  });
  // Marcadores do grimório: clique ou setas trocam a página
  const marcadores = [...painel.querySelectorAll('.portais-marcadores [role="tab"]')];
  function abrirPagina(aba) {
    for (const m of marcadores) {
      const ativa = m === aba;
      m.setAttribute('aria-selected', String(ativa));
      m.tabIndex = ativa ? 0 : -1;
      painel.querySelector(`#${m.getAttribute('aria-controls')}`).hidden = !ativa;
    }
  }
  for (const m of marcadores) {
    m.addEventListener('click', () => abrirPagina(m));
    m.addEventListener('keydown', ev => {
      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
      const outra = marcadores[(marcadores.indexOf(m) + 1) % marcadores.length];
      abrirPagina(outra); outra.focus();
    });
  }
  painel.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && !comprasMenu.hidden) { ev.stopPropagation(); fecharMenus(); comprarBtn?.focus(); }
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
    painel.classList.toggle('turbo', turbo);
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
        if (err || !r) return;
        if (r.carteira) atualizarCarteira(r.carteira);
        lerPresente(r);
        atualizarBotoes();
      });
    }
  }

  window.addEventListener('teletela-aba-jogo', ev => {
    atualizarStatusSalao();
    if (ev.detail?.jogo === 'portais') aoAbrir();
    else { autoRestantes = 0; fecharMenus(); pularVitoria?.(); }
  });
  new MutationObserver(() => {
    if (!palco.hidden) { atualizarStatusSalao(); atualizarBotoes(); }
  }).observe(palco, { attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('teletela-account-changed', () => { atualizarStatusSalao(); atualizarBotoes(); });

  montarInfo();
  atualizarStatusSalao();
  atualizarBotoes();
}
