/**
 * Sekmelik — Google E-Tablo deposu (Apps Script)
 *
 * Bilgisayar ve telefon uygulaması verilerini bu E-Tabloda tutar ve birbirleriyle eşitler.
 *   Gruplar  : gruplar ve alt gruplar
 *   Linkler  : linkler, notları, durumları, hatırlatmaları
 *   Genel    : not defteri
 *   _Silinenler (gizli): silinen kayıtlar (diğer cihazlar da silsin diye)
 *
 * Kurulum adımları: sekmelik/apps_script/KURULUM.md
 * Uzun notlar satırı büyütmez: hücreler kırpılır (tam metin hücreye tıklayınca görünür).
 * Biçimli not (kalın, vurgu, renk...) gizli "not_html" sütununda durur; görünen "Not" sütunu düz metindir.
 */

const ANAHTAR_OZ = 'SEKMELIK_ANAHTAR';
const IMLEC_OZ = 'SEKMELIK_IMLEC';
const SAHIP_OZ = 'SEKMELIK_SAHIPLENDI';      // ilk cihaz bağlandı mı
const KURULUM_Z_OZ = 'SEKMELIK_KURULUM_Z';   // kurulumun çalıştığı an
// Kurulumdan sonraki bu süre içinde, YALNIZCA İLK cihaz sadece web uygulaması adresiyle bağlanabilir
// (adres tahmin edilemez ve yeni oluşturulmuştur). Sonraki cihazlar QR kodu ya da bağlantı kodunu kullanır.
const SAHIPLENME_SURE = 24 * 3600 * 1000;
const SATIR_YUK = 24;                       // sabit satır yüksekliği (piksel)
const SILINEN_SAKLA_GUN = 120;              // silinen kayıt bilgisi bu kadar gün tutulur
const HUCRE_SINIR = 49000;                  // Google E-Tablo hücre sınırı 50.000 karakter

const RENK_AD = { mavi: 'Mavi', kirmizi: 'Kırmızı', sari: 'Sarı', yesil: 'Yeşil', pembe: 'Pembe', mor: 'Mor', camgobegi: 'Camgöbeği', turuncu: 'Turuncu', gri: 'Gri' };
const DURUM_AD = { sonra: 'Sonra yapılacak', incele: 'Sonra incele', bitti: 'Bitti' };

const SAYFALAR = {
  Gruplar: {
    sutun: ['Grup', 'Üst grup', 'Renk', 'Not', 'Güncellendi', 'Sil', 'id', 'ust', 'sira', 'not_html', 'g', 's'],
    gorunur: 6, genislik: [220, 260, 110, 420, 140, 50], renk: '#e8f0fe',
    tarih: ['Güncellendi'], kutu: 'Sil', liste: { Renk: Object.keys(RENK_AD).map((k) => RENK_AD[k]) },
  },
  Linkler: {
    sutun: ['Başlık', 'Adres', 'Grup', 'Not', 'Durum', 'Hatırlat', 'Eklendi', 'Sil', 'id', 'grup', 'sira', 'not_html', 'hatirlatildi', 'acilis', 'son_acilis', 'g', 's'],
    gorunur: 8, genislik: [300, 300, 240, 420, 140, 140, 130, 50], renk: '#e6f4ea',
    tarih: ['Hatırlat', 'Eklendi'], kutu: 'Sil', liste: { Durum: ['Sonra yapılacak', 'Sonra incele', 'Bitti'] },
  },
  Genel: {
    sutun: ['Ad', 'İçerik', 'anahtar', 'html', 'g', 's'],
    gorunur: 2, genislik: [160, 700], renk: '#fef7e0', tarih: [],
  },
  _Silinenler: {
    sutun: ['id', 'tur', 'g', 's'], gorunur: 4, genislik: [160, 80, 140, 140], renk: '#eeeeee', tarih: [], gizliSayfa: true,
  },
};
const GENEL_AD = { notDefteri: 'Not defteri' };

const sx = (sayfa, ad) => SAYFALAR[sayfa].sutun.indexOf(ad);

// ===================================================================== giriş noktaları
function doGet() {
  return HtmlService.createHtmlOutput('<meta name="viewport" content="width=device-width"><div style="font:16px system-ui;padding:24px">✅ Sekmelik bağlantısı çalışıyor. Bu sayfanın adresini Sekmelik uygulamasında <b>Ayarlar › Google E-Tablo eşitleme</b> kutusuna yapıştır.</div>')
    .setTitle('Sekmelik');
}

