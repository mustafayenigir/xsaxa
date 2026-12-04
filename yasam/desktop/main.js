// Yaşam Ağacı — Windows uygulaması (Electron). Arayüz telefonla ortak: web/ klasörü.
'use strict';
const { app, BrowserWindow, ipcMain, shell, dialog, session, desktopCapturer, clipboard, utilityProcess, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

const API_URL = process.env.YASAM_API || 'https://script.google.com/macros/s/AKfycbyUwCt2kyUA4npnPIaqJztXCNsq6B0anGvRWaW5UwfHKBhHbgGadagfocj-KH2jeSYt/exec';
const SURUM_URL = 'https://github.com/mustafayenigir/xsaxa/releases/download/yasam-windows/version.json';
const WEB_TABAN = process.env.YASAM_WEB_TABAN || 'https://github.com/mustafayenigir/xsaxa/releases/download/yasam-windows/';
const WEB_SURUM_URL = WEB_TABAN + 'web-surum.json';
const WEB_PAKET_URL = WEB_TABAN + 'web-paket.json';
const GOOGLE_GIRIS = 'https://accounts.google.com/ServiceLogin?hl=tr&continue=https%3A%2F%2Fmyaccount.google.com%2F';
const ICON = path.join(__dirname, 'build', 'icon.png');
const ICERIK = 'persist:icerik';           // içerik pencereleri + Google oturumu
const adblock = require('./adblock.js');

// Veriler %APPDATA%\\YasamAgaci altında (Türkçe harfsiz klasör adı)
app.setPath('userData', path.join(app.getPath('appData'), 'YasamAgaci'));
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
app.setAppUserModelId('com.yasamagaci.pc');

// ---------------------------------------------------------------- yerel depo (günlük, notlar, balıklar)
const VERI = path.join(app.getPath('userData'), 'veri');
fs.mkdirSync(VERI, { recursive: true });
const dosya = (k) => path.join(VERI, encodeURIComponent(k).replace(/\*/g, '%2A') + '.json');
ipcMain.on('get', (e, k) => { try { e.returnValue = fs.readFileSync(dosya(k), 'utf8'); } catch (_) { e.returnValue = ''; } });
ipcMain.on('set', (e, k, v) => {
  try { const f = dosya(k); fs.writeFileSync(f + '.tmp', v); fs.renameSync(f + '.tmp', f); e.returnValue = true; } catch (_) { e.returnValue = false; }
});
ipcMain.on('del', (e, k) => { try { fs.unlinkSync(dosya(k)); } catch (_) {} e.returnValue = true; });
ipcMain.on('all', (e, on) => {
  const o = {};
  try {
    for (const f of fs.readdirSync(VERI)) {
      if (!f.endsWith('.json')) continue;
      let k; try { k = decodeURIComponent(f.slice(0, -5)); } catch (_) { continue; }
      if (k.startsWith(on)) { try { o[k] = fs.readFileSync(path.join(VERI, f), 'utf8'); } catch (_) {} }
    }
  } catch (_) {}
  e.returnValue = JSON.stringify(o);
});

// ---------------------------------------------------------------- sunucu
ipcMain.handle('post', async (_e, govde) => {
  try {
    const r = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: govde, redirect: 'follow', signal: AbortSignal.timeout(60000) });
    const t = await r.text();
    return t.trim().startsWith('{') ? t : null;
  } catch (_) { return null; }
});

// ---------------------------------------------------------------- arayüz güncellemesi (kurulum dosyası olmadan)
// Arayüz (web/) değişince yalnızca küçük bir paket (~200 KB) iner ve uygulama yeniden açılınca geçerli olur.
// Ses modeli (~800 MB) ayrı klasörde durur; hiçbir güncellemede yeniden inmez.
const KOPRU = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'kopru.json'), 'utf8')).kopru || 1; } catch (_) { return 1; } })();
const EXE_KOD = Number(String(app.getVersion()).split('.')[1]) || 0;
const WEB_KOK = path.join(app.getPath('userData'), 'arayuz');   // arayuz/<kod>/ + aktif.json
function guncelWeb() {
  try {
    const b = JSON.parse(fs.readFileSync(path.join(WEB_KOK, 'aktif.json'), 'utf8'));
    const dizin = path.join(WEB_KOK, String(Number(b.kod)));
    if (b.kod > EXE_KOD && (b.kopru || 1) <= KOPRU && fs.existsSync(path.join(dizin, 'index.html'))) return { kod: Number(b.kod), dizin };
  } catch (_) {}
  return null;
}
const AKTIF_WEB = guncelWeb();
const WEB_DIZIN = AKTIF_WEB ? AKTIF_WEB.dizin : path.join(__dirname, 'web');
const AKTIF_KOD = AKTIF_WEB ? AKTIF_WEB.kod : EXE_KOD;
let hazirWeb = null;     // indirildi, yeniden açılınca geçerli olacak

