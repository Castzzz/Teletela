import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { io } from 'socket.io-client';
import { cortarTexto, nomeAnexo, partesSpoiler, semSpoiler, spoilerHtml } from '../public/spoiler.js';

test('trecho entre || vira spoiler, e o que sai da mensagem não leva o trecho', () => {
  assert.deepEqual(partesSpoiler('vem aí ||a 6.5||, viu ||em\nbreve||?'), [
    { texto: 'vem aí ', spoiler: false }, { texto: 'a 6.5', spoiler: true }, { texto: ', viu ', spoiler: false }, { texto: 'em\nbreve', spoiler: true }, { texto: '?', spoiler: false }]);
  assert.deepEqual(partesSpoiler('a || b'), [{ texto: 'a || b', spoiler: false }]);
  assert.deepEqual(partesSpoiler(undefined), []);
  assert.equal(semSpoiler('morre ||o gato|| no fim'), 'morre [spoiler] no fim');
  assert.equal(cortarTexto('oi ||segredo grande||', 12), 'oi ||segredo||');
  assert.equal(cortarTexto('oi ||segredo grande||', 12).length > 12, true);
  assert.equal(partesSpoiler(cortarTexto('oi ||segredo grande||', 20))[1].spoiler, true, 'cortado no meio da barra continua tapado');
  assert.equal(cortarTexto('||a|| resto comprido', 9), '||a|| res');
  assert.equal(nomeAnexo({ name: 'final.mp4', spoiler: true }), 'Arquivo com spoiler');
  assert.ok(!spoilerHtml('x', '"><img src=x>').includes('<img'));
});

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
test('spoiler no chat, foto no aviso e no relato: cada um só abre pra quem pode, e o arquivo some junto', { timeout: 30000 }, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-spoiler-'));
  Object.assign(process.env, { TELINHA_DATA_DIR: dir, OWNER_KEY: 'dono-spoiler', TELINHA_MUSIC: '0', SFU_SECRET: '' });
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'), url = `http://127.0.0.1:${server.address().port}`, clients = [];
  t.after(async () => { clients.forEach(s => s.disconnect()); await new Promise(r => backend.io.close(r)); fs.rmSync(dir, { recursive: true, force: true }); });
  async function connect(name) {
    const s = io(url, { transports: ['websocket'], autoConnect: false, reconnection: false }); clients.push(s);
    const info = once(s, 'room-info'); s.connect(); s.sala = (await info)[0];
    await s.timeout(5000).emitWithAck('update-profile', { profileId: randomUUID(), name }); return s;
  }
  const emit = (s, event, payload = {}) => s.timeout(5000).emitWithAck(event, payload);
  const pegar = async (quem, rota) => (await fetch(`${url}${rota}${quem ? `?access=${quem.sala.assetKey}` : ''}`)).status;
  const dono = await connect('Cast'), bia = await connect('Bia'), leo = await connect('Leo');
  assert.equal(dono.sala.spoiler, true);
  await emit(dono, 'owner-claim', { key: 'dono-spoiler' });

  // chat: a marca vai na foto, e responder a um spoiler não mostra o trecho
  for (const s of [bia, leo]) assert.equal((await emit(s, 'join-channel', { channelId: 'geral' })).success, true);
  const ouvir = async (s, acao) => { const chegou = once(s, 'chat-message'); const res = await acao(); assert.equal(res.success, true, res.error); return (await chegou)[0]; };
  const texto = await ouvir(leo, () => emit(bia, 'chat-message', { text: 'no fim ||o moinho cai||' }));
  const resposta = await ouvir(leo, () => emit(bia, 'chat-message', { text: 'sério', replyTo: texto.id }));
  assert.equal(resposta.replyTo.text, 'no fim [spoiler]');
  const foto = await ouvir(leo, () => emit(bia, 'chat-image', { data: PNG, mime: 'image/png', width: 1, height: 1, spoiler: true }));
  assert.equal(foto.image.spoiler, true);
  await new Promise(r => setTimeout(r, 2050)); // uma imagem a cada 2 s
  const anexo = await ouvir(leo, () => emit(bia, 'chat-file', { data: Buffer.from('oi'), mime: 'text/plain', name: 'final.txt', spoiler: true }));
  assert.equal(anexo.attachment.spoiler, true);
  assert.equal((await ouvir(leo, () => emit(bia, 'chat-message', { text: 'viu?', replyTo: anexo.id }))).replyTo.text, 'Arquivo com spoiler');

  // aviso
  assert.equal((await emit(bia, 'aviso-geral-publicar', { tipo: 'aviso', texto: 'oi', data: PNG, mime: 'image/png' })).success, false);
  assert.equal((await emit(dono, 'aviso-geral-publicar', { tipo: 'aviso', texto: 'oi', data: Buffer.from('<svg/>'), mime: 'image/svg+xml' })).success, false);
  assert.equal((await emit(dono, 'aviso-geral-publicar', { tipo: 'aviso', texto: '', data: PNG, mime: 'image/png' })).success, false);
  const pasta = path.join(dir, 'avisos-midia');
  assert.deepEqual(fs.readdirSync(pasta), [], 'aviso recusado não deixa arquivo');
  const { aviso } = await emit(dono, 'aviso-geral-publicar', { tipo: 'aviso', texto: 'olha', data: PNG, mime: 'image/png', width: 1, height: 1, spoiler: true });
  assert.equal(aviso.midia.spoiler, true);
  const rota = `/api/aviso-midia/${aviso.midia.file}`;
  assert.equal(await pegar(leo, rota), 200); assert.equal(await pegar(null, rota), 404);
  assert.equal(await pegar(leo, '/api/aviso-midia/..%2Favisos-gerais.json'), 404);
  await emit(dono, 'aviso-geral-tirar', { id: aviso.id });
  assert.equal(await pegar(leo, rota), 404); assert.deepEqual(fs.readdirSync(pasta), []);

  // relato: quem mandou e quem lê a caixa
  assert.equal((await emit(bia, 'sugestao-enviar', { tipo: 'bug', texto: 'olha o print', data: PNG, mime: 'image/png' })).success, true);
  const [relato] = (await emit(dono, 'sugestoes-lista')).lista, print = `/api/sugestao-midia/${relato.midia.file}`;
  assert.equal(await pegar(dono, print), 200); assert.equal(await pegar(bia, print), 200); assert.equal(await pegar(leo, print), 404);
  await emit(dono, 'sugestao-apagar', { id: relato.id });
  assert.deepEqual(fs.readdirSync(path.join(dir, 'sugestoes-midia')), []);
});
