const path = require('node:path');
const { ipcMain } = require('electron');

const players = new WeakMap();

function updateStreamWindowTheme(mainWindow, colors) {
  for (const child of players.get(mainWindow) || []) {
    if (child.isDestroyed()) continue;
    child.setBackgroundColor(colors.color);
    if (process.platform !== 'darwin') child.setTitleBarOverlay({ ...colors, color: '#00000000', height: 44 });
  }
}

// Só o player local pode abrir uma janela do app; links continuam no navegador.
function setupStreamWindow(mainWindow, shell, { getTitleBarColors = () => ({ color: '#1e1f22', symbolColor: '#dbdee1' }) } = {}) {
  const children = new Set();
  players.set(mainWindow, children);
  const playerUrl = 'telinha://app/stream-window.html';
  mainWindow.webContents.setWindowOpenHandler(({ url, frameName }) => {
    if (url === playerUrl && frameName === 'teletela-stream') {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 960, height: 580, minWidth: 320, minHeight: 240,
          title: 'Transmissão — Teletela',
          icon: path.join(__dirname, '..', 'public', 'icon.png'),
          frame: true, backgroundColor: getTitleBarColors().color,
          ...(process.platform === 'darwin'
            ? { titleBarStyle: 'hiddenInset' }
            // Transparente: no Vidro o fundo colorido passa por baixo dos botões da janela.
            : { titleBarStyle: 'hidden', titleBarOverlay: { ...getTitleBarColors(), color: '#00000000', height: 44 } }),
          autoHideMenuBar: true, resizable: true, maximizable: true,
          fullscreenable: true,
          webPreferences: {
            contextIsolation: true, nodeIntegration: false,
            backgroundThrottling: false
          }
        }
      };
    }
    if (/^https?:\/\//i.test(url)) shell.openExternal(url).catch(() => {});
    return { action: 'deny' };
  });
  // Fixar por cima (como a janela destacada do Discord). 'floating' fica acima das janelas comuns
  // no Windows e no macOS; no Wayland o compositor ignora (o botão nem aparece lá).
  ipcMain.removeHandler('fixar-transmissao');
  ipcMain.handle('fixar-transmissao', (event, ligar) => {
    if (event.sender !== mainWindow.webContents) return false;
    let fixada = false;
    for (const child of children) {
      if (child.isDestroyed()) continue;
      child.setAlwaysOnTop(Boolean(ligar), 'floating');
      if (process.platform === 'darwin') child.setVisibleOnAllWorkspaces(Boolean(ligar), { visibleOnFullScreen: true });
      fixada = child.isAlwaysOnTop();
    }
    return fixada;
  });
  mainWindow.webContents.on('did-create-window', (child, details) => {
    children.add(child);
    child.on('closed', () => children.delete(child));
    child.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    child.webContents.on('will-navigate', (event, url) => {
      if (url !== details.url) event.preventDefault();
    });
  });
}

module.exports = { setupStreamWindow, updateStreamWindowTheme };
