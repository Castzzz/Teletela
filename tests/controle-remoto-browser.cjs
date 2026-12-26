// Passar o controle entre dois apps: pedido, autorização, vídeo direto, comandos chegando no ajudante
// (de mentira aqui) e devolução; depois com o caminho direto bloqueado, pelo repasse do SFU de verdade.
// Nenhuma tecla é repetida neste PC.
const { app, BrowserWindow, ipcMain } = require('electron');
app.commandLine.appendSwitch('mute-audio');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-features', 'WebRtcHideLocalIpsWithMdns'); // sem mDNS neste teste sem rede
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
const { createControleRemoto } = require('../electron/controle-remoto.cjs');
registerAppScheme();
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-controle-'));
app.setPath('userData', path.join(dir, 'electron'));
app.on('window-all-closed', () => {});
const pause = ms => new Promise(r => setTimeout(r, ms));
const js = (w, code) => w.webContents.executeJavaScript(code, true);
const click = async (w, s) => { if (!await js(w, `(()=>{const e=document.querySelector(${JSON.stringify(s)});e?.click();return Boolean(e);})()`)) throw new Error('Não está na tela: ' + s); };
async function until(w, code) { for (let i = 0; i < 160; i++) { if (await js(w, code).catch(() => false)) return; await pause(60); } throw new Error('Estado esperado: ' + code); }
async function ate(f, nome) { for (let i = 0; i < 100; i++) { if (f()) return; await pause(50); } throw new Error('Não aconteceu: ' + nome); }
const LINUX = process.env.EMPRESTA === 'linux'; // quem empresta no Linux/Wayland, com dois monitores
const PORT = Number(process.env.PORT) || (LINUX ? 4067 : 4057), PRINTS = process.env.PRINTS;
const print = async (w, n) => { if (PRINTS) fs.writeFileSync(path.join(PRINTS, n + '.png'), (await w.webContents.capturePage()).toPNG()); };

const registro = path.join(dir, 'recebido.txt');
const AJUDANTE = `const fs=require('fs');const args=process.argv.slice(1);const diz=t=>process.stdout.write(t+'\\n');
  if(args.includes('--checar')){diz('vigem 1');process.exit(0);}
  fs.appendFileSync(${JSON.stringify(registro)},'args '+args.join(' ')+'\\n');diz('vigem 1');diz('ready');diz('foco 1');diz('mouse livre');
  let b=Buffer.alloc(0);process.stdin.on('data',d=>{b=Buffer.concat([b,d]);while(b.length>1&&b.length>=2+b.readUInt16LE(0)){const n=b.readUInt16LE(0),p=b.subarray(2,2+n);b=b.subarray(2+n);if(p[0]!==8)fs.appendFileSync(${JSON.stringify(registro)},[...p].join(',')+'\\n');}});
  process.stdin.on('end',()=>{fs.appendFileSync(${JSON.stringify(registro)},'fim\\n');process.exit(0);});`;
const recebido = () => fs.existsSync(registro) ? fs.readFileSync(registro, 'utf8').split('\n') : [];
const errosTela = [];
let servidor, sfu;
const fechar = codigo => { servidor?.kill(); sfu?.kill(); fs.rmSync(dir, { recursive: true, force: true }); app.exit(codigo); };
setTimeout(() => { console.error('Tempo esgotado'); fechar(1); }, 110000);

