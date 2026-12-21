// Portais: 2º caça-níquel original (grade 6×5 em cascata com Portais Dimensionais).
// Puro e determinístico (recebe gerador `aleatorio`): o servidor roda e envia os passos
// (eventos) pro app animar. Nada de DOM ou Node aqui.

export const COLS = 6;
export const LINS = 5;
export const TETO = 5000; // prêmio máximo = 5000× a aposta

// 8 símbolos pagantes (4 gemas + 4 relíquias: 8+ em qualquer lugar da grade) + Fenda (scatter).
// Valores em múltiplo da aposta para 8–9, 10–11 e 12+ unidades na grade.
export const SIMBOLOS = {
  safira:    { nome: 'Safira',          peso: 15, paga: [0.14, 0.38, 0.96] },
  esmeralda: { nome: 'Esmeralda',       peso: 14, paga: [0.19, 0.48, 1.24] },
  rubi:      { nome: 'Rubi',            peso: 13, paga: [0.24, 0.62, 1.60] },
  ametista:  { nome: 'Ametista',        peso: 12, paga: [0.33, 0.86, 2.20] },
  ampulheta: { nome: 'Ampulheta',       peso: 11, paga: [0.48, 1.24, 3.25] },
  calice:    { nome: 'Cálice',          peso: 10, paga: [0.74, 1.90, 5.00] },
  coroa:     { nome: 'Coroa',           peso: 9,  paga: [1.14, 2.95, 7.80] },
  estrela:   { nome: 'Estrela Astral',  peso: 8,  paga: [1.95, 5.40, 14.5] },
};
export const IDS_PAGANTES = Object.keys(SIMBOLOS);
export const FENDA = 'fenda';
export const PESO_FENDA_BASE = 2.0;
export const PESO_FENDA_BONUS = 1.6;

// Degraus do multiplicador de cada Portal quando uma vitória explode em cima dele.
export const DEGRAUS_PORTAL = [2, 3, 4, 6, 8, 12, 16, 25];

// Compras especiais (em múltiplo da aposta).
export const COMPRAS = {
  portal: { nome: 'Portal Garantido', mult: 3,   desc: 'Começa o giro com 2 Portais ×2 já abertos na grade.' },
  bonus:  { nome: 'Bônus Portais',    mult: 95,  desc: '10 giros grátis onde os Portais ficam fixos e só crescem.' },
  super:  { nome: 'Super Bônus',      mult: 190, desc: '10 giros grátis começando com 3 Portais ×4 já fixos.' },
};
export const precoCompra = (modo, aposta) => COMPRAS[modo] ? Math.round(COMPRAS[modo].mult * aposta) : null;

const CHANCE_PORTAL_INICIAL = 0.25; // chance de abrir 1 portal ×2 no começo do giro normal
const MAX_PORTAIS = 6;
const MAX_CASCATAS = 35;
const CHAVE_POS = (c, l) => `${c},${l}`;

export function pagaPorQtd(id, qtd) {
  const s = SIMBOLOS[id];
  if (!s || qtd < 8) return 0;
  if (qtd >= 12) return s.paga[2];
  if (qtd >= 10) return s.paga[1];
  return s.paga[0];
}

export function pagaFenda(qtd) {
  if (qtd >= 6) return { giros: 15, paga: 10 };
  if (qtd === 5) return { giros: 12, paga: 5 };
  if (qtd === 4) return { giros: 10, paga: 3 };
  return { giros: 0, paga: 0 };
}

