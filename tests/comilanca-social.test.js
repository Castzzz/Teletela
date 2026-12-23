import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FichasStore } from '../server/jogos/fichas-store.js';
import { criarComilanca } from '../server/jogos/comilanca.js';
import { precoCompra } from '../public/comilanca-motor.js';

function criarIoFake() {
  const rooms = new Map(); // room -> Set<socket>
  const sockets = new Map();
  const io = {
    in(alvo) { // sala ou id do socket, como no Socket.IO
      return { socketsLeave(room) { for (const s of sockets.has(alvo) ? [sockets.get(alvo)] : [...(rooms.get(alvo) || [])]) s.leave(room); } };
    },
    to(room) {
      const alvos = [...(rooms.get(room) || [])];
      return {
        emit(ev, dados) { for (const s of alvos) s._recebidos.push({ ev, dados }); },
        except(sid) {
          return {
            emit(ev, dados) { for (const s of alvos) if (s.id !== sid) s._recebidos.push({ ev, dados }); },
          };
        },
      };
    },
  };
  let seq = 1;
  function criarSocket(id = `s${seq++}`) {
    const handlers = new Map();
    const s = {
      id,
      _recebidos: [],
      _salas: new Set(),
      on(ev, fn) { handlers.set(ev, fn); },
      emit(ev, dados) { s._recebidos.push({ ev, dados }); },
      join(room) {
        s._salas.add(room);
        if (!rooms.has(room)) rooms.set(room, new Set());
        rooms.get(room).add(s);
      },
      leave(room) {
        s._salas.delete(room);
        rooms.get(room)?.delete(s);
      },
      pedir(pedido) {
        return new Promise(resolve => handlers.get('comilanca')(pedido, resolve));
      },
      desconectar() {
        for (const r of [...s._salas]) s.leave(r);
        handlers.get('disconnect')?.();
      },
    };
    sockets.set(id, s);
    return s;
  }
  return { io, criarSocket };
}

function criarRng(seed = 12345) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
}

test('salas: abre por padrão, espectador entra, recebe broadcast sincronizado, reações e pulo do host', async () => {
  let t = 1_700_000_000_000;
  const { io, criarSocket } = criarIoFake();
  const fichas = new FichasStore();
  const com = criarComilanca({ io, fichas, agora: () => t, aleatorio: criarRng(42) });

  const sHost = criarSocket('host');
  const sAmigo = criarSocket('amigo');
  com.conectar(sHost, { accountId: 1, accessId: 'u-host', name: 'Host' });
  com.conectar(sAmigo, { accountId: 2, accessId: 'u-amigo', name: 'Amigo' });

  const vHost = await sHost.pedir({ acao: 'ver' });
  assert.equal(vHost.sala.privada, false);
  assert.equal(com.salasAtivas().length, 1);

  const ent = await sAmigo.pedir({ acao: 'entrar-sala', hostChave: 'u-host' });
  assert.equal(ent.ok, true);
  assert.equal(ent.sala.qtdEspectadores, 1);

  // Reação com rate-limit
  const r1 = await sAmigo.pedir({ acao: 'reagir', emoji: '🔥' });
  assert.equal(r1.ok, true);
  assert.ok(sHost._recebidos.some(m => m.ev === 'comilanca:reacao' && m.dados.emoji === '🔥'));
  const r2 = await sAmigo.pedir({ acao: 'reagir', emoji: '👏' });
  assert.ok(r2.erro);

  // Giro do host é transmitido ao espectador + pulo sincronizado
  t += 1000;
  const g = await sHost.pedir({ acao: 'girar', aposta: 10, turbo: true });
  assert.ok(g.jogada);
  const bcast = sAmigo._recebidos.find(m => m.ev === 'comilanca:jogada');
  assert.ok(bcast, 'espectador deve receber comilanca:jogada');
  assert.equal(bcast.dados.turbo, true);
  assert.equal(bcast.dados.jogadaSeq, g.jogadaSeq);

  await sHost.pedir({ acao: 'pular-vitoria', jogadaSeq: g.jogadaSeq });
  const pulo = sAmigo._recebidos.find(m => m.ev === 'comilanca:pular' && m.dados.jogadaSeq === g.jogadaSeq);
  assert.ok(pulo, 'espectador deve receber pulo sincronizado do host');

  // Privacidade expulsa espectador
  await sHost.pedir({ acao: 'sala-config', privada: true });
  assert.equal(com.salasAtivas().length, 0);
  assert.ok(sAmigo._recebidos.some(m => m.ev === 'comilanca:sala-fechada'));
});

