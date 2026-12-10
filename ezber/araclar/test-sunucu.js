/*
 * Code.gs testleri (Node, ek paket gerekmez):  node ezber/araclar/test-sunucu.js
 * Code.gs sahte bir Apps Script ortamında çalıştırılır; giriş, kaydetme, kontrol, puan ve kayıtlar denenir.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const assert = require('assert');
const SahteGAS = require('./sahte-gas.js');

const KOD = fs.readFileSync(path.join(__dirname, '..', 'apps_script', 'Code.gs'), 'utf8');

function ortam(saat, kod) {
  const g = SahteGAS.kur({
    saat,
    hmac: (mesaj, anahtar) => Array.from(crypto.createHmac('sha256', anahtar).update(mesaj, 'utf8').digest()).map(b => (b > 127 ? b - 256 : b))
  });
  const baglam = vm.createContext(Object.assign({ console, Date, Math, JSON }, g));
  vm.runInContext(kod || KOD, baglam, { filename: 'Code.gs' });
  const istek = govde => JSON.parse(baglam.doPost({ postData: { contents: JSON.stringify(govde) } }).getContent());
  const sayfa = ad => g.depo.sayfalar.find(s => s.ad === ad);
  return { g, b: baglam, istek, sayfa };
}

let gecen = 0;
function test(ad, f) {
  try { f(); gecen++; console.log('  ✓ ' + ad); }
  catch (e) { console.error('  ✗ ' + ad + '\n' + (e.stack || e)); process.exitCode = 1; }
}

console.log('Code.gs testleri');

test('kurulum sayfaları başlıklarıyla oluşturur', () => {
  const o = ortam();
  const r = JSON.parse(o.b.doGet().getContent());
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual(r.sayfalar, ['Kullanıcılar', 'Yöneticiler', 'Metinler', 'Puanlar', 'Kayıtlar']);
  assert.deepStrictEqual(o.sayfa('Metinler').veri[0].slice(0, 3), ['Tarih (ya da set adı)', 'Günün Başlığı', 'Bölüm Başlığı']);
  assert.strictEqual(o.sayfa('Metinler').veri[0][6], 'Tür (Boşluk / Test / Soru)');
});

test('boş "Sayfa1" kullanıcılar sayfası olarak adlandırılır; dolu 2. sayfa sırasıyla kullanılır', () => {
  const o = ortam();
  o.g.depo.sayfalar.push({ ad: 'Sayfa1', veri: [] });
  o.g.depo.sayfalar.push({ ad: 'Sayfa2', veri: [['Yönetici', 'Şifre'], ['patron', '999']] });
  o.b.kurulum();
  assert.strictEqual(o.g.depo.sayfalar[0].ad, 'Kullanıcılar');
  assert.strictEqual(o.g.depo.sayfalar[1].ad, 'Sayfa2');
  const r = o.istek({ action: 'giris', rol: 'yonetici', kullanici: 'PATRON', sifre: '999' });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
});

function hazir(saat) {
  const o = ortam(saat);
  o.b.kurulum();
  o.sayfa('Kullanıcılar').veri.push(['ayse', 1234, 'Ayşe Yılmaz', ''], ['pasifkisi', 'x', '', 'Pasif']);
  o.sayfa('Yöneticiler').veri.push(['yonetici', 'gizli']);
  const y = o.istek({ action: 'giris', rol: 'yonetici', kullanici: 'yonetici', sifre: 'gizli' });
  assert.strictEqual(y.ok, true, JSON.stringify(y));
  const k = o.istek({ action: 'giris', kullanici: 'Ayşe', sifre: '1234' });
  return Object.assign(o, { yt: y.token, giris: k });
}

test('giriş: büyük/küçük harf ve Türkçe karakter esnek kullanıcı adı, sayı şifre, pasif hesap', () => {
  const o = hazir();
  assert.strictEqual(o.giris.ok, true, JSON.stringify(o.giris));
  assert.strictEqual(o.giris.veri.kullanici.ad, 'Ayşe Yılmaz');
  assert.strictEqual(o.istek({ action: 'giris', kullanici: 'ayse', sifre: '12345' }).hata, 'yanlis_giris');
  assert.strictEqual(o.istek({ action: 'giris', kullanici: 'pasifkisi', sifre: 'x' }).hata, 'pasif');
  // katılımcı bilgisiyle yönetici girişi olmaz
  assert.strictEqual(o.istek({ action: 'giris', rol: 'yonetici', kullanici: 'ayse', sifre: '1234' }).hata, 'yanlis_giris');
});

test('çok fazla hatalı girişte hesap geçici olarak kilitlenir', () => {
  const o = hazir();
  for (let i = 0; i < 8; i++) o.istek({ action: 'giris', kullanici: 'ayse', sifre: 'yanlis' });
  assert.strictEqual(o.istek({ action: 'giris', kullanici: 'ayse', sifre: '1234' }).hata, 'kilitli');
});

test('oturum anahtarı: değiştirilirse ve şifre değişince geçersiz olur; katılımcı yönetici işlemi yapamaz', () => {
  const o = hazir();
  const t = o.giris.token;
  assert.strictEqual(o.istek({ action: 'baslangic', token: t }).ok, true);
  assert.strictEqual(o.istek({ action: 'baslangic', token: t.replace('katilimci', 'yonetici') }).hata, 'oturum');
  assert.strictEqual(o.istek({ action: 'yonetimVeri', token: t }).hata, 'yetki');
  o.sayfa('Kullanıcılar').veri[1][1] = 'yeni';
  assert.strictEqual(o.istek({ action: 'baslangic', token: t }).hata, 'oturum');
});

const METIN = "Türkiye Cumhuriyeti 29 Ekim 1923'te ilan edildi. Başkent Ankara'dır; Ankara 1923'ten beri başkenttir.";
function konum(metin, parca, kacinci) {
  let i = -1;
  for (let k = 0; k <= (kacinci || 0); k++) i = metin.indexOf(parca, i + 1);
  return [i, i + parca.length];
}

test('yönetici boşluklu metin kaydeder; E-Tabloya A–J yazılır (tarih başta), ikinci "Ankara" doğru konumda kalır', () => {
  const o = hazir();
  const r = o.istek({
    action: 'metinKaydet', token: o.yt,
    metin: {
      tur: 'bosluk', tarih: '2026-12-08', gunBasligi: 'Cumhuriyet günü', bolum: '1. Boşluk Doldurma', puan: 10, metin: METIN,
      konumlar: [konum(METIN, '1923'), konum(METIN, 'Ankara', 1), konum(METIN, 'Cumhuriyeti')]
    }
  });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  const satir = o.sayfa('Metinler').veri[1];
  assert.strictEqual(satir[0], '08.12.2026');
  assert.strictEqual(satir[1], 'Cumhuriyet günü');
  assert.strictEqual(satir[2], '1. Boşluk Doldurma');
  assert.strictEqual(satir[3], METIN);
  assert.strictEqual(satir[4], 'Cumhuriyeti | 1923 | Ankara');
  assert.strictEqual(satir[5], 10);
  assert.strictEqual(satir[6], 'Boşluk');
  assert.deepStrictEqual(JSON.parse(satir[7])[2], konum(METIN, 'Ankara', 1));
  assert.ok(/^m[0-9a-f]{10}$/.test(satir[8]));
  assert.ok(satir[9] instanceof Date);
  assert.deepStrictEqual(r.metin.cevaplar, ['Cumhuriyeti', '1923', 'Ankara']);
  assert.strictEqual(r.metin.gun, '2026-12-08');
  assert.strictEqual(r.metin.gunYazi, '08.12.2026');
  assert.strictEqual(r.metin.gunBasligi, 'Cumhuriyet günü');
  // bölüm boşsa türe göre varsayılan
  const s2 = o.istek({ action: 'metinKaydet', token: o.yt, metin: { tur: 'test', tarih: '08.12.2026', metin: 'Başkent?', siklar: ['İzmir', 'Ankara'], dogru: 1 } });
  assert.strictEqual(s2.metin.bolum, '2. Test');
  assert.strictEqual(o.sayfa('Metinler').veri[2][6], 'Test');
  const s3 = o.istek({ action: 'metinKaydet', token: o.yt, metin: { tur: 'soru', tarih: '08.12.2026', metin: 'S?', cevap: 'C' } });
  assert.strictEqual(s3.metin.bolum, '3. Soru-Cevap');
});

test('formül gibi görünen metin hücreye kesme işaretiyle yazılır', () => {
  const o = hazir();
  const metin = '=HYPERLINK("x") ve 0123 kodu';
  // sahte ortam kesme işaretini kaldırır; gerçek E-Tablo da öyle yapar. Burada çağrının yazi_ kullandığını denetleriz:
  const yazilan = [];
  const asil = o.g.SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Metinler');
  const ekle = Object.getPrototypeOf(asil).appendRow;
  Object.getPrototypeOf(asil).appendRow = function (s) { yazilan.push(s); return ekle.call(this, s); };
  const r = o.istek({ action: 'metinKaydet', token: o.yt, metin: { tur: 'bosluk', tarih: '2026-12-08', gunBasligi: '=1+1', bolum: 'F', metin, konumlar: [konum(metin, '0123')] } });
  Object.getPrototypeOf(asil).appendRow = ekle;
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.strictEqual(yazilan[0][0], "'08.12.2026", 'tarih yazı olarak kalır, E-Tablo çevirmez');
  assert.strictEqual(yazilan[0][1], "'=1+1");
  assert.strictEqual(yazilan[0][3], "'" + metin);
  assert.strictEqual(yazilan[0][4], "'0123");
});

test('elle eklenen satırlar (A–F): tarih/bölüm üst satırdan gelir, günün başlığı yayılır, tür kendiliğinden bulunur', () => {
  const o = hazir();
  const v = o.sayfa('Metinler').veri;
  v.push(['08.12.2026', '', '1. Boşluk Doldurma', 'Kediler ve köpekler evde yaşar ve oynar.', 'köpekler | ve', 3]);
  v.push(['', 'Pazartesi tekrarı', '', "Türkiye'nin başkenti neresidir?", 'Ankara | ankara şehri', '']);
  v.push(['', '', '2. Test', 'Bitkiler besinini nasıl üretir?', 'Solunum | *Fotosentez | Terleme', 4]);
  v.push(['', '', '', 'Önceki sürümden kalan paragraf.', 'Eski başlık', 4, 'Başlıklandırma']);
  v.push([new Date(2026, 11, 9, 12), 'Salı', '', 'Cevapsız soru?', '', 5]);
  v.push(['', '', '', 'x y z', 'y', 2]);
  v.push(['1. Hafta', '', '', 'a b c', 'b', '']);
  v.push(['31.02.2026', '', '', 'q', 'r', '']);
  const r = o.istek({ action: 'baslangic', token: o.giris.token });
  const m = r.metinler;
  assert.strictEqual(m.length, 7, 'cevapsız satır katılımcıya gösterilmez');
  assert.deepStrictEqual(m.map(x => x.gun), ['2026-12-08', '2026-12-08', '2026-12-08', '2026-12-08', '2026-12-09', m[5].gun, m[6].gun]);
  assert.deepStrictEqual(m.map(x => x.tur), ['bosluk', 'soru', 'test', 'soru', 'bosluk', 'bosluk', 'soru']);
  assert.deepStrictEqual(m.slice(0, 5).map(x => x.bolum), ['1. Boşluk Doldurma', '1. Boşluk Doldurma', '2. Test', '2. Test', '1. Boşluk Doldurma']);
  assert.deepStrictEqual(m.slice(0, 5).map(x => x.gunBasligi), ['Pazartesi tekrarı', 'Pazartesi tekrarı', 'Pazartesi tekrarı', 'Pazartesi tekrarı', 'Salı']);
  assert.deepStrictEqual(m[0].konumlar, [[11, 19], [31, 33]]); // ikinci "ve" köpeklerden sonraki tam kelime
  assert.strictEqual(m[1].cevap, 'Ankara');
  assert.strictEqual(m[1].puan, 5, 'boş puan varsayılan olur');
  assert.deepStrictEqual(m[2].siklar, ['Solunum', 'Fotosentez', 'Terleme']);
  assert.strictEqual(m[2].dogruSik, 1);
  assert.strictEqual(m[3].cevap, 'Eski başlık', 'eski başlıklandırma satırı soru-cevap olur');
  assert.strictEqual(m[4].gunYazi, '09.12.2026', 'E-Tablo tarihi de okunur');
  assert.ok(/^e[0-9a-f]{10}$/.test(m[5].gun) && m[5].gunYazi === '1. Hafta', 'tarih olmayan yazı gün adı olur');
  assert.ok(m[6].gun !== m[5].gun && m[6].gunYazi === '31.02.2026', 'geçersiz tarih yazı olarak kalır');
  assert.ok(m[0].id && m[0].id === o.istek({ action: 'baslangic', token: o.giris.token }).metinler[0].id, 'kimlik kararlı');
});

test('eski düzendeki "Metinler" sayfası yeni düzene geçirilir (başa Tarih ve Günün Başlığı eklenir)', () => {
  const o = ortam();
  const eklenme = new Date(2025, 0, 2);
  o.g.depo.sayfalar.push({ ad: 'Kullanıcılar', veri: [['Kullanıcı', 'Şifre'], ['ayse', '1']] });
  o.g.depo.sayfalar.push({ ad: 'Yöneticiler', veri: [['Yönetici', 'Şifre'], ['y', '1']] });
  o.g.depo.sayfalar.push({
    ad: 'Metinler', veri: [
      ['Başlık', 'Metin / Soru', 'Boşluklar / Cevap', 'Puan (boşluk ya da soru başına)', 'Tür (Boşluk / Soru)', 'Konumlar (otomatik)', 'Kimlik (otomatik)', 'Eklenme'],
      ['Cumhuriyet', METIN, '1923', 10, 'Boşluk', '', 'mabc', eklenme],
      ['Elle', 'Başkent?', 'Ankara', 3]
    ]
  });
  const t = o.istek({ action: 'giris', kullanici: 'ayse', sifre: '1' });
  assert.strictEqual(t.ok, true, JSON.stringify(t));
  const v = o.sayfa('Metinler').veri;
  assert.strictEqual(v[0][0], 'Tarih (ya da set adı)');
  assert.strictEqual(v[0][9], 'Eklenme');
  assert.deepStrictEqual(v[1].slice(0, 5), ['', '', 'Cumhuriyet', METIN, '1923']);
  assert.strictEqual(v[1][9], eklenme);
  const m = t.veri.metinler;
  assert.strictEqual(m.length, 2);
  assert.strictEqual(m[0].id, 'mabc', 'kimlik korunur, ilerleme kaybolmaz');
  assert.strictEqual(m[0].bolum, 'Cumhuriyet');
  assert.strictEqual(m[0].gun, '');
  assert.strictEqual(m[1].tur, 'soru');
  // ikinci kez geçirilmez
  o.istek({ action: 'baslangic', token: t.token });
  assert.strictEqual(o.sayfa('Metinler').veri[0][0], 'Tarih (ya da set adı)');
  assert.strictEqual(o.sayfa('Metinler').veri[0][2], 'Bölüm Başlığı');

  // Kendi başlıklarıyla eski düzen ("Paragraf başlığı | Ham metin | Boşluklar | Puan") de geçirilir
  const o2 = ortam();
  o2.g.depo.sayfalar.push({ ad: 'Sayfa1', veri: [['K', 'Ş'], ['a', '1']] }, { ad: 'Sayfa2', veri: [['Y', 'Ş']] },
    { ad: 'Sayfa3', veri: [['Paragraf başlığı', 'Ham metin', 'Boşluklar', 'Puan'], ['P', 'a b c', 'b', 2]] });
  const t2 = o2.istek({ action: 'giris', kullanici: 'a', sifre: '1' });
  assert.strictEqual(t2.veri.metinler[0].bolum, 'P');
  assert.deepStrictEqual(t2.veri.metinler[0].cevaplar, ['b']);
});

test('günün başlığı değişince o tarihli diğer satırlarda da güncellenir', () => {
  const o = hazir();
  const kaydet = (gunBasligi, tarih) => o.istek({ action: 'metinKaydet', token: o.yt, metin: { tur: 'soru', tarih, gunBasligi, metin: 'S?', cevap: 'C' } });
  kaydet('Eski başlık', '2026-12-08');
  kaydet('', '2026-12-08');
  kaydet('Başka gün', '2026-12-09');
  kaydet('Yeni başlık', '08.12.2026');
  const v = o.sayfa('Metinler').veri;
  assert.deepStrictEqual(v.slice(1).map(r => r[1]), ['Yeni başlık', '', 'Başka gün', 'Yeni başlık']);
  const m = o.istek({ action: 'baslangic', token: o.giris.token }).metinler;
  assert.deepStrictEqual(m.map(x => x.gunBasligi), ['Yeni başlık', 'Yeni başlık', 'Başka gün', 'Yeni başlık']);
});

test('kontrol: doğru/yanlış, ipucu yarım puan, sürükle yarım puan, seri çarpanı katlanır', () => {
  let simdi = Date.UTC(2026, 0, 1);
  const o = hazir(() => simdi);
  const RealNow = Date.now;
  Date.now = () => simdi;
  try {
    const kaydet = (baslik, metin, parcalar, puan) => o.istek({
      action: 'metinKaydet', token: o.yt,
      metin: { tur: 'bosluk', tarih: '01.01.2026', baslik, puan, metin, konumlar: parcalar.map(p => konum(metin, p)) }
    }).metin.id;
    const a = kaydet('A', 'Bir iki üç dört.', ['iki', 'dört'], 10);
    const b = kaydet('B', 'Kırmızı mavi yeşil.', ['mavi'], 10);
    const c = kaydet('C', 'Elma armut kiraz.', ['armut'], 10);
    const t = o.giris.token;

    // 1) bir yanlış: yalnız doğru boşluk puanlanır, seri 0
    let r = o.istek({ action: 'kontrol', token: t, id: a, mod: 'yazma', cevaplar: ['İKİ.', 'beş'], sure: 12 });
    assert.deepStrictEqual(r.sonuclar, [true, false]);
    assert.strictEqual(r.kazanilan, 10);
    assert.strictEqual(r.profil.seri, 0);

    // 2) aynı metin hemen tam doğru (ipuçlu): yalnızca önceki en iyiyi geçen kısım: 10 + 5 = 15 - 10 = 5
    r = o.istek({ action: 'kontrol', token: t, id: a, mod: 'yazma', cevaplar: ['iki', 'dört'], ipuclari: [1] });
    assert.strictEqual(r.tam, true);
    assert.strictEqual(r.kazanilan, 5);
    assert.ok(r.bilgi);
    assert.strictEqual(r.profil.seri, 1);

    // 3) başka metin tam doğru: seri 1 → çarpan 1.25
    r = o.istek({ action: 'kontrol', token: t, id: b, mod: 'yazma', cevaplar: ['Mavi'] });
    assert.strictEqual(r.seriCarpani, 1.25);
    assert.strictEqual(r.kazanilan, 13); // 10 × 1.25 = 12.5 → 13
    assert.strictEqual(r.profil.seri, 2);

    // 4) sürükle-bırak: yarım puan × 1.5
    r = o.istek({ action: 'kontrol', token: t, id: c, mod: 'surukle', cevaplar: ['armut'] });
    assert.strictEqual(r.kazanilan, 8); // 10 × 0.5 × 1.5 = 7.5 → 8
    assert.strictEqual(r.profil.seri, 3);
    assert.strictEqual(r.profil.toplam, 10 + 5 + 13 + 8);

    // 5) aynı metni 12 saat içinde yine tam çözmek: ek puan yok, seri artmaz
    r = o.istek({ action: 'kontrol', token: t, id: b, mod: 'yazma', cevaplar: ['mavi'] });
    assert.strictEqual(r.kazanilan, 0);
    assert.strictEqual(r.profil.seri, 3);

    // 6) 13 saat sonra yeniden tam puan (seri 3 → ×1.75)
    simdi += 13 * 3600000;
    r = o.istek({ action: 'kontrol', token: t, id: b, mod: 'yazma', cevaplar: ['mavi'] });
    assert.strictEqual(r.kazanilan, 18); // 10 × 1.75 = 17.5 → 18
    assert.strictEqual(r.profil.enIyiSeri, 4);

    // 7) yanlış seri bozar
    r = o.istek({ action: 'kontrol', token: t, id: c, mod: 'yazma', cevaplar: ['kiraz'] });
    assert.strictEqual(r.kazanilan, 0);
    assert.strictEqual(r.profil.seri, 0);

    // Puanlar ve Kayıtlar sayfaları
    const puan = o.sayfa('Puanlar').veri[1];
    assert.strictEqual(puan[0], 'ayse');
    assert.strictEqual(puan[1], 'Ayşe Yılmaz');
    assert.strictEqual(puan[2], 10 + 5 + 13 + 8 + 0 + 18 + 0);
    assert.strictEqual(puan[3], 7);
    const kayitlar = o.sayfa('Kayıtlar').veri;
    assert.strictEqual(kayitlar.length, 8);
    assert.ok(kayitlar[1][0] instanceof Date);
    assert.strictEqual(kayitlar[1][3], '01.01.2026 · A · Bir iki üç dört.');
    assert.strictEqual(kayitlar[1][5], 'Yazarak');
    assert.strictEqual(kayitlar[1][11], 12);
    assert.strictEqual(kayitlar[1][13], '✓ İKİ. | ✗ beş → dört');
    assert.strictEqual(kayitlar[4][5], 'Sürükle-Bırak');
    assert.strictEqual(kayitlar[4][10], '×0.75');

    // profil ve liderlik
    const p = o.istek({ action: 'profil', token: t });
    assert.strictEqual(p.gecmis.length, 7);
    assert.strictEqual(p.gecmis[0].baslik, '01.01.2026 · C · Elma armut kiraz.');
    assert.strictEqual(p.sira, 1);
    const l = o.istek({ action: 'liderlik', token: t });
    assert.strictEqual(l.liste[0].ad, 'Ayşe Yılmaz');
    assert.strictEqual(l.liste[0].ben, true);
    assert.strictEqual(l.liste[0].kullanici, undefined, 'kullanıcı adları diğer katılımcılara gösterilmez');
    const yv = o.istek({ action: 'yonetimVeri', token: o.yt });
    assert.strictEqual(yv.kayitlar.length, 7);
    assert.strictEqual(yv.puanlar[0].kullanici, 'ayse');
  } finally {
    Date.now = RealNow;
  }
});

test('soru: alternatif cevap kabul edilir; sürüklemede kelime sırası puanlanır', () => {
  const o = hazir();
  const id = o.istek({ action: 'metinKaydet', token: o.yt, metin: { tarih: '2026-01-05', tur: 'soru', baslik: 'S', metin: 'İlk Meclis nerede açıldı?', cevap: 'Ankara Hacı Bayram | Ankara', puan: 9 } }).metin.id;
  const t = o.giris.token;
  let r = o.istek({ action: 'kontrol', token: t, id, mod: 'yazma', cevaplar: ['ankara'] });
  assert.strictEqual(r.tam, true);
  assert.strictEqual(r.kazanilan, 9);
  r = o.istek({ action: 'kontrol', token: t, id, mod: 'surukle', cevaplar: ['Ankara', 'Bayram', 'Hacı'] });
  assert.deepStrictEqual(r.sonuclar, [true, false, false]);
  assert.deepStrictEqual(r.dogruCevaplar, ['Ankara', 'Hacı', 'Bayram']);
});

test('test (çoktan seçmeli): şıklar E sütununa yazılır, doğru şık puanlanır, 12 saatte yalnız ilk deneme puan alır', () => {
  let simdi = Date.UTC(2026, 11, 8);
  const o = hazir(() => simdi);
  const RealNow = Date.now;
  Date.now = () => simdi;
  try {
    const r0 = o.istek({ action: 'metinKaydet', token: o.yt, metin: { tur: 'test', tarih: '2026-12-08', metin: 'Türkiye\'nin başkenti?', siklar: ['İstanbul', ' Ankara ', '', 'İzmir'], dogru: 1, puan: 8 } });
    assert.strictEqual(r0.ok, true, JSON.stringify(r0));
    const v = o.sayfa('Metinler').veri;
    assert.deepStrictEqual([...v[1].slice(2, 7)], ['2. Test', "Türkiye'nin başkenti?", 'İstanbul | *Ankara | İzmir', 8, 'Test']);
    assert.deepStrictEqual([...r0.metin.siklar], ['İstanbul', 'Ankara', 'İzmir']);
    assert.strictEqual(r0.metin.dogruSik, 1);
    const id = r0.metin.id;
    // eksik ya da hatalı şıklar
    const hata = x => o.istek({ action: 'metinKaydet', token: o.yt, metin: Object.assign({ tarih: '2026-01-05', tur: 'test', metin: 'S?' }, x) });
    assert.strictEqual(hata({ siklar: ['A'], dogru: 0 }).mesaj, 'En az iki şık yazın.');
    assert.strictEqual(hata({ tarih: '  ', siklar: ['A', 'B'], dogru: 0 }).mesaj, 'Tarih ya da set adı yazın.', 'A sütunu boş kalmaz (üst satırın tarihini almasın)');
    assert.strictEqual(hata({ siklar: ['A', 'B'] }).mesaj, 'Doğru şıkkı işaretleyin.');
    assert.strictEqual(hata({ siklar: ['A', 'B|C'], dogru: 0 }).hata, 'eksik');

    const t = o.giris.token;
    // ilk deneme yanlış: puan yok, seri sıfır, Kayıtlar'a seçilen şık yazılır; sürükle modu ×0,5 uygulanmaz
    let r = o.istek({ action: 'kontrol', token: t, id, mod: 'surukle', cevaplar: ['2'] });
    assert.deepStrictEqual(r.sonuclar, [false]);
    assert.deepStrictEqual(r.dogruCevaplar, ['B) Ankara']);
    assert.strictEqual(r.kazanilan, 0);
    assert.strictEqual(r.modCarpani, 1);
    const k = o.sayfa('Kayıtlar').veri[1];
    assert.strictEqual(k[5], 'Test');
    assert.strictEqual(k[13], '✗ C) İzmir → B) Ankara');
    // aynı 12 saat içinde doğru şık: şık denenerek puan toplanamaz
    r = o.istek({ action: 'kontrol', token: t, id, mod: 'yazma', cevaplar: ['1'] });
    assert.strictEqual(r.tam, true);
    assert.strictEqual(r.kazanilan, 0);
    assert.ok(/ilk denemeye/.test(r.bilgi), r.bilgi);
    assert.strictEqual(r.profil.seri, 0, 'tekrar denemesi seriyi büyütmez');
    // 13 saat sonra: tam puan; yarı yarıya ipucu yarım puan
    simdi += 13 * 3600000;
    r = o.istek({ action: 'kontrol', token: t, id, mod: 'yazma', cevaplar: ['1'], ipuclari: [0] });
    assert.strictEqual(r.kazanilan, 4);
    assert.strictEqual(r.profil.seri, 1);
    assert.strictEqual(o.istek({ action: 'kontrol', token: t, id, mod: 'yazma', cevaplar: [''] }).sonuclar[0], false, 'boş seçim yanlış');

    // toplu test
    const tp = o.istek({
      action: 'topluKaydet', token: o.yt, tur: 'test', tarih: 'Genel Kültür', bolum: '1. Test', puan: 3, sorular: [
        { soru: 'S1?', siklar: ['a', 'b', 'c'], dogru: 2 }, { soru: 'S2?', siklar: ['x', 'y'], dogru: 0 }, { soru: 'S3?', siklar: ['tek'], dogru: 0 }
      ]
    });
    assert.strictEqual(tp.eklenen, 2);
    assert.deepStrictEqual(v[2].slice(0, 7), ['Genel Kültür', '', '1. Test', 'S1?', 'a | b | *c', 3, 'Test']);
    const m = o.istek({ action: 'baslangic', token: t }).metinler.filter(x => x.gunYazi === 'Genel Kültür');
    assert.strictEqual(m.length, 2);
    assert.ok(/^e/.test(m[0].gun), 'tarih yerine ad: takvimden bağımsız set');
  } finally {
    Date.now = RealNow;
  }
});

test('elle yazılan test satırları: "B) Ankara" gibi harfler atılır; yıldızsız test uyarı verir ve gösterilmez', () => {
  const o = hazir();
  const v = o.sayfa('Metinler').veri;
  v.push(['08.12.2026', '', '', 'Başkent?', 'A) İstanbul | *B) Ankara | C) İzmir', 5, 'Test']);
  v.push(['', '', '', 'Yıldızsız?', 'x | y', 5, 'Test']);
  v.push(['', '', '', 'İki yıldız?', '*x | *y', 5, '']);
  const y = o.istek({ action: 'yonetimVeri', token: o.yt }).metinler;
  assert.deepStrictEqual(y[0].siklar, ['İstanbul', 'Ankara', 'İzmir']);
  assert.ok(/Doğru şık işaretli değil/.test(y[1].uyarilar[0]));
  assert.strictEqual(y[2].tur, 'test');
  assert.strictEqual(y[2].dogruSik, 0);
  assert.ok(/Birden fazla/.test(y[2].uyarilar[0]));
  const m = o.istek({ action: 'baslangic', token: o.giris.token }).metinler;
  assert.deepStrictEqual(m.map(x => x.metin), ['Başkent?', 'İki yıldız?']);
});

test('kelimenin bir parçası boşluk olabilir: "helikopterler" içinde "helikopter"', () => {
  const o = hazir();
  const metin = 'Helikopterler havada asılı kalabilir.';
  const r = o.istek({ action: 'metinKaydet', token: o.yt, metin: { tur: 'bosluk', tarih: '2026-12-08', metin, konumlar: [[0, 10]] } });
  assert.deepStrictEqual(r.metin.cevaplar, ['Helikopter']);
  assert.strictEqual(o.sayfa('Metinler').veri[1][4], 'Helikopter');
  // elle yazılan satırda da kelime içinde bulunur
  o.sayfa('Metinler').veri.push(['08.12.2026', '', '', 'Uçaklar ve helikopterler uçar.', 'helikopter', 2]);
  const m = o.istek({ action: 'baslangic', token: o.giris.token }).metinler;
  assert.deepStrictEqual(m[1].konumlar, [[11, 21]]);
  const k = o.istek({ action: 'kontrol', token: o.giris.token, id: m[1].id, mod: 'yazma', cevaplar: ['Helikopter'] });
  assert.strictEqual(k.tam, true);
});

test('önceki sürümün başlık satırı ("… Başlıklandırma") yeni adlarla yazılır, veriler değişmez', () => {
  const o = ortam();
  o.g.depo.sayfalar.push({ ad: 'Kullanıcılar', veri: [['Kullanıcı', 'Şifre'], ['ayse', '1']] });
  o.g.depo.sayfalar.push({ ad: 'Yöneticiler', veri: [['Yönetici', 'Şifre']] });
  const eski = ['Tarih', 'Günün Başlığı', 'Bölüm Başlığı', 'Metin / Soru / Paragraf', 'Boşluklar / Cevap / Paragrafın Başlığı',
    'Puan (boşluk ya da soru başına)', 'Tür (Boşluk / Soru / Başlıklandırma)', 'Konumlar (otomatik)', 'Kimlik (otomatik)', 'Eklenme'];
  const satir = ['08.12.2026', 'G', '2. Başlıklandırma', 'Paragraf', 'Başlık', 5, 'Başlıklandırma', '', 'mxyz', ''];
  o.g.depo.sayfalar.push({ ad: 'Metinler', veri: [eski, satir.slice()] });
  const t = o.istek({ action: 'giris', kullanici: 'ayse', sifre: '1' });
  const v = o.sayfa('Metinler').veri;
  assert.strictEqual(v[0][6], 'Tür (Boşluk / Test / Soru)');
  assert.deepStrictEqual(v[1], satir);
  assert.strictEqual(t.veri.metinler[0].tur, 'soru');
  assert.strictEqual(t.veri.metinler[0].id, 'mxyz');
});

test('günün tamamı tek istekte kontrol edilir: seri sırayla işler, Puanlar bir kez yazılır', () => {
  let simdi = Date.UTC(2026, 11, 8);
  const o = hazir(() => simdi);
  const RealNow = Date.now;
  Date.now = () => simdi;
  try {
    const kaydet = (metin, parca) => o.istek({ action: 'metinKaydet', token: o.yt, metin: { tur: 'bosluk', tarih: '2026-12-08', metin, konumlar: [konum(metin, parca)], puan: 10 } }).metin.id;
    const a = kaydet('bir iki', 'iki'), b = kaydet('üç dört', 'dört'), c = kaydet('beş altı', 'altı');
    const r = o.istek({
      action: 'kontrol', token: o.giris.token, parcalar: [
        { id: a, mod: 'yazma', cevaplar: ['iki'], sure: 5 },
        { id: b, mod: 'yazma', cevaplar: ['dört'] },
        { id: 'yok', mod: 'yazma', cevaplar: ['x'] },
        { id: c, mod: 'surukle', cevaplar: ['altı'] }
      ]
    });
    assert.strictEqual(r.ok, true, JSON.stringify(r));
    assert.deepStrictEqual(r.parcalar.map(x => x.ok), [true, true, false, true]);
    assert.deepStrictEqual(r.parcalar.map(x => x.kazanilan), [10, 13, undefined, 8]); // ×1, ×1.25, (yok), 10×0.5×1.5
    assert.strictEqual(r.kazanilan, 31);
    assert.strictEqual(r.profil.toplam, 31);
    assert.strictEqual(r.profil.seri, 3);
    assert.strictEqual(r.parcalar[2].hata, 'bulunamadi');
    assert.strictEqual(o.sayfa('Puanlar').veri.length, 2);
    const k = o.sayfa('Kayıtlar').veri;
    assert.strictEqual(k.length, 4);
    assert.deepStrictEqual(k.slice(1).map(x => x[4]), [a, b, c]);
    assert.strictEqual(k[3][12], 31);
    const b2 = o.istek({ action: 'baslangic', token: o.giris.token });
    assert.deepStrictEqual(Object.keys(b2.profil.ilerleme).sort(), [a, b, c].sort());
    // yönetici denemesi toplu olarak da kaydedilmez
    const y = o.istek({ action: 'kontrol', token: o.yt, parcalar: [{ id: a, mod: 'yazma', cevaplar: ['iki'] }] });
    assert.strictEqual(y.kaydedildi, false);
    assert.strictEqual(o.sayfa('Kayıtlar').veri.length, 4);
    assert.strictEqual(o.istek({ action: 'kontrol', token: o.giris.token, parcalar: [] }).hata, 'eksik');
  } finally {
    Date.now = RealNow;
  }
});

test('yönetici: düzenleme kimliği korur, toplu soru ekler, siler; yönetici denemesi kaydedilmez', () => {
  const o = hazir();
  const m = o.istek({ action: 'metinKaydet', token: o.yt, metin: { tarih: 'Set X', tur: 'bosluk', baslik: 'X', metin: 'a b c', konumlar: [[2, 3]] } }).metin;
  const d = o.istek({ action: 'metinKaydet', token: o.yt, metin: { id: m.id, tarih: 'Set X', tur: 'bosluk', baslik: 'X2', metin: 'a b c d', konumlar: [[0, 1], [6, 7]], puan: 4 } });
  assert.strictEqual(d.metin.id, m.id);
  assert.deepStrictEqual(d.metin.cevaplar, ['a', 'd']);
  assert.strictEqual(o.sayfa('Metinler').veri.length, 2);
  const tp = o.istek({ action: 'topluKaydet', token: o.yt, tarih: '2026-12-08', gunBasligi: 'Gün', bolum: '3. Sorular', puan: 2, sorular: [{ soru: 'S1?', cevap: 'C1' }, { soru: 'S2?', cevap: 'C2' }, { soru: '', cevap: 'x' }] });
  assert.strictEqual(tp.eklenen, 2);
  assert.strictEqual(o.sayfa('Metinler').veri.length, 4);
  assert.deepStrictEqual(o.sayfa('Metinler').veri[3].slice(0, 7), ['08.12.2026', 'Gün', '3. Sorular', 'S2?', 'C2', 2, 'Soru']);
  const den = o.istek({ action: 'kontrol', token: o.yt, id: m.id, mod: 'yazma', cevaplar: ['a', 'd'] });
  assert.strictEqual(den.kaydedildi, false);
  assert.strictEqual(o.sayfa('Kayıtlar').veri.length, 1);
  assert.strictEqual(o.istek({ action: 'metinSil', token: o.yt, id: m.id }).ok, true);
  assert.strictEqual(o.sayfa('Metinler').veri.length, 3);
  assert.strictEqual(o.istek({ action: 'metinSil', token: o.yt, id: m.id }).hata, 'bulunamadi');
});

test('konum düzeltme: çakışan, ters, kenar boşluklu konumlar temizlenir', () => {
  const o = hazir();
  assert.strictEqual(JSON.stringify(o.b.konumDuzelt_([[4, 9], [0, 3], [2, 5], [10, 10], [' 10', '13']], 'abc  def  ghi')), '[[0,3],[5,8],[10,13]]');
});

test('cevap karşılaştırma kuralları', () => {
  const o = hazir();
  const e = o.b.esitCevap_;
  assert.ok(e('istanbul', 'İstanbul'));
  assert.ok(e('ISPARTA', 'Isparta'));
  assert.ok(e('  Ankara.  ', 'Ankara'));
  assert.ok(e("Ankara'dır", 'Ankaradır'));
  assert.ok(!e('sehir', 'şehir'));
  assert.ok(!e('', 'x'));
  assert.ok(e('?', '?'));
  assert.ok(!e('', '?'));
});

test('hesap oluştur: katılımcı kendi hesabını açar, satır Kullanıcılar sayfasına yazılır, hemen giriş yapılmış olur', () => {
  const o = hazir();
  const r = o.istek({ action: 'kayitOl', kullanici: 'zeynep.k', sifre: '0042', ad: 'Zeynep Kara' });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.ok(r.token);
  assert.strictEqual(r.veri.kullanici.rol, 'katilimci');
  assert.strictEqual(r.veri.kullanici.ad, 'Zeynep Kara');
  const sh = o.sayfa('Kullanıcılar');
  assert.strictEqual(sh.veri[0][4], 'Kayıt Tarihi');
  const satir = sh.veri[sh.veri.length - 1];
  assert.deepStrictEqual(satir.slice(0, 4), ['zeynep.k', '0042', 'Zeynep Kara', 'Aktif']);
  assert.ok(/^\d\d\.\d\d\.\d{4} \d\d:\d\d$/.test(satir[4]), satir[4]);
  // Sonradan normal girişle de girer; anahtarı geçerlidir
  assert.strictEqual(o.istek({ action: 'giris', kullanici: 'Zeynep.K', sifre: '0042' }).ok, true);
  assert.strictEqual(o.istek({ action: 'baslangic', token: r.token }).ok, true);
});

test('hesap oluştur: alınmış ad, yönetici adı, ayrılmış ad ve geçersiz alanlar reddedilir; yönetici hesabı açılamaz', () => {
  const o = hazir();
  const k = g => o.istek(Object.assign({ action: 'kayitOl', kullanici: 'yeni1', sifre: '1234', ad: 'Yeni Kişi' }, g));
  assert.strictEqual(k({ kullanici: 'AYŞE' }).hata, 'alinmis');
  assert.strictEqual(k({ kullanici: 'pasifkisi' }).hata, 'alinmis');
  assert.strictEqual(k({ kullanici: 'yonetici' }).hata, 'alinmis');
  assert.strictEqual(k({ kullanici: 'Admin' }).hata, 'alinmis');
  assert.strictEqual(k({ kullanici: 'ab' }).hata, 'gecersiz');
  assert.strictEqual(k({ kullanici: 'ali veli' }).hata, 'gecersiz');
  assert.strictEqual(k({ sifre: '12' }).hata, 'gecersiz');
  assert.strictEqual(k({ ad: '' }).hata, 'eksik');
  assert.strictEqual(k({ ad: '=HYPERLINK("x")' }).hata, 'gecersiz');
  // rol: yonetici gönderilse bile yalnız katılımcı açılır; Yöneticiler sayfasına dokunulmaz
  const yon = o.sayfa('Yöneticiler').veri.length;
  const r = k({ kullanici: 'sinsi', rol: 'yonetici' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.veri.kullanici.rol, 'katilimci');
  assert.strictEqual(o.sayfa('Yöneticiler').veri.length, yon);
  assert.strictEqual(o.istek({ action: 'giris', rol: 'yonetici', kullanici: 'sinsi', sifre: '1234' }).hata, 'yanlis_giris');
  assert.strictEqual(o.istek({ action: 'yonetimVeri', token: r.token }).hata, 'yetki');
  // Aynı ad ikinci kez alınamaz
  assert.strictEqual(k({ kullanici: 'Sinsi' }).hata, 'alinmis');
  // Silinmiş hesabın puanları yeni gelene geçmesin: Puanlar'daki ad da alınmış sayılır
  o.sayfa('Puanlar').veri.push(['eskiuye', 'Eski Üye', 120]);
  assert.strictEqual(k({ kullanici: 'EskiUye' }).hata, 'alinmis');
});

test('hesap oluştur: onaylı modda "Onay Bekliyor" yazılır, Aktif yapılınca girer; kapalıyken açılmaz', () => {
  const o = ortam(undefined, KOD.replace('const YENI_HESAP_ONAYLI = true;', 'const YENI_HESAP_ONAYLI = false;'));
  o.b.kurulum();
  const r = o.istek({ action: 'kayitOl', kullanici: 'bekleyen', sifre: '1234', ad: 'Bekleyen Kişi' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.bekliyor, true);
  assert.ok(!r.token);
  const sh = o.sayfa('Kullanıcılar');
  assert.strictEqual(sh.veri[sh.veri.length - 1][3], 'Onay Bekliyor');
  assert.strictEqual(o.istek({ action: 'giris', kullanici: 'bekleyen', sifre: '1234' }).hata, 'bekliyor');
  sh.veri[sh.veri.length - 1][3] = 'Aktif';
  assert.strictEqual(o.istek({ action: 'giris', kullanici: 'bekleyen', sifre: '1234' }).ok, true);

  const k = ortam(undefined, KOD.replace('const KAYIT_ACIK = true;', 'const KAYIT_ACIK = false;'));
  k.b.kurulum();
  assert.strictEqual(k.istek({ action: 'kayitOl', kullanici: 'birisi', sifre: '1234', ad: 'Biri Biri' }).hata, 'kayit_kapali');
});

console.log(`\n${gecen} test geçti${process.exitCode ? ', HATALAR VAR' : ''}.`);
