// Tela do cassino clicker (temporada 2). Regras em cassino-clicker.js; aqui só desenha e manda
// as ações. O salão é o de sempre (cassino.js desenha a sala do andar escolhido). Este módulo põe:
//  - no painel da direita: o placar de fichas do cassino (F$), multiplicador total, máquina da alavanca e compras;
//  - em cima do salão: o elevador, a placa do andar, os eventos (com rótulo/tempo) e o F$ saindo das máquinas;
//  - no editor do salão: quanto cada mesa rende a mais pelo lugar em que está, ao vivo;
//  - na Loja: as abas em F$ (máquinas, melhorias, prédio, conquistas) e o câmbio.
// O contador anda sozinho entre as respostas do servidor; os cliques vão juntos a cada segundo.
import * as K from './cassino-clicker.js';
import * as R from './cassino-regras.js';
import { sprite, simbolo } from './cassino-clicker-arte.js';

const GRANDES = ['', 'mil', 'mi', 'bi', 'tri', 'quatri', 'quinti', 'sexti', 'septi', 'octi', 'noni', 'deci'];
// 1,5 · 999 · 12.345 · 1,23 mi · 45,6 bi …
export function fmtF(v) {
  if (!Number.isFinite(v)) return '∞';
  if (v < 0) return '−' + fmtF(-v);
  if (v < 10) return (Math.floor(v * 10) / 10).toLocaleString('pt-BR');
  if (v < 1e6) return Math.floor(v).toLocaleString('pt-BR');
  const g = Math.floor(Math.log10(v) / 3);
  if (g >= GRANDES.length) return v.toExponential(2).replace('.', ',');
  const x = v / 10 ** (3 * g), casas = x < 10 ? 2 : x < 100 ? 1 : 0;
  return `${(Math.floor(x * 10 ** casas) / 10 ** casas).toLocaleString('pt-BR')} ${GRANDES[g]}`;
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const nomeAndar = id => K.ANDAR[id]?.nome || 'Térreo';
const FS = tam => sprite('fs', tam, 'ck-px ck-fs');
const ICONE_TROCA = '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h13l-4-4"/><path d="M17 17H4l4 4"/></svg>';
const ICONE_TROFEU = '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>';
const TIPO_EVENTO = Object.keys(K.EVENTOS);
const arteEvento = (tipo, tam = 38) => sprite(TIPO_EVENTO.includes(tipo) ? tipo : 'fs', tam);
const arteMelhoria = (m, tam) => m.tipo === 'maq' ? sprite(m.maq, tam)
  : m.tipo === 'sete' ? `<img class="ck-px" src="${simbolo('sete')}" width="${tam}" height="${tam}" alt="" draggable="false">`
  : sprite(m.tipo === 'clique' ? 'dedo' : 'trevo', tam);

// Abas da Loja em F$ (as em coins continuam no cassino.js). "moeda" pinta a aba.
export const ABAS_F = [
  { id: 'maquinas', nome: 'Jogos', moeda: 'f' },
  { id: 'melhoriasF', nome: 'Melhorias', moeda: 'f' },
  { id: 'predioF', nome: 'Prédio', moeda: 'f' },
  { id: 'conquistasF', nome: 'Conquistas', moeda: 'f' },
  { id: 'cambio', nome: 'Câmbio', moeda: 'troca' },
];
// Uma linha da Loja (mais compacta que os cartões antigos: arte, texto e botões na mesma linha).
export function linhaLoja({ arte, nome, texto = '', extra = '', selo = '', botoes = '', classe = '' }) {
  return `<li class="loja-linha${classe}"><div class="loja-linha-arte">${arte}</div>`
    + `<div class="loja-linha-info"><strong>${nome}${selo ? ` <span class="loja-linha-selo">${selo}</span>` : ''}</strong>`
    + `${texto ? `<p>${texto}</p>` : ''}${extra}</div><div class="loja-linha-acoes">${botoes}</div></li>`;
}
// Que jogos cada andar libera (texto da loja e do elevador).
const liberaDo = a => K.jogosDo(a.id);
const bonusPct = v => `+${Math.round(v * 100)}%`;
const listaNomes = ids => ids.map(id => K.MAQ[id].nome).join(ids.length > 2 ? ', ' : ' e ').replace(/, ([^,]*)$/, ' e $1');
const TOTAL_CONQ = Object.keys(K.CONQUISTAS).length;

export function criarClickerUI({ painel, cenaEl, estado, agora, acao, showToast, voar, tocar, teste, visivel, editando, abrirLoja, andar, irAndar }) {
  // cliques ainda não mandados e os que estão a caminho (somam no contador até a resposta chegar)
  let pend = 0, pendValor = 0, enviando = 0, enviandoN = 0, timerLote = 0, sementeVista = null;
  let qtd = 1; // 1, 10, 100 ou 'max' nas compras do painel
  let bannerEvTimer = 0;
  const recentes = [];
  const cache = new WeakMap();
  const por = (alvo, html) => { if (alvo && cache.get(alvo) !== html) { alvo.innerHTML = html; cache.set(alvo, html); } };

  painel.innerHTML = `
    <div class="ck-placar" aria-live="off">
      <div class="ck-placar-topo">
        <span class="ck-placar-rotulo">Fichas do cassino <span class="ck-ajuda" tabindex="0" title="F$ é a moeda do cassino: as máquinas faturam sozinhas e a alavanca soma na hora. Use pra comprar máquinas, andares e melhorias, ou troque por coins no Câmbio.">?</span></span>
        <button type="button" class="ck-mult-pilula" data-ck-loja="conquistasF" title="Bônus geral nas máquinas (clique pra ver conquistas)"></button>
      </div>
      <span class="ck-placar-valor">${FS(30)}<b class="ck-fat">0</b></span>
      <div class="ck-placar-rodape">
        <span class="ck-fps"></span>
      </div>
      <div class="ck-buff" hidden></div>
    </div>
    <div class="ck-slot-palco">
      <button type="button" class="ck-slot">
        <span class="ck-slot-topo" aria-hidden="true"><i></i><b class="ck-slot-letreiro">7·7·7</b><i></i></span>
        <span class="ck-slot-janela" aria-hidden="true">
          <span class="ck-slot-linha" aria-hidden="true"></span>
          ${['cereja', 'sete', 'sino'].map(s => `<span class="ck-rolo"><img src="${simbolo(s)}" alt="" draggable="false"></span>`).join('')}
        </span>
        <span class="ck-slot-base">
          <span class="ck-slot-valor"></span>
        </span>
        <span class="ck-slot-bandeja" aria-hidden="true"></span>
        <span class="ck-slot-alavanca" aria-hidden="true"><i></i></span>
        <img class="ck-slot-win" src="cassino/clicker/banner_win.png" alt="" draggable="false" hidden>
      </button>
      <p class="ck-slot-dica"></p>
    </div>
    <div class="ck-compras"></div>
    <div class="ck-teste-barra" hidden>
      <button type="button" class="cassino-botao pequeno ouro ck-teste" data-ck-teste>+F$ (teste)</button>
      <button type="button" class="cassino-botao pequeno ck-teste-ev" data-ck-teste-ev>+Cliente</button>
    </div>`;
  const camada = document.createElement('div');
  camada.className = 'ck-camada';
  camada.innerHTML = `
    <nav class="ck-elevador" aria-label="Elevador: andares do cassino"><span class="ck-elevador-titulo">Andar</span><ol class="ck-pisos"></ol></nav>
    <p class="ck-placa-andar"></p>
    <div class="ck-ev-banner" role="status" aria-live="polite" hidden></div>
    <div class="ck-guardadas" hidden></div>
    <div class="ck-ganhos" aria-hidden="true"></div>`;
  cenaEl.append(camada);
  const $ = s => painel.querySelector(s) || camada.querySelector(s);
  const ctxDe = e => R.ctxClicker(e);
  const slot = $('.ck-slot');

  // F$ na tela agora: o que o servidor mandou + o que rendeu desde então + cliques pendentes.
  function fatAgora(e, t) {
    const c = e.clicker;
    return c.fat + K.fpsAgora(c, ctxDe(e), t) * Math.max(0, t - c.ultimo) / 1000 + pendValor + enviando;
  }
  const fatGasto = (e, t) => fatAgora(e, t);

  async function mandarCliques() {
    timerLote = 0;
    if (!pend || enviando) { if (pend) timerLote = setTimeout(mandarCliques, 400); return; }
    const n = Math.min(pend, 36);
    const v = pendValor * (n / pend);
    pend -= n; pendValor -= v; enviando = v; enviandoN = n;
    const r = await acao('clicker', { op: 'cliques', n });
    enviando = 0; enviandoN = 0;
    if (r?.novas?.length) avisarConquistas(r.novas);
    if (pend) timerLote = setTimeout(mandarCliques, 1000);
  }
  // Antes de comprar, os cliques pendentes têm que chegar (senão o F$ ainda não está lá).
  async function esvaziarCliques() {
    clearTimeout(timerLote); timerLote = 0;
    while (pend || enviando) {
      if (enviando) await new Promise(r => setTimeout(r, 50));
      else await mandarCliques();
    }
  }
  function avisarConquistas(ids) {
    for (const id of ids) showToast(`Conquista: ${K.CONQUISTAS[id].nome} (+1% de F$)`, 'success', 3500);
  }
  function mostrarBannerEvento(tipo, texto) {
    const el = $('.ck-ev-banner');
    if (!el) return;
    el.dataset.tipo = tipo;
    el.innerHTML = `${arteEvento(tipo)}<span>${esc(texto)}</span>`;
    el.hidden = false;
    el.classList.remove('mostra'); void el.offsetWidth; el.classList.add('mostra');
    clearTimeout(bannerEvTimer);
    bannerEvTimer = setTimeout(() => { el.hidden = true; }, 3200);
  }

  // ---- Sons (gerados na hora; as moedas são arquivos CC0) ----
  const som = {
    puxar: () => tocar.tom([[150, 0], [95, .035]], { onda: 'square', dura: .07, volume: .028 }),
    parar: i => tocar.tom([[660 + i * 110, 0]], { onda: 'triangle', dura: .05, volume: .03, atraso: 70 + i * 55 }),
    sete: () => {
      tocar.tom([[784, 0], [988, .09], [1175, .18], [1568, .3]], { onda: 'square', dura: .16, volume: .035 });
      tocar('cassino/sons/moedas-4.ogg', 120, .5);
    },
    comprar: () => tocar(`cassino/sons/moedas-${1 + Math.floor(Math.random() * 3)}.ogg`, 0, .45),
    andar: () => tocar.tom([[523, 0], [659, .1], [784, .2]], { onda: 'sine', dura: .3, volume: .05 }),
    elevador: () => tocar.tom([[880, 0], [660, .12]], { onda: 'sine', dura: .25, volume: .04 }),
  };

  // ---- Alavanca: cada clique é um giro numerado; os rolos mostram o mesmo resultado que o
  // servidor vai contar (cassino-clicker.js, giro). 7-7-7 multiplica o clique. ----
  function girarRolos(simbolos) {
    const rolos = camada.ownerDocument.querySelectorAll('.ck-painel .ck-rolo');
    const doisSetes = simbolos.filter(s => s === 'sete').length === 2;
    slot.classList.toggle('quase', doisSetes);
    rolos.forEach((rolo, i) => {
      const img = rolo.firstElementChild;
      rolo.classList.remove('gira', 'eh-sete'); void rolo.offsetWidth; rolo.classList.add('gira');
      clearTimeout(rolo._t1); clearTimeout(rolo._t2);
      rolo._t1 = setTimeout(() => {
        img.src = simbolo(simbolos[i]);
        rolo.classList.toggle('eh-sete', simbolos[i] === 'sete');
      }, 50 + i * 55);
      // tira a classe por tempo, não por animationend: com a janela escondida a animação não anda
      rolo._t2 = setTimeout(() => rolo.classList.remove('gira'), 260 + i * 55);
      som.parar(i);
    });
  }
  function mostrarWin() {
    const win = $('.ck-slot-win');
    win.hidden = false; win.classList.remove('mostra'); void win.offsetWidth; win.classList.add('mostra');
    slot.classList.remove('premio'); void slot.offsetWidth; slot.classList.add('premio');
    clearTimeout(win._t); win._t = setTimeout(() => { win.hidden = true; slot.classList.remove('premio'); }, 1250);
  }
  function clicar(ev) {
    const e = estado();
    if (!e?.clicker) return;
    const t = agora(), c = e.clicker;
    while (recentes.length && t - recentes[0] > 1000) recentes.shift();
    if (recentes.length >= K.CLIQUES_POR_SEGUNDO) return; // o servidor não aceitaria
    recentes.push(t);
    const k = (c.stats.giros || 0) + enviandoN + pend;
    const rolos = K.giro(c, k), sete = K.eh777(rolos);
    const v = K.valorClique(c, ctxDe(e), t) * (sete ? K.mult777(c) : 1);
    pend++; pendValor += v;
    const r = slot.getBoundingClientRect();
    const x = ev?.clientX || r.left + r.width / 2, y = ev?.clientY || r.top + r.height / 3;
    voar(sete ? `7-7-7! +${fmtF(v)} F$` : `+${fmtF(v)} F$`, x + (Math.random() - .5) * 40, y - 12);
    som.puxar();
    slot.classList.remove('puxou'); void slot.offsetWidth; slot.classList.add('puxou');
    girarRolos(rolos);
    if (sete) { mostrarWin(); som.sete(); }
    if (!timerLote) timerLote = setTimeout(mandarCliques, 1000);
    desenharContador();
  }

  async function comprar(id, q) {
    await esvaziarCliques();
    const antes = estado().clicker.maq[id] || 0, reformaAntes = K.reformas(estado().clicker);
    const r = await acao('clicker', { op: 'comprar', id, qtd: q });
    if (!r) return;
    som.comprar();
    const c = estado().clicker;
    // o que mudou no salão com esta compra, do mais raro pro mais comum
    const nome = K.MAQ[id].nome, n = c.maq[id], obra = K.reformas(c), mat = K.materialDe(n);
    if (obra > reformaAntes) showToast(`Boteco: ${K.REFORMA[obra - 1].nome}!`, 'success', 3500);
    if (!antes) showToast(`${nome} chegou! Já está no ${nomeAndar(K.andarDe(id))}.`, 'success', 3500);
    else if (mat > K.materialDe(antes)) showToast(`${nome}: acabamento em ${K.MATERIAIS[mat].nome.toLowerCase()} nas mesas, e rende o dobro!`, 'success', 3500);
    else if (r.marco) showToast(`${nome} chegou a ${n}: rende o dobro!`, 'success', 3500);
    else if (K.mesasDe(id, n) > K.mesasDe(id, antes)) {
      const fora = R.semLugar(estado(), id);
      showToast(fora ? `Mais uma mesa de ${nome.toLowerCase()}, mas não coube. Abra espaço em Editar salão.` : `Mais uma mesa de ${nome.toLowerCase()} no salão.`, fora ? 'info' : 'success', 3500);
    }
    if (r.novas?.length) avisarConquistas(r.novas);
    desenhar();
  }
  async function comprarAndar() {
    await esvaziarCliques();
    const r = await acao('clicker', { op: 'andar' });
    if (!r) return;
    som.andar();
    const a = K.ANDAR[r.andar];
    showToast(`${a.nome} (${a.tema}) aberto! Libera ${listaNomes(liberaDo(a))}.`, 'success', 4500);
    if (r.novas?.length) avisarConquistas(r.novas);
    irAndar(r.andar);
    desenhar();
  }
  async function simples(op, id, msg) {
    await esvaziarCliques();
    const r = await acao('clicker', { op, id });
    if (!r) return;
    som.comprar();
    showToast(msg, 'success', 3000);
    if (r.novas?.length) avisarConquistas(r.novas);
    desenhar();
  }
  async function cambio() {
    await esvaziarCliques();
    const r = await acao('clicker', { op: 'cambio' });
    if (!r) return;
    tocar('cassino/sons/moedas-4.ogg', 0, .55);
    showToast(`Câmbio: ${fmtF(r.preco)} F$ viraram ${r.coins.toLocaleString('pt-BR')} coins na carteira.`, 'success', 3500);
    if (r.novas?.length) avisarConquistas(r.novas);
    desenhar();
  }
  async function pegarEvento(id, ev) {
    const r = await acao('clicker', { op: 'evento', id });
    if (!r) return;
    const msg = r.tipo === 'baleia' ? 'A baleia sentou pra jogar! Tudo rende ×7 enquanto ela ficar.'
      : r.tipo === 'azarao' ? 'O azarão apostou tudo: a alavanca vale ×77 por 13 s!'
      : r.tipo === 'fiado' ? `O freguês pagou o fiado: +${fmtF(r.valor)} F$.`
      : r.tipo === 'trapaceiro' ? `Pegou o trapaceiro! Ele devolveu ${fmtF(r.valor)} F$.`
      : r.jeitinho ? `O fiscal deu um jeitinho: +${fmtF(r.valor)} F$.`
      : `O fiscal da Receita levou ${fmtF(r.perdeu)} F$.`;
    showToast(msg, r.tipo === 'fiscal' && !r.jeitinho ? 'error' : 'success', 4000);
    mostrarBannerEvento(r.tipo, msg);
    if (r.valor) voar(`+${fmtF(r.valor)} F$`, ev.clientX, ev.clientY);
    if (r.tipo === 'fiscal' && !r.jeitinho) tocar.tom([[330, 0], [247, .12]], { onda: 'sawtooth', dura: .22, volume: .03 });
    else som.sete();
    if (r.novas?.length) avisarConquistas(r.novas);
    desenhar();
  }
  // Botões do clicker (painel, salão e Loja). Devolve true se tratou.
  function aoClicar(ev) {
    const b = ev.target.closest('button');
    if (!b) return false;
    const d = b.dataset;
    if (b === slot) { clicar(ev); return true; }
    if (!Object.keys(d).some(k => /^ck[A-Z]/.test(k))) return false;
    if (b.disabled) return true;
    const travado = b.getAttribute('aria-disabled') === 'true';
    const semF = () => showToast('F$ insuficiente. Puxe a alavanca ou espere render.', 'error');
    if (d.ckQtd && d.ckComprar == null) { qtd = d.ckQtd === 'max' ? 'max' : Number(d.ckQtd); desenhar(); return true; }
    if (d.ckAndarIr) { irAndar(d.ckAndarIr); som.elevador(); return true; }
    if (d.ckVelha != null) { clicar(ev); b.classList.remove('tapa'); void b.offsetWidth; b.classList.add('tapa'); return true; }
    if (d.ckComprar) { if (travado) semF(); else comprar(d.ckComprar, d.ckQtd === 'max' ? 'max' : Number(d.ckQtd || 1)); return true; }
    if (d.ckAndar != null) { if (travado) semF(); else comprarAndar(); return true; }
    if (d.ckMel) { if (travado) semF(); else simples('melhoria', d.ckMel, `${K.MELHORIAS[d.ckMel].nome}: ${K.MELHORIAS[d.ckMel].efeito.toLowerCase()}.`); return true; }
    if (d.ckGer) { if (travado) semF(); else simples('gerente', d.ckGer, `${K.MAQ[d.ckGer].nome} tem supervisor: rende mesmo com você fora.`); return true; }
    if (d.ckCambio != null) { if (travado) semF(); else cambio(); return true; }
    if (d.ckEvento) { pegarEvento(Number(d.ckEvento), ev); return true; }
    if (d.ckLoja) { abrirLoja(d.ckLoja); return true; }
    if (d.ckTeste != null) { acao('injetarTeste', { tipo: 'fat' }).then(() => desenhar()); return true; }
    if (d.ckTesteEv != null) { acao('injetarTeste', { tipo: 'evento' }).then(() => desenhar()); return true; }
    return true;
  }
  painel.addEventListener('click', aoClicar);
  camada.addEventListener('click', aoClicar);
  // Segurar espaço/enter na máquina não vira autoclicker: só conta o aperto.
  slot.addEventListener('keydown', ev => { if (ev.repeat && (ev.key === ' ' || ev.key === 'Enter')) ev.preventDefault(); });

  // ---- Desenho ----
  function desenharContador() {
    const e = estado();
    if (!e?.clicker) return;
    const t = agora(), c = e.clicker;
    $('.ck-fat').textContent = fmtF(fatAgora(e, t));
    const b = c.buff && t < c.buff.ate ? c.buff : null;
    const buff = $('.ck-buff');
    buff.hidden = !b;
    if (b) {
      const s = Math.ceil((b.ate - t) / 1000);
      const total = b.tipo === 'baleia' ? K.EVENTOS.baleia.dura * (c.mel.sorte2 ? 2 : 1) : K.EVENTOS.azarao.dura;
      const pct = Math.max(0, Math.min(100, (b.ate - t) / total * 100));
      buff.style.setProperty('--pct', `${pct.toFixed(1)}%`);
      por(buff, (b.tipo === 'baleia' ? `${sprite('baleia', 22)}<span>Baleia na casa: tudo <b>×${b.mult}</b> · ${s} s</span>`
        : `${sprite('azarao', 22)}<span>Sorte do azarão: alavanca <b>×${b.mult}</b> · ${s} s</span>`)
        + '<span class="ck-buff-barra" aria-hidden="true"><i></i></span>');
    }
    painel.classList.toggle('ck-com-baleia', b?.tipo === 'baleia');
    painel.classList.toggle('ck-com-jackpot', b?.tipo === 'azarao');
  }

  const nNoAndar = (e, id) => {
    const q = id === 'terreo' ? e.maquinas : e.andaresMaq?.[id] || {};
    return K.jogosDo(id).reduce((s, t) => s + (q[t] || 0), 0);
  };
  function htmlElevador(e, c, fat) {
    const prox = K.proximoAndar(c), atual = andar();
    return [...K.ANDARES].reverse().map(a => {
      const aberto = K.andarAberto(c, a.id);
      if (!aberto && a !== prox) {
        return `<li><button type="button" class="ck-piso fechado" data-andar="${a.id}" disabled title="${esc(a.nome)} (${esc(a.tema)}): abre depois" aria-label="${esc(a.nome)}, ainda fechado"><span class="ck-sigla">${a.sigla}</span></button></li>`;
      }
      if (!aberto) {
        const pode = a.custo <= fat;
        const dica = `${a.nome} (${a.tema}): à venda por ${fmtF(a.custo)} F$ (libera ${listaNomes(liberaDo(a))})`;
        return `<li><button type="button" class="ck-piso proximo${pode ? ' pode' : ''}" data-andar="${a.id}" data-ck-loja="predioF" title="${esc(dica)}" aria-label="${esc(dica)}"><span class="ck-sigla">${a.sigla}</span><small>${pode ? 'Abrir' : fmtF(a.custo)}</small></button></li>`;
      }
      const n = nNoAndar(e, a.id), dica = `${a.nome} — ${a.tema}: ${n} ${n === 1 ? 'mesa' : 'mesas'}`;
      return `<li><button type="button" class="ck-piso${a.vip ? ' vip' : ''}" data-andar="${a.id}" data-ck-andar-ir="${a.id}" aria-pressed="${a.id === atual}" title="${esc(dica)}" aria-label="${esc(dica)}"><span class="ck-sigla">${a.sigla}</span><small>${n}</small></button></li>`;
    }).join('');
  }

  const marcoInfo = n => {
    const prox = K.MARCOS.find(x => x > n), ant = [...K.MARCOS].reverse().find(x => x <= n) || 0;
    return { prox, pct: prox ? (n - ant) / (prox - ant) * 100 : 100 };
  };
  const qtdDe = (c, id, fat, q = qtd) => q === 'max' ? Math.max(1, K.maxCompravel({ maq: c.maq, fat }, id)) : q;
  function botaoCompra(c, id, fat, q = qtd, classe = '') {
    const qq = qtdDe(c, id, fat, q), custo = K.custoMaq(c, id, qq), pode = custo <= fat;
    return `<button type="button" class="cassino-preco ck-preco${pode ? ' pode' : ''}${classe}" data-ck-comprar="${id}" data-ck-qtd="${q}" ${pode ? '' : 'aria-disabled="true"'} aria-label="Comprar ${qq} ${esc(K.MAQ[id].nome)} por ${fmtF(custo)} F$" title="${qq} por ${fmtF(custo)} F$">`
      + `${q === 'max' ? `<span class="ck-preco-q">Máx${qq > 1 ? ` ${qq}` : ''}</span>` : q !== 1 ? `<span class="ck-preco-q">+${qq}</span>` : ''}<span class="ck-preco-v">${FS(13)}${fmtF(custo)}</span></button>`;
  }

  // Fama de um jogo: apostar nele de verdade faz a mesa daqui faturar mais.
  function famaDe(e, id) {
    const f = R.FAMA[id];
    if (!f) return null;
    const n = R.nivelFama(e, id), feito = Math.floor(e.fama?.[id] || 0), meta = f.metas[n];
    const conta = meta ? `${feito.toLocaleString('pt-BR')} de ${meta.toLocaleString('pt-BR')}` : 'no máximo';
    return { n, resumo: f.maos ? `${conta} mãos` : meta ? `${conta} ${f.jogo}` : conta,
      dica: `Fama ${n} de ${f.metas.length}: ${f.maos ? 'jogue poker valendo coins' : 'aposte ' + f.jogo} e este jogo fatura +${Math.round(K.FAMA_MULT * 100)}% de F$ por nível. Com ${R.MESA_CHEIA.pessoas} pessoas ou mais na mesa sobe mais rápido. Zera na temporada.`,
      estrelas: `<span class="cassino-fama">${'★'.repeat(n)}<i>${'★'.repeat(f.metas.length - n)}</i></span>` };
  }
  // Compras no painel: as máquinas liberadas, a próxima trancada (de surpresa) e o próximo andar.
  function htmlCompras(e, c, fat) {
    const ctx = ctxDe(e), geral = K.multGeral(c, ctx);
    const seletor = [1, 10, 100, 'max'].map(q => `<button type="button" class="ck-qtd" data-ck-qtd="${q}" aria-pressed="${q === qtd}">${q === 'max' ? 'Máx' : `×${q}`}</button>`).join('');
    let h = `<div class="ck-compras-cab"><span>Jogos</span><span class="ck-qtds" role="group" aria-label="Quantas comprar">${seletor}</span></div>`;
    const liberadas = K.IDS.filter(id => K.maqLiberada(c, id));
    for (const id of liberadas) {
      const n = c.maq[id] || 0, { prox, pct } = marcoInfo(n), g = R.semLugar(e, id), mat = K.materialDe(n), mesa = K.proximaMesa(id, n), fama = famaDe(e, id);
      const qq = qtdDe(c, id, fat, qtd), pode = K.custoMaq(c, id, qq) <= fat;
      const rende = n ? `${fmtF(K.fpsMaquina(c, id, ctx, geral))} F$/s` : `cada uma ${fmtF(K.MAQ[id].fps * K.multMaquina(c, id, ctx) * geral)} F$/s`;
      h += `<div class="ck-compra${n ? '' : ' nova'}${pode ? ' pode-comprar' : ''}">${sprite(id, 30)}`
        + `<span class="ck-compra-nome"><b>${esc(K.MAQ[id].nome)}</b><small>${n ? `<span class="ck-qtd-tem">${n.toLocaleString('pt-BR')}</span> · ` : ''}${rende}${fama?.n ? ` · <span class="cassino-fama" title="${esc(fama.dica)}">${fama.n}★</span>` : ''}${ctx.lugar[id] ? ` · <span class="ck-lugar-tag" title="Bônus pela arrumação do salão">${bonusPct(ctx.lugar[id])}</span>` : ''}${g ? ` · <span class="ck-guardada" title="O jogo rende igual. Abra espaço em Editar salão pra mesa aparecer">${g} mesa${g > 1 ? 's' : ''} sem lugar</span>` : ''}</small></span>`
        + botaoCompra(c, id, fat)
        + (n ? `<div class="ck-marco-linha" title="${mesa ? `Com ${mesa} chega mais uma mesa. ` : ''}${prox ? `Com ${prox} rende o dobro${K.materialDe(prox) > mat ? ` e as mesas ganham acabamento em ${K.MATERIAIS[mat + 1].nome.toLowerCase()}` : ''}` : 'Todos os marcos alcançados'}"><span class="ck-marco"><i style="width:${pct}%"></i></span><small>${prox ? `${n}/${prox}` : 'MAX'}</small></div>` : '')
        + '</div>';
    }
    const missao = R.verMissao(e, agora());
    h += `<p class="ck-missao${missao.pronta ? ' pronta' : ''}"><b>Missão do dia</b> ${esc(missao.texto)} <span>${missao.pronta ? `feita, +${fmtF(missao.premio)} F$` : `${missao.feito}/${missao.meta}`}</span></p>`;
    const obra = K.REFORMA[K.reformas(c)];
    if (obra && andar() === 'terreo') h += `<p class="ck-obra" title="O boteco se conserta conforme cresce">Reforma do boteco ${K.reformas(c)}/${K.REFORMA.length} · com mais ${obra.em - K.unidadesBoteco(c)}: ${esc(obra.nome)}</p>`;
    const trancada = K.IDS.find(id => !K.maqLiberada(c, id));
    const a = K.proximoAndar(c);
    if (a) {
      const pode = a.custo <= fat;
      h += `<div class="ck-compra ck-compra-andar${pode ? ' pode-comprar' : ''}">${sprite(trancada || 'cadeado', 30)}`
        + `<span class="ck-compra-nome"><b>${esc(a.nome)} · ${esc(a.tema)}</b><small>Libera ${esc(listaNomes(liberaDo(a)))}</small></span>`
        + `<button type="button" class="cassino-preco ck-preco${pode ? ' pode' : ''}" data-ck-andar ${pode ? '' : 'aria-disabled="true"'} aria-label="Abrir o ${esc(a.nome)} por ${fmtF(a.custo)} F$"><span class="ck-preco-q">Abrir</span><span class="ck-preco-v">${FS(13)}${fmtF(a.custo)}</span></button></div>`;
    }
    const prontas = Object.keys(K.MELHORIAS).filter(id => !c.mel[id] && K.melhoriaLiberada(c, id) && K.MELHORIAS[id].custo <= fat).length;
    const feitas = Object.keys(c.conq || {}).length;
    h += `<div class="ck-compras-pe">`
      + `<button type="button" class="ck-link${prontas ? ' chama' : ''}" data-ck-loja="melhoriasF">${prontas ? `${prontas} ${prontas > 1 ? 'melhorias' : 'melhoria'}!` : 'Melhorias'}</button>`
      + `<button type="button" class="ck-link" data-ck-loja="conquistasF" title="Ver conquistas do clicker">${ICONE_TROFEU}${feitas}/${TOTAL_CONQ}</button>`
      + `<button type="button" class="ck-link" data-ck-loja="cambio">${ICONE_TROCA}Câmbio</button></div>`;
    return h;
  }

  // Editor do salão: a regra de cada jogo do andar e quanto a arrumação está rendendo. Enquanto
  // arrasta, `layout` é como ficaria se soltasse agora.
  let previa = null; // fica guardada: a tela se redesenha sozinha no meio do arrasto
  function previaLugar(layout = null) {
    previa = layout;
    const e = estado(), c = e?.clicker, aqui = andar();
    if (!c || !editando()) return;
    const atual = aqui === 'terreo' ? e.layout : e.andaresLayout?.[aqui];
    const mesas = R.lugaresDe(e, layout || atual), ctx = ctxDe(e);
    const agoraFps = K.fpsBase(c, ctx), lugar = layout ? R.bonusLugar(e, { andar: aqui, layout }) : ctx.lugar;
    const novoFps = layout ? K.fpsBase(c, { ...ctx, lugar }) : agoraFps, dif = novoFps - agoraFps;
    for (const m of mesas) {
      const el = cenaEl.querySelector(`.cassino-obj[data-tipo="${m.tipo}"][data-i="${m.i}"]`);
      if (!el) continue;
      let tag = el.querySelector('.ck-bonus');
      if (!tag) { tag = document.createElement('span'); tag.className = 'ck-bonus'; el.append(tag); }
      tag.textContent = bonusPct(m.bonus); tag.dataset.ok = m.bonus >= R.REGRAS_LUGAR[m.tipo].max - 1e-9 ? 'cheio' : m.bonus ? 'meio' : 'nada';
    }
    const tem = K.jogosDo(aqui).filter(id => c.maq[id] > 0);
    por($('.ck-guardadas'), `<p class="ck-guardadas-titulo">Arrumação <small>${fmtF(novoFps)} F$/s</small>`
      + `<b class="ck-dif${Math.abs(dif) < agoraFps * 1e-6 ? '' : dif > 0 ? ' sobe' : ' desce'}">${Math.abs(dif) < agoraFps * 1e-6 ? '' : `${dif > 0 ? '+' : ''}${(dif / agoraFps * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`}</b></p>`
      + (tem.length ? `<ul>${tem.map(id => {
        const g = R.REGRAS_LUGAR[id], fora = R.semLugar(e, id), v = lugar[id] || 0;
        return `<li>${sprite(id, 24)}<span><b>${esc(K.MAQ[id].nome)}</b><small>${esc(g.dica)}${fora ? ` · ${fora} sem lugar` : ''}</small></span><em data-ok="${v >= g.max - 1e-9 ? 'cheio' : v ? 'meio' : 'nada'}">${bonusPct(v)}</em></li>`;
      }).join('')}</ul>` : '<p class="ck-guardadas-vazio">Compre um jogo deste andar pra arrumar.</p>'));
  }

  function detalheMult(c, ctx) {
    const partes = [];
    const nConq = Object.keys(c.conq || {}).length;
    if (nConq) partes.push(`Conquistas: +${Math.round(nConq * K.CONQ_BONUS * 100)}%`);
    const mg = K.marcosGerais(c);
    if (mg) partes.push(`Marcos gerais: ×${(K.MARCO_GERAL ** mg).toFixed(2).replace('.', ',')}`);
    if (ctx.cardapio) partes.push(`Cardápio do bar: +${Math.round(ctx.cardapio * K.CARDAPIO_MULT * 100)}%`);
    if (ctx.cast) partes.push(`Gerente: +${Math.round((K.GERENTE_GERAL - 1) * 100)}%`);
    return partes.length ? partes.join(' · ') : 'Ganhe conquistas e ative o cardápio do bar pra multiplicar!';
  }

  function desenhar() {
    const e = estado();
    const ligado = Boolean(e?.clicker) && visivel();
    painel.hidden = !ligado; camada.hidden = !ligado;
    cenaEl.classList.toggle('com-clicker', ligado);
    if (!ligado) return;
    const c = e.clicker, t = agora(), ctx = ctxDe(e), fat = fatGasto(e, t);
    // temporada nova (clicker zerado): esquece os cliques pendentes e volta pro térreo
    if (sementeVista !== c.semente) {
      if (sementeVista != null && andar() !== 'terreo') irAndar('terreo');
      sementeVista = c.semente; pend = 0; pendValor = 0;
    }
    desenharContador();
    const mult = K.multGeral(c, ctx);
    const multBtn = $('.ck-mult-pilula');
    if (multBtn) {
      multBtn.title = `${detalheMult(c, ctx)} — clique pra ver conquistas`;
      por(multBtn, `×${mult.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
    }
    por($('.ck-fps'), `<b>${fmtF(K.fpsAgora(c, ctx, t))}</b> F$/s faturando sozinho`);
    const vc = K.valorClique(c, ctx, t), m7 = K.mult777(c);
    slot.setAttribute('aria-label', `Puxar a alavanca: +${fmtF(vc)} F$ por giro, 7-7-7 vale ${m7}×`);
    $('.ck-slot-letreiro').textContent = K.maquinaTorta(c) ? 'NO TAPA' : `7·7·7 ×${m7}`;
    $('.ck-slot-valor').textContent = `+${fmtF(vc)} F$`;
    const giros = c.stats.giros || 0, setes = c.stats.setes || 0;
    por($('.ck-slot-dica'), `<b>7-7-7</b> (${Math.round(K.chance777(c) * 100)}%) paga <b>${m7}×</b>${giros ? ` · ${giros.toLocaleString('pt-BR')} giros (${setes}× 777)` : ''}`);
    por($('.ck-compras'), htmlCompras(e, c, fat));
    por($('.ck-pisos'), htmlElevador(e, c, fat));
    const aqui = K.ANDAR[andar()] || K.ANDAR.terreo;
    const placa = $('.ck-placa-andar');
    placa.dataset.andar = aqui.id;
    por(placa, `<span class="ck-sigla">${aqui.sigla}</span><span class="ck-placa-txt"><b>${esc(aqui.nome)}</b><small>${esc(aqui.tema)}</small></span>`);
    placa.hidden = editando();
    const guard = $('.ck-guardadas');
    guard.hidden = !editando();
    if (editando()) previaLugar(previa);
    $('.ck-teste-barra').hidden = !teste();
    slot.classList.toggle('velha', K.maquinaTorta(c));
  }

  // ---- Renda passiva: as máquinas do andar soltam o que renderam (a cada 1 s) ----
  function soltarGanho() {
    const e = estado();
    if (!e?.clicker || document.hidden) return;
    const c = e.clicker;
    const pecas = [...cenaEl.querySelectorAll('.cassino-obj')].filter(p => K.MAQ[p.dataset.tipo] && c.maq[p.dataset.tipo] > 0);
    if (!pecas.length) return;
    const p = pecas[Math.floor(Math.random() * pecas.length)], tipo = p.dataset.tipo, t = agora();
    const baleia = c.buff?.tipo === 'baleia' && t < c.buff.ate ? c.buff.mult : 1;
    // o que UMA máquina daquele tipo rende por segundo
    const v = K.fpsMaquina(c, tipo, ctxDe(e)) / c.maq[tipo] * baleia;
    if (!(v > 0)) return;
    const rc = cenaEl.getBoundingClientRect(), rp = p.getBoundingClientRect();
    const g = document.createElement('span');
    g.className = 'ck-ganho';
    g.innerHTML = `${FS(14)}+${fmtF(v)}`;
    g.style.left = `${rp.left - rc.left + rp.width / 2}px`;
    g.style.top = `${Math.max(4, rp.top - rc.top - 6)}px`;
    $('.ck-ganhos').append(g);
    setTimeout(() => g.remove(), 1400);
  }

  // ---- Loja: abas em F$ ----
  function botaoF(attr, custo, fat, rotulo = '') {
    const pode = custo <= fat;
    return `<button type="button" class="cassino-preco ck-preco${pode ? ' pode' : ''}" ${attr} ${pode ? '' : 'aria-disabled="true"'}>${rotulo ? `<span class="ck-preco-q">${rotulo}</span>` : ''}<span class="ck-preco-v">${FS(14)}${fmtF(custo)}</span></button>`;
  }
  function loja(aba) {
    const e = estado();
    if (!e?.clicker) return { faixa: '', html: '' };
    const c = e.clicker, t = agora(), ctx = ctxDe(e), fat = fatGasto(e, t), geral = K.multGeral(c, ctx);
    let faixa = `<div class="loja-faixa-info ck-loja-faixa"><span class="loja-saldo-pilula ck-saldo-f">${FS(18)}<b>${fmtF(fat)}</b> F$</span>`
      + `<span>Faturando <b>${fmtF(K.fpsAgora(c, ctx, t))}</b> F$/s</span>`;
    let html = '';
    if (aba === 'maquinas') {
      faixa += '<span class="ck-faixa-dica">Cada compra melhora o jogo e aparece no salão. O supervisor faz ele faturar com você fora (sem ele, para 2 h depois que você sai).</span></div>';
      const prox = K.proximoAndar(c), doProx = prox ? liberaDo(prox) : [];
      const escondidas = K.IDS.filter(id => !K.maqLiberada(c, id) && !doProx.includes(id)).length;
      for (const id of K.IDS) {
        const m = K.MAQ[id], n = c.maq[id] || 0, lib = K.maqLiberada(c, id);
        if (!lib) {
          if (doProx.includes(id)) html += linhaLoja({ arte: sprite('cadeado', 40), nome: m.vip ? 'Mesa VIP' : '???', classe: ' bloqueado',
            texto: `Abre com o ${prox.nome} (${fmtF(prox.custo)} F$, na aba Prédio)` });
          continue;
        }
        const { prox: proxMarco } = marcoInfo(n), sup = c.ger[id], custoSup = K.custoGerente(id), fama = famaDe(e, id);
        const supBtn = !n ? '' : sup ? '<span class="ck-sup-ok" title="Tem supervisor: fatura mesmo com você fora">Supervisor ✓</span>'
          : botaoF(`data-ck-ger="${id}" aria-label="Contratar supervisor pro ${esc(m.nome)} por ${fmtF(custoSup)} F$" title="Supervisor: fatura mesmo com você fora"`, custoSup, fat, 'Supervisor');
        html += linhaLoja({
          arte: sprite(id, 44), nome: m.nome, selo: n ? n.toLocaleString('pt-BR') : 'Nova',
          texto: n ? `${fmtF(K.fpsMaquina(c, id, ctx, geral))} F$/s no total · ${fmtF(m.fps * K.multMaquina(c, id, ctx) * geral)} cada${proxMarco ? ` · com ${proxMarco} rende o dobro` : ''}`
            : `Cada uma fatura ${fmtF(m.fps * K.multMaquina(c, id, ctx) * geral)} F$/s${m.vip ? ' · só na Sala VIP' : ''}`,
          extra: fama ? `<div class="loja-fama" title="${esc(fama.dica)}">${fama.estrelas}<span class="loja-fama-meta">${fama.n ? `+${Math.round(fama.n * K.FAMA_MULT * 100)}% · ` : ''}${esc(fama.resumo)}</span></div>` : '',
          botoes: [1, 10, 100].map(q => botaoCompra(c, id, fat, q, ' pequeno')).join('') + botaoCompra(c, id, fat, 'max', ' pequeno') + supBtn,
          classe: ' larga',
        });
      }
      if (escondidas) html += `<li class="ck-loja-nota">E mais ${escondidas} ${escondidas > 1 ? 'jogos' : 'jogo'} nos andares de cima.</li>`;
    } else if (aba === 'melhoriasF') {
      faixa += '<span class="ck-faixa-dica">Compra única. As de máquina dobram aquela máquina; as da alavanca valem pro clique.</span></div>';
      const todas = Object.keys(K.MELHORIAS).filter(id => !c.mel[id]);
      const ordem = (a, b) => K.MELHORIAS[a].custo - K.MELHORIAS[b].custo;
      for (const id of todas.filter(id => K.melhoriaLiberada(c, id)).sort(ordem)) {
        const m = K.MELHORIAS[id];
        html += linhaLoja({ arte: arteMelhoria(m, 40), nome: m.nome, texto: m.efeito,
          botoes: botaoF(`data-ck-mel="${id}" aria-label="Comprar ${esc(m.nome)} por ${fmtF(m.custo)} F$"`, m.custo, fat) });
      }
      // as 3 próximas que ainda não liberaram, pra saber o que vem
      for (const id of todas.filter(id => !K.melhoriaLiberada(c, id)).sort(ordem).slice(0, 3)) {
        const m = K.MELHORIAS[id];
        const falta = m.tipo === 'maq' ? `Libera com ${m.tem} ${K.MAQ[m.maq].nome.toLowerCase()}` : m.tipo === 'clique' ? `Libera com ${m.cliques.toLocaleString('pt-BR')} giros`
          : m.tipo === 'sete' ? `Libera com ${m.setes} vezes 7-7-7` : `Libera com ${m.eventos} eventos pegos`;
        html += linhaLoja({ arte: arteMelhoria(m, 40), nome: m.nome, texto: m.efeito, extra: `<p class="loja-dica-estado">${falta}</p>`, classe: ' bloqueado' });
      }
      if (!html) html = '<li class="ck-loja-vazio">Tudo comprado por enquanto. Compre mais máquinas pra liberar mais.</li>';
    } else if (aba === 'predioF') {
      faixa += '<span class="ck-faixa-dica">Cada andar abre com visual próprio, libera 3 jogos novos e pode ser decorado e arrumado à parte.</span></div>';
      const prox = K.proximoAndar(c);
      for (const a of [...K.ANDARES].reverse()) {
        const aberto = K.andarAberto(c, a.id), n = nNoAndar(e, a.id), libera = liberaDo(a);
        const lug = liberaDo(a).map(id => ctx.lugar[id]).filter(v => v != null);
        html += linhaLoja({
          arte: `<span class="ck-andar-arte${a.vip ? ' vip' : ''}" data-andar="${a.id}"><span class="ck-sigla">${a.sigla}</span></span>`,
          nome: `${a.nome} — ${a.tema}`, selo: aberto ? 'Aberto' : '', classe: aberto ? '' : a === prox ? '' : ' bloqueado',
          texto: aberto ? `${n} ${n === 1 ? 'mesa' : 'mesas'} · arrumação ${bonusPct(lug.length ? lug.reduce((s, v) => s + v, 0) / lug.length : 0)}` : libera.length ? `Libera ${listaNomes(libera)}` : 'O andar de entrada',
          botoes: aberto ? `<button type="button" class="cassino-botao pequeno" data-ck-andar-ir="${a.id}">Ir pra lá</button>`
            : a === prox ? botaoF(`data-ck-andar aria-label="Abrir o ${esc(a.nome)} por ${fmtF(a.custo)} F$"`, a.custo, fat, 'Abrir') : '<span class="loja-dica-estado">Abra o de baixo antes</span>',
        });
      }
    } else if (aba === 'conquistasF') {
      const feitas = Object.keys(c.conq || {}).length;
      const bonus = Math.round(feitas * K.CONQ_BONUS * 100);
      const est = K.estrelasFaturamento(c);
      faixa += `<span><b>${feitas} de ${TOTAL_CONQ}</b> conquistas (+${bonus}% F$/s)</span>`
        + `<span class="ck-faixa-dica">Multiplicador geral: <b>×${geral.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b> (${detalheMult(c, ctx)}).</span></div>`;
      // Cartão de progresso das ★ extras de faturamento na temporada + estatísticas rápidas
      const marcosEst = K.ESTRELAS_FATURAMENTO.map((v, i) => `<span class="ck-est-marco${c.total >= v ? ' ok' : ''}">★${i + 1} · ${fmtF(v)}</span>`).join('');
      html += `<li class="ck-conq-resumo">`
        + `<div class="ck-conq-topo"><strong>Estrelas de faturamento na temporada: ★ ${est} de ${K.ESTRELAS_FATURAMENTO.length}</strong>`
        + `<small>Faturado na temporada: <b>${fmtF(c.total)} F$</b> · ${(c.stats.giros || 0).toLocaleString('pt-BR')} giros · ${(c.stats.setes || 0).toLocaleString('pt-BR')}× 7-7-7 · ${(c.stats.eventos || 0).toLocaleString('pt-BR')} eventos · ${(c.stats.cambios || 0).toLocaleString('pt-BR')} câmbios</small></div>`
        + `<div class="ck-est-lista">${marcosEst}</div>`
        + `</li>`;
      for (const cat of K.CONQ_CATS) {
        const itens = Object.entries(K.CONQUISTAS).filter(([, q]) => q.cat === cat.id);
        const nCat = itens.filter(([id]) => c.conq[id]).length;
        html += `<li class="loja-grupo">${esc(cat.nome)} · ${nCat}/${itens.length}</li>`;
        for (const [id, q] of itens) {
          const ok = Boolean(c.conq[id]);
          const icone = id.startsWith('andar_') ? `<span class="ck-andar-arte${id === 'andar_vip' ? ' vip' : ''}" data-andar="${id.slice(6)}"><span class="ck-sigla">${K.ANDAR[id.slice(6)]?.sigla || '?'}</span></span>`
            : id.includes('_') ? sprite(id.split('_')[0], 34)
            : id.startsWith('sete') ? `<img class="ck-px" src="${simbolo('sete')}" width="34" height="34" alt="" draggable="false">`
            : id.startsWith('clique') ? sprite('dedo', 34)
            : id.startsWith('baleia') ? sprite('baleia', 34)
            : id.startsWith('fiscal') ? sprite('fiscal', 34)
            : id === 'gerentes' ? sprite('gerente', 34)
            : ok ? sprite('trofeu', 34) : sprite('fs', 34);
          html += linhaLoja({
            arte: icone, nome: q.nome, texto: q.desc,
            selo: ok ? '+1% F$' : '',
            classe: ok ? ' concluido ck-conq-ok' : ' bloqueado',
            botoes: ok ? '<span class="ck-sup-ok">Feita ✓</span>' : '<span class="loja-dica-estado">Pendente</span>',
          });
        }
      }
    } else if (aba === 'cambio') {
      const dia = R.diaDe(t);
      const n = K.comprasHoje(c, dia), preco = K.precoCambio(n), coins = K.coinsCambio(n, ctx.famaTotal || 0);
      faixa += `<span class="ck-faixa-dica">Troca F$ por coins da carteira. Cada pacote do dia custa ${String(K.CAMBIO.cresce).replace('.', ',')}× o anterior e dá mais coins; o preço volta ao começo todo dia${ctx.famaTotal ? ` · fama: +${Math.round(ctx.famaTotal * K.CAMBIO.famaPorNivel * 100)}% coins` : ''}.</span></div>`;
      html += linhaLoja({
        arte: `<span class="ck-cambio-arte">${FS(22)}${ICONE_TROCA}<img class="loja-coin" src="fichas/roxa-1.png" alt="" draggable="false"></span>`,
        nome: `Pacote ${n + 1} de hoje`, selo: n ? `${n} trocado${n > 1 ? 's' : ''} hoje` : '',
        texto: `${fmtF(preco)} F$ → <b>${coins.toLocaleString('pt-BR')} coins</b>. O próximo: ${fmtF(K.precoCambio(n + 1))} F$ → ${K.coinsCambio(n + 1, ctx.famaTotal || 0).toLocaleString('pt-BR')} coins.`,
        botoes: botaoF('data-ck-cambio aria-label="Trocar"', preco, fat, 'Trocar'),
        classe: ' ck-cambio',
      });
      html += `<li class="ck-loja-nota">Na temporada: ${(c.stats.coinsCambio || 0).toLocaleString('pt-BR')} coins pelo câmbio.</li>`;
    }
    return { faixa, html };
  }

  // O contador, os eventos e a renda passiva andam entre os desenhos.
  let ultGanho = 0;
  function quadro(ms) {
    if (visivel() && estado()?.clicker) {
      desenharContador();
      if (ms - ultGanho > 1000) { ultGanho = ms; soltarGanho(); }
    }
    requestAnimationFrame(quadro);
  }
  requestAnimationFrame(quadro);

  return { desenhar, loja, aoClicar, previaLugar, fatAgora: () => { const e = estado(); return e?.clicker ? fatAgora(e, agora()) : 0; } };
}
