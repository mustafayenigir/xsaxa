// Yaşam Ağacı (Windows) köprüsü: web/platform.js'deki window.YasamPC. Android köprüsüyle aynı yöntem adları.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

// ---------------------------------------------------------------- dikte (ses → yazı)
// Ses bu pencerede yakalanır (mikrofon ya da bilgisayar sesi = Zoom'daki konuşmacı), konuşma
// parçalarına bölünür ve bilgisayarda çalışan Whisper modeline gönderilir. İnternete ses gitmez.
let dikteDinleyici = null;
const yay = (tur, metin) => { try { if (dikteDinleyici) dikteDinleyici({ tur, metin: metin || '' }); } catch (_) {} };

const ORNEK = 16000;                 // Whisper 16 kHz ister
const KARE = 480;                    // 30 ms
const ON_KAYIT = 10;                 // konuşmadan önce 300 ms
const HEDEF = ORNEK * 15;            // ~15 sn birikince ilk kısa duraksamada parçayı gönder
const EN_UZUN = ORNEK * 27;          // en fazla 27 sn (model 30 sn'lik pencereye bakar)
const KISA_SESSIZLIK = 10;           // 0,3 sn
const UZUN_SESSIZLIK = 70;           // ~2 sn sessizlik: konuşma bitti, beklemeden gönder
const SESSIZ_SAKLA = 25;             // parçanın içinde en fazla 0,75 sn sessizlik tutulur
const EN_KISA = ORNEK * 0.8;         // 0,8 sn'den kısa parçalar atılır
// Whisper'ın sessizlikte uydurduğu bilinen cümleler
const UYDURMA = /^(altyaz[ıi].*|.*abone ol.*|izlediğiniz için teşekkür.*|teşekkürler\.?|bir sonraki videoda görüşmek üzere.*|müzik\.?|\[.*\]|\(.*\))$/i;

let d = null;   // açık dikte oturumu

function rms(a, b, e) { let s = 0; for (let i = b; i < e; i++) s += a[i] * a[i]; return Math.sqrt(s / Math.max(1, e - b)); }

/** Bilgisayardaki modeli hazırlar (ilk seferde ~800 MB indirilir). */
function yerelHazirla(kaynak) {
  ipcRenderer.invoke('stt-hazirla').then((r) => {
    if (!d) return;
    if (!r || !r.ok) { yay('hata', (r && r.mesaj) || 'Ses tanıma modeli yüklenemedi. İnterneti kontrol edip tekrar deneyin.'); dikteDurdur(); return; }
    d.hazir = true;
    yay('bilgi', (kaynak === 'sistem' ? '🎙 Zoom\'da konuşan kişi dinleniyor.' : '🎙 Mikrofon dinleniyor.') + ' Konuşma yaklaşık 15 saniyelik parçalar hâlinde yazıya dökülür.');
    isle();
  });
}

/** 16 kHz ses → WAV (base64) */
function wavBase64(ses) {
  const b = Buffer.alloc(44 + ses.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + ses.length * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(ORNEK, 24);
  b.writeUInt32LE(ORNEK * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(ses.length * 2, 40);
  for (let i = 0; i < ses.length; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(ses[i] * 32767))), 44 + i * 2);
  return b.toString('base64');
}

/** Bir parçayı Gemini'ye yazdırır; olmazsa bilgisayardaki modele düşer. */
async function bulutCoz(ses) {
  const k = d.kimlik;
  let r = null;
  try {
    const t = await ipcRenderer.invoke('post', JSON.stringify({ action: 'sesYazi', app: 'w', code: k.code, uuid: k.uuid, pwd: k.pwd, ses: wavBase64(ses), onceki: d.sonMetin.slice(-300) }));
    r = t ? JSON.parse(t) : null;
  } catch (_) {}
  if (r && r.ok) return { metin: r.metin };
  if (!d) return null;
  if (r && r.error === 'kapali') {
    d.bulut = false;
    yay('bilgi', 'Gemini bu hesapta kapalı; bilgisayardaki modelle devam ediliyor.');
  } else if (!d.bulutUyari) {
    d.bulutUyari = true;
    const neden = !r ? 'internet yok ya da Excel\'e ulaşılamadı' : r.kod === 429 ? 'Gemini kullanım sınırı doldu' : r.error === 'gemini' ? 'Gemini hatası: ' + (r.mesaj || r.kod) : 'Excel kodu güncel değil';
    yay('bilgi', '⚠️ ' + neden + '. Bu kısımlar bilgisayardaki modelle yazılıyor (ilk seferde model iner).');
  }
  if (!d.yerelHazir) { d.yerelHazir = true; await ipcRenderer.invoke('stt-hazirla'); }
  return ipcRenderer.invoke('stt-coz', ses);
}