app.whenReady().then(async () => {
  const node = process.env.npm_node_execpath || 'node';
  const go = process.env.GO || (fs.existsSync(path.join(os.homedir(), '.local/go/bin/go')) ? path.join(os.homedir(), '.local/go/bin/go') : 'go');
  execFileSync(go, ['build', '-o', path.join(dir, 'sfu'), './sfu'], { cwd: path.join(__dirname, '..') });
  const segredo = 'segredo-so-deste-teste', portaSfu = PORT + 1500, portaMidia = PORT + 3500; // longe da 5061, que o Chromium bloqueia
  sfu = spawn(path.join(dir, 'sfu'), [], { stdio: 'ignore', env: { ...process.env, PORT: String(portaSfu), MEDIA_PORT: String(portaMidia), SFU_HOST: '127.0.0.1', SFU_SECRET: segredo, ICE_SERVERS: '[]', PUBLIC_IP: '' } });
  servidor = spawn(node, [path.join(__dirname, '../server/server.js')], { stdio: 'ignore', env: { ...process.env, ELECTRON_RUN_AS_NODE: '', PORT: String(PORT), SFU_SECRET: segredo, SFU_MEDIA_PORT: String(portaMidia), SFU_INTERNAL_URL: `http://127.0.0.1:${portaSfu}`, SFU_PATH: `ws://127.0.0.1:${portaSfu}/ws`, TELINHA_DATA_DIR: path.join(dir, 'dados') } });
  for (let i = 0; i < 100; i++) { if (await fetch(`http://127.0.0.1:${PORT}/api/health`).then(r => r.ok, () => false)) break; await pause(100); }
  const prefs = new Map(), atalhos = new Map();
  ipcMain.handle('prefs-get', e => prefs.get(e.sender.id) || {});
  ipcMain.handle('prefs-set', (e, patch) => { prefs.set(e.sender.id, { ...prefs.get(e.sender.id), ...patch }); return true; });
  for (const [canal, valor] of Object.entries({ 'set-global-hotkeys': {}, 'get-game-activity': { activity: null }, 'autostart-get': { supported: false }, 'gpu-get': {}, 'system-idle-seconds': null, 'select-desktop-source': true, 'start-win-audio': { ok: false }, 'stop-win-audio': {}, 'fixar-transmissao': true,
    'get-desktop-sources': [{ id: 'window:4242:0', name: 'Jogo', thumbnail: '', type: 'window' }] })) ipcMain.handle(canal, () => valor);
  createControleRemoto({ ipcMain, shell: {}, confiavel: () => true, plataforma: LINUX ? 'linux' : 'win32', wayland: true, exe: process.execPath, comando: [node, '-e', AJUDANTE, '--'],
    screen: { getAllDisplays: () => [{ id: 1, label: 'DP-1', bounds: { x: 0, y: 0, width: 1280, height: 720 } }, ...(LINUX ? [{ id: 2, label: 'HDMI-A-1', bounds: { x: 1280, y: 0, width: 1920, height: 1080 } }] : [])] }, desktopCapturer: { getSources: async () => [{ id: 'screen:0:0', display_id: '1' }] },
    globalShortcut: { register: (a, f) => { atalhos.set(a, f); return true; }, unregister: a => atalhos.delete(a), isRegistered: a => atalhos.has(a) } }).setup();
  // O app de quem empresta acha que está no Windows
  const preload = path.join(dir, 'preload.cjs');
  fs.writeFileSync(preload, fs.readFileSync(path.join(__dirname, '../electron/preload.cjs'), 'utf8').replace(/isWayland: .*/, `isWayland: ${LINUX},`).replaceAll('process.platform', LINUX ? "'linux'" : "'win32'"));
  async function open(nome, w = 1366, h = 768) {
    const win = new BrowserWindow({ width: w, height: h, show: false, webPreferences: { preload, contextIsolation: true, nodeIntegration: false, partition: 'controle-' + nome, offscreen: true, backgroundThrottling: false } });
    win.webContents.on('console-message', e => { if (/ReferenceError|TypeError/.test(e.message)) errosTela.push(e.message); if (e.level === 'error' || /Controle\]/.test(e.message)) console.log(`[${nome}]`, e.message); });
    win.webContents.session.setPermissionRequestHandler((_w, _p, cb) => cb(true));
    handleAppProtocol(win.webContents.session);
    await win.loadURL(roomUrl(`http://127.0.0.1:${PORT}`)); win.setSize(w + 1, h); win.setSize(w, h);
    await until(win, 'Boolean(window.appState?.myId)');
    await js(win, `electronAPI.setPrefs({profile:{id:'perfil-${nome}',name:'${nome}',color:'#5865f2'},seenWhatsNew:'99'});void 0`);
    win.webContents.reload();
    await until(win, `document.querySelector('#dock-user-name').textContent==='${nome}'&&Boolean(appState.myId)`);
    await until(win, "Boolean(document.querySelector('#channel-geral .channel-row'))");
    await js(win, "document.querySelectorAll('.modal-backdrop').forEach(e=>e.classList.add('hidden'));document.querySelector('#channel-geral .channel-row').click();void 0");
    await until(win, "appState.currentChannelId==='geral'");
    return win;
  }
  const dono = await open('Cast'), joga = await open('Neves');
  // Uma "tela" desenhada no lugar da captura, escolhida pelo seletor de verdade (janela 4242)
  await js(dono, `(()=>{const c=document.createElement('canvas');c.width=1280;c.height=720;const x=c.getContext('2d');let n=0;
    setInterval(()=>{x.fillStyle='#1b6b3a';x.fillRect(0,0,1280,720);x.fillStyle='#fff';x.font='80px sans-serif';x.fillText('JOGO '+(++n),420,380);},16);
    navigator.mediaDevices.getDisplayMedia=async()=>c.captureStream(60);navigator.mediaDevices.getUserMedia=async()=>{throw new Error('sem som no teste')};})()`);
  const donoId = await js(dono, 'appState.myId');
  await click(dono, '#btn-share-screen');
  if (LINUX) { // o app só pergunta o som; a tela quem escolhe é o portal
    await until(dono, "document.querySelectorAll('#audio-picker-other .audio-source').length === 2");
    await click(dono, '#audio-picker-other .audio-source:last-child');
    await until(dono, "Boolean(appState.localScreenStream) && !appState.localScreenStream.fonteId");
  }
  else {
    await until(dono, "Boolean(document.querySelector('[data-picker-tab=windows]'))"); await click(dono, '[data-picker-tab=windows]');
    await until(dono, "Boolean(document.querySelector('.screen-picker-item'))");
    await click(dono, '.screen-picker-item');
    await until(dono, "appState.localScreenStream?.fonteId === 'window:4242:0'");
  }
  await until(joga, `Boolean(document.querySelector('[data-stream-key="${donoId}"]'))`);
  await click(joga, `[data-stream-key="${donoId}"]`);
  await until(joga, `document.querySelector('[data-controle-jogar="${donoId}"]')?.hidden === false`);
  await print(joga, '1-assistindo');

  // Linux: escolhe o monitor, o mouse vai com ele, e quem joga prende o mouse na mão
  async function linux() {
    assert.match(await js(dono, "document.querySelector('#controle-recebido').innerText"), /toma de volta pelo botão[\s\S]*qualquer coisa do seu PC[\s\S]*Qual monitor/);
    assert.deepEqual(await js(dono, "[...document.querySelectorAll('#controle-qual-tela option')].map(o => o.textContent)"), ['DP-1 (1280×720)', 'HDMI-A-1 (1920×1080)']);
    await print(dono, 'linux-pedido');
    await js(dono, "document.querySelector('#controle-qual-tela select').value='2';void 0");
    await js(joga, "document.hasFocus=()=>true;void 0");
    await click(dono, '[data-deixar="1"]');
    await until(joga, "document.querySelector('#controle-jogo video').videoWidth === 1280");
    assert.match(recebido()[0], /--controle --teclado --tela 1280 0 1920 1080 --mesa 0 0 3200 1080$/);
    await until(joga, "!document.querySelector('[data-prender]').hidden"); await pause(5200);
    await click(joga, '[data-prender]');
    await until(joga, "document.querySelector('[data-prender]').getAttribute('aria-pressed') === 'true'");
    await print(joga, 'linux-mouse-preso');
    for (const type of ['keyDown', 'keyUp']) joga.webContents.sendInputEvent({ type, keyCode: 'M', modifiers: ['control', 'shift'] });
    await until(joga, "document.querySelector('[data-prender]').getAttribute('aria-pressed') === 'false'");
    await click(dono, '#controle-emprestando button');
    await until(joga, "document.querySelector('#controle-jogo').hidden");
    await ate(() => recebido().includes('fim'), 'ajudante desligado');
    console.log('Passar o controle no Linux ok');
    fechar(0);
  }
  // Recusa: nada liga
  const pedir = async teclado => { await click(joga, `[data-controle-jogar="${donoId}"]`); await click(joga, `[data-pedir="${teclado}"]`); await until(dono, "document.querySelector('#controle-recebido').open"); };
  await click(joga, `[data-controle-jogar="${donoId}"]`); await pause(300); await print(joga, '2-pedir'); await js(joga, "document.querySelector('#controle-pedir').close()");
  await pedir(1);
  if (LINUX) return linux();
  assert.match(await js(dono, "document.querySelector('#controle-recebido').innerText"), /Neves quer jogar no seu PC[\s\S]*só funcionam no programa da janela/);
  assert.equal(await js(dono, "document.querySelector('#controle-sem-driver').offsetHeight"), 0, 'com o driver instalado não pede pra instalar');
  await pause(200); await print(dono, '3-recebido');
  await click(dono, '[data-deixar="nao"]');
  await until(joga, "document.querySelector('#toast-container').innerText.includes('recusado')");
  assert.equal(recebido().length, 0, 'recusado não pode ligar o ajudante');
  assert.deepEqual(errosTela, [], 'o aviso do pedido quebrou');

  // Deixa com teclado e mouse
  await js(joga, `window.__pad={connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};navigator.getGamepads=()=>[__pad];document.hasFocus=()=>true;void 0`);
  await pedir(1);
  await click(dono, '[data-deixar="1"]');
  await until(joga, "document.querySelector('#controle-jogo video').videoWidth === 1280 && !document.querySelector('#controle-jogo').hidden");
  await until(joga, "/ms · [1-9]/.test(document.querySelector('.controle-medida').textContent)");
  await until(dono, "!document.querySelector('#controle-emprestando').hidden");
  assert.equal(recebido()[0], 'args -- --controle --teclado --janela 4242'.replace('-- --', '--'));
  assert.equal(await js(joga, `appState.activeStreams.has('${donoId}')`), false, 'não baixa a mesma tela duas vezes');
  await js(joga, '__pad.buttons[0]={pressed:true,value:1};__pad.axes[0]=1;void 0');
  await ate(() => recebido().some(l => l.startsWith('1,0,16,0,0,255,127')), 'botão A com a alavanca pra direita');
  await js(joga, '__pad.buttons[0]={pressed:false,value:0};__pad.axes[0]=0;void 0');
  const tecla = (type, keyCode) => joga.webContents.sendInputEvent({ type, keyCode });
  tecla('keyDown', 'W'); tecla('keyUp', 'W');
  await ate(() => recebido().includes('2,17,1') && recebido().includes('2,17,0'), 'tecla W');
  const r = await js(joga, "(()=>{const r=document.querySelector('.controle-tela').getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()");
  for (const type of ['mouseMove', 'mouseDown', 'mouseUp']) joga.webContents.sendInputEvent({ type, ...r, button: 'left', clickCount: 1 });
  await ate(() => recebido().includes('5,0,1') && recebido().includes('5,0,0'), 'clique');
  const meio = recebido().filter(l => l.startsWith('3,')).at(-1).split(',').map(Number);
  assert.ok(Math.abs((meio[1] | meio[2] << 8) - 32768) < 200 && Math.abs((meio[3] | meio[4] << 8) - 32768) < 200, 'clique no meio cai no meio: ' + meio);
  await until(joga, "/· direto$/.test(document.querySelector('.controle-medida').textContent)");
  await pause(1500);
  console.log('Medida:', await js(joga, "document.querySelector('.controle-medida').textContent"));
  await print(joga, '4-jogando'); await print(dono, '5-emprestando');

  // Outra pessoa pede e desiste sem resposta: quem já joga continua.
  const bia = await open('Bia');
  const biaPede = async () => {
    await until(bia, `Boolean(document.querySelector('[data-stream-key="${donoId}"]'))`);
    if (!await js(bia, `appState.activeStreams.has('${donoId}')`)) await click(bia, `[data-stream-key="${donoId}"]`);
    await until(bia, `document.querySelector('[data-controle-jogar="${donoId}"]')?.hidden === false`);
    await click(bia, `[data-controle-jogar="${donoId}"]`); await click(bia, '[data-pedir="0"]'); await until(dono, "document.querySelector('#controle-recebido').open");
  };
  await biaPede();
  bia.webContents.reload();
  await until(dono, "!document.querySelector('#controle-recebido').open"); await pause(1000);
  assert.equal(await js(dono, 'document.querySelector("#controle-emprestando").hidden'), false, 'o pedido da outra pessoa derrubou quem jogava');
  assert.match(await js(dono, 'document.querySelector("#controle-emprestando span").textContent'), /^Neves está jogando/);
  assert.equal(await js(joga, "document.querySelector('#controle-jogo').hidden"), false);
  bia.destroy();

  // Quem empresta toma de volta pelo atalho, com o jogo na frente
  atalhos.get('Control+Alt+F12')();
  await until(joga, "document.querySelector('#controle-jogo').hidden");
  await until(dono, "document.querySelector('#controle-emprestando').hidden");
  await ate(() => recebido().includes('fim'), 'ajudante desligado');
  assert.equal(await js(dono, 'appState.localScreenStream.getVideoTracks()[0].readyState'), 'live', 'a transmissão normal continua');
  await until(joga, `appState.activeStreams.has('${donoId}')`);

  // Tecla que desceu no jogo e subiu com o foco no cabeçalho também solta lá, senão fica presa.
  fs.rmSync(registro, { force: true });
  await pedir(1);
  await click(dono, '[data-deixar="1"]');
  await until(joga, "document.querySelector('#controle-jogo video').videoWidth === 1280 && !document.querySelector('#controle-jogo').hidden");
  await until(joga, "/ms · [1-9]/.test(document.querySelector('.controle-medida').textContent)");
  await js(joga, "document.querySelector('#controle-jogo').focus();void 0");
  tecla('keyDown', 'Space');
  await ate(() => recebido().includes('2,57,1'), 'espaço desceu');
  await js(joga, "document.querySelector('#controle-jogo header button').focus();void 0");
  tecla('keyUp', 'Space');
  await ate(() => recebido().includes('2,57,0'), 'espaço subiu com o foco no cabeçalho');
  // Quem empresta sai da call: o PC volta pra pessoa na hora, dos dois lados.
  await click(dono, '#btn-leave-call');
  await until(dono, "document.querySelector('#controle-emprestando').hidden");
  await until(joga, "document.querySelector('#controle-jogo').hidden");
  await ate(() => recebido().includes('fim'), 'ajudante desligado ao sair da call');
  await click(dono, '#channel-geral .channel-row');
  await until(dono, "appState.currentChannelId==='geral'");
  if (!await js(dono, 'Boolean(appState.localScreenStream)')) {
    await click(dono, '#btn-share-screen'); await until(dono, "Boolean(document.querySelector('[data-picker-tab=windows]'))"); await click(dono, '[data-picker-tab=windows]');
    await until(dono, "Boolean(document.querySelector('.screen-picker-item'))"); await click(dono, '.screen-picker-item');
  }
  await until(dono, "appState.localScreenStream?.fonteId === 'window:4242:0'");
  await until(joga, `Boolean(document.querySelector('[data-stream-key="${donoId}"]'))`);
  if (!await js(joga, `appState.activeStreams.has('${donoId}')`)) await click(joga, `[data-stream-key="${donoId}"]`);
  await until(joga, `document.querySelector('[data-controle-jogar="${donoId}"]')?.hidden === false`);

  // Só controle: teclado nem chega no ajudante, mesmo que o app do amigo tente.
  // E a internet dos dois não deixa ligar direto: tem que cair sozinho no repasse do servidor.
  for (const w of [dono, joga]) await js(w, `{const original=RTCPeerConnection.prototype.addIceCandidate;RTCPeerConnection.prototype.addIceCandidate=function(c){
    const turn=this.getConfiguration().iceServers.some(s=>[].concat(s.urls).some(u=>u.startsWith('turn:')));
    return turn&&c?.candidate&&!/ typ relay /.test(c.candidate)?Promise.resolve():original.call(this,c);};
    // parte dos endereços já vai dentro da oferta e da resposta
    const remota=RTCPeerConnection.prototype.setRemoteDescription;RTCPeerConnection.prototype.setRemoteDescription=function(d){
    const turn=this.getConfiguration().iceServers.some(s=>[].concat(s.urls).some(u=>u.startsWith('turn:')));
    return remota.call(this,turn?{type:d.type,sdp:d.sdp.split('\\r\\n').filter(l=>!l.startsWith('a=candidate')||/ typ relay /.test(l)).join('\\r\\n')}:d);};}void 0`);
  fs.rmSync(registro, { force: true });
  await pedir(0);
  assert.equal(await js(dono, `document.querySelector('[data-deixar="1"]').hidden`), true);
  await click(dono, '[data-deixar="0"]');
  await until(joga, "document.querySelector('#controle-jogo video').videoWidth === 1280");
  tecla('keyDown', 'W'); tecla('keyUp', 'W');
  await js(joga, '__pad.buttons[1]={pressed:true,value:1};void 0');
  await ate(() => recebido().some(l => l.startsWith('1,0,32')), 'botão B');
  assert.ok(!recebido().some(l => /^[2-6],/.test(l)) && recebido()[0].endsWith('--controle'));
  await until(joga, "/ms · [1-9]\\d* qps · 720p · pelo servidor$/.test(document.querySelector('.controle-medida').textContent)");
  console.log('Medida:', await js(joga, "document.querySelector('.controle-medida').textContent"));
  // Parou de transmitir: acaba sozinho
  await js(dono, `document.querySelector('#btn-share-screen').click();void 0`);
  await until(dono, "Boolean(document.querySelector('.share-menu:not(.hidden) .danger'))");
  await click(dono, '.share-menu .danger');
  await until(joga, "document.querySelector('#controle-jogo').hidden");
  await ate(() => recebido().includes('fim'), 'ajudante desligado no fim');
  console.log('Passar o controle ok');
  fechar(0);
}).catch(err => { console.error(err); fechar(1); });
