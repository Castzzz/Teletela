// Tamanho do texto do chat e zoom do app, com o preload de verdade.
const { app, BrowserWindow, ipcMain } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-leitura-')), PRINTS = process.env.PRINTS;
process.env.TELINHA_DATA_DIR = path.join(pasta, 'dados');
app.setPath('userData', path.join(pasta, 'electron'));
app.on('window-all-closed', () => {});
registerAppScheme();
const espera = ms => new Promise(r => setTimeout(r, ms));

app.whenReady().then(async () => {
  let saida = 0, prefs = { profile: { id: 'leitura-perfil-0001', name: 'Cast', color: '#5865F2' }, visual: 'classico' };
  ipcMain.handle('prefs-get', () => prefs);
  ipcMain.handle('prefs-set', (_e, patch) => { prefs = { ...prefs, ...patch }; return true; });
  for (const canal of ['autostart-get', 'gpu-get', 'system-idle-seconds', 'get-game-activity', 'set-global-hotkeys', 'controle-checar', 'share-options-get']) ipcMain.handle(canal, () => ({}));
  try {
    const servidor = await (await import('../server/server.js')).startServer(0, '127.0.0.1'), url = roomUrl('http://127.0.0.1:' + servidor.address().port);
    const w = new BrowserWindow({ width: 1440, height: 900, show: false, webPreferences: { partition: 'leitura', preload: path.join(__dirname, '../electron/preload.cjs'), offscreen: true, backgroundThrottling: false } });
    handleAppProtocol(w.webContents.session); w.webContents.setAudioMuted(true);
    const js = c => w.webContents.executeJavaScript(c);
    const ate = async c => { for (let i = 0; i < 200; i++) { if (await js(c)) return; await espera(50); } throw new Error('não chegou: ' + c); };
    const abrir = async () => {
      await w.loadURL(url); w.setSize(1441, 900); await espera(100); w.setSize(1440, 900);
      await ate('Boolean(window.appState?.myId && document.querySelector("#channel-geral .channel-row"))');
      await js("document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.add('hidden')); document.querySelector('#channel-geral .channel-row').click(); void 0");
      await ate('appState.currentChannelId === "geral"');
    };
    const print = async nome => { if (PRINTS) { await espera(400); fs.mkdirSync(PRINTS, { recursive: true }); fs.writeFileSync(path.join(PRINTS, nome + '.png'), (await w.webContents.capturePage()).toPNG()); } };
    const escolher = (id, v) => js(`{ const s = document.querySelector('${id}'); s.value = '${v}'; s.dispatchEvent(new Event('change')); } void 0`);
    const fonte = s => js(`parseFloat(getComputedStyle(document.querySelector('${s}')).fontSize)`);
    const tecla = k => js(`window.dispatchEvent(new KeyboardEvent('keydown', { key: '${k}', ctrlKey: true, bubbles: true, cancelable: true })); void 0`);
    const zoom = () => Math.round(w.webContents.getZoomFactor() * 100);

    await abrir();
    await js("document.querySelector('#chat-input').value = 'Oi, galera! Alguém pra uma partida?'; document.querySelector('#chat-form').requestSubmit(); void 0");
    await ate("Boolean(document.querySelector('.chat-msg .chat-text'))");
    assert.deepEqual([await fonte('.chat-msg .chat-text'), await fonte('.chat-author'), zoom()], [13.5, 13.5, 100], 'sem mexer, tudo igual a antes');

    await escolher('#select-chat-text', 150);
    assert.deepEqual([await fonte('.chat-msg .chat-text'), await fonte('.chat-author'), await fonte('#chat-input')], [20.25, 20.25, 20.25]);
    await print('texto-150');
    assert.equal(await js("document.querySelector('#app-zoom-setting').classList.contains('hidden')"), false, 'no app o zoom aparece');
    for (const [k, espero] of [['+', 110], ['=', 125], ['-', 110], ['0', 100]]) { await tecla(k); await espera(120); assert.equal(zoom(), espero, 'Ctrl ' + k); assert.equal(await js("document.querySelector('#select-app-zoom').value"), String(espero)); }
    for (const v of [75, 150]) {
      await escolher('#select-app-zoom', v); await espera(400);
      assert.equal(zoom(), v);
      assert.ok(await js('document.documentElement.scrollWidth <= innerWidth + 1'), `a ${v}% nada passa da largura`);
      await print('zoom-' + v);
    }
    await abrir();
    assert.deepEqual([zoom(), await fonte('#chat-input')], [150, 20.25], 'continua depois de abrir de novo');
    prefs = { ...prefs, appZoom: 9000, chatTexto: 'x' }; await abrir();
    assert.deepEqual([zoom(), await js("getComputedStyle(document.documentElement).getPropertyValue('--chat-escala').trim()")], [100, '1'], 'valor estragado volta ao normal');
    console.log('Leitura ok');
  } catch (erro) { console.error('FALHOU', erro); saida = 1; }
  fs.rmSync(pasta, { recursive: true, force: true, maxRetries: 5 }); app.exit(saida);
});
