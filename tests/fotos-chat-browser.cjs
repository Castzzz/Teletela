// Fotos no canal, na call e no privado: sem lupa por cima, com zoom ao abrir e menu do botão direito (copiar, baixar).
// Rodar: npm run teste:tela -- tests/fotos-chat-browser.cjs   (PRINTS=/pasta salva as telas)
const { app, BrowserWindow, ipcMain, clipboard } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os'), assert = require('node:assert/strict');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme(); app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-fotos-'));
app.setPath('userData', path.join(pasta, 'electron'));
Object.assign(process.env, { TELINHA_DATA_DIR: path.join(pasta, 'dados'), OWNER_KEY: 'segredo-dono', SFU_SECRET: '', TELINHA_MUSIC: '0' });
const wait = ms => new Promise(r => setTimeout(r, ms));
const js = (win, src) => win.webContents.executeJavaScript(src, true);
const until = async (win, expr) => { for (let i = 0; i < 160; i++) { if (await js(win, expr).catch(() => false)) return; await wait(50); } throw new Error('O estado não chegou: ' + expr); };
const click = (win, sel) => js(win, `document.querySelector(${JSON.stringify(sel)}).click();void 0`);
const exige = async (win, expr, msg) => { if (!await js(win, expr)) throw new Error(msg); };
const print = async (win, nome) => { if (process.env.PRINTS) { await wait(350); fs.writeFileSync(path.join(process.env.PRINTS, nome + '.png'), (await win.webContents.capturePage()).toPNG()); } };
// mouse e teclado de verdade, pra pegar o que estiver tapado ou inerte
const mouse = async (win, x, y, button = 'left') => {
  const c = win.webContents; c.sendInputEvent({ type: 'mouseMove', x, y });
  c.sendInputEvent({ type: 'mouseDown', x, y, button, clickCount: 1 }); c.sendInputEvent({ type: 'mouseUp', x, y, button, clickCount: 1 }); await wait(120);
};
const esc = async win => { for (const type of ['keyDown', 'keyUp']) win.webContents.sendInputEvent({ type, keyCode: 'Escape' }); await wait(150); };
const meio = (win, sel) => js(win, `(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]; })()`);
const MENU = "document.querySelector('.menu-imagem').matches(':popover-open')", FOTO = "document.querySelector('#image-viewer').open && !document.querySelector('#image-viewer').classList.contains('hidden')";
const escala = win => js(win, "new DOMMatrix(getComputedStyle(document.querySelector('#image-viewer-img')).transform).a");
setTimeout(() => { console.error('Tempo esgotado'); app.exit(1); }, 90000);
app.whenReady().then(async () => {
  const prefs = new Map();
  ipcMain.handle('prefs-get', e => prefs.get(e.sender.id) || {});
  ipcMain.handle('prefs-set', (e, patch) => { prefs.set(e.sender.id, { ...prefs.get(e.sender.id), ...patch }); return true; });
  ipcMain.handle('get-game-activity', () => ({ activity: null })); ipcMain.handle('set-global-hotkeys', () => ({}));
  ipcMain.handle('autostart-get', () => ({ supported: false })); ipcMain.handle('gpu-get', () => null); ipcMain.handle('system-idle-seconds', () => 0);
  const backend = await import('../server/server.js'); const server = await backend.startServer(0, '127.0.0.1');
  async function abrir(name) {
    const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: 'fotos-' + name, preload: path.join(__dirname, '../electron/preload.cjs'), offscreen: true, backgroundThrottling: false } });
    prefs.set(win.webContents.id, { visual: 'classico', profile: { id: 'fotos-' + name, name, color: '#2f9e44' }, seenWhatsNew: '99', micOn: false });
    handleAppProtocol(win.webContents.session); await win.loadURL(roomUrl('http://127.0.0.1:' + server.address().port));
    await until(win, 'Boolean(window.appState?.myId && document.querySelector("#channel-geral"))');
    await js(win, "document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0");
    win.setSize(1921, 1080); await wait(100); win.setSize(1920, 1080);
    win.webContents.debugger.attach(); await win.webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true }); // janela sem monitor não tem foco, e copiar exige
    return win;
  }
  const a = await abrir('Ana');
  // JPG grande: copiar precisa converter pra PNG
  const colar = (win, campo) => js(win, `(async () => {
    const c = document.createElement('canvas'); c.width = 1600; c.height = 1000; const x = c.getContext('2d');
    x.fillStyle = '#1c7ed6'; x.fillRect(0, 0, 1600, 1000); x.fillStyle = '#ffd43b'; x.fillRect(200, 200, 500, 400); x.font = '120px sans-serif'; x.fillText('FOTO', 900, 500);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)), d = new DataTransfer(); d.items.add(new File([blob], 'praia.jpg', { type: 'image/jpeg' }));
    document.querySelector('${campo}').dispatchEvent(new ClipboardEvent('paste', { bubbles: true, clipboardData: d }));
  })()`);
  // confere uma foto já na tela, em qualquer lugar do app
  async function conferir(win, foto, nome) {
    await until(win, `document.querySelector('${foto}')?.naturalWidth === 1600`); await wait(200);
    await exige(win, `getComputedStyle(document.querySelector('${foto}')).cursor === 'pointer'`, nome + ': a lupa ainda aparece por cima da foto');
    const [x, y] = await meio(win, foto);
    // botão direito: abre, Esc fecha só o menu, clique fora fecha
    await mouse(win, x, y, 'right'); await exige(win, MENU, nome + ': o botão direito não abriu o menu'); await print(win, nome + '-menu');
    await exige(win, `(() => { const m = document.querySelector('.menu-imagem'), r = m.getBoundingClientRect(); return m.querySelectorAll('button:not([hidden])').length === 3 && m.contains(document.elementFromPoint(r.left + 20, r.top + 20)); })()`, nome + ': menu tapado');
    await esc(win); await exige(win, `!(${MENU}) && document.querySelector('${foto}').checkVisibility()`, nome + ': o Esc devia fechar só o menu');
    await mouse(win, x, y, 'right'); await mouse(win, 5, 5); await exige(win, `!(${MENU})`, nome + ': clicar fora não fechou o menu');
    // copiar
    clipboard.clear(); await mouse(win, x, y, 'right'); await mouse(win, ...await meio(win, '[data-imagem=copiar]'));
    await until(win, "/Copiada/.test(document.querySelector('[data-imagem=copiar]').textContent)");
    assert.deepEqual(clipboard.readImage().getSize(), { width: 1600, height: 1000 }, nome + ': a imagem copiada não é a da foto');
    await until(win, `!(${MENU})`); await exige(win, "document.querySelector('[data-imagem=copiar]').textContent === 'Copiar imagem'", 'O texto do menu não voltou');
    // baixar
    const arquivo = path.join(pasta, nome + '.jpg');
    const baixou = new Promise((ok, erro) => win.webContents.session.once('will-download', (_e, item) => { item.setSavePath(arquivo); item.once('done', (_ev, s) => s === 'completed' ? ok(item.getFilename()) : erro(Error(s))); }));
    await mouse(win, x, y, 'right'); await mouse(win, ...await meio(win, '[data-imagem=baixar]')); await baixou; assert.ok(fs.statSync(arquivo).size > 1000);
    // abrir e dar zoom
    await mouse(win, x, y); await exige(win, FOTO, nome + ': o clique não abriu a foto'); await print(win, nome + '-aberta');
    const [cx, cy] = await meio(win, '#image-viewer-img');
    await exige(win, `document.elementFromPoint(${cx}, ${cy}).id === 'image-viewer-img' && getComputedStyle(document.querySelector('#image-viewer-img')).cursor === 'zoom-in'`, nome + ': a foto aberta devia ter a lupa e ficar na frente');
    await mouse(win, cx + 200, cy); await wait(250); assert.ok(await escala(win) >= 2.4, nome + ': o clique não aproximou'); await print(win, nome + '-zoom');
    // arrastar move sem fechar nem tirar o zoom
    const antes = (await meio(win, '#image-viewer-img'))[0], c = win.webContents;
    c.sendInputEvent({ type: 'mouseDown', x: cx, y: cy, button: 'left', clickCount: 1 });
    for (const d of [40, 90, 150]) c.sendInputEvent({ type: 'mouseMove', x: cx + d, y: cy, modifiers: ['leftButtonDown'] });
    c.sendInputEvent({ type: 'mouseUp', x: cx + 150, y: cy, button: 'left', clickCount: 1 }); await wait(250);
    assert.ok((await meio(win, '#image-viewer-img'))[0] - antes > 100 && await escala(win) >= 2.4, nome + ': arrastar não moveu a foto');
    await mouse(win, cx, cy); await wait(250); assert.equal(await escala(win), 1, nome + ': o segundo clique devia voltar ao tamanho normal');
    // com a foto aberta: menu e Esc em ordem (menu, foto, conversa)
    await mouse(win, cx, cy, 'right'); await exige(win, `${MENU} && document.querySelector('[data-imagem=abrir]').hidden`, nome + ': menu na foto aberta');
    clipboard.clear(); await mouse(win, ...await meio(win, '[data-imagem=copiar]')); await until(win, `!(${MENU})`); assert.equal(clipboard.readImage().getSize().width, 1600);
    await mouse(win, cx, cy, 'right'); await esc(win); await exige(win, `!(${MENU}) && ${FOTO}`, nome + ': o Esc no menu fechou a foto junto');
    clipboard.clear(); await mouse(win, ...await meio(win, '#image-viewer-copy')); await until(win, "document.querySelector('#image-viewer-copy').textContent === 'Copiada!'"); assert.equal(clipboard.readImage().getSize().width, 1600);
    await esc(win); await exige(win, `!document.querySelector('#image-viewer').open && document.querySelector('#image-viewer').classList.contains('hidden') && document.querySelector('${foto}').checkVisibility()`, nome + ': o Esc devia fechar só a foto');
    await mouse(win, x, y); await mouse(win, 12, 500); await exige(win, "!document.querySelector('#image-viewer').open", nome + ': clicar fora não fechou a foto');
  }
  // canal de texto e chat da call
  await click(a, '#channel-geral .channel-row'); await until(a, "Boolean(appState.currentChannelId) && !document.querySelector('#chat-input').disabled");
  if (!await js(a, "Boolean(document.querySelector('#chat-input').offsetParent)")) await click(a, '#btn-toggle-chat');
  await colar(a, '#chat-input'); await until(a, "!document.querySelector('#chat-attachment-draft').hidden"); await js(a, "document.querySelector('#chat-form').requestSubmit();void 0");
  await conferir(a, '.chat-image', 'chat');
  for (const [nome, code] of [['claro', "document.documentElement.dataset.theme='claro'"], ['vidro', "delete document.documentElement.dataset.theme;document.querySelector('input[name=visual][value=vidro]').click()"]]) {
    await js(a, code + ';void 0'); await wait(900); await mouse(a, ...await meio(a, '.chat-image'), 'right'); await exige(a, MENU, 'Menu no ' + nome); await print(a, 'menu-' + nome); await esc(a);
  }
  await js(a, "document.querySelector('input[name=visual][value=classico]').click();void 0"); await wait(500);
  // privado: a conversa é uma janela modal, e a foto e o menu precisam abrir por cima dela
  const b = await abrir('Bia');
  await require('./conta-atividades.cjs')(a, 'Ana', { click, js, until }); await require('./conta-atividades.cjs')(b, 'Bia', { click, js, until });
  for (const win of [a, b]) { await until(win, "!document.querySelector('#friends-open').disabled"); await click(win, '#friends-open'); await until(win, "!document.querySelector('#friends-content').classList.contains('hidden')"); }
  await js(a, "document.querySelector('#friend-username').value='@bia_teste';document.querySelector('#friends-form').requestSubmit();void 0");
  await until(b, 'Boolean(document.querySelector("#friends-incoming button"))'); await click(b, '#friends-incoming button');
  await until(a, "document.querySelector('#friends-list').textContent.includes('Online')"); await click(a, '[data-filter=friends]');
  await click(a, '#friends-list [aria-label^="Conversar"]'); await until(a, "document.querySelector('#dm-dialog').open && !document.querySelector('#dm-thread').hidden");
  await colar(a, '#dm-input'); await until(a, "!document.querySelector('#dm-attachment-draft').hidden"); await js(a, "document.querySelector('#dm-compose').requestSubmit();void 0");
  await conferir(a, '.dm-image', 'privado');
  await exige(a, "document.querySelector('#dm-dialog').open", 'A conversa fechou junto com a foto');
  backend.io.close(); console.log('Fotos do chat ok'); app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
