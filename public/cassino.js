// Seu cassino e sua roça (atividade idle). O servidor (cassino.js) guarda o estado e
// mexe na carteira; aqui o app desenha e usa as mesmas regras (cassino-regras.js) só
// pra mostrar o cofre enchendo e as plantas crescendo entre uma resposta e outra.
import * as R from './cassino-regras.js';
import { criarSons, somDeFicha } from './sons-mesa.js';
import { confirmar } from './confirmar.js';

const { HORA, DIA } = R;
const fmt = n => Math.floor(n).toLocaleString('pt-BR');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Boneco de corpo inteiro (16×24 por quadro, folha de 4×4) pra equipe e visitas.
const corpo = n => `cassino/corpo0${n}.png`;
const corpoSorteado = () => corpo(1 + Math.floor(Math.random() * 3));
// Ícone da loja: o primeiro quadro em 2×, cortando o vazio acima da cabeça.
const iconeCorpo = n => `background-image:url(${corpo(n)});background-size:128px 192px;background-position:4px -6px;background-repeat:no-repeat`;

function fmtTempo(ms) {
  if (ms <= 0) return 'pronto';
  const s = Math.ceil(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.ceil(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
}
// Recorte de uma folha de sprites: coluna, linha, quadro, tamanho da folha e escala.
const folha = (src, col, lin, q, w, h, k) =>
  `background-image:url(${src});background-size:${w * k}px ${h * k}px;background-position:-${col * q * k}px -${lin * q * k}px;background-repeat:no-repeat`;
const iconePlanta = (c, k = 2) => { const [lin, lado] = R.CULTURAS[c].folha; return folha('cassino/plantas.png', lado * 6, lin, 16, 192, 160, k); };
const img = src => `background-image:url(${src})`;
// Ícone de qualquer coisa da fazenda: planta (colheita), feno (ração) ou comida (despensa).
const iconeItem = (k, esc = 1.5) => R.ehCultura(k) ? iconePlanta(k, esc)
  : `${img(k === 'racao' ? 'cassino-local/fazenda/feno-pequeno.png' : `cassino/${R.ITENS[k].icone}.png`)};background-size:contain;background-repeat:no-repeat;background-position:center`;
// "?" que abre a explicação do bar (o amigo achava que a Cozinha caprichada triplicava o bar inteiro)
const BOTAO_AJUDA_BAR = (cls = '') => `<button type="button" class="cassino-ajuda-btn${cls ? ' ' + cls : ''}" data-ajuda-bar aria-label="Como o bar funciona" title="Como o bar funciona">?</button>`;
const LINK_AJUDA_BAR = '<button type="button" class="cassino-link-ajuda" data-ajuda-bar>Como o bar funciona?</button>';
const ICONE_FECHAR = '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const ICONE_RELOGIO = '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const ICONE_GIRAR = '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>';
const CORES_VIZINHO = ['#5865f2', '#23a55a', '#e67e22', '#e91e63', '#00a8fc', '#9b59b6', '#d4a017'];
const ICONE_COIN = '<img class="loja-coin" src="fichas/roxa-1.png" alt="" draggable="false">';
const ABAS_LOJA = {
  cassino: [
    { id: 'maquinas', nome: 'Máquinas' },
    { id: 'predio', nome: 'Prédio' },
    { id: 'equipe', nome: 'Equipe' },
    { id: 'decoracao', nome: 'Decoração' },
    { id: 'estrelas', nome: 'Estrelas' },
  ],
  roca: [
    { id: 'construcoes', nome: 'Construções' },
    { id: 'sementes', nome: 'Sementes' },
    { id: 'bichos', nome: 'Bichos' },
    { id: 'melhorias', nome: 'Melhorias' },
  ],
};

export function configurarCassino({ socket, appState, showToast, serverUrl = '', avatar = null }) {
  const palco = document.querySelector('#mesa-21');
  const titulo = document.querySelector('#titulo-21');
  const raiz = document.querySelector('#jogo-cassino');
  const $ = s => raiz.querySelector(s);
  const status = document.querySelector('.salao-cartao[data-jogo="cassino"] .salao-status');
  const cartao = document.querySelector('.salao-cartao[data-jogo="cassino"]');

  let aba = 'salao';            // qual jogo o salão está mostrando
  let e = null;                 // seu estado (vindo do servidor)
  // Previsão do coin/h (simula as próximas horas): guardada uns segundos pra não refazer a cada desenho.
  const cachePrev = new WeakMap(); // por estado (o seu e o do amigo visitado)
  function prev(x, t) {
    const c = cachePrev.get(x);
    if (c && c.f === x.fichas && Math.abs(t - c.t) < 5000) return c.v;
    const v = R.previsao(x, t);
    cachePrev.set(x, { f: x.fichas, t, v });
    return v;
  }
  let saldo = null;             // carteira
  let diferenca = 0;            // relógio do servidor - relógio daqui
  let teste = false, erroConta = null, temporada = null;
  let cena = 'cassino';
  let visitando = null;         // { chave, nome, estado, ajudouHoje }
  let listaAmigos = null;
  let ultimaSemente = 'milho';
  let lojaAberta = false;
  const abaLoja = { cassino: 'maquinas', roca: 'construcoes' };
  const agora = () => Date.now() + diferenca;
  const ativo = () => !palco.hidden && aba === 'cassino';
  // Sons: os do pacote de cassino (fichas, pote) e notas feitas na hora pra fazenda.
  // Seguem o botão de som da mesa e o ensurdecer, como no 21 e no poker.
  const tocar = criarSons(appState, ativo);
  const SOM = {
    coletar: () => { tocar('pote', 0, .6); tocar.tom([[1568, 0], [2093, .08]], { atraso: 150, volume: .08 }); },
    maquina: () => tocar('fichas', 0, .5), melhorar: () => tocar('fichas', 0, .5),
    contratar: () => tocar('fichas', 0, .5), liberar: () => tocar('fichas', 0, .5),
    legado: () => tocar.tom([[784, 0], [988, .08], [1175, .16], [1568, .24]], { onda: 'sine', dura: .5, volume: .1 }),
    plantar: () => tocar.tom([[196, 0], [262, .05]], { onda: 'sine', dura: .12, volume: .2 }),
    colher: () => tocar.tom([[523, 0], [784, .06]], { dura: .2 }),
    arrancar: () => tocar.tom([[262, 0], [175, .05]], { onda: 'sine', dura: .14, volume: .2 }),
    proxima: () => tocar.tom([[659, 0]], { onda: 'sine', dura: .1, volume: .1 }),
    vender: () => tocar(somDeFicha(), 0, .5), venderMaquina: () => tocar(somDeFicha(), 0, .5), ajudar: () => tocar('fichas', 0, .5),
    decoracao: () => tocar('fichas', 0, .5), removerDecoracao: () => tocar(somDeFicha(), 0, .5),
    girar: () => tocar.tom([[520, 0], [660, .04]], { onda: 'sine', dura: .09, volume: .1 }),
  };
  Object.assign(SOM, { plantarVazios: SOM.plantar, colherTudo: SOM.colher, proximaTodos: SOM.proxima });
  Object.assign(SOM, {
    alimentar: SOM.plantar, recolher: SOM.colher, recolherFabrica: SOM.colher, produzir: SOM.proxima,
    comprarBicho: SOM.maquina, construir: SOM.maquina, venderItem: SOM.vender, atender: SOM.coletar, comprarBarraca: SOM.vender,
    porNaBarraca: SOM.proxima, tirarDaBarraca: SOM.proxima,
    gorjeta: () => { tocar(somDeFicha(), 0, .45); tocar.tom([[1319, 0], [1760, .06]], { atraso: 60, volume: .06 }); },
  });

  // ---------- Conversa com o servidor ----------
  function pedir(acao, extra = {}) {
    return new Promise(resolve => {
      socket.timeout(8000).emit('cassino', { acao, ...extra }, (falha, r) => {
        if (falha) return resolve({ erro: 'O servidor não respondeu.' });
        if (r?.estado) receber(r);
        resolve(r || {});
      });
    });
  }
  function receber(r) {
    e = r.estado; erroConta = null;
    if (r.temporada) temporada = r.temporada;
    avisarFimDaTemporada(r.fimTemporada);
    diferenca = r.agora - Date.now();
    if (r.teste !== teste) { teste = Boolean(r.teste); $('.cassino-teste').hidden = !teste; }
    if (r.carteira) {
      saldo = r.carteira.saldo;
      window.dispatchEvent(new CustomEvent('teletela-carteira', { detail: { carteira: r.carteira, de: 'cassino' } }));
    }
    desenhar();
  }
  window.addEventListener('teletela-carteira', ev => {
    if (ev.detail.de === 'cassino') return;
    saldo = ev.detail.carteira?.saldo ?? saldo;
    if (ativo()) desenharLoja();
  });
  async function acao(nome, extra, ev, rotulo) {
    tocar.precarregar();
    const r = await pedir(nome, extra);
    if (r.erro) { showToast(r.erro, 'error'); tocar('bater', 0, .25); return null; }
    SOM[nome]?.();
    if (rotulo && ev) voar(rotulo(r.resultado || {}), ev.clientX, ev.clientY);
    return r.resultado || {};
  }
  async function ver() {
    const r = await pedir('ver');
    if (r.erro && !r.estado) { erroConta = r.erro; desenhar(); }
  }

  // ---------- Efeitos ----------
  function voar(texto, x, y) {
    if (!texto) return;
    const v = document.createElement('div');
    v.className = 'cassino-voa'; v.textContent = texto;
    v.style.left = `${x}px`; v.style.top = `${y}px`;
    document.body.append(v);
    setTimeout(() => v.remove(), 900);
  }
  const cache = new WeakMap();
  const por = (el, html) => { if (cache.get(el) !== html) { el.innerHTML = html; cache.set(el, html); } };

  // ---------- Desenho ----------
  function desenhar() {
    desenharSalao();
    if (!ativo()) return;
    $('.cassino-sem-conta').hidden = !erroConta;
    $('.cassino-jogo').hidden = Boolean(erroConta) || !e;
    if (erroConta) { $('.cassino-sem-conta p').textContent = erroConta; return; }
    if (!e) return;
    R.avancar(e, agora());
    if (visitando) R.avancar(visitando.estado, agora());
    desenharTopo(); desenharLoja();
    if (cena === 'cassino') desenharCassino();
    else if (cena === 'roca') desenharRoca();
    else desenharAmigos();
  }

  // Cartão do salão: quanto tem no cofre (dourado quando encheu).
  function desenharSalao() {
    if (!status) return;
    if (!e) { status.textContent = 'Rende coins até com o app fechado'; return; }
    R.avancar(e, agora());
    const taxa = R.taxaHora(e, agora()), cheio = taxa > 0 && e.cofre >= taxa * R.cofreHoras(e) - 0.01;
    status.textContent = !taxa ? 'Compre a primeira máquina' : cheio ? 'Cofre cheio! Venha coletar' : `${fmt(e.cofre)} no cofre · ${fmt(prev(e, agora()).total)}/h`;
    cartao.dataset.vivo = taxa ? '1' : '';
    cartao.classList.toggle('chamando', cheio);
    cartao.setAttribute('aria-label', 'Seu cassino. ' + status.textContent);
  }

  // A temporada é a mesma pra todo mundo e acaba às 03h de Brasília (servidor, cassino.js).
  function quantoFalta(ms) {
    const dias = Math.floor(ms / R.DIA), horas = Math.ceil(ms / R.HORA);
    if (ms <= 0) return 'acabando';
    if (dias >= 2) return `acaba em ${dias} dias`;
    if (dias === 1) return 'acaba amanhã';
    return horas <= 1 ? 'acaba em menos de 1 h' : `acaba em ${horas} h`;
  }
  // Aviso de fim de temporada, uma vez por temporada (guardado neste aparelho).
  function avisarFimDaTemporada(fim) {
    if (!fim) return;
    const chave = 'teletela-cassino-fim-visto';
    let visto = null;
    try { visto = localStorage.getItem(chave); } catch {}
    if (visto === String(fim.numero)) return;
    try { localStorage.setItem(chave, String(fim.numero)); } catch {}
    showToast(`A temporada ${fim.numero} acabou: você juntou ${fmt(fim.ganho)} coins e ganhou ★ ${fim.novas}. Seu cassino e sua fazenda recomeçaram, e a carteira voltou pra 5.000.`, 'success', 12000);
  }

  function desenharTopo() {
    const t = agora(), taxa = R.taxaHora(e, t), horas = R.cofreHoras(e), limite = taxa * horas;
    const pct = limite ? Math.min(100, e.cofre / limite * 100) : 0;
    $('.cassino-taxa').textContent = fmt(prev(e, t).total);
    // Selo da inauguração do lado da taxa (criado aqui pra não mexer no HTML da tela)
    let selo = $('.cassino-inaug');
    if (!selo) { selo = document.createElement('span'); selo.className = 'cassino-inaug'; $('.cassino-taxa').parentElement.append(selo); }
    selo.hidden = !R.emInauguracao(e, t);
    if (!selo.hidden) {
      const falta = Math.ceil((e.inauguracao.ate - t) / HORA);
      selo.textContent = `×${R.INAUGURACAO_FATOR}`;
      selo.title = `Inauguração: o cassino rende em dobro por mais ${falta} h`;
    }
    $('.cassino-dia').textContent = temporada ? `Temporada ${temporada.numero} · ${quantoFalta(temporada.fim - t)}`
      : `Dia ${Math.min(R.DIAS_TEMPORADA, R.diaTemporada(e, t))} de ${R.DIAS_TEMPORADA}`;
    $('.cassino-estrelas').textContent = `★ ${e.estrelas}`;
    $('.cassino-cofre-valor').textContent = fmt(e.cofre);
    $('.cassino-barra > div').style.width = `${pct}%`;
    $('.cassino-barra').classList.toggle('cheio', pct >= 99.9);
    $('.cassino-cofre-horas').textContent = `guarda ${horas} h`;
    $('.cassino-coletar').disabled = e.cofre < 1;
    $('.cassino-cofre-dica').textContent = !taxa ? 'Compre um caça-níquel pra começar a produzir.'
      : pct >= 99.9 ? 'Cofre cheio: parou de produzir até você coletar.'
      : `Enche em ${fmtTempo((limite - e.cofre) / taxa * HORA)}.`;
  }

  // ---------- Loja (modal com abas e vitrines pixel art) ----------
  const modoLoja = () => cena === 'roca' ? 'roca' : 'cassino';
  const arteImg = (src, w, h, cls = '') => `<img class="loja-sprite${cls ? ' ' + cls : ''}" src="${src}" width="${w}" height="${h}" alt="" draggable="false">`;
  const arteFolha = (url, col, lin, q, w, h, k) =>
    `<span class="loja-sprite-folha" style="width:${q * k}px;height:${q * k}px;${folha(url, col, lin, q, w, h, k)}"></span>`;
  const arteCorpo = n =>
    `<span class="loja-sprite-folha" style="width:48px;height:72px;background-image:url(${corpo(n)});background-size:192px 288px;background-position:0 0;background-repeat:no-repeat"></span>`;
  const artePlanta = (c, k = 4) => { const [lin, lado] = R.CULTURAS[c].folha; return arteFolha('cassino/plantas.png', lado * 6, lin, 16, 192, 160, k); };

  const ESTRELA_ARTE = '<svg class="loja-estrela-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="#f5c542" stroke="#8a5a00" stroke-width="1.2" d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>';
  const ARTE_LEGADO = {
    fama: ESTRELA_ARTE,
    bar: arteImg('cassino-local/balcao.png', 144, 44),
    canteiros: arteImg('cassino/terra.png', 64, 64),
    cofre: arteImg('cassino-local/saco.png', 36, 90),
    sementes: artePlanta('morango', 4),
    celeiro: arteImg('cassino-local/fazenda/celeiro.png', 84, 96),
  };
  const ICONE_BICHO = { galinha: folha('cassino-local/fazenda/galinha.png', 1, 0, 16, 48, 64, 2.5), vaca: folha('cassino-local/fazenda/vaca.png', 1, 0, 24, 72, 96, 1.6) };
  const ICONE_FABRICA = { moinho: img('cassino-local/fazenda/moinho.png'), padaria: img('cassino-local/fazenda/padaria.png'), laticinio: img('cassino-local/fazenda/laticinio.png') };
  const ICONE_CONSTRUCAO = { ...ICONE_FABRICA, galinheiro: ICONE_BICHO.galinha, curral: ICONE_BICHO.vaca, barraquinha: img('cassino-local/fazenda/barraquinha.png') };
  const ARTE_BICHO = {
    galinha: arteFolha('cassino-local/fazenda/galinha.png', 1, 0, 16, 48, 64, 4),
    vaca: arteFolha('cassino-local/fazenda/vaca.png', 1, 0, 24, 72, 96, 3),
  };
  const ARTE_FABRICA = {
    moinho: arteImg('cassino-local/fazenda/moinho.png', 60, 96),
    padaria: arteImg('cassino-local/fazenda/padaria.png', 78, 93),
    laticinio: arteImg('cassino-local/fazenda/laticinio.png', 78, 75),
  };
  const ARTE_MAQ = {
    caca: arteImg('cassino-local/slot.png', 64, 96),
    roleta: arteImg('cassino-local/roleta.png', 160, 73),
    vinte: arteImg('cassino-local/blackjack.png', 144, 75),
    poker: arteImg('cassino-local/poker-duplo.png', 110, 83),
  };
  const ARTE_DECOR = {
    banquinho: arteImg('cassino-local/banquinho.png', 48, 60),
    cadeira: arteImg('cassino-local/cadeira.png', 39, 81),
    grade: arteImg('cassino-local/grade.png', 128, 32),
    luz: arteImg('cassino-local/luz.png', 42, 72),
  };
  const ARTE_CHAO = {
    vermelho: '<span class="loja-amostra-chao" style="background:#5b1520 url(cassino-local/tapete.png) 0 0/32px 32px repeat"></span>',
    azul: '<span class="loja-amostra-chao" style="background:#14224a url(cassino-local/tapete-azul.png) 0 0/32px 32px repeat"></span>',
  };
  const ARTE_PAREDE = {
    preta: '<span class="loja-amostra-parede" style="--pbg:#222229 url(cassino-local/parede-preta.png) 0 0/128px 32px repeat-x"></span>',
    vermelha: '<span class="loja-amostra-parede" style="--pbg:#7c1f2c url(cassino-local/parede-vermelha.png) 0 0/96px 32px repeat-x"></span>',
    bege: '<span class="loja-amostra-parede" style="--pbg:#b5aa91 url(cassino-local/parede-bege.png) 0 0/128px 32px repeat-x"></span>',
  };

  function abrirLoja(abaInicial) {
    if (visitando || cena === 'amigos') return;
    if (editando) alternarEdicao(false);
    if (editandoFaz) alternarEdicaoFaz(false);
    $('.cassino-sementes').hidden = true;
    fecharPainelFaz();
    const modo = modoLoja();
    if (abaInicial && ABAS_LOJA[modo].some(a => a.id === abaInicial)) abaLoja[modo] = abaInicial;
    lojaAberta = true;
    const modal = $('.cassino-loja-modal');
    modal.hidden = false;
    desenharLoja();
    modal.querySelector('.cassino-loja-abas [aria-selected="true"]')?.focus();
  }
  function fecharLoja(retornarFoco = false) {
    if (!lojaAberta) return;
    lojaAberta = false;
    const modal = $('.cassino-loja-modal');
    if (modal) modal.hidden = true;
    if (retornarFoco) $('.cassino-abrir-loja')?.focus();
  }

  // ---------- "?" do bar ----------
  // O bar rende de 3 jeitos e a Cozinha caprichada só mexe num deles; a janela mostra cada
  // parte com os números do cassino aberto (o seu ou o do amigo que você visita).
  let ajudaAberta = false, ajudaVoltar = null;
  const dec = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
  // 5.2.7: o bar é só uma loja. A janela mostra a conta de cada produto (vende N/h × preço)
  // e se o celeiro sobe ou desce, com os números do cassino aberto.
  function htmlAjudaBar(x, t) {
    const barman = Math.round((R.BARMAN - 1) * 100);
    const regras = `<h4 class="ajuda-bar-sub">As regras</h4><ul class="ajuda-bar-regras">
      <li>Cada produto do celeiro vende <b>${dec(R.consumoBar(x))} por hora</b>, o mesmo número pra todos (4 + 1 por canteiro + mais quanto mais máquinas).</li>
      <li>Pratos da despensa (ovo, leite, pão…) vendem devagar e sem parar: <b>1/${R.COZINHA_HORAS} do que tem por hora</b>. Com mais na despensa vende mais, e sempre sobram ${R.COZINHA_RESERVA} de cada.</li>
      <li><b>Barman:</b> a colheita ${barman}% mais cara${x.funcionarios.neves ? ' (você tem)' : ''}. <b>Cozinha caprichada:</b> só os pratos, ${dec(R.COZINHA_CAPRICHADA / R.COZINHA_PRECO)}× mais caros${x.niveis.bar >= 2 ? ' (você tem)' : ''}.</li>
      <li>Produto que acaba sai do bar. <b>Com o cofre cheio o bar fecha</b> e não gasta nada; colete pra ele voltar a vender.</li>
    </ul>`;
    if (!x.niveis.bar) {
      return '<p class="ajuda-bar-intro">O bar é uma lojinha: os clientes compram o que está no celeiro e na despensa, toda hora, e o dinheiro cai no cofre.</p>'
        + regras + '<p class="ajuda-bar-total">Este bar ainda está fechado. Abra na Loja do cassino, aba Prédio.</p>';
    }
    const ins = R.emInauguracao(x, t) ? R.INAUGURACAO_FATOR : 1, mult = R.multiplicadorGeral(x);
    const prods = R.produtosNoBar(x), pratos = R.pratosNoBar(x);
    const linha = (icone, nome, porHora, preco) => `<tr><td><img src="cassino/${icone}.png" alt=""> ${nome}</td><td>${dec(porHora)}/h</td><td>× ${dec(preco)}</td><td><b>${fmt(porHora * preco)}/h</b></td></tr>`;
    const linhas = prods.map(c => linha(R.CULTURAS[c].icone, R.CULTURAS[c].produto, R.consumoBar(x), R.precoBar(x, c)))
      .concat(pratos.map(k => linha(R.ITENS[k].icone, R.COZINHA[k].nome, R.porHoraPrato(x, k), R.precoPrato(x, k)))).join('');
    // sem a inauguração, pra bater com a etiqueta do bar no salão (o dobro aparece só no total)
    const total = prev(x, t).bar;
    let h = '<p class="ajuda-bar-intro">O bar é uma lojinha: os clientes compram o que está no celeiro e na despensa, toda hora, e o dinheiro cai no cofre. É só isso, ele não mexe nas máquinas.</p>';
    h += linhas
      ? `<table class="ajuda-bar-tabela"><thead><tr><th>Produto</th><th>Vende</th><th>Preço</th><th>Rende</th></tr></thead><tbody>${linhas}</tbody></table>`
        + (mult > 1 ? `<p class="ajuda-bar-agora">Fama da casa e Gerente: +${Math.round((mult - 1) * 100)}% em cima disso.</p>` : '')
      : '<p class="ajuda-bar-agora">Agora o bar não tem nada pra vender: plante e deixe o celeiro encher.</p>';
    h += balancoCeleiro(x, prods);
    h += regras;
    h += `<p class="ajuda-bar-total">O bar rende <b>${fmt(total)} coins/h</b> nas próximas ${R.PREVISAO_HORAS} h (a tabela é agora; a média já conta o que vai acabar).${ins > 1 ? ` Na inauguração tudo vale em dobro: <b>${fmt(total * ins)} coins/h</b>.` : ''}</p>`;
    return h;
  }
  // Quanto de cada cultura entra (canteiros, com o adubo) e quanto o bar gasta por hora,
  // pra conferir se o celeiro sobe ou desce sem fazer conta.
  function balancoCeleiro(x, prods) {
    const plantado = {};
    for (const cant of x.canteiros) if (cant?.cultura) plantado[cant.cultura] = (plantado[cant.cultura] || 0) + 1;
    const culturas = Object.keys(R.CULTURAS).filter(c => plantado[c] || prods.includes(c));
    if (!culturas.length) return '';
    const gasto = R.consumoBar(x);
    const linhas = culturas.map(c => {
      const entra = (plantado[c] || 0) * R.CULTURAS[c].porcoes * R.HORA / R.tempoCultura(x, c);
      const sai = prods.includes(c) ? gasto : 0;
      const d = entra - sai;
      const saldo = Math.abs(d) < 0.05 ? '<span>empata</span>'
        : d > 0 ? `<span class="sobe">sobe ${dec(d)}/h</span>` : `<span class="desce">desce ${dec(-d)}/h</span>`;
      const canteiros = plantado[c] ? `${plantado[c]} canteiro${plantado[c] > 1 ? 's' : ''}` : 'sem canteiro';
      return `<li><b>${R.CULTURAS[c].nome}</b> <small>(${canteiros})</small>: entra ${dec(entra)}/h · bar gasta ${dec(sai)}/h → ${saldo}</li>`;
    }).join('');
    const adubo = R.nivel(x, 'adubo');
    return `<h4 class="ajuda-bar-sub">O celeiro sobe ou desce?</h4><ul class="ajuda-bar-balanco">${linhas}</ul>`
      + `<p class="ajuda-bar-agora">Entra = canteiros × porções de cada colheita${adubo ? `, ${adubo}% mais rápido com o adubo` : ''}. Com o cofre cheio o bar não gasta, mas o fazendeiro continua colhendo.</p>`;
  }
  function abrirAjudaBar(origem) {
    ajudaAberta = true;
    ajudaVoltar = origem || null;
    const modal = $('.cassino-ajuda-modal');
    por($('.cassino-ajuda-corpo'), htmlAjudaBar(vendo(), agora()));
    modal.hidden = false;
    modal.querySelector('[data-fechar-ajuda]').focus();
  }
  function fecharAjudaBar() {
    if (!ajudaAberta) return;
    ajudaAberta = false;
    $('.cassino-ajuda-modal').hidden = true;
    if (ajudaVoltar?.isConnected) ajudaVoltar.focus();
    ajudaVoltar = null;
  }

  function cartaoLoja({ arte, temaVitrine = 'vitrine-cassino', selo = '', nome, texto, extra = '', preco, tipo, id, feito, semLugar = false, dica = '', rotulo, venda, btnHtml = null, amostra = false }) {
    const pode = preco != null && saldo != null && saldo >= preco;
    let botao = btnHtml;
    if (!botao) {
      if (feito) {
        botao = `<button type="button" class="cassino-preco feito" disabled>${feito}</button>`;
      } else if (semLugar) {
        botao = `<button type="button" class="cassino-preco sem-lugar" data-tipo="${tipo}" data-id="${id}" disabled aria-label="${rotulo || 'Comprar'} por ${fmt(preco)} coins — amplie o salão">${ICONE_COIN}<span>${fmt(preco)}</span></button>`;
      } else {
        botao = `<button type="button" class="cassino-preco${pode ? ' pode' : ''}" data-tipo="${tipo}" data-id="${id}" aria-label="${rotulo || 'Comprar'} por ${fmt(preco)} coins" ${pode ? '' : 'aria-disabled="true"'}>${ICONE_COIN}<span>${fmt(preco)}</span></button>`;
      }
    }
    const vender = venda == null ? '' : `<button type="button" class="cassino-vender" data-vender-maq="${id}" data-valor="${venda}">Vender por ${fmt(venda)}</button>`;
    const dicaHtml = semLugar ? `<span class="loja-dica-estado">Amplie o salão</span>` : dica ? `<span class="loja-dica-estado">${dica}</span>` : '';
    const seloHtml = selo ? `<span class="loja-selo">${selo}</span>` : '';
    return `<li class="loja-cartao${feito ? ' concluido' : ''}${semLugar ? ' sem-lugar' : ''}">`
      + `<div class="loja-vitrine ${temaVitrine}${amostra ? ' amostra' : ''}">${arte}${seloHtml}</div>`
      + `<div class="loja-info"><strong>${nome}</strong><p class="loja-efeito">${texto}</p>${extra}</div>`
      + `<div class="loja-rodape">${dicaHtml}<div class="loja-acoes">${botao}${vender}</div></div>`
      + `</li>`;
  }
  function melhoria(id, arte, texto, rotulo, temaVitrine = 'vitrine-cassino', extra = '') {
    const m = R.MELHORIAS[id], n = e.niveis[id], preco = R.custoMelhoria(e, id);
    const varios = m.valores.length > 2 && id !== 'bar'; // o bar tem nível 2, mas ele aparece como outro cartão
    const t = preco == null ? texto(m.valores[n]) : rotulo ? texto(m.valores[n + 1]) : `${texto(m.valores[n])} → ${m.valores[n + 1]}`;
    return cartaoLoja({
      arte, temaVitrine, selo: varios ? `Nível ${n + 1}/${m.valores.length}` : (preco == null ? 'Aberto' : ''),
      nome: m.nome, texto: t, extra, preco, tipo: 'melhoria', id,
      feito: preco == null ? (varios ? 'Máximo' : 'Feito') : null, rotulo,
    });
  }
  function itemLegado(id) {
    const l = R.LEGADO[id], n = R.legado(e, id), preco = R.custoLegado(e, id), varios = l.custo.length > 1;
    const texto = preco == null ? l.efeito(n) : n && varios ? `${l.efeito(n)} → ${l.efeito(n + 1)}` : l.efeito(n + 1);
    const pode = preco != null && e.estrelas >= preco;
    const btnHtml = preco == null
      ? `<button type="button" class="cassino-preco feito" disabled>${varios ? 'Máximo' : 'Seu'}</button>`
      : `<button type="button" class="cassino-preco estrela${pode ? ' pode' : ''}" data-legado="${id}" aria-label="Comprar por ${preco} estrela(s)" ${pode ? '' : 'aria-disabled="true"'}>★ ${preco}</button>`;
    return cartaoLoja({
      arte: ARTE_LEGADO[id], temaVitrine: 'vitrine-estrelas',
      selo: varios ? `${n}/${l.custo.length}` : (preco == null ? 'Seu' : ''),
      nome: l.nome, texto, feito: preco == null ? 'Seu' : null, btnHtml,
    });
  }
  function itemEstilo(categoria, id, arte, nome, custo, tem, ativoEstilo) {
    const pode = saldo != null && saldo >= custo;
    const btnHtml = ativoEstilo
      ? '<button type="button" class="cassino-preco feito" disabled>Em uso</button>'
      : tem
        ? `<button type="button" class="cassino-preco pode" data-decor-cat="${categoria}" data-decor-id="${id}">Usar</button>`
        : `<button type="button" class="cassino-preco${pode ? ' pode' : ''}" data-decor-cat="${categoria}" data-decor-id="${id}" aria-label="Comprar ${nome} por ${fmt(custo)} coins" ${pode ? '' : 'aria-disabled="true"'}>${ICONE_COIN}<span>${fmt(custo)}</span></button>`;
    return cartaoLoja({
      arte, temaVitrine: 'vitrine-cassino', amostra: true,
      selo: ativoEstilo ? 'Em uso' : tem ? 'Liberado' : '',
      nome, texto: ativoEstilo ? 'Equipado no salão' : tem ? 'Liberado nesta temporada' : 'Só visual · zera na temporada',
      feito: ativoEstilo ? 'Em uso' : null, btnHtml,
    });
  }
  // Fama: estrelas, bônus e quanto falta pro próximo nível (em coins apostados ou mãos).
  const fmtCurto = v => v >= 1e6 ? `${String(+(v / 1e6).toFixed(1)).replace('.', ',')} mi` : v >= 1e4 ? `${fmt(v / 1e3)} mil` : fmt(v);
  function textoFama(id) {
    const f = R.FAMA[id], n = R.nivelFama(e, id), feito = e.fama?.[id] || 0;
    const dica = `Fama: ${f.maos ? 'jogue poker valendo coins' : `aposte ${f.jogo}`} pra subir de nível. Cada nível dá +${Math.round(R.FAMA_BONUS * 100)}% nesta máquina. Zera na temporada.`;
    const falta = n >= f.metas.length ? 'máximo'
      : f.maos ? `${fmt(feito)}/${fmt(f.metas[n])} mãos` : `${fmtCurto(feito)}/${fmtCurto(f.metas[n])} ${f.jogo}`;
    return `<div class="loja-fama" title="${dica}" aria-label="${dica}"><span class="cassino-fama">${'★'.repeat(n)}<i>${'★'.repeat(f.metas.length - n)}</i></span><span class="loja-fama-meta">${n ? `+${Math.round(n * R.FAMA_BONUS * 100)}% · ` : ''}${falta}</span></div>`;
  }

  function desenharLoja() {
    if (!e) return;
    const modo = modoLoja(), fazenda = modo === 'roca';
    const abaAtiva = abaLoja[modo];
    const modal = $('.cassino-loja-modal');
    modal.dataset.lojaModo = modo;
    $('.cassino-loja-titulo').textContent = fazenda ? 'Loja da fazenda' : 'Loja do cassino';
    $('.cassino-loja-sub').textContent = fazenda
      ? 'Construções, sementes, bichos e melhorias da roça'
      : 'Máquinas, prédio, equipe, visual e bônus de estrelas';
    por($('.cassino-loja-saldo'),
      `<span class="loja-saldo-pilula">${ICONE_COIN}<b>${saldo != null ? fmt(saldo) : '—'}</b></span>`
      + `<span class="loja-saldo-pilula estrela" title="Estrelas ganhas ao fim das temporadas">★ <b>${e.estrelas}</b></span>`);
    por($('.cassino-loja-abas'), ABAS_LOJA[modo].map(a =>
      `<button type="button" role="tab" data-loja-aba="${a.id}" aria-selected="${String(a.id === abaAtiva)}">${a.nome}</button>`).join(''));

    const faixaEl = $('.cassino-loja-faixa');
    let faixa = '', h = '';
    if (!fazenda) {
      if (abaAtiva === 'maquinas') {
        const usados = R.usados(e), lugares = R.lugares(e), cheio = usados >= lugares;
        const podeAmpliar = R.custoMelhoria(e, 'salao') != null;
        faixa = `<div class="loja-faixa-info"><span>Salão: <b>${usados} de ${lugares}</b> lugares ocupados</span>`
          + `<span class="loja-barra-mini"><i style="width:${Math.min(100, usados / lugares * 100)}%"></i></span></div>`
          + (cheio && podeAmpliar ? '<button type="button" class="cassino-botao pequeno ouro" data-loja-aba="predio">Ampliar salão</button>' : '');
        for (const [id, m] of Object.entries(R.MAQUINAS)) {
          const n = e.maquinas[id];
          h += cartaoLoja({
            arte: ARTE_MAQ[id], temaVitrine: 'vitrine-cassino', selo: `${n}/${m.max}`,
            nome: m.nome,
            texto: `+${m.taxa} coins/h${m.mesa && e.funcionarios.ll ? ' (+20% com o crupiê)' : ''}`,
            extra: textoFama(id),
            preco: R.custoMaquina(e, id), tipo: 'maquina', id,
            feito: n >= m.max ? 'Máximo' : null,
            semLugar: n < m.max && cheio,
            venda: R.valorVendaMaquina(e, id),
          });
        }
      } else if (abaAtiva === 'predio') {
        h += melhoria('salao', arteImg('cassino-local/mesinha.png', 54, 75), v => `${v} lugares`);
        h += melhoria('cofre', arteImg('cassino-local/saco.png', 36, 90), v => `Guarda ${v} h de produção`);
        if (!e.niveis.bar) h += melhoria('bar', arteImg('cassino-local/balcao.png', 144, 44), () => 'Uma lojinha que vende o que a fazenda colhe e os pratos da despensa', 'Abrir', 'vitrine-cassino', LINK_AJUDA_BAR);
        // nível 2: a cozinha caprichada (pratos a 3× em vez de 1,4×)
        else h += cartaoLoja({
          arte: arteImg('cassino-local/balcao.png', 144, 44), temaVitrine: 'vitrine-cassino', selo: e.niveis.bar >= 2 ? 'Feito' : '',
          nome: 'Cozinha caprichada', texto: `Só os pratos da cozinha (ovo, leite, pão…) saem a ${String(R.COZINHA_CAPRICHADA).replace('.', ',')}× o valor do item (hoje ${String(R.precoCozinha(e)).replace('.', ',')}×). A colheita continua no mesmo preço.`,
          extra: LINK_AJUDA_BAR,
          preco: R.custoMelhoria(e, 'bar'), tipo: 'melhoria', id: 'bar', feito: e.niveis.bar >= 2 ? 'Feito' : null, rotulo: 'Melhorar',
        });
      } else if (abaAtiva === 'equipe') {
        for (const [id, f] of Object.entries(R.FUNCIONARIOS)) {
          h += cartaoLoja({
            arte: arteCorpo(f.corpo), temaVitrine: 'vitrine-cassino',
            selo: e.funcionarios[id] ? 'Na equipe' : '',
            nome: f.cargo, texto: f.efeito,
            preco: f.custo, tipo: 'func', id,
            feito: e.funcionarios[id] ? 'Contratado' : null, rotulo: 'Contratar',
          });
        }
      } else if (abaAtiva === 'decoracao') {
        const dec = e.decoracao || R.novaDecoracao();
        faixa = '<span>Só visual (sem bônus) e zera junto na temporada. Peças soltas podem ser movidas em Editar salão.</span>';
        h += '<li class="loja-grupo">Chão</li>';
        for (const [id, c] of Object.entries(R.CHAOS)) {
          h += itemEstilo('chao', id, ARTE_CHAO[id], c.nome, c.custo, Boolean(dec.chaos?.[id]), dec.chao === id);
        }
        h += '<li class="loja-grupo">Paredes</li>';
        for (const [id, p] of Object.entries(R.PAREDES)) {
          h += itemEstilo('parede', id, ARTE_PAREDE[id], p.nome, p.custo, Boolean(dec.paredes?.[id]), dec.parede === id);
        }
        h += '<li class="loja-grupo">Peças soltas</li>';
        for (const [id, p] of Object.entries(R.DECOR_PECAS)) {
          const n = dec.pecas?.[id] || 0;
          const pode = saldo != null && saldo >= p.custo;
          const btnHtml = n >= p.max
            ? '<button type="button" class="cassino-preco feito" disabled>Máximo</button>'
            : `<button type="button" class="cassino-preco${pode ? ' pode' : ''}" data-decor-cat="peca" data-decor-id="${id}" aria-label="Comprar ${p.nome} por ${fmt(p.custo)} coins" ${pode ? '' : 'aria-disabled="true"'}>${ICONE_COIN}<span>${fmt(p.custo)}</span></button>`;
          const remover = n > 0 ? `<button type="button" class="cassino-vender" data-remover-decor="${id}">Remover (+${fmt(R.valorRemoverDecoracao(id))})</button>` : '';
          h += cartaoLoja({
            arte: ARTE_DECOR[id], temaVitrine: 'vitrine-cassino', selo: `${n}/${p.max}`,
            nome: p.nome, texto: 'Peça solta pro salão',
            feito: n >= p.max ? 'Máximo' : null,
            btnHtml: btnHtml + remover,
          });
        }
      } else if (abaAtiva === 'estrelas') {
        const f = R.faltamPorLado(e);
        const lado = (nome, n) => n ? `${nome}: faltam ${n}` : `${nome}: no máximo!`;
        faixa = `<span>Fica pra sempre, mesmo após o reset. Fim da temporada: ★ ${R.ESTRELAS_BASE}, <b>★ ${R.ESTRELAS_LADO}</b> com o cassino ou a fazenda no máximo, <b>★ ${R.ESTRELAS_MAXIMO}</b> com os dois. ${lado('Cassino', f.cassino)} · ${lado('Fazenda', f.fazenda)}. Agora: <b>★ ${R.estrelasGanhas(e)}</b>.</span>`;
        for (const id of Object.keys(R.LEGADO)) h += itemLegado(id);
      }
    } else {
      if (abaAtiva === 'construcoes') {
        faixa = '<span>Cada construção entra na fazenda e pode ser movida em Editar fazenda. Clique nela pra produzir.</span>';
        for (const id of ['moinho', 'padaria', 'laticinio']) {
          const f = R.FABRICAS[id];
          const faz = Object.entries(R.RECEITAS).filter(([, r]) => r.fabrica === id).map(([k]) => R.ITENS[k].nome).join(', ');
          h += cartaoLoja({
            arte: ARTE_FABRICA[id], temaVitrine: 'vitrine-fazenda',
            selo: e.fabricas[id] ? 'Construída' : '',
            nome: f.nome, texto: `Produz ${faz}`,
            preco: f.custo, tipo: 'fabrica', id,
            feito: e.fabricas[id] ? 'Construída' : null, rotulo: 'Construir',
          });
        }
      } else if (abaAtiva === 'sementes') {
        faixa = '<span>Libere novas culturas pra plantar nos canteiros e vender por mais no bar e nas encomendas.</span>';
        for (const [id, c] of Object.entries(R.CULTURAS)) {
          if (!c.desbloqueio) continue;
          h += cartaoLoja({
            arte: artePlanta(id, 4), temaVitrine: 'vitrine-fazenda',
            selo: e.culturas[id] ? 'Liberada' : '',
            nome: c.nome,
            texto: `${fmtTempo(c.tempo)} · ${c.porcoes} porções · ${c.produto} a ${String(c.preco).replace('.', ',')} no bar`,
            preco: c.desbloqueio, tipo: 'cultura', id,
            feito: e.culturas[id] ? 'Liberada' : null, rotulo: 'Liberar',
          });
        }
      } else if (abaAtiva === 'bichos') {
        faixa = '<span>O 1º bicho já constrói o cercado na fazenda. Dê ração feita no moinho pra recolher ovos e leite.</span>';
        for (const [id, nomeCercado] of [['galinha', 'Galinheiro'], ['vaca', 'Curral']]) {
          const b = R.BICHOS[id], n = e.bichos[id].length;
          const semMoinho = id === 'vaca' && !e.fabricas.moinho;
          const nome = n === 0 ? nomeCercado : b.nome;
          const extraTxt = n === 0 ? `Vem com a 1ª ${b.nome.toLowerCase()} · ` : '';
          h += cartaoLoja({
            arte: ARTE_BICHO[id], temaVitrine: 'vitrine-fazenda',
            selo: `${n}/${b.max}`,
            nome,
            texto: `${extraTxt}Come ${b.come} de ração e dá ${R.qtdBicho(id) > 1 ? R.qtdBicho(id) + ' ' : ''}${R.ITENS[b.da].nome.toLowerCase()}${R.qtdBicho(id) > 1 ? 's' : ''} em ${fmtTempo(b.tempo)}`,
            dica: semMoinho ? 'Precisa construir o moinho' : '',
            preco: R.custoBicho(e, id), tipo: 'bicho', id,
            feito: n >= b.max ? 'Máximo' : null,
            rotulo: n === 0 ? 'Construir' : 'Comprar',
          });
        }
      } else if (abaAtiva === 'melhorias') {
        h += melhoria('fazendeiro', arteFolha('cassino-local/fazenda/fazendeiro-andar.png', 1, 0, 32, 96, 128, 3), v => `Colhe e replanta até ${v} h depois que você sai`, null, 'vitrine-fazenda');
        h += melhoria('tratador', arteFolha('cassino-local/fazenda/tratador-andar.png', 1, 0, 32, 96, 128, 3), () => `Dá ração e recolhe ovo e leite sozinho, nas mesmas horas do fazendeiro`, 'Contratar', 'vitrine-fazenda');
        if (e.fabricas?.moinho) h += melhoria('moinho', ARTE_FABRICA.moinho, v => `Fila de ${v} receitas e ${3 + R.MELHORIAS.moinho.valores.indexOf(v)} rações por receita`, 'Melhorar', 'vitrine-fazenda');
        h += melhoria('canteiros', arteImg('cassino/terra.png', 64, 64), v => `${v} canteiros`, null, 'vitrine-fazenda');
        h += melhoria('adubo', arteImg('cassino-local/fazenda/caixote.png', 64, 64), v => `Plantas ${v}% mais rápidas`, null, 'vitrine-fazenda');
        h += melhoria('celeiro', arteImg('cassino-local/fazenda/celeiro.png', 84, 96), v => `Guarda ${v} porções`, null, 'vitrine-fazenda');
        h += melhoria('despensa', arteImg('cassino/cheese_gouda.png', 64, 64), v => `Guarda ${v} itens (ovo, leite, ração e o que as fábricas fazem)`, null, 'vitrine-fazenda');
      }
    }
    faixaEl.hidden = !faixa;
    if (faixa) por(faixaEl, faixa);
    por($('.cassino-loja-lista'), h);
  }

  // ---------- Cena do cassino ----------
  // O salão é a grade de cassino-regras.js (células de 8 px da arte), desenhada numa
  // escala que cabe na tela sem rolar. As peças e as pessoas ficam na mesma camada,
  // empilhadas pela linha do pé: quem está atrás de uma mesa fica escondido por ela.
  const vendo = () => visitando ? visitando.estado : e;
  const C = R.CELULA;
  let k = 2, editando = false, salaAtual = null, assinaturaSala = '';
  const salaEl = () => $('.cassino-sala');

  // Espaço disponível pra cena sem rolar a mesa: a largura é a do palco e a altura vem da
  // raiz (#jogo-cassino) descontando abas, barra de visita e bordas — porque o palco encolhe
  // na altura pra abraçar a grade quando a largura é que limita.
  function espacoCena(cenaEl) {
    const palcoEl = $('.cassino-palco');
    const larg = cenaEl.clientWidth;
    const cabeca = palcoEl.offsetHeight - cenaEl.offsetHeight;
    const alt = Math.max(0, raiz.clientHeight - cabeca);
    return { larg, alt };
  }
  // Fora da grade (a sobra nos lados em janela larga), o painel repete o chão e o topo da cena:
  // o CSS usa --k e o canto (--ox/--oy) pra alinhar os ladrilhos com os de dentro, sem emenda.
  function preencherCena(cenaEl, kk, w, h) {
    cenaEl.style.setProperty('--k', kk);
    cenaEl.style.setProperty('--ox', `${Math.max(0, (cenaEl.clientWidth - w * kk) / 2)}px`);
    cenaEl.style.setProperty('--oy', `${Math.max(0, cenaEl.clientHeight - h * kk)}px`);
  }
  // Escala que encosta a grade nas bordas do espaço (5.2: antes era múltiplo de 1/4, que
  // deixava até ~190 px de tapete de enfeite dos lados, onde não dava pra pôr nada).
  // Piso 0,3 (era 0,5): o salão cheio (768 px) passava da tela no celular.
  const escalaQueCabe = (larg, alt, w, h, max) => Math.max(0.3, Math.min(max, Math.floor(Math.min(larg / w, alt / h) * 100) / 100));

  function medirEscala() {
    const cenaEl = $('.cassino-cena[data-cena="cassino"]');
    if (!salaAtual || cenaEl.hidden) return false;
    const { larg, alt } = espacoCena(cenaEl);
    if (larg <= 0 || alt <= 0) return false;
    const novo = escalaQueCabe(larg, alt, salaAtual.w * C, salaAtual.h * C, 4);
    const mudou = novo !== k;
    if (mudou) {
      k = novo; salaEl().style.setProperty('--k', k);
      for (const p of gente) colocar(p);
    }
    // aplica depois de atualizar --k na sala, pra cenaEl.clientHeight já abraçar a nova altura
    preencherCena(cenaEl, novo, salaAtual.w * C, salaAtual.h * C);
    return mudou;
  }
  let rafMedir = 0;
  const agendarMedir = () => {
    if (rafMedir) return;
    rafMedir = requestAnimationFrame(() => { rafMedir = 0; medirEscala(); medirFazenda(); });
  };
  const obsCena = new ResizeObserver(agendarMedir);
  for (const el of [raiz, $('.cassino-abas'), $('.cassino-visitando')]) obsCena.observe(el);

  function htmlPeca(x, tipo, i, pos) {
    const [px, py, gRaw = 0] = pos;
    const p = R.PECAS[tipo];
    const giro = R.giroValido(p, gRaw);
    const d = R.pecaNoGiro(p, giro);
    const fundo = (py + d.h) * C; // linha do pé da peça
    const esp = d.espelhar ? ' class="espelhada"' : '';
    let dentro;
    if (tipo === 'caca' && giro === 0) dentro = `<span class="cassino-slot" style="animation-delay:${-((i * 0.37) % 2.4).toFixed(2)}s"></span>`;
    else if (tipo === 'bar') dentro = `<img${esp} src="cassino-local/${d.img}.png" alt="">` + (x.niveis.bar ? '<span class="cassino-bar-info"></span>' : '<span class="cassino-placa">Bar fechado</span>');
    else if (tipo === 'dados') dentro = `<img src="cassino-local/dado-${i % 2 ? 2 : 1}.png" alt="">`;
    else {
      const arq = d.img || { roleta: 'roleta', vinte: 'blackjack', poker: 'poker-duplo', vaso: 'planta', banquinho: 'banquinho', cadeira: 'cadeira', grade: 'grade', luz: 'luz' }[tipo];
      dentro = `<img${esp} src="cassino-local/${arq}.png" alt="">`;
    }
    const s = R.sala(x);
    const sel = editando && selecionada && selecionada.tipo === tipo && selecionada.i === i;
    const btnPos = (py <= R.PAREDE + 1 ? ' baixo' : '') + (px + d.w >= s.w - 1 ? ' esq' : '');
    const btnGirar = editando && R.podeGirar(tipo)
      ? `<button type="button" class="cassino-btn-girar${btnPos}" data-girar-tipo="${tipo}" data-girar-i="${i}" title="Girar peça (R)" aria-label="Girar ${p.nome} (tecla R)">${ICONE_GIRAR}</button>`
      : '';
    return `<div class="cassino-obj obj-${tipo}${tipo === 'bar' && !x.niveis.bar ? ' fechado' : ''}${sel ? ' selecionada' : ''}" data-tipo="${tipo}" data-i="${i}" data-giro="${giro}" role="img" aria-label="${p.nome}"`
      + ` style="--x:${px};--y:${py};--w:${d.w};--h:${d.h};--pw:${d.px[0]};--ph:${d.px[1]};z-index:${fundo}">${dentro}${btnGirar}</div>`;
  }

  function desenharCassino() {
    const x = vendo();
    const s = R.sala(x);
    const dec = x.decoracao || R.novaDecoracao();
    const nova = `${visitando?.chave}|${s.w}|${x.niveis.bar}|${dec.chao}|${dec.parede}|${JSON.stringify(x.layout)}|${editando}`;
    $('.cassino-editar').hidden = Boolean(visitando);
    $('.cassino-editar').textContent = editando ? 'Pronto' : 'Editar salão';
    $('.cassino-editar').classList.toggle('ouro', editando);
    if (nova !== assinaturaSala && !arrasto) {
      assinaturaSala = nova; salaAtual = s;
      const el = salaEl();
      el.style.setProperty('--sw', s.w); el.style.setProperty('--sh', s.h);
      el.dataset.chao = dec.chao || 'vermelho';
      el.dataset.parede = dec.parede || 'preta';
      const cenaSala = $('.cassino-cena[data-cena="cassino"]');
      cenaSala.dataset.chao = el.dataset.chao; cenaSala.dataset.parede = el.dataset.parede;
      el.classList.toggle('editando', editando);
      let h = `<div class="cassino-porta" style="--x:${s.porta.x};--y:${s.porta.y};--w:${s.porta.w};--h:${s.porta.h}"></div>`;
      for (const [tipo, lista] of Object.entries(x.layout)) lista.forEach((pos, i) => { h += htmlPeca(x, tipo, i, pos); });
      $('.cassino-pecas').innerHTML = h;
      for (const p of gente) $('.cassino-pecas').append(p.el);
      montarGrade(x);
      medirEscala();
      if (editando) for (const o of raiz.querySelectorAll('.cassino-obj')) o.tabIndex = 0;
    }
    const info = $('.cassino-bar-info');
    if (info) por(info, '<span class="cassino-produtos">' + Object.entries(R.CULTURAS).filter(([c]) => x.culturas[c]).map(([c, cu]) =>
      `<img src="cassino/${cu.icone}.png" class="${(x.estoque[c] || 0) >= 0.01 ? '' : 'vazio'}" title="${cu.produto}: ${fmt(x.estoque[c] || 0)} porções" alt="${cu.produto}">`).join('')
      + R.pratosNoBar(x).map(k => `<img src="cassino/${R.ITENS[k].icone}.png" title="${R.COZINHA[k].nome} (cozinha): ${fmt(Math.floor(x.despensa[k]))} na despensa" alt="${R.COZINHA[k].nome}">`).join('')
      + `</span><span class="cassino-aviso" title="Média das próximas ${R.PREVISAO_HORAS} h">${fmt(prev(x, agora()).bar)}/h</span>` + BOTAO_AJUDA_BAR());
    atualizarGente(x);
    desenharGorjetas(x);
  }

  // Gorjetas: um cliente chama com uma moeda em cima de uma máquina; clicar pega.
  // O sorteio é o mesmo das regras (app e servidor veem a mesma), então só aparece aqui.
  function desenharGorjetas(x) {
    const camada = $('.cassino-gorjetas');
    if (visitando || editando) return por(camada, '');
    const pecas = Object.entries(x.layout || {}).filter(([t]) => R.MAQUINAS[t]).flatMap(([t, l]) => l.map(p => [t, p]));
    if (!pecas.length) return por(camada, '');
    por(camada, R.gorjetasEm(x, agora()).map(g => {
      const [t, [px, py, gRaw = 0]] = pecas[Math.floor(g.lugar * pecas.length)];
      const d = R.pecaNoGiro(R.PECAS[t], gRaw);
      return `<button type="button" class="cassino-gorjeta${g.vip ? ' vip' : ''}" data-gorjeta="${g.id}" style="--x:${px + d.w / 2};--y:${py}" aria-label="${g.vip ? 'Cliente VIP: pegar a gorjeta' : 'Pegar a gorjeta'}">`
        + `<img src="cassino-local/${g.vip ? 'gorjeta-vip' : 'gorjeta-moeda'}.png" alt="" draggable="false">`
        + (g.vip ? '<span class="gorjeta-selo">VIP</span>' : '') + '</button>';
    }).join(''));
  }

  // ---------- Onde dá pra andar ----------
  let grade = null; // 1 = bloqueado
  function montarGrade(x) {
    const s = R.sala(x);
    grade = { w: s.w, h: s.h, b: new Uint8Array(s.w * s.h) };
    for (let y = 0; y < R.PAREDE; y++) for (let cx = 0; cx < s.w; cx++) grade.b[y * s.w + cx] = 1;
    for (const r of R.retangulos(x)) for (let y = r.y; y < r.y + r.h; y++) for (let cx = r.x; cx < r.x + r.w; cx++) grade.b[y * s.w + cx] = 1;
  }
  const livre = (cx, cy, g = grade) => g && cx >= 0 && cy >= 0 && cx < g.w && cy < g.h && !g.b[cy * g.w + cx];
  // Caminho em 8 direções (sem cortar quina de peça). A sala é pequena, então busca em largura basta.
  // g: a grade (a do salão por padrão; a fazenda passa a dela pro Tratador).
  function caminho(de, para, g = grade) {
    const { w, h } = g, ini = de[1] * w + de[0], fim = para[1] * w + para[0];
    const veio = new Int32Array(w * h).fill(-1); veio[ini] = ini;
    const fila = [ini];
    for (let q = 0; q < fila.length; q++) {
      const at = fila[q];
      if (at === fim) break;
      const cx = at % w, cy = (at - cx) / w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = cx + dx, ny = cy + dy, n = ny * w + nx;
        if (!livre(nx, ny, g) || veio[n] !== -1) continue;
        if (dx && dy && (!livre(cx + dx, cy, g) || !livre(cx, cy + dy, g))) continue;
        veio[n] = at; fila.push(n);
      }
    }
    if (veio[fim] === -1) return null;
    const passos = [];
    for (let at = fim; at !== ini; at = veio[at]) passos.push([at % w, Math.floor(at / w)]);
    return passos.reverse();
  }

  // ---------- Gente ----------
  // Clientes jogam nas máquinas e no bar; a equipe tem lugar: barman atrás do balcão,
  // crupiê nas mesas, segurança na porta (de vez em quando faz a ronda), gerente circulando.
  const PAPEL = { neves: 'barman', ll: 'crupie', gg: 'seguranca', cast: 'gerente' };
  let gente = [], assinatura = '';
  const sorteio = l => l[Math.floor(Math.random() * l.length)];
  const celulaDe = p => [Math.max(0, Math.min(grade.w - 1, Math.floor(p.fx / C))), Math.max(0, Math.min(grade.h - 1, Math.floor(p.fy / C)))];
  const pe = ([cx, cy]) => [cx * C + C / 2, cy * C + C - 2];

  function atualizarGente(x) {
    // Começa com 5 pra não parecer vazio e ganha 1 a cada 50 coins/h de máquinas (até 20).
    const clientes = Math.min(20, 5 + Math.floor(R.taxaBase(x) / 50));
    const equipe = Object.keys(x.funcionarios).filter(id => x.funcionarios[id]);
    const nova = `${visitando?.chave}|${clientes}|${equipe}`;
    if (nova === assinatura) return;
    assinatura = nova;
    for (const p of gente) p.el.remove();
    gente = [];
    for (const id of equipe) {
      const f = R.FUNCIONARIOS[id];
      gente.push(pessoa(corpo(f.corpo), PAPEL[id], f.cargo));
    }
    for (let i = 0; i < clientes; i++) gente.push(pessoa(corpoSorteado(), 'cliente'));
  }
  function pessoa(sprite, papel, placa) {
    const el = document.createElement('div');
    el.className = 'cassino-pessoa' + (placa ? ' equipe' : '');
    el.innerHTML = `<span class="corpo" style="background-image:url(${sprite})"></span>` + (placa ? `<span class="placa">${esc(placa)}</span>` : '');
    const p = { el, papel, fx: 0, fy: 0, rota: [], espera: 0, fixo: null };
    const s = salaAtual || R.sala(vendo());
    // clientes entram pela porta; a equipe já começa no posto
    const porta = pe([s.porta.x + 1 + Math.floor(Math.random() * (s.porta.w - 2)), s.h - 1]);
    [p.fx, p.fy] = porta;
    p.espera = performance.now() + Math.random() * 2500;
    $('.cassino-pecas').append(el);
    if (grade) proximo(p, true);
    colocar(p);
    return p;
  }
  // Só escreve no estilo quando muda: com os valores arredondados, a maior parte dos quadros
  // repetiria o mesmo transform/zIndex e ainda assim custaria um recálculo de estilo.
  function colocar(p) {
    const z = p.fixo?.z ?? Math.round(p.fy);
    const tr = `translate(${Math.round((p.fx - 8) * k)}px, ${Math.round((p.fy - 24) * k)}px)`;
    if (p.tr !== tr) { p.el.style.transform = tr; p.tr = tr; }
    if (p.z !== z) { p.el.style.zIndex = z; p.z = z; }
  }
  function direcao(p, dir) {
    if (p.dir !== dir) { p.el.style.setProperty('--dir', dir); p.dir = dir; }
  }
  // Células livres num dos lados da peça + pra que direção olhar (folha: 0 baixo, 1 esq, 2 dir, 3 cima).
  function ladoPeca(r, lado, faixa = 'toda') {
    let cels, olhar;
    if (lado === 'baixo') {
      olhar = 3;
      cels = faixa === 'meio'
        ? [[r.x + Math.floor(r.w / 2), r.y + r.h], [r.x + Math.floor(r.w / 2) - 1, r.y + r.h]]
        : Array.from({ length: r.w }, (_, i) => [r.x + i, r.y + r.h]);
    } else if (lado === 'cima') {
      olhar = 0;
      cels = faixa === 'meio'
        ? [[r.x + Math.floor(r.w / 2), r.y - 1], [r.x + Math.floor(r.w / 2) - 1, r.y - 1]]
        : Array.from({ length: r.w }, (_, i) => [r.x + i, r.y - 1]);
    } else {
      const cx = lado === 'esquerda' ? r.x - 1 : r.x + r.w;
      olhar = lado === 'esquerda' ? 2 : 1;
      if (faixa === 'meio') {
        cels = [[cx, r.y + Math.floor(r.h / 2)], [cx, r.y + Math.floor(r.h / 2) - 1]];
      } else if (r.tipo === 'caca') {
        // fica na frente da tela/botões do caça-níquel, não lá em cima na antena
        const ini = Math.floor(r.h / 2);
        cels = Array.from({ length: r.h - ini }, (_, j) => [cx, r.y + ini + j]);
      } else {
        const ini = r.h > 2 ? 1 : 0, fim = r.h > 2 ? r.h - 1 : r.h;
        cels = Array.from({ length: fim - ini }, (_, j) => [cx, r.y + ini + j]);
      }
    }
    return cels.filter(c => livre(...c)).map(cel => ({ cel, olhar }));
  }
  // Pra onde a pessoa vai agora (célula livre na frente/atrás de algo, respeitando o giro).
  function alvos(p, x) {
    const pecas = R.retangulos(x), s = R.sala(x);
    const maquinas = pecas.filter(r => R.MAQUINAS[r.tipo]);
    const mesas = pecas.filter(r => R.MAQUINAS[r.tipo]?.mesa);
    if (p.papel === 'cliente') {
      if (x.niveis.bar && Math.random() < 0.25) {
        const doBar = pecas.filter(r => r.tipo === 'bar').flatMap(r => ladoPeca(r, R.pecaNoGiro(R.PECAS[r.tipo], r.giro).frente || 'baixo'));
        if (doBar.length) return doBar;
      }
      return maquinas.flatMap(r => ladoPeca(r, R.pecaNoGiro(R.PECAS[r.tipo], r.giro).frente || 'baixo'));
    }
    if (p.papel === 'crupie') return mesas.flatMap(r => ladoPeca(r, R.pecaNoGiro(R.PECAS[r.tipo], r.giro).atras || 'cima', 'meio'));
    if (p.papel === 'seguranca' && Math.random() < 0.7) {
      return [[s.porta.x - 2, s.h - 2], [s.porta.x + s.porta.w + 1, s.h - 2], [s.porta.x - 4, s.h - 2], [s.porta.x + s.porta.w + 3, s.h - 2]]
        .filter(c => livre(...c)).map(cel => ({ cel, olhar: 0 }));
    }
    return [];
  }
  function proximo(p, comeco = false) {
    const x = vendo();
    if (p.papel === 'barman') {
      const bar = R.retangulos(x).find(r => r.tipo === 'bar');
      if (!bar) return;
      const dBar = R.pecaNoGiro(R.PECAS.bar, bar.giro);
      // atrás do balcão, na parte aberta (direita no giro 0, esquerda espelhado)
      const minX = bar.x * C + (dBar.espelhar ? 16 : 72);
      const maxX = minX + 56, pyBar = bar.y * C + 26;
      p.fixo = { z: (bar.y + bar.h) * C - 1 };
      p.rota = [[minX + Math.random() * 56, pyBar]];
      if (comeco || p.fx < minX - 4 || p.fx > maxX + 4 || Math.abs(p.fy - pyBar) > 4) [p.fx, p.fy] = p.rota[0];
      p.olhar = 0; p.espera = Infinity; p.parado = 2000 + Math.random() * 5000;
      return;
    }
    p.fixo = null;
    let opcoes = alvos(p, x);
    if (!opcoes.length) {
      opcoes = Array.from({ length: 30 }, () => [Math.floor(Math.random() * grade.w), R.PAREDE + Math.floor(Math.random() * (grade.h - R.PAREDE))])
        .filter(c => livre(...c)).map(cel => ({ cel, olhar: 0 }));
    }
    const de = celulaDe(p);
    for (let tentativa = 0; tentativa < 6 && opcoes.length; tentativa++) {
      const alvo = sorteio(opcoes);
      const rota = comeco && p.papel !== 'cliente' ? [alvo.cel] : caminho(de, alvo.cel);
      if (!rota) continue;
      if (comeco && p.papel !== 'cliente') [p.fx, p.fy] = pe(alvo.cel);
      p.rota = rota.map(pe);
      const parado = p.papel === 'cliente' ? 4000 + Math.random() * 9000 : p.papel === 'seguranca' ? 6000 + Math.random() * 8000 : p.papel === 'crupie' ? 5000 + Math.random() * 6000 : 1500 + Math.random() * 4000;
      p.espera = Infinity; p.parado = parado;
      p.olhar = alvo.olhar;
      return;
    }
    p.espera = performance.now() + 1500;
  }
  // O laço só roda com o cassino aberto e visível (antes rodava em todas as telas desde o boot)
  // e desenha no máximo 30 quadros/s: pixel art andando devagar fica igual e o custo cai muito
  // em monitor de 144/180 Hz.
  let ultimoQuadro = 0, rafCassino = 0;
  function ligarQuadro() {
    if (!rafCassino && ativo() && !document.hidden) rafCassino = requestAnimationFrame(quadro);
  }
  function quadro(t) {
    rafCassino = 0;
    if (!ativo() || document.hidden) return;
    rafCassino = requestAnimationFrame(quadro);
    if (t - ultimoQuadro < 1000 / 30 - 2) return;
    const dt = Math.min(0.1, (t - ultimoQuadro) / 1000); ultimoQuadro = t;
    if (cena === 'roca') return animarFazenda(t, dt);
    if (cena !== 'cassino' || editando || !grade) return;
    const reduzir = semMovimento.matches;
    for (const p of gente) {
      // folha de 4 passos: 0,9 s por volta parado, 0,45 s andando (era o keyframe cassino-passo)
      const qPasso = reduzir ? 0 : Math.floor(t / (p.rota.length ? 112.5 : 225)) % 4;
      if (p.passo !== qPasso) { p.el.style.setProperty("--passo", qPasso); p.passo = qPasso; }
      if (!p.rota.length) {
        if (p.espera === Infinity) p.espera = t + p.parado;
        if (p.andando) { p.andando = false; p.el.classList.remove('andando'); direcao(p, p.olhar ?? 0); }
        if (t >= p.espera) proximo(p);
        continue;
      }
      const [ax, ay] = p.rota[0];
      const dx = ax - p.fx, dy = ay - p.fy, d = Math.hypot(dx, dy), passo = (p.papel === 'barman' ? 14 : 24) * dt;
      if (reduzir || d <= passo) { p.fx = ax; p.fy = ay; p.rota.shift(); } else { p.fx += dx / d * passo; p.fy += dy / d * passo; }
      if (!p.andando) { p.andando = true; p.el.classList.add('andando'); }
      // linhas da folha: 0 frente, 1 esquerda, 2 direita, 3 costas
      if (d > 0.01) direcao(p, Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0));
      colocar(p);
    }
  }
  document.addEventListener('visibilitychange', ligarQuadro);
  // Abrir o palco de novo (já na aba do cassino) não dispara troca de aba.
  new MutationObserver(ligarQuadro).observe(palco, { attributes: true, attributeFilter: ['hidden'] });

  // ---------- Editar o salão ----------
  // Arrasta a peça pela grade (ou foca e usa as setas); tecla R ou botão gira. Verde cabe, vermelho não.
  let arrasto = null, selecionada = null;
  function selecionarPeca(tipo, i) {
    selecionada = tipo ? { tipo, i } : null;
    for (const o of raiz.querySelectorAll('.cassino-obj')) {
      o.classList.toggle('selecionada', Boolean(selecionada && o.dataset.tipo === selecionada.tipo && Number(o.dataset.i) === selecionada.i));
    }
  }
  function alternarEdicao(ligar = !editando) {
    editando = ligar;
    if (!editando) selecionada = null;
    $('.cassino-dica-edicao').hidden = !editando;
    desenharCassino();
    if (!editando) {
      const s = R.sala(vendo());
      for (const p of gente) {
        if (p.papel !== 'barman' && grade && !livre(...celulaDe(p))) {
          [p.fx, p.fy] = pe([s.porta.x + 1 + Math.floor(Math.random() * (s.porta.w - 2)), s.h - 1]);
        }
        proximo(p);
        colocar(p);
      }
    }
  }
  async function salvarPosicao(tipo, i, nx, ny) {
    const x = e, antes = x.layout[tipo][i];
    if (antes[0] === nx && antes[1] === ny) return;
    const giro = R.giroValido(R.PECAS[tipo], antes[2] ?? 0);
    x.layout[tipo][i] = giro ? [nx, ny, giro] : [nx, ny]; // já mostra no lugar novo preservando o giro
    const r = await pedir('mover', { tipo, i, x: nx, y: ny });
    if (r.erro) { showToast(r.erro, 'error'); x.layout[tipo][i] = antes; }
    assinaturaSala = ''; desenharCassino();
  }
  async function girarPeca(tipo, i, manterFoco = true) {
    if (!editando || visitando || !e?.layout?.[tipo]?.[i]) return;
    if (!R.podeGirar(tipo)) { showToast('Essa peça não gira.'); return; }
    const x = e, antes = x.layout[tipo][i], p = R.PECAS[tipo];
    const [px, py, gRaw = 0] = antes;
    const proximo = (R.giroValido(p, gRaw) + 1) % p.giros.length;
    if (!R.cabe(x, tipo, px, py, { tipo, i }, 0, proximo)) {
      showToast('Não cabe aí.', 'error'); tocar('bater', 0, .25); return;
    }
    selecionada = { tipo, i };
    x.layout[tipo][i] = proximo ? [px, py, proximo] : [px, py];
    assinaturaSala = ''; desenharCassino();
    const r = await pedir('girar', { tipo, i });
    if (r.erro) { showToast(r.erro, 'error'); tocar('bater', 0, .25); x.layout[tipo][i] = antes; }
    else SOM.girar?.();
    assinaturaSala = ''; desenharCassino();
    if (manterFoco) raiz.querySelector(`.cassino-obj[data-tipo="${tipo}"][data-i="${i}"]`)?.focus();
  }
  $('.cassino-pecas').addEventListener('pointerdown', ev => {
    if (ev.target.closest('.cassino-btn-girar')) { ev.stopPropagation(); return; }
    const o = ev.target.closest('.cassino-obj');
    if (!editando || ev.button !== 0) return;
    if (!o) { selecionarPeca(null); return; }
    ev.preventDefault();
    const tipo = o.dataset.tipo, i = Number(o.dataset.i), [px, py] = e.layout[tipo][i];
    selecionarPeca(tipo, i);
    o.focus({ preventScroll: true });
    const caixa = salaEl().getBoundingClientRect();
    const celula = C * k;
    arrasto = { o, tipo, i, px, py, nx: px, ny: py, dx: (ev.clientX - caixa.left) / celula - px, dy: (ev.clientY - caixa.top) / celula - py };
    o.setPointerCapture(ev.pointerId);
    o.classList.add('arrastando');
  });
  $('.cassino-pecas').addEventListener('click', ev => {
    const btn = ev.target.closest('.cassino-btn-girar');
    if (!btn || !editando) return;
    ev.stopPropagation();
    girarPeca(btn.dataset.girarTipo, Number(btn.dataset.girarI), true);
  });
  $('.cassino-pecas').addEventListener('focusin', ev => {
    if (!editando) return;
    const o = ev.target.closest('.cassino-obj');
    if (o) selecionarPeca(o.dataset.tipo, Number(o.dataset.i));
  });
  $('.cassino-pecas').addEventListener('pointermove', ev => {
    if (!arrasto) return;
    const caixa = salaEl().getBoundingClientRect(), celula = C * k;
    arrasto.nx = Math.round((ev.clientX - caixa.left) / celula - arrasto.dx);
    arrasto.ny = Math.round((ev.clientY - caixa.top) / celula - arrasto.dy);
    const ok = R.cabe(e, arrasto.tipo, arrasto.nx, arrasto.ny, { tipo: arrasto.tipo, i: arrasto.i });
    arrasto.o.style.setProperty('--x', arrasto.nx); arrasto.o.style.setProperty('--y', arrasto.ny);
    arrasto.o.style.zIndex = 100000;
    arrasto.o.classList.toggle('nao-cabe', !ok);
  });
  const soltar = () => {
    if (!arrasto) return;
    const a = arrasto; arrasto = null;
    a.o.classList.remove('arrastando', 'nao-cabe');
    if (R.cabe(e, a.tipo, a.nx, a.ny, { tipo: a.tipo, i: a.i })) salvarPosicao(a.tipo, a.i, a.nx, a.ny);
    else { if (a.nx !== a.px || a.ny !== a.py) showToast('Não cabe aí.', 'error'); assinaturaSala = ''; desenharCassino(); }
  };
  $('.cassino-pecas').addEventListener('pointerup', soltar);
  $('.cassino-pecas').addEventListener('pointercancel', soltar);
  $('.cassino-pecas').addEventListener('keydown', ev => {
    const o = ev.target.closest('.cassino-obj');
    if (!editando || !o) return;
    if ((ev.key === 'r' || ev.key === 'R') && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      ev.preventDefault();
      girarPeca(o.dataset.tipo, Number(o.dataset.i), true);
      return;
    }
    const seta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (!seta) return;
    ev.preventDefault();
    const tipo = o.dataset.tipo, i = Number(o.dataset.i), [px, py] = e.layout[tipo][i];
    const nx = px + seta[0], ny = py + seta[1];
    if (!R.cabe(e, tipo, nx, ny, { tipo, i })) return;
    salvarPosicao(tipo, i, nx, ny).then(() => raiz.querySelector(`.cassino-obj[data-tipo="${tipo}"][data-i="${i}"]`)?.focus());
  });

  // ---------- Fazenda em grade ----------
  // Mesma grade de células de 8 px do salão (64×44 = 512×352 px da arte). Só o celeiro e os
  // canteiros vêm de padrão; moinho, padaria, laticínio, galinheiro e curral são construídos
  // e móveis no modo "Editar fazenda". Sem bordas verdes em volta da cena.
  const TERRENO = R.terrenoFazenda();
  const FAZ = { w: TERRENO.w * C, h: TERRENO.h * C };
  const CANT = i => ({ x: 14 + (i % 10) * 23, y: 38 + Math.floor(i / 10) * 34 }); // canteiro 22×22, 10 por fileira
  let kFaz = 2, assinaturaFaz = '', editandoFaz = false, arrastoFaz = null, construcaoAberta = null, abaBarraca = 'barraca';
  const ABAS_BARRACA = [
    { id: 'barraca', nome: 'Barraquinha' },
    { id: 'balcao', nome: 'Balcão' },
    { id: 'encomendas', nome: 'Encomendas' },
  ];
  const fazEl = () => $('.cassino-fazenda');
  // tile de uma folha 192×176: coluna, linha, posição e tamanho em pixel da arte
  const tile = (folhaUrl, col, lin, x, y, cls = '') => `<span class="faz-tile ${cls}" style="--fx:${x};--fy:${y};--tx:${col};--ty:${lin};background-image:url(${folhaUrl})"></span>`;
  const FZ = 'cassino/fazenda.png', CD = 'cassino-local/fazenda/cidade.png', VA = 'cassino-local/fazenda/';
  const TAM_FLOR = { 'flor-amarela': [11, 11], 'flor-branca': [13, 9], 'flor-rosa': [11, 14], 'flor-vermelha': [12, 12], tufo: [16, 16] };
  const imgFaz = (nome, x, y, w, h, cls = '') => `<img class="faz-img${cls ? ' ' + cls : ''}" src="${VA}${nome}.png" alt="" style="--fx:${x};--fy:${y};--fw:${w};--fh:${h}">`;
  // folha das galinhas (128×128): ninho e comedouro
  const GA = 'cassino/galinhas.png';
  const tileG = (col, lin, x, y) => tile(GA, col, lin, x, y).replace('style="', 'style="--sw:128;--sh:128;');
  const FRENTE = 114; // linha onde o fazendeiro anda e capina, de frente pros canteiros

  // retângulo por onde os bichos andam: abaixo dos cochos (encostados na cerca do fundo)
  // e antes da cerca da frente, pra nenhum bicho ficar em cima do comedouro
  function areaCercado(x, tipo) {
    const pos = x.fazendaLayout?.[tipo]?.[0];
    if (!pos) return null;
    const [cx, cy] = pos, [pw, ph] = R.PECAS_FAZENDA[tipo].px;
    return tipo === 'galinheiro'
      ? [cx * C + 8, cy * C + 16, cx * C + pw - 24, cy * C + ph - 30]
      : [cx * C + 10, cy * C + 18, cx * C + pw - 36, cy * C + ph - 32];
  }

  function medirFazenda() {
    const cenaEl = $('.cassino-cena[data-cena="roca"]');
    if (cenaEl.hidden) return;
    const { larg, alt } = espacoCena(cenaEl);
    if (larg <= 0 || alt <= 0) return;
    const novo = escalaQueCabe(larg, alt, FAZ.w, FAZ.h, 6);
    if (novo !== kFaz) { kFaz = novo; fazEl().style.setProperty('--k', kFaz); for (const b of bichos) colocarBicho(b); }
    preencherCena(cenaEl, novo, FAZ.w, FAZ.h);
  }

  function fundoFazenda(x) {
    let h = '';
    // pinheiros no fundo (a copa sai pra cima da cena)
    for (let fx = -10; fx < FAZ.w; fx += 22) h += imgFaz('pinheiro', fx, -22 + (fx % 3) * 2, 32, 47);
    // campo: remendo de terra (9 fatias da folha da cidade) sob os 20 canteiros
    const cx = 8, cy = 32, cw = 15, ch = 5;
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      const col = i === 0 ? 0 : i === cw - 1 ? 2 : 1, lin = j === 0 ? 1 : j === ch - 1 ? 3 : 2;
      h += tile(CD, col, lin, cx + i * 16, cy + j * 16, 'chao');
    }
    // flores e tufos sutis no gramado (ficam no chão, sob qualquer construção)
    for (const [nome, fx, fy] of [['flor-amarela', 258, 126], ['flor-branca', 142, 294], ['flor-rosa', 248, 274], ['flor-vermelha', 66, 134], ['tufo', 206, 136], ['tufo', 36, 286], ['tufo', 432, 294]]) {
      h += imgFaz(nome, fx, fy, ...TAM_FLOR[nome]);
    }
    return h;
  }

  function htmlPecaFazenda(x, tipo, i, [px, py]) {
    const p = R.PECAS_FAZENDA[tipo];
    const ehCercado = tipo === 'galinheiro' || tipo === 'curral';
    const z = ehCercado ? py * C : (py + p.h) * C;
    let dentro = '';
    const [pw, ph] = p.px;
    if (tipo === 'galinheiro') {
      dentro = `<img class="faz-sprite" src="${VA}cerca-fundo-galinheiro.png" alt="">`
        + tileG(2, 4, pw - 26, 4) + tileG(3, 3, 46, 4) + tileG(4, 3, 68, 4)
        + imgFaz('feno-pequeno', 10, 4, 16, 16)
        + imgFaz('placa-galinha', pw - 18, ph - 17, 14, 13)
        + `<img class="faz-sprite faz-cerca-frente-edit" src="${VA}cerca-frente-galinheiro.png" alt="">`;
    } else if (tipo === 'curral') {
      dentro = `<img class="faz-sprite" src="${VA}cerca-fundo-curral.png" alt="">`
        + imgFaz('cocho-agua', pw - 54, 6, 44, 14)
        + imgFaz('cocho-feno', 10, 5, 44, 16)
        + imgFaz('placa-vaca', pw - 18, ph - 17, 14, 13)
        + `<img class="faz-sprite faz-cerca-frente-edit" src="${VA}cerca-frente-curral.png" alt="">`;
    } else if (tipo === 'celeiro') {
      // o telhado sai 20 px acima da área (entra nos pinheiros); feno, caixotes, lenha e caixa
      // de venda numa fileira abaixo da base do celeiro, sem um item cobrir o outro
      dentro = imgFaz('celeiro', 6, -20, 112, 128) + imgFaz('feno', 0, 112, 32, 30);
      if (x.niveis.celeiro >= 2) dentro += imgFaz('feno-pequeno', 16, 126, 16, 16);
      // caixotes do adubo (até 4) empilhados de 2 em 2
      for (let k = 0; k < Math.min(4, x.niveis.adubo || 0); k++) dentro += imgFaz('caixote', 36 + (k % 2) * 16, 126 - Math.floor(k / 2) * 13, 16, 16);
      dentro += imgFaz('lenha', 72, 127, 16, 15) + imgFaz('caixa-venda', 92, 117, 26, 25);
    } else {
      dentro = `<img class="faz-sprite" src="${VA}${tipo}.png" alt="">`;
      // pás do moinho (LPC Farm, 4 quadros de 64×64) girando em cima do silo
      if (tipo === 'moinho') dentro += `<span class="faz-pas" style="--fx:${p.w * C / 2 - 32};--fy:-16"></span>`;
      // placa na frente dizendo o que a fábrica faz (pão na padaria, leite no laticínio)
      const placa = { padaria: 'placa-pao', laticinio: 'placa-leite' }[tipo];
      if (placa) dentro += imgFaz(placa, p.w * C - 16, p.h * C - 14, 16, 15, 'faz-placa');
    }
    const frente = ehCercado
      ? `<img class="faz-cerca-frente" src="${VA}cerca-frente-${tipo}.png" alt="" style="--x:${px};--y:${py};--pw:${p.px[0]};--ph:${p.px[1]};z-index:${(py + p.h) * C}">`
      : '';
    return `<div class="faz-obj obj-${tipo}${ehCercado ? ' faz-cercado-obj' : ''}" data-faz-tipo="${tipo}" data-faz-i="${i}" role="button" tabindex="0" aria-label="${p.nome}"`
      + ` style="--x:${px};--y:${py};--w:${p.w};--h:${p.h};--pw:${p.px[0]};--ph:${p.px[1]};z-index:${z}">${dentro}</div>${frente}`;
  }

  function desenharPecasFazenda(x) {
    let h = TERRENO.fixos.map(f => `<div class="faz-fixo" style="--x:${f.x};--y:${f.y};--w:${f.w};--h:${f.h}"></div>`).join('');
    for (const [tipo, lista] of Object.entries(x.fazendaLayout || {})) {
      if (!R.PECAS_FAZENDA[tipo] || !Array.isArray(lista)) continue;
      lista.forEach((pos, i) => { h += htmlPecaFazenda(x, tipo, i, pos); });
    }
    $('.cassino-fazenda-pecas').innerHTML = h;
  }

  function desenharRoca() {
    const x = vendo(), t = agora();
    const el = fazEl();
    el.style.setProperty('--fw-grid', TERRENO.w);
    el.style.setProperty('--fh-grid', TERRENO.h);
    el.classList.toggle('editando', editandoFaz && !visitando);
    el.classList.toggle('visitando', Boolean(visitando));
    const btnEditarFaz = $('.cassino-editar-faz');
    if (btnEditarFaz) {
      btnEditarFaz.hidden = Boolean(visitando) || !R.retangulosFazenda(x).length;
      btnEditarFaz.textContent = editandoFaz ? 'Pronto' : 'Editar fazenda';
      btnEditarFaz.classList.toggle('ouro', editandoFaz);
    }
    $('.cassino-dica-edicao-faz').hidden = !editandoFaz || Boolean(visitando);

    const nova = `${visitando?.chave}|${x.canteiros.length}|${x.niveis.adubo}|${x.niveis.celeiro}|${x.bichos?.galinha.length}|${x.bichos?.vaca.length}|${x.niveis.tratador}|${JSON.stringify(x.fazendaLayout)}|${editandoFaz}`;
    if (nova !== assinaturaFaz && !arrastoFaz) {
      assinaturaFaz = nova;
      $('.cassino-fazenda-fundo').innerHTML = fundoFazenda(x);
      desenharPecasFazenda(x);
      montarBichos(x);
      medirFazenda();
    }
    // colheita (à mão ou pelo fazendeiro): o canteiro mudou de plantio desde o último desenho
    const chave = visitando?.chave ?? 'eu';
    if (plantios.chave !== chave) plantios = { chave, de: [] };
    x.canteiros.forEach((c, i) => {
      const antes = plantios.de[i];
      if (antes != null && antes !== (c?.plantado ?? null) && !filaColheita.includes(i) && filaColheita.length < 5) filaColheita.push(i);
      plantios.de[i] = c?.plantado ?? null;
    });
    let h = '';
    for (let i = 0; i < R.MELHORIAS.canteiros.valores.at(-1); i++) {
      const { x: px, y: py } = CANT(i), pos = `style="--fx:${px};--fy:${py}"`;
      if (i >= x.canteiros.length) { h += `<span class="faz-canteiro bloqueado" ${pos}></span>`; continue; }
      const c = x.canteiros[i];
      if (!c) { h += `<button type="button" class="faz-canteiro vazio" data-canteiro="${i}" ${pos} aria-label="Canteiro vazio"><span class="tempo">plantar</span></button>`; continue; }
      const dur = R.tempoCultura(x, c.cultura), falta = c.plantado + dur - t, p = Math.min(1, (t - c.plantado) / dur);
      const col = falta <= 0 ? 1 : p < 0.15 ? 5 : p < 0.4 ? 4 : p < 0.7 ? 3 : 2; // 5 = semente, 1 = pronta
      const [lin, lado] = R.CULTURAS[c.cultura].folha;
      h += `<button type="button" class="faz-canteiro${falta <= 0 ? ' pronto' : ''}" data-canteiro="${i}" ${pos} aria-label="${R.CULTURAS[c.cultura].nome}${falta <= 0 ? ', pronto' : ', falta ' + fmtTempo(falta)}${c.proxima ? ', depois ' + R.CULTURAS[c.proxima].nome : ''}">`
        + `<span class="planta" style="--tx:${lado * 6 + col};--ty:${lin}"></span><span class="tempo">${falta > 0 ? fmtTempo(falta).replace(/ h /, 'h').replace(/ (min|s)$/, '$1') : 'colher'}</span>`
        + (c.proxima ? `<span class="proxima" title="Depois: ${R.CULTURAS[c.proxima].nome}" style="${iconePlanta(c.proxima, 1.25)}"></span>` : '') + '</button>';
    }
    por($('.cassino-fazenda-canteiros'), h);
    $('.cassino-acoes-fazenda').hidden = Boolean(visitando);
    $('.cassino-acoes-fazenda [data-roca="plantar"]').textContent = x.canteiros.some(c => !c) ? 'Plantar nos vazios…' : 'Trocar todos…';
    desenharCeleiro(x);
    desenharDespensa(x);
    desenharBaloesFazenda(x, t); desenharPainelFaz(x, t);
  }

  // ---------- Editar a fazenda (mesmo esquema do salão: arrastar ou foco + setas) ----------
  function alternarEdicaoFaz(ligar = !editandoFaz) {
    editandoFaz = Boolean(ligar) && !visitando && R.retangulosFazenda(e).length > 0;
    if (editandoFaz) fecharPainelFaz();
    assinaturaFaz = '';
    desenharRoca();
  }
  async function salvarPosicaoFaz(tipo, i, nx, ny) {
    const x = e, antes = x.fazendaLayout?.[tipo]?.[i];
    if (!antes || (antes[0] === nx && antes[1] === ny)) return;
    x.fazendaLayout[tipo][i] = [nx, ny];
    const r = await pedir('mover', { mapa: 'fazenda', tipo, i, x: nx, y: ny });
    if (r.erro) { showToast(r.erro, 'error'); x.fazendaLayout[tipo][i] = antes; }
    assinaturaFaz = ''; desenharRoca();
  }
  $('.cassino-fazenda-pecas').addEventListener('pointerdown', ev => {
    const o = ev.target.closest('.faz-obj');
    if (!editandoFaz || !o || ev.button !== 0 || visitando) return;
    ev.preventDefault();
    const tipo = o.dataset.fazTipo, i = Number(o.dataset.fazI), [px, py] = e.fazendaLayout[tipo][i];
    const caixa = fazEl().getBoundingClientRect(), celula = C * kFaz;
    arrastoFaz = { o, tipo, i, px, py, nx: px, ny: py, dx: (ev.clientX - caixa.left) / celula - px, dy: (ev.clientY - caixa.top) / celula - py };
    o.setPointerCapture(ev.pointerId);
    o.classList.add('arrastando');
  });
  $('.cassino-fazenda-pecas').addEventListener('pointermove', ev => {
    if (!arrastoFaz) return;
    const caixa = fazEl().getBoundingClientRect(), celula = C * kFaz;
    arrastoFaz.nx = Math.round((ev.clientX - caixa.left) / celula - arrastoFaz.dx);
    arrastoFaz.ny = Math.round((ev.clientY - caixa.top) / celula - arrastoFaz.dy);
    const ok = R.cabeFazenda(e, arrastoFaz.tipo, arrastoFaz.nx, arrastoFaz.ny, { tipo: arrastoFaz.tipo, i: arrastoFaz.i });
    arrastoFaz.o.style.setProperty('--x', arrastoFaz.nx);
    arrastoFaz.o.style.setProperty('--y', arrastoFaz.ny);
    arrastoFaz.o.style.zIndex = 100000;
    arrastoFaz.o.classList.toggle('nao-cabe', !ok);
  });
  const soltarFaz = () => {
    if (!arrastoFaz) return;
    const a = arrastoFaz; arrastoFaz = null;
    a.o.classList.remove('arrastando', 'nao-cabe');
    if (R.cabeFazenda(e, a.tipo, a.nx, a.ny, { tipo: a.tipo, i: a.i })) salvarPosicaoFaz(a.tipo, a.i, a.nx, a.ny);
    else { if (a.nx !== a.px || a.ny !== a.py) showToast('Não cabe aí.', 'error'); assinaturaFaz = ''; desenharRoca(); }
  };
  $('.cassino-fazenda-pecas').addEventListener('pointerup', soltarFaz);
  $('.cassino-fazenda-pecas').addEventListener('pointercancel', soltarFaz);
  $('.cassino-fazenda-pecas').addEventListener('keydown', ev => {
    const o = ev.target.closest('.faz-obj');
    if (!o) return;
    const tipoObj = o.dataset.fazTipo;
    if (!editandoFaz && (ev.key === 'Enter' || ev.key === ' ')) {
      if (visitando && tipoObj !== 'barraquinha') return;
      ev.preventDefault();
      return abrirPainelFaz(tipoObj, o);
    }
    if (visitando) return;
    const seta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (!editandoFaz || !seta) return;
    ev.preventDefault();
    const tipo = tipoObj, i = Number(o.dataset.fazI), [px, py] = e.fazendaLayout[tipo][i];
    const nx = px + seta[0], ny = py + seta[1];
    if (!R.cabeFazenda(e, tipo, nx, ny, { tipo, i })) return;
    salvarPosicaoFaz(tipo, i, nx, ny).then(() => raiz.querySelector(`.faz-obj[data-faz-tipo="${tipo}"][data-faz-i="${i}"]`)?.focus());
  });

  // O bar gasta o estoque aos poucos (frações): a tela mostra porções inteiras e chama de
  // cheio quando não cabe nem mais meia porção, pra contador e aviso contarem a mesma coisa.
  const porcoesNoCeleiro = x => fmt(Math.min(R.capacidadeCeleiro(x), Math.round(R.totalEstoque(x))));
  const celeiroCheio = x => R.capacidadeCeleiro(x) - R.totalEstoque(x) < 0.5;
  // "+3 Morango" no que voa; menos de 1 porção guardada não voa (foi tudo pra feira)
  const rotuloColheita = nome => x => Math.floor(x.porcoes + 1e-6) >= 1 ? `+${fmt(Math.floor(x.porcoes + 1e-6))} ${nome}` : null;
  const avisoFeira = r => { if (r?.venda) showToast(`Celeiro cheio: ${Math.floor((r.porcoes || 0) + 1e-6) >= 1 ? `guardou ${fmt(Math.floor(r.porcoes + 1e-6))} porções e ` : ''}o resto foi pra feira por ${fmt(r.venda)} coins.`); };
  // Celeiro na coluna da direita, enquanto a aba Fazenda está aberta.
  function desenharCeleiro(x) {
    const cap = R.capacidadeCeleiro(x), total = R.totalEstoque(x), cheio = celeiroCheio(x);
    const resumo = x.niveis.bar
      ? `Fazendeiro trabalha ${R.nivel(x, 'fazendeiro')} h offline · Bar vende ${R.consumoBar(x).toFixed(1).replace('.', ',')}/h de cada (${fmt(R.rendaBar(x))} coins/h)${R.pratosNoBar(x).length ? ` · Cozinha ${fmt(R.rendaCozinha(x))} coins/h` : ''}.`
      : `Fazendeiro trabalha ${R.nivel(x, 'fazendeiro')} h offline · Sem bar, venda nas encomendas ou na feira.`;
    let h = `<div class="cassino-cartao-topo"><h3>Celeiro</h3><span>${porcoesNoCeleiro(x)} de ${fmt(cap)} porções</span></div>`
      + `<div class="cassino-barra"><div style="width:${Math.min(100, total / cap * 100)}%"></div></div>`
      + `<p>${resumo}${x.niveis.bar ? ' ' + BOTAO_AJUDA_BAR('pequeno') : ''}</p><ul>`;
    for (const [c, cu] of Object.entries(R.CULTURAS)) {
      if (!x.culturas[c]) continue;
      const q = x.estoque[c] || 0, valor = Math.floor(Math.floor(q) * R.precoVenda(c) + (x.troco || 0) + 1e-6);
      h += `<li><span class="mini" style="${iconePlanta(c, 1.5)}"></span><span>${cu.nome}</span><b>${fmt(q)}</b>`
        + (visitando ? '<span></span>' : `<button type="button" class="cassino-botao pequeno" data-vender="${c}" ${valor >= 1 ? '' : 'disabled'}>Vender ${fmt(valor)}</button>`) + '</li>';
    }
    if (cheio) h = h.replace('<ul>', '<p class="cassino-aviso">Celeiro cheio: o que não cabe vai pra feira, pela metade do preço, e cai no cofre.</p><ul>');
    por($('.cassino-celeiro'), h + '</ul>');
  }

  // ---------- Fazenda 5.2: balões pixel, painel da construção (e barraquinha) e despensa ----------
  // No lugar das placas largas ("Ovo em 8 min"): um balão pixel pequeno com ícone em cima
  // da construção só quando tem algo pronto ou faltando; o tempo fica no hover e no painel.
  // Na barraquinha, avisa quando tem vizinho no balcão, encomenda pronta ou oferta na visita.
  function resumoBarraca(x, t) {
    const ofertas = (x.barraca || []).filter(Boolean);
    const vizinhos = (x.balcao || []).filter(p => p?.itens && p.ate > t);
    const vizProntos = vizinhos.filter(p => R.podeAtender(x, p)).length;
    const encProntas = (x.encomendas || []).filter(enc => enc?.itens && R.podeEntregar(x, enc)).length;
    return { ofertas, vizinhos: vizinhos.length, vizProntos, encProntas };
  }
  function statusConstrucao(x, tipo, t) {
    if (tipo === 'celeiro') return { hover: `Celeiro · ${porcoesNoCeleiro(x)} de ${fmt(R.capacidadeCeleiro(x))} porções`, balao: null };
    if (tipo === 'barraquinha') {
      const r = resumoBarraca(x, t);
      if (visitando) {
        const hover = r.ofertas.length
          ? `Barraquinha de ${visitando.nome} · ${r.ofertas.length} item(ns) à venda (clique pra comprar)`
          : `Barraquinha de ${visitando.nome} · nada à venda agora`;
        const baloes = r.ofertas.length
          ? [{ cls: 'pronto', iconeStyle: iconeItem(r.ofertas[0].item, 1.1), qtd: r.ofertas.length, aba: 'barraca', titulo: hover }]
          : [];
        return { hover, baloes };
      }
      const partes = ['Barraquinha'];
      if (r.ofertas.length) partes.push(`${r.ofertas.length} à venda`);
      if (r.vizinhos) partes.push(`${r.vizinhos} vizinho(s) no balcão${r.vizProntos ? ` (${r.vizProntos} pronto)` : ''}`);
      if (r.encProntas) partes.push(`${r.encProntas} encomenda(s) pronta(s)`);
      if (partes.length === 1) partes.push('clique pra vender, atender vizinhos e entregar encomendas');
      const baloes = [];
      if (r.vizinhos) {
        const tituloBalcao = r.vizProntos
          ? `Balcão: ${r.vizProntos} vizinho(s) pronto(s) pra atender (${r.vizinhos} esperando)`
          : `Balcão: ${r.vizinhos} vizinho(s) esperando`;
        baloes.push({
          cls: r.vizProntos ? 'pronto' : 'espera',
          iconeCls: 'mini vizinho-mini',
          iconeStyle: `background-image:url(${corpo(1)})`,
          qtd: r.vizProntos || r.vizinhos,
          sempreQtd: true,
          aba: 'balcao',
          titulo: tituloBalcao,
        });
      }
      if (r.encProntas) {
        const tituloEnc = `Encomendas: ${r.encProntas} pronta(s) pra entregar`;
        baloes.push({
          cls: 'pronto',
          iconeStyle: `${img('cassino-local/fazenda/caixa-venda.png')};background-size:contain;background-repeat:no-repeat;background-position:center`,
          qtd: r.encProntas,
          sempreQtd: true,
          aba: 'encomendas',
          titulo: tituloEnc,
        });
      }
      return { hover: partes.join(' · '), baloes };
    }
    if (tipo === 'galinheiro' || tipo === 'curral') {
      const bTipo = tipo === 'galinheiro' ? 'galinha' : 'vaca';
      const lista = x.bichos?.[bTipo] || [], b = R.BICHOS[bTipo];
      const prontos = lista.filter(a => R.bichoPronto(a, bTipo, t)).length;
      const fome = lista.filter(a => a.comeu == null).length;
      const comendo = lista.filter(a => a.comeu != null && !R.bichoPronto(a, bTipo, t)).map(a => a.comeu + b.tempo - t);
      const nome = R.PECAS_FAZENDA[tipo].nome;
      let hover = `${nome} · ${lista.length}/${b.max}`;
      if (prontos) hover += ` · ${prontos * R.qtdBicho(bTipo)} ${R.ITENS[b.da].nome.toLowerCase()} pronto(s)`;
      else if (fome && R.quanto(x, 'racao') >= b.come) hover += ` · ${fome} com fome (clique pra dar ração)`;
      else if (fome) hover += ` · sem ração (faça no moinho)`;
      if (comendo.length) hover += ` · ${R.ITENS[b.da].nome} em ${fmtTempo(Math.min(...comendo))}`;
      if (prontos) return { hover, balao: { cls: 'pronto', icone: b.da, qtd: prontos * R.qtdBicho(bTipo) } };
      if (fome && R.quanto(x, 'racao') >= b.come) return { hover, balao: { cls: 'fome', icone: 'racao', qtd: fome > 1 ? fome : 0 } };
      if (fome) return { hover, balao: { cls: 'sem', icone: 'racao', alerta: true } };
      return { hover, balao: null };
    }
    const f = R.FABRICAS[tipo], fab = x.fabricas?.[tipo];
    if (!f || !fab) return { hover: '', balao: null };
    const prontosLista = R.prontosFabrica(fab, t);
    const prontos = prontosLista.reduce((n, p) => n + R.fazDe(x, p.receita), 0);
    const rodando = fab.fila.find(p => p.fim > t);
    let hover = f.nome;
    if (prontos) hover += ` · ${prontos} pronto(s) pra recolher`;
    if (rodando) hover += ` · ${R.ITENS[rodando.receita].nome} em ${fmtTempo(rodando.fim - t)}`;
    if (!prontos && !rodando) hover += ' · parado (clique pra produzir)';
    if (prontos) return { hover, balao: { cls: 'pronto', icone: prontosLista[0].receita, qtd: prontos } };
    return { hover, balao: null };
  }

  function desenharBaloesFazenda(x, t) {
    let h = '';
    for (const [tipo, lista] of Object.entries(x.fazendaLayout || {})) {
      const p = R.PECAS_FAZENDA[tipo];
      if (!p || !Array.isArray(lista) || !lista.length) continue;
      const st = statusConstrucao(x, tipo, t);
      const obj = raiz.querySelector(`.faz-obj[data-faz-tipo="${tipo}"][data-faz-i="0"]`);
      if (obj) {
        const tituloHover = visitando && tipo !== 'barraquinha' ? `${p.nome} de ${visitando.nome}` : st.hover;
        if (obj.title !== tituloHover) { obj.title = tituloHover; obj.setAttribute('aria-label', tituloHover); }
      }
      if (editandoFaz) continue;
      const [px, py] = lista[0];
      const bx = px + p.w / 2, by = Math.max(2, py + 0.4);
      if (st.baloes?.length) {
        const itens = st.baloes.map(b =>
          `<button type="button" class="faz-balao ${b.cls}" data-abrir-construcao="${tipo}"${b.aba ? ` data-abrir-aba="${b.aba}"` : ''} title="${esc(b.titulo)}" aria-label="${esc(b.titulo)}">`
          + `<span class="${b.iconeCls || 'mini'}" style="${b.iconeStyle}"></span>`
          + (b.sempreQtd || b.qtd > 1 ? `<span class="qtd">${b.qtd}</span>` : '')
          + '</button>'
        ).join('');
        h += `<div class="faz-baloes-grupo" style="--bx:${bx};--by:${by}">${itens}</div>`;
        continue;
      }
      if (visitando || !st.balao) continue;
      const b = st.balao;
      h += `<button type="button" class="faz-balao ${b.cls}" data-abrir-construcao="${tipo}" style="--bx:${bx};--by:${by}" title="${esc(st.hover)}" aria-label="${esc(st.hover)}">`
        + `<span class="mini" style="${iconeItem(b.icone, 1.1)}"></span>`
        + (b.qtd > 1 ? `<span class="qtd">${b.qtd}</span>` : '')
        + (b.alerta ? '<span class="alerta" aria-hidden="true">!</span>' : '')
        + '</button>';
    }
    por($('.cassino-fazenda-cercados'), h);
  }

  function fecharPainelFaz() {
    construcaoAberta = null;
    const p = $('.cassino-painel-faz');
    if (p) { p.hidden = true; p.classList.remove('painel-barraquinha'); }
  }
  function manterPainelNaTela() {
    const pop = $('.cassino-painel-faz');
    if (!pop || pop.hidden) return;
    const w = pop.offsetWidth || 320, h = pop.offsetHeight || 220;
    const left = Math.max(8, Math.min(innerWidth - w - 8, parseFloat(pop.style.left) || 8));
    const top = Math.max(8, Math.min(innerHeight - h - 8, parseFloat(pop.style.top) || 8));
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }
  function posicionarPainelFaz(ancora) {
    const pop = $('.cassino-painel-faz');
    if (!ancora || pop.hidden) return;
    const r = ancora.getBoundingClientRect();
    const w = pop.offsetWidth || 320, h = pop.offsetHeight || 220;
    let left = r.right + 10;
    if (left + w > innerWidth - 8) left = r.left - w - 10;
    if (left < 8) left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    const top = Math.max(8, Math.min(innerHeight - h - 8, r.top));
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }
  function abrirPainelFaz(tipo, ancora, abaInicial) {
    if (editandoFaz || !R.PECAS_FAZENDA[tipo] || tipo === 'celeiro') return; // o celeiro fica no cartão do lado
    if (visitando && tipo !== 'barraquinha') return;
    construcaoAberta = tipo;
    if (tipo === 'barraquinha' && !visitando) {
      if (abaInicial && ABAS_BARRACA.some(a => a.id === abaInicial)) abaBarraca = abaInicial;
      carregarAmigos(true);
    }
    $('.cassino-sementes').hidden = true;
    const pop = $('.cassino-painel-faz');
    pop.hidden = false;
    desenharPainelFaz(vendo(), agora());
    posicionarPainelFaz(ancora || raiz.querySelector(`.faz-obj[data-faz-tipo="${tipo}"]`));
    pop.querySelector('button:not([disabled])')?.focus();
  }
  const listaItens = itens => Object.entries(itens).map(([k, q]) => `${q} ${R.nomeDe(k)}`).join(' + ');
  // 5.2.4: banca de feira. Cada vaga é um caixote de madeira: vazio mostra o +, ocupado
  // mostra o item grande, quantos e o preço numa etiqueta pendurada.
  function htmlBarraca(x) {
    const dono = visitando ? visitando.nome : null;
    let h = `<div class="cassino-barraca painel-aba-corpo"><p class="painel-dica">${dono ? 'Compre itens que este amigo colocou à venda.' : 'Os amigos compram quando visitam sua fazenda.'}</p><ul class="banca">`;
    (x.barraca || []).forEach((o, vaga) => {
      if (!o) {
        h += dono ? '<li class="banca-vaga vazia"><span class="caixote"></span><small>Vaga vazia</small></li>'
          : `<li class="banca-vaga vazia"><button type="button" class="banca-por" data-barraca-vaga="${vaga}" aria-label="Pôr à venda na vaga ${vaga + 1}"><span class="caixote"></span><span class="mais" aria-hidden="true">+</span><small>Pôr à venda</small></button></li>`;
        return;
      }
      const pode = dono && saldo != null && saldo >= o.preco;
      h += `<li class="banca-vaga"><span class="caixote"></span><span class="item" style="${iconeItem(o.item, 2.5)}" role="img" aria-label="${R.nomeDe(o.item)}"></span>`
        + `<span class="qtd">×${fmt(o.qtd)}</span><span class="etiqueta" title="${fmt(o.qtd)} ${R.nomeDe(o.item)} por ${fmt(o.preco)} coins">${fmt(o.preco)}</span>`
        + `<small class="nome">${R.nomeDe(o.item)}</small>`
        + (dono ? `<button type="button" class="cassino-botao pequeno verde" data-comprar-vaga="${vaga}" ${pode ? '' : 'disabled'}>Comprar</button>`
          : `<button type="button" class="cassino-botao pequeno banca-tirar" data-tirar-barraca="${vaga}">Tirar</button>`) + '</li>';
    });
    return h + '</ul></div>';
  }
  function corVizinho(amigo) {
    if (/^#[0-9a-f]{6}$/i.test(amigo?.cor || '')) return amigo.cor;
    let h = 0;
    for (const ch of String(amigo?.chave || amigo?.nome || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return CORES_VIZINHO[h % CORES_VIZINHO.length];
  }
  function vizinhoDe(p) {
    if (!listaAmigos || !listaAmigos.length) return null;
    // Ordenação por chave mantém o mesmo amigo pro mesmo pedido p.n mesmo se o ranking mudar.
    const ordenados = [...listaAmigos].sort((a, b) => a.chave.localeCompare(b.chave));
    return ordenados[Math.abs(Math.floor(Number(p.n) || 0)) % ordenados.length];
  }
  function avatarVizinhoHtml(amigo) {
    const cor = corVizinho(amigo);
    const memberAvatarUrl = amigo.avatarV && serverUrl && appState?.assetKey
      ? `${serverUrl}/api/member-avatar/${encodeURIComponent(amigo.chave)}?v=${encodeURIComponent(amigo.avatarV)}&access=${encodeURIComponent(appState.assetKey)}`
      : '';
    const miolo = avatar
      ? avatar({ name: amigo.nome, avatarV: amigo.avatarV, avatarCrop: amigo.avatarCrop, memberAvatarUrl })
      : `<span>${esc((amigo.nome || '?').trim().slice(0, 2).toUpperCase())}</span>`;
    return `<span class="balcao-foto" style="background-color:${cor}" aria-hidden="true">${miolo}</span>`;
  }
  function htmlBalcao(x, t) {
    let h = `<div class="cassino-balcao painel-aba-corpo"><p class="painel-dica">Vizinhos pagam ${String(R.BALCAO.premio).replace('.', ',')}× o valor · esperam ${fmtTempo(R.BALCAO.prazo)}.</p><ul class="balcao-lista">`;
    (x.balcao || []).forEach((p, i) => {
      if (!p.itens) {
        h += `<li class="balcao-card esperando">${ICONE_RELOGIO}<span>Próximo vizinho em <b>${fmtTempo(Math.max(0, p.volta - t))}</b></span></li>`;
        return;
      }
      const amigo = vizinhoDe(p);
      const nome = amigo ? amigo.nome : 'Vizinho';
      const retrato = amigo
        ? avatarVizinhoHtml(amigo)
        : `<span class="vizinho" style="${iconeCorpo(1 + i % 3)}" aria-hidden="true"></span>`;
      const itens = Object.entries(p.itens).map(([k, q]) => {
        const tem = Math.floor(R.quanto(x, k));
        return `<span class="pedido${tem >= q ? ' ok' : ''}" title="${R.nomeDe(k)}: tem ${fmt(tem)} de ${fmt(q)}"><span class="mini" style="${iconeItem(k)}"></span><span>${fmt(Math.min(tem, q))}/${fmt(q)}</span></span>`;
      }).join('');
      const pode = R.podeAtender(x, p);
      const falta = Math.max(0, p.ate - t);
      const logo = falta < 2 * R.MIN;
      // Passos de 5% evitam reescrever o HTML (e recarregar fotos) a cada segundo.
      const pct = Math.max(0, Math.min(100, Math.round((falta / R.BALCAO.prazo) * 20) * 5));
      h += `<li class="balcao-card${pode ? ' pronto' : ''}">`
        + `<div class="balcao-topo">${retrato}`
        + `<div class="balcao-quem"><strong title="${esc(nome)}">${esc(nome)}</strong><span>quer…</span></div>`
        + `<button type="button" class="cassino-botao pequeno so-icone balcao-dispensar" data-dispensar="${i}" aria-label="Dispensar ${esc(nome)}" title="Dispensar (outro chega logo)">${ICONE_FECHAR}</button></div>`
        + `<div class="balcao-meio"><div class="itens">${itens}</div>`
        + `<button type="button" class="cassino-botao pequeno verde balcao-atender" data-atender="${i}" ${pode ? '' : 'disabled'} aria-label="Atender ${esc(nome)}: ${listaItens(p.itens)} por ${fmt(p.paga)} coins"><span>Atender</span><b class="valor">+${fmt(p.paga)}</b></button></div>`
        + `<div class="balcao-rodape"><span class="balcao-barra${logo ? ' logo' : ''}" aria-hidden="true"><i style="width:${pct}%"></i></span>`
        + `<small class="sai${logo ? ' logo' : ''}">${ICONE_RELOGIO}sai em ${fmtTempo(falta)}</small></div>`
        + '</li>';
    });
    return h + '</ul></div>';
  }
  function htmlEncomendas(x, t) {
    let h = `<div class="cassino-encomendas painel-aba-corpo"><p class="painel-dica">Pagam ${String(R.ENCOMENDAS.premio).replace('.', ',')}× o bar com a colheita do celeiro. Pedido parado vence em ${fmtTempo(R.ENCOMENDAS.validade)}.</p><ul class="encomendas-lista">`;
    (x.encomendas || []).forEach((enc, i) => {
      if (!enc.itens) {
        h += `<li class="encomenda-card esperando">${ICONE_RELOGIO}<span>Novo pedido em <b>${fmtTempo(Math.max(0, enc.volta - t))}</b></span></li>`;
        return;
      }
      const itens = Object.entries(enc.itens).map(([c, q]) => {
        const tem = Math.floor(x.estoque[c] || 0);
        return `<span class="pedido${tem >= q ? ' ok' : ''}" title="${R.CULTURAS[c].nome}: tem ${fmt(tem)} de ${fmt(q)}"><span class="mini" style="${iconePlanta(c, 1.5)}"></span><span>${fmt(Math.min(tem, q))}/${fmt(q)}</span></span>`;
      }).join('');
      const pode = R.podeEntregar(x, enc);
      const faltaVence = enc.vence != null ? Math.max(0, enc.vence - t) : null;
      const venceLogo = faltaVence != null && faltaVence < R.HORA;
      const venceTxt = faltaVence != null ? `<small class="vence${venceLogo ? ' logo' : ''}" title="Vence em ${fmtTempo(faltaVence)} e chega outro">${ICONE_RELOGIO}vence em ${fmtTempo(faltaVence)}</small>` : '';
      h += `<li class="encomenda-card${pode ? ' pronto' : ''}">`
        + `<div class="encomenda-topo"><span class="caixote-mini" aria-hidden="true"></span><div class="encomenda-meta"><strong>Caixa #${i + 1}</strong>${venceTxt}</div>`
        + `<span class="etiqueta" title="Paga ${fmt(enc.paga)} coins">+${fmt(enc.paga)}</span></div>`
        + `<div class="itens">${itens}</div>`
        + `<div class="encomenda-acoes">`
        + `<button type="button" class="cassino-botao pequeno verde encomenda-entregar" data-entregar="${i}" ${pode ? '' : 'disabled'} aria-label="Entregar encomenda: ${listaItens(enc.itens)} por ${fmt(enc.paga)} coins">Entregar</button>`
        + `<button type="button" class="cassino-botao pequeno encomenda-trocar" data-trocar-encomenda="${i}" title="Descartar; outro chega em ${fmtTempo(R.ENCOMENDAS.troca)}" aria-label="Trocar pedido">Trocar</button>`
        + '</div></li>';
    });
    return h + '</ul></div>';
  }
  function desenharPainelFaz(x, t) {
    const pop = $('.cassino-painel-faz');
    if (!pop) return;
    if (!construcaoAberta || editandoFaz || cena !== 'roca' || (visitando && construcaoAberta !== 'barraquinha')) {
      pop.hidden = true; pop.classList.remove('painel-barraquinha'); return;
    }
    const tipo = construcaoAberta;
    const p = R.PECAS_FAZENDA[tipo];
    if (!p || !x.fazendaLayout?.[tipo]?.length) { fecharPainelFaz(); return; }
    pop.classList.toggle('painel-barraquinha', tipo === 'barraquinha');
    let h = '';
    if (tipo === 'barraquinha') {
      if (visitando) {
        h += `<div class="cassino-painel-faz-topo"><span class="icone" style="${ICONE_CONSTRUCAO.barraquinha}"></span><div><h4>Barraquinha de ${esc(visitando.nome)}</h4><small>Compre o que precisar</small></div>`
          + `<button type="button" class="cassino-botao pequeno so-icone" data-fechar-painel-faz aria-label="Fechar">${ICONE_FECHAR}</button></div>`;
        h += htmlBarraca(x);
      } else {
        const r = resumoBarraca(x, t);
        const badges = {
          barraca: r.ofertas.length ? `<span class="aba-badge">${r.ofertas.length}</span>` : '',
          balcao: r.vizinhos ? `<span class="aba-badge${r.vizProntos ? ' pronto' : ''}">${r.vizProntos || r.vizinhos}</span>` : '',
          encomendas: r.encProntas ? `<span class="aba-badge pronto">${r.encProntas}</span>` : '',
        };
        h += `<div class="cassino-painel-faz-topo"><span class="icone" style="${ICONE_CONSTRUCAO.barraquinha}"></span><div><h4>Barraquinha</h4><small>Vendas, balcão e encomendas</small></div>`
          + `<button type="button" class="cassino-botao pequeno so-icone" data-fechar-painel-faz aria-label="Fechar">${ICONE_FECHAR}</button></div>`;
        h += `<div class="painel-faz-abas" role="tablist" aria-label="Seções da barraquinha">`
          + ABAS_BARRACA.map(a => `<button type="button" role="tab" data-barraca-aba="${a.id}" aria-selected="${String(a.id === abaBarraca)}">${a.nome}${badges[a.id]}</button>`).join('')
          + '</div>';
        if (abaBarraca === 'balcao') h += htmlBalcao(x, t);
        else if (abaBarraca === 'encomendas') h += htmlEncomendas(x, t);
        else h += htmlBarraca(x);
      }
    } else if (tipo === 'galinheiro' || tipo === 'curral') {
      const bTipo = tipo === 'galinheiro' ? 'galinha' : 'vaca';
      const b = R.BICHOS[bTipo], lista = x.bichos?.[bTipo] || [];
      const prontos = lista.filter(a => R.bichoPronto(a, bTipo, t)).length;
      const fome = lista.filter(a => a.comeu == null).length;
      const comendo = lista.filter(a => a.comeu != null && !R.bichoPronto(a, bTipo, t)).map(a => a.comeu + b.tempo - t).sort((a, c) => a - c);
      const racao = Math.floor(R.quanto(x, 'racao'));
      const podeAlimentar = fome > 0 && racao >= b.come;
      const custoMais = R.custoBicho(x, bTipo);
      const podeMais = custoMais != null && saldo != null && saldo >= custoMais;
      h += `<div class="cassino-painel-faz-topo"><span class="icone" style="${ICONE_CONSTRUCAO[tipo]}"></span><div><h4>${p.nome}</h4><small>${lista.length} de ${b.max} ${b.nome.toLowerCase()}s · dá ${R.qtdBicho(bTipo) > 1 ? R.qtdBicho(bTipo) + ' ' : ''}${R.ITENS[b.da].nome.toLowerCase()}${R.qtdBicho(bTipo) > 1 ? 's' : ''} em ${fmtTempo(b.tempo)}</small></div>`
        + `<button type="button" class="cassino-botao pequeno so-icone" data-fechar-painel-faz aria-label="Fechar">${ICONE_FECHAR}</button></div>`;
      h += '<ul class="bicho-resumo">';
      if (prontos) h += `<li class="pronto"><span class="mini" style="${iconeItem(b.da, 1.1)}"></span><strong>${prontos * R.qtdBicho(bTipo)} ${R.ITENS[b.da].nome.toLowerCase()}(s) pronto(s)</strong><span class="tempo">pronto</span></li>`;
      if (comendo.length) h += `<li><span class="mini" style="${iconeItem(b.da, 1.1)}"></span><span>${comendo.length} produzindo</span><span class="tempo">em ${fmtTempo(comendo[0])}</span></li>`;
      if (fome) h += `<li><span class="mini" style="${iconeItem('racao', 1.1)}"></span><span>${fome} com fome</span><span class="tempo">${b.come} ração cada</span></li>`;
      h += '</ul>';
      h += '<div class="painel-acoes">';
      if (prontos) h += `<button type="button" class="cassino-botao verde" data-bicho="${bTipo}" data-bicho-acao="recolher">Recolher ${prontos * R.qtdBicho(bTipo)} ${R.ITENS[b.da].nome.toLowerCase()}(s)</button>`;
      if (fome) h += `<button type="button" class="cassino-botao ouro" data-bicho="${bTipo}" data-bicho-acao="alimentar" ${podeAlimentar ? '' : 'disabled'}>Dar ração (${fome})</button>`;
      h += '</div>';
      h += `<p class="painel-dica">${fome && !podeAlimentar ? `Falta ração na despensa (tem ${fmt(racao)}). Faça ração no moinho.` : `Você tem ${fmt(racao)} ração(ões) na despensa.`}</p>`;
      if (custoMais != null) {
        h += `<div class="painel-rodape"><span>Adicionar mais 1 ${b.nome.toLowerCase()}</span>`
          + `<button type="button" class="cassino-preco${podeMais ? ' pode' : ''}" data-tipo="bicho" data-id="${bTipo}" ${podeMais ? '' : 'aria-disabled="true"'}>${fmt(custoMais)}</button></div>`;
      }
    } else {
      const f = R.FABRICAS[tipo], fab = x.fabricas?.[tipo];
      const prontos = R.prontosFabrica(fab, t).reduce((n, it) => n + R.fazDe(x, it.receita), 0);
      const rodando = fab.fila.find(it => it.fim > t);
      let fila = fab.fila.map(it => {
        const r = R.RECEITAS[it.receita], feito = it.fim <= t;
        const prog = it === rodando ? Math.min(1, Math.max(0, 1 - (it.fim - t) / r.tempo)) : feito ? 1 : 0;
        // 5.2.4: forno. O que está fazendo brilha e mostra o tempo; o pronto ganha o ✓.
        const quando = feito ? 'pronto' : it === rodando ? fmtTempo(it.fim - t) : 'na fila';
        return `<span class="slot${feito ? ' pronto' : it === rodando ? ' assando' : ''}" title="${R.ITENS[it.receita].nome}: ${quando}"><span class="mini" style="${iconeItem(it.receita, 2)}"></span><i style="--p:${prog}"></i><small>${quando}</small></span>`;
      }).join('');
      for (let j = fab.fila.length; j < R.filaDe(x, tipo); j++) fila += '<span class="slot vazio"></span>';
      const receitas = Object.entries(R.RECEITAS).filter(([, r]) => r.fabrica === tipo).map(([k, r]) => {
        const pode = Object.entries(r.pede).every(([c, q]) => R.quanto(x, c) >= q - 1e-9) && fab.fila.length < R.filaDe(x, tipo);
        const pede = Object.entries(r.pede).map(([c, q]) => `<span class="ing${R.quanto(x, c) >= q - 1e-9 ? '' : ' falta'}"><span class="mini" style="${iconeItem(c, 1)}"></span>${q}</span>`).join('');
        return `<button type="button" class="receita" data-produzir="${k}" ${pode ? '' : 'disabled'} aria-label="Fazer ${R.ITENS[k].nome} com ${listaItens(r.pede)}, ${fmtTempo(r.tempo)}">`
          + `<span class="mini" style="${iconeItem(k)}"></span><b>${R.ITENS[k].nome}${R.fazDe(x, k) > 1 ? ` ×${R.fazDe(x, k)}` : ''}</b><small>${pede} · ${fmtTempo(r.tempo)}</small></button>`;
      }).join('');
      h += `<div class="cassino-painel-faz-topo"><span class="icone" style="${ICONE_CONSTRUCAO[tipo]}"></span><div><h4>${f.nome}</h4><small>Fila de até ${R.filaDe(x, tipo)} receitas</small></div>`
        + `<button type="button" class="cassino-botao pequeno so-icone" data-fechar-painel-faz aria-label="Fechar">${ICONE_FECHAR}</button></div>`;
      h += `<div class="fila-linha"><span class="fila">${fila}</span>`
        + (prontos ? `<button type="button" class="cassino-botao pequeno verde" data-recolher-fabrica="${tipo}">Recolher ${prontos}</button>` : '')
        + '</div>';
      h += `<p class="fila-status">${rodando ? `${R.ITENS[rodando.receita].nome}: falta ${fmtTempo(rodando.fim - t)}` : prontos ? `${prontos} pronto(s) pra recolher!` : 'Fila vazia — escolha uma receita abaixo.'}</p>`;
      h += `<div class="receitas">${receitas}</div>`;
    }
    por(pop, h);
    manterPainelNaTela();
  }

  // Despensa compacta na coluna da direita (as fábricas ficam no painel de cada construção).
  // Mantém a venda na feira dos itens (data-vender-item) dentro do resumo expansível.
  function desenharDespensa(x) {
    if (visitando || !x.despensa) return;
    const el = $('.cassino-despensa');
    const cap = R.capacidadeDespensa(x), total = R.totalDespensa(x);
    let chips = '', lista = '', algum = false;
    for (const [k, it] of Object.entries(R.ITENS)) {
      const q = Math.floor(x.despensa[k] || 0);
      if (!q) continue;
      algum = true;
      chips += `<span class="despensa-chip" title="${it.nome}: ${fmt(q)}"><span class="mini" style="${iconeItem(k, 1.1)}"></span><b>${fmt(q)}</b></span>`;
      const valor = Math.floor(q * it.valor * R.VENDA_DIRETA + (x.troco || 0) + 1e-6);
      lista += `<li><span class="mini" style="${iconeItem(k)}"></span><span>${it.nome}</span><b>${fmt(q)}</b><button type="button" class="cassino-botao pequeno" data-vender-item="${k}" aria-label="Vender ${q} ${it.nome} na feira por ${fmt(valor)}">Vender ${fmt(valor)}</button></li>`;
    }
    if (!algum) lista = '<li class="vazio">Vazia. Clique no moinho ou cercado na fazenda pra produzir.</li>';
    const aviso = total >= cap ? '<p class="cassino-aviso">Despensa cheia: o que fica pronto espera no bicho ou na fábrica.</p>' : '';
    const sumario = `<span class="despensa-titulo"><b>Despensa</b><small>${fmt(total)}/${fmt(cap)}</small></span>`
      + (chips ? `<span class="despensa-chips">${chips}</span>` : '<span class="despensa-vazio-tag">vazia</span>');
    const corpo = `<div class="cassino-barra"><div style="width:${Math.min(100, total / cap * 100)}%"></div></div>${aviso}<ul>${lista}</ul>`;
    let det = el.querySelector('.cassino-despensa-det');
    if (!det) {
      el.innerHTML = `<details class="cassino-despensa-det"><summary></summary><div class="despensa-corpo"></div></details>`;
      det = el.querySelector('.cassino-despensa-det');
    }
    por(det.querySelector('summary'), sumario);
    por(det.querySelector('.despensa-corpo'), corpo);
  }

  // Põe o balão ao lado do botão que abriu, sem sair da janela.
  function posicionarPop(pop, alvo) {
    pop.hidden = false;
    const r = alvo.getBoundingClientRect();
    let left = r.right + 8;
    if (left + pop.offsetWidth > innerWidth - 8) left = r.left - pop.offsetWidth - 8;
    if (left < 8) left = Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, (innerWidth - pop.offsetWidth) / 2));
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(Math.max(8, Math.min(innerHeight - pop.offsetHeight - 8, r.top)))}px`;
  }
  // Formulário de pôr à venda, no mesmo balão das sementes.
  function abrirBarraca(vaga, alvo) {
    const pop = $('.cassino-sementes');
    const opcoes = [...Object.keys(R.CULTURAS), ...Object.keys(R.ITENS)].filter(k => Math.floor(R.quanto(e, k)) >= 1);
    if (!opcoes.length) return showToast('Nada pra vender ainda: colha ou recolha alguma coisa.');
    pop.innerHTML = `<p class="pop-titulo">Pôr à venda</p><form class="barraca-form" data-vaga="${vaga}">`
      + `<label>O quê <select data-campo="item">${opcoes.map(k => `<option value="${k}">${R.nomeDe(k)} (tem ${fmt(Math.floor(R.quanto(e, k)))})</option>`).join('')}</select></label>`
      + `<label>Quantos <input data-campo="qtd" type="number" inputmode="numeric" min="1" step="1" value="1"></label>`
      + `<label>Preço <input data-campo="preco" type="number" inputmode="numeric" min="1" step="1"></label><small class="faixa"></small>`
      + `<button type="button" class="cassino-botao verde" data-por-barraca="${vaga}">Pôr na barraquinha</button></form>`;
    ajustarBarraca(pop, 'item');
    posicionarPop(pop, alvo);
    pop.querySelector('select').focus();
  }
  // 5.2.4: o campo não se corrige sozinho enquanto a pessoa digita (dava pra apagar o preço
  // e ele voltava na hora). Só avisa o que está fora e trava o botão; trocar o item sugere
  // quantidade e preço, e mudar a quantidade acompanha o preço enquanto ninguém mexeu nele.
  function ajustarBarraca(pop, mudou) {
    const form = pop.querySelector('.barraca-form');
    const item = pop.querySelector('[data-campo="item"]').value, qtdEl = pop.querySelector('[data-campo="qtd"]'), precoEl = pop.querySelector('[data-campo="preco"]');
    const max = Math.min(R.BARRACA.maxQtd, Math.floor(R.quanto(e, item)));
    qtdEl.max = max;
    if (mudou === 'item') { qtdEl.value = Math.min(max, Math.max(1, Math.floor(Number(qtdEl.value) || 1))); delete form.dataset.precoMexido; }
    if (mudou === 'preco') form.dataset.precoMexido = '1';
    const qtd = Number(qtdEl.value), qtdOk = qtdEl.value !== '' && Number.isInteger(qtd) && qtd >= 1 && qtd <= max;
    const [min, maxP] = R.faixaPreco(item, qtdOk ? qtd : 1);
    const justo = Math.max(1, Math.round(R.valorDe(item) * (qtdOk ? qtd : 1)));
    precoEl.min = min; precoEl.max = maxP;
    if (qtdOk && mudou !== 'preco' && !form.dataset.precoMexido) precoEl.value = Math.min(maxP, Math.max(min, justo));
    const preco = Number(precoEl.value), precoOk = precoEl.value !== '' && Number.isInteger(preco) && preco >= min && preco <= maxP;
    qtdEl.toggleAttribute('aria-invalid', !qtdOk); precoEl.toggleAttribute('aria-invalid', qtdOk && !precoOk);
    const faixa = pop.querySelector('.faixa');
    faixa.classList.toggle('erro', !qtdOk || !precoOk);
    faixa.textContent = !qtdOk ? `Quantidade de 1 a ${fmt(max)}.` : `De ${fmt(min)} a ${fmt(maxP)} coins (valor justo: ${fmt(justo)}).`;
    pop.querySelector('[data-por-barraca]').disabled = !qtdOk || !precoOk;
  }
  // 5.2.4: vender na feira escolhendo quantos (celeiro e despensa); começa em "tudo".
  const valorFeira = (tipo, k, n) => Math.floor(n * (tipo === 'item' ? R.ITENS[k].valor * R.VENDA_DIRETA : R.precoVenda(k)) + (e.troco || 0) + 1e-6);
  function abrirVenda(tipo, k, alvo) {
    const pop = $('.cassino-sementes');
    const tem = Math.floor(tipo === 'item' ? R.quanto(e, k) : e.estoque[k] || 0);
    if (tem < 1) return;
    pop.innerHTML = `<p class="pop-titulo">Vender ${esc(R.nomeDe(k))} na feira</p><form class="barraca-form venda-form" data-venda-tipo="${tipo}" data-venda-k="${k}">`
      + `<label>Quantos (tem ${fmt(tem)}) <span class="venda-linha"><input data-campo="qtd-barra" type="range" min="1" max="${tem}" step="1" value="${tem}" aria-label="Quantos vender">`
      + `<input data-campo="qtd" type="number" inputmode="numeric" min="1" max="${tem}" step="1" value="${tem}"></span></label>`
      + `<span class="venda-atalhos"><button type="button" data-venda-parte="0.25">¼</button><button type="button" data-venda-parte="0.5">Metade</button><button type="button" data-venda-parte="1">Tudo</button></span>`
      + `<small class="faixa"></small><button type="button" class="cassino-botao verde" data-confirmar-venda></button></form>`;
    ajustarVenda(pop);
    posicionarPop(pop, alvo);
    pop.querySelector('[data-campo="qtd"]').select();
  }
  function ajustarVenda(pop, origem) {
    const form = pop.querySelector('.venda-form'), { vendaTipo: tipo, vendaK: k } = form.dataset;
    const barra = pop.querySelector('[data-campo="qtd-barra"]'), campo = pop.querySelector('[data-campo="qtd"]'), max = Number(campo.max);
    if (origem === 'barra') campo.value = barra.value;
    const n = Number(campo.value), ok = campo.value !== '' && Number.isInteger(n) && n >= 1 && n <= max;
    if (ok && origem !== 'barra') barra.value = n;
    campo.toggleAttribute('aria-invalid', !ok);
    const faixa = pop.querySelector('.faixa');
    faixa.classList.toggle('erro', !ok);
    faixa.textContent = ok ? 'A feira paga metade do preço do bar.' : `De 1 a ${fmt(max)}.`;
    const bt = pop.querySelector('[data-confirmar-venda]');
    bt.disabled = !ok;
    bt.textContent = ok ? `Vender ${fmt(n)} por ${fmt(valorFeira(tipo, k, n))}` : 'Vender';
  }
  $('.cassino-sementes').addEventListener('input', ev => {
    const pop = $('.cassino-sementes');
    if (pop.querySelector('.venda-form')) return ajustarVenda(pop, ev.target.dataset.campo === 'qtd-barra' ? 'barra' : 'campo');
    if (pop.querySelector('.barraca-form')) ajustarBarraca(pop, ev.target.dataset.campo);
  });
  $('.cassino-sementes').addEventListener('click', ev => {
    const parte = ev.target.closest('[data-venda-parte]');
    if (!parte) return;
    const pop = $('.cassino-sementes'), campo = pop.querySelector('.venda-form [data-campo="qtd"]');
    campo.value = Math.max(1, Math.floor(Number(campo.max) * Number(parte.dataset.vendaParte)));
    ajustarVenda(pop, 'campo');
  });
  $('.cassino-sementes').addEventListener('submit', ev => ev.preventDefault());

  // Fazendeiro passeia entre os canteiros, o poço e o celeiro; galinhas e vaca ciscam na
  // frente. Cada animação é uma lista de quadros da folha.
  // Bichos da VectoRaith: folha de 3 quadros por 4 direções (baixo, esquerda, direita,
  // cima). Andar = 0-1-2-1; parado = o do meio; ciscar/ruminar = andar no lugar.
  const DIRECAO_VA = { baixo: 0, esquerda: 1, direita: 2, cima: 3 };
  const bichoVA = (papel, arquivo, q, area, vel) => ({ [papel]: {
    w: q, h: q, pe: [q / 2, q - 1], direcoes: DIRECAO_VA, area, vel,
    andar: { url: `${VA}${arquivo}.png`, folha: [q * 3, q * 4], q: [0, 1, 2, 1], ms: 150 },
    parado: { url: `${VA}${arquivo}.png`, folha: [q * 3, q * 4], q: [1], ms: 400 },
    gesto: { url: `${VA}${arquivo}.png`, folha: [q * 3, q * 4], q: [1, 0, 1, 2], ms: 200, vezes: 2 },
  } });
  const SPRITE = {
    // fazendeiro da VectoRaith: o andar (16×32) foi centrado em quadros de 32×32 com os pés
    // na mesma linha do capinar, pra trocar de animação sem pular
    fazendeiro: {
      w: 32, h: 32, pe: [16, 25], direcoes: DIRECAO_VA,
      andar: { url: `${VA}fazendeiro-andar.png`, folha: [96, 128], q: [0, 1, 2, 1], ms: 140 },
      parado: { url: `${VA}fazendeiro-andar.png`, folha: [96, 128], q: [1], ms: 400 },
      gesto: { url: `${VA}fazendeiro-enxada.png`, folha: [96, 128], q: [0, 1, 2], ms: 160, vezes: 3 },
    },
    ...bichoVA('galinha', 'galinha', 16, 'galinheiro', 12),
    // tratador (5.2): o fazendeiro com a roupa recolorida (scripts/tratador-sprite.py)
    tratador: {
      w: 32, h: 32, pe: [16, 25], direcoes: DIRECAO_VA, vel: 18,
      andar: { url: `${VA}tratador-andar.png`, folha: [96, 128], q: [0, 1, 2, 1], ms: 140 },
      parado: { url: `${VA}tratador-andar.png`, folha: [96, 128], q: [1], ms: 400 },
      gesto: { url: `${VA}tratador-enxada.png`, folha: [96, 128], q: [0, 1, 2], ms: 160, vezes: 3 },
    },
    ...bichoVA('pintinho', 'pintinho', 16, 'galinheiro', 10),
    ...bichoVA('vaca', 'vaca', 24, 'pasto', 7),
    ...bichoVA('vaca-marrom', 'vaca-marrom', 24, 'pasto', 7),
  };
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
  let bichos = [], filaColheita = [], plantios = { chave: null, de: [] };
  function montarBichos(x) {
    const camada = $('.cassino-fazenda-bichos');
    camada.innerHTML = ''; bichos = [];
    // cor: coluna inicial na folha das galinhas (0 marrom, 4 branca)
    const novo = (papel, fx, fy, cor = 0, dono = null) => {
      const sp = SPRITE[papel], el = document.createElement('span');
      if (dono) el.style.setProperty('--balao-pronto', `url(cassino/${R.ITENS[R.BICHOS[dono[0]].da].icone}.png)`);
      el.className = `faz-bicho faz-${papel}`;
      el.style.setProperty('--w', sp.w); el.style.setProperty('--h', sp.h); el.style.setProperty('--e', sp.esc || 1);
      camada.append(el);
      const b = { el, papel, sp, cor, fx, fy, dono, alvo: null, dir: 'baixo', anim: null, t0: 0, espera: performance.now() + Math.random() * 3000 };
      animacao(b, 'parado', performance.now() - Math.random() * 2000);
      colocarBicho(b); bichos.push(b);
    };
    novo('fazendeiro', 140, FRENTE);
    // tratador: anda entre os cercados e as fábricas
    if (x.niveis.tratador) novo('tratador', ...livreMaisPerto(x, [200, FRENTE + 40]));
    // 5.2: um sprite por bicho comprado, andando dentro da posição atual do galinheiro/curral
    const galinhas = Math.min(R.BICHOS.galinha.max, x.bichos?.galinha.length || 0), vacas = Math.min(R.BICHOS.vaca.max, x.bichos?.vaca.length || 0);
    const ag = areaCercado(x, 'galinheiro'), ac = areaCercado(x, 'curral');
    if (ag && galinhas) {
      for (let i = 0; i < galinhas; i++) novo('galinha', ag[0] + (i % 4) * 22 + 4, ag[1] + Math.floor(i / 4) * 10, 0, ['galinha', i]);
      novo('pintinho', ag[2] - 8, ag[3] - 2);
    }
    if (ac && vacas) {
      for (let i = 0; i < vacas; i++) novo(i % 2 ? 'vaca-marrom' : 'vaca', ac[0] + i * (ac[2] - ac[0]) / Math.max(1, vacas - 1 || 1), ac[1] + (i % 2) * (ac[3] - ac[1]), 0, ['vaca', i]);
    }
  }
  function animacao(b, nome, t) {
    if (b.anim === nome) return;
    const a = b.sp[nome];
    b.anim = nome; b.t0 = t; b.quadro = -1;
    b.el.style.backgroundImage = `url(${a.url})`;
    b.el.style.setProperty('--sw', a.folha[0]); b.el.style.setProperty('--sh', a.folha[1]);
  }
  // troca o quadro conforme o tempo; devolve true quando um gesto (vezes) terminou
  function quadroBicho(b, t) {
    const a = b.sp[b.anim], n = a.q.length;
    let i = Math.floor((t - b.t0) / a.ms);
    if (a.vezes && i >= n * a.vezes) return true;
    if (semMovimento.matches) i = 0;
    i %= n;
    if (i === b.quadro && b.dirDesenhada === b.dir) return false;
    b.quadro = i; b.dirDesenhada = b.dir;
    const q = a.q[i];
    const [col, lin] = Array.isArray(q) ? [q[0] + b.cor, q[1]] : [q, b.sp.direcoes ? b.sp.direcoes[b.dir] : 0];
    b.el.style.setProperty('--qx', col); b.el.style.setProperty('--qy', lin);
    return false;
  }
  function colocarBicho(b) {
    // fx/fy: canto de cima de uma caixa de 16×16; os pés ficam no meio da base dela
    const vira = !b.sp.direcoes && b.esquerda;
    const e = b.sp.esc || 1, x = (b.fx + 8 - b.sp.pe[0] * e) * kFaz, y = (b.fy + 16 - b.sp.pe[1] * e) * kFaz;
    const tr = `translate(${Math.round(x)}px, ${Math.round(y)}px)${vira ? ' scaleX(-1)' : ''}`;
    const z = Math.round(b.fy + 16); // pelo pé (base da caixa), como as construções
    if (b.tr !== tr) { b.el.style.transform = tr; b.tr = tr; }
    if (b.z !== z) { b.el.style.zIndex = z; b.z = z; }
  }
  function alvoBicho(b) {
    const x = vendo();
    if (b.papel === 'tratador') {
      const opcoes = ['galinheiro', 'curral', 'moinho', 'padaria', 'laticinio'].map(tipo => x.fazendaLayout?.[tipo]?.[0] && [tipo, x.fazendaLayout[tipo][0]])
        // na frente da porta (abaixo da base, pra não passar atrás da casa); se ali não der
        // (outra peça ou fim do mapa), a célula livre mais perto
        .filter(Boolean).map(([tipo, [px, py]]) => livreMaisPerto(x, [px * C + R.PECAS_FAZENDA[tipo].px[0] / 2 - 8, (py + R.PECAS_FAZENDA[tipo].h) * C + 7]));
      if (opcoes.length) return sorteio(opcoes);
    }
    const area = b.sp.area === 'galinheiro' ? areaCercado(x, 'galinheiro') : b.sp.area === 'pasto' ? areaCercado(x, 'curral') : null;
    if (area) return [area[0] + Math.random() * (area[2] - area[0]), area[1] + Math.random() * (area[3] - area[1])];
    const n = x.canteiros.length;
    // na frente dos canteiros (sem pisar neles), a caixa de venda e a lenha do celeiro
    const cel = x.fazendaLayout?.celeiro?.[0];
    const doCeleiro = cel ? [[102, 158], [76, 162]].map(([dx, dy]) => livreMaisPerto(x, [cel[0] * C + dx, cel[1] * C + dy])) : [];
    const opcoes = [...doCeleiro, ...Array.from({ length: Math.min(10, n) }, (_, i) => [CANT(i).x + 3, FRENTE])];
    return sorteio(opcoes);
  }
  // Grade da fazenda pro Tratador contornar as construções (e não passar atrás delas):
  // canteiros, celeiro, cercados e construções bloqueiam; a arte de cada peça cabe na área dela.
  function gradeFazenda(x) {
    const ter = R.terrenoFazenda(), g = { w: ter.w, h: ter.h, b: new Uint8Array(ter.w * ter.h) };
    for (const r of [...ter.fixos, ...R.retangulosFazenda(x)]) {
      for (let y = r.y; y < r.y + r.h; y++) for (let cx = r.x; cx < r.x + r.w; cx++) if (cx < g.w && y < g.h) g.b[y * g.w + cx] = 1;
    }
    return g;
  }
  // Célula livre mais perto de onde o pé deve ficar (em anéis). Devolve a posição da caixa de
  // 16×16 do personagem (fx, fy), que é o que o movimento usa: pé = (fx + 8, fy + 16).
  function livreMaisPerto(x, pe) { const [px, py] = pePerto(x, pe); return [px - 8, py - 16]; }
  function pePerto(x, [px, py]) {
    const g = gradeFazenda(x);
    const c0 = Math.floor(px / C), r0 = Math.floor(py / C);
    for (let r = 0; r < Math.max(g.w, g.h); r++) {
      let melhor = null, dm = Infinity;
      for (let cy = r0 - r; cy <= r0 + r; cy++) for (let cx = c0 - r; cx <= c0 + r; cx++) {
        if (Math.max(Math.abs(cx - c0), Math.abs(cy - r0)) !== r || !livre(cx, cy, g)) continue;
        const d = Math.hypot(cx - c0, cy - r0);
        if (d < dm) { dm = d; melhor = [cx, cy]; }
      }
      if (melhor) return r ? [melhor[0] * C + C / 2, melhor[1] * C + C - 2] : [px, Math.min(py, melhor[1] * C + C - 2)];
    }
    return [px, py];
  }
  // Pontos (em px da arte) do caminho até o alvo; sem caminho, vai direto.
  function rotaFazenda(x, b, alvo) {
    // a grade é do pé; fx/fy e alvo são da caixa (pé - 8, - 16)
    const g = gradeFazenda(x), cel = ([px, py]) => [Math.max(0, Math.min(g.w - 1, Math.floor((px + 8) / C))), Math.max(0, Math.min(g.h - 1, Math.floor((py + 16) / C)))];
    const passos = caminho(cel([b.fx, b.fy]), cel(alvo), g);
    if (!passos?.length) return [alvo];
    return [...passos.slice(0, -1).map(([cx, cy]) => [cx * C + C / 2 - 8, cy * C + C - 2 - 16]), alvo];
  }
  function animarFazenda(t, dt) {
    if (editandoFaz) return;
    for (const b of bichos) {
      // colheita na fila: o fazendeiro larga o passeio e vai até o canteiro
      if (b.papel === 'fazendeiro' && b.colhendo == null && filaColheita.length && b.anim !== 'gesto') {
        b.colhendo = filaColheita.shift();
        b.alvo = [CANT(b.colhendo).x + 3, FRENTE];
        animacao(b, 'andar', t);
      }
      if (!b.alvo) {
        if (b.anim === 'gesto') { if (quadroBicho(b, t)) animacao(b, 'parado', t); continue; }
        quadroBicho(b, t);
        if (t < b.espera) continue;
        b.alvo = alvoBicho(b);
        if (b.papel === 'tratador') { b.rota = rotaFazenda(vendo(), b, b.alvo); b.alvo = b.rota.shift(); }
        animacao(b, 'andar', t);
      }
      const [ax, ay] = b.alvo, dx = ax - b.fx, dy = ay - b.fy, d = Math.hypot(dx, dy);
      const passo = (b.papel === 'fazendeiro' ? 22 : b.sp.vel ?? 12) * dt;
      if (Math.abs(dx) > 0.5) b.esquerda = dx < 0;
      b.dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'esquerda' : 'direita') : (dy < 0 ? 'cima' : 'baixo');
      if (d <= passo && b.rota?.length) {
        // ponto do meio do caminho: segue sem parar
        b.fx = ax; b.fy = ay; b.alvo = b.rota.shift();
      } else if (d <= passo) {
        b.fx = ax; b.fy = ay; b.alvo = null;
        b.espera = t + (b.papel === 'fazendeiro' ? 2500 + Math.random() * 4000 : 1500 + Math.random() * 5000);
        // o fazendeiro só bate a enxada quando colhe; passeando, olha pros canteiros.
        // Os bichos ciscam/ruminam de vez em quando.
        let fazGesto = Math.random() < 0.7;
        if (b.papel === 'fazendeiro') {
          fazGesto = b.colhendo != null; b.colhendo = null;
          b.dir = ay === FRENTE ? 'cima' : 'baixo';
        }
        animacao(b, fazGesto ? 'gesto' : 'parado', t);
      } else {
        b.fx += dx / d * passo; b.fy += dy / d * passo;
      }
      quadroBicho(b, t);
      colocarBicho(b);
    }
  }

  // Escolher semente. modo: 'plantar' (canteiro vazio), 'proxima' (o que entra depois da
  // colheita), 'vazios' (todos os vazios) ou 'todos' (próxima de todos).
  function abrirSementes(modo, i, alvo) {
    const pop = $('.cassino-sementes');
    const cant = i != null ? e.canteiros[i] : null;
    let h = '';
    if (modo === 'proxima' || (cant && modo === 'arrancar')) {
      const falta = cant.plantado + R.tempoCultura(e, cant.cultura) - agora();
      h += `<p class="pop-titulo">${R.CULTURAS[cant.cultura].nome} · falta ${fmtTempo(falta)}</p>`;
    }
    if (modo === 'proxima' || modo === 'todos') h += `<p class="pop-dica">${modo === 'todos' ? 'Em todos os canteiros, depois' : 'Depois'} da colheita, plantar:</p>`;
    if (modo !== 'arrancar') h += Object.entries(R.CULTURAS).map(([id, c]) => {
      const ok = e.culturas[id];
      const atual = modo === 'proxima' && (cant.proxima || cant.cultura) === id;
      const extra = modo === 'proxima' && id === cant.cultura ? ' · a mesma' : '';
      return `<button type="button" data-semente="${id}" data-modo="${modo}" data-i="${i ?? ''}" ${ok ? '' : 'disabled'} ${atual ? 'aria-current="true"' : ''}><span class="ic" style="${iconePlanta(id, 2)}"></span><b>${c.nome}${atual ? ' ✓' : ''}</b><small>${ok ? `${fmtTempo(R.tempoCultura(e, id))} · ${c.porcoes} porções${extra}` : `Libere na loja (${fmt(c.desbloqueio)})`}</small></button>`;
    }).join('');
    if (modo === 'proxima' || modo === 'arrancar') h += `<button type="button" class="pop-arrancar" data-arrancar="${i}"><span class="ic"></span><b>Arrancar agora</b><small>Esvazia o canteiro e perde o que cresceu</small></button>`;
    pop.innerHTML = h;
    pop.hidden = false;
    const r = alvo.getBoundingClientRect();
    pop.style.left = `${Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, r.right + 8))}px`;
    pop.style.top = `${Math.max(8, Math.min(innerHeight - pop.offsetHeight - 8, r.top))}px`;
    pop.querySelector('button:not([disabled])')?.focus();
  }

  // ---------- Amigos ----------
  function desenharAmigos() {
    if (!listaAmigos) { por($('.cassino-cena[data-cena="amigos"]'), '<p class="cassino-vazio">Carregando…</p>'); return; }
    if (!listaAmigos.length) { por($('.cassino-cena[data-cena="amigos"]'), '<p class="cassino-vazio">Ninguém mais abriu o cassino ainda. Chama a turma!</p>'); return; }
    por($('.cassino-cena[data-cena="amigos"]'), listaAmigos.map(a => {
      const ajudou = e.ajudasHoje[a.chave] || a.ajudouHoje;
      return `<article class="cassino-amigo"><div class="cassino-amigo-topo"><span class="inicial">${esc(a.nome[0] || '?')}</span><div><strong>${esc(a.nome)}</strong><span>${fmt(a.taxa)} coins/h · dia ${a.dia}</span></div></div>`
        + `<span class="cassino-amigo-info">${a.maquinas} máquinas · ${a.canteiros} canteiros · ${a.equipe} na equipe · ${fmt(a.ganho)} ganhas na temporada</span>`
        + `<div class="cassino-fileira"><button type="button" class="cassino-botao" data-visitar="${esc(a.chave)}">Visitar</button><button type="button" class="cassino-botao${ajudou ? '' : ' ouro'}" data-ajudar="${esc(a.chave)}" ${ajudou ? 'disabled' : ''}>${ajudou ? 'Ajudou hoje' : 'Ajudar'}</button></div></article>`;
    }).join(''));
  }
  let carregandoAmigos = false;
  async function carregarAmigos(silencioso = false) {
    if (silencioso && (listaAmigos || carregandoAmigos)) return;
    carregandoAmigos = true;
    try {
      const r = await pedir('amigos');
      listaAmigos = r.amigos || [];
      desenhar();
    } finally {
      carregandoAmigos = false;
    }
  }
  async function visitar(chave) {
    const r = await pedir('visitar', { chave });
    if (r.erro) return showToast(r.erro, 'error');
    fecharLoja();
    visitando = r.amigo;
    $('.cassino-visitando').hidden = false;
    $('.cassino-visitando span').textContent = `Você está no cassino de ${visitando.nome}`;
    atualizarAjudar();
    trocarCena('cassino');
  }
  // Recarrega a fazenda do amigo sem mudar de cena (a compra recusada não pode jogar pra aba Cassino).
  async function atualizarVisita(chave) {
    const r = await pedir('visitar', { chave });
    if (r.amigo && visitando?.chave === chave) { visitando = r.amigo; desenhar(); }
  }
  function sairDaVisita() {
    visitando = null; assinatura = ''; assinaturaFaz = '';
    editandoFaz = false; fecharPainelFaz();
    $('.cassino-visitando').hidden = true;
  }
  function atualizarAjudar() {
    if (!visitando) return;
    const b = $('.cassino-ajudar'), ajudou = e.ajudasHoje[visitando.chave];
    b.disabled = Boolean(ajudou);
    b.textContent = ajudou ? 'Ajudou hoje' : `Ajudar ${visitando.nome}`;
  }
  async function ajudar(chave, ev) {
    const r = await acao('ajudar', { chave }, ev, x => `+${fmt(x.amigo ? x.amigo.valor : 0)}`);
    if (!r) return;
    showToast(`Você e ${r.amigo.nome} ganharam ${fmt(r.amigo.valor)} coins cada pela ajuda.`, 'success');
    if (listaAmigos) { const a = listaAmigos.find(x => x.chave === chave); if (a) a.ajudouHoje = true; }
    atualizarAjudar(); desenhar();
  }
  // Subiu a fama de um tipo de máquina apostando no jogo dele.
  socket.on('cassino-fama', d => {
    if (!R.MAQUINAS[d.tipo]) return;
    showToast(`Fama ${'★'.repeat(d.nivel)}: seus ${R.MAQUINAS[d.tipo].nome.toLowerCase()}s rendem +${Math.round(d.nivel * R.FAMA_BONUS * 100)}% no Seu cassino.`, 'success', 5000);
    ver();
  });
  socket.on('cassino-barraca', d => {
    showToast(`${d.nome} comprou ${d.qtd} ${R.nomeDe(d.item)} na sua barraquinha: +${fmt(d.preco)} coins.`, 'success', 5000);
    tocar('fichas', 0, .5);
    ver();
  });
  socket.on('cassino-ajuda', d => {
    showToast(`${d.nome} ajudou seu cassino: +${fmt(d.valor)} coins.`, 'success', 5000);
    tocar('fichas', 0, .5);
    ver();
  });

  // ---------- Cenas ----------
  function trocarCena(nova) {
    cena = nova;
    if (editando) { editando = false; $('.cassino-dica-edicao').hidden = true; }
    if (editandoFaz) { editandoFaz = false; $('.cassino-dica-edicao-faz').hidden = true; }
    fecharPainelFaz();
    if (nova === 'amigos' || visitando) fecharLoja();
    $('.cassino-abrir-loja').hidden = nova === 'amigos' || Boolean(visitando);
    $('.cassino-editar').hidden = nova !== 'cassino' || Boolean(visitando);
    $('.cassino-acoes-fazenda').hidden = nova !== 'roca' || Boolean(visitando);
    $('.cassino-celeiro').hidden = nova !== 'roca';
    $('.cassino-despensa').hidden = nova !== 'roca' || Boolean(visitando);
    raiz.querySelectorAll('[data-cena-aba]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.cenaAba === nova)));
    raiz.querySelectorAll('.cassino-cena').forEach(c => { c.hidden = c.dataset.cena !== nova; });
    if (nova === 'amigos') { if (visitando) sairDaVisita(); carregarAmigos(); }
    else if (nova === 'roca' && !visitando) carregarAmigos(true);
    desenhar();
    if (nova === 'cassino') medirEscala();
    else if (nova === 'roca') medirFazenda();
  }

  // ---------- Cliques ----------
  raiz.addEventListener('click', async ev => {
    if (ev.target === $('.cassino-ajuda-modal')) return fecharAjudaBar();
    if (ev.target === $('.cassino-loja-modal')) return fecharLoja(true);
    const b = ev.target.closest('button');
    const pop = $('.cassino-sementes');
    const painelFaz = $('.cassino-painel-faz');
    if (!pop.hidden && !ev.target.closest('.cassino-sementes') && !ev.target.closest('[data-canteiro]') && !ev.target.closest('[data-barraca-vaga]') && !ev.target.closest('[data-vender], [data-vender-item]')) pop.hidden = true;
    const objFaz = ev.target.closest('.faz-obj');
    if (!painelFaz.hidden && !ev.target.closest('.cassino-painel-faz') && !ev.target.closest('.cassino-sementes') && !objFaz && !ev.target.closest('[data-abrir-construcao]')) fecharPainelFaz();
    if (!b && objFaz) {
      if (!editandoFaz && (!visitando || objFaz.dataset.fazTipo === 'barraquinha')) abrirPainelFaz(objFaz.dataset.fazTipo, objFaz);
      return;
    }
    if (!b) return;
    const d = b.dataset;
    if (d.ajudaBar != null) return abrirAjudaBar(b);
    if (d.fecharAjuda != null) return fecharAjudaBar();
    if (d.abrirLoja != null) return abrirLoja();
    if (d.fecharLoja != null) return fecharLoja(true);
    if (d.lojaAba) {
      const modo = modoLoja();
      if (ABAS_LOJA[modo].some(a => a.id === d.lojaAba)) {
        abaLoja[modo] = d.lojaAba;
        desenharLoja();
        $('.cassino-loja-corpo')?.scrollTo({ top: 0 });
      }
      return;
    }
    if (d.abrirConstrucao) return abrirPainelFaz(d.abrirConstrucao, raiz.querySelector(`.faz-obj[data-faz-tipo="${d.abrirConstrucao}"]`) || b, d.abrirAba);
    if (d.barracaAba && ABAS_BARRACA.some(a => a.id === d.barracaAba)) {
      abaBarraca = d.barracaAba;
      $('.cassino-sementes').hidden = true;
      desenharPainelFaz(vendo(), agora());
      return;
    }
    if (d.fecharPainelFaz != null) return fecharPainelFaz();
    if (b.classList.contains('cassino-editar-faz')) return alternarEdicaoFaz();
    if (d.cenaAba) return trocarCena(d.cenaAba);
    if (d.legado) {
      if (b.getAttribute('aria-disabled') === 'true') return showToast('Estrelas insuficientes.', 'error');
      if (await acao('legado', { id: d.legado })) showToast(`${R.LEGADO[d.legado].nome}: fica pra sempre!`, 'success', 2200);
      return;
    }
    if (d.decorCat) {
      if (b.getAttribute('aria-disabled') === 'true') return showToast('Coins insuficientes.', 'error');
      const r = await acao('decoracao', { categoria: d.decorCat, id: d.decorId });
      if (r) showToast(d.decorCat === 'peca' ? `${R.DECOR_PECAS[d.decorId].nome} colocado no salão!` : 'Visual do salão atualizado!', 'success', 1800);
      return;
    }
    if (d.removerDecor) {
      const r = await acao('removerDecoracao', { id: d.removerDecor }, ev, x => `+${fmt(x.valor)}`);
      if (r) showToast(`${R.DECOR_PECAS[d.removerDecor].nome} removido (+${fmt(r.valor)}).`, 'success', 1800);
      return;
    }
    if (d.venderMaq) {
      if (!b.classList.contains('confirmando')) {
        b.classList.add('confirmando'); b.textContent = `Confirmar: +${fmt(Number(d.valor))}?`;
        setTimeout(() => { if (b.isConnected) { b.classList.remove('confirmando'); b.textContent = `Vender por ${fmt(Number(d.valor))}`; } }, 3000);
        return;
      }
      const r = await acao('venderMaquina', { id: d.venderMaq }, ev, x => `+${fmt(x.valor)}`);
      if (r) showToast(`${R.MAQUINAS[d.venderMaq].nome} vendido por ${fmt(r.valor)}.`, 'success', 1800);
      return;
    }
    if (d.tipo) {
      if (b.getAttribute('aria-disabled') === 'true') return showToast('Coins insuficientes.', 'error');
      const nomes = { maquina: 'maquina', melhoria: 'melhorar', func: 'contratar', cultura: 'liberar', bicho: 'comprarBicho', fabrica: 'construir' };
      const extra = d.tipo === 'cultura' ? { cultura: d.id } : d.tipo === 'bicho' ? { tipo: d.id } : { id: d.id };
      const r = await acao(nomes[d.tipo], extra);
      if (r) {
        const msg = d.tipo === 'func' ? `${R.FUNCIONARIOS[d.id].cargo} começou a trabalhar!`
          : d.tipo === 'fabrica' ? `${R.FABRICAS[d.id].nome} construído!`
          : d.tipo === 'bicho' && r.construiu ? `${R.PECAS_FAZENDA[r.construiu].nome} construído!`
          : 'Comprado!';
        showToast(msg, 'success', 1800);
      }
      return;
    }
    if (d.canteiro != null) {
      if (visitando) return showToast(`Essa fazenda é de ${visitando.nome}.`);
      const i = Number(d.canteiro), c = e.canteiros[i];
      if (!c) return abrirSementes('plantar', i, b);
      const falta = c.plantado + R.tempoCultura(e, c.cultura) - agora();
      if (falta > 0) return abrirSementes('proxima', i, b);
      avisoFeira(await acao('colher', { i }, ev, rotuloColheita(R.CULTURAS[c.cultura].nome)));
      return;
    }
    if (d.semente) {
      ultimaSemente = d.semente; pop.hidden = true;
      if (d.modo === 'plantar') return acao('plantar', { i: Number(d.i), cultura: d.semente });
      if (d.modo === 'vazios') return acao('plantarVazios', { cultura: d.semente });
      if (d.modo === 'todos') {
        const r = await acao('proximaTodos', { cultura: d.semente });
        if (r) showToast(`Depois da colheita, ${r.trocados} canteiro(s) viram ${R.CULTURAS[d.semente].nome}.`, 'success');
        return;
      }
      return acao('proxima', { i: Number(d.i), cultura: d.semente });
    }
    if (d.arrancar != null) { pop.hidden = true; return acao('arrancar', { i: Number(d.arrancar) }); }
    if (d.roca === 'colher') {
      avisoFeira(await acao('colherTudo', {}, ev, rotuloColheita('porções')));
      return;
    }
    if (d.roca === 'plantar') return abrirSementes(e.canteiros.some(c => !c) ? 'vazios' : 'todos', null, b);
    if (d.entregar != null) {
      const r = await acao('entregar', { i: Number(d.entregar) }, ev, x => `+${fmt(x.valor)}`);
      if (r) showToast(`Encomenda entregue: +${fmt(r.valor)} coins.`, 'success', 1800);
      return;
    }
    if (d.trocarEncomenda != null) return acao('trocarEncomenda', { i: Number(d.trocarEncomenda) });
    // ---- Fazenda 5.2 ----
    if (d.bicho) {
      const b2 = R.BICHOS[d.bicho];
      const r = await acao(d.bichoAcao, { tipo: d.bicho }, ev, x => x.recolhidos ? `+${x.recolhidos} ${R.ITENS[b2.da].nome.toLowerCase()}` : `${x.alimentados} comeram`);
      if (r?.faltou) showToast('A ração acabou antes de todo mundo comer.');
      if (r?.cheia) showToast('Despensa cheia: amplie na loja ou venda alguma coisa.');
      return;
    }
    if (d.produzir) return acao('produzir', { receita: d.produzir });
    if (d.recolherFabrica) {
      const r = await acao('recolherFabrica', { id: d.recolherFabrica }, ev, x => `+${x.recolhidos}`);
      if (r?.cheia) showToast('Despensa cheia: o resto espera na fábrica.');
      return;
    }
    if (d.venderItem) return abrirVenda('item', d.venderItem, b);
    if (d.confirmarVenda != null) {
      const form = pop.querySelector('.venda-form'), n = Number(pop.querySelector('.venda-form [data-campo="qtd"]').value);
      const ehItem = form.dataset.vendaTipo === 'item';
      const r = await acao(ehItem ? 'venderItem' : 'vender', { [ehItem ? 'item' : 'cultura']: form.dataset.vendaK, n }, ev, x => `+${fmt(x.valor)}`);
      if (r) pop.hidden = true;
      return;
    }
    if (d.atender != null) {
      const i = Number(d.atender);
      const r = await acao('atender', { i, n: e.balcao[i]?.n }, ev, x => `+${fmt(x.valor)}`);
      if (r) showToast(`Vizinho atendido: +${fmt(r.valor)} coins.`, 'success', 1800);
      return;
    }
    if (d.dispensar != null) { const i = Number(d.dispensar); return acao('dispensar', { i, n: e.balcao[i]?.n }); }
    if (d.barracaVaga != null) return abrirBarraca(Number(d.barracaVaga), b);
    if (d.porBarraca != null) {
      const campo = n => Number(pop.querySelector(`[data-campo="${n}"]`)?.value);
      const r = await acao('porNaBarraca', { vaga: Number(d.porBarraca), item: pop.querySelector('[data-campo="item"]').value, qtd: campo('qtd'), preco: campo('preco') });
      if (r) { pop.hidden = true; showToast('Na barraquinha! Quando um amigo comprar, o dinheiro cai na hora.', 'success', 2600); }
      return;
    }
    if (d.tirarBarraca != null) return acao('tirarDaBarraca', { vaga: Number(d.tirarBarraca) });
    if (d.comprarVaga != null && visitando) {
      // A pessoa pode sair da visita (ou ir pra outra) enquanto a compra vai e volta:
      // guarda de quem era e só mexe na visita se ainda for a mesma.
      const { chave, nome } = visitando;
      const o = visitando.estado.barraca[Number(d.comprarVaga)];
      if (!o) return;
      const r = await acao('comprarBarraca', { chave, vaga: Number(d.comprarVaga), item: o.item, qtd: o.qtd, preco: o.preco }, ev, x => `-${fmt(x.valor)}`);
      if (r?.amigo) showToast(`Comprou ${o.qtd} ${R.nomeDe(o.item)} de ${nome}.`, 'success', 2200);
      if (visitando?.chave !== chave) return;
      if (r?.amigo) { visitando.estado = r.amigo.estado; desenhar(); }
      else if (!r) await atualizarVisita(chave);
      return;
    }
    if (d.gorjeta) {
      b.disabled = true;
      const r = await acao('gorjeta', { id: Number(d.gorjeta) }, ev, x => `+${fmt(x.valor)}`);
      if (r?.vip) showToast(`Cliente VIP: +${fmt(r.valor)} coins de gorjeta!`, 'success', 2600);
      return;
    }
    if (d.vender) return abrirVenda('cultura', d.vender, b);
    if (d.visitar) return visitar(d.visitar);
    if (d.ajudar) return ajudar(d.ajudar, ev);
    if (b.classList.contains('cassino-editar')) return alternarEdicao();
    if (b.classList.contains('cassino-ajudar')) return ajudar(visitando.chave, ev);
    if (b.classList.contains('cassino-voltar')) { sairDaVisita(); return trocarCena('cassino'); }
    if (b.classList.contains('cassino-coletar')) {
      const r = await acao('coletar', {}, ev, x => `+${fmt(x.valor)}`);
      if (r) showToast(`Coletou ${fmt(r.valor)} coins.`, 'success', 1800);
      return;
    }
    if (d.pular) { await acao('pular', { ms: Number(d.pular) }); return showToast(`O tempo andou ${fmtTempo(Number(d.pular))}.`); }
    if (b.classList.contains('cassino-encerrar')) {
      if (!(await confirmar('Encerrar a temporada agora? O cassino e a fazenda voltam do zero (fica só o que você comprou na lojinha das estrelas), a carteira volta pra 5.000 e você ganha as estrelas.', { confirmar: 'Encerrar temporada', perigo: true }))) return;
      const r = await acao('encerrarTemporada');
      if (r) { sairDaVisita(); showToast(`Temporada encerrada: ${fmt(r.ganho)} coins ganhos, ${r.novas} estrela(s) nova(s).`, 'success', 6000); }
    }
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') {
      if (ajudaAberta) return fecharAjudaBar();
      if (lojaAberta) return fecharLoja(true);
      const pop = $('.cassino-sementes');
      if (!pop.hidden) { pop.hidden = true; return; }
      fecharPainelFaz();
    }
  });
  $('.cassino-painel-faz').addEventListener('keydown', ev => {
    if ((ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') || !ev.target.closest('[data-barraca-aba]')) return;
    const idx = ABAS_BARRACA.findIndex(a => a.id === abaBarraca);
    if (idx < 0) return;
    ev.preventDefault();
    const prox = ABAS_BARRACA[(idx + (ev.key === 'ArrowRight' ? 1 : -1) + ABAS_BARRACA.length) % ABAS_BARRACA.length].id;
    abaBarraca = prox;
    $('.cassino-sementes').hidden = true;
    desenharPainelFaz(vendo(), agora());
    $(`.cassino-painel-faz [data-barraca-aba="${prox}"]`)?.focus();
  });
  $('.cassino-loja-abas').addEventListener('keydown', ev => {
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    const modo = modoLoja(), lista = ABAS_LOJA[modo];
    const idx = lista.findIndex(a => a.id === abaLoja[modo]);
    if (idx < 0) return;
    ev.preventDefault();
    const prox = lista[(idx + (ev.key === 'ArrowRight' ? 1 : -1) + lista.length) % lista.length].id;
    abaLoja[modo] = prox;
    desenharLoja();
    $(`.cassino-loja-abas [data-loja-aba="${prox}"]`)?.focus();
  });

  window.addEventListener('teletela-aba-jogo', ev => {
    aba = ev.detail.jogo;
    if (aba === 'cassino') {
      titulo.textContent = 'Seu cassino';
      ligarQuadro();
      ver();
      if (cena === 'amigos') carregarAmigos();
    } else {
      fecharLoja();
    }
  });

  // Minimizado não desenha nada; fora do cassino só atualiza o cartão se o salão estiver à vista.
  const salaoJogos = document.querySelector('#salao-jogos');
  setInterval(() => {
    if (document.hidden) return;
    if (ativo()) desenhar();
    else if (!palco.hidden && salaoJogos && !salaoJogos.hidden) desenharSalao();
  }, 1000);
  setInterval(() => { if (ativo()) ver(); }, 60e3);
  socket.on('connect', ver);
  socket.on('cassino-temporada', ver);
  if (socket.connected) ver();
}