// Eski arayüz klasörlerini temizle (kullanılan hariç)
try {
  for (const d of fs.readdirSync(WEB_KOK)) {
    const tam = path.join(WEB_KOK, d);
    if (/^\d+$/.test(d) && tam !== WEB_DIZIN) fs.rmSync(tam, { recursive: true, force: true });
  }
} catch (_) {}

async function webGuncellemesiIndir() {
  try {
    const s = await (await fetch(WEB_SURUM_URL + '?t=' + Math.floor(Date.now() / 60000), { redirect: 'follow', signal: AbortSignal.timeout(20000) })).json();
    const kod = Number(s.kod);
    if (!(kod > (hazirWeb ? hazirWeb.kod : AKTIF_KOD)) || (s.kopru || 1) > KOPRU) return null;
    const p = await (await fetch(WEB_PAKET_URL + '?k=' + kod, { redirect: 'follow', signal: AbortSignal.timeout(60000) })).json();
    if (Number(p.kod) !== kod || !p.dosyalar || !p.dosyalar['index.html']) return null;
    const dizin = path.join(WEB_KOK, String(kod));
    fs.rmSync(dizin, { recursive: true, force: true });
    fs.mkdirSync(dizin, { recursive: true });
    for (const [ad, icerik] of Object.entries(p.dosyalar)) {
      if (!/^[\w.-]+$/.test(ad)) continue;                  // yalnızca düz dosya adları
      fs.writeFileSync(path.join(dizin, ad), icerik);
    }
    fs.writeFileSync(path.join(WEB_KOK, 'aktif.json'), JSON.stringify({ kod, kopru: p.kopru || 1 }));
    hazirWeb = { kod };
    return hazirWeb;
  } catch (_) { return null; }
}

// ---------------------------------------------------------------- ana pencere
let win = null;
const pencereAyar = path.join(app.getPath('userData'), 'pencere.json');
function pencereOlcu() { try { return JSON.parse(fs.readFileSync(pencereAyar, 'utf8')); } catch (_) { return { width: 480, height: 860 }; } }

function anaPencere() {
  const o = pencereOlcu();
  win = new BrowserWindow({
    width: o.width || 480, height: o.height || 860, x: o.x, y: o.y, minWidth: 380, minHeight: 560,
    title: 'Yaşam Ağacı', icon: ICON, backgroundColor: '#F3F7F3', autoHideMenuBar: true, show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, backgroundThrottling: false, spellcheck: true },
  });
  win.setMenu(null);
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(WEB_DIZIN, 'index.html'));
  const wc = win.webContents;
  wc.setWindowOpenHandler(({ url }) => { disariAc(url); return { action: 'deny' }; });
  wc.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) { e.preventDefault(); disariAc(url); } });
  wc.session.setSpellCheckerLanguages(['tr']);
  wc.on('context-menu', (_e, p) => {
    const m = [];
    for (const s of (p.dictionarySuggestions || []).slice(0, 5)) m.push({ label: s, click: () => wc.replaceMisspelling(s) });
    if (m.length) m.push({ type: 'separator' });
    if (p.isEditable) m.push({ role: 'cut', label: 'Kes' }, { role: 'copy', label: 'Kopyala' }, { role: 'paste', label: 'Yapıştır' }, { role: 'selectAll', label: 'Tümünü seç' });
    else if (p.selectionText) m.push({ role: 'copy', label: 'Kopyala' });
    if (m.length) Menu.buildFromTemplate(m).popup();
  });
  wc.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F12' && input.control && input.shift) wc.toggleDevTools();
  });
  win.on('close', () => { try { fs.writeFileSync(pencereAyar, JSON.stringify(win.getBounds())); } catch (_) {} });
  win.on('closed', () => { win = null; });
}

// Mikrofon ve bilgisayar sesi (Zoom) izinleri; ekranı seçtirmeden "bilgisayar sesi" verilir
function izinler() {
  session.defaultSession.setPermissionRequestHandler((wc, izin, cb) => cb(['media', 'display-capture', 'clipboard-sanitized-write', 'notifications'].includes(izin)));
  session.defaultSession.setDisplayMediaRequestHandler((_req, cb) => {
    desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } })
      .then((k) => cb({ video: k[0], audio: 'loopback' }))
      .catch(() => cb({}));
  });
}

