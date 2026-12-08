/*
 * ÖNİZLEME (DEMO) — yalnızca onizleme.html içinde çalışır, Blogger temasına girmez.
 * Code.gs'yi sahte bir E-Tablo ile tarayıcıda çalıştırır; veriler localStorage'da tutulur.
 */
(function () {
  'use strict';
  var ANAHTAR = 'ezb_demo_depo_v1';

  var kayitli = null;
  try { kayitli = localStorage.getItem(ANAHTAR); } catch (e) { /* yoksay */ }
  var g = SahteGAS.kur({ depo: kayitli ? SahteGAS.depoOku(kayitli) : undefined });
  ['SpreadsheetApp', 'LockService', 'CacheService', 'PropertiesService', 'ContentService', 'Utilities'].forEach(function (k) {
    window[k] = g[k];
  });

  function kaydet() {
    try { localStorage.setItem(ANAHTAR, SahteGAS.depoYazi(g.depo)); } catch (e) { /* yoksay */ }
  }
  function istek(govde) { return JSON.parse(doPost({ postData: { contents: JSON.stringify(govde) } }).getContent()); }

  function tohumla() {
    kurulum();
    var sayfa = function (ad) { return g.depo.sayfalar.filter(function (s) { return s.ad === ad; })[0]; };
    sayfa('Kullanıcılar').veri.push(
      ['ogrenci', '1234', 'Deneme Öğrenci', 'Aktif'],
      ['ayse', '1234', 'Ayşe Yılmaz', 'Aktif'],
      ['mehmet', '1234', 'Mehmet Kaya', 'Aktif']);
    sayfa('Yöneticiler').veri.push(['yonetici', '1234', 'Site Yöneticisi']);
    var yt = istek({ action: 'giris', rol: 'yonetici', kullanici: 'yonetici', sifre: '1234' }).token;
    function bosluk(baslik, puan, metin, parcalar) {
      var konumlar = [], bas = 0;
      parcalar.forEach(function (p) { var i = metin.indexOf(p, bas); konumlar.push([i, i + p.length]); bas = i + p.length; });
      istek({ action: 'metinKaydet', token: yt, metin: { tur: 'bosluk', baslik: baslik, puan: puan, metin: metin, konumlar: konumlar } });
    }
    bosluk('İstiklal Marşı — 1. kıta', 5,
      'Korkma, sönmez bu şafaklarda yüzen al sancak;\nSönmeden yurdumun üstünde tüten en son ocak.\nO benim milletimin yıldızıdır, parlayacak;\nO benimdir, o benim milletimindir ancak.',
      ['sönmez', 'al sancak', 'ocak', 'yıldızıdır', 'milletimindir']);
    bosluk('Fotosentez', 5,
      'Fotosentez, yeşil bitkilerin güneş ışığını kullanarak karbondioksit ve sudan besin üretmesidir. Bu olay kloroplast adı verilen organelde gerçekleşir ve sonucunda oksijen açığa çıkar.',
      ['güneş ışığını', 'karbondioksit', 'kloroplast', 'oksijen']);
    bosluk('Cumhuriyetin İlanı', 10,
      'Türkiye Cumhuriyeti 29 Ekim 1923 tarihinde ilan edildi. İlk cumhurbaşkanı Mustafa Kemal Atatürk, ilk başbakan ise İsmet İnönü oldu.',
      ['29 Ekim 1923', 'Mustafa Kemal Atatürk', 'İsmet İnönü']);
    istek({
      action: 'topluKaydet', token: yt, baslik: 'Genel Kültür', puan: 10, sorular: [
        { soru: 'Türkiye\'nin başkenti neresidir?', cevap: 'Ankara' },
        { soru: 'Suyun kimyasal formülü nedir?', cevap: 'H2O' },
        { soru: 'İstiklal Marşı\'nın şairi kimdir?', cevap: 'Mehmet Akif Ersoy' },
        { soru: 'Dünyanın en büyük okyanusu hangisidir?', cevap: 'Büyük Okyanus | Pasifik Okyanusu' }
      ]
    });
    var simdi = Date.now();
    sayfa('Puanlar').veri.push(
      ['ayse', 'Ayşe Yılmaz', 245, 18, 60, 9, 2, 6, new Date(simdi - 3600e3), '{}'],
      ['mehmet', 'Mehmet Kaya', 130, 11, 35, 12, 0, 4, new Date(simdi - 86400e3), '{}']);
    sayfa('Kayıtlar').veri.push(
      [new Date(simdi - 86400e3), 'mehmet', 'Mehmet Kaya', 'Fotosentez', '', 'Yazarak', 3, 4, 75, 15, '×1', 48, 130, '✓ güneş ışığını | ✓ karbondioksit | ✓ kloroplast | ✗ karbon → oksijen'],
      [new Date(simdi - 3600e3), 'ayse', 'Ayşe Yılmaz', 'İstiklal Marşı — 1. kıta', '', 'Yazarak', 5, 5, 100, 38, '×1.5', 63, 245, '✓ sönmez | ✓ al sancak | ✓ ocak | ✓ yıldızıdır | ✓ milletimindir']);
    kaydet();
  }
  if (!kayitli) tohumla();

  window.EZBER_DEMO = function (govde) {
    return new Promise(function (coz, reddet) {
      setTimeout(function () {
        try {
          var j = istek(govde);
          kaydet();
          coz(j);
        } catch (e) { reddet(e); }
      }, 200 + Math.random() * 300);
    });
  };

  window.EZBER_DEMO_SERIT = function () {
    var d = document.createElement('div');
    d.className = 'ezb-demo-serit';
    d.appendChild(document.createTextNode('🧪 Önizleme — veriler yalnızca bu tarayıcıda. Katılımcı: ogrenci / 1234 · Yönetici: yonetici / 1234'));
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Demoyu sıfırla';
    b.onclick = function () {
      try {
        Object.keys(localStorage).forEach(function (k) { if (k.indexOf('ezb_') === 0 && k !== 'ezb_tema') localStorage.removeItem(k); });
      } catch (e) { /* yoksay */ }
      location.hash = '';
      location.reload();
    };
    d.appendChild(b);
    return d;
  };
})();
