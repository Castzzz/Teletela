// Base das mesas "ponha a ficha na casa" da call (Dados, Cavalos e Bacará), no molde da roleta: uma mesa
// por canal, a primeira ficha abre o tempo de apostas, as fichas saem da carteira na hora em que
// vão pra mesa e voltam se a pessoa sair antes de fechar. O que muda de um jogo pro outro
// (casas, pagamento e o que acontece depois de fechar) vem em `regras`.
import { randomUUID } from 'node:crypto';
import { VALORES_FICHA } from './fichas-store.js';

export const MAX_FICHAS = 200; // por pessoa, por rodada
const relogioReal = { setTimeout: (fn, ms) => { const t = setTimeout(fn, ms); t.unref?.(); return t; }, clearTimeout };
const soma = lista => lista.reduce((a, [, v]) => a + v, 0);

// regras:
//   nome, tempoApostas, pausaResultado
//   preparar(mesa)            nova rodada (sortear as cotações, por exemplo)
//   alvoValido(alvo)
//   fechar(mesa, { agendar, pagar, atualizar })  apostas fechadas: sorteia, muda a fase e chama pagar no fim
//   paga(mesa, alvo)          quanto volta por coin, em décimos (23 = ×2,3), já com a aposta; 0 = perdeu
//   desfechos(mesa)           [[chance, { o que a mesa sorteia }], …], pra saber quanto da aposta corre risco
//   historico                 quantas rodadas ficam guardadas (12 se não disser)
//   fama                      que jogo do Seu cassino ganha fama com esta mesa
//   visivel(mesa)             o que a tela pode saber além das apostas
//   resumo(mesa)              o que entra no histórico
//   acoes                     { nome(mesa, id, ferramentas) } ações só deste jogo; devolve false se não vale
//   aoSair(mesa, id, ferramentas)
export function criarMesaDeCasas({ io, channels, fichas, lucroBanca, relogio = relogioReal, agora = Date.now, aoApostar = () => {}, aoAcertar = () => {}, regras }) {
  const { nome } = regras;
  const mesas = new Map();
  const usuarios = new Map(); // socket.id -> { chave, nome }

  function nova(canal) {
    const mesa = { canal, fase: 'espera', rodada: randomUUID(), fim: 0, historico: [], apostas: new Map(), timer: null };
    regras.preparar?.(mesa);
    return mesa;
  }
  function agendar(mesa, ms, fn) {
    relogio.clearTimeout(mesa.timer);
    mesa.fim = agora() + ms;
    mesa.timer = relogio.setTimeout(fn, ms);
  }
  const ferramentas = mesa => ({
    agendar: (ms, fn) => agendar(mesa, ms, fn),
    pagar: () => pagar(mesa),
    atualizar: () => atualizar(mesa.canal),
    naCall: () => [...(channels.get(mesa.canal)?.users.keys() || [])],
  });
  const comFichas = mesa => [...mesa.apostas.values()].filter(a => a.fichas.length);

  function fechar(mesa) {
    if (mesa.fase !== 'apostando') return;
    for (const [id, a] of mesa.apostas) if (!a.fichas.length) mesa.apostas.delete(id);
    if (!mesa.apostas.size) return voltarPraEspera(mesa);
    const pessoas = new Set([...mesa.apostas.values()].map(a => a.chave)).size;
    for (const a of mesa.apostas.values()) aoApostar(a.chave, regras.fama, arriscado(mesa, a.fichas), { pessoas });
    regras.fechar(mesa, ferramentas(mesa));
    atualizar(mesa.canal);
  }
  // Soma por casa antes de arredondar: dez fichas de 5 em ×2,3 pagam 115, não 110.
  function ganhoDe(mesa, a) {
    const porAlvo = new Map();
    for (const [alvo, v] of a.fichas) porAlvo.set(alvo, (porAlvo.get(alvo) || 0) + v);
    let total = 0;
    for (const [alvo, v] of porAlvo) total += Math.floor(v * regras.paga(mesa, alvo) / 10);
    return total;
  }
  // Quanto da aposta corre risco de verdade, pra fama (como na roleta): a perda média, na escala em
  // que uma aposta meio a meio conta inteira. Par e ímpar juntos se cobrem e contam quase nada.
  function arriscado(mesa, lista) {
    const apostado = soma(lista);
    let perda = 0;
    for (const [chance, sorteio] of regras.desfechos(mesa)) {
      const m = { ...mesa, ...sorteio };
      perda += chance * Math.max(0, apostado - lista.reduce((t, [alvo, v]) => t + v * regras.paga(m, alvo) / 10, 0));
    }
    return Math.min(apostado, Math.round(perda * 2.25));
  }
  function pagar(mesa) {
    if (['espera', 'apostando', 'resultado'].includes(mesa.fase)) return;
    mesa.fase = 'resultado';
    let lucro = 0;
    for (const a of mesa.apostas.values()) {
      const apostado = soma(a.fichas);
      a.ganho = ganhoDe(mesa, a);
      lucro += apostado - a.ganho;
      if (a.ganho) fichas.mover(a.chave, a.ganho);
      aoAcertar(a.chave, nome, apostado, a.ganho);
    }
    lucroBanca.registrar(nome, lucro);
    mesa.historico = [regras.resumo(mesa), ...mesa.historico].slice(0, regras.historico || 12);
    agendar(mesa, regras.pausaResultado, () => { if (mesa.fase === 'resultado') voltarPraEspera(mesa); });
    atualizar(mesa.canal);
  }
  function voltarPraEspera(mesa) {
    relogio.clearTimeout(mesa.timer);
    Object.assign(mesa, { fase: 'espera', rodada: randomUUID(), fim: 0, timer: null });
    mesa.apostas.clear();
    regras.preparar?.(mesa);
    if (!channels.get(mesa.canal)?.users.size) mesas.delete(mesa.canal);
    atualizar(mesa.canal);
  }
  // Devolve as fichas de alguém (desfazer, limpar ou saiu da call com as apostas abertas).
  function devolver(a, quantas = a.fichas.length) {
    const tiradas = a.fichas.splice(a.fichas.length - quantas, quantas);
    if (tiradas.length) fichas.mover(a.chave, soma(tiradas));
    a.pronto = false;
  }
  // Ninguém mais tem ficha na mesa: a contagem para, e as cotações continuam as mesmas (senão
  // pôr e tirar ficha viraria um jeito de sortear cotação até gostar).
  function talvezEsvaziou(mesa) {
    if (mesa.fase !== 'apostando' || comFichas(mesa).length) return;
    relogio.clearTimeout(mesa.timer);
    Object.assign(mesa, { fase: 'espera', fim: 0, timer: null });
    mesa.apostas.clear();
  }
  function talvezTodosProntos(mesa) {
    const com = comFichas(mesa);
    if (mesa.fase === 'apostando' && com.length && com.every(a => a.pronto)) fechar(mesa);
  }

  function estado(mesa, id) {
    const eu = usuarios.get(id);
    return {
      carteira: eu?.chave ? fichas.resumo(eu.chave, eu.nome) : null,
      lucroBanca: lucroBanca.resumo(nome),
      mesa: mesa ? {
        fase: mesa.fase, rodada: mesa.rodada, restante: mesa.fim ? Math.max(0, mesa.fim - agora()) : null, historico: mesa.historico,
        ...regras.visivel(mesa),
        apostas: [...mesa.apostas.values()].map(a => ({ id: a.id, nome: a.nome, fichas: a.fichas, total: soma(a.fichas),
          pronto: a.pronto, ganho: mesa.fase === 'resultado' ? a.ganho : null })),
      } : null,
    };
  }
  function atualizar(canal) {
    const mesa = mesas.get(canal);
    for (const id of channels.get(canal)?.users.keys() || []) {
      io.sockets.sockets.get(id)?.emit('mesa-' + nome, { canal, ...estado(mesa, id) });
    }
  }

  function sair(canal, id) {
    const mesa = mesas.get(canal);
    if (!mesa) return;
    const a = mesa.apostas.get(id);
    // Com as apostas fechadas a ficha fica (e paga, se ganhar); antes disso volta pra carteira.
    if (a && mesa.fase === 'apostando') {
      devolver(a);
      mesa.apostas.delete(id);
      talvezEsvaziou(mesa);
      talvezTodosProntos(mesa);
    }
    regras.aoSair?.(mesa, id, ferramentas(mesa));
    // Era a última pessoa da call: a mesa parada não precisa ficar na memória.
    const outros = [...(channels.get(canal)?.users.keys() || [])].some(outro => outro !== id);
    if (!outros && mesa.fase === 'espera') mesas.delete(canal);
    else atualizar(canal);
  }

  function conectar(socket, user) {
    const chave = user.accountId ? user.accessId : null;
    socket.on('disconnect', () => usuarios.delete(socket.id));
    // Cada ficha é um clique, então o limite é folgado: só segura programa disparando pedido.
    const pedidos = [];
    socket.on('jogar-' + nome, (pedido, cb) => {
      if (typeof cb !== 'function') return;
      const agoraMs = Date.now();
      while (pedidos.length && agoraMs - pedidos[0] > 3000) pedidos.shift();
      if (pedidos.length >= 60) return cb({ erro: 'Calma, muita coisa seguida.' });
      pedidos.push(agoraMs);
      usuarios.set(socket.id, { chave, nome: user.name });
      const canal = user.channelId;
      if (!canal || canal !== pedido?.canal || !channels.get(canal)?.users.has(socket.id)) return cb({ erro: 'Entre no canal de voz.' });
      let mesa = mesas.get(canal);
      if (!mesa) { mesa = nova(canal); mesas.set(canal, mesa); }
      const { acao } = pedido;
      if (acao === 'ver') return cb(estado(mesa, socket.id));
      if (!chave) return cb({ erro: 'Entre na sua conta pra apostar.' });
      if (pedido.rodada !== mesa.rodada) return cb({ erro: 'A rodada mudou. Confira a mesa.', ...estado(mesa, socket.id) });
      const minha = mesa.apostas.get(socket.id);

      if (acao === 'apostar') {
        const { alvo, valor } = pedido;
        if (!regras.alvoValido(alvo) || !VALORES_FICHA.includes(valor)) return cb({ erro: 'Escolha a ficha e onde apostar.' });
        if (!['espera', 'apostando'].includes(mesa.fase)) return cb({ erro: 'As apostas estão fechadas. Espere a próxima rodada.' });
        if (fichas.pegar(chave, user.name).saldo < valor) return cb({ erro: 'Você não tem coins pra essa ficha.' });
        if ([...mesa.apostas.values()].some(a => a.chave === chave && a.id !== socket.id && a.fichas.length)) return cb({ erro: 'Você já apostou nessa rodada em outra janela.' });
        if (minha && minha.fichas.length >= MAX_FICHAS) return cb({ erro: 'Já tem muita ficha sua na mesa.' });
        let a = minha;
        if (!a) { a = { id: socket.id, chave, nome: user.name, fichas: [], pronto: false, ganho: 0 }; mesa.apostas.set(socket.id, a); }
        fichas.mover(chave, -valor);
        a.fichas.push([alvo, valor]);
        a.pronto = false;
        if (mesa.fase === 'espera') {
          mesa.fase = 'apostando';
          agendar(mesa, regras.tempoApostas, () => fechar(mesa));
        }
      } else if (['desfazer', 'limpar'].includes(acao) && minha?.fichas.length && mesa.fase === 'apostando') {
        devolver(minha, acao === 'desfazer' ? 1 : minha.fichas.length);
        talvezEsvaziou(mesa);
      } else if (acao === 'pronto' && minha?.fichas.length && mesa.fase === 'apostando') {
        minha.pronto = true;
        talvezTodosProntos(mesa);
      } else if (!Object.hasOwn(regras.acoes || {}, acao) || regras.acoes[acao](mesa, socket.id, ferramentas(mesa)) === false) {
        return cb({ erro: 'Essa jogada está indisponível.', ...estado(mesa, socket.id) });
      }
      atualizar(canal);
      cb(estado(mesas.get(canal), socket.id));
    });
  }
  // Virada da temporada ou servidor fechando: a rodada para e as fichas voltam pra carteira.
  function encerrarRodadas() {
    for (const mesa of [...mesas.values()]) {
      if (['espera', 'resultado'].includes(mesa.fase)) continue;
      for (const a of mesa.apostas.values()) devolver(a);
      voltarPraEspera(mesa);
    }
  }
  // Depois de um reset do dono, as mesas abertas mostram o saldo novo.
  function atualizarTodas() { for (const canal of mesas.keys()) atualizar(canal); }
  return { conectar, sair, atualizarTodas, encerrarRodadas };
}
