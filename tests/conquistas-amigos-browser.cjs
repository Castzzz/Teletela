// Aba Amigos → Conquistas: quem tem cada uma, comparação com um amigo, filtros e atalhos.
// Rodar: npm run teste:tela -- tests/conquistas-amigos-browser.cjs   (PRINTS=/pasta salva as telas)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-conquistas-'));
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

app.whenReady().then(async () => {
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: 'conquistas', offscreen: true, backgroundThrottling: false } });
  win.webContents.setAudioMuted(true);
  handleAppProtocol(win.webContents.session);
  const erros = [];
  win.webContents.on('console-message', ev => { if (ev.level === 'error') erros.push(ev.message); });
  await win.loadURL(roomUrl(`http://127.0.0.1:${server.address().port}`));
  win.setSize(1921, 1080); await wait(100); win.setSize(1920, 1080); // sem isso a janela sem tela fica minúscula
  await until(win, 'Boolean(window.appState && document.querySelector("#channel-geral"))');
  await js(win, `document.querySelector('#input-profile-name').value='Ana';document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0`);
  await require('./conta-atividades.cjs')(win, 'Ana', { click, js, until });
  await click(win, '#atividades-open');
  await until(win, '!document.querySelector("#salao-jogos").hidden');
  await click(win, '.salao-cartao[data-jogo="cassino"]');
  await until(win, '!document.querySelector(".cassino-jogo").hidden && Boolean(document.querySelector(".ck-compra"))');
  await win.webContents.insertCSS('.tut { display: none !important; }');
  await click(win, '[data-cena-aba="amigos"]');
  await until(win, 'document.querySelectorAll(".cassino-amigo").length === 3');
  await print(win, 'conq-0-amigos');
  assert.equal(await js(win, 'getComputedStyle(document.querySelector(".ck-painel")).display'), 'none', 'a alavanca não aparece fora do cassino');
  await click(win, '[data-amigos-aba="conquistas"]');
  await until(win, 'document.querySelectorAll(".conq-cartao").length > 90');
  const total = await js(win, 'document.querySelectorAll(".conq-cartao").length');
  assert.equal(await js(win, 'document.querySelectorAll(".conq-pessoa").length'), 4, 'todo mundo + 3 amigos');
  assert.match(await js(win, 'document.querySelector("[data-conq=faz-canteiros_10] .conq-quem").textContent'), /GG/, 'diz quem tem');
  assert.equal(await js(win, 'document.querySelectorAll(".conq-ic:empty").length'), 0, 'toda conquista tem ícone');
  const corta = `[...document.querySelectorAll('.conq-cartao')].some(c => c.scrollWidth > c.clientWidth + 1) || (el => el.scrollWidth > el.clientWidth + 1)(document.querySelector('.cassino-cena[data-cena=amigos]'))`;
  assert.equal(await js(win, corta), false, 'nada vaza em 1920');
  await print(win, 'conq-1-todos');
  // Comparar com o GG
  await click(win, '[data-conq-pessoa="demo-gg"]');
  assert.equal(await js(win, 'document.querySelector("[data-conq-pessoa=demo-gg]").getAttribute("aria-pressed")'), 'true');
  const n = (await js(win, '[...document.querySelectorAll(".conq-resumo b")].map(b => Number(b.textContent))'));
  assert.deepEqual([n[3], n[4]], [n[0] - n[2], n[1] - n[2]], 'as contas batem: ' + n);
  await print(win, 'conq-2-gg');
  const soma = [];
  for (const m of ['faltam', 'so_eu', 'ambos', 'ninguem']) { await click(win, `[data-conq-mostra="${m}"]`); soma.push(await js(win, 'document.querySelectorAll(".conq-cartao").length')); }
  assert.equal(soma.reduce((a, b) => a + b), total, 'os quatro filtros dividem todas: ' + soma);
  assert.deepEqual(soma.slice(0, 3), [n[4], n[3], n[2]]);
  await click(win, '[data-conq-pessoa=""]'); // "Os dois têm" não existe sem amigo escolhido
  await click(win, '[data-conq-mostra="todas"]'); await click(win, '[data-conq-lado="cas"]');
  assert.equal(await js(win, 'document.querySelectorAll("[data-conq^=faz-]").length'), 0, 'só cassino');
  // Janela menor e tema claro
  await click(win, '[data-conq-lado=""]');
  win.setSize(1100, 760); await js(win, 'document.documentElement.dataset.theme = "claro";void 0'); await wait(500);
  assert.equal(await js(win, corta), false, 'nada vaza em 1100');
  await print(win, 'conq-3-claro');
  win.setSize(1920, 1080); await js(win, 'document.documentElement.dataset.theme = "escuro";void 0'); await wait(300);
  // Atalhos: Loja do cassino e Álbum de Medalhas do Jornal
  await click(win, '[data-cena-aba="cassino"]'); await wait(300);
  await click(win, '[data-ck-loja="conquistasF"]');
  await until(win, 'Boolean(document.querySelector("[data-ver-conquistas=cas]"))');
  await print(win, 'conq-4-loja');
  await click(win, '[data-ver-conquistas="cas"]');
  await until(win, '!document.querySelector(".cassino-cena[data-cena=amigos]").hidden && document.querySelector("[data-conq-lado=cas]")?.classList.contains("ativo")');
  await click(win, '[data-cena-aba="roca"]'); await wait(400);
  await js(win, 'if (!document.querySelector(".cassino-marco-modal").hidden) document.querySelector("[data-fechar-marco]").click(); document.querySelector("[data-abrir-jornal]").click(); void 0'); await wait(400);
  await click(win, '[data-jornal-aba="medalhas"]');
  await until(win, 'Boolean(document.querySelector("[data-ver-conquistas=faz]"))');
  await print(win, 'conq-5-jornal');
  await click(win, '[data-ver-conquistas="faz"]');
  await until(win, 'document.querySelector(".cassino-jornal-modal").hidden && document.querySelector("[data-conq-lado=faz]")?.classList.contains("ativo")');
  assert.deepEqual(erros, []);
  console.log('Conquistas dos amigos ok');
  app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