// ---------------------------------------------------------------- içerik pencereleri (YouTube vb.)
function icerikOturumu() {
  const s = session.fromPartition(ICERIK);
  if (!s.__kuruldu) {
    s.__kuruldu = true;
    const hostlar = adblock.domains;
    s.webRequest.onBeforeRequest({ urls: ['*://*/*'] }, (d, cb) => {
      try {
        const h = new URL(d.url).hostname;
        cb({ cancel: hostlar.some((x) => h === x || h.endsWith('.' + x)) });
      } catch (_) { cb({}); }
    });
    s.setUserAgent(s.getUserAgent().replace(/\sElectron\/\S+/i, '').replace(/\s?yasam-agaci\/\S+/i, ''));
  }
  return s;
}

function icerikPenceresi(url, ad, google) {
  const w = new BrowserWindow({
    width: google ? 520 : 1200, height: google ? 760 : 800, title: ad || 'Yaşam Ağacı', icon: ICON, autoHideMenuBar: true,
    backgroundColor: '#000000', parent: google ? win || undefined : undefined,
    webPreferences: { session: icerikOturumu(), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
  });
  w.setMenu(null);
  if (!google) w.maximize();
  const wc = w.webContents;
  wc.setWindowOpenHandler(({ url: u }) => { if (/^https?:/i.test(u)) wc.loadURL(u); else disariAc(u); return { action: 'deny' }; });
  wc.on('did-finish-load', () => { if (!google) wc.insertCSS(adblock.css).catch(() => {}); });
  wc.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'Escape' && !w.isFullScreen()) { e.preventDefault(); w.close(); }
    if ((i.alt && i.key === 'ArrowLeft') || i.key === 'BrowserBack') { if (wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack(); }
    if (i.key === 'F5') wc.reload();
    if (i.key === 'F11') w.setFullScreen(!w.isFullScreen());
  });
  wc.on('enter-html-full-screen', () => w.setFullScreen(true));
  wc.on('leave-html-full-screen', () => w.setFullScreen(false));
  if (google) {
    wc.on('did-navigate', async (_e, u) => {
      if (/^https:\/\/myaccount\.google\.com/i.test(u) && await googleBagli()) {
        dialog.showMessageBox(w, { type: 'info', title: 'Google hesabı', message: 'Google hesabınız bağlandı ✓', buttons: ['Tamam'] }).then(() => w.close());
      }
    });
  }
  w.loadURL(url);
  return w;
}

async function googleBagli() {
  try {
    const c = await icerikOturumu().cookies.get({});
    return c.some((x) => /^(SID|__Secure-1PSID|__Secure-3PSID)$/.test(x.name) && /google\.com$/i.test(x.domain || ''));
  } catch (_) { return false; }
}

function disariAc(url) {
  if (/^(https?|mailto|tel|sms|zoommtg|zoomus):/i.test(String(url))) shell.openExternal(url).catch(() => {});
}

