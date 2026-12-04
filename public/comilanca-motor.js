// Motor da Colheita: grade de pedras e
// 4 amigos, um por cor, que andam comendo as pedras da cor deles e todos os especiais
// encostados. Quando ninguém mais come: abre os baús do medidor, o espantalho espanta a
// turma, a bomba explode e aumenta a grade, a turma briga, dois trocam de lugar ou o que
// sobrou cai e entram pedras novas (avalanche). Acaba quando nada disso destrava ninguém.
// Sem tela: devolve a lista de eventos pra animar. O servidor (comilanca.js) sorteia e
// paga; o app (public/comilanca.js) só anima os eventos.
export const CORES = ['vermelho', 'azul', 'verde', 'roxo'];
// Quanto paga uma pedra (× aposta) por nível — paytable fixa (1,0×) em todos os modos.
// Curva calibrada pra dar piso saudável no bônus (mediana ~50%+ do custo, ~27% de lucro)
// sem sacrificar picos altos nos níveis 6–7 e moedas até o teto de 10.000×.
// Todas as cores pagam igual (pedido do dono, 5.2): a tabela é a média das 4 de antes
// (vermelho > roxo > verde > azul). Cada cor aparece com a mesma chance, então o retorno
// médio não muda.
const PAGA_COR = [0.10, 0.26, 0.57, 1.07, 1.96, 3.80, 8.45];
export const PAGA = Object.fromEntries(CORES.map(cor => [cor, PAGA_COR]));
export const NIVEIS = 7, MAX_NIVEL = NIVEIS - 1;
export const MIN_LADO = 6, MAX_LADO = 8;
export const TETO = 10000;          // ganho máximo de uma jogada inteira, × aposta
export const GIROS_BONUS = 5, GIROS_EXTRA = 1, TREVOS_BONUS = 3;
export const MEDIDOR = 26;          // pedras/curingas recolhidos pra encher um baú
export const MAX_BAUS = 3, ESPECIAIS_POR_BAU = 3;
export const CHANCE_VIRAR_ESPECIAL = 0.14; // cada pedra do cogumelo pode virar especial

// Compras (X-iter). Preço em apostas; só no jogo normal.
export const COMPRAS = {
  caca:   { nome: 'Caça ao bônus',   preco: 3,   texto: '1 giro com mais de 4× a chance de bônus' },
  pipoca: { nome: 'Festa da pipoca', preco: 10,  texto: '1 giro com pipoca desde o começo' },
  grade:  { nome: 'Grade máxima',    preco: 25,  texto: '1 giro na grade 8×8' },
  bonus:  { nome: 'Bônus',           preco: 100, texto: 'Entra direto nos 5 giros grátis com níveis e grade acumulados' },
  super:  { nome: 'Super bônus',     preco: 500, texto: 'Giros grátis na 8×8, e toda medalha sobe as 4 cores' },
};
export const precoCompra = (modo, aposta) => COMPRAS[modo].preco * aposta;

function montarSorteio(esp) {
  const somaEsp = Object.values(esp).reduce((a, b) => a + b, 0);
  return [['gema', Math.max(0.01, Math.round((1 - somaEsp) * 100000) / 100000)], ...Object.entries(esp)];
}

