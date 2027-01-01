// Jogos das Atividades no celular: o menu "⋯" da barra da mesa, o botão voltar do Android
// dentro de um jogo e a pinça que dá zoom (fazenda e árvore das estrelas).
// O visual fica em celular-jogos.css.
const $ = seletor => document.querySelector(seletor);

// Cada item aciona o botão original: nada de lógica repetida aqui.
const ITENS = [
  { alvo: 'mobile-open-chat', nome: 'Chat', call: true },
  { alvo: 'apostas-21-botao', nome: 'Apostas' },
  { alvo: 'ranking-21-botao', nome: 'Ranking' },
  { alvo: 'maos-poker-botao', nome: 'Mãos' },
  { alvo: 'som-21', nome: 'Sons', ligado: b => b.getAttribute('aria-pressed') === 'true' },
  { alvo: 'ampliar-21', nome: 'Tela cheia' },
  { alvo: '.cassino-editar', nome: 'Editar' },
  { alvo: '.cassino-editar-faz', nome: 'Editar' },
  { alvo: '.cassino-caderninho', nome: 'Ajuda', icone: '#maos-poker-botao .icon-svg' },
  { alvo: '[data-musica-toggle]', nome: 'Música', ligado: b => b.getAttribute('aria-pressed') !== 'false' },
  { alvo: 'btn-toggle-deafen', nome: 'Áudio', call: true, icone: '[data-mobile-proxy="btn-toggle-deafen"] .icon-svg' },
  { alvo: 'btn-share-camera', nome: 'Câmera', call: true, icone: '[data-mobile-proxy="btn-share-camera"] .icon-svg' },
  { alvo: 'mobile-call-more', nome: 'Chamada', call: true },
  { alvo: 'voltar-21', nome: 'Voltar à call', largo: true },
  { alvo: 'btn-dock-leave', nome: 'Sair da call', largo: true, perigo: true, call: true },
];

function montarMenu() {
  const naCall = document.body.classList.contains('mobile-in-call');
  const caixa = $('#menu-21-itens');
  caixa.replaceChildren();
  for (const item of ITENS) {
    const original = document.getElementById(item.alvo) || $('#jogo-cassino:not([hidden]) ' + item.alvo);
    if (!original || original.hidden || (item.call && !naCall)) continue;
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'menu-21-item' + (item.largo ? ' largo' : '') + (item.perigo ? ' perigo' : '');
    const icone = (item.icone ? $(item.icone) : [...original.querySelectorAll('svg, img')].find(desenho => getComputedStyle(desenho).display !== 'none'))?.cloneNode(true);
    if (icone && !item.largo) botao.append(icone);
    const texto = document.createElement('span');
    texto.textContent = item.alvo === 'voltar-21' ? original.textContent : item.nome;
    botao.append(texto);
    if (item.ligado) botao.setAttribute('aria-pressed', String(item.ligado(original)));
    botao.addEventListener('click', () => { $('#menu-21').close(); original.click(); });
    caixa.append(botao);
  }
}

// Janelas do jogo que o voltar fecha antes de sair dele, da que fica mais por cima pra baixo.
const FECHAR = ['[data-fechar-marco]', '[data-fechar-checkin]', '[data-fechar-imperio]', '[data-fechar-ajuda]', '[data-fechar-jornal]', '[data-fechar-loja]', '[data-tut="fechar-caderno"]', '[data-fechar-painel-faz]', '#fechar-apostas-21',
  '[data-soltar-semente]', '[data-salao-cancelar]', '[data-faz-cancelar]', '.cassino-voltar'];
export function voltarNoJogo() {
  const mesa = $('#mesa-21'), menu = $('#menu-21');
  if (!mesa || mesa.hidden) return false;
  if (menu.open) { menu.close(); return true; }
  const sementes = mesa.querySelector('.cassino-sementes:not([hidden])'); // essa fecha tocando fora, não tem botão
  if (sementes) { sementes.hidden = true; return true; }
  for (const seletor of FECHAR) {
    const botao = [...mesa.querySelectorAll(seletor)].find(b => b.checkVisibility());
    if (botao) { botao.click(); return true; }
  }
  for (const id of ['ranking-21-botao', 'maos-poker-botao']) {
    const botao = document.getElementById(id);
    if (botao?.getAttribute('aria-expanded') === 'true') { botao.click(); return true; }
  }
  $(mesa.dataset.jogo === 'salao' ? '#voltar-21' : '#voltar-salao').click();
  return true;
}

// Pinça: avisa quanto os dois dedos abriram ou fecharam e o meio deles. Enquanto dura,
// o arrasto de um dedo só fica quieto (quem usa confere `pinca.ativa`).
export function criarPinca(el, { dentro, comecar, mudar, acabar } = {}) {
  const dedos = new Map();
  const pinca = { ativa: false };
  let antes = null;
  const medir = () => {
    const [a, b] = [...dedos.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  // na captura, pra saber do segundo dedo antes do arrasto de quem está embaixo
  el.addEventListener('pointerdown', ev => {
    if (ev.pointerType !== 'touch' || (dentro && !ev.target.closest(dentro))) return;
    dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (dedos.size < 2) return;
    ev.stopPropagation(); // o segundo dedo não começa um arrasto por conta própria
    if (dedos.size > 2) return;
    pinca.ativa = true;
    antes = medir();
    comecar?.();
  }, true);
  window.addEventListener('pointermove', ev => {
    if (!dedos.has(ev.pointerId)) return;
    dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (!pinca.ativa || dedos.size < 2) return;
    const agora = medir();
    mudar({ fator: agora.d / antes.d, x: agora.x, y: agora.y, dx: agora.x - antes.x, dy: agora.y - antes.y });
    antes = agora;
  }, true);
  const soltar = ev => {
    if (!dedos.delete(ev.pointerId) || !pinca.ativa) return;
    if (dedos.size) return; // o dedo que sobrou não vira arrasto no meio do gesto
    acabar?.();
    // o click e o pointerup deste toque ainda vão passar por aqui
    setTimeout(() => { pinca.ativa = false; }, 0);
  };
  window.addEventListener('pointerup', soltar, true);
  window.addEventListener('pointercancel', soltar, true);
  return pinca;
}

export function setupJogosNoCelular(telaPequena) {
  const menu = $('#menu-21');
  $('#mais-21').addEventListener('click', () => { montarMenu(); menu.showModal(); });
  $('#fechar-menu-21').addEventListener('click', () => menu.close());
  menu.addEventListener('click', ev => { if (ev.target === menu) menu.close(); });
  telaPequena.addEventListener('change', () => menu.close());
  // trocar de jogo começa do alto: a rolagem do anterior ficava
  window.addEventListener('teletela-aba-jogo', () => { if (telaPequena.matches) requestAnimationFrame(() => { $('#mesa-21').scrollTop = 0; }); });
}
