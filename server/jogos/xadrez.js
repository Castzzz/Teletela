// Xadrez na call (Amigos com aposta de Colheita Coins) + Desafio do Chefão (Bot Impossível).
// - Mesa da call: 1 por canal de voz; 2 sentam (Brancas e Pretas), resto assiste ao vivo.
//   Aposta em Colheita Coins (0 a 5.000) e controle de tempo (Sem relógio, 1+0, 3+2, 5+0, 10+0).
//   Quem vence leva o pote (2× aposta); empate devolve a aposta pros dois.
//   Ninguém aposta sem querer: a partida só começa com os dois "prontos" na aposta que estão
//   vendo. Sentar já conta como pronto; mudar a aposta/relógio ou acabar a partida desfaz.
//   Quem cai (ou sai da call) no meio tem VOLTA_MS pra voltar, com o relógio correndo.
//   Plateia: quem assiste aposta num dos dois nos primeiros lances; o pote dos palpites é
//   dividido entre quem acertou (a banca não paga nada, então entregar a partida não dá lucro).
// - Desafio do Chefão (solo, funciona inclusive fora da call): treino grátis (0 coins) ou
//   valendo o Bolão (entrada 100 coins, relógio 3+0, prêmio 100 milhões de coins 1× por conta se vencer!).
import fs from 'node:fs';
import path from 'node:path';
import { FichasStore } from './fichas-store.js';
import * as X from '../../public/xadrez-regras.js';
import { escolherLanceBot, infoBot } from './xadrez-bot.js';

export const APOSTAS = [0, 50, 100, 250, 500, 1000, 2500, 5000];
export const TEMPOS = {
  sem:   { nome: 'Sem relógio', ms: 0,           inc: 0 },
  '1+0': { nome: '1 min',       ms: 60e3,        inc: 0 },
  '3+2': { nome: '3+2',         ms: 3 * 60e3,    inc: 2e3 },
  '5+0': { nome: '5 min',       ms: 5 * 60e3,    inc: 0 },
  '10+0':{ nome: '10 min',      ms: 10 * 60e3,   inc: 0 },
};
export const VOLTA_MS = 60e3;
export const PALPITE_ATE = 10; // meios-lances (5 de cada lado) até fechar os palpites
export const CHEFAO = {
  entrada: 100,
  premio: 100e6, // simbólico: o Stockfish na força máxima não perde (pedido do dono)
  tempoMs: 3 * 60e3, // 3 min sem acréscimo pra dificultar cópia de engine
};

