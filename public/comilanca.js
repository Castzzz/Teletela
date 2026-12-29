// Colheita no palco das Atividades (salão → cartão "Colheita"). O servidor (comilanca.js)
// sorteia a jogada inteira e já acerta a carteira; aqui a gente só anima os eventos do
// motor (public/comilanca-motor.js): amigos andando e comendo, avalanche, níveis, baús do
// medidor, espantalho, bomba, briga e as compras.
import { criarSons } from './sons-mesa.js';
import { PAGA, NIVEIS, CORES, ESCALA, MOEDAS, MEDIDOR, MAX_BAUS, COMPRAS, precoCompra } from './comilanca-motor.js';
import { prenderCarteira } from './carteira-segura.js';

const COR_HEX = { vermelho: '#e5322d', azul: '#2f7fe8', verde: '#22b45a', roxo: '#9a48e0' };
const COR_CLARA = { vermelho: '#ff9b8f', azul: '#8cc9ff', verde: '#86f0a6', roxo: '#d6a6ff' };
// Identificação provisória até entrar a turma do cassino.
const TURMA = { vermelho: 'Rubi', azul: 'Safira', verde: 'Esmeralda', roxo: 'Ametista' };
const APOSTAS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];
// Faixas de vitória sempre em múltiplos da APOSTA (inclusive em compras/bônus: na aposta de 10,
// 10× = 100 coins já dispara Big Win). Comemora a cada coleta grande de um pássaro na hora!
const FAIXAS = [[10, 'Big Win'], [30, 'Super Win'], [80, 'COLHEITA!']];
// Arte de vitória de cada amigo, pela cor do pássaro que fez o prêmio (fotos dos amigos: fora do
// git, em cassino-local/colheita/memes/, vão no instalador). A música é um trecho de 14 s de cada uma
// (scripts/musicas-colheita.py corta e normaliza o volume).
const MEME_COR = Object.fromEntries(['vermelho', 'azul', 'verde', 'roxo'].map(cor => [cor, { img: `cassino-local/colheita/memes/${cor}.webp`, som: `cassino-local/colheita/memes/${cor}.ogg` }]));
// Foto do fim de cada duelo: o Urubu derrubou um pássaro, ou um pássaro derrubou o Urubu (também fora do git).
const FOTO_DUELO = { urubu: 'cassino-local/colheita/memes/urubu-venceu.webp', amigo: 'cassino-local/colheita/memes/urubu-perdeu.webp' };
// Volume da Colheita (0 a 1), separado em efeitos e música dos amigos; fica no aparelho.
const VOLUME = { efeitos: 'teletela-colheita-efeitos', musica: 'teletela-colheita-musica' };
const lerVolume = tipo => { const v = localStorage.getItem(VOLUME[tipo]); return v == null ? 1 : Math.min(1, Math.max(0, Number(v) || 0)); };
// Arte de cada faixa (Big Win, Super Win, COLHEITA!), quando o dono mandar as imagens:
// ex. ['cassino-local/colheita/vitoria/big-win.png', …]. Sem arte, vai o texto.
const ARTE_FAIXA = [];
// Ritmo (ms) cronometrado do Pirots 3 (no modo normal tem respiro e leitura; no Turbo multiplica por TURBO).
const RITMO = { entrada: 820, comer: 330, entreAmigos: 440, avalanche: 920, destaque: 920, entreGiros: 950 };
const TURBO = .35;
// Escala pentatônica maior (Hz) pra cada pedra comida em combo soar musical e viciante.
const PENTATONICA = [392, 440, 494, 587, 659, 784, 880, 988, 1175, 1319, 1568, 1760];
const fmt = v => v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const inteiro = v => Math.round(v).toLocaleString('pt-BR');

const BASE_ARTE = 'cassino-local/colheita';
const NOMES_ESPECIAIS = [
  'curinga', 'prisma', 'nivel', 'bomba', 'trevo', 'troca',
  'cogumelo', 'pipoca', 'ponte', 'espantalho', 'bau', 'bau-aberto', 'briga',
];
const NOMES_FX = [
  'vermelho', 'azul', 'verde', 'roxo',
  'explosao', 'fogo', 'magia', 'cogumelo', 'poeira', 'vento', 'brilho',
];

function simboloJoia(cor, nivel) {
  return `<symbol id="cml-${cor}${nivel || ''}" data-nivel="${nivel}" viewBox="0 0 64 64">`
    + `<image href="${BASE_ARTE}/joias/${cor}-${nivel}.png" width="64" height="64" style="image-rendering:pixelated"/>`
    + `</symbol>`;
}
function simboloEspecial(nome) {
  return `<symbol id="cml-${nome}" viewBox="0 0 64 64">`
    + `<image href="${BASE_ARTE}/especiais/${nome}.png" width="64" height="64" style="image-rendering:pixelated"/>`
    + `</symbol>`;
}
function simboloMoeda([multiplicador]) {
  if (multiplicador === 'max') {
    return `<symbol id="cml-moeda-max" viewBox="0 0 64 64">`
      + `<image href="${BASE_ARTE}/especiais/moeda-max.png" width="64" height="64" style="image-rendering:pixelated"/>`
      + `<text x="32" y="33" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-size="16" font-weight="900" fill="#fff6d8" stroke="#300a28" stroke-width="4" paint-order="stroke">MAX</text></symbol>`;
  }
  const tamanho = multiplicador >= 100 ? 17 : multiplicador >= 10 ? 20 : 24;
  return `<symbol id="cml-moeda-${multiplicador}" viewBox="0 0 64 64">`
    + `<image href="${BASE_ARTE}/especiais/moeda.png" width="64" height="64" style="image-rendering:pixelated"/>`
    + `<text x="32" y="33" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-size="${tamanho}" font-weight="900" fill="#fff8de" stroke="#4a2204" stroke-width="5" paint-order="stroke">${multiplicador}×</text></symbol>`;
}
function instalarDesenhos() {
  if (document.querySelector('#cml-desenhos')) return;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.id = 'cml-desenhos';
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  svg.innerHTML = '<defs>'
    + CORES.flatMap(cor => Array.from({ length: NIVEIS }, (_, nivel) => simboloJoia(cor, nivel))).join('')
    + NOMES_ESPECIAIS.map(simboloEspecial).join('')
    // Arte nova em tamanho natural: [arquivo, largura da folha, largura e altura do quadro]
    + [['chave', 24, 24, 24, 'chave'], ['urubu', 24, 24, 24, 'urubu-icone'], ['trem', 160, 40, 24, 'trem']].map(([n, folha, l, a, arq]) => `<symbol id="cml-${n}" viewBox="0 0 ${l} ${a}"><image href="colheita/${arq}.png" width="${folha}" height="${a}" style="image-rendering:pixelated"/></symbol>`).join('')
    + MOEDAS.map(simboloMoeda).join('')
    + '</defs>';
  document.body.prepend(svg);
  // Pré-carrega os spritesheets de efeito pra não piscar na primeira animação.
  for (const nome of NOMES_FX) { const img = new Image(); img.src = `${BASE_ARTE}/fx/${nome}.png`; }
}
const usar = (id, classe = '') => `<svg class="cml-svg ${classe}" viewBox="0 0 64 64" aria-hidden="true"><use href="#cml-${id}"/></svg>`;
function desenho(s) {
  if (s.t === 'moeda') return usar('moeda-' + s.multiplicador);
  return usar(s.t === 'gema' ? s.cor : s.t);
}
// O mesmo retrato aparece na casa, no marcador de nível e no cartão do salão.
const rosto = cor => `<img src="colheita/${cor}.png" alt="" draggable="false">`;

