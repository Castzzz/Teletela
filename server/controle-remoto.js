// Passar o controle: quem transmite deixa até 4 pessoas jogarem pelo PC dela ao mesmo tempo
// (1 com teclado/mouse + até 4 controles virtuais de Xbox). O servidor só apresenta os PCs
// (pedido, resposta e sinal WebRTC); vídeo e comandos vão direto P2P ou pelo repasse do SFU.
import { createHmac, randomBytes } from 'node:crypto';

const PEDIDO_MS = 30000;
const MOTIVOS = ['nao', 'sistema', 'ocupado', 'erro'];

export function createControleRemoto({ io, permits, live, limit, segredo = '', porta = 50000, agora = Date.now, maxJogadores = 4 }) {
  const sessoes = new Map(); // jogadorId -> { host, jogador, kind, teclado, ativa, timer }
  const pessoa = id => io.sockets.sockets.get(id)?.data?.user;
  const doHost = hostId => [...sessoes.values()].filter(s => s.host === hostId);
  const comoJogador = id => sessoes.get(id) || null;
  const avisar = (id, dados) => io.to(id).emit('controle-remoto', dados);

  function encerrar(s, motivo, quem = null) {
    if (!s || sessoes.get(s.jogador) !== s) return;
    clearTimeout(s.timer);
    sessoes.delete(s.jogador);
    if (s.host !== quem) avisar(s.host, { acao: 'fim', motivo, de: s.jogador });
    if (s.jogador !== quem) avisar(s.jogador, { acao: 'fim', motivo });
  }
  function encerrarHost(hostId, motivo, quem = null) {
    for (const s of doHost(hostId)) encerrar(s, motivo, quem);
  }
  // Plano B quando os PCs não se ligam direto: senha do repasse (sfu/repasse.go), só desta partida.
  // O endereço quem completa é o app, que já sabe onde fica o servidor.
  function repasse() {
    if (!segredo) return null;
    const usuario = `${Math.floor(agora() / 1000) + 300}:${randomBytes(16).toString('hex')}`;
    return { porta, usuario, senha: createHmac('sha256', segredo).update('repasse|' + usuario).digest('base64') };
  }
  const pode = s => {
    const host = pessoa(s.host), jogador = pessoa(s.jogador);
    return Boolean(host && jogador && host.channelId && host.channelId === jogador.channelId
      && live(host, s.kind) && permits(host, s.kind, jogador));
  };

  function acharSessao(userId, alvoId, { apenasPendente = false } = {}) {
    const jog = comoJogador(userId);
    if (jog && (!apenasPendente || !jog.ativa)) return jog;
    const lista = doHost(userId).filter(s => !apenasPendente || !s.ativa);
    if (alvoId) return lista.find(s => s.jogador === alvoId) || null;
    return lista.length === 1 ? lista[0] : null;
  }

  function setup(socket, user, wrap) {
    socket.on('controle-remoto', wrap((p, cb) => {
      const responder = typeof cb === 'function' ? cb : () => {};
      const falha = error => responder({ success: false, error });
      if (!p || typeof p !== 'object') return falha('Pedido inválido.');
      if (p.acao === 'pedir') {
        if (typeof p.ownerId !== 'string' || p.ownerId === user.id || !/^screen[23]?$/.test(p.kind)) return falha('Pedido inválido.');
        const s = { host: p.ownerId, jogador: user.id, kind: p.kind, teclado: p.teclado === true, ativa: false };
        if (!pode(s)) return falha('A transmissão já terminou.');
        if (comoJogador(user.id) || doHost(user.id).length > 0) return falha('Você já está em outra partida.');
        if (comoJogador(p.ownerId)) return falha('Essa pessoa já está jogando em outro PC.');
        const atuais = doHost(p.ownerId);
        if (atuais.some(x => !x.ativa)) return falha('Essa pessoa já está respondendo um pedido.');
        if (atuais.length >= maxJogadores) return falha('Essa pessoa já está passando o controle.');
        if (limit('controle-remoto:' + user.accessId, 12)) return falha('Espere um pouco antes de pedir de novo.');
        sessoes.set(s.jogador, s);
        s.timer = setTimeout(() => encerrar(s, 'tempo'), PEDIDO_MS);
        s.timer.unref?.();
        avisar(s.host, { acao: 'pedido', de: user.id, nome: user.name, kind: s.kind, teclado: s.teclado, ativos: atuais.length, max: maxJogadores });
        return responder({ success: true });
      }
      if (p.acao === 'parar') {
        const jog = comoJogador(user.id);
        if (jog) { encerrar(jog, 'parou', user.id); return responder({ success: true }); }
        const lista = doHost(user.id);
        if (!lista.length) return falha('Isso já terminou.');
        if (typeof p.para === 'string') {
          const alvo = lista.find(s => s.jogador === p.para);
          if (!alvo) return falha('Isso já terminou.');
          encerrar(alvo, 'parou', user.id);
        } else {
          encerrarHost(user.id, 'parou', user.id);
        }
        return responder({ success: true });
      }
      if (p.acao === 'responder') {
        const s = acharSessao(user.id, typeof p.de === 'string' ? p.de : null, { apenasPendente: true });
        if (!s || s.host !== user.id || s.ativa) return falha('Pedido inválido.');
        if (p.aceitar !== true) {
          encerrar(s, MOTIVOS.includes(p.motivo) ? p.motivo : 'nao', user.id);
          return responder({ success: true });
        }
        if (!pode(s)) { encerrar(s, 'parou'); return falha('A pessoa saiu da call.'); }
        clearTimeout(s.timer);
        const jaTemTeclado = doHost(user.id).some(x => x.ativa && x.teclado);
        s.ativa = true;
        s.teclado = s.teclado && p.teclado === true && !jaTemTeclado; // nunca mais do que foi pedido, e só 1 teclado por host
        const caminho = repasse(); // o mesmo pros dois: um só enxerga quem tem a mesma partida
        avisar(s.jogador, { acao: 'aceito', teclado: s.teclado, controle: p.controle === true, ...(caminho && { repasse: caminho }) });
        return responder({ success: true, de: s.jogador, teclado: s.teclado, ...(caminho && { repasse: caminho }) });
      }
      if (p.acao === 'sinal') {
        const s = acharSessao(user.id, typeof p.para === 'string' ? p.para : null);
        if (!s || !s.ativa || !p.dados || typeof p.dados !== 'object' || JSON.stringify(p.dados).length > 60000) return falha('Pedido inválido.');
        if (s.host === user.id) avisar(s.jogador, { acao: 'sinal', dados: p.dados });
        else avisar(s.host, { acao: 'sinal', de: s.jogador, dados: p.dados });
        return responder({ success: true });
      }
      falha('Pedido inválido.');
    }));
  }
  // Chamado sempre que alguém sai, para de transmitir ou perde o acesso.
  const conferir = () => { for (const s of [...sessoes.values()]) if (!pode(s)) encerrar(s, 'parou'); };
  // Avisa os dois: quem saiu da call continua conectado e precisa soltar o PC na hora.
  const sair = user => {
    const jog = comoJogador(user.id);
    if (jog) encerrar(jog, 'parou');
    encerrarHost(user.id, 'parou');
  };
  return { setup, conferir, sair, sessoes, maxJogadores };
}
