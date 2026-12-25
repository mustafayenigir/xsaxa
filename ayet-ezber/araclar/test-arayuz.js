/*
 * Arayüz testi (Playwright): önce derleyin, sonra çalıştırın:
 *   node ayet-ezber/araclar/derle.js && node ayet-ezber/araclar/test-arayuz.js [ekran-goruntusu-klasoru]
 * onizleme.html (demo) üzerinde katılımcı ve yönetici akışlarını uçtan uca dener.
 */
'use strict';
const path = require('path');
const fs = require('fs');
const assert = require('assert');
const { chromium, devices } = require('playwright');

const SAYFA = 'file://' + path.join(__dirname, '..', 'onizleme.html');
const GORUNTU = process.argv[2] || null;
if (GORUNTU) fs.mkdirSync(GORUNTU, { recursive: true });

const sade = x => String(x).toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]/gu, '');
const temiz = x => (typeof x === 'string' ? x.replace(/^'/, '') : x);

(async () => {
  const tarayici = await chromium.launch();
  const hatalar = [];
  const baglam = await tarayici.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const s = await baglam.newPage();
  global.sonSayfa = s;
  s.on('pageerror', e => hatalar.push('pageerror: ' + e.message));
  s.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) hatalar.push('console: ' + m.text()); });
  const foto = async (ad, tam) => { if (GORUNTU) await s.screenshot({ path: path.join(GORUNTU, ad + '.png'), fullPage: !!tam }); };
  const adim = ad => console.log('  • ' + ad);

  const depo = () => s.evaluate(() => JSON.parse(localStorage.getItem('aye_demo_depo_v4')));
  const sayfaVeri = async ad => (await depo()).sayfalar.find(x => x.ad === ad).veri;
  const sonSatir = async ad => { const v = await sayfaVeri(ad); return v[v.length - 1].map(temiz); };
  const ayetDugme = no => s.locator('.aye-ayet-izgara .aye-ayet-dugme', { hasText: new RegExp('^' + no + '$') });
  const bilgi = () => s.textContent('.aye-secim-bilgi');
  // ipucu düğmesine sonuç ekranı gelene dek bas (düğme her basışta yeniden çizilir)
  const ipucuylaBitir = async yazi => {
    while (!(await s.locator('.aye-sonuc').count())) {
      await s.evaluate(y => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes(y)); if (b) b.click(); }, yazi);
      await s.waitForTimeout(40);
    }
  };
  const girisYap = async (sayfa, kullanici, sifre, rol) => {
    await sayfa.click(rol === 'yonetici' ? 'button[role=tab]:has-text("Yönetici")' : 'button[role=tab]:has-text("Katılımcı")');
    await sayfa.fill('#ezb-kullanici', kullanici);
    await sayfa.fill('#ezb-sifre', sifre);
    await sayfa.click('button[type=submit]');
    await sayfa.waitForSelector('.ezb-ust');
  };
  const cikis = async sayfa => {
    await sayfa.click('button[title="Çıkış yap"]');
    await sayfa.click('.ezb-pencere button:has-text("Çıkış yap")');
    await sayfa.waitForSelector('.ezb-giris');
  };

  await s.goto(SAYFA);
  await s.evaluate(() => { localStorage.clear(); });
  await s.goto(SAYFA);
  await s.waitForSelector('.ezb-giris');
  assert.ok((await s.textContent('.ezb-giris .ezb-logo')).includes('Sitenizin Adı'), 'site adı temadaki blog adından gelir');
  assert.ok((await s.textContent('.ezb-giris-slogan')).includes('ayet ayet'), 'slogan');
  await foto('01-giris');

  // ---------------------------------------------------------------- hesap oluşturma
  adim('hesap oluştur: doğrulama, alınmış ad, başarılı kayıt → Kullanıcılar sayfası');
  await s.click('button[role=tab]:has-text("Yönetici")');
  assert.strictEqual(await s.locator('.ezb-bag-dugme:has-text("Hesap oluşturun")').count(), 0, 'yönetici hesabı açılamaz');
  await s.click('button[role=tab]:has-text("Katılımcı")');
  await s.click('.ezb-bag-dugme:has-text("Hesap oluşturun")');
  await s.waitForSelector('h2:has-text("Hesap Oluştur")');
  assert.strictEqual(await s.locator('text=/[Pp]uan|[Ll]ider/').count(), 0, 'kayıt ekranında puan/liderlik sözü yok');
  await s.fill('#ezb-k-ad', 'Zeynep Kara');
  await s.fill('#ezb-k-kullanici', 'zeynep k');
  await s.fill('#ezb-k-sifre', '4321');
  await s.fill('#ezb-k-sifre2', '4321');
  await s.click('button[type=submit]');
  await s.waitForSelector('.ezb-giris-hata:has-text("boşluk olmasın")');
  await s.fill('#ezb-k-kullanici', 'Ogrenci');
  await s.click('button[type=submit]');
  await s.waitForSelector('.ezb-giris-hata:has-text("alınmış")');
  await s.fill('#ezb-k-kullanici', 'zeynep');
  await s.click('button[type=submit]');
  await s.waitForSelector('.ezb-bildirim:has-text("Hesabın hazır")');
  assert.deepStrictEqual((await sonSatir('Kullanıcılar')).slice(0, 4), ['zeynep', '4321', 'Zeynep Kara', 'Aktif']);

  // ---------------------------------------------------------------- ana sayfa
  adim('ana sayfa: üst başlık E-Tablodan, bölüm kartları, menü (puan/liderlik yok)');
  await s.waitForSelector('.aye-bolum-karti');
  assert.strictEqual((await s.textContent('.aye-ust-baslik')).trim(), 'Ayet Ayet Ezber');
  assert.deepStrictEqual(await s.locator('.ezb-menu a').allTextContents(), ['📖 Bölümler', '📅 Bugün', '🕒 Çalışmalarım']);
  assert.ok((await s.textContent('.aye-bugun-karti')).includes('3 ayet sizi bekliyor'), 'yeni katılımcı: bugün 3 yeni ayet');
  assert.deepStrictEqual((await s.locator('.aye-bugun-karti .aye-kutu-rozet').allTextContents()).map(x => x.trim()), ['İlk defa 3']);
  const kartlar = await s.locator('.aye-bolum-karti .aye-bolum-ad').allTextContents();
  assert.deepStrictEqual(kartlar, ['1. Bölüm', '2. Bölüm']);
  assert.ok((await s.textContent('.aye-bolum-karti >> nth=0')).includes('7 ayet'));
  assert.strictEqual(await s.locator('.aye-devam').count(), 0, 'ilk girişte "devam" kartı yok');
  assert.strictEqual(await s.locator('text=/[Pp]uan|[Ll]ider/').count(), 0, 'puan ve liderlik yok');
  await foto('02-ana-sayfa', true);

  adim('üst başlık E-Tablodaki "Ayarlar" sayfasından değişir');
  await s.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('aye_demo_depo_v4'));
    const a = d.sayfalar.find(x => x.ad === 'Ayarlar').veri;
    a.find(r => r[0] === 'Üst Başlık')[1] = 'Kur\'an Ezber Halkası';
    localStorage.setItem('aye_demo_depo_v4', JSON.stringify(d));
  });
  await s.reload();
  await s.waitForSelector('.aye-ust-baslik:text-is("Kur\'an Ezber Halkası")');

  // ---------------------------------------------------------------- aralık seçimi
  adim('bölüm: ilk ve son ayete dokunarak aralık, ters sırada seçim, Tümü, Temizle');
  await s.click('.aye-bolum-karti[data-bolum="1"]');
  await s.waitForSelector('.aye-ayet-dugme');
  assert.strictEqual(await s.locator('.aye-ayet-dugme').count(), 7);
  assert.ok((await bilgi()).includes('Henüz ayet seçilmedi'));
  assert.strictEqual(await s.locator('.aye-calisma-karti.kapali[aria-disabled=true]').count(), 3, 'seçim yokken çalışmalar kapalı');
  await ayetDugme(5).click();
  assert.ok(await ayetDugme(5).evaluate(e => e.classList.contains('bekliyor')), 'ilk dokunuş bekler');
  assert.ok((await bilgi()).includes('son ayete dokunun'));
  await ayetDugme(3).click();
  assert.strictEqual((await bilgi()).trim(), '3–5. ayetler · 3 ayet seçildi');
  assert.strictEqual(await s.locator('.aye-ayet-dugme.secili').count(), 3);
  assert.strictEqual(await s.locator('.aye-onizleme .aye-ayet').count(), 3, 'seçilen ayetler önizlenir');
  await s.click('button:has-text("Metni gizle")');
  assert.ok(await s.locator('.aye-onizleme.gizli').count());
  await s.click('button:has-text("Metni göster")');
  await s.click('[data-secim=tumu]');
  assert.strictEqual((await bilgi()).trim(), '1–7. ayetler · 7 ayet seçildi');
  await s.click('[data-secim=temizle]');
  assert.strictEqual(await s.locator('.aye-ayet-dugme.secili').count(), 0);
  await ayetDugme(2).click();
  await ayetDugme(3).click();
  assert.strictEqual((await bilgi()).trim(), '2–3. ayetler · 2 ayet seçildi');
  await foto('03-aralik-secimi', true);

  // ---------------------------------------------------------------- 1) boşluklar
  adim('boşlukları doldurun: yönetici boşlukları, yanlış → salla, 2 yanlış → Göster, sonuç kaydı');
  await s.click('[data-calisma=bosluk]');
  await s.waitForSelector('.aye-bosluk');
  assert.ok((await s.textContent('h1')).includes('Boşlukları doldurun'));
  assert.ok((await s.textContent('.aye-yonerge')).length > 10);
  assert.strictEqual(await s.locator('.aye-bosluk').count(), 5, '2. ayette 3, 3. ayette 2 boşluk (yönetici seçti)');
  const kelimeler = () => s.locator('.aye-havuz .aye-kelime').allTextContents();
  const kelime = yazi => s.locator('.aye-havuz .aye-kelime', { hasText: new RegExp('^' + yazi + '$') }).first();
  const etkinSira = () => s.evaluate(() => [...document.querySelectorAll('.aye-bosluk')].findIndex(x => x.classList.contains('etkin')));
  assert.strictEqual(await etkinSira(), 0);
  assert.strictEqual((await kelimeler()).length, 5, '3 cevap + 2 çeldirici');
  for (const k of ['Hamd', 'âlemlerin', 'Rabbi']) assert.ok((await kelimeler()).includes(k), k);
  await foto('04-bosluk');
  // yanlış kelime
  await kelime('Rabbi').click();
  assert.ok(await kelime('Rabbi').evaluate(e => e.classList.contains('yanlis')));
  assert.strictEqual(await etkinSira(), 0, 'yanlışta boşluk değişmez');
  await kelime('Hamd').click();
  assert.ok(await s.locator('.aye-bosluk >> nth=0').evaluate(e => e.classList.contains('duzeltildi')));
  assert.strictEqual(await etkinSira(), 1, 'sıradaki boşluk kendiliğinden seçilir');
  await kelime('âlemlerin').click();
  assert.ok(await s.locator('.aye-bosluk >> nth=1').evaluate(e => e.classList.contains('dogru')));
  // iki yanlış → Göster vurgulanır
  const celdiriciler = (await kelimeler()).filter(k => sade(k) !== sade('Rabbi'));
  assert.strictEqual(celdiriciler.length, 2);
  await kelime(celdiriciler[0]).click();
  await kelime(celdiriciler[1]).click();
  assert.ok(await s.locator('.aye-havuz button:has-text("Göster")').evaluate(e => e.classList.contains('vurgu')));
  await s.click('.aye-havuz button:has-text("Göster")');
  assert.ok(await s.locator('.aye-bosluk >> nth=2').evaluate(e => e.classList.contains('ipucu')));
  assert.strictEqual((await s.textContent('.aye-bosluk >> nth=2')).trim(), 'Rabbi');
  // 3. ayet: başka boşluğa dokunarak sırayı değiştirme
  await s.click('.aye-bosluk >> nth=4');
  assert.strictEqual(await etkinSira(), 4);
  await kelime('Rahîm').click();
  await kelime('Rahmân').click();
  await s.waitForSelector('.aye-sonuc');
  assert.strictEqual((await s.textContent('.aye-sonuc .ezb-halka')).trim(), '%60');
  assert.ok((await s.textContent('.aye-sonuc')).includes('3 / 5 doğru'));
  assert.deepStrictEqual((await s.locator('.aye-ayet-sonuc').allTextContents()).map(x => x.replace(/\s+/g, ' ').trim()), ['2 %33', '3 %100']);
  assert.ok((await s.textContent('.aye-zorlanilan')).includes('Hamd · Rabbi'));
  await s.waitForSelector('.aye-kayit-durumu.tamam:has-text("Çalışmalarım")');
  {
    const r = await sonSatir('Çalışmalar');
    assert.deepStrictEqual(r.slice(1, 9), ['zeynep', 'Zeynep Kara', '1', '2–3', 'Boşlukları doldurun', 3, 5, 60]);
    assert.strictEqual(r[10], 'Zorlanılan: Hamd, Rabbi');
    const il = (await sayfaVeri('İlerleme')).map(x => x.map(temiz)).find(x => x[0] === 'zeynep');
    assert.deepStrictEqual(il.slice(0, 9), ['zeynep', 'Zeynep Kara', 1, 2, 2, 0, 0, 0, 0], 'ilk kez çalışılan iki ayet 🔴');
  }
  await s.waitForSelector('.aye-degisim');
  assert.strictEqual(await s.locator('.aye-degisim.yeni', { hasText: 'İlk defa çalışıldı · yarın tekrar' }).count(), 2, 'sonuçta renk değişimi: ⚪ → 🔴');
  await foto('05-bosluk-sonuc');

  // ---------------------------------------------------------------- 2) kelime sıralaması
  adim('kelime sıralaması: ayet ayet karışık kelimeler, yanlış kelime sallanır, ipucu, sonuç kaydı');
  await s.click('.aye-sonuc-dugmeler a:has-text("Kelime Sıralaması")');
  await s.waitForSelector('.aye-havuz .aye-kelime');
  const AYET2 = "Hamd, âlemlerin Rabbi Allah'a mahsustur.".split(' ');
  const AYET3 = "O, Rahmân'dır ve Rahîm'dir.".split(' ');
  const havuzKelimeleri = async () => (await s.locator('.aye-havuz .aye-kelime').allTextContents()).map(x => x.trim());
  const kelimeTam = y => s.locator('.aye-havuz .aye-kelime').filter({ hasText: new RegExp('^' + y.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }).first();
  assert.deepStrictEqual((await havuzKelimeleri()).sort(), AYET2.slice().sort(), 'önce yalnızca 2. ayetin kelimeleri karışık gelir');
  assert.ok((await s.textContent('.aye-havuz-baslik')).includes('2. ayet'));
  assert.ok((await s.textContent('.aye-calis-ust')).includes('0 / 9 kelime'));
  await kelimeTam('mahsustur.').click();
  assert.ok(await kelimeTam('mahsustur.').evaluate(e => e.classList.contains('yanlis')), 'yanlış kelime işaretlenir');
  assert.strictEqual(await s.locator('.aye-dizilen-kelime').count(), 0);
  await s.click('button:has-text("Sıradakini göster")');
  assert.deepStrictEqual(await s.locator('.aye-dizilen-kelime.ipucu').allTextContents(), ['Hamd,']);
  await kelimeTam('âlemlerin').click();
  await foto('06-siralama');
  for (const w of AYET2.slice(2)) await kelimeTam(w).click();
  await s.waitForFunction(() => document.querySelector('.aye-havuz-baslik').textContent.includes('3. ayet'));
  assert.deepStrictEqual((await havuzKelimeleri()).sort(), AYET3.slice().sort(), 'ayet bitince sıradaki ayetin kelimeleri gelir');
  assert.strictEqual((await s.locator('.aye-dizilen-metin .aye-ayet').first().locator('.aye-metin').innerText()).trim(), AYET2.join(' '));
  assert.strictEqual(await s.locator('.aye-dizilen-metin .aye-ayet.etkin[data-a="3"]').count(), 1);
  for (const w of AYET3) await kelimeTam(w).click();
  await s.waitForSelector('.aye-sonuc');
  assert.ok((await s.textContent('.aye-sonuc')).includes('8 / 9 doğru'), await s.textContent('.aye-sonuc'));
  assert.deepStrictEqual((await s.locator('.aye-ayet-sonuc').allTextContents()).map(x => x.replace(/\s+/g, ' ').trim()), ['2 %80', '3 %100']);
  assert.ok((await s.textContent('.aye-zorlanilan')).includes('Hamd,'));
  await s.waitForSelector('.aye-kayit-durumu.tamam');
  assert.deepStrictEqual((await sonSatir('Çalışmalar')).slice(5, 9), ['Kelime sıralaması', 8, 9, 89]);

  // ---------------------------------------------------------------- 3) tamamlama
  adim('cümleyi tamamlayın: noktalama/şapka önemsiz, eksik kelime, ilk harfler ipucu');
  await s.click('.aye-sonuc-dugmeler a:has-text("Cümleyi tamamlayın")');
  await s.waitForSelector('.aye-yazi-kutu');
  assert.ok((await s.textContent('.aye-tamamla-ust')).includes('2. ayet'));
  await s.click('button:has-text("Kontrol et")');
  await s.waitForSelector('.ezb-bildirim:has-text("Önce ayeti yazın")');
  await s.fill('.aye-yazi-kutu', 'hamd alemlerin rabbi allaha mahsustur');
  await s.keyboard.press('Control+Enter');
  await s.waitForSelector('.aye-karsilastirma');
  assert.ok((await s.textContent('.aye-tamamla-yuzde')).includes('%100'));
  assert.ok(await s.locator('.aye-yazi-kutu').evaluate(e => e.readOnly));
  await s.click('button:has-text("Sonraki ayet")');
  await s.waitForSelector('.aye-tamamla-ust:has-text("3. ayet")');
  await s.click('button:has-text("İlk harfler")');
  assert.strictEqual((await s.textContent('.aye-ilk-harfler')).trim(), 'O… R… v… R…');
  await s.fill('.aye-yazi-kutu', "O Rahman'dır ve fazla");
  await s.click('button:has-text("Kontrol et")');
  await s.waitForSelector('.aye-karsilastirma');
  assert.deepStrictEqual(await s.locator('.aye-karsilastirma .es').allTextContents(), ['O,', "Rahmân'dır", 've']);
  assert.deepStrictEqual(await s.locator('.aye-karsilastirma .eksik').allTextContents(), ["Rahîm'dir."]);
  assert.deepStrictEqual(await s.locator('.aye-karsilastirma .fazla').allTextContents(), ['fazla']);
  await foto('07-tamamlama');
  await s.click('button:has-text("Sonucu gör")');
  await s.waitForSelector('.aye-sonuc');
  assert.ok((await s.textContent('.aye-sonuc')).includes('8 / 9 doğru'), await s.textContent('.aye-sonuc'));
  await s.waitForSelector('.aye-kayit-durumu.tamam');
  {
    const r = await sonSatir('Çalışmalar');
    assert.deepStrictEqual(r.slice(5, 9), ['Cümleyi tamamlayın', 8, 9, 89]);
    assert.ok(r[10].includes("Rahîm'dir") && r[10].includes('ilk harf ipucu'), r[10]);
  }

  // ---------------------------------------------------------------- çalışmalarım
  adim('çalışmalarım: özet, günlere göre geçmiş, tekrar çalışma bağlantısı');
  await s.click('.ezb-menu a:has-text("Çalışmalarım")');
  await s.waitForSelector('.aye-gecmis-oge');
  assert.strictEqual(await s.locator('.aye-gecmis-oge').count(), 3);
  await s.waitForSelector('#aye-calisma-sayisi:text-is("3")');
  const ozet = (await s.locator('.aye-ozet-kutusu > b').allTextContents()).map(x => x.trim());
  // 🔴 🟠 🟡 🟢 ⭐ 🔥 çalışma: iki ayet 🔴 (aynı gün yükselmez), 2. ayet ezberden %100 → ⭐, seri 1 gün
  assert.deepStrictEqual(ozet, ['2', '0', '0', '0', '1', '1', '3'], ozet.join(','));
  const ilk = s.locator('.aye-gecmis-oge').first();
  assert.ok((await ilk.textContent()).includes('Cümleyi tamamlayın'), 'en yeni en üstte');
  assert.ok((await ilk.textContent()).includes('2–3. ayetler'));
  await foto('08-calismalarim', true);
  await s.locator('.aye-gecmis-oge', { hasText: 'Boşlukları doldurun' }).click();
  await s.waitForSelector('.aye-bosluk');
  assert.strictEqual(await s.locator('.aye-bosluk').count(), 5, 'aynı aralık yeniden açılır');

  adim('ana sayfa: kaldığınız yerden devam, bölüm ilerlemesi; bölümde ayet durumları');
  await s.click('.ezb-menu a:has-text("Bölümler")');
  await s.waitForSelector('.aye-devam');
  assert.ok((await s.textContent('.aye-devam')).includes('2–3. ayetler'));
  assert.ok((await s.textContent('.aye-bolum-karti[data-bolum="1"]')).includes('7 ayet · 2 çalışıldı'));
  await s.click('.aye-bolum-karti[data-bolum="1"]');
  await s.waitForSelector('.aye-ayet-dugme');
  const sinif = no => ayetDugme(no).evaluate(e => [...e.classList].filter(c => /^(k\d|vade|yildiz)$/.test(c)).join(' '));
  assert.strictEqual(await sinif(2), 'k1 yildiz', '2. ayet 🔴 ve ⭐');
  assert.strictEqual(await sinif(3), 'k1');
  assert.strictEqual(await sinif(4), 'k0');
  assert.ok((await ayetDugme(3).getAttribute('title')).includes('yarın tekrar'));
  assert.strictEqual((await bilgi()).trim(), '2–3. ayetler · 2 ayet seçildi', 'son seçim hatırlanır');
  await foto('09-bolum-durumlar', true);

  adim('otomatik boşluk: yönetici seçmediği ayette site kelimeleri kendisi seçer');
  await ayetDugme(6).click();
  await ayetDugme(6).click();
  await s.click('[data-calisma=bosluk]');
  await s.waitForSelector('.aye-bosluk');
  assert.ok(await s.locator('.aye-bosluk').count() >= 1);
  await s.click('a.ezb-geri');
  adim('kısa ayet (3 kelime): kelime sıralaması açık');
  await ayetDugme(4).click();
  await ayetDugme(4).click();
  assert.strictEqual(await s.locator('[data-calisma=siralama].kapali').count(), 0);

  // ---------------------------------------------------------------- Bugünün Tekrarı (yeni katılımcı)
  adim('bugünün tekrarı: yeni ayet → oku (3 kez sesli) → boşluk → ⚪→🔴 → isteğe bağlı ezberden yazma → ⭐ → bugünlük tamam');
  await s.click('.ezb-menu a:has-text("Bölümler")');
  await s.waitForSelector('.aye-bugun-karti');
  assert.ok((await s.textContent('.aye-bugun-karti')).includes('1 ayet sizi bekliyor'), 'bugün 2 yeni ayet zaten çalışıldı: 1 yeni kaldı');
  await s.click('.aye-bugun-karti a:has-text("Başla")');
  await s.waitForSelector('.aye-oku-metin');
  assert.deepStrictEqual(await s.$$eval('.aye-oku-metin .aye-ayet', e => e.map(x => x.dataset.a)), ['1'], 'sıradaki yeni ayet: bölümün ilk çalışılmamış ayeti');
  assert.strictEqual((await s.textContent('[data-akis=sesli]')).trim(), '🔊 Sesli okudum (0/3)');
  assert.ok(!(await s.locator('[data-akis=oku-devam]').evaluate(e => e.classList.contains('ana'))), '3 kez okumadan devam öne çıkmaz');
  for (let i = 0; i < 3; i++) await s.click('[data-akis=sesli]');
  assert.strictEqual((await s.textContent('[data-akis=sesli]')).trim(), '✓ 3 kez sesli okudunuz');
  assert.ok(await s.locator('[data-akis=oku-devam]').evaluate(e => e.classList.contains('ana')));
  await foto('09b-bugun-oku');
  await s.click('[data-akis=oku-devam]');
  await s.waitForSelector('.aye-bosluk');
  assert.ok((await s.textContent('.aye-calis-ust')).includes('İlk defa'));
  for (const k of ['Rahmân', 'Rahîm', 'Allah']) await kelime(k).click();
  await s.waitForSelector('.aye-degisim[data-a="1"]');
  assert.ok((await s.textContent('.aye-degisim[data-a="1"]')).includes('İlk defa çalışıldı'));
  await s.click('[data-akis=yildiz]');
  await s.waitForSelector('.aye-yazi-kutu');
  assert.ok((await s.textContent('.aye-calis-ust')).includes('İsteğe bağlı'));
  await s.fill('.aye-yazi-kutu', "Rahmân ve Rahîm olan Allah'ın adıyla.");
  await s.click('button:has-text("Kontrol et")');
  await s.click('button:has-text("Sonucu gör")');
  await s.waitForSelector('.aye-degisim[data-a="1"] .aye-yildiz-yeni');
  assert.strictEqual(await s.locator('[data-akis=yildiz]').count(), 0, 'ezberden yazmadan sonra yeniden önerilmez');
  await foto('09c-bugun-yildiz');
  await s.click('[data-akis=devam]');
  await s.waitForSelector('.aye-bitti:has-text("Bugünlük tamam!")');
  {
    const il = (await sayfaVeri('İlerleme')).map(x => x.map(temiz)).find(x => x[0] === 'zeynep');
    assert.deepStrictEqual(il.slice(2, 11), [5, 3, 3, 0, 0, 0, 2, 1, 1], '5 çalışma, 3 ayet 🔴, 2 ⭐, seri 1');
  }
  await s.click('.aye-bitti a:has-text("Bölümler")');
  await s.waitForSelector('.aye-bugun-karti.bitti');
  await cikis(s);

  // ---------------------------------------------------------------- yönetici
  adim('yönetici girişi: menü, boşluk listesi');
  await girisYap(s, 'yonetici', '1234', 'yonetici');
  assert.deepStrictEqual(await s.locator('.ezb-menu a').allTextContents(), ['📖 Bölümler', '✏️ Boşluklar', '👥 Katılımcılar', '📝 Sınavlar']);
  await s.click('.ezb-menu a:has-text("Boşluklar")');
  await s.waitForSelector('.aye-yonetim-ayet');
  const ayet1 = s.locator('.aye-yonetim-bolum').first().locator('.aye-yonetim-ayet');
  assert.strictEqual(await ayet1.count(), 7);
  assert.strictEqual((await ayet1.nth(0).locator('.aye-rozet').textContent()).trim(), '3 boşluk');
  assert.strictEqual((await ayet1.nth(4).locator('.aye-rozet').textContent()).trim(), 'otomatik');
  await foto('10-yonetici-bosluklar', true);

  adim('yönetici: kelimeye tıklama, fareyle kelimenin bir kısmını seçme, ince ayar, kaydet ve sonraki ayet');
  await ayet1.nth(4).click();
  await s.waitForSelector('.ezb-isaret-alani');
  const METIN = "(Allah'ım!) Yalnız sana ibadet eder ve yalnız senden yardım dileriz.";
  assert.strictEqual(await s.textContent('.ezb-isaret-alani'), METIN);
  const harf = i => s.locator('.ezb-isaret-alani [data-k="' + i + '"]');
  const merkez = async i => { const r = await harf(i).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const surukle = async (a, b) => {
    let [x, y] = await merkez(a);
    await s.mouse.move(x, y); await s.mouse.down();
    [x, y] = await merkez(Math.round((a + b) / 2)); await s.mouse.move(x, y, { steps: 4 });
    [x, y] = await merkez(b); await s.mouse.move(x, y, { steps: 4 });
    await s.mouse.up();
  };
  const isaretSay = n => s.waitForFunction(n => document.querySelectorAll('.ezb-isaret').length === n, n);
  await harf(METIN.indexOf('ibadet') + 2).click();
  await isaretSay(1);
  const dl = METIN.indexOf('dileriz');
  await surukle(dl, dl + 4); // "diler"
  await isaretSay(2);
  await s.waitForSelector('.ezb-ince-ayar-yazi b:text-is("«diler»")');
  await s.click('[data-ayar=son-sag]');
  await s.waitForSelector('.ezb-ince-ayar-yazi b:text-is("«dileri»")');
  await s.click('[data-ayar=son-sol]');
  await s.click('[data-ayar=tamam]');
  assert.deepStrictEqual(await s.$$eval('.ezb-bosluk-cip .ezb-cip-yazi', e => e.map(x => x.textContent.replace(/^\d+\.\s*/, ''))), ['ibadet', 'diler']);
  assert.ok((await s.textContent('.ezb-ozet-cubugu')).includes('2 boşluk seçildi · kaydedilmedi'));
  await foto('11-yonetici-isaretleme');
  await s.click('button:has-text("Kaydet ve sonraki ayet")');
  await s.waitForSelector('h1:has-text("6. ayet")');
  {
    const satir = (await sayfaVeri('İçerik')).map(x => x.map(temiz)).find(x => String(x[0]) === '1' && String(x[1]) === '5');
    assert.strictEqual(satir[3], 'ibadet | diler');
    const ib = METIN.indexOf('ibadet');
    assert.deepStrictEqual(JSON.parse(satir[4]), [[ib, ib + 6], [dl, dl + 5]]);
  }
  adim('yönetici: boşlukları temizleyince ayet "otomatik" olur');
  await s.click('a.ezb-dugme:has-text("5. ayet")');
  await s.waitForSelector('.ezb-isaret');
  await s.click('button:has-text("Temizle")');
  await s.click('button:has-text("💾 Kaydet")');
  await s.waitForSelector('.ezb-bildirim:has-text("otomatik")');
  assert.strictEqual((await sayfaVeri('İçerik')).map(x => x.map(temiz)).find(x => String(x[0]) === '1' && String(x[1]) === '5')[3] || '', '');
  await harf(METIN.indexOf('ibadet')).click();
  await surukle(dl, dl + 4);
  await isaretSay(2);
  await s.click('button:has-text("💾 Kaydet")');
  await s.waitForFunction(() => { const t = document.querySelector('.ezb-ozet-cubugu').textContent; return t.includes('2 boşluk seçildi') && !t.includes('kaydedilmedi'); });

  adim('yönetici denemesi: yeni boşluklar çalışmada görünür, sonuç kaydedilmez');
  const calismaSatiri = (await sayfaVeri('Çalışmalar')).length;
  await s.goto(SAYFA + '#/calis/1/5/bosluk');
  await s.waitForSelector('.aye-bosluk');
  assert.strictEqual(await s.locator('.aye-bosluk').count(), 2);
  await kelime('ibadet').click();
  await kelime('diler').click();
  await s.waitForSelector('.aye-kayit-durumu:has-text("Yönetici denemesi kaydedilmez")');
  assert.strictEqual((await sayfaVeri('Çalışmalar')).length, calismaSatiri, 'yönetici denemesi Çalışmalar\'a yazılmaz');

  adim('yönetici: katılımcılar (renkler, ⭐) ve son çalışmalar');
  await s.click('.ezb-menu a:has-text("Katılımcılar")');
  await s.waitForSelector('.ezb-tablo');
  const zSatir = s.locator('.ezb-tablo tr', { hasText: 'Zeynep Kara' });
  assert.deepStrictEqual((await zSatir.locator('.aye-kutu-rozet').allTextContents()).map(x => x.trim()), ['3', '0', '0', '0']);
  assert.deepStrictEqual((await zSatir.locator('td').allTextContents()).slice(2, 4), ['2', '5']);
  await s.waitForSelector('.aye-gecmis-oge');
  assert.ok(await s.locator('.aye-gecmis-oge', { hasText: 'Zeynep Kara' }).count() >= 3);
  assert.ok(await s.locator('.aye-gecmis-oge', { hasText: 'Ayşe Yılmaz' }).count() >= 1);
  await foto('12-yonetici-katilimcilar', true);

  adim('yönetici: katılımcının gözüyle — onun Bugünün Tekrarı, renkleri; denemeler kaydedilmez; Çık');
  await s.locator('.ezb-tablo tr', { hasText: 'Ayşe Yılmaz' }).locator('a:has-text("Gözünden bak")').click();
  await s.waitForSelector('.aye-bakis-serit');
  assert.ok((await s.textContent('.aye-bakis-serit')).includes('Ayşe Yılmaz'));
  assert.deepStrictEqual(await s.locator('.ezb-menu a').allTextContents(), ['📖 Bölümler', '📅 Bugün', '🕒 Çalışmalarım', '📝 Sınav'], 'menü katılımcınınki gibi (Ayşe sınava ☑)');
  assert.ok((await s.textContent('.aye-bugun-karti')).includes('4 ayet sizi bekliyor'));
  assert.deepStrictEqual((await s.locator('.aye-bugun-karti .aye-kutu-rozet').allTextContents()).map(x => x.trim()), ['İlk defa 3', 'Kırmızı 1']);
  await foto('12b-yonetici-gozuyle', true);
  await s.click('.aye-bolum-karti[data-bolum="1"]');
  await s.waitForSelector('.aye-ayet-dugme');
  assert.strictEqual(await sinif(1), 'k2 yildiz', 'Ayşe\'nin renkleri görünür');
  assert.strictEqual(await sinif(4), 'k1 vade');
  await s.click('.ezb-menu a:has-text("Bugün")');
  await s.waitForSelector('.aye-bugun-grup');
  await s.click('[data-bugun=basla]');
  await s.waitForSelector('[data-akis=oku-devam]');
  await s.click('[data-akis=oku-devam]');
  await s.waitForSelector('.aye-bosluk');
  await ipucuylaBitir('💡 Göster');
  await s.waitForSelector('.aye-kayit-durumu:has-text("renkler değişmez")');
  await s.click('[data-akis=devam]');
  await s.waitForSelector('.aye-oku-metin');
  assert.ok((await s.textContent('.aye-adim-ust')).includes('Kırmızı'), 'denenen adım geçilir, sıradaki 🔴 gelir');
  assert.deepStrictEqual(await s.$$eval('.aye-oku-metin .aye-ayet', e => e.map(x => x.dataset.a)), ['4']);
  await s.click('.aye-bakis-serit a:has-text("Çık")');
  await s.waitForSelector('.ezb-tablo');
  assert.strictEqual(await s.locator('.aye-bakis-serit').count(), 0);
  assert.strictEqual((await sayfaVeri('Çalışmalar')).length, calismaSatiri, 'gözünden bakarken yapılan deneme kaydedilmez');

  adim('gece modu');
  await s.click('.ezb-menu a:has-text("Bölümler")');
  await s.waitForSelector('.aye-bolum-karti');
  await s.click('button[title="Gece moduna geç"]');
  await s.waitForFunction(() => document.documentElement.getAttribute('data-ezb-tema') === 'koyu');
  await foto('13-gece-modu');

  // ---------------------------------------------------------------- "/" = alt satır
  adim('"/" alt satıra geçer: yönetici işaretleme alanı');
  const SATIRLI = 'Onlar gayba inanırlar, / namazı dosdoğru kılarlar, / kendilerine verdiğimiz rızıktan da Allah yolunda harcarlar.';
  const brSay = sec => s.$eval(sec, e => e.querySelectorAll('br').length);
  await s.goto(SAYFA + '#/yonetim/2/3');
  await s.waitForSelector('.ezb-isaret-alani');
  assert.strictEqual(await s.textContent('.ezb-isaret-alani'), SATIRLI, 'konumlar için asıl metin korunur');
  assert.strictEqual(await s.locator('.ezb-isaret-alani .aye-satir-isareti').count(), 2);
  assert.strictEqual(await brSay('.ezb-isaret-alani'), 2);
  assert.strictEqual(await s.locator('.ezb-isaret-alani .aye-satir-basi:visible').count(), 0, 'satır başındaki boşluk gizli');
  await cikis(s);

  // ---------------------------------------------------------------- Bugünün Tekrarı (geçmişi olan katılımcı)
  adim('bugünün tekrarı: önce ilk defa, sonra 🔴 🟠 🟡; 🟠 kelime sıralamasıyla 🟡 olur, 🟡 başarısızsa 🔴; seri');
  await girisYap(s, 'ogrenci', '1234');
  await s.waitForSelector('.aye-bugun-karti');
  assert.ok((await s.textContent('.aye-seri')).includes('5 gün'));
  await s.goto(SAYFA + '#/bolum/1');
  await s.waitForSelector('.aye-ayet-dugme');
  assert.deepStrictEqual([await sinif(1), await sinif(2), await sinif(3), await sinif(5)], ['k4 yildiz', 'k3 vade', 'k1 vade', 'k0']);
  await s.click('.ezb-menu a:has-text("Bugün")');
  await s.waitForSelector('.aye-bugun-grup');
  assert.deepStrictEqual(await s.$$eval('.aye-bugun-grup', e => e.map(x => x.dataset.grup)), ['0', '1', '2', '3'], 'ilk defa → kırmızı → turuncu → sarı');
  assert.deepStrictEqual(await s.$$eval('.aye-bugun-grup', e => e.map(x => [...x.querySelectorAll('.aye-kapsul')].map(k => k.textContent).sort().join(','))),
    ['5,6,7', '3,3,4,4', '1,2', '2']);
  await foto('09d-bugun-listesi', true);
  {
    const veri = await s.evaluate(() => JSON.parse(localStorage.getItem('aye_veri_ogrenci')));
    const metin = (b, no) => veri.icerik.find(x => x.anahtar === b).ayetler.find(a => a.no === no).metin;
    await s.click('[data-bugun=basla]');
    const gorulen = [];
    for (let n = 0; n < 8; n++) {
      await s.waitForSelector('[data-akis=oku-devam], .aye-bitti');
      if (await s.locator('.aye-bitti').count()) break;
      const grup = await s.$eval('.aye-adim-ust .aye-kutu-rozet', e => e.className.match(/k(\d)/)[1]);
      gorulen.push(grup);
      if (await s.locator('[data-akis=sesli]').count()) for (let i = 0; i < 3; i++) await s.click('[data-akis=sesli]');
      await s.click('[data-akis=oku-devam]');
      await s.waitForSelector('.aye-havuz .aye-kelime');
      const siralama = (await s.textContent('h1')).includes('Kelime Sıralaması');
      assert.strictEqual(siralama, grup >= '2', 'yeni ve 🔴: boşluk · 🟠 🟡 🟢: kelime sıralaması');
      const bolum = (await s.textContent('.aye-calis-ust .ezb-alt-baslik')).startsWith('2.') ? '2' : '1';
      while (!(await s.locator('.aye-sonuc').count())) {
        if (!siralama) { await ipucuylaBitir('💡 Göster'); break; }
        if (grup !== '2') { await ipucuylaBitir('Sıradakini göster'); break; }
        // 🟠: doğru sırayla diz
        const a = await s.getAttribute('.aye-dizilen-metin .aye-ayet.etkin', 'data-a');
        const ws = metin(bolum, a).split(/[\s\/]+/).filter(Boolean);
        const k = await s.locator('.aye-dizilen-metin .aye-ayet.etkin .aye-dizilen-kelime').count();
        await kelimeTam(ws[k]).click();
        if (k + 1 === ws.length) await s.waitForFunction(a => !document.querySelector('.aye-dizilen-metin .aye-ayet.etkin[data-a="' + a + '"]') || document.querySelector('.aye-sonuc'), a);
      }
      await s.waitForSelector('.aye-degisim');
      if (grup === '2') {
        assert.strictEqual(await s.locator('.aye-degisim.yukari', { hasText: 'Yükseldi · 7 gün sonra tekrar' }).count(), 2, '🟠 → 🟡');
        await foto('09e-bugun-yukseldi');
      }
      if (grup === '3') assert.strictEqual(await s.locator('.aye-degisim.asagi', { hasText: 'Kırmızı' }).count(), 1, '🟡 başarısız → 🔴');
      await s.click('[data-akis=devam]');
    }
    assert.deepStrictEqual(gorulen, ['0', '1', '1', '2', '3'], 'adımlar: yeni, 🔴 (iki bölüm), 🟠, 🟡');
    await s.waitForSelector('.aye-bitti:has-text("Bugünlük tamam!")');
    assert.ok((await s.textContent('.aye-bitti .aye-seri')).includes('6 gün'), 'bugün çalışıldı: seri 6');
  }

  adim('"/" alt satıra geçer: önizleme, boşluk, kelime sıralaması, tamamlama');
  await s.goto(SAYFA + '#/bolum/2');
  await s.waitForSelector('.aye-ayet-dugme');
  await ayetDugme(3).click();
  await ayetDugme(3).click();
  assert.strictEqual(await brSay('.aye-onizleme .aye-metin'), 2);
  assert.ok(!(await s.textContent('.aye-onizleme .aye-metin')).includes('/'), '"/" görünmez');
  assert.deepStrictEqual((await s.innerText('.aye-onizleme .aye-metin')).split('\n').map(x => x.trim()),
    ['Onlar gayba inanırlar,', 'namazı dosdoğru kılarlar,', 'kendilerine verdiğimiz rızıktan da Allah yolunda harcarlar.']);
  await foto('14-satir-onizleme');
  await s.click('[data-calisma=bosluk]');
  await s.waitForSelector('.aye-bosluk');
  assert.strictEqual(await brSay('.aye-metin-kutusu .aye-metin'), 2);
  assert.ok(!(await s.textContent('.aye-metin-kutusu .aye-metin')).includes('/'));
  assert.ok((await s.locator('.aye-havuz .aye-kelime').allTextContents()).every(k => !k.includes('/')));
  await s.goto(SAYFA + '#/calis/2/3/siralama');
  await s.waitForSelector('.aye-havuz .aye-kelime');
  {
    const sirali = SATIRLI.split(' ').filter(w => w !== '/');
    assert.deepStrictEqual((await havuzKelimeleri()).sort(), sirali.slice().sort(), '"/" kelime olarak gelmez');
    for (const w of sirali.slice(0, -1)) await kelimeTam(w).click();
    assert.strictEqual(await brSay('.aye-dizilen-metin .aye-metin'), 2, 'dizilen ayet satır satır');
    await foto('15-satir-siralama');
    await kelimeTam(sirali[sirali.length - 1]).click();
    await s.waitForSelector('.aye-sonuc:has-text("13 / 13 doğru")');
  }
  await s.goto(SAYFA + '#/calis/2/3/tamamlama');
  await s.waitForSelector('.aye-yazi-kutu');
  assert.ok((await s.textContent('.aye-tamamla-ust')).includes('13 kelime'), '"/" kelime sayılmaz');
  await s.click('button:has-text("İlk harfler")');
  assert.strictEqual(await brSay('.aye-ilk-harfler'), 2);
  assert.strictEqual((await s.innerText('.aye-ilk-harfler')).split('\n')[0].trim(), 'O… g… i…');
  await s.fill('.aye-yazi-kutu', 'Onlar gayba inanırlar\nnamazı dosdoğru kılarlar\nkendilerine verdiğimiz rızıktan da Allah yolunda harcarlar');
  await s.click('button:has-text("Kontrol et")');
  await s.waitForSelector('.aye-karsilastirma');
  assert.ok((await s.textContent('.aye-tamamla-yuzde')).includes('%100 · 13 / 13'), await s.textContent('.aye-tamamla-yuzde'));
  assert.strictEqual(await brSay('.aye-karsilastirma'), 2, 'karşılaştırma da satır satır');
  await foto('15b-satir-tamamlama');

  adim('kelime sıralaması: 18 kelimeden uzun ayet cümle sonundan parçalara bölünür');
  await s.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('aye_demo_depo_v4'));
    d.sayfalar.find(x => x.ad === 'İçerik').veri.push([3, 1, "O kitap (Kur'an); onda asla şüphe yoktur. O, müttakiler (sakınanlar) için bir yol göstericidir. " +
      'Onlar gayba inanırlar, namazı dosdoğru kılarlar, kendilerine verdiğimiz rızıktan da Allah yolunda harcarlar.', '', '']);
    localStorage.setItem('aye_demo_depo_v4', JSON.stringify(d));
  });
  await s.goto(SAYFA + '#/');
  await s.reload();
  await s.waitForSelector('.aye-bolum-karti[data-bolum="3"]');
  await s.goto(SAYFA + '#/calis/3/1/siralama');
  await s.waitForSelector('.aye-havuz .aye-kelime');
  assert.ok((await s.textContent('.aye-havuz-baslik')).includes('1. ayet (1/2)'));
  assert.strictEqual((await havuzKelimeleri()).length, 14, 'ilk parça ilk cümle sonunda biter');
  assert.ok((await s.textContent('.aye-calis-ust')).includes('0 / 27 kelime'));
  await cikis(s);

  // ---------------------------------------------------------------- sınav
  const SINAV = 'Fatiha Sınavı';
  const soru = n => s.locator('.aye-sinav-soru[data-sira="' + n + '"]');
  adim('sınav: işaretsiz kişi (elif) hiçbir yerde sınav görmez');
  await girisYap(s, 'elif', '1234');
  await s.waitForSelector('.aye-bolum-karti');
  assert.deepStrictEqual(await s.locator('.ezb-menu a').allTextContents(), ['📖 Bölümler', '📅 Bugün', '🕒 Çalışmalarım']);
  assert.strictEqual(await s.locator('.aye-sinav-karti').count(), 0);
  await s.goto(SAYFA + '#/sinav/' + encodeURIComponent(SINAV));
  await s.waitForSelector('.aye-bolum-karti');
  assert.strictEqual(await s.locator('.aye-sinav-soru').count(), 0, 'doğrudan adresle de açılmaz');
  assert.ok(!/sınav/i.test(await s.textContent('.ezb')), 'sayfada sınav sözü yok');
  assert.ok(!JSON.stringify(await s.evaluate(() => localStorage.getItem('aye_veri_elif'))).includes('sinav'), 'tarayıcıya sınav bilgisi gelmez');
  await cikis(s);

  adim('sınav: işaretli kişi (ogrenci) ana sayfada ve menüde görür; seçerek, yazarak, yazılı soru; taslak saklanır');
  await girisYap(s, 'ogrenci', '1234');
  await s.waitForSelector('.aye-sinav-karti.yeni');
  assert.ok((await s.textContent('.aye-sinav-karti.yeni')).includes(SINAV));
  assert.deepStrictEqual(await s.locator('.ezb-menu a').allTextContents(), ['📖 Bölümler', '📅 Bugün', '🕒 Çalışmalarım', '📝 Sınav']);
  await s.click('.aye-sinav-karti.yeni');
  await s.waitForSelector('.aye-sinav-soru');
  assert.strictEqual(await s.locator('.aye-sinav-soru').count(), 4);
  assert.ok((await soru(1).textContent()).includes('1. Bölüm · 2. ayet'));
  assert.ok((await soru(3).textContent()).includes('1. Bölüm 4. ayeti ezberden yazın.'));
  assert.ok((await soru(4).textContent()).includes('Fatiha suresi kaç ayettir?'));
  const havuz1 = await soru(1).locator('.aye-kelime').allTextContents();
  assert.ok(havuz1.includes('âlemlerin') && havuz1.includes('mahsustur') && havuz1.length >= 4, 'cevaplar + çeldiriciler: ' + havuz1);
  assert.ok(!(await s.textContent('.ezb')).includes('Yedi ayet'), 'kabul edilen cevaplar sayfada yok');
  await soru(1).locator('.aye-kelime:text-is("mahsustur")').click();
  assert.strictEqual((await soru(1).locator('.aye-bosluk >> nth=0').textContent()).trim(), 'mahsustur');
  await soru(1).locator('.aye-bosluk >> nth=0').click(); // geri al
  assert.strictEqual(await soru(1).locator('.aye-kelime:text-is("mahsustur")').count(), 1, 'kelime havuza döner');
  await soru(1).locator('.aye-kelime:text-is("âlemlerin")').click();
  await soru(1).locator('.aye-kelime:text-is("mahsustur")').click();
  await soru(2).locator('.aye-sinav-girdi >> nth=0').fill('doğru');
  await soru(2).locator('.aye-sinav-girdi >> nth=1').fill('göster');
  await soru(3).locator('textarea').fill('Din gününün sahibidir.');
  assert.strictEqual((await s.textContent('.aye-sinav-sayac')).trim(), '3 / 4 soru cevaplandı');
  await s.reload();
  await s.waitForSelector('.aye-sinav-soru');
  assert.strictEqual(await soru(2).locator('.aye-sinav-girdi >> nth=1').inputValue(), 'göster', 'taslak saklanır');
  assert.strictEqual((await soru(1).locator('.aye-bosluk >> nth=1').textContent()).trim(), 'mahsustur');
  await foto('22-sinav-coz', true);
  await s.click('.aye-sinav-alt button:has-text("Yöneticiye gönder")');
  await s.waitForSelector('.ezb-pencere:has-text("1 soruda boş cevap var")');
  await s.click('.ezb-pencere button:has-text("Vazgeç")');
  await soru(4).locator('textarea').fill('yedi');
  await s.click('.aye-sinav-alt button:has-text("Yöneticiye gönder")');
  await s.click('.ezb-pencere button:has-text("📨 Gönder")');
  await s.waitForSelector('.aye-sinav-sonuc:has-text("Yöneticiye gönderildi, onay bekliyor.")');
  await foto('23-sinav-gonderildi');
  {
    const c = await sonSatir('Sınav Cevapları');
    assert.deepStrictEqual(c.slice(1, 9), [SINAV, 'ogrenci', 'Deneme', 'Öğrenci', 'İstanbul', 'Mavi', '6 / 6', 'Onay Bekliyor']);
    assert.strictEqual(c[10], '1) 1. âlemlerin 2. mahsustur\n2) 1. doğru 2. göster\n3) Din gününün sahibidir.\n4) yedi');
  }
  assert.strictEqual(await s.evaluate(k => localStorage.getItem(k), 'aye_sinav_ogrenci_fatiha sinavi'), null, 'taslak silinir');
  await s.goto(SAYFA + '#/sinav/' + encodeURIComponent(SINAV));
  await s.waitForSelector('.aye-sinav-sonuc');
  assert.strictEqual(await s.locator('.aye-sinav-soru').count(), 0, 'gönderilen sınav bir daha gösterilmez');
  await s.click('.ezb-menu a:has-text("Sınav")');
  await s.waitForSelector('.aye-sinav-karti.bekliyor');
  assert.ok((await s.textContent('.aye-sinav-karti.bekliyor')).includes('Yöneticiye gönderildi, onay bekliyor.'));
  assert.strictEqual(await s.locator('.aye-sinav-karti.yeni').count(), 0, 'ana sayfa kartı da kalkar');
  await cikis(s);

  adim('sınav yönetimi: cevaplar (öneri, ✓/✗ kararı), doldurulmuş form, Gönderdim, Geri çevir');
  await girisYap(s, 'yonetici', '1234', 'yonetici');
  await s.click('.ezb-menu a:has-text("Sınavlar")');
  await s.waitForSelector('.aye-sinav-yonetim-karti');
  assert.ok((await s.textContent('.aye-sinav-yonetim-karti')).includes('⏳ 2 onay bekliyor'));
  await foto('24-sinavlar');
  await s.click('.aye-sinav-yonetim-karti');
  await s.waitForSelector('.aye-cevap-karti');
  assert.strictEqual(await s.locator('.aye-sinav-sekmeler a.secili').textContent(), '📨 Cevaplar (⏳ 2)', 'bekleyen varsa Cevaplar açılır');
  const ayseK = s.locator('.aye-cevap-karti', { hasText: 'Ayşe Yılmaz' });
  assert.strictEqual((await ayseK.locator('.aye-cevap-dogru').textContent()), '4 / 6 doğru');
  const rabbi = ayseK.locator('.aye-cevap-bosluklar li', { hasText: 'Rabbi' });
  assert.ok((await rabbi.textContent()).includes('doğrusu: mahsustur'));
  await rabbi.locator('.aye-karar-dugme.dogru').click();
  await s.waitForFunction(() => [...document.querySelectorAll('.aye-cevap-dogru')].some(x => x.textContent === '5 / 6 doğru'));
  assert.ok((await ayseK.locator('.aye-cevap-soru', { hasText: 'ezberden' }).textContent()).includes('farklı'), '"Din gününün sahibi." öneri: farklı');
  const formLink = await ayseK.locator('a:has-text("Formu doldurulmuş aç")').getAttribute('href');
  assert.ok(formLink.startsWith('https://docs.google.com/forms/d/e/DEMO_ornek_form_0000000000000000/viewform?usp=pp_url&entry.'), formLink);
  assert.ok(formLink.includes('=Ay%C5%9Fe&') && formLink.includes('=1.+%C3%A2lemlerin+2.+Rabbi&') && formLink.endsWith('=Yedi'), formLink);
  assert.strictEqual(await ayseK.locator('a:has-text("Formu doldurulmuş aç")').getAttribute('target'), '_blank');
  await foto('25-sinav-cevap', true);
  await ayseK.locator('a:has-text("Formu doldurulmuş aç")').click(); // demoda form yerine pencere
  await s.waitForSelector('.ezb-pencere:has-text("Doldurulmuş form")');
  assert.deepStrictEqual(await s.locator('.aye-demo-form li div').allTextContents(),
    ['Ayşe', 'Yılmaz', 'Ankara', 'Yeşil', '1. âlemlerin 2. Rabbi', '1. doğru 2. göster', 'Din gününün sahibi.', 'Yedi']);
  await foto('26-sinav-form-demo');
  await s.click('.ezb-pencere button:has-text("Tamam")');
  await ayseK.locator('button:has-text("Gönderdim")').click();
  await s.click('.ezb-pencere button:has-text("Evet, gönderdim")');
  await s.waitForSelector('.aye-cevap-karti.gonderildi:has-text("Ayşe Yılmaz")');
  const ogrK = s.locator('.aye-cevap-karti', { hasText: 'Deneme Öğrenci' });
  await ogrK.locator('button:has-text("Geri çevir")').click();
  await s.click('.ezb-pencere button:has-text("Geri çevir")');
  await s.waitForSelector('.aye-cevap-karti.geri:has-text("Deneme Öğrenci")');
  {
    const v = await sayfaVeri('Sınav Cevapları');
    assert.deepStrictEqual(v.slice(1).map(r => r[2] + ':' + r[8] + ':' + r[7]), ['ayse:Forma Gönderildi:5 / 6', 'ogrenci:Geri Çevrildi:6 / 6']);
  }

  adim('sınav yönetimi: kişiler (☑ ile görünürlük), form eşleşmesi, soru ekle/sil, önizleme');
  await s.click('.aye-sinav-sekmeler a:has-text("Kişiler")');
  await s.waitForSelector('.aye-sinav-kisi');
  const elifS = s.locator('.aye-sinav-kisi[data-kisi="elif"]');
  assert.strictEqual(await elifS.locator('input[type=checkbox]').isChecked(), false);
  await elifS.locator('input[type=checkbox]').check();
  await s.waitForSelector('.aye-sinav-kisi.secili[data-kisi="elif"]');
  {
    const v = await sayfaVeri('Sınav Kişileri');
    assert.deepStrictEqual(v[0].map(temiz), ['Kullanıcı Adı', 'İsim', 'Soyad', 'Bölge', 'Takım', SINAV]);
    assert.deepStrictEqual(v.find(r => r[0] === 'elif').map(temiz), ['elif', 'Elif', 'Kaya', '', '', true], 'satır açılır, ad soyad ayrılır');
  }
  assert.ok((await elifS.textContent()).includes('Bölge, Takım boş'));
  await foto('27-sinav-kisiler', true);
  await elifS.locator('input[type=checkbox]').uncheck();
  await s.waitForSelector('.aye-sinav-kisi:not(.secili)[data-kisi="elif"]');
  assert.strictEqual((await sayfaVeri('Sınav Kişileri')).find(r => r[0] === 'elif')[5], false);

  await s.click('.aye-sinav-sekmeler a:has-text("Form ve ayarlar")');
  await s.waitForSelector('.aye-eslesme');
  assert.ok((await s.textContent('.aye-sinav-uyum')).includes('Form ve sınav uyumlu'));
  assert.strictEqual(await s.locator('.aye-eslesme tbody tr').count(), 8);
  assert.ok((await s.textContent('.aye-eslesme tbody tr >> nth=4')).includes('Fatiha 1:2, 6'));
  assert.ok((await s.textContent('.aye-eslesme tbody tr >> nth=4')).includes('1. soru · 1. Bölüm · 2. ayet'));
  await foto('28-sinav-eslesme', true);

  await s.click('.aye-sinav-sekmeler a:has-text("Sorular")');
  await s.waitForSelector('.aye-sinav-soru.yonetim');
  assert.strictEqual(await s.locator('.aye-sinav-soru.yonetim').count(), 4);
  await s.click('a:has-text("Boşluk sorusu")');
  await s.waitForSelector('#aye-soru-bolum');
  await s.selectOption('#aye-soru-bolum', '2');
  await s.waitForSelector('.ezb-isaret-alani');
  assert.strictEqual(await s.textContent('.ezb-isaret-alani'), 'Elif Lâm Mîm.');
  await s.click('.ezb-isaret-alani [data-k="6"]');
  await s.waitForSelector('.ezb-isaret');
  await s.click('input[name=aye-cevaplama][value=yazarak]');
  await foto('29-sinav-soru-editoru', true);
  await s.click('button:has-text("💾 Kaydet")');
  await s.waitForSelector('.aye-sinav-soru.yonetim[data-sira="5"]');
  assert.ok((await s.textContent('.aye-sinav-soru.yonetim[data-sira="5"]')).includes('Boşluk · Yazarak · 2. Bölüm · 1. ayet'));
  assert.deepStrictEqual((await sonSatir('Sınav Soruları')).slice(0, 11), [SINAV, 5, 'Boşluk', 'Yazarak', '2', '1', '', '', '', '', 'Lâm']);
  await s.click('.aye-sinav-sekmeler a:has-text("Form ve ayarlar")');
  await s.waitForSelector('.aye-sinav-uyum.kotu');
  assert.ok((await s.textContent('.aye-sinav-uyum')).includes('Formda 8 soru var; 4 sabit + 5 sınav sorusu = 9 olmalı'));
  await s.click('.aye-sinav-sekmeler a:has-text("Sorular")');
  await s.locator('.aye-sinav-soru.yonetim[data-sira="5"] button[aria-label="5. soruyu sil"]').click();
  await s.click('.ezb-pencere button:has-text("Sil")');
  await s.waitForFunction(() => document.querySelectorAll('.aye-sinav-soru.yonetim').length === 4);
  await s.locator('.aye-sinav-soru.yonetim[data-sira="4"] button[aria-label="Yukarı taşı"]').click();
  await s.waitForFunction(() => (document.querySelector('.aye-sinav-soru.yonetim[data-sira="3"]') || { textContent: '' }).textContent.includes('kaç ayettir'));
  await s.locator('.aye-sinav-soru.yonetim[data-sira="4"] button[aria-label="Yukarı taşı"]').click();
  await s.waitForFunction(() => (document.querySelector('.aye-sinav-soru.yonetim[data-sira="4"]') || { textContent: '' }).textContent.includes('kaç ayettir'));

  await s.click('a:has-text("👁️ Önizle")');
  await s.waitForSelector('.aye-sinav-soru');
  assert.ok((await s.textContent('.aye-uyarilar')).includes('Önizleme'));
  assert.strictEqual(await s.locator('.aye-sinav-alt button').isDisabled(), true, 'önizlemede gönderilmez');

  adim('sınav yönetimi: 🪄 formdaki soruları algıla ("Fatiha 1:2, 6" başlığı, "( )" boşluklar), farklar, hepsini yaz');
  await s.goto(SAYFA + '#/' + ['sinavlar', SINAV, 'sorular'].map(encodeURIComponent).join('/'));
  await s.waitForSelector('.aye-sinav-soru.yonetim');
  await s.click('a:has-text("🪄 Formdan algıla")');
  await s.waitForSelector('.aye-algila-soru');
  const algi = n => s.locator('.aye-algila-soru[data-no="' + n + '"]');
  assert.strictEqual(await s.locator('.aye-algila-soru').count(), 4);
  assert.ok((await s.textContent('.aye-algila-ozet')).includes('✅ 2 bulundu'), await s.textContent('.aye-algila-ozet'));
  assert.ok((await algi(5).textContent()).includes('1. Bölüm · 2. ayet'));
  assert.strictEqual((await algi(5).locator('.aye-algila-cevap').textContent()), 'Forma yazılır: 1. âlemlerin 2. mahsustur');
  assert.ok((await algi(5).locator('.aye-oneri').textContent()).includes('Bulundu'));
  assert.strictEqual((await algi(6).locator('.aye-algila-cevap').textContent()), 'Forma yazılır: 1. doğru 2. göster');
  assert.ok((await algi(6).locator('.aye-algila-farklar').textContent()).includes("Formda fazla: «Allah'ım»"), 'form ile E-Tablo farkı gösterilir');
  assert.ok((await algi(6).locator('.aye-oneri').textContent()).includes('Kontrol edin'));
  assert.ok((await algi(7).textContent()).includes('1. Bölüm 4. ayeti ezberden yazın.'));
  assert.ok((await algi(8).textContent()).includes('Fatiha suresi kaç ayettir?'));
  await s.click('input[name=aye-algila-cevaplama][value=yazarak]');
  await foto('30-sinav-algila', true);
  await s.click('button:has-text("4 soruyu sınava yaz")');
  await s.click('.ezb-pencere button:has-text("🪄 Değiştir")');
  await s.waitForSelector('.aye-sinav-soru.yonetim[data-sira="4"]');
  {
    const v = (await sayfaVeri('Sınav Soruları')).slice(1).map(r => r.map(temiz));
    assert.deepStrictEqual(v.map(r => r.slice(1, 6).concat(r[10]).join(':')),
      ['1:Boşluk:Yazarak:1:2:âlemlerin | mahsustur', '2:Boşluk:Yazarak:1:6:doğru | göster', '3:Soru::1:4:', '4:Soru::::']);
  }
  assert.ok((await s.textContent('.aye-sinav-soru.yonetim[data-sira="4"]')).includes('Kabul edilen cevap yok'));
  await s.click('.aye-sinav-sekmeler a:has-text("Form ve ayarlar")');
  await s.waitForSelector('.aye-sinav-uyum.iyi');
  await s.click('.ezb-menu a:has-text("Sınavlar")');
  await s.waitForSelector('.aye-sinav-yonetim-karti');
  await cikis(s);

  adim('sınav: geri çevrilen kişi yeniden çözebilir');
  await girisYap(s, 'ogrenci', '1234');
  await s.waitForSelector('.aye-sinav-karti.yeni:has-text("Sınav yeniden açıldı")');
  await cikis(s);

  // ---------------------------------------------------------------- telefon
  adim('telefon: alt menü, aralık seçimi, kelime havuzu');
  const tel = await tarayici.newContext(Object.assign({}, devices['iPhone 13']));
  const t = await tel.newPage();
  global.sonSayfa = t;
  t.on('pageerror', e => hatalar.push('telefon pageerror: ' + e.message));
  const tfoto = async ad => { if (GORUNTU) await t.screenshot({ path: path.join(GORUNTU, ad + '.png') }); };
  await t.goto(SAYFA);
  await girisYap(t, 'ayse', '1234');
  await t.waitForSelector('.aye-bolum-karti');
  assert.ok(await t.isVisible('.ezb-alt-menu'));
  assert.strictEqual(await t.locator('.ezb-alt-menu a').count(), 4, 'Ayşe sınava işaretli: Sınav da var');
  await tfoto('16-telefon-ana');
  await t.locator('.aye-bolum-karti[data-bolum="2"]').tap();
  await t.waitForSelector('.aye-ayet-dugme');
  await t.locator('.aye-ayet-dugme >> nth=0').tap();
  await t.locator('.aye-ayet-dugme >> nth=2').tap();
  assert.strictEqual((await t.textContent('.aye-secim-bilgi')).trim(), '1–3. ayetler · 3 ayet seçildi');
  await tfoto('17-telefon-aralik');
  await t.locator('[data-calisma=bosluk]').tap();
  await t.waitForSelector('.aye-havuz .aye-kelime');
  assert.ok(await t.isVisible('.aye-havuz'));
  await t.waitForTimeout(400);
  {
    // etkin ayet, alttaki yapışkan kelime kutusunun arkasında kalmaz
    const [ayetAlt, havuzUst] = await t.evaluate(() => [document.querySelector('.aye-ayet.etkin').getBoundingClientRect().bottom, document.querySelector('.aye-havuz').getBoundingClientRect().top]);
    assert.ok(ayetAlt <= havuzUst, ayetAlt + ' > ' + havuzUst);
  }
  await tfoto('18-telefon-bosluk');
  await t.locator('.aye-havuz .aye-kelime >> nth=0').tap();
  await t.click('.ezb-alt-menu a:has-text("Çalışmalarım")');
  await t.waitForSelector('.aye-gecmis-oge');
  await tfoto('19-telefon-calismalarim');

  adim('telefon: yönetici basılı tutup harf harf işaretler, kısa dokunuş kelimenin tamamı');
  await cikis(t);
  await girisYap(t, 'yonetici', '1234', 'yonetici');
  await t.goto(SAYFA + '#/yonetim/2/1');
  await t.waitForSelector('.ezb-isaret-alani');
  const TMETIN = 'Elif Lâm Mîm.';
  assert.strictEqual(await t.textContent('.ezb-isaret-alani'), TMETIN);
  const cdp = await tel.newCDPSession(t);
  const nokta = async i => { const r = await t.locator('.ezb-isaret-alani [data-k="' + i + '"]').boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  // hızlı kaydırma işaretlemez
  let p = await nokta(1);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x, y: p.y - 60 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await t.waitForTimeout(400);
  assert.strictEqual(await t.locator('.ezb-isaret').count(), 0, 'kaydırma işaretlemez');
  await t.locator('.ezb-isaret-alani').scrollIntoViewIfNeeded();
  // basılı tut + kaydır: "Elif" içinden "Eli"
  p = await nokta(0);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] });
  await t.waitForTimeout(450);
  for (const i of [1, 2]) { p = await nokta(i); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] }); await t.waitForTimeout(40); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await t.waitForSelector('.ezb-ince-ayar-yazi b:text-is("«Eli»")');
  // kısa dokunuş: "Mîm" kelimesinin tamamı
  await t.locator('.ezb-isaret-alani [data-k="10"]').tap();
  await t.waitForSelector('.ezb-ince-ayar-yazi b:text-is("«Mîm»")');
  await tfoto('20-telefon-isaretleme');
  await t.locator('button:has-text("💾 Kaydet")').tap();
  await t.waitForSelector('.ezb-bildirim:has-text("2 boşluk")');
  const satir21 = (await t.evaluate(() => JSON.parse(localStorage.getItem('aye_demo_depo_v4')))).sayfalar.find(x => x.ad === 'İçerik').veri
    .map(x => x.map(temiz)).find(x => String(x[0]) === '2' && String(x[1]) === '1');
  assert.deepStrictEqual(JSON.parse(satir21[4]), [[0, 3], [9, 12]]);

  adim('telefon: sınav ekranı');
  await t.click('button[title="Çıkış yap"]');
  await t.click('.ezb-pencere button:has-text("Çıkış yap")');
  await t.waitForSelector('.ezb-giris');
  await girisYap(t, 'ogrenci', '1234');
  await t.locator('.ezb-alt-menu a:has-text("Sınav")').tap();
  await t.locator('.aye-sinav-karti.yeni').tap();
  await t.waitForSelector('.aye-sinav-soru');
  await t.locator('.aye-sinav-soru[data-sira="1"] .aye-kelime:text-is("âlemlerin")').tap(); // telefon ayrı oturum: demo baştan
  assert.ok(await t.isVisible('.aye-sinav-alt'));
  await tfoto('21-telefon-sinav');

  await tarayici.close();
  if (hatalar.length) { console.error('Tarayıcı hataları:\n' + hatalar.join('\n')); process.exit(1); }
  console.log('\nArayüz testi geçti.');
})().catch(async e => {
  console.error(e);
  if (global.sonSayfa && GORUNTU) {
    await global.sonSayfa.screenshot({ path: path.join(GORUNTU, 'HATA.png') }).catch(() => {});
    console.error('Sayfa durumu:', await global.sonSayfa.evaluate(() => location.hash).catch(() => ''));
  }
  process.exit(1);
});
