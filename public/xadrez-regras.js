// Regras oficiais do Xadrez (100% puro, zero dependências):
// usado tanto no servidor (server/jogos/xadrez.js e xadrez-bot.js) quanto no app (public/xadrez.js).
// Casas numeradas 0..63 onde 0 = a8 (canto superior esquerdo) e 63 = h1 (canto inferior direito).
// linha = idx >> 3 (0 = rank 8, 7 = rank 1), col = idx & 7 (0 = a, 7 = h).
// Peças: 'wP','wN','wB','wR','wQ','wK','bP','bN','bB','bR','bQ','bK' ou null.

export const FEN_INICIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const VALOR_PECA = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };
const COLS = 'abcdefgh';

export const corDe = p => (p ? p[0] : null);
export const tipoDe = p => (p ? p[1] : null);
export const oposta = cor => (cor === 'w' ? 'b' : 'w');
export const idxDe = (lin, col) => (lin << 3) | col;
export const linDe = idx => idx >> 3;
export const colDe = idx => idx & 7;
export const casaNome = idx => `${COLS[idx & 7]}${8 - (idx >> 3)}`;
export function nomeParaIdx(s) {
  if (typeof s !== 'string' || s.length !== 2) return -1;
  const col = COLS.indexOf(s[0]);
  const lin = 8 - Number(s[1]);
  return col >= 0 && lin >= 0 && lin < 8 ? idxDe(lin, col) : -1;
}

export function clonarEstado(j) {
  return {
    tab: j.tab.slice(),
    vez: j.vez,
    roque: { ...j.roque },
    ep: j.ep,
    meios: j.meios,
    lance: j.lance,
    posicoes: { ...j.posicoes },
    historico: j.historico.slice(),
    capturas: { w: j.capturas.w.slice(), b: j.capturas.b.slice() },
  };
}

// Chave de posição (sem contador de meios-lances/lance) pra detectar repetição tripla.
export function chavePosicao(j) {
  let s = '';
  for (let i = 0; i < 64; i++) s += j.tab[i] || '.';
  const r = (j.roque.wK ? 'K' : '') + (j.roque.wQ ? 'Q' : '') + (j.roque.bK ? 'k' : '') + (j.roque.bQ ? 'q' : '');
  return `${s}|${j.vez}|${r}|${j.ep ?? '-'}`;
}

export function paraFEN(j) {
  const linhas = [];
  for (let l = 0; l < 8; l++) {
    let str = '', vazios = 0;
    for (let c = 0; c < 8; c++) {
      const p = j.tab[idxDe(l, c)];
      if (!p) { vazios++; continue; }
      if (vazios) { str += vazios; vazios = 0; }
      str += p[0] === 'w' ? p[1] : p[1].toLowerCase();
    }
    if (vazios) str += vazios;
    linhas.push(str);
  }
  const r = (j.roque.wK ? 'K' : '') + (j.roque.wQ ? 'Q' : '') + (j.roque.bK ? 'k' : '') + (j.roque.bQ ? 'q' : '') || '-';
  const ep = j.ep != null ? casaNome(j.ep) : '-';
  return `${linhas.join('/')} ${j.vez} ${r} ${ep} ${j.meios} ${j.lance}`;
}

export function deFEN(fen = FEN_INICIAL) {
  const [pecas, vez = 'w', roq = '-', epStr = '-', meios = '0', lance = '1'] = String(fen).trim().split(/\s+/);
  const tab = Array(64).fill(null);
  const linhas = pecas.split('/');
  for (let l = 0; l < 8; l++) {
    let c = 0;
    for (const ch of linhas[l] || '') {
      if (ch >= '1' && ch <= '8') c += Number(ch);
      else {
        const cor = ch === ch.toUpperCase() ? 'w' : 'b';
        tab[idxDe(l, c++)] = cor + ch.toUpperCase();
      }
    }
  }
  const j = {
    tab,
    vez: vez === 'b' ? 'b' : 'w',
    roque: { wK: roq.includes('K'), wQ: roq.includes('Q'), bK: roq.includes('k'), bQ: roq.includes('q') },
    ep: epStr === '-' ? null : nomeParaIdx(epStr),
    meios: Number(meios) || 0,
    lance: Number(lance) || 1,
    posicoes: {},
    historico: [],
    capturas: { w: [], b: [] },
  };
  j.posicoes[chavePosicao(j)] = 1;
  return j;
}

