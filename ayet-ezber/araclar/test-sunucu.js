/*
 * Code.gs testleri (Node, ek paket gerekmez):  node ayet-ezber/araclar/test-sunucu.js
 * Code.gs sahte bir Apps Script ortamında çalıştırılır.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const assert = require('assert');
const SahteGAS = require('./sahte-gas.js');

const KOD = fs.readFileSync(path.join(__dirname, '..', 'apps_script', 'Code.gs'), 'utf8');

const FORM_SAYFALARI = {}; // sahte internet: adres → { kod, metin }
function ortam(kod) {
  const g = SahteGAS.kur({
    hmac: (mesaj, anahtar) => Array.from(crypto.createHmac('sha256', anahtar).update(mesaj, 'utf8').digest()).map(b => (b > 127 ? b - 256 : b)),
    urlGetir: url => FORM_SAYFALARI[url] || null
  });
  const baglam = vm.createContext(Object.assign({ console, Date, Math, JSON }, g));
  vm.runInContext(kod || KOD, baglam, { filename: 'Code.gs' });
  const istek = govde => JSON.parse(baglam.doPost({ postData: { contents: JSON.stringify(govde) } }).getContent());
  const sayfa = ad => g.depo.sayfalar.find(s => s.ad === ad);
  return { g, b: baglam, istek, sayfa };
}

const j = x => JSON.parse(JSON.stringify(x)); // vm içindeki diziler başka "realm"den gelir
let gecen = 0;
function test(ad, f) {
  try { f(); gecen++; console.log('  ✓ ' + ad); }
  catch (e) { console.error('  ✗ ' + ad + '\n' + (e.stack || e)); process.exitCode = 1; }
}

const FATIHA = [
  'Rahmân ve Rahîm olan Allah\'ın adıyla.',
  'Hamd, âlemlerin Rabbi Allah\'a mahsustur.',
  'O, Rahmân\'dır ve Rahîm\'dir.',
  'Din gününün sahibidir.'
];

function hazir() {
  const o = ortam();
  o.b.kurulum();
  o.sayfa('Kullanıcılar').veri.push(['ayse', 1234, 'Ayşe Yılmaz', ''], ['pasifkisi', 'x', '', 'Pasif']);
  o.sayfa('Yöneticiler').veri.push(['yonetici', 'gizli']);
  const ic = o.sayfa('İçerik').veri;
  FATIHA.forEach((m, i) => ic.push([1, i + 1, m]));
  ic.push([2, 1, 'Elif Lâm Mîm.', 'Lâm', ''], ['', 2, 'O kitap; onda asla şüphe yoktur.'], ['', '', 'Üçüncü satır.'], ['', 4, ''], ['Fatiha', 1, 'Adlı bölüm.']);
  const y = o.istek({ action: 'giris', rol: 'yonetici', kullanici: 'yonetici', sifre: 'gizli' });
  assert.strictEqual(y.ok, true, JSON.stringify(y));
  const k = o.istek({ action: 'giris', kullanici: 'Ayşe', sifre: '1234' });
  assert.strictEqual(k.ok, true, JSON.stringify(k));
  return Object.assign(o, { yt: y.token, kt: k.token, giris: k });
}

console.log('Code.gs testleri');

test('kurulum: sayfalar başlıklarıyla oluşur, Ayarlar\'a Üst/Alt Başlık satırları yazılır', () => {
  const o = ortam();
  const r = JSON.parse(o.b.doGet().getContent());
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual(r.sayfalar, ['Ayarlar', 'İçerik', 'Kullanıcılar', 'Yöneticiler', 'Çalışmalar', 'İlerleme',
    'Sınavlar', 'Sınav Soruları', 'Sınav Kişileri', 'Sınav Cevapları']);
  assert.deepStrictEqual(o.sayfa('Sınav Kişileri').veri[0], ['Kullanıcı Adı', 'İsim', 'Soyad', 'Bölge', 'Takım']);
  assert.deepStrictEqual(o.sayfa('İçerik').veri[0], ['Bölüm (1. kademe)', 'Ayet (2. kademe)', 'İçerik', 'Boşluklar (yönetici seçer)', 'Konumlar (otomatik)']);
  assert.deepStrictEqual(o.sayfa('Ayarlar').veri.map(x => x[0]), ['Ayar', 'Üst Başlık', 'Alt Başlık', 'Kutu Aralıkları (gün)', 'Günlük Yeni Ayet', 'Günlük En Çok Tekrar']);
  assert.deepStrictEqual(j(o.sayfa('Ayarlar').veri.slice(3).map(x => x[1])), ['1, 3, 7, 30', 3, 30]);
  o.b.kurulum();
  assert.strictEqual(o.sayfa('Ayarlar').veri.length, 6, 'ikinci kurulumda satırlar çoğalmaz');
  assert.strictEqual(o.sayfa('İlerleme').veri[0][12], 'İlerleme (otomatik)');
});

test('kurulum: kullanıcının kendi "1. kademe | 2. kademe | içerik" sayfası içerik sayfası olarak tanınır', () => {
  const o = ortam();
  o.g.depo.sayfalar.push({ ad: 'Sayfa1', veri: [['1. kademe', '2. kademe', 'içerik'], [1, 1, 'Birinci'], [1, 2, 'İkinci'], [2, 1, 'Üçüncü']] });
  o.b.kurulum();
  assert.ok(!o.sayfa('İçerik'), 'yeni İçerik sayfası açılmaz');
  o.sayfa('Yöneticiler').veri.push(['y', 'p']);
  const r = o.istek({ action: 'giris', rol: 'yonetici', kullanici: 'y', sifre: 'p' });
  assert.deepStrictEqual(r.veri.icerik.map(b => [b.ad, b.ayetler.length]), [['1', 2], ['2', 1]]);
});

test('kurulum: yeni E-Tablodaki boş "Sayfa1" İçerik olur; E-Tablo menüsü (onOpen) kurulur', () => {
  const o = ortam();
  o.g.depo.sayfalar.push({ ad: 'Sayfa1', veri: [] });
  o.b.kurulum();
  assert.strictEqual(o.g.depo.sayfalar[0].ad, 'İçerik');
  const ogeler = [];
  const menu = { addItem: (a, f) => { ogeler.push([a, f]); return menu; }, addToUi: () => menu };
  o.b.SpreadsheetApp.getUi = () => ({ createMenu: ad => { ogeler.push(ad); return menu; } });
  o.b.onOpen();
  assert.deepStrictEqual(ogeler, ['🧠 Ezber', ['Kurulumu yap (sayfaları oluştur)', 'kurulumMenusu'], ['İçeriği denetle', 'denetleMenusu']]);
  ogeler.slice(1).forEach(x => assert.strictEqual(typeof o.b[x[1]], 'function'));
});

test('içerik: bölümler ve ayetler sırayla; boş bölüm üstten, boş ayet bir fazlası; boş içerik atlanır', () => {
  const o = hazir();
  const ic = o.giris.veri.icerik;
  assert.deepStrictEqual(ic.map(b => b.ad), ['1', '2', 'Fatiha']);
  assert.deepStrictEqual(ic[0].ayetler.map(a => a.no), ['1', '2', '3', '4']);
  assert.deepStrictEqual(ic[1].ayetler.map(a => [a.no, a.metin]), [['1', 'Elif Lâm Mîm.'], ['2', 'O kitap; onda asla şüphe yoktur.'], ['3', 'Üçüncü satır.']]);
  assert.deepStrictEqual(ic[1].ayetler[0].konumlar, [[5, 8]], 'D sütunundaki boşluk metinde bulunur');
  assert.strictEqual(ic[0].ayetler[0].satir, undefined, 'katılımcıya satır numarası gitmez');
});

test('ayarlar: Üst Başlık ve Alt Başlık siteye gider', () => {
  const o = hazir();
  const a = o.sayfa('Ayarlar').veri;
  a[1][1] = 'Kur\'an-ı Kerim Ezberi';
  a[2][1] = 'Her gün biraz';
  const r = o.istek({ action: 'baslangic', token: o.kt });
  assert.strictEqual(r.ayarlar.ustBaslik, 'Kur\'an-ı Kerim Ezberi');
  assert.strictEqual(r.ayarlar.altBaslik, 'Her gün biraz');
});

test('giriş ve hesap oluştur: katılımcı açılır, yönetici açılamaz, alınmış ad reddedilir', () => {
  const o = hazir();
  assert.strictEqual(o.istek({ action: 'giris', kullanici: 'pasifkisi', sifre: 'x' }).hata, 'pasif');
  assert.strictEqual(o.istek({ action: 'giris', rol: 'yonetici', kullanici: 'ayse', sifre: '1234' }).hata, 'yanlis_giris');
  const r = o.istek({ action: 'kayitOl', kullanici: 'zeynep', sifre: '4321', ad: 'Zeynep Kara', rol: 'yonetici' });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.strictEqual(r.veri.kullanici.rol, 'katilimci');
  assert.strictEqual(o.sayfa('Yöneticiler').veri.length, 2);
  assert.deepStrictEqual(j(o.sayfa('Kullanıcılar').veri.slice(-1)[0].slice(0, 4)), ['zeynep', '4321', 'Zeynep Kara', 'Aktif']);
  assert.strictEqual(o.istek({ action: 'kayitOl', kullanici: 'Yonetici', sifre: '4321', ad: 'X Y Z' }).hata, 'alinmis');
  assert.strictEqual(o.istek({ action: 'kayitOl', kullanici: 'AYŞE', sifre: '4321', ad: 'X Y Z' }).hata, 'alinmis');
  assert.strictEqual(o.istek({ action: 'yonetimVeri', token: r.token }).hata, 'yetki');
});

test('çalışma kaydı: Çalışmalar\'a satır, İlerleme\'ye ayet ayet son/en iyi yüzde; puan yok', () => {
  const o = hazir();
  const r = o.istek({
    action: 'calismaKaydet', token: o.kt, bolum: '1', ayetler: ['2', '3', '4', '9'], tur: 'bosluk', dogru: 5, toplam: 8, sure: 47,
    ayetSonuclari: [{ a: '2', d: 2, t: 2 }, { a: '3', d: 1, t: 3 }, { a: '4', d: 2, t: 3 }], ayrinti: 'Yanlış: Rahîm'
  });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.strictEqual(r.yuzde, 63);
  assert.ok(!('puan' in r));
  const c = o.sayfa('Çalışmalar').veri;
  assert.deepStrictEqual(j(c[1].slice(1)), ['ayse', 'Ayşe Yılmaz', '1', '2–4', 'Boşlukları doldurun', 5, 8, 63, 47, 'Yanlış: Rahîm']);
  assert.deepStrictEqual(Object.keys(r.ilerleme), ['1|2', '1|3', '1|4']);
  assert.deepStrictEqual(r.ilerleme['1|2'].slice(0, 3), [1, 100, 100]);
  assert.deepStrictEqual(r.ilerleme['1|3'].slice(0, 3), [1, 33, 33]);
  // ikinci çalışma: son yüzde değişir, en iyi kalır
  const r2 = o.istek({ action: 'calismaKaydet', token: o.kt, bolum: '1', ayetler: ['2'], tur: 'tamamlama', dogru: 3, toplam: 5, sure: 20 });
  assert.deepStrictEqual(r2.ilerleme['1|2'].slice(0, 3), [2, 60, 100]);
  const il = o.sayfa('İlerleme').veri;
  // A..K: kullanıcı, ad, çalışma, çalışılan ayet, 🔴 🟠 🟡 🟢, ⭐, seri, en uzun seri
  assert.deepStrictEqual(j(il[1].slice(0, 11)), ['ayse', 'Ayşe Yılmaz', 2, 3, 3, 0, 0, 0, 0, 1, 1]);
  assert.deepStrictEqual(r2.ilerleme['1|2'].slice(4, 7), [1, r2.bugun + 1, 0], 'ilk çalışma 🔴; düşük ezberden yazma kutuyu değiştirmez');
  assert.deepStrictEqual(j(r2.seri), { gun: 1, enUzun: 1, bugunCalisildi: true });
  // başlangıçta ilerleme geri gelir
  const b = o.istek({ action: 'baslangic', token: o.kt });
  assert.deepStrictEqual(b.ilerleme['1|3'].slice(0, 3), [1, 33, 33]);
  // çalışmalarım: en yenisi önce
  const l = o.istek({ action: 'calismalarim', token: o.kt }).liste;
  assert.deepStrictEqual(l.map(x => [x.calisma, x.ayetler, x.yuzde]), [['Cümleyi tamamlayın', '2', 60], ['Boşlukları doldurun', '2–4', 63]]);
});

test('çalışma kaydı: geçersiz tür, olmayan bölüm/ayet, boş toplam reddedilir; yönetici denemesi kaydedilmez', () => {
  const o = hazir();
  const k = g => o.istek(Object.assign({ action: 'calismaKaydet', token: o.kt, bolum: '1', ayetler: ['1'], tur: 'siralama', dogru: 1, toplam: 1 }, g));
  assert.strictEqual(k({ tur: 'puan' }).hata, 'gecersiz');
  assert.strictEqual(k({ bolum: '99' }).hata, 'yok');
  assert.strictEqual(k({ ayetler: ['77'] }).hata, 'yok');
  assert.strictEqual(k({ toplam: 0 }).hata, 'gecersiz');
  assert.strictEqual(k({ dogru: 50, toplam: 4 }).yuzde, 100, 'doğru toplamı geçemez');
  assert.strictEqual(k({ bolum: 'FATİHA' }).ok, true, 'bölüm adı büyük/küçük harf esnek');
  const y = o.istek({ action: 'calismaKaydet', token: o.yt, bolum: '1', ayetler: ['1'], tur: 'bosluk', dogru: 1, toplam: 1 });
  assert.strictEqual(y.kaydedilmedi, true);
  assert.strictEqual(o.sayfa('Çalışmalar').veri.length, 3);
  // yönetici herkesin çalışmalarını görür
  assert.strictEqual(o.istek({ action: 'calismalarim', token: o.yt }).liste.length, 2);
});

test('yönetici: boşlukları kaydeder (D: kelimeler, E: konumlar); boş liste temizler; metin değiştiyse reddeder', () => {
  const o = hazir();
  const v = o.istek({ action: 'yonetimVeri', token: o.yt });
  assert.strictEqual(v.ok, true);
  const ayet = v.icerik[0].ayetler[0];
  assert.strictEqual(ayet.satir, 2);
  // "Rahmân" ve "Allah" (kelimenin bir parçası: "Allah'ın" içinde yalnız "Allah")
  const al = ayet.metin.indexOf('Allah');
  const r = o.istek({ action: 'bosluklariKaydet', token: o.yt, bolum: '1', ayet: '1', metin: ayet.metin, konumlar: [[al, al + 5], [0, 6], [2, 4]] });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.deepStrictEqual(r.konumlar, [[0, 6], [al, al + 5]]);
  const satir = o.sayfa('İçerik').veri[1];
  assert.deepStrictEqual(j(satir.slice(3, 5)), ['Rahmân | Allah', JSON.stringify([[0, 6], [al, al + 5]])]);
  const b = o.istek({ action: 'baslangic', token: o.kt });
  assert.deepStrictEqual(b.icerik[0].ayetler[0].konumlar, [[0, 6], [al, al + 5]]);
  assert.strictEqual(o.istek({ action: 'bosluklariKaydet', token: o.yt, bolum: '1', ayet: '1', metin: 'başka', konumlar: [] }).hata, 'degisti');
  assert.strictEqual(o.istek({ action: 'bosluklariKaydet', token: o.kt, bolum: '1', ayet: '1', metin: ayet.metin, konumlar: [] }).hata, 'yetki');
  o.istek({ action: 'bosluklariKaydet', token: o.yt, bolum: '1', ayet: '1', metin: ayet.metin, konumlar: [] });
  assert.deepStrictEqual(j(o.sayfa('İçerik').veri[1].slice(3, 5)), ['', '']);
});

test('elle yazılan boşluklar: metin değişse de kelimeler yeniden bulunur; bulunamayan uyarı olur', () => {
  const o = hazir();
  const ic = o.sayfa('İçerik').veri;
  ic[2][3] = 'Hamd | Rabbi | yok-kelime';
  ic[2][4] = '[[0,4]]';
  const v = o.istek({ action: 'yonetimVeri', token: o.yt });
  assert.deepStrictEqual(v.icerik[0].ayetler[1].konumlar, [[0, 4], [16, 21]]);
  assert.ok(v.uyarilar.some(u => u.includes('yok-kelime')), JSON.stringify(v.uyarilar));
});

test('ilerleme çok büyürse birkaç hücreye bölünür ve doğru okunur', () => {
  const o = hazir();
  const il = {};
  for (let i = 0; i < 4000; i++) il['bolum-' + i + '|' + i] = [3, 95, 100, 1765000000, 2, 20500, i % 2, 20400];
  const t = o.b.ilerlemeTablosu_();
  o.b.ilerlemeYaz_(t.sh, 2, { kullanici: 'ayse', ad: 'Ayşe' }, 1, il, [2, 5, 20499], new Date(), 20500);
  const satir = o.sayfa('İlerleme').veri[1];
  assert.ok(satir.slice(12).filter(Boolean).length >= 3, 'en az üç hücre');
  assert.ok(satir.slice(12).every(x => String(x).length <= 45000));
  assert.strictEqual(Object.keys(o.b.ilerlemeOku_(t.sh, 2)).length, 4001, '4000 ayet + seri');
  assert.deepStrictEqual(j(satir.slice(3, 11)), [4000, 0, 4000, 0, 0, 2000, 2, 5]);
});

// ------------------------------------------------------------------ tekrar sistemi

/** Testte "bugün"ü elle ayarlar: D gün sonrası, öğlen 12:00 (yerel saat). */
function gunAyarla(o, d) {
  const t = new Date(2026, 0, 5 + d, 12, 0, 0);
  o.b.simdi_ = () => t;
}

