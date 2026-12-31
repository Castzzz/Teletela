// Despenseiro: fora do jogo por enquanto (não aparece no celeiro nem na Loja). Ligado só aqui: contratar na Loja, limite por item no celeiro, venda do excesso e coleta junto com o cofre.
// Rodar: npm run teste:tela -- tests/despenseiro-browser.cjs   (PRINTS=/pasta salva as telas)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-despenseiro-'));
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
  const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: 'despenseiro', offscreen: true, backgroundThrottling: false } });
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
  await win.webContents.insertCSS('.tut { display: none !important; } .cassino-painel-faz { animation: none !important; }');
  // Primeiro plantio vira uma fazenda do Marco 3 (as regras são o mesmo módulo do servidor)
  const R = await import('../public/cassino-regras.js'), plantar = R.acoes.plantar;
  R.acoes.plantar = (e, ...resto) => {
    R.acoes.plantar = plantar;
    e.marcoMax = 3; e.fichas = 60000; e.vales = 5; e.niveis.despensa = 7; e.niveis.fazendeiro = 1; e.niveis.tratador = 1;
    Object.assign(e.despensa, { ovo: 230, mel: 170, racao: 90, pao: 12, farinha: 20 });
    return plantar(e, ...resto);
  };
  await click(win, '[data-cena-aba="roca"]');
  await until(win, 'Boolean(document.querySelector(".faz-obj.obj-celeiro"))');
  await click(win, '[data-faz-lado]'); await until(win, 'Boolean(document.querySelector(".fz-producao [data-roca=plantar]"))');
  await click(win, '.fz-producao [data-roca="plantar"]'); await until(win, '!document.querySelector(".cassino-sementes").hidden');
  await click(win, '.cassino-sementes [data-semente]');
  const fecharMarco = () => js(win, 'if (!document.querySelector(".cassino-marco-modal").hidden) document.querySelector("[data-fechar-marco]").click(); void 0');
  await wait(800); await fecharMarco();
  // Celeiro → Despensa: sem o Despenseiro, o convite leva pra Loja
  await click(win, '.faz-hud-bl [data-faz-estoque]').catch(() => {}); await wait(300);
  const abrirDespensa = async () => {
    if (await js(win, 'document.querySelector(".cassino-painel-faz").hidden')) await click(win, '[data-faz-estoque]');
    await until(win, 'Boolean(document.querySelector("[data-celeiro-aba=despensa]"))'); await click(win, '[data-celeiro-aba="despensa"]'); await wait(200);
  };
  await abrirDespensa();
  assert.equal(await js(win, 'Boolean(document.querySelector(".desp-caixa"))'), false, 'fora do celeiro'); await print(win, 'desp-0-sem');
  await click(win, '[data-abrir-loja]'); await until(win, 'Boolean(document.querySelector(".cassino-loja-abas [data-loja-aba=melhorias]"))');
  await click(win, '.cassino-loja-abas [data-loja-aba="melhorias"]'); await until(win, 'Boolean(document.querySelector("[data-tipo=melhoria][data-id=tratador], [data-tipo=melhoria][data-id=celeiro]"))');
  assert.equal(await js(win, 'Boolean(document.querySelector("[data-id=despenseiro]"))'), false, 'fora da Loja'); await print(win, 'desp-0-loja');
  await js(win, 'document.querySelector("[data-fechar-loja]")?.click();void 0'); await wait(300);
  // Liga dos dois lados, pra ele continuar testado
  R.LIGADO.despenseiro = true; await js(win, 'import("./cassino-regras.js").then(r => { r.LIGADO.despenseiro = true; })');
  await abrirDespensa();
  assert.match(await js(win, 'document.querySelector(".desp-caixa").textContent'), /ele vende o resto sozinho/);
  await click(win, '.desp-caixa [data-marco-atalho]');
  await until(win, 'Boolean(document.querySelector("[data-tipo=melhoria][data-id=despenseiro]"))'); await wait(400);
  await js(win, 'document.querySelector("[data-tipo=melhoria][data-id=despenseiro]").scrollIntoView({ block: "center" });void 0'); await print(win, 'desp-1-loja');
  await click(win, '[data-tipo="melhoria"][data-id="despenseiro"]');
  await until(win, 'Boolean(document.querySelector(".faz-despenseiro"))'); await wait(400); await fecharMarco();
  await js(win, 'document.querySelector("[data-fechar-loja]")?.click();void 0'); await wait(300);
  await abrirDespensa();
  const linha = item => `[...document.querySelectorAll('.desp-lista li')].find(l => l.querySelector('[data-limite-despensa=${item}]'))`;
  assert.match(await js(win, `${linha('ovo')}.textContent`), /tem 230.*sem limite/);
  // − a partir de "sem limite": 300, 150, 80
  for (const ate of [300, 150, 80]) { await js(win, `${linha('ovo')}.querySelector('button').click()`); await until(win, `/até ${ate}/.test(${linha('ovo')}.textContent)`); }
  assert.match(await js(win, `${linha('ovo')}.textContent`), /tem 80/);
  assert.match(await js(win, 'document.querySelector(".desp-caixa").textContent'), /Já vendeu 150 \(\+900 coins\)/);
  assert.match(await js(win, 'document.querySelector(".cassino-cofre-valor").textContent'), /^90\d$/, 'o cofre mostra a venda');
  const cabe = '!document.querySelector(".cassino-painel-faz").hidden && [...document.querySelectorAll(".desp-caixa, .desp-lista li")].every(x => x.scrollWidth <= x.clientWidth + 1)';
  assert.ok(await js(win, cabe), 'os limites cabem no painel'); await print(win, 'desp-2-limites');
  await js(win, 'document.documentElement.dataset.theme = "claro";void 0'); win.setSize(1100, 760); await wait(500);
  assert.ok(await js(win, cabe), 'cabem em 1100'); await print(win, 'desp-3-claro');
  await click(win, '.cassino-coletar'); await until(win, '/^\\d$/.test(document.querySelector(".cassino-cofre-valor").textContent)');
  // Cartão do Ministro: curto, quase da altura do Fazendeiro ao lado, antes e depois de contratar
  win.setSize(1920, 1080); await js(win, 'document.documentElement.dataset.theme = "escuro";void 0');
  const cartaoMin = '[...document.querySelectorAll(".loja-cartao")].find(c => c.querySelector("[data-contratar-ministro]"))';
  for (const [tema, w, h, quando] of [['escuro', 1920, 1080, 'livre'], ['escuro', 1920, 1080, 'contratado'], ['claro', 1366, 768, 'contratado']]) {
    await js(win, `document.documentElement.dataset.theme = "${tema}";void 0`); win.setSize(w, h); await wait(300);
    await click(win, '[data-abrir-loja]'); await wait(200); await click(win, '.cassino-loja-abas [data-loja-aba="melhorias"]'); await until(win, `Boolean(${cartaoMin})`);
    if (quando === 'contratado' && await js(win, `/3\\.500/.test(${cartaoMin}.textContent)`)) { await js(win, `${cartaoMin}.querySelector('[data-contratar-ministro]').click()`); await until(win, `/Contratado/.test(${cartaoMin}.textContent)`); }
    const m = await js(win, `(() => { const c = ${cartaoMin}, i = c.querySelector('.loja-info'), f = [...document.querySelectorAll('.loja-cartao')].find(x => x !== c && /Fazendeiro/.test(x.textContent)); return { ministro: i.scrollHeight, largo: i.scrollWidth - i.clientWidth, altura: c.offsetHeight, fazendeiro: f?.offsetHeight, dirs: c.querySelectorAll('.ministro-dir-btn').length }; })()`);
    console.log('ministro', tema, quando, JSON.stringify(m)); await print(win, `min-${tema}-${quando}`);
    assert.ok(m.largo <= 1 && m.altura <= 330 && m.dirs === 2, JSON.stringify(m));
    await js(win, 'document.querySelector("[data-fechar-loja]")?.click();void 0'); await wait(200);
  }
  assert.deepEqual(erros, []);
  console.log('Despenseiro ok');
  app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
