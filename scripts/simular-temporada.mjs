// Joga a temporada inteira (30 dias) com contas de jeitos diferentes, usando as mesmas funções do
// servidor pra fazenda, cassino e apostas, e mostra em que dia cada coisa libera e de onde vêm as coins.
// Uso: node scripts/simular-temporada.mjs [perfis separados por vírgula] [contas por perfil]
//   perfil:jeito             comum, aposta ou ideal (ver JEITOS). Ex.: 2h:aposta
//   SETE=min,espera,porDia   regra do 7-7-7 na fazenda: minutos por 7-7-7, segundos entre um e outro,
//                            teto de minutos por dia (0 = sem). SETE=atual usa a regra do jogo.
//   VIP=…, PRATO=…          outros preços da Sala VIP e outra velocidade da cozinha do bar (ver abaixo)
//   COPAS=1                 compara as copas do Cassino e do Império: quanto cada uma muda o F$ ou as coins de um dia
//   DA=copa_mao.clique=0.9,…    troca o número de um poder, pra testar antes de mexer nas regras
//   DIAS=7                   só os primeiros dias (roda em segundos)
//   DETALHE=1                mostra o que ficou faltando em cada conta
//   FASES=1                  começo, meio e fim: quanto dura cada fase e quanta coisa nova aparece nela
//   TESTE='{…}'              outras regras sem mexer no jogo: precos {poker: 9e11}, marcos {"4": {"Cargas": 12}},
//                            maestria [h, h, h], missao {minutos, teto}, semMissao e aposta (quantas vezes o ganho do dia passa pelos jogos)
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import * as R from '../public/cassino-regras.js';

const K = R.CK, DIAS = Number(process.env.DIAS) || 30, SETE = process.env.SETE || 'atual';
// Pra testar outros valores sem mexer nas regras: VIP=sala,bacará,roleta,poker (em trilhões) e PRATO=teto de pratos por hora.
if (process.env.VIP) {
  const v = process.env.VIP.split(',').map(x => x * 1e12), ids = ['bacara', 'roletavip', 'pokervip'];
  K.ANDAR.vip.custo = v[0]; ids.forEach((id, i) => { K.MAQ[id].custo = v[i + 1]; });
  for (const m of Object.values(K.MELHORIAS)) if (ids.includes(m.maq)) m.custo = K.MAQ[m.maq].custo * K.TIERS.find(x => x.tem === m.tem).custo;
}
if (process.env.PRATO) process.env.PRATO.split(',').forEach((x, i) => { R.TETO_COZINHA[i] = Number(x); });
const TESTE = JSON.parse(process.env.TESTE || '{}');
Object.assign(R.MISSAO, TESTE.missao);
for (const [id, v] of Object.entries(TESTE.precos || {})) {
  if (K.ANDAR[id]) { K.ANDAR[id].custo = v; continue; }
  const f = v / K.MAQ[id].custo; K.MAQ[id].custo = v;
  for (const m of Object.values(K.MELHORIAS)) if (m.maq === id && m.tipo === 'maq') m.custo *= f;
}
for (const [k, v] of Object.entries(TESTE.k || {})) Object.assign(K[k], v); // ex.: {"k": {"FILA": {"teto": 2.16e7}}}
(TESTE.maestria || []).forEach((h, i) => { R.MAESTRIA_METAS[i] = h * R.HORA; });
const CONTA_MARCO = { selos: R.selosDe, Cargas: e => e.stats?.cargas || 0, produ: e => e.stats?.fabricas || 0, colheitas: e => e.stats?.colheitas || 0, canteiros: e => e.canteiros?.length || 0, terreno: e => e.niveis?.terreno || 0,
  Vacas: e => e.bichos?.vaca?.length || 0, 'Maestria ★★': e => Object.keys(R.FABRICAS).filter(f => R.nivelMaestria(e, f) >= 2).length };
for (const [nivel, metas] of Object.entries(TESTE.marcos || {})) for (const [k, n] of Object.entries(metas)) {
  const reqs = R.MARCOS_FAZENDA[nivel - 1].reqs, v = CONTA_MARCO[k];
  let r = reqs.find(x => x.texto.includes(k));
  if (!r && k === 'selos') reqs.push(r = { texto: 'selos' });
  if (!r || !v) throw Error(`Marco ${nivel} sem ${k}`);
  Object.assign(r, { ok: e => v(e) >= n, rotulo: e => `${k} (${Math.min(n, v(e))}/${n})`, prog: e => [Math.min(n, v(e)), n] });
}
for (const x of process.env.DA?.split(',') || []) { const [onde, v] = x.split('='), [id, chave] = onde.split('.'); R.LEGADO[id].da[chave] = Number(v); }
// sessoes: [hora, minutos]; clique: parte do tempo na alavanca; aposta: quantas vezes o que ganhou no dia
// passa pelos jogos (na temporada 1 foi de 2× a 15×), antes: aposta primeiro e compra com o que sobrar; ficha: parte da carteira em cada rodada.
const PERFIS = {
  dedicado:   { sessoes: [[9, 30], [13, 30], [18, 30], [22, 30]], cps: 6, clique: 0.4, fazenda: true, social: true },
  normal:     { sessoes: [[12, 20], [19, 20], [22, 20]], cps: 5, clique: 0.35, fazenda: true, social: true },
  casual:     { sessoes: [[12, 6], [19, 6], [22, 6]], cps: 3, clique: 0.2, fazenda: true, social: false },
  cassino:    { sessoes: [[13, 40], [19, 40], [22, 40]], cps: 7, clique: 0.8, fazenda: false, social: false },
  fazendeiro: { sessoes: [[9, 30], [14, 30], [21, 30]], cps: 3, clique: 0.03, fazenda: true, social: true },
  apostador:  { sessoes: [[12, 20], [19, 20], [22, 20]], cps: 5, clique: 0.25, fazenda: true, social: true, aposta: 3, ficha: 0.03 },
  // planta o que demora mais e fica na alavanca pra adiantar: o pior caso do 7-7-7
  esperto:    { sessoes: [[9, 30], [13, 30], [18, 30], [22, 30]], cps: 9, clique: 0.75, fazenda: true, social: true, abusa: true },
  // os quatro jeitos que o dono pediu pra equilibrar; dias = sessões de cada dia, em rodízio
  '8h':       { dias: [[[10, 150], [15, 150], [21, 180]]], cps: 6, clique: 0.5, fazenda: true, social: true },
  '2h':       { dias: [[[12, 30], [18, 45], [22, 45]]], cps: 5, clique: 0.4, fazenda: true, social: true },
  extremo:    { dias: [[[9, 240], [14, 240], [19, 360]]], cps: 7, clique: 0.5, fazenda: true, social: true }, // 14 h por dia, todo dia
  frequente:  { dias: [[[12, 60], [18, 90], [21, 120]]], cps: 5, clique: 0.4, fazenda: true, social: true },   // 4 h e meia
  irregular:  { dias: [[[19, 180]], [], [[21, 40]], [[13, 240], [20, 180]], [], [[20, 60]]], cps: 5, clique: 0.4, fazenda: true, social: true },
  '15min':    { dias: [[[20, 17]]], cps: 5, clique: 0.3, fazenda: true, social: false },
  viciado:    { sessoes: [[13, 30], [22, 40]], cps: 5, clique: 0.2, fazenda: true, social: false, aposta: 12, ficha: 0.08, antes: true },
};