export const novoJogo = () => deFEN(FEN_INICIAL);

const PASSOS_CAVALO = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const PASSOS_REI = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const DIRS_BISPO = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const DIRS_TORRE = [[-1, 0], [1, 0], [0, -1], [0, 1]];

export function casaAtacada(tab, idx, porCor) {
  const l = linDe(idx), c = colDe(idx);
  // Peões atacando idx
  const dirP = porCor === 'w' ? 1 : -1; // peão branco ataca de baixo (linha maior) pra cima
  const lp = l + dirP;
  if (lp >= 0 && lp < 8) {
    if (c > 0 && tab[idxDe(lp, c - 1)] === porCor + 'P') return true;
    if (c < 7 && tab[idxDe(lp, c + 1)] === porCor + 'P') return true;
  }
  // Cavalos
  for (const [dl, dc] of PASSOS_CAVALO) {
    const nl = l + dl, nc = c + dc;
    if (nl >= 0 && nl < 8 && nc >= 0 && nc < 8 && tab[idxDe(nl, nc)] === porCor + 'N') return true;
  }
  // Rei
  for (const [dl, dc] of PASSOS_REI) {
    const nl = l + dl, nc = c + dc;
    if (nl >= 0 && nl < 8 && nc >= 0 && nc < 8 && tab[idxDe(nl, nc)] === porCor + 'K') return true;
  }
  // Bispo / Dama (diagonais)
  for (const [dl, dc] of DIRS_BISPO) {
    for (let nl = l + dl, nc = c + dc; nl >= 0 && nl < 8 && nc >= 0 && nc < 8; nl += dl, nc += dc) {
      const p = tab[idxDe(nl, nc)];
      if (!p) continue;
      if (p === porCor + 'B' || p === porCor + 'Q') return true;
      break;
    }
  }
  // Torre / Dama (ortogonais)
  for (const [dl, dc] of DIRS_TORRE) {
    for (let nl = l + dl, nc = c + dc; nl >= 0 && nl < 8 && nc >= 0 && nc < 8; nl += dl, nc += dc) {
      const p = tab[idxDe(nl, nc)];
      if (!p) continue;
      if (p === porCor + 'R' || p === porCor + 'Q') return true;
      break;
    }
  }
  return false;
}

export function acharRei(tab, cor) {
  const alvo = cor + 'K';
  for (let i = 0; i < 64; i++) if (tab[i] === alvo) return i;
  return -1;
}

export function emXeque(j, cor = j.vez) {
  const rei = acharRei(j.tab, cor);
  return rei >= 0 && casaAtacada(j.tab, rei, oposta(cor));
}