test('carona (Bet Behind): aposta independente proporcional, trava de compras e saída sem saldo', async () => {
  let t = 1_700_000_000_000;
  const { io, criarSocket } = criarIoFake();
  const fichas = new FichasStore();
  fichas.pegar('u-host', 'Host');
  fichas.pegar('u-carona', 'Carona');
  const com = criarComilanca({ io, fichas, agora: () => t, aleatorio: criarRng(99) });

  const sHost = criarSocket('host');
  const sCarona = criarSocket('carona');
  com.conectar(sHost, { accountId: 1, accessId: 'u-host', name: 'Host' });
  com.conectar(sCarona, { accountId: 2, accessId: 'u-carona', name: 'Carona' });

  await sHost.pedir({ acao: 'ver' });
  await sCarona.pedir({ acao: 'entrar-sala', hostChave: 'u-host' });

  // Carona aposta 50 (5× maior que host=10), sem acompanhar compras, limite de 1 giro
  const cfg = await sCarona.pedir({ acao: 'carona', ativo: true, aposta: 50, acompanharCompras: false, girosRestantes: 1 });
  assert.equal(cfg.ok, true);

  const saldoAntes = fichas.resumo('u-carona', 'Carona').saldo;
  t += 1000;
  const g = await sHost.pedir({ acao: 'girar', aposta: 10 });
  const resC = g.caronas['u-carona'];
  assert.ok(resC);
  assert.equal(resC.custo, 50);
  assert.equal(resC.ativo, false); // acabou o limite de 1 giro
  assert.equal(fichas.resumo('u-carona', 'Carona').saldo, saldoAntes - 50 + resC.premio);

  // Reativa carona sem acompanhar compras e host compra 'caca': carona NÃO é cobrado
  await sCarona.pedir({ acao: 'carona', ativo: true, aposta: 10, acompanharCompras: false });
  const saldoAntesCompra = fichas.resumo('u-carona', 'Carona').saldo;
  t += 1000;
  await sHost.pedir({ acao: 'comprar', modo: 'caca', aposta: 10 });
  assert.equal(fichas.resumo('u-carona', 'Carona').saldo, saldoAntesCompra);

  // Carona sem saldo é removida sem travar o giro do host
  fichas.mover('u-carona', -fichas.resumo('u-carona', 'Carona').saldo + 5);
  await sCarona.pedir({ acao: 'carona', ativo: true, aposta: 5, acompanharCompras: true });
  fichas.mover('u-carona', -5); // zerou saldo
  t += 1000;
  const g3 = await sHost.pedir({ acao: 'girar', aposta: 10 });
  assert.ok(g3.jogada);
  assert.equal(g3.caronas['u-carona'].saiuSemSaldo, true);
});

