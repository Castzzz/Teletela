// Paraguaios ao vivo com dois jogadores: assistir, reagir, carona, vaquinha e queda da internet.
// Rodar: npm run teste:tela -- tests/comilanca-social-browser.cjs
// Com PRINTS=/alguma/pasta, salva prints.
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio'); // o som do teste não sai na caixa
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const profile = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'teletela-comilanca-social-'));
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
    const win = new BrowserWindow({ width: largura, height: altura, show: false, webPreferences: { partition: `comilanca-${name}`, offscreen: true, backgroundThrottling: false } });
    handleAppProtocol(win.webContents.session);
    win.webContents.setAudioMuted(true); // teste nunca toca som no PC de quem roda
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
  const entrar = async w => {
    await click(w, '.salao-cartao[data-jogo="comilanca"]');
    await until(w, '!document.querySelector("#jogo-comilanca").hidden && !document.querySelector(".comilanca-girar").disabled', 300);
  };
  const texto = (w, s) => js(w, `document.querySelector(${JSON.stringify(s)}).textContent`);
  const cabe = async (w, onde) => {
    const m = await js(w, `(() => { const m = document.querySelector('#mesa-21'), r = document.querySelector('.comilanca-girar').getBoundingClientRect(); return { rola: m.scrollHeight - m.clientHeight, girar: Math.round(r.bottom), pe: Math.round(m.getBoundingClientRect().bottom) }; })()`);
    console.log(onde, JSON.stringify(m)); if (m.girar > m.pe || (/1080p/.test(onde) && m.rola > 2)) throw Error('Não cabe na tela: ' + onde); return m;
  };
  const a = await open('Cast', 1920, 1080), b = await open('Neves', 1920, 1080);
  await entrar(a); await entrar(b);
  await print(a, 's1-sozinho'); await cabe(a, 'sozinho 1080p');

  if (/undefined|NaN/.test(await js(a, 'document.querySelector("#jogo-comilanca").innerText'))) throw Error('Texto quebrado na tela');
  const choque = await js(a, `(() => { const r = s => document.querySelector(s).getBoundingClientRect(), b = r('.cml-social-bar'); return ['#titulo-21', '#carteira-21', '.comilanca-caixa'].filter(s => { const o = r(s); return b.left < o.right && b.right > o.left && b.top < o.bottom && b.bottom > o.top; }); })()`);
  if (choque.length) throw Error('A barra Ao vivo cobre: ' + choque);
  // Assistir
  await until(b, 'Boolean(document.querySelector("[data-entrar-sala]"))');
  await click(b, '[data-entrar-sala]');
  await until(b, '!document.querySelector(".cml-assistindo-bar").hidden && !document.querySelector(".cml-carona-bar").hidden');
  await until(a, '!document.querySelector(".cml-espectadores-pill").hidden');
  await click(b, '.cml-reacao-btn');
  await until(a, 'Boolean(document.querySelector(".cml-reacao-voa"))');
  await print(b, 's2-assistindo'); await cabe(b, 'assistindo 1080p');

  // O contador de quem vai junto também não pode entregar o resultado antes da animação
  const vigiar = w => js(w, `{ const el = document.querySelector('#carteira-21').lastElementChild; window.__vistos = []; window.__olho?.disconnect();
    (window.__olho = new MutationObserver(() => window.__vistos.push([Number(el.textContent.replace(/\\D/g, '')), Math.round(performance.now())]))).observe(el, { childList: true, characterData: true, subtree: true }); } void 0`);
  const semSpoiler = async (w, onde, antes, custo) => {
    const v = await js(w, 'window.__vistos'), fim = v.at(-1)?.[1];
    console.log(onde, 'antes', antes, 'mostrou', JSON.stringify(v.map(([x, t]) => [x, t - v[0][1]])));
    if (v.some(([x, t]) => x !== antes && x !== antes - custo && fim - t > 300)) throw Error('O contador entregou o resultado: ' + onde);
  };
  // Carona: os dois veem o mesmo giro e a carteira do carona fecha a conta
  await click(b, '[data-carona-toggle]');
  await until(b, 'document.querySelector(".cml-carona-bar").classList.contains("ativo")');
  await click(a, '.comilanca-turbo');
  const antes = await saldo(b), apostaB = Number((await texto(b, '.cml-carona-bar output')).replace(/\D/g, ''));
  await vigiar(b);
  await click(a, '.comilanca-girar');
  await until(b, 'document.querySelectorAll(".comilanca-historico span").length === 1', 1200);
  const premio = Number((await texto(b, '.comilanca-historico span')).replace(/\D/g, ''));
  await until(b, `Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, "")) === ${antes - apostaB + premio}`);
  await semSpoiler(b, 'carona', antes, apostaB);
  await click(b, '[data-carona-toggle]');
  await until(b, '!document.querySelector(".cml-carona-bar").classList.contains("ativo")');
  await until(a, '!document.querySelector(".comilanca-girar").disabled', 1200);

  // Vaquinha: a lista mostra o preço, e o prêmio dividido bate com as duas carteiras
  await click(a, '.cml-vaquinha-btn');
  const opcoes = await texto(a, '[data-vaq-modo]');
  if (!opcoes.includes('(100×)') || /undefined|NaN/.test(opcoes)) throw Error('Preço errado na vaquinha: ' + opcoes);
  await js(a, `{const m=document.querySelector('[data-vaq-modo]');m.value='caca';m.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('[data-vaq-aposta]').value='10';document.querySelector('[data-vaq-inicial]').value='10';} void 0`);
  await print(a, 's3-form'); await cabe(a, 'formulário 1080p');
  const sa = await saldo(a), sb = await saldo(b);
  await click(a, '[data-vaq-criar]');
  await until(b, '!document.querySelector(".cml-vaquinha-card").hidden && document.querySelectorAll("[data-vaq-colocar]").length > 1');
  await print(b, 's4-vaquinha'); await cabe(b, 'vaquinha 1080p');
  await vigiar(a); await vigiar(b);
  await js(b, '[...document.querySelectorAll("[data-vaq-colocar]")].at(-1).click();void 0');
  await until(a, '!document.querySelector(".cml-contagem-overlay").hidden');
  await until(a, '!document.querySelector(".cml-racha-overlay").hidden', 1500);
  await until(b, '!document.querySelector(".cml-racha-overlay").hidden', 1500);
  const total = Number((await texto(a, '.cml-racha-total')).replace(/\D/g, ''));
  await until(a, '!document.querySelector(".comilanca-girar").disabled', 400); await wait(600);
  if (await saldo(a) + await saldo(b) !== sa + sb - 30 + total) throw Error('A vaquinha não fechou a conta: ' + [sa, sb, total, await saldo(a), await saldo(b)]);
  await semSpoiler(a, 'vaquinha (dono)', sa - 10, 0); await semSpoiler(b, 'vaquinha (amigo)', sb, 20);
  await print(b, 's5-racha');
  await click(a, '.cml-fechar-racha'); await click(b, '.cml-fechar-racha');

  // A internet de quem assiste cai: volta pro próprio jogo, sem ficar preso
  for (const s of backend.io.sockets.sockets.values()) if (s.data.user?.name === 'Neves') s.conn.close();
  await until(b, `document.querySelector('.cml-assistindo-bar').hidden`, 300);
  await until(b, 'appState.currentChannelId === "geral"', 300);
  if (await js(b, 'document.querySelector("#mesa-21").offsetHeight === 0')) {
    if (await js(b, 'document.querySelector("#btn-atividades").offsetHeight > 0')) await click(b, '#btn-atividades');
    if (await js(b, 'document.querySelector("#jogo-comilanca").offsetHeight === 0')) await click(b, '.salao-cartao[data-jogo="comilanca"]');
  }
  await until(b, 'document.querySelector("#jogo-comilanca").offsetHeight > 0 && !document.querySelector(".cml-privacidade-btn").hidden && !document.querySelector(".comilanca-girar").disabled', 300);
  await until(b, 'Boolean(document.querySelector("[data-entrar-sala]"))');
  if (PRINTS) for (const [w, h] of [[1366, 768], [1440, 960]]) { a.setSize(w, h); await wait(500); await print(a, `s6-${w}`); await cabe(a, `sozinho ${w}×${h}`); }
  if (errors.length) throw Error(errors.join('\n'));
  console.log('Paraguaios ao vivo ok');
  app.exit(0);
}).catch(e => { console.error(e); app.exit(1); });
