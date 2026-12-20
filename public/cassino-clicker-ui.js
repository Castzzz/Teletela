// Tela do cassino clicker (temporada 2). Regras em cassino-clicker.js; aqui só desenha e manda
// as ações. O salão é o de sempre (cassino.js desenha a sala do andar escolhido). Este módulo põe:
//  - no painel da direita: o placar de fichas do cassino (F$), a máquina da alavanca e as compras;
//  - em cima do salão: o elevador, a placa do andar, os eventos e o F$ saindo das máquinas;
//  - no editor do salão: as máquinas guardadas pra pôr ou tirar do andar;
//  - na Loja: as abas em F$ (máquinas, melhorias, prédio) e o câmbio.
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
const ICONE_PREDIO = '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V5l8-3 8 3v16"/><path d="M9 21v-4h6v4"/><path d="M8 8h2M14 8h2M8 12h2M14 12h2"/></svg>';
const ICONE_TROCA = '<svg class="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h13l-4-4"/><path d="M17 17H4l4 4"/></svg>';
const ARTE_EVENTO = {
  baleia: () => sprite('baleia', 44), chuva: () => sprite('fs', 40), fiscal: () => sprite('fiscal', 40),
  jackpot: () => `<img src="${simbolo('sete')}" width="40" height="40" alt="" draggable="false">`,
};
const arteMelhoria = (m, tam) => m.tipo === 'maq' ? sprite(m.maq, tam)
  : m.tipo === 'sete' ? `<img class="ck-px" src="${simbolo('sete')}" width="${tam}" height="${tam}" alt="" draggable="false">`
  : sprite(m.tipo === 'clique' ? 'dedo' : 'trevo', tam);

// Abas da Loja em F$ (as em coins continuam no cassino.js). "moeda" pinta a aba.
export const ABAS_F = [
  { id: 'maquinas', nome: 'Máquinas', moeda: 'f' },
  { id: 'melhoriasF', nome: 'Melhorias', moeda: 'f' },
  { id: 'predioF', nome: 'Prédio', moeda: 'f' },
  { id: 'cambio', nome: 'Câmbio', moeda: 'troca' },
];
// Uma linha da Loja (mais compacta que os cartões antigos: arte, texto e botões na mesma linha).
export function linhaLoja({ arte, nome, texto = '', extra = '', selo = '', botoes = '', classe = '' }) {
  return `<li class="loja-linha${classe}"><div class="loja-linha-arte">${arte}</div>`
    + `<div class="loja-linha-info"><strong>${nome}${selo ? ` <span class="loja-linha-selo">${selo}</span>` : ''}</strong>`
    + `${texto ? `<p>${texto}</p>` : ''}${extra}</div><div class="loja-linha-acoes">${botoes}</div></li>`;
}
// Que máquinas cada andar libera (texto da loja e do elevador).
const liberaDo = a => K.IDS.filter(id => a.vip ? K.MAQ[id].vip : K.MAQ[id].libera === K.ANDARES.indexOf(a));
const listaNomes = ids => ids.map(id => K.MAQ[id].nome).join(ids.length > 2 ? ', ' : ' e ').replace(/, ([^,]*)$/, ' e $1');