export function criarMotor({ aleatorio = Math.random } = {}) {
  const somaPagantes = IDS_PAGANTES.reduce((s, id) => s + SIMBOLOS[id].peso, 0);

  function sortearSimbolo(emBonus, semFenda = false) {
    const pesoFenda = semFenda ? 0 : (emBonus ? PESO_FENDA_BONUS : PESO_FENDA_BASE);
    let r = aleatorio() * (somaPagantes + pesoFenda);
    for (const id of IDS_PAGANTES) {
      r -= SIMBOLOS[id].peso;
      if (r < 0) return id;
    }
    return FENDA;
  }

  function gradeAleatoria(emBonus, fendasForcadas = 0) {
    const g = Array.from({ length: COLS }, () =>
      Array.from({ length: LINS }, () => sortearSimbolo(emBonus, fendasForcadas > 0))
    );
    if (fendasForcadas > 0) {
      const todas = [];
      for (let c = 0; c < COLS; c++) for (let l = 0; l < LINS; l++) todas.push([c, l]);
      for (let i = 0; i < Math.min(fendasForcadas, todas.length); i++) {
        const j = i + Math.floor(aleatorio() * (todas.length - i));
        [todas[i], todas[j]] = [todas[j], todas[i]];
        g[todas[i][0]][todas[i][1]] = FENDA;
      }
    }
    return g;
  }

  function copiarGrade(g) {
    return g.map(col => col.slice());
  }

  function clonarPortais(portais) {
    return [...portais.entries()].map(([k, deg]) => {
      const [c, l] = k.split(',').map(Number);
      return { c, l, mult: DEGRAUS_PORTAL[deg], deg };
    });
  }

  function abrirPortalAleatorio(portais, degInicial = 0) {
    if (portais.size >= MAX_PORTAIS) return null;
    const livres = [];
    for (let c = 0; c < COLS; c++) {
      for (let l = 0; l < LINS; l++) {
        const k = CHAVE_POS(c, l);
        if (!portais.has(k)) livres.push([c, l, k]);
      }
    }
    if (!livres.length) return null;
    const [c, l, k] = livres[Math.floor(aleatorio() * livres.length)];
    const d = Math.max(0, Math.min(DEGRAUS_PORTAL.length - 1, degInicial));
    portais.set(k, d);
    return { c, l, mult: DEGRAUS_PORTAL[d] };
  }

  function rodarGiro(aposta, { emBonus = false, portaisFixos = null, portaisIniciais = 0, degInicial = 0, fendasForcadas = 0, tetoRestante = Infinity } = {}) {
    const eventos = [];
    const portais = portaisFixos || new Map();
    const g = gradeAleatoria(emBonus, fendasForcadas);

    const novosInicio = [];
    if (!emBonus) {
      const qtd = portaisIniciais || (aleatorio() < CHANCE_PORTAL_INICIAL ? 1 : 0);
      for (let i = 0; i < qtd; i++) {
        const p = abrirPortalAleatorio(portais, degInicial);
        if (p) novosInicio.push(p);
      }
    } else if (portaisIniciais > 0) {
      for (let i = 0; i < portaisIniciais; i++) {
        const p = abrirPortalAleatorio(portais, degInicial);
        if (p) novosInicio.push(p);
      }
    }

    eventos.push({
      tipo: 'inicio',
      grade: copiarGrade(g),
      portais: clonarPortais(portais),
      novosPortais: novosInicio,
    });

    let subtotal = 0;
    const portaisAtivados = new Set();
    const portaisUpados = new Set();
    let cascatas = 0;

    while (cascatas < MAX_CASCATAS) {
      const grupos = new Map();
      for (let c = 0; c < COLS; c++) {
        for (let l = 0; l < LINS; l++) {
          const s = g[c][l];
          if (!SIMBOLOS[s]) continue;
          let arr = grupos.get(s);
          if (!arr) { arr = []; grupos.set(s, arr); }
          arr.push([c, l]);
        }
      }

      const vencedores = [];
      const remover = new Set();
      let ganhoCascata = 0;
      for (const [id, casas] of grupos.entries()) {
        const mult = pagaPorQtd(id, casas.length);
        if (mult > 0) {
          const valor = +(aposta * mult).toFixed(2);
          ganhoCascata = +(ganhoCascata + valor).toFixed(2);
          vencedores.push({ simbolo: id, qtd: casas.length, valor, casas });
          for (const [c, l] of casas) remover.add(CHAVE_POS(c, l));
        }
      }

      if (!vencedores.length) break;
      cascatas++;
      subtotal = +(subtotal + ganhoCascata).toFixed(2);

      const carregados = [];
      for (const k of remover) {
        if (portais.has(k)) {
          const antesDeg = portais.get(k);
          const jaAtivo = portaisAtivados.has(k);
          if ((!emBonus && jaAtivo) || (emBonus && !portaisUpados.has(k))) {
            portais.set(k, Math.min(DEGRAUS_PORTAL.length - 1, antesDeg + 1));
            portaisUpados.add(k);
          }
          portaisAtivados.add(k);
          const [c, l] = k.split(',').map(Number);
          carregados.push({ c, l, mult: DEGRAUS_PORTAL[portais.get(k)] });
        }
      }

      // A cada 2 cascatas (ou na 1ª cascata do bônus se houver poucos), abre 1 portal novo
      let portalNovo = null;
      if ((cascatas % 2 === 0 || (emBonus && cascatas === 1 && portais.size < 3)) && portais.size < MAX_PORTAIS) {
        portalNovo = abrirPortalAleatorio(portais, 0);
      }

      eventos.push({
        tipo: 'cascata',
        passo: cascatas,
        vencedores,
        ganho: ganhoCascata,
        subtotal,
        carregados,
        portalNovo,
        portais: clonarPortais(portais),
      });

      const novasCasas = [];
      for (let c = 0; c < COLS; c++) {
        const fica = [];
        for (let l = LINS - 1; l >= 0; l--) {
          if (!remover.has(CHAVE_POS(c, l))) fica.push(g[c][l]);
        }
        const faltam = LINS - fica.length;
        for (let k = 0; k < faltam; k++) fica.push(sortearSimbolo(emBonus, false));
        for (let l = 0; l < LINS; l++) g[c][LINS - 1 - l] = fica[l];
        if (faltam > 0) novasCasas.push({ c, qtd: faltam });
      }

      const teleportes = [];
      if (carregados.length > 0 && cascatas <= 4) {
        const cont = new Map();
        for (let c = 0; c < COLS; c++) {
          for (let l = 0; l < LINS; l++) {
            const s = g[c][l];
            if (SIMBOLOS[s]) cont.set(s, (cont.get(s) || 0) + 1);
          }
        }
        let alvoSym = 'rubi', melhor = -1;
        for (const id of IDS_PAGANTES) {
          const n = cont.get(id) || 0;
          if (n >= melhor) { melhor = n; alvoSym = id; }
        }
        const origem = carregados[0];
        const viz = [[1, 0], [-1, 0], [0, 1], [0, -1]]
          .map(([dc, dl]) => [origem.c + dc, origem.l + dl])
          .filter(([c, l]) => c >= 0 && c < COLS && l >= 0 && l < LINS && g[c][l] !== FENDA && g[c][l] !== alvoSym);
        for (const [vc, vl] of viz.slice(0, 2)) {
          g[vc][vl] = alvoSym;
          teleportes.push({ de: [origem.c, origem.l], para: [vc, vl], simbolo: alvoSym });
        }
      }

      eventos.push({
        tipo: 'queda',
        grade: copiarGrade(g),
        novasCasas,
        teleportes,
        portais: clonarPortais(portais),
      });
    }

    const fendasCasas = [];
    for (let c = 0; c < COLS; c++) {
      for (let l = 0; l < LINS; l++) {
        if (g[c][l] === FENDA) fendasCasas.push([c, l]);
      }
    }
    const fendasVistas = fendasCasas.length;

    let multPortais = 0;
    for (const k of portaisAtivados) multPortais += DEGRAUS_PORTAL[portais.get(k)];
    const multAplicado = multPortais > 0 ? multPortais : 1;

    let ganhoGiro = +(subtotal * multAplicado).toFixed(2);

    let girosGanhos = 0, premioFenda = 0;
    if (!emBonus && fendasVistas >= 4) {
      const f = pagaFenda(fendasVistas);
      girosGanhos = f.giros;
      premioFenda = +(aposta * f.paga).toFixed(2);
      ganhoGiro = +(ganhoGiro + premioFenda).toFixed(2);
    } else if (emBonus && fendasVistas >= 3) {
      girosGanhos = 5;
    }

    let cortou = false;
    if (ganhoGiro > tetoRestante) {
      ganhoGiro = +tetoRestante.toFixed(2);
      cortou = true;
    }

    eventos.push({
      tipo: 'fim',
      subtotal,
      multPortais: multAplicado,
      portaisAtivados: [...portaisAtivados].map(k => {
        const [c, l] = k.split(',').map(Number);
        return { c, l, mult: DEGRAUS_PORTAL[portais.get(k)] };
      }),
      fendas: fendasCasas,
      premioFenda,
      girosGanhos,
      total: ganhoGiro,
      cortou,
    });

    return { eventos, total: ganhoGiro, girosGanhos, fendas: fendasVistas, cortou };
  }

  function jogar(aposta, modo = 'girar', { semMorto = false } = {}) {
    const tetoValor = aposta * TETO;
    const fendasForcadas = (modo === 'bonus' || modo === 'super') ? 4 : 0;
    const portaisIniciaisBase = modo === 'portal' ? 2 : 0;

    let base;
    let tentativas = 0;
    do {
      tentativas++;
      base = rodarGiro(aposta, {
        emBonus: false,
        portaisIniciais: portaisIniciaisBase,
        fendasForcadas,
        tetoRestante: tetoValor,
      });
    } while (semMorto && modo === 'girar' && base.total <= 0 && base.girosGanhos === 0 && tentativas < 15);

    let total = base.total;
    const bonus = [];
    let girosRestantes = base.girosGanhos;

    if (girosRestantes > 0 && total < tetoValor) {
      const portaisFixos = new Map();
      let initBonus = modo === 'super' ? 3 : 1;
      let degBonus = modo === 'super' ? 2 : 0; // super começa em ×4, normal em ×2
      while (girosRestantes > 0 && bonus.length < 40 && total < tetoValor) {
        girosRestantes--;
        const r = rodarGiro(aposta, {
          emBonus: true,
          portaisFixos,
          portaisIniciais: initBonus,
          degInicial: degBonus,
          tetoRestante: +(tetoValor - total).toFixed(2),
        });
        initBonus = 0;
        degBonus = 0;
        total = +(total + r.total).toFixed(2);
        girosRestantes += r.girosGanhos;
        bonus.push(r);
        if (r.cortou) break;
      }
    }

    const fator = aposta > 0 ? +(total / aposta).toFixed(2) : 0;
    return { base, bonus, total: +total.toFixed(2), fator, modo };
  }

  return { jogar };
}
