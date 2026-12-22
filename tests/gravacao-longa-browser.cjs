// Gravação longa com várias pessoas e SFU de verdade (teste de carga, não roda no npm test).
// Cada pessoa toca um tom contínuo (pior caso: nunca fica em silêncio). Mede memória/CPU do
// SFU e do Node, o tamanho das faixas durante a gravação, o tempo pra montar o zip e o zip final.
//   GRAVACAO_PESSOAS=7 GRAVACAO_MINUTOS=10 GRAVACAO_CENARIO=normal|matar-sfu|reiniciar-node
// Rodar: env -u DISPLAY WAYLAND_DISPLAY=teletela-teste-sem-monitor /usr/lib/electron42/electron \
//   --ozone-platform=headless --disable-gpu tests/gravacao-longa-browser.cjs
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio'); // o som do teste não sai na caixa
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { spawn, execFileSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const net = require('node:net');
const { io } = require('socket.io-client');

const PESSOAS = Number(process.env.GRAVACAO_PESSOAS) || 7;
const MINUTOS = Number(process.env.GRAVACAO_MINUTOS) || 10;
const CENARIO = process.env.GRAVACAO_CENARIO || 'normal';
const NOMES = ['Ana', 'Bia', 'Caio', 'Duda', 'Edu', 'Fabi', 'Gui', 'Hugo', 'Iara', 'Juca'];

const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-gravacao-longa-'));
const tmpSfu = path.join(dir, 'tmp-sfu');
fs.mkdirSync(tmpSfu);
app.setPath('userData', path.join(dir, 'electron'));
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('use-fake-ui-for-media-stream');
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const freePort = () => new Promise(resolve => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); }); });
const mb = b => (b / 1024 / 1024).toFixed(1) + ' MB';
let sfu, node, client;
const windows = [];

async function until(win, code, seconds = 20) {
  for (let i = 0; i < seconds * 10; i++) { if (await win.webContents.executeJavaScript(code, true)) return; await wait(100); }
  throw new Error('Demorou demais: ' + code);
}

