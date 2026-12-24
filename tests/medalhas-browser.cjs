// A 6.0 entra no ar com a temporada 1 rolando: medalhas no perfil, coroa ao lado do nome e pódio no Ranking.
const { app, BrowserWindow } = require('electron');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
const registrar = require('./conta-atividades.cjs');

const raiz = path.join(__dirname, '..'), porta = '19231', url = `http://127.0.0.1:${porta}`, PRINTS = process.env.PRINTS;
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-medalhas-')), dados = path.join(pasta, 'dados');
const espera = ms => new Promise(r => setTimeout(r, ms));
app.setPath('userData', path.join(pasta, 'electron'));
app.on('window-all-closed', () => {});
registerAppScheme();

let servidor;
async function abrirServidor() {
  servidor = spawn('node', ['server/server.js'], { cwd: raiz, env: { ...process.env, PORT: porta, TELINHA_DATA_DIR: dados, TELINHA_MUSIC: '0' }, stdio: 'ignore' });
  for (let i = 0; i < 150; i++) { try { if ((await fetch(`${url}/api/health`)).ok) return; } catch {} await espera(100); }
  throw new Error('servidor não subiu');
}
async function fecharServidor() { const fim = new Promise(r => servidor.once('exit', r)); servidor.kill(); await fim; }
const js = (w, codigo) => w.webContents.executeJavaScript(codigo);
const click = (w, s) => js(w, `document.querySelector(${JSON.stringify(s)}).click();void 0`);
const until = async (w, codigo) => { for (let i = 0; i < 300; i++) { if (await js(w, codigo)) return; await espera(50); } throw new Error('não chegou: ' + codigo); };
const print = async (w, nome) => { if (PRINTS) { await espera(350); fs.mkdirSync(PRINTS, { recursive: true }); fs.writeFileSync(path.join(PRINTS, nome + '.png'), (await w.webContents.capturePage()).toPNG()); } };
const erros = [];

async function pessoa(nome) {
  const w = new BrowserWindow({ width: 1440, height: 900, show: false, webPreferences: { partition: `medalhas-${nome}`, offscreen: true, backgroundThrottling: false } });
  handleAppProtocol(w.webContents.session); w.webContents.setAudioMuted(true);
  w.webContents.on('console-message', e => { if (e.level === 'error' && !/WebSocket|ERR_CONNECTION/.test(e.message)) erros.push(e.message); });
  await w.loadURL(roomUrl(url));
  const larg = Number(process.env.LARG) || 1440, alt = Number(process.env.ALT) || 900;
  w.setSize(larg + 1, alt); await espera(100); w.setSize(larg, alt); // sem monitor ela nasce com 1 px
  await until(w, 'Boolean(window.appState?.myId && document.querySelector("#channel-geral"))');
  await js(w, `document.querySelector('#input-profile-name').value=${JSON.stringify(nome)};document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));void 0`);
  await espera(400);
  await registrar(w, nome, { click, js, until });
  return w;
}

