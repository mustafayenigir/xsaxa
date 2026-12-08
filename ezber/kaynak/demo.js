/*
 * ÖNİZLEME (DEMO) — yalnızca onizleme.html içinde çalışır, Blogger temasına girmez.
 * Code.gs'yi sahte bir E-Tablo ile tarayıcıda çalıştırır; veriler localStorage'da tutulur.
 */
(function () {
  'use strict';
  var ANAHTAR = 'ezb_demo_depo_v2';

  var kayitli = null;
  try { kayitli = localStorage.getItem(ANAHTAR); localStorage.removeItem('ezb_demo_depo_v1'); } catch (e) { /* yoksay */ }
  var g = SahteGAS.kur({ depo: kayitli ? SahteGAS.depoOku(kayitli) : undefined });
  ['SpreadsheetApp', 'LockService', 'CacheService', 'PropertiesService', 'ContentService', 'Utilities'].forEach(function (k) {
    window[k] = g[k];
  });

  function kaydet() {
    try { localStorage.setItem(ANAHTAR, SahteGAS.depoYazi(g.depo)); } catch (e) { /* yoksay */ }
  }
  function istek(govde) { return JSON.parse(doPost({ postData: { contents: JSON.stringify(govde) } }).getContent()); }
  function iki(n) { return (n < 10 ? '0' : '') + n; }
  /** Bugünden "fark" gün önceki tarih: 2026-12-08 */
  function gun(fark) {
    var d = new Date();
    d.setDate(d.getDate() - fark);
    return d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate());
  }
  function noktali(k) { var p = k.split('-'); return p[2] + '.' + p[1] + '.' + p[0]; }

  function tohumla() {
    kurulum();
    var sayfa = function (ad) { return g.depo.sayfalar.filter(function (s) { return s.ad === ad; })[0]; };
    sayfa('Kullanıcılar').veri.push(
      ['ogrenci', '1234', 'Deneme Öğrenci', 'Aktif'],
      ['ayse', '1234', 'Ayşe Yılmaz', 'Aktif'],
      ['mehmet', '1234', 'Mehmet Kaya', 'Aktif']);
    sayfa('Yöneticiler').veri.push(['yonetici', '1234', 'Site Yöneticisi']);
    var yt = istek({ action: 'giris', rol: 'yonetici', kullanici: 'yonetici', sifre: '1234' }).token;
    function bosluk(tarih, gunBasligi, bolum, puan, metin, parcalar) {
      var konumlar = [], bas = 0;
      parcalar.forEach(function (p) { var i = metin.indexOf(p, bas); konumlar.push([i, i + p.length]); bas = i + p.length; });
      istek({ action: 'metinKaydet', token: yt, metin: { tur: 'bosluk', tarih: tarih, gunBasligi: gunBasligi, bolum: bolum, puan: puan, metin: metin, konumlar: konumlar } });
    }
    function baslik(tarih, gunBasligi, puan, metin, cevap) {
      istek({ action: 'metinKaydet', token: yt, metin: { tur: 'baslik', tarih: tarih, gunBasligi: gunBasligi, bolum: '2. Başlıklandırma', puan: puan, metin: metin, cevap: cevap } });
    }

    // Bugün
    var b = gun(0), bb = 'Cumhuriyet ve Milli Marş';
    bosluk(b, bb, '1. Boşluk Doldurma', 5,
      'Korkma, sönmez bu şafaklarda yüzen al sancak;\nSönmeden yurdumun üstünde tüten en son ocak.\nO benim milletimin yıldızıdır, parlayacak;\nO benimdir, o benim milletimindir ancak.',
      ['sönmez', 'al sancak', 'ocak', 'yıldızıdır', 'milletimindir']);
    bosluk(b, bb, '1. Boşluk Doldurma', 10,
      'Türkiye Cumhuriyeti 29 Ekim 1923 tarihinde ilan edildi. İlk cumhurbaşkanı Mustafa Kemal Atatürk, ilk başbakan ise İsmet İnönü oldu.',
      ['29 Ekim 1923', 'Mustafa Kemal Atatürk', 'İsmet İnönü']);
    baslik(b, bb, 5, 'Bitkiler, yapraklarındaki klorofil sayesinde güneş ışığını yakalar. Bu enerjiyle karbondioksit ve suyu birleştirerek besin üretir, havaya da oksijen verir.', 'Fotosentez');
    baslik(b, bb, 5, 'Denizlerden ve göllerden buharlaşan su yükselerek bulutları oluşturur. Bulutlardaki su damlacıkları ağırlaşınca yağmur ya da kar olarak yeniden yeryüzüne döner.', 'Su Döngüsü | Suyun Döngüsü');
    baslik(b, bb, 5, 'Yer kabuğundaki levhaların ani hareketiyle açığa çıkan enerji yeryüzünde sarsıntılara yol açar. Bu sarsıntılar binalarda ağır hasara neden olabilir.', 'Deprem');

    // Dün
    var d = gun(1), db = 'Fen ve Genel Kültür';
    bosluk(d, db, '1. Boşluk Doldurma', 5,
      'Fotosentez, yeşil bitkilerin güneş ışığını kullanarak karbondioksit ve sudan besin üretmesidir. Bu olay kloroplast adı verilen organelde gerçekleşir ve sonucunda oksijen açığa çıkar.',
      ['güneş ışığını', 'karbondioksit', 'kloroplast', 'oksijen']);
    baslik(d, db, 5, 'Okuma alışkanlığı kazanan çocukların kelime hazinesi genişler, kendini ifade etmesi kolaylaşır. Kitaplar hayal gücünü de besler.', 'Okumanın Faydaları');
    baslik(d, db, 5, 'Düzenli egzersiz kalbi güçlendirir, uykuyu düzenler ve stresi azaltır. Haftada birkaç gün yürüyüş yapmak bile sağlığa önemli katkı sağlar.', 'Sporun Sağlığa Etkisi | Egzersizin Faydaları');
    istek({
      action: 'topluKaydet', token: yt, tarih: d, gunBasligi: db, bolum: '3. Sorular', puan: 10, sorular: [
        { soru: 'Türkiye\'nin başkenti neresidir?', cevap: 'Ankara' },
        { soru: 'Suyun kimyasal formülü nedir?', cevap: 'H2O' },
        { soru: 'İstiklal Marşı\'nın şairi kimdir?', cevap: 'Mehmet Akif Ersoy' },
        { soru: 'Dünyanın en büyük okyanusu hangisidir?', cevap: 'Büyük Okyanus | Pasifik Okyanusu' }
      ]
    });

    // 3 gün önce
    var o = gun(3);
    istek({
      action: 'topluKaydet', token: yt, tarih: o, gunBasligi: 'Coğrafya Tekrarı', bolum: '1. Sorular', puan: 10, sorular: [
        { soru: 'Türkiye\'nin en uzun nehri hangisidir?', cevap: 'Kızılırmak' },
        { soru: 'Türkiye\'nin en büyük gölü hangisidir?', cevap: 'Van Gölü' },
        { soru: 'Türkiye\'nin en yüksek dağı hangisidir?', cevap: 'Ağrı Dağı' }
      ]
    });

    var simdi = Date.now();
    sayfa('Puanlar').veri.push(
      ['ayse', 'Ayşe Yılmaz', 245, 18, 60, 9, 2, 6, new Date(simdi - 3600e3), '{}'],
      ['mehmet', 'Mehmet Kaya', 130, 11, 35, 12, 0, 4, new Date(simdi - 86400e3), '{}']);
    sayfa('Kayıtlar').veri.push(
      [new Date(simdi - 86400e3), 'mehmet', 'Mehmet Kaya', noktali(d) + ' · Boşluk Doldurma · Fotosentez, yeşil bitkilerin güneş ışığ…', '', 'Yazarak', 3, 4, 75, 15, '×1', 48, 130, '✓ güneş ışığını | ✓ karbondioksit | ✓ kloroplast | ✗ karbon → oksijen'],
      [new Date(simdi - 3600e3), 'ayse', 'Ayşe Yılmaz', noktali(b) + ' · Boşluk Doldurma · Korkma, sönmez bu şafaklarda yüzen al…', '', 'Yazarak', 5, 5, 100, 38, '×1.5', 63, 245, '✓ sönmez | ✓ al sancak | ✓ ocak | ✓ yıldızıdır | ✓ milletimindir']);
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
