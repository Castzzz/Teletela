// Motor da Comilança: grade de pedras, 4 amigos (um por cor) que andam comendo as pedras
// da cor deles que estiverem encostadas. Quando ninguém mais come, dois amigos encostados
// trocam de lugar se isso destrava alguém; se não, o que sobrou cai e entram pedras novas
// (avalanche); acaba quando nenhum amigo tem o que comer.
// Sem tela: devolve a lista de eventos pra animar. O servidor (comilanca.js) sorteia e
// paga; o app (public/comilanca.js) só anima os eventos.
export const CORES = ['vermelho', 'azul', 'verde', 'roxo'];
// Valor de uma pedra (× aposta) por nível. O nível de cada cor começa em 0 e sobe
// quando o amigo daquela cor come uma seta.
export const VALOR_BASE = [0.1, 0.25, 0.6, 1.5, 4, 10, 25];
const MAX_NIVEL = VALOR_BASE.length - 1;
export const MAX_LADO = 8;
export const TETO = 1000;           // ganho máximo de uma jogada, × aposta
export const precoBonus = aposta => aposta * 10;
export const GIROS_BONUS = 6, GIROS_EXTRA = 3, TREVOS_BONUS = 3;
// Prêmio do bônus comprado, em múltiplos do preço: [chance, de, até, sorteio na faixa].
// Quase sempre volta perto do preço (85% entre 0,85× e 1,1×), 1,5% das vezes volta até 0,1×
// e muito raramente chega ao teto (100× o preço = 1.000× a aposta). Retorno ~95,7%.
// Nas faixas altas o sorteio é logarítmico: um 6× sai bem mais que um 90×.
export const FAIXAS_BONUS = [
  [0.015, 0, 0.1], [0.115, 0.101, 0.849], [0.35, 0.85, 0.999], [0.468, 1.001, 1.1],
  [0.05, 1.101, 2], [0.0019, 2.001, 5, 'log'], [0.00009, 5.001, 99.999, 'log'], [0.00001, 100, 100],
];
export function sortearPremioBonus(aposta, aleatorio = Math.random) {
  const preco = precoBonus(aposta);
  let r = aleatorio(), faixa = FAIXAS_BONUS.at(-1);
  for (const f of FAIXAS_BONUS) if ((r -= f[0]) < 0) { faixa = f; break; }
  const [, de, ate, forma] = faixa, t = aleatorio();
  const x = forma === 'log' ? de * (ate / de) ** t : de + (ate - de) * t;
  return Math.min(Math.max(Math.round(x * preco), Math.ceil(de * preco)), Math.floor(ate * preco));
}
// Chance de cada símbolo numa casa nova (soma 1). Toda pedra é da cor de um amigo, então
// quase todo giro paga um pouco; a rodada acaba quando nenhum amigo tem vizinha da cor dele.
export const SORTEIO = [
  ['gema', 0.9195], ['curinga', 0.015], ['nivel', 0.046], ['prisma', 0.004], ['bomba', 0.01], ['trevo', 0.005], ['moeda', 0.0005],
];
// Pesos entre as moedas sorteadas. Os valores maiores aparecem com menos frequência.
export const MOEDAS = [[2, 80000], [5, 15000], [10, 4000], [25, 850], [50, 125], [100, 24], [500, 1]];
const PESO_MOEDAS = MOEDAS.reduce((total, [, peso]) => total + peso, 0);
const VIZINHOS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export const ESCALA = 0.118; // Calibrada com a carteira em coins inteiros e aposta de 10.
export function criarMotor({ escala = ESCALA, aleatorio = Math.random, sorteio = SORTEIO } = {}) {
  const valor = n => VALOR_BASE[n] * escala;
  const sortear = () => {
    let r = aleatorio();
    for (const [t, p] of sorteio) {
      if ((r -= p) >= 0) continue;
      if (t === 'gema') return { t, cor: CORES[Math.floor(aleatorio() * CORES.length)] };
      if (t === 'moeda') {
        let bilhete = Math.floor(aleatorio() * PESO_MOEDAS);
        for (const [multiplicador, peso] of MOEDAS) {
          if (bilhete < peso) return { t, multiplicador };
          bilhete -= peso;
        }
      }
      return { t };
    }
    return { t: 'gema', cor: CORES[0] };
  };
  const copiar = g => g.map(l => l.map(c => c && { ...c }));
  const comivel = (c, cor) => c && (c.t === 'gema' && c.cor === cor || c.t === 'curinga' || c.t === 'nivel' || c.t === 'prisma' || c.t === 'bomba' || c.t === 'trevo' || c.t === 'moeda');

  // Uma rodada. "bonus" traz o que passa de um giro grátis pro outro (lado e níveis).
  function rodada(aposta, bonus = null, compra = false) {
    let lado = bonus?.lado || 6;
    const niveis = bonus ? { ...bonus.niveis } : Object.fromEntries(CORES.map(c => [c, 0]));
    const grade = Array.from({ length: lado }, () => Array.from({ length: lado }, sortear));
    // Cada amigo começa numa casa sorteada (sem repetir).
    const livres = [];
    for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) livres.push([x, y]);
    const amigos = CORES.map(cor => {
      const [x, y] = livres.splice(Math.floor(aleatorio() * livres.length), 1)[0];
      grade[y][x] = null;
      return { cor, x, y };
    });
    const ocupada = (x, y) => amigos.some(a => a.x === x && a.y === y);
    if (compra) {
      // Três casas distintas ao alcance da turma garantem uma entrada jogável.
      const vizinhas = livres.filter(([x, y]) => amigos.some(a => Math.abs(x - a.x) + Math.abs(y - a.y) === 1));
      for (const [x, y] of livres) {
        if (grade[y][x].t === 'trevo') grade[y][x] = { t: 'gema', cor: CORES[Math.floor(aleatorio() * CORES.length)] };
      }
      for (let i = 0; i < TREVOS_BONUS; i++) {
        const [x, y] = vizinhas.splice(Math.floor(aleatorio() * vizinhas.length), 1)[0];
        grade[y][x] = { t: 'trevo' };
      }
    }
    const eventos = [{ t: 'inicio', lado, grade: copiar(grade), amigos: amigos.map(a => ({ ...a })), niveis: { ...niveis } }];
    let ganho = 0, cascatas = 0, trevos = 0;

    const alvoDe = a => {
      for (const [dx, dy] of VIZINHOS) {
        const x = a.x + dx, y = a.y + dy;
        if (x >= 0 && y >= 0 && x < lado && y < lado && !ocupada(x, y) && comivel(grade[y][x], a.cor)) return [x, y];
      }
      return null;
    };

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

    for (;;) {
      // Cada amigo termina sua trilha antes de dar a vez ao próximo.
      let andou = true;
      while (andou && ganho < TETO * aposta) {
        andou = false;
        for (const [i, a] of amigos.entries()) {
          const caminho = [];
          while (ganho < TETO * aposta) {
            const alvo = alvoDe(a);
            if (!alvo) {
              // Volta somente até a bifurcação mais próxima que ainda tem comida.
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
            const [x, y] = alvo, s = grade[y][x];
            grade[y][x] = null;
            const de = [a.x, a.y];
            caminho.push(de);
            a.x = x; a.y = y;
            if (s.t === 'trevo') trevos++;
            let v = 0;
            if (s.t === 'gema' || s.t === 'curinga') v = Math.round(valor(niveis[a.cor]) * aposta * 100) / 100;
            if (s.t === 'moeda') v = aposta * s.multiplicador;
            v = Math.min(v, TETO * aposta - ganho);
            ganho += v;
            eventos.push({ t: 'comer', amigo: i, de, para: [x, y], simbolo: s, valor: v, total: ganho });
            if (s.t === 'nivel' && niveis[a.cor] < MAX_NIVEL) {
              niveis[a.cor]++;
              eventos.push({ t: 'nivel', amigo: i, cor: a.cor, nivel: niveis[a.cor] });
            }
            if (s.t === 'prisma') {
              for (const cor of CORES) niveis[cor] = Math.min(MAX_NIVEL, niveis[cor] + 1);
              eventos.push({ t: 'prisma', niveis: { ...niveis } });
            }
            if (s.t === 'bomba' && lado < MAX_LADO) {
              // A grade cresce uma linha embaixo e uma coluna à direita; as casas novas
              // ficam vazias e se enchem na avalanche.
              lado++;
              for (const l of grade) l.push(null);
              grade.push(Array(lado).fill(null));
              eventos.push({ t: 'crescer', lado });
            }
          }
        }
      }
      if (ganho >= TETO * aposta) { ganho = TETO * aposta; break; }
      // Troca: ninguém tem o que comer, mas dois amigos encostados trocando de lugar
      // fariam algum deles comer? Então eles trocam e a comilança segue sem avalanche.
      // Termina: toda troca é seguida de pelo menos uma pedra comida.
      const troca = acharTroca();
      if (troca) {
        const [i, j] = troca, a = amigos[i], b = amigos[j];
        const pa = [a.x, a.y], pb = [b.x, b.y];
        [a.x, a.y] = pb; [b.x, b.y] = pa;
        eventos.push({ t: 'trocar', amigos: [i, j], posicoes: [pb, pa] });
        continue;
      }
      // Avalanche: em cada coluna o que sobrou cai (os amigos ficam onde estão) e o
      // vazio de cima se enche com pedras novas.
      cascatas++;
      const novas = [];
      for (let x = 0; x < lado; x++) {
        const casas = [];
        for (let y = 0; y < lado; y++) if (!ocupada(x, y)) casas.push(y);
        const resto = casas.map(y => grade[y][x]).filter(Boolean);
        const vazias = casas.length - resto.length;
        casas.forEach((y, k) => {
          if (k < vazias) { grade[y][x] = sortear(); novas.push([x, y]); }
          else grade[y][x] = resto[k - vazias];
        });
      }
      eventos.push({ t: 'avalanche', grade: copiar(grade), novas });
      if (cascatas > 60 || !amigos.some(alvoDe)) break;
    }
    ganho = Math.round(ganho * 100) / 100;
    const giros = trevos >= TREVOS_BONUS ? (bonus ? GIROS_EXTRA : GIROS_BONUS) : 0;
    eventos.push({ t: 'fim', ganho, trevos, giros });
    return { eventos, ganho, giros, lado, niveis };
  }

  // Um giro pago e, se der trevo, a sequência de giros grátis (que guarda lado e níveis).
  function completar(aposta, base) {
    const bonus = [];
    let restantes = base.giros, estado = { lado: base.lado, niveis: base.niveis };
    while (restantes > 0 && bonus.length < 60) {
      restantes--;
      const r = rodada(aposta, estado);
      bonus.push(r);
      restantes += r.giros;
      estado = { lado: r.lado, niveis: r.niveis };
    }
    const total = Math.min(TETO * aposta, base.ganho + bonus.reduce((t, r) => t + r.ganho, 0));
    return { base, bonus, total: Math.round(total * 100) / 100 };
  }
  function jogar(aposta) {
    return completar(aposta, rodada(aposta));
  }

  // O bônus comprado sorteia o prêmio antes (FAIXAS_BONUS), joga algumas sequências de
  // verdade e fica com a mais próxima; as pedras dela são reajustadas pra fechar no prêmio.
  // As moedas mantêm o valor gravado. "fator" vai pro app mostrar o valor certo por pedra.
  const ehPedra = ev => ev.t === 'comer' && (ev.simbolo.t === 'gema' || ev.simbolo.t === 'curinga');
  const centavos = v => Math.round(v * 100) / 100;
  function recontar(r) {
    let ganho = 0;
    for (const ev of r.eventos) {
      if (ev.t === 'comer') { ganho = centavos(ganho + ev.valor); ev.total = ganho; }
      if (ev.t === 'fim') ev.ganho = ganho;
    }
    r.ganho = ganho;
  }
  function comprarBonus(aposta) {
    const alvo = sortearPremioBonus(aposta, aleatorio);
    let melhor = null, distancia = Infinity;
    for (let i = 0; i < 200 && (i < 12 || !melhor); i++) {
      const j = completar(aposta, rodada(aposta, null, true));
      let moedas = 0, pedras = 0;
      for (const r of [j.base, ...j.bonus]) for (const ev of r.eventos) {
        if (ev.t === 'comer' && ev.simbolo.t === 'moeda') moedas += ev.valor;
        else if (ehPedra(ev)) pedras += ev.valor;
      }
      if (moedas > alvo || (!pedras && moedas !== alvo)) continue;
      const d = pedras ? Math.abs(Math.log(Math.max(alvo - moedas, 0.01) / pedras)) : 0;
      if (d < distancia) { melhor = { j, moedas, pedras }; distancia = d; }
    }
    if (!melhor) return completar(aposta, rodada(aposta, null, true));
    const { j, moedas, pedras } = melhor, fator = pedras ? (alvo - moedas) / pedras : 0;
    const rodadas = [j.base, ...j.bonus];
    // Divide os centavos das pedras sem perder nenhum: arredonda pra baixo e dá o que
    // sobrou às pedras com maior parte quebrada.
    const lista = rodadas.flatMap(r => r.eventos.filter(ehPedra));
    const exatos = lista.map(ev => ev.valor * fator * 100);
    let restam = Math.round((alvo - moedas) * 100) - exatos.reduce((t, v) => t + Math.floor(v), 0);
    const ordem = exatos.map((v, k) => k).sort((a, b) => (exatos[b] % 1) - (exatos[a] % 1));
    lista.forEach((ev, k) => { ev.valor = Math.floor(exatos[k]); });
    for (let k = 0; lista.length && restam > 0; k = (k + 1) % lista.length, restam--) lista[ordem[k]].valor++;
    lista.forEach(ev => { ev.valor /= 100; });
    rodadas.forEach(recontar);
    return { ...j, total: alvo, fator };
  }
  return { rodada, jogar, comprarBonus, valor };
}

