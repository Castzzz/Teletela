// Cassino e roça de cada pessoa (atividade idle das Atividades). As regras ficam em
// public/cassino-regras.js (o app usa as mesmas pra mostrar o cofre enchendo); aqui o
// servidor guarda o estado de cada conta em cassino.json e passa as fichas pela
// carteira de verdade (FichasStore), então nada do que o cliente manda vira ficha
// sem passar pelas regras.
import fs from 'node:fs';
import path from 'node:path';
import * as R from '../../public/cassino-regras.js';

const texto = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';

// Amigos de mentira, só no servidor de teste, pra dar pra visitar, trocar e ajudar sozinho.
const DEMOS = {
  'demo-ll': { nome: 'LL', dias: 24, maq: { caca: 10, roleta: 5, vinte: 3, poker: 1 }, niv: { salao: 4, cofre: 3, canteiros: 5, bar: 1, celeiro: 7, adubo: 1 }, func: { ll: true, neves: true }, culturas: ['trigo', 'milho', 'cana', 'morango', 'laranja', 'cafe'], estoque: { laranja: 30, cafe: 40, morango: 8, trigo: 12 }, bichos: { galinha: 4, vaca: 2, abelha: 2 }, fabricas: ['moinho', 'padaria', 'cafeteria'], barraca: [{ item: 'pao', qtd: 2, preco: 45 }, { item: 'ovo', qtd: 4, preco: 32 }, { item: 'prego', qtd: 2, preco: 90 }, null], materiais: { tabua: 1, prego: 6, corda: 2 }, perfilDrop: ['prego', 'corda', 'tabua'], troca: { da: { item: 'prego', qtd: 2 }, quer: { item: 'tabua', qtd: 2 } }, arvoreMurcha: 'laranjeira', ganho: 98000 },
  'demo-neves': { nome: 'Neves', dias: 9, maq: { caca: 8, roleta: 2 }, niv: { salao: 1, cofre: 1, canteiros: 2, bar: 1, celeiro: 3 }, func: {}, culturas: ['trigo', 'milho', 'cana', 'morango', 'laranja'], estoque: { morango: 12, milho: 10 }, bichos: { galinha: 2, vaca: 0 }, fabricas: ['moinho'], barraca: [{ item: 'racao', qtd: 5, preco: 5 }, { item: 'corda', qtd: 2, preco: 85 }, null, null], materiais: { tabua: 1, prego: 1, corda: 5 }, perfilDrop: ['corda', 'tabua', 'prego'], troca: { da: { item: 'corda', qtd: 1 }, quer: { item: 'milho', qtd: 5 } }, ganho: 21000 },
  'demo-gg': { nome: 'GG', dias: 41, maq: { caca: 10, roleta: 8, vinte: 4, poker: 2 }, niv: { salao: 5, cofre: 3, canteiros: 9, bar: 1, celeiro: 10, adubo: 3, moinho: 2, tratador: 1 }, func: { ll: true, neves: true, gg: true }, culturas: ['trigo', 'milho', 'cana', 'morango', 'laranja', 'cafe', 'uva', 'abacaxi'], estoque: { laranja: 200, cafe: 300, uva: 400, abacaxi: 300, morango: 90 }, bichos: { galinha: 6, vaca: 4, abelha: 3, porco: 2 }, fabricas: ['moinho', 'padaria', 'laticinio', 'cafeteria', 'confeitaria'], barraca: [{ item: 'queijo', qtd: 2, preco: 160 }, { item: 'croissant', qtd: 3, preco: 180 }, { item: 'leite', qtd: 4, preco: 80 }, { item: 'tabua', qtd: 2, preco: 90 }], materiais: { tabua: 7, prego: 2, corda: 1 }, perfilDrop: ['tabua', 'prego', 'corda'], ganho: 412000 },
};

const MUTIROES = [
  { tipo: 'entregas',  titulo: 'Entregar pedidos no Balcão ou Caixas de Carga', base: 18, min: 25 },
  { tipo: 'producoes', titulo: 'Recolher produtos prontos nas fábricas',        base: 25, min: 35 },
  { tipo: 'ajudas',    titulo: 'Ajudar amigos (caixas !, árvores ! e visitas)', base: 6,  min: 10 },
  { tipo: 'colheitas', titulo: 'Colher canteiros na fazenda',                   base: 35, min: 50 },
];
function semanaDe(ms) {
  // Segunda-feira 03h BRT (06h UTC)
  const d = new Date(ms - 6 * R.HORA);
  const dia = (d.getUTCDay() + 6) % 7; // 0 = segunda
  d.setUTCDate(d.getUTCDate() - dia);
  d.setUTCHours(6, 0, 0, 0);
  return d.getTime();
}

// A temporada 2 volta do zero duas vezes: em 27/12, às 03h, pra testar a 6.1 desde o começo, e em 01/01/2027, às 15h
// (pra ninguém virar a noite do ano novo jogando), pra valer. A estrela de presente vem na primeira; na segunda ela volta pra mão com as outras.
export const RECOMECOS = [
  { id: '2026-12-27', em: Date.UTC(2026, 11, 27, 6), temporada: 2, estrelas: 1, teste: true },
  { id: '2027-01-01', em: Date.UTC(2027, 0, 1, 18), temporada: 2, estrelas: 0 },
];
const FIM_TEMPORADA_1 = Date.UTC(2027, 0, 10, 6); // 10/01/2027, 03h de Brasília

