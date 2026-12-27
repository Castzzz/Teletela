import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { io } from 'socket.io-client';
import { AvisosGerais } from '../server/aviso-geral.js';
import { AVISO_MAX, TEXTO_ATUALIZACAO, minutosAte, textoQuando } from '../public/aviso-geral.js';

const MIN = 60_000;
const pasta = t => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-aviso-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true })); return dir; };

test('recado sobrevive ao servidor reiniciar e some quando vence', t => {
  const dir = pasta(t); let relogio = 1_000_000;
  const agora = () => relogio;
  const a = new AvisosGerais(dir, { agora });
  assert.equal(a.publicar({ tipo: 'aviso', texto: '  Hoje tem\n torneio  ', dura: 60 }).texto, 'Hoje tem torneio');
  relogio += 59 * MIN;
  assert.equal(new AvisosGerais(dir, { agora }).publico().lista[0].texto, 'Hoje tem torneio');
  relogio += MIN;
  assert.equal(new AvisosGerais(dir, { agora }).publico().lista.length, 0);
  assert.equal(new AvisosGerais(dir, { agora }).publico().lista.length, 0, 'não volta do disco');
});

test('atualização anunciada some quando o servidor volta, mas fica se ainda falta muito', t => {
  const dir = pasta(t); let relogio = 1_000_000;
  const agora = () => relogio;
  const com = pedido => { new AvisosGerais(dir, { agora }).publicar({ tipo: 'atualizacao', texto: '', ...pedido }); return new AvisosGerais(dir, { agora }).publico().lista[0]; };
  assert.equal(com({ daqui: 10 }), undefined);
  assert.equal(com({}), undefined, 'sem hora marcada: o reinício é a atualização');
  const longe = com({ daqui: 120 });
  assert.equal(longe.texto, TEXTO_ATUALIZACAO);
  assert.equal(longe.em, relogio + 120 * MIN);
  assert.equal(longe.ate, longe.em + 60 * MIN);
});

test('aviso recusa texto vazio, grande e tempo inválido sem perder o que está no ar', t => {
  const a = new AvisosGerais(pasta(t));
  a.publicar({ tipo: 'aviso', texto: 'no ar' });
  for (const ruim of [{ tipo: 'aviso', texto: ' \n ' }, { tipo: 'aviso', texto: 'x'.repeat(AVISO_MAX + 1) }, { tipo: 'aviso', texto: 7 }, { tipo: 'outro', texto: 'x' },
    { tipo: 'aviso', texto: 'x', dura: -1 }, { tipo: 'aviso', texto: 'x', dura: 1e9 }, { tipo: 'atualizacao', texto: 'x', daqui: 1.5 }, { tipo: 'atualizacao', texto: 'x', daqui: 5000 }]) assert.throws(() => a.publicar(ruim));
  assert.equal(a.publico().lista[0].texto, 'no ar');
});

test('só o dono publica e tira; todo mundo recebe, inclusive quem entra depois', { timeout: 20000 }, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-aviso-'));
  process.env.TELINHA_DATA_DIR = dir; process.env.OWNER_KEY = 'dono-aviso'; process.env.TELINHA_MUSIC = '0'; process.env.SFU_SECRET = '';
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'), url = `http://127.0.0.1:${server.address().port}`, clients = [];
  t.after(async () => { clients.forEach(s => s.disconnect()); await new Promise(resolve => backend.io.close(resolve)); fs.rmSync(dir, { recursive: true, force: true }); });
  async function connect() {
    const s = io(url, { transports: ['websocket'], autoConnect: false, reconnection: false }); clients.push(s);
    const ready = once(s, 'connect'), sala = once(s, 'room-info'); s.connect(); await ready; s.sala = (await sala)[0];
    await s.timeout(5000).emitWithAck('update-profile', { profileId: randomUUID(), name: 'Pessoa' }); return s;
  }
  const emit = (s, event, payload = {}) => s.timeout(5000).emitWithAck(event, payload);
  const dono = await connect(), amigo = await connect(); await emit(dono, 'owner-claim', { key: 'dono-aviso' });
  assert.equal(amigo.sala.avisosGerais.lista.length, 0);
  assert.equal((await emit(amigo, 'aviso-geral-publicar', { tipo: 'aviso', texto: 'oi' })).success, false);
  const chegou = once(amigo, 'avisos-gerais');
  const publicado = await emit(dono, 'aviso-geral-publicar', { tipo: 'atualizacao', texto: 'Volto já', daqui: 5 });
  assert.equal(publicado.success, true);
  assert.equal((await chegou)[0].lista[0].texto, 'Volto já');
  assert.equal((await connect()).sala.avisosGerais.lista[0].texto, 'Volto já');
  assert.equal((await emit(amigo, 'aviso-geral-tirar', { id: publicado.aviso.id })).success, false);
  const saiu = once(amigo, 'avisos-gerais');
  assert.equal((await emit(dono, 'aviso-geral-tirar', { id: publicado.aviso.id })).success, true);
  assert.equal((await saiu)[0].lista.length, 0);
});

test('contagem do aviso fala minutos perto e hora longe', () => {
  const t = new Date(2026, 11, 27, 22, 0).getTime();
  assert.equal(textoQuando(0, t), '');
  assert.equal(textoQuando(t - 1, t), 'agora');
  assert.equal(textoQuando(t + 30_000, t), 'em menos de 1 min');
  assert.equal(textoQuando(t + 9.2 * MIN, t), 'em 10 min');
  assert.equal(textoQuando(t + 90 * MIN, t), 'hoje às 23:30');
  assert.equal(textoQuando(t + 300 * MIN, t), 'amanhã às 03:00');
  assert.equal(minutosAte('03:00', new Date(t)), 300);
  assert.equal(minutosAte('22:30', new Date(t)), 30);
  assert.equal(minutosAte('', new Date(t)), null);
});

test('cabem 3 avisos; atualização é uma só e troca a anterior', t => {
  const a = new AvisosGerais(pasta(t)), textos = () => a.publico().lista.map(x => x.texto);
  a.publicar({ tipo: 'aviso', texto: 'um' }); a.publicar({ tipo: 'atualizacao', texto: 'cedo', daqui: 5 }); a.publicar({ tipo: 'aviso', texto: 'dois' });
  assert.throws(() => a.publicar({ tipo: 'aviso', texto: 'três' }), /Já tem 3/);
  a.publicar({ tipo: 'atualizacao', texto: 'tarde', daqui: 60 });
  assert.deepEqual(textos(), ['tarde', 'dois', 'um']);
  a.tirar(a.publico().lista[1].id);
  assert.deepEqual(textos(), ['tarde', 'um']);
});
