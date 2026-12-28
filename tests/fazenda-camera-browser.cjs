// Câmera da fazenda: afasta até 50%, e o zoom continua o mesmo indo ao Cassino, editando e reabrindo o app.
// Rodar: npm run teste:tela -- tests/fazenda-camera-browser.cjs   (PRINTS=/pasta salva as telas)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-camera-'));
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
const print = async (win, nome) => { if (process.env.PRINTS) { await wait(700); fs.writeFileSync(path.join(process.env.PRINTS, nome + '.png'), (await win.webContents.capturePage()).toPNG()); } };

app.whenReady().then(async () => {
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: 'camera', offscreen: true, backgroundThrottling: false } });
  win.webContents.setAudioMuted(true);
  handleAppProtocol(win.webContents.session);
  const erros = [], faltou = [];
  win.webContents.on('console-message', ev => { if (ev.level === 'error') erros.push(ev.message); });
  win.webContents.session.webRequest.onCompleted({ urls: ['*://*/*'] }, r => { if (r.statusCode === 404) faltou.push(r.url); });
  await win.loadURL(roomUrl(`http://127.0.0.1:${server.address().port}`));
  win.setSize(1921, 1080); await wait(100); win.setSize(1920, 1080); // sem isso a janela sem tela fica minúscula
  await until(win, 'Boolean(window.appState && document.querySelector("#channel-geral"))');
  await js(win, `document.querySelector('#input-profile-name').value='Ana';document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0`);
  await require('./conta-atividades.cjs')(win, 'Ana', { click, js, until });
  await click(win, '#atividades-open');
  await until(win, '!document.querySelector("#salao-jogos").hidden');
  await click(win, '.salao-cartao[data-jogo="cassino"]');
  await until(win, '!document.querySelector(".cassino-jogo").hidden && !document.querySelector(".cassino-teste").hidden');
  await win.webContents.insertCSS('.tut { display: none !important; }'); // o tutorial tem teste próprio e escurece os prints
  const exige = async (expr, msg) => { if (!await js(win, expr)) throw Error(msg + ' (' + await zoom() + ')'); };
  const zoom = () => js(win, 'document.querySelector(".cassino-zoom-faz .zoom-val").textContent');
  const camera = () => js(win, `(() => { const s = document.querySelector('.cassino-fazenda').style; return ['--zoom-faz', '--pan-x', '--pan-y'].map(p => s.getPropertyValue(p)).join(' '); })()`);
  const igual = async (quer, msg) => { const tem = await camera(); if (tem !== quer) throw Error(`${msg}: era ${quer}, ficou ${tem}`); };
  const aba = async nome => { await click(win, `[data-cena-aba="${nome}"]`); await wait(250); };
  await aba('roca'); await until(win, 'Boolean(document.querySelector(".faz-obj.obj-celeiro"))');
  await click(win, '.cassino-maximizar'); await until(win, '!document.querySelector(".cassino-marco-modal").hidden'); await click(win, '[data-fechar-marco]');
  await exige('document.querySelector(".zoom-val").textContent === "100%"', 'Deveria abrir em 100%');
  // 120% continua 120% depois do Cassino e dos Amigos
  await click(win, '[data-zoom-faz="0.2"]'); const perto = await camera(); await exige('document.querySelector(".zoom-val").textContent === "120%"', 'O + deveria dar 120%');
  await aba('cassino'); await aba('roca'); await igual(perto, 'O zoom mudou voltando do Cassino');
  await aba('amigos'); await aba('roca'); await igual(perto, 'O zoom mudou voltando dos Amigos');
  // editar abre em 100% e devolve a câmera, cancelando ou saindo pela aba
  await click(win, '.cassino-editar-faz'); await exige('document.querySelector(".zoom-val").textContent === "Geral"', 'Editar deveria abrir em 100%');
  await click(win, '[data-faz-cancelar]'); await igual(perto, 'Cancelar o Editar perdeu a câmera');
  await click(win, '.cassino-editar-faz'); await aba('cassino'); await aba('roca'); await igual(perto, 'Sair do Editar pela aba perdeu a câmera');
  // afasta até 50% e para ali; a fazenda fica inteira no meio, sem buraco em volta
  for (let i = 0; i < 6; i++) await click(win, '[data-zoom-faz="-0.2"]');
  await exige('document.querySelector(".zoom-val").textContent === "50%"', 'Deveria parar em 50%'); await wait(400);
  await js(win, `(() => { const c = document.querySelector('.cassino-cena[data-cena="roca"]').getBoundingClientRect(), f = document.querySelector('.cassino-fazenda').getBoundingClientRect();
    if (f.left < c.left || f.right > c.right || f.top < c.top || f.bottom > c.bottom || Math.abs(f.left + f.right - c.left - c.right) > 4) throw Error('A fazenda não ficou inteira no meio: ' + JSON.stringify([c, f])); })()`);
  await print(win, 'camera-50');
  // nas outras estações a mata usa os pinheiros delas (o sol do verão fica na camada de cima)
  await click(win, '[data-injetar-teste="coins"]');
  for (const est of process.env.PRINTS ? ['verao', 'outono', 'inverno'] : ['verao']) {
    await click(win, '.cassino-abrir-loja'); await click(win, '[data-loja-aba="decoracao_faz"]'); await until(win, `Boolean(document.querySelector('[data-tema-faz="${est}"].pode'))`); await click(win, `[data-tema-faz="${est}"]`);
    await until(win, `document.querySelector('.cassino-cena[data-cena="roca"]').dataset.estacao === '${est}'`); await click(win, '[data-fechar-loja]');
    await exige(`getComputedStyle(document.querySelector('.cassino-fazenda-mata')).backgroundImage.includes('pinheiro-${est}')`, 'A mata não acompanhou a estação ' + est); await print(win, 'camera-50-' + est);
  }
  // com a fazenda pequena, o clique ainda acerta a peça certa
  const ponto = await js(win, `(() => { const r = document.querySelector('.faz-obj.obj-celeiro').getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()`);
  await exige(`Boolean(document.elementFromPoint(${ponto.x}, ${ponto.y})?.closest('.obj-celeiro'))`, 'O clique não acerta o celeiro em 50%');
  // a roda do mouse também afasta e aproxima
  await js(win, `document.querySelector('.cassino-cena[data-cena="roca"]').dispatchEvent(new WheelEvent('wheel', { deltaY: -100, clientX: 700, clientY: 500, bubbles: true, cancelable: true })); void 0`);
  await exige('document.querySelector(".zoom-val").textContent === "66%"', 'A roda deveria aproximar'); await wait(500);
  // fechou e abriu o app: volta do jeito que estava
  const longe = await camera(); await win.reload(); await until(win, 'Boolean(window.appState?.myId && document.querySelector("#channel-geral"))');
  await js(win, "document.querySelectorAll('.modal-backdrop').forEach(el => el.classList.add('hidden')); void 0");
  await until(win, '!document.querySelector("#atividades-open").disabled'); await click(win, '#atividades-open'); await until(win, '!document.querySelector("#salao-jogos").hidden');
  await click(win, '.salao-cartao[data-jogo="cassino"]'); await until(win, '!document.querySelector(".cassino-jogo").hidden && Boolean(document.querySelector(".ck-compra"))');
  await aba('roca'); await until(win, 'Boolean(document.querySelector(".faz-obj.obj-celeiro"))'); await igual(longe, 'O zoom não voltou reabrindo o app');
  // tamanho da janela do dono no print dele
  win.setSize(1181, 885); await wait(600); await click(win, '[data-zoom-faz="reset"]'); await wait(400); await print(win, 'camera-janela-100');
  if (faltou.length) throw Error('Arquivos que não existem: ' + [...new Set(faltou)].join(', '));
  if (erros.length) throw Error('Erros na interface: ' + erros.join(' | '));
  console.log('Câmera da fazenda ok'); app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
