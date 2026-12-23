// Fileira de mesas do salão (carrossel.js): cartões do tamanho dos de baixo, arrastar com o mouse
// encaixa e não abre o jogo, setas, teclado e o aviso de mesa ativa fora da vista.
// Rodar: npm run teste:tela -- tests/salao-browser.cjs   (com PRINTS=/alguma/pasta, salva prints)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio'); // o som do teste não sai na caixa
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const profile = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'teletela-salao-ui-'));
app.setPath('userData', profile);
process.env.TELINHA_DATA_DIR = path.join(profile, 'servidor');
const errors = [];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const js = (win, source) => win.webContents.executeJavaScript(source);
const until = async (win, expression, vezes = 200) => {
  for (let i = 0; i < vezes; i++) { if (await js(win, expression)) return; await wait(50); }
  throw new Error('O estado não chegou: ' + expression);
};
const click = (win, selector) => js(win, `document.querySelector(${JSON.stringify(selector)}).click();void 0`);
const PRINTS = process.env.PRINTS;
async function print(win, nome, pausa = 300) {
  if (!PRINTS) return;
  await wait(pausa);
  await fs.writeFile(path.join(PRINTS, nome + '.png'), (await win.webContents.capturePage()).toPNG());
}
app.whenReady().then(async () => {
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  async function open(name, largura = 1920, altura = 1080) {
    const win = new BrowserWindow({ width: largura, height: altura, show: false, webPreferences: { partition: `salao-${name}`, offscreen: true, backgroundThrottling: false } });
    handleAppProtocol(win.webContents.session);
    win.webContents.on('console-message', event => { if (event.level === 'error') { errors.push(event.message); console.error('[Interface]', event.sourceId, event.lineNumber, event.message); } });
    await win.loadURL(roomUrl(`http://127.0.0.1:${server.address().port}`));
    win.setSize(largura + 1, altura); await wait(100); win.setSize(largura, altura);
    await until(win, 'Boolean(window.appState && document.querySelector("#channel-geral"))');
    await js(win, `document.querySelector('#input-profile-name').value=${JSON.stringify(name)};document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0`);
    await require('./conta-atividades.cjs')(win, name, { click, js, until });
    await click(win, '#channel-geral .channel-row');
    await until(win, 'appState.currentChannelId === "geral"');
    await click(win, '#btn-atividades');
    await until(win, '!document.querySelector("#salao-jogos").hidden');
    return win;
  }
  const LISTA = '#salao-jogos [data-grupo="mesas"] .salao-cartoes';
  const em = win => js(win, `document.querySelector('${LISTA}').scrollLeft`);
  const parado = win => until(win, `!document.querySelector('${LISTA}').classList.contains('deslizando')`);
  // Encaixado: algum cartão alinhado com o primeiro do grupo de baixo.
  const alinhado = win => js(win, `(() => { const x = document.querySelector('.salao-cartao[data-jogo="apostas"]').closest('ul').querySelector('.salao-cartao').getBoundingClientRect().left;
    return [...document.querySelectorAll('${LISTA} .salao-cartao')].some(c => Math.abs(c.getBoundingClientRect().left - x) < 2); })()`);
  async function arrastar(win, dx, passos = 8) {
    const p = await js(win, `(() => { const r = document.querySelector('${LISTA}').getBoundingClientRect(); return { x: Math.round(r.left + r.width * .4), y: Math.round(r.top + r.height / 2) }; })()`);
    const w = win.webContents;
    w.sendInputEvent({ type: 'mouseMove', ...p });
    w.sendInputEvent({ type: 'mouseDown', ...p, button: 'left', clickCount: 1 });
    for (let i = 1; i <= passos; i++) { await wait(16); w.sendInputEvent({ type: 'mouseMove', x: Math.round(p.x + dx * i / passos), y: p.y, modifiers: ['leftButtonDown'] }); }
    w.sendInputEvent({ type: 'mouseUp', x: p.x + dx, y: p.y, button: 'left', clickCount: 1 });
    await wait(60); await parado(win);
  }
  const noSalao = win => js(win, '!document.querySelector("#salao-jogos").hidden');

  const a = await open('Cast'), b = await open('Bia', 1366, 768);
  for (const w of [a, b]) {
    const m = await js(w, `(() => { const l = s => [...document.querySelectorAll(s)].map(e => Math.round(e.getBoundingClientRect().width));
      return { mesas: l('${LISTA} .salao-cartao'), outros: l('#salao-jogos .salao-grupo:not([data-grupo="mesas"]) .salao-cartao'), ordem: [...document.querySelectorAll('${LISTA} .salao-cartao')].map(c => c.dataset.jogo).join() }; })()`);
    if (m.ordem !== '21,poker,roleta,dados,aviaozinho,cavalos,bacara,xadrez') throw Error('Ordem das mesas: ' + m.ordem);
    if ([...m.mesas, ...m.outros].some(x => Math.abs(x - m.mesas[0]) > 1)) throw Error('Cartões de tamanhos diferentes: ' + JSON.stringify(m));
    if (!await alinhado(w)) throw Error('A fileira começa desalinhada');
  }
  await print(a, '1-comeco'); await print(b, '1-comeco-1366');

  // Arrastar anda, encaixa e não abre o jogo que estava embaixo do mouse.
  await arrastar(a, -260);
  if (!(await em(a) > 100)) throw Error('Arrastar não andou: ' + await em(a));
  if (!await alinhado(a)) throw Error('Soltou fora do encaixe: ' + await em(a));
  if (!await noSalao(a)) throw Error('Arrastar abriu um jogo');
  await print(a, '2-arrastou');
  // Passar da ponta volta pro lugar.
  await arrastar(a, 900); await arrastar(a, 400);
  if (await em(a) !== 0 || await js(a, `document.querySelector('${LISTA}').style.transform`)) throw Error('Não voltou pra ponta');
  // Um clique sem arrastar abre o jogo.
  await arrastar(a, 2, 1);
  await until(a, 'document.querySelector("#salao-jogos").hidden');
  await click(a, '#voltar-salao');

  // Setas: fim, começo e a volta de um jogo do fim sem perder o lugar.
  await click(a, '.salao-passar[data-lado="1"]'); await wait(60); await parado(a);
  if (await js(a, 'document.querySelector(".salao-passar[data-lado=\'1\']").getAttribute("aria-disabled")') !== 'true') throw Error('A seta não chegou no fim');
  if (!await alinhado(a)) throw Error('O fim da fileira não alinha');
  await print(a, '3-fim');
  const fim = await em(a);
  await click(a, '.salao-cartao[data-jogo="xadrez"]'); await click(a, '#voltar-salao'); await wait(200);
  if (Math.abs(await em(a) - fim) > 2) throw Error('Perdeu o lugar ao voltar: ' + await em(a));
  await click(a, '.salao-passar[data-lado="-1"]'); await wait(60); await parado(a);
  if (await em(a) !== 0) throw Error('A seta não voltou pro começo');

  // Bia aposta nos cavalos, fora da vista do Cast: a seta acende, e apaga quando o cartão aparece.
  await click(b, '.salao-cartao[data-jogo="cavalos"]');
  await until(b, 'document.querySelector("#jogo-cavalos [data-alvo=v1]").getAttribute("aria-disabled") === "false"');
  await click(b, '#jogo-cavalos [data-alvo="v1"]');
  await until(a, 'document.querySelector(".salao-passar[data-lado=\'1\']").dataset.estado === "vivo"');
  await print(a, '4-ativa-escondida');
  await click(a, '.salao-passar[data-lado="1"]'); await wait(60); await parado(a);
  await until(a, 'document.querySelector(".salao-passar[data-lado=\'1\']").dataset.estado === ""');

  // Celular: a lista em pé, sem setas nem rolagem de lado.
  const c = await open('Caio', 420, 860);
  const cel = await js(c, `({ setas: [...document.querySelectorAll('.salao-passar')].some(e => !e.hidden), sobra: document.querySelector('${LISTA}').scrollWidth - document.querySelector('${LISTA}').clientWidth })`);
  if (cel.setas || cel.sobra > 1) throw Error('Celular: ' + JSON.stringify(cel));
  await print(c, '5-celular');
  if (PRINTS) for (const visual of ['classico', 'vidro', 'terminal']) { await js(a, `window.aplicarVisual('${visual}')`); await print(a, 'visual-' + visual, 500); }
  if (errors.length) throw Error('Erros na interface: ' + errors.join(' | '));
  console.log('Salão ok');
  app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