export function configurarComilanca({ socket, appState, showToast }) {
  instalarDesenhos();
  const palco = document.querySelector('#mesa-21');
  const titulo = document.querySelector('#titulo-21');
  const jogo = document.querySelector('#jogo-comilanca');
  const $ = s => jogo.querySelector(s);
  const grade = $('.comilanca-grade'), aviso = $('.comilanca-aviso'), caixa = $('.comilanca-caixa');
  const status = document.querySelector('.salao-cartao[data-jogo="comilanca"] .salao-status');
  document.querySelector('.salao-arte-comilanca').innerHTML = usar('vermelho2', 'arte-joia') + usar('curinga', 'arte-joia')
    + `<span class="arte-amigo" style="--cor:${COR_HEX.roxo}">${rosto('roxo')}</span>` + usar('verde2', 'arte-joia') + usar('azul2', 'arte-joia');

  let aba = palco.dataset.jogo;
  let carteira = null, iAposta = 1, turbo = false, rodando = false, auto = 0, pular = null;
  let fator = 1; // a escala das pedras depende do modo de compra
  let armado = null; // { modo, timer }: primeiro toque numa compra (confirmação)
  let presente = false; // ainda tem um Bônus grátis (o servidor diz no 'ver'): o presente ou o bônus do dia
  let presenteAposta = 5, presenteDia = false;
  function lerPresente(r) {
    if (typeof r?.presente !== 'boolean') return;
    presente = r.presente; presenteDia = Boolean(r.presenteDia); presenteAposta = r.presenteAposta || 5;
  }
  let niveis = Object.fromEntries(CORES.map(c => [c, 0]));
  // Estado social: salas ao vivo, espectador sincronizado, carona e vaquinha
  let euChave = null, salasAbertas = [], salaAtual = null, assistindo = null;
  let escalaVisual = 1, jogadaSeqAtiva = 0, carteiraPosGiro = null;
  let caronaCfg = { ativo: false, iAposta: 1, acompanharCompras: false, girosRestantes: null };
  let vaquinhaFormAberta = false, vaqOcupada = false, contagemTimer = null, filaJogadas = [];
  const historico = [];
  const ativo = () => !palco.hidden && aba === 'comilanca';
  const minhaChave = () => euChave || (!assistindo ? salaAtual?.hostChave : null) || null;
  const podePular = () => !assistindo && !(jogada?.vaquinha && salaAtual?.hostChave !== minhaChave());
  const tocar = criarSons(appState, () => ativo() && !pulandoSync(), () => lerVolume('efeitos'));
  const aposta = () => APOSTAS[iAposta];
  const comConta = () => Boolean(appState.myUser?.accountId);
  const reduzido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Animação pela API (e não keyframe CSS): o app pausa as animações CSS com a janela em
  // segundo plano, e uma entrada pausada no começo deixaria a peça invisível.
  const animar = (el, quadros, opcoes) => (reduzido() || !el.animate ? null : el.animate(quadros, opcoes));
  status.textContent = 'Ao vivo · solo, carona ou vaquinha';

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
  function pedirSocial(pedido) {
    return new Promise(resolve => socket.timeout(6000).emit('comilanca', pedido,
      (erro, r) => resolve(erro ? { erro: 'O servidor não respondeu.' } : r || {})));
  }
  window.addEventListener('teletela-aba-jogo', ev => {
    const eraAtivo = ativo();
    aba = ev.detail.jogo;
    if (!ativo()) {
      auto = 0; fecharAuto();
      for (let i = 0; i < 2; i++) pular?.(); // comemoração na tela: termina a contagem e fecha, com a música
      if (eraAtivo && comConta()) {
        assistindo = null; salaAtual = null; escalaVisual = 1; vaquinhaFormAberta = false;
        jogo.classList.remove('assistindo');
        socket.emit('comilanca', { acao: 'sair-jogo' }, () => {});
      }
      return;
    }
    titulo.textContent = 'Paraguaios';
    if (comConta()) {
      pedirSocial({ acao: 'ver' }).then(r => {
        if (r?.carteira) novaCarteira(r.carteira);
        lerPresente(r);
        if (r?.minhaChave) euChave = r.minhaChave;
        if (r?.sala) salaAtual = r.sala;
        if (Array.isArray(r?.salas)) salasAbertas = r.salas;
        desenharSocial();
        desenharControles();
      });
    }
    desenharSocial();
    desenharControles();
    if (!amigosEl.length && !rodando) montarMesaInicial();
  });

  // ---------- Turma e legenda ----------
  function desenharTurma() {
    $('.comilanca-turma').innerHTML = CORES.map(cor => {
      const n = niveis[cor];
      return `<li data-cor="${cor}" style="--cor:${COR_HEX[cor]}"><span class="foto">${rosto(cor)}</span>`
        + `<span class="dados"><span class="topo-nome"><b>${TURMA[cor]}</b>${usar(cor + (n || ''), 'gema-mini')}</span>`
        + `<span class="pips" role="img" aria-label="Nível ${n + 1} de ${NIVEIS}">${PAGA[cor].map((_, i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`
        + `</span><span class="valor">${fmt(PAGA[cor][n] * ESCALA * aposta() * fator)}</span></li>`;
    }).join('');
    $('.comilanca-nota').textContent = `Coins por pedra, na aposta de ${inteiro(aposta())}. Cada nível sobe o valor.`;
  }
  $('.comilanca-legenda').innerHTML = [
    [usar('vermelho2') + usar('azul2'), '<b>Pedras</b>: cada amigo segue as pedras da sua cor até o caminho acabar, indo primeiro nos especiais encostados nele. Todas as cores pagam igual; quem está em nível mais alto anda primeiro.'],
    [usar('bau'), `<b>Medidor</b>: cada pedra recolhida enche a barra. A cada ${MEDIDOR}, ganha um baú (até ${MAX_BAUS}). Quando a turma trava, cada baú vira 3 pedras em especiais.`],
    [usar('moeda-5') + usar('moeda-max'), '<b>Moeda</b> paga o valor gravado vezes a aposta. A MAX paga o que falta pro teto de 10.000×.'],
    [usar('curinga'), '<b>Curinga</b>: qualquer um come, vale como pedra da cor dele.'],
    [usar('nivel'), '<b>Medalha</b>: quem comer sobe 1, 2 ou 3 níveis, e as pedras da cor dele passam a valer mais (até o nível 7).'],
    [usar('prisma'), '<b>Prisma da turma</b> sobe as quatro cores em 1, 2 ou 3 níveis.'],
    [usar('cogumelo'), '<b>Cogumelo</b>: o grupo de pedras encostado em quem comeu vira da cor dele (umas viram especial). Sem pedra de outra cor em volta, vira um especial surpresa do lado.'],
    [usar('pipoca'), '<b>Pipoca</b> enche os buracos de pipoca: cada amigo pode atravessar pelos buracos de pipoca pra alcançar mais pedras.'],
    [usar('espantalho'), '<b>Espantalho</b>: quando a turma trava, ele espanta todo mundo pra lugares novos.'],
    [usar('bomba'), '<b>Bomba</b>: quando a turma trava, explode as pedras em volta e a grade cresce uma casa, até 8×8.'],
    [usar('briga'), '<b>Briga</b>: quando amigos ficam grudados sem o que comer (sempre com 3+, às vezes em dupla), saem brigando pelo mapa, limpam as pedras do caminho e recolhem trevos, moedas, espantalhos e bombas.'],
    [usar('troca'), '<b>Troca</b>: se ninguém mais tem o que comer, dois amigos encostados trocam de lugar quando isso deixa um deles continuar.'],
    [usar('trevo'), '<b>Trevo</b>: 3 no mesmo giro dão 5 giros grátis, que guardam a grade, os níveis e o medidor. Dentro do bônus, cada trevo dá +1 giro grátis.'],
    [usar('trem'), '<b>Trem da colheita</b>: quem para na frente do túnel pega carona até o outro lado, se tiver o que comer lá. No caminho o trem joga especiais na grade.'],
    [usar('chave') + usar('urubu'), '<b>Chave</b>: solta o Urubu. Ele come as pedras, junta uma <b>Recompensa</b> e duela com quem encontra. Quem vencer o duelo leva tudo. Se ele derrubar os 4, vem o <b>Jogo das Moedas</b>.'],
  ].map(([s, t]) => `<li><span class="icones">${s}</span><span>${t}</span></li>`).join('');

  const ICONE_COMPRA = { caca: 'trevo', pipoca: 'pipoca', grade: 'bau', urubu: 'urubu', bonus: 'nivel', super: 'prisma' };
  function desenharControles() {
    const saldo = carteira?.saldo;
    const semCoins = comConta() && saldo != null && saldo < aposta();
    $('.comilanca-aposta b').textContent = inteiro(aposta());
    $('[data-aposta="-1"]').disabled = rodando || auto > 0 || iAposta === 0;
    $('[data-aposta="1"]').disabled = rodando || auto > 0 || iAposta === APOSTAS.length - 1;
    const girar = $('.comilanca-girar');
    girar.classList.toggle('parar', auto > 0);
    girar.disabled = auto > 0 ? false : rodando || !comConta() || semCoins;
    girar.textContent = auto > 0 ? `Parar · ${auto}` : semCoins && !rodando ? 'Sem coins' : 'Girar';
    const btPresente = $('.comilanca-presente');
    btPresente.hidden = !presente || !comConta();
    btPresente.innerHTML = presenteDia ? `Bônus do dia<small>aposta de ${presenteAposta.toLocaleString('pt-BR')}, já pago</small>` : 'Bônus grátis<small>presente da casa</small>';
    btPresente.disabled = auto > 0 || rodando;
    const parado = auto === 0 && !rodando && comConta();
    if (!parado && armado) { clearTimeout(armado.timer); armado = null; }
    // Cada compra mostra o preço na aposta atual; o primeiro toque arma, o segundo compra.
    // Redesenhar tiraria o foco de quem está nas compras pelo teclado: devolve pro mesmo botão.
    const menu = $('.comilanca-compras-menu'), focado = menu.contains(document.activeElement) ? document.activeElement.dataset.modo : null;
    menu.innerHTML = Object.entries(COMPRAS).map(([modo, c]) => {
      const preco = precoCompra(modo, aposta()), arm = armado?.modo === modo;
      return `<button type="button" data-modo="${modo}" class="${arm ? 'armado' : ''}" title="${c.texto}" ${parado && saldo >= preco ? '' : 'disabled'}>`
        + `${usar(ICONE_COMPRA[modo])}<b>${arm ? 'Confirmar' : c.nome}</b><span class="cml-preco">${inteiro(preco)}</span>${arm ? `<small>${c.texto}</small>` : ''}</button>`;
    }).join('');
    if (focado) menu.querySelector(`[data-modo="${focado}"]`)?.focus();
    $('.comilanca-auto-botao').disabled = auto > 0 || rodando || !comConta() || semCoins;
    $('.comilanca-aviso-conta').textContent = comConta() ? '' : 'Entre na sua conta pra jogar valendo coins.';
  }

  // ---------- A grade e efeitos pixel art 32×32 ----------
  const pecas = new Map(); // "x,y" -> elemento
  let amigosEl = [], lado = 6, trilhosAtivos = [], syncAtivo = null;
  // Quem assiste segue o ritmo do dono do giro. `pular` é quanto da animação ainda falta engolir (entrou no
  // meio, ou a aba ficou parada); `atraso` soma só o que cada espera passou do combinado. Comparar com o
  // relógio corrido não serve: a comemoração não é uma espera, e quem assistia pulava pra frente do dono.
  const pulandoSync = () => Boolean(syncAtivo && (syncAtivo.pularAgora || syncAtivo.pular > 0));
  const tempo = ms => (pulandoSync() ? 0 : tempoCheio(ms));
  function anotarAtraso(passou) {
    if (!syncAtivo?.remoto || passou < 80) return;
    syncAtivo.atraso += passou;
    if (syncAtivo.atraso > 2500) recuperarAtraso();
  }
  function recuperarAtraso() { syncAtivo.pular += syncAtivo.atraso; syncAtivo.atraso = 0; }
  function dormir(dur) {
    if (syncAtivo?.pularAgora) return Promise.resolve();
    if (syncAtivo?.pular > 0) {
      const engolido = Math.min(dur, syncAtivo.pular);
      syncAtivo.pular -= engolido; dur -= engolido;
      if (dur <= 0) return Promise.resolve();
    }
    const inicio = performance.now(), deste = syncAtivo;
    return new Promise(r => setTimeout(() => { if (deste === syncAtivo) anotarAtraso(performance.now() - inicio - dur); r(); }, dur));
  }
  const tempoCheio = ms => (turbo ? ms * TURBO : ms);
  const espera = ms => dormir(tempoCheio(ms));
  // Termina já o que está na tela: a contagem da comemoração e depois o painel dela.
  function pularJogada() {
    if (syncAtivo) syncAtivo.pularAgora = true;
    for (let i = 0; i < 2; i++) pular?.();
  }
  const posicionar = (el, x, y) => { el.style.setProperty('--x', x); el.style.setProperty('--y', y); };
  const mudarLado = n => { lado = n; for (const el of [grade, $('.cml-ferrovia')]) el.style.setProperty('--n', n); };
  const centro = (x, y) => [((x + .5) / lado * 100) + '%', ((y + .5) / lado * 100) + '%'];

  // Spritesheet 192×64 (6×2 = 12 quadros de 32×32). Usa setInterval pra não congelar em segundo plano.
  function tocarFx(nome, x, y, { escala = 1.65, quadroMs = 38, destino = grade, pct = null, classe = 'cml-fx' } = {}) {
    if (reduzido() || pulandoSync()) return;
    const el = document.createElement('div');
    el.className = classe;
    el.setAttribute('aria-hidden', 'true');
    el.style.backgroundImage = `url("${BASE_ARTE}/fx/${nome}.png")`;
    if (escala != null) el.style.setProperty('--escala', escala);
    const [l, t] = pct ?? centro(x, y);
    el.style.left = l; el.style.top = t;
    destino.append(el);
    let quadro = 0;
    const id = setInterval(() => {
      quadro++;
      if (quadro >= 12) { clearInterval(id); el.remove(); return; }
      const col = quadro % 6, row = Math.floor(quadro / 6);
      el.style.backgroundPosition = `${col * 20}% ${row * 100}%`;
    }, Math.max(18, Math.round(tempo(quadroMs))));
  }

  function gravarNivel(el, nivel, animarTroca = false) {
    el.querySelector('use').setAttribute('href', '#cml-' + el.dataset.cor + (nivel || ''));
    el.classList.toggle('nivel-alto', nivel >= 3);
    el.title = `Nível ${nivel + 1}`;
    if (animarTroca) {
      animar(el, [{ scale: 1 }, { scale: 1.24, offset: .45 }, { scale: 1 }], { duration: tempo(280), easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    }
  }

  function limparTrilha() {
    $('.comilanca-turma .na-vez')?.classList.remove('na-vez');
  }

  // Caminho brilhante (igual ao Pirots): as pedras e especiais que o pássaro ainda vai comer
  // nesta pegada brilham na cor dele. Olha os próximos eventos até outro pássaro entrar ou a
  // grade mudar (cogumelo, bomba…); no passo seguinte recalcula, então o que surgiu também acende.
  const acesas = new Set();
  function apagarCaminho() {
    for (const p of acesas) p.classList.remove('no-caminho');
    acesas.clear();
  }
  function acenderCaminho(eventos, desde, amigo, cor) {
    apagarCaminho();
    for (let k = desde; k < eventos.length; k++) {
      const e = eventos[k];
      if (e.t === 'bau' || e.t === 'nivel' || e.t === 'prisma') continue;
      if ((e.t !== 'comer' && e.t !== 'voltar' && e.t !== 'atravessar') || e.amigo !== amigo) break;
      const p = e.t === 'comer' && pecas.get(e.para.join(','));
      if (!p) continue;
      p.style.setProperty('--caminho', cor);
      p.classList.add('no-caminho');
      acesas.add(p);
    }
  }
  function acenderCaminhoUrubu(eventos, desde, corFoco = null) {
    apagarCaminho();
    const corHex = (corFoco && COR_HEX[corFoco]) || '#ffd45c';
    for (let k = desde; k < eventos.length; k++) {
      const e = eventos[k];
      if (e.t === 'bau' || e.t === 'nivel' || e.t === 'prisma' || e.t === 'pipoca') continue;
      if (e.t !== 'urubu_anda') break;
      const p = e.simbolo && pecas.get(e.para.join(','));
      if (!p) continue;
      p.style.setProperty('--caminho', e.simbolo.cor ? (COR_HEX[e.simbolo.cor] || corHex) : '#ffd45c');
      p.classList.add('no-caminho');
      acesas.add(p);
    }
  }

  function marcarPasso(cor) {
    $(`.comilanca-turma [data-cor="${cor}"]`)?.classList.add('na-vez');
  }

  // Balãozinho de quadrinho (⇄ na troca, ? / !#%?! antes da briga), igual ao Pirots 3.
  function mostrarBalao(x, y, texto, ms = 360) {
    if (reduzido()) return Promise.resolve();
    const b = document.createElement('div');
    b.className = 'cml-balao';
    b.setAttribute('aria-hidden', 'true');
    b.textContent = texto;
    const [l, t] = centro(x, y);
    b.style.left = l; b.style.top = t;
    grade.append(b);
    animar(b, [
      { transform: 'translate(-50%, -100%) scale(.4)', opacity: 0 },
      { transform: 'translate(-50%, -130%) scale(1.08)', opacity: 1, offset: .35 },
      { transform: 'translate(-50%, -125%) scale(1)', opacity: 1 },
    ], { duration: tempo(180), easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    return espera(ms).then(() => b.remove());
  }

  // Saída por gravidade das peças e pássaros antigos antes de cair a grade nova.
  async function esvaziarGrade() {
    if (!pecas.size && !amigosEl.length) return;
    if (reduzido()) {
      for (const el of pecas.values()) el.remove();
      pecas.clear();
      for (const el of amigosEl) el.remove();
      amigosEl = [];
      return;
    }
    const saindo = [...pecas.values()];
    const amigosSaindo = [...amigosEl];
    pecas.clear();
    amigosEl = [];
    for (const el of saindo) {
      const gx = Number(el.style.getPropertyValue('--x')) || 0;
      const gy = Number(el.style.getPropertyValue('--y')) || 0;
      el.classList.add('saindo');
      el.style.transitionDelay = Math.round(tempo(gx * 42 + (lado - gy) * 18)) + 'ms';
      posicionar(el, gx, lado + 1.8);
    }
    for (const el of amigosSaindo) {
      const gx = Number(el.style.getPropertyValue('--x')) || 0;
      el.style.transitionDelay = Math.round(tempo(gx * 36)) + 'ms';
      posicionar(el, gx, lado + 1.8);
      el.style.opacity = '0';
    }
    // Espera as peças caírem + um respiro curto de grade vazia (igual ao vídeo do Pirots 3).
    await espera(680);
    for (const el of saindo) el.remove();
    for (const el of amigosSaindo) el.remove();
  }

  // Raio colorido voando do pássaro até cada gema que vai subir de nível (Medalha / Prisma).
  function voarRaioNivel(ox, oy, gx, gy, cor) {
    if (reduzido()) return Promise.resolve();
    const [x0, y0] = casaNoVeludo(ox, oy);
    const [x1, y1] = casaNoVeludo(gx, gy);
    const r = document.createElement('i');
    r.className = 'cml-raio-nivel';
    r.style.setProperty('--cor', cor);
    veludo.append(r);
    const mx = (x0 + x1) / 2 + (gy < oy ? -22 : 22);
    const my = Math.min(y0, y1) - 26;
    const a = r.animate([
      { left: x0 + 'px', top: y0 + 'px', transform: 'scale(.7)', opacity: 1 },
      { left: mx + 'px', top: my + 'px', transform: 'scale(1.2)', opacity: 1, offset: .5 },
      { left: x1 + 'px', top: y1 + 'px', transform: 'scale(.65)', opacity: .95 },
    ], { duration: tempo(460), easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    return new Promise(res => { a.onfinish = () => { r.remove(); res(); }; });
  }
  // O que a peça é, pra conferir com o tabuleiro do servidor.
  const simboloDe = s => [s.t, s.cor ?? '', s.multiplicador ?? '', s.passos ?? ''].join(':');
  function criarPeca(s, x, y, deCima) {
    const el = document.createElement('div');
    el.className = 'comilanca-peca ' + s.t;
    el.dataset.sim = simboloDe(s); el.dataset.tipo = s.t;
    el.innerHTML = desenho(s);
    if (s.t === 'moeda') el.title = s.multiplicador === 'max' ? 'Moeda MAX: paga o que falta pro teto' : `Moeda de ${s.multiplicador}× a aposta`;
    if (s.passos) {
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
    // Se outra avalanche já mudou a peça de casa antes do quadro (acontece no pulo), não volta pra antiga.
    const partida = el.style.getPropertyValue('--y');
    if (deCima != null) requestAnimationFrame(() => requestAnimationFrame(() => { if (el.style.getPropertyValue('--y') === partida) posicionar(el, x, y); }));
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
        if (novas && !novasSet.has(x + ',' + y)) {
          // Reaproveita a próxima peça velha da coluna só se for o mesmo símbolo do servidor: se a
          // tela tinha uma peça a mais ou a menos (ex.: pipoca que o servidor já tirou), pegar pela
          // ordem escorregava a coluna e mostrava pedra de outra cor onde o pássaro não pode comer.
          while (k < velhas.length && velhas[k][1].dataset.sim !== simboloDe(s)) velhas[k++][1].remove();
          if (k < velhas.length) { el = velhas[k++][1]; posicionar(el, x, y); }
          else el = criarPeca(s, x, y, -1);
        }
        else el = criarPeca(s, x, y, novas ? topo++ - x * .26 : -1 - (lado - y) - x * .52);
        nova.set(x + ',' + y, el);
      }
      for (; k < velhas.length; k++) velhas[k][1].remove();
    }
    pecas.clear();
    for (const [k, el] of nova) pecas.set(k, el);
  }

  function voar(texto, x, y, corTexto = null, multAposta = 0) {
    const v = document.createElement('div');
    v.className = 'comilanca-voa' + (multAposta >= 5 ? ' voa-grande' : multAposta >= 1 ? ' voa-medio' : '');
    v.textContent = texto;
    if (corTexto) v.style.setProperty('--cor-voa', corTexto);
    [v.style.left, v.style.top] = centro(x, y);
    grade.append(v);
    const pico = multAposta >= 5 ? 1.32 : multAposta >= 1 ? 1.22 : 1.15;
    const a = animar(v, [
      { transform: 'translate(-50%, -40%) scale(.7)', opacity: 0 },
      { transform: `translate(-50%, -95%) scale(${pico})`, opacity: 1, offset: .22 },
      { transform: 'translate(-50%, -220%) scale(.98)', opacity: 0 },
    ], { duration: tempo(multAposta >= 5 ? 1120 : 920), easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' });
    setTimeout(() => v.remove(), a ? tempo(multAposta >= 5 ? 1160 : 960) : 700);
  }
  function tremerCaixa(intensidade = 3.5, dura = 170) {
    if (reduzido()) return;
    const k = intensidade;
    animar(caixa, [
      { transform: 'translate(0, 0)' },
      { transform: `translate(${-k}px, ${k * .6}px)` },
      { transform: `translate(${k * .85}px, ${-k * .7}px)` },
      { transform: `translate(${-k * .5}px, ${k * .4}px)` },
      { transform: 'translate(0, 0)' },
    ], { duration: tempo(dura), easing: 'ease-out' });
  }
  async function impactoEpico() {
    tocar.tom([[92, 0], [64, .05]], { onda: 'triangle', dura: .22, volume: .13 });
    if (!reduzido()) {
      grade.classList.add('clarao');
      setTimeout(() => grade.classList.remove('clarao'), 160);
      animar(caixa, [
        { transform: 'scale(1)' },
        { transform: 'scale(1.038)', offset: .35 },
        { transform: 'scale(1)' },
      ], { duration: tempo(320), easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    }
    await espera(110);
  }
  function faiscas(x, y, cor, n = 5) {
    if (reduzido()) return;
    const [l, t] = centro(x, y);
    for (let i = 0; i < n; i++) {
      const f = document.createElement('i');
      f.className = 'comilanca-faisca'; f.style.left = l; f.style.top = t; f.style.background = cor;
      grade.append(f);
      const a = (i / n) * Math.PI * 2 + Math.random() * .6, d = 170 + Math.random() * 210;
      f.animate([{ transform: 'translate(-50%, -50%) rotate(45deg) scale(1)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * d}%), calc(-50% + ${Math.sin(a) * d}%)) rotate(45deg) scale(0)`, opacity: .15 }],
      { duration: tempo(480), easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }).onfinish = () => f.remove();
    }
  }
  function mostrarAviso(forte, texto, ms, classeExtra = '') {
    if (pulandoSync()) return espera(ms);
    aviso.querySelector('strong').textContent = forte;
    aviso.querySelector('span').textContent = texto;
    if (classeExtra) aviso.classList.add(classeExtra);
    aviso.hidden = false;
    animar(aviso.firstElementChild, [{ transform: 'scale(.82)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: .65 }, { transform: 'scale(1)', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    return espera(ms).then(() => { aviso.hidden = true; if (classeExtra) aviso.classList.remove(classeExtra); });
  }
  function etiqueta(texto, cor = '#f5c34b') {
    const e = document.createElement('div');
    e.className = 'comilanca-etiqueta'; e.textContent = texto; e.style.setProperty('--cor', cor);
    caixa.append(e);
    const dura = tempo(RITMO.destaque * 1.45);
    animar(e, [
      { transform: 'translate(-50%, 30%) scale(.88)', opacity: 0 },
      { transform: 'translate(-50%, 0) scale(1.04)', opacity: 1, offset: .14 },
      { transform: 'translate(-50%, 0) scale(1)', opacity: 1, offset: .8 },
      { transform: 'translate(-50%, -40%) scale(.96)', opacity: 0 },
    ], { duration: dura, easing: 'ease-out', fill: 'forwards' });
    setTimeout(() => e.remove(), dura);
  }
  // Especial no fluxo (sem escurecer a tela nos comuns; pausa mais longa só nos fortes).
  async function destacar(peca, x, y, cor, fxNome = 'magia', forte = false) {
    if (forte) grade.classList.add('foco');
    const dura = forte ? RITMO.destaque : 540;
    if (peca) {
      peca.classList.add('em-foco');
      animar(peca, [{ scale: 1, opacity: 1 }, { scale: 1.42, opacity: 1, offset: .45 }, { scale: 1.65, opacity: 0 }], { duration: tempo(dura), easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' });
    }
    tocarFx(fxNome, x, y, { escala: forte ? 2.15 : 1.55, quadroMs: forte ? 40 : 32 });
    const anel = document.createElement('i');
    anel.className = 'comilanca-anel'; anel.style.setProperty('--cor', cor);
    [anel.style.left, anel.style.top] = centro(x, y);
    grade.append(anel);
    const a = animar(anel, [{ transform: 'translate(-50%, -50%) scale(.4)', opacity: 1 }, { transform: 'translate(-50%, -50%) scale(2.2)', opacity: 0 }], { duration: tempo(dura * .85), easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    if (a) a.onfinish = () => anel.remove(); else anel.remove();
    await espera(dura);
    if (forte) grade.classList.remove('foco');
    peca?.remove();
  }

  function trocarPeca(x, y, simbolo, flip = false) {
    const k = x + ',' + y;
    pecas.get(k)?.remove();
    const el = criarPeca(simbolo, x, y);
    pecas.set(k, el);
    if (flip) {
      animar(el, [
        { transform: `translate(calc(${x} * 100%), calc(${y} * 100%)) rotateY(90deg) scale(1.28)`, opacity: .2 },
        { transform: `translate(calc(${x} * 100%), calc(${y} * 100%)) rotateY(-12deg) scale(1.14)`, opacity: 1, offset: .65 },
        { transform: `translate(calc(${x} * 100%), calc(${y} * 100%)) rotateY(0deg) scale(1)`, opacity: 1 },
      ], { duration: tempo(340), easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    } else {
      animar(el, [{ scale: .25, opacity: 0 }, { scale: 1.24, opacity: 1, offset: .58 }, { scale: 1 }], { duration: tempo(360), easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
  }
  function tirarPeca(x, y) {
    const k = x + ',' + y, p = pecas.get(k);
    if (!p) return;
    pecas.delete(k);
    const a = animar(p, [{ scale: 1, opacity: 1 }, { scale: .35, opacity: 0 }], { duration: tempo(240), easing: 'ease-in', fill: 'forwards' });
    setTimeout(() => p.remove(), a ? tempo(250) : 0);
  }
  // A turma (ou só os participantes da briga) sai da grade e cai nas casas novas um por um.
  // Some com o pássaro e deixa escondido pelo estilo, não por fill: 'forwards'. O Chromium às
  // vezes some com essa animação da lista do getAnimations() (aí ninguém cancelava) e ela
  // seguia segurando a opacidade em 0: era o pássaro invisível depois de duas brigas.
  function sumirAmigo(el, escala, ms) {
    el.style.opacity = '0';
    animar(el, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: escala }], { duration: tempo(ms) });
  }
  async function realocar(posicoes, fxSaida = 'poeira', indices = null, jaSumidos = false) {
    const alvos = indices ?? amigosEl.map((_, i) => i);
    if (!jaSumidos) {
      for (const i of alvos) {
        const el = amigosEl[i];
        const x = Number(el.style.getPropertyValue('--x')), y = Number(el.style.getPropertyValue('--y'));
        tocarFx(fxSaida, x, y, { escala: 1.25, quadroMs: 32 });
        sumirAmigo(el, .5, 260);
      }
      await espera(290);
    }
    alvos.forEach((i, ordem) => {
      const [x, y] = posicoes[i];
      tirarPeca(x, y);
      const el = amigosEl[i];
      el.getAnimations().forEach(a => a.cancel());
      el.style.opacity = '';
      el.classList.add('sem-transicao'); posicionar(el, x, y); void el.offsetWidth; el.classList.remove('sem-transicao');
      animar(el, [
        { opacity: 0, transform: `translate(calc(${x} * 100%), calc(${y} * 100% - 65%)) scale(.9, 1.1)` },
        { opacity: 1, transform: `translate(calc(${x} * 100%), calc(${y} * 100%)) scale(1.06, .94)`, offset: .78 },
        { opacity: 1, transform: `translate(calc(${x} * 100%), calc(${y} * 100%)) scale(1, 1)` },
      ], { duration: tempo(420), delay: tempo(ordem * 115), easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' });
      setTimeout(() => tocarFx('poeira', x, y, { escala: 1.15, quadroMs: 30 }), tempo(ordem * 115 + 290));
    });
    await espera(Math.max(460, 420 + (alvos.length - 1) * 115 + 90));
    for (const i of alvos) amigosEl[i]?.getAnimations().forEach(a => a.cancel());
    atualizarIndicadorTrilhos();
  }

  // Barra do medidor e os 3 baús (abertos = número de baús abrindo agora).
  let medidorAtual = 0, bausAtual = 0;
  function mostrarMedidor(valor, baus, abertos = 0) {
    if (valor != null) medidorAtual = valor;
    if (baus != null) bausAtual = baus;
    const m = $('.comilanca-medidor');
    m.querySelector('i').style.width = (medidorAtual / MEDIDOR * 100) + '%';
    const quase = bausAtual < MAX_BAUS && medidorAtual >= MEDIDOR - 4 && medidorAtual > 0;
    m.classList.toggle('quase-cheio', quase);
    m.querySelector('.comilanca-baus').innerHTML = Array.from({ length: MAX_BAUS }, (_, i) => {
      if (i < abertos) return usar('bau-aberto', 'abrindo');
      return usar('bau', i < bausAtual ? 'cheio' : (quase && i === bausAtual ? 'proximo' : ''));
    }).join('');
    m.setAttribute('aria-label', `Medidor ${medidorAtual} de ${MEDIDOR}, ${bausAtual} ${bausAtual === 1 ? 'baú' : 'baús'}`);
  }

  // Batimento suave de suspense enquanto espera o 3º trevo (2/3) e partículas de clima no Bônus/Super.
  let timerBatida = null, timerBrasas = null;
  function atualizarSuspense(ligado) {
    caixa.classList.toggle('suspense', ligado);
    if (ligado && !timerBatida) {
      timerBatida = setInterval(() => {
        if (!ativo()) return;
        tocar.tom([[112, 0], [92, .14]], { onda: 'sine', dura: .1, volume: .055 });
      }, 680);
    } else if (!ligado && timerBatida) {
      clearInterval(timerBatida);
      timerBatida = null;
    }
  }
  function iniciarClimaModo(tipo) {
    pararClimaModo();
    caixa.classList.add(tipo === 'super' ? 'modo-super' : 'modo-bonus');
    if (reduzido()) return;
    const cores = tipo === 'super' ? ['#d08bff', '#f5c34b', '#8cc9ff', '#86f0a6'] : ['#f5c34b', '#ffe082', '#ffaa33'];
    timerBrasas = setInterval(() => {
      if (!ativo()) return;
      const b = document.createElement('i');
      b.className = 'cml-brasa';
      b.style.left = (6 + Math.random() * 88) + '%';
      b.style.setProperty('--cor', cores[Math.floor(Math.random() * cores.length)]);
      veludo.append(b);
      const dx = (Math.random() - .5) * 44;
      const a = b.animate([
        { transform: 'translate(0, 0) scale(.5)', opacity: 0 },
        { transform: `translate(${dx * .4}px, -45%) scale(1.1)`, opacity: .85, offset: .25 },
        { transform: `translate(${dx}px, -180px) scale(.2)`, opacity: 0 },
      ], { duration: 1500 + Math.random() * 700, easing: 'ease-out' });
      a.onfinish = () => b.remove();
    }, tipo === 'super' ? 180 : 280);
  }
  function pararClimaModo() {
    caixa.classList.remove('modo-bonus', 'modo-super');
    if (timerBrasas) { clearInterval(timerBrasas); timerBrasas = null; }
  }

  // Mostra os especiais armados na rodada (trevos 1/3..2/3, bombas e espantalhos esperando).
  function mostrarArmados({ trevos = 0, bombas = 0, espantalhos = 0 } = {}) {
    const el = $('.comilanca-armados');
    const partes = [];
    if (trevos > 0) partes.push(`<span class="cml-armado trevos ${trevos === 2 ? 'quase' : ''}">${usar('trevo')}${Math.min(trevos, 3)}/3</span>`);
    if (bombas > 0) partes.push(`<span class="cml-armado bomba-armada">${usar('bomba')}${bombas > 1 ? '×' + bombas : ''}</span>`);
    if (espantalhos > 0) partes.push(`<span class="cml-armado espantalho-armado">${usar('espantalho')}${espantalhos > 1 ? '×' + espantalhos : ''}</span>`);
    el.innerHTML = partes.join('');
    atualizarSuspense(trevos === 2);
  }

  // Coordenada relativa ao .comilanca-veludo pra voar entre a grade e o medidor no topo.
  const veludo = $('.comilanca-veludo');
  function pontoNoVeludo(el) {
    const rv = veludo.getBoundingClientRect(), r = el.getBoundingClientRect();
    return [r.left - rv.left + r.width / 2, r.top - rv.top + r.height / 2];
  }
  function casaNoVeludo(x, y) {
    const rv = veludo.getBoundingClientRect(), rg = grade.getBoundingClientRect();
    return [rg.left - rv.left + ((x + .5) / lado) * rg.width, rg.top - rv.top + ((y + .5) / lado) * rg.height];
  }
  // Bolinha luminosa que voa da pedra comida direto pro medidor no topo (juice do Pirots).
  function voarProMedidor(x, y, cor) {
    if (reduzido()) return;
    const barra = $('.comilanca-barra');
    const [x0, y0] = casaNoVeludo(x, y);
    const rv = veludo.getBoundingClientRect(), rb = barra.getBoundingClientRect();
    const pct = Math.min(1, medidorAtual / MEDIDOR);
    const x1 = rb.left - rv.left + Math.max(8, pct * rb.width);
    const y1 = rb.top - rv.top + rb.height / 2;
    const orbe = document.createElement('i');
    orbe.className = 'cml-orbe';
    orbe.style.setProperty('--cor', cor);
    veludo.append(orbe);
    const mx = (x0 + x1) / 2 + (x0 < x1 ? -26 : 26), my = Math.min(y0, y1) - 18;
    const a = orbe.animate([
      { left: x0 + 'px', top: y0 + 'px', transform: 'scale(1.2)', opacity: 1 },
      { left: mx + 'px', top: my + 'px', transform: 'scale(.95)', opacity: 1, offset: .5 },
      { left: x1 + 'px', top: y1 + 'px', transform: 'scale(.4)', opacity: .4 },
    ], { duration: tempo(340), easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    a.onfinish = () => {
      orbe.remove();
      barra.classList.add('pulso');
      setTimeout(() => barra.classList.remove('pulso'), 120);
    };
  }
  // Projétil dourado voando do baú no topo até a casa que vai virar especial.
  function voarDoBau(x, y) {
    if (reduzido()) return Promise.resolve();
    const iconeBau = $('.comilanca-baus .cml-svg.abrindo') || $('.comilanca-baus');
    const [x0, y0] = pontoNoVeludo(iconeBau);
    const [x1, y1] = casaNoVeludo(x, y);
    const p = document.createElement('i');
    p.className = 'cml-projetil-bau';
    veludo.append(p);
    const mx = (x0 + x1) / 2 + (x1 < x0 ? -24 : 24), my = (y0 + y1) / 2 - 22;
    const dura = tempo(460);
    const a = p.animate([
      { left: x0 + 'px', top: y0 + 'px', transform: 'scale(.6)', opacity: 1 },
      { left: mx + 'px', top: my + 'px', transform: 'scale(1.25)', opacity: 1, offset: .5 },
      { left: x1 + 'px', top: y1 + 'px', transform: 'scale(.8)', opacity: 1 },
    ], { duration: dura, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    return new Promise(res => { a.onfinish = () => { p.remove(); res(); }; });
  }
  // Som curto de pedras caindo em cascata por coluna.
  function somQueda(colunas = lado) {
    const notas = Array.from({ length: Math.min(colunas, 6) }, (_, i) => [170 + i * 24, i * .055]);
    tocar.tom(notas, { onda: 'triangle', dura: .075, volume: .045 });
  }

  // Rola o valor do GANHO suavemente (estilo slot) sem travar o passo da rodada.
  let ganhoExibido = 0, timerGanho = null;
  function definirGanho(valor, instantaneo = false) {
    clearInterval(timerGanho);
    const placar = $('.comilanca-placar');
    const campo = $('.comilanca-ganho');
    placar.classList.toggle('ativo', valor > 0);
    if (instantaneo || reduzido() || Math.abs(valor - ganhoExibido) < 0.05) {
      ganhoExibido = valor;
      campo.textContent = valor === Math.floor(valor) ? inteiro(valor) : fmt(valor);
      return;
    }
    const de = ganhoExibido, inicio = performance.now(), dura = Math.max(90, tempo(180));
    timerGanho = setInterval(() => {
      const k = Math.min(1, (performance.now() - inicio) / dura);
      const v = de + (valor - de) * (1 - (1 - k) ** 2);
      campo.textContent = fmt(v);
      if (k >= 1) { clearInterval(timerGanho); ganhoExibido = valor; campo.textContent = fmt(valor); }
    }, 24);
  }
  // Horário bugado: o servidor completou o prêmio até o piso. O contador "dá pau": embaralha
  // os dígitos, treme com as cores separadas e cai no valor certo, sem explicar nada.
  async function bugarGanho(valor) {
    const placar = $('.comilanca-placar'), campo = $('.comilanca-ganho');
    if (!reduzido()) {
      placar.classList.add('bugado');
      tocar('bater', 0, .18);
      const digitos = Math.max(3, String(Math.round(valor)).length), fim = performance.now() + tempo(950);
      while (performance.now() < fim) {
        campo.textContent = Array.from({ length: digitos }, () => '0123456789#%?▓'[Math.floor(Math.random() * 14)]).join('');
        await espera(55);
      }
      placar.classList.remove('bugado');
    }
    definirGanho(valor, true);
  }
  function pulsarGanho(valor = null) {
    const placar = $('.comilanca-placar');
    if (valor != null) definirGanho(valor);
    animar(placar, [{ transform: 'scale(1)' }, { transform: 'scale(1.09)', offset: .35 }, { transform: 'scale(1)' }], { duration: tempo(180), easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  }

  // Quanto o pássaro está pegando NESTA coleta (some quando ele para de coletar e zera pra próxima).
  function mostrarGanhoAmigo(i, valor) {
    const el = amigosEl[i];
    if (!el) return;
    let tag = el.querySelector('.cml-ganho-amigo');
    if (!tag) { tag = document.createElement('span'); tag.className = 'cml-ganho-amigo'; el.append(tag); }
    tag.textContent = fmt(valor);
    tag.hidden = !valor;
    if (valor) animar(tag, [{ scale: 1 }, { scale: 1.28, offset: .4 }, { scale: 1 }], { duration: tempo(210), easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  }
  function esconderGanhoAmigo(i) {
    const el = amigosEl[i];
    const tag = el?.querySelector('.cml-ganho-amigo');
    if (tag) { tag.hidden = true; tag.textContent = ''; }
    limparComboAmigo(i);
  }
  function atualizarComboAmigo(i, corrente) {
    const el = amigosEl[i];
    if (!el) return;
    el.classList.toggle('em-chamas', corrente >= 5);
    el.classList.toggle('em-chamas-max', corrente >= 10);
  }
  function limparComboAmigo(i) {
    amigosEl[i]?.classList.remove('em-chamas', 'em-chamas-max');
  }
  function esconderTodosGanhosAmigos() {
    for (let i = 0; i < amigosEl.length; i++) esconderGanhoAmigo(i);
  }

  // Estado da jogada em andamento: base pra Big/Super/COLHEITA! é sempre a aposta (nunca o preço do bônus).
  let jogada = null; // { aposta, custo, compra }
  const FALA_GAIOLA = { preso: 'Urubu preso na gaiola', armada: 'Chave na gaiola: o Urubu vai sair', aberta: 'Gaiola aberta: o Urubu está solto' };
  function setEstadoGaiola(estado = 'preso') {
    const g = $('.cml-gaiola');
    if (!g) return;
    g.dataset.estado = estado;
    g.setAttribute('aria-label', FALA_GAIOLA[estado]);
  }

  // ---------- Ferrovia: túneis na moldura, trilho na casa e o trem ----------
  const ferrovia = $('.cml-ferrovia');
  // `manter`: a grade só cresceu (bomba), então o trilho já usado continua usado.
  function desenharTrilhos(trilhos = [], manter = false) {
    const usados = trilhosAtivos.map(tr => tr.usado);
    grade.querySelectorAll('.cml-trilho, .cml-trilho-badge').forEach(el => el.remove());
    ferrovia.querySelectorAll('.cml-tunel').forEach(el => el.remove());
    trilhosAtivos = trilhos.map((tr, idx) => ({ esq: [...tr.esq], dir: [...tr.dir], usado: manter && Boolean(usados[idx]), idx }));
    for (const tr of trilhosAtivos) {
      for (const [ladoTr, [tx, ty]] of [['esq', tr.esq], ['dir', tr.dir]]) {
        const trilho = document.createElement('span'), tunel = document.createElement('span');
        trilho.className = `cml-trilho ${ladoTr}`; tunel.className = `cml-tunel ${ladoTr}`;
        trilho.dataset.trilhoIdx = String(tr.idx); trilho.dataset.lado = ladoTr;
        tunel.dataset.trilhoIdx = String(tr.idx); tunel.dataset.lado = ladoTr;
        for (const el of [trilho, tunel]) { el.style.setProperty('--x', tx); el.style.setProperty('--y', ty); }
        grade.prepend(trilho); ferrovia.append(tunel);
      }
    }
    atualizarIndicadorTrilhos();
  }
  const trilhoEm = ([x, y]) => trilhosAtivos.find(tr => [tr.esq, tr.dir].some(p => p[0] === x && p[1] === y));
  function usarTrilho(casa) { const tr = trilhoEm(casa); if (tr) tr.usado = true; }
  function atualizarIndicadorTrilhos() {
    grade.querySelectorAll('.cml-trilho-badge:not(.bloqueado)').forEach(el => el.remove());
    if (!trilhosAtivos.length) return;
    const viz = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const posAmigos = amigosEl.map((el, i) => {
      if (!el || el.classList.contains('nocauteado')) return null;
      return { i, cor: CORES[i], x: Number(el.style.getPropertyValue('--x')), y: Number(el.style.getPropertyValue('--y')) };
    }).filter(Boolean);
    const ocup = (x, y) => posAmigos.some(a => a.x === x && a.y === y);
    const comeDom = (cor, x, y) => {
      const p = pecas.get(`${x},${y}`);
      if (!p) return false;
      const t = p.dataset.tipo;
      if (!t || t === 'ponte') return false;
      return t !== 'gema' || p.dataset.cor === cor;
    };
    const alcanca = (a, gx, gy) => {
      if (a.x === gx && a.y === gy) return true;
      const visto = new Set([`${a.x},${a.y}`]);
      const q = [[a.x, a.y]];
      while (q.length) {
        const [x, y] = q.shift();
        for (const [dx, dy] of viz) {
          const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
          if (nx < 0 || ny < 0 || nx >= lado || ny >= lado || visto.has(k) || ocup(nx, ny)) continue;
          if (!comeDom(a.cor, nx, ny)) continue;
          if (nx === gx && ny === gy) return true;
          visto.add(k); q.push([nx, ny]);
        }
      }
      return false;
    };
    for (const tr of trilhosAtivos) {
      const elsTr = grade.querySelectorAll(`.cml-trilho[data-trilho-idx="${tr.idx}"]`);
      const elsTu = ferrovia.querySelectorAll(`.cml-tunel[data-trilho-idx="${tr.idx}"]`);
      if (tr.usado) {
        for (const el of [...elsTr, ...elsTu]) { el.classList.remove('armado'); el.classList.add('usado'); el.style.removeProperty('--cor-trem'); }
        continue;
      }
      let conexao = null;
      for (const a of posAmigos) {
        for (const [origemLado, orig, dest] of [['esq', tr.esq, tr.dir], ['dir', tr.dir, tr.esq]]) {
          const [tx, ty] = dest;
          if (ocup(tx, ty)) continue;
          const destTemComida = comeDom(a.cor, tx, ty) || (!pecas.has(`${tx},${ty}`) && viz.some(([dx, dy]) => {
            const nx = tx + dx, ny = ty + dy;
            return nx >= 0 && ny >= 0 && nx < lado && ny < lado && !ocup(nx, ny) && comeDom(a.cor, nx, ny);
          }));
          if (destTemComida && alcanca(a, orig[0], orig[1])) {
            conexao = { cor: a.cor, orig, dest, origemLado };
            break;
          }
        }
        if (conexao) break;
      }
      for (const el of [...elsTr, ...elsTu]) {
        el.classList.remove('usado');
        el.classList.toggle('armado', Boolean(conexao));
        if (conexao) el.style.setProperty('--cor-trem', COR_HEX[conexao.cor]);
        else el.style.removeProperty('--cor-trem');
      }
      if (conexao) {
        for (const [pos, txt] of [[conexao.orig, '🚂'], [conexao.dest, '→']]) {
          const b = document.createElement('span');
          b.className = 'cml-trilho-badge';
          b.style.setProperty('--x', pos[0]);
          b.style.setProperty('--y', pos[1]);
          b.style.setProperty('--cor-trem', COR_HEX[conexao.cor]);
          b.textContent = txt;
          grade.append(b);
        }
      }
    }
  }
  const acenderTuneis = aceso => ferrovia.querySelectorAll('.cml-tunel').forEach(el => el.classList.toggle('aceso', aceso));
  // O corte da pista é a largura da grade: o trem some atrás das vigas, como se elas fossem o túnel.
  function criarTrem(html, classe) {
    let pista = ferrovia.querySelector('.cml-pista');
    if (!pista) { pista = document.createElement('div'); pista.className = 'cml-pista'; ferrovia.append(pista); }
    const el = document.createElement('div');
    el.className = `cml-trem ${classe}`; el.innerHTML = html;
    pista.append(el);
    return el;
  }
  const LOCO = '<span class="cml-loco"><i class="cml-fumaca"></i><i class="cml-fumaca"></i><i class="cml-fumaca"></i></span>';
  const correr = (el, quadros, ms, easing) => animar(el, quadros, { duration: tempo(ms), easing, fill: 'forwards' });
  // Bota só o nariz da locomotiva pra fora do túnel, na casa da estação, virada pra dentro da grade.
  function tremNaEstacao([x, y]) {
    const el = criarTrem(LOCO, `na-estacao ${x === 0 ? 'esq' : 'dir'}`);
    el.style.setProperty('--y', y);
    const fora = 'translateX(-4%)', dentro = 'translateX(-104%)', loco = el.firstElementChild;
    loco.style.transform = fora;
    correr(loco, [{ transform: dentro }, { transform: fora }], 300, 'cubic-bezier(0.16, 1, 0.3, 1)');
    return { async voltar() { correr(loco, [{ transform: fora }, { transform: dentro }], 260, 'cubic-bezier(0.55, 0, 0.8, 0.4)'); await espera(260); el.remove(); } };
  }
  // Travessia pela viga de baixo, com o amigo no vagão de feno; os especiais saem voando pra casa deles.
  async function atravessar(cor, paraDireita, especiais) {
    const ms = 1150, el = criarTrem(`<span class="cml-vagao"><span class="cml-carona-trem">${rosto(cor)}</span></span>${LOCO}`, `na-viga ${paraDireita ? '' : 'volta'}`);
    const L = ferrovia.clientWidth, w = el.offsetWidth, [de, ate] = paraDireita ? [-w, L] : [L, -w];
    el.style.left = `${ate}px`;
    correr(el, [{ left: `${de}px` }, { left: `${ate}px` }], ms, 'linear');
    const casa = L / lado;
    const jogados = especiais.map(([x, y, simb], i) => (async () => {
      const passa = Math.min(.82, Math.max(.1, ((x + .5) * casa - w / 2 - de) / (ate - de)));
      await espera(ms * passa);
      tocar.tom([[784 + i * 140, 0]], { onda: 'triangle', dura: .1, volume: .065 });
      const voo = document.createElement('span');
      voo.className = 'cml-jogado'; voo.innerHTML = usar(simb.t === 'moeda' ? `moeda-${simb.multiplicador}` : simb.t);
      const x0 = de + (ate - de) * passa + w / 2, y0 = L, dx = (x + .5) * casa, dy = (y + .5) * casa;
      ferrovia.append(voo);
      animar(voo, [
        { left: `${x0}px`, top: `${y0}px`, transform: 'translate(-50%, -50%) scale(.5) rotate(0deg)', easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
        { left: `${(x0 + dx) / 2}px`, top: `${Math.max(casa * .3, dy - casa * .7)}px`, transform: 'translate(-50%, -50%) scale(1.15) rotate(200deg)', offset: .6, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
        { left: `${dx}px`, top: `${dy}px`, transform: 'translate(-50%, -50%) scale(1) rotate(360deg)' },
      ], { duration: tempo(360) });
      await espera(360);
      voo.remove();
      trocarPeca(x, y, simb, true);
      faiscas(x, y, '#ffd45c', 6);
    })());
    await Promise.all([espera(ms), ...jogados]);
    el.remove();
  }

  // ---------- Urubu: plaquinha da Recompensa e a placa do duelo ----------
  function mostrarRecompensa(uEl, valor, mult = 1, classe = 'subiu') {
    const el = uEl?.querySelector('.cml-recompensa');
    if (!el) return;
    el.hidden = !valor;
    el.innerHTML = fmt(valor * escalaVisual) + (mult > 1 ? `<b>${String(mult).replace('.', ',')}×</b>` : '');
    // Valor comprido na beirada: puxa pra dentro, senão a grade corta
    const x = Number(uEl.style.getPropertyValue('--x')), sobra = Math.max(0, (el.offsetWidth - uEl.clientWidth) / 2);
    el.style.marginLeft = `${x === 0 ? sobra : x === lado - 1 ? -sobra : 0}px`;
    el.classList.remove('subiu', 'turbinou'); void el.offsetWidth; el.classList.add(classe);
  }
  // A placa fica na metade da grade em que ninguém está brigando, pra não tampar os dois.
  function placaDuelo(cor, linha) {
    const el = document.createElement('div');
    el.className = `cml-duelo ${linha < lado / 2 ? 'embaixo' : 'em-cima'}`;
    el.setAttribute('role', 'status');
    el.innerHTML = `<span class="cml-duelista">${rosto(cor)}</span><p><strong>Duelo</strong><span>${TURMA[cor]} × Urubu</span></p><span class="cml-duelista urubu"><img src="colheita/urubu.png" alt="" draggable="false"></span>`;
    grade.append(el);
    animar(el, [{ transform: 'translateX(-50%) scale(1.15, .2)', opacity: 0 }, { transform: 'translateX(-50%) scale(1)', opacity: 1 }], { duration: tempo(220), easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    return {
      resultado(titulo, texto, perdeu) {
        el.querySelector('strong').textContent = titulo; el.querySelector('p span').textContent = texto;
        el.querySelectorAll('.cml-duelista')[perdeu].classList.add('perdeu');
        el.classList.add(perdeu ? 'venceu' : 'caiu');
      },
      sair() {
        const a = animar(el, [{ opacity: 1 }, { opacity: 0 }], { duration: tempo(140), fill: 'forwards' });
        if (a) a.onfinish = () => el.remove(); else el.remove();
      },
    };
  }

  // Baixa enquanto os dois brigam. Sem a foto no disco (repositório sem cassino-local), o duelo segue sem ela.
  function fotoDuelo(vencedor) {
    const img = new Image(); img.alt = ''; img.draggable = false; img.src = FOTO_DUELO[vencedor];
    return async (titulo, texto) => {
      if (!img.complete || !img.naturalWidth) return;
      const el = document.createElement('div');
      el.className = `cml-foto-duelo ${vencedor === 'urubu' ? 'venceu' : 'perdeu'}`;
      el.innerHTML = '<figure><figcaption><strong></strong><span></span></figcaption></figure>';
      el.querySelector('strong').textContent = titulo; el.querySelector('span').textContent = texto;
      el.firstChild.prepend(img); caixa.append(el);
      animar(el.firstChild, [{ transform: 'scale(.3) rotate(-9deg)', opacity: 0 }, { transform: 'scale(1.06) rotate(1.5deg)', opacity: 1, offset: .65 }, { transform: 'none', opacity: 1 }], { duration: tempo(300), easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      if (vencedor === 'urubu') tremerCaixa(6, 300);
      await dormir((auto > 0 || syncAtivo?.autoHost) ? 2000 : (turbo ? 2400 : 3400));
      const sai = animar(el, [{ opacity: 1 }, { opacity: 0 }], { duration: tempo(220), fill: 'forwards' });
      if (sai) await espera(220);
      el.remove();
    };
  }

  // ---------- Animar uma rodada do motor ----------
  async function tocarRodada(r, acumulado, { emBonus = false, aoGanharGiro = null } = {}) {
    let trevos = 0, bombasArmadas = 0, espantalhosArmados = 0, corrente = 0, total = 0, pontesSeguidas = 0;
    let amigoColetando = null, ganhoPegada = 0;
    let ultimaPos = [Math.floor(lado / 2), Math.floor(lado / 2)];
    limparTrilha();
    mostrarArmados();
    // Especial pego pelo trem ou pelo Urubu conta igual ao que o amigo pega andando.
    const guardarEspecial = simbolo => {
      if (simbolo?.t === 'trevo') {
        trevos++;
        if (emBonus) { etiqueta('+1 giro grátis!', '#6ee67c'); aoGanharGiro?.(1); }
        else etiqueta(trevos === 2 ? '2/3 Trevos · Falta 1!' : `Trevos · ${trevos}/3`, '#6ee67c');
      } else if (simbolo?.t === 'bomba') bombasArmadas++;
      else if (simbolo?.t === 'espantalho') espantalhosArmados++;
      else return;
      mostrarArmados({ trevos: emBonus ? 0 : trevos, bombas: bombasArmadas, espantalhos: espantalhosArmados });
    };

    // Quando o pássaro termina a coleta atual: comemora se bateu 10×+ da aposta e some o número embaixo dele.
    async function encerrarPegada() {
      if (amigoColetando === null) return false;
      const idx = amigoColetando, valorPegada = ganhoPegada;
      amigoColetando = null;
      ganhoPegada = 0;
      apagarCaminho();
      let celebrou = false;
      if (jogada && valorPegada / jogada.aposta >= FAIXAS[0][0]) {
        celebrou = true;
        await celebrar(valorPegada, jogada.aposta, { meio: true, cor: CORES[idx] });
      }
      esconderGanhoAmigo(idx);
      return celebrou;
    }

    // Troca de peça que roda por temporizador ou no fim de um voo. No pulo (e com a aba escondida) isso
    // chegava depois dos eventos seguintes e escrevia por cima da grade: o que faltar roda no fim do evento.
    const pendentes = [];
    const umaVez = fn => { let feito = false; const f = () => { if (!feito) { feito = true; fn(); } }; pendentes.push(f); return f; };
    const acertarPendentes = () => { for (const f of pendentes.splice(0)) f(); };

    for (const [iEv, ev] of r.eventos.entries()) {
      if (ev.t !== 'atravessar') pontesSeguidas = 0;
      if (ev.t === 'inicio') {
        apagarCaminho();
        amigoColetando = null; ganhoPegada = 0;
        await esvaziarGrade();
        setEstadoGaiola('preso');
        grade.querySelector('.cml-duelo')?.remove(); caixa.querySelector('.cml-foto-duelo')?.remove(); ferrovia.querySelectorAll('.cml-pista, .cml-jogado').forEach(el => el.remove());
        caixa.classList.remove('modo-urubu', 'modo-moedas');
        mudarLado(ev.lado); niveis = { ...ev.niveis }; desenharTurma(); mostrarMedidor(ev.medidor, ev.baus);
        desenharTrilhos(ev.trilhos || []);
        desenharGrade(ev.grade);
        somQueda(ev.lado);
        await espera(RITMO.entrada);
        // Os 4 pássaros pousam um de cada vez (igual ao vídeo do Pirots 3!), e depois a mesa respira.
        amigosEl = ev.amigos.map((a, i) => {
          const el = criarAmigo(a, i);
          animar(el.querySelector('.rosto'), [
            { transform: 'translateY(-75%) scale(.68)', opacity: 0 },
            { transform: 'translateY(5%) scale(1.1, .9)', opacity: 1, offset: .76 },
            { transform: 'translateY(0) scale(1)', opacity: 1 },
          ], { duration: tempo(420), delay: tempo(i * 210), easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' });
          setTimeout(() => {
            tocarFx('poeira', a.x, a.y, { escala: 1.1, quadroMs: 28 });
            tocar.tom([[330 + i * 55, 0]], { onda: 'triangle', dura: .07, volume: .035 });
          }, tempo(i * 210 + 270));
          return el;
        });
        atualizarIndicadorTrilhos();
        if (ev.super && !acumulado) etiqueta('Super bônus: toda medalha sobe as 4 cores');
        await espera(r.eventos.length <= 2 ? 1220 : 1480);
      } else if (ev.t === 'voltar') {
        if (amigoColetando !== null && ev.amigo !== amigoColetando) await encerrarPegada();
        andar(amigosEl[ev.amigo], ev, true);
        await espera(RITMO.comer * .68);
      } else if (ev.t === 'comer') {
        const corNome = r.eventos[0].amigos[ev.amigo].cor;
        const el = amigosEl[ev.amigo], cor = COR_HEX[corNome];
        if (ev.amigo !== amigoColetando) {
          // Pássaro anterior terminou a pegada dele: comemora se deu 10×+, esconde o número e dá pausa!
          if (amigoColetando !== null) {
            const celebrou = await encerrarPegada();
            if (!celebrou) await espera(RITMO.entreAmigos);
          }
          limparTrilha();
          corrente = 0;
        }
        amigoColetando = ev.amigo;
        ultimaPos = ev.para;
        marcarPasso(corNome);
        acenderCaminho(r.eventos, iEv + 1, ev.amigo, cor);
        andar(el, ev, false);
        el.classList.remove('comendo'); void el.offsetWidth; el.classList.add('comendo');
        const chave = ev.para.join(','), p = pecas.get(chave);
        pecas.delete(chave);
        corrente++;
        atualizarComboAmigo(ev.amigo, corrente);
        mostrarMedidor(ev.medidor, ev.baus);
        if (ev.simbolo.t === 'gema' || ev.simbolo.t === 'curinga') voarProMedidor(...ev.para, cor);
        if (ev.valor) {
          total = ev.total;
          const multAposta = jogada ? ev.valor / jogada.aposta : 0;
          const valExibido = ev.valor * escalaVisual;
          voar('+' + fmt(valExibido), ...ev.para, ev.simbolo.t === 'moeda' ? '#fff0a8' : COR_CLARA[corNome], multAposta);
          if (multAposta >= 5 || (ev.simbolo.t === 'gema' && niveis[corNome] >= 4)) {
            tremerCaixa(multAposta >= 5 ? 4.5 : 2.5, 160);
            faiscas(...ev.para, cor, multAposta >= 5 ? 8 : 5);
          } else if (corrente >= 5 && corrente % 2 === 1) {
            faiscas(...ev.para, cor, 4);
          }
          pulsarGanho((acumulado + ev.total) * escalaVisual);
          ganhoPegada = Math.round((ganhoPegada + valExibido) * 100) / 100;
          mostrarGanhoAmigo(ev.amigo, ganhoPegada);
          const freq = PENTATONICA[Math.min(corrente - 1, PENTATONICA.length - 1)];
          tocar.tom([[freq, 0]], { onda: 'sine', dura: .14, volume: .08 });
        }
        if (ev.simbolo.t !== 'gema') {
          tocar.tom([[523, 0], [784, .08], [1047, .16]], { onda: 'triangle', dura: .28, volume: .075 });
          let fxEsp = 'magia', forte = false;
          if (ev.simbolo.t === 'moeda') {
            forte = ev.simbolo.multiplicador === 'max' || ev.simbolo.multiplicador >= 25;
            if (forte) {
              await impactoEpico();
              etiqueta(ev.simbolo.multiplicador === 'max' ? 'Moeda MAX!' : `Moeda ${ev.simbolo.multiplicador}×`, '#f5c34b');
            }
            fxEsp = 'brilho';
          }
          if (ev.simbolo.t === 'prisma') await impactoEpico();
          if (ev.simbolo.t === 'espantalho') { espantalhosArmados++; mostrarArmados({ trevos, bombas: bombasArmadas, espantalhos: espantalhosArmados }); etiqueta('Espantalho armado!', cor); fxEsp = 'vento'; }
          if (ev.simbolo.t === 'chave') { setEstadoGaiola('armada'); etiqueta('Chave da gaiola!', '#ffd45c'); fxEsp = 'brilho'; }
          if (ev.simbolo.t === 'bomba') { bombasArmadas++; mostrarArmados({ trevos, bombas: bombasArmadas, espantalhos: espantalhosArmados }); etiqueta('Bomba armada!', '#ff8040'); fxEsp = 'explosao'; }
          if (ev.simbolo.t === 'cogumelo') { etiqueta('Cogumelo!', cor); fxEsp = 'cogumelo'; }
          if (ev.simbolo.t === 'pipoca') { etiqueta('Pipoca!', cor); fxEsp = 'brilho'; }
          if (ev.simbolo.t === 'trevo') {
            trevos++;
            if (emBonus) {
              etiqueta('+1 giro grátis!', '#6ee67c');
              aoGanharGiro?.(1);
              tocarFx('brilho', ...ev.para, { escala: 1.9, quadroMs: 34 });
              tocar.tom([[587, 0], [784, .07], [1047, .14]], { onda: 'triangle', dura: .2, volume: .08 });
            } else {
              mostrarArmados({ trevos, bombas: bombasArmadas, espantalhos: espantalhosArmados });
              forte = trevos >= 2;
              if (trevos === 3) await impactoEpico();
              etiqueta(trevos === 2 ? '2/3 Trevos · Falta 1!' : `Trevos · ${trevos}/3`, '#6ee67c');
              if (trevos === 2) tocar.tom([[440, 0], [554, .1], [659, .2], [880, .3]], { onda: 'triangle', dura: .24, volume: .08 });
            }
            fxEsp = 'verde';
          }
          if (ev.simbolo.t === 'curinga') fxEsp = 'magia';
          await destacar(p, ...ev.para, cor, fxEsp, forte);
          continue;
        }
        if (p) {
          const a = animar(p, [{ scale: 1, opacity: 1 }, { scale: .18, opacity: 0 }], { duration: tempo(210), easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' });
          setTimeout(() => p.remove(), a ? tempo(220) : 0);
        }
        tocarFx(corNome, ...ev.para, { escala: 0.84, quadroMs: 26 });
        const passoMs = Math.max(225, RITMO.comer - Math.max(0, corrente - 3) * 14);
        await espera(passoMs);
      } else if (ev.t === 'nivel' || ev.t === 'prisma') {
        const mudancas = ev.niveis ?? { [ev.cor]: ev.nivel };
        const subiram = Object.keys(mudancas).filter(cor => mudancas[cor] > niveis[cor]);
        Object.assign(niveis, mudancas);
        desenharTurma();
        const [ox, oy] = ultimaPos;
        tocarFx('magia', ox, oy, { escala: 2.0, quadroMs: 36 });
        if (ev.t === 'prisma') etiqueta(ev.motivo === 'trevo' ? 'Trevo extra! +1 nível em tudo' : (subiram.length ? `Turma toda +${ev.passos}!` : 'Turma no nível máximo!'));
        else etiqueta(`${TURMA[ev.cor]} +${ev.passos} · nível ${ev.nivel + 1}`, COR_HEX[ev.cor]);
        tocar.tom([[660, 0], [880, .08], [1175, .16], [1568, .26]], { onda: 'sine', dura: .25, volume: .08 });
        // Pequena antecipação antes dos raios saírem voando até cada gema (igual ao vídeo 0:59!)
        await espera(300);
        const alvos = [...pecas.entries()].filter(([, pedra]) => subiram.includes(pedra.dataset.cor));
        alvos.sort((a, b) => {
          const [ax, ay] = a[0].split(',').map(Number), [bx, by] = b[0].split(',').map(Number);
          return Math.hypot(ax - ox, ay - oy) - Math.hypot(bx - ox, by - oy);
        });
        alvos.forEach(([k, pedra], idx) => {
          const [gx, gy] = k.split(',').map(Number);
          const corAlvo = COR_HEX[pedra.dataset.cor];
          setTimeout(() => {
            if (!pedra.isConnected) return;
            voarRaioNivel(ox, oy, gx, gy, corAlvo).then(() => {
              if (!pedra.isConnected) return;
              gravarNivel(pedra, niveis[pedra.dataset.cor], true);
              tocarFx('brilho', gx, gy, { escala: 1.25, quadroMs: 28 });
            });
          }, tempo(idx * 65));
        });
        await espera(Math.min(1350, 560 + alvos.length * 65));
      } else if (ev.t === 'bau') {
        mostrarMedidor(0, ev.baus);
        const icone = $(`.comilanca-baus .cml-svg:nth-child(${ev.baus})`);
        if (icone) animar(icone, [{ scale: 1 }, { scale: 1.45, offset: .45 }, { scale: 1.08 }], { duration: tempo(440), easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
        etiqueta(ev.motivo === 'trevo' ? 'Trevo extra! +1 Baú' : `Baú ${ev.baus}/${MAX_BAUS} pronto!`, '#f5c34b');
        tocar.tom([[587, 0], [784, .08], [1175, .16]], { onda: 'triangle', dura: .22, volume: .08 });
        await espera(340);
      } else if (ev.t === 'abrir') {
        // Baú abre no topo e dispara projéteis dourados um por um até cada casa da grade!
        await encerrarPegada();
        limparTrilha();
        mostrarMedidor(null, 0, ev.baus || 1);
        etiqueta(ev.baus > 1 ? `${ev.baus} baús abertos!` : 'Baú aberto!', '#f5c34b');
        tocar.tom([[523, 0], [659, .07], [784, .14], [1047, .22]], { onda: 'triangle', dura: .26, volume: .08 });
        await espera(420);
        for (const [idx, [x, y, simbolo]] of ev.casas.entries()) {
          tocar.tom([[659 + idx * 90, 0]], { onda: 'sine', dura: .12, volume: .055 });
          voarDoBau(x, y).then(umaVez(() => {
            trocarPeca(x, y, simbolo);
            tocarFx('magia', x, y, { escala: 1.9, quadroMs: 36 });
          }));
          await espera(300);
        }
        await espera(720);
        acertarPendentes();
        mostrarMedidor(null, 0, 0);
      } else if (ev.t === 'transformar') {
        // Cogumelo: onda verde/mágica pintando casa por casa por distância com calma legível.
        limparTrilha();
        apagarCaminho();
        const [ox, oy] = ev.origem ?? ultimaPos;
        if (ev.motivo === 'urubu') etiqueta('🍄 Cogumelo do Urubu!', '#ffd45c');
        tocarFx('cogumelo', ox, oy, { escala: 2.3, quadroMs: 42 });
        await espera(280);
        const ordenadas = [...ev.casas].sort((a, b) => Math.hypot(a[0] - ox, a[1] - oy) - Math.hypot(b[0] - ox, b[1] - oy));
        ordenadas.forEach(([x, y, simbolo], idx) => {
          setTimeout(umaVez(() => {
            trocarPeca(x, y, simbolo, true);
            faiscas(x, y, COR_HEX[simbolo.cor] || '#f5c34b', 4);
            tocarFx(simbolo.cor || 'cogumelo', x, y, { escala: 1.45, quadroMs: 34 });
            const f = PENTATONICA[Math.min(idx, PENTATONICA.length - 1)];
            tocar.tom([[f, 0]], { onda: 'triangle', dura: .08, volume: .05 });
          }), tempo(idx * 65));
        });
        await espera(620 + ordenadas.length * 65);
        acertarPendentes();
        if (ev.motivo === 'urubu') acenderCaminhoUrubu(r.eventos, iEv + 1, null);
      } else if (ev.t === 'pipoca') {
        await espera(200);
        ev.casas.forEach(([x, y], idx) => {
          setTimeout(umaVez(() => {
            trocarPeca(x, y, { t: 'ponte' });
            tocarFx('brilho', x, y, { escala: 1.2, quadroMs: 30 });
            if (idx % 2 === 0) tocar.tom([[780 + (idx % 6) * 55, 0]], { onda: 'square', dura: .04, volume: .025 });
          }), tempo(idx * 50));
        });
        await espera(580 + ev.casas.length * 46);
        acertarPendentes();
      } else if (ev.t === 'atravessar') {
        if (amigoColetando !== null && ev.amigo !== amigoColetando) await encerrarPegada();
        pontesSeguidas++;
        const elPonte = amigosEl[ev.amigo];
        andar(elPonte, ev, true);
        if (elPonte) {
          animar(elPonte.querySelector('.rosto'), [
            { transform: 'translateY(0) scale(1)' },
            { transform: 'translateY(-38%) scale(1.12, .9)', offset: .45 },
            { transform: 'translateY(0) scale(1)', offset: 1 },
          ], { duration: tempo(210), easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        }
        tirarPeca(ev.para[0], ev.para[1]);
        faiscas(...ev.para, '#fff4c2', 4);
        tocarFx('brilho', ...ev.para, { escala: 1.25, quadroMs: 30 });
        const pitchPop = Math.min(1480, 540 + pontesSeguidas * 95);
        tocar.tom([[pitchPop, 0], [pitchPop * 1.25, .045]], { onda: 'sine', dura: .07, volume: .055 });
        await espera(Math.max(150, RITMO.comer * .76 - (pontesSeguidas - 1) * 20));
      } else if (ev.t === 'espantar') {
        await encerrarPegada();
        limparTrilha();
        espantalhosArmados = Math.max(0, espantalhosArmados - 1);
        mostrarArmados({ trevos, bombas: bombasArmadas, espantalhos: espantalhosArmados });
        etiqueta('Espantalho! A turma voou', '#f5c34b');
        tocar.tom([[440, 0], [330, .08], [262, .16]], { onda: 'triangle', dura: .2, volume: .07 });
        await realocar(ev.amigos, 'vento');
      } else if (ev.t === 'explodir') {
        await encerrarPegada();
        limparTrilha();
        bombasArmadas = Math.max(0, bombasArmadas - 1);
        mostrarArmados({ trevos, bombas: bombasArmadas, espantalhos: espantalhosArmados });
        const [cx, cy] = ev.centro ?? ultimaPos;
        // Antecipação: bomba aparece no ponto e pulsa 2× antes do BOOOM!
        if (!reduzido()) {
          const av = document.createElement('div');
          av.className = 'cml-bomba-aviso';
          [av.style.left, av.style.top] = centro(cx, cy);
          av.innerHTML = usar('bomba');
          grade.append(av);
          tocar.tom([[520, 0], [680, .14]], { onda: 'square', dura: .08, volume: .04 });
          animar(av, [
            { transform: 'translate(-50%, -50%) scale(.75)' },
            { transform: 'translate(-50%, -50%) scale(1.3)', offset: .45 },
            { transform: 'translate(-50%, -50%) scale(1.05)', offset: .7 },
            { transform: 'translate(-50%, -50%) scale(1.55)' },
          ], { duration: tempo(360), easing: 'ease-in' });
          await espera(360);
          av.remove();
        }
        tocar('bater', 0, .6);
        animar(caixa, [
          { transform: 'translate(0, 0)' },
          { transform: 'translate(-10px, 6px) rotate(-.8deg)' },
          { transform: 'translate(9px, -7px) rotate(.8deg)' },
          { transform: 'translate(-7px, 5px)' },
          { transform: 'translate(5px, -4px)' },
          { transform: 'translate(0, 0)' },
        ], { duration: 450, easing: 'ease-out' });
        grade.classList.add('clarao'); setTimeout(() => grade.classList.remove('clarao'), 240);
        tocarFx('explosao', cx, cy, { escala: 3.3, quadroMs: 42 });
        tocarFx('fogo', cx, cy, { escala: 2.5, quadroMs: 46 });
        for (const [x, y] of ev.removidas) {
          tocarFx('poeira', x, y, { escala: 1.45, quadroMs: 36 });
          tirarPeca(x, y);
        }
        // Onda de choque radial: peças sobreviventes dão um pulo de susto pelo impacto da bomba.
        if (!reduzido()) {
          for (const [k, elP] of pecas.entries()) {
            const [px, py] = k.split(',').map(Number);
            const dist = Math.hypot(px - cx, py - cy);
            if (dist < .5) continue;
            const dx = ((px - cx) / dist) * 9, dy = ((py - cy) / dist) * 9;
            animar(elP, [
              { transform: `translate(calc(${px} * 100%), calc(${py} * 100%)) scale(1)` },
              { transform: `translate(calc(${px} * 100% + ${dx}px), calc(${py} * 100% + ${dy}px)) scale(1.12)`, offset: .4 },
              { transform: `translate(calc(${px} * 100%), calc(${py} * 100%)) scale(1)` },
            ], { duration: tempo(280), delay: tempo(dist * 36), easing: 'ease-out' });
          }
        }
        if (ev.lado !== lado) {
          mudarLado(ev.lado);
          if (ev.trilhos) desenharTrilhos(ev.trilhos, true);
          animar(grade, [{ scale: .94 }, { scale: 1.03, offset: .6 }, { scale: 1 }], { duration: tempo(340), easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
          etiqueta(`Bomba! Grade ${ev.lado}×${ev.lado}`, '#ff9442');
        } else etiqueta('Bomba!', '#ff9442');
        await espera(RITMO.destaque * .65);
        await realocar(ev.amigos, 'poeira');
      } else if (ev.t === 'briga') {
        await encerrarPegada();
        limparTrilha();
        const participantes = ev.participantes ?? amigosEl.map((_, i) => i);
        const origem = ev.origem ?? participantes.map(i => [
          Number(amigosEl[i]?.style.getPropertyValue('--x')) || 0,
          Number(amigosEl[i]?.style.getPropertyValue('--y')) || 0,
        ]);
        const caminho = ev.caminho?.length ? ev.caminho : (ev.area?.length ? ev.area : origem);
        const cxB = origem.reduce((s, [x]) => s + x, 0) / origem.length;
        const cyB = origem.reduce((s, [, y]) => s + y, 0) / origem.length;
        // Balões aparecem exatamente em cima dos pássaros grudados, nunca no meio das gemas!
        tocar.tom([[440, 0]], { onda: 'triangle', dura: .1, volume: .05 });
        await mostrarBalao(cxB, cyB, '?', 340);
        tocar.tom([[330, 0], [294, .09]], { onda: 'triangle', dura: .11, volume: .055 });
        await mostrarBalao(cxB, cyB, '!#%?!', 420);
        etiqueta('Briga!', '#e8dcc4');
        tocar.tom([[220, 0], [196, .06], [247, .12], [196, .18]], { onda: 'square', dura: .07, volume: .04 });
        const [sx, sy] = caminho[0];
        for (const i of participantes) {
          const el = amigosEl[i];
          if (!el) continue;
          posicionar(el, sx, sy);
          sumirAmigo(el, .45, 200);
        }
        await espera(200);
        const nuvem = document.createElement('div');
        nuvem.className = 'cml-nuvem-briga';
        nuvem.setAttribute('aria-hidden', 'true');
        nuvem.innerHTML = `<span class="cml-nuvem-halo"></span>${usar('briga', 'cml-nuvem-icone')}`;
        posicionar(nuvem, sx, sy);
        grade.append(nuvem);
        const coletadosPorPasso = new Map();
        const coletadosRestantes = [];
        for (const c of ev.coletados || []) {
          if (c.passo != null) {
            if (!coletadosPorPasso.has(c.passo)) coletadosPorPasso.set(c.passo, []);
            coletadosPorPasso.get(c.passo).push(c);
          } else coletadosRestantes.push(c);
        }
        let ganhoBriga = 0;
        const recolherNaBriga = c => {
          tirarPeca(...c.para);
          tocarFx('brilho', ...c.para, { escala: 1.45, quadroMs: 30 });
          if (c.medidor != null) mostrarMedidor(c.medidor, c.baus);
          if (c.valor) {
            ganhoBriga = Math.round((ganhoBriga + c.valor) * 100) / 100;
            total = c.total;
            const corPop = c.simbolo?.cor ? COR_CLARA[c.simbolo.cor] : '#fff0a8';
            voar('+' + fmt(c.valor * escalaVisual), ...c.para, corPop);
            pulsarGanho((acumulado + c.total) * escalaVisual);
            if (c.simbolo?.t === 'moeda') tocar('fichas', 0, .4);
            else tocar.tom([[520 + Math.min(480, (c.medidor || 0) * 20), 0]], { onda: 'triangle', dura: .08, volume: .045 });
          }
          if (c.simbolo.t === 'trevo') {
            trevos++;
            if (emBonus) {
              etiqueta('+1 giro grátis!', '#6ee67c');
              aoGanharGiro?.(1);
            } else {
              mostrarArmados({ trevos, bombas: bombasArmadas, espantalhos: espantalhosArmados });
              etiqueta(`Trevos · ${trevos}/3`, '#6ee67c');
            }
          }
          if (c.simbolo.t === 'bomba') { bombasArmadas++; mostrarArmados({ trevos, bombas: bombasArmadas, espantalhos: espantalhosArmados }); etiqueta('Bomba armada!', '#ff8040'); }
          if (c.simbolo.t === 'espantalho') { espantalhosArmados++; mostrarArmados({ trevos, bombas: bombasArmadas, espantalhos: espantalhosArmados }); etiqueta('Espantalho armado!', '#f5c34b'); }
        };
        for (let idx = 0; idx < caminho.length; idx++) {
          const [px, py] = caminho[idx];
          posicionar(nuvem, px, py);
          tocarFx('poeira', px, py, { escala: 1.75, quadroMs: 28 });
          if (idx % 2 === 0) tocar.tom([[190 + (idx % 3) * 35, 0]], { onda: 'square', dura: .055, volume: .035 });
          const elPeca = pecas.get(`${px},${py}`);
          if (elPeca && (elPeca.classList.contains('gema') || elPeca.classList.contains('ponte'))) tirarPeca(px, py);
          for (const c of coletadosPorPasso.get(idx) || []) recolherNaBriga(c);
          await espera(165);
        }
        for (const c of coletadosRestantes) recolherNaBriga(c);
        if (ev.coletados?.length) { total = ev.total; pulsarGanho(acumulado + ev.total); }
        const [fxEnd, fyEnd] = caminho.at(-1);
        tocarFx('poeira', fxEnd, fyEnd, { escala: 2.2, quadroMs: 32 });
        nuvem.remove();
        await realocar(ev.amigos, 'poeira', participantes, true);
        if (jogada && ganhoBriga / jogada.aposta >= FAIXAS[0][0]) {
          // Na briga o prêmio é de todos: a arte é de um dos participantes, sorteado.
          await celebrar(ganhoBriga, jogada.aposta, { meio: true, cor: CORES[participantes[Math.floor(Math.random() * participantes.length)]] });
        }
      } else if (ev.t === 'trocar') {
        await encerrarPegada();
        limparTrilha();
        const [i, j] = ev.amigos.map(k => amigosEl[k]);
        const [p0, p1] = ev.posicoes;
        const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2;
        tocar.tom([[587, 0], [440, .1], [659, .2]], { onda: 'triangle', dura: .15, volume: .065 });
        await mostrarBalao(mx, my, '⇄', 480);
        const pularArco = (el, de, para, arcoY) => {
          el.classList.add('trocando', 'sem-transicao');
          posicionar(el, ...para);
          if (reduzido()) return;
          const midX = (de[0] + para[0]) / 2, midY = (de[1] + para[1]) / 2 + arcoY;
          animar(el, [
            { transform: `translate(calc(${de[0]} * 100%), calc(${de[1]} * 100%)) scale(1)` },
            { transform: `translate(calc(${midX} * 100%), calc(${midY} * 100%)) scale(1.14)`, offset: .5 },
            { transform: `translate(calc(${para[0]} * 100%), calc(${para[1]} * 100%)) scale(1)` },
          ], { duration: tempo(520), easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        };
        pularArco(i, p1, p0, -0.46);
        pularArco(j, p0, p1, 0.32);
        tocarFx('brilho', ...p0, { escala: 1.25, quadroMs: 30 });
        tocarFx('brilho', ...p1, { escala: 1.25, quadroMs: 30 });
        await espera(760);
        for (const el of [i, j]) el.classList.remove('trocando', 'sem-transicao');
        atualizarIndicadorTrilhos();
      } else if (ev.t === 'avalanche') {
        await encerrarPegada();
        limparTrilha();
        corrente = 0;
        desenharGrade(ev.grade, ev.novas);
        atualizarIndicadorTrilhos();
        somQueda(ev.novas.length);
        await espera(trevos === 2 && !emBonus ? RITMO.avalanche * 1.28 : RITMO.avalanche);
      } else if (ev.t === 'trem_bloqueado') {
        if (!pulandoSync()) {
          const [tx, ty] = ev.para;
          const trEl = grade.querySelector(`.cml-trilho.${tx === 0 ? 'esq' : 'dir'}[data-trilho-idx="${trilhoEm(ev.para)?.idx}"]`);
          if (trEl) { trEl.classList.remove('bloqueado'); void trEl.offsetWidth; trEl.classList.add('bloqueado'); setTimeout(() => trEl.classList.remove('bloqueado'), 550); }
          const b = document.createElement('span');
          b.className = 'cml-trilho-badge bloqueado';
          b.style.setProperty('--x', tx); b.style.setProperty('--y', ty);
          b.textContent = '✕ Bloqueado';
          grade.append(b);
          setTimeout(() => b.remove(), 620);
        }
      } else if (ev.t === 'trem') {
        // Sai do túnel, o amigo sobe, dá a volta por dentro da moldura e desce no túnel do outro lado.
        const elA = amigosEl[ev.amigo], corNomeA = CORES[ev.amigo];
        const daEsq = ev.de[0] === 0;
        const qtdEsp = (ev.especiais || []).length;
        if (pulandoSync()) {
          await espera(2710); // o que a viagem inteira leva
          for (const [sx, sy, simb] of ev.especiais || []) trocarPeca(sx, sy, simb, false);
          if (elA) { elA.classList.add('sem-transicao'); posicionar(elA, ev.para[0], ev.para[1]); void elA.offsetWidth; elA.classList.remove('sem-transicao'); elA.style.opacity = '1'; }
          if (ev.chegada) {
            const ck = ev.para.join(','), pc = pecas.get(ck);
            if (pc) { pecas.delete(ck); pc.remove(); }
            mostrarMedidor(ev.chegada.medidor, ev.chegada.baus);
            guardarEspecial(ev.chegada.simbolo);
            if (ev.chegada.simbolo.t === 'chave') setEstadoGaiola('armada');
            if (ev.chegada.valor) { total = ev.chegada.total; definirGanho((acumulado + ev.chegada.total) * escalaVisual, true); }
          }
          usarTrilho(ev.de);
          atualizarIndicadorTrilhos();
          continue;
        }
        etiqueta(qtdEsp >= 2 ? `🚂 Trem da colheita! +${qtdEsp} especiais!` : '🚂 Trem da colheita!', '#ffd45c');
        tocar.tom([[587, 0], [740, .06], [587, .16], [740, .22]], { onda: 'triangle', dura: .28, volume: .085 });
        acenderTuneis(true);
        esconderGanhoAmigo(ev.amigo);
        await espera(160);
        const partida = tremNaEstacao(ev.de);
        await espera(330);
        if (elA) {
          const lx = daEsq ? -1 : 1;
          animar(elA.querySelector('.rosto'), [
            { transform: 'translate(0, 0) scale(1)', opacity: 1 },
            { transform: `translate(${lx * 24}%, -46%) scale(.95)`, opacity: 1, offset: .55 },
            { transform: `translate(${lx * 62}%, -20%) scale(.6)`, opacity: 0 },
          ], { duration: tempo(280), easing: 'cubic-bezier(0.3, 0, 0.5, 1)' });
          await espera(270);
          elA.style.opacity = '0';
        }
        tocar.tom([[660, 0], [880, .06]], { onda: 'triangle', dura: .12, volume: .06 });
        await partida.voltar();
        await atravessar(corNomeA, daEsq, ev.especiais || []);
        const chegada = tremNaEstacao(ev.para);
        await espera(280);
        if (elA) {
          elA.classList.add('sem-transicao');
          elA.classList.toggle('para-esquerda', daEsq);
          posicionar(elA, ev.para[0], ev.para[1]);
          void elA.offsetWidth;
          elA.classList.remove('sem-transicao');
          elA.style.opacity = '1';
          tocarFx('poeira', ev.para[0], ev.para[1], { escala: 1.25, quadroMs: 28 });
          animar(elA.querySelector('.rosto'), [
            { transform: `translate(${daEsq ? 55 : -55}%, -42%) scale(.75, 1.15)` },
            { transform: 'translate(0, 4%) scale(1.12, .88)', offset: .66 },
            { transform: 'translate(0, 0) scale(1)' },
          ], { duration: tempo(300), easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        }
        usarTrilho(ev.de); // já aqui: se uma bomba crescer a grade antes de o trem sair, a casa muda
        chegada.voltar().then(() => {
          acenderTuneis(false);
          atualizarIndicadorTrilhos();
        });
        if (ev.chegada) {
          const ck = ev.para.join(','), pc = pecas.get(ck);
          if (pc) { pecas.delete(ck); pc.remove(); }
          mostrarMedidor(ev.chegada.medidor, ev.chegada.baus);
          guardarEspecial(ev.chegada.simbolo);
          if (ev.chegada.simbolo.t === 'chave') setEstadoGaiola('armada');
          if (ev.chegada.valor) {
            total = ev.chegada.total;
            const multAposta = jogada ? ev.chegada.valor / jogada.aposta : 0;
            voar('+' + fmt(ev.chegada.valor * escalaVisual), ev.para[0], ev.para[1], COR_CLARA[corNomeA], multAposta);
            pulsarGanho((acumulado + ev.chegada.total) * escalaVisual);
          }
        }
        await espera(260);
      } else if (ev.t === 'urubu_solta') {
        await encerrarPegada();
        limparTrilha();
        setEstadoGaiola('aberta');
        caixa.classList.add('modo-urubu');
        tremerCaixa(6, 340);
        tocar.tom([[185, 0], [233, .08], [277, .16], [185, .28]], { onda: 'sawtooth', dura: .34, volume: .06 });
        await mostrarAviso('O Urubu fugiu!', 'Vença o duelo e leve a Recompensa dele', 1350);
        grade.querySelector('.cml-urubu-el')?.remove();
        const uEl = document.createElement('div');
        uEl.className = 'cml-urubu-el';
        uEl.innerHTML = '<div class="rosto"><img src="colheita/urubu.png" alt="" draggable="false"></div><span class="cml-recompensa" hidden></span>';
        posicionar(uEl, ev.x, ev.y);
        grade.append(uEl);
        tocarFx('poeira', ev.x, ev.y, { escala: 1.5, quadroMs: 32 });
        acenderCaminhoUrubu(r.eventos, iEv + 1, null);
        await espera(300);
      } else if (ev.t === 'urubu_cor') {
        const uEl = grade.querySelector('.cml-urubu-el');
        if (uEl) uEl.style.setProperty('--cor-foco', COR_HEX[ev.cor] || '#e8dcc4');
        acenderCaminhoUrubu(r.eventos, iEv + 1, ev.cor);
      } else if (ev.t === 'urubu_anda') {
        const uEl = grade.querySelector('.cml-urubu-el');
        if (uEl) {
          if (ev.de && ev.para[0] !== ev.de[0]) uEl.classList.toggle('para-esquerda', ev.para[0] < ev.de[0]);
          uEl.classList.remove('pulando'); void uEl.offsetWidth; uEl.classList.add('pulando');
          posicionar(uEl, ev.para[0], ev.para[1]);
          if (ev.recompensa > 0) mostrarRecompensa(uEl, ev.recompensa);
        }
        const chave = ev.para.join(','), p = pecas.get(chave);
        if (p) { pecas.delete(chave); p.remove(); }
        acenderCaminhoUrubu(r.eventos, iEv + 1, ev.simbolo?.cor || null);
        mostrarMedidor(ev.medidor, ev.baus);
        guardarEspecial(ev.simbolo);
        if (ev.valor) {
          total = ev.total;
          const multAposta = jogada ? ev.valor / jogada.aposta : 0;
          const corPop = ev.simbolo?.cor ? COR_CLARA[ev.simbolo.cor] : '#fff0a8';
          voar('+' + fmt(ev.valor * escalaVisual), ev.para[0], ev.para[1], corPop, multAposta);
          pulsarGanho((acumulado + ev.total) * escalaVisual);
          faiscas(ev.para[0], ev.para[1], COR_HEX[ev.simbolo?.cor] || '#ffd45c', 4);
          tocar.tom([[490 + Math.min(620, (ev.medidor || 0) * 22), 0]], { onda: 'triangle', dura: .1, volume: .06 });
        }
        await espera(255);
      } else if (ev.t === 'urubu_duelo') {
        // Três tempos: os dois se encaram, se batem, e a placa diz quem ganhou.
        apagarCaminho();
        const uEl = grade.querySelector('.cml-urubu-el'), elA = amigosEl[ev.amigo];
        const nomeAmigo = TURMA[CORES[ev.amigo]];
        grade.classList.add('em-duelo');
        uEl?.classList.add('em-foco', 'duelo-tenso');
        elA?.classList.add('em-foco', 'duelo-tenso');
        const olhar = ev.para[0] - ev.de[0];
        if (olhar) { uEl?.classList.toggle('para-esquerda', olhar < 0); elA?.classList.toggle('para-esquerda', olhar > 0); }
        const placa = placaDuelo(CORES[ev.amigo], (ev.de[1] + ev.para[1]) / 2), foto = fotoDuelo(ev.vencedor);
        tocar.tom([[392, 0], [370, .14], [349, .28], [294, .44]], { onda: 'triangle', dura: .52, volume: .07 });
        await espera(740);
        uEl?.classList.remove('duelo-tenso');
        elA?.classList.remove('duelo-tenso');
        const mx = (ev.de[0] + ev.para[0]) / 2, my = (ev.de[1] + ev.para[1]) / 2;
        tremerCaixa(9, 420);
        grade.classList.add('clarao'); setTimeout(() => grade.classList.remove('clarao'), 180);
        tocarFx('explosao', mx, my, { escala: 2.3, quadroMs: 36 });
        tocarFx('fogo', ev.para[0], ev.para[1], { escala: 1.7, quadroMs: 36 });
        faiscas(mx, my, '#ffd45c', 12);
        tocar.tom([[220, 0], [520, .05], [165, .13], [440, .20]], { onda: 'sawtooth', dura: .32, volume: .08 });
        await espera(460);
        if (ev.vencedor === 'urubu') {
          if (elA) {
            animar(elA.querySelector('.rosto'), [
              { transform: 'scale(1) rotate(0deg)', opacity: 1 },
              { transform: 'translateY(-130%) scale(1.25) rotate(540deg)', opacity: 0 },
            ], { duration: tempo(520), easing: 'cubic-bezier(0.4, 0, 1, 1)' });
            setTimeout(umaVez(() => elA.classList.add('nocauteado')), tempo(460));
          }
          if (uEl) {
            posicionar(uEl, ev.para[0], ev.para[1]);
            if (ev.recompensa > 0) mostrarRecompensa(uEl, ev.recompensa, ev.multRecompensa, 'turbinou');
          }
          placa.resultado('Urubu venceu', ev.derrotados >= 4 ? 'Derrubou a turma toda!' : `Derrubou ${ev.derrotados} de 4`, 0);
          tocar.tom([[440, 0], [554, .08], [659, .16]], { onda: 'square', dura: .24, volume: .065 });
        } else {
          if (uEl) {
            uEl.querySelector('.cml-recompensa').hidden = true;
            animar(uEl.querySelector('.rosto'), [
              { transform: 'scale(1) rotate(0deg)', opacity: 1 },
              { transform: 'translateY(-150%) scale(.7) rotate(-540deg)', opacity: 0 },
            ], { duration: tempo(540), easing: 'cubic-bezier(0.4, 0, 1, 1)' });
          }
          if (elA) {
            animar(elA.querySelector('.rosto'), [
              { transform: 'scale(1)' }, { transform: 'translateY(-28%) scale(1.2)', offset: .45 }, { transform: 'scale(1)' },
            ], { duration: tempo(420), easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
          }
          if (ev.recompensa > 0) {
            total = ev.total;
            const multAposta = jogada ? ev.recompensa / jogada.aposta : 0;
            faiscas(ev.de[0], ev.de[1], '#ffd45c', 16);
            voar('+' + fmt(ev.recompensa * escalaVisual), ev.de[0], ev.de[1], '#ffd45c', Math.max(multAposta, 3));
            pulsarGanho((acumulado + ev.total) * escalaVisual);
            placa.resultado(`${nomeAmigo} venceu`, `Recompensa de ${fmt(ev.recompensa * escalaVisual)}`, 1);
            tocar.tom([[523, 0], [659, .07], [784, .14], [1047, .22], [1319, .30]], { onda: 'triangle', dura: .38, volume: .09 });
          } else {
            placa.resultado(`${nomeAmigo} venceu`, 'O Urubu voltou pra gaiola', 1);
            tocar.tom([[523, 0], [659, .08], [784, .16], [1047, .24]], { onda: 'triangle', dura: .32, volume: .075 });
          }
        }
        await espera(ev.vencedor === 'amigo' && ev.recompensa > 0 ? 900 : 700);
        uEl?.classList.remove('em-foco');
        elA?.classList.remove('em-foco');
        placa.sair();
        await foto(ev.vencedor === 'urubu' ? 'Urubu venceu' : `${nomeAmigo} venceu`, ev.vencedor === 'urubu' ? `${nomeAmigo} caiu · ${ev.derrotados} de 4` : 'O Urubu já era');
        acertarPendentes();
        grade.classList.remove('em-duelo');
      } else if (ev.t === 'urubu_fim') {
        apagarCaminho();
        grade.querySelector('.cml-urubu-el')?.remove();
        caixa.classList.remove('modo-urubu');
        setEstadoGaiola('preso');
        for (const [idx, rx, ry] of ev.retorno || []) {
          const elA = amigosEl[idx];
          if (elA) {
            elA.classList.remove('nocauteado');
            posicionar(elA, rx, ry);
            tocarFx('poeira', rx, ry, { escala: 1.1, quadroMs: 28 });
          }
        }
        await espera(260);
      } else if (ev.t === 'jogo_moedas') {
        // Clímax garantido (>= 50×): chuva de moedas na tela toda -> coleta crescente com tremor e pitch -> Big Win!
        grade.querySelectorAll('.comilanca-peca').forEach(el => el.remove());
        pecas.clear();
        for (const elA of amigosEl) elA?.classList.remove('nocauteado');
        caixa.classList.add('modo-moedas'); grade.classList.add('clarao');
        setTimeout(() => grade.classList.remove('clarao'), 280);
        tremerCaixa(9, 420);
        tocar.tom([[523, 0], [659, .07], [784, .14], [1047, .22], [1319, .30], [1568, .38]], { onda: 'triangle', dura: .44, volume: .095 });
        await mostrarAviso('Jogo das Moedas!', 'O Urubu derrubou os 4: chove ouro', 1550);
        // 1) Primeiro cai TODA a chuva de moedas no tabuleiro (antecipação visual!)
        const elsMoedas = [];
        for (const [idxM, m] of (ev.moedas || []).entries()) {
          const elM = criarPeca({ t: 'moeda', multiplicador: m.multiplicador }, m.x, m.y, -1.6);
          elM.classList.add('moeda-jogo');
          pecas.set(`${m.x},${m.y}`, elM);
          elsMoedas.push({ el: elM, m });
          tocar.tom([[520 + idxM * 38, 0]], { onda: 'sine', dura: .06, volume: .04 });
          await espera(95);
        }
        await espera(420);
        // 2) Agora coleta da menor pra maior com impacto crescente, tremor e escala musical!
        let somaJogo = 0;
        for (const [idxM, { el: elM, m }] of elsMoedas.entries()) {
          const forte = m.multiplicador >= 25;
          const epica = m.multiplicador >= 50;
          if (epica) {
            grade.classList.add('clarao');
            setTimeout(() => grade.classList.remove('clarao'), 140);
          }
          tremerCaixa(epica ? 8 : forte ? 5 : 3, epica ? 260 : 160);
          tocarFx(epica ? 'fogo' : 'brilho', m.x, m.y, { escala: epica ? 2.2 : 1.6, quadroMs: 34 });
          faiscas(m.x, m.y, epica ? '#fff4a3' : '#ffd45c', epica ? 14 : 8);
          elM.remove();
          pecas.delete(`${m.x},${m.y}`);
          somaJogo += m.valor;
          voar('+' + fmt(m.valor * escalaVisual), m.x, m.y, epica ? '#fff8b0' : '#ffd45c', m.multiplicador);
          total = m.total;
          pulsarGanho((acumulado + m.total) * escalaVisual);
          const f = PENTATONICA[Math.min(idxM, PENTATONICA.length - 1)];
          tocar.tom([[f, 0], [f * 1.5, .045]], { onda: epica ? 'square' : 'triangle', dura: .15, volume: .08 });
          await espera(epica ? 360 : forte ? 270 : 200);
        }
        caixa.classList.remove('modo-moedas');
        await espera(240);
        // 3) Comemoração de Big Win / Super Win / COLHEITA! no fechamento do Jogo das Moedas
        if (jogada && somaJogo / jogada.aposta >= FAIXAS[0][0]) {
          await celebrar(somaJogo, jogada.aposta, { meio: true, cor: CORES[Math.floor(Math.random() * CORES.length)] });
        }
        if (ev.amigos) await realocar(ev.amigos, 'vento'); // servidor antigo não manda
      } else if (ev.t === 'fim') {
        await encerrarPegada();
        if (!emBonus && ev.trevos >= 3) {
          atualizarSuspense(false);
          tocar.tom([[523, 0], [659, .1], [784, .2], [1047, .3], [1319, .42]], { dura: .32, volume: .08 });
          tocarFx('magia', lado / 2 - .5, lado / 2 - .5, { escala: 3.4, quadroMs: 44 });
          setTimeout(() => tocarFx('brilho', lado * .25, lado * .3, { escala: 2.2, quadroMs: 40 }), tempo(160));
          setTimeout(() => tocarFx('brilho', lado * .75, lado * .7, { escala: 2.2, quadroMs: 40 }), tempo(280));
          await espera(1100);
          total = ev.ganho;
          $('.comilanca-ganho').textContent = fmt(acumulado + total);
          await mostrarAviso(ev.giros + ' giros grátis', ev.trevos + ' trevos recolhidos', 1800);
        }
      }
    }
    await encerrarPegada();
    esconderTodosGanhosAmigos();
    limparTrilha();
    mostrarArmados();
    return total;
  }

  // ---------- Big Win / Super Win / COLHEITA! ----------
  // Sempre baseado na aposta (nunca no custo da compra do bônus). Dispara por coleta de pássaro!
  function celebrar(premio, baseAposta, { de = 0, meio = false, cor = null } = {}) {
    const alcance = FAIXAS.filter(([m]) => premio / baseAposta >= m);
    if (!alcance.length || !ativo()) return Promise.resolve();
    const valorTexto = v => (meio ? fmt(v) : inteiro(v));
    const nomeFaixa = k => {
      faixa.dataset.nivel = String(k);
      if (ARTE_FAIXA[k]) {
        const img = document.createElement('img');
        img.src = ARTE_FAIXA[k]; img.alt = alcance[k][1]; img.className = 'comilanca-faixa-arte'; img.draggable = false;
        faixa.replaceChildren(img);
      } else faixa.textContent = alcance[k][1];
    };
    const painel = $('.comilanca-vitoria'), faixa = $('.comilanca-faixa'), contador = $('.comilanca-contador');
    const memeBox = $('.comilanca-vitoria-meme'), memeImg = memeBox?.querySelector('img');
    const turmaFesta = $('.cml-vitoria-turma');
    // 5.2: mais lento, começando devagar e acelerando (o dono achou corrido)
    let duracao = (meio ? [0, 2600, 4200, 5800][alcance.length] : [0, 4000, 6200, 8500][alcance.length]) * (turbo ? .5 : 1) * ((auto > 0 || syncAtivo?.autoHost) ? .6 : 1);
    // no giro automático fecha mais rápido, pra não travar a sequência
    let parado = (auto > 0 || syncAtivo?.autoHost) ? 1800 : tempoCheio(meio ? 3000 : 4000);
    if (pulandoSync()) {
      const resta = duracao + parado + 260 - syncAtivo.pular;
      if (syncAtivo.pularAgora || resta < 900) return dormir(duracao + parado + 260);
      // Entrou no meio da comemoração do dono: mostra só o que falta dela, senão passaria na frente.
      syncAtivo.pular = 0;
      duracao = Math.max(400, Math.min(duracao, resta - parado - 260));
      parado = Math.max(0, resta - duracao - 260);
    }
    const comecou = performance.now(), combinado = duracao + parado + 260;
    painel.hidden = false;
    painel.dataset.faixa = '0';
    nomeFaixa(0);
    contador.textContent = valorTexto(de);
    // Com a cor do pássaro, entra a arte do amigo dele (e a música, quando tiver);
    // sem cor ou sem a arte no disco, os 4 pássaros comemoram pulando (estilo Big Win do Pirots 3!).
    let audioMeme = null;
    const m = cor && MEME_COR[cor];
    painel.classList.toggle('com-meme', Boolean(m?.img && memeBox && memeImg));
    if (m?.img && memeBox && memeImg) {
      memeBox.style.setProperty('--cor', COR_HEX[cor]);
      memeImg.onerror = () => { memeBox.hidden = true; painel.classList.remove('com-meme'); if (turmaFesta) turmaFesta.hidden = false; };
      memeImg.src = m.img;
      memeBox.hidden = false;
      // Reinicia o zoom da imagem a cada Big Win pra não ficar congelado no final do 1º.
      memeImg.style.animation = 'none'; void memeImg.offsetWidth; memeImg.style.animation = '';
      animar(memeBox, [{ transform: 'scale(.2) rotate(-14deg)', opacity: 0 }, { transform: 'scale(1.08) rotate(3deg)', opacity: 1, offset: .7 }, { transform: 'scale(1) rotate(0deg)', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      if (turmaFesta) { turmaFesta.innerHTML = CORES.map(c => rosto(c)).join(''); turmaFesta.hidden = true; }
      // pelo mesmo caminho da call: o botão de som da mesa, ensurdecer e o volume da Colheita valem
      if (m.som) audioMeme = tocar.musica(m.som, .6 * lerVolume('musica'));
    } else {
      if (memeBox) memeBox.hidden = true;
      if (turmaFesta) {
        turmaFesta.innerHTML = CORES.map(c => rosto(c)).join('');
        turmaFesta.hidden = false;
      }
    }
    animar(painel.lastElementChild, [{ transform: 'scale(.75)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: .65 }, { transform: 'scale(1)', opacity: 1 }], { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    tocarFx('magia', 0, 0, { destino: painel, pct: ['50%', '48%'], classe: 'cml-fx-vitoria', quadroMs: 40 });
    tocar('pote', 0, .6);
    return new Promise(resolve => {
      const inicio = performance.now();
      let mostrada = 0, ultimoTique = 0, acabou = false;
      const trocar = k => {
        mostrada = k;
        painel.dataset.faixa = String(k);
        nomeFaixa(k);
        animar(faixa, [{ transform: 'scale(1.85) rotate(-6deg)', opacity: 0 }, { transform: 'scale(.94) rotate(2deg)', opacity: 1, offset: .68 }, { transform: 'scale(1) rotate(0deg)', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        animar(caixa, [
          { transform: 'translate(0, 0)' },
          { transform: `translate(${k === 2 ? -10 : -6}px, 5px)` },
          { transform: `translate(${k === 2 ? 10 : 6}px, -5px)` },
          { transform: 'translate(0, 0)' },
        ], { duration: 360, easing: 'ease-out' });
        // A arte do amigo dá um tranco a cada faixa nova.
        if (!memeBox?.hidden) animar(memeBox, [{ transform: 'scale(1)' }, { transform: `scale(${1.08 + k * .04}) rotate(${k % 2 ? 3 : -3}deg)` }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        tocarFx(k === 2 ? 'fogo' : 'explosao', 0, 0, { destino: painel, pct: ['50%', '48%'], classe: 'cml-fx-vitoria', quadroMs: 42 });
        tocarFx('magia', 0, 0, { destino: painel, pct: ['30%', '40%'], classe: 'cml-fx-vitoria', quadroMs: 40 });
        tocarFx('magia', 0, 0, { destino: painel, pct: ['70%', '56%'], classe: 'cml-fx-vitoria', quadroMs: 40 });
        tocar.tom([[523, 0], [659, .08], [784, .16], [1047, .24], ...(k === 2 ? [[1319, .32], [1568, .4]] : [])], { dura: .32, volume: .09 });
      };
      // Terminou de contar: o valor fica na tela até um toque ou alguns segundos.
      const dica = painel.querySelector('small');
      if (dica) dica.textContent = podePular() ? 'Toque pra pular' : 'Sincronizado com o host';
      let fechou = false;
      const fechar = () => {
        if (fechou) return;
        fechou = true;
        clearTimeout(esperaFechar); clearInterval(chuva);
        pular = null;
        audioMeme?.parar(700);
        const a = animar(painel, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-out' });
        setTimeout(() => { painel.hidden = true; if (dica) dica.textContent = podePular() ? 'Toque pra pular' : 'Sincronizado com o host'; anotarAtraso(performance.now() - comecou - combinado); resolve(); }, a ? 260 : 0);
      };
      let esperaFechar = null;
      const fim = () => {
        if (acabou) return;
        acabou = true;
        clearInterval(passo); clearInterval(fogos);
        contador.textContent = valorTexto(premio * escalaVisual);
        if (mostrada < alcance.length - 1) trocar(alcance.length - 1);
        tocar.tom([[784, 0], [988, .1], [1175, .2], [1568, .32]], { dura: .5, volume: .09 });
        animar(contador, [{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        if (dica) dica.textContent = podePular() ? 'Toque pra continuar' : 'Sincronizado com o host';
        pular = fechar;
        esperaFechar = setTimeout(fechar, parado);
      };
      const chuva = setInterval(() => moeda(painel), 90);
      const fogos = setInterval(() => {
        const fx = mostrada === 2 ? (Math.random() < .4 ? 'fogo' : 'magia') : (Math.random() < .5 ? 'brilho' : 'magia');
        tocarFx(fx, 0, 0, {
          destino: painel,
          pct: [`${14 + Math.random() * 72}%`, `${14 + Math.random() * 72}%`],
          classe: 'cml-fx-vitoria',
          quadroMs: 38,
        });
      }, 240);
      // setInterval e não requestAnimationFrame: em segundo plano o rAF para e o giro travaria.
      const passo = setInterval(() => {
        const t = Math.min(1, (performance.now() - inicio) / duracao);
        // começa a 1/4 da velocidade média e termina acelerado
        const v = de + (premio - de) * (.25 * t + .75 * t ** 3);
        contador.textContent = valorTexto(v * escalaVisual);
        const k = alcance.findLastIndex(([m]) => v / baseAposta >= m);
        if (k > mostrada) trocar(k);
        if (performance.now() - ultimoTique > 105) { ultimoTique = performance.now(); tocar.tom([[600 + 560 * t, 0]], { onda: 'square', dura: .04, volume: .025 }); }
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
    const giro = (Math.random() - .5) * 720, queda = 950 + Math.random() * 320;
    m.animate([{ transform: 'translateY(0) rotate(0deg)', opacity: 1 }, { transform: `translateY(${queda * .85}%) rotate(${giro * .85}deg)`, opacity: 1, offset: .85 }, { transform: `translateY(${queda}%) rotate(${giro}deg)`, opacity: 0 }],
      { duration: 1450 + Math.random() * 700, easing: 'cubic-bezier(.45, 0, .9, .55)' }).onfinish = () => m.remove();
  }
  function acionarPularLocal() {
    if (!pular || !podePular()) return;
    pular();
    if (!assistindo && salaAtual?.qtdEspectadores > 0 && jogadaSeqAtiva) {
      socket.emit('comilanca', { acao: 'pular-vitoria', jogadaSeq: jogadaSeqAtiva }, () => {});
    }
  }
  $('.comilanca-vitoria').addEventListener('click', acionarPularLocal);

  function andar(el, ev, pulo = true) {
    if (ev.de && ev.para[0] !== ev.de[0]) el.classList.toggle('para-esquerda', ev.para[0] < ev.de[0]);
    if (pulo) {
      el.classList.remove('pulando'); void el.offsetWidth; el.classList.add('pulando');
    }
    posicionar(el, ...ev.para);
  }

  function criarAmigo(a, idx = 0) {
    const el = document.createElement('div');
    el.className = 'comilanca-amigo';
    el.style.setProperty('--cor', COR_HEX[a.cor]);
    el.innerHTML = `<span class="cml-sombra" aria-hidden="true"></span><div class="rosto" style="animation-delay:${(-idx * .55).toFixed(2)}s">${rosto(a.cor)}</div>`;
    posicionar(el, a.x, a.y);
    grade.append(el);
    return el;
  }

  function montarMesaInicial() {
    mostrarMedidor(0, 0);
    setEstadoGaiola('preso');
    desenharTrilhos([{ esq: [0, 2], dir: [5, 3] }]);
    // Composição fixa: entrar na atividade não sorteia nem reproduz eventos.
    const mesa = ['001230', '2A03B1', '3102M2', '13P103', '2C32D0', '031201'];
    const especiais = { P: { t: 'prisma' }, M: { t: 'moeda', multiplicador: 5 } };
    mesa.forEach((linha, y) => [...linha].forEach((casa, x) => {
      const i = 'ABCD'.indexOf(casa);
      if (i >= 0) amigosEl[i] = criarAmigo({ x, y, cor: CORES[i] }, i);
      else {
        const simbolo = especiais[casa] ?? { t: 'gema', cor: CORES[Number(casa)] };
        pecas.set(x + ',' + y, criarPeca(simbolo, x, y));
      }
    }));
  }

  // Reprodutor unificado: roda tanto giros do próprio jogador quanto transmissões da sala
  // (Espectador, Carona e Vaquinha), mantendo 100% de sincronia de ritmo e Big Win.
  async function reproduzirJogada(r, opts = {}) {
    const {
      apostaBase = aposta(),
      custoBase = apostaBase,
      compra = false,
      remoto = false,
      escala = 1,
      premioExibido = r.premio,
      turboRemoto = null,
      vaquinha = false,
      racha = null,
      hostPremio = null,
      trava = null, // segura o prêmio no contador de coins até a animação acabar
      meuGiro = !remoto || vaquinha, // apostei neste giro: entra nos meus últimos giros
      jogadaSeq = 0,
      autoHost = false,
      offsetInicialMs = 0,
    } = opts;
    const turboAntes = turbo;
    if (turboRemoto != null) {
      turbo = Boolean(turboRemoto);
      grade.classList.toggle('turbo', turbo);
    }
    syncAtivo = {
      remoto: Boolean(remoto || vaquinha),
      autoHost: Boolean(autoHost),
      atraso: 0,
      pularAgora: false,
      // 3% a menos: a tela do dono sempre roda um pouco mais devagar que a soma das esperas.
      pular: offsetInicialMs > 1200 ? offsetInicialMs * .97 : 0,
    };
    rodando = true;
    escalaVisual = escala;
    jogadaSeqAtiva = jogadaSeq || r.jogadaSeq || 0;
    jogada = { aposta: apostaBase, custo: custoBase, compra, vaquinha };
    const hostEl = $('.cml-ganho-host');
    if (hostEl) hostEl.hidden = true;
    desenharControles();
    tocar.precarregar();
    definirGanho(0, true);
    fator = r.jogada.fator || 1;
    desenharTurma();

    let total = await tocarRodada(r.jogada.base, 0);
    const giros = $('.comilanca-giros');
    let totalGirosVisivel = r.jogada.base.eventos.at(-1)?.giros || Math.min(5, r.jogada.bonus.length);
    const FRASES_SAIDEIRA = [
      'Saideira!',
      'Não desistimos ainda!',
      'Nem fudendo!',
      'AH VOCÊ VAI PAGAR!',
      'Isso aí é assalto! Vai de novo!',
      'Os pássaros ficaram putos!',
      'Cadê meu dinheiro?!',
      'A banca tentou roubar, toma +1 giro!',
      'A turma se recusa a sair no prejuízo!',
      'Chama o baú que a virada vem!',
      'Calma, não fecha o app ainda!',
      'Dó de você... toma um baú!',
    ];
    if (r.jogada.bonus.length > 0) {
      iniciarClimaModo(r.jogada.base.eventos[0]?.super ? 'super' : 'bonus');
    }
    for (const [i, rodada] of r.jogada.bonus.entries()) {
      giros.hidden = false;
      if (rodada.saideira) {
        totalGirosVisivel = Math.max(totalGirosVisivel, i + 1);
        if (!reduzido()) { grade.classList.add('foco'); await espera(320); grade.classList.remove('foco'); }
        grade.classList.add('clarao'); setTimeout(() => grade.classList.remove('clarao'), 220);
        tremerCaixa(8, 340);
        tocarFx('magia', lado / 2 - .5, lado / 2 - .5, { escala: 3.1, quadroMs: 40 });
        giros.textContent = `Saideira! · Giro ${i + 1} de ${totalGirosVisivel}`;
        const frase = FRASES_SAIDEIRA[Math.floor(Math.random() * FRASES_SAIDEIRA.length)];
        tocar.tom([[220, 0], [330, .06], [440, .12], [659, .18], [880, .25], [1047, .32]], { onda: 'triangle', dura: .32, volume: .09 });
        await mostrarAviso(frase, 'Saideira · +1 giro grátis com 3 baús prontos!', 1500, 'aviso-saideira');
      } else {
        giros.textContent = `Giro grátis ${i + 1} de ${totalGirosVisivel}`;
        await espera(RITMO.entreGiros);
      }
      total += await tocarRodada(rodada, total, {
        emBonus: true,
        aoGanharGiro: qtd => {
          totalGirosVisivel = Math.min(r.jogada.bonus.length, totalGirosVisivel + qtd);
          giros.textContent = `Giro grátis ${i + 1} de ${totalGirosVisivel}`;
          animar(giros, [{ scale: 1 }, { scale: 1.22, offset: .45 }, { scale: 1 }], { duration: tempo(320), easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
        },
      });
    }
    pararClimaModo();
    atualizarSuspense(false);
    giros.hidden = true;
    if (r.jogada.falha && !pulandoSync()) await bugarGanho(premioExibido);
    definirGanho(premioExibido, true);
    if (hostEl && remoto && hostPremio != null && escala !== 1) {
      hostEl.textContent = `Host: +${inteiro(hostPremio)}`;
      hostEl.hidden = false;
    }
    jogada = null;
    if (r.jogada.bonus.length > 0 && !vaquinha) {
      if (premioExibido >= custoBase) { tocar('fichas', 0, .4); pulsarGanho(); }
      await mostrarAviso(inteiro(premioExibido) + ' coins', `Fim do bônus · ${r.jogada.bonus.length} giros grátis`, 1800);
    } else if (premioExibido >= custoBase && !vaquinha) {
      tocar('fichas', 0, .4);
      pulsarGanho();
    }
    if (vaquinha && Array.isArray(racha)) {
      tocar('fichas', 0, .5);
      pulsarGanho();
      mostrarPlacarRacha(premioExibido, racha);
    }
    trava?.soltar();
    if (r.carteira) novaCarteira(r.carteira);
    else if (carteiraPosGiro && carteiraPosGiro.jogadaSeq === jogadaSeqAtiva) {
      novaCarteira(carteiraPosGiro.carteira);
      carteiraPosGiro = null;
    }
    if (meuGiro) {
      historico.unshift({ premio: premioExibido, custo: custoBase });
      $('.comilanca-historico').innerHTML = historico.slice(0, 14)
        .map(({ premio: v, custo }) => `<span class="${v >= custo ? 'bom' : ''}">${v ? '+' + inteiro(v) : '0'}</span>`).join('');
    }
    if (turboRemoto != null) {
      turbo = turboAntes;
      grade.classList.toggle('turbo', turbo);
    }
    fator = 1;
    escalaVisual = 1;
    syncAtivo = null;
    rodando = false;
    if (!remoto && jogadaSeqAtiva) {
      socket.emit('comilanca', { acao: 'fim-jogada', jogadaSeq: jogadaSeqAtiva }, () => {});
    }
    desenharSocial();
    desenharControles();
    desenharTurma();
    if (filaJogadas.length) {
      const prox = filaJogadas.shift();
      setTimeout(() => processarJogadaRecebida(prox), 120);
    }
    return true;
  }

  // Um giro pago. Devolve true se deu certo (o auto continua) e false se parou.
  async function girar(modo = null, brinde = false) {
    if (rodando || !comConta() || assistindo) return false;
    rodando = true; desenharControles();
    tocar.precarregar();
    const compra = Boolean(modo);
    const pedido = brinde ? { acao: 'presente' } : compra ? { acao: 'comprar', modo, aposta: aposta(), turbo, auto: auto > 0 } : { acao: 'girar', aposta: aposta(), turbo, auto: auto > 0 };
    const trava = prenderCarteira();
    const r = await new Promise(resolve => socket.timeout(8000).emit('comilanca', pedido,
      (erro, x) => resolve(erro ? { erro: 'O servidor não respondeu.' } : x || {})));
    if (brinde) lerPresente(r);
    if (r.erro) {
      showToast(r.erro, 'error'); tocar('bater', 0, .25);
      trava.soltar();
      if (r.carteira) novaCarteira(r.carteira);
      rodando = false; desenharControles();
      return false;
    }
    const ap = aposta();
    const custoJogada = compra ? precoCompra(modo, ap) : ap;
    trava.chegou(r.premio);
    novaCarteira(r.carteira);
    try { return await reproduzirJogada(r, {
      trava,
      apostaBase: ap,
      custoBase: custoJogada,
      compra,
      remoto: false,
      escala: 1,
      premioExibido: r.premio,
      jogadaSeq: r.jogadaSeq || 0,
    }); } finally { trava.soltar(); }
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

  // Volume da Colheita: efeitos e música dos amigos, de 0 a 100% (o botão de som da mesa
  // e ensurdecer continuam calando tudo).
  const caixaSom = $('.comilanca-som'), botaoSom = $('.comilanca-som-botao'), menuSom = $('.comilanca-som-menu');
  function desenharSom() {
    for (const input of menuSom.querySelectorAll('[data-volume]')) {
      const v = Math.round(lerVolume(input.dataset.volume) * 100);
      input.value = String(v);
      input.style.setProperty('--valor', `${v}%`);
      menuSom.querySelector(`[data-volume-valor="${input.dataset.volume}"]`).textContent = `${v}%`;
    }
    caixaSom.classList.toggle('mudo', lerVolume('efeitos') === 0 && lerVolume('musica') === 0);
  }
  function fecharSom() { menuSom.hidden = true; botaoSom.setAttribute('aria-expanded', 'false'); }
  botaoSom.addEventListener('click', () => {
    const abrir = menuSom.hidden;
    menuSom.hidden = !abrir; botaoSom.setAttribute('aria-expanded', String(abrir));
    if (abrir) menuSom.querySelector('input')?.focus();
  });
  menuSom.addEventListener('input', e => {
    const input = e.target.closest('[data-volume]');
    if (!input) return;
    localStorage.setItem(VOLUME[input.dataset.volume], String(Number(input.value) / 100));
    desenharSom();
  });
  // soltou o controle dos efeitos: um tique pra ouvir o volume novo
  menuSom.addEventListener('change', e => { if (e.target.dataset.volume === 'efeitos') tocar('ficha-1', 0, .5); });
  document.addEventListener('click', e => { if (!menuSom.hidden && !e.target.closest('.comilanca-som')) fecharSom(); });
  jogo.addEventListener('keydown', e => { if (e.key === 'Escape' && !menuSom.hidden) { fecharSom(); botaoSom.focus(); } });
  desenharSom();

  // ---------- Botões ----------
  // Compras: o primeiro toque arma (conta o que vem) e o segundo, em até 4 s, compra.
  // Depois o foco sai do botão pra o Espaço (girar) não comprar de novo.
  const menuCompras = $('.comilanca-compras-menu');
  const desarmar = () => { clearTimeout(armado?.timer); armado = null; desenharControles(); };
  menuCompras.addEventListener('click', e => {
    const b = e.target.closest('[data-modo]');
    if (!b || b.disabled) return;
    const modo = b.dataset.modo;
    if (armado?.modo !== modo) {
      clearTimeout(armado?.timer);
      armado = { modo, timer: setTimeout(desarmar, 4000) };
      desenharControles();
      menuCompras.querySelector(`[data-modo="${modo}"]`)?.focus();
      return;
    }
    document.activeElement?.blur(); desarmar(); girar(modo);
  });
  // composedPath: o botão clicado é redesenhado ao armar e sai do documento antes daqui.
  document.addEventListener('click', e => { if (armado && !e.composedPath().includes(menuCompras)) desarmar(); });
  jogo.addEventListener('keydown', e => { if (e.key === 'Escape' && armado) desarmar(); });

  // Quadro da turma: duas páginas, trocadas pelas abas (setas no teclado)
  const abas = [...jogo.querySelectorAll('.comilanca-abas [role="tab"]')];
  function abrirPagina(aba) {
    for (const b of abas) {
      const sim = b === aba;
      b.setAttribute('aria-selected', String(sim)); b.tabIndex = sim ? 0 : -1;
      document.getElementById(b.getAttribute('aria-controls')).hidden = !sim;
    }
  }
  $('.comilanca-abas').addEventListener('click', e => { const b = e.target.closest('[role="tab"]'); if (b) abrirPagina(b); });
  $('.comilanca-abas').addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const b = abas[(abas.indexOf(e.target) + 1) % abas.length]; abrirPagina(b); b.focus();
  });
  // Presente: gira o Bônus na aposta dele (a turma mostra os valores dessa aposta).
  $('.comilanca-presente').addEventListener('click', () => {
    if (rodando || auto > 0 || !presente) return;
    const antes = iAposta; // volta pra aposta de antes: o próximo giro não pode sair caro sem querer
    iAposta = APOSTAS.indexOf(presenteAposta);
    desenharTurma();
    girar('bonus', true).finally(() => { iAposta = antes; desenharTurma(); desenharControles(); });
  });
  $('.comilanca-girar').addEventListener('click', () => {
    if (auto > 0) { auto = 0; desenharControles(); return; }
    girar();
  });
  jogo.addEventListener('click', ev => {
    const b = ev.target.closest('[data-aposta]');
    if (!b || b.disabled) return;
    iAposta = Math.max(0, Math.min(APOSTAS.length - 1, iAposta + Number(b.dataset.aposta)));
    desenharControles(); desenharTurma();
    if (!assistindo && comConta()) socket.emit('comilanca', { acao: 'sala-config', aposta: aposta() }, () => {});
  });
  $('.comilanca-turbo').addEventListener('click', e => {
    turbo = !turbo;
    e.currentTarget.setAttribute('aria-pressed', String(turbo));
    grade.classList.toggle('turbo', turbo);
    if (!assistindo && comConta()) socket.emit('comilanca', { acao: 'sala-config', turbo }, () => {});
  });
  // Espaço: pula a comemoração (sincronizado se host), para o auto ou gira.
  document.addEventListener('keydown', e => {
    if (e.code !== 'Space' || !ativo() || e.target.closest('input, textarea, [contenteditable="true"], button, summary, select')) return;
    e.preventDefault();
    if (pular) acionarPularLocal();
    else if (auto > 0) { auto = 0; desenharControles(); }
    else if (!assistindo) girar();
  });

  // ============================================================================
  // SOCIAL: Ao vivo, Espectador sincronizado, Reações, Carona e Vaquinha
  // ============================================================================
  const escHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Ícones do modo ao vivo (SVG, seguem a cor do texto)
  const ico = d => `<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const OLHO = ico('<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>');
  const CARRO = ico('<path d="M4 16v-3.5l2-5h12l2 5V16z"/><path d="M4 12.5h16"/><circle cx="7.5" cy="17" r="1.8"/><circle cx="16.5" cy="17" r="1.8"/>');
  const TROFEU = ico('<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4c0 3 1 4.5 3.5 4.8M17 6h3c0 3-1 4.5-3.5 4.8M12 14v4M8.5 20h7"/>');
  const PESSOAS = ico('<circle cx="9" cy="8" r="3"/><path d="M3.5 19c0-3.2 2.4-5.2 5.5-5.2s5.5 2 5.5 5.2"/><path d="M15.5 5.3a3 3 0 0 1 0 5.4M17 14.2c2.2.6 3.5 2.4 3.5 4.8"/>');
  const NOMES_MODO_VAQ = { caca: 'Caça ao bônus', pipoca: 'Pipoca', grade: 'Grade 8×8', urubu: 'Fuga do Urubu', bonus: 'Bônus', super: 'Super Bônus' };

  const REACOES = ['🔥', '🙏', '🤑', '💀', '🤡', '👏']; // mesma ordem do colheita/reacoes.png; na rede continua o emoji
  function mostrarReacaoNaTela(emoji, nome) {
    const cam = $('.cml-reacoes-camada');
    if (!cam || reduzido()) return;
    while (cam.childElementCount > 18) cam.firstElementChild?.remove();
    const el = document.createElement('span');
    el.className = 'cml-reacao-voa';
    el.style.left = `${10 + Math.random() * 78}%`;
    el.style.setProperty('--dx', `${Math.round((Math.random() - .5) * 60)}px`);
    const i = REACOES.indexOf(emoji);
    if (i < 0) return;
    el.innerHTML = `<i class="cml-reacao" style="--i:${i}"></i><small>${escHtml(nome)}</small>`;
    cam.append(el);
    setTimeout(() => el.remove(), 1950);
  }

  function iniciarOverlayContagem(segundos) {
    const ov = $('.cml-contagem-overlay'), num = $('.cml-contagem-num');
    if (!ov || !num) return;
    clearInterval(contagemTimer);
    let resta = Math.max(1, Number(segundos) || 3);
    ov.hidden = false;
    num.textContent = String(resta);
    tocar.tom([[587, 0]], { onda: 'triangle', dura: .12, volume: .06 });
    contagemTimer = setInterval(() => {
      resta--;
      if (resta <= 0) {
        clearInterval(contagemTimer);
        contagemTimer = null;
        num.textContent = 'VAI!';
        tocar.tom([[880, 0], [1175, .07]], { onda: 'square', dura: .16, volume: .06 });
        setTimeout(() => { ov.hidden = true; }, 450);
      } else {
        num.textContent = String(resta);
        tocar.tom([[587 + (3 - resta) * 90, 0]], { onda: 'triangle', dura: .12, volume: .06 });
      }
    }, 1000);
  }

  function mostrarPlacarRacha(premioTotal, racha) {
    const ov = $('.cml-racha-overlay');
    if (!ov) return;
    const eu = minhaChave();
    const linhas = racha.map(item => `<li class="${item.chave === eu ? 'eu' : ''}"><span>${escHtml(item.nome)} <small>(${item.pct}% · ${inteiro(item.cota)})</small></span><b>+${inteiro(item.premio)} coins</b></li>`).join('');
    ov.innerHTML = `<div class="cml-racha-caixa"><h4>${TROFEU} Placar do Racha</h4><p class="cml-racha-total">+${inteiro(premioTotal)} coins</p><ul class="cml-racha-lista">${linhas}</ul><button type="button" class="comilanca-btn cml-fechar-racha">Fechar</button></div>`;
    ov.hidden = false;
    ov.querySelector('.cml-fechar-racha')?.addEventListener('click', () => { ov.hidden = true; });
  }

  function desenharSocial() {
    const eu = minhaChave();
    jogo.classList.toggle('assistindo', Boolean(assistindo));
    jogo.classList.toggle('com-vaquinha', Boolean(salaAtual?.vaquinha));
    // 1) Lista "Ao vivo agora"
    const listaEl = $('.cml-salas-lista');
    if (listaEl) {
      const outras = salasAbertas.filter(s => s.hostChave !== eu);
      if (!outras.length) {
        listaEl.innerHTML = '<span class="cml-salas-vazio">Nenhum amigo jogando agora.</span>';
      } else {
        listaEl.innerHTML = outras.map(s => {
          const ativa = assistindo === s.hostChave;
          const tagVaq = s.temVaquinha ? `<span class="cml-chip-tag" title="Vaquinha aberta">${PESSOAS} ${Math.round((s.vaquinha.arrecadado / s.vaquinha.custoTotal) * 100)}%</span>` : '';
          return `<button type="button" class="cml-sala-chip${ativa ? ' ativa' : ''}${s.emGiro ? ' em-giro' : ''}${s.temVaquinha ? ' tem-vaquinha' : ''}" data-entrar-sala="${escHtml(s.hostChave)}" style="--cor:${escHtml(s.cor || '#f5c542')}"><span class="cml-chip-dot"></span><span>${escHtml(s.nome)}</span><span class="cml-chip-meta">ap.${inteiro(s.aposta)}${s.qtdEspectadores ? ` · ${OLHO} ${s.qtdEspectadores}` : ''}</span>${tagVaq}</button>`;
        }).join('');
      }
    }
    // 2) Controles do Host (privacidade, espectadores, vaquinha)
    const pillEsp = $('.cml-espectadores-pill');
    const btnPriv = $('.cml-privacidade-btn');
    const btnVaq = $('.cml-vaquinha-btn');
    if (pillEsp) {
      const qtd = !assistindo ? (salaAtual?.qtdEspectadores || 0) : 0;
      pillEsp.hidden = qtd === 0;
      if (qtd > 0) {
        const nomes = (salaAtual?.espectadores || []).map(e => `${e.nome}${e.carona?.ativo ? ' (carona)' : ''}`).join(', ');
        pillEsp.innerHTML = `${OLHO} ${qtd}${salaAtual?.qtdCaronas ? ` · ${CARRO} ${salaAtual.qtdCaronas}` : ''}`;
        pillEsp.title = `Assistindo agora: ${nomes}`;
      }
    }
    if (btnPriv) {
      btnPriv.hidden = Boolean(assistindo);
      const priv = Boolean(salaAtual?.privada);
      btnPriv.setAttribute('aria-pressed', String(priv));
      btnPriv.textContent = priv ? 'Privado' : 'Sala aberta';
    }
    if (btnVaq) {
      btnVaq.hidden = Boolean(assistindo) || Boolean(salaAtual?.vaquinha) || Boolean(salaAtual?.privada);
    }
    // 3) Barra "Assistindo"
    const barAss = $('.cml-assistindo-bar');
    if (barAss) {
      barAss.hidden = !assistindo;
      if (assistindo && salaAtual) {
        const sub = salaAtual.emGiro && !rodando
          ? 'Já está girando. Você entra no próximo giro.'
          : `Aposta de ${inteiro(salaAtual.aposta)} · ${OLHO} ${salaAtual.qtdEspectadores} · quem pula é quem joga`;
        $('.cml-assistindo-txt').innerHTML = `Assistindo <b>${escHtml(salaAtual.nome)}</b><small>${sub}</small>`;
      }
    }
    // 4) Barra de Torcida (quando assistindo OU quando tem amigos assistindo você)
    const torcida = $('.cml-torcida-bar');
    if (torcida) {
      torcida.hidden = !assistindo && !(salaAtual?.qtdEspectadores > 0);
    }
    // 5) Painel de Carona (Bet Behind)
    const caronaEl = $('.cml-carona-bar');
    if (caronaEl) {
      caronaEl.hidden = !assistindo;
      if (assistindo) {
        const apC = APOSTAS[caronaCfg.iAposta];
        caronaEl.classList.toggle('ativo', caronaCfg.ativo);
        const girosBtns = [null, 5, 10, 25].map(g => `<button type="button" data-carona-giros="${g ?? ''}" aria-pressed="${caronaCfg.girosRestantes === g}">${g == null ? '∞' : g}</button>`).join('');
        caronaEl.innerHTML = `<button type="button" class="cml-carona-toggle${caronaCfg.ativo ? ' ativo' : ''}" data-carona-toggle>${caronaCfg.ativo ? 'Sair da Carona' : 'Ir de Carona'}</button>`
          + `<div class="comilanca-aposta" role="group" aria-label="Aposta da carona"><button type="button" data-carona-aposta="-1" ${caronaCfg.iAposta <= 0 ? 'disabled' : ''}>−</button><output><b>${inteiro(apC)}</b></output><button type="button" data-carona-aposta="1" ${caronaCfg.iAposta >= APOSTAS.length - 1 ? 'disabled' : ''}>+</button></div>`
          + `<label class="cml-carona-check"><input type="checkbox" data-carona-compras ${caronaCfg.acompanharCompras ? 'checked' : ''}> Acompanhar compras</label>`
          + `<div class="cml-carona-giros" role="group" aria-label="Limite de giros">${girosBtns}</div>`
          + `<p class="cml-carona-status">${caronaCfg.ativo ? `<b>Carona armada!</b> Apostando <b>${inteiro(apC)}</b> no próximo giro de ${escHtml(salaAtual?.nome || 'amigo')}${caronaCfg.girosRestantes ? ` (${caronaCfg.girosRestantes} giros restantes)` : ''}.` : 'Aposte junto no mesmo giro do seu amigo com sua própria aposta.'}</p>`;
      }
    }
    // 6) Formulário de abrir Vaquinha (host)
    const formVaq = $('.cml-vaquinha-form');
    if (formVaq) {
      formVaq.hidden = !vaquinhaFormAberta || Boolean(assistindo) || Boolean(salaAtual?.vaquinha);
      if (!formVaq.hidden && !formVaq.dataset.montado) {
        formVaq.dataset.montado = '1';
        const opModos = Object.keys(COMPRAS).map(m => `<option value="${m}" ${m === 'bonus' ? 'selected' : ''}>${NOMES_MODO_VAQ[m] || m} (${COMPRAS[m].preco}×)</option>`).join('');
        const opApostas = APOSTAS.map(a => `<option value="${a}" ${a === aposta() ? 'selected' : ''}>Aposta ${inteiro(a)}</option>`).join('');
        formVaq.innerHTML = `<div class="cml-vaq-topo"><strong>Abrir Vaquinha (Bolão)</strong><small class="cml-vaq-preview"></small></div>`
          + `<div class="cml-vaq-campos"><select data-vaq-modo>${opModos}</select><select data-vaq-aposta>${opApostas}</select><input type="number" min="0" step="5" value="0" placeholder="Sua cota inicial" data-vaq-inicial title="Quanto você já coloca de entrada (múltiplo de 5)"></div>`
          + `<div class="cml-vaq-acoes"><button type="button" class="comilanca-btn primario" data-vaq-criar>Abrir Vaquinha</button><button type="button" class="comilanca-btn" data-vaq-fechar-form>Cancelar</button></div>`;
        const atualizarPrev = () => {
          const m = formVaq.querySelector('[data-vaq-modo]').value;
          const a = Number(formVaq.querySelector('[data-vaq-aposta]').value);
          const tot = precoCompra(m, a);
          formVaq.querySelector('.cml-vaq-preview').textContent = `Meta de ${inteiro(tot)} coins. Gira sozinha quando fechar.`;
          const inp = formVaq.querySelector('[data-vaq-inicial]');
          inp.max = String(tot);
          if (!Number(inp.value)) inp.value = String(Math.min(tot, Math.max(5, Math.floor(tot * 0.25 / 5) * 5)));
        };
        formVaq.onchange = atualizarPrev;
        atualizarPrev();
      }
    }
    // 7) Card de Vaquinha Aberta (host e espectadores)
    const cardVaq = $('.cml-vaquinha-card');
    if (cardVaq) {
      const v = salaAtual?.vaquinha;
      cardVaq.hidden = !v;
      if (v) {
        const pct = Math.min(100, Math.round((v.arrecadado / v.custoTotal) * 100));
        const minhaCota = v.cotas.find(c => c.chave === eu);
        const cotasHtml = v.cotas.length
          ? v.cotas.map(c => `<span class="cml-vaq-cota" style="--cor:${escHtml(c.cor || '#f5c542')}">${escHtml(c.nome)}: <b>${inteiro(c.valor)}</b> (${c.pct}%)</span>`).join('')
          : '<span class="cml-salas-vazio">Nenhuma cota ainda — seja o primeiro a entrar!</span>';
        const q10 = Math.max(5, Math.floor(v.custoTotal * 0.1 / 5) * 5);
        const q25 = Math.max(5, Math.floor(v.custoTotal * 0.25 / 5) * 5);
        const q50 = Math.max(5, Math.floor(v.custoTotal * 0.5 / 5) * 5);
        const acoes = v.disparando
          ? '<span class="cml-chip-tag">100% — Disparando!</span>'
          : [...new Set([q10, q25, q50])].filter(q => q < v.faltam).map(q => `<button type="button" class="comilanca-btn primario" data-vaq-colocar="${q}">+${inteiro(q)}</button>`).join('')
            + `<button type="button" class="comilanca-btn" data-vaq-colocar="${v.faltam}">Completar (${inteiro(v.faltam)})</button>`
            + (minhaCota ? `<button type="button" class="comilanca-btn" data-vaq-sair>Retirar minha cota</button>` : '')
            + (!assistindo ? `<button type="button" class="comilanca-btn perigo" data-vaq-cancelar>Cancelar vaquinha</button>` : '');
        cardVaq.innerHTML = `<div class="cml-vaq-topo"><strong>${PESSOAS} Vaquinha: ${escHtml(NOMES_MODO_VAQ[v.modo] || v.modo)} (aposta ${inteiro(v.aposta)})</strong><small>Faltam ${inteiro(v.faltam)} de ${inteiro(v.custoTotal)} coins</small></div>`
          + `<div class="cml-vaq-barra"><i style="width:${pct}%"></i><span>${inteiro(v.arrecadado)} / ${inteiro(v.custoTotal)} (${pct}%)</span></div>`
          + `<div class="cml-vaq-cotas">${cotasHtml}</div>`
          + `<div class="cml-vaq-acoes">${acoes}</div>`;
      }
    }
  }

  async function sincronizarCarona() {
    if (!assistindo) return;
    const r = await pedirSocial({
      acao: 'carona',
      ativo: caronaCfg.ativo,
      aposta: APOSTAS[caronaCfg.iAposta],
      acompanharCompras: caronaCfg.acompanharCompras,
      girosRestantes: caronaCfg.girosRestantes,
    });
    if (r?.erro) {
      caronaCfg.ativo = false;
      showToast(r.erro, 'error');
      if (r.carteira) novaCarteira(r.carteira);
    }
    desenharSocial();
  }

  function largarFila() { for (const d of filaJogadas.splice(0)) d.trava?.soltar(); }

  async function processarJogadaRecebida(dados) {
    if (!ativo()) return;
    if (dados.hostChave !== (assistindo || minhaChave())) return;
    const eu = minhaChave();
    // O prêmio fica preso já na chegada, mesmo que este giro ainda espere a vez na fila.
    dados.trava ??= prenderCarteira((dados.vaquinha ? dados.racha?.find(x => x.chave === eu)?.premio : dados.caronas?.[eu]?.premio) || 0);
    if (rodando) {
      // Nova jogada do Host chegou antes de terminar a anterior: pula direto a anterior e mantém só a mais recente!
      pularJogada();
      for (const velha of filaJogadas.splice(0)) velha.trava?.soltar();
      filaJogadas.push(dados);
      return;
    }
    const minhaCarona = dados.caronas?.[eu];
    // Voltou pra sala no meio do giro: a carona de antes já saiu no servidor e o giro já está no histórico.
    if (minhaCarona?.saiuSemSaldo && !dados.entrando) {
      caronaCfg.ativo = false;
      showToast('Sua carona parou por falta de coins.', 'error', 3500);
    }
    if (minhaCarona && !minhaCarona.saiuSemSaldo && !dados.entrando) {
      caronaCfg.ativo = Boolean(minhaCarona.ativo);
      caronaCfg.girosRestantes = minhaCarona.girosRestantes ?? null;
    }
    const minhaCotaVaq = dados.vaquinha ? dados.racha?.find(x => x.chave === eu) : null;
    const escala = dados.vaquinha ? 1 : (minhaCarona && !minhaCarona.saiuSemSaldo ? minhaCarona.aposta / dados.apostaHost : 1);
    const premioExibido = dados.vaquinha ? dados.premioHost : (minhaCarona && !minhaCarona.saiuSemSaldo ? minhaCarona.premio : dados.premioHost);
    const custoBase = dados.vaquinha ? (minhaCotaVaq?.cota || dados.custoHost) : (minhaCarona && !minhaCarona.saiuSemSaldo ? minhaCarona.custo : dados.custoHost);
    try { await reproduzirJogada(
      { jogada: dados.jogada, premio: premioExibido, jogadaSeq: dados.jogadaSeq },
      {
        apostaBase: dados.apostaHost,
        custoBase,
        compra: dados.modo !== 'girar',
        remoto: !dados.vaquinha || assistindo != null,
        escala,
        premioExibido,
        turboRemoto: dados.turbo,
        vaquinha: Boolean(dados.vaquinha),
        racha: dados.racha || null,
        hostPremio: dados.premioHost,
        meuGiro: !dados.entrando && Boolean(minhaCotaVaq || (minhaCarona && !minhaCarona.saiuSemSaldo)),
        jogadaSeq: dados.jogadaSeq,
        autoHost: Boolean(dados.autoHost),
        offsetInicialMs: Number(dados.offsetInicialMs || 0),
        trava: dados.trava,
      },
    ); } finally { dados.trava.soltar(); }
  }

  // Cliques na UI Social
  jogo.addEventListener('click', async ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.entrarSala) {
      if (rodando) return showToast('Espere seu giro atual terminar.', 'error');
      auto = 0; fecharAuto();
      const r = await pedirSocial({ acao: 'entrar-sala', hostChave: b.dataset.entrarSala });
      if (r.erro) return showToast(r.erro, 'error');
      if (r.minhaChave) euChave = r.minhaChave;
      assistindo = b.dataset.entrarSala;
      salaAtual = r.sala;
      caronaCfg = { ativo: false, iAposta: Math.max(0, APOSTAS.indexOf(r.sala?.aposta || 10)), acompanharCompras: false, girosRestantes: null };
      vaquinhaFormAberta = false;
      desenharSocial(); desenharControles();
      if (r.ultimaJogada) {
        const offsetInicialMs = Math.max(0, (r.agoraServidor || Date.now()) - (r.ultimaJogada.iniciouEm || Date.now()));
        processarJogadaRecebida({ ...r.ultimaJogada, offsetInicialMs, entrando: true });
      }
      return;
    }
    if (b.classList.contains('cml-sair-sala')) {
      const r = await pedirSocial({ acao: 'sair-sala' });
      if (r?.minhaChave) euChave = r.minhaChave;
      assistindo = null; escalaVisual = 1; largarFila();
      if (r?.sala) salaAtual = r.sala;
      if (Array.isArray(r?.salas)) salasAbertas = r.salas;
      $('.cml-racha-overlay').hidden = true;
      desenharSocial(); desenharControles();
      return;
    }
    if (b.classList.contains('cml-privacidade-btn')) {
      const nova = !salaAtual?.privada;
      const r = await pedirSocial({ acao: 'sala-config', privada: nova });
      if (r?.sala) salaAtual = r.sala;
      showToast(nova ? 'Sala fechada (Privado).' : 'Sala aberta! Amigos já podem assistir.', 'success', 2200);
      desenharSocial();
      return;
    }
    if (b.classList.contains('cml-vaquinha-btn')) {
      vaquinhaFormAberta = !vaquinhaFormAberta;
      if (vaquinhaFormAberta) {
        const f = $('.cml-vaquinha-form');
        if (f) delete f.dataset.montado;
      }
      desenharSocial();
      return;
    }
    if (b.dataset.vaqFecharForm != null) { vaquinhaFormAberta = false; desenharSocial(); return; }
    if (b.dataset.vaqCriar != null) {
      if (vaqOcupada) return;
      const f = $('.cml-vaquinha-form');
      const modo = f.querySelector('[data-vaq-modo]').value;
      const ap = Number(f.querySelector('[data-vaq-aposta]').value);
      const valorInicial = Math.max(0, Math.floor(Number(f.querySelector('[data-vaq-inicial]').value) || 0));
      vaqOcupada = true;
      const r = await pedirSocial({ acao: 'vaquinha-abrir', modo, aposta: ap, valorInicial });
      vaqOcupada = false;
      if (r.erro) return showToast(r.erro, 'error');
      if (r.carteira) novaCarteira(r.carteira);
      if (r.sala) salaAtual = r.sala;
      vaquinhaFormAberta = false;
      showToast('Vaquinha aberta! Compartilhe com os amigos na call.', 'success', 2800);
      desenharSocial();
      return;
    }
    if (b.dataset.vaqColocar != null) {
      if (vaqOcupada) return;
      vaqOcupada = true;
      const r = await pedirSocial({ acao: 'vaquinha-contribuir', hostChave: assistindo || minhaChave(), valor: Number(b.dataset.vaqColocar) });
      vaqOcupada = false;
      if (r.erro) return showToast(r.erro, 'error');
      if (r.carteira) novaCarteira(r.carteira);
      if (r.sala) salaAtual = r.sala;
      desenharSocial();
      return;
    }
    if (b.dataset.vaqSair != null) {
      if (vaqOcupada) return;
      vaqOcupada = true;
      const r = await pedirSocial({ acao: 'vaquinha-sair', hostChave: assistindo || minhaChave() });
      vaqOcupada = false;
      if (r.erro) return showToast(r.erro, 'error');
      if (r.carteira) novaCarteira(r.carteira);
      if (r.sala) salaAtual = r.sala;
      showToast(`Cota de ${inteiro(r.devolvido)} coins devolvida.`, 'success', 2200);
      desenharSocial();
      return;
    }
    if (b.dataset.vaqCancelar != null) {
      if (vaqOcupada) return;
      vaqOcupada = true;
      const r = await pedirSocial({ acao: 'vaquinha-cancelar' });
      vaqOcupada = false;
      if (r.erro) return showToast(r.erro, 'error');
      if (r.carteira) novaCarteira(r.carteira);
      if (r.sala) salaAtual = r.sala;
      desenharSocial();
      return;
    }
    if (b.dataset.reacao) {
      const r = await pedirSocial({ acao: 'reagir', emoji: b.dataset.reacao });
      if (r?.erro) showToast(r.erro, 'error', 1400);
      return;
    }
    if (b.dataset.caronaToggle != null) {
      caronaCfg.ativo = !caronaCfg.ativo;
      await sincronizarCarona();
      return;
    }
    if (b.dataset.caronaAposta) {
      caronaCfg.iAposta = Math.max(0, Math.min(APOSTAS.length - 1, caronaCfg.iAposta + Number(b.dataset.caronaAposta)));
      if (caronaCfg.ativo) await sincronizarCarona();
      else desenharSocial();
      return;
    }
    if (b.dataset.caronaGiros != null) {
      caronaCfg.girosRestantes = b.dataset.caronaGiros ? Number(b.dataset.caronaGiros) : null;
      if (caronaCfg.ativo) await sincronizarCarona();
      else desenharSocial();
    }
  });
  jogo.addEventListener('change', async ev => {
    if (ev.target.matches('[data-carona-compras]')) {
      caronaCfg.acompanharCompras = ev.target.checked;
      if (caronaCfg.ativo) await sincronizarCarona();
      else desenharSocial();
    }
  });

  // Listeners Socket.IO do modo Social
  // A internet caiu: o servidor já fechou a sala e devolveu as cotas. Volta pro próprio jogo.
  socket.on('connect', () => {
    const assistia = assistindo;
    auto = 0; assistindo = null; largarFila(); carteiraPosGiro = null; vaquinhaFormAberta = false; caronaCfg.ativo = false; salaAtual = null;
    clearInterval(contagemTimer); $('.cml-contagem-overlay').hidden = true;
    if (assistia) showToast('A conexão caiu e você voltou pro seu jogo.', 'info', 3200);
    desenharSocial(); desenharControles();
    if (!ativo() || !comConta()) return; // reabrir o jogo já pede a sala de novo
    pedirSocial({ acao: 'ver' }).then(r => {
      if (r?.carteira) novaCarteira(r.carteira);
      if (r?.sala) salaAtual = r.sala;
      if (Array.isArray(r?.salas)) salasAbertas = r.salas;
      desenharSocial(); desenharControles();
    });
  });
  socket.on('comilanca:salas', d => {
    if (Array.isArray(d?.salas)) { salasAbertas = d.salas; if (ativo()) desenharSocial(); }
  });
  socket.on('comilanca:sala', s => {
    if (!s) return;
    if (assistindo === s.hostChave || (!assistindo && s.hostChave === minhaChave())) {
      salaAtual = s;
      if (ativo()) desenharSocial();
    }
  });
  socket.on('comilanca:sala-fechada', d => {
    if (assistindo && d?.hostChave === assistindo) {
      assistindo = null; escalaVisual = 1; largarFila();
      showToast(d.motivo || 'A sala foi encerrada.', 'info', 3200);
      pedirSocial({ acao: 'ver' }).then(r => {
        if (r?.sala) salaAtual = r.sala;
        if (Array.isArray(r?.salas)) salasAbertas = r.salas;
        desenharSocial(); desenharControles();
      });
    }
  });
  socket.on('comilanca:reacao', d => {
    if (ativo() && d?.emoji) mostrarReacaoNaTela(d.emoji, d.nome || '');
  });
  socket.on('comilanca:pular', d => {
    if (ativo() && d?.jogadaSeq === jogadaSeqAtiva && pular) pular();
  });
  socket.on('comilanca:fim-jogada', d => {
    if (ativo() && rodando && syncAtivo?.remoto && d?.hostChave === assistindo && d?.jogadaSeq >= jogadaSeqAtiva) {
      pularJogada();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !ativo() || !rodando || !syncAtivo?.remoto) return;
    if (syncAtivo.atraso > 1500) recuperarAtraso();
  });
  socket.on('comilanca:vaquinha-contagem', d => {
    if (ativo() && d?.hostChave === (assistindo || minhaChave())) iniciarOverlayContagem(d.segundos);
  });
  socket.on('comilanca:vaquinha-cancelada', d => {
    if (ativo() && d?.hostChave === (assistindo || minhaChave())) showToast(d.motivo || 'Vaquinha cancelada.', 'info', 3200);
  });
  socket.on('comilanca:carteira', d => {
    if (d?.carteira) novaCarteira(d.carteira);
  });
  socket.on('comilanca:carteira-pos-giro', d => {
    if (d?.carteira) {
      if (rodando && d.jogadaSeq >= jogadaSeqAtiva) carteiraPosGiro = d; // o saldo só muda quando a animação dele acabar
      else novaCarteira(d.carteira);
    }
  });
  socket.on('comilanca:jogada', dados => { processarJogadaRecebida(dados); });

  desenharTurma(); desenharControles(); desenharSocial();
  const turmaVitoria = $('.cml-vitoria-turma');
  if (turmaVitoria) turmaVitoria.innerHTML = CORES.map(c => rosto(c)).join('');
}