// Jeito de jogar, junto do perfil (ex.: "2h:aposta"). comum e aposta: gente de verdade, que compra meio no olho
// e esquece a roça de vez em quando. ideal: compra sempre o que se paga mais rápido, clica mais e gira coins só
// nas mesas em que a casa tem menos vantagem, antes de gastar, pra fama subir logo. Sem jeito: compra perfeita, sem apostar.
const JEITOS = {
  comum:  { falha: 0.3 },
  aposta: { falha: 0.3, aposta: 2, ficha: 0.03 },
  ideal:  { abusa: true, aposta: 20, ficha: 0.02, antes: true, mesas: ['vinte', 'bacara', 'mesadados', 'roleta', 'cavalos'] },
};
async function jogar({ perfil, semente, sete, seteAtual, legado = {} }) {
  const [nome, jeito] = perfil.split(':');
  const p = { ...PERFIS[nome], ...JEITOS[jeito] };
  if (jeito === 'ideal') { p.cps += 2; p.clique = Math.min(0.8, p.clique + 0.3); }
  if (TESTE.aposta && !p.aposta) Object.assign(p, { aposta: TESTE.aposta, ficha: 0.02 });
  const agenda = [];
  for (let d = 0; d < DIAS; d++) for (const [hora, minutos] of p.dias ? p.dias[d % p.dias.length] : p.sessoes) agenda.push([d, hora, minutos]);
  const t0 = Date.UTC(2027, 0, 10, 6) + semente * 7919e3;
  const e = Object.keys(legado).length ? R.novoEstado(t0, 0, 4, legado) : R.novoEstado(t0);
  const A = R.acoes;
  let t = t0;
  const ganhos = {}, dias = {}, porDia = [];
  let apostado = 0, voltou = 0, ganhoSessao = 0, minSete = 0, seteHoje = 0, ultSete = 0, diaSete = null;
  const marcar = (nome, ok) => { if (ok && dias[nome] == null) dias[nome] = (t - t0) / R.DIA; };
  // Faz a ação e anota quantas coins ela trouxe.
  const faz = (cat, f) => {
    const antes = e.fichas, r = f();
    const d = e.fichas - antes;
    if (r?.ok && d > 0) { ganhos[cat] = (ganhos[cat] || 0) + d; ganhoSessao += d; }
    return r;
  };
  const motores = p.aposta ? [(await import('../public/comilanca-motor.js')).criarMotor(), (await import('../public/portais-motor.js')).criarMotor()] : [];

  // ---------- Fazenda ----------
  const qtd = k => R.quanto(e, k);
  const bichos = () => Object.values(e.bichos).reduce((s, l) => s + l.length, 0);
  function pedidos() { // o que balcão, carga, banquete e os favoritos do cassino estão querendo
    const q = {};
    for (const b of e.balcao || []) for (const [k, n] of Object.entries(b?.itens || {})) q[k] = (q[k] || 0) + n;
    for (const c of e.carga?.caixas || []) if (!c.cheia) q[c.item] = (q[c.item] || 0) + c.qtd;
    for (const c of e.banquete?.pratos || []) if (!c.entregue) q[c.item] = (q[c.item] || 0) + c.qtd;
    return q;
  }
  function favoritos() {
    const s = new Set();
    for (const a of K.andaresAbertos(e.clicker)) for (const id of R.favoritosAndar(a.id, t)) s.add(id);
    return s;
  }
  function escolherSemente(janela, quer) {
    const cel = R.capacidadeCeleiro(e), livres = Object.keys(R.CULTURAS).filter(c => e.culturas[c]);
    const plantado = {};
    for (const c of e.canteiros) if (c) { const k = c.proxima || c.cultura; plantado[k] = (plantado[k] || 0) + R.CULTURAS[k].porcoes; }
    const nota = c => {
      const x = R.CULTURAS[c], alvo = Math.max(quer[c] || 0, Math.min(90, cel / livres.length));
      const falta = Math.max(0, 1 - ((e.estoque[c] || 0) + (plantado[c] || 0)) / alvo);
      return x.preco * x.porcoes / Math.max(R.tempoCultura(e, c, t), janela) * (0.4 + 6 * falta) + (quer[c] > (e.estoque[c] || 0) + (plantado[c] || 0) ? 1e-3 : 0);
    };
    return livres.sort((a, b) => nota(b) - nota(a))[0];
  }
  let ritmo = 1; // quantos minutos a roça anda por minuto de jogo, contando o 7-7-7
  function roca(janela) {
    if (p.abusa && janela < R.HORA) janela *= ritmo;
    const quer = pedidos(), favs = favoritos();
    e.canteiros.forEach((c, i) => {
      if (!c) return A.plantar(e, i, escolherSemente(janela, quer), t);
      if (c.plantado + R.tempoCultura(e, c.cultura, t) > t) { if (janela > R.HORA) A.proxima(e, i, escolherSemente(janela, quer)); return; }
      A.proxima(e, i, escolherSemente(janela, quer));
      faz('feira', () => A.colher(e, i, t));
    });
    for (const tipo of Object.keys(R.BICHOS)) if (e.bichos[tipo].length) { A.recolher(e, tipo, null, t); A.alimentar(e, tipo, null, t); }
    (e.arvores || []).forEach((a, i) => { if (R.arvorePronta(a, t)) A.colherArvore(e, i, t); });
    for (let i = (e.arvores || []).length - 1; i >= 0; i--) if (e.arvores[i].murcha) A.cortarArvore(e, i, t);
    for (const id of Object.keys(e.fabricas)) {
      A.recolherFabrica(e, id, t);
      if (e.especialistas?.[id] && janela > R.HORA) {
        const recs = Object.keys(R.RECEITAS).filter(r => R.RECEITAS[r].fabrica === id && !R.erroMarco(e, 'receita', r))
          .sort((a, b) => (favs.has(b) - favs.has(a)) || (qtd(a) - qtd(b)));
        A.configurarEspecialista(e, id, { receitas: recs.slice(0, 4), meta: 10 }, t);
      }
      for (let v = 0; v < 20 && e.fabricas[id].fila.length < R.filaDe(e, id); v++) {
        const base = { racao: Math.max(8, bichos() * 4), farinha: 12, acucar: 8 };
        const nota = r => id === 'moinho' ? (qtd(r) < base[r] ? 100 * (1 - qtd(r) / base[r]) : -1)
          : (quer[r] > qtd(r) ? 1000 : 0) + (favs.has(r) && qtd(r) < 6 ? 500 : 0) + (qtd(r) < 3 ? 200 : 0) + R.ITENS[r].valor / (R.RECEITAS[r].tempo / R.HORA) / 20 - qtd(r) * 25;
        const r = Object.keys(R.RECEITAS).filter(k => R.RECEITAS[k].fabrica === id && !R.erroMarco(e, 'receita', k)
          && Object.entries(R.RECEITAS[k].pede).every(([i, n]) => qtd(i) >= n) && nota(k) > (id === 'moinho' ? 0 : -300)).sort((a, b) => nota(b) - nota(a))[0];
        if (!r || !A.produzir(e, r, t).ok) break;
      }
    }
    (e.balcao || []).forEach((_, i) => { if (R.podeAtender(e, e.balcao[i])) faz('balcão', () => A.atender(e, i, t)); });
    (e.carga?.caixas || []).forEach((c, i) => { if (!c.cheia && qtd(c.item) >= c.qtd) faz('cargas', () => A.encherCaixa(e, i, t)); });
    if (R.cargaCompleta(e.carga)) faz('cargas', () => A.despacharCarga(e, t));
    (e.banquete?.pratos || []).forEach((_, i) => faz('banquetes', () => A.entregarPratoBanquete(e, i, t)));
    for (const g of R.gorjetasEm(e, t)) faz('gorjetas', () => A.gorjeta(e, g.id ?? g.s, t));
    // cardápio: favoritos do andar, depois os pratos que mais ajudam o cassino
    if (e.niveis.bar) {
      const ops = Object.keys({ ...R.CULTURAS, ...R.COZINHA }).filter(k => R.ehCultura(k) ? e.culturas[k] && qtd(k) > 8 : qtd(k) >= 2);
      const v = k => R.tierCardapio(k).bonus + (favs.has(k) ? 1 : 0);
      A.cardapio(e, ops.sort((a, b) => v(b) - v(a)).slice(0, R.vagasCardapio(e)));
    }
    // despensa quase cheia: anuncia na barraquinha e vende o resto na feira
    const cheia = R.totalDespensa(e) / R.capacidadeDespensa(e);
    if (cheia > 0.6) (e.barraca || []).forEach((x, i) => {
      if (x) return;
      const k = Object.keys(e.despensa).filter(k => R.ITENS[k] && k !== 'racao' && e.despensa[k] >= 6).sort((a, b) => e.despensa[b] - e.despensa[a])[0];
      if (k) A.porNaBarraca(e, i, k, Math.min(20, Math.floor(e.despensa[k] / 2)), R.tetoNpcBarraca(k, Math.min(20, Math.floor(e.despensa[k] / 2))), t);
    });
    if (cheia > 0.85) for (const k of Object.keys(e.despensa).sort((a, b) => e.despensa[b] - e.despensa[a]).slice(0, 3)) if (R.ITENS[k] && e.despensa[k] > 6) faz('feira', () => A.venderItem(e, k, Math.floor(e.despensa[k] / 2)));
  }

  // ---------- Compras com coins ----------
  const doCassino = new Set(['salao', 'cofre', 'bar', 'cardapio']);
  function opcoes() {
    const l = [], marco = R.marcoFazenda(e), n = e.niveis;
    const por = (nome, custo, f, extra = {}) => { if (custo != null) l.push({ nome, custo, f, ...extra }); };
    for (const [id, f] of Object.entries(R.FUNCIONARIOS)) if (!e.funcionarios[id]) por('equipe ' + f.cargo, f.custo, () => A.contratar(e, id));
    for (const id of Object.keys(R.MELHORIAS)) if (R.LIGADO[id] !== false && (p.fazenda || doCassino.has(id))) {
      const pede = (id === 'canteiros' && ((marco === 2 && e.canteiros.length < 10) || (marco === 4 && e.canteiros.length < 18))) || (id === 'terreno' && ((marco === 3 && (n.terreno || 0) < 2) || (marco === 4 && (n.terreno || 0) < 3)));
      por(id + ' ' + ((n[id] || 0) + 1), R.custoMelhoria(e, id), () => A.melhorar(e, id), { pede, mat: R.materiaisMelhoria(e, id), blq: R.erroMarco(e, 'melhoria', id) || (id === 'moinho' && !e.fabricas.moinho) || (id === 'tratador' && !n.fazendeiro) || (id === 'coletor' && !n.tratador) });
    }
    if (!p.fazenda) return l;
    for (const [id, c] of Object.entries(R.CULTURAS)) if (!e.culturas[id]) por('semente ' + c.nome, c.desbloqueio, () => A.liberar(e, id), { blq: R.erroMarco(e, 'cultura', id) });
    for (const tipo of Object.keys(R.BICHOS)) {
      por('bicho ' + tipo, R.custoBicho(e, tipo), () => A.comprarBicho(e, tipo), { pede: (marco === 1 && tipo === 'galinha' && e.bichos.galinha.length < 2) || (marco === 4 && tipo === 'vaca' && e.bichos.vaca.length < 4), blq: R.erroMarco(e, 'bicho', tipo) || (tipo !== 'galinha' && !e.fabricas.moinho) });
      if (e.bichos[tipo].length) por('cercado ' + tipo, R.custoCercado(e, tipo), () => A.melhorarCercado(e, tipo), { extra: true, mat: R.matCercado(e, tipo), blq: marco < (R.marcoCercado(e, tipo) || 1) });
    }
    const daVez = { 1: 'moinho', 2: 'padaria', 3: 'cafeteria', 4: e.fabricas.laticinio ? 'confeitaria' : 'laticinio' }[marco];
    for (const [id, f] of Object.entries(R.FABRICAS)) {
      if (!e.fabricas[id]) por('fábrica ' + f.nome, f.custo, () => A.construir(e, id), { pede: id === daVez, blq: R.erroMarco(e, 'fabrica', id) });
      else {
        por('fila ' + id, R.custoFila(e, id), () => A.expandirFila(e, id), { extra: true, mat: R.materiaisFila(e, id) });
        if (!e.especialistas[id]) por('mestre ' + id, R.ESPECIALISTAS[id].custo, () => A.contratarEspecialista(e, id, t), { extra: true, blq: R.nivelMaestria(e, id) < 1 || (e.vales || 0) < R.ESPECIALISTAS[id].vales });
      }
    }
    if (marco >= 3) {
      if ((e.arvores || []).length < 6) por('árvore', R.ARVORES.laranjeira.custo, () => A.plantarArvore(e, 'laranjeira', t), { extra: true, pede: marco === 3 && (e.arvores || []).length < 2, blq: !e.culturas.laranja });
      for (const [id, d] of Object.entries(R.DECOR_FAZENDA).slice(0, 4)) if (!e.fazendaDecor[id]) por('enfeite ' + id, d.custo, () => A.decoracaoFazenda(e, id), { extra: true });
      for (const [id, d] of Object.entries(R.TEMAS_FAZENDA)) if (!e.fazendaTemas[id]) por('estação ' + id, d.custo, () => A.temaFazenda(e, id), { extra: true });
    }
    return l;
  }
  let gastoTotal = 0;
  function comprasCoins() {
    const pula = new Set();
    for (let v = 0; v < 60; v++) {
      const todas = opcoes().filter(o => !o.blq && !pula.has(o.nome)), meta = todas.find(o => o.pede && o.mat);
      // material é pouco: guarda pro que o Marco está pedindo, como a loja sugere
      const l = todas.filter(o => R.temMateriais(e, o.mat) && !(meta && o.mat && !o.pede))
        .sort((a, b) => a.custo * (a.pede ? 0.3 : a.extra ? 1.5 : 1) - b.custo * (b.pede ? 0.3 : b.extra ? 1.5 : 1));
      if (!l.length || l[0].custo > e.fichas) return;
      const antes = e.fichas;
      if (!l[0].f().ok) pula.add(l[0].nome); // sem espaço: fica pra quando ampliar o terreno
      gastoTotal += Math.max(0, antes - e.fichas);
    }
  }
  // ---------- Compras com F$: sempre o que se paga mais rápido ----------
  const chute = () => p.falha ? 4 ** (Math.random() - 0.5) : 1; // de metade ao dobro do tempo certo
  function comprasCassino() {
    const c = e.clicker;
    for (let v = 0; v < 300; v++) {
      const ctx = R.ctxClicker(e, t), antes = K.fpsBase(c, ctx), ops = [];
      const com = (troca, volta) => { troca(); const d = K.fpsBase(c, ctx) - antes; volta(); return d; };
      for (const id of K.IDS) if (K.maqLiberada(c, id)) {
        const custo = K.custoMaq(c, id), d = com(() => c.maq[id]++, () => c.maq[id]--);
        ops.push([custo / d * chute(), custo, 'comprar', [id, 1]]);
        if (c.maq[id] && !c.ger[id] && K.custoGerente(id) <= c.fat && K.custoGerente(id) < K.fpsMaquina(c, id, ctx) * 8 * 3600) ops.push([0, K.custoGerente(id), 'gerente', [id]]);
      }
      for (const [id, m] of Object.entries(K.MELHORIAS)) if (!c.mel[id] && K.melhoriaLiberada(c, id)) {
        if (m.tipo === 'maq') ops.push([m.custo / com(() => { c.mel[id] = true; }, () => { delete c.mel[id]; }) * chute(), m.custo, 'melhoria', [id]]);
        else if (m.custo <= c.fat * 0.2) ops.push([0, m.custo, 'melhoria', [id]]);
      }
      const prox = K.proximoAndar(c);
      if (prox) {
        const jogo = K.jogosDo(prox.id)[0];
        const d = com(() => { if (prox.vip) c.vip = true; else c.andares++; c.maq[jogo]++; }, () => { if (prox.vip) c.vip = false; else c.andares--; c.maq[jogo]--; });
        ops.push([(prox.custo + K.MAQ[jogo].custo) / d, prox.custo + K.MAQ[jogo].custo, 'andar', []]);
      }
      // com tudo aberto falta só a coleção: junta pra 1ª unidade de cada jogo
      const [, custo, op, args] = ops.sort((a, b) => a[0] - b[0])[0];
      if (custo > c.fat || !A.clicker(e, op, args, t).ok) return;
      compras++;
    }
  }
  const partes = []; let maoHoje = 0, fatOntem = 0, ganhosOntem = {};
  function puxar(n) {
    K.avancarClicker(e.clicker, t, R.ctxClicker(e, t), t); // o que as máquinas fizeram até aqui não é da alavanca
    const antes = e.clicker.total;
    puxarAlavanca(n);
    maoHoje += e.clicker.total - antes;
  }
  function puxarAlavanca(n) {
    if (sete === 'atual') { const r = A.clicker(e, 'cliques', [n], t); minSete += r.fazendaMin || 0; return; }
    const c = e.clicker, ctx = R.ctxClicker(e, t);
    K.avancarClicker(c, t, ctx, t);
    const r = K.acoesClicker.cliques(c, n, ctx, t);
    if (!r.ok || !r.setes) return;
    const [min, espera, teto] = sete.split(',').map(Number), hoje = R.diaDe(t);
    if (hoje !== diaSete) { diaSete = hoje; seteHoje = 0; }
    if (!min || t - ultSete < espera * 1e3 || (teto && seteHoje + min > teto)) return;
    ultSete = t; seteHoje += min; minSete += min;
    R.avancarFazendaMinutos(e, min, t);
  }

  // ---------- Apostas ----------
  const FICHAS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10e3, 50e3, 100e3, 500e3];
  // chance de dobrar a ficha em cada mesa, pela vantagem da casa (docs/PROJETO.md)
  const CHANCE = { roleta: 18 / 37, vinte: 0.4975, mesadados: 0.493, bacara: 0.4945, cavalos: 0.475 };
  function rodada(tipo, ficha) {
    if (ficha > e.fichas) return false;
    if (tipo === 'caca') ficha = Math.min(ficha, 10e3); // teto dos slots
    e.fichas -= ficha; apostado += ficha;
    let volta = 0;
    if (tipo === 'caca') volta = Math.round(motores[Math.random() < 0.5 ? 0 : 1].jogar(Math.min(ficha, 10e3), 'girar').total);
    else volta = Math.random() < CHANCE[tipo] ? ficha * 2 : 0;
    e.fichas += volta; voltou += volta;
    R.registrarFama(e, tipo, ficha, t); R.registrarMissao(e, tipo, t); extra.rodadas++; fimDeJogo();
    return true;
  }
  // Fim de jogo: a fama sem limite vem das próprias regras (registrarFama) e o bônus do dia é aberto nos Portais.
  // TESTE.fim ainda experimenta a "casa cheia": cada rodada segura a casa a ×mult por `seg`, até `teto` min por dia.
  const FIM = TESTE.fim || {}, extra = { lenda: 0, cheiaMin: 0, bonusDia: 0, ganhoBonus: 0, rodadas: 0 };
  let cheiaHoje = 0, diaCheia = null, limite = 4000;
  function fimDeJogo() {
    extra.lenda = R.lendaTotal(e);
    if (!FIM.cheia) return;
    const c = e.clicker, hoje = R.diaDe(t);
    if (diaCheia !== hoje) { diaCheia = hoje; cheiaHoje = 0; }
    const min = Math.min(FIM.cheia.seg / 60, FIM.cheia.teto - cheiaHoje);
    if (min > 0) { cheiaHoje += min; extra.cheiaMin += min; K.receber(c, K.fpsBase(c, R.ctxClicker(e, t)) * min * 60 * (FIM.cheia.mult - 1)); }
  }
  const motorBonus = (await import('../public/portais-motor.js')).criarMotor();
  function bonusDoDia() {
    if (TESTE.semBonus || !A.bonusDia(e, t).ok) return;
    e.bonusDia.guardado = false;
    const v = Math.round(motorBonus.jogar(R.BONUS_DIA.aposta, 'bonus').total);
    e.fichas += v; extra.bonusDia++; extra.ganhoBonus += v;
  }
  const MESAS = ['caca', 'roleta', 'vinte', 'mesadados', 'cavalos', 'bacara'];
  function apostar(orcamento) {
    bonusDoDia();
    for (let i = 0; orcamento > 0 && i < limite; i++) {
      const alvo = e.fichas * p.ficha, ficha = FICHAS.findLast(f => f <= Math.max(5, alvo));
      if (!rodada((p.mesas || MESAS)[i % (p.mesas || MESAS).length], ficha)) return;
      orcamento -= ficha;
    }
  }

  // ---------- O dia ----------
  // A missão paga o que a casa rende na hora em que termina. Fazer no primeiro minuto do dia escondia o
  // tamanho dela no dia 1 (casa parada, só o piso): conta no fim da 1ª sessão, como todo mundo joga.
  const missoes = [];
  function missaoDoDia() {
    const m = R.missaoDoDia(R.diaDe(t)), antes = e.clicker.total;
    if (!(p.social || p.aposta) || TESTE.semMissao || R.verMissao(e, t).pronta) return;
    for (let i = 0; i < m.meta; i++) R.registrarMissao(e, m.tipo, t);
    missoes.push((e.missao?.premio || 0) / Math.max(1, antes));
  }
  const vendas = { pratos: 0, colheita: 0 };
  let gastosDoDia = -1, sobraDeOntem = 0;
  function novoDia() {
    faz('check-in', () => A.resgatarCheckin(e, t));
    // Vila: a turma ajuda igual a você, e o que faltar sai no prazo
    e.vilaNivel = Math.max(R.nivelVilaPrazo(t - t0), R.estagioVila(e.vilaPontos || 0, 1, e.vilaNivel || 0).nivel);
    if (!p.social) return;
    for (const a of ['amigo1', 'amigo2', 'amigo3']) faz('amigos', () => A.ajudar(e, a, t));
    if (p.fazenda) {
      for (const a of ['amigo1', 'amigo2']) faz('amigos', () => A.abrirBau(e, a, t));
      const tem = Object.keys({ ...R.CULTURAS }).find(k => qtd(k) >= 10);
      if (tem) faz('amigos', () => A.ajudarCaixa(e, { item: tem, qtd: 8, ajuda: true }, t));
      const mats = Object.keys(R.MATERIAIS).sort((a, b) => qtd(b) - qtd(a));
      if (qtd(mats[0]) >= qtd(mats[2]) + 2) A.aceitarTroca(e, { da: { item: mats[2], qtd: 1 }, quer: { item: mats[0], qtd: 1 } });
      for (const k of Object.keys(R.CULTURAS)) if (qtd(k) > 25) R.doarParaVila(e, k, t);
      // o que sobra de pratos e materiais vai pra obra, até o limite do dia
      for (const k of [...Object.keys(R.ITENS), ...Object.keys(R.MATERIAIS)]) while (qtd(k) >= 6 && R.doarParaVila(e, k, t).ok);
      if (R.marcoFazenda(e) >= R.VILA_MARCO) e.vilaPontos = (e.vilaPontos || 0) + 25; // regar, caixa e carga do dia
    }
  }
  // Novidades: o que apareceu de novo em cada dia. Grande = jogo, andar, Marco, fábrica, bicho ou cultura.
  const vistos = new Set(), novas = [], apostas = {}; let jogados = 0, compras = 0;
  function anotarNovas() {
    const c = e.clicker, l = [];
    for (const id of K.IDS) if (c.maq[id]) l.push(['G', 'jogo ' + id]);
    for (let x = 2; x <= R.marcoFazenda(e); x++) l.push(['G', 'marco ' + x]);
    for (const id of Object.keys(e.fabricas)) l.push(['G', 'fábrica ' + id]);
    for (const id of Object.keys(e.bichos)) if (e.bichos[id].length) l.push(['G', 'bicho ' + id]);
    for (const id of Object.keys(e.culturas)) if (e.culturas[id]) l.push(['G', 'cultura ' + id]);
    for (const id of Object.keys(c.mel)) l.push(['m', 'melhoria ' + id]);
    for (const id of Object.keys(c.conq)) l.push(['m', 'conquista ' + id]);
    for (const id of Object.keys(e.conquistas)) l.push(['m', 'medalha ' + id]);
    for (const id of Object.keys(R.FAMA)) for (let n = 1; n <= R.nivelFama(e, id); n++) l.push(['f', `fama ${id} ${n}`]);
    for (const [g, nome] of l) if (!vistos.has(nome)) { vistos.add(nome); novas.push([g, nome, (t - t0) / R.DIA + 1, jogados]); }
  }
  let ultDia = -1; const totais = [];
  for (const [k, [d, hora, minutos]] of agenda.entries()) {
    t = t0 + d * R.DIA + (hora - 3) * R.HORA;
    const px = agenda[k + 1], prox = px ? t0 + px[0] * R.DIA + (px[1] - 3) * R.HORA : t + R.DIA;
    while (ultDia < d - 1) { ultDia++; porDia[ultDia] ??= porDia[ultDia - 1] ?? 0; totais[ultDia] ??= e.clicker.total; }
    // tempo fora em passos de meia hora, pra separar o que o bar vendeu de pratos e de colheita
    while (e.ultimo < t) {
      const passo = Math.min(t, e.ultimo + 30 * R.MIN), h = (passo - e.ultimo) / R.HORA;
      vendas.pratos += R.rendaCozinha(e) * h; vendas.colheita += R.rendaBar(e) * h;
      R.avancar(e, passo);
    }
    K.chegar(e.clicker, t - e.visto, t); e.visto = t; ganhoSessao = 0;
    if (gastosDoDia !== d) { gastosDoDia = d; novoDia(); }
    faz('bar', () => A.coletar(e));
    if (d > 0 && (e.stats?.colheitas || 0) && p.fazenda && R.marcoFazenda(e) >= R.MINISTRO.marco) A.contratarMinistro(e, 'lucro', t);
    if (e.niveis.despenseiro && !e.limitesDespensa) for (const k of ['ovo', 'mel', 'leite', 'acucar', 'farinha']) A.limiteDespensa(e, k, 80);
    let resto = 0; limite = minutos * 2; // umas 2 rodadas por minuto de sessão
    if (p.antes) apostar((ganhoSessao + sobraDeOntem) * p.aposta);
    for (let m = 0; m < minutos; m += 2) {
      const ini = t;
      R.avancar(e, t); e.visto = t;
      if ((p.fazenda || d === 0) && !(Math.random() < p.falha)) roca(m + 2 >= minutos ? prox - t : 15 * R.MIN);
      comprasCassino(); comprasCoins();
      for (const id of R.CONQUISTAS) faz('conquistas', () => A.resgatarConquista(e, id.id));
      if (!e.tutorial.premio) A.tutorial(e, 'fim', null, t);
      if (p.fazenda && e.fabricas.padaria) for (const id of Object.keys(R.PATROCINIOS)) if (R.custoPatrocinio(e, id, t) <= e.clicker.fat * 0.05) A.patrocinio(e, id, t);
      const puxando = Math.round(120 * p.clique), setesAntes = minSete;
      for (let s = 3; s <= 120; s += 3) {
        t = ini + s * 1e3;
        if (s <= puxando) { resto += p.cps * 3; const n = Math.floor(resto); resto -= n; if (n) puxar(n); }
        if (s % 12 === 0) for (const ev of K.eventosEm(e.clicker, t)) A.clicker(e, 'evento', [ev.id, 'auto'], t);
      }
      jogados += 2; anotarNovas();
      ritmo = 1 + (minSete - setesAntes) / 2;
      const c = e.clicker, f = R.faltamPorLado(e);
      for (const a of ['a1', 'a2', 'vip']) marcar(a, K.andarAberto(c, a));
      marcar('pokervip', c.maq.pokervip > 0);
      for (let x = 2; x <= 5; x++) marcar('marco' + x, R.marcoFazenda(e) >= x);
      marcar('cassino', f.cassino === 0); marcar('fazenda', f.fazenda === 0);
      const n = Object.keys(e.conquistas).length; marcar('conq15', n >= R.CONQUISTAS_META_ESTRELA); marcar('conq20', n >= R.CONQUISTAS.length);
      marcar('tudo', f.cassino + f.fazenda === 0 && !opcoes().some(o => o.nome !== 'árvore'));
    }
    missaoDoDia(); comprasCassino();
    faz('bar', () => A.coletar(e));
    while (K.precoCambio(K.comprasHoje(e.clicker, R.diaDe(t))) <= e.clicker.fat * 0.1) if (!faz('câmbio', () => A.clicker(e, 'cambio', [], t)).ok) break;
    if (p.aposta && !p.antes) apostar(ganhoSessao * p.aposta);
    sobraDeOntem = ganhoSessao;
    comprasCoins();
    e.visto = t;
    if (process.env.FATORES && [8, 12, 16, 20, 24].includes(d)) {
      const c = e.clicker, x = R.ctxClicker(e, t), h = Object.values(x.harm);
      console.log(perfil.padEnd(9), 'dia', d + 1, 'geral ×' + K.multGeral(c, x).toFixed(1), '= casa', (1 + K.bonusCasa(c)).toFixed(2), 'conq', (1 + K.bonusConquistas(c)).toFixed(2), 'marcos ×' + (K.MARCO_GERAL ** K.marcosGerais(c)).toFixed(1), 'bar', (1 + x.cardapioBonus).toFixed(2), 'império', (1 + x.imperioFps).toFixed(2), '| favoritos', h.map(v => v.toFixed(2)).join(' '), '| lugar', (Object.values(x.lugar).reduce((a, b) => a + b, 0) / 12).toFixed(2), '| marco', R.marcoFazenda(e), '| falta', (R.MARCOS_FAZENDA[R.marcoFazenda(e)]?.reqs || []).filter(r => !r.ok(e)).map(r => r.rotulo ? r.rotulo(e) : r.texto).join(', '), '| coins', e.fichas, JSON.stringify(e.materiais), '| equipe', Object.keys(e.funcionarios).filter(k => e.funcionarios[k]).join(','), '| F$/s', K.fpsBase(c, x).toExponential(1));
    }
    if (agenda[k + 1]?.[0] !== d) {
      const ctx = R.ctxClicker(e, t);
      const hoje = c => (ganhos[c] || 0) - (ganhosOntem[c] || 0), coins = Object.keys(ganhos).reduce((x, c) => x + hoje(c), 0);
      partes.push({ mao: maoHoje, fat: e.clicker.total - fatOntem, bar: hoje('bar'), cambio: hoje('câmbio'), coins, bonus: 1 + (ctx.famaTotal || 0) * K.CAMBIO.famaPorNivel + ctx.bonusFazenda });
      maoHoje = 0; fatOntem = e.clicker.total; ganhosOntem = { ...ganhos };
    }
    porDia[d] = Object.values(ganhos).reduce((a, b) => a + b, 0); totais[d] = e.clicker.total;
  }
  const f = R.faltamPorLado(e);
  return { perfil, partes, missoes, extra, novas, jogados, compras, totais, fama: Object.fromEntries(Object.keys(R.FAMA).map(id => [id, R.nivelFama(e, id)])), dias, ganhos, vendas, porDia, apostado, voltou, saldo: e.fichas, gastoTotal, estrelas: R.estrelasGanhas(e), faltam: f, total: e.clicker.total, minSete,
    prox: (R.MARCOS_FAZENDA[R.marcoFazenda(e)]?.reqs || []).filter(r => !r.ok(e)).map(r => r.rotulo ? r.rotulo(e) : r.texto),
    marco: R.marcoFazenda(e), conq: Object.keys(e.conquistas).length, vila: e.vilaNivel || 0,
    resto: opcoes().map(o => o.nome + (o.blq ? ' (travado)' : !R.temMateriais(e, o.mat) ? ' (material)' : '')), semConq: R.CONQUISTAS.filter(c => !e.conquistas[c.id]).map(c => `${c.nome} ${c.prog(e)}/${c.meta}`) };
}

