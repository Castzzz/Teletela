// Comilança (Paraguaios): slot de coleta com modo Espectador ao vivo, Aposta Carona
// (Bet Behind) e Vaquinha/Bolão de compra compartilhada, usando a mesma carteira das mesas.
// O servidor sorteia a jogada inteira (giro pago + giros grátis) com o motor de
// public/comilanca-motor.js, acerta as carteiras atomicamente e transmite os eventos JSON
// para o host e todos os amigos na sala animarem em sincronia.
import { randomInt } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { FichasStore } from './fichas-store.js';
import { criarMotor, precoCompra, COMPRAS } from '../../public/comilanca-motor.js';

export const APOSTAS = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];
export const INTERVALO = 250; // ms entre giros da mesma conta (o giro mais curto, no turbo, anima ~0,4 s)
export const PITY_SECOS = 5;  // após 5 giros normais secos seguidos, o próximo evita giro morto
export const VAQUINHA_EXPIRA_MS = 3 * 60e3;
export const VAQUINHA_CONTAGEM_MS = 3000;
export const REACOES_PERMITIDAS = new Set(['🔥', '🙏', '🤑', '💀', '🤡', '👏']);
// Presente da 6.0: um Bônus de graça por conta (aposta 5, vale 500), uma vez só. Pra dar
// outro no futuro, troque o nome: quem usou o antigo ganha o novo.
export const PRESENTE = { nome: '6.0', modo: 'bonus', aposta: 5 };

const aleatorioSeguro = () => randomInt(2 ** 47) / 2 ** 47;

// Horário bugado (5.2.4, pedido do dono): uma vez por dia (dia de Brasília), a qualquer hora,
// abre uma janela secreta de 10 a 15 min em que toda jogada paga pelo menos 1,5× o que custou.
export const BUGADO = {
  ligado: process.env.TELINHA_BUGADO === '1',
  piso: 1.5,
  minMin: 10,
  maxMin: 15,
  maxCreditos: 12,
  pesoModo: { girar: 1, caca: 1, pipoca: 1, grade: 2, urubu: 2, bonus: 3, super: 6 },
};
const MIN = 60e3, DIA = 24 * 60 * MIN, BRASILIA = -3 * 60 * MIN;
const diaDe = t => Math.floor((t + BRASILIA) / DIA);
const salaRoom = hostChave => `comilanca:sala:${hostChave}`;
const LOBBY_ROOM = 'comilanca:lobby';

