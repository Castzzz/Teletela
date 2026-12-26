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

// 7 símbolos pagantes. O giro normal foi calibrado (pedido do dono) pra quase sempre devolver um
// pouco menos que a aposta: ~97% dos giros pagam algo e a mediana é ~0,6×. O prêmio grande fica no
// bônus. RTP ~94% em todos os modos; conferir com scripts/simular-portais.mjs.
export const SIMBOLOS = {
  pocao:     { nome: 'Poção',     peso: 16, paga5: 0.17, paga15: 0.25 },
  ampulheta:  { nome: 'Ampulheta',      peso: 16, paga5: 0.17, paga15: 0.25 },
  livro: { nome: 'Livro Arcano',     peso: 15, paga5: 0.18, paga15: 0.26 },
  anel:       { nome: 'Anel',    peso: 14, paga5: 0.18, paga15: 0.27 },
  borboleta:     { nome: 'Borboleta',    peso: 13, paga5: 0.22, paga15: 0.5 },
  cristal:     { nome: 'Cristal',   peso: 13, paga5: 0.26, paga15: 0.95 },
  ceifador:    { nome: 'Ceifador', peso: 12,  paga5: 0.38, paga15: 1.9 },
};
export const IDS_PAGANTES = Object.keys(SIMBOLOS);
export const SCATTER = 'chave';
export const WILD = 'portal';

// O bônus vale ~95× a aposta: quanto mais fácil ele abre, mais o giro normal devolve.
export const PESO_SCATTER_BASE = 0.36;
export const PESO_SCATTER_ANTE = 0.5; // Aposta Ante (+25%): bônus ~2,3× mais frequente
// Dentro do bônus a Chave é mais rara: ganhar +10 giros com os Portais já crescidos é o que mais
// inflava a média, e segurar isso deixa a compra típica render mais sem cortar o prêmio grande.
export const PESO_SCATTER_BONUS = 0.42;

// Compras / modos especiais (em múltiplo da aposta).
export const COMPRAS = {
  ante:  { nome: 'Aposta Ante',    mult: 1.25, desc: '+25% na aposta: a chance de abrir os Giros Grátis mais que dobra.' },
  bonus: { nome: 'Comprar Bônus',  mult: 100,  desc: '10 giros grátis com 3 Chaves (12 a 18 giros se cair 4 a 7 Chaves). Devolve pelo menos 40% do preço e paga até 5.000× a aposta.' },
};
export const precoCompra = (modo, aposta) => COMPRAS[modo] ? Math.round(COMPRAS[modo].mult * aposta) : null;

// Giro garantido (depois de vários secos): prêmio pequeno, até 2× a aposta e sem bônus. Sortear
// "qualquer giro que pague" valia ~300% em média e levava o RTP total pra ~105%.
export const CONSOLO_MAX = 2;

// Grade de abertura do giro normal: vem com mais repetidos que as peças que caem depois. Assim
// quase todo giro acerta alguma coisa e devolve perto da aposta, sem virar avalanche.
export const ABERTURA_COMUNS = [48, 18, 13, 10];
export const ABERTURA_RAROS = [6, 4, 3];

// Mesma ideia nos giros grátis, mais espalhada: o bônus começa sem Portal, então os giros
// precisam acertar o bastante pra eles nascerem, crescerem e se juntarem até o fim.
export const ABERTURA_BONUS = [26, 20, 15, 12];

// O prêmio do bônus fica perto do que a compra custa (pedido do dono): o bônus que rende menos que
// BONUS_FRACO × a aposta é sorteado de novo, até SORTEIOS_BONUS vezes ao todo, e vale o melhor deles.
// Abaixo de PISO_BONUS não vale nunca: sorteia até passar (500 coins voltarem 3 não pode acontecer).
// Pra média não passar de 100%, os grupos do bônus pagam uma parte da tabela (a tela avisa).
// Mexeu em um deles, meça de novo com scripts/simular-portais.mjs.
export const PAGA_BONUS = 0.107;
export const BONUS_FRACO = 60;
export const SORTEIOS_BONUS = 8;
export const PISO_BONUS = 40;
const MAX_SORTEIOS = 200; // só trava de segurança: na prática quase sempre passa do piso em até 60
// 1 em 20 bônus é dourado: paga a tabela cheia. É dele que saem os prêmios enormes (~1 em 90
// compras passa de 5× o que custou).
export const CHANCE_DOURADO = 1 / 20;

const MAX_TUMBLES = 40;
const CHAVE = (c, l) => `${c},${l}`;

