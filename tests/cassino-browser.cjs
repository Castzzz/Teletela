// Seu cassino de ponta a ponta: duas contas, comprar, coletar, plantar, colher, visitar e ajudar.
// Rodar: env -u DISPLAY WAYLAND_DISPLAY=teletela-teste-sem-monitor /usr/lib/electron42/electron \
//   --ozone-platform=headless --disable-gpu tests/cassino-browser.cjs
// Com PRINTS=/alguma/pasta, salva prints. Liga o servidor de teste (pular o tempo, amigos de mentira).
const { app, BrowserWindow } = require('electron');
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
const click = (win, selector) => js(win, `document.querySelector(${JSON.stringify(selector)}).click();void 0`);
const PRINTS = process.env.PRINTS;
async function print(win, nome) {
  if (!PRINTS) return;
  await wait(900);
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
  // com conta, o salão não pede pra entrar na conta (o Codex viu o aviso numa conta logada)
  await until(a, 'document.querySelector(".salao-nota").hidden');
  await until(a, 'document.querySelector(".salao-cartao[data-jogo=cassino] .salao-status").textContent.includes("primeira máquina")');
  await print(a, '0-salao');
  await click(a, '.salao-cartao[data-jogo="cassino"]');
  await until(a, '!document.querySelector("#jogo-cassino").hidden && !document.querySelector(".cassino-jogo").hidden');
  if (await js(a, 'document.querySelector("#titulo-21").textContent') !== 'Seu cassino') throw Error('Título errado');
  await until(a, '!document.querySelector(".cassino-teste").hidden');

  // Abre a loja do cassino e compra 6 caça-níqueis: a carteira do cabeçalho acompanha.
  const saldo = () => js(a, 'Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, ""))');
  const antes = await saldo();
  await click(a, '[data-abrir-loja]');
  await until(a, '!document.querySelector(".cassino-loja-modal").hidden && document.querySelector(".cassino-loja-titulo").textContent === "Loja do cassino"');
  for (let i = 0; i < 6; i++) {
    await click(a, '[data-tipo="maquina"][data-id="caca"]');
    await until(a, `document.querySelectorAll(".cassino-slot:not(.grande)").length === ${i + 1}`);
  }
  // Com o salão cheio, mostra o preço da próxima (desabilitado) com a dica "Amplie o salão".
  await until(a, 'document.querySelector("[data-tipo=maquina][data-id=caca]").disabled && /\\d/.test(document.querySelector("[data-tipo=maquina][data-id=caca]").textContent) && document.querySelector(".cassino-loja-lista").textContent.includes("Amplie o salão")');
  await print(a, 'loja-cassino');
  if (PRINTS) for (const aba of ['predio', 'equipe', 'decoracao', 'estrelas']) {
    await click(a, `[data-loja-aba="${aba}"]`); await print(a, 'loja-cassino-' + aba);
  }
  if (PRINTS) await click(a, '[data-loja-aba="maquinas"]');
  await click(a, '[data-fechar-loja]');
  await until(a, 'document.querySelector(".cassino-loja-modal").hidden');
  if (await saldo() >= antes) throw Error('A carteira não desceu');
  await click(a, '[data-pular="3600000"]');
  await until(a, 'Number(document.querySelector(".cassino-cofre-valor").textContent) >= 18');
  await print(a, '1-cassino');
  await click(a, '.cassino-coletar');
  await until(a, 'document.querySelector(".cassino-cofre-valor").textContent === "0"');

  // Fazenda: planta milho no primeiro canteiro e nos vazios, pula 1 hora e colhe tudo.
  await click(a, '[data-cena-aba="roca"]');
  await until(a, 'document.querySelectorAll(".faz-canteiro:not(.bloqueado)").length === 3 && document.querySelectorAll(".faz-canteiro.bloqueado").length === 17');
  // a cena do cassino some e os canteiros têm o estilo da fazenda; começa com a barraquinha na cena e coluna enxuta
  await until(a, '!document.querySelector(".cassino-sala").offsetWidth && document.querySelector(".faz-canteiro").offsetWidth >= 20 && !document.querySelector(".cassino-celeiro").hidden && !document.querySelector(".cassino-lado .cassino-barraca") && !document.querySelector(".cassino-lado .cassino-balcao") && !document.querySelector(".cassino-lado .cassino-encomendas") && document.querySelector(".cassino-loja-titulo").textContent === "Loja da fazenda" && document.querySelectorAll(".faz-obj").length === 2 && document.querySelectorAll(".obj-barraquinha").length === 1 && document.querySelectorAll(".obj-celeiro").length === 1');
  await click(a, '.faz-canteiro[data-canteiro="0"]');
  await until(a, '!document.querySelector(".cassino-sementes").hidden');
  await print(a, '2-sementes');
  await click(a, '.cassino-sementes [data-semente="milho"]');
  await until(a, '!document.querySelector(".faz-canteiro[data-canteiro=\\"0\\"]").classList.contains("vazio")');
  await click(a, '[data-roca="plantar"]');
  await until(a, '!document.querySelector(".cassino-sementes").hidden');
  await click(a, '.cassino-sementes [data-semente="milho"][data-modo="vazios"]');
  await until(a, '!document.querySelector(".faz-canteiro.vazio")');
  // o fazendeiro colhe e replanta sozinho: 1 h = 12 pipocas por canteiro
  await click(a, '[data-pular="3600000"]');
  await until(a, 'document.querySelector(".cassino-celeiro").textContent.includes("36 de 60") && !document.querySelector(".faz-canteiro.vazio")');
  // balões pixel em cima da barraquinha avisando balcão e encomenda pronta
  await until(a, 'Boolean(document.querySelector(".faz-balao[data-abrir-construcao=barraquinha][data-abrir-aba=balcao]")) && Boolean(document.querySelector(".faz-balao.pronto[data-abrir-construcao=barraquinha][data-abrir-aba=encomendas]"))');
  await print(a, '3-roca-pronta');
  // 6.0: a aba Encomendas virou a Carga (caminhão com caixas). O balão abre o painel direto nela.
  await click(a, '.faz-balao[data-abrir-construcao="barraquinha"][data-abrir-aba="encomendas"]');
  await until(a, '!document.querySelector(".cassino-painel-faz").hidden && document.querySelectorAll(".cassino-painel-faz .carga-caixas .carga-caixa").length >= 3');
  await print(a, 'barraca-carga');
  // pedir ajuda (!) numa caixa: vira o selo "!" e some o botão (limite de CARGA.maxAjudas por carga)
  await click(a, '.cassino-painel-faz [data-pedir-ajuda-caixa="0"]');
  await until(a, 'Boolean(document.querySelector(".cassino-painel-faz .carga-caixa.ajuda .caixa-badge-ajuda"))');
  // aba Balcão: vizinhos esperando e dispensar/atender funcionam
  await click(a, '.cassino-painel-faz [data-barraca-aba="balcao"]');
  await until(a, 'document.querySelectorAll(".cassino-painel-faz .cassino-balcao [data-dispensar]").length === 3');
  await print(a, 'barraca-balcao');
  await click(a, '.cassino-painel-faz [data-dispensar="0"]');
  await until(a, 'document.querySelector(".cassino-painel-faz .cassino-balcao li").textContent.includes("Próximo vizinho em")');
  // aba Barraquinha: pôr item à venda pelo formulário e tirar
  await click(a, '.cassino-painel-faz [data-barraca-aba="barraca"]');
  await until(a, 'Boolean(document.querySelector(".cassino-painel-faz [data-barraca-vaga=\\"0\\"]"))');
  await click(a, '.cassino-painel-faz [data-barraca-vaga="0"]');
  await until(a, '!document.querySelector(".cassino-sementes").hidden && Boolean(document.querySelector(".cassino-sementes .barraca-form"))');
  await print(a, 'barraca-por-a-venda');
  // 5.2.4: apagar o preço deixa o campo vazio (não volta sozinho) e trava o botão; digitar libera
  const digitar = (campo, v) => js(a, `{ const i = document.querySelector('.cassino-sementes [data-campo="${campo}"]'); i.value = ${JSON.stringify(v)}; i.dispatchEvent(new Event('input', { bubbles: true })); } void 0`);
  await digitar('preco', '');
  await until(a, 'document.querySelector(".cassino-sementes [data-campo=preco]").value === "" && document.querySelector(".cassino-sementes [data-por-barraca]").disabled');
  await digitar('preco', '1');
  await until(a, '!document.querySelector(".cassino-sementes [data-por-barraca]").disabled');
  await print(a, 'barraca-preco-livre');
  await click(a, '.cassino-sementes [data-por-barraca="0"]');
  await until(a, 'document.querySelector(".cassino-sementes").hidden && Boolean(document.querySelector(".cassino-painel-faz [data-tirar-barraca=\\"0\\"]"))');
  await print(a, 'barraca-vendendo');
  await click(a, '.cassino-painel-faz [data-tirar-barraca="0"]');
  await until(a, 'Boolean(document.querySelector(".cassino-painel-faz [data-barraca-vaga=\\"0\\"]"))');
  await click(a, '[data-fechar-painel-faz]');
  await until(a, 'document.querySelector(".cassino-painel-faz").hidden');
  // 5.2.4: vender parte do celeiro: o botão abre o balão com a quantidade (começa em tudo)
  // 6.0: o trigo vem antes no celeiro; lê a linha do milho
  const linhaMilho = 'document.querySelector(".cassino-celeiro [data-vender=milho]").closest("li").querySelector("b")';
  const milho = () => js(a, `Number(${linhaMilho}.textContent.replace(/\\D/g, ""))`);
  const antesMilho = await milho();
  await click(a, '.cassino-celeiro [data-vender="milho"]');
  await until(a, `!document.querySelector(".cassino-sementes").hidden && document.querySelector(".cassino-sementes .venda-form [data-campo=qtd]").value === "${antesMilho}"`);
  await digitar('qtd', '5');
  await until(a, 'document.querySelector(".cassino-sementes [data-confirmar-venda]").textContent.startsWith("Vender 5 por")');
  await print(a, 'celeiro-vender-parte');
  await click(a, '.cassino-sementes [data-confirmar-venda]');
  await until(a, `document.querySelector(".cassino-sementes").hidden && Number(${linhaMilho}.textContent.replace(/\\D/g, "")) === ${antesMilho - 5}`);

  // Construções na fazenda: abrir loja da fazenda, comprar moinho e galinheiro, abrir painel e mover no modo Editar fazenda.
  await click(a, '[data-abrir-loja]');
  await until(a, '!document.querySelector(".cassino-loja-modal").hidden && document.querySelector(".cassino-loja-titulo").textContent === "Loja da fazenda"');
  await print(a, 'loja-fazenda');
  await click(a, '[data-tipo="fabrica"][data-id="moinho"]');
  await until(a, 'document.querySelectorAll(".obj-moinho").length === 1');
  // com o moinho construído, a vitrine mostra o Moinho maior (e o Tratador, sempre)
  await click(a, '[data-loja-aba="melhorias"]');
  await until(a, 'Boolean(document.querySelector("[data-tipo=melhoria][data-id=moinho]")) && Boolean(document.querySelector("[data-tipo=melhoria][data-id=tratador]"))');
  await print(a, 'loja-fazenda-moinho');
  await click(a, '[data-loja-aba="bichos"]');
  await until(a, 'Boolean(document.querySelector("[data-tipo=bicho][data-id=galinha]"))');
  await click(a, '[data-tipo="bicho"][data-id="galinha"]');
  await until(a, 'document.querySelectorAll(".obj-galinheiro").length === 1');
  await click(a, '[data-fechar-loja]');
  await until(a, 'document.querySelector(".cassino-loja-modal").hidden');
  // Clicar no moinho abre o painel dele e deixa produzir ração.
  await click(a, '.obj-moinho');
  await until(a, '!document.querySelector(".cassino-painel-faz").hidden && document.querySelector(".cassino-painel-faz").textContent.includes("Moinho")');
  await click(a, '.cassino-painel-faz [data-produzir="racao"]');
  await until(a, 'document.querySelectorAll(".cassino-painel-faz .slot:not(.vazio)").length === 1');
  // o forno mostra o que está assando, com o tempo embaixo
  await until(a, 'Boolean(document.querySelector(".cassino-painel-faz .slot.assando small")?.textContent.match(/\\d/))');
  await print(a, 'moinho-forno');
  await click(a, '[data-fechar-painel-faz]');
  await until(a, 'document.querySelector(".cassino-painel-faz").hidden');
  // Editar fazenda: seta pra baixo move o moinho uma célula e o servidor guarda.
  await click(a, '.cassino-editar-faz');
  await until(a, 'document.querySelector(".cassino-fazenda").classList.contains("editando")');
  const yFazAntes = Number(await js(a, 'document.querySelector(".obj-moinho[data-faz-i=\\"0\\"]").style.getPropertyValue("--y")'));
  await js(a, '{ const o = document.querySelector(".obj-moinho[data-faz-i=\\"0\\"]"); o.focus(); o.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })); } void 0');
  await until(a, `document.querySelector(".obj-moinho[data-faz-i=\\"0\\"]").style.getPropertyValue("--y") === "${yFazAntes + 1}"`);
  // o celeiro também move (era fixo até a 5.2)
  await js(a, '{ const o = document.querySelector(".obj-celeiro"); o.focus(); o.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })); } void 0');
  await until(a, 'document.querySelector(".obj-celeiro").style.getPropertyValue("--y") === "4"');
  await print(a, 'editar-fazenda-celeiro');
  await click(a, '.cassino-editar-faz');
  await until(a, '!document.querySelector(".cassino-fazenda").classList.contains("editando")');

  // Loja do cassino: abas (equipe).
  await click(a, '[data-cena-aba="cassino"]');
  await until(a, 'document.querySelector(".cassino-celeiro").hidden && document.querySelector(".cassino-loja-titulo").textContent === "Loja do cassino"');
  await click(a, '[data-abrir-loja]');
  await until(a, '!document.querySelector(".cassino-loja-modal").hidden');
  await click(a, '[data-loja-aba="equipe"]');
  await until(a, 'document.querySelector(".cassino-loja-lista").textContent.includes("Barman")');
  await click(a, '[data-fechar-loja]');
  await until(a, 'document.querySelector(".cassino-loja-modal").hidden');

  // Amigos de mentira (servidor de teste): visitar o GG e ajudar.
  await click(a, '[data-cena-aba="amigos"]');
  await until(a, 'document.querySelectorAll(".cassino-amigo").length === 3');
  await print(a, '4-amigos');
  await click(a, '[data-visitar="demo-gg"]');
  await until(a, '!document.querySelector(".cassino-visitando").hidden && document.querySelectorAll(".obj-poker").length === 2');
  if (await js(a, 'Boolean(document.querySelector(".cassino-lado .cassino-encomendas"))')) throw Error('Encomendas aparecem na coluna');
  const antesAjuda = await saldo();
  await click(a, '.cassino-ajudar');
  await until(a, 'document.querySelector(".cassino-ajudar").disabled');
  await until(a, `Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, "")) > ${antesAjuda}`);
  await print(a, '5-visita-gg');
  // Na visita, a aba Fazenda mostra as construções + barraquinha do amigo sem permitir editar;
  // clicar na barraquinha abre a compra (6.0: + aba de ajuda nas caixas !, sem Balcão/Correio).
  await click(a, '[data-cena-aba="roca"]');
  // 6.0: o GG tem celeiro, barraquinha, 5 fábricas e 4 cercados
  await until(a, 'document.querySelectorAll(".faz-obj").length >= 11 && document.querySelector(".cassino-editar-faz").hidden');
  await wait(800); await print(a, '5-visita-gg-fazenda');
  await click(a, '.obj-barraquinha');
  await until(a, '!document.querySelector(".cassino-painel-faz").hidden && document.querySelector(".cassino-painel-faz").textContent.includes("Barraquinha de GG") && !document.querySelector(".cassino-painel-faz [data-barraca-aba=balcao], .cassino-painel-faz [data-barraca-aba=correio]")');
  await print(a, 'barraca-visita');
  const saldoAntesCompra = await saldo();
  await click(a, '.cassino-painel-faz [data-comprar-vaga="0"]');
  await until(a, `Number(document.querySelector("#carteira-21").lastElementChild.textContent.replace(/\\D/g, "")) < ${saldoAntesCompra}`);
  await click(a, '[data-fechar-painel-faz]');
  await until(a, 'document.querySelector(".cassino-painel-faz").hidden');
  await click(a, '.cassino-voltar');
  await until(a, 'document.querySelector(".cassino-visitando").hidden');

  // Editar o salão: com o foco num caça-níquel, a seta pra baixo move uma célula, R gira e o servidor guarda.
  await click(a, '[data-cena-aba="cassino"]');
  await click(a, '.cassino-editar');
  await until(a, 'document.querySelector(".cassino-sala").classList.contains("editando")');
  // Peça sem rotação (dados) não ganha botão de girar; caça-níquel ganha.
  const botoesOk = await js(a, 'Boolean(document.querySelector(".obj-caca .cassino-btn-girar")) && !document.querySelector(".obj-dados .cassino-btn-girar")');
  if (!botoesOk) throw Error('Botão de girar errado nas peças');
  const yAntes = Number(await js(a, 'document.querySelector(".obj-caca[data-i=\\"0\\"]").style.getPropertyValue("--y")'));
  await js(a, '{ const o = document.querySelector(".obj-caca[data-i=\\"0\\"]"); o.focus(); o.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })); } void 0');
  await until(a, `document.querySelector(".obj-caca[data-i=\\"0\\"]").style.getPropertyValue("--y") === "${yAntes + 1}"`);
  await js(a, '{ const o = document.querySelector(".obj-caca[data-i=\\"0\\"]"); o.focus(); o.dispatchEvent(new KeyboardEvent("keydown", { key: "r", bubbles: true })); } void 0');
  await until(a, 'document.querySelector(".obj-caca[data-i=\\"0\\"]").dataset.giro === "1"');
  await print(a, '7-editar');
  await click(a, '.cassino-editar');
  await until(a, '!document.querySelector(".cassino-sala").classList.contains("editando")');
  // Fecha e reabre o Seu cassino (faz novo "ver" no servidor) e confere no cassino.json que o giro foi guardado.
  await click(a, '#voltar-21');
  await until(a, 'document.querySelector("#mesa-21").hidden');
  await click(a, '#btn-atividades');
  await until(a, '!document.querySelector("#salao-jogos").hidden');
  await click(a, '.salao-cartao[data-jogo="cassino"]');
  await until(a, '!document.querySelector("#jogo-cassino").hidden && document.querySelector(".obj-caca[data-i=\\"0\\"]")?.dataset.giro === "1"');
  await wait(1200);
  const salvoDisco = JSON.parse(await fs.readFile(path.join(process.env.TELINHA_DATA_DIR, 'cassino.json'), 'utf8'));
  const jogCast = Object.values(salvoDisco.jogadores).find(j => j.nome === 'Cast');
  if (jogCast?.estado?.layout?.caca?.[0]?.[2] !== 1) throw Error('Servidor não gravou o giro no disco');

  // Em 1080p o cassino cabe sem rolar a mesa.
  const c = await open('Caio', 1920, 1080);
  await click(c, '.salao-cartao[data-jogo="cassino"]');
  await until(c, '!document.querySelector(".cassino-jogo").hidden && document.querySelector(".cassino-sala").offsetWidth > 0');
  await wait(400);
  const rola = await js(c, 'const m = document.querySelector("#mesa-21"); m.scrollHeight - m.clientHeight');
  if (rola > 1) throw Error('A mesa rola ' + rola + ' px em 1080p');
  await print(c, '8-1080p');
  // a fazenda em 1080p: o terreno de 64×44 cabe em 2× sem rolar
  await click(c, '[data-cena-aba="roca"]');
  await until(c, 'document.querySelector(".cassino-fazenda").offsetWidth >= 1024');
  await wait(400); await print(c, '8-1080p-fazenda');
  await click(c, '[data-cena-aba="cassino"]');

  // Tema claro e celular só pra print.
  const b = await open('Bia', 420, 860, 'claro');
  await click(b, '.salao-cartao[data-jogo="cassino"]');
  await until(b, '!document.querySelector(".cassino-jogo").hidden');
  await print(b, '6-celular-claro');
  await click(b, '[data-cena-aba="amigos"]');
  await until(b, 'document.querySelectorAll(".cassino-amigo").length === 5');

  // Prints dedicados do salão com peças giradas (roleta, caça-níquel, mesa de 21, cadeira, bar) em 1440×960 e 1920×1080.
  if (PRINTS) {
    const prepararGirado = async (win, tag) => {
      const juntar = async vezes => {
        for (let k = 0; k < vezes; k++) {
          await click(win, '[data-pular="86400000"]');
          await until(win, '!document.querySelector(".cassino-coletar").disabled');
          await click(win, '.cassino-coletar');
          await until(win, 'document.querySelector(".cassino-coletar").disabled');
        }
      };
      const comprar = async (abaLoja, sel, espera) => {
        await click(win, '[data-abrir-loja]');
        await until(win, '!document.querySelector(".cassino-loja-modal").hidden');
        await click(win, `[data-loja-aba="${abaLoja}"]`);
        await until(win, `Boolean(document.querySelector(${JSON.stringify(sel)}))`);
        await click(win, sel);
        if (espera) await until(win, espera);
        await click(win, '[data-fechar-loja]');
        await until(win, 'document.querySelector(".cassino-loja-modal").hidden');
      };
      // Compra 4 caça-níqueis, amplia salão 2×, compra 2 roletas, 2 mesas de 21, abre bar, contrata barman e crupiê, e compra cadeiras + grades.
      await click(win, '[data-abrir-loja]');
      await until(win, '!document.querySelector(".cassino-loja-modal").hidden');
      for (let i = 0; i < 4; i++) {
        await click(win, '[data-tipo="maquina"][data-id="caca"]');
        await until(win, `document.querySelectorAll(".obj-caca").length === ${i + 1}`);
      }
      await click(win, '[data-loja-aba="predio"]');
      await until(win, 'Boolean(document.querySelector("[data-tipo=melhoria][data-id=salao]"))');
      await click(win, '[data-tipo="melhoria"][data-id="salao"]');
      await until(win, 'document.querySelector(".cassino-sala").style.getPropertyValue("--sw") === "64"');
      await click(win, '[data-loja-aba="maquinas"]');
      await click(win, '[data-tipo="maquina"][data-id="roleta"]');
      await until(win, 'document.querySelectorAll(".obj-roleta").length === 1');
      await click(win, '[data-tipo="maquina"][data-id="roleta"]');
      await until(win, 'document.querySelectorAll(".obj-roleta").length === 2');
      await click(win, '[data-fechar-loja]');
      await until(win, 'document.querySelector(".cassino-loja-modal").hidden');
      await juntar(6);
      await comprar('predio', '[data-tipo="melhoria"][data-id="salao"]', 'document.querySelector(".cassino-sala").style.getPropertyValue("--sw") === "72"');
      await comprar('maquinas', '[data-tipo="maquina"][data-id="vinte"]', 'document.querySelectorAll(".obj-vinte").length === 1');
      await juntar(8);
      await comprar('maquinas', '[data-tipo="maquina"][data-id="vinte"]', 'document.querySelectorAll(".obj-vinte").length === 2');
      await comprar('predio', '[data-tipo="melhoria"][data-id="bar"]', '!document.querySelector(".obj-bar").classList.contains("fechado")');
      await juntar(8);
      await comprar('equipe', '[data-tipo="func"][data-id="neves"]');
      await juntar(12);
      await comprar('equipe', '[data-tipo="func"][data-id="ll"]');
      await click(win, '[data-abrir-loja]');
      await until(win, '!document.querySelector(".cassino-loja-modal").hidden');
      await click(win, '[data-loja-aba="decoracao"]');
      await until(win, 'Boolean(document.querySelector("[data-decor-cat=peca][data-decor-id=cadeira]"))');
      for (let i = 0; i < 4; i++) {
        await click(win, '[data-decor-cat="peca"][data-decor-id="cadeira"]');
        await until(win, `document.querySelectorAll(".obj-cadeira").length === ${i + 1}`);
      }
      for (let i = 0; i < 2; i++) {
        await click(win, '[data-decor-cat="peca"][data-decor-id="grade"]');
        await until(win, `document.querySelectorAll(".obj-grade").length === ${i + 1}`);
      }
      await click(win, '[data-fechar-loja]');
      await until(win, 'document.querySelector(".cassino-loja-modal").hidden');

      // Entra em Editar salão e gira várias peças com R e com o botão de girar.
      await click(win, '.cassino-editar');
      await until(win, 'document.querySelector(".cassino-sala").classList.contains("editando")');
      const girarVezes = async (sel, vezes, esperado, viaBotao = false) => {
        for (let k = 0; k < vezes; k++) {
          const antes = await js(win, `document.querySelector(${JSON.stringify(sel)}).dataset.giro`);
          if (viaBotao) {
            await js(win, `{ const o = document.querySelector(${JSON.stringify(sel)}); o.focus(); o.querySelector(".cassino-btn-girar").click(); } void 0`);
          } else {
            await js(win, `{ const o = document.querySelector(${JSON.stringify(sel)}); o.focus(); o.dispatchEvent(new KeyboardEvent("keydown", { key: "R", bubbles: true })); } void 0`);
          }
          await until(win, `document.querySelector(${JSON.stringify(sel)}).dataset.giro !== ${JSON.stringify(antes)}`);
        }
        await until(win, `document.querySelector(${JSON.stringify(sel)}).dataset.giro === ${JSON.stringify(String(esperado))}`);
      };
      // Move a 2ª mesa de 21 pra baixo se precisar de espaço vertical e gira as duas mesas de 21, roleta, caça-níqueis, cadeiras e bar.
      await girarVezes('.obj-caca[data-i="1"]', 1, 1);
      await girarVezes('.obj-caca[data-i="2"]', 2, 2);
      await girarVezes('.obj-caca[data-i="3"]', 3, 3, true);
      await girarVezes('.obj-roleta[data-i="1"]', 1, 1, true);
      await girarVezes('.obj-vinte[data-i="1"]', 2, 2);
      await girarVezes('.obj-cadeira[data-i="1"]', 1, 1);
      await girarVezes('.obj-cadeira[data-i="2"]', 2, 2);
      await girarVezes('.obj-cadeira[data-i="3"]', 3, 3);
      await girarVezes('.obj-bar[data-i="0"]', 1, 1, true);
      await girarVezes('.obj-vaso[data-i="1"]', 1, 1);
      // Gira a 1ª mesa de 21 por último pra ela ficar selecionada com o botão de girar em destaque no print de edição
      await girarVezes('.obj-vinte[data-i="0"]', 1, 1, true);
      await until(win, 'document.querySelector(".obj-vinte[data-i=\\"0\\"]").classList.contains("selecionada")');
      await print(win, `girar-editar-${tag}`);
      await click(win, '.cassino-editar');
      await until(win, '!document.querySelector(".cassino-sala").classList.contains("editando")');
      await wait(3500);
      await print(win, `girar-salao-${tag}`);
    };
    const g1440 = await open('Giro1440', 1440, 960);
    await click(g1440, '.salao-cartao[data-jogo="cassino"]');
    await until(g1440, '!document.querySelector(".cassino-jogo").hidden && document.querySelector(".cassino-sala").offsetWidth > 0');
    await prepararGirado(g1440, '1440x960');
    await prepararGirado(c, '1920x1080');
  }

  // Sem call: a barra lateral abre o salão; as mesas ficam apagadas e o Seu cassino funciona.
  const d = await open('Dora', 1440, 960, null, true);
  await until(d, '!appState.currentChannelId && document.querySelector("#voltar-21").textContent === "Fechar"');
  await until(d, '["21", "poker", "roleta", "apostas"].every(j => document.querySelector(`.salao-cartao[data-jogo="${j}"]`).getAttribute("aria-disabled") === "true")');
  await print(d, '7-sem-call');
  await click(d, '.salao-cartao[data-jogo="21"]');
  await new Promise(r => setTimeout(r, 300));
  if (await js(d, '!document.querySelector("#jogo-21").hidden')) throw Error('A mesa de 21 abriu fora da call.');
  await click(d, '.salao-cartao[data-jogo="cassino"]');
  await until(d, '!document.querySelector("#jogo-cassino").hidden && !document.querySelector(".cassino-jogo").hidden');
  await click(d, '[data-abrir-loja]');
  await until(d, '!document.querySelector(".cassino-loja-modal").hidden');
  await click(d, '[data-tipo="maquina"][data-id="caca"]');
  await until(d, 'document.querySelectorAll(".cassino-slot:not(.grande)").length === 1');
  await click(d, '[data-fechar-loja]');
  await click(d, '#voltar-21');
  await until(d, 'document.querySelector("#mesa-21").hidden && document.querySelector("#atividades-open").getAttribute("aria-expanded") === "false"');

  if (errors.length) throw Error('Erros na interface: ' + errors.join(' | '));
  console.log('Cassino ok');
  app.exit(0);
}).catch(err => { console.error(err); app.exit(1); });
