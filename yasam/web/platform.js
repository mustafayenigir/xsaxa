/*
 * Platform köprüsü. Aynı arayüz üç yerde çalışır:
 *   - Android uygulaması: window.Android (Kotlin @JavascriptInterface)
 *   - Windows uygulaması: window.YasamPC (Electron preload)
 *   - Tarayıcı (yalnızca deneme): localStorage + window.__sahteSunucu
 * İki yerel köprü aynı yöntem adlarını kullanır. Uzun süren işler ya Promise döndürür (Windows)
 * ya da sonucu window.__yasamCevap(id, json) ile geri yollar (Android).
 */
var P = (function () {
  'use strict';
  var N = window.Android || window.YasamPC || null;
  var sira = 0, bekleyen = {};

  function coz(s) {
    if (s === null || s === undefined || s === '') return null;
    if (typeof s !== 'string') return s;
    try { return JSON.parse(s); } catch (e) { return null; }
  }
  window.__yasamCevap = function (id, veri) {
    var f = bekleyen[id];
    if (!f) return;
    delete bekleyen[id];
    f(coz(veri));
  };
  function bekle(fn) {
    return new Promise(function (coz2) {
      var id = 'c' + (++sira);
      bekleyen[id] = coz2;
      try {
        var r = fn(id);
        if (r && typeof r.then === 'function') {
          delete bekleyen[id];
          r.then(function (v) { coz2(coz(v)); }, function () { coz2(null); });
        }
      } catch (e) { delete bekleyen[id]; coz2(null); }
    });
  }
  function dene(f, yedek) { try { return f(); } catch (e) { return yedek; } }
  function b64Bayt(b64) {
    var s = atob(b64), u = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  }
  function fetchIstek(o) {
    var govde = o.body || undefined;
    if (govde && govde.parcalar) govde = new Blob(govde.parcalar.map(function (p) { return p.b64 ? b64Bayt(p.b64) : p.metin; }));
    return fetch(o.url, { method: o.method, headers: o.headers || {}, body: govde })
      .then(function (r) { return r.text().then(function (t) { return { status: r.status, body: t }; }); })
      .catch(function () { return { status: 0, body: '' }; });
  }

  if (window.YasamPC && window.YasamPC.onDikte) {
    // Windows: dikte olayları köprüden gelir
    window.YasamPC.onDikte(function (e) { if (window.__dikte) window.__dikte(e); });
  }

  if (N) {
    return {
      tur: window.Android ? 'android' : 'pc',
      post: function (b) { return bekle(function (id) { return N.post(id, JSON.stringify(b)); }); },
      al: function (k) { return coz(dene(function () { return N.get(k); }, null)); },
      yaz: function (k, v) { dene(function () { N.set(k, JSON.stringify(v)); }); },
      sil: function (k) { dene(function () { N.del(k); }); },
      hepsi: function (on) {
        var o = coz(dene(function () { return N.all(on); }, '{}')) || {}, r = {};
        Object.keys(o).forEach(function (k) { var v = coz(o[k]); if (v) r[k] = v; });
        return r;
      },
      siteAc: function (url, ad) { dene(function () { N.openSite(url, ad || ''); }); },
      zoomAc: function (url) { dene(function () { N.openZoom(url); }); },
      disAc: function (url) { dene(function () { N.openExternal(url); }); },
      dosyaKaydet: function (ad, mime, b64) { return bekle(function (id) { return N.saveFile(id, ad, mime, b64); }); },
      pdfKaydet: typeof N.pdfKaydet === 'function' ? function (ad, html) { return bekle(function (id) { return N.pdfKaydet(id, ad, html); }); } : null,
      resimGetir: typeof N.resimGetir === 'function' ? function (adres) { return bekle(function (id) { return N.resimGetir(id, adres); }); } : null,
      // Dosyalarım: klasör seç / listele (bilgisayarda yol, telefonda "agac|belge")
      klasorSec: typeof N.klasorSec === 'function' ? function () { return bekle(function (id) { return N.klasorSec(id); }); } : null,
      klasorListe: typeof N.klasorListe === 'function' ? function (konum) { return bekle(function (id) { return N.klasorListe(id, konum); }); } : null,
      klasorUnut: typeof N.klasorUnut === 'function' ? function (konum) { return bekle(function (id) { return N.klasorUnut(id, konum); }); } : null,
      birlikteAc: typeof N.birlikteAc === 'function' ? function (yer) { dene(function () { N.birlikteAc(yer); }); } : null,
      // video: siyah ekran, ekran kapanınca ses, gerekirse telefonun oynatıcısıyla arka planda ses
      siyahEkran: typeof N.siyahEkran === 'function' ? function (ac) { dene(function () { N.siyahEkran(!!ac); }); } : null,
      arkaSes: typeof N.arkaSes === 'function' ? function (ac, ad) { dene(function () { N.arkaSes(!!ac, String(ad || '')); }); } : null,
      arkaOynat: typeof N.arkaOynat === 'function' ? function (uri, sn, hiz) { return bekle(function (id) { return N.arkaOynat(id, uri, Number(sn) || 0, Number(hiz) || 1); }); } : null,
      arkaDurdur: typeof N.arkaDurdur === 'function' ? function () { return bekle(function (id) { return N.arkaDurdur(id); }); } : null,
      yazdir: typeof N.yazdir === 'function' ? function (ad, html) { return bekle(function (id) { return N.yazdir(id, ad, html); }); } : null,
      dosyaAc: function (yer) { dene(function () { N.openFile(yer); }); },
      dosyaPaylas: function (yer, mime) { dene(function () { N.shareFile(yer, mime); }); },
      parmakVar: function () { return !!dene(function () { return N.biometricAvailable(); }, false); },
      parmak: function (baslik) { return bekle(function (id) { return N.biometric(id, baslik); }); },
      dikteBasla: function (o) { return bekle(function (id) { return N.dictationStart(id, JSON.stringify(o || {})); }); },
      dikteDurdur: function () { dene(function () { N.dictationStop(); }); },
      dikteBekleyen: function () { return coz(dene(function () { return N.dictationDrain(); }, '[]')) || []; },
      dikteAcik: function () { return !!dene(function () { return N.dictationActive(); }, false); },
      googleAc: function () { dene(function () { N.googleOpen(); }); },
      googleDurum: function () { return bekle(function (id) { return N.googleStatus(id); }); },
      googleCikis: function () { return bekle(function (id) { return N.googleSignOut(id); }); },
      // Google Drive (eğitim notları Google Doküman olarak)
      driveVar: function () { return typeof N.driveToken === 'function' || (window.Android && 'driveToken' in N); },
      driveToken: function (etk) { return bekle(function (id) { return N.driveToken(id, !!etk); }); },
      driveCikis: function () { return bekle(function (id) { return N.driveSignOut(id); }); },
      driveIstek: function (o) {
        if (window.Android) return fetchIstek(o);              // telefonda doğrudan (Google API'leri buna izin verir)
        return bekle(function (id) { return N.driveIstek(id, JSON.stringify(o)); });
      },
      surum: function () { return String(dene(function () { return N.version(); }, '')); },
      model: function () { return String(dene(function () { return N.model(); }, '')); },
      guncellemeDenetle: function () { return bekle(function (id) { return N.checkUpdate(id); }); },
      guncelle: function (url) { dene(function () { N.installUpdate(url || ''); }); },
      cik: function () { dene(function () { N.exitApp(); }); },
      kopyala: function (t) { dene(function () { N.copy(t); }); },
      paylasMetin: function (t) { dene(function () { if (N.shareText) N.shareText(t); else N.copy(t); }); },
    };
  }

  // ---- tarayıcıda deneme ----
  var LS = window.localStorage;
  return {
    tur: 'tarayici',
    post: function (b) { return Promise.resolve(window.__sahteSunucu ? window.__sahteSunucu(b) : null); },
    al: function (k) { return coz(LS.getItem('y:' + k)); },
    yaz: function (k, v) { LS.setItem('y:' + k, JSON.stringify(v)); },
    sil: function (k) { LS.removeItem('y:' + k); },
    hepsi: function (on) {
      var r = {};
      for (var i = 0; i < LS.length; i++) {
        var k = LS.key(i);
        if (k.indexOf('y:' + on) === 0) { var v = coz(LS.getItem(k)); if (v) r[k.slice(2)] = v; }
      }
      return r;
    },
    siteAc: function (url) { window.open(url, '_blank'); },
    zoomAc: function (url) { window.open(url, '_blank'); },
    disAc: function (url) { window.open(url, '_blank'); },
    dosyaKaydet: function (ad, mime, b64) {
      window.__sonDosya = { ad: ad, mime: mime, b64: b64 };
      return Promise.resolve({ ok: true, yer: 'İndirilenler/' + ad });
    },
    dosyaAc: function () {}, dosyaPaylas: function () {},
    parmakVar: function () { return false; },
    parmak: function () { return Promise.resolve({ ok: false }); },
    dikteBasla: function () { return Promise.resolve({ ok: false, mesaj: 'Tarayıcıda dikte yok.' }); },
    dikteDurdur: function () {}, dikteBekleyen: function () { return []; }, dikteAcik: function () { return false; },
    googleAc: function () {}, googleDurum: function () { return Promise.resolve({ bagli: false }); },
    googleCikis: function () { return Promise.resolve({ ok: true }); },
    driveVar: function () { return !!window.__sahteDrive; },
    driveToken: function (etk) { return Promise.resolve(window.__sahteDrive ? window.__sahteDrive.token(etk) : { ok: false }); },
    driveCikis: function () { return Promise.resolve({ ok: true }); },
    driveIstek: function (o) { return Promise.resolve(window.__sahteDrive ? window.__sahteDrive.istek(o) : { status: 0, body: '' }); },
    surum: function () { return 'deneme'; }, model: function () { return navigator.userAgent.slice(0, 60); },
    guncellemeDenetle: function () { return Promise.resolve({ ok: true, yeni: false }); },
    guncelle: function () {}, cik: function () {}, kopyala: function (t) { window.__kopya = t; }, paylasMetin: function (t) { window.__kopya = t; },
  };
})();
