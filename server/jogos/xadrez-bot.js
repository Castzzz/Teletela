// Bot Chefão de Xadrez ("Mestre Impossível"):
// 1) Se `stockfish` estiver instalado no sistema (ex.: `sudo apt install stockfish` na VM Ubuntu ARM64),
//    usa o Stockfish nativo via protocolo UCI (~3.300+ Elo: literalmente impossível de bater).
// 2) Sem `stockfish` no disco (ex.: dev/testes), usa o motor embutido em JS (Iterative Deepening +
//    Negamax + Alpha-Beta + Quiescence + MVV-LVA + Piece-Square Tables). Roda num worker: na
//    thread principal cada lance parava o servidor inteiro (chat, sinalização) por ~0,4 s.
import { spawn } from 'node:child_process';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import * as X from '../../public/xadrez-regras.js';

function acharStockfish() {
  const cands = [process.env.STOCKFISH_PATH, '/usr/games/stockfish', '/usr/bin/stockfish', '/usr/local/bin/stockfish'].filter(Boolean);
  for (const p of cands) {
    try { if (fs.existsSync(p)) return p; } catch {}
  }
  return null;
}

const STOCKFISH_BIN = acharStockfish();
let stockfishOk = false; // só depois de responder um lance de verdade (ver o fim do arquivo)
export function infoBot() {
  return stockfishOk
    ? { motor: 'Stockfish', elo: '3300+', stockfish: true }
    : { motor: 'Motor Interno', elo: null, stockfish: false };
}

// Consulta única ao Stockfish via UCI (com timeout de segurança).
function buscarStockfish(fen, movetimeMs = 1000) {
  return new Promise((resolve, reject) => {
    const proc = spawn(STOCKFISH_BIN, [], { stdio: ['pipe', 'pipe', 'ignore'] });
    let buf = '', pronto = false;
    const timer = setTimeout(() => {
      if (!pronto) { pronto = true; try { proc.kill('SIGKILL'); } catch {} reject(new Error('timeout stockfish')); }
    }, movetimeMs + 3500);
    proc.stdout.on('data', chunk => {
      buf += chunk.toString('utf8');
      const m = buf.match(/bestmove\s+([a-h][1-8][a-h][1-8][qrbn]?)/);
      if (m && !pronto) {
        pronto = true;
        clearTimeout(timer);
        try { proc.kill('SIGKILL'); } catch {}
        resolve(m[1]);
      }
    });
    proc.on('error', err => { if (!pronto) { pronto = true; clearTimeout(timer); reject(err); } });
    proc.on('exit', () => { if (!pronto) { pronto = true; clearTimeout(timer); reject(new Error('stockfish encerrou')); } });
    proc.stdin.on('error', () => {}); // morreu antes de ler: o 'exit' acima já trata
    // Força máxima é o padrão; um núcleo só, pra não disputar com a voz.
    proc.stdin.write(`uci\nsetoption name Threads value 1\nsetoption name Hash value 64\nisready\nposition fen ${fen}\ngo movetime ${movetimeMs}\n`);
  });
}

