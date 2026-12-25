/*
 * ÖNİZLEME (DEMO) — yalnızca onizleme.html içinde çalışır, Blogger temasına girmez.
 * Code.gs'yi sahte bir E-Tablo ile tarayıcıda çalıştırır; veriler localStorage'da tutulur.
 * İçerik örnektir (Fatiha ve Bakara 1–5, Türkçe meal); kendi E-Tablonuzda kendi içeriğinizi yazarsınız.
 */
(function () {
  'use strict';
  var ANAHTAR = 'aye_demo_depo_v4';

  // Demodaki Google Form da sahtedir (gerçek bir forma bağlanmaz)
  var FORM_ID = 'DEMO_ornek_form_0000000000000000';
  var FORM_ADRESI = 'https://docs.google.com/forms/d/e/' + FORM_ID + '/viewform';
  var FORM_SAYFASI = SahteGAS.sahteFormHtml(FORM_ID, 'Fatiha sınavı (demo)', [
    { baslik: 'İsim', zorunlu: true }, { baslik: 'Surname', zorunlu: true }, { baslik: 'Bölge', zorunlu: true }, { baslik: 'Takım', zorunlu: true },
    // Boşluklar formda içi boş parantezle: site "🪄 Formdan algıla" ile ayetlerle karşılaştırır (6. soruda kasıtlı bir fark var)
    { baslik: 'Fatiha 1:2, 6', aciklama: "2 Hamd, (                    ) Rabbi Allah'a (                  ).", tur: 1 },
    { baslik: "6 Bize (          ) yolu (              ), Allah'ım.", tur: 1 },
    { baslik: 'Fatiha 1:4', tur: 1 },
    { baslik: 'Fatiha suresi kaç ayettir?', tur: 0 }
  ]);

  var kayitli = null;
  try { kayitli = localStorage.getItem(ANAHTAR); } catch (e) { /* yoksay */ }
  var g = SahteGAS.kur({
    depo: kayitli ? SahteGAS.depoOku(kayitli) : undefined,
    urlGetir: function (url) { return url.indexOf(FORM_ID) >= 0 || url.indexOf('forms.gle/') >= 0 ? { kod: 200, metin: FORM_SAYFASI } : null; }
  });
  ['SpreadsheetApp', 'LockService', 'CacheService', 'PropertiesService', 'ContentService', 'Utilities', 'UrlFetchApp'].forEach(function (k) {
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
      ['ayse', '1234', 'Ayşe Yılmaz', 'Aktif', ''],
      ['elif', '1234', 'Elif Kaya', 'Aktif', '']);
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

    // Sınav: yalnızca ogrenci ve ayse ☑ (elif işaretsiz: menüsünde sınav hiç yok). Ayşe göndermiş, onay bekliyor.
    istek({ action: 'sinavKaydet', token: yt, ad: 'Fatiha Sınavı', baglanti: FORM_ADRESI, acik: true, aciklama: 'Fatiha suresinden 4 soru. Acele etmeyin; göndermeden önce cevaplarınızı düzeltebilirsiniz.' });
    var konum = function (m, parcalar) { var bas = 0; return parcalar.map(function (p) { var i = m.indexOf(p, bas); bas = i + p.length; return [i, i + p.length]; }); };
    var f2 = ic[2][2], f6 = ic[6][2];
    istek({ action: 'sinavSoruKaydet', token: yt, sinav: 'Fatiha Sınavı', tur: 'bosluk', cevaplama: 'secerek', bolum: '1', ayet: '2', metinKontrol: f2, konumlar: konum(f2, ['âlemlerin', 'mahsustur']) });
    istek({ action: 'sinavSoruKaydet', token: yt, sinav: 'Fatiha Sınavı', tur: 'bosluk', cevaplama: 'yazarak', bolum: '1', ayet: '6', metinKontrol: f6, konumlar: konum(f6, ['doğru', 'göster']) });
    istek({ action: 'sinavSoruKaydet', token: yt, sinav: 'Fatiha Sınavı', tur: 'soru', bolum: '1', ayet: '4' });
    istek({ action: 'sinavSoruKaydet', token: yt, sinav: 'Fatiha Sınavı', tur: 'soru', soru: 'Fatiha suresi kaç ayettir?', kabul: ['7', 'Yedi', 'Yedi ayet'] });
    istek({ action: 'sinavKisiAyarla', token: yt, sinav: 'Fatiha Sınavı', kullanicilar: ['ogrenci', 'ayse'], atanmis: true });
    istek({ action: 'sinavKisiAyarla', token: yt, kullanici: 'ogrenci', bilgi: { isim: 'Deneme', soyad: 'Öğrenci', bolge: 'İstanbul', takim: 'Mavi' } });
    istek({ action: 'sinavKisiAyarla', token: yt, kullanici: 'ayse', bilgi: { isim: 'Ayşe', soyad: 'Yılmaz', bolge: 'Ankara', takim: 'Yeşil' } });
    istek({ action: 'sinavGonder', token: at, sinav: 'Fatiha Sınavı', soruSayisi: 4, cevaplar: [
      { sira: 1, bosluklar: ['âlemlerin', 'Rabbi'] }, { sira: 2, bosluklar: ['doğru', 'göster'] },
      { sira: 3, yazi: 'Din gününün sahibi.' }, { sira: 4, yazi: 'Yedi' }
    ] });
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
    d.appendChild(document.createTextNode('🧪 Önizleme — veriler yalnızca bu tarayıcıda. Katılımcı: ogrenci / 1234 (sınavı görür) · elif / 1234 (görmez) · Yönetici: yonetici / 1234'));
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
