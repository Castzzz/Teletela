// O que mandaram, editaram ou apagaram enquanto o app estava sem conexão aparece ao voltar.
const { app, BrowserWindow } = require('electron');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { io } = require('socket.io-client');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');

const raiz = path.join(__dirname, '..'), porta = '19230', url = `http://127.0.0.1:${porta}`;
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-reconexao-'));
const espera = ms => new Promise(r => setTimeout(r, ms));
app.setPath('userData', path.join(pasta, 'electron'));
app.on('window-all-closed', () => {});
registerAppScheme();

let servidor;
async function abrirServidor() {
  servidor = spawn('node', ['server/server.js'], { cwd: raiz, env: { ...process.env, PORT: porta, TELINHA_DATA_DIR: path.join(pasta, 'dados'), TELINHA_MUSIC: '0' }, stdio: 'ignore' });
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`${url}/api/health`)).ok) return; } catch {} await espera(100); }
  throw new Error('servidor não subiu');
}
async function fecharServidor() { const fim = new Promise(r => servidor.once('exit', r)); servidor.kill(); await fim; }
const conectar = () => new Promise((ok, falha) => {
  const s = io(url, { transports: ['websocket'], reconnection: false, forceNew: true, auth: { profileId: 'beto-perfil-0001' } });
  s.pedir = (evento, dados) => s.timeout(5000).emitWithAck(evento, dados);
  s.once('connect', () => ok(s)); s.once('connect_error', falha);
});

async function main() {
  fs.mkdirSync(path.join(pasta, 'dados', 'text'), { recursive: true });
  const antigas = Array.from({ length: 60 }, (_, i) => ({ id: `m${i}`, text: `mensagem ${i}`, name: 'Ana', timestamp: Date.now() - 1e6 + i * 1000 }));
  fs.writeFileSync(path.join(pasta, 'dados', 'channels.json'), JSON.stringify({ channels: [], textChannels: ['papo', 'outro'].map(id => ({ id, name: id, createdAt: 1 })) }));
  for (const id of ['papo', 'outro']) fs.writeFileSync(path.join(pasta, 'dados', 'text', `${id}.jsonl`), antigas.map(m => JSON.stringify(m)).join('\n') + '\n');
  await abrirServidor();
  const janela = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { offscreen: true, backgroundThrottling: false } });
  handleAppProtocol(janela.webContents.session);
  await janela.loadURL(roomUrl(url));
  const js = codigo => janela.webContents.executeJavaScript(codigo);
  const ate = async (codigo, ms = 15000) => { for (let t = 0; t < ms; t += 100) { if (await js(codigo)) return; await espera(100); } throw new Error(`não chegou: ${codigo}`); };
  const abrir = async id => { await ate(`Boolean(document.querySelector('[data-text-channel-id="${id}"] .channel-row'))`); await js(`document.querySelector('[data-text-channel-id="${id}"] .channel-row').click();void 0`); };
  const tem = texto => `document.querySelector('#chat-messages').textContent.includes(${JSON.stringify(texto)})`;
  await abrir('outro'); await ate(tem('mensagem 59'));
  await abrir('papo'); await ate(tem('mensagem 59'));
  const antes = await js('appState.myId');

  await fecharServidor();
  // Enquanto o app está fora: uma mensagem apagada e uma nova em cada canal.
  for (const id of ['papo', 'outro']) fs.appendFileSync(path.join(pasta, 'dados', 'text', `${id}.jsonl`),
    [{ op: 'delete', id: 'm58' }, { id: `nova-${id}`, text: `durante a queda ${id}`, name: 'Beto', timestamp: Date.now() }].map(l => JSON.stringify(l)).join('\n') + '\n');
  await abrirServidor();
  await ate(`Boolean(appState.myId) && appState.myId !== ${JSON.stringify(antes)}`, 25000);
  await ate(tem('durante a queda papo'));
  assert.equal(await js(tem('mensagem 58')), false, 'a apagada sai da tela');
  assert.equal(await js(`document.querySelectorAll('#chat-messages .chat-msg').length === new Set(appState.textMessages.get('papo').messages.map(m => m.id)).size`), true, 'nada repetido');
  const beto = await conectar();
  assert.equal((await beto.pedir('text-message', { channelId: 'papo', text: 'depois da queda' })).success, true);
  await ate(tem('depois da queda'));
  beto.close();
  await abrir('outro'); await ate(tem('durante a queda outro'));
  console.log('reconexão: mensagens perdidas voltam no canal aberto e nos outros');
}
const limite = setTimeout(() => { console.error('passou do tempo'); servidor?.kill(); app.exit(1); }, 70000);
app.whenReady().then(main).then(() => 0, erro => { console.error(erro); return 1; }).then(async codigo => {
  clearTimeout(limite);
  if (servidor?.exitCode == null) await fecharServidor();
  fs.rmSync(pasta, { recursive: true, force: true });
  app.exit(codigo);
});
