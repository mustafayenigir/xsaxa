// Kurulum rehberinin resimlerini ve PDF'ini üretir.
//   node sekmelik/araclar/rehber-uret.js
// Gerekenler: Playwright (Chromium). Çıktılar:
//   sekmelik/web/rehber/*.png                    uygulama içindeki resimli rehber + paketteki "Resimler"
//   sekmelik/paket/Sekmelik-Kurulum-Rehberi.pdf  paketteki PDF rehber
// Google / Windows / Android ekranları temsili çizimlerdir (araclar/rehber/sahneler.html);
// Sekmelik ekranları gerçek arayüzden (sekmelik/web) sahte bir E-Tabloyla çekilir.
'use strict';
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');
const { ortam } = require('../test/sahte-tablo.js');

const KOK = path.join(__dirname, '..');
const RESIM = path.join(KOK, 'web', 'rehber');
const PAKET = path.join(KOK, 'paket');
const url = (p) => 'file://' + p;
const SAHNELER = ['windows-kur', 'android-kur', '01-yeni-tablo', '02-uzantilar', '03-kod', '04-calistir', '05-izin', '06-dagit', '07-adres', '10-tablo'];
const ORNEK_ADRES = 'https://script.google.com/macros/s/AKfycbx3Sekmelik0rnek9Adres7Tamamen4Temsilidir2Kendi8Adresin6Farkli/exec';

// Sayfadaki bir öğeyi kırmızı çerçeve ve numarayla işaretle
async function isaretle(sayfa, secici, no, yer = 'sag') {
  await sayfa.evaluate(([s, n, y]) => {
    const e = document.querySelector(s);
    if (!e) throw new Error('bulunamadı: ' + s);
    const r = e.getBoundingClientRect(), p = 5;
    const v = document.createElement('div');
    Object.assign(v.style, { position: 'fixed', zIndex: 999, left: r.left - p + 'px', top: r.top - p + 'px', width: r.width + 2 * p + 'px', height: r.height + 2 * p + 'px', border: '4px solid #e53935', borderRadius: '10px', boxShadow: '0 0 0 4px rgba(229,57,53,.18)', pointerEvents: 'none', boxSizing: 'border-box' });
    const b = document.createElement('div');
    b.textContent = n;
    const x = { sag: r.right + p + 8, sol: r.left - p - 42, alt: r.left + r.width / 2 - 17, ust: r.left + r.width / 2 - 17 }[y];
    const yy = { sag: r.top + r.height / 2 - 17, sol: r.top + r.height / 2 - 17, alt: r.bottom + p + 8, ust: r.top - p - 42 }[y];
    Object.assign(b.style, { position: 'fixed', zIndex: 1000, left: x + 'px', top: yy + 'px', width: '34px', height: '34px', borderRadius: '50%', background: '#e53935', color: '#fff', font: '700 18px/34px Arial', textAlign: 'center', boxShadow: '0 2px 6px rgba(0,0,0,.3)' });
    document.body.append(v, b);
  }, [secici, String(no), yer]);
}

// Bilgisayar uygulaması gibi (window.sekmelik) ya da telefon gibi (window.Android) açılan arayüz
async function arayuz(tarayici, tur, tablo, veri) {
  const telefon = tur === 'telefon';
  const ctx = await tarayici.newContext(telefon
    ? { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: 1000, height: 620 }, deviceScaleFactor: 1 });
  const s = await ctx.newPage();
  s.on('pageerror', (e) => console.error(tur, 'SAYFA HATASI', e.message));
  await s.exposeFunction('__tabloPost', (govde) => JSON.stringify(tablo.post(govde)));
  await s.addInitScript(([tur, veri]) => {
    let kayit = veri ? JSON.stringify(veri) : '';
    const soz = (v) => Promise.resolve(v);
    if (tur === 'pc') {
      window.sekmelik = {
        yukle: () => kayit, kaydet: (m) => { kayit = m; return soz(true); }, kaydetSenkron: (m) => { kayit = m; return true; },
        surum: () => '1.0', tarayicilar: () => soz([{ id: 'chrome', ad: 'Google Chrome', tur: 'chromium', profiller: [{ dizin: 'Default', ad: 'Kişi 1' }] }, { id: 'edge', ad: 'Microsoft Edge', tur: 'chromium', profiller: [] }]),
        ac: () => soz({ ok: true }), baslik: () => soz(''), post: (u, g) => window.__tabloPost(g), harici: () => soz(true),
        disaAktar: () => soz(true), dosyaSec: () => soz(null), yerImleri: () => soz(null), yedekKlasoru: () => {},
        sistemBasla: () => {}, sistemDur: () => {}, sistemOzet: () => soz({ islemci: 14, toplamBellek: 16e9, bosBellek: 9e9 }), baslangic: () => soz([]),
        gorevYoneticisi: () => {}, onSistem: () => {}, bildirim: () => soz(true), onGit: () => {}, ayarlarDegisti: () => soz(true),
      };
    } else {
      window.Android = {
        yukle: () => kayit, kaydet: (m) => { kayit = m; return true; }, surum: () => '1.0',
        tarayicilar: () => JSON.stringify([{ id: 'com.android.chrome', ad: 'Chrome', tur: 'android', profiller: [] }]),
        ac: () => '{"ok":true}', harici: () => true, kopyala: () => true, hatirlatmalar: () => {}, bekleyenPaylasim: () => '',
        baslik: (id) => setTimeout(() => window.__sekmelikCevap(id, ''), 5),
        post: (id, a) => window.__tabloPost(JSON.parse(a).govde).then((m) => window.__sekmelikCevap(id, JSON.stringify({ ok: true, metin: m }))),
        qrTara: (id) => {}, disaAktar: (id) => {},
      };
    }
  }, [tur, veri || null]);
  await s.goto(url(path.join(KOK, 'web', 'index.html')));
  await s.waitForTimeout(500);
  return { s, ctx };
}

