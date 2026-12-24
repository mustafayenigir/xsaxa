/*
 * ÖNİZLEME (DEMO) — yalnızca onizleme.html içinde çalışır, Blogger temasına girmez.
 * Code.gs'yi sahte bir E-Tablo ile tarayıcıda çalıştırır; veriler localStorage'da tutulur.
 * İçerik örnektir (Fatiha ve Bakara 1–5, Türkçe meal); kendi E-Tablonuzda kendi içeriğinizi yazarsınız.
 */
(function () {
  'use strict';
  var ANAHTAR = 'aye_demo_depo_v2';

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
    var ayar = sayfa('Ayarlar').veri;
    ayar[1][1] = 'Ayet Ayet Ezber';
    ayar[2][1] = 'Bölümü seçin, aralığı işaretleyin, ezberleyin.';
    sayfa('Kullanıcılar').veri.push(
      ['ogrenci', '1234', 'Deneme Öğrenci', 'Aktif', ''],
      ['ayse', '1234', 'Ayşe Yılmaz', 'Aktif', '']);
    sayfa('Yöneticiler').veri.push(['yonetici', '1234', 'Site Yöneticisi']);
    var ic = sayfa('İçerik').veri;
    [
      'Rahmân ve Rahîm olan Allah\'ın adıyla.',
      'Hamd, âlemlerin Rabbi Allah\'a mahsustur.',
      'O, Rahmân\'dır ve Rahîm\'dir.',
      'Din gününün sahibidir.',
      '(Allah\'ım!) Yalnız sana ibadet eder ve yalnız senden yardım dileriz.',
      'Bize doğru yolu göster.',
      'Kendilerine nimet verdiğin kimselerin yolunu; gazaba uğramışların ve sapmışların yolunu değil.'
    ].forEach(function (m, i) { ic.push([1, i + 1, m]); });
    [
      'Elif Lâm Mîm.',
      'O kitap (Kur\'an); onda asla şüphe yoktur. O, müttakiler (sakınanlar) için bir yol göstericidir.',
      'Onlar gayba inanırlar, / namazı dosdoğru kılarlar, / kendilerine verdiğimiz rızıktan da Allah yolunda harcarlar.',
      'Yine onlar, sana indirilene ve senden önce indirilenlere iman ederler. Ahirete de kesinkes inanırlar.',
      'İşte onlar Rab\'lerinden gelen bir hidayet üzeredirler ve kurtuluşa erenler de ancak onlardır.'
    ].forEach(function (m, i) { ic.push([2, i + 1, m]); });

    // Yöneticinin seçtiği boşluklar (seçilmeyen ayetlerde site boşlukları kendisi seçer)
    var yt = istek({ action: 'giris', rol: 'yonetici', kullanici: 'yonetici', sifre: '1234' }).token;
    function bosluk(bolum, ayet, parcalar) {
      var m = ic.filter(function (r) { return String(r[0]) === String(bolum) && String(r[1]) === String(ayet); })[0][2];
      var bas = 0;
      var konumlar = parcalar.map(function (p) { var i = m.indexOf(p, bas); bas = i + p.length; return [i, i + p.length]; });
      istek({ action: 'bosluklariKaydet', token: yt, bolum: String(bolum), ayet: String(ayet), metin: m, konumlar: konumlar });
    }
    bosluk(1, 1, ['Rahmân', 'Rahîm', 'Allah']);
    bosluk(1, 2, ['Hamd', 'âlemlerin', 'Rabbi']);
    bosluk(1, 3, ['Rahmân', 'Rahîm']);
    bosluk(1, 4, ['Din', 'sahibidir']);

    // Geçmiş günlerde yapılmış çalışmalar: renkler (🔴 🟠 🟡 🟢), ⭐ ve seri dolu görünsün
    var asilSimdi = window.simdi_;
    function gunOnce(n, f) {
      var t = new Date();
      t.setDate(t.getDate() - n);
      t.setHours(12, 0, 0, 0);
      window.simdi_ = function () { return t; };
      try { f(); } finally { window.simdi_ = asilSimdi; }
    }
    function calis(token, bolum, ayetler, tur, yuzde, sure) {
      istek({ action: 'calismaKaydet', token: token, bolum: bolum, ayetler: ayetler, tur: tur, dogru: yuzde, toplam: 100, sure: sure || 40 });
    }
    // Deneme Öğrenci: bugün 3 yeni, 4 🔴, 2 🟠, 1 🟡 ayet bekler; 🔥 5 günlük seri
    var ot = istek({ action: 'giris', kullanici: 'ogrenci', sifre: '1234' }).token;
    gunOnce(12, function () { calis(ot, '1', ['1', '2', '3', '4'], 'siralama', 100); });
    gunOnce(11, function () { calis(ot, '1', ['1', '2', '3', '4'], 'siralama', 100); });
    gunOnce(8, function () { calis(ot, '1', ['1', '2'], 'siralama', 100); calis(ot, '1', ['3', '4'], 'bosluk', 70); });
    gunOnce(5, function () { calis(ot, '2', ['1', '2'], 'bosluk', 100); });
    gunOnce(4, function () { calis(ot, '2', ['1', '2'], 'siralama', 100); });
    gunOnce(3, function () { calis(ot, '2', ['3'], 'bosluk', 50); });
    gunOnce(2, function () { calis(ot, '2', ['4'], 'bosluk', 100); });
    gunOnce(1, function () { calis(ot, '1', ['1'], 'siralama', 100); calis(ot, '1', ['1'], 'tamamlama', 100); });
    // Ayşe Yılmaz: bugün 1 🔴 ve 3 yeni ayet bekler
    var at = istek({ action: 'giris', kullanici: 'ayse', sifre: '1234' }).token;
    gunOnce(3, function () { istek({ action: 'calismaKaydet', token: at, bolum: '1', ayetler: ['1', '2', '3'], tur: 'bosluk', dogru: 7, toplam: 8, sure: 41 }); });
    gunOnce(2, function () { calis(at, '1', ['1', '2', '3', '4'], 'siralama', 100, 33); calis(at, '1', ['1'], 'tamamlama', 100, 25); });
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
      }, 150 + Math.random() * 250);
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
        Object.keys(localStorage).forEach(function (k) {
          if (k.indexOf('aye_') === 0 && k !== 'aye_tema' && k !== 'aye_okuma') localStorage.removeItem(k);
        });
      } catch (e) { /* yoksay */ }
      location.hash = '';
      location.reload();
    };
    d.appendChild(b);
    return d;
  };
})();
