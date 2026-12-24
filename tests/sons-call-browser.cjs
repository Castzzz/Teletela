// Sons padrão na entrada e na saída: quem liga a opção não ouve áudio dos amigos nem o som de
// entrada do perfil de ninguém; quem não liga continua ouvindo como antes.
// Rodar: npm run teste:tela -- tests/sons-call-browser.cjs   (PRINTS=/pasta salva prints)
const { app, BrowserWindow } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.commandLine.appendSwitch('mute-audio');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.on('window-all-closed', () => {});
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-sons-'));
app.setPath('userData', path.join(dir, 'app'));
process.env.TELINHA_DATA_DIR = path.join(dir, 'servidor');
const wait = ms => new Promise(r => setTimeout(r, ms));

app.whenReady().then(async () => {
  let saida = 0;
  try {
    const server = await (await import('../server/server.js')).startServer(0, '127.0.0.1');
    const url = roomUrl(`http://127.0.0.1:${server.address().port}`);
    handleAppProtocol();
    // Um WAV de verdade como som de entrada do perfil da Bia.
    const som = 'data:audio/wav;base64,' + fs.readFileSync(path.join(__dirname, '../public/avisos/espectador-entrou.wav')).toString('base64');
    async function pessoa(nome, prefs = {}) {
      const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: 'sons-' + nome, offscreen: true, backgroundThrottling: false } });
      win.webContents.setAudioMuted(true);
      handleAppProtocol(win.webContents.session);
      const js = code => win.webContents.executeJavaScript(code, true);
      const until = async code => { for (let i = 0; i < 100; i++) { if (await js(code)) return; await wait(100); } throw new Error(`${nome}: demorou: ${code}`); };
      // Grava as preferências numa página sem o app: com ele aberto, às vezes ele salvava as dele por cima.
      await win.loadURL(new URL('/vidro.css', url).href);
      await js(`localStorage.setItem('telinha_prefs', JSON.stringify(${JSON.stringify(prefs)}));void 0`);
      await win.loadURL(url);
      // Anota cada som que o app busca pra tocar (app:// não aparece no Resource Timing).
      await js(`window.sonsPedidos = []; { const f = window.fetch; window.fetch = (u, ...r) => { const s = String(u); if (/amigo-|avisos\\/|join-sound|^data:audio/.test(s)) sonsPedidos.push(s.startsWith('data:') ? 'proprio' : new URL(s, location.href).pathname); return f(u, ...r); }; }void 0`);
      await until('Boolean(window.appState?.myId && document.querySelector("#channel-geral .channel-row"))');
      if (!prefs.profile) await js(`document.querySelector('#input-profile-name').value=${JSON.stringify(nome)};document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));void 0`);
      await wait(400);
      await js(`document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.add('hidden'));void 0`);
      return { win, js, until, entrar: async () => { await js(`document.querySelector('#channel-geral .channel-row').click();void 0`); await until('appState.currentChannelId === "geral"'); },
        sons: () => js('window.sonsPedidos'), limpar: () => js('window.sonsPedidos = [];void 0') };
    }
    const calma = await pessoa('Calma'); // nunca mexeu na opção: já vem com os sons padrão
    const normal = await pessoa('Normal', { standardCallSounds: false });
    await normal.entrar(); await wait(1700);
    await calma.entrar(); await wait(1700);
    assert.deepEqual(await calma.sons(), ['/avisos/chamada-entrada.wav'], 'ao entrar, só o toque do app');
    for (const p of [calma, normal]) await p.limpar();
    const bia = await pessoa('Bia', { profile: { id: 'bia-do-teste-de-sons', name: 'Bia', color: '#5865F2', joinSound: som } });
    await bia.entrar(); await wait(1700);
    for (let i = 0; i < 60 && !(await normal.sons()).some(s => s.startsWith('/api/join-sound/')); i++) await wait(100); // PC ocupado demora mais
    assert.ok((await normal.sons()).some(s => s.startsWith('/api/join-sound/')), 'quem desligou ouve o som do perfil: ' + await normal.sons());
    assert.ok(!(await calma.sons()).some(s => /join-sound|amigo/.test(s)), 'quem não mexeu não ouve: ' + await calma.sons());
    await bia.js(`document.querySelector('#btn-dock-leave').click();void 0`);
    await calma.until(`sonsPedidos.includes('/avisos/chamada-saida.wav')`);
    assert.ok(!(await calma.sons()).some(s => /join-sound|amigo/.test(s)), 'nem na saída');

    // A opção nas Configurações: trava os dois seletores e guarda a escolha.
    await normal.js(`document.querySelector('#btn-open-settings').click();document.querySelector('[data-settings-tab=som]').click();void 0`);
    await normal.js(`document.querySelector('#input-standard-call-sounds').click();void 0`);
    assert.deepEqual(await normal.js(`[document.querySelector('#select-join-sound').disabled, document.querySelector('#select-leave-sound').disabled, JSON.parse(localStorage.getItem('telinha_prefs')).standardCallSounds]`), [true, true, true]);
    if (process.env.PRINTS) {
      await normal.js(`document.querySelector('#input-standard-call-sounds').scrollIntoView({ block: 'center' });void 0`);
      normal.win.setSize(1921, 1080); await wait(100); normal.win.setSize(1920, 1080); await wait(600);
      fs.writeFileSync(path.join(process.env.PRINTS, 'sons.png'), (await normal.win.webContents.capturePage()).toPNG());
    }
    await normal.js(`document.querySelector('#input-standard-call-sounds').click();void 0`);
    assert.equal(await normal.js(`document.querySelector('#select-join-sound').disabled`), false);
    console.log('OK: sons padrão da call');
  } catch (err) { console.error('FALHOU', err); saida = 1; }
  app.exit(saida);
});
