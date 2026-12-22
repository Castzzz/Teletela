// Dados no palco das Atividades. A call aposta na soma e quem está com os dados joga; o servidor
// (server/jogos/dados.js) sorteia e manda uma semente, então os dados quicam igual pra todo mundo.
import { criarMesaDeCasas, vezes } from './mesa-casas.js';
import { semMovimento } from './mesa-pecas.js';
import { PAGA, TEMPO_ROLANDO, casaGanha } from './dados-regras.js';

const GRANDES = [
  ['baixo', 'Baixo', '2 a 6'], ['sete', 'Sete', 'em cheio'], ['alto', 'Alto', '8 a 12'],
  ['par', 'Par', ''], ['dupla', 'Dupla', 'dois iguais'], ['impar', 'Ímpar', ''],
];
const SOMAS = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12];
const NOMES = Object.fromEntries(GRANDES.map(([alvo, nome, nota]) => [alvo, nome + (nota ? ', ' + nota : '')]));
const casa = (alvo, nome, nota, classe) => `<button type="button" class="casa-mesa ${classe}" data-alvo="${alvo}"><strong>${nome}</strong>${nota ? `<span>${nota}</span>` : ''}<em>${vezes(PAGA[alvo])}</em></button>`;
const tipoDaSoma = n => n === 7 ? 'sete' : n < 7 ? 'baixo' : 'alto';

// Quiques: [começo, fim, altura] em frações do tempo e em lados do dado.
const QUIQUES = [[0, .36, 1.5], [.36, .6, .8], [.6, .77, .34], [.77, .88, .12]];

