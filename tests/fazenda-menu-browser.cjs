// Menu do lado da fazenda: abre e fecha no botão, lembra a escolha, some visitando ou editando, e os botões dele
// fazem o mesmo que os da cena.
// Rodar: npm run teste:tela -- tests/fazenda-menu-browser.cjs   (PRINTS=/pasta salva as telas)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-menu-'));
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

app.whenReady().then(async () => {
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: 'menu', offscreen: true, backgroundThrottling: false } });
  win.webContents.setAudioMuted(true);
  handleAppProtocol(win.webContents.session);
  const erros = [], faltou = [];
  win.webContents.on('console-message', ev => { if (ev.level === 'error') erros.push(ev.message); });
  win.webContents.session.webRequest.onCompleted({ urls: ['*://*/*'] }, r => { if (r.statusCode === 404) faltou.push(r.url); });
  await win.loadURL(roomUrl(`http://127.0.0.1:${server.address().port}`));
  win.setSize(1921, 1080); await wait(100); win.setSize(1920, 1080); // sem isso a janela sem tela fica minúscula
  await until(win, 'Boolean(window.appState && document.querySelector("#channel-geral"))');
  await js(win, `document.querySelector('#input-profile-name').value='Ana';document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0`);
  await require('./conta-atividades.cjs')(win, 'Ana', { click, js, until });
  await click(win, '#atividades-open');
  await until(win, '!document.querySelector("#salao-jogos").hidden');
  await click(win, '.salao-cartao[data-jogo="cassino"]');
  await until(win, '!document.querySelector(".cassino-jogo").hidden && !document.querySelector(".cassino-teste").hidden');
  await win.webContents.insertCSS('.tut { display: none !important; }'); // o tutorial tem teste próprio e escurece os prints
  const exige = async (expr, msg) => { if (!await js(win, expr)) throw Error(msg); };
  const tamanho = async (w, h) => { win.setSize(w, h); await wait(500); };
  const larguraCena = () => js(win, `document.querySelector('.cassino-cena[data-cena="roca"]').clientWidth`);
  // nada do menu pode passar da largura dele nem ficar por cima do vizinho
  const cabe = async nome => {
    const r = await js(win, `(() => { const p = document.querySelector('.fz-painel'), q = p.getBoundingClientRect(), lado = document.querySelector('.cassino-lado'), palco = document.querySelector('.cassino-palco').getBoundingClientRect();
      const fora = [...p.querySelectorAll('button, .fz-saldo, .fz-linha, .fz-vaga')].filter(el => { const c = el.getBoundingClientRect(); return c.width && (c.right > q.right + 1 || c.left < q.left - 1); }).map(el => el.className + ':' + el.textContent.slice(0, 30));
      const botao = [...p.querySelectorAll('.cassino-botao')].filter(b => b.scrollWidth > b.clientWidth + 2).map(b => 'botão ' + b.textContent);
      return { vazio: !p.offsetWidth, fora: [...fora, ...botao], rola: lado.scrollWidth > lado.clientWidth + 1, cruza: innerWidth > 900 && palco.right > q.left, quebradas: [...p.querySelectorAll('img')].filter(i => i.complete && !i.naturalWidth).map(i => i.src) }; })()`);
    if (r.vazio) await print(win, nome + '-vazio');
    if (r.vazio || r.fora.length || r.rola || r.cruza || r.quebradas.length) throw Error(nome + ': ' + JSON.stringify(r));
    await print(win, nome);
  };
  await until(win, 'document.querySelector(".ck-compra .ck-qtd-tem, .ck-compra")');
  await click(win, '[data-cena-aba="roca"]');
  await until(win, 'Boolean(document.querySelector(".faz-obj.obj-celeiro"))');
  await wait(400);
  // começa em tela cheia, como sempre foi
  await exige('document.querySelector(".fz-painel").hidden && !document.querySelector(".faz-hud-bl").hidden && !document.querySelector(".faz-hud-tl").hidden', 'O menu deveria começar fechado');
  const cheia = await larguraCena();
  await click(win, '[data-faz-lado]');
  await until(win, '!document.querySelector(".fz-painel").hidden && Boolean(document.querySelector(".fz-producao li"))');
  await wait(300);
  if (!(await larguraCena() < cheia - 250)) throw Error('A fazenda não abriu espaço pro menu');
  await exige('document.querySelector(".faz-hud-bl").hidden && document.querySelector(".faz-hud-tl").hidden && Boolean(document.querySelector(".fz-marco").children.length)', 'Estoque e Marco deveriam ir pro menu');
  await cabe('1-comeco');
  // plantar e colher pelo menu
  await click(win, '.fz-producao [data-roca="plantar"]');
  await until(win, '!document.querySelector(".cassino-sementes").hidden');
  await click(win, '.cassino-sementes [data-semente]');
  await until(win, '!document.querySelector(\'.fz-producao [data-roca="plantar"]\')');
  await click(win, '[data-pular="3600000"]');
  await until(win, 'Boolean(document.querySelector(\'.fz-producao [data-roca="colher"]\')) && Boolean(document.querySelector(\'.fz-placa [data-roca="colher"]\'))');
  await click(win, '.fz-placa [data-roca="colher"]');
  await until(win, 'Boolean(document.querySelector(\'.fz-vaga[data-faz-estoque="colheita"]\'))');
  // o estoque abre na aba certa
  await click(win, '.fz-grupo-cab[data-faz-estoque="materiais"]');
  await until(win, 'document.querySelector(\'[data-celeiro-aba="materiais"]\')?.getAttribute("aria-selected") === "true"');
  await click(win, '[data-fechar-painel-faz]');
  // a cena não recomeça a cada segundo
  await js(win, 'window.__gente = document.querySelector(".fz-gente"); void 0'); await wait(2300);
  await exige('window.__gente.isConnected', 'O boneco da cena foi recriado');
  // editando a fazenda o menu sai e depois volta; no cassino não sobra nada dele
  await click(win, '.cassino-editar-faz'); await exige('document.querySelector(".fz-painel").hidden', 'O menu ficou aberto no Editar');
  await click(win, '[data-faz-cancelar]'); await until(win, '!document.querySelector(".fz-painel").hidden');
  await click(win, '[data-cena-aba="cassino"]'); await exige('document.querySelector(".fz-painel").hidden && document.querySelector(".cassino-lado-faz").hidden && !document.querySelector(".ck-painel").hidden', 'O menu da fazenda apareceu no cassino');
  await click(win, '[data-cena-aba="roca"]'); await until(win, '!document.querySelector(".fz-painel").hidden');
  // fazenda completa, nos tamanhos e nos temas
  await click(win, '.cassino-maximizar');
  await until(win, 'Boolean(document.querySelector(".faz-obj.obj-cozinha")) && !document.querySelector(".cassino-marco-modal").hidden');
  await print(win, '2-marco');
  await click(win, '[data-fechar-marco]');
  for (const [w, h] of [[1920, 1080], [1576, 810], [1280, 720], [2560, 1440]]) { await tamanho(w, h); await cabe(`2-cheia-${w}`); }
  // no celular o menu vai pra baixo da fazenda
  await tamanho(390, 844);
  await js(win, 'document.body.dataset.mobileView = "sala"; void 0'); await wait(500); // a tela onde o jogo abre no celular
  await cabe('2-cheia-390');
  await js(win, 'document.querySelector(".fz-painel").scrollIntoView(); void 0'); await print(win, '2-cheia-390-menu');
  await tamanho(1920, 1080);
  await js(win, 'document.querySelector(".cassino-lado").scrollTop = 900; void 0'); await print(win, '3-fim');
  await js(win, 'document.querySelector(".cassino-lado").scrollTop = 0; void 0');
  for (const tema of ['claro', 'preto']) { await js(win, `document.documentElement.dataset.theme = '${tema}'; void 0`); await cabe('4-' + tema); }
  await js(win, 'delete document.documentElement.dataset.theme; document.documentElement.dataset.vidro = ""; void 0'); await cabe('4-vidro');
  await js(win, 'delete document.documentElement.dataset.vidro; void 0');
  // produzir pelo menu, com uma fábrica parada: abre a janela dela
  await click(win, '.fz-producao .fz-abre[data-abrir-construcao="padaria"]');
  await until(win, '!document.querySelector(".cassino-painel-faz").hidden');
  await click(win, '[data-fechar-painel-faz]');
  await click(win, '[data-cena-aba="cassino"]'); await wait(400);
  // o número das máquinas aparece inteiro, mesmo com aviso comprido do lado
  await js(win, `document.querySelectorAll('.ck-compra small .cassino-fama, .ck-compra-nome > small').forEach((s, i) => { if (i === 1) s.append(' · 1 mesa sem lugar'); }); void 0`);
  await exige('[...document.querySelectorAll(".ck-compra .ck-qtd-tem")].every(q => { const n = q.closest(".ck-compra-nome").getBoundingClientRect(), c = q.getBoundingClientRect(); return c.width && c.right <= n.right + 1; })', 'Número da máquina cortado');
  await print(win, '5-cassino');
  await tamanho(1576, 810); await print(win, '5-cassino-1576'); await tamanho(1920, 1080);
  // fecha e fica fechado
  await click(win, '[data-cena-aba="roca"]'); await click(win, '[data-faz-lado]');
  await until(win, 'document.querySelector(".fz-painel").hidden && !document.querySelector(".faz-hud-bl").hidden');
  await wait(300);
  if (await larguraCena() < cheia - 2) throw Error('A fazenda não voltou pra tela cheia');
  await exige('localStorage.getItem("teletela-fazenda-menu") === "0"', 'A escolha não ficou guardada');
  if (faltou.length) throw Error('Arquivos que não existem: ' + [...new Set(faltou)].join(', '));
  if (erros.length) throw Error('Erros na interface: ' + erros.join(' | '));
  console.log('Menu da fazenda ok');
  app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
