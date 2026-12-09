// Bilgisayarda kurulu tarayıcıları ve (Chrome/Edge/Brave/Vivaldi için) profillerini bulur,
// linkleri seçilen tarayıcıda açar. Eklenti gerekmez: tarayıcı programı adreslerle başlatılır.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile, spawn } = require('child_process');

const env = (k) => process.env[k] || '';
const PF = env('ProgramFiles') || 'C:\\Program Files';
const PF86 = env('ProgramFiles(x86)') || 'C:\\Program Files (x86)';
const LAD = env('LOCALAPPDATA') || path.join(os.homedir(), 'AppData', 'Local');

// tur: 'chromium' → --new-window ve --profile-directory anlar; 'firefox' → -new-window / -new-tab
const BILINEN = [
  {
    id: 'chrome', ad: 'Google Chrome', tur: 'chromium', exe: 'chrome.exe',
    yollar: [path.join(PF, 'Google/Chrome/Application/chrome.exe'), path.join(PF86, 'Google/Chrome/Application/chrome.exe'), path.join(LAD, 'Google/Chrome/Application/chrome.exe')],
    linux: ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'],
    veri: path.join(LAD, 'Google/Chrome/User Data'),
  },
  {
    id: 'edge', ad: 'Microsoft Edge', tur: 'chromium', exe: 'msedge.exe',
    yollar: [path.join(PF86, 'Microsoft/Edge/Application/msedge.exe'), path.join(PF, 'Microsoft/Edge/Application/msedge.exe')],
    linux: ['microsoft-edge', 'microsoft-edge-stable'],
    veri: path.join(LAD, 'Microsoft/Edge/User Data'),
  },
  {
    id: 'brave', ad: 'Brave', tur: 'chromium', exe: 'brave.exe',
    yollar: [path.join(PF, 'BraveSoftware/Brave-Browser/Application/brave.exe'), path.join(PF86, 'BraveSoftware/Brave-Browser/Application/brave.exe'), path.join(LAD, 'BraveSoftware/Brave-Browser/Application/brave.exe')],
    linux: ['brave-browser', 'brave'],
    veri: path.join(LAD, 'BraveSoftware/Brave-Browser/User Data'),
  },
  {
    id: 'vivaldi', ad: 'Vivaldi', tur: 'chromium', exe: 'vivaldi.exe',
    yollar: [path.join(LAD, 'Vivaldi/Application/vivaldi.exe'), path.join(PF, 'Vivaldi/Application/vivaldi.exe')],
    linux: ['vivaldi'],
    veri: path.join(LAD, 'Vivaldi/User Data'),
  },
  {
    id: 'opera', ad: 'Opera', tur: 'chromium-basit', exe: 'opera.exe',
    yollar: [path.join(LAD, 'Programs/Opera/opera.exe'), path.join(PF, 'Opera/opera.exe')],
    linux: ['opera'],
  },
  {
    id: 'operagx', ad: 'Opera GX', tur: 'chromium-basit', exe: null,
    yollar: [path.join(LAD, 'Programs/Opera GX/opera.exe')],
    linux: [],
  },
  {
    id: 'firefox', ad: 'Mozilla Firefox', tur: 'firefox', exe: 'firefox.exe',
    yollar: [path.join(PF, 'Mozilla Firefox/firefox.exe'), path.join(PF86, 'Mozilla Firefox/firefox.exe')],
    linux: ['firefox'],
  },
];

const varMi = (f) => { try { return fs.statSync(f).isFile(); } catch (_) { return false; } };

// Windows kayıt defterindeki "App Paths" kaydı (standart dışı klasöre kurulduysa)
function kayittanBul(exe) {
  if (process.platform !== 'win32' || !exe) return Promise.resolve(null);
  const anahtarlar = [
    `HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\${exe}`,
    `HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\${exe}`,
    `HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\App Paths\\${exe}`,
  ];
  return new Promise((coz) => {
    let i = 0;
    const sonraki = () => {
      if (i >= anahtarlar.length) return coz(null);
      execFile('reg', ['query', anahtarlar[i++], '/ve'], { windowsHide: true, timeout: 4000 }, (h, cikti) => {
        if (!h) {
          const m = /REG_(?:EXPAND_)?SZ\s+(.+)/i.exec(String(cikti));
          if (m) {
            const yol = m[1].trim().replace(/^"|"$/g, '').replace(/%([^%]+)%/g, (_, k) => env(k));
            if (varMi(yol)) return coz(yol);
          }
        }
        sonraki();
      });
    };
    sonraki();
  });
}

