/*
 * Notları Word (.docx) dosyasına çevirir. Kalın, italik, altı çizili, üstü çizili,
 * yazı rengi, vurgu (arka plan) rengi, yazı boyutu, başlıklar ve maddeler korunur.
 * Dış kütüphane kullanmaz: belge XML'i ve ZIP paketi burada üretilir.
 */
var Docx = (function () {
  'use strict';

  // ---------------------------------------------------------------- ZIP (sıkıştırmasız)
  var CRC = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(u8) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function utf8(s) { return new TextEncoder().encode(s); }

  function zip(dosyalar) {
    var simdi = new Date();
    var saat = (simdi.getHours() << 11) | (simdi.getMinutes() << 5) | (simdi.getSeconds() >> 1);
    var gun = ((simdi.getFullYear() - 1980) << 9) | ((simdi.getMonth() + 1) << 5) | simdi.getDate();
    var parcalar = [], merkez = [], konum = 0;
    dosyalar.forEach(function (f) {
      var ad = utf8(f.ad), veri = f.veri, c = crc32(veri);
      var h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, saat, true); h.setUint16(12, gun, true); h.setUint32(14, c, true);
      h.setUint32(18, veri.length, true); h.setUint32(22, veri.length, true); h.setUint16(26, ad.length, true); h.setUint16(28, 0, true);
      parcalar.push(new Uint8Array(h.buffer), ad, veri);
      var m = new DataView(new ArrayBuffer(46));
      m.setUint32(0, 0x02014b50, true); m.setUint16(4, 20, true); m.setUint16(6, 20, true); m.setUint16(8, 0x0800, true);
      m.setUint16(10, 0, true); m.setUint16(12, saat, true); m.setUint16(14, gun, true); m.setUint32(16, c, true);
      m.setUint32(20, veri.length, true); m.setUint32(24, veri.length, true); m.setUint16(28, ad.length, true);
      m.setUint16(30, 0, true); m.setUint16(32, 0, true); m.setUint16(34, 0, true); m.setUint16(36, 0, true);
      m.setUint32(38, 0, true); m.setUint32(42, konum, true);
      merkez.push(new Uint8Array(m.buffer), ad);
      konum += 30 + ad.length + veri.length;
    });
    var merkezBoy = merkez.reduce(function (t, p) { return t + p.length; }, 0);
    var son = new DataView(new ArrayBuffer(22));
    son.setUint32(0, 0x06054b50, true); son.setUint16(8, dosyalar.length, true); son.setUint16(10, dosyalar.length, true);
    son.setUint32(12, merkezBoy, true); son.setUint32(16, konum, true);
    var hepsi = parcalar.concat(merkez, [new Uint8Array(son.buffer)]);
    var boy = hepsi.reduce(function (t, p) { return t + p.length; }, 0);
    var out = new Uint8Array(boy), i = 0;
    hepsi.forEach(function (p) { out.set(p, i); i += p.length; });
    return out;
  }

  function base64(u8) {
    var s = '';
    for (var i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  }

  // ---------------------------------------------------------------- HTML → paragraflar
  function hex(renk) {
    if (!renk) return '';
    renk = String(renk).trim().toLowerCase();
    var m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(renk);
    if (m) {
      if (m[4] !== undefined && parseFloat(m[4]) === 0) return '';
      return [m[1], m[2], m[3]].map(function (x) { return ('0' + Math.min(255, +x).toString(16)).slice(-2); }).join('').toUpperCase();
    }
    m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(renk);
    if (m) {
      var h = m[1];
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return h.toUpperCase();
    }
    var ad = { black: '000000', white: 'FFFFFF', red: 'FF0000', green: '008000', blue: '0000FF', yellow: 'FFFF00', orange: 'FFA500', purple: '800080', gray: '808080', grey: '808080' };
    return ad[renk] || '';
  }
  function boyut(v) {
    // CSS boyutu → yarım punto (Word "sz")
    var m = /^([\d.]+)(px|pt|em|rem)?$/.exec(String(v || '').trim());
    if (!m) return 0;
    var n = parseFloat(m[1]), birim = m[2] || 'px';
    var pt = birim === 'pt' ? n : birim === 'px' ? n * 0.75 : n * 12;
    return Math.max(12, Math.min(144, Math.round(pt * 2)));
  }
  var BASLIK = { h1: 36, h2: 30, h3: 26, h4: 24 };
  var BLOK = { p: 1, div: 1, h1: 1, h2: 1, h3: 1, h4: 1, h5: 1, h6: 1, li: 1, blockquote: 1, pre: 1 };

  function bicim(el, ust) {
    var f = Object.assign({}, ust);
    var t = el.tagName.toLowerCase();
    if (t === 'b' || t === 'strong') f.b = true;
    if (t === 'i' || t === 'em') f.i = true;
    if (t === 'u' || t === 'ins') f.u = true;
    if (t === 's' || t === 'strike' || t === 'del') f.s = true;
    if (BASLIK[t]) { f.b = true; f.sz = BASLIK[t]; }
    if (t === 'font' && el.getAttribute('color')) f.renk = hex(el.getAttribute('color')) || f.renk;
    var st = el.style;
    if (st) {
      var fw = st.fontWeight;
      if (fw === 'bold' || fw === 'bolder' || +fw >= 600) f.b = true;
      else if (fw === 'normal' || (+fw && +fw < 600)) f.b = false;
      if (st.fontStyle === 'italic') f.i = true;
      var td = (st.textDecorationLine || st.textDecoration || '');
      if (td.indexOf('underline') >= 0) f.u = true;
      if (td.indexOf('line-through') >= 0) f.s = true;
      if (st.color) f.renk = hex(st.color) || f.renk;
      if (st.backgroundColor) { var bg = hex(st.backgroundColor); if (bg) f.zemin = bg; }
      if (st.fontSize) { var z = boyut(st.fontSize); if (z) f.sz = z; }
    }
    return f;
  }

  function paragraflar(html) {
    var kap = document.createElement('div');
    kap.innerHTML = html || '';
    var out = [], cur = null;
    function yeni(oz) { cur = { parca: [], oz: oz || {} }; out.push(cur); return cur; }
    function yaz(t, f) { if (!cur) yeni(); cur.parca.push({ t: t, f: f }); }
    function gez(dugum, f, liste) {
      for (var n = dugum.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3) {
          var t = n.nodeValue.replace(/[\r\n\t]+/g, ' ');
          if (t) yaz(t, f);
          continue;
        }
        if (n.nodeType !== 1) continue;
        var tag = n.tagName.toLowerCase();
        if (tag === 'br') { if (!cur) yeni(); cur = null; continue; }
        if (tag === 'style' || tag === 'script') continue;
        var g = bicim(n, f);
        if (tag === 'ul' || tag === 'ol') { cur = null; gez(n, g, { tur: tag, no: 0 }); cur = null; continue; }
        if (BLOK[tag]) {
          yeni({ baslik: !!BASLIK[tag] });
          if (tag === 'li' && liste) { liste.no++; yaz(liste.tur === 'ol' ? liste.no + '. ' : '•  ', g); cur.oz.madde = true; }
          gez(n, g, null);
          cur = null;
          continue;
        }
        gez(n, g, liste);
      }
    }
    gez(kap, {}, null);
    return out.filter(function (p, i) {
      // art arda boş satırları teke indir
      var bos = !p.parca.some(function (x) { return x.t.trim(); });
      if (!bos) return true;
      var onceki = out[i - 1];
      return !(onceki && !onceki.parca.some(function (x) { return x.t.trim(); }));
    });
  }

  // ---------------------------------------------------------------- Word XML
  function x(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function kosu(t, f) {
    f = f || {};
    var p = '';
    if (f.b) p += '<w:b/><w:bCs/>';
    if (f.i) p += '<w:i/><w:iCs/>';
    if (f.s) p += '<w:strike/>';
    if (f.renk) p += '<w:color w:val="' + f.renk + '"/>';
    if (f.sz) p += '<w:sz w:val="' + f.sz + '"/><w:szCs w:val="' + f.sz + '"/>';
    if (f.u) p += '<w:u w:val="single"/>';
    if (f.zemin) p += '<w:shd w:val="clear" w:color="auto" w:fill="' + f.zemin + '"/>';
    return '<w:r>' + (p ? '<w:rPr>' + p + '</w:rPr>' : '') + '<w:t xml:space="preserve">' + x(t) + '</w:t></w:r>';
  }
  function paragrafXml(parcalar, oz) {
    oz = oz || {};
    var pPr = '';
    if (oz.madde) pPr += '<w:ind w:left="360"/>';
    if (oz.sonra !== undefined) pPr += '<w:spacing w:after="' + oz.sonra + '"/>';
    if (oz.sayfaSonu) pPr = '<w:pageBreakBefore/>' + pPr;
    return '<w:p>' + (pPr ? '<w:pPr>' + pPr + '</w:pPr>' : '') + parcalar.map(function (k) { return kosu(k.t, k.f); }).join('') + '</w:p>';
  }

  /**
   * belge = { baslik, bolumler: [{ baslik, alt, html }] } → base64 .docx
   * Birden çok bölüm varsa her biri yeni sayfada başlar.
   */
  function olustur(belge) {
    var govde = '';
    var tekBolum = belge.bolumler.length === 1;
    if (!tekBolum && belge.baslik) {
      govde += paragrafXml([{ t: belge.baslik, f: { b: true, sz: 40, renk: '0B6B3A' } }], { sonra: 120 });
      if (belge.alt) govde += paragrafXml([{ t: belge.alt, f: { renk: '5F7066', sz: 20 } }], { sonra: 240 });
    }
    belge.bolumler.forEach(function (b, i) {
      govde += paragrafXml([{ t: b.baslik || '', f: { b: true, sz: tekBolum ? 36 : 30, renk: '0B6B3A' } }], { sonra: 60, sayfaSonu: !tekBolum && i > 0 });
      if (b.alt) govde += paragrafXml([{ t: b.alt, f: { renk: '5F7066', sz: 20 } }], { sonra: 240 });
      paragraflar(b.html).forEach(function (p) { govde += paragrafXml(p.parca, p.oz); });
    });
    var belgeXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + govde +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr>' +
      '</w:body></w:document>';
    var stiller = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults>' +
      '<w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="tr-TR" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault>' +
      '<w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault>' +
      '</w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>';
    var zaman = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    var cekirdek = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title>' + x(belge.baslik || '') + '</dc:title><dc:creator>Yaşam Ağacı</dc:creator>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + zaman + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + zaman + '</dcterms:modified></cp:coreProperties>';
    var turler = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>';
    var kok = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>';
    var belgeIliski = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
    return base64(zip([
      { ad: '[Content_Types].xml', veri: utf8(turler) },
      { ad: '_rels/.rels', veri: utf8(kok) },
      { ad: 'docProps/core.xml', veri: utf8(cekirdek) },
      { ad: 'word/document.xml', veri: utf8(belgeXml) },
      { ad: 'word/_rels/document.xml.rels', veri: utf8(belgeIliski) },
      { ad: 'word/styles.xml', veri: utf8(stiller) },
    ]));
  }

  /** Dosya adı için güvenli metin. */
  function dosyaAdi(s) {
    return String(s || 'Not').replace(/[\\/:*?"<>|\u0000-\u001F]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Not';
  }

  return { olustur: olustur, dosyaAdi: dosyaAdi, MIME: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
})();