// Compara as copas pela conta do dia. Jogar o mês com cada uma não serve: o F$ cresce em bola de neve e a
// sorte muda o resultado muito mais que a copa. Então o simulador só mede quanto do F$ vem da alavanca e
// quanto das coins vem do bar e do câmbio, já com o galho inteiro, e a copa entra por cima.
async function compararCopas(perfis, contas, rodar) {
  const galho = ramos => Object.fromEntries(Object.entries(R.LEGADO).filter(([, l]) => ramos.includes(l.ramo) && !l.copa).map(([id]) => [id, 1]));
  const legado = galho(['cassino', 'imperio']), tem = k => R.arvore({ legado }, k), da = (id, k) => R.LEGADO[id].da[k] || 0;
  const res = await rodar(perfis.flatMap(perfil => Array.from({ length: contas }, (_, semente) => ({ perfil, semente, sete: SETE, legado }))));
  const meio = l => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)], pct = v => (v >= 1 ? '+' : '') + ((v - 1) * 100).toFixed(1) + '%';
  const tabela = {};
  for (const perfil of perfis) {
    const dias = res.filter(r => r.perfil === perfil).flatMap(r => r.partes.slice(5)); // no começo ainda não tem bar nem jogo
    const mao = meio(dias.map(d => d.mao / d.fat)), bar = meio(dias.map(d => d.bar / d.coins)), cambio = meio(dias.map(d => d.cambio / d.coins)), bonus = meio(dias.map(d => d.bonus));
    const cassino = id => { const fps = (1 + tem('fps') + da(id, 'fps')) / (1 + tem('fps')), clique = (1 + tem('clique') + da(id, 'clique')) / (1 + tem('clique')); return fps * (1 - mao + mao * clique); };
    const imperio = id => 1 + bar * da(id, 'bar') / (1 + tem('bar')) + cambio * da(id, 'cambio') / bonus;
    tabela[perfil] = { 'F$ da alavanca': (mao * 100).toFixed(0) + '%', Rei: pct(cassino('copa_mao')), Casa: pct(cassino('copa_casa')),
      'coins do bar': (bar * 100).toFixed(0) + '%', 'do câmbio': (cambio * 100).toFixed(0) + '%', Magnata: pct(imperio('copa_banco')), Taberneiro: pct(imperio('copa_bar')) };
  }
  console.table(tabela);
}

