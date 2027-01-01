// As Atividades no celular: nada sobra pros lados, as mesas cabem sem rolar, a pinça mexe só no zoom e o
// "voltar" do Android desfaz um passo por vez. Rodar: npm run teste:tela -- tests/celular-jogos-browser.cjs
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-celular-'));
app.setPath('userData', profile);
process.env.TELINHA_DATA_DIR = path.join(profile, 'servidor');
process.env.TELINHA_CASSINO_TESTE = '1';
const errosPagina = [];
let onde = 'começo';
const wait = ms => new Promise(r => setTimeout(r, ms));
const js = (w, s) => w.webContents.executeJavaScript(s, true);
const until = async (w, e, v = 160) => { for (let i = 0; i < v; i++) { if (await js(w, e)) return; await wait(50); } throw Error('não chegou: ' + e); };
const click = (w, s) => js(w, `(()=>{const el=document.querySelector(${JSON.stringify(s)});if(!el)throw Error('ausente '+${JSON.stringify(s)});el.click()})()`);

app.whenReady().then(async () => {
  const { startServer } = await import('../server/server.js');
  const server = await startServer(0, '127.0.0.1');
  handleAppProtocol();
  const w = new BrowserWindow({ width: 390, height: 844, show: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  const erros = errosPagina, dbg = w.webContents.debugger;
  w.webContents.on('console-message', ev => { if (ev.level === 'error') erros.push(ev.message); });
  await w.loadURL(roomUrl(`http://127.0.0.1:${server.address().port}`));
  dbg.attach('1.3');
  const tela = async (width, height, celular = true) => {
    w.setSize(width, height);
    await dbg.sendCommand('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: celular, screenWidth: width, screenHeight: height });
    await dbg.sendCommand('Emulation.setTouchEmulationEnabled', { enabled: celular, maxTouchPoints: celular ? 5 : 1 });
    await wait(300);
  };
  const pinca = async (x, y, de, ate) => {
    for (let k = 0; k <= 10; k++) {
      const d = de + (ate - de) * k / 10;
      await dbg.sendCommand('Input.dispatchTouchEvent', { type: k ? 'touchMove' : 'touchStart', touchPoints: [{ x: x - d / 2, y, id: 0 }, { x: x + d / 2, y, id: 1 }] });
      await wait(16);
    }
    await dbg.sendCommand('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await wait(250);
  };
  const passo = nome => { onde = nome; };
  const voltar = () => js(w, 'window.teletelaMobileBack()');
  const abrir = async jogo => {
    await js(w, `(()=>{const v=document.querySelector('#voltar-salao');if(v.checkVisibility())v.click()})()`);
    await click(w, `.salao-cartao[data-jogo="${jogo}"]`);
    await until(w, `document.querySelector('#mesa-21').dataset.jogo===${JSON.stringify(jogo)}`);
    await wait(250);
  };
  const medir = () => js(w, `(()=>{const m=document.querySelector('#mesa-21');return{larg:m.scrollWidth-m.clientWidth,alt:m.scrollHeight-m.clientHeight}})()`);

  await tela(390, 844);
  await until(w, 'Boolean(window.appState && document.querySelector("#channel-geral"))');
  await js(w, `document.querySelector('#input-profile-name').value='Cast';document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0`);
  await require('./conta-atividades.cjs')(w, 'Cast', { click, js, until });
  await click(w, '#channel-geral .channel-row');
  await until(w, 'appState.currentChannelId==="geral"');
  await click(w, '#btn-atividades');
  await until(w, '!document.querySelector("#salao-jogos").hidden');

  for (const [width, height] of [[390, 844], [360, 740], [411, 890], [430, 932]]) {
    await tela(width, height);
    for (const jogo of ['21', 'poker', 'roleta', 'dados', 'bacara', 'cavalos', 'aviaozinho', 'cassino']) {
      await abrir(jogo);
      const m = await medir();
      assert.ok(m.larg <= 0 && m.alt <= 1, `${jogo} cabe em ${width}×${height}: ${JSON.stringify(m)}`);
    }
    for (const jogo of ['comilanca', 'portais', 'xadrez']) { await abrir(jogo); assert.ok((await medir()).larg <= 0, `${jogo} não rola de lado em ${width}`); }
    // em celular alto os enfeites do PC já espremeram a grade dos caça-níqueis
    for (const [jogo, caixa] of [['comilanca', '.comilanca-caixa'], ['portais', '.portais-caixa']]) {
      await abrir(jogo);
      const l = await js(w, `document.querySelector('${caixa}').getBoundingClientRect().width`);
      assert.ok(l >= width * .9, `${jogo} usa a largura toda em ${width}×${height}: ${l}`);
    }
  }
  await tela(844, 390);
  for (const jogo of ['21', 'poker', 'roleta', 'dados', 'bacara', 'cavalos', 'aviaozinho', 'comilanca', 'portais', 'xadrez', 'cassino']) {
    await abrir(jogo);
    assert.ok((await medir()).larg <= 0, `${jogo} não rola de lado com o celular deitado`);
  }
  await tela(390, 844);

  // roleta em pé: os 37 números com tamanho de dedo
  await abrir('roleta');
  const casas = await js(w, `[...document.querySelectorAll('.casa-roleta:not(.fora)')].map(b=>{const r=b.getBoundingClientRect();return[r.width,r.height]})`);
  assert.ok(casas.length >= 37 && casas.every(([l, a]) => l >= 44 && a >= 28), 'casa da roleta pequena demais');

  await abrir('cassino');
  await js(w, `document.querySelectorAll('.tut button').forEach(b=>{if(/Já sei/.test(b.textContent))b.click()})`);
  const abas = await js(w, `[...document.querySelectorAll('.hud-mundos>button')].map(b=>{const r=b.getBoundingClientRect();return[r.height,innerHeight-r.bottom,r.right]})`);
  assert.equal(abas.length, 4);
  assert.ok(abas.every(([alt, pe, dir]) => alt >= 44 && pe >= 0 && pe < 40 && dir <= 390), 'abas do cassino embaixo: ' + JSON.stringify(abas));

  passo('fazenda');
  // fazenda: canteiro do tamanho do dedo, e dois dedos dão zoom sem abrir nada
  await click(w, '[data-cena-aba="roca"]');
  await wait(500);
  const escala = () => js(w, `new DOMMatrix(getComputedStyle(document.querySelector('.cassino-fazenda')).transform).a`);
  const canteiro = await js(w, `document.querySelector('.faz-canteiro').getBoundingClientRect().width`);
  assert.ok(canteiro >= 38, 'canteiro com ' + canteiro + ' px');
  passo('pinça');
  const antes = await escala();
  await pinca(195, 450, 200, 80);
  assert.ok(await escala() < antes * .7, 'pinça afasta a fazenda');
  assert.ok(await js(w, `document.querySelector('.cassino-sementes').hidden && document.querySelector('.cassino-painel-faz').hidden`), 'a pinça não toca em nada');

  passo('celeiro');
  // a folha do celeiro fica no pé da tela, inteira à vista
  await click(w, '.obj-celeiro');
  await wait(400);
  const folha = await js(w, `(()=>{const r=document.querySelector('.cassino-painel-faz').getBoundingClientRect();return[r.left,r.right,Math.round(innerHeight-r.bottom),r.top]})()`);
  assert.ok(folha[0] >= 0 && folha[1] <= 390 && folha[2] === 0 && folha[3] > 200, 'folha do celeiro: ' + JSON.stringify(folha));

  // voltar: folha → caderninho → loja → fora do cassino → fora das Atividades
  const noCassino = () => js(w, `!document.querySelector('#jogo-cassino').hidden`);
  await voltar();
  assert.ok(await js(w, `document.querySelector('.cassino-painel-faz').hidden`) && await noCassino());
  await click(w, '.cassino-caderninho');
  await voltar();
  assert.ok(await js(w, `document.querySelector('.tut-caderno').hidden`) && await noCassino(), 'voltar fecha só o caderninho');
  await click(w, '[data-cena-aba="cassino"]'); // a árvore fica na loja do cassino
  await wait(200);
  await click(w, '[data-abrir-loja]');
  await wait(200);
  assert.ok(await js(w, `document.querySelector('.cassino-loja-caixa').getBoundingClientRect().top>=0 && document.querySelector('.cassino-loja-abas').getBoundingClientRect().height<80`), 'loja inteira, com as abas numa fileira');

  passo('árvore');
  // árvore das estrelas: o ponto entre os dedos fica parado
  await js(w, `[...document.querySelectorAll('.cassino-loja-abas button')].at(-1).click()`);
  await wait(300);
  const ponto = () => js(w, `(()=>{const b=document.querySelector('.arv-mapa').getBoundingClientRect();return[(195-b.x)/b.width,(420-b.y)/b.height,b.width]})()`);
  const a = await ponto();
  await pinca(195, 420, 80, 130);
  const d = await ponto();
  assert.ok(d[2] > a[2] * 1.2 && Math.abs(a[0] - d[0]) < .02 && Math.abs(a[1] - d[1]) < .02, 'pinça da árvore: ' + JSON.stringify([a, d]));
  await voltar();
  assert.ok(await js(w, `document.querySelector('.cassino-loja-modal').hidden`) && await noCassino());
  await voltar();
  assert.ok(!(await noCassino()), 'sem nada aberto, voltar sai do cassino');

  // menu "⋯"
  await click(w, '#mais-21');
  assert.ok(await js(w, `document.querySelector('#menu-21').open && document.querySelectorAll('.menu-21-item').length>=6`));
  await voltar();
  assert.ok(await js(w, `!document.querySelector('#menu-21').open`));

  // no PC nada disso aparece
  await tela(1920, 1080, false);
  await abrir('roleta');
  assert.ok(await js(w, `!document.querySelector('#mais-21').checkVisibility() && !document.querySelector('#mic-21').checkVisibility()`), 'botões do celular somem no PC');
  const pano = await js(w, `(()=>{const r=document.querySelector('.pano-roleta').getBoundingClientRect();return r.width>r.height})()`);
  assert.ok(pano, 'no PC o pano da roleta continua deitado');

  assert.deepEqual(erros, []);
  console.log('celular-jogos OK');
  app.exit(0);
}).catch(e => { console.error('parou em: ' + onde, errosPagina.join('\n'), e); app.exit(1); });
