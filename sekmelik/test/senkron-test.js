// İki cihazın (bilgisayar + telefon) Google E-Tablo üzerinden eşitlenmesini sahte bir E-Tabloyla dener: node sekmelik/test/senkron-test.js
const assert = require('assert');
const { ortam } = require('./sahte-tablo.js');
const S = require('../web/senkron.js');
const o = ortam();
const ANAHTAR = o.ozellik.SEKMELIK_ANAHTAR;
let saat = 1_000_000;
const id = () => Math.random().toString(36).slice(2, 10);
const yeniGrupYap = () => ({ id: '', ad: '', renk: 'mavi', not: '', acik: false, gruplar: [], linkler: [] });
const grup = (ad, ...cocuk) => ({ id: id(), ad, renk: 'mavi', not: '', acik: true, gruplar: cocuk, linkler: [] });
const link = (url, not = '') => ({ id: id(), url, baslik: url, not, durum: '', hatirlat: '', hatirlatildi: false, olustu: 1, acilis: 0, sonAcilis: 0 });
function senk(veri, tam) {
  saat += 1000;
  const { istek, baglam } = S.hazirla(veri, saat);
  istek.anahtar = ANAHTAR; istek.tam = !!tam;
  const c = o.post(JSON.stringify(istek));
  assert(c.ok, JSON.stringify(c));
  return S.uygula(veri, baglam, c, yeniGrupYap);
}
const ozet = (v) => { const r = []; const gez = (gs, d) => gs.forEach((g) => { r.push(' '.repeat(d * 2) + g.ad + (g.not ? ' [' + g.not + ']' : '') + ': ' + g.linkler.map((l) => l.url.replace('https://', '') + (l.not ? '(' + l.not + ')' : '') + (l.durum ? '{' + l.durum + '}' : '')).join(', ')); gez(g.gruplar, d + 1); }); gez(v.gruplar, 0); return r.join('\n'); };

// PC: veri var; telefon: boş
const pc = { gruplar: [grup('İş', grup('Proje A')), grup('Alışveriş')], notDefteri: '<b>genel</b>' };
pc.gruplar[0].gruplar[0].linkler.push(link('https://a.com', 'not <mark>A</mark>'), link('https://b.com'));
pc.gruplar[1].linkler.push(link('https://c.com'));
const tel = { gruplar: [], notDefteri: '' };
senk(pc, true); senk(tel, true);
assert.strictEqual(ozet(tel), ozet(pc)); assert.strictEqual(tel.notDefteri, '<b>genel</b>');
console.log('1) ilk eşitleme tamam\n' + ozet(tel));

// Telefon not değiştirir + link ekler; PC grubu yeniden adlandırır
tel.gruplar[0].gruplar[0].linkler[0].not = 'telefondan not'; tel.gruplar[0].gruplar[0].linkler[0].durum = 'sonra';
tel.gruplar[1].linkler.push(link('https://d.com'));
pc.gruplar[0].ad = 'İş (PC)';
senk(tel); senk(pc); senk(tel);
assert.strictEqual(ozet(tel), ozet(pc));
console.log('2) karşılıklı değişiklik tamam\n' + ozet(pc));

// Aynı linki iki cihaz değiştirir: sonraki kazanır
tel.gruplar[1].linkler[0].not = 'tel'; senk(tel);
pc.gruplar[1].linkler[0].not = 'pc sonra'; senk(pc); senk(tel);
assert.strictEqual(tel.gruplar[1].linkler[0].not, 'pc sonra'); assert.strictEqual(ozet(tel), ozet(pc));
console.log('3) çakışma: sonraki kazandı');

// PC grup siler (alt gruplarıyla), telefon görür
pc.gruplar.splice(0, 1); senk(pc); senk(tel);
assert.strictEqual(ozet(tel), ozet(pc)); assert.strictEqual(tel.gruplar.length, 1);
console.log('4) silme tamam\n' + ozet(tel));

// Taşıma: telefonda link başka gruba
tel.gruplar.push(grup('Okunacaklar')); senk(tel);
const l = tel.gruplar[0].linkler.shift(); tel.gruplar[1].linkler.push(l); senk(tel); senk(pc);
assert.strictEqual(ozet(tel), ozet(pc));
console.log('5) taşıma tamam\n' + ozet(pc));

// Değişiklik yoksa hızlı yol
const once = JSON.stringify(o.sayfalar.get('Linkler').v);
senk(pc); senk(tel);
assert.strictEqual(JSON.stringify(o.sayfalar.get('Linkler').v), once);
console.log('6) boş eşitleme tabloya dokunmadı');