// Gera lances pseudo-legais de uma casa ou do tabuleiro inteiro.
function gerarPseudo(j, soCasa = null) {
  const { tab, vez, roque, ep } = j;
  const ini = oposta(vez);
  const out = [];
  const deIni = soCasa == null ? 0 : soCasa;
  const deFim = soCasa == null ? 63 : soCasa;

  for (let de = deIni; de <= deFim; de++) {
    const p = tab[de];
    if (!p || p[0] !== vez) continue;
    const t = p[1], l = linDe(de), c = colDe(de);

    if (t === 'P') {
      const dir = vez === 'w' ? -1 : 1;
      const linIni = vez === 'w' ? 6 : 1;
      const linPromo = vez === 'w' ? 0 : 7;
      const nl = l + dir;
      if (nl >= 0 && nl < 8) {
        const frente = idxDe(nl, c);
        if (!tab[frente]) {
          if (nl === linPromo) {
            for (const promo of ['Q', 'R', 'B', 'N']) out.push({ de, para: frente, promo });
          } else {
            out.push({ de, para: frente });
            if (l === linIni) {
              const dois = idxDe(l + dir * 2, c);
              if (!tab[dois]) out.push({ de, para: dois, duplo: true });
            }
          }
        }
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (nc < 0 || nc >= 8) continue;
          const alvo = idxDe(nl, nc);
          const cap = tab[alvo];
          if (cap && cap[0] === ini) {
            if (nl === linPromo) {
              for (const promo of ['Q', 'R', 'B', 'N']) out.push({ de, para: alvo, promo, captura: cap });
            } else {
              out.push({ de, para: alvo, captura: cap });
            }
          } else if (alvo === ep) {
            out.push({ de, para: alvo, ep: true, captura: ini + 'P' });
          }
        }
      }
    } else if (t === 'N') {
      for (const [dl, dc] of PASSOS_CAVALO) {
        const nl = l + dl, nc = c + dc;
        if (nl < 0 || nl >= 8 || nc < 0 || nc >= 8) continue;
        const para = idxDe(nl, nc), cap = tab[para];
        if (!cap || cap[0] === ini) out.push({ de, para, ...(cap ? { captura: cap } : {}) });
      }
    } else if (t === 'B' || t === 'R' || t === 'Q') {
      const dirs = t === 'B' ? DIRS_BISPO : t === 'R' ? DIRS_TORRE : [...DIRS_BISPO, ...DIRS_TORRE];
      for (const [dl, dc] of dirs) {
        for (let nl = l + dl, nc = c + dc; nl >= 0 && nl < 8 && nc >= 0 && nc < 8; nl += dl, nc += dc) {
          const para = idxDe(nl, nc), cap = tab[para];
          if (!cap) out.push({ de, para });
          else {
            if (cap[0] === ini) out.push({ de, para, captura: cap });
            break;
          }
        }
      }
    } else if (t === 'K') {
      for (const [dl, dc] of PASSOS_REI) {
        const nl = l + dl, nc = c + dc;
        if (nl < 0 || nl >= 8 || nc < 0 || nc >= 8) continue;
        const para = idxDe(nl, nc), cap = tab[para];
        if (!cap || cap[0] === ini) out.push({ de, para, ...(cap ? { captura: cap } : {}) });
      }
      // Roque pequeno e grande
      const linR = vez === 'w' ? 7 : 0;
      if (l === linR && c === 4 && !casaAtacada(tab, de, ini)) {
        if (roque[vez + 'K'] && tab[idxDe(linR, 7)] === vez + 'R'
          && !tab[idxDe(linR, 5)] && !tab[idxDe(linR, 6)]
          && !casaAtacada(tab, idxDe(linR, 5), ini) && !casaAtacada(tab, idxDe(linR, 6), ini)) {
          out.push({ de, para: idxDe(linR, 6), roque: 'K' });
        }
        if (roque[vez + 'Q'] && tab[idxDe(linR, 0)] === vez + 'R'
          && !tab[idxDe(linR, 1)] && !tab[idxDe(linR, 2)] && !tab[idxDe(linR, 3)]
          && !casaAtacada(tab, idxDe(linR, 3), ini) && !casaAtacada(tab, idxDe(linR, 2), ini)) {
          out.push({ de, para: idxDe(linR, 2), roque: 'Q' });
        }
      }
    }
  }
  return out;
}

// Testa se um lance pseudo-legal deixa o próprio rei fora de xeque.
function deixaEmXeque(j, l) {
  const tab = j.tab.slice();
  const p = tab[l.de];
  tab[l.de] = null;
  if (l.ep) tab[idxDe(linDe(l.de), colDe(l.para))] = null;
  tab[l.para] = l.promo ? j.vez + l.promo : p;
  if (l.roque === 'K') {
    const linR = linDe(l.de);
    tab[idxDe(linR, 7)] = null;
    tab[idxDe(linR, 5)] = j.vez + 'R';
  } else if (l.roque === 'Q') {
    const linR = linDe(l.de);
    tab[idxDe(linR, 0)] = null;
    tab[idxDe(linR, 3)] = j.vez + 'R';
  }
  const rei = acharRei(tab, j.vez);
  return rei < 0 || casaAtacada(tab, rei, oposta(j.vez));
}

export function lancesLegais(j, soCasa = null) {
  return gerarPseudo(j, soCasa).filter(l => !deixaEmXeque(j, l));
}

