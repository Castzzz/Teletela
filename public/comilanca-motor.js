// Motor da Colheita: grade de pedras e
// 4 amigos, um por cor, que andam comendo as pedras da cor deles e todos os especiais
// encostados. Quando ninguém mais come: abre os baús do medidor, o espantalho espanta a
// turma, a bomba explode e aumenta a grade, a turma briga, dois trocam de lugar ou o que
// sobrou cai e entram pedras novas (avalanche). Acaba quando nada disso destrava ninguém.
// Sem tela: devolve a lista de eventos pra animar. O servidor (comilanca.js) sorteia e
// paga; o app (public/comilanca.js) só anima os eventos.
export const CORES = ['vermelho', 'azul', 'verde', 'roxo'];
// Paytable com picos altos preservados nos níveis 6–7 (3,40× e 7,80×) para sensação de sorte rara.
// Todas as cores pagam igual (pedido do dono, 5.2).
const PAGA_COR = [0.088, 0.19, 0.39, 0.74, 1.44, 2.88, 6.40];
export const PAGA = Object.fromEntries(CORES.map(cor => [cor, PAGA_COR]));
export const NIVEIS = 7, MAX_NIVEL = NIVEIS - 1;
export const MIN_LADO = 6, MAX_LADO = 8;
export const TETO = 10000;          // ganho máximo de uma jogada inteira, × aposta
export const GIROS_BONUS = 5, GIROS_EXTRA = 1, TREVOS_BONUS = 3;
export const MEDIDOR = 23;          // era 26: enche baú ~13% mais rápido
export const MAX_BAUS = 3, ESPECIAIS_POR_BAU = 3;
export const CHANCE_VIRAR_ESPECIAL = 0.14; // cada pedra do cogumelo pode virar especial
// No máximo 1 giro extra, só pra quem recebeu de volta menos de 38% do preço. Entra com 3 baús prontos:
// é a chance de virar que segura as compras ruins sem subir o retorno de todo mundo.
export const SAIDEIRA = { piso: 0.38, max: 1, baus: 3 };

// Compras (X-iter). Preço em apostas; só no jogo normal.
export const COMPRAS = {
  caca:   { nome: 'Caça ao bônus',   preco: 3,   texto: '1 giro com mais de 4× a chance de bônus' },
  pipoca: { nome: 'Festa da pipoca', preco: 10,  texto: '1 giro com pipoca desde o começo' },
  grade:  { nome: 'Grade máxima',    preco: 25,  texto: '1 giro na grade 8×8 já abrindo 1 baú' },
  urubu:  { nome: 'Fuga do Urubu',   preco: 25,  texto: '1 giro liberando o Urubu direto na grade — quanto mais ele coleta, maior a recompensa ao vencê-lo' },
  bonus:  { nome: 'Bônus',           preco: 100, texto: '5 giros grátis que guardam níveis e grade. No começo caem mais medalhas' },
  super:  { nome: 'Super bônus',     preco: 500, texto: '5 giros grátis na 8×8. Chovem medalhas até o nível 5, e cada uma sobe as 4 cores' },
};
export const precoCompra = (modo, aposta) => COMPRAS[modo].preco * aposta;

function montarSorteio(esp) {
  const somaEsp = Object.values(esp).reduce((a, b) => a + b, 0);
  return [['gema', Math.max(0.01, Math.round((1 - somaEsp) * 100000) / 100000)], ...Object.entries(esp)];
}

// Perfis calibrados com scripts/simular-paraguaios.mjs, todos abaixo de 100% (a banca fica com a diferença).
// Bônus e Super comprados começam no nível 1 e "esquentam": enquanto a média da turma não chega em `ate`
// (0 = nível 1), caem muito mais medalhas e prismas, sempre de +1. Depois só o baú dá nível: a turma
// para perto do mesmo lugar toda vez, e o prêmio fica mais perto do preço.
const ESP_BASE   = { curinga: 0.00070, nivel: 0.00016, prisma: 0.00005, bomba: 0.00058, trevo: 0.0027, moeda: 0.00012, cogumelo: 0.00065, pipoca: 0.00048, espantalho: 0.00048, chave: 0.00012 };
const ESP_BONUS  = { curinga: 0.0020, nivel: 0.00070, prisma: 0.00010, bomba: 0.0010, trevo: 0.00040, moeda: 0.00040, cogumelo: 0.00075, pipoca: 0.00085, espantalho: 0.0009, chave: 0.00018 };
const ESP_COMPRA = { trevo: 0.00001, moeda: 0.00001, chave: 0.00001 };
const ESP_CACA   = { curinga: 0.0015, nivel: 0.00030, prisma: 0.00005, bomba: 0.00070, trevo: 0.0052, moeda: 0.00024, cogumelo: 0.00095, pipoca: 0.00055, espantalho: 0.00060, chave: 0.00012 };
const ESP_PIPOCA = { curinga: 0.0038, nivel: 0.00081, prisma: 0.00010, bomba: 0.00117, trevo: 0.00117, moeda: 0.00117, cogumelo: 0.0020, pipoca: 0.00117, espantalho: 0.00126, chave: 0.00013 };
// Grade: moeda/curinga um pouco mais e Caça com menos giro seco (0,42) pra devolver ~85% (pedido do dono).
const ESP_GRADE  = { curinga: 0.0095, nivel: 0.0031, prisma: 0.00042, bomba: 0.0018, trevo: 0.0028, moeda: 0.0056, cogumelo: 0.0036, pipoca: 0.0023, espantalho: 0.0023, chave: 0.00020 };
const ESP_URUBU  = { curinga: 0.0032, nivel: 0.0014, prisma: 0.00020, bomba: 0.0009, trevo: 0.0006, moeda: 0.0024, cogumelo: 0.0011, pipoca: 0.0009, espantalho: 0.0008 };
const ESP_SUPER  = { curinga: 0.00035, bomba: 0.00024, trevo: 0.00007, moeda: 0.00013, cogumelo: 0.00024, pipoca: 0.00024, espantalho: 0.00024, chave: 0.00002 };

export const SORTEIO = montarSorteio(ESP_BASE);
const SORTEIO_BONUS = montarSorteio(ESP_BONUS);
const SORTEIO_COMPRA = montarSorteio(ESP_COMPRA);
const SORTEIO_SUPER = montarSorteio(ESP_SUPER);

export const PERFIS = {
  girar:  { chanceMorto: 0.915, sorteio: SORTEIO, sorteioBonus: SORTEIO_BONUS },
  caca:   { chanceMorto: 0.535, sorteio: montarSorteio(ESP_CACA), sorteioBonus: SORTEIO_BONUS },
  pipoca: { chanceMorto: 0,    sorteio: montarSorteio(ESP_PIPOCA), sorteioBonus: SORTEIO_BONUS },
  grade:  { chanceMorto: 0,    sorteio: montarSorteio(ESP_GRADE), sorteioBonus: SORTEIO_BONUS },
  urubu:  { chanceMorto: 0,    sorteio: montarSorteio(ESP_URUBU), sorteioBonus: SORTEIO_BONUS },
  bonus:  { chanceMorto: 0,    sorteio: SORTEIO_COMPRA, sorteioBonus: SORTEIO_COMPRA, esquenta: { ate: 0.01, sorteio: montarSorteio({ ...ESP_COMPRA, nivel: 0.0070, prisma: 0.0004 }) } },
  super:  { chanceMorto: 0,    sorteio: SORTEIO_SUPER, sorteioBonus: SORTEIO_SUPER, esquenta: { ate: 2.99, sorteio: montarSorteio({ ...ESP_SUPER, nivel: 0.0230, prisma: 0.0025 }) } },
};

