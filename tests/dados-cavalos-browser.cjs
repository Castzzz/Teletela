// Dados e Cavalos de ponta a ponta: duas contas na mesma call apostam, jogam os dados, veem a
// mesma corrida e recebem. Rodar: npm run teste:tela -- tests/dados-cavalos-browser.cjs
// Com PRINTS=/alguma/pasta, salva prints.
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio'); // o som do teste não sai na caixa
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const profile = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'teletela-dados-ui-'));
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
const saldo = win => js(win, 'Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, ""))');
const fase = (win, jogo, qual, vezes) => until(win, `document.querySelector("#jogo-${jogo}").dataset.fase === "${qual}"`, vezes);

app.whenReady().then(async () => {
  const backend = await import('../server/server.js');
  const { PAGA, casaGanha } = await import('../public/dados-regras.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  async function open(name, largura = 1920, altura = 1080) {
    const win = new BrowserWindow({ width: largura, height: altura, show: false, webPreferences: { partition: `dados-${name}`, offscreen: true, backgroundThrottling: false } });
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
  // Nada do jogo pode passar da largura da tela nem ficar cortado dentro do feltro.
  // (No celular as fichas são uma fileira que desliza com o dedo.)
  const cabe = async (win, jogo) => {
    const fora = await js(win, `(() => {
      const raiz = document.querySelector('#jogo-${jogo}'), r = raiz.getBoundingClientRect();
      return [...raiz.querySelectorAll('button, strong, em, .placar-casas')].filter(e => e.offsetParent && !(innerWidth <= 760 && e.closest('.fichas-casas'))).filter(e => { const b = e.getBoundingClientRect(); return b.left < r.left - 1 || b.right > r.right + 1 || (e.matches('.casa-mesa') && [...e.children].some(f => { if (f.matches('.marca-roleta')) return false; const t = f.getBoundingClientRect(); return t.left < b.left || t.right > b.right || t.top < b.top || t.bottom > b.bottom; })); }).map(e => e.dataset.alvo || e.className || e.textContent);
    })()`);
    if (fora.length) throw Error(jogo + ' não cabe: ' + fora.join(', '));
  };

  const [a, b] = [await open('Cast'), await open('Bia', 1366, 768)];
  await print(a, '0-salao');
  for (const w of [a, b]) {
    await click(w, '.salao-cartao[data-jogo="dados"]');
    await until(w, '!document.querySelector("#jogo-dados").hidden && document.querySelector("#titulo-21").textContent === "Dados"');
    await until(w, 'document.querySelector("#jogo-dados [data-alvo=s12]").getAttribute("aria-disabled") === "false"');
    await cabe(w, 'dados');
  }
  let antesA = await saldo(a), antesB = await saldo(b);
  await click(a, '#jogo-dados [data-valor="100"]');
  await click(a, '#jogo-dados [data-alvo="alto"]');
  await fase(a, 'dados', 'apostando');
  await click(a, '#jogo-dados [data-alvo="s8"]');
  await click(b, '#jogo-dados [data-valor="50"]');
  await click(b, '#jogo-dados [data-alvo="baixo"]');
  await until(a, 'document.querySelector("#jogo-dados [data-alvo=baixo] .marca-roleta")?.textContent === "50"');
  await until(a, 'document.querySelector(".salao-cartao[data-jogo=dados] .salao-status").textContent === "Apostas abertas · 2 pessoas"');
  await print(a, '1-dados-apostando'); await print(b, '1-dados-1366');
  for (const w of [a, b]) await click(w, '#jogo-dados [data-acao="pronto"]');
  await fase(a, 'dados', 'mao');
  // Só quem está com os dados vê o botão.
  const quem = await js(a, '!document.querySelector(".jogar-dados").hidden') ? a : b;
  if (await js(quem === a ? b : a, '!document.querySelector(".jogar-dados").hidden')) throw Error('As duas pessoas estão com os dados');
  await print(quem, '2-dados-mao');
  await click(quem, '.jogar-dados');
  await fase(a, 'dados', 'rolando');
  await print(a, '3-dados-rolando', 500);
  await fase(a, 'dados', 'resultado');
  await fase(b, 'dados', 'resultado');
  const texto = await js(a, 'document.querySelector("#jogo-dados .placar-casas strong").textContent');
  const dados = texto.match(/\d+/g).slice(0, 2).map(Number);
  // As duas telas mostram as faces sorteadas, paradas.
  await wait(300);
  for (const w of [a, b]) {
    const faces = await js(w, '[...document.querySelectorAll(".dado-mesa")].map(d => { const [x, y] = d.style.backgroundPosition.match(/-?[\\d.]+/g).map(Number); return Math.round(-y / d.offsetHeight) === 1 ? Math.round(-x / d.offsetWidth) + 1 : 0; })');
    if (String(faces) !== String(dados)) throw Error('Dados mostrados ' + faces + ', sorteados ' + dados);
  }
  await print(a, '4-dados-resultado');
  const ganho = (alvo, v) => casaGanha(alvo, dados) ? Math.floor(v * PAGA[alvo] / 10) : 0;
  await until(a, `Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, "")) === ${antesA - 200 + ganho('alto', 100) + ganho('s8', 100)}`);
  await until(b, `Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, "")) === ${antesB - 50 + ganho('baixo', 50)}`);

  // ---------- Cavalos ----------
  for (const w of [a, b]) {
    await click(w, '#voltar-salao');
    await click(w, '.salao-cartao[data-jogo="cavalos"]');
    await until(w, '/×/.test(document.querySelector("#jogo-cavalos [data-alvo=p6] em").textContent)');
    await cabe(w, 'cavalos');
  }
  antesA = await saldo(a);
  await click(a, '#jogo-cavalos [data-valor="50"]');
  for (let n = 1; n <= 6; n++) { await click(a, `#jogo-cavalos [data-alvo="v${n}"]`); await until(a, `document.querySelector("#jogo-cavalos [data-alvo=v${n}] .marca-roleta")`); }
  await click(b, '#jogo-cavalos [data-alvo="p2"]');
  await until(b, 'document.querySelector("#jogo-cavalos [data-alvo=v6] .marca-roleta")?.textContent === "50"');
  const cotacoes = await js(a, '[...document.querySelectorAll("#jogo-cavalos [data-alvo^=v] em")].map(e => Number(e.textContent.slice(1).replace(",", ".")))');
  await print(a, '5-cavalos-apostando'); await print(b, '5-cavalos-1366');
  for (const w of [a, b]) await click(w, '#jogo-cavalos [data-acao="pronto"]');
  await fase(a, 'cavalos', 'correndo');
  await print(a, '6-cavalos-largada', 1200);
  await print(b, '7-cavalos-meio-1366', 5500);
  await print(a, '7-cavalos-meio', 100);
  await print(a, '8-cavalos-chegada', 7200);
  await fase(a, 'cavalos', 'resultado', 400);
  await fase(b, 'cavalos', 'resultado');
  const ordemEm = w => js(w, '[...document.querySelectorAll(".lugar-cavalo")].map(e => e.textContent).join()');
  if (await ordemEm(a) !== await ordemEm(b)) throw Error('Chegadas diferentes nas duas telas');
  const venceu = (await ordemEm(a)).split(',').indexOf('1º');
  await until(a, `Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, "")) === ${antesA - 300 + Math.floor(Math.round(cotacoes[venceu] * 10) * 50 / 10)}`);
  await print(a, '9-cavalos-podio'); await print(b, '9-cavalos-podio-1366');

  // ---------- Celular e os três visuais ----------
  const c = await open('Caio', 420, 860);
  for (const jogo of ['dados', 'cavalos']) {
    await click(c, `.salao-cartao[data-jogo="${jogo}"]`);
    await until(c, `!document.querySelector("#jogo-${jogo}").hidden`);
    await wait(400);
    await cabe(c, jogo);
    await print(c, 'celular-' + jogo);
    await click(c, '#voltar-salao');
  }
  if (PRINTS) for (const visual of ['classico', 'vidro', 'terminal']) {
    await js(b, `window.aplicarVisual('${visual}')`);
    for (const jogo of ['dados', 'cavalos']) {
      await click(b, '#voltar-salao'); await click(b, `.salao-cartao[data-jogo="${jogo}"]`);
      await print(b, `visual-${visual}-${jogo}`, 500);
    }
  }
  if (errors.length) throw Error('Erros na interface: ' + errors.join(' | '));
  console.log('Dados e cavalos ok: deu ' + texto + '; venceu o ' + (venceu + 1));
  app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
