// Spoiler no chat e no privado, e foto ou vídeo nos avisos e nos relatos de bug: tapado até clicar, sem vazar.
// Rodar: npm run teste:tela -- tests/spoiler-browser.cjs   (PRINTS=/pasta salva as telas)
const { app, BrowserWindow, ipcMain } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme(); app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-spoiler-tela-'));
app.setPath('userData', path.join(pasta, 'electron'));
Object.assign(process.env, { TELINHA_DATA_DIR: path.join(pasta, 'dados'), OWNER_KEY: 'segredo-dono', SFU_SECRET: '', TELINHA_MUSIC: '0' });
const wait = ms => new Promise(r => setTimeout(r, ms));
const js = (win, src) => win.webContents.executeJavaScript(src);
const until = async (win, expr) => { for (let i = 0; i < 120; i++) { if (await js(win, expr)) return; await wait(50); } throw new Error('O estado não chegou: ' + expr); };
const click = (win, sel) => js(win, `document.querySelector(${JSON.stringify(sel)}).click();void 0`);
const exige = async (win, expr, msg) => { if (!await js(win, expr)) throw new Error(msg); };
const print = async (win, nome) => { if (process.env.PRINTS) { await wait(350); fs.writeFileSync(path.join(process.env.PRINTS, nome + '.png'), (await win.webContents.capturePage()).toPNG()); } };
setTimeout(() => { console.error('Tempo esgotado'); app.exit(1); }, 90000);
app.whenReady().then(async () => {
  const prefs = new Map();
  ipcMain.handle('prefs-get', e => prefs.get(e.sender.id) || {});
  ipcMain.handle('prefs-set', (e, patch) => { prefs.set(e.sender.id, { ...prefs.get(e.sender.id), ...patch }); return true; });
  ipcMain.handle('get-game-activity', () => ({ activity: null })); ipcMain.handle('set-global-hotkeys', () => ({}));
  ipcMain.handle('autostart-get', () => ({ supported: false })); ipcMain.handle('gpu-get', () => null); ipcMain.handle('system-idle-seconds', () => 0);
  const backend = await import('../server/server.js'); const server = await backend.startServer(0, '127.0.0.1');
  async function abrir(name, color, visual) {
    const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: 'sug-' + name, preload: path.join(__dirname, '../electron/preload.cjs'), offscreen: true, backgroundThrottling: false } });
    win.webContents.on('console-message', ev => { if (ev.level === 'error') console.log(name, ev.message); });
    prefs.set(win.webContents.id, { visual, profile: { id: 'spoiler-tela-' + name, name, color }, seenWhatsNew: '99', micOn: false });
    handleAppProtocol(win.webContents.session); await win.loadURL(roomUrl('http://127.0.0.1:' + server.address().port));
    await until(win, 'Boolean(window.appState?.myId && document.querySelector("#channel-geral"))');
    await js(win, "document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0");
    win.setSize(1921, 1080); await wait(100); win.setSize(1920, 1080);
    return win;
  }
  const dono = await abrir('Cast', '#e8590c', 'classico'), amigo = await abrir('Bia', '#2f9e44', 'classico');
  // Foto e vídeo de verdade, feitos na própria tela, entram pelo mesmo seletor de arquivo.
  const anexar = (win, seletor, video) => js(win, `(async () => {
    const c = document.createElement('canvas'); c.width = 640; c.height = 360; const x = c.getContext('2d');
    const pintar = n => { x.fillStyle = '#2b8a3e'; x.fillRect(0, 0, 640, 360); x.fillStyle = '#ffd43b'; x.fillRect(60 + n * 20, 80, 200, 200); x.font = '48px sans-serif'; x.fillText('VEM AI', 340, 200); };
    pintar(0); let blob;
    if (${video}) {
      const rec = new MediaRecorder(c.captureStream(20), { mimeType: 'video/webm' }), partes = []; rec.ondataavailable = e => partes.push(e.data);
      const fim = new Promise(r => { rec.onstop = r; }); rec.start(); for (let n = 0; n < 12; n++) { pintar(n); await new Promise(r => setTimeout(r, 50)); } rec.stop(); await fim;
      blob = new Blob(partes, { type: 'video/webm' });
    } else blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const dt = new DataTransfer(); dt.items.add(new File([blob], ${video} ? 'final.webm' : 'final.png', { type: blob.type }));
    const campo = document.querySelector('${seletor}'); campo.files = dt.files; campo.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  const escrever = (win, sel, t) => js(win, `(() => { const c = document.querySelector('${sel}'); c.value = ${JSON.stringify(t)}; c.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  const fecharConfig = win => js(win, "document.querySelector('#modal-settings').classList.add('hidden');void 0");
  for (const win of [dono, amigo]) { await click(win, '#channel-geral .channel-row'); await until(win, 'Boolean(appState.currentChannelId)'); }
  await until(amigo, "!document.querySelector('#chat-input').disabled");
  if (!await js(amigo, "Boolean(document.querySelector('#chat-input').offsetParent)")) for (const win of [dono, amigo]) await click(win, '#btn-toggle-chat');
  // o botão do olho tapa o trecho selecionado
  await js(amigo, "(() => { const c = document.querySelector('#chat-input'); c.value = 'no fim o moinho cai'; c.setSelectionRange(7, 19); document.querySelector('#btn-chat-spoiler').click(); })()");
  await exige(amigo, "document.querySelector('#chat-input').value === 'no fim ||o moinho cai||'", 'O botão não tapou a seleção');
  await escrever(amigo, '#chat-input', 'no fim ||o moinho cai|| e tem ||https://exemplo.com/final||'); await js(amigo, "document.querySelector('#chat-form').requestSubmit();void 0");
  await until(dono, "document.querySelectorAll('.chat-msg .spoiler').length === 2");
  await exige(dono, "getComputedStyle(document.querySelector('.spoiler-dentro')).visibility === 'hidden' && !document.querySelector('.chat-msg chat-link-preview')", 'O trecho ou a prévia do link vazou');
  await js(dono, "window.abriu = 0; window.open = () => { window.abriu++; }; document.querySelectorAll('.chat-msg .spoiler')[1].click(); void 0");
  await exige(dono, "document.querySelectorAll('.chat-msg .spoiler.aberto').length === 1 && !window.abriu", 'O primeiro clique só devia abrir');
  // reagir redesenha: o aberto continua aberto e o fechado continua fechado
  await js(amigo, "(() => { const id = document.querySelector('.chat-msg').dataset.msgId; window.appState && document.querySelector('.chat-msg [data-act=react]').click(); return id; })()");
  await until(amigo, "Boolean(document.querySelector('#msg-react-popover [data-emoji]'))"); await click(amigo, '#msg-react-popover [data-emoji]');
  await until(dono, "Boolean(document.querySelector('.chat-reaction'))");
  await exige(dono, "document.querySelectorAll('.chat-msg .spoiler.aberto').length === 1 && document.querySelectorAll('.chat-msg .spoiler:not(.aberto)').length === 1", 'Reagir mexeu nos spoilers');
  // foto com spoiler no chat
  await anexar(amigo, '#input-chat-image', false); await until(amigo, "Boolean(document.querySelector('#chat-attachment-draft .draft-spoiler input'))");
  await click(amigo, '#chat-attachment-draft .draft-spoiler input'); await print(amigo, 'chat-rascunho');
  await js(amigo, "document.querySelector('#chat-form').requestSubmit();void 0");
  await until(dono, "Boolean(document.querySelector('.chat-msg .spoiler-midia .chat-image'))"); await print(dono, 'chat-tapado');
  await click(dono, '.chat-msg .spoiler-midia');
  await exige(dono, "document.querySelector('#image-viewer').classList.contains('hidden') && getComputedStyle(document.querySelector('.chat-image')).visibility === 'visible'", 'Primeiro clique abre no lugar, sem ampliar');
  await until(dono, "document.querySelector('.chat-image').naturalWidth > 0"); await click(dono, '.chat-image');
  await exige(dono, "!document.querySelector('#image-viewer').classList.contains('hidden')", 'Depois de aberta, a foto amplia normal'); await click(dono, '#image-viewer-close');
  await print(dono, 'chat-aberto');
  await js(amigo, "document.querySelector('input[name=visual][value=vidro]').click();void 0"); await wait(2100);
  await anexar(amigo, '#input-chat-image', true); await until(amigo, "Boolean(document.querySelector('#chat-attachment-draft .draft-spoiler input'))"); await click(amigo, '#chat-attachment-draft .draft-spoiler input');
  await js(amigo, "document.querySelector('#chat-form').requestSubmit();void 0"); await until(amigo, "Boolean(document.querySelector('.chat-msg .spoiler-midia video'))"); await print(amigo, 'chat-vidro-tapado');
  await click(amigo, '.chat-msg:last-child .spoiler-midia'); await until(amigo, "document.querySelector('.chat-msg .spoiler-midia.aberto video').readyState >= 1"); await print(amigo, 'chat-vidro-aberto');

  // aviso com vídeo em spoiler
  await js(dono, "document.querySelector('#btn-open-settings').click();document.querySelector('#input-admin-key').value='segredo-dono';document.querySelector('#btn-admin-login').click();void 0");
  await until(dono, "!document.querySelector('#settings-tab-avisos').classList.contains('hidden')"); await click(dono, '#settings-tab-avisos');
  await click(dono, '[name=aviso-tipo][value=aviso]'); await escrever(dono, '#aviso-texto', 'Tem novidade chegando na próxima: ||a fazenda ganha um rio||');
  await anexar(dono, '#aviso-arquivo', true); await until(dono, "Boolean(document.querySelector('#aviso-anexo .draft-spoiler input'))"); await click(dono, '#aviso-anexo .draft-spoiler input');
  await exige(dono, "document.querySelector('#aviso-previa .aviso-ver').textContent === 'Ver vídeo'", 'A prévia não mostrou o botão do vídeo'); await exige(dono, "document.querySelector('#aviso-anexo .draft-spoiler').getBoundingClientRect().right <= document.querySelector('#aviso-anexo button').getBoundingClientRect().left", 'A opção de spoiler ficou por cima do Remover'); await print(dono, 'aviso-editor');
  await click(dono, '#aviso-publicar'); await until(amigo, "!document.querySelector('#aviso-geral').hidden && !document.querySelector('#aviso-geral .aviso-ver').hidden");
  await until(dono, "document.querySelector('#aviso-anexo').hidden && document.querySelectorAll('#aviso-no-ar-lista li').length === 1");
  await exige(dono, "/com vídeo em spoiler/.test(document.querySelector('#aviso-no-ar-lista small').textContent)", 'O editor não disse que tem vídeo');
  await print(amigo, 'aviso-faixa'); await click(amigo, '#aviso-geral .aviso-ver'); await until(amigo, "document.querySelector('#avisos-lista').matches(':popover-open')"); await exige(amigo, "document.querySelector('#avisos-lista .spoiler-rotulo small').textContent === 'Clique pra ver' && /^Hoje/.test(document.querySelector('#avisos-lista-itens li > div > small').textContent)", 'A data foi parar dentro da capa'); await print(amigo, 'aviso-lista-tapada');
  await click(amigo, '#avisos-lista .spoiler:not(.spoiler-midia)'); await click(amigo, '#avisos-lista .spoiler-midia');
  await until(amigo, "document.querySelector('#avisos-lista video').readyState >= 1"); await wait(5300); // passa pelo redesenho de 5 s
  await exige(amigo, "document.querySelectorAll('#avisos-lista .spoiler.aberto').length === 2", 'O redesenho fechou o spoiler aberto'); await print(amigo, 'aviso-lista-aberta');
  await js(amigo, "document.querySelector('#avisos-lista').hidePopover();void 0");

  // relato com foto
  await click(amigo, '#btn-open-settings'); await click(amigo, '[data-settings-tab=sugestoes]'); await escrever(amigo, '#sug-texto', 'O ovo não aparece, olha o print');
  await anexar(amigo, '#sug-arquivo', false); await until(amigo, "!document.querySelector('#sug-anexo').hidden");
  await exige(amigo, "!document.querySelector('#sug-anexo .draft-spoiler')", 'Relato não tem spoiler'); await print(amigo, 'relato-rascunho'); await click(amigo, '#sug-enviar');
  await click(dono, '[data-settings-tab=sugestoes]'); await until(dono, "Boolean(document.querySelector('.sug-item .midia img')?.naturalWidth)"); await print(dono, 'relato-dono');
  await click(dono, '.sug-item .midia button');
  await exige(dono, "(() => { const v = document.querySelector('#image-viewer'), r = v.getBoundingClientRect(); return !v.classList.contains('hidden') && v.contains(document.elementFromPoint(r.width / 2, r.height / 2)); })()", 'A foto do relato não abriu por cima das configurações');
  await click(dono, '#image-viewer-close'); await fecharConfig(dono); await fecharConfig(amigo);
  dono.setSize(390, 844); await wait(400); await click(dono, '#btn-mobile-avisos'); await wait(150);
  await exige(dono, 'document.documentElement.scrollWidth <= innerWidth', 'Vazou pro lado no celular'); await print(dono, 'aviso-celular');
  backend.io.close(); console.log('Spoiler e mídia ok'); app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
