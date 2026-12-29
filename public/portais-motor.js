// Portais: 2º caça-níquel original inspirado em Fire Portals (grade 7×7 Cluster Pays).
// Mecânica:
//  - Grade 7×7; clusters de 5+ símbolos iguais conectados (horizontal/vertical) explodem (Tumble).
//  - Portal Wild nasce (×1) numa casa vazia de todo cluster vencedor que ainda não tinha Portal.
//  - Quando um Portal participa de uma vitória, ele multiplica o ganho, sobe +1× (até MAX_WILD_MULT)
//    e salta pra uma casa adjacente do cluster.
//  - Quando 2+ Portais participam do MESMO cluster vencedor, eles se FUNDEM num único Portal
//    cada um soma o seu +1× e só depois os multiplicadores se MULTIPLICAM entre si!
//  - 3 a 7+ Scatters (Chaves) ativam 10 a 18 Giros Grátis: todos os Portais da grade passam
//    pro bônus e ficam PERSISTENTES durante todos os giros grátis!
// Puro e determinístico (recebe `aleatorio`): servidor sorteia, app só anima.

export const COLS = 7;
export const LINS = 7;
export const TETO = 5000; // prêmio máximo = 5.000× a aposta
export const MAX_WILD_MULT = 500; // limite de um Portal só

// 7 símbolos pagantes, com a tabela oficial do Fire Portals: grupos de 5, 6, 7… até 15 ou mais, em
// múltiplo da aposta. É a mesma tabela no giro normal e nos giros grátis.
export const SIMBOLOS = {
  pocao:     { nome: 'Poção',        paga: [0.2, 0.25, 0.3, 0.35, 0.5, 0.6, 1.25, 2.5, 5, 10, 20] },
  ampulheta: { nome: 'Ampulheta',    paga: [0.25, 0.3, 0.35, 0.5, 0.6, 0.75, 1.5, 3, 10, 20, 40] },
  livro:     { nome: 'Livro Arcano', paga: [0.3, 0.35, 0.5, 0.6, 0.75, 1.5, 2.5, 3.5, 15, 30, 60] },
  anel:      { nome: 'Anel',         paga: [0.35, 0.5, 0.6, 0.75, 1.25, 2, 3, 5, 20, 40, 80] },
  borboleta: { nome: 'Borboleta',    paga: [0.5, 0.6, 0.75, 1, 1.5, 3, 4.5, 10, 25, 50, 90] },
  cristal:   { nome: 'Cristal',      paga: [0.6, 0.75, 1, 1.5, 2, 4, 6, 12.5, 30, 60, 100] },
  ceifador:  { nome: 'Ceifador',     paga: [0.75, 1, 1.5, 2, 2.5, 5, 7.5, 15, 35, 70, 150] },
};
export const IDS_PAGANTES = Object.keys(SIMBOLOS);
export const SCATTER = 'chave';
export const WILD = 'portal';

// Peso da Chave contra 100 dos símbolos somados. Mexeu em qualquer número daqui até o PISO_GIRO,
// meça de novo com scripts/simular-portais.mjs: o retorno tem que ficar abaixo de 100%.
export const PESO_SCATTER_BASE = 0.48;
export const PESO_SCATTER_ANTE = 0.672; // Aposta Ante (+25%): bônus mais frequente
export const PESO_SCATTER_BONUS = 0.7;
// Na grade que abre o giro, a peça repete a de cima de vez em quando. É o ajuste fino de quanto os
// Portais nascem e se encontram: cada ponto a mais sobe bastante o prêmio médio do bônus.
export const CHANCE_REPETIR = 0.032;
export const CHANCE_REPETIR_BONUS = 0.013; // a dos giros grátis é menor: a diferença paga a CHANCE_LUCRO