function doPost(e) {
  let istek;
  try { istek = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (_) { return cevap({ ok: false, hata: 'bozuk_istek' }); }
  const anahtar = PropertiesService.getScriptProperties().getProperty(ANAHTAR_OZ);
  if (!anahtar) return cevap({ ok: false, hata: 'kurulum_yok', mesaj: 'E-Tabloda kurulum çalıştırılmamış: Apps Komut Dosyası sayfasında "kurulum" seçip ▶ Çalıştır\'a bas.' });
  if (istek.islem === 'sahiplen') return cevap(sahiplen());
  if (String(istek.anahtar || '') !== anahtar) return cevap({ ok: false, hata: 'anahtar', mesaj: 'Bağlantı kodu yanlış.' });
  try {
    if (istek.islem === 'dene') {
      const ss = SpreadsheetApp.getActive();
      return cevap({ ok: true, ad: ss.getName(), url: ss.getUrl() });
    }
    if (istek.islem === 'senkron') return cevap(senkron(istek));
    return cevap({ ok: false, hata: 'bilinmeyen_islem' });
  } catch (h) {
    return cevap({ ok: false, hata: 'sunucu', mesaj: String(h && h.message || h) });
  }
}

// İlk cihaz: yalnızca web uygulaması adresiyle bağlanır, bağlantı anahtarını bir kereliğine alır
function sahiplen() {
  const kilit = LockService.getScriptLock();
  kilit.waitLock(20000);
  try {
    const p = PropertiesService.getScriptProperties();
    const z = Number(p.getProperty(KURULUM_Z_OZ) || 0);
    if (p.getProperty(SAHIP_OZ) || !z || Date.now() - z > SAHIPLENME_SURE) {
      return { ok: false, hata: 'kod_gerekli', mesaj: 'Bu E-Tabloya daha önce bir cihaz bağlandı. Bu cihazı bağlamak için diğer cihazdaki Sekmelik\'te "QR kodu göster"i kullan ya da E-Tabloda Sekmelik › Bağlantı kodunu göster menüsündeki kodu yapıştır.' };
    }
    p.setProperty(SAHIP_OZ, String(Date.now()));
    const ss = SpreadsheetApp.getActive();
    return { ok: true, anahtar: p.getProperty(ANAHTAR_OZ), ad: ss.getName(), url: ss.getUrl() };
  } finally {
    kilit.releaseLock();
  }
}

function cevap(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Sekmelik')
    .addItem('Bağlantı kodunu göster', 'baglantiKodu')
    .addItem('Kurulum / görünümü düzelt', 'kurulum')
    .addToUi();
}

// ===================================================================== kurulum ve görünüm
function kurulum() {
  const ss = SpreadsheetApp.getActive();
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty(ANAHTAR_OZ)) {
    props.setProperty(ANAHTAR_OZ, Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8));
    props.deleteProperty(SAHIP_OZ);   // yeni anahtar: ilk cihaz yeniden adresle bağlanabilsin
  }
  if (!props.getProperty(SAHIP_OZ)) props.setProperty(KURULUM_Z_OZ, String(Date.now()));
  if (!props.getProperty(IMLEC_OZ)) props.setProperty(IMLEC_OZ, '0');

  // Boş ilk sayfayı (Sayfa1 / Sheet1) Gruplar yap
  if (!ss.getSheetByName('Gruplar')) {
    const ilk = ss.getSheets()[0];
    if (ss.getSheets().length === 1 && ilk.getLastRow() === 0) ilk.setName('Gruplar');
  }
  Object.keys(SAYFALAR).forEach((ad) => {
    let sh = ss.getSheetByName(ad);
    if (!sh) sh = ss.insertSheet(ad);
    bicimle(sh, ad);
  });
  bilgiSayfasi(ss);
  const g = ss.getSheetByName('Gruplar');
  if (g) ss.setActiveSheet(g);
}

function bicimle(sh, ad) {
  const t = SAYFALAR[ad];
  const n = t.sutun.length;
  if (sh.getMaxColumns() < n) sh.insertColumnsAfter(sh.getMaxColumns(), n - sh.getMaxColumns());
  if (sh.getMaxRows() < 300) sh.insertRowsAfter(sh.getMaxRows(), 300 - sh.getMaxRows());
  const maxSatir = sh.getMaxRows();

  sh.getRange(1, 1, 1, n).setValues([t.sutun]).setFontWeight('bold').setBackground(t.renk);
  sh.setFrozenRows(1);
  t.genislik.forEach((w, i) => sh.setColumnWidth(i + 1, w));
  if (n > t.gorunur) sh.hideColumns(t.gorunur + 1, n - t.gorunur);

  // Uzun yazılar satırı büyütmesin: kırp + sabit yükseklik (yeni yazılanlar da)
  sh.getRange(1, 1, maxSatir, sh.getMaxColumns()).setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP).setVerticalAlignment('middle');
  sh.setRowHeightsForced(1, maxSatir, SATIR_YUK);

  (t.tarih || []).forEach((k) => sh.getRange(2, sx(ad, k) + 1, maxSatir - 1, 1).setNumberFormat('dd.mm.yyyy hh:mm'));
  if (t.kutu) sh.getRange(2, sx(ad, t.kutu) + 1, maxSatir - 1, 1).insertCheckboxes();
  Object.keys(t.liste || {}).forEach((k) => {
    const kural = SpreadsheetApp.newDataValidation().requireValueInList(t.liste[k], true).setAllowInvalid(true).build();
    sh.getRange(2, sx(ad, k) + 1, maxSatir - 1, 1).setDataValidation(kural);
  });
  if (t.gizliSayfa) sh.hideSheet();
}

