const { contextBridge, ipcRenderer, webFrame } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  // No Wayland quem escolhe a tela é o seletor do sistema (portal), não o do app
  isWayland: process.platform === 'linux' && Boolean(process.env.WAYLAND_DISPLAY),
  getDesktopSources: (options) => ipcRenderer.invoke('get-desktop-sources', options),
  selectDesktopSource: (sourceId) => ipcRenderer.invoke('select-desktop-source', sourceId),
  // Som de um app só (Linux)
  listAudioApps: () => ipcRenderer.invoke('list-audio-apps'),
  routeAppAudio: (key) => ipcRenderer.invoke('route-app-audio', key),
  unrouteAppAudio: () => ipcRenderer.invoke('unroute-app-audio'),
  // Som de um app só (Windows): PCM 16-bit 48 kHz estéreo vindo do telinha-audio.exe
  startWinAudio: (sourceId) => ipcRenderer.invoke('start-win-audio', sourceId),
  stopWinAudio: () => ipcRenderer.invoke('stop-win-audio'),
  // Passar o controle: amigos jogam por este PC (Windows ViGEmBus e Linux /dev/uinput; até 4 jogadores)
  controleChecar: () => ipcRenderer.invoke('controle-checar'),
  controleIniciar: (opcoes) => ipcRenderer.invoke('controle-iniciar', opcoes),
  controleParar: (slot) => ipcRenderer.invoke('controle-parar', slot),
  controleDriver: () => ipcRenderer.invoke('controle-driver'),
  controleDados: (pacote, slot) => ipcRenderer.send('controle-dados', pacote, slot),
  onControleAviso: (callback) => {
    ipcRenderer.removeAllListeners('controle-aviso');
    ipcRenderer.on('controle-aviso', (_event, aviso) => callback(aviso));
  },
  setZoom: (fator) => { if (fator >= 0.5 && fator <= 2) webFrame.setZoomFactor(fator); },
  // Preferências (perfil, volumes por pessoa, atalhos) guardadas no app, não no link da sala
  getPrefs: () => ipcRenderer.invoke('prefs-get'),
  getIdleSeconds: () => ipcRenderer.invoke('system-idle-seconds'),
  getAutostart: () => ipcRenderer.invoke('autostart-get'),
  setAutostart: enabled => ipcRenderer.invoke('autostart-set', enabled),
  // Aceleração por hardware: só muda depois de reiniciar o app
  getHardwareAcceleration: () => ipcRenderer.invoke('gpu-get'),
  setHardwareAcceleration: enabled => ipcRenderer.invoke('gpu-set', enabled),
  relaunchApp: () => ipcRenderer.invoke('app-relaunch'),
  dismissGpuCrash: () => ipcRenderer.invoke('gpu-crash-dismiss'),
  showCrashLog: () => ipcRenderer.invoke('crash-log-show'),
  getGameActivity: () => ipcRenderer.invoke('get-game-activity'),
  setPrefs: (patch) => ipcRenderer.invoke('prefs-set', patch),
  setGlobalHotkeys: (hotkeys) => ipcRenderer.invoke('set-global-hotkeys', hotkeys),
  onGlobalHotkey: (callback) => {
    ipcRenderer.removeAllListeners('global-hotkey');
    ipcRenderer.on('global-hotkey', (_event, action) => callback(action));
  },
  fixarTransmissao: (ligar) => ipcRenderer.invoke('fixar-transmissao', Boolean(ligar)),
  onJanelaVisivel: (callback) => {
    ipcRenderer.removeAllListeners('janela-visivel');
    ipcRenderer.on('janela-visivel', (_event, visivel) => callback(Boolean(visivel)));
  },
  onWinAudioData: (callback) => {
    const listener = (_event, chunk) => callback(chunk);
    ipcRenderer.on('win-audio-data', listener);
    return () => ipcRenderer.removeListener('win-audio-data', listener);
  }
});

// Início e entrada na sala.
contextBridge.exposeInMainWorld('telinhaLauncher', {
  getState: () => ipcRenderer.invoke('launcher-state'),
  getPreview: () => ipcRenderer.invoke('launcher-preview'),
  join: (url) => ipcRenderer.invoke('launcher-join', url)
});
