const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getStartupStatus: () => ipcRenderer.invoke('startup:get'),
  setStartupEnabled: (enabled) => ipcRenderer.invoke('startup:set', enabled),
  closeApp: () => ipcRenderer.invoke('app:close'),
});