// ---- Fallback em JS puro: Negamax + Alpha-Beta + Quiescence + Piece-Square Tables ----
const VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };
// Tabelas posicionais do ponto de vista das Brancas (linha 0 = rank 8, linha 7 = rank 1)
const PST = {
  P: [
    0,  0,  0,  0,  0,  0,  0,  0,
   50, 50, 50, 50, 50, 50, 50, 50,
   10, 10, 20, 30, 30, 20, 10, 10,
    5,  5, 10, 27, 27, 10,  5,  5,
    0,  0,  0, 24, 24,  0,  0,  0,
    5, -5,-10,  0,  0,-10, -5,  5,
    5, 10, 10,-22,-22, 10, 10,  5,
    0,  0,  0,  0,  0,  0,  0,  0,
  ],
  N: [
  -50,-40,-30,-30,-30,-30,-40,-50,
  -40,-20,  0,  0,  0,  0,-20,-40,
  -30,  0, 10, 15, 15, 10,  0,-30,
  -30,  5, 15, 20, 20, 15,  5,-30,
  -30,  0, 15, 20, 20, 15,  0,-30,
  -30,  5, 10, 15, 15, 10,  5,-30,
  -40,-20,  0,  5,  5,  0,-20,-40,
  -50,-40,-30,-30,-30,-30,-40,-50,
  ],
  B: [
  -20,-10,-10,-10,-10,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  5, 10, 10,  5,  0,-10,
  -10,  5,  5, 10, 10,  5,  5,-10,
  -10,  0, 10, 10, 10, 10,  0,-10,
  -10, 10, 10, 10, 10, 10, 10,-10,
  -10,  5,  0,  0,  0,  0,  5,-10,
  -20,-10,-10,-10,-10,-10,-10,-20,
  ],
  R: [
    0,  0,  0,  0,  0,  0,  0,  0,
    5, 10, 10, 10, 10, 10, 10,  5,
   -5,  0,  0,  0,  0,  0,  0, -5,
   -5,  0,  0,  0,  0,  0,  0, -5,
   -5,  0,  0,  0,  0,  0,  0, -5,
   -5,  0,  0,  0,  0,  0,  0, -5,
   -5,  0,  0,  0,  0,  0,  0, -5,
    0,  0,  0,  5,  5,  0,  0,  0,
  ],
  Q: [
  -20,-10,-10, -5, -5,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  5,  5,  5,  5,  0,-10,
   -5,  0,  5,  5,  5,  5,  0, -5,
    0,  0,  5,  5,  5,  5,  0, -5,
  -10,  5,  5,  5,  5,  5,  0,-10,
  -10,  0,  5,  0,  0,  0,  0,-10,
  -20,-10,-10, -5, -5,-10,-10,-20,
  ],
  K: [
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -20,-30,-30,-40,-40,-30,-30,-20,
  -10,-20,-20,-20,-20,-20,-20,-10,
   20, 20,  0,  0,  0,  0, 20, 20,
   20, 30, 10,  0,  0, 10, 30, 20,
  ],
};

function avaliar(j) {
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const p = j.tab[i];
    if (!p) continue;
    const t = p[1], w = p[0] === 'w';
    const pstIdx = w ? i : ((7 - (i >> 3)) << 3) | (i & 7);
    const v = VAL[t] + (PST[t][pstIdx] || 0);
    score += w ? v : -v;
  }
  return j.vez === 'w' ? score : -score;
}

function ordenar(lances, tab, melhorAnterior = null) {
  return lances.sort((a, b) => {
    if (melhorAnterior && a.de === melhorAnterior.de && a.para === melhorAnterior.para) return -1;
    if (melhorAnterior && b.de === melhorAnterior.de && b.para === melhorAnterior.para) return 1;
    const sa = (a.captura ? VAL[a.captura[1]] * 10 - VAL[tab[a.de][1]] : 0) + (a.promo ? VAL[a.promo] * 8 : 0);
    const sb = (b.captura ? VAL[b.captura[1]] * 10 - VAL[tab[b.de][1]] : 0) + (b.promo ? VAL[b.promo] * 8 : 0);
    return sb - sa;
  });
}

// Aplica lance rápido sem calcular SAN (só pra árvore de busca da IA).
function passoRapido(j, l) {
  const tab = j.tab.slice();
  const p = tab[l.de], cor = p[0], tipo = p[1];
  tab[l.de] = null;
  if (l.ep) tab[X.idxDe(X.linDe(l.de), X.colDe(l.para))] = null;
  tab[l.para] = l.promo ? cor + l.promo : p;
  if (l.roque === 'K') { const lr = X.linDe(l.de); tab[X.idxDe(lr, 7)] = null; tab[X.idxDe(lr, 5)] = cor + 'R'; }
  else if (l.roque === 'Q') { const lr = X.linDe(l.de); tab[X.idxDe(lr, 0)] = null; tab[X.idxDe(lr, 3)] = cor + 'R'; }
  const roque = { ...j.roque };
  if (tipo === 'K') { roque[cor + 'K'] = false; roque[cor + 'Q'] = false; }
  if (l.de === 63 || l.para === 63) roque.wK = false;
  if (l.de === 56 || l.para === 56) roque.wQ = false;
  if (l.de === 7 || l.para === 7) roque.bK = false;
  if (l.de === 0 || l.para === 0) roque.bQ = false;
  const ep = l.duplo ? X.idxDe((X.linDe(l.de) + X.linDe(l.para)) / 2, X.colDe(l.de)) : null;
  return { tab, vez: X.oposta(cor), roque, ep, meios: (tipo === 'P' || l.captura) ? 0 : j.meios + 1, lance: j.lance, posicoes: j.posicoes, historico: [], capturas: j.capturas };
}

