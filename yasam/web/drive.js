/*
 * Google Drive: eğitim notlarını kişinin kendi Drive'ında Google Doküman olarak saklar.
 * Yalnızca "drive.file" izni kullanılır: uygulama yalnızca kendi açtığı klasörleri ve dosyaları görür.
 *
 * Klasör düzeni:  <Kök klasör> / 2026 / Aralık / 08 / 08.12.2026 - Eğitim adı
 * Kök klasörün adını kişi seçer (varsayılan "Yaşam Ağacı Notları"); yıl, ay, gün klasörleri kendiliğinden açılır.
 *
 * Kullanım: Drive.kur({ ayarAl, ayarYaz })  — ayar: { bagli, email, kokAd, kokId, klasorler:{yol:id}, varsayilan }
 */
var Drive = (function () {
  'use strict';
  var AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var API = 'https://www.googleapis.com/drive/v3/';
  var YUKLE = 'https://www.googleapis.com/upload/drive/v3/files';
  var KLASOR = 'application/vnd.google-apps.folder';
  var DOC = 'application/vnd.google-apps.document';
  var VARSAYILAN_KOK = 'Yaşam Ağacı Notları';
  var d = { ayarAl: function () { return {}; }, ayarYaz: function () {} };
  var erisim = null, bitis = 0;

  function kur(o) { d = o; }
  function ayar() { var a = d.ayarAl() || {}; if (!a.kokAd) a.kokAd = VARSAYILAN_KOK; if (!a.klasorler) a.klasorler = {}; return a; }
  function hata(kod, mesaj) { var e = new Error(mesaj || kod); e.kod = kod; return e; }
  function destek() { return !!(P.driveVar && P.driveVar()); }

  /** Google'dan erişim anahtarı (1 saat geçerli). etkilesimli: izin ekranı gösterilebilir. */
  function anahtar(etkilesimli) {
    if (erisim && Date.now() < bitis - 120000) return Promise.resolve(erisim);
    return P.driveToken(!!etkilesimli).then(function (r) {
      if (r && r.ok && r.token) { erisim = r.token; bitis = Date.now() + (Number(r.sure) || 3500) * 1000; return erisim; }
      throw hata(r && /^(iptal|izin_gerek|ayar_yok|ag)$/.test(r.hata) ? r.hata : 'izin', r && r.hata);
    });
  }

  /** Drive'a istek. 401 gelirse anahtarı bir kez yeniler. */
  function istek(yontem, url, govde, tur, tekrar) {
    return anahtar(false).then(function (t) {
      var b = { 'Authorization': 'Bearer ' + t };
      if (tur) b['Content-Type'] = tur;
      return P.driveIstek({ method: yontem, url: url, headers: b, body: govde || null });
    }).then(function (r) {
      if (!r) throw hata('ag', 'İnternet yok');
      if (r.status === 401 && !tekrar) { erisim = null; return istek(yontem, url, govde, tur, true); }
      if (r.status < 200 || r.status >= 300) {
        var m = ''; try { m = JSON.parse(r.body).error.message; } catch (e) {}
        throw hata(r.status === 404 ? 'yok' : r.status === 0 ? 'ag' : 'drive', m || ('Drive hatası ' + r.status));
      }
      if (!r.body) return {};
      try { return JSON.parse(r.body); } catch (e) { return r.body; }
    });
  }
  function q(s) { return "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"; }

  /** ustId içinde adı "ad" olan klasör; yoksa açar. */
  function klasor(ad, ustId) {
    var sorgu = 'name = ' + q(ad) + ' and mimeType = ' + q(KLASOR) + ' and ' + q(ustId) + ' in parents and trashed = false';
    return istek('GET', API + 'files?fields=files(id)&spaces=drive&q=' + encodeURIComponent(sorgu)).then(function (r) {
      if (r.files && r.files.length) return r.files[0].id;
      return istek('POST', API + 'files?fields=id', JSON.stringify({ name: ad, mimeType: KLASOR, parents: [ustId] }), 'application/json').then(function (x) { return x.id; });
    });
  }
  /** Kök klasör (kişinin seçtiği ad). Silinmiş ya da çöpe atılmışsa yeniden açılır. */
  function kok() {
    var a = ayar();
    var dogrula = a.kokId ? istek('GET', API + 'files/' + a.kokId + '?fields=id,trashed').then(function (r) { return r.trashed ? null : r.id; }, function (e) { if (e.kod === 'yok') return null; throw e; }) : Promise.resolve(null);
    return dogrula.then(function (id) {
      if (id) return id;
      return istek('POST', API + 'files?fields=id', JSON.stringify({ name: a.kokAd, mimeType: KLASOR }), 'application/json').then(function (x) {
        var a2 = ayar(); a2.kokId = x.id; a2.klasorler = {}; d.ayarYaz(a2);
        return x.id;
      });
    });
  }
  /** Kök / yıl / ay / gün klasörü (gerekirse açar, kimlikleri hatırlar). */
  function gunKlasoru(tarih) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(tarih) || [];
    var yil = m[1], ay = AYLAR[Number(m[2]) - 1], gun = m[3];
    return kok().then(function (kokId) {
      var yol = [yil, ay, gun], i = 0, ust = kokId;
      function sonraki() {
        if (i >= yol.length) return Promise.resolve(ust);
        var anahtar2 = kokId + '/' + yol.slice(0, i + 1).join('/');
        var a = ayar();
        var bilinen = a.klasorler[anahtar2];
        var adim = bilinen ? Promise.resolve(bilinen) : klasor(yol[i], ust).then(function (id) {
          var a2 = ayar(); a2.klasorler[anahtar2] = id; d.ayarYaz(a2); return id;
        });
        return adim.then(function (id) { ust = id; i++; return sonraki(); });
      }
      return sonraki();
    });
  }
  /** Google Docs'a gidecek HTML: fotoğraf genişlikleri sayfaya göre piksel olur, hizalama korunur. */
  function belge(html) {
    var d = new DOMParser().parseFromString('<body>' + (html || '') + '</body>', 'text/html');
    d.body.querySelectorAll('img').forEach(function (im) {
      var yuzde = parseFloat(im.style.width) || 100;
      var gw = Number(im.getAttribute('data-w')) || 0, gh = Number(im.getAttribute('data-h')) || 0;
      var w = Math.round(624 * Math.min(100, yuzde) / 100);
      im.setAttribute('width', w); im.style.width = w + 'px';
      if (gw && gh) { var h = Math.round(w * gh / gw); im.setAttribute('height', h); im.style.height = h + 'px'; }
      var hz = im.getAttribute('data-hiza'), ust = im.parentNode;
      if (ust && ust !== d.body && ust.childNodes.length === 1 && hz) ust.style.textAlign = hz === 'sag' ? 'right' : hz === 'sol' ? 'left' : 'center';
    });
    d.body.querySelectorAll('blockquote').forEach(function (q) { q.setAttribute('style', 'margin:6pt 0 6pt 14pt;padding:4pt 10pt;border-left:3pt solid #0B6B3A;background:#EEF6F0;font-style:italic'); });
    return '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>' + d.body.innerHTML + '</body></html>';
  }
  function dosyaAdi(baslik, tarih, ek) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(tarih) || [];
    return (m[3] + '.' + m[2] + '.' + m[1]) + ' - ' + String(baslik || 'Not').replace(/[\\/]/g, '-').slice(0, 150) + (ek ? ' - ' + ek : '');
  }

  /**
   * Notu Google Doküman olarak yazar. docId varsa günceller (adı değiştiyse adını da), yoksa gün klasöründe açar.
   * Döner: { id, link, ad, zaman }
   */
  var DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  /**
   * Gün klasörüne dosya yazar; id verilirse aynı dosyayı günceller (çöpteyse ya da silinmişse yenisini açar).
   * o: { id, ad, tarih, hedefMime (Google Doküman'a çevrilecekse DOC), icerikMime, icerik (metin) | b64 (ikili) }
   */
  function belgeYaz(o) {
    var alanlar = 'fields=id,webViewLink,modifiedTime,name,trashed';
    function yeni() {
      return gunKlasoru(o.tarih).then(function (klasorId) {
        var sinir = 'yasam' + Date.now().toString(36);
        var meta = { name: o.ad, parents: [klasorId] };
        if (o.hedefMime) meta.mimeType = o.hedefMime;
        var bas = '--' + sinir + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) +
          '\r\n--' + sinir + '\r\nContent-Type: ' + o.icerikMime + '\r\n\r\n';
        var son = '\r\n--' + sinir + '--';
        var govde = o.b64 ? { parcalar: [{ metin: bas }, { b64: o.b64 }, { metin: son }] } : bas + o.icerik + son;
        return istek('POST', YUKLE + '?uploadType=multipart&' + alanlar, govde, 'multipart/related; boundary=' + sinir);
      });
    }
    if (!o.id) return yeni();
    return istek('PATCH', YUKLE + '/' + o.id + '?uploadType=media&' + alanlar, o.b64 ? { parcalar: [{ b64: o.b64 }] } : o.icerik, o.icerikMime)
      .then(function (r) {
        if (r.trashed) return yeni();
        if (r.name === o.ad) return r;
        return istek('PATCH', API + 'files/' + o.id + '?' + alanlar, JSON.stringify({ name: o.ad }), 'application/json');
      }, function (e) { if (e.kod === 'yok') return yeni(); throw e; });
  }
  /**
   * Notu Google Doküman olarak yazar. Fotoğraflı notlar Word (.docx) olarak gönderilir ve Google onu Doküman'a
   * çevirir: fotoğraflar belgenin içinde kalır, ayrıca paylaşılmaz. Fotoğrafsız notlar HTML olarak gider.
   * o: { docId, baslik, ek, tarih, html } ya da { ..., b64 }
   */
  function notYaz(o) {
    var ad = dosyaAdi(o.baslik, o.tarih, o.ek);
    return belgeYaz({ id: o.docId, ad: ad, tarih: o.tarih, hedefMime: DOC,
      icerikMime: o.b64 ? DOCX : 'text/html; charset=UTF-8', b64: o.b64, icerik: o.b64 ? null : belge(o.html) })
      .then(function (r) { return { id: r.id, link: r.webViewLink || ('https://docs.google.com/document/d/' + r.id + '/edit'), ad: r.name || ad, zaman: r.modifiedTime || new Date().toISOString(), yol: yol(o.tarih) }; });
  }
  /** Word dosyası (.docx) olarak Drive'a kaydeder (Doküman'a çevirmeden). o: { id, baslik, ek, tarih, b64 } */
  function wordYaz(o) {
    var ad = dosyaAdi(o.baslik, o.tarih, o.ek) + '.docx';
    return belgeYaz({ id: o.id, ad: ad, tarih: o.tarih, icerikMime: DOCX, b64: o.b64 })
      .then(function (r) { return { id: r.id, link: r.webViewLink || ('https://drive.google.com/file/d/' + r.id + '/view'), ad: r.name || ad, yol: yol(o.tarih) }; });
  }
  /** Dosyanın Drive'daki yeri (gösterim için): [kök, yıl, ay, gün] */
  function yol(tarih) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(tarih || '') || [];
    return [ayar().kokAd, m[1], AYLAR[Number(m[2]) - 1], m[3]].filter(Boolean);
  }

  /** Doküman Drive'da en son ne zaman değişti (Google Docs'ta elle düzenlenmiş olabilir). */
  function bilgi(docId) {
    return istek('GET', API + 'files/' + docId + '?fields=id,modifiedTime,trashed,webViewLink');
  }
  /** Dokümanın içeriği (uygulamanın düzenleyicisine uygun sade HTML). */
  function notOku(docId) {
    return istek('GET', API + 'files/' + docId + '/export?mimeType=text%2Fhtml').then(function (html) { return sadeHtml(String(html || '')); });
  }
  /** Google Docs'un dışa aktardığı HTML'deki sınıf stillerini satır içine alır, gerisini atar. */
  function sadeHtml(html) {
    var stiller = {};
    var css = (/<style[^>]*>([\s\S]*?)<\/style>/i.exec(html) || [])[1] || '';
    css.replace(/\.([\w-]+)\s*\{([^}]*)\}/g, function (_, ad, govde) { stiller[ad] = (stiller[ad] || '') + govde + ';'; return ''; });
    var IZINLI = /^(font-weight|font-style|text-decoration|color|background-color|font-size|font-family|text-align)$/;
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var kok2 = doc.body;
    kok2.querySelectorAll('script,style,iframe,object,embed,link,meta').forEach(function (n) { n.remove(); });
    kok2.querySelectorAll('*').forEach(function (n) {
      [].slice.call(n.attributes).forEach(function (at) { if (/^on/i.test(at.name) || (/^(href|src)$/i.test(at.name) && /^\s*javascript:/i.test(at.value))) n.removeAttribute(at.name); });
      var stil = [];
      (n.getAttribute('class') || '').split(/\s+/).forEach(function (s) { if (stiller[s]) stil.push(stiller[s]); });
      if (n.getAttribute('style')) stil.push(n.getAttribute('style'));
      var kalan = [];
      stil.join(';').split(';').forEach(function (x) {
        var i = x.indexOf(':'); if (i < 0) return;
        var ad = x.slice(0, i).trim().toLowerCase(), deger = x.slice(i + 1).trim();
        if (!IZINLI.test(ad)) return;
        if (ad === 'font-weight' && !/bold|[6-9]00/.test(deger)) return;
        if (ad === 'font-style' && deger !== 'italic') return;
        if (ad === 'text-decoration' && !/underline|line-through/.test(deger)) return;
        if ((ad === 'color' && /^#0{6}$|^#000$|rgb\(0, ?0, ?0\)/i.test(deger)) || (ad === 'background-color' && /transparent|#fff(fff)?$/i.test(deger))) return;
        if (ad === 'font-size' && /^1[01](\.\d+)?pt$/.test(deger)) return;     // olağan boyut
        if (ad === 'font-family' && /^"?Arial"?$/i.test(deger)) return;        // Docs'un varsayılanı
        if (ad === 'text-align' && /left|start/.test(deger)) return;
        kalan.push(ad + ':' + deger);
      });
      n.removeAttribute('class'); n.removeAttribute('id');
      if (n.tagName === 'IMG') {                         // fotoğraf: boyutu sayfaya oranla geri al
        var gp = parseFloat((stil.join(';').match(/(?:^|;)\s*width:\s*([\d.]+)px/) || [])[1]) || Number(n.getAttribute('width')) || 0;
        var yp = parseFloat((stil.join(';').match(/(?:^|;)\s*height:\s*([\d.]+)px/) || [])[1]) || Number(n.getAttribute('height')) || 0;
        n.removeAttribute('width'); n.removeAttribute('height');
        if (gp) { n.setAttribute('data-w', Math.round(gp)); if (yp) n.setAttribute('data-h', Math.round(yp)); kalan = ['width:' + Math.min(100, Math.round(gp / 624 * 100)) + '%']; }
        else kalan = [];
        n.setAttribute('data-hiza', 'orta');
      }
      if (kalan.length) n.setAttribute('style', kalan.join(';')); else n.removeAttribute('style');
    });
    kok2.querySelectorAll('a[href^="https://www.google.com/url?q="]').forEach(function (a) {
      try { a.setAttribute('href', decodeURIComponent(a.getAttribute('href').split('q=')[1].split('&')[0])); } catch (e) {}
    });
    return kok2.innerHTML.replace(/<span>([\s\S]*?)<\/span>/g, '$1').trim();
  }

  // ---------------------------------------------------------------- dosya ve fotoğraf yükleme
  /** Kök altında ad ad klasör yolu (ör. ['Eğitim Dosyaları', 'Özel ders']). */
  function yolKlasoru(yol) {
    return kok().then(function (kokId) {
      var i = 0, ust = kokId;
      function sonraki() {
        if (i >= yol.length) return Promise.resolve(ust);
        var anahtar2 = kokId + '/' + yol.slice(0, i + 1).join('/');
        var bilinen = ayar().klasorler[anahtar2];
        return (bilinen ? Promise.resolve(bilinen) : klasor(yol[i], ust).then(function (id) { var a2 = ayar(); a2.klasorler[anahtar2] = id; d.ayarYaz(a2); return id; }))
          .then(function (id) { ust = id; i++; return sonraki(); });
      }
      return sonraki();
    });
  }
  /** Bir dosyayı (base64) klasöre yükler. Döner: { id, link, ad } */
  function dosyaYukle(o) {
    var sinir = 'yasam' + Date.now().toString(36);
    var bas = '--' + sinir + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name: o.ad, parents: [o.klasorId] }) +
      '\r\n--' + sinir + '\r\nContent-Type: ' + (o.mime || 'application/octet-stream') + '\r\n\r\n';
    var son = '\r\n--' + sinir + '--';
    return istek('POST', YUKLE + '?uploadType=multipart&fields=id,webViewLink,name', { parcalar: [{ metin: bas }, { b64: o.b64 }, { metin: son }] }, 'multipart/related; boundary=' + sinir)
      .then(function (r) { return { id: r.id, link: r.webViewLink || ('https://drive.google.com/file/d/' + r.id + '/view'), ad: r.name || o.ad }; });
  }
  /** Bağlantıya sahip olan herkes görebilsin (Google Docs fotoğrafı ancak böyle gösterebilir). */
  function baglantiylaAc(id) {
    return istek('POST', API + 'files/' + id + '/permissions?fields=id', JSON.stringify({ role: 'reader', type: 'anyone' }), 'application/json');
  }
  /** Not fotoğrafını gün klasöründeki "Fotoğraflar"a yükler; Docs'un okuyacağı adresi döner. */
  function fotoYukle(dataUrl, tarih, ad) {
    var m = /^data:(image\/[\w.+-]+);base64,(.+)$/.exec(dataUrl);
    if (!m) return Promise.reject(hata('foto', 'Fotoğraf okunamadı'));
    return gunKlasoru(tarih).then(function (gunId) { return klasor('Fotoğraflar', gunId); }).then(function (kid) {
      return dosyaYukle({ ad: ad + (m[1] === 'image/png' ? '.png' : '.jpg'), mime: m[1], b64: m[2], klasorId: kid });
    }).then(function (r) { return baglantiylaAc(r.id).then(function () { return r.id; }); });
  }
  /** Not fotoğrafını günün "Fotoğraflar" klasörüne koyar (yalnızca sahibi görür, paylaşılmaz). */
  function fotoKaydet(dataUrl, tarih, ad) {
    var m = /^data:(image\/[\w.+-]+);base64,(.+)$/.exec(dataUrl);
    if (!m) return Promise.reject(hata('foto', 'Fotoğraf okunamadı'));
    return gunKlasoru(tarih).then(function (gunId) { return klasor('Fotoğraflar', gunId); }).then(function (kid) {
      return dosyaYukle({ ad: ad + (m[1] === 'image/png' ? '.png' : '.jpg'), mime: m[1], b64: m[2], klasorId: kid });
    });
  }
  function fotoAdresi(id) { return 'https://lh3.googleusercontent.com/d/' + id + '=s1600'; }
  function dosyaSil(id) { return istek('PATCH', API + 'files/' + id + '?fields=id', JSON.stringify({ trashed: true }), 'application/json'); }

  /** Bağlan: izin ekranı → hesap adı → kök klasör. */
  function baglan() {
    erisim = null;
    return anahtar(true).then(function () {
      return istek('GET', API + 'about?fields=user(emailAddress,displayName)');
    }).then(function (r) {
      var a = ayar(); a.bagli = true; a.email = (r.user && r.user.emailAddress) || ''; d.ayarYaz(a);
      return kok();
    }).then(function () { return ayar(); });
  }
  function kopar() {
    erisim = null;
    var a = ayar(); a.bagli = false; d.ayarYaz(a);
    return P.driveCikis();
  }
  /** Kök klasörün adını değiştirir (Drive'daki klasörün adı da değişir). */
  function kokAdiDegistir(yeniAd) {
    yeniAd = String(yeniAd || '').trim().slice(0, 100) || VARSAYILAN_KOK;
    var a = ayar(); a.kokAd = yeniAd; d.ayarYaz(a);
    if (!a.bagli) return Promise.resolve();
    return kok().then(function (id) { return istek('PATCH', API + 'files/' + id + '?fields=id', JSON.stringify({ name: yeniAd }), 'application/json'); });
  }
  function kokLinki() { var a = ayar(); return a.kokId ? 'https://drive.google.com/drive/folders/' + a.kokId : 'https://drive.google.com/'; }

  return { kur: kur, destek: destek, ayar: ayar, yol: yol, wordYaz: wordYaz, fotoKaydet: fotoKaydet, yolKlasoru: yolKlasoru, dosyaYukle: dosyaYukle, fotoYukle: fotoYukle, fotoAdresi: fotoAdresi, dosyaSil: dosyaSil, baglan: baglan, kopar: kopar, notYaz: notYaz, notOku: notOku, bilgi: bilgi,
    kokAdiDegistir: kokAdiDegistir, kokLinki: kokLinki, sadeHtml: sadeHtml, dosyaAdi: dosyaAdi, VARSAYILAN_KOK: VARSAYILAN_KOK };
})();
