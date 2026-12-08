/*
 * Arayüz testi (Playwright): önce derleyin, sonra çalıştırın:
 *   node ezber/araclar/derle.js && node ezber/araclar/test-arayuz.js [ekran-goruntusu-klasoru]
 * onizleme.html (demo) üzerinde yönetici ve katılımcı akışlarını uçtan uca dener.
 */
'use strict';
const path = require('path');
const fs = require('fs');
const assert = require('assert');
const { chromium } = require('playwright');

const SAYFA = 'file://' + path.join(__dirname, '..', 'onizleme.html');
const GORUNTU = process.argv[2] || null;
if (GORUNTU) fs.mkdirSync(GORUNTU, { recursive: true });

(async () => {
  const tarayici = await chromium.launch();
  const hatalar = [];
  const baglam = await tarayici.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const s = await baglam.newPage();
  global.sonSayfa = s;
  s.on('pageerror', e => hatalar.push('pageerror: ' + e.message));
  s.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) hatalar.push('console: ' + m.text()); });
  const foto = async ad => { if (GORUNTU) await s.screenshot({ path: path.join(GORUNTU, ad + '.png'), fullPage: false }); };
  const adim = ad => console.log('  • ' + ad);

  await s.goto(SAYFA);
  await s.evaluate(() => { localStorage.clear(); });
  await s.goto(SAYFA);
  await s.waitForSelector('.ezb-giris');
  await foto('01-giris');

  // ---- yönetici girişi
  adim('yönetici girişi');
  await s.click('button[role=tab]:has-text("Yönetici")');
  await s.fill('#ezb-kullanici', 'yonetici');
  await s.fill('#ezb-sifre', 'yanlis');
  await s.click('button[type=submit]');
  await s.waitForSelector('.ezb-giris-hata:has-text("hatalı")');
  await s.fill('#ezb-sifre', '1234');
  await s.click('button[type=submit]');
  await s.waitForSelector('h1:has-text("Yönetim Paneli")');

  // ---- yeni boşluk doldurma metni
  adim('metin yapıştırıp kelimeleri işaretleme');
  const METIN = 'Osmanlı Devleti 1299 yılında Osman Bey tarafından Söğüt ve Domaniç çevresinde kuruldu. Başkenti önce Bursa, sonra Edirne ve en son İstanbul oldu.';
  await s.fill('input[placeholder^="ör. İstiklal"]', 'Osmanlı Kuruluş');
  await s.fill('input[type=number]', '4');
  await s.fill('textarea.ezb-metin-kutu', METIN);
  await s.click('button:has-text("İşaretlemeye Geç")');
  await s.waitForSelector('.ezb-isaret-alani');
  // tek kelimeye tıklama
  await s.click('.ezb-isaret-alani .ezb-tk:text-is("1299")');
  await s.click('.ezb-isaret-alani .ezb-tk:text-is("Bursa")');
  // fareyle iki kelimeyi seçme ("Osman Bey")
  const bas = await s.locator('.ezb-isaret-alani .ezb-tk:text-is("Osman")').boundingBox();
  const son = await s.locator('.ezb-isaret-alani .ezb-tk:text-is("Bey")').boundingBox();
  await s.mouse.move(bas.x + 2, bas.y + bas.height / 2);
  await s.mouse.down();
  await s.mouse.move(son.x + son.width / 2, son.y + son.height / 2, { steps: 6 });
  await s.mouse.move(son.x + son.width - 1, son.y + son.height / 2, { steps: 3 });
  await s.mouse.up();
  await s.waitForFunction(() => document.querySelectorAll('.ezb-isaret').length === 3);
  let cipler = await s.$$eval('.ezb-bosluk-cip', e => e.map(x => x.textContent));
  assert.deepStrictEqual(cipler.map(c => c.replace(/^\d+\./, '').replace('✕', '')), ['1299', 'Osman Bey', 'Bursa']);
  // işaretliye tıklayınca kaldırılır, tekrar eklenir
  await s.click('.ezb-isaret:has-text("Bursa")');
  await s.waitForFunction(() => document.querySelectorAll('.ezb-isaret').length === 2);
  await s.click('.ezb-isaret-alani .ezb-tk:text-is("Bursa")');
  await s.click('.ezb-isaret-alani .ezb-tk:text-is("İstanbul")');
  await s.waitForFunction(() => document.querySelectorAll('.ezb-isaret').length === 4);
  assert.ok((await s.textContent('.ezb-ozet-cubugu')).includes('4 boşluk · boşluk başına 4 puan · toplam 16 puan'));
  await foto('02-yonetici-isaretleme');

  adim('onayla ve kaydet → E-Tabloya yazılır');
  await s.click('button:has-text("Onayla ve Kaydet")');
  await s.waitForSelector('.ezb-pencere');
  await foto('03-onay-penceresi');
  await s.click('.ezb-pencere button:has-text("Onayla ve Kaydet")');
  await s.waitForSelector('.ezb-bildirim.basari:has-text("Kaydedildi")');
  const satir = await s.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('ezb_demo_depo_v1'));
    const m = d.sayfalar.find(x => x.ad === 'Metinler');
    return m.veri[m.veri.length - 1];
  });
  assert.strictEqual(satir[0], 'Osmanlı Kuruluş');
  assert.strictEqual(satir[1], METIN);
  assert.strictEqual(satir[2], '1299 | Osman Bey | Bursa | İstanbul');
  assert.strictEqual(satir[3], 4);
  assert.strictEqual(satir[4], 'Boşluk');

  adim('yönetici sekmeleri');
  await s.click('button[role=tab]:has-text("Metinler (")');
  await s.waitForSelector('.ezb-liste-satiri h4:has-text("Osmanlı Kuruluş")');
  await s.click('button[role=tab]:has-text("Son Kayıtlar")');
  await s.waitForSelector('.ezb-tablo td:has-text("Ayşe Yılmaz")');
  await s.click('button[role=tab]:has-text("Puanlar")');
  await s.waitForSelector('.ezb-tablo td:has-text("mehmet")');

  adim('toplu soru ekleme');
  await s.click('button[role=tab]:has-text("Yeni Ekle")');
  await s.click('button[role=tab]:has-text("Toplu Soru")');
  await s.fill('input[placeholder^="ör. İstiklal"]', 'Başkentler');
  await s.fill('textarea.ezb-metin-kutu', 'Fransa\'nın başkenti? = Paris\nAlmanya\'nın başkenti?\tBerlin\nbozuk satır');
  await s.waitForSelector('text=2 soru hazır · 1 satır anlaşılamadı');
  await s.click('button:has-text("Onayla ve Kaydet")');
  await s.click('.ezb-pencere button:has-text("Onayla ve Kaydet")');
  await s.waitForSelector('.ezb-bildirim.basari:has-text("2 soru")');

  adim('çıkış');
  await s.click('button[title="Çıkış yap"]');
  await s.click('.ezb-pencere button:has-text("Çıkış yap")');
  await s.waitForSelector('.ezb-giris');

  // ---- katılımcı
  adim('katılımcı girişi ve metin listesi');
  await s.click('button[role=tab]:has-text("Katılımcı")');
  await s.fill('#ezb-kullanici', 'ogrenci');
  await s.fill('#ezb-sifre', '1234');
  await s.click('button[type=submit]');
  await s.waitForSelector('.ezb-metin-karti h3:has-text("Osmanlı Kuruluş")');
  assert.strictEqual(await s.locator('.ezb-metin-karti').count(), 10);
  await foto('04-katilimci-ana-sayfa');
  await s.click('.ezb-filtre:has-text("Soru-Cevap")');
  assert.strictEqual(await s.locator('.ezb-metin-karti').count(), 6);
  await s.click('.ezb-filtre:has-text("Tümü")');
  await s.fill('.ezb-arama input', 'osmanli');
  assert.strictEqual(await s.locator('.ezb-metin-karti').count(), 1);
  await s.click('.ezb-metin-karti');

  adim('ezber (geliştirici) modu: dokununca cevap açılır');
  await s.click('button[data-mod=ezber]');
  await s.waitForSelector('.ezb-gizli');
  assert.strictEqual(await s.locator('.ezb-gizli.acik').count(), 0);
  await s.click('.ezb-gizli[data-i="1"]');
  assert.strictEqual(await s.locator('.ezb-gizli.acik').count(), 1);
  await s.keyboard.press('Space'); // sıradakini aç (0. boşluk)
  assert.strictEqual(await s.locator('.ezb-gizli.acik').count(), 2);
  assert.ok((await s.textContent('.ezb-eylemler')).includes('2 / 4 açık'));
  await foto('05-ezber-modu');

  adim('yazarak doldurma: bir yanlış, sonra yanlışları tekrarla');
  await s.click('button[data-mod=yazma]');
  const girdiler = s.locator('input.ezb-bosluk-girdi');
  assert.strictEqual(await girdiler.count(), 4);
  await girdiler.nth(0).fill('1299');
  await girdiler.nth(0).press('Enter');
  assert.strictEqual(await s.evaluate(() => document.activeElement.dataset.i), '1');
  await girdiler.nth(1).fill('osman bey');
  await girdiler.nth(2).fill('Bursa.');
  await girdiler.nth(3).fill('Ankara');
  await s.click('button:has-text("Cevabı Kontrol Et")');
  await s.waitForSelector('.ezb-kazanc');
  assert.ok((await s.textContent('#ezb-sonuc')).includes('3 / 4 doğru'));
  assert.ok((await s.textContent('.ezb-kazanc')).includes('+12 puan'));
  assert.strictEqual(await s.locator('input.ezb-bosluk-girdi.yanlis').count(), 1);
  await s.click('button:has-text("Doğru Cevapları Göster")');
  await s.waitForSelector('.ezb-dogrusu:has-text("İstanbul")');
  await foto('06-yazma-sonuc');
  await s.click('button:has-text("Yanlışları Tekrarla")');
  assert.strictEqual(await s.locator('input.ezb-bosluk-girdi[readonly]').count(), 3);
  await s.fill('input.ezb-bosluk-girdi:not([readonly])', 'istanbul');
  await s.press('input.ezb-bosluk-girdi:not([readonly])', 'Enter');
  await s.waitForSelector('.ezb-kazanc');
  assert.ok((await s.textContent('#ezb-sonuc')).includes('Hepsi doğru'));
  assert.ok((await s.textContent('.ezb-kazanc')).includes('+4 puan'), 'yalnızca önceki en iyiyi geçen kısım');
  await s.waitForFunction(() => document.getElementById('ezb-puan-rozet').textContent.trim() === '16'); // sayaç canlandırması

  adim('sürükle-bırak: sürükleyerek ve dokunarak yerleştirme');
  await s.goto(SAYFA + '#/metinler');
  await s.fill('.ezb-arama input', 'Cumhuriyetin');
  await s.click('.ezb-metin-karti');
  await s.click('button[data-mod=surukle]');
  await s.waitForSelector('.ezb-havuz .ezb-parca');
  const dogrular = ['29 Ekim 1923', 'Mustafa Kemal Atatürk', 'İsmet İnönü'];
  assert.strictEqual(await s.locator('.ezb-havuz .ezb-parca').count(), 3 + 2, '2 çeldirici parça');
  // 1) sürükle: 2. parçayı 2. boşluğa
  let kaynak = await s.locator('.ezb-havuz .ezb-parca', { hasText: dogrular[1] }).boundingBox();
  let hedef = await s.locator('.ezb-yuva[data-i="1"]').boundingBox();
  await s.mouse.move(kaynak.x + kaynak.width / 2, kaynak.y + kaynak.height / 2);
  await s.mouse.down();
  await s.mouse.move(hedef.x + hedef.width / 2, hedef.y + hedef.height / 2, { steps: 12 });
  await s.mouse.up();
  await s.waitForSelector('.ezb-yuva[data-i="1"] .ezb-parca');
  assert.strictEqual((await s.textContent('.ezb-yuva[data-i="1"]')).trim(), dogrular[1]);
  // 2) dokun: aktif boşluk (ilk boş = 0) → parçaya dokun
  await s.click('.ezb-havuz .ezb-parca:has-text("29 Ekim 1923")');
  assert.strictEqual((await s.textContent('.ezb-yuva[data-i="0"]')).trim(), dogrular[0]);
  // 3) yanlış parçayı son boşluğa koy, sonra kontrol
  const celdirici = await s.$$eval('.ezb-havuz .ezb-parca', e => e.map(x => x.textContent).find(t => t !== 'İsmet İnönü'));
  await s.click('.ezb-havuz .ezb-parca:text-is("' + celdirici + '")');
  await foto('07-surukle-birak');
  await s.click('button:has-text("Kontrol Et")');
  await s.waitForSelector('.ezb-kazanc');
  assert.ok((await s.textContent('#ezb-sonuc')).includes('2 / 3 doğru'));
  assert.ok((await s.textContent('.ezb-kazanc')).includes('+10 puan'), '2 × 10 × 0.5');
  await s.click('button:has-text("Yanlışları Tekrarla")');
  await s.click('.ezb-havuz .ezb-parca:text-is("İsmet İnönü")');
  await s.click('button:has-text("Kontrol Et")');
  await s.waitForSelector('#ezb-sonuc:has-text("Hepsi doğru")');

  adim('soru: yazarak alternatif cevap');
  await s.goto(SAYFA + '#/metinler');
  await s.click('.ezb-filtre:has-text("Soru-Cevap")');
  await s.fill('.ezb-arama input', 'okyanus');
  await s.click('.ezb-metin-karti');
  await s.click('button[data-mod=yazma]');
  await s.fill('.ezb-bosluk-girdi', 'pasifik okyanusu');
  await s.click('button:has-text("Cevabı Kontrol Et")');
  await s.waitForSelector('#ezb-sonuc:has-text("Hepsi doğru")');
  await s.waitForSelector('.ezb-kazanc');

  adim('profil, liderlik, gece modu');
  await s.goto(SAYFA + '#/profil');
  await s.waitForSelector('.ezb-tablo td:has-text("Osmanlı Kuruluş")');
  assert.strictEqual(await s.locator('.ezb-tablo tbody tr').count(), 5);
  await foto('08-profil');
  await s.goto(SAYFA + '#/liderlik');
  await s.waitForSelector('.ezb-kursu');
  assert.ok((await s.textContent('.ezb-tablo')).includes('Deneme Öğrenci (sen)'));
  await s.click('button[aria-label="Gece moduna geç"]');
  assert.strictEqual(await s.getAttribute('html', 'data-ezb-tema'), 'koyu');
  await foto('09-liderlik-gece');
  await s.goto(SAYFA + '#/metinler');
  await s.waitForSelector('.ezb-metin-karti');
  assert.strictEqual(await s.getAttribute('html', 'data-ezb-tema'), 'koyu', 'tema hatırlanır');
  await foto('10-ana-sayfa-gece');
  await s.goto(SAYFA + '#/calis/' + encodeURIComponent(await s.evaluate(() => JSON.parse(localStorage.getItem('ezb_veri_ogrenci')).metinler[0].id)));
  await s.click('button[data-mod=ezber]');
  await s.click('button:has-text("Tümünü Göster")');
  await foto('11-ezber-gece');

  // ---- telefon görünümü
  adim('telefon görünümü');
  const tel = await tarayici.newContext(Object.assign({}, require('playwright').devices['iPhone 13']));
  const t = await tel.newPage();
  t.on('pageerror', e => hatalar.push('telefon pageerror: ' + e.message));
  await t.goto(SAYFA);
  await t.fill('#ezb-kullanici', 'ayse');
  await t.fill('#ezb-sifre', '1234');
  await t.click('button[type=submit]');
  await t.waitForSelector('.ezb-metin-karti');
  assert.ok(await t.isVisible('.ezb-alt-menu'));
  if (GORUNTU) await t.screenshot({ path: path.join(GORUNTU, '12-telefon-ana.png') });
  await t.click('.ezb-metin-karti:has-text("Fotosentez")');
  await t.click('button[data-mod=surukle]');
  await t.tap('.ezb-havuz .ezb-parca:text-is("kloroplast")');
  if (GORUNTU) await t.screenshot({ path: path.join(GORUNTU, '13-telefon-surukle.png') });
  assert.ok((await t.textContent('#ezb-metin-alani')).includes('kloroplast'));

  await tarayici.close();
  if (hatalar.length) { console.error('Tarayıcı hataları:\n' + hatalar.join('\n')); process.exit(1); }
  console.log('\nArayüz testi geçti.');
})().catch(async e => {
  console.error(e);
  if (global.sonSayfa && GORUNTU) {
    await global.sonSayfa.screenshot({ path: path.join(GORUNTU, 'HATA.png') }).catch(() => {});
    console.error('Sayfa durumu:', await global.sonSayfa.evaluate(() => [location.hash, [...document.querySelectorAll('.ezb-isaret')].map(x => x.textContent)]).catch(() => ''));
  }
  process.exit(1);
});
