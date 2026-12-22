import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { io as client } from 'socket.io-client';
import { criarApostas } from '../server/jogos/apostas.js';
import { FichasStore } from '../server/jogos/fichas-store.js';
import { guardarIlegivel } from '../server/arquivo-ilegivel.js';

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const espera = ms => new Promise(r => setTimeout(r, ms));
const linhas = lista => lista.map(l => JSON.stringify(l)).join('\n') + '\n';

async function servidor(t, porta, preparar = () => {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-correcoes-'));
  await preparar(dir);
  const url = `http://127.0.0.1:${porta}`, abertos = [];
  const proc = spawn('node', ['server/server.js'], {
    env: { ...process.env, PORT: String(porta), TELINHA_DATA_DIR: dir, TELINHA_MUSIC: '0', OWNER_KEY: 'segredo-dono', SFU_SECRET: 'teste' }, stdio: 'ignore'
  });
  t.after(async () => {
    abertos.forEach(s => s.close());
    if (proc.exitCode == null) { const fim = new Promise(r => proc.once('exit', r)); proc.kill(); await fim; }
    fs.rmSync(dir, { recursive: true, force: true });
  });
  for (let i = 0; ; i++) {
    try { if ((await fetch(`${url}/api/health`)).ok) break; } catch {}
    if (i > 100) throw new Error('servidor não subiu');
    await espera(100);
  }
  const conectar = (auth = {}) => new Promise((ok, falha) => {
    const s = client(url, { transports: ['websocket'], reconnection: false, forceNew: true, auth });
    abertos.push(s);
    s.pedir = (evento, dados) => s.timeout(5000).emitWithAck(evento, dados);
    s.entrar = (channelId, nome) => new Promise(r => { s.once('channel-state', r); s.emit('join-channel', { channelId, userName: nome, profile: { profileId: `${nome}-perfil-0001`, name: nome } }); });
    s.once('connect', () => ok(s)); s.once('connect_error', falha);
  });
  return { dir, url, conectar };
}
const canalDeTexto = (id) => ({ id, name: id, createdAt: 1 });

test('histórico: temporária não corta as antigas e erro de leitura não apaga o arquivo', async t => {
  const cheio = dir => path.join(dir, 'text', 'cheio.jsonl');
  const { dir, conectar } = await servidor(t, 19221, dir => {
    fs.mkdirSync(path.join(dir, 'text'));
    fs.writeFileSync(path.join(dir, 'channels.json'), JSON.stringify({ channels: [], textChannels: [canalDeTexto('papo'), canalDeTexto('cheio')] }));
    const msgs = Array.from({ length: 40 }, (_, i) => ({ id: `antiga-${i}`, text: `antiga ${i}`, name: 'Ana', timestamp: 1000 + i }));
    fs.writeFileSync(path.join(dir, 'text', 'papo.jsonl'), linhas(msgs));
    // Mais operações que o limite: a próxima dispara a limpeza do arquivo.
    fs.writeFileSync(cheio(dir), linhas([...msgs, ...Array(1000).fill({ op: 'reactions', id: 'antiga-0', reactions: {} })]));
  });
  const ana = await conectar();
  assert.equal((await ana.pedir('text-message', { channelId: 'papo', text: '/t 500 temporária' })).success, true);
  const outros = await Promise.all(Array.from({ length: 10 }, () => conectar()));
  // 49 novas: a temporária fica sendo a mais antiga da primeira página.
  for (let i = 0; i < 49; i++) assert.equal((await outros[i % 10].pedir('text-message', { channelId: 'papo', text: `nova ${i}` })).success, true);
  const um = await ana.pedir('text-history', { channelId: 'papo' });
  assert.equal(um.messages[0].text, 'temporária');
  assert.equal(um.hasMore, true);
  const dois = await ana.pedir('text-history', { channelId: 'papo', before: um.messages[0].id });
  assert.deepEqual([dois.messages.length, dois.messages.at(-1).text, dois.hasMore], [40, 'antiga 39', false]);
  // Depois de reiniciar o servidor a temporária não existe mais: vale a data que o app manda.
  const tres = await ana.pedir('text-history', { channelId: 'papo', before: 'sumiu', beforeAt: um.messages[0].timestamp });
  assert.equal(tres.messages.length, 40);

  fs.chmodSync(cheio(dir), 0o200); // aceita escrever no fim, mas não ler
  await ana.pedir('message-react', { scope: 'text', channelId: 'cheio', messageId: 'antiga-39', emoji: '👍' });
  const falhou = await ana.pedir('text-history', { channelId: 'cheio', before: 'antiga-39' });
  assert.equal(falhou.success, false, 'avisa o erro em vez de dizer que o histórico acabou');
  fs.chmodSync(cheio(dir), 0o600);
  assert.equal((await ana.pedir('text-history', { channelId: 'cheio' })).messages.length, 40);
  assert.match(fs.readFileSync(cheio(dir), 'utf8'), /antiga 20/);
});

test('imagem apagada sai do disco, "__" não entra no canal e canal apagado devolve a aposta', async t => {
  const { dir, conectar } = await servidor(t, 19222, dir => {
    const fichas = new FichasStore(dir), ouvintes = {}, users = new Map([['s', {}]]);
    const socket = { id: 's', on(ev, fn) { ouvintes[ev] = fn; }, emit() {} };
    const apostas = criarApostas({ io: { sockets: { sockets: new Map([['s', socket]]) } }, channels: new Map([['bolao', { users }]]), fichas, diretorio: dir });
    apostas.conectar(socket, { channelId: 'bolao', name: 'Ana', accessId: 'Ana', accountId: 'Ana' });
    const pedir = d => { let r; ouvintes.aposta({ canal: 'bolao', ...d }, x => { r = x; }); return r; };
    assert.ok(!pedir({ acao: 'criar', titulo: 'Quem ganha?', opcoes: ['Eu', 'Ele'], segundos: 1800 }).erro);
    const id = pedir({ acao: 'ver' }).aposta.id;
    assert.ok(!pedir({ acao: 'palpitar', id, opcao: 'o1', valor: 100 }).erro);
    assert.equal(fichas.resumo('Ana').saldo, 900);
    fs.writeFileSync(path.join(dir, 'channels.json'), JSON.stringify({ channels: [{ id: 'bolao', name: 'bolao', createdAt: 1 }], textChannels: [] }));
  });
  const saldo = () => JSON.parse(fs.readFileSync(path.join(dir, 'fichas.json'), 'utf8')).carteiras.Ana.saldo;
  const dono = await conectar(), bia = await conectar();
  assert.equal((await dono.pedir('owner-claim', { key: 'segredo-dono' })).success, true);
  assert.equal(saldo(), 900);
  assert.equal((await dono.pedir('delete-channel', { channelId: 'bolao' })).success, true);
  assert.equal(saldo(), 1000);

  await dono.entrar('geral', 'dono');
  assert.equal((await bia.entrar('geral__x', 'bia')).channelId, 'geral_x');
  await bia.entrar('geral', 'bia');
  const chegou = new Promise(r => bia.once('chat-message', r));
  const mandou = await bia.pedir('chat-image', { channelId: 'geral', mime: 'image/png', data: Buffer.from(PNG, 'base64') });
  assert.equal(mandou.success, true, mandou.error);
  const msg = await chegou;
  const arquivo = path.join(dir, 'chat-images', msg.image.url.split('/').pop());
  assert.ok(fs.existsSync(arquivo));
  const apagou = await dono.pedir('message-delete', { scope: 'call', channelId: 'geral', messageId: msg.id });
  assert.equal(apagou.success, true, apagou.error);
  for (let i = 0; i < 20 && fs.existsSync(arquivo); i++) await espera(50);
  assert.ok(!fs.existsSync(arquivo));
});

test('senha da sala e chave de dono têm limite de tentativas, e quem já entrou continua entrando', async t => {
  const { conectar } = await servidor(t, 19223);
  const dono = await conectar({ profileId: 'dono' });
  assert.equal((await dono.pedir('owner-claim', { key: 'segredo-dono' })).success, true);
  assert.equal((await dono.pedir('admin-set-room-password', { password: 'certa-1234' })).success, true);
  const membro = client(dono.io.uri, { transports: ['websocket'], reconnection: false, forceNew: true, autoConnect: false, auth: { profileId: 'amigo-perfil-0001', roomPassword: 'certa-1234' } });
  t.after(() => membro.close());
  const chave = new Promise(r => membro.once('member-key', r));
  membro.connect();
  const { key } = await chave;
  const razoes = [];
  for (let i = 0; i < 12; i++) await conectar({ roomPassword: `chute-${i}` }).catch(e => razoes.push(e.data.reason));
  assert.deepEqual([razoes[0], razoes.at(-1)], ['wrong', 'rate-limited']);
  await assert.rejects(conectar({ roomPassword: 'certa-1234' }), e => e.data.reason === 'rate-limited');
  const amigo = await conectar({ profileId: 'amigo-perfil-0001', memberKey: key });
  let r;
  for (let i = 0; i < 11; i++) r = await amigo.pedir('owner-recover', { key: `chute-${i}` });
  assert.match(r.error, /Muitas tentativas/);
});

test('arquivo de dados ilegível é guardado com outro nome; porta ocupada encerra o servidor', async t => {
  const { dir, url } = await servidor(t, 19224, dir => fs.writeFileSync(path.join(dir, 'channels.json'), '{"channels": [ quebrado'));
  const copia = fs.readdirSync(dir).find(f => f.startsWith('channels.json.ilegivel-'));
  assert.match(fs.readFileSync(path.join(dir, copia), 'utf8'), /quebrado/);
  assert.equal(guardarIlegivel(path.join(dir, 'nao-existe'), { code: 'ENOENT' }), false);
  const outro = spawn('node', ['server/server.js'], { env: { ...process.env, PORT: new URL(url).port, TELINHA_MUSIC: '0' }, stdio: 'ignore' });
  t.after(() => outro.kill());
  const codigo = await Promise.race([new Promise(r => outro.once('exit', r)), espera(8000).then(() => 'continuou vivo')]);
  assert.equal(codigo, 1);
});

test('a interface é servida com o tipo certo e nada fora da pasta pública escapa', async t => {
  const { url } = await servidor(t, 19225);
  const tipo = async caminho => { const r = await fetch(url + caminho); return [r.status, r.headers.get('content-type') || '']; };
  for (const [caminho, esperado] of [['/', /text\/html/], ['/app.js', /javascript/], ['/style.css', /text\/css/]]) {
    const [status, mime] = await tipo(caminho);
    assert.equal(status, 200, caminho);
    assert.match(mime, esperado, caminho);
  }
  assert.equal((await tipo('/nao-existe.html'))[0], 404);
  assert.ok((await tipo('/..%2f..%2f..%2fetc/passwd'))[0] >= 400);
  assert.equal((await fetch(url + '/', { method: 'HEAD' })).status, 200);
});