test('kutular: ilk çalışma 🔴; günü gelince %90+ bir üst kutu, günü gelmeden yükselmez; ⭐ ezberden yazmayla', () => {
  const o = hazir();
  const k = (tur, yuzde, ayet) => {
    const r = o.istek({ action: 'calismaKaydet', token: o.kt, bolum: '1', ayetler: [ayet || '1'], tur, dogru: yuzde, toplam: 100 });
    assert.strictEqual(r.ok, true, JSON.stringify(r));
    return r;
  };
  gunAyarla(o, 0);
  let r = k('siralama', 100);
  const D = r.bugun;
  const e = () => j(r.ilerleme['1|1']).slice(4); // [kutu, tekrar günü, yıldız, ilk gün]
  assert.deepStrictEqual(e(), [1, D + 1, 0, D], 'ilk kez: 🔴, yarın');
  assert.deepStrictEqual(j(r.degisim['1']), { once: 0, sonra: 1, yildiz: 0, yildizOnce: 0, yuzde: 100 });
  r = k('siralama', 100);
  assert.deepStrictEqual(e(), [1, D + 1, 0, D], 'aynı gün yeniden: yükselmez');
  gunAyarla(o, 1); r = k('bosluk', 100);
  assert.deepStrictEqual(e(), [2, D + 4, 0, D], 'günü geldi: 🟠, 3 gün sonra');
  gunAyarla(o, 2); r = k('bosluk', 100);
  assert.deepStrictEqual(e(), [2, D + 4, 0, D], 'günü gelmeden: değişmez');
  gunAyarla(o, 4); r = k('siralama', 95);
  assert.deepStrictEqual(e(), [3, D + 11, 0, D], '🟡, 7 gün sonra');
  assert.deepStrictEqual(j(r.seri), { gun: 1, enUzun: 3, bugunCalisildi: true }, '3. günde ara verildi: seri yeniden başlar');
  gunAyarla(o, 11); r = k('siralama', 100);
  assert.deepStrictEqual(e(), [4, D + 41, 0, D], '🟢, 30 gün sonra');
  gunAyarla(o, 41); r = k('tamamlama', 100);
  assert.deepStrictEqual(e(), [4, D + 71, 1, D], '🟢 kalır, ezberden yazma ⭐ verir');
  gunAyarla(o, 42); r = k('tamamlama', 50);
  assert.deepStrictEqual(e(), [4, D + 71, 1, D], 'düşük ezberden yazma bir şey düşürmez');
  r = k('bosluk', 75);
  assert.deepStrictEqual(e(), [3, D + 49, 1, D], '%60–89: bir alt kutu, ⭐ kalır');
  r = k('siralama', 40);
  assert.deepStrictEqual(e(), [1, D + 43, 0, D], '%60 altı: 🔴, ⭐ silinir');
  assert.deepStrictEqual(j(r.degisim['1']), { once: 3, sonra: 1, yildiz: 0, yildizOnce: 1, yuzde: 40 });
  const il = o.sayfa('İlerleme').veri[1];
  assert.deepStrictEqual(j(il.slice(2, 11)), [10, 1, 1, 0, 0, 0, 0, 2, 3]);
  // başlangıçta gün ve ayarlar gelir
  const b = o.istek({ action: 'baslangic', token: o.kt });
  assert.strictEqual(b.bugun, D + 42);
  assert.deepStrictEqual(j(b.ayarlar.aralik), [1, 3, 7, 30]);
  assert.deepStrictEqual(j(b.seri), { gun: 2, enUzun: 3, bugunCalisildi: true });
  gunAyarla(o, 44);
  assert.deepStrictEqual(j(o.istek({ action: 'baslangic', token: o.kt }).seri), { gun: 0, enUzun: 3, bugunCalisildi: false }, 'bir gün ara: seri biter');
});