test('vaquinha (Bolão): cotas, retirada, disparo automático 100% com divisão exata e estorno em crash', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-vaq-'));
  let t = 1_700_000_000_000;
  const { io, criarSocket } = criarIoFake();
  const fichas = new FichasStore();
  fichas.pegar('u-host', 'Host');
  fichas.pegar('u-a', 'Alice');
  fichas.pegar('u-b', 'Bob');
  const com = criarComilanca({ io, fichas, diretorio: dir, agora: () => t, vaquinhaContagemMs: 20, aleatorio: criarRng(777) });

  const sHost = criarSocket('host');
  const sA = criarSocket('a');
  const sB = criarSocket('b');
  com.conectar(sHost, { accountId: 1, accessId: 'u-host', name: 'Host' });
  com.conectar(sA, { accountId: 2, accessId: 'u-a', name: 'Alice' });
  com.conectar(sB, { accountId: 3, accessId: 'u-b', name: 'Bob' });

  await sHost.pedir({ acao: 'ver' });
  await sA.pedir({ acao: 'entrar-sala', hostChave: 'u-host' });
  await sB.pedir({ acao: 'entrar-sala', hostChave: 'u-host' });

  // Bônus na aposta 5 = 500 coins
  const custo = precoCompra('bonus', 5);
  assert.equal(custo, 500);
  const sHost0 = fichas.resumo('u-host', 'Host').saldo;
  const sA0 = fichas.resumo('u-a', 'Alice').saldo;
  const sB0 = fichas.resumo('u-b', 'Bob').saldo;

  const ab = await sHost.pedir({ acao: 'vaquinha-abrir', modo: 'bonus', aposta: 5, valorInicial: 200 });
  assert.equal(ab.ok, true);
  assert.equal(ab.vaquinha.arrecadado, 200);

  // Alice coloca 100 e depois retira -> estorno 100%
  await sA.pedir({ acao: 'vaquinha-contribuir', valor: 100 });
  assert.equal(fichas.resumo('u-a', 'Alice').saldo, sA0 - 100);
  const ret = await sA.pedir({ acao: 'vaquinha-sair' });
  assert.equal(ret.devolvido, 100);
  assert.equal(fichas.resumo('u-a', 'Alice').saldo, sA0);

  // Alice coloca 150 (30%), Bob completa 150 (30%) -> Host tem 200 (40%) -> bate 100% e dispara!
  await sA.pedir({ acao: 'vaquinha-contribuir', valor: 150 });
  await sB.pedir({ acao: 'vaquinha-contribuir', valor: 150 });
  assert.ok(sHost._recebidos.some(m => m.ev === 'comilanca:vaquinha-contagem'));

  await new Promise(r => setTimeout(r, 60));
  const jogadaVaq = sHost._recebidos.find(m => m.ev === 'comilanca:jogada' && m.dados.vaquinha);
  assert.ok(jogadaVaq, 'vaquinha deve disparar automaticamente após contagem');
  const somaPremios = jogadaVaq.dados.racha.reduce((s, x) => s + x.premio, 0);
  assert.equal(somaPremios, jogadaVaq.dados.premioHost, 'divisão proporcional não pode perder coins');
  assert.equal(fichas.resumo('u-host', 'Host').saldo, sHost0 - 200 + jogadaVaq.dados.racha.find(x => x.chave === 'u-host').premio);
  assert.equal(fichas.resumo('u-a', 'Alice').saldo, sA0 - 150 + jogadaVaq.dados.racha.find(x => x.chave === 'u-a').premio);
  assert.equal(fichas.resumo('u-b', 'Bob').saldo, sB0 - 150 + jogadaVaq.dados.racha.find(x => x.chave === 'u-b').premio);

  // Simula crash com vaquinha aberta -> novo servidor estorna escrow ao subir!
  await sHost.pedir({ acao: 'fim-jogada', jogadaSeq: jogadaVaq.dados.jogadaSeq });
  const saldoAntesCrash = fichas.resumo('u-host', 'Host').saldo;
  await sHost.pedir({ acao: 'vaquinha-abrir', modo: 'bonus', aposta: 5, valorInicial: 250 });
  assert.equal(fichas.resumo('u-host', 'Host').saldo, saldoAntesCrash - 250);

  criarComilanca({ fichas, diretorio: dir, log: () => {} });
  assert.equal(fichas.resumo('u-host', 'Host').saldo, saldoAntesCrash, 'reboot deve estornar vaquinha aberta');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('carona não entra só no giro garantido: ele espera o carona pagar os secos também', async () => {
  let t = 1_700_000_000_000;
  const { io, criarSocket } = criarIoFake();
  const fichas = new FichasStore();
  for (const c of ['h', 'a']) { fichas.pegar(c, c); fichas.mover(c, 1e9); }
  const com = criarComilanca({ io, fichas, agora: () => t, aleatorio: criarRng(7) });
  const host = criarSocket('h'), amigo = criarSocket('a');
  com.conectar(host, { accountId: 1, accessId: 'h', name: 'H' });
  com.conectar(amigo, { accountId: 2, accessId: 'a', name: 'A' });
  await host.pedir({ acao: 'ver' });
  await amigo.pedir({ acao: 'entrar-sala', hostChave: 'h' });
  const carona = ativo => amigo.pedir({ acao: 'carona', ativo, aposta: 100 });
  // Quanto do 6º giro sai seco. (O garantido ainda dá 0 às vezes, quando o prêmio arredonda.)
  const secosNoSexto = async oportunista => {
    let secos = 0, vezes = 0, zeros = 0;
    await carona(!oportunista);
    for (let i = 0; i < 12000; i++) {
      const sexto = secos === 5;
      if (oportunista && sexto) await carona(true);
      t += 1000;
      const { premio } = await host.pedir({ acao: 'girar', aposta: 100 });
      if (sexto) { vezes++; if (premio === 0) zeros++; }
      if (oportunista && sexto) await carona(false);
      secos = premio === 0 ? secos + 1 : 0;
    }
    assert.ok(vezes > 30, `poucas amostras: ${vezes}`);
    return zeros / vezes;
  };
  const chegouNaHora = await secosNoSexto(true), foiJunto = await secosNoSexto(false);
  assert.ok(chegouNaHora > .3, `chegou só no 6º: ${chegouNaHora}`);
  assert.ok(foiJunto < .12, `pagou os 5 secos junto: ${foiJunto}`);
});

test('sala fechada continua fechada ao voltar, e quem saiu para de ouvir', async () => {
  const { io, criarSocket } = criarIoFake();
  const com = criarComilanca({ io });
  const host = criarSocket('h'), amigo = criarSocket('a');
  com.conectar(host, { accountId: 1, accessId: 'h', name: 'H' });
  com.conectar(amigo, { accountId: 2, accessId: 'a', name: 'A' });
  await host.pedir({ acao: 'ver' });
  await amigo.pedir({ acao: 'entrar-sala', hostChave: 'h' });
  await host.pedir({ acao: 'sala-config', privada: true });
  assert.ok(!amigo._salas.has('comilanca:sala:h') && host._salas.has('comilanca:sala:h'));
  await host.pedir({ acao: 'sair-jogo' });
  assert.equal((await host.pedir({ acao: 'ver' })).sala.privada, true);
  assert.equal(com.salasAtivas().length, 0);
});
