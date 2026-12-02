// Aviãozinho na call: uma rodada por canal. Cada um aposta antes da decolagem; o avião
// sobe e o multiplicador cresce até ele voar pra longe, num ponto sorteado em segredo.
// Quem sacar antes leva aposta × multiplicador; quem ficar, perde. A primeira aposta abre
// o tempo de apostas (como na roleta) e a aposta sai da carteira na hora.
import { randomInt, randomUUID } from 'node:crypto';
import { FichasStore } from './fichas-store.js';

export const TEMPO_APOSTAS = 15e3;  // a partir da primeira aposta
export const PAUSA_RESULTADO = 5e3; // placar na tela antes da próxima rodada
export const VELOCIDADE = 1e-4;     // multiplicador = e^(VELOCIDADE × ms): 2× em ~7 s, 10× em ~23 s
export const TETO = 1000;           // o avião some no máximo aqui (~69 s de voo)
export const MARGEM = .97;          // chance de passar de x é 0,97/x: a casa fica com 3% em qualquer estratégia
export const APOSTA_MIN = 5;
// Sem teto de verdade (vale o saldo); este só garante que aposta × 1.000 caiba num inteiro seguro.
export const APOSTA_MAX = 1e12;
export const HISTORICO = 15;

// Multiplicador depois de ms de voo, em centésimos pra baixo (é o que aparece na tela).
export const multEm = ms => Math.floor(Math.exp(VELOCIDADE * Math.max(0, ms)) * 100 + 1e-9) / 100;
// Quanto tempo de voo até o multiplicador m.
export const tempoAte = m => Math.log(m) / VELOCIDADE;
// Ponto onde o avião some, a partir de um sorteio uniforme em [0, 1). 3% das vezes cai
// em 1,00× (nem decola), e P(ponto ≥ x) = 0,97/x.
export function pontoDoSorteio(u) {
  const ponto = Math.floor(MARGEM / (1 - u) * 100) / 100;
  return Math.min(TETO, Math.max(1, ponto));
}
const sorteioReal = () => randomInt(2 ** 32) / 2 ** 32;
// Saque automático: de 1,01 a TETO, em centésimos.
export const autoValido = a => a == null || (typeof a === 'number' && Number.isFinite(a) && a >= 1.01 && a <= TETO && Math.abs(a * 100 - Math.round(a * 100)) < 1e-6);

const relogioReal = { setTimeout: (fn, ms) => { const t = setTimeout(fn, ms); t.unref?.(); return t; }, clearTimeout };

