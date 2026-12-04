// Comilança: slot de coleta de cada conta (solo), com a mesma carteira das mesas.
// O servidor sorteia a jogada inteira (giro pago + giros grátis) com o motor de
// public/comilanca-motor.js, acerta a carteira de uma vez e manda os eventos pro app animar.
import { randomInt } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { FichasStore } from './fichas-store.js';
import { criarMotor, precoCompra, COMPRAS } from '../../public/comilanca-motor.js';

export const APOSTAS = [5, 10, 25, 50, 100];
export const INTERVALO = 250; // ms entre giros da mesma conta (o giro mais curto, no turbo, anima ~0,4 s)
// Presente: um Super bônus de graça por conta (aposta 5, vale 2.500), uma vez só. Pra dar
// outro no futuro, troque o nome: quem usou o antigo ganha o novo.
export const PRESENTE = { nome: '5.2.1', modo: 'super', aposta: 5 };

const aleatorioSeguro = () => randomInt(2 ** 47) / 2 ** 47;

export function criarComilanca({ fichas = new FichasStore(), diretorio = '', aoMudarFichas = () => {}, aleatorio = aleatorioSeguro, agora = Date.now, aoApostar = () => {}, aoAcertar = () => {} } = {}) {
  const motor = criarMotor({ aleatorio });
  const ultimoGiro = new Map(); // chave -> quando girou
  // Quem já abriu o presente (comilanca.json no diretório de dados).
  const arquivo = diretorio ? path.join(diretorio, 'comilanca.json') : null;
  let usaram = new Set();
  let feitos = new Set(); // ajustes que rodam uma vez só (ex.: 'desculpa-5.2.2')
  if (arquivo && fs.existsSync(arquivo)) {
    const d = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
    if (d?.presente === PRESENTE.nome && Array.isArray(d.usaram)) usaram = new Set(d.usaram);
    if (Array.isArray(d?.feitos)) feitos = new Set(d.feitos);
  }
  function gravar() {
    if (!arquivo) return;
    const tmp = arquivo + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ version: 1, presente: PRESENTE.nome, usaram: [...usaram], feitos: [...feitos] }), { mode: 0o600 });
    fs.renameSync(tmp, arquivo);
  }

  function conectar(socket, user) {
    const chave = user.accountId ? user.accessId : null;
    socket.on('comilanca', (pedido, cb) => {
      if (typeof cb !== 'function') return;
      if (!chave) return cb({ erro: 'Entre na sua conta pra jogar.' });
      const carteira = () => fichas.resumo(chave, user.name);
      if (pedido?.acao === 'ver') return cb({ carteira: carteira(), presente: !usaram.has(chave) });
      if (pedido?.acao === 'presente') {
        if (usaram.has(chave)) return cb({ erro: 'Você já abriu o seu presente.', presente: false });
        const t = agora();
        if (t - (ultimoGiro.get(chave) || 0) < INTERVALO) return cb({ erro: 'Calma, a turma ainda está comendo.' });
        ultimoGiro.set(chave, t);
        // Grava antes de pagar: uma queda no meio não dá o presente duas vezes.
        usaram.add(chave); gravar();
        const jogada = motor.jogar(PRESENTE.aposta, PRESENTE.modo);
        const premio = Math.round(jogada.total);
        fichas.pegar(chave, user.name);
        fichas.mover(chave, premio);
        aoAcertar(chave, 'comilanca', 0, premio);
        aoMudarFichas();
        return cb({
          carteira: carteira(), premio, presente: false,
          jogada: { base: { eventos: jogada.base.eventos }, bonus: jogada.bonus.map(r => ({ eventos: r.eventos })), fator: jogada.fator, modo: PRESENTE.modo },
        });
      }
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
  // Roda fn uma vez na vida deste servidor (marca antes: uma queda no meio não paga duas vezes).
  function umaVez(nome, fn) {
    if (feitos.has(nome)) return false;
    feitos.add(nome); gravar();
    fn();
    return true;
  }
  return { conectar, umaVez, usaramPresente: () => [...usaram] };
}