async function main() {
  await abrirServidor();
  const [cast, bia] = [await pessoa('Cast'), await pessoa('Bia')];
  for (const nome of ['Caio', 'Duda']) (await pessoa(nome)).destroy();
  await espera(600);
  await fecharServidor();

  // Temporada 1 já jogada e com o prazo vencido: ao religar, ela vira.
  const id = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(dados, 'accounts.json'), 'utf8')).accounts.map(c => [c.username.split('_')[0], c.accessId]));
  const reg = (apostado, pago, cassino) => ({ apostado, pago, cassino });
  fs.writeFileSync(path.join(dados, 'placar.json'), JSON.stringify({ version: 1, semanas: {}, temporadas: { 1: { [id.cast]: reg(900000, 880000, 300000), [id.bia]: reg(1000, 5000, 200000), [id.caio]: reg(0, 0, 90000), [id.duda]: reg(0, 0, 400) },
    2: { [id.duda]: { ...reg(50000, 61000, 2400000), ganhos: 40000, maior: 9000 }, [id.cast]: { ...reg(900000, 700000, 600000), ganhos: 160000, maior: 36000 } } } }));
  // Como a 5.5 gravava (sem o cassino novo): é assim que a 6.0 fecha a temporada 1 no lançamento.
  const inicio = Date.UTC(2026, 11, 3, 23), estado = { versao: 1, salao2: true, salao3: true, fazenda2: true, fazenda3: true, temporada: 1, estrelas: 0, legado: {}, inicio, ultimo: inicio, visto: inicio,
    cofre: 0, ganhoTemporada: 0, maquinas: { caca: 0, roleta: 0, vinte: 0, poker: 0 }, niveis: { salao: 0, cofre: 0, canteiros: 0, fazendeiro: 0, adubo: 0, celeiro: 0, bar: 0, moinho: 0, tratador: 0, despensa: 0 },
    culturas: { milho: true }, canteiros: [null, null, null], estoque: {}, funcionarios: {}, bichos: { galinha: [], vaca: [] }, fabricas: {}, despensa: {}, balcao: [], balcaoN: 0, barraca: [null, null, null, null],
    gorjetasHoje: 0, gorjetasPegas: [], dia: 0, cliquesHoje: 0, visitasHoje: 0, ajudasHoje: {}, cliquesRecentes: [], fama: {}, famaHoje: {} };
  fs.writeFileSync(path.join(dados, 'cassino.json'), JSON.stringify({ version: 1, relancamento: '5.2.0', temporada: { numero: 1, inicio, fim: Date.UTC(2027, 0, 10, 6) }, jogadores: { [id.cast]: { nome: 'Cast', estado } } }));
  await abrirServidor();
  for (const w of [cast, bia]) { await w.webContents.reload(); await espera(300); await until(w, 'Boolean(window.appState?.myId && document.querySelector(".server-member"))'); await js(w, "document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0"); }

  // Coroa só no campeão: lista de membros, canal, call e chat
  await until(bia, 'document.querySelectorAll(".server-member .coroa-campeao").length === 1');
  assert.equal(await js(bia, 'document.querySelector(".server-member:has(.coroa-campeao) strong").textContent'), 'Cast');
  for (const w of [cast, bia]) { await js(w, 'document.querySelector("#channel-geral .channel-row").click();void 0'); await until(w, 'appState.currentChannelId === "geral"'); }
  await until(bia, 'document.querySelectorAll(".channel-user .coroa-campeao").length === 1 && document.querySelectorAll(".lounge-user-card .coroa-campeao").length === 1');
  await print(bia, 'call');

  // Perfil grande: a vitrine de cada um
  const abrir = async nome => {
    await js(bia, `[...document.querySelectorAll('.server-member')].find(m => m.querySelector('strong').textContent === ${JSON.stringify(nome)}).click();void 0`);
    await until(bia, `document.querySelector('#profile-card-name').textContent === ${JSON.stringify(nome)} && !document.querySelector('#modal-user-profile').classList.contains('hidden')`);
    return js(bia, "[...document.querySelectorAll('#profile-card-medalhas .medalha')].map(m => m.innerText.replace(/\\s+/g, ' ').trim())");
  };
  const esperado = { Cast: ['Colhedor Temporada 1', 'Primordial Temporada 1'], Bia: ['2º lugar Temporada 1', 'Primordial Temporada 1'], Caio: ['3º lugar Temporada 1', 'Primordial Temporada 1'], Duda: ['Primordial Temporada 1'] };
  for (const [nome, medalhas] of Object.entries(esperado)) {
    assert.deepEqual(await abrir(nome), medalhas, nome);
    await until(bia, "[...document.querySelectorAll('#profile-card-medalhas img, .coroa-campeao')].every(i => i.complete && i.naturalWidth)");
    await print(bia, 'perfil-' + nome.toLowerCase());
  }
  assert.ok(await js(bia, "(() => { const c = document.querySelector('.profile-card-big'); return c.scrollWidth <= c.clientWidth + 1; })()"), 'o perfil não estoura pro lado');
  await js(bia, "document.querySelector('#modal-user-profile').classList.add('hidden');void 0");

  // Cast tira as medalhas do perfil: somem com a coroa pra todo mundo e voltam quando ele quiser
  const mostrar = async sim => {
    await js(cast, "document.querySelector('#btn-open-settings').click();document.querySelector('[data-settings-tab=perfil]').click();void 0");
    await js(cast, `document.querySelector('#profile-show-medals').checked=${sim};document.querySelector('#form-profile').requestSubmit();void 0`);
    await until(cast, `!document.querySelector('#btn-profile-save').disabled && myProfileTeste().medalhasOcultas === '${sim ? '' : '1'}'`);
  };
  await js(cast, "window.myProfileTeste = () => Object.values(JSON.parse(localStorage.getItem('telinha_prefs')).accountSessions)[0].profile; void 0");
  await mostrar(false);
  await until(bia, 'document.querySelectorAll(".coroa-campeao").length === 0');
  assert.deepEqual(await abrir('Cast'), []);
  await js(bia, "document.querySelector('#modal-user-profile').classList.add('hidden');void 0");
  assert.equal(JSON.parse(fs.readFileSync(path.join(dados, 'accounts.json'), 'utf8')).accounts.find(c => c.accessId === id.cast).profile.medalhasOcultas, '1', 'fica guardado na conta');
  await print(cast, 'config-perfil');
  await mostrar(true);
  await until(bia, 'document.querySelectorAll(".server-member .coroa-campeao").length === 1');
  await js(cast, "document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0");

  // Ranking: temporada 2 na conta nova, com o pódio da 1 em cima
  await click(bia, '#btn-atividades'); await until(bia, '!document.querySelector("#salao-jogos").hidden');
  await click(bia, '#ranking-21-botao');
  await until(bia, '!document.querySelector(".podio-passado-21").hidden');
  assert.deepEqual(await js(bia, '[...document.querySelectorAll(".podio-passado-21 > div > span:last-child")].map(s => s.textContent)'), ['Cast', 'Bia', 'Caio']);
  assert.match(await js(bia, 'document.querySelector(".subtitulo-ranking-21").textContent'), /Temporada 2/);
  assert.deepEqual(await js(bia, '[...document.querySelectorAll("#ranking-21 ol li")].map(l => l.innerText.replace(/\\s+/g, " ").trim())'),
    ['1 Cast renda 500 · ganhos 1.000 · prêmio 1.000 2.500 pts', '2 Duda renda 1.000 · ganhos 500 · prêmio 500 2.000 pts']);
  assert.ok(await js(bia, "[...document.querySelectorAll('.detalhe-ranking-21')].every(d => d.scrollWidth <= d.clientWidth + 1)"), 'as três partes aparecem inteiras');
  await print(bia, 'ranking');
  await click(bia, '[data-periodo="semana"]'); await until(bia, 'document.querySelector(".podio-passado-21").hidden');
  assert.deepEqual(erros, []);
  console.log('Medalhas ok');
}
app.whenReady().then(main).then(() => fim(0), e => { console.error(e); fim(1); });
function fim(codigo) { try { servidor?.kill(); } catch {} fs.rmSync(pasta, { recursive: true, force: true, maxRetries: 5 }); app.exit(codigo); }
