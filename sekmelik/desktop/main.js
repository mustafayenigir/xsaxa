// Sekmelik — Windows uygulaması (Electron).
// Linkleri gruplar ve alt gruplar içinde saklar, notlar alır, seçilen tarayıcıda tek tıkla açar.
'use strict';
const { app, BrowserWindow, ipcMain, shell, dialog, Menu, Tray, Notification, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const tarayicilar = require('./tarayicilar.js');
const { Izleyici, ozet, baslangicProgramlari } = require('./sistem.js');

const SURUM_URL = 'https://github.com/mustafayenigir/xsaxa/releases/download/sekmelik-windows/version.json';
const ICON = path.join(__dirname, 'build', 'icon.png');

app.setPath('userData', path.join(app.getPath('appData'), 'Sekmelik'));
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
app.setAppUserModelId('com.sekmelik.pc');

// ---------------------------------------------------------------- veri dosyası
// %APPDATA%\Sekmelik\veri.json  +  yedekler\ (her gün bir kopya, son 30 gün)
const VERI = path.join(app.getPath('userData'), 'veri.json');
const YEDEK = path.join(app.getPath('userData'), 'yedekler');
fs.mkdirSync(YEDEK, { recursive: true });

function oku() { try { return fs.readFileSync(VERI, 'utf8'); } catch (_) { return ''; } }
function yaz(metin) {
  if (typeof metin !== 'string' || !metin.startsWith('{')) return false;
  try {
    fs.writeFileSync(VERI + '.tmp', metin);
    fs.renameSync(VERI + '.tmp', VERI);
    sonVeri = metin;
    return true;
  } catch (_) { return false; }
}
function gunlukYedek() {
  try {
    if (!fs.existsSync(VERI)) return;
    const gun = new Date().toISOString().slice(0, 10);
    const hedef = path.join(YEDEK, `veri-${gun}.json`);
    if (!fs.existsSync(hedef)) fs.copyFileSync(VERI, hedef);
    const eski = fs.readdirSync(YEDEK).filter((f) => /^veri-\d{4}-\d\d-\d\d\.json$/.test(f)).sort();
    for (const f of eski.slice(0, Math.max(0, eski.length - 30))) fs.unlinkSync(path.join(YEDEK, f));
  } catch (_) {}
}
let sonVeri = oku();
gunlukYedek();

const ayar = () => { try { return JSON.parse(sonVeri || '{}').ayarlar || {}; } catch (_) { return {}; } };

ipcMain.on('yukle', (e) => { e.returnValue = sonVeri; });
ipcMain.handle('kaydet', (_e, metin) => yaz(metin));
ipcMain.on('kaydetSenkron', (e, metin) => { e.returnValue = yaz(metin); });
ipcMain.on('surum', (e) => { e.returnValue = app.getVersion(); });

// ---------------------------------------------------------------- tarayıcılar
ipcMain.handle('tarayicilar', (_e, yenile) => tarayicilar.bul(!!yenile));
ipcMain.handle('ac', (_e, istek) => tarayicilar.ac(istek || {}, shell));
ipcMain.handle('yerImleri', (_e, t, p) => tarayicilar.yerImleri(t, p));
ipcMain.handle('harici', (_e, u) => {
  if (/^(https?:|ms-settings:)/i.test(String(u))) return shell.openExternal(String(u));
  return false;
});
ipcMain.handle('gorevYoneticisi', () => {
  if (process.platform !== 'win32') return false;
  try { spawn('taskmgr.exe', [], { detached: true, stdio: 'ignore' }).unref(); return true; } catch (_) { return false; }
});
ipcMain.handle('yedekKlasoru', () => shell.openPath(YEDEK));

// Google E-Tablo eşitlemesi: Apps Script web uygulamasına istek (yalnızca script.google.com).
// Google önce 302 ile script.googleusercontent.com'a yönlendirir; fetch bunu GET olarak izler, cevap oradan gelir.
ipcMain.handle('post', async (_e, url, govde) => {
  if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(String(url))) return null;
  try {
    const r = await fetch(url, {
      method: 'POST', redirect: 'follow', body: String(govde || ''),
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      signal: AbortSignal.timeout(60000),
    });
    return await r.text();
  } catch (_) { return null; }
});

// Sayfa başlığını getir (link eklerken başlık yazmak zorunda kalınmasın)
ipcMain.handle('baslik', async (_e, url) => {
  if (!tarayicilar.gecerli(url)) return '';
  try {
    const r = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0 Safari/537.36', 'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.8' },
    });
    if (!r.ok || !/html/i.test(r.headers.get('content-type') || '')) return '';
    const okuyucu = r.body.getReader();
    const parcalar = [];
    let boy = 0;
    while (boy < 300000) {
      const { done, value } = await okuyucu.read();
      if (done) break;
      parcalar.push(value); boy += value.length;
      if (Buffer.concat(parcalar).toString('latin1').includes('</title>')) break;
    }
    try { okuyucu.cancel(); } catch (_) {}
    const ham = Buffer.concat(parcalar);
    let kod = (/charset=([\w-]+)/i.exec(r.headers.get('content-type') || '') || [])[1];
    if (!kod) kod = (/<meta[^>]+charset=["']?([\w-]+)/i.exec(ham.toString('latin1')) || [])[1];
    let metin;
    try { metin = new TextDecoder(kod || 'utf-8').decode(ham); } catch (_) { metin = new TextDecoder('utf-8').decode(ham); }
    const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(metin)
      || /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i.exec(metin);
    if (!m) return '';
    return m[1].replace(/\s+/g, ' ').trim()
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
      .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
      .slice(0, 300);
  } catch (_) { return ''; }
});

