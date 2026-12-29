// Clientes especiais do cassino: o balão diz o que cada um dá, cota separada no painel, Azarão junto com a Baleia.
// Rodar: npm run teste:tela -- tests/clientes-especiais-browser.cjs   (PRINTS=/pasta salva as telas)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-clientes-'));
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
  const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: 'clientes', offscreen: true, backgroundThrottling: false } });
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

  const cotas = () => js(win, `[...document.querySelectorAll('.ck-clientes li')].map(l => l.textContent)`);
  igual(await cotas(), ['5', '4'], 'boteco: a cota do Freguês e a do Azarão');
  await js(win, 'document.querySelector(".cassino-maximizar").click(); void 0');
  await until(win, 'document.querySelectorAll(".ck-clientes li").length === 5');
  await wait(600); await js(win, 'if (!document.querySelector(".cassino-marco-modal").hidden) document.querySelector("[data-fechar-marco]").click(); void 0');
  igual(await cotas(), ['5', '3', '4', '2', '2'], 'prédio inteiro: uma cota pra cada um');

  // O servidor de teste manda um de cada, na ordem: freguês, trapaceiro, azarão, baleia, fiscal
  const doTeste = '.ck-chamado[data-ck-evento^="-"]';
  const chamar = async () => {
    await click(win, '[data-ck-teste-ev]'); await until(win, `Boolean(document.querySelector('${doTeste} small')?.textContent)`); await wait(300);
    return js(win, `(() => { const b = document.querySelector('${doTeste}'), r = b.getBoundingClientRect(), s = b.querySelector('small').getBoundingClientRect(); return { texto: b.querySelector('small').textContent, dentro: s.left >= r.left && s.right <= r.right && s.bottom <= r.bottom, menor: b.classList.contains('menor') }; })()`);
  };
  const atender = async () => { await click(win, doTeste); await until(win, `!document.querySelector('${doTeste}')`); await wait(150); };
  const promete = [ // a despensa do Máximo tem prato pra Baleia e agrado pro Fiscal
    /^\+6 min de renda$/, /^\+\d+(,\d)? min, corre!$/, /^alavanca ×77 por 13 s$/, /^tudo ×6$/, /^85%: \+14 min, senão −2$/];
  for (const [i, re] of promete.entries()) {
    const c = await chamar(); console.log(i, JSON.stringify(c));
    if (!re.test(c.texto) || !c.dentro || c.menor) throw Error('balão errado: ' + JSON.stringify(c));
    if (i === 1) { const antes = parseFloat(c.texto.slice(1).replace(',', '.')); await wait(3000); const depois = parseFloat((await js(win, `document.querySelector('${doTeste} small').textContent`)).slice(1).replace(',', '.')); if (!(depois < antes)) throw Error(`o prêmio do Trapaceiro tem que cair: ${antes} → ${depois}`); }
    await print(win, `cliente-${i}`);
    await atender();
    if (i === 3) {
      const t = await js(win, 'document.querySelector(".ck-buff").textContent'); console.log(t);
      if (!/Azarão.*×77/.test(t) || !/Baleia.*×[46]/.test(t)) throw Error('os dois efeitos deviam aparecer juntos: ' + t);
      await print(win, 'juntos');
    }
  }
  igual(await cotas(), ['4', '2', '3', '1', '1'], 'cada um gastou só a cota dele');

  // Passou da cota da Baleia: volta mais fraca e avisando, sem mexer nas outras
  await js(win, 'void 0');
  for (let v = 0; v < 2; v++) for (let i = 0; i < 5; i++) { const c = await chamar(); if (v === 1 && i === 4) { console.log('fraco', JSON.stringify(c)); if (!c.menor || !/^\d+%: \+1,4 min, senão −0,2$/.test(c.texto)) throw Error('fiscal fora da cota: ' + JSON.stringify(c)); await print(win, 'fraco'); } await atender(); }
  igual(await cotas(), ['2', '0', '1', '0', '0'], 'cotas no fim');
  if (await js(win, 'document.querySelectorAll(".ck-clientes li.acabou").length') !== 3) throw Error('quem acabou fica apagado');
  win.setSize(1280, 720); await wait(500); await js(win, `document.querySelector('.ck-clientes').scrollIntoView({ block: 'center' }); void 0`); await print(win, 'painel-1280');
  const sobra = await js(win, `(() => { const e = document.querySelector('.ck-clientes'); return e.scrollWidth - e.clientWidth; })()`); if (sobra > 1) throw Error('a lista de clientes estourou o painel');
  console.log('Clientes especiais ok');
  app.exit(0);
}).catch(e => { console.error('Falhou:', e.message); app.exit(1); });
setTimeout(() => { console.error('Falhou: demorou demais'); app.exit(1); }, 80e3);