function bilgiSayfasi(ss) {
  let sh = ss.getSheetByName('Bilgi');
  if (!sh) sh = ss.insertSheet('Bilgi');
  const satirlar = [
    ['Sekmelik E-Tablosu'],
    [''],
    ['Bilgisayar ve telefon uygulaması verilerini bu E-Tabloda tutar ve birbirleriyle eşitler.'],
    ['Uygulamaya bağlanmak için üstteki menüden: Sekmelik › Bağlantı kodunu göster'],
    [''],
    ['Bu tabloda değişiklik de yapabilirsin:'],
    ['• Gruplar / Linkler sayfasında başlık, adres, not, durum, renk değiştirebilirsin; uygulamalar bir dakika içinde görür.'],
    ['• Yeni link eklemek için Linkler sayfasının en altına başlık ve adres yaz; "Grup" sütununa grubun adını yaz.'],
    ['• Silmek için satırdaki "Sil" kutusunu işaretle (satırı elle silme).'],
    ['• Gri sütunlar gizlidir; uygulama kullanır, dokunma.'],
    ['• Uzun notlar satırı büyütmez. Tamamını görmek için hücreye tıkla.'],
  ];
  sh.clear();
  sh.getRange(1, 1, satirlar.length, 1).setValues(satirlar);
  sh.getRange(1, 1).setFontSize(16).setFontWeight('bold');
  sh.setColumnWidth(1, 900);
}

// Menü: bağlantı kodu (web uygulaması adresi + gizli anahtar)
function baglantiKodu() {
  kurulum();
  const anahtar = PropertiesService.getScriptProperties().getProperty(ANAHTAR_OZ);
  let url = '';
  try { url = ScriptApp.getService().getUrl() || ''; } catch (_) {}
  if (!/\/exec$/.test(url)) url = '';
  const h = HtmlService.createHtmlOutput(`
    <style>body{font:14px system-ui;margin:0;padding:4px 2px}input,textarea{width:100%;box-sizing:border-box;font:13px monospace;padding:8px;border:1px solid #ccc;border-radius:6px}
    button{background:#4f5bd5;color:#fff;border:0;border-radius:6px;padding:9px 16px;font-weight:600;cursor:pointer;margin-top:8px}
    .k{color:#555;margin:6px 0 4px}.ok{color:#1e8e3e;font-weight:600;margin-left:8px}</style>
    <div class="k">1) <b>Dağıt › Yeni dağıtım</b> sonunda çıkan <b>Web uygulaması URL'si</b> (sonu <b>/exec</b>). <i>Dağıtım Kimliği</i> de olur:</div>
    <input id="u" value="${url}" placeholder="https://script.google.com/macros/s/.../exec" oninput="yap()" onpaste="setTimeout(yap,0)">
    <div id="uyari" class="k" style="color:#c5221f"></div>
    <div class="k">2) Bu kodu kopyala ve Sekmelik'te <b>Ayarlar › Google E-Tablo eşitleme</b> kutusuna yapıştır:</div>
    <textarea id="kod" rows="4" readonly></textarea>
    <button onclick="kopya()">Kopyala</button><span id="d" class="ok"></span>
    <script>
      function duzelt(u){
        u=u.replace(/\\s+/g,'');
        if(/^AKfyc[\\w-]{20,}$/.test(u)) return {u:'https://script.google.com/macros/s/'+u+'/exec'};
        var m=u.match(/^(https:\\/\\/script\\.google\\.com\\/(?:a\\/[^\\/]+\\/)?macros\\/s\\/[\\w-]+)\\/(exec|dev)/);
        if(m&&m[2]==='exec') return {u:m[1]+'/exec'};
        if(m) return {h:'Bu bir test adresi (/dev). Dağıt › Yeni dağıtım ile çıkan, sonu /exec olan adresi yapıştır.'};
        return {h:u?'Bu bir web uygulaması adresi değil. Sonu /exec olan adresi ya da Dağıtım Kimliği\\'ni yapıştır.':''};
      }
      function yap(){var r=duzelt(document.getElementById('u').value);document.getElementById('uyari').textContent=r.h||'';
        document.getElementById('kod').value=r.u?r.u+'#${anahtar}':'(Önce yukarıya /exec ile biten adresi yapıştır)';}
      function kopya(){var t=document.getElementById('kod');if(t.value.charAt(0)==='(')return;t.select();document.execCommand('copy');document.getElementById('d').textContent='Kopyalandı ✓';}
      yap();
    </script>`).setWidth(580).setHeight(380);
  SpreadsheetApp.getUi().showModalDialog(h, 'Sekmelik bağlantı kodu');
}