// Especiais que saem do baú (pesos) — foco em power-ups que criam cadeias na grade.
export const SORTEIO_BAU = [
  ['curinga', 25], ['cogumelo', 18], ['nivel', 14], ['moeda', 12], ['pipoca', 10], ['bomba', 8], ['espantalho', 7], ['chave', 2], ['prisma', 2], ['trevo', 2],
];
// Especiais dropados pelo Trem Locomotivo (1 garantido, até 3 por viagem — calibrado pro RTP ~94%).
export const SORTEIO_TREM = [
  ['curinga', 76], ['moeda', 10], ['cogumelo', 6], ['pipoca', 5], ['bomba', 2], ['espantalho', 1],
];
const PESO_TREM = SORTEIO_TREM.reduce((t, [, p]) => t + p, 0);
// Moedas: base um pouco mais frequente em 2×–10×, mantendo 100×, 250×, 500× e MAX.
export const MOEDAS = [[2, 44000], [5, 28500], [10, 16000], [25, 7200], [50, 3100], [100, 980], [250, 195], [500, 24], ['max', 1]];
// Trem Locomotivo (Pirots 3): ferrovia sempre presente na tela; o pássaro só embarca se puder comer do outro lado.
export const CHANCE_TREM = { girar: 1, caca: 1, pipoca: 1, grade: 1, urubu: 1, bonus: 1, super: 1 };
// Urubu (Bandit): chance de vencer cada duelo sucessivo (1º ao 4º amigo),
// recompensa acumulada por joias/especiais/pássaros (paga quando vencido em duelo) e Jogo das Moedas.
export const DUELO_URUBU = [0.50, 0.40, 0.30, 0.22];
export const MULT_RECOMPENSA_URUBU = [1, 1.75, 3.0, 5.0]; // multiplicador por amigos derrotados (0..3)
const BONUS_SAQUE_GEMA = 0.22;   // fração da aposta somada ao saque por gema/curinga (+ 22% do valor da pedra)
const PESO_VALOR_SAQUE = 0.22;   // fração do valor da pedra somada ao saque
const BONUS_SAQUE_ESP = 0.45;    // fração da aposta somada ao saque por especial coletado
const BONUS_SAQUE_AMIGO = 1.5;   // fração da aposta somada ao saque por amigo derrotado em duelo
// Moedas do Jogo das Moedas (clímax raro: ~1,3% das fugas do Urubu -> ganho garantido >= 50× a aposta!).
const MOEDAS_JOGO = [[5, 280], [10, 300], [25, 220], [50, 120], [100, 60], [250, 20]];
const JOGO_MOEDAS_MIN_MULT = 50;
const PESO_MOEDAS_JOGO = MOEDAS_JOGO.reduce((t, [, p]) => t + p, 0);
const PESO_MOEDAS = MOEDAS.reduce((t, [, p]) => t + p, 0);
const PESO_BAU = SORTEIO_BAU.reduce((t, [, p]) => t + p, 0);
const VIZINHOS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
// Medalha e prisma sobem 1, 2 ou 3 níveis.
const PASSOS = [[1, 0.65], [2, 0.27], [3, 0.08]];
const COLETAVEIS_BRIGA = new Set(['trevo', 'moeda', 'espantalho', 'bomba', 'chave']);
export const CHANCE_BRIGA_PAR = 0.22; // 2 amigos grudados travados brigam às vezes; 3+ sempre brigam

// Paytable fixa (1,0×) em todos os modos — o valor de cada pedra nunca muda nas compras.
export const ESCALA = 1;
export const ESCALAS = { girar: 1, caca: 1, pipoca: 1, grade: 1, urubu: 1, bonus: 1, super: 1 };