test('kutular: aralıklar ve günlük sayılar Ayarlar sayfasından', () => {
  const o = hazir();
  const a = o.sayfa('Ayarlar').veri;
  a[3][1] = '1-2-5-15';
  a[4][1] = 5;
  a[5][1] = 'çok';
  gunAyarla(o, 0);
  const b = o.istek({ action: 'baslangic', token: o.kt });
  assert.deepStrictEqual(j(b.ayarlar).aralik, [1, 2, 5, 15]);
  assert.strictEqual(b.ayarlar.gunlukYeni, 5);
  assert.strictEqual(b.ayarlar.gunlukTekrar, 30, 'geçersiz değer: varsayılan');
  o.istek({ action: 'calismaKaydet', token: o.kt, bolum: '1', ayetler: ['1'], tur: 'bosluk', dogru: 1, toplam: 1 });
  gunAyarla(o, 1);
  const r = o.istek({ action: 'calismaKaydet', token: o.kt, bolum: '1', ayetler: ['1'], tur: 'bosluk', dogru: 1, toplam: 1 });
  assert.deepStrictEqual(j(r.ilerleme['1|1']).slice(4, 6), [2, r.bugun + 2]);
  a[3][1] = '1, 3, 7';
  assert.deepStrictEqual(j(o.istek({ action: 'baslangic', token: o.kt }).ayarlar.aralik), [1, 3, 7, 30], 'dört sayı değilse varsayılan');
});

