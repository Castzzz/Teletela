// Corrida de cavalos no palco das Atividades. O servidor (server/jogos/cavalos.js) sorteia a
// chegada; corrida.js diz onde cada cavalo está em cada instante e aqui a gente desenha a pista
// num canvas em pixel art, sempre em múltiplo inteiro do pixel da tela.
import { criarMesaDeCasas, vezes } from './mesa-casas.js';
import { semMovimento } from './mesa-pecas.js';
import { CAVALOS, LARGADA, TEMPO_CORRIDA, montarCorrida } from './corrida.js';

const CORES = ['#e2504a', '#4f8fe8', '#f2c53d', '#46b26b', '#a86be0', '#f08a3c'];
const PERCURSO = 1900;           // pixels da pista, do portão à linha de chegada
const LARG = 64, ALT = 48;       // célula da folha de cavalos
const FOCINHO = 60;              // onde fica o focinho dentro da célula
const CHAO = 106;                // da beira de cima da terra até embaixo
const RAIA = 15;
const cartao = (nome, i) => `<article class="cartao-cavalo" style="--seda: ${CORES[i]}; --linha: ${i}">
    <span class="retrato-cavalo" aria-hidden="true"></span>
    <div class="ficha-cavalo"><strong><b>${i + 1}</b> ${nome}</strong><span class="forma-cavalo"></span></div>
    <span class="lugar-cavalo" aria-hidden="true"></span>
    <button type="button" class="casa-mesa" data-alvo="v${i + 1}"><span>Vence</span><em></em></button>
    <button type="button" class="casa-mesa" data-alvo="p${i + 1}"><span>Pódio</span><em></em></button>
  </article>`;