export function criarAviaozinho({ io, channels, fichas = new FichasStore(), relogio = relogioReal, agora = Date.now, sortear = sorteioReal }) {
  const mesas = new Map();
  const usuarios = new Map(); // socket.id -> { chave, nome }

  function nova(canal) {
    return { canal, fase: 'espera', rodada: randomUUID(), fim: 0, inicio: 0, ponto: null, historico: [], apostas: new Map(), timer: null };
  }
  function agendar(mesa, ms, fn) {
    relogio.clearTimeout(mesa.timer);
    mesa.fim = agora() + ms;
    mesa.timer = relogio.setTimeout(fn, ms);
  }

  function decolar(mesa) {
    if (mesa.fase !== 'apostando') return;
    if (!mesa.apostas.size) return voltarPraEspera(mesa);
    mesa.fase = 'voando';
    mesa.inicio = agora();
    mesa.ponto = pontoDoSorteio(sortear());
    proximoEvento(mesa);
    atualizar(mesa.canal);
  }
  // O próximo acontecimento do voo: o saque automático mais baixo que ainda vai sair, ou a queda.
  function proximoEvento(mesa) {
    let alvo = mesa.ponto;
    for (const a of mesa.apostas.values()) if (a.saiu == null && a.auto && a.auto <= mesa.ponto && a.auto < alvo) alvo = a.auto;
    agendar(mesa, Math.max(0, mesa.inicio + tempoAte(alvo) - agora()), () => passo(mesa));
  }
  // Paga os saques automáticos que já chegaram (sempre no valor marcado) e vê se caiu.
  function passo(mesa) {
    if (mesa.fase !== 'voando') return;
    const voo = agora() - mesa.inicio + 1;
    for (const a of mesa.apostas.values()) {
      if (a.saiu == null && a.auto && a.auto <= mesa.ponto && tempoAte(a.auto) <= voo) sacar(a, a.auto);
    }
    if (tempoAte(mesa.ponto) <= voo) return cair(mesa);
    proximoEvento(mesa);
    atualizar(mesa.canal);
  }
  function sacar(a, mult) {
    a.saiu = mult;
    a.ganho = Math.floor(a.valor * mult);
    fichas.mover(a.chave, a.ganho);
  }
  function cair(mesa) {
    mesa.fase = 'caiu';
    mesa.historico = [mesa.ponto, ...mesa.historico].slice(0, HISTORICO);
    agendar(mesa, PAUSA_RESULTADO, () => voltarPraEspera(mesa));
    atualizar(mesa.canal);
  }
  function voltarPraEspera(mesa) {
    relogio.clearTimeout(mesa.timer);
    Object.assign(mesa, { fase: 'espera', rodada: randomUUID(), fim: 0, inicio: 0, ponto: null, timer: null });
    mesa.apostas.clear();
    if (!channels.get(mesa.canal)?.users.size) mesas.delete(mesa.canal);
    atualizar(mesa.canal);
  }
  function talvezTodosProntos(mesa) {
    const lista = [...mesa.apostas.values()];
    if (mesa.fase === 'apostando' && lista.length && lista.every(a => a.pronto)) decolar(mesa);
  }

  function estado(mesa, id) {
    const eu = usuarios.get(id);
    const carteira = eu?.chave ? fichas.resumo(eu.chave, eu.nome) : null;
    if (!mesa) return { mesa: null, carteira };
    const t = agora();
    return {
      carteira,
      mesa: {
        fase: mesa.fase, rodada: mesa.rodada, historico: mesa.historico,
        restante: mesa.fase === 'apostando' || mesa.fase === 'caiu' ? Math.max(0, mesa.fim - t) : null,
        // A tela anda o multiplicador sozinha a partir daqui; o ponto só aparece quando cai.
        voo: mesa.fase === 'voando' ? t - mesa.inicio : null,
        ponto: mesa.fase === 'caiu' ? mesa.ponto : null,
        apostas: [...mesa.apostas.values()].map(a => ({ id: a.id, nome: a.nome, valor: a.valor, pronto: a.pronto,
          auto: a.id === id ? a.auto : null, saiu: a.saiu, ganho: a.saiu != null ? a.ganho : null })),
      },
    };
  }
  function atualizar(canal) {
    const mesa = mesas.get(canal);
    for (const id of channels.get(canal)?.users.keys() || []) {
      io.sockets.sockets.get(id)?.emit('mesa-aviaozinho', { canal, ...estado(mesa, id) });
    }
  }

  // Saiu da call: antes da decolagem a aposta volta; com o avião no ar, saca na hora.
  function sair(canal, id) {
    const mesa = mesas.get(canal);
    if (mesa?.fase === 'voando') passo(mesa);
    const a = mesa?.apostas.get(id);
    if (!a) return;
    if (mesa.fase === 'espera' || mesa.fase === 'apostando') {
      fichas.mover(a.chave, a.valor);
      mesa.apostas.delete(id);
      if (mesa.fase === 'apostando' && !mesa.apostas.size) return voltarPraEspera(mesa);
      talvezTodosProntos(mesa);
    } else if (mesa.fase === 'voando' && a.saiu == null) {
      sacar(a, Math.min(multEm(agora() - mesa.inicio), mesa.ponto));
    }
    atualizar(canal);
  }

  function conectar(socket, user) {
    const chave = user.accountId ? user.accessId : null;
    socket.on('disconnect', () => usuarios.delete(socket.id));
    socket.on('jogar-aviaozinho', (pedido, cb) => {
      if (typeof cb !== 'function') return;
      usuarios.set(socket.id, { chave, nome: user.name });
      const canal = user.channelId;
      if (!canal || canal !== pedido?.canal || !channels.get(canal)?.users.has(socket.id)) return cb({ erro: 'Entre no canal de voz.' });
      let mesa = mesas.get(canal);
      const { acao } = pedido;
      if (acao === 'ver') return cb(estado(mesa, socket.id));
      if (!chave) return cb({ erro: 'Entre na sua conta pra apostar.' });
      if (mesa && pedido.rodada !== mesa.rodada) return cb({ erro: 'A rodada mudou. Confira o voo.', ...estado(mesa, socket.id) });
      // Timer atrasado: o que já devia ter acontecido no voo (saques automáticos, queda) vem antes.
      if (mesa?.fase === 'voando') passo(mesa);
      const minha = mesa?.apostas.get(socket.id);

      if (acao === 'apostar') {
        // Apostar de novo antes da decolagem troca a aposta (a antiga volta pra carteira).
        const { valor, auto = null } = pedido;
        if (!Number.isSafeInteger(valor) || valor < APOSTA_MIN || valor > APOSTA_MAX) return cb({ erro: `A aposta vai de ${APOSTA_MIN} a ${APOSTA_MAX.toLocaleString('pt-BR')} coins.` });
        if (!autoValido(auto)) return cb({ erro: 'O saque automático vai de 1,01× a 1.000×.' });
        if (mesa && !['espera', 'apostando'].includes(mesa.fase)) return cb({ erro: 'O avião já decolou. Espere o próximo voo.' });
        if (fichas.pegar(chave, user.name).saldo + (minha?.valor || 0) < valor) return cb({ erro: 'Você não tem coins pra essa aposta.' });
        if (!mesa) { mesa = nova(canal); mesas.set(canal, mesa); }
        if (minha) fichas.mover(chave, minha.valor);
        fichas.mover(chave, -valor);
        mesa.apostas.set(socket.id, { id: socket.id, chave, nome: user.name, valor, auto, pronto: false, saiu: null, ganho: 0 });
        if (mesa.fase === 'espera') {
          mesa.fase = 'apostando';
          agendar(mesa, TEMPO_APOSTAS, () => decolar(mesa));
        }
      } else if (acao === 'cancelar' && minha && mesa.fase === 'apostando') {
        fichas.mover(chave, minha.valor);
        mesa.apostas.delete(socket.id);
        if (!mesa.apostas.size) voltarPraEspera(mesa);
        else talvezTodosProntos(mesa);
      } else if (acao === 'pronto' && minha && mesa.fase === 'apostando') {
        minha.pronto = true;
        talvezTodosProntos(mesa);
      } else if (acao === 'sacar' && minha && minha.saiu == null && mesa.fase === 'voando') {
        // Vale o multiplicador do servidor na hora que o pedido chega. Se o saque automático
        // já devia ter saído (timer atrasado), vale ele.
        const m = Math.min(multEm(agora() - mesa.inicio), mesa.ponto);
        sacar(minha, minha.auto && minha.auto <= m ? minha.auto : m);
      } else return cb({ erro: mesa?.fase === 'caiu' ? 'O avião já voou. Espere o próximo.' : 'Essa jogada está indisponível.', ...estado(mesa, socket.id) });
      if (mesas.get(canal)) atualizar(canal);
      cb(estado(mesas.get(canal), socket.id));
    });
  }
  // Depois de um reset do dono, as mesas abertas mostram o saldo novo.
  function atualizarTodas() { for (const canal of mesas.keys()) atualizar(canal); }
  return { conectar, sair, atualizarTodas };
}
