// Sekmelik arayüzü hem bilgisayarda (Electron) hem telefonda (Android WebView) çalışır.
// Bu dosya iki ortamı aynı "platform" nesnesi arkasında birleştirir; app.js yalnızca bunu kullanır.
'use strict';
(function () {
  const bos = () => {};
  const sozVer = (v) => Promise.resolve(v);

  // ------------------------------------------------------------ bilgisayar (Electron)
  if (window.sekmelik) {
    const s = window.sekmelik;
    window.platform = Object.assign({}, s, {
      tur: 'pc',
      ozellik: { sistem: true, tepsi: true, yerImleri: true, yedekKlasoru: true, yeniPencere: true, surukle: true },
      kopyala: (t) => navigator.clipboard.writeText(t),
      hatirlatmalar: bos,
      onPaylasim: bos,
      qrTara: () => sozVer(null),
    });
    return;
  }

  // ------------------------------------------------------------ telefon (Android)
  const A = window.Android;
  if (A) {
    let sayac = 0;
    const bekleyen = new Map();
    window.__sekmelikCevap = (id, metin) => {
      const f = bekleyen.get(id);
      if (!f) return;
      bekleyen.delete(id);
      let v = metin;
      try { v = JSON.parse(metin); } catch (_) {}
      f(v);
    };
    const iste = (ad, arg) => new Promise((coz) => {
      const id = 'c' + (++sayac);
      bekleyen.set(id, coz);
      try { A[ad](id, arg == null ? '' : String(arg)); } catch (_) { bekleyen.delete(id); coz(null); }
    });
    const json = (s, v) => { try { return JSON.parse(s); } catch (_) { return v; } };
    let gitF = bos, paylasimF = null;
    window.__sekmelikGit = (id) => gitF(id);
    window.__sekmelikPaylasim = (metin) => { if (paylasimF) paylasimF(metin); };

    window.platform = {
      tur: 'telefon',
      ozellik: { sistem: false, tepsi: false, yerImleri: false, yedekKlasoru: false, yeniPencere: false, surukle: false },
      yukle: () => A.yukle(),
      kaydet: (m) => sozVer(A.kaydet(m)),
      kaydetSenkron: (m) => A.kaydet(m),
      surum: () => A.surum(),
      tarayicilar: () => sozVer(json(A.tarayicilar(), [])),
      ac: (istek) => sozVer(json(A.ac(JSON.stringify(istek)), { ok: false })),
      baslik: (url) => iste('baslik', url).then((v) => (typeof v === 'string' ? v : '')),
      post: (url, govde) => iste('post', JSON.stringify({ url, govde })).then((v) => (v && v.ok ? v.metin : null)),
      harici: (u) => sozVer(A.harici(u)),
      kopyala: (t) => A.kopyala(t),
      disaAktar: (m) => iste('disaAktar', m).then((v) => !!(v && v.ok)),
      dosyaSec: () => new Promise((coz) => {
        const i = document.createElement('input');
        i.type = 'file';
        i.accept = '.json,.html,.htm,application/json,text/html';
        i.onchange = () => {
          const f = i.files && i.files[0];
          if (!f) return coz(null);
          const r = new FileReader();
          r.onload = () => coz({ ad: f.name, icerik: String(r.result || '') });
          r.onerror = () => coz({ hata: 'Dosya okunamadı.' });
          r.readAsText(f);
        };
        i.click();
      }),
      bildirim: () => sozVer(true),      // telefonda hatırlatmaları Android'in alarmı gösterir
      hatirlatmalar: (liste) => A.hatirlatmalar(JSON.stringify(liste)),
      onGit: (f) => { gitF = f; },
      onPaylasim: (f) => { paylasimF = f; const b = A.bekleyenPaylasim(); if (b) setTimeout(() => f(b), 300); },
      qrTara: () => iste('qrTara').then((v) => (typeof v === 'string' && v ? v : null)),
      guncelleme: () => iste('guncelleme').then((v) => (v && v.yeni ? { surum: v.ad, url: v.url } : null)),
      ayarlarDegisti: () => sozVer(true),
      // telefonda olmayanlar
      yerImleri: () => sozVer(null), yedekKlasoru: bos, sistemBasla: bos, sistemDur: bos,
      sistemOzet: () => sozVer(null), baslangic: () => sozVer([]), gorevYoneticisi: bos, onSistem: bos,
    };
    return;
  }

  // ------------------------------------------------------------ tarayıcıda deneme (geliştirme için)
  const ANAHTAR = 'sekmelik-deneme';
  window.platform = {
    tur: 'deneme',
    ozellik: { sistem: false, tepsi: false, yerImleri: false, yedekKlasoru: false, yeniPencere: true, surukle: true },
    yukle: () => localStorage.getItem(ANAHTAR) || '',
    kaydet: (m) => { localStorage.setItem(ANAHTAR, m); return sozVer(true); },
    kaydetSenkron: (m) => { localStorage.setItem(ANAHTAR, m); return true; },
    surum: () => 'deneme',
    tarayicilar: () => sozVer([]),
    ac: (istek) => { (istek.urller || []).forEach((u) => window.open(u, '_blank')); return sozVer({ ok: true }); },
    baslik: () => sozVer(''),
    post: (url, govde) => fetch(url, { method: 'POST', body: govde, headers: { 'Content-Type': 'text/plain;charset=utf-8' } }).then((r) => r.text()).catch(() => null),
    harici: (u) => { window.open(u, '_blank'); return sozVer(true); },
    kopyala: (t) => navigator.clipboard.writeText(t),
    disaAktar: () => sozVer(false), dosyaSec: () => sozVer(null), yerImleri: () => sozVer(null), yedekKlasoru: bos,
    sistemBasla: bos, sistemDur: bos, sistemOzet: () => sozVer(null), baslangic: () => sozVer([]), gorevYoneticisi: bos, onSistem: bos,
    bildirim: () => sozVer(true), hatirlatmalar: bos, onGit: bos, onPaylasim: bos, guncelleme: () => sozVer(null), ayarlarDegisti: () => sozVer(true),
    qrTara: () => sozVer(null),
  };
})();