export function configurarCavalos(contexto) {
  const mesa = criarMesaDeCasas({ ...contexto, jogo: {
    nome: 'cavalos', titulo: 'Cavalos', pronto: 'larga quando todos estiverem',
    miolo: `<div class="pista-cavalos"><canvas aria-hidden="true"></canvas><p class="narracao-cavalos"></p>
        <div class="placar-casas" hidden><strong></strong><span></span></div></div>
      <div class="cartoes-cavalos" role="group" aria-label="Em quem apostar">${CAVALOS.map(cartao).join('')}</div>`,
    nomeAlvo: (alvo, m) => `${CAVALOS[alvo[1] - 1]} ${alvo[0] === 'v' ? 'vence' : 'chega no pódio'}` + (m ? ', paga ' + vezes(m.cotacoes[alvo[0]][alvo[1] - 1]) : ''),
    ganhou: (m, alvo) => m.ordem.indexOf(alvo[1] - 1) < (alvo[0] === 'v' ? 1 : 3),
    resultado: m => `${CAVALOS[m.ordem[0]]} venceu!`,
    aviso(m, eu, s) {
      if (!m || m.fase === 'espera') return 'Vence paga se o cavalo chegar primeiro; Pódio, se ficar entre os três. A primeira ficha abre 30 s de apostas.';
      if (m.fase === 'apostando') return `Apostas abertas: ${s} s. ` + (eu?.fichas.length ? `Você pôs ${eu.total.toLocaleString('pt-BR')} coins.` : 'Escolha um cavalo pra entrar.');
      if (m.fase === 'correndo') return 'Apostas fechadas. Torça!';
      return 'As cotações mudam no próximo páreo.';
    },
    desenhar,
  } });
  const { $, tocar, ativo, restante } = mesa;
  const canvas = $('canvas'), ctx = canvas.getContext('2d'), pista = $('.pista-cavalos'), narracao = $('.narracao-cavalos');
  const cartoes = [...mesa.$('.cartoes-cavalos').children];

  const arte = {};
  let faltam = 0;
  for (const nome of ['cavalos', 'arquibancada', 'arvores', 'nuvens', 'cerca', 'grama', 'terra', 'poeira']) {
    faltam++;
    arte[nome] = new Image();
    arte[nome].onload = () => { faltam--; if (!faltam && ativo()) animar(); };
    arte[nome].src = 'cavalos/' + nome + '.png';
  }

  let L = 480, A = 200;
  function medir() {
    const dpr = window.devicePixelRatio || 1, largura = pista.clientWidth * dpr;
    if (!largura) return;
    const k = Math.max(1, Math.round(largura / 540));
    L = Math.ceil(largura / k);
    // Janela baixa: corta o céu e o alto da arquibancada, a pista fica inteira.
    // Com as apostas fechadas as fichas somem do painel, e a pista usa esse espaço.
    const folga = ['correndo', 'resultado'].includes(mesa.mesa()?.fase) ? 545 : 618;
    A = Math.round(Math.min(236, Math.max(142, (innerHeight - folga) * dpr / k)));
    if (canvas.width !== L || canvas.height !== A) { canvas.width = L; canvas.height = A; }
    canvas.style.width = L * k / dpr + 'px';
    canvas.style.height = A * k / dpr + 'px';
  }

  // ---------- Desenho da pista ----------
  function repetir(img, cam, y, sx = 0, largura = img.width, de = -Infinity, ate = Infinity) {
    for (let x = -(((cam % largura) + largura) % largura); x < L; x += largura) {
      const mundo = x + cam;
      if (mundo + largura > de && mundo < ate) ctx.drawImage(img, sx, 0, largura, img.height, Math.round(x), y, largura, img.height);
    }
  }
  function fundo(cam, agora, animada) {
    const topo = A - CHAO; // onde a terra começa
    ctx.fillStyle = '#8fd0dc'; ctx.fillRect(0, 0, L, A);
    ctx.fillStyle = '#b5e2df'; ctx.fillRect(0, topo - 52, L, 40);
    repetir(arte.nuvens, cam * .1 + agora * .003, topo - 92);
    repetir(arte.arvores, cam * .4, topo - 50);
    // Torcida na largada e na chegada; no meio do percurso só o campo.
    const pula = animada && Math.floor(agora / 260) % 2 ? 128 : 0;
    repetir(arte.arquibancada, cam, topo - 82, pula, 128, -700, 420);
    repetir(arte.arquibancada, cam, topo - 82, pula, 128, PERCURSO - 640, PERCURSO + 900);
    repetir(arte.grama, cam, topo - 11);
    repetir(arte.cerca, cam, topo - 17);
    repetir(arte.terra, cam, topo);
    faixa(Math.round(PERCURSO - cam), topo);
  }
  // Linha de chegada quadriculada, com o poste atrás.
  function faixa(x, topo) {
    if (x < -20 || x > L + 20) return;
    ctx.fillStyle = '#1a1423'; ctx.fillRect(x + 1, topo - 46, 4, 50);
    ctx.fillStyle = '#fbf7ee'; ctx.fillRect(x + 2, topo - 45, 2, 48);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { ctx.fillStyle = (i + j) % 2 ? '#1a1423' : '#fbf7ee'; ctx.fillRect(x + 5 + i * 4, topo - 46 + j * 4, 4, 4); }
    for (let y = 0; y * 4 < CHAO; y++) for (let i = 0; i < 2; i++) { ctx.fillStyle = (i + y) % 2 ? '#1a1423' : '#fbf7ee'; ctx.fillRect(x + i * 4, topo + 3 + y * 4, 4, 4); }
  }
  function portao(cam, topo, aberto, frente) {
    const x = Math.round(-cam) + 4;
    if (x < -90 || x > L + 20) return;
    if (!frente) { ctx.fillStyle = '#27794a'; ctx.fillRect(x - 74, topo - 12, 80, 8); ctx.fillStyle = '#1a5535'; ctx.fillRect(x - 74, topo - 5, 80, 1); return; }
    for (let i = 0; i <= 6; i++) {
      const y = topo + 10 + i * RAIA;
      ctx.fillStyle = '#1a5535'; ctx.fillRect(x - 74, y - 1, 78, 3);
      ctx.fillStyle = '#46b26b'; ctx.fillRect(x - 74, y - 1, 78, 1);
      if (!aberto && i < 6) { ctx.fillStyle = '#f3ead8'; ctx.fillRect(x + 2, y + 1, 2, RAIA - 2); }
    }
  }
  const pes = i => A - CHAO + 24 + i * RAIA;
  function cavalo(i, x, quadro, y = pes(i)) {
    ctx.fillStyle = 'rgb(40 20 10 / 28%)';
    ctx.fillRect(x + 8, y - 2, 44, 3); ctx.fillRect(x + 12, y + 1, 36, 1);
    ctx.drawImage(arte.cavalos, quadro * LARG, i * ALT, LARG, ALT, x, y - ALT + 1, LARG, ALT);
  }
  // Trilho no alto com a posição de todos, pra quem saiu da câmera continuar à vista.
  function miniatura(pos, ordem) {
    const x0 = 14, x1 = L - 14;
    ctx.fillStyle = 'rgb(26 20 35 / 70%)'; ctx.fillRect(x0 - 8, 5, x1 - x0 + 16, 9);
    ctx.fillStyle = '#fbf7ee'; ctx.fillRect(x1, 5, 1, 9);
    for (const i of [...ordem].reverse()) {
      const x = Math.round(x0 + (x1 - x0) * Math.min(1, pos[i]));
      ctx.fillStyle = '#1a1423'; ctx.fillRect(x - 4, 6, 7, 7);
      ctx.fillStyle = CORES[i]; ctx.fillRect(x - 3, 7, 5, 5);
    }
  }

  // Quem cruzou primeiro fica na frente, mesmo que depois seja passado galopando à toa.
  const classificar = (pos, ordem) => [0, 1, 2, 3, 4, 5].sort((a, b) =>
    (pos[b] >= 1) - (pos[a] >= 1) || (pos[a] >= 1 ? ordem.indexOf(a) - ordem.indexOf(b) : pos[b] - pos[a] || a - b));

  function corrida(m, agora) {
    if (corrida.rodada !== m.rodada) { corrida.rodada = m.rodada; corrida.posicoes = montarCorrida(m.ordem, m.semente); }
    const ms = TEMPO_CORRIDA - restante() - LARGADA, pos = corrida.posicoes(ms);
    const lugares = classificar(pos, m.ordem), frente = Math.max(...pos), topo = A - CHAO;
    // A câmera segue o primeiro e para um pouco antes da chegada, pra dar pra ver todos cruzando.
    const cam = Math.round(Math.min(frente * PERCURSO - L * (.34 + .36 * Math.min(1, frente * 6)), PERCURSO - L * .62));
    fundo(cam, agora, frente > .72 || ms < 0);
    portao(cam, topo, ms > 0, false);
    for (let i = 0; i < 6; i++) {
      const x = Math.round(pos[i] * PERCURSO - cam) - FOCINHO;
      if (ms > 120) for (let k = 0; k < 3; k++) {
        const f = Math.floor(agora / 90 + k * 1.4 + i) % 4;
        ctx.drawImage(arte.poeira, f * 8, 0, 8, 8, x + 4 - k * 6 - f * 2, pes(i) - 6 - f, 8, 8);
      }
      cavalo(i, x, ms > 0 ? Math.floor(agora / 78 + i * 1.7) % 6 : 6 + (Math.floor(agora / 700 + i) % 2));
    }
    portao(cam, topo, ms > 0, true);
    miniatura(pos, lugares);
    lugares.forEach((i, l) => { const el = cartoes[i].querySelector('.lugar-cavalo'), t = ms > 400 ? l + 1 + 'º' : ''; if (el.textContent !== t) { el.textContent = t; el.dataset.lugar = l + 1; } });
    narrar(ms, frente, lugares);
  }
  function narrar(ms, frente, lugares) {
    const lider = CAVALOS[lugares[0]], segundo = CAVALOS[lugares[1]];
    // Troca de frase no máximo a cada 1,2 s: na disputa apertada o líder muda a todo instante.
    const agora = performance.now(), etapa = ms < 0 ? 0 : ms < 1100 ? 1 : frente < 1 ? 2 : 3;
    if (etapa === narrar.etapa && (etapa !== 2 || agora - narrar.quando < 1200)) return;
    const texto = [`Tudo pronto no portão…`, 'E largaram!', frente > .8 ? `Reta final! ${lider} na frente de ${segundo}` : `${lider} na frente, ${segundo} logo atrás`, `${lider} cruza em primeiro!`][etapa];
    narrar.etapa = etapa; narrar.quando = agora;
    narracao.textContent = texto;
  }
  // O pódio na frente da arquibancada, com papel picado.
  function podio(m, agora) {
    const cam = Math.round(PERCURSO - L * .5) + 110, topo = A - CHAO, meio = Math.round(L / 2), chao = topo + 74;
    fundo(cam, agora, true);
    [[1, -76, 16, '#c9cbd6', '#8f92a6'], [2, 76, 10, '#d08a52', '#94572c'], [0, 0, 26, '#f2c53d', '#b98620']].forEach(([lugar, dx, h, clara, escura]) => {
      const x = meio + dx;
      ctx.fillStyle = '#1a1423'; ctx.fillRect(x - 37, chao - h - 1, 74, h + 9);
      ctx.fillStyle = clara; ctx.fillRect(x - 36, chao - h, 72, h + 7);
      ctx.fillStyle = escura; ctx.fillRect(x - 36, chao - h + 5, 72, h + 2);
      ctx.fillStyle = clara; // um, dois ou três riscos: o lugar no pódio
      for (let i = 0; i <= lugar; i++) ctx.fillRect(x - lugar * 4 + i * 8 - 1, chao - h + 8, 3, Math.max(4, h - 5));
      cavalo(m.ordem[lugar], x - 34, 6 + (Math.floor(agora / 600 + lugar) % 2), chao - h + 3);
    });
    if (semMovimento.matches) return;
    for (let i = 0; i < 46; i++) {
      const t = agora / 1000 * (16 + i % 7 * 4) + i * 57;
      ctx.fillStyle = CORES[i % 6];
      ctx.fillRect(Math.round((i * 83 + Math.sin(agora / 400 + i) * 5) % L), Math.round(t % (A + 10)) - 5, 2, i % 3 ? 2 : 3);
    }
  }
  function portaoParado(agora) {
    const cam = Math.round(-L * .34), topo = A - CHAO;
    fundo(cam, agora, false);
    portao(cam, topo, false, false);
    for (let i = 0; i < 6; i++) cavalo(i, -cam - FOCINHO, 6 + (Math.floor(agora / 900 + i * .37) % 2));
    portao(cam, topo, false, true);
  }

  let quadro = 0, espera = 0;
  function pintar(agora) {
    quadro = 0;
    if (!ativo() || faltam) return;
    const m = mesa.mesa(), fase = m?.fase;
    ctx.imageSmoothingEnabled = false;
    if (fase === 'correndo') corrida(m, agora);
    else if (fase === 'resultado') podio(m, agora);
    else portaoParado(agora);
    // Parado não precisa de 60 quadros; e quem pediu menos movimento vê uma foto por segundo.
    const pausa = semMovimento.matches ? 1000 : fase === 'correndo' ? 0 : fase === 'resultado' ? 50 : 300;
    if (pausa) espera = setTimeout(() => { quadro = requestAnimationFrame(pintar); }, pausa);
    else quadro = requestAnimationFrame(pintar);
  }
  function animar() {
    cancelAnimationFrame(quadro); clearTimeout(espera);
    medir();
    quadro = requestAnimationFrame(pintar);
  }

  // ---------- Cartões ----------
  let largou = null, chegou = null, galope = null;
  function desenhar(m) {
    const fase = m?.fase;
    cartoes.forEach((el, i) => {
      for (const botao of el.querySelectorAll('[data-alvo]')) botao.querySelector('em').textContent = m ? vezes(m.cotacoes[botao.dataset.alvo[0]][i]) : '';
      const lugar = m?.ordem && fase === 'resultado' ? m.ordem.indexOf(i) + 1 : 0, selo = el.querySelector('.lugar-cavalo');
      if (fase !== 'correndo') { selo.textContent = lugar ? lugar + 'º' : ''; selo.dataset.lugar = lugar; }
      // Como o cavalo chegou nos últimos páreos desta call, do mais novo pro mais velho.
      const forma = (m?.historico || []).slice(0, 5).map(h => h.ordem.indexOf(i) + 1);
      el.querySelector('.forma-cavalo').innerHTML = forma.length ? forma.map(l => `<i data-lugar="${l}">${l}º</i>`).join('') : 'estreando';
    });
    if (fase !== 'correndo') narracao.textContent = '';
    if (fase === 'correndo' && largou !== m.rodada) {
      largou = m.rodada;
      narrar.etapa = null;
      // Quem abriu a tela com a corrida andando só vê; o galope começaria fora de hora.
      if (restante() > TEMPO_CORRIDA - 1200) {
        tocar.tom([[392, 0], [523, .13], [659, .26], [784, .39], [784, .58], [784, .71], [659, .84], [659, .97], [523, 1.1], [659, 1.23], [523, 1.36], [392, 1.49]], { onda: 'square', dura: .15, volume: .05 });
        const rodada = m.rodada;
        setTimeout(() => { if (ativo() && mesa.mesa()?.rodada === rodada) galope = tocar.musica('cavalos/sons/galope.ogg', .35); }, LARGADA);
      }
    }
    if (fase === 'resultado' && chegou !== m.rodada) { chegou = m.rodada; tocar('cavalos/sons/torcida.ogg', 0, .4); }
    animar();
  }
  // Saiu da mesa no meio da corrida: o galope não segue a pessoa pro salão.
  const calar = () => { if (!ativo()) { galope?.parar(200); galope = null; } };
  window.addEventListener('teletela-aba-jogo', calar);
  window.addEventListener('teletela-call-left', () => { galope?.parar(200); galope = null; });
  new MutationObserver(calar).observe(document.querySelector('#mesa-21'), { attributes: true, attributeFilter: ['hidden'] });
  new ResizeObserver(() => { if (ativo()) animar(); }).observe(pista);
  window.addEventListener('resize', () => { if (ativo()) animar(); });
  mesa.iniciar();
}
