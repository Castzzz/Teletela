// Tutorial do Seu cassino do começo ao fim, com cliques de verdade (o holofote não pode tapar o jogo):
// alavanca, mesa, fazenda, plantar, colher, bar, cofre e baú; depois as dicas, o Caderninho e pular.
// Rodar: npm run teste:tela -- tests/cassino-tutorial-browser.cjs   (PRINTS=/pasta salva as telas;
// PARTE=grande, nota ou claro roda só um pedaço, pra rodar todos ao mesmo tempo)
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio'); // o som do teste não sai na caixa
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const profile = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'teletela-tutorial-ui-'));
app.setPath('userData', profile);
process.env.TELINHA_DATA_DIR = path.join(profile, 'servidor');
process.env.TELINHA_CASSINO_TESTE = '1';
const errors = [];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const js = (win, source) => win.webContents.executeJavaScript(source);
const until = async (win, expression, vezes = 120) => {
  for (let i = 0; i < vezes; i++) { if (await js(win, expression)) return; await wait(50); }
  throw new Error('O estado não chegou: ' + expression);
};
const click = (win, selector) => js(win, `(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) throw new Error('Seletor ausente: ' + ${JSON.stringify(selector)}); el.click(); })()`);
const PRINTS = process.env.PRINTS;
async function print(win, nome) {
  if (!PRINTS) return;
  // sem foco a animação de entrada para no primeiro quadro e o balão sai invisível no print
  await win.webContents.insertCSS('.tut-balao, .tut-cad-caixa, .cassino-sementes { animation: none !important; }');
  await wait(500);
  await fs.writeFile(path.join(PRINTS, nome + '.png'), (await win.webContents.capturePage()).toPNG());
}