// ===================================================================== yardımcılar
function yeniId() { return Utilities.getUuid().replace(/-/g, '').slice(0, 14); }
function sayi(v) { const n = Number(v); return isFinite(n) ? n : 0; }
function metin(v) { return v == null ? '' : String(v); }
function tarihMs(v) {
  if (v instanceof Date) return v.getTime();
  if (typeof v === 'number') return v;
  const d = new Date(v); return isNaN(d) ? 0 : d.getTime();
}
function tarihIso(v) {
  if (v === '' || v == null) return '';
  const ms = tarihMs(v); return ms ? new Date(ms).toISOString() : '';
}
function renkId(v) {
  const s = metin(v).trim().toLocaleLowerCase('tr');
  for (const k in RENK_AD) if (RENK_AD[k].toLocaleLowerCase('tr') === s || k === s) return k;
  return 'mavi';
}
function durumId(v) {
  const s = metin(v).trim().toLocaleLowerCase('tr');
  for (const k in DURUM_AD) if (DURUM_AD[k].toLocaleLowerCase('tr') === s || k === s) return k;
  if (s.indexOf('incele') >= 0) return 'incele';
  if (s.indexOf('sonra') >= 0) return 'sonra';
  if (s.indexOf('bitti') >= 0 || s === 'tamam') return 'bitti';
  return '';
}
function duzMetin(h) {
  return metin(h)
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|pre)\s*>/gi, '\n')
    .replace(/<(p|div|h[1-6]|ul|ol|blockquote|pre)(\s[^>]*)?>/gi, '\n')
    .replace(/<hr[^>]*>/gi, '\n―――\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
}
function metinHtml(t) {
  const s = metin(t).replace(/\r\n?/g, '\n').trim();
  if (!s) return '';
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
}
const bosluksuz = (s) => metin(s).replace(/\s+/g, ' ').trim();
// Görünen (düz) not, biçimli notla aynıysa biçimli olanı koru; farklıysa kişi tabloda değiştirmiştir
function notCoz(gorunen, html) {
  if (html && bosluksuz(duzMetin(html)) === bosluksuz(gorunen)) return metin(html);
  return metinHtml(gorunen);
}
function kirp(s) { s = metin(s); return s.length > HUCRE_SINIR ? s.slice(0, HUCRE_SINIR) : s; }

// ===================================================================== okuma / yazma
function veriOku(sayfa) {
  const sh = SpreadsheetApp.getActive().getSheetByName(sayfa);
  if (!sh) return [];
  const son = sh.getLastRow();
  if (son < 2) return [];
  const n = SAYFALAR[sayfa].sutun.length;
  return sh.getRange(2, 1, son - 1, n).getValues().filter((r) => r.some((x, i) => i !== sx(sayfa, 'Sil') && x !== '' && x !== false && x != null));
}