// Entre as casas que o amigo pode comer, vai primeiro na medalha/prisma (as próximas pedras
// valem mais), depois pipoca, bomba e chave, e só então pedra/curinga.
const prioridade = s => (s.t === 'nivel' || s.t === 'prisma' ? 2 : s.t === 'pipoca' || s.t === 'bomba' || s.t === 'chave' ? 1 : 0);
export function melhorVizinho(casas) {
  let melhor = null, nota = -1;
  for (const [x, y, s] of casas) { const n = prioridade(s); if (n > nota) { melhor = [x, y]; nota = n; } }
  return melhor;
}
export function criarMotor({ escala = ESCALA, escalas = ESCALAS, aleatorio = Math.random, sorteio = null, perfis = PERFIS } = {}) {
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
  function rodada(aposta, estado = null, modo = 'girar', esc = escala, { semMorto = false } = {}) {
    const bonus = Boolean(estado?.bonus);
    const perfil = perfis[modo] ?? perfis.girar;
    const modoRodada = bonus ? 'girar' : modo; // a compra vale só pro giro que ela compra
    const superBonus = Boolean(estado?.super) || (!bonus && modoRodada === 'super');
    let lado = superBonus || modoRodada === 'grade' ? MAX_LADO : (bonus ? estado.lado : MIN_LADO);
    const niveis = bonus ? { ...estado.niveis } : Object.fromEntries(CORES.map(c => [c, 0]));
    let medidor = bonus ? estado.medidor : 0, baus = bonus ? estado.baus : (modoRodada === 'grade' ? 1 : 0);
    const limite = TETO * aposta - (estado?.acumulado || 0);
    const pipocaAtiva = !bonus && modoRodada === 'pipoca';
    const tabela = sorteio ?? (bonus ? perfil.sorteioBonus : perfil.sorteio);
    // Bônus e Super comprados: enquanto a turma está fria, caem mais medalhas e prismas.
    const esquenta = !sorteio && (bonus || modoRodada === 'bonus' || modoRodada === 'super') ? perfil.esquenta : null;
    const fria = () => CORES.reduce((n, c) => n + niveis[c], 0) < esquenta.ate * CORES.length;
    const sortearCasa = () => {
      let r = aleatorio();
      const quente = !esquenta || !fria();
      for (const [t, p] of quente ? tabela : esquenta.sorteio) if ((r -= p) < 0) return quente ? especial(t) : { ...especial(t), ...(t === 'nivel' || t === 'prisma' ? { passos: 1 } : {}) };
      return especial('gema');
    };
    const valor = (cor, n) => Math.round(PAGA[cor][n] * esc * aposta * 100) / 100;

    const grade = Array.from({ length: lado }, () => Array.from({ length: lado }, sortearCasa));
    const amigos = CORES.map(cor => ({ cor, x: 0, y: 0, fora: true }));
    const ocupada = (x, y) => amigos.some(a => !a.fora && a.x === x && a.y === y);
    const dentro = (x, y) => x >= 0 && y >= 0 && x < lado && y < lado;

    // Amigos caem em casas sorteadas, sem cair em cima de especial (pedra some ali).
    function soltarAlguns(indices) {
      for (const i of indices) amigos[i].fora = true;
      const livres = [];
      for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
        if (!ocupada(x, y) && (!grade[y][x] || grade[y][x].t === 'gema' || grade[y][x].t === 'ponte')) livres.push([x, y]);
      }
      for (const i of indices) {
        let pos;
        if (livres.length) pos = livres.splice(sorte(livres.length), 1)[0];
        else {
          const fallback = [];
          for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) if (!ocupada(x, y)) fallback.push([x, y]);
          pos = fallback.length ? fallback[sorte(fallback.length)] : [sorte(lado), sorte(lado)];
        }
        const [x, y] = pos;
        grade[y][x] = null;
        Object.assign(amigos[i], { x, y, fora: false });
      }
    }
    const soltarAmigos = () => soltarAlguns(amigos.map((_, i) => i));

    // Giro seco (como nos ~75% de giros travados do Pirots 2): cai uma grade válida onde
    // nenhum amigo tem pedra da sua cor nem especial ao lado, nem amigos encostados pra trocar.
    const morto = !semMorto && !sorteio && !bonus && perfil.chanceMorto > 0 && aleatorio() < perfil.chanceMorto;
    if (morto) {
      // Escolhe 4 posições livres (de preferência não encostadas) SEM apagar casas na grade
      // nas tentativas descartadas — antes soltarAmigos() zerava posições a cada tentativa e
      // deixava buracos vazios no tabuleiro.
      const candidatas = [];
      for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
        if (grade[y][x]?.t === 'gema') candidatas.push([x, y]);
      }
      let escolhidas = null;
      for (let t = 0; t < 24; t++) {
        const pool = candidatas.slice();
        const pos = [];
        for (let i = 0; i < amigos.length; i++) {
          pos.push(pool.length ? pool.splice(sorte(pool.length), 1)[0] : [sorte(lado), sorte(lado)]);
        }
        escolhidas = pos;
        const encostados = pos.some(([ax, ay], i) => pos.some(([bx, by], j) => i < j && Math.abs(ax - bx) + Math.abs(ay - by) === 1));
        if (!encostados) break;
      }
      escolhidas.forEach(([x, y], i) => {
        grade[y][x] = null;
        Object.assign(amigos[i], { x, y, fora: false });
      });
      for (const a of amigos) {
        for (const [dx, dy] of VIZINHOS) {
          const x = a.x + dx, y = a.y + dy;
          if (!dentro(x, y) || ocupada(x, y)) continue;
          const proibidas = new Set();
          for (const b of amigos) if (Math.abs(b.x - x) + Math.abs(b.y - y) === 1) proibidas.add(b.cor);
          const permitidas = CORES.filter(c => !proibidas.has(c));
          grade[y][x] = { t: 'gema', cor: permitidas.length ? permitidas[sorte(permitidas.length)] : CORES[(CORES.indexOf(a.cor) + 1) % 4] };
        }
      }
      const trilhosMorto = !sorteio ? [{ esq: [0, sorte(lado)], dir: [lado - 1, sorte(lado)] }] : [];
      const eventos = [
        { t: 'inicio', lado, grade: copiar(grade), amigos: amigos.map(({ cor, x, y }) => ({ cor, x, y })), niveis: { ...niveis }, medidor, baus, super: superBonus, ...(trilhosMorto.length ? { trilhos: trilhosMorto } : {}) },
        { t: 'fim', ganho: 0, trevos: 0, giros: 0 },
      ];
      return { eventos, ganho: 0, giros: 0, lado, niveis, medidor, baus, super: superBonus };
    }

    soltarAmigos();
    if (!bonus && (modoRodada === 'bonus' || modoRodada === 'super')) {
      // Três trevos ao alcance da turma garantem a entrada nos giros grátis.
      for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) if (grade[y][x]?.t === 'trevo') grade[y][x] = especial('gema');
      const vizinhas = [];
      for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
        if (!ocupada(x, y) && amigos.some(a => Math.abs(x - a.x) + Math.abs(y - a.y) === 1)) vizinhas.push([x, y]);
      }
      for (let i = 0; i < TREVOS_BONUS; i++) { const [x, y] = vizinhas.splice(sorte(vizinhas.length), 1)[0]; grade[y][x] = { t: 'trevo' }; }
    }
    // Sorteia sempre exatamente 1 par de estações do Trem Locomotivo (1 na borda esq + 1 na borda dir).
    const trilhos = [];
    const chanceTrem = !sorteio ? (CHANCE_TREM[bonus ? 'bonus' : modoRodada] ?? 1) : 0;
    if (chanceTrem > 0 && aleatorio() < chanceTrem) {
      trilhos.push({ esq: [0, sorte(lado)], dir: [lado - 1, sorte(lado)] });
    }
    const eventos = [{ t: 'inicio', lado, grade: copiar(grade), amigos: amigos.map(({ cor, x, y }) => ({ cor, x, y })), niveis: { ...niveis }, medidor, baus, super: superBonus, ...(trilhos.length ? { trilhos: trilhos.map(tr => ({ esq: [...tr.esq], dir: [...tr.dir] })) } : {}) }];
    let ganho = 0, trevos = 0, espantar = 0, chaves = (!bonus && modoRodada === 'urubu') ? 1 : 0, urubus = 0;
    const bombas = [];
    const usouPonte = new Set();
    const trilhosUsados = new Set();
    const trilhosBloqAvisados = new Set();
    const planoPonte = new Map(); // cor -> fila de passos [x, y] atravessando pontes seguidas
    let pipocaNaVolta = false;
    const cheio = () => ganho >= limite - 1e-9;
    const pagar = v => { v = Math.min(v, limite - ganho); ganho = Math.round((ganho + v) * 100) / 100; return v; };

    const come = (a, s) => s && s.t !== 'ponte' && (s.t !== 'gema' || s.cor === a.cor);
    const deTrem = () => {
      let b = sorte(PESO_TREM);
      for (const [t, p] of SORTEIO_TREM) { if (b < p) return especial(t); b -= p; }
      return especial('curinga');
    };
    const estacaoConectavelEm = (a, x, y) => {
      if (!trilhos.length) return -1;
      for (let k = 0; k < trilhos.length; k++) {
        if (trilhosUsados.has(k)) continue;
        const tr = trilhos[k];
        let dest = null;
        if (tr.esq[0] === x && tr.esq[1] === y) dest = tr.dir;
        else if (tr.dir[0] === x && tr.dir[1] === y) dest = tr.esq;
        if (!dest) continue;
        const [tx, ty] = dest;
        if (!dentro(tx, ty) || ocupada(tx, ty)) continue;
        const destCel = grade[ty][tx];
        if (come(a, destCel) || (!destCel && VIZINHOS.some(([dx, dy]) => dentro(tx + dx, ty + dy) && !ocupada(tx + dx, ty + dy) && come(a, grade[ty + dy][tx + dx])))) {
          return k;
        }
      }
      return -1;
    };
    const encostadoEmOutroAmigo = (a, x, y) => amigos.some(o => o.cor !== a.cor && Math.abs(o.x - x) + Math.abs(o.y - y) === 1);
    // Pathfinding inteligente (Lookahead de Componente + Âncora Estratégica):
    // 1) Medalha/prisma útil alcançável → vai cedo para valorizar o resto da trilha.
    // 2) Cogumelo/pipoca alcançável → vai cedo para expandir o território.
    // 3) Folhas primeiro, Âncora por último → limpa ramos laterais antes de encerrar em
    //    uma Estação de Trem conectável, ponte de pipoca, amigo adjacente (Troca/Briga) ou centro.
    // 4) Na ponte de pipoca (uso único por amigo), escolhe a travessia pro território mais valioso.
    const ehUpgradeUtil = (cor, s) => {
      if (s.t === 'prisma') return CORES.some(c => niveis[c] < MAX_NIVEL);
      if (s.t === 'nivel') return superBonus ? CORES.some(c => niveis[c] < MAX_NIVEL) : niveis[cor] < MAX_NIVEL;
      return false;
    };
    function primeiroPassoBFS(a, pred) {
      const visto = new Set([a.x + ',' + a.y]);
      const fila = [];
      for (const [dx, dy] of VIZINHOS) {
        const nx = a.x + dx, ny = a.y + dy;
        if (!dentro(nx, ny) || ocupada(nx, ny) || !come(a, grade[ny][nx])) continue;
        const k = nx + ',' + ny;
        visto.add(k);
        fila.push([nx, ny, [nx, ny], 1]);
      }
      let melhor = null, melhorDist = Infinity, melhorNota = -1;
      while (fila.length) {
        const [x, y, prim, dist] = fila.shift();
        if (dist > melhorDist) break;
        const s = grade[y][x];
        const nota = pred(s);
        if (nota > 0) {
          if (dist < melhorDist || nota > melhorNota) {
            melhorDist = dist; melhorNota = nota; melhor = prim;
          }
          continue;
        }
        for (const [dx, dy] of VIZINHOS) {
          const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
          if (!dentro(nx, ny) || visto.has(k) || ocupada(nx, ny) || !come(a, grade[ny][nx])) continue;
          visto.add(k);
          fila.push([nx, ny, prim, dist + 1]);
        }
      }
      return melhor;
    }
    function pontuarTerritorioPonte(a, px, py) {
      const visto = new Set([a.x + ',' + a.y, px + ',' + py]);
      const fila = [];
      for (const [dx, dy] of VIZINHOS) {
        const nx = px + dx, ny = py + dy, k = nx + ',' + ny;
        if (!dentro(nx, ny) || visto.has(k) || ocupada(nx, ny) || !come(a, grade[ny][nx])) continue;
        visto.add(k);
        fila.push([nx, ny]);
      }
      if (!fila.length) return -1;
      let score = 0;
      while (fila.length) {
        const [x, y] = fila.shift();
        const s = grade[y][x];
        if (ehUpgradeUtil(a.cor, s)) score += s.t === 'prisma' ? 140 : 100;
        else if (s.t === 'moeda') score += s.multiplicador === 'max' ? 500 : 25 + Math.min(200, s.multiplicador * 2);
        else if (s.t === 'trevo') score += 60;
        else if (s.t === 'cogumelo' || s.t === 'pipoca' || s.t === 'bomba' || s.t === 'espantalho') score += 35;
        else score += 8;
        for (const [dx, dy] of VIZINHOS) {
          const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
          if (!dentro(nx, ny) || visto.has(k) || ocupada(nx, ny) || !come(a, grade[ny][nx])) continue;
          visto.add(k);
          fila.push([nx, ny]);
        }
      }
      return score;
    }
    function melhorPassoConectado(a) {
      const adjs = VIZINHOS
        .map(([dx, dy]) => [a.x + dx, a.y + dy])
        .filter(([x, y]) => dentro(x, y) && !ocupada(x, y) && come(a, grade[y][x]));
      if (!adjs.length) return null;
      if (adjs.length === 1) return adjs[0];

      // 1) Mapeia todo o componente comestível alcançável e encontra a Melhor Âncora Final
      const comp = new Map();
      const fila = [];
      const origemK = `${a.x},${a.y}`;
      for (const [nx, ny] of adjs) {
        const k = `${nx},${ny}`;
        comp.set(k, [nx, ny]);
        fila.push([nx, ny]);
      }
      while (fila.length) {
        const [x, y] = fila.shift();
        for (const [dx, dy] of VIZINHOS) {
          const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
          if (k === origemK || comp.has(k) || !dentro(nx, ny) || ocupada(nx, ny) || !come(a, grade[ny][nx])) continue;
          comp.set(k, [nx, ny]);
          fila.push([nx, ny]);
        }
      }
      const centro = (lado - 1) / 2;
      let ancoraK = null, melhorAncora = -Infinity;
      for (const [k, [x, y]] of comp) {
        let sc = 40 - (Math.abs(x - centro) + Math.abs(y - centro)) * 6;
        if (estacaoConectavelEm(a, x, y) >= 0) sc += 1000;
        if (!usouPonte.has(a.cor) && VIZINHOS.some(([dx, dy]) => dentro(x + dx, y + dy) && !ocupada(x + dx, y + dy) && grade[y + dy][x + dx]?.t === 'ponte')) sc += 400;
        if (encostadoEmOutroAmigo(a, x, y)) sc += 180;
        if (sc > melhorAncora) { melhorAncora = sc; ancoraK = k; }
      }

      // 2) Avalia cada vizinho imediato sem passar pela posição atual de `a`
      const avaliados = adjs.map(([nx, ny]) => {
        const k0 = `${nx},${ny}`;
        const sub = new Set([k0]);
        const q = [[nx, ny]];
        while (q.length) {
          const [x, y] = q.shift();
          for (const [dx, dy] of VIZINHOS) {
            const x2 = x + dx, y2 = y + dy, k2 = `${x2},${y2}`;
            if (k2 === origemK || sub.has(k2) || !comp.has(k2)) continue;
            sub.add(k2);
            q.push([x2, y2]);
          }
        }
        let grau = 0;
        for (const [dx, dy] of VIZINHOS) {
          const k2 = `${nx + dx},${ny + dy}`;
          if (k2 !== origemK && comp.has(k2)) grau++;
        }
        const ehTrem = estacaoConectavelEm(a, nx, ny) >= 0;
        return {
          pos: [nx, ny],
          k: k0,
          ehTrem,
          temAncora: sub.has(ancoraK),
          tamSub: sub.size,
          grau,
          prio: prioridade(grade[ny][nx]),
        };
      });

      // Nunca embarca no trem imediatamente se ainda há outra comida no lado atual
      const semTremImediato = avaliados.filter(v => !v.ehTrem);
      const pool = semTremImediato.length ? semTremImediato : avaliados;
      // Regra "Folhas primeiro, Âncora por último": se há ramo lateral que NÃO contém a Âncora, limpa o menor primeiro
      const laterais = pool.filter(v => !v.temAncora);
      if (laterais.length) {
        laterais.sort((u, v) => u.tamSub - v.tamSub || v.prio - u.prio || u.grau - v.grau);
        return laterais[0].pos;
      }
      // Todos os vizinhos alcançam a Âncora (ex.: ciclo/bloco 2×2): prefere especial/menor grau (sem partir o cluster)
      pool.sort((u, v) => v.prio - u.prio || u.grau - v.grau || u.tamSub - v.tamSub);
      return pool[0].pos;
    }
    function alvoDe(a, simulado = false) {
      const passoUpgrade = primeiroPassoBFS(a, s => ehUpgradeUtil(a.cor, s) ? (s.t === 'prisma' ? 10 : 1 + (s.passos || 1)) : 0);
      if (passoUpgrade) return passoUpgrade;
      const passoExpansao = primeiroPassoBFS(a, s => (s.t === 'cogumelo' ? 2 : s.t === 'pipoca' ? 1 : 0));
      if (passoExpansao) return passoExpansao;
      const passoConectado = melhorPassoConectado(a);
      if (passoConectado) return passoConectado;
      // 4) Pipoca multi-casa: se já está no meio de uma travessia de pontes, segue o próximo passo.
      if (!simulado) {
        const plano = planoPonte.get(a.cor);
        if (plano?.length) {
          const [px, py] = plano[0];
          if (Math.abs(px - a.x) + Math.abs(py - a.y) === 1 && !ocupada(px, py) && grade[py][px]?.t === 'ponte') return [px, py];
          planoPonte.delete(a.cor);
        }
      }
      if (usouPonte.has(a.cor)) return null;
      const vistoPonte = new Set([a.x + ',' + a.y]);
      const filaPonte = [];
      for (const [dx, dy] of VIZINHOS) {
        const nx = a.x + dx, ny = a.y + dy, k = nx + ',' + ny;
        if (!dentro(nx, ny) || ocupada(nx, ny) || grade[ny][nx]?.t !== 'ponte') continue;
        vistoPonte.add(k);
        filaPonte.push([nx, ny, [[nx, ny]]]);
      }
      let melhorCaminho = null, melhorScore = -1;
      while (filaPonte.length) {
        const [x, y, cam] = filaPonte.shift();
        const sc = pontuarTerritorioPonte(a, x, y);
        if (sc > 0) {
          const nota = sc - cam.length * 0.5;
          if (nota > melhorScore) { melhorScore = nota; melhorCaminho = cam; }
        }
        for (const [dx, dy] of VIZINHOS) {
          const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
          if (!dentro(nx, ny) || vistoPonte.has(k) || ocupada(nx, ny) || grade[ny][nx]?.t !== 'ponte') continue;
          vistoPonte.add(k);
          filaPonte.push([nx, ny, [...cam, [nx, ny]]]);
        }
      }
      if (!melhorCaminho) return null;
      if (!simulado) planoPonte.set(a.cor, melhorCaminho);
      return melhorCaminho[0];
    }
    const podeAlguem = () => amigos.some(a => alvoDe(a, true) || estacaoConectavelEm(a, a.x, a.y) >= 0);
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
    // 4º+ trevo na rodada base: dá +1 baú (se ainda cabe) ou +1 nível em todas as cores (mini-Prisma).
    function coletarTrevo() {
      trevos++;
      if (!bonus && trevos > TREVOS_BONUS) {
        if (baus < MAX_BAUS) { baus++; return 'bau'; }
        if (CORES.some(c => niveis[c] < MAX_NIVEL)) { subir(CORES, 1); return 'prisma'; }
      }
      return null;
    }
    function grupoDe(semente) {
      const cor = grade[semente[1]][semente[0]].cor, grupo = [], visto = new Set([semente.join()]), fila = [semente];
      while (fila.length) {
        const [x, y] = fila.shift(); grupo.push([x, y]);
        for (const [dx, dy] of VIZINHOS) {
          const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
          if (dentro(nx, ny) && !visto.has(k) && !ocupada(nx, ny) && grade[ny][nx]?.t === 'gema' && grade[ny][nx].cor === cor) { visto.add(k); fila.push([nx, ny]); }
        }
      }
      return grupo;
    }
    function pontuarGrupoCogumelo(grupo, corAmigo) {
      // Prioriza o maior bloco; dá bônus se o bloco encosta em especiais ou gemas já da cor do amigo.
      const emVolta = new Set(), noGrupo = new Set(grupo.map(([x, y]) => x + ',' + y));
      let extras = 0;
      for (const [x, y] of grupo) {
        for (const [dx, dy] of VIZINHOS) {
          const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
          if (!dentro(nx, ny) || noGrupo.has(k) || emVolta.has(k) || ocupada(nx, ny)) continue;
          emVolta.add(k);
          const s = grade[ny][nx];
          if (!s || s.t === 'ponte') continue;
          if (s.t === 'gema' && s.cor === corAmigo) extras += 4;
          else if (s.t !== 'gema') extras += 12;
        }
      }
      return grupo.length * 10 + extras;
    }
    // Cogumelo: avalia todos os blocos de outra cor encostados no amigo e escolhe o melhor.
    // Sem pedra de outra cor encostada, mantém a regra 5.2.4 (gera 1 especial de baú ao lado).
    function transformar(a, i) {
      const vizinhas = VIZINHOS.map(([dx, dy]) => [a.x + dx, a.y + dy]).filter(([x, y]) => dentro(x, y) && !ocupada(x, y));
      const inicio = vizinhas.filter(([x, y]) => grade[y][x]?.t === 'gema' && grade[y][x].cor !== a.cor);
      let grupoEscolhido = null;
      if (inicio.length) {
        const visitadas = new Set();
        let melhorScore = -1, melhores = [];
        for (const cand of inicio) {
          if (visitadas.has(cand.join())) continue;
          const g = grupoDe(cand);
          for (const p of g) visitadas.add(p.join());
          const sc = pontuarGrupoCogumelo(g, a.cor);
          if (sc > melhorScore) { melhorScore = sc; melhores = [g]; }
          else if (sc === melhorScore) melhores.push(g);
        }
        grupoEscolhido = melhores[sorte(melhores.length)];
      } else {
        const livres = vizinhas.filter(([x, y]) => !grade[y][x]);
        const lugar = livres.length ? livres : vizinhas.filter(([x, y]) => grade[y][x]?.t === 'gema');
        if (lugar.length) {
          const [x, y] = lugar[sorte(lugar.length)];
          grade[y][x] = deBau();
          eventos.push({ t: 'transformar', amigo: i, casas: [[x, y, { ...grade[y][x] }]] });
          return;
        }
        const l = pedras().filter(([x, y]) => grade[y][x].cor !== a.cor);
        const perto = Math.min(...l.map(([x, y]) => Math.abs(x - a.x) + Math.abs(y - a.y)));
        const maisPerto = l.filter(([x, y]) => Math.abs(x - a.x) + Math.abs(y - a.y) === perto);
        if (maisPerto.length) grupoEscolhido = grupoDe(maisPerto[sorte(maisPerto.length)]);
      }
      if (!grupoEscolhido) return;
      const casas = grupoEscolhido.map(([x, y]) => { grade[y][x] = aleatorio() < CHANCE_VIRAR_ESPECIAL ? deBau() : { t: 'gema', cor: a.cor }; return [x, y, { ...grade[y][x] }]; });
      eventos.push({ t: 'transformar', amigo: i, casas });
    }
    // Pipoca: enche todo vazio da grade com pipoca (o amigo pode atravessar uma vez).
    function encherPipoca() {
      const casas = vazias();
      for (const [x, y] of casas) grade[y][x] = { t: 'ponte' };
      if (casas.length) eventos.push({ t: 'pipoca', casas });
      return casas.length;
    }

    // Trem Locomotivo: se parou numa estação de trilho e PODE comer do outro lado, embarca!
    function embarcar(i, caminho) {
      const a = amigos[i];
      let embarcou = false;
      if (trilhos.length && !cheio()) {
        const idxTr = trilhos.findIndex((tr, k) => !trilhosUsados.has(k) && ((tr.esq[0] === a.x && tr.esq[1] === a.y) || (tr.dir[0] === a.x && tr.dir[1] === a.y)));
        if (idxTr >= 0) {
          const tr = trilhos[idxTr];
          const [tx, ty] = (tr.esq[0] === a.x && tr.esq[1] === a.y) ? tr.dir : tr.esq;
          // Só embarca se a estação oposta estiver livre de amigos E:
          // - for comestível pelo pássaro (mesma cor ou especial), OU
          // - estiver vazia com vizinho comestível (NUNCA pousa em cima de gema de outra cor!).
          const destCel = dentro(tx, ty) ? grade[ty][tx] : null;
          const podePousar = dentro(tx, ty) && !ocupada(tx, ty) && (
            come(a, destCel) ||
            (!destCel && VIZINHOS.some(([dx, dy]) => dentro(tx + dx, ty + dy) && !ocupada(tx + dx, ty + dy) && come(a, grade[ty + dy][tx + dx])))
          );
          if (podePousar) {
            trilhosUsados.add(idxTr); embarcou = true;
            // O trem sempre transporta o amigo e solta de 1 a 3 especiais bônus (1 garantido: 78%, 2: 16%, 3: 6%).
            const candidatasEsp = pedras().filter(([px, py]) => !(px === tx && py === ty) && !ocupada(px, py));
            const rollEsp = aleatorio();
            const qtdEsp = rollEsp < 0.78 ? 1 : rollEsp < 0.94 ? 2 : 3;
            const especiaisTrem = [];
            for (let k = 0; k < qtdEsp && candidatasEsp.length; k++) {
              const [sx, sy] = candidatasEsp.splice(sorte(candidatasEsp.length), 1)[0];
              grade[sy][sx] = deTrem();
              especiaisTrem.push([sx, sy, { ...grade[sy][sx] }]);
            }
            const origemTrem = [a.x, a.y];
            a.x = tx; a.y = ty;
            caminho.length = 0;
            // Se a própria casa de desembarque é comestível, já come na chegada (dentro do evento 'trem')!
            const sDest = grade[ty][tx];
            let chegada = null, evsChegada = [], posChegadaCogu = false, posChegadaPipoca = false;
            if (come(a, sDest)) {
              grade[ty][tx] = null;
              let vd = 0, encheuD = false, bonusTrevoD = null;
              if (sDest.t === 'gema' || sDest.t === 'curinga') { vd = pagar(valor(a.cor, niveis[a.cor])); encheuD = contar(); }
              if (sDest.t === 'moeda') vd = pagar(sDest.multiplicador === 'max' ? limite : aposta * sDest.multiplicador);
              if (sDest.t === 'trevo') { bonusTrevoD = coletarTrevo(); if (bonusTrevoD === 'bau') encheuD = true; }
              const subD = sDest.t === 'nivel' || sDest.t === 'prisma' ? (sDest.t === 'prisma' || superBonus ? CORES : [a.cor]) : null;
              const topoD = subD && subD.every(c => niveis[c] >= MAX_NIVEL);
              if (topoD) { vd = pagar(valor(a.cor, MAX_NIVEL)); encheuD = contar(); }
              chegada = { simbolo: sDest, valor: vd, total: ganho, medidor, baus };
              if (encheuD) evsChegada.push(bonusTrevoD === 'bau' ? { t: 'bau', baus, motivo: 'trevo' } : { t: 'bau', baus });
              if (bonusTrevoD === 'prisma') evsChegada.push({ t: 'prisma', passos: 1, niveis: { ...niveis }, motivo: 'trevo' });
              if (subD && !topoD) {
                const todasD = sDest.t === 'prisma' || superBonus;
                subir(todasD ? CORES : [a.cor], sDest.passos);
                evsChegada.push(todasD ? { t: 'prisma', passos: sDest.passos, niveis: { ...niveis } } : { t: 'nivel', amigo: i, cor: a.cor, nivel: niveis[a.cor], passos: sDest.passos });
              }
              if (sDest.t === 'cogumelo') posChegadaCogu = true;
              if (sDest.t === 'pipoca') posChegadaPipoca = true;
              if (sDest.t === 'espantalho') espantar++;
              if (sDest.t === 'bomba') bombas.push([tx, ty]);
              if (sDest.t === 'chave') chaves++;
            }
            eventos.push({ t: 'trem', amigo: i, de: origemTrem, para: [tx, ty], especiais: especiaisTrem, total: ganho, ...(chegada ? { chegada } : {}) });
            for (const evC of evsChegada) eventos.push(evC);
            if (posChegadaCogu) transformar(a, i);
            if (posChegadaPipoca) { pipocaNaVolta = true; usouPonte.clear(); planoPonte.clear(); encherPipoca(); }
          } else if (!trilhosBloqAvisados.has(idxTr)) {
            trilhosBloqAvisados.add(idxTr);
            eventos.push({ t: 'trem_bloqueado', amigo: i, de: [a.x, a.y], para: [tx, ty] });
          }
        }
      }
      return embarcou;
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
              const ramo = caminho.findLastIndex(([x, y]) => alvoDe({ x, y, cor: a.cor }, true));
              if (ramo < 0) {
                // Caiu na estação (solto, troca, briga) ou a pedra chegou depois: sem isto o trem ficava aceso e parado.
                if (estacaoConectavelEm(a, a.x, a.y) >= 0 && embarcar(i, caminho)) { andou = true; continue; }
                break;
              }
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
            if (s.t === 'ponte') {
              const pl = planoPonte.get(a.cor);
              if (pl?.length) pl.shift();
              if (!pl?.length) { planoPonte.delete(a.cor); usouPonte.add(a.cor); }
              eventos.push({ t: 'atravessar', amigo: i, de, para: [x, y] });
              continue;
            }
            let v = 0, encheu = false, bonusTrevo = null;
            if (s.t === 'gema' || s.t === 'curinga') { v = pagar(valor(a.cor, niveis[a.cor])); encheu = contar(); }
            if (s.t === 'moeda') v = pagar(s.multiplicador === 'max' ? limite : aposta * s.multiplicador);
            if (s.t === 'trevo') {
              bonusTrevo = coletarTrevo();
              if (bonusTrevo === 'bau') encheu = true;
            }
            // Medalha/prisma com tudo já no nível máximo: paga e conta no medidor como uma pedra.
            const subida = s.t === 'nivel' || s.t === 'prisma' ? (s.t === 'prisma' || superBonus ? CORES : [a.cor]) : null;
            const noTopo = subida && subida.every(c => niveis[c] >= MAX_NIVEL);
            if (noTopo) { v = pagar(valor(a.cor, MAX_NIVEL)); encheu = contar(); }
            eventos.push({ t: 'comer', amigo: i, de, para: [x, y], simbolo: s, valor: v, total: ganho, medidor, baus });
            if (encheu) eventos.push(bonusTrevo === 'bau' ? { t: 'bau', baus, motivo: 'trevo' } : { t: 'bau', baus });
            if (bonusTrevo === 'prisma') eventos.push({ t: 'prisma', passos: 1, niveis: { ...niveis }, motivo: 'trevo' });
            if (subida && !noTopo) {
              const todas = s.t === 'prisma' || superBonus;
              subir(todas ? CORES : [a.cor], s.passos);
              eventos.push(todas ? { t: 'prisma', passos: s.passos, niveis: { ...niveis } } : { t: 'nivel', amigo: i, cor: a.cor, nivel: niveis[a.cor], passos: s.passos });
            }
            if (s.t === 'cogumelo') transformar(a, i);
            if (s.t === 'pipoca') {
              pipocaNaVolta = true;
              usouPonte.clear(); // nova pipoca comida libera nova travessia pra turma
              planoPonte.clear();
              encherPipoca();
            }
            if (s.t === 'espantalho') espantar++;
            if (s.t === 'bomba') bombas.push([x, y]);
            if (s.t === 'chave') chaves++;
            embarcar(i, caminho);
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
      // Limpa qualquer pipoca restante antes da gravidade (inclusive após espantalho, bomba e briga).
      for (const l of grade) l.forEach((s, x) => { if (s?.t === 'ponte') l[x] = null; });
      pipocaNaVolta = false;
      planoPonte.clear();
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
    // Cada espantalho pego espanta uma vez (antes o primeiro zerava os outros).
    function espantarTurma() {
      espantar--;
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
        for (const tr of trilhos) tr.dir[0] = lado - 1;
      }
      soltarAmigos();
      eventos.push({ t: 'explodir', centro: [cx, cy], removidas, lado, amigos: posicoes(), ...(trilhos.length ? { trilhos: trilhos.map(tr => ({ esq: [...tr.esq], dir: [...tr.dir] })) } : {}) });
      avalanche();
    }
    // Briga: amigos grudados (em cima/embaixo/do lado). Com 3+ sempre brigam; em dupla
    // travada sem troca útil, brigam às vezes (CHANCE_BRIGA_PAR). A nuvem sai da posição
    // deles e percorre um caminho pelo mapa limpando pedras e recolhendo especiais.
    function gruposAdjacentes() {
      const vistos = new Set(), grupos = [];
      for (let i = 0; i < amigos.length; i++) {
        if (vistos.has(i)) continue;
        const grupo = [i], fila = [i];
        vistos.add(i);
        while (fila.length) {
          const u = fila.shift();
          for (let v = 0; v < amigos.length; v++) {
            if (!vistos.has(v) && Math.abs(amigos[u].x - amigos[v].x) + Math.abs(amigos[u].y - amigos[v].y) === 1) {
              vistos.add(v); grupo.push(v); fila.push(v);
            }
          }
        }
        if (grupo.length >= 2) grupos.push(grupo.sort((a, b) => a - b));
      }
      return grupos.sort((a, b) => b.length - a.length);
    }
    function brigar(participantes) {
      const origem = participantes.map(i => [amigos[i].x, amigos[i].y]);
      const foraDaBriga = new Set(
        amigos.map((a, i) => (participantes.includes(i) ? null : `${a.x},${a.y}`)).filter(Boolean)
      );
      let atual = origem[0];
      const caminho = [atual];
      const visitadas = new Set([atual.join(',')]);
      // Primeiro engloba os outros participantes adjacentes pra nuvem sair junto deles.
      while (true) {
        const outro = origem.find(([ox, oy]) => !visitadas.has(`${ox},${oy}`) && Math.abs(ox - atual[0]) + Math.abs(oy - atual[1]) === 1);
        if (!outro) break;
        caminho.push(outro);
        visitadas.add(outro.join(','));
        atual = outro;
      }
      // Passeia pelo tabuleiro sem pular casas nem atropelar quem não está na briga.
      const passosExtras = 4 + sorte(4);
      let semNovas = 0;
      for (let s = 0; s < passosExtras; s++) {
        const viz = VIZINHOS
          .map(([dx, dy]) => [atual[0] + dx, atual[1] + dy])
          .filter(([x, y]) => dentro(x, y) && !foraDaBriga.has(`${x},${y}`));
        if (!viz.length) break;
        const novos = viz.filter(([x, y]) => !visitadas.has(`${x},${y}`));
        if (!novos.length) {
          if (++semNovas >= 2) break;
        } else {
          semNovas = 0;
        }
        const anterior = caminho.length >= 2 ? caminho[caminho.length - 2] : null;
        const semVoltar = anterior ? viz.filter(([x, y]) => x !== anterior[0] || y !== anterior[1]) : viz;
        const coletaveis = novos.filter(([x, y]) => grade[y][x] && COLETAVEIS_BRIGA.has(grade[y][x].t));
        const pool = (coletaveis.length && aleatorio() < 0.70) ? coletaveis : (novos.length ? novos : (semVoltar.length ? semVoltar : viz));
        const prox = pool[sorte(pool.length)];
        caminho.push(prox);
        visitadas.add(prox.join(','));
        atual = prox;
      }
      const coletados = [], processadas = new Set(), extrasBriga = [];
      const maxNivelPart = Math.max(...participantes.map(i => niveis[amigos[i].cor]));
      for (let idx = 0; idx < caminho.length; idx++) {
        const [x, y] = caminho[idx], k = `${x},${y}`;
        if (processadas.has(k) || foraDaBriga.has(k)) continue;
        processadas.add(k);
        const s = grade[y][x];
        if (!s) continue;
        if (s.t === 'ponte') { grade[y][x] = null; continue; }
        if (s.t !== 'gema' && s.t !== 'curinga' && !COLETAVEIS_BRIGA.has(s.t)) continue;
        grade[y][x] = null;
        let v = 0;
        if (s.t === 'gema') {
          v = pagar(valor(s.cor, niveis[s.cor]));
        } else if (s.t === 'curinga') {
          v = pagar(valor(CORES[0], maxNivelPart));
        } else if (s.t === 'moeda') {
          v = pagar(s.multiplicador === 'max' ? limite : aposta * s.multiplicador);
        } else if (s.t === 'trevo') {
          const bonusTrevo = coletarTrevo();
          if (bonusTrevo === 'bau') extrasBriga.push({ t: 'bau', baus, motivo: 'trevo' });
          else if (bonusTrevo === 'prisma') extrasBriga.push({ t: 'prisma', passos: 1, niveis: { ...niveis }, motivo: 'trevo' });
        } else if (s.t === 'espantalho') {
          espantar++;
        } else if (s.t === 'bomba') {
          bombas.push([x, y]);
        } else if (s.t === 'chave') {
          chaves++;
        }
        coletados.push({ para: [x, y], passo: idx, simbolo: s, valor: v, total: ganho });
      }
      soltarAlguns(participantes);
      eventos.push({
        t: 'briga', participantes, origem, caminho, area: caminho, coletados,
        amigos: posicoes(), total: ganho,
      });
      for (const ev of extrasBriga) eventos.push(ev);
      avalanche();
    }
    function acharTroca() {
      for (let i = 0; i < amigos.length; i++) for (let j = i + 1; j < amigos.length; j++) {
        const a = amigos[i], b = amigos[j];
        if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1) continue;
        [a.x, b.x] = [b.x, a.x]; [a.y, b.y] = [b.y, a.y];
        const ajuda = alvoDe(a, true) || alvoDe(b, true);
        [a.x, b.x] = [b.x, a.x]; [a.y, b.y] = [b.y, a.y];
        if (ajuda) return [i, j];
      }
      return null;
    }

    // ---- O Urubu (Bandit's Escape + Duelos + Jogo das Moedas) ----
    function sortearMoedaJogo() {
      let b = sorte(PESO_MOEDAS_JOGO);
      for (const [mult, p] of MOEDAS_JOGO) { if (b < p) return mult; b -= p; }
      return 2;
    }
    function jogoDasMoedas() {
      // Limpa o tabuleiro inteiro e dispara 8–12 moedas de alto valor com ganho mínimo garantido (>= 50× a aposta)!
      for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) grade[y][x] = null;
      const todas = [];
      for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) todas.push([x, y]);
      const qtd = 8 + sorte(5);
      const sorteadas = [];
      let somaMult = 0;
      for (let k = 0; k < qtd && todas.length; k++) {
        const [mx, my] = todas.splice(sorte(todas.length), 1)[0];
        const mult = sortearMoedaJogo();
        somaMult += mult;
        sorteadas.push({ x: mx, y: my, multiplicador: mult });
      }
      // Garante no mínimo 50× a aposta no Jogo das Moedas (reforça a última moeda se vier baixo)
      if (somaMult < JOGO_MOEDAS_MIN_MULT && sorteadas.length) {
        const falta = JOGO_MOEDAS_MIN_MULT - somaMult;
        const degraus = [10, 25, 50, 100, 250];
        const alvo = degraus.find(d => d >= sorteadas.at(-1).multiplicador + falta) || 100;
        sorteadas.at(-1).multiplicador = alvo;
      }
      // Ordena da menor pra maior pra construir tensão crescente na coleta!
      sorteadas.sort((a, b) => a.multiplicador - b.multiplicador);
      const moedas = [];
      let totalMoedas = 0;
      for (const m of sorteadas) {
        if (cheio()) break;
        const v = pagar(aposta * m.multiplicador);
        totalMoedas = Math.round((totalMoedas + v) * 100) / 100;
        moedas.push({ x: m.x, y: m.y, multiplicador: m.multiplicador, valor: v, total: ganho });
      }
      soltarAmigos();
      eventos.push({ t: 'jogo_moedas', moedas, totalMoedas, total: ganho, amigos: posicoes() });
      if (!cheio()) avalanche();
    }
    function executarUrubu() {
      chaves = Math.max(0, chaves - 1);
      urubus++;
      // Escolhe casa livre na borda pra entrar
      const bordas = [];
      for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
        if ((x === 0 || y === 0 || x === lado - 1 || y === lado - 1) && !ocupada(x, y)) bordas.push([x, y]);
      }
      const [sx, sy] = bordas.length ? bordas[sorte(bordas.length)] : [0, 0];
      let ux = sx, uy = sy, derrotados = 0, saqueBase = 0;
      const nocauteados = [];
      const calcRecompensa = () => Math.round(saqueBase * MULT_RECOMPENSA_URUBU[Math.min(derrotados, MULT_RECOMPENSA_URUBU.length - 1)] * 100) / 100;
      eventos.push({ t: 'urubu_solta', x: ux, y: uy, recompensa: 0, multRecompensa: 1 });

      const comerCasaUrubu = (x, y, de) => {
        const s = grade[y][x];
        grade[y][x] = null;
        if (!s || s.t === 'ponte') {
          eventos.push({ t: 'urubu_anda', de, para: [x, y], simbolo: null, valor: 0, total: ganho, medidor, baus, recompensa: calcRecompensa() });
          return;
        }
        let v = 0, encheu = false, bonusTrevo = null, coguUrubu = false, pipocaUrubu = false;
        if (s.t === 'gema') {
          v = pagar(valor(s.cor, niveis[s.cor])); encheu = contar();
          saqueBase += v * PESO_VALOR_SAQUE + aposta * BONUS_SAQUE_GEMA;
        } else if (s.t === 'curinga') {
          const maxN = Math.max(...CORES.map(c => niveis[c]));
          v = pagar(valor(CORES[0], maxN)); encheu = contar();
          saqueBase += v * PESO_VALOR_SAQUE + aposta * BONUS_SAQUE_GEMA;
        } else if (s.t === 'moeda') {
          v = pagar(s.multiplicador === 'max' ? limite : aposta * s.multiplicador);
          saqueBase += aposta * BONUS_SAQUE_ESP;
        } else if (s.t === 'trevo') {
          bonusTrevo = coletarTrevo(); if (bonusTrevo === 'bau') encheu = true;
          saqueBase += aposta * BONUS_SAQUE_ESP;
        } else if (s.t === 'nivel' || s.t === 'prisma') {
          const alvos = s.t === 'prisma' || superBonus ? CORES : [CORES[sorte(CORES.length)]];
          const todasN = alvos.every(c => niveis[c] >= MAX_NIVEL);
          if (todasN) { v = pagar(valor(CORES[0], MAX_NIVEL)); encheu = contar(); }
          else {
            subir(alvos, s.passos || 1);
            eventos.push({ t: 'prisma', passos: s.passos || 1, niveis: { ...niveis } });
          }
          saqueBase += aposta * BONUS_SAQUE_ESP;
        } else if (s.t === 'cogumelo') {
          coguUrubu = true;
          saqueBase += aposta * BONUS_SAQUE_ESP;
        } else if (s.t === 'pipoca') {
          pipocaUrubu = true;
          saqueBase += aposta * BONUS_SAQUE_ESP;
        } else if (s.t === 'espantalho') {
          espantar++;
          saqueBase += aposta * BONUS_SAQUE_ESP;
        } else if (s.t === 'bomba') {
          bombas.push([x, y]);
          saqueBase += aposta * BONUS_SAQUE_ESP;
        } else if (s.t === 'chave') {
          saqueBase += aposta * BONUS_SAQUE_ESP;
        }
        eventos.push({ t: 'urubu_anda', de, para: [x, y], simbolo: s, valor: v, total: ganho, medidor, baus, recompensa: calcRecompensa() });
        if (encheu) eventos.push(bonusTrevo === 'bau' ? { t: 'bau', baus, motivo: 'trevo' } : { t: 'bau', baus });
        if (bonusTrevo === 'prisma') eventos.push({ t: 'prisma', passos: 1, niveis: { ...niveis }, motivo: 'trevo' });
        if (coguUrubu) {
          // Cogumelo do Urubu: transforma até 3 gemas em volta (3×3) em especiais aleatórios!
          const emVolta = [];
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const nx = x + dx, ny = y + dy;
            if (dentro(nx, ny) && !ocupada(nx, ny) && grade[ny][nx]?.t === 'gema') emVolta.push([nx, ny]);
          }
          const casasEsp = [];
          for (let k = 0; k < 3 && emVolta.length; k++) {
            const [ex, ey] = emVolta.splice(sorte(emVolta.length), 1)[0];
            grade[ey][ex] = deTrem();
            casasEsp.push([ex, ey, { ...grade[ey][ex] }]);
          }
          if (casasEsp.length) eventos.push({ t: 'transformar', origem: [x, y], casas: casasEsp, motivo: 'urubu' });
        }
        if (pipocaUrubu) {
          pipocaNaVolta = true;
          usouPonte.clear();
          planoPonte.clear();
          encherPipoca();
        }
      };

      if (grade[uy][ux] && grade[uy][ux].t !== 'ponte') comerCasaUrubu(ux, uy, [ux, uy]);

      let corFoco = (eventos.at(-1)?.t === 'urubu_anda' && eventos.at(-1)?.simbolo?.t === 'gema')
        ? eventos.at(-1).simbolo.cor : null;
      const ehEspecial = s => s && s.t !== 'gema' && s.t !== 'ponte';
      const ehFocoOuEsp = (x, y) => {
        const s = grade[y][x];
        if (!s || s.t === 'ponte') return false;
        return ehEspecial(s) || (corFoco && s.t === 'gema' && s.cor === corFoco);
      };
      const bfsPrimeiroPasso = (predAlvo, podePassar) => {
        const vistos = new Set([`${ux},${uy}`]);
        const fila = [];
        for (const [dx, dy] of VIZINHOS) {
          const nx = ux + dx, ny = uy + dy;
          if (!dentro(nx, ny) || ocupada(nx, ny)) continue;
          if (predAlvo(nx, ny)) return [nx, ny];
          if (!podePassar(nx, ny)) continue;
          vistos.add(`${nx},${ny}`);
          fila.push({ x: nx, y: ny, primeiro: [nx, ny] });
        }
        while (fila.length) {
          const cur = fila.shift();
          for (const [dx, dy] of VIZINHOS) {
            const nx = cur.x + dx, ny = cur.y + dy, k = `${nx},${ny}`;
            if (!dentro(nx, ny) || vistos.has(k) || ocupada(nx, ny)) continue;
            if (predAlvo(nx, ny)) return cur.primeiro;
            if (!podePassar(nx, ny)) continue;
            vistos.add(k);
            fila.push({ x: nx, y: ny, primeiro: cur.primeiro });
          }
        }
        return null;
      };

      let venceuTodos = false;
      const maxPassosUrubu = lado * lado * 3;
      for (let passo = 0; passo < maxPassosUrubu && !cheio(); passo++) {
        // 1) Coleta por COR primeiro: limpa TODAS as gemas da corFoco atual (e especiais alcançáveis)
        //    antes de começar um duelo!
        let prox = null;
        if (corFoco) {
          for (const [dx, dy] of VIZINHOS) {
            const nx = ux + dx, ny = uy + dy;
            if (dentro(nx, ny) && !ocupada(nx, ny) && ehFocoOuEsp(nx, ny)) {
              if (!prox || ehEspecial(grade[ny][nx])) prox = [nx, ny];
            }
          }
          if (!prox) {
            prox = bfsPrimeiroPasso(
              (x, y) => ehFocoOuEsp(x, y),
              (x, y) => !grade[y][x] || grade[y][x].t === 'ponte' || ehFocoOuEsp(x, y),
            );
          }
        }
        // 2) Terminou a cor atual: se encostou em algum amigo vivo → DUELO cinematográfico!
        if (!prox) {
          const j = amigos.findIndex(a => !a.fora && Math.abs(a.x - ux) + Math.abs(a.y - uy) === 1);
          if (j >= 0) {
            const chance = DUELO_URUBU[Math.min(derrotados, DUELO_URUBU.length - 1)];
            const urubuVenceu = aleatorio() < chance;
            const alvoPos = [amigos[j].x, amigos[j].y];
            if (!urubuVenceu) {
              const premioRecompensa = pagar(calcRecompensa());
              eventos.push({
                t: 'urubu_duelo', amigo: j, vencedor: 'amigo', derrotados,
                de: [ux, uy], para: alvoPos,
                recompensa: premioRecompensa, total: ganho,
                multRecompensa: MULT_RECOMPENSA_URUBU[Math.min(derrotados, MULT_RECOMPENSA_URUBU.length - 1)],
              });
              break;
            }
            derrotados++;
            saqueBase += aposta * BONUS_SAQUE_AMIGO;
            amigos[j].fora = true;
            nocauteados.push(j);
            const de = [ux, uy];
            ux = alvoPos[0]; uy = alvoPos[1];
            const multAtual = MULT_RECOMPENSA_URUBU[Math.min(derrotados, MULT_RECOMPENSA_URUBU.length - 1)];
            eventos.push({
              t: 'urubu_duelo', amigo: j, vencedor: 'urubu', derrotados,
              de, para: [ux, uy],
              recompensa: calcRecompensa(), multRecompensa: multAtual,
            });
            if (amigos.every(a => a.fora)) { venceuTodos = true; break; }
            continue;
          }
        }
        // 3) Sem duelo e acabou a corFoco: troca pra próxima cor disponível adjacente (ou mais próxima via vazias)
        if (!prox) {
          let vizNova = null, melhorN = -1;
          for (const [dx, dy] of VIZINHOS) {
            const nx = ux + dx, ny = uy + dy;
            if (!dentro(nx, ny) || ocupada(nx, ny)) continue;
            const s = grade[ny][nx];
            if (!s || s.t === 'ponte') continue;
            const n = s.t === 'gema' ? niveis[s.cor] : 10;
            if (n > melhorN) { melhorN = n; vizNova = [nx, ny]; }
          }
          if (vizNova) {
            prox = vizNova;
          } else {
            // BFS por casas vazias até qualquer gema/especial ou até encostar num amigo vivo
            prox = bfsPrimeiroPasso(
              (x, y) => {
                const s = grade[y][x];
                const adjA = amigos.some(a => !a.fora && Math.abs(a.x - x) + Math.abs(a.y - y) === 1);
                return (s && s.t !== 'ponte') || adjA;
              },
              (x, y) => !grade[y][x] || grade[y][x].t === 'ponte',
            );
          }
          if (prox) {
            const sp = grade[prox[1]][prox[0]];
            if (sp?.t === 'gema' && sp.cor !== corFoco) {
              corFoco = sp.cor;
              eventos.push({ t: 'urubu_cor', cor: corFoco });
            }
          }
        }
        if (!prox) break;
        const de = [ux, uy];
        ux = prox[0]; uy = prox[1];
        comerCasaUrubu(ux, uy, de);
      }

      if (venceuTodos) {
        eventos.push({ t: 'urubu_fim', venceuTodos: true, derrotados, total: ganho });
        jogoDasMoedas();
      } else {
        if (nocauteados.length) soltarAlguns(nocauteados);
        const retorno = nocauteados.map(idx => [idx, amigos[idx].x, amigos[idx].y]);
        eventos.push({ t: 'urubu_fim', venceuTodos: false, derrotados, total: ganho, retorno });
        if (!cheio()) avalanche();
      }
    }

    // No 1º giro grátis (ou na Grade Máxima) os baús pendentes abrem logo.
    if ((bonus || modoRodada === 'grade') && baus) abrirBaus();
    let brigas = 0;
    const paresTestados = new Set();
    for (let volta = 0; volta < 200 && !cheio(); volta++) {
      coletar();
      if (cheio()) break;
      if (baus && pedras().length) { abrirBaus(); continue; }
      if (chaves > 0 && urubus < 4) { executarUrubu(); continue; }
      if (espantar) { espantarTurma(); continue; }
      if (bombas.length) { explodir(); continue; }
      const grupos = brigas < 4 ? gruposAdjacentes() : [];
      const grupo3 = grupos.find(g => g.length >= 3);
      if (grupo3) { brigas++; brigar(grupo3); continue; }
      const troca = acharTroca();
      if (troca) {
        const [i, j] = troca, a = amigos[i], b = amigos[j];
        const pa = [a.x, a.y], pb = [b.x, b.y];
        [a.x, a.y] = pb; [b.x, b.y] = pa;
        eventos.push({ t: 'trocar', amigos: [i, j], posicoes: [pb, pa] });
        continue;
      }
      if (grupos.length) {
        let brigou = false;
        for (const par of grupos) {
          const chave = par.map(i => `${i}:${amigos[i].x},${amigos[i].y}`).join('|');
          if (paresTestados.has(chave)) continue;
          paresTestados.add(chave);
          if (aleatorio() < CHANCE_BRIGA_PAR) { brigas++; brigar(par); brigou = true; break; }
        }
        if (brigou) continue;
      }
      if ((pipocaAtiva || pipocaNaVolta) && vazias().length) {
        encherPipoca();
        if (podeAlguem()) continue;
      }
      if (vazias().length || grade.some(l => l.some(s => s?.t === 'ponte'))) {
        // Pipoca que ninguém usou some antes de cair pedra nova.
        pipocaNaVolta = false;
        planoPonte.clear();
        for (const l of grade) l.forEach((s, x) => { if (s?.t === 'ponte') l[x] = null; });
        avalanche();
        if (podeAlguem() || baus) continue;
      }
      break;
    }
    ganho = Math.round(ganho * 100) / 100;
    // Fora do bônus: 3 trevos abrem 5 giros grátis. Dentro do bônus: cada trevo dá +1 giro grátis!
    const giros = bonus ? trevos * GIROS_EXTRA : (trevos >= TREVOS_BONUS ? GIROS_BONUS : 0);
    eventos.push({ t: 'fim', ganho, trevos, giros });
    return { eventos, ganho, giros, lado, niveis, medidor, baus, super: superBonus };
  }

  // Um giro (pago ou comprado) e, se der trevo, a sequência de giros grátis, que guarda
  // grade, níveis, medidor e baús. O teto vale pra jogada inteira.
  function jogar(aposta, modo = 'girar', opcoes = {}) {
    const esc = escalas[modo] ?? escala;
    const base = rodada(aposta, null, modo, esc, opcoes);
    const bonus = [];
    let restantes = base.giros, acumulado = base.ganho, anterior = base, saideiras = 0;
    const custoCompra = (modo === 'bonus' || modo === 'super') ? precoCompra(modo, aposta) : 0;
    while (bonus.length < 60 && acumulado < TETO * aposta) {
      let ehSaideira = false;
      if (restantes <= 0) {
        if (custoCompra > 0 && saideiras < SAIDEIRA.max && acumulado < custoCompra * SAIDEIRA.piso) {
          restantes = 1;
          saideiras++;
          ehSaideira = true;
        } else break;
      }
      restantes--;
      const estado = {
        bonus: true,
        super: base.super,
        lado: anterior.super ? MAX_LADO : anterior.lado,
        niveis: anterior.niveis,
        medidor: anterior.medidor,
        baus: ehSaideira ? Math.max(SAIDEIRA.baus, anterior.baus) : anterior.baus,
        acumulado,
      };
      const r = rodada(aposta, estado, modo, esc);
      bonus.push(ehSaideira ? { ...r, saideira: true } : r);
      restantes += r.giros;
      acumulado = Math.round((acumulado + r.ganho) * 100) / 100;
      anterior = r;
    }
    return { base, bonus, total: Math.min(TETO * aposta, acumulado), fator: esc / ESCALA, modo, saideiras };
  }
  return { rodada, jogar, valor: (cor, n) => PAGA[cor][n] * escala };
}