// Perfis de sorteio (reel sets) calibrados por simulação pra ~94% de RTP em todos os modos
// mantendo a mesma tabela PAGA (ESCALA = 1,0) — exatamente como no Pirots 2:
// - MEDIDOR = 26 e mais power-ups de ação (cogumelo, pipoca, bomba, espantalho, curinga)
//   pra quase toda jogada ativa abrir baú e encadear especiais.
// - girar: ~23–25% de giros ativos, igual ao hit frequency do original.
const ESP_BASE   = { curinga: 0.0080, nivel: 0.0012, prisma: 0.0002, bomba: 0.0044, trevo: 0.0062, moeda: 0.0012, cogumelo: 0.0074, pipoca: 0.0038, espantalho: 0.0044 };
// Giros grátis (5.2.3): medalha/prisma ~3× mais (o dono achou que a pedra quase não subia de nível)
// e metade dos cogumelos pra segurar o retorno (vale pros giros grátis que saem girando).
const ESP_BONUS  = { curinga: 0.0084, nivel: 0.0030, prisma: 0.0004, bomba: 0.0044, trevo: 0.0014, moeda: 0.0015, cogumelo: 0.0035, pipoca: 0.0040, espantalho: 0.0044 };
// 5.2.3, metas do dono pela chance de lucro: Bônus comprado ~30% (retorno ~113%), Super ~37%
// (~106%), Pipoca e Grade ~20%; a Caça abre bônus a cada ~100 giros. Os giros grátis do Bônus
// comprado têm mais curinga/moeda que os que saem girando (tabela própria).
const ESP_COMPRA = { curinga: 0.0134, nivel: 0.0030, prisma: 0.0004, bomba: 0.0044, trevo: 0.0014, moeda: 0.0024, cogumelo: 0.0035, pipoca: 0.0040, espantalho: 0.0044 };
const ESP_CACA   = { ...ESP_BASE, trevo: 0.0090 };
const ESP_PIPOCA = { curinga: 0.0143, nivel: 0.0030, prisma: 0.0006, bomba: 0.0054, trevo: 0.0038, moeda: 0.0042, cogumelo: 0.0094, pipoca: 0.0050, espantalho: 0.0054 };
const ESP_GRADE  = { curinga: 0.0192, nivel: 0.0082, prisma: 0.0014, bomba: 0.0048, trevo: 0.0074, moeda: 0.0106, cogumelo: 0.0118, pipoca: 0.0062, espantalho: 0.0066 };
const ESP_SUPER  = { curinga: 0.0155, nivel: 0.0041, prisma: 0.0010, bomba: 0.0040, trevo: 0.0016, moeda: 0.0066, cogumelo: 0.0088, pipoca: 0.0044, espantalho: 0.0044 };

export const SORTEIO = montarSorteio(ESP_BASE);
const SORTEIO_BONUS = montarSorteio(ESP_BONUS);
const SORTEIO_SUPER = montarSorteio(ESP_SUPER);

export const PERFIS = {
  girar:  { chanceMorto: 0.845, sorteio: SORTEIO, sorteioBonus: SORTEIO_BONUS },
  caca:   { chanceMorto: 0.62, sorteio: montarSorteio(ESP_CACA), sorteioBonus: SORTEIO_BONUS },
  pipoca: { chanceMorto: 0,    sorteio: montarSorteio(ESP_PIPOCA), sorteioBonus: SORTEIO_BONUS },
  grade:  { chanceMorto: 0,    sorteio: montarSorteio(ESP_GRADE), sorteioBonus: SORTEIO_BONUS },
  bonus:  { chanceMorto: 0,    sorteio: SORTEIO, sorteioBonus: montarSorteio(ESP_COMPRA) },
  super:  { chanceMorto: 0,    sorteio: SORTEIO_SUPER, sorteioBonus: SORTEIO_SUPER },
};

// Especiais que saem do baú (pesos) — foco em power-ups que criam cadeias na grade.
export const SORTEIO_BAU = [
  ['curinga', 25], ['cogumelo', 18], ['nivel', 14], ['moeda', 12], ['pipoca', 10], ['bomba', 8], ['espantalho', 8], ['prisma', 3], ['trevo', 2],
];
// Pesos entre as moedas. 'max' paga o que falta pro teto.
export const MOEDAS = [[2, 42000], [5, 28000], [10, 16000], [25, 9000], [50, 3800], [100, 1000], [250, 180], [500, 19], ['max', 1]];
const PESO_MOEDAS = MOEDAS.reduce((t, [, p]) => t + p, 0);
const PESO_BAU = SORTEIO_BAU.reduce((t, [, p]) => t + p, 0);
const VIZINHOS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
// Medalha e prisma sobem 1, 2 ou 3 níveis.
const PASSOS = [[1, 0.65], [2, 0.27], [3, 0.08]];
const COLETAVEIS_BRIGA = new Set(['trevo', 'moeda', 'espantalho', 'bomba']);
export const CHANCE_BRIGA_PAR = 0.22; // 2 amigos grudados travados brigam às vezes; 3+ sempre brigam