function hepsiniOku(simdi) {
  const db = { gruplar: new Map(), linkler: new Map(), genel: new Map(), silinen: new Map(), kirli: false };
  const g = (r, k) => r[sx('Gruplar', k)];
  const l = (r, k) => r[sx('Linkler', k)];
  const elleGrup = [], elleLink = [];

  veriOku('Gruplar').forEach((r) => {
    const o = {
      id: metin(g(r, 'id')), ust: metin(g(r, 'ust')), sira: sayi(g(r, 'sira')), ad: metin(g(r, 'Grup')).trim() || 'Grup',
      renk: renkId(g(r, 'Renk')), not: notCoz(g(r, 'Not'), g(r, 'not_html')), g: sayi(g(r, 'g')), s: sayi(g(r, 's')),
      _ustYazi: metin(g(r, 'Üst grup')).trim(),
    };
    if (!o.id) { o.id = yeniId(); o.g = o.s = simdi; elleGrup.push(o); db.kirli = true; }
    db.gruplar.set(o.id, o);
  });
  veriOku('Linkler').forEach((r) => {
    const url = metin(l(r, 'Adres')).trim();
    const o = {
      id: metin(l(r, 'id')), grup: metin(l(r, 'grup')), sira: sayi(l(r, 'sira')), baslik: metin(l(r, 'Başlık')).trim(),
      url, not: notCoz(l(r, 'Not'), l(r, 'not_html')), durum: durumId(l(r, 'Durum')), hatirlat: tarihIso(l(r, 'Hatırlat')),
      hatirlatildi: l(r, 'hatirlatildi') === true || metin(l(r, 'hatirlatildi')) === 'true', olustu: tarihMs(l(r, 'Eklendi')),
      acilis: sayi(l(r, 'acilis')), sonAcilis: sayi(l(r, 'son_acilis')), g: sayi(l(r, 'g')), s: sayi(l(r, 's')),
      _grupYazi: metin(l(r, 'Grup')).trim(),
    };
    if (!o.url) return;
    if (!/^https?:\/\//i.test(o.url)) o.url = 'https://' + o.url.replace(/^\/+/, '');
    if (!o.baslik) o.baslik = o.url.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0];
    if (!o.id) { o.id = yeniId(); o.g = o.s = simdi; o.olustu = o.olustu || simdi; elleLink.push(o); db.kirli = true; }
    db.linkler.set(o.id, o);
  });
  veriOku('Genel').forEach((r) => {
    const k = metin(r[sx('Genel', 'anahtar')]);
    if (!k) return;
    db.genel.set(k, { anahtar: k, deger: notCoz(r[sx('Genel', 'İçerik')], r[sx('Genel', 'html')]), g: sayi(r[sx('Genel', 'g')]), s: sayi(r[sx('Genel', 's')]) });
  });
  veriOku('_Silinenler').forEach((r) => {
    const id = metin(r[0]); if (!id) return;
    db.silinen.set(id, { id, tur: metin(r[1]), g: sayi(r[2]), s: sayi(r[3]) });
  });

  // Tabloya elle yazılan satırlar: yazılan grup adından grubu bul
  if (elleGrup.length || elleLink.length) {
    const yollar = yolHaritasi(db.gruplar);
    const bul = (yazi) => {
      if (!yazi) return '';
      const s = yazi.toLocaleLowerCase('tr');
      for (const [id, y] of yollar) if (y.toLocaleLowerCase('tr') === s) return id;
      for (const [id, o] of db.gruplar) if (o.ad.toLocaleLowerCase('tr') === s) return id;
      const son = s.split('›').pop().trim();
      for (const [id, o] of db.gruplar) if (o.ad.toLocaleLowerCase('tr') === son) return id;
      return '';
    };
    elleGrup.forEach((o) => { const u = bul(o._ustYazi); o.ust = u && u !== o.id ? u : ''; o.sira = sonSira(db.gruplar, 'ust', o.ust, o.id); });
    elleLink.forEach((o) => {
      let gid = bul(o._grupYazi);
      if (!gid) {
        // Grup yazılmadıysa ya da bulunamadıysa: yazılan adla yeni grup ya da "Gelen kutusu"
        const ad = o._grupYazi ? o._grupYazi.split('›').pop().trim() : 'Gelen kutusu';
        gid = bul(ad);
        if (!gid) {
          const yeni = { id: yeniId(), ust: '', sira: sonSira(db.gruplar, 'ust', '', ''), ad, renk: 'gri', not: '', g: simdi, s: simdi };
          db.gruplar.set(yeni.id, yeni);
          yollar.set(yeni.id, ad);
          gid = yeni.id;
        }
      }
      o.grup = gid;
      o.sira = sonSira(db.linkler, 'grup', gid, o.id);
    });
  }
  return db;
}

function sonSira(harita, alan, deger, haricId) {
  let m = -1;
  harita.forEach((o) => { if (o[alan] === deger && o.id !== haricId) m = Math.max(m, o.sira); });
  return m + 1;
}

function yolHaritasi(gruplar) {
  const y = new Map();
  const yol = (id, derin) => {
    if (y.has(id)) return y.get(id);
    const o = gruplar.get(id);
    if (!o) return '';
    const ust = o.ust && gruplar.has(o.ust) && derin < 30 ? yol(o.ust, derin + 1) : '';
    const s = ust ? ust + ' › ' + o.ad : o.ad;
    y.set(id, s);
    return s;
  };
  gruplar.forEach((_, id) => yol(id, 0));
  return y;
}

