// Bichos da tela parada (aranha e gato): liga nas configurações, testa, confere que some ao clicar.
// Rodar: env -u DISPLAY WAYLAND_DISPLAY=teletela-teste-sem-monitor /usr/lib/electron42/electron \
//   --ozone-platform=headless --disable-gpu tests/ocioso-browser.cjs
// Com PRINTS=/alguma/pasta, salva prints (tema escuro e claro).
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio'); // o som do teste não sai na caixa
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const profile = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'teletela-ocioso-ui-'));
app.setPath('userData', profile);
process.env.TELINHA_DATA_DIR = path.join(profile, 'servidor');
const errors = [];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const js = (win, source) => win.webContents.executeJavaScript(source);
const until = async (win, expression, vezes = 200) => {
  for (let i = 0; i < vezes; i++) { if (await js(win, expression)) return; await wait(50); }
  throw new Error('O estado não chegou: ' + expression);
};
const PRINTS = process.env.PRINTS;
// Recorta o canto da teia (com folga), que é onde a aranha está.
const print = async (win, nome) => {
  if (!PRINTS) return;
  const r = await js(win, `(() => { const b = document.querySelector('.ocioso-canvas')?.getBoundingClientRect(); return b && { x: Math.max(0, Math.round(b.x) - 60), y: Math.max(0, Math.round(b.y) - 60), width: Math.round(b.width) + 60, height: Math.round(b.height) + 60 }; })()`);
  await fs.writeFile(path.join(PRINTS, nome + '.png'), (await win.webContents.capturePage(r || undefined)).toPNG());
};

app.whenReady().then(async () => {
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  try {
    for (const [tema, tipo] of [['escuro', 'orbicular'], ['claro', 'baguncada'], ['escuro', 'baguncada'], ['claro', 'orbicular'], ['escuro', 'gato'], ['claro', 'gato']]) {
      const bicho = tipo === 'gato' ? 'gato' : 'aranha';
      const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: `ocioso-${tema}-${tipo}`, offscreen: true, backgroundThrottling: false } });
      win.webContents.setAudioMuted(true);
      handleAppProtocol(win.webContents.session);
      win.webContents.on('console-message', e => { if (e.level === 'error') { errors.push(e.message); console.error('[Interface]', e.message); } });
      await win.loadURL(roomUrl(`http://127.0.0.1:${server.address().port}`));
      win.setSize(1921, 1080); await wait(100); win.setSize(1920, 1080);
      await until(win, 'Boolean(window.appState && document.querySelector("#channel-geral"))');
      await js(win, `document.querySelector('#input-profile-name').value='Teste';document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));document.documentElement.dataset.theme=${JSON.stringify(tema)};void 0`);
      // Escolhe a aranha nas configurações e pede pra ver agora.
      await js(win, `const s=document.querySelector('#ocioso-bicho');s.value=${JSON.stringify(bicho)};s.dispatchEvent(new Event('change'));void 0`);
      if (await js(win, `document.querySelector('#ocioso-minutos').disabled`)) throw new Error('tempo deveria liberar com a aranha');
      await js(win, `window.__ociosoRitmo=30;window.__ociosoTipo=${JSON.stringify(tipo)};document.querySelector('#ocioso-testar').click();void 0`);
      await until(win, 'Boolean(document.querySelector(".ocioso-canvas"))');
      // Mexer o mouse no teste não espanta.
      await js(win, `window.dispatchEvent(new PointerEvent('pointermove'));void 0`);
      await wait(1500);
      if (!(await js(win, 'Boolean(document.querySelector(".ocioso-canvas"))'))) throw new Error('mexer o mouse espantou no teste');
      await print(win, `ocioso-${tema}-${tipo}-meio`);
      if (bicho === 'gato') await until(win, '["dormir","dormirEsticado"].includes(document.querySelector(".ocioso-canvas")?.dataset.anim)', 400);
      else await wait(14000);
      await print(win, `ocioso-${tema}-${tipo}-pronta`);
      // Clique espanta e o canvas sai da página.
      await js(win, `window.dispatchEvent(new PointerEvent('pointerdown'));void 0`);
      await until(win, '!document.querySelector(".ocioso-canvas")', 60);
      if (bicho === 'gato' && tema === 'escuro') {
        // Testar seguido: o bicho anterior terminando de sair não pode apagar a referência do novo.
        await js(win, `window.__ociosoRitmo=1;document.querySelector('#ocioso-testar').click();void 0`);
        await until(win, 'Boolean(document.querySelector(".ocioso-canvas"))');
        await js(win, `window.dispatchEvent(new PointerEvent('pointerdown'));void 0`);
        await wait(100);
        await js(win, `document.querySelector('#ocioso-testar').click();void 0`);
        await wait(3200); // passa do tempo de segurança do primeiro
        if (await js(win, 'document.querySelectorAll(".ocioso-canvas").length') !== 1) throw new Error('devia sobrar só o gato novo');
        await js(win, `window.dispatchEvent(new PointerEvent('pointerdown'));void 0`);
        await until(win, '!document.querySelector(".ocioso-canvas")', 80);
      }
      win.destroy();
    }
    if (errors.length) throw new Error('Erros na interface: ' + errors.join(' | '));
    console.log('ok: aranha aparece e tece, gato chega e dorme; os dois ignoram o mouse no teste e somem ao clicar');
    app.exit(0);
  } catch (err) {
    console.error(err);
    app.exit(1);
  }
});
