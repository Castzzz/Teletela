// Jornal da fazenda cheio: nas quatro abas nenhum botão pode espremer o texto do lado nem passar da página.
// Rodar: npm run teste:tela -- tests/fazenda-jornal-browser.cjs   (PRINTS=/pasta salva as telas)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-jornal-'));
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
  const win = new BrowserWindow({ width: 1920, height: 1080, show: false, webPreferences: { partition: 'jornal', offscreen: true, backgroundThrottling: false } });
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
  await until(win, 'document.querySelector(".ck-compra")');
  await click(win, '[data-cena-aba="roca"]');
  await until(win, 'Boolean(document.querySelector(".faz-obj.obj-celeiro"))');
  await click(win, '.cassino-maximizar');
  await until(win, '!document.querySelector(".cassino-marco-modal").hidden');
  await click(win, '[data-fechar-marco]');
  // o resto da turma: entra na resposta do servidor de verdade
  const R = await import('../public/cassino-regras.js');
  const gente = [['kinGG', 'k1'], ['neves', 'k2'], ['Nome Bem Comprido Mesmo', 'k3']].map(([nome, chave]) => ({ nome, chave })), t = Date.now();
  const cheio = j => ({ ...j,
    mural: [[0, true, 2], [1, false, 0], [2, false, 1], [0, false, 12], [1, true, 3]].map(([g, aplaudi, aplausos], i) => ({ ...gente[g], id: 900 + i, texto: i % 2 ? 'alcançou o Marco 2 · Sítio!' : 'completou a Obra da Cooperativa nível 3', em: t - (i + 1) * 3600000, aplausos, aplaudi, ehEu: false }))
      .concat({ nome: 'Ana', chave: 'eu', id: 950, texto: 'alcançou o Marco 2 · Sítio!', em: t, aplausos: 1, aplaudi: false, ehEu: true }),
    ofertas: gente.map((g, i) => ({ ...g, item: 'trigo', qtd: 5, preco: 1200, vaga: i, destaque: i === 0, em: t, esgotado: i === 2, compradoPor: 'neves' })),
    trocas: gente.slice(0, 2).map((g, i) => ({ ...g, id: 70 + i, da: { item: 'trigo', qtd: 2 }, quer: { item: 'milho', qtd: 2 }, em: t })),
    ajudas: [{ ...gente[0], tipo: 'caixa', i: 0, item: 'trigo', qtd: 3, paga: 900, em: t }, { ...gente[1], tipo: 'arvore', i: 1, arvore: Object.keys(R.ARVORES)[0], em: t }],
    pedidos: { ...j.pedidos, lista: gente.slice(0, 2).map((g, i) => ({ ...g, id: 80 + i, item: 'trigo', qtd: 5, recebido: 1, falta: 4, venceEm: t + 3600000, ehEu: false, doadores: [] })) } });
  for (const s of backend.io.sockets.sockets.values()) s.use((p, next) => {
    if (p[0] === 'cassino' && p[1]?.acao === 'jornal') { const cb = p[2]; p[2] = r => cb({ ...r, jornal: cheio(r.jornal) }); }
    next();
  });
  await js(win, 'document.querySelector("[data-abrir-jornal]")?.click(); if (document.querySelector(".cassino-jornal-modal").hidden) document.querySelector("[data-faz-lado]")?.click(); void 0');
  if (await js(win, 'document.querySelector(".cassino-jornal-modal").hidden')) { await wait(400); await js(win, '(document.querySelector("[data-abrir-jornal]") || document.querySelector(".cassino-jornal-badge").closest("button")).click(); void 0'); }
  await until(win, '!document.querySelector(".cassino-jornal-modal").hidden');
  await win.webContents.insertCSS(".catalogo-palco { animation: none !important; opacity: 1 !important; transform: none !important; }"); // sem monitor a entrada não anda
  const ruins = [];
  for (const [w, h] of [[1920, 1080], [1280, 720], [390, 844]]) {
    win.setSize(w, h); await js(win, 'document.body.dataset.mobileView = "sala"; void 0'); await wait(500);
    for (const aba of ['mercado', 'ajudas', 'vila', 'medalhas']) {
      await click(win, `[data-jornal-aba="${aba}"]`); await wait(250);
      const r = await js(win, `(() => { const c = document.querySelector('.cassino-jornal-caixa'), q = c.getBoundingClientRect(), nome = el => el.className + ': ' + el.textContent.trim().slice(0, 40);
        const visto = [...c.querySelectorAll('button, .catalogo-etiqueta, li')].filter(el => el.offsetWidth && !el.matches('.catalogo-selo-fechar')); // o X fica pra fora de propósito
        const fora = visto.filter(el => { const b = el.getBoundingClientRect(); return b.right > q.right + 1 || b.left < q.left - 1; }).map(nome);
        const espremido = [...c.querySelectorAll('.vila-mural-txt, .jornal-info')].filter(el => el.offsetParent && el.offsetWidth < Math.min(90, el.parentElement.offsetWidth * .35)).map(el => el.offsetWidth + 'px ' + nome(el));
        const [esq, dir] = ['esq', 'dir'].map(l => c.querySelector('[data-pag="' + l + '"]').getBoundingClientRect());
        if (esq.left === dir.left && [...c.querySelectorAll('[data-pag="esq"] > *')].some(el => el.getBoundingClientRect().bottom > dir.top)) espremido.push('páginas uma por cima da outra');
        for (const m of c.querySelectorAll('.faz-conq-card')) if (m.querySelector('.jornal-info').getBoundingClientRect().left - m.querySelector('.faz-conq-pedestal').getBoundingClientRect().right > 24) { espremido.push('título longe do troféu'); break; }
        return { fora, espremido, notas: c.querySelectorAll('.vila-mural-item').length }; })()`);
      if (r.fora.length || r.espremido.length || (aba === 'vila' && r.notas < 6)) { await print(win, `jornal-${aba}-${w}-ERRO`); ruins.push(`${aba} em ${w}: ${JSON.stringify(r)}`); }
      if (aba === 'vila') await js(win, 'document.querySelector(".vila-mural-lista").scrollIntoView({ block: "center" }); void 0');
      await print(win, `jornal-${aba}-${w}`);
    }
  }
  if (ruins.length) throw Error(ruins.join('\n'));
  if (erros.length) throw Error('Erros na interface: ' + erros.join(' | '));
  console.log('Jornal da fazenda ok');
  app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
