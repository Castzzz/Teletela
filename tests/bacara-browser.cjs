// Bacará de ponta a ponta: três contas na mesma call apostam, veem as mesmas cartas e recebem; a
// missão do dia anda e a ficha de 500 mil aparece. Rodar: npm run teste:tela -- tests/bacara-browser.cjs
// Com PRINTS=/alguma/pasta, salva prints.
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio'); // o som do teste não sai na caixa
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const profile = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'teletela-bacara-ui-'));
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
  const { jogarMao, pagaCasa, pontos } = await import('../public/bacara-regras.js');
  const R = await import('../public/cassino-regras.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  async function open(name, largura = 1920, altura = 1080) {
    const win = new BrowserWindow({ width: largura, height: altura, show: false, webPreferences: { partition: `bacara-${name}`, offscreen: true, backgroundThrottling: false } });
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

  // As casas são meias-elipses uma em cima da outra: o clique no nome, nas pontas e em cada lugar
  // tem que cair na faixa que a pessoa está vendo.
  const cliqueCerto = async win => {
    const errados = await js(win, `(() => {
      const r = document.querySelector('.arcos-bacara').getBoundingClientRect(), errados = [];
      const em = (rx, ry, graus) => { const a = graus * Math.PI / 180; return document.elementFromPoint(r.left + r.width / 2 * (1 + rx * Math.sin(a)), r.top + r.height * ry * Math.cos(a))?.closest('[data-alvo]')?.dataset.alvo; };
      for (const g of [-80, -60, -30, 0, 30, 60, 80]) {
        if (em(.93, .86, g) !== 'jogador') errados.push('jogador ' + g + ' → ' + em(.93, .86, g));
        if (em(.78, .575, g) !== 'banca') errados.push('banca ' + g + ' → ' + em(.78, .575, g));
      }
      for (const [alvo, x] of [['parj', -.4], ['empate', 0], ['parb', .4]]) {
        const e = document.elementFromPoint(r.left + r.width / 2 * (1 + x), r.top + r.height * .15)?.closest('[data-alvo]')?.dataset.alvo;
        if (e !== alvo) errados.push(alvo + ' → ' + e);
      }
      return errados;
    })()`);
    if (errados.length) throw Error('Clique na casa errada: ' + errados.join(', '));
  };
  const [a, b] = [await open('Cast'), await open('Bia', 1366, 768)];
  const missao = R.missaoDoDia(R.diaDe(Date.now()));
  await until(a, `!document.querySelector('#salao-missao').hidden && document.querySelector('#salao-missao strong').textContent === ${JSON.stringify(missao.texto)}`);
  await print(a, '0-salao'); await print(b, '0-salao-1366');
  for (const w of [a, b]) {
    await click(w, '.salao-cartao[data-jogo="bacara"]');
    await until(w, '!document.querySelector("#jogo-bacara").hidden && document.querySelector("#titulo-21").textContent === "Bacará"');
    await until(w, 'document.querySelector("#jogo-bacara [data-alvo=banca]").getAttribute("aria-disabled") === "false"');
    await cabe(w, 'bacara');
    if (await js(w, 'document.querySelectorAll("#jogo-bacara [data-valor]").length') !== 10) throw Error('Falta ficha');
  }
  await print(a, '1-espera');
  for (const w of [a, b]) await cliqueCerto(w);
  const antesA = await saldo(a), antesB = await saldo(b);
  await click(a, '#jogo-bacara [data-valor="100"]');
  await click(a, '#jogo-bacara [data-alvo="jogador"]');
  await fase(a, 'bacara', 'apostando');
  await click(a, '#jogo-bacara [data-alvo="parb"]');
  await click(b, '#jogo-bacara [data-valor="50"]');
  await click(b, '#jogo-bacara [data-alvo="banca"]');
  await until(a, 'document.querySelector("#jogo-bacara .vaga-ficha[data-casa=banca]")?.textContent === "50"');
  await until(a, 'document.querySelector(".salao-cartao[data-jogo=bacara] .salao-status").textContent === "Apostas abertas · 2 pessoas"');
  await print(a, '2-apostando'); await print(b, '2-apostando-1366');
  for (const w of [a, b]) await click(w, '#jogo-bacara [data-acao="pronto"]');
  await fase(a, 'bacara', 'cartas');
  // Quem chega no meio da mão não vê o resultado antes da hora.
  if (await js(a, 'document.querySelector("#jogo-bacara .placar-casas").hidden') !== true) throw Error('Placar apareceu cedo');
  await print(a, '3-cartas-viradas', 1300);
  await print(a, '4-cartas-abrindo', 1700);
  await fase(a, 'bacara', 'resultado', 400);
  await fase(b, 'bacara', 'resultado');
  await wait(400);
  const mesaDe = w => js(w, '[...document.querySelectorAll(".mao-bacara")].map(m => [...m.querySelectorAll(".frente-21")].map(i => i.src.split("/").pop()).join("+") + "=" + m.querySelector("output").textContent).join(" ")');
  const cartas = await mesaDe(a);
  if (cartas !== await mesaDe(b)) throw Error('Cartas diferentes: ' + cartas + ' / ' + await mesaDe(b));
  const [j, k] = cartas.split(' ').map(t => t.split('=')[0].split('+').map(n => { const [v, , naipe] = n.replace('.png', '').split('_'); return ({ ace: 'A', king: 'K', queen: 'Q', jack: 'J' }[v] || v) + { spades: '♠', hearts: '♥', diamonds: '♦', clubs: '♣' }[naipe]; }));
  const mao = jogarMao([j[0], k[0], j[1], k[1], ...j.slice(2), ...k.slice(2)]);
  if (cartas.match(/=\d/g).join() !== `=${pontos(mao.jogador)},=${pontos(mao.banca)}`) throw Error('Pontos errados: ' + cartas);
  await print(a, '5-resultado'); await print(b, '5-resultado-1366');
  const volta = (alvo, v) => Math.floor(v * pagaCasa(alvo, mao) / 10);
  const carteira = (w, quanto) => until(w, `Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, "")) === ${quanto}`);
  await carteira(a, antesA - 200 + volta('jogador', 100) + volta('parb', 100));
  await carteira(b, antesB - 50 + volta('banca', 50));
  if (missao.tipo === 'bacara') await until(a, 'document.querySelector(".salao-missao-conta").textContent.startsWith("1/")');

  // As fichas de 500 mil cabem nas outras mesas.
  for (const jogo of ['roleta', 'dados', 'cavalos', 'aviaozinho']) {
    await click(b, '#voltar-salao'); await click(b, `.salao-cartao[data-jogo="${jogo}"]`);
    await until(b, `!document.querySelector("#jogo-${jogo}").hidden`); await wait(300);
    if (!await js(b, `Boolean(document.querySelector('#jogo-${jogo} .ficha-botao-21.ciano')?.offsetParent)`)) throw Error('Sem ficha de 500 mil: ' + jogo);
    await print(b, 'ficha-' + jogo);
  }
  // A loja do cassino mostra a missão e a fama.
  await click(a, '#voltar-salao'); await click(a, '.salao-cartao[data-jogo="cassino"]');
  await until(a, 'Boolean(document.querySelector(".ck-missao"))');
  await print(a, '6-cassino', 1200);

  // ---------- Celular, 2K e os três visuais ----------
  const c = await open('Caio', 420, 860);
  await print(c, 'celular-salao');
  await click(c, '.salao-cartao[data-jogo="bacara"]');
  await until(c, '!document.querySelector("#jogo-bacara").hidden'); await wait(400);
  await cabe(c, 'bacara');
  await until(c, 'document.querySelector("#jogo-bacara [data-alvo=empate]").getAttribute("aria-disabled") === "false"');
  await click(c, '#jogo-bacara [data-alvo="empate"]'); await fase(c, 'bacara', 'apostando');
  await click(c, '#jogo-bacara [data-acao="pronto"]'); await fase(c, 'bacara', 'resultado', 400);
  await cabe(c, 'bacara');
  await print(c, 'celular-bacara');
  await cliqueCerto(c);
  if (PRINTS) {
    const d = await open('Duda', 2560, 1440);
    await click(d, '.salao-cartao[data-jogo="bacara"]'); await print(d, '7-2k', 600);
    // Quatro pessoas com várias fichas: cada pilha no lugar do dono.
    await fase(d, 'bacara', 'espera', 400);
    for (const w of [a, b]) { await click(w, '#voltar-salao'); await click(w, '.salao-cartao[data-jogo="bacara"]'); }
    await until(d, 'document.querySelector("#jogo-bacara [data-alvo=banca]").getAttribute("aria-disabled") === "false"');
    for (const [w, casas] of [[a, ['jogador', 'jogador', 'jogador', 'empate']], [b, ['banca', 'parj']], [c, ['jogador', 'banca']], [d, ['banca', 'banca', 'banca', 'banca', 'parb', 'empate']]])
      for (const alvo of casas) { await click(w, `#jogo-bacara [data-alvo="${alvo}"]`); await wait(90); }
    await until(d, 'document.querySelectorAll(".lugar-bacara.ocupado").length === 4');
    await print(d, '8-cheia-2k'); await print(a, '8-cheia'); await print(b, '8-cheia-1366'); await print(c, '8-cheia-celular');
    for (const w of [a, b, c, d]) await click(w, '#jogo-bacara [data-acao="pronto"]');
    await fase(a, 'bacara', 'resultado', 400);
    await print(a, '9-pagando', 1000); await print(a, '9-pago', 1200);
    for (const visual of ['classico', 'vidro', 'terminal']) {
      await js(b, `window.aplicarVisual('${visual}')`);
      await click(b, '#voltar-salao'); await print(b, `visual-${visual}-salao`, 500);
      await click(b, '.salao-cartao[data-jogo="bacara"]'); await print(b, `visual-${visual}-bacara`, 500);
    }
  }
  if (errors.length) throw Error('Erros na interface: ' + errors.join(' | '));
  console.log('Bacará ok: ' + cartas);
  app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