export function criarComilanca({
  io = null,
  fichas = new FichasStore(),
  diretorio = '',
  perfilDe = () => null,
  aoMudarFichas = () => {},
  aleatorio = aleatorioSeguro,
  agora = Date.now,
  aoApostar = () => {},
  aoAcertar = () => {},
  bonusDia = { aposta: 0, tem: () => false, usar: () => false }, // comprado com F$ no Seu cassino
  sortearInt = randomInt,
  vaquinhaContagemMs = VAQUINHA_CONTAGEM_MS,
  vaquinhaExpiraMs = VAQUINHA_EXPIRA_MS,
  log = console.log,
} = {}) {
  const motor = criarMotor({ aleatorio });
  const ultimoGiro = new Map(); // chave -> quando girou
  const ultimaReacao = new Map(); // chave -> quando reagiu
  // chave -> { aposta, n }: giros normais seguidos com prêmio 0 NA MESMA aposta.
  const secosSeguidos = new Map();
  // Salas ativas: hostChave -> estado da sala
  const salas = new Map();
  // Quem fechou a sala continua fechado ao sair e voltar (ou se a internet cair).
  const privadas = new Set();
  // Qual sala cada socket está assistindo: socket.id -> hostChave
  const assistindoPorSocket = new Map();
  // Sockets ativos por conta (pra notificar carteira individual)
  const socketsPorChave = new Map(); // chave -> Set<socket>

  const arquivo = diretorio ? path.join(diretorio, 'comilanca.json') : null;
  let usaram = new Set();
  let feitos = new Set();
  let bugado = null;
  let vaquinhaSeq = 1;

  if (arquivo && fs.existsSync(arquivo)) {
    const d = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
    if (d?.presente === PRESENTE.nome && Array.isArray(d.usaram)) usaram = new Set(d.usaram);
    if (Array.isArray(d?.feitos)) feitos = new Set(d.feitos);
    if (Number.isInteger(d?.bugado?.dia)) bugado = d.bugado;
    // Recuperação de crash: devolve automaticamente qualquer escrow de vaquinha que ficou aberto.
    if (Array.isArray(d?.vaquinhasAbertas) && d.vaquinhasAbertas.length) {
      let devolvidos = 0;
      for (const v of d.vaquinhasAbertas) {
        for (const c of v?.cotas || []) {
          if (c?.chave && Number.isInteger(c.valor) && c.valor > 0) {
            fichas.pegar(c.chave, c.nome || '');
            fichas.mover(c.chave, c.valor);
            devolvidos += c.valor;
          }
        }
      }
      if (devolvidos > 0) log(`💰 Paraguaios: estornados ${devolvidos} coins de vaquinha(s) aberta(s) antes do reinício.`);
      gravar();
    }
  }

  function serializarVaquinhasAbertas() {
    const lista = [];
    for (const sala of salas.values()) {
      if (sala.vaquinha && !sala.vaquinha.disparada) {
        lista.push({
          hostChave: sala.hostChave,
          modo: sala.vaquinha.modo,
          aposta: sala.vaquinha.aposta,
          cotas: [...sala.vaquinha.cotas.values()].map(c => ({ chave: c.chave, nome: c.nome, valor: c.valor })),
        });
      }
    }
    return lista;
  }

  function gravar() {
    if (!arquivo) return;
    const tmp = arquivo + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({
      version: 1,
      presente: PRESENTE.nome,
      usaram: [...usaram],
      feitos: [...feitos],
      bugado,
      vaquinhasAbertas: serializarVaquinhasAbertas(),
    }), { mode: 0o600 });
    fs.renameSync(tmp, arquivo);
  }

  function emHorarioBugado(t) {
    const dia = diaDe(t);
    if (bugado?.dia !== dia) {
      const dura = sortearInt(BUGADO.minMin, BUGADO.maxMin + 1) * MIN;
      const comeco = dia * DIA - BRASILIA;
      const inicio = comeco + sortearInt(0, (DIA - dura) / MIN + 1) * MIN;
      bugado = { dia, inicio, fim: inicio + dura, usos: {} };
      gravar();
      const hora = ms => new Date(ms).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
      log(`🐛 Paraguaios: horário bugado de hoje ${hora(bugado.inicio)}–${hora(bugado.fim)} (Brasília)`);
    }
    return t >= bugado.inicio && t < bugado.fim;
  }

  function emitirParaConta(chave, evento, dados) {
    const set = socketsPorChave.get(chave);
    if (!set) return;
    for (const s of set) s.emit(evento, dados);
  }

  function resumoVaquinha(v) {
    if (!v) return null;
    let arrecadado = 0;
    const cotas = [];
    for (const c of v.cotas.values()) {
      arrecadado += c.valor;
      cotas.push({
        chave: c.chave,
        nome: c.nome,
        cor: c.cor,
        avatarV: c.avatarV || 0,
        valor: c.valor,
        pct: Math.round((c.valor / v.custoTotal) * 1000) / 10,
      });
    }
    cotas.sort((a, b) => b.valor - a.valor);
    return {
      id: v.id,
      modo: v.modo,
      aposta: v.aposta,
      custoTotal: v.custoTotal,
      arrecadado,
      faltam: Math.max(0, v.custoTotal - arrecadado),
      disparando: Boolean(v.disparando),
      expiraEm: v.expiraEm,
      cotas,
    };
  }

  function resumoSala(sala) {
    if (!sala) return null;
    const espectadores = [...sala.espectadores.values()].map(e => ({
      chave: e.chave,
      nome: e.nome,
      cor: e.cor,
      avatarV: e.avatarV || 0,
      carona: e.carona?.ativo ? {
        ativo: true,
        aposta: e.carona.aposta,
        acompanharCompras: Boolean(e.carona.acompanharCompras),
        girosRestantes: e.carona.girosRestantes ?? null,
      } : null,
    }));
    return {
      hostChave: sala.hostChave,
      nome: sala.nome,
      cor: sala.cor,
      avatarV: sala.avatarV || 0,
      avatarCrop: sala.avatarCrop || null,
      privada: Boolean(sala.privada),
      aposta: sala.aposta,
      turbo: Boolean(sala.turbo),
      emGiro: Boolean(sala.emGiro),
      ultimoModo: sala.ultimoModo || 'girar',
      jogadaSeq: sala.jogadaSeq,
      espectadores,
      qtdEspectadores: espectadores.length,
      qtdCaronas: espectadores.filter(e => e.carona?.ativo).length,
      vaquinha: resumoVaquinha(sala.vaquinha),
    };
  }

  function listarSalasAbertas() {
    const out = [];
    for (const sala of salas.values()) {
      if (sala.privada) continue;
      out.push({
        hostChave: sala.hostChave,
        nome: sala.nome,
        cor: sala.cor,
        avatarV: sala.avatarV || 0,
        avatarCrop: sala.avatarCrop || null,
        aposta: sala.aposta,
        emGiro: Boolean(sala.emGiro),
        ultimoModo: sala.ultimoModo || 'girar',
        qtdEspectadores: sala.espectadores.size,
        qtdCaronas: [...sala.espectadores.values()].filter(e => e.carona?.ativo).length,
        temVaquinha: Boolean(sala.vaquinha && !sala.vaquinha.disparando),
        vaquinha: sala.vaquinha ? {
          modo: sala.vaquinha.modo,
          aposta: sala.vaquinha.aposta,
          custoTotal: sala.vaquinha.custoTotal,
          arrecadado: [...sala.vaquinha.cotas.values()].reduce((s, c) => s + c.valor, 0),
        } : null,
      });
    }
    out.sort((a, b) => (Number(b.temVaquinha) - Number(a.temVaquinha)) || (b.qtdEspectadores - a.qtdEspectadores) || a.nome.localeCompare(b.nome));
    return out;
  }

  function emitirLobby() {
    if (!io) return;
    io.to(LOBBY_ROOM).emit('comilanca:salas', { salas: listarSalasAbertas() });
  }

  function emitirSala(sala) {
    if (!io || !sala) return;
    io.to(salaRoom(sala.hostChave)).emit('comilanca:sala', resumoSala(sala));
    emitirLobby();
  }

  function garantirSala(chave, user, socket) {
    let sala = salas.get(chave);
    const p = perfilDe(chave) || {};
    if (!sala) {
      sala = {
        hostChave: chave,
        nome: user.name || 'Jogador',
        cor: p.cor || user.color || '#f5c542',
        avatarV: p.avatarV || 0,
        avatarCrop: p.avatarCrop || null,
        privada: privadas.has(chave),
        aposta: 10,
        turbo: false,
        emGiro: false,
        timerGiro: null,
        ultimoModo: 'girar',
        jogadaSeq: 0,
        espectadores: new Map(),
        vaquinha: null,
        socketHostId: socket?.id || null,
      };
      salas.set(chave, sala);
    } else {
      sala.nome = user.name || sala.nome;
      if (p.cor) sala.cor = p.cor;
      if (p.avatarV != null) sala.avatarV = p.avatarV;
      if (p.avatarCrop !== undefined) sala.avatarCrop = p.avatarCrop;
      if (socket) sala.socketHostId = socket.id;
    }
    socket?.join?.(salaRoom(chave));
    return sala;
  }

  function estornarVaquinha(sala, motivo = 'Vaquinha cancelada. Todas as cotas foram devolvidas.') {
    const v = sala?.vaquinha;
    if (!v || v.disparada) return false;
    clearTimeout(v.timerExpira);
    clearTimeout(v.timerDisparo);
    sala.vaquinha = null;
    for (const c of v.cotas.values()) {
      if (c.valor > 0) {
        fichas.pegar(c.chave, c.nome);
        fichas.mover(c.chave, c.valor);
        emitirParaConta(c.chave, 'comilanca:carteira', { carteira: fichas.resumo(c.chave, c.nome) });
      }
    }
    gravar();
    aoMudarFichas();
    if (io) io.to(salaRoom(sala.hostChave)).emit('comilanca:vaquinha-cancelada', { hostChave: sala.hostChave, motivo });
    emitirSala(sala);
    return true;
  }

  function sairDaSala(socket, chave) {
    const hostChave = assistindoPorSocket.get(socket.id);
    if (!hostChave) return;
    assistindoPorSocket.delete(socket.id);
    socket.leave?.(salaRoom(hostChave));
    const sala = salas.get(hostChave);
    if (!sala) return;
    const esp = sala.espectadores.get(chave);
    if (esp && esp.socketId === socket.id) {
      sala.espectadores.delete(chave);
      // Se o espectador tinha cota na vaquinha aberta (ainda não disparando), estorna a cota dele.
      if (sala.vaquinha && !sala.vaquinha.disparando && sala.vaquinha.cotas.has(chave)) {
        const cota = sala.vaquinha.cotas.get(chave);
        sala.vaquinha.cotas.delete(chave);
        fichas.pegar(chave, cota.nome);
        fichas.mover(chave, cota.valor);
        gravar();
        aoMudarFichas();
        emitirParaConta(chave, 'comilanca:carteira', { carteira: fichas.resumo(chave, cota.nome) });
      }
      emitirSala(sala);
    }
  }

  function encerrarSalaHost(hostChave, motivo = 'O amigo saiu dos Paraguaios.') {
    const sala = salas.get(hostChave);
    if (!sala) return;
    clearTimeout(sala.timerGiro);
    if (sala.vaquinha && !sala.vaquinha.disparada) estornarVaquinha(sala, motivo);
    if (io) io.to(salaRoom(hostChave)).emit('comilanca:sala-fechada', { hostChave, motivo });
    for (const [sid, h] of [...assistindoPorSocket.entries()]) {
      if (h === hostChave) assistindoPorSocket.delete(sid);
    }
    io?.in?.(salaRoom(hostChave)).socketsLeave?.(salaRoom(hostChave)); // senão continuariam ouvindo a próxima sala dele
    salas.delete(hostChave);
    emitirLobby();
  }

  function dispararVaquinha(sala) {
    const v = sala?.vaquinha;
    if (!v || v.disparada) return;
    v.disparada = true;
    clearTimeout(v.timerExpira);
    clearTimeout(v.timerDisparo);
    sala.vaquinha = null;

    const jogada = motor.jogar(v.aposta, v.modo, { semMorto: false });
    const premioTotal = Math.round(jogada.total);
    const cotasLista = [...v.cotas.values()].sort((a, b) => (b.valor - a.valor) || (a.chave === sala.hostChave ? -1 : 1));
    let distribuido = 0;
    const racha = cotasLista.map(c => {
      const parte = Math.floor((premioTotal * c.valor) / v.custoTotal);
      distribuido += parte;
      return { chave: c.chave, nome: c.nome, cor: c.cor, cota: c.valor, pct: Math.round((c.valor / v.custoTotal) * 1000) / 10, premio: parte };
    });
    // Eventual resto de arredondamento vai pro maior cotista (ou host em empate) — zero coins perdidos.
    const resto = premioTotal - distribuido;
    if (resto > 0 && racha.length) racha[0].premio += resto;

    const carteiras = {};
    for (const item of racha) {
      fichas.pegar(item.chave, item.nome);
      if (item.premio > 0) fichas.mover(item.chave, item.premio);
      aoApostar(item.chave, 'caca', item.cota);
      aoAcertar(item.chave, 'comilanca', item.cota, item.premio);
      carteiras[item.chave] = fichas.resumo(item.chave, item.nome);
    }
    gravar();

    sala.jogadaSeq++;
    sala.emGiro = true;
    sala.ultimoModo = v.modo;
    clearTimeout(sala.timerGiro);
    sala.timerGiro = setTimeout(() => { sala.emGiro = false; emitirSala(sala); }, 120e3);
    sala.timerGiro.unref?.();

    const iniciouEm = agora();
    const payloadBase = {
      hostChave: sala.hostChave,
      hostNome: sala.nome,
      jogadaSeq: sala.jogadaSeq,
      iniciouEm,
      autoHost: false,
      modo: v.modo,
      apostaHost: v.aposta,
      custoHost: v.custoTotal,
      turbo: Boolean(sala.turbo),
      premioHost: premioTotal,
      vaquinha: true,
      racha,
      jogada: {
        base: { eventos: jogada.base.eventos },
        bonus: jogada.bonus.map(r => ({ eventos: r.eventos, ...(r.saideira ? { saideira: true } : {}) })),
        fator: jogada.fator,
        modo: v.modo,
      },
    };
    sala.ultimaJogada = payloadBase;
    if (io) io.to(salaRoom(sala.hostChave)).emit('comilanca:jogada', payloadBase);
    aoMudarFichas(); // depois da jogada: o app já prendeu o prêmio e o saldo novo não entrega o final
    for (const item of racha) {
      emitirParaConta(item.chave, 'comilanca:carteira-pos-giro', {
        jogadaSeq: sala.jogadaSeq,
        premio: item.premio,
        custo: item.cota,
        carteira: carteiras[item.chave],
      });
    }
    emitirSala(sala);
  }

  function conectar(socket, user) {
    const chave = user.accountId ? user.accessId : null;
    if (chave) {
      if (!socketsPorChave.has(chave)) socketsPorChave.set(chave, new Set());
      socketsPorChave.get(chave).add(socket);
    }

    socket.on('disconnect', () => {
      if (chave) {
        sairDaSala(socket, chave);
        const set = socketsPorChave.get(chave);
        if (set) {
          set.delete(socket);
          if (!set.size) socketsPorChave.delete(chave);
        }
        const sala = salas.get(chave);
        if (sala && sala.socketHostId === socket.id) {
          encerrarSalaHost(chave, `${sala.nome} desconectou dos Paraguaios.`);
        }
      }
    });

    socket.on('comilanca', (pedido, cb) => {
      if (typeof cb !== 'function') return;
      if (!chave) return cb({ erro: 'Entre na sua conta pra jogar.' });
      const carteira = () => fichas.resumo(chave, user.name);
      const acao = pedido?.acao;
      // Bônus grátis guardado: primeiro o presente da versão, depois o bônus do dia
      const guardado = () => {
        const doDia = usaram.has(chave) && bonusDia.tem(chave);
        return { presente: !usaram.has(chave) || doDia, presenteDia: doDia, presenteAposta: doDia ? bonusDia.aposta : PRESENTE.aposta };
      };

      if (acao === 'ver') {
        const sala = garantirSala(chave, user, socket);
        socket.join?.(LOBBY_ROOM);
        emitirLobby();
        return cb({
          carteira: carteira(),
          ...guardado(),
          minhaChave: chave,
          sala: resumoSala(sala),
          salas: listarSalasAbertas(),
        });
      }

      if (acao === 'sair-jogo') {
        socket.leave?.(LOBBY_ROOM);
        sairDaSala(socket, chave);
        const sala = salas.get(chave);
        if (sala && sala.socketHostId === socket.id) {
          encerrarSalaHost(chave, `${sala.nome} saiu dos Paraguaios.`);
        }
        return cb({ ok: true });
      }

      if (acao === 'listar-salas') {
        socket.join?.(LOBBY_ROOM);
        return cb({ salas: listarSalasAbertas() });
      }

      if (acao === 'sala-config') {
        const sala = garantirSala(chave, user, socket);
        if (typeof pedido.privada === 'boolean') {
          sala.privada = pedido.privada;
          if (sala.privada) privadas.add(chave); else privadas.delete(chave);
          if (sala.privada && sala.espectadores.size) {
            if (sala.vaquinha && !sala.vaquinha.disparada) estornarVaquinha(sala, 'O host deixou a sala privada.');
            if (io) {
              for (const esp of sala.espectadores.values()) {
                emitirParaConta(esp.chave, 'comilanca:sala-fechada', { hostChave: chave, motivo: `${sala.nome} deixou a sala privada.` });
              }
            }
            for (const [sid, h] of [...assistindoPorSocket.entries()]) {
              if (h !== chave) continue;
              assistindoPorSocket.delete(sid);
              io?.in?.(sid).socketsLeave?.(salaRoom(chave));
            }
            sala.espectadores.clear();
          }
        }
        if (APOSTAS.includes(pedido.aposta)) sala.aposta = pedido.aposta;
        if (typeof pedido.turbo === 'boolean') sala.turbo = pedido.turbo;
        emitirSala(sala);
        return cb({ ok: true, sala: resumoSala(sala) });
      }

      if (acao === 'entrar-sala') {
        const hostChave = pedido?.hostChave;
        if (!hostChave || hostChave === chave) return cb({ erro: 'Escolha a sala de um amigo.' });
        const sala = salas.get(hostChave);
        if (!sala || sala.privada) return cb({ erro: 'Essa sala não está disponível.' });
        // Se estava em outra sala ou tinha sua própria sala aberta com vaquinha, sai antes.
        sairDaSala(socket, chave);
        const minhaSala = salas.get(chave);
        if (minhaSala && minhaSala.socketHostId === socket.id) {
          encerrarSalaHost(chave, `${minhaSala.nome} foi assistir outro amigo.`);
        }
        const p = perfilDe(chave) || {};
        sala.espectadores.set(chave, {
          chave,
          nome: user.name || 'Amigo',
          cor: p.cor || user.color || '#2ce8f5',
          avatarV: p.avatarV || 0,
          socketId: socket.id,
          carona: null,
        });
        assistindoPorSocket.set(socket.id, hostChave);
        socket.join?.(salaRoom(hostChave));
        emitirSala(sala);
        return cb({
          ok: true,
          minhaChave: chave,
          sala: resumoSala(sala),
          agoraServidor: agora(),
          ...(sala.emGiro && sala.ultimaJogada ? { ultimaJogada: sala.ultimaJogada } : {}),
        });
      }

      if (acao === 'sair-sala') {
        sairDaSala(socket, chave);
        const sala = garantirSala(chave, user, socket);
        emitirLobby();
        return cb({ ok: true, minhaChave: chave, sala: resumoSala(sala), salas: listarSalasAbertas() });
      }

      if (acao === 'reagir') {
        const emoji = String(pedido?.emoji || '');
        if (!REACOES_PERMITIDAS.has(emoji)) return cb({ erro: 'Reação inválida.' });
        const t = agora();
        if (t - (ultimaReacao.get(chave) || 0) < 900) return cb({ erro: 'Calma na torcida!' });
        ultimaReacao.set(chave, t);
        const hostChave = assistindoPorSocket.get(socket.id) || (salas.has(chave) ? chave : null);
        if (!hostChave || !salas.has(hostChave)) return cb({ erro: 'Você não está numa sala.' });
        if (io) io.to(salaRoom(hostChave)).emit('comilanca:reacao', { hostChave, emoji, nome: user.name || 'Amigo', chave });
        return cb({ ok: true });
      }

      if (acao === 'pular-vitoria') {
        const sala = salas.get(chave);
        if (!sala) return cb({ ok: false });
        const seq = Number(pedido?.jogadaSeq || sala.jogadaSeq);
        if (io) io.to(salaRoom(chave)).emit('comilanca:pular', { hostChave: chave, jogadaSeq: seq });
        return cb({ ok: true });
      }

      if (acao === 'fim-jogada') {
        const sala = salas.get(chave);
        if (sala && (!pedido?.jogadaSeq || pedido.jogadaSeq >= sala.jogadaSeq)) {
          clearTimeout(sala.timerGiro);
          sala.emGiro = false;
          sala.ultimaJogada = null;
          if (io && sala.espectadores.size) {
            io.to(salaRoom(chave)).except(socket.id).emit('comilanca:fim-jogada', { hostChave: chave, jogadaSeq: pedido?.jogadaSeq || sala.jogadaSeq });
          }
          emitirSala(sala);
        }
        return cb({ ok: true });
      }

      // ---- Fase 2: Carona (Bet Behind) ----
      if (acao === 'carona') {
        const hostChave = assistindoPorSocket.get(socket.id);
        const sala = hostChave ? salas.get(hostChave) : null;
        const esp = sala?.espectadores.get(chave);
        if (!sala || !esp) return cb({ erro: 'Entre na sala de um amigo antes de pegar carona.' });
        const ativo = Boolean(pedido?.ativo);
        if (!ativo) {
          esp.carona = null;
          emitirSala(sala);
          return cb({ ok: true, carona: null });
        }
        const ap = APOSTAS.includes(pedido.aposta) ? pedido.aposta : sala.aposta;
        const acompanharCompras = Boolean(pedido.acompanharCompras);
        const giros = Number.isInteger(pedido.girosRestantes) && pedido.girosRestantes > 0 ? Math.min(100, pedido.girosRestantes) : null;
        if (fichas.pegar(chave, user.name).saldo < ap) {
          return cb({ erro: 'Você não tem coins pra essa aposta na carona.', carteira: carteira() });
        }
        // Giros secos que ELE pagou nesta aposta: só com eles o giro garantido vale pra carona.
        const secos = esp.carona?.aposta === ap ? esp.carona.secos : 0;
        esp.carona = { ativo: true, aposta: ap, acompanharCompras, girosRestantes: giros, secos };
        emitirSala(sala);
        return cb({ ok: true, carona: esp.carona });
      }

      // ---- Fase 3: Vaquinha / Bolão de Compra ----
      if (acao === 'vaquinha-abrir') {
        const sala = garantirSala(chave, user, socket);
        if (sala.privada) return cb({ erro: 'Abra a sala antes de criar uma vaquinha.' });
        if (sala.emGiro) return cb({ erro: 'Espere o giro atual terminar.' });
        if (sala.vaquinha) return cb({ erro: 'Já existe uma vaquinha aberta nesta sala.' });
        const modo = pedido?.modo;
        const ap = pedido?.aposta;
        if (!Object.hasOwn(COMPRAS, modo ?? '') || !APOSTAS.includes(ap)) return cb({ erro: 'Escolha o modo e a aposta da vaquinha.' });
        const custoTotal = precoCompra(modo, ap);
        const inicial = Number.isInteger(pedido?.valorInicial) ? pedido.valorInicial : 0;
        if (inicial < 0 || inicial > custoTotal || (inicial > 0 && inicial % 5 !== 0)) {
          return cb({ erro: 'Cota inicial inválida (use múltiplos de 5).' });
        }
        if (inicial > 0 && fichas.pegar(chave, user.name).saldo < inicial) {
          return cb({ erro: 'Coins insuficientes para a sua cota inicial.', carteira: carteira() });
        }
        const t = agora();
        const v = {
          id: vaquinhaSeq++,
          modo,
          aposta: ap,
          custoTotal,
          abertaEm: t,
          expiraEm: t + vaquinhaExpiraMs,
          disparando: false,
          disparada: false,
          cotas: new Map(),
          timerExpira: null,
          timerDisparo: null,
        };
        if (inicial > 0) {
          fichas.mover(chave, -inicial);
          v.cotas.set(chave, { chave, nome: sala.nome, cor: sala.cor, avatarV: sala.avatarV || 0, valor: inicial });
          aoMudarFichas();
        }
        v.timerExpira = setTimeout(() => {
          if (sala.vaquinha === v && !v.disparando) {
            estornarVaquinha(sala, 'A vaquinha expirou sem completar 100%. Cotas devolvidas!');
          }
        }, vaquinhaExpiraMs);
        v.timerExpira.unref?.();
        sala.vaquinha = v;
        gravar();
        emitirSala(sala);
        if (inicial === custoTotal) {
          iniciarContagemVaquinha(sala);
        }
        return cb({ ok: true, vaquinha: resumoVaquinha(v), sala: resumoSala(sala), carteira: carteira() });
      }

      if (acao === 'vaquinha-contribuir') {
        const hostChave = pedido?.hostChave || assistindoPorSocket.get(socket.id) || chave;
        const sala = salas.get(hostChave);
        const v = sala?.vaquinha;
        if (!sala || !v) return cb({ erro: 'Não há vaquinha aberta nesta sala.' });
        if (hostChave !== chave && !sala.espectadores.has(chave)) return cb({ erro: 'Entre na sala para participar da vaquinha.' });
        if (v.disparando || v.disparada) return cb({ erro: 'A vaquinha já completou e está disparando!' });
        const arrecadado = [...v.cotas.values()].reduce((s, c) => s + c.valor, 0);
        const faltam = v.custoTotal - arrecadado;
        const valor = Math.min(faltam, Math.floor(Number(pedido?.valor) || 0));
        if (!(valor >= 5) || (valor !== faltam && valor % 5 !== 0)) return cb({ erro: 'Escolha um valor válido (múltiplo de 5).' });
        if (fichas.pegar(chave, user.name).saldo < valor) return cb({ erro: 'Coins insuficientes para essa cota.', carteira: carteira() });
        fichas.mover(chave, -valor);
        const p = perfilDe(chave) || {};
        const prev = v.cotas.get(chave);
        v.cotas.set(chave, {
          chave,
          nome: user.name || prev?.nome || 'Amigo',
          cor: p.cor || user.color || prev?.cor || '#2ce8f5',
          avatarV: p.avatarV || prev?.avatarV || 0,
          valor: (prev?.valor || 0) + valor,
        });
        gravar();
        aoMudarFichas();
        emitirSala(sala);
        const novoArrecadado = arrecadado + valor;
        if (novoArrecadado >= v.custoTotal) {
          iniciarContagemVaquinha(sala);
        }
        return cb({ ok: true, vaquinha: resumoVaquinha(v), sala: resumoSala(sala), carteira: carteira() });
      }

      if (acao === 'vaquinha-sair') {
        const hostChave = pedido?.hostChave || assistindoPorSocket.get(socket.id) || chave;
        const sala = salas.get(hostChave);
        const v = sala?.vaquinha;
        if (!sala || !v || v.disparando || v.disparada) return cb({ erro: 'Não dá pra retirar a cota agora.' });
        const cota = v.cotas.get(chave);
        if (!cota) return cb({ erro: 'Você não colocou coins nessa vaquinha.' });
        v.cotas.delete(chave);
        fichas.pegar(chave, cota.nome);
        fichas.mover(chave, cota.valor);
        gravar();
        aoMudarFichas();
        emitirSala(sala);
        return cb({ ok: true, devolvido: cota.valor, vaquinha: resumoVaquinha(v), sala: resumoSala(sala), carteira: carteira() });
      }

      if (acao === 'vaquinha-cancelar') {
        const sala = salas.get(chave);
        if (!sala?.vaquinha) return cb({ erro: 'Não há vaquinha aberta.' });
        if (sala.vaquinha.disparando) return cb({ erro: 'A vaquinha já está disparando!' });
        estornarVaquinha(sala, `${sala.nome} cancelou a vaquinha. Cotas devolvidas!`);
        return cb({ ok: true, sala: resumoSala(sala), carteira: carteira() });
      }

      // ---- Giros individuais / Host (com broadcast + Caronas) ----
      if (acao === 'presente') {
        const brinde = guardado(), aposta = brinde.presenteAposta;
        if (!brinde.presente) return cb({ erro: 'Você já abriu o seu presente.', ...brinde });
        const t = agora();
        if (t - (ultimoGiro.get(chave) || 0) < INTERVALO) return cb({ erro: 'Calma, a turma ainda está comendo.' });
        ultimoGiro.set(chave, t);
        if (brinde.presenteDia) bonusDia.usar(chave);
        else { usaram.add(chave); gravar(); }
        const jogada = motor.jogar(aposta, PRESENTE.modo);
        const premio = Math.round(jogada.total);
        fichas.pegar(chave, user.name);
        fichas.mover(chave, premio);
        if (!brinde.presenteDia) aoAcertar(chave, 'comilanca', 0, premio); // o do dia é produção, não sorte
        aoMudarFichas();
        const jogadaObj = { base: { eventos: jogada.base.eventos }, bonus: jogada.bonus.map(r => ({ eventos: r.eventos, ...(r.saideira ? { saideira: true } : {}) })), fator: jogada.fator, modo: PRESENTE.modo };
        const sala = salas.get(chave);
        if (sala) {
          sala.jogadaSeq++;
          sala.emGiro = true;
          sala.ultimoModo = PRESENTE.modo;
          clearTimeout(sala.timerGiro);
          sala.timerGiro = setTimeout(() => { sala.emGiro = false; emitirSala(sala); }, 120e3);
          sala.timerGiro.unref?.();
          if (io && sala.espectadores.size) {
            io.to(salaRoom(chave)).except(socket.id).emit('comilanca:jogada', {
              hostChave: chave, hostNome: sala.nome, jogadaSeq: sala.jogadaSeq, modo: PRESENTE.modo,
              apostaHost: aposta, custoHost: 0, turbo: Boolean(sala.turbo), premioHost: premio, jogada: jogadaObj,
            });
          }
          emitirSala(sala);
        }
        return cb({ carteira: carteira(), premio, ...guardado(), jogadaSeq: sala?.jogadaSeq || 0, jogada: jogadaObj });
      }

      const modo = acao === 'comprar-bonus' ? 'bonus' : acao === 'comprar' ? pedido.modo : acao === 'girar' ? 'girar' : null;
      if (modo !== 'girar' && !Object.hasOwn(COMPRAS, modo ?? '')) return cb({ erro: 'Ação desconhecida.' });
      const aposta = pedido.aposta;
      if (!APOSTAS.includes(aposta)) return cb({ erro: 'Escolha a aposta.' });
      const custo = modo === 'girar' ? aposta : precoCompra(modo, aposta);
      const t = agora();
      if (t - (ultimoGiro.get(chave) || 0) < INTERVALO) return cb({ erro: 'Calma, a turma ainda está comendo.' });
      if (fichas.pegar(chave, user.name).saldo < custo) return cb({ erro: 'Você não tem coins pra essa aposta.', carteira: carteira() });

      const sala = salas.get(chave);
      if (sala?.vaquinha?.disparando) return cb({ erro: 'Aguarde a vaquinha disparar!' });
      if (sala) {
        sala.aposta = aposta;
        if (typeof pedido.turbo === 'boolean') sala.turbo = pedido.turbo;
      }

      // Caronas elegíveis neste giro
      const caronasAtivos = sala
        ? [...sala.espectadores.values()].filter(e => e.carona?.ativo && (modo === 'girar' || e.carona.acompanharCompras))
        : [];
      // O giro garantido devolve uns 325%: entrar de carona só nele seria coin de graça. Ele espera
      // até todo carona que vai pagar este giro também ter pago os secos antes dele.
      const caronaSemSecos = modo === 'girar' && caronasAtivos.some(e => e.carona.secos < PITY_SECOS && fichas.pegar(e.chave, e.nome).saldo >= e.carona.aposta);

      ultimoGiro.set(chave, t);
      const secos = secosSeguidos.get(chave)?.aposta === aposta ? secosSeguidos.get(chave).n : 0;
      const semMorto = modo === 'girar' && secos >= PITY_SECOS && !caronaSemSecos;
      const jogada = motor.jogar(aposta, modo, { semMorto });
      let premio = Math.round(jogada.total);
      if (modo === 'girar') {
        secosSeguidos.set(chave, { aposta, n: premio === 0 ? secos + 1 : 0 });
      }

      // Horário bugado (apenas individual do host; não multiplica para caronas)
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
      aoApostar(chave, 'caca', custo);
      aoAcertar(chave, 'comilanca', custo, premio);

      // Processa caronas atomicamente na mesma jogada (mesmo multiplicador M = jogada.total / aposta)
      const multReal = jogada.total / aposta;
      const caronasRes = {};
      for (const esp of caronasAtivos) {
        const apC = esp.carona.aposta;
        const custoC = modo === 'girar' ? apC : precoCompra(modo, apC);
        if (fichas.pegar(esp.chave, esp.nome).saldo < custoC) {
          esp.carona = null;
          caronasRes[esp.chave] = { saiuSemSaldo: true, aposta: apC, custo: 0, premio: 0 };
          continue;
        }
        const premioC = Math.round(multReal * apC);
        if (modo === 'girar') esp.carona.secos = premioC === 0 ? esp.carona.secos + 1 : 0;
        fichas.mover(esp.chave, premioC - custoC);
        aoApostar(esp.chave, 'caca', custoC);
        aoAcertar(esp.chave, 'comilanca', custoC, premioC);
        if (esp.carona.girosRestantes != null) {
          esp.carona.girosRestantes--;
          if (esp.carona.girosRestantes <= 0) esp.carona = null;
        }
        caronasRes[esp.chave] = {
          aposta: apC,
          custo: custoC,
          premio: premioC,
          girosRestantes: esp.carona?.girosRestantes ?? null,
          ativo: Boolean(esp.carona?.ativo),
        };
      }

      const jogadaObj = {
        base: { eventos: jogada.base.eventos },
        bonus: jogada.bonus.map(r => ({ eventos: r.eventos, ...(r.saideira ? { saideira: true } : {}) })),
        fator: jogada.fator,
        modo,
        ...(falha ? { falha } : {}),
      };

      if (sala) {
        sala.jogadaSeq++;
        sala.emGiro = true;
        sala.ultimoModo = modo;
        const iniciouEm = agora();
        clearTimeout(sala.timerGiro);
        sala.timerGiro = setTimeout(() => { sala.emGiro = false; sala.ultimaJogada = null; emitirSala(sala); }, 120e3);
        sala.timerGiro.unref?.();
        const payloadSala = {
          hostChave: chave,
          hostNome: sala.nome,
          jogadaSeq: sala.jogadaSeq,
          iniciouEm,
          autoHost: Boolean(pedido?.auto),
          modo,
          apostaHost: aposta,
          custoHost: custo,
          turbo: Boolean(sala.turbo),
          premioHost: premio,
          caronas: caronasRes,
          jogada: jogadaObj,
        };
        sala.ultimaJogada = payloadSala;
        if (io && sala.espectadores.size) {
          io.to(salaRoom(chave)).except(socket.id).emit('comilanca:jogada', payloadSala);
          for (const [chaveC, resC] of Object.entries(caronasRes)) {
            if (!resC.saiuSemSaldo) {
              emitirParaConta(chaveC, 'comilanca:carteira-pos-giro', {
                jogadaSeq: sala.jogadaSeq,
                premio: resC.premio,
                custo: resC.custo,
                carteira: fichas.resumo(chaveC, sala.espectadores.get(chaveC)?.nome || ''),
              });
            }
          }
        }
        emitirSala(sala);
      }
      aoMudarFichas(); // depois da jogada (ver dispararVaquinha)

      cb({
        carteira: carteira(),
        premio,
        jogadaSeq: sala?.jogadaSeq || 0,
        caronas: Object.keys(caronasRes).length ? caronasRes : undefined,
        jogada: jogadaObj,
      });
    });
  }

  function iniciarContagemVaquinha(sala) {
    const v = sala?.vaquinha;
    if (!v || v.disparando || v.disparada) return;
    v.disparando = true;
    clearTimeout(v.timerExpira);
    const segs = Math.max(1, Math.round(vaquinhaContagemMs / 1000));
    if (io) {
      io.to(salaRoom(sala.hostChave)).emit('comilanca:vaquinha-contagem', {
        hostChave: sala.hostChave,
        segundos: segs,
        vaquinha: resumoVaquinha(v),
      });
    }
    emitirSala(sala);
    v.timerDisparo = setTimeout(() => dispararVaquinha(sala), vaquinhaContagemMs);
  }

  function umaVez(nome, fn) {
    if (feitos.has(nome)) return false;
    feitos.add(nome); gravar();
    fn();
    return true;
  }

  return {
    conectar,
    umaVez,
    encerrarVaquinhas: () => { for (const sala of salas.values()) estornarVaquinha(sala, 'A temporada virou. Cotas devolvidas!'); },
    usaramPresente: () => [...usaram],
    renovarPresente: () => { usaram.clear(); gravar(); }, // a temporada recomeçou
    horarioBugado: t => (emHorarioBugado(t), { ...bugado }),
    salasAtivas: () => listarSalasAbertas(),
    estadoSala: hostChave => resumoSala(salas.get(hostChave)),
  };
}
