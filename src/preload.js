'use strict';

/**
 * 桌宠窗口的 preload：只把必要的几个函数暴露给页面。
 * 页面里拿不到 Node / require，这是 Electron 的安全做法（contextIsolation）。
 */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rubi', {
  // main → renderer
  onCursor: (cb) => ipcRenderer.on('pet:cursor', (_event, payload) => cb(payload)),
  onCommand: (cb) => ipcRenderer.on('pet:command', (_event, name) => cb(name)),
  onSettings: (cb) => ipcRenderer.on('pet:settings', (_event, settings) => cb(settings)),

  // renderer → main
  setInteractive: (on) => ipcRenderer.send('pet:interactive', Boolean(on)),
  startDrag: () => ipcRenderer.send('pet:drag-start'),
  endDrag: () => ipcRenderer.send('pet:drag-end'),
  openMenu: () => ipcRenderer.send('pet:menu'),
  reportState: (state) => ipcRenderer.send('pet:state', state),
  ready: () => ipcRenderer.send('pet:ready'),
  getSettings: () => ipcRenderer.invoke('settings:get-public'),
});
