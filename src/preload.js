const { contextBridge, ipcRenderer } = require('electron');

const CHANNELS = ['init', 'windows', 'settings', 'cursor', 'clear', 'hidden', 'face'];

contextBridge.exposeInMainWorld('snowAPI', {
  on(channel, cb) {
    if (!CHANNELS.includes(channel)) return;
    ipcRenderer.on(channel, (_e, data) => cb(data));
  },
  ready() {
    ipcRenderer.send('overlay-ready');
  },
  // yüz kırpma penceresi
  saveFace(dataUrl) {
    ipcRenderer.send('face-save', String(dataUrl));
  },
  cancelFace() {
    ipcRenderer.send('face-cancel');
  },
});
