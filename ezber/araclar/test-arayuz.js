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

  const iki = n => String(n).padStart(2, '0');
  const gunAnahtari = fark => { const d = new Date(); d.setDate(d.getDate() - fark); return d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate()); };
  const depo = () => s.evaluate(() => JSON.parse(localStorage.getItem('ezb_demo_depo_v2')));
  const metinSatirlari = async () => (await depo()).sayfalar.find(x => x.ad === 'Metinler').veri;
  const oge = (bolum, sira) => s.locator('.ezb-bolum').nth(bolum - 1).locator('.ezb-oge').nth(sira - 1);
  const GUN = '2025-11-20';

  await s.goto(SAYFA);
  await s.evaluate(() => { localStorage.clear(); });
  await s.goto(SAYFA);
  await s.waitForSelector('.ezb-giris');
  assert.ok((await s.textContent('.ezb-giris .ezb-logo')).includes('Sitenizin Adı'), 'site adı temadaki blog adından gelir');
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
  assert.strictEqual(await s.inputValue('input[data-alan=tarih]'), gunAnahtari(0), 'tarih bugünle başlar');
  assert.strictEqual(await s.inputValue('input[data-alan=bolum]'), '1. Boşluk Doldurma');

  // ---- yeni boşluk doldurma metni (tarihli)
  adim('tarih, günün başlığı, metin; kelimeleri işaretleme');
  const METIN = 'Osmanlı Devleti 1299 yılında Osman Bey tarafından Söğüt ve Domaniç çevresinde kuruldu. Başkenti önce Bursa, sonra Edirne ve en son İstanbul oldu.';
  await s.fill('input[data-alan=tarih]', GUN);
  await s.waitForSelector('.ezb-ortak-alanlar .ezb-ipucu-yazi:has-text("ilk içeriği")');
  await s.fill('input[data-alan=gunBasligi]', 'Osmanlı Tarihi');
  await s.fill('input[data-alan=puan]', '4');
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

  adim('onayla ve kaydet → E-Tabloya tarih başta yazılır');
  await s.click('button:has-text("Onayla ve Kaydet")');
  await s.waitForSelector('.ezb-pencere:has-text("20.11.2025")');
  await foto('03-onay-penceresi');
  await s.click('.ezb-pencere button:has-text("Onayla ve Kaydet")');
  await s.waitForSelector('.ezb-bildirim.basari:has-text("Kaydedildi")');
  let satirlar = await metinSatirlari();
  assert.deepStrictEqual(satirlar[0].slice(0, 7), ['Tarih', 'Günün Başlığı', 'Bölüm Başlığı', 'Metin / Soru / Paragraf', 'Boşluklar / Cevap / Paragrafın Başlığı', 'Puan (boşluk ya da soru başına)', 'Tür (Boşluk / Soru / Başlıklandırma)']);
  assert.deepStrictEqual(satirlar[satirlar.length - 1].slice(0, 7), ['20.11.2025', 'Osmanlı Tarihi', '1. Boşluk Doldurma', METIN, '1299 | Osman Bey | Bursa | İstanbul', 4, 'Boşluk']);
  // tarih ve günün başlığı bir sonraki içerik için korunur
  assert.strictEqual(await s.inputValue('input[data-alan=tarih]'), GUN);
  assert.strictEqual(await s.inputValue('input[data-alan=gunBasligi]'), 'Osmanlı Tarihi');

  adim('başlıklandırma: aynı güne iki paragraf');
  await s.click('button[role=tab]:has-text("Başlıklandırma")');
  assert.strictEqual(await s.inputValue('input[data-alan=bolum]'), '2. Başlıklandırma', 'bölüm türe göre önerilir');
  await s.fill('input[data-alan=puan]', '6');
  await s.fill('textarea[data-alan=metin]', 'Osman Bey ve oğlu Orhan Bey döneminde beylik hızla büyüdü; Bursa alındı ve ilk düzenli ordu kuruldu.');
  await s.fill('input[data-alan=cevap]', 'Kuruluş Dönemi');
  await s.click('button:has-text("Onayla ve Kaydet")');
  await s.click('.ezb-pencere button:has-text("Onayla ve Kaydet")');
  await s.waitForSelector('.ezb-bildirim.basari:has-text("Paragraf kaydedildi")');
  await s.fill('textarea[data-alan=metin]', 'Fatih Sultan Mehmet İstanbul\'u fethetti; Kanuni döneminde devletin sınırları en geniş hâline ulaştı.');
  await s.fill('input[data-alan=cevap]', 'Yükselme Dönemi');
  await foto('04-yonetici-basliklandirma');
  await s.click('button:has-text("Onayla ve Kaydet")');
  await s.click('.ezb-pencere button:has-text("Onayla ve Kaydet")');
  await s.waitForFunction(() => {
    const d = JSON.parse(localStorage.getItem('ezb_demo_depo_v2'));
    return d.sayfalar.find(x => x.ad === 'Metinler').veri.slice(-1)[0][4] === 'Yükselme Dönemi';
  });
  satirlar = await metinSatirlari();
  assert.deepStrictEqual(satirlar[satirlar.length - 1].slice(0, 7), ['20.11.2025', 'Osmanlı Tarihi', '2. Başlıklandırma', 'Fatih Sultan Mehmet İstanbul\'u fethetti; Kanuni döneminde devletin sınırları en geniş hâline ulaştı.', 'Yükselme Dönemi', 6, 'Başlıklandırma']);

  adim('yönetim: günlere göre içerik listesi ve "Bu güne ekle" ile toplu soru');
  await s.click('button[role=tab]:has-text("Günler ve İçerikler")');
  const gunKarti = s.locator('.ezb-yonetim-gun[data-gun="' + GUN + '"]');
  await gunKarti.waitFor();
  assert.ok((await gunKarti.textContent()).includes('Osmanlı Tarihi'));
  assert.deepStrictEqual(await gunKarti.locator('.ezb-yonetim-bolum-ad').allTextContents(), ['1. Boşluk Doldurma', '2. Başlıklandırma']);
  await foto('05-yonetici-gunler');
  await gunKarti.locator('button:has-text("Bu güne ekle")').click();
  await s.click('button[role=tab]:has-text("Toplu Soru")');
  assert.strictEqual(await s.inputValue('input[data-alan=tarih]'), GUN);
  assert.strictEqual(await s.inputValue('input[data-alan=gunBasligi]'), 'Osmanlı Tarihi');
  await s.fill('input[data-alan=bolum]', '3. Sorular');
  await s.fill('input[data-alan=puan]', '2');
  await s.fill('textarea.ezb-metin-kutu', 'Osmanlı\'nın ilk başkenti? = Bursa\nİstanbul\'u fetheden padişah?\tFatih Sultan Mehmet\nbozuk satır');
  await s.waitForSelector('text=2 soru hazır · 1 satır anlaşılamadı');
  await s.click('button:has-text("Onayla ve Kaydet")');
  await s.click('.ezb-pencere button:has-text("Onayla ve Kaydet")');
  await s.waitForSelector('.ezb-bildirim.basari:has-text("2 soru")');
  satirlar = await metinSatirlari();
  assert.deepStrictEqual(satirlar[satirlar.length - 1].slice(0, 7), ['20.11.2025', 'Osmanlı Tarihi', '3. Sorular', 'İstanbul\'u fetheden padişah?', 'Fatih Sultan Mehmet', 2, 'Soru']);
  await s.click('button[role=tab]:has-text("Son Kayıtlar")');
  await s.waitForSelector('.ezb-tablo td:has-text("Ayşe Yılmaz")');
  await s.click('button[role=tab]:has-text("Puanlar")');
  await s.waitForSelector('.ezb-tablo td:has-text("mehmet")');

  adim('çıkış');
  await s.click('button[title="Çıkış yap"]');
  await s.click('.ezb-pencere button:has-text("Çıkış yap")');
  await s.waitForSelector('.ezb-giris');

  // ---- katılımcı
  adim('katılımcı: günler listesi (yeniden eskiye, bugün işaretli)');
  await s.click('button[role=tab]:has-text("Katılımcı")');
  await s.fill('#ezb-kullanici', 'ogrenci');
  await s.fill('#ezb-sifre', '1234');
  await s.click('button[type=submit]');
  await s.waitForSelector('.ezb-gun-karti');
  assert.deepStrictEqual(await s.$$eval('.ezb-gun-karti', e => e.map(x => x.dataset.gun)), [gunAnahtari(0), gunAnahtari(1), gunAnahtari(3), GUN]);
  assert.ok((await s.textContent('.ezb-gun-karti >> nth=0')).includes('📌 Bugün'));
  assert.ok((await s.textContent('.ezb-gun-karti >> nth=0')).includes('1. Boşluk Doldurma'));
  assert.ok((await s.textContent('.ezb-gun-karti >> nth=0')).includes('2. Başlıklandırma'));
  await foto('06-katilimci-gunler');
  await s.fill('.ezb-arama input', 'osmanli');
  assert.strictEqual(await s.locator('.ezb-gun-karti').count(), 1);
  await s.click('.ezb-gun-karti');

  adim('gün sayfası: bölümler sırayla, ezber modu');
  await s.waitForSelector('h1:has-text("Osmanlı Tarihi")');
  assert.deepStrictEqual(await s.$$eval('.ezb-bolum-baslik', e => e.map(x => x.children[0].textContent + '. ' + x.children[1].textContent)), ['1. Boşluk Doldurma', '2. Başlıklandırma', '3. Sorular']);
  await s.click('button[data-mod=ezber]');
  await s.waitForSelector('.ezb-gizli');
  assert.strictEqual(await s.locator('.ezb-gizli.acik').count(), 0);
  await oge(1, 1).locator('.ezb-gizli[data-i="1"]').click();
  assert.strictEqual(await s.locator('.ezb-gizli.acik').count(), 1);
  await s.keyboard.press('Space'); // sıradakini aç (ilk boşluk)
  assert.strictEqual(await s.locator('.ezb-gizli.acik').count(), 2);
  assert.ok((await s.textContent('.ezb-gun-araclari')).includes('2 / 8 açık'));
  await oge(2, 1).locator('.ezb-gizli').click();
  assert.ok((await oge(2, 1).textContent()).includes('Kuruluş Dönemi'));
  await s.click('.ezb-gun-araclari button:has-text("Tümünü Göster")');
  assert.strictEqual(await s.locator('.ezb-gizli.acik').count(), 8);
  await foto('07-gun-ezber');

  adim('yazarak: tek içeriği kontrol, yanlışları tekrarla');
  await s.click('button[data-mod=yazma]');
  const girdiler = oge(1, 1).locator('input.ezb-bosluk-girdi');
  assert.strictEqual(await girdiler.count(), 4);
  await girdiler.nth(0).fill('1299');
  await girdiler.nth(0).press('Enter');
  assert.strictEqual(await s.evaluate(() => document.activeElement.dataset.i), '1');
  await girdiler.nth(1).fill('osman bey');
  await girdiler.nth(2).fill('Bursa.');
  await girdiler.nth(3).fill('Ankara');
  await oge(1, 1).locator('button:has-text("Kontrol Et")').click();
  await oge(1, 1).locator('.ezb-kazanc').waitFor();
  const ilkSonuc = await oge(1, 1).textContent();
  assert.ok(ilkSonuc.includes('3 / 4 doğru'), ilkSonuc);
  assert.ok((await oge(1, 1).locator('.ezb-kazanc').textContent()).includes('+12 puan'));
  assert.strictEqual(await s.locator('input.ezb-bosluk-girdi.yanlis').count(), 1);
  await oge(1, 1).locator('button:has-text("Doğruları Göster")').click();
  await s.waitForSelector('.ezb-dogrusu:has-text("İstanbul")');
  await oge(1, 1).locator('button:has-text("Yanlışları Tekrarla")').click();
  assert.strictEqual(await girdiler.and(s.locator('[readonly]')).count(), 3);
  await oge(1, 1).locator('input.ezb-bosluk-girdi:not([readonly])').fill('istanbul');
  await oge(1, 1).locator('input.ezb-bosluk-girdi:not([readonly])').press('Enter');
  await oge(1, 1).locator('.ezb-kazanc').waitFor();
  assert.ok((await oge(1, 1).textContent()).includes('Doğru!'));
  assert.ok((await oge(1, 1).locator('.ezb-kazanc').textContent()).includes('+4 puan'), 'yalnızca önceki en iyiyi geçen kısım');
  assert.strictEqual(await s.evaluate(() => document.activeElement.closest('.ezb-oge') && document.activeElement.closest('.ezb-oge').querySelector('.ezb-etiket').textContent), '🏷️ Başlıklandırma', 'Enter sonraki içeriğe geçer');
  await s.waitForFunction(() => document.getElementById('ezb-puan-rozet').textContent.trim() === '16'); // sayaç canlandırması

  adim('yazarak: "Tümünü Kontrol Et" ile kalanları tek seferde');
  await oge(2, 1).locator('input.ezb-bosluk-girdi').fill('kuruluş dönemi');
  await oge(2, 2).locator('input.ezb-bosluk-girdi').fill('Duraklama Dönemi');
  await oge(3, 1).locator('input.ezb-bosluk-girdi').fill('bursa');
  await s.click('#ezb-gun-ozet button:has-text("Tümünü Kontrol Et")');
  await s.waitForSelector('.ezb-bildirim:has-text("1 boş içerik atlandı")');
  await s.waitForFunction(() => !document.querySelector('#ezb-gun-ozet').textContent.includes('hesaplanıyor'));
  assert.ok(await oge(2, 1).evaluate(e => e.classList.contains('tam')));
  assert.ok(await oge(2, 2).evaluate(e => e.classList.contains('eksik')));
  assert.ok(await oge(3, 1).evaluate(e => e.classList.contains('tam')));
  const ozet = await s.textContent('#ezb-gun-ozet');
  assert.ok(ozet.includes('4 / 5 içerik kontrol edildi'), ozet);
  assert.ok(ozet.includes('+26 puan'), ozet); // 12 + 4 + (6 × 1.25 → 8) + 0 + 2
  await s.waitForFunction(() => document.getElementById('ezb-puan-rozet').textContent.trim() === '26');
  await foto('08-gun-yazma-sonuc');
  await s.click('#ezb-gun-ozet button:has-text("Yanlışları Tekrarla")');
  await oge(2, 2).locator('input.ezb-bosluk-girdi:not([readonly])').fill('yükselme dönemi');
  await oge(2, 2).locator('button:has-text("Kontrol Et")').click();
  await oge(2, 2).locator('.ezb-kazanc').waitFor();
  assert.ok(await oge(2, 2).evaluate(e => e.classList.contains('tam')));

  adim('sürükle-bırak: bugünün sayfasında sürükleyerek ve dokunarak');
  await s.goto(SAYFA + '#/gun/' + gunAnahtari(0));
  await s.waitForSelector('h1:has-text("Cumhuriyet ve Milli Marş")');
  await s.click('button[data-mod=surukle]');
  const cumhuriyet = oge(1, 2);
  await cumhuriyet.locator('.ezb-havuz .ezb-parca').first().waitFor();
  const dogrular = ['29 Ekim 1923', 'Mustafa Kemal Atatürk', 'İsmet İnönü'];
  assert.strictEqual(await cumhuriyet.locator('.ezb-havuz .ezb-parca').count(), 3 + 2, '2 çeldirici parça');
  // 1) sürükle: 2. parçayı 2. boşluğa
  await cumhuriyet.scrollIntoViewIfNeeded();
  let kaynak = await cumhuriyet.locator('.ezb-havuz .ezb-parca', { hasText: dogrular[1] }).boundingBox();
  let hedef = await cumhuriyet.locator('.ezb-yuva[data-i="1"]').boundingBox();
  await s.mouse.move(kaynak.x + kaynak.width / 2, kaynak.y + kaynak.height / 2);
  await s.mouse.down();
  await s.mouse.move(hedef.x + hedef.width / 2, hedef.y + hedef.height / 2, { steps: 12 });
  await s.mouse.up();
  await cumhuriyet.locator('.ezb-yuva[data-i="1"] .ezb-parca').waitFor();
  assert.strictEqual((await cumhuriyet.locator('.ezb-yuva[data-i="1"]').textContent()).trim(), dogrular[1]);
  // 2) dokun: aktif boşluk (ilk boş = 0) → parçaya dokun
  await cumhuriyet.locator('.ezb-havuz .ezb-parca:has-text("29 Ekim 1923")').click();
  assert.strictEqual((await cumhuriyet.locator('.ezb-yuva[data-i="0"]').textContent()).trim(), dogrular[0]);
  // 3) yanlış parçayı son boşluğa koy, sonra kontrol
  const celdirici = (await cumhuriyet.locator('.ezb-havuz .ezb-parca').allTextContents()).find(t => t !== 'İsmet İnönü');
  await cumhuriyet.locator('.ezb-havuz .ezb-parca:text-is("' + celdirici + '")').click();
  await cumhuriyet.locator('button:has-text("Kontrol Et")').click();
  await cumhuriyet.locator('.ezb-kazanc').waitFor();
  assert.ok((await cumhuriyet.textContent()).includes('2 / 3 doğru'));
  assert.ok((await cumhuriyet.locator('.ezb-kazanc').textContent()).includes('+10 puan'), '2 × 10 × 0.5');
  await cumhuriyet.locator('button:has-text("Yanlışları Tekrarla")').click();
  await cumhuriyet.locator('.ezb-havuz .ezb-parca:text-is("İsmet İnönü")').click();
  await cumhuriyet.locator('button:has-text("Kontrol Et")').click();
  await cumhuriyet.locator('.ezb-oge-sonuc:has-text("Doğru!")').waitFor();

  adim('başlıklandırma: paragrafın başlığını seçenekler arasından seçme');
  const paragraf = oge(2, 1);
  await paragraf.scrollIntoViewIfNeeded();
  const secenekler = await paragraf.locator('.ezb-havuz .ezb-parca').allTextContents();
  assert.strictEqual(secenekler.length, 4, 'doğru başlık + 3 başlık seçeneği');
  assert.ok(secenekler.includes('Fotosentez') && secenekler.includes('Deprem'), 'önce aynı günün başlıkları');
  await paragraf.locator('.ezb-havuz .ezb-parca:text-is("Deprem")').click();
  await foto('09-basliklandirma-surukle');
  await paragraf.locator('.ezb-yuva .ezb-parca').click(); // geri al
  await paragraf.locator('.ezb-havuz .ezb-parca:text-is("Fotosentez")').click();
  await paragraf.locator('button:has-text("Kontrol Et")').click();
  await paragraf.locator('.ezb-oge-sonuc:has-text("Doğru!")').waitFor();
  assert.ok((await s.textContent('#ezb-gun-ozet')).includes('2 / 5 içerik kontrol edildi'));

  adim('soru: yazarak alternatif cevap (dünün 3. bölümü)');
  await s.click('.ezb-gun-ust-satir a[data-yon=onceki]');
  await s.waitForSelector('h1:has-text("Fen ve Genel Kültür")');
  await s.click('button[data-mod=yazma]');
  await oge(3, 4).locator('.ezb-bosluk-girdi').fill('pasifik okyanusu');
  await oge(3, 4).locator('button:has-text("Kontrol Et")').click();
  await oge(3, 4).locator('.ezb-oge-sonuc:has-text("Doğru!")').waitFor();
  await oge(3, 4).locator('.ezb-kazanc').waitFor();

  adim('profil, liderlik, gece modu, eski adres');
  await s.goto(SAYFA + '#/profil');
  await s.waitForSelector('.ezb-tablo td:has-text("20.11.2025 · Boşluk Doldurma · Osmanlı Devleti")');
  assert.strictEqual(await s.locator('.ezb-tablo tbody tr').count(), 10); // 2 + 3 (toplu) + 1 + 2 + 1 + 1
  await foto('10-profil');
  await s.goto(SAYFA + '#/liderlik');
  await s.waitForSelector('.ezb-kursu');
  assert.ok((await s.textContent('.ezb-tablo')).includes('Deneme Öğrenci (sen)'));
  await s.click('button[aria-label="Gece moduna geç"]');
  assert.strictEqual(await s.getAttribute('html', 'data-ezb-tema'), 'koyu');
  await foto('11-liderlik-gece');
  await s.goto(SAYFA + '#/gunler');
  await s.waitForSelector('.ezb-gun-karti');
  assert.strictEqual(await s.getAttribute('html', 'data-ezb-tema'), 'koyu', 'tema hatırlanır');
  await foto('12-gunler-gece');
  const ilkId = await s.evaluate(() => JSON.parse(localStorage.getItem('ezb_veri_ogrenci')).metinler[0].id);
  await s.goto(SAYFA + '#/calis/' + encodeURIComponent(ilkId));
  await s.waitForFunction(id => location.hash.indexOf('#/gun/') === 0 && location.hash.endsWith('/' + id), ilkId);
  await s.waitForSelector('.ezb-oge.ezb-vurgu');
  await s.click('button[data-mod=ezber]');
  await s.click('.ezb-gun-araclari button:has-text("Tümünü Göster")');
  await foto('13-gun-ezber-gece');

  // ---- telefon görünümü
  adim('telefon görünümü');
  const tel = await tarayici.newContext(Object.assign({}, require('playwright').devices['iPhone 13']));
  const t = await tel.newPage();
  t.on('pageerror', e => hatalar.push('telefon pageerror: ' + e.message));
  await t.goto(SAYFA);
  await t.fill('#ezb-kullanici', 'ayse');
  await t.fill('#ezb-sifre', '1234');
  await t.click('button[type=submit]');
  await t.waitForSelector('.ezb-gun-karti');
  assert.ok(await t.isVisible('.ezb-alt-menu'));
  if (GORUNTU) await t.screenshot({ path: path.join(GORUNTU, '14-telefon-gunler.png') });
  await t.click('.ezb-gun-karti:has-text("Fen ve Genel Kültür")');
  await t.click('button[data-mod=surukle]');
  await t.locator('.ezb-oge').first().locator('.ezb-havuz .ezb-parca:text-is("kloroplast")').tap();
  const telMetin = await t.locator('.ezb-oge').first().locator('.ezb-calisma-metni').textContent();
  assert.ok(telMetin.includes('kloroplast'), telMetin + ' | havuz: ' + await t.locator('.ezb-oge').first().locator('.ezb-havuz').textContent());
  if (GORUNTU) await t.screenshot({ path: path.join(GORUNTU, '15-telefon-surukle.png') });
  await t.locator('.ezb-oge-baslik').first().scrollIntoViewIfNeeded();
  if (GORUNTU) await t.screenshot({ path: path.join(GORUNTU, '16-telefon-basliklandirma.png') });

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