// Compras / modos especiais (em múltiplo da aposta).
export const COMPRAS = {
  ante:  { nome: 'Aposta Ante',    mult: 1.25, desc: '+25% na aposta: a chance de abrir os Giros Grátis mais que dobra.' },
  bonus: { nome: 'Comprar Bônus',  mult: 100,  desc: '10 giros grátis com 3 Chaves (12 a 18 giros se cair 4 a 7 Chaves). Uma em cada 3 paga mais do que custou, nenhuma devolve menos de 30%, e o prêmio vai até 5.000× a aposta.' },
};
// Sempre pra cima: a Ante de 5 por 6 coins (6,25) devolvia mais de 100%.
export const precoCompra = (modo, aposta) => COMPRAS[modo] ? Math.ceil(COMPRAS[modo].mult * aposta) : null;
// Coins são inteiros. O quebrado vira a chance de ganhar 1 a mais: arredondando 1,5 sempre pra 2, a
// aposta de 5 devolvia mais do que custava.
export const premioInteiro = (valor, aleatorio = Math.random) => Math.floor(+valor.toFixed(2) + aleatorio());

// Giro garantido (depois de vários secos): prêmio pequeno, até 2× a aposta e sem bônus. Sortear
// "qualquer giro que pague" valia ~300% em média e levava o RTP total pra ~105%.
export const CONSOLO_MAX = 2;

// No original uma compra de 100× pode voltar 6×. Aqui tem piso (pedido do dono): a jogada
// que sai abaixo dele é trocada por outra dentro da FAIXA. Quem passa do piso fica como saiu, então
// os Portais grandes continuam raros e pagando o que valem.
export const PISO_BONUS = 30;
export const FAIXA_BONUS = 130;
export const PISO_GIRO = 0.3;
export const FAIXA_GIRO = 1.1;
// Até a 6.2.1 só 1 compra em 6 pagava mais do que custou, porque muito do retorno estava nos prêmios
// gigantes, que quase ninguém vê. Agora parte dos bônus que dariam prejuízo é trocada por um que dá
// lucro (FAIXA_LUCRO, em apostas; a compra custa 100): 1 em 3 ganha, com o mesmo retorno médio.
export const CHANCE_LUCRO = 0.2;
export const FAIXA_LUCRO = [110, 250];
const MAX_SORTEIOS = 300; // só trava de segurança: a troca costuma sair em menos de 10

const MAX_TUMBLES = 40;
const CHAVE = (c, l) => `${c},${l}`;

// Pagamento do cluster de tamanho `qtd` (5 até 15+), em múltiplo da aposta.
export function pagaCluster(id, qtd) {
  const s = SIMBOLOS[id];
  if (!s || qtd < 5) return 0;
  return s.paga[Math.min(15, qtd) - 5];
}

// 3 a 7+ Scatters = 10, 12, 14, 16, 18 Giros Grátis (regra oficial do Fire Portals).
export function girosPorScatter(qtd) {
  if (qtd >= 7) return 18;
  if (qtd === 6) return 16;
  if (qtd === 5) return 14;
  if (qtd === 4) return 12;
  if (qtd === 3) return 10;
  return 0;
}

// Faixa do fim da jogada, sempre contra o que a pessoa PAGOU (a compra custa 100 apostas: 50× a
// aposta é metade do dinheiro de volta, não vitória). null = não comemora.
export function faixaDoPremio(premio, custo, { modo = 'girar', aposta = custo } = {}) {
  if (premio >= aposta * TETO) return 'Prêmio máximo!';
  const r = premio / custo;
  const [min, grande, mega, supremo] = modo === 'bonus' ? [1, 3, 8, 20] : [10, 15, 40, 100];
  return r >= supremo ? 'Portal supremo!' : r >= mega ? 'Mega vitória!' : r >= grande ? 'Grande vitória!' : r >= min ? 'Vitória!' : null;
}

