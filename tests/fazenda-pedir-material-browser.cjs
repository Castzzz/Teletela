// Falta material numa melhoria: "Pedir pros amigos" abre o Jornal com o pedido já preenchido e publica.
// Rodar: npm run teste:tela -- tests/fazenda-pedir-material-browser.cjs   (PRINTS=/pasta salva as telas)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-pedir-'));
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
const print = async (win, nome) => { if (process.env.PRINTS) { await wait(700); fs.writeFileSync(path.join(process.env.PRINTS, nome + '.png'), (await win.webContents.capturePage()).toPNG()); } };
const igual = (a, b, oque) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(`${oque}: veio ${JSON.stringify(a)}, era ${JSON.stringify(b)}`); };

app.whenReady().then(async () => {
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: 'pedir', offscreen: true, backgroundThrottling: false } });
  win.webContents.setAudioMuted(true);
  handleAppProtocol(win.webContents.session);
  const erros = [];
  win.webContents.on('console-message', ev => { if (ev.level === 'error') erros.push(ev.message); });
  // os materiais do servidor de teste vêm cheios: a tela recebe a tábua em falta
  let materiais = { tabua: 0, prego: 50, corda: 50 };
  backend.io.on('connection', s => s.use((p, next) => {
    if (p[0] === 'cassino' && typeof p[2] === 'function') { const cb = p[2]; p[2] = r => cb(r?.estado?.materiais ? { ...r, estado: { ...r.estado, materiais } } : r); }
    next();
  }));
  await win.loadURL(roomUrl(`http://127.0.0.1:${server.address().port}`));
  win.setSize(1921, 1080); await wait(100); win.setSize(1920, 1080); // sem isso a janela sem tela fica minúscula
  await until(win, 'Boolean(window.appState && document.querySelector("#channel-geral"))');
  await js(win, `document.querySelector('#input-profile-name').value='Ana';document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0`);
  await require('./conta-atividades.cjs')(win, 'Ana', { click, js, until });
  await click(win, '#atividades-open');
  await until(win, '!document.querySelector("#salao-jogos").hidden');
  await click(win, '.salao-cartao[data-jogo="cassino"]');
  await until(win, '!document.querySelector(".cassino-jogo").hidden && !document.querySelector(".cassino-teste").hidden');
  await win.webContents.insertCSS('.tut { display: none !important; } .catalogo-palco, .jornal-gaveta { animation: none !important; opacity: 1 !important; transform: none !important; }');
  await until(win, 'document.querySelector(".ck-compra")');
  await click(win, '[data-cena-aba="roca"]');
  await until(win, 'Boolean(document.querySelector(".faz-obj.obj-celeiro"))');
  const fecharMarco = () => js(win, 'if (!document.querySelector(".cassino-marco-modal").hidden) document.querySelector("[data-fechar-marco]").click(); void 0');
  const melhorias = async () => { await js(win, 'document.querySelector("[data-abrir-loja]").click(); void 0'); await wait(300); await js(win, 'document.querySelector(\'[data-loja-aba="melhorias"]\')?.click(); void 0'); await wait(300); };
  // Marco 1 ainda não tem pedido: o atalho leva pras trocas
  await fecharMarco(); await melhorias();
  igual(await js(win, 'document.querySelectorAll("[data-pedir-material]").length'), 0, 'pedido antes do Marco');
  await js(win, 'document.querySelector("[data-fechar-loja]")?.click(); void 0');
  await click(win, '[data-subir-marco-teste="1"]');
  await wait(500); await fecharMarco();
  await melhorias(); await print(win, 'pedir-loja');
  const onde = await js(win, `[...document.querySelectorAll('[data-pedir-material]')].map(b => b.dataset.pedirMaterial + ' ' + b.dataset.qtd + ' ' + b.textContent)`);
  console.log('botões', onde);
  if (!onde.length) throw Error('nenhum botão de pedir na loja');
  igual(onde.every(x => /^tabua [12] Pedir pros amigos/.test(x)), true, 'o que mais falta é a tábua');
  await click(win, '[data-pedir-material]');
  await until(win, '!document.querySelector(".cassino-jornal-modal").hidden && Boolean(document.querySelector("[data-pedido-form]"))');
  igual(await js(win, '[document.querySelector("[data-pedido-form] [name=item]").value, document.querySelector("[data-pedido-form] [name=qtd]").value]'), ['tabua', onde[0].split(' ')[1]], 'formulário preenchido');
  await print(win, 'pedir-jornal');
  await click(win, '[data-criar-pedido]');
  await until(win, '/Tábua/.test(document.querySelector(".catalogo-cupom.ativo")?.textContent || "")');
  await print(win, 'pedir-publicado');
  // No painel do cercado o mesmo botão leva pro Jornal, que já mostra o pedido aberto
  await js(win, 'document.querySelector(".catalogo-selo-fechar").click(); void 0'); await wait(200);
  await js(win, `(() => { const el = document.querySelector('.faz-obj[data-faz-tipo="galinheiro"]'); if (!el) throw new Error('sem galinheiro'); el.click(); })()`);
  await until(win, 'Boolean(document.querySelector(".cassino-painel-faz [data-pedir-material]"))');
  await print(win, 'pedir-painel');
  await click(win, '.cassino-painel-faz [data-pedir-material]');
  await until(win, '!document.querySelector(".cassino-jornal-modal").hidden && /Tábua/.test(document.querySelector(".catalogo-cupom.ativo")?.textContent || "")');
  // Aba e barra de amigos: o ganho novo (coins/h e F$/s) cabe no cartão
  await js(win, 'document.querySelector(".catalogo-selo-fechar").click(); void 0');
  for (const w of [1920, 1280]) {
    win.setSize(w, 1080); await wait(400);
    await click(win, '[data-cena-aba="amigos"]');
    await until(win, 'document.querySelectorAll(".cassino-amigo").length > 0');
    const r = await js(win, `[...document.querySelectorAll('.cassino-amigo')].map(c => ({ t: c.querySelector('.cassino-amigo-topo strong + span').textContent, i: c.querySelector('.cassino-amigo-info').textContent, corta: [...c.querySelectorAll('span, strong')].some(x => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline') }))`);
    if (w === 1920) console.log(r);
    if (!r.every(x => /coins\/h/.test(x.t) && /máquina/.test(x.i)) || !r.some(x => /F\$\/s/.test(x.t)) || r.some(x => x.corta)) throw Error('cartão de amigo em ' + w + ': ' + JSON.stringify(r));
    await print(win, 'amigos-' + w);
  }
  win.setSize(1920, 1080); await wait(300);
  await click(win, '[data-cena-aba="roca"]'); await wait(300);
  await js(win, 'document.querySelector(\'[data-friend-dock-toggle="abrir"], [data-friend-dock-toggle]\')?.click(); void 0'); await wait(500);
  await print(win, 'amigos-barra');
  if (erros.length) throw Error('Erros na interface: ' + erros.join(' | '));
  console.log('Pedir material ok');
  app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
