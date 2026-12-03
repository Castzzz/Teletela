// Comilança: slot de coleta de cada conta (solo), com a mesma carteira das mesas.
// O servidor sorteia a jogada inteira (giro pago + giros grátis) com o motor de
// public/comilanca-motor.js, acerta a carteira de uma vez e manda os eventos pro app animar.
import { randomInt } from 'node:crypto';
import { FichasStore } from './fichas-store.js';
import { criarMotor, precoCompra, COMPRAS } from '../../public/comilanca-motor.js';

export const APOSTAS = [5, 10, 25, 50, 100];
export const INTERVALO = 250; // ms entre giros da mesma conta (o giro mais curto, no turbo, anima ~0,4 s)

const aleatorioSeguro = () => randomInt(2 ** 47) / 2 ** 47;

export function criarComilanca({ fichas = new FichasStore(), aoMudarFichas = () => {}, aleatorio = aleatorioSeguro, agora = Date.now, aoApostar = () => {}, aoAcertar = () => {} } = {}) {
  const motor = criarMotor({ aleatorio });
  const ultimoGiro = new Map(); // chave -> quando girou

  function conectar(socket, user) {
    const chave = user.accountId ? user.accessId : null;
    socket.on('comilanca', (pedido, cb) => {
      if (typeof cb !== 'function') return;
      if (!chave) return cb({ erro: 'Entre na sua conta pra jogar.' });
      const carteira = () => fichas.resumo(chave, user.name);
      if (pedido?.acao === 'ver') return cb({ carteira: carteira() });
      // Compras: 'comprar' com o modo (caça, pipoca, grade, bônus, super). 'comprar-bonus'
      // é o nome antigo do bônus, pra app desatualizado não quebrar.
      const modo = pedido?.acao === 'comprar-bonus' ? 'bonus' : pedido?.acao === 'comprar' ? pedido.modo : pedido?.acao === 'girar' ? 'girar' : null;
      if (modo !== 'girar' && !Object.hasOwn(COMPRAS, modo ?? '')) return cb({ erro: 'Ação desconhecida.' });
      const aposta = pedido.aposta;
      if (!APOSTAS.includes(aposta)) return cb({ erro: 'Escolha a aposta.' });
      const custo = modo === 'girar' ? aposta : precoCompra(modo, aposta);
      const t = agora();
      if (t - (ultimoGiro.get(chave) || 0) < INTERVALO) return cb({ erro: 'Calma, a turma ainda está comendo.' });
      if (fichas.pegar(chave, user.name).saldo < custo) return cb({ erro: 'Você não tem coins pra essa aposta.', carteira: carteira() });
      ultimoGiro.set(chave, t);
      const jogada = motor.jogar(aposta, modo);
      // Coins são inteiros: o total da jogada arredonda (as pedras mostram o valor quebrado).
      const premio = Math.round(jogada.total);
      fichas.mover(chave, premio - custo);
      aoApostar(chave, 'caca', custo); // fama dos caça-níqueis no Seu cassino
      aoAcertar(chave, 'comilanca', custo, premio);
      aoMudarFichas();
      cb({
        carteira: carteira(), premio,
        jogada: { base: { eventos: jogada.base.eventos }, bonus: jogada.bonus.map(r => ({ eventos: r.eventos })), fator: jogada.fator, modo },
      });
    });
  }
  return { conectar };
}
