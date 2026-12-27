// Menu lateral da fazenda (opcional): o mesmo lugar do painel do cassino, com cara de roça. Só mostra e
// chama as ações que já existem na cena (os cliques caem no ouvinte do cassino.js pelos data-*); nenhuma
// regra mora aqui. Cada parte se redesenha sozinha, senão o boneco da cena recomeçava a cada segundo.
import * as R from './cassino-regras.js';

const BICHO_DO_CERCADO = { galinheiro: 'galinha', curral: 'vaca', apiario: 'abelha', chiqueiro: 'porco' };
const PARTES = ['placar', 'cena', 'placa', 'marco', 'producao', 'pedidos', 'estoque', 'pe'];

export function criarPainelFazenda({ el, por, esc, fmt, fmtTempo, iconeItem, icones, npcBalcaoDe }) {
  el.innerHTML = PARTES.map(p => `<div class="fz-${p}"></div>`).join('');
  const parte = Object.fromEntries(PARTES.map(p => [p, el.querySelector('.fz-' + p)]));

  const barra = (pct, cls = '') => `<span class="fz-barra${cls}"><i style="width:${Math.max(0, Math.min(100, Math.round(pct / 4) * 4))}%"></i></span>`;
  const mini = k => `<span class="fz-ic" style="${iconeItem(k)}"></span>`;

  // O que cada construção está fazendo agora: { ic, nome, texto, pct, botao, pronto }
  function linhas(x, t) {
    const l = [], tem = tipo => x.fazendaLayout?.[tipo]?.length;
    const cant = x.canteiros || [], vazios = cant.filter(c => !c).length;
    const faltas = cant.filter(Boolean).map(c => ({ c, dur: R.tempoCultura(x, c.cultura, t) })).map(q => ({ ...q, falta: q.c.plantado + q.dur - t }));
    const prontos = faltas.filter(q => q.falta <= 0).length, prox = faltas.filter(q => q.falta > 0).sort((a, b) => a.falta - b.falta)[0];
    l.push({ ic: iconeItem((prox || faltas[0])?.c.cultura || 'trigo'), nome: 'Canteiros', conta: cant.length, pronto: prontos, vez: 'colher',
      texto: prontos ? `${prontos} no ponto` : prox ? `${R.CULTURAS[prox.c.cultura].nome} em ${fmtTempo(prox.falta)}` : 'Tudo vazio',
      extra: vazios ? `${vazios} ${vazios > 1 ? 'vazios' : 'vazio'}` : '',
      pct: prontos ? 100 : prox ? (1 - prox.falta / prox.dur) * 100 : 0,
      botao: prontos ? { txt: 'Colher', attr: 'data-roca="colher"', cls: 'verde' } : vazios ? { txt: 'Plantar', attr: 'data-roca="plantar"', cls: 'madeira' } : null });
    for (const [tipo, bicho] of Object.entries(BICHO_DO_CERCADO)) {
      const lista = x.bichos?.[bicho] || [];
      if (!tem(tipo) || !lista.length) continue;
      const b = R.BICHOS[bicho], dur = R.tempoBicho(x, bicho, t), da = R.ITENS[b.da].nome;
      const bons = lista.filter(a => R.bichoPronto(a, bicho, t, x)).length, fome = lista.filter(a => a.comeu == null).length;
      const comendo = lista.filter(a => a.comeu != null).map(a => a.comeu + dur - t).filter(f => f > 0), falta = Math.min(...comendo);
      const racao = R.quanto(x, 'racao') >= b.come;
      l.push({ ic: icones[tipo], cls: 'bicho', nome: R.PECAS_FAZENDA[tipo].nome, conta: lista.length, pronto: bons, vez: 'recolher', abre: tipo,
        texto: bons ? `${da} no ponto` : comendo.length ? `${da} em ${fmtTempo(falta)}` : racao ? 'Com fome' : 'Sem ração (faça no moinho)',
        extra: fome && (bons || comendo.length) ? `${fome} com fome` : '',
        pct: bons ? 100 : comendo.length ? (1 - falta / dur) * 100 : 0,
        botao: bons ? { txt: 'Recolher', attr: `data-acao-rapida="recolher-bicho:${bicho}"`, cls: 'verde' }
          : fome && racao ? { txt: 'Dar ração', attr: `data-acao-rapida="alimentar-bicho:${bicho}"`, cls: 'madeira' } : null });
    }
    if (tem('pomar') && x.arvores?.length) {
      const arv = x.arvores, boas = arv.filter(a => R.arvorePronta(a, t)).length, murchas = arv.filter(a => a.murcha).length;
      const prox = arv.filter(a => !a.murcha && a.pronto > t).sort((a, b) => a.pronto - b.pronto)[0];
      l.push({ ic: icones.pomar, nome: 'Pomar', conta: arv.length, pronto: boas, vez: 'colher', abre: 'pomar',
        texto: boas ? `${boas} no ponto` : prox ? `${R.CULTURAS[R.ARVORES[prox.tipo].cultura].nome} em ${fmtTempo(prox.pronto - t)}` : 'Tudo murcho',
        extra: murchas ? `${murchas} ${murchas > 1 ? 'murchas' : 'murcha'}` : '',
        pct: boas ? 100 : prox ? (1 - (prox.pronto - t) / R.ARVORES[prox.tipo].tempo) * 100 : 0,
        botao: boas ? { txt: 'Colher', attr: 'data-acao-rapida="colher-pomar"', cls: 'verde' } : null });
    }
    for (const id of Object.keys(R.FABRICAS)) {
      const f = x.fabricas?.[id];
      if (!f || !tem(id)) continue;
      const bons = R.prontosFabrica(f, t), qtd = bons.reduce((n, p) => n + R.fazDe(x, p.receita), 0), cabe = R.filaDe(x, id);
      const roda = f.fila.filter(p => p.fim > t).sort((a, b) => a.fim - b.fim)[0], est = R.nivelMaestria(x, id);
      l.push({ ic: icones[id], nome: R.FABRICAS[id].nome, est, pronto: qtd, vez: 'recolher', abre: id,
        texto: qtd ? `${R.ITENS[bons[0].receita].nome} no ponto` : roda ? `${R.ITENS[roda.receita].nome} em ${fmtTempo(roda.fim - t)}` : 'Parada',
        conta: `${f.fila.length}/${cabe}`,
        pct: qtd ? 100 : roda ? (1 - (roda.fim - t) / R.tempoReceita(x, roda.receita, t)) * 100 : 0,
        botao: qtd ? { txt: 'Recolher', attr: `data-acao-rapida="recolher-fabrica:${id}"`, cls: 'verde' }
          : f.fila.length < cabe ? { txt: 'Produzir', attr: '', cls: 'madeira' } : null });
    }
    return l;
  }
  const botao = (l, b = l.botao) => `<button type="button" class="cassino-botao pequeno ${b.cls}" ${b.attr}${l.abre ? ` data-abrir-construcao="${l.abre}"` : ''} aria-label="${esc(`${b.txt}: ${l.nome}`)}">${b.txt}</button>`;
  const htmlLinha = l => `<li class="fz-linha${l.pronto ? ' pode' : ''}${l.texto === 'Parada' ? ' parada' : ''}">`
    + `<span class="fz-foto${l.cls ? ' ' + l.cls : ''}"${l.cls ? '' : ` style="${l.ic};background-size:${l.abre ? 'contain' : ''}"`}>${l.cls ? `<i style="${l.ic}"></i>` : ''}${l.pronto ? `<b>${fmt(l.pronto)}</b>` : ''}</span>`
    + `<span class="fz-nome">${l.abre ? `<button type="button" class="fz-abre" data-abrir-construcao="${l.abre}" title="Abrir ${esc(l.nome)}">${esc(l.nome)}</button>` : `<b>${esc(l.nome)}</b>`}`
    + `${l.conta ? ` <em${l.est != null ? ' title="Espaços ocupados"' : ''}>${l.conta}</em>` : ''}${l.est ? ` <em class="fz-est" title="Maestria">${'★'.repeat(l.est)}</em>` : ''}</span>`
    + `<small class="fz-texto">${esc(l.texto)}${l.extra ? ` <span>· ${esc(l.extra)}</span>` : ''}</small>`
    + `<span class="fz-acao">${l.botao ? botao(l) : ''}</span>${barra(l.pct, l.pronto ? ' cheia' : '')}</li>`;

  // A placa no pé da cena: uma coisa por vez, a que vale mais a pena agora.
  function daVez(x, t, l) {
    const boa = l.find(q => q.pronto);
    if (boa) return { titulo: `${boa.nome} no ponto`, texto: `${fmt(boa.pronto)} pra ${boa.vez}`, botao: botao(boa) };
    if (R.cargaCompleta(x.carga)) return { titulo: 'Carga completa', texto: 'O caminhão pode sair', botao: '<button type="button" class="cassino-botao pequeno verde" data-despachar-carga>Despachar</button>' };
    const i = (x.balcao || []).findIndex(p => p?.itens && p.ate > t && R.podeAtender(x, p));
    if (i >= 0) return { titulo: 'Freguês no balcão', texto: `${npcBalcaoDe(x.balcao[i]).nome} paga ${fmt(x.balcao[i].paga)}`, botao: `<button type="button" class="cassino-botao pequeno verde" data-atender="${i}">Atender</button>` };
    const falta = l.find(q => q.botao && q.botao.txt !== 'Produzir') || l.find(q => q.botao && q.texto === 'Parada');
    if (falta) return { titulo: falta.botao.txt === 'Plantar' ? 'Tem terra sobrando' : falta.botao.txt === 'Produzir' ? `${falta.nome} sem serviço` : `${falta.nome} com fome`, texto: falta.extra || falta.texto, botao: botao(falta) };
    return { titulo: 'Tudo em dia', texto: 'A roça está trabalhando', botao: '' };
  }

  // Cena: cresce com a fazenda de verdade (o moinho e as galinhas só aparecem depois de comprados).
  function htmlCena(x, estacao) {
    const VA = 'cassino-local/fazenda/', neve = n => estacao === 'inverno' ? `${VA}estacoes/${n}-neve.png` : `${VA}${n}.png`;
    const nGal = Math.min(2, x.bichos?.galinha?.length || 0);
    return `<div class="fz-palco" data-estacao="${estacao}" aria-hidden="true"><span class="fz-mata"></span>`
      + `<img class="fz-celeiro" src="${neve('celeiro')}" alt="" draggable="false">`
      + (x.fabricas?.moinho ? `<span class="fz-moinho"><img src="${neve('moinho')}" alt="" draggable="false"><i></i></span>` : `<img class="fz-feno" src="${neve('feno')}" alt="" draggable="false">`)
      + Array.from({ length: nGal }, (_, i) => `<i class="fz-galinha g${i}"></i>`).join('')
      + '<i class="fz-gente"></i><span class="fz-cerca"></span></div>';
  }

  function htmlPedidos(x, t) {
    const gente = (x.balcao || []).map((p, i) => ({ p, i })).filter(({ p }) => p?.itens && p.ate > t);
    let h = gente.map(({ p, i }) => {
      const npc = npcBalcaoDe(p), [c, li] = npc.sprite || [0, 0], pode = R.podeAtender(x, p);
      const itens = Object.entries(p.itens).map(([k, q]) => { const n = Math.floor(R.quanto(x, k)); return `<span class="fz-item${n >= q ? ' ok' : ''}" title="${esc(R.nomeDe(k))}: tem ${fmt(n)} de ${fmt(q)}">${mini(k)}${fmt(Math.min(n, q))}/${fmt(q)}</span>`; }).join('');
      return `<li class="fz-linha fz-fregues${pode ? ' pode' : ''}"><span class="fz-foto npc" style="background-color:${npc.cor}"><i style="background-image:url(cassino/npcs.png);background-size:600% 400%;background-position:${c / 5 * 100}% ${li / 3 * 100}%"></i></span>`
        + `<span class="fz-nome"><b>${esc(npc.nome)}</b> <em>+${fmt(p.paga)}</em></span><span class="fz-texto fz-itens">${itens}</span>`
        + `<span class="fz-acao">${pode ? `<button type="button" class="cassino-botao pequeno verde" data-atender="${i}" aria-label="Atender ${esc(npc.nome)} por ${fmt(p.paga)} coins">Atender</button>` : `<small>${fmtTempo(p.ate - t)}</small>`}</span></li>`;
    }).join('');
    const c = x.carga;
    if (c?.caixas) {
      const cheias = c.caixas.filter(q => q.cheia).length, da = c.caixas.filter(q => !q.cheia && R.quanto(x, q.item) >= q.qtd - 1e-9).length, ok = R.cargaCompleta(c);
      h += `<li class="fz-linha${ok || da ? ' pode' : ''}"><span class="fz-foto" style="background-image:url(cassino-local/fazenda/caixa-venda.png);background-size:contain">${da ? `<b>${da}</b>` : ''}</span>`
        + `<span class="fz-nome"><b>Carga</b> <em>${cheias}/${c.caixas.length}</em></span><small class="fz-texto">${ok ? 'Completa' : da ? `${da} ${da > 1 ? 'caixas prontas' : 'caixa pronta'} pra encher` : `Sai em ${fmtTempo(Math.max(0, c.vence - t))}`}</small>`
        + `<span class="fz-acao">${ok ? '<button type="button" class="cassino-botao pequeno verde" data-despachar-carga>Despachar</button>' : `<button type="button" class="cassino-botao pequeno ${da ? 'verde' : 'madeira'}" data-abrir-construcao="barraquinha" data-abrir-aba="encomendas">${da ? 'Encher' : 'Ver'}</button>`}</span>${barra(cheias / c.caixas.length * 100, ok ? ' cheia' : '')}</li>`;
    } else if (c?.volta > t) h += `<li class="fz-vazio">Próxima carga em ${fmtTempo(c.volta - t)}</li>`;
    return `<h3>Pedidos <button type="button" class="fz-ver" data-abrir-construcao="barraquinha" data-abrir-aba="balcao">Barraquinha</button></h3><ul>${h || '<li class="fz-vazio">Ninguém no balcão agora</li>'}</ul>`;
  }

  function htmlEstoque(x) {
    const vaga = (k, n, aba) => `<button type="button" class="fz-vaga" data-faz-estoque="${aba}" title="${esc(R.nomeDe(k))}: ${fmt(n)}" aria-label="${esc(R.nomeDe(k))}: ${fmt(n)}">${mini(k)}<b>${fmt(n)}</b></button>`;
    const grupo = (nome, aba, total, cap, itens) => `<div class="fz-grupo"><button type="button" class="fz-grupo-cab" data-faz-estoque="${aba}"><span>${nome}</span>${cap ? `<small${total >= cap - .5 ? ' class="cheio"' : ''}>${fmt(total)}/${fmt(cap)}</small>` : ''}</button>`
      + (cap ? barra(total / cap * 100, total >= cap - .5 ? ' lotada' : '') : '') + `<div class="fz-vagas">${itens || '<span class="fz-vazio">Vazio</span>'}</div></div>`;
    const lista = (de, aba) => Object.entries(de || {}).filter(([, n]) => n >= 1).sort((a, b) => b[1] - a[1]).map(([k, n]) => vaga(k, n, aba)).join('');
    return '<h3>Estoque</h3>' + grupo('Celeiro', 'colheita', Math.min(R.capacidadeCeleiro(x), Math.round(R.totalEstoque(x))), R.capacidadeCeleiro(x), lista(x.estoque, 'colheita'))
      + grupo('Despensa', 'despensa', R.totalDespensa(x), R.capacidadeDespensa(x), lista(x.despensa, 'despensa'))
      + grupo('Materiais', 'materiais', 0, 0, Object.keys(R.MATERIAIS).map(k => vaga(k, x.materiais?.[k] || 0, 'materiais')).join(''));
  }

  return {
    marco: parte.marco,
    desenhar(x, t, { saldo, taxa, estacao }) {
      const l = linhas(x, t), dia = R.bonusDoDia(t, x), turbo = (x.turboAte || 0) - t, ck = R.statusCheckin(x, t);
      por(parte.placar, `<div class="fz-lousa"><span class="fz-rotulo">Suas coins${dia ? `<small title="${esc(dia.desc)}">${esc(dia.titulo)}</small>` : ''}</span>`
        + `<span class="fz-saldo"><img src="fichas/roxa-1.png" alt="" draggable="false">${saldo == null ? '…' : fmt(saldo)}</span><span class="fz-taxa"><b>${fmt(taxa)}</b> por hora, do bar e da fazenda</span></div>`
        + (turbo > 0 ? `<p class="fz-turbo"><img src="cassino/adubo.png" alt="" draggable="false">Adubo turbo: cresce <b>×2</b> por ${fmtTempo(turbo)}</p>` : '')
        + (ck.disponivel ? `<button type="button" class="cassino-botao ouro fz-presente" data-abrir-checkin><img src="cassino/bau.png" alt="" draggable="false">Presente do dia ${ck.premio.dia}</button>` : ''));
      por(parte.cena, htmlCena(x, estacao));
      const vez = daVez(x, t, l);
      por(parte.placa, `<span><b>${esc(vez.titulo)}</b><small>${esc(vez.texto)}</small></span>${vez.botao}`);
      por(parte.producao, `<h3>Produção</h3><ul>${l.map(htmlLinha).join('')}</ul>`);
      por(parte.pedidos, htmlPedidos(x, t));
      por(parte.estoque, htmlEstoque(x));
      por(parte.pe, `<button type="button" class="cassino-botao pequeno madeira" data-abrir-jornal>Jornal</button><button type="button" class="cassino-botao pequeno madeira" data-abrir-correio>Correio${x.vales ? ` ${fmt(x.vales)}` : ''}</button><button type="button" class="cassino-botao pequeno madeira" data-abrir-loja>Loja</button>`);
    },
  };
}
