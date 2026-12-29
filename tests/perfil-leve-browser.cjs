// Conta com foto, banner e som: chegam por endereço (e não em base64), aparecem na tela, seguem no arquivo
// exportado e não quebram quando a conexão cai com o editor de perfil aberto.
// Rodar: npm run teste:tela -- tests/perfil-leve-browser.cjs
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio');
app.commandLine.appendSwitch('use-fake-device-for-media-stream');
app.commandLine.appendSwitch('use-fake-ui-for-media-stream');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-perfil-'));
app.setPath('userData', pasta);
process.env.TELINHA_DATA_DIR = path.join(pasta, 'servidor');
const wait = ms => new Promise(r => setTimeout(r, ms));
const js = (win, src) => win.webContents.executeJavaScript(src);
const until = async (win, expr, vezes = 120) => {
  for (let i = 0; i < vezes; i++) { if (await js(win, expr)) return; await wait(50); }
  throw new Error('O estado não chegou: ' + expr);
};
const click = (win, sel) => js(win, `(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('Seletor ausente: ' + ${JSON.stringify(sel)}); el.click(); })()`);
const certo = (ok, oque) => { if (!ok) throw Error(oque); };
const ENVIOS = [];

app.whenReady().then(async () => {
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  const win = new BrowserWindow({ width: 1400, height: 900, show: false, webPreferences: { partition: 'perfil', offscreen: true, backgroundThrottling: false } });
  win.webContents.setAudioMuted(true); handleAppProtocol(win.webContents.session);
  const estados = [];
  backend.io.on('connection', s => {
    s.use((p, next) => { if (['update-profile', 'join-channel'].includes(p[0])) ENVIOS.push({ ev: p[0], dados: p[1], tam: JSON.stringify(p[1]).length }); next(); });
    s.onAnyOutgoing((ev, d) => { if (ev === 'account-state') estados.push(d); });
  });
  await win.loadURL(roomUrl(`http://127.0.0.1:${server.address().port}`));
  await until(win, 'Boolean(window.appState?.myId && document.querySelector("#channel-geral"))');
  await js(win, "document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0");
  await require('./conta-atividades.cjs')(win, 'Bia', { click, js, until });
  const abrirPerfil = async () => { await click(win, '#btn-open-settings'); await click(win, '[data-settings-tab=perfil]'); await wait(200); };
  const salvar = async () => { const n = ENVIOS.length; await js(win, `document.querySelector('#form-profile').requestSubmit(); void 0`); await until(win, `!document.querySelector('#btn-profile-save').disabled`); await wait(250); return ENVIOS.slice(n).find(e => e.ev === 'update-profile'); };
  // Escolhe uma foto e um banner de verdade pelos campos de arquivo
  await abrirPerfil();
  const escolher = campo => js(win, `(async () => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#e33'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#3e3'; x.fillRect(64, 64, 128, 128);
    const b = await new Promise(r => c.toBlob(r, 'image/png')), t = new DataTransfer(); t.items.add(new File([b], 'a.png', { type: 'image/png' }));
    const i = document.querySelector(${JSON.stringify(campo)}); i.files = t.files; i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  const campos = await js(win, `[...document.querySelectorAll('[data-settings-section=perfil] input[type=file]')].map(i => '#' + i.id)`);
  for (const campo of campos.filter(c => /avatar|banner/.test(c))) {
    await escolher(campo); await until(win, `!document.querySelector('#modal-image-crop').classList.contains('hidden')`);
    await click(win, '#btn-image-crop-save'); await until(win, `document.querySelector('#modal-image-crop').classList.contains('hidden')`);
  }
  const primeiro = await salvar();
  certo(primeiro.dados.avatar?.startsWith('data:image/') && primeiro.dados.banner?.startsWith('data:image/'), 'foto nova tem que ir inteira');

  // Recarrega: a foto vem por endereço e aparece
  let carregou = new Promise(r => win.webContents.once('did-finish-load', r)); win.reload(); await carregou;
  await until(win, `Boolean(window.appState?.myId && document.querySelector('#dock-avatar-wrap img')?.naturalWidth)`);
  const estado = estados.at(-1).profile;
  certo(/^\/api\/avatar\//.test(estado.avatar) && /^\/api\/banner\//.test(estado.banner), 'account-state devia trazer endereços: ' + String(estado.avatar).slice(0, 40));
  // Entrar na call não reenvia o perfil
  await js(win, "document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));document.querySelector('#channel-geral .channel-row').click();void 0");
  for (let i = 0; i < 60 && !ENVIOS.some(e => e.ev === 'join-channel'); i++) await wait(50);
  const entrada = ENVIOS.find(e => e.ev === 'join-channel');
  certo(entrada && !entrada.dados.profile && entrada.tam < 2000, 'a entrada na call não aconteceu ou ainda leva o perfil');

  // A conexão cai com o editor aberto; salvar depois não pode deixar o endereço velho nem apagar a foto
  await abrirPerfil();
  const antes = await js(win, 'window.appState.myId');
  for (const s of backend.io.sockets.sockets.values()) s.conn.close();
  await until(win, `window.appState.myId && window.appState.myId !== ${JSON.stringify(antes)}`, 200); await wait(400);
  await js(win, `(() => { const i = document.querySelector('#input-profile-bio'); i.value = 'bio nova'; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  const segundo = await salvar();
  certo(!('avatar' in segundo.dados) && !('banner' in segundo.dados), 'mídia igual não precisa subir de novo');
  await until(win, `document.querySelector('#dock-avatar-wrap img')?.src.includes(encodeURIComponent(window.appState.myId)) && document.querySelector('#dock-avatar-wrap img').naturalWidth > 0`);
  certo(estados.at(-1).profile.bio === 'bio nova' && estados.at(-1).profile.avatar, 'a bio salva e a foto fica');

  // Exportar leva a foto de verdade, não o endereço
  await js(win, `window.__blobs = []; { const o = URL.createObjectURL; URL.createObjectURL = b => { if (b.type === 'application/json') window.__blobs.push(b); return o.call(URL, b); }; HTMLAnchorElement.prototype.click = function () {}; } document.querySelector('#btn-profile-export').dispatchEvent(new MouseEvent('click', { bubbles: true })); void 0`);
  await until(win, 'window.__blobs.length === 1');
  const arq = JSON.parse(await js(win, 'window.__blobs[0].text()'));
  certo(/^data:image\/\w+;base64,/.test(arq.profile.avatar) && /^data:image\/\w+;base64,/.test(arq.profile.banner), 'o arquivo exportado perdeu a foto: ' + String(arq.profile.avatar).slice(0, 60));
  console.log('Perfil leve ok · entrada na call com', entrada.tam, 'bytes');
  app.exit(0);
}).catch(e => { console.error('Falhou:', e.message); app.exit(1); });
setTimeout(() => { console.error('Falhou: demorou demais'); app.exit(1); }, 80e3);