// Formata notação algébrica curta (SAN) em português/internacional (ex.: Cf3, exd5, O-O, e8=D+).
const LETRA_SAN = { K: 'R', Q: 'D', R: 'T', B: 'B', N: 'C', P: '' };
function notacaoSAN(antes, l, depois, todosLegais) {
  if (l.roque === 'K') return 'O-O' + sufixoXeque(depois);
  if (l.roque === 'Q') return 'O-O-O' + sufixoXeque(depois);
  const p = antes.tab[l.de], t = p[1];
  let s = '';
  if (t === 'P') {
    if (l.captura) s += COLS[colDe(l.de)] + 'x';
    s += casaNome(l.para);
    if (l.promo) s += '=' + (LETRA_SAN[l.promo] || l.promo);
  } else {
    s += LETRA_SAN[t];
    // Desambiguação quando outra peça igual também pode ir pra mesma casa
    const outros = todosLegais.filter(o => o.de !== l.de && o.para === l.para && antes.tab[o.de] === p);
    if (outros.length) {
      const mesmaCol = outros.some(o => colDe(o.de) === colDe(l.de));
      const mesmaLin = outros.some(o => linDe(o.de) === linDe(l.de));
      if (!mesmaCol) s += COLS[colDe(l.de)];
      else if (!mesmaLin) s += String(8 - linDe(l.de));
      else s += casaNome(l.de);
    }
    if (l.captura) s += 'x';
    s += casaNome(l.para);
  }
  return s + sufixoXeque(depois);
}
function sufixoXeque(depois) {
  if (!emXeque(depois, depois.vez)) return '';
  return lancesLegais(depois).length === 0 ? '#' : '+';
}

// Aplica um lance validado. Aceita { de, para, promo } (índices 0..63 ou nomes 'e2'/'e4') ou string UCI ('e2e4', 'e7e8q').
// Devolve { ok: true, estado, lance } ou { ok: false, erro }.
export function aplicarLance(j, entrada) {
  let de, para, promo = null;
  if (typeof entrada === 'string') {
    const s = entrada.trim();
    if (s.length < 4 || s.length > 5) return { ok: false, erro: 'Lance inválido.' };
    de = nomeParaIdx(s.slice(0, 2));
    para = nomeParaIdx(s.slice(2, 4));
    if (s.length === 5) promo = s[4].toUpperCase();
  } else if (entrada && typeof entrada === 'object') {
    de = typeof entrada.de === 'string' ? nomeParaIdx(entrada.de) : entrada.de;
    para = typeof entrada.para === 'string' ? nomeParaIdx(entrada.para) : entrada.para;
    promo = entrada.promo ? String(entrada.promo).toUpperCase() : null;
  } else {
    return { ok: false, erro: 'Lance inválido.' };
  }
  if (!Number.isInteger(de) || !Number.isInteger(para) || de < 0 || de > 63 || para < 0 || para > 63) {
    return { ok: false, erro: 'Casa inválida.' };
  }
  const todos = lancesLegais(j);
  const cand = todos.filter(l => l.de === de && l.para === para);
  if (!cand.length) return { ok: false, erro: 'Lance ilegal.' };
  const escolhido = cand.length === 1 ? cand[0] : cand.find(l => l.promo === (promo || 'Q'));
  if (!escolhido) return { ok: false, erro: 'Escolha a peça de promoção.' };

  const prox = clonarEstado(j);
  const p = prox.tab[escolhido.de];
  const cor = p[0], tipo = p[1];
  prox.tab[escolhido.de] = null;
  if (escolhido.ep) {
    const capIdx = idxDe(linDe(escolhido.de), colDe(escolhido.para));
    prox.tab[capIdx] = null;
  }
  prox.tab[escolhido.para] = escolhido.promo ? cor + escolhido.promo : p;
  if (escolhido.roque === 'K') {
    const linR = linDe(escolhido.de);
    prox.tab[idxDe(linR, 7)] = null;
    prox.tab[idxDe(linR, 5)] = cor + 'R';
  } else if (escolhido.roque === 'Q') {
    const linR = linDe(escolhido.de);
    prox.tab[idxDe(linR, 0)] = null;
    prox.tab[idxDe(linR, 3)] = cor + 'R';
  }

  // Atualiza direitos de roque (rei moveu, torre moveu ou torre foi capturada na casa original)
  if (tipo === 'K') { prox.roque[cor + 'K'] = false; prox.roque[cor + 'Q'] = false; }
  if (escolhido.de === 63 || escolhido.para === 63) prox.roque.wK = false;
  if (escolhido.de === 56 || escolhido.para === 56) prox.roque.wQ = false;
  if (escolhido.de === 7 || escolhido.para === 7) prox.roque.bK = false;
  if (escolhido.de === 0 || escolhido.para === 0) prox.roque.bQ = false;

  prox.ep = escolhido.duplo ? idxDe((linDe(escolhido.de) + linDe(escolhido.para)) / 2, colDe(escolhido.de)) : null;
  prox.meios = (tipo === 'P' || escolhido.captura) ? 0 : j.meios + 1;
  if (cor === 'b') prox.lance = j.lance + 1;
  prox.vez = oposta(cor);

  if (escolhido.captura) prox.capturas[cor].push(escolhido.captura);
  const chave = chavePosicao(prox);
  prox.posicoes[chave] = (prox.posicoes[chave] || 0) + 1;

  const san = notacaoSAN(j, escolhido, prox, todos);
  const registro = {
    de: escolhido.de,
    para: escolhido.para,
    uci: casaNome(escolhido.de) + casaNome(escolhido.para) + (escolhido.promo ? escolhido.promo.toLowerCase() : ''),
    san,
    cor,
    peca: p,
    ...(escolhido.captura ? { captura: escolhido.captura } : {}),
    ...(escolhido.promo ? { promo: escolhido.promo } : {}),
    ...(escolhido.roque ? { roque: escolhido.roque } : {}),
    xeque: emXeque(prox, prox.vez),
  };
  prox.historico.push(registro);
  return { ok: true, estado: prox, lance: registro };
}

