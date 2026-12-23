// Gravação de reunião de ponta a ponta: SFU de verdade, duas pessoas com tons diferentes,
// REC pra todo mundo e o .zip no canal de texto com uma faixa limpa por pessoa.
// Rodar: env -u DISPLAY WAYLAND_DISPLAY=teletela-teste-sem-monitor /usr/lib/electron42/electron \
//   --ozone-platform=headless --disable-gpu tests/gravacao-browser.cjs
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio'); // o som do teste não sai na caixa
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { spawn, execFileSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const net = require('node:net');
const { io } = require('socket.io-client');

const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-gravacao-'));
app.setPath('userData', path.join(dir, 'electron'));
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('use-fake-ui-for-media-stream');
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const freePort = () => new Promise(resolve => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); }); });
let sfu, client;
const windows = [];

async function until(win, code, seconds = 20) {
  for (let i = 0; i < seconds * 10; i++) { if (await win.webContents.executeJavaScript(code, true)) return; await wait(100); }
  throw new Error('Demorou demais: ' + code);
}

// O offscreen só pinta depois de um resize.
async function foto(win, arquivo) {
  if (!arquivo) return;
  win.setSize(1281, 800); await wait(100); win.setSize(1280, 800); await wait(400);
  fs.writeFileSync(arquivo, (await win.webContents.capturePage()).toPNG());
}

async function pessoa(url, nome, frequencia) {
  const win = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { partition: 'gravacao-' + nome, offscreen: true, backgroundThrottling: false } });
  win.webContents.setAudioMuted(true);
  windows.push(win);
  const js = code => win.webContents.executeJavaScript(code, true);
  await win.loadURL(url);
  await js(`localStorage.setItem('telinha_prefs', JSON.stringify({ noiseSuppression: 'off' })); localStorage.setItem('telinha_username', ${JSON.stringify(nome)});void 0`);
  await win.loadURL(url);
  await win.webContents.executeJavaScript('performance.setResourceTimingBufferSize(3000)'); // o padrão guarda 250 e a página já passa disso
  await js(`(async () => {
    while (!window.appState?.myId) await new Promise(r => setTimeout(r, 50));
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = appState.audioContext, tom = ctx.createOscillator(), destino = ctx.createMediaStreamDestination(), ganho = ctx.createGain();
      ganho.gain.value = 0.3; tom.frequency.value = ${frequencia};
      tom.connect(ganho).connect(destino); tom.start();
      return destino.stream;
    };
    document.querySelectorAll('.modal-backdrop').forEach(el => el.classList.add('hidden'));
    for (let i = 0; i < 100 && !document.querySelector('#channel-geral .channel-row'); i++) await new Promise(r => setTimeout(r, 50));
    if (!document.querySelector('#channel-geral .channel-row')) throw new Error('sem canal: ' + [...document.querySelectorAll('[id^=channel-]')].map(e => e.id).join());
    document.querySelector('#channel-geral .channel-row').click();
    while (appState.currentChannelId !== 'geral') await new Promise(r => setTimeout(r, 50));
    if (!appState.myUser.isMicOn) document.querySelector('#btn-toggle-mic').click();
  })()`);
  await until(win, 'Boolean(appState.sfuVoicePublisher)');
  return { win, js };
}

// Amplitude de uma frequência num trecho (Goertzel simples).
function amplitude(amostras, frequencia, taxa = 48000) {
  let x = 0, y = 0;
  for (let i = 0; i < amostras.length; i++) {
    const angulo = 2 * Math.PI * frequencia * i / taxa;
    x += amostras[i] * Math.cos(angulo); y += amostras[i] * Math.sin(angulo);
  }
  return Math.hypot(x, y) / amostras.length;
}

