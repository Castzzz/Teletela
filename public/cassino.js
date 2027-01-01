// Seu cassino e sua roça (atividade idle). O servidor (cassino.js) guarda o estado e
// mexe na carteira; aqui o app desenha e usa as mesmas regras (cassino-regras.js) só
// pra mostrar o cofre enchendo e as plantas crescendo entre uma resposta e outra.
import { criarPinca } from './celular-jogos.js';
import * as R from './cassino-regras.js';
import * as CK from './cassino-clicker.js';
import { criarTutorial } from './cassino-tutorial.js';
import { criarClickerUI, ABAS_F, linhaLoja, fmtF } from './cassino-clicker-ui.js';
import { sprite } from './cassino-clicker-arte.js';
import { criarPainelFazenda } from './cassino-fazenda-painel.js';
import { criarSons, somDeFicha } from './sons-mesa.js';
import { confirmar } from './confirmar.js';

const { HORA, DIA } = R;
const fmt = n => Math.floor(n).toLocaleString('pt-BR');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Boneco de corpo inteiro (16×24 por quadro, folha de 4×4) pra equipe e visitas.
const corpo = n => `cassino/gente/${n}.png`; // vestidos por scripts/arte-gente.py
const FREGUESES = 16;
// Ícone da loja: o primeiro quadro em 2×, cortando o vazio acima da cabeça.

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
// Versão responsiva (em %): mantém o quadro sempre centralizado mesmo quando o container encolhe.
const folhaPct = (src, col, lin, q, w, h) => {
  const cols = w / q, lins = h / q;
  const px = cols > 1 ? +(col / (cols - 1) * 100).toFixed(4) : 0;
  const py = lins > 1 ? +(lin / (lins - 1) * 100).toFixed(4) : 0;
  return `background-image:url(${src});background-size:${cols * 100}% ${lins * 100}%;background-position:${px}% ${py}%;background-repeat:no-repeat`;
};
const iconePlanta = c => { const [lin, lado] = R.CULTURAS[c].folha; return folhaPct('cassino/plantas.png', lado * 6, lin, 16, 192, 160); };
const img = src => `background-image:url(${src})`;
// Ícone de qualquer coisa da fazenda: planta (colheita), material (pixel art), feno (ração) ou comida (despensa).
const iconeItem = (k, esc = 1.5) => R.ehCultura(k) ? iconePlanta(k, esc)
  : R.ehMaterial(k) ? `${img(`cassino/mat_${k}.png`)};background-size:contain;background-repeat:no-repeat;background-position:center`
  : `${img(k === 'racao' ? 'cassino-local/fazenda/feno-pequeno.png' : `cassino/${R.ITENS[k].icone}.png`)};background-size:contain;background-repeat:no-repeat;background-position:center`;
// "?" que abre a explicação do bar (o amigo achava que a Cozinha caprichada triplicava o bar inteiro)
const BOTAO_AJUDA_BAR = (cls = '') => `<button type="button" class="cassino-ajuda-btn${cls ? ' ' + cls : ''}" data-ajuda-bar aria-label="Como o bar funciona" title="Como o bar funciona">?</button>`;
const LINK_AJUDA_BAR = '<button type="button" class="cassino-link-ajuda" data-ajuda-bar>Ver o cardápio do bar</button>';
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
    { id: 'construcoes', nome: 'Fábricas', icone: 'cassino/fab_cafeteria.png' },
    { id: 'sementes', nome: 'Plantio & Pomar', icone: 'cassino/ui/ic-fazenda.png' },
    { id: 'bichos', nome: 'Bichos', icone: 'cassino/eggs_brown.png' },
    { id: 'melhorias', nome: 'Equipe & Fazenda', icone: 'cassino/adubo.png' },
    { id: 'decoracao_faz', nome: 'Visual & Estações', icone: 'cassino/decor_flores.png' },
  ],
};

// Loja do cassino na temporada 2: as abas vêm agrupadas pela moeda que gastam.
const ABAS_CLICKER = [
  ...ABAS_F,
  { id: 'salao', nome: 'Salão e bar', moeda: 'coins' },
  { id: 'equipe', nome: 'Equipe', moeda: 'coins' },
  { id: 'decoracao', nome: 'Decoração', moeda: 'coins' },
  { id: 'estrelas', nome: 'Estrelas', moeda: 'estrela' },
];
const MOEDA_ABA = {
  f: { icone: () => sprite('fs', 18), nome: 'Gasta fichas do cassino (F$)' },
  troca: { icone: () => '<img class="px-ic" src="cassino/ui/ic-troca.png" alt="" draggable="false">', nome: 'Economia: F$ ⇄ Coins e Patrocínios' },
  coins: { icone: () => ICONE_COIN, nome: 'Gasta coins da carteira' },
  estrela: { icone: () => '★', nome: 'Gasta estrelas' },
};

export function configurarCassino({ socket, appState, showToast: showToastApp, serverUrl = '', avatar = null }) {
  const palco = document.querySelector('#mesa-21');
  const titulo = document.querySelector('#titulo-21');
  const raiz = document.querySelector('#jogo-cassino');
  const $ = s => raiz.querySelector(s);
  // Notificações 9-Slice Pixel Art próprias do Cassino/Fazenda (centralizadas no topo, sem depender do toast genérico do canto).
  let toastBox = raiz.querySelector('.cassino-toasts');
  if (!toastBox) {
    toastBox = document.createElement('div');
    toastBox.className = 'cassino-toasts';
    toastBox.setAttribute('aria-live', 'polite');
    raiz.append(toastBox);
  }
  function showToast(message, type = 'normal', duration = 3200) {
    if (!palco || palco.hidden || aba !== 'cassino') return showToastApp?.(message, type, duration);
    const txt = String(message || '');
    for (const ant of [...toastBox.children]) if (ant.dataset.msg === txt) ant.remove();
    while (toastBox.children.length >= 2) toastBox.firstElementChild.remove();
    const el = document.createElement('div');
    const tipo = type === 'error' ? 'erro' : type === 'success' ? 'ok' : 'info';
    el.className = `cassino-toast ${tipo}`;
    el.dataset.msg = txt;
    const ic = tipo === 'erro' ? 'cassino/ui/ic-editar.png' : cena === 'roca' ? 'cassino/ui/ic-fazenda.png' : 'cassino/ui/ic-cassino.png';
    el.innerHTML = `<img class="px-ic" src="${ic}" alt="" draggable="false"><span>${txt.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))}</span>`;
    el.addEventListener('click', () => el.remove());
    toastBox.append(el);
    setTimeout(() => {
      el.classList.add('saindo');
      setTimeout(() => el.remove(), 220);
    }, Math.max(1600, duration));
  }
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
  const LS_JORNAL_PAPEL = 'teletela-jornal-papel';
  let jornalAberto = false, abaJornal = 'mercado', dadosJornal = null, vilaResumo = null, produtoresHarm = null;
  let gavetaJornal = null;
  let pedidoSugerido = null; // { item, qtd } quando o pedido abre de um botão de material que falta
  const ABAS_JORNAL = [
    { id: 'mercado',  nome: 'Mercado',  cor: 'verde' },
    { id: 'ajudas',   nome: 'Ajudas !', cor: 'ouro' },
    { id: 'vila',     nome: 'Vila',     cor: 'terra' },
    { id: 'medalhas', nome: 'Medalhas', cor: 'roxo' },
  ];
  function aplicarPapelJornal() {
    const salvo = localStorage.getItem(LS_JORNAL_PAPEL);
    const papel = salvo === 'noturno' ? 'noturno' : 'creme';
    const caixa = $('.cassino-jornal-caixa');
    if (caixa) caixa.dataset.papel = papel;
    const btn = $('[data-jornal-papel-toggle]');
    if (btn) {
      btn.textContent = papel === 'creme' ? '🌙' : '☀️';
      btn.title = papel === 'creme' ? 'Mudar para papel noturno' : 'Mudar para papel creme';
    }
    const bv = $('.catalogo-boas-vindas');
    if (bv) bv.hidden = Boolean(salvo);
  }
  const abaLoja = { cassino: 'maquinas', roca: 'construcoes' };
  const agora = () => Date.now() + diferenca;
  const ativo = () => !palco.hidden && aba === 'cassino';
  // Sons: os do pacote de cassino (fichas, pote), sons reais da fazenda (OGG) e notas leves.
  // Seguem o botão de som da mesa e o ensurdecer, como no 21 e no poker.
  const LS_EFEITOS_VOL = 'telinha.cassino.efeitosVol';
  let efeitosVol = Math.max(0, Math.min(100, Number(localStorage.getItem(LS_EFEITOS_VOL) ?? 100) || 0));
  const tocar = criarSons(appState, ativo, () => efeitosVol / 100);
  const sfxFazCache = {};
  const SFX_FAZ_GANHO = 0.42;
  function tocarFaz(nome, vol = 0.45, taxa = 1) {
    if (!ativo() || appState?.myUser?.isDeafened || !efeitosVol) return;
    try {
      let base = sfxFazCache[nome];
      if (!base) {
        base = new Audio(`cassino/sons/${nome}.ogg`);
        sfxFazCache[nome] = base;
      }
      const a = base.cloneNode();
      a.volume = Math.max(0, Math.min(1, vol * SFX_FAZ_GANHO * efeitosVol / 100));
      if (taxa !== 1) a.playbackRate = taxa;
      a.play().catch(() => {});
    } catch {}
  }
  // Música suave de fundo da fazenda (volume configurável salvo no localStorage; pausa fora da fazenda)
  const LS_MUS_VOL = 'telinha.fazenda.musicaVol';
  const LS_MUS_ON = 'telinha.fazenda.musicaOn';
  let musicaVol = Math.max(0, Math.min(100, Number(localStorage.getItem(LS_MUS_VOL) ?? 22) || 0));
  let musicaOn = localStorage.getItem(LS_MUS_ON) !== '0';
  let musicaFaz = null;
  function atualizarUiMusica() {
    const bt = $('.cassino-musica-ctrl [data-musica-toggle]');
    const sl = $('.cassino-musica-vol');
    if (bt) bt.setAttribute('aria-pressed', String(musicaOn && musicaVol > 0));
    if (sl && Number(sl.value) !== musicaVol) sl.value = String(musicaVol);
    const ef = $('.cassino-efeitos-vol');
    if (ef && Number(ef.value) !== efeitosVol) ef.value = String(efeitosVol);
  }
  // Temporada 2: o cassino tem a dele (jazz, CC0, cassino/sons/LICENCA-cassino.txt); o mesmo
  // botão e volume valem pras duas, e só toca a da cena que está aberta.
  let musicaCas = null;
  function sincronizarMusicaFazenda() {
    atualizarUiMusica();
    const pode = ativo() && !document.hidden && !appState?.myUser?.isDeafened && musicaOn && musicaVol > 0;
    const naRoca = pode && cena === 'roca', noCassino = pode && cena === 'cassino' && !visitando;
    if (!naRoca && musicaFaz && !musicaFaz.paused) musicaFaz.pause();
    if (!noCassino && musicaCas && !musicaCas.paused) musicaCas.pause();
    const vol = Math.max(0, Math.min(1, (musicaVol / 100) * 0.30));
    if (naRoca) {
      if (!musicaFaz) { musicaFaz = new Audio('cassino/sons/musica.ogg'); musicaFaz.loop = true; }
      musicaFaz.volume = vol;
      if (musicaFaz.paused) musicaFaz.play().catch(() => {});
    }
    if (noCassino) {
      if (!musicaCas) { musicaCas = new Audio('cassino/sons/jazz.ogg'); musicaCas.loop = true; }
      musicaCas.volume = vol;
      if (musicaCas.paused) musicaCas.play().catch(() => {});
    }
  }
  const TAXA_FAB_PRONTO = { moinho: 0.85, padaria: 1.0, cafeteria: 1.15, laticinio: 0.92, confeitaria: 1.25, cozinha: 1.08 };
  const somBicho = (tipo, vol = 0.42) => {
    if (tipo === 'galinha' || tipo === 'vaca' || tipo === 'abelha' || tipo === 'porco') tocarFaz(tipo, vol);
  };
  const somFabIniciar = fabId => {
    if (fabId && R.FABRICAS[fabId]) tocarFaz(`fab_${fabId}`, 0.55);
  };
  const somFabPronto = (fabId, vol = 0.42) => {
    tocarFaz('sino', vol, TAXA_FAB_PRONTO[fabId] || 1);
  };
  const ESCALA_COLHEITA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
  const TAXAS_PLANTIO = [0.96, 1.02, 1.08, 1.15, 1.22, 1.29, 1.37, 1.45];
  let passoColheita = 0, ultColheitaMs = 0, passoPlantio = 0, ultPlantioMs = 0;
  function notaColheita() {
    const ms = performance.now();
    if (ms - ultColheitaMs > 950) passoColheita = 0;
    const f = ESCALA_COLHEITA[Math.min(passoColheita, ESCALA_COLHEITA.length - 1)];
    passoColheita = Math.min(passoColheita + 1, ESCALA_COLHEITA.length - 1);
    ultColheitaMs = ms;
    return f;
  }
  function taxaPlantio() {
    const ms = performance.now();
    if (ms - ultPlantioMs > 950) passoPlantio = 0;
    const tx = TAXAS_PLANTIO[Math.min(passoPlantio, TAXAS_PLANTIO.length - 1)];
    passoPlantio = Math.min(passoPlantio + 1, TAXAS_PLANTIO.length - 1);
    ultPlantioMs = ms;
    return tx;
  }
  function pulsarCartao(seletor) {
    const el = $(seletor);
    if (!el || el.hidden || semMovimento.matches) return;
    el.classList.remove('faz-pulso');
    void el.offsetWidth;
    el.classList.add('faz-pulso');
  }
  const SOM = {
    coletar: () => { tocar('pote', 0, .3); tocar.tom([[1568, 0], [2093, .08]], { atraso: 150, volume: .045 }); pulsarCartao('.cassino-cofre-valor'); },
    maquina: () => tocar('fichas', 0, .25), melhorar: () => tocar('fichas', 0, .25),
    contratar: () => tocar('fichas', 0, .25), liberar: () => tocar('fichas', 0, .25),
    legado: () => { tocarFaz('sino', 0.55); tocar.tom([[784, 0], [988, .08], [1175, .16], [1568, .24]], { onda: 'sine', dura: .5, volume: .045 }); },
    plantar: () => { tocarFaz('plantar', 0.82, taxaPlantio()); },
    colher: () => { const f = notaColheita(); tocar.tom([[f, 0], [f * 1.25, .055]], { onda: 'triangle', dura: .19, volume: .055 }); },
    arrancar: () => tocar.tom([[262, 0], [175, .05]], { onda: 'sine', dura: .14, volume: .09 }),
    proxima: () => tocar.tom([[659, 0]], { onda: 'sine', dura: .1, volume: .05 }),
    vender: () => tocar(somDeFicha(), 0, .25), venderMaquina: () => tocar(somDeFicha(), 0, .25), ajudar: () => tocar('fichas', 0, .25),
    decoracao: () => tocar('fichas', 0, .25), removerDecoracao: () => tocar(somDeFicha(), 0, .25),
    girar: () => tocar.tom([[520, 0], [660, .04]], { onda: 'sine', dura: .09, volume: .05 }),
  };
  Object.assign(SOM, { plantarVazios: SOM.plantar, colherTudo: SOM.colher, proximaTodos: SOM.proxima, loteCanteiros: SOM.plantar });
  Object.assign(SOM, {
    alimentar: extra => { tocarFaz('comer', 0.55); setTimeout(() => somBicho(extra?.tipo, 0.36), 140); },
    recolher: extra => { somBicho(extra?.tipo, 0.45); SOM.colher(); },
    recolherFabrica: SOM.colher,
    produzir: extra => { const fab = R.RECEITAS[extra?.receita]?.fabrica; if (fab) somFabIniciar(fab); else SOM.proxima(); },
    comprarBicho: extra => { somBicho(extra?.tipo, 0.42); SOM.maquina(); },
    construir: SOM.maquina, expandirFila: SOM.melhorar, venderItem: SOM.vender,
    atender: () => { tocarFaz('sino', 0.55); SOM.coletar(); },
    comprarBarraca: SOM.vender,
    porNaBarraca: SOM.proxima, tirarDaBarraca: SOM.proxima, destacarBarraca: SOM.proxima,
    encherCaixa: SOM.coletar, ajudarCaixa: SOM.coletar, despacharCarga: SOM.legado, pedirAjudaCaixa: SOM.proxima,
    entregarPratoBanquete: SOM.coletar, trocarBanquete: SOM.proxima,
    abrirPacote: SOM.legado, resgatarCheckin: SOM.legado, plantarArvore: SOM.plantar, colherArvore: SOM.colher, colherTodasArvores: SOM.colher, reviverArvore: SOM.coletar,
    cortarArvore: SOM.arrancar, abrirBau: SOM.legado, resgatarConquista: SOM.legado,
    contratarEspecialista: SOM.legado, configurarEspecialista: SOM.proxima, contratarMinistro: SOM.legado, diretrizMinistro: SOM.proxima, melhorarCercado: SOM.melhorar, travarBar: SOM.proxima, limiteDespensa: SOM.proxima, temaFazenda: SOM.decoracao,
    proporTroca: SOM.proxima, cancelarTroca: SOM.proxima, aceitarTroca: SOM.coletar, decoracaoFazenda: SOM.decoracao, resgatarMutirao: SOM.legado,
    doarVila: SOM.coletar, criarPedido: SOM.proxima, cancelarPedido: SOM.proxima, doarPedido: SOM.coletar, regarAmigo: SOM.coletar, aplaudirMural: SOM.proxima,
    gorjeta: () => { tocar(somDeFicha(), 0, .24); tocar.tom([[1319, 0], [1760, .06]], { atraso: 60, volume: .035 }); },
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
  let ultVendaNpcBarraca = 0;
  function receber(r) {
    const marcoAntes = e ? R.marcoFazenda(e) : null;
    const snapAntes = e ? snapshotMarco(e) : null;
    const conqAntes = e ? new Set(R.CONQUISTAS.filter(c => !e.conquistas?.[c.id] && c.prog(e) >= c.meta).map(c => c.id)) : null;
    e = r.estado; erroConta = null;
    if (Array.isArray(e?.barracaVendasNpc) && e.barracaVendasNpc.length) {
      const ult = e.barracaVendasNpc[e.barracaVendasNpc.length - 1];
      if (!ultVendaNpcBarraca) {
        ultVendaNpcBarraca = ult.id;
      } else if (ult.id > ultVendaNpcBarraca) {
        for (const v of e.barracaVendasNpc) {
          if (v.id > ultVendaNpcBarraca && ativo() && !visitando) {
            showToast(`🛒 ${v.npc} comprou ${v.qtd}× ${R.nomeDe(v.item)} da sua Barraquinha (+${fmt(v.preco)} no cofre)!`, 'success', 4500);
          }
        }
        ultVendaNpcBarraca = ult.id;
      }
    }
    if (r.temporada) temporada = r.temporada;
    if (r.vilaResumo) vilaResumo = r.vilaResumo;
    if (r.produtoresHarm) produtoresHarm = r.produtoresHarm;
    avisarFimDaTemporada(r.fimTemporada);
    avisarRecomeco(r.recomeco);
    diferenca = r.agora - Date.now();
    if (r.teste !== teste) { teste = Boolean(r.teste); $('.cassino-teste').hidden = !teste; }
    if (r.carteira) {
      saldo = r.carteira.saldo;
      window.dispatchEvent(new CustomEvent('teletela-carteira', { detail: { carteira: r.carteira, de: 'cassino' } }));
    }
    desenhar();
    if (marcoAntes != null && ativo() && !visitando) {
      const marcoDepois = R.marcoFazenda(e);
      if (marcoDepois > marcoAntes) {
        esconderProgressoMarco();
        abrirModalMarco(marcoDepois);
      } else {
        const novasConqs = conqAntes ? R.CONQUISTAS.filter(c => !e.conquistas?.[c.id] && c.prog(e) >= c.meta && !conqAntes.has(c.id)) : [];
        if (novasConqs.length) {
          novasConqs.forEach(c => mostrarConquistaPronta(c));
          atualizarBadgeJornal();
        } else if (snapAntes && marcoDepois === marcoAntes) {
          const snapDepois = snapshotMarco(e);
          if (snapDepois && snapDepois.proxNivel === snapAntes.proxNivel) {
            let escolhido = null;
            for (let i = 0; i < snapDepois.itens.length; i++) {
              const a = snapAntes.itens[i], b = snapDepois.itens[i];
              if (!a || !b || b.val <= a.val) continue;
              if (!escolhido || (b.ok && !escolhido.b.ok)) escolhido = { a, b };
            }
            if (escolhido) mostrarProgressoMarco(snapDepois.prox, escolhido.a.val, escolhido.b.val, escolhido.b.meta, escolhido.b.texto, escolhido.b.ok);
          }
        }
      }
    }
    if (ativo() && !visitando && aba === 'roca') tentarAbrirCheckinAuto(e);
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
    SOM[nome]?.(extra);
    if (rotulo && ev) voar(rotulo(r.resultado || {}), ev.clientX, ev.clientY);
    return r.resultado || {};
  }
  async function ver() {
    const r = await pedir('ver', { fundo: !ativo() }); // com o cassino fechado, não começa a fila na porta
    if (r.erro && !r.estado) { erroConta = r.erro; desenhar(); }
  }

  // ---------- Efeitos ----------
  function camadaFxGlobal() {
    let el = document.querySelector('.ck-fx-camada');
    if (!el) {
      el = document.createElement('div');
      el.className = 'ck-fx-camada';
      el.setAttribute('aria-hidden', 'true');
      document.body.append(el);
    }
    return el;
  }
  function limitarFx(camada, max = 52) {
    while (camada.childElementCount > max) camada.firstElementChild?.remove();
  }
  function pulsarHud(seletor) {
    const el = typeof seletor === 'string' ? $(seletor) : seletor;
    if (!el || el.hidden || semMovimento.matches) return;
    el.classList.remove('hud-pulso');
    void el.offsetWidth;
    el.classList.add('hud-pulso');
  }
  function pulsarConstrucao(tipo) {
    if (!tipo || semMovimento.matches) return;
    const el = raiz.querySelector(`.faz-obj[data-faz-tipo="${tipo}"]`);
    if (!el) return;
    el.classList.remove('faz-bounce');
    void el.offsetWidth;
    el.classList.add('faz-bounce');
  }
  function estourarTela(x, y, tipo = 'ouro', qtd = 8) {
    if (semMovimento.matches) return;
    const camada = camadaFxGlobal();
    limitarFx(camada, 44);
    const coresConfete = ['#fee761', '#63c74d', '#2ce8f5', '#ff6b8b', '#c975ff', '#ff9c38'];
    for (let i = 0; i < qtd; i++) {
      const p = document.createElement('i');
      p.className = `cas-fx-part ${tipo}`;
      if (tipo === 'coracao') p.textContent = '♥';
      if (tipo === 'confete') p.style.setProperty('--cor', coresConfete[i % coresConfete.length]);
      const ang = (Math.PI * 2 * i / qtd) + (Math.random() - .5) * 0.6;
      const dist = (tipo === 'confete' ? 68 : 34) + Math.random() * (tipo === 'confete' ? 76 : 42);
      p.style.left = `${x}px`;
      p.style.top = `${y}px`;
      p.style.setProperty('--sx', `${Math.round(Math.cos(ang) * dist)}px`);
      p.style.setProperty('--sy', `${Math.round(Math.sin(ang) * dist - (tipo === 'agua' ? 8 : 24))}px`);
      p.style.setProperty('--rot', `${Math.round((Math.random() - .5) * 280)}deg`);
      p.style.setProperty('--dur', `${(440 + Math.random() * 280).toFixed(0)}ms`);
      camada.append(p);
      setTimeout(() => p.remove(), 760);
    }
  }
  function voarCoinsHud(x, y, qtd = 5) {
    if (semMovimento.matches) return;
    const alvo = $('.hud-taxa') || $('.cassino-cofre-btn');
    if (!alvo) return;
    const ra = alvo.getBoundingClientRect();
    const tx = ra.left + ra.width / 2, ty = ra.top + ra.height / 2;
    const camada = camadaFxGlobal();
    limitarFx(camada, 44);
    for (let i = 0; i < qtd; i++) {
      setTimeout(() => {
        const m = document.createElement('span');
        m.className = 'cas-coin-voo';
        const ox = x + (Math.random() - .5) * 32, oy = y + (Math.random() - .5) * 20;
        const dx = tx - ox, dy = ty - oy;
        m.style.left = `${ox}px`; m.style.top = `${oy}px`;
        m.style.setProperty('--mx', `${Math.round(dx * 0.45 + (Math.random() - .5) * 76)}px`);
        m.style.setProperty('--my', `${Math.round(Math.min(dy * 0.45, -45) - 32 - Math.random() * 34)}px`);
        m.style.setProperty('--tx', `${Math.round(dx)}px`);
        m.style.setProperty('--ty', `${Math.round(dy)}px`);
        camada.append(m);
        setTimeout(() => {
          m.remove();
          pulsarHud(alvo);
          if (i < 3) tocar.tom([[1047 + i * 130, 0], [1568 + i * 140, .025]], { onda: 'triangle', dura: .055, volume: .022 });
        }, 460);
      }, i * 52);
    }
  }
  function anunciarMaterialRaro(matId, x, y) {
    const nome = R.MATERIAIS[matId]?.nome || 'Material';
    tocar.tom([[880, 0], [1175, .055], [1568, .11]], { onda: 'triangle', dura: .12, volume: .035 });
    estourarTela(x, y, 'raro', 10);
    voar(`★ +1 ${nome}!`, x, y - 14, 'raro');
  }
  function pontoTelaFaz(fx, fy) {
    const faz = $('.cassino-fazenda');
    if (!faz) return [window.innerWidth / 2, window.innerHeight / 2];
    const r = faz.getBoundingClientRect();
    const { w, h } = R.terrenoFazenda(vendo()); // fx/fy em px da arte; o terreno cresce
    return [r.left + fx / (w * R.CELULA) * r.width, r.top + fy / (h * R.CELULA) * r.height];
  }
  function voar(texto, x, y, tipo = '') {
    if (!texto) return;
    const v = document.createElement('div');
    const cls = tipo || (/\+\d/.test(texto) && /coin/i.test(texto) ? 'coin' : '');
    v.className = `cassino-voa${cls ? ' ' + cls : ''}`;
    v.textContent = texto;
    v.style.left = `${x}px`; v.style.top = `${y}px`;
    v.style.setProperty('--dx', `${Math.round((Math.random() - .5) * 44)}px`);
    document.body.append(v);
    setTimeout(() => v.remove(), cls === 'raro' ? 1280 : 980);
  }
  const cache = new WeakMap();
  const por = (el, html) => { if (cache.get(el) !== html) { el.innerHTML = html; cache.set(el, html); } };
  // Temporada 2: o clicker mora no painel da direita (placar, alavanca, compras) e em volta do
  // salão (elevador, eventos). Cada andar é um salão com as mesmas regras (R.vistaAndar).
  let andarVisto = 'terreo', meuAndar = 'terreo'; // meuAndar: onde você estava antes de visitar alguém
  const clickerUI = criarClickerUI({ painel: $('.ck-painel'), cenaEl: $('.cassino-cena[data-cena="cassino"]'), estado: () => e, agora, acao, showToast, voar, tocar,
    fx: { estourarTela, voarCoinsHud },
    teste: () => teste, visivel: () => ativo() && cena === 'cassino' && !visitando, editando: () => editando,
    abrirLoja: aba => abrirLoja(aba), abrirCardapio: () => abrirAjudaBar(), andar: () => andarVisto, irAndar: id => irAndar(id),
    visita: () => (visitando && ativo() && cena === 'cassino' ? visitando : null),
    aoConquista: item => mostrarConquistaSteam(item) });
  let cofrePct = 0; // quanto do cofre está cheio (0 a 100)
  const tutorial = criarTutorial({
    raiz, area: raiz.querySelector('.cassino-jogo'), estado: () => e, saldo: () => saldo || 0, agora, fat: () => clickerUI.fatAgora(), cofre: () => cofrePct / 100, acao,
    cena: () => cena, trocarCena: nova => trocarCena(nova), abrirLoja: aba => abrirLoja(aba), fecharLoja: () => fecharLoja(), irTerreo: () => irAndar('terreo'),
    // Nada por cima: visita, edição e janelas abertas escondem o tutorial até fechar.
    livre: comLoja => ativo() && !visitando && !editando && !editandoFaz && cena !== 'amigos' && (comLoja || !lojaAberta) && !jornalAberto && !marcoModalAberto && !checkinModalAberto && $('.cassino-ajuda-modal')?.hidden !== false,
    som: qual => { if (qual === 'passo') tocar.tom([[784, 0], [1175, .07]], { onda: 'triangle', dura: .16, volume: .045 }); else tocar.tom([[988, 0]], { onda: 'sine', dura: .12, volume: .035 }); },
    festa: (g, r) => {
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      tocarFaz('marco_subiu', .6); estourarTela(x, y, 'confete', 26); voarCoinsHud(x, y, 6);
      showToast(`+${fmtF(g.premioF)} F$, +${fmt(g.premioCoins)} coins e +${g.vales} vales. Boa sorte, chefia!`, 'success', 4500);
    },
  });
  function irAndar(id) {
    const novo = R.ehAndar(id) ? id : 'terreo';
    if (novo === andarVisto) return;
    if (editando) alternarEdicao(false);
    andarVisto = novo;
    selecionada = null;
    vistaCache = null; assinaturaSala = ''; assinatura = '';
    desenhar();
    medirEscala();
  }
  // O salão que está na tela: o térreo (o próprio estado) ou a vista do andar escolhido.
  let vistaCache = null;
  function salaVista() {
    const base = vendo();
    if (!base?.clicker || !R.ehAndar(andarVisto) || !CK.andarAberto(base.clicker, andarVisto)) return base;
    if (vistaCache?.base !== base || vistaCache.andar !== andarVisto) vistaCache = { base, andar: andarVisto, v: R.vistaAndar(base, andarVisto) };
    return vistaCache.v;
  }
  const andarParam = () => (e?.clicker && R.ehAndar(andarVisto) ? andarVisto : null);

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
    vistaCache = null;
    desenharTopo();
    if (lojaAberta) desenharLoja();
    clickerUI.desenhar(); // fora do cassino só esconde o painel da alavanca e sai
    if (cena === 'cassino') desenharCassino();
    else if (cena === 'roca') desenharRoca();
    else if (cena === 'conquistas') desenharConquistas();
    else desenharAmigos();
  }

  // Cartão do salão: quanto tem no cofre (dourado quando encheu).
  function desenharSalao() {
    if (!status) return;
    if (!e) { status.textContent = 'Rende coins até com o app fechado'; return; }
    R.avancar(e, agora());
    const taxa = R.taxaHora(e, agora()), cheio = taxa > 0 && e.cofre >= taxa * R.cofreHoras(e) - 0.01;
    status.textContent = !taxa ? 'Sem comida no bar: ponha no cardápio' : cheio ? 'Cofre cheio! Venha coletar' : `${fmt(e.cofre)} no cofre · ${fmt(prev(e, agora()).total)}/h`;
    cartao.dataset.vivo = taxa ? '1' : '';
    cartao.classList.toggle('chamando', cheio);
    cartao.setAttribute('aria-label', 'Seu cassino. ' + status.textContent);
  }

  // A temporada é a mesma pra todo mundo e acaba às 03h de Brasília (servidor, cassino.js). O recomeço de janeiro é às 12h do dia 2.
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

  // A temporada voltou do zero: em 27/12 pra testar a 6.1, em 01/01/2027 pra valer.
  function avisarRecomeco(novo) {
    if (!novo) return;
    const chave = 'teletela-cassino-recomeco-visto';
    try { if (localStorage.getItem(chave) === novo.id) return; localStorage.setItem(chave, novo.id); } catch {}
    const mao = `Você está com ★ ${novo.estrelas} pra gastar na árvore e tem um bônus grátis nos Portais e outro nos Paraguaios.`;
    showToast(novo.teste ? `Semana de teste: tudo voltou do zero pra todo mundo experimentar a 6.1. ${mao} Em 2 de janeiro, às 12h, zera de novo e começa pra valer.`
      : `Agora é pra valer: a temporada recomeçou do zero pra todo mundo. ${mao}`, 'success', 14000);
  }

  function desenharTopo() {
    const t = agora(), taxa = R.taxaHora(e, t), horas = R.cofreHoras(e), limite = taxa * horas;
    const pct = limite ? Math.min(100, e.cofre / limite * 100) : 0;
    $('.cassino-taxa').textContent = fmt(prev(e, t).total);
    $('.cassino-dia').textContent = temporada ? `T${temporada.numero} · ${quantoFalta(temporada.fim - t)}`
      : `Dia ${Math.min(R.DIAS_TEMPORADA, R.diaTemporada(e, t))}/${R.DIAS_TEMPORADA}`;
    $('.cassino-estrelas').textContent = `★ ${e.estrelas}`;
    const impTopo = R.nivelImperio(e);
    const conqBadge = $('.conq-tab-badge');
    if (conqBadge) {
      const nProntas = R.conquistasProntas(e);
      conqBadge.hidden = !nProntas;
      if (nProntas) conqBadge.textContent = String(nProntas);
    }
    const impBtn = $('.hud-imperio');
    if (impBtn) {
      $('.cassino-imperio-nv').textContent = `Império ${impTopo.nivel}/4`;
      $('.cassino-imperio-nome').textContent = impTopo.nome;
      impBtn.dataset.nivel = String(impTopo.nivel);
      impBtn.title = `Império Nv. ${impTopo.nivel}/4 (${impTopo.nome}) — clique para ver bônus e evolução Cassino + Fazenda`;
    }
    if (imperioModalAberto) desenharModalImperio();
    const caixaDesp = Math.floor(e.caixaDespensa || 0), noCofre = e.cofre + caixaDesp;
    $('.cassino-cofre-valor').textContent = fmt(noCofre);
    $('.cassino-barra > div').style.width = `${pct}%`;
    $('.cassino-barra').classList.toggle('cheio', pct >= 99.9);
    $('.cassino-cofre-horas').textContent = `${horas}h`;
    const btnColetar = $('.cassino-coletar');
    btnColetar.disabled = noCofre < 1;
    btnColetar.classList.toggle('tem-saldo', noCofre >= 1);
    btnColetar.classList.toggle('cheio', pct >= 99.9);
    const dicaCofre = !taxa ? (e.clicker ? (e.niveis.bar ? 'O bar parou: ponha no cardápio algo que tenha no estoque.' : 'O cofre enche com as vendas do bar. Abra o bar na Loja (Salão e bar).') : 'Compre um caça-níquel pra começar a produzir.')
      : pct >= 99.9 ? 'Cofre cheio! Clique pra coletar agora.'
      : `Enche em ${fmtTempo((limite - e.cofre) / taxa * HORA)}. Clique pra coletar.`;
    btnColetar.title = `Cofre (guarda ${horas} h) — ${dicaCofre}${caixaDesp ? ` Inclui ${fmt(caixaDesp)} das vendas do Despenseiro, que não ocupam o cofre.` : ''}`;
    const dicaEl = $('.cassino-cofre-dica');
    if (dicaEl) dicaEl.textContent = dicaCofre;
    raiz.dataset.mundo = cena;
    if (cena === 'roca') desenharHudFazenda(vendo(), t); else ajustarLadoFaz();
    desenharBadgesMundo(t);
    cofrePct = pct;
    tutorial.conferir();
  }

  function desenharBadgesMundo(t) {
    if (!e || visitando) return;
    // Badge verde na Fazenda: colheitas + fábricas + bichos prontos
    const dotFaz = $('.hud-dot-faz');
    if (dotFaz) {
      const prontosCant = (e.canteiros || []).filter(c => c && c.plantado + R.tempoCultura(e, c.cultura, t) <= t).length;
      const prontosFab = Object.values(e.fabricas || {}).reduce((s, f) => s + R.prontosFabrica(f, t).length, 0);
      const prontosBic = Object.entries(e.bichos || {}).reduce((s, [tipo, l]) => s + l.filter(a => R.bichoPronto(a, tipo, t, e)).length, 0);
      const totalFaz = prontosCant + prontosFab + prontosBic;
      dotFaz.hidden = cena === 'roca' || totalFaz === 0;
      if (!dotFaz.hidden) { dotFaz.textContent = String(totalFaz); dotFaz.title = `${totalFaz} item(ns) pronto(s) na Fazenda!`; }
    }
    // Badge dourado no Cassino: melhorias compráveis ou eventos ativos
    const dotCas = $('.hud-dot-cas');
    if (dotCas && e.clicker) {
      const fat = clickerUI.fatAgora();
      const upProntos = Object.keys(CK.MELHORIAS).filter(id => !e.clicker.mel[id] && CK.melhoriaLiberada(e.clicker, id) && CK.MELHORIAS[id].custo <= fat).length;
      const evAtivos = CK.eventosEm(e.clicker, t).length;
      const totalCas = upProntos + evAtivos;
      dotCas.hidden = cena === 'cassino' || totalCas === 0;
      if (!dotCas.hidden) { dotCas.textContent = evAtivos ? '!' : String(totalCas); dotCas.title = evAtivos ? 'Cliente especial no salão!' : `${upProntos} melhoria(s) pronta(s) no Cassino!`; }
    }
  }

  const LS_MARCO_WIDGET = 'teletela-marco-widget';
  let marcoWidgetAberto = localStorage.getItem(LS_MARCO_WIDGET) != null
    ? localStorage.getItem(LS_MARCO_WIDGET) === '1'
    : (typeof window !== 'undefined' ? window.innerWidth >= 680 : true);

  // Menu do lado da fazenda: opcional, cada aparelho lembra a sua escolha. Visitando ou arrumando a fazenda
  // ele sai da frente e a cena volta a ocupar tudo.
  const LS_LADO_FAZ = 'teletela-fazenda-menu';
  let ladoFaz = false, painelFazenda = null;
  try { ladoFaz = localStorage.getItem(LS_LADO_FAZ) === '1'; } catch {}
  const comLadoFaz = () => ladoFaz && cena === 'roca' && !visitando && !editandoFaz && Boolean(e);
  function ajustarLadoFaz() {
    const liga = comLadoFaz(), bt = $('.cassino-lado-faz');
    raiz.classList.toggle('faz-com-menu', liga);
    $('.fz-painel').hidden = !liga;
    bt.hidden = cena !== 'roca' || Boolean(visitando) || editandoFaz;
    bt.setAttribute('aria-pressed', String(ladoFaz));
    bt.title = ladoFaz ? 'Fechar o menu e deixar a fazenda em tela cheia' : 'Abrir o menu da fazenda aqui do lado';
    bt.querySelector('span').textContent = ladoFaz ? 'Tela cheia' : 'Menu';
    if (liga) painelFazenda ??= criarPainelFazenda({ el: $('.fz-painel'), por, esc, fmt, fmtTempo, iconeItem, icones: ICONE_CONSTRUCAO, npcBalcaoDe });
    return liga;
  }

  function desenharHudFazenda(x, t) {
    if (!x) return;
    const lado = ajustarLadoFaz();
    const esconder = Boolean(visitando) || editandoFaz;
    const tl = $('.faz-hud-tl'), bl = $('.faz-hud-bl'), br = $('.faz-hud-br');
    if (lado) painelFazenda.desenhar(x, t, { saldo, taxa: prev(x, t).total, estacao: estacaoDe(x) });
    if (bl) bl.hidden = esconder || lado; // com o menu aberto, estoque e Marco moram nele
    if (br) br.hidden = esconder;
    if (tl) {
      tl.hidden = esconder || lado;
      if (!esconder) {
        const atual = R.marcoFazenda(x);
        const cur = R.MARCOS_FAZENDA[atual - 1];
        const prox = R.MARCOS_FAZENDA[atual];
        const feitos = prox ? prox.reqs.filter(r => r.ok(x)).length : 1;
        const totalReq = prox ? prox.reqs.length : 1;
        const pctM = Math.round((feitos / totalReq) * 100);
        const pats = Object.values(R.PATROCINIOS).filter(p => R.patrocinioAtivo(x, p.id, t));
        const patsHtml = pats.map(p => {
          const falta = Math.max(1, Math.ceil((x.patrocinios[p.id].ate - t) / 60e3));
          const txt = falta >= 60 ? `${Math.floor(falta / 60)}h${falta % 60 ? ` ${falta % 60}m` : ''}` : `${falta}m`;
          return `<span class="faz-hud-pat" title="${esc(p.desc)}"><b>${esc(p.nome)}</b> <small>${txt}</small></span>`;
        }).join('');

        let marcoHtml = '';
        if (!prox) {
          marcoHtml = `<button type="button" class="faz-hud-marco completo" data-faz-marco title="Fazenda no Marco máximo! Clique pra ver detalhes">`
            + `<span class="faz-hud-marco-num">★ M${cur.nivel}</span>`
            + `<span class="faz-hud-marco-info"><b>${esc(cur.nome)}</b><small>Marco máximo!</small></span>`
            + `</button>`;
        } else if (!marcoWidgetAberto) {
          marcoHtml = `<button type="button" class="faz-hud-marco" data-marco-widget-toggle title="Mostrar requisitos do Marco ${prox.nivel} (${feitos}/${totalReq})">`
            + `<span class="faz-hud-marco-num">M${cur.nivel}</span>`
            + `<span class="faz-hud-marco-info"><b>${esc(cur.nome)} <small class="faz-hud-marco-cnt">${feitos}/${totalReq} ▸</small></b><span class="faz-hud-marco-bar"><i style="width:${pctM}%"></i></span></span>`
            + `</button>`;
        } else {
          const reqsHtml = prox.reqs.map(r => {
            const ok = r.ok(x);
            const pr = !ok && r.prog ? r.prog(x) : null;
            const pctR = pr ? Math.min(100, Math.round((pr[0] / Math.max(1, pr[1])) * 100)) : 0;
            const label = r.rotulo ? r.rotulo(x) : r.texto;
            const cli = !ok && r.atalho;
            const tag = cli ? 'button' : 'div';
            const attrs = cli ? `type="button" class="marco-w-item clicavel" data-marco-atalho="${r.atalho}" title="Ir para ${esc(r.texto)}"` : `class="marco-w-item${ok ? ' ok' : ''}"${r.dica ? ` title="${esc(r.texto)}"` : ''}`;
            return `<${tag} ${attrs}>`
              + `<span class="marco-w-chk">${ok ? '✓' : '○'}</span>`
              + `<span class="marco-w-txt"><span>${esc(label)}</span>${!ok && r.dica ? `<small>${esc(r.dica)}</small>` : ''}`
              + (pr ? `<span class="marco-w-bar"><i style="width:${pctR}%"></i></span>` : '')
              + `</span>`
              + (cli ? '<span class="marco-w-seta">→</span>' : '')
              + `</${tag}>`;
          }).join('');
          marcoHtml = `<div class="faz-marco-widget">`
            + `<div class="marco-w-topo">`
            + `<button type="button" class="marco-w-cab" data-marco-widget-toggle title="Recolher lista de Marcos">`
            + `<span class="faz-hud-marco-num">M${cur.nivel}→${prox.nivel}</span>`
            + `<span class="marco-w-titulo"><b>${esc(prox.nome)}</b><small>${feitos}/${totalReq} prontos ▾</small></span>`
            + `</button>`
            + `<button type="button" class="marco-w-det" data-faz-marco title="Abrir loja e ver detalhes dos Marcos">?</button>`
            + `</div>`
            + `<div class="marco-w-libera">Libera: ${esc(prox.libera)}</div>`
            + `<div class="marco-w-lista">${reqsHtml}</div>`
            + `</div>`;
        }
        por(lado ? painelFazenda.marco : tl, marcoHtml + patsHtml);
      }
    }
    if (!esconder) {
      const estEl = $('.faz-hud-estoque-meta');
      if (estEl) {
        const cel = Math.floor(R.totalEstoque(x)), capC = R.capacidadeCeleiro(x);
        const desp = Math.floor(R.totalDespensa(x)), capD = R.capacidadeDespensa(x);
        estEl.textContent = `${cel}/${capC} · ${desp}/${capD}`;
      }
    }
  }

  // ---------- Loja (modal com abas e vitrines pixel art) ----------
  const modoLoja = () => cena === 'roca' ? 'roca' : 'cassino';
  const abasLoja = modo => modo === 'cassino' && e?.clicker ? ABAS_CLICKER : ABAS_LOJA[modo];
  // Com o clicker, a loja do cassino desenha linhas compactas no lugar dos cartões grandes.
  let lojaEmLinhas = false;
  let ministroAberto = false; // Loja: a explicação completa do Ministro, embaixo da equipe
  const arteImg = (src, w, h, cls = '') => `<img class="loja-sprite${cls ? ' ' + cls : ''}" src="${src}" width="${w}" height="${h}" alt="" draggable="false">`;
  // primeiro dos 4 quadros de uma decoração animada, em 2×
  const arteFita = (nome, w, h) => `<span class="loja-sprite-folha" style="width:${w * 2}px;height:${h * 2}px;background:url(cassino/${nome}.png) 0 0/${w * 8}px ${h * 2}px no-repeat"></span>`;
  const arteFolha = (url, col, lin, q, w, h, k) =>
    `<span class="loja-sprite-folha" style="width:${q * k}px;height:${q * k}px;aspect-ratio:1;${folhaPct(url, col, lin, q, w, h)}"></span>`;
  const arteHumanoFaz = (arq, esc = 3.2) =>
    `<span class="loja-sprite-folha" style="width:${Math.round(16 * esc)}px;height:${Math.round(17 * esc)}px;background-image:url(cassino/${arq}.png);background-size:300% 400%;background-position:0% 0%;background-repeat:no-repeat"></span>`;
  const arteCorpo = n =>
    `<span class="loja-sprite-folha" style="width:40px;height:48px;background-image:url(${corpo(n)});background-size:160px 240px;background-position:0 -12px;background-repeat:no-repeat"></span>`;
  const artePlanta = (c, k = 4) => { const [lin, lado] = R.CULTURAS[c].folha; return arteFolha('cassino/plantas.png', lado * 6, lin, 16, 192, 160, k); };

  // Ícones 24×24 nossos (scripts/arte-arvore.py): poderes da árvore e cartões de Salão e bar
  const arteNova = nome => arteImg(`cassino/arvore/${nome}.png`, 48, 48, 'arte-nova');
  const ICONE_BICHO = {
    galinha: folhaPct('cassino-local/fazenda/galinha.png', 1, 0, 16, 48, 64),
    vaca: folhaPct('cassino-local/fazenda/vaca.png', 1, 0, 24, 72, 96),
    abelha: folhaPct('cassino/abelha.png', 0, 0, 16, 48, 64),
    porco: folhaPct('cassino/porco.png', 1, 0, 24, 72, 96),
  };
  const ICONE_FABRICA = {
    moinho: img('cassino-local/fazenda/moinho.png'),
    padaria: img('cassino-local/fazenda/padaria.png'),
    laticinio: img('cassino/fab_laticinio.png'),
    cafeteria: img('cassino/fab_cafeteria.png'),
    confeitaria: img('cassino/fab_confeitaria.png'),
    cozinha: img('cassino/fab_cozinha.png'),
  };
  const ICONE_CONSTRUCAO = {
    ...ICONE_FABRICA,
    galinheiro: ICONE_BICHO.galinha,
    curral: ICONE_BICHO.vaca,
    apiario: ICONE_BICHO.abelha,
    chiqueiro: ICONE_BICHO.porco,
    pomar: img('cassino-local/fazenda/arvore-laranja.png'),
    barraquinha: img('cassino-local/fazenda/barraquinha.png'),
    correio: img('cassino/correio.png'),
    celeiro: img('cassino-local/fazenda/celeiro.png'),
  };
  const ARTE_BICHO = {
    galinha: arteFolha('cassino-local/fazenda/galinha.png', 1, 0, 16, 48, 64, 4),
    vaca: arteFolha('cassino-local/fazenda/vaca.png', 1, 0, 24, 72, 96, 3),
    abelha: arteFolha('cassino/abelha.png', 0, 0, 16, 48, 64, 4),
    porco: arteFolha('cassino/porco.png', 1, 0, 24, 72, 96, 3),
  };
  const ARTE_FABRICA = {
    moinho: arteImg('cassino-local/fazenda/moinho.png', 60, 96),
    padaria: arteImg('cassino-local/fazenda/padaria.png', 78, 93),
    laticinio: arteImg('cassino/fab_laticinio.png', 56, 91),
    cafeteria: arteImg('cassino/fab_cafeteria.png', 88, 91),
    confeitaria: arteImg('cassino/fab_confeitaria.png', 74, 90),
    cozinha: arteImg('cassino/fab_cozinha.png', 62, 96),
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
    verde: '<span class="loja-amostra-chao" style="background:#154a2e url(cassino-local/tapete-azul.png) 0 0/32px 32px repeat;background-blend-mode:soft-light"></span>',
    dourado: '<span class="loja-amostra-chao" style="background:#5c2b1f url(cassino/andares/tapete-dourado.png) 0 0/64px 64px repeat"></span>',
    vip: '<span class="loja-amostra-chao" style="background:#2b1640 url(cassino/andares/tapete-vip.png) 0 0/64px 64px repeat"></span>',
    caquinho: '<span class="loja-amostra-chao" style="background:#6b3027 url(cassino/boteco/piso.png) 0 0/128px 128px repeat"></span>',
  };
  const ARTE_PAREDE = {
    preta: '<span class="loja-amostra-parede" style="--pbg:#222229 url(cassino-local/parede-preta.png) 0 0/128px 32px repeat-x"></span>',
    vermelha: '<span class="loja-amostra-parede" style="--pbg:#7c1f2c url(cassino-local/parede-vermelha.png) 0 0/96px 32px repeat-x"></span>',
    bege: '<span class="loja-amostra-parede" style="--pbg:#b5aa91 url(cassino-local/parede-bege.png) 0 0/128px 32px repeat-x"></span>',
    azul: '<span class="loja-amostra-parede" style="--pbg:#1c3d6e url(cassino-local/parede-preta.png) 0 0/128px 32px repeat-x;filter:hue-rotate(15deg) saturate(1.4)"></span>',
    vip: '<span class="loja-amostra-parede" style="--pbg:#43205c url(cassino/andares/parede-vip.png) 0 0/64px 32px repeat-x"></span>',
    azulejo: '<span class="loja-amostra-parede" style="--pbg:#7fa38c url(cassino/boteco/parede.png) 0 0/128px 32px repeat-x"></span>',
  };

  function abrirLoja(abaInicial) {
    if (visitando || cena === 'amigos') return;
    if (editando) alternarEdicao(false);
    if (editandoFaz) alternarEdicaoFaz(false);
    $('.cassino-sementes').hidden = true;
    fecharPainelFaz();
    const modo = modoLoja();
    const irPomar = modo === 'roca' && abaInicial === 'pomar';
    const abaAlvo = irPomar ? 'sementes' : abaInicial;
    if (abaAlvo && abasLoja(modo).some(a => a.id === abaAlvo)) abaLoja[modo] = abaAlvo;
    lojaAberta = true;
    const modal = $('.cassino-loja-modal');
    modal.hidden = false;
    desenharLoja();
    if (irPomar) {
      requestAnimationFrame(() => modal.querySelector('#loja-sec-pomar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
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
  // Janela do cardápio do bar (o seu ou o do amigo que você visita).
  let ajudaAberta = false, ajudaVoltar = null;
  const dec = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
  // Temporada 2: o "?" do bar virou o cardápio. O bar só vende o que está nele; cada linha
  // mostra estoque, quanto vende, quanto rende e quando acaba, e dá pra trocar a lista aqui.
  const horasTxt = h => h >= 48 ? `${Math.floor(h / 24)} dias` : h >= 1 ? `${Math.floor(h)} h${h % 1 >= 0.25 ? ` ${Math.round((h % 1) * 60)} min` : ''}` : `${Math.max(1, Math.round(h * 60))} min`;
  function htmlCardapio(x) {
    const meu = x === e;
    if (!x.niveis.bar) {
      return '<p class="ajuda-bar-intro">O bar é uma lojinha: os clientes compram o que está no cardápio (colheita do celeiro e pratos da despensa), toda hora, e o dinheiro cai no cofre.</p>'
        + '<p class="ajuda-bar-total">Este bar ainda está fechado. Abra na Loja do cassino, aba Salão e bar.</p>';
    }
    const t = agora();
    const linhas = R.linhasCardapio(x, t), vagas = R.vagasCardapio(x), lista = x.cardapio || [];
    const vendendo = linhas.filter(l => l.vendendo).length, rende = linhas.reduce((s, l) => s + l.rendeHora, 0);
    const bonusFpsTotal = Math.round(R.bonusCardapio(x) * 100);
    const harm = R.harmonizacaoAtiva(x, t), diasH = R.diasRestantesHarm(t);
    const abertos = x.clicker ? CK.andaresAbertos(x.clicker) : [CK.ANDARES[0]];
    const nomeItem = id => R.CULTURAS[id]?.produto || R.COZINHA[id]?.nome || id;
    const fmtF = n => n >= 1e9 ? `${(n / 1e9).toFixed(2).replace('.', ',')} B` : n >= 1e6 ? `${(n / 1e6).toFixed(2).replace('.', ',')} M` : n >= 1e3 ? `${(n / 1e3).toFixed(1).replace(/\.0$/, '').replace('.', ',')} k` : String(Math.round(n));
    const tempoCurto = ms => {
      const m = Math.max(1, Math.ceil(ms / 60e3));
      return m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`;
    };
    const botao = (attr, rotulo, txt, ok = true) => meu ? `<button type="button" class="cardapio-btn" ${attr} aria-label="${rotulo}" title="${rotulo}" ${ok ? '' : 'disabled'}>${txt}</button>` : '';
    const iconeItemSrc = id => id === 'racao'
      ? 'cassino-local/fazenda/feno-pequeno.png'
      : `cassino/${R.CULTURAS[id]?.icone || R.ITENS[id]?.icone || id}.png`;
    const receitaTooltipTxt = id => {
      if (Object.hasOwn(R.CULTURAS, id)) {
        const c = R.CULTURAS[id];
        return `Roça · usa ${c.nome} (${tempoCurto(R.tempoCultura(x, id, t))}) · você tem ${fmt(R.quanto(x, id))}`;
      }
      const rec = R.RECEITAS[id];
      if (rec) {
        const fab = R.FABRICAS[rec.fabrica]?.nome || rec.fabrica;
        const ings = Object.entries(rec.pede).map(([k, q]) => `${R.nomeDe(k)} ${Math.floor(R.quanto(x, k))}/${q}`).join(', ');
        return `${fab} (${tempoCurto(R.tempoReceita(x, id, t))}) · precisa: ${ings}`;
      }
      const bicho = Object.values(R.BICHOS).find(b => b.da === id);
      if (bicho) return `${bicho.nome} · usa ${R.nomeDe(id)} (come ${bicho.come}× Ração · tem ${Math.floor(R.quanto(x, 'racao'))})`;
      return '';
    };
    const receitaCardapioHtml = (id, compacto = false) => {
      if (Object.hasOwn(R.CULTURAS, id)) {
        const c = R.CULTURAS[id];
        return `<span class="cardapio-rec"><span class="cardapio-orig">🌱 Roça · usa <b>${esc(c.nome)}</b>${compacto ? '' : ` (${tempoCurto(R.tempoCultura(x, id, t))})`}</span></span>`;
      }
      const rec = R.RECEITAS[id];
      if (rec) {
        const fab = R.FABRICAS[rec.fabrica]?.nome || rec.fabrica;
        const chips = Object.entries(rec.pede).map(([k, q]) => {
          const tem = Math.floor(R.quanto(x, k));
          const ok = tem >= q;
          return `<span class="cardapio-ing ${ok ? 'ok' : 'falta'}" title="${esc(R.nomeDe(k))}: você tem ${tem}, precisa ${q}"><img src="${iconeItemSrc(k)}" alt="" draggable="false">${compacto ? '' : `${esc(R.nomeDe(k))} `}${tem}/${q}</span>`;
        }).join('');
        return `<span class="cardapio-rec"><span class="cardapio-orig">${esc(fab)}${compacto ? '' : ` (${tempoCurto(R.tempoReceita(x, id, t))})`}</span><span class="cardapio-ings">${chips}</span></span>`;
      }
      const bicho = Object.values(R.BICHOS).find(b => b.da === id);
      if (bicho) {
        const temRacao = Math.floor(R.quanto(x, 'racao'));
        const come = bicho.come || 1;
        return `<span class="cardapio-rec"><span class="cardapio-orig">${esc(bicho.nome)} · usa <b>${esc(R.nomeDe(id))}</b></span><span class="cardapio-ings"><span class="cardapio-ing ${temRacao >= come ? 'ok' : 'falta'}" title="Ração: você tem ${temRacao}, precisa ${come}"><img src="${iconeItemSrc('racao')}" alt="" draggable="false">${compacto ? '' : 'Ração '}${temRacao}/${come}</span></span></span>`;
      }
      return '';
    };
    const cheioCard = lista.length >= vagas;
    const fatDisp = x.clicker ? (x.clicker.fat || 0) : 0;
    let h = `<div class="cardapio-cab">`
      + `<div class="cardapio-topo-linha"><p class="ajuda-bar-intro">Cada andar pede <b>2 Da Casa</b> + <b>1 ★ Prato Estrela</b> (3/3 = <b>🔥 Noite Lotada</b>: +75% F$/s e +10m Turbo 2×).</p>`
      + `<div class="cardapio-resumo"><span><b>${lista.length}</b>/${vagas} vagas</span><span><b>${vendendo}</b> vendendo · <b>+${bonusFpsTotal}% F$/s</b></span><span><b>${fmt(rende)} coins/h</b></span></div></div>`
      + `<div class="cardapio-harm"><b>🥂 Harmonização dos andares</b> <small>(gira em ${diasH} ${diasH === 1 ? 'dia' : 'dias'})</small><ul>`
      + abertos.map(a => {
        const ha = harm[a.id];
        const maitreResto = ha.maitreAte > t ? ha.maitreAte - t : 0;
        const itensHtml = ha.favoritos.map(id => {
          const ehEstrela = id === ha.estrela;
          const ativo = ha.ativos.includes(id);
          const viaMaitre = ehEstrela && ha.viaMaitre && maitreResto > 0;
          const noBarReal = ativo && !viaMaitre;
          const est = R.quanto(x, id);
          const orig = R.origemItemBar(id);
          const marcoOk = R.marcoFazenda(x) >= orig.marco;
          const oferta = meu && !noBarReal && est < 1 ? ofertaAmigoPara(id) : null;
          let acaoHtml = '';
          if (viaMaitre) {
            acaoHtml += `<span class="ck-harm-maitre" title="Contrato do Maitre ativo por mais ${tempoCurto(maitreResto)} (garante a Harmonização + Noite Lotada). Colocar o prato real no cardápio também vende por Coins/h!">🎩 ${tempoCurto(maitreResto)}</span>`;
          }
          if (meu && !noBarReal) {
            if (est >= 1) {
              acaoHtml += `<button type="button" class="ck-harm-acao por" data-cardapio-por="${id}" ${cheioCard ? 'disabled title="Cardápio cheio"' : `title="Colocar ${esc(nomeItem(id))} no cardápio (rende Coins/h + bônus do prato)"`}>+ Pôr</button>`;
            } else {
              const partes = [];
              if (oferta) partes.push(btnComprarAmigoHtml(id, true));
              if (marcoOk) {
                partes.push(`<button type="button" class="ck-harm-acao ir" data-ir-origem="${id}" title="Ir produzir ${esc(nomeItem(id))} (${esc(orig.rotulo)})">Fazer →</button>`);
              } else if (!viaMaitre) {
                partes.push(`<span class="ck-harm-lock" title="Requer Marco ${orig.marco} na Fazenda (${esc(orig.rotulo)})">🔒 M${orig.marco}</span>`);
              }
              if (ehEstrela && x.clicker && !viaMaitre) {
                const nProd = produtoresHarm ? (produtoresHarm[id] ?? 0) : null;
                const escasso = nProd === 0;
                const custoImp = R.custoImportacaoMaitre(x, t, { escasso });
                const podePagar = fatDisp >= custoImp;
                const tipImp = escasso
                  ? `Contrato do Maitre (6h) com 50% OFF — ninguém no servidor produz ${esc(nomeItem(id))} ainda! Paga ${fmtF(custoImp)} F$ (9 min de produção) para ativar a Harmonização + Noite Lotada por 6h (não vende por Coins/h).`
                  : `Contrato do Maitre (6h): paga ${fmtF(custoImp)} F$ (18 min de produção) para ativar a Harmonização + Noite Lotada por 6h.${nProd > 0 ? ` ${nProd} ${nProd === 1 ? 'amigo já produz' : 'amigos já produzem'} — comprar na Barraquinha ou produzir é ainda melhor porque também rende Coins/h e bônus do prato!` : ' Produzir ou comprar de um amigo também rende Coins/h e bônus do prato!'}`;
                partes.push(`<button type="button" class="ck-harm-acao importar${escasso ? ' escasso' : ''}" data-importar-degustacao="${a.id}" ${podePagar ? '' : 'disabled'} title="${tipImp}">🎩 6h · ${fmtF(custoImp)} F$${escasso ? ' <span class="ck-harm-off">-50%</span>' : ''}</button>`);
              }
              acaoHtml += partes.join('');
            }
          }
          const cls = `ck-harm-pill${ativo ? ' ok' : est >= 1 ? ' est' : !marcoOk ? ' lock' : ''}${viaMaitre ? ' maitre' : ''}${ehEstrela ? ' estrela' : ''}`;
          const recTip = receitaTooltipTxt(id);
          return `<span class="${cls}" title="${ehEstrela ? '★ Prato Estrela do andar · ' : 'Da Casa · '}${esc(nomeItem(id))} (M${orig.marco})${recTip ? ` · ${esc(recTip)}` : ''}">${ehEstrela ? '★ ' : ''}${ativo ? '✓ ' : ''}${esc(nomeItem(id))}${acaoHtml}</span>`;
        }).join('');
        return `<li class="${ha.noiteLotada ? 'noite-lotada' : ''}"><span class="ck-harm-sigla">${a.sigla}</span><div class="ck-harm-pills">${itensHtml}</div><span class="ck-harm-fim">${ha.noiteLotada ? '<span class="ck-harm-noite">🔥 Noite Lotada</span>' : ''}<b>+${Math.round(ha.bonus * 100)}%</b></span></li>`;
      }).join('') + `</ul><p class="ck-harm-dica">🎩 <b>Maitre (6h)</b> garante a Harmonização com lucro em F$ (<b>-50%</b> se ninguém produz ainda) · <b>prato real no cardápio é ainda melhor</b> porque também rende Coins/h e bônus do prato.</p></div>`
      + `</div>`;
    const colAtual = `<section class="cardapio-col cardapio-col-atual" aria-label="Itens no cardápio">`
      + `<h4 class="cardapio-col-titulo">No cardápio <small>${lista.length}/${vagas}</small></h4>`
      + '<ol class="cardapio-lista">' + (linhas.map((l, i) => `<li class="${l.vendendo ? '' : 'acabou'}">`
      + `<img src="cassino/${l.icone}.png" alt="" draggable="false"><span class="cardapio-nome"><b>${esc(l.nome)} <span class="cardapio-tier t${l.tier}">+${Math.round(l.bonusFps * 100)}%</span>${l.andaresFav.map(aid => `<span class="cardapio-fav" title="Favorito do ${esc(CK.ANDAR[aid]?.nome || aid)}">★${CK.ANDAR[aid]?.sigla || ''}</span>`).join('')}</b><small>${fmt(l.estoque)} ${l.colheita ? 'no Celeiro' : 'na Despensa'} · ${l.tierNome}</small>${receitaCardapioHtml(l.id)}</span>`
      + `<span class="cardapio-conta">${l.vendendo ? `${dec(l.porHora)}/h × ${dec(l.preco)} = <b>${fmt(l.rendeHora)}/h</b><small>acaba em ${horasTxt(l.acabaEm)}</small>` : '<b class="cardapio-acabou">Acabou</b><small>não vende nem dá bônus</small>'}</span>`
      + `<span class="cardapio-acoes">${meu && !l.vendendo && R.jogadorPodeProduzir(x, l.id) ? `<button type="button" class="ck-harm-acao ir" data-ir-origem="${l.id}" title="Ir produzir ${esc(l.nome)} na Fazenda">Fazer →</button>` : ''}${botao(`data-cardapio-tirar="${l.id}"`, `Tirar ${esc(l.nome)} do cardápio`, '×')}</span></li>`).join('')
      || '<li class="cardapio-vazio">Cardápio vazio: o bar não vende nada.</li>') + '</ol></section>';
    let colPor = '';
    if (meu) {
      const podeProduzir = id => {
        if (Object.hasOwn(R.CULTURAS, id)) return Boolean(x.culturas?.[id]);
        const rec = R.RECEITAS[id];
        if (rec) return Boolean(x.fabricas?.[rec.fabrica]) && !R.erroMarco(x, 'receita', id);
        const bichoEnt = Object.entries(R.BICHOS).find(([, b]) => b.da === id);
        if (bichoEnt) return (x.bichos?.[bichoEnt[0]]?.length || 0) > 0;
        return false;
      };
      const fora = [...Object.keys(R.CULTURAS), ...Object.keys(R.COZINHA)].filter(id => {
        if (lista.includes(id)) return false;
        const est = Object.hasOwn(R.CULTURAS, id) ? (x.estoque?.[id] || 0) : (x.despensa?.[id] || 0);
        return est > 0.01 || podeProduzir(id);
      });
      const cheio = lista.length >= vagas;
      const favSet = new Set(abertos.flatMap(a => harm[a.id]?.favoritos || []));
      const itens = fora.map(id => {
        const col = Object.hasOwn(R.CULTURAS, id), est = col ? (x.estoque[id] || 0) : (x.despensa?.[id] || 0);
        const nome = col ? R.CULTURAS[id].produto : R.COZINHA[id].nome, icone = col ? R.CULTURAS[id].icone : R.ITENS[id].icone;
        const tier = R.tierCardapio(id), fav = favSet.has(id);
        return { id, est, nome, icone, tier, fav };
      }).sort((a, b) => (b.est > 0.01) - (a.est > 0.01) || Number(b.fav) - Number(a.fav) || b.tier.bonus - a.tier.bonus || b.est - a.est);
      colPor = `<section class="cardapio-col cardapio-col-por" aria-label="Pôr no cardápio">`
        + `<h4 class="cardapio-col-titulo">Pôr no cardápio${cheio ? ' <small>(cheio: tire um ou amplie na Loja)</small>' : ` <small>${vagas - lista.length} vaga${vagas - lista.length === 1 ? '' : 's'} livre${vagas - lista.length === 1 ? '' : 's'}</small>`}</h4>`
        + '<ul class="cardapio-opcoes">' + (itens.map(o => `<li><button type="button" class="cardapio-opcao${o.est > 0.01 ? '' : ' sem'}${o.fav ? ' fav' : ''}" data-cardapio-por="${o.id}" ${cheio ? 'disabled' : ''} title="${esc(o.nome)} (${o.tier.nome} +${Math.round(o.tier.bonus * 100)}% F$) · ${esc(receitaTooltipTxt(o.id))}">`
          + `<span class="cardapio-op-topo"><img src="cassino/${o.icone}.png" alt="" draggable="false"><span class="cardapio-op-tit">${o.fav ? '★ ' : ''}${esc(o.nome)} <small class="cardapio-tier t${o.tier.tier}">+${Math.round(o.tier.bonus * 100)}%</small></span><span class="cardapio-op-est">${fmt(o.est)}</span></span>${receitaCardapioHtml(o.id, true)}</button></li>`).join('')
          || '<li class="cardapio-vazio">Todos os itens disponíveis já estão no cardápio.</li>') + '</ul></section>';
    }
    h += `<div class="cardapio-cols${meu ? '' : ' so-atual'}">${colAtual}${colPor}</div>`;
    const barman = Math.round((R.BARMAN - 1) * 100);
    const imp = R.nivelImperio(x);
    h += `<p class="ajuda-bar-agora">Colheita vende ${dec(R.consumoBar(x))}/h; pratos vendem ${dec(R.porHoraCozinha(x))}/h (teto ${dec(R.TETO_COZINHA[R.andaresAbertosQtd(x)])}/h com seus andares). Barman: +${barman}%${x.funcionarios.neves ? ' (tem)' : ''}${imp.bar ? ` · Império (${esc(imp.nome)}): +${Math.round(imp.bar * 100)}%` : ''}. Com o cofre cheio o bar para.</p>`;
    return h;
  }
  async function mudarCardapio(lista) {
    const r = await acao('cardapio', { lista });
    if (r) { tocar('ficha-1', 0, .3); por($('.cassino-ajuda-corpo'), htmlCardapio(vendo())); }
  }
  function abrirAjudaBar(origem) {
    ajudaAberta = true;
    ajudaVoltar = origem || null;
    const modal = $('.cassino-ajuda-modal');
    $('#cassino-ajuda-titulo').textContent = 'Cardápio do bar';
    const diasH = R.diasRestantesHarm(agora());
    modal.querySelector('.cassino-loja-sub').textContent = visitando
      ? `“O bar de ${visitando.nome} tá servindo isso agora.”`
      : `“Capricha nos favoritos do andar — a Harmonização gira em ${diasH} ${diasH === 1 ? 'dia' : 'dias'}!”`;
    const anfBar = modal.querySelector('.loja-anfitriao-bar');
    if (anfBar) anfBar.innerHTML = `<span class="anf-sprite" style="background-image:url(${corpo('barman')})"></span>`;
    por($('.cassino-ajuda-corpo'), htmlCardapio(vendo()));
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

  // ---- Popups de Marcos da Fazenda, Check-in Diário e Nível do Império ----
  let marcoModalAberto = false, checkinModalAberto = false, imperioModalAberto = false, checkinAutoDia = null, timerProgMarco = null, ultSomProgMarco = 0;
  function desenharModalImperio() {
    const corpo = $('.cassino-imperio-corpo');
    if (!corpo || !e) return;
    const res = R.resumoImperio(e);
    const { atual, proximo, marcoAtual, andaresAtual, vipAtual, okFazenda, okCassino } = res;
    const labelAndar = n => n.vip ? 'Sala VIP' : n.andares === 0 ? 'Térreo' : `${n.andares}º andar`;
    const meuAndarTxt = vipAtual ? 'Sala VIP' : andaresAtual === 0 ? 'Térreo' : `${andaresAtual}º andar`;
    const proxHtml = proximo ? `
      <section class="imp-prox-sec" aria-label="Requisitos do próximo nível">
        <div class="imp-prox-cab">
          <span>Próximo nível: <b>${esc(proximo.nome)}</b> (Nv. ${proximo.nivel})</span>
          <small>+${Math.round(proximo.fps * 100)}% F$/s · +${Math.round(proximo.bar * 100)}% Bar${proximo.vagasCardapio ? ` · +${proximo.vagasCardapio} vagas` : ''}</small>
        </div>
        <div class="imp-req-grid">
          <div class="imp-req-card${okFazenda ? ' ok' : ''}">
            <div class="imp-req-topo">
              <img class="px-ic" src="cassino/ui/ic-fazenda.png" alt="" draggable="false">
              <b>Fazenda</b>
              <span class="imp-req-selo">${okFazenda ? '✓ Pronto' : `Marco ${marcoAtual}/${proximo.marco}`}</span>
            </div>
            <p class="imp-req-desc">Alcance o <b>Marco ${proximo.marco}</b> (${esc(R.MARCOS_FAZENDA[proximo.marco - 1]?.nome || '')})</p>
            ${!okFazenda ? `<button type="button" class="imp-ir-btn verde" data-ir-fazenda>Ir pra Fazenda →</button>` : ''}
          </div>
          <div class="imp-req-card${okCassino ? ' ok' : ''}">
            <div class="imp-req-topo">
              <img class="px-ic" src="cassino/ui/ic-cassino.png" alt="" draggable="false">
              <b>Cassino</b>
              <span class="imp-req-selo">${okCassino ? '✓ Pronto' : `${meuAndarTxt} → ${labelAndar(proximo)}`}</span>
            </div>
            <p class="imp-req-desc">${proximo.vip ? 'Desbloqueie a <b>Sala VIP</b>' : proximo.andares === 0 ? 'Abra o <b>Térreo</b> do cassino' : `Desbloqueie o <b>${proximo.andares}º andar</b>`}</p>
            ${!okCassino ? `<button type="button" class="imp-ir-btn ouro" data-ir-cassino>Ir pro Cassino →</button>` : ''}
          </div>
        </div>
      </section>` : `<div class="imp-max-banner">★ Você alcançou o topo do Império Fartus! Todos os bônus de sinergia estão ativos.</div>`;

    const trilhaHtml = R.NIVEIS_IMPERIO.map(n => {
      const feito = atual.nivel > n.nivel;
      const ehAtual = atual.nivel === n.nivel;
      const ehProx = proximo && proximo.nivel === n.nivel;
      const cls = `imp-trilha-item${feito ? ' feito' : ''}${ehAtual ? ' atual' : ''}${ehProx ? ' prox' : ''}`;
      const badge = ehAtual ? '<span class="imp-tag atual">ATUAL</span>' : feito ? '<span class="imp-tag feito">✓</span>' : ehProx ? '<span class="imp-tag prox">PRÓXIMO</span>' : '';
      const bonus = n.nivel === 0
        ? 'Ponto de partida'
        : `+${Math.round(n.fps * 100)}% F$/s · +${Math.round(n.bar * 100)}% Bar${n.vagasCardapio ? ` · +${n.vagasCardapio} vaga${n.vagasCardapio > 1 ? 's' : ''}` : ''}`;
      return `<li class="${cls}">
        <span class="imp-trilha-nv">${n.nivel}</span>
        <div class="imp-trilha-info">
          <div class="imp-trilha-nome"><b>${esc(n.nome)}</b>${badge}</div>
          <small>Marco ${n.marco} + ${labelAndar(n)}</small>
        </div>
        <span class="imp-trilha-bonus">${bonus}</span>
      </li>`;
    }).join('');

    const numEl = $('.cassino-imperio-brasao-num');
    if (numEl) numEl.textContent = String(atual.nivel);
    por(corpo, `
      <p class="cassino-marco-etiqueta">IMPÉRIO · CASSINO + FAZENDA</p>
      <h3 id="cassino-imperio-titulo" class="cassino-marco-titulo">${esc(atual.nome)}</h3>
      <img class="cassino-marco-orn" src="cassino/jornal/ornamento-cabeca.png" alt="" draggable="false">
      <div class="imp-bonus-grid">
        <div class="imp-bonus-box">
          <span class="imp-bonus-val">+${Math.round(atual.fps * 100)}%</span>
          <small>F$/s no Cassino</small>
        </div>
        <div class="imp-bonus-box">
          <span class="imp-bonus-val">+${Math.round(atual.bar * 100)}%</span>
          <small>Vendas do Bar</small>
        </div>
        <div class="imp-bonus-box">
          <span class="imp-bonus-val">+${atual.vagasCardapio}</span>
          <small>Vagas Cardápio</small>
        </div>
      </div>
      ${proxHtml}
      <section class="imp-trilha-sec" aria-label="Todos os níveis do Império">
        <h4>Escada do Império</h4>
        <ol class="imp-trilha">${trilhaHtml}</ol>
      </section>
    `);
  }
  function abrirModalImperio() {
    if (!e) return;
    imperioModalAberto = true;
    const modal = $('.cassino-imperio-modal');
    if (!modal) return;
    desenharModalImperio();
    modal.hidden = false;
    requestAnimationFrame(() => modal.classList.add('aberto'));
    tocar('ficha-1', 0, .25);
  }
  function fecharModalImperio() {
    if (!imperioModalAberto) return;
    imperioModalAberto = false;
    const modal = $('.cassino-imperio-modal');
    if (!modal) return;
    modal.classList.remove('aberto');
    setTimeout(() => { if (!imperioModalAberto) modal.hidden = true; }, 180);
  }
  function snapshotMarco(x) {
    if (!x) return null;
    const atual = R.marcoFazenda(x);
    const prox = R.MARCOS_FAZENDA[atual];
    if (!prox) return null;
    return {
      proxNivel: prox.nivel,
      prox,
      itens: prox.reqs.map(req => {
        const [val, meta] = req.prog ? req.prog(x) : [req.ok(x) ? 1 : 0, 1];
        return { texto: req.texto, val, meta, ok: req.ok(x) };
      }),
    };
  }
  function esconderProgressoMarco() {
    clearTimeout(timerProgMarco);
    const el = $('.cassino-marco-prog');
    if (!el) return;
    el.classList.remove('visivel');
    el.hidden = true;
  }
  function mostrarProgressoMarco(prox, valAntes, valDepois, meta, texto, completou) {
    const el = $('.cassino-marco-prog');
    if (!el) return;
    const pctAntes = Math.max(0, Math.min(100, (valAntes / Math.max(1, meta)) * 100));
    const pctDepois = Math.max(0, Math.min(100, (valDepois / Math.max(1, meta)) * 100));
    const delta = valDepois - valAntes;
    const detalhe = meta > 1
      ? `<b>${valDepois}/${meta}</b>${delta > 0 ? ` <span class="marco-prog-delta">+${delta}</span>` : ''}`
      : `<b>Concluído!</b>`;
    el.innerHTML =
      `<div class="marco-prog-brasao" aria-hidden="true"><b>M${prox.nivel}</b></div>`
      + `<div class="marco-prog-corpo">`
      + `<div class="marco-prog-topo"><span class="marco-prog-meta">Marco ${prox.nivel} · ${prox.nome}</span><span class="marco-prog-num">${detalhe}</span></div>`
      + `<div class="marco-prog-txt">${completou ? '✓ ' : ''}${texto}</div>`
      + `<div class="marco-prog-trilha"><div class="marco-prog-barra${completou ? ' ok' : ''}" style="width:${pctAntes.toFixed(1)}%"></div></div>`
      + `</div>`;
    el.classList.toggle('concluido', completou);
    el.hidden = false;
    el.classList.remove('visivel');
    void el.offsetWidth;
    el.classList.add('visivel');
    requestAnimationFrame(() => {
      const barra = el.querySelector('.marco-prog-barra');
      if (barra) barra.style.width = `${pctDepois.toFixed(1)}%`;
    });
    const agoraMs = performance.now();
    if (agoraMs - ultSomProgMarco > 1100) {
      ultSomProgMarco = agoraMs;
      tocarFaz('marco_prog', 0.42);
    }
    clearTimeout(timerProgMarco);
    timerProgMarco = setTimeout(() => {
      el.classList.remove('visivel');
      timerProgMarco = setTimeout(() => { el.hidden = true; }, 260);
    }, 3400);
  }
  // ---- Som de conquista (estilo Xbox/Steam) + Pop-up unificado no canto superior direito ----
  function tocarSomConquista({ raridade = 'comum', pioneiroPos = null } = {}) {
    const especial = Boolean(pioneiroPos && pioneiroPos <= 3) || raridade === 'lendaria';
    if (especial) {
      // Fanfarra cristalina estendida (Xbox Rare / Pioneiro / Lendária)
      tocar.tom([
        [587, 0], [740, .09], [880, .17],
        [1175, .26], [1480, .28], [1760, .31], [2349, .38],
      ], { onda: 'triangle', dura: .32, volume: .065 });
      tocar.tom([
        [294, 0], [587, .26], [1175, .36],
      ], { onda: 'sine', dura: .42, volume: .045 });
    } else if (raridade === 'rara') {
      // Chime brilhante 2 tempos com acorde extra
      tocar.tom([
        [587, 0], [880, .12], [1175, .14], [1480, .18], [1760, .24],
      ], { onda: 'triangle', dura: .26, volume: .058 });
      tocar.tom([[294, 0], [587, .13]], { onda: 'sine', dura: .32, volume: .04 });
    } else {
      // Chime clássico Xbox/Steam em 2 tempos ("ba-dum!" quente e cristalino)
      tocar.tom([
        [587, 0], [880, .13], [1175, .14], [1480, .16],
      ], { onda: 'triangle', dura: .24, volume: .055 });
      tocar.tom([[294, 0], [587, .13]], { onda: 'sine', dura: .28, volume: .038 });
    }
  }
  const MEDALHA_PIO = { 1: '1º da turma', 2: '2º da turma', 3: '3º da turma' };
  const medalhaHtml = p => p >= 1 && p <= 3 ? `<span class="conq-medalha p${p}" title="${MEDALHA_PIO[p]}">${p}º</span>` : '';
  const icConq = nome => `<img class="px-ic" src="cassino/ui/ic-${nome}.png" alt="" draggable="false">`;
  let filaConqSteam = [], timerConqSteam = 0, conqSteamEl = null;
  let conqSteamRestante = 0, conqSteamInicio = 0, conqSteamPausado = false;
  function pausarBannerConqSteam() {
    if (!conqSteamEl || conqSteamEl.hidden || conqSteamPausado) return;
    conqSteamPausado = true;
    clearTimeout(timerConqSteam); timerConqSteam = 0;
    conqSteamRestante = Math.max(0, conqSteamRestante - (Date.now() - conqSteamInicio));
    conqSteamEl.classList.add('pausado');
  }
  function retomarBannerConqSteam() {
    if (!conqSteamEl || conqSteamEl.hidden || !conqSteamPausado) return;
    conqSteamPausado = false;
    conqSteamEl.classList.remove('pausado');
    conqSteamInicio = Date.now();
    timerConqSteam = setTimeout(esconderBannerConqSteam, Math.max(350, conqSteamRestante));
  }
  function garantirBannerConqSteam() {
    if (conqSteamEl) return conqSteamEl;
    conqSteamEl = document.createElement('button');
    conqSteamEl.type = 'button';
    conqSteamEl.className = 'stm-conq-toast';
    conqSteamEl.hidden = true;
    conqSteamEl.setAttribute('aria-live', 'polite');
    conqSteamEl.title = 'Clique para abrir a Central de Conquistas';
    conqSteamEl.addEventListener('mouseenter', pausarBannerConqSteam);
    conqSteamEl.addEventListener('mouseleave', retomarBannerConqSteam);
    conqSteamEl.addEventListener('focusin', pausarBannerConqSteam);
    conqSteamEl.addEventListener('focusout', retomarBannerConqSteam);
    conqSteamEl.addEventListener('click', () => {
      const origem = conqSteamEl.dataset.origem || 'fazenda';
      esconderBannerConqSteam();
      abaConquistas = origem === 'cassino' ? 'cassino' : origem === 'imperio' ? 'imperio' : 'fazenda';
      trocarCena('conquistas');
    });
    const palcoEl = $('.cassino-palco') || raiz;
    palcoEl.append(conqSteamEl);
    return conqSteamEl;
  }
  function esconderBannerConqSteam() {
    clearTimeout(timerConqSteam); timerConqSteam = 0;
    conqSteamRestante = 0; conqSteamPausado = false;
    if (!conqSteamEl) return;
    conqSteamEl.classList.remove('mostra', 'pausado');
    conqSteamEl.hidden = true;
    if (filaConqSteam.length) setTimeout(proximoBannerConqSteam, 220);
  }
  function proximoBannerConqSteam() {
    const el = garantirBannerConqSteam();
    if (!filaConqSteam.length || !el.hidden) return;
    const item = filaConqSteam.shift();
    if (!item) return proximoBannerConqSteam();
    const rar = item.raridade || 'comum';
    const rarInfo = R.RARIDADES_CONQ[rar] || R.RARIDADES_CONQ.comum;
    const pioPos = item.pioneiroPos && item.pioneiroPos <= 3 ? item.pioneiroPos : null;
    const duracao = pioPos || rar === 'lendaria' ? 5600 : 4600;
    el.dataset.raridade = rar;
    el.dataset.pioneiro = pioPos ? String(pioPos) : '';
    el.dataset.origem = item.origem || 'fazenda';
    el.style.setProperty('--stm-dura', `${duracao}ms`);
    const origRotulo = item.origem === 'cassino' ? 'Cassino' : item.origem === 'imperio' ? 'Império' : 'Fazenda';
    el.innerHTML = `<span class="stm-ct-brilho" aria-hidden="true"></span>`
      + (pioPos ? `<span class="stm-ct-pio-bar"><span>${MEDALHA_PIO[pioPos]}</span><small>PIONEIRO</small></span>` : '')
      + `<span class="stm-ct-main">`
      + `<span class="stm-ct-ic rar-${rar}">${item.iconeHtml || '<img class="ck-px" src="cassino/trofeu.png" width="36" height="36" alt="" draggable="false">'}</span>`
      + `<span class="stm-ct-corpo">`
      + `<span class="stm-ct-topo"><span class="stm-ct-meta"><span class="stm-ct-tag">${origRotulo}</span><span class="stm-ct-dot" aria-hidden="true"></span><span class="stm-rar-label rar-${rar}">${rarInfo.nome}</span></span>${item.bonusTxt ? `<span class="stm-ct-bonus">${esc(item.bonusTxt)}</span>` : ''}</span>`
      + `<strong class="stm-ct-nome">${esc(item.nome)}</strong>`
      + `<span class="stm-ct-desc">${esc(item.desc)}</span>`
      + `</span>`
      + `</span>`
      + `<span class="stm-ct-timer" aria-hidden="true"><i></i></span>`;
    el.hidden = false;
    conqSteamPausado = false;
    conqSteamRestante = duracao;
    conqSteamInicio = Date.now();
    el.classList.remove('mostra', 'pausado'); void el.offsetWidth; el.classList.add('mostra');
    tocarSomConquista({ raridade: rar, pioneiroPos: pioPos });
    clearTimeout(timerConqSteam);
    if (el.matches(':hover')) pausarBannerConqSteam();
    else timerConqSteam = setTimeout(esconderBannerConqSteam, duracao);
  }
  function mostrarConquistaSteam(item) {
    if (!item) return;
    filaConqSteam.push(item);
    proximoBannerConqSteam();
  }
  function mostrarConquistaPronta(c, pioneiroPos = null) {
    if (!c) return;
    const rar = R.raridadeConquistaFaz(c);
    mostrarConquistaSteam({
      origem: c.cat === 'imperio' ? 'imperio' : 'fazenda',
      id: c.id,
      nome: c.nome,
      desc: `${c.desc} · Clique pra resgatar`,
      bonusTxt: `+${fmt(c.coins)}${c.vales ? ` · +${c.vales}V` : ''}`,
      iconeHtml: '<img class="ck-px" src="cassino/trofeu.png" width="36" height="36" alt="" draggable="false">',
      raridade: rar,
      pioneiroPos,
    });
  }
  function itensDesbloqueadosMarco(nivel) {
    const lista = [];
    for (const [id, n] of Object.entries(R.MARCO_REQUERIDO.melhoria || {})) {
      if (n !== nivel || R.LIGADO[id] === false) continue;
      const arte = id === 'fazendeiro' ? arteFolha('cassino-local/fazenda/fazendeiro-andar.png', 1, 0, 32, 96, 128, 3)
        : id === 'tratador' ? arteFolha('cassino-local/fazenda/tratador-andar.png', 1, 0, 32, 96, 128, 3)
        : id === 'coletor' || id === 'despenseiro' ? arteHumanoFaz(id, 3.1)
        : arteImg('cassino/terra.png', 56, 56);
      lista.push({ nome: R.MELHORIAS[id].nome, tipo: 'Melhoria', arte });
    }
    for (const [id, n] of Object.entries(R.MARCO_REQUERIDO.fabrica || {})) {
      if (n !== nivel) continue;
      lista.push({ nome: R.FABRICAS[id].nome, tipo: 'Fábrica', arte: ARTE_FABRICA[id] });
    }
    for (const [id, n] of Object.entries(R.MARCO_REQUERIDO.bicho || {})) {
      if (n !== nivel) continue;
      lista.push({ nome: R.BICHOS[id].nome, tipo: 'Animal', arte: ARTE_BICHO[id] });
    }
    for (const [id, n] of Object.entries(R.MARCO_REQUERIDO.cultura || {})) {
      if (n !== nivel) continue;
      lista.push({ nome: R.CULTURAS[id].nome, tipo: 'Semente', arte: artePlanta(id, 4) });
    }
    for (const [id, n] of Object.entries(R.MARCO_REQUERIDO.receita || {})) {
      if (n !== nivel) continue;
      const fab = R.FABRICAS[R.RECEITAS[id]?.fabrica]?.nome || 'Fábrica';
      lista.push({ nome: R.ITENS[id].nome, tipo: `Receita · ${fab}`, arte: arteImg(`cassino/${R.ITENS[id].icone}.png`, 48, 48) });
    }
    if (nivel === 3) lista.push({ nome: 'Pomar (Laranjeira)', tipo: 'Pomar', arte: arteImg('cassino-local/fazenda/arvore-laranja.png', 56, 56) });
    if (nivel === R.MINISTRO.marco) lista.push({ nome: 'Ministro da Colheita', tipo: 'Contrato 24h', arte: arteHumanoFaz('ministro', 3.1) });
    if (nivel === 5) lista.push({ nome: 'Banquete Gourmet', tipo: 'Atividade VIP', arte: arteImg('cassino/trofeu.png', 52, 52) });
    return lista;
  }
  function abrirModalMarco(nivel) {
    const m = R.MARCOS_FAZENDA[nivel - 1];
    const modal = $('.cassino-marco-modal');
    if (!m || !modal) return;
    estourarTela(window.innerWidth / 2, window.innerHeight * 0.36, 'confete', 22);
    fecharLoja();
    fecharJornal();
    fecharPainelFaz();
    fecharModalCheckin();
    marcoModalAberto = true;
    desenharWidgetVila();
    modal.querySelector('.cassino-marco-num').textContent = String(m.nivel);
    modal.querySelector('.cassino-marco-titulo').textContent = m.nome;
    const itens = itensDesbloqueadosMarco(nivel);
    por(modal.querySelector('.cassino-marco-desbloqueios'), itens.map((it, idx) =>
      `<li class="marco-card" style="--stagger:${idx * 75}ms">`
      + `<div class="marco-card-vitrine">${it.arte}</div>`
      + `<span class="marco-card-tipo">${it.tipo}</span>`
      + `<strong>${it.nome}</strong>`
      + `</li>`
    ).join(''));
    const prox = R.MARCOS_FAZENDA[nivel];
    const proxEl = modal.querySelector('.cassino-marco-prox');
    proxEl.innerHTML = prox
      ? `Próximo objetivo: <b>Marco ${prox.nivel} · ${prox.nome}</b>`
      : `<b>Parabéns!</b> Você liberou tudo na Fazenda Teletela!`;
    // Chuva de confete / estrelas douradas GPU-only
    const cores = ['#f5c542', '#ff8c42', '#52c41a', '#40a9ff', '#ff6b9d', '#ffe58f'];
    const conf = modal.querySelector('.cassino-marco-confete');
    conf.innerHTML = Array.from({ length: 26 }, (_, i) => {
      const left = ((i * 37 + 11) % 94) + 3;
      const delay = ((i * 113) % 900) / 1000;
      const dur = 2.1 + ((i * 71) % 120) / 100;
      const cor = cores[i % cores.length];
      const estrela = i % 3 === 0;
      return `<i class="marco-conf${estrela ? ' estrela' : ''}" style="left:${left}%;--cor:${cor};animation-delay:${delay}s;animation-duration:${dur}s">${estrela ? '★' : ''}</i>`;
    }).join('');
    modal.hidden = false;
    modal.classList.remove('aberto');
    void modal.offsetWidth;
    modal.classList.add('aberto');
    tocarFaz('marco_subiu', 0.72);
    modal.querySelector('[data-fechar-marco]')?.focus();
  }
  function fecharModalMarco() {
    if (!marcoModalAberto) return;
    marcoModalAberto = false;
    const modal = $('.cassino-marco-modal');
    if (modal) {
      modal.classList.remove('aberto');
      modal.hidden = true;
      const conf = modal.querySelector('.cassino-marco-confete');
      if (conf) conf.innerHTML = '';
    }
  }

  // ---- Popup de Check-in Diário (7 dias, personalizado e misterioso estilo Hay Day) ----
  function arteCheckinRevelado(p) {
    if (!p) return '<span class="checkin-misterio-ic" aria-hidden="true">?</span>';
    if (p.dia === 7) return '<img src="cassino/bau.png" alt="" draggable="false">';
    if (p.item) {
      if (R.CULTURAS[p.item]) return artePlanta(p.item, 4);
      const ic = R.ITENS[p.item]?.icone;
      if (ic) return `<img src="cassino/${ic}.png" alt="" draggable="false">`;
    }
    const mat = p.matId || p.mats?.[0];
    if (mat) return `<img src="cassino/mat_${mat}.png" alt="" draggable="false">`;
    if (p.turboMin) return '<img src="cassino/adubo.png" alt="" draggable="false">';
    if (p.vales) return '<img src="cassino/correio.png" alt="" draggable="false">';
    return `<span class="checkin-coin-ic">${ICONE_COIN}</span>`;
  }
  function renderModalCheckin(recemDia = null) {
    const modal = $('.cassino-checkin-modal');
    if (!modal || !e) return;
    const ck = R.statusCheckin(e, agora());
    const feitos = ck.disponivel ? (ck.seq % R.CHECKIN_DIARIO.length) : ck.seq;
    const diaHoje = ck.premio.dia;
    const subEl = modal.querySelector('.cassino-checkin-sub');
    if (subEl) {
      subEl.innerHTML = ck.disponivel
        ? `Cada dia revela uma surpresa feita pra sua fazenda! Hoje é o <b>Dia ${diaHoje} de 7</b>.`
        : `<b>Dia ${ck.seq} de 7</b> resgatado! Volte amanhã pra descobrir a próxima surpresa.`;
    }
    const grid = modal.querySelector('.cassino-checkin-grid');
    if (grid) {
      por(grid, R.CHECKIN_DIARIO.map(d => {
        const feito = d.dia <= feitos;
        const atual = ck.disponivel && d.dia === diaHoje;
        const recem = recemDia === d.dia;
        const ganho = feito ? ck.ganhos?.[d.dia] : null;
        const revelado = atual ? ck.premio : ganho;
        const ehAmanha = !feito && !atual && d.dia === (ck.disponivel ? diaHoje + 1 : ck.seq + 1);
        const selo = feito
          ? '<span class="checkin-card-selo ok">✓ Feito</span>'
          : atual ? '<span class="checkin-card-selo hoje">HOJE</span>'
          : ehAmanha ? '<span class="checkin-card-selo amanha">AMANHÃ</span>' : '';
        if (d.dia === 7) {
          const icCoin = '<img class="ck-pil-ic" src="fichas/roxa-1.png" alt="" draggable="false">';
          const icMat = '<img class="ck-pil-ic" src="cassino/mat_tabua.png" alt="" draggable="false">';
          const icAdubo = '<img class="ck-pil-ic" src="cassino/adubo.png" alt="" draggable="false">';
          const pilulas = revelado
            ? `<span>${icCoin} +${fmt(revelado.coins)} coins</span><span>${icMat} +${revelado.materiais} Materiais</span><span>${icAdubo} +${revelado.turboMin}m Turbo 2×</span>`
            : `<span>${icCoin} Coins</span><span>${icMat} Materiais raros</span><span>${icAdubo} Turbo 2×</span>`;
          return `<li class="checkin-card dia7${feito ? ' ok' : ''}${atual ? ' hoje' : ' misterio'}${recem ? ' recem-ok' : ''}">`
            + `<div class="checkin-card-vitrine"><span class="checkin-raios" aria-hidden="true"></span><img src="cassino/bau.png" alt="" draggable="false"></div>`
            + `<div class="checkin-card-corpo">`
            + `<div class="checkin-card-topo"><span>Dia 7 · ${d.titulo}</span>${selo}</div>`
            + `<div class="checkin-card-pilulas">${pilulas}</div>`
            + (!revelado ? `<small class="checkin-card-dica">${d.dica}</small>` : '')
            + `</div>${feito ? '<span class="checkin-carimbo-ok">✓ PEGO</span>' : ''}</li>`;
        }
        if (revelado) {
          return `<li class="checkin-card${feito ? ' ok' : ''}${atual ? ' hoje' : ''}${recem ? ' recem-ok' : ''}">`
            + `<div class="checkin-card-topo"><span>Dia ${d.dia}</span>${selo}</div>`
            + `<div class="checkin-card-vitrine">${atual ? '<span class="checkin-raios" aria-hidden="true"></span>' : ''}${arteCheckinRevelado(revelado)}</div>`
            + `<span class="checkin-card-titulo">${d.titulo}</span>`
            + `<span class="checkin-card-desc">${revelado.desc}</span>`
            + (feito ? '<span class="checkin-carimbo-ok">✓ PEGO</span>' : '')
            + `</li>`;
        }
        return `<li class="checkin-card misterio${feito ? ' ok' : ''}">`
          + `<div class="checkin-card-topo"><span>Dia ${d.dia}</span>${selo}</div>`
          + `<div class="checkin-card-vitrine misterio"><img class="checkin-misterio-sprite" src="cassino/jornal/misterio-dia.png" alt="?" draggable="false"></div>`
          + `<span class="checkin-card-titulo">${d.titulo}</span>`
          + `<small class="checkin-card-dica">${feito ? 'Resgatado' : ehAmanha ? 'Descubra amanhã!' : 'Surpresa da fazenda'}</small>`
          + `</li>`;
      }).join(''));
    }
    const btn = modal.querySelector('.cassino-checkin-resgatar');
    if (btn) {
      if (ck.disponivel) {
        btn.innerHTML = `<img class="ck-btn-ic" src="cassino/jornal/misterio-dia.png" alt="" draggable="false"><span>Resgatar ${esc(ck.premio.titulo)}</span>`;
        btn.dataset.resgatarCheckinModal = '1';
        delete btn.dataset.fecharCheckin;
      } else {
        btn.textContent = 'Continuar na Fazenda';
        delete btn.dataset.resgatarCheckinModal;
        btn.dataset.fecharCheckin = '1';
      }
    }
  }
  function dispararConfeteCheckin() {
    const conf = $('.cassino-checkin-confete');
    if (!conf) return;
    const cores = ['#f5c542', '#ff8c42', '#52c41a', '#40a9ff', '#ff6b9d', '#ffe58f'];
    conf.innerHTML = Array.from({ length: 24 }, (_, i) => {
      const left = ((i * 41 + 9) % 94) + 3;
      const delay = ((i * 97) % 650) / 1000;
      const dur = 1.9 + ((i * 67) % 100) / 100;
      const cor = cores[i % cores.length];
      const estrela = i % 3 === 0;
      return `<i class="marco-conf${estrela ? ' estrela' : ''}" style="left:${left}%;--cor:${cor};animation-delay:${delay}s;animation-duration:${dur}s">${estrela ? '★' : ''}</i>`;
    }).join('');
  }
  function abrirModalCheckin() {
    const modal = $('.cassino-checkin-modal');
    if (!modal || !e || visitando) return;
    checkinModalAberto = true;
    const conf = modal.querySelector('.cassino-checkin-confete');
    if (conf) conf.innerHTML = '';
    renderModalCheckin();
    modal.hidden = false;
    modal.classList.remove('aberto');
    void modal.offsetWidth;
    modal.classList.add('aberto');
    modal.querySelector('.cassino-checkin-resgatar')?.focus();
  }
  function fecharModalCheckin() {
    if (!checkinModalAberto) return;
    checkinModalAberto = false;
    const modal = $('.cassino-checkin-modal');
    if (modal) {
      modal.classList.remove('aberto');
      modal.hidden = true;
      const conf = modal.querySelector('.cassino-checkin-confete');
      if (conf) conf.innerHTML = '';
    }
  }
  function tentarAbrirCheckinAuto(x) {
    if (!x || visitando || tutorial.naFrente() || !x.tutorial?.premio || aba !== 'roca' || !ativo() || marcoModalAberto || checkinModalAberto) return;
    const ck = R.statusCheckin(x, agora());
    if (!ck.disponivel) return;
    const chaveSessao = `teletela_checkin_visto_${ck.hoje}`;
    if (checkinAutoDia === ck.hoje) return;
    try { if (sessionStorage.getItem(chaveSessao) === '1') { checkinAutoDia = ck.hoje; return; } } catch {}
    checkinAutoDia = ck.hoje;
    try { sessionStorage.setItem(chaveSessao, '1'); } catch {}
    setTimeout(() => { if (aba === 'roca' && !visitando && !marcoModalAberto && !checkinModalAberto && e && R.statusCheckin(e, agora()).disponivel) abrirModalCheckin(); }, 280);
  }

  function cartaoLoja({ arte, temaVitrine = 'vitrine-cassino', selo = '', metaMarco = 0, nome, texto, extra = '', preco, tipo, id, feito, semLugar = false, bloqueado = false, dica = '', atalhoHtml = '', rotulo, venda, btnHtml = null, amostra = false }) {
    const pode = !bloqueado && preco != null && saldo != null && saldo >= preco;
    let botao = btnHtml;
    if (!botao) {
      if (feito) {
        botao = `<button type="button" class="cassino-preco feito" disabled>${feito}</button>`;
      } else if (semLugar) {
        botao = `<button type="button" class="cassino-preco sem-lugar" data-tipo="${tipo}" data-id="${id}" disabled aria-label="${rotulo || 'Comprar'} por ${fmt(preco)} coins — amplie o salão">${ICONE_COIN}<span>${fmt(preco)}</span></button>`;
      } else {
        botao = `<button type="button" class="cassino-preco${pode ? ' pode' : ''}${bloqueado ? ' bloqueado' : ''}" data-tipo="${tipo}" data-id="${id}" aria-label="${rotulo || 'Comprar'} por ${fmt(preco)} coins" ${pode ? '' : 'aria-disabled="true"'}>${ICONE_COIN}<span>${fmt(preco)}</span></button>`;
      }
    }
    const vender = venda == null ? '' : `<button type="button" class="cassino-vender" data-vender-maq="${id}" data-valor="${venda}">Vender por ${fmt(venda)}</button>`;
    if (lojaEmLinhas) {
      return linhaLoja({ arte, nome, texto, selo, classe: (feito ? ' concluido' : '') + (bloqueado ? ' bloqueado' : ''),
        extra: extra + (dica ? `<p class="loja-dica-estado">${dica}</p>` : ''), botoes: botao + vender });
    }
    const dicaHtml = semLugar
      ? `<span class="loja-dica-estado">Amplie o salão</span>`
      : (dica || atalhoHtml)
        ? `<div class="loja-dica-linha">${dica ? `<span class="loja-dica-estado">${dica}</span>` : ''}${atalhoHtml}</div>`
        : '';
    const seloHtml = selo ? `<span class="loja-selo${bloqueado ? ' bloqueado' : ''}">${selo}</span>` : '';
    const metaHtml = metaMarco ? `<span class="loja-meta-marco" title="Necessário para avançar ao Marco ${metaMarco}">★ Marco ${metaMarco}</span>` : '';
    return `<li class="loja-cartao${feito ? ' concluido' : ''}${semLugar ? ' sem-lugar' : ''}${bloqueado ? ' bloqueado' : ''}${metaMarco ? ' meta-marco' : ''}">`
      + `<div class="loja-vitrine ${temaVitrine}${amostra ? ' amostra' : ''}">${arte}${metaHtml}${seloHtml}</div>`
      + `<div class="loja-info"><strong>${nome}</strong><p class="loja-efeito">${texto}</p>${extra}</div>`
      + `<div class="loja-rodape">${dicaHtml}<div class="loja-acoes">${botao}${vender}</div></div>`
      + `</li>`;
  }
  // Explicação completa do Ministro. Fica numa faixa própria embaixo da equipe: dentro do cartão, ela esticava os vizinhos.
  function htmlMinistroDetalhes(x, dirAtual, ativo) {
    const m = x.ministro || {}, log = m.log || {}, nvAtual = R.nivelMinistro(x).nivel;
    const pct = v => `${Math.round(v * 100)}%`;
    const extras = { 1: 'Cuida do básico.', 2: 'Olha se tem ingrediente antes de escolher.', 3: 'Olha a produção inteira, do canteiro ao prato, e mostra o que está faltando.' };
    const niveis = Object.entries(R.MINISTRO_NIVEIS).map(([marco, n]) => `<li class="${n.nivel === nvAtual ? 'atual' : ''}"><b>Nível ${n.nivel} · Marco ${marco}${n.nivel === nvAtual ? ' (o seu)' : ''}</b>`
      + `<span>Revê tudo a cada ${n.ciclo / 60000} min e escolhe ${n.maxReceitas === 1 ? '1 receita' : `até ${n.maxReceitas} receitas`} por fábrica. ${extras[n.nivel]} Custa ${fmt(n.custoCoins)} coins.</span></li>`).join('');
    const prioridades = Object.entries(R.MINISTRO_DIRETRIZES).sort(([a], [b]) => R.MINISTRO_DIR_MARCO[a] - R.MINISTRO_DIR_MARCO[b]).map(([k, d]) => {
      const falta = R.marcoFazenda(x) < R.MINISTRO_DIR_MARCO[k];
      return `<li class="${k === dirAtual ? 'atual' : ''}"><b>${esc(d.curto)}${falta ? ` · libera no Marco ${R.MINISTRO_DIR_MARCO[k]}` : k === dirAtual ? ' (a sua)' : ''}</b><span>${esc(d.faz)}</span></li>`;
    }).join('');
    const nv = R.nivelMinistro(x), g = m.diag?.gargalo;
    const agoraHtml = !ativo ? '' : `<h4>Neste contrato</h4><ul>`
      + `<li><span>Trocou a planta de <b>${fmt(log.canteiros || 0)}</b> canteiros e a receita de <b>${fmt(log.fabricas || 0)}</b> fábricas.</span></li>`
      + `<li><span>Vendeu <b>${fmt(log.vendas || 0)}</b> itens que sobravam (+${fmt(log.coins || 0)} coins).</span></li>`
      + (m.diag?.foco?.length ? `<li><span>Mais precisa agora: <b>${m.diag.foco.map(k => esc(R.nomeDe(k))).join(', ')}</b>.</span></li>` : '')
      + (g ? `<li><span>Falta <b>${esc(R.nomeDe(g.item))}</b> pra ${esc(R.FABRICAS[g.fab]?.nome || g.fab)} (tem ${g.tem}, precisa de ${g.precisa}).</span></li>` : '')
      + `</ul>`;
    return `<li class="ministro-detalhes" id="ministro-detalhes"><header><strong>Como o Ministro funciona</strong><button type="button" class="loja-atalho-mini" data-ministro-detalhes>Fechar</button></header><div class="ministro-colunas">`
      + `<section><h4>O que ele faz</h4><ul>`
      + `<li><b>Roça</b><span>Escolhe o que entra em cada canteiro depois da colheita e guarda milho pra ração dos bichos. Quem colhe é você ou o Fazendeiro.</span></li>`
      + `<li><b>Fábricas</b><span>Escolhe as receitas onde você tem Mestre. As que você marcou cobrem quando a dele não dá, e voltam no fim do contrato.</span></li>`
      + `<li><b>Despensa e celeiro</b><span>No seu nível, vende o que sobra quando a despensa passa de ${pct(nv.escoaDespensa)} ou o celeiro de ${pct(nv.escoaCeleiro)}. Os coins vão pro cofre.</span></li>`
      + `<li><b>No que ele não mexe</b><span>Barraquinha e Balcão continuam com você.</span></li></ul></section>`
      + `<section><h4>Prioridades</h4><ul>${prioridades}</ul>${agoraHtml}</section>`
      + `<section><h4>Níveis</h4><ul>${niveis}</ul></section></div></li>`;
  }
  function metasProximoMarco(x) {
    const atual = R.marcoFazenda(x);
    const prox = R.MARCOS_FAZENDA[atual];
    const chaves = new Set();
    if (!prox) return { nivel: 0, chaves };
    if (prox.nivel === 2) {
      if (!x.fabricas?.moinho) chaves.add('fabrica:moinho');
      if ((x.bichos?.galinha?.length || 0) < 2) chaves.add('bicho:galinha');
    } else if (prox.nivel === 3) {
      if (!x.fabricas?.padaria) chaves.add('fabrica:padaria');
      if ((x.canteiros?.length || 0) < 10) { chaves.add('melhoria:canteiros'); chaves.add('melhoria:horta'); }
    } else if (prox.nivel === 4) {
      if (!x.fabricas?.cafeteria) chaves.add('fabrica:cafeteria');
      if ((x.arvores?.length || 0) < 2) chaves.add('pomar');
      if ((x.niveis?.terreno || 0) < 1) chaves.add('melhoria:terreno');
    } else if (prox.nivel === 5) {
      if (!x.fabricas?.laticinio) chaves.add('fabrica:laticinio');
      if (!x.fabricas?.confeitaria) chaves.add('fabrica:confeitaria');
      if ((x.bichos?.vaca?.length || 0) < 4) chaves.add('bicho:vaca');
      if ((x.canteiros?.length || 0) < 16) { chaves.add('melhoria:canteiros'); chaves.add('melhoria:horta'); }
      if ((x.niveis?.terreno || 0) < 2) chaves.add('melhoria:terreno');
    }
    return { nivel: prox.nivel, chaves };
  }
  function contarCompraveisFazenda(x) {
    const out = { construcoes: 0, sementes: 0, bichos: 0, melhorias: 0, decoracao_faz: 0 };
    if (saldo == null) return out;
    for (const [id, f] of Object.entries(R.FABRICAS)) {
      if (!x.fabricas[id] && !R.erroMarco(x, 'fabrica', id) && saldo >= f.custo) out.construcoes++;
    }
    if (x.fabricas?.moinho) {
      const pM = R.custoMelhoria(x, 'moinho'), matM = pM != null ? R.materiaisMelhoria(x, 'moinho') : null;
      if (pM != null && !R.erroMarco(x, 'melhoria', 'moinho') && saldo >= pM && (!matM || R.temMateriais(x, matM))) out.construcoes++;
    }
    for (const [id, c] of Object.entries(R.CULTURAS)) {
      if (c.desbloqueio && !x.culturas[id] && !R.erroMarco(x, 'cultura', id) && saldo >= c.desbloqueio) out.sementes++;
    }
    if ((x.arvores || []).length < R.POMAR_MAX) {
      for (const a of Object.values(R.ARVORES)) {
        if (x.culturas[a.cultura] && saldo >= a.custo) { out.sementes++; break; }
      }
    }
    for (const id of ['galinha', 'abelha', 'vaca', 'porco']) {
      const b = R.BICHOS[id], n = (x.bichos?.[id] || []).length;
      if (n < b.max && !R.erroMarco(x, 'bicho', id) && (id === 'galinha' || x.fabricas.moinho) && saldo >= R.custoBicho(x, id)) out.bichos++;
    }
    for (const id of ['fazendeiro', 'tratador', 'despenseiro', 'coletor', 'canteiros', 'horta', 'adubo', 'celeiro', 'despensa', 'terreno', 'barraca']) {
      if (R.LIGADO[id] === false) continue;
      const p = R.custoMelhoria(x, id), mat = p != null ? R.materiaisMelhoria(x, id) : null;
      if (p != null && !R.erroMarco(x, 'melhoria', id) && saldo >= p && (!mat || R.temMateriais(x, mat))) out.melhorias++;
    }
    {
      const m = x.ministro || {}, tNow = agora(), ativo = R.ministroAtivo(x, tNow);
      const faltaMs = ativo ? Math.max(0, m.ate - tNow) : 0;
      const podeRen = !ativo || faltaMs <= R.MINISTRO.renovarAntes;
      const custoV = m.contratado ? R.MINISTRO.renovarVales : R.MINISTRO.custoVales;
      const custoC = R.nivelMinistro(x).custoCoins;
      if (R.marcoFazenda(x) >= R.MINISTRO.marco && podeRen && saldo >= custoC && (x.vales || 0) >= custoV) out.melhorias++;
    }
    return out;
  }
  function htmlFaixaMarco(x) {
    const atual = R.marcoFazenda(x);
    const cur = R.MARCOS_FAZENDA[atual - 1];
    const prox = R.MARCOS_FAZENDA[atual];
    if (!prox) {
      return `<div class="loja-marco completo"><span class="loja-marco-tag">Marco ${cur.nivel}/${R.MARCOS_FAZENDA.length} · ${cur.nome}</span><span>Todos os itens da fazenda estão desbloqueados!</span></div>`;
    }
    const feitos = prox.reqs.filter(r => r.ok(x)).length;
    const faltam = prox.reqs.filter(r => !r.ok(x));
    const itens = faltam.map(r => {
      const txt = r.rotulo ? r.rotulo(x) : r.texto;
      return `<span class="loja-marco-req">○ ${txt}</span>`;
    }).join('');
    return `<div class="loja-marco compacto">`
      + `<div class="loja-marco-topo"><span class="loja-marco-tag">Marco ${cur.nivel}/${R.MARCOS_FAZENDA.length} · ${cur.nome}</span>`
      + `<span class="loja-marco-prox">Faltam pro <b>Marco ${prox.nivel}</b> (${feitos}/${prox.reqs.length}):</span>`
      + `<div class="loja-marco-reqs">${itens}</div></div>`
      + `</div>`;
  }
  function htmlMateriaisReq(x, mat) {
    if (!mat) return '';
    return '<div class="loja-mats">' + Object.entries(mat).map(([k, q]) => {
      const tem = x.materiais?.[k] || 0;
      return `<span class="mat-pill${tem >= q ? ' ok' : ' falta'}" title="${R.MATERIAIS[k].nome}: tem ${tem} de ${q}"><span class="mini" style="${iconeItem(k, 1)}"></span>${tem}/${q}</span>`;
    }).join('') + '</div>';
  }
  // Falta material: leva pro pedido já preenchido (o que mais falta) ou, antes do Marco dos pedidos, pras trocas.
  function atalhoMaterial(x, mat) {
    if (visitando || !mat || R.temMateriais(x, mat)) return '';
    if (R.marcoFazenda(x) < R.PEDIDO_VIZ.marco) return '<button type="button" class="loja-atalho-mini" data-loja-jornal="trocas">Trocar no Jornal →</button>';
    const [k, falta] = Object.entries(mat).map(([m, q]) => [m, q - (x.materiais?.[m] || 0)]).sort((a, b) => b[1] - a[1])[0];
    const qtd = Math.min(falta, R.limitePedidoItem(k));
    return `<button type="button" class="loja-atalho-mini" data-pedir-material="${k}" data-qtd="${qtd}" title="Pedir ${qtd}× ${R.MATERIAIS[k].nome} no Jornal">Pedir pros amigos →</button>`;
  }
  function melhoria(id, arte, texto, rotulo, temaVitrine = 'vitrine-cassino', extra = '', metaMarco = 0) {
    const m = R.MELHORIAS[id], n = e.niveis[id] || 0, preco = R.custoMelhoria(e, id);
    const varios = m.valores.length > 2 && id !== 'bar'; // o bar tem nível 2, mas ele aparece como outro cartão
    const t = preco == null ? texto(m.valores[n]) : rotulo ? texto(m.valores[n + 1]) : `${texto(m.valores[n])} → <b>${/[\d.,]+/.exec(texto(m.valores[n + 1]))?.[0] ?? m.valores[n + 1]}</b>`;
    const mat = preco != null ? R.materiaisMelhoria(e, id) : null;
    const faltaMat = mat && !R.temMateriais(e, mat);
    const errMarco = preco != null ? R.erroMarco(e, 'melhoria', id) : null;
    const reqMarco = R.marcoNecessario('melhoria', id);
    const selo = errMarco
      ? `Marco ${reqMarco} · ${R.MARCOS_FAZENDA[reqMarco - 1].nome}`
      : id === 'fazendeiro'
        ? (n === 0 ? 'Não contratado' : `Nível ${n}/${m.valores.length - 1}`)
        : (varios ? `Nível ${n + 1}/${m.valores.length}` : (preco == null ? 'Aberto' : ''));
    const atalhoHtml = errMarco ? '' : atalhoMaterial(e, mat);
    return cartaoLoja({
      arte, temaVitrine, selo, metaMarco: !errMarco && preco != null ? metaMarco : 0, bloqueado: Boolean(errMarco),
      nome: m.nome, texto: t, extra: htmlMateriaisReq(e, mat) + extra,
      dica: errMarco || (faltaMat ? 'Faltam materiais' : ''),
      atalhoHtml,
      preco, tipo: 'melhoria', id,
      feito: preco == null ? (varios ? 'Máximo' : 'Feito') : null, rotulo,
    });
  }
  // ---------- Árvore das estrelas (R.LEGADO) ----------
  // Mapa de arrastar e dar zoom. Tocar num poder mostra o que ele faz embaixo; é lá que se aprende,
  // então ninguém gasta estrela sem querer.
  let noArvore = null;
  const mapaArv = { x: 0, y: 0, z: 0, min: 0 }; // z 0 = ainda não enquadrou
  function estadoNo(id) {
    if (R.legado(e, id)) return 'tem';
    if (R.travaLegado(e, id)) return 'trava';
    return e.estrelas >= R.LEGADO[id].custo ? 'pode' : 'aberto';
  }
  function htmlArvore() {
    const M = R.MAPA_ARVORE, ids = Object.keys(R.LEGADO);
    if (!noArvore) noArvore = ids.find(id => estadoNo(id) === 'pode') || ids[0];
    const tem = id => R.legado(e, id) > 0;
    const trancada = id => Boolean(R.rivalCopa(id) && tem(R.rivalCopa(id)));
    const CADEADO = '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><rect x="4" y="11" width="16" height="10"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
    const linha = (a, b, ramo, um, dois) => `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="${um && dois ? 'cheia' : um || dois ? 'aberta' : 'fechada'} arv-${ramo}"/>`;
    const linhas = ids.flatMap(id => {
      const l = R.LEGADO[id];
      return [...(l.raiz ? [linha(M.raiz, l, l.ramo, true, tem(id))] : []), ...l.liga.map(k => linha(R.LEGADO[k], l, l.ramo, tem(k), tem(id)))];
    }).sort((a, b) => a.includes('"cheia') - b.includes('"cheia')).join('');
    const nos = ids.map(id => {
      const l = R.LEGADO[id], est = estadoNo(id);
      return `<button type="button" class="arv-no arv-${l.ramo} c-${l.camada} ${est}" style="left:${l.x}px;top:${l.y}px" data-no-arvore="${id}" aria-pressed="${id === noArvore}" title="${l.nome}: ${l.efeito}" aria-label="${l.nome}, ${tem(id) ? 'aprendido' : trancada(id) ? 'trancado' : `custa ${l.custo} estrela${l.custo > 1 ? 's' : ''}`}">`
        + `<img src="cassino/arvore/${id}.png" alt="" width="24" height="24" draggable="false">${tem(id) ? '' : `<span class="arv-preco">${trancada(id) ? CADEADO : l.custo}</span>`}</button>`;
    }).join('');
    const ramos = [['cassino', 270, 190], ['imperio', 800, 60], ['fazenda', 1330, 190]].map(([id, x, y]) => `<span class="arv-ramo arv-${id}" style="left:${x}px;top:${y}px">${R.RAMOS[id]} <b>★ ${R.estrelasNaArvore(e, id)}</b></span>`).join('');
    const l = R.LEGADO[noArvore], meu = tem(noArvore), trava = R.travaLegado(e, noArvore), gasto = R.estrelasNaArvore(e);
    const pode = !meu && !trava && e.estrelas >= l.custo;
    const botao = meu ? '<button type="button" class="cassino-preco feito" disabled>Aprendido</button>'
      : `<button type="button" class="cassino-preco estrela${pode ? ' pode' : ''}" data-legado="${noArvore}" ${pode ? '' : 'aria-disabled="true"'}>Aprender ★ ${l.custo}</button>`;
    return `<li class="arvore"><div class="arv-janela" tabindex="-1"><div class="arv-mapa" style="width:${M.w}px;height:${M.h}px"><svg class="arv-linhas" viewBox="0 0 ${M.w} ${M.h}" aria-hidden="true">${linhas}</svg>${ramos}<span class="arv-raiz" style="left:${M.raiz.x}px;top:${M.raiz.y}px" title="Estrelas no bolso">★ ${e.estrelas}</span>${nos}</div>`
      + `<div class="arv-zoom"><button type="button" data-arv-zoom="1.25" aria-label="Aproximar">+</button><button type="button" data-arv-zoom="0.8" aria-label="Afastar">−</button><button type="button" data-arv-zoom="0" aria-label="Ver a árvore toda" title="Ver tudo">⤢</button></div>`
      + `<span class="arv-progresso">★ ${gasto} de ${R.ARVORE_TOTAL} na árvore</span></div>`
      + `<div class="arv-detalhe" aria-live="polite"><span class="arv-quadro arv-${l.ramo}"><img src="cassino/arvore/${noArvore}.png" alt="" width="24" height="24" draggable="false"></span>`
      + `<div class="arv-texto"><strong>${l.nome}</strong> <small>${R.RAMOS[l.ramo]}${l.copa ? ' · copa (uma por galho)' : ''}</small><p>${l.efeito}.</p>${trava ? `<p class="arv-trava">${trava}</p>` : ''}${l.copa && !meu && !trancada(noArvore) ? `<p class="arv-escolha">Escolha: aprender este tranca ${R.LEGADO[R.rivalCopa(noArvore)].nome} (só replantando pra trocar).</p>` : ''}</div>${botao}</div></li>`;
  }
  // O mapa é redesenhado a cada compra: o lugar onde a pessoa parou fica guardado em mapaArv.
  function posicionarArvore() {
    const jan = $('.arv-janela'), mapa = $('.arv-mapa');
    if (!jan || !jan.clientWidth) return;
    const W = jan.clientWidth, H = jan.clientHeight, M = R.MAPA_ARVORE;
    mapaArv.min = Math.min(W / M.w, H / M.h, 1);
    if (!mapaArv.z) {
      // em tela pequena já abre perto do tronco, senão os poderes ficam minúsculos
      mapaArv.z = Math.max(mapaArv.min, 0.62);
      mapaArv.x = W / 2 - M.raiz.x * mapaArv.z; mapaArv.y = H - (M.raiz.y + 60) * mapaArv.z;
    }
    mapaArv.z = Math.min(1.6, Math.max(mapaArv.min, mapaArv.z));
    const prende = (v, tam, cabe) => tam <= cabe ? (cabe - tam) / 2 : Math.min(0, Math.max(cabe - tam, v));
    mapaArv.x = prende(mapaArv.x, M.w * mapaArv.z, W); mapaArv.y = prende(mapaArv.y, M.h * mapaArv.z, H);
    mapa.style.transform = `translate(${mapaArv.x}px, ${mapaArv.y}px) scale(${mapaArv.z})`;
  }
  function zoomArvore(fator, cx = null, cy = null) {
    const jan = $('.arv-janela');
    if (!jan) return;
    const x = cx ?? jan.clientWidth / 2, y = cy ?? jan.clientHeight / 2;
    const z = fator ? Math.min(1.6, Math.max(mapaArv.min, mapaArv.z * fator)) : mapaArv.min;
    mapaArv.x = x - (x - mapaArv.x) * z / mapaArv.z; mapaArv.y = y - (y - mapaArv.y) * z / mapaArv.z; mapaArv.z = z;
    posicionarArvore();
  }
  let puxando = null, puxou = false;
  raiz.addEventListener('pointerdown', ev => {
    puxou = false;
    if (ev.button === 0 && ev.target.closest('.arv-janela') && !ev.target.closest('.arv-zoom')) puxando = { x: ev.clientX, y: ev.clientY, mx: mapaArv.x, my: mapaArv.y };
  });
  window.addEventListener('pointermove', ev => {
    if (!puxando) return;
    const dx = ev.clientX - puxando.x, dy = ev.clientY - puxando.y;
    if (!puxou && Math.hypot(dx, dy) < 6) return; // tremida do dedo ainda é toque
    puxou = true;
    mapaArv.x = puxando.mx + dx; mapaArv.y = puxando.my + dy;
    posicionarArvore();
  });
  for (const fim of ['pointerup', 'pointercancel']) window.addEventListener(fim, () => { puxando = null; });
  criarPinca(raiz, {
    dentro: '.arv-janela',
    comecar() { puxando = null; puxou = true; }, // e o poder debaixo do dedo não abre
    mudar({ fator, x, y, dx, dy }) {
      const c = $('.arv-janela')?.getBoundingClientRect();
      if (!c) return;
      mapaArv.x += dx; mapaArv.y += dy;
      zoomArvore(fator, x - c.left, y - c.top);
    },
  });
  // quem arrastou começando em cima de um poder não quis tocar nele
  raiz.addEventListener('click', ev => { if (puxou && ev.target.closest('.arv-janela')) { ev.stopPropagation(); ev.preventDefault(); } puxou = false; }, true);
  raiz.addEventListener('wheel', ev => {
    const jan = ev.target.closest('.arv-janela');
    if (!jan) return;
    ev.preventDefault();
    const c = jan.getBoundingClientRect();
    zoomArvore(ev.deltaY < 0 ? 1.12 : 1 / 1.12, ev.clientX - c.left, ev.clientY - c.top);
  }, { passive: false });
  // andando com Tab, o mapa acompanha o poder em foco
  raiz.addEventListener('focusin', ev => {
    const no = ev.target.closest('.arv-no');
    if (!no || !no.matches(':focus-visible')) return;
    const jan = $('.arv-janela'), l = R.LEGADO[no.dataset.noArvore];
    jan.scrollLeft = jan.scrollTop = 0;
    mapaArv.x = jan.clientWidth / 2 - l.x * mapaArv.z; mapaArv.y = jan.clientHeight / 2 - l.y * mapaArv.z;
    posicionarArvore();
  });
  window.addEventListener('resize', posicionarArvore);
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
    const dica = `Fama: ${f.maos ? 'jogue poker valendo coins' : `aposte ${f.jogo}`} pra subir de nível.${id === 'roleta' ? ' Aposta que se cobre (vermelho e preto juntos) conta pouco.' : ''} Cada nível dá +${Math.round(R.FAMA_BONUS * 100)}% nesta máquina. Zera na temporada.`;
    const falta = n >= f.metas.length ? 'máximo'
      : f.maos ? `${fmt(feito)}/${fmt(f.metas[n])} mãos` : `${fmtCurto(feito)}/${fmtCurto(f.metas[n])} ${f.jogo}`;
    return `<div class="loja-fama" title="${dica}" aria-label="${dica}"><span class="cassino-fama">${'★'.repeat(n)}<i>${'★'.repeat(f.metas.length - n)}</i></span><span class="loja-fama-meta">${n ? `+${Math.round(n * R.FAMA_BONUS * 100)}% · ` : ''}${falta}</span></div>`;
  }

  // Com o clicker a equipe mexe nas fichas do cassino (multMaquina em cassino-clicker.js).
  const EFEITO_EQUIPE_CK = {
    neves: `O bar vende tudo ${Math.round((R.BARMAN - 1) * 100)}% mais caro (coins)`,
    ll: 'Truco, dominó, 21, dados e poker faturam +50% F$',
    gg: 'Sinuca, caça-níqueis e roleta faturam +50% F$',
    cast: '+10% em tudo: F$ das máquinas e coins do bar',
  };
  function desenharLoja() {
    if (!e) return;
    const modo = modoLoja(), fazenda = modo === 'roca';
    if (!abasLoja(modo).some(a => a.id === abaLoja[modo])) abaLoja[modo] = abasLoja(modo)[0].id;
    const abaAtiva = abaLoja[modo];
    lojaEmLinhas = !fazenda && Boolean(e.clicker);
    const modal = $('.cassino-loja-modal');
    modal.dataset.lojaModo = modo;
    $('.cassino-loja-titulo').textContent = fazenda ? 'Loja da fazenda' : 'Loja do cassino';
    const FALAS_CASSINO = {
      maquinas: '“Cada marco dobra a mesa! Escolha o lote e bora encher o salão.”',
      melhoriasF: '“Melhorias únicas pra multiplicar suas fichas do cassino.”',
      predioF: '“Cada andar novo libera 3 jogos e harmonização própria.”',
      cambio: '“Troque F$ por coins ou patrocine sua Fazenda pra turbinar tudo!”',
      conquistasF: '“Conquista melhora o F$/s até o fim da temporada, e a mais difícil vale mais.”',
      salao: '“O bar vende seu cardápio e abastece o cofre de coins!”',
      equipe: '“Uma boa equipe faz o salão e o bar renderem muito mais.”',
      decoracao: '“Deixe cada andar do seu jeito com pisos e paredes novas.”',
      estrelas: '“Bônus permanentes de legado que atravessam todas as temporadas.”',
    };
    const curMarco = R.MARCOS_FAZENDA[R.marcoFazenda(e) - 1];
    $('.cassino-loja-sub').textContent = fazenda
      ? `“Marco ${curMarco.nivel} (${curMarco.nome}) — bora fazer essa roça prosperar!”`
      : (FALAS_CASSINO[abaAtiva] || '“Escolha o próximo investimento do seu império!”');
    const anf = modal.querySelector('.loja-anfitriao');
    if (anf) {
      anf.innerHTML = fazenda
        ? '<span class="anf-sprite anf-faz" style="background-image:url(cassino-local/fazenda/fazendeiro-andar.png)"></span>'
        : `<span class="anf-sprite" style="background-image:url(${corpo('crupie')})"></span>`;
    }
    const matsCabeca = fazenda
      ? `<span class="loja-mats-cabeca" title="Seus materiais de construção">${Object.keys(R.MATERIAIS).map(k => {
        const q = e.materiais?.[k] || 0;
        return `<span class="loja-mat-chip" title="${R.MATERIAIS[k].nome}: ${q}"><span class="mini" style="${iconeItem(k, 1)}"></span><b>${q}</b></span>`;
      }).join('')}${((e.vales || 0) > 0 || R.marcoFazenda(e) >= 4) ? `<span class="loja-mat-chip vale" title="Vales de agradecimento (usados no Correio e Ministro)">🎟️ <b>${e.vales || 0}</b></span>` : ''}</span>`
      : '';
    por($('.cassino-loja-saldo'),
      matsCabeca
      + `<span class="loja-saldo-pilula">${ICONE_COIN}<b>${saldo != null ? fmt(saldo) : '—'}</b></span>`
      + `<span class="loja-saldo-pilula estrela" title="Estrelas ganhas ao fim das temporadas">★ <b>${e.estrelas}</b></span>`);
    const compraveisFaz = fazenda ? contarCompraveisFazenda(e) : null;
    const botaoAba = a => {
      const ic = a.icone ? `<img class="loja-aba-ic" src="${a.icone}" alt="" draggable="false">` : '';
      const nPode = compraveisFaz ? compraveisFaz[a.id] || 0 : 0;
      const badge = nPode > 0 ? `<b class="loja-aba-badge" title="${nPode} ${nPode === 1 ? 'item pronto' : 'itens prontos'} pra comprar">${nPode}</b>` : '';
      return `<button type="button" role="tab" data-loja-aba="${a.id}" aria-selected="${String(a.id === abaAtiva)}">${ic}<span>${a.nome}</span>${badge}</button>`;
    };
    if (lojaEmLinhas) {
      // grupos seguidos da mesma moeda, com o ícone dela na frente
      const grupos = [];
      for (const a of abasLoja(modo)) { if (grupos.at(-1)?.moeda !== a.moeda) grupos.push({ moeda: a.moeda, abas: [] }); grupos.at(-1).abas.push(a); }
      por($('.cassino-loja-abas'), grupos.map(g => `<span class="loja-aba-grupo" role="presentation"><span class="loja-aba-moeda" title="${MOEDA_ABA[g.moeda].nome}" aria-hidden="true">${MOEDA_ABA[g.moeda].icone()}</span>${g.abas.map(botaoAba).join('')}</span>`).join(''));
    } else por($('.cassino-loja-abas'), abasLoja(modo).map(botaoAba).join(''));

    const faixaEl = $('.cassino-loja-faixa');
    let faixa = '', h = '';
    if (!fazenda) {
      if (lojaEmLinhas && ABAS_F.some(a => a.id === abaAtiva)) {
        ({ faixa, html: h } = clickerUI.loja(abaAtiva));
      } else if (abaAtiva === 'salao') {
        faixa = '<span>Gasta coins da carteira. A sala maior vale pra todos os andares; o bar vende o que está no cardápio e enche o cofre de coins.</span>';
        h += melhoria('salao', arteNova('loja_salao'), () => 'Sala maior em todos os andares: mais espaço pra arrumar as mesas');
        if (!e.niveis.bar) h += melhoria('bar', arteImg('cassino-local/balcao.png', 144, 44), () => 'Abre o bar: os clientes compram o que está no cardápio (colheita e pratos da despensa) e o dinheiro cai no cofre', 'Abrir', 'vitrine-cassino', LINK_AJUDA_BAR);
        else {
          h += melhoria('cardapio', arteNova('loja_cardapio'), v => `${v} itens no cardápio · cada item vendendo dá de +3% a +18% de F$`, null, 'vitrine-cassino', LINK_AJUDA_BAR);
          h += cartaoLoja({
            arte: arteNova('loja_cozinha'), selo: e.niveis.bar >= 2 ? 'Feito' : '',
            nome: 'Cozinha caprichada', texto: `Os pratos da despensa (ovo, leite, pão…) saem a ${String(R.COZINHA_CAPRICHADA).replace('.', ',')}× o valor do item (hoje ${String(R.precoCozinha(e)).replace('.', ',')}×). A colheita continua no mesmo preço.`,
            preco: R.custoMelhoria(e, 'bar'), tipo: 'melhoria', id: 'bar', feito: e.niveis.bar >= 2 ? 'Feito' : null, rotulo: 'Melhorar',
          });
        }
        h += melhoria('cofre', arteNova('loja_cofre'), v => `Guarda ${v} h do que o bar vende`);
      } else if (abaAtiva === 'maquinas') {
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
        h += melhoria('salao', arteNova('loja_salao'), v => `${v} lugares`);
        h += melhoria('cofre', arteNova('loja_cofre'), v => `Guarda ${v} h de produção`);
        if (!e.niveis.bar) h += melhoria('bar', arteImg('cassino-local/balcao.png', 144, 44), () => 'Uma lojinha que vende o que a fazenda colhe e os pratos da despensa', 'Abrir', 'vitrine-cassino', LINK_AJUDA_BAR);
        // nível 2: a cozinha caprichada (pratos a 3× em vez de 1,4×)
        else h += cartaoLoja({
          arte: arteNova('loja_cozinha'), temaVitrine: 'vitrine-cassino', selo: e.niveis.bar >= 2 ? 'Feito' : '',
          nome: 'Cozinha caprichada', texto: `Só os pratos da cozinha (ovo, leite, pão…) saem a ${String(R.COZINHA_CAPRICHADA).replace('.', ',')}× o valor do item (hoje ${String(R.precoCozinha(e)).replace('.', ',')}×). A colheita continua no mesmo preço.`,
          extra: LINK_AJUDA_BAR,
          preco: R.custoMelhoria(e, 'bar'), tipo: 'melhoria', id: 'bar', feito: e.niveis.bar >= 2 ? 'Feito' : null, rotulo: 'Melhorar',
        });
      } else if (abaAtiva === 'equipe') {
        for (const [id, f] of Object.entries(R.FUNCIONARIOS)) {
          h += cartaoLoja({
            arte: arteCorpo(f.corpo), temaVitrine: 'vitrine-cassino',
            selo: e.funcionarios[id] ? 'Na equipe' : '',
            nome: f.cargo, texto: e.clicker ? EFEITO_EQUIPE_CK[id] || f.efeito : f.efeito,
            preco: f.custo, tipo: 'func', id,
            feito: e.funcionarios[id] ? 'Contratado' : null, rotulo: 'Contratar',
          });
        }
      } else if (abaAtiva === 'decoracao') {
        const vista = salaVista();
        const dec = vista.decoracao || R.novaDecoracao();
        faixa = e.clicker
          ? `<span>Decorando: <b>${esc(CK.ANDAR[vista.andar || 'terreo'].nome)}</b> (troque de andar no elevador). Só visual, zera na temporada.</span>`
          : '<span>Só visual (sem bônus) e zera junto na temporada. Peças soltas podem ser movidas em Editar salão.</span>';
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
        const ganho = `<li class="arv-ganho"><button type="button" class="cassino-botao pequeno" data-replantar="${e.replantar ? 0 : 1}" aria-pressed="${Boolean(e.replantar)}" title="Na virada da temporada a árvore volta vazia e você recebe de volta tudo que gastou">${e.replantar ? 'Vai replantar na virada (cancelar)' : 'Replantar na virada'}</button>`
          + `<span>Fica pra sempre. Até ★ ${R.ESTRELAS_TETO} por temporada: 1 de todo mundo, 1 no Marco 5, 1 com ${R.CONQUISTAS_META_ESTRELA} conquistas, 1 por lado completo (${lado('Cassino', f.cassino)}; ${lado('Fazenda', f.fazenda)}), 1 com a Vila no Nv. 5 (e ${R.VILA_MIN_ESTRELA}+ pontos seus) e ${CK.ESTRELAS_FATURAMENTO.length} pelo faturamento em F$. Você ganharia agora: <b>★ ${R.estrelasGanhas(e)}</b>.</span></li>`;
        h += htmlArvore() + ganho;
      }
    } else {
      const faixaMarco = htmlFaixaMarco(e);
      const metas = metasProximoMarco(e);
      const ehMeta = chave => metas.chaves.has(chave) ? metas.nivel : 0;
      let hBloq = '', nBloq = 0, hFeitos = '', nFeitos = 0;
      const ordenar = arr => [...arr].sort((a, b) => a.prio - b.prio).map(x => x.html).join('');
      const coletar = (listaAtivos, { html, bloq = false, feito = false, meta = false, pode = false }) => {
        if (bloq) { hBloq += html; nBloq++; }
        else if (feito) { hFeitos += html; nFeitos++; }
        else listaAtivos.push({ html, prio: meta ? 0 : pode ? 1 : 2 });
      };
      if (abaAtiva === 'construcoes') {
        faixa = faixaMarco;
        const ativos = [];
        for (const id of Object.keys(R.FABRICAS)) {
          const f = R.FABRICAS[id];
          const ja = Boolean(e.fabricas[id]);
          const errMarco = !ja ? R.erroMarco(e, 'fabrica', id) : null;
          const reqMarco = R.marcoNecessario('fabrica', id);
          const recs = Object.entries(R.RECEITAS).filter(([, r]) => r.fabrica === id);
          const chipsProd = `<div class="loja-chips-prod" aria-label="Produtos">${recs.map(([k]) => `<span class="loja-chip-prod" title="${R.ITENS[k].nome}"><span class="mini" style="${iconeItem(k, 1.15)}"></span><span>${R.ITENS[k].nome}</span></span>`).join('')}</div>`;
          const metaM = !ja && !errMarco ? ehMeta(`fabrica:${id}`) : 0;
          coletar(ativos, {
            html: cartaoLoja({
              arte: ARTE_FABRICA[id], temaVitrine: 'vitrine-fazenda',
              selo: ja ? 'Construída' : errMarco ? `Marco ${reqMarco} · ${R.MARCOS_FAZENDA[reqMarco - 1].nome}` : '',
              metaMarco: metaM,
              bloqueado: Boolean(errMarco), dica: errMarco || '',
              nome: f.nome, texto: `${recs.length} ${recs.length === 1 ? 'receita' : 'receitas'} na fábrica:`,
              extra: chipsProd,
              preco: f.custo, tipo: 'fabrica', id,
              feito: ja ? 'Construída' : null, rotulo: 'Construir',
            }),
            bloq: Boolean(errMarco), feito: ja, meta: Boolean(metaM), pode: !ja && !errMarco && saldo != null && saldo >= f.custo,
          });
        }
        if (e.fabricas?.moinho) {
          const pM = R.custoMelhoria(e, 'moinho');
          const matM = pM != null ? R.materiaisMelhoria(e, 'moinho') : null;
          const bloqM = pM != null && Boolean(R.erroMarco(e, 'melhoria', 'moinho'));
          const htmlM = melhoria('moinho', ARTE_FABRICA.moinho, v => {
            const nv = R.MELHORIAS.moinho.valores.indexOf(v);
            const vel = nv > 0 ? ` · -${nv * 10}% tempo` : '';
            const far = nv >= 2 ? ' · Farinha/Açúcar ×3' : '';
            return `Fila ${v}${vel} · Ração ×${3 + nv}${far}`;
          }, 'Melhorar', 'vitrine-fazenda');
          coletar(ativos, {
            html: htmlM, bloq: bloqM, feito: pM == null, meta: false,
            pode: pM != null && !bloqM && saldo != null && saldo >= pM && (!matM || R.temMateriais(e, matM)),
          });
        }
        h += ordenar(ativos);
      } else if (abaAtiva === 'sementes') {
        faixa = faixaMarco;
        const ativosSem = [];
        for (const [id, c] of Object.entries(R.CULTURAS)) {
          if (!c.desbloqueio) continue;
          const ja = Boolean(e.culturas[id]);
          const errMarco = !ja ? R.erroMarco(e, 'cultura', id) : null;
          const reqMarco = R.marcoNecessario('cultura', id);
          const chips = e.sementesGuardadas?.[id]
            ? `<div class="loja-chips-dados"><span class="loja-chip-dado gratis">Banco de Sementes · grátis no Marco ${reqMarco}</span></div>`
            : `<div class="loja-chips-dados"><span class="loja-chip-dado">⏱ ${fmtTempo(c.tempo)}</span><span class="loja-chip-dado">×${c.porcoes} porções</span><span class="loja-chip-dado">${ICONE_COIN}${String(c.preco).replace('.', ',')}/un</span></div>`;
          coletar(ativosSem, {
            html: cartaoLoja({
              arte: artePlanta(id, 4), temaVitrine: 'vitrine-fazenda',
              selo: ja ? 'Liberada' : errMarco ? `Marco ${reqMarco} · ${R.MARCOS_FAZENDA[reqMarco - 1].nome}` : '',
              bloqueado: Boolean(errMarco), dica: errMarco || '',
              nome: c.nome,
              texto: `${c.produto} pro Celeiro e fábricas`,
              extra: chips,
              preco: c.desbloqueio, tipo: 'cultura', id,
              feito: ja ? 'Liberada' : null, rotulo: 'Liberar',
            }),
            bloq: Boolean(errMarco), feito: ja, meta: false, pode: !ja && !errMarco && saldo != null && saldo >= c.desbloqueio,
          });
        }
        if (ativosSem.length) {
          h += '<li class="loja-grupo">Sementes de Canteiro</li>' + ordenar(ativosSem);
        }
        // Seção Pomar unificada dentro de Plantio & Pomar
        const qtdArv = (e.arvores || []).length;
        const metaPomar = ehMeta('pomar');
        h += `<li class="loja-grupo" id="loja-sec-pomar">Árvores do Pomar <small class="loja-grupo-meta">${qtdArv}/${R.POMAR_MAX} plantadas · 3 colheitas e amigo pode reviver (+30%)</small></li>`;
        const ativosPomar = [];
        for (const [id, a] of Object.entries(R.ARVORES)) {
          const bloqueada = !e.culturas[a.cultura];
          const cheio = qtdArv >= R.POMAR_MAX;
          const pode = !bloqueada && !cheio && saldo != null && saldo >= a.custo;
          const btnHtml = cheio
            ? '<button type="button" class="cassino-preco feito" disabled>Pomar cheio</button>'
            : `<button type="button" class="cassino-preco${pode ? ' pode' : ''}" data-plantar-arvore="${id}" ${pode ? '' : 'aria-disabled="true"'}>${ICONE_COIN}<span>${fmt(a.custo)}</span></button>`;
          const chips = `<div class="loja-chips-dados"><span class="loja-chip-dado"><span class="mini" style="${iconeItem(a.cultura, 1)}"></span>×${a.rende} ${R.CULTURAS[a.cultura].nome}</span><span class="loja-chip-dado">⏱ ${fmtTempo(a.tempo)}</span></div>`;
          ativosPomar.push({
            html: cartaoLoja({
              arte: arteImg(id === 'laranjeira' ? 'cassino-local/fazenda/arvore-laranja.png' : id === 'parreira' ? 'cassino-local/fazenda/arvore-rosa.png' : 'cassino-local/fazenda/arvore.png', 64, 64),
              temaVitrine: 'vitrine-fazenda',
              selo: `${a.colheitas} colheitas`,
              metaMarco: !bloqueada && !cheio ? metaPomar : 0,
              bloqueado: bloqueada,
              nome: a.nome,
              texto: 'Árvore frutífera pro seu Pomar',
              extra: chips,
              dica: bloqueada ? `Libere ${R.CULTURAS[a.cultura].nome} acima em Sementes` : '',
              btnHtml,
            }),
            prio: !bloqueada && !cheio && metaPomar ? 0 : pode ? 1 : 2,
          });
        }
        h += ordenar(ativosPomar);
      } else if (abaAtiva === 'bichos') {
        faixa = faixaMarco;
        const ativos = [];
        for (const [id, nomeCercado] of [['galinha', 'Galinheiro'], ['abelha', 'Apiário'], ['vaca', 'Curral'], ['porco', 'Chiqueiro']]) {
          const b = R.BICHOS[id], n = (e.bichos?.[id] || []).length;
          const cheio = n >= b.max;
          const errMarco = !cheio ? R.erroMarco(e, 'bicho', id) : null;
          const reqMarco = R.marcoNecessario('bicho', id);
          const semMoinho = !errMarco && !cheio && id !== 'galinha' && !e.fabricas.moinho;
          const nome = n === 0 ? nomeCercado : b.nome;
          const metaM = !cheio && !errMarco ? ehMeta(`bicho:${id}`) : 0;
          const qtd = R.qtdBicho(id, e);
          const formula = `<div class="loja-chips-dados loja-formula"><span class="loja-chip-dado"><span class="mini" style="${iconeItem('racao', 1)}"></span>×${b.come}</span><span class="loja-seta" aria-hidden="true">→</span><span class="loja-chip-dado"><span class="mini" style="${iconeItem(b.da, 1)}"></span>×${qtd} ${R.ITENS[b.da].nome}</span><span class="loja-chip-dado">⏱ ${fmtTempo(b.tempo)}</span></div>`;
          const precoB = R.custoBicho(e, id);
          coletar(ativos, {
            html: cartaoLoja({
              arte: ARTE_BICHO[id], temaVitrine: 'vitrine-fazenda',
              selo: errMarco ? `Marco ${reqMarco} · ${R.MARCOS_FAZENDA[reqMarco - 1].nome}` : `${n}/${b.max}`,
              metaMarco: metaM,
              bloqueado: Boolean(errMarco || semMoinho),
              nome,
              texto: n === 0 ? `Constrói cercado com ${id === 'porco' ? 'o 1º porco' : `a 1ª ${b.nome.toLowerCase()}`}` : `Mais 1 ${b.nome.toLowerCase()} pro cercado`,
              extra: formula,
              dica: errMarco || (semMoinho ? 'Precisa do Moinho' : ''),
              atalhoHtml: semMoinho ? '<button type="button" class="loja-atalho-mini" data-loja-aba="construcoes">Ver Moinho →</button>' : '',
              preco: precoB, tipo: 'bicho', id,
              feito: cheio ? 'Máximo' : null,
              rotulo: n === 0 ? 'Construir' : 'Comprar',
            }),
            bloq: Boolean(errMarco), feito: cheio, meta: Boolean(metaM),
            pode: !cheio && !errMarco && !semMoinho && saldo != null && saldo >= precoB,
          });
        }
        h += ordenar(ativos);
      } else if (abaAtiva === 'melhorias') {
        faixa = faixaMarco;
        const addMelhLista = (lista, id, arte, textoFn, rotulo = null) => {
          const p = R.custoMelhoria(e, id);
          const mat = p != null ? R.materiaisMelhoria(e, id) : null;
          const bloq = p != null && Boolean(R.erroMarco(e, 'melhoria', id));
          const metaM = p != null && !bloq ? ehMeta(`melhoria:${id}`) : 0;
          const htmlCard = melhoria(id, arte, textoFn, rotulo, 'vitrine-fazenda', '', metaM);
          coletar(lista, {
            html: htmlCard, bloq, feito: p == null, meta: Boolean(metaM),
            pode: p != null && !bloq && saldo != null && saldo >= p && (!mat || R.temMateriais(e, mat)),
          });
        };
        const grpEquipe = [], grpTerra = [], grpEstoque = [];
        let detalhesMin = '';
        addMelhLista(grpEquipe, 'fazendeiro', arteFolha('cassino-local/fazenda/fazendeiro-andar.png', 1, 0, 32, 96, 128, 2.5), v => `Colhe e replanta até ${v} h offline`, e.niveis.fazendeiro ? null : 'Contratar');
        addMelhLista(grpEquipe, 'tratador', arteFolha('cassino-local/fazenda/tratador-andar.png', 1, 0, 32, 96, 128, 2.5), () => `Alimenta e recolhe bichos sozinho nas horas do fazendeiro`, 'Contratar');
        addMelhLista(grpEquipe, 'coletor', arteHumanoFaz('coletor', 3.4), () => `Recolhe fábricas prontas e dá +1 espaço pros Mestres`, 'Contratar');
        if (R.LIGADO.despenseiro) addMelhLista(grpEquipe, 'despenseiro', arteHumanoFaz('despenseiro', 3.4), () => `Vende sozinho o que passar do limite que você puser em cada item da Despensa`, 'Contratar');
        {
          const m = e.ministro || {};
          const tNow = agora();
          const ativo = R.ministroAtivo(e, tNow);
          const faltaMs = ativo ? Math.max(0, m.ate - tNow) : 0;
          const podeRenovar = !ativo || faltaMs <= R.MINISTRO.renovarAntes;
          const marcoAt = R.marcoFazenda(e);
          const bloqMarco = marcoAt < R.MINISTRO.marco;
          const nvM = R.nivelMinistro(e);
          const dirBruta = R.MINISTRO_DIRETRIZES[m.diretriz] ? m.diretriz : 'lucro';
          const dirAtual = nvM.diretrizes.includes(dirBruta) ? dirBruta : 'lucro';
          const custoValesM = m.contratado ? R.MINISTRO.renovarVales : R.MINISTRO.custoVales;
          const custoCoinsM = nvM.custoCoins;
          const temRecursos = saldo != null && saldo >= custoCoinsM && (e.vales || 0) >= custoValesM;
          const podeContratar = !bloqMarco && podeRenovar && temRecursos;
          // Cartão curto, da altura dos vizinhos: só as prioridades já liberadas e o que a escolhida faz.
          const btnsDir = nvM.diretrizes.map(k => {
            const d = R.MINISTRO_DIRETRIZES[k];
            return `<button type="button" class="ministro-dir-btn${dirAtual === k ? ' ativo' : ''}" data-diretriz-ministro="${k}" aria-pressed="${dirAtual === k}" title="${esc(d.desc)}">${esc(d.curto)}</button>`;
          }).join('');
          const extra = bloqMarco ? '' : `<div class="ministro-dirs" role="group" aria-label="Prioridade do Ministro">${btnsDir}</div>`
            + `<p class="ministro-faz">${esc(R.MINISTRO_DIRETRIZES[dirAtual].faz)}</p>`;
          const btnHtml = ativo && !podeRenovar
            ? `<button type="button" class="cassino-preco feito" data-contratar-ministro="1" aria-disabled="true">Contratado · ${fmtTempo(faltaMs)}</button>`
            : `<button type="button" class="cassino-preco${podeContratar ? ' pode' : ''}" data-contratar-ministro="1"${podeContratar ? '' : ' aria-disabled="true"'}>`
              + `${ICONE_COIN}<span>${fmt(custoCoinsM)} + ${custoValesM} 🎟️</span></button>`;
          coletar(grpEquipe, {
            html: cartaoLoja({
              arte: arteHumanoFaz('ministro', 3.4),
              temaVitrine: 'vitrine-fazenda',
              selo: bloqMarco ? `Marco ${R.MINISTRO.marco} · ${R.MARCOS_FAZENDA[R.MINISTRO.marco - 1].nome}` : `Nível ${nvM.nivel}/3`,
              bloqueado: bloqMarco,
              nome: R.MINISTRO.nome,
              texto: 'Cuida da roça, das fábricas e da despensa por 24 h',
              extra,
              atalhoHtml: bloqMarco ? '' : `<button type="button" class="loja-atalho-mini" data-ministro-detalhes aria-expanded="${ministroAberto}" aria-controls="ministro-detalhes">${ministroAberto ? 'Fechar explicação' : 'Como funciona'}</button>`,
              btnHtml,
            }),
            bloq: bloqMarco, feito: false, meta: false, pode: podeContratar,
          });
          if (ministroAberto && !bloqMarco) detalhesMin = htmlMinistroDetalhes(e, dirAtual, ativo);
        }
        addMelhLista(grpTerra, 'canteiros', arteImg('cassino/terra.png', 64, 64), v => `${v + R.arvore(e, 'canteiros')} canteiros`);
        addMelhLista(grpTerra, 'horta', arteImg('cassino/terra.png', 64, 64), v => v === 0 ? 'Mais 1 conjunto móvel de 10 canteiros (2×5)' : '1 conjunto extra (+10 canteiros móveis)', 'Construir');
        addMelhLista(grpTerra, 'adubo', arteImg('cassino/adubo.png', 64, 64), v => `Plantas ${v}% mais rápidas`);
        addMelhLista(grpTerra, 'terreno', arteImg('cassino-local/fazenda/grama.png', 64, 64), v => ['Terreno padrão (64×44)', 'Terreno grande (72×48)', 'Terreno gigante (78×52)', 'Fazenda espaçosa (86×58)', 'Estância monumental (96×64)'][v] || 'Estância monumental (96×64)', 'Ampliar');
        addMelhLista(grpEstoque, 'celeiro', arteImg('cassino-local/fazenda/celeiro.png', 84, 96), v => `Guarda ${Math.round(v * (1 + R.arvore(e, 'celeiro')))} porções`);
        addMelhLista(grpEstoque, 'despensa', arteImg('cassino/cheese_gouda.png', 64, 64), v => {
          const bonusM = Math.max(0, R.marcoFazenda(e) - 1) * R.DESPENSA_BONUS_MARCO;
          const total = Math.round((v + bonusM) * (1 + R.arvore(e, 'celeiro')));
          return `Guarda ${total} itens${bonusM ? ` (+${bonusM} dos Marcos)` : ''} das fábricas e bichos`;
        });
        addMelhLista(grpEstoque, 'barraca', arteImg('cassino-local/fazenda/barraquinha.png', 64, 56), v => `${v + R.arvore(e, 'barraca')} vagas na barraquinha`);
        if (grpEquipe.length) h += '<li class="loja-grupo">Equipe & Automação</li>' + ordenar(grpEquipe) + detalhesMin;
        if (grpTerra.length) h += '<li class="loja-grupo">Terra & Cultivo</li>' + ordenar(grpTerra);
        if (grpEstoque.length) h += '<li class="loja-grupo">Armazenamento & Comércio</li>' + ordenar(grpEstoque);
      } else if (abaAtiva === 'decoracao_faz') {
        faixa = '<span>Estações do ano e decorações móveis pra deixar sua fazenda única (não travam a estrela da temporada).</span>';
        const temaAtual = e.fazendaTema || 'primavera';
        h += '<li class="loja-grupo">Estações do Ano</li>';
        for (const [id, tm] of Object.entries(R.TEMAS_FAZENDA)) {
          const tem = Boolean(e.fazendaTemas?.[id] || id === 'primavera');
          const ativoTema = temaAtual === id;
          const pode = !tem && saldo != null && saldo >= tm.custo;
          const btnHtml = ativoTema
            ? '<button type="button" class="cassino-preco feito" disabled>Em uso</button>'
            : tem
              ? `<button type="button" class="cassino-preco pode" data-tema-faz="${id}"><span>Usar</span></button>`
              : `<button type="button" class="cassino-preco${pode ? ' pode' : ''}" data-tema-faz="${id}" ${pode ? '' : 'aria-disabled="true"'}>${ICONE_COIN}<span>${fmt(tm.custo)}</span></button>`;
          h += cartaoLoja({
            arte: arteImg(`cassino-local/fazenda/estacoes/vitrine-${id}.png`, 96, 72, 'vitrine-estacao'),
            temaVitrine: 'vitrine-fazenda', selo: ativoTema ? 'Em uso' : tem ? 'Liberada' : 'Estação',
            nome: tm.nome, texto: tm.desc,
            feito: ativoTema ? 'Em uso' : null, btnHtml,
          });
        }
        const ARTE_DEC_FAZ = {
          flores: arteImg('cassino/decor_flores.png', 64, 48),
          espantalho: arteImg('cassino/decor_espantalho.png', 48, 68),
          barris: arteImg('cassino/decor_barris.png', 52, 48),
          banco: arteImg('cassino/decor_banco.png', 80, 50),
          fogueira: arteFita('decor_fogueira', 24, 26),
          poco: arteImg('cassino/decor_poco.png', 52, 68),
          cerejeira: arteImg('cassino-local/fazenda/arvore-rosa.png', 60, 70),
          chafariz: arteFita('decor_chafariz', 34, 36),
        };
        const ativosDec = [];
        for (const [id, d] of Object.entries(R.DECOR_FAZENDA)) {
          const tem = Boolean(e.fazendaDecor?.[id]);
          const pode = !tem && saldo != null && saldo >= d.custo;
          const btnHtml = tem
            ? '<button type="button" class="cassino-preco feito" disabled>Na fazenda</button>'
            : `<button type="button" class="cassino-preco${pode ? ' pode' : ''}" data-decor-faz="${id}" ${pode ? '' : 'aria-disabled="true"'}>${ICONE_COIN}<span>${fmt(d.custo)}</span></button>`;
          coletar(ativosDec, {
            html: cartaoLoja({
              arte: ARTE_DEC_FAZ[id],
              temaVitrine: 'vitrine-fazenda', selo: tem ? 'Colocada' : 'Decoração',
              nome: d.nome, texto: 'Peça móvel — arraste onde quiser em Editar fazenda',
              feito: tem ? 'Na fazenda' : null, btnHtml,
            }),
            feito: tem, pode,
          });
        }
        if (ativosDec.length) h += '<li class="loja-grupo">Decorações Móveis</li>' + ordenar(ativosDec);
      }
      if (nFeitos) {
        h += `<details class="loja-feitos-det"><summary>✓ Já na fazenda (${nFeitos} ${nFeitos === 1 ? 'item' : 'itens'})</summary><div class="cassino-loja-lista-sub">${hFeitos}</div></details>`;
      }
      if (nBloq) {
        h += `<details class="loja-futuros-det"><summary>🔒 Próximos Marcos (${nBloq} ${nBloq === 1 ? 'item' : 'itens'})</summary><div class="cassino-loja-lista-sub">${hBloq}</div></details>`;
      }
    }
    faixaEl.hidden = !faixa;
    if (faixa) por(faixaEl, faixa);
    $('.cassino-loja-caixa').classList.toggle('com-arvore', abaAtiva === 'estrelas' && !fazenda);
    por($('.cassino-loja-lista'), h);
    posicionarArvore();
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
    const cs = getComputedStyle(cenaEl);
    const larg = cenaEl.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    // no celular o palco se desmancha (celular-jogos.css): o salão fica com até metade da altura
    if (!palcoEl.offsetHeight) return { larg, alt: raiz.clientHeight * .5 };
    const cabeca = palcoEl.offsetHeight - cenaEl.offsetHeight;
    const alt = Math.max(0, raiz.clientHeight - cabeca);
    return { larg, alt };
  }
  // Fora da grade (a sobra nos lados em janela larga), o painel repete o chão e o topo da cena:
  // o CSS usa --k e o canto (--ox/--oy) pra alinhar os ladrilhos com os de dentro, sem emenda.
  function preencherCena(cenaEl, kk, w, h) {
    cenaEl.style.setProperty('--k', kk);
    // com o elevador a esquerda tem padding: centra no espaço que sobra
    const cs = getComputedStyle(cenaEl), pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
    cenaEl.style.setProperty('--ox', `${pl + Math.max(0, (cenaEl.clientWidth - pl - pr - w * kk) / 2)}px`);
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
  for (const el of [raiz, ...raiz.querySelectorAll('.cassino-abas, .cassino-vila-widget, .cassino-visitando, .cassino-edicao-salao-bar, .cassino-edicao-faz-bar, .friend-dock')]) obsCena.observe(el);

  function htmlPeca(x, tipo, i, pos) {
    const [px, py, gRaw = 0] = pos;
    const p = R.PECAS[tipo];
    const giro = R.giroValido(p, gRaw);
    const d = R.pecaNoGiro(p, giro);
    const fundo = (py + d.h) * C; // linha do pé da peça
    const esp = d.espelhar ? ' class="espelhada"' : '';
    let dentro;
    if (tipo === 'caca' && giro === 0) dentro = `<span class="cassino-slot" style="animation-delay:${-((i * 0.37) % 2.4).toFixed(2)}s"></span>`;
    else if (tipo === 'velha') dentro = `<button type="button" class="ck-velha${CK.maquinaTorta(x.clicker) ? '' : ' nova'}" data-ck-velha tabindex="-1" title="${CK.maquinaTorta(x.clicker) ? 'Dá um tapa que ele funciona' : 'Consertado! Pode jogar'}" aria-label="Jogar no caça-níquel do boteco"><span class="cassino-slot"></span></button>`;
    else if (p.pasta) dentro = `<img src="cassino/${p.pasta}/${d.img}${CK.MAQ[tipo] ? `-${CK.materialDe(x.clicker?.maq[tipo] || 0)}` : ''}.png" alt="">`;
    else if (tipo === 'bar') dentro = `<img${esp} src="${!x.clicker ? `cassino-local/${d.img}` : x.andar ? `cassino/boteco/bar-${x.andar}` : 'cassino/boteco/balcao'}.png" alt="">` + (x.niveis.bar ? '' : '<span class="cassino-placa">Bar fechado</span>');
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
    // quem tem pasta tem um desenho por material; os outros ganham a medalha
    const mat = CK.MAQ[tipo] && !p.pasta ? CK.materialDe(x.clicker?.maq[tipo] || 0) : 0;
    if (mat) dentro += `<img class="ck-medalha" src="cassino/boteco/medalha-${mat}.png" alt="" title="${CK.MATERIAIS[mat].nome}">`;
    return `<div class="cassino-obj obj-${tipo}${tipo === 'bar' && !x.niveis.bar ? ' fechado' : ''}${sel ? ' selecionada' : ''}" data-tipo="${tipo}" data-i="${i}" data-giro="${giro}" role="img" aria-label="${p.nome}"`
      + ` style="--x:${px};--y:${py};--w:${d.w};--h:${d.h};--pw:${d.px[0]};--ph:${d.px[1]};z-index:${fundo}">${dentro}${btnGirar}</div>`;
  }

  // O boteco (térreo): o que está quebrado some e o enfeite novo aparece conforme ele cresce
  // (CK.REFORMA). Fica no chão e na parede, embaixo das peças, sem tomar lugar na grade.
  function htmlBoteco(x, s) {
    if (!x.clicker) return '';
    if (x.andar) return htmlEnfeites(x.andar, s);
    const feito = Object.fromEntries(CK.REFORMA.map((r, i) => [r.id, i < CK.reformas(x.clicker)])), W = s.w * C, H = s.h * C;
    const img = (nome, px, py, classe = '') => `<img class="${classe}" src="cassino/boteco/${nome}.png" alt="" style="--px:${Math.round(px)};--py:${Math.round(py)}">`;
    let h = '';
    if (feito.goteira) h += img('samambaia', W * .3, 0) + img('samambaia', W * .93, 0);
    else h += `<span class="boteco-gota" style="--px:${Math.round(W * .3) + 7};--cai:${Math.round(H * .56)}"></span>` + img('balde', W * .3, H * .55);
    if (feito.reboco) h += img('quadros', 48, 0); else h += img('reboco', 48, 0) + img('reboco', W * .5, 0);
    if (!feito.piso) h += img('buraco', W * .16, H * .72) + img('buraco', W * .62, H * .52) + img('buraco', W * .42, H * .34);
    if (feito.lixo) h += img('tv', W * .6, 0); else h += img('lixo', s.porta.x * C - 36, H - 26);
    if (feito.letreiro) h += img('neon', W * .76, 1, 'boteco-neon');
    h += feito.luz ? '<span class="boteco-varal"></span>' : '<span class="boteco-escuro"></span>';
    return `<div class="cassino-boteco" aria-hidden="true">${h}</div>`;
  }

  // Enfeites de parede dos andares de cima: [imagem, posição na largura]. A placa do andar fica no meio.
  const ENFEITES = {
    a1:  [['cartazes', .05], ['arandela-prata', .2], ['neon-777', .68], ['arandela-prata', .8], ['cartazes', .9]],
    a2:  [['arandela', .04], ['quadro-pareo', .12], ['arandela', .27], ['relogio', .69], ['arandela', .78], ['quadro-pareo', .87], ['arandela', .97]],
    vip: [['cortina', .04], ['arandela', .13], ['retrato', .2], ['arandela', .29], ['coroa', .69], ['arandela', .78], ['retrato', .85], ['cortina', .94]],
  };
  function htmlEnfeites(andar, s) {
    const W = s.w * C;
    return `<div class="cassino-boteco" aria-hidden="true">${(ENFEITES[andar] || []).map(([nome, x]) => `<img src="cassino/andares/${nome}.png" alt="" style="--px:${Math.round(W * x)};--py:0">`).join('')}</div>`;
  }

  function desenharCassino() {
    const x = salaVista();
    const s = R.sala(x);
    const dec = x.decoracao || R.novaDecoracao();
    const layoutAtivo = editando && rascunhoSalao ? rascunhoSalao : x.layout;
    const nova = `${visitando?.chave}|${x.andar || ''}|${s.w}|${x.niveis.bar}|${dec.chao}|${dec.parede}|${JSON.stringify(layoutAtivo)}|${editando}|${x.clicker ? `${CK.reformas(x.clicker)}${CK.IDS.map(id => CK.materialDe(x.clicker.maq[id] || 0)).join('')}` : ''}`;
    $('.cassino-editar').hidden = Boolean(visitando);
    $('.cassino-editar').innerHTML = editando
      ? '<img class="px-ic" src="cassino/ui/ic-editar.png" alt="" draggable="false"><span>Salvar</span>'
      : '<img class="px-ic" src="cassino/ui/ic-editar.png" alt="" draggable="false"><span>Editar</span>';
    $('.cassino-editar').classList.toggle('ouro', editando);
    if (nova !== assinaturaSala && !arrasto) {
      assinaturaSala = nova; salaAtual = s;
      const el = salaEl();
      el.style.setProperty('--sw', s.w); el.style.setProperty('--sh', s.h);
      el.dataset.chao = dec.chao || 'vermelho';
      el.dataset.parede = dec.parede || 'preta';
      el.dataset.andar = x.andar || 'terreo';
      el.classList.toggle('boteco', Boolean(x.clicker && !x.andar));
      const cenaSala = $('.cassino-cena[data-cena="cassino"]');
      cenaSala.dataset.chao = el.dataset.chao; cenaSala.dataset.parede = el.dataset.parede;
      cenaSala.dataset.andar = el.dataset.andar;
      el.classList.toggle('editando', editando);
      let h = `<div class="cassino-porta" style="--x:${s.porta.x};--y:${s.porta.y};--w:${s.porta.w};--h:${s.porta.h}"></div>${htmlBoteco(x, s)}`;
      for (const [tipo, lista] of Object.entries(layoutAtivo)) lista.forEach((pos, i) => { h += htmlPeca(x, tipo, i, pos); });
      // A barra do bar fica solta, acima dos móveis: com o andar cheio, uma mesa colada no balcão tampava o botão.
      const balcao = x.niveis.bar && layoutAtivo.bar?.[0];
      if (balcao) h += `<div class="cassino-bar-info" style="--x:${balcao[0]};--y:${balcao[1]};--ph:${R.pecaNoGiro(R.PECAS.bar, balcao[2] || 0).px[1]}"></div>`;
      $('.cassino-pecas').innerHTML = h;
      for (const p of gente) $('.cassino-pecas').append(p.el);
      montarGrade(x);
      medirEscala();
      if (editando) {
        for (const o of raiz.querySelectorAll('.cassino-obj')) o.tabIndex = 0;
        atualizarFeedbackEdicaoSalao(layoutAtivo);
        clickerUI.previaLugar(layoutAtivo);
      }
    }
    const info = $('.cassino-bar-info');
    if (info) {
      // Barra compacta embaixo do balcão (só taxa/h, contagem e botão Cardápio);
      // passar o mouse/focar abre um popover com a grade de ícones do cardápio.
      // O bar é um só pros quatro andares: a conta sai do cassino inteiro, não da vista do andar.
      const casa = vendo(), linhas = R.linhasCardapio(casa);
      const vendendo = linhas.filter(l => l.vendendo).length;
      const pop = linhas.length
        ? `<div class="cassino-bar-popover" role="tooltip"><span class="bar-pop-tit">No cardápio (${vendendo}/${linhas.length} vendendo)</span><span class="bar-pop-grid">`
          + linhas.map(l => `<img src="cassino/${l.icone}.png" class="${l.vendendo ? '' : 'vazio'}" alt="${esc(l.nome)}">`).join('')
          + '</span></div>'
        : '';
      por(info, `<span class="cassino-bar-resumo" tabindex="0" title="Média das próximas ${R.PREVISAO_HORAS} h (${vendendo} de ${linhas.length} itens vendendo)">`
        + `<span class="cassino-aviso">${fmt(prev(casa, agora()).bar)}/h</span>`
        + `<span class="cassino-bar-qtd">${vendendo}/${linhas.length}</span>`
        + `${pop}</span>`
        + `<button type="button" class="cassino-cardapio-btn" data-ajuda-bar title="Cardápio do bar">Cardápio</button>`);
    }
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
    // Com o clicker, vem do movimento do cassino (cresce com o log do F$/s).
    // e mais gente onde tem mais mesa.
    const clientes = x.clicker ? Math.min(26, 5 + Math.floor(Math.sqrt(R.movimentoCassino(x)) + R.usados(x) / 3)) : Math.min(20, 5 + Math.floor(R.taxaBase(x) / 50));
    // no clicker o crupiê trabalha nos andares de cima (boteco não tem); o bar de lá é só visual, mas tem barman
    const equipe = Object.keys(x.funcionarios).filter(id => x.funcionarios[id] && (!x.clicker || x.andar || PAPEL[id] !== 'crupie'));
    const nova = `${visitando?.chave}|${x.andar || ''}|${clientes}|${equipe}`;
    if (nova === assinatura) return;
    assinatura = nova;
    for (const p of gente) p.el.remove();
    gente = []; especiais.clear();
    for (const id of equipe) {
      const f = R.FUNCIONARIOS[id];
      gente.push(pessoa(corpo(f.corpo), PAPEL[id], f.cargo));
    }
    // começa num freguês qualquer e segue a fila: ninguém se repete até acabar o elenco
    const de = Math.floor(Math.random() * FREGUESES);
    for (let i = 0; i < clientes; i++) gente.push(pessoa(corpo(`cliente${1 + (de + i * 5) % FREGUESES}`), 'cliente'));
  }
  // Clientes especiais (eventos do clicker): entram pela porta, circulam e vão embora no fim do
  // tempo. O botão em cima deles atende (cassino-clicker-ui.js). A baleia fica enquanto o efeito dela dura.
  const especiais = new Map(); // id do evento → pessoa
  const FALA_ESPECIAL = { fiado: 'Cobrar o fiado', baleia: 'Atender a baleia', trapaceiro: 'Pegar o trapaceiro!', azarao: 'Aceitar a aposta', fiscal: 'Falar com o fiscal' };
  function atualizarEspeciais() {
    if (visitando || editando || !e?.clicker || !grade || !salaAtual) return;
    const t = agora(), c = e.clicker, lista = CK.eventosEm(c, t), baleia = CK.buffDe(c, 'baleia', t);
    for (const ev of lista) {
      let p = especiais.get(ev.id);
      if (!p) {
        p = pessoa(corpo(ev.tipo), 'especial');
        p.tipo = ev.tipo; p.vel = ev.tipo === 'trapaceiro' ? 62 : 38;
        p.espera = 0; // entra na hora, sem esperar na porta
        p.el.classList.add('especial', `esp-${ev.tipo}`);
        p.el.insertAdjacentHTML('beforeend', `<button type="button" class="ck-chamado" data-ck-evento="${ev.id}" title="${FALA_ESPECIAL[ev.tipo]}" aria-label="${CK.EVENTOS[ev.tipo].nome}: ${FALA_ESPECIAL[ev.tipo]}">`
          + `${sprite(ev.tipo, 26)}<span><b>${CK.EVENTOS[ev.tipo].nome}</b><small></small></span><i></i></button>`);
        gente.push(p); especiais.set(ev.id, p);
      }
      const chamado = p.el.querySelector('.ck-chamado');
      if (!chamado) continue;
      const menor = CK.eventosInteiros(c, t, ev.tipo) < 1, oferta = CK.ofertaEvento(c, ev.tipo, { menor, ev, agora: t, prato: Boolean(ev.tipo === 'baleia' ? R.melhorPratoBaleia(e) : ev.tipo === 'fiscal' && R.melhorSubornoFiscal(e)) }), txt = chamado.querySelector('small');
      chamado.style.setProperty('--resta', Math.max(0, (ev.ate - t) / (ev.ate - ev.de)).toFixed(3));
      chamado.classList.toggle('menor', menor);
      if (txt.textContent !== oferta) { txt.textContent = oferta; chamado.title = `${FALA_ESPECIAL[ev.tipo]}: ${oferta}${menor ? ' (os inteiros de hoje acabaram)' : ''}`; }
    }
    for (const [id, p] of especiais) {
      if (p.saindo || lista.some(ev => ev.id === id)) continue;
      p.el.querySelector('.ck-chamado')?.remove();
      if (p.tipo === 'baleia' && baleia) { p.el.classList.add('jogando'); continue; }
      p.saindo = true; p.rota = []; p.espera = 0;
    }
  }
  function pessoa(sprite, papel, placa) {
    const el = document.createElement('div');
    el.className = 'cassino-pessoa' + (placa ? ' equipe' : '');
    el.innerHTML = `<span class="corpo" style="background-image:url(${sprite})"></span>` + (placa ? `<span class="placa">${esc(placa)}</span>` : '');
    const p = { el, papel, fx: 0, fy: 0, rota: [], espera: 0, fixo: null };
    const s = salaAtual || R.sala(salaVista());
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
    const z = p.papel === 'especial' ? 20000 : p.fixo?.z ?? Math.round(p.fy); // o especial não some atrás de mesa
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
  // Cadeiras vazias de uma mesa: a pessoa anda até a célula livre mais perto e dali senta.
  function assentosLivres(p, r, d) {
    const volta = [];
    for (let i = -1; i <= r.w; i++) volta.push([r.x + i, r.y - 1], [r.x + i, r.y + r.h]);
    for (let j = 0; j < r.h; j++) volta.push([r.x - 1, r.y + j], [r.x + r.w, r.y + j]);
    const livres = volta.filter(c => livre(...c));
    if (!livres.length) return [];
    return d.assentos.map(([ax, ay, olhar], n) => {
      const senta = [r.x * C + ax, r.y * C + ay], longe = c => Math.hypot(pe(c)[0] - senta[0], pe(c)[1] - senta[1]);
      return { chave: `${r.tipo}${r.i}:${n}`, senta, olhar, z: (r.y + r.h) * C + 1 + Math.round(ay / 8), cel: livres.reduce((a, b) => longe(b) < longe(a) ? b : a) };
    }).filter(a => !gente.some(o => o !== p && o.assento === a.chave));
  }
  // Pra onde a pessoa vai agora (célula livre na frente/atrás de algo, respeitando o giro).
  function alvos(p, x) {
    const pecas = R.retangulos(x), s = R.sala(x);
    const maquinas = pecas.filter(r => R.MAQUINAS[r.tipo] || CK.MAQ[r.tipo]);
    const mesas = pecas.filter(r => R.MAQUINAS[r.tipo]?.mesa || (CK.MAQ[r.tipo] && R.PECAS[r.tipo]?.w >= 10));
    if (p.papel === 'especial' && p.saindo) return Array.from({ length: s.porta.w - 2 }, (_, i) => ({ cel: [s.porta.x + 1 + i, s.h - 1], olhar: 0, some: true }));
    if (p.papel === 'cliente' || p.papel === 'especial') {
      const temCardapio = x.niveis.bar && R.linhasCardapio(x).some(l => l.vendendo);
      if (p.papel === 'cliente' && x.niveis.bar && Math.random() < (temCardapio ? 0.35 : 0.25)) {
        const doBar = pecas.filter(r => r.tipo === 'bar').flatMap(r => ladoPeca(r, R.pecaNoGiro(R.PECAS[r.tipo], r.giro).frente || 'baixo').map(a => ({ ...a, noBar: true })));
        if (doBar.length) return doBar;
      }
      return maquinas.flatMap(r => {
        const d = R.pecaNoGiro(R.PECAS[r.tipo], r.giro);
        return d.assentos && p.papel === 'cliente' ? assentosLivres(p, r, d) : ladoPeca(r, d.frente || 'baixo');
      });
    }
    if (p.papel === 'crupie') return mesas.flatMap(r => ladoPeca(r, R.pecaNoGiro(R.PECAS[r.tipo], r.giro).atras || 'cima', 'meio'));
    if (p.papel === 'seguranca' && Math.random() < 0.7) {
      return [[s.porta.x - 2, s.h - 2], [s.porta.x + s.porta.w + 1, s.h - 2], [s.porta.x - 4, s.h - 2], [s.porta.x + s.porta.w + 3, s.h - 2]]
        .filter(c => livre(...c)).map(cel => ({ cel, olhar: 0 }));
    }
    return [];
  }
  function proximo(p, comeco = false) {
    const x = salaVista(); // o andar na tela (com o térreo aqui, em cima iam até mesas que não existem)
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
    // levanta da cadeira por onde sentou
    const levanta = p.saida; p.saida = null; p.assento = null; p.zSenta = null;
    p.fixo = null;
    p.noBar = false;
    p.pedido = null;
    p.el.querySelector('.cassino-pedido-balao')?.remove();
    let opcoes = alvos(p, x);
    if (!opcoes.length) {
      opcoes = Array.from({ length: 30 }, () => [Math.floor(Math.random() * grade.w), R.PAREDE + Math.floor(Math.random() * (grade.h - R.PAREDE))])
        .filter(c => livre(...c)).map(cel => ({ cel, olhar: 0 }));
    }
    const de = levanta || celulaDe(p);
    for (let tentativa = 0; tentativa < 6 && opcoes.length; tentativa++) {
      const alvo = sorteio(opcoes);
      const rota = comeco && p.papel !== 'cliente' ? [alvo.cel] : caminho(de, alvo.cel);
      if (!rota) continue;
      if (comeco && p.papel !== 'cliente') [p.fx, p.fy] = pe(alvo.cel);
      p.rota = levanta ? [pe(levanta), ...rota.map(pe)] : rota.map(pe);
      if (alvo.senta) { p.rota.push(alvo.senta); p.assento = alvo.chave; p.saida = alvo.cel; p.zSenta = alvo.z; }
      p.some = Boolean(alvo.some);
      const parado = p.papel === 'especial' ? (p.tipo === 'trapaceiro' ? 250 : 2500) : p.papel === 'cliente' ? (alvo.senta ? 8000 : 0) + 4000 + Math.random() * 9000 : p.papel === 'seguranca' ? 6000 + Math.random() * 8000 : p.papel === 'crupie' ? 5000 + Math.random() * 6000 : 1500 + Math.random() * 4000;
      p.espera = Infinity; p.parado = parado;
      p.olhar = alvo.olhar;
      p.noBar = Boolean(alvo.noBar);
      return;
    }
    p.espera = performance.now() + 1500;
  }
  // O laço só roda com o cassino aberto e visível (antes rodava em todas as telas desde o boot)
  // e desenha no máximo 30 quadros/s: pixel art andando devagar fica igual e o custo cai muito
  // em monitor de 144/180 Hz.
  let ultEspecial = 0, ultimoQuadro = 0, rafCassino = 0, ultimoTickFazenda = 0;
  const fazendaVisivel = () => ativo() && cena === 'roca' && !document.hidden;
  function adiantarFazenda(tAgora) {
    if (!ultimoTickFazenda || !bichos.length || editandoFaz) { ultimoTickFazenda = tAgora; return; }
    const ausente = (tAgora - ultimoTickFazenda) / 1000;
    if (ausente <= 0.35) return;
    // Limpa filas visuais acumuladas enquanto o jogador não estava olhando (sem replay atrasado).
    filaFazendeiro = []; filaTratador = [];
    visualCanteiro.clear();
    for (const b of bichos) {
      if (b.tarefa) { b.tarefa = null; atualizarBadgeTarefa(b, null); }
    }
    // Catch-up leve em memória (até 15s simulados em passos de 0.25s, sem tocar no DOM nem no servidor).
    const total = Math.min(15, ausente);
    const passo = 0.25;
    let tSim = tAgora - total * 1000;
    for (let rest = total; rest > 0.01; rest -= passo) {
      const dtSim = Math.min(passo, rest);
      tSim += dtSim * 1000;
      animarFazenda(tSim, dtSim, true);
    }
    for (const b of bichos) { quadroBicho(b, tAgora); colocarBicho(b); }
    ultimoTickFazenda = tAgora;
  }
  function ligarQuadro() {
    if (!rafCassino && ativo() && !document.hidden) rafCassino = requestAnimationFrame(quadro);
  }
  function quadro(t) {
    rafCassino = 0;
    if (!ativo() || document.hidden) return;
    rafCassino = requestAnimationFrame(quadro);
    if (t - ultimoQuadro < 1000 / 30 - 2) return;
    const dt = Math.min(0.1, (t - ultimoQuadro) / 1000); ultimoQuadro = t;
    if (cena === 'roca') {
      adiantarFazenda(t);
      ultimoTickFazenda = t;
      return animarFazenda(t, dt, false);
    }
    clickerUI.quadro(t);
    if (cena !== 'cassino' || editando || !grade) return;
    const reduzir = semMovimento.matches;
    if (t - ultEspecial > 200) { ultEspecial = t; atualizarEspeciais(); }
    for (const p of [...gente]) {
      // folha de 4 passos: 0,9 s por volta parado, 0,45 s andando (era o keyframe cassino-passo)
      const qPasso = reduzir ? 0 : Math.floor(t / (p.rota.length ? 112.5 : 225)) % 4;
      if (p.passo !== qPasso) { p.el.style.setProperty("--passo", qPasso); p.passo = qPasso; }
      if (!p.rota.length && p.some) { // saiu pela porta
        p.el.remove(); gente.splice(gente.indexOf(p), 1);
        for (const [id, q] of especiais) if (q === p) especiais.delete(id);
        continue;
      }
      if (!p.rota.length) {
        if (p.espera === Infinity) {
          p.espera = t + p.parado;
          // Cliente que chegou ao balcão pede um item do cardápio (balão + coins subindo)
          if (p.noBar && !p.pedido) {
            const xAtual = salaVista();
            const vend = xAtual?.niveis?.bar ? R.linhasCardapio(xAtual).filter(l => l.vendendo) : [];
            if (vend.length) {
              const soma = vend.reduce((s, l) => s + Math.max(0.1, l.porHora), 0);
              let r = Math.random() * soma, escItem = vend[0];
              for (const l of vend) { r -= Math.max(0.1, l.porHora); if (r <= 0) { escItem = l; break; } }
              const balao = document.createElement('span');
              balao.className = 'cassino-pedido-balao';
              balao.innerHTML = `<img src="cassino/${escItem.icone}.png" alt="" draggable="false">`;
              p.el.append(balao);
              p.pedido = { item: escItem, balao, serveEm: t + 1400 + Math.random() * 1400, servido: false };
            }
          }
        }
        if (p.pedido && !p.pedido.servido && t >= p.pedido.serveEm) {
          p.pedido.servido = true;
          p.pedido.balao.remove();
          // o dinheiro do bar é um só: em cima o cliente é servido sem mostrar coins
          if (!reduzir && !salaVista()?.andar) {
            const moeda = document.createElement('span');
            moeda.className = 'cassino-venda-bar';
            moeda.innerHTML = `<img src="fichas/roxa-1.png" alt="" draggable="false">+${fmt(Math.max(1, Math.round(p.pedido.item.preco)))}`;
            p.el.append(moeda);
            setTimeout(() => moeda.remove(), 1450);
          }
        }
        if (p.andando) { p.andando = false; p.el.classList.remove('andando'); direcao(p, p.olhar ?? 0); }
        if (t >= p.espera) proximo(p);
        continue;
      }
      const [ax, ay] = p.rota[0];
      const dx = ax - p.fx, dy = ay - p.fy, d = Math.hypot(dx, dy), passo = (p.vel || (p.papel === 'barman' ? 14 : 24)) * dt;
      if (reduzir || d <= passo) { p.fx = ax; p.fy = ay; p.rota.shift(); } else { p.fx += dx / d * passo; p.fy += dy / d * passo; }
      if (p.zSenta && p.rota.length <= 1) p.fixo = { z: p.zSenta };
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
  // Arrasta uma peça ou várias selecionadas por caixa (clicar e arrastar no chão); tecla R gira.
  let arrasto = null, selecionada = null, caixaSelSalao = null;
  const selecionadasSalao = new Set(); // chaves "tipo:i"
  let rascunhoSalao = null, salvandoLayoutSalao = false;
  const clonarLayoutSalao = l => {
    const out = {};
    for (const [k, v] of Object.entries(l || {})) out[k] = Array.isArray(v) ? v.map(p => [...p]) : [];
    return out;
  };
  const rascunhoSalaoMudou = () => Boolean(rascunhoSalao && JSON.stringify(rascunhoSalao) !== JSON.stringify(salaVista()?.layout || {}));
  function sincronizarSelecaoSalaoUI() {
    for (const o of raiz.querySelectorAll('.cassino-pecas .cassino-obj')) {
      const k = `${o.dataset.tipo}:${o.dataset.i}`;
      o.classList.toggle('selecionada', selecionadasSalao.has(k));
    }
    const bar = $('.cassino-edicao-salao-bar');
    const dica = bar?.querySelector('.edicao-salao-dica');
    if (dica) {
      dica.textContent = selecionadasSalao.size > 1
        ? `${selecionadasSalao.size} peças selecionadas · Arraste qualquer uma pra mover o grupo · R gira · Esc limpa.`
        : 'Arraste no chão pra selecionar várias · R gira · Salve quando tudo estiver separado.';
    }
  }
  function atualizarFeedbackEdicaoSalao(layout = rascunhoSalao) {
    if (!editando || !e || !layout) return new Set();
    const conf = R.conflitosLayoutSalao(e, layout, andarParam());
    raiz.querySelectorAll('.cassino-pecas .cassino-obj').forEach(o => {
      const k = `${o.dataset.tipo}:${o.dataset.i}`;
      o.classList.toggle('conflito', conf.has(k));
      o.classList.toggle('selecionada', selecionadasSalao.has(k));
    });
    const bar = $('.cassino-edicao-salao-bar');
    if (bar) {
      const st = bar.querySelector('.edicao-salao-status');
      if (st) {
        st.classList.toggle('ok', conf.size === 0);
        st.classList.toggle('erro', conf.size > 0);
        st.textContent = conf.size === 0
          ? '✓ Tudo encaixado'
          : `⚠ ${conf.size} ${conf.size === 1 ? 'peça em conflito' : 'peças sobrepostas'}`;
      }
      const btnSalvar = bar.querySelector('[data-salao-salvar]');
      if (btnSalvar) btnSalvar.disabled = conf.size > 0 || salvandoLayoutSalao;
      const btnReset = bar.querySelector('[data-salao-resetar]');
      if (btnReset) btnReset.disabled = !rascunhoSalaoMudou() || salvandoLayoutSalao;
    }
    return conf;
  }
  function selecionarPeca(tipo, i, adicionar = false) {
    if (!adicionar) selecionadasSalao.clear();
    if (tipo) {
      const k = `${tipo}:${i}`;
      if (adicionar && selecionadasSalao.has(k)) selecionadasSalao.delete(k);
      else selecionadasSalao.add(k);
      selecionada = selecionadasSalao.has(k) ? { tipo, i } : null;
    } else {
      selecionada = null;
    }
    sincronizarSelecaoSalaoUI();
  }
  function removerCaixaSel(ref) {
    if (ref?.el) ref.el.remove();
    return null;
  }
  function alternarEdicao(ligar = !editando) {
    editando = Boolean(ligar) && !visitando;
    arrasto = null;
    caixaSelSalao = removerCaixaSel(caixaSelSalao);
    selecionadasSalao.clear();
    if (editando) {
      rascunhoSalao = clonarLayoutSalao(salaVista().layout);
    } else {
      selecionada = null;
      rascunhoSalao = null;
      clickerUI.previaLugar(null);
    }
    $('.cassino-dica-edicao').hidden = !editando;
    sincronizarSelecaoSalaoUI();
    assinaturaSala = '';
    desenharCassino();
    if (!editando) {
      const s = R.sala(salaVista());
      for (const p of gente) {
        if (p.papel !== 'barman' && grade && !livre(...celulaDe(p))) {
          [p.fx, p.fy] = pe([s.porta.x + 1 + Math.floor(Math.random() * (s.porta.w - 2)), s.h - 1]);
        }
        proximo(p);
        colocar(p);
      }
    }
  }
  async function salvarLayoutSalaoUI() {
    if (!editando || !rascunhoSalao || salvandoLayoutSalao) return;
    const conf = atualizarFeedbackEdicaoSalao(rascunhoSalao);
    if (conf.size > 0) {
      showToast(`Separe as ${conf.size} peças em vermelho antes de salvar (ou clique em Cancelar).`, 'error', 3600);
      return;
    }
    if (!rascunhoSalaoMudou()) {
      alternarEdicao(false);
      return;
    }
    salvandoLayoutSalao = true;
    atualizarFeedbackEdicaoSalao(rascunhoSalao);
    const r = await pedir('salvarLayoutSalao', { layout: rascunhoSalao, andar: andarParam() });
    salvandoLayoutSalao = false;
    if (r.erro) {
      showToast(r.erro, 'error');
      atualizarFeedbackEdicaoSalao(rascunhoSalao);
      return;
    }
    if (r.estado) e = r.estado;
    else salaVista().layout = clonarLayoutSalao(rascunhoSalao);
    vistaCache = null;
    alternarEdicao(false);
    showToast('Layout do salão salvo!', 'success', 2000);
    desenhar();
  }
  function girarPeca(tipo, i, manterFoco = true) {
    if (!editando || visitando || !rascunhoSalao?.[tipo]?.[i]) return;
    const alvos = selecionadasSalao.size > 1 && selecionadasSalao.has(`${tipo}:${i}`)
      ? [...selecionadasSalao].map(k => { const [t, idx] = k.split(':'); return [t, Number(idx)]; }).filter(([t, idx]) => R.podeGirar(t) && rascunhoSalao?.[t]?.[idx])
      : (R.podeGirar(tipo) ? [[tipo, i]] : []);
    if (!alvos.length) { showToast('Essa peça não gira.'); return; }
    for (const [t, idx] of alvos) {
      const p = R.PECAS[t], [px, py, gRaw = 0] = rascunhoSalao[t][idx];
      const proximo = (R.giroValido(p, gRaw) + 1) % p.giros.length;
      rascunhoSalao[t][idx] = proximo ? [px, py, proximo] : [px, py];
    }
    SOM.girar?.();
    assinaturaSala = ''; desenharCassino();
    sincronizarSelecaoSalaoUI();
    if (manterFoco) raiz.querySelector(`.cassino-obj[data-tipo="${tipo}"][data-i="${i}"]`)?.focus();
  }
  const iniciarCaixaSelSalao = ev => {
    if (!editando || !rascunhoSalao || ev.button !== 0 || arrasto) return;
    if (ev.target.closest('.cassino-obj, button, .ck-elevador, .ck-guardadas, .ck-placa-andar')) return;
    ev.preventDefault();
    const cenaCas = $('.cassino-cena[data-cena="cassino"]');
    if (!cenaCas) return;
    const el = document.createElement('div');
    el.className = 'edicao-caixa-sel';
    cenaCas.append(el);
    const base = ev.shiftKey ? new Set(selecionadasSalao) : new Set();
    if (!ev.shiftKey) { selecionadasSalao.clear(); selecionada = null; sincronizarSelecaoSalaoUI(); }
    caixaSelSalao = { el, cenaEl: cenaCas, x0: ev.clientX, y0: ev.clientY, base, moveu: false };
  };
  $('.cassino-cena[data-cena="cassino"]')?.addEventListener('pointerdown', iniciarCaixaSelSalao);
  $('.cassino-pecas').addEventListener('pointerdown', ev => {
    if (ev.target.closest('.cassino-btn-girar')) { ev.stopPropagation(); return; }
    const o = ev.target.closest('.cassino-obj');
    if (!editando || !rascunhoSalao || ev.button !== 0) return;
    if (!o) return; // chão vazio é tratado pela caixa de seleção
    ev.preventDefault();
    ev.stopPropagation();
    const tipo = o.dataset.tipo, i = Number(o.dataset.i), chave = `${tipo}:${i}`;
    if (ev.shiftKey) {
      selecionarPeca(tipo, i, true);
      return;
    }
    if (!selecionadasSalao.has(chave)) selecionarPeca(tipo, i, false);
    o.focus({ preventScroll: true });
    const [px, py] = rascunhoSalao[tipo][i];
    const caixa = salaEl().getBoundingClientRect(), celula = C * k;
    const grupo = [...selecionadasSalao].map(ch => {
      const [t, idxStr] = ch.split(':'), idx = Number(idxStr);
      const pos = rascunhoSalao[t]?.[idx];
      const el = raiz.querySelector(`.cassino-pecas .cassino-obj[data-tipo="${t}"][data-i="${idx}"]`);
      if (!pos || !el) return null;
      const g = R.giroValido(R.PECAS[t], pos[2] ?? 0);
      const d = R.pecaNoGiro(R.PECAS[t], g);
      return { o: el, tipo: t, i: idx, chave: ch, px: pos[0], py: pos[1], nx: pos[0], ny: pos[1], g, d };
    }).filter(Boolean);
    arrasto = {
      o, tipo, i, px, py,
      dx: (ev.clientX - caixa.left) / celula - px,
      dy: (ev.clientY - caixa.top) / celula - py,
      grupo,
    };
    o.setPointerCapture(ev.pointerId);
    for (const item of grupo) item.o.classList.add('arrastando');
    $('.cassino-jogo')?.classList.add('arrastando-mesa');
  });
  $('.cassino-pecas').addEventListener('click', ev => {
    const btn = ev.target.closest('.cassino-btn-girar');
    if (!btn || !editando) return;
    ev.stopPropagation();
    girarPeca(btn.dataset.girarTipo, Number(btn.dataset.girarI), true);
  });
  $('.cassino-pecas').addEventListener('focusin', ev => {
    if (!editando || selecionadasSalao.size > 1) return;
    const o = ev.target.closest('.cassino-obj');
    if (o) selecionarPeca(o.dataset.tipo, Number(o.dataset.i));
  });
  $('.cassino-pecas').addEventListener('pointermove', ev => {
    if (!arrasto || !rascunhoSalao) return;
    const s = R.sala(salaVista());
    const caixa = salaEl().getBoundingClientRect(), celula = C * k;
    const rawX = Math.round((ev.clientX - caixa.left) / celula - arrasto.dx);
    const rawY = Math.round((ev.clientY - caixa.top) / celula - arrasto.dy);
    let ddx = rawX - arrasto.px, ddy = rawY - arrasto.py;
    // Limita o deslocamento do grupo inteiro para nenhuma peça sair da sala nem deformar a formação
    for (const item of arrasto.grupo) {
      ddx = Math.max(-item.px, Math.min(s.w - item.d.w - item.px, ddx));
      ddy = Math.max(R.PAREDE - item.py, Math.min(s.h - item.d.h - item.py, ddy));
    }
    const alvo = `${ddx},${ddy}`;
    if (alvo !== arrasto.previa) {
      arrasto.previa = alvo;
      for (const item of arrasto.grupo) {
        item.nx = item.px + ddx;
        item.ny = item.py + ddy;
        item.o.style.setProperty('--x', item.nx);
        item.o.style.setProperty('--y', item.ny);
        item.o.style.zIndex = 100000;
        rascunhoSalao[item.tipo][item.i] = item.g ? [item.nx, item.ny, item.g] : [item.nx, item.ny];
      }
      const conf = atualizarFeedbackEdicaoSalao(rascunhoSalao);
      for (const item of arrasto.grupo) item.o.classList.toggle('nao-cabe', conf.has(item.chave));
      clickerUI.previaLugar(rascunhoSalao);
    }
  });
  const soltar = () => {
    if (!arrasto) return;
    const a = arrasto; arrasto = null;
    for (const item of a.grupo) {
      item.o.classList.remove('arrastando', 'nao-cabe');
      if (rascunhoSalao?.[item.tipo]?.[item.i]) {
        rascunhoSalao[item.tipo][item.i] = item.g ? [item.nx, item.ny, item.g] : [item.nx, item.ny];
      }
    }
    $('.cassino-jogo')?.classList.remove('arrastando-mesa');
    assinaturaSala = ''; desenharCassino();
    sincronizarSelecaoSalaoUI();
  };
  $('.cassino-pecas').addEventListener('pointerup', soltar);
  $('.cassino-pecas').addEventListener('pointercancel', soltar);
  $('.cassino-pecas').addEventListener('keydown', ev => {
    const o = ev.target.closest('.cassino-obj');
    if (!editando || !rascunhoSalao || !o) return;
    if (ev.key === 'Escape') {
      ev.preventDefault();
      if (selecionadasSalao.size > 1) { selecionarPeca(null); return; }
      alternarEdicao(false);
      return;
    }
    if ((ev.key === 'r' || ev.key === 'R') && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      ev.preventDefault();
      girarPeca(o.dataset.tipo, Number(o.dataset.i), true);
      return;
    }
    const seta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (!seta) return;
    ev.preventDefault();
    const tipo = o.dataset.tipo, i = Number(o.dataset.i), s = R.sala(salaVista());
    const chaves = selecionadasSalao.size > 0 && selecionadasSalao.has(`${tipo}:${i}`) ? [...selecionadasSalao] : [`${tipo}:${i}`];
    let ddx = seta[0], ddy = seta[1];
    const itens = chaves.map(ch => {
      const [t, idxStr] = ch.split(':'), idx = Number(idxStr), pos = rascunhoSalao[t]?.[idx];
      if (!pos) return null;
      const g = R.giroValido(R.PECAS[t], pos[2] ?? 0), d = R.pecaNoGiro(R.PECAS[t], g);
      ddx = Math.max(-pos[0], Math.min(s.w - d.w - pos[0], ddx));
      ddy = Math.max(R.PAREDE - pos[1], Math.min(s.h - d.h - pos[1], ddy));
      return { t, idx, px: pos[0], py: pos[1], g };
    }).filter(Boolean);
    for (const it of itens) {
      const nx = it.px + ddx, ny = it.py + ddy;
      rascunhoSalao[it.t][it.idx] = it.g ? [nx, ny, it.g] : [nx, ny];
    }
    assinaturaSala = ''; desenharCassino();
    sincronizarSelecaoSalaoUI();
    raiz.querySelector(`.cassino-obj[data-tipo="${tipo}"][data-i="${i}"]`)?.focus();
  });

  // ---------- Fazenda em grade ----------
  // Mesma grade de células de 8 px do salão (64×44 = 512×352 px da arte). Só o celeiro e os
  // canteiros vêm de padrão; moinho, padaria, laticínio, galinheiro e curral são construídos
  // e móveis no modo "Editar fazenda". Sem bordas verdes em volta da cena.
  const terrenoAtual = (x = vendo()) => R.terrenoFazenda(x);
  const fazDim = (x = vendo()) => { const t = terrenoAtual(x); return { w: t.w * C, h: t.h * C }; };
  const posSlotBloco = (pos, slot) => ({
    x: pos[0] * C + 7 + (slot % 5) * 23,
    y: pos[1] * C + 6 + Math.floor(slot / 5) * 34,
  });
  const CANT = (i, x = vendo()) => {
    const conj = x ? R.conjuntosCanteiros(x) : null;
    if (conj) {
      for (let b = 0; b < conj.blocos.length; b++) {
        const slot = conj.blocos[b].indexOf(i);
        if (slot >= 0) {
          const pos = x.fazendaLayout?.campo?.[b] || [1 + b * 17, 4];
          return posSlotBloco(pos, slot);
        }
      }
    }
    return { x: 14 + (i % 5) * 23, y: 38 + Math.floor(i / 5) * 34 };
  };
  // Abre vendo a fazenda inteira (100%); dá pra afastar até 50% e aproximar até 3.4×.
  const ZOOM_FAZ_MIN = 1, ZOOM_FAZ_LONGE = 0.5, ZOOM_FAZ_MAX = 3.4;
  // Em tela de celular (<560px) abre mais perto: cada canteiro com uns 44 px, do tamanho do dedo; no desktop abre inteira.
  const deitado = matchMedia('(max-height: 540px) and (pointer: coarse)');
  const zoomPadraoFaz = () => $('.cassino-cena[data-cena="roca"]').clientWidth < 560 || deitado.matches ? Math.max(1.35, Math.min(ZOOM_FAZ_MAX, 44 / (23 * kFaz))) : ZOOM_FAZ_MIN;
  const resetarCameraFaz = () => { zoomFaz = zoomPadraoFaz(); panFaz = zoomFaz > 1.01 ? { x: Infinity, y: Infinity } : { x: 0, y: 0 }; };
  let kFaz = 2, zoomFaz = 0, panFaz = { x: 0, y: 0 }, camAntesEdicaoFaz = null, arrastoPanFaz = null, assinaturaFaz = '', editandoFaz = false, rascunhoFaz = null, salvandoLayoutFaz = false, arrastoFaz = null, construcaoAberta = null, abaBarraca = 'barraca', abaCeleiro = 'colheita';
  // A câmera fica como a pessoa deixou, trocando de aba ou fechando o app (neste aparelho).
  const CHAVE_CAMERA_FAZ = 'teletela-fazenda-camera';
  let camSalvaFaz = null, guardarCamFaz = 0;
  try { camSalvaFaz = JSON.parse(localStorage.getItem(CHAVE_CAMERA_FAZ)); } catch {}
  function guardarCameraFaz() {
    clearTimeout(guardarCamFaz);
    guardarCamFaz = setTimeout(() => {
      if (editandoFaz) return;
      try { localStorage.setItem(CHAVE_CAMERA_FAZ, JSON.stringify({ zoom: zoomFaz, ...panFaz })); } catch {}
    }, 300);
  }
  // virou o celular: o zoom de antes não serve pro outro formato
  deitado.addEventListener('change', () => { zoomFaz = 0; camSalvaFaz = null; agendarMedir(); });
  // O Editar abre em 100% e, ao sair (salvando, cancelando ou trocando de aba), devolve a câmera de antes.
  function devolverCameraFaz() {
    zoomFaz = camAntesEdicaoFaz?.zoom || 0;
    panFaz = camAntesEdicaoFaz ? { x: camAntesEdicaoFaz.x, y: camAntesEdicaoFaz.y } : { x: 0, y: Infinity };
    camAntesEdicaoFaz = null;
  }
  function aplicarCameraFaz(arredonda = true) {
    const el = fazEl(), cenaEl = $('.cassino-cena[data-cena="roca"]');
    if (!el || !cenaEl) return;
    if (!zoomFaz) {
      resetarCameraFaz();
      if (camSalvaFaz && [camSalvaFaz.zoom, camSalvaFaz.x, camSalvaFaz.y].every(Number.isFinite)) { zoomFaz = camSalvaFaz.zoom; panFaz = { x: camSalvaFaz.x, y: camSalvaFaz.y }; }
      camSalvaFaz = null;
    }
    const minZ = ZOOM_FAZ_LONGE;
    zoomFaz = Math.max(minZ, Math.min(ZOOM_FAZ_MAX, arredonda ? Math.round(zoomFaz * 100) / 100 : zoomFaz)); // na pinça o passo é menor que 1%
    const f = fazDim();
    const kEf = kFaz * zoomFaz;
    const fw = f.w * kEf, fh = f.h * kEf;
    const W = cenaEl.clientWidth, H = cenaEl.clientHeight;
    const maxX = Math.max(0, (fw - W) / 2);
    const maxY = Math.max(0, (fh - H) / 2);
    panFaz.x = Math.max(-maxX, Math.min(maxX, panFaz.x));
    panFaz.y = Math.max(-maxY, Math.min(maxY, panFaz.y));
    el.style.setProperty('--k', String(kFaz));
    el.style.setProperty('--zoom-faz', String(zoomFaz));
    el.style.setProperty('--pan-x', `${Math.round(panFaz.x)}px`);
    el.style.setProperty('--pan-y', `${Math.round(panFaz.y)}px`);
    // Alinha o fundo externo (pinheiros e grama) à escala e posição exatas da fazenda
    const ox = (W - fw) / 2 + panFaz.x;
    const oy = (H - fh) / 2 + panFaz.y;
    cenaEl.style.setProperty('--k', String(kEf));
    cenaEl.style.setProperty('--ox', `${Math.round(ox)}px`);
    cenaEl.style.setProperty('--oy', `${Math.round(oy)}px`);
    cenaEl.classList.toggle('com-zoom', maxX > 1 || maxY > 1);
    cenaEl.classList.toggle('afastada', zoomFaz < 0.99);
    const pctRel = editandoFaz && Math.abs(zoomFaz - 1) < 0.01 ? 'Geral' : `${Math.round((zoomFaz / zoomPadraoFaz()) * 100)}%`;
    const val = $('.cassino-zoom-faz .zoom-val');
    if (val) val.textContent = pctRel;
    const zAlvo = editandoFaz ? 1 : zoomPadraoFaz();
    const rst = $('.cassino-zoom-faz .zoom-reset');
    if (rst) rst.hidden = Math.abs(zoomFaz - zAlvo) < 0.02 && Math.abs(panFaz.x - (zAlvo > 1.01 ? maxX : 0)) < 4 && (zAlvo > 1.01 ? maxY - panFaz.y < 4 : Math.abs(panFaz.y) < 4);
  }
  function clonarLayoutFaz(l) {
    const out = {};
    for (const [k, v] of Object.entries(l || {})) if (Array.isArray(v)) out[k] = v.map(p => [p[0], p[1]]);
    return out;
  }
  const layoutFazAtivo = x => (editandoFaz && !visitando && rascunhoFaz) ? rascunhoFaz : (x?.fazendaLayout || {});
  function limitarPosFaz(x, tipo, nx, ny) {
    const p = R.PECAS_FAZENDA[tipo], ter = terrenoAtual(x);
    if (!p) return [nx, ny];
    return [
      Math.max(0, Math.min(ter.w - p.w, nx)),
      Math.max(ter.topo, Math.min(ter.h - p.h, ny)),
    ];
  }
  const rascunhoFazMudou = () => Boolean(rascunhoFaz && JSON.stringify(rascunhoFaz) !== JSON.stringify(e?.fazendaLayout || {}));
  let selecionandoCanteiros = false, arrastoSel = null, ignorarClickCant = false;
  const canteirosSel = new Set();
  let sementeNaMao = null, arrastandoPlantio = false;
  const plantadosNoArrasto = new Set();
  function desenharSementeNaMao(x = e) {
    const bar = $('.cassino-semente-mao');
    const faz = fazEl();
    if (!bar) return;
    if (!sementeNaMao || visitando || editandoFaz || cena !== 'roca' || !x?.culturas?.[sementeNaMao]) {
      sementeNaMao = null;
      bar.hidden = true;
      faz?.classList.remove('plantando-mao');
      return;
    }
    const vazios = (x.canteiros || []).filter(c => !c).length;
    if (!vazios) {
      sementeNaMao = null;
      bar.hidden = true;
      faz?.classList.remove('plantando-mao');
      return;
    }
    const cu = R.CULTURAS[sementeNaMao];
    const liberadas = Object.keys(R.CULTURAS).filter(k => x.culturas?.[k]);
    const tAgora = agora();
    bar.hidden = false;
    faz?.classList.add('plantando-mao');
    const slots = liberadas.map((k, idx) => {
      const c = R.CULTURAS[k];
      const est = Math.floor(x.estoque?.[k] || 0);
      const ativa = k === sementeNaMao;
      const tempoTxt = fmtTempo(R.tempoCultura(x, k, tAgora));
      return `<button type="button" class="semente-hotbar-slot${ativa ? ' ativo' : ''}" data-escolher-semente-mao="${k}" aria-label="${c.nome}" aria-pressed="${ativa}" title="${c.nome} (${tempoTxt}) · No celeiro: ${est}${idx < 9 ? ` · Tecla ${idx + 1}` : ''}">`
        + (idx < 9 ? `<kbd>${idx + 1}</kbd>` : '')
        + `<span class="semente-mao-ic" style="${iconePlanta(k)}"></span>`
        + `<span class="semente-slot-info"><b>${c.nome}</b><small>${tempoTxt}<span class="semente-slot-qtd"> · ${est}</span></small></span>`
        + `</button>`;
    }).join('');
    por(bar, `<div class="semente-hotbar-lista" role="group" aria-label="Trocar semente na mão">${slots}</div>`
      + `<span class="semente-mao-acoes">`
      + `<button type="button" class="cassino-botao pequeno verde" data-plantar-mao-vazios title="Plantar ${cu.nome} nos ${vazios} canteiros vazios">Plantar todos (${vazios})</button>`
      + `<button type="button" class="cassino-botao pequeno" data-soltar-semente aria-label="Soltar semente" title="Soltar semente (Esc ou botão direito)">✕</button>`
      + `</span>`);
  }
  function setSementeNaMao(cultura) {
    sementeNaMao = (cultura && e?.culturas?.[cultura] && !visitando && !editandoFaz) ? cultura : null;
    desenharSementeNaMao(e);
  }
  const ABAS_CELEIRO = [
    { id: 'colheita', nome: 'Colheita' },
    { id: 'despensa', nome: 'Despensa' },
    { id: 'materiais', nome: 'Materiais' },
  ];
  const ABAS_BARRACA = [
    { id: 'barraca', nome: 'Barraquinha' },
    { id: 'balcao', nome: 'Balcão' },
    { id: 'encomendas', nome: 'Carga (!)' },
    { id: 'banquete', nome: 'Banquete ★' },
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
    const f = fazDim();
    const novo = escalaQueCabe(larg, alt, f.w, f.h, 6);
    if (novo !== kFaz) { kFaz = novo; for (const b of bichos) colocarBicho(b); }
    fazEl().style.setProperty('--k', kFaz);
    aplicarCameraFaz();
  }

  // Arte própria de cada estação (scripts/arte-estacoes.py). Era um filtro que girava a cor de tudo.
  const EST = VA + 'estacoes/', ESTC = 'cassino/estacoes/';
  const estacaoDe = x => (Object.hasOwn(R.TEMAS_FAZENDA, x.fazendaTema || '') ? x.fazendaTema : 'primavera');
  const COM_NEVE = /^(celeiro|moinho|padaria|feno|feno-pequeno|lenha|caixa-venda|caixote|cerca-fundo|cerca-frente|arvore|arvore-laranja|arvore-rosa|fab_\w+|barraquinha_base|correio|colmeia|cerca_(mad|tro|dou)_\d+_\w+|decor_(flores|espantalho|barris|banco|poco))$/;
  const nevar = html => html.replace(/src="(cassino(?:-local\/fazenda)?)\/([\w-]+)\.png"/g, (tudo, pasta, nome) => (COM_NEVE.test(nome) ? `src="${pasta}/estacoes/${nome}-neve.png"` : tudo));
  // [arquivo, largura, altura] de cada lugar do campo, na ordem de LUGARES_CAMPO
  const flora = (nome, pasta = VA) => [`${pasta}${nome}.png`, ...TAM_FLOR[nome]];
  const tufoDe = est => [`${EST}tufo-${est}.png`, 16, 16];
  const GIRASSOL = [ESTC + 'girassol.png', 11, 19], ABOBORA = [ESTC + 'abobora.png', 16, 14], MONTE = [ESTC + 'folhas.png', 24, 11], PEDRA = [ESTC + 'pedra.png', 20, 13];
  const CAMPO_EST = {
    primavera: [flora('flor-amarela'), flora('flor-branca'), flora('flor-rosa'), flora('flor-vermelha'), flora('tufo'), flora('tufo'), flora('tufo')],
    verao: [GIRASSOL, flora('flor-branca'), GIRASSOL, flora('flor-amarela'), tufoDe('verao'), GIRASSOL, tufoDe('verao')],
    outono: [MONTE, ABOBORA, MONTE, ABOBORA, tufoDe('outono'), MONTE, ABOBORA],
    inverno: [PEDRA, tufoDe('inverno'), [ESTC + 'boneco.png', 26, 30], tufoDe('inverno'), tufoDe('inverno'), PEDRA, tufoDe('inverno')],
  };
  const LUGARES_CAMPO = [[258, 126], [142, 294], [248, 274], [66, 134], [206, 136], [36, 286], [432, 294], [372, 206], [540, 150], [610, 330], [500, 372], [96, 214], [690, 210], [330, 420], [720, 430]];

  function fundoFazenda(x) {
    let h = '';
    const f = fazDim(x), est = estacaoDe(x);
    // pinheiros no fundo (a copa sai pra cima da cena)
    for (let fx = -10, n = 0; fx < f.w; fx += 22, n++) h += imgFaz(est === 'primavera' ? 'pinheiro' : `estacoes/pinheiro-${est}-${n % 3 === 1 ? 'b' : 'a'}`, fx, -22 + (fx % 3) * 2, 32, 47);
    // enfeites do campo: ficam no chão e só onde não tem construção (senão sobrava meia flor atrás da cerca)
    const ocupado = [];
    for (const [tipo, lista] of Object.entries(layoutFazAtivo(x) || {})) {
      const p = R.PECAS_FAZENDA[tipo];
      if (p && Array.isArray(lista)) for (const [cx, cy] of lista) ocupado.push([cx * C - 6, Math.min(cy * C, (cy + p.h) * C - p.px[1]) - 4, (cx + p.w) * C + 6, (cy + p.h) * C + 6]);
    }
    LUGARES_CAMPO.forEach(([fx, fy], i) => {
      let [src, w, alt] = CAMPO_EST[est][i % 7];
      if (i >= 7 && src.endsWith('boneco.png')) [src, w, alt] = PEDRA; // um boneco de neve só
      if (fx + w > f.w || fy + alt > f.h || ocupado.some(([a, b, c, d]) => fx < c && fx + w > a && fy < d && fy + alt > b)) return;
      h += `<img class="faz-img" src="${src}" alt="" style="--fx:${fx};--fy:${fy};--fw:${w};--fh:${alt}">`;
    });
    return h;
  }

  function htmlPecaFazenda(x, tipo, i, [px, py]) {
    const p = R.PECAS_FAZENDA[tipo], est = estacaoDe(x);
    const ehCercado = tipo === 'galinheiro' || tipo === 'curral' || tipo === 'chiqueiro' || tipo === 'pomar';
    const z = tipo === 'campo' ? 2 : ehCercado ? py * C : (py + p.h) * C;
    let dentro = '';
    const [pw, ph] = p.px;
    const prop = (nome, fx, fy, fw = 16, fh = 16) => `<img class="faz-img" src="cassino/prop_${nome}.png" alt="" style="--fx:${fx};--fy:${fy};--fw:${fw};--fh:${fh}">`;
    const estiloCerca = (bTipo, nv) => (nv >= 2 ? 'tro' : 'mad');
    const bTipoCerc = { galinheiro: 'galinha', curral: 'vaca', apiario: 'abelha', chiqueiro: 'porco' }[tipo];
    const stCerc = bTipoCerc ? estiloCerca(bTipoCerc, R.nivelCercado(x, bTipoCerc)) : null;
    const srcCercaFundo = stCerc ? `cassino/cerca_${stCerc}_${pw}_fundo.png` : '';
    const srcCercaFrente = stCerc ? `cassino/cerca_${stCerc}_${pw}_frente.png` : `${VA}cerca-frente.png`;
    if (tipo === 'campo') {
      if (est !== 'primavera') dentro = '<span class="faz-terra" aria-hidden="true"></span>'; // sem ela o chão aparecia nas emendas
      // Bloco móvel de terra arada (8×5 tiles = 128×80 px) com a mesma arte 9-slice do campo original
      for (let ty = 0; ty < 5; ty++) for (let tx = 0; tx < 8; tx++) {
        const col = tx === 0 ? 0 : tx === 7 ? 2 : 1, lin = ty === 0 ? 1 : ty === 4 ? 3 : 2;
        // folha só com a terra (48×48) nas outras estações; a beirada deixa ver o chão de baixo
        dentro += est === 'primavera' ? tile(CD, col, lin, tx * 16, ty * 16, 'chao')
          : tile(`${EST}campo-${est}.png`, col, lin - 1, tx * 16, ty * 16, 'chao').replace('style="', 'style="--sw:48;--sh:48;');
      }
    } else if (tipo === 'galinheiro') {
      const nvG = R.nivelCercado(x, 'galinha');
      const cocho = nvG >= 3 ? prop('cocho_pedra', 80, 15, 32, 16)
        : nvG >= 1 ? prop('cocho_agua', 80, 15, 32, 16)
        : prop('cocho_mad', 80, 15, 32, 16);
      dentro = `<img class="faz-sprite" src="${srcCercaFundo}" alt="">`
        + cocho
        + prop('feno', 16, 15)
        + (nvG >= 1 ? prop('saco', 34, 15) : '')
        + (nvG >= 2 ? prop('girassol', 16, 31) : '')
        + (nvG >= 4 ? prop('barril', 52, 15) + prop('girassol', 94, 31) : '')
        + `<img class="faz-sprite faz-cerca-frente-edit" src="${srcCercaFrente}" alt="">`
        + imgFaz('placa-galinha', pw - 18, ph - 17, 14, 13, 'faz-placa faz-cerca-placa-edit');
    } else if (tipo === 'curral') {
      const nvV = R.nivelCercado(x, 'vaca');
      const cochoDir = nvV >= 1 ? prop('cocho_agua', 128, 15, 32, 16) : prop('cocho_mad', 128, 15, 32, 16);
      const cochoEsq = nvV >= 3 ? prop('cocho_pedra', 16, 15, 32, 16)
        : nvV >= 2 ? prop('cocho_mad', 16, 15, 32, 16)
        : prop('feno', 16, 15);
      dentro = `<img class="faz-sprite" src="${srcCercaFundo}" alt="">`
        + cochoEsq + cochoDir
        + (nvV >= 1 ? prop('balde_leite', 108, 15) : '')
        + (nvV >= 2 ? prop('feno', 52, 15) : '')
        + (nvV >= 4 ? prop('barril', 72, 15) + prop('girassol', 16, 39) : '')
        + `<img class="faz-sprite faz-cerca-frente-edit" src="${srcCercaFrente}" alt="">`
        + imgFaz('placa-vaca', pw - 18, ph - 17, 14, 13, 'faz-placa faz-cerca-placa-edit');
    } else if (tipo === 'apiario') {
      const n = Math.max(1, x.bichos?.abelha?.length || 1);
      const nvA = R.nivelCercado(x, 'abelha');
      const largColm = n * 18 - 2;
      const x0Colm = Math.round((pw - largColm) / 2);
      dentro = Array.from({ length: n }, (_, k) => `<img class="faz-img" src="cassino/colmeia.png" alt="" style="--fx:${x0Colm + k * 18};--fy:12;--fw:16;--fh:16">`).join('')
        + imgFaz('flor-amarela', 12, 34, 11, 11)
        + imgFaz('flor-rosa', 30, 38, 12, 11)
        + imgFaz('flor-branca', 62, 36, 12, 12)
        + (nvA >= 1 ? prop('girassol', 6, 26) : '')
        + (nvA >= 2 ? prop('arbusto', 74, 28) : '')
        + (nvA >= 3 ? prop('barril', 44, 34) : '')
        + (nvA >= 4 ? prop('girassol', 24, 30) + prop('girassol', 60, 26) : '')
        + imgFaz('placa-mel', pw - 18, ph - 17, 14, 13, 'faz-placa');
    } else if (tipo === 'chiqueiro') {
      const nvP = R.nivelCercado(x, 'porco');
      const cochoP = nvP >= 3 ? prop('cocho_pedra', 80, 15, 32, 16)
        : nvP >= 1 ? prop('cocho_agua', 80, 15, 32, 16)
        : prop('cocho_mad', 80, 15, 32, 16);
      dentro = `<img class="faz-sprite" src="${srcCercaFundo}" alt="">`
        + cochoP + prop('feno', 16, 15)
        + (nvP >= 1 ? prop('cogumelo', 16, 31) : '')
        + (nvP >= 2 ? prop('saco', 34, 15) + prop('cogumelo', 94, 31) : '')
        + (nvP >= 4 ? prop('barril', 52, 15) + prop('arbusto', 36, 31) : '')
        + `<img class="faz-sprite faz-cerca-frente-edit" src="${srcCercaFrente}" alt="">`
        + imgFaz('placa-trufa', pw - 18, ph - 17, 14, 13, 'faz-placa faz-cerca-placa-edit');
    } else if (tipo === 'pomar') {
      const arvs = x.arvores || [], tAgora = agora();
      const sprites = arvs.map((a, idx) => {
        const spr = a.tipo === 'laranjeira' ? 'arvore-laranja' : a.tipo === 'parreira' ? 'arvore-rosa' : 'arvore';
        const ax = 7 + (idx % 3) * 33, ay = idx < 3 ? 0 : 18;
        const pronta = R.arvorePronta(a, tAgora);
        const cls = ['pomar-arv', `arv-${a.tipo}`, a.murcha ? 'murcha' : pronta ? 'pronta' : 'crescendo', a.revivida ? 'revivida' : '', a.murcha && a.ajuda ? 'ajuda' : ''].filter(Boolean).join(' ');
        return `<span class="${cls}" data-arv-i="${idx}" style="--fx:${ax};--fy:${ay};--fw:30;--fh:38;--d:${(idx * 0.45).toFixed(2)}s;z-index:${idx < 3 ? 1 : 2}">`
          + `<span class="pomar-sombra" aria-hidden="true"></span>`
          + `<img src="${VA}${spr}.png" alt="" draggable="false">`
          + `<span class="pomar-frutos" aria-hidden="true"><i></i><i></i><i></i></span>`
          + `<span class="pomar-ajuda" aria-hidden="true">!</span>`
          + `</span>`;
      }).join('');
      dentro = `<img class="faz-sprite" src="${VA}cerca-fundo.png" alt="">${sprites}<img class="faz-sprite faz-cerca-frente-edit" src="${VA}cerca-frente.png" alt="">`;
    } else if (tipo === 'correio') {
      dentro = '<img class="faz-sprite" src="cassino/correio.png" alt="">';
    } else if (tipo === 'barraquinha') {
      const ofertas = (x.barraca || []).map((o, vaga) => o ? { ...o, vaga } : null).filter(Boolean);
      const tNow = agora();
      const destVaga = x.barracaDestaque && (tNow - x.barracaDestaque.em < R.BARRACA.destaqueDura) ? x.barracaDestaque.vaga : -1;
      const n = ofertas.length;
      const duasPrateleiras = n >= 5;
      const posicoesFila = (qtd, tam, y, z) => {
        const area = 44; // largura interna entre os postes (x = 10..54)
        const passo = qtd > 1 ? Math.min(tam + 4, (area - tam) / (qtd - 1)) : 0;
        const largTotal = tam + passo * (qtd - 1);
        const x0 = 10 + (area - largTotal) / 2;
        return Array.from({ length: qtd }, (_, idx) => ({ x: x0 + idx * passo, y, tam, z }));
      };
      let slots = [];
      if (!duasPrateleiras) {
        const tam = n <= 3 ? 12 : 10;
        slots = posicoesFila(n, tam, 34 - tam, 2);
      } else {
        const nCima = Math.ceil(n / 2);
        const nBaixo = n - nCima;
        slots = [
          ...posicoesFila(nCima, 9, 18, 1),
          ...posicoesFila(nBaixo, 9, 26, 2),
        ];
      }
      const prateleiraSup = duasPrateleiras ? '<span class="barraca-prateleira-sup" aria-hidden="true"></span>' : '';
      const vitrine = ofertas.map((o, idx) => {
        const sl = slots[idx];
        if (!sl) return '';
        const ehDest = o.vaga === destVaga;
        return `<span class="barraca-vitrine-item${ehDest ? ' destaque' : ''}${duasPrateleiras ? ' compacto' : ''}" style="--fx:${sl.x.toFixed(1)};--fy:${sl.y};--fw:${sl.tam};--fh:${sl.tam};z-index:${sl.z}" title="${R.nomeDe(o.item)} ×${o.qtd} (${fmt(o.preco)} coins)">`
          + `<i class="barraca-vitrine-ic" style="${iconeItem(o.item, 0.8)}"></i>`
          + (!duasPrateleiras ? `<b class="barraca-vitrine-qtd">${o.qtd}</b>` : '')
          + `</span>`;
      }).join('');
      dentro = `<img class="faz-sprite" src="cassino/barraquinha_base.png" alt="">${prateleiraSup}${vitrine}`;
    } else if (tipo === 'decor_cerejeira') {
      dentro = `<img class="faz-sprite" src="${VA}arvore-rosa.png" alt="">`;
    } else if (tipo === 'decor_fogueira' || tipo === 'decor_chafariz') { // 4 quadros lado a lado
      dentro = `<span class="faz-anim" style="background-image:url(cassino/${tipo}.png)"></span>`;
    } else if (p.decor) {
      dentro = `<img class="faz-sprite" src="cassino/${tipo}.png" alt="">`;
    } else if (tipo === 'celeiro') {
      const nvCel = x.niveis.celeiro || 0;
      const maxCel = R.MELHORIAS.celeiro.valores.length - 1;
      dentro = imgFaz('celeiro', 6, -20, 112, 128) + imgFaz('feno', 0, 112, 32, 30);
      if (nvCel >= 2) dentro += imgFaz('feno-pequeno', -12, 126, 16, 16);
      if (nvCel >= 4) dentro += prop('barril', -10, 94);
      if (nvCel >= 6) dentro += imgFaz('flor-amarela', -14, 134, 11, 11) + imgFaz('flor-vermelha', 120, 130, 11, 12);
      if (nvCel >= 8) dentro += imgFaz('feno-pequeno', 116, 98, 16, 16);
      if (nvCel >= maxCel) dentro += `<img class="faz-img faz-emblema" src="cassino/trofeu.png" alt="" style="--fx:54;--fy:18;--fw:16;--fh:16">`;
      for (let k = 0; k < Math.min(4, x.niveis.adubo || 0); k++) dentro += imgFaz('caixote', 36 + (k % 2) * 16, 126 - Math.floor(k / 2) * 13, 16, 16);
      dentro += imgFaz('lenha', 72, 127, 16, 15) + imgFaz('caixa-venda', 92, 117, 26, 25);
    } else {
      const fabCustom = ['laticinio', 'cafeteria', 'confeitaria', 'cozinha'].includes(tipo);
      const srcFab = fabCustom ? `cassino/fab_${tipo}.png` : `${VA}${tipo}.png`;
      dentro = `<img class="faz-sprite" src="${srcFab}" alt="">`;
      if (tipo === 'moinho') {
        const nvM = x.niveis.moinho || 0;
        const maxM = R.MELHORIAS.moinho.valores.length - 1;
        const velPas = ['1.2s', '0.9s', '0.68s', '0.5s'][Math.min(3, nvM)];
        dentro += `<span class="faz-pas${nvM >= maxM ? ' max' : ''}" style="--fx:${p.w * C / 2 - 32};--fy:-16;--vel-pas:${velPas}"></span>`;
        if (nvM >= 1) dentro += imgFaz('caixote', -12, p.h * C - 16, 16, 16);
        if (nvM >= 2) dentro += imgFaz('feno-pequeno', p.w * C - 4, p.h * C - 16, 16, 16);
        if (nvM >= maxM) dentro += prop('barril', -12, p.h * C - 32);
      }
      if (R.FABRICAS[tipo]) dentro += '<span class="faz-vapor" aria-hidden="true"><i></i><i></i><i></i></span>';
      const placa = { padaria: 'placa-pao', laticinio: 'placa-leite', cafeteria: 'placa-cafe', confeitaria: 'placa-bolo', cozinha: 'placa-pizza' }[tipo];
      const fbPlaca = { cafeteria: 'coffee_espresso', confeitaria: 'cake_strawberry', cozinha: 'food_pizza' }[tipo];
      if (placa) dentro += `<img class="faz-img faz-placa" src="${VA}${placa}.png"${fbPlaca ? ` onerror="this.onerror=null;this.src='cassino/${fbPlaca}.png'"` : ''} alt="" style="--fx:${p.w * C - 16};--fy:${p.h * C - 14};--fw:16;--fh:15">`;
    }
    const placaCerc = { galinheiro: 'placa-galinha', curral: 'placa-vaca', apiario: 'placa-mel', chiqueiro: 'placa-trufa' }[tipo];
    const frente = ehCercado
      ? `<img class="faz-cerca-frente" src="${srcCercaFrente}" alt="" style="--x:${px};--y:${py};--pw:${p.px[0]};--ph:${p.px[1]};z-index:${(py + p.h) * C}">`
        + (placaCerc ? `<img class="faz-cerca-placa" src="${VA}${placaCerc}.png" alt="" style="--fx:${px * C + pw - 18};--fy:${py * C + ph - 17};--fw:14;--fh:13;z-index:${(py + p.h) * C + 1}">` : '')
      : '';
    return `<div class="faz-obj obj-${tipo}${ehCercado ? ' faz-cercado-obj' : ''}${p.decor ? ' faz-decor' : ''}" data-faz-tipo="${tipo}" data-faz-i="${i}"${p.decor ? '' : ' role="button" tabindex="0"'} aria-label="${p.nome}"`
      + ` style="--x:${px};--y:${py};--w:${p.w};--h:${p.h};--pw:${p.px[0]};--ph:${p.px[1]};z-index:${z}">${est === 'inverno' ? nevar(dentro) : dentro}</div>${est === 'inverno' ? nevar(frente) : frente}`;
  }

  function desenharPecasFazenda(x) {
    const lay = layoutFazAtivo(x);
    let h = terrenoAtual(x).fixos.map(f => `<div class="faz-fixo" style="--x:${f.x};--y:${f.y};--w:${f.w};--h:${f.h}"></div>`).join('');
    for (const [tipo, lista] of Object.entries(lay || {})) {
      if (!R.PECAS_FAZENDA[tipo] || !Array.isArray(lista)) continue;
      lista.forEach((pos, i) => { h += htmlPecaFazenda(x, tipo, i, pos); });
    }
    $('.cassino-fazenda-pecas').innerHTML = h;
    if (editandoFaz && !visitando) atualizarFeedbackEdicaoFaz(lay);
  }

  // A camada fica na cena, e não na fazenda: com o terreno menor que a tela, a neve caía só num quadrado.
  function atualizarClimaFazenda(el, estacao) {
    let camada = el.querySelector('.cassino-fazenda-clima');
    if (estacao !== 'outono' && estacao !== 'inverno') {
      if (camada) camada.remove();
      return;
    }
    if (!camada) {
      camada = document.createElement('div');
      camada.className = 'cassino-fazenda-clima';
      camada.setAttribute('aria-hidden', 'true');
      el.append(camada);
    }
    if (camada.dataset.estacao === estacao) return;
    camada.dataset.estacao = estacao;
    const qtd = estacao === 'outono' ? 20 : 44;
    let h = '';
    for (let i = 0; i < qtd; i++) {
      // Distribuição determinística variada (sem parecer grade repetida)
      const x = ((i * 37 + 11) % 94) + 3;
      const dur = estacao === 'outono' ? 7.5 + (i % 5) * 1.4 : 6.5 + (i % 6) * 1.3;
      const delay = -((i * 1.73) % dur);
      const sway = (i % 2 ? 1 : -1) * (14 + (i % 4) * 9);
      h += `<i class="clima-p ${estacao}" style="--x:${x}%;--dur:${dur.toFixed(1)}s;--del:${delay.toFixed(2)}s;--sway:${sway}px;--n:${i % 3}"></i>`;
    }
    camada.innerHTML = h;
  }
  function desenharRoca() {
    const x = vendo(), t = agora();
    if (!x) return; // abrir outro jogo antes de chegarem os dados do cassino passa por aqui
    ajustarLadoFaz(); // entrar e sair do Editar também passa por aqui
    const el = fazEl(), ter = terrenoAtual(x);
    el.style.setProperty('--fw-grid', ter.w);
    el.style.setProperty('--fh-grid', ter.h);
    const estacao = estacaoDe(x), cenaFaz = $('.cassino-cena[data-cena="roca"]');
    cenaFaz.dataset.estacao = estacao;
    atualizarClimaFazenda(cenaFaz, estacao);
    el.classList.toggle('editando', editandoFaz && !visitando);
    el.classList.toggle('visitando', Boolean(visitando));
    el.classList.toggle('turbo', Boolean(x.turboAte && x.turboAte > t));
    const btnEditarFaz = $('.cassino-editar-faz');
    if (btnEditarFaz) {
      btnEditarFaz.hidden = cena !== 'roca' || Boolean(visitando) || !R.retangulosFazenda(x).length;
      {
        // só o texto: trocar o botão inteiro apagava o ícone
        const txt = btnEditarFaz.querySelector('span') || btnEditarFaz;
        txt.textContent = editandoFaz ? 'Salvar layout' : 'Editar';
        btnEditarFaz.setAttribute('aria-label', editandoFaz ? 'Salvar layout da fazenda' : 'Editar fazenda');
      }
      btnEditarFaz.classList.toggle('ouro', editandoFaz);
    }
    $('.cassino-dica-edicao-faz').hidden = !editandoFaz || Boolean(visitando);

    const layAtivo = layoutFazAtivo(x);
    const barracaSig = (x.barraca || []).map(o => o ? `${o.item}:${o.qtd}` : '').join(',') + ':' + (x.barracaDestaque?.vaga ?? '');
    const nova = `${visitando?.chave}|${estacao}|${x.niveis.terreno}|${x.canteiros.length}|${x.niveis.adubo}|${x.niveis.celeiro}|${x.niveis.moinho}|${JSON.stringify(x.cercados || {})}|${R.ministroAtivo(x, t) ? 1 : 0}|${x.niveis.despenseiro}|${x.bichos?.galinha?.length}|${x.bichos?.vaca?.length}|${x.bichos?.abelha?.length}|${x.bichos?.porco?.length}|${(x.arvores || []).map(a => a.tipo + (a.murcha ? 'm' : '')).join(',')}|${JSON.stringify(x.fazendaDecor || {})}|${barracaSig}|${x.niveis.fazendeiro > 0 ? 1 : 0}|${x.niveis.tratador}|${Object.keys(x.especialistas || {}).sort().join(',')}|${JSON.stringify(layAtivo)}|${editandoFaz}`;
    if (nova !== assinaturaFaz && !arrastoFaz) {
      assinaturaFaz = nova;
      $('.cassino-fazenda-fundo').innerHTML = fundoFazenda(x);
      desenharPecasFazenda(x);
      montarBichos(x);
      medirFazenda();
    } else if (editandoFaz && !visitando && !arrastoFaz) {
      atualizarFeedbackEdicaoFaz(layAtivo);
    }
    const chave = visitando?.chave ?? 'eu';
    if (plantios.chave !== chave) {
      plantios = { chave, de: [], bichos: {}, bichosProntos: {}, fabsProntos: {} };
      filaFazendeiro = []; filaTratador = [];
      visualCanteiro.clear();
    }
    const agoraPerf = performance.now();
    const animandoAgora = fazendaVisivel() && ultimoTickFazenda > 0 && (agoraPerf - ultimoTickFazenda) < 1500;
    const temFazendeiro = x.niveis.fazendeiro > 0;
    x.canteiros.forEach((c, i) => {
      const antes = plantios.de[i];
      if (animandoAgora) {
        if (antes && (!c || antes.plantado !== c.plantado)) {
          const manual = (colhidosManual.get(i) || 0) > agoraPerf;
          if (temFazendeiro && !manual && c) {
            // Congela visualmente como maduro até o fazendeiro chegar e dar a enxada (máx 7s),
            // sem atrasar o cronômetro real do novo plantio!
            visualCanteiro.set(i, { cultura: antes.cultura, ate: agoraPerf + 7000 });
          }
          if (temFazendeiro) enfileirarFazendeiro('colher', i, antes.cultura);
        } else if (!antes && c) {
          if (temFazendeiro) enfileirarFazendeiro('plantar', i, c.cultura);
          marcarPopCanteiro(i, 'pop-plantar');
          const pt = CANT(i);
          particulasFazenda(pt.x + 11, pt.y + 12, 'terra', 4);
        } else if (temFazendeiro && c && !visitando) {
          // Antecipação: com <= 8s pra ficar pronto, o fazendeiro já vai se posicionando na frente!
          const faltaPre = c.plantado + R.tempoCultura(x, c.cultura, t) - t;
          if (faltaPre > 0 && faltaPre <= 8000) enfileirarFazendeiro('esperar', i, c.cultura);
        }
      }
      plantios.de[i] = c ? { plantado: c.plantado, cultura: c.cultura } : null;
    });
    // Detecta atividade dos bichos (alimentados/recolhidos) e quando geram produto na cena
    plantios.bichosProntos ??= {};
    plantios.fabsProntos ??= {};
    if (x.bichos) {
      const mapaCerc = { galinha: 'galinheiro', vaca: 'curral', abelha: 'apiario', porco: 'chiqueiro' };
      for (const [bTipo, cerc] of Object.entries(mapaCerc)) {
        const lista = x.bichos[bTipo] || [];
        const comendo = lista.filter(a => a.comeu != null).length;
        const prontosB = lista.filter(a => R.bichoPronto(a, bTipo, t, x)).length;
        const prev = plantios.bichos[bTipo];
        const prevProntos = plantios.bichosProntos[bTipo];
        if (animandoAgora && x.niveis.tratador && prev != null && comendo !== prev) {
          enfileirarTratador(comendo > prev ? 'alimentar' : 'recolher', cerc, comendo > prev ? 'racao' : R.BICHOS[bTipo].da);
        }
        // Animal gerou produto (ficou pronto enquanto o jogador olha a fazenda)
        if (animandoAgora && !visitando && prevProntos != null && prontosB > prevProntos) {
          somNpc(agoraPerf, () => somBicho(bTipo, 0.36));
        }
        plantios.bichos[bTipo] = comendo;
        plantios.bichosProntos[bTipo] = prontosB;
      }
    }
    // Atualiza contagem de prontos das fábricas (sem tocar sino automático quando completam)
    for (const [fabId, fab] of Object.entries(x.fabricas || {})) {
      plantios.fabsProntos[fabId] = R.prontosFabrica(fab, t).length;
    }
    let h = '';
    const conj = R.conjuntosCanteiros(x);
    const relogios = new Map(); // o tempo entra depois, só no texto: recriar todos os canteiros a cada segundo pesava
    const renderCanteiro = (i, px, py) => {
      const pos = `style="--fx:${px};--fy:${py}"`;
      const c = x.canteiros[i];
      const pop = popCanteiros.get(i);
      const popCls = pop && pop.ate > agoraPerf ? ` ${pop.cls}` : '';
      const selCls = selecionandoCanteiros && canteirosSel.has(i) ? ' selecionado' : '';
      if (!c) return `<button type="button" class="faz-canteiro vazio${popCls}${selCls}" data-canteiro="${i}" ${pos} aria-label="Canteiro vazio"><span class="tempo">plantar</span></button>`;
      const dur = R.tempoCultura(x, c.cultura, t), falta = c.plantado + dur - t, p = Math.min(1, (t - c.plantado) / dur);
      const vis = visualCanteiro.get(i);
      const segurando = vis && vis.ate > agoraPerf;
      if (vis && !segurando) visualCanteiro.delete(i);
      const cultVis = segurando ? vis.cultura : c.cultura;
      const col = segurando || falta <= 0 ? 1 : p < 0.15 ? 5 : p < 0.4 ? 4 : p < 0.7 ? 3 : 2;
      if (!segurando && falta > 0) relogios.set(i, fmtTempo(falta).replace(/ h /, 'h').replace(/ (min|s)$/, '$1'));
      const [lin, lado] = R.CULTURAS[cultVis].folha;
      return `<button type="button" class="faz-canteiro${segurando ? ' colhendo' : falta <= 0 ? ' pronto' : ''}${popCls}${selCls}" data-canteiro="${i}" ${pos} aria-label="${R.CULTURAS[cultVis].nome}${segurando ? ', colhendo' : falta <= 0 ? ', pronto' : ', crescendo'}${c.proxima ? ', depois ' + R.CULTURAS[c.proxima].nome : ''}">`
        + `<span class="planta" style="--tx:${lado * 6 + col};--ty:${lin}"></span><span class="tempo">${segurando ? 'colhendo' : falta > 0 ? '' : 'colher'}</span>`
        + (c.proxima ? `<span class="proxima" title="Depois: ${R.CULTURAS[c.proxima].nome}" style="${iconePlanta(c.proxima, 1.25)}"></span>` : '') + '</button>';
    };
    conj.blocos.forEach((bloco, b) => {
      const posBloco = layAtivo?.campo?.[b] || [1 + b * 17, 4];
      for (let slot = 0; slot < 10; slot++) {
        const { x: px, y: py } = posSlotBloco(posBloco, slot);
        if (slot < bloco.length) h += renderCanteiro(bloco[slot], px, py);
        else h += `<span class="faz-canteiro bloqueado" style="--fx:${px};--fy:${py}"></span>`;
      }
    });
    por($('.cassino-fazenda-canteiros'), h);
    for (const b of $('.cassino-fazenda-canteiros').children) {
      const falta = relogios.get(Number(b.dataset.canteiro)), tempo = falta && b.querySelector('.tempo');
      if (!tempo || tempo.textContent === falta) continue;
      tempo.textContent = falta;
      b.setAttribute('aria-label', b.getAttribute('aria-label').replace(/crescendo|falta [^,]+/, `falta ${falta}`));
    }
    // Atualiza o estado visual de cada bicho no cercado (pronto pra recolher / com fome)
    for (const b of bichos) {
      if (!b.dono) continue;
      const [bTipo, idx] = b.dono, stB = x.bichos?.[bTipo]?.[idx];
      if (!stB) continue;
      const pronto = R.bichoPronto(stB, bTipo, t, x);
      b.el.classList.toggle('bicho-pronto', pronto && !visitando);
      b.el.classList.toggle('bicho-fome', stB.comeu == null);
    }
    $('.cassino-acoes-fazenda').hidden = cena !== 'roca' || Boolean(visitando);
    const btSel = $('.faz-hud-br [data-roca="selecionar"]') || $('.cassino-acoes-fazenda [data-roca="selecionar"]');
    if (btSel) {
      btSel.classList.toggle('ouro', selecionandoCanteiros);
      btSel.textContent = selecionandoCanteiros ? 'Concluir seleção' : 'Selecionar';
    }
    desenharBarraSelecao(x);
    desenharSementeNaMao(x);
    const btnCk = $('.cassino-checkin-btn');
    if (btnCk) {
      const ck = !visitando ? R.statusCheckin(x, t) : null;
      btnCk.hidden = !ck?.disponivel;
      if (ck?.disponivel) {
        btnCk.textContent = `🎁 Dia ${ck.premio.dia}`;
        btnCk.title = `Bônus diário (${ck.premio.nome}): ${ck.premio.desc}`;
      }
    }
    const btnMin = $('.cassino-ministro-btn');
    if (btnMin) {
      const m = x.ministro;
      const ativoM = R.ministroAtivo(x, t);
      const faltaM = ativoM ? Math.max(0, m.ate - t) : 0;
      const mostrarM = !visitando && Boolean(m?.contratado) && (!ativoM || faltaM <= 2 * R.HORA);
      btnMin.hidden = !mostrarM;
      if (mostrarM) {
        btnMin.classList.toggle('ouro', !ativoM);
        btnMin.textContent = ativoM ? `Ministro · ${fmtTempo(faltaM)}` : 'Renovar Ministro';
        btnMin.title = ativoM
          ? `Expediente do Ministro termina em ${fmtTempo(faltaM)} — clique pra renovar`
          : 'Expediente do Ministro encerrado — clique pra renovar por 24h';
      }
    }
    desenharCeleiro(x);
    desenharDespensa(x);
    desenharMateriais(x, t);
    desenharBaloesFazenda(x, t); desenharPainelFaz(x, t);
  }

  // ---------- Seleção múltipla de canteiros (por arrasto ou conjuntos) ----------
  function alternarSelecaoCanteiros(ligar = !selecionandoCanteiros) {
    selecionandoCanteiros = Boolean(ligar) && !visitando && !editandoFaz;
    if (!selecionandoCanteiros) {
      canteirosSel.clear();
      arrastoSel = null;
      const pop = $('.cassino-sementes');
      if (pop && !pop.hidden && pop.dataset.modo === 'lote') pop.hidden = true;
    } else {
      fecharPainelFaz();
    }
    desenharRoca();
  }
  function desenharBarraSelecao(x) {
    const bar = $('.cassino-selecao-canteiros');
    if (!bar) return;
    if (!selecionandoCanteiros || visitando || editandoFaz) { bar.hidden = true; return; }
    // Limpa índices fora do alcance caso o estado tenha mudado
    for (const i of [...canteirosSel]) if (i >= x.canteiros.length) canteirosSel.delete(i);
    bar.hidden = false;
    const conj = R.conjuntosCanteiros(x);
    const nSel = canteirosSel.size;
    const temOcupado = [...canteirosSel].some(i => x.canteiros[i]);
    const grupos = [
      ...conj.blocos.map((_, bi) => `<button type="button" class="cassino-botao pequeno" data-sel-grupo="b${bi}">Conjunto ${bi + 1}</button>`),
      x.canteiros.some(c => !c) ? '<button type="button" class="cassino-botao pequeno" data-sel-grupo="vazios">Vazios</button>' : '',
      '<button type="button" class="cassino-botao pequeno" data-sel-grupo="todos">Todos</button>',
      nSel ? '<button type="button" class="cassino-botao pequeno" data-sel-grupo="limpar">Limpar</button>' : '',
    ].filter(Boolean).join('');
    por(bar, `<span class="sel-cont">${nSel} selecionado${nSel === 1 ? '' : 's'}</span>`
      + `<span class="sel-grupos">${grupos}</span>`
      + `<span class="sel-acoes">`
      + `<button type="button" class="cassino-botao pequeno verde" data-sel-acao="plantar" ${nSel ? '' : 'disabled'}>Plantar / Trocar…</button>`
      + `<button type="button" class="cassino-botao pequeno" data-sel-acao="arrancar" ${temOcupado ? '' : 'disabled'}>Arrancar</button>`
      + `<button type="button" class="cassino-botao pequeno" data-sel-acao="fechar">✕</button>`
      + `</span>`
      + `<span class="sel-dica">Clique ou arraste nos canteiros pra marcar (ou segure Shift fora deste modo).</span>`);
  }

  // ---------- Editar a fazenda (modo rascunho: move livremente e seleciona vários por caixa) ----------
  const selecionadasFaz = new Set(); // chaves "tipo:i"
  let caixaSelFaz = null;
  function sincronizarSelecaoFazUI() {
    const pecasEl = $('.cassino-fazenda-pecas');
    if (pecasEl) {
      pecasEl.querySelectorAll('.faz-obj').forEach(o => {
        o.classList.toggle('selecionada', selecionadasFaz.has(`${o.dataset.fazTipo}:${o.dataset.fazI}`));
      });
    }
    const bar = $('.cassino-edicao-faz-bar');
    const dica = bar?.querySelector('.edicao-faz-dica');
    if (dica) {
      dica.textContent = selecionadasFaz.size > 1
        ? `${selecionadasFaz.size} objetos selecionados · Arraste qualquer um pra mover o grupo · Esc limpa.`
        : 'Arraste no gramado pra selecionar vários · Salve quando estiver tudo separado.';
    }
  }
  function atualizarFeedbackEdicaoFaz(layout = rascunhoFaz) {
    if (!editandoFaz || !e || !layout) return new Set();
    const conf = R.conflitosLayoutFazenda(e, layout);
    const pecasEl = $('.cassino-fazenda-pecas');
    if (pecasEl) {
      pecasEl.querySelectorAll('.faz-obj').forEach(o => {
        const k = `${o.dataset.fazTipo}:${o.dataset.fazI}`;
        o.classList.toggle('conflito', conf.has(k));
        o.classList.toggle('selecionada', selecionadasFaz.has(k));
      });
    }
    const bar = $('.cassino-edicao-faz-bar');
    if (bar) {
      const st = bar.querySelector('.edicao-faz-status');
      if (st) {
        st.classList.toggle('ok', conf.size === 0);
        st.classList.toggle('erro', conf.size > 0);
        st.textContent = conf.size === 0
          ? '✓ Tudo encaixado'
          : `⚠ ${conf.size} ${conf.size === 1 ? 'peça em conflito' : 'peças sobrepostas'}`;
      }
      const btnSalvar = bar.querySelector('[data-faz-salvar]');
      if (btnSalvar) btnSalvar.disabled = conf.size > 0 || salvandoLayoutFaz;
      const btnReset = bar.querySelector('[data-faz-resetar]');
      if (btnReset) btnReset.disabled = !rascunhoFazMudou() || salvandoLayoutFaz;
    }
    return conf;
  }
  function alternarEdicaoFaz(ligar = !editandoFaz) {
    const quer = Boolean(ligar) && !visitando && R.retangulosFazenda(e).length > 0;
    const mudou = quer !== editandoFaz;
    editandoFaz = quer;
    arrastoFaz = null;
    caixaSelFaz = removerCaixaSel(caixaSelFaz);
    selecionadasFaz.clear();
    if (editandoFaz) {
      setSementeNaMao(null);
      if (mudou) {
        camAntesEdicaoFaz = { zoom: zoomFaz, x: panFaz.x, y: panFaz.y };
        zoomFaz = 1; panFaz = { x: 0, y: 0 };
      }
      rascunhoFaz = clonarLayoutFaz(e.fazendaLayout);
      fecharPainelFaz();
      alternarSelecaoCanteiros(false);
    } else {
      rascunhoFaz = null;
      if (mudou) {
        devolverCameraFaz();
      }
    }
    assinaturaFaz = '';
    desenharRoca();
    sincronizarSelecaoFazUI();
    aplicarCameraFaz();
  }
  async function salvarLayoutFazendaUI() {
    if (!editandoFaz || !rascunhoFaz || salvandoLayoutFaz) return;
    const conf = atualizarFeedbackEdicaoFaz(rascunhoFaz);
    if (conf.size > 0) {
      showToast(`Separe as ${conf.size} peças em vermelho antes de salvar (ou clique em Cancelar).`, 'error', 3600);
      return;
    }
    if (!rascunhoFazMudou()) {
      alternarEdicaoFaz(false);
      return;
    }
    salvandoLayoutFaz = true;
    atualizarFeedbackEdicaoFaz(rascunhoFaz);
    const r = await pedir('salvarLayoutFazenda', { layout: rascunhoFaz });
    salvandoLayoutFaz = false;
    if (r.erro) {
      showToast(r.erro, 'error');
      atualizarFeedbackEdicaoFaz(rascunhoFaz);
      return;
    }
    e.fazendaLayout = clonarLayoutFaz(rascunhoFaz);
    rascunhoFaz = null;
    editandoFaz = false;
    selecionadasFaz.clear();
    devolverCameraFaz();
    assinaturaFaz = '';
    desenharRoca();
    aplicarCameraFaz();
    showToast('Layout da fazenda salvo!', 'success', 2000);
  }
  $('.cassino-fazenda-pecas').addEventListener('pointerdown', ev => {
    const o = ev.target.closest('.faz-obj');
    if (!editandoFaz || !rascunhoFaz || !o || ev.button !== 0 || visitando) return;
    ev.preventDefault();
    ev.stopPropagation();
    const tipo = o.dataset.fazTipo, i = Number(o.dataset.fazI), chave = `${tipo}:${i}`, pos = rascunhoFaz[tipo]?.[i];
    if (!pos) return;
    if (ev.shiftKey) {
      if (selecionadasFaz.has(chave)) selecionadasFaz.delete(chave);
      else selecionadasFaz.add(chave);
      sincronizarSelecaoFazUI();
      return;
    }
    if (!selecionadasFaz.has(chave)) {
      selecionadasFaz.clear();
      selecionadasFaz.add(chave);
      sincronizarSelecaoFazUI();
    }
    const [px, py] = pos;
    const caixa = fazEl().getBoundingClientRect(), celula = C * kFaz * zoomFaz;
    const grupo = [...selecionadasFaz].map(ch => {
      const [t, idxStr] = ch.split(':'), idx = Number(idxStr), p = rascunhoFaz[t]?.[idx];
      const el = raiz.querySelector(`.cassino-fazenda-pecas .faz-obj[data-faz-tipo="${t}"][data-faz-i="${idx}"]`);
      if (!p || !el) return null;
      return { o: el, tipo: t, i: idx, chave: ch, px: p[0], py: p[1], nx: p[0], ny: p[1] };
    }).filter(Boolean);
    arrastoFaz = {
      o, tipo, i, px, py,
      dx: (ev.clientX - caixa.left) / celula - px,
      dy: (ev.clientY - caixa.top) / celula - py,
      grupo,
    };
    o.setPointerCapture(ev.pointerId);
    for (const item of grupo) item.o.classList.add('arrastando');
  });
  $('.cassino-fazenda-pecas').addEventListener('pointermove', ev => {
    if (!arrastoFaz || !rascunhoFaz) return;
    const caixa = fazEl().getBoundingClientRect(), celula = C * kFaz * zoomFaz;
    const rawX = Math.round((ev.clientX - caixa.left) / celula - arrastoFaz.dx);
    const rawY = Math.round((ev.clientY - caixa.top) / celula - arrastoFaz.dy);
    let ddx = rawX - arrastoFaz.px, ddy = rawY - arrastoFaz.py;
    // Garante que todos os objetos do grupo fiquem dentro do terreno sem deformar a formação
    for (const item of arrastoFaz.grupo) {
      const [limX, limY] = limitarPosFaz(e, item.tipo, item.px + ddx, item.py + ddy);
      ddx = limX - item.px;
      ddy = limY - item.py;
    }
    for (const item of arrastoFaz.grupo) {
      item.nx = item.px + ddx;
      item.ny = item.py + ddy;
      item.o.style.setProperty('--x', item.nx);
      item.o.style.setProperty('--y', item.ny);
      item.o.style.zIndex = 100000;
      rascunhoFaz[item.tipo][item.i] = [item.nx, item.ny];
    }
    const conf = atualizarFeedbackEdicaoFaz(rascunhoFaz);
    for (const item of arrastoFaz.grupo) item.o.classList.toggle('nao-cabe', conf.has(item.chave));
  });
  const soltarFaz = () => {
    if (!arrastoFaz) return;
    const a = arrastoFaz; arrastoFaz = null;
    for (const item of a.grupo) {
      item.o.classList.remove('arrastando', 'nao-cabe');
      if (rascunhoFaz?.[item.tipo]?.[item.i]) {
        rascunhoFaz[item.tipo][item.i] = [item.nx, item.ny];
      }
    }
    assinaturaFaz = '';
    desenharRoca();
    sincronizarSelecaoFazUI();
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
    if (editandoFaz && ev.key === 'Escape') {
      ev.preventDefault();
      if (selecionadasFaz.size > 1) { selecionadasFaz.clear(); sincronizarSelecaoFazUI(); return; }
      return alternarEdicaoFaz(false);
    }
    const seta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (!editandoFaz || !rascunhoFaz || !seta) return;
    ev.preventDefault();
    const tipo = tipoObj, i = Number(o.dataset.fazI), chave = `${tipo}:${i}`;
    const chaves = selecionadasFaz.size > 0 && selecionadasFaz.has(chave) ? [...selecionadasFaz] : [chave];
    let ddx = seta[0], ddy = seta[1];
    const itens = chaves.map(ch => {
      const [t, idxStr] = ch.split(':'), idx = Number(idxStr), p = rascunhoFaz[t]?.[idx];
      if (!p) return null;
      const [limX, limY] = limitarPosFaz(e, t, p[0] + ddx, p[1] + ddy);
      ddx = limX - p[0]; ddy = limY - p[1];
      return { t, idx, px: p[0], py: p[1] };
    }).filter(Boolean);
    if (!itens.length || (ddx === 0 && ddy === 0)) return;
    for (const it of itens) rascunhoFaz[it.t][it.idx] = [it.px + ddx, it.py + ddy];
    assinaturaFaz = '';
    desenharRoca();
    sincronizarSelecaoFazUI();
    raiz.querySelector(`.faz-obj[data-faz-tipo="${tipo}"][data-faz-i="${i}"]`)?.focus();
  });

  // O bar gasta o estoque aos poucos (frações): a tela mostra porções inteiras e chama de
  // cheio quando não cabe nem mais meia porção, pra contador e aviso contarem a mesma coisa.
  const porcoesNoCeleiro = x => fmt(Math.min(R.capacidadeCeleiro(x), Math.round(R.totalEstoque(x))));
  const celeiroCheio = x => R.capacidadeCeleiro(x) - R.totalEstoque(x) < 0.5;
  // "+3 Morango" no que voa; menos de 1 porção guardada não voa (foi tudo pra feira)
  const rotuloColheita = nome => x => Math.floor(x.porcoes + 1e-6) >= 1 ? `+${fmt(Math.floor(x.porcoes + 1e-6))} ${nome}` : null;
  const avisoFeira = r => { if (r?.venda) showToast(`Celeiro cheio: ${Math.floor((r.porcoes || 0) + 1e-6) >= 1 ? `guardou ${fmt(Math.floor(r.porcoes + 1e-6))} porções e ` : ''}o resto foi pra feira por ${fmt(r.venda)} coins.`); };
  // Celeiro compacto na coluna da direita (recolhível com chips, como a Despensa).
  function desenharCeleiro(x) {
    const el = $('.cassino-celeiro');
    if (!el) return;
    const cap = R.capacidadeCeleiro(x), total = R.totalEstoque(x), cheio = celeiroCheio(x);
    const res = R.reservaCeleiro(x), minBar = res + 1;
    const fazTxt = R.nivel(x, 'fazendeiro') > 0
      ? `Fazendeiro ${R.nivel(x, 'fazendeiro')} h offline`
      : 'Colheita manual (contrate o Fazendeiro na Loja)';
    const resumo = x.niveis.bar
      ? `${fazTxt} · Bar vende ${R.consumoBar(x).toFixed(1).replace('.', ',')}/h de cada (${fmt(R.rendaBar(x))} coins/h)${R.pratosNoBar(x).length ? ` · Cozinha ${fmt(R.rendaCozinha(x))} coins/h` : ''}. `
        + (res > 0 ? `<b>Vende acima de ${res}</b> (guarda ${res} pras fábricas).` : 'Vende desde 1 porção.')
      : `${fazTxt} · Sem bar, venda nas cargas ou na feira.`;
    let chips = '', lista = '';
    for (const [c, cu] of Object.entries(R.CULTURAS)) {
      if (!x.culturas[c]) continue;
      const q = x.estoque[c] || 0, qInt = Math.floor(q), valor = Math.floor(qInt * R.precoVenda(c) + (x.troco || 0) + 1e-6);
      if (qInt > 0) chips += `<span class="despensa-chip" title="${cu.nome}: ${fmt(qInt)}"><span class="mini" style="${iconePlanta(c, 1.1)}"></span><b>${fmt(qInt)}</b></span>`;
      let barTag = '';
      if (x.niveis.bar) {
        const upg = R.upgradeBarDe(x, c);
        if (upg) {
          barTag = `<span class="bar-tag art" title="O Bar está servindo ${R.nomeDe(upg)} no lugar de ${cu.produto}; seu ${cu.nome.toLowerCase()} fica poupado pras fábricas">Poupado · Bar</span>`;
        } else if (q > res + 0.01) {
          barTag = `<span class="bar-tag ok" title="Vendendo no Bar${res > 0 ? ` (guardando ${res} de reserva pras fábricas)` : ''}">No Bar</span>`;
        } else if (res > 0) {
          barTag = `<span class="bar-tag res" title="Guarda ${res} pras fábricas — precisa de ${minBar} pra começar a vender no Bar">${qInt}/${minBar} p/ Bar</span>`;
        }
      }
      lista += `<li><span class="mini" style="${iconePlanta(c, 1.5)}"></span><span class="cel-nome">${cu.nome}${barTag}</span><b>${fmt(q)}</b>`
        + (visitando ? '<span></span>' : `<button type="button" class="cassino-botao pequeno" data-vender="${c}" ${valor >= 1 ? '' : 'disabled'}>Vender ${fmt(valor)}</button>`) + '</li>';
    }
    const aviso = cheio ? '<p class="cassino-aviso">Celeiro cheio: o que não cabe vai pra feira, pela metade do preço, e cai no cofre.</p>' : '';
    const sumario = `<span class="despensa-titulo"><b>Celeiro</b><small>${porcoesNoCeleiro(x)}/${fmt(cap)}</small></span>`
      + (chips ? `<span class="despensa-chips">${chips}</span>` : '<span class="despensa-vazio-tag">vazio</span>');
    const corpo = `<div class="cassino-barra"><div style="width:${Math.min(100, total / cap * 100)}%"></div></div>`
      + `<p>${resumo}${x.niveis.bar ? ' ' + BOTAO_AJUDA_BAR('pequeno') : ''}</p>${aviso}<ul>${lista}</ul>`;
    let det = el.querySelector('.cassino-celeiro-det');
    if (!det) {
      el.innerHTML = `<details class="cassino-celeiro-det cassino-despensa-det"><summary></summary><div class="despensa-corpo"></div></details>`;
      det = el.querySelector('.cassino-celeiro-det');
    }
    por(det.querySelector('summary'), sumario);
    por(det.querySelector('.despensa-corpo'), corpo);
  }

  // ---------- Fazenda 5.2: balões pixel, painel da construção (e barraquinha) e despensa ----------
  // No lugar das placas largas ("Ovo em 8 min"): um balão pixel pequeno com ícone em cima
  // da construção só quando tem algo pronto ou faltando; o tempo fica no hover e no painel.
  // Na barraquinha, avisa quando tem vizinho no balcão, encomenda pronta ou oferta na visita.
  function resumoBarraca(x, t) {
    const ofertas = (x.barraca || []).filter(Boolean);
    const vizinhos = (x.balcao || []).filter(p => p?.itens && p.ate > t);
    const vizProntos = vizinhos.filter(p => R.podeAtender(x, p)).length;
    const carga = x.carga;
    const caixasProntas = (carga?.caixas || []).filter(c => !c.cheia && R.quanto(x, c.item) >= c.qtd - 1e-9).length;
    const cargaPronta = R.cargaCompleta(carga);
    const ajudasCarga = R.ajudasAbertasCarga(x).length;
    return { ofertas, vizinhos: vizinhos.length, vizProntos, caixasProntas, cargaPronta, ajudasCarga, vales: x.vales || 0 };
  }
  function statusConstrucao(x, tipo, t) {
    if (R.PECAS_FAZENDA[tipo]?.decor) return { hover: `${R.PECAS_FAZENDA[tipo].nome} · mova em Editar fazenda`, balao: null };
    if (tipo === 'celeiro') return { hover: `Celeiro · ${porcoesNoCeleiro(x)} de ${fmt(R.capacidadeCeleiro(x))} porções`, balao: null };
    if (tipo === 'barraquinha') {
      const r = resumoBarraca(x, t);
      if (visitando) {
        const baloes = [];
        if (r.ofertas.length) {
          baloes.push({ cls: 'pronto', iconeStyle: iconeItem(r.ofertas[0].item, 1.1), qtd: r.ofertas.length, aba: 'barraca', titulo: `Barraquinha de ${visitando.nome}: ${r.ofertas.length} item(ns) à venda` });
        }
        if (r.ajudasCarga) {
          baloes.push({ cls: 'fome', iconeStyle: `${img('cassino-local/fazenda/caixa-venda.png')};background-size:contain;background-repeat:no-repeat;background-position:center`, qtd: r.ajudasCarga, sempreQtd: true, aba: 'encomendas', titulo: `${visitando.nome} pediu ajuda (!) em ${r.ajudasCarga} caixa(s) da Carga!` });
        }
        const hover = r.ajudasCarga ? `${visitando.nome} pediu ajuda (!) em ${r.ajudasCarga} caixa(s)` : r.ofertas.length ? `${r.ofertas.length} item(ns) à venda` : `Barraquinha de ${visitando.nome}`;
        return { hover, baloes };
      }
      const partes = ['Barraquinha'];
      if (r.ofertas.length) partes.push(`${r.ofertas.length} à venda`);
      if (r.vizinhos) partes.push(`${r.vizinhos} no balcão`);
      if (r.cargaPronta) partes.push('Carga pronta pra despachar!');
      else if (r.caixasProntas) partes.push(`${r.caixasProntas} caixa(s) prontas`);
      if (r.vales >= 5) partes.push(`${r.vales} vales no Correio`);
      const baloes = [];
      if (r.vizinhos) {
        baloes.push({
          cls: r.vizProntos ? 'pronto' : 'espera', iconeCls: 'mini vizinho-mini',
          iconeStyle: `background-image:url(${corpo('cliente1')})`, qtd: r.vizProntos || r.vizinhos, sempreQtd: true,
          aba: 'balcao', titulo: r.vizProntos ? `Balcão: ${r.vizProntos} pronto(s)` : `Balcão: ${r.vizinhos} esperando`,
        });
      }
      if (r.cargaPronta || r.caixasProntas) {
        baloes.push({
          cls: 'pronto', iconeStyle: `${img('cassino-local/fazenda/caixa-venda.png')};background-size:contain;background-repeat:no-repeat;background-position:center`,
          qtd: r.cargaPronta ? '✓' : r.caixasProntas, sempreQtd: true, aba: 'encomendas',
          titulo: r.cargaPronta ? 'Carga completa! Clique pra despachar' : `Carga: ${r.caixasProntas} caixa(s) prontas`,
        });
      }
      return { hover: partes.join(' · '), baloes };
    }
    if (tipo === 'correio') {
      const vales = x.vales || 0;
      if (visitando) return { hover: `Correio de ${visitando.nome}`, balao: null };
      return { hover: `Correio · ${vales} Vale(s)-Agradecimento`, balao: null };
    }
    if (tipo === 'pomar') {
      const arvs = x.arvores || [];
      const prontas = arvs.filter(a => R.arvorePronta(a, t)).length;
      const ajudas = arvs.filter(a => a.murcha && a.ajuda && !a.revivida).length;
      if (visitando) {
        if (!ajudas) return { hover: `Pomar de ${visitando.nome}`, balao: null };
        return { hover: `Pomar de ${visitando.nome}: ${ajudas} árvore(s) pedindo ajuda (!)`, baloes: [{ cls: 'fome', iconeStyle: `${img('cassino-local/fazenda/arvore-laranja.png')};background-size:contain;background-repeat:no-repeat;background-position:center`, qtd: '!', sempreQtd: true, titulo: 'Clique pra reviver árvore murcha (!)' }] };
      }
      const murchas = arvs.filter(a => a.murcha).length;
      if (prontas) return { hover: `Pomar · ${prontas} árvore(s) pronta(s) (clique no balão pra colher)`, temPronto: true, balao: { cls: 'pronto', icone: R.ARVORES[arvs.find(a => R.arvorePronta(a, t)).tipo].cultura, qtd: prontas, rapida: 'colher-pomar' } };
      if (murchas) return { hover: `Pomar · ${murchas} árvore(s) murcha(s)`, balao: { cls: 'sem', icone: 'laranja', alerta: true } };
      return { hover: `Pomar · ${arvs.length}/${R.POMAR_MAX} árvores`, balao: null };
    }
    const MAPA_CERCADO = { galinheiro: 'galinha', curral: 'vaca', apiario: 'abelha', chiqueiro: 'porco' };
    if (MAPA_CERCADO[tipo]) {
      const bTipo = MAPA_CERCADO[tipo];
      const lista = x.bichos?.[bTipo] || [], b = R.BICHOS[bTipo];
      const prontos = lista.filter(a => R.bichoPronto(a, bTipo, t, x)).length;
      const fome = lista.filter(a => a.comeu == null).length;
      const comendo = lista.filter(a => a.comeu != null && !R.bichoPronto(a, bTipo, t, x)).map(a => a.comeu + R.tempoBicho(x, bTipo, t) - t);
      const nome = R.PECAS_FAZENDA[tipo].nome;
      let hover = `${nome} · ${lista.length}/${b.max}`;
      if (prontos) hover += ` · ${prontos * R.qtdBicho(bTipo, x)} ${R.ITENS[b.da].nome.toLowerCase()} pronto(s)`;
      else if (fome && R.quanto(x, 'racao') >= b.come) hover += ` · ${fome} com fome (clique pra dar ração)`;
      else if (fome) hover += ` · sem ração (faça no moinho)`;
      if (comendo.length) hover += ` · ${R.ITENS[b.da].nome} em ${fmtTempo(Math.min(...comendo))}`;
      if (prontos) return { hover: hover + ' (clique no balão pra recolher)', temPronto: true, balao: { cls: 'pronto', icone: b.da, qtd: prontos * R.qtdBicho(bTipo, x), rapida: `recolher-bicho:${bTipo}` } };
      if (fome && R.quanto(x, 'racao') >= b.come) return { hover, balao: { cls: 'fome', icone: 'racao', qtd: fome > 1 ? fome : 0, rapida: `alimentar-bicho:${bTipo}` } };
      if (fome) return { hover, balao: { cls: 'sem', icone: 'racao', alerta: true } };
      return { hover, balao: null };
    }
    const f = R.FABRICAS[tipo], fab = x.fabricas?.[tipo];
    if (!f || !fab) return { hover: '', balao: null };
    const prontosLista = R.prontosFabrica(fab, t);
    const prontos = prontosLista.reduce((n, p) => n + R.fazDe(x, p.receita), 0);
    const rodando = fab.fila.find(p => p.fim > t);
    const est = R.nivelMaestria(x, tipo);
    let hover = f.nome + (est ? ` ${'★'.repeat(est)}` : '');
    if (prontos) hover += ` · ${prontos} pronto(s) pra recolher`;
    if (rodando) hover += ` · ${R.ITENS[rodando.receita].nome} em ${fmtTempo(rodando.fim - t)}`;
    if (!prontos && !rodando) hover += ' · parado (clique pra produzir)';
    if (prontos) return { hover: hover + ' (clique no balão pra recolher)', trabalhando: Boolean(rodando), temPronto: true, balao: { cls: 'pronto', icone: prontosLista[0].receita, qtd: prontos, rapida: `recolher-fabrica:${tipo}` } };
    const stEsp = !visitando ? R.statusEspecialista(x, tipo, t) : null;
    if (stEsp === 'ingrediente' || stEsp === 'despensa') {
      const esp = R.ESPECIALISTAS[tipo];
      const cfgEsp = x.especialistas?.[tipo];
      const metaEsp = cfgEsp?.meta || 0;
      const recsEsp = R.receitasMestre(cfgEsp).filter(r => R.RECEITAS[r]?.fabrica === tipo);
      const recBloq = stEsp === 'ingrediente'
        ? recsEsp.find(rec => {
          const emFila = fab.fila.filter(p => p.receita === rec).length * R.fazDe(x, rec);
          const tot = Math.floor(R.quanto(x, rec)) + emFila;
          if (metaEsp > 0 && tot >= metaEsp) return false;
          return Object.entries(R.RECEITAS[rec].pede).some(([k, q]) => R.quanto(x, k) < q);
        })
        : null;
      const recIcon = recBloq || recsEsp[0] || Object.keys(R.RECEITAS).find(k => R.RECEITAS[k].fabrica === tipo);
      let motivo = stEsp === 'despensa' ? 'Despensa cheia' : 'faltam ingredientes';
      if (recBloq) {
        const faltas = Object.entries(R.RECEITAS[recBloq].pede)
          .filter(([k, q]) => R.quanto(x, k) < q)
          .map(([k]) => R.nomeDe(k));
        if (faltas.length) motivo = `falta ${faltas.join(', ')} pra ${R.ITENS[recBloq].nome}`;
      }
      return { hover: `${f.nome} · ${esp.nome} parado (${motivo})`, trabalhando: Boolean(rodando), balao: { cls: 'sem', icone: recIcon, alerta: true } };
    }
    return { hover, trabalhando: Boolean(rodando), balao: null };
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
        if (tipo === 'pomar') {
          const arvs = x.arvores || [];
          obj.querySelectorAll('.pomar-arv').forEach((elArv, idx) => {
            const a = arvs[idx];
            if (!a) return;
            const pronta = R.arvorePronta(a, t);
            elArv.classList.toggle('pronta', pronta);
            elArv.classList.toggle('crescendo', !a.murcha && !pronta);
            elArv.classList.toggle('murcha', Boolean(a.murcha));
            elArv.classList.toggle('revivida', Boolean(a.revivida));
            elArv.classList.toggle('ajuda', Boolean(a.murcha && a.ajuda));
          });
        }
        obj.classList.toggle('trabalhando', Boolean(st.trabalhando));
        obj.classList.toggle('tem-pronto', Boolean(st.temPronto) && !visitando);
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
      const acaoRapidaAttr = b.rapida ? ` data-acao-rapida="${b.rapida}"` : '';
      h += `<button type="button" class="faz-balao ${b.cls}${b.rapida ? ' rapida' : ''}" data-abrir-construcao="${tipo}"${acaoRapidaAttr} style="--bx:${bx};--by:${by}" title="${esc(st.hover)}" aria-label="${esc(st.hover)}">`
        + `<span class="mini" style="${iconeItem(b.icone, 1.1)}"></span>`
        + (b.qtd > 1 ? `<span class="qtd">${b.qtd}</span>` : '')
        + (b.alerta ? '<span class="alerta" aria-hidden="true">!</span>' : '')
        + '</button>';
    }
    // Baú Misterioso nas visitas (estilo Mystery Box do Hay Day)
    if (visitando && !editandoFaz && R.podeAbrirBau(e, visitando.chave, t)) {
      const bp = R.bauVisitaEm(x, visitando.chave, R.diaDe(t));
      if (bp) {
        h += `<button type="button" class="faz-bau-misterio" data-abrir-bau style="--fx:${bp.x};--fy:${bp.y}" title="Baú Misterioso! Clique pra abrir e ganhar um prêmio" aria-label="Abrir Baú Misterioso">`
          + `<img src="cassino/bau.png" alt="" draggable="false"></button>`;
      }
    }
    por($('.cassino-fazenda-cercados'), h);
  }

  function fecharPainelFaz() {
    construcaoAberta = null;
    const p = $('.cassino-painel-faz');
    if (p) { p.hidden = true; p.classList.remove('painel-barraquinha', 'painel-celeiro'); }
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
    if (editandoFaz || !R.PECAS_FAZENDA[tipo] || R.PECAS_FAZENDA[tipo].decor) return;
    if (visitando && tipo !== 'barraquinha' && tipo !== 'pomar') return;
    setSementeNaMao(null);
    construcaoAberta = tipo;
    if (tipo === 'barraquinha') {
      if (abaInicial && ABAS_BARRACA.some(a => a.id === abaInicial)) abaBarraca = abaInicial;
      else if (visitando) abaBarraca = 'barraca';
      if (!visitando) carregarAmigos(true);
    } else if (tipo === 'celeiro' && abaInicial && ABAS_CELEIRO.some(a => a.id === abaInicial)) {
      abaCeleiro = abaInicial;
    }
    $('.cassino-sementes').hidden = true;
    const pop = $('.cassino-painel-faz');
    pop.hidden = false;
    desenharPainelFaz(vendo(), agora());
    posicionarPainelFaz(ancora || raiz.querySelector(`.faz-obj[data-faz-tipo="${tipo}"]`));
    pop.querySelector('button:not([disabled])')?.focus();
  }
  const listaItens = itens => Object.entries(itens).map(([k, q]) => `${q} ${R.nomeDe(k)}`).join(' + ');
  function seloArtesanalHtml(nv) {
    if (!nv || nv < 1) return '';
    const pct = Math.round((R.ARTESANAL_BONUS[nv] || 0) * 100);
    return `<span class="selo-artesanal" title="Produto Artesanal (Maestria ${'★'.repeat(nv)}): rende +${pct}% no Bar, Carga e Balcão">${'★'.repeat(nv)} +${pct}%</span>`;
  }
  function ofertaAmigoPara(item) {
    const lista = dadosJornal?.ofertas;
    if (!Array.isArray(lista) || !item) return null;
    let melhor = null;
    for (const o of lista) {
      if (o.ehEu || o.esgotado || o.item !== item) continue;
      if (!melhor || (o.preco / o.qtd) < (melhor.preco / melhor.qtd)) melhor = o;
    }
    return melhor;
  }
  function btnComprarAmigoHtml(item, compacto = false) {
    if (visitando) return '';
    const o = ofertaAmigoPara(item);
    if (!o) return '';
    const pode = saldo != null && saldo >= o.preco;
    const art = o.artesanal ? ` ★+${Math.round(R.ARTESANAL_BONUS[o.artesanal] * 100)}%` : '';
    const payload = esc(JSON.stringify({ chave: o.chave, vaga: o.vaga, item: o.item, qtd: o.qtd, preco: o.preco, nome: o.nome || 'Amigo' }));
    const label = compacto ? `🛒 ${esc(o.nome)} · ${fmt(o.preco)}` : `🛒 ${o.qtd}× de ${esc(o.nome)} (${fmt(o.preco)})`;
    return `<button type="button" class="cassino-botao pequeno verde btn-comprar-rapido${compacto ? ' compacto' : ''}" data-comprar-rapido="${payload}" ${pode ? '' : 'disabled'} title="Comprar direto da barraquinha de ${esc(o.nome)}: ${o.qtd}× ${R.nomeDe(item)} por ${fmt(o.preco)} coins${art}">${label}</button>`;
  }
  let radarAberto = false;
  function htmlBarraca(x) {
    const dono = visitando ? visitando.nome : null, t = agora();
    const emCooldown = !dono && x.barracaDestaque?.em && (t - x.barracaDestaque.em < R.BARRACA.destaqueCooldown);
    let radarHtml = '';
    if (!dono) {
      const listaDem = dadosJornal?.demanda || [];
      if (listaDem.length) {
        const vagaLivre = (x.barraca || []).findIndex(o => !o);
        const icMotivo = { Pedido: '🙋', Carga: '🚚', Banquete: '🍽️', Bar: '🥂' };
        const ordenados = [...listaDem].map(dm => ({ dm, tem: Math.floor(R.quanto(x, dm.item)) }))
          .sort((a, b) => Number(b.tem >= 1) - Number(a.tem >= 1) || Number(b.dm.urgente) - Number(a.dm.urgente) || Number(b.dm.emFalta) - Number(a.dm.emFalta) || b.dm.amigos - a.dm.amigos)
          .slice(0, 5);
        const qtdTenho = ordenados.filter(o => o.tem >= 1).length;
        const resumoTag = qtdTenho > 0
          ? `<span class="radar-resumo-pill ok">${qtdTenho} pra vender</span>`
          : `<span class="radar-resumo-pill">${ordenados.length} procurado${ordenados.length > 1 ? 's' : ''}</span>`;
        const linhas = radarAberto ? ordenados.map(({ dm, tem }) => {
          const orig = R.origemItemBar(dm.item);
          const marcoOk = R.marcoFazenda(x) >= orig.marco;
          const quemTxt = dm.nomes?.length
            ? (dm.amigos > dm.nomes.length ? `${dm.nomes.slice(0, 2).join(', ')} +${dm.amigos - 2}` : dm.nomes.join(', '))
            : (dm.amigos === 1 ? '1 amigo' : `${dm.amigos} amigos`);
          let acaoHtml = '';
          if (tem >= 1) {
            acaoHtml = vagaLivre >= 0
              ? `<button type="button" class="radar-acao anunciar" data-anunciar-demanda="${dm.item}" title="Anunciar ${R.nomeDe(dm.item)} na vaga ${vagaLivre + 1} (avisa os amigos que precisam!)">Anunciar →</button>`
              : `<span class="radar-estado cheio" title="Barraquinha sem vagas livres">Cheia</span>`;
          } else if (marcoOk && !R.ehMaterial(dm.item)) {
            acaoHtml = `<button type="button" class="radar-acao fazer" data-ir-origem="${dm.item}" title="Ir produzir ${R.nomeDe(dm.item)} (${esc(orig.rotulo)})">Fazer →</button>`;
          } else if (!marcoOk) {
            acaoHtml = `<span class="radar-estado lock" title="Libera no Marco ${orig.marco}">🔒 M${orig.marco}</span>`;
          } else {
            acaoHtml = `<span class="radar-estado sem">0</span>`;
          }
          const motCls = (dm.motivo || 'Bar').toLowerCase();
          return `<li class="radar-linha${tem >= 1 ? ' tem' : ' sem'}${dm.emFalta ? ' em-falta' : ''}">`
            + `<span class="mini radar-ic" style="${iconeItem(dm.item, 1.15)}"></span>`
            + `<div class="radar-info">`
              + `<div class="radar-topo-linha"><b>${R.nomeDe(dm.item)}</b>`
                + `<span class="radar-motivo ${motCls}">${icMotivo[dm.motivo] || '🔥'} ${esc(dm.motivo || 'Demanda')}</span>`
                + (dm.emFalta ? `<span class="radar-falta" title="Ninguém está vendendo isso no Jornal agora!">🔥 Em falta</span>` : '')
              + `</div>`
              + `<div class="radar-sub">`
                + `<span class="radar-quem">${esc(quemTxt)}</span>`
                + `<span class="radar-est${tem >= 1 ? ' ok' : ''}">${tem >= 1 ? `Você tem ${fmt(tem)}` : 'Sem estoque'}</span>`
              + `</div>`
            + `</div>`
            + `<div class="radar-fim">${acaoHtml}</div>`
            + `</li>`;
        }).join('') : '';
        radarHtml = `<div class="barraca-radar${radarAberto ? ' aberto' : ' fechado'}">`
          + `<button type="button" class="barraca-radar-toggle" data-radar-toggle aria-expanded="${radarAberto}">`
            + `<span class="radar-toggle-esq"><b>🔥 Radar da Vizinhança</b>${resumoTag}</span>`
            + `<span class="radar-toggle-seta" aria-hidden="true">${radarAberto ? '▴' : '▾'}</span>`
          + `</button>`
          + (radarAberto ? `<small class="radar-dica-aviso">Quem anunciar avisa os amigos que precisam</small><ul class="barraca-radar-lista">${linhas}</ul>` : '')
          + `</div>`;
      } else {
        radarHtml = `<div class="barraca-radar vazio"><div class="barraca-radar-topo"><b>🔥 Radar da Vizinhança</b><small>Tudo abastecido agora — anuncie seus pratos ★ Artesanais!</small></div></div>`;
      }
    }
    let h = `<div class="cassino-barraca painel-aba-corpo"><p class="painel-dica">${dono ? 'Compre itens que este amigo colocou à venda — itens ★ Artesanais rendem até +50% no Bar, Carga e Balcão!' : 'Vender pra amigos dá <b>+1 Vale</b> e <b>+Vila</b>! Ofertas até o preço justo (1,2×) paradas por 6h são compradas por um morador.'}</p>${radarHtml}<ul class="banca">`;
    (x.barraca || []).forEach((o, vaga) => {
      if (!o) {
        h += dono ? '<li class="banca-vaga vazia"><span class="caixote"></span><small>Vaga vazia</small></li>'
          : `<li class="banca-vaga vazia"><button type="button" class="banca-por" data-barraca-vaga="${vaga}" aria-label="Pôr à venda na vaga ${vaga + 1}"><span class="caixote"></span><span class="mais" aria-hidden="true">+</span><small>Pôr à venda</small></button></li>`;
        return;
      }
      const pode = dono && saldo != null && saldo >= o.preco;
      const destaque = !dono && x.barracaDestaque?.vaga === vaga && (t - x.barracaDestaque.em < R.BARRACA.destaqueDura);
      const justoNpc = o.preco <= R.tetoNpcBarraca(o.item, o.qtd);
      const faltaNpc = Math.max(0, (o.em ?? t) + R.BARRACA.npcApos - t);
      const dicaNpc = !dono
        ? (justoNpc ? ` · morador compra em ${fmtTempo(faltaNpc)}` : ' · só amigos (acima do preço justo)')
        : '';
      h += `<li class="banca-vaga${destaque ? ' destaque' : ''}${o.artesanal ? ' artesanal' : ''}"><span class="caixote"></span>${seloArtesanalHtml(o.artesanal)}<span class="item" style="${iconeItem(o.item, 2.5)}" role="img" aria-label="${R.nomeDe(o.item)}"></span>`
        + `<span class="qtd">×${fmt(o.qtd)}</span><span class="etiqueta" title="${fmt(o.qtd)} ${R.nomeDe(o.item)} por ${fmt(o.preco)} coins${dicaNpc}">${fmt(o.preco)}</span>`
        + `<small class="nome" title="${fmt(o.qtd)} ${R.nomeDe(o.item)}${dicaNpc}">${R.nomeDe(o.item)}</small>`
        + (dono ? `<button type="button" class="cassino-botao pequeno verde" data-comprar-vaga="${vaga}" ${pode ? '' : 'disabled'}>Comprar</button>`
          : `<div class="banca-btns"><button type="button" class="cassino-botao pequeno ouro" data-destacar-barraca="${vaga}" ${emCooldown ? 'disabled' : ''} title="Destacar no Jornal da Colheita (avisa os amigos)">${destaque ? '★' : 'Anunciar'}</button><button type="button" class="cassino-botao pequeno banca-tirar" data-tirar-barraca="${vaga}">Tirar</button></div>`) + '</li>';
    });
    return h + '</ul></div>';
  }
  function corVizinho(amigo) {
    if (/^#[0-9a-f]{6}$/i.test(amigo?.cor || '')) return amigo.cor;
    let h = 0;
    for (const ch of String(amigo?.chave || amigo?.nome || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return CORES_VIZINHO[h % CORES_VIZINHO.length];
  }
  function npcBalcaoDe(p) {
    const idx = Math.abs(Math.floor(Number(p.n) || 0)) % R.NPCS_BALCAO.length;
    return R.NPCS_BALCAO[idx];
  }
  function avatarVizinhoHtml(amigo, cls = 'balcao-foto') {
    const cor = corVizinho(amigo);
    const memberAvatarUrl = amigo.avatarV && serverUrl && appState?.assetKey
      ? `${serverUrl}/api/member-avatar/${encodeURIComponent(amigo.chave)}?v=${encodeURIComponent(amigo.avatarV)}&access=${encodeURIComponent(appState.assetKey)}`
      : '';
    const miolo = avatar
      ? avatar({ name: amigo.nome, avatarV: amigo.avatarV, avatarCrop: amigo.avatarCrop, memberAvatarUrl })
      : `<span>${esc((amigo.nome || '?').trim().slice(0, 2).toUpperCase())}</span>`;
    return `<span class="${cls}" style="background-color:${cor}" aria-hidden="true">${miolo}</span>`;
  }
  function irParaOrigemItem(item) {
    if (!item || visitando || !e) return;
    if (ajudaAberta) fecharAjudaBar();
    if (cena !== 'roca') trocarCena('roca');
    const arv = Object.entries(R.ARVORES).find(([, a]) => a.cultura === item);
    if (arv && (e.arvores || []).some(a => a.tipo === arv[0])) {
      abrirPainelFaz('pomar');
      return;
    }
    if (R.CULTURAS[item]) {
      if (!e.culturas?.[item]) {
        showToast(`Libere ${R.CULTURAS[item].nome} na Loja pra plantar!`, 'info', 2600);
        return abrirLoja('sementes');
      }
      fecharPainelFaz();
      if (e.canteiros.some(c => !c)) {
        setSementeNaMao(item);
        showToast(`${R.CULTURAS[item].nome} na mão! Arraste nos canteiros vazios.`, 'info', 2600);
      } else {
        showToast(`Todos os canteiros ocupados — colha ou troque a próxima cultura pra ${R.CULTURAS[item].nome}.`, 'info', 2800);
      }
      return;
    }
    const bichoEnt = Object.entries(R.BICHOS).find(([, b]) => b.da === item);
    if (bichoEnt) {
      const [bTipo, bCfg] = bichoEnt;
      const mapa = { galinha: 'galinheiro', vaca: 'curral', abelha: 'apiario', porco: 'chiqueiro' };
      if ((e.bichos?.[bTipo]?.length || 0) > 0) {
        abrirPainelFaz(mapa[bTipo]);
      } else {
        showToast(`Adote ${bCfg.nome} na Loja pra produzir ${R.ITENS[item].nome}!`, 'info', 2600);
        abrirLoja('bichos');
      }
      return;
    }
    const rec = R.RECEITAS[item];
    if (rec) {
      if (e.fabricas?.[rec.fabrica]) {
        abrirPainelFaz(rec.fabrica);
        setTimeout(() => {
          const btRec = raiz.querySelector(`.cassino-painel-faz .receita[data-produzir="${item}"]`);
          if (btRec) {
            btRec.classList.remove('destaque-origem');
            void btRec.offsetWidth;
            btRec.classList.add('destaque-origem');
            btRec.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          }
        }, 30);
      } else {
        showToast(`Construa ${R.FABRICAS[rec.fabrica].nome} na Loja pra fazer ${R.ITENS[item].nome}!`, 'info', 2600);
        abrirLoja('construcoes');
      }
      return;
    }
    if (R.MATERIAIS[item]) {
      fecharPainelFaz();
      abrirJornal('trocas');
    }
  }
  function htmlBalcao(x, t) {
    let h = `<div class="cassino-balcao painel-aba-corpo"><p class="painel-dica">Moradores pagam ${String(R.BALCAO.premio).replace('.', ',')}× o valor · esperam ${fmtTempo(R.BALCAO.prazo)}.</p><ul class="balcao-lista">`;
    (x.balcao || []).forEach((p, i) => {
      if (!p.itens) {
        h += `<li class="balcao-card esperando">${ICONE_RELOGIO}<span>Próximo cliente em <b>${fmtTempo(Math.max(0, p.volta - t))}</b></span></li>`;
        return;
      }
      const npc = npcBalcaoDe(p);
      const nome = npc.nome;
      const [nc, nl] = npc.sprite || [0, 0];
      const spStyle = `background-image:url(cassino/npcs.png);background-size:600% 400%;background-position:${(nc / 5) * 100}% ${(nl / 3) * 100}%`;
      const retrato = `<span class="balcao-npc" style="background-color:${npc.cor}" aria-hidden="true"><span class="balcao-npc-sp" style="${spStyle}"></span></span>`;
      const itens = Object.entries(p.itens).map(([k, q]) => {
        const tem = Math.floor(R.quanto(x, k));
        if (tem >= q) {
          return `<span class="pedido ok" title="${R.nomeDe(k)}: tem ${fmt(tem)} de ${fmt(q)}"><span class="mini" style="${iconeItem(k)}"></span><span>${fmt(Math.min(tem, q))}/${fmt(q)}</span></span>`;
        }
        return `<button type="button" class="pedido falta-atalho" data-ir-origem="${k}" title="Falta ${R.nomeDe(k)} (${fmt(tem)}/${fmt(q)}) — clique pra ir produzir"><span class="mini" style="${iconeItem(k)}"></span><span>${fmt(tem)}/${fmt(q)}</span><span class="ir-seta" aria-hidden="true">→</span></button>${btnComprarAmigoHtml(k, true)}`;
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
  function htmlBanquete(x, t) {
    if (R.marcoFazenda(x) < 5) {
      return '<div class="cassino-banquete painel-aba-corpo"><p class="painel-dica">O <b>Banquete Gourmet da Vila</b> desbloqueia no <b>Marco 5 (Fazenda Fartus)</b>!</p></div>';
    }
    const b = x.banquete;
    const feitos = x.stats?.banquetes || 0;
    if (!b || !b.pratos) {
      const falta = b?.volta ? Math.max(0, b.volta - t) : 0;
      return `<div class="cassino-banquete painel-aba-corpo"><p class="painel-dica">Próximo <b>Banquete Gourmet</b> chega em <b>${fmtTempo(falta)}</b>.${feitos ? ` · Banquetes concluídos: <b>${feitos}</b>.` : ''}</p></div>`;
    }
    const falta = Math.max(0, (b.vence || t) - t);
    const entregues = b.pratos.filter(p => p.entregue).length;
    let h = `<div class="cassino-banquete painel-aba-corpo">`
      + `<div class="banquete-cabeca"><div><strong class="banquete-titulo">★ ${b.nome}</strong><small>${entregues}/${b.pratos.length} pratos · sai em ${fmtTempo(falta)}${feitos ? ` · ${feitos} concluído(s)` : ''}</small></div>`
      + `<button type="button" class="cassino-botao pequeno" data-trocar-banquete title="Dispensar este tema e aguardar outro em 2h">Trocar</button></div>`
      + `<ul class="banquete-lista">`;
    b.pratos.forEach((p, i) => {
      const tem = Math.floor(R.quanto(x, p.item));
      const pode = !p.entregue && tem >= p.qtd;
      h += `<li class="banquete-item${p.entregue ? ' ok' : pode ? ' pronto' : ''}">`
        + `<span class="mini" style="${iconeItem(p.item, 1.5)}"></span>`
        + `<div class="banquete-item-info"><b>${p.qtd}× ${R.nomeDe(p.item)}</b><small>${p.entregue ? 'Servido na mesa!' : `Na despensa: ${tem}/${p.qtd}`}</small></div>`
        + (p.entregue
          ? '<span class="banquete-ok">✓</span>'
          : pode
            ? `<button type="button" class="cassino-botao pequeno verde" data-entregar-banquete="${i}">Entregar</button>`
            : `<span class="falta-acoes-inline">${btnComprarAmigoHtml(p.item, true)}<button type="button" class="cassino-botao pequeno falta-atalho-btn" data-ir-origem="${p.item}" title="Ir produzir ${R.nomeDe(p.item)}">Fazer →</button></span>`)
        + `</li>`;
    });
    const bonusChef = Math.min(Math.round(R.BANQUETE.escalaChefMax * 100), feitos * Math.round(R.BANQUETE.escalaChef * 100));
    h += `</ul><div class="banquete-premio"><span>Prêmio ao completar${bonusChef ? ` (Chef +${bonusChef}%)` : ''}:</span><b>+${fmt(b.paga)} coins · +${R.BANQUETE.vales} Vales · +${R.BANQUETE.materiais} Materiais raros · +${R.BANQUETE.turboMin}m Turbo 2×</b></div></div>`;
    return h;
  }
  function htmlCarga(x, t) {
    const c = x.carga;
    const ehVisita = Boolean(visitando);
    if (!c || !c.caixas) {
      const falta = c?.volta ? Math.max(0, c.volta - t) : 0;
      const prox = (c?.proxima || []).map(k => `<span class="pedido"><span class="mini" style="${iconeItem(k, 1.2)}"></span>${R.nomeDe(k)}</span>`).join('');
      return `<div class="cassino-encomendas painel-aba-corpo"><div class="encomenda-card esperando">${ICONE_RELOGIO}<span>Próximo comboio chega em <b>${fmtTempo(falta)}</b></span></div>`
        + (prox ? `<p class="painel-dica">Prévia da próxima rota:</p><div class="itens">${prox}</div>` : '') + '</div>';
    }
    const dest = R.destinoCarga(c.destino);
    const completa = R.cargaCompleta(c);
    const cheias = c.caixas.filter(cx => cx.cheia).length;
    const abertasAjuda = c.caixas.filter(cx => cx.ajuda && !cx.cheia).length;
    const faltaVence = Math.max(0, c.vence - t);
    const faltaExp = c.expressoAte ? Math.max(0, c.expressoAte - t) : 0;
    const emExpresso = faltaExp > 0;
    const seq = x.cargaSeq || 0;
    const bonusSeqPct = Math.min(40, seq * 10);
    const podeTrocar = !ehVisita && cheias === 0;
    const bonusPrev = Math.round(c.bonus * (emExpresso ? 1.25 : 1) * (1 + bonusSeqPct / 100) * dest.multCoins * (R.bonusDoDia(t, x)?.id === 'cargas' ? 1.25 : 1));
    let h = `<div class="cassino-encomendas painel-aba-corpo">`
      + `<div class="carga-rota">`
      + `<div class="carga-rota-topo"><span class="carga-dest-ic" aria-hidden="true">${dest.icone}</span>`
      + `<div class="carga-dest-info"><strong>Rota: ${dest.nome}</strong><small>Prêmio especial: <b>${dest.tag}</b></small></div>`
      + (seq > 0 ? `<span class="carga-seq-badge" title="Despache sem deixar vencer pra manter a sequência!">🔥 #${seq + 1}${bonusSeqPct ? ` +${bonusSeqPct}%` : ''}</span>` : '')
      + (podeTrocar ? `<button type="button" class="cassino-botao pequeno" data-trocar-carga title="Trocar de destino (zera sequência)">Trocar</button>` : '')
      + `</div>`
      + `<div class="carga-rota-tempos">`
      + (emExpresso ? `<span class="carga-expresso-pill">⚡ Expresso +25% · ${fmtTempo(faltaExp)}</span>` : '<span class="carga-expresso-off">Expresso encerrado</span>')
      + `<span class="carga-vence">${ICONE_RELOGIO} Sai em <b>${fmtTempo(faltaVence)}</b> · ${cheias}/${c.caixas.length} lacrados</span>`
      + `</div></div>`
      + `<div class="carga-carroceria" style="--cols:${c.caixas.length >= 4 ? 2 : 3}">`;
    c.caixas.forEach((cx, i) => {
      const tem = Math.floor(R.quanto(ehVisita ? e : x, cx.item));
      const pode = !cx.cheia && tem >= cx.qtd;
      let acaoHtml = '';
      if (cx.cheia) {
        acaoHtml = `<span class="caixote-selo ok">✓ ${cx.ajudouPor ? esc(cx.ajudouPor) : 'LACRADO'}</span>`;
      } else if (ehVisita) {
        acaoHtml = cx.ajuda
          ? `<button type="button" class="cassino-botao pequeno ouro" data-ajudar-caixa="${i}" ${pode ? '' : 'disabled'}>Ajudar (!)</button>`
          : '<small class="caixa-aguarda">Privada</small>';
      } else {
        acaoHtml = (pode
          ? `<button type="button" class="cassino-botao pequeno verde" data-encher-caixa="${i}">Carregar</button>`
          : `<span class="falta-acoes-inline">${btnComprarAmigoHtml(cx.item, true)}<button type="button" class="cassino-botao pequeno falta-atalho-btn" data-ir-origem="${cx.item}" title="Ir produzir ${R.nomeDe(cx.item)}">Fazer →</button></span>`)
          + (cx.ajuda ? '<span class="caixa-badge-ajuda" title="No Jornal esperando amigo">!</span>'
            : abertasAjuda < R.CARGA.maxAjudas ? `<button type="button" class="cassino-botao pequeno ouro" data-pedir-ajuda-caixa="${i}" title="Pedir ajuda de amigos no Jornal">!</button>` : '');
      }
      h += `<div class="carga-caixote${cx.cheia ? ' cheia' : cx.ajuda ? ' ajuda' : pode ? ' pronto' : ''}">`
        + `<div class="caixote-vitrine"><span class="mini" style="${iconeItem(cx.item, 2)}"></span><b class="caixote-qtd">×${cx.qtd}</b></div>`
        + `<strong class="caixote-nome">${R.nomeDe(cx.item)}</strong>`
        + `<small class="caixote-tem">${cx.cheia ? `+${fmt(cx.paga)} coins` : `Tem ${fmt(tem)}/${cx.qtd} · +${fmt(cx.paga)}`}</small>`
        + `<div class="caixote-acoes">${acaoHtml}</div></div>`;
    });
    h += '</div>';
    if (!ehVisita && completa) {
      h += `<button type="button" class="cassino-marco-ok carga-despachar-btn" data-despachar-carga>🚛 Despachar pra ${dest.nome} (+${fmt(bonusPrev)} · ${dest.tag})</button>`;
    }
    if (!ehVisita && c.proxima?.length) {
      h += `<p class="painel-dica carga-previa">Próxima rota pede: ${c.proxima.map(k => R.nomeDe(k)).join(', ')}</p>`;
    }
    return h + '</div>';
  }
  function htmlCorreio(x) {
    const vales = x.vales || 0, hoje = x.valesHoje || 0;
    const tNow = agora();
    const ck = R.statusCheckin(x, tNow);
    const feitos = ck.disponivel ? (ck.seq % R.CHECKIN_DIARIO.length) : ck.seq;
    const diasHtml = R.CHECKIN_DIARIO.map(d => {
      const feito = d.dia <= feitos;
      const atual = ck.disponivel && d.dia === ck.premio.dia;
      const ic = feito
        ? '<span class="ck-ok">✓</span>'
        : atual
          ? '<img class="ck-px-ic" src="cassino/jornal/misterio-dia.png" alt="" draggable="false">'
          : d.dia === 7
            ? '<img class="ck-px-ic" src="cassino/bau.png" alt="" draggable="false">'
            : '<span class="ck-q">?</span>';
      return `<div class="checkin-dia${feito ? ' ok' : ''}${atual ? ' hoje' : ''}${d.dia === 7 ? ' dia7' : ''}" title="${d.nome} · ${d.titulo}"><b>D${d.dia}</b><small>${ic}</small></div>`;
    }).join('');
    const pctHoje = Math.min(100, Math.round((hoje / R.VALES_DIA) * 100));
    const ARTE_PACOTE = {
      pequeno: 'cassino/correio.png',
      medio: 'cassino/jornal/misterio-dia.png',
      grande: 'cassino/bau.png',
      festa: 'cassino/cake_strawberry.png',
    };
    const taxaH = R.taxaHora(x, tNow);
    let h = `<div class="cassino-correio painel-aba-corpo">`
      + `<div class="correio-checkin${ck.disponivel ? ' disponivel' : ''}">`
      + `<div class="correio-checkin-topo"><div class="correio-checkin-tit"><img class="correio-sec-ic" src="cassino/jornal/misterio-dia.png" alt="" draggable="false"><div><strong>Calendário Diário (7 dias)</strong><small>${ck.disponivel ? `${ck.premio.titulo}: ${ck.premio.desc}` : `Dia ${ck.seq}/7 resgatado hoje! Volte amanhã.`}</small></div></div>`
      + `<button type="button" class="cassino-botao pequeno${ck.disponivel ? ' ouro' : ' madeira'}" data-abrir-checkin>${ck.disponivel ? 'Resgatar!' : 'Ver dias'}</button>`
      + `</div><div class="checkin-grade">${diasHtml}</div></div>`
      + `<div class="correio-vales-barra">`
      + `<div class="correio-vales-topo">`
      + `<div class="correio-vales-saldo"><img src="cassino/correio.png" alt="" draggable="false"><div><b>${vales} ${vales === 1 ? 'Vale' : 'Vales'}</b><small>Vales-Agradecimento</small></div></div>`
      + `<div class="correio-vales-dia"><span>Hoje: <b>${hoje}/${R.VALES_DIA}</b></span><span class="correio-vales-prog"><i style="width:${pctHoje}%"></i></span></div>`
      + `</div>`
      + `<div class="correio-vales-rodape"><small>Ganhe ajudando amigos nas caixas <b>!</b>, pomar e visitas</small><button type="button" class="loja-atalho-mini" data-friend-dock-toggle="abrir">Amigos →</button></div>`
      + `</div>`
      + `<div class="correio-sec-titulo">Encomendas por Vales</div><ul class="correio-lista">`;
    for (const [id, p] of Object.entries(R.PACOTES_VALES)) {
      const pode = vales >= p.custo;
      const falta = Math.max(0, p.custo - vales);
      const estCoins = Math.max(p.minCoins, Math.floor(taxaH * p.horasCoins));
      const chips = `<div class="correio-premios">`
        + `<span class="correio-chip" title="${p.materiais} material(is) de construção"><img src="cassino/mat_tabua.png" alt="" draggable="false">×${p.materiais} Mat.</span>`
        + `<span class="correio-chip coin" title="Coins proporcionais à sua fazenda">${ICONE_COIN}${fmt(estCoins)}</span>`
        + (p.turboMin ? `<span class="correio-chip turbo" title="Adubo Turbo 2× nas plantações"><img src="cassino/adubo.png" alt="" draggable="false">2× ${p.turboMin}m</span>` : '')
        + `</div>`;
      h += `<li class="correio-card t-${id}${pode ? ' pronto' : ''}">`
        + `<div class="correio-vitrine t-${id}"><img src="${ARTE_PACOTE[id] || 'cassino/bau.png'}" alt="" draggable="false"></div>`
        + `<div class="correio-info"><div class="correio-nome-row"><strong>${p.nome}</strong>${id === 'festa' ? '<span class="correio-tag-topo">★ TOP</span>' : ''}</div>${chips}</div>`
        + `<div class="correio-acao"><button type="button" class="cassino-botao pequeno ${pode ? 'ouro' : ''}" data-abrir-pacote="${id}" ${pode ? '' : 'disabled'}>${p.custo} Vales</button>${!pode ? `<small class="correio-falta">Faltam ${falta}</small>` : ''}</div>`
        + `</li>`;
    }
    return h + '</ul></div>';
  }
  // Limite por item do Despenseiro: − e + andam pelos valores de R.LIMITES_DESPENSA.
  function htmlDespenseiro(x) {
    if (!x.niveis.despenseiro) {
      const err = R.erroMarco(x, 'melhoria', 'despenseiro');
      return `<div class="desp-caixa"><div class="desp-topo"><strong>Despenseiro</strong><small>${err ? `Libera no Marco ${R.marcoNecessario('melhoria', 'despenseiro')}. ` : ''}Você escolhe o máximo de cada item e ele vende o resto sozinho.</small></div>`
        + (err ? '' : '<button type="button" class="cassino-botao pequeno" data-marco-atalho="loja:melhorias">Ver na Loja</button>') + '</div>';
    }
    const lim = x.limitesDespensa || {}, v = x.vendasDespensa, ops = R.LIMITES_DESPENSA;
    const itens = Object.keys(R.ITENS).filter(k => lim[k] || (x.despensa?.[k] || 0) >= 1).sort((a, b) => (x.despensa?.[b] || 0) - (x.despensa?.[a] || 0));
    const linhas = itens.map(k => {
      const atual = lim[k] || 0, i = ops.indexOf(atual), nome = R.ITENS[k].nome, segura = atual ? R.seguraDespensa(x, k) : 0;
      // − a partir de "sem limite" vai pro maior; + a partir do maior volta pra "sem limite"
      const menos = i === 0 ? ops.at(-1) : ops[i - 1] || null, mais = i === 0 ? null : ops[i + 1] ?? 0;
      const bt = (alvo, sinal, txt) => `<button type="button" class="cassino-botao pequeno so-icone" data-limite-despensa="${k}" data-limite="${alvo ?? ''}" aria-label="${txt} de ${nome}"${alvo == null ? ' disabled' : ''}>${sinal}</button>`;
      return `<li><span class="mini" style="${iconeItem(k, 1.1)}"></span><span class="desp-nome">${nome}<small>tem ${fmt(Math.floor(x.despensa?.[k] || 0))}${segura > atual ? ` · segura ${fmt(segura)} ${k === 'racao' ? 'pros bichos' : 'pro pedido'}` : ''}</small></span>`
        + `<span class="desp-lim">${bt(menos, '−', 'Diminuir o limite')}<b>${atual ? `até ${atual}` : 'sem limite'}</b>${bt(mais, '+', 'Aumentar o limite')}</span></li>`;
    }).join('');
    return `<div class="desp-caixa"><div class="desp-topo"><strong>Despenseiro</strong><small>O que passar do limite vai pra feira pela metade do valor. O dinheiro sai junto com o cofre.${v?.qtd ? ` Já vendeu ${fmt(v.qtd)} (+${fmt(Math.floor(v.coins))} coins).` : ''}</small></div>`
      + (linhas ? `<ul class="desp-lista">${linhas}</ul>` : '<small>Quando a despensa tiver algo, os limites aparecem aqui.</small>') + '</div>';
  }
  function desenharPainelFaz(x, t) {
    const pop = $('.cassino-painel-faz');
    if (!pop) return;
    if (!construcaoAberta || editandoFaz || cena !== 'roca' || (visitando && construcaoAberta !== 'barraquinha' && construcaoAberta !== 'pomar')) {
      pop.hidden = true; pop.classList.remove('painel-barraquinha'); return;
    }
    const tipo = construcaoAberta;
    const p = R.PECAS_FAZENDA[tipo];
    if (!p || !x.fazendaLayout?.[tipo]?.length) { fecharPainelFaz(); return; }
    pop.classList.toggle('painel-barraquinha', tipo === 'barraquinha');
    pop.classList.toggle('painel-celeiro', tipo === 'celeiro');
    let h = '';
    if (tipo === 'celeiro') {
      const capCel = R.capacidadeCeleiro(x), totCel = Math.round(R.totalEstoque(x));
      const capDesp = R.capacidadeDespensa(x), totDesp = Math.round(R.totalDespensa(x));
      const totMat = Object.values(x.materiais || {}).reduce((a, b) => a + b, 0);
      const resCel = R.reservaCeleiro(x), minBarCel = resCel + 1, minCoz = R.COZINHA_RESERVA + 1;
      const upgradeItens = new Set(Object.values(R.UPGRADE_BAR).flat());
      h += `<div class="cassino-painel-faz-topo"><span class="icone" style="${ICONE_CONSTRUCAO.celeiro}"></span><div><h4>Celeiro & Armazém</h4><small>Clique num item pra vender na feira · amplie aqui mesmo</small></div>`
        + `<button type="button" class="cassino-botao pequeno so-icone" data-fechar-painel-faz aria-label="Fechar">${ICONE_FECHAR}</button></div>`;
      h += `<div class="painel-faz-abas" role="tablist" aria-label="Seções do celeiro">`
        + ABAS_CELEIRO.map(a => {
          const nBadge = a.id === 'colheita' ? `${totCel}/${capCel}` : a.id === 'despensa' ? `${totDesp}/${capDesp}` : fmt(totMat);
          return `<button type="button" role="tab" data-celeiro-aba="${a.id}" aria-selected="${String(a.id === abaCeleiro)}">${a.nome}<span class="aba-badge">${nBadge}</span></button>`;
        }).join('') + '</div>';
      if (abaCeleiro === 'colheita') {
        const pct = Math.min(100, totCel / Math.max(1, capCel) * 100);
        const clsBar = pct >= 98 ? ' cheio' : pct >= 80 ? ' quase' : '';
        h += `<div class="hd-cap"><div class="hd-cap-topo"><span>Capacidade de Colheita</span><b>${fmt(totCel)} / ${fmt(capCel)}</b></div><div class="hd-cap-barra${clsBar}"><i style="width:${pct}%"></i></div></div>`;
        const cards = Object.entries(R.CULTURAS).filter(([c]) => x.culturas[c]).map(([c, cu]) => {
          const q = Math.floor(x.estoque[c] || 0);
          let tag = '';
          if (x.niveis.bar) {
            const upg = R.upgradeBarDe(x, c);
            if (upg) tag = `<span class="bar-tag art" title="O Bar está servindo ${R.nomeDe(upg)} no lugar de ${cu.produto}; seu ${cu.nome.toLowerCase()} fica poupado pras fábricas">Poupado · Bar</span>`;
            else if ((x.estoque[c] || 0) > resCel + 0.01) tag = '<span class="bar-tag ok">No Bar</span>';
            else if (resCel > 0) tag = `<span class="bar-tag res">${q}/${minBarCel} p/ Bar</span>`;
          }
          const sub = tag || `<span class="hd-sub">Feira: ${fmt(Math.floor(q * R.precoVenda(c)))}</span>`;
          return q >= 1
            ? `<button type="button" class="hd-slot clicavel" data-vender="${c}" title="Vender ${cu.nome} na feira"><span class="hd-qtd">${fmt(q)}</span><span class="hd-ic" style="${iconePlanta(c, 2)}"></span><span class="hd-nome">${cu.nome}</span>${sub}</button>`
            : `<div class="hd-slot" style="opacity:.5"><span class="hd-qtd">0</span><span class="hd-ic" style="${iconePlanta(c, 2)}"></span><span class="hd-nome">${cu.nome}</span>${sub}</div>`;
        }).join('');
        h += cards ? `<div class="hd-grade">${cards}</div>` : '<div class="hd-vazio">Nenhuma cultura liberada ainda.</div>';
        const precoUp = R.custoMelhoria(x, 'celeiro'), matUp = precoUp != null ? R.materiaisMelhoria(x, 'celeiro') : null;
        if (precoUp != null) {
          const prox = Math.round(R.MELHORIAS.celeiro.valores[x.niveis.celeiro + 1] * (1 + R.arvore(x, 'celeiro')));
          const podeUp = saldo != null && saldo >= precoUp && (!matUp || R.temMateriais(x, matUp));
          h += `<div class="hd-upgrade"><div class="hd-upgrade-info"><strong>Aumentar Celeiro → ${fmt(prox)}</strong>${matUp ? htmlMateriaisReq(x, matUp) + atalhoMaterial(x, matUp) : '<small>Cabe mais colheita pro Bar e pras fábricas</small>'}</div>`
            + `<button type="button" class="cassino-preco${podeUp ? ' pode' : ''}" data-tipo="melhoria" data-id="celeiro" ${podeUp ? '' : 'aria-disabled="true"'}>${ICONE_COIN}<span>${fmt(precoUp)}</span></button></div>`;
        }
      } else if (abaCeleiro === 'despensa') {
        const pct = Math.min(100, totDesp / Math.max(1, capDesp) * 100);
        const clsBar = pct >= 98 ? ' cheio' : pct >= 80 ? ' quase' : '';
        h += `<div class="hd-cap"><div class="hd-cap-topo"><span>Capacidade da Despensa</span><b>${fmt(totDesp)} / ${fmt(capDesp)}</b></div><div class="hd-cap-barra${clsBar}"><i style="width:${pct}%"></i></div></div>`;
        const cards = Object.entries(R.ITENS).filter(([k]) => Math.floor(x.despensa?.[k] || 0) > 0).map(([k, it]) => {
          const q = Math.floor(x.despensa[k] || 0);
          const ehCoz = Object.hasOwn(R.COZINHA, k);
          const travado = Boolean(x.barTravados?.[k]);
          let tag = '';
          if (x.niveis.bar && ehCoz) {
            if (travado) tag = '<span class="bar-tag travado">Guardado</span>';
            else if (q >= minCoz) tag = upgradeItens.has(k) ? '<span class="bar-tag art">★ No Bar</span>' : '<span class="bar-tag ok">No Bar</span>';
            else tag = `<span class="bar-tag res">${q}/${minCoz} p/ Bar</span>`;
          }
          const sub = tag || `<span class="hd-sub">Feira: ${fmt(Math.floor(q * it.valor * R.VENDA_DIRETA))}</span>`;
          const icTrava = travado
            ? '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>'
            : '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/></svg>';
          const btnTrava = x.niveis.bar && ehCoz
            ? `<button type="button" class="hd-trava-bar${travado ? ' ativo' : ''}" data-travar-bar="${k}" title="${travado ? 'Liberar pro Bar vender' : 'Guardar do Bar (salvar pra Cargas e Balcão)'}" aria-pressed="${String(travado)}">${icTrava}</button>`
            : '';
          const qArt = R.qtdArtesanal(x, k);
          const nvArt = R.maiorNivelArtesanal(x, k);
          const artBadge = qArt > 0 ? `<span class="hd-art-badge" title="${qArt} unidade(s) Artesanal de amigo (+${Math.round(R.ARTESANAL_BONUS[nvArt] * 100)}% no Bar, Carga e Balcão)">★${qArt}</span>` : '';
          return `<div class="hd-slot-wrap"><button type="button" class="hd-slot clicavel" data-vender-item="${k}" title="Vender ${it.nome} na feira">${artBadge}<span class="hd-qtd">${fmt(q)}</span><span class="hd-ic" style="${iconeItem(k, 2)}"></span><span class="hd-nome">${it.nome}</span>${sub}</button>${btnTrava}</div>`;
        }).join('');
        h += cards ? `<div class="hd-grade">${cards}</div>` : '<div class="hd-vazio">Despensa vazia. Recolha dos bichos ou produza nas fábricas!</div>';
        if (R.LIGADO.despenseiro) h += htmlDespenseiro(x);
        const precoUp = R.custoMelhoria(x, 'despensa'), matUp = precoUp != null ? R.materiaisMelhoria(x, 'despensa') : null;
        if (precoUp != null) {
          const bonusM = Math.max(0, R.marcoFazenda(x) - 1) * R.DESPENSA_BONUS_MARCO;
          const prox = Math.round((R.MELHORIAS.despensa.valores[x.niveis.despensa + 1] + bonusM) * (1 + R.arvore(x, 'celeiro')));
          const podeUp = saldo != null && saldo >= precoUp && (!matUp || R.temMateriais(x, matUp));
          h += `<div class="hd-upgrade"><div class="hd-upgrade-info"><strong>Aumentar Despensa → ${fmt(prox)}</strong>${matUp ? htmlMateriaisReq(x, matUp) + atalhoMaterial(x, matUp) : '<small>Guarda mais pratos, ração e produtos artesanais</small>'}</div>`
            + `<button type="button" class="cassino-preco${podeUp ? ' pode' : ''}" data-tipo="melhoria" data-id="despensa" ${podeUp ? '' : 'aria-disabled="true"'}>${ICONE_COIN}<span>${fmt(precoUp)}</span></button></div>`;
        }
      } else {
        const cards = Object.entries(R.MATERIAIS).map(([k, m]) => {
          const q = x.materiais?.[k] || 0;
          return `<div class="hd-slot"><span class="hd-qtd">${fmt(q)}</span><span class="hd-ic" style="${iconeItem(k, 2)}"></span><span class="hd-nome">${m.nome}</span><span class="hd-sub">Troque no Jornal</span></div>`;
        }).join('');
        h += `<div class="hd-grade">${cards}</div>`;
        h += `<div class="hd-upgrade"><div class="hd-upgrade-info"><strong>Vales-Agradecimento: ✉ ${fmt(x.vales || 0)}</strong><small>Troque materiais sobrando no Jornal ou abra pacotes no Correio</small></div>`
          + `<div class="painel-acoes"><button type="button" class="cassino-botao pequeno ouro" data-abrir-jornal>Jornal</button><button type="button" class="cassino-botao pequeno" data-abrir-correio>Correio</button></div></div>`;
      }
    } else if (tipo === 'barraquinha') {
      const r = resumoBarraca(x, t);
      if (visitando) {
        const abasVis = [{ id: 'barraca', nome: `Barraquinha${r.ofertas.length ? ` (${r.ofertas.length})` : ''}` }];
        if (r.ajudasCarga) abasVis.push({ id: 'encomendas', nome: `Carga ! (${r.ajudasCarga})` });
        if (!abasVis.some(a => a.id === abaBarraca)) abaBarraca = 'barraca';
        h += `<div class="cassino-painel-faz-topo"><span class="icone" style="${ICONE_CONSTRUCAO.barraquinha}"></span><div><h4>Barraquinha de ${esc(visitando.nome)}</h4><small>Compre itens ou ajude nas caixas (!)</small></div>`
          + `<button type="button" class="cassino-botao pequeno so-icone" data-fechar-painel-faz aria-label="Fechar">${ICONE_FECHAR}</button></div>`;
        if (abasVis.length > 1) {
          h += `<div class="painel-faz-abas" role="tablist">` + abasVis.map(a => `<button type="button" role="tab" data-barraca-aba="${a.id}" aria-selected="${String(a.id === abaBarraca)}">${a.nome}</button>`).join('') + '</div>';
        }
        h += abaBarraca === 'encomendas' ? htmlCarga(x, t) : htmlBarraca(x);
      } else {
        const temBanquete = R.marcoFazenda(x) >= 5;
        const banqProntos = temBanquete && x.banquete?.pratos ? x.banquete.pratos.filter(p => !p.entregue && Math.floor(R.quanto(x, p.item)) >= p.qtd).length : 0;
        const abasVis = temBanquete ? ABAS_BARRACA : ABAS_BARRACA.filter(a => a.id !== 'banquete');
        if (!abasVis.some(a => a.id === abaBarraca)) abaBarraca = 'barraca';
        const badges = {
          barraca: r.ofertas.length ? `<span class="aba-badge">${r.ofertas.length}</span>` : '',
          balcao: r.vizinhos ? `<span class="aba-badge${r.vizProntos ? ' pronto' : ''}">${r.vizProntos || r.vizinhos}</span>` : '',
          encomendas: r.cargaPronta ? '<span class="aba-badge pronto">✓</span>' : r.caixasProntas ? `<span class="aba-badge pronto">${r.caixasProntas}</span>` : '',
          banquete: banqProntos ? `<span class="aba-badge pronto">${banqProntos}</span>` : '',
          correio: r.vales >= 5 ? `<span class="aba-badge pronto">${r.vales}</span>` : '',
        };
        h += `<div class="cassino-painel-faz-topo"><span class="icone" style="${ICONE_CONSTRUCAO.barraquinha}"></span><div><h4>Barraquinha</h4><small>Vendas, balcão, carga coop${temBanquete ? ' e banquete' : ''}</small></div>`
          + `<button type="button" class="cassino-botao pequeno so-icone" data-fechar-painel-faz aria-label="Fechar">${ICONE_FECHAR}</button></div>`;
        h += `<div class="painel-faz-abas" role="tablist" aria-label="Seções da barraquinha">`
          + abasVis.map(a => `<button type="button" role="tab" data-barraca-aba="${a.id}" aria-selected="${String(a.id === abaBarraca)}">${a.nome}${badges[a.id]}</button>`).join('')
          + '</div>';
        if (abaBarraca === 'balcao') h += htmlBalcao(x, t);
        else if (abaBarraca === 'encomendas') h += htmlCarga(x, t);
        else if (abaBarraca === 'banquete') h += htmlBanquete(x, t);
        else h += htmlBarraca(x);
      }
    } else if (tipo === 'correio') {
      h += `<div class="cassino-painel-faz-topo"><span class="icone" style="${ICONE_CONSTRUCAO.correio}"></span><div><h4>Correio</h4><small>Troque Vales-Agradecimento por pacotes de materiais e Adubo Turbo</small></div>`
        + `<button type="button" class="cassino-botao pequeno so-icone" data-fechar-painel-faz aria-label="Fechar">${ICONE_FECHAR}</button></div>`
        + htmlCorreio(x);
    } else if (tipo === 'pomar') {
      const arvs = x.arvores || [];
      const prontas = arvs.filter(a => R.arvorePronta(a, t)).length;
      h += `<div class="cassino-painel-faz-topo"><span class="icone" style="${ICONE_CONSTRUCAO.pomar}"></span><div><h4>${visitando ? `Pomar de ${esc(visitando.nome)}` : 'Pomar'}</h4><small>${arvs.length} de ${R.POMAR_MAX} árvores · árvores revividas rendem +30% frutos ★</small></div>`
        + `<button type="button" class="cassino-botao pequeno so-icone" data-fechar-painel-faz aria-label="Fechar">${ICONE_FECHAR}</button></div>`;
      if (!visitando && prontas >= 2) {
        h += `<div class="hd-pomar-topo-acao"><button type="button" class="cassino-botao pequeno verde" data-colher-todas-arvores>Colher todas (${prontas})</button></div>`;
      }
      h += '<ul class="hd-pomar-grade">';
      for (let i = 0; i < R.POMAR_MAX; i++) {
        const a = arvs[i];
        if (!a) {
          h += `<li class="hd-pomar-card vazio"><span class="hd-pomar-vazio-ic">+</span><small>${visitando ? 'Espaço vazio' : 'Espaço livre'}</small></li>`;
          continue;
        }
        const cfg = R.ARVORES[a.tipo];
        const pronta = R.arvorePronta(a, t);
        const rende = a.revivida ? Math.round(cfg.rende * 1.3) : cfg.rende;
        const pct = a.murcha ? 0 : pronta ? 100 : Math.min(99, Math.max(4, Math.round((1 - (a.pronto - t) / cfg.tempo) * 100)));
        const spr = a.tipo === 'laranjeira' ? 'arvore-laranja' : a.tipo === 'parreira' ? 'arvore-rosa' : 'arvore';
        const cls = a.murcha ? 'murcha' : pronta ? 'pronto' : 'crescendo';
        const vidas = a.murcha ? 'Murcha' : a.revivida ? '★ Bônus +30%' : '●'.repeat(a.colheitas) + '○'.repeat(Math.max(0, cfg.colheitas - a.colheitas));
        const badge = pronta
          ? `<span class="hd-bicho-badge pronto" style="${iconePlanta(cfg.cultura, 1)}"></span>`
          : a.murcha && a.ajuda ? '<span class="hd-pomar-badge-ajuda">!</span>' : '';
        let btn = '';
        if (visitando) {
          btn = a.murcha && a.ajuda && !a.revivida
            ? `<button type="button" class="cassino-botao pequeno ouro" data-reviver-arvore="${i}">Reviver (!)</button>`
            : `<span class="hd-bicho-st">${a.murcha ? 'Murcha' : pronta ? 'Pronta!' : fmtTempo(a.pronto - t)}</span>`;
        } else if (pronta) {
          btn = `<button type="button" class="cassino-botao pequeno verde" data-colher-arvore="${i}">Colher +${rende}</button>`;
        } else if (a.murcha) {
          btn = `<div class="hd-pomar-acoes">`
            + (!a.revivida && !a.ajuda ? `<button type="button" class="cassino-botao pequeno ouro" data-pedir-ajuda-arvore="${i}" title="Pedir ajuda de um amigo no Jornal">Pedir !</button>` : a.ajuda ? '<span class="hd-bicho-st">Esperando…</span>' : '')
            + `<button type="button" class="cassino-botao pequeno" data-cortar-arvore="${i}" title="Cortar árvore murcha (35% chance de +1 Tábua)">Cortar</button></div>`;
        } else {
          btn = `<span class="hd-bicho-st">${fmtTempo(a.pronto - t)}</span>`;
        }
        const btnCortarViva = !visitando && !a.murcha
          ? `<button type="button" class="hd-pomar-rm" data-cortar-viva="${i}" title="Cortar árvore pra trocar por outra" aria-label="Cortar ${cfg.nome}">×</button>`
          : '';
        h += `<li class="hd-pomar-card ${cls}${a.revivida ? ' revivida' : ''}">`
          + btnCortarViva
          + `<div class="hd-pomar-av"><img src="${VA}${spr}.png" alt="" draggable="false">${badge}</div>`
          + `<strong class="hd-bicho-nome">${cfg.nome}</strong>`
          + `<span class="hd-pomar-vidas">${vidas}</span>`
          + `<div class="hd-bicho-prog"><i style="width:${pct}%"></i></div>`
          + btn + `</li>`;
      }
      h += '</ul>';
      if (!visitando && arvs.length < R.POMAR_MAX) {
        h += '<div class="hd-pomar-plantar"><span class="hd-pomar-plantar-tit">Plantar árvore no Pomar</span><div class="hd-pomar-plantar-lista">'
          + Object.entries(R.ARVORES).map(([id, a]) => {
            const spr = id === 'laranjeira' ? 'arvore-laranja' : id === 'parreira' ? 'arvore-rosa' : 'arvore';
            const bloq = !x.culturas[a.cultura];
            const pode = !bloq && saldo != null && saldo >= a.custo;
            return `<div class="hd-pomar-opt${bloq ? ' bloq' : ''}">`
              + `<img src="${VA}${spr}.png" alt="" draggable="false">`
              + `<div><b>${a.nome}</b><small>${bloq ? `Libere ${R.CULTURAS[a.cultura].nome}` : `+${a.rende} · ${fmtTempo(a.tempo)}`}</small></div>`
              + `<button type="button" class="cassino-preco${pode ? ' pode' : ''}" data-plantar-arvore="${id}" ${pode ? '' : 'aria-disabled="true"'}>${ICONE_COIN}<span>${fmt(a.custo)}</span></button>`
              + `</div>`;
          }).join('')
          + '</div></div>';
      }
    } else if (['galinheiro', 'curral', 'apiario', 'chiqueiro'].includes(tipo)) {
      const bTipo = { galinheiro: 'galinha', curral: 'vaca', apiario: 'abelha', chiqueiro: 'porco' }[tipo];
      const b = R.BICHOS[bTipo], lista = x.bichos?.[bTipo] || [];
      const durB = R.tempoBicho(x, bTipo, t);
      const qtdB = R.qtdBicho(bTipo, x);
      const nvCerc = R.nivelCercado(x, bTipo);
      const prontos = lista.filter(a => R.bichoPronto(a, bTipo, t, x)).length;
      const fome = lista.filter(a => a.comeu == null).length;
      const racao = Math.floor(R.quanto(x, 'racao'));
      const podeAlimentar = fome > 0 && racao >= b.come;
      const custoMais = R.custoBicho(x, bTipo);
      const podeMais = custoMais != null && saldo != null && saldo >= custoMais;
      const custoUp = R.custoCercado(x, bTipo);
      const matUp = R.matCercado(x, bTipo);
      const mReqUp = R.marcoCercado(x, bTipo);
      const bloqUpMarco = mReqUp != null && R.marcoFazenda(x) < mReqUp;
      const podeUp = !visitando && !bloqUpMarco && custoUp != null && lista.length > 0 && saldo != null && saldo >= custoUp && R.temMateriais(x, matUp);
      h += `<div class="cassino-painel-faz-topo"><span class="icone" style="${ICONE_CONSTRUCAO[tipo]}"></span><div><h4>${p.nome} <small class="cercado-nv-tag">Nv. ${nvCerc + 1}/${R.CERCADO_MAX + 1}</small></h4><small>${lista.length} de ${b.max} ${b.nome.toLowerCase()}s · dá ${qtdB > 1 ? qtdB + ' ' : ''}${R.ITENS[b.da].nome.toLowerCase()}${qtdB > 1 ? 's' : ''} em ${fmtTempo(durB)}${nvCerc > 0 ? ` (${R.CERCADO_EFEITOS[nvCerc].desc})` : ''}</small></div>`
        + `<button type="button" class="cassino-botao pequeno so-icone" data-fechar-painel-faz aria-label="Fechar">${ICONE_FECHAR}</button></div>`;
      h += '<ul class="hd-bichos-grade">' + lista.map((a, idx) => {
        const pronto = R.bichoPronto(a, bTipo, t, x);
        const faminto = a.comeu == null;
        const nomeA = R.nomeBicho(a, bTipo, idx);
        const pct = pronto ? 100 : faminto ? 0 : Math.min(100, Math.max(0, (t - a.comeu) / durB * 100));
        const falta = !pronto && !faminto ? fmtTempo(a.comeu + durB - t) : '';
        const cls = pronto ? 'pronto' : faminto ? 'fome' : 'produzindo';
        const badge = pronto
          ? `<span class="hd-bicho-badge ok" style="${iconeItem(b.da, 1)}"></span>`
          : faminto ? `<span class="hd-bicho-badge fome" style="${iconeItem('racao', 1)}"></span>` : '';
        const lbl = pronto ? `+${qtdB} pronto!` : faminto ? 'Com fome' : falta;
        return `<li class="hd-bicho-card ${cls}">`
          + `<div class="hd-bicho-av" style="${ICONE_BICHO[bTipo]}">${badge}</div>`
          + `<strong class="hd-bicho-nome">${esc(nomeA)}</strong>`
          + `<span class="hd-bicho-st">${lbl}</span>`
          + `<div class="hd-bicho-prog"><i style="width:${pct}%"></i></div>`
          + '</li>';
      }).join('') + '</ul>';
      h += '<div class="painel-acoes">';
      if (prontos) h += `<button type="button" class="cassino-botao verde" data-bicho="${bTipo}" data-bicho-acao="recolher">Recolher ${prontos * qtdB} ${R.ITENS[b.da].nome.toLowerCase()}(s)</button>`;
      if (fome) h += `<button type="button" class="cassino-botao ouro" data-bicho="${bTipo}" data-bicho-acao="alimentar" ${podeAlimentar ? '' : 'disabled'}>Dar ração (${fome})</button>`;
      h += '</div>';
      h += `<p class="painel-dica">${fome && !podeAlimentar ? `Falta ração na despensa (tem ${fmt(racao)}). Faça ração no moinho.` : `Você tem ${fmt(racao)} ração(ões) na despensa.`}</p>`;
      if (custoMais != null) {
        h += `<div class="painel-rodape"><span>Adicionar mais 1 ${b.nome.toLowerCase()}</span>`
          + `<button type="button" class="cassino-preco${podeMais ? ' pode' : ''}" data-tipo="bicho" data-id="${bTipo}" ${podeMais ? '' : 'aria-disabled="true"'}>${fmt(custoMais)}</button></div>`;
      }
      if (!visitando) {
        if (custoUp != null) {
          const proxDesc = R.CERCADO_EFEITOS[nvCerc + 1].desc;
          const tagMarco = bloqUpMarco ? ` <span class="receita-marco-tag">🔒 Marco ${mReqUp}</span>` : '';
          h += `<div class="painel-rodape cercado-up-linha"><div><span>Melhorar cercado → <b>Nv. ${nvCerc + 2}/5</b> (${proxDesc})${tagMarco}</span>${htmlMateriaisReq(x, matUp)}${bloqUpMarco ? '' : atalhoMaterial(x, matUp)}</div>`
            + `<button type="button" class="cassino-preco${podeUp ? ' pode' : ''}" data-melhorar-cercado="${bTipo}" ${podeUp ? '' : 'aria-disabled="true"'}>${ICONE_COIN}<span>${fmt(custoUp)}</span></button></div>`;
        } else {
          h += `<div class="painel-rodape cercado-up-linha"><span>Cercado no nível máximo (Nv. 5/5 · ${R.CERCADO_EFEITOS[nvCerc].desc})</span><span class="cercado-max-tag">★ MÁX</span></div>`;
        }
      }
    } else {
      const f = R.FABRICAS[tipo], fab = x.fabricas?.[tipo];
      const prontos = R.prontosFabrica(fab, t).reduce((n, it) => n + R.fazDe(x, it.receita), 0);
      const rodandoLista = fab.fila.filter(it => it.fim > t).sort((a, c) => a.fim - c.fim);
      const rodando = rodandoLista[0];
      const mestre = R.nivelMaestria(x, tipo), horasM = ((x.maestria?.[tipo] || 0) / HORA).toFixed(1).replace('.', ',');
      const proxMeta = R.MAESTRIA_METAS[mestre] ? `${R.MAESTRIA_METAS[mestre] / HORA}h` : 'máx';
      let fila = fab.fila.map(it => {
        const dur = R.tempoReceita(x, it.receita), feito = it.fim <= t;
        const prog = feito ? 1 : Math.min(1, Math.max(0, 1 - (it.fim - t) / dur));
        const quando = feito ? 'pronto' : fmtTempo(it.fim - t);
        return `<span class="slot${feito ? ' pronto' : ' assando'}" title="${R.ITENS[it.receita].nome}: ${quando}"><span class="mini" style="${iconeItem(it.receita, 2)}"></span><i style="--p:${prog}"></i><small>${quando}</small></span>`;
      }).join('');
      for (let j = fab.fila.length; j < R.filaDe(x, tipo); j++) fila += '<span class="slot vazio"></span>';
      const receitasLista = Object.entries(R.RECEITAS)
        .filter(([, r]) => r.fabrica === tipo)
        .sort(([ka], [kb]) => (R.erroMarco(x, 'receita', ka) ? 1 : 0) - (R.erroMarco(x, 'receita', kb) ? 1 : 0) || R.marcoNecessario('receita', ka) - R.marcoNecessario('receita', kb));
      const receitasAtivas = [], receitasFuturas = [];
      for (const [k, r] of receitasLista) {
        const errMarco = R.erroMarco(x, 'receita', k);
        if (errMarco) {
          const mReq = R.marcoNecessario('receita', k);
          const mNome = R.MARCOS_FAZENDA[mReq - 1].nome;
          receitasFuturas.push(`<button type="button" class="receita bloqueada" disabled aria-label="${R.ITENS[k].nome} — ${errMarco}">`
            + `<span class="mini" style="${iconeItem(k, 1.5)}"></span><b>${R.ITENS[k].nome}</b><small><span class="receita-marco-tag">Marco ${mReq} · ${mNome}</span></small></button>`);
          continue;
        }
        const temIngs = Object.entries(r.pede).every(([c, q]) => R.quanto(x, c) >= q - 1e-9);
        const filaLivre = fab.fila.length < R.filaDe(x, tipo);
        const pode = temIngs && filaLivre;
        const pede = Object.entries(r.pede).map(([c, q]) => {
          const tem = Math.floor(R.quanto(x, c));
          if (tem >= q) {
            return `<span class="ing" title="${R.nomeDe(c)}: tem ${tem} de ${q}"><span class="mini" style="${iconeItem(c, 1)}"></span>${tem}/${q}</span>`;
          }
          return `<span class="ing falta clicavel" data-ir-origem="${c}" title="Falta ${R.nomeDe(c)} (${tem}/${q}) — clique pra ir produzir"><span class="mini" style="${iconeItem(c, 1)}"></span>${tem}/${q} →</span>`;
        }).join('');
        const dur = R.tempoReceita(x, k);
        receitasAtivas.push(`<button type="button" class="receita${pode ? '' : ' indisponivel'}" data-produzir="${k}" ${pode ? '' : 'aria-disabled="true"'} aria-label="Fazer ${R.ITENS[k].nome} com ${listaItens(r.pede)}, ${fmtTempo(dur)}">`
          + `<span class="mini" style="${iconeItem(k, 1.5)}"></span><b>${R.ITENS[k].nome}${R.fazDe(x, k) > 1 ? ` ×${R.fazDe(x, k)}` : ''}</b><small>${pede} · ${fmtTempo(dur)}</small></button>`);
      }
      const receitas = receitasAtivas.join('')
        + (receitasFuturas.length ? `<details class="receitas-futuras-det"><summary>🔒 ${receitasFuturas.length} receita${receitasFuturas.length === 1 ? '' : 's'} em Marcos futuros</summary><div class="receitas">${receitasFuturas.join('')}</div></details>` : '');
      const cFila = R.custoFila(x, tipo), mFila = R.materiaisFila(x, tipo);
      const podeFila = cFila != null && saldo != null && saldo >= cFila && R.temMateriais(x, mFila);
      const pctM = R.MAESTRIA_METAS[mestre] ? Math.min(100, (x.maestria?.[tipo] || 0) / R.MAESTRIA_METAS[mestre] * 100) : 100;
      h += `<div class="cassino-painel-faz-topo"><span class="icone" style="${ICONE_CONSTRUCAO[tipo]}"></span><div><h4>${f.nome} <span class="maestria-est" title="Maestria (${horasM}h/${proxMeta}): ★ +10% pedidos · ★★ -15% tempo · ★★★ 15% dobro">${'★'.repeat(mestre)}<i>${'★'.repeat(3 - mestre)}</i></span></h4><small>${R.filaDe(x, tipo)} espaços (produção paralela) · Maestria ${horasM}h/${proxMeta}</small><div class="hd-maestria-barra"><i style="width:${pctM}%"></i></div></div>`
        + `<button type="button" class="cassino-botao pequeno so-icone" data-fechar-painel-faz aria-label="Fechar">${ICONE_FECHAR}</button></div>`;
      h += `<div class="fila-linha"><span class="fila">${fila}</span>`
        + (prontos ? `<button type="button" class="cassino-botao pequeno verde" data-recolher-fabrica="${tipo}">Recolher ${prontos}</button>` : '')
        + '</div>';
      h += `<p class="fila-status">${rodando ? `${rodandoLista.length > 1 ? `${rodandoLista.length} produzindo · próximo (${R.ITENS[rodando.receita].nome})` : R.ITENS[rodando.receita].nome} em ${fmtTempo(rodando.fim - t)}` : prontos ? `${prontos} pronto(s) pra recolher!` : 'Tudo livre — clique numa receita abaixo pra produzir ao mesmo tempo.'}</p>`;
      h += `<div class="receitas">${receitas}</div>`;
      // Mestre de Fábrica (Especialista): desbloqueia em Maestria ★ (4h), opera 1/2/3 espaços (+1 com Supervisor)
      const esp = R.ESPECIALISTAS[tipo];
      if (esp) {
        const cfgEsp = x.especialistas?.[tipo];
        if (!cfgEsp) {
          const liberado = mestre >= 1;
          const podeEsp = liberado && saldo != null && saldo >= esp.custo && (x.vales || 0) >= esp.vales;
          h += `<div class="esp-box"><div class="esp-topo"><div><strong>${esp.nome}</strong>`
            + `<small>${liberado ? `Automatiza 1 espaço agora (sobe p/ 2 em ★★ e 3 em ★★★${x.niveis.coletor ? ', +1 do Supervisor' : ''})` : 'Desbloqueia em Maestria ★ (4h) · automatiza receitas com meta de estoque'}</small></div>`
            + `<button type="button" class="cassino-preco${podeEsp ? ' pode' : ''}" data-contratar-esp="${tipo}" ${podeEsp ? '' : 'aria-disabled="true"'}>${ICONE_COIN}<span>${fmt(esp.custo)} · ✉${esp.vales}</span></button></div></div>`;
        } else {
          const vagasAuto = R.vagasAutoEspecialista(x, tipo);
          const recsFab = Object.entries(R.RECEITAS).filter(([rk, r]) => r.fabrica === tipo && !R.erroMarco(x, 'receita', rk));
          const chipsRec = recsFab.map(([rk]) => {
            const on = (cfgEsp.dono || cfgEsp.receitas)?.includes(rk);
            return `<button type="button" class="esp-chip${on ? ' ativo' : ''}" data-esp-rec="${rk}" data-esp-fab="${tipo}" aria-pressed="${String(Boolean(on))}"><span class="mini" style="${iconeItem(rk, 1)}"></span><span>${R.ITENS[rk].nome}</span></button>`;
          }).join('');
          const metasHtml = R.METAS_ESTOQUE.map(m => {
            const on = (cfgEsp.meta || 0) === m;
            return `<button type="button" class="esp-meta-btn${on ? ' ativo' : ''}" data-esp-meta="${m}" data-esp-fab="${tipo}" aria-pressed="${String(on)}">${m === 0 ? '∞' : m}</button>`;
          }).join('');
          h += `<div class="esp-box ativo"><div class="esp-topo"><div><strong>${esp.nome} <span class="esp-vagas">${vagasAuto} vaga${vagasAuto > 1 ? 's' : ''} auto</span></strong>`
            + `<small>${cfgEsp.pausado ? 'Pausado — clique em Retomar pra voltar a produzir.' : cfgEsp.dono ? `O Ministro põe na frente: ${cfgEsp.receitas.map(rk => R.ITENS[rk].nome).join(', ')}. As suas seguem marcadas.` : 'Mantém as receitas marcadas rodando até a meta (nas horas do fazendeiro).'}</small></div>`
            + `<button type="button" class="cassino-botao pequeno${cfgEsp.pausado ? ' verde' : ''}" data-esp-pausar="${tipo}">${cfgEsp.pausado ? 'Retomar' : 'Pausar'}</button></div>`
            + `<div class="esp-sec"><span class="esp-lbl">Receitas:</span><div class="esp-recs">${chipsRec}</div></div>`
            + `<div class="esp-sec"><span class="esp-lbl">Meta de estoque:</span><div class="esp-metas">${metasHtml}</div></div></div>`;
        }
      }
      if (tipo === 'moinho') {
        const cMoinho = R.custoMelhoria(x, 'moinho');
        if (cMoinho != null) {
          const nM = x.niveis.moinho || 0, proxNv = nM + 1;
          const proxFila = R.MELHORIAS.moinho.valores[proxNv];
          const podeM = saldo != null && saldo >= cMoinho;
          const bonusFar = proxNv === 2 ? ' · Farinha/Açúcar 2→3' : '';
          h += `<div class="hd-upgrade"><div class="hd-upgrade-info"><strong>Melhorar Moinho → ${proxFila} espaços</strong><small>-${proxNv * 10}% tempo em tudo · Ração ${3 + nM}→${3 + proxNv}${bonusFar}</small></div>`
            + `<button type="button" class="cassino-preco${podeM ? ' pode' : ''}" data-tipo="melhoria" data-id="moinho" ${podeM ? '' : 'aria-disabled="true"'}>${ICONE_COIN}<span>${fmt(cMoinho)}</span></button></div>`;
        } else {
          h += `<div class="hd-upgrade"><div class="hd-upgrade-info"><strong>Moinho no máximo</strong><small>${R.filaDe(x, 'moinho')} espaços · -30% tempo · Ração ×${R.fazDe(x, 'racao')} · Farinha/Açúcar ×${R.fazDe(x, 'farinha')}</small></div><button type="button" class="cassino-preco feito" disabled>Máximo</button></div>`;
        }
      } else if (cFila != null) {
        h += `<div class="hd-upgrade"><div class="hd-upgrade-info"><strong>Melhorar ${f.nome} → ${R.filaDe(x, tipo) + 1} espaços</strong>${htmlMateriaisReq(x, mFila)}${atalhoMaterial(x, mFila)}</div>`
          + `<button type="button" class="cassino-preco${podeFila ? ' pode' : ''}" data-expandir-fila="${tipo}" ${podeFila ? '' : 'aria-disabled="true"'}>${ICONE_COIN}<span>${fmt(cFila)}</span></button></div>`;
      } else {
        h += `<div class="hd-upgrade"><div class="hd-upgrade-info"><strong>${f.nome} no máximo</strong><small>${R.filaDe(x, tipo)} espaços simultâneos</small></div><button type="button" class="cassino-preco feito" disabled>Máximo</button></div>`;
      }
    }
    por(pop, h);
    manterPainelNaTela();
  }

  function desenharMateriais(x, t) {
    const el = $('.cassino-materiais');
    if (!el) return;
    el.hidden = cena !== 'roca' || Boolean(visitando);
    if (el.hidden) return;
    const mats = x.materiais || {};
    const turboFalta = x.turboAte && x.turboAte > t ? x.turboAte - t : 0;
    const itens = Object.entries(R.MATERIAIS).map(([k, m]) =>
      `<span class="mat-chip" title="${m.nome} — usado em melhorias e trocável no Jornal"><span class="mini" style="${iconeItem(k, 1.2)}"></span><b>${fmt(mats[k] || 0)}</b><small>${m.nome}</small></span>`
    ).join('');
    por(el, `<div class="cassino-cartao-topo"><h3>Materiais & Vales</h3><span class="vales-pill" title="Vales-Agradecimento (${x.valesHoje || 0}/${R.VALES_DIA} hoje)">✉ <b>${fmt(x.vales || 0)}</b></span></div>`
      + `<div class="mats-grade">${itens}</div>`
      + (turboFalta ? `<p class="turbo-aviso">⚡ Adubo Turbo 2× ativo por ${fmtTempo(turboFalta)}</p>` : '')
      + `<div class="mats-rodape"><small>Troque sobras com amigos no Jornal</small><button type="button" class="cassino-botao pequeno ouro" data-abrir-correio>Correio</button></div>`);
  }

  // Despensa compacta na coluna da direita (as fábricas ficam no painel de cada construção).
  // Mantém a venda na feira dos itens (data-vender-item) dentro do resumo expansível.
  function desenharDespensa(x) {
    if (visitando || !x.despensa) return;
    const el = $('.cassino-despensa');
    const cap = R.capacidadeDespensa(x), total = R.totalDespensa(x);
    const minCoz = R.COZINHA_RESERVA + 1;
    const upgradeItens = new Set(Object.values(R.UPGRADE_BAR).flat());
    let chips = '', lista = '', algum = false;
    for (const [k, it] of Object.entries(R.ITENS)) {
      const q = Math.floor(x.despensa[k] || 0);
      if (!q) continue;
      algum = true;
      chips += `<span class="despensa-chip" title="${it.nome}: ${fmt(q)}"><span class="mini" style="${iconeItem(k, 1.1)}"></span><b>${fmt(q)}</b></span>`;
      const valor = Math.floor(q * it.valor * R.VENDA_DIRETA + (x.troco || 0) + 1e-6);
      let barTag = '';
      if (x.niveis.bar && Object.hasOwn(R.COZINHA, k)) {
        if (q >= minCoz) {
          barTag = upgradeItens.has(k)
            ? `<span class="bar-tag art" title="Substitui a fruta crua no Bar (vende o prato e guarda ${R.COZINHA_RESERVA} de reserva)">★ No Bar</span>`
            : `<span class="bar-tag ok" title="Vendendo na Cozinha do Bar (guarda ${R.COZINHA_RESERVA} de reserva)">No Bar</span>`;
        } else {
          barTag = `<span class="bar-tag res" title="A Cozinha do Bar sempre guarda ${R.COZINHA_RESERVA} — começa a vender a partir de ${minCoz}">${q}/${minCoz} p/ Bar</span>`;
        }
      }
      lista += `<li><span class="mini" style="${iconeItem(k)}"></span><span class="cel-nome">${it.nome}${barTag}</span><b>${fmt(q)}</b><button type="button" class="cassino-botao pequeno" data-vender-item="${k}" aria-label="Vender ${q} ${it.nome} na feira por ${fmt(valor)}">Vender ${fmt(valor)}</button></li>`;
    }
    if (!algum) lista = '<li class="vazio">Vazia. Clique no moinho ou cercado na fazenda pra produzir.</li>';
    const aviso = total >= cap ? '<p class="cassino-aviso">Despensa cheia: o que fica pronto espera no bicho ou na fábrica.</p>' : '';
    const dicaBar = x.niveis.bar ? `<p class="despensa-bar-dica">Cozinha do Bar: guarda <b>${R.COZINHA_RESERVA}</b> de cada item — vende no Bar a partir de <b>${minCoz}</b>.</p>` : '';
    const sumario = `<span class="despensa-titulo"><b>Despensa</b><small>${fmt(total)}/${fmt(cap)}</small></span>`
      + (chips ? `<span class="despensa-chips">${chips}</span>` : '<span class="despensa-vazio-tag">vazia</span>');
    const corpo = `<div class="cassino-barra"><div style="width:${Math.min(100, total / cap * 100)}%"></div></div>${dicaBar}${aviso}<ul>${lista}</ul>`;
    let det = el.querySelector('.cassino-despensa-det');
    if (!det) {
      el.innerHTML = `<details class="cassino-despensa-det"><summary></summary><div class="despensa-corpo"></div></details>`;
      det = el.querySelector('.cassino-despensa-det');
    }
    por(det.querySelector('summary'), sumario);
    por(det.querySelector('.despensa-corpo'), corpo);
  }

  // Põe o balão ao lado do botão que abriu (ou fora do painel lateral da fazenda), sem sair da janela.
  function posicionarPop(pop, alvo) {
    pop.hidden = false;
    const r = alvo.getBoundingClientRect();
    const painel = alvo.closest?.('.cassino-painel-faz');
    const rRef = painel ? painel.getBoundingClientRect() : r;
    let left = rRef.right + 10;
    if (left + pop.offsetWidth > innerWidth - 8) left = rRef.left - pop.offsetWidth - 10;
    if (left < 8) left = Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, (innerWidth - pop.offsetWidth) / 2));
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(Math.max(8, Math.min(innerHeight - pop.offsetHeight - 8, r.top)))}px`;
  }
  // Formulário de pôr à venda, no mesmo balão das sementes.
  function abrirBarraca(vaga, alvo, itemPre = null) {
    const pop = $('.cassino-sementes');
    const demMapa = new Map((dadosJornal?.demanda || []).map(d => [d.item, d]));
    const opcoes = [...Object.keys(R.MATERIAIS), ...Object.keys(R.CULTURAS), ...Object.keys(R.ITENS)]
      .filter(k => Math.floor(R.quanto(e, k)) >= 1)
      .sort((a, b) => Number(demMapa.has(b)) - Number(demMapa.has(a)) || (demMapa.get(b)?.amigos || 0) - (demMapa.get(a)?.amigos || 0));
    if (!opcoes.length) return showToast('Nada pra vender ainda: colha ou recolha alguma coisa.');
    pop.innerHTML = `<p class="pop-titulo">Pôr à venda</p><form class="barraca-form" data-vaga="${vaga}">`
      + `<label>O quê <select data-campo="item">${opcoes.map(k => {
        const dm = demMapa.get(k);
        const art = R.nivelArtesanalItem(e, k);
        const pref = dm ? '🔥 ' : '';
        const suf = `${dm ? ` · ${dm.amigos} ${dm.amigos === 1 ? 'amigo quer' : 'amigos querem'}` : ''}${art ? ` · ${'★'.repeat(art)}` : ''}`;
        return `<option value="${k}"${itemPre === k ? ' selected' : ''}>${pref}${R.nomeDe(k)} (tem ${fmt(Math.floor(R.quanto(e, k)))}${suf})</option>`;
      }).join('')}</select></label>`
      + `<label>Quantos (até ${R.BARRACA.maxQtd}) <input data-campo="qtd" type="number" inputmode="numeric" min="1" step="1" value="1"></label>`
      + `<span class="barraca-qtd-atalhos"><button type="button" data-barraca-qtd="1">1</button><button type="button" data-barraca-qtd="5">5</button><button type="button" data-barraca-qtd="10">10</button><button type="button" data-barraca-qtd="25">25</button><button type="button" data-barraca-qtd="max">Máx</button></span>`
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
    if (mudou === 'item') {
      const sug = Math.min(max, R.ehCultura(item) ? 10 : R.ehMaterial(item) ? 2 : 5);
      qtdEl.value = Math.max(1, sug);
      delete form.dataset.precoMexido;
    }
    pop.querySelectorAll('[data-barraca-qtd]').forEach(bt => {
      const v = bt.dataset.barracaQtd;
      if (v === 'max') { bt.textContent = 'Máx'; bt.title = `Máximo (${max})`; bt.disabled = max < 1; }
      else bt.disabled = Number(v) > max;
    });
    if (mudou === 'preco') form.dataset.precoMexido = '1';
    const qtd = Number(qtdEl.value), qtdOk = qtdEl.value !== '' && Number.isInteger(qtd) && qtd >= 1 && qtd <= max;
    const [min, maxP] = R.faixaPreco(item, qtdOk ? qtd : 1);
    const justo = Math.max(1, Math.round(R.valorDe(item) * (qtdOk ? qtd : 1)));
    precoEl.min = min; precoEl.max = maxP;
    if (qtdOk && mudou !== 'preco' && !form.dataset.precoMexido) precoEl.value = Math.min(maxP, Math.max(min, justo));
    const preco = Number(precoEl.value), precoOk = precoEl.value !== '' && Number.isInteger(preco) && preco >= min && preco <= maxP;
    qtdEl.toggleAttribute('aria-invalid', !qtdOk); precoEl.toggleAttribute('aria-invalid', qtdOk && !precoOk);
    const artNv = R.nivelArtesanalItem(e, item);
    const artTxt = artNv > 0 ? ` · ${'★'.repeat(artNv)} Artesanal (+${Math.round(R.ARTESANAL_BONUS[artNv] * 100)}% pros amigos!)` : '';
    const faixa = pop.querySelector('.faixa');
    faixa.classList.toggle('erro', !qtdOk || !precoOk);
    faixa.textContent = !qtdOk ? `Quantidade de 1 a ${fmt(max)}.` : `De ${fmt(min)} a ${fmt(maxP)} coins (justo: ${fmt(justo)})${artTxt}`;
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
    const pop = $('.cassino-sementes');
    if (ev.target.closest('[data-fechar-sementes]')) { pop.hidden = true; return; }
    const bQtd = ev.target.closest('[data-barraca-qtd]');
    if (bQtd) {
      const campo = pop.querySelector('.barraca-form [data-campo="qtd"]');
      if (!campo) return;
      const max = Number(campo.max) || 1;
      campo.value = bQtd.dataset.barracaQtd === 'max' ? max : Math.min(max, Number(bQtd.dataset.barracaQtd) || 1);
      ajustarBarraca(pop, 'qtd');
      return;
    }
    const parte = ev.target.closest('[data-venda-parte]');
    if (!parte) return;
    const campo = pop.querySelector('.venda-form [data-campo="qtd"]');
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
  const humanoTiny = (arq, vel = 18) => ({
    w: 16, h: 17, esc: 1.25, pe: [8, 16],
    direcoes: { baixo: 0, cima: 1, esquerda: 2, direita: 3 }, vel,
    andar: { url: `cassino/${arq}.png`, folha: [48, 68], q: [0, 1, 0, 2], ms: 150 },
    parado: { url: `cassino/${arq}.png`, folha: [48, 68], q: [0], ms: 450 },
    gesto: { url: `cassino/${arq}.png`, folha: [48, 68], q: [1, 2, 0], ms: 180, vezes: 2 },
  });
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
    // Mestres de Fábrica + Ministro da Colheita (Tiny Characters Set, CC0 · 48×68)
    ministro: humanoTiny('ministro', 17),
    despenseiro: humanoTiny('despenseiro', 17),
    mestre_moinho: humanoTiny('mestre_moinho', 16),
    mestre_padaria: humanoTiny('mestre_padaria', 16),
    mestre_laticinio: humanoTiny('mestre_laticinio', 16),
    mestre_cafeteria: humanoTiny('mestre_cafeteria', 16),
    mestre_confeitaria: humanoTiny('mestre_confeitaria', 16),
    mestre_cozinha: humanoTiny('mestre_cozinha', 16),
    ...bichoVA('pintinho', 'pintinho', 16, 'galinheiro', 10),
    ...bichoVA('vaca', 'vaca', 24, 'pasto', 7),
    ...bichoVA('vaca-marrom', 'vaca-marrom', 24, 'pasto', 7),
    abelha: {
      w: 16, h: 16, pe: [8, 15], direcoes: DIRECAO_VA, area: 'apiario', vel: 16,
      andar: { url: 'cassino/abelha.png', folha: [48, 64], q: [0, 1, 2, 1], ms: 110 },
      parado: { url: 'cassino/abelha.png', folha: [48, 64], q: [0, 1], ms: 180 },
      gesto: { url: 'cassino/abelha.png', folha: [48, 64], q: [0, 1, 2], ms: 100, vezes: 2 },
    },
    porco: {
      w: 24, h: 24, pe: [12, 23], direcoes: DIRECAO_VA, area: 'chiqueiro', vel: 9,
      andar: { url: 'cassino/porco.png', folha: [72, 96], q: [0, 1, 2, 1], ms: 160 },
      parado: { url: 'cassino/porco.png', folha: [72, 96], q: [1], ms: 400 },
      gesto: { url: 'cassino/porco.png', folha: [72, 96], q: [1, 0, 1, 2], ms: 200, vezes: 2 },
    },
  };
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
  let bichos = [], filaFazendeiro = [], filaTratador = [], plantios = { chave: null, de: [], bichos: {} };
  const popCanteiros = new Map(), visualCanteiro = new Map(), colhidosManual = new Map();

  function marcarPopCanteiro(i, cls = 'pop-colher') {
    popCanteiros.set(i, { cls, ate: performance.now() + 420 });
    const btn = raiz.querySelector(`.faz-canteiro[data-canteiro="${i}"]`);
    if (btn) { btn.classList.remove('pop-plantar', 'pop-colher'); void btn.offsetWidth; btn.classList.add(cls); }
  }
  function enfileirarFazendeiro(tipo, i, cultura) {
    // Se já estava pré-posicionado esperando este canteiro e agora colheu, promove pra 'colher'
    const ex = filaFazendeiro.find(t => t.i === i);
    if (ex) { if (tipo === 'colher') { ex.tipo = 'colher'; ex.cultura = cultura; } return; }
    if (tipo === 'esperar' && filaFazendeiro.length > 0) return;
    if (filaFazendeiro.length >= 12) filaFazendeiro.shift();
    filaFazendeiro.push({ tipo, i, cultura });
  }
  function enfileirarTratador(tipo, alvoTipo, item) {
    if (filaTratador.length >= 6) filaTratador.shift();
    filaTratador.push({ tipo, alvoTipo, item });
  }
  function centroPeca(x, tipo) {
    const pos = x?.fazendaLayout?.[tipo]?.[0], p = R.PECAS_FAZENDA[tipo];
    if (!pos || !p) return null;
    return [pos[0] * C + p.w * C / 2, pos[1] * C + p.h * C / 2];
  }
  function particulasFazenda(fx, fy, tipo = 'colheita', n = 5) {
    if (semMovimento.matches) return;
    const fxEl = $('.cassino-fazenda-fx');
    if (!fxEl || $('.cassino-cena[data-cena="roca"]')?.hidden) return;
    for (let k = 0; k < n; k++) {
      const p = document.createElement('span');
      p.className = `faz-particula ${tipo}`;
      if (tipo === 'coracao') p.textContent = '♥';
      const ang = (Math.PI * 2 * k) / n + (Math.random() - 0.5) * 0.6;
      const dist = tipo === 'coracao' ? 10 + Math.random() * 10 : 7 + Math.random() * 12;
      const vx = Math.cos(ang) * dist;
      const vy = tipo === 'coracao' ? -(10 + Math.random() * 14) : Math.sin(ang) * dist - 6;
      p.style.setProperty('--sx', fx + (Math.random() - 0.5) * 6);
      p.style.setProperty('--sy', fy + (Math.random() - 0.5) * 4);
      p.style.setProperty('--vx', vx.toFixed(1));
      p.style.setProperty('--vy', vy.toFixed(1));
      fxEl.append(p);
      setTimeout(() => p.remove(), tipo === 'coracao' ? 880 : 650);
    }
  }
  function voarItemFazenda(k, fx, fy, destinoTipo = 'celeiro', qtd = 1) {
    if (semMovimento.matches || !k) return;
    const fxEl = $('.cassino-fazenda-fx');
    if (!fxEl || $('.cassino-cena[data-cena="roca"]')?.hidden) return;
    const x = vendo();
    const ehMat = R.ehMaterial(k);
    const dest = ehMat ? [fx, Math.max(16, fy - 34)]
      : (destinoTipo === 'celeiro' || destinoTipo === 'despensa') ? (centroPeca(x, 'celeiro') || [360, 48])
      : (centroPeca(x, 'barraquinha') || [fx, Math.max(16, fy - 30)]);
    const vezes = Math.max(1, Math.min(3, qtd));
    for (let i = 0; i < vezes; i++) {
      setTimeout(() => {
        if (!fxEl.isConnected) return;
        const el = document.createElement('span');
        el.className = `faz-voo-item${ehMat ? ' material' : ''}`;
        el.setAttribute('style', iconeItem(k, 1.4));
        const ox = fx + (Math.random() - 0.5) * 8, oy = fy + (Math.random() - 0.5) * 6;
        el.style.setProperty('--sx', ox.toFixed(1));
        el.style.setProperty('--sy', oy.toFixed(1));
        el.style.setProperty('--dx', (dest[0] - ox).toFixed(1));
        el.style.setProperty('--dy', (dest[1] - oy).toFixed(1));
        fxEl.append(el);
        setTimeout(() => {
          el.remove();
          if (i === vezes - 1) {
            pulsarCartao(ehMat ? '.cassino-materiais' : destinoTipo === 'despensa' ? '.cassino-despensa' : '.cassino-celeiro');
            pulsarHud(comLadoFaz() ? `.fz-grupo-cab[data-faz-estoque="${ehMat ? 'materiais' : destinoTipo === 'despensa' ? 'despensa' : 'colheita'}"]` : '[data-faz-estoque]');
          }
        }, ehMat ? 980 : 760);
      }, i * 75);
    }
    if (ehMat) {
      const [tx, ty] = pontoTelaFaz(fx, fy);
      anunciarMaterialRaro(k, tx, ty);
    }
  }
  function atualizarBadgeTarefa(b, item) {
    let badge = b.el.querySelector('.faz-tarefa-badge');
    if (!item) { if (badge) badge.remove(); return; }
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'faz-tarefa-badge';
      badge.innerHTML = '<i></i>';
      b.el.append(badge);
    }
    badge.firstElementChild.setAttribute('style', iconeItem(item, 1));
  }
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
    if (x.niveis.fazendeiro) novo('fazendeiro', ...livreMaisPerto(x, [140, FRENTE]));
    // tratador: anda entre os cercados e as fábricas
    if (x.niveis.tratador) novo('tratador', ...livreMaisPerto(x, [200, FRENTE + 40]));
    // Despenseiro: perto do celeiro, onde ficam os limites dele
    if (x.niveis.despenseiro) {
      const pos = x.fazendaLayout?.celeiro?.[0], pc = R.PECAS_FAZENDA.celeiro;
      novo('despenseiro', ...livreMaisPerto(x, pos ? [pos[0] * C + pc.px[0] / 2, (pos[1] + pc.h) * C + 6] : [230, FRENTE + 30]));
      bichos.at(-1).el.title = 'Despenseiro';
    }
    // Ministro da Colheita: presente na fazenda enquanto o contrato diário de 24h estiver ativo
    if (R.ministroAtivo(x, agora())) {
      novo('ministro', ...livreMaisPerto(x, [170, FRENTE + 20]));
      const mNpc = bichos.at(-1);
      const nvM = R.nivelMinistro(x);
      const dirNome = R.MINISTRO_DIRETRIZES[x.ministro?.diretriz]?.nome || 'Lucro máximo';
      const diag = x.ministro?.diag;
      const diagTxt = diag?.gargalo
        ? ` · Gargalo: ${R.nomeDe(diag.gargalo.item)} (${diag.gargalo.tem}/${diag.gargalo.precisa})`
        : diag?.foco?.length ? ` · Foco: ${diag.foco.map(k => R.nomeDe(k)).join(', ')}` : '';
      mNpc.el.title = `Ministro da Colheita (Nv. ${nvM.nivel}/3 ${nvM.titulo}) · ${dirNome}${diagTxt}`;
    }
    // Mestres de Fábrica contratados: trabalham visíveis na frente da própria fábrica
    for (const [fabId, esp] of Object.entries(R.ESPECIALISTAS)) {
      if (!x.especialistas?.[fabId]) continue;
      const pos = x.fazendaLayout?.[fabId]?.[0];
      if (!pos) continue;
      const p = R.PECAS_FAZENDA[fabId];
      const [fx, fy] = livreMaisPerto(x, [pos[0] * C + p.px[0] / 2 - 8, (pos[1] + p.h) * C + 5]);
      novo(`mestre_${fabId}`, fx, fy);
      const npc = bichos.at(-1);
      npc.fabrica = fabId;
      npc.el.title = `${esp.nome} (${R.FABRICAS[fabId].nome})`;
    }
    // 5.2: um sprite por bicho comprado, andando dentro da posição atual do galinheiro/curral
    const galinhas = Math.min(R.BICHOS.galinha.max, x.bichos?.galinha?.length || 0), vacas = Math.min(R.BICHOS.vaca.max, x.bichos?.vaca?.length || 0);
    const abelhas = Math.min(R.BICHOS.abelha.max, x.bichos?.abelha?.length || 0), porcos = Math.min(R.BICHOS.porco.max, x.bichos?.porco?.length || 0);
    const ag = areaCercado(x, 'galinheiro'), ac = areaCercado(x, 'curral');
    const aa = areaCercado(x, 'apiario'), ap = areaCercado(x, 'chiqueiro');
    if (ag && galinhas) {
      for (let i = 0; i < galinhas; i++) novo('galinha', ag[0] + (i % 4) * 22 + 4, ag[1] + Math.floor(i / 4) * 10, 0, ['galinha', i]);
      novo('pintinho', ag[2] - 8, ag[3] - 2);
    }
    if (ac && vacas) {
      for (let i = 0; i < vacas; i++) novo(i % 2 ? 'vaca-marrom' : 'vaca', ac[0] + i * (ac[2] - ac[0]) / Math.max(1, vacas - 1 || 1), ac[1] + (i % 2) * (ac[3] - ac[1]), 0, ['vaca', i]);
    }
    if (aa && abelhas) {
      for (let i = 0; i < abelhas; i++) {
        novo('abelha', aa[0] + (i % 2) * 28 + 6, aa[1] + Math.floor(i / 2) * 10, 0, ['abelha', i]);
        bichos.at(-1).polinizando = false;
      }
    }
    if (ap && porcos) {
      for (let i = 0; i < porcos; i++) novo('porco', ap[0] + (i % 3) * 26 + 4, ap[1] + Math.floor(i / 3) * 10, 0, ['porco', i]);
    }
    ultimoTickFazenda = performance.now();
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
    const e = b.sp.esc || 1, x = (b.fx + 8 - b.sp.pe[0] * e) * kFaz;
    const flutuar = b.papel === 'abelha' && !semMovimento.matches ? Math.sin(performance.now() / 220 + (b.dono?.[1] || 0) * 1.7) * 2.2 * kFaz : 0;
    const y = (b.fy + 16 - b.sp.pe[1] * e) * kFaz + flutuar;
    const tr = `translate(${Math.round(x)}px, ${Math.round(y)}px)${vira ? ' scaleX(-1)' : ''}`;
    const z = b.papel === 'abelha' ? 1500 : Math.round(b.fy + 16); // pelo pé; abelhas voam acima das plantações
    if (b.tr !== tr) { b.el.style.transform = tr; b.tr = tr; }
    if (b.z !== z) { b.el.style.zIndex = z; b.z = z; }
  }
  function alvoBicho(b) {
    const x = vendo();
    if (b.papel === 'abelha') {
      const areaApi = areaCercado(x, 'apiario');
      // Alterna entre sair pra polinizar um canteiro plantado / pomar e voltar pras colmeias
      if (!b.polinizando) {
        const destinos = [];
        (x.canteiros || []).forEach((c, idx) => {
          if (!c) return;
          const pt = CANT(idx, x);
          destinos.push([pt.x + 3 + (Math.random() - 0.5) * 6, pt.y - 4 + (Math.random() - 0.5) * 4]);
        });
        const pom = centroPeca(x, 'pomar');
        if (pom && (x.arvores || []).length) {
          destinos.push([pom[0] - 8 + (Math.random() - 0.5) * 44, pom[1] - 12 + (Math.random() - 0.5) * 16]);
        }
        if (destinos.length) {
          b.polinizando = true;
          return sorteio(destinos);
        }
      }
      b.polinizando = false;
      if (areaApi) return [areaApi[0] + Math.random() * (areaApi[2] - areaApi[0]), areaApi[1] + Math.random() * (areaApi[3] - areaApi[1])];
    }
    if (b.fabrica) {
      const pos = x.fazendaLayout?.[b.fabrica]?.[0], p = R.PECAS_FAZENDA[b.fabrica];
      if (pos && p) {
        const dx = (Math.random() - 0.5) * Math.max(24, p.px[0] * 0.75);
        return livreMaisPerto(x, [pos[0] * C + p.px[0] / 2 - 8 + dx, (pos[1] + p.h) * C + 5 + Math.random() * 8]);
      }
    }
    if (b.papel === 'despenseiro') {
      const pos = x.fazendaLayout?.celeiro?.[0], p = R.PECAS_FAZENDA.celeiro;
      if (pos) return livreMaisPerto(x, [pos[0] * C + p.px[0] * Math.random(), (pos[1] + p.h) * C + 6]);
    }
    if (b.papel === 'tratador' || b.papel === 'ministro') {
      const t = agora();
      const prioritarios = [];
      for (const [cerc, bTipo] of Object.entries({ galinheiro: 'galinha', curral: 'vaca', apiario: 'abelha', chiqueiro: 'porco' })) {
        const lista = x.bichos?.[bTipo] || [];
        if (x.fazendaLayout?.[cerc]?.[0] && lista.some(a => a.comeu == null || R.bichoPronto(a, bTipo, t, x))) prioritarios.push(cerc);
      }
      for (const fId of Object.keys(R.FABRICAS)) {
        if (x.fazendaLayout?.[fId]?.[0] && x.fabricas?.[fId]?.fila?.length) prioritarios.push(fId);
      }
      const pool = prioritarios.length ? prioritarios : ['galinheiro', 'curral', 'apiario', 'chiqueiro', 'moinho', 'padaria', 'laticinio', 'cafeteria', 'confeitaria', 'cozinha'];
      const opcoes = pool.map(tipo => x.fazendaLayout?.[tipo]?.[0] && [tipo, x.fazendaLayout[tipo][0]])
        .filter(Boolean).map(([tipo, [px, py]]) => livreMaisPerto(x, [px * C + R.PECAS_FAZENDA[tipo].px[0] / 2 - 8, (py + R.PECAS_FAZENDA[tipo].h) * C + 7]));
      if (opcoes.length) return sorteio(opcoes);
    }
    const mapaArea = { galinheiro: 'galinheiro', pasto: 'curral', apiario: 'apiario', chiqueiro: 'chiqueiro' };
    const area = mapaArea[b.sp.area] ? areaCercado(x, mapaArea[b.sp.area]) : null;
    if (area) return [area[0] + Math.random() * (area[2] - area[0]), area[1] + Math.random() * (area[3] - area[1])];
    const n = x.canteiros.length;
    const cel = x.fazendaLayout?.celeiro?.[0];
    const doCeleiro = cel ? [[102, 158], [76, 162]].map(([dx, dy]) => livreMaisPerto(x, [cel[0] * C + dx, cel[1] * C + dy])) : [];
    const dosCampos = (x.fazendaLayout?.campo || []).map(([px, py]) =>
      livreMaisPerto(x, [px * C + 24 + Math.random() * 80, (py + R.PECAS_FAZENDA.campo.h) * C + 6]));
    const opcoes = [...doCeleiro, ...dosCampos];
    return opcoes.length ? sorteio(opcoes) : [40, FRENTE];
  }
  function gradeFazenda(x) {
    const ter = R.terrenoFazenda(x), g = { w: ter.w, h: ter.h, b: new Uint8Array(ter.w * ter.h) };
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
  let ultimoSomNpc = 0;
  function somNpc(t, fn) {
    if (t - ultimoSomNpc < 380) return;
    ultimoSomNpc = t;
    fn();
  }
  function animarFazenda(t, dt, silencioso = false) {
    if (editandoFaz) return;
    const x = vendo();
    for (const b of bichos) {
      // Fazendeiro: pega tarefa real (colher ou plantar) imediatamente, interrompendo passeio ou 'esperar'!
      const temColheitaFila = filaFazendeiro.some(f => f.tipo !== 'esperar');
      const podePegarTar = !b.tarefa || (b.tarefa.tipo === 'esperar' && temColheitaFila);
      if (!silencioso && b.papel === 'fazendeiro' && podePegarTar && filaFazendeiro.length && b.anim !== 'gesto') {
        // Prioriza 'colher'/'plantar' sobre 'esperar'
        const idxPri = filaFazendeiro.findIndex(f => f.tipo !== 'esperar');
        const tar = filaFazendeiro.splice(idxPri >= 0 ? idxPri : 0, 1)[0];
        b.tarefa = tar;
        b.espera = 0;
        const pt = CANT(tar.i, x);
        const dest = livreMaisPerto(x, [pt.x + 11, pt.y + 24]);
        b.rota = rotaFazenda(x, b, dest);
        b.alvo = b.rota.shift();
        atualizarBadgeTarefa(b, tar.cultura);
        animacao(b, 'andar', t);
      }
      // Tratador: vai cuidar do cercado/fábrica que teve atividade recente
      if (!silencioso && b.papel === 'tratador' && !b.tarefa && filaTratador.length && b.anim !== 'gesto') {
        const tar = filaTratador.shift();
        const pos = x.fazendaLayout?.[tar.alvoTipo]?.[0];
        if (pos) {
          b.tarefa = tar;
          const p = R.PECAS_FAZENDA[tar.alvoTipo];
          const dest = livreMaisPerto(x, [pos[0] * C + p.px[0] / 2 - 8, (pos[1] + p.h) * C + 7]);
          b.rota = rotaFazenda(x, b, dest);
          b.alvo = b.rota.shift();
          atualizarBadgeTarefa(b, tar.item);
          animacao(b, 'andar', t);
        }
      }
      if (!b.alvo) {
        if (b.anim === 'gesto') {
          const terminou = silencioso ? (t - b.t0) >= (b.sp.gesto.q.length * b.sp.gesto.ms * (b.sp.gesto.vezes || 1)) : quadroBicho(b, t);
          if (terminou) {
            if (!silencioso) atualizarBadgeTarefa(b, null);
            animacao(b, 'parado', t);
          }
          continue;
        }
        if (!silencioso) { quadroBicho(b, t); if (b.papel === 'abelha') colocarBicho(b); }
        if (t < b.espera) continue;
        // Depois de colher, o fazendeiro dá uma passada no celeiro pra "guardar"
        if (b.papel === 'fazendeiro' && b.irCeleiro) {
          b.irCeleiro = false;
          const cel = x.fazendaLayout?.celeiro?.[0];
          b.alvo = cel ? livreMaisPerto(x, [cel[0] * C + 76, cel[1] * C + 160]) : alvoBicho(b);
        } else {
          b.alvo = alvoBicho(b);
        }
        if (b.papel === 'tratador' || b.papel === 'fazendeiro' || b.fabrica) { b.rota = rotaFazenda(x, b, b.alvo); b.alvo = b.rota.shift(); }
        animacao(b, 'andar', t);
      }
      const [ax, ay] = b.alvo, dx = ax - b.fx, dy = ay - b.fy, d = Math.hypot(dx, dy);
      const vel = b.papel === 'fazendeiro' ? (b.tarefa ? 64 : 22)
        : b.papel === 'tratador' ? (b.tarefa ? 36 : 18)
        : b.papel === 'abelha' ? 26
        : (b.sp.vel ?? 12);
      const passo = vel * dt;
      if (Math.abs(dx) > 0.5) b.esquerda = dx < 0;
      b.dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'esquerda' : 'direita') : (dy < 0 ? 'cima' : 'baixo');
      if (d <= passo && b.rota?.length) {
        // ponto do meio do caminho: segue sem parar
        b.fx = ax; b.fy = ay; b.alvo = b.rota.shift();
      } else if (d <= passo) {
        b.fx = ax; b.fy = ay; b.alvo = null;
        const temMais = !silencioso && (b.papel === 'fazendeiro' ? filaFazendeiro.length > 0 : b.papel === 'tratador' ? filaTratador.length > 0 : false);
        b.espera = t + (temMais ? 160 : b.papel === 'fazendeiro' ? 2200 + Math.random() * 3500 : 1500 + Math.random() * 4500);
        let fazGesto = Math.random() < 0.7;
        if (b.papel === 'fazendeiro') {
          if (b.tarefa) {
            const tar = b.tarefa; b.tarefa = null;
            b.dir = 'cima';
            const pt = CANT(tar.i, x);
            if (!silencioso && tar.tipo === 'colher') {
              fazGesto = true;
              const tinhaCongelado = visualCanteiro.delete(tar.i);
              marcarPopCanteiro(tar.i, tinhaCongelado ? 'pop-plantar' : 'pop-colher');
              particulasFazenda(pt.x + 11, pt.y + 10, 'colheita', 5);
              voarItemFazenda(tar.cultura, pt.x + 11, pt.y + 10, 'celeiro', 1);
              somNpc(t, () => { tocarFaz('plantar', 0.45); tocar.tom([[523, 0], [784, .05]], { dura: .15, volume: .035 }); });
              if (tinhaCongelado) desenharRoca();
              if (!filaFazendeiro.length) b.irCeleiro = true;
            } else if (!silencioso && tar.tipo === 'plantar') {
              fazGesto = true;
              marcarPopCanteiro(tar.i, 'pop-plantar');
              particulasFazenda(pt.x + 11, pt.y + 12, 'terra', 4);
              somNpc(t, () => tocarFaz('plantar', 0.55));
            } else {
              // 'esperar': já se posicionou na frente do canteiro prestes a ficar pronto!
              fazGesto = false;
              b.espera = t + 2600;
            }
          } else {
            fazGesto = false;
            b.dir = 'cima';
          }
        } else if (!silencioso && b.papel === 'tratador' && b.tarefa) {
          const tar = b.tarefa; b.tarefa = null;
          fazGesto = true; b.dir = 'cima';
          const ctr = centroPeca(x, tar.alvoTipo);
          if (ctr) {
            if (tar.tipo === 'alimentar') particulasFazenda(ctr[0], ctr[1] - 4, 'coracao', 4);
            else {
              particulasFazenda(ctr[0], ctr[1] - 4, 'brilho', 4);
              voarItemFazenda(tar.item, ctr[0], ctr[1] - 4, 'despensa', 1);
            }
            somNpc(t, () => {
              const mapaSom = { galinheiro: 'galinha', curral: 'vaca', apiario: 'abelha', chiqueiro: 'porco' };
              const bTipo = mapaSom[tar.alvoTipo];
              if (tar.tipo === 'alimentar') tocarFaz('comer', 0.35);
              if (bTipo) somBicho(bTipo, 0.28);
              else tocar.tom([[523, 0], [659, .05]], { dura: .14, volume: .035 });
            });
          }
        }
        if (!silencioso && b.papel === 'abelha' && b.polinizando) {
          particulasFazenda(b.fx + 8, b.fy + 10, 'brilho', 3);
          b.espera = t + 2200 + Math.random() * 1800;
          fazGesto = false;
        }
        if (!silencioso && !fazGesto) atualizarBadgeTarefa(b, null);
        animacao(b, fazGesto ? 'gesto' : 'parado', t);
      } else {
        b.fx += dx / d * passo; b.fy += dy / d * passo;
      }
      if (!silencioso) {
        quadroBicho(b, t);
        colocarBicho(b);
      }
    }
  }

  // Escolher semente. modo: 'plantar' (canteiro vazio), 'proxima' (o que entra depois da
  // colheita), 'vazios' (todos os vazios) ou 'todos' (próxima de todos).
  function abrirSementes(modo, i, alvo) {
    const pop = $('.cassino-sementes');
    pop.dataset.modo = modo;
    const cant = i != null ? e.canteiros[i] : null;
    let h = '', titulo = 'Plantar', dica = 'Escolha a semente';
    if (modo === 'lote') {
      const nSel = canteirosSel.size;
      titulo = `${nSel} canteiro${nSel === 1 ? '' : 's'} selecionado${nSel === 1 ? '' : 's'}`;
      dica = 'Planta nos vazios e muda a próxima dos ocupados';
    }
    if (modo === 'proxima' || (cant && modo === 'arrancar')) {
      const falta = cant.plantado + R.tempoCultura(e, cant.cultura) - agora();
      titulo = `${R.CULTURAS[cant.cultura].nome} · falta ${fmtTempo(falta)}`;
      dica = modo === 'proxima' ? 'Depois da colheita, plantar:' : '';
    }
    if (modo === 'todos') dica = 'Em todos os canteiros, depois da colheita';
    // mesmo cabeçalho das construções, pra fazenda inteira ter um popup só
    h += `<div class="cassino-painel-faz-topo"><span class="icone"><span class="ic" style="${iconePlanta(cant?.cultura || 'trigo', 2)}"></span></span><div><h4 class="pop-titulo">${titulo}</h4>${dica ? `<small class="pop-dica">${dica}</small>` : ''}</div>`
      + `<button type="button" class="cassino-botao pequeno so-icone" data-fechar-sementes aria-label="Fechar">${ICONE_FECHAR}</button></div>`;
    if (modo !== 'arrancar') h += '<div class="sementes-grade">' + Object.entries(R.CULTURAS).map(([id, c]) => {
      const ok = e.culturas[id];
      const atual = modo === 'proxima' && (cant.proxima || cant.cultura) === id;
      const extra = modo === 'proxima' && id === cant.cultura ? ' · mesma' : '';
      return `<button type="button" data-semente="${id}" data-modo="${modo}" data-i="${i ?? ''}" ${ok ? '' : 'disabled'} ${atual ? 'aria-current="true"' : ''}><span class="ic" style="${iconePlanta(id, 2)}"></span><b>${c.nome}${atual ? ' ✓' : ''}</b><small>${ok ? `${fmtTempo(R.tempoCultura(e, id))} · ${c.porcoes}×${extra}` : `${fmt(c.desbloqueio)} coins`}</small></button>`;
    }).join('') + '</div>';
    if (modo === 'proxima' || modo === 'arrancar') h += `<button type="button" class="pop-arrancar" data-arrancar="${i}"><span class="ic"></span><b>Arrancar agora</b><small>Esvazia o canteiro e perde o que cresceu</small></button>`;
    pop.innerHTML = h;
    pop.hidden = false;
    const r = alvo.getBoundingClientRect();
    const prefLeft = r.right + 8 + pop.offsetWidth > innerWidth - 8 ? r.left - pop.offsetWidth - 8 : r.right + 8;
    pop.style.left = `${Math.max(8, Math.min(innerWidth - pop.offsetWidth - 8, prefLeft))}px`;
    pop.style.top = `${Math.max(8, Math.min(innerHeight - pop.offsetHeight - 8, r.top))}px`;
    pop.querySelector('[data-semente]:not([disabled]), .pop-arrancar')?.focus();
  }

  // ---------- Jornal da Colheita ("Folha da Roça") ----------
  async function carregarJornal(silencioso = false) {
    const r = await pedir('jornal');
    if (r.jornal) {
      dadosJornal = r.jornal;
      atualizarBadgeJornal();
      if (jornalAberto) desenharJornal();
    } else if (!silencioso && r.erro) {
      showToast(r.erro, 'error');
    }
  }
  function desenharWidgetVila() {
    const el = $('.cassino-vila-widget');
    if (!el) return;
    const mostrar = cena === 'roca' && !visitando && Boolean(e && R.marcoFazenda(e) >= R.VILA_MARCO) && Boolean(vilaResumo);
    el.hidden = !mostrar;
    if (!mostrar) return;
    const v = vilaResumo;
    const pend = (v.pedidosAbertos || 0) + (v.ajudasAbertas || 0);
    por(el, `<img class="vila-widget-ic" src="${v.sprite}" alt="" draggable="false">`
      + `<div class="vila-widget-bloco"><strong>Vila Nv. ${v.nivel} · ${esc(v.nome)}</strong>`
      + `<div class="vila-widget-trilha"><div class="vila-widget-barra" style="width:${v.pct}%"></div></div></div>`
      + `<span class="vila-widget-stat" title="Pontos da Cooperativa da Vila">${fmt(v.pontos)}/${fmt(v.metaProx)} pts</span>`
      + `<span class="vila-widget-stat" title="Mutirão Semanal">🌾 ${fmt(v.mutiraoProg)}/${fmt(v.mutiraoMeta)}</span>`
      + (pend ? `<span class="vila-widget-alerta">🙋 ${pend} ${pend === 1 ? 'pedido' : 'pedidos'}</span>` : '<span class="vila-widget-cta">Abrir Vila →</span>'));
  }
  function atualizarBadgeJornal() {
    const badge = $('.cassino-jornal-badge');
    if (!badge) return;
    const pedidosOutros = dadosJornal?.pedidos?.lista ? dadosJornal.pedidos.lista.filter(p => !p.ehEu).length : (vilaResumo?.pedidosAbertos || 0);
    const total = (dadosJornal ? (dadosJornal.ajudas?.length || 0)
      + (dadosJornal.ofertas?.filter(o => !o.ehEu).length || 0)
      + (dadosJornal.trocas?.filter(t => !t.ehEu).length || 0)
      + (dadosJornal.mutirao?.podeResgatar ? 1 : 0) : 0)
      + pedidosOutros + R.conquistasProntas(e);
    badge.hidden = total <= 0;
    badge.textContent = total > 99 ? '99+' : String(total);
    desenharWidgetVila();
  }
  function fmtAtras(ms) {
    const seg = Math.max(0, Math.floor((agora() - ms) / 1000));
    if (seg < 60) return 'agora';
    const min = Math.floor(seg / 60);
    if (min < 60) return `há ${min}m`;
    const h = Math.floor(min / 60);
    if (h < 24) return `há ${h}h`;
    return `há ${Math.floor(h / 24)}d`;
  }
  function escolherAbaInteligenteJornal() {
    const d = dadosJornal;
    if (d) {
      const restam = Math.max(0, R.CARGA.ajudasDia - (e.dia === R.diaDe(agora()) ? e.caixasHoje || 0 : 0));
      const temAjudaAcionavel = (d.ajudas || []).some(a => a.tipo === 'arvore' || (a.tipo === 'caixa' && restam > 0 && Math.floor(R.quanto(e, a.item)) >= a.qtd))
        || (d.pedidos?.lista || []).some(p => !p.ehEu && p.falta > 0 && Math.floor(R.quanto(e, p.item)) >= 1);
      if (temAjudaAcionavel) return 'ajudas';
      if (d.mutirao?.podeResgatar) return 'vila';
    }
    if (R.conquistasProntas(e) > 0) return 'medalhas';
    return 'mercado';
  }
  function estadoVazioCatalogo(img, titulo, texto) {
    return `<div class="catalogo-vazio"><img class="catalogo-vinheta" src="cassino/jornal/${img}" alt="" draggable="false"><strong>${titulo}</strong><p>${texto}</p></div>`;
  }
  function linkVizinhoHtml(obj, tam = 'vila-av-sm') {
    if (obj.ehEu) return `<span class="jornal-dono eu">${avatarVizinhoHtml(obj, tam)}<span>Você</span></span>`;
    return `<button type="button" class="jornal-dono" data-visitar-faz="${esc(obj.chave)}" title="Visitar fazenda de ${esc(obj.nome)}">${avatarVizinhoHtml(obj, tam)}<span>${esc(obj.nome)}</span></button>`;
  }
  function htmlCadernoMercado(d) {
    const ofertas = d.ofertas || [];
    const trocas = d.trocas || [];
    const meusItens = [...Object.keys(R.MATERIAIS), ...Object.keys(R.CULTURAS), ...Object.keys(R.ITENS)].filter(k => Math.floor(R.quanto(e, k)) >= 1);
    const todosItens = [...Object.keys(R.MATERIAIS), ...Object.keys(R.CULTURAS), ...Object.keys(R.ITENS)];
    const podeCriarTroca = (e.trocas?.length || 0) < R.TROCAS_MAX && meusItens.length > 0;
    const gavetaAberta = gavetaJornal === 'troca';

    // Página Esquerda: Feira da Roça (estilo Daily Dirt / Penguin Style com etiqueta de moeda + esgotados por 1h)
    const ofertasAtivas = ofertas.filter(o => !o.esgotado).length;
    const feiraCards = ofertas.map(o => {
      if (o.esgotado) {
        return `<li class="jornal-ad carimbado">`
          + `<span class="jornal-carimbo verm fixo">ESGOTADO</span>`
          + `<div class="jornal-ad-topo">${linkVizinhoHtml(o, 'vila-av-sm')}</div>`
          + `<div class="jornal-ad-miolo"><span class="mini-moldura grande"><span class="mini" style="${iconeItem(o.item, 2.2)}"></span></span>`
          + `<div class="jornal-ad-txt"><strong>${o.qtd}× ${R.nomeDe(o.item)}</strong><small>${fmt(o.preco)} coins</small></div></div>`
          + `<div class="jornal-ad-cta"><span class="jornal-tag">Levado por ${esc(o.compradoPor || 'vizinho')} · ${fmtAtras(o.em)}</span></div></li>`;
      }
      const pode = !o.ehEu && saldo != null && saldo >= o.preco;
      return `<li class="jornal-ad${o.destaque ? ' destaque' : ''}">`
        + (o.destaque ? '<span class="selo-dest jornal-ad-selo">★ Destaque</span>' : '')
        + `<div class="jornal-ad-topo">${linkVizinhoHtml(o, 'vila-av-sm')}</div>`
        + `<div class="jornal-ad-miolo"><span class="mini-moldura grande"><span class="mini" style="${iconeItem(o.item, 2.2)}"></span></span>`
        + `<div class="jornal-ad-txt"><strong>${o.qtd}× ${R.nomeDe(o.item)}</strong>${seloArtesanalHtml(o.artesanal)}<small>Banca do vizinho</small></div></div>`
        + `<div class="jornal-ad-cta">${o.ehEu
          ? `<span class="jornal-tag">Seu anúncio · ${fmt(o.preco)} coins</span>`
          : `<button type="button" class="catalogo-etiqueta verde" data-jornal-comprar="${esc(o.chave)}" data-vaga="${o.vaga}" data-item="${o.item}" data-qtd="${o.qtd}" data-preco="${o.preco}" ${pode ? '' : 'disabled'}><img class="hud-coin-ic" src="fichas/roxa-1.png" alt="" draggable="false"><b>${fmt(o.preco)}</b><span>Comprar</span></button>`}</div></li>`;
    }).join('');
    const esq = `<div class="catalogo-pag-cab"><h4>Feira da Roça</h4><small>${ofertasAtivas} disponível(is) · clique no nome pra visitar</small></div>`
      + (feiraCards ? `<ul class="catalogo-grade-2">${feiraCards}</ul>`
        : estadoVazioCatalogo('vinheta-feira.png', 'Banca tranquila nesta edição', 'Nenhum vizinho anunciou itens na Feira ainda. Coloque sobras na sua Barraquinha pra aparecer aqui!'));

    // Página Direita: Escambo & Trocas 1:1 + Cupom de publicar troca
    let gaveta = '';
    if (gavetaAberta && podeCriarTroca) {
      gaveta = `<form class="jornal-gaveta troca-form" data-troca-form><div class="troca-campos">`
        + `<label>Ofereço <select name="daItem">${meusItens.map(k => `<option value="${k}">${R.nomeDe(k)} (${fmt(Math.floor(R.quanto(e, k)))})</option>`).join('')}</select></label>`
        + `<label>Qtd <input name="daQtd" type="number" min="1" max="20" value="1"></label>`
        + `<label>Quero <select name="querItem">${todosItens.map(k => `<option value="${k}"${k === 'prego' ? ' selected' : ''}>${R.nomeDe(k)}</option>`).join('')}</select></label>`
        + `<label>Qtd <input name="querQtd" type="number" min="1" max="20" value="1"></label>`
        + `<button type="button" class="catalogo-etiqueta verde" data-propor-troca><b>Publicar</b></button></div></form>`;
    }
    const trocasAtivas = trocas.filter(tr => !tr.esgotado).length;
    const trocaCards = trocas.map(tr => {
      if (tr.esgotado) {
        return `<li class="jornal-ad troca carimbado">`
          + `<span class="jornal-carimbo verde fixo">TROCADO!</span>`
          + `<div class="jornal-ad-topo">${linkVizinhoHtml(tr, 'vila-av-sm')}<span class="jornal-ad-tipo">1:1</span></div>`
          + `<div class="jornal-ad-miolo"><span class="jornal-troca-par"><span class="mini" style="${iconeItem(tr.da.item, 1.6)}"></span><span class="seta">⇄</span><span class="mini" style="${iconeItem(tr.quer.item, 1.6)}"></span></span>`
          + `<div class="jornal-ad-txt"><strong>${tr.da.qtd}× ${R.nomeDe(tr.da.item)}</strong><small>por ${tr.quer.qtd}× ${R.nomeDe(tr.quer.item)}</small></div></div>`
          + `<div class="jornal-ad-cta"><span class="jornal-tag">Feita com ${esc(tr.trocadoPor || 'vizinho')} · ${fmtAtras(tr.em)}</span></div></li>`;
      }
      const temQuer = Math.floor(R.quanto(e, tr.quer.item));
      const pode = !tr.ehEu && temQuer >= tr.quer.qtd;
      return `<li class="jornal-ad troca">`
        + `<div class="jornal-ad-topo">${linkVizinhoHtml(tr, 'vila-av-sm')}<span class="jornal-ad-tipo">1:1</span></div>`
        + `<div class="jornal-ad-miolo"><span class="jornal-troca-par"><span class="mini" style="${iconeItem(tr.da.item, 1.6)}" title="Recebe ${R.nomeDe(tr.da.item)}"></span><span class="seta">⇄</span><span class="mini" style="${iconeItem(tr.quer.item, 1.6)}" title="Entrega ${R.nomeDe(tr.quer.item)}"></span></span>`
        + `<div class="jornal-ad-txt"><strong>${tr.da.qtd}× ${R.nomeDe(tr.da.item)}</strong><small>por ${tr.quer.qtd}× ${R.nomeDe(tr.quer.item)}${tr.ehEu ? '' : ` · tem ${fmt(temQuer)}`}</small></div></div>`
        + `<div class="jornal-ad-cta">${tr.ehEu
          ? `<button type="button" class="catalogo-etiqueta neutro" data-cancelar-troca="${tr.id}"><b>Cancelar troca</b></button>`
          : `<button type="button" class="catalogo-etiqueta verde" data-aceitar-troca="${esc(tr.chave)}" data-id="${tr.id}" ${pode ? '' : 'disabled'}><b>Trocar ⇄</b></button>`}</div></li>`;
    }).join('');
    const cupomTroca = `<button type="button" class="catalogo-cupom" data-jornal-gaveta="troca"${podeCriarTroca || gavetaAberta ? '' : ' disabled'}>${gavetaAberta ? '✕ Fechar cupom de troca' : '✂ + Anunciar troca 1:1 (sem coins)'}</button>`;
    const dir = `<div class="catalogo-pag-cab"><h4>Escambo & Trocas</h4><small>${trocasAtivas} aberta(s) sem gastar coins</small></div>`
      + cupomTroca + gaveta
      + (trocaCards ? `<ul class="catalogo-grade-2">${trocaCards}</ul>`
        : estadoVazioCatalogo('vinheta-troca.png', 'Balança aguardando ofertas', 'Nenhuma troca aberta no momento. Recorte o cupom acima pra trocar tábuas, pregos, cordas ou colheitas sem gastar coins!'));

    return { esq, dir };
  }
  function htmlCadernoAjudas(d) {
    const pd = d.pedidos || { lista: [] }, t = agora();
    const pediveis = R.itensPediveis(e);
    const restam = Math.max(0, R.CARGA.ajudasDia - (e.dia === R.diaDe(agora()) ? e.caixasHoje || 0 : 0));
    const gavetaAberta = gavetaJornal === 'pedido';
    const podePedirAgora = pd.podePedir && !pd.meuPedido && !(pd.proxEm && t < pd.proxEm) && pediveis.length > 0;

    // Página Esquerda: Pedidos da Vizinhança
    let cupomPedido = '';
    if (pd.meuPedido) {
      cupomPedido = `<div class="catalogo-cupom ativo"><span>Seu pedido aberto: <b>${pd.meuPedido.recebido}/${pd.meuPedido.qtd}× ${R.nomeDe(pd.meuPedido.item)}</b></span><button type="button" class="jornal-link-x" data-cancelar-pedido title="Cancelar pedido">×</button></div>`;
    } else if (!pd.podePedir) {
      cupomPedido = `<p class="painel-dica">🔒 Pedidos liberam no <b>Marco ${R.PEDIDO_VIZ.marco}</b>.</p>`;
    } else if (pd.proxEm && t < pd.proxEm) {
      cupomPedido = `<p class="painel-dica">Novo pedido disponível em <b>${fmtTempo(pd.proxEm - t)}</b>.</p>`;
    } else {
      cupomPedido = `<button type="button" class="catalogo-cupom" data-jornal-gaveta="pedido"${podePedirAgora || gavetaAberta ? '' : ' disabled'}>${gavetaAberta ? '✕ Fechar pedido' : '✂ + Pedir item na Vizinhança'}</button>`;
    }
    let gavetaPed = '';
    if (gavetaAberta && podePedirAgora) {
      const sug = pediveis.includes(pedidoSugerido?.item) ? pedidoSugerido : null;
      const prim = sug?.item || pediveis[0];
      gavetaPed = `<form class="jornal-gaveta vila-pedido-form" data-pedido-form>`
        + `<select name="item" data-pedido-item-sel>${pediveis.map(k => `<option value="${k}"${k === prim ? ' selected' : ''}>${R.nomeDe(k)} (máx ${R.limitePedidoItem(k)})</option>`).join('')}</select>`
        + `<input name="qtd" type="number" min="1" max="${R.limitePedidoItem(prim)}" value="${Math.min(sug?.qtd || 2, R.limitePedidoItem(prim))}">`
        + `<button type="button" class="catalogo-etiqueta ouro" data-criar-pedido><b>Publicar</b></button></form>`;
    }
    const listaPed = (pd.lista || []).map(o => {
      const tem = Math.floor(R.quanto(e, o.item));
      const pode = !o.ehEu && tem >= 1 && o.falta > 0;
      const coins1 = R.coinsDoacaoPedido(o.item, 1);
      return `<li class="jornal-card vila-pedido-card">`
        + `<span class="mini-moldura"><span class="mini" style="${iconeItem(o.item, 1.8)}"></span></span>`
        + `<div class="jornal-info"><div class="jornal-card-cab">${linkVizinhoHtml(o, 'vila-av-sm')}<span class="jornal-ad-tipo">${o.recebido}/${o.qtd}</span></div>`
        + `<strong>${o.qtd}× ${R.nomeDe(o.item)}</strong>`
        + `<small>${o.ehEu ? 'Seu pedido aberto' : `Tem <b>${fmt(tem)}</b> · +1V · +${fmt(coins1)} coins`}</small></div>`
        + `<div class="jornal-acoes">${o.ehEu
          ? `<button type="button" class="catalogo-etiqueta neutro" data-cancelar-pedido><b>Cancelar</b></button>`
          : `<button type="button" class="catalogo-etiqueta verde" data-doar-pedido="${o.id}" ${pode ? '' : 'disabled'}><b>Doar 1</b></button>`}</div></li>`;
    }).join('');
    const esq = `<div class="catalogo-pag-cab"><h4>Pedidos da Vizinhança</h4><small>Ajude de 1 em 1 · ganha Vales + pts Vila</small></div>`
      + cupomPedido + gavetaPed
      + (listaPed ? `<ul class="catalogo-lista-1">${listaPed}</ul>`
        : estadoVazioCatalogo('vinheta-ajuda.png', 'Vizinhança abastecida', 'Nenhum vizinho pediu itens agora. Precisando de uma mão? Recorte o cupom acima pra pedir!'));

    // Página Direita: Urgente! Cargas & Pomar (!)
    const listaAj = (d.ajudas || []).map(a => {
      if (a.tipo === 'caixa') {
        const tem = Math.floor(R.quanto(e, a.item));
        const pode = tem >= a.qtd && restam > 0;
        return `<li class="jornal-card ajuda">`
          + `<span class="mini-moldura"><span class="mini" style="${iconeItem(a.item, 2)}"></span></span>`
          + `<div class="jornal-info"><div class="jornal-card-cab"><span class="selo-urgente">!</span>${linkVizinhoHtml(a, 'vila-av-sm')}</div>`
          + `<strong>Carga: ${a.qtd}× ${R.nomeDe(a.item)}</strong>`
          + `<small>Tem <b>${fmt(tem)}</b> · +${fmt(a.paga)} coins · +2V</small></div>`
          + `<div class="jornal-acoes"><button type="button" class="catalogo-etiqueta ouro" data-jornal-ajudar-caixa="${esc(a.chave)}" data-idx="${a.i}" ${pode ? '' : 'disabled'}><b>Encher !</b></button></div></li>`;
      }
      const cfg = R.ARVORES[a.arvore];
      return `<li class="jornal-card ajuda">`
        + `<span class="mini-moldura"><span class="mini" style="${iconePlanta(cfg.cultura, 1.8)}"></span></span>`
        + `<div class="jornal-info"><div class="jornal-card-cab"><span class="selo-urgente">!</span>${linkVizinhoHtml(a, 'vila-av-sm')}</div>`
        + `<strong>Reviver ${cfg.nome}</strong>`
        + `<small>Pomar · +coins · +1 Vale</small></div>`
        + `<div class="jornal-acoes"><button type="button" class="catalogo-etiqueta ouro" data-jornal-reviver="${esc(a.chave)}" data-idx="${a.i}"><b>Reviver !</b></button></div></li>`;
    }).join('');
    const dir = `<div class="catalogo-pag-cab"><h4>Urgente! Cargas & Pomar</h4><small>Caixas hoje: <b>${restam}/${R.CARGA.ajudasDia}</b></small></div>`
      + (listaAj ? `<ul class="catalogo-lista-1">${listaAj}</ul>`
        : estadoVazioCatalogo('vinheta-ajuda.png', 'Tudo em ordem na roça', 'Nenhuma caixa de Carga ou árvore murcha precisando de socorro agora. Marque sua Carga ou Pomar com ! pra pedir ajuda!'));

    return { esq, dir };
  }
  const emDias = ms => { const d = Math.ceil(ms / R.DIA); return d > 1 ? `${d} dias` : fmtTempo(Math.max(0, ms)); }; // "144 h" não diz nada
  function htmlAbaVila(d) {
    const v = d.vila, m = d.mutirao, mur = d.mural || [];
    const gavetaDoar = gavetaJornal === 'doar-vila';
    const trilhaEstagios = R.COOPERATIVA_ESTAGIOS.slice(1).map(st => {
      const ok = v.nivel >= st.nivel;
      const prox = v.nivel + 1 === st.nivel;
      return `<div class="vila-estagio${ok ? ' ok' : ''}${prox ? ' prox' : ''}" title="Nv. ${st.nivel} · ${st.nome}: ${st.buff}">`
        + `<img src="${st.sprite}" alt="" draggable="false"><b>Nv.${st.nivel}</b></div>`;
    }).join('');
    const topCoop = v.top.length
      ? `<div class="vila-top">${v.top.slice(0, 5).map(u => `<span class="vila-bolha" title="${esc(u.nome)}: ${fmt(u.pts)} pts">${avatarVizinhoHtml(u, 'vila-av')}<b>${fmt(u.pts)}</b></span>`).join('')}</div>`
      : '';
    let acaoDoar = '';
    if (!v.podeParticipar) {
      acaoDoar = `<p class="painel-dica">🔒 Doação libera no <b>Marco ${R.VILA_MARCO}</b>.</p>`;
    } else if (v.doacaoHoje >= v.doacaoMax) {
      acaoDoar = `<p class="painel-dica">✓ Limite diário batido (${v.doacaoHoje}/${v.doacaoMax} pts).</p>`;
    } else {
      acaoDoar = `<button type="button" class="catalogo-cupom" data-jornal-gaveta="doar-vila">${gavetaDoar ? '✕ Fechar doação' : `✂ Doar sobras pra Obra (${v.doacaoHoje}/${v.doacaoMax} pts)`}</button>`;
    }
    let gavetaDoarHtml = '';
    if (gavetaDoar && v.podeParticipar && v.doacaoHoje < v.doacaoMax) {
      const opcoesDoar = [
        ...Object.keys(R.MATERIAIS).filter(k => Math.floor(R.quanto(e, k)) >= 1).map(k => ({ k, qtd: 1, pts: R.pontosDoacao(k) })),
        ...Object.keys(R.ITENS).filter(k => Math.floor(R.quanto(e, k)) >= 2).map(k => ({ k, qtd: 2, pts: R.pontosDoacao(k) })),
        ...Object.keys(R.CULTURAS).filter(k => Math.floor(R.quanto(e, k)) >= 5).map(k => ({ k, qtd: 5, pts: R.pontosDoacao(k) })),
      ].sort((a, b) => b.pts - a.pts);
      gavetaDoarHtml = `<div class="jornal-gaveta vila-doar-box">`
        + (opcoesDoar.length
          ? `<div class="vila-doar-chips">${opcoesDoar.map(o => `<button type="button" class="vila-doar-btn" data-doar-vila="${o.k}" title="Doar ${o.qtd}× ${R.nomeDe(o.k)} (+${o.pts} pts)"><span class="mini" style="${iconeItem(o.k, 1.3)}"></span><span>${o.qtd}× ${R.nomeDe(o.k)}</span><b>+${o.pts}</b></button>`).join('')}</div>`
          : '<small class="painel-dica">Junte 5 culturas, 2 pratos ou 1 material pra doar.</small>')
        + `</div>`;
    }

    // Página Esquerda: Obra da Cooperativa
    const esq = `<div class="catalogo-pag-cab"><h4>Obra da Cooperativa</h4><small>Nível ${v.nivel} de 5</small></div>`
      + `<div class="vila-coop-topo"><div class="vila-obra-vitrine${v.nivel >= 5 ? ' max' : ''}"><img src="${v.atual.sprite}" alt="" draggable="false"></div>`
      + `<div class="vila-coop-info"><h4>${esc(v.atual.nome)}</h4><small>${esc(v.atual.buff)}</small>`
      + (v.prox ? `<div class="vila-prog-trilha"><div class="vila-prog-barra" style="width:${v.pct}%"></div></div><small><b>${fmt(v.pontos)}/${fmt(v.metaProx)} pts</b> · Próx.: ${esc(v.prox.nome)}</small><small>Se faltar ponto, ela sai sozinha em ${emDias(v.prontaEm - agora())}.</small>`
        : `<small class="vila-max-txt">★ Obra máxima da temporada! (${fmt(v.meusPontos)} pts seus)</small>`)
      + `</div></div>`
      + `<div class="vila-trilha-estagios">${trilhaEstagios}</div>`
      + topCoop + acaoDoar + gavetaDoarHtml;

    // Página Direita: Mutirão da Semana + Notas da Colheita (Mural)
    const pctMut = Math.min(100, Math.round((m.progresso / Math.max(1, m.meta)) * 100));
    const topMut = m.top.length
      ? `<div class="vila-top">${m.top.slice(0, 3).map((u, i) => `<span class="vila-bolha">#${i + 1} ${esc(u.nome)} <b>${fmt(u.qtd)}</b></span>`).join('')}</div>`
      : '';
    const acaoMut = m.podeResgatar
      ? `<button type="button" class="catalogo-etiqueta verde" data-resgatar-mutirao><b>${m.podeResgatarAnterior ? 'Resgatar Baú Anterior' : 'Resgatar Baú (+3 Mats!)'}</b></button>`
      : m.resgatado ? '<span class="jornal-tag">✓ Baú resgatado</span>'
      : `<span class="jornal-tag">Sua parte: <b>${fmt(m.minha)}</b></span>`;
    const blocoMut = `<div class="catalogo-box-editorial">`
      + `<div class="vila-coop-info"><span class="vila-tag">Acaba em ${fmtTempo(Math.max(0, m.fim - agora()))}</span>`
      + `<h4>${esc(m.titulo)}</h4>`
      + `<div class="vila-prog-trilha"><div class="vila-prog-barra" style="width:${pctMut}%"></div></div>`
      + `<small><b>${fmt(m.progresso)} / ${fmt(m.meta)}</b> (${pctMut}%)</small></div>`
      + `<div class="vila-card-rodape">${topMut}${acaoMut}</div></div>`;

    const listaMural = mur.length
      ? `<ul class="vila-mural-lista">${mur.slice(0, 8).map(ev => `<li class="vila-mural-item">${avatarVizinhoHtml(ev, 'vila-av-sm')}`
          + `<div class="vila-mural-txt"><b>${esc(ev.nome)}</b> ${esc(ev.texto)} <small>${fmtAtras(ev.em)}</small></div>`
          + (ev.ehEu ? `<span class="vila-aplauso-cnt">🎉 ${ev.aplausos}</span>`
            : `<button type="button" class="catalogo-etiqueta ${ev.aplaudi ? 'neutro' : 'ouro'}" data-aplaudir-mural="${ev.id}" ${ev.aplaudi ? 'disabled' : ''}><b>🎉 ${ev.aplausos || ''}</b></button>`)
          + `</li>`).join('')}</ul>`
      : '<p class="cassino-vazio">O Mural registra os grandes avanços da turma!</p>';

    const dir = `<div class="catalogo-pag-cab"><h4>Mutirão da Semana</h4><small>Meta coletiva</small></div>`
      + blocoMut
      + `<div class="catalogo-pag-cab" style="margin-top:.35rem"><h4>Notas da Colheita</h4><small>Aplauda (+25 coins pro amigo)</small></div>`
      + listaMural;

    return { esq, dir };
  }
  let filtroMedalhas = 'todas';
  function htmlCadernoMedalhas() {
    const feitas = R.CONQUISTAS.filter(c => e.conquistas?.[c.id]).length;
    const prontas = R.CONQUISTAS.filter(c => !e.conquistas?.[c.id] && c.prog(e) >= c.meta).length;
    const pctTotal = Math.round((feitas / R.CONQUISTAS.length) * 100);
    if (filtroMedalhas === 'prontas' && prontas === 0) filtroMedalhas = 'todas';
    const filtradas = R.CONQUISTAS.filter(c => {
      if (filtroMedalhas === 'todas') return true;
      if (filtroMedalhas === 'prontas') return !e.conquistas?.[c.id] && c.prog(e) >= c.meta;
      return c.cat === filtroMedalhas;
    });
    const ordenadas = [...filtradas].sort((a, b) => {
      const st = x => e.conquistas?.[x.id] ? 2 : x.prog(e) >= x.meta ? 0 : 1;
      const dSt = st(a) - st(b);
      if (dSt !== 0) return dSt;
      // Efeito Zeigarnik: as mais perto de completar aparecem primeiro!
      const pA = Math.min(1, a.prog(e) / a.meta);
      const pB = Math.min(1, b.prog(e) / b.meta);
      return pB - pA;
    });
    const renderMedalha = c => {
      const atual = Math.min(c.meta, c.prog(e));
      const resg = Boolean(e.conquistas?.[c.id]);
      const pronta = !resg && atual >= c.meta;
      const pct = Math.min(100, Math.round(atual / c.meta * 100));
      return `<li class="jornal-card faz-conq-card${pronta ? ' destaque pronta' : resg ? ' concluida' : ''}">`
        + `<span class="faz-conq-pedestal${pronta || resg ? ' ok' : ''}"><img class="mini" src="cassino/trofeu.png" alt="" draggable="false"></span>`
        + `<div class="jornal-info"><strong>${c.nome}${resg ? ' <span class="selo-feita">✓</span>' : ''}</strong>`
        + `<small>${c.desc} · <b>${fmt(atual)}/${fmt(c.meta)}</b></small>`
        + `<div class="faz-conq-prog"><i style="width:${pct}%"></i></div></div>`
        + `<div class="jornal-acoes"><span class="faz-conq-premio"><img class="hud-coin-ic" src="fichas/roxa-1.png" alt="" draggable="false">+${fmt(c.coins)}${c.vales ? ` · +${c.vales}V` : ''}</span>`
        + (resg ? '<span class="jornal-tag">Feita</span>'
          : pronta ? `<button type="button" class="catalogo-etiqueta ouro" data-resgatar-conquista="${c.id}"><b>Resgatar</b></button>`
          : `<span class="jornal-tag">${pct}%</span>`)
        + '</div></li>';
    };
    const filtrosHtml = `<div class="faz-conq-filtros" role="tablist" aria-label="Filtrar medalhas">`
      + `<button type="button" class="faz-conq-filtro${filtroMedalhas === 'todas' ? ' ativo' : ''}" data-filtro-medalha="todas">Todas <small>${feitas}/${R.CONQUISTAS.length}</small></button>`
      + (prontas > 0 ? `<button type="button" class="faz-conq-filtro pronta${filtroMedalhas === 'prontas' ? ' ativo' : ''}" data-filtro-medalha="prontas">Prontas <small>${prontas}</small></button>` : '')
      + R.CONQ_FAZ_CATS.map(cat => {
        const list = R.CONQUISTAS.filter(c => c.cat === cat.id);
        const ok = list.filter(c => e.conquistas?.[c.id]).length;
        const temPronta = list.some(c => !e.conquistas?.[c.id] && c.prog(e) >= c.meta);
        return `<button type="button" class="faz-conq-filtro${filtroMedalhas === cat.id ? ' ativo' : ''}${temPronta ? ' tem-pronta' : ''}" data-filtro-medalha="${cat.id}">${cat.nome} <small>${ok}/${list.length}</small></button>`;
      }).join('') + `</div>`;
    const meio = Math.ceil(ordenadas.length / 2);
    const esqList = ordenadas.slice(0, meio).map(renderMedalha).join('');
    const dirList = ordenadas.slice(meio).map(renderMedalha).join('');
    const faltaEstrela = Math.max(0, R.CONQUISTAS_META_ESTRELA - feitas);
    const resumo = `<div class="faz-conq-resumo"><div class="faz-conq-resumo-topo"><strong>${feitas}/${R.CONQUISTAS.length} Medalhas</strong>`
      + (prontas >= 2 ? `<button type="button" class="catalogo-etiqueta ouro" data-resgatar-todas-conquistas><b>Resgatar tudo (${prontas})</b></button>`
        : prontas === 1 ? `<span class="faz-conq-prontas">1 pronta!</span>`
        : `<small>${faltaEstrela ? `Faltam ${faltaEstrela} pra ★` : '★ Estrela garantida!'} · ${pctTotal}%</small>`)
      + `</div><div class="faz-conq-barra"><i style="width:${pctTotal}%"></i></div></div>${filtrosHtml}`;
    return {
      esq: `<div class="catalogo-pag-cab"><h4>Álbum de Medalhas</h4><button type="button" class="conq-atalho" data-ver-conquistas="faz">Comparar com amigos</button></div>${resumo}<ul class="catalogo-lista-1">${esqList}</ul>`,
      dir: `<div class="catalogo-pag-cab"><h4>Mais Medalhas</h4><small>${ordenadas.length} exibidas · mais perto no topo</small></div><ul class="catalogo-lista-1">${dirList}</ul>`,
    };
  }
  function abrirJornal(abaInicial, pedido = null) {
    if (visitando) return;
    tocarFaz('jornal', 0.45);
    fecharLoja(); fecharPainelFaz();
    $('.cassino-sementes').hidden = true;
    pedidoSugerido = pedido;
    gavetaJornal = pedido ? 'pedido' : null;
    if (abaInicial) {
      const mapa = { feira: 'mercado', trocas: 'mercado', mutirao: 'vila', conquistas: 'medalhas' };
      const alvo = mapa[abaInicial] || abaInicial;
      if (ABAS_JORNAL.some(a => a.id === alvo)) abaJornal = alvo;
    } else {
      abaJornal = escolherAbaInteligenteJornal();
    }
    jornalAberto = true;
    aplicarPapelJornal();
    $('.cassino-jornal-modal').hidden = false;
    desenharJornal();
    carregarJornal();
  }
  function carimbarCardJornal(btn, texto = 'ESGOTADO', cor = 'verm') {
    const card = btn?.closest('.jornal-ad, .jornal-card');
    if (!card) return;
    card.classList.add('carimbado');
    card.querySelectorAll('button').forEach(b => { b.disabled = true; });
    if (!card.querySelector('.jornal-carimbo')) {
      const s = document.createElement('span');
      s.className = `jornal-carimbo ${cor}`;
      s.textContent = texto;
      card.append(s);
    }
  }
  function virarPaginaJornal(delta) {
    const idx = ABAS_JORNAL.findIndex(a => a.id === abaJornal);
    const prox = (idx + delta + ABAS_JORNAL.length) % ABAS_JORNAL.length;
    abaJornal = ABAS_JORNAL[prox].id;
    gavetaJornal = null;
    tocarFaz('jornal', 0.42);
    desenharJornal();
  }
  function fecharJornal() {
    if (!jornalAberto) return;
    jornalAberto = false;
    gavetaJornal = null;
    $('.cassino-jornal-modal').hidden = true;
  }
  function desenharJornal() {
    if (!jornalAberto || !e) return;
    const d = dadosJornal;
    aplicarPapelJornal();
    const dataEl = $('.jornal-data');
    if (dataEl) {
      const dt = new Date(agora());
      const str = dt.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });
      dataEl.textContent = `${str} · Edição Temp. ${temporada?.numero || 1}`;
    }
    const bDia = R.bonusDoDia(agora(), e);
    const pillDia = $('.jornal-bonus-pill');
    if (pillDia) {
      if (bDia) {
        pillDia.hidden = false;
        pillDia.title = bDia.desc;
        pillDia.innerHTML = `<span class="selo-urgente">EXTRA</span><b>${esc(bDia.titulo)}</b>`;
      } else {
        pillDia.hidden = true;
      }
    }
    const restamCx = Math.max(0, R.CARGA.ajudasDia - (e.dia === R.diaDe(agora()) ? e.caixasHoje || 0 : 0));
    const ajudasProntas = d
      ? (d.ajudas || []).filter(a => a.tipo === 'arvore' || (a.tipo === 'caixa' && restamCx > 0 && Math.floor(R.quanto(e, a.item)) >= a.qtd)).length
        + (d.pedidos?.lista || []).filter(p => !p.ehEu && p.falta > 0 && Math.floor(R.quanto(e, p.item)) >= 1).length
      : 0;
    const mercadoDisp = d
      ? (d.ofertas || []).filter(o => !o.ehEu && !o.esgotado).length + (d.trocas || []).filter(tr => !tr.ehEu && !tr.esgotado).length
      : 0;
    const conts = {
      mercado: mercadoDisp,
      ajudas: ajudasProntas,
      vila: d?.mutirao?.podeResgatar ? 1 : 0,
      medalhas: R.conquistasProntas(e),
    };
    por($('.jornal-abas'), ABAS_JORNAL.map(a =>
      `<button type="button" role="tab" class="catalogo-marcador cor-${a.cor}" data-jornal-aba="${a.id}" aria-selected="${String(a.id === abaJornal)}"><span>${a.nome}</span>${conts[a.id] ? `<b class="aba-badge">${conts[a.id]}</b>` : ''}</button>`
    ).join(''));
    const idxAtual = Math.max(0, ABAS_JORNAL.findIndex(a => a.id === abaJornal));
    const numEsq = $('[data-pag-num="esq"]'), numDir = $('[data-pag-num="dir"]');
    if (numEsq) numEsq.textContent = `Pág. ${idxAtual * 2 + 1}`;
    if (numDir) numDir.textContent = `Pág. ${idxAtual * 2 + 2}`;

    const pagEsq = $('[data-pag="esq"]'), pagDir = $('[data-pag="dir"]');
    if (!pagEsq || !pagDir) return;
    if (!d && abaJornal !== 'medalhas') {
      por(pagEsq, '<p class="cassino-vazio">Imprimindo edição de hoje…</p>');
      por(pagDir, '');
      return;
    }
    let paginas = { esq: '', dir: '' };
    if (abaJornal === 'mercado') paginas = htmlCadernoMercado(d);
    else if (abaJornal === 'ajudas') paginas = htmlCadernoAjudas(d);
    else if (abaJornal === 'vila') paginas = htmlAbaVila(d);
    else if (abaJornal === 'medalhas') paginas = htmlCadernoMedalhas();
    por(pagEsq, paginas.esq);
    por(pagDir, paginas.dir);
  }

  // ---------- Amigos & Friend Dock (estilo Hay Day) ----------
  let friendDockAberto = false;
  function amigosOrdenados() {
    if (!Array.isArray(listaAmigos)) return [];
    return [...listaAmigos].sort((a, b) => {
      const ajA = e?.ajudasHoje?.[a.chave] || a.ajudouHoje ? 1 : 0;
      const ajB = e?.ajudasHoje?.[b.chave] || b.ajudouHoje ? 1 : 0;
      return (b.temAjuda || 0) - (a.temAjuda || 0)
        || (b.temBarraca || 0) - (a.temBarraca || 0)
        || ajA - ajB
        || (a.nome || '').localeCompare(b.nome || '', 'pt-BR');
    });
  }
  function desenharFriendDock() {
    const lista = amigosOrdenados();
    const totalAjuda = lista.filter(a => (a.temAjuda || 0) > 0).length;
    raiz.querySelectorAll('.fd-badge').forEach(b => {
      b.hidden = totalAjuda === 0;
      if (totalAjuda > 0) b.textContent = String(totalAjuda);
    });
    raiz.querySelectorAll('[data-friend-dock-toggle]').forEach(b => {
      b.setAttribute('aria-expanded', String(friendDockAberto));
    });
    const dock = $('.friend-dock');
    if (!dock) return;
    dock.hidden = !friendDockAberto;
    if (!friendDockAberto) return;
    if (!listaAmigos) {
      por(dock, `<div class="fd-cab"><strong>Amigos & Vizinhos</strong><button type="button" class="cassino-botao pequeno" data-friend-dock-fechar aria-label="Fechar barra de amigos">×</button></div><p class="fd-vazio">Carregando vizinhos…</p>`);
      return;
    }
    if (!lista.length) {
      por(dock, `<div class="fd-cab"><strong>Amigos & Vizinhos</strong><button type="button" class="cassino-botao pequeno" data-friend-dock-fechar aria-label="Fechar barra de amigos">×</button></div><p class="fd-vazio">Ninguém mais jogou por aqui ainda. Chama a turma!</p>`);
      return;
    }
    const cards = lista.map(a => {
      const ajudou = Boolean(e?.ajudasHoje?.[a.chave] || a.ajudouHoje);
      const atual = visitando?.chave === a.chave;
      const badges = [];
      if (a.temAjuda) badges.push(`<span class="fd-tag ajuda" title="${a.temAjuda} pedido(s) de ajuda (!)">! ${a.temAjuda}</span>`);
      if (a.temBarraca) badges.push(`<span class="fd-tag feira" title="${a.temBarraca} oferta(s) na barraquinha">${a.temBarraca} feira</span>`);
      if (a.temTroca) badges.push(`<span class="fd-tag troca" title="${a.temTroca} troca(s) 1:1">⇄ ${a.temTroca}</span>`);
      return `<article class="fd-card${atual ? ' atual' : ''}${a.temAjuda ? ' precisa-ajuda' : ''}">`
        + `<button type="button" class="fd-card-main" data-visitar-faz="${esc(a.chave)}" title="Visitar a fazenda de ${esc(a.nome)}">`
        + `${avatarVizinhoHtml(a, 'fd-av')}`
        + `<span class="fd-info"><b>${esc(a.nome)}</b><small>${fmt(a.taxa)}/h${a.fps ? ` · ${fmtF(a.fps)} F$/s` : ''}</small></span>`
        + (badges.length ? `<span class="fd-tags">${badges.join('')}</span>` : '')
        + `</button>`
        + `<div class="fd-card-acoes"><button type="button" class="fd-mini-btn" data-visitar="${esc(a.chave)}" title="Ver cassino de ${esc(a.nome)}">Cassino</button>`
        + `<button type="button" class="fd-mini-btn${ajudou ? '' : ' ouro'}" data-ajudar="${esc(a.chave)}" ${ajudou ? 'disabled' : ''}>${ajudou ? 'OK ✓' : 'Ajudar'}</button></div>`
        + `</article>`;
    }).join('');
    por(dock, `<div class="fd-cab"><strong>Amigos (${lista.length})${totalAjuda ? ` · <span class="fd-cab-ajuda">${totalAjuda} precisando de ajuda (!)</span>` : ''}</strong>`
      + `<div class="fd-cab-acoes"><button type="button" class="cassino-botao pequeno" data-friend-dock-atualizar title="Atualizar lista">↻</button><button type="button" class="cassino-botao pequeno" data-friend-dock-fechar aria-label="Fechar barra de amigos">×</button></div></div>`
      + `<div class="fd-trilha">${cards}</div>`);
  }
  function desenharAmigos() {
    desenharFriendDock();
    const cont = $('.cassino-cena[data-cena="amigos"]');
    if (!cont) return;
    if (!listaAmigos) { por(cont, '<p class="cassino-vazio">Carregando…</p>'); return; }
    if (!listaAmigos.length) { por(cont, '<p class="cassino-vazio">Ninguém mais jogou por aqui ainda. Chama a turma!</p>'); return; }
    const lista = amigosOrdenados();
    const totalAjuda = lista.filter(a => (a.temAjuda || 0) > 0).length;
    const cab = `<header class="amigos-aba-topo"><div><h3>Amigos & Vizinhos <small>(${lista.length})</small></h3>`
      + `<p>${totalAjuda ? `<b>${totalAjuda}</b> ${totalAjuda === 1 ? 'amigo precisa' : 'amigos precisam'} de ajuda (!) — ordenados no topo` : 'Visite o Cassino ou a Fazenda de qualquer amigo abaixo'}</p></div>`
      + `<button type="button" class="cassino-botao pequeno madeira" data-friend-dock-atualizar title="Atualizar lista de amigos">↻ Atualizar</button></header>`;
    const cards = lista.map(a => {
      const ajudou = e.ajudasHoje[a.chave] || a.ajudouHoje;
      const tags = [];
      if (a.temAjuda) tags.push(`<span class="amigo-tag ajuda">! ${a.temAjuda} ajuda</span>`);
      if (a.temBarraca) tags.push(`<span class="amigo-tag feira">${a.temBarraca} à venda</span>`);
      if (a.temTroca) tags.push(`<span class="amigo-tag troca">⇄ ${a.temTroca} troca</span>`);
      return `<article class="cassino-amigo${a.temAjuda ? ' precisa-ajuda' : ''}"><div class="cassino-amigo-topo">${avatarVizinhoHtml(a, 'fd-av')}<div><strong>${esc(a.nome)}</strong><span>${fmt(a.taxa)} coins/h${a.fps ? ` · ${fmtF(a.fps)} F$/s` : ''}</span></div></div>`
        + `<span class="cassino-amigo-info">Dia ${a.dia} · ${fmt(a.maquinas)} ${a.maquinas === 1 ? 'máquina' : 'máquinas'} · ${a.canteiros} canteiros · ${fmt(a.ganho)} ganhas na temporada</span>`
        + (tags.length ? `<div class="amigo-tags">${tags.join('')}</div>` : '')
        + `<div class="cassino-fileira"><button type="button" class="cassino-botao pequeno" data-visitar="${esc(a.chave)}">Cassino</button><button type="button" class="cassino-botao pequeno verde" data-visitar-faz="${esc(a.chave)}">Fazenda</button><button type="button" class="cassino-botao pequeno" data-comparar-conq="${esc(a.chave)}" title="Comparar conquistas com ${esc(a.nome)}" aria-label="Comparar conquistas com ${esc(a.nome)}"><img class="px-ic" src="cassino/trofeu.png" alt="" draggable="false"></button><button type="button" class="cassino-botao pequeno${ajudou ? '' : ' ouro'}" data-ajudar="${esc(a.chave)}" ${ajudou ? 'disabled' : ''}>${ajudou ? 'Ajudou hoje' : 'Ajudar'}</button></div></article>`;
    }).join('');
    por(cont, cab + cards);
  }
  // ---------- Central de Conquistas (estilo Steam: Fazenda, Império, Cassino e Comparar Amigos) ----------
  let abaConquistas = 'fazenda'; // 'fazenda' | 'imperio' | 'cassino' | 'comparar'
  let filtroConq = 'todas';      // 'todas' | 'desbloq' | 'faltam' | 'prontas' | 'raras'
  let modoComparar = 'ranking';  // 'ranking' | 'vs' | 'servidor'
  let filtroComp = 'todas';      // 'todas' | 'so_eu' | 'so_amigo' | 'ambos' | 'nenhum'
  let escopoComp = 'tudo';       // 'tudo' | 'fazenda' | 'imperio' | 'cassino'
  let ordemComp = 'padrao';      // 'padrao' | 'raras' | 'diferencas' | 'recentes'
  let buscaComp = '';
  let amigoCompChave = null;
  let dadosConqServ = null, carregandoConqServ = false;
  const pessoaConq = chave => dadosConqServ?.jogadores?.find(j => j.chave === chave);
  const fmtDataConq = val => {
    if (typeof val !== 'number' || val < 1e11) return '';
    const d = new Date(val);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} às ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  const fmtDiffTempo = ms => {
    const a = Math.abs(ms);
    if (a < 60e3) return '<1m';
    const min = Math.round(a / 60e3);
    if (min < 60) return `${min}m`;
    const h = Math.round(min / 60);
    if (h < 48) return `${h}h`;
    return `${Math.round(h / 24)}d`;
  };
  async function carregarConquistasServidor(forcar = false) {
    if (carregandoConqServ || (dadosConqServ && !forcar)) return;
    carregandoConqServ = true;
    try {
      const r = await pedir('conquistasServidor');
      if (r && !r.erro) {
        dadosConqServ = r;
        if (cena === 'conquistas') desenharConquistas();
      }
    } finally {
      carregandoConqServ = false;
    }
  }
  function catalogoConquistasUnificado(est) {
    const lista = [];
    for (const c of R.CONQUISTAS) {
      const val = est?.conquistas?.[c.id];
      const prog = Math.min(c.meta, Math.floor(c.prog(est || R.novoEstado(agora()))));
      const pronta = !val && prog >= c.meta;
      const escopo = c.cat === 'imperio' ? 'imperio' : 'fazenda';
      lista.push({
        chave: `faz:${c.id}`, tipo: 'faz', escopo, id: c.id, cat: c.cat,
        nome: c.nome, desc: c.desc, raridade: R.raridadeConquistaFaz(c),
        feita: Boolean(val) || pronta, em: est?.conqEm?.[c.id] || 0,
        pronta, prog, meta: c.meta,
        bonusTxt: `+${fmt(c.coins)}c${c.vales ? ` · +${c.vales}V` : ''}`,
        iconeHtml: '<img class="ck-px" src="cassino/trofeu.png" width="32" height="32" alt="" draggable="false">',
      });
    }
    const conqCas = est?.clicker?.conq || {};
    for (const [id, q] of Object.entries(CK.CONQUISTAS)) {
      const val = conqCas[id];
      lista.push({
        chave: `cas:${id}`, tipo: 'cas', escopo: 'cassino', id, cat: q.cat,
        nome: q.nome, desc: q.desc || 'Conquista do Cassino', raridade: CK.raridadeConquistaCas(q),
        feita: Boolean(val), em: typeof val === 'number' ? val : 0,
        pronta: false, prog: val ? 1 : 0, meta: 1,
        bonusTxt: `+${Math.round((q.bonus || 0.01) * 100)}% F$/s`,
        iconeHtml: clickerUI.iconeConquista(id, 32),
      });
    }
    return lista;
  }
  function desenharConquistas() {
    const cont = $('.cassino-cena[data-cena="conquistas"]');
    if (!cont || !e) return;
    const todas = catalogoConquistasUnificado(e);
    const feitasTodas = todas.filter(x => x.feita).length;
    const prontasFaz = todas.filter(x => x.pronta);
    const pctGeral = todas.length ? Math.round((feitasTodas / todas.length) * 100) : 0;
    const porEsc = esc => {
      const l = todas.filter(x => x.escopo === esc);
      return { total: l.length, feitas: l.filter(x => x.feita).length };
    };
    const stFaz = porEsc('fazenda'), stImp = porEsc('imperio'), stCas = porEsc('cassino');
    const lendFeitas = todas.filter(x => x.feita && x.raridade === 'lendaria').length;
    const raraFeitas = todas.filter(x => x.feita && x.raridade === 'rara').length;
    const rarServ = dadosConqServ?.raridade || {};
    const euChave = dadosConqServ?.eu || null;
    const euResumo = dadosConqServ?.jogadores?.find(j => j.ehEu) || null;
    const pioneiroDeJog = (chaveId, chaveJog) => {
      const quem = rarServ[chaveId]?.quem || [], i = quem.findIndex(x => x.chave === chaveJog);
      return i >= 0 && i < 3 && quem[i].em ? i + 1 : null; // sem data não dá pra saber a ordem
    };
    const pioneiroDe = chave => pioneiroDeJog(chave, euChave);

    const cab = `<header class="conq-hub-cab">`
      + `<div class="conq-hub-titulo">`
      + `<img class="ck-px" src="cassino/trofeu.png" width="38" height="38" alt="" draggable="false">`
      + `<div><h2>Central de Conquistas${pctGeral === 100 ? ' <span class="conq-ribbon-100">100%</span>' : ''}</h2>`
      + `<p><b>${feitasTodas}</b> de ${todas.length} desbloqueadas (<b>${pctGeral}%</b>) · <span class="stm-rar-txt rar-lendaria">${lendFeitas} Lendárias</span> · <span class="stm-rar-txt rar-rara">${raraFeitas} Raras</span>${euResumo?.pioneiras ? ` · <span class="stm-pio-txt">${euResumo.pioneiras} no pódio</span>` : ''}</p></div>`
      + `</div>`
      + `<div class="conq-hub-acoes">`
      + (prontasFaz.length ? `<button type="button" class="cassino-botao pequeno ouro" data-resgatar-todas-conquistas>Resgatar prontas (${prontasFaz.length})</button>` : '')
      + `<button type="button" class="cassino-botao pequeno" data-conq-atualizar title="Atualizar as conquistas da turma">↻ Atualizar</button>`
      + `</div>`
      + `<div class="conq-hub-barra"><div style="width:${pctGeral}%"></div></div>`
      + `<nav class="conq-sub-abas" role="tablist">`
      + `<button type="button" class="conq-sub-aba${abaConquistas === 'fazenda' ? ' ativo' : ''}" data-conq-aba="fazenda">${icConq('fazenda')}Fazenda <small>${stFaz.feitas}/${stFaz.total}</small></button>`
      + `<button type="button" class="conq-sub-aba${abaConquistas === 'imperio' ? ' ativo' : ''}" data-conq-aba="imperio">${icConq('coroa')}Império <small>${stImp.feitas}/${stImp.total}</small></button>`
      + `<button type="button" class="conq-sub-aba${abaConquistas === 'cassino' ? ' ativo' : ''}" data-conq-aba="cassino">${icConq('cassino')}Cassino <small>${stCas.feitas}/${stCas.total}</small></button>`
      + `<button type="button" class="conq-sub-aba${abaConquistas === 'comparar' ? ' ativo' : ''}" data-conq-aba="comparar">${icConq('amigos')}Comparar amigos${dadosConqServ ? ` <small>${dadosConqServ.totalJogadores}</small>` : ''}</button>`
      + `</nav></header>`;

    let corpo = '';
    if (abaConquistas === 'comparar') {
      if (!dadosConqServ) {
        corpo = '<div class="conq-vazio">Carregando as conquistas da turma…</div>';
      } else {
        const jogadores = dadosConqServ.jogadores || [];
        const amigosOutros = jogadores.filter(j => !j.ehEu);
        const euObj = jogadores.find(j => j.ehEu) || {
          chave: euChave, nome: 'Você', total: feitasTodas,
          totalFaz: stFaz.feitas, totalImp: stImp.feitas, totalCas: stCas.feitas,
          raras: raraFeitas, lendarias: lendFeitas, pioneiras: 0, fazenda: {}, cassino: {},
        };
        const modoBar = `<div class="conq-comp-modos" role="tablist">`
          + `<button type="button" class="conq-modo-btn${modoComparar === 'ranking' ? ' ativo' : ''}" data-conq-comp-modo="ranking">Ranking <small>${jogadores.length}</small></button>`
          + `<button type="button" class="conq-modo-btn${modoComparar === 'vs' ? ' ativo' : ''}" data-conq-comp-modo="vs">Você e um amigo</button>`
          + `<button type="button" class="conq-modo-btn${modoComparar === 'servidor' ? ' ativo' : ''}" data-conq-comp-modo="servidor">A turma toda <small>${todas.length}</small></button>`
          + `</div>`;
        const termoBusca = buscaComp.trim().toLowerCase();
        const bateBusca = it => !termoBusca || it.nome.toLowerCase().includes(termoBusca) || it.desc.toLowerCase().includes(termoBusca);

        if (modoComparar === 'ranking') {
          const linhasRank = jogadores.map((j, idx) => {
            const pct = dadosConqServ.totalPossivel ? Math.round((j.total / dadosConqServ.totalPossivel) * 100) : 0;
            const medalhaPos = medalhaHtml(idx + 1) || `${idx + 1}º`;
            return `<article class="conq-rank-card${j.ehEu ? ' eu' : ''}">`
              + `<span class="conq-rank-pos">${medalhaPos}</span>`
              + `${avatarVizinhoHtml(j, 'fd-av')}`
              + `<div class="conq-rank-info"><strong>${esc(j.nome)}${j.ehEu ? ' <small>(você)</small>' : ''}</strong>`
              + `<div class="conq-rank-bar"><div style="width:${pct}%"></div></div>`
              + `<span class="conq-rank-meta"><b>${j.total}/${dadosConqServ.totalPossivel}</b> (${pct}%) · Fazenda ${j.totalFaz || 0} · Império ${j.totalImp || 0} · Cassino ${j.totalCas || 0} · <span class="stm-rar-txt rar-lendaria">${j.lendarias} Lendárias</span> · <span class="stm-rar-txt rar-rara">${j.raras} Raras</span>${j.pioneiras ? ` · ${j.pioneiras} no pódio` : ''}</span></div>`
              + (j.ehEu ? '<span class="conq-rank-eu-tag">Seu perfil</span>' : `<button type="button" class="cassino-botao pequeno ouro" data-comparar-conq="${esc(j.chave)}">Comparar →</button>`)
              + `</article>`;
          }).join('');
          corpo = modoBar + `<section class="conq-rank-lista">${linhasRank || '<div class="conq-vazio">Nenhum jogador ativo na temporada ainda.</div>'}</section>`;
        } else if (modoComparar === 'vs') {
          const amigoSel = (amigoCompChave && amigosOutros.find(j => j.chave === amigoCompChave)) || amigosOutros[0] || null;
          if (!amigoSel) {
            corpo = modoBar + '<div class="conq-vazio">Ninguém mais jogou nesta temporada ainda. Quando alguém entrar, aparece aqui.</div>';
          } else {
            const pctEu = dadosConqServ.totalPossivel ? Math.round((euObj.total / dadosConqServ.totalPossivel) * 100) : 0;
            const pctAm = dadosConqServ.totalPossivel ? Math.round((amigoSel.total / dadosConqServ.totalPossivel) * 100) : 0;
            const amigoTem = item => (item.tipo === 'faz' ? amigoSel.fazenda : amigoSel.cassino)?.[item.id] != null;
            const amigoEm = item => { const v = item.tipo === 'faz' ? amigoSel.fazenda?.[item.id] : amigoSel.cassino?.[item.id]; return typeof v === 'number' ? v : 0; };
            const baseEscopo = todas.filter(it => escopoComp === 'tudo' || it.escopo === escopoComp);
            let nAmbos = 0, nSoEu = 0, nSoAm = 0, nNenhum = 0;
            for (const it of baseEscopo) {
              const a = it.feita, b = amigoTem(it);
              if (a && b) nAmbos++; else if (a) nSoEu++; else if (b) nSoAm++; else nNenhum++;
            }
            const filtradasComp = baseEscopo.filter(it => {
              if (!bateBusca(it)) return false;
              const a = it.feita, b = amigoTem(it);
              if (filtroComp === 'so_eu') return a && !b;
              if (filtroComp === 'so_amigo') return !a && b;
              if (filtroComp === 'ambos') return a && b;
              if (filtroComp === 'nenhum') return !a && !b;
              return true;
            }).sort((a, b) => {
              if (ordemComp === 'raras') {
                return (rarServ[a.chave]?.pct ?? 100) - (rarServ[b.chave]?.pct ?? 100) || (R.RARIDADES_CONQ[b.raridade]?.ordem || 1) - (R.RARIDADES_CONQ[a.raridade]?.ordem || 1);
              }
              if (ordemComp === 'diferencas') {
                const da = a.feita !== amigoTem(a) ? 0 : 1, db = b.feita !== amigoTem(b) ? 0 : 1;
                return da - db || Number(amigoTem(b) && !b.feita) - Number(amigoTem(a) && !a.feita) || (R.RARIDADES_CONQ[a.raridade]?.ordem || 1) - (R.RARIDADES_CONQ[b.raridade]?.ordem || 1);
              }
              if (ordemComp === 'recentes') {
                const ta = Math.max(a.em || 0, amigoEm(a) || 0), tb = Math.max(b.em || 0, amigoEm(b) || 0);
                return tb - ta || (R.RARIDADES_CONQ[a.raridade]?.ordem || 1) - (R.RARIDADES_CONQ[b.raridade]?.ordem || 1);
              }
              return (R.RARIDADES_CONQ[a.raridade]?.ordem || 1) - (R.RARIDADES_CONQ[b.raridade]?.ordem || 1) || Number(b.feita || amigoTem(b)) - Number(a.feita || amigoTem(a));
            });

            const seletorAmigos = `<div class="conq-amigos-chips">`
              + `<span class="conq-chips-lbl">Comparando com:</span>`
              + amigosOutros.map(a => `<button type="button" class="conq-amigo-chip${a.chave === amigoSel.chave ? ' ativo' : ''}" data-comparar-conq="${esc(a.chave)}">${avatarVizinhoHtml(a, 'conq-mini-av')}<span>${esc(a.nome)}</span><small>${a.total}</small></button>`).join('')
              + `</div>`;

            const catBar = (ic, nome, euN, amN, tot) => {
              const p1 = tot ? Math.round((euN / tot) * 100) : 0;
              const p2 = tot ? Math.round((amN / tot) * 100) : 0;
              return `<div class="conq-cat-vs">`
                + `<span class="conq-cat-vs-lbl">${ic} ${nome}</span>`
                + `<div class="conq-cat-vs-bars">`
                + `<div class="conq-cat-side eu"><small>${euN}/${tot}</small><div class="conq-mini-bar"><div style="width:${p1}%"></div></div></div>`
                + `<div class="conq-cat-side am"><div class="conq-mini-bar"><div style="width:${p2}%"></div></div><small>${amN}/${tot}</small></div>`
                + `</div></div>`;
            };

            const scorecard = `<section class="conq-scorecard">`
              + `<div class="conq-comp-vs">`
              + `<div class="conq-comp-lado eu">${avatarVizinhoHtml(euObj, 'fd-av')}<div class="conq-lado-txt"><strong>${esc(euObj.nome)} <small>(você)</small></strong><span><b>${euObj.total}/${dadosConqServ.totalPossivel}</b> (${pctEu}%) · <b class="stm-rar-txt rar-lendaria">${euObj.lendarias || 0}L</b> · <b class="stm-rar-txt rar-rara">${euObj.raras || 0}R</b></span><div class="conq-rank-bar"><div style="width:${pctEu}%"></div></div></div></div>`
              + `<span class="conq-vs-badge">VS</span>`
              + `<div class="conq-comp-lado amigo">${avatarVizinhoHtml(amigoSel, 'fd-av')}<div class="conq-lado-txt"><strong>${esc(amigoSel.nome)}</strong><span><b>${amigoSel.total}/${dadosConqServ.totalPossivel}</b> (${pctAm}%) · <b class="stm-rar-txt rar-lendaria">${amigoSel.lendarias || 0}L</b> · <b class="stm-rar-txt rar-rara">${amigoSel.raras || 0}R</b></span><div class="conq-rank-bar"><div style="width:${pctAm}%"></div></div></div></div>`
              + `</div>`
              + `<div class="conq-cat-vs-grid">`
              + catBar(icConq('fazenda'), 'Fazenda', euObj.totalFaz || 0, amigoSel.totalFaz || 0, stFaz.total)
              + catBar(icConq('coroa'), 'Império', euObj.totalImp || 0, amigoSel.totalImp || 0, stImp.total)
              + catBar(icConq('cassino'), 'Cassino', euObj.totalCas || 0, amigoSel.totalCas || 0, stCas.total)
              + `</div>`
              + `<div class="conq-resumo-cards">`
              + `<button type="button" class="conq-res-card${filtroComp === 'todas' ? ' ativo' : ''}" data-conq-comp-filtro="todas"><span>Todas</span><b>${baseEscopo.length}</b></button>`
              + `<button type="button" class="conq-res-card comum${filtroComp === 'ambos' ? ' ativo' : ''}" data-conq-comp-filtro="ambos"><span>Em comum</span><b>${nAmbos}</b></button>`
              + `<button type="button" class="conq-res-card eu${filtroComp === 'so_eu' ? ' ativo' : ''}" data-conq-comp-filtro="so_eu"><span>Só você tem</span><b>${nSoEu}</b></button>`
              + `<button type="button" class="conq-res-card am${filtroComp === 'so_amigo' ? ' ativo' : ''}" data-conq-comp-filtro="so_amigo"><span>Só ${esc(amigoSel.nome)}</span><b>${nSoAm}</b></button>`
              + `<button type="button" class="conq-res-card nem${filtroComp === 'nenhum' ? ' ativo' : ''}" data-conq-comp-filtro="nenhum"><span>Faltam pros 2</span><b>${nNenhum}</b></button>`
              + `</div></section>`;

            const barraControles = `<div class="conq-controles-bar">`
              + `<div class="conq-filtros" style="margin:0">`
              + [['tudo', 'Tudo'], ['fazenda', 'Fazenda'], ['imperio', 'Império'], ['cassino', 'Cassino']]
                .map(([id, rot]) => `<button type="button" class="conq-filtro${escopoComp === id ? ' ativo' : ''}" data-conq-comp-escopo="${id}">${esc(rot)}</button>`).join('')
              + `</div>`
              + `<div class="conq-controles-dir">`
              + `<input type="search" class="conq-busca-inp" data-conq-comp-busca value="${esc(buscaComp)}" placeholder="Buscar conquista…" aria-label="Buscar conquista">`
              + `<select class="conq-ordem-sel" data-conq-comp-ordem aria-label="Ordenar conquistas">`
              + `<option value="padrao"${ordemComp === 'padrao' ? ' selected' : ''}>Comum → Lendária</option>`
              + `<option value="diferencas"${ordemComp === 'diferencas' ? ' selected' : ''}>Diferenças primeiro</option>`
              + `<option value="raras"${ordemComp === 'raras' ? ' selected' : ''}>Mais raras na turma</option>`
              + `<option value="recentes"${ordemComp === 'recentes' ? ' selected' : ''}>Recentes primeiro</option>`
              + `</select></div></div>`;

            const linhasComp = filtradasComp.map(it => {
              const bTem = amigoTem(it), bEm = amigoEm(it);
              const aData = fmtDataConq(it.em) || (it.feita ? 'Antes da atualização' : '');
              const bData = fmtDataConq(bEm) || (bTem ? 'Antes da atualização' : '');
              const aPio = it.feita ? pioneiroDeJog(it.chave, euObj.chave) : null;
              const bPio = bTem ? pioneiroDeJog(it.chave, amigoSel.chave) : null;
              const rarInfo = R.RARIDADES_CONQ[it.raridade] || R.RARIDADES_CONQ.comum;
              const pctServ = rarServ[it.chave]?.pct;
              let quemPrimeiro = '';
              if (it.feita && bTem && it.em > 1e11 && bEm > 1e11 && Math.abs(it.em - bEm) >= 60e3) {
                quemPrimeiro = it.em < bEm
                  ? `<span class="conq-vel eu">Você pegou ${fmtDiffTempo(bEm - it.em)} antes</span>`
                  : `<span class="conq-vel am">${esc(amigoSel.nome)} pegou ${fmtDiffTempo(it.em - bEm)} antes</span>`;
              }
              const estadoCls = it.feita && bTem ? ' ambos' : it.feita ? ' so-eu' : bTem ? ' so-am' : ' nenhum';
              return `<div class="conq-comp-linha3 rar-${it.raridade}${estadoCls}">`
                + `<div class="conq-comp-cel eu ${it.feita ? 'ok' : 'nao'}">${it.feita ? `<b>✓${aPio ? ` ${medalhaHtml(aPio)}` : ''}</b><small>${aData}</small>` : `<span>${it.tipo === 'faz' ? `${fmt(it.prog)}/${fmt(it.meta)}` : 'Bloqueada'}</span>`}</div>`
                + `<div class="conq-comp-centro"><span class="conq-card-ic rar-${it.raridade}">${it.iconeHtml}</span><div class="conq-comp-desc"><div class="conq-comp-tit"><strong>${esc(it.nome)}</strong><span class="stm-rar-pill rar-${it.raridade}">${rarInfo.nome}</span>${pctServ != null ? `<small class="conq-pct-serv">${pctServ}% da turma</small>` : ''}</div><span>${esc(it.desc)}</span><div class="conq-comp-sub"><span class="conq-card-bonus">${esc(it.bonusTxt)}</span>${quemPrimeiro}</div></div></div>`
                + `<div class="conq-comp-cel am ${bTem ? 'ok' : 'nao'}">${bTem ? `<b>✓${bPio ? ` ${medalhaHtml(bPio)}` : ''}</b><small>${bData}</small>` : `<span>Bloqueada</span>`}</div>`
                + `</div>`;
            }).join('');

            corpo = modoBar + seletorAmigos + scorecard + barraControles
              + `<div class="conq-comp-cab3"><span>Você</span><span>Conquista</span><span>${esc(amigoSel.nome)}</span></div>`
              + `<div class="conq-comp-lista">${linhasComp || '<div class="conq-vazio">Nenhuma conquista nesse filtro.</div>'}</div>`;
          }
        } else {
          // Visão 2: Servidor Inteiro (estilo Steam Global Achievement Stats)
          const filtradasGlob = todas.filter(it => (escopoComp === 'tudo' || it.escopo === escopoComp) && bateBusca(it)).sort((a, b) => {
            const pa = rarServ[a.chave]?.pct ?? 0, pb = rarServ[b.chave]?.pct ?? 0;
            if (ordemComp === 'raras') return pa - pb || (R.RARIDADES_CONQ[b.raridade]?.ordem || 1) - (R.RARIDADES_CONQ[a.raridade]?.ordem || 1);
            if (ordemComp === 'recentes') return pb - pa || (R.RARIDADES_CONQ[a.raridade]?.ordem || 1) - (R.RARIDADES_CONQ[b.raridade]?.ordem || 1);
            return (R.RARIDADES_CONQ[a.raridade]?.ordem || 1) - (R.RARIDADES_CONQ[b.raridade]?.ordem || 1) || pb - pa;
          });
          const barraGlob = `<div class="conq-controles-bar">`
            + `<div class="conq-filtros" style="margin:0">`
            + [['tudo', 'Tudo'], ['fazenda', 'Fazenda'], ['imperio', 'Império'], ['cassino', 'Cassino']]
              .map(([id, rot]) => `<button type="button" class="conq-filtro${escopoComp === id ? ' ativo' : ''}" data-conq-comp-escopo="${id}">${esc(rot)}</button>`).join('')
            + `</div>`
            + `<div class="conq-controles-dir">`
            + `<input type="search" class="conq-busca-inp" data-conq-comp-busca value="${esc(buscaComp)}" placeholder="Buscar conquista…" aria-label="Buscar conquista">`
            + `<select class="conq-ordem-sel" data-conq-comp-ordem aria-label="Ordenar conquistas">`
            + `<option value="padrao"${ordemComp === 'padrao' ? ' selected' : ''}>Comum → Lendária</option>`
            + `<option value="raras"${ordemComp === 'raras' ? ' selected' : ''}>Mais raras na turma</option>`
            + `<option value="recentes"${ordemComp === 'recentes' ? ' selected' : ''}>Mais conquistadas</option>`
            + `</select></div></div>`;

          const linhasGlob = filtradasGlob.map(it => {
            const info = rarServ[it.chave] || { qtd: 0, pct: 0, quem: [] };
            const rarInfo = R.RARIDADES_CONQ[it.raridade] || R.RARIDADES_CONQ.comum;
            const quem = info.quem;
            const visiveis = quem.slice(0, 6);
            const sobra = quem.length - visiveis.length;
            const avatares = visiveis.map((q, idx) => {
              const p = pessoaConq(q.chave), podio = q.em && idx < 3;
              const dt = fmtDataConq(q.em);
              const tip = `${podio ? `${MEDALHA_PIO[idx + 1]}: ` : ''}${p.nome}${dt ? ` · ${dt}` : ''}`;
              return `<span class="conq-glob-av${podio ? ' pio' : ''}" title="${esc(tip)}">${avatarVizinhoHtml(p, 'conq-mini-av')}</span>`;
            }).join('') + (sobra > 0 ? `<span class="conq-glob-mais">+${sobra}</span>` : '');
            return `<div class="conq-glob-linha rar-${it.raridade}${it.feita ? ' feita' : ''}">`
              + `<span class="conq-card-ic rar-${it.raridade}">${it.iconeHtml}</span>`
              + `<div class="conq-glob-mid">`
              + `<div class="conq-comp-tit"><strong>${esc(it.nome)}</strong><span class="stm-rar-pill rar-${it.raridade}">${rarInfo.nome}</span>${it.feita ? '<span class="conq-eu-pill">✓ Você tem</span>' : ''}</div>`
              + `<span class="conq-glob-desc">${esc(it.desc)}</span>`
              + `<div class="conq-glob-bar-wrap"><div class="conq-glob-bar"><div style="width:${info.pct}%"></div></div><small><b>${info.pct}%</b> (${info.qtd}/${dadosConqServ.totalJogadores})</small></div>`
              + `</div>`
              + `<div class="conq-glob-quem">${quem.length ? avatares : '<span class="conq-glob-ninguem">Ninguém ainda</span>'}</div>`
              + `</div>`;
          }).join('');
          corpo = modoBar + barraGlob + `<div class="conq-comp-lista">${linhasGlob || '<div class="conq-vazio">Nenhuma conquista encontrada.</div>'}</div>`;
        }
      }
    } else {
      const listaAba = todas.filter(x => x.escopo === abaConquistas);
      const prontasAba = listaAba.filter(x => x.pronta).length;
      const filtradas = listaAba.filter(x => {
        if (filtroConq === 'desbloq') return x.feita;
        if (filtroConq === 'faltam') return !x.feita;
        if (filtroConq === 'prontas') return x.pronta;
        if (filtroConq === 'raras') return x.raridade === 'rara' || x.raridade === 'lendaria';
        return true;
      }).sort((a, b) => Number(b.pronta) - Number(a.pronta) || Number(b.feita) - Number(a.feita) || (R.RARIDADES_CONQ[a.raridade]?.ordem || 1) - (R.RARIDADES_CONQ[b.raridade]?.ordem || 1));

      const filtros = `<div class="conq-filtros">`
        + [['todas', `Todas (${listaAba.length})`], ['desbloq', `Desbloqueadas (${listaAba.filter(x => x.feita).length})`], ['faltam', `Faltam (${listaAba.filter(x => !x.feita).length})`], ...(prontasAba ? [['prontas', `Prontas (${prontasAba})`]] : []), ['raras', 'Raras e lendárias']]
          .map(([id, rot]) => `<button type="button" class="conq-filtro${filtroConq === id ? ' ativo' : ''}" data-conq-filtro="${id}">${esc(rot)}</button>`).join('')
        + `</div>`;

      const cards = filtradas.map(it => {
        const rarInfo = R.RARIDADES_CONQ[it.raridade] || R.RARIDADES_CONQ.comum;
        const pctServ = rarServ[it.chave]?.pct;
        const pioPos = it.feita ? pioneiroDe(it.chave) : null;
        const dataTxt = fmtDataConq(it.em) || (it.feita ? 'Antes desta atualização' : '');
        const pctProg = it.meta > 0 ? Math.min(100, Math.round((it.prog / it.meta) * 100)) : 0;
        const cls = `conq-card rar-${it.raridade}${it.pronta ? ' pronta' : it.feita ? ' feita' : ' bloqueada'}`;
        return `<article class="${cls}">`
          + `<span class="conq-card-ic rar-${it.raridade}">${it.iconeHtml}</span>`
          + `<div class="conq-card-body">`
          + `<div class="conq-card-topo"><strong>${esc(it.nome)}</strong><span class="stm-rar-pill rar-${it.raridade}">${rarInfo.nome}</span>${pioPos ? `<span class="stm-pio-pill">${MEDALHA_PIO[pioPos]}</span>` : ''}</div>`
          + `<p class="conq-card-desc">${esc(it.desc)}</p>`
          + `<div class="conq-card-rodape"><span class="conq-card-bonus">${esc(it.bonusTxt)}</span>${pctServ != null ? `<span class="conq-pct-serv">${pctServ}% da turma</span>` : ''}${dataTxt ? `<span class="conq-data">${dataTxt}</span>` : ''}</div>`
          + (!it.feita && it.tipo === 'faz' ? `<div class="conq-prog-wrap"><div class="conq-prog-bar"><div style="width:${pctProg}%"></div></div><small>${fmt(it.prog)}/${fmt(it.meta)}</small></div>` : '')
          + `</div>`
          + (it.pronta ? `<button type="button" class="cassino-botao pequeno ouro" data-resgatar-conquista="${esc(it.id)}">Resgatar</button>` : it.feita ? '<span class="conq-ok-sel">✓</span>' : '')
          + `</article>`;
      }).join('');
      corpo = filtros + `<div class="conq-grid">${cards || '<div class="conq-vazio">Nenhuma conquista nesse filtro.</div>'}</div>`;
    }
    por(cont, `<div class="conq-hub">${cab}<div class="conq-hub-corpo">${corpo}</div></div>`);
  }
  let carregandoAmigos = false;
  async function carregarAmigos(silencioso = false) {
    if (silencioso && (listaAmigos || carregandoAmigos)) return;
    carregandoAmigos = true;
    try {
      const r = await pedir('amigos');
      listaAmigos = r.amigos || [];
      desenhar();
      if (friendDockAberto) desenharFriendDock(); // aberta no salão, ficava em "Carregando vizinhos…"
    } finally {
      carregandoAmigos = false;
    }
  }
  async function visitar(chave, cenaAlvo = 'cassino') {
    const r = await pedir('visitar', { chave });
    if (r.erro) return showToast(r.erro, 'error');
    fecharLoja(); fecharJornal();
    if (!visitando) meuAndar = andarVisto;
    if (visitando?.chave !== r.amigo.chave) irAndar('terreo'); // toda visita entra pela porta
    visitando = r.amigo;
    $('.cassino-visitando').hidden = false;
    const tit = $('.cassino-visitando .visita-titulo') || $('.cassino-visitando span');
    if (tit) tit.textContent = `${cenaAlvo === 'roca' ? 'Fazenda' : 'Cassino'} de ${visitando.nome}`;
    const btnTrocar = $('[data-visita-trocar]');
    if (btnTrocar) btnTrocar.textContent = cenaAlvo === 'roca' ? 'Ver Cassino' : 'Ver Fazenda';
    atualizarAjudar();
    trocarCena(cenaAlvo);
    desenharFriendDock();
  }
  // Recarrega a fazenda do amigo sem mudar de cena (a compra recusada não pode jogar pra aba Cassino).
  async function atualizarVisita(chave) {
    const r = await pedir('visitar', { chave });
    if (r.amigo && visitando?.chave === chave) { visitando = r.amigo; desenhar(); }
  }
  function sairDaVisita() {
    if (visitando) andarVisto = meuAndar;
    visitando = null; assinatura = ''; assinaturaFaz = '';
    editandoFaz = false; rascunhoFaz = null; fecharPainelFaz();
    $('.cassino-visitando').hidden = true;
  }
  function atualizarAjudar() {
    if (!visitando) return;
    const b = $('.cassino-ajudar'), ajudou = e.ajudasHoje[visitando.chave];
    b.disabled = Boolean(ajudou);
    b.textContent = ajudou ? 'Ajudou hoje' : `Ajudar ${visitando.nome}`;
    const br = $('.cassino-regar');
    if (br) {
      const regou = Boolean(visitando.regouHoje || e.regadasDadasHoje?.[visitando.chave]);
      const cheias = Boolean(visitando.regadasCheias);
      br.disabled = regou || cheias;
      br.textContent = regou ? '💧 Regou hoje' : cheias ? '💧 Já regada' : '💧 Dar uma mão';
    }
  }
  async function ajudar(chave, ev) {
    const r = await acao('ajudar', { chave }, ev, x => `+${fmt(x.amigo ? x.amigo.valor : 0)}`);
    if (!r) return;
    const cx = ev?.clientX || window.innerWidth / 2, cy = ev?.clientY || 140;
    estourarTela(cx, cy, 'ouro', 10);
    voarCoinsHud(cx, cy, 4);
    showToast(`Você e ${r.amigo.nome} ganharam ${fmt(r.amigo.valor)} coins cada pela ajuda.`, 'success');
    if (listaAmigos) { const a = listaAmigos.find(x => x.chave === chave); if (a) a.ajudouHoje = true; }
    atualizarAjudar(); desenhar();
  }
  // Subiu a fama de um tipo de máquina apostando no jogo dele.
  socket.on('cassino-fama', d => {
    if (!R.CK.MAQ[d.tipo]) return;
    const topo = R.FAMA[d.tipo].metas.length;
    if (d.nivel > topo) showToast(`Fama ★★★★★ +${d.nivel - topo}: ${R.CK.MAQ[d.tipo].nome} dá mais +${Math.round(R.LENDA_BONUS * 100)}% de F$ na casa toda.`, 'success', 5000);
    else showToast(`Fama ${'★'.repeat(d.nivel)}: ${R.CK.MAQ[d.tipo].nome} fatura +${Math.round(d.nivel * R.CK.FAMA_MULT * 100)}% de F$ no Seu cassino.`, 'success', 5000);
    ver();
  });
  socket.on('cassino-missao', m => {
    if (m.pronta) { showToast(`Missão do dia feita: +${fmtF(m.premio)} F$ no Seu cassino.`, 'success', 6000); tocar('pote', 0, .5); }
    if (e) ver();
  });
  socket.on('cassino-barraca', d => {
    const extras = [d.vales ? `+${d.vales} Vale` : '', d.vila ? `+${d.vila} Vila` : ''].filter(Boolean).join(' · ');
    showToast(`${d.nome} comprou ${d.qtd}× ${R.nomeDe(d.item)} na sua barraquinha: +${fmt(d.preco)} coins${extras ? ` (${extras}!)` : '.'}`, 'success', 5500);
    tocar('fichas', 0, .5);
    ver();
  });
  socket.on('cassino-ajuda', d => {
    showToast(`${d.nome} ajudou seu cassino: +${fmt(d.valor)} coins.`, 'success', 5000);
    tocar('fichas', 0, .5);
    ver();
  });
  socket.on('cassino-jornal', d => {
    if (d.tipo === 'destaque') showToast(`📰 ${d.nome} anunciou ${d.qtd}× ${R.nomeDe(d.item)} por ${fmt(d.preco)} no Jornal!`, 'info', 4500);
    else if (d.tipo === 'ajuda') showToast(`❗ ${d.nome} pediu ajuda na Carga: ${d.qtd}× ${R.nomeDe(d.item)}!`, 'info', 4500);
    else if (d.tipo === 'procurado') {
      showToast(`🛒 ${d.nome} anunciou ${d.qtd}× ${R.nomeDe(d.item)} por ${fmt(d.preco)} na Barraquinha (${d.motivo})!`, 'success', 5500);
      tocar('ficha-1', 0, .35);
    }
    if (ativo()) carregarJornal(true);
  });
  socket.on('cassino-caixa', d => {
    showToast(`✓ ${d.nome} encheu sua caixa de ${d.qtd}× ${R.nomeDe(d.item)}!`, 'success', 5000);
    tocar('fichas', 0, .5);
    ver();
  });
  socket.on('cassino-arvore', d => {
    showToast(`🌱 ${d.nome} reviveu uma árvore no seu Pomar!`, 'success', 5000);
    tocar('fichas', 0, .5);
    ver();
  });
  socket.on('cassino-troca', d => {
    showToast(`⇄ ${d.nome} aceitou sua troca: você recebeu ${d.quer.qtd}× ${R.nomeDe(d.quer.item)}${d.vales ? ' e +1 Vale' : ''}!`, 'success', 5000);
    tocar('fichas', 0, .5);
    ver();
  });
  socket.on('cassino-vila-subiu', d => {
    showToast(`🏛️ Cooperativa da Vila subiu pro Nv. ${d.nivel}: ${d.nome} (${d.buff})!${d.por ? ` Concluído por ${d.por}.` : ''}`, 'success', 6500);
    tocarFaz('marco_subiu', 0.6);
    ver();
    if (ativo()) carregarJornal(true);
  });
  socket.on('cassino-pedido', d => {
    showToast(`🙋 ${d.nome} pediu ${d.qtd}× ${R.nomeDe(d.item)} na Vila!`, 'info', 4500);
    if (ativo()) carregarJornal(true);
  });
  socket.on('cassino-pedido-doacao', d => {
    showToast(`🎁 ${d.nome} te mandou ${d.qtd}× ${R.nomeDe(d.item)} no seu pedido da Vila!`, 'success', 5000);
    tocar('fichas', 0, .5);
    ver();
  });
  socket.on('cassino-regada', d => {
    showToast(`💧 ${d.nome} deu uma mão na sua fazenda! +${d.turboMin}m de Adubo Turbo 2×!`, 'success', 5500);
    tocarFaz('marco_prog', 0.5);
    ver();
  });

  // ---------- Cenas ----------
  function trocarCena(nova) {
    cena = nova;
    raiz.dataset.mundo = nova;
    if (editando) { editando = false; rascunhoSalao = null; clickerUI.previaLugar(null); $('.cassino-dica-edicao').hidden = true; }
    if (editandoFaz) { editandoFaz = false; rascunhoFaz = null; devolverCameraFaz(); $('.cassino-dica-edicao-faz').hidden = true; }
    setSementeNaMao(null);
    fecharPainelFaz();
    if (nova === 'amigos' || nova === 'conquistas' || visitando) { fecharLoja(); fecharJornal(); }
    $('.cassino-abrir-loja').hidden = nova === 'amigos' || nova === 'conquistas' || Boolean(visitando);
    $('.cassino-editar').hidden = nova !== 'cassino' || Boolean(visitando);
    if ($('.cassino-editar-faz')) $('.cassino-editar-faz').hidden = nova !== 'roca' || Boolean(visitando) || !e || !R.retangulosFazenda(e).length;
    $('.cassino-acoes-fazenda').hidden = nova !== 'roca' || Boolean(visitando);
    $('.cassino-celeiro').hidden = nova !== 'roca';
    $('.cassino-despensa').hidden = nova !== 'roca' || Boolean(visitando);
    if ($('.cassino-materiais')) $('.cassino-materiais').hidden = nova !== 'roca' || Boolean(visitando);
    raiz.querySelectorAll('[data-cena-aba]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.cenaAba === nova)));
    raiz.querySelectorAll('.cassino-cena').forEach(c => { c.hidden = c.dataset.cena !== nova; });
    if (nova === 'amigos') { friendDockAberto = false; if (visitando) sairDaVisita(); carregarAmigos(); }
    else if (nova === 'conquistas') { friendDockAberto = false; if (visitando) sairDaVisita(); carregarConquistasServidor(true); }
    else if (!visitando) { carregarAmigos(true); if (nova === 'roca') { carregarJornal(true); tentarAbrirCheckinAuto(e); } }
    desenharWidgetVila();
    desenharFriendDock();
    desenhar();
    if (nova === 'cassino') medirEscala();
    else if (nova === 'roca') { medirFazenda(); requestAnimationFrame(() => medirFazenda()); }
    sincronizarMusicaFazenda();
  }

  // Arrastar pra colher canteiros prontos em sequência (estilo Hay Day) ou selecionar vários canteiros
  let arrastandoColheita = false;
  const colhidosNoArrasto = new Set();
  const aplicarSelCanteiro = (bt, modo) => {
    const i = Number(bt.dataset.canteiro);
    if (!Number.isSafeInteger(i)) return;
    const mudou = modo === 'add' ? !canteirosSel.has(i) : canteirosSel.has(i);
    if (!mudou) return;
    if (modo === 'add') canteirosSel.add(i); else canteirosSel.delete(i);
    bt.classList.toggle('selecionado', modo === 'add');
    desenharBarraSelecao(e);
  };
  function colherCanteiroArrasto(el, ev) {
    const i = Number(el.dataset.canteiro);
    if (colhidosNoArrasto.has(i) || visualCanteiro.has(i)) return;
    const c = e?.canteiros?.[i];
    if (!c) return;
    const tNow = agora();
    if (c.plantado + R.tempoCultura(e, c.cultura, tNow) > tNow) return;
    colhidosNoArrasto.add(i);
    el.classList.remove('pronto');
    const cultura = c.cultura, pt = CANT(i);
    colhidosManual.set(i, performance.now() + 1800);
    visualCanteiro.delete(i);
    marcarPopCanteiro(i, 'pop-colher');
    particulasFazenda(pt.x + 11, pt.y + 10, 'colheita', 5);
    voarItemFazenda(cultura, pt.x + 11, pt.y + 10, 'celeiro', 2);
    acao('colher', { i }, ev, rotuloColheita(R.CULTURAS[cultura].nome)).then(r => {
      if (r?.drop) {
        voarItemFazenda(r.drop, pt.x + 11, pt.y + 8, 'material', 1);
        showToast(`Achou +1 ${R.MATERIAIS[r.drop].nome}!`, 'success', 2000);
      }
    });
  }
  function plantarCanteiroArrasto(el, ev) {
    if (!sementeNaMao) return;
    const i = Number(el.dataset.canteiro);
    if (plantadosNoArrasto.has(i) || e?.canteiros?.[i]) return;
    plantadosNoArrasto.add(i);
    el.classList.remove('vazio');
    const pt = CANT(i), cult = sementeNaMao;
    marcarPopCanteiro(i, 'pop-plantar');
    particulasFazenda(pt.x + 11, pt.y + 12, 'terra', 4);
    acao('plantar', { i, cultura: cult }, ev);
  }
  $('.cassino-fazenda-canteiros').addEventListener('pointerdown', ev => {
    if (visitando || editandoFaz || ev.button !== 0) return;
    const btAny = ev.target.closest('.faz-canteiro:not(.bloqueado)');
    if (btAny && (selecionandoCanteiros || ev.shiftKey)) {
      ev.preventDefault();
      if (!selecionandoCanteiros) { selecionandoCanteiros = true; fecharPainelFaz(); setSementeNaMao(null); }
      const i = Number(btAny.dataset.canteiro);
      arrastoSel = canteirosSel.has(i) ? 'del' : 'add';
      ignorarClickCant = true;
      aplicarSelCanteiro(btAny, arrastoSel);
      const btSel = $('.faz-hud-br [data-roca="selecionar"]') || $('.cassino-acoes-fazenda [data-roca="selecionar"]');
      if (btSel) { btSel.classList.add('ouro'); btSel.textContent = 'Concluir seleção'; }
      return;
    }
    const btVazio = sementeNaMao ? ev.target.closest('.faz-canteiro.vazio') : null;
    if (btVazio) {
      ev.preventDefault();
      arrastandoPlantio = true;
      ignorarClickCant = true;
      plantadosNoArrasto.clear();
      fazEl()?.classList.add('faz-arrastando');
      plantarCanteiroArrasto(btVazio, ev);
      return;
    }
    const bt = ev.target.closest('.faz-canteiro.pronto');
    if (!bt) return;
    ev.preventDefault();
    arrastandoColheita = true;
    ignorarClickCant = true;
    colhidosNoArrasto.clear();
    fazEl()?.classList.add('faz-arrastando');
    colherCanteiroArrasto(bt, ev);
  });
  window.addEventListener('pointermove', ev => {
    if (arrastoSel) {
      const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('.faz-canteiro:not(.bloqueado)');
      if (el) aplicarSelCanteiro(el, arrastoSel);
      return;
    }
    if (arrastandoPlantio) {
      const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('.faz-canteiro.vazio');
      if (el) plantarCanteiroArrasto(el, ev);
      return;
    }
    if (arrastandoColheita) {
      const el = document.elementFromPoint(ev.clientX, ev.clientY)?.closest?.('.faz-canteiro.pronto');
      if (el) colherCanteiroArrasto(el, ev);
    }
  });
  const encerrarArrastoFaz = () => { fazEl()?.classList.remove('faz-arrastando'); };
  window.addEventListener('pointerup', encerrarArrastoFaz);
  window.addEventListener('pointercancel', encerrarArrastoFaz);
  // Câmera da fazenda: a roda do mouse dá zoom e arrastar na grama move
  const cenaRocaEl = $('.cassino-cena[data-cena="roca"]');
  if (cenaRocaEl) {
    cenaRocaEl.addEventListener('wheel', ev => {
      if (cena !== 'roca' || ev.target.closest('.cassino-painel-faz, .cassino-sementes')) return;
      ev.preventDefault();
      const antes = zoomFaz;
      const minZ = ZOOM_FAZ_LONGE;
      const passo = ev.deltaY < 0 ? 0.16 : -0.16;
      zoomFaz = Math.max(minZ, Math.min(ZOOM_FAZ_MAX, zoomFaz + passo));
      if (zoomFaz !== antes) {
        const r = cenaRocaEl.getBoundingClientRect();
        const cx = ev.clientX - (r.left + r.width / 2);
        const cy = ev.clientY - (r.top + r.height / 2);
        const fator = zoomFaz / antes;
        panFaz.x = (panFaz.x - cx) * fator + cx;
        panFaz.y = (panFaz.y - cy) * fator + cy;
        aplicarCameraFaz(); guardarCameraFaz();
      }
    }, { passive: false });
    cenaRocaEl.addEventListener('pointerdown', ev => {
      const ehMeio = ev.button === 1;
      const livre = ev.button === 0 && !ev.target.closest('button, .faz-canteiro, .faz-obj, .faz-balao, .cassino-edicao-faz-bar, .cassino-selecao-canteiros, .cassino-semente-mao, .cassino-zoom-faz');
      if (editandoFaz && !visitando && livre && !arrastoFaz) {
        ev.preventDefault();
        const el = document.createElement('div');
        el.className = 'edicao-caixa-sel';
        cenaRocaEl.append(el);
        const base = ev.shiftKey ? new Set(selecionadasFaz) : new Set();
        if (!ev.shiftKey) { selecionadasFaz.clear(); sincronizarSelecaoFazUI(); }
        caixaSelFaz = { el, cenaEl: cenaRocaEl, x0: ev.clientX, y0: ev.clientY, base, moveu: false };
        return;
      }
      if (zoomFaz <= 1.001) return;
      if (!ehMeio && !livre) return;
      ev.preventDefault();
      arrastoPanFaz = { x0: ev.clientX, y0: ev.clientY, px: panFaz.x, py: panFaz.y };
      cenaRocaEl.classList.add('arrastando-pan');
    });
  }
  // No celular, dois dedos dão zoom e arrastam o mapa ao mesmo tempo
  const pincaFaz = cenaRocaEl && criarPinca(cenaRocaEl, {
    comecar() {
      arrastoPanFaz = null; arrastandoPlantio = arrastandoColheita = false; arrastoSel = null;
      cenaRocaEl.classList.add('arrastando-pan');
    },
    mudar({ fator, x, y, dx, dy }) {
      const antes = zoomFaz, r = cenaRocaEl.getBoundingClientRect();
      zoomFaz = Math.max(ZOOM_FAZ_LONGE, Math.min(ZOOM_FAZ_MAX, zoomFaz * fator));
      const cx = x - (r.left + r.width / 2), cy = y - (r.top + r.height / 2), f = zoomFaz / antes;
      panFaz.x = (panFaz.x + dx - cx) * f + cx;
      panFaz.y = (panFaz.y + dy - cy) * f + cy;
      aplicarCameraFaz(false);
    },
    acabar() { cenaRocaEl.classList.remove('arrastando-pan'); aplicarCameraFaz(); guardarCameraFaz(); },
  });
  const atualizarCaixaSel = (box, ev, seletor, getChave, setAlvo, syncUi) => {
    const rCena = box.cenaEl.getBoundingClientRect();
    const x1 = Math.min(box.x0, ev.clientX), y1 = Math.min(box.y0, ev.clientY);
    const x2 = Math.max(box.x0, ev.clientX), y2 = Math.max(box.y0, ev.clientY);
    if (x2 - x1 > 4 || y2 - y1 > 4) box.moveu = true;
    box.el.style.left = `${x1 - rCena.left}px`;
    box.el.style.top = `${y1 - rCena.top}px`;
    box.el.style.width = `${x2 - x1}px`;
    box.el.style.height = `${y2 - y1}px`;
    if (!box.moveu) return;
    setAlvo.clear();
    for (const k of box.base) setAlvo.add(k);
    raiz.querySelectorAll(seletor).forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.right >= x1 && r.left <= x2 && r.bottom >= y1 && r.top <= y2) {
        setAlvo.add(getChave(el));
      }
    });
    syncUi();
  };
  window.addEventListener('pointermove', ev => {
    if (caixaSelSalao) {
      atualizarCaixaSel(caixaSelSalao, ev, '.cassino-pecas .cassino-obj', el => `${el.dataset.tipo}:${el.dataset.i}`, selecionadasSalao, sincronizarSelecaoSalaoUI);
      return;
    }
    if (caixaSelFaz) {
      atualizarCaixaSel(caixaSelFaz, ev, '.cassino-fazenda-pecas .faz-obj', el => `${el.dataset.fazTipo}:${el.dataset.fazI}`, selecionadasFaz, sincronizarSelecaoFazUI);
      return;
    }
    if (!arrastoPanFaz || pincaFaz?.ativa) return;
    panFaz.x = arrastoPanFaz.px + (ev.clientX - arrastoPanFaz.x0);
    panFaz.y = arrastoPanFaz.py + (ev.clientY - arrastoPanFaz.y0);
    aplicarCameraFaz();
  });
  window.addEventListener('pointerup', () => {
    if (caixaSelSalao) { caixaSelSalao = removerCaixaSel(caixaSelSalao); }
    if (caixaSelFaz) { caixaSelFaz = removerCaixaSel(caixaSelFaz); }
    if (arrastoPanFaz) { arrastoPanFaz = null; guardarCameraFaz(); cenaRocaEl?.classList.remove('arrastando-pan'); }
    const tinhaArrasto = arrastandoColheita || arrastandoPlantio || Boolean(arrastoSel);
    arrastandoColheita = false; colhidosNoArrasto.clear();
    arrastandoPlantio = false; plantadosNoArrasto.clear();
    if (arrastoSel) arrastoSel = null;
    if (tinhaArrasto) setTimeout(() => { ignorarClickCant = false; }, 0);
  });
  cenaRocaEl?.addEventListener('contextmenu', ev => {
    if (cena === 'roca' && sementeNaMao) {
      ev.preventDefault();
      setSementeNaMao(null);
    }
  });
  window.addEventListener('keydown', ev => {
    if (!ativo()) return;
    if (ev.key === 'Escape') {
      if (friendDockAberto) { friendDockAberto = false; desenharFriendDock(); return; }
      if (cena === 'roca' && sementeNaMao) setSementeNaMao(null);
      return;
    }
    if (cena === 'roca' && sementeNaMao && ev.key >= '1' && ev.key <= '9' && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.target.closest?.('input, textarea, select, [contenteditable="true"]')) {
      const liberadas = Object.keys(R.CULTURAS).filter(k => e?.culturas?.[k]);
      const alvo = liberadas[Number(ev.key) - 1];
      if (alvo && alvo !== sementeNaMao) {
        ev.preventDefault();
        setSementeNaMao(alvo);
        SOM.proxima?.();
      }
    }
  });

  // ---------- Cliques ----------
  raiz.addEventListener('click', async ev => {
    if (ev.target === $('.cassino-ajuda-modal')) return fecharAjudaBar();
    if (ev.target === $('.cassino-marco-modal')) return fecharModalMarco();
    if (ev.target === $('.cassino-imperio-modal')) return fecharModalImperio();
    if (ev.target === $('.cassino-checkin-modal')) return fecharModalCheckin();
    if (ev.target === $('.cassino-loja-modal')) return fecharLoja(true);
    if (ev.target === $('.cassino-jornal-modal')) return fecharJornal();
    if (ev.target.closest('[data-abrir-vila]')) return abrirJornal('vila');
    const irOrigemEl = ev.target.closest('[data-ir-origem]');
    if (irOrigemEl) {
      ev.preventDefault();
      ev.stopPropagation();
      return irParaOrigemItem(irOrigemEl.dataset.irOrigem);
    }
    const b = ev.target.closest('button');
    const pop = $('.cassino-sementes');
    const painelFaz = $('.cassino-painel-faz');
    if (!pop.hidden && !ev.target.closest('.cassino-sementes') && !ev.target.closest('[data-canteiro]') && !ev.target.closest('[data-barraca-vaga]') && !ev.target.closest('[data-vender], [data-vender-item]') && !ev.target.closest('[data-sel-acao="plantar"]') && !ev.target.closest('.faz-obj.obj-campo')) pop.hidden = true;
    const objFaz = ev.target.closest('.faz-obj');
    if (!painelFaz.hidden && !ev.target.closest('.cassino-painel-faz') && !ev.target.closest('.cassino-sementes') && !objFaz && !ev.target.closest('[data-abrir-construcao]')) fecharPainelFaz();
    if (!b && objFaz) {
      if (objFaz.dataset.fazTipo === 'campo') return;
      if (!editandoFaz && (!visitando || objFaz.dataset.fazTipo === 'barraquinha' || objFaz.dataset.fazTipo === 'pomar')) abrirPainelFaz(objFaz.dataset.fazTipo, objFaz);
      return;
    }
    if (!b) return;
    const d = b.dataset;
    // botões do clicker: os do painel e do salão já são tratados lá; os da Loja passam pra ele
    // (pelo caminho do clique: o botão pode ter saído da tela no redesenho, e aí contaria duas vezes)
    if (ev.composedPath().some(el => el.matches?.('.ck-painel, .ck-camada'))) return;
    if (Object.keys(d).some(k => /^ck[A-Z]/.test(k))) return clickerUI.aoClicar(ev);
    if (d.cardapioPor || d.cardapioTirar) {
      const l = [...(e.cardapio || [])].slice(0, R.vagasCardapio(e));
      if (d.cardapioPor) l.push(d.cardapioPor);
      else l.splice(l.indexOf(d.cardapioTirar), 1);
      return mudarCardapio(l);
    }
    if (d.irFazenda != null) {
      fecharAjudaBar();
      fecharModalImperio();
      fecharLoja(true);
      return trocarCena('roca');
    }
    if (d.irCassino != null) {
      fecharModalImperio();
      fecharLoja(true);
      return trocarCena('cassino');
    }
    if (d.abrirImperio != null) return abrirModalImperio();
    if (d.fecharImperio != null) return fecharModalImperio();
    if (d.importarDegustacao) {
      const r = await acao('importarDegustacao', { andarId: d.importarDegustacao });
      if (r) {
        tocar('fichas', 0, .45);
        showToast(`🎩 Contrato do Maitre ativo por 6h com ${R.nomeDe(r.item)}!${r.escasso ? ' (-50% escassez)' : ''}`, 'success', 3800);
        if (ajudaAberta) por($('.cassino-ajuda-corpo'), htmlCardapio(vendo()));
      }
      return;
    }
    if (d.ajudaBar != null) return abrirAjudaBar(b);
    if (d.fecharAjuda != null) return fecharAjudaBar();
    if (d.fecharMarco != null) return fecharModalMarco();
    if (d.marcoLoja != null) { fecharModalMarco(); return abrirLoja('construcoes'); }
    if (d.abrirCheckin != null) return abrirModalCheckin();
    if (d.fecharCheckin != null) return fecharModalCheckin();
    if (d.abrirLoja != null) return abrirLoja();
    if (d.abrirMinistro != null) return abrirLoja('melhorias');
    if (d.fecharLoja != null) return fecharLoja(true);
    if (d.abrirJornal != null) return abrirJornal();
    if (d.fecharJornal != null) return fecharJornal();
    if (d.atualizarJornal != null) return carregarJornal();
    if (d.jornalAba && ABAS_JORNAL.some(a => a.id === d.jornalAba)) {
      abaJornal = d.jornalAba; gavetaJornal = null; tocarFaz('jornal', 0.38);
      return desenharJornal();
    }
    if (d.jornalVirar) return virarPaginaJornal(Number(d.jornalVirar));
    if (d.jornalPapel && (d.jornalPapel === 'creme' || d.jornalPapel === 'noturno')) {
      localStorage.setItem(LS_JORNAL_PAPEL, d.jornalPapel);
      aplicarPapelJornal();
      return;
    }
    if (d.jornalPapelToggle != null) {
      const atual = localStorage.getItem(LS_JORNAL_PAPEL) === 'noturno' ? 'noturno' : 'creme';
      localStorage.setItem(LS_JORNAL_PAPEL, atual === 'creme' ? 'noturno' : 'creme');
      aplicarPapelJornal();
      return;
    }
    if (d.jornalGaveta) { gavetaJornal = gavetaJornal === d.jornalGaveta ? null : d.jornalGaveta; return desenharJornal(); }
    if (d.musicaToggle != null) {
      musicaOn = !musicaOn;
      if (musicaOn && musicaVol === 0) { musicaVol = 22; localStorage.setItem(LS_MUS_VOL, '22'); }
      localStorage.setItem(LS_MUS_ON, musicaOn ? '1' : '0');
      sincronizarMusicaFazenda();
      return;
    }
    if (d.abrirCorreio != null) return abrirPainelFaz('correio');
    if (d.visitarFaz) return visitar(d.visitarFaz, 'roca');
    if (d.verConquistas) { // atalhos da Loja e do Jornal: quem da turma já fez cada uma
      abaConquistas = 'comparar'; modoComparar = 'servidor'; buscaComp = '';
      escopoComp = d.verConquistas === 'cas' ? 'cassino' : 'fazenda';
      return trocarCena('conquistas');
    }
    if (d.jornalComprar) {
      const r = await acao('comprarBarraca', { chave: d.jornalComprar, vaga: Number(d.vaga), item: d.item, qtd: Number(d.qtd), preco: Number(d.preco) }, ev, x => `-${fmt(x.valor)}`);
      if (r) {
        carimbarCardJornal(b, 'ESGOTADO', 'verm');
        showToast(`Comprou ${d.qtd}× ${R.nomeDe(d.item)} pelo Jornal!`, 'success', 2200);
        setTimeout(() => carregarJornal(true), 850);
      }
      return;
    }
    if (d.jornalAjudarCaixa) {
      const r = await acao('ajudarCaixa', { chave: d.jornalAjudarCaixa, i: Number(d.idx) }, ev, x => `+${fmt(x.valor)}`);
      if (r) {
        carimbarCardJornal(b, 'AJUDADO!', 'verde');
        showToast(`Caixa ajudada! +${fmt(r.valor)} coins${r.vales ? ` e +${r.vales} Vales` : ''}${r.drop ? ` + 1 ${R.MATERIAIS[r.drop].nome}` : ''}!`, 'success', 2600);
        setTimeout(() => carregarJornal(true), 850);
      }
      return;
    }
    if (d.jornalReviver) {
      const r = await acao('reviverArvore', { chave: d.jornalReviver, i: Number(d.idx) }, ev, x => `+${fmt(x.valor)}`);
      if (r) {
        carimbarCardJornal(b, 'REVIVIDA!', 'verde');
        const cx = ev?.clientX || window.innerWidth / 2, cy = ev?.clientY || window.innerHeight / 2;
        estourarTela(cx, cy, 'folha', 12);
        voarCoinsHud(cx, cy, 4);
        showToast(`Árvore revivida! +${fmt(r.valor)} coins${r.vales ? ` e +${r.vales} Vale` : ''}!`, 'success', 2400);
        setTimeout(() => carregarJornal(true), 850);
      }
      return;
    }
    if (d.proporTroca != null) {
      const form = $('.cassino-jornal-modal [data-troca-form]');
      if (!form) return;
      const daItem = form.querySelector('[name="daItem"]').value, daQtd = Number(form.querySelector('[name="daQtd"]').value);
      const querItem = form.querySelector('[name="querItem"]').value, querQtd = Number(form.querySelector('[name="querQtd"]').value);
      const r = await acao('proporTroca', { daItem, daQtd, querItem, querQtd });
      if (r) { gavetaJornal = null; showToast('Troca publicada no Jornal!', 'success', 2200); carregarJornal(true); }
      return;
    }
    if (d.cancelarTroca != null) {
      const r = await acao('cancelarTroca', { id: Number(d.cancelarTroca) });
      if (r) { showToast('Troca cancelada e itens devolvidos.'); carregarJornal(true); }
      return;
    }
    if (d.aceitarTroca) {
      const r = await acao('aceitarTroca', { chave: d.aceitarTroca, id: Number(d.id) });
      if (r) {
        carimbarCardJornal(b, 'TROCADO!', 'verde');
        showToast(`Troca feita! Recebeu ${r.troca.da.qtd}× ${R.nomeDe(r.troca.da.item)}${r.vales ? ' e +1 Vale' : ''}!`, 'success', 2400);
        setTimeout(() => carregarJornal(true), 850);
      }
      return;
    }
    if (d.abrirBau != null && visitando) {
      const bp = R.bauVisitaEm(visitando.estado, visitando.chave, R.diaDe(agora()));
      const r = await acao('abrirBau', { chave: visitando.chave }, ev, x => x.premio?.valor ? `+${fmt(x.premio.valor)}` : 'Baú!');
      if (r?.premio) {
        const pr = r.premio;
        if (bp) particulasFazenda(bp.x, bp.y, 'brilho', 8);
        if (pr.tipo === 'material') {
          if (bp) voarItemFazenda(pr.item, bp.x, bp.y, 'material', 1);
          showToast(`Baú Misterioso: achou +1 ${R.MATERIAIS[pr.item].nome}!`, 'success', 3200);
        } else if (pr.tipo === 'vales') {
          showToast(`Baú Misterioso: ganhou +${pr.vales} Vales-Agradecimento!`, 'success', 3200);
        } else if (pr.tipo === 'turbo') {
          showToast(`Baú Misterioso: +${pr.turboMin} min de Adubo Turbo 2×!`, 'success', 3200);
        } else {
          showToast(`Baú Misterioso: ganhou +${fmt(pr.valor)} coins!`, 'success', 3200);
        }
        atualizarBadgeJornal();
      }
      return;
    }
    if (d.conqAba) {
      abaConquistas = d.conqAba;
      if (abaConquistas === 'comparar') carregarConquistasServidor(true);
      desenharConquistas();
      return;
    }
    if (d.conqFiltro) { filtroConq = d.conqFiltro; desenharConquistas(); return; }
    if (d.conqCompModo) { modoComparar = d.conqCompModo; desenharConquistas(); return; }
    if (d.conqCompFiltro) { filtroComp = d.conqCompFiltro; desenharConquistas(); return; }
    if (d.conqCompEscopo) { escopoComp = d.conqCompEscopo; desenharConquistas(); return; }
    if (d.conqAtualizar != null) { carregarConquistasServidor(true); return; }
    if (d.compararConq) {
      amigoCompChave = d.compararConq;
      abaConquistas = 'comparar';
      modoComparar = 'vs';
      if (cena !== 'conquistas') trocarCena('conquistas');
      else { carregarConquistasServidor(true); desenharConquistas(); }
      return;
    }
    if (d.filtroMedalha) { filtroMedalhas = d.filtroMedalha; desenharJornal(); return; }
    if (d.resgatarTodasConquistas != null) {
      const prontas = R.CONQUISTAS.filter(c => !e.conquistas?.[c.id] && c.prog(e) >= c.meta);
      let totalCoins = 0, totalVales = 0, qtd = 0;
      for (const c of prontas) {
        const r = await acao('resgatarConquista', { id: c.id }, ev);
        if (r) { totalCoins += r.coins || 0; totalVales += r.vales || 0; qtd++; }
      }
      if (qtd) {
        tocarSomConquista({ raridade: 'rara' });
        showToast(`${qtd} conquistas resgatadas: +${fmt(totalCoins)} coins e +${totalVales} Vales!`, 'success', 3200);
        atualizarBadgeJornal();
        desenharJornal();
        if (cena === 'conquistas') { carregarConquistasServidor(true); desenharConquistas(); }
      }
      return;
    }
    if (d.resgatarConquista) {
      const r = await acao('resgatarConquista', { id: d.resgatarConquista }, ev, x => `+${fmt(x.coins)}`);
      if (r) {
        tocarSomConquista({ raridade: r.raridade || 'comum', pioneiroPos: r.pioneiroPos || null });
        const pioTxt = r.pioneiroPos ? ` · ${MEDALHA_PIO[r.pioneiroPos]}` : '';
        showToast(`Conquista "${r.nome}": +${fmt(r.coins)} coins${r.vales ? ` e +${r.vales} ${r.vales === 1 ? 'Vale' : 'Vales'}` : ''}${pioTxt}!`, 'success', 3600);
        atualizarBadgeJornal();
        desenharJornal();
        if (cena === 'conquistas') { carregarConquistasServidor(true); desenharConquistas(); }
      }
      return;
    }
    if (d.resgatarMutirao != null) {
      const r = await acao('resgatarMutirao', {}, ev, x => `+${fmt(x.valor)}`);
      if (r) { showToast(`Baú do Mutirão: +${fmt(r.valor)} coins e +3 Materiais!`, 'success', 3500); carregarJornal(true); }
      return;
    }
    if (d.destacarBarraca != null) {
      const r = await acao('destacarBarraca', { vaga: Number(d.destacarBarraca) });
      if (r) showToast('Anúncio destacado no Jornal da Colheita!', 'success', 2200);
      return;
    }
    if (d.encherCaixa != null) {
      const r = await acao('encherCaixa', { i: Number(d.encherCaixa) }, ev, x => `+${fmt(x.valor)}`);
      if (r) showToast(r.completa ? 'Todas as caixas cheias! Clique em Despachar Carga!' : `Caixa cheia: +${fmt(r.valor)} coins.`, 'success', 2000);
      return;
    }
    if (d.pedirAjudaCaixa != null) {
      const r = await acao('pedirAjudaCaixa', { i: Number(d.pedirAjudaCaixa) });
      if (r) showToast('Pedido de ajuda (!) publicado no Jornal!', 'success', 2200);
      return;
    }
    if (d.ajudarCaixa != null && visitando) {
      const chave = visitando.chave;
      const r = await acao('ajudarCaixa', { chave, i: Number(d.ajudarCaixa) }, ev, x => `+${fmt(x.valor)}`);
      if (r?.amigo) {
        showToast(`Você ajudou ${visitando.nome}: +${fmt(r.valor)} coins${r.vales ? ` e +${r.vales} Vales` : ''}!`, 'success', 2600);
        if (visitando?.chave === chave) { visitando.estado = r.amigo.estado; desenhar(); }
      }
      return;
    }
    if (d.despacharCarga != null) {
      const r = await acao('despacharCarga', {}, ev, x => `+${fmt(x.bonus)}`);
      if (r) {
        const cx = ev?.clientX || window.innerWidth / 2, cy = ev?.clientY || window.innerHeight / 2;
        estourarTela(cx, cy, 'confete', 18);
        voarCoinsHud(cx, cy, 6);
        pulsarConstrucao('barraquinha');
        const extras = [];
        if (r.expresso) extras.push('⚡ Expresso');
        if (r.seq > 1) extras.push(`🔥 Viagem #${r.seq}`);
        if (r.valesExtra) extras.push(`+${r.valesExtra} Vales`);
        if (r.turboMin) extras.push(`+${r.turboMin}m Turbo 2×`);
        const tag = extras.length ? ` (${extras.join(' · ')})` : '';
        showToast(`🚛 Comboio enviado pra ${r.destino || 'Vila'}! +${fmt(r.bonus)} coins e +${r.materiais.map(m => R.MATERIAIS[m].nome).join(', ')}${tag}`, 'success', 4000);
      }
      return;
    }
    if (d.trocarCarga != null) return acao('trocarCarga');
    if (d.entregarBanquete != null) {
      const ctr = centroPeca(e, 'barraquinha');
      const r = await acao('entregarPratoBanquete', { i: Number(d.entregarBanquete) }, ev, x => x.completo ? `+${fmt(x.valor)}` : 'Servido!');
      if (r?.completo) {
        tocarFaz('marco_subiu', 0.65);
        const cx = ev?.clientX || window.innerWidth / 2, cy = ev?.clientY || window.innerHeight / 2;
        estourarTela(cx, cy, 'confete', 20);
        voarCoinsHud(cx, cy, 6);
        if (ctr) {
          particulasFazenda(ctr[0], ctr[1] - 6, 'brilho', 10);
          if (r.material) voarItemFazenda(r.material, ctr[0], ctr[1] - 8, 'material', 1);
        }
        const matsTxt = (r.materiais || (r.material ? [r.material] : [])).map(m => R.MATERIAIS[m].nome).join(', ');
        showToast(`${r.nome} completo! +${fmt(r.valor)} coins, +${r.vales} Vales, +${matsTxt} e +${r.turboMin}m Turbo 2×!`, 'success', 4800);
        atualizarBadgeJornal();
      } else if (r) {
        showToast('Prato servido no Banquete Gourmet!', 'success', 1800);
      }
      return;
    }
    if (d.trocarBanquete != null) {
      const r = await acao('trocarBanquete');
      if (r) showToast('Tema do Banquete dispensado. Outro chega em 2h.');
      return;
    }
    if (d.abrirPacote) {
      const r = await acao('abrirPacote', { tipo: d.abrirPacote }, ev, x => `+${fmt(x.valor)}`);
      if (r) showToast(`Pacote aberto! +${fmt(r.valor)} coins, ${r.materiais.map(m => R.MATERIAIS[m].nome).join(', ')}${r.turboMin ? ` e Turbo 2× (${r.turboMin}m)` : ''}!`, 'success', 3600);
      return;
    }
    if (d.resgatarCheckinModal != null || d.resgatarCheckin != null) {
      const r = await acao('resgatarCheckin', {}, ev, x => x.coins ? `+${fmt(x.coins)}` : '🎁');
      if (r) {
        const partes = [];
        if (r.coins) partes.push(`+${fmt(r.coins)} coins`);
        if (r.item && r.itemQtd) partes.push(`+${r.itemQtd} ${(R.CULTURAS[r.item] || R.ITENS[r.item])?.nome || r.item}`);
        if (r.vales) partes.push(`+${r.vales} Vales`);
        if (r.materiais?.length) partes.push(`+${r.materiais.map(m => R.MATERIAIS[m].nome).join(', ')}`);
        if (r.turboMin) partes.push(`+${r.turboMin}m Turbo 2×`);
        showToast(`${r.titulo || r.nome}: ${partes.join(' · ')}!`, 'success', 3800);
        if (checkinModalAberto) {
          renderModalCheckin(r.dia);
          dispararConfeteCheckin();
          tocarFaz('marco_prog', 0.55);
        }
      }
      return;
    }
    if (d.expandirFila) {
      if (b.getAttribute('aria-disabled') === 'true') return showToast('Faltam coins ou materiais.', 'error');
      const r = await acao('expandirFila', { id: d.expandirFila });
      if (r) showToast(`Fila expandida pra ${r.fila} vagas!`, 'success', 2000);
      return;
    }
    if (d.contratarEsp) {
      if (b.getAttribute('aria-disabled') === 'true') {
        const esp = R.ESPECIALISTAS[d.contratarEsp];
        if (R.nivelMaestria(e, d.contratarEsp) < 1) return showToast('Alcance Maestria ★ (4h) nessa fábrica primeiro.', 'error');
        if ((e.vales || 0) < esp.vales) return showToast(`Faltam Vales-Agradecimento (precisa de ${esp.vales} — ajude amigos no Jornal!).`, 'error');
        return showToast('Coins insuficientes.', 'error');
      }
      const r = await acao('contratarEspecialista', { fabrica: d.contratarEsp });
      if (r) showToast(`${r.nome} começou a trabalhar em ${R.FABRICAS[d.contratarEsp].nome}!`, 'success', 2600);
      return;
    }
    if (d.espPausar) {
      const atual = e.especialistas?.[d.espPausar];
      if (!atual) return;
      await acao('configurarEspecialista', { fabrica: d.espPausar, pausado: !atual.pausado });
      return;
    }
    if (d.espRec && d.espFab) {
      const atual = e.especialistas?.[d.espFab];
      if (!atual) return;
      const lista = new Set(atual.dono || atual.receitas || []);
      if (lista.has(d.espRec)) lista.delete(d.espRec); else lista.add(d.espRec);
      await acao('configurarEspecialista', { fabrica: d.espFab, receitas: [...lista] });
      return;
    }
    if (d.espMeta != null && d.espFab) {
      await acao('configurarEspecialista', { fabrica: d.espFab, meta: Number(d.espMeta) });
      return;
    }
    if (d.ministroDetalhes != null) {
      ministroAberto = !ministroAberto;
      desenharLoja();
      $('.loja-cartao [data-ministro-detalhes]')?.focus({ preventScroll: true });
      (ministroAberto ? $('.ministro-detalhes') : $('.loja-cartao [data-ministro-detalhes]')?.closest('.loja-cartao'))?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (d.contratarMinistro) {
      if (b.getAttribute('aria-disabled') === 'true') {
        const nvM = R.nivelMinistro(e);
        const custoV = e.ministro?.contratado ? R.MINISTRO.renovarVales : R.MINISTRO.custoVales;
        if (R.marcoFazenda(e) < R.MINISTRO.marco) return showToast(`O Ministro da Colheita libera no Marco ${R.MINISTRO.marco}!`, 'error');
        if (R.ministroAtivo(e, agora()) && e.ministro.ate - agora() > R.MINISTRO.renovarAntes) return showToast('O Ministro já está trabalhando! Renove quando faltarem menos de 4h.', 'info');
        if ((e.vales || 0) < custoV) return showToast(`Faltam Vales-Agradecimento (precisa de ${custoV} — ajude amigos e a Vila!).`, 'error');
        return showToast(`Precisa de ${fmt(nvM.custoCoins)} coins pra contratar o Ministro.`, 'error');
      }
      const dirAtual = e.ministro?.diretriz || 'lucro';
      const r = await acao('contratarMinistro', { diretriz: dirAtual });
      if (r) showToast('Ministro da Colheita em expediente pelas próximas 24h!', 'success', 2800);
      return;
    }
    if (d.diretrizMinistro) {
      const r = await acao('diretrizMinistro', { diretriz: d.diretrizMinistro });
      if (r) showToast(`Diretriz do Ministro: ${R.MINISTRO_DIRETRIZES[d.diretrizMinistro]?.nome}`, 'info', 2000);
      return;
    }
    if (d.melhorarCercado) {
      if (b.getAttribute('aria-disabled') === 'true') {
        const mReq = R.marcoCercado(e, d.melhorarCercado);
        if (mReq && R.marcoFazenda(e) < mReq) return showToast(`Esse nível do cercado libera no Marco ${mReq} (${R.MARCOS_FAZENDA[mReq - 1].nome})!`, 'error');
        const mat = R.matCercado(e, d.melhorarCercado);
        if (!R.temMateriais(e, mat)) return showToast('Faltam materiais (tábua/prego/corda) pra melhorar o cercado.', 'error');
        return showToast('Coins insuficientes pra melhorar o cercado.', 'error');
      }
      const r = await acao('melhorarCercado', { tipo: d.melhorarCercado });
      if (r) showToast(`Cercado melhorado pro Nv. ${r.nivel + 1}/5 (${R.CERCADO_EFEITOS[r.nivel].desc})!`, 'success', 2600);
      return;
    }
    if (d.limiteDespensa) {
      const item = d.limiteDespensa, limite = Number(d.limite);
      const r = await acao('limiteDespensa', { item, limite });
      if (r?.vendidos) showToast(`Despenseiro vendeu ${fmt(r.vendidos)}× ${R.ITENS[item].nome}.`, 'success', 2000);
      return;
    }
    if (d.travarBar) {
      const r = await acao('travarBar', { item: d.travarBar });
      if (r) showToast(r.travado ? `${R.ITENS[d.travarBar].nome} guardado do Bar (salvo pra Cargas/Balcão).` : `${R.ITENS[d.travarBar].nome} liberado pro Bar novamente.`, 'info', 2200);
      return;
    }
    if (d.plantarArvore) {
      if (b.getAttribute('aria-disabled') === 'true') return showToast('Libere a semente ou junte coins primeiro.', 'error');
      const r = await acao('plantarArvore', { tipo: d.plantarArvore });
      if (r) showToast(`${R.ARVORES[d.plantarArvore].nome} plantada no Pomar!`, 'success', 2000);
      return;
    }
    if (d.colherArvore != null) {
      const idx = Number(d.colherArvore);
      const arv = e.arvores?.[idx], ctr = centroPeca(e, 'pomar');
      const r = await acao('colherArvore', { i: idx }, ev, rotuloColheita('frutas'));
      if (r) {
        const elArv = raiz.querySelector(`.obj-pomar .pomar-arv[data-arv-i="${idx}"]`);
        if (elArv) { elArv.classList.remove('pomar-shake'); void elArv.offsetWidth; elArv.classList.add('pomar-shake'); }
        if (ctr) {
          particulasFazenda(ctr[0], ctr[1] - 4, 'colheita', 7);
          if (arv) voarItemFazenda(R.ARVORES[arv.tipo].cultura, ctr[0], ctr[1] - 6, 'celeiro', 3);
        }
        if (r.bonusRevivida) showToast('Colheita Bônus (+30% frutos) da árvore revivida!', 'success', 2600);
      }
      if (r?.drop) {
        if (ctr) voarItemFazenda(r.drop, ctr[0], ctr[1] - 8, 'material', 1);
        showToast(`Achou +1 ${R.MATERIAIS[r.drop].nome}!`, 'success', 2200);
      }
      if (r?.murcha) showToast('A árvore murchou! Marque ! pra um amigo reviver (ou corte pra tentar ganhar Tábua).');
      return;
    }
    if (d.colherTodasArvores != null) {
      const tAgora = agora(), ctr = centroPeca(e, 'pomar');
      const prontasAntes = (e.arvores || []).filter(a => R.arvorePronta(a, tAgora));
      const r = await acao('colherTodasArvores', {}, ev, rotuloColheita('frutas'));
      if (r) {
        raiz.querySelectorAll('.obj-pomar .pomar-arv').forEach(el => { el.classList.remove('pomar-shake'); void el.offsetWidth; el.classList.add('pomar-shake'); });
        if (ctr) {
          particulasFazenda(ctr[0], ctr[1] - 4, 'colheita', 10);
          prontasAntes.slice(0, 4).forEach((a, k) => setTimeout(() => voarItemFazenda(R.ARVORES[a.tipo].cultura, ctr[0], ctr[1] - 6, 'celeiro', 2), k * 70));
        }
        if (r.drop) { if (ctr) voarItemFazenda(r.drop, ctr[0], ctr[1] - 8, 'material', 1); showToast(`Achou +1 ${R.MATERIAIS[r.drop].nome}!`, 'success', 2200); }
        else showToast(`Colheu ${r.colhidas} árvore(s)${r.bonus ? ' (com bônus +30%!)' : ''}!`, 'success', 2200);
      }
      return;
    }
    if (d.pedirAjudaArvore != null) {
      const r = await acao('pedirAjudaArvore', { i: Number(d.pedirAjudaArvore) });
      if (r) showToast('Pedido de ajuda (!) publicado no Jornal!', 'success', 2200);
      return;
    }
    if (d.reviverArvore != null && visitando) {
      const chave = visitando.chave;
      const r = await acao('reviverArvore', { chave, i: Number(d.reviverArvore) }, ev, x => `+${fmt(x.valor)}`);
      if (r?.amigo) {
        const cx = ev?.clientX || window.innerWidth / 2, cy = ev?.clientY || window.innerHeight / 2;
        estourarTela(cx, cy, 'folha', 12);
        pulsarConstrucao('pomar');
        voarCoinsHud(cx, cy, 4);
        showToast(`Árvore revivida! +${fmt(r.valor)} coins${r.vales ? ` e +${r.vales} Vale` : ''}!`, 'success', 2400);
        if (visitando?.chave === chave) { visitando.estado = r.amigo.estado; desenhar(); }
      }
      return;
    }
    if (d.cortarArvore != null) {
      const ctr = centroPeca(e, 'pomar');
      const r = await acao('cortarArvore', { i: Number(d.cortarArvore) });
      if (r?.tabua) {
        if (ctr) voarItemFazenda('tabua', ctr[0], ctr[1] - 8, 'material', 1);
        showToast('Reaproveitou +1 Tábua da árvore murcha!', 'success', 2400);
      }
      return;
    }
    if (d.cortarViva != null) {
      if (!b.classList.contains('confirmando')) {
        b.classList.add('confirmando'); b.textContent = 'Cortar?';
        setTimeout(() => { if (b.isConnected) { b.classList.remove('confirmando'); b.textContent = '×'; } }, 3000);
        return;
      }
      const r = await acao('cortarArvore', { i: Number(d.cortarViva) });
      if (r) showToast('Árvore cortada! Espaço liberado no Pomar.');
      return;
    }
    if (d.decorFaz) {
      if (b.getAttribute('aria-disabled') === 'true') return showToast('Coins insuficientes.', 'error');
      const r = await acao('decoracaoFazenda', { id: d.decorFaz });
      if (r) showToast(`${R.DECOR_FAZENDA[d.decorFaz].nome} colocada na fazenda!`, 'success', 2000);
      return;
    }
    if (d.temaFaz) {
      if (b.getAttribute('aria-disabled') === 'true') return showToast('Coins insuficientes.', 'error');
      const r = await acao('temaFazenda', { id: d.temaFaz });
      if (r) showToast(`Estação alterada pra ${R.TEMAS_FAZENDA[d.temaFaz].nome}!`, 'success', 2000);
      return;
    }
    if (d.pedirMaterial) {
      abrirJornal('ajudas', { item: d.pedirMaterial, qtd: Number(d.qtd) || 1 });
      return;
    }
    if (d.lojaJornal) {
      fecharLoja(false);
      abrirJornal(d.lojaJornal);
      return;
    }
    if (d.lojaAba) {
      const modo = modoLoja();
      if (abasLoja(modo).some(a => a.id === d.lojaAba)) {
        abaLoja[modo] = d.lojaAba;
        desenharLoja();
        $('.cassino-loja-corpo')?.scrollTo({ top: 0 });
      }
      return;
    }
    if (d.acaoRapida && !visitando) {
      const [op, alvo] = d.acaoRapida.split(':');
      if (op === 'recolher-bicho') {
        const b2 = R.BICHOS[alvo], ctr = centroPeca(e, d.abrirConstrucao);
        const r = await acao('recolher', { tipo: alvo }, ev, x => `+${x.recolhidos} ${R.ITENS[b2.da].nome.toLowerCase()}`);
        if (r && ctr) {
          pulsarConstrucao(d.abrirConstrucao);
          particulasFazenda(ctr[0], ctr[1] - 4, 'brilho', 6);
          voarItemFazenda(b2.da, ctr[0], ctr[1] - 4, 'despensa', Math.min(3, r.recolhidos || 1));
          if (r.drop) { voarItemFazenda(r.drop, ctr[0], ctr[1] - 8, 'material', 1); showToast(`Achou +1 ${R.MATERIAIS[r.drop].nome}!`, 'success', 2200); }
        }
        if (r?.cheia) showToast('Despensa cheia: amplie na loja ou venda alguma coisa.');
        return;
      }
      if (op === 'alimentar-bicho') {
        const ctr = centroPeca(e, d.abrirConstrucao);
        const r = await acao('alimentar', { tipo: alvo }, ev, x => `${x.alimentados} comeram`);
        if (r && ctr) {
          pulsarConstrucao(d.abrirConstrucao);
          particulasFazenda(ctr[0], ctr[1] - 4, 'coracao', 5);
          if (ev) estourarTela(ev.clientX, ev.clientY, 'coracao', 5);
        }
        if (r?.faltou) showToast('A ração acabou antes de todo mundo comer.');
        return;
      }
      if (op === 'recolher-fabrica') {
        const fab = e.fabricas?.[alvo], prontos = R.prontosFabrica(fab, agora()), item0 = prontos[0]?.receita;
        const ctr = centroPeca(e, alvo);
        const r = await acao('recolherFabrica', { id: alvo }, ev, x => `+${x.recolhidos}`);
        if (r && ctr) {
          pulsarConstrucao(alvo);
          particulasFazenda(ctr[0], ctr[1] - 4, 'brilho', 6);
          if (item0) voarItemFazenda(item0, ctr[0], ctr[1] - 4, 'despensa', Math.min(3, r.recolhidos || 1));
          if (r.extras) showToast(`Maestria ★★★: saiu +${r.extras} item(ns) extra!`, 'success', 2400);
          if (r.drop) { voarItemFazenda(r.drop, ctr[0], ctr[1] - 8, 'material', 1); showToast(`Achou +1 ${R.MATERIAIS[r.drop].nome}!`, 'success', 2200); }
        }
        if (r?.cheia) showToast('Despensa cheia: o resto espera na fábrica.');
        return;
      }
      if (op === 'colher-pomar') {
        const tAgora = agora(), ctr = centroPeca(e, 'pomar');
        const prontasAntes = (e.arvores || []).filter(a => R.arvorePronta(a, tAgora));
        if (!prontasAntes.length) return abrirPainelFaz('pomar', raiz.querySelector('.faz-obj[data-faz-tipo="pomar"]') || b);
        const r = await acao('colherTodasArvores', {}, ev, rotuloColheita('frutas'));
        if (r) {
          pulsarConstrucao('pomar');
          raiz.querySelectorAll('.obj-pomar .pomar-arv').forEach(el => { el.classList.remove('pomar-shake'); void el.offsetWidth; el.classList.add('pomar-shake'); });
          if (ctr) {
            particulasFazenda(ctr[0], ctr[1] - 4, 'colheita', 10);
            prontasAntes.slice(0, 4).forEach((a, k) => setTimeout(() => voarItemFazenda(R.ARVORES[a.tipo].cultura, ctr[0], ctr[1] - 6, 'celeiro', 2), k * 70));
          }
          if (r.drop) { if (ctr) voarItemFazenda(r.drop, ctr[0], ctr[1] - 8, 'material', 1); showToast(`Achou +1 ${R.MATERIAIS[r.drop].nome}!`, 'success', 2200); }
        }
        return;
      }
    }
    if (d.abrirConstrucao) return abrirPainelFaz(d.abrirConstrucao, raiz.querySelector(`.faz-obj[data-faz-tipo="${d.abrirConstrucao}"]`) || b, d.abrirAba);
    if (d.fazEstoque != null) return abrirPainelFaz('celeiro', b, d.fazEstoque || 'colheita');
    if (d.fazLado != null) {
      ladoFaz = !ladoFaz;
      try { localStorage.setItem(LS_LADO_FAZ, ladoFaz ? '1' : '0'); } catch {}
      fecharPainelFaz();
      desenhar();
      medirFazenda();
      return;
    }
    if (d.fazMarco != null) return abrirLoja('construcoes');
    if (d.marcoWidgetToggle != null) {
      marcoWidgetAberto = !marcoWidgetAberto;
      localStorage.setItem(LS_MARCO_WIDGET, marcoWidgetAberto ? '1' : '0');
      desenharHudFazenda(e, agora());
      return;
    }
    if (d.marcoAtalho) {
      if (d.marcoAtalho.startsWith('loja:')) return abrirLoja(d.marcoAtalho.slice(5));
      if (d.marcoAtalho === 'carga') return abrirPainelFaz('carga');
      if (d.marcoAtalho === 'vila') return abrirJornal('vila');
      return abrirLoja('construcoes');
    }
    if (d.friendDockToggle != null) {
      friendDockAberto = d.friendDockToggle === 'abrir' ? true : !friendDockAberto;
      if (friendDockAberto) {
        fecharPainelFaz();
        carregarAmigos(!listaAmigos ? false : true);
      }
      desenharFriendDock();
      return;
    }
    if (d.friendDockFechar != null) { friendDockAberto = false; desenharFriendDock(); return; }
    if (d.friendDockAtualizar != null) { carregarAmigos(false); return; }
    if (d.visitaNav != null && visitando) {
      const lista = amigosOrdenados();
      if (!lista.length) return;
      const idx = lista.findIndex(a => a.chave === visitando.chave);
      const prox = lista[(idx + Number(d.visitaNav) + lista.length) % lista.length];
      if (prox && prox.chave !== visitando.chave) visitar(prox.chave, cena === 'roca' ? 'roca' : 'cassino');
      return;
    }
    if (d.visitaTrocar != null && visitando) {
      const alvo = cena === 'roca' ? 'cassino' : 'roca';
      const tit = $('.cassino-visitando .visita-titulo') || $('.cassino-visitando span');
      if (tit) tit.textContent = `${alvo === 'roca' ? 'Fazenda' : 'Cassino'} de ${visitando.nome}`;
      b.textContent = alvo === 'roca' ? 'Ver Cassino' : 'Ver Fazenda';
      trocarCena(alvo);
      return;
    }
    if (d.barracaAba && ABAS_BARRACA.some(a => a.id === d.barracaAba)) {
      abaBarraca = d.barracaAba;
      $('.cassino-sementes').hidden = true;
      desenharPainelFaz(vendo(), agora());
      return;
    }
    if (d.celeiroAba && ABAS_CELEIRO.some(a => a.id === d.celeiroAba)) {
      abaCeleiro = d.celeiroAba;
      $('.cassino-sementes').hidden = true;
      desenharPainelFaz(vendo(), agora());
      return;
    }
    if (d.zoomFaz != null) {
      if (d.zoomFaz === 'reset') { resetarCameraFaz(); if (editandoFaz) zoomFaz = 1; }
      else zoomFaz += (Number(d.zoomFaz) || 0) * ZOOM_FAZ_MIN;
      aplicarCameraFaz();
      return guardarCameraFaz();
    }
    if (d.escolherSementeMao) {
      setSementeNaMao(d.escolherSementeMao);
      SOM.proxima?.();
      return;
    }
    if (d.soltarSemente != null) return setSementeNaMao(null);
    if (d.plantarMaoVazios != null && sementeNaMao) {
      const cult = sementeNaMao;
      setSementeNaMao(null);
      return acao('plantarVazios', { cultura: cult });
    }
    if (d.fecharPainelFaz != null) return fecharPainelFaz();
    if (d.salaoSalvar != null) return salvarLayoutSalaoUI();
    if (d.salaoCancelar != null) return alternarEdicao(false);
    if (d.salaoResetar != null && editando) {
      rascunhoSalao = clonarLayoutSalao(salaVista().layout);
      assinaturaSala = '';
      desenharCassino();
      return;
    }
    if (d.salaoAutoOrg != null && editando) {
      rascunhoSalao = R.autoOrganizarSalao(e, andarParam());
      assinaturaSala = '';
      desenharCassino();
      showToast('Salão organizado no rascunho! Salve se curtiu.', 'info', 2600);
      return;
    }
    if (d.fazSalvar != null) return salvarLayoutFazendaUI();
    if (d.fazCancelar != null) return alternarEdicaoFaz(false);
    if (d.fazResetar != null && editandoFaz) {
      rascunhoFaz = clonarLayoutFaz(e.fazendaLayout);
      assinaturaFaz = '';
      desenharRoca();
      return;
    }
    if (d.fazAutoOrg != null && editandoFaz) {
      rascunhoFaz = R.autoOrganizarFazenda(e);
      assinaturaFaz = '';
      desenharRoca();
      showToast('Tudo organizado no rascunho! Salve se curtiu.', 'info', 2600);
      return;
    }
    if (b.classList.contains('cassino-editar-faz')) return editandoFaz ? salvarLayoutFazendaUI() : alternarEdicaoFaz(true);
    if (d.cenaAba) return trocarCena(d.cenaAba);
    if (d.arvZoom != null) return zoomArvore(Number(d.arvZoom));
    if (d.noArvore) {
      noArvore = d.noArvore;
      desenharLoja();
      raiz.querySelector(`[data-no-arvore="${noArvore}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (d.legado) {
      if (b.getAttribute('aria-disabled') === 'true') return showToast(R.travaLegado(e, d.legado) || 'Estrelas insuficientes.', 'error');
      if (await acao('legado', { id: d.legado })) {
        const no = raiz.querySelector(`[data-no-arvore="${d.legado}"]`)?.getBoundingClientRect();
        if (no) estourarTela(no.left + no.width / 2, no.top + no.height / 2, 'ouro', 12);
        showToast(`${R.LEGADO[d.legado].nome}: fica pra sempre!`, 'success', 2200);
      }
      return;
    }
    if (d.replantar != null) return acao('replantar', { ligar: d.replantar === '1' });
    if (d.decorCat) {
      if (b.getAttribute('aria-disabled') === 'true') return showToast('Coins insuficientes.', 'error');
      const r = await acao('decoracao', { categoria: d.decorCat, id: d.decorId, andar: andarParam() });
      if (r) showToast(d.decorCat === 'peca' ? `${R.DECOR_PECAS[d.decorId].nome} colocado no salão!` : 'Visual do salão atualizado!', 'success', 1800);
      return;
    }
    if (d.removerDecor) {
      const r = await acao('removerDecoracao', { id: d.removerDecor, andar: andarParam() }, ev, x => `+${fmt(x.valor)}`);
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
      if (b.getAttribute('aria-disabled') === 'true') {
        const errMarco = R.erroMarco(e, d.tipo, d.id);
        if (errMarco) return showToast(errMarco, 'error');
        if (d.tipo === 'bicho' && d.id !== 'galinha' && !e.fabricas?.moinho) {
          return showToast('Construa o moinho primeiro.', 'error');
        }
        if (d.tipo === 'melhoria') {
          const mats = R.materiaisMelhoria(e, d.id);
          const custo = R.custoMelhoria(e, d.id);
          if (custo != null && saldo != null && saldo >= custo && !R.temMateriais(e, mats)) {
            return showToast('Faltam materiais (troque no Jornal!).', 'error');
          }
        }
        return showToast('Coins insuficientes.', 'error');
      }
      const nomes = { maquina: 'maquina', melhoria: 'melhorar', func: 'contratar', cultura: 'liberar', bicho: 'comprarBicho', fabrica: 'construir' };
      const extra = d.tipo === 'cultura' ? { cultura: d.id } : d.tipo === 'bicho' ? { tipo: d.id } : { id: d.id };
      const r = await acao(nomes[d.tipo], extra);
      if (r) {
        const msg = d.tipo === 'func' ? `${R.FUNCIONARIOS[d.id].cargo} começou a trabalhar!`
          : d.tipo === 'fabrica' ? `${R.FABRICAS[d.id].nome} construído!`
          : d.tipo === 'bicho' && r.construiu ? `${R.PECAS_FAZENDA[r.construiu].nome} construído! ${r.nome || R.BICHOS[d.id].nome} chegou!`
          : d.tipo === 'bicho' && r.nome ? `${r.nome} chegou na fazenda!`
          : 'Comprado!';
        showToast(msg, 'success', 1800);
      }
      return;
    }
    if (d.canteiro != null) {
      if (visitando) return showToast(`Essa fazenda é de ${visitando.nome}.`);
      if (selecionandoCanteiros || ignorarClickCant) return;
      const i = Number(d.canteiro), c = e.canteiros[i];
      if (!c) return abrirSementes('plantar', i, b);
      const falta = c.plantado + R.tempoCultura(e, c.cultura, agora()) - agora();
      if (falta > 0) return abrirSementes('proxima', i, b);
      const cultura = c.cultura, pt = CANT(i);
      colhidosManual.set(i, performance.now() + 1800);
      visualCanteiro.delete(i);
      const r = await acao('colher', { i }, ev, rotuloColheita(R.CULTURAS[cultura].nome));
      avisoFeira(r);
      if (r) {
        marcarPopCanteiro(i, 'pop-colher');
        particulasFazenda(pt.x + 11, pt.y + 10, 'colheita', 5);
        voarItemFazenda(cultura, pt.x + 11, pt.y + 10, 'celeiro', 2);
      }
      if (r?.drop) {
        voarItemFazenda(r.drop, pt.x + 11, pt.y + 8, 'material', 1);
        showToast(`Achou +1 ${R.MATERIAIS[r.drop].nome}!`, 'success', 2200);
      }
      return;
    }
    if (d.semente) {
      ultimaSemente = d.semente; pop.hidden = true;
      if (d.modo === 'lote') {
        const indices = [...canteirosSel];
        if (!indices.length) return;
        const r = await acao('loteCanteiros', { indices, modo: 'semente', cultura: d.semente });
        if (r) {
          const partes = [];
          if (r.plantados) partes.push(`${r.plantados} plantado(s)`);
          if (r.trocados) partes.push(`${r.trocados} marcado(s) pra virar ${R.CULTURAS[d.semente].nome}`);
          if (partes.length) showToast(partes.join(' · ') + '.', 'success', 2600);
        }
        return;
      }
      if (d.modo === 'plantar') {
        const idxP = Number(d.i);
        const r = await acao('plantar', { i: idxP, cultura: d.semente });
        if (r && e.canteiros.some(c => !c)) setSementeNaMao(d.semente);
        return;
      }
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
      const tAgora = agora();
      const prontos = e.canteiros.map((c, idx) => c && c.plantado + R.tempoCultura(e, c.cultura, tAgora) <= tAgora ? { idx, cultura: c.cultura } : null).filter(Boolean);
      for (const it of prontos) { colhidosManual.set(it.idx, performance.now() + 1800); visualCanteiro.delete(it.idx); }
      const r = await acao('colherTudo', {}, ev, rotuloColheita('porções'));
      avisoFeira(r);
      if (r) {
        prontos.forEach((it, ord) => {
          setTimeout(() => {
            const pt = CANT(it.idx);
            marcarPopCanteiro(it.idx, 'pop-colher');
            particulasFazenda(pt.x + 11, pt.y + 10, 'colheita', 4);
            voarItemFazenda(it.cultura, pt.x + 11, pt.y + 10, 'celeiro', 1);
          }, ord * 40);
        });
        if (r.drop) {
          const pt0 = prontos[0] ? CANT(prontos[0].idx) : { x: 120, y: 60 };
          voarItemFazenda(r.drop, pt0.x + 11, pt0.y + 8, 'material', 1);
          showToast(`Achou +1 ${R.MATERIAIS[r.drop].nome}!`, 'success', 2200);
        }
      }
      return;
    }
    if (d.roca === 'plantar') return abrirSementes(e.canteiros.some(c => !c) ? 'vazios' : 'todos', null, b);
    if (d.roca === 'selecionar') return alternarSelecaoCanteiros();
    if (d.selGrupo) {
      const conj = R.conjuntosCanteiros(e);
      if (d.selGrupo === 'limpar') { canteirosSel.clear(); return desenharRoca(); }
      const alvo = d.selGrupo === 'vazios' ? e.canteiros.map((c, i) => !c ? i : -1).filter(i => i >= 0)
        : d.selGrupo === 'todos' ? e.canteiros.map((_, i) => i)
        : d.selGrupo.startsWith('b') ? (conj.blocos[Number(d.selGrupo.slice(1))] || [])
        : [];
      const todosJa = alvo.length > 0 && alvo.every(i => canteirosSel.has(i));
      if (todosJa) { for (const i of alvo) canteirosSel.delete(i); }
      else { for (const i of alvo) canteirosSel.add(i); }
      return desenharRoca();
    }
    if (d.selAcao) {
      if (d.selAcao === 'fechar') return alternarSelecaoCanteiros(false);
      if (d.selAcao === 'plantar') return canteirosSel.size ? abrirSementes('lote', null, b) : null;
      if (d.selAcao === 'arrancar') {
        const ocupados = [...canteirosSel].filter(i => e.canteiros[i]);
        if (!ocupados.length) return;
        if (!b.classList.contains('confirmando')) {
          b.classList.add('confirmando'); b.textContent = `Confirmar (${ocupados.length})?`;
          setTimeout(() => { if (b.isConnected) { b.classList.remove('confirmando'); b.textContent = 'Arrancar'; } }, 3000);
          return;
        }
        const r = await acao('loteCanteiros', { indices: ocupados, modo: 'arrancar' });
        if (r) showToast(`${r.arrancados} canteiro(s) arrancado(s).`, 'success', 2000);
        return;
      }
    }
    // ---- Fazenda 5.2 ----
    if (d.bicho) {
      const b2 = R.BICHOS[d.bicho];
      const cercTipo = { galinha: 'galinheiro', vaca: 'curral', abelha: 'apiario', porco: 'chiqueiro' }[d.bicho];
      const ctr = centroPeca(e, cercTipo);
      const r = await acao(d.bichoAcao, { tipo: d.bicho }, ev, x => x.recolhidos ? `+${x.recolhidos} ${R.ITENS[b2.da].nome.toLowerCase()}` : `${x.alimentados} comeram`);
      if (r && ctr) {
        if (d.bichoAcao === 'alimentar') particulasFazenda(ctr[0], ctr[1] - 4, 'coracao', 5);
        else {
          particulasFazenda(ctr[0], ctr[1] - 4, 'brilho', 5);
          voarItemFazenda(b2.da, ctr[0], ctr[1] - 4, 'despensa', Math.min(3, r.recolhidos || 1));
        }
        if (r.drop) voarItemFazenda(r.drop, ctr[0], ctr[1] - 8, 'material', 1);
      }
      if (r?.faltou) showToast('A ração acabou antes de todo mundo comer.');
      if (r?.cheia) showToast('Despensa cheia: amplie na loja ou venda alguma coisa.');
      if (r?.drop) showToast(`Achou +1 ${R.MATERIAIS[r.drop].nome}!`, 'success', 2200);
      return;
    }
    if (d.produzir) {
      if (b.getAttribute('aria-disabled') === 'true') {
        const rec = R.RECEITAS[d.produzir];
        const falt = rec && Object.entries(rec.pede).find(([c, q]) => R.quanto(e, c) < q - 1e-9);
        if (falt) return irParaOrigemItem(falt[0]);
        return showToast('Todos os espaços dessa fábrica estão ocupados.', 'info', 2000);
      }
      return acao('produzir', { receita: d.produzir });
    }
    if (d.recolherFabrica) {
      const fab = e.fabricas?.[d.recolherFabrica], item0 = R.prontosFabrica(fab, agora())[0]?.receita;
      const ctr = centroPeca(e, d.recolherFabrica);
      const r = await acao('recolherFabrica', { id: d.recolherFabrica }, ev, x => `+${x.recolhidos}`);
      if (r && ctr) {
        particulasFazenda(ctr[0], ctr[1] - 4, 'brilho', 6);
        if (item0) voarItemFazenda(item0, ctr[0], ctr[1] - 4, 'despensa', Math.min(3, r.recolhidos || 1));
        if (r.drop) voarItemFazenda(r.drop, ctr[0], ctr[1] - 8, 'material', 1);
      }
      if (r?.cheia) showToast('Despensa cheia: o resto espera na fábrica.');
      if (r?.extras) showToast(`Maestria ★★★: saiu +${r.extras} item(ns) extra!`, 'success', 2400);
      if (r?.drop) showToast(`Achou +1 ${R.MATERIAIS[r.drop].nome}!`, 'success', 2200);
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
      const r = await acao('atender', { i, n: e.balcao[i]?.n }, ev);
      if (r) {
        const cx = ev?.clientX || window.innerWidth / 2, cy = ev?.clientY || window.innerHeight / 2;
        estourarTela(cx, cy, 'coin', 8);
        voarCoinsHud(cx, cy, 4);
        voar(`+${fmt(r.valor)} coins`, cx, cy - 10, 'coin');
        if (r.drop) anunciarMaterialRaro(r.drop, cx + 24, cy - 20);
        showToast(`Vizinho atendido: +${fmt(r.valor)} coins${r.drop ? ` e +1 ${R.MATERIAIS[r.drop].nome}!` : '.'}`, 'success', 2200);
      }
      return;
    }
    if (d.dispensar != null) { const i = Number(d.dispensar); return acao('dispensar', { i, n: e.balcao[i]?.n }); }
    if (d.barracaVaga != null) return abrirBarraca(Number(d.barracaVaga), b);
    if (d.radarToggle != null) {
      radarAberto = !radarAberto;
      desenharPainelFaz(vendo(), agora());
      return;
    }
    if (d.anunciarDemanda) {
      const vagaLivre = (e.barraca || []).findIndex(o => !o);
      if (vagaLivre < 0) return showToast('Sua barraquinha está cheia.');
      return abrirBarraca(vagaLivre, b, d.anunciarDemanda);
    }
    if (d.comprarRapido) {
      let o;
      try { o = JSON.parse(d.comprarRapido); } catch { return; }
      const r = await acao('comprarBarraca', { chave: o.chave, vaga: Number(o.vaga), item: o.item, qtd: Number(o.qtd), preco: Number(o.preco) }, ev, x => `-${fmt(x.valor)}`);
      if (r) {
        tocar('fichas', 0, .45);
        carregarJornal(true);
        const art = r.artesanal ? ` (${'★'.repeat(r.artesanal)} Artesanal +${Math.round(R.ARTESANAL_BONUS[r.artesanal] * 100)}%!)` : '';
        const vilaTxt = r.vila ? ` · +${r.vila} Vila` : '';
        showToast(`🛒 Comprou ${o.qtd}× ${R.nomeDe(o.item)} de ${o.nome}${art}${vilaTxt}!`, 'success', 3200);
        if (ajudaAberta) por($('.cassino-ajuda-corpo'), htmlCardapio(vendo()));
      }
      return;
    }
    if (d.porBarraca != null) {
      const campo = n => Number(pop.querySelector(`[data-campo="${n}"]`)?.value);
      const r = await acao('porNaBarraca', { vaga: Number(d.porBarraca), item: pop.querySelector('[data-campo="item"]').value, qtd: campo('qtd'), preco: campo('preco') });
      if (r) {
        pop.hidden = true;
        const msg = r.notificados > 0
          ? `Na barraquinha! Avisamos ${r.notificados} amigo${r.notificados > 1 ? 's' : ''} que procura${r.notificados > 1 ? 'm' : ''} esse item!`
          : 'Na barraquinha! Quando um amigo comprar, o dinheiro cai na hora.';
        showToast(msg, 'success', 3200);
      }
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
      const r = await acao('gorjeta', { id: Number(d.gorjeta) }, ev);
      if (r) {
        const cx = ev?.clientX || window.innerWidth / 2, cy = ev?.clientY || window.innerHeight / 2;
        estourarTela(cx, cy, r.vip ? 'confete' : 'coin', r.vip ? 14 : 7);
        voarCoinsHud(cx, cy, r.vip ? 5 : 3);
        voar(`+${fmt(r.valor)} coins`, cx, cy - 10, 'coin');
        if (r.vip) showToast(`Cliente VIP: +${fmt(r.valor)} coins de gorjeta!`, 'success', 2600);
      }
      return;
    }
    if (d.vender) return abrirVenda('cultura', d.vender, b);
    if (d.visitar) return visitar(d.visitar);
    if (d.ajudar) return ajudar(d.ajudar, ev);
    if (b.classList.contains('cassino-editar')) return editando ? salvarLayoutSalaoUI() : alternarEdicao(true);
    if (b.classList.contains('cassino-ajudar')) return ajudar(visitando.chave, ev);
    if (b.classList.contains('cassino-regar') && visitando) {
      const r = await acao('regarAmigo', { chave: visitando.chave }, ev);
      if (r) {
        const cx = ev?.clientX || window.innerWidth / 2, cy = ev?.clientY || 140;
        estourarTela(cx, cy, 'agua', 12);
        voar(`💧 +${r.turboMin}m Turbo 2×`, cx, cy - 12, 'agua');
        if (r.vales) setTimeout(() => voar(`+${r.vales} Vale`, cx + 28, cy + 4, 'ouro'), 120);
        if (r.amigo) visitando = { ...visitando, ...r.amigo };
        showToast(`Você deu uma mão na fazenda de ${visitando.nome}! +${r.turboMin}m Turbo 2× pra ele${r.vales ? ` e +${r.vales} Vale pra você` : ''}.`, 'success', 3600);
        atualizarAjudar(); desenhar();
      }
      return;
    }
    if (d.doarVila) {
      const r = await acao('doarVila', { item: d.doarVila }, ev, x => `+${x.pts} pts`);
      if (r) {
        showToast(`Doou ${r.qtd}× ${R.nomeDe(r.item)} pra Cooperativa da Vila (+${r.pts} pts${r.vales ? `, +${r.vales} Vale` : ''})!`, 'success', 3200);
        carregarJornal();
      }
      return;
    }
    if (d.criarPedido != null) {
      const form = b.closest('[data-pedido-form]');
      if (!form) return;
      const item = form.querySelector('[name="item"]')?.value;
      const qtd = Number(form.querySelector('[name="qtd"]')?.value || 1);
      const r = await acao('criarPedido', { item, qtd }, ev, () => '🙋');
      if (r) { gavetaJornal = null; showToast(`Pedido publicado na Vila: ${qtd}× ${R.nomeDe(item)}!`, 'success', 3000); carregarJornal(); }
      return;
    }
    if (d.cancelarPedido != null) {
      const r = await acao('cancelarPedido', {}, ev);
      if (r) { showToast('Pedido cancelado.'); carregarJornal(); }
      return;
    }
    if (d.doarPedido) {
      const r = await acao('doarPedido', { id: Number(d.doarPedido), qtd: 1 }, ev, x => `+${fmt(x.valor)}`);
      if (r) {
        carimbarCardJornal(b, 'DOADO!', 'verde');
        showToast(`Doação enviada! +${fmt(r.valor)} coins${r.vales ? `, +${r.vales} Vale` : ''} e +${r.ptsVila} pts pra Vila!`, 'success', 3400);
        setTimeout(() => carregarJornal(), 850);
      }
      return;
    }
    if (d.aplaudirMural) {
      const r = await acao('aplaudirMural', { id: Number(d.aplaudirMural) }, ev, () => '🎉');
      if (r) carregarJornal();
      return;
    }
    if (b.classList.contains('cassino-voltar')) { sairDaVisita(); return trocarCena('cassino'); }
    if (b.classList.contains('cassino-coletar')) {
      const r = await acao('coletar', {}, ev);
      if (r) {
        const rb = b.getBoundingClientRect();
        const cx = ev?.clientX || (rb.left + rb.width / 2), cy = ev?.clientY || (rb.top + rb.height / 2);
        estourarTela(cx, cy, 'coin', 10);
        voarCoinsHud(cx, cy, Math.min(7, Math.max(3, Math.floor(Math.log10(Math.max(10, r.valor || 10))))));
        voar(`+${fmt(r.valor)} coins`, cx, cy + 16, 'coin');
        showToast(`Coletou ${fmt(r.valor)} coins.`, 'success', 1800);
      }
      return;
    }
    if (d.pular) { await acao('pular', { ms: Number(d.pular) }); return showToast(`O tempo andou ${fmtTempo(Number(d.pular))}.`); }
    if (d.injetarTeste) {
      const r = await acao('injetarTeste', { tipo: d.injetarTeste });
      if (r) showToast(d.injetarTeste === 'coins' ? '+50.000 coins injetados!' : d.injetarTeste === 'estrelas' ? '+10 ★ pra gastar na árvore!' : '+20 Tábuas, Pregos, Cordas e +30 Vales injetados!', 'success', 2000);
      return;
    }
    if (d.subirMarcoTeste) {
      const r = await acao('subirMarcoTeste');
      if (r?.marco) showToast(`Avançado para o Marco ${r.marco}/5 (${R.MARCOS_FAZENDA[r.marco - 1].nome})!`, 'success', 2400);
      return;
    }
    if (b.classList.contains('cassino-maximizar')) {
      const r = await acao('maximizarTeste');
      if (r) {
        assinatura = ''; assinaturaFaz = '';
        desenhar();
        showToast('Evolução completa ativada! Tudo no máximo (fazenda, fábricas, bichos, pomar, decorações e cassino).', 'success', 3500);
      }
      return;
    }
    if (b.classList.contains('cassino-encerrar')) {
      if (!(await confirmar('Encerrar a temporada agora? O cassino e a fazenda voltam do zero (fica só o que você aprendeu na árvore das estrelas), a carteira volta pra 5.000 e você ganha as estrelas.', { confirmar: 'Encerrar temporada', perigo: true }))) return;
      const r = await acao('encerrarTemporada');
      if (r) { sairDaVisita(); showToast(`Temporada encerrada: ${fmt(r.ganho)} coins ganhos, ${r.novas} estrela(s) nova(s).`, 'success', 6000); }
    }
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') {
      if (imperioModalAberto) return fecharModalImperio();
      if (checkinModalAberto) return fecharModalCheckin();
      if (marcoModalAberto) return fecharModalMarco();
      if (jornalAberto) return fecharJornal();
      if (ajudaAberta) return fecharAjudaBar();
      if (lojaAberta) return fecharLoja(true);
      const pop = $('.cassino-sementes');
      if (!pop.hidden) { pop.hidden = true; return; }
      if (selecionandoCanteiros) return alternarSelecaoCanteiros(false);
      fecharPainelFaz();
    }
    if (jornalAberto && (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft')) {
      const tag = document.activeElement?.tagName;
      if (tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') {
        ev.preventDefault();
        virarPaginaJornal(ev.key === 'ArrowRight' ? 1 : -1);
      }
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
    const modo = modoLoja(), lista = abasLoja(modo);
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
      fecharJornal();
      fecharPainelFaz();
      alternarSelecaoCanteiros(false);
      $('.cassino-sementes').hidden = true;
    }
    sincronizarMusicaFazenda();
  });
  $('.cassino-efeitos-vol')?.addEventListener('input', ev => {
    efeitosVol = Math.max(0, Math.min(100, Number(ev.target.value) || 0));
    localStorage.setItem(LS_EFEITOS_VOL, String(efeitosVol));
  });
  // soltou o controle: um som pra ouvir como ficou
  $('.cassino-efeitos-vol')?.addEventListener('change', () => tocar('fichas', 0, .25));
  $('.cassino-musica-vol')?.addEventListener('input', ev => {
    musicaVol = Math.max(0, Math.min(100, Number(ev.target.value) || 0));
    musicaOn = musicaVol > 0;
    localStorage.setItem(LS_MUS_VOL, String(musicaVol));
    localStorage.setItem(LS_MUS_ON, musicaOn ? '1' : '0');
    sincronizarMusicaFazenda();
  });
  raiz.addEventListener('input', ev => {
    const inp = ev.target.closest('[data-conq-comp-busca]');
    if (!inp) return;
    const pos = inp.selectionStart ?? inp.value.length;
    buscaComp = inp.value;
    desenharConquistas();
    const novo = raiz.querySelector('[data-conq-comp-busca]');
    if (novo) { novo.focus(); try { novo.setSelectionRange(pos, pos); } catch {} }
  });
  raiz.addEventListener('change', ev => {
    const ordSel = ev.target.closest('[data-conq-comp-ordem]');
    if (ordSel) { ordemComp = ordSel.value; desenharConquistas(); return; }
    const sel = ev.target.closest('[data-pedido-item-sel]');
    if (!sel) return;
    const inp = sel.closest('[data-pedido-form]')?.querySelector('[name="qtd"]');
    if (!inp) return;
    const lim = R.limitePedidoItem(sel.value) || 1;
    inp.max = String(lim);
    if (Number(inp.value) > lim) inp.value = String(lim);
  });
  document.addEventListener('visibilitychange', sincronizarMusicaFazenda);
  raiz.addEventListener('pointerdown', () => sincronizarMusicaFazenda(), { passive: true });
  atualizarUiMusica();

  // Minimizado não desenha nada; fora do cassino só atualiza o cartão se o salão estiver à vista.
  const salaoJogos = document.querySelector('#salao-jogos');
  setInterval(() => {
    if (document.hidden) return;
    if (ativo()) { desenhar(); sincronizarMusicaFazenda(); } // a música acompanha o ensurdecer
    else if (!palco.hidden && salaoJogos && !salaoJogos.hidden) desenharSalao();
  }, 1000);
  setInterval(() => { if (ativo()) ver(); }, 60e3);
  socket.on('connect', ver);
  socket.on('cassino-temporada', ver);
  if (socket.connected) ver();
}
