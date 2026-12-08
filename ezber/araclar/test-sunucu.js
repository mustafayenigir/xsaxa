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

function ortam(saat) {
  const g = SahteGAS.kur({
    saat,
    hmac: (mesaj, anahtar) => Array.from(crypto.createHmac('sha256', anahtar).update(mesaj, 'utf8').digest()).map(b => (b > 127 ? b - 256 : b))
  });
  const baglam = vm.createContext(Object.assign({ console, Date, Math, JSON }, g));
  vm.runInContext(KOD, baglam, { filename: 'Code.gs' });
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
  assert.strictEqual(o.sayfa('Metinler').veri[0][0], 'Başlık');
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

test('yönetici boşluklu metin kaydeder; E-Tabloya A–H yazılır, ikinci "Ankara" doğru konumda kalır', () => {
  const o = hazir();
  const r = o.istek({
    action: 'metinKaydet', token: o.yt,
    metin: { tur: 'bosluk', baslik: 'Cumhuriyet', puan: 10, metin: METIN, konumlar: [konum(METIN, '1923'), konum(METIN, 'Ankara', 1), konum(METIN, 'Cumhuriyeti')] }
  });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  const satir = o.sayfa('Metinler').veri[1];
  assert.strictEqual(satir[0], 'Cumhuriyet');
  assert.strictEqual(satir[2], 'Cumhuriyeti | 1923 | Ankara');
  assert.strictEqual(satir[3], 10);
  assert.strictEqual(satir[4], 'Boşluk');
  assert.deepStrictEqual(JSON.parse(satir[5])[2], konum(METIN, 'Ankara', 1));
  assert.ok(/^m[0-9a-f]{10}$/.test(satir[6]));
  assert.ok(satir[7] instanceof Date);
  assert.deepStrictEqual(r.metin.cevaplar, ['Cumhuriyeti', '1923', 'Ankara']);
});

test('formül gibi görünen metin hücreye kesme işaretiyle yazılır', () => {
  const o = hazir();
  const metin = '=HYPERLINK("x") ve 0123 kodu';
  // sahte ortam kesme işaretini kaldırır; gerçek E-Tablo da öyle yapar. Burada çağrının yazi_ kullandığını denetleriz:
  const yazilan = [];
  const asil = o.g.SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Metinler');
  const ekle = Object.getPrototypeOf(asil).appendRow;
  Object.getPrototypeOf(asil).appendRow = function (s) { yazilan.push(s); return ekle.call(this, s); };
  const r = o.istek({ action: 'metinKaydet', token: o.yt, metin: { tur: 'bosluk', baslik: 'F', metin, konumlar: [konum(metin, '0123')] } });
  Object.getPrototypeOf(asil).appendRow = ekle;
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.strictEqual(yazilan[0][1], "'" + metin);
  assert.strictEqual(yazilan[0][2], "'0123");
});

test('elle eklenen satır (yalnızca A–D): tür ve konumlar kendiliğinden bulunur, tam kelime önceliklidir', () => {
  const o = hazir();
  o.sayfa('Metinler').veri.push(['El ile', 'Kediler ve köpekler evde yaşar ve oynar.', 'köpekler | ve', 3]);
  o.sayfa('Metinler').veri.push(['Başkent sorusu', "Türkiye'nin başkenti neresidir?", 'Ankara | ankara şehri', '']);
  o.sayfa('Metinler').veri.push(['Boş cevap', 'Cevapsız soru?', '', 5]);
  const r = o.istek({ action: 'baslangic', token: o.giris.token });
  assert.strictEqual(r.metinler.length, 2, 'cevapsız satır katılımcıya gösterilmez');
  const [a, b] = r.metinler;
  assert.strictEqual(a.tur, 'bosluk');
  assert.deepStrictEqual(a.konumlar, [[11, 19], [31, 33]]); // ikinci "ve" köpeklerden sonraki tam kelime
  assert.strictEqual(b.tur, 'soru');
  assert.strictEqual(b.cevap, 'Ankara');
  assert.strictEqual(b.puan, 5, 'boş puan varsayılan olur');
  assert.ok(a.id && a.id === o.istek({ action: 'baslangic', token: o.giris.token }).metinler[0].id, 'kimlik kararlı');
});

test('kontrol: doğru/yanlış, ipucu yarım puan, sürükle yarım puan, seri çarpanı katlanır', () => {
  let simdi = Date.UTC(2026, 0, 1);
  const o = hazir(() => simdi);
  const RealNow = Date.now;
  Date.now = () => simdi;
  try {
    const kaydet = (baslik, metin, parcalar, puan) => o.istek({
      action: 'metinKaydet', token: o.yt,
      metin: { tur: 'bosluk', baslik, puan, metin, konumlar: parcalar.map(p => konum(metin, p)) }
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
    assert.strictEqual(kayitlar[1][5], 'Yazarak');
    assert.strictEqual(kayitlar[1][11], 12);
    assert.strictEqual(kayitlar[1][13], '✓ İKİ. | ✗ beş → dört');
    assert.strictEqual(kayitlar[4][5], 'Sürükle-Bırak');
    assert.strictEqual(kayitlar[4][10], '×0.75');

    // profil ve liderlik
    const p = o.istek({ action: 'profil', token: t });
    assert.strictEqual(p.gecmis.length, 7);
    assert.strictEqual(p.gecmis[0].baslik, 'C');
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
  const id = o.istek({ action: 'metinKaydet', token: o.yt, metin: { tur: 'soru', baslik: 'S', metin: 'İlk Meclis nerede açıldı?', cevap: 'Ankara Hacı Bayram | Ankara', puan: 9 } }).metin.id;
  const t = o.giris.token;
  let r = o.istek({ action: 'kontrol', token: t, id, mod: 'yazma', cevaplar: ['ankara'] });
  assert.strictEqual(r.tam, true);
  assert.strictEqual(r.kazanilan, 9);
  r = o.istek({ action: 'kontrol', token: t, id, mod: 'surukle', cevaplar: ['Ankara', 'Bayram', 'Hacı'] });
  assert.deepStrictEqual(r.sonuclar, [true, false, false]);
  assert.deepStrictEqual(r.dogruCevaplar, ['Ankara', 'Hacı', 'Bayram']);
});

test('yönetici: düzenleme kimliği korur, toplu soru ekler, siler; yönetici denemesi kaydedilmez', () => {
  const o = hazir();
  const m = o.istek({ action: 'metinKaydet', token: o.yt, metin: { tur: 'bosluk', baslik: 'X', metin: 'a b c', konumlar: [[2, 3]] } }).metin;
  const d = o.istek({ action: 'metinKaydet', token: o.yt, metin: { id: m.id, tur: 'bosluk', baslik: 'X2', metin: 'a b c d', konumlar: [[0, 1], [6, 7]], puan: 4 } });
  assert.strictEqual(d.metin.id, m.id);
  assert.deepStrictEqual(d.metin.cevaplar, ['a', 'd']);
  assert.strictEqual(o.sayfa('Metinler').veri.length, 2);
  const tp = o.istek({ action: 'topluKaydet', token: o.yt, baslik: 'Toplu', puan: 2, sorular: [{ soru: 'S1?', cevap: 'C1' }, { soru: 'S2?', cevap: 'C2' }, { soru: '', cevap: 'x' }] });
  assert.strictEqual(tp.eklenen, 2);
  assert.strictEqual(o.sayfa('Metinler').veri.length, 4);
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

console.log(`\n${gecen} test geçti${process.exitCode ? ', HATALAR VAR' : ''}.`);