app.whenReady().then(async () => {
  const goBin = process.env.GO || [path.join(os.homedir(), '.local/go/bin/go'), 'go'].find(p => p === 'go' || fs.existsSync(p));
  const sfuBin = path.join(dir, 'sfu');
  execFileSync(goBin, ['build', '-o', sfuBin, './sfu'], { cwd: root, stdio: 'inherit' });
  const sfuPort = await freePort(), secret = randomBytes(32).toString('hex');
  sfu = spawn(sfuBin, [], { stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, PORT: String(sfuPort), MEDIA_PORT: String(await freePort()), SFU_HOST: '127.0.0.1', SFU_SECRET: secret, ICE_SERVERS: '[]', PUBLIC_IP: '' } });
  const base = `http://127.0.0.1:${sfuPort}`;
  for (let i = 0; i < 100; i++) { try { if ((await fetch(base + '/health')).ok) break; } catch {} await wait(50); }
  Object.assign(process.env, { TELINHA_DATA_DIR: dir, TELINHA_MUSIC: '0', SFU_SECRET: secret, SFU_INTERNAL_URL: base, SFU_PATH: base.replace(/^http/, 'ws') + '/ws' });

  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1');
  const url = 'http://127.0.0.1:' + server.address().port;
  client = io(url, { autoConnect: false });
  await new Promise(resolve => { client.once('connect', resolve); client.connect(); });
  const atas = await client.timeout(3000).emitWithAck('create-text-channel', { name: 'Atas' });
  assert.ok(atas.success);
  assert.ok((await client.timeout(3000).emitWithAck('create-text-channel', { name: 'Zz Diretoria' })).success);
  const mensagem = new Promise(resolve => client.on('text-message', msg => { if (msg.attachment?.name?.endsWith('.zip')) resolve(msg); }));

  const ana = await pessoa(url, 'Ana', 440);
  const bia = await pessoa(url, "Bia", 1000);

  // App antigo (sem 'gravacao' no handshake) na call: não mostra o REC, então ninguém grava.
  const velho = io(url, { autoConnect: false });
  await new Promise(resolve => { velho.once('connect', resolve); velho.connect(); });
  await velho.timeout(3000).emitWithAck('update-profile', { name: 'Velho' }).catch(() => {});
  assert.ok((await velho.timeout(3000).emitWithAck('join-channel', { channelId: 'geral' })).success);
  const recusa = await velho.timeout(3000).emitWithAck('gravacao-iniciar', { textChannelId: atas.channelId });
  assert.equal(recusa.success, false);
  assert.match(recusa.error, /Velho está com o app antigo/);
  velho.disconnect();
  await wait(300);
  await until(ana.win, "document.querySelectorAll('#voice-streams-container audio').length === 1");

  // Ana começa pela interface e escolhe o canal Atas.
  assert.equal(await ana.js("document.querySelector('#btn-gravar').classList.contains('hidden')"), false);
  await ana.js("document.querySelector('#stage-more').open = true; document.querySelector('#btn-gravar').click();void 0");
  await until(ana.win, "document.querySelector('#gravacao-dialog').open && !document.querySelector('#stage-more').open");
  await foto(ana.win, process.env.GRAVACAO_INICIO_SCREENSHOT);
  // A lista de canais chega de novo (alguém mudou o perfil) com a janela aberta: a escolha fica.
  // Escolhe a última opção (nunca a primeira, que é pra onde a versão antiga voltava sozinha).
  const escolhida = await ana.js("(() => { const s = document.querySelector('#gravacao-dialog form').elements.channel; s.value = s.options[s.options.length - 1].value; return s.value; })()");
  assert.notEqual(escolhida, await ana.js("document.querySelector('#gravacao-dialog form').elements.channel.options[0].value"));
  await client.timeout(3000).emitWithAck('update-profile', { name: 'Observador' }).catch(() => {});
  await wait(400);
  assert.equal(await ana.js("document.querySelector('#gravacao-dialog form').elements.channel.value"), escolhida, 'a escolha do canal não pode mudar sozinha');
  await ana.js(`(() => { const f = document.querySelector('#gravacao-dialog form'); f.elements.channel.value = ${JSON.stringify(atas.channelId)}; f.requestSubmit(); })();void 0`);
  await until(ana.win, "!document.querySelector('#gravacao-dialog').open");
  for (const { win } of [ana, bia]) await until(win, "Boolean(document.querySelector('.lounge-rec') && document.querySelector('#channel-geral .channel-rec'))");
  const ouviu = som => `performance.getEntriesByType('resource').some(r => r.name.endsWith('avisos/${som}.wav'))`;
  for (const { win } of [ana, bia]) {
    await until(win, ouviu('gravacao-inicio'), 5);
    assert.equal(await win.webContents.executeJavaScript(ouviu('gravacao-fim')), false, 'o som do fim não pode tocar no começo');
  }
  await foto(bia.win, process.env.GRAVACAO_SCREENSHOT);
  // App antigo que entra no meio da gravação recebe o aviso no chat da call.
  const tardio = io(url, { autoConnect: false });
  await new Promise(resolve => { tardio.once('connect', resolve); tardio.connect(); });
  const avisoTardio = new Promise(resolve => tardio.on('chat-message', m => { if (m.userId === 'teletela-aviso') resolve(m); }));
  assert.ok((await tardio.timeout(3000).emitWithAck('join-channel', { channelId: 'geral' })).success);
  assert.match((await Promise.race([avisoTardio, wait(3000).then(() => ({ text: '' }))])).text, /sendo gravada/);
  tardio.disconnect();
  if (process.env.GRAVACAO_MENU_SCREENSHOT) {
    await bia.js("document.querySelector('#stage-more').open = true;void 0");
    await foto(bia.win, process.env.GRAVACAO_MENU_SCREENSHOT);
    await bia.js("document.querySelector('#stage-more').open = false;void 0");
  }

  await wait(6000);
  // Bia para pelo REC do título.
  await bia.js("document.querySelector('.lounge-rec').click();void 0");
  await until(bia.win, "document.querySelector('#gravacao-dialog').open");
  assert.match(await bia.js("document.querySelector('#gravacao-dialog [type=submit]').textContent"), /Parar/);
  await foto(bia.win, process.env.GRAVACAO_PARAR_SCREENSHOT);
  await bia.js("document.querySelector('#gravacao-dialog form').requestSubmit();void 0");
  await until(bia.win, "!document.querySelector('#gravacao-dialog').open", 10).catch(async err => { console.log(await bia.js("document.querySelector('#gravacao-dialog').innerText")); throw err; });
  const msg = await Promise.race([mensagem, wait(30000).then(() => { throw new Error('O zip não chegou no canal.'); })]);
  await until(ana.win, "!document.querySelector('.lounge-rec')");
  for (const { win } of [ana, bia]) await until(win, ouviu('gravacao-fim'), 5);

  // O zip tem que virar link no chat (a 5.5.0 quase saiu sem: o chat recusava o nome rec-…).
  await ana.js(`[...document.querySelectorAll('#text-channels-tree .channel-row')].find(r => /atas/i.test(r.textContent)).click();void 0`);
  await until(ana.win, "Boolean(document.querySelector('.chat-file[href*=\"rec-\"]'))");
  const href = await ana.js("document.querySelector('.chat-file[href*=\"rec-\"]').href");
  const baixado = await ana.js(`fetch(${JSON.stringify(href)}).then(r => r.ok ? r.arrayBuffer().then(b => b.byteLength) : -r.status)`);
  assert.equal(baixado, msg.attachment.size, 'o link do chat tem que baixar o zip inteiro');

  // Confere o zip guardado no servidor.
  const arquivo = msg.attachment.url.split('/').pop();
  const achar = pasta => fs.readdirSync(pasta, { withFileTypes: true }).flatMap(e => e.isDirectory() ? achar(path.join(pasta, e.name)) : e.name === arquivo ? [path.join(pasta, e.name)] : []);
  const [zip] = achar(dir);
  const saida = path.join(dir, 'zip');
  execFileSync('unzip', ['-q', zip, '-d', saida]);
  const nomes = fs.readdirSync(saida).sort();
  console.log('Arquivos do zip:', nomes, msg.text);
  // O número da faixa segue quem mandou áudio primeiro (não é garantido quem): confere pelo nome.
  assert.deepEqual(nomes.map(n => n.replace(/^\d\d - /, '')).sort(), ['Ana.ogg', 'Bia.ogg', 'quem-falou.txt']);
  assert.deepEqual(nomes.filter(n => n.endsWith('.ogg')).map(n => n.slice(0, 2)).sort(), ['01', '02']);
  const faixaDe = quem => nomes.find(n => n.endsWith(` - ${quem}.ogg`));
  const texto = fs.readFileSync(path.join(saida, 'quem-falou.txt'), 'utf8');
  assert.match(texto, /Gravada por: Ana\. Parada por Bia\./);
  assert.match(texto, /- Ana: 00:00:00–/);

  const faixas = {};
  for (const [nome, nossa, outra] of [[faixaDe('Ana'), 440, 1000], [faixaDe('Bia'), 1000, 440]]) {
    const bruto = execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(saida, nome), '-f', 'f32le', '-ac', '1', '-ar', '48000', '-'], { maxBuffer: 1 << 28 });
    const amostras = new Float32Array(bruto.buffer, bruto.byteOffset, bruto.length / 4);
    const meio = amostras.subarray(48000 * 2, 48000 * 4);
    faixas[nome] = { segundos: amostras.length / 48000, nossa: amplitude(meio, nossa), outra: amplitude(meio, outra) };
  }
  console.log('Faixas:', faixas);
  const [a, b] = Object.values(faixas);
  assert.ok(a.segundos > 5 && Math.abs(a.segundos - b.segundos) < 0.1, 'as faixas têm o mesmo comprimento');
  for (const f of [a, b]) assert.ok(f.nossa > 0.02 && f.outra < f.nossa / 20, 'cada faixa tem só a voz da própria pessoa');
  console.log('OK: gravação de reunião');
}).catch(err => { console.error(err); process.exitCode = 1; }).finally(() => {
  client?.disconnect();
  for (const win of windows) win.destroy();
  sfu?.kill();
  fs.rmSync(dir, { recursive: true, force: true });
  app.exit(process.exitCode || 0);
});
