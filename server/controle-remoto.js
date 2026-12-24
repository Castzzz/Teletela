// Passar o controle: quem transmite deixa UMA pessoa jogar pelo PC dela. O servidor só apresenta
// os dois (pedido, resposta e sinal WebRTC); vídeo e comandos vão direto de um PC pro
// outro, ou pelo repasse do SFU quando a internet deles não deixa.
import { createHmac, randomBytes } from 'node:crypto';

const PEDIDO_MS = 30000;
const MOTIVOS = ['nao', 'sistema', 'ocupado', 'erro'];

export function createControleRemoto({ io, permits, live, limit, segredo = '', porta = 50000, agora = Date.now }) {
  const sessoes = new Map(); // id de quem transmite -> { host, jogador, kind, teclado, ativa, timer }
  const pessoa = id => io.sockets.sockets.get(id)?.data?.user;
  const daPessoa = id => sessoes.get(id) || [...sessoes.values()].find(s => s.jogador === id);
  const avisar = (id, dados) => io.to(id).emit('controle-remoto', dados);

  function encerrar(s, motivo, quem = null) {
    if (!s || sessoes.get(s.host) !== s) return;
    clearTimeout(s.timer);
    sessoes.delete(s.host);
    for (const id of [s.host, s.jogador]) if (id !== quem) avisar(id, { acao: 'fim', motivo });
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

  function setup(socket, user, wrap) {
    socket.on('controle-remoto', wrap((p, cb) => {
      const responder = typeof cb === 'function' ? cb : () => {};
      const falha = error => responder({ success: false, error });
      if (!p || typeof p !== 'object') return falha('Pedido inválido.');
      if (p.acao === 'pedir') {
        if (typeof p.ownerId !== 'string' || p.ownerId === user.id || !/^screen[23]?$/.test(p.kind)) return falha('Pedido inválido.');
        const s = { host: p.ownerId, jogador: user.id, kind: p.kind, teclado: p.teclado === true, ativa: false };
        if (!pode(s)) return falha('A transmissão já terminou.');
        if (daPessoa(user.id)) return falha('Você já está em outra partida.');
        if (daPessoa(p.ownerId)) return falha('Essa pessoa já está passando o controle.');
        if (limit('controle-remoto:' + user.accessId, 12)) return falha('Espere um pouco antes de pedir de novo.');
        sessoes.set(s.host, s);
        s.timer = setTimeout(() => encerrar(s, 'tempo'), PEDIDO_MS);
        s.timer.unref?.();
        avisar(s.host, { acao: 'pedido', de: user.id, nome: user.name, kind: s.kind, teclado: s.teclado });
        return responder({ success: true });
      }
      const s = daPessoa(user.id);
      if (!s) return falha('Isso já terminou.');
      if (p.acao === 'parar') { encerrar(s, 'parou', user.id); return responder({ success: true }); }
      if (p.acao === 'responder') {
        if (s.host !== user.id || s.ativa) return falha('Pedido inválido.');
        if (p.aceitar !== true) {
          encerrar(s, MOTIVOS.includes(p.motivo) ? p.motivo : 'nao', user.id);
          return responder({ success: true });
        }
        if (!pode(s)) { encerrar(s, 'parou'); return falha('A pessoa saiu da call.'); }
        clearTimeout(s.timer);
        s.ativa = true;
        s.teclado = s.teclado && p.teclado === true; // nunca mais do que foi pedido
        const caminho = repasse(); // o mesmo pros dois: um só enxerga quem tem a mesma partida
        avisar(s.jogador, { acao: 'aceito', teclado: s.teclado, controle: p.controle === true, ...(caminho && { repasse: caminho }) });
        return responder({ success: true, teclado: s.teclado, ...(caminho && { repasse: caminho }) });
      }
      if (p.acao === 'sinal') {
        if (!s.ativa || !p.dados || typeof p.dados !== 'object' || JSON.stringify(p.dados).length > 60000) return falha('Pedido inválido.');
        avisar(s.host === user.id ? s.jogador : s.host, { acao: 'sinal', dados: p.dados });
        return responder({ success: true });
      }
      falha('Pedido inválido.');
    }));
  }
  // Chamado sempre que alguém sai, para de transmitir ou perde o acesso.
  const conferir = () => { for (const s of [...sessoes.values()]) if (!pode(s)) encerrar(s, 'parou'); };
  // Avisa os dois: quem saiu da call continua conectado e precisa soltar o PC na hora.
  const sair = user => encerrar(daPessoa(user.id), 'parou');
  return { setup, conferir, sair, sessoes };
}
