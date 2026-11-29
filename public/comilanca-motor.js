// Motor da Colheita: grade de pedras e
// 4 amigos, um por cor, que andam comendo as pedras da cor deles e todos os especiais
// encostados. Quando ninguém mais come: abre os baús do medidor, o espantalho espanta a
// turma, a bomba explode e aumenta a grade, a turma briga, dois trocam de lugar ou o que
// sobrou cai e entram pedras novas (avalanche). Acaba quando nada disso destrava ninguém.
// Sem tela: devolve a lista de eventos pra animar. O servidor (comilanca.js) sorteia e
// paga; o app (public/comilanca.js) só anima os eventos.
export const CORES = ['vermelho', 'azul', 'verde', 'roxo'];
// Quanto paga uma pedra (× aposta) por nível: o vermelho é a
// cor rara de valor, o azul a mais barata. ESCALA ajusta tudo pro retorno de ~94%.
export const PAGA = {
  vermelho: [0.10, 0.25, 0.60, 1.00, 3.00, 10.00, 50.00],
  roxo:     [0.10, 0.20, 0.40, 0.60, 1.60, 5.00, 20.00],
  verde:    [0.05, 0.15, 0.30, 0.45, 1.20, 3.75, 15.00],
  azul:     [0.05, 0.10, 0.20, 0.30, 0.80, 2.50, 10.00],
};
export const NIVEIS = 7, MAX_NIVEL = NIVEIS - 1;
export const MIN_LADO = 6, MAX_LADO = 8;
export const TETO = 10000;          // ganho máximo de uma jogada inteira, × aposta
export const GIROS_BONUS = 5, GIROS_EXTRA = 5, TREVOS_BONUS = 3;
export const MEDIDOR = 50;          // pedras/curingas recolhidos pra encher um baú
export const MAX_BAUS = 3, ESPECIAIS_POR_BAU = 3;
export const CHANCE_VIRAR_ESPECIAL = 0.1; // cada pedra do cogumelo pode virar especial

// Compras. preco em apostas; só no jogo normal.
export const COMPRAS = {
  caca:   { nome: 'Caça ao bônus',   preco: 3,   texto: '1 giro com 4× a chance de bônus' },
  pipoca: { nome: 'Festa da pipoca', preco: 10,  texto: '1 giro com pipoca desde o começo' },
  grade:  { nome: 'Grade máxima',    preco: 25,  texto: '1 giro na grade 8×8' },
  bonus:  { nome: 'Bônus',           preco: 100, texto: 'Entra direto nos giros grátis' },
  super:  { nome: 'Super bônus',     preco: 500, texto: 'Giros grátis na 8×8, e toda medalha sobe as 4 cores' },
};
export const precoCompra = (modo, aposta) => COMPRAS[modo].preco * aposta;

// Chance de cada símbolo numa casa nova (soma 1).
export const SORTEIO = [
  ['gema', 0.9620], ['curinga', 0.008], ['nivel', 0.005], ['prisma', 0.001], ['bomba', 0.004],
  ['trevo', 0.005], ['moeda', 0.002], ['cogumelo', 0.006], ['pipoca', 0.003], ['espantalho', 0.004],
];
// Especiais que saem do baú (pesos).
export const SORTEIO_BAU = [
  ['curinga', 25], ['nivel', 20], ['moeda', 15], ['cogumelo', 12], ['pipoca', 8], ['prisma', 5], ['bomba', 6], ['espantalho', 5], ['trevo', 4],
];
// Pesos entre as moedas. 'max' paga o que falta pro teto.
export const MOEDAS = [[1, 50000], [2, 28000], [5, 14000], [10, 5500], [25, 1800], [50, 500], [100, 160], [500, 20], ['max', 1]];
const PESO_MOEDAS = MOEDAS.reduce((t, [, p]) => t + p, 0);
const PESO_BAU = SORTEIO_BAU.reduce((t, [, p]) => t + p, 0);
const VIZINHOS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
// Medalha e prisma sobem 1, 2 ou 3 níveis.
const PASSOS = [[1, 0.65], [2, 0.27], [3, 0.08]];
const COLETAVEIS_BRIGA = new Set(['trevo', 'moeda', 'espantalho', 'bomba']);