// Memória (RSS) e CPU acumulada de um processo, lidos do /proc.
const TICK = 100;
function medir(pid) {
  try {
    const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' ');
    const rss = Number(/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${pid}/status`, 'utf8'))[1]) * 1024;
    return { rss, cpu: (Number(stat[11]) + Number(stat[12])) / TICK };
  } catch { return null; }
}
const tamanho = pasta => fs.existsSync(pasta) ? fs.readdirSync(pasta, { withFileTypes: true })
  .reduce((s, e) => s + (e.isDirectory() ? tamanho(path.join(pasta, e.name)) : fs.statSync(path.join(pasta, e.name)).size), 0) : 0;

async function pessoa(url, nome, frequencia) {
  const win = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { partition: 'gl-' + nome, offscreen: true, backgroundThrottling: false } });
  win.webContents.setAudioMuted(true);
  windows.push(win);
  const js = code => win.webContents.executeJavaScript(code, true);
  await win.loadURL(url);
  await js(`localStorage.setItem('telinha_prefs', JSON.stringify({ noiseSuppression: 'off' })); localStorage.setItem('telinha_username', ${JSON.stringify(nome)});void 0`);
  await win.loadURL(url);
  await js(`(async () => {
    while (!window.appState?.myId) await new Promise(r => setTimeout(r, 50));
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = appState.audioContext, tom = ctx.createOscillator(), destino = ctx.createMediaStreamDestination(), ganho = ctx.createGain();
      ganho.gain.value = 0.3; tom.frequency.value = ${frequencia};
      tom.connect(ganho).connect(destino); tom.start();
      return destino.stream;
    };
    window.__avisos = [];
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => window.__avisos.push(n.textContent))))
      .observe(document.querySelector('#toast-container'), { childList: true });
    document.querySelectorAll('.modal-backdrop').forEach(el => el.classList.add('hidden'));
    for (let i = 0; i < 100 && !document.querySelector('#channel-geral .channel-row'); i++) await new Promise(r => setTimeout(r, 50));
    document.querySelector('#channel-geral .channel-row').click();
    while (appState.currentChannelId !== 'geral') await new Promise(r => setTimeout(r, 50));
    if (!appState.myUser.isMicOn) document.querySelector('#btn-toggle-mic').click();
  })()`);
  await until(win, 'Boolean(appState.sfuVoicePublisher)', 40);
  return { win, js };
}

app.whenReady().then(async () => {
  const goBin = process.env.GO || [path.join(os.homedir(), '.local/go/bin/go'), 'go'].find(p => p === 'go' || fs.existsSync(p));
  const sfuBin = path.join(dir, 'sfu');
  execFileSync(goBin, ['build', '-o', sfuBin, './sfu'], { cwd: root, stdio: 'inherit' });
  const sfuPort = await freePort(), mediaPort = await freePort(), nodePort = await freePort();
  const secret = randomBytes(32).toString('hex');
  const base = `http://127.0.0.1:${sfuPort}`;
  const ligarSfu = async () => {
    sfu = spawn(sfuBin, [], { stdio: ['ignore', 'ignore', 'inherit'],
      env: { ...process.env, TMPDIR: tmpSfu, PORT: String(sfuPort), MEDIA_PORT: String(mediaPort), SFU_HOST: '127.0.0.1', SFU_SECRET: secret, ICE_SERVERS: '[]', PUBLIC_IP: '' } });
    for (let i = 0; i < 100; i++) { try { if ((await fetch(base + '/health')).ok) return; } catch {} await wait(50); }
    throw new Error('SFU não subiu');
  };
  const url = 'http://127.0.0.1:' + nodePort;
  const ligarNode = async () => {
    node = spawn(process.env.NODE || 'node', ['server/server.js'], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'],
      env: { ...process.env, PORT: String(nodePort), TELINHA_DATA_DIR: dir, TELINHA_MUSIC: '0', SFU_SECRET: secret, SFU_INTERNAL_URL: base, SFU_PATH: base.replace(/^http/, 'ws') + '/ws' } });
    for (let i = 0; i < 200; i++) { try { if ((await fetch(url + '/')).ok) return; } catch {} await wait(50); }
    throw new Error('Node não subiu');
  };
  await ligarSfu();
  await ligarNode();

  client = io(url, { autoConnect: false });
  await new Promise(resolve => { client.once('connect', resolve); client.connect(); });
  const atas = await client.timeout(3000).emitWithAck('create-text-channel', { name: 'Atas' });
  assert.ok(atas.success);
  const mensagem = new Promise(resolve => client.on('text-message', msg => { if (msg.attachment?.name?.endsWith('.zip')) resolve(msg); }));

  const gente = [];
  for (let i = 0; i < PESSOAS; i++) gente.push(await pessoa(url, NOMES[i], 300 + i * 170));
  const [ana] = gente;
  await until(ana.win, `document.querySelectorAll('#voice-streams-container audio').length === ${PESSOAS - 1}`, 60);
  console.log(`${PESSOAS} pessoas na call. Cenário: ${CENARIO}, ${MINUTOS} min.`);

  await ana.js("document.querySelector('#stage-more').open = true; document.querySelector('#btn-gravar').click();void 0");
  await until(ana.win, "document.querySelector('#gravacao-dialog').open");
  await ana.js(`(() => { const f = document.querySelector('#gravacao-dialog form'); f.elements.channel.value = ${JSON.stringify(atas.channelId)}; f.requestSubmit(); })();void 0`);
  await until(ana.win, "Boolean(document.querySelector('.lounge-rec'))", 30);
  const inicio = Date.now();
  const cpu0 = { sfu: medir(sfu.pid).cpu, node: medir(node.pid).cpu };
  let picoSfu = 0, picoNode = 0;
  const amostra = () => {
    const s = medir(sfu.pid), n = medir(node.pid), min = ((Date.now() - inicio) / 60000).toFixed(1);
    if (s) picoSfu = Math.max(picoSfu, s.rss);
    if (n) picoNode = Math.max(picoNode, n.rss);
    console.log(`[${min} min] SFU ${s ? mb(s.rss) : '—'} · Node ${n ? mb(n.rss) : '—'} · faixas no disco ${mb(tamanho(tmpSfu))}`);
  };

  if (CENARIO === 'matar-sfu') {
    await wait(60000); amostra();
    console.log('Matando o SFU…');
    sfu.kill('SIGKILL'); await wait(500); await ligarSfu();
    const t = Date.now();
    await until(ana.win, "window.__avisos.some(a => /servidor de mídia reiniciou/.test(a))", 120);
    console.log(`Aviso "perdida" chegou em ${((Date.now() - t) / 1000).toFixed(0)} s.`);
    await until(ana.win, "!document.querySelector('.lounge-rec')", 10);
    console.log('REC sumiu da tela. Avisos:', await ana.js('window.__avisos'));
    console.log('OK: SFU reiniciado no meio');
    return;
  }
  if (CENARIO === 'reiniciar-node') {
    await wait(60000); amostra();
    const antes = tamanho(tmpSfu);
    console.log(`Reiniciando o Node… (faixas no SFU: ${mb(antes)})`);
    node.kill('SIGKILL'); await wait(500); await ligarNode();
    const t = Date.now();
    // O SFU descarta a gravação que o Node novo não conhece (ou sem renovação em 90 s).
    while (tamanho(tmpSfu) > 0 && Date.now() - t < 150000) await wait(2000);
    const sobrou = tamanho(tmpSfu);
    console.log(`Depois de ${((Date.now() - t) / 1000).toFixed(0)} s, faixas no SFU: ${mb(sobrou)}`);
    assert.equal(sobrou, 0, 'o SFU tinha que descartar a gravação órfã');
    await until(ana.win, "!document.querySelector('.lounge-rec')", 60);
    amostra();
    console.log('OK: Node reiniciado no meio');
    return;
  }

  const fim = inicio + MINUTOS * 60000;
  while (Date.now() < fim) { await wait(Math.min(60000, fim - Date.now())); amostra(); }
  const cpu1 = { sfu: medir(sfu.pid).cpu, node: medir(node.pid).cpu };
  const seg = (Date.now() - inicio) / 1000;
  const disco = tamanho(tmpSfu);

  const parouEm = Date.now();
  await ana.js("document.querySelector('.lounge-rec').click();void 0");
  await until(ana.win, "document.querySelector('#gravacao-dialog').open");
  await ana.js("document.querySelector('#gravacao-dialog form').requestSubmit();void 0");
  const msg = await Promise.race([mensagem, wait(300000).then(() => { throw new Error('O zip não chegou no canal.'); })]);
  const montar = (Date.now() - parouEm) / 1000;
  amostra();

  const arquivo = msg.attachment.url.split('/').pop();
  const achar = pasta => fs.readdirSync(pasta, { withFileTypes: true }).flatMap(e => e.isDirectory() ? achar(path.join(pasta, e.name)) : e.name === arquivo ? [path.join(pasta, e.name)] : []);
  const [zip] = achar(path.join(dir, 'text'));
  const zipBytes = fs.statSync(zip).size;
  const t0 = Date.now();
  const baixado = await fetch(url + msg.attachment.url);
  const corpo = Buffer.from(await baixado.arrayBuffer());
  const baixar = (Date.now() - t0) / 1000;
  const saida = path.join(dir, 'zip');
  execFileSync('unzip', ['-q', zip, '-d', saida]);
  const faixas = fs.readdirSync(saida).filter(n => n.endsWith('.ogg'));
  const duracoes = faixas.map(n => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(saida, n)]).toString()));

  const porPessoaHora = zipBytes / PESSOAS / (seg / 3600);
  console.log('\n=== Resultado ===');
  console.log(`Duração: ${(seg / 60).toFixed(1)} min, ${PESSOAS} pessoas, ${faixas.length} faixas (${duracoes.map(d => d.toFixed(1)).join(', ')} s)`);
  console.log(`Zip: ${mb(zipBytes)} (faixas no disco do SFU antes de parar: ${mb(disco)}) → ${mb(porPessoaHora)} por pessoa por hora`);
  console.log(`Estimativa 12 h: ${mb(porPessoaHora * PESSOAS * 12)} (limite do zip 4096 MB)`);
  console.log(`Montar o zip e salvar no canal: ${montar.toFixed(1)} s · baixar pelo HTTP local: ${baixar.toFixed(1)} s (${mb(corpo.length)}, status ${baixado.status})`);
  console.log(`CPU média: SFU ${((cpu1.sfu - cpu0.sfu) / seg * 100).toFixed(1)}% de um núcleo · Node ${((cpu1.node - cpu0.node) / seg * 100).toFixed(1)}%`);
  console.log(`Memória pico: SFU ${mb(picoSfu)} · Node ${mb(picoNode)}`);
  console.log('quem-falou.txt:\n' + fs.readFileSync(path.join(saida, 'quem-falou.txt'), 'utf8'));
  assert.equal(faixas.length, PESSOAS);
  assert.equal(corpo.length, zipBytes);
  assert.ok(Math.max(...duracoes) - Math.min(...duracoes) < 0.5, 'faixas do mesmo tamanho');
  assert.ok(Math.abs(duracoes[0] - seg) < 15, 'faixa cobre a gravação toda');
  console.log('OK: gravação longa');
}).catch(err => { console.error(err); process.exitCode = 1; }).finally(async () => {
  client?.disconnect();
  for (const win of windows) win.destroy();
  sfu?.kill(); node?.kill();
  await wait(1000); // o SFU e o Node ainda escrevem na pasta enquanto fecham
  if (!process.env.GRAVACAO_GUARDAR) try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  app.exit(process.exitCode || 0);
});
