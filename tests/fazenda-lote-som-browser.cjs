// Botão Selecionar da fazenda (arrancar vários canteiros), volume dos efeitos, selos do Marco e pontos da doação.
// Rodar: npm run teste:tela -- tests/fazenda-lote-som-browser.cjs   (PRINTS=/pasta salva as telas)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-lote-'));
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
  const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: 'lote', offscreen: true, backgroundThrottling: false } });
  win.webContents.setAudioMuted(true);
  handleAppProtocol(win.webContents.session);
  const pedidos = [];
  backend.io.on('connection', s => s.use((p, next) => { if (p[0] === 'cassino') pedidos.push(p[1]); next(); }));
  await win.loadURL(roomUrl(`http://127.0.0.1:${server.address().port}`));
  win.setSize(1921, 1080); await wait(100); win.setSize(1920, 1080); // sem isso a janela sem tela fica minúscula
  await until(win, 'Boolean(window.appState && document.querySelector("#channel-geral"))');
  await js(win, `document.querySelector('#input-profile-name').value='Ana';document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));document.querySelector('#channel-geral')?.click();void 0`);
  await require('./conta-atividades.cjs')(win, 'Ana', { click, js, until });
  await wait(300);
  const antes = pedidos.filter(p => p.acao === 'ver');
  if (!antes.length || !antes.every(p => p.fundo === true)) throw Error('com o cassino fechado o app tem que avisar que é de fundo: ' + JSON.stringify(antes));
  await click(win, '#atividades-open');
  await until(win, '!document.querySelector("#salao-jogos").hidden');
  await click(win, '.salao-cartao[data-jogo="cassino"]');
  await until(win, '!document.querySelector(".cassino-jogo").hidden && !document.querySelector(".cassino-teste").hidden');
  igual(pedidos.filter(p => p.acao === 'ver').at(-1).fundo, false, 'com o cassino aberto a pessoa está aqui');
  await win.webContents.insertCSS('.tut { display: none !important; } .cassino-teste { display: none !important; } .catalogo-palco, .jornal-gaveta { animation: none !important; opacity: 1 !important; transform: none !important; }');
  await until(win, 'document.querySelector(".ck-compra")');

  // Volume: música e efeitos separados, guardados no aparelho
  await js(win, 'document.querySelector("[data-musica-toggle]").focus(); void 0'); await wait(300);
  igual(await js(win, `[...document.querySelectorAll('.cassino-musica-pop label')].map(l => l.textContent.trim())`), ['Música', 'Efeitos'], 'controles de som');
  igual(await js(win, `(() => { const r = document.querySelector('.cassino-musica-pop').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && getComputedStyle(document.querySelector('.cassino-musica-pop')).opacity === '1'; })()`), true, 'menu de som aberto e na tela');
  await print(win, 'som');
  await js(win, `(() => { const i = document.querySelector('.cassino-efeitos-vol'); i.value = 30; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); document.activeElement.blur(); })()`);
  igual(await js(win, `[localStorage.getItem('telinha.cassino.efeitosVol'), document.querySelector('.cassino-musica-vol').value]`), ['30', '22'], 'só os efeitos mudam');

  // Fazenda: Selecionar, marcar todos e arrancar de uma vez
  await click(win, '[data-cena-aba="roca"]');
  await until(win, 'Boolean(document.querySelector(".faz-canteiro"))');
  const plantados = `document.querySelectorAll('.faz-canteiro:not(.vazio):not(.bloqueado)').length`;
  for (const [w, h] of [[1920, 1080], [1280, 720], [900, 700]]) {
    win.setSize(w, h); await wait(500);
    const r = await js(win, `(() => { const b = document.querySelector('.faz-hud-br [data-roca="selecionar"]').getBoundingClientRect(), a = document.querySelector('.faz-hud-br').getBoundingClientRect(), z = document.querySelector('.cassino-zoom-faz').getBoundingClientRect();
      const alvo = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      return { visivel: b.width > 40 && b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight, clicavel: Boolean(alvo?.closest('[data-roca="selecionar"]')), estoque: (e => !e || e.right <= a.left || e.bottom <= a.top)(document.querySelector('.faz-hud-bl:not([hidden])')?.getBoundingClientRect()), bate: !(a.right < z.left || a.left > z.right || a.bottom <= z.top || a.top >= z.bottom) }; })()`);
    await print(win, `fazenda-${w}`);
    igual(r, { visivel: true, clicavel: true, estoque: true, bate: false }, `botão Selecionar em ${w}`);
  }
  win.setSize(1920, 1080); await wait(400);
  await click(win, '.faz-hud-br [data-roca="selecionar"]');
  await until(win, '!document.querySelector(".cassino-selecao-canteiros").hidden');
  igual(await js(win, `document.querySelector('.faz-hud-br [data-roca="selecionar"]').textContent`), 'Concluir seleção', 'botão ligado');
  await click(win, '[data-sel-grupo="todos"]'); await wait(150);
  if (!await js(win, plantados)) { // canteiros vazios: planta todos primeiro
    await click(win, '[data-sel-acao="plantar"]'); await until(win, '!document.querySelector(".cassino-sementes").hidden');
    await click(win, '.cassino-sementes [data-semente]:not([disabled])'); await until(win, `${plantados} > 1`);
    if (await js(win, 'document.querySelector(".cassino-selecao-canteiros").hidden')) await click(win, '.faz-hud-br [data-roca="selecionar"]');
    if (/^0 /.test(await js(win, 'document.querySelector(".sel-cont").textContent'))) await click(win, '[data-sel-grupo="todos"]');
    await wait(150);
  }
  const tinha = await js(win, plantados); await print(win, 'selecao');
  await click(win, '[data-sel-acao="arrancar"]'); await wait(150);
  igual(await js(win, plantados), tinha, 'o primeiro toque só pede confirmação');
  await click(win, '[data-sel-acao="arrancar"]');
  await until(win, `${plantados} === 0`);
  console.log('arrancou', tinha, 'canteiros de uma vez');
  if (tinha < 2) throw Error('tinha que arrancar vários');

  // Selos no Marco: a lista explica de onde eles vêm
  await js(win, `document.querySelector('.cassino-selecao-canteiros').hidden || document.querySelector('[data-sel-acao="fechar"]').click(); void 0`);
  await click(win, '[data-subir-marco-teste="1"]'); await wait(500);
  await js(win, 'if (!document.querySelector(".cassino-marco-modal").hidden) document.querySelector("[data-fechar-marco]").click(); void 0');
  await js(win, `document.querySelector('.faz-marco-widget') || document.querySelector('[data-marco-widget-toggle]')?.click(); void 0`); await wait(300);
  const marco = await js(win, `document.querySelector('.faz-marco-widget')?.textContent || ''`);
  console.log('marco:', marco);
  await print(win, 'marco');

  // Doação: os pontos de cada item seguem o valor dele, do maior pro menor
  await click(win, '.cassino-maximizar'); await wait(800); // despensa cheia de tudo
  await js(win, 'if (!document.querySelector(".cassino-marco-modal").hidden) document.querySelector("[data-fechar-marco]").click(); void 0');
  await click(win, '[data-abrir-jornal]'); await until(win, '!document.querySelector(".cassino-jornal-modal").hidden');
  await click(win, '[data-jornal-aba="vila"]'); await until(win, 'Boolean(document.querySelector("[data-jornal-gaveta=\\"doar-vila\\"]"))');
  await click(win, '[data-jornal-gaveta="doar-vila"]'); await until(win, 'Boolean(document.querySelector(".vila-doar-btn"))');
  const pts = await js(win, `[...document.querySelectorAll('.vila-doar-btn b')].map(b => Number(b.textContent.replace('+', '')))`);
  console.log('doação', pts); await print(win, 'doacao');
  igual(pts, [...pts].sort((a, b) => b - a), 'do que vale mais pro que vale menos');
  if (new Set(pts).size < 3) throw Error('os pontos deviam mudar com o item');
  console.log('Selecionar, som, selos e doação ok');
  app.exit(0);
}).catch(e => { console.error('Falhou:', e.message); app.exit(1); });
setTimeout(() => { console.error('Falhou: demorou demais'); app.exit(1); }, 90e3);