export function criarMotor({ aleatorio = Math.random, ajustes = {} } = {}) {
  const aj = { pesoScatterBase: PESO_SCATTER_BASE, pesoScatterAnte: PESO_SCATTER_ANTE, pesoScatterBonus: PESO_SCATTER_BONUS, repetir: CHANCE_REPETIR, repetirBonus: CHANCE_REPETIR_BONUS, chanceLucro: CHANCE_LUCRO, faixaLucro: FAIXA_LUCRO, pisoBonus: PISO_BONUS, faixaBonus: FAIXA_BONUS, ...ajustes };

  function sortearSimbolo(pesoScatter) {
    const r = aleatorio() * (1 + pesoScatter / 100);
    return r < 1 ? IDS_PAGANTES[Math.floor(r * IDS_PAGANTES.length)] : SCATTER;
  }

  // Cria grade 7×7 mantendo eventuais Portal Wilds persistentes nas suas casas.
  function novaGrade(pesoScatter, wildsFixos, scattersForcados = 0, repetir = aj.repetir) {
    const g = Array.from({ length: COLS }, (_, c) => {
      let acima = null;
      return Array.from({ length: LINS }, (_, l) => {
        if (wildsFixos && wildsFixos.has(CHAVE(c, l))) { acima = null; return WILD; }
        const repete = aleatorio() < repetir && acima && acima !== SCATTER;
        return acima = repete ? acima : sortearSimbolo(scattersForcados > 0 ? 0 : pesoScatter);
      });
    });
    if (scattersForcados > 0) {
      const livres = [];
      for (let c = 0; c < COLS; c++) {
        for (let l = 0; l < LINS; l++) {
          if (g[c][l] !== WILD) livres.push([c, l]);
        }
      }
      for (let i = 0; i < Math.min(scattersForcados, livres.length); i++) {
        const j = i + Math.floor(aleatorio() * (livres.length - i));
        [livres[i], livres[j]] = [livres[j], livres[i]];
        g[livres[i][0]][livres[i][1]] = SCATTER;
      }
    }
    return g;
  }

  const copiarGrade = g => g.map(col => col.slice());
  const clonarWilds = wilds => [...wilds.entries()].map(([k, w]) => {
    const [c, l] = k.split(',').map(Number);
    return { id: w.id, c, l, mult: w.mult };
  });

  // Detecta todos os clusters vencedores (5+ casas conectadas ortogonalmente).
  // Wilds substituem qualquer símbolo pagante (não substituem Scatter).
  function acharClusters(g) {
    const clusters = [];
    for (const sym of IDS_PAGANTES) {
      const visto = new Set();
      for (let c = 0; c < COLS; c++) {
        for (let l = 0; l < LINS; l++) {
          if (g[c][l] !== sym) continue;
          const k0 = CHAVE(c, l);
          if (visto.has(k0)) continue;
          // BFS pelo componente contendo `sym` e `WILD`
          const fila = [[c, l]];
          const comp = [];
          const wildsComp = [];
          const locais = new Set([k0]);
          visto.add(k0);
          for (let q = 0; q < fila.length; q++) {
            const [cx, cy] = fila[q];
            comp.push([cx, cy]);
            if (g[cx][cy] === WILD) wildsComp.push([cx, cy]);
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nx = cx + dx, ny = cy + dy;
              if (nx < 0 || nx >= COLS || ny < 0 || ny >= LINS) continue;
              const cel = g[nx][ny];
              if (cel !== sym && cel !== WILD) continue;
              const nk = CHAVE(nx, ny);
              if (locais.has(nk)) continue;
              locais.add(nk);
              if (cel === sym) visto.add(nk);
              fila.push([nx, ny]);
            }
          }
          if (comp.length >= 5) {
            clusters.push({ simbolo: sym, casas: comp, wilds: wildsComp });
          }
        }
      }
    }
    return clusters;
  }

  // Roda um giro completo (queda inicial + todos os tumbles + nascimento/movimento/fusão de Portais).
  function rodarGiro(aposta, { pesoScatter = aj.pesoScatterBase, wilds = new Map(), nextWildIdRef = { v: 1 }, scattersForcados = 0, tetoRestante = Infinity, gradeInicial = null, repetir = aj.repetir } = {}) {
    const eventos = [];
    const g = gradeInicial ? copiarGrade(gradeInicial) : novaGrade(pesoScatter, wilds, scattersForcados, repetir);

    eventos.push({
      tipo: 'inicio',
      grade: copiarGrade(g),
      wilds: clonarWilds(wilds),
    });

    let ganhoGiro = 0;
    let tumbles = 0;
    let cortou = false;

    while (tumbles < MAX_TUMBLES && !cortou) {
      const clusters = acharClusters(g);
      if (!clusters.length) break;
      tumbles++;

      const remover = new Set(); // casas de símbolos comuns que explodem
      const wildsUsados = new Set();
      const passosCluster = [];
      let ganhoPasso = 0;

      // Calcula prêmio de cada cluster com os multiplicadores dos Portais participantes
      for (const cl of clusters) {
        const base = pagaCluster(cl.simbolo, cl.casas.length);
        let mult = 1;
        const wIds = [];
        for (const [wc, wl] of cl.wilds) {
          const wk = CHAVE(wc, wl);
          const w = wilds.get(wk);
          if (w) {
            mult = Math.min(MAX_WILD_MULT, mult * w.mult);
            wIds.push({ id: w.id, c: wc, l: wl, mult: w.mult });
            wildsUsados.add(wk);
          }
        }
        const valor = +(aposta * base * mult).toFixed(2);
        ganhoPasso = +(ganhoPasso + valor).toFixed(2);
        const casasNormais = cl.casas.filter(([c, l]) => g[c][l] !== WILD);
        for (const [c, l] of casasNormais) remover.add(CHAVE(c, l));
        passosCluster.push({ simbolo: cl.simbolo, qtd: cl.casas.length, mult, valor, casas: cl.casas, wilds: wIds, casasNormais });
      }

      if (ganhoGiro + ganhoPasso > tetoRestante) {
        ganhoPasso = Math.max(0, +(tetoRestante - ganhoGiro).toFixed(2));
        cortou = true;
      }
      ganhoGiro = +(ganhoGiro + ganhoPasso).toFixed(2);

      // Conta em quantos clusters (naipes diferentes) cada Portal Wild participou neste passo!
      const clustersPorWild = new Map();
      for (const cl of passosCluster) {
        for (const w of cl.wilds) {
          const wk = CHAVE(w.c, w.l);
          clustersPorWild.set(wk, (clustersPorWild.get(wk) || 0) + 1);
        }
      }

      // Atualiza os Fire Portal Wilds:
      // - 2+ Portais no mesmo cluster: cada um soma +1 por naipe e depois se FUNDEM multiplicando
      //   (ex.: 4× e 5× → 5× · 6× = 30×)
      // - 1 Portal conectado em K naipes diferentes: soma +K no multiplicador e salta pra casa do cluster
      // - Cluster sem Portal: nasce 1 novo Portal Wild em ×1
      const nascidos = [];
      const movidos = [];
      const fundidos = [];
      const reservados = new Set();
      for (const k of wilds.keys()) if (!wildsUsados.has(k)) reservados.add(k);

      const wildsProcessados = new Set();
      const proximosWilds = new Map();
      for (const [k, w] of wilds.entries()) if (!wildsUsados.has(k)) proximosWilds.set(k, w);

      const ordenados = [...passosCluster].sort((a, b) => b.wilds.length - a.wilds.length);

      for (const cl of ordenados) {
        const ativos = cl.wilds.filter(w => !wildsProcessados.has(CHAVE(w.c, w.l)));
        const candidatas = cl.casas.filter(([c, l]) => !reservados.has(CHAVE(c, l)));

        if (ativos.length >= 2) {
          // FUSÃO: cada Portal soma primeiro o que ganhou no passo (+1 por naipe) e só então os
          // valores se multiplicam: 4× e 5× viram 5× · 6× = 30×.
          let prod = 1;
          const origens = [];
          for (const w of ativos) {
            const wk = CHAVE(w.c, w.l);
            wildsProcessados.add(wk);
            const somado = w.mult + (clustersPorWild.get(wk) || 1);
            prod = Math.min(MAX_WILD_MULT, prod * somado);
            origens.push({ id: w.id, c: w.c, l: w.l, mult: w.mult, somado });
          }
          const novoMult = prod;
          const destino = candidatas.length ? candidatas[Math.floor(aleatorio() * candidatas.length)] : [ativos[0].c, ativos[0].l];
          const dk = CHAVE(destino[0], destino[1]);
          reservados.add(dk);
          const novoW = { id: nextWildIdRef.v++, mult: novoMult };
          proximosWilds.set(dk, novoW);
          fundidos.push({
            origens,
            destino: { id: novoW.id, c: destino[0], l: destino[1], mult: novoW.mult },
          });
        } else if (ativos.length === 1) {
          // 1 PORTAL: soma +1 pra cada naipe (cluster diferente) em que conectou neste passo!
          const w = ativos[0];
          const wk = CHAVE(w.c, w.l);
          wildsProcessados.add(wk);
          const ganhoMult = clustersPorWild.get(wk) || 1;
          const adj = candidatas.filter(([c, l]) => Math.abs(c - w.c) + Math.abs(l - w.l) === 1);
          const pool = adj.length ? adj : candidatas;
          const destino = pool.length ? pool[Math.floor(aleatorio() * pool.length)] : [w.c, w.l];
          const dk = CHAVE(destino[0], destino[1]);
          reservados.add(dk);
          const novoMult = Math.min(MAX_WILD_MULT, w.mult + ganhoMult);
          proximosWilds.set(dk, { id: w.id, mult: novoMult });
          movidos.push({ id: w.id, de: [w.c, w.l], para: [destino[0], destino[1]], mult: novoMult, somou: ganhoMult });
        } else if (cl.wilds.length === 0 && candidatas.length > 0) {
          // SEM PORTAL NO CLUSTER: nasce 1 novo Fire Portal Wild (×1) numa casa vazia do cluster!
          const destino = candidatas[Math.floor(aleatorio() * candidatas.length)];
          const dk = CHAVE(destino[0], destino[1]);
          reservados.add(dk);
          const novoW = { id: nextWildIdRef.v++, mult: 1 };
          proximosWilds.set(dk, novoW);
          nascidos.push({ id: novoW.id, c: destino[0], l: destino[1], mult: 1 });
        }
      }

      // Aplica o novo mapa de wilds
      wilds.clear();
      for (const [k, w] of proximosWilds.entries()) wilds.set(k, w);

      eventos.push({
        tipo: 'cluster',
        passo: tumbles,
        clusters: passosCluster.map(x => ({ simbolo: x.simbolo, qtd: x.qtd, mult: x.mult, valor: x.valor, casas: x.casas })),
        ganho: ganhoPasso,
        totalParcial: ganhoGiro,
        nascidos,
        movidos,
        fundidos,
        wilds: clonarWilds(wilds),
      });

      if (cortou) break;

      // Remove símbolos vencedores + posições antigas de wilds, fixa os novos wilds e aplica gravidade nos comuns!
      const novasCasas = [];
      const quedas = Array.from({ length: COLS }, () => Array(LINS).fill(0));
      for (let c = 0; c < COLS; c++) {
        // Símbolos que sobrevivem nesta coluna com sua linha original (pra gravidade exata na UI)
        const sobreviventes = [];
        for (let l = LINS - 1; l >= 0; l--) {
          const k = CHAVE(c, l);
          if (g[c][l] === WILD) continue;
          if (remover.has(k)) continue;
          sobreviventes.push({ sym: g[c][l], deL: l });
        }
        // Preenche de baixo pra cima pulando as casas fixadas por Wilds nesta coluna
        let idx = 0, novas = 0;
        const novasPos = [];
        for (let l = LINS - 1; l >= 0; l--) {
          const k = CHAVE(c, l);
          if (wilds.has(k)) {
            g[c][l] = WILD;
            quedas[c][l] = 0;
          } else if (idx < sobreviventes.length) {
            const it = sobreviventes[idx++];
            g[c][l] = it.sym;
            quedas[c][l] = Math.max(0, l - it.deL);
          } else {
            g[c][l] = sortearSimbolo(pesoScatter);
            novas++;
            novasPos.push(l);
          }
        }
        // Símbolos novos caem de cima da grade (distância proporcional à profundidade + ordem)
        novasPos.forEach((l, i) => { quedas[c][l] = l + 1 + (novasPos.length - 1 - i); });
        if (novas > 0) novasCasas.push({ c, qtd: novas });
      }

      eventos.push({
        tipo: 'queda',
        grade: copiarGrade(g),
        novasCasas,
        quedas,
        wilds: clonarWilds(wilds),
      });
    }

    // Conta Scatters (Chaves) na grade final
    const scatters = [];
    for (let c = 0; c < COLS; c++) {
      for (let l = 0; l < LINS; l++) {
        if (g[c][l] === SCATTER) scatters.push([c, l]);
      }
    }
    const girosGanhos = girosPorScatter(scatters.length);

    eventos.push({
      tipo: 'fim',
      total: ganhoGiro,
      scatters,
      girosGanhos,
      wilds: clonarWilds(wilds),
      cortou,
    });

    return { eventos, total: ganhoGiro, girosGanhos, scatters: scatters.length, wilds, cortou };
  }

  // Compra de bônus: normalmente 3 Chaves (10 giros grátis); raramente 4 a 7 Chaves (12 a 18 giros)
  function sortearScattersCompra() {
    const r = aleatorio();
    if (r < 0.85) return 3;
    if (r < 0.94) return 4;
    if (r < 0.98) return 5;
    if (r < 0.995) return 6;
    return 7;
  }

  function rodarBonus(aposta, girosRestantes, teto) {
    const giros = [], wilds = new Map(), nextWildIdRef = { v: 1 };
    let ganho = 0;
    while (girosRestantes > 0 && giros.length < 60 && ganho < teto) {
      girosRestantes--;
      const r = rodarGiro(aposta, {
        pesoScatter: aj.pesoScatterBonus,
        repetir: aj.repetirBonus,
        wilds,
        nextWildIdRef,
        tetoRestante: +(teto - ganho).toFixed(2),
      });
      ganho = +(ganho + r.total).toFixed(2);
      girosRestantes += r.girosGanhos;
      giros.push(r);
      if (r.cortou) break;
    }
    return { ganho, giros };
  }

  const maiorPortal = giros => Math.max(0, ...giros.flatMap(g => g.eventos.flatMap(e => (e.wilds || []).map(w => w.mult))));

  // Portal no limite sempre vale pelo menos o preço da compra: chegar em 500× e receber pouco é frustrante.
  const bonusServe = (r, aposta) => r.ganho >= aposta * aj.pisoBonus
    && (r.ganho >= aposta * COMPRAS.bonus.mult || maiorPortal(r.giros) < MAX_WILD_MULT);

  function jogar(aposta, modo = 'girar', { semMorto = false } = {}) {
    const tetoValor = aposta * TETO;
    const pesoScatter = modo === 'ante' ? aj.pesoScatterAnte : aj.pesoScatterBase;
    const scattersForcados = modo === 'bonus' ? sortearScattersCompra() : 0;
    const girar = () => rodarGiro(aposta, { pesoScatter, scattersForcados, tetoRestante: tetoValor });

    let base = girar();
    // Giro sem bônus que paga menos que o piso (ou o giro garantido) vira um que paga dentro da faixa.
    if (modo !== 'bonus' && (semMorto || (!base.girosGanhos && base.total < aposta * PISO_GIRO))) {
      const max = aposta * (semMorto ? CONSOLO_MAX : FAIXA_GIRO);
      const serve = r => !r.girosGanhos && r.total >= aposta * PISO_GIRO && r.total <= max;
      for (let n = 0; n < MAX_SORTEIOS && !serve(base); n++) base = girar();
    }

    let total = base.total;
    let bonus = [];

    // O bônus começa sem Portal nenhum (pedido do dono). Os que nascem nele ficam até o fim.
    if (base.girosGanhos > 0 && total < tetoValor && !base.cortou) {
      const sortear = () => rodarBonus(aposta, base.girosGanhos, +(tetoValor - base.total).toFixed(2));
      let r = sortear();
      const trocar = (min, max) => {
        for (let n = 0; n < MAX_SORTEIOS; n++) {
          r = sortear();
          if (bonusServe(r, aposta) && r.ganho >= aposta * min && r.ganho <= aposta * max) break;
        }
      };
      if (!bonusServe(r, aposta)) trocar(0, aj.faixaBonus);
      if (r.ganho < aposta * COMPRAS.bonus.mult && aleatorio() < aj.chanceLucro) trocar(...aj.faixaLucro);
      bonus = r.giros;
      total = +(total + r.ganho).toFixed(2);
    }

    const fator = aposta > 0 ? +(total / aposta).toFixed(2) : 0;
    return { base, bonus, total: +total.toFixed(2), fator, modo };
  }

  return { jogar, rodarGiro };
}
