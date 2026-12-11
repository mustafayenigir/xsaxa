// Yaşam Ağacı — Windows uygulaması (Electron). Arayüz telefonla ortak: web/ klasörü.
'use strict';
const { app, BrowserWindow, ipcMain, shell, dialog, session, desktopCapturer, clipboard, utilityProcess, Menu, safeStorage, protocol } = require('electron');
const { Readable } = require('stream');
const http = require('http');
const crypto = require('crypto');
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
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false, backgroundThrottling: false, spellcheck: true, plugins: true },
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

// ---------------------------------------------------------------- Google Drive (eğitim notları Google Doküman olarak)
// Yalnızca "drive.file" izni: uygulama kişinin Drive'ında yalnızca kendi açtığı klasör ve dosyaları görür.
// İzin kişinin tarayıcısında verilir (Google, uygulama içi pencerede izin vermeye izin vermez).
// İstemci bilgileri kodda durmaz: derleme sırasında GitHub'daki gizli ayardan google-istemci.json yazılır.
const G_ISTEMCI = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'google-istemci.json'), 'utf8')); } catch (_) { return null; } })();
const G_KAPSAM = 'https://www.googleapis.com/auth/drive.file';
const G_DOSYA = path.join(app.getPath('userData'), 'google-drive.json');
let gErisim = null;   // { token, bitis }
function gOku() {
  try {
    const j = JSON.parse(fs.readFileSync(G_DOSYA, 'utf8'));
    if (j.sifreli && safeStorage.isEncryptionAvailable()) return safeStorage.decryptString(Buffer.from(j.sifreli, 'base64'));
    return j.yenileme || null;
  } catch (_) { return null; }
}
function gYaz(yenileme) {
  try {
    if (!yenileme) { fs.rmSync(G_DOSYA, { force: true }); return; }
    const j = safeStorage.isEncryptionAvailable() ? { sifreli: safeStorage.encryptString(yenileme).toString('base64') } : { yenileme };
    fs.writeFileSync(G_DOSYA, JSON.stringify(j));
  } catch (_) {}
}
async function gJeton(govde) {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(Object.assign({ client_id: G_ISTEMCI.id, client_secret: G_ISTEMCI.sir }, govde)).toString(),
    signal: AbortSignal.timeout(30000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) { const e = new Error(j.error || ('jeton ' + r.status)); e.kod = j.error; throw e; }
  gErisim = { token: j.access_token, bitis: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
  if (j.refresh_token) gYaz(j.refresh_token);
  return j;
}
function gTarayicidaIzin() {
  return new Promise((coz, reddet) => {
    const dogrulayici = crypto.randomBytes(48).toString('base64url');
    const meydan = crypto.createHash('sha256').update(dogrulayici).digest('base64url');
    const durum = crypto.randomBytes(16).toString('hex');
    let bitti = false, zaman = 0;
    const sunucu = http.createServer((istek, yanit) => {
      const u = new URL(istek.url, 'http://127.0.0.1');
      if (u.pathname !== '/') { yanit.writeHead(404); yanit.end(); return; }
      const kod = u.searchParams.get('code'), hata = u.searchParams.get('error');
      const tamam = !!kod && u.searchParams.get('state') === durum;
      yanit.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      yanit.end('<!DOCTYPE html><meta charset="utf-8"><title>Yaşam Ağacı</title><body style="font-family:Segoe UI,sans-serif;text-align:center;padding:60px;color:#1b2b20">' +
        (tamam ? '<h1>🌳 Google Drive bağlandı</h1><p>Bu sekmeyi kapatıp Yaşam Ağacı\'na dönebilirsiniz.</p>' : '<h1>Bağlanamadı</h1><p>Yaşam Ağacı\'na dönüp yeniden deneyin.</p>') + '</body>');
      if (bitti) return;
      bitti = true; clearTimeout(zaman);
      const port = sunucu.address().port;
      sunucu.close();
      if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.focus(); }
      if (!tamam) { const e = new Error(hata || 'iptal'); e.kod = hata === 'access_denied' ? 'iptal' : 'izin'; reddet(e); return; }
      gJeton({ grant_type: 'authorization_code', code: kod, code_verifier: dogrulayici, redirect_uri: 'http://127.0.0.1:' + port }).then(coz, reddet);
    });
    zaman = setTimeout(() => { if (bitti) return; bitti = true; sunucu.close(); const e = new Error('zaman'); e.kod = 'iptal'; reddet(e); }, 5 * 60000);
    sunucu.listen(0, '127.0.0.1', () => {
      const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
        client_id: G_ISTEMCI.id, redirect_uri: 'http://127.0.0.1:' + sunucu.address().port, response_type: 'code', scope: G_KAPSAM, state: durum,
        code_challenge: meydan, code_challenge_method: 'S256', access_type: 'offline', prompt: 'consent',
      }).toString();
      shell.openExternal(url).catch(() => {});
    });
  });
}
ipcMain.handle('driveToken', async (_e, etkilesimli) => {
  if (!G_ISTEMCI || !G_ISTEMCI.id || !G_ISTEMCI.sir) return { ok: false, hata: 'ayar_yok' };
  try {
    if (gErisim && Date.now() < gErisim.bitis - 120000) return { ok: true, token: gErisim.token, sure: Math.floor((gErisim.bitis - Date.now()) / 1000) };
    const yenileme = gOku();
    if (yenileme) {
      try { await gJeton({ grant_type: 'refresh_token', refresh_token: yenileme }); return { ok: true, token: gErisim.token, sure: 3300 }; }
      catch (e) { if (e.kod === 'invalid_grant') gYaz(null); else if (!etkilesimli) return { ok: false, hata: 'ag' }; }
    }
    if (!etkilesimli) return { ok: false, hata: 'izin_gerek' };
    await gTarayicidaIzin();
    return { ok: true, token: gErisim.token, sure: 3300 };
  } catch (e) { return { ok: false, hata: e.kod || e.message || 'hata' }; }
});
ipcMain.handle('driveSignOut', async () => {
  const yenileme = gOku();
  gErisim = null; gYaz(null);
  if (yenileme) { try { await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(yenileme), { method: 'POST', signal: AbortSignal.timeout(15000) }); } catch (_) {} }
  return { ok: true };
});
ipcMain.handle('driveIstek', async (_e, json) => {
  try {
    const o = JSON.parse(json);
    if (!/^https:\/\/www\.googleapis\.com\/(upload\/)?drive\/v3\//.test(o.url || '')) return { status: 400, body: '' };
    let govde = o.body || undefined;
    if (govde && govde.parcalar) govde = Buffer.concat(govde.parcalar.map((p) => (p.b64 ? Buffer.from(p.b64, 'base64') : Buffer.from(String(p.metin || ''), 'utf8'))));
    const r = await fetch(o.url, { method: o.method || 'GET', headers: o.headers || {}, body: govde, signal: AbortSignal.timeout(120000) });
    return { status: r.status, body: await r.text() };
  } catch (_) { return { status: 0, body: '' }; }
});

// ---------------------------------------------------------------- Dosyalarım: klasör, video/ses oynatma
// Kişinin seçtiği klasörler hatırlanır; yalnızca bu klasörlerin içi listelenir ve oynatılır.
protocol.registerSchemesAsPrivileged([{ scheme: 'yasam-dosya', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);
const klasorAyar = path.join(app.getPath('userData'), 'medya-klasorler.json');
function izinliKlasorler() { try { return JSON.parse(fs.readFileSync(klasorAyar, 'utf8')) || []; } catch (_) { return []; } }
function klasorIzni(yol) {
  const t = path.resolve(String(yol || ''));
  return izinliKlasorler().some((k) => { const r = path.relative(path.resolve(k), t); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); });
}
const DOSYA_TUR = { mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mkv: 'video/x-matroska', mov: 'video/quicktime', avi: 'video/x-msvideo', ogv: 'video/ogg',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac', weba: 'audio/webm',
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', txt: 'text/plain; charset=utf-8' };
/** yasam-dosya://d/<base64url yol>/<ad> → dosya (video ileri-geri sarılabilsin diye parça parça). */
async function dosyaSun(req) {
  try {
    const parca = new URL(req.url).pathname.split('/')[1] || '';
    const yol = Buffer.from(parca, 'base64url').toString('utf8');
    if (!klasorIzni(yol)) return new Response('izin yok', { status: 403 });
    const st = await fs.promises.stat(yol);
    if (!st.isFile()) return new Response('yok', { status: 404 });
    const tur = DOSYA_TUR[path.extname(yol).slice(1).toLowerCase()] || 'application/octet-stream';
    const ortak = { 'Content-Type': tur, 'Accept-Ranges': 'bytes', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };
    const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get('range') || '');
    if (m && st.size > 0) {
      let bas, son;
      if (m[1] === '') { bas = Math.max(0, st.size - Number(m[2] || 0)); son = st.size - 1; }
      else { bas = Number(m[1]); son = m[2] === '' ? st.size - 1 : Math.min(Number(m[2]), st.size - 1); }
      if (bas > son || bas >= st.size) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${st.size}` } });
      return new Response(Readable.toWeb(fs.createReadStream(yol, { start: bas, end: son })), { status: 206,
        headers: { ...ortak, 'Content-Range': `bytes ${bas}-${son}/${st.size}`, 'Content-Length': String(son - bas + 1) } });
    }
    return new Response(Readable.toWeb(fs.createReadStream(yol)), { status: 200, headers: { ...ortak, 'Content-Length': String(st.size) } });
  } catch (_) { return new Response('hata', { status: 500 }); }
}
ipcMain.handle('klasorSec', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Klasör seçin', properties: ['openDirectory'] });
  if (r.canceled || !r.filePaths[0]) return { ok: false, iptal: true };
  const yol = r.filePaths[0], l = izinliKlasorler();
  if (!l.includes(yol)) { l.push(yol); fs.writeFileSync(klasorAyar, JSON.stringify(l)); }
  return { ok: true, yol, ad: path.basename(yol) || yol };
});
ipcMain.handle('klasorUnut', async (_e, yol) => {
  fs.writeFileSync(klasorAyar, JSON.stringify(izinliKlasorler().filter((k) => k !== yol)));
  return { ok: true };
});
const GIZLI = /^(\.|~\$|desktop\.ini$|thumbs\.db$|\$recycle\.bin$|system volume information$)/i;
ipcMain.handle('klasorListe', async (_e, yol) => {
  try {
    if (!klasorIzni(yol)) return { ok: false, izin: true };
    const l = await fs.promises.readdir(yol, { withFileTypes: true });
    const ogeler = [];
    for (const d of l.slice(0, 3000)) {
      if (GIZLI.test(d.name)) continue;
      const tam = path.join(yol, d.name);
      try {
        const st = await fs.promises.stat(tam);
        ogeler.push({ ad: d.name, klasor: st.isDirectory(), boyut: st.isFile() ? st.size : 0, zaman: st.mtimeMs, yol: tam });
      } catch (_) {}
    }
    return { ok: true, ogeler };
  } catch (_) { return { ok: false }; }
});

// ---------------------------------------------------------------- not fotoğrafları
// Başka bir yerden (Word, web sayfası) yapıştırılan resim notta yalnızca adres olarak durur; Drive'a ve Word'e
// gidebilmesi için resmin kendisi alınıp nota gömülür. Yalnızca resim dosyaları okunur.
ipcMain.handle('resimGetir', async (_e, adres) => {
  try {
    const u = new URL(String(adres || ''));
    let veri = null, tur = '';
    if (u.protocol === 'file:') {
      const yol = require('url').fileURLToPath(u);
      const uz = path.extname(yol).slice(1).toLowerCase();
      if (!/^(png|jpe?g|gif|bmp|webp)$/.test(uz)) return { ok: false };
      if (fs.statSync(yol).size > 15e6) return { ok: false };
      veri = fs.readFileSync(yol);
      tur = 'image/' + (uz === 'jpg' ? 'jpeg' : uz);
    } else if (u.protocol === 'https:' || u.protocol === 'http:') {
      const r = await fetch(u.href, { signal: AbortSignal.timeout(20000) });
      tur = String(r.headers.get('content-type') || '').split(';')[0].trim();
      if (!r.ok || !/^image\//.test(tur)) return { ok: false };
      veri = Buffer.from(await r.arrayBuffer());
      if (veri.length > 15e6) return { ok: false };
    } else return { ok: false };
    return { ok: true, mime: tur, b64: veri.toString('base64') };
  } catch (_) { return { ok: false }; }
});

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
// Notu PDF yap ya da yazdır: gizli pencerede A4 sayfası olarak açılır
async function belgePenceresi(html) {
  const gecici = path.join(app.getPath('temp'), 'yasam-yazdir-' + Date.now() + '.html');
  fs.writeFileSync(gecici, html, 'utf8');
  const w = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true } });
  await w.loadFile(gecici);
  setTimeout(() => { try { fs.rmSync(gecici, { force: true }); } catch (_) {} }, 120000);
  return w;
}
ipcMain.handle('pdfKaydet', async (_e, ad, html) => {
  const klasor = path.join(app.getPath('documents'), 'Yaşam Ağacı');
  try { fs.mkdirSync(klasor, { recursive: true }); } catch (_) {}
  const r = await dialog.showSaveDialog(win, { title: 'PDF olarak kaydet', defaultPath: path.join(klasor, String(ad || 'Not.pdf')), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled || !r.filePath) return { ok: false, iptal: true };
  let w = null;
  try {
    w = await belgePenceresi(String(html || ''));
    const pdf = await w.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, pageSize: 'A4' });
    fs.writeFileSync(r.filePath, pdf);
    return { ok: true, yer: r.filePath, yol: r.filePath };
  } catch (_) { return { ok: false, mesaj: 'PDF hazırlanamadı.' }; }
  finally { if (w && !w.isDestroyed()) w.destroy(); }
});
ipcMain.handle('yazdir', async (_e, _ad, html) => {
  let w = null;
  try {
    w = await belgePenceresi(String(html || ''));
    const pencere = w;
    return await new Promise((coz) => pencere.webContents.print({ silent: false, printBackground: true }, (ok, neden) => {
      if (!pencere.isDestroyed()) pencere.destroy();
      coz({ ok: !!ok, iptal: !ok && /cancel/i.test(String(neden || '')) });
    }));
  } catch (_) { if (w && !w.isDestroyed()) w.destroy(); return { ok: false, mesaj: 'Yazdırılamadı.' }; }
});
ipcMain.on('openFile', (_e, p) => { shell.openPath(p).then((h) => { if (h) dialog.showErrorBox('Açılamadı', 'Bu dosyayı açacak program yok (ör. Microsoft Word).'); }); });
ipcMain.on('shareFile', (_e, p) => shell.showItemInFolder(p));
// "Birlikte aç": Windows'un "Birlikte aç" penceresi (hangi programla açılacağını kişi seçer)
ipcMain.handle('birlikteAc', async (_e, p) => {
  if (!klasorIzni(p) && !fs.existsSync(p)) return { ok: false };
  if (process.platform === 'win32') { require('child_process').spawn('rundll32.exe', ['shell32.dll,OpenAs_RunDLL', p], { detached: true, stdio: 'ignore' }).unref(); return { ok: true }; }
  shell.showItemInFolder(p); return { ok: true };
});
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
  protocol.handle('yasam-dosya', dosyaSun);
  izinler();
  anaPencere();
  // Arka planda arayüz güncellemesini indir; bir sonraki açılışta geçerli olur
  setTimeout(() => { webGuncellemesiIndir(); }, 10000);
});
app.on('window-all-closed', () => { if (stt) stt.kill(); app.quit(); });
