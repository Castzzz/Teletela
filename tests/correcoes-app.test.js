import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { io as client } from 'socket.io-client';
import { textoDoHeader } from '../server/gravacao.js';
import { installAccountHandlers } from '../server/accounts-protocol.js';

test('header torto da gravação não dá erro', () => {
  assert.equal(textoDoHeader('sem+espa%C3%A7o'), 'sem espaço');
  assert.equal(textoDoHeader('100%+cheio'), '100% cheio');
});

test('sair da conta não usa o limite por nome', async () => {
  const chaves = [], eventos = {};
  installAccountHandlers({
    socket: { id: 's', handshake: { address: '127.0.0.1', auth: { accountToken: 't' } }, on: (nome, fn) => { eventos[nome] = fn; }, emit: () => {} },
    store: { available: true, resolveSession: () => ({ account: { id: 'c' } }), resolveSessionMeta: () => null, logout: async () => {}, friends: () => ({}), login: async () => ({ account: { id: 'c' } }) },
    getProfile: () => ({}), user: {}, limit: chave => { chaves.push(chave); return false; },
  });
  let r; await eventos['account-logout']({}, x => { r = x; });
  assert.equal(r.success, true);
  assert.ok(!chaves.some(c => c.startsWith('username:')));
  await eventos['account-login']({ username: ' Ana ' }, () => {});
  assert.ok(chaves.includes('username:ana'));
});

test('senha da sala manda room-info completo; canal de texto só some depois de salvar; chat da call tem limite', async t => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-correcoes-'));
  process.env.TELINHA_DATA_DIR = data; process.env.OWNER_KEY = 'dono-correcoes-teste'; process.env.SFU_SECRET = ''; process.env.TELINHA_MUSIC = '0';
  fs.mkdirSync(path.join(data, 'text'));
  fs.writeFileSync(path.join(data, 'channels.json'), JSON.stringify({ channels: [], textChannels: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] }));
  const historico = path.join(data, 'text', 'a.jsonl');
  fs.writeFileSync(historico, JSON.stringify({ id: 'm-0', channelId: 'a', userName: 'Bia', text: 'oi', timestamp: 1 }) + '\n');
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1');
  const socket = client('http://127.0.0.1:' + server.address().port, { transports: ['websocket'], reconnection: false });
  t.after(async () => { socket.disconnect(); await new Promise(resolve => backend.io.close(resolve)); fs.rmSync(data, { recursive: true, force: true }); });
  const info = () => new Promise(resolve => socket.once('room-info', resolve));
  const primeiro = await info();
  const emit = (event, payload) => socket.timeout(3000).emitWithAck(event, payload);
  assert.equal((await emit('owner-claim', { key: process.env.OWNER_KEY })).success, true);

  const chegou = info();
  assert.equal((await emit('admin-set-room-password', { password: 'senha-teste' })).success, true);
  // a hora do servidor vai junto dos avisos e muda entre os dois
  const semHora = i => ({ ...i, avisosGerais: i.avisosGerais.lista });
  assert.deepEqual(semHora(await chegou), { ...semHora(primeiro), hasPassword: true });

  // Uma pasta no lugar do temporário faz a gravação falhar.
  const trava = path.join(data, 'channels.json.tmp');
  fs.mkdirSync(trava);
  assert.equal((await emit('delete-text-channel', { channelId: 'a' })).success, false);
  assert.ok(fs.existsSync(historico));
  assert.equal((await emit('text-history', { channelId: 'a' })).messages.length, 1);
  fs.rmdirSync(trava);
  assert.equal((await emit('delete-text-channel', { channelId: 'a' })).success, true);
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.ok(!fs.existsSync(historico));

  await emit('join-channel', { channelId: 'geral' });
  const envios = [];
  for (let i = 0; i < 6; i++) envios.push((await emit('chat-message', { text: 'oi ' + i })).success);
  assert.deepEqual(envios, [true, true, true, true, true, false]);
});
