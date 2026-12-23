// Bacará no palco das Atividades. A mão inteira vem do servidor (server/jogos/bacara.js) quando as
// apostas fecham; a tela só mostra cada carta na hora dela, então quem chega no meio vê igual.
import { criarMesaDeCasas, vezes } from './mesa-casas.js';
import { cartaVisual, virarRetro, semMovimento } from './mesa-pecas.js';
import { somDeCarta } from './sons-mesa.js';
import { PAGA, pagaCasa, pontos, roteiro } from './bacara-regras.js';

const NOMES = { jogador: 'Jogador', banca: 'Banca', empate: 'Empate', parj: 'Par do jogador', parb: 'Par da banca' };
const NOTAS = { empate: 'mesma pontuação', parj: 'duas iguais', parb: 'duas iguais' };
const CORES = { jogador: 'baixo', banca: 'alto', empate: 'empate' };
const casa = alvo => `<button type="button" class="casa-mesa casa-${alvo} ${CORES[alvo] || 'par'}" data-alvo="${alvo}"><strong>${NOMES[alvo]}</strong>${NOTAS[alvo] ? `<span>${NOTAS[alvo]}</span>` : ''}<em>${vezes(PAGA[alvo])}</em></button>`;
const lado = nome => `<section class="mao-bacara" data-lado="${nome}" aria-label="Mão do lado ${NOMES[nome]}"><h4>${NOMES[nome]}</h4><output class="pontos-bacara"></output><div class="leque-21"></div></section>`;

export function configurarBacara(contexto) {
  const mesa = criarMesaDeCasas({ ...contexto, jogo: {
    nome: 'bacara', titulo: 'Bacará', pronto: 'fecha quando todos estiverem',
    miolo: `<div class="arena-bacara">
        ${lado('jogador')}${lado('banca')}
        <ol class="historico-casas" aria-label="Últimas mãos"></ol>
        <div class="placar-casas" hidden><strong></strong><span></span></div>
      </div>
      <div class="pano-bacara" role="group" aria-label="Onde apostar">${['parj', 'jogador', 'empate', 'banca', 'parb'].map(casa).join('')}</div>`,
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
  const historico = $('.historico-casas');
  const maos = Object.fromEntries(['jogador', 'banca'].map(n => {
    const el = $(`.mao-bacara[data-lado="${n}"]`);
    return [n, { el, leque: el.querySelector('.leque-21'), pontos: el.querySelector('.pontos-bacara') }];
  }));
  let relogio = 0, rodada = null;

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
          if (!semMovimento.matches) carta.animate([{ transform: 'translateY(-90px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'steps(6, end)' });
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
    historico.innerHTML = (m?.historico || []).map(({ vencedor, pontos: [a, b] }) =>
      `<li class="${CORES[vencedor]}" title="${NOMES[vencedor]}, ${a} a ${b}">${NOMES[vencedor][0]}</li>`).join('');
    mostrarCartas();
  }
  mesa.iniciar();
}
