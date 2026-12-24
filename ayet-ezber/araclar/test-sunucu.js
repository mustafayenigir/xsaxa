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

function ortam(kod) {
  const g = SahteGAS.kur({
    hmac: (mesaj, anahtar) => Array.from(crypto.createHmac('sha256', anahtar).update(mesaj, 'utf8').digest()).map(b => (b > 127 ? b - 256 : b))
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
  assert.deepStrictEqual(r.sayfalar, ['Ayarlar', 'İçerik', 'Kullanıcılar', 'Yöneticiler', 'Çalışmalar', 'İlerleme']);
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

test('aralık yazısı', () => {
  const o = ortam();
  assert.strictEqual(o.b.araliklariYaz_(['1', '2', '3', '5', '7', '8', 'a']), '1–3, 5, 7–8, a');
});

console.log(`\n${gecen} test geçti${process.exitCode ? ', HATALAR VAR' : ''}.`);