// Grupları ağaç sırasına göre diz (tabloda okunaklı olsun)
function agacSirasi(gruplar) {
  const cocuk = new Map();
  gruplar.forEach((o) => {
    const u = o.ust && gruplar.has(o.ust) ? o.ust : '';
    if (!cocuk.has(u)) cocuk.set(u, []);
    cocuk.get(u).push(o);
  });
  cocuk.forEach((l) => l.sort((a, b) => a.sira - b.sira));
  const sonuc = [], gorulen = new Set();
  const gez = (u) => (cocuk.get(u) || []).forEach((o) => { if (gorulen.has(o.id)) return; gorulen.add(o.id); sonuc.push(o); gez(o.id); });
  gez('');
  gruplar.forEach((o) => { if (!gorulen.has(o.id)) sonuc.push(o); });   // döngü vb. bozuk kayıtlar
  return sonuc;
}

function sayfaYaz(sayfa, satirlar) {
  const sh = SpreadsheetApp.getActive().getSheetByName(sayfa);
  const t = SAYFALAR[sayfa];
  const n = t.sutun.length;
  if (sh.getMaxRows() < satirlar.length + 50) {
    sh.insertRowsAfter(sh.getMaxRows(), satirlar.length + 300 - sh.getMaxRows());
    bicimle(sh, sayfa);
  }
  const eski = sh.getLastRow();
  if (eski > 1) sh.getRange(2, 1, eski - 1, n).clearContent();
  if (t.kutu && eski > 1) sh.getRange(2, sx(sayfa, t.kutu) + 1, eski - 1, 1).setValue(false);
  if (satirlar.length) sh.getRange(2, 1, satirlar.length, n).setValues(satirlar);
}

function hepsiniYaz(db) {
  const yollar = yolHaritasi(db.gruplar);
  const gSira = agacSirasi(db.gruplar);
  const tarih = (ms) => (ms ? new Date(ms) : '');

  sayfaYaz('Gruplar', gSira.map((o) => {
    const r = new Array(SAYFALAR.Gruplar.sutun.length).fill('');
    const k = (ad, v) => { r[sx('Gruplar', ad)] = v; };
    k('Grup', o.ad); k('Üst grup', o.ust && yollar.has(o.ust) ? yollar.get(o.ust) : ''); k('Renk', RENK_AD[o.renk] || 'Mavi');
    k('Not', kirp(duzMetin(o.not))); k('Güncellendi', tarih(o.g)); k('Sil', false);
    k('id', o.id); k('ust', o.ust || ''); k('sira', o.sira); k('not_html', kirp(o.not)); k('g', o.g); k('s', o.s);
    return r;
  }));

  const gIndeks = new Map();
  gSira.forEach((o, i) => gIndeks.set(o.id, i));
  const linkler = Array.from(db.linkler.values()).sort((a, b) => ((gIndeks.has(a.grup) ? gIndeks.get(a.grup) : 1e9) - (gIndeks.has(b.grup) ? gIndeks.get(b.grup) : 1e9)) || (a.sira - b.sira));
  sayfaYaz('Linkler', linkler.map((o) => {
    const r = new Array(SAYFALAR.Linkler.sutun.length).fill('');
    const k = (ad, v) => { r[sx('Linkler', ad)] = v; };
    k('Başlık', o.baslik); k('Adres', o.url); k('Grup', yollar.get(o.grup) || ''); k('Not', kirp(duzMetin(o.not)));
    k('Durum', DURUM_AD[o.durum] || ''); k('Hatırlat', o.hatirlat ? new Date(o.hatirlat) : ''); k('Eklendi', tarih(o.olustu)); k('Sil', false);
    k('id', o.id); k('grup', o.grup); k('sira', o.sira); k('not_html', kirp(o.not)); k('hatirlatildi', o.hatirlatildi ? 'true' : '');
    k('acilis', o.acilis || 0); k('son_acilis', o.sonAcilis || ''); k('g', o.g); k('s', o.s);
    return r;
  }));

  sayfaYaz('Genel', Array.from(db.genel.values()).map((o) => [GENEL_AD[o.anahtar] || o.anahtar, kirp(duzMetin(o.deger)), o.anahtar, kirp(o.deger), o.g, o.s]));
  sayfaYaz('_Silinenler', Array.from(db.silinen.values()).map((o) => [o.id, o.tur, o.g, o.s]));
}

// ===================================================================== eşitleme
/**
 * İstek: { son, tam, gruplar:[], linkler:[], genel:[], silinen:[{id,tur,g}] }
 * Her kaydın "g" değeri son değiştirildiği zamandır: aynı kayıt iki yerde değiştiyse sonraki kazanır.
 * "s" sunucuya yazıldığı zamandır: cihaz, kendi "son" değerinden sonra değişenleri alır.
 */
