// Fechar Atividades é sair do jogo: nada de som, carona ou autogiro rodando escondido, e o Xadrez dos outros não incomoda.
// Rodar: npm run teste:tela -- tests/fechar-atividades-browser.cjs
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio'); // o som do teste não sai na caixa
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const profile = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'teletela-fechar-atividades-'));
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
    const win = new BrowserWindow({ width: largura, height: altura, show: false, webPreferences: { partition: `fechar-${name}`, offscreen: true, backgroundThrottling: false } });
    handleAppProtocol(win.webContents.session);
    win.webContents.setAudioMuted(true); // teste nunca toca som no PC de quem roda
    win.webContents.on('console-message', event => { if (event.level === 'error') { errors.push(event.message); console.error('[Interface]', event.sourceId, event.lineNumber, event.message); } });
    await win.loadURL(roomUrl(`http://127.0.0.1:${server.address().port}`));
    win.setSize(largura + 1, altura); await wait(100); win.setSize(largura, altura);
    await until(win, 'Boolean(window.appState && document.querySelector("#channel-geral"))');
    await js(win, `document.querySelector('#input-profile-name').value=${JSON.stringify(name)};document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0`);
    await require('./conta-atividades.cjs')(win, name, { click, js, until });
    // Conta cada som que o app começa a tocar, sem depender de ouvir
    await js(win, `{ window.__sons = 0; window.__midia = new Set();
      for (const C of [OscillatorNode, AudioBufferSourceNode]) { const o = C.prototype.start; C.prototype.start = function (...a) { window.__sons++; return o.apply(this, a); }; }
      const p = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { window.__midia.add(this); return p.call(this); }; } void 0`);
    await click(win, '#channel-geral .channel-row');
    await until(win, 'appState.currentChannelId === "geral"');
    await click(win, '#btn-atividades');
    await until(win, '!document.querySelector("#salao-jogos").hidden');
    return win;
  }
  const fechar = w => click(w, '#voltar-21'), abrir = async (w, jogo) => {
    if (await js(w, 'document.querySelector("#mesa-21").hidden')) await click(w, '#btn-atividades');
    if (!await js(w, 'document.querySelector("#salao-jogos").hidden === false')) await click(w, '#salao-voltar');
    await click(w, `.salao-cartao[data-jogo="${jogo}"]`);
    await until(w, `!document.querySelector("#jogo-${jogo}").hidden`);
  };
  const tocando = w => js(w, '[...window.__midia].filter(m => !m.paused).length');
  const mudo = async (w, onde, ms = 1500) => {
    await wait(300); await js(w, 'window.__sons = 0'); await wait(ms);
    const sons = await js(w, 'window.__sons'), midia = await tocando(w);
    console.log(onde, 'sons', sons, 'músicas', midia);
    if (sons || midia) throw Error('Continuou tocando: ' + onde);
  };
  const a = await open('Cast'), b = await open('Neves');

  // Cassino: a música para ao ensurdecer e ao fechar, e volta junto
  await abrir(a, 'cassino');
  await until(a, '[...window.__midia].some(m => !m.paused)');
  await js(a, 'appState.myUser.isDeafened = true; void 0');
  await until(a, '[...window.__midia].every(m => m.paused)');
  await js(a, 'appState.myUser.isDeafened = false; void 0');
  await until(a, '[...window.__midia].some(m => !m.paused)');
  await fechar(a); await mudo(a, 'cassino fechado');

  // Portais: fechou no meio do bônus, ele termina calado e o saldo acerta no fim
  await abrir(a, 'portais');
  await until(a, '!document.querySelector(".portais-girar").disabled');
  await click(a, '.portais-comprar'); await wait(120); await click(a, '[data-comprar="bonus"]');
  await until(a, 'document.querySelector(".portais-girar").disabled && window.__sons > 0');
  await fechar(a); await mudo(a, 'portais fechado no bônus', 3000);

  // Paraguaios: quem fecha na carona sai da sala e para de apostar
  await abrir(a, 'comilanca'); await until(a, '!document.querySelector(".comilanca-girar").disabled', 300);
  await abrir(b, 'comilanca'); await until(b, 'Boolean(document.querySelector("[data-entrar-sala]"))');
  await click(b, '[data-entrar-sala]');
  await until(b, '!document.querySelector(".cml-carona-bar").hidden');
  await click(b, '[data-carona-toggle]');
  await until(b, 'document.querySelector(".cml-carona-bar").classList.contains("ativo")');
  await until(a, '!document.querySelector(".cml-espectadores-pill").hidden');
  const antes = await saldo(b);
  await fechar(b);
  await until(a, 'document.querySelector(".cml-espectadores-pill").hidden');
  await click(a, '.comilanca-turbo'); await click(a, '.comilanca-girar');
  await until(a, 'document.querySelectorAll(".comilanca-historico span").length === 1', 1200);
  await fechar(a); await mudo(a, 'paraguaios fechado');
  await click(b, '#btn-atividades'); await until(b, '!document.querySelector("#salao-jogos").hidden');
  // O contador só mexe no fim do giro escondido: olhar cedo demais deixaria o erro passar.
  for (const t0 = Date.now(); Date.now() - t0 < 15000; await wait(250)) if (await saldo(b) !== antes) throw Error(`Apostou de carona com Atividades fechada (${Date.now() - t0} ms)`);

  // Xadrez dos outros: quem está fora não ouve nem tem a tela redesenhada; quem volta vê o lance
  const c = await open('Bia'); await fechar(c);
  await abrir(a, 'xadrez'); await abrir(b, 'xadrez');
  for (const [w, cor] of [[a, 'w'], [b, 'b']]) {
    await until(w, 'Boolean(document.querySelector("[data-xd-sentar]"))');
    await click(w, `[data-xd-sentar="${cor}"]`);
    await until(w, `document.querySelector('[data-xd-sentar="${cor}"]')?.classList.contains("ativo") || document.querySelectorAll("[data-casa]").length === 64`);
  }
  await until(a, 'document.querySelectorAll("[data-casa]").length === 64');
  await wait(4000);
  await fechar(b); await js(c, 'window.__sons = 0'); await js(b, 'window.__sons = 0'); await js(a, 'window.__sons = 0');
  const casa = (w, i) => js(w, `document.querySelector('[data-casa="${i}"]').innerHTML`);
  const vazia = await casa(b, 36);
  await click(a, '[data-casa="52"]'); await wait(200); await click(a, '[data-casa="36"]');
  await until(a, 'window.__sons > 0'); await wait(1200);
  for (const [w, nome] of [[b, 'quem fechou'], [c, 'quem nunca abriu']]) if (await js(w, 'window.__sons')) throw Error('O lance tocou pra ' + nome);
  if (await casa(b, 36) !== vazia) throw Error('Desenhou o tabuleiro escondido');
  await click(b, '#btn-atividades');
  await until(b, '!document.querySelector("#jogo-xadrez").hidden');
  if (await casa(b, 36) === vazia) throw Error('Voltou sem o lance do outro');
  if (errors.length) throw Error(errors.join('\n'));
  console.log('Fechar Atividades ok');
  app.exit(0);
}).catch(e => { console.error(e); app.exit(1); });