function buscarJS(j, limiteMs = 380, maxProf = 8) {
  const fim = Date.now() + limiteMs;
  const raiz = X.lancesLegais(j);
  if (!raiz.length) return null;
  if (raiz.length === 1) return raiz[0];
  let melhorGlobal = raiz[0];
  let abortou = false;

  function quiesce(st, alpha, beta, qProf) {
    const stand = avaliar(st);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (qProf <= 0 || Date.now() > fim) return alpha;
    const caps = ordenar(X.lancesLegais(st).filter(l => l.captura || l.promo), st.tab);
    for (const l of caps) {
      const s = -quiesce(passoRapido(st, l), -beta, -alpha, qProf - 1);
      if (s >= beta) return beta;
      if (s > alpha) alpha = s;
    }
    return alpha;
  }

  function negamax(st, prof, alpha, beta, ply) {
    if (Date.now() > fim) { abortou = true; return 0; }
    const legais = X.lancesLegais(st);
    if (!legais.length) return X.emXeque(st, st.vez) ? -100000 + ply : 0;
    if (st.meios >= 100 || X.materialInsuficiente(st.tab)) return 0;
    if (prof <= 0) return quiesce(st, alpha, beta, 3);
    ordenar(legais, st.tab);
    let best = -Infinity;
    for (const l of legais) {
      const s = -negamax(passoRapido(st, l), prof - 1, -beta, -alpha, ply + 1);
      if (abortou) return 0;
      if (s > best) best = s;
      if (s > alpha) alpha = s;
      if (alpha >= beta) break;
    }
    return best;
  }

  for (let prof = 1; prof <= maxProf; prof++) {
    abortou = false;
    ordenar(raiz, j.tab, melhorGlobal);
    let melhorProf = raiz[0], best = -Infinity, alpha = -Infinity;
    for (const l of raiz) {
      const s = -negamax(passoRapido(j, l), prof - 1, -Infinity, -alpha, 1);
      if (abortou) break;
      if (s > best) { best = s; melhorProf = l; }
      if (s > alpha) alpha = s;
    }
    if (!abortou) {
      melhorGlobal = melhorProf;
      if (best > 90000) break; // mate encontrado
    } else break;
  }
  return melhorGlobal;
}

function buscarNoWorker(estado, limiteMs) {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { xadrezBot: true, estado, limiteMs } });
    const timer = setTimeout(() => { w.terminate(); reject(new Error('timeout motor interno')); }, limiteMs + 5000);
    w.once('message', uci => { clearTimeout(timer); resolve(uci); w.terminate(); });
    w.once('error', err => { clearTimeout(timer); reject(err); });
    w.once('exit', () => { clearTimeout(timer); reject(new Error('motor interno encerrou')); });
  });
}

if (!isMainThread && workerData?.xadrezBot) {
  const l = buscarJS(workerData.estado, workerData.limiteMs);
  parentPort.postMessage(l ? X.casaNome(l.de) + X.casaNome(l.para) + (l.promo ? l.promo.toLowerCase() : '') : null);
}

// Valendo o bolão (soStockfish) não troca pelo motor fraco no meio: dá erro e a entrada volta.
async function pensar(estado, movetimeMs, soStockfish) {
  if (stockfishOk) {
    for (let i = 0; i < 2; i++) {
      try { return await buscarStockfish(X.paraFEN(estado), movetimeMs); } catch {}
    }
  }
  if (soStockfish) throw new Error('Stockfish não respondeu');
  return buscarNoWorker(estado, movetimeMs);
}

// Um lance por vez: a VM divide o processador com a voz e as transmissões. Esperar na fila
// não custa nada a quem joga (o relógio só anda na vez da pessoa).
let fila = Promise.resolve();

// Devolve um lance UCI (ex.: 'e7e5' ou 'e7e8q') ou null se não houver lances legais.
export function escolherLanceBot(estado, { movetimeMs = 650, soStockfish = false } = {}) {
  if (!X.lancesLegais(estado).length) return Promise.resolve(null);
  const vez = fila.then(() => pensar(estado, movetimeMs, soStockfish));
  fila = vez.catch(() => {});
  return vez;
}

// Achar o arquivo não basta (pode ser de outro processador ou vir sem a rede neural).
export const stockfishTestado = isMainThread && STOCKFISH_BIN
  ? buscarStockfish(X.FEN_INICIAL, 100).then(() => { stockfishOk = true; }, err => console.warn('♟️ Stockfish não funcionou, Chefão no motor interno e bolão fechado:', err.message))
  : Promise.resolve();
