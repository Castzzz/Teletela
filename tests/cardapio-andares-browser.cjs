// Cardápio do bar em todos os andares: o botão aparece embaixo do balcão do térreo à Sala VIP,
// nada fica por cima dele e o que muda lá em cima vale no cassino inteiro.
// Rodar: npm run teste:tela -- tests/cardapio-andares-browser.cjs   (PRINTS=/pasta salva as telas)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-cardapio-'));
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
  const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: 'cardapio', offscreen: true, backgroundThrottling: false } });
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


  const resumo = () => js(win, 'document.querySelector(".cassino-bar-resumo").textContent');
  const livre = () => js(win, `(() => { const b = document.querySelector('.cassino-cardapio-btn'), r = b.getBoundingClientRect();
    const em = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return r.width > 20 && r.height > 8 && em === b ? 'livre' : r.width + 'x' + r.height + ', por cima: ' + em?.outerHTML.slice(0, 160); })()`);
  const abrirCardapio = async () => { await click(win, '.cassino-cardapio-btn'); await until(win, '!document.querySelector(".cassino-ajuda-modal").hidden && Boolean(document.querySelector(".cardapio-cols"))'); };
  const fecharCardapio = async () => { await click(win, '[data-fechar-ajuda]'); await until(win, 'document.querySelector(".cassino-ajuda-modal").hidden'); };
  const itens = () => js(win, '[...document.querySelectorAll("[data-cardapio-tirar]")].map(b => b.dataset.cardapioTirar)');

  await until(win, 'Boolean(document.querySelector(".cassino-cardapio-btn"))');
  for (const andar of ['a1', 'a2', 'vip']) {
    // junta F$ e abre o próximo andar pelo elevador
    for (let i = 0; i < 40 && !await js(win, 'Boolean(document.querySelector(".ck-painel [data-ck-andar]:not([aria-disabled=true])"))'); i++) { await click(win, '[data-ck-teste]'); await wait(120); }
    await click(win, '.ck-painel [data-ck-andar]');
    await until(win, `document.querySelector(".cassino-sala").dataset.andar === "${andar}"`);
    // enche o andar de mesas: é quando sobra menos lugar embaixo do balcão
    for (let i = 0; i < 4; i++) { await click(win, '[data-ck-teste]'); await wait(80); }
    await click(win, '[data-abrir-loja]');
    await until(win, '!document.querySelector(".cassino-loja-modal").hidden');
    await click(win, '.cassino-loja-modal [data-ck-loja-qtd][data-ck-qtd="10"]');
    for (const id of await js(win, '[...document.querySelectorAll(".cassino-loja-modal [data-ck-comprar]:not([aria-disabled=true])")].map(b => b.dataset.ckComprar)')) { await click(win, `.cassino-loja-modal [data-ck-comprar="${id}"]`); await wait(120); }
    await click(win, '[data-fechar-loja]');
    await until(win, 'Boolean(document.querySelector(".cassino-cardapio-btn"))');
    for (const [w, h] of [[1920, 1080], [1280, 720]]) {
      win.setSize(w, h); await wait(500); await print(win, `cardapio-${andar}-${w}`);
      if (w === 1920) await print(win, `cardapio-${andar}-${w}-b`);
      igual(await livre(), 'livre', `botão do cardápio livre no ${andar} em ${w}`);
    }
    win.setSize(1920, 1080); await wait(300);
    // tira um item aqui em cima e põe de volta
    await abrirCardapio();
    const antes = await itens();
    await click(win, `[data-cardapio-tirar="${antes[0]}"]`);
    await until(win, `document.querySelectorAll("[data-cardapio-tirar]").length === ${antes.length - 1}`);
    await fecharCardapio();
    await until(win, `document.querySelector(".cassino-bar-qtd").textContent.endsWith("/${antes.length - 1}")`);
    const emCima = await resumo();
    await click(win, '[data-ck-andar-ir="terreo"]');
    await until(win, 'document.querySelector(".cassino-sala").dataset.andar === "terreo" && Boolean(document.querySelector(".cassino-bar-resumo"))');
    igual(await resumo(), emCima, `a conta do bar no ${andar} e no térreo`);
    await abrirCardapio();
    await click(win, `[data-cardapio-por="${antes[0]}"]`);
    await until(win, `document.querySelectorAll("[data-cardapio-tirar]").length === ${antes.length}`);
    await fecharCardapio();
  }
  console.log('CARDAPIO_ANDARES_OK');
  app.exit(0);
}).catch(erro => { console.error(erro); app.exit(1); });
