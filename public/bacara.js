// Bacará no palco das Atividades. A mão inteira vem do servidor (server/jogos/bacara.js) quando as
// apostas fecham; a tela só mostra cada carta na hora dela, então quem chega no meio vê igual.
// A mesa é a do cassino: meia-lua, crupiê do lado reto, casas em arco e um lugar por pessoa.
import { criarMesaDeCasas, vezes, curto, escapar } from './mesa-casas.js';
import { cartaVisual, virarRetro, voarFichas, semMovimento, numero, FICHAS } from './mesa-pecas.js';
import { somDeCarta } from './sons-mesa.js';
import { PAGA, pagaCasa, pontos, roteiro } from './bacara-regras.js';

const NOMES = { jogador: 'Jogador', banca: 'Banca', empate: 'Empate', parj: 'Par do jogador', parb: 'Par da banca' };
const CORES = { jogador: 'baixo', banca: 'alto', empate: 'empate' };
// Raios de cada faixa em relação à de fora, na largura e na altura. O CSS dos botões usa os mesmos.
const FAIXAS = { jogador: [1, 1], banca: [.86, .72], dentro: [.7, .43] };
const LUGARES = 8;

const casa = alvo => `<button type="button" class="casa-arco casa-${alvo}" data-alvo="${alvo}"></button>`;
const casaDentro = alvo => `<button type="button" class="casa-arco casa-${alvo}" data-alvo="${alvo}"><strong>${NOMES[alvo]}</strong><em>${vezes(PAGA[alvo])}</em><span class="fichas-dentro"></span></button>`;
const lado = nome => `<section class="mao-bacara" data-lado="${nome}" aria-label="Mão do lado ${NOMES[nome]}"><h4>${NOMES[nome]}<output class="pontos-bacara"></output></h4><div class="leque-21"></div></section>`;