async function dikteBasla(ayar) {
  if (d) return { ok: true };
  const kaynak = ayar && ayar.kaynak === 'sistem' ? 'sistem' : 'mikrofon';
  let akim;
  try {
    if (kaynak === 'sistem') {
      akim = await navigator.mediaDevices.getDisplayMedia({ video: { width: 1, height: 1, frameRate: 1 }, audio: true });
      akim.getVideoTracks().forEach((t) => { t.enabled = false; });
    } else {
      akim = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    }
  } catch (_) {
    return { ok: false, mesaj: kaynak === 'sistem' ? 'Bilgisayarın sesi alınamadı.' : 'Mikrofona ulaşılamadı. Windows Ayarlar › Gizlilik › Mikrofon\'dan izin verin.' };
  }
  if (!akim.getAudioTracks().length) { akim.getTracks().forEach((t) => t.stop()); return { ok: false, mesaj: 'Ses kaynağı bulunamadı.' }; }

  d = { akim, kuyruk: [], calisiyor: false, bitti: false, parca: [], onceki: [], sessiz: 0, konusma: false, taban: 0.004, uzunluk: 0, kaynak,
    bulut: !!(ayar && ayar.bulut && ayar.kimlik), kimlik: ayar && ayar.kimlik, sonMetin: '' };
  const ilerleme = (_e, m) => { if (d && m.metin) yay('bilgi', m.metin); };
  ipcRenderer.on('stt-ilerleme', ilerleme);
  d.ilerlemeKapat = () => ipcRenderer.removeListener('stt-ilerleme', ilerleme);
  if (d.bulut) {
    // Gemini ile yazıya çevirme: model indirmeye gerek yok
    d.hazir = true;
    yay('bilgi', (kaynak === 'sistem' ? '🎙 Zoom\'da konuşan kişi dinleniyor.' : '🎙 Mikrofon dinleniyor.') + ' ☁️ Gemini ile yaklaşık 15 saniyelik parçalar hâlinde yazıya dökülür.');
  } else {
    yay('bilgi', 'Ses tanıma hazırlanıyor…');
    yerelHazirla(kaynak);
  }


  const ctx = new AudioContext({ sampleRate: ORNEK });
  const kaynakDugum = ctx.createMediaStreamSource(new MediaStream(akim.getAudioTracks()));
  const isleyici = ctx.createScriptProcessor(4096, 1, 1);
  const sessizCikis = ctx.createGain(); sessizCikis.gain.value = 0;
  let artik = new Float32Array(0);
  isleyici.onaudioprocess = (e) => {
    if (!d) return;
    const gelen = e.inputBuffer.getChannelData(0);
    const tum = new Float32Array(artik.length + gelen.length);
    tum.set(artik); tum.set(gelen, artik.length);
    let i = 0;
    for (; i + KARE <= tum.length; i += KARE) kare(tum.slice(i, i + KARE));
    artik = tum.slice(i);
  };
  kaynakDugum.connect(isleyici); isleyici.connect(sessizCikis); sessizCikis.connect(ctx.destination);
  d.ctx = ctx;
  akim.getAudioTracks()[0].addEventListener('ended', () => { yay('hata', 'Ses kaynağı kapandı.'); dikteDurdur(); });
  return { ok: true };
}

/**
 * 30 ms'lik ses karesi. Konuşma yaklaşık 15 saniyelik parçalar hâlinde toplanır (cümle ortasında
 * kesmemek için kısa bir duraksama beklenir); büyük model her parçayı tek seferde yazıya çevirir.
 */
function kare(k) {
  const r = rms(k, 0, k.length);
  if (!d.konusma) d.taban = d.taban * 0.98 + Math.min(r, 0.05) * 0.02;   // ortam gürültüsü
  const esik = Math.max(0.006, d.taban * 2.5);
  const konusuyor = r > esik;
  if (!d.konusma) {
    d.onceki.push(k); if (d.onceki.length > ON_KAYIT) d.onceki.shift();
    if (konusuyor) { d.konusma = true; d.parca = d.onceki.slice(); d.onceki = []; d.uzunluk = d.parca.length * KARE; d.sessiz = 0; }
    return;
  }
  d.sessiz = konusuyor ? 0 : d.sessiz + 1;
  if (d.sessiz <= SESSIZ_SAKLA) { d.parca.push(k); d.uzunluk += KARE; }
  const sn = Math.floor(d.uzunluk / ORNEK);
  if (sn !== d.sonSn) { d.sonSn = sn; durumYaz(); }
  if ((d.uzunluk >= HEDEF && d.sessiz >= KISA_SESSIZLIK) || d.uzunluk >= EN_UZUN || d.sessiz >= UZUN_SESSIZLIK) parcayiGonder();
}

function durumYaz() {
  if (!d || !d.hazir) return;
  const sn = d.konusma ? Math.floor(d.uzunluk / ORNEK) : 0;
  const parcalar = [];
  if (d.calisiyor) parcalar.push((d.bulut ? '☁️ Gemini yazıyor' : '✍️ yazıya dökülüyor') + (d.kuyruk.length ? ' (+' + d.kuyruk.length + ' parça sırada)' : ''));
  parcalar.push(sn ? '🎙 ' + sn + ' sn dinlendi' : '🎙 dinliyor');
  yay('ara', parcalar.join(' · '));
}