export function criarClickerUI({ painel, cenaEl, estado, agora, acao, showToast, voar, tocar, teste, visivel, editando, abrirLoja, andar, irAndar }) {
  // cliques ainda não mandados e os que estão a caminho (somam no contador até a resposta chegar)
  let pend = 0, pendValor = 0, enviando = 0, enviandoN = 0, timerLote = 0, sementeVista = null;
  let qtd = 1; // 1, 10, 100 ou 'max' nas compras do painel
  const recentes = [];
  const cache = new WeakMap();
  const por = (alvo, html) => { if (alvo && cache.get(alvo) !== html) { alvo.innerHTML = html; cache.set(alvo, html); } };

  painel.innerHTML = `
    <div class="ck-placar" aria-live="off">
      <span class="ck-placar-rotulo">Fichas do cassino <span class="ck-ajuda" tabindex="0" title="F$ é a moeda do cassino: as máquinas faturam sozinhas e a alavanca soma na hora. Use pra comprar máquinas, andares e melhorias, ou troque por coins no Câmbio.">?</span></span>
      <span class="ck-placar-valor">${FS(28)}<b class="ck-fat">0</b></span>
      <span class="ck-fps"></span>
      <div class="ck-buff" hidden></div>
    </div>
    <button type="button" class="ck-slot">
      <span class="ck-slot-topo" aria-hidden="true"><i></i><b>7·7·7</b><i></i></span>
      <span class="ck-slot-janela" aria-hidden="true">${['cereja', 'sete', 'sino'].map(s => `<span class="ck-rolo"><img src="${simbolo(s)}" alt="" draggable="false"></span>`).join('')}</span>
      <span class="ck-slot-valor"></span>
      <span class="ck-slot-bandeja" aria-hidden="true"></span>
      <span class="ck-slot-alavanca" aria-hidden="true"><i></i></span>
      <img class="ck-slot-win" src="cassino/clicker/banner_win.png" alt="" draggable="false" hidden>
    </button>
    <p class="ck-slot-dica"></p>
    <div class="ck-compras"></div>
    <button type="button" class="cassino-botao pequeno ouro ck-teste" data-ck-teste hidden>+F$ (teste)</button>`;
  const camada = document.createElement('div');
  camada.className = 'ck-camada';
  camada.innerHTML = `
    <nav class="ck-elevador" aria-label="Elevador: andares do cassino"><span class="ck-elevador-titulo">Andar</span><ol class="ck-pisos"></ol></nav>
    <p class="ck-placa-andar"></p>
    <div class="ck-guardadas" hidden></div>
    <div class="ck-eventos"></div>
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
  // F$ que dá pra gastar (o que está a caminho do servidor ainda não chegou lá).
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
    rolos.forEach((rolo, i) => {
      const img = rolo.firstElementChild;
      rolo.classList.remove('gira'); void rolo.offsetWidth; rolo.classList.add('gira');
      clearTimeout(rolo._t1); clearTimeout(rolo._t2);
      rolo._t1 = setTimeout(() => { img.src = simbolo(simbolos[i]); }, 50 + i * 55);
      // tira a classe por tempo, não por animationend: com a janela escondida a animação não anda
      rolo._t2 = setTimeout(() => rolo.classList.remove('gira'), 260 + i * 55);
      som.parar(i);
    });
  }
  function mostrarWin() {
    const win = $('.ck-slot-win');
    win.hidden = false; win.classList.remove('mostra'); void win.offsetWidth; win.classList.add('mostra');
    slot.classList.remove('premio'); void slot.offsetWidth; slot.classList.add('premio');
    clearTimeout(win._t); win._t = setTimeout(() => { win.hidden = true; slot.classList.remove('premio'); }, 1200);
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
    const antes = estado().clicker.maq[id] || 0;
    const r = await acao('clicker', { op: 'comprar', id, qtd: q });
    if (!r) return;
    som.comprar();
    const c = estado().clicker;
    if (!antes) showToast(`${K.MAQ[id].nome} chegou! ${r.postas ? 'Já está no salão.' : 'Ficou guardada: ponha num andar em Editar salão.'}`, 'success', 3500);
    else if (r.marco) showToast(`${K.MAQ[id].nome} chegou a ${c.maq[id]}: rende o dobro!`, 'success', 3500);
    else if (r.qtd > (r.postas || 0)) showToast(`${r.qtd - (r.postas || 0)} ${K.MAQ[id].nome.toLowerCase()} ficou guardada (andar cheio). Amplie o salão ou abra outro andar.`, 'info', 3500);
    if (r.novas?.length) avisarConquistas(r.novas);
    desenhar();
  }
  async function comprarAndar() {
    await esvaziarCliques();
    const r = await acao('clicker', { op: 'andar' });
    if (!r) return;
    som.andar();
    const a = K.ANDAR[r.andar];
    showToast(`${a.nome} aberto! Libera ${listaNomes(liberaDo(a))}.`, 'success', 4500);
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
    const msg = r.tipo === 'baleia' ? 'Baleia VIP! Tudo rende ×7 por um tempo.'
      : r.tipo === 'jackpot' ? 'Jackpot! A alavanca vale ×77 por 13 s.'
      : r.tipo === 'chuva' ? `Chuva de fichas: +${fmtF(r.valor)} F$.`
      : r.jeitinho ? `O fiscal deu um jeitinho: +${fmtF(r.valor)} F$.`
      : `O fiscal da Receita levou ${fmtF(r.perdeu)} F$.`;
    showToast(msg, r.tipo === 'fiscal' && !r.jeitinho ? 'error' : 'success', 4000);
    if (r.valor) voar(`+${fmtF(r.valor)} F$`, ev.clientX, ev.clientY);
    if (r.tipo === 'fiscal' && !r.jeitinho) tocar.tom([[330, 0], [247, .12]], { onda: 'sawtooth', dura: .22, volume: .03 });
    else som.sete();
    if (r.novas?.length) avisarConquistas(r.novas);
    desenhar();
  }
  async function colocar(tipo, delta) {
    const r = await acao('colocar', { andar: andar(), tipo, delta });
    if (!r) return;
    tocar(delta > 0 ? 'ficha-1' : 'ficha-2', 0, .3);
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
    if (d.ckComprar) { if (travado) semF(); else comprar(d.ckComprar, d.ckQtd === 'max' ? 'max' : Number(d.ckQtd || 1)); return true; }
    if (d.ckAndar != null) { if (travado) semF(); else comprarAndar(); return true; }
    if (d.ckMel) { if (travado) semF(); else simples('melhoria', d.ckMel, `${K.MELHORIAS[d.ckMel].nome}: ${K.MELHORIAS[d.ckMel].efeito.toLowerCase()}.`); return true; }
    if (d.ckGer) { if (travado) semF(); else simples('gerente', d.ckGer, `${K.MAQ[d.ckGer].nome} tem supervisor: rende mesmo com você fora.`); return true; }
    if (d.ckCambio != null) { if (travado) semF(); else cambio(); return true; }
    if (d.ckEvento) { pegarEvento(Number(d.ckEvento), ev); return true; }
    if (d.ckColocar) { if (!travado) colocar(d.ckColocar, Number(d.ckDelta)); return true; }
    if (d.ckLoja) { abrirLoja(d.ckLoja); return true; }
    if (d.ckTeste != null) { acao('injetarTeste', { tipo: 'fat' }).then(() => desenhar()); return true; }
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
      por(buff, b.tipo === 'baleia' ? `${sprite('baleia', 22)}<span>Baleia VIP: tudo <b>×${b.mult}</b> · ${s} s</span>`
        : `<img src="${simbolo('sete')}" width="22" height="22" alt=""><span>Jackpot: alavanca <b>×${b.mult}</b> · ${s} s</span>`);
    }
    painel.classList.toggle('ck-com-baleia', b?.tipo === 'baleia');
    painel.classList.toggle('ck-com-jackpot', b?.tipo === 'jackpot');
  }

  function desenharEventos() {
    const e = estado();
    if (!e?.clicker) return;
    por($('.ck-eventos'), K.eventosEm(e.clicker, agora()).map(ev => {
      const x = 22 + ev.lugar * 56, y = 28 + ((ev.id * 37) % 44);
      return `<button type="button" class="ck-evento ck-ev-${ev.tipo}" data-ck-evento="${ev.id}" style="left:${x}%;top:${y}%" aria-label="${K.EVENTOS[ev.tipo].nome}: clique pra pegar" title="${K.EVENTOS[ev.tipo].nome}">${ARTE_EVENTO[ev.tipo]()}</button>`;
    }).join(''));
  }

  const nNoAndar = (e, id) => {
    const q = id === 'terreo' ? e.maquinas : e.andaresMaq?.[id] || {};
    return K.IDS.reduce((s, t) => s + (q[t] || 0), 0);
  };
  function htmlElevador(e, c, fat) {
    const prox = K.proximoAndar(c), atual = andar();
    return [...K.ANDARES].reverse().map(a => {
      const aberto = K.andarAberto(c, a.id);
      if (!aberto && a !== prox) {
        return `<li><button type="button" class="ck-piso fechado" disabled title="${esc(a.nome)}: abre depois" aria-label="${esc(a.nome)}, ainda fechado"><span class="ck-sigla">${a.sigla}</span></button></li>`;
      }
      if (!aberto) {
        const pode = a.custo <= fat;
        const dica = `${a.nome}: à venda por ${fmtF(a.custo)} F$ (libera ${listaNomes(liberaDo(a))})`;
        return `<li><button type="button" class="ck-piso proximo${pode ? ' pode' : ''}" data-ck-loja="predioF" title="${esc(dica)}" aria-label="${esc(dica)}"><span class="ck-sigla">${a.sigla}</span><small>${pode ? 'Abrir' : fmtF(a.custo)}</small></button></li>`;
      }
      const n = nNoAndar(e, a.id), dica = `${a.nome}: ${n} ${n === 1 ? 'máquina' : 'máquinas'}`;
      return `<li><button type="button" class="ck-piso${a.vip ? ' vip' : ''}" data-ck-andar-ir="${a.id}" aria-pressed="${a.id === atual}" title="${esc(dica)}" aria-label="${esc(dica)}"><span class="ck-sigla">${a.sigla}</span><small>${n}</small></button></li>`;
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

  // Compras no painel: as máquinas liberadas, a próxima trancada (de surpresa) e o próximo andar.
  function htmlCompras(e, c, fat) {
    const ctx = ctxDe(e), geral = K.multGeral(c, ctx);
    const seletor = [1, 10, 100, 'max'].map(q => `<button type="button" class="ck-qtd" data-ck-qtd="${q}" aria-pressed="${q === qtd}">${q === 'max' ? 'Máx' : `×${q}`}</button>`).join('');
    let h = `<div class="ck-compras-cab"><span>Comprar</span><span class="ck-qtds" role="group" aria-label="Quantas comprar">${seletor}</span></div>`;
    const liberadas = K.IDS.filter(id => K.maqLiberada(c, id));
    for (const id of liberadas) {
      const n = c.maq[id] || 0, { prox, pct } = marcoInfo(n), g = R.guardadas(e, id);
      const rende = n ? `${fmtF(K.fpsMaquina(c, id, ctx, geral))} F$/s` : `cada uma ${fmtF(K.MAQ[id].fps * K.multMaquina(c, id, ctx) * geral)} F$/s`;
      h += `<div class="ck-compra${n ? '' : ' nova'}">${sprite(id, 30)}`
        + `<span class="ck-compra-nome"><b>${esc(K.MAQ[id].nome)}</b><small>${n ? `<span class="ck-qtd-tem">${n.toLocaleString('pt-BR')}</span> · ` : ''}${rende}${g ? ` · <span class="ck-guardada" title="Compradas e guardadas: ponha num andar em Editar salão">${g} guardada${g > 1 ? 's' : ''}</span>` : ''}</small></span>`
        + botaoCompra(c, id, fat)
        + (n ? `<span class="ck-marco" title="${prox ? `Com ${prox} rende o dobro` : 'Todos os marcos'}"><i style="width:${pct}%"></i></span>` : '')
        + '</div>';
    }
    const trancada = K.IDS.find(id => !K.maqLiberada(c, id));
    const a = K.proximoAndar(c);
    if (a) {
      const pode = a.custo <= fat;
      h += `<div class="ck-compra ck-compra-andar">${sprite(trancada || 'cadeado', 30)}`
        + `<span class="ck-compra-nome"><b>${esc(a.nome)}</b><small>Libera ${esc(listaNomes(liberaDo(a)))}</small></span>`
        + `<button type="button" class="cassino-preco ck-preco${pode ? ' pode' : ''}" data-ck-andar ${pode ? '' : 'aria-disabled="true"'} aria-label="Abrir o ${esc(a.nome)} por ${fmtF(a.custo)} F$"><span class="ck-preco-q">Abrir</span><span class="ck-preco-v">${FS(13)}${fmtF(a.custo)}</span></button></div>`;
    }
    const prontas = Object.keys(K.MELHORIAS).filter(id => !c.mel[id] && K.melhoriaLiberada(c, id) && K.MELHORIAS[id].custo <= fat).length;
    h += `<div class="ck-compras-pe"><button type="button" class="ck-link${prontas ? ' chama' : ''}" data-ck-loja="melhoriasF">${prontas ? `${prontas} ${prontas > 1 ? 'melhorias prontas' : 'melhoria pronta'}` : 'Melhorias'}</button>`
      + `<button type="button" class="ck-link" data-ck-loja="cambio">${ICONE_TROCA}Câmbio</button></div>`;
    return h;
  }

  // Editor do salão: o que dá pra pôr ou tirar neste andar.
  function htmlGuardadas(e, c) {
    const aqui = andar(), q = aqui === 'terreo' ? e.maquinas : e.andaresMaq?.[aqui] || {};
    const tipos = K.IDS.filter(id => (c.maq[id] || 0) > 0 && K.cabeNoAndar(id, aqui));
    if (!tipos.length) return `<p class="ck-guardadas-vazio">${K.ANDAR[aqui]?.vip ? 'A Sala VIP só recebe mesas VIP. Compre uma na Loja.' : 'Compre máquinas pra arrumar aqui.'}</p>`;
    const v = aqui === 'terreo' ? e : R.vistaAndar(e, aqui), cheio = R.usados(v) >= R.lugares(e);
    return `<p class="ck-guardadas-titulo">Máquinas no ${esc(nomeAndar(aqui))} <small>${R.usados(v)} de ${R.lugares(e)} lugares</small></p><ul>`
      + tipos.map(id => {
        const n = q[id] || 0, g = R.guardadas(e, id);
        return `<li>${sprite(id, 24)}<span><b>${esc(K.MAQ[id].nome)}</b><small>${n} aqui · ${g} guardada${g === 1 ? '' : 's'}</small></span>`
          + `<button type="button" class="ck-mais" data-ck-colocar="${id}" data-ck-delta="-1" ${n ? '' : 'aria-disabled="true"'} aria-label="Guardar um ${esc(K.MAQ[id].nome)}" title="Guardar uma">−</button>`
          + `<button type="button" class="ck-mais" data-ck-colocar="${id}" data-ck-delta="1" ${g && !cheio ? '' : 'aria-disabled="true"'} aria-label="Pôr um ${esc(K.MAQ[id].nome)} aqui" title="${cheio ? 'Andar cheio: amplie o salão' : g ? 'Pôr uma aqui' : 'Nenhuma guardada'}">+</button></li>`;
      }).join('') + '</ul>';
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
    $('.ck-fps').innerHTML = `<b>${fmtF(K.fpsAgora(c, ctx, t))}</b> F$/s faturando sozinho`;
    const vc = K.valorClique(c, ctx, t);
    slot.setAttribute('aria-label', `Puxar a alavanca: +${fmtF(vc)} F$ por giro, 7-7-7 vale ${K.mult777(c)}×`);
    $('.ck-slot-valor').textContent = `+${fmtF(vc)} F$`;
    por($('.ck-slot-dica'), `Clique na máquina pra girar. <b>7-7-7</b> (${Math.round(K.chance777(c) * 100)}%) vale <b>${K.mult777(c)}×</b>.`);
    por($('.ck-compras'), htmlCompras(e, c, fat));
    por($('.ck-pisos'), htmlElevador(e, c, fat));
    const aqui = K.ANDAR[andar()] || K.ANDAR.terreo;
    por($('.ck-placa-andar'), `<span class="ck-sigla">${aqui.sigla}</span>${esc(aqui.nome)}`);
    $('.ck-placa-andar').hidden = editando();
    const guard = $('.ck-guardadas');
    guard.hidden = !editando();
    if (editando()) por(guard, htmlGuardadas(e, c));
    $('.ck-teste').hidden = !teste();
    desenharEventos();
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
      faixa += '<span class="ck-faixa-dica">Toda máquina comprada fatura, mesmo guardada. O supervisor faz ela faturar com você fora (sem ele, para 2 h depois que você sai).</span></div>';
      // as trancadas: só as do próximo andar aparecem (de surpresa); o resto vira uma linha só
      const prox = K.proximoAndar(c), doProx = prox ? liberaDo(prox) : [];
      const escondidas = K.IDS.filter(id => !K.maqLiberada(c, id) && !doProx.includes(id)).length;
      for (const id of K.IDS) {
        const m = K.MAQ[id], n = c.maq[id] || 0, lib = K.maqLiberada(c, id);
        if (!lib) {
          if (doProx.includes(id)) html += linhaLoja({ arte: sprite('cadeado', 40), nome: m.vip ? 'Mesa VIP' : '???', classe: ' bloqueado',
            texto: `Abre com o ${prox.nome} (${fmtF(prox.custo)} F$, na aba Prédio)` });
          continue;
        }
        const { prox: proxMarco } = marcoInfo(n), sup = c.ger[id], custoSup = K.custoGerente(id);
        const supBtn = !n ? '' : sup ? '<span class="ck-sup-ok" title="Tem supervisor: fatura mesmo com você fora">Supervisor ✓</span>'
          : botaoF(`data-ck-ger="${id}" aria-label="Contratar supervisor pro ${esc(m.nome)} por ${fmtF(custoSup)} F$" title="Supervisor: fatura mesmo com você fora"`, custoSup, fat, 'Supervisor');
        html += linhaLoja({
          arte: sprite(id, 44), nome: m.nome, selo: n ? n.toLocaleString('pt-BR') : 'Nova',
          texto: n ? `${fmtF(K.fpsMaquina(c, id, ctx, geral))} F$/s no total · ${fmtF(m.fps * K.multMaquina(c, id, ctx) * geral)} cada${proxMarco ? ` · com ${proxMarco} rende o dobro` : ''}`
            : `Cada uma fatura ${fmtF(m.fps * K.multMaquina(c, id, ctx) * geral)} F$/s${m.vip ? ' · só na Sala VIP' : ''}`,
          botoes: [1, 10, 100].map(q => botaoCompra(c, id, fat, q, ' pequeno')).join('') + botaoCompra(c, id, fat, 'max', ' pequeno') + supBtn,
          classe: ' larga',
        });
      }
      if (escondidas) html += `<li class="ck-loja-nota">E mais ${escondidas} ${escondidas > 1 ? 'máquinas' : 'máquina'} nos andares de cima.</li>`;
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
      faixa += '<span class="ck-faixa-dica">Cada andar libera máquinas novas e tem os próprios lugares e decoração. Arrume do jeito que quiser em Editar salão; a Sala VIP só recebe mesas VIP.</span></div>';
      const prox = K.proximoAndar(c);
      for (const a of [...K.ANDARES].reverse()) {
        const aberto = K.andarAberto(c, a.id), n = nNoAndar(e, a.id), libera = liberaDo(a);
        const vista = aberto && a.id !== 'terreo' ? R.vistaAndar(e, a.id) : e;
        html += linhaLoja({
          arte: `<span class="ck-andar-arte${a.vip ? ' vip' : ''}"><span class="ck-sigla">${a.sigla}</span></span>`,
          nome: a.nome, selo: aberto ? 'Aberto' : '', classe: aberto ? '' : a === prox ? '' : ' bloqueado',
          texto: aberto ? `${n} ${n === 1 ? 'máquina' : 'máquinas'} · ${R.usados(vista)} de ${R.lugares(e)} lugares` : libera.length ? `Libera ${listaNomes(libera)}` : 'O andar de entrada',
          botoes: aberto ? `<button type="button" class="cassino-botao pequeno" data-ck-andar-ir="${a.id}">Ir pra lá</button>`
            : a === prox ? botaoF(`data-ck-andar aria-label="Abrir o ${esc(a.nome)} por ${fmtF(a.custo)} F$"`, a.custo, fat, 'Abrir') : '<span class="loja-dica-estado">Abra o de baixo antes</span>',
        });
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
  let ultEv = 0, ultGanho = 0;
  function quadro(ms) {
    if (visivel() && estado()?.clicker) {
      desenharContador();
      if (ms - ultEv > 250) { ultEv = ms; desenharEventos(); }
      if (ms - ultGanho > 1000) { ultGanho = ms; soltarGanho(); }
    }
    requestAnimationFrame(quadro);
  }
  requestAnimationFrame(quadro);

  return { desenhar, loja, aoClicar, fatAgora: () => { const e = estado(); return e?.clicker ? fatAgora(e, agora()) : 0; } };
}
