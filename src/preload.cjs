const { contextBridge, ipcRenderer, webUtils } = require('electron')

contextBridge.exposeInMainWorld('installer', {
  devices: () => ipcRenderer.invoke('devices'),
  pick: () => ipcRenderer.invoke('file'),
  drop: file => ipcRenderer.invoke('file', webUtils.getPathForFile(file)),
  install: (serial, automatic) => ipcRenderer.invoke('install', serial, automatic)
})