function parcayiGonder() {
  if (!d || !d.parca.length) return;
  const uz = d.uzunluk;
  const ses = new Float32Array(uz);
  let i = 0; for (const k of d.parca) { ses.set(k, i); i += k.length; }
  d.parca = []; d.uzunluk = 0; d.konusma = false; d.sessiz = 0; d.sonSn = 0;
  if (uz < EN_KISA) return;
  d.kuyruk.push(ses);
  if (d.kuyruk.length > 4) {                                           // bilgisayar yetişemiyor
    d.kuyruk.splice(0, d.kuyruk.length - 4);
    yay('bilgi', '⚠️ Bilgisayar konuşmaya yetişemiyor; bazı kısımlar atlandı. Diğer programları kapatmak hızlandırır.');
  }
  isle();
}

async function isle() {
  if (!d || d.calisiyor || !d.hazir) return;
  const ses = d.kuyruk.shift();
  if (!ses) { if (d.bitti) bitir(); return; }
  d.calisiyor = true;
  durumYaz();
  let r = null;
  try { r = d.bulut ? await bulutCoz(ses) : await ipcRenderer.invoke('stt-coz', ses); } catch (_) {}
  if (!d) return;
  d.calisiyor = false;
  const metin = String((r && r.metin) || '').replace(/\s+/g, ' ').trim();
  if (metin && !UYDURMA.test(metin)) { yay('son', metin); d.sonMetin = (d.sonMetin + ' ' + metin).slice(-600); }
  durumYaz();
  isle();
}

function dikteDurdur() {
  if (!d) return;
  try { d.akim.getTracks().forEach((t) => t.stop()); } catch (_) {}
  try { d.ctx && d.ctx.close(); } catch (_) {}
  if (d.konusma) parcayiGonder();
  d.bitti = true;
  if (!d.calisiyor && !d.kuyruk.length) bitir();
  else if (!d.hazir) bitir();
}
function bitir() {
  if (!d) return;
  if (d.ilerlemeKapat) d.ilerlemeKapat();
  d = null;
  yay('durdu');
}

// ---------------------------------------------------------------- köprü
contextBridge.exposeInMainWorld('YasamPC', {
  post: (_id, govde) => ipcRenderer.invoke('post', govde),
  get: (k) => ipcRenderer.sendSync('get', k),
  set: (k, v) => ipcRenderer.sendSync('set', k, v),
  del: (k) => ipcRenderer.sendSync('del', k),
  all: (on) => ipcRenderer.sendSync('all', on),
  openSite: (url, ad) => ipcRenderer.send('openSite', url, ad),
  openZoom: (url) => ipcRenderer.send('openZoom', url),
  openExternal: (url) => ipcRenderer.send('openExternal', url),
  saveFile: (_id, ad, mime, b64) => ipcRenderer.invoke('saveFile', ad, mime, b64),
  pdfKaydet: (_id, ad, html) => ipcRenderer.invoke('pdfKaydet', ad, html),
  resimGetir: (_id, adres) => ipcRenderer.invoke('resimGetir', adres),
  klasorSec: (_id) => ipcRenderer.invoke('klasorSec'),
  klasorListe: (_id, yol) => ipcRenderer.invoke('klasorListe', yol),
  klasorUnut: (_id, yol) => ipcRenderer.invoke('klasorUnut', yol),
  birlikteAc: (yol) => ipcRenderer.invoke('birlikteAc', yol),
  yazdir: (_id, ad, html) => ipcRenderer.invoke('yazdir', ad, html),
  openFile: (p) => ipcRenderer.send('openFile', p),
  shareFile: (p) => ipcRenderer.send('shareFile', p),
  biometricAvailable: () => false,
  biometric: () => Promise.resolve({ ok: false }),
  dictationStart: (_id, ayar) => dikteBasla(JSON.parse(ayar || '{}')),
  dictationStop: () => dikteDurdur(),
  dictationDrain: () => '[]',
  dictationActive: () => !!d,
  onDikte: (f) => { dikteDinleyici = f; },
  googleOpen: () => ipcRenderer.send('googleOpen'),
  googleStatus: () => ipcRenderer.invoke('googleStatus'),
  googleSignOut: () => ipcRenderer.invoke('googleSignOut'),
  driveToken: (_id, etk) => ipcRenderer.invoke('driveToken', !!etk),
  driveSignOut: () => ipcRenderer.invoke('driveSignOut'),
  driveIstek: (_id, json) => ipcRenderer.invoke('driveIstek', json),
  version: () => ipcRenderer.sendSync('version'),
  model: () => ipcRenderer.sendSync('model'),
  checkUpdate: () => ipcRenderer.invoke('checkUpdate'),
  installUpdate: (url) => ipcRenderer.send('installUpdate', url),
  exitApp: () => ipcRenderer.send('exitApp'),
  copy: (t) => ipcRenderer.send('copy', t),
});