function ornekVeri(kod) {
  const id = () => Math.random().toString(36).slice(2, 10);
  const l = (u, b, not, durum) => ({ id: id(), url: u, baslik: b, not: not || '', durum: durum || '', hatirlat: '', hatirlatildi: false, olustu: Date.now() - 86400000, acilis: 0, sonAcilis: 0 });
  const g = (ad, renk, linkler, gruplar, not) => ({ id: id(), ad, renk, not: not || '', acik: true, gruplar: gruplar || [], linkler: linkler || [] });
  return {
    surum: 2,
    gruplar: [
      g('İş', 'mavi', [], [g('Proje A', 'mavi', [
        l('https://ornek.com/fatura', 'Fatura sayfası', '<b style="background-color: rgb(255, 241, 118)">Fatura gelince ödeyeceğim.</b><ul class="yapilacak"><li class="tamam">Muhasebeye sor</li><li>Ödemeyi yap</li></ul>', 'sonra'),
        l('https://ornek.com/teklif', 'Teklif dosyası', 'Fiyatları kontrol et', 'incele'),
      ]), g('Toplantı notları', 'mavi')]),
      g('Alışveriş', 'turuncu', [l('https://magaza.ornek/kulaklik', 'Kulaklık', 'İndirime girince alacağım')]),
      g('Okunacaklar', 'yesil', [l('https://tr.wikipedia.org/wiki/Sekme_(bilgisayar)', 'Sekme (bilgisayar) — Vikipedi', 'Hafta sonu okuyacağım', 'incele')]),
    ],
    notDefteri: '', ayarlar: { tema: 'acik', tarayici: 'chrome' },
    senkron: kod ? { kod, imlec: 0, imzalar: {}, sonBasari: 0, tablo: 'https://docs.google.com/spreadsheets/d/ornek', tabloAd: 'Sekmelik' } : undefined,
  };
}

