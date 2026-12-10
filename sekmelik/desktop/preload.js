// Arayüzün ana süreçle konuştuğu küçük köprü (Node erişimi arayüze verilmez).
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sekmelik', {
  yukle: () => ipcRenderer.sendSync('yukle'),
  kaydet: (metin) => ipcRenderer.invoke('kaydet', metin),
  kaydetSenkron: (metin) => ipcRenderer.sendSync('kaydetSenkron', metin),
  surum: () => ipcRenderer.sendSync('surum'),

  tarayicilar: (yenile) => ipcRenderer.invoke('tarayicilar', yenile),
  ac: (istek) => ipcRenderer.invoke('ac', istek),
  baslik: (url) => ipcRenderer.invoke('baslik', url),
  post: (url, govde) => ipcRenderer.invoke('post', url, govde),
  yerImleri: (t, p) => ipcRenderer.invoke('yerImleri', t, p),
  harici: (u) => ipcRenderer.invoke('harici', u),

  disaAktar: (metin) => ipcRenderer.invoke('disaAktar', metin),
  dosyaSec: () => ipcRenderer.invoke('dosyaSec'),
  yedekKlasoru: () => ipcRenderer.invoke('yedekKlasoru'),

  sistemBasla: () => ipcRenderer.invoke('sistemBasla'),
  sistemDur: () => ipcRenderer.invoke('sistemDur'),
  sistemOzet: () => ipcRenderer.invoke('sistemOzet'),
  baslangic: () => ipcRenderer.invoke('baslangic'),
  gorevYoneticisi: () => ipcRenderer.invoke('gorevYoneticisi'),
  onSistem: (f) => ipcRenderer.on('sistem', (_e, v) => f(v)),

  bildirim: (b, g, id) => ipcRenderer.invoke('bildirim', b, g, id),
  onGit: (f) => ipcRenderer.on('git', (_e, id) => f(id)),
  ayarlarDegisti: () => ipcRenderer.invoke('ayarlarDegisti'),
  guncelleme: () => ipcRenderer.invoke('guncelleme'),
});