test('eski (1.x) İlerleme sayfası yeni düzene taşınır; ayetler son başarısına göre kutuya yerleşir', () => {
  const o = ortam();
  const eskiJson = JSON.stringify({ '1|1': [2, 95, 100, 1767600000], '1|2': [1, 70, 70, 1767600000] });
  o.g.depo.sayfalar.push({ ad: 'İlerleme', veri: [
    ['Kullanıcı', 'Ad', 'Çalışma Sayısı', 'Çalışılan Ayet', 'Ezberlenen Ayet (%90+)', 'Son Çalışma', 'İlerleme (otomatik)'],
    ['ayse', 'Ayşe Yılmaz', 3, 2, 1, '05.01.2026 10:00', eskiJson.slice(0, 20), eskiJson.slice(20)]
  ] });
  o.b.kurulum();
  o.sayfa('Kullanıcılar').veri.push(['ayse', 1234, 'Ayşe Yılmaz', '']);
  o.sayfa('İçerik').veri.push([1, 1, 'Bir'], [1, 2, 'İki']);
  const il = o.sayfa('İlerleme').veri;
  assert.strictEqual(il[0][12], 'İlerleme (otomatik)');
  assert.strictEqual(il[0][4], '🔴 Kırmızı');
  assert.deepStrictEqual(j(il[1].slice(0, 12)), ['ayse', 'Ayşe Yılmaz', 3, 2, 1, 1, 0, 0, 0, 0, 0, '05.01.2026 10:00']);
  const k = o.istek({ action: 'giris', kullanici: 'ayse', sifre: '1234' });
  assert.strictEqual(k.ok, true, JSON.stringify(k));
  assert.deepStrictEqual(j(k.veri.ilerleme['1|1']).slice(0, 5), [2, 95, 100, 1767600000, 2]);
  assert.deepStrictEqual(j(k.veri.ilerleme['1|2']).slice(0, 5), [1, 70, 70, 1767600000, 1]);
  o.b.kurulum();
  assert.strictEqual(o.sayfa('İlerleme').veri[1][4], 1, 'ikinci kurulum bir şey bozmaz');
});

test('yönetici: kullanıcının gözüyle (ilerleme, seri, çalışmalar); katılımcı başkasınınkini göremez', () => {
  const o = hazir();
  gunAyarla(o, 0);
  o.istek({ action: 'calismaKaydet', token: o.kt, bolum: '1', ayetler: ['1', '2'], tur: 'bosluk', dogru: 4, toplam: 4 });
  const v = o.istek({ action: 'kisiVerisi', token: o.yt, kullanici: 'AYSE' });
  assert.strictEqual(v.ok, true, JSON.stringify(v));
  assert.deepStrictEqual(j(v.kisi), { kullanici: 'ayse', ad: 'Ayşe Yılmaz' });
  assert.deepStrictEqual(Object.keys(v.ilerleme), ['1|1', '1|2']);
  assert.strictEqual(v.seri.gun, 1);
  assert.deepStrictEqual(v.liste.map(x => x.ayetler), ['1–2']);
  assert.strictEqual(typeof v.bugun, 'number');
  assert.strictEqual(o.istek({ action: 'kisiVerisi', token: o.kt, kullanici: 'ayse' }).hata, 'yetki');
  assert.strictEqual(o.istek({ action: 'kisiVerisi', token: o.yt, kullanici: 'kimse' }).hata, 'yok');
  const y = o.istek({ action: 'yonetimVeri', token: o.yt });
  assert.deepStrictEqual(j(y.kisiler[0].kutular), [2, 0, 0, 0]);
  assert.deepStrictEqual(y.kisiler.map(k => k.kullanici), ['ayse'], 'pasif hesap listelenmez');
  o.sayfa('Kullanıcılar').veri.push(['yeni', 'x', 'Yeni Kişi', 'Aktif']);
  const y2 = o.istek({ action: 'yonetimVeri', token: o.yt });
  assert.deepStrictEqual(j(y2.kisiler[1]), { kullanici: 'yeni', ad: 'Yeni Kişi', calisma: 0, calisilan: 0, kutular: [0, 0, 0, 0], yildiz: 0, son: '' }, 'hiç çalışmamış katılımcı da listelenir');
  assert.strictEqual(o.istek({ action: 'kisiVerisi', token: o.yt, kullanici: 'yeni' }).ok, true);
});


// ------------------------------------------------------------------ sınav

const FORM_ID = 'TESTFORM_abcdefghijklmnopqrstuvwxyz0123';
const FORM_ADRESI = 'https://docs.google.com/forms/d/e/' + FORM_ID + '/viewform';
FORM_SAYFALARI[FORM_ADRESI] = { kod: 200, metin: SahteGAS.sahteFormHtml(FORM_ID, 'Deneme sınavı', [
  { baslik: 'İsim', zorunlu: true }, { baslik: 'Surname', zorunlu: true },
  { baslik: 'Bölge', tur: 3, secenekler: ['Kuzey', 'Güney'] }, { baslik: 'Takım' },
  { baslik: 'Açıklama yazısı', tur: 6 },
  { baslik: 'Fatiha 2\n\nHamd, ( ) Rabbi…', tur: 1 }, { baslik: 'Tanrı kaç tanedir?', tur: 0 }
]) };
FORM_SAYFALARI['https://forms.gle/kisaBaglanti'] = FORM_SAYFALARI[FORM_ADRESI]; // kısa bağlantı yönlendirilir
FORM_SAYFALARI['https://forms.gle/girisIster'] = { kod: 200, metin: '<html><a href="https://accounts.google.com/ServiceLogin">Giriş</a></html>' };

const H = FATIHA[1]; // 'Hamd, âlemlerin Rabbi Allah\'a mahsustur.'
const k_ = w => [H.indexOf(w), H.indexOf(w) + w.length];

/** Bir sınav: 1) Fatiha 2. ayet boşluk (seçerek), 2) serbest soru. Ayşe atanır, sınav açılır. */
function sinavHazir(o, ek) {
  ek = ek || {};
  let r = o.istek({ action: 'sinavKaydet', token: o.yt, ad: 'Deneme Sınavı', baglanti: ek.baglanti || FORM_ADRESI, acik: ek.acik !== false, aciklama: 'Bol şans' });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  r = o.istek({ action: 'sinavSoruKaydet', token: o.yt, sinav: 'Deneme Sınavı', tur: 'bosluk', cevaplama: ek.cevaplama || 'secerek', bolum: '1', ayet: '2', metinKontrol: H, konumlar: [k_('âlemlerin'), k_('mahsustur')] });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  r = o.istek({ action: 'sinavSoruKaydet', token: o.yt, sinav: 'Deneme Sınavı', tur: 'soru', soru: 'Tanrı kaç tanedir?', kabul: ['Tanrı bir tanedir', 'Tanrı evrende tektir'] });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  if (ek.atama !== false) {
    r = o.istek({ action: 'sinavKisiAyarla', token: o.yt, sinav: 'Deneme Sınavı', kullanici: 'ayse', atanmis: true });
    assert.strictEqual(r.ok, true, JSON.stringify(r));
  }
}
const yeniGiris = o => o.istek({ action: 'giris', kullanici: 'ayse', sifre: '1234' });

