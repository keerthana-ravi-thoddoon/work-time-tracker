const { app, BrowserWindow, ipcMain, Menu, powerMonitor } = require('electron');
const path = require('path');

let mainWindow;
let suspendedAt;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 420,
    height: 250,
    resizable: false,
    alwaysOnTop: true,
    autoHideMenuBar: true,
    title: 'Work Time Tracker',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  mainWindow.setMenuBarVisibility(false);

  mainWindow.webContents.on('did-fail-load', (_event, code, description, url) => {
    console.error(`Timer UI failed to load (${code}): ${description} - ${url}`);
  });
  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error(`Timer UI renderer exited: ${details.reason}`);
  });

  if (process.env.ELECTRON_START_URL) {
    mainWindow.loadURL(process.env.ELECTRON_START_URL);
  } else {
    mainWindow
      .loadFile(path.join(app.getAppPath(), 'dist', 'index.html'))
      .catch((error) => console.error('Unable to load timer UI:', error));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createWindow();

  powerMonitor.on('suspend', () => {
    suspendedAt = Date.now();
    mainWindow?.webContents.send('system:suspend', suspendedAt);
  });

  powerMonitor.on('resume', () => {
    const sleptFor = suspendedAt ? Date.now() - suspendedAt : 0;
    suspendedAt = undefined;
    mainWindow?.webContents.send('system:resume', sleptFor);
  });

  powerMonitor.on('unlock-screen', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      } else {
        mainWindow.show();
      }
      mainWindow.setAlwaysOnTop(true);
      mainWindow.focus();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  app.quit();
});

ipcMain.handle('startup:get', () => app.getLoginItemSettings());

ipcMain.handle('startup:set', (_event, enabled) => {
  app.setLoginItemSettings({
    openAtLogin: Boolean(enabled),
    path: app.isPackaged ? process.execPath : undefined,
    args: app.isPackaged ? undefined : [app.getAppPath()],
  });

  return app.getLoginItemSettings();
});

ipcMain.handle('app:close', () => {
  app.quit();
});
