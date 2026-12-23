// Colheita de ponta a ponta: abre pelo salão, confere a entrada parada e gira 3 vezes conferindo a carteira.
// Rodar (a Colheita só liga com TELINHA_COMILANCA=1): TELINHA_COMILANCA=1 env -u DISPLAY WAYLAND_DISPLAY=teletela-teste-sem-monitor /usr/lib/electron42/electron \
//   --ozone-platform=headless --disable-gpu tests/comilanca-browser.cjs
// Com PRINTS=/alguma/pasta, salva prints.
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio'); // o som do teste não sai na caixa
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const profile = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'teletela-comilanca-ui-'));
app.setPath('userData', profile);
process.env.TELINHA_DATA_DIR = path.join(profile, 'servidor');
// BUGADO=1: grava um horário bugado cobrindo agora e só confere o "bug" do contador.
const BUGADO = process.env.BUGADO === '1';
if (BUGADO) {
  process.env.TELINHA_BUGADO = '1';
  require('node:fs').mkdirSync(process.env.TELINHA_DATA_DIR, { recursive: true });
  const agora = Date.now(), dia = Math.floor((agora - 3 * 3600e3) / 864e5);
  require('node:fs').writeFileSync(path.join(process.env.TELINHA_DATA_DIR, 'comilanca.json'),
    JSON.stringify({ version: 1, presente: '5.2.1', usaram: [], feitos: [], bugado: { dia, inicio: agora - 60e3, fim: agora + 15 * 60e3 } }));
}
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
  const a = await open('Cast');
  await print(a, '0-salao');
  await click(a, '.salao-cartao[data-jogo="comilanca"]');
  await until(a, '!document.querySelector("#jogo-comilanca").hidden && document.querySelector("#titulo-21").textContent === "Paraguaios"');
  // A mesa de entrada fica parada até o primeiro giro.
  await until(a, 'document.querySelectorAll(".comilanca-amigo").length === 4 && !document.querySelector(".comilanca-girar").disabled', 300);
  // As quatro cores têm 7 níveis de gemas pixel art distintos.
  const gemasOk = await js(a, `Array.from({ length: 7 }, (_, nivel) =>
    ['vermelho', 'azul', 'verde', 'roxo'].map(cor => {
      const joia = document.getElementById('cml-' + cor + (nivel || ''));
      const img = joia?.querySelector('image');
      return img ? img.getAttribute('href') : '';
    }))`);
  if (gemasOk.some(cores => cores.some(h => !h)) || new Set(gemasOk.map(cores => cores[0])).size !== 7)
    throw Error('As gemas precisam de 7 níveis distintos para todas as cores.');
  const gradeInicial = () => js(a, 'document.querySelector(".comilanca-grade").innerHTML');
  const inicial = await gradeInicial();
  await wait(1200);
  if (inicial !== await gradeInicial()) throw Error('A grade se moveu antes do primeiro giro.');
  await print(a, '1-entrada');
  if (BUGADO) {
    // Gira até um giro que o servidor completou: o placar "dá pau" e cai em pelo menos 15 (1,5 × 10).
    for (let i = 0; i < 40; i++) {
      await click(a, '.comilanca-girar');
      await until(a, 'document.querySelector(".comilanca-girar").disabled');
      let viu = false;
      for (let k = 0; k < 600 && !viu; k++) {
        if (await js(a, 'document.querySelector(".comilanca-placar").classList.contains("bugado")')) { viu = true; await print(a, 'bugado'); }
        else if (await js(a, '!document.querySelector(".comilanca-girar").disabled')) break;
        else await wait(25);
      }
      await until(a, '!document.querySelector(".comilanca-girar").disabled', 600);
      const premio = Number(await js(a, 'document.querySelector(".comilanca-historico span").textContent.replace(/\\D/g, "")'));
      if (premio < 15) throw Error('No horário bugado o giro pagou ' + premio);
      if (viu) { console.log('Horário bugado ok'); app.exit(errors.length ? 1 : 0); return; }
    }
    throw Error('Nenhum giro foi completado no horário bugado');
  }
  if (PRINTS) {
    // Tamanhos dos amigos (Full HD), do dono (2K) e notebook. Com espaço pras três colunas, tudo cabe sem rolar.
    for (const [w, h] of [[1366, 768], [1920, 1080], [2560, 1440]]) {
      a.setSize(w, h); await wait(500);
      const m = await js(a, `(() => { const q = s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), dir: Math.round(r.right), pe: Math.round(r.bottom) }; };
        const m = document.querySelector('#mesa-21'); return { rola: m.scrollHeight - m.clientHeight, pe: Math.round(m.getBoundingClientRect().bottom), esquerda: q('.comilanca-esquerda'), caixa: q('.comilanca-caixa'), grade: q('.comilanca-grade'), girar: q('.comilanca-girar'), quadro: q('.comilanca-quadro') }; })()`);
      if (process.env.MEDIR) console.log(w, h, JSON.stringify(m));
      if (m.girar.pe > m.pe) throw Error(`O Girar sai da tela em ${w}×${h}: ${JSON.stringify(m)}`);
      if (m.esquerda.dir > m.caixa.x) throw Error(`As compras encostam na máquina em ${w}×${h}: ${JSON.stringify(m)}`);
      if (w >= 1920 && (m.rola > 2 || m.caixa.dir > m.quadro.x)) throw Error(`Os Paraguaios não cabem em ${w}×${h}: ${JSON.stringify(m)}`);
      await print(a, `1-tela-${w}`);
      await click(a, '#comilanca-aba-regras');
      await print(a, `1-regras-${w}`);
      await click(a, '#comilanca-aba-valores');
    }
    a.setSize(1440, 960); await wait(400);
  }
  await click(a, '.comilanca-turbo');
  for (let i = 0; i < 3; i++) {
    const antes = await saldo(a);
    await click(a, '.comilanca-girar');
    await until(a, 'document.querySelector(".comilanca-girar").disabled');
    await until(a, `document.querySelectorAll(".comilanca-historico span").length === ${i + 1} && !document.querySelector(".comilanca-girar").disabled`, 5000);
    const premio = Number(await js(a, 'document.querySelector(".comilanca-historico span").textContent.replace(/\\D/g, "")'));
    await until(a, `Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, "")) === ${antes - 10 + premio}`);
  }
  await print(a, '2-depois');
  // Auto: escolhe 10 giros, o botão vira Parar com a contagem, e Parar encerra depois do giro atual.
  await click(a, '.comilanca-auto-botao');
  await until(a, '!document.querySelector(".comilanca-auto-menu").hidden');
  await print(a, '2b-menu-auto');
  // Volume: o painel abre, o controle guarda no aparelho e zerar os dois mostra o alto-falante mudo.
  await click(a, '.comilanca-som-botao');
  await until(a, '!document.querySelector(".comilanca-som-menu").hidden && !document.querySelector(".comilanca-auto-menu").hidden === false');
  await js(a, '{ const i = document.querySelector("[data-volume=musica]"); i.value = "40"; i.dispatchEvent(new Event("input", { bubbles: true })); } void 0');
  await until(a, 'localStorage.getItem("teletela-colheita-musica") === "0.4" && document.querySelector("[data-volume-valor=musica]").textContent === "40%"');
  await print(a, '2b2-volume');
  await js(a, '{ for (const i of document.querySelectorAll("[data-volume]")) { i.value = "0"; i.dispatchEvent(new Event("input", { bubbles: true })); } } void 0');
  await until(a, 'document.querySelector(".comilanca-som").classList.contains("mudo")');
  await js(a, '{ for (const i of document.querySelectorAll("[data-volume]")) { i.value = "100"; i.dispatchEvent(new Event("input", { bubbles: true })); } } void 0');
  await click(a, '.comilanca-som-botao');
  await until(a, 'document.querySelector(".comilanca-som-menu").hidden');
  await click(a, '.comilanca-auto-botao');
  await until(a, '!document.querySelector(".comilanca-auto-menu").hidden');
  await click(a, '[data-auto="10"]');
  await until(a, 'document.querySelector(".comilanca-girar").textContent.startsWith("Parar")');
  await wait(2500);
  await print(a, '2c-girando');
  await click(a, '.comilanca-girar');
  await until(a, 'document.querySelector(".comilanca-girar").textContent === "Girar" && !document.querySelector(".comilanca-girar").disabled', 5000);
  // Vitória grande (forçada só na tela, pra conferir o desenho).
  await js(a, 'const v = document.querySelector(".comilanca-vitoria"); v.hidden = false; v.dataset.faixa = "1"; document.querySelector(".comilanca-faixa").textContent = "Safra recorde"; document.querySelector(".comilanca-contador").textContent = "1.250"; void 0');
  await wait(400);
  await print(a, '2d-vitoria');
  // Com a arte do amigo (a do pássaro verde), o quadro grande aparece e a imagem carrega.
  await js(a, '{ const v = document.querySelector(".comilanca-vitoria"); v.classList.add("com-meme"); const m = document.querySelector(".comilanca-vitoria-meme"); m.style.setProperty("--cor", "#22b45a"); m.querySelector("img").src = "cassino-local/colheita/memes/verde.webp"; m.hidden = false; document.querySelector(".cml-vitoria-turma").hidden = true; } void 0');
  await until(a, 'document.querySelector(".comilanca-vitoria-meme img").complete');
  await wait(700);
  await print(a, '2d2-vitoria-amigo');
  await js(a, 'document.querySelector(".comilanca-vitoria").classList.remove("com-meme"); document.querySelector(".comilanca-vitoria-meme").hidden = true; document.querySelector(".cml-vitoria-turma").hidden = false; void 0');
  await js(a, 'document.querySelector(".comilanca-vitoria").hidden = true; void 0');
  // As 5 tábuas mostram o preço na aposta (10 coins). O primeiro toque só arma (não gasta) e
  // clicar fora desarma; o segundo compra. O bônus começa com três trevos na grade.
  await until(a, 'document.querySelectorAll(".comilanca-compras-menu [data-modo]").length === 6 && !document.querySelector("[data-modo=bonus]").disabled');
  const precos = await js(a, '[...document.querySelectorAll(".comilanca-compras-menu [data-modo] .cml-preco")].map(s => s.textContent).join("|")');
  if (precos !== '30|100|250|250|1.000|5.000') throw Error('Preços das compras: ' + precos);
  await print(a, '2e-compras');
  await click(a, '[data-modo="bonus"]');
  await until(a, 'document.querySelector("[data-modo=bonus] b").textContent === "Confirmar"');
  await print(a, '2f-armada');
  await click(a, '.comilanca-quadro');
  await until(a, 'document.querySelector("[data-modo=bonus] b").textContent === "Bônus"');
  await click(a, '[data-modo="bonus"]');
  const antesBonus = await saldo(a);
  await click(a, '[data-modo="bonus"]');
  await until(a, 'document.querySelector("[data-modo=bonus]").disabled && document.querySelectorAll(".comilanca-grade .trevo").length === 3 && document.querySelector(".comilanca-giros").hidden');
  // Sem spoiler: o contador só desconta a compra (o prêmio entra no fim) e os giros
  // começam nos 5 da entrada, não no total que a rodada vai ter.
  const durante = await saldo(a);
  if (durante !== antesBonus - 1000) throw Error(`Saldo no meio do bônus: ${durante}, esperado ${antesBonus - 1000}`);
  await until(a, '!document.querySelector(".comilanca-giros").hidden', 6000);
  const giros = await js(a, 'document.querySelector(".comilanca-giros").textContent');
  if (giros !== 'Giro grátis 1 de 5') throw Error('Contador de giros no começo: ' + giros);
  await print(a, 'bonus');
  // Caminho brilhante: enquanto um pássaro come, o que ele ainda vai comer acende.
  await until(a, 'document.querySelectorAll(".comilanca-peca.no-caminho").length >= 2', 600);
  if (PRINTS) {
    // Pro print: acende à mão um caminho de 4 casas (a pegada de verdade passa rápido demais pra foto).
    await js(a, `{ const ps = [...document.querySelectorAll('.comilanca-peca:not(.saindo)')].slice(0, 4); for (const p of ps) { p.style.setProperty('--caminho', '#e5322d'); p.classList.add('no-caminho'); } } void 0`);
    await print(a, 'caminho');
  }
  // Sem conta: não gira.
  const c = await open('Caio', 420, 860);
  await click(c, '.salao-cartao[data-jogo="comilanca"]');
  await until(c, '!document.querySelector("#jogo-comilanca").hidden');
  await wait(1500);
  await print(c, '3-celular');
  // Celular: Girar visível sem rolar.
  await until(c, '(() => { const r = document.querySelector(".comilanca-girar").getBoundingClientRect(); return r.height > 0 && r.bottom <= innerHeight; })()');

  if (errors.length) throw Error('Erros na interface: ' + errors.join(' | '));
  console.log('Paraguaios ok');
  app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
