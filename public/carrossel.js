// Fileira que desliza de lado (as mesas do salão). Toque, touchpad e teclado usam a rolagem do
// navegador; aqui ficam o arrastar com o mouse, o embalo que encaixa num cartão e as setas.
import { semMovimento } from './mesa-pecas.js';

const LIMIAR = 6; // px até virar arrasto; menos que isso ainda é clique

// aoMudar: a posição mudou (pra acender a seta do lado que esconde alguma coisa).
export function criarCarrossel(lista, anterior, proximo, aoMudar = () => {}) {
  const fim = () => Math.max(0, lista.scrollWidth - lista.clientWidth);
  const margem = () => parseFloat(getComputedStyle(lista).paddingLeft) || 0;
  const encaixes = () => [...lista.children].map(li => Math.min(fim(), li.offsetLeft - lista.offsetLeft - margem()));
  const perto = p => encaixes().reduce((a, b) => Math.abs(b - p) < Math.abs(a - p) ? b : a, 0);

  // Uma posição só, que pode passar das pontas: o que cabe vira rolagem, a sobra desloca a fileira.
  let posicao = 0, velocidade = 0, quadro = 0, arrasto = null, arrastou = false;
  function por(p) {
    posicao = p;
    const dentro = Math.min(fim(), Math.max(0, p));
    lista.scrollLeft = dentro;
    lista.style.transform = Math.abs(p - dentro) > .5 ? `translateX(${dentro - p}px)` : '';
  }
  function parar() {
    cancelAnimationFrame(quadro);
    quadro = 0;
  }
  // Mola: sai na velocidade em que a mão soltou. amortece 1 = para sem passar do ponto.
  function irPara(alvo, amortece = 1) {
    parar();
    lista.classList.add('deslizando'); // sem o encaixe do CSS, que brigaria com a mola
    const chegar = () => { por(alvo); velocidade = 0; quadro = 0; lista.classList.remove('deslizando'); };
    if (semMovimento.matches) return chegar();
    const forca = 210, freio = 2 * Math.sqrt(forca) * amortece;
    let antes = performance.now();
    const passo = agora => {
      const dt = Math.min(.032, Math.max(0, (agora - antes) / 1000));
      antes = agora;
      velocidade += (forca * (alvo - posicao) - freio * velocidade) * dt;
      por(posicao + velocidade * dt);
      if (Math.abs(alvo - posicao) < .5 && Math.abs(velocidade) < 12) chegar();
      else quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
  }

  // ---------- Arrastar com o mouse ----------
  lista.addEventListener('pointerdown', ev => {
    arrastou = false;
    if (quadro) { parar(); lista.classList.remove('deslizando'); } // pegou no meio do embalo
    if (ev.pointerType !== 'mouse' || ev.button !== 0 || fim() < 1) return;
    posicao = lista.scrollLeft;
    velocidade = 0;
    arrasto = { id: ev.pointerId, x: ev.clientX, de: posicao, pegou: false, rastro: [[ev.timeStamp, ev.clientX]] };
  });
  lista.addEventListener('pointermove', ev => {
    if (!arrasto || ev.pointerId !== arrasto.id) return;
    const andou = ev.clientX - arrasto.x;
    if (!arrasto.pegou) {
      if (Math.abs(andou) < LIMIAR) return;
      arrasto.pegou = arrastou = true;
      arrasto.x = ev.clientX; // começa a contar daqui, pra fileira não dar um pulinho
      lista.setPointerCapture(ev.pointerId);
      lista.classList.add('deslizando', 'arrastando');
      return;
    }
    arrasto.rastro.push([ev.timeStamp, ev.clientX]);
    while (arrasto.rastro.length > 2 && ev.timeStamp - arrasto.rastro[0][0] > 90) arrasto.rastro.shift();
    const p = arrasto.de - andou, dentro = Math.min(fim(), Math.max(0, p));
    por(dentro + (p - dentro) * .22); // passou da ponta: a fileira resiste
  });
  function soltar(ev) {
    if (!arrasto || ev.pointerId !== arrasto.id) return;
    const { pegou, rastro } = arrasto;
    arrasto = null;
    if (!pegou) return;
    lista.classList.remove('arrastando');
    const [t0, x0] = rastro[0], [, x1] = rastro.at(-1);
    // Segurou parado antes de soltar: sem embalo.
    velocidade = ev.timeStamp - rastro.at(-1)[0] > 80 ? 0 : -(x1 - x0) / Math.max(1, ev.timeStamp - t0) * 1000;
    irPara(perto(Math.min(fim(), Math.max(0, posicao + velocidade * .28))), .88);
  }
  lista.addEventListener('pointerup', soltar);
  lista.addEventListener('pointercancel', soltar);
  lista.addEventListener('dragstart', ev => ev.preventDefault());
  // Arrastou por cima de um cartão: soltar não abre o jogo.
  lista.addEventListener('click', ev => {
    if (!arrastou) return;
    arrastou = false;
    ev.stopPropagation();
    ev.preventDefault();
  }, true);

  // ---------- Setas ----------
  function passar(lado) {
    // Anda uma tela, menos quando já está no meio de um deslize: aí soma a partir do destino visível.
    if (!quadro) { posicao = lista.scrollLeft; velocidade = 0; }
    irPara(perto(Math.min(fim(), Math.max(0, posicao + lado * (lista.clientWidth - margem() * 2)))));
  }
  anterior.addEventListener('click', () => passar(-1));
  proximo.addEventListener('click', () => passar(1));

  // Botão desligado perde o foco do teclado, então as setas só avisam que chegaram na ponta.
  function atualizar() {
    const sobra = fim(), em = lista.scrollLeft;
    const antes = sobra > 1 && em > 2, depois = sobra > 1 && em < sobra - 2;
    lista.toggleAttribute('data-antes', antes);
    lista.toggleAttribute('data-depois', depois);
    anterior.hidden = proximo.hidden = sobra <= 1;
    anterior.setAttribute('aria-disabled', String(!antes));
    proximo.setAttribute('aria-disabled', String(!depois));
    aoMudar();
  }
  lista.addEventListener('scroll', atualizar, { passive: true });
  new ResizeObserver(atualizar).observe(lista);
  // De que lado da fileira está um cartão que não aparece: -1, 1 ou 0 (dá pra ver).
  function ladoEscondido(cartao) {
    const l = lista.getBoundingClientRect(), c = cartao.getBoundingClientRect(), m = margem(), meio = c.left + c.width / 2;
    if (!l.width) return 0;
    return meio < l.left + m ? -1 : meio > l.right - m ? 1 : 0;
  }
  return { atualizar, ladoEscondido };
}
