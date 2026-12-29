// Seu cassino de ponta a ponta (Cassino Clicker + Fazenda 6.0):
// duas contas, alavanca, comprar máquinas em F$, andares com tema, câmbio, conquistas, eventos,
// bar/cardápio, plantar, colher, moinho/galinheiro, editar salão/fazenda, visitar e ajudar.
// Rodar: env -u DISPLAY WAYLAND_DISPLAY=teletela-teste-sem-monitor /usr/lib/electron42/electron \
//   --ozone-platform=headless --disable-gpu tests/cassino-browser.cjs
// Com PRINTS=/alguma/pasta, salva prints. Liga o servidor de teste (pular o tempo, amigos de mentira).
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio'); // o som do teste não sai na caixa
const path = require('node:path');
const fs = require('node:fs/promises');
const os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const profile = require('node:fs').mkdtempSync(path.join(os.tmpdir(), 'teletela-cassino-ui-'));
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
  await wait(800);
  await fs.writeFile(path.join(PRINTS, nome + '.png'), (await win.webContents.capturePage()).toPNG());
}

app.whenReady().then(async () => {
  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  async function open(name, largura = 1440, altura = 960, tema = null, semCall = false) {
    const win = new BrowserWindow({ width: largura, height: altura, show: false, webPreferences: { partition: `cassino-${name}`, offscreen: true, backgroundThrottling: false } });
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

  const a = await open('Cast');
  // Com conta, o salão não pede pra entrar na conta
  await until(a, 'document.querySelector(".salao-nota").hidden');
  await print(a, '0-salao');
  await click(a, '.salao-cartao[data-jogo="cassino"]');
  await until(a, '!document.querySelector("#jogo-cassino").hidden && !document.querySelector(".cassino-jogo").hidden');
  if (await js(a, 'document.querySelector("#titulo-21").textContent') !== 'Seu cassino') throw Error('Título errado');
  await until(a, '!document.querySelector(".cassino-teste").hidden && !document.querySelector(".ck-painel").hidden');

  // Clicker: começa com 1 caça-níquel no térreo; puxar alavanca soma F$; +F$ e +Evento funcionam.
  await until(a, 'document.querySelectorAll(".obj-domino").length === 1');
  await click(a, '.ck-slot');
  await click(a, '[data-ck-teste]');
  await until(a, 'Number(document.querySelector(".ck-fat").textContent.replace(/\\D/g, "")) >= 1000');
  await click(a, '[data-ck-teste]');
  await until(a, 'Number(document.querySelector(".ck-fat").textContent.replace(/\\D/g, "")) >= 10000');

  // Dispara evento de teste na tela, garante que está visível e coleta
  await click(a, '[data-ck-teste-ev]');
  await until(a, '(() => { const el = document.querySelector(".ck-chamado[data-ck-evento^=\\"-\\"]"); const r = el?.getBoundingClientRect(); return Boolean(r && r.width > 20 && r.height > 20); })()');
  await print(a, '1-evento-na-tela');
  // (pelo id do teste, negativo: um cliente sorteado de verdade pode entrar no meio)
  await click(a, '.ck-chamado[data-ck-evento^="-"]');
  await until(a, '!document.querySelector(".ck-chamado[data-ck-evento^=\\"-\\"]")');
  // o caça-níquel velho do boteco funciona no tapa
  const giros = () => js(a, 'Number((document.querySelector(".ck-slot-dica").textContent.match(/· ([\\d.]+) giros/) || [0, 0])[1])');
  const girosAntes = await giros();
  await click(a, '.ck-velha');
  for (let i = 0; i < 60 && await giros() <= girosAntes; i++) await wait(50);
  if (await giros() <= girosAntes) throw Error('O tapa no caça-níquel velho não girou');

  // Abre a Loja do cassino: compra dominó (com 5 chega a 2ª mesa) e uma sinuca em F$, confere abas Conquistas, Prédio, Câmbio e Salão/bar.
  const saldo = () => js(a, 'Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, ""))');
  const saldoAntesCambio = await saldo();
  await click(a, '[data-abrir-loja]');
  await until(a, '!document.querySelector(".cassino-loja-modal").hidden && document.querySelector(".cassino-loja-titulo").textContent === "Loja do cassino"');
  await click(a, '.cassino-loja-modal [data-ck-loja-qtd][data-ck-qtd="10"]');
  await click(a, '.cassino-loja-modal [data-ck-comprar="domino"]');
  await until(a, 'document.querySelectorAll(".obj-domino").length === 2 && !document.querySelector(".boteco-gota")');
  await click(a, '.cassino-loja-modal [data-ck-loja-qtd][data-ck-qtd="1"]');
  await click(a, '.cassino-loja-modal [data-ck-comprar="sinuca"]');
  await until(a, 'document.querySelectorAll(".obj-sinuca").length === 1');
  // Aba Conquistas mostra conquistas e estrelas de faturamento
  await click(a, '[data-loja-aba="conquistasF"]');
  await until(a, 'Boolean(document.querySelector(".ck-conq-resumo"))');
  await print(a, 'loja-cassino-conquistas');

  // Aba Câmbio: troca F$ por coins e a carteira sobe
  await click(a, '[data-loja-aba="cambio"]');
  await until(a, 'Boolean(document.querySelector("[data-ck-cambio]"))');
  await click(a, '[data-ck-cambio]');
  await until(a, `Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, "")) > ${saldoAntesCambio}`);

  // Aba Salão e bar (coins): o bar já nasce aberto; ampliar o salão faz a carteira descer
  await click(a, '[data-loja-aba="salao"]');
  await until(a, 'Boolean(document.querySelector("[data-tipo=melhoria][data-id=salao]")) && !document.querySelector(".obj-bar").classList.contains("fechado")');
  await until(a, '[...document.querySelectorAll(".loja-linha-arte .arte-nova")].length >= 4 && [...document.querySelectorAll(".loja-linha-arte .arte-nova")].every(i => i.complete && i.naturalWidth === 24)');
  const saldoAntesSalao = await saldo();
  await click(a, '[data-tipo="melhoria"][data-id="salao"]');
  await until(a, `Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, "")) < ${saldoAntesSalao}`);
  await click(a, '[data-fechar-loja]');
  await until(a, 'document.querySelector(".cassino-loja-modal").hidden');

  // Cardápio do bar: abre em 2 colunas lado a lado e permite pôr itens sem esmagar
  await click(a, '.cassino-cardapio-btn');
  await until(a, '!document.querySelector(".cassino-ajuda-modal").hidden && Boolean(document.querySelector(".cardapio-cols"))');
  await until(a, 'document.querySelector(".cardapio-col-por").getBoundingClientRect().height > 150');
  await print(a, '1-cardapio-2cols');
  await click(a, '[data-fechar-ajuda]');
  await until(a, 'document.querySelector(".cassino-ajuda-modal").hidden');

  // Abre o 1º andar (injeta F$ até alcançar) e confere o tema próprio (tapete vermelho + parede preta)
  for (let k = 0; k < 3; k++) { await click(a, '[data-ck-teste]'); await wait(120); }
  await until(a, 'Boolean(document.querySelector(".ck-painel [data-ck-andar]:not([aria-disabled=true])"))');
  await click(a, '.ck-painel [data-ck-andar]');
  await until(a, 'document.querySelector(".cassino-sala").dataset.andar === "a1" && document.querySelector(".cassino-sala").dataset.chao === "vermelho" && document.querySelector(".cassino-sala").dataset.parede === "preta"');
  await print(a, '1-andar-bairro');
  // Volta pro térreo pelo elevador
  await click(a, '[data-ck-andar-ir="terreo"]');
  await until(a, 'document.querySelector(".cassino-sala").dataset.andar === "terreo"');
  await print(a, '1-cassino');

  // Amigos aberto direto do salão, antes de passar pela fazenda: a lista tem que chegar sozinha
  await click(a, '[data-cena-aba="amigos"]');
  await until(a, 'Boolean(document.querySelector(".cassino-cena[data-cena=amigos] [data-visitar=demo-gg]"))');
  if (!await js(a, 'document.querySelector(".fz-painel").hidden')) throw Error('O menu da fazenda apareceu nos Amigos');
  await print(a, '1-amigos');
  await click(a, '[data-cena-aba="cassino"]');

  // Fazenda 6.0: começa no Marco 1 com 5 canteiros livres; planta, pula 1 h, colhe e testa barraquinha/balcão/celeiro.
  await click(a, '[data-cena-aba="roca"]');
  await until(a, 'document.querySelectorAll(".faz-canteiro:not(.bloqueado)").length === 5');
  await until(a, '!document.querySelector(".cassino-sala").offsetWidth && !document.querySelector(".cassino-celeiro").hidden && document.querySelectorAll(".obj-barraquinha").length === 1 && document.querySelectorAll(".obj-celeiro").length === 1');
  await js(a, 'document.querySelector(".cassino-abrir-loja").click();void 0'); // fechada ela não se redesenha: confere aberta
  await until(a, '!document.querySelector(".cassino-loja-modal").hidden && document.querySelector(".cassino-loja-titulo").textContent === "Loja da fazenda"');
  await js(a, 'document.querySelector("[data-fechar-loja]").click();void 0');
  await until(a, 'document.querySelector(".cassino-loja-modal").hidden');
  for (const idx of [0, 1, 2, 3]) {
    await click(a, `.faz-canteiro[data-canteiro="${idx}"]`);
    await until(a, '!document.querySelector(".cassino-sementes").hidden');
    if (idx === 0) await print(a, '2-sementes');
    await click(a, '.cassino-sementes [data-semente="trigo"]');
    await until(a, `!document.querySelector('.faz-canteiro[data-canteiro="${idx}"]').classList.contains("vazio")`);
  }
  // Com a semente na mão aparece a barra: a tecla troca a semente e o botão direito solta
  await until(a, 'document.querySelector(".semente-hotbar-slot.ativo")?.dataset.escolherSementeMao === "trigo"');
  if (!(await js(a, 'getComputedStyle(document.querySelector(".cassino-semente-mao")).borderImageSource')).includes('painel-fazenda')) throw Error('A barra de sementes está sem moldura');
  await js(a, 'document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "2", bubbles: true }));void 0');
  await until(a, 'document.querySelector(".semente-hotbar-slot.ativo").dataset.escolherSementeMao === "milho"');
  await click(a, '[data-escolher-semente-mao="trigo"]');
  await until(a, 'document.querySelector(".semente-hotbar-slot.ativo").dataset.escolherSementeMao === "trigo"');
  await js(a, 'document.querySelector(".cassino-fazenda").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));void 0');
  await until(a, 'document.querySelector(".cassino-semente-mao").hidden');
  await click(a, '[data-pular="3600000"]');
  await until(a, 'document.querySelector(".faz-canteiro[data-canteiro=\\"0\\"]").classList.contains("pronto")');
  // Colhe os 3 trigos prontos (na 6.0 colher replanta automaticamente e guarda no celeiro)
  for (const idx of [0, 1, 2, 3]) {
    await click(a, `.faz-canteiro[data-canteiro="${idx}"]`);
    await until(a, `!document.querySelector('.faz-canteiro[data-canteiro="${idx}"]').classList.contains("pronto")`);
  }
  await until(a, 'document.querySelector(".cassino-celeiro").textContent.includes("Trigo")');
  // Sobe pro Marco 2 pra liberar fazendeiro, carga e moinho/galinheiro
  await click(a, '[data-subir-marco-teste="1"]');
  await until(a, 'Boolean(document.querySelector(".obj-moinho")) && Boolean(document.querySelector(".obj-galinheiro"))');
  // o aviso do marco novo mostra o que liberou, mesmo com o app sem foco (as animações começam invisíveis)
  await until(a, 'Boolean(document.querySelector(".cassino-marco-modal.aberto"))');
  await until(a, '[...document.querySelectorAll(".cassino-marco-modal li")].length > 0 && [...document.querySelectorAll(".cassino-marco-modal li")].every(li => getComputedStyle(li).opacity === "1")');
  await print(a, '3-marco');
  await click(a, '[data-fechar-marco]');
  await print(a, '3-roca-marco2');

  // Barraquinha: abre painel e testa aba Barraquinha (pôr à venda e tirar) e Balcão
  await click(a, '.obj-barraquinha');
  await until(a, '!document.querySelector(".cassino-painel-faz").hidden');
  await click(a, '.cassino-painel-faz [data-barraca-aba="balcao"]');
  await until(a, 'document.querySelectorAll(".cassino-painel-faz .cassino-balcao [data-dispensar]").length >= 1');
  await click(a, '.cassino-painel-faz [data-dispensar="0"]');
  await until(a, 'document.querySelector(".cassino-painel-faz .cassino-balcao li").textContent.includes("Próximo cliente em")');
  await click(a, '[data-fechar-painel-faz]');
  await until(a, 'document.querySelector(".cassino-painel-faz").hidden');

  // Moinho: abre painel e produz farinha (usa o trigo que acabamos de colher)
  await click(a, '.obj-moinho');
  await until(a, '!document.querySelector(".cassino-painel-faz").hidden && document.querySelector(".cassino-painel-faz").textContent.includes("Moinho")');
  await click(a, '.cassino-painel-faz [data-produzir="farinha"]');
  await until(a, 'document.querySelectorAll(".cassino-painel-faz .slot:not(.vazio)").length === 1');
  await click(a, '[data-fechar-painel-faz]');
  await until(a, 'document.querySelector(".cassino-painel-faz").hidden');

  // Editar fazenda (6.0): move o celeiro e salva
  await click(a, '.cassino-editar-faz');
  await until(a, 'document.querySelector(".cassino-fazenda").classList.contains("editando")');
  const yCelAntes = Number(await js(a, 'document.querySelector(".obj-celeiro").style.getPropertyValue("--y")'));
  await js(a, '{ const o = document.querySelector(".obj-celeiro"); o.focus(); o.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })); } void 0');
  await until(a, `Number(document.querySelector(".obj-celeiro").style.getPropertyValue("--y")) === ${yCelAntes + 1}`);
  await click(a, '.cassino-editar-faz');
  await until(a, '!document.querySelector(".cassino-fazenda").classList.contains("editando")');

  // Amigos de mentira: visitar o GG pela barra de amigos e ajudar
  await click(a, '[data-friend-dock-toggle]');
  await until(a, 'Boolean(document.querySelector(".friend-dock [data-visitar=demo-gg]"))');
  await print(a, '4-amigos');
  await click(a, '[data-cena-aba="cassino"]');
  await click(a, '.ck-pisos [data-ck-andar-ir="a1"]'); // sai do 1º andar e tem que voltar pra ele
  await click(a, '.friend-dock [data-visitar="demo-gg"]');
  await until(a, '!document.querySelector(".cassino-visitando").hidden && document.querySelectorAll(".obj-sinuca").length >= 2');
  const antesAjuda = await saldo();
  await click(a, '.cassino-ajudar');
  await until(a, 'document.querySelector(".cassino-ajudar").disabled');
  await until(a, `Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, "")) > ${antesAjuda}`);
  await print(a, '5-visita-gg');
  // Na visita dá pra subir nos andares que o amigo abriu, sem o painel nem os eventos de quem visita
  if (await js(a, 'document.querySelectorAll(".ck-pisos .ck-piso").length') !== 3) throw Error('A visita não mostra os 3 andares do GG');
  if (!await js(a, 'document.querySelector(".ck-painel").hidden')) throw Error('O painel da alavanca apareceu na visita');
  await click(a, '.ck-pisos [data-andar="a2"]');
  await until(a, 'document.querySelector(".ck-placa-andar").dataset.andar === "a2" && document.querySelectorAll(".obj-poker").length >= 1 && !document.querySelector(".obj-sinuca")');
  await print(a, '5-visita-gg-andar2');
  await click(a, '.cassino-voltar');
  await until(a, 'document.querySelector(".ck-placa-andar").dataset.andar === "a1" && !document.querySelector(".ck-painel").hidden'); // volta pro andar em que você estava
  await click(a, '.ck-pisos [data-ck-andar-ir="terreo"]');
  await until(a, 'document.querySelector(".cassino-visitando").hidden');
  await click(a, '[data-friend-dock-toggle]'); // aberta, a barra de amigos tapa o salão

  // Editar o salão: mover + girar a sinuca com R, bônus ao arrastar e conferir gravação no disco
  await click(a, '[data-cena-aba="cassino"]');
  await until(a, '!document.querySelector(".cassino-sala").hidden');
  await click(a, '.cassino-editar');
  await until(a, 'document.querySelector(".cassino-sala").classList.contains("editando")');
  // Arrumação minimiza e volta (o redesenho troca o botão no meio do clique e ele já contou duas vezes)
  await until(a, '!document.querySelector(".ck-guardadas").hidden && Boolean(document.querySelector("[data-ck-g-toggle]"))');
  await click(a, '[data-ck-g-toggle]');
  await until(a, 'document.querySelector(".ck-guardadas").classList.contains("recolhida") && !document.querySelector(".ck-guardadas ul")', 20);
  await click(a, '[data-ck-g-toggle]');
  await until(a, '!document.querySelector(".ck-guardadas").classList.contains("recolhida")', 20);
  // e arrasta pra qualquer canto, com o mouse de verdade: o que estava atrás fica livre, e ela lembra o lugar
  const caixaG = () => js(a, '(() => { const r = document.querySelector(".ck-guardadas").getBoundingClientRect(), c = document.querySelector(".ck-camada").getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: r.width, h: r.height, dentro: r.x >= c.x - 1 && r.y >= c.y - 1 && r.right <= c.right + 1 && r.bottom <= c.bottom + 1 }; })()');
  const puxarG = async (dx, dy) => {
    const g = await caixaG(), x = g.x + 30, y = g.y + 16, c = a.webContents;
    c.sendInputEvent({ type: 'mouseMove', x, y }); c.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 });
    for (const p of [.3, .7, 1]) c.sendInputEvent({ type: 'mouseMove', x: Math.max(0, Math.round(x + dx * p)), y: Math.max(0, Math.round(y + dy * p)), modifiers: ['leftButtonDown'] });
    c.sendInputEvent({ type: 'mouseUp', x: Math.max(0, x + dx), y: Math.max(0, y + dy), button: 'left', clickCount: 1 }); await wait(150);
  };
  const canto = await caixaG(); await print(a, '7-arrumacao-canto');
  await puxarG(-260, -150); const movida = await caixaG(); await print(a, '7-arrumacao-movida');
  if (Math.abs(movida.x - canto.x + 260) > 2 || Math.abs(movida.y - canto.y + 150) > 2) throw Error('A Arrumação não acompanhou o mouse: ' + JSON.stringify([canto, movida]));
  if (await js(a, `Boolean(document.elementFromPoint(${Math.round(canto.x + canto.w - 20)}, ${Math.round(canto.y + canto.h - 20)})?.closest('.ck-guardadas'))`)) throw Error('O canto continuou tapado');
  await click(a, '[data-salao-cancelar]'); await until(a, 'document.querySelector(".ck-guardadas").hidden');
  await click(a, '.cassino-editar'); await until(a, '!document.querySelector(".ck-guardadas").hidden');
  const voltou = await caixaG(); if (voltou.x !== movida.x || voltou.y !== movida.y) throw Error('A Arrumação esqueceu o lugar');
  await puxarG(-3000, -3000); if (!(await caixaG()).dentro) throw Error('A Arrumação saiu da cena');
  await click(a, '[data-ck-g-toggle]'); await wait(100); if (!(await caixaG()).dentro) throw Error('Minimizada, a Arrumação saiu da cena');
  await puxarG(3000, 3000); await click(a, '[data-ck-g-toggle]'); await wait(100); if (!(await caixaG()).dentro) throw Error('Aberta de novo, a Arrumação saiu da cena');
  // elevador recolhido não prende os andares em tela estreita, onde o botão some
  await click(a, '[data-ck-elev-toggle]');
  if (await js(a, 'getComputedStyle(document.querySelector(".ck-pisos")).display') !== 'none') throw Error('O elevador não recolheu');
  a.setSize(740, 960); await wait(300);
  if (await js(a, 'getComputedStyle(document.querySelector(".ck-pisos")).display') === 'none') throw Error('Os andares sumiram em tela estreita');
  a.setSize(1440, 960); await wait(300);
  await click(a, '[data-ck-elev-toggle]');
  const botoesOk = await js(a, 'Boolean(document.querySelector(".obj-sinuca .cassino-btn-girar")) && !document.querySelector(".obj-engradado .cassino-btn-girar")');
  if (!botoesOk) throw Error('Botão de girar errado nas peças');
  const yAntes = Number(await js(a, 'document.querySelector(".obj-sinuca[data-i=\\"0\\"]").style.getPropertyValue("--y")'));
  for (let k = 1; k <= 4; k++) { // sobe: em pé, lá embaixo, ela bate na porta
    await js(a, '{ const o = document.querySelector(".obj-sinuca[data-i=\\"0\\"]"); o.focus(); o.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); } void 0');
    await until(a, `document.querySelector(".obj-sinuca[data-i=\\"0\\"]").style.getPropertyValue("--y") === "${yAntes - k}"`);
  }
  await js(a, '{ const o = document.querySelector(".obj-sinuca[data-i=\\"0\\"]"); o.focus(); o.dispatchEvent(new KeyboardEvent("keydown", { key: "r", bubbles: true })); } void 0');
  await until(a, 'document.querySelector(".obj-sinuca[data-i=\\"0\\"]").dataset.giro === "1"');
  // arrastar o dominó pra longe das outras mesas mostra a queda na hora (procura um canto que perca o bônus)
  // (a barra de edição cobre o alto do salão nesta janela: desce a mesa pelo teclado até o mouse alcançar)
  let alcanca = false;
  for (let k = 0; k < 40 && !alcanca; k++) {
    alcanca = await js(a, `(() => { const o = document.querySelector('.obj-domino[data-i="1"]'), r = o.querySelector('img').getBoundingClientRect();
      if (o.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) return true;
      o.focus(); o.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); return false; })()`);
    await wait(30);
  }
  if (!alcanca) { await print(a, '7-sem-alcance'); throw Error('O mouse não alcança o dominó no editor'); }
  const centro = await js(a, '(() => { const r = document.querySelector(".obj-domino[data-i=\\"1\\"] img").getBoundingClientRect(), s = document.querySelector(".cassino-sala").getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), cantos: [[.68, .75], [.9, .9], [.1, .9], [.9, .5], [.1, .5]].map(([x, y]) => [Math.round(s.x + s.width * x), Math.round(s.y + s.height * y)]) }; })()');
  const mouse = (type, x, y, aperta) => a.webContents.sendInputEvent({ type, x, y, button: 'left', clickCount: 1, modifiers: aperta ? ['leftButtonDown'] : [] });
  mouse('mouseMove', centro.x, centro.y); mouse('mouseDown', centro.x, centro.y, true);
  let caiu = null;
  for (const [x, y] of centro.cantos) {
    mouse('mouseMove', x, y, true); await wait(300);
    caiu = [x, y];
    if (await js(a, 'Boolean(document.querySelector(".arrastando") && document.querySelector(".ck-dif.desce"))')) break;
    caiu = null;
  }
  await print(a, '7-arrastando');
  if (!caiu) throw Error('Afastar o dominó não mostrou a queda do bônus');
  mouse('mouseUp', ...caiu);
  await until(a, '!document.querySelector(".arrastando")'); // a queda continua à vista: é rascunho até salvar
  await print(a, '7-editar');
  await click(a, '[data-salao-salvar]');
  await until(a, '!document.querySelector(".cassino-sala").classList.contains("editando")');

  // Fecha e reabre o Seu cassino e confere no cassino.json que o giro foi guardado
  await click(a, '#voltar-21');
  await until(a, 'document.querySelector("#mesa-21").hidden');
  await click(a, '#btn-atividades');
  await until(a, '!document.querySelector("#salao-jogos").hidden');
  await click(a, '.salao-cartao[data-jogo="cassino"]');
  await until(a, '!document.querySelector("#jogo-cassino").hidden && document.querySelector(".obj-sinuca[data-i=\\"0\\"]")?.dataset.giro === "1"');
  await wait(1200);
  const salvoDisco = JSON.parse(await fs.readFile(path.join(process.env.TELINHA_DATA_DIR, 'cassino.json'), 'utf8'));
  const jogCast = Object.values(salvoDisco.jogadores).find(j => j.nome === 'Cast');
  if (jogCast?.estado?.layout?.sinuca?.[0]?.[2] !== 1) throw Error('Servidor não gravou o giro no disco');

  // Em 1080p o cassino cabe sem rolar a mesa
  const c = await open('Caio', 1920, 1080);
  await click(c, '.salao-cartao[data-jogo="cassino"]');
  await until(c, '!document.querySelector(".cassino-jogo").hidden && document.querySelector(".cassino-sala").offsetWidth > 0');
  await wait(400);
  const rola = await js(c, 'const m = document.querySelector("#mesa-21"); m.scrollHeight - m.clientHeight');
  if (rola > 1) throw Error('A mesa rola ' + rola + ' px em 1080p');
  await print(c, '8-1080p');
  // Placar e alavanca parados em tela alta; em qualquer altura dá pra chegar no botão de comprar
  await c.webContents.insertCSS('.tut, .cassino-toasts, .cassino-teste, .ck-teste-barra { display: none !important; }');
  for (const [l, h] of [[1920, 1080], [1536, 816], [1366, 768], [1280, 720], [1100, 640]]) {
    c.setSize(l, h); await wait(350);
    const r = await js(c, `(() => { const b = document.querySelector('.ck-painel [data-ck-comprar]'), topo = document.querySelector('.ck-placar').getBoundingClientRect().top;
      b.scrollIntoView({ block: 'center', behavior: 'instant' });
      const q = b.getBoundingClientRect(), fixo = Math.abs(document.querySelector('.ck-placar').getBoundingClientRect().top - topo) < 1;
      const ok = b.contains(document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2));
      document.querySelector('.ck-compras').scrollTop = document.querySelector('.cassino-lado').scrollTop = 0;
      return { ok, fixo }; })()`);
    if (!r.ok) throw Error(`Não dá pra comprar pelo painel em ${l}x${h}`);
    if (h === 1080 && !r.fixo) throw Error('O placar rolou junto com a lista em 1080p');
  }
  c.setSize(1920, 1080); await wait(350);
  // No Vidro, a Loja passa por cima da coluna de Membros
  await js(c, 'window.aplicarVisual("vidro");void 0');
  await click(c, '[data-abrir-loja]');
  await until(c, '!document.querySelector(".cassino-loja-modal").hidden');
  if (!await js(c, '(() => { const m = document.querySelector(".server-members").getBoundingClientRect(); return m.width > 50 && document.querySelector(".cassino-loja-modal").contains(document.elementFromPoint(m.x + m.width / 2, m.y + m.height / 2)); })()')) throw Error('Os Membros ficaram por cima da Loja no Vidro');
  await click(c, '[data-fechar-loja]');
  await js(c, 'window.aplicarVisual("classico");void 0');
  // Árvore das estrelas: aprende pelo caminho, a copa trava a outra, dá zoom, arrasta e marca o replantio
  for (let i = 0; i < 2; i++) { await click(c, '[data-injetar-teste="estrelas"]'); await wait(150); }
  await click(c, '[data-abrir-loja]');
  await click(c, '[data-loja-aba="estrelas"]');
  await until(c, 'document.querySelectorAll(".arv-no").length === 47 && [...document.querySelectorAll(".arv-no img")].every(i => i.complete && i.naturalWidth === 24)');
  await print(c, '8-arvore-vazia');
  const estrelas = 'Number(document.querySelector(".arv-raiz").textContent.replace(/\\D/g, ""))';
  let tem = 20;
  for (const [id, custo] of [['alavanca', 1], ['mesas', 1], ['troco', 1], ['cofre', 1], ['calo', 2], ['socio', 2], ['heranca', 3], ['copa_mao', 5], ['quente', 2], ['fama', 1], ['canteiros', 1]]) {
    await click(c, `[data-no-arvore="${id}"]`);
    await click(c, `[data-legado="${id}"]`);
    await until(c, `${estrelas} === ${tem -= custo}`);
  }
  await click(c, '[data-no-arvore="copa_bar"]');
  if (!/tranca Magnata/.test(await js(c, 'document.querySelector(".arv-escolha").textContent'))) throw Error('A copa não avisa o que ela tranca');
  await click(c, '[data-no-arvore="copa_casa"]');
  await until(c, 'Boolean(document.querySelector("[data-no-arvore=copa_casa] .arv-preco svg"))');
  if (!/uma copa por galho/.test(await js(c, 'document.querySelector(".arv-trava").textContent'))) throw Error('A 2ª copa do galho não travou');
  await click(c, '[data-arv-zoom="0"]');
  const fora = await js(c, '(() => { const s = document.querySelector(".arv-janela").getBoundingClientRect(); return [...document.querySelectorAll(".arv-no")].filter(n => { const r = n.getBoundingClientRect(); return r.left < s.left || r.right > s.right || r.top < s.top || r.bottom > s.bottom; }).map(n => n.dataset.noArvore); })()');
  if (fora.length) throw Error('Ver a árvore toda deixou poderes de fora: ' + fora);
  await print(c, '8-arvore-toda');
  // arrastar começando em cima de um poder anda o mapa e não troca o poder escolhido
  await click(c, '[data-arv-zoom="1.25"]'); await click(c, '[data-arv-zoom="1.25"]'); await click(c, '[data-arv-zoom="1.25"]');
  const antesMapa = await js(c, 'document.querySelector(".arv-mapa").style.transform');
  const p0 = await js(c, '(() => { const r = document.querySelector("[data-no-arvore=missao]").getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; })()');
  const rato = (type, x, y, aperta) => c.webContents.sendInputEvent({ type, x, y, button: 'left', clickCount: 1, modifiers: aperta ? ['leftButtonDown'] : [] });
  rato('mouseMove', p0.x, p0.y); rato('mouseDown', p0.x, p0.y, true); rato('mouseMove', p0.x + 40, p0.y + 30, true); rato('mouseMove', p0.x + 90, p0.y + 60, true); rato('mouseUp', p0.x + 90, p0.y + 60);
  await until(c, `document.querySelector(".arv-mapa").style.transform !== ${JSON.stringify(antesMapa)}`);
  await wait(150);
  if (await js(c, 'document.querySelector(".arv-no[aria-pressed=true]").dataset.noArvore') !== 'copa_casa') throw Error('Arrastar o mapa trocou o poder escolhido');
  await click(c, '[data-replantar="1"]');
  await until(c, 'Boolean(document.querySelector("[data-replantar=\\"0\\"]"))');
  await print(c, '8-arvore');

  // Tema claro e celular
  const b = await open('Bia', 420, 860, 'claro');
  await click(b, '.salao-cartao[data-jogo="cassino"]');
  await until(b, '!document.querySelector(".cassino-jogo").hidden');
  await print(b, '6-celular-claro');

  // Sem call: a barra lateral abre o salão; as mesas ficam apagadas e o Seu cassino funciona
  const d = await open('Dora', 1440, 960, null, true);
  await until(d, '!appState.currentChannelId && document.querySelector("#voltar-21").textContent === "Fechar"');
  await until(d, '["21", "poker", "roleta", "apostas"].every(j => document.querySelector(`.salao-cartao[data-jogo="${j}"]`).getAttribute("aria-disabled") === "true")');
  await click(d, '.salao-cartao[data-jogo="21"]');
  await wait(300);
  if (await js(d, '!document.querySelector("#jogo-21").hidden')) throw Error('A mesa de 21 abriu fora da call.');
  await click(d, '.salao-cartao[data-jogo="cassino"]');
  await until(d, '!document.querySelector("#jogo-cassino").hidden && !document.querySelector(".cassino-jogo").hidden');
  await click(d, '.ck-slot');
  await click(d, '#voltar-salao');
  await until(d, '!document.querySelector("#salao-jogos").hidden');
  // 2º caça-níquel (Portais 7×7 Fire Portals): abre fora da call, mostra grade 7×7 e gira
  await click(d, '.salao-cartao[data-jogo="portais"]');
  await until(d, '!document.querySelector("#jogo-portais").hidden && document.querySelectorAll(".portais-cel").length === 49');
  await click(d, '.portais-turbo');
  await click(d, '.portais-girar');
  await until(d, 'document.querySelectorAll(".portais-hist-item").length === 1');
  await print(d, '9-portais');
  await click(d, '#voltar-salao');
  await until(d, '!document.querySelector("#salao-jogos").hidden');
  // Xadrez: abre fora da call no Desafio do Chefão, inicia treino, faz e2->e4 e espera resposta do Bot
  await click(d, '.salao-cartao[data-jogo="xadrez"]');
  await until(d, '!document.querySelector("#jogo-xadrez").hidden && document.querySelectorAll(".xd-casa").length === 64');
  await click(d, '[data-xd-bot-valendo="0"][data-xd-cor="w"]');
  await until(d, 'document.querySelector(".xadrez-status").textContent.includes("Sua vez")');
  await click(d, '.xd-casa[data-casa="52"]'); // e2
  await until(d, 'Boolean(document.querySelector(".xd-casa[data-casa=\\"36\\"] .xd-alvo"))'); // e4 é alvo válido
  await click(d, '.xd-casa[data-casa="36"]'); // e4
  await until(d, 'document.querySelectorAll(".xd-lances-lista [data-xd-ply]").length >= 2', 12000);
  await print(d, '10-xadrez');
  await click(d, '#voltar-21');
  await until(d, 'document.querySelector("#mesa-21").hidden && document.querySelector("#atividades-open").getAttribute("aria-expanded") === "false"');

  if (errors.length) throw Error('Erros na interface: ' + errors.join(' | '));
  console.log('Cassino ok');
  app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
