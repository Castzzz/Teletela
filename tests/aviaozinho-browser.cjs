// Aviãozinho de ponta a ponta: duas contas apostam, ficam prontas, o avião decola, uma saca
// no botão e a outra no saque automático; confere os saldos com o que a mesa mostrou.
// Rodar: env -u DISPLAY WAYLAND_DISPLAY=teletela-teste-sem-monitor /usr/lib/electron42/electron \
//   --ozone-platform=headless --disable-gpu tests/aviaozinho-browser.cjs
// Com PRINTS=/alguma/pasta, salva prints.
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio'); // o som do teste não sai na caixa
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const profile = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'teletela-aviao-ui-'));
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
async function print(win, nome) {
  if (!PRINTS) return;
  await wait(600);
  await fs.writeFile(path.join(PRINTS, nome + '.png'), (await win.webContents.capturePage()).toPNG());
}
const saldo = win => js(win, 'Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, ""))');

app.whenReady().then(async () => {
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  async function open(name, largura = 1440, altura = 960) {
    const win = new BrowserWindow({ width: largura, height: altura, show: false, webPreferences: { partition: `aviao-${name}`, offscreen: true, backgroundThrottling: false } });
    win.webContents.setAudioMuted(true);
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
  const a = await open('Cast');
  const b = await open('Bia');
  await until(a, 'document.querySelector(".salao-cartao[data-jogo=aviaozinho] .salao-status").textContent === "Ninguém jogando"');
  for (const w of [a, b]) {
    await click(w, '.salao-cartao[data-jogo="aviaozinho"]');
    await until(w, '!document.querySelector("#jogo-aviaozinho").hidden && document.querySelector("#titulo-21").textContent === "Aviãozinho"');
  }
  await print(a, '0-espera');
  const antesA = await saldo(a), antesB = await saldo(b);

  // Cast monta 50 nas fichas; Bia aposta 25 com saque automático em 1,01×.
  await click(a, '#montar-aviao [data-montar="limpar"]');
  await click(a, '#montar-aviao [data-ficha="25"]');
  await click(a, '#montar-aviao [data-ficha="25"]');
  await until(a, 'document.querySelector("#acoes-aviao [data-acao=apostar] small").textContent === "50 coins"');
  await click(a, '#acoes-aviao [data-acao="apostar"]');
  await until(a, 'document.querySelector("#jogo-aviaozinho").dataset.fase === "apostando"');
  await click(b, '#montar-aviao [data-montar="limpar"]');
  await click(b, '#montar-aviao [data-ficha="25"]');
  await js(b, 'const c = document.querySelector("#auto-aviao-ligado"); c.checked = true; c.dispatchEvent(new Event("change")); const v = document.querySelector("#auto-aviao-valor"); v.value = "1.01"; v.dispatchEvent(new Event("change")); void 0');
  await until(b, 'document.querySelector("#acoes-aviao [data-acao=apostar] small").textContent.includes("1,01×")');
  await click(b, '#acoes-aviao [data-acao="apostar"]');
  await until(a, 'document.querySelectorAll("#apostadores-aviao .apostador").length === 2');
  await until(a, 'document.querySelector(".salao-cartao[data-jogo=aviaozinho] .salao-status").textContent === "Embarque aberto · 2 pessoas"');
  await until(a, `${JSON.stringify(antesA - 50)} === Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, ""))`);
  await print(a, '1-embarque');
  await click(a, '#acoes-aviao [data-acao="pronto"]');
  await click(b, '#acoes-aviao [data-acao="pronto"]');
  await until(a, '["voando", "caiu"].includes(document.querySelector("#jogo-aviaozinho").dataset.fase)');
  // Saca assim que der (~4% das vezes o avião cai em 1,00× e ninguém leva).
  if (await js(a, '!document.querySelector("#acoes-aviao [data-acao=sacar]").hidden')) {
    await print(a, '2-voando');
    await click(a, '#acoes-aviao [data-acao="sacar"]');
  }
  await until(a, 'document.querySelector("#jogo-aviaozinho").dataset.fase === "caiu"', 1600);
  await wait(1000);
  await print(a, '3-caiu');
  // O avião some mesmo com o app sem foco (que pausa as animações).
  await until(a, 'getComputedStyle(document.querySelector("#jogo-aviaozinho .aviao")).opacity === "0"');
  const r = await js(a, `(() => {
    const ponto = Number(document.querySelector(".historico-aviao li").textContent.replace("×", "").replaceAll(".", "").replace(",", "."));
    const linhas = [...document.querySelectorAll("#apostadores-aviao .apostador")].map(e => e.textContent);
    return { ponto, linhas };
  })()`);
  const saiu = nome => { const l = r.linhas.find(t => t.startsWith(nome)); const m = l?.match(/([\d.]+,\d\d)×/); return m ? Number(m[1].replaceAll('.', '').replace(',', '.')) : null; };
  const pagar = (valor, mult) => Number(BigInt(valor) * BigInt(Math.round(mult * 100)) / 100n);
  const multA = saiu('Cast'), multB = saiu('Bia');
  if (r.ponto >= 1.01 && multB !== 1.01) throw Error('O saque automático não saiu: ' + JSON.stringify(r));
  if (r.ponto < 1.01 && (multA || multB)) throw Error('Sacou com o avião caindo em 1,00×: ' + JSON.stringify(r));
  if (multA && multA > r.ponto) throw Error('Sacou depois da queda: ' + JSON.stringify(r));
  await until(a, `Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, "")) === ${antesA - 50 + (multA ? pagar(50, multA) : 0)}`);
  await until(b, `Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, "")) === ${antesB - 25 + (multB ? pagar(25, multB) : 0)}`);
  await until(a, 'document.querySelector("#jogo-aviaozinho").dataset.fase === "espera"', 200);

  // Salão: nenhum cartão em cima do outro, todos da mesma largura.
  for (const [w, h] of [[1920, 1080], [1366, 768], [1100, 800]]) {
    const t = await open('Tela' + w, w, h);
    await wait(300);
    const m = await js(t, `(() => {
      const cs = [...document.querySelectorAll('#salao-jogos .salao-cartao')].map(e => e.getBoundingClientRect());
      const sobre = cs.some((x, i) => cs.some((y, j) => i < j && x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1));
      const larg = Math.round(Math.max(...cs.map(c => c.width)) - Math.min(...cs.map(c => c.width)));
      return { sobre, larg, n: cs.length };
    })()`);
    await print(t, '5-salao-' + w);
    if (m.sobre || m.larg > 2) throw Error('Salão torto em ' + w + 'x' + h + ': ' + JSON.stringify(m));
    t.destroy();
  }
  const c = await open('Caio', 420, 860);
  await click(c, '.salao-cartao[data-jogo="aviaozinho"]');
  await until(c, '!document.querySelector("#jogo-aviaozinho").hidden');
  await print(c, '4-celular');

  if (errors.length) throw Error('Erros na interface: ' + errors.join(' | '));
  console.log(`Aviãozinho ok: voou em ${r.ponto}×, Cast ${multA ?? 'perdeu'}, Bia ${multB ?? 'perdeu'}`);
  app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
