// Comilança: slot de coleta de cada conta (solo), com a mesma carteira das mesas.
// O servidor sorteia a jogada inteira (giro pago + giros grátis) com o motor de
// public/comilanca-motor.js, acerta a carteira de uma vez e manda os eventos pro app animar.
import { randomInt } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { FichasStore } from './fichas-store.js';
import { criarMotor, precoCompra, COMPRAS } from '../../public/comilanca-motor.js';

export const APOSTAS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];
export const INTERVALO = 250; // ms entre giros da mesma conta (o giro mais curto, no turbo, anima ~0,4 s)
export const PITY_SECOS = 5;  // após 5 giros normais secos seguidos, o próximo evita giro morto
// Presente: um Super bônus de graça por conta (aposta 5, vale 2.500), uma vez só. Pra dar
// outro no futuro, troque o nome: quem usou o antigo ganha o novo.
export const PRESENTE = { nome: '5.2.1', modo: 'super', aposta: 5 };

const aleatorioSeguro = () => randomInt(2 ** 47) / 2 ** 47;

// Horário bugado (5.2.4, pedido do dono): uma vez por dia (dia de Brasília), a qualquer hora,
// abre uma janela secreta de 10 a 15 min em que toda jogada paga pelo menos 1,5× o que custou.
// A jogada sai normal (pode ir até o teto); se pagou menos, o app completa no fim com cara de
// bug. Ninguém é avisado; o horário fica só no comilanca.json e no log do servidor.
// Cada conta tem até 12 "créditos" de jogada bugada por dia. Compras caras consomem mais
// créditos (Grade=2, Bônus=3, Super=6) para que quem joga pequeno aproveite 12 jogadas e
// quem compra Super faça no máximo 2 jogadas bugadas (~+59k na aposta 100) sem quebrar a temporada.
// Desligado a pedido do dono (07/12); TELINHA_BUGADO=1 liga de novo.
export const BUGADO = {
  ligado: process.env.TELINHA_BUGADO === '1',
  piso: 1.5,
  minMin: 10,
  maxMin: 15,
  maxCreditos: 12,
  pesoModo: { girar: 1, caca: 1, pipoca: 1, grade: 2, bonus: 3, super: 6 },
};
const MIN = 60e3, DIA = 24 * 60 * MIN, BRASILIA = -3 * 60 * MIN;
const diaDe = t => Math.floor((t + BRASILIA) / DIA);

export function criarComilanca({ fichas = new FichasStore(), diretorio = '', aoMudarFichas = () => {}, aleatorio = aleatorioSeguro, agora = Date.now, aoApostar = () => {}, aoAcertar = () => {}, sortearInt = randomInt, log = console.log } = {}) {
  const motor = criarMotor({ aleatorio });
  const ultimoGiro = new Map(); // chave -> quando girou
  // chave -> { aposta, n }: giros normais seguidos com prêmio 0 NA MESMA aposta. Trocar a aposta
  // zera, senão dava pra girar seco no 5 e apostar 100 no giro garantido (devolvia ~250%).
  const secosSeguidos = new Map();
  // Quem já abriu o presente (comilanca.json no diretório de dados).
  const arquivo = diretorio ? path.join(diretorio, 'comilanca.json') : null;
  let usaram = new Set();
  let feitos = new Set(); // ajustes que rodam uma vez só (ex.: 'desculpa-5.2.2')
  let bugado = null; // { dia, inicio, fim } do horário bugado de hoje
  if (arquivo && fs.existsSync(arquivo)) {
    const d = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
    if (d?.presente === PRESENTE.nome && Array.isArray(d.usaram)) usaram = new Set(d.usaram);
    if (Array.isArray(d?.feitos)) feitos = new Set(d.feitos);
    if (Number.isInteger(d?.bugado?.dia)) bugado = d.bugado;
  }
  function gravar() {
    if (!arquivo) return;
    const tmp = arquivo + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ version: 1, presente: PRESENTE.nome, usaram: [...usaram], feitos: [...feitos], bugado }), { mode: 0o600 });
    fs.renameSync(tmp, arquivo);
  }
  // Sorteia a janela do dia na primeira jogada de cada dia (guardada: reiniciar não sorteia outra).
  function emHorarioBugado(t) {
    const dia = diaDe(t);
    if (bugado?.dia !== dia) {
      const dura = sortearInt(BUGADO.minMin, BUGADO.maxMin + 1) * MIN;
      const comeco = dia * DIA - BRASILIA; // 00h de Brasília desse dia
      const inicio = comeco + sortearInt(0, (DIA - dura) / MIN + 1) * MIN;
      bugado = { dia, inicio, fim: inicio + dura, usos: {} };
      gravar();
      const hora = ms => new Date(ms).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
      log(`🐛 Paraguaios: horário bugado de hoje ${hora(bugado.inicio)}–${hora(bugado.fim)} (Brasília)`);
    }
    return t >= bugado.inicio && t < bugado.fim;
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
          jogada: { base: { eventos: jogada.base.eventos }, bonus: jogada.bonus.map(r => ({ eventos: r.eventos, ...(r.saideira ? { saideira: true } : {}) })), fator: jogada.fator, modo: PRESENTE.modo },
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
      const secos = secosSeguidos.get(chave)?.aposta === aposta ? secosSeguidos.get(chave).n : 0;
      const semMorto = modo === 'girar' && secos >= PITY_SECOS;
      const jogada = motor.jogar(aposta, modo, { semMorto });
      // Coins são inteiros: o total da jogada arredonda (as pedras mostram o valor quebrado).
      let premio = Math.round(jogada.total);
      if (modo === 'girar') {
        secosSeguidos.set(chave, { aposta, n: premio === 0 ? secos + 1 : 0 });
      }
      // Horário bugado: completa até o piso respeitando o teto diário de créditos por conta.
      const peso = BUGADO.pesoModo[modo] ?? 1;
      const naJanela = BUGADO.ligado && emHorarioBugado(t);
      const usadosHoje = bugado?.usos?.[chave] || 0;
      const podeBugar = naJanela && (usadosHoje + peso <= BUGADO.maxCreditos);
      const piso = Math.ceil(custo * BUGADO.piso);
      let falha = 0;
      if (podeBugar) {
        bugado.usos ??= {};
        bugado.usos[chave] = usadosHoje + peso;
        gravar();
        if (premio < piso) falha = piso - premio;
      }
      premio += falha;
      fichas.mover(chave, premio - custo);
      aoApostar(chave, 'caca', custo); // fama dos caça-níqueis no Seu cassino
      aoAcertar(chave, 'comilanca', custo, premio);
      aoMudarFichas();
      cb({
        carteira: carteira(), premio,
        jogada: { base: { eventos: jogada.base.eventos }, bonus: jogada.bonus.map(r => ({ eventos: r.eventos, ...(r.saideira ? { saideira: true } : {}) })), fator: jogada.fator, modo, ...(falha ? { falha } : {}) },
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
  return { conectar, umaVez, usaramPresente: () => [...usaram], horarioBugado: t => (emHorarioBugado(t), { ...bugado }) };
}