export function criarMesasXadrez({
  io,
  channels,
  fichas = new FichasStore(),
  diretorio = '',
  agora = Date.now,
  relogio = globalThis,
  aoAcertar = () => {},
  aoMudarFichas = () => {},
  botFn = escolherLanceBot,
  bolaoAberto = () => infoBot().stockfish, // sem o Stockfish o Chefão é fácil demais pra valer o bolão
} = {}) {
  const mesas = new Map();     // canal -> mesa PvP
  const botJogos = new Map();  // chave -> partida privada contra o Chefão
  const arquivo = diretorio ? path.join(diretorio, 'xadrez.json') : null;
  let venceramChefao = new Set();

  if (arquivo && fs.existsSync(arquivo)) {
    try {
      const d = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
      if (Array.isArray(d?.venceramChefao)) venceramChefao = new Set(d.venceramChefao);
    } catch {}
  }
  function gravar() {
    if (!arquivo) return;
    const tmp = arquivo + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ version: 1, venceramChefao: [...venceramChefao] }), { mode: 0o600 });
    fs.renameSync(tmp, arquivo);
  }

  const novaMesa = canal => ({
    canal,
    fase: 'espera', // 'espera' | 'jogando' | 'fim'
    aposta: 100,
    tempoId: '5+0',
    assentos: { w: null, b: null }, // { socketId, pessoa, chave, nome, apostaPaga, pronto, caiuEm, timerVolta }
    trocarCores: false, // revanche entre os mesmos dois inverte as cores
    jogo: X.novoJogo(),
    relogios: { w: TEMPOS['5+0'].ms, b: TEMPOS['5+0'].ms },
    turnoDesde: null,
    timer: null,
    empatePropostoPor: null,
    resultado: null, // { vencedor: 'w'|'b'|null, motivo, premio, nomes, palpites }
    partida: 0,
    palpites: [], // { chave, nome, cor, valor }
  });

  const pegarMesa = canal => {
    let m = mesas.get(canal);
    if (!m) { m = novaMesa(canal); mesas.set(canal, m); }
    return m;
  };

  function limparTimer(m) {
    if (m.timer) { relogio.clearTimeout(m.timer); m.timer = null; }
  }

  function relogioAtual(m, t = agora()) {
    const r = { w: m.relogios.w, b: m.relogios.b };
    if (m.fase === 'jogando' && m.turnoDesde != null && TEMPOS[m.tempoId]?.ms > 0) {
      const cor = m.jogo.vez;
      r[cor] = Math.max(0, r[cor] - Math.max(0, t - m.turnoDesde));
    }
    return r;
  }

  const resumoAssento = (a, t) => a && {
    id: a.socketId, nome: a.nome, pronto: a.pronto,
    volta: a.caiuEm == null ? null : Math.max(0, VOLTA_MS - (t - a.caiuEm)), // ms que restam pra voltar
  };

  const palpitesAbertos = m => m.fase === 'jogando' && m.jogo.historico.length < PALPITE_ATE;
  function resumoPalpites(m, chave) {
    const total = m.palpites.reduce((s, p) => s + p.valor, 0);
    const lado = cor => {
      const deles = m.palpites.filter(p => p.cor === cor), soma = deles.reduce((s, p) => s + p.valor, 0);
      return { total: soma, paga: soma ? total / soma : null, pessoas: deles.map(p => ({ nome: p.nome, valor: p.valor })) };
    };
    const meu = chave && m.palpites.find(p => p.chave === chave);
    return { abertos: palpitesAbertos(m), faltam: Math.max(0, PALPITE_ATE - m.jogo.historico.length), w: lado('w'), b: lado('b'), meu: meu ? { cor: meu.cor, valor: meu.valor } : null };
  }

  function resumoMesa(m, socketId = null) {
    const quem = channels?.get(m.canal)?.users.get(socketId);
    const t = agora();
    const cor = m.assentos.w?.socketId === socketId ? 'w' : m.assentos.b?.socketId === socketId ? 'b' : null;
    const rel = relogioAtual(m, t);
    return {
      canal: m.canal,
      fase: m.fase,
      aposta: m.aposta,
      tempoId: m.tempoId,
      assentos: {
        w: resumoAssento(m.assentos.w, t),
        b: resumoAssento(m.assentos.b, t),
      },
      eu: cor,
      tab: m.jogo.tab,
      vez: m.jogo.vez,
      roque: m.jogo.roque,
      ep: m.jogo.ep,
      xeque: X.emXeque(m.jogo, m.jogo.vez),
      historico: m.jogo.historico,
      capturas: m.jogo.capturas,
      vantagem: X.vantagemMaterial(m.jogo.tab),
      relogios: rel,
      tempoTotal: TEMPOS[m.tempoId]?.ms || 0,
      empatePropostoPor: m.empatePropostoPor,
      resultado: m.resultado,
      partida: m.partida,
      palpites: resumoPalpites(m, quem?.accountId ? quem.accessId : null),
      agora: t,
    };
  }

  function difundir(m) {
    if (!io) return;
    const sala = channels?.get(m.canal);
    if (!sala) return;
    for (const [id, u] of sala.users) {
      // Quem joga ou deu palpite recebe o saldo junto: o prêmio pode vir de um lance do outro.
      const chave = u.accountId ? u.accessId : null;
      const envolvido = chave && (corDoSocket(m, id) || m.palpites.some(p => p.chave === chave));
      io.to(id).emit('mesa-xadrez', { canal: m.canal, mesa: resumoMesa(m, id), ...(envolvido ? { carteira: fichas.resumo(chave, u.name) } : {}) });
    }
  }

  // Divide o pote da plateia. Devolve tudo se empatou, se ninguém apostou contra (ou ninguém
  // acertou) e se a partida acabou antes de os palpites fecharem sem ser no mate.
  function pagarPalpites(m, vencedor, motivo) {
    if (!m.palpites.length) return null;
    const certos = m.palpites.filter(p => p.cor === vencedor);
    const total = m.palpites.reduce((s, p) => s + p.valor, 0), soma = certos.reduce((s, p) => s + p.valor, 0);
    const devolve = !vencedor || !soma || soma === total || (m.jogo.historico.length < PALPITE_ATE && motivo !== 'mate');
    const pagos = m.palpites.map(p => devolve ? p.valor : p.cor === vencedor ? Math.floor(total * p.valor / soma) : 0);
    // A sobra do arredondamento vai pra quem pôs mais entre os que acertaram.
    if (!devolve) pagos[m.palpites.indexOf(certos.reduce((a, b) => (b.valor > a.valor ? b : a)))] += total - pagos.reduce((s, v) => s + v, 0);
    m.palpites.forEach((p, i) => {
      if (pagos[i]) fichas.mover(p.chave, pagos[i]);
      aoAcertar(p.chave, 'xadrez-palpite', p.valor, pagos[i]);
    });
    aoMudarFichas();
    return { devolvido: devolve, pessoas: m.palpites.map((p, i) => ({ nome: p.nome, cor: p.cor, valor: p.valor, pago: pagos[i] })) };
  }

  function finalizarMesa(m, vencedor, motivo) {
    if (m.fase !== 'jogando') return;
    limparTimer(m);
    const t = agora();
    const rel = relogioAtual(m, t);
    m.relogios = rel;
    m.turnoDesde = null;
    m.fase = 'fim';
    m.empatePropostoPor = null;

    const w = m.assentos.w, b = m.assentos.b;
    const apW = w?.apostaPaga || 0, apB = b?.apostaPaga || 0;
    const pote = apW + apB;
    let premio = 0;

    if (pote > 0) {
      if (vencedor === 'w' && w?.chave) {
        premio = pote;
        fichas.mover(w.chave, pote);
        aoAcertar(w.chave, 'xadrez', apW, pote);
        if (b?.chave) aoAcertar(b.chave, 'xadrez', apB, 0);
      } else if (vencedor === 'b' && b?.chave) {
        premio = pote;
        fichas.mover(b.chave, pote);
        aoAcertar(b.chave, 'xadrez', apB, pote);
        if (w?.chave) aoAcertar(w.chave, 'xadrez', apW, 0);
      } else {
        // Empate: devolve a aposta pra cada um
        if (w?.chave && apW) { fichas.mover(w.chave, apW); aoAcertar(w.chave, 'xadrez', apW, apW); }
        if (b?.chave && apB) { fichas.mover(b.chave, apB); aoAcertar(b.chave, 'xadrez', apB, apB); }
      }
      if (w) w.apostaPaga = 0;
      if (b) b.apostaPaga = 0;
      aoMudarFichas();
    }
    if (w) w.pronto = false;
    if (b) b.pronto = false;
    m.trocarCores = true;

    m.resultado = { vencedor, motivo, premio, nomes: { w: w?.nome || '', b: b?.nome || '' }, palpites: pagarPalpites(m, vencedor, motivo) };
    for (const cor of ['w', 'b']) if (m.assentos[cor]?.caiuEm != null) esvaziar(m, cor); // não voltou: libera a cadeira
    difundir(m);
  }

  function agendarRelogio(m) {
    limparTimer(m);
    if (m.fase !== 'jogando' || !(TEMPOS[m.tempoId]?.ms > 0)) return;
    const cor = m.jogo.vez;
    const falta = Math.max(20, m.relogios[cor]);
    m.turnoDesde = agora();
    m.timer = relogio.setTimeout(() => {
      if (m.fase !== 'jogando' || m.jogo.vez !== cor) return;
      m.relogios[cor] = 0;
      const rival = X.oposta(cor);
      const vencedor = X.temMaterialDeMate(m.jogo.tab, rival) ? rival : null;
      finalizarMesa(m, vencedor, vencedor ? 'tempo' : 'tempo-material');
    }, falta);
  }

  function esvaziar(m, cor) {
    if (m.assentos[cor]?.timerVolta) relogio.clearTimeout(m.assentos[cor].timerVolta);
    m.assentos[cor] = null;
    m.trocarCores = false;
    if (m.fase === 'fim' && !m.assentos.w && !m.assentos.b) { m.palpites = []; if (!channels?.get(m.canal)?.users.size) limparTabuleiro(m); }
  }

  // Passa a cadeira pra conexão nova da mesma pessoa.
  function reassumir(m, cor, socketId) {
    const a = m.assentos[cor];
    if (a.timerVolta) relogio.clearTimeout(a.timerVolta);
    a.socketId = socketId; a.caiuEm = null; a.timerVolta = null;
  }

  const corDoSocket = (m, id) => (m.assentos.w?.socketId === id ? 'w' : m.assentos.b?.socketId === id ? 'b' : null);

  function limparTabuleiro(m) {
    m.fase = 'espera'; m.resultado = null; m.trocarCores = false; m.jogo = X.novoJogo();
    m.relogios = { w: TEMPOS[m.tempoId].ms, b: TEMPOS[m.tempoId].ms };
  }

  // Começa se os dois estiverem prontos. Faltou saldo: desfaz o "pronto" e devolve o erro.
  function tentarIniciar(m) {
    const { w, b } = m.assentos;
    if (!w?.pronto || !b?.pronto) return null;
    if (m.trocarCores) { m.assentos.w = b; m.assentos.b = w; }
    const ini = iniciarPartida(m);
    if (ini.ok) { m.trocarCores = false; return null; }
    m.assentos.w = w; m.assentos.b = b;
    w.pronto = b.pronto = false;
    return ini.erro;
  }

  function iniciarPartida(m) {
    const w = m.assentos.w, b = m.assentos.b;
    if (!w || !b) return { ok: false, erro: 'Falta jogador.' };
    if (w.chave && w.chave === b.chave) return { ok: false, erro: 'Os dois lados estão com a mesma conta.' };
    if (m.aposta > 0) {
      if (!w.chave || !b.chave) return { ok: false, erro: 'Os dois jogadores precisam estar em uma conta pra apostar coins.' };
      if (fichas.pegar(w.chave, w.nome).saldo < m.aposta) return { ok: false, erro: `${w.nome} não tem ${m.aposta} coins.` };
      if (fichas.pegar(b.chave, b.nome).saldo < m.aposta) return { ok: false, erro: `${b.nome} não tem ${m.aposta} coins.` };
      fichas.mover(w.chave, -m.aposta);
      fichas.mover(b.chave, -m.aposta);
      w.apostaPaga = m.aposta;
      b.apostaPaga = m.aposta;
      aoMudarFichas();
    } else {
      w.apostaPaga = 0;
      b.apostaPaga = 0;
    }
    const cfg = TEMPOS[m.tempoId] || TEMPOS['5+0'];
    m.jogo = X.novoJogo();
    m.relogios = { w: cfg.ms, b: cfg.ms };
    m.fase = 'jogando';
    m.resultado = null;
    m.empatePropostoPor = null;
    m.partida++;
    m.palpites = [];
    agendarRelogio(m);
    difundir(m);
    return { ok: true };
  }

  // ---- Modo Chefão (Bot Impossível, privado por conta) ----
  function resumoBot(chave, nome) {
    const b = botJogos.get(chave);
    const t = agora();
    const info = infoBot();
    if (!b) {
      return {
        ativo: false,
        info,
        chefao: CHEFAO,
        jaVenceu: venceramChefao.has(chave),
        bolao: bolaoAberto(),
      };
    }
    let relJog = b.relogioJog;
    if (b.fase === 'jogando' && b.valendo && b.jogo.vez === b.corJogador && b.turnoDesde != null) {
      relJog = Math.max(0, relJog - Math.max(0, t - b.turnoDesde));
    }
    return {
      ativo: true,
      fase: b.fase,
      valendo: b.valendo,
      corJogador: b.corJogador,
      pensando: b.pensando,
      tab: b.jogo.tab,
      vez: b.jogo.vez,
      roque: b.jogo.roque,
      ep: b.jogo.ep,
      xeque: X.emXeque(b.jogo, b.jogo.vez),
      historico: b.jogo.historico,
      capturas: b.jogo.capturas,
      vantagem: X.vantagemMaterial(b.jogo.tab),
      relogioJog: relJog,
      tempoTotal: b.valendo ? CHEFAO.tempoMs : 0,
      resultado: b.resultado,
      info,
      chefao: CHEFAO,
      jaVenceu: venceramChefao.has(chave),
      bolao: bolaoAberto(),
      nomeJogador: nome,
      agora: t,
    };
  }

  function limparTimerBot(b) {
    if (b?.timer) { relogio.clearTimeout(b.timer); b.timer = null; }
  }

  function encerrarBot(b, vencedor, motivo) {
    if (b.fase !== 'jogando') return;
    limparTimerBot(b);
    b.fase = 'fim';
    b.pensando = false;
    b.turnoDesde = null;
    let premio = 0;
    if (b.valendo && b.entradaPaga > 0) {
      if (vencedor === b.corJogador) {
        if (!venceramChefao.has(b.chave)) {
          premio = CHEFAO.premio;
          venceramChefao.add(b.chave);
          gravar();
        } else {
          premio = b.entradaPaga * 2;
        }
        fichas.mover(b.chave, premio);
        aoAcertar(b.chave, 'xadrez-bot', b.entradaPaga, premio);
      } else if (vencedor === null) {
        // Empate: devolve a entrada
        premio = b.entradaPaga;
        fichas.mover(b.chave, b.entradaPaga);
        aoAcertar(b.chave, 'xadrez-bot', b.entradaPaga, b.entradaPaga);
      } else {
        aoAcertar(b.chave, 'xadrez-bot', b.entradaPaga, 0);
      }
      b.entradaPaga = 0;
      aoMudarFichas();
    }
    b.resultado = { vencedor, motivo, premio };
    if (b.socket) {
      b.socket.emit('xadrez-bot', {
        bot: resumoBot(b.chave, b.nome),
        carteira: fichas.resumo(b.chave, b.nome),
      });
    }
  }

  function agendarRelogioBot(b) {
    limparTimerBot(b);
    if (b.fase !== 'jogando' || !b.valendo || b.jogo.vez !== b.corJogador) return;
    b.turnoDesde = agora();
    b.timer = relogio.setTimeout(() => {
      if (b.fase !== 'jogando' || b.jogo.vez !== b.corJogador) return;
      b.relogioJog = 0;
      encerrarBot(b, X.oposta(b.corJogador), 'tempo');
    }, Math.max(20, b.relogioJog));
  }

  async function turnoDoBot(b) {
    if (b.fase !== 'jogando' || b.jogo.vez === b.corJogador) return;
    b.pensando = true;
    if (b.socket) b.socket.emit('xadrez-bot', { bot: resumoBot(b.chave, b.nome) });
    const geracao = b.geracao;
    try {
      const uci = await botFn(b.jogo, { movetimeMs: 1000, soStockfish: b.valendo });
      if (b.fase !== 'jogando' || b.geracao !== geracao) return;
      b.pensando = false;
      if (!uci) {
        const res = X.resultado(b.jogo);
        return encerrarBot(b, res?.vencedor ?? null, res?.motivo || 'afogamento');
      }
      const r = X.aplicarLance(b.jogo, uci);
      if (!r.ok) return encerrarBot(b, null, 'erro-bot'); // defeito do bot devolve a entrada, não dá o bolão
      b.jogo = r.estado;
      const fim = X.resultado(b.jogo);
      if (fim) return encerrarBot(b, fim.vencedor, fim.motivo);
      agendarRelogioBot(b);
      if (b.socket) b.socket.emit('xadrez-bot', { bot: resumoBot(b.chave, b.nome) });
    } catch {
      if (b.fase === 'jogando' && b.geracao === geracao) {
        b.pensando = false;
        encerrarBot(b, null, 'erro-bot');
      }
    }
  }

  // Saiu da call ou caiu. No meio da partida a cadeira fica guardada por VOLTA_MS.
  function sairDaCall(socketId, canal) {
    const m = canal && mesas.get(canal);
    const cor = m && corDoSocket(m, socketId);
    if (!cor) return;
    const a = m.assentos[cor];
    // A conexão nova pode entrar antes de o servidor notar que a antiga morreu.
    const outra = a.pessoa && [...(channels?.get(canal)?.users || [])].find(([id, u]) => id !== socketId && u.accessId === a.pessoa);
    if (outra) reassumir(m, cor, outra[0]);
    else if (m.fase !== 'jogando') esvaziar(m, cor);
    else {
      a.caiuEm = agora();
      a.timerVolta = relogio.setTimeout(() => {
        if (m.assentos[cor] !== a || a.caiuEm == null || m.fase !== 'jogando') return;
        const rival = X.oposta(cor);
        // Os dois fora: ninguém perde.
        finalizarMesa(m, m.assentos[rival]?.caiuEm != null ? null : rival, 'abandono');
      }, VOLTA_MS);
      a.timerVolta?.unref?.(); // não segura o servidor na hora de fechar
    }
    difundir(m);
  }

  function conectar(socket, user) {
    const chave = user.accountId ? user.accessId : null;
    const carteira = () => (chave ? fichas.resumo(chave, user.name) : null);

    socket.on('jogar-xadrez', (p, cb) => {
      if (typeof cb !== 'function') return;
      const acao = p?.acao;

      // ---- Ações do Desafio do Chefão (funcionam dentro ou fora da call) ----
      if (acao === 'ver-bot') {
        if (!chave) return cb({ bot: { ativo: false, info: infoBot(), chefao: CHEFAO, jaVenceu: false, bolao: bolaoAberto() } });
        const b = botJogos.get(chave);
        if (b) b.socket = socket;
        return cb({ bot: resumoBot(chave, user.name), carteira: carteira() });
      }
      if (acao === 'iniciar-bot') {
        if (!chave) return cb({ erro: 'Entre na sua conta pra desafiar o Chefão.' });
        const valendo = Boolean(p.valendo);
        if (valendo && !bolaoAberto()) return cb({ erro: 'O bolão está fechado agora. O treino continua aberto.' });
        const corJogador = p.cor === 'b' ? 'b' : 'w';
        const anterior = botJogos.get(chave);
        if (anterior) {
          if (anterior.fase === 'jogando' && anterior.valendo && anterior.entradaPaga > 0) {
            // Desistiu da anterior valendo
            encerrarBot(anterior, X.oposta(anterior.corJogador), 'desistencia');
          } else {
            limparTimerBot(anterior);
            anterior.fase = 'fim'; // o bot pode estar pensando nela ainda
          }
        }
        let entradaPaga = 0;
        if (valendo) {
          if (fichas.pegar(chave, user.name).saldo < CHEFAO.entrada) {
            return cb({ erro: `Você precisa de ${CHEFAO.entrada} coins pra desafiar o Chefão valendo o bolão.` });
          }
          fichas.mover(chave, -CHEFAO.entrada);
          entradaPaga = CHEFAO.entrada;
          aoMudarFichas();
        }
        const b = {
          chave, nome: user.name, socket,
          fase: 'jogando', valendo, corJogador, entradaPaga,
          jogo: X.novoJogo(),
          relogioJog: valendo ? CHEFAO.tempoMs : 0,
          turnoDesde: null, timer: null, pensando: false, resultado: null,
          geracao: (anterior?.geracao || 0) + 1,
        };
        botJogos.set(chave, b);
        if (corJogador === 'w') agendarRelogioBot(b);
        else turnoDoBot(b);
        return cb({ bot: resumoBot(chave, user.name), carteira: carteira() });
      }
      if (acao === 'mover-bot') {
        if (!chave) return cb({ erro: 'Entre na sua conta.' });
        const b = botJogos.get(chave);
        if (!b || b.fase !== 'jogando') return cb({ erro: 'Nenhuma partida ativa contra o Chefão.' });
        if (b.pensando || b.jogo.vez !== b.corJogador) return cb({ erro: 'Aguarde o lance do Chefão.' });
        b.socket = socket;
        const t = agora();
        if (b.valendo && b.turnoDesde != null) {
          b.relogioJog = Math.max(0, b.relogioJog - Math.max(0, t - b.turnoDesde));
          if (b.relogioJog <= 0) {
            encerrarBot(b, X.oposta(b.corJogador), 'tempo');
            return cb({ bot: resumoBot(chave, user.name), carteira: carteira() });
          }
        }
        limparTimerBot(b);
        const r = X.aplicarLance(b.jogo, { de: p.de, para: p.para, promo: p.promo });
        if (!r.ok) {
          agendarRelogioBot(b);
          return cb({ erro: r.erro, bot: resumoBot(chave, user.name) });
        }
        b.jogo = r.estado;
        const fim = X.resultado(b.jogo);
        if (fim) {
          encerrarBot(b, fim.vencedor, fim.motivo);
          return cb({ bot: resumoBot(chave, user.name), carteira: carteira() });
        }
        cb({ bot: resumoBot(chave, user.name), carteira: carteira() });
        turnoDoBot(b);
        return;
      }
      if (acao === 'desistir-bot') {
        if (!chave) return cb({ erro: 'Entre na sua conta.' });
        const b = botJogos.get(chave);
        if (!b || b.fase !== 'jogando') return cb({ bot: resumoBot(chave, user.name) });
        b.socket = socket;
        encerrarBot(b, X.oposta(b.corJogador), 'desistencia');
        return cb({ bot: resumoBot(chave, user.name), carteira: carteira() });
      }

      // ---- Ações da Mesa da Call (Amigos) ----
      // Só a mesa da call em que a pessoa está (senão dava pra ver e sentar em canal privado).
      const canal = user.channelId;
      if (!canal || (p?.canal && p.canal !== canal) || !channels?.get(canal)?.users.has(socket.id)) return cb({ erro: 'Entre numa call pra jogar na mesa.' });
      const m = pegarMesa(canal);
      // Voltou depois de cair: qualquer pedido (o app pede 'ver' ao entrar na call) devolve a cadeira.
      const perdida = !corDoSocket(m, socket.id) && user.accessId && ['w', 'b'].find(c => m.assentos[c]?.caiuEm != null && m.assentos[c].pessoa === user.accessId);
      if (perdida) { reassumir(m, perdida, socket.id); difundir(m); }

      if (acao === 'ver') {
        return cb({ mesa: resumoMesa(m, socket.id), carteira: carteira() });
      }
      if (acao === 'configurar') {
        if (m.fase === 'jogando') return cb({ erro: 'Não dá pra mudar com a partida em andamento.' });
        // De fora, só com a mesa vazia.
        if (!corDoSocket(m, socket.id) && (m.assentos.w || m.assentos.b)) return cb({ erro: 'Só quem está sentado muda a aposta e o relógio.', mesa: resumoMesa(m, socket.id) });
        if (p.aposta != null) {
          if (!APOSTAS.includes(p.aposta)) return cb({ erro: 'Valor de aposta inválido.' });
          m.aposta = p.aposta;
        }
        if (p.tempoId != null) {
          if (!Object.hasOwn(TEMPOS, p.tempoId)) return cb({ erro: 'Tempo inválido.' });
          m.tempoId = p.tempoId;
          m.relogios = { w: TEMPOS[m.tempoId].ms, b: TEMPOS[m.tempoId].ms };
        }
        // Mudou o combinado: com os dois sentados, os dois confirmam de novo.
        if (m.assentos.w && m.assentos.b) m.assentos.w.pronto = m.assentos.b.pronto = false;
        difundir(m);
        return cb({ mesa: resumoMesa(m, socket.id) });
      }
      if (acao === 'sentar') {
        if (m.fase === 'jogando') return cb({ erro: 'A partida já começou.' });
        const cor = p.cor === 'b' ? 'b' : 'w';
        if (m.assentos[cor] && m.assentos[cor].socketId !== socket.id) return cb({ erro: 'Esse lado já está ocupado.' });
        if (Number.isInteger(p.aposta) ? p.aposta !== m.aposta : m.aposta > 0) return cb({ erro: 'A aposta mudou. Confira e sente de novo.', mesa: resumoMesa(m, socket.id) });
        // Vale também sem aposta: a mesma dupla podia sentar de graça e depois mudar pra valendo.
        if (chave && m.assentos[X.oposta(cor)]?.chave === chave && m.assentos[X.oposta(cor)].socketId !== socket.id) return cb({ erro: 'Você já está sentado do outro lado em outro aparelho.' });
        if (m.aposta > 0) {
          if (!chave) return cb({ erro: 'Entre na sua conta pra jogar valendo coins.' });
          if (fichas.pegar(chave, user.name).saldo < m.aposta) return cb({ erro: `Você precisa de ${m.aposta} coins pra sentar.` });
        }
        // Se estava sentado do outro lado, troca
        const outro = X.oposta(cor);
        if (m.assentos[outro]?.socketId === socket.id) m.assentos[outro] = null;
        if (m.fase === 'fim') limparTabuleiro(m);
        m.trocarCores = false;
        m.assentos[cor] = { socketId: socket.id, pessoa: user.accessId || null, chave, nome: user.name, apostaPaga: 0, pronto: true, caiuEm: null, timerVolta: null };
        const erro = tentarIniciar(m);
        if (m.fase !== 'jogando') difundir(m);
        return cb({ ...(erro ? { erro } : {}), mesa: resumoMesa(m, socket.id), carteira: carteira() });
      }
      if (acao === 'levantar') {
        const cor = m.assentos.w?.socketId === socket.id ? 'w' : m.assentos.b?.socketId === socket.id ? 'b' : null;
        if (!cor) return cb({ mesa: resumoMesa(m, socket.id) });
        if (m.fase === 'jogando') return cb({ erro: 'Use Desistir pra sair no meio da partida.' });
        esvaziar(m, cor);
        if (m.fase === 'fim' && !m.assentos.w && !m.assentos.b) limparTabuleiro(m);
        difundir(m);
        return cb({ mesa: resumoMesa(m, socket.id) });
      }
      // Confirma a partida (ou a revanche) na aposta que a pessoa está vendo.
      if (acao === 'pronto') {
        if (m.fase === 'jogando') return cb({ erro: 'A partida já começou.' });
        const cor = corDoSocket(m, socket.id);
        if (!cor) return cb({ erro: 'Sente num lado primeiro.' });
        if (p.aposta !== m.aposta) return cb({ erro: 'A aposta mudou. Confira e confirme de novo.', mesa: resumoMesa(m, socket.id) });
        m.assentos[cor].pronto = p.pronto !== false;
        const erro = tentarIniciar(m);
        if (m.fase !== 'jogando') difundir(m);
        return cb({ ...(erro ? { erro } : {}), mesa: resumoMesa(m, socket.id), carteira: carteira() });
      }
      if (acao === 'mover') {
        if (m.fase !== 'jogando') return cb({ erro: 'Nenhuma partida em andamento.' });
        const cor = m.assentos.w?.socketId === socket.id ? 'w' : m.assentos.b?.socketId === socket.id ? 'b' : null;
        if (!cor || cor !== m.jogo.vez) return cb({ erro: 'Não é a sua vez.' });
        const cfg = TEMPOS[m.tempoId];
        const restam = relogioAtual(m)[cor];
        if (cfg?.ms > 0 && restam <= 0) {
          m.relogios[cor] = 0;
          const rival = X.oposta(cor);
          const venc = X.temMaterialDeMate(m.jogo.tab, rival) ? rival : null;
          finalizarMesa(m, venc, venc ? 'tempo' : 'tempo-material');
          return cb({ mesa: resumoMesa(m, socket.id), carteira: carteira() });
        }
        const r = X.aplicarLance(m.jogo, { de: p.de, para: p.para, promo: p.promo });
        if (!r.ok) return cb({ erro: r.erro, mesa: resumoMesa(m, socket.id) });
        // Só lance válido mexe no relógio (o ilegal descontava o mesmo tempo duas vezes).
        if (cfg?.ms > 0) m.relogios[cor] = restam + cfg.inc;
        m.turnoDesde = null;
        m.jogo = r.estado;
        m.empatePropostoPor = null;
        const fim = X.resultado(m.jogo);
        if (fim) {
          finalizarMesa(m, fim.vencedor, fim.motivo);
          return cb({ mesa: resumoMesa(m, socket.id), carteira: carteira() });
        }
        agendarRelogio(m);
        difundir(m);
        return cb({ mesa: resumoMesa(m, socket.id), carteira: carteira() });
      }
      if (acao === 'palpite') {
        if (!chave) return cb({ erro: 'Entre na sua conta pra apostar.' });
        if (corDoSocket(m, socket.id) || [m.assentos.w, m.assentos.b].some(a => a?.chave === chave)) return cb({ erro: 'Quem joga não aposta na plateia.' });
        if (!palpitesAbertos(m) || p.partida !== m.partida) return cb({ erro: 'Os palpites dessa partida já fecharam.', mesa: resumoMesa(m, socket.id) });
        if (!['w', 'b'].includes(p.cor) || !p.valor || !APOSTAS.includes(p.valor)) return cb({ erro: 'Palpite inválido.' });
        const meu = m.palpites.find(x => x.chave === chave);
        if (meu && meu.cor !== p.cor) return cb({ erro: `Você já apostou em ${m.assentos[meu.cor]?.nome || 'outra pessoa'}.` });
        if (fichas.pegar(chave, user.name).saldo < p.valor) return cb({ erro: `Você não tem ${p.valor} coins.` });
        fichas.mover(chave, -p.valor);
        if (meu) meu.valor += p.valor;
        else m.palpites.push({ chave, nome: user.name, cor: p.cor, valor: p.valor });
        aoMudarFichas();
        difundir(m);
        return cb({ mesa: resumoMesa(m, socket.id), carteira: carteira() });
      }
      if (acao === 'desistir') {
        if (m.fase !== 'jogando') return cb({ erro: 'Nenhuma partida em andamento.' });
        const cor = m.assentos.w?.socketId === socket.id ? 'w' : m.assentos.b?.socketId === socket.id ? 'b' : null;
        if (!cor) return cb({ erro: 'Você não está jogando.' });
        finalizarMesa(m, X.oposta(cor), 'desistencia');
        return cb({ mesa: resumoMesa(m, socket.id), carteira: carteira() });
      }
      if (acao === 'propor-empate') {
        if (m.fase !== 'jogando') return cb({ erro: 'Nenhuma partida em andamento.' });
        const cor = m.assentos.w?.socketId === socket.id ? 'w' : m.assentos.b?.socketId === socket.id ? 'b' : null;
        if (!cor) return cb({ erro: 'Você não está jogando.' });
        m.empatePropostoPor = cor;
        difundir(m);
        return cb({ mesa: resumoMesa(m, socket.id) });
      }
      if (acao === 'aceitar-empate') {
        if (m.fase !== 'jogando') return cb({ erro: 'Nenhuma partida em andamento.' });
        const cor = m.assentos.w?.socketId === socket.id ? 'w' : m.assentos.b?.socketId === socket.id ? 'b' : null;
        if (!cor || !m.empatePropostoPor || m.empatePropostoPor === cor) return cb({ erro: 'Nenhuma proposta de empate pra aceitar.' });
        finalizarMesa(m, null, 'acordo');
        return cb({ mesa: resumoMesa(m, socket.id), carteira: carteira() });
      }
      if (acao === 'recusar-empate') {
        if (m.fase !== 'jogando') return cb({ erro: 'Nenhuma partida em andamento.' });
        if (!corDoSocket(m, socket.id)) return cb({ erro: 'Você não está jogando.' });
        m.empatePropostoPor = null;
        difundir(m);
        return cb({ mesa: resumoMesa(m, socket.id) });
      }
      cb({ erro: 'Ação desconhecida.' });
    });
  }

  // Virada da temporada ou servidor fechando: o que vale coins acaba empatado e a aposta volta.
  function encerrarRodadas() {
    for (const m of mesas.values()) if (m.fase === 'jogando' && (m.palpites.length || m.assentos.w?.apostaPaga || m.assentos.b?.apostaPaga)) finalizarMesa(m, null, 'interrompida');
    for (const b of botJogos.values()) if (b.valendo) encerrarBot(b, null, 'interrompida');
  }

  // Canal apagado: ninguém perde, a aposta volta e a mesa some.
  function encerrarCanal(canal) {
    const m = mesas.get(canal);
    if (!m) return;
    finalizarMesa(m, null, 'interrompida');
    for (const cor of ['w', 'b']) esvaziar(m, cor);
    limparTimer(m);
    mesas.delete(canal);
  }

  return { conectar, sairDaCall, infoBot, encerrarRodadas, encerrarCanal };
}
