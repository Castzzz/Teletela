// Obra da Vila: abre no Marco 2, aparece na lista do Marco 4 (que leva até ela) e mostra a data em que sai sozinha.
// Rodar: npm run teste:tela -- tests/vila-browser.cjs   (PRINTS=/pasta salva as telas)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-vila-'));
app.setPath('userData', pasta);
process.env.TELINHA_DATA_DIR = path.join(pasta, 'servidor');
process.env.TELINHA_CASSINO_TESTE = '1';
const wait = ms => new Promise(r => setTimeout(r, ms));
const js = (win, src) => win.webContents.executeJavaScript(src);
const until = async (win, expr, vezes = 120) => {
  for (let i = 0; i < vezes; i++) { if (await js(win, expr)) return; await wait(50); }
  throw new Error('O estado não chegou: ' + expr);
};
const click = (win, sel) => js(win, `(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('Seletor ausente: ' + ${JSON.stringify(sel)}); el.click(); })()`);
const print = async (win, nome) => { if (process.env.PRINTS) { await wait(500); fs.writeFileSync(path.join(process.env.PRINTS, nome + '.png'), (await win.webContents.capturePage()).toPNG()); } };
const igual = (a, b, oque) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(`${oque}: veio ${JSON.stringify(a)}, era ${JSON.stringify(b)}`); };

app.whenReady().then(async () => {
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: 'vila', offscreen: true, backgroundThrottling: false } });
  win.webContents.setAudioMuted(true);
  handleAppProtocol(win.webContents.session);
  await win.loadURL(roomUrl(`http://127.0.0.1:${server.address().port}`));
  win.setSize(1921, 1080); await wait(100); win.setSize(1920, 1080); // sem isso a janela sem tela fica minúscula
  await until(win, 'Boolean(window.appState && document.querySelector("#channel-geral"))');
  await js(win, `document.querySelector('#input-profile-name').value='Ana';document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));document.querySelector('#channel-geral')?.click();void 0`);
  await require('./conta-atividades.cjs')(win, 'Ana', { click, js, until });
  await click(win, '#atividades-open');
  await until(win, '!document.querySelector("#salao-jogos").hidden');
  await click(win, '.salao-cartao[data-jogo="cassino"]');
  await until(win, '!document.querySelector(".cassino-jogo").hidden && !document.querySelector(".cassino-teste").hidden');
  await win.webContents.insertCSS('.tut { display: none !important; } .cassino-teste { display: none !important; } .catalogo-palco, .jornal-gaveta { animation: none !important; opacity: 1 !important; transform: none !important; }');
  await until(win, 'document.querySelector(".ck-compra")');

  await click(win, '[data-cena-aba="roca"]');
  await until(win, 'Boolean(document.querySelector(".faz-canteiro"))');
  const fecharMarco = () => js(win, 'if (!document.querySelector(".cassino-marco-modal").hidden) document.querySelector("[data-fechar-marco]").click(); void 0');
  const lista = async () => { await js(win, `document.querySelector('.faz-marco-widget') || document.querySelector('[data-marco-widget-toggle]')?.click(); void 0`); await wait(300); return js(win, `document.querySelector('.faz-marco-widget')?.textContent || ''`); };
  igual(await js(win, 'document.querySelector(".cassino-vila-widget").hidden'), true, 'no Marco 1 a Vila ainda não aparece');
  await click(win, '[data-subir-marco-teste="1"]'); await wait(600); await fecharMarco();
  await until(win, '!document.querySelector(".cassino-vila-widget").hidden'); // Marco 2: abriu
  await click(win, '[data-subir-marco-teste="1"]'); await wait(600); await fecharMarco();
  const txt = await lista(); console.log(txt);
  if (!/Vila: Poço da Praça \(0\/1\)/.test(txt)) throw Error('o Marco 4 devia pedir a 1ª obra: ' + txt);
  await print(win, 'vila-marco');
  await click(win, '[data-marco-atalho="vila"]'); // o item da lista leva pra Vila
  await until(win, '!document.querySelector(".cassino-jornal-modal").hidden && Boolean(document.querySelector(".vila-coop-info"))');
  const obra = await js(win, 'document.querySelector(".vila-coop-info").textContent'); console.log(obra);
  if (!/0\/110 pts/.test(obra) || !/sai sozinha em 6 dias/.test(obra)) throw Error('faltou a meta de uma pessoa ou o prazo: ' + obra);
  for (const [w, h] of [[1920, 1080], [1280, 720], [900, 700]]) {
    win.setSize(w, h); await wait(500); await print(win, `vila-${w}`);
    const sobra = await js(win, '(() => { const e = document.querySelector(".vila-coop-topo"); return e.scrollWidth - e.clientWidth; })()');
    if (sobra > 1) throw Error(`o quadro da obra estourou em ${w}`);
  }
  if (!await js(win, 'Boolean(document.querySelector("[data-jornal-gaveta=\\"doar-vila\\"]"))')) throw Error('no Marco 2 já dá pra doar');
  console.log('Vila ok');
  app.exit(0);
}).catch(e => { console.error('Falhou:', e.message); app.exit(1); });
setTimeout(() => { console.error('Falhou: demorou demais'); app.exit(1); }, 60e3);