function senkron(istek) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const props = PropertiesService.getScriptProperties();
    let imlec = sayi(props.getProperty(IMLEC_OZ));
    const son = sayi(istek.son);
    const gelen = {
      grup: Array.isArray(istek.gruplar) ? istek.gruplar : [],
      link: Array.isArray(istek.linkler) ? istek.linkler : [],
      genel: Array.isArray(istek.genel) ? istek.genel : [],
      silinen: Array.isArray(istek.silinen) ? istek.silinen : [],
    };
    const gelenVar = gelen.grup.length + gelen.link.length + gelen.genel.length + gelen.silinen.length > 0;
    // Hızlı yol: cihazın gönderecek bir şeyi yok ve son eşitlemeden beri tabloda değişiklik yok
    if (!gelenVar && !istek.tam && son > 0 && son >= imlec) {
      return { ok: true, imlec, gruplar: [], linkler: [], genel: [], silinen: [] };
    }

    const simdi = Math.max(Date.now(), imlec + 1);
    const db = hepsiniOku(simdi);
    let kirli = db.kirli;
    const damga = (o) => { o.s = simdi; kirli = true; };
    const harita = { grup: db.gruplar, link: db.linkler, genel: db.genel };

    const uygula = (tur, r) => {
      const id = metin(tur === 'genel' ? r.anahtar : r.id);
      if (!id) return;
      const g = sayi(r.g);
      const m = harita[tur];
      const mevcut = m.get(id);
      const olu = db.silinen.get(id);
      if (olu && olu.g >= g) { damga(olu); return; }        // daha sonra silinmiş: gönderen de silsin
      if (olu) { db.silinen.delete(id); kirli = true; }       // silindikten sonra değiştirilmiş: geri gelsin
      if (mevcut && mevcut.g > g) { damga(mevcut); return; }  // tablodaki daha yeni: gönderene geri dönsün
      const o = temizKayit(tur, r);
      o.g = g;
      damga(o);
      m.set(id, o);
    };
    gelen.grup.forEach((r) => uygula('grup', r));
    gelen.link.forEach((r) => uygula('link', r));
    gelen.genel.forEach((r) => uygula('genel', r));
    gelen.silinen.forEach((r) => {
      const id = metin(r.id), tur = metin(r.tur), g = sayi(r.g);
      if (!id || !harita[tur]) return;
      const mevcut = harita[tur].get(id);
      if (mevcut && mevcut.g > g) { damga(mevcut); return; }  // silinen kayıt başka cihazda sonradan değişmiş
      if (mevcut) harita[tur].delete(id);
      const eski = db.silinen.get(id);
      if (!eski || eski.g < g) db.silinen.set(id, { id, tur, g, s: simdi });
      kirli = true;
    });

    // Eski silinme kayıtlarını temizle
    const sinir = simdi - SILINEN_SAKLA_GUN * 86400000;
    db.silinen.forEach((o, id) => { if (o.s < sinir) { db.silinen.delete(id); kirli = true; } });

    if (kirli) {
      hepsiniYaz(db);
      imlec = simdi;
      props.setProperty(IMLEC_OZ, String(imlec));
    }

    const tam = !!istek.tam || son === 0 || son < sinir;
    const yeni = (o) => tam || o.s > son;
    const temizle = (o) => { const c = {}; for (const k in o) if (k[0] !== '_' && k !== 's') c[k] = o[k]; return c; };
    return {
      ok: true,
      imlec,
      tam,
      gruplar: Array.from(db.gruplar.values()).filter(yeni).map(temizle),
      linkler: Array.from(db.linkler.values()).filter(yeni).map(temizle),
      genel: Array.from(db.genel.values()).filter(yeni).map(temizle),
      silinen: Array.from(db.silinen.values()).filter((o) => o.s > son).map(temizle),
    };
  } finally {
    lock.releaseLock();
  }
}

function temizKayit(tur, r) {
  if (tur === 'grup') {
    return { id: metin(r.id), ust: metin(r.ust), sira: sayi(r.sira), ad: metin(r.ad).slice(0, 500) || 'Grup', renk: RENK_AD[r.renk] ? r.renk : 'mavi', not: metin(r.not) };
  }
  if (tur === 'link') {
    return {
      id: metin(r.id), grup: metin(r.grup), sira: sayi(r.sira), baslik: metin(r.baslik).slice(0, 1000), url: metin(r.url).slice(0, 8000),
      not: metin(r.not), durum: DURUM_AD[r.durum] ? r.durum : '', hatirlat: metin(r.hatirlat), hatirlatildi: !!r.hatirlatildi,
      olustu: sayi(r.olustu), acilis: sayi(r.acilis), sonAcilis: sayi(r.sonAcilis),
    };
  }
  return { anahtar: metin(r.anahtar), deger: metin(r.deger) };
}