// Pagamento do cluster de tamanho `qtd` (5 até 15+), em múltiplo da aposta.
export function pagaCluster(id, qtd) {
  const s = SIMBOLOS[id];
  if (!s || qtd < 5) return 0;
  const n = Math.min(15, qtd);
  const t = (n - 5) / 10; // 0 em 5, 1 em 15+
  const v = s.paga5 * Math.pow(s.paga15 / s.paga5, t);
  return +v.toFixed(2);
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
  const aj = { aberturaBonus: ABERTURA_BONUS, pesoScatterBonus: PESO_SCATTER_BONUS, bonusFraco: BONUS_FRACO, sorteiosBonus: SORTEIOS_BONUS, pagaBonus: PAGA_BONUS, chanceDourado: CHANCE_DOURADO, pisoBonus: PISO_BONUS, ...ajustes };
  const somaPagantes = IDS_PAGANTES.reduce((s, id) => s + SIMBOLOS[id].peso, 0);

  const pesosNormais = Object.fromEntries(IDS_PAGANTES.map(id => [id, SIMBOLOS[id].peso]));

  // Pesos da grade que abre o giro: um símbolo comum sorteado vem em maioria.
  function pesosDaAbertura(doMaisComum = ABERTURA_COMUNS) {
    const comuns = IDS_PAGANTES.slice(0, doMaisComum.length);
    const pesos = {};
    for (const peso of doMaisComum) pesos[comuns.splice(Math.floor(aleatorio() * comuns.length), 1)[0]] = peso;
    IDS_PAGANTES.slice(doMaisComum.length).forEach((id, i) => { pesos[id] = ABERTURA_RAROS[i]; });
    return pesos;
  }

  function sortearSimbolo(pesoScatter, pesos = pesosNormais) {
    let soma = 0;
    for (const id of IDS_PAGANTES) soma += pesos[id];
    // O peso da Chave é relativo à soma normal: a grade de abertura não muda a chance dela.
    let r = aleatorio() * soma * (1 + pesoScatter / somaPagantes);
    for (const id of IDS_PAGANTES) {
      r -= pesos[id];
      if (r < 0) return id;
    }
    return SCATTER;
  }

  // Cria grade 7×7 mantendo eventuais Portal Wilds persistentes nas suas casas.
  function novaGrade(pesoScatter, wildsFixos, scattersForcados = 0, pesos = pesosNormais) {
    const g = Array.from({ length: COLS }, (_, c) =>
      Array.from({ length: LINS }, (_, l) => {
        if (wildsFixos && wildsFixos.has(CHAVE(c, l))) return WILD;
        return sortearSimbolo(scattersForcados > 0 ? 0 : pesoScatter, pesos);
      })
    );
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
  function rodarGiro(aposta, { pesoScatter = PESO_SCATTER_BASE, wilds = new Map(), nextWildIdRef = { v: 1 }, scattersForcados = 0, tetoRestante = Infinity, gradeInicial = null, pesosInicio = pesosNormais, paga = 1 } = {}) {
    const eventos = [];
    const g = gradeInicial ? copiarGrade(gradeInicial) : novaGrade(pesoScatter, wilds, scattersForcados, pesosInicio);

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
        const base = pagaCluster(cl.simbolo, cl.casas.length) * paga;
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

  function rodarBonus(aposta, girosRestantes, teto, paga) {
    const giros = [], wilds = new Map(), nextWildIdRef = { v: 1 };
    let ganho = 0;
    while (girosRestantes > 0 && giros.length < 60 && ganho < teto) {
      girosRestantes--;
      const r = rodarGiro(aposta, {
        pesoScatter: aj.pesoScatterBonus,
        paga,
        wilds,
        pesosInicio: pesosDaAbertura(aj.aberturaBonus),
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

  function jogar(aposta, modo = 'girar', { semMorto = false } = {}) {
    const tetoValor = aposta * TETO;
    const pesoScatter = modo === 'ante' ? PESO_SCATTER_ANTE : PESO_SCATTER_BASE;
    const scattersForcados = modo === 'bonus' ? sortearScattersCompra() : 0;

    let base, nextWildIdRef;
    let tentativas = 0;
    do {
      tentativas++;
      nextWildIdRef = { v: 1 };
      base = rodarGiro(aposta, {
        pesoScatter,
        wilds: new Map(),
        nextWildIdRef,
        scattersForcados,
        tetoRestante: tetoValor,
        pesosInicio: modo === 'bonus' ? pesosNormais : pesosDaAbertura(),
      });
    } while (semMorto && modo === 'girar' && !(Math.round(base.total) > 0 && base.total <= aposta * CONSOLO_MAX && !base.girosGanhos) && tentativas < 60);

    let total = base.total;
    let bonus = [], dourado = false;

    // O bônus começa sem Portal nenhum (pedido do dono). Os que nascem nele ficam até o fim.
    if (base.girosGanhos > 0 && total < tetoValor && !base.cortou) {
      let ganho = 0;
      dourado = aleatorio() < aj.chanceDourado;
      const fraco = n => (n < aj.sorteiosBonus && ganho < aposta * aj.bonusFraco) || ganho < aposta * aj.pisoBonus;
      for (let n = 0; n === 0 || (n < MAX_SORTEIOS && fraco(n)); n++) {
        const r = rodarBonus(aposta, base.girosGanhos, +(tetoValor - base.total).toFixed(2), dourado ? 1 : aj.pagaBonus);
        if (n === 0 || r.ganho > ganho) ({ ganho, giros: bonus } = r);
      }
      total = +(total + ganho).toFixed(2);
    }

    const fator = aposta > 0 ? +(total / aposta).toFixed(2) : 0;
    return { base, bonus, total: +total.toFixed(2), fator, modo, dourado };
  }

  return { jogar, rodarGiro };
}
