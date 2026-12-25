/*
 * Sahte Google Apps Script ortamı.
 * Code.gs'yi Google'a yüklemeden denemek için: Node testlerinde ve onizleme.html (demo) içinde kullanılır.
 * Yalnızca Code.gs'nin kullandığı kadarını taklit eder. Gerçek sitede (Blogger) yer almaz.
 */
(function (kok) {
  'use strict';

  function sahteKur(secenek) {
    secenek = secenek || {};
    var depo = secenek.depo || { sayfalar: [], ozellik: {}, onbellek: {} };
    var saat = secenek.saat || function () { return Date.now(); };

    function Aralik(sayfa, satir, sutun, satirSay, sutunSay) {
      this.sayfa = sayfa; this.satir = satir; this.sutun = sutun;
      this.satirSay = satirSay || 1; this.sutunSay = sutunSay || 1;
    }
    Aralik.prototype.getValues = function () {
      var v = [];
      for (var r = 0; r < this.satirSay; r++) {
        var satir = this.sayfa.veri[this.satir - 1 + r] || [];
        var x = [];
        for (var c = 0; c < this.sutunSay; c++) {
          var h = satir[this.sutun - 1 + c];
          x.push(h === undefined || h === null ? '' : h);
        }
        v.push(x);
      }
      return v;
    };
    Aralik.prototype.getValue = function () { return this.getValues()[0][0]; };
    Aralik.prototype.setValues = function (v) {
      if (v.length !== this.satirSay || v[0].length !== this.sutunSay) {
        throw new Error('Veri boyutu aralıkla uyuşmuyor: ' + v.length + 'x' + v[0].length + ' / ' + this.satirSay + 'x' + this.sutunSay);
      }
      for (var r = 0; r < v.length; r++) {
        var i = this.satir - 1 + r;
        while (this.sayfa.veri.length <= i) this.sayfa.veri.push([]);
        for (var c = 0; c < v[r].length; c++) this.sayfa.veri[i][this.sutun - 1 + c] = hucreDegeri(v[r][c]);
      }
      return this;
    };
    Aralik.prototype.setValue = function (x) { return this.setValues([[x]]); };
    // Gerçek E-Tablodaki gibi: onay kutusu eklenen hücrelerin değeri FALSE olur
    Aralik.prototype.insertCheckboxes = function () {
      var v = [];
      for (var r = 0; r < this.satirSay; r++) { var x = []; for (var c = 0; c < this.sutunSay; c++) x.push(false); v.push(x); }
      return this.setValues(v);
    };
    ['setFontWeight', 'setNumberFormat', 'setBackground', 'setFontColor', 'setWrap'].forEach(function (ad) {
      Aralik.prototype[ad] = function () { return this; };
    });

    // E-Tablo: başında kesme işareti olan metin, işaretsiz metin olarak saklanır
    function hucreDegeri(x) {
      if (typeof x === 'string' && x.charAt(0) === "'") return x.slice(1);
      return x;
    }

    function Sayfa(kayit) { this.k = kayit; this.veri = kayit.veri; }
    Sayfa.prototype.getName = function () { return this.k.ad; };
    Sayfa.prototype.setName = function (ad) { this.k.ad = ad; return this; };
    Sayfa.prototype.getLastRow = function () {
      for (var i = this.veri.length - 1; i >= 0; i--) {
        var s = this.veri[i] || [];
        for (var c = 0; c < s.length; c++) if (s[c] !== '' && s[c] !== undefined && s[c] !== null) return i + 1;
      }
      return 0;
    };
    Sayfa.prototype.getLastColumn = function () {
      var en = 0;
      this.veri.forEach(function (s) {
        for (var c = (s || []).length - 1; c >= en; c--) if (s[c] !== '' && s[c] !== undefined && s[c] !== null) { en = c + 1; break; }
      });
      return en;
    };
    Sayfa.prototype.getRange = function (a, b, c, d) {
      if (typeof a === 'string') return new Aralik(this, 1, 1, 1, 1); // "A:G" gibi: yalnızca biçim için
      return new Aralik(this, a, b, c, d);
    };
    Sayfa.prototype.getDataRange = function () {
      var son = this.getLastRow(), gen = 0;
      this.veri.forEach(function (s) { gen = Math.max(gen, (s || []).length); });
      return new Aralik(this, 1, 1, Math.max(son, 1), Math.max(gen, 1));
    };
    Sayfa.prototype.appendRow = function (satir) {
      var i = this.getLastRow();
      this.veri.length = i;
      this.veri.push(satir.map(hucreDegeri));
      return this;
    };
    Sayfa.prototype.deleteRow = function (n) { this.veri.splice(n - 1, 1); return this; };
    Sayfa.prototype.insertColumnsBefore = function (sutun, adet) {
      this.veri.forEach(function (s) {
        if (!s) return;
        while (s.length < sutun - 1) s.push('');
        var bos = [];
        for (var i = 0; i < adet; i++) bos.push('');
        Array.prototype.splice.apply(s, [sutun - 1, 0].concat(bos));
      });
      return this;
    };
    Sayfa.prototype.setFrozenRows = function () { return this; };

    var tablo = {
      getSheetByName: function (ad) {
        var k = depo.sayfalar.filter(function (s) { return s.ad === ad; })[0];
        return k ? new Sayfa(k) : null;
      },
      getSheets: function () { return depo.sayfalar.map(function (k) { return new Sayfa(k); }); },
      insertSheet: function (ad) {
        var k = { ad: ad, veri: [] };
        depo.sayfalar.push(k);
        return new Sayfa(k);
      }
    };

    var g = {};
    g.SpreadsheetApp = {
      getActiveSpreadsheet: function () { return tablo; },
      openById: function () { return tablo; }
    };
    g.LockService = {
      getScriptLock: function () {
        return { waitLock: function () {}, tryLock: function () { return true; }, releaseLock: function () {} };
      }
    };
    g.CacheService = {
      getScriptCache: function () {
        return {
          get: function (k) {
            var x = depo.onbellek[k];
            if (!x) return null;
            if (x.bitis < saat()) { delete depo.onbellek[k]; return null; }
            return x.deger;
          },
          put: function (k, v, sn) { depo.onbellek[k] = { deger: String(v), bitis: saat() + (sn || 600) * 1000 }; },
          remove: function (k) { delete depo.onbellek[k]; }
        };
      }
    };
    g.PropertiesService = {
      getScriptProperties: function () {
        return {
          getProperty: function (k) { return depo.ozellik[k] === undefined ? null : depo.ozellik[k]; },
          setProperty: function (k, v) { depo.ozellik[k] = String(v); return this; }
        };
      }
    };
    g.ContentService = {
      MimeType: { JSON: 'application/json' },
      createTextOutput: function (s) {
        return { icerik: s, setMimeType: function () { return this; }, getContent: function () { return this.icerik; } };
      }
    };
    // Dış adres: secenek.urlGetir(url) → { kod, metin } (Google Form sayfası gibi)
    g.UrlFetchApp = {
      fetch: function (url) {
        var y = secenek.urlGetir ? secenek.urlGetir(url) : null;
        if (!y) throw new Error('Adrese ulaşılamadı: ' + url);
        return { getResponseCode: function () { return y.kod || 200; }, getContentText: function () { return y.metin || ''; } };
      }
    };
    var sayac = 0;
    g.Utilities = {
      getUuid: function () {
        sayac++;
        var r = function () { return Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0'); };
        return r() + r() + '-' + r() + '-4' + r().slice(1) + '-' + r() + '-' + r() + r() + r();
      },
      computeHmacSha256Signature: function (mesaj, anahtar) {
        if (secenek.hmac) return secenek.hmac(mesaj, anahtar);
        // Tarayıcı demosu için kriptografik olmayan, kararlı bir özet (yalnızca deneme amaçlı)
        var bayt = [], s = anahtar + '\u0000' + mesaj;
        for (var t = 0; t < 8; t++) {
          var h = (0x811c9dc5 ^ (t * 0x9e3779b1)) >>> 0;
          for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
          bayt.push((h >>> 24) & 255, (h >>> 16) & 255, (h >>> 8) & 255, h & 255);
        }
        return bayt.map(function (b) { return b > 127 ? b - 256 : b; });
      },
      base64EncodeWebSafe: function (bayt) {
        var ikili = bayt.map(function (b) { return String.fromCharCode(b & 255); }).join('');
        var b64 = typeof btoa === 'function' ? btoa(ikili) : Buffer.from(ikili, 'binary').toString('base64');
        return b64.replace(/\+/g, '-').replace(/\//g, '_');
      },
      formatDate: function (d, tz, kalip) {
        var iki = function (n) { return String(n).padStart(2, '0'); };
        return kalip.replace('dd', iki(d.getDate())).replace('MM', iki(d.getMonth() + 1))
          .replace('yyyy', d.getFullYear()).replace('HH', iki(d.getHours())).replace('mm', iki(d.getMinutes()))
          .replace('ss', iki(d.getSeconds()));
      }
    };
    g.depo = depo;
    return g;
  }

  /** Depoyu (tarihlerle birlikte) yazıya çevirir / geri okur — tarayıcı demosu localStorage için. */
  function depoYazi(depo) {
    return JSON.stringify(depo, function (k, v) {
      if (this[k] instanceof Date) return { __t: this[k].getTime() };
      return v;
    });
  }
  function depoOku(yazi) {
    return JSON.parse(yazi, function (k, v) {
      if (v && typeof v === 'object' && typeof v.__t === 'number' && Object.keys(v).length === 1) return new Date(v.__t);
      return v;
    });
  }

  /**
   * Google Form sayfasının taklidi (gerçek formlardaki FB_PUBLIC_LOAD_DATA_ yapısıyla aynı).
   * sorular: [{ baslik, tur (0 kısa yanıt, 1 paragraf, 2 çoktan seçmeli, 6 başlık…), secenekler, zorunlu }]
   */
  function sahteFormHtml(id, baslik, sorular) {
    var no = 100000;
    var ogeler = sorular.map(function (q) {
      no += 7919;
      var giris = q.tur === 6 || q.tur === 8 ? null : [[no * 3 + 11, q.secenekler ? q.secenekler.map(function (x) { return [x, null, null, null, 0]; }) : null, q.zorunlu ? 1 : 0]];
      return [no, q.baslik, q.aciklama || null, q.tur || 0, giris, null, null, null, null, null, null, [null, q.baslik]];
    });
    var veri = [null, [null, ogeler, null, null, null, null, null, null, baslik, null, [null, 0]], '/forms', baslik, null, null, null, '', null, 0, 0, null, '', 0, 'e/' + id, 0, '[]', 0, 0, 1];
    return '<!DOCTYPE html><html><head><title>' + baslik + '</title></head><body>' +
      '<form action="https://docs.google.com/forms/d/e/' + id + '/formResponse" method="POST"></form>' +
      '<script type="text/javascript" nonce="x">var FB_PUBLIC_LOAD_DATA_ = ' + JSON.stringify(veri) + ';<' + '/script></body></html>'; // derleyici sayfayı bölmesin diye
  }

  var disa = { kur: sahteKur, depoYazi: depoYazi, depoOku: depoOku, sahteFormHtml: sahteFormHtml };
  if (typeof module !== 'undefined' && module.exports) module.exports = disa;
  else kok.SahteGAS = disa;
})(typeof window !== 'undefined' ? window : globalThis);