// Tabloda elle değişiklik: not değiştir (onEdit), yeni satır ekle, bir satırı Sil işaretle
const L = o.sayfalar.get('Linkler');
const sx = (ad) => o.SAYFALAR.Linkler.sutun.indexOf(ad);
const satir = L.v.findIndex((r) => r[sx('Adres')] === 'https://d.com') + 1;
L.yaz(satir, sx('Not') + 1, 'tablodan yazıldı\nikinci satır');
o.g.onEdit({ range: L.getRange(satir, sx('Not') + 1) });
const yeni = L.getLastRow() + 1;
L.yaz(yeni, 1, 'Elle eklenen'); L.yaz(yeni, 2, 'e.com/x'); L.yaz(yeni, 3, 'Okunacaklar');
senk(pc); senk(tel);
assert.strictEqual(ozet(tel), ozet(pc));
const d = pc.gruplar.flatMap((g) => g.linkler).find((x) => x.url === 'https://d.com');
assert.strictEqual(d.not, 'tablodan yazıldı<br>ikinci satır');
assert(pc.gruplar.find((g) => g.ad === 'Okunacaklar').linkler.some((x) => x.url === 'https://e.com/x'));
console.log('7) tablodan elle düzenleme ve ekleme tamam\n' + ozet(pc));
const satir2 = L.v.findIndex((r) => r[sx('Adres')] === 'https://e.com/x') + 1;
L.yaz(satir2, sx('Sil') + 1, true);
o.g.onEdit({ range: L.getRange(satir2, sx('Sil') + 1) });
senk(pc); senk(tel);
assert(!pc.gruplar.flatMap((g) => g.linkler).some((x) => x.url === 'https://e.com/x'));
assert.strictEqual(ozet(tel), ozet(pc));
console.log('8) tablodan Sil kutusu tamam');

// Satır elle (Sil kutusu olmadan) silinirse: tam eşitlemede cihazlardan da silinir
const satir3 = L.v.findIndex((r) => r[sx('Adres')] === 'https://c.com') + 1;
L.deleteRow(satir3);
senk(pc, true); senk(tel, true);
assert(!tel.gruplar.flatMap((g) => g.linkler).some((x) => x.url === 'https://c.com'));
console.log('9) elle silinen satır tam eşitlemede kalktı');

// İstek yoldayken yerel değişiklik ezilmemeli
saat += 1000;
const h = S.hazirla(pc, saat); h.istek.anahtar = ANAHTAR;
tel.notDefteri = 'telefondan'; senk(tel);
const c = o.post(JSON.stringify(h.istek));
pc.notDefteri = 'yolda yazıldı';
S.uygula(pc, h.baglam, c, yeniGrupYap);
assert.strictEqual(pc.notDefteri, 'yolda yazıldı');
senk(pc); senk(tel);
assert.strictEqual(tel.notDefteri, 'yolda yazıldı');
console.log('10) yoldayken yazılan korundu');

// Tablo görünümü
console.log('\nTablo (görünen sütunlar):');
for (const ad of ['Gruplar', 'Linkler', 'Genel']) {
  const sh = o.sayfalar.get(ad); const n = o.SAYFALAR[ad].gorunur;
  console.log('--', ad, '| gizli sütunlar:', sh.gizli, '| satır yüksekliği:', sh.yuk, '| kırp:', sh.kirpik);
  sh.v.slice(0, sh.getLastRow()).forEach((r) => console.log('   ', r.slice(0, n).map((x) => x instanceof Date ? x.toISOString().slice(0, 16) : String(x).replace(/\n/g, '⏎')).join(' | ')));
}
// 11) İlk cihaz yalnızca adresle bağlanır (anahtarı bir kez alır); ikinci deneme reddedilir
{
  const o2 = ortam();
  const c1 = o2.post(JSON.stringify({ islem: 'sahiplen' }));
  assert(c1.ok && c1.anahtar === o2.ozellik.SEKMELIK_ANAHTAR, JSON.stringify(c1));
  const c2 = o2.post(JSON.stringify({ islem: 'sahiplen' }));
  assert(!c2.ok && c2.hata === 'kod_gerekli');
  assert(!o2.post(JSON.stringify({ islem: 'dene', anahtar: 'yanlis-anahtar-1234567' })).ok);
  assert(o2.post(JSON.stringify({ islem: 'dene', anahtar: c1.anahtar })).ok);
  // süre dolmuşsa ilk cihaz da adresle bağlanamaz
  const o3 = ortam();
  o3.ozellik.SEKMELIK_KURULUM_Z = String(Date.now() - 25 * 3600 * 1000);
  assert(!o3.post(JSON.stringify({ islem: 'sahiplen' })).ok);
  // adres çözümleme
  assert.strictEqual(S.adresCoz(' https://script.google.com/macros/s/AKfycbXYZ_abc-1234567890abcdef/exec '), 'https://script.google.com/macros/s/AKfycbXYZ_abc-1234567890abcdef/exec');
  assert.strictEqual(S.adresCoz('AKfycbXYZ_abc-1234567890abcdef'), 'https://script.google.com/macros/s/AKfycbXYZ_abc-1234567890abcdef/exec');
  assert.strictEqual(S.adresCoz('https://example.com/exec'), null);
  console.log('11) ilk cihaz adresle bağlandı, ikinci deneme reddedildi');
}
console.log('\nTÜM TESTLER GEÇTİ');
