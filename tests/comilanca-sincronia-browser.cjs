// Quem assiste os Paraguaios acompanha o dono do giro: comemoração não vira pulo, entrar no meio deixa a
// grade certa, e o trilho do trem acende, fica no lugar e continua usado depois da bomba.
// Rodar: npm run teste:tela -- tests/comilanca-sincronia-browser.cjs
// Com PRINTS=/alguma/pasta, salva o print do trilho aceso.
const { app, BrowserWindow } = require('electron');
app.commandLine.appendSwitch('mute-audio');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os');
const { registerAppScheme, handleAppProtocol, roomUrl } = require('../electron/app-protocol.cjs');
registerAppScheme();
app.on('window-all-closed', () => {});
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'teletela-comilanca-sincronia-'));
app.setPath('userData', profile);
process.env.TELINHA_DATA_DIR = path.join(profile, 'servidor');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const js = (win, source) => win.webContents.executeJavaScript(source);
const until = async (win, expression, vezes = 200) => {
  for (let i = 0; i < vezes; i++) { if (await js(win, expression)) return; await wait(50); }
  throw new Error('O estado não chegou: ' + expression);
};
const click = (win, selector) => js(win, `document.querySelector(${JSON.stringify(selector)}).click();void 0`);
const errors = [], falhas = [];
const conferir = (ok, texto, dado = '') => { console.log(ok ? '✓' : '✗', texto, dado); if (!ok) falhas.push(texto); };

const semente = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Onde a turma e as pedras têm que terminar, só pelos eventos.
function fimDe(j) {
  const ev = j.base.eventos, pos = ev[0].amigos.map(a => [a.x, a.y]);
  for (const e of ev) {
    if (['comer', 'voltar', 'atravessar', 'trem'].includes(e.t)) pos[e.amigo] = e.para;
    else if (e.t === 'trocar') e.amigos.forEach((i, k) => { pos[i] = e.posicoes[k]; });
    else if (e.t === 'urubu_fim') for (const [i, x, y] of e.retorno || []) pos[i] = [x, y];
    else if (['espantar', 'explodir', 'briga', 'jogo_moedas'].includes(e.t) && e.amigos) e.amigos.forEach((p, i) => { pos[i] = p; });
  }
  const grade = ev.findLast(e => e.grade).grade, pedras = [];
  grade.forEach((l, y) => l.forEach((s, x) => { if (s) pedras.push(`${x},${y} ${[s.t, s.cor ?? '', s.multiplicador ?? '', s.passos ?? ''].join(':')}`); }));
  return { amigos: pos.map(String), pedras: pedras.sort() };
}

