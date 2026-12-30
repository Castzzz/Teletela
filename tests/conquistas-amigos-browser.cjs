// Central de Conquistas (do neves): abas, comparação com um amigo, a turma toda, temas e atalhos.
// Rodar: npm run teste:tela -- tests/conquistas-amigos-browser.cjs   (PRINTS=/pasta salva as telas)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-conquistas-'));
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

app.whenReady().then(async () => {
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: 'conquistas', offscreen: true, backgroundThrottling: false } });
  win.webContents.setAudioMuted(true);
  handleAppProtocol(win.webContents.session);
  const erros = [];
  win.webContents.on('console-message', ev => { if (ev.level === 'error') erros.push(ev.message); });
  await win.loadURL(roomUrl(`http://127.0.0.1:${server.address().port}`));
  win.setSize(1921, 1080); await wait(100); win.setSize(1920, 1080); // sem isso a janela sem tela fica minúscula
  await until(win, 'Boolean(window.appState && document.querySelector("#channel-geral"))');
  await js(win, `document.querySelector('#input-profile-name').value='Ana';document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0`);
  await require('./conta-atividades.cjs')(win, 'Ana', { click, js, until });
  await click(win, '#atividades-open');
  await until(win, '!document.querySelector("#salao-jogos").hidden');
  await click(win, '.salao-cartao[data-jogo="cassino"]');
  await until(win, '!document.querySelector(".cassino-jogo").hidden && Boolean(document.querySelector(".ck-compra"))');
  await win.webContents.insertCSS('.tut { display: none !important; } .cassino-cena * { transition: none !important; }');
  await click(win, '[data-cena-aba="amigos"]');
  await until(win, 'document.querySelectorAll(".cassino-amigo").length === 3');
  await print(win, 'conq-0-amigos');
  assert.equal(await js(win, 'getComputedStyle(document.querySelector(".ck-painel")).display'), 'none', 'a alavanca não aparece fora do cassino');
  const CENA = '.cassino-cena[data-cena=conquistas]';
  const conta = sel => js(win, `document.querySelectorAll(${JSON.stringify(CENA + ' ' + sel)}).length`);
  const vaza = `(c => c.scrollWidth > c.clientWidth + 1 || [...c.querySelectorAll('.conq-card, .conq-comp-linha3, .conq-glob-linha, .conq-rank-card, .conq-sub-aba')].some(x => x.scrollWidth > x.clientWidth + 1))(document.querySelector('${CENA}'))`;
  // atalho do cartão do amigo já abre a comparação com ele
  await click(win, '[data-comparar-conq="demo-gg"]');
  await until(win, `document.querySelector('${CENA} .conq-amigo-chip.ativo')?.dataset.compararConq === 'demo-gg'`);
  const cartoes = await js(win, `[...document.querySelectorAll('${CENA} .conq-res-card b')].map(b => Number(b.textContent))`);
  assert.equal(cartoes[0], cartoes.slice(1).reduce((a, b) => a + b), 'os quatro grupos dividem todas: ' + cartoes);
  assert.ok(cartoes[0] > 90 && cartoes[3] > 0, 'o GG tem conquista que a Ana não tem: ' + cartoes);
  assert.equal(await conta('.conq-card-ic:empty'), 0, 'toda conquista tem ícone');
  assert.equal(await js(win, vaza), false, 'comparação não vaza em 1920');
  await print(win, 'conq-1-vs');
  await click(win, '[data-conq-comp-modo="ranking"]');
  assert.equal(await conta('.conq-rank-card'), 4); await print(win, 'conq-2-ranking');
  await click(win, '[data-conq-comp-modo="servidor"]');
  assert.match(await js(win, `[...document.querySelectorAll('${CENA} .conq-glob-linha')].find(l => /Horta Dobrada/.test(l.textContent)).querySelector('.conq-glob-quem').innerHTML`), /GG/, 'diz quem tem');
  assert.equal(await js(win, vaza), false, 'a turma toda não vaza em 1920');
  await print(win, 'conq-3-turma');
  for (const aba of ['fazenda', 'imperio', 'cassino']) { await click(win, `[data-conq-aba="${aba}"]`); assert.ok(await conta('.conq-card') > 5, aba); }
  assert.doesNotMatch(await js(win, `document.querySelector('${CENA}').textContent`), /[\u{1F300}-\u{1FAFF}]/u, 'sem emoji');
  // Contraste do texto nos três temas, e janela menor
  const contraste = `(() => { const lum = c => { const [r, g, b] = c.match(/[\\d.]+/g).slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
    const cena = document.querySelector('${CENA}'), fundo = lum(getComputedStyle(cena).backgroundColor);
    return ['h2', '.conq-hub-titulo p', '.conq-sub-aba:not(.ativo)', '.conq-card strong', '.conq-card-bonus'].map(s => { const l = lum(getComputedStyle(cena.querySelector(s)).color); return [s, (Math.max(l, fundo) + .05) / (Math.min(l, fundo) + .05)]; }); })()`;
  for (const tema of ['escuro', 'preto', 'claro']) {
    await js(win, `document.documentElement.dataset.theme = "${tema}";void 0`); await wait(350);
    for (const [sel, c] of await js(win, contraste)) assert.ok(c >= 4.5, `${tema} ${sel}: contraste ${c.toFixed(1)}`);
    await print(win, 'conq-4-' + tema);
  }
  win.setSize(1100, 760); await wait(500);
  assert.equal(await js(win, vaza), false, 'nada vaza em 1100');
  const cruza = `(() => { const r = [...document.querySelectorAll('.hud-mundos, .hud-recursos > *, .cassino-abas-acoes > *')].map(x => x.getBoundingClientRect()).filter(q => q.width); return r.some((a, i) => r.slice(i + 1).some(b => a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2)); })()`;
  assert.equal(await js(win, cruza), false, 'a barra do topo não encavala em 1100'); await print(win, 'conq-5-1100');
  win.setSize(1920, 1080); await js(win, 'document.documentElement.dataset.theme = "escuro";void 0'); await wait(300);
  // Atalhos: Loja do cassino e Álbum de Medalhas do Jornal
  const naTurma = lado => `!document.querySelector('${CENA}').hidden && document.querySelector('${CENA} [data-conq-comp-escopo=${lado}]')?.classList.contains('ativo')`;
  await click(win, '[data-cena-aba="cassino"]'); await wait(300);
  await click(win, '[data-ck-loja="conquistasF"]');
  await until(win, 'Boolean(document.querySelector("[data-ver-conquistas=cas]"))');
  await click(win, '[data-ver-conquistas="cas"]'); await until(win, naTurma('cassino'));
  await click(win, '[data-cena-aba="roca"]'); await wait(400);
  await js(win, 'if (!document.querySelector(".cassino-marco-modal").hidden) document.querySelector("[data-fechar-marco]").click(); document.querySelector("[data-abrir-jornal]").click(); void 0'); await wait(400);
  await click(win, '[data-jornal-aba="medalhas"]');
  await until(win, 'Boolean(document.querySelector("[data-ver-conquistas=faz]"))');
  await click(win, '[data-ver-conquistas="faz"]'); await until(win, naTurma('fazenda'));
  assert.deepEqual(erros, []);
  console.log('Conquistas dos amigos ok');
  app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
