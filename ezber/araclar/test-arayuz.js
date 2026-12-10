/*
 * Arayüz testi (Playwright): önce derleyin, sonra çalıştırın:
 *   node ezber/araclar/derle.js && node ezber/araclar/test-arayuz.js [ekran-goruntusu-klasoru]
 * onizleme.html (demo) üzerinde yönetici ve katılımcı akışlarını uçtan uca dener.
 */
'use strict';
const path = require('path');
const fs = require('fs');
const assert = require('assert');
const { chromium, devices } = require('playwright');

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
  const depo = () => s.evaluate(() => JSON.parse(localStorage.getItem('ezb_demo_depo_v3')));
  const metinSatirlari = async () => (await depo()).sayfalar.find(x => x.ad === 'Metinler').veri;
  const sonSatir = async () => { const v = await metinSatirlari(); return v[v.length - 1].slice(0, 7).map(x => typeof x === 'string' ? x.replace(/^'/, '') : x); };
  const oge = (bolum, sira) => s.locator('.ezb-bolum').nth(bolum - 1).locator('.ezb-oge').nth(sira - 1);
  const onayla = async metin => {
    await s.click('.ezb-eylemler button:has-text("Onayla ve Kaydet"), .ezb-ozet-cubugu button:has-text("Onayla ve Kaydet")');
    if (metin) await s.waitForSelector('.ezb-pencere:has-text("' + metin + '")');
    await s.click('.ezb-pencere button:has-text("Onayla ve Kaydet")');
  };
  const GUN = '2025-11-20';

  await s.goto(SAYFA);
  await s.evaluate(() => { localStorage.clear(); });
  await s.goto(SAYFA);
  await s.waitForSelector('.ezb-giris');
  assert.ok((await s.textContent('.ezb-giris .ezb-logo')).includes('Sitenizin Adı'), 'site adı temadaki blog adından gelir');
  assert.ok((await s.textContent('.ezb-giris-slogan')).includes('test'), 'slogan: başlıklandırma yok, test var');
  const yazi = await s.evaluate(() => getComputedStyle(document.querySelector('.ezb-giris')).fontFamily);
  assert.ok(yazi.includes('Atkinson Hyperlegible Next'), yazi);
  await foto('01-giris');

  // ---- katılımcı kendi hesabını açar
  adim('hesap oluştur: doğrulama, alınmış ad, başarılı kayıt, Kullanıcılar sayfasına yazılır');
  assert.ok(await s.locator('.ezb-giris-not:has-text("unuttuysanız")').count(), 'şifremi unuttum notu');
  await s.click('button[role=tab]:has-text("Yönetici")');
  assert.strictEqual(await s.locator('.ezb-bag-dugme:has-text("Hesap oluşturun")').count(), 0, 'yönetici sekmesinde hesap oluşturma yok');
  assert.ok(await s.locator('.ezb-giris-not:has-text("site sahibi")').count());
  await s.click('button[role=tab]:has-text("Katılımcı")');
  await s.click('.ezb-bag-dugme:has-text("Hesap oluşturun")');
  await s.waitForSelector('h2:has-text("Hesap Oluştur")');
  await s.fill('#ezb-k-ad', 'Zeynep Kara');
  await s.fill('#ezb-k-kullanici', 'zeynep k');
  await s.fill('#ezb-k-sifre', '4321');
  await s.fill('#ezb-k-sifre2', '4321');
  await s.click('button[type=submit]');
  await s.waitForSelector('.ezb-giris-hata:has-text("boşluk olmasın")');
  await s.fill('#ezb-k-kullanici', 'Ogrenci');
  await s.fill('#ezb-k-sifre2', '4322');
  await s.click('button[type=submit]');
  await s.waitForSelector('.ezb-giris-hata:has-text("aynı değil")');
  await s.fill('#ezb-k-sifre2', '4321');
  await s.click('button[type=submit]');
  await s.waitForSelector('.ezb-giris-hata:has-text("alınmış")');
  await foto('01b-hesap-olustur');
  await s.fill('#ezb-k-kullanici', 'zeynep');
  await s.click('button[type=submit]');
  await s.waitForSelector('.ezb-ust');
  await s.waitForSelector('.ezb-bildirim:has-text("Hesabın hazır")');
  {
    const k = (await depo()).sayfalar.find(x => x.ad === 'Kullanıcılar').veri;
    const son = k[k.length - 1].map(x => typeof x === 'string' ? x.replace(/^'/, '') : x);
    assert.deepStrictEqual(son.slice(0, 4), ['zeynep', '4321', 'Zeynep Kara', 'Aktif']);
    assert.strictEqual(k[0][4], 'Kayıt Tarihi');
  }
  await s.click('button[title="Çıkış yap"]');
  await s.click('.ezb-pencere button:has-text("Çıkış yap")');
  await s.waitForSelector('.ezb-giris');
  await s.fill('#ezb-kullanici', 'Zeynep');
  await s.fill('#ezb-sifre', '4321');
  await s.click('button[type=submit]');
  await s.waitForSelector('.ezb-ust');
  await s.click('button[title="Çıkış yap"]');
  await s.click('.ezb-pencere button:has-text("Çıkış yap")');
  await s.waitForSelector('.ezb-giris');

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
  assert.strictEqual(await s.getAttribute('input[data-alan=tarih]', 'type'), 'date');
  assert.ok(await s.locator('button[data-yer=takvim].secili').count(), 'varsayılan: takvim günü');
  assert.strictEqual(await s.inputValue('input[data-alan=bolum]'), '1. Boşluk Doldurma');
  assert.deepStrictEqual(await s.locator('[aria-label="Tür"] button').allTextContents(), ['✏️ Boşluk Doldurma', '🔘 Test', '❓ Soru-Cevap', '📋 Toplu Ekle']);

  // ---- yeni boşluk doldurma metni: kelime ve harf harf işaretleme
  adim('boşluk: kelimeye tıklama, fareyle sürükleme, kelimenin bir kısmını harf harf seçme');
  const METIN = 'Osmanlı Devleti 1299 yılında Osman Bey tarafından Söğüt ve Domaniç çevresinde kuruldu. Başkenti önce Bursa, sonra Edirne ve en son İstanbul oldu. Osmanlılar zamanla güçlendi.';
  await s.fill('input[data-alan=tarih]', GUN);
  await s.waitForSelector('.ezb-ortak-alanlar .ezb-ipucu-yazi:has-text("ilk içeriği")');
  await s.fill('input[data-alan=gunBasligi]', 'Osmanlı Tarihi');
  await s.fill('input[data-alan=puan]', '4');
  await s.fill('textarea.ezb-metin-kutu', METIN);
  await s.click('button:has-text("İşaretlemeye Geç")');
  await s.waitForSelector('.ezb-isaret-alani');
  const harf = i => s.locator('.ezb-isaret-alani [data-k="' + i + '"]');
  const merkez = async i => { const r = await harf(i).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const surukle = async (a, b) => {
    await harf(a).scrollIntoViewIfNeeded();
    let [x, y] = await merkez(a);
    await s.mouse.move(x, y); await s.mouse.down();
    [x, y] = await merkez(Math.round((a + b) / 2)); await s.mouse.move(x, y, { steps: 4 });
    [x, y] = await merkez(b); await s.mouse.move(x, y, { steps: 4 });
    await s.mouse.up();
  };
  const isaretSay = n => s.waitForFunction(n => document.querySelectorAll('.ezb-isaret').length === n, n);
  const taslakKonum = () => s.evaluate(() => JSON.parse(localStorage.getItem('ezb_taslak')).konumlar);
  // tek kelimeye tıklama: kelimenin tamamı
  await harf(METIN.indexOf('1299') + 2).click();
  await harf(METIN.indexOf('Bursa') + 1).click();
  // fareyle iki kelime ("Osman Bey")
  const ob = METIN.indexOf('Osman Bey');
  await surukle(ob, ob + 8);
  await isaretSay(3);
  // "Osmanlılar" içinden yalnızca "Osmanlı" (harf harf)
  const ol = METIN.indexOf('Osmanlılar');
  await surukle(ol, ol + 6);
  await isaretSay(4);
  assert.strictEqual(await s.textContent('.ezb-ince-ayar-yazi b'), '«Osmanlı»', 'yeni boşluk ince ayar için seçili');
  // işaretliye dokun → ince ayar → kaldır
  await harf(METIN.indexOf('Bursa') + 2).click();
  await s.waitForSelector('.ezb-ince-ayar-yazi b:text-is("«Bursa»")');
  await s.click('.ezb-ince-ayar [data-ayar=kaldir]');
  await isaretSay(3);
  await harf(METIN.indexOf('Bursa')).click();
  await harf(METIN.indexOf('İstanbul') + 3).click();
  await isaretSay(5);
  // ince ayar: sonu iki harf sağa, sonra geri
  await harf(ol + 1).click();
  await s.waitForSelector('.ezb-ince-ayar-yazi b:text-is("«Osmanlı»")');
  await s.click('[data-ayar=son-sag]');
  await s.click('[data-ayar=son-sag]');
  await s.waitForSelector('.ezb-ince-ayar-yazi b:text-is("«Osmanlıla»")');
  await foto('02-yonetici-harf-harf-isaretleme');
  await s.click('[data-ayar=son-sol]');
  await s.click('[data-ayar=son-sol]');
  await s.waitForSelector('.ezb-ince-ayar-yazi b:text-is("«Osmanlı»")');
  await s.click('[data-ayar=tamam]');
  assert.strictEqual(await s.locator('.ezb-ince-ayar:visible').count(), 0);
  const cipler = await s.$$eval('.ezb-bosluk-cip .ezb-cip-yazi', e => e.map(x => x.textContent.replace(/^\d+\.\s*/, '')));
  assert.deepStrictEqual(cipler, ['1299', 'Osman Bey', 'Bursa', 'İstanbul', 'Osmanlı']);
  assert.deepStrictEqual((await taslakKonum()).slice(-1)[0], [ol, ol + 7]);
  assert.ok((await s.textContent('.ezb-ozet-cubugu')).includes('5 boşluk · boşluk başına 4 puan · toplam 20 puan'));

  adim('onayla ve kaydet → E-Tabloya tarih başta yazılır');
  await onayla('20.11.2025');
  await s.waitForSelector('.ezb-bildirim.basari:has-text("Kaydedildi")');
  let satirlar = await metinSatirlari();
  assert.deepStrictEqual(satirlar[0].slice(0, 7), ['Tarih (ya da set adı)', 'Günün Başlığı', 'Bölüm Başlığı', 'Metin / Soru', 'Boşluklar / Şıklar (doğrusu *) / Cevap', 'Puan (boşluk ya da soru başına)', 'Tür (Boşluk / Test / Soru)']);
  assert.deepStrictEqual(await sonSatir(), ['20.11.2025', 'Osmanlı Tarihi', '1. Boşluk Doldurma', METIN, '1299 | Osman Bey | Bursa | İstanbul | Osmanlı', 4, 'Boşluk']);
  assert.strictEqual(await s.inputValue('input[data-alan=tarih]'), GUN, 'tarih bir sonraki içerik için korunur');
  assert.strictEqual(await s.inputValue('input[data-alan=gunBasligi]'), 'Osmanlı Tarihi');

  adim('test: şıkları yaz, doğru şıkkı işaretle');
  await s.click('[aria-label="Tür"] button:has-text("Test")');
  assert.strictEqual(await s.inputValue('input[data-alan=bolum]'), '2. Test', 'bölüm türe göre önerilir');
  await s.fill('input[data-alan=puan]', '6');
  await s.fill('textarea[data-alan=metin]', 'Osmanlı Devleti\'ni kim kurdu?');
  const siklar = ['Orhan Gazi', 'Osman Bey', 'Ertuğrul Gazi', 'Fatih Sultan Mehmet'];
  for (let i = 0; i < 4; i++) await s.fill('input[data-sik="' + i + '"]', siklar[i]);
  await s.click('button:has-text("Şık ekle")');
  assert.strictEqual(await s.evaluate(() => document.activeElement.dataset.sik), '4', 'yeni şıkka odaklanır');
  await s.keyboard.type('Yavuz');
  await s.click('button[aria-label="E şıkkını sil"]');
  assert.strictEqual(await s.locator('.ezb-sik-satir').count(), 4);
  await s.click('.ezb-eylemler button:has-text("Onayla ve Kaydet")');
  await s.waitForSelector('.ezb-bildirim.hata:has-text("Doğru şıkkı işaretleyin")');
  await s.locator('.ezb-sik-satir').nth(1).locator('input[type=radio]').check();
  assert.ok(await s.locator('.ezb-sik-satir').nth(1).evaluate(e => e.classList.contains('dogru')));
  await foto('03-yonetici-test');
  await onayla('B) Osman Bey');
  await s.waitForSelector('.ezb-bildirim.basari:has-text("Test sorusu kaydedildi")');
  assert.deepStrictEqual(await sonSatir(), ['20.11.2025', 'Osmanlı Tarihi', '2. Test', 'Osmanlı Devleti\'ni kim kurdu?', 'Orhan Gazi | *Osman Bey | Ertuğrul Gazi | Fatih Sultan Mehmet', 6, 'Test']);
  assert.deepStrictEqual(await s.$$eval('input[data-sik]', e => e.map(x => x.value)), ['', '', '', ''], 'sonraki soru için şıklar boşalır');

  adim('yönetim: günlere göre içerik listesi ve "Bu güne ekle" ile toplu test ve toplu soru');
  await s.click('button[role=tab]:has-text("Günler ve İçerikler")');
  const gunKarti = s.locator('.ezb-yonetim-gun[data-gun="' + GUN + '"]');
  await gunKarti.waitFor();
  assert.ok((await gunKarti.textContent()).includes('Osmanlı Tarihi'));
  // kayıttan sonra liste arka planda yenilenir
  await s.waitForFunction(g => document.querySelectorAll('.ezb-yonetim-gun[data-gun="' + g + '"] .ezb-yonetim-bolum-ad').length === 2, GUN);
  assert.deepStrictEqual(await gunKarti.locator('.ezb-yonetim-bolum-ad').allTextContents(), ['1. Boşluk Doldurma', '2. Test']);
  assert.ok((await gunKarti.textContent()).includes('B) Osman Bey'), 'test özetinde doğru şık');
  await foto('04-yonetici-gunler');
  await gunKarti.locator('button:has-text("Bu güne ekle")').click();
  await s.click('[aria-label="Tür"] button:has-text("Toplu Ekle")');
  await s.click('[aria-label="Toplu eklenecek tür"] button:has-text("Test")');
  assert.strictEqual(await s.inputValue('input[data-alan=tarih]'), GUN);
  assert.strictEqual(await s.inputValue('input[data-alan=bolum]'), '2. Test');
  await s.fill('input[data-alan=puan]', '6');
  await s.fill('textarea[data-alan=toplu]', [
    '1. Osmanlı\'nın ilk başkenti neresidir?', 'A) İstanbul', 'B) Bursa', 'C) Edirne', 'Cevap: B', '',
    'İstanbul\'u fetheden padişah kimdir?', 'A) Yavuz Sultan Selim', '*B) Fatih Sultan Mehmet', 'C) Kanuni Sultan Süleyman', 'D) II. Murat', '',
    'Şıkları olmayan bozuk soru'
  ].join('\n'));
  await s.waitForSelector('text=2 test sorusu hazır · 1 soru atlanacak');
  await foto('05-yonetici-toplu-test');
  await onayla('2 test sorusu');
  await s.waitForSelector('.ezb-bildirim.basari:has-text("2 test sorusu")');
  satirlar = await metinSatirlari();
  assert.deepStrictEqual(satirlar[satirlar.length - 2].slice(3, 5).map(x => String(x).replace(/^'/, '')), ['Osmanlı\'nın ilk başkenti neresidir?', 'İstanbul | *Bursa | Edirne']);
  assert.deepStrictEqual(await sonSatir(), ['20.11.2025', 'Osmanlı Tarihi', '2. Test', 'İstanbul\'u fetheden padişah kimdir?', 'Yavuz Sultan Selim | *Fatih Sultan Mehmet | Kanuni Sultan Süleyman | II. Murat', 6, 'Test']);
  await s.click('[aria-label="Toplu eklenecek tür"] button:has-text("Soru-Cevap")');
  await s.fill('input[data-alan=bolum]', '3. Sorular');
  await s.fill('input[data-alan=puan]', '2');
  await s.fill('textarea[data-alan=toplu]', 'Osmanlı\'nın ilk başkenti? = Bursa\nİstanbul\'u fetheden padişah?\tFatih Sultan Mehmet\nbozuk satır');
  await s.waitForSelector('text=2 soru hazır · 1 satır anlaşılamadı');
  await onayla();
  await s.waitForSelector('.ezb-bildirim.basari:has-text("2 soru")');
  assert.deepStrictEqual(await sonSatir(), ['20.11.2025', 'Osmanlı Tarihi', '3. Sorular', 'İstanbul\'u fetheden padişah?', 'Fatih Sultan Mehmet', 2, 'Soru']);

  adim('serbest set: takvimden bağımsız içerik (A sütununda set adı)');
  await s.click('button[role=tab]:has-text("Günler ve İçerikler")');
  await s.click('.ezb-araclar button:has-text("Yeni Ekle")');
  await s.click('button[data-yer=serbest]');
  assert.strictEqual(await s.getAttribute('input[data-alan=tarih]', 'type'), 'text');
  assert.strictEqual(await s.locator('input[data-alan=gunBasligi]').count(), 0, 'sette günün başlığı yok');
  await s.click('[aria-label="Tür"] button:has-text("Soru-Cevap")');
  await s.fill('input[data-alan=tarih]', '');
  await s.fill('textarea[data-alan=metin]', 'Osmanlı Devleti\'nin kurucusu kimdir?');
  await s.fill('input[data-alan=cevap]', 'Osman Bey | Osman Gazi');
  await s.click('.ezb-eylemler button:has-text("Onayla ve Kaydet")');
  await s.waitForSelector('.ezb-bildirim.hata:has-text("Set adını yazın")');
  await s.fill('input[data-alan=tarih]', 'Osmanlı Seti');
  await s.waitForSelector('.ezb-ipucu-yazi:has-text("Yeni bir set")');
  await foto('06-yonetici-serbest-set');
  await onayla('Osmanlı Seti');
  await s.waitForSelector('.ezb-bildirim.basari:has-text("Soru kaydedildi")');
  assert.deepStrictEqual((await sonSatir()).slice(0, 5), ['Osmanlı Seti', '', '3. Soru-Cevap', 'Osmanlı Devleti\'nin kurucusu kimdir?', 'Osman Bey | Osman Gazi']);
  assert.ok(await s.locator('button[data-yer=serbest].secili').count(), 'set seçimi sonraki içerik için korunur');

  await s.click('button[role=tab]:has-text("Son Kayıtlar")');
  await s.waitForSelector('.ezb-tablo td:has-text("Ayşe Yılmaz")');
  await s.click('button[role=tab]:has-text("Puanlar")');
  await s.waitForSelector('.ezb-tablo td:has-text("mehmet")');

  adim('çıkış');
  await s.click('button[title="Çıkış yap"]');
  await s.click('.ezb-pencere button:has-text("Çıkış yap")');
  await s.waitForSelector('.ezb-giris');

  // ---- katılımcı
  adim('katılımcı: günler listesi (yalnızca tarihli günler) ve Serbest Çalışma şeridi');
  await s.click('button[role=tab]:has-text("Katılımcı")');
  await s.fill('#ezb-kullanici', 'ogrenci');
  await s.fill('#ezb-sifre', '1234');
  await s.click('button[type=submit]');
  await s.waitForSelector('.ezb-gun-karti');
  assert.deepStrictEqual(await s.$$eval('.ezb-gun-karti', e => e.map(x => x.dataset.gun)), [gunAnahtari(0), gunAnahtari(1), gunAnahtari(3), GUN]);
  assert.ok((await s.textContent('.ezb-serbest-serit')).includes('3 set'));
  assert.deepStrictEqual(await s.locator('.ezb-menu a').allTextContents(), ['📅 Günler', '🎯 Serbest', '🏆 Liderlik', '👤 Profilim']);
  const bugunKarti = await s.textContent('.ezb-gun-karti >> nth=0');
  assert.ok(bugunKarti.includes('📌 Bugün') && bugunKarti.includes('1. Boşluk Doldurma') && bugunKarti.includes('2. Test'), bugunKarti);
  await foto('07-katilimci-gunler');
  await s.fill('.ezb-arama input', 'osmanli');
  assert.strictEqual(await s.locator('.ezb-gun-karti').count(), 1);
  await s.click('.ezb-gun-karti');

  adim('gün sayfası: bölümler sırayla, ezber modu (testte doğru şık gizli)');
  await s.waitForSelector('h1:has-text("Osmanlı Tarihi")');
  assert.deepStrictEqual(await s.$$eval('.ezb-bolum-baslik', e => e.map(x => x.children[0].textContent + '. ' + x.children[1].textContent)), ['1. Boşluk Doldurma', '2. Test', '3. Sorular']);
  await s.click('button[data-mod=ezber]');
  await s.waitForSelector('.ezb-gizli');
  assert.strictEqual(await s.locator('.ezb-gizli.acik').count(), 0);
  await oge(1, 1).locator('.ezb-gizli[data-i="1"]').click();
  assert.strictEqual(await s.locator('.ezb-gizli.acik').count(), 1);
  await s.keyboard.press('Space'); // sıradakini aç (ilk boşluk)
  assert.strictEqual(await s.locator('.ezb-gizli.acik').count(), 2);
  assert.ok((await s.textContent('.ezb-gun-araclari')).includes('2 / 10 açık'));
  assert.strictEqual(await oge(2, 1).locator('.ezb-sik').count(), 4, 'ezberde şıklar görünür');
  assert.strictEqual(await oge(2, 1).locator('.ezb-sik.dogru').count(), 0);
  await oge(2, 1).locator('.ezb-gizli').click();
  assert.strictEqual((await oge(2, 1).locator('.ezb-sik.dogru').textContent()).trim(), 'BOsman Bey');
  assert.ok((await oge(2, 1).locator('.ezb-gizli').textContent()).includes('B) Osman Bey'));
  await s.click('.ezb-gun-araclari button:has-text("Tümünü Göster")');
  assert.strictEqual(await s.locator('.ezb-gizli.acik').count(), 10);
  await oge(2, 1).scrollIntoViewIfNeeded();
  await foto('08-gun-ezber-test');

  adim('yazarak: kelimenin bir kısmı olan boşluk, yanlışları tekrarla, Enter sonraki teste geçer');
  await s.click('button[data-mod=yazma]');
  const girdiler = oge(1, 1).locator('input.ezb-bosluk-girdi');
  assert.strictEqual(await girdiler.count(), 5);
  assert.ok((await oge(1, 1).locator('.ezb-calisma-metni').textContent()).includes('lar zamanla'), 'boşluktan sonra "lar" metinde kalır');
  await girdiler.nth(0).fill('1299');
  await girdiler.nth(0).press('Enter');
  assert.strictEqual(await s.evaluate(() => document.activeElement.dataset.i), '1');
  await girdiler.nth(1).fill('osman bey');
  await girdiler.nth(2).fill('Bursa.');
  await girdiler.nth(3).fill('Ankara');
  await girdiler.nth(4).fill('osmanlı');
  await oge(1, 1).locator('button:has-text("Kontrol Et")').click();
  await oge(1, 1).locator('.ezb-kazanc').waitFor();
  assert.ok((await oge(1, 1).textContent()).includes('4 / 5 doğru'));
  assert.ok((await oge(1, 1).locator('.ezb-kazanc').textContent()).includes('+16 puan'));
  await oge(1, 1).locator('button:has-text("Doğruları Göster")').click();
  await s.waitForSelector('.ezb-dogrusu:has-text("İstanbul")');
  await oge(1, 1).locator('button:has-text("Yanlışları Tekrarla")').click();
  assert.strictEqual(await girdiler.and(s.locator('[readonly]')).count(), 4);
  await oge(1, 1).locator('input.ezb-bosluk-girdi:not([readonly])').fill('istanbul');
  await oge(1, 1).locator('input.ezb-bosluk-girdi:not([readonly])').press('Enter');
  await oge(1, 1).locator('.ezb-kazanc').waitFor();
  assert.ok((await oge(1, 1).textContent()).includes('Doğru!'));
  assert.ok((await oge(1, 1).locator('.ezb-kazanc').textContent()).includes('+4 puan'), 'yalnızca önceki en iyiyi geçen kısım');
  assert.ok(await s.evaluate(() => document.activeElement.classList.contains('ezb-sik') && !!document.activeElement.closest('.ezb-oge-test')), 'Enter sonraki içeriğe (teste) geçer');
  await s.waitForFunction(() => document.getElementById('ezb-puan-rozet').textContent.trim() === '20');

  adim('test: klavyeyle şık seçme, yanlış → doğruyu göster → tekrar (12 saatte yalnız ilk deneme puan alır)');
  const t1 = oge(2, 1);
  await s.keyboard.press('c');
  assert.strictEqual(await t1.locator('.ezb-sik.secili').getAttribute('data-s'), '2');
  await t1.locator('button:has-text("Kontrol Et")').click();
  await t1.locator('.ezb-kazanc').waitFor();
  assert.ok((await t1.textContent()).includes('Yanlış'));
  assert.strictEqual(await t1.locator('.ezb-sik.yanlis').getAttribute('data-s'), '2');
  await t1.locator('button:has-text("Doğruları Göster")').click();
  assert.strictEqual(await t1.locator('.ezb-sik.dogru').getAttribute('data-s'), '1');
  await foto('09-test-yanlis');
  await t1.locator('button:has-text("Yanlışları Tekrarla")').click();
  assert.strictEqual(await t1.locator('.ezb-sik.secili').count(), 0);
  await s.keyboard.press('b');
  await t1.locator('button:has-text("Kontrol Et")').click();
  await t1.locator('.ezb-oge-sonuc:has-text("Doğru!")').waitFor();
  await t1.locator('.ezb-bilgi-kutusu').waitFor();
  assert.ok((await t1.locator('.ezb-bilgi-kutusu').textContent()).includes('ilk denemeye'));
  assert.ok((await t1.locator('.ezb-kazanc').textContent()).includes('+0 puan'));

  adim('test: yarı yarıya ipucu (yarım puan)');
  const t2 = oge(2, 2);
  await t2.locator('button:has-text("Yarı Yarıya")').click();
  assert.strictEqual(await t2.locator('.ezb-sik.elendi').count(), 1);
  assert.ok(await t2.locator('button:has-text("Yarı Yarıya")').isDisabled());
  assert.strictEqual(await t2.locator('.ezb-sik[data-s="1"].elendi').count(), 0, 'doğru şık elenmez');
  await t2.locator('.ezb-sik[data-s="1"]').click();
  await t2.locator('button:has-text("Kontrol Et")').click();
  await t2.locator('.ezb-kazanc').waitFor();
  assert.ok((await t2.textContent()).includes('Temel 3'), await t2.textContent());

  adim('"Tümünü Kontrol Et" ile kalanlar; boşlar atlanır');
  await oge(3, 1).locator('input.ezb-bosluk-girdi').fill('bursa');
  await s.click('#ezb-gun-ozet button:has-text("Tümünü Kontrol Et")');
  await s.waitForSelector('.ezb-bildirim:has-text("2 boş içerik atlandı")');
  await s.waitForFunction(() => !document.querySelector('#ezb-gun-ozet').textContent.includes('hesaplanıyor'));
  assert.ok(await oge(3, 1).evaluate(e => e.classList.contains('tam')));
  const ozet = await s.textContent('#ezb-gun-ozet');
  assert.ok(ozet.includes('4 / 6 içerik kontrol edildi'), ozet);
  await foto('10-gun-yazma-sonuc');

  adim('sürükle-bırak: bugünün sayfasında; test bu modda da tam puan');
  await s.goto(SAYFA + '#/gun/' + gunAnahtari(0));
  await s.waitForSelector('h1:has-text("Cumhuriyet ve Milli Marş")');
  await s.click('button[data-mod=surukle]');
  const cumhuriyet = oge(1, 2);
  await cumhuriyet.locator('.ezb-havuz .ezb-parca').first().waitFor();
  const dogrular = ['29 Ekim 1923', 'Mustafa Kemal Atatürk', 'İsmet İnönü'];
  assert.strictEqual(await cumhuriyet.locator('.ezb-havuz .ezb-parca').count(), 3 + 2, '2 çeldirici parça');
  await cumhuriyet.scrollIntoViewIfNeeded();
  const kaynak = await cumhuriyet.locator('.ezb-havuz .ezb-parca', { hasText: dogrular[1] }).boundingBox();
  const hedef = await cumhuriyet.locator('.ezb-yuva[data-i="1"]').boundingBox();
  await s.mouse.move(kaynak.x + kaynak.width / 2, kaynak.y + kaynak.height / 2);
  await s.mouse.down();
  await s.mouse.move(hedef.x + hedef.width / 2, hedef.y + hedef.height / 2, { steps: 12 });
  await s.mouse.up();
  await cumhuriyet.locator('.ezb-yuva[data-i="1"] .ezb-parca').waitFor();
  assert.strictEqual((await cumhuriyet.locator('.ezb-yuva[data-i="1"]').textContent()).trim(), dogrular[1]);
  await cumhuriyet.locator('.ezb-havuz .ezb-parca:has-text("29 Ekim 1923")').click();
  assert.strictEqual((await cumhuriyet.locator('.ezb-yuva[data-i="0"]').textContent()).trim(), dogrular[0]);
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
  const test = oge(2, 1);
  await test.scrollIntoViewIfNeeded();
  assert.strictEqual(await test.locator('.ezb-havuz').count(), 0, 'testte parça havuzu yok');
  await test.locator('.ezb-sik:has-text("1921")').click();
  await test.locator('button:has-text("Kontrol Et")').click();
  await test.locator('.ezb-kazanc').waitFor();
  const testSonuc = await test.locator('.ezb-oge-sonuc').textContent();
  assert.ok(testSonuc.includes('Temel 10') && !testSonuc.includes('×0.5'), testSonuc);

  adim('soru: yazarak alternatif cevap (dünün 3. bölümü)');
  await s.click('.ezb-gun-ust-satir a[data-yon=onceki]');
  await s.waitForSelector('h1:has-text("Fen ve Genel Kültür")');
  await s.click('button[data-mod=yazma]');
  await oge(3, 4).locator('.ezb-bosluk-girdi').fill('pasifik okyanusu');
  await oge(3, 4).locator('button:has-text("Kontrol Et")').click();
  await oge(3, 4).locator('.ezb-oge-sonuc:has-text("Doğru!")').waitFor();
  await oge(3, 4).locator('.ezb-kazanc').waitFor();

  adim('serbest çalışma: setler, kelimenin bir kısmı olan boşluk, setler arası geçiş');
  await s.click('.ezb-menu a:has-text("Serbest")');
  await s.waitForSelector('h1:has-text("Serbest Çalışma")');
  assert.strictEqual(await s.getAttribute('.ezb-menu a:has-text("Serbest")', 'class'), 'secili');
  assert.deepStrictEqual(await s.locator('.ezb-gun-karti h3').allTextContents(), ['Genel Kültür', 'İngilizce Kelimeler', 'Osmanlı Seti']);
  await foto('11-serbest');
  await s.click('.ezb-gun-karti:has-text("Genel Kültür")');
  await s.waitForSelector('h1:has-text("Genel Kültür")');
  assert.strictEqual(await s.getAttribute('.ezb-menu a:has-text("Serbest")', 'class'), 'secili', 'set sayfası Serbest altında');
  assert.strictEqual((await s.textContent('.ezb-gun-ust-satir .ezb-geri')).trim(), '← Serbest Çalışma');
  assert.ok((await s.textContent('.ezb-gun-ust-satir a[data-yon=sonraki]')).includes('İngilizce'));
  assert.strictEqual(await s.locator('.ezb-gun-ust-satir a[data-yon=onceki]').count(), 0);
  await s.click('button[data-mod=yazma]');
  const heli = s.locator('.ezb-oge:has-text("havada asılı")');
  const hg = heli.locator('input.ezb-bosluk-girdi');
  await hg.nth(0).fill('helikopter');
  await hg.nth(1).fill('uçak');
  await hg.nth(2).fill('pist');
  await heli.locator('button:has-text("Kontrol Et")').click();
  await heli.locator('.ezb-oge-sonuc:has-text("Doğru!")').waitFor();
  assert.ok((await heli.locator('.ezb-kazanc').textContent()).includes('puan'));

  adim('karışık tur: tür ve sayı seç, tur oluştur, çöz');
  await s.click('.ezb-geri');
  await s.waitForSelector('h1:has-text("Serbest Çalışma")');
  await s.click('[data-tur-ayar="tur:test"]');
  await s.waitForSelector('[data-tur-ayar="tur:test"].secili');
  assert.ok((await s.textContent('.ezb-tur-kart')).includes('12 uygun içerik'));
  await s.click('button:has-text("Turu Başlat")');
  await s.waitForSelector('h1:has-text("Karışık Tur")');
  assert.strictEqual(await s.locator('.ezb-oge').count(), 10);
  assert.deepStrictEqual(await s.$$eval('.ezb-bolum-baslik > span:nth-child(2)', e => e.map(x => x.textContent)), ['Test']);
  assert.strictEqual(await s.locator('.ezb-oge-test').count(), 10);
  assert.strictEqual(await s.getAttribute('.ezb-menu a:has-text("Serbest")', 'class'), 'secili');
  await s.click('button[data-mod=yazma]');
  const ilkTur = s.locator('.ezb-oge').first();
  await ilkTur.locator('.ezb-sik').first().click();
  await ilkTur.locator('button:has-text("Kontrol Et")').click();
  await ilkTur.locator('.ezb-oge-sonuc').waitFor();
  await foto('12-karisik-tur');
  await s.reload();
  await s.waitForSelector('h1:has-text("Karışık Tur")');
  assert.strictEqual(await s.locator('.ezb-oge').count(), 10, 'tur sayfa yenilenince korunur');

  adim('okuma ayarları: yazı boyutu, geniş harf aralığı, yazı tipi');
  await s.click('button[aria-label="Okuma ayarları"]');
  await s.waitForSelector('.ezb-okuma-panel');
  await s.click('[data-okuma="boyut:2"]');
  await s.click('[data-okuma="genis:true"]');
  assert.strictEqual(await s.getAttribute('html', 'data-ezb-boyut'), '2');
  assert.strictEqual(await s.getAttribute('html', 'data-ezb-aralik'), 'genis');
  await foto('13-okuma-ayarlari');
  await s.keyboard.press('Escape');
  assert.strictEqual(await s.locator('.ezb-okuma-panel').count(), 0);
  await s.reload();
  await s.waitForSelector('.ezb-oge');
  assert.strictEqual(await s.getAttribute('html', 'data-ezb-aralik'), 'genis', 'ayar hatırlanır');
  const harfAraligi = await s.evaluate(() => getComputedStyle(document.querySelector('.ezb-oge-govde')).letterSpacing);
  assert.notStrictEqual(harfAraligi, 'normal');
  await s.click('button[aria-label="Okuma ayarları"]');
  await s.click('[data-okuma="yazi:nunito"]');
  assert.strictEqual(await s.getAttribute('html', 'data-ezb-yazi'), 'nunito');
  assert.strictEqual(await s.locator('link[data-ezb-yazi-yukle]').count(), 1, 'Nunito yalnızca seçilince yüklenir');
  await s.click('[data-okuma="yazi:atkinson"]');
  await s.click('[data-okuma="boyut:1"]');
  await s.click('[data-okuma="genis:false"]');
  await s.mouse.click(5, 450); // dışarı tıklayınca kapanır
  assert.strictEqual(await s.locator('.ezb-okuma-panel').count(), 0);
  assert.strictEqual(await s.getAttribute('html', 'data-ezb-yazi'), null);

  adim('profil, liderlik, gece modu, eski adres');
  await s.goto(SAYFA + '#/profil');
  await s.waitForSelector('.ezb-tablo td:has-text("20.11.2025 · Boşluk Doldurma · Osmanlı Devleti")');
  assert.ok((await s.textContent('.ezb-tablo')).includes('Test'), 'testler profilde');
  await foto('14-profil');
  await s.goto(SAYFA + '#/liderlik');
  await s.waitForSelector('.ezb-kursu');
  assert.ok((await s.textContent('.ezb-tablo')).includes('Deneme Öğrenci (sen)'));
  await s.click('button[aria-label="Gece moduna geç"]');
  assert.strictEqual(await s.getAttribute('html', 'data-ezb-tema'), 'koyu');
  await s.goto(SAYFA + '#/gunler');
  await s.waitForSelector('.ezb-gun-karti');
  assert.strictEqual(await s.getAttribute('html', 'data-ezb-tema'), 'koyu', 'tema hatırlanır');
  await foto('15-gunler-gece');
  const ilkId = await s.evaluate(() => JSON.parse(localStorage.getItem('ezb_veri_ogrenci')).metinler[0].id);
  await s.goto(SAYFA + '#/calis/' + encodeURIComponent(ilkId));
  await s.waitForFunction(id => location.hash.indexOf('#/gun/') === 0 && location.hash.endsWith('/' + id), ilkId);
  await s.waitForSelector('.ezb-oge.ezb-vurgu');
  await s.click('button[data-mod=ezber]');
  await s.click('.ezb-gun-araclari button:has-text("Tümünü Göster")');
  await oge(2, 1).scrollIntoViewIfNeeded();
  await foto('16-gun-ezber-gece');

  // ---- telefon görünümü
  adim('telefon: alt menü, sürükle-bırak, test');
  const tel = await tarayici.newContext(Object.assign({}, devices['iPhone 13']));
  const t = await tel.newPage();
  global.sonSayfa = t;
  t.on('pageerror', e => hatalar.push('telefon pageerror: ' + e.message));
  const tfoto = async ad => { if (GORUNTU) await t.screenshot({ path: path.join(GORUNTU, ad + '.png') }); };
  await t.goto(SAYFA);
  await t.fill('#ezb-kullanici', 'ayse');
  await t.fill('#ezb-sifre', '1234');
  await t.click('button[type=submit]');
  await t.waitForSelector('.ezb-gun-karti');
  assert.ok(await t.isVisible('.ezb-alt-menu'));
  assert.strictEqual(await t.locator('.ezb-alt-menu a').count(), 4);
  await tfoto('17-telefon-gunler');
  await t.click('.ezb-gun-karti:has-text("Fen ve Genel Kültür")');
  await t.click('button[data-mod=surukle]');
  await t.locator('.ezb-oge').first().locator('.ezb-havuz .ezb-parca:text-is("kloroplast")').tap();
  const telMetin = await t.locator('.ezb-oge').first().locator('.ezb-calisma-metni').textContent();
  assert.ok(telMetin.includes('kloroplast'), telMetin);
  await t.click('button[data-mod=yazma]');
  const telTest = t.locator('.ezb-oge-test').first();
  await telTest.locator('.ezb-sik').nth(1).tap();
  await telTest.scrollIntoViewIfNeeded();
  await tfoto('18-telefon-test');
  await t.click('.ezb-alt-menu a:has-text("Serbest")');
  await t.waitForSelector('h1:has-text("Serbest Çalışma")');
  await tfoto('19-telefon-serbest');

  adim('telefon: yönetici basılı tutup harf harf işaretler');
  await t.click('button[title="Çıkış yap"]');
  await t.click('.ezb-pencere button:has-text("Çıkış yap")');
  await t.click('button[role=tab]:has-text("Yönetici")');
  await t.fill('#ezb-kullanici', 'yonetici');
  await t.fill('#ezb-sifre', '1234');
  await t.click('button[type=submit]');
  await t.waitForSelector('h1:has-text("Yönetim Paneli")');
  await t.fill('textarea.ezb-metin-kutu', 'Helikopterler havada asılı kalabilir.');
  await t.click('button:has-text("İşaretlemeye Geç")');
  const alan = t.locator('.ezb-isaret-alani');
  await alan.scrollIntoViewIfNeeded();
  const cdp = await tel.newCDPSession(t);
  const nokta = async i => { const r = await t.locator('.ezb-isaret-alani [data-k="' + i + '"]').boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  // hızlı kaydırma sayfayı kaydırır, işaretlemez
  let p = await nokta(14);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x, y: p.y - 60 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await t.waitForTimeout(400);
  assert.strictEqual(await t.locator('.ezb-isaret').count(), 0, 'kaydırma işaretlemez');
  await alan.scrollIntoViewIfNeeded();
  // basılı tut, harf harf kaydır: "Helikopterler" içinden "Helikopter"
  p = await nokta(0);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] });
  await t.waitForTimeout(450);
  for (const i of [3, 6, 9]) { p = await nokta(i); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] }); await t.waitForTimeout(40); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await t.waitForSelector('.ezb-ince-ayar-yazi b:text-is("«Helikopter»")');
  // kısa dokunuş: kelimenin tamamı
  await t.locator('.ezb-isaret-alani [data-k="16"]').tap();
  await t.waitForSelector('.ezb-ince-ayar-yazi b:text-is("«havada»")');
  assert.deepStrictEqual(await t.evaluate(() => JSON.parse(localStorage.getItem('ezb_taslak')).konumlar), [[0, 10], [14, 20]]);
  await tfoto('20-telefon-harf-harf');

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
