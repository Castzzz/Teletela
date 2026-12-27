// Passar o controle, lado de quem empresta o PC (Windows e Linux): liga o teletela-controle,
// que cria controles de Xbox virtuais (ViGEmBus no Windows, /dev/uinput no Linux) e repete
// teclado e mouse. Suporta até 4 jogadores simultâneos (slots independentes).
const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFile } = require('node:child_process');

const EXE_WIN = path.join(__dirname, 'bin', 'teletela-controle.exe');
const EXE_LINUX = path.join(__dirname, 'bin', 'teletela-controle');
const EXE = process.platform === 'linux' ? EXE_LINUX : EXE_WIN;
const ATALHO_WIN = 'Control+Alt+F12';
const ATALHO_LINUX = 'Control+Shift+F12'; // no Linux Ctrl+Alt+F12 troca pro TTY12!
const ATALHO = process.platform === 'linux' ? ATALHO_LINUX : ATALHO_WIN;
const DRIVER_URL = 'https://github.com/nefarius/ViGEmBus/releases/latest';
const MAX_SLOTS = 4;

// Aceita só os dois formatos do seletor de tela do Electron
function alvoDaFonte(sourceId, monitores) {
  const [, tipo, id] = /^(window|screen):(\d{1,20}):\d+$/.exec(String(sourceId || '')) || [];
  if (tipo === 'window') return ['--janela', id];
  const m = tipo && monitores.get(sourceId);
  return m ? ['--tela', m.x, m.y, m.width, m.height].map(String) : null;
}

// O tamanho vai na frente aqui, do lado confiável: um pacote torto não desalinha os próximos.
function enquadrar(dados) {
  const corpo = Buffer.from(dados.buffer, dados.byteOffset, dados.byteLength);
  const quadro = Buffer.allocUnsafe(corpo.length + 2);
  quadro.writeUInt16LE(corpo.length, 0);
  corpo.copy(quadro, 2);
  return quadro;
}

// Linux: o programa precisa do monitor transmitido e da mesa inteira pra saber onde o mouse cai.
function alvoLinux(tela, telas) {
  const x = Math.min(...telas.map(t => t.x)), y = Math.min(...telas.map(t => t.y));
  const w = Math.max(...telas.map(t => t.x + t.width)) - x, h = Math.max(...telas.map(t => t.y + t.height)) - y;
  const n = (...v) => v.map(x => String(Math.round(x)));
  return ['--tela', ...n(tela.x, tela.y, tela.width, tela.height), '--mesa', ...n(x, y, w, h)];
}