app.whenReady().then(async () => {
  const { criarMotor, DUELO_URUBU } = await import('../public/comilanca-motor.js');
  const achar = (modo, serve) => {
    for (let s = 1; s < 40000; s++) { const j = criarMotor({ aleatorio: semente(s) }).jogar(100, modo); if (!j.bonus.length && serve(j.base.eventos, j)) return j; }
    throw Error('Nenhuma jogada serve pro teste: ' + modo);
  };
  const acabaEm = (ev, t) => { const i = ev.findLastIndex(e => e.t === t); return i > 0 && ev.slice(i + 1).map(e => e.t).join() === 'avalanche,fim'; };
  const comTrem = achar('girar', ev => { const t = ev.findIndex(e => e.t === 'trem'); return t > 0 && ev.length < 40 && ev.some((e, i) => i > t && e.t === 'explodir'); });
  const comPipoca = achar('pipoca', ev => ev.length < 60 && acabaEm(ev, 'pipoca') || ev.length < 60 && ev.at(-2)?.t === 'avalanche' && ev.at(-3)?.t === 'pipoca');
  // O Urubu vence sempre só nesta busca: com a chance normal, uma fuga que acaba nas moedas é 1 em 10 mil.
  const chances = [...DUELO_URUBU]; DUELO_URUBU.fill(1);
  const comMoedas = achar('urubu', ev => acabaEm(ev, 'jogo_moedas'));
  DUELO_URUBU.splice(0, chances.length, ...chances);
  const calma = achar('girar', ev => ev.length > 24 && ev.length < 34 && ev.every(e => !e.valor || e.valor < 200) && ev.filter(e => e.t === 'comer').length > 14 && !ev.some(e => ['trem', 'urubu_solta', 'briga'].includes(e.t)));
  // A mesma jogada com um Big Win logo na primeira pegada.
  const festa = structuredClone(calma), primeira = festa.base.eventos.find(e => e.t === 'comer' && e.valor);
  for (const e of festa.base.eventos) if (e.total != null) e.total += 6000;
  primeira.valor += 6000; festa.total += 6000;

  const backend = await import('../server/server.js');
  const server = await backend.startServer(0, '127.0.0.1'); handleAppProtocol();
  async function open(name) {
    const win = new BrowserWindow({ width: 1440, height: 960, show: false, webPreferences: { partition: `sinc-${name}`, offscreen: true, backgroundThrottling: false } });
    handleAppProtocol(win.webContents.session);
    win.webContents.setAudioMuted(true);
    win.webContents.on('console-message', event => { if (event.level === 'error') errors.push(event.message); });
    await win.loadURL(roomUrl(`http://127.0.0.1:${server.address().port}`));
    win.setSize(1441, 960); await wait(100); win.setSize(1440, 960);
    await until(win, 'Boolean(window.appState && document.querySelector("#channel-geral"))');
    await js(win, `document.querySelector('#input-profile-name').value=${JSON.stringify(name)};document.querySelector('#form-profile').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));document.querySelectorAll('.modal-backdrop').forEach(e=>e.classList.add('hidden'));void 0`);
    await require('./conta-atividades.cjs')(win, name, { click, js, until });
    await click(win, '#channel-geral .channel-row');
    await until(win, 'appState.currentChannelId === "geral"');
    await click(win, '#btn-atividades');
    await until(win, '!document.querySelector("#salao-jogos").hidden');
    await click(win, '.salao-cartao[data-jogo="comilanca"]');
    await until(win, '!document.querySelector("#jogo-comilanca").hidden && !document.querySelector(".comilanca-girar").disabled', 300);
    return win;
  }
  await open('Cast');
  const [b, c] = await Promise.all([open('Neves'), open('Bia')]);
  const nomes = new Map([[b, 'Neves'], [c, 'Bia']]), socketDe = w => [...backend.io.sockets.sockets.values()].find(s => s.data.user?.name === nomes.get(w));
  let chaveHost = null;
  for (const w of [b, c]) {
    // Cada um vê as salas dos outros: a do Cast é a única que os dois têm em comum.
    const salas = async x => js(x, `[...document.querySelectorAll('[data-entrar-sala]')].map(e => e.dataset.entrarSala)`);
    for (let i = 0; i < 200 && !chaveHost; i++) { const [x, y] = [await salas(b), await salas(c)]; if (x.length === 2 && y.length === 2) chaveHost = x.find(k => y.includes(k)); await wait(50); }
    if (!chaveHost) throw Error('Sala do Cast não apareceu');
    await click(w, `[data-entrar-sala="${chaveHost}"]`);
    await until(w, '!document.querySelector(".cml-assistindo-bar").hidden');
  }
  let seq = 500;
  async function assistir(w, jogada, { entrou = 0, turbo = true, limite = 40000 } = {}) {
    await js(w, `{ window.__olho?.disconnect(); const g = document.querySelector('.comilanca-grade'), v = window.__v = { ganhos: 0, armado: 0, torto: 0, usado: false, voltou: false, fim: 0 }, t0 = performance.now();
      window.__olho = new MutationObserver(() => {
        const n = g.querySelectorAll('.cml-trilho.usado').length;
        if (n) v.usado = true; else if (v.usado) v.voltou = true;
        const n2 = Number(getComputedStyle(g).getPropertyValue('--n')), q = g.getBoundingClientRect();
        for (const t of g.querySelectorAll('.cml-trilho.armado')) {
          v.armado++; const r = t.getBoundingClientRect(), y = Number(t.style.getPropertyValue('--y'));
          const lado = t.classList.contains('dir') ? r.right - q.right : r.left - q.left, base = r.bottom - q.top - (y + 1) * q.height / n2;
          if (Math.abs(lado) > 8 || Math.abs(base) > 12) v.torto++;
        }
      });
      window.__olho.observe(g, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style'] }); } void 0`);
    seq++;
    socketDe(w).emit('comilanca:jogada', { hostChave: chaveHost, hostNome: 'Cast', jogadaSeq: seq, modo: 'girar', apostaHost: 100, custoHost: 100, turbo, premioHost: Math.round(jogada.total), caronas: {}, jogada, offsetInicialMs: entrou });
    const inicio = Date.now();
    // Acabou quando a mesa volta a dizer que espera o próximo giro: o placar chega no prêmio e fica.
    const alvo = Math.round(jogada.total).toLocaleString('pt-BR');
    let quieto = 0, foto = !process.env.PRINTS;
    while (Date.now() - inicio < limite && quieto < 6) {
      await wait(50);
      if (!foto && await js(w, 'Boolean(document.querySelector(".cml-trilho.armado"))')) { foto = true; await wait(250); fs.writeFileSync(path.join(process.env.PRINTS, 'trilho-aceso.png'), (await w.webContents.capturePage()).toPNG()); }
      quieto = await js(w, `document.querySelector('.comilanca-ganho').textContent === ${JSON.stringify(alvo)} && document.querySelector('.comilanca-vitoria').hidden`) ? quieto + 1 : 0;
    }
    const durou = Date.now() - inicio; await wait(700);
    return { durou, ...await js(w, `(() => { const g = document.querySelector('.comilanca-grade'), p = e => e.style.getPropertyValue('--x') + ',' + e.style.getPropertyValue('--y');
      return { ...window.__v, amigos: [...g.querySelectorAll('.comilanca-amigo')].map(p), invisiveis: g.querySelectorAll('.comilanca-amigo.nocauteado').length, pedras: [...g.querySelectorAll('.comilanca-peca')].map(e => p(e) + ' ' + e.dataset.sim).sort() }; })()`) };
  }
  const igual = (r, j) => { const f = fimDe(j), sobra = r.pedras.filter(p => !f.pedras.includes(p)), falta = f.pedras.filter(p => !r.pedras.includes(p)); if (sobra.length || falta.length) console.log('  sobra', sobra.join(' | '), '· falta', falta.join(' | ')); return { pedras: JSON.stringify(r.pedras) === JSON.stringify(f.pedras), amigos: JSON.stringify(r.amigos) === JSON.stringify(f.amigos) }; };

  // A comemoração (4,2 s de contagem + 3 s parada) tem que somar inteira, sem engolir o que vem depois.
  const [semFesta, comFesta] = await Promise.all([assistir(b, calma, { turbo: false }), assistir(c, festa, { turbo: false })]);
  const extra = comFesta.durou - semFesta.durou;
  conferir(extra > 6000 && extra < 9000, 'A comemoração não faz quem assiste pular', `${semFesta.durou} → ${comFesta.durou} ms`);

  // Entrar no meio: termina junto com o dono ou logo depois, nunca antes (seria spoiler).
  const meios = [6000, 9000], entradas = await Promise.all([b, c].map((w, i) => assistir(w, festa, { turbo: false, entrou: meios[i] })));
  entradas.forEach((e, i) => { const depois = e.durou + meios[i] - comFesta.durou; conferir(depois > -150 && depois < 1500, `Entrando aos ${meios[i] / 1000} s, termina com o dono`, depois + ' ms depois'); });

  const [trem, pipoca] = await Promise.all([assistir(b, comTrem), assistir(c, comPipoca, { entrou: 1e6, limite: 6000 })]);
  conferir(trem.armado > 0, 'O trilho acende quando o trem está ao alcance', trem.armado);
  conferir(!trem.torto, 'O trilho aceso fica na casa dele', trem.torto);
  conferir(trem.usado && !trem.voltou, 'O trilho usado continua usado depois da bomba');
  let r = igual(trem, comTrem); conferir(r.pedras && r.amigos, 'Assistindo inteiro, a grade termina certa', JSON.stringify(r));
  r = igual(pipoca, comPipoca); conferir(r.pedras && r.amigos, 'Pulando a jogada, a grade termina certa', JSON.stringify(r));
  const [moedas, moedasPulo] = await Promise.all([assistir(b, comMoedas), assistir(c, comMoedas, { entrou: 1e6, limite: 6000 })]);
  r = igual(moedas, comMoedas); conferir(r.pedras && r.amigos && !moedas.invisiveis, 'Depois do Jogo das Moedas a turma está onde o jogo diz', JSON.stringify(r));
  r = igual(moedasPulo, comMoedas); conferir(r.pedras && r.amigos && !moedasPulo.invisiveis, 'Idem pulando', JSON.stringify(r));
  if (errors.length) throw Error(errors.join('\n'));
  if (falhas.length) throw Error(falhas.length + ' falha(s)');
  console.log('Sincronia dos Paraguaios ok');
  app.exit(0);
}).catch(e => { console.error('FALHOU', e.message); app.exit(1); });
