// Popup da temporada: aparece na virada pra quem está com o app aberto e, pra quem chega depois, ao entrar. Uma vez só.
// Rodar: npm run teste:tela -- tests/temporada-popup-browser.cjs   (PRINTS=/pasta salva as telas)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-temporada-'));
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


// O servidor roda aqui dentro: o relógio dele começa 20 s antes da virada, às 12h de 02/01/2027.
const VIRADA = Date.UTC(2027, 0, 2, 15), real = Date.now, pulo = VIRADA - 20e3 - real();
Date.now = () => real() + pulo;
app.whenReady().then(async () => {
  // Semana de teste em andamento, senão o servidor novo já nasce depois da virada
  fs.mkdirSync(process.env.TELINHA_DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(process.env.TELINHA_DATA_DIR, 'cassino.json'), JSON.stringify({ version: 1, relancamento: '5.2.0', recomeco: '2026-12-27', temporada: { numero: 2, inicio: Date.UTC(2026, 11, 27, 6), fim: Date.UTC(2027, 1, 1, 6) }, jogadores: {} }));
  const intervalo = global.setInterval; global.setInterval = (f, ms, ...r) => intervalo(f, ms === 60e3 ? 1e3 : ms, ...r); // a virada é conferida de minuto em minuto
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  global.setInterval = intervalo;
  const erros = [];
  const abrir = async nome => {
    const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: nome, offscreen: true, backgroundThrottling: false } });
    win.webContents.setAudioMuted(true); handleAppProtocol(win.webContents.session);
    win.webContents.on('console-message', ev => { if (ev.level === 'error') erros.push(ev.message); });
    await win.loadURL(roomUrl(`http://127.0.0.1:${server.address().port}`));
    win.setSize(1921, 1080); await wait(100); win.setSize(1920, 1080);
    await until(win, 'Boolean(window.appState && document.querySelector("#channel-geral"))');
    await js(win, `document.querySelector('#input-profile-name').value='${nome}';document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0`);
    await wait(300); await win.webContents.reload(); await wait(600);
    await until(win, 'Boolean(window.appState && document.querySelector("#channel-geral"))');
    return win;
  };
  const aberto = '!document.querySelector("#modal-temporada").classList.contains("hidden")', cabe = sel => `(() => { const m = document.querySelector('${sel} .modal-body'); return m.scrollWidth <= m.clientWidth + 1 && [...m.querySelectorAll('.nov-cartao')].every(c => !c.offsetWidth || c.scrollWidth <= c.clientWidth + 1); })()`;
  const cabeTemporada = `(() => { const r = document.querySelector('.tmp-rolagem'), j = document.querySelector('.tmp-janela').getBoundingClientRect(), b = document.querySelector('.tmp-botao').getBoundingClientRect(); return r.scrollWidth <= r.clientWidth + 1 && j.left >= 0 && j.top >= 0 && j.right <= innerWidth && j.bottom <= innerHeight && b.width > 0 && b.right <= j.right && [...r.querySelectorAll('li')].every(l => l.scrollWidth <= l.clientWidth + 1); })()`;
  // Desenho que falta vira um buraco calado: confere também as imagens que vêm do CSS
  const artes = `(async () => { const urls = new Set(); for (const el of document.querySelectorAll('#modal-temporada *')) for (const ps of [null, '::before']) { const c = getComputedStyle(el, ps); for (const v of [c.backgroundImage, c.maskImage, c.borderImageSource]) for (const m of v.matchAll(/url\\("([^"]+)"\\)/g)) urls.add(m[1]); } for (const i of document.querySelectorAll('#modal-temporada img')) urls.add(i.src); const ruins = []; await Promise.all([...urls].map(u => new Promise(r => { const i = new Image(); i.onload = r; i.onerror = () => { ruins.push(u); r(); }; i.src = u; }))); return JSON.stringify({ n: urls.size, ruins }); })()`;
  const imagens = sel => `(() => { const l = [...document.querySelectorAll('${sel} .nov-grade img, ${sel} .nov-capa img')].filter(i => i.offsetWidth); l.forEach(i => { i.loading = 'eager'; }); return l.filter(i => i.complete && !i.naturalWidth).map(i => i.getAttribute('src')).join(); })()`;

  const ana = await abrir('Ana');
  assert.equal(await js(ana, aberto), false, 'antes da virada não aparece');
  // Novidades: só a versão de agora aberta
  await js(ana, 'document.querySelectorAll(".modal-backdrop").forEach(x=>x.classList.add("hidden"));document.querySelector("#btn-home-whats-new").click();void 0');
  assert.equal(await js(ana, 'document.querySelector(".nov-antigas").open'), false);
  assert.equal(await js(ana, '[...document.querySelectorAll("#modal-whats-new .nov-atual > h4")].map(h => h.textContent).join()'), 'Novo na 6.3');
  assert.ok(await js(ana, '[...document.querySelectorAll("#modal-whats-new .whats-new-older")].length > 40 && document.querySelector("#modal-whats-new .whats-new-creditos").offsetHeight > 0'), 'os créditos ficam sempre à vista');
  assert.equal(await js(ana, imagens('#modal-whats-new')), ''); assert.ok(await js(ana, cabe('#modal-whats-new'))); await print(ana, 'pop-1-novidades');
  // Virou com as Novidades abertas: espera fechar
  for (let i = 0; Date.now() < VIRADA + 3e3 && i < 600; i++) await wait(100);
  assert.equal(await js(ana, aberto), false, 'não passa por cima de outra janela');
  await js(ana, 'document.querySelector("#modal-whats-new .modal-close-btn").click();void 0');
  await until(ana, aberto); await wait(400);
  const arte = JSON.parse(await js(ana, artes)); assert.deepEqual(arte.ruins, []); assert.ok(arte.n > 15, 'achou as artes: ' + arte.n);
  assert.ok(await js(ana, cabeTemporada)); await print(ana, 'pop-2-temporada');
  // A abertura passa quando a pessoa está olhando; no fim dela o letreiro está à vista e de dia
  await js(ana, 'window.dispatchEvent(new Event("focus"));void 0');
  assert.ok(await js(ana, 'document.querySelector("#modal-temporada").classList.contains("abrindo")'));
  await js(ana, 'Promise.all(document.querySelector("#modal-temporada").getAnimations({subtree:true}).filter(a => a.effect.getTiming().iterations !== Infinity).map(a => a.finished)).then(() => 0)');
  assert.equal(await js(ana, '[getComputedStyle(document.querySelector(".tmp-ceu"), "::after").opacity, getComputedStyle(document.querySelector(".tmp-letreiro")).translate].join()'), '0,none');
  // Full HD com a barra de tarefas: cabe tudo sem rolar
  ana.setSize(1920, 1000); await wait(300); assert.ok(await js(ana, '(r => r.scrollHeight <= r.clientHeight)(document.querySelector(".tmp-rolagem"))'), 'cabe no Full HD');
  await print(ana, 'pop-3-temporada-depois'); ana.setSize(1920, 1080);
  for (const [t, w, h] of [['claro', 1100, 760], ['escuro', 1366, 720], ['escuro', 390, 844], ['escuro', 844, 390], ['preto', 1920, 1080]]) { await js(ana, `document.documentElement.dataset.theme='${t}';void 0`); ana.setSize(w, h); await wait(300); assert.ok(await js(ana, cabeTemporada), `${t} ${w}x${h}`); await print(ana, `pop-4-${t}-${w}`); }
  await click(ana, '[data-temporada-jogar]');
  await until(ana, '!document.querySelector("#mesa-21").hidden && document.querySelector("#modal-temporada").classList.contains("hidden")');
  // Uma vez só, mesmo reabrindo o app
  ana.webContents.reload(); await wait(600); await until(ana, 'Boolean(window.appState && document.querySelector("#channel-geral"))'); await wait(2500);
  assert.equal(await js(ana, aberto), false, 'não volta depois de visto');
  // Quem abre o app depois da virada também vê
  const bia = await abrir('Bia'); await js(bia, 'document.querySelectorAll(".modal-backdrop:not(#modal-temporada)").forEach(x=>x.classList.add("hidden"));void 0');
  await until(bia, aberto);
  await js(bia, 'document.querySelector("#modal-temporada .tmp-fechar").dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));void 0');
  assert.equal(await js(bia, aberto), false, 'Esc fecha');
  assert.deepEqual(erros, []);
  console.log('Popup da temporada ok'); app.exit(0);
}).catch(e => { console.error(e); app.exit(1); });
