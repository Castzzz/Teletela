// Estações e decorações da fazenda: cada estação usa a arte dela, sem filtro de cor, e nada fica sem imagem.
// Rodar: npm run teste:tela -- tests/fazenda-estacoes-browser.cjs   (PRINTS=/pasta salva as telas)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-estacoes-'));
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
  const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: 'estacoes', offscreen: true, backgroundThrottling: false } });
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
  // compra pela loja, como todo mundo, e fecha
  const naLoja = async (...alvos) => {
    await click(win, '.cassino-cena[data-cena="roca"] [data-abrir-loja]');
    await click(win, '[data-loja-aba="decoracao_faz"]');
    for (const [clicar, pronto] of alvos) { await until(win, `Boolean(document.querySelector('${clicar}.pode'))`); await click(win, clicar); await until(win, pronto); }
    await click(win, '[data-fechar-loja]');
  };
  const estacao = est => naLoja([`[data-tema-faz="${est}"]`, `document.querySelector('.cassino-cena[data-cena="roca"]').dataset.estacao === '${est}'`]);
  await click(win, '[data-cena-aba="roca"]');
  await until(win, 'Boolean(document.querySelector(".faz-obj.obj-celeiro"))');
  // confere uma estação: arte certa, nenhuma imagem quebrada e nenhum filtro girando a cor
  const conferir = async (est, tela) => {
    await until(win, `document.querySelector('.cassino-cena[data-cena="roca"]').dataset.estacao === '${est}'`);
    await wait(500);
    const r = await js(win, `(() => {
      const cena = document.querySelector('.cassino-cena[data-cena="roca"]'), clima = cena.querySelector('.cassino-fazenda-clima');
      const f = s => getComputedStyle(cena.querySelector(s)).filter;
      return { quebradas: [...cena.querySelectorAll('img')].filter(i => i.complete && !i.naturalWidth).map(i => i.src),
        filtro: getComputedStyle(cena, '::before').filter + f('.cassino-fazenda-fundo') + f('.faz-tile.chao'),
        terra: getComputedStyle(cena.querySelector('.faz-tile.chao')).backgroundImage, celeiro: cena.querySelector('.obj-celeiro img').src,
        clima: clima ? clima.clientWidth === cena.clientWidth && clima.clientHeight === cena.clientHeight : null };
    })()`);
    if (r.quebradas.length) throw Error(est + ' com imagem quebrada: ' + r.quebradas);
    if (/hue-rotate/.test(r.filtro)) throw Error(est + ' voltou a usar filtro de cor');
    if (est !== 'primavera' && !r.terra.includes('campo-' + est)) throw Error(est + ' sem a terra dela: ' + r.terra);
    if (r.celeiro.includes('-neve') !== (est === 'inverno')) throw Error(est + ': celeiro errado ' + r.celeiro);
    if (r.clima !== (est === 'outono' || est === 'inverno' ? true : null)) throw Error(est + ': o clima não cobre a cena ' + r.clima);
    await print(win, tela + '-' + est);
  };
  await win.webContents.insertCSS('.cassino-teste { opacity: 0 !important; }'); // o painel de teste tapa a cena nos prints
  for (let i = 0; i < 2; i++) await click(win, '[data-zoom-faz="-0.2"]');
  await conferir('primavera', '1');
  await click(win, '[data-injetar-teste="coins"]');
  await naLoja(...['fogueira', 'banco', 'poco', 'flores', 'espantalho', 'barris', 'cerejeira', 'chafariz'].map(id => [`[data-decor-faz="${id}"]`, `Boolean(document.querySelector('.faz-obj.obj-decor_${id}'))`]));
  for (const est of ['verao', 'outono', 'inverno', 'primavera']) { await estacao(est); await conferir(est, '2'); }
  await click(win, '.cassino-maximizar');
  await until(win, 'Boolean(document.querySelector(".faz-obj.obj-cozinha"))');
  await until(win, '!document.querySelector(".cassino-marco-modal").hidden');
  await click(win, '[data-fechar-marco]');
  for (const est of ['inverno', 'outono', 'verao']) { await estacao(est); await conferir(est, '3'); }
  await click(win, '.cassino-cena[data-cena="roca"] [data-abrir-loja]');
  await click(win, '[data-loja-aba="decoracao_faz"]');
  await until(win, 'document.querySelectorAll("img.vitrine-estacao").length === 4');
  await wait(300);
  if (await js(win, '[...document.querySelectorAll(".cassino-loja-lista img")].some(i => !i.naturalWidth)')) throw Error('Loja com imagem quebrada');
  await print(win, '4-loja');
  if (faltou.length) throw Error('Arquivos que não existem: ' + [...new Set(faltou)].join(', '));
  if (erros.length) throw Error('Erros na interface: ' + erros.join(' | '));
  console.log('Estações ok');
  app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
