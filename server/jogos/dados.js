// Dados na call: a mesa aposta na soma dos dois dados e alguém da call joga. Quem joga continua
// com os dados até sair um 7; aí eles passam pra próxima pessoa que estiver apostando.
import { randomInt } from 'node:crypto';
import { criarMesaDeCasas } from './mesa-de-casas.js';
import { PAGA, TEMPO_APOSTAS, TEMPO_MAO, TEMPO_ROLANDO, PAUSA_RESULTADO, casaValida, casaGanha } from '../../public/dados-regras.js';

const FACES = [1, 2, 3, 4, 5, 6];
const DESFECHOS = FACES.flatMap(a => FACES.map(b => [1 / 36, { dados: [a, b] }]));

export function criarMesasDados({ sortear = () => [randomInt(1, 7), randomInt(1, 7)], ...opcoes }) {
  // A próxima pessoa apostando, na ordem da call, depois de quem estava com os dados.
  function proxima(mesa, naCall) {
    const de = naCall.indexOf(mesa.lancador);
    const ordem = [...naCall.slice(de + 1), ...naCall.slice(0, de + 1)];
    return ordem.find(id => mesa.apostas.has(id));
  }
  function rolar(mesa, { agendar, pagar, atualizar }) {
    if (mesa.fase !== 'mao') return false;
    mesa.fase = 'rolando';
    mesa.dados = sortear();
    mesa.semente = randomInt(1e6);
    agendar(TEMPO_ROLANDO, pagar);
    atualizar();
  }
  function darOsDados(mesa, ferramentas) {
    const quem = proxima(mesa, ferramentas.naCall());
    // A sequência é de quem joga: mudou a mão, começa de novo.
    if (quem !== mesa.lancador) mesa.sequencia = 0;
    mesa.lancador = quem ?? null;
    mesa.lancadorNome = mesa.apostas.get(quem)?.nome || '';
    mesa.passar = false;
  }
  return criarMesaDeCasas({ ...opcoes, regras: {
    nome: 'dados', fama: 'mesadados', tempoApostas: TEMPO_APOSTAS, pausaResultado: PAUSA_RESULTADO,
    preparar(mesa) {
      mesa.dados = null;
      mesa.sequencia ??= 0;
      mesa.passar ??= true;
    },
    alvoValido: casaValida,
    fechar(mesa, ferramentas) {
      if (mesa.passar || !mesa.apostas.has(mesa.lancador)) darOsDados(mesa, ferramentas);
      mesa.fase = 'mao';
      ferramentas.agendar(TEMPO_MAO, () => rolar(mesa, ferramentas));
    },
    paga: (mesa, alvo) => casaGanha(alvo, mesa.dados) ? PAGA[alvo] : 0,
    desfechos: () => DESFECHOS,
    resumo(mesa) {
      const sete = mesa.dados[0] + mesa.dados[1] === 7;
      mesa.sequencia = sete ? 0 : mesa.sequencia + 1;
      mesa.passar = sete;
      return mesa.dados;
    },
    // Os números só saem quando os dados já estão no ar.
    visivel: mesa => ({ dados: ['rolando', 'resultado'].includes(mesa.fase) ? mesa.dados : null, semente: mesa.semente ?? 0,
      lancador: mesa.lancador ?? null, lancadorNome: mesa.lancadorNome || '', sequencia: mesa.sequencia, passar: mesa.passar }),
    acoes: { jogar: (mesa, id, ferramentas) => id === mesa.lancador ? rolar(mesa, ferramentas) : false },
    // Quem ia jogar caiu da call: a mão passa pra outra pessoa, ou os dados rolam sozinhos.
    aoSair(mesa, id, ferramentas) {
      if (mesa.lancador !== id) return;
      if (mesa.fase !== 'mao') { mesa.passar = true; return; }
      const f = { ...ferramentas, naCall: () => ferramentas.naCall().filter(outro => outro !== id) };
      darOsDados(mesa, f);
      if (mesa.lancador) ferramentas.agendar(TEMPO_MAO, () => rolar(mesa, ferramentas));
      else rolar(mesa, ferramentas);
    },
  } });
}