export function configurarDados(contexto) {
  const mesa = criarMesaDeCasas({ ...contexto, jogo: {
    nome: 'dados', titulo: 'Dados', pronto: 'fecha quando todos estiverem',
    miolo: `<div class="arena-dados">
        <ol class="historico-casas" aria-label="Últimas somas"></ol>
        <p class="mao-dados"></p>
        <span class="sombra-dado"></span><span class="sombra-dado"></span>
        <span class="dado-mesa"></span><span class="dado-mesa"></span>
        <button type="button" class="jogada-mesa jogar-dados" data-cor="amarelo" hidden>Jogar os dados</button>
        <div class="placar-casas" hidden><strong></strong><span></span></div>
      </div>
      <div class="pano-dados" role="group" aria-label="Onde apostar">
        ${GRANDES.map(([alvo, nome, nota]) => casa(alvo, nome, nota, 'grande ' + alvo)).join('')}
        <div class="somas-dados">${SOMAS.map(n => casa('s' + n, n, '', 'soma')).join('')}</div>
      </div>`,
    nomeAlvo: alvo => (NOMES[alvo] || 'Soma ' + alvo.slice(1)) + ', paga ' + vezes(PAGA[alvo]),
    ganhou: (m, alvo) => casaGanha(alvo, m.dados),
    resultado: ({ dados: [a, b] }) => `${a} + ${b} = ${a + b}`,
    aviso(m, eu, s) {
      if (!m || m.fase === 'espera') return 'Escolha a ficha e toque numa casa. A primeira ficha abre 20 s de apostas pra call.';
      if (m.fase === 'apostando') return `Apostas abertas: ${s} s. ` + (eu?.fichas.length ? `Você pôs ${eu.total.toLocaleString('pt-BR')} coins.` : 'Toque numa casa pra entrar.');
      if (m.fase === 'mao') return m.lancador === contexto.socket.id ? `Os dados são seus! Jogue em ${s} s.` : `${m.lancadorNome} vai jogar os dados (${s} s).`;
      if (m.fase === 'rolando') return 'Os dados estão rolando…';
      return m.passar ? 'Deu 7: os dados passam pra outra pessoa.' : 'Próxima rodada já já.';
    },
    desenhar,
  } });
  const { $, tocar, ativo, restante } = mesa;
  const arena = $('.arena-dados'), mao = $('.mao-dados'), botao = $('.jogar-dados'), historico = $('.historico-casas');
  const dados = [...arena.querySelectorAll('.dado-mesa')], sombras = [...arena.querySelectorAll('.sombra-dado')];
  let quadro = 0, tocouMao = null, tocouRolar = null;

  // O destino de cada dado sai da semente, longe das bordas e um do outro.
  function destino(semente, i) {
    const r = k => ((semente * (k + 3) * 7919) % 1000) / 1000;
    return { x: (i ? .64 : .36) + (r(i) - .5) * .1, y: .56 + (r(i + 2) - .5) * .16, gira: 3 + Math.floor(r(i + 6) * 7) };
  }
  // Põe o dado i no lugar: x e y são o chão (frações da arena), alto é o pulo em lados do dado.
  function por(i, x, y, alto, coluna, linha) {
    const lado = dados[i].offsetWidth, px = Math.round(x * arena.clientWidth - lado / 2), py = Math.round(y * arena.clientHeight - lado / 2);
    dados[i].style.transform = `translate(${px}px, ${py - Math.round(alto * lado)}px)`;
    dados[i].style.backgroundPosition = `${-coluna * lado}px ${-linha * lado}px`;
    sombras[i].style.transform = `translate(${px}px, ${py + Math.round(lado * .72)}px) scale(${1 - Math.min(.5, alto * .35)})`;
  }
  function pintar(agora) {
    quadro = 0;
    if (!ativo()) return;
    const m = mesa.mesa(), fase = m?.fase;
    const parados = m?.dados || m?.historico?.[0] || [6, 5];
    const t = fase === 'rolando' && !semMovimento.matches ? 1 - restante() / TEMPO_ROLANDO : 1;
    for (const i of [0, 1]) {
      if (fase === 'mao') {
        // Na mão de quem vai jogar: chacoalhando embaixo da mesa.
        const s = semMovimento.matches ? 0 : agora / 1000;
        por(i, .5 + (i ? .15 : -.15) + Math.sin(s * 23 + i * 2) * .012, .62 + Math.cos(s * 19 + i) * .02, 0, Math.floor(s * 11 + i * 4) % 10, 0);
        continue;
      }
      const d = destino(m?.semente || 0, i), atraso = i * .05, u = Math.min(1, Math.max(0, (t - atraso) / .92));
      const chegando = 1 - (1 - u) ** 2.2;
      const quique = QUIQUES.find(([a, b]) => u >= a && u < b);
      const alto = quique ? quique[2] * 4 * ((u - quique[0]) / (quique[1] - quique[0])) * (1 - (u - quique[0]) / (quique[1] - quique[0])) : 0;
      const rolando = u < .84;
      por(i, -.12 + (d.x + .12) * chegando, 1.02 + (d.y - 1.02) * chegando, alto,
        rolando ? Math.floor(d.gira + 26 * (1 - (1 - u) ** 1.7)) % 10 : parados[i] - 1, rolando ? 0 : 1);
    }
    if (fase === 'mao' && !semMovimento.matches || t < 1) quadro = requestAnimationFrame(pintar);
  }
  const animar = () => { cancelAnimationFrame(quadro); pintar(performance.now()); };

  function desenhar(m) {
    const fase = m?.fase, comigo = Boolean(m?.lancador) && m.lancador === contexto.socket.id, meus = fase === 'mao' && comigo;
    const estava = botao.hidden;
    botao.hidden = !meus;
    if (meus && estava) botao.focus({ preventScroll: true });
    mao.textContent = !m?.lancador || m.passar ? '' : fase === 'mao' || fase === 'rolando' ? (meus ? 'Sua vez de jogar!' : comigo ? 'Você jogou' : m.lancadorNome + (fase === 'mao' ? ' vai jogar' : ' jogou'))
      : m.sequencia > 1 ? `Mão quente: ${comigo ? 'você' : m.lancadorNome} jogou ${m.sequencia} vezes sem sair 7` : comigo ? 'Os dados estão com você' : `Os dados estão com ${m.lancadorNome}`;
    historico.innerHTML = (m?.historico || []).map(([a, b]) => `<li class="${tipoDaSoma(a + b)}">${a + b}</li>`).join('');
    if (fase === 'mao' && tocouMao !== m.rodada + m.lancador) {
      tocouMao = m.rodada + m.lancador;
      if (meus) tocar.vez();
      tocar('dados/sons/chacoalha-' + (1 + Math.floor(Math.random() * 2)) + '.ogg', 0, .4);
    }
    if (fase === 'rolando' && tocouRolar !== m.rodada) {
      tocouRolar = m.rodada;
      tocar('dados/sons/joga-' + (1 + Math.floor(Math.random() * 3)) + '.ogg', 260, .6);
    }
    animar();
  }
  botao.addEventListener('click', () => mesa.jogar('jogar'));
  new ResizeObserver(() => { if (ativo()) animar(); }).observe(arena);
  mesa.iniciar();
}
