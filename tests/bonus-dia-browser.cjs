// Bônus do dia de ponta a ponta: compra com F$ na aba Economia, fica guardado e abre nos Portais
// depois do presente da casa.
// Rodar: npm run teste:tela -- tests/bonus-dia-browser.cjs   (PRINTS=/pasta salva as telas)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio'); // o som do teste não sai na caixa
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const profile = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'teletela-bonusdia-ui-'));
app.setPath('userData', profile);
process.env.TELINHA_DATA_DIR = path.join(profile, 'servidor');
process.env.TELINHA_CASSINO_TESTE = '1';
const errors = [];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const js = (win, source) => win.webContents.executeJavaScript(source);
const until = async (win, expression, vezes = 120) => {
  for (let i = 0; i < vezes; i++) { if (await js(win, expression)) return; await wait(50); }
  throw new Error('O estado não chegou: ' + expression);
};
const click = (win, selector) => js(win, `(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) throw new Error('Seletor ausente: ' + ${JSON.stringify(selector)}); el.click(); })()`);
const PRINTS = process.env.PRINTS;
async function print(win, nome) {
  if (!PRINTS) return;
  // sem foco a animação de entrada para no primeiro quadro e o balão sai invisível no print
  await win.webContents.insertCSS('.tut-balao, .tut-cad-caixa, .cassino-sementes { animation: none !important; }');
  await wait(500);
  await fs.writeFile(path.join(PRINTS, nome + '.png'), (await win.webContents.capturePage()).toPNG());
}

app.whenReady().then(async () => {
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  async function open(name, largura = 1440, altura = 960, tema = null, semCall = false) {
    const win = new BrowserWindow({ width: largura, height: altura, show: false, webPreferences: { partition: `tutorial-${name}`, offscreen: true, backgroundThrottling: false } });
    win.webContents.setAudioMuted(true);
    handleAppProtocol(win.webContents.session);
    win.webContents.on('console-message', event => { if (event.level === 'error') { errors.push(event.message); console.error('[Interface]', event.sourceId, event.lineNumber, event.message); } });
    await win.loadURL(roomUrl(`http://127.0.0.1:${server.address().port}`));
    win.setSize(largura + 1, altura); await wait(100); win.setSize(largura, altura);
    await until(win, 'Boolean(window.appState && document.querySelector("#channel-geral"))');
    await js(win, `document.querySelector('#input-profile-name').value=${JSON.stringify(name)};document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0`);
    await require('./conta-atividades.cjs')(win, name, { click, js, until });
    if (tema) await js(win, `document.documentElement.dataset.theme=${JSON.stringify(tema)};void 0`);
    if (semCall) await click(win, '#atividades-open');
    else {
      await click(win, '#channel-geral .channel-row');
      await until(win, 'appState.currentChannelId === "geral"');
      await click(win, '#btn-atividades');
    }
    await until(win, '!document.querySelector("#salao-jogos").hidden');
    return win;
  }


  const w = await open('Cast');
  await click(w, '.salao-cartao[data-jogo="cassino"]');
  await until(w, '!document.querySelector(".tut").hidden');
  await click(w, '.tut [data-tut="pular"]'); await until(w, 'document.querySelector(".tut").hidden');
  await js(w, 'window.confirm = () => true; void 0');
  await click(w, '.cassino-maximizar');
  await until(w, 'document.querySelectorAll(".ck-compras [data-ck-comprar]").length >= 12');
  const abrir = async () => { await js(w, `document.querySelectorAll('.cassino-marco-modal:not([hidden]) button').forEach(b => b.click()); void 0`); await click(w, '[data-ck-loja="cambio"]'); await until(w, '!document.querySelector(".cassino-loja-modal").hidden'); };
  const cartao = 'document.querySelector("[data-ck-bonus-dia], [data-ck-abrir-slot]")';
  const comprarBonus = async () => {
    for (let i = 0; i < 20; i++) { await click(w, '[data-ck-teste]'); await wait(30); }
    await abrir(); await until(w, `Boolean(${cartao})`);
    await js(w, `${cartao}.scrollIntoView({ block: 'center' }); void 0`); await print(w, 'bonus-1-comprar');
    if (await js(w, '!!document.querySelector("[data-ck-bonus-dia][aria-disabled=true]")')) throw Error('Sem F$ pra comprar o bônus no teste');
    await click(w, '[data-ck-bonus-dia]'); await until(w, 'Boolean(document.querySelector("[data-ck-abrir-slot]"))'); await print(w, 'bonus-2-guardado');
  };
  await comprarBonus();
  // Portais: primeiro o presente da casa (aposta 5), depois o bônus do dia
  await click(w, '[data-ck-abrir-slot="portais"]');
  await until(w, '!document.querySelector("#jogo-portais").hidden && !document.querySelector(".portais-presente").hidden');
  if (!/grátis/.test(await js(w, 'document.querySelector(".portais-presente").textContent'))) throw Error('O presente da casa vem primeiro');
  await click(w, '.portais-presente');
  await until(w, '/Bônus do dia/.test(document.querySelector(".portais-presente").textContent) && !document.querySelector(".portais-presente").disabled', 1100);
  await print(w, 'bonus-3-portais');
  await click(w, '.portais-presente');
  await until(w, 'document.querySelector(".portais-presente").hidden', 1100);
  if (errors.length) throw Error('Erros na interface: ' + errors.join(' | '));
  console.log('Bônus do dia ok'); app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
