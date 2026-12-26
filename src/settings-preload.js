'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rubiSettings', {
  get: () => ipcRenderer.invoke('settings:get-public'),
  save: (patch) => ipcRenderer.invoke('settings:save', patch),
  close: () => ipcRenderer.send('settings:close'),
  openRepo: () => ipcRenderer.send('app:open-repo'),
  resetPosition: () => ipcRenderer.send('pet:reset-position'),
});