export function materialInsuficiente(tab) {
  const pecas = [];
  for (let i = 0; i < 64; i++) {
    const p = tab[i];
    if (!p || p[1] === 'K') continue;
    pecas.push({ cor: p[0], tipo: p[1], casaCor: (linDe(i) + colDe(i)) % 2 });
  }
  if (pecas.length === 0) return true; // K vs K
  if (pecas.length === 1 && (pecas[0].tipo === 'B' || pecas[0].tipo === 'N')) return true; // K+B/N vs K
  if (pecas.length === 2 && pecas[0].tipo === 'B' && pecas[1].tipo === 'B'
    && pecas[0].cor !== pecas[1].cor && pecas[0].casaCor === pecas[1].casaCor) return true; // K+B vs K+B mesma cor
  return false;
}

// Verifica se `cor` ainda tem material mínimo pra dar xeque-mate (usado quando o adversário cai no tempo).
export function temMaterialDeMate(tab, cor) {
  let bispos = 0, cavalos = 0;
  for (let i = 0; i < 64; i++) {
    const p = tab[i];
    if (!p || p[0] !== cor || p[1] === 'K') continue;
    if (p[1] === 'P' || p[1] === 'R' || p[1] === 'Q') return true;
    if (p[1] === 'B') bispos++;
    if (p[1] === 'N') cavalos++;
  }
  return bispos >= 2 || (bispos >= 1 && cavalos >= 1) || cavalos >= 3;
}

// Avalia fim de partida. Devolve null se continua, ou { fim: true, vencedor: 'w'|'b'|null, motivo }.
export function resultado(j) {
  const legais = lancesLegais(j);
  if (legais.length === 0) {
    if (emXeque(j, j.vez)) return { fim: true, vencedor: oposta(j.vez), motivo: 'mate' };
    return { fim: true, vencedor: null, motivo: 'afogamento' };
  }
  if (materialInsuficiente(j.tab)) return { fim: true, vencedor: null, motivo: 'material' };
  if (j.meios >= 100) return { fim: true, vencedor: null, motivo: '50lances' };
  const chave = chavePosicao(j);
  if ((j.posicoes[chave] || 0) >= 3) return { fim: true, vencedor: null, motivo: 'repeticao' };
  return null;
}

export function vantagemMaterial(tab) {
  let w = 0, b = 0;
  for (let i = 0; i < 64; i++) {
    const p = tab[i];
    if (!p) continue;
    if (p[0] === 'w') w += VALOR_PECA[p[1]] || 0;
    else b += VALOR_PECA[p[1]] || 0;
  }
  return { w: Math.max(0, w - b), b: Math.max(0, b - w) };
}
