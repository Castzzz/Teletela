// Passar o controle, lado de quem empresta o PC (só Windows): liga o teletela-controle.exe,
// que cria o controle de Xbox virtual e repete teclado e mouse. Só roda depois do "deixar" na tela.
const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFile } = require('node:child_process');

const EXE = path.join(__dirname, 'bin', 'teletela-controle.exe');
const ATALHO = 'Control+Alt+F12';
const DRIVER_URL = 'https://github.com/nefarius/ViGEmBus/releases/latest';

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

function createControleRemoto({ ipcMain, screen, desktopCapturer, globalShortcut, shell, confiavel, plataforma = process.platform, exe = EXE, comando = [] }) {
  const suportado = plataforma === 'win32' && fs.existsSync(exe);
  let proc = null, dono = null, vez = 0; // vez: muda a cada ligar ou parar
  const abrir = args => [comando[0] || exe, [...comando.slice(1), ...args]];
  const mandar = dados => { if (dono && !dono.isDestroyed()) dono.send('controle-aviso', dados); };

  function parar() {
    const p = proc;
    vez++;
    proc = null; dono = null;
    try { globalShortcut.unregister(ATALHO); } catch {}
    if (!p) return;
    p.stdin.end(); // ao fechar a entrada, ele solta tudo e sai sozinho
    setTimeout(() => { if (p.exitCode === null) p.kill(); }, 1500).unref();
  }
  // setGlobalHotkeys limpa todos os atalhos; este volta enquanto alguém estiver jogando.
  function atalho() {
    if (!proc) return true;
    try { return globalShortcut.isRegistered(ATALHO) || globalShortcut.register(ATALHO, () => { mandar({ tipo: 'tomar' }); parar(); }); } catch { return false; }
  }
  function checar() {
    if (!suportado) return Promise.resolve({ suportado: false, driver: false });
    const [cmd, args] = abrir(['--checar']);
    return new Promise(resolve => execFile(cmd, args, { windowsHide: true, timeout: 5000 },
      (_erro, saida) => resolve({ suportado: true, driver: /^vigem 1/m.test(saida || '') })));
  }
  async function monitores() {
    const fontes = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
    const telas = screen.getAllDisplays();
    return new Map(fontes.map(f => {
      const tela = telas.find(t => String(t.id) === f.display_id) || (telas.length === 1 ? telas[0] : null);
      return [f.id, tela && (screen.dipToScreenRect ? screen.dipToScreenRect(null, tela.bounds) : tela.bounds)];
    }));
  }
  async function iniciar(sender, { sourceId, teclado } = {}) {
    if (!suportado) return { ok: false, erro: 'Passar o controle só funciona com quem transmite no Windows.' };
    parar();
    const minha = vez, args = ['--controle'];
    if (teclado === true) {
      const alvo = alvoDaFonte(sourceId, String(sourceId).startsWith('screen:') ? await monitores() : new Map());
      if (vez !== minha) return { ok: false, erro: 'O controle foi cancelado.' }; // pararam enquanto procurava a tela
      if (!alvo) return { ok: false, erro: 'Não achei a tela transmitida pra passar o mouse.' };
      args.push('--teclado', ...alvo);
    }
    const [cmd, todos] = abrir(args);
    return new Promise(resolve => {
      let resto = '', controle = false, pronto = false;
      const p = spawn(cmd, todos, { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
      const falhou = erro => { if (!pronto) { pronto = true; if (proc === p) parar(); resolve({ ok: false, erro }); } };
      proc = p; dono = sender;
      const limite = setTimeout(() => falhou('O controle demorou demais pra ligar.'), 6000);
      p.stdin.on('error', () => {});
      p.stdout.on('data', pedaco => {
        const linhas = (resto + pedaco).split(/\r?\n/);
        resto = linhas.pop();
        for (const linha of linhas) {
          const [nome, a, b] = linha.split(' ');
          if (nome === 'vigem') controle = a === '1';
          else if (nome === 'error:') falhou(a === 'sem' ? 'Falta instalar o driver do controle virtual.' : 'Não achei a tela transmitida.');
          else if (nome === 'ready' && !pronto) {
            pronto = true; clearTimeout(limite);
            resolve({ ok: true, controle, atalho: atalho() });
          } else if (proc !== p) continue;
          else if (nome === 'mouse') mandar({ tipo: 'mouse', preso: a === 'preso' });
          else if (nome === 'foco') mandar({ tipo: 'foco', foco: a === '1' });
          else if (nome === 'vibra') mandar({ tipo: 'vibra', forte: Number(a) || 0, fraco: Number(b) || 0 });
          else if (nome === 'fim') { mandar({ tipo: 'fim' }); parar(); }
        }
      });
      p.on('error', () => falhou('Não consegui abrir o controle virtual.'));
      p.on('exit', () => {
        clearTimeout(limite);
        falhou('O controle virtual fechou sozinho.');
        if (proc === p) { mandar({ tipo: 'fim' }); parar(); }
      });
    });
  }
  function dados(sender, pacote) {
    if (!proc || sender !== dono || !(pacote instanceof Uint8Array) || !pacote.length || pacote.length > 64) return;
    if (proc.stdin.writableLength > 65536) return; // travou: melhor perder do que repetir tudo atrasado
    proc.stdin.write(enquadrar(pacote));
  }
  function setup() {
    ipcMain.handle('controle-checar', event => confiavel(event) ? checar() : { suportado: false, driver: false });
    ipcMain.handle('controle-iniciar', (event, opcoes) => confiavel(event) ? iniciar(event.sender, opcoes || {}) : { ok: false, erro: 'Não permitido.' });
    ipcMain.handle('controle-parar', event => { if (event.sender === dono) parar(); });
    ipcMain.handle('controle-driver', event => { if (confiavel(event)) shell.openExternal(DRIVER_URL); });
    ipcMain.on('controle-dados', (event, pacote) => dados(event.sender, pacote));
  }
  return { setup, parar, atalho, iniciar, checar, dados };
}
module.exports = { createControleRemoto, alvoDaFonte, enquadrar, ATALHO };
