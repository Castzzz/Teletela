// O contador de coins não pode entregar o resultado: compra o bônus e abre o presente nos Paraguaios e nos Portais e
// confere cada valor que ele mostra do clique até o fim da animação.
// Rodar: npm run teste:tela -- tests/saldo-spoiler-browser.cjs   (JOGO=portais ou JOGO=comilanca roda um só;
// COMO=compra ou COMO=presente idem)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio'); // o som do teste não sai na caixa
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const profile = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'teletela-saldo-spoiler-'));
app.setPath('userData', profile);
process.env.TELINHA_DATA_DIR = path.join(profile, 'servidor');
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
  await wait(600);
  await fs.writeFile(path.join(PRINTS, nome + '.png'), (await win.webContents.capturePage()).toPNG());
}
const saldo = win => js(win, 'Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, ""))');

app.whenReady().then(async () => {
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  async function open(name, largura = 1440, altura = 960) {
    const win = new BrowserWindow({ width: largura, height: altura, show: false, webPreferences: { partition: `comilanca-${name}`, offscreen: true, backgroundThrottling: false } });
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
  const jogos = {
    comilanca: { custo: 1000, turbo: '.comilanca-turbo', pronto: '!document.querySelector(".comilanca-girar").disabled',
      comprar: async w => { await click(w, '.comilanca-compras-menu [data-modo="bonus"]'); await wait(120); await click(w, '.comilanca-compras-menu [data-modo="bonus"]'); } },
    portais: { custo: 500, turbo: '.portais-turbo', pronto: '!document.querySelector(".portais-girar").disabled',
      comprar: async w => { await click(w, '.portais-comprar'); await wait(120); await click(w, '[data-comprar="bonus"]'); } },
  };
  for (const [nome, jogo] of Object.entries(jogos).filter(([n]) => !process.env.JOGO || n === process.env.JOGO)) for (const como of ['compra', 'presente'].filter(c => !process.env.COMO || c === process.env.COMO)) {
    const w = await open((como === 'compra' ? 'Cast' : 'Bia') + (nome === 'comilanca' ? '' : ' P'), 1920, 1080), brinde = `.${nome}-presente`;
    await click(w, `.salao-cartao[data-jogo="${nome}"]`);
    await until(w, `!document.querySelector("#jogo-${nome}").hidden && ${jogo.pronto}`, 300);
    await click(w, jogo.turbo); await wait(300);
    const antes = await saldo(w);
    await js(w, `{ const el = document.querySelector('#carteira-21').lastElementChild; window.__vistos = [];
      new MutationObserver(() => window.__vistos.push([Number(el.textContent.replace(/\\D/g, '')), Math.round(performance.now())])).observe(el, { childList: true, characterData: true, subtree: true }); } void 0`);
    await until(w, `!document.querySelector('${brinde}').hidden`);
    if (como === 'presente') { await print(w, 'presente-' + nome); await click(w, brinde); } else await jogo.comprar(w);
    await until(w, `!(${jogo.pronto})`);
    await until(w, `(document.querySelector('.comilanca-vitoria:not([hidden])')?.click(), ${jogo.pronto})`, 2200);
    await wait(700);
    const fim = await saldo(w), vistos = await js(w, 'window.__vistos'), custo = como === 'presente' ? 0 : jogo.custo;
    const ultimo = vistos.at(-1)?.[1], cedo = vistos.filter(([v, t]) => v !== antes && v !== antes - custo && ultimo - t > 300);
    console.log(nome, como, 'antes', antes, 'fim', fim, 'mostrou', JSON.stringify(vistos.map(([v, t]) => [v, t - vistos[0][1]])));
    if (custo && fim === antes) throw Error(`O bônus (${como}) não rodou em ${nome}`);
    if (cedo.length || custo && !vistos.some(([v]) => v === antes - custo)) throw Error(`O contador entregou o resultado em ${nome}`);
    if (como === 'presente' && !await js(w, `document.querySelector('${brinde}').hidden`)) throw Error('O presente continuou na tela em ' + nome);
    w.destroy();
  }
  if (errors.length) throw Error(errors.join('\n'));
  console.log('Contador sem spoiler ok');
  app.exit(0);
}).catch(e => { console.error(e); app.exit(1); });
