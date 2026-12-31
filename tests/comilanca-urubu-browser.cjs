// Paraguaios: compra a Fuga do Urubu com o duelo forçado. Vencendo os 4 abre o Jogo das Moedas; perdendo,
// a turma leva a Recompensa. Confere o placar com o prêmio, a grade limpa no fim e o saldo sem spoiler.
// O trem é sorteio: a rodada dele sai de uma semente escolhida, uma vez de cada lado.
// Rodar: npm run teste:tela -- tests/comilanca-urubu-browser.cjs   (com PRINTS=/alguma/pasta, salva prints)
// CENA=trem ou CENA=urubu roda só uma metade: dá pra rodar as duas ao mesmo tempo.
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio'); // o som do teste não sai na caixa
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const profile = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'teletela-urubu-ui-'));
app.setPath('userData', profile);
process.env.TELINHA_DATA_DIR = path.join(profile, 'servidor');
// O servidor sorteia pelo node:crypto; com semente, o teste escolhe a rodada que o servidor vai entregar.
const crypto = require('node:crypto'), sorteReal = crypto.randomInt;
let semente = null;
const passo = s => { s.v = (s.v + 0x6D2B79F5) | 0; let t = Math.imul(s.v ^ (s.v >>> 15), 1 | s.v); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
crypto.randomInt = (...a) => semente && a.length === 1 ? Math.floor(passo(semente) * a[0]) : sorteReal(...a);
require('node:module').syncBuiltinESMExports();
const errors = [];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const js = (win, source) => win.webContents.executeJavaScript(source);
const until = async (win, expression, vezes = 200) => {
  for (let i = 0; i < vezes; i++) { if (await js(win, expression)) return; await wait(50); }
  throw new Error('O estado não chegou: ' + expression);
};
const click = (win, selector) => js(win, `document.querySelector(${JSON.stringify(selector)}).click();void 0`);
const PRINTS = process.env.PRINTS, CENA = process.env.CENA;
async function print(win, nome) {
  if (!PRINTS) return;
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
  const { DUELO_URUBU, criarMotor } = await import('../public/comilanca-motor.js');
  const a = await open('Cast', 1920, 1080);
  await click(a, '.salao-cartao[data-jogo="comilanca"]');
  await until(a, 'document.querySelectorAll(".comilanca-amigo").length === 4 && !document.querySelector(".comilanca-girar").disabled', 300);
  await print(a, 'u0-entrada');
  // O trem, saindo de cada lado: aparece na estação, atravessa, e o amigo desce onde o motor mandou
  const motor = criarMotor({ aleatorio: () => crypto.randomInt(2 ** 47) / 2 ** 47 });
  let n = 0;
  for (const lado of CENA === 'urubu' ? [] : ['esq', 'dir']) {
    let trem;
    for (; !trem; n++) {
      semente = { v: n };
      const evs = motor.jogar(10, 'girar', { semMorto: false }).base.eventos, i = evs.findIndex(e => e.t === 'trem');
      if (i > 0 && i < 40 && evs[i].especiais.length && (evs[i].de[0] === 0) === (lado === 'esq')
        // pela esquerda, o caso do 'O': já estava na estação quando a pedra caiu, sem comer antes
        && (lado === 'dir' || evs[i - 1].t === 'avalanche')) trem = evs[i];
      if (n > 60000) throw Error('Nenhuma semente deu trem pela ' + lado);
    }
    semente = { v: n - 1 };
    await click(a, '.comilanca-girar');
    await until(a, `Boolean(document.querySelector(".cml-trem.na-estacao.${lado}"))`, 600);
    semente = null;
    for (let q = 0; q < 14 && await js(a, 'Boolean(document.querySelector(".cml-trem, .cml-tunel.aceso"))'); q++) { await print(a, `t-${lado}-${String(q).padStart(2, '0')}`); await wait(PRINTS ? 40 : 200); }
    await until(a, '!document.querySelector(".cml-trem, .cml-tunel.aceso, .cml-jogado")');
    await until(a, '!document.querySelector(".comilanca-girar").disabled', 2400); // a jogada sorteada pode passar de 80 s
  }
  await click(a, '.comilanca-turbo');
  const vistos = new Set();
  // Tira um print no primeiro quadro de cada cena
  const cenas = { estacao: '.cml-trem.na-estacao', trem: '.cml-trem.na-viga', urubu: '.cml-recompensa:not([hidden])', duelo: '.comilanca-grade.em-duelo', 'foto-venceu': '.cml-foto-duelo.venceu img[src$="urubu-venceu.webp"]', 'foto-perdeu': '.cml-foto-duelo.perdeu img[src$="urubu-perdeu.webp"]', moedas: '.comilanca-peca.moeda-jogo:nth-last-of-type(1)' };
  for (const [vence, cena] of CENA === 'trem' ? [] : [[1, 'moedas'], [0, 'duelo']]) {
    DUELO_URUBU.fill(vence);
    vistos.delete(cena);
    for (let vez = 0; vez < 4 && !vistos.has(cena); vez++) {
      const antes = await saldo(a);
      await until(a, '!document.querySelector("[data-modo=urubu]").disabled');
      if (vez === 0 && vence) await print(a, 'u1-compras');
      await click(a, '[data-modo=urubu]'); await wait(80); await click(a, '[data-modo=urubu]');
      await until(a, 'document.querySelector(".comilanca-girar").disabled');
      for (let k = 0; k < 2400 && await js(a, 'document.querySelector(".comilanca-girar").disabled'); k++) {
        for (const [nome, sel] of Object.entries(cenas)) {
          if (vistos.has(nome) || !await js(a, `Boolean(document.querySelector(${JSON.stringify(sel)}))`)) continue;
          vistos.add(nome); await wait({ moedas: 500, trem: 380, estacao: 230, duelo: 750, 'foto-venceu': 160, 'foto-perdeu': 160 }[nome] ?? 120); await print(a, `u2-${nome}-${vence}`);
          const s = await saldo(a);
          if (s !== antes && s !== antes - 250) throw Error(`O saldo entregou o prêmio no meio (${nome}): ${antes} -> ${s}`);
        }
        await wait(40);
      }
      const premio = Number(await js(a, 'document.querySelector(".comilanca-historico span").textContent.replace(/\\D/g, "")'));
      await until(a, `Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, "")) === ${antes - 250 + premio}`);
      const sobrou = await js(a, '[".cml-urubu-el", ".cml-trem", ".cml-duelo", ".cml-foto-duelo", ".em-duelo", ".modo-urubu", ".modo-moedas", ".comilanca-amigo.nocauteado"].filter(s => document.querySelector("#jogo-comilanca " + s)).join()');
      if (sobrou) { await wait(500); const ainda = await js(a, `Boolean(document.querySelector('#jogo-comilanca ' + ${JSON.stringify(sobrou.split(',')[0])}))`); if (ainda) throw Error('Sobrou na tela: ' + sobrou); }
      console.log('fuga', vence ? 'com o Urubu vencendo' : 'com a turma vencendo', 'prêmio', premio);
    }
    if (!vistos.has(cena)) throw Error('Não apareceu: ' + cena);
  }
  for (const nome of CENA === 'trem' ? [] : ['urubu', 'duelo', 'moedas', 'foto-venceu', 'foto-perdeu']) if (!vistos.has(nome)) throw Error('Não apareceu: ' + nome);
  for (const [w, h] of [[1366, 768], [1440, 960]]) { a.setSize(w, h); await wait(500); await print(a, `u3-${w}`);
    // As seis compras cabem na janela sem rolar
    if (!await js(a, '(() => { const m = document.querySelector("#mesa-21").getBoundingClientRect(), b = document.querySelector("[data-modo=super]").getBoundingClientRect(); return b.height > 0 && b.bottom <= m.bottom; })()')) throw Error('O Super bônus saiu da tela em ' + w);
  }
  console.log('cenas', [...vistos].join(', '));
  if (errors.length) throw Error(errors.join('\n'));
  app.exit(0);
}).catch(e => { console.error(e); app.exit(1); });