// ===================================================================== tabloda elle yapılan değişiklikler
// (basit tetikleyici: kurulum gerekmez) Değişen satırın zaman damgası yenilenir; uygulamalar bir dakika içinde görür.
function onEdit(e) {
  if (!e || !e.range) return;
  const sh = e.range.getSheet();
  const ad = sh.getName();
  if (ad !== 'Gruplar' && ad !== 'Linkler' && ad !== 'Genel') return;
  const t = SAYFALAR[ad];
  const r1 = e.range.getRow(), n = e.range.getNumRows();
  if (r1 + n - 1 < 2 || e.range.getColumn() > t.gorunur) return;

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const simdi = Math.max(Date.now(), sayi(props.getProperty(IMLEC_OZ)) + 1);
    const bas = Math.max(2, r1);
    const say = r1 + n - bas;
    const aralik = sh.getRange(bas, 1, say, t.sutun.length);
    const satirlar = aralik.getValues();
    const silinecek = [];
    const k = (a) => sx(ad, a);
    satirlar.forEach((r, i) => {
      const bos = r.every((x, j) => j === k('Sil') || x === '' || x === false || x == null);
      if (bos) return;
      if (t.kutu && r[k('Sil')] === true) { silinecek.push({ satir: bas + i, id: metin(r[k('id')]) }); return; }
      if (ad === 'Genel') {
        if (!r[k('anahtar')]) return;          // Genel sayfasına yalnızca var olan satırlar
        r[k('html')] = notCoz(r[k('İçerik')], r[k('html')]);
      } else {
        if (!r[k('id')]) return;               // yeni (elle eklenen) satır: ilk eşitlemede numara alır
        r[k('not_html')] = notCoz(r[k('Not')], r[k('not_html')]);
        if (ad === 'Gruplar') r[k('Güncellendi')] = new Date(simdi);
      }
      r[k('g')] = simdi;
      r[k('s')] = simdi;
    });
    aralik.setValues(satirlar);

    if (silinecek.length) satirSil(ad, silinecek, simdi);
    props.setProperty(IMLEC_OZ, String(simdi));
  } finally {
    lock.releaseLock();
  }
}

// "Sil" kutusu işaretlenen satırlar: grup silinirse alt grupları ve linkleri de silinir
function satirSil(ad, silinecek, simdi) {
  const ss = SpreadsheetApp.getActive();
  const olu = [];
  const silGrup = new Set(), silLink = new Set();
  if (ad === 'Linkler') silinecek.forEach((x) => x.id && silLink.add(x.id));
  if (ad === 'Gruplar') {
    const gruplar = veriOku('Gruplar');
    silinecek.forEach((x) => x.id && silGrup.add(x.id));
    let degisti = true;
    while (degisti) {
      degisti = false;
      gruplar.forEach((r) => {
        const id = metin(r[sx('Gruplar', 'id')]), ust = metin(r[sx('Gruplar', 'ust')]);
        if (id && silGrup.has(ust) && !silGrup.has(id)) { silGrup.add(id); degisti = true; }
      });
    }
    veriOku('Linkler').forEach((r) => { if (silGrup.has(metin(r[sx('Linkler', 'grup')]))) silLink.add(metin(r[sx('Linkler', 'id')])); });
  }
  silGrup.forEach((id) => olu.push([id, 'grup', simdi, simdi]));
  silLink.forEach((id) => olu.push([id, 'link', simdi, simdi]));

  const satirlariSil = (sayfa, idler, ekSatirlar) => {
    const sh = ss.getSheetByName(sayfa);
    const son = sh.getLastRow();
    if (son < 2) return;
    const idSutun = sh.getRange(2, sx(sayfa, 'id') + 1, son - 1, 1).getValues();
    const satirlar = new Set(ekSatirlar || []);
    idSutun.forEach((r, i) => { if (r[0] && idler.has(metin(r[0]))) satirlar.add(i + 2); });
    Array.from(satirlar).sort((a, b) => b - a).forEach((s) => sh.deleteRow(s));
    sh.insertRowsAfter(sh.getMaxRows(), satirlar.size);      // satır sayısı azalmasın (biçim korunur)
    bicimle(sh, sayfa);
  };
  const elle = silinecek.filter((x) => !x.id).map((x) => x.satir);   // numarasız (elle eklenmiş) satırlar
  if (ad === 'Gruplar') { satirlariSil('Gruplar', silGrup, elle); if (silLink.size) satirlariSil('Linkler', silLink); }
  else satirlariSil('Linkler', silLink, elle);

  if (olu.length) {
    const sh = ss.getSheetByName('_Silinenler');
    sh.getRange(sh.getLastRow() + 1, 1, olu.length, 4).setValues(olu);
  }
}
