// Aviso geral: o dono escreve na aba Avisos, o amigo vê a faixa sem nada ficar tapado, fecha, e ela volta no fim da contagem.
// Rodar: npm run teste:tela -- tests/aviso-geral-browser.cjs   (PRINTS=/pasta salva as telas)
const { app, BrowserWindow, ipcMain } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme(); app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-aviso-tela-'));
app.setPath('userData', path.join(pasta, 'electron'));
Object.assign(process.env, { TELINHA_DATA_DIR: path.join(pasta, 'dados'), OWNER_KEY: 'segredo-dono', SFU_SECRET: '', TELINHA_MUSIC: '0' });
const wait = ms => new Promise(r => setTimeout(r, ms));
const js = (win, src) => win.webContents.executeJavaScript(src);
const until = async (win, expr) => { for (let i = 0; i < 120; i++) { if (await js(win, expr)) return; await wait(50); } throw new Error('O estado não chegou: ' + expr); };
const click = (win, sel) => js(win, `document.querySelector(${JSON.stringify(sel)}).click();void 0`);
const exige = async (win, expr, msg) => { if (!await js(win, expr)) throw new Error(msg); };
const print = async (win, nome) => { if (process.env.PRINTS) { await wait(350); fs.writeFileSync(path.join(process.env.PRINTS, nome + '.png'), (await win.webContents.capturePage()).toPNG()); } };
setTimeout(() => { console.error('Tempo esgotado'); app.exit(1); }, 90000);
app.whenReady().then(async () => {
  const prefs = new Map();
  ipcMain.handle('prefs-get', e => prefs.get(e.sender.id) || {});
  ipcMain.handle('prefs-set', (e, patch) => { prefs.set(e.sender.id, { ...prefs.get(e.sender.id), ...patch }); return true; });
  ipcMain.handle('get-game-activity', () => ({ activity: null })); ipcMain.handle('set-global-hotkeys', () => ({}));
  ipcMain.handle('autostart-get', () => ({ supported: false })); ipcMain.handle('gpu-get', () => null); ipcMain.handle('system-idle-seconds', () => 0);
  const backend = await import('../server/server.js'); const server = await backend.startServer(0, '127.0.0.1');
  async function abrir(name, color, visual) {
    const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: 'aviso-' + name, preload: path.join(__dirname, '../electron/preload.cjs'), offscreen: true, backgroundThrottling: false } });
    win.webContents.on('console-message', ev => { if (ev.level === 'error') console.log(name, ev.message); });
    prefs.set(win.webContents.id, { visual, profile: { id: 'aviso-' + name, name, color }, seenWhatsNew: '99', micOn: false });
    handleAppProtocol(win.webContents.session); await win.loadURL(roomUrl('http://127.0.0.1:' + server.address().port));
    await until(win, 'Boolean(window.appState?.myId && document.querySelector("#channel-geral"))');
    await js(win, "document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0");
    win.setSize(1921, 1080); await wait(100); win.setSize(1920, 1080);
    return win;
  }
  const dono = await abrir('Cast', '#e8590c', 'classico'), amigo = await abrir('Bia', '#2f9e44', 'classico');
  const altura = win => js(win, "document.querySelector('#app-layout').getBoundingClientRect().height");
  const antes = await altura(amigo);
  await click(amigo, '#btn-open-settings');
  await exige(amigo, "['avisos','cargos','coins'].every(a => document.querySelector(`#settings-tab-${a}`).classList.contains('hidden'))", 'Quem não é dono viu as abas do dono');
  await js(amigo, "document.querySelector('#modal-settings').classList.add('hidden');void 0");
  await js(dono, "document.querySelector('#btn-open-settings').click();document.querySelector('#input-admin-key').value='segredo-dono';document.querySelector('#btn-admin-login').click();void 0");
  await until(dono, "!document.querySelector('#settings-tab-avisos').classList.contains('hidden')");
  await click(dono, '#settings-tab-avisos');
  await print(dono, 'editor-vazio');
  // atualização em 10 min, com a mensagem pronta
  await exige(dono, "!document.querySelector('#aviso-publicar').disabled && document.querySelector('#aviso-previa .aviso-quando').textContent === 'em 10 min'", 'A atualização pronta deveria poder sair sem escrever nada');
  await click(dono, '#aviso-publicar');
  await until(amigo, "!document.querySelector('#aviso-geral').hidden");
  await exige(amigo, "document.querySelector('#aviso-geral .aviso-quando').textContent === 'em 10 min'", 'Contagem errada');
  await until(dono, "!document.querySelector('#aviso-no-ar').hidden"); await print(dono, 'editor-no-ar');
  const cabe = async (win, nome) => {
    await wait(300);
    const r = await js(win, `(() => { const f = document.querySelector('#aviso-geral').getBoundingClientRect(), a = document.querySelector('#app-layout').getBoundingClientRect(), t = document.querySelector('#app-topbar').getBoundingClientRect(), c = document.querySelector('.mobile-header').getBoundingClientRect();
      return { tapa: f.bottom > a.top + 1 || f.top < Math.max(t.bottom, c.bottom) - 1, sobra: document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1, f: [f.top, f.bottom], a: [a.top, a.bottom], corta: [...document.querySelectorAll('#aviso-geral *')].some(e => e.scrollWidth > e.clientWidth + 1 && e.clientWidth) }; })()`);
    if (r.tapa || r.sobra || r.corta) throw new Error(nome + ': ' + JSON.stringify(r));
    await print(win, nome);
  };
  for (const tema of ['escuro', 'preto', 'claro']) { await js(amigo, `document.documentElement.dataset.theme='${tema}';void 0`); await cabe(amigo, 'classico-' + tema); }
  for (const visual of ['vidro', 'terminal']) {
    await js(amigo, `document.querySelector('input[name=visual][value=${visual}]').click();void 0`);
    for (const tema of visual === 'vidro' ? ['escuro', 'claro'] : ['escuro']) { await js(amigo, `document.documentElement.dataset.theme='${tema}';void 0`); await wait(300); await cabe(amigo, `${visual}-${tema}`); }
  }
  // recado comprido, em janela pequena e no celular
  await js(dono, "document.querySelector('[name=aviso-tipo][value=aviso]').click();const t=document.querySelector('#aviso-texto');t.value='Hoje tem torneio de 21 às 22h, valendo 10 mil coins pra quem ficar em primeiro. Quem quiser entrar manda mensagem até as 21h30 no canal de texto, e quem perder a hora fica de fora dessa vez mas entra na próxima semana sem falta.';t.dispatchEvent(new Event('input',{bubbles:true}));void 0");
  await exige(dono, "document.querySelector('#aviso-campo-quando').hidden && !document.querySelector('#aviso-campo-dura').hidden", 'Recado não tem hora, tem duração');
  await print(dono, 'editor-recado'); await click(dono, '#aviso-publicar');
  await until(amigo, "document.querySelector('#aviso-geral .aviso-mais').textContent === '+1'");
  await js(amigo, "document.querySelector('input[name=visual][value=vidro]').click();document.documentElement.dataset.theme='escuro';void 0");
  // dois no ar: a faixa mostra o recado novo só depois da atualização, e o ícone abre a lista com os dois
  await exige(amigo, "document.querySelector('#aviso-geral .aviso-mais').textContent === '+1' && document.querySelector('#btn-avisos').classList.contains('tem-novo')", 'Faltou mostrar que tem outro aviso');
  await click(amigo, '#aviso-geral .aviso-fechar');
  await until(amigo, "document.querySelector('#aviso-geral').dataset.tipo === 'aviso' && document.querySelector('#aviso-geral .aviso-mais').hidden");
  amigo.setSize(1100, 700); await cabe(amigo, 'recado-1100');
  amigo.setSize(390, 844); await cabe(amigo, 'recado-celular');
  amigo.setSize(1920, 1080); await wait(300);
  await click(dono, '#aviso-publicar'); await wait(100); // sem texto não publica
  await js(dono, "const t2=document.querySelector('#aviso-texto');t2.value='Sábado tem corrida de cavalos às 20h.';t2.dispatchEvent(new Event('input',{bubbles:true}));void 0"); await click(dono, '#aviso-publicar');
  await until(dono, "document.querySelectorAll('#aviso-no-ar-lista li').length === 3");
  await js(dono, "const t3=document.querySelector('#aviso-texto');t3.value='quarto';t3.dispatchEvent(new Event('input',{bubbles:true}));void 0");
  await exige(dono, "document.querySelector('#aviso-publicar').disabled && /Já tem 3/.test(document.querySelector('#aviso-status').textContent)", 'O quarto aviso não podia sair');
  await js(dono, "const t4=document.querySelector('#aviso-texto');t4.value='';t4.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('.modal-body').scrollTop=0;void 0"); await print(dono, 'editor-tres');
  for (const [visual, tema] of [['classico', 'escuro'], ['classico', 'claro'], ['terminal', 'escuro'], ['vidro', 'escuro']]) {
    await js(amigo, `document.querySelector('input[name=visual][value=${visual}]').click();document.documentElement.dataset.theme='${tema}';void 0`); await wait(200);
    if (visual === 'classico' && tema === 'escuro') await print(amigo, 'icone-novo');
    await click(amigo, '#btn-avisos'); await until(amigo, "document.querySelector('#avisos-lista').matches(':popover-open')");
    await exige(amigo, "(() => { const l = document.querySelector('#avisos-lista').getBoundingClientRect(), b = document.querySelector('#btn-avisos').getBoundingClientRect(); return document.querySelectorAll('#avisos-lista-itens li').length === 3 && l.top >= b.bottom && l.right <= innerWidth && l.left >= 0 && document.querySelector('#avisos-lista-editar').hidden; })()", 'Lista de avisos fora do lugar');
    await print(amigo, `lista-${visual}-${tema}`);
    await click(amigo, '#btn-avisos'); await until(amigo, "!document.querySelector('#avisos-lista').matches(':popover-open')");
  }
  // abrir a lista conta como lido, devolve o espaço e a faixa não volta sozinha
  await exige(amigo, "!document.querySelector('#btn-avisos').classList.contains('tem-novo')", 'Aviso lido continuou marcado como novo');
  amigo.setSize(390, 844); await wait(300); await click(amigo, '#btn-mobile-avisos'); await wait(100);
  await exige(amigo, "(() => { const l = document.querySelector('#avisos-lista').getBoundingClientRect(); return l.width > 300 && l.left >= 0 && l.right <= innerWidth && l.top > 40; })()", 'Lista fora da tela no celular');
  await print(amigo, 'lista-celular'); await js(amigo, "document.querySelector('#avisos-lista').hidePopover();void 0"); amigo.setSize(1920, 1080); await wait(300);
  if (Math.abs(await altura(amigo) - antes) > 1) throw new Error('A faixa fechada continuou ocupando espaço');
  await exige(amigo, "document.querySelector('#aviso-geral').hidden", 'A faixa não fechou');
  // em tela cheia o aviso novo aparece por cima
  await js(amigo, "document.body.classList.add('stage-fullscreen');void 0");
  await js(dono, "document.querySelector('[name=aviso-tipo][value=atualizacao]').click();document.querySelector('#aviso-quando').value='5';document.querySelector('#aviso-form').dispatchEvent(new Event('input',{bubbles:true}));void 0"); await click(dono, '#aviso-publicar');
  await until(amigo, "document.querySelector('#aviso-geral').matches(':popover-open')"); await print(amigo, 'tela-cheia');
  await js(amigo, "document.body.classList.remove('stage-fullscreen');document.dispatchEvent(new Event('fullscreenchange'));void 0");
  await until(amigo, "!document.querySelector('#aviso-geral').hasAttribute('popover') && !document.querySelector('#aviso-geral').hidden");
  // fechou cedo: volta nos 2 minutos finais
  await click(amigo, '#aviso-geral .aviso-fechar');
  // a hora do servidor vai junto do aviso; mexer no relógio do app derrubaria a conexão
  const lista = JSON.parse(fs.readFileSync(path.join(process.env.TELINHA_DATA_DIR, 'avisos-gerais.json'), 'utf8')), acertar = min => backend.io.emit('avisos-gerais', { agora: Date.now() + min * 60000, lista });
  acertar(3.5);
  await until(amigo, "!document.querySelector('#aviso-geral').hidden && document.querySelector('#aviso-geral .aviso-quando').textContent === 'em 2 min'");
  acertar(0);
  // o servidor cai pra atualizar
  await js(dono, "document.querySelector('#aviso-no-ar-lista li[data-tipo=atualizacao] button').click();void 0"); await wait(200); await print(dono, 'tirar');
  await js(dono, "[...document.querySelectorAll('button')].filter(b => b.offsetParent && b.textContent.trim() === 'Tirar do ar').at(-1).click();void 0");
  await until(amigo, "document.querySelector('#aviso-geral').hidden");
  await until(dono, "document.querySelectorAll('#aviso-no-ar-lista li').length === 2 && !document.querySelector('#aviso-publicar').disabled");
  await click(dono, '#aviso-publicar'); await until(amigo, "!document.querySelector('#aviso-geral').hidden");
  backend.io.close();
  await until(amigo, "document.querySelector('#aviso-geral .aviso-quando').textContent === 'atualizando, já volta'"); await print(amigo, 'caiu');
  console.log('Aviso geral ok'); app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