export function criarCassino({ io, fichas, diretorio = '', agora = Date.now, teste = false, relancamento = null, recomecos = [], aoMudarFichas = () => {}, aoGanhar = () => {}, antesDeVirar = () => {}, aoVirarTemporada = () => {}, aoRecomecar = () => {}, perfilDe = () => null }) {
  const arquivo = diretorio ? path.join(diretorio, 'cassino.json') : null;
  const jogadores = new Map(); // chave da conta -> { nome, estado }
  const conectados = new Map(); // chave -> Set de sockets (pra avisar de ajuda)
  // Temporada global: todo mundo joga a mesma. Vira todo dia 1 às 03h de
  // Brasília (06h UTC); a que começa no meio do mês pula o dia 1 que estiver perto demais. É na janela de manutenção, quando quase ninguém está jogando.
  let temporada = null;
  let mutirao = null;
  let mutiraoAnterior = null;
  let vila = null;         // { temporada, pontos, nivel, contribuicoes: {} }
  let pedidos = [];        // [{ id, chave, nome, item, qtd, recebido, criadoEm, venceEm, doadores: [] }]
  let pedidoSeq = 1;
  let mural = [];          // [{ id, tipo, chave, nome, texto, em, aplausos: [] }]
  let muralSeq = 1;
  // Relançamento feito (ex.: '5.2.0'): fica gravado pra não rodar de novo.
  let relancado = null;
  let relancar = false;
  let recomecou = null; // id do último recomeço feito (RECOMECOS), pelo mesmo motivo
  let migrou = false, mudouArvore = false;

  if (arquivo && fs.existsSync(arquivo)) {
    const dados = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
    relancado = dados.relancamento ?? null;
    recomecou = dados.recomeco ?? null;
    relancar = Boolean(relancamento) && relancado !== relancamento;
    if (dados.version !== 1 || !dados.jogadores) throw new Error('cassino.json inválido. Restaure o backup.');
    for (const [chave, j] of Object.entries(dados.jogadores)) if (j?.estado?.versao === 1) jogadores.set(chave, j);
    for (const j of jogadores.values()) R.migrarSalao(j.estado);
    // 5.1.6: celeiro de 10 níveis; a irrigação saiu e quem comprou recebe de volta.
    for (const [chave, j] of jogadores) { const devolve = R.migrarFazenda(j.estado); if (devolve) { fichas.pegar(chave, j.nome); fichas.mover(chave, devolve); } }
    // Virada pra 6.0: estrelas da temporada 1 pelas regras em que ela foi jogada; se o servidor
    // antigo já abriu a temporada 2, o cassino novo entra agora.
    for (const [chave, j] of jogadores) {
      if (j.estado.fazenda5) continue;
      migrou = true;
      if (j.estado.temporada === 1) { j.estado.estrelasGarantidas = R.estrelasAte55(j.estado); continue; }
      const devolve = R.entrarNa60(j.estado, agora());
      if (devolve) { fichas.pegar(chave, j.nome); fichas.mover(chave, devolve); }
    }
    // A loja das estrelas virou árvore: quem tinha gasto na lista antiga escolhe de novo.
    for (const j of jogadores.values()) if (!j.estado.arvore2) { R.acertarArvore(j.estado); mudouArvore = true; }
    const t = dados.temporada;
    if (Number.isSafeInteger(t?.numero) && Number.isFinite(t.inicio) && Number.isFinite(t.fim)) temporada = t;
    if (dados.mutirao && Number.isFinite(dados.mutirao.semana)) mutirao = dados.mutirao;
    if (dados.mutiraoAnterior && Number.isFinite(dados.mutiraoAnterior.semana)) mutiraoAnterior = dados.mutiraoAnterior;
    if (dados.vila && Number.isFinite(dados.vila.pontos)) vila = dados.vila;
    if (Array.isArray(dados.pedidos)) {
      pedidos = dados.pedidos;
      pedidoSeq = pedidos.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
    }
    if (Array.isArray(dados.mural)) {
      mural = dados.mural.slice(-30);
      muralSeq = mural.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
    }
  }

  let timerSalvar = null;
  function gravar() {
    timerSalvar = null;
    if (!arquivo) return;
    const tmp = arquivo + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ version: 1, relancamento: relancado, recomeco: recomecou, temporada, mutirao, mutiraoAnterior, vila, pedidos, mural, jogadores: Object.fromEntries(jogadores) }), { mode: 0o600 });
    fs.renameSync(tmp, arquivo);
  }
  // Clique de alavanca vem em rajada: junta as gravações num segundo.
  function salvar() { if (!timerSalvar) { timerSalvar = setTimeout(gravar, 1000); timerSalvar.unref?.(); } }
  // A carteira grava na hora; quando a ação mexe em coins, o cassino também tem que gravar
  // na hora, senão uma queda no meio paga o pedido/gorjeta de novo ou perde a venda.
  function salvarJa() { if (timerSalvar) { clearTimeout(timerSalvar); timerSalvar = null; } gravar(); }
  if (migrou || mudouArvore) gravar(); // já grava: uma queda agora não devolve as máquinas duas vezes

  // Só no teste: monta os andares do zero, com a planta já no tamanho certo da sala
  const recomecarSalao = e => { Object.assign(e, { layout: null, maquinas: {}, andaresLayout: {}, andaresMaq: {} }); R.garantirLayout(e); R.garantirAndares(e); R.porMesas(e); };
  if (teste) {
    for (const [chave, c] of Object.entries(DEMOS)) {
      if (jogadores.has(chave)) continue;
      const t = agora();
      const e = R.novoEstado(t - c.dias * R.DIA);
      Object.assign(e.maquinas, c.maq);
      Object.assign(e.niveis, c.niv);
      // clicker: o amigo de mentira tem 10× as máquinas antigas
      if (e.clicker) {
        for (const [id, n] of Object.entries(c.maq)) e.clicker.maq[id] = n * 10;
        Object.assign(e.clicker.maq, { domino: 90, truco: 60, sinuca: 30 }); // o boteco, que é o que a visita vê
        e.clicker.andares = R.CK.COMUNS;
        e.clicker.total = c.ganho * 1e6;
        recomecarSalao(e);
      }
      e.funcionarios = { ...c.func };
      for (const k of c.culturas) e.culturas[k] = true;
      e.canteiros = Array.from({ length: R.nivel(e, 'canteiros') }, (_, i) => {
        const cult = c.culturas[i % c.culturas.length];
        return { cultura: cult, plantado: t - (i / 10) * R.tempoCultura(e, cult) };
      });
      e.estoque = { ...c.estoque };
      if (c.bichos) {
        e.bichos.galinha = Array.from({ length: c.bichos.galinha || 0 }, () => ({ comeu: t }));
        e.bichos.vaca = Array.from({ length: c.bichos.vaca || 0 }, () => ({ comeu: t }));
        e.bichos.abelha = Array.from({ length: c.bichos.abelha || 0 }, () => ({ comeu: t }));
        e.bichos.porco = Array.from({ length: c.bichos.porco || 0 }, () => ({ comeu: t }));
      }
      for (const f of c.fabricas || []) e.fabricas[f] = { fila: [] };
      if (c.barraca) e.barraca = c.barraca.map(o => o ? { ...o } : null);
      if (c.materiais) e.materiais = { ...c.materiais };
      if (c.perfilDrop) e.perfilDrop = [...c.perfilDrop];
      e.harmSeed = R.hashChaveHarm(chave);
      if (c.troca) e.trocas = [{ id: 1, da: { ...c.troca.da }, quer: { ...c.troca.quer } }];
      if (c.arvoreMurcha) e.arvores = [{ tipo: c.arvoreMurcha, colheitas: 0, murcha: true, revivida: false, ajuda: true, pronto: null }];
      R.garantirFazendaLayout(e);
      e.carga = null; R.garantirCarga(e, t);
      if (e.carga?.caixas?.[0]) e.carga.caixas[0].ajuda = true;
      e.ultimo = t; e.ganhoTemporada = c.ganho;
      delete e.fichas;
      jogadores.set(chave, { nome: c.nome, estado: e });
    }
  }

  function fimDaTemporada(inicio) {
    const d = new Date(inicio);
    const dia1 = meses => Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + meses, 1, 6);
    let meses = 0;
    while (dia1(meses) - inicio < R.MIN_DIAS_TEMPORADA * R.DIA) meses++;
    return dia1(meses);
  }
  // Relançamento (5.2.0): a temporada de antes foi a beta. Cassinos e fazendas zeram,
  // ninguém ganha estrela, toda carteira de conta volta pra 5.000 e a temporada 1
  // começa agora.
  if (relancar) {
    for (const chave of [...jogadores.keys()]) if (!Object.hasOwn(DEMOS, chave)) jogadores.delete(chave);
    temporada = { numero: 1, inicio: agora(), fim: fimDaTemporada(agora()) };
    fichas.resetarTodas(R.FICHAS_TEMPORADA);
    relancado = relancamento;
    gravar();
    console.log(`🎰 Relançamento ${relancamento}: cassinos zerados, carteiras em ${R.FICHAS_TEMPORADA}, temporada 1 até ${new Date(temporada.fim).toISOString()}`);
  }
  // Instalação nova também fica marcada, pra não zerar depois.
  if (!relancar && relancamento && relancado !== relancamento && !temporada) relancado = relancamento;
  // 5.2: a temporada encurtou (60 → 30 dias); a que já está rodando acaba na data nova.
  // A temporada 1 (a do relançamento) foi esticada em uma semana, até a 6.0 ficar pronta.
  if (temporada) {
    const esticada = temporada.numero === 1 && relancado === '5.2.0';
    const limite = Math.max(fimDaTemporada(temporada.inicio), esticada ? FIM_TEMPORADA_1 : 0);
    if (temporada.fim > limite || (esticada && temporada.fim < limite)) { temporada.fim = limite; gravar(); }
  }
  // A 6.0 entrou no ar com a temporada 1 ainda rodando: ela acaba agora, antes do prazo.
  if (migrou && temporada?.numero === 1) temporada.fim = agora();
  if (!temporada) {
    // Primeira temporada (lançamento): ninguém perde coins, quem tem menos sobe pra 5.000.
    temporada = { numero: 1, inicio: agora(), fim: fimDaTemporada(agora()) };
    fichas.garantirMinimo(R.FICHAS_TEMPORADA);
    recomecou = recomecos.at(-1)?.id ?? null; // instalação nova não tem semana de teste pra apagar
    gravar();
  }
  let cacheJornal = null; // { em, ofertas, ajudas, trocas }
  const invalidarJornal = () => { cacheJornal = null; };
  // Fim da temporada: cada um fecha o cofre até a hora do fim, ganha as estrelas (3 com
  // tudo no máximo, senão 1) e recomeça com o que comprou na lojinha; toda carteira de
  // conta volta pra 5.000. Os amigos de mentira do servidor de teste ficam como estão.
  // A virada zera o estado: guarda fora dele quando a pessoa jogou pela última vez, pra aba Amigos não esvaziar.
  function lembrarQueJogou(j) {
    if (R.jogouNaTemporada(j.estado)) j.jogouEm = Math.max(j.jogouEm || 0, j.estado.visto || 0);
  }
  function encerrarTemporada() {
    antesDeVirar(); // devolve o que está nas mesas, pra nada da temporada velha passar pra nova
    const fim = temporada.fim, t = agora();
    const reais = [];
    for (const [chave, j] of jogadores) {
      if (Object.hasOwn(DEMOS, chave)) continue;
      lembrarQueJogou(j);
      sincronizarVilaNoEstado(chave, j.estado);
      R.avancar(j.estado, fim);
      const ganho = Math.floor(j.estado.ganhoTemporada);
      const { novas, estado } = R.fimTemporada(j.estado, t);
      delete estado.fichas;
      estado.temporada = temporada.numero + 1;
      j.estado = estado;
      j.fimTemporada = { numero: temporada.numero, novas, ganho };
      reais.push(j.estado);
    }
    // Rebalanceia os perfis assimétricos na temporada nova (rotacionando pra variar entre temporadas).
    const baseRot = temporada.numero % R.PERFIS_DROP.length;
    reais.forEach((est, idx) => { est.perfilDrop = [...R.PERFIS_DROP[(baseRot + idx * 2) % R.PERFIS_DROP.length]]; });
    fichas.resetarTodas(R.FICHAS_TEMPORADA);
    // Com o servidor desligado na hora do fim, a próxima conta a partir de agora.
    const inicio = t - fim > R.DIA ? t : fim;
    temporada = { numero: temporada.numero + 1, inicio, fim: fimDaTemporada(inicio) };
    vila = { temporada: temporada.numero, pontos: 0, nivel: 0, contribuicoes: {} };
    pedidos = [];
    invalidarJornal();
    gravar();
    aoMudarFichas();
    aoVirarTemporada(temporada.numero);
    for (const sockets of conectados.values()) for (const s of sockets) s.emit('cassino-temporada');
  }
  // Recomeço marcado: a mesma temporada volta do zero, sem pódio nem estrela pelo que foi feito nela. As estrelas
  // que cada um já tinha (na mão ou na árvore) voltam pra mão, com o presente. O tutorial aparece pra todos.
  const faltaRecomecar = () => recomecos.slice(recomecos.findIndex(r => r.id === recomecou) + 1).filter(r => r.temporada === temporada.numero);
  function recomecarTemporada(vencidos) {
    // Servidor desligado por dois recomeços: vale o último, com os presentes dos dois.
    const recomeco = vencidos.at(-1), presente = vencidos.reduce((n, r) => n + r.estrelas, 0);
    antesDeVirar();
    const t = agora(), reais = [];
    for (const [chave, j] of jogadores) {
      if (Object.hasOwn(DEMOS, chave)) continue;
      lembrarQueJogou(j);
      const velho = j.estado, estrelas = velho.estrelas + R.estrelasNaArvore(velho) + presente;
      j.estado = R.novoEstado(t, estrelas, temporada.numero);
      delete j.estado.fichas;
      if (Number.isInteger(velho.harmSeed)) j.estado.harmSeed = velho.harmSeed;
      delete j.fimTemporada;
      j.recomeco = { id: recomeco.id, estrelas, teste: Boolean(recomeco.teste) };
      reais.push(j.estado);
    }
    reais.forEach((est, i) => { est.perfilDrop = [...R.PERFIS_DROP[(temporada.numero - 1 + i * 2) % R.PERFIS_DROP.length]]; });
    fichas.resetarTodas(R.FICHAS_TEMPORADA);
    const inicio = t - recomeco.em > R.DIA ? t : recomeco.em;
    temporada = { numero: temporada.numero, inicio, fim: fimDaTemporada(inicio) };
    vila = { temporada: temporada.numero, pontos: 0, nivel: 0, contribuicoes: {} };
    pedidos = []; mural = []; mutirao = null; mutiraoAnterior = null;
    invalidarJornal();
    // Ranking e presentes antes de marcar como feito: se cair no meio, o próximo início refaz tudo igual.
    aoRecomecar(temporada.numero);
    recomecou = recomeco.id;
    salvarJa();
    console.log(`🎰 Temporada ${temporada.numero} recomeçou do zero: ${reais.length} conta(s), até ${new Date(temporada.fim).toISOString()}`);
    aoMudarFichas();
    for (const sockets of conectados.values()) for (const s of sockets) s.emit('cassino-temporada');
  }
  function verificarTemporada() {
    const vencidos = faltaRecomecar().filter(r => agora() >= r.em);
    if (vencidos.length) recomecarTemporada(vencidos);
    if (agora() >= temporada.fim) encerrarTemporada();
  }
  verificarTemporada();
  const relogio = setInterval(() => { verificarTemporada(); garantirVila(); }, 60e3); // a obra com prazo sai na hora certa
  relogio.unref?.();

  function atribuirPerfilDropBalanceado(e) {
    const contagem = { tabua: 0, prego: 0, corda: 0 };
    for (const [k, j] of jogadores) {
      if (Object.hasOwn(DEMOS, k)) continue;
      const comum = j.estado?.perfilDrop?.[0];
      if (comum && Object.hasOwn(contagem, comum)) contagem[comum]++;
    }
    const ordem = Object.entries(contagem).sort((a, b) => a[1] - b[1]).map(([m]) => m);
    e.perfilDrop = ordem;
  }

  function garantirMutirao() {
    const t = agora();
    const sem = semanaDe(t);
    if (!mutirao || mutirao.semana !== sem) {
      if (mutirao && mutirao.progresso >= mutirao.meta) {
        mutiraoAnterior = { ...mutirao, carenciaAte: sem + 48 * R.HORA };
      }
      const idx = Math.abs(Math.floor(sem / (7 * R.DIA))) % MUTIROES.length;
      const cfg = MUTIROES[idx];
      // Só quem mexeu no cassino nos últimos 7 dias (e.visto): conta parada não sobe a meta da turma.
      const ativos = Math.max(1, [...jogadores].filter(([k, j]) => !Object.hasOwn(DEMOS, k) && (j.estado.visto ?? j.estado.ultimo ?? 0) >= t - 7 * R.DIA).length);
      mutirao = {
        semana: sem,
        fim: sem + 7 * R.DIA,
        tipo: cfg.tipo,
        titulo: cfg.titulo,
        meta: Math.max(cfg.min, cfg.base * ativos),
        progresso: 0,
        contribuicoes: {},
        resgatados: {},
      };
      salvar();
    }
    if (mutiraoAnterior && t >= mutiraoAnterior.carenciaAte) { mutiraoAnterior = null; salvar(); }
    return mutirao;
  }
  function somarMutirao(chave, tipo, qtd = 1) {
    if (!(qtd > 0) || Object.hasOwn(DEMOS, chave)) return;
    const m = garantirMutirao();
    if (m.tipo !== tipo) return;
    m.progresso += qtd;
    m.contribuicoes[chave] = (m.contribuicoes[chave] || 0) + qtd;
    salvar();
  }
  function resumoMutirao(chave) {
    const m = garantirMutirao();
    const top = Object.entries(m.contribuicoes)
      .map(([k, v]) => ({ chave: k, nome: jogadores.get(k)?.nome || 'Alguém', qtd: v }))
      .sort((a, b) => b.qtd - a.qtd)
      .slice(0, 6);
    const minha = m.contribuicoes[chave] || 0;
    const podeResgatarAnterior = Boolean(mutiraoAnterior && (mutiraoAnterior.contribuicoes?.[chave] || 0) >= 1 && !mutiraoAnterior.resgatados?.[chave]);
    return {
      semana: m.semana, fim: m.fim, tipo: m.tipo, titulo: m.titulo,
      meta: m.meta, progresso: m.progresso, minha,
      concluido: m.progresso >= m.meta,
      resgatado: Boolean(m.resgatados[chave]),
      podeResgatar: (m.progresso >= m.meta && minha >= 1 && !m.resgatados[chave]) || podeResgatarAnterior,
      podeResgatarAnterior,
      top,
    };
  }

  // ---- Cooperativa da Vila (Marco 2), Pedidos da Vizinhança (Marco 2) e Mural Vivo ----
  function perfilMeta(k, nomeFallback = 'Alguém') {
    const p = perfilDe(k);
    const nomeJ = jogadores.get(k)?.nome || nomeFallback;
    const out = { chave: k, nome: nomeJ };
    if (p?.cor) out.cor = p.cor;
    if (p?.avatarV) { out.avatarV = p.avatarV; if (p.avatarCrop) out.avatarCrop = p.avatarCrop; }
    return out;
  }
  // Só quem já pode ajudar sobe a meta. Contando toda conta vista em 7 dias, o recomeço (que marca todas como vistas)
  // pedia ponto de 10 pessoas com 4 jogando, e a 1ª obra saía depois de a fazenda acabar.
  function ativosVila() {
    const t = agora();
    const n = [...jogadores].filter(([k, j]) => !Object.hasOwn(DEMOS, k) && (j.estado.visto ?? j.estado.ultimo ?? 0) >= t - 7 * R.DIA && R.marcoFazenda(j.estado) >= R.VILA_MARCO).length;
    return Math.max(1, Math.min(10, n));
  }
  function garantirVila() {
    if (!vila || vila.temporada !== temporada.numero) {
      vila = { temporada: temporada.numero, pontos: 0, nivel: 0, contribuicoes: {} };
    }
    // Passou do prazo: a obra sai sozinha, senão quem depende dela no Marco ficaria preso.
    const porPrazo = R.nivelVilaPrazo(agora() - temporada.inicio);
    if (porPrazo > R.estagioVila(vila.pontos, ativosVila(), vila.nivel).nivel) {
      vila.nivel = porPrazo;
      invalidarJornal();
      salvar();
      avisarVila(R.COOPERATIVA_ESTAGIOS[porPrazo]);
    }
    return vila;
  }
  function avisarVila(st, por = null) {
    for (const sockets of conectados.values()) {
      for (const s of sockets) s.emit('cassino-vila-subiu', { nivel: st.nivel, nome: st.nome, buff: st.buff, sprite: st.sprite, por });
    }
  }
  function sincronizarVilaNoEstado(chave, e) {
    const v = garantirVila();
    const st = R.estagioVila(v.pontos, ativosVila(), v.nivel);
    e.vilaNivel = st.nivel;
    e.vilaPontos = v.contribuicoes[chave] || 0;
    R.garantirBarracaVagas(e);
  }
  function registrarMural(tipo, chave, nomeJ, textoEv) {
    if (Object.hasOwn(DEMOS, chave)) return;
    mural.push({ id: muralSeq++, tipo, chave, nome: nomeJ || 'Alguém', texto: textoEv, em: agora(), aplausos: [] });
    if (mural.length > 30) mural = mural.slice(-30);
    invalidarJornal();
    salvar();
  }
  function somarVila(chave, nomeJ, pts, exigirMarco = true) {
    if (!(pts > 0) || Object.hasOwn(DEMOS, chave)) return null;
    const j = jogadores.get(chave);
    if (exigirMarco && (!j || R.marcoFazenda(j.estado) < R.VILA_MARCO)) return null;
    const v = garantirVila();
    const ativos = ativosVila();
    const antes = R.estagioVila(v.pontos, ativos, v.nivel).nivel;
    v.pontos += pts;
    v.contribuicoes[chave] = (v.contribuicoes[chave] || 0) + pts;
    const depois = R.estagioVila(v.pontos, ativos, v.nivel);
    v.nivel = depois.nivel;
    if (j) sincronizarVilaNoEstado(chave, j.estado);
    invalidarJornal();
    salvar();
    if (depois.nivel > antes) {
      registrarMural('vila', chave, nomeJ, `concluiu ${depois.atual.nome} (Vila Nv. ${depois.nivel})!`);
      avisarVila(depois.atual, nomeJ || 'Alguém');
      return { subiu: true, estagio: depois.atual };
    }
    return { subiu: false, estagio: depois.atual };
  }
  function limparPedidosExpirados(t) {
    const antes = pedidos.length;
    pedidos = pedidos.filter(pd => pd.venceEm > t && pd.recebido < pd.qtd);
    if (pedidos.length !== antes) { invalidarJornal(); salvar(); }
  }
  function resumoVila(chave) {
    const v = garantirVila();
    const ativos = ativosVila();
    const st = R.estagioVila(v.pontos, ativos, v.nivel);
    const j = jogadores.get(chave);
    const marco = j ? R.marcoFazenda(j.estado) : 1;
    const top = Object.entries(v.contribuicoes)
      .map(([k, pts]) => ({ ...perfilMeta(k), pts }))
      .sort((a, b) => b.pts - a.pts)
      .slice(0, 8);
    return {
      nivel: st.nivel,
      atual: st.atual,
      prox: st.prox,
      pontos: v.pontos,
      metaAtual: st.metaAtual,
      metaProx: st.metaProx,
      prontaEm: st.prox ? temporada.inicio + st.prox.prazo * R.DIA : null,
      pct: Math.round(st.pct),
      ativos: st.ativos,
      meusPontos: v.contribuicoes[chave] || 0,
      podeParticipar: marco >= R.VILA_MARCO,
      doacaoHoje: j?.estado?.vilaDoacaoHoje || 0,
      doacaoMax: R.VILA_DOACAO_DIA,
      top,
    };
  }
  function resumoPedidos(chave) {
    const t = agora();
    limparPedidosExpirados(t);
    const j = jogadores.get(chave);
    const lista = pedidos.map(pd => ({
      ...perfilMeta(pd.chave, pd.nome),
      id: pd.id, item: pd.item, qtd: pd.qtd, recebido: pd.recebido,
      falta: pd.qtd - pd.recebido, venceEm: pd.venceEm,
      ehEu: pd.chave === chave,
      doadores: (pd.doadores || []).slice(-4),
    }));
    const meuPedido = lista.find(x => x.ehEu) || null;
    return {
      lista,
      meuPedido,
      podePedir: Boolean(j && R.marcoFazenda(j.estado) >= R.PEDIDO_VIZ.marco),
      proxEm: j?.estado?.pedidoProxEm || 0,
    };
  }
  function resumoMural(chave) {
    return [...mural].reverse().map(ev => ({
      ...perfilMeta(ev.chave, ev.nome),
      id: ev.id, tipo: ev.tipo, texto: ev.texto, em: ev.em,
      aplausos: (ev.aplausos || []).length,
      aplaudi: (ev.aplausos || []).includes(chave),
      ehEu: ev.chave === chave,
    }));
  }
  function vilaWidgetResumo(chave) {
    const t = agora();
    limparPedidosExpirados(t);
    const v = garantirVila();
    const st = R.estagioVila(v.pontos, ativosVila(), v.nivel);
    const m = garantirMutirao();
    const pedidosAbertos = pedidos.filter(pd => pd.chave !== chave && pd.recebido < pd.qtd).length;
    const base = montarBaseJornal(t);
    const ajudasAbertas = base.ajudas.filter(a => a.chave !== chave).length;
    return {
      nivel: st.nivel, nome: st.atual.nome, sprite: st.atual.sprite,
      pontos: v.pontos, metaProx: st.metaProx, pct: Math.round(st.pct),
      pedidosAbertos, ajudasAbertas,
      mutiraoProg: m.progresso, mutiraoMeta: m.meta,
    };
  }

  function pegar(chave, nome) {
    let j = jogadores.get(chave);
    if (!j) {
      j = { nome: texto(nome, 40), estado: R.novoEstado(agora(), 0, temporada.numero) };
      atribuirPerfilDropBalanceado(j.estado);
      delete j.estado.fichas;
      jogadores.set(chave, j);
      salvar();
      if (teste) { const c = fichas.pegar(chave, nome); if (c.saldo < R.FICHAS_TEMPORADA) fichas.ajustar(chave, R.FICHAS_TEMPORADA - c.saldo); }
    }
    if (!Number.isInteger(j.estado.harmSeed)) { j.estado.harmSeed = R.hashChaveHarm(chave); salvar(); }
    if (nome && j.nome !== nome) j.nome = texto(nome, 40);
    sincronizarVilaNoEstado(chave, j.estado);
    R.avancar(j.estado, agora());
    if (j.estado.autoProducoes > 0) {
      somarMutirao(chave, 'producoes', j.estado.autoProducoes);
      j.estado.autoProducoes = 0;
    }
    if (j.estado.autoColheitas > 0) {
      somarMutirao(chave, 'colheitas', j.estado.autoColheitas);
      j.estado.autoColheitas = 0;
    }
    return j;
  }

  // O que vai pro app: tudo menos o controle anti-autoclicker.
  function visao(j) {
    const { cliquesRecentes, fichas: _f, ...resto } = j.estado;
    return resto;
  }
  const ITENS_HARM = [...new Set(Object.values(R.HARMONIZACAO_POOLS).flat())];
  function calcularProdutoresHarm(t) {
    const out = Object.fromEntries(ITENS_HARM.map(id => [id, 0]));
    for (const [k, j] of jogadores.entries()) {
      if (Object.hasOwn(DEMOS, k)) continue;
      if (!R.jogouNaTemporada(j.estado) && t - (j.jogouEm || 0) >= AMIGO_SOME) continue;
      for (const id of ITENS_HARM) {
        if (R.jogadorPodeProduzir(j.estado, id)) out[id]++;
      }
    }
    return out;
  }
  function jogadoresAtivosConq(t, chaveEu = null) {
    const reais = [...jogadores.entries()].filter(([k, j]) => !Object.hasOwn(DEMOS, k) && (k === chaveEu || R.jogouNaTemporada(j.estado) || t - (j.jogouEm || 0) < AMIGO_SOME));
    if (teste && reais.length < 2) {
      const demos = [...jogadores.entries()].filter(([k]) => Object.hasOwn(DEMOS, k));
      return [...reais, ...demos];
    }
    return reais;
  }
  function conquistasDemoFallback(k, j, t) {
    // No servidor de teste local, preenche conquistas de exemplo nos vizinhos demo pra testar o comparador
    if (!teste || !Object.hasOwn(DEMOS, k)) return { faz: j.estado?.conquistas || {}, cas: j.estado?.clicker?.conq || {} };
    const temFaz = Object.keys(j.estado?.conquistas || {}).length > 0;
    const temCas = Object.keys(j.estado?.clicker?.conq || {}).length > 0;
    if (temFaz || temCas) return { faz: j.estado?.conquistas || {}, cas: j.estado?.clicker?.conq || {} };
    const hora = 3600000;
    const perfis = {
      'demo-ll': {
        faz: { col1: t - 52 * hora, col2: t - 36 * hora, cant1: t - 48 * hora, fab1: t - 30 * hora, bic1: t - 26 * hora, bar1: t - 20 * hora, imp1: t - 18 * hora },
        cas: { domino_1: t - 50 * hora, fat1: t - 46 * hora, truco_1: t - 40 * hora, sinuca_1: t - 32 * hora, andar_a1: t - 28 * hora, clique1: t - 45 * hora, sete1: t - 42 * hora, fat2: t - 12 * hora },
      },
      'demo-neves': {
        faz: { col1: t - 70 * hora, col2: t - 44 * hora, col3: t - 16 * hora, cant1: t - 65 * hora, cant2: t - 22 * hora, fab1: t - 50 * hora, fab2: t - 14 * hora, bic1: t - 40 * hora, imp1: t - 35 * hora, imp2: t - 10 * hora },
        cas: { domino_1: t - 68 * hora, fat1: t - 62 * hora, fat2: t - 25 * hora, truco_1: t - 55 * hora, sinuca_1: t - 48 * hora, caca_1: t - 38 * hora, vinte_1: t - 20 * hora, andar_a1: t - 42 * hora, clique1: t - 60 * hora, clique2: t - 18 * hora, sete1: t - 58 * hora, sete2: t - 15 * hora },
      },
      'demo-gg': {
        faz: { col1: t - 14 * hora, cant1: t - 12 * hora, fab1: t - 8 * hora },
        cas: { domino_1: t - 15 * hora, fat1: t - 11 * hora, clique1: t - 10 * hora, sete1: t - 9 * hora },
      },
    };
    return perfis[k] || { faz: {}, cas: {} };
  }
  function posicaoPioneiro(tipo, id, chaveEu, t) {
    let outros = 0;
    for (const [k, j] of jogadoresAtivosConq(t, chaveEu)) {
      if (k === chaveEu) continue;
      const tem = tipo === 'faz'
        ? Boolean(j.estado?.conquistas?.[id])
        : Boolean(j.estado?.clicker?.conq?.[id]);
      if (tem) outros++;
    }
    const pos = outros + 1;
    return pos <= 3 ? pos : null;
  }
  function conquistasServidorResumo(chaveEu, t) {
    const ativos = jogadoresAtivosConq(t, chaveEu);
    const totalJogadores = ativos.length;
    const raridade = {};
    const ordemPorId = {};
    const registrar = (chaveId, k, nome, avatar, cor, val) => {
      raridade[chaveId] ??= { qtd: 0, total: totalJogadores, pct: 0, pioneiros: [], quemTem: [] };
      raridade[chaveId].qtd++;
      ordemPorId[chaveId] ??= [];
      ordemPorId[chaveId].push({ chave: k, nome, avatar, cor, em: typeof val === 'number' ? val : 0 });
    };
    const lista = ativos.map(([k, j]) => {
      const perf = perfilDe?.(k);
      const nomeJ = perf?.name || j.nome || 'Jogador';
      const avatarJ = perf?.avatar || null;
      const corJ = perf?.color || null;
      const src = conquistasDemoFallback(k, j, t);
      const faz = {}, cas = {};
      let raras = 0, lendarias = 0, totalFaz = 0, totalImp = 0;
      for (const c of R.CONQUISTAS) {
        const val = src.faz?.[c.id];
        if (!val) continue;
        faz[c.id] = typeof val === 'number' ? val : true;
        if (c.cat === 'imperio') totalImp++;
        else totalFaz++;
        const rar = R.raridadeConquistaFaz(c);
        if (rar === 'rara') raras++;
        else if (rar === 'lendaria') lendarias++;
        registrar(`faz:${c.id}`, k, nomeJ, avatarJ, corJ, val);
      }
      const conqCas = src.cas || {};
      for (const [id, q] of Object.entries(R.CK.CONQUISTAS)) {
        const val = conqCas[id];
        if (!val) continue;
        cas[id] = typeof val === 'number' ? val : true;
        const rar = R.CK.raridadeConquistaCas(q);
        if (rar === 'rara') raras++;
        else if (rar === 'lendaria') lendarias++;
        registrar(`cas:${id}`, k, nomeJ, avatarJ, corJ, val);
      }
      const totalCas = Object.keys(cas).length;
      return {
        chave: k, ehEu: k === chaveEu, nome: nomeJ,
        avatar: avatarJ, cor: corJ,
        marco: R.marcoFazenda(j.estado), imperio: R.nivelImperio(j.estado).nivel,
        fazenda: faz, cassino: cas,
        totalFaz, totalImp, totalCas, total: totalFaz + totalImp + totalCas,
        raras, lendarias, pioneiras: 0,
      };
    });
    const pioCount = new Map();
    for (const [chaveId, arr] of Object.entries(ordemPorId)) {
      arr.sort((a, b) => (a.em || Infinity) - (b.em || Infinity));
      const top3 = arr.slice(0, 3);
      raridade[chaveId].pioneiros = top3;
      raridade[chaveId].quemTem = arr;
      raridade[chaveId].pct = totalJogadores ? Math.round((raridade[chaveId].qtd / totalJogadores) * 100) : 0;
      for (const p of top3) pioCount.set(p.chave, (pioCount.get(p.chave) || 0) + 1);
    }
    for (const j of lista) j.pioneiras = pioCount.get(j.chave) || 0;
    lista.sort((a, b) => b.total - a.total || b.lendarias - a.lendarias || b.raras - a.raras);
    return {
      totalJogadores,
      totalPossivel: R.CONQUISTAS.length + Object.keys(R.CK.CONQUISTAS).length,
      raridade,
      eu: chaveEu,
      jogadores: lista,
    };
  }
  function resposta(chave, nome) {
    const j = pegar(chave, nome);
    const t = agora();
    return { estado: visao(j), carteira: fichas.resumo(chave, nome), agora: t, teste,
      temporada: { numero: temporada.numero, fim: faltaRecomecar()[0]?.em ?? temporada.fim }, fimTemporada: j.fimTemporada || null, recomeco: j.recomeco || null,
      vilaResumo: vilaWidgetResumo(chave), produtoresHarm: calcularProdutoresHarm(t) };
  }

  // Roda uma ação com o saldo da carteira e devolve a diferença pra carteira.
  // `gravarJa: false` deixa a gravação do cassino pra quem chamou (ações em duas contas)
  // ou pro timer (alavanca, que vem em rajada e só soma clique).
  function comFichas(chave, nome, j, fn, { renda = true, gravarJa = true } = {}) {
    const antes = fichas.pegar(chave, nome).saldo;
    j.estado.fichas = antes;
    let r;
    try { r = fn(j.estado); } finally {
      const diferenca = Math.round(j.estado.fichas - antes);
      delete j.estado.fichas;
      if (diferenca) {
        fichas.mover(chave, diferenca);
        if (renda && diferenca > 0 && !Object.hasOwn(DEMOS, chave)) aoGanhar(chave, diferenca);
        aoMudarFichas();
      }
      if (diferenca && gravarJa) salvarJa(); else salvar();
    }
    return r;
  }

  // Só quem joga: nesta temporada ou nos últimos 30 dias. Conta parada ficava na lista com a fazenda vazia.
  const AMIGO_SOME = 30 * R.DIA;
  // Ganho que a lista de amigos mostra: a mesma conta da tela do dono (R.previsao e F$/s de agora). A taxaHora
  // é só a deste minuto, com o bar vendendo como se a comida não acabasse, e aparecia até o triplo do real.
  // Simula as próximas horas numa cópia, então fica guardado por um minuto.
  const ganhosDe = new Map(); // chave -> { em, taxa, fps }
  function ganhoDe(k, e, t) {
    const c = ganhosDe.get(k);
    if (c && t >= c.em && t - c.em < 60e3) return c;
    const x = structuredClone(e);
    R.avancar(x, t);
    const novo = { em: t, taxa: Math.floor(R.previsao(x, t).total), fps: x.clicker ? R.CK.fpsAgora(x.clicker, R.ctxClicker(x, t), t) : 0 };
    ganhosDe.set(k, novo);
    return novo;
  }
  function amigos(chave) {
    const eu = pegar(chave);
    const t = agora();
    const joga = (k, j) => Object.hasOwn(DEMOS, k) || R.jogouNaTemporada(j.estado) || t - (j.jogouEm || 0) < AMIGO_SOME;
    return [...jogadores].filter(([k, j]) => k !== chave && joga(k, j)).map(([k, j]) => {
      const e = j.estado;
      const p = perfilDe(k);
      const temBarraca = (e.barraca || []).filter(Boolean).length;
      const cargaAtiva = e.carga && !(e.carga.vence != null && e.carga.vence <= t);
      const temAjuda = (cargaAtiva ? R.ajudasAbertasCarga(e).length : 0) + (e.arvores || []).filter(a => a.murcha && a.ajuda && !a.revivida).length;
      const temTroca = (e.trocas || []).length;
      const ganho = ganhoDe(k, e, t);
      const item = { chave: k, nome: j.nome || 'Alguém', taxa: ganho.taxa, fps: ganho.fps, dia: R.diaTemporada(e, t),
        maquinas: e.clicker ? Object.values(e.clicker.maq).reduce((s, n) => s + n, 0) : R.usados(e),
        canteiros: e.canteiros.length, equipe: Object.keys(e.funcionarios).length, ganho: Math.floor(e.ganhoTemporada), ajudouHoje: Boolean(eu.estado.ajudasHoje[k]),
        temBarraca, temAjuda, temTroca };
      if (p?.cor) item.cor = p.cor;
      if (p?.avatarV) { item.avatarV = p.avatarV; if (p.avatarCrop) item.avatarCrop = p.avatarCrop; }
      return item;
    }).sort((a, b) => b.ganho - a.ganho);
  }

  const ACOES_JORNAL = new Set(['porNaBarraca', 'tirarDaBarraca', 'comprarBarraca', 'destacarBarraca', 'encherCaixa', 'pedirAjudaCaixa', 'ajudarCaixa', 'despacharCarga', 'trocarCarga', 'pedirAjudaArvore', 'reviverArvore', 'cortarArvore', 'proporTroca', 'cancelarTroca', 'aceitarTroca', 'doarVila', 'criarPedido', 'cancelarPedido', 'doarPedido', 'regarAmigo', 'aplaudirMural', 'encerrarTemporada', 'pular']);
  const JORNAL_TTL = 3000;
  const ESGOTADO_TTL = R.HORA; // anúncios esgotados/trocados persistem carimbados no Jornal por 1 hora
  let ofertasEsgotadas = [], trocasEsgotadas = [];
  function montarBaseJornal(t) {
    if (cacheJornal && t - cacheJornal.em < JORNAL_TTL) return cacheJornal;
    ofertasEsgotadas = ofertasEsgotadas.filter(x => t - x.em < ESGOTADO_TTL);
    trocasEsgotadas = trocasEsgotadas.filter(x => t - x.em < ESGOTADO_TTL);
    const ofertas = [], ajudas = [], trocas = [];
    for (const [k, j] of jogadores) {
      const e = j.estado;
      const nomeJ = j.nome || 'Alguém';
      const meta = perfilMeta(k, nomeJ);
      (e.barraca || []).forEach((o, vaga) => {
        if (!o) return;
        const destaque = Boolean(e.barracaDestaque && e.barracaDestaque.vaga === vaga && t - e.barracaDestaque.em < R.BARRACA.destaqueDura);
        ofertas.push({ ...meta, vaga, item: o.item, qtd: o.qtd, preco: o.preco, destaque, artesanal: o.artesanal || 0 });
      });
      // Só lê a carga em memória (sem rodar R.avancar em todas as fazendas!) — ignora se já venceu
      if (e.carga && !(e.carga.vence != null && e.carga.vence <= t)) {
        for (const c of R.ajudasAbertasCarga(e)) {
          ajudas.push({ ...meta, tipo: 'caixa', i: c.i, item: c.item, qtd: c.qtd, paga: Math.max(10, Math.round(c.qtd * R.valorDe(c.item) * R.CARGA.premioAjuda)) });
        }
      }
      (e.arvores || []).forEach((a, i) => {
        if (a.murcha && a.ajuda && !a.revivida) ajudas.push({ ...meta, tipo: 'arvore', i, arvore: a.tipo });
      });
      for (const tr of e.trocas || []) {
        trocas.push({ ...meta, id: tr.id, da: tr.da, quer: tr.quer });
      }
    }
    ofertas.sort((a, b) => Number(b.destaque) - Number(a.destaque));
    const todasOfertas = [...ofertas, ...ofertasEsgotadas].slice(0, 60);
    const todasTrocas = [...trocas, ...trocasEsgotadas].slice(0, 40);
    cacheJornal = { em: t, ofertas: todasOfertas, ajudas: ajudas.slice(0, 40), trocas: todasTrocas };
    return cacheJornal;
  }
  const MOTIVO_PRIO = { Pedido: 4, Carga: 3, Banquete: 2, Bar: 1 };
  function amigosQuePrecisamDe(item, excluirChave, t) {
    if (!item || !R.ehNegociavel(item)) return [];
    const ativosLimite = t - 7 * R.DIA;
    const porAmigo = new Map();
    const registrar = (k, nomeAmigo, motivo) => {
      if (!k || k === excluirChave) return;
      const atual = porAmigo.get(k);
      if (!atual || (MOTIVO_PRIO[motivo] || 0) > (MOTIVO_PRIO[atual.motivo] || 0)) {
        porAmigo.set(k, { chave: k, nome: nomeAmigo || 'Amigo', motivo });
      }
    };
    for (const p of pedidos) {
      if (p.chave !== excluirChave && p.item === item && p.recebido < p.qtd) {
        registrar(p.chave, p.nome, 'Pedido');
      }
    }
    for (const [k, j] of jogadores) {
      if (k === excluirChave || Object.hasOwn(DEMOS, k)) continue;
      const e = j.estado;
      if ((e.visto ?? e.ultimo ?? 0) < ativosLimite) continue;
      if (e.carga && !(e.carga.vence != null && e.carga.vence <= t)) {
        if ((e.carga.caixas || []).some(cx => !cx.cheia && cx.item === item)) registrar(k, j.nome, 'Carga');
      }
      if (e.banquete && e.banquete.ate > t) {
        if ((e.banquete.pratos || []).some(pr => !pr.entregue && pr.item === item)) registrar(k, j.nome, 'Banquete');
      }
      if (e.niveis?.bar && R.quanto(e, item) < 2) {
        const harm = R.harmonizacaoAtiva(e, t);
        for (const a of R.CK.ANDARES) {
          if (!R.andarAbertoPara(e, a.id)) continue;
          const h = harm[a.id];
          if (h?.favoritos?.includes(item) && !h.ativos?.includes(item)) {
            registrar(k, j.nome, 'Bar');
            break;
          }
        }
      }
    }
    return [...porAmigo.values()];
  }
  function calcularDemandaVizinhanca(chave, t) {
    const ativosLimite = t - 7 * R.DIA;
    const base = montarBaseJornal(t);
    const ofertaPorItem = new Map();
    for (const o of base.ofertas || []) {
      if (o.esgotado) continue;
      ofertaPorItem.set(o.item, (ofertaPorItem.get(o.item) || 0) + 1);
    }
    const mapa = new Map();
    const marcar = (item, amigoChave, amigoNome, motivo, urgente) => {
      if (!item || !R.ehNegociavel(item)) return;
      let reg = mapa.get(item);
      if (!reg) { reg = { item, amigos: new Map(), urgente: false, motivo }; mapa.set(item, reg); }
      if (!reg.amigos.has(amigoChave)) reg.amigos.set(amigoChave, amigoNome || 'Amigo');
      if (urgente) reg.urgente = true;
      if ((MOTIVO_PRIO[motivo] || 0) > (MOTIVO_PRIO[reg.motivo] || 0)) reg.motivo = motivo;
    };
    for (const [k, j] of jogadores) {
      if (k === chave) continue;
      const e = j.estado;
      if (!Object.hasOwn(DEMOS, k) && (e.visto ?? e.ultimo ?? 0) < ativosLimite) continue;
      if (e.carga && !(e.carga.vence != null && e.carga.vence <= t)) {
        for (const cx of e.carga.caixas || []) {
          if (!cx.cheia) marcar(cx.item, k, j.nome, 'Carga', true);
        }
      }
      if (e.banquete && e.banquete.ate > t) {
        for (const pr of e.banquete.pratos || []) {
          if (!pr.entregue) marcar(pr.item, k, j.nome, 'Banquete', true);
        }
      }
      if (e.niveis?.bar) {
        const harm = R.harmonizacaoAtiva(e, t);
        for (const a of R.CK.ANDARES) {
          if (!R.andarAbertoPara(e, a.id)) continue;
          const h = harm[a.id];
          for (const it of h?.favoritos || []) {
            if (!h.ativos?.includes(it) && R.quanto(e, it) < 2) {
              marcar(it, k, j.nome, 'Bar', false);
            }
          }
        }
      }
    }
    for (const p of pedidos) {
      if (p.chave !== chave && p.recebido < p.qtd) marcar(p.item, p.chave, p.nome, 'Pedido', true);
    }
    return [...mapa.values()]
      .map(r => {
        const ofertantes = ofertaPorItem.get(r.item) || 0;
        return {
          item: r.item,
          amigos: r.amigos.size,
          nomes: [...r.amigos.values()].slice(0, 3),
          urgente: r.urgente,
          motivo: r.motivo,
          ofertantes,
          emFalta: ofertantes === 0,
        };
      })
      .sort((a, b) => Number(b.urgente) - Number(a.urgente) || Number(b.emFalta) - Number(a.emFalta) || (MOTIVO_PRIO[b.motivo] || 0) - (MOTIVO_PRIO[a.motivo] || 0) || b.amigos - a.amigos)
      .slice(0, 6);
  }
  function jornal(chave) {
    const t = agora();
    const base = montarBaseJornal(t);
    const ofertas = base.ofertas.map(o => ({ ...o, ehEu: o.chave === chave }))
      .sort((a, b) => Number(Boolean(a.esgotado)) - Number(Boolean(b.esgotado)) || Number(b.destaque) - Number(a.destaque) || Number(a.ehEu) - Number(b.ehEu));
    const ajudas = base.ajudas.filter(a => a.chave !== chave).map(a => ({ ...a, ehEu: false }));
    const trocas = base.trocas.map(tr => ({ ...tr, ehEu: tr.chave === chave }))
      .sort((a, b) => Number(Boolean(a.esgotado)) - Number(Boolean(b.esgotado)));
    const demanda = calcularDemandaVizinhanca(chave, t);
    return { ofertas, ajudas, trocas, demanda, mutirao: resumoMutirao(chave), vila: resumoVila(chave), pedidos: resumoPedidos(chave), mural: resumoMural(chave), agora: t };
  }

  const inteiro = v => Number.isSafeInteger(v) && v >= 0 && v < 100;
  const de = (obj, id) => typeof id === 'string' && Object.hasOwn(obj, id);

  function conectar(socket, user) {
    let registrado = null;
    const desvincular = k => {
      const set = conectados.get(k);
      if (!set) return;
      set.delete(socket);
      if (!set.size) conectados.delete(k);
    };
    socket.on('disconnect', () => { if (registrado) desvincular(registrado); });
    // Daqui em diante este aparelho recebe os avisos da conta (fama, missão, ajuda…).
    const vincular = chave => {
      if (registrado === chave) return;
      if (registrado) desvincular(registrado);
      registrado = chave;
      if (!conectados.has(chave)) conectados.set(chave, new Set());
      conectados.get(chave).add(socket);
    };
    // O salão das Atividades mostra a missão sem abrir (nem criar) o cassino da conta.
    socket.on('missao-do-dia', cb => {
      const chave = user.accountId ? user.accessId : null;
      if (typeof cb !== 'function') return;
      if (!chave) return cb(null);
      vincular(chave);
      cb(R.verMissao(jogadores.get(chave)?.estado, agora()));
    });
    socket.on('cassino', (pedido, cb) => {
      if (typeof cb !== 'function') return;
      const chave = user.accountId ? user.accessId : null;
      if (!chave) return cb({ erro: 'Entre na sua conta pra ter seu cassino.' });
      vincular(chave);
      const p = pedido && typeof pedido === 'object' ? pedido : {};
      const nome = user.name;
      const j = pegar(chave, nome);
      const t = agora();
      const marcoAntes = R.marcoFazenda(j.estado);
      // o dono passou por aqui: o fazendeiro volta a trabalhar por mais as horas do cofre
      // Fila na porta: conta desde a última vez que a pessoa estava mesmo num jogo (cassino, fazenda ou mesa).
      // p.fundo é o app atualizando sozinho com o cassino fechado: conta o dia, mas não gasta nem corta a fila.
      const fora = p.fundo === true ? 0 : t - (j.estado.presente ?? j.estado.visto ?? t);
      if (j.estado.clicker && R.CK.chegar(j.estado.clicker, fora, t)) salvar();
      if (p.fundo !== true) j.estado.presente = t;
      else j.estado.presente ??= j.estado.visto ?? t; // o visto muda já abaixo
      j.estado.visto = t;
      const rodar = (fn, opcoes) => comFichas(chave, nome, j, fn, opcoes);
      let r = { ok: true };

      switch (p.acao) {
        case 'ver': break;
        case 'coletar': r = rodar(e => R.acoes.coletar(e)); break;
        case 'plantar':
          if (!inteiro(p.i) || !de(R.CULTURAS, p.cultura)) return cb({ erro: 'Escolha a semente.' });
          r = rodar(e => R.acoes.plantar(e, p.i, p.cultura, t)); break;
        case 'plantarVazios': {
          if (!de(R.CULTURAS, p.cultura)) return cb({ erro: 'Escolha a semente.' });
          if (!j.estado.culturas[p.cultura]) { r = { ok: false, erro: 'Semente ainda não liberada.' }; break; }
          let n = 0;
          rodar(e => e.canteiros.forEach((c, i) => { if (!c && R.acoes.plantar(e, i, p.cultura, t).ok) n++; }));
          r = n ? { ok: true, plantados: n } : { ok: false, erro: 'Nenhum canteiro vazio.' };
          break;
        }
        case 'proxima':
          if (!inteiro(p.i) || (p.cultura != null && !de(R.CULTURAS, p.cultura))) return cb({ erro: 'Escolha a semente.' });
          r = rodar(e => R.acoes.proxima(e, p.i, p.cultura ?? null)); break;
        case 'proximaTodos': {
          if (!de(R.CULTURAS, p.cultura)) return cb({ erro: 'Escolha a semente.' });
          if (!j.estado.culturas[p.cultura]) { r = { ok: false, erro: 'Semente ainda não liberada.' }; break; }
          let n = 0;
          rodar(e => e.canteiros.forEach((c, i) => { if (c && R.acoes.proxima(e, i, p.cultura).ok) n++; }));
          r = n ? { ok: true, trocados: n } : { ok: false, erro: 'Nenhum canteiro plantado.' };
          break;
        }
        case 'arrancar':
          if (!inteiro(p.i)) return cb({ erro: 'Escolha o canteiro.' });
          r = rodar(e => R.acoes.arrancar(e, p.i)); break;
        case 'loteCanteiros': {
          if (!Array.isArray(p.indices) || !p.indices.length || p.indices.length > 40 || !p.indices.every(inteiro)) {
            return cb({ erro: 'Selecione pelo menos um canteiro.' });
          }
          if (p.modo !== 'semente' && p.modo !== 'arrancar') return cb({ erro: 'Ação inválida.' });
          if (p.modo === 'semente' && !de(R.CULTURAS, p.cultura)) return cb({ erro: 'Escolha a semente.' });
          r = rodar(e => R.acoes.loteCanteiros(e, p.indices, p.modo, p.cultura, t));
          break;
        }
        case 'colher':
          if (!inteiro(p.i)) return cb({ erro: 'Escolha o canteiro.' });
          r = rodar(e => R.acoes.colher(e, p.i, t));
          if (r.ok) somarMutirao(chave, 'colheitas', 1);
          break;
        case 'colherTudo': {
          let porcoes = 0, venda = 0, colhidos = 0;
          const drops = [];
          rodar(e => e.canteiros.forEach((c, i) => {
            if (c && c.plantado + R.tempoCultura(e, c.cultura, t) <= t) {
              const x = R.acoes.colher(e, i, t);
              if (x.ok) { porcoes += x.porcoes; venda += x.venda; colhidos++; if (x.drop) drops.push(x.drop); }
            }
          }));
          if (colhidos) somarMutirao(chave, 'colheitas', colhidos);
          r = porcoes || venda ? { ok: true, porcoes, venda, drop: drops[0] || null } : { ok: false, erro: 'Nada pronto ainda.' };
          break;
        }
        case 'vender':
          if (!de(R.CULTURAS, p.cultura) || (p.n != null && !(Number.isSafeInteger(p.n) && p.n > 0))) return cb({ erro: 'Escolha o que vender.' });
          r = rodar(e => R.acoes.vender(e, p.cultura, p.n ?? null)); break;
        case 'liberar':
          if (!de(R.CULTURAS, p.cultura)) return cb({ erro: 'Escolha a semente.' });
          r = rodar(e => R.acoes.liberar(e, p.cultura)); break;
        case 'maquina':
          if (!de(R.MAQUINAS, p.id)) return cb({ erro: 'Escolha a máquina.' });
          r = rodar(e => R.acoes.comprarMaquina(e, p.id)); break;
        case 'venderMaquina':
          if (!de(R.MAQUINAS, p.id)) return cb({ erro: 'Escolha a máquina.' });
          r = rodar(e => R.acoes.venderMaquina(e, p.id), { renda: false }); break;
        case 'melhorar':
          if (!de(R.MELHORIAS, p.id)) return cb({ erro: 'Escolha a melhoria.' });
          r = rodar(e => R.acoes.melhorar(e, p.id));
          break;
        case 'legado':
          if (!de(R.LEGADO, p.id)) return cb({ erro: 'Escolha o bônus.' });
          r = rodar(e => R.acoes.legado(e, p.id)); break;
        case 'replantar': r = rodar(e => R.acoes.replantar(e, p.ligar === true)); break;
        case 'contratar':
          if (!de(R.FUNCIONARIOS, p.id)) return cb({ erro: 'Escolha quem contratar.' });
          r = rodar(e => R.acoes.contratar(e, p.id)); break;
        case 'mover': {
          const faz = p.mapa === 'fazenda';
          const pecas = faz ? R.PECAS_FAZENDA : R.PECAS;
          if (!de(pecas, p.tipo) || !inteiro(p.i)) return cb({ erro: 'Escolha a peça.' });
          // temporada 2: andar do prédio (null = térreo)
          r = R.acoes.mover(j.estado, p.tipo, p.i, p.x, p.y, faz ? 'fazenda' : 'cassino', !faz && R.ehAndar(p.andar) ? p.andar : null);
          if (r.ok) salvar();
          break;
        }
        case 'salvarLayoutFazenda': {
          if (!p.layout || typeof p.layout !== 'object' || Array.isArray(p.layout)) return cb({ erro: 'Layout inválido.' });
          r = R.acoes.salvarLayoutFazenda(j.estado, p.layout);
          if (r.ok) salvarJa();
          break;
        }
        case 'salvarLayoutSalao': {
          if (!p.layout || typeof p.layout !== 'object' || Array.isArray(p.layout)) return cb({ erro: 'Layout inválido.' });
          const andar = R.ehAndar(p.andar) ? p.andar : null;
          r = R.acoes.salvarLayoutSalao(j.estado, p.layout, andar);
          if (r.ok) { if (j.estado.clicker) R.porMesas(j.estado); salvarJa(); }
          break;
        }
        case 'girar':
          if (!de(R.PECAS, p.tipo) || !inteiro(p.i)) return cb({ erro: 'Escolha a peça.' });
          r = R.acoes.girar(j.estado, p.tipo, p.i, R.ehAndar(p.andar) ? p.andar : null);
          if (r.ok) salvar();
          break;
        case 'decoracao': {
          const cat = p.categoria;
          const mapa = cat === 'chao' ? R.CHAOS : cat === 'parede' ? R.PAREDES : cat === 'peca' ? R.DECOR_PECAS : null;
          if (!mapa || !de(mapa, p.id)) return cb({ erro: 'Escolha a decoração.' });
          r = rodar(e => R.acoes.decoracao(e, cat, p.id, R.ehAndar(p.andar) ? p.andar : null));
          break;
        }
        case 'removerDecoracao':
          if (!de(R.DECOR_PECAS, p.id)) return cb({ erro: 'Escolha a decoração.' });
          r = rodar(e => R.acoes.removerDecoracao(e, p.id, R.ehAndar(p.andar) ? p.andar : null), { renda: false });
          break;
        case 'alavanca': r = rodar(e => R.acoes.clicar(e, t), { gravarJa: false }); break;
        // Clicker: mexe só no F$ (grava pelo timer, os cliques vêm em rajada); o câmbio põe coins na carteira.
        case 'clicker': {
          const K = R.CK, op = p.op;
          let args = [];
          if (op === 'cambio') { r = rodar(e => R.acoes.clicker(e, 'cambio', [], t)); break; }
          if (op === 'andar') {
            args = [];
          } else if (op === 'comprar') {
            if (!de(K.MAQ, p.id) || ![1, 10, 100, 'max'].includes(p.qtd)) return cb({ erro: 'Escolha a máquina.' });
            args = [p.id, p.qtd];
          } else if (op === 'melhoria') {
            if (!de(K.MELHORIAS, p.id)) return cb({ erro: 'Escolha a melhoria.' });
            args = [p.id];
          } else if (op === 'gerente') {
            if (!de(K.MAQ, p.id)) return cb({ erro: 'Escolha a máquina.' });
            args = [p.id];
          } else if (op === 'cliques') {
            if (!Number.isSafeInteger(p.n) || p.n < 1 || p.n > 100) return cb({ erro: 'Calma!' });
            args = [p.n];
          } else if (op === 'evento') {
            if (!Number.isSafeInteger(p.id)) return cb({ erro: 'Sumiu!' });
            const prato = typeof p.prato === 'string' && (p.prato === 'auto' || de(R.COZINHA, p.prato)) ? p.prato : null;
            r = rodar(e => R.acoes.clicker(e, 'evento', prato ? [p.id, prato] : [p.id], t), { gravarJa: Boolean(prato) }); // prato paga coins
            break;
          } else return cb({ erro: 'Ação inválida.' });
          r = R.acoes.clicker(j.estado, op, args, t);
          if (r.ok) {
            if (r.novas?.length) {
              r.pioneiros = {};
              for (const cid of r.novas) {
                const pos = posicaoPioneiro('cas', cid, chave, t);
                if (pos) r.pioneiros[cid] = pos;
              }
            }
            salvar();
          }
          break;
        }
        case 'patrocinio':
          if (!de(R.PATROCINIOS, p.id)) return cb({ erro: 'Patrocínio inválido.' });
          r = rodar(e => R.acoes.patrocinio(e, p.id, t), { renda: false });
          break;
        case 'importarDegustacao': {
          if (typeof p.andarId !== 'string' || !Object.hasOwn(R.CK.ANDAR, p.andarId)) return cb({ erro: 'Andar inválido.' });
          const estrela = R.harmonizacaoAtiva(j.estado, t)[p.andarId]?.estrela;
          const escasso = Boolean(estrela) && (calcularProdutoresHarm(t)[estrela] || 0) === 0;
          r = rodar(e => R.acoes.importarDegustacao(e, p.andarId, t, { escasso }), { renda: false });
          break;
        }
        case 'bonusDia':
          r = rodar(e => R.acoes.bonusDia(e, t), { renda: false });
          break;
        case 'tutorial':
          r = rodar(e => R.acoes.tutorial(e, p.op, p.id, t), { renda: false });
          break;
        // Cardápio do bar: a lista inteira, na ordem.
        case 'cardapio':
          if (!Array.isArray(p.lista) || p.lista.length > 20) return cb({ erro: 'Cardápio inválido.' });
          r = rodar(e => R.acoes.cardapio(e, p.lista), { renda: false });
          break;
        // ---- Fazenda 5.2: bichos, fábricas, balcão, barraquinha e gorjetas ----
        case 'comprarBicho': {
          if (!de(R.BICHOS, p.tipo)) return cb({ erro: 'Escolha o bicho.' });
          const pos = Number.isSafeInteger(p.x) && Number.isSafeInteger(p.y) ? [p.x, p.y] : null;
          r = rodar(e => R.acoes.comprarBicho(e, p.tipo, pos));
          break;
        }
        case 'alimentar': case 'recolher':
          if (!de(R.BICHOS, p.tipo) || (p.i != null && !inteiro(p.i))) return cb({ erro: 'Escolha o bicho.' });
          r = rodar(e => R.acoes[p.acao](e, p.tipo, p.i ?? null, t)); break;
        case 'melhorarCercado':
          if (!de(R.BICHOS, p.tipo)) return cb({ erro: 'Escolha o cercado.' });
          r = rodar(e => R.acoes.melhorarCercado(e, p.tipo)); break;
        case 'construir': {
          if (!de(R.FABRICAS, p.id)) return cb({ erro: 'Escolha a fábrica.' });
          const pos = Number.isSafeInteger(p.x) && Number.isSafeInteger(p.y) ? [p.x, p.y] : null;
          r = rodar(e => R.acoes.construir(e, p.id, pos));
          break;
        }
        case 'produzir':
          if (!de(R.RECEITAS, p.receita)) return cb({ erro: 'Escolha a receita.' });
          r = rodar(e => R.acoes.produzir(e, p.receita, t)); break;
        case 'recolherFabrica':
          if (!de(R.FABRICAS, p.id)) return cb({ erro: 'Escolha a fábrica.' });
          r = rodar(e => R.acoes.recolherFabrica(e, p.id, t));
          if (r.ok) somarMutirao(chave, 'producoes', r.recolhidos || 1);
          break;
        case 'expandirFila':
          if (!de(R.FABRICAS, p.id)) return cb({ erro: 'Escolha a fábrica.' });
          r = rodar(e => R.acoes.expandirFila(e, p.id)); break;
        case 'venderItem':
          if (!de(R.ITENS, p.item) || (p.n != null && !(Number.isSafeInteger(p.n) && p.n > 0))) return cb({ erro: 'Escolha o que vender.' });
          r = rodar(e => R.acoes.venderItem(e, p.item, p.n ?? null)); break;
        case 'atender': case 'dispensar':
          if (!inteiro(p.i)) return cb({ erro: 'Escolha o pedido.' });
          if ((j.estado.balcao?.[p.i]?.n ?? null) !== (p.n ?? null)) { r = { ok: false, erro: 'Esse vizinho já foi atendido.' }; break; }
          r = rodar(e => R.acoes[p.acao](e, p.i, t));
          if (p.acao === 'atender' && r.ok) somarMutirao(chave, 'entregas', 1);
          break;
        case 'porNaBarraca':
          if (!inteiro(p.vaga) || !R.ehNegociavel(p.item)) return cb({ erro: 'Escolha o que vender.' });
          r = rodar(e => R.acoes.porNaBarraca(e, p.vaga, p.item, p.qtd, p.preco, t));
          if (r.ok && r.oferta) {
            const interessados = amigosQuePrecisamDe(r.oferta.item, chave, t);
            r.notificados = interessados.length;
            for (const alvo of interessados) {
              for (const s of conectados.get(alvo.chave) || []) {
                s.emit('cassino-jornal', {
                  tipo: 'procurado',
                  nome: nome || 'Alguém',
                  item: r.oferta.item,
                  qtd: r.oferta.qtd,
                  preco: r.oferta.preco,
                  motivo: alvo.motivo,
                });
              }
            }
          }
          break;
        case 'destacarBarraca':
          if (!inteiro(p.vaga)) return cb({ erro: 'Escolha a vaga.' });
          r = rodar(e => R.acoes.destacarBarraca(e, p.vaga, t), { gravarJa: false });
          if (r.ok) {
            for (const [k, sockets] of conectados) {
              if (k === chave) continue;
              for (const s of sockets) s.emit('cassino-jornal', { tipo: 'destaque', nome: nome || 'Alguém', item: r.oferta.item, qtd: r.oferta.qtd, preco: r.oferta.preco });
            }
          }
          break;
        // ---- Fazenda 6.0: Cargas Cooperativas, Correio/Vales, Pomar, Trocas 1:1, Decoração e Jornal ----
        case 'jornal': return cb({ jornal: jornal(chave) });
        case 'encherCaixa':
          if (!inteiro(p.i)) return cb({ erro: 'Escolha a caixa.' });
          r = rodar(e => R.acoes.encherCaixa(e, p.i, t));
          if (r.ok) somarMutirao(chave, 'entregas', 1);
          break;
        case 'pedirAjudaCaixa':
          if (!inteiro(p.i)) return cb({ erro: 'Escolha a caixa.' });
          r = rodar(e => R.acoes.pedirAjudaCaixa(e, p.i, t), { gravarJa: false });
          if (r.ok) {
            const c = j.estado.carga?.caixas?.[p.i];
            for (const [k, sockets] of conectados) {
              if (k === chave) continue;
              for (const s of sockets) s.emit('cassino-jornal', { tipo: 'ajuda', nome: nome || 'Alguém', item: c?.item, qtd: c?.qtd });
            }
          }
          break;
        case 'ajudarCaixa': {
          const outro = typeof p.chave === 'string' && p.chave !== chave ? jogadores.get(p.chave) : null;
          if (!outro || !inteiro(p.i)) return cb({ erro: 'Essa carga não existe.' });
          R.avancar(outro.estado, t);
          const caixa = outro.estado.carga?.caixas?.[p.i];
          if (!caixa || caixa.cheia || !caixa.ajuda) return cb({ erro: 'Essa caixa não precisa mais de ajuda.' });
          r = rodar(e => R.acoes.ajudarCaixa(e, caixa, t), { gravarJa: false });
          if (r.ok) {
            R.concluirAjudaCaixaDono(outro.estado, p.i, nome || 'Alguém');
            somarMutirao(chave, 'ajudas', 1);
            somarMutirao(chave, 'entregas', 1);
            somarVila(chave, nome, R.VILA_PONTOS.caixa);
            salvarJa();
            for (const s of conectados.get(p.chave) || []) s.emit('cassino-caixa', { nome: nome || 'Alguém', item: caixa.item, qtd: caixa.qtd });
            r.amigo = { chave: p.chave, nome: outro.nome, estado: visao(outro) };
          }
          break;
        }
        case 'despacharCarga':
          r = rodar(e => R.acoes.despacharCarga(e, t));
          if (r.ok) somarVila(chave, nome, R.VILA_PONTOS.carga);
          break;
        case 'trocarCarga':
          r = rodar(e => R.acoes.trocarCarga(e, t), { gravarJa: false }); break;
        case 'entregarPratoBanquete':
          if (!inteiro(p.i)) return cb({ erro: 'Escolha o prato.' });
          r = rodar(e => R.acoes.entregarPratoBanquete(e, p.i, t));
          if (r.ok && r.completo) {
            somarMutirao(chave, 'entregas', 3);
            somarVila(chave, nome, R.VILA_PONTOS.banquete);
            registrarMural('banquete', chave, nome, `serviu "${r.nome || 'Banquete Gourmet'}"!`);
          }
          break;
        case 'trocarBanquete':
          r = rodar(e => R.acoes.trocarBanquete(e, t), { gravarJa: false }); break;
        case 'resgatarCheckin':
          r = rodar(e => R.acoes.resgatarCheckin(e, t)); break;
        case 'abrirPacote':
          if (!de(R.PACOTES_VALES, p.tipo)) return cb({ erro: 'Escolha o pacote.' });
          r = rodar(e => R.acoes.abrirPacote(e, p.tipo, t)); break;
        case 'plantarArvore': {
          if (!de(R.ARVORES, p.tipo)) return cb({ erro: 'Escolha a árvore.' });
          const pos = Number.isSafeInteger(p.x) && Number.isSafeInteger(p.y) ? [p.x, p.y] : null;
          r = rodar(e => R.acoes.plantarArvore(e, p.tipo, t, pos)); break;
        }
        case 'colherArvore':
          if (!inteiro(p.i)) return cb({ erro: 'Escolha a árvore.' });
          r = rodar(e => R.acoes.colherArvore(e, p.i, t));
          if (r.ok) somarMutirao(chave, 'colheitas', 1);
          break;
        case 'colherTodasArvores': {
          let porcoes = 0, venda = 0, colhidas = 0, bonus = 0;
          const drops = [];
          rodar(e => (e.arvores || []).forEach((a, i) => {
            if (R.arvorePronta(a, t)) {
              const x = R.acoes.colherArvore(e, i, t);
              if (x.ok) {
                porcoes += x.porcoes; venda += x.venda; colhidas++;
                if (x.bonusRevivida) bonus++;
                if (x.drop) drops.push(x.drop);
              }
            }
          }));
          if (colhidas) somarMutirao(chave, 'colheitas', colhidas);
          r = colhidas ? { ok: true, porcoes, venda, colhidas, bonus, drop: drops[0] || null } : { ok: false, erro: 'Nenhuma árvore pronta ainda.' };
          break;
        }
        case 'pedirAjudaArvore':
          if (!inteiro(p.i)) return cb({ erro: 'Escolha a árvore.' });
          r = rodar(e => R.acoes.pedirAjudaArvore(e, p.i), { gravarJa: false }); break;
        case 'cortarArvore':
          if (!inteiro(p.i)) return cb({ erro: 'Escolha a árvore.' });
          r = rodar(e => R.acoes.cortarArvore(e, p.i, t), { gravarJa: false }); break;
        case 'reviverArvore': {
          const outro = typeof p.chave === 'string' && p.chave !== chave ? jogadores.get(p.chave) : null;
          if (!outro || !inteiro(p.i)) return cb({ erro: 'Esse pomar não existe.' });
          R.avancar(outro.estado, t);
          const ar = R.reviverArvoreDono(outro.estado, p.i, t);
          if (!ar) return cb({ erro: 'Essa árvore não precisa mais de ajuda.' });
          r = rodar(e => ({ ok: true, ...R.recompensarReviverArvore(e, t) }), { gravarJa: false });
          somarMutirao(chave, 'ajudas', 1);
          somarVila(chave, nome, R.VILA_PONTOS.arvore);
          salvarJa();
          for (const s of conectados.get(p.chave) || []) s.emit('cassino-arvore', { nome: nome || 'Alguém', arvore: ar.tipo });
          r.amigo = { chave: p.chave, nome: outro.nome, estado: visao(outro) };
          break;
        }
        case 'proporTroca':
          if (!R.ehNegociavel(p.daItem) || !R.ehNegociavel(p.querItem)) return cb({ erro: 'Escolha os itens da troca.' });
          r = rodar(e => R.acoes.proporTroca(e, p.daItem, p.daQtd, p.querItem, p.querQtd), { gravarJa: false }); break;
        case 'cancelarTroca':
          if (!Number.isSafeInteger(p.id)) return cb({ erro: 'Escolha a troca.' });
          r = rodar(e => R.acoes.cancelarTroca(e, p.id), { gravarJa: false }); break;
        case 'aceitarTroca': {
          const outro = typeof p.chave === 'string' && p.chave !== chave ? jogadores.get(p.chave) : null;
          if (!outro || !Number.isSafeInteger(p.id)) return cb({ erro: 'Troca não encontrada.' });
          R.avancar(outro.estado, t);
          const oferta = (outro.estado.trocas || []).find(tr => tr.id === p.id);
          if (!oferta) return cb({ erro: 'Essa troca já foi fechada ou cancelada.' });
          r = rodar(e => R.acoes.aceitarTroca(e, oferta), { renda: false, gravarJa: false });
          if (r.ok) {
            R.concluirTrocaDono(outro.estado, p.id);
            const vales = R.premiarTroca(j.estado, outro.estado, chave, p.chave, t);
            trocasEsgotadas.unshift({ ...perfilMeta(p.chave, outro.nome || 'Alguém'), id: oferta.id, da: oferta.da, quer: oferta.quer, esgotado: true, trocadoPor: nome || 'Alguém', em: t });
            if (trocasEsgotadas.length > 24) trocasEsgotadas.length = 24;
            salvarJa();
            for (const s of conectados.get(p.chave) || []) s.emit('cassino-troca', { nome: nome || 'Alguém', da: oferta.da, quer: oferta.quer, vales: vales.b });
            r.troca = oferta;
            r.vales = vales.a;
          }
          break;
        }
        case 'decoracaoFazenda':
          if (!de(R.DECOR_FAZENDA, p.id)) return cb({ erro: 'Decoração desconhecida.' });
          r = rodar(e => R.acoes.decoracaoFazenda(e, p.id)); break;
        case 'temaFazenda':
          if (!de(R.TEMAS_FAZENDA, p.id)) return cb({ erro: 'Estação desconhecida.' });
          r = rodar(e => R.acoes.temaFazenda(e, p.id));
          break;
        case 'abrirBau': {
          const outro = typeof p.chave === 'string' && p.chave !== chave ? jogadores.get(p.chave) : null;
          if (!outro) return cb({ erro: 'Essa fazenda não existe.' });
          r = rodar(e => R.acoes.abrirBau(e, p.chave, t), { gravarJa: true });
          break;
        }
        case 'resgatarConquista':
          if (typeof p.id !== 'string') return cb({ erro: 'Conquista inválida.' });
          r = rodar(e => R.acoes.resgatarConquista(e, p.id, t), { gravarJa: true });
          if (r.ok) r.pioneiroPos = posicaoPioneiro('faz', p.id, chave, t);
          break;
        case 'conquistasServidor':
          return cb({ ok: true, ...conquistasServidorResumo(chave, t) });
        case 'resgatarMutirao': {
          const mAtual = garantirMutirao();
          const alvo = (mutiraoAnterior && (mutiraoAnterior.contribuicoes?.[chave] || 0) >= 1 && !mutiraoAnterior.resgatados?.[chave])
            ? mutiraoAnterior : mAtual;
          if (alvo.progresso < alvo.meta) { r = { ok: false, erro: 'A meta do mutirão ainda não foi batida.' }; break; }
          if (!(alvo.contribuicoes[chave] >= 1)) { r = { ok: false, erro: 'Participe do mutirão pra resgatar o baú.' }; break; }
          if (alvo.resgatados[chave]) { r = { ok: false, erro: 'Você já resgatou o baú desta semana.' }; break; }
          alvo.resgatados[chave] = true;
          r = rodar(e => {
            const valor = Math.max(500, Math.floor(R.taxaHora(e, t) * 2));
            e.fichas += valor; e.ganhoTemporada += valor;
            const mats = [];
            for (let k = 0; k < 3; k++) {
              const mat = R.sortearMaterial(e, Math.floor(t / 1000) ^ Math.imul(k + 5, 2654435761));
              e.materiais[mat] = (e.materiais[mat] || 0) + 1;
              mats.push(mat);
            }
            return { ok: true, valor, materiais: mats };
          }, { gravarJa: true });
          break;
        }
        case 'tirarDaBarraca':
          if (!inteiro(p.vaga)) return cb({ erro: 'Escolha a vaga.' });
          r = rodar(e => R.acoes.tirarDaBarraca(e, p.vaga)); break;
        case 'contratarEspecialista':
          if (!de(R.ESPECIALISTAS, p.fabrica)) return cb({ erro: 'Escolha a fábrica.' });
          r = rodar(e => R.acoes.contratarEspecialista(e, p.fabrica, t));
          break;
        case 'configurarEspecialista':
          if (!de(R.ESPECIALISTAS, p.fabrica)) return cb({ erro: 'Escolha a fábrica.' });
          r = rodar(e => R.acoes.configurarEspecialista(e, p.fabrica, { pausado: p.pausado, receitas: p.receitas, meta: p.meta }, t), { gravarJa: false }); break;
        case 'contratarMinistro':
          r = rodar(e => R.acoes.contratarMinistro(e, p.diretriz, t));
          if (r.ok && r.primeiraVez) registrarMural('compra', chave, nome, 'nomeou um Ministro da Colheita!');
          break;
        case 'diretrizMinistro':
          r = rodar(e => R.acoes.diretrizMinistro(e, p.diretriz, t), { gravarJa: false }); break;
        case 'travarBar':
          if (!de(R.COZINHA, p.item)) return cb({ erro: 'Escolha o prato.' });
          r = rodar(e => R.acoes.travarBar(e, p.item), { gravarJa: false }); break;
        case 'comprarBarraca': {
          // Compra na barraquinha de um amigo: só vale a oferta que a pessoa viu.
          const outro = typeof p.chave === 'string' && p.chave !== chave ? jogadores.get(p.chave) : null;
          if (!outro || !inteiro(p.vaga)) return cb({ erro: 'Essa barraquinha não existe.' });
          R.avancar(outro.estado, t);
          const oferta = outro.estado.barraca?.[p.vaga];
          if (!oferta || oferta.item !== p.item || oferta.qtd !== p.qtd || oferta.preco !== p.preco) return cb({ erro: 'Alguém comprou antes (ou o preço mudou).' });
          // transferência entre amigos: não conta como renda no ranking (senão dá pra inflar trocando)
          r = rodar(e => R.acoes.comprarDaBarraca(e, oferta), { renda: false, gravarJa: false });
          if (r.ok) {
            const nomeOutro = outro.nome;
            const destaque = Boolean(outro.estado.barracaDestaque && outro.estado.barracaDestaque.vaga === p.vaga && t - outro.estado.barracaDestaque.em < R.BARRACA.destaqueDura);
            comFichas(p.chave, nomeOutro, pegar(p.chave, nomeOutro), e => R.venderDaBarraca(e, p.vaga), { renda: false, gravarJa: false });
            const soc = R.recompensaSocialBarraca(outro.estado, j.estado, oferta, p.chave, chave, t);
            const vilaVendOk = soc.vilaVendedor > 0 ? Boolean(somarVila(p.chave, nomeOutro, soc.vilaVendedor, true)) : false;
            const vilaCompOk = soc.vilaComprador > 0 ? Boolean(somarVila(chave, nome, soc.vilaComprador, true)) : false;
            ofertasEsgotadas.unshift({ ...perfilMeta(p.chave, nomeOutro || 'Alguém'), vaga: p.vaga, item: oferta.item, qtd: oferta.qtd, preco: oferta.preco, destaque, artesanal: oferta.artesanal || 0, esgotado: true, compradoPor: nome || 'Alguém', em: t });
            if (ofertasEsgotadas.length > 30) ofertasEsgotadas.length = 30;
            salvarJa(); // as duas contas de uma vez
            const aviso = { nome: nome || 'Alguém', item: oferta.item, qtd: oferta.qtd, preco: oferta.preco };
            if (soc.valesVendedor > 0) aviso.vales = soc.valesVendedor;
            if (vilaVendOk) aviso.vila = soc.vilaVendedor;
            for (const s of conectados.get(p.chave) || []) s.emit('cassino-barraca', aviso);
            r = { ok: true, valor: oferta.preco, artesanal: oferta.artesanal || 0, vila: vilaCompOk ? soc.vilaComprador : 0, amigo: { chave: p.chave, nome: nomeOutro, estado: visao(outro) } };
          }
          break;
        }
        case 'gorjeta':
          if (!Number.isSafeInteger(p.id)) return cb({ erro: 'O cliente já foi.' });
          r = rodar(e => R.acoes.gorjeta(e, p.id, t)); break;
        case 'visita': r = rodar(e => R.acoes.visita(e, t)); break;
        case 'amigos': return cb({ amigos: amigos(chave) });
        case 'visitar': {
          const outro = typeof p.chave === 'string' && p.chave !== chave ? jogadores.get(p.chave) : null;
          if (!outro) return cb({ erro: 'Esse cassino não existe.' });
          R.avancar(outro.estado, t);
          return cb({
            amigo: {
              chave: p.chave, nome: outro.nome, estado: visao(outro),
              ajudouHoje: Boolean(j.estado.ajudasHoje[p.chave]),
              regouHoje: Boolean(j.estado.regadasDadasHoje?.[p.chave]),
              regadasCheias: (outro.estado.regadasRecebidasHoje || 0) >= R.REGAR.maxRecebidasDia,
            },
          });
        }
        // ---- Social Cooperativo: Cooperativa da Vila (M3), Pedidos da Vizinhança (M2), Regar (M1+) e Mural Vivo ----
        case 'doarVila': {
          if (!R.ehNegociavel(p.item)) return cb({ erro: 'Escolha um item pra doar.' });
          r = rodar(e => R.doarParaVila(e, p.item, t), { gravarJa: false });
          if (r.ok) {
            const sub = somarVila(chave, nome, r.pts, false);
            r.subiu = Boolean(sub?.subiu);
            r.estagio = sub?.estagio || null;
            salvarJa();
          }
          break;
        }
        case 'criarPedido': {
          limparPedidosExpirados(t);
          if (R.marcoFazenda(j.estado) < R.PEDIDO_VIZ.marco) return cb({ erro: `Pedidos da Vizinhança liberam no Marco ${R.PEDIDO_VIZ.marco} (Sítio).` });
          if (pedidos.some(pd => pd.chave === chave)) return cb({ erro: 'Você já tem um pedido aberto na Vila.' });
          if (j.estado.pedidoProxEm && t < j.estado.pedidoProxEm) return cb({ erro: 'Aguarde o intervalo antes de abrir outro pedido.' });
          if (!R.podePedirItem(j.estado, p.item)) return cb({ erro: 'Você só pode pedir itens que já liberou na sua fazenda.' });
          const lim = R.limitePedidoItem(p.item);
          const qtd = Math.max(1, Math.min(lim, Math.floor(Number(p.qtd) || 1)));
          const novo = { id: pedidoSeq++, chave, nome: nome || 'Alguém', item: p.item, qtd, recebido: 0, criadoEm: t, venceEm: t + R.PEDIDO_VIZ.validade, doadores: [] };
          pedidos.push(novo);
          j.estado.pedidoProxEm = t + R.PEDIDO_VIZ.cooldown;
          invalidarJornal();
          salvarJa();
          for (const [k, sockets] of conectados) {
            if (k === chave) continue;
            for (const s of sockets) s.emit('cassino-pedido', { nome: nome || 'Alguém', item: p.item, qtd });
          }
          r = { ok: true, pedido: novo };
          break;
        }
        case 'cancelarPedido': {
          limparPedidosExpirados(t);
          const idx = pedidos.findIndex(pd => pd.chave === chave);
          if (idx < 0) return cb({ erro: 'Você não tem pedido aberto.' });
          pedidos.splice(idx, 1);
          invalidarJornal();
          salvar();
          r = { ok: true };
          break;
        }
        case 'doarPedido': {
          limparPedidosExpirados(t);
          const pd = pedidos.find(x => x.id === Number(p.id));
          if (!pd) return cb({ erro: 'Esse pedido já foi completado ou expirou.' });
          if (pd.chave === chave) return cb({ erro: 'Você não pode doar pro próprio pedido.' });
          const outro = jogadores.get(pd.chave);
          if (!outro) return cb({ erro: 'Vizinho não encontrado.' });
          const falta = pd.qtd - pd.recebido;
          const qtd = Math.max(1, Math.min(falta, Math.floor(Number(p.qtd) || 1)));
          // Pontos, Vale e mutirão contam pelo total do doador nesse pedido (de 1 em 1 rendia mais).
          const dExist = pd.doadores.find(x => x.chave === chave);
          const jaDoado = dExist?.qtd || 0;
          r = rodar(e => R.doarNoPedido(e, pd.item, qtd, t, jaDoado), { gravarJa: false });
          if (r.ok) {
            R.entregarNoPedidoDono(outro.estado, pd.item, qtd);
            pd.recebido += qtd;
            if (dExist) dExist.qtd += qtd; else pd.doadores.push({ chave, nome: nome || 'Alguém', qtd });
            const ptsDe = n => Math.min(R.VILA_PONTOS.pedidoMax, n * R.VILA_PONTOS.pedido);
            const ptsVila = ptsDe(jaDoado + qtd) - ptsDe(jaDoado);
            if (ptsVila > 0) somarVila(chave, nome, ptsVila);
            if (!jaDoado) somarMutirao(chave, 'ajudas', 1);
            const completou = pd.recebido >= pd.qtd;
            if (completou) {
              pedidos = pedidos.filter(x => x.id !== pd.id);
            }
            invalidarJornal();
            salvarJa();
            for (const s of conectados.get(pd.chave) || []) s.emit('cassino-pedido-doacao', { nome: nome || 'Alguém', item: pd.item, qtd, completou });
            r.completou = completou;
            r.ptsVila = ptsVila;
          }
          break;
        }
        case 'regarAmigo': {
          const outro = typeof p.chave === 'string' && p.chave !== chave ? jogadores.get(p.chave) : null;
          if (!outro) return cb({ erro: 'Essa fazenda não existe.' });
          R.avancar(outro.estado, t);
          r = rodar(e => R.regarFazendaAmigo(e, outro.estado, p.chave, t), { gravarJa: false });
          if (r.ok) {
            somarMutirao(chave, 'ajudas', 1);
            somarVila(chave, nome, R.VILA_PONTOS.regar);
            salvarJa();
            for (const s of conectados.get(p.chave) || []) s.emit('cassino-regada', { nome: nome || 'Alguém', turboMin: r.turboMin });
            r.amigo = { chave: p.chave, nome: outro.nome, estado: visao(outro), regouHoje: true, regadasCheias: (outro.estado.regadasRecebidasHoje || 0) >= R.REGAR.maxRecebidasDia };
          }
          break;
        }
        case 'aplaudirMural': {
          const ev = mural.find(x => x.id === Number(p.id));
          if (!ev) return cb({ erro: 'Evento não encontrado.' });
          if (ev.chave === chave) return cb({ erro: 'Você não pode aplaudir o próprio feito.' });
          if (ev.aplausos.includes(chave)) return cb({ erro: 'Você já aplaudiu isso!' });
          ev.aplausos.push(chave);
          let premiou = false;
          rodar(e => {
            if ((e.aplausosHoje || 0) < R.APLAUSOS_DIA) {
              e.aplausosHoje = (e.aplausosHoje || 0) + 1;
              premiou = true;
            }
            return { ok: true };
          }, { gravarJa: false });
          if (premiou) {
            const autor = jogadores.get(ev.chave);
            if (autor && !Object.hasOwn(DEMOS, ev.chave)) {
              comFichas(ev.chave, autor.nome, autor, e => { e.fichas += 25; e.ganhoTemporada += 25; return { ok: true }; }, { renda: false, gravarJa: false });
            }
            somarVila(chave, nome, R.VILA_PONTOS.aplauso);
          }
          invalidarJornal();
          salvarJa();
          r = { ok: true, aplausos: ev.aplausos.length, premiou };
          break;
        }
        case 'ajudar': {
          const outro = typeof p.chave === 'string' && p.chave !== chave ? jogadores.get(p.chave) : null;
          if (!outro) return cb({ erro: 'Esse cassino não existe.' });
          r = rodar(e => R.acoes.ajudar(e, p.chave, t), { gravarJa: false });
          if (r.ok) {
            const nomeOutro = outro.nome;
            const jOutro = pegar(p.chave, nomeOutro);
            const tetoReceptor = Math.max(120, Math.floor(R.taxaHora(jOutro.estado, t) * 0.8));
            const valorReceptor = Math.max(15, Math.min(r.valor, tetoReceptor));
            const recebeu = comFichas(p.chave, nomeOutro, jOutro, e => R.receberAjuda(e, valorReceptor), { gravarJa: false });
            somarMutirao(chave, 'ajudas', 1);
            salvarJa();
            r.amigo = { nome: nomeOutro, valor: recebeu };
            for (const s of conectados.get(p.chave) || []) s.emit('cassino-ajuda', { nome: nome || 'Alguém', valor: recebeu });
          }
          break;
        }
        // Só no servidor de teste (TELINHA_CASSINO_TESTE=1)
        case 'pular':
          if (!teste) return cb({ erro: 'Só no servidor de teste.' });
          if (![R.HORA, R.DIA].includes(p.ms)) return cb({ erro: 'Tempo inválido.' });
          R.recuarTempo(j.estado, p.ms);
          R.avancar(j.estado, t);
          salvar();
          break;
        case 'injetarTeste':
          if (!teste) return cb({ erro: 'Só no servidor de teste.' });
          if (p.tipo === 'coins') {
            fichas.ajustar(chave, 50000);
            aoMudarFichas();
          } else if (p.tipo === 'estrelas') {
            j.estado.estrelas += 10;
          } else if (p.tipo === 'recursos') {
            j.estado.materiais ??= { tabua: 0, prego: 0, corda: 0 };
            j.estado.materiais.tabua = (j.estado.materiais.tabua || 0) + 20;
            j.estado.materiais.prego = (j.estado.materiais.prego || 0) + 20;
            j.estado.materiais.corda = (j.estado.materiais.corda || 0) + 20;
            j.estado.vales = (j.estado.vales || 0) + 30;
          } else if (p.tipo === 'fat' && j.estado.clicker) {
            // F$ pra testar: 1 h de produção ou 10× o saldo, o que for maior (mínimo 1.000)
            const c = j.estado.clicker;
            const mais = Math.max(1e3, c.fat * 10, R.CK.fpsBase(c, R.ctxClicker(j.estado)) * 3600);
            c.fat += mais; c.total += mais;
          } else if (p.tipo === 'evento' && j.estado.clicker) {
            // Dispara um evento na tela na hora (cicla os clientes especiais)
            const c = j.estado.clicker;
            const ordem = Object.keys(R.CK.EVENTOS);
            const idx = (c._evTesteIdx || 0) % ordem.length;
            const tipo = ordem.includes(p.evento) ? p.evento : ordem[idx];
            c._evTesteIdx = idx + 1;
            const id = -((c._evTesteSeq = (c._evTesteSeq || 0) + 1));
            c.eventoTeste = { id, tipo, lugar: 0.25 + (idx * 0.18) % 0.55, sorte: idx % 2 === 0 ? 0.2 : 0.8, de: t - 5e3, ate: t + 25e3 };
          }
          salvarJa();
          break;
        case 'subirMarcoTeste': {
          if (!teste) return cb({ erro: 'Só no servidor de teste.' });
          const e = j.estado;
          const atual = R.marcoFazenda(e);
          if (atual >= 5) return cb({ erro: 'Já está no Marco 5 (máximo)!' });
          const prox = atual + 1;
          e.stats ??= {};
          e.fabricas ??= {};
          e.bichos ??= { galinha: [], vaca: [], abelha: [], porco: [] };
          e.maestria ??= {};
          if (prox >= 2) {
            e.fabricas.moinho ??= { fila: [] };
            e.bichos.galinha ??= [];
            while (e.bichos.galinha.length < 2) e.bichos.galinha.push({ comeu: null, nome: R.NOMES_BICHOS.galinha[e.bichos.galinha.length] });
            e.stats.colheitas = Math.max(e.stats.colheitas || 0, 35);
            e.stats.fabricas = Math.max(e.stats.fabricas || 0, 10);
          }
          if (prox >= 3) {
            e.fabricas.padaria ??= { fila: [] };
            e.stats.fabricas = Math.max(e.stats.fabricas || 0, 120);
            e.niveis.canteiros = Math.max(e.niveis.canteiros || 0, 5); // 10 canteiros
            e.stats.cargas = Math.max(e.stats.cargas || 0, 6);
            e.maestria.moinho = Math.max(e.maestria.moinho || 0, R.MAESTRIA_METAS[0]);
          }
          if (prox >= 4) {
            e.fabricas.cafeteria ??= { fila: [] };
            e.arvores ??= [];
            while (e.arvores.length < 2) e.arvores.push({ tipo: 'laranjeira', colheitas: 0, murcha: false, revivida: false, ajuda: false, pronto: t + R.HORA });
            e.niveis.terreno = Math.max(e.niveis.terreno || 0, 2);
            e.stats.cargas = Math.max(e.stats.cargas || 0, 20);
            e.stats.fabricas = Math.max(e.stats.fabricas || 0, 450);
            e.maestria.moinho = Math.max(e.maestria.moinho || 0, R.MAESTRIA_METAS[1]);
          }
          if (prox >= 5) {
            e.fabricas.laticinio ??= { fila: [] };
            e.fabricas.confeitaria ??= { fila: [] };
            e.bichos.vaca ??= [];
            while (e.bichos.vaca.length < 4) e.bichos.vaca.push({ comeu: null, nome: R.NOMES_BICHOS.vaca[e.bichos.vaca.length] });
            e.niveis.canteiros = Math.max(e.niveis.canteiros || 0, 13); // 18 canteiros
            e.niveis.terreno = Math.max(e.niveis.terreno || 0, 3);
            e.stats.cargas = Math.max(e.stats.cargas || 0, 45);
            e.maestria.moinho = Math.max(e.maestria.moinho || 0, R.MAESTRIA_METAS[1]);
            e.maestria.padaria = Math.max(e.maestria.padaria || 0, R.MAESTRIA_METAS[1]);
            e.maestria.cafeteria = Math.max(e.maestria.cafeteria || 0, R.MAESTRIA_METAS[1]);
          }
          e.marcoMax = Math.max(e.marcoMax || 1, prox);
          const totalC = R.nivel(e, 'canteiros') + R.arvore(e, 'canteiros') + (e.niveis.horta || 0) * R.HORTA_CANTEIROS;
          while (e.canteiros.length < totalC) e.canteiros.push({ cultura: 'trigo', plantado: t });
          R.garantirFazendaLayout(e);
          R.avancar(e, t);
          salvarJa();
          r = { ok: true, marco: R.marcoFazenda(e) };
          break;
        }
        case 'maximizarTeste': {
          if (!teste) return cb({ erro: 'Só no servidor de teste.' });
          const e = j.estado;
          for (const [id, m] of Object.entries(R.MELHORIAS)) e.niveis[id] = m.valores.length - 1;
          for (const c of Object.keys(R.CULTURAS)) e.culturas[c] = true;
          const totalCants = R.nivel(e, 'canteiros') + R.arvore(e, 'canteiros') + (e.niveis.horta || 0) * R.HORTA_CANTEIROS;
          while (e.canteiros.length < totalCants) e.canteiros.push(null);
          const listaCult = Object.keys(R.CULTURAS);
          for (let i = 0; i < e.canteiros.length; i++) {
            if (!e.canteiros[i]) e.canteiros[i] = { cultura: listaCult[i % listaCult.length], plantado: t };
          }
          e.fabricas ??= {};
          e.filas ??= {};
          e.maestria ??= {};
          e.especialistas ??= {};
          for (const id of Object.keys(R.FABRICAS)) {
            e.fabricas[id] ??= { fila: [] };
            if (id !== 'moinho') e.filas[id] = R.FILA_EXTRA_MAX;
            e.maestria[id] = Math.max(e.maestria[id] || 0, R.MAESTRIA_METAS[2]);
            if (!e.especialistas[id]) {
              const recs = Object.entries(R.RECEITAS).filter(([, rec]) => rec.fabrica === id).map(([k]) => k);
              e.especialistas[id] = { pausado: false, receitas: recs.slice(0, 2), meta: 10 };
            }
          }
          e.bichos ??= {};
          for (const [tipo, b] of Object.entries(R.BICHOS)) {
            e.bichos[tipo] ??= [];
            while (e.bichos[tipo].length < b.max) {
              const idx = e.bichos[tipo].length;
              e.bichos[tipo].push({ comeu: t, nome: R.NOMES_BICHOS[tipo]?.[idx] || `${b.nome} ${idx + 1}` });
            }
          }
          e.arvores ??= [];
          const tiposArv = Object.keys(R.ARVORES);
          while (e.arvores.length < R.POMAR_MAX) {
            const tipo = tiposArv[e.arvores.length % tiposArv.length];
            e.arvores.push({ tipo, colheitas: R.ARVORES[tipo].colheitas, murcha: false, revivida: false, ajuda: false, pronto: t });
          }
          e.fazendaDecor ??= {};
          for (const id of Object.keys(R.DECOR_FAZENDA)) e.fazendaDecor[id] = true;
          e.fazendaTemas ??= { primavera: true };
          e.stats ??= {};
          e.stats.colheitas = Math.max(e.stats.colheitas || 0, 100);
          e.stats.fabricas = Math.max(e.stats.fabricas || 0, 500);
          e.stats.cargas = Math.max(e.stats.cargas || 0, 50);
          e.marcoMax = 5;
          for (const id of Object.keys(R.TEMAS_FAZENDA)) e.fazendaTemas[id] = true;
          if (!e.clicker) for (const [id, m] of Object.entries(R.MAQUINAS)) e.maquinas[id] = m.max;
          // clicker: prédio inteiro aberto, 100 de cada máquina e um saldo pra testar a loja
          if (e.clicker) {
            e.clicker.andares = R.CK.COMUNS; e.clicker.vip = true;
            for (const id of R.CK.IDS) e.clicker.maq[id] = Math.max(e.clicker.maq[id] || 0, 100);
            e.clicker.fat = Math.max(e.clicker.fat, 1e18);
            for (const id of Object.keys(R.CK.MELHORIAS)) e.clicker.mel[id] = true;
            R.CK.conferirConquistas(e.clicker);
            // recomeça a arrumação: mostra a planta de cada andar já na sala maior
            recomecarSalao(e);
          }
          e.funcionarios ??= {};
          for (const id of Object.keys(R.FUNCIONARIOS)) e.funcionarios[id] = true;
          R.garantirDecoracao(e);
          for (const id of Object.keys(R.CHAOS)) e.decoracao.chaos[id] = true;
          for (const id of Object.keys(R.PAREDES)) e.decoracao.paredes[id] = true;
          e.estoque ??= {};
          for (const c of listaCult) e.estoque[c] = Math.max(e.estoque[c] || 0, 50);
          e.despensa ??= {};
          const baseDesp = { racao: 30, farinha: 15, acucar: 15, ovo: 12, mel: 10, leite: 12, trufa: 10 };
          for (const [k, q] of Object.entries(baseDesp)) e.despensa[k] = Math.max(e.despensa[k] || 0, q);
          for (const k of Object.keys(R.COZINHA)) {
            if (baseDesp[k]) continue;
            const atual = e.despensa[k] || 0;
            if (atual < 3 && R.totalDespensa(e) + (3 - atual) <= R.capacidadeDespensa(e)) e.despensa[k] = 3;
          }
          e.materiais ??= { tabua: 0, prego: 0, corda: 0 };
          for (const m of Object.keys(R.MATERIAIS)) e.materiais[m] = Math.max(e.materiais[m] || 0, 50);
          e.vales = Math.max(e.vales || 0, 50);
          e.stats ??= { colheitas: 0, bichos: 0, fabricas: 0, cargas: 0, ajudas: 0, baus: 0, trocas: 0 };
          e.stats.colheitas = Math.max(e.stats.colheitas || 0, 100);
          e.stats.fabricas = Math.max(e.stats.fabricas || 0, 100);
          e.stats.cargas = Math.max(e.stats.cargas || 0, 20);
          const faltamCoins = Math.max(0, 250000 - fichas.pegar(chave, nome).saldo);
          if (faltamCoins > 0) {
            fichas.ajustar(chave, faltamCoins);
            aoMudarFichas();
          }
          R.garantirFazenda(e, t);
          R.garantirLayout(e);
          R.garantirFazendaLayout(e);
          invalidarJornal();
          salvarJa();
          break;
        }
        case 'encerrarTemporada': {
          if (!teste) return cb({ erro: 'Só no servidor de teste.' });
          const { novas, estado } = R.fimTemporada(j.estado, t);
          delete estado.fichas;
          const ganho = j.estado.ganhoTemporada;
          j.estado = estado;
          // A temporada nova começa com 5.000 fichas na carteira.
          fichas.ajustar(chave, R.FICHAS_TEMPORADA - fichas.pegar(chave, nome).saldo);
          aoMudarFichas();
          salvar();
          r = { ok: true, novas, ganho };
          break;
        }
        default: return cb({ erro: 'Ação desconhecida.' });
      }
      if (!r.ok) return cb({ erro: r.erro, ...resposta(chave, nome) });
      const marcoDepois = R.marcoFazenda(j.estado);
      if (marcoDepois > marcoAntes) {
        registrarMural('marco', chave, nome, `alcançou o Marco ${marcoDepois} · ${R.MARCOS_FAZENDA[marcoDepois - 1].nome}!`);
      }
      if (ACOES_JORNAL.has(p.acao)) invalidarJornal();
      const { ok, erro, ...extra } = r;
      cb({ ...resposta(chave, nome), resultado: extra });
    });
  }

  // Fama das mesas: os jogos avisam o que a conta apostou (ou 1 mão de poker). Quem ainda
  // não abriu o cassino ganha um na hora, pra fama não se perder.
  // pessoas: contas apostando na mesma rodada (mesa cheia). mesmaMao: dobrar e dividir no 21 dão
  // fama, mas não contam como outra mão na missão do dia.
  function fama(chave, tipo, quanto, { pessoas = 1, mesmaMao = false } = {}) {
    if (typeof chave !== 'string' || !chave || !Object.hasOwn(R.FAMA, tipo)) return;
    const j = pegar(chave);
    if (!(quanto > 0)) return;
    const cheia = pessoas >= R.MESA_CHEIA.pessoas ? R.MESA_CHEIA.mult : 1;
    const nivel = R.registrarFama(j.estado, tipo, quanto * cheia, agora());
    const missao = mesmaMao ? null : R.registrarMissao(j.estado, tipo, agora());
    if (j.estado.clicker) R.CK.chegar(j.estado.clicker, agora() - (j.estado.presente ?? j.estado.visto ?? agora()), agora());
    j.estado.presente = agora(); // jogar nas mesas também é estar aqui: não junta fila
    salvar();
    for (const s of conectados.get(chave) || []) {
      if (nivel) s.emit('cassino-fama', { tipo, nivel });
      if (missao) s.emit('cassino-missao', missao);
    }
  }

  // Contas com fama num tipo de máquina (ex.: 'caca' só sobe apostando na Colheita).
  const comFama = tipo => [...jogadores].filter(([chave, j]) => !Object.hasOwn(DEMOS, chave) && (j.estado.fama?.[tipo] || 0) > 0).map(([chave, j]) => [chave, j.nome]);
  // Bônus do dia, comprado com F$ e aberto na tela dos slots (portais.js e comilanca.js).
  const bonusDia = {
    aposta: R.BONUS_DIA.aposta,
    tem: chave => R.bonusDiaGuardado(jogadores.get(chave)?.estado),
    usar(chave) {
      if (!bonusDia.tem(chave)) return false;
      jogadores.get(chave).estado.bonusDia.guardado = false;
      salvarJa();
      return true;
    },
  };
  return { conectar, gravar, fama, bonusDia, comFama, verificarTemporada, temporada: () => ({ ...temporada }), parar: () => clearInterval(relogio) };
}
