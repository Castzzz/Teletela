// Colheita no palco das Atividades (salão → cartão "Colheita"). O servidor (comilanca.js)
// sorteia a jogada inteira e já acerta a carteira; aqui a gente só anima os eventos do
// motor (public/comilanca-motor.js): amigos andando e comendo, avalanche, níveis, baús do
// medidor, espantalho, bomba, briga e as compras.
import { criarSons } from './sons-mesa.js';
import { PAGA, NIVEIS, CORES, ESCALA, MOEDAS, MEDIDOR, MAX_BAUS, COMPRAS, precoCompra } from './comilanca-motor.js';

const COR_HEX = { vermelho: '#e5322d', azul: '#2f7fe8', verde: '#22b45a', roxo: '#9a48e0' };
// Nome de cada cor: as fotos e os nomes dos amigos entram depois (fora do git, como no cassino).
const TURMA = { vermelho: 'Amigo 1', azul: 'Amigo 2', verde: 'Amigo 3', roxo: 'Amigo 4' };
const APOSTAS = [5, 10, 25, 50, 100];
// Faixas de comemoração em múltiplos do que a jogada custou. Nas compras a régua é outra:
// 1× é só devolver o preço, então a festa começa no dobro.
const FAIXAS = [[10, 'Boa colheita'], [25, 'Colheitão'], [60, 'Safra recorde']];
const FAIXAS_COMPRA = [[2, 'Boa colheita'], [5, 'Colheitão'], [20, 'Safra recorde']];
// Ritmo (ms) de cada passo; o turbo multiplica por TURBO.
const RITMO = { entrada: 560, comer: 300, avalanche: 780, destaque: 950, entreGiros: 800 };
const TURBO = .38;
const fmt = v => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const inteiro = v => Math.round(v).toLocaleString('pt-BR');