// Calibrada por simulação (tests/comilanca.test.js): retorno ~94% no giro e em cada compra.
// Na caça ao bônus o trevo sai TREVO_CACA vezes mais, o que dá ~4× a chance de bônus.
export const TREVO_CACA = 1.68;
export const ESCALA = 0.215;
// Cada compra tem a própria escala pra também devolver ~94% do preço (a grade 8×8 sozinha
// rende pouco mais que um giro, então as pedras dela valem bem mais).
export const ESCALAS = { girar: ESCALA, caca: 0.62, pipoca: 3.05, grade: 9.56, bonus: 1.06, super: 1.2 };

export function criarMotor({ escala = ESCALA, escalas = ESCALAS, aleatorio = Math.random, sorteio = SORTEIO, trevoCaca = TREVO_CACA } = {}) {
  const sorte = n => Math.floor(aleatorio() * n);
  const passos = () => { let r = aleatorio(); for (const [p, c] of PASSOS) if ((r -= c) < 0) return p; return 1; };
  function moeda() {
    let bilhete = sorte(PESO_MOEDAS);
    for (const [multiplicador, peso] of MOEDAS) { if (bilhete < peso) return { t: 'moeda', multiplicador }; bilhete -= peso; }
    return { t: 'moeda', multiplicador: 1 };
  }
  // Monta o especial com o que ele carrega (passos da medalha, valor da moeda).
  function especial(t) {
    if (t === 'gema') return { t, cor: CORES[sorte(CORES.length)] };
    if (t === 'moeda') return moeda();
    if (t === 'nivel' || t === 'prisma') return { t, passos: passos() };
    return { t };
  }
  const deBau = () => { let r = sorte(PESO_BAU); for (const [t, p] of SORTEIO_BAU) { if (r < p) return especial(t); r -= p; } return especial('curinga'); };
  const copiar = g => g.map(l => l.map(c => c && { ...c }));

  // Uma rodada. "estado" traz o que passa de um giro grátis pro outro (lado, níveis,
  // medidor, baús) e o que já foi ganho na jogada (pro teto). "modo": compra ativa.
  function rodada(aposta, estado = null, modo = 'girar', esc = escala) {
    const bonus = Boolean(estado?.bonus);
    if (bonus) modo = 'girar'; // a compra vale só pro giro que ela compra
    const superBonus = Boolean(estado?.super) || (!bonus && modo === 'super');
    let lado = superBonus || modo === 'grade' ? MAX_LADO : (bonus ? estado.lado : MIN_LADO);
    const niveis = bonus ? { ...estado.niveis } : Object.fromEntries(CORES.map(c => [c, 0]));
    let medidor = bonus ? estado.medidor : 0, baus = bonus ? estado.baus : 0;
    const limite = TETO * aposta - (estado?.acumulado || 0);
    const pipocaAtiva = modo === 'pipoca';
    const chanceTrevo = modo === 'caca' ? trevoCaca : 1;
    const sortearCasa = () => {
      let r = aleatorio() * (1 + (chanceTrevo - 1) * 0.006);
      for (const [t, p] of sorteio) {
        const peso = t === 'trevo' ? p * chanceTrevo : p;
        if ((r -= peso) < 0) return especial(t);
      }
      return especial('gema');
    };
    const valor = (cor, n) => Math.round(PAGA[cor][n] * esc * aposta * 100) / 100;

    const grade = Array.from({ length: lado }, () => Array.from({ length: lado }, sortearCasa));
    const amigos = CORES.map(cor => ({ cor, x: 0, y: 0, fora: true }));
    const ocupada = (x, y) => amigos.some(a => !a.fora && a.x === x && a.y === y);
    // Amigos caem em casas sorteadas, sem cair em cima de especial (pedra some ali).
    function soltarAmigos() {
      for (const a of amigos) a.fora = true;
      const livres = [];
      for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) if (!grade[y][x] || grade[y][x].t === 'gema' || grade[y][x].t === 'ponte') livres.push([x, y]);
      for (const a of amigos) {
        const [x, y] = livres.length ? livres.splice(sorte(livres.length), 1)[0] : [sorte(lado), sorte(lado)];
        grade[y][x] = null; Object.assign(a, { x, y, fora: false });
      }
    }
    soltarAmigos();
    if (modo === 'bonus' || modo === 'super') {
      // Três trevos ao alcance da turma garantem a entrada nos giros grátis.
      for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) if (grade[y][x]?.t === 'trevo') grade[y][x] = especial('gema');
      const vizinhas = [];
      for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
        if (!ocupada(x, y) && amigos.some(a => Math.abs(x - a.x) + Math.abs(y - a.y) === 1)) vizinhas.push([x, y]);
      }
      for (let i = 0; i < TREVOS_BONUS; i++) { const [x, y] = vizinhas.splice(sorte(vizinhas.length), 1)[0]; grade[y][x] = { t: 'trevo' }; }
    }
    const eventos = [{ t: 'inicio', lado, grade: copiar(grade), amigos: amigos.map(({ cor, x, y }) => ({ cor, x, y })), niveis: { ...niveis }, medidor, baus, super: superBonus }];
    let ganho = 0, trevos = 0, espantar = 0;
    const bombas = [];
    const usouPonte = new Set();
    const cheio = () => ganho >= limite - 1e-9;
    const pagar = v => { v = Math.min(v, limite - ganho); ganho = Math.round((ganho + v) * 100) / 100; return v; };

    const dentro = (x, y) => x >= 0 && y >= 0 && x < lado && y < lado;
    const come = (a, s) => s && s.t !== 'ponte' && (s.t !== 'gema' || s.cor === a.cor);
    function alvoDe(a) {
      for (const [dx, dy] of VIZINHOS) {
        const x = a.x + dx, y = a.y + dy;
        if (dentro(x, y) && !ocupada(x, y) && come(a, grade[y][x])) return [x, y];
      }
      // Pipoca: atravessa um vazio de pipoca (uma vez por amigo) se do outro lado tem comida.
      if (usouPonte.has(a.cor)) return null;
      for (const [dx, dy] of VIZINHOS) {
        const x = a.x + dx, y = a.y + dy;
        if (!dentro(x, y) || ocupada(x, y) || grade[y][x]?.t !== 'ponte') continue;
        if (VIZINHOS.some(([ex, ey]) => dentro(x + ex, y + ey) && !(x + ex === a.x && y + ey === a.y) && !ocupada(x + ex, y + ey) && come(a, grade[y + ey][x + ex]))) return [x, y];
      }
      return null;
    }
    const podeAlguem = () => amigos.some(a => alvoDe(a));
    const pedras = () => { const l = []; for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) if (grade[y][x]?.t === 'gema' && !ocupada(x, y)) l.push([x, y]); return l; };
    const vazias = () => { const l = []; for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) if (!grade[y][x] && !ocupada(x, y)) l.push([x, y]); return l; };

    function subir(cores, n) {
      for (const cor of cores) niveis[cor] = Math.min(MAX_NIVEL, niveis[cor] + n);
    }
    // Conta uma pedra no medidor; devolve true quando ela encheu um baú.
    function contar() {
      if (baus >= MAX_BAUS) return false;
      if (++medidor < MEDIDOR) return false;
      medidor = 0; baus++;
      return true;
    }
    // Cogumelo: o grupo de pedras encostado no amigo vira da cor dele (algumas viram especial).
    function transformar(a, i) {
      const inicio = VIZINHOS.map(([dx, dy]) => [a.x + dx, a.y + dy]).filter(([x, y]) => dentro(x, y) && !ocupada(x, y) && grade[y][x]?.t === 'gema' && grade[y][x].cor !== a.cor);
      let semente = inicio[sorte(inicio.length)];
      if (!semente) { const l = pedras().filter(([x, y]) => grade[y][x].cor !== a.cor); semente = l[sorte(l.length)]; }
      if (!semente) return;
      const cor = grade[semente[1]][semente[0]].cor, grupo = [], visto = new Set([semente.join()]), fila = [semente];
      while (fila.length) {
        const [x, y] = fila.shift(); grupo.push([x, y]);
        for (const [dx, dy] of VIZINHOS) {
          const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
          if (dentro(nx, ny) && !visto.has(k) && !ocupada(nx, ny) && grade[ny][nx]?.t === 'gema' && grade[ny][nx].cor === cor) { visto.add(k); fila.push([nx, ny]); }
        }
      }
      const casas = grupo.map(([x, y]) => { grade[y][x] = aleatorio() < CHANCE_VIRAR_ESPECIAL ? deBau() : { t: 'gema', cor: a.cor }; return [x, y, { ...grade[y][x] }]; });
      eventos.push({ t: 'transformar', amigo: i, casas });
    }
    // Pipoca: enche todo vazio da grade com pipoca (o amigo pode atravessar uma vez).
    function encherPipoca() {
      const casas = vazias();
      for (const [x, y] of casas) grade[y][x] = { t: 'ponte' };
      if (casas.length) eventos.push({ t: 'pipoca', casas });
      return casas.length;
    }

    // Cada amigo termina sua trilha antes de dar a vez; a ordem é de quem paga mais por pedra.
    function coletar() {
      let andou = true;
      while (andou && !cheio()) {
        andou = false;
        const ordem = amigos.map((a, i) => i).sort((p, q) => PAGA[amigos[q].cor][niveis[amigos[q].cor]] - PAGA[amigos[p].cor][niveis[amigos[p].cor]]);
        for (const i of ordem) {
          const a = amigos[i], caminho = [];
          while (!cheio()) {
            const alvo = alvoDe(a);
            if (!alvo) {
              // Volta só até a bifurcação mais próxima que ainda tem comida.
              const ramo = caminho.findLastIndex(([x, y]) => alvoDe({ x, y, cor: a.cor }));
              if (ramo < 0) break;
              while (caminho.length > ramo) {
                const para = caminho.pop();
                eventos.push({ t: 'voltar', amigo: i, de: [a.x, a.y], para });
                [a.x, a.y] = para;
              }
              continue;
            }
            andou = true;
            const [x, y] = alvo, s = grade[y][x], de = [a.x, a.y];
            grade[y][x] = null;
            caminho.push(de);
            a.x = x; a.y = y;
            if (s.t === 'ponte') { usouPonte.add(a.cor); eventos.push({ t: 'atravessar', amigo: i, de, para: [x, y] }); continue; }
            let v = 0, encheu = false;
            if (s.t === 'gema' || s.t === 'curinga') { v = pagar(valor(a.cor, niveis[a.cor])); encheu = contar(); }
            if (s.t === 'moeda') v = pagar(s.multiplicador === 'max' ? limite : aposta * s.multiplicador);
            if (s.t === 'trevo') trevos++;
            eventos.push({ t: 'comer', amigo: i, de, para: [x, y], simbolo: s, valor: v, total: ganho, medidor, baus });
            if (encheu) eventos.push({ t: 'bau', baus });
            if (s.t === 'nivel' || s.t === 'prisma') {
              const todas = s.t === 'prisma' || superBonus;
              subir(todas ? CORES : [a.cor], s.passos);
              eventos.push(todas ? { t: 'prisma', passos: s.passos, niveis: { ...niveis } } : { t: 'nivel', amigo: i, cor: a.cor, nivel: niveis[a.cor], passos: s.passos });
            }
            if (s.t === 'cogumelo') transformar(a, i);
            if (s.t === 'pipoca') encherPipoca();
            if (s.t === 'espantalho') espantar++;
            if (s.t === 'bomba') bombas.push([x, y]);
          }
        }
      }
    }

    // Baú do medidor: cada um vira 3 pedras da grade em especiais.
    function abrirBaus() {
      const lista = pedras(), casas = [];
      for (let k = 0; k < baus * ESPECIAIS_POR_BAU && lista.length; k++) {
        const [x, y] = lista.splice(sorte(lista.length), 1)[0];
        grade[y][x] = deBau(); casas.push([x, y, { ...grade[y][x] }]);
      }
      eventos.push({ t: 'abrir', baus, casas });
      baus = 0;
    }
    function avalanche() {
      // Em cada coluna o que sobrou cai (os amigos ficam onde estão) e o vazio de cima se
      // enche com pedras novas.
      const novas = [];
      for (let x = 0; x < lado; x++) {
        const casas = [];
        for (let y = 0; y < lado; y++) if (!ocupada(x, y)) casas.push(y);
        const resto = casas.map(y => grade[y][x]).filter(Boolean);
        const nVazias = casas.length - resto.length;
        casas.forEach((y, k) => {
          if (k < nVazias) { grade[y][x] = sortearCasa(); novas.push([x, y]); } else grade[y][x] = resto[k - nVazias];
        });
      }
      eventos.push({ t: 'avalanche', grade: copiar(grade), novas });
    }
    const posicoes = () => amigos.map(a => [a.x, a.y]);
    // Espantalho: a turma sai da grade e cai em lugares novos; os buracos se enchem.
    function espantarTurma() {
      espantar = 0;
      soltarAmigos();
      eventos.push({ t: 'espantar', amigos: posicoes() });
      avalanche();
    }
    // Bomba: explode as pedras em volta (especiais ficam), a grade cresce uma casa (até
    // 8×8) e a turma cai de novo.
    function explodir() {
      const [cx, cy] = bombas.shift(), removidas = [];
      for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
        if (dentro(x, y) && grade[y][x] && (grade[y][x].t === 'gema' || grade[y][x].t === 'ponte')) { grade[y][x] = null; removidas.push([x, y]); }
      }
      if (lado < MAX_LADO) {
        lado++;
        for (const l of grade) l.push(null);
        grade.push(Array(lado).fill(null));
      }
      soltarAmigos();
      eventos.push({ t: 'explodir', centro: [cx, cy], removidas, lado, amigos: posicoes() });
      avalanche();
    }
    // Briga: 3 ou mais amigos grudados (em cima/embaixo/do lado). A nuvem passa por uma área
    // sorteada: recolhe trevos, moedas, espantalhos e bombas e tira as pedras do caminho.
    function grupoGrande() {
      for (const a of amigos) {
        const grupo = new Set([a]), fila = [a];
        while (fila.length) {
          const b = fila.shift();
          for (const c of amigos) if (!grupo.has(c) && Math.abs(b.x - c.x) + Math.abs(b.y - c.y) === 1) { grupo.add(c); fila.push(c); }
        }
        if (grupo.size >= 3) return true;
      }
      return false;
    }
    function brigar() {
      const r = 1 + sorte(2), cx = sorte(lado), cy = sorte(lado), area = [], coletados = [];
      for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
        if (!dentro(x, y)) continue;
        area.push([x, y]);
        const s = grade[y][x];
        if (!s || ocupada(x, y)) continue;
        if (s.t === 'gema' || s.t === 'ponte') { grade[y][x] = null; continue; }
        if (!COLETAVEIS_BRIGA.has(s.t)) continue;
        grade[y][x] = null;
        let v = 0;
        if (s.t === 'moeda') v = pagar(s.multiplicador === 'max' ? limite : aposta * s.multiplicador);
        if (s.t === 'trevo') trevos++;
        if (s.t === 'espantalho') espantar++;
        if (s.t === 'bomba') bombas.push([x, y]);
        coletados.push({ para: [x, y], simbolo: s, valor: v, total: ganho });
      }
      soltarAmigos();
      eventos.push({ t: 'briga', area, coletados, amigos: posicoes(), total: ganho });
      avalanche();
    }
    function acharTroca() {
      for (let i = 0; i < amigos.length; i++) for (let j = i + 1; j < amigos.length; j++) {
        const a = amigos[i], b = amigos[j];
        if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1) continue;
        [a.x, b.x] = [b.x, a.x]; [a.y, b.y] = [b.y, a.y];
        const ajuda = alvoDe(a) || alvoDe(b);
        [a.x, b.x] = [b.x, a.x]; [a.y, b.y] = [b.y, a.y];
        if (ajuda) return [i, j];
      }
      return null;
    }

    // No 1º giro grátis os baús que ficaram do giro pago abrem logo.
    if (bonus && baus) abrirBaus();
    let brigas = 0;
    for (let volta = 0; volta < 200 && !cheio(); volta++) {
      coletar();
      if (cheio()) break;
      if (baus && pedras().length) { abrirBaus(); continue; }
      if (espantar) { espantarTurma(); continue; }
      if (bombas.length) { explodir(); continue; }
      if (brigas < 4 && grupoGrande()) { brigas++; brigar(); continue; }
      const troca = acharTroca();
      if (troca) {
        const [i, j] = troca, a = amigos[i], b = amigos[j];
        const pa = [a.x, a.y], pb = [b.x, b.y];
        [a.x, a.y] = pb; [b.x, b.y] = pa;
        eventos.push({ t: 'trocar', amigos: [i, j], posicoes: [pb, pa] });
        continue;
      }
      if (pipocaAtiva && vazias().length) {
        encherPipoca();
        if (podeAlguem()) continue;
      }
      if (vazias().length || grade.some(l => l.some(s => s?.t === 'ponte'))) {
        // Pipoca que ninguém usou some antes de cair pedra nova.
        for (const l of grade) l.forEach((s, x) => { if (s?.t === 'ponte') l[x] = null; });
        avalanche();
        if (podeAlguem() || baus) continue;
      }
      break;
    }
    ganho = Math.round(ganho * 100) / 100;
    const giros = trevos >= TREVOS_BONUS ? (bonus ? GIROS_EXTRA : GIROS_BONUS) : 0;
    eventos.push({ t: 'fim', ganho, trevos, giros });
    return { eventos, ganho, giros, lado, niveis, medidor, baus, super: superBonus };
  }

  // Um giro (pago ou comprado) e, se der trevo, a sequência de giros grátis, que guarda
  // grade, níveis, medidor e baús. O teto vale pra jogada inteira.
  function jogar(aposta, modo = 'girar') {
    const esc = escalas[modo] ?? escala;
    const base = rodada(aposta, null, modo, esc);
    const bonus = [];
    let restantes = base.giros, acumulado = base.ganho, anterior = base;
    while (restantes > 0 && bonus.length < 60 && acumulado < TETO * aposta) {
      restantes--;
      const estado = { bonus: true, super: base.super, lado: anterior.super ? MAX_LADO : anterior.lado, niveis: anterior.niveis, medidor: anterior.medidor, baus: anterior.baus, acumulado };
      const r = rodada(aposta, estado, modo, esc);
      bonus.push(r);
      restantes += r.giros;
      acumulado = Math.round((acumulado + r.ganho) * 100) / 100;
      anterior = r;
    }
    return { base, bonus, total: Math.min(TETO * aposta, acumulado), fator: esc / ESCALA, modo };
  }
  return { rodada, jogar, valor: (cor, n) => PAGA[cor][n] * escala };
}