test('sınav: formu okur (kısa bağlantı da olur); düzenleme bağlantısı ve giriş isteyen form açıklanır; önceden doldurulmuş bağlantı yedek yol', () => {
  const o = hazir();
  sinavHazir(o, { baglanti: 'https://forms.gle/kisaBaglanti' });
  const s = o.sayfa('Sınavlar').veri[1];
  assert.deepStrictEqual(s.slice(0, 4), ['Deneme Sınavı', 'https://forms.gle/kisaBaglanti', 'Açık', 'Bol şans']);
  const f = JSON.parse(s[4]);
  assert.strictEqual(f.id, FORM_ID);
  assert.strictEqual(f.baslik, 'Deneme sınavı');
  assert.deepStrictEqual(f.alanlar.map(a => a.b), ['İsim', 'Surname', 'Bölge', 'Takım', 'Fatiha 2', 'Tanrı kaç tanedir?'], 'başlık yazısı (tür 6) soru sayılmaz');
  assert.deepStrictEqual(f.alanlar[2].s, ['Kuzey', 'Güney']);
  assert.strictEqual(f.alanlar[0].z, 1);
  assert.ok(/^\d+$/.test(f.alanlar[5].e));

  let r = o.istek({ action: 'sinavKaydet', token: o.yt, ad: 'B', baglanti: 'https://docs.google.com/forms/d/1abcDEF/edit', acik: false });
  assert.strictEqual(r.ok, true, 'kaydedilir ama form okunamaz');
  assert.ok(/DÜZENLEME/.test(r.formHata), r.formHata);
  r = o.istek({ action: 'sinavKaydet', token: o.yt, eskiAd: 'B', ad: 'B', baglanti: 'https://forms.gle/girisIster', acik: false });
  assert.ok(/giriş istiyor/.test(r.formHata), r.formHata);
  r = o.istek({ action: 'sinavKaydet', token: o.yt, eskiAd: 'B', ad: 'B', acik: false,
    baglanti: 'https://docs.google.com/forms/d/e/' + FORM_ID + 'X/viewform?usp=pp_url&entry.11=a&entry.22=b&entry.33=c&entry.44=d&entry.55=e' });
  assert.strictEqual(r.formHata, '');
  assert.deepStrictEqual(j(r.form.alanlar.map(a => a.e)), ['11', '22', '33', '44', '55']);
  assert.strictEqual(r.form.id, FORM_ID + 'X');
  assert.strictEqual(o.istek({ action: 'sinavKaydet', token: o.yt, ad: 'deneme sınavı', baglanti: '' }).hata, 'alinmis');
  assert.strictEqual(o.istek({ action: 'sinavKaydet', token: o.kt, ad: 'X' }).hata, 'yetki');
  assert.strictEqual(o.istek({ action: 'sinavFormOku', token: o.yt, sinav: 'Deneme Sınavı' }).ok, true);
});

test('sınav: yalnızca ☑ işaretli kişi ve Açık sınav görünür; diğerlerine hiçbir sınav bilgisi gitmez', () => {
  const o = hazir();
  o.sayfa('Kullanıcılar').veri.push(['zeynep', '5678', 'Zeynep Kaya', '']);
  sinavHazir(o, { acik: false });
  const zt = o.istek({ action: 'giris', kullanici: 'zeynep', sifre: '5678' });
  // Kapalı: atanmış Ayşe de görmez
  let a = yeniGiris(o);
  assert.strictEqual(a.veri.sinavlar, undefined);
  assert.strictEqual(o.istek({ action: 'sinavGetir', token: o.kt, sinav: 'Deneme Sınavı' }).hata, 'yok');
  o.istek({ action: 'sinavKaydet', token: o.yt, eskiAd: 'Deneme Sınavı', ad: 'Deneme Sınavı', baglanti: FORM_ADRESI, acik: true, aciklama: 'Bol şans' });
  a = yeniGiris(o);
  assert.deepStrictEqual(j(a.veri.sinavlar), [{ ad: 'Deneme Sınavı', aciklama: 'Bol şans', soruSayisi: 2, durum: 'yeni', yeniden: false, tarih: '' }]);
  // Atanmamış Zeynep: ne listede ne de doğrudan istekte
  assert.strictEqual(zt.veri.sinavlar, undefined);
  const zb = o.istek({ action: 'baslangic', token: zt.token });
  assert.ok(!/sinav|Deneme|Bol şans/i.test(JSON.stringify(zb)), 'başlangıç verisinde sınav izi yok');
  assert.strictEqual(o.istek({ action: 'sinavGetir', token: zt.token, sinav: 'Deneme Sınavı' }).hata, 'yok');
  assert.strictEqual(o.istek({ action: 'sinavGonder', token: zt.token, sinav: 'Deneme Sınavı', soruSayisi: 2, cevaplar: [] }).hata, 'yok');
  assert.strictEqual(o.istek({ action: 'sinavYonetim', token: zt.token }).hata, 'yetki');
  // E-Tabloda elle "evet" / "x" yazmak da işaret sayılır; "hayır" sayılmaz
  const sk = o.sayfa('Sınav Kişileri').veri;
  sk.push(['zeynep', 'Zeynep', 'Kaya', 'Kuzey', 'A', 'hayır']);
  assert.strictEqual(o.istek({ action: 'baslangic', token: zt.token }).sinavlar, undefined);
  sk[sk.length - 1][5] = 'Evet';
  assert.strictEqual(o.istek({ action: 'baslangic', token: zt.token }).sinavlar.length, 1);
  // ☑ kaldırılınca kaybolur
  o.istek({ action: 'sinavKisiAyarla', token: o.yt, sinav: 'Deneme Sınavı', kullanici: 'ayse', atanmis: false });
  assert.strictEqual(yeniGiris(o).veri.sinavlar, undefined);
  // Yönetici "gözünden bak"ta kişinin gördüğünü görür
  assert.strictEqual(o.istek({ action: 'kisiVerisi', token: o.yt, kullanici: 'ayse' }).sinavlar, undefined);
  assert.strictEqual(o.istek({ action: 'kisiVerisi', token: o.yt, kullanici: 'zeynep' }).sinavlar.length, 1);
});