// Paytable fixa (1,0×) em todos os modos — o valor de cada pedra nunca muda nas compras.
export const ESCALA = 1;
export const ESCALAS = { girar: 1, caca: 1, pipoca: 1, grade: 1, bonus: 1, super: 1 };

// Entre as casas que o amigo pode comer, vai primeiro na medalha/prisma (as próximas pedras
// valem mais), depois pipoca e bomba, e só então pedra/curinga; empate fica na ordem dos vizinhos.
// Os outros especiais contam como pedra: priorizar todos subia o retorno das compras pra mais de 100%.
const prioridade = s => (s.t === 'nivel' || s.t === 'prisma' ? 2 : s.t === 'pipoca' || s.t === 'bomba' ? 1 : 0);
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
  function rodada(aposta, estado = null, modo = 'girar', esc = escala) {
    const bonus = Boolean(estado?.bonus);
    const perfil = perfis[modo] ?? perfis.girar;
    const modoRodada = bonus ? 'girar' : modo; // a compra vale só pro giro que ela compra
    const superBonus = Boolean(estado?.super) || (!bonus && modoRodada === 'super');
    let lado = superBonus || modoRodada === 'grade' ? MAX_LADO : (bonus ? estado.lado : MIN_LADO);
    const niveis = bonus ? { ...estado.niveis } : Object.fromEntries(CORES.map(c => [c, 0]));
    let medidor = bonus ? estado.medidor : 0, baus = bonus ? estado.baus : 0;
    const limite = TETO * aposta - (estado?.acumulado || 0);
    const pipocaAtiva = !bonus && modoRodada === 'pipoca';
    const tabela = sorteio ?? (bonus ? perfil.sorteioBonus : perfil.sorteio);
    const sortearCasa = () => {
      let r = aleatorio();
      for (const [t, p] of tabela) if ((r -= p) < 0) return especial(t);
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
    const morto = !sorteio && !bonus && perfil.chanceMorto > 0 && aleatorio() < perfil.chanceMorto;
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
      const eventos = [
        { t: 'inicio', lado, grade: copiar(grade), amigos: amigos.map(({ cor, x, y }) => ({ cor, x, y })), niveis: { ...niveis }, medidor, baus, super: superBonus },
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
    const eventos = [{ t: 'inicio', lado, grade: copiar(grade), amigos: amigos.map(({ cor, x, y }) => ({ cor, x, y })), niveis: { ...niveis }, medidor, baus, super: superBonus }];
    let ganho = 0, trevos = 0, espantar = 0;
    const bombas = [];
    const usouPonte = new Set();
    const cheio = () => ganho >= limite - 1e-9;
    const pagar = v => { v = Math.min(v, limite - ganho); ganho = Math.round((ganho + v) * 100) / 100; return v; };

    const come = (a, s) => s && s.t !== 'ponte' && (s.t !== 'gema' || s.cor === a.cor);
    function alvoDe(a) {
      const melhor = melhorVizinho(VIZINHOS.map(([dx, dy]) => [a.x + dx, a.y + dy])
        .filter(([x, y]) => dentro(x, y) && !ocupada(x, y) && come(a, grade[y][x])).map(([x, y]) => [x, y, grade[y][x]]));
      if (melhor) return melhor;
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
    // 5.2.4 (pedido do dono): sem pedra de outra cor encostada, ele vira um especial
    // aleatório (o do baú) numa casa ao lado: a vazia de onde o amigo veio, ou uma pedra
    // dele. Só sem nada disso é que vira o grupo mais perto.
    function transformar(a, i) {
      const vizinhas = VIZINHOS.map(([dx, dy]) => [a.x + dx, a.y + dy]).filter(([x, y]) => dentro(x, y) && !ocupada(x, y));
      const inicio = vizinhas.filter(([x, y]) => grade[y][x]?.t === 'gema' && grade[y][x].cor !== a.cor);
      let semente = inicio[sorte(inicio.length)];
      if (!semente) {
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
        semente = maisPerto[sorte(maisPerto.length)];
      }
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
            // Medalha/prisma com tudo já no nível máximo: paga como uma pedra (senão não dava nada).
            const subida = s.t === 'nivel' || s.t === 'prisma' ? (s.t === 'prisma' || superBonus ? CORES : [a.cor]) : null;
            const noTopo = subida && subida.every(c => niveis[c] >= MAX_NIVEL);
            if (noTopo) v = pagar(valor(a.cor, MAX_NIVEL));
            eventos.push({ t: 'comer', amigo: i, de, para: [x, y], simbolo: s, valor: v, total: ganho, medidor, baus });
            if (encheu) eventos.push({ t: 'bau', baus });
            if (subida && !noTopo) {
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
      }
      soltarAmigos();
      eventos.push({ t: 'explodir', centro: [cx, cy], removidas, lado, amigos: posicoes() });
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
      const passosExtras = 6 + sorte(6);
      for (let s = 0; s < passosExtras; s++) {
        const viz = VIZINHOS
          .map(([dx, dy]) => [atual[0] + dx, atual[1] + dy])
          .filter(([x, y]) => dentro(x, y) && !foraDaBriga.has(`${x},${y}`));
        if (!viz.length) break;
        const novos = viz.filter(([x, y]) => !visitadas.has(`${x},${y}`));
        const anterior = caminho.length >= 2 ? caminho[caminho.length - 2] : null;
        const semVoltar = anterior ? viz.filter(([x, y]) => x !== anterior[0] || y !== anterior[1]) : viz;
        const pool = novos.length ? novos : (semVoltar.length ? semVoltar : viz);
        const prox = pool[sorte(pool.length)];
        caminho.push(prox);
        visitadas.add(prox.join(','));
        atual = prox;
      }
      const coletados = [], processadas = new Set();
      for (let idx = 0; idx < caminho.length; idx++) {
        const [x, y] = caminho[idx], k = `${x},${y}`;
        if (processadas.has(k) || foraDaBriga.has(k)) continue;
        processadas.add(k);
        const s = grade[y][x];
        if (!s) continue;
        if (s.t === 'gema' || s.t === 'ponte') { grade[y][x] = null; continue; }
        if (!COLETAVEIS_BRIGA.has(s.t)) continue;
        grade[y][x] = null;
        let v = 0;
        if (s.t === 'moeda') v = pagar(s.multiplicador === 'max' ? limite : aposta * s.multiplicador);
        if (s.t === 'trevo') trevos++;
        if (s.t === 'espantalho') espantar++;
        if (s.t === 'bomba') bombas.push([x, y]);
        coletados.push({ para: [x, y], passo: idx, simbolo: s, valor: v, total: ganho });
      }
      soltarAlguns(participantes);
      eventos.push({
        t: 'briga', participantes, origem, caminho, area: caminho, coletados,
        amigos: posicoes(), total: ganho,
      });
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
    const paresTestados = new Set();
    for (let volta = 0; volta < 200 && !cheio(); volta++) {
      coletar();
      if (cheio()) break;
      if (baus && pedras().length) { abrirBaus(); continue; }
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
    // Fora do bônus: 3 trevos abrem 5 giros grátis. Dentro do bônus: cada trevo dá +1 giro grátis!
    const giros = bonus ? trevos * GIROS_EXTRA : (trevos >= TREVOS_BONUS ? GIROS_BONUS : 0);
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