// ---------------------------------------------------------------- yedek dışa / içe aktarma
ipcMain.handle('disaAktar', async (_e, metin) => {
  const gun = new Date().toISOString().slice(0, 10);
  const r = await dialog.showSaveDialog(pencere, {
    title: 'Sekmelik yedeğini kaydet',
    defaultPath: path.join(app.getPath('documents'), `Sekmelik-yedek-${gun}.json`),
    filters: [{ name: 'Sekmelik yedeği', extensions: ['json'] }],
  });
  if (r.canceled || !r.filePath) return false;
  try { fs.writeFileSync(r.filePath, metin); return true; } catch (_) { return false; }
});
ipcMain.handle('dosyaSec', async () => {
  const r = await dialog.showOpenDialog(pencere, {
    title: 'İçe aktarılacak dosyayı seç',
    properties: ['openFile'],
    filters: [{ name: 'Sekmelik yedeği veya yer imleri', extensions: ['json', 'html', 'htm'] }],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  try {
    const f = r.filePaths[0];
    if (fs.statSync(f).size > 50 * 1024 * 1024) return { hata: 'Dosya çok büyük.' };
    return { ad: path.basename(f), icerik: fs.readFileSync(f, 'utf8') };
  } catch (_) { return { hata: 'Dosya okunamadı.' }; }
});

// ---------------------------------------------------------------- bilgisayar durumu
let izleyici = null;
ipcMain.handle('sistemBasla', (e) => {
  if (!izleyici) izleyici = new Izleyici((v) => { if (pencere && !pencere.isDestroyed()) pencere.webContents.send('sistem', v); });
  izleyici.baslat();
  return true;
});
ipcMain.handle('sistemDur', () => { if (izleyici) izleyici.durdur(); return true; });
ipcMain.handle('sistemOzet', () => ozet());
ipcMain.handle('baslangic', () => baslangicProgramlari());

// ---------------------------------------------------------------- bildirim (hatırlatmalar)
ipcMain.handle('bildirim', (_e, baslik, govde, linkId) => {
  if (!Notification.isSupported()) return false;
  const n = new Notification({ title: baslik, body: govde, icon: ICON });
  n.on('click', () => { goster(); if (pencere) pencere.webContents.send('git', linkId); });
  n.show();
  return true;
});

// ---------------------------------------------------------------- ayarlar: tepside çalışma, Windows ile başlatma
let tepsi = null;
function ayarlariUygula() {
  const a = ayar();
  if (process.platform === 'win32' || process.platform === 'darwin') {
    try { app.setLoginItemSettings({ openAtLogin: !!a.windowsIleBaslat, args: ['--gizli'] }); } catch (_) {}
  }
  if (a.tepside && !tepsi) {
    tepsi = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
    tepsi.setToolTip('Sekmelik');
    tepsi.setContextMenu(Menu.buildFromTemplate([
      { label: 'Sekmelik\'i aç', click: goster },
      { type: 'separator' },
      { label: 'Tamamen kapat', click: () => { cikiyor = true; app.quit(); } },
    ]));
    tepsi.on('click', goster);
  } else if (!a.tepside && tepsi) {
    tepsi.destroy(); tepsi = null;
  }
}
ipcMain.handle('ayarlarDegisti', () => { ayarlariUygula(); return true; });

// ---------------------------------------------------------------- güncelleme kontrolü
ipcMain.handle('guncelleme', async () => {
  try {
    const r = await fetch(SURUM_URL, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) return null;
    const j = await r.json();
    const benim = Number(String(app.getVersion()).split('.')[1]) || 0;
    return j.code > benim ? { surum: j.name, url: j.exe } : null;
  } catch (_) { return null; }
});

// ---------------------------------------------------------------- pencere
let pencere = null;
let cikiyor = false;

function goster() {
  if (!pencere) return pencereAc(true);
  if (pencere.isMinimized()) pencere.restore();
  pencere.show();
  pencere.focus();
}

function pencereAc(gorunur) {
  pencere = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 820,
    minHeight: 560,
    show: false,
    title: 'Sekmelik',
    icon: ICON,
    backgroundColor: '#f6f7fb',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
    },
  });
  pencere.webContents.session.setSpellCheckerLanguages(['tr-TR', 'en-US']);
  // Arayüz telefonla ortak: paketlenmiş uygulamada desktop/web, geliştirirken sekmelik/web
  const web = fs.existsSync(path.join(__dirname, 'web', 'index.html')) ? path.join(__dirname, 'web') : path.join(__dirname, '..', 'web');
  pencere.loadFile(path.join(web, 'index.html'));
  pencere.once('ready-to-show', () => { if (gorunur) pencere.show(); });

  // Sayfa içinden açılmaya çalışılan linkler varsayılan tarayıcıya gitsin, uygulama içinde açılmasın
  pencere.webContents.setWindowOpenHandler(({ url }) => {
    if (tarayicilar.gecerli(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  // Uygulama penceresi kendi sayfasından başka bir yere gitmesin (bırakılan dosya/link vb.)
  pencere.webContents.on('will-navigate', (e) => e.preventDefault());

  pencere.on('close', (e) => {
    if (!cikiyor && ayar().tepside) { e.preventDefault(); pencere.hide(); }
  });
  pencere.on('closed', () => { pencere = null; if (izleyici) izleyici.durdur(); });
}

app.on('second-instance', goster);
app.on('before-quit', () => { cikiyor = true; if (izleyici) izleyici.durdur(); });
app.on('window-all-closed', () => { if (!ayar().tepside) app.quit(); });

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const gizli = process.argv.includes('--gizli') && ayar().tepside;
  pencereAc(!gizli);
  ayarlariUygula();
});