app.whenReady().then(async () => {
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  async function open(name, largura = 1440, altura = 960, tema = null, semCall = false) {
    const win = new BrowserWindow({ width: largura, height: altura, show: false, webPreferences: { partition: `tutorial-${name}`, offscreen: true, backgroundThrottling: false } });
    win.webContents.setAudioMuted(true);
    handleAppProtocol(win.webContents.session);
    win.webContents.on('console-message', event => { if (event.level === 'error') { errors.push(event.message); console.error('[Interface]', event.sourceId, event.lineNumber, event.message); } });
    await win.loadURL(roomUrl(`http://127.0.0.1:${server.address().port}`));
    win.setSize(largura + 1, altura); await wait(100); win.setSize(largura, altura);
    await until(win, 'Boolean(window.appState && document.querySelector("#channel-geral"))');
    await js(win, `document.querySelector('#input-profile-name').value=${JSON.stringify(name)};document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));document.querySelectorAll('.modal-backdrop').forEach(el=>el.classList.add('hidden'));void 0`);
    await require('./conta-atividades.cjs')(win, name, { click, js, until });
    if (tema) await js(win, `document.documentElement.dataset.theme=${JSON.stringify(tema)};void 0`);
    if (semCall) await click(win, '#atividades-open');
    else {
      await click(win, '#channel-geral .channel-row');
      await until(win, 'appState.currentChannelId === "geral"');
      await click(win, '#btn-atividades');
    }
    await until(win, '!document.querySelector("#salao-jogos").hidden');
    return win;
  }


  const passo = win => js(win, 'document.querySelector(".tut").hidden ? "" : document.querySelector(".tut").classList.contains("dica") ? "dica" : document.querySelector(".tut-fala").textContent');
  const espera = (win, trecho) => until(win, `!document.querySelector('.tut').hidden && document.querySelector('.tut-fala').textContent.includes(${JSON.stringify(trecho)})`, 160);
  // Clique de mouse de verdade no meio do elemento: se algo estiver por cima, o teste quebra.
  async function mouse(win, seletor) {
    const p = await js(win, `(() => { const el = [...document.querySelectorAll(${JSON.stringify(seletor)})].find(x => x.getBoundingClientRect().width > 4); if (!el) throw Error('Sem ' + ${JSON.stringify(seletor)});
      const r = el.getBoundingClientRect(), x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2), t = document.elementFromPoint(x, y);
      return { x, y, certo: el === t || el.contains(t), quem: t?.className }; })()`);
    if (!p.certo) throw Error(`${seletor} está tapado por ${p.quem}`);
    for (const type of ['mouseDown', 'mouseUp']) win.webContents.sendInputEvent({ type, x: p.x, y: p.y, button: 'left', clickCount: 1 });
    await wait(60);
  }
  // O balão nunca pode cobrir o que ele manda clicar, nem sair da tela.
  async function balaoLivre(win, onde, alvo = '.tut-foco') {
    await wait(420);
    const r = await js(win, `(() => { const q = s => document.querySelector(s).getBoundingClientRect(), b = q('.tut-balao'), f = document.querySelector('.tut-foco').hidden ? null : q('${alvo}');
      return { fora: b.left < 0 || b.top < 0 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1, bate: Boolean(f && b.left < f.right - 2 && b.right > f.left + 2 && b.top < f.bottom - 2 && b.bottom > f.top + 2) }; })()`);
    if (r.fora || r.bate) throw Error(`Balão ${r.fora ? 'fora da tela' : 'em cima do alvo'}: ${onde}`);
  }
  async function cadernoInteiro(win) {
    const r = await js(win, `(() => { const b = document.querySelector('.tut-cad-caixa').getBoundingClientRect(); return [b.left, b.top, innerWidth - b.right, innerHeight - b.bottom].map(Math.round); })()`);
    if (r.some(n => n < 0)) throw Error('Caderninho fora da janela: ' + r.join());
  }
  async function fazer(win, nome, { soAteColher = false } = {}) {
    await click(win, '.salao-cartao[data-jogo="cassino"]');
    await espera(win, 'Opa, chefia'); await wait(1500); await balaoLivre(win, nome + ' oi'); await print(win, nome + '-1-oi');
    await mouse(win, '.tut [data-tut="seguir"]');
    await espera(win, 'tapas nessa'); await wait(900); await balaoLivre(win, nome + ' alavanca'); await print(win, nome + '-2-alavanca');
    for (let i = 0; i < 10; i++) { await mouse(win, '.ck-slot'); await wait(70); }
    await until(win, '/dominó/.test(document.querySelector(".tut-fala").textContent)'); await balaoLivre(win, nome + ' mesa'); await print(win, nome + '-3-mesa');
    const daPraComprar = `[...document.querySelectorAll('.ck-compras [data-ck-comprar="domino"]')].some(b => b.getAttribute('aria-disabled') !== 'true')`;
    for (let i = 0; i < 40 && !(await js(win, daPraComprar)); i++) { await mouse(win, '.ck-slot'); await wait(120); } // devagar: o servidor corta clique rápido demais
    await wait(300); await balaoLivre(win, nome + ' comprar'); await print(win, nome + '-3b-comprar');
    await mouse(win, '[data-ck-comprar="domino"]');
    await espera(win, 'subindo sozinho'); await wait(1500); await balaoLivre(win, nome + ' rende'); await print(win, nome + '-4-rende');
    await mouse(win, '.tut [data-tut="seguir"]');
    await espera(win, 'vem ver a fazenda'); await balaoLivre(win, nome + ' aba'); await print(win, nome + '-5-aba');
    await mouse(win, '[data-cena-aba="roca"]');
    await espera(win, 'canteiro vazio'); await wait(700); await balaoLivre(win, nome + ' plantar'); await print(win, nome + '-6-plantar');
    if (await js(win, '!document.querySelector(".cassino-checkin-modal").hidden')) throw Error('O calendário abriu por cima do tutorial');
    for (let i = 0; i < 3; i++) {
      await mouse(win, '.faz-canteiro.vazio');
      if (await js(win, '!document.querySelector(".cassino-sementes").hidden')) { if (!i) { await balaoLivre(win, nome + ' semente', '[data-semente="trigo"]'); await print(win, nome + '-7-semente'); } await mouse(win, '[data-semente="trigo"]'); }
      await wait(350);
    }
    await espera(win, 'adubo do bom'); await until(win, 'document.querySelectorAll(".faz-canteiro.pronto").length >= 3'); await wait(900); await balaoLivre(win, nome + ' colher'); await print(win, nome + '-8-colher');
    for (let i = 0; i < 3; i++) { await mouse(win, '.faz-canteiro.pronto'); await wait(450); }
    if (soAteColher) return;
    await espera(win, 'Volta pro cassino'); await balaoLivre(win, nome + ' volta');
    await mouse(win, '[data-cena-aba="cassino"]');
    await espera(win, 'direto pro bar'); await wait(1500); await balaoLivre(win, nome + ' bar'); await print(win, nome + '-9-bar');
    await mouse(win, '.tut [data-tut="seguir"]');
    await espera(win, 'caem nesse cofre'); await wait(900); await balaoLivre(win, nome + ' cofre'); await print(win, nome + '-10-cofre');
    await mouse(win, '.tut [data-tut="seguir"]');
    await espera(win, 'ajuda de custo'); await wait(1500); await balaoLivre(win, nome + ' baú'); await print(win, nome + '-11-bau');
    await mouse(win, '.tut [data-tut="fim"]');
    await until(win, 'document.querySelector(".tut").hidden');
    await until(win, 'Number(document.querySelector(".ck-fat").textContent.replace(/\\D/g, "")) >= 1850');
  }
  const parte = nome => !process.env.PARTE || process.env.PARTE === nome;
  if (parte('grande')) {
  const a = await open('Cast');
  await fazer(a, 'grande');
  // Logo depois do baú vem a dica dos vales, e o "Me mostra" leva até o Correio
  await espera(a, 'vales que te dei'); await wait(500); await balaoLivre(a, 'vales'); await print(a, 'dica-vales');
  await mouse(a, '.tut [data-tut="mostrar"]');
  await until(a, '!document.querySelector(".tut-foco").hidden && Boolean(document.querySelector(\'.faz-obj[data-faz-tipo="correio"]\'))'); await balaoLivre(a, 'correio'); await print(a, 'dica-correio');
  await mouse(a, '.tut [data-tut="valeu"]'); await until(a, 'document.querySelector(".tut").hidden');
  // Caderninho: tudo em português, leva até o lugar e fecha no Esc
  await mouse(a, '.cassino-caderninho');
  await until(a, 'document.querySelectorAll(".tut-caderno article").length >= 20'); await wait(400); await cadernoInteiro(a); await print(a, 'caderninho');
  // As três colunas são cheias e terminam na mesma linha
  const colunas = await js(a, `[...document.querySelectorAll('.tut-cad-lista section')].map(s => [s.querySelectorAll('article').length, Math.round(s.lastElementChild.getBoundingClientRect().bottom)].join())`);
  if (colunas.length !== 3 || new Set(colunas).size !== 1) throw Error('Caderninho com coluna sobrando: ' + colunas.join(' | '));
  await js(a, `{ const l = document.querySelector('.tut-cad-lista'); l.scrollTop = l.scrollHeight; } void 0`); await print(a, 'caderninho-fim');
  await click(a, '[data-tut-ver="cambio"]');
  await until(a, '!document.querySelector(".cassino-loja-modal").hidden && document.querySelector(".tut").classList.contains("dica") && !document.querySelector(".tut").hidden && !document.querySelector(".tut-foco").hidden');
  await balaoLivre(a, 'câmbio'); await print(a, 'dica-cambio');
  await mouse(a, '.tut [data-tut="valeu"]');
  await until(a, 'document.querySelector(".tut").hidden && document.querySelector(".cassino-loja-modal").hidden');
  // Refazer: anda no "Próximo", não paga de novo
  await mouse(a, '.cassino-caderninho'); await click(a, '[data-tut="refazer"]'); await espera(a, 'Opa, chefia');
  await click(a, '.tut [data-tut="seguir"]');
  for (let i = 0; i < 30 && !/caderninho/.test(await passo(a)); i++) { await js(a, 'document.querySelector(".tut:not([hidden]) [data-tut=seguir]")?.click();void 0'); await wait(300); }
  if (await js(a, 'Boolean(document.querySelector(".tut-premios"))')) throw Error('Refazer ofereceu o prêmio de novo');
  await click(a, '.tut [data-tut="fim"]'); await until(a, 'document.querySelector(".tut").hidden');
  a.destroy();
  }
  // Recarregou o app depois de gastar o adubo: o passo de colher não pode prender ninguém
  if (parte('recarregar')) {
    (await import('../public/cassino-regras.js')).SETE_FAZENDA.min = 0; // o 7-7-7 adianta a roça e o trigo ficava pronto
    const r = await open('Rui', 1440, 960, null, true);
    await fazer(r, 'recarregar', { soAteColher: true });
    await espera(r, 'Volta pro cassino');
    r.webContents.reload(); await wait(800);
    await until(r, 'Boolean(window.appState && document.querySelector("#channel-geral"))'); await wait(800);
    await click(r, '#atividades-open'); await until(r, '!document.querySelector("#salao-jogos").hidden');
    await click(r, '.salao-cartao[data-jogo="cassino"]'); await espera(r, 'Opa, chefia');
    await click(r, '.tut [data-tut="seguir"]');
    for (let i = 0; i < 120 && !/subindo sozinho/.test(await passo(r)); i++) {
      if (await js(r, `/dominó/.test(document.querySelector('.tut-fala').textContent) && [...document.querySelectorAll('.ck-compras [data-ck-comprar="domino"]')].some(b => b.getAttribute('aria-disabled') !== 'true')`)) await click(r, '[data-ck-comprar="domino"]');
      else await click(r, '.ck-slot');
      await wait(120);
    }
    await click(r, '.tut [data-tut="seguir"]'); await espera(r, 'vem ver a fazenda');
    await click(r, '[data-cena-aba="roca"]');
    if (await js(r, 'document.querySelectorAll(".faz-canteiro.pronto").length')) throw Error('O trigo cresceu antes: o teste não provou nada');
    await espera(r, 'Volta pro cassino');
    // o tempo aparece no canteiro sem recriar o botão
    const vivos = await js(r, `(async () => { const q = () => [...document.querySelectorAll('.faz-canteiro:not(.vazio):not(.bloqueado)')], a = q(); await new Promise(r => setTimeout(r, 2500)); const b = q(); return { mesmos: a.length >= 3 && a.every((x, i) => x === b[i]), tempo: b[0].textContent, rotulo: b[0].getAttribute('aria-label') }; })()`);
    if (!vivos.mesmos || !/\d/.test(vivos.tempo) || !/falta \d/.test(vivos.rotulo)) throw Error('Canteiros: ' + JSON.stringify(vivos));
    await click(r, '[data-cena-aba="cassino"]'); await espera(r, 'direto pro bar');
    r.destroy();
  }
  // Janela pequena
  if (parte('nota')) { const b = await open('Bia', 1280, 720); await fazer(b, 'nota'); await mouse(b, '.cassino-caderninho'); await wait(400); await cadernoInteiro(b); await print(b, 'nota-caderninho'); b.destroy(); }
  // Já sei jogar: ganha a ajuda e as dicas ficam desligadas
  if (parte('claro')) {
  const c = await open('Cid', 1920, 1080, 'claro');
  await click(c, '.salao-cartao[data-jogo="cassino"]'); await espera(c, 'Opa, chefia'); await wait(1500); await print(c, 'claro-1-oi');
  await mouse(c, '.tut [data-tut="pular"]');
  await until(c, 'document.querySelector(".tut").hidden && Number(document.querySelector(".ck-fat").textContent.replace(/\\D/g, "")) >= 1850');
  await mouse(c, '.cassino-caderninho'); await until(c, '/desligadas/.test(document.querySelector("[data-tut=dicas]").textContent)');
  await wait(400); await cadernoInteiro(c); await print(c, 'claro-caderninho');
  await click(c, '[data-tut="dicas"]'); await until(c, '/: ligadas/.test(document.querySelector("[data-tut=dicas]").textContent)');
  await click(c, '[data-tut="fechar-caderno"]');
  // Com as dicas ligadas, a primeira que couber aparece sozinha e não volta depois do Valeu
  await until(c, '!document.querySelector(".tut").hidden', 1000);
  await balaoLivre(c, 'dica'); await print(c, 'claro-dica');
  }
  if (errors.length) throw Error('Erros na interface: ' + errors.join(' | '));
  console.log('Tutorial ok'); app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