function createControleRemoto({ ipcMain, screen, desktopCapturer, globalShortcut, shell, confiavel, plataforma = process.platform, wayland = Boolean(process.env.WAYLAND_DISPLAY), exe, comando = [] }) {
  const binario = exe || (plataforma === 'linux' ? EXE_LINUX : EXE_WIN);
  const atalhoKey = plataforma === 'linux' ? ATALHO_LINUX : ATALHO_WIN;
  const suportado = (plataforma === 'win32' || plataforma === 'linux') && fs.existsSync(binario);
  const slots = new Map(); // slotId -> { proc, dono }; proc null = ainda procurando a tela

  const abrir = args => [comando[0] || binario, [...comando.slice(1), ...args]];
  const mandar = (dono, slot, dados) => {
    if (dono && !dono.isDestroyed()) {
      dono.send('controle-aviso', slot === 'default' ? dados : { ...dados, slot });
    }
  };

  function pararSlot(slotKey) {
    const s = slots.get(slotKey);
    if (!s) return;
    slots.delete(slotKey);
    const p = s.proc;
    if (p) {
      p.stdin.end(); // ao fechar a entrada, ele solta tudo e sai sozinho
      setTimeout(() => { if (p.exitCode === null) p.kill(); }, 1500).unref();
    }
    if (slots.size === 0) {
      try { globalShortcut.unregister(atalhoKey); } catch {}
    }
  }

  function parar(slot) {
    if (slot != null && slot !== '') {
      pararSlot(String(slot));
      return;
    }
    for (const key of [...slots.keys()]) pararSlot(key);
    try { globalShortcut.unregister(atalhoKey); } catch {}
  }

  // setGlobalHotkeys limpa todos os atalhos; este volta enquanto alguém estiver jogando.
  function atalho() {
    if (slots.size === 0) return true;
    try {
      return globalShortcut.isRegistered(atalhoKey) || globalShortcut.register(atalhoKey, tomar);
    } catch { return false; }
  }

  function checar() {
    if (!suportado) return Promise.resolve({ suportado: false, driver: false });
    const [cmd, args] = abrir(['--checar']);
    return new Promise(resolve => execFile(cmd, args, { windowsHide: true, timeout: 5000 },
      (_erro, saida) => resolve({ suportado: true, driver: /^vigem 1/m.test(saida || ''), ...(plataforma === 'linux' && { telas: telasLinux().map(({ id, nome }) => ({ id, nome })) }) })));
  }
  // No Wayland o portal não conta qual monitor foi escolhido: com mais de um, a pessoa diz no pedido.
  function telasLinux() {
    return screen.getAllDisplays().map((t, i) => ({
      id: String(t.id), nome: `${t.label || `Monitor ${i + 1}`} (${t.bounds.width}×${t.bounds.height})`,
      area: !wayland && screen.dipToScreenRect ? screen.dipToScreenRect(null, t.bounds) : t.bounds
    }));
  }
  async function acharAlvo(sourceId, tela) {
    if (plataforma !== 'linux') return alvoDaFonte(sourceId, String(sourceId).startsWith('screen:') ? await monitores() : new Map());
    if (String(sourceId || '').startsWith('window:')) return null; // aqui não dá pra prender o teclado numa janela só
    const telas = telasLinux();
    let certa = telas.length === 1 ? telas[0] : telas.find(t => t.id === String(tela));
    if (String(sourceId || '').startsWith('screen:')) {
      const area = (await monitores()).get(sourceId);
      certa = area && { area };
    }
    return certa ? alvoLinux(certa.area, telas.map(t => t.area)) : null;
  }

  async function monitores() {
    const fontes = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
    const telas = screen.getAllDisplays();
    return new Map(fontes.map(f => {
      const tela = telas.find(t => String(t.id) === f.display_id) || (telas.length === 1 ? telas[0] : null);
      return [f.id, tela && (screen.dipToScreenRect ? screen.dipToScreenRect(null, tela.bounds) : tela.bounds)];
    }));
  }

  async function iniciar(sender, { sourceId, teclado, tela, slot = 'default' } = {}) {
    if (!suportado) return { ok: false, erro: 'Passar o controle só funciona no Windows ou Linux (com /dev/uinput).' };
    const slotKey = String(slot || 'default');
    if (slots.has(slotKey)) pararSlot(slotKey);
    if (slots.size >= MAX_SLOTS) return { ok: false, erro: `Já existem ${MAX_SLOTS} controles virtuais ativos.` };

    const entrada = { proc: null, dono: sender }, args = ['--controle'];
    slots.set(slotKey, entrada); // guarda a vaga já: parar enquanto procura a tela cancela só esta
    if (teclado === true) {
      const alvo = await acharAlvo(sourceId, tela).catch(() => null);
      if (slots.get(slotKey) !== entrada) return { ok: false, erro: 'O controle foi cancelado.' };
      if (!alvo) { pararSlot(slotKey); return { ok: false, erro: 'Não achei a tela transmitida pra passar o mouse.' }; }
      args.push('--teclado', ...alvo);
    }

    const [cmd, todos] = abrir(args);
    return new Promise(resolve => {
      let resto = '', controle = false, pronto = false;
      const p = spawn(cmd, todos, { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
      entrada.proc = p;
      const falhou = erro => {
        if (!pronto) {
          pronto = true;
          if (slots.get(slotKey) === entrada) pararSlot(slotKey);
          resolve({ ok: false, erro });
        }
      };
      const limite = setTimeout(() => falhou('O controle demorou demais pra ligar.'), 6000);
      p.stdin.on('error', () => {});
      p.stdout.on('data', pedaco => {
        const linhas = (resto + pedaco).split(/\r?\n/);
        resto = linhas.pop();
        for (const linha of linhas) {
          const [nome, a, b] = linha.split(' ');
          if (nome === 'vigem') controle = a === '1';
          else if (nome === 'error:') falhou(a === 'sem'
            ? (plataforma === 'linux' ? 'Sem permissão no /dev/uinput para o controle virtual.' : 'Falta instalar o driver do controle virtual.')
            : 'Não achei a tela transmitida.');
          else if (nome === 'ready' && !pronto) {
            pronto = true; clearTimeout(limite);
            resolve({ ok: true, controle, atalho: atalho() });
          } else if (slots.get(slotKey) !== entrada) continue;
          else if (nome === 'mouse') mandar(sender, slotKey, { tipo: 'mouse', preso: a === 'preso' });
          else if (nome === 'foco') mandar(sender, slotKey, { tipo: 'foco', foco: a === '1' });
          else if (nome === 'vibra') mandar(sender, slotKey, { tipo: 'vibra', forte: Number(a) || 0, fraco: Number(b) || 0 });
          else if (nome === 'fim') { mandar(sender, slotKey, { tipo: 'fim' }); pararSlot(slotKey); }
        }
      });
      p.on('error', () => falhou('Não consegui abrir o controle virtual.'));
      p.on('exit', () => {
        clearTimeout(limite);
        falhou('O controle virtual fechou sozinho.');
        if (slots.get(slotKey) === entrada) { mandar(sender, slotKey, { tipo: 'fim' }); pararSlot(slotKey); }
      });
    });
  }

  function dados(sender, pacote, slot = 'default') {
    const s = slots.get(String(slot || 'default'));
    if (!s || !s.proc || sender !== s.dono || !(pacote instanceof Uint8Array) || !pacote.length || pacote.length > 64) return;
    if (s.proc.stdin.writableLength > 65536) return; // travou: melhor perder do que repetir tudo atrasado
    s.proc.stdin.write(enquadrar(pacote));
  }

  function setup() {
    ipcMain.handle('controle-checar', event => confiavel(event) ? checar() : { suportado: false, driver: false });
    ipcMain.handle('controle-iniciar', (event, opcoes) => confiavel(event) ? iniciar(event.sender, opcoes || {}) : { ok: false, erro: 'Não permitido.' });
    ipcMain.handle('controle-parar', (event, slot) => {
      if (slot != null && slot !== '') {
        const s = slots.get(String(slot));
        if (s && event.sender === s.dono) parar(slot);
        return;
      }
      if ([...slots.values()].some(s => s.dono === event.sender)) parar();
    });
    ipcMain.handle('controle-driver', event => { if (confiavel(event)) shell.openExternal(DRIVER_URL); });
    ipcMain.on('controle-dados', (event, pacote, slot) => dados(event.sender, pacote, slot));
  }
  // Tomar de volta sem o atalho do Electron (no Hyprland a tecla é do compositor).
  function tomar() {
    if (!slots.size) return false;
    for (const dono of new Set([...slots.values()].map(s => s.dono))) mandar(dono, 'default', { tipo: 'tomar' });
    parar();
    return true;
  }
  return { setup, parar, tomar, atalho, iniciar, checar, dados, slots };
}
module.exports = { createControleRemoto, alvoDaFonte, alvoLinux, enquadrar, ATALHO, ATALHO_WIN, ATALHO_LINUX, MAX_SLOTS };
