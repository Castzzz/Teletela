// Portais: 2º caça-níquel solo de cada conta (grade 7×7 de grupos + Portais que se fundem),
// usando a mesma carteira das mesas. O servidor sorteia a jogada inteira com o motor puro
// de public/portais-motor.js, acerta a carteira de uma vez e devolve os eventos pro app animar.
import { randomInt } from 'node:crypto';
import { FichasStore } from './fichas-store.js';
import { criarMotor, precoCompra, COMPRAS } from '../../public/portais-motor.js';

export const APOSTAS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000];
export const INTERVALO = 250; // ms entre giros da mesma conta
export const PITY_SECOS = 5;  // após 5 giros normais secos seguidos na mesma aposta, evita giro morto

const aleatorioSeguro = () => randomInt(2 ** 47) / 2 ** 47;

export function criarPortais({
  fichas = new FichasStore(),
  aoMudarFichas = () => {},
  aleatorio = aleatorioSeguro,
  agora = Date.now,
  aoApostar = () => {},
  aoAcertar = () => {},
} = {}) {
  const motor = criarMotor({ aleatorio });
  const ultimoGiro = new Map();
  // chave -> { aposta, n }: trocar a aposta zera pra impedir abuso no giro garantido
  const secosSeguidos = new Map();

  function conectar(socket, user) {
    const chave = user.accountId ? user.accessId : null;
    socket.on('portais', (pedido, cb) => {
      if (typeof cb !== 'function') return;
      if (!chave) return cb({ erro: 'Entre na sua conta pra jogar.' });
      const carteira = () => fichas.resumo(chave, user.name);
      if (pedido?.acao === 'ver') return cb({ carteira: carteira() });

      const modo = pedido?.acao === 'girar' ? 'girar'
        : pedido?.acao === 'comprar' ? pedido.modo
        : null;
      if (modo !== 'girar' && !Object.hasOwn(COMPRAS, modo ?? '')) {
        return cb({ erro: 'Ação desconhecida.' });
      }
      const aposta = pedido.aposta;
      if (!APOSTAS.includes(aposta)) return cb({ erro: 'Escolha a aposta.' });

      const custo = modo === 'girar' ? aposta : precoCompra(modo, aposta);
      const t = agora();
      if (t - (ultimoGiro.get(chave) || 0) < INTERVALO) {
        return cb({ erro: 'Calma, os portais ainda estão estabilizando.' });
      }
      if (fichas.pegar(chave, user.name).saldo < custo) {
        return cb({ erro: 'Você não tem coins pra essa aposta.', carteira: carteira() });
      }

      ultimoGiro.set(chave, t);
      const secos = secosSeguidos.get(chave)?.aposta === aposta ? secosSeguidos.get(chave).n : 0;
      const semMorto = modo === 'girar' && secos >= PITY_SECOS;
      const jogada = motor.jogar(aposta, modo, { semMorto });
      const premio = Math.round(jogada.total);
      if (modo === 'girar') {
        secosSeguidos.set(chave, { aposta, n: premio === 0 ? secos + 1 : 0 });
      }

      fichas.mover(chave, premio - custo);
      aoApostar(chave, 'caca', custo); // sobe a fama dos caça-níqueis no Seu cassino
      aoAcertar(chave, 'portais', custo, premio);
      aoMudarFichas();

      cb({
        carteira: carteira(),
        premio,
        jogada: {
          base: { eventos: jogada.base.eventos },
          bonus: jogada.bonus.map(r => ({ eventos: r.eventos })),
          fator: jogada.fator,
          dourado: jogada.dourado,
          modo,
        },
      });
    });
  }

  return { conectar };
}
