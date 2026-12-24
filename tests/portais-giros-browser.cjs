// Portais: num bônus em que caem Chaves no meio, a tela abre com os giros da compra e só soma os extras
// quando eles acontecem (antes já anunciava 20 ou 30 de cara e parecia sorteio errado).
// Rodar: npm run teste:tela -- tests/portais-giros-browser.cjs   (com PRINTS=/alguma/pasta, salva prints)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio'); // o som do teste não sai na caixa
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const profile = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'teletela-portais-ui-'));
app.setPath('userData', profile);
process.env.TELINHA_DATA_DIR = path.join(profile, 'servidor');
// O servidor sorteia pelo node:crypto; com semente, o teste escolhe a rodada que o servidor vai entregar.
const crypto = require('node:crypto'), sorteReal = crypto.randomInt;
let semente = null;
const passo = s => { s.v = (s.v + 0x6D2B79F5) | 0; let t = Math.imul(s.v ^ (s.v >>> 15), 1 | s.v); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
crypto.randomInt = (...a) => semente && a.length === 1 ? Math.floor(passo(semente) * a[0]) : sorteReal(...a);
require('node:module').syncBuiltinESMExports();
const errors = [];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const js = (win, source) => win.webContents.executeJavaScript(source);
const until = async (win, expression, vezes = 200) => {
  for (let i = 0; i < vezes; i++) { if (await js(win, expression)) return; await wait(50); }
  throw new Error('O estado não chegou: ' + expression);
};
const click = (win, selector) => js(win, `document.querySelector(${JSON.stringify(selector)}).click();void 0`);
const PRINTS = process.env.PRINTS;
async function print(win, nome) {
  if (!PRINTS) return;
  await fs.writeFile(path.join(PRINTS, nome + '.png'), (await win.webContents.capturePage()).toPNG());
}

app.whenReady().then(async () => {
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  async function open(name, largura = 1440, altura = 960) {
    const win = new BrowserWindow({ width: largura, height: altura, show: false, webPreferences: { partition: `portais-${name}`, offscreen: true, backgroundThrottling: false } });
    handleAppProtocol(win.webContents.session);
    win.webContents.setAudioMuted(true); // teste nunca toca som no PC de quem roda
    win.webContents.on('console-message', event => { if (event.level === 'error') { errors.push(event.message); console.error('[Interface]', event.sourceId, event.lineNumber, event.message); } });
    await win.loadURL(roomUrl(`http://127.0.0.1:${server.address().port}`));
    win.setSize(largura + 1, altura); await wait(100); win.setSize(largura, altura);
    await until(win, 'Boolean(window.appState && document.querySelector("#channel-geral"))');
    await js(win, `document.querySelector('#input-profile-name').value=${JSON.stringify(name)};document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0`);
    await require('./conta-atividades.cjs')(win, name, { click, js, until });
    await click(win, '#channel-geral .channel-row');
    await until(win, 'appState.currentChannelId === "geral"');
    await click(win, '#btn-atividades');
    await until(win, '!document.querySelector("#salao-jogos").hidden');
    return win;
  }
  const { criarMotor } = await import('../public/portais-motor.js');
  const motor = criarMotor({ aleatorio: () => crypto.randomInt(2 ** 47) / 2 ** 47 });
  // Acha uma semente em que a compra vem com 3 Chaves e mais 3 caem logo nos primeiros giros
  let n = 0, jogada;
  for (; ; n++) {
    semente = { v: n };
    jogada = motor.jogar(5, 'bonus');
    if (jogada.base.girosGanhos === 10 && jogada.bonus.length === 20 && jogada.bonus.findIndex(g => g.girosGanhos) < 3 && !jogada.dourado) break;
    if (n > 60000) throw Error('Nenhuma semente deu giro extra');
  }
  semente = null;
  const a = await open('Cast', 1920, 1080);
  await print(a, 'salao');
  await click(a, '.salao-cartao[data-jogo="portais"]');
  await until(a, '!document.querySelector("#jogo-portais").hidden && !document.querySelector(".portais-girar").disabled', 300);
  await click(a, '.portais-turbo');
  await js(a, `{ window.__giros = []; window.__avisos = []; const g = document.querySelector('.portais-giros'), v = document.querySelector('.portais-aviso');
    new MutationObserver(() => { if (!g.hidden && window.__giros.at(-1) !== g.textContent) window.__giros.push(g.textContent); }).observe(g, { childList: true, characterData: true, subtree: true, attributes: true });
    new MutationObserver(() => { const t = v.textContent.replace(/\\s+/g, ' ').trim(); if (!v.hidden && window.__avisos.at(-1) !== t) window.__avisos.push(t); }).observe(v, { childList: true, characterData: true, subtree: true, attributes: true }); } void 0`);
  await click(a, '.portais-comprar'); await wait(120);
  semente = { v: n };
  await click(a, '[data-comprar="bonus"]');
  await until(a, 'document.querySelector(".portais-girar").disabled');
  semente = null;
  await until(a, 'window.__avisos.some(t => t.includes("+10 giros"))', 900); await print(a, 'mais-giros');
  await until(a, 'window.__giros.at(-1) === "Grátis 20/20"', 1600);
  const { giros, avisos } = await js(a, '({ giros: window.__giros, avisos: window.__avisos })');
  console.log(giros.join(' | ')); console.log(avisos.join(' | '));
  if (giros[0] !== 'Grátis 1/10' || !avisos[0].includes('São 10 giros')) throw Error('A abertura entregou os giros extras: ' + avisos[0] + ' / ' + giros[0]);
  const extra = jogada.bonus.findIndex(g => g.girosGanhos) + 1;
  if (!giros.includes(`Grátis ${extra}/20`) || giros.includes(`Grátis ${extra + 1}/10`)) throw Error('Os giros extras não entraram na hora certa');
  if (errors.length) throw Error(errors.join('\n'));
  app.exit(0);
}).catch(e => { console.error(e); app.exit(1); });