test('sınav: sorular cevapsız gider (boşluk parçalara bölünür, seçerekte havuz); sıralama, taşıma, silme', () => {
  const o = hazir();
  sinavHazir(o);
  const g = o.istek({ action: 'sinavGetir', token: o.kt, sinav: 'deneme sinavi' });
  assert.strictEqual(g.ok, true, JSON.stringify(g));
  const [b, s] = g.sinav.sorular;
  assert.deepStrictEqual(j(b.parcalar), ['Hamd, ', null, ' Rabbi Allah\'a ', null, '.']);
  assert.strictEqual(b.baslik, '1. Bölüm · 2. ayet');
  assert.deepStrictEqual(j(b.havuz.filter(x => x === 'âlemlerin' || x === 'mahsustur').sort()), ['mahsustur', 'âlemlerin']);
  assert.ok(b.havuz.length >= 4 && b.havuz.indexOf('Hamd') >= 0 || b.havuz.indexOf('Rabbi') >= 0 || b.havuz.indexOf('Allah') >= 0, 'çeldiriciler ayetin diğer kelimelerinden');
  assert.deepStrictEqual(j(s), { sira: 2, tur: 'soru', baslik: '', soru: 'Tanrı kaç tanedir?' });
  assert.ok(!/tanedir"|tektir|kabul/.test(JSON.stringify(g)), 'kabul edilen cevaplar gitmez');
  // E-Tablo satırları
  const ss = o.sayfa('Sınav Soruları').veri;
  assert.deepStrictEqual(ss[1].slice(0, 11), ['Deneme Sınavı', 1, 'Boşluk', 'Seçerek', '1', '2', '', '', '', '', 'âlemlerin | mahsustur']);
  assert.deepStrictEqual(ss[2].slice(0, 10), ['Deneme Sınavı', 2, 'Soru', '', '', '', 'Tanrı kaç tanedir?', '', 'Tanrı bir tanedir | Tanrı evrende tektir', '']);
  // Yönetici: ayeti ezberden yazdırma sorusu (cevap = ayetin metni), yukarı taşı, sil
  let r = o.istek({ action: 'sinavSoruKaydet', token: o.yt, sinav: 'Deneme Sınavı', tur: 'soru', bolum: '1', ayet: '4' });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  let y = o.istek({ action: 'sinavYonetim', token: o.yt, sinav: 'Deneme Sınavı' });
  assert.strictEqual(y.sorular[2].soru, '1. Bölüm 4. ayeti ezberden yazın.');
  assert.deepStrictEqual(j(y.sorular[2].kabul), [FATIHA[3]]);
  assert.strictEqual(y.sorular[2].ayetKabul, true);
  r = o.istek({ action: 'sinavSoruTasi', token: o.yt, sinav: 'Deneme Sınavı', satir: y.sorular[2].satir, yon: -1 });
  y = o.istek({ action: 'sinavYonetim', token: o.yt, sinav: 'Deneme Sınavı' });
  assert.deepStrictEqual(y.sorular.map(x => x.tur + x.sira), ['bosluk1', 'soru2', 'soru3']);
  assert.strictEqual(y.sorular[1].ayet, '4');
  r = o.istek({ action: 'sinavSoruSil', token: o.yt, sinav: 'Deneme Sınavı', satir: y.sorular[0].satir });
  assert.strictEqual(r.ok, true);
  y = o.istek({ action: 'sinavYonetim', token: o.yt, sinav: 'Deneme Sınavı' });
  assert.deepStrictEqual(y.sorular.map(x => x.ayet + '/' + x.sira), ['4/1', '/2']);
  assert.deepStrictEqual(o.sayfa('Sınav Soruları').veri.slice(1).map(x => x[1] + ':' + x[6]), ['2:Tanrı kaç tanedir?', '1:'], 'Sıra yeniden 1, 2 (satır yerleri değişmez)');
  // Boşluk seçilmeden, metin değişmişken kaydedilmez
  assert.strictEqual(o.istek({ action: 'sinavSoruKaydet', token: o.yt, sinav: 'Deneme Sınavı', tur: 'bosluk', bolum: '1', ayet: '2', konumlar: [] }).hata, 'eksik');
  assert.strictEqual(o.istek({ action: 'sinavSoruKaydet', token: o.yt, sinav: 'Deneme Sınavı', tur: 'bosluk', bolum: '1', ayet: '2', metinKontrol: 'eski', konumlar: [[0, 4]] }).hata, 'degisti');
  assert.strictEqual(o.istek({ action: 'sinavSoruKaydet', token: o.yt, sinav: 'Deneme Sınavı', tur: 'soru', soru: 'Boş?' }).hata, 'eksik');
  // Kendi metniyle boşluk sorusu (yazarak)
  r = o.istek({ action: 'sinavSoruKaydet', token: o.yt, sinav: 'Deneme Sınavı', tur: 'bosluk', cevaplama: 'yazarak', metin: 'Yeryüzü geniş / gökyüzü yüksek', konumlar: [[0, 7], [16, 23]] });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  const g2 = o.istek({ action: 'sinavGetir', token: o.kt, sinav: 'Deneme Sınavı' });
  assert.deepStrictEqual(j(g2.sinav.sorular[2]), { sira: 3, tur: 'bosluk', baslik: '', soru: '', cevaplama: 'yazarak', parcalar: [null, ' geniş / ', null, ' yüksek'], bosluk: 2 });
});

test('sınav: gönderilir, öneri hesaplanır, bir kez gönderilir; geri çevrilince yeniden çözülür', () => {
  const o = hazir();
  sinavHazir(o);
  o.sayfa('Sınav Kişileri').veri[1].splice(1, 4, 'Ayşe', 'Yılmaz', 'Kuzey', 'Mavi');
  assert.strictEqual(o.istek({ action: 'sinavGonder', token: o.kt, sinav: 'Deneme Sınavı', soruSayisi: 3, cevaplar: [] }).hata, 'degisti');
  assert.strictEqual(o.istek({ action: 'sinavGonder', token: o.kt, sinav: 'Deneme Sınavı', soruSayisi: 2, cevaplar: [{ sira: 1, bosluklar: ['x'] }] }).hata, 'degisti', 'boşluk sayısı tutmuyor');
  assert.strictEqual(o.istek({ action: 'sinavGonder', token: o.yt, sinav: 'Deneme Sınavı', soruSayisi: 2, cevaplar: [] }).hata, 'yetki', 'yönetici önizlemesi gönderemez');
  const r = o.istek({ action: 'sinavGonder', token: o.kt, sinav: 'Deneme Sınavı', soruSayisi: 2, cevaplar: [
    { sira: 1, bosluklar: ['ÂLEMLERİN', ''] }, { sira: 2, yazi: 'tanrı bir tanedir!' }
  ] });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.strictEqual(r.durum, 'bekliyor');
  const c = o.sayfa('Sınav Cevapları').veri[1];
  assert.deepStrictEqual(j(c.slice(1, 9)), ['Deneme Sınavı', 'ayse', 'Ayşe', 'Yılmaz', 'Kuzey', 'Mavi', '2 / 3', 'Onay Bekliyor']);
  assert.strictEqual(c[10], '1) 1. ÂLEMLERİN 2. ___\n2) tanrı bir tanedir!');
  // Bir daha gösterilmez, gönderilmez
  assert.strictEqual(o.istek({ action: 'sinavGonder', token: o.kt, sinav: 'Deneme Sınavı', soruSayisi: 2, cevaplar: [] }).hata, 'gonderildi');
  const g = o.istek({ action: 'sinavGetir', token: o.kt, sinav: 'Deneme Sınavı' });
  assert.strictEqual(g.durum, 'bekliyor');
  assert.strictEqual(g.sinav.sorular, undefined, 'sorular yeniden gelmez');
  assert.strictEqual(yeniGiris(o).veri.sinavlar[0].durum, 'bekliyor');
  // Yönetici
  let y = o.istek({ action: 'sinavYonetim', token: o.yt, sinav: 'Deneme Sınavı' });
  assert.strictEqual(y.sinavlar[0].bekleyen, 1);
  const cv = y.cevaplar[0];
  assert.deepStrictEqual([cv.kullanici, cv.ad, cv.durum, cv.dogru, cv.toplam], ['ayse', 'Ayşe Yılmaz', 'bekliyor', 2, 3]);
  assert.deepStrictEqual(j(cv.sorular[0].o), [1, 0]);
  assert.deepStrictEqual(j(cv.sorular[1].o), { t: 'tam', y: 100 });
  // İşaret: yönetici 1.2'yi doğru sayar
  let i = o.istek({ action: 'sinavCevapIsle', token: o.yt, id: cv.id, islem: 'isaret', isaret: { '1.2': 1, '9': 1 } });
  assert.deepStrictEqual([i.dogru, i.toplam], [3, 3]);
  assert.deepStrictEqual(j(i.isaret), { '1.2': 1 });
  assert.strictEqual(o.sayfa('Sınav Cevapları').veri[1][7], '3 / 3');
  // Geri çevir → yeniden çözülür
  i = o.istek({ action: 'sinavCevapIsle', token: o.yt, id: cv.id, islem: 'geri' });
  assert.strictEqual(i.ok, true);
  assert.strictEqual(o.sayfa('Sınav Cevapları').veri[1][8], 'Geri Çevrildi');
  const l = yeniGiris(o).veri.sinavlar[0];
  assert.deepStrictEqual([l.durum, l.yeniden], ['yeni', true]);
  assert.strictEqual(o.istek({ action: 'sinavGetir', token: o.kt, sinav: 'Deneme Sınavı' }).sinav.sorular.length, 2);
  const r2 = o.istek({ action: 'sinavGonder', token: o.kt, sinav: 'Deneme Sınavı', soruSayisi: 2, cevaplar: [
    { sira: 1, bosluklar: ['âlemlerin', 'mahsustur'] }, { sira: 2, yazi: 'Tanrı tektir' }
  ] });
  assert.strictEqual(r2.ok, true);
  y = o.istek({ action: 'sinavYonetim', token: o.yt, sinav: 'Deneme Sınavı' });
  assert.deepStrictEqual(y.cevaplar.map(x => x.durum + (x.enSon ? '*' : '')), ['bekliyor*', 'geri']);
  assert.deepStrictEqual(j(y.cevaplar[0].sorular[1].o), { t: 'benzer', y: 80 }, '"Tanrı tektir" ≈ "Tanrı evrende tektir"');
  // Gönderdim → Forma Gönderildi
  i = o.istek({ action: 'sinavCevapIsle', token: o.yt, id: y.cevaplar[0].id, islem: 'gonderildi' });
  assert.strictEqual(o.sayfa('Sınav Cevapları').veri[2][8], 'Forma Gönderildi');
  assert.strictEqual(yeniGiris(o).veri.sinavlar[0].durum, 'gonderildi');
  assert.strictEqual(o.istek({ action: 'sinavCevapIsle', token: o.yt, id: 'yok', islem: 'geri' }).hata, 'yok');
  assert.strictEqual(o.istek({ action: 'sinavCevapIsle', token: o.kt, id: cv.id, islem: 'geri' }).hata, 'yetki');
});

test('sınav: önceden doldurulmuş form bağlantısı (ilk 4 soru kişiden, boşluklar "1. … 2. …"); sayı tutmazsa açılmaz', () => {
  const o = hazir();
  sinavHazir(o);
  o.sayfa('Sınav Kişileri').veri[1].splice(1, 4, 'Ayşe Nur', 'Yılmaz', 'Batı', 'Mavi');
  o.istek({ action: 'sinavGonder', token: o.kt, sinav: 'Deneme Sınavı', soruSayisi: 2, cevaplar: [
    { sira: 1, bosluklar: ['Hamd', ''] }, { sira: 2, yazi: 'Tanrı bir & tanedir' }
  ] });
  let y = o.istek({ action: 'sinavYonetim', token: o.yt, sinav: 'Deneme Sınavı' });
  const f = y.cevaplar[0].form;
  assert.strictEqual(f.hata, undefined, JSON.stringify(f));
  const e = JSON.parse(o.sayfa('Sınavlar').veri[1][4]).alanlar.map(a => a.e);
  assert.strictEqual(f.url, 'https://docs.google.com/forms/d/e/' + FORM_ID + '/viewform?usp=pp_url' +
    '&entry.' + e[0] + '=Ay%C5%9Fe+Nur&entry.' + e[1] + '=Y%C4%B1lmaz&entry.' + e[2] + '=Bat%C4%B1&entry.' + e[3] + '=Mavi' +
    '&entry.' + e[4] + '=1.+Hamd+2.+___&entry.' + e[5] + '=Tanr%C4%B1+bir+%26+tanedir');
  assert.deepStrictEqual(j(f.alanlar.map(a => a.d)), ['Ayşe Nur', 'Yılmaz', 'Batı', 'Mavi', '1. Hamd 2. ___', 'Tanrı bir & tanedir']);
  assert.strictEqual(f.uyarilar.length, 1, 'Bölge açılır listede yok');
  assert.ok(/seçeneklerde yok/.test(f.uyarilar[0]), f.uyarilar[0]);
  // Sınava soru eklendi ama formda yok: yeni cevabın bağlantısı açılmaz
  o.istek({ action: 'sinavSoruKaydet', token: o.yt, sinav: 'Deneme Sınavı', tur: 'soru', soru: 'Ek?', kabul: ['x'] });
  o.istek({ action: 'sinavCevapIsle', token: o.yt, id: y.cevaplar[0].id, islem: 'geri' });
  o.istek({ action: 'sinavGonder', token: o.kt, sinav: 'Deneme Sınavı', soruSayisi: 3, cevaplar: [{ sira: 3, yazi: 'x' }] });
  y = o.istek({ action: 'sinavYonetim', token: o.yt, sinav: 'Deneme Sınavı' });
  assert.strictEqual(y.cevaplar[0].form.url, undefined);
  assert.ok(/Formda 6 soru var, 7 olmalı/.test(y.cevaplar[0].form.hata), y.cevaplar[0].form.hata);
  assert.strictEqual(y.cevaplar[1].form.url.length > 100, true, 'eski cevap kendi 2 sorusuyla hâlâ açılır');
  // Çok uzun bağlantı uyarısı
  o.istek({ action: 'sinavCevapIsle', token: o.yt, id: y.cevaplar[0].id, islem: 'geri' });
  o.istek({ action: 'sinavGonder', token: o.kt, sinav: 'Deneme Sınavı', soruSayisi: 3, cevaplar: [{ sira: 2, yazi: 'ğ'.repeat(2999) }] });
  y = o.istek({ action: 'sinavYonetim', token: o.yt, sinav: 'Deneme Sınavı' });
  assert.ok(y.cevaplar[0].form.hata, 'sayı yine tutmuyor');
  const uzun = o.b.formBaglantisi_({ id: 'x', alanlar: [1, 2, 3, 4, 5].map(n => ({ e: String(n), b: 'S' + n })) },
    [{ s: 1, t: 'soru', c: 'ğ'.repeat(1500) }], { isim: 'A', soyad: 'B', bolge: 'C', takim: 'D' });
  assert.ok(uzun.url && /çok uzun/.test(uzun.uyarilar.join(' ')), JSON.stringify(uzun.uyarilar));
});

test('sınav: 🪄 formdaki soruları algılar (kaynak satırı, ayet numarası, "( )" boşluklar, ayet aralığı, farklar) ve hepsini birden yazar', () => {
  const o = hazir();
  const ID = 'ALGILAFORM_0123456789abcdefghij';
  const ADRES = 'https://docs.google.com/forms/d/e/' + ID + '/viewform';
  FORM_SAYFALARI[ADRES] = { kod: 200, metin: SahteGAS.sahteFormHtml(ID, 'Algılama', [
    { baslik: 'İsim' }, { baslik: 'Surname' }, { baslik: 'Bölge' }, { baslik: 'Takım' },
    { baslik: 'Fatiha 1:2, 3', aciklama: '2 Hamd, (                  ) Rabbi Allah\u2019a (              ).', tur: 1 },   // 5: başlık + açıklama
    { baslik: '3 O, (           ) ve Rah\u00eem\'dir.', tur: 1 },                                                     // 6: kaynak önceki sorudan
    { baslik: 'Fatiha 1:1~2', tur: 6 },                                                                            // girişsiz başlık
    { baslik: '1-2 Rahmân ve Rahîm olan (      ) (        ). / Hamd, âlemlerin (     ) Allah\'a mahsustur.', tur: 1 }, // 7: iki ayet, yan yana boşluk
    { baslik: 'Fatiha 1:4', tur: 1 },                                                                              // 8: ezberden yaz
    { baslik: 'Din gününün (      ) olandır.', tur: 0 },                                                           // 9: kaynaksız, fazla kelime
    { baslik: 'Hiçbir ayette olmayan ( ) bambaşka bir cümle burada.', tur: 1 },                                    // 10: bulunamaz
    { baslik: 'Tanrı kaç tanedir?', tur: 0 }                                                                       // 11: serbest soru
  ]) };
  sinavHazir(o, { baglanti: ADRES });
  assert.strictEqual(o.istek({ action: 'sinavFormAlgila', token: o.kt, sinav: 'Deneme Sınavı' }).hata, 'yetki');
  const r = o.istek({ action: 'sinavFormAlgila', token: o.yt, sinav: 'Deneme Sınavı' });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.strictEqual(r.mevcut, 2);
  const q = j(r.sorular);
  assert.deepStrictEqual(q.map(x => x.no + ':' + x.durum + ':' + x.tur + ':' + (x.ayet || '')),
    ['5:iyi:bosluk:2', '6:iyi:bosluk:3', '7:iyi:bosluk:1-2', '8:iyi:soru:4', '9:kontrol:bosluk:4', '10:yok:soru:', '11:kontrol:soru:'], 'girişsiz başlık öğesi soru sayılmaz');
  assert.deepStrictEqual(q[0].cevaplar, ['âlemlerin', 'mahsustur']);
  assert.strictEqual(q[0].baslik, '1. Bölüm · 2. ayet');
  assert.strictEqual(q[0].kaynak, 'Fatiha 1:2, 3', '"Fatiha" adlı başka bir bölüm olsa da "Fatiha 1" → 1. Bölüm');
  assert.deepStrictEqual(q[1].cevaplar, ['Rahmân\'dır']);
  assert.deepStrictEqual(q[2].cevaplar, ['Allah\'ın', 'adıyla', 'Rabbi'], 'yan yana boşluklar: kelime sayısı boşluk sayısı kadar');
  assert.strictEqual(q[2].baslik, '1. Bölüm · 1–2. ayetler');
  assert.strictEqual(q[2].metin, FATIHA[0] + ' / ' + FATIHA[1]);
  assert.strictEqual(q[3].onizleme, '1. Bölüm 4. ayeti ezberden yazın.');
  assert.deepStrictEqual(q[4].cevaplar, ['sahibidir']);
  assert.deepStrictEqual(q[4].farklar, [{ f: 'olandır', t: '' }], 'formda fazla kelime gösterilir');
  assert.ok(/bulunamadı/.test(q[5].uyarilar.join(' ')));
  assert.strictEqual(q[5].soru, 'Hiçbir ayette olmayan ( ) bambaşka bir cümle burada.');
  assert.strictEqual(q[6].soru, 'Tanrı kaç tanedir?');
  assert.ok(!/kabul|tektir/.test(JSON.stringify(o.istek({ action: 'baslangic', token: o.kt }))), 'katılımcıya algılama bilgisi gitmez');

  // Hepsini yaz: eski 2 soru silinir, 7 soru formdaki sırayla
  const yaz = q.map(x => ({ tur: x.tur, bolum: x.bolumAnahtar || '', ayet: x.ayet || '', cevaplama: 'yazarak', metinKontrol: x.tur === 'bosluk' ? x.metin : undefined,
    konumlar: x.konumlar || [], soru: x.soru || '', kabul: x.ayetKabul ? [] : (x.kabul || []) }));
  assert.strictEqual(o.istek({ action: 'sinavSorulariYaz', token: o.kt, sinav: 'Deneme Sınavı', sorular: yaz }).hata, 'yetki');
  let w = o.istek({ action: 'sinavSorulariYaz', token: o.yt, sinav: 'Deneme Sınavı', degistir: true, sorular: yaz });
  assert.deepStrictEqual(j(w), { ok: true, eklenen: 7, silinen: 2 });
  const y = o.istek({ action: 'sinavYonetim', token: o.yt, sinav: 'Deneme Sınavı' });
  assert.deepStrictEqual(y.sorular.map(x => x.sira + ':' + x.tur + ':' + x.baslik), ['1:bosluk:1. Bölüm · 2. ayet', '2:bosluk:1. Bölüm · 3. ayet',
    '3:bosluk:1. Bölüm · 1–2. ayetler', '4:soru:1. Bölüm · 4. ayet', '5:bosluk:1. Bölüm · 4. ayet', '6:soru:', '7:soru:']);
  assert.strictEqual(y.sinav.form.alanlar.length, 4 + 7, 'okunan form E-Tabloya yazılır: eşleşme tablosu uyumlu');
  const ss = o.sayfa('Sınav Soruları').veri;
  assert.deepStrictEqual(ss.slice(1).map(x => x[5] + '|' + x[10]), ['2|âlemlerin | mahsustur', '3|Rahmân\'dır', '1-2|Allah\'ın | adıyla | Rabbi', '4|', '4|sahibidir', '|', '|']);
  // Ayet aralığı: katılımcıya iki ayet alt alta, boşluklar yerinde
  const g = o.istek({ action: 'sinavGetir', token: o.kt, sinav: 'Deneme Sınavı' });
  assert.deepStrictEqual(j(g.sinav.sorular[2].parcalar), ['Rahmân ve Rahîm olan ', null, ' ', null, '. / Hamd, âlemlerin ', null, ' Allah\'a mahsustur.']);
  // Gönderilince forma "1. … 2. …"
  const c = [{ sira: 1, bosluklar: ['âlemlerin', 'mahsustur'] }, { sira: 2, bosluklar: ['Rahmân\'dır'] }, { sira: 3, bosluklar: ['Allah\'ın', 'adıyla', 'Rabbi'] },
    { sira: 4, yazi: FATIHA[3] }, { sira: 5, bosluklar: ['sahibidir'] }, { sira: 6, yazi: 'x' }, { sira: 7, yazi: 'bir' }];
  assert.strictEqual(o.istek({ action: 'sinavGonder', token: o.kt, sinav: 'Deneme Sınavı', soruSayisi: 7, cevaplar: c }).ok, true);
  const y2 = o.istek({ action: 'sinavYonetim', token: o.yt, sinav: 'Deneme Sınavı' });
  const f = y2.cevaplar[0].form;
  assert.ok(f && f.url, JSON.stringify(f));
  assert.deepStrictEqual(j(f.alanlar.slice(4, 7).map(a => a.d)), ['1. âlemlerin 2. mahsustur', '1. Rahmân\'dır', '1. Allah\'ın 2. adıyla 3. Rabbi']);
  assert.strictEqual(y2.cevaplar[0].dogru, 8, '4 boşluk sorusu (7 boşluk) + ezberden yazma doğru');
  // Düzenleyiciden aralıklı soru da kaydedilir
  w = o.istek({ action: 'sinavSoruKaydet', token: o.yt, sinav: 'Deneme Sınavı', satir: y.sorular[2].satir, tur: 'bosluk', cevaplama: 'secerek', bolum: '1', ayet: '1-2',
    metinKontrol: FATIHA[0] + ' / ' + FATIHA[1], konumlar: [[0, 6]] });
  assert.strictEqual(w.ok, true, JSON.stringify(w));
});

test('aralık yazısı', () => {
  const o = ortam();
  assert.strictEqual(o.b.araliklariYaz_(['1', '2', '3', '5', '7', '8', 'a']), '1–3, 5, 7–8, a');
});

console.log(`\n${gecen} test geçti${process.exitCode ? ', HATALAR VAR' : ''}.`);
