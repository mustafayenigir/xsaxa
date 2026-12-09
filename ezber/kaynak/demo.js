/*
 * ÖNİZLEME (DEMO) — yalnızca onizleme.html içinde çalışır, Blogger temasına girmez.
 * Code.gs'yi sahte bir E-Tablo ile tarayıcıda çalıştırır; veriler localStorage'da tutulur.
 */
(function () {
  'use strict';
  var ANAHTAR = 'ezb_demo_depo_v3';

  var kayitli = null;
  try { kayitli = localStorage.getItem(ANAHTAR); localStorage.removeItem('ezb_demo_depo_v1'); localStorage.removeItem('ezb_demo_depo_v2'); } catch (e) { /* yoksay */ }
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
    /** parcalar: boşluk olacak yazılar; [yazı, n] verilirse yazının n. geçtiği yer (kelimenin bir parçası da olabilir). */
    function bosluk(tarih, gunBasligi, bolum, puan, metin, parcalar) {
      var konumlar = [], bas = 0;
      parcalar.forEach(function (p) { var i = metin.indexOf(p, bas); konumlar.push([i, i + p.length]); bas = i + p.length; });
      istek({ action: 'metinKaydet', token: yt, metin: { tur: 'bosluk', tarih: tarih, gunBasligi: gunBasligi, bolum: bolum, puan: puan, metin: metin, konumlar: konumlar } });
    }
    function test(tarih, gunBasligi, puan, soru, siklar, dogru) {
      istek({ action: 'metinKaydet', token: yt, metin: { tur: 'test', tarih: tarih, gunBasligi: gunBasligi, bolum: '2. Test', puan: puan, metin: soru, siklar: siklar, dogru: dogru } });
    }

    // Bugün
    var b = gun(0), bb = 'Cumhuriyet ve Milli Marş';
    bosluk(b, bb, '1. Boşluk Doldurma', 5,
      'Korkma, sönmez bu şafaklarda yüzen al sancak;\nSönmeden yurdumun üstünde tüten en son ocak.\nO benim milletimin yıldızıdır, parlayacak;\nO benimdir, o benim milletimindir ancak.',
      ['sönmez', 'al sancak', 'ocak', 'yıldız', 'milletimin']);
    bosluk(b, bb, '1. Boşluk Doldurma', 10,
      'Türkiye Cumhuriyeti 29 Ekim 1923 tarihinde ilan edildi. İlk cumhurbaşkanı Mustafa Kemal Atatürk, ilk başbakan ise İsmet İnönü oldu.',
      ['29 Ekim 1923', 'Mustafa Kemal Atatürk', 'İsmet İnönü']);
    test(b, bb, 10, 'İstiklal Marşı hangi yıl kabul edildi?', ['1919', '1920', '1921', '1923'], 2);
    test(b, bb, 10, 'Türkiye Büyük Millet Meclisi hangi şehirde açıldı?', ['İstanbul', 'Ankara', 'Sivas', 'Erzurum'], 1);
    test(b, bb, 10, 'Cumhuriyet hangi tarihte ilan edildi?', ['23 Nisan 1920', '30 Ağustos 1922', '29 Ekim 1923', '3 Mart 1924'], 2);

    // Dün
    var d = gun(1), db = 'Fen ve Genel Kültür';
    bosluk(d, db, '1. Boşluk Doldurma', 5,
      'Fotosentez, yeşil bitkilerin güneş ışığını kullanarak karbondioksit ve sudan besin üretmesidir. Bu olay kloroplast adı verilen organelde gerçekleşir ve sonucunda oksijen açığa çıkar.',
      ['güneş ışığı', 'karbondioksit', 'kloroplast', 'oksijen']);
    test(d, db, 10, 'Bitkilerde fotosentez hangi organelde gerçekleşir?', ['Mitokondri', 'Kloroplast', 'Ribozom', 'Çekirdek'], 1);
    test(d, db, 10, 'Fotosentez sonucunda havaya hangi gaz verilir?', ['Oksijen', 'Karbondioksit', 'Azot'], 0);
    istek({
      action: 'topluKaydet', token: yt, tarih: d, gunBasligi: db, bolum: '3. Soru-Cevap', puan: 10, sorular: [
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

    // Serbest çalışma setleri: A sütununda tarih yerine set adı
    istek({
      action: 'topluKaydet', token: yt, tur: 'test', tarih: 'Genel Kültür', gunBasligi: '', bolum: '1. Test', puan: 10, sorular: [
        { soru: 'Güneş sistemindeki en büyük gezegen hangisidir?', siklar: ['Mars', 'Jüpiter', 'Satürn', 'Neptün'], dogru: 1 },
        { soru: 'Bir yılda kaç gün vardır (artık yıl değilse)?', siklar: ['360', '364', '365', '366'], dogru: 2 },
        { soru: 'Işık hızına en yakın değer hangisidir?', siklar: ['300 km/sn', '3.000 km/sn', '300.000 km/sn', '3.000.000 km/sn'], dogru: 2 },
        { soru: 'İnsan vücudundaki en büyük organ hangisidir?', siklar: ['Karaciğer', 'Akciğer', 'Deri', 'Beyin'], dogru: 2 }
      ]
    });
    bosluk('Genel Kültür', '', '2. Boşluk Doldurma', 5,
      'Helikopterler havada asılı kalabilir. Uçaklar ise kalkmak için piste ihtiyaç duyar.',
      ['Helikopter', 'Uçak', 'pist']);
    istek({
      action: 'topluKaydet', token: yt, tarih: 'İngilizce Kelimeler', gunBasligi: '', bolum: '1. Kelimeler', puan: 5, sorular: [
        { soru: 'apple', cevap: 'elma' },
        { soru: 'book', cevap: 'kitap' },
        { soru: 'window', cevap: 'pencere' },
        { soru: 'water', cevap: 'su' },
        { soru: 'friend', cevap: 'arkadaş' }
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