ipcMain.on('openSite', (_e, url, ad) => { if (/^https:\/\//i.test(url)) icerikPenceresi(url, ad, false); });
ipcMain.on('openZoom', (_e, url) => disariAc(url));
ipcMain.on('openExternal', (_e, url) => disariAc(url));
ipcMain.on('googleOpen', () => icerikPenceresi(GOOGLE_GIRIS, 'Google hesabı', true));
ipcMain.handle('googleStatus', async () => ({ bagli: await googleBagli() }));
ipcMain.handle('googleSignOut', async () => { try { await icerikOturumu().clearStorageData(); } catch (_) {} return { ok: true }; });

// ---------------------------------------------------------------- dosya (Word, yedek)
ipcMain.handle('saveFile', async (_e, ad, mime, b64) => {
  const klasor = path.join(app.getPath('documents'), 'Yaşam Ağacı');
  try { fs.mkdirSync(klasor, { recursive: true }); } catch (_) {}
  const uzanti = path.extname(ad).slice(1) || 'docx';
  const r = await dialog.showSaveDialog(win, {
    title: 'Kaydet', defaultPath: path.join(klasor, ad),
    filters: [uzanti === 'json' ? { name: 'Yedek dosyası', extensions: ['json'] } : { name: 'Word belgesi', extensions: ['docx'] }],
  });
  if (r.canceled || !r.filePath) return { ok: false, iptal: true };
  try {
    fs.writeFileSync(r.filePath, Buffer.from(b64, 'base64'));
    return { ok: true, yer: r.filePath, yol: r.filePath };
  } catch (_) { return { ok: false, mesaj: 'Dosya yazılamadı.' }; }
});
ipcMain.on('openFile', (_e, p) => { shell.openPath(p).then((h) => { if (h) dialog.showErrorBox('Açılamadı', 'Bu dosyayı açacak program yok (ör. Microsoft Word).'); }); });
ipcMain.on('shareFile', (_e, p) => shell.showItemInFolder(p));
ipcMain.on('copy', (_e, t) => clipboard.writeText(String(t)));
ipcMain.on('exitApp', () => app.quit());
ipcMain.on('version', (e) => { e.returnValue = '2.' + AKTIF_KOD; });
ipcMain.on('model', (e) => { e.returnValue = `Windows ${os.release()} · ${os.cpus().length} çekirdek · ${Math.round(os.totalmem() / 1073741824)} GB`; });

// ---------------------------------------------------------------- güncelleme
ipcMain.handle('checkUpdate', async () => {
  // Önce küçük arayüz güncellemesi; yetmiyorsa (uygulamanın kendisi değiştiyse) kurulum dosyası
  const w = await webGuncellemesiIndir();
  if (w || hazirWeb) return { ok: true, yeni: true, ad: '2.' + (w || hazirWeb).kod, url: 'arayuz' };
  try {
    const r = await fetch(SURUM_URL + '?t=' + Math.floor(Date.now() / 60000), { redirect: 'follow', signal: AbortSignal.timeout(20000) });
    const j = await r.json();
    return { ok: true, yeni: Number(j.code) > AKTIF_KOD && /^https:\/\//.test(j.exe || ''), ad: j.name, url: j.exe };
  } catch (_) { return { ok: false }; }
});
ipcMain.on('installUpdate', (_e, url) => {
  if (url === 'arayuz') { app.relaunch(); app.exit(0); return; }      // küçük güncelleme: yeniden aç
  if (!/^https:\/\//.test(url || '')) return;
  shell.openExternal(url);
  dialog.showMessageBox(win, { type: 'info', title: 'Güncelleme', message: 'Yeni sürüm tarayıcınızda iniyor. İnen dosyayı açınca Yaşam Ağacı güncellenir (notlarınız silinmez).', buttons: ['Tamam'] });
});

// ---------------------------------------------------------------- konuşmayı yazıya çevirme (Whisper, bilgisayarda çalışır)
let stt = null, sttSira = 0;
const sttBekleyen = new Map();
let sttDinleyen = null;
function sttSureci() {
  if (stt) return stt;
  stt = utilityProcess.fork(path.join(__dirname, 'stt.js'), [], {
    serviceName: 'Yaşam Ağacı ses tanıma',
    env: { ...process.env, YASAM_MODEL_DIR: path.join(app.getPath('userData'), 'ses-modeli') },
    stdio: 'ignore',
  });
  stt.on('message', (m) => {
    if (m && m.tur === 'ilerleme') { if (sttDinleyen && !sttDinleyen.isDestroyed()) sttDinleyen.send('stt-ilerleme', m); return; }
    const f = sttBekleyen.get(m && m.id);
    if (f) { sttBekleyen.delete(m.id); f(m); }
  });
  stt.on('exit', () => {
    stt = null;
    for (const f of sttBekleyen.values()) f({ ok: false, mesaj: 'Ses tanıma durdu.' });
    sttBekleyen.clear();
  });
  return stt;
}
function sttIste(mesaj) {
  return new Promise((coz) => {
    const id = ++sttSira;
    sttBekleyen.set(id, coz);
    sttSureci().postMessage({ ...mesaj, id });
  });
}
ipcMain.handle('stt-hazirla', (e) => { sttDinleyen = e.sender; return sttIste({ tur: 'yukle' }); });
ipcMain.handle('stt-coz', (_e, ses) => sttIste({ tur: 'coz', ses }));

// ---------------------------------------------------------------- başlat
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  izinler();
  anaPencere();
  // Arka planda arayüz güncellemesini indir; bir sonraki açılışta geçerli olur
  setTimeout(() => { webGuncellemesiIndir(); }, 10000);
});
app.on('window-all-closed', () => { if (stt) stt.kill(); app.quit(); });
