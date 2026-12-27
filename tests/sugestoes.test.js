import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { io } from 'socket.io-client';
import { Sugestoes, SUGESTOES_MAX } from '../server/sugestoes.js';
import { SUGESTAO_MAX } from '../public/sugestoes.js';

test('mensagem fica guardada, recusa vazio e, cheia, só descarta o que já foi resolvido', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-sugestoes-')); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const quem = { autor: 'a', nome: 'Bia' }, s = new Sugestoes(dir);
  for (const ruim of [{ tipo: 'bug', texto: ' \n ' }, { tipo: 'x', texto: 'oi' }, { tipo: 'bug', texto: 'x'.repeat(SUGESTAO_MAX + 1) }, { tipo: 'bug' }]) assert.throws(() => s.enviar(ruim, quem));
  const primeira = s.enviar({ tipo: 'bug', texto: ' linha 1\r\nlinha 2 ', versao: '6.1.2<b>', sistema: 7 }, quem);
  assert.equal(primeira.texto, 'linha 1\nlinha 2'); assert.equal(primeira.versao, '6.1.2b'); assert.equal(primeira.sistema, '');
  assert.equal(new Sugestoes(dir).lista[0].texto, 'linha 1\nlinha 2');
  s.salvar([...Array.from({ length: SUGESTOES_MAX - 1 }, (_, i) => ({ ...primeira, id: 'x' + i })), primeira]);
  assert.throws(() => s.enviar({ tipo: 'ideia', texto: 'mais uma' }, quem), /cheia/);
  s.marcar(primeira.id, true);
  assert.equal(s.enviar({ tipo: 'ideia', texto: 'agora vai' }, quem).texto, 'agora vai');
  assert.equal(s.lista.length, SUGESTOES_MAX); assert.ok(!s.lista.some(x => x.id === primeira.id));
});

test('só o dono e o cargo escolhido leem as mensagens dos outros', { timeout: 20000 }, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-sugestoes-'));
  process.env.TELINHA_DATA_DIR = dir; process.env.OWNER_KEY = 'dono-caixa'; process.env.TELINHA_MUSIC = '0'; process.env.SFU_SECRET = '';
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'), url = `http://127.0.0.1:${server.address().port}`, clients = [];
  t.after(async () => { clients.forEach(s => s.disconnect()); await new Promise(resolve => backend.io.close(resolve)); fs.rmSync(dir, { recursive: true, force: true }); });
  async function connect(name) {
    const s = io(url, { transports: ['websocket'], autoConnect: false, reconnection: false }); clients.push(s);
    const pronto = once(s, 'permissions-state'); s.connect(); s.membro = (await pronto)[0].memberId;
    await s.timeout(5000).emitWithAck('update-profile', { profileId: randomUUID(), name }); return s;
  }
  const emit = (s, event, payload = {}) => s.timeout(5000).emitWithAck(event, payload);
  const lista = async s => (await emit(s, 'sugestoes-lista')).lista;
  const dono = await connect('Cast'), bia = await connect('Bia'), leo = await connect('Leo');
  await emit(dono, 'owner-claim', { key: 'dono-caixa' });
  const chegou = once(dono, 'sugestoes-mudou'); let vazou = 0; leo.on('sugestoes-mudou', () => vazou++);
  assert.equal((await emit(bia, 'sugestao-enviar', { tipo: 'bug', texto: 'o ovo sumiu', versao: '6.1.2', sistema: 'Windows' })).success, true);
  assert.deepEqual((await chegou)[0].nova, { nome: 'Bia', tipo: 'bug' });
  assert.equal((await lista(leo)).length, 0); assert.equal(vazou, 0);
  assert.equal((await lista(bia))[0].minha, true);
  const [msg] = await lista(dono);
  assert.equal(msg.nome, 'Bia'); assert.equal(msg.minha, false); assert.ok(!JSON.stringify(msg).includes(bia.membro), 'o código do perfil não sai');
  assert.equal((await emit(bia, 'sugestao-marcar', { id: msg.id, feita: true })).success, false);
  assert.equal((await emit(leo, 'sugestao-apagar', { id: msg.id })).success, false);
  const { role } = await emit(dono, 'role-save', { name: 'Ajudante', position: 5, permissions: ['readFeedback'] });
  await emit(dono, 'member-roles', { memberId: leo.membro, roles: [role.id] });
  assert.equal((await lista(leo)).length, 1);
  assert.equal((await emit(leo, 'sugestao-marcar', { id: msg.id, feita: true })).success, true);
  assert.equal((await lista(bia))[0].feita, true, 'quem mandou vê que foi resolvido');
  assert.equal((await emit(leo, 'sugestao-apagar', { id: msg.id })).success, true);
  assert.equal((await lista(dono)).length, 0);
});