if (!isMainThread) parentPort.on('message', async m => parentPort.postMessage(await jogar(m)));
else {
  const perfis = (process.argv[2] || Object.keys(PERFIS).join(',')).split(','), contas = Number(process.argv[3]) || 6;
  const fila = perfis.flatMap(perfil => Array.from({ length: contas }, (_, semente) => ({ perfil, semente, sete: SETE })));
  const rodar = async (fila, res = []) => { await Promise.all(Array.from({ length: Math.min(Math.max(2, availableParallelism() - 2), fila.length) }, () => new Promise((ok, erro) => {
    const w = new Worker(new URL(import.meta.url));
    const vai = () => { const m = fila.shift(); if (m) w.postMessage(m); else { w.terminate(); ok(); } };
    w.on('message', r => { res.push(r); vai(); }).on('error', erro); vai();
  }))); return res; };
  if (process.env.COPAS) { await compararCopas(perfis, contas, rodar); process.exit(); }
  const res = await rodar(fila);
  const meio = l => l.sort((a, b) => a - b)[Math.floor(l.length / 2)];
  // dia do meio entre as contas; "—" quando menos da metade chegou lá em 30 dias
  const dia = (l, k) => { const v = meio(l.map(r => r.dias[k] ?? 99)); return v > DIAS + 1 ? '—' : (v + 1).toFixed(0); };
  const mil = v => Math.round(v / 1e3) + 'k';
  console.log(`7-7-7 na fazenda: ${SETE} · ${contas} contas por perfil · dia em que liberou`);
  const t1 = {}, t2 = {};
  for (const p of perfis) {
    const l = res.filter(r => r.perfil === p), g = {};
    for (const r of l) for (const [k, v] of Object.entries(r.ganhos)) g[k] = (g[k] || 0) + v / l.length;
    t1[p] = Object.fromEntries([['1º', 'a1'], ['2º', 'a2'], ['VIP', 'vip'], ['PokerVIP', 'pokervip'], ['M2', 'marco2'], ['M3', 'marco3'], ['M4', 'marco4'], ['M5', 'marco5'], ['cassino', 'cassino'], ['fazenda', 'fazenda'], ['15conq', 'conq15'], ['20conq', 'conq20'], ['TUDO', 'tudo']].map(([n, k]) => [n, dia(l, k)]));
    t1[p]['★'] = meio(l.map(r => r.estrelas)); t1[p].vila = meio(l.map(r => r.vila));
    const v = k => mil(meio(l.map(r => r.vendas[k])));
    t2[p] = { ganho: mil(meio(l.map(r => r.porDia.at(-1)))), 'dia 7': mil(meio(l.map(r => r.porDia[6]))), 'dia 15': mil(meio(l.map(r => r.porDia[14]))), gasto: mil(meio(l.map(r => r.gastoTotal))), sobrou: mil(meio(l.map(r => r.saldo))),
      apostado: mil(meio(l.map(r => r.apostado))), perdeu: mil(meio(l.map(r => r.apostado - r.voltou))), 'F$': meio(l.map(r => r.total)).toExponential(1), 'h do 777': Math.round(meio(l.map(r => r.minSete)) / 60),
      'pratos/colheita': v('pratos') + '/' + v('colheita'),
      vem: Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} ${mil(v)}`).join(', ') };
    if (process.env.DETALHE) console.log(p, 'faltou:', l[0].resto.join(', ') || 'nada', '| conquistas:', l[0].semConq.join(', ') || 'todas', '| lados', JSON.stringify(l[0].faltam), '| próximo marco:', l[0].prox.join(', ') || 'nenhum');
  }
  if (process.env.RESUMO) { // uma linha por perfil, pra comparar muitas regras de uma vez
    for (const p of perfis) {
      const l = res.filter(r => r.perfil === p), q = nome => { const v = meio(l.map(r => r.novas.find(n => n[1] === nome)?.[2] ?? 99)); return v > 31 ? '--' : v.toFixed(0); };
      const buraco = meio(l.map(r => { const ds = [1, ...r.novas.filter(n => n[0] === 'G').map(n => n[2])], fim = r.novas.find(n => n[1] === 'jogo pokervip')?.[2] ?? 31; return Math.max(...[...ds.filter(x => x <= fim), fim].map((x, i, v) => i ? x - v[i - 1] : 0)); }));
      console.log(p.padEnd(16), 'jogos', K.IDS.slice(3).map(id => q('jogo ' + id).padStart(2)).join(' '), '| marcos', [2, 3, 4, 5].map(x => q('marco ' + x).padStart(2)).join(' '), '| buraco', buraco.toFixed(1).padStart(4), '| ★', meio(l.map(r => r.estrelas)),
        // quanto a missão pagou perto de tudo que a casa já tinha faturado, nos dias 1, 2, 4 e 8, e o F$ do dia 1
        '| missão', [0, 1, 3, 7].map(i => { const v = meio(l.map(r => r.missoes[i] ?? 0)); return (v * 100).toFixed(0).padStart(3) + '%'; }).join(''), '| dia 1', meio(l.map(r => r.totais[0])).toExponential(1),
        '| coins', (meio(l.map(r => r.porDia.at(-1))) / 1e6).toFixed(1).padStart(4) + 'mi', '| F$', meio(l.map(r => r.total)).toExponential(0), '| ×/dia no fim', meio(l.map(r => (r.totais[29] / r.totais[20]) ** (1 / 9))).toFixed(2), '| fama', Object.values(l[0].fama).join(''), '| perdeu', (meio(l.map(r => r.apostado - r.voltou)) / 1e6).toFixed(2) + 'mi de ' + (meio(l.map(r => r.apostado)) / 1e6).toFixed(0), '| sobrou', (meio(l.map(r => r.saldo)) / 1e6).toFixed(1), '| fama cheia', q('fama caca 5'), q('fama bacara 5'), '|', JSON.stringify(l[0].extra, (k, v) => typeof v === 'number' ? Math.round(v) : v), '| falta', l[0].prox.join(', ') || 'nada');
    }
  }
  else console.table(t1); if (!process.env.FASES && !process.env.RESUMO) console.table(t2);
  if (process.env.FASES) {
    // Começo: até ter os 3 jogos do 1º andar. Meio: até o último jogo (Poker VIP). Fim: o resto do mês.
    const t3 = {};
    for (const p of perfis) {
      const l = res.filter(r => r.perfil === p), linha = {};
      const quando = (r, nome) => r.novas.find(n => n[1] === nome);
      const med = f => { const v = l.map(f).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
      const fases = r => { const a = quando(r, 'jogo roleta'), b = quando(r, 'jogo pokervip'); return [[1, a?.[2] ?? 31, 0, a?.[3] ?? r.jogados], [a?.[2] ?? 31, b?.[2] ?? 31, a?.[3] ?? r.jogados, b?.[3] ?? r.jogados], [b?.[2] ?? 31, 31, b?.[3] ?? r.jogados, r.jogados]]; };
      ['começo', 'meio', 'fim'].forEach((nome, i) => {
        const dur = med(r => fases(r)[i][1] - fases(r)[i][0]), dentro = (r, g) => r.novas.filter(n => n[0] === g && n[2] > fases(r)[i][0] - (i ? 0 : 1) && n[2] <= fases(r)[i][1]);
        const buraco = r => { const [de, ate] = fases(r)[i], ds = [de, ...dentro(r, 'G').map(n => n[2]), ate]; return Math.max(0, ...ds.slice(1).map((x, j) => x - ds[j])); };
        linha[nome] = `${dur.toFixed(1)} d · ${(med(r => fases(r)[i][3] - fases(r)[i][2]) / 60).toFixed(0)} h`;
        linha['novo ' + nome] = `${med(r => dentro(r, 'G').length)} + ${med(r => dentro(r, 'm').length)} + ${med(r => dentro(r, 'f').length)}`;
        linha['parado ' + nome] = med(buraco).toFixed(1);
      });
      const g = (r, a, b) => (r.totais[b] / Math.max(1, r.totais[a])) ** (1 / (b - a));
      linha['×/dia 5-10'] = med(r => g(r, 5, 10)).toFixed(2); linha['×/dia 20-29'] = med(r => g(r, 20, 29)).toFixed(2);
      linha.fama = Object.values(l[0].fama).join('');
      t3[p] = linha;
    }
    console.log('Novo = grandes (jogo, Marco, fábrica, bicho, cultura) + melhorias e conquistas + níveis de fama. Parado = maior espera sem novidade grande, em dias.');
    console.table(t3);
  }
}