function linuxtaBul(adlar) {
  for (const a of adlar) {
    for (const d of (env('PATH') || '').split(':')) {
      const f = path.join(d, a);
      if (varMi(f)) return f;
    }
  }
  return null;
}

// Chromium "Local State" dosyasından profil adları: { 'Default': 'Kişisel', 'Profile 1': 'İş' }
function profiller(veriDizini) {
  if (!veriDizini) return [];
  try {
    const ls = JSON.parse(fs.readFileSync(path.join(veriDizini, 'Local State'), 'utf8'));
    const ic = (ls.profile && ls.profile.info_cache) || {};
    const sira = (ls.profile && ls.profile.profiles_order) || Object.keys(ic);
    return sira.filter((d) => ic[d]).map((d) => ({ dizin: d, ad: ic[d].name || ic[d].gaia_name || d }));
  } catch (_) { return []; }
}

let onbellek = null;
async function bul(yenile) {
  if (onbellek && !yenile) return onbellek;
  const sonuc = [];
  for (const b of BILINEN) {
    let yol = null;
    if (process.platform === 'win32') {
      yol = b.yollar.find(varMi) || (await kayittanBul(b.exe));
    } else {
      yol = linuxtaBul(b.linux);
    }
    if (!yol) continue;
    const pr = b.tur === 'chromium' ? profiller(b.veri) : [];
    sonuc.push({ id: b.id, ad: b.ad, tur: b.tur, yol, profiller: pr });
  }
  onbellek = sonuc;
  return sonuc;
}

// Tarayıcının yer imleri (Chromium "Bookmarks" dosyası) → { ad, gruplar, linkler } ağacı
function yerImleri(tarayiciId, profilDizini) {
  const b = BILINEN.find((x) => x.id === tarayiciId);
  if (!b || !b.veri) return null;
  const f = path.join(b.veri, profilDizini || 'Default', 'Bookmarks');
  let j;
  try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (_) { return null; }
  const cevir = (dugum) => {
    const g = { ad: dugum.name || 'Klasör', gruplar: [], linkler: [] };
    for (const c of dugum.children || []) {
      if (c.type === 'folder') g.gruplar.push(cevir(c));
      else if (c.type === 'url' && /^https?:/i.test(c.url || '')) g.linkler.push({ baslik: c.name || c.url, url: c.url });
    }
    return g;
  };
  const kok = { ad: b.ad + ' yer imleri', gruplar: [], linkler: [] };
  const roots = j.roots || {};
  for (const k of ['bookmark_bar', 'other', 'synced']) {
    if (roots[k] && (roots[k].children || []).length) kok.gruplar.push(cevir(roots[k]));
  }
  return kok;
}

// Güvenlik: yalnızca http/https adresleri tarayıcıya verilir (komut satırı seçeneği gibi yorumlanamaz)
const gecerli = (u) => { try { const x = new URL(u); return x.protocol === 'http:' || x.protocol === 'https:'; } catch (_) { return false; } };

async function ac({ tarayici, profil, urller, yeniPencere }, shell) {
  const liste = (urller || []).filter(gecerli);
  if (!liste.length) return { ok: false, hata: 'Açılacak geçerli link yok.' };
  if (!tarayici || tarayici === 'varsayilan') {
    for (const u of liste) await shell.openExternal(u);
    return { ok: true };
  }
  const t = (await bul()).find((x) => x.id === tarayici);
  if (!t) return { ok: false, hata: 'Bu tarayıcı bilgisayarda bulunamadı.' };
  let arg = [];
  if (t.tur === 'chromium') {
    if (profil) arg.push('--profile-directory=' + profil);
    if (yeniPencere) arg.push('--new-window');
    arg = arg.concat(liste);
  } else if (t.tur === 'firefox') {
    if (yeniPencere) { arg.push('-new-window', liste[0]); for (const u of liste.slice(1)) arg.push('-new-tab', u); }
    else for (const u of liste) arg.push('-new-tab', u);
  } else {
    if (yeniPencere) arg.push('--new-window');
    arg = arg.concat(liste);
  }
  try {
    const p = spawn(t.yol, arg, { detached: true, stdio: 'ignore', windowsHide: false });
    p.on('error', () => {});
    p.unref();
    return { ok: true };
  } catch (h) {
    return { ok: false, hata: String(h && h.message || h) };
  }
}

module.exports = { bul, ac, yerImleri, gecerli };