// A cor identifica o coletor. A lapidação indica o nível nas quatro paletas.
const JOIAS = {
  vermelho: ['#ff8576', '#e0362e', '#9c1d18'],
  azul: ['#7cb8ff', '#2f74e0', '#1b438f'],
  verde: ['#6fdc8c', '#22a854', '#12683a'],
  roxo: ['#c48af5', '#8c42d6', '#55208f'],
};
const CORTES = [
  [[32, 8], [54, 32], [32, 56], [10, 32]],
  [[18, 10], [46, 10], [57, 27], [32, 57], [7, 27]],
  [[32, 4], [54, 18], [54, 46], [32, 60], [10, 46], [10, 18]],
  [[18, 7], [46, 7], [57, 18], [57, 46], [46, 57], [18, 57], [7, 46], [7, 18]],
  [[32, 3], [47, 17], [58, 35], [51, 50], [32, 60], [13, 50], [6, 35], [17, 17]],
  [[4, 15], [20, 23], [32, 5], [44, 23], [60, 15], [54, 43], [32, 58], [10, 43]],
  [[32, 2], [40, 18], [55, 9], [50, 27], [62, 32], [47, 41], [48, 55], [32, 49], [16, 55], [17, 41], [2, 32], [14, 27], [9, 9], [24, 18]],
];
function misturar(a, b, t) {
  const c = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [c(a), c(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const pts = l => l.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ');
function simboloJoia(cor, nivel) {
  const [claro, meio, escuro] = JOIAS[cor];
  const corte = CORTES[nivel];
  const mesa = corte.map(([x, y]) => [32 + (x - 32) * .55, 28 + (y - 32) * .52]);
  const facetas = corte.map((a, i) => {
    const b = corte[(i + 1) % corte.length];
    // Normal da aresta contra a luz de cima à esquerda, em três tons.
    const nx = (a[0] + b[0]) / 2 - 32, ny = (a[1] + b[1]) / 2 - 32, m = Math.hypot(nx, ny);
    const d = (nx * -.6 + ny * -.8) / m;
    const fill = d > .3 ? claro : d < -.3 ? escuro : meio;
    return `<polygon points="${pts([a, b, mesa[(i + 1) % corte.length], mesa[i]])}" fill="${fill}"/>`;
  }).join('');
  return `<symbol id="cml-${cor}${nivel || ''}" viewBox="0 0 64 64">${facetas}`
    + `<polygon points="${pts(mesa)}" fill="${misturar(meio, claro, .3)}"/>`
    + `<polygon points="${pts(corte)}" fill="none" stroke="${escuro}" stroke-width="2.5" stroke-linejoin="round"/></symbol>`;
}
// Quadrantes do curinga nas cores da turma.
const quarto = (k, r) => {
  const a0 = (k * 90 - 90) * Math.PI / 180, a1 = a0 + Math.PI / 2;
  return `M32 32L${(32 + r * Math.cos(a0)).toFixed(2)} ${(32 + r * Math.sin(a0)).toFixed(2)}A${r} ${r} 0 0 1 ${(32 + r * Math.cos(a1)).toFixed(2)} ${(32 + r * Math.sin(a1)).toFixed(2)}Z`;
};
// Folha em coração com a ponta no centro; o trevo gira ela quatro vezes.
const folha = giro => `<path transform="rotate(${giro} 32 32)" d="M32 31C25 26 22 18 26 15c3-2 6 0 6 3 0-3 3-5 6-3 4 3 1 11-6 16z" fill="#3cbf62" stroke="#0b4020" stroke-width="1.5" stroke-linejoin="round"/>`;
const ESPECIAIS = {
  // Curinga: as quatro cores da turma num círculo, com uma estrela branca no meio.
  curinga: '<symbol id="cml-curinga" viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="#f0bf4f" stroke="#8a5a16" stroke-width="2.5"/>'
    + Object.values(JOIAS).map(([, meio], k) => `<path d="${quarto(k, 21)}" fill="${meio}"/>`).join('')
    + '<path d="M32 15l4 13 13 4-13 4-4 13-4-13-13-4 13-4z" fill="#fff" stroke="#2a1236" stroke-width="1.5" stroke-linejoin="round"/></symbol>',
  prisma: '<symbol id="cml-prisma" viewBox="0 0 64 64"><path d="m32 3 27 23-8 24-19 12-19-12-8-24z" fill="#241936" stroke="#f8dfa0" stroke-width="3"/>'
    + ['#ff7163','#82c6ff','#67db95','#c887ff'].map((c, i) => `<path transform="rotate(${i * 90} 32 32)" d="m32 9 10 12-10 9-10-9z" fill="${c}"/>`).join('')
    + '<path d="m32 20 9 12-9 12-9-12z" fill="#fff4ce"/></symbol>',
  // Medalha: duas divisas pra cima, centradas no círculo (sobe o nível).
  nivel: '<symbol id="cml-nivel" viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="#f0bf4f" stroke="#8a5a16" stroke-width="2.5"/><circle cx="32" cy="32" r="20" fill="#d99a2b"/>'
    + '<path d="M21 31 32 20 43 31M21 43 32 32 43 43" fill="none" stroke="#6b4210" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<path d="M21 31 32 20 43 31M21 43 32 32 43 43" fill="none" stroke="#fff6d8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></symbol>',
  // Bomba: esfera de ferro com o pavio aceso (a faísca pisca pelo CSS).
  bomba: '<symbol id="cml-bomba" viewBox="0 0 64 64"><circle cx="30" cy="36" r="21" fill="#2e313a" stroke="#0b0c10" stroke-width="2.5"/><circle cx="23" cy="29" r="5" fill="#4b4f5b"/>'
    + '<rect x="36" y="12" width="12" height="9" rx="2" fill="#7d8596" stroke="#0b0c10" stroke-width="2" transform="rotate(40 42 16)"/><path d="M46 12c3-6 8-7 11-4" fill="none" stroke="#c99a5c" stroke-width="3" stroke-linecap="round"/>'
    + '<g class="cml-faisca"><path d="M57 2l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffc83d"/></g></symbol>',
  // Trevo: quatro folhas numa moeda.
  trevo: '<symbol id="cml-trevo" viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="#f0bf4f" stroke="#8a5a16" stroke-width="2.5"/><circle cx="32" cy="32" r="21" fill="#173f27"/>'
    + [0, 90, 180, 270].map(folha).join('') + '<circle cx="32" cy="32" r="2.5" fill="#0b4020"/></symbol>',
  // Troca (só na legenda e na etiqueta): duas setas trocando de lugar.
  troca: '<symbol id="cml-troca" viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="#f0bf4f" stroke="#8a5a16" stroke-width="2.5"/>'
    + '<path d="M18 26h26m-7-7 7 7-7 7M46 38H20m7-7-7 7 7 7" fill="none" stroke="#3a1f00" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></symbol>',
  // Cogumelo: chapéu vermelho de bolinhas (transforma o grupo de pedras na cor de quem pegou).
  cogumelo: '<symbol id="cml-cogumelo" viewBox="0 0 64 64"><path d="M25 36h14l3 20H22z" fill="#f6ead2" stroke="#5a3a1c" stroke-width="2.5" stroke-linejoin="round"/>'
    + '<path d="M6 36C6 18 18 8 32 8s26 10 26 28z" fill="#e0362e" stroke="#6b1410" stroke-width="2.5" stroke-linejoin="round"/>'
    + '<circle cx="20" cy="24" r="4.5" fill="#fff4e0"/><circle cx="34" cy="17" r="3.5" fill="#fff4e0"/><circle cx="45" cy="27" r="5" fill="#fff4e0"/><circle cx="30" cy="30" r="2.5" fill="#fff4e0"/></symbol>',
  // Pipoca: balde listrado (enche os vazios de pipoca, que a turma atravessa).
  pipoca: '<symbol id="cml-pipoca" viewBox="0 0 64 64"><g fill="#fff6dc" stroke="#c9a24a" stroke-width="1.5"><circle cx="20" cy="20" r="8"/><circle cx="32" cy="14" r="9"/><circle cx="44" cy="20" r="8"/><circle cx="26" cy="24" r="7"/><circle cx="38" cy="25" r="7"/></g>'
    + '<path d="M12 26h40l-6 32H18z" fill="#fff" stroke="#7a1d14" stroke-width="2.5" stroke-linejoin="round"/><path d="M21 26l2 32M32 26v32M43 26l-2 32" stroke="#e0362e" stroke-width="5"/></symbol>',
  // Pipoca solta no vazio: a ponte que um amigo pode atravessar uma vez.
  ponte: '<symbol id="cml-ponte" viewBox="0 0 64 64"><g fill="#fff6dc" stroke="#c9a24a" stroke-width="1.5"><circle cx="22" cy="30" r="7"/><circle cx="34" cy="26" r="8"/><circle cx="42" cy="36" r="7"/><circle cx="28" cy="40" r="6"/></g></symbol>',
  // Espantalho: chapéu de palha e braços abertos (espanta a turma pra lugares novos).
  espantalho: '<symbol id="cml-espantalho" viewBox="0 0 64 64"><path d="M32 30v30" stroke="#7a4f22" stroke-width="5" stroke-linecap="round"/><path d="M8 34h48" stroke="#7a4f22" stroke-width="5" stroke-linecap="round"/>'
    + '<path d="M20 32h24l-3 16H23z" fill="#4f7fbf" stroke="#1d3558" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="22" r="9" fill="#f0d39a" stroke="#6b4a1c" stroke-width="2"/>'
    + '<path d="M14 16h36l-6-4H20z" fill="#e3b54d" stroke="#6b4a1c" stroke-width="2" stroke-linejoin="round"/><path d="M24 12c0-8 16-8 16 0" fill="#e3b54d" stroke="#6b4a1c" stroke-width="2"/>'
    + '<path d="M28 21h1M35 21h1M29 26q3 2 6 0" stroke="#3a2410" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M6 31l3 4M58 31l-3 4" stroke="#e3b54d" stroke-width="3" stroke-linecap="round"/></symbol>',
  // Baú do medidor (só no placar e na legenda).
  bau: '<symbol id="cml-bau" viewBox="0 0 64 64"><path d="M8 28h48v26H8z" fill="#9a5a22" stroke="#3a1f0a" stroke-width="2.5"/><path d="M8 28c0-12 8-18 24-18s24 6 24 18z" fill="#b8702c" stroke="#3a1f0a" stroke-width="2.5"/>'
    + '<path d="M8 28h48M20 10v44M44 10v44" stroke="#f0bf4f" stroke-width="3"/><rect x="27" y="30" width="10" height="10" rx="2" fill="#f0bf4f" stroke="#3a1f0a" stroke-width="2"/></symbol>',
  // Briga (só na legenda): nuvem de poeira com estrelinhas.
  briga: '<symbol id="cml-briga" viewBox="0 0 64 64"><path d="M14 44c-8 0-9-12-1-13 0-9 11-12 15-6 3-8 16-8 17 1 9-2 13 9 6 13 4 6-3 12-9 9-4 6-15 6-18 0-4 3-11 1-10-4z" fill="#e8dcc4" stroke="#6b5a3c" stroke-width="2.5" stroke-linejoin="round"/>'
    + '<path d="M24 30l2 4 4 1-4 1-2 4-2-4-4-1 4-1zM42 34l1.5 3 3 1-3 1-1.5 3-1.5-3-3-1 3-1z" fill="#f0bf4f"/></symbol>',
};
function simboloMoeda([multiplicador]) {
  if (multiplicador === 'max') {
    // Moeda do teto: paga o que falta pros 10.000× (a mais rara).
    return `<symbol id="cml-moeda-max" viewBox="0 0 64 64"><circle cx="32" cy="33" r="27" fill="#5c1a6b" stroke="#2a0b30" stroke-width="2"/>
    <circle cx="32" cy="30" r="25" fill="#e0362e" stroke="#ffe6a1" stroke-width="3"/><circle cx="32" cy="30" r="21" fill="none" stroke="#f4c765" stroke-width="2"/>
    <text x="32" y="31" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-size="15" font-weight="900" fill="#fff6d8">MAX</text></symbol>`;
  }
  const tamanho = multiplicador >= 100 ? 17 : multiplicador >= 10 ? 21 : 26;
  return `<symbol id="cml-moeda-${multiplicador}" viewBox="0 0 64 64"><circle cx="32" cy="33" r="27" fill="#965514" stroke="#4b2a12" stroke-width="2"/>
    <circle cx="32" cy="30" r="25" fill="#f4c765" stroke="#ffe6a1" stroke-width="3"/><circle cx="32" cy="30" r="21" fill="none" stroke="#a56826" stroke-width="2"/>
    <text x="32" y="31" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-size="${tamanho}" font-weight="900" fill="#45280d">${multiplicador}×</text></symbol>`;
}
function instalarDesenhos() {
  if (document.querySelector('#cml-desenhos')) return;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.id = 'cml-desenhos';
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  svg.innerHTML = '<defs>' + CORES.flatMap(cor => CORTES.map((_, nivel) => simboloJoia(cor, nivel))).join('') + Object.values(ESPECIAIS).join('') + MOEDAS.map(simboloMoeda).join('') + '</defs>';
  document.body.prepend(svg);
}
const usar = (id, classe = '') => `<svg class="cml-svg ${classe}" viewBox="0 0 64 64" aria-hidden="true"><use href="#cml-${id}"/></svg>`;
function desenho(s) {
  if (s.t === 'moeda') return usar('moeda-' + s.multiplicador);
  return usar(s.t === 'gema' ? s.cor : s.t);
}
// Sem foto: um bonequinho na cor do amigo.
const rosto = cor => `<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" fill="#1a0b22"/><circle cx="20" cy="16" r="8" fill="${COR_HEX[cor]}"/><path d="M5 40c2-10 8-14 15-14s13 4 15 14Z" fill="${COR_HEX[cor]}"/><circle cx="17" cy="15" r="1.4" fill="#1a0b22"/><circle cx="23" cy="15" r="1.4" fill="#1a0b22"/><path d="M17 19q3 2 6 0" stroke="#1a0b22" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>`;

export function configurarComilanca({ socket, appState, showToast }) {
  instalarDesenhos();
  const palco = document.querySelector('#mesa-21');
  const titulo = document.querySelector('#titulo-21');
  const jogo = document.querySelector('#jogo-comilanca');
  const $ = s => jogo.querySelector(s);
  const grade = $('.comilanca-grade'), aviso = $('.comilanca-aviso'), caixa = $('.comilanca-caixa');
  const status = document.querySelector('.salao-cartao[data-jogo="comilanca"] .salao-status');
  document.querySelector('.salao-arte-comilanca').innerHTML = usar('vermelho', 'arte-joia') + usar('curinga', 'arte-joia')
    + `<span class="arte-amigo" style="--cor:${COR_HEX.roxo}">${rosto('roxo')}</span>` + usar('verde', 'arte-joia') + usar('azul', 'arte-joia');

  let aba = palco.dataset.jogo;
  let carteira = null, iAposta = 1, turbo = false, rodando = false, auto = 0, pular = null;
  let fator = 1; // nas compras as pedras valem mais (escala de cada compra no motor)
  let armado = null; // { modo, timer }: primeiro toque numa compra (confirmação)
  let niveis = Object.fromEntries(CORES.map(c => [c, 0]));
  const historico = [];
  const ativo = () => !palco.hidden && aba === 'comilanca';
  const tocar = criarSons(appState, ativo);
  const aposta = () => APOSTAS[iAposta];
  const comConta = () => Boolean(appState.myUser?.accountId);
  const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Animação pela API (e não keyframe CSS): o app pausa as animações CSS com a janela em
  // segundo plano, e uma entrada pausada no começo deixaria a peça invisível.
  const animar = (el, quadros, opcoes) => (reduzido() || !el.animate ? null : el.animate(quadros, opcoes));
  status.textContent = 'Solo · aposta de 5 a 100';

  // ---------- Carteira (a mesma de todas as atividades) ----------
  function novaCarteira(c) {
    carteira = c;
    window.dispatchEvent(new CustomEvent('teletela-carteira', { detail: { carteira: c, de: 'comilanca' } }));
  }
  window.addEventListener('teletela-carteira', ev => {
    if (ev.detail.de === 'comilanca') return;
    carteira = ev.detail.carteira;
    if (ativo() && !rodando) desenharControles();
  });
  window.addEventListener('teletela-aba-jogo', ev => {
    aba = ev.detail.jogo;
    if (!ativo()) { auto = 0; fecharAuto(); return; }
    titulo.textContent = 'Colheita';
    if (comConta()) socket.timeout(6000).emit('comilanca', { acao: 'ver' }, (erro, r) => { if (!erro && r?.carteira) novaCarteira(r.carteira); desenharControles(); });
    desenharControles();
    if (!amigosEl.length && !rodando) montarMesaInicial();
  });

  // ---------- Turma e legenda ----------
  function desenharTurma() {
    $('.comilanca-turma').innerHTML = CORES.map(cor => {
      const n = niveis[cor];
      return `<li data-cor="${cor}" style="--cor:${COR_HEX[cor]}"><span class="foto">${rosto(cor)}</span>`
        + `<span class="dados"><b>${TURMA[cor]}</b><span class="pips" role="img" aria-label="Nível ${n + 1} de ${NIVEIS}">${PAGA[cor].map((_, i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`
        + `<small>${fmt(PAGA[cor][n] * ESCALA * aposta() * fator)} por pedra</small></span></li>`;
    }).join('');
  }
  $('.comilanca-legenda').innerHTML = [
    [usar('vermelho') + usar('azul'), '<b>Pedras</b>: cada amigo segue as pedras da sua cor até o caminho acabar. O vermelho paga mais, depois roxo, verde e azul; quem paga mais anda primeiro.'],
    [usar('bau'), `<b>Medidor</b>: cada pedra recolhida enche a barra. A cada ${MEDIDOR}, ganha um baú (até ${MAX_BAUS}). Quando a turma trava, cada baú vira 3 pedras em especiais.`],
    [usar('moeda-5') + usar('moeda-max'), '<b>Moeda</b> paga o valor gravado vezes a aposta. A MAX paga o que falta pro teto de 10.000×.'],
    [usar('curinga'), '<b>Curinga</b>: qualquer um come, vale como pedra da cor dele.'],
    [usar('nivel'), '<b>Medalha</b>: quem comer sobe 1, 2 ou 3 níveis, e as pedras da cor dele passam a valer mais (até o nível 7).'],
    [usar('prisma'), '<b>Prisma da turma</b> sobe as quatro cores em 1, 2 ou 3 níveis.'],
    [usar('cogumelo'), '<b>Cogumelo</b>: o grupo de pedras encostado em quem comeu vira da cor dele (umas viram especial).'],
    [usar('pipoca'), '<b>Pipoca</b> enche os buracos de pipoca: cada amigo pode atravessar um buraco pra alcançar mais pedras.'],
    [usar('espantalho'), '<b>Espantalho</b>: quando a turma trava, ele espanta todo mundo pra lugares novos.'],
    [usar('bomba'), '<b>Bomba</b>: quando a turma trava, explode as pedras em volta e a grade cresce uma casa, até 8×8.'],
    [usar('briga'), '<b>Briga</b>: três ou mais amigos grudados brigam. A poeira recolhe trevos, moedas, espantalhos e bombas e tira as pedras do caminho.'],
    [usar('troca'), '<b>Troca</b>: se ninguém mais tem o que comer, dois amigos encostados trocam de lugar quando isso deixa um deles continuar.'],
    [usar('trevo'), '<b>Trevo</b>: 3 no mesmo giro dão 5 giros grátis, que guardam a grade, os níveis e o medidor. No bônus, mais 3 trevos dão mais 5 giros.'],
  ].map(([s, t]) => `<li><span class="icones">${s}</span><span>${t}</span></li>`).join('');

  function desenharControles() {
    const saldo = carteira?.saldo;
    const semCoins = comConta() && saldo != null && saldo < aposta();
    $('.comilanca-aposta b').textContent = aposta();
    $('[data-aposta="-1"]').disabled = rodando || auto > 0 || iAposta === 0;
    $('[data-aposta="1"]').disabled = rodando || auto > 0 || iAposta === APOSTAS.length - 1;
    const girar = $('.comilanca-girar');
    girar.classList.toggle('parar', auto > 0);
    girar.disabled = auto > 0 ? false : rodando || !comConta() || semCoins;
    girar.textContent = auto > 0 ? `Parar · ${auto}` : semCoins && !rodando ? 'Sem coins' : 'Girar';
    $('.comilanca-comprar').disabled = auto > 0 || rodando || !comConta();
    if (auto > 0 || rodando) fecharCompras();
    // Cada compra mostra o preço na aposta atual; o primeiro toque arma, o segundo compra.
    $('.comilanca-compras-menu').innerHTML = Object.entries(COMPRAS).map(([modo, c]) => {
      const preco = precoCompra(modo, aposta()), arm = armado?.modo === modo;
      return `<button type="button" data-modo="${modo}" class="${arm ? 'armado' : ''}" ${saldo >= preco ? '' : 'disabled'}>`
        + `<b>${arm ? 'Confirmar' : c.nome}</b><small>${c.texto}</small><span>${inteiro(preco)} coins</span></button>`;
    }).join('');
    $('.comilanca-auto-botao').disabled = auto > 0 || rodando || !comConta() || semCoins;
    $('.comilanca-aviso-conta').textContent = comConta() ? '' : 'Entre na sua conta pra jogar valendo coins.';
  }

  // ---------- A grade ----------
  const pecas = new Map(); // "x,y" -> elemento
  let amigosEl = [], lado = 6;
  const tempo = ms => (turbo ? ms * TURBO : ms);
  const espera = ms => new Promise(r => setTimeout(r, tempo(ms)));
  const posicionar = (el, x, y) => { el.style.setProperty('--x', x); el.style.setProperty('--y', y); };
  // A gravação acompanha a pedra, inclusive na queda e nos giros grátis.
  function gravarNivel(el, nivel) {
    el.querySelector('use').setAttribute('href', '#cml-' + el.dataset.cor + (nivel || ''));
    el.title = `Nível ${nivel + 1}`;
    if (!nivel) return;
    let marca = el.querySelector('.cml-gravacao');
    if (!marca) {
      marca = document.createElement('b');
      marca.className = 'cml-gravacao';
      el.append(marca);
    }
    marca.textContent = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][nivel];
  }

  function limparTrilha() {
    grade.querySelectorAll('.cml-pegadas').forEach(el => el.remove());
    $('.comilanca-turma .na-vez')?.classList.remove('na-vez');
  }

  function marcarPasso(ev, cor) {
    const [x, y] = ev.de;
    const marca = document.createElement('div');
    marca.className = 'cml-pegadas';
    marca.setAttribute('aria-hidden', 'true');
    marca.style.setProperty('--cor', COR_HEX[cor]);
    const angulo = Math.atan2(ev.para[1] - y, ev.para[0] - x);
    marca.style.setProperty('--rumo', angulo + 'rad');
    posicionar(marca, x, y);
    grade.prepend(marca);
    $(`.comilanca-turma [data-cor="${cor}"]`).classList.add('na-vez');
  }
  function criarPeca(s, x, y, deCima) {
    const el = document.createElement('div');
    el.className = 'comilanca-peca ' + s.t;
    el.innerHTML = desenho(s);
    if (s.t === 'moeda') el.title = s.multiplicador === 'max' ? 'Moeda MAX: paga o que falta pro teto' : `Moeda de ${s.multiplicador}× a aposta`;
    if (s.passos) {
      // Medalha e prisma mostram quantos níveis sobem.
      const marca = document.createElement('b');
      marca.className = 'cml-passos'; marca.textContent = '+' + s.passos;
      el.append(marca);
      el.title = `Sobe ${s.passos} ${s.passos > 1 ? 'níveis' : 'nível'}`;
    }
    if (s.t === 'gema') {
      el.dataset.cor = s.cor;
      gravarNivel(el, niveis[s.cor]);
    }
    posicionar(el, x, deCima ?? y);
    grade.append(el);
    if (deCima != null) requestAnimationFrame(() => requestAnimationFrame(() => posicionar(el, x, y)));
    return el;
  }
  // Grade inteira. Na avalanche ("novas"), as peças que sobraram descem na ordem da
  // coluna e as novas caem de cima, como no motor.
  function desenharGrade(g, novas = null) {
    const novasSet = new Set((novas || []).map(([x, y]) => x + ',' + y));
    if (!novas) { for (const el of pecas.values()) el.remove(); pecas.clear(); }
    const nova = new Map();
    for (let x = 0; x < lado; x++) {
      const velhas = [...pecas].filter(([k]) => Number(k.split(',')[0]) === x)
        .map(([k, el]) => [Number(k.split(',')[1]), el]).sort((a, b) => a[0] - b[0]);
      let k = 0, topo = -[...novasSet].filter(c => Number(c.split(',')[0]) === x).length;
      for (let y = 0; y < lado; y++) {
        const s = g[y][x];
        if (!s) continue;
        let el;
        if (novas && !novasSet.has(x + ',' + y) && k < velhas.length) { el = velhas[k++][1]; posicionar(el, x, y); }
        else el = criarPeca(s, x, y, novas ? topo++ : -1 - (lado - y) - x * .3);
        nova.set(x + ',' + y, el);
      }
      for (; k < velhas.length; k++) velhas[k][1].remove();
    }
    pecas.clear();
    for (const [k, el] of nova) pecas.set(k, el);
  }
  const mudarLado = n => { lado = n; grade.style.setProperty('--n', n); };
  const centro = (x, y) => [((x + .5) / lado * 100) + '%', ((y + .5) / lado * 100) + '%'];
  function voar(texto, x, y) {
    const v = document.createElement('div');
    v.className = 'comilanca-voa'; v.textContent = texto;
    [v.style.left, v.style.top] = centro(x, y);
    grade.append(v);
    const a = animar(v, [{ transform: 'translate(-50%, -50%) scale(.8)', opacity: 0 }, { transform: 'translate(-50%, -80%) scale(1.05)', opacity: 1, offset: .2 }, { transform: 'translate(-50%, -210%) scale(1)', opacity: 0 }], { duration: tempo(900), easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' });
    setTimeout(() => v.remove(), a ? tempo(950) : 700);
  }
  // Faíscas da cor da pedra comida, pra cada mordida ter peso.
  function faiscas(x, y, cor, n = 6) {
    if (reduzido()) return;
    const [l, t] = centro(x, y);
    for (let i = 0; i < n; i++) {
      const f = document.createElement('i');
      f.className = 'comilanca-faisca'; f.style.left = l; f.style.top = t; f.style.background = cor;
      grade.append(f);
      const a = (i / n) * Math.PI * 2 + Math.random() * .6, d = 180 + Math.random() * 220;
      f.animate([{ transform: 'translate(-50%, -50%) rotate(45deg) scale(1)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * d}%), calc(-50% + ${Math.sin(a) * d}%)) rotate(45deg) scale(0)`, opacity: .2 }],
      { duration: tempo(520), easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }).onfinish = () => f.remove();
    }
  }
  function mostrarAviso(forte, texto, ms) {
    aviso.querySelector('strong').textContent = forte;
    aviso.querySelector('span').textContent = texto;
    aviso.hidden = false;
    animar(aviso.firstElementChild, [{ transform: 'scale(.85)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    return espera(ms).then(() => { aviso.hidden = true; });
  }
  // Etiqueta curta em cima da grade (nível, curinga, grade maior).
  function etiqueta(texto, cor = '#f0bf4f') {
    const e = document.createElement('div');
    e.className = 'comilanca-etiqueta'; e.textContent = texto; e.style.setProperty('--cor', cor);
    caixa.append(e);
    const dura = tempo(RITMO.destaque * 1.5);
    animar(e, [{ transform: 'translate(-50%, 30%) scale(.9)', opacity: 0 }, { transform: 'translate(-50%, 0) scale(1)', opacity: 1, offset: .15 }, { transform: 'translate(-50%, 0) scale(1)', opacity: 1, offset: .8 }, { transform: 'translate(-50%, -40%) scale(.98)', opacity: 0 }], { duration: dura, easing: 'ease-out', fill: 'forwards' });
    setTimeout(() => e.remove(), dura);
  }
  // Especial comido: escurece a grade, a peça cresce com um anel de luz e o jogo respira.
  async function destacar(peca, x, y, cor) {
    grade.classList.add('foco');
    if (peca) {
      peca.classList.add('em-foco');
      animar(peca, [{ scale: 1 }, { scale: 1.6, offset: .4 }, { scale: 1.45, opacity: 1, offset: .75 }, { scale: 1.9, opacity: 0 }], { duration: tempo(RITMO.destaque), easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' });
    }
    const anel = document.createElement('i');
    anel.className = 'comilanca-anel'; anel.style.setProperty('--cor', cor);
    [anel.style.left, anel.style.top] = centro(x, y);
    grade.append(anel);
    const a = animar(anel, [{ transform: 'translate(-50%, -50%) scale(.4)', opacity: 1 }, { transform: 'translate(-50%, -50%) scale(2.6)', opacity: 0 }], { duration: tempo(RITMO.destaque * .8), easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    if (a) a.onfinish = () => anel.remove(); else anel.remove();
    faiscas(x, y, cor, 10);
    await espera(RITMO.destaque);
    grade.classList.remove('foco');
    peca?.remove();
  }

  // Troca o símbolo de uma casa (baú, cogumelo, pipoca) com um pulinho.
  function trocarPeca(x, y, simbolo) {
    const k = x + ',' + y;
    pecas.get(k)?.remove();
    const el = criarPeca(simbolo, x, y);
    pecas.set(k, el);
    animar(el, [{ scale: .3, opacity: 0 }, { scale: 1.2, opacity: 1, offset: .6 }, { scale: 1 }], { duration: tempo(380), easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
  }
  function tirarPeca(x, y) {
    const k = x + ',' + y, p = pecas.get(k);
    if (!p) return;
    pecas.delete(k);
    const a = animar(p, [{ scale: 1, opacity: 1 }, { scale: .4, opacity: 0 }], { duration: tempo(260), easing: 'ease-in', fill: 'forwards' });
    setTimeout(() => p.remove(), a ? tempo(270) : 0);
  }
  // A turma sai da grade e cai nas casas novas (onde cai, a pedra some).
  async function realocar(posicoes) {
    for (const el of amigosEl) animar(el, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: .5 }], { duration: tempo(220), fill: 'forwards' });
    await espera(240);
    posicoes.forEach(([x, y], i) => {
      tirarPeca(x, y);
      const el = amigosEl[i];
      el.classList.add('sem-transicao'); posicionar(el, x, y); void el.offsetWidth; el.classList.remove('sem-transicao');
      animar(el, [{ opacity: 0, transform: `translate(calc(${x} * 100%), calc(${y} * 100% - 60%))` }, { opacity: 1, transform: `translate(calc(${x} * 100%), calc(${y} * 100%))` }], { duration: tempo(360), delay: tempo(i * 60), easing: 'cubic-bezier(0.34, 1.3, 0.64, 1)', fill: 'backwards' });
    });
    await espera(420);
    for (const el of amigosEl) el.getAnimations().forEach(a => a.cancel());
  }
  // Barra do medidor e os baús esperando (null mantém o valor da barra).
  let medidorAtual = 0;
  function mostrarMedidor(valor, baus) {
    if (valor != null) medidorAtual = valor;
    const m = $('.comilanca-medidor');
    m.querySelector('i').style.width = (medidorAtual / MEDIDOR * 100) + '%';
    m.querySelector('.comilanca-baus').innerHTML = Array.from({ length: MAX_BAUS }, (_, i) => usar('bau', i < baus ? 'cheio' : '')).join('');
    m.setAttribute('aria-label', `Medidor ${medidorAtual} de ${MEDIDOR}, ${baus} ${baus === 1 ? 'baú' : 'baús'}`);
  }

  // ---------- Animar uma rodada do motor ----------
  async function tocarRodada(r, acumulado) {
    let trevos = 0, corrente = 0, total = 0, ultimoAmigo = null;
    limparTrilha();
    for (const ev of r.eventos) {
      if (ev.t === 'inicio') {
        mudarLado(ev.lado); niveis = { ...ev.niveis }; desenharTurma(); mostrarMedidor(ev.medidor, ev.baus);
        for (const el of amigosEl) el.remove();
        desenharGrade(ev.grade);
        await espera(RITMO.entrada);
        amigosEl = ev.amigos.map((a, i) => {
          const el = criarAmigo(a);
          animar(el.firstElementChild, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 320, delay: tempo(i * 70), easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'backwards' });
          return el;
        });
        tocar.tom([[523, 0], [659, .07], [784, .14]], { dura: .14, volume: .05 });
        if (ev.super && !acumulado) etiqueta('Super bônus: toda medalha sobe as 4 cores');
        await espera(RITMO.entrada * .8);
      } else if (ev.t === 'voltar') {
        posicionar(amigosEl[ev.amigo], ...ev.para);
        await espera(RITMO.comer);
      } else if (ev.t === 'comer') {
        const el = amigosEl[ev.amigo], cor = COR_HEX[r.eventos[0].amigos[ev.amigo].cor];
        if (ev.amigo !== ultimoAmigo) limparTrilha();
        ultimoAmigo = ev.amigo;
        marcarPasso(ev, r.eventos[0].amigos[ev.amigo].cor);
        posicionar(el, ...ev.para);
        el.classList.remove('comendo'); void el.offsetWidth; el.classList.add('comendo');
        const chave = ev.para.join(','), p = pecas.get(chave);
        pecas.delete(chave);
        corrente++;
        mostrarMedidor(ev.medidor, ev.baus);
        if (ev.valor) {
          total = ev.total;
          voar('+' + fmt(ev.valor), ...ev.para);
          $('.comilanca-ganho').textContent = fmt(acumulado + ev.total);
          tocar.tom([[392 * 2 ** (Math.min(corrente, 24) / 12), 0]], { onda: 'sine', dura: .12, volume: .08 });
        }
        if (ev.simbolo.t !== 'gema') {
          tocar.tom([[523, 0], [784, .08], [1047, .16]], { onda: 'triangle', dura: .3, volume: .08 });
          if (ev.simbolo.t === 'moeda') etiqueta(ev.simbolo.multiplicador === 'max' ? 'Moeda MAX!' : `Moeda ${ev.simbolo.multiplicador}×`, '#f4c765');
          if (ev.simbolo.t === 'espantalho') etiqueta('Espantalho: quando travar, espanta a turma', cor);
          if (ev.simbolo.t === 'bomba') etiqueta('Bomba: explode quando travar', cor);
          if (ev.simbolo.t === 'cogumelo') etiqueta('Cogumelo!', cor);
          if (ev.simbolo.t === 'pipoca') etiqueta('Pipoca!', cor);
          if (ev.simbolo.t === 'trevo') etiqueta(`Trevos · ${++trevos}/3`, cor);
          if (ev.simbolo.t === 'curinga') etiqueta('Curinga!', cor);
          await destacar(p, ...ev.para, cor);
          continue;
        }
        if (p) {
          const a = animar(p, [{ scale: 1, opacity: 1 }, { scale: 1.35, opacity: 0 }], { duration: tempo(240), easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' });
          setTimeout(() => p.remove(), a ? tempo(250) : 0);
        }
        faiscas(...ev.para, cor);
        await espera(RITMO.comer);
      } else if (ev.t === 'nivel' || ev.t === 'prisma') {
        const mudancas = ev.niveis ?? { [ev.cor]: ev.nivel };
        const subiram = Object.keys(mudancas).filter(cor => mudancas[cor] > niveis[cor]);
        Object.assign(niveis, mudancas);
        desenharTurma();
        for (const pedra of pecas.values()) {
          if (subiram.includes(pedra.dataset.cor)) gravarNivel(pedra, niveis[pedra.dataset.cor]);
        }
        for (const cor of subiram) {
          const li = $(`.comilanca-turma li[data-cor="${cor}"]`);
          li.classList.add('subiu');
          setTimeout(() => li.classList.remove('subiu'), tempo(1200));
        }
        if (ev.t === 'prisma') etiqueta(subiram.length ? `Turma toda +${ev.passos}!` : 'Turma no nível máximo!');
        else etiqueta(`${TURMA[ev.cor]} +${ev.passos} · nível ${ev.nivel + 1}`, COR_HEX[ev.cor]);
        tocar.tom([[660, 0], [880, .08], [1175, .16], [1568, .26]], { onda: 'sine', dura: .22, volume: .07 });
        await espera(RITMO.destaque * .6);
      } else if (ev.t === 'bau') {
        mostrarMedidor(0, ev.baus);
        etiqueta(`Baú ${ev.baus}/${MAX_BAUS}!`, '#f0bf4f');
        tocar('fichas', 0, .35);
      } else if (ev.t === 'abrir' || ev.t === 'transformar') {
        // Baú aberto ou cogumelo: as casas trocam de símbolo com um brilho.
        limparTrilha();
        if (ev.t === 'abrir') { mostrarMedidor(null, 0); etiqueta(ev.baus > 1 ? `${ev.baus} baús abertos!` : 'Baú aberto!', '#f0bf4f'); }
        tocar.tom([[784, 0], [988, .06], [1319, .12]], { onda: 'triangle', dura: .2, volume: .07 });
        for (const [x, y, simbolo] of ev.casas) { trocarPeca(x, y, simbolo); faiscas(x, y, simbolo.cor ? COR_HEX[simbolo.cor] : '#f0bf4f', 5); }
        await espera(RITMO.destaque * .8);
      } else if (ev.t === 'pipoca') {
        for (const [x, y] of ev.casas) trocarPeca(x, y, { t: 'ponte' });
        tocar.tom([[880, 0], [990, .04], [880, .08], [1046, .12]], { onda: 'square', dura: .05, volume: .03 });
        await espera(RITMO.destaque * .6);
      } else if (ev.t === 'atravessar') {
        // Pisa na pipoca (não paga): ela some e o amigo segue.
        posicionar(amigosEl[ev.amigo], ...ev.para);
        tirarPeca(ev.para[0], ev.para[1]);
        await espera(RITMO.comer);
      } else if (ev.t === 'espantar') {
        limparTrilha();
        etiqueta('Espantalho! A turma voou');
        tocar.tom([[440, 0], [330, .08], [262, .16]], { onda: 'triangle', dura: .2, volume: .07 });
        await realocar(ev.amigos);
      } else if (ev.t === 'explodir') {
        limparTrilha();
        tocar('bater', 0, .55);
        animar(caixa, [{ transform: 'translate(0, 0)' }, { transform: 'translate(-6px, 3px)' }, { transform: 'translate(5px, -4px)' }, { transform: 'translate(-3px, 2px)' }, { transform: 'translate(0, 0)' }], { duration: 380, easing: 'ease-out' });
        grade.classList.add('clarao'); setTimeout(() => grade.classList.remove('clarao'), 260);
        for (const [x, y] of ev.removidas) { faiscas(x, y, '#ff9a3d', 5); tirarPeca(x, y); }
        if (ev.lado !== lado) { mudarLado(ev.lado); etiqueta(`Bomba! Grade ${ev.lado}×${ev.lado}`); } else etiqueta('Bomba!');
        await espera(RITMO.destaque * .5);
        await realocar(ev.amigos);
      } else if (ev.t === 'briga') {
        // A poeira passa pela área: recolhe os especiais que contam e tira as pedras.
        limparTrilha();
        etiqueta('Briga!', '#e8dcc4');
        tocar.tom([[220, 0], [196, .05], [247, .1], [196, .15]], { onda: 'square', dura: .06, volume: .04 });
        const poeira = document.createElement('div');
        poeira.className = 'comilanca-poeira';
        const xs = ev.area.map(c => c[0]), ys = ev.area.map(c => c[1]);
        const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
        Object.assign(poeira.style, { left: x0 / lado * 100 + '%', top: y0 / lado * 100 + '%', width: (Math.max(...xs) - x0 + 1) / lado * 100 + '%', height: (Math.max(...ys) - y0 + 1) / lado * 100 + '%' });
        grade.append(poeira);
        const recolhidas = new Set(ev.coletados.map(c => c.para.join(',')));
        for (const [x, y] of ev.area) {
          const el = pecas.get(x + ',' + y);
          if (el && (el.classList.contains('gema') || el.classList.contains('ponte') || recolhidas.has(x + ',' + y))) tirarPeca(x, y);
        }
        for (const c of ev.coletados) {
          if (c.valor) voar('+' + fmt(c.valor), ...c.para);
          if (c.simbolo.t === 'trevo') etiqueta(`Trevos · ${++trevos}/3`);
        }
        if (ev.coletados.length) { total = ev.total; $('.comilanca-ganho').textContent = fmt(acumulado + ev.total); }
        await espera(RITMO.destaque);
        poeira.remove();
        await realocar(ev.amigos);
      } else if (ev.t === 'trocar') {
        limparTrilha();
        // Os dois trocam devagar, por cima das pedras, e a comilança continua.
        const [i, j] = ev.amigos.map(k => amigosEl[k]);
        for (const el of [i, j]) el.classList.add('trocando');
        posicionar(i, ...ev.posicoes[0]); posicionar(j, ...ev.posicoes[1]);
        etiqueta('Troca!');
        tocar.tom([[587, 0], [440, .1], [587, .2]], { onda: 'triangle', dura: .16, volume: .07 });
        await espera(RITMO.destaque * .8);
        for (const el of [i, j]) el.classList.remove('trocando');
      } else if (ev.t === 'avalanche') {
        limparTrilha();
        corrente = 0;
        desenharGrade(ev.grade, ev.novas);
        tocar.tom([[196, 0], [175, .06]], { onda: 'sine', dura: .12, volume: .06 });
        await espera(RITMO.avalanche);
      } else if (ev.t === 'fim' && ev.trevos >= 3) {
        tocar.tom([[523, 0], [659, .1], [784, .2], [1047, .3], [1319, .42]], { dura: .32, volume: .08 });
        await espera(1300);
        await mostrarAviso(ev.giros + ' giros grátis', ev.trevos + ' trevos recolhidos', 1800);
      }
    }
    limparTrilha();
    return total;
  }

  // ---------- Big win / Mega win / Ultra win ----------
  // O contador sobe e a faixa troca quando passa de cada marca; tocar ou espaço pula pro fim.
  function celebrar(premio, custo, compra) {
    const alcance = (compra ? FAIXAS_COMPRA : FAIXAS).filter(([m]) => premio / custo >= m);
    if (!alcance.length) return Promise.resolve();
    const painel = $('.comilanca-vitoria'), faixa = $('.comilanca-faixa'), contador = $('.comilanca-contador');
    const duracao = [0, 3000, 4800, 6800][alcance.length] * (turbo ? .5 : 1) * (auto > 0 ? .6 : 1);
    painel.hidden = false;
    painel.dataset.faixa = '0';
    faixa.textContent = alcance[0][1];
    contador.textContent = '0';
    animar(painel.lastElementChild, [{ transform: 'scale(.9)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    tocar('pote', 0, .6);
    return new Promise(resolve => {
      const inicio = performance.now();
      let mostrada = 0, ultimoTique = 0, acabou = false;
      const trocar = k => {
        mostrada = k;
        painel.dataset.faixa = String(k);
        faixa.textContent = alcance[k][1];
        animar(faixa, [{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
        tocar.tom([[523, 0], [659, .08], [784, .16], [1047, .24]], { dura: .3, volume: .09 });
      };
      const fim = () => {
        if (acabou) return;
        acabou = true;
        clearInterval(passo); clearInterval(chuva);
        contador.textContent = inteiro(premio);
        if (mostrada < alcance.length - 1) trocar(alcance.length - 1);
        tocar.tom([[784, 0], [988, .1], [1175, .2], [1568, .32]], { dura: .5, volume: .09 });
        pular = null;
        setTimeout(() => {
          const a = animar(painel, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out' });
          setTimeout(() => { painel.hidden = true; resolve(); }, a ? 260 : 0);
        }, tempo(1600));
      };
      const chuva = setInterval(() => moeda(painel), 110);
      // setInterval e não requestAnimationFrame: em segundo plano o rAF para e o giro travaria.
      const passo = setInterval(() => {
        const t = Math.min(1, (performance.now() - inicio) / duracao);
        const v = premio * (1 - (1 - t) ** 3);
        contador.textContent = inteiro(v);
        const k = alcance.findLastIndex(([m]) => v / custo >= m);
        if (k > mostrada) trocar(k);
        if (performance.now() - ultimoTique > 110) { ultimoTique = performance.now(); tocar.tom([[600 + 500 * t, 0]], { onda: 'square', dura: .04, volume: .025 }); }
        if (t >= 1) fim();
      }, 40);
      pular = fim;
    });
  }
  function moeda(painel) {
    if (reduzido()) return;
    const m = document.createElement('i');
    m.className = 'comilanca-moeda';
    m.style.left = (5 + Math.random() * 90) + '%';
    painel.append(m);
    const giro = (Math.random() - .5) * 720, queda = 900 + Math.random() * 300;
    m.animate([{ transform: 'translateY(0) rotate(0deg)', opacity: 1 }, { transform: `translateY(${queda * .85}%) rotate(${giro * .85}deg)`, opacity: 1, offset: .85 }, { transform: `translateY(${queda}%) rotate(${giro}deg)`, opacity: 0 }],
      { duration: 1500 + Math.random() * 700, easing: 'cubic-bezier(.45, 0, .9, .55)' }).onfinish = () => m.remove();
  }
  $('.comilanca-vitoria').addEventListener('click', () => pular?.());

  function criarAmigo(a) {
    const el = document.createElement('div');
    el.className = 'comilanca-amigo';
    el.style.setProperty('--cor', COR_HEX[a.cor]);
    el.innerHTML = `<div class="rosto">${rosto(a.cor)}</div>`;
    posicionar(el, a.x, a.y);
    grade.append(el);
    return el;
  }

  function montarMesaInicial() {
    // Composição fixa: entrar na atividade não sorteia nem reproduz eventos.
    const mesa = ['001230', '2A03B1', '3102M2', '13P103', '2C32D0', '031201'];
    const especiais = { P: { t: 'prisma' }, M: { t: 'moeda', multiplicador: 5 } };
    mesa.forEach((linha, y) => [...linha].forEach((casa, x) => {
      const i = 'ABCD'.indexOf(casa);
      if (i >= 0) amigosEl[i] = criarAmigo({ x, y, cor: CORES[i] });
      else {
        const simbolo = especiais[casa] ?? { t: 'gema', cor: CORES[Number(casa)] };
        pecas.set(x + ',' + y, criarPeca(simbolo, x, y));
      }
    }));
  }

  // Um giro pago. Devolve true se deu certo (o auto continua) e false se parou.
  // modo: null pro giro normal, ou a compra (caca, pipoca, grade, bonus, super).
  async function girar(modo = null) {
    if (rodando || !comConta()) return false;
    rodando = true; desenharControles();
    tocar.precarregar();
    const compra = Boolean(modo);
    const pedido = compra ? { acao: 'comprar', modo, aposta: aposta() } : { acao: 'girar', aposta: aposta() };
    const r = await new Promise(resolve => socket.timeout(8000).emit('comilanca', pedido,
      (erro, x) => resolve(erro ? { erro: 'O servidor não respondeu.' } : x || {})));
    if (r.erro) {
      showToast(r.erro, 'error'); tocar('bater', 0, .25);
      if (r.carteira) novaCarteira(r.carteira);
      rodando = false; desenharControles();
      return false;
    }
    // A aposta já saiu: mostra o saldo sem o prêmio enquanto a turma come.
    novaCarteira({ ...r.carteira, saldo: r.carteira.saldo - r.premio });
    $('.comilanca-ganho').textContent = '0';
    // Nas compras as pedras valem mais (ESCALAS no motor); o "por pedra" da turma acompanha.
    fator = r.jogada.fator || 1;
    desenharTurma();
    let total = await tocarRodada(r.jogada.base, 0);
    const giros = $('.comilanca-giros');
    for (const [i, rodada] of r.jogada.bonus.entries()) {
      giros.hidden = false; giros.textContent = `Giro grátis ${i + 1} de ${r.jogada.bonus.length}`;
      await espera(RITMO.entreGiros);
      total += await tocarRodada(rodada, total);
    }
    giros.hidden = true;
    $('.comilanca-ganho').textContent = inteiro(r.premio);
    const custo = compra ? precoCompra(modo, aposta()) : aposta();
    if (r.premio / custo >= (compra ? FAIXAS_COMPRA : FAIXAS)[0][0]) await celebrar(r.premio, custo, compra);
    else if (r.premio >= custo) {
      tocar('fichas', 0, .4);
      animar($('.comilanca-placar'), [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 360, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    }
    novaCarteira(r.carteira);
    historico.unshift({ premio: r.premio, custo });
    $('.comilanca-historico').innerHTML = historico.slice(0, 14)
      .map(({ premio: v, custo }) => `<span class="${v >= custo ? 'bom' : ''}">${v ? '+' + inteiro(v) : '0'}</span>`).join('');
    fator = 1;
    rodando = false; desenharControles(); desenharTurma();
    return true;
  }

  // Giros automáticos: gira N vezes seguidas, gastando da carteira; para sem coins,
  // com erro, saindo da Colheita ou no botão Parar.
  const menuAuto = $('.comilanca-auto-menu'), botaoAuto = $('.comilanca-auto-botao');
  function fecharAuto() { menuAuto.hidden = true; botaoAuto.setAttribute('aria-expanded', 'false'); }
  async function girarAuto(n) {
    fecharAuto();
    auto = n; desenharControles();
    while (auto > 0 && ativo()) {
      const ok = await girar();
      if (!ok) break;
      if (auto > 0) auto--;
      desenharControles();
      if (auto > 0) await espera(450);
    }
    auto = 0; desenharControles();
  }
  botaoAuto.addEventListener('click', () => {
    const abrir = menuAuto.hidden;
    menuAuto.hidden = !abrir; botaoAuto.setAttribute('aria-expanded', String(abrir));
    if (abrir) menuAuto.querySelector('button')?.focus();
  });
  menuAuto.addEventListener('click', e => { const b = e.target.closest('[data-auto]'); if (b) girarAuto(Number(b.dataset.auto)); });
  document.addEventListener('click', e => { if (!menuAuto.hidden && !e.target.closest('.comilanca-auto')) fecharAuto(); });
  jogo.addEventListener('keydown', e => { if (e.key === 'Escape' && !menuAuto.hidden) { fecharAuto(); botaoAuto.focus(); } });

  // ---------- Botões ----------
  // Compras: o botão abre o menu; numa compra, o primeiro toque arma e o segundo (em até
  // 3 s) compra. Depois o foco sai do menu pra o Espaço (girar) não comprar de novo.
  const menuCompras = $('.comilanca-compras-menu'), botaoCompras = $('.comilanca-comprar');
  function fecharCompras() { menuCompras.hidden = true; botaoCompras.setAttribute('aria-expanded', 'false'); }
  const desarmar = () => { clearTimeout(armado?.timer); armado = null; desenharControles(); };
  botaoCompras.addEventListener('click', () => {
    const abrir = menuCompras.hidden;
    if (!abrir) desarmar();
    menuCompras.hidden = !abrir; botaoCompras.setAttribute('aria-expanded', String(abrir));
    if (abrir) menuCompras.querySelector('button:not(:disabled)')?.focus();
  });
  menuCompras.addEventListener('click', e => {
    const b = e.target.closest('[data-modo]');
    if (!b || b.disabled) return;
    const modo = b.dataset.modo;
    if (armado?.modo !== modo) {
      clearTimeout(armado?.timer);
      armado = { modo, timer: setTimeout(desarmar, 3000) };
      desenharControles();
      menuCompras.querySelector(`[data-modo="${modo}"]`)?.focus();
      return;
    }
    desarmar(); fecharCompras(); botaoCompras.blur(); girar(modo);
  });
  // composedPath: o botão clicado é redesenhado ao armar e sai do documento antes daqui.
  document.addEventListener('click', e => { if (!menuCompras.hidden && !e.composedPath().includes($('.comilanca-compras'))) { desarmar(); fecharCompras(); } });
  jogo.addEventListener('keydown', e => { if (e.key === 'Escape' && !menuCompras.hidden) { desarmar(); fecharCompras(); botaoCompras.focus(); } });
  $('.comilanca-girar').addEventListener('click', () => {
    if (auto > 0) { auto = 0; desenharControles(); return; }
    girar();
  });
  jogo.addEventListener('click', ev => {
    const b = ev.target.closest('[data-aposta]');
    if (!b || b.disabled) return;
    iAposta = Math.max(0, Math.min(APOSTAS.length - 1, iAposta + Number(b.dataset.aposta)));
    desenharControles(); desenharTurma();
  });
  $('.comilanca-turbo').addEventListener('click', e => {
    turbo = !turbo;
    e.currentTarget.setAttribute('aria-pressed', String(turbo));
    grade.classList.toggle('turbo', turbo);
  });
  // Espaço: pula a comemoração, para o auto ou gira (com o foco fora de um campo de texto).
  document.addEventListener('keydown', e => {
    if (e.code !== 'Space' || !ativo() || e.target.closest('input, textarea, [contenteditable="true"], button, summary')) return;
    e.preventDefault();
    if (pular) pular();
    else if (auto > 0) { auto = 0; desenharControles(); }
    else girar();
  });

  desenharTurma(); desenharControles();
}
