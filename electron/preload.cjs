const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getStartupStatus: () => ipcRenderer.invoke('startup:get'),
  setStartupEnabled: (enabled) => ipcRenderer.invoke('startup:set', enabled),
  closeApp: () => ipcRenderer.invoke('app:close'),
  onSystemSuspend: (callback) => {
    const listener = (_event, suspendedAt) => callback(suspendedAt);
    ipcRenderer.on('system:suspend', listener);
    return () => ipcRenderer.removeListener('system:suspend', listener);
  },
  onSystemResume: (callback) => {
    const listener = (_event, sleptFor) => callback(sleptFor);
    ipcRenderer.on('system:resume', listener);
    return () => ipcRenderer.removeListener('system:resume', listener);
  },
});