(async () => {
  fs.mkdirSync(RESIM, { recursive: true });
  fs.mkdirSync(PAKET, { recursive: true });
  const tarayici = await chromium.launch();

  // 1) Temsili ekranlar
  const p = await tarayici.newPage({ viewport: { width: 1000, height: 620 } });
  for (const ad of SAHNELER) {
    await p.goto(url(path.join(__dirname, 'rehber', 'sahneler.html')) + '#' + ad);
    await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(RESIM, ad + '.png') });
  }

  // 2) Sekmelik ekranları (sahte E-Tabloyla)
  const tablo = ortam();
  const kod = ORNEK_ADRES + '#' + tablo.ozellik.SEKMELIK_ANAHTAR;

  // 08: bilgisayarda adresi yapıştır ve bağlan
  {
    const { s, ctx } = await arayuz(tarayici, 'pc', tablo, ornekVeri());
    await s.click('#ayarlarDugme');
    await s.fill('#senkronKod', ORNEK_ADRES);
    await s.evaluate(() => document.querySelector('.ayar-bolum.vurgulu').scrollIntoView({ block: 'start' }));
    await isaretle(s, '#senkronKod', 1, 'sag');
    await isaretle(s, '[data-is="senkron-baglan"]', 2, 'sag');
    await s.screenshot({ path: path.join(RESIM, '08-baglan.png') });
    await ctx.close();
  }
  // 00: tanıtım + 09: telefonu bağla (bilgisayar QR + telefon QR tara)
  {
    const { s, ctx } = await arayuz(tarayici, 'pc', tablo, ornekVeri(kod));
    await s.waitForTimeout(1500);   // ilk eşitleme
    await s.click('.dugum-satir:has-text("Proje A")');
    await s.click('.link-satir:has-text("Fatura")');
    await s.waitForTimeout(300);
    await s.screenshot({ path: path.join(PAKET, '.pc-ana.png') });
    await s.click('#ayarlarDugme');
    await s.click('[data-is="senkron-qr"]');
    await s.waitForTimeout(300);
    await isaretle(s, '.qr-kutu', 1, 'sol');
    await s.screenshot({ path: path.join(PAKET, '.pc-qr.png') });
    await ctx.close();

    const t = await arayuz(tarayici, 'telefon', ortam(), null);
    await t.s.click('#menuDugme');
    await t.s.waitForTimeout(300);
    await t.s.click('#ayarlarDugme');
    await t.s.waitForTimeout(300);
    await isaretle(t.s, '[data-is="senkron-tara"]', 2, 'alt');
    await t.s.screenshot({ path: path.join(PAKET, '.tel-tara.png') });
    await t.ctx.close();

    const t2 = await arayuz(tarayici, 'telefon', tablo, ornekVeri(kod));
    await t2.s.waitForTimeout(1500);
    await t2.s.click('#menuDugme');
    await t2.s.waitForTimeout(300);
    await t2.s.click('.dugum-satir:has-text("Proje A")');
    await t2.s.waitForTimeout(300);
    await t2.s.click('.link-satir:has-text("Fatura")');
    await t2.s.waitForTimeout(300);
    await t2.s.screenshot({ path: path.join(PAKET, '.tel-ana.png') });
    await t2.ctx.close();
  }
  // İki resmi yan yana koy (bilgisayar + telefon)
  const veriUrl = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
  async function birlestir(ad, sol, sag, solYazi, sagYazi) {
    const k = await tarayici.newPage({ viewport: { width: 1000, height: 620 } });
    sol = veriUrl(sol); sag = veriUrl(sag);
    const url = (x) => x;
    await k.setContent(`<body style="margin:0;background:#eef1f6;font:600 16px system-ui;color:#333">
      <div style="position:absolute;left:24px;top:46px;width:690px"><img src="${url(sol)}" style="width:690px;border-radius:10px;box-shadow:0 6px 24px rgba(0,0,0,.18)"><div style="margin-top:10px;text-align:center">${solYazi}</div></div>
      <div style="position:absolute;left:740px;top:16px;width:236px"><div style="border:8px solid #1f1f1f;border-radius:28px;overflow:hidden;background:#fff"><img src="${url(sag)}" style="width:100%;display:block"></div><div style="margin-top:8px;text-align:center">${sagYazi}</div></div>
      <div style="position:absolute;right:8px;bottom:6px;font:11px system-ui;color:#999">örnek veriler</div></body>`);
    await k.waitForTimeout(200);
    await k.screenshot({ path: path.join(RESIM, ad + '.png') });
    await k.close();
  }
  await birlestir('00-sekmelik', path.join(PAKET, '.pc-ana.png'), path.join(PAKET, '.tel-ana.png'), '💻 Bilgisayarda', '📱 Telefonda');
  await birlestir('09-telefon', path.join(PAKET, '.pc-qr.png'), path.join(PAKET, '.tel-tara.png'), '1. Bilgisayarda: Ayarlar › 📱 QR kodu göster', '2. Telefonda: Ayarlar › 📷 QR kodu tara');
  for (const f of ['.pc-ana.png', '.pc-qr.png', '.tel-tara.png', '.tel-ana.png']) fs.rmSync(path.join(PAKET, f));

  // 3) PDF rehber
  const pdf = await tarayici.newPage();
  await pdf.goto(url(path.join(__dirname, 'rehber', 'rehber.html')));
  await pdf.waitForTimeout(500);
  await pdf.pdf({ path: path.join(PAKET, 'Sekmelik-Kurulum-Rehberi.pdf'), format: 'A4', printBackground: true, margin: { top: '14mm', bottom: '14mm', left: '13mm', right: '13mm' } });
  await tarayici.close();
  console.log('Rehber resimleri:', fs.readdirSync(RESIM).join(', '));
  console.log('PDF:', path.join(PAKET, 'Sekmelik-Kurulum-Rehberi.pdf'));
})().catch((h) => { console.error(h); process.exit(1); });