export function configurarBacara(contexto) {
  const mesa = criarMesaDeCasas({ ...contexto, jogo: {
    nome: 'bacara', titulo: 'Bacará', pronto: 'fecha quando todos estiverem', fichasProprias: true,
    miolo: `<div class="crupie-bacara">
        <div class="placa-bacara"><ol class="historico-bacara" aria-label="Últimas mãos"></ol><p class="conta-bacara"></p></div>
        <img class="bandeja-bacara" src="bacara/bandeja.png" alt="" draggable="false">
        <img class="sapato-bacara" src="bacara/sapato.png" alt="" draggable="false">
        ${lado('jogador')}${lado('banca')}
        <div class="placar-casas" hidden><strong></strong><span></span></div>
      </div>
      <div class="arcos-bacara" role="group" aria-label="Onde apostar">
        <svg class="risco-bacara" aria-hidden="true"></svg>
        ${casa('jogador')}${casa('banca')}
        <div class="dentro-bacara">${['parj', 'empate', 'parb'].map(casaDentro).join('')}</div>
        <div class="lugares-bacara"></div>
      </div>`,
    nomeAlvo: alvo => NOMES[alvo] + ', paga ' + vezes(PAGA[alvo]),
    ganhou: (m, alvo) => m.mao && pagaCasa(alvo, m.mao) > 10,
    resultado: ({ mao }) => (mao.vencedor === 'empate' ? 'Empate' : 'Deu ' + NOMES[mao.vencedor]) + `, ${pontos(mao.jogador)} a ${pontos(mao.banca)}`,
    aviso(m, eu, s) {
      if (!m || m.fase === 'espera') return 'Quem chegar mais perto de 9 ganha. A primeira ficha abre 20 s de apostas pra call.';
      if (m.fase === 'apostando') return `Apostas abertas: ${s} s. ` + (eu?.fichas.length ? `Você pôs ${eu.total.toLocaleString('pt-BR')} coins.` : 'Toque numa casa pra entrar.');
      if (m.fase === 'cartas') return 'Cartas na mesa…';
      return m.mao.vencedor === 'empate' ? 'Empate: quem apostou no jogador ou na banca recebe a ficha de volta.' : 'Próxima mão já já.';
    },
    desenhar,
  } });
  const { $, tocar, ativo, restante } = mesa;
  const feltro = $('.feltro-21'), arcos = $('.arcos-bacara'), risco = $('.risco-bacara'), lugares = $('.lugares-bacara');
  const historico = $('.historico-bacara'), conta = $('.conta-bacara'), sapato = $('.sapato-bacara'), bandeja = $('.bandeja-bacara');
  const maos = Object.fromEntries(['jogador', 'banca'].map(n => {
    const el = $(`.mao-bacara[data-lado="${n}"]`);
    return [n, { el, leque: el.querySelector('.leque-21'), pontos: el.querySelector('.pontos-bacara') }];
  }));
  let relogio = 0, rodada = null, acertada = null;

  // ---------- O feltro ----------
  // Ângulo de cada lugar a partir do meio da curva: os primeiros ficam perto do centro, um de cada
  // lado, e o nome da casa cabe no vão do meio.
  function angulo(i, total) {
    const porLado = Math.ceil(total / 2), passo = Math.floor(i / 2);
    return (i % 2 ? -1 : 1) * (23 + passo * 53 / Math.max(1, porLado - 1)) * Math.PI / 180;
  }
  // Um ponto na curva, em % da caixa dos arcos. `raio` é [largura, altura] em relação à faixa de fora.
  const ponto = ([rx, ry], a) => [50 + 50 * rx * Math.sin(a), 100 * ry * Math.cos(a)];
  const meio = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  // No jogador a ficha fica mais pra dentro, longe da plaquinha com o nome.
  const FAIXA_DE = { jogador: [.92, .83], banca: meio(FAIXAS.banca, FAIXAS.dentro) };

  // As linhas e os nomes impressos. É refeito quando a mesa muda de tamanho, porque o texto em arco
  // esticaria junto com o desenho.
  function riscar() {
    const w = arcos.clientWidth, h = arcos.clientHeight;
    if (!w || !h) return;
    const meia = ([rx, ry]) => `M${w / 2 - w / 2 * rx} 0A${w / 2 * rx} ${h * ry} 0 0 0 ${w / 2 + w / 2 * rx} 0`;
    const faixa = (fora, dentro) => `${meia(fora)}Z${dentro ? meia(dentro) + 'Z' : ''}`;
    // O texto corre um pouco abaixo do meio da faixa, porque a linha dele é a base das letras.
    const nome = (alvo, fora, dentro) => {
      const grossura = h * (fora[1] - dentro[1]), letra = Math.min(grossura * .56, w * .05), [rx, ry] = meio(fora, dentro);
      return `<path id="arco-${alvo}" d="${meia([rx, ry + letra * .34 / h])}" fill="none"/><text class="nome-${alvo}" style="font-size:${letra.toFixed(1)}px"><textPath href="#arco-${alvo}" startOffset="50%" text-anchor="middle">${NOMES[alvo]} <tspan>${vezes(PAGA[alvo])}</tspan></textPath></text>`;
    };
    // Os três de dentro: as divisões descem até a curva.
    const corte = x => { const [rx, ry] = FAIXAS.dentro, meiaL = w / 2 * rx; return `M${w / 2 + meiaL * x} 0V${h * ry * Math.sqrt(1 - x * x)}`; };
    risco.setAttribute('viewBox', `0 0 ${w} ${h}`);
    risco.innerHTML = `<path class="faixa-jogador" fill-rule="evenodd" d="${faixa(FAIXAS.jogador, FAIXAS.banca)}"/>
      <path class="faixa-banca" fill-rule="evenodd" d="${faixa(FAIXAS.banca, FAIXAS.dentro)}"/>
      <path class="faixa-dentro" d="${faixa(FAIXAS.dentro)}"/>
      <path class="corte-bacara" d="${corte(-1 / 3)}${corte(1 / 3)}"/>
      ${nome('jogador', FAIXAS.jogador, FAIXAS.banca)}${nome('banca', FAIXAS.banca, FAIXAS.dentro)}`;
  }
  new ResizeObserver(riscar).observe(arcos);

  // ---------- Os lugares e as fichas de cada um ----------
  function montinho(total, quantas, meu, nome, perdeu) {
    const cor = (FICHAS.find(([v]) => v <= total) || FICHAS.at(-1))[1], n = Math.min(10, quantas);
    return `<span class="ficha-lugar${meu ? ' minha' : ''}${perdeu ? ' perdeu' : ''}" data-cor="${cor}" style="--n:${n};background-image:url(fichas/${cor}-${n}.png)" title="${escapar(nome)}: ${numero(total)} coins"><b>${curto(total)}</b></span>`;
  }
  function desenharLugares(m) {
    const apostas = m?.apostas || [], total = Math.max(LUGARES, apostas.length);
    let html = '';
    const dentro = { parj: '', empate: '', parb: '' };
    for (let i = 0; i < total; i++) {
      const a = apostas[i], ang = angulo(i, total), [x, y] = ponto([1, 1], ang), eu = a?.id === contexto.socket.id;
      html += `<span class="lugar-bacara${a ? ' ocupado' : ''}${eu ? ' eu' : ''}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%">${a ? escapar(a.nome) : i + 1}</span>`;
      if (!a) continue;
      const soma = {}, quantas = {};
      for (const [alvo, v] of a.fichas) { soma[alvo] = (soma[alvo] || 0) + v; quantas[alvo] = (quantas[alvo] || 0) + 1; }
      for (const alvo of Object.keys(soma)) {
        const pilha = montinho(soma[alvo], quantas[alvo], eu, a.nome, m.fase === 'resultado' && !pagaCasa(alvo, m.mao));
        if (dentro[alvo] != null) { dentro[alvo] += pilha; continue; }
        const [px, py] = ponto(FAIXA_DE[alvo], ang);
        html += `<span class="vaga-ficha" data-dono="${i}" data-casa="${alvo}" style="left:${px.toFixed(2)}%;top:${py.toFixed(2)}%">${pilha}</span>`;
      }
    }
    arcos.classList.toggle('recolhido', m?.fase === 'resultado' && acertada === m.rodada);
    lugares.innerHTML = html;
    for (const alvo in dentro) $(`.casa-${alvo} .fichas-dentro`).innerHTML = dentro[alvo];
  }
  // Fim da mão: a banca recolhe quem perdeu e paga quem ganhou, uma vez por rodada.
  function acertar(m) {
    if (m?.fase !== 'resultado' || acertada === m.rodada) return;
    const viu = acertada !== null || rodada === m.rodada;
    acertada = m.rodada;
    // Relógio em vez de animação CSS: ela para quando o app fica sem foco.
    setTimeout(() => { if (mesa.mesa()?.rodada === m.rodada) arcos.classList.add('recolhido'); }, viu && !semMovimento.matches ? 500 : 0);
    if (!viu) return;
    for (const vaga of lugares.querySelectorAll('.vaga-ficha')) {
      const paga = pagaCasa(vaga.dataset.casa, m.mao), a = m.apostas[vaga.dataset.dono];
      const posto = a.fichas.reduce((t, [alvo, v]) => t + (alvo === vaga.dataset.casa ? v : 0), 0);
      if (!paga) voarFichas(feltro, vaga, bandeja, posto, 500);
      else if (paga > 10) voarFichas(feltro, bandeja, vaga, posto, 1100);
    }
  }

  // ---------- As cartas ----------
  // Põe na mesa o que já devia estar lá neste instante. Só o que acabou de acontecer tem som e giro.
  function mostrarCartas() {
    clearTimeout(relogio);
    const m = mesa.mesa();
    if (rodada !== m?.rodada) {
      rodada = m?.rodada;
      for (const { leque } of Object.values(maos)) leque.replaceChildren();
    }
    const passos = m?.mao ? roteiro(m.mao) : null;
    const t = !passos ? 0 : m.fase === 'cartas' ? passos.fim - restante() : Infinity;
    const vistas = { jogador: [], banca: [] };
    let proximo = Infinity;
    for (const { lado, i, chega, vira } of passos?.cartas || []) {
      const { leque } = maos[lado], valor = m.mao[lado][i];
      for (const hora of [chega, vira]) if (hora > t) proximo = Math.min(proximo, hora - t);
      if (t < chega) continue;
      if (!leque.children[i]) {
        const carta = cartaVisual();
        leque.append(carta);
        if (t - chega < 250) {
          tocar(somDeCarta(), 0, .45);
          if (!semMovimento.matches) {
            const de = sapato.getBoundingClientRect(), para = carta.getBoundingClientRect();
            carta.animate([{ translate: `${de.left - para.left}px ${de.top - para.top}px` }, { translate: '0 0' }], { duration: 380, easing: 'cubic-bezier(.2, .7, .3, 1)' });
          }
        }
      }
      if (t < vira) continue;
      vistas[lado].push(valor);
      if (leque.children[i].classList.contains('coberta')) {
        const carta = cartaVisual(valor);
        leque.children[i].replaceWith(carta);
        if (t - vira < 250) { tocar('virar', 0, .5); virarRetro(carta); }
      }
    }
    for (const [nome, { el, pontos: placar }] of Object.entries(maos)) {
      placar.textContent = vistas[nome].length > 1 ? pontos(vistas[nome]) : '';
      el.classList.toggle('venceu', m?.fase === 'resultado' && m.mao.vencedor === nome);
      el.classList.toggle('perdeu', m?.fase === 'resultado' && m.mao.vencedor !== nome && m.mao.vencedor !== 'empate');
    }
    if (m?.fase === 'cartas' && proximo < Infinity && ativo()) relogio = setTimeout(mostrarCartas, proximo + 10);
  }
  function desenhar(m) {
    // Como a placa do cassino: a mais antiga em cima à esquerda, descendo de seis em seis.
    const antigas = [...(m?.historico || [])].reverse();
    historico.innerHTML = antigas.map(({ vencedor, pontos: [a, b] }) =>
      `<li class="${CORES[vencedor]}" title="${NOMES[vencedor]}, ${a} a ${b}">${NOMES[vencedor][0]}</li>`).join('');
    conta.innerHTML = ['jogador', 'banca', 'empate'].map(v => `<span class="${CORES[v]}">${NOMES[v][0]} ${antigas.filter(x => x.vencedor === v).length}</span>`).join('');
    desenharLugares(m);
    acertar(m);
    mostrarCartas();
  }
  mesa.iniciar();
}
