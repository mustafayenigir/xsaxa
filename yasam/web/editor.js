/*
 * Zengin metin düzenleyici (günlük ve eğitim notları): kalın, italik, altı çizili, üstü çizili,
 * yazı rengi, vurgu rengi, büyüt / küçült, madde, geri al; Word'e kaydet; sesli dikte.
 * Notlar cihazda saklanır (P.al / P.yaz). Kayıt: { tur, baslik, alt, tarih, html, guncel, ... }
 */
var Editor = (function () {
  'use strict';
  var el = UI.el;

  var YAZI_RENK = [['Varsayılan', ''], ['Kırmızı', '#C62828'], ['Turuncu', '#E65100'], ['Yeşil', '#2E7D32'], ['Mavi', '#1565C0'], ['Lacivert', '#283593'],
    ['Mor', '#6A1B9A'], ['Pembe', '#AD1457'], ['Turkuaz', '#00838F'], ['Kahverengi', '#5D4037'], ['Gri', '#616161'], ['Altın', '#B8860B']];
  var VURGU_RENK = [['Yok', ''], ['Sarı', '#FFF176'], ['Yeşil', '#B9F6CA'], ['Mavi', '#B3E5FC'], ['Pembe', '#F8BBD0'], ['Turuncu', '#FFCC80'],
    ['Mor', '#E1BEE7'], ['Kırmızı', '#FFCDD2'], ['Gri', '#E0E0E0'], ['Turkuaz', '#B2EBF2'], ['Limon', '#F0F4C3'], ['Şeftali', '#FFE0B2']];
  var ISARET = '#010203';  // "rengi kaldır" için geçici renk

  // ------------------------------------------------------------- kayıt
  function kayitAl(anahtar, varsayilan) {
    var k = P.al(anahtar);
    return k ? Object.assign({}, varsayilan || {}, k) : Object.assign({ html: '' }, varsayilan || {});
  }
  function bosMu(html) {
    var d = el('div'); d.innerHTML = html || '';
    return !d.textContent.trim() && !d.querySelector('img');
  }
  /** Cihazdaki önbelleğe yazar; Excel'e gönderme işini uygulama (Editor.onKayit) üstlenir. */
  function kayitYaz(anahtar, kayit) {
    var bos = bosMu(kayit.html) && !kayit.doc;       // Google Doküman'daki not boşaltılsa da silinmez
    if (bos) {
      if (!P.al(anahtar)) return;
      P.sil(anahtar);
    } else {
      kayit.guncel = new Date().toISOString();
      P.yaz(anahtar, kayit);
    }
    if (Editor.onKayit) Editor.onKayit(anahtar, bos ? null : kayit);
  }
  /** Excel'de okunacak düz metin (paragraflar ayrı satırda). */
  function satirliMetin(html) {
    var d = el('div');
    d.innerHTML = String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/?(p|div|li|h\d)\b[^>]*>/gi, '\n$&').replace(/<li\b[^>]*>/gi, '$&• ');
    return d.textContent.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  var acikDurum = null;
  /** Excel'e gönderim durumu: açık düzenleyicide gösterilir. */
  function esitlemeDurumu(anahtar, d) {
    if (!acikDurum || acikDurum.anahtar !== anahtar) return;
    var drivede = (P.al(anahtar) || {}).hedef === 'doc';
    if (drivede && d === 'tamam') return;                  // Drive'daki notta asıl durum Drive'ınki (bulutta yalnızca linki durur)
    acikDurum.yaz(d === 'tamam' ? '☁️ Uygulamada kaydedildi' : d === 'hata' ? '📴 İnternet yok; bağlanınca kaydedilecek' :
      d === 'eski' ? '⚠️ Şu an gönderilemiyor; düzelince kaydedilecek' :
      d === 'doc-bekliyor' ? '📁 Google Drive\'a kaydedilecek…' : d === 'doc-tamam' ? '✅ Google Drive\'a kaydedildi' :
      d === 'doc-izin' ? '⚠️ Google izni gerekli: Profilim\'den Drive\'ı yeniden bağlayın' :
      d === 'doc-bagli-degil' ? '⚠️ Google Drive bağlı değil; cihazda saklanıyor' : '✓ Kaydedildi');
  }
  function duzMetin(html, uzunluk) {
    var d = el('div');
    d.innerHTML = String(html || '').replace(/<\/?(p|div|li|h\d|br)\b[^>]*>/gi, ' $&');
    var t = d.textContent.replace(/\s+/g, ' ').trim();
    return uzunluk && t.length > uzunluk ? t.slice(0, uzunluk - 1) + '…' : t;
  }
  function kelimeSayisi(html) { var t = duzMetin(html); return t ? t.split(' ').length : 0; }

  // ------------------------------------------------------------- resim
  /** Dosyadaki resmi küçültüp (en çok enCok px) data URL yapar. */
  function resimHazirla(dosya, enCok) {
    return new Promise(function (coz, reddet) {
      var fr = new FileReader();
      fr.onerror = reddet;
      fr.onload = function () {
        var im = new Image();
        im.onerror = reddet;
        im.onload = function () {
          var w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, enCok / Math.max(w, h));
          var c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
          var x = c.getContext('2d');
          x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
          x.drawImage(im, 0, 0, c.width, c.height);
          var png = /png|gif/.test(dosya.type) && dosya.size < 200000;
          coz({ src: png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.78), w: c.width, h: c.height });
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(dosya);
    });
  }

  /**
   * Nottaki resim, nota gömülü değilse (web sayfasından ya da Word'den yapıştırılınca yalnızca adresi gelir)
   * resmin kendisini alıp gömer; böylece Drive'a, Word'e ve buluta fotoğrafın kendisi gider.
   * Sırayla: bilgisayar uygulamasının köprüsü (dosya ve web adresi), sonra doğrudan okuma.
   */
  function gomuluMu(src) { return /^data:image\/(png|jpe?g);base64,/.test(src || ''); }
  function resmiGom(src, enCok) {
    if (!src || gomuluMu(src)) return Promise.resolve(null);
    function blobdan(b) {
      if (!b || !b.size) throw new Error('bos');
      if (!/^image\//.test(b.type)) b = new Blob([b], { type: 'image/jpeg' });
      return resimHazirla(b, enCok || 1600);
    }
    function dogrudan() { return fetch(src).then(function (r) { if (!r.ok) throw new Error('yok'); return r.blob(); }).then(blobdan); }
    var kopru = (P.resimGetir && /^(https?|file):/i.test(src))
      ? P.resimGetir(src).then(function (r) {
        if (!r || !r.ok || !r.b64) throw new Error('yok');
        return fetch('data:' + (r.mime || 'image/jpeg') + ';base64,' + r.b64).then(function (x) { return x.blob(); }).then(blobdan);
      })
      : Promise.reject(new Error('kopru yok'));
    return kopru.catch(dogrudan).catch(function () { return null; });
  }
  /** html'deki gömülü olmayan resimleri gömer → { html, gomulen, kalan, toplam } */
  function resimleriGom(html, enCok) {
    var d = el('div'); d.innerHTML = html || '';
    var l = [].slice.call(d.querySelectorAll('img'));
    var bekleyen = l.filter(function (im) { return !gomuluMu(im.getAttribute('src')); });
    if (!bekleyen.length) return Promise.resolve({ html: html, gomulen: 0, kalan: 0, toplam: l.length });
    var gomulen = 0;
    return bekleyen.reduce(function (zincir, im) {
      return zincir.then(function () {
        return resmiGom(im.getAttribute('src'), enCok).then(function (r) {
          if (!r) return;
          resmeYaz(im, r); gomulen++;
        });
      });
    }, Promise.resolve()).then(function () {
      return { html: gomulen ? d.innerHTML : html, gomulen: gomulen, kalan: bekleyen.length - gomulen, toplam: l.length };
    });
  }
  function resmeYaz(im, r) {
    im.setAttribute('src', r.src);
    im.setAttribute('data-w', r.w); im.setAttribute('data-h', r.h);
    if (!im.getAttribute('data-hiza')) im.setAttribute('data-hiza', 'orta');
    if (!im.style.width) im.style.width = (r.w >= r.h ? 100 : 60) + '%';
    im.removeAttribute('width'); im.removeAttribute('height'); im.style.height = '';
  }

  // ------------------------------------------------------------- yazdır / PDF
  var YAZI_TIPLERI = [['Varsayılan', ''], ['Arial', 'Arial, Helvetica, sans-serif'], ['Calibri', 'Calibri, Carlito, sans-serif'], ['Times New Roman', '"Times New Roman", Times, serif'],
    ['Georgia', 'Georgia, serif'], ['Verdana', 'Verdana, sans-serif'], ['Courier New', '"Courier New", monospace'], ['Comic Sans', '"Comic Sans MS", "Comic Neue", cursive']];
  function kacis(t) { return String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  /** Yazıcıya / PDF'e hazır A4 sayfası. */
  function yazdirmaBelgesi(k) {
    return '<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>' + kacis(k.baslik || 'Not') + '</title><style>' +
      '@page{size:A4;margin:18mm 17mm}body{font-family:Calibri,Carlito,Arial,sans-serif;font-size:12pt;line-height:1.5;color:#111;margin:0}' +
      'h1.ust{font-size:20pt;color:#0B6B3A;margin:0 0 2pt}.alt{color:#5F7066;font-size:10pt;margin:0 0 14pt}' +
      'h1{font-size:20pt}h2{font-size:16pt}h3{font-size:13.5pt}p{margin:0 0 6pt}img{max-width:100%;height:auto}' +
      'img[data-hiza="orta"]{display:block;margin:6pt auto}img[data-hiza="sol"]{float:left;margin:0 10pt 6pt 0}img[data-hiza="sag"]{float:right;margin:0 0 6pt 10pt}' +
      'blockquote{margin:6pt 0;padding:4pt 10pt;border-left:3pt solid #0B6B3A;background:#EEF6F0;font-style:italic}' +
      '</style></head><body><h1 class="ust">' + kacis(k.baslik || '') + '</h1>' + (k.alt ? '<p class="alt">' + kacis(k.alt) + '</p>' : '') + (k.html || '') + '</body></html>';
  }
  function yazdir(k, pdf) {
    if (bosMu(k.html)) { UI.tost('Yazdırılacak not yok.'); return; }
    var ad = Docx.dosyaAdi(k.wordAdi || k.baslik || 'Not');
    var html = yazdirmaBelgesi(k);
    if (pdf && P.pdfKaydet) {
      P.pdfKaydet(ad + '.pdf', html).then(function (r) {
        if (!r || !r.ok) { if (!r || !r.iptal) UI.tost((r && r.mesaj) || 'PDF kaydedilemedi.'); return; }
        var ic = el('div');
        ic.appendChild(el('p', '', 'PDF kaydedildi:'));
        ic.appendChild(el('p', 'soluk', r.yer || ad));
        UI.pencere('📄 PDF hazır', ic, [{ metin: 'Klasörde göster', tik: function () { P.dosyaPaylas(r.yol, 'application/pdf'); } }, { metin: 'Aç', sinif: 'ana', tik: function () { P.dosyaAc(r.yol); } }]);
      });
      return;
    }
    if (P.yazdir) { P.yazdir(ad, html); return; }
    var f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
    setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {} setTimeout(function () { f.remove(); }, 60000); }, 400);
  }

  // ------------------------------------------------------------- Word
  function wordeAktar(dosyaAdi, belge) {
    if (!belge.bolumler.length || belge.bolumler.every(function (b) { return bosMu(b.html); })) { UI.tost('Aktarılacak not yok.'); return; }
    var b64;
    try { b64 = Docx.olustur(belge); } catch (e) { UI.tost('Word dosyası hazırlanamadı.'); return; }
    var ad = Docx.dosyaAdi(dosyaAdi) + '.docx';
    P.dosyaKaydet(ad, Docx.MIME, b64).then(function (r) {
      if (!r || !r.ok) { if (!r || !r.iptal) UI.tost((r && r.mesaj) || 'Kaydedilemedi.'); return; }
      var ic = el('div');
      ic.appendChild(el('p', '', 'Word dosyası kaydedildi:'));
      ic.appendChild(el('p', 'soluk', r.yer || ad));
      var dug = [{ metin: 'Tamam' }];
      if (P.tur !== 'tarayici') {
        dug.unshift({ metin: P.tur === 'pc' ? 'Klasörde göster' : 'Paylaş', tik: function () { P.dosyaPaylas(r.uri || r.yol, Docx.MIME); } });
        dug.push({ metin: 'Aç', sinif: 'ana', tik: function () { P.dosyaAc(r.uri || r.yol); } });
      }
      UI.pencere('📄 Kaydedildi', ic, dug);
    });
  }

  // ------------------------------------------------------------- dikte (sesi yazıya)
  var Dikte = {
    hedef: null,           // dikte metninin yazıldığı not anahtarı
    varsayilan: null,
    sonSaat: 0,
    dinleyici: null,       // açık düzenleyici (varsa)
    calisiyor: function () { return !!this.hedef && P.dikteAcik(); },
    basla: function (anahtar, varsayilan, kaynak) {
      var self = this;
      var ek = (Editor.dikteEk && Editor.dikteEk()) || {};
      return P.dikteBasla(Object.assign({ kaynak: kaynak || 'mikrofon', dil: 'tr-TR' }, ek)).then(function (r) {
        if (!r || !r.ok) { UI.pencere('🎙 Dikte başlatılamadı', (r && r.mesaj) || 'Ses tanıma bu cihazda çalışmadı.', [{ metin: 'Tamam', sinif: 'ana' }]); return false; }
        self.hedef = anahtar; self.varsayilan = varsayilan; self.sonSaat = 0;
        try { P.yaz('dikte-hedef', { anahtar: anahtar, varsayilan: varsayilan }); } catch (e) {}
        return true;
      });
    },
    durdur: function () { P.dikteDurdur(); this.bitti(); },
    bitti: function () {
      this.hedef = null;
      P.sil('dikte-hedef');
      if (this.dinleyici) this.dinleyici.durum(false);
    },
    metinEkle: function (metin) {
      var hedef = this.hedef;
      if (!hedef) { var h = P.al('dikte-hedef'); if (h) { hedef = this.hedef = h.anahtar; this.varsayilan = h.varsayilan; } }
      if (!hedef || !String(metin || '').trim()) return;
      var html = '';
      var simdi = Date.now();
      if (simdi - this.sonSaat > 5 * 60000) { html += Bicim.saatBasligi(new Date()); this.sonSaat = simdi; }
      html += Bicim.paragraf(metin);
      if (this.dinleyici && this.dinleyici.anahtar === hedef) { this.dinleyici.ekle(html); return; }
      var k = kayitAl(hedef, this.varsayilan);
      k.html = (k.html || '') + html;
      kayitYaz(hedef, k);
    },
    olay: function (e) {
      if (!e) return;
      if (e.tur === 'son') this.metinEkle(e.metin);
      else if (e.tur === 'ara') { if (this.dinleyici) this.dinleyici.canli(e.metin || ''); }
      else if (e.tur === 'bilgi') { if (this.dinleyici) this.dinleyici.canli(e.metin || '', true); }
      else if (e.tur === 'durdu') this.bitti();
      else if (e.tur === 'hata') { UI.tost(e.metin || 'Dikte durdu.', 4000); }
    },
    bekleyenleriAl: function () {
      var self = this;
      (P.dikteBekleyen() || []).forEach(function (e) { self.olay(e); });
      if (this.hedef && !P.dikteAcik()) this.bitti();
    },
  };
  window.__dikte = function (e) { Dikte.olay(typeof e === 'string' ? JSON.parse(e) : e); };

  // ------------------------------------------------------------- düzenleyici
  /**
   * kap: sayfa kabı. o = { anahtar, varsayilan:{tur,baslik,alt,...}, ipucu, bas: Node (üstte gösterilecek bilgi), wordAdi }
   * Döndürür: { kaydet(), kapat() }
   */
  function ac(kap, o) {
    var kayit = kayitAl(o.anahtar, o.varsayilan);
    var arac = el('div', 'ed-arac');
    var bilgi = el('div', 'ed-bilgi');
    var durumYazi = el('span', '', '');
    var sayac = el('span', '', '');
    bilgi.appendChild(durumYazi);
    if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      var carkIpucu = el('span', 'ed-cark-ipucu', '🖱 Orta tuş: hızlı biçim');
      carkIpucu.title = 'Yazıyı seçip farenin orta tuşuna (tekerleğe) basın: vurgu, altını/üstünü çiz, alıntı… Basılı tutup bir yöne sürükleyip bırakabilirsiniz.';
      bilgi.appendChild(carkIpucu);
    }
    bilgi.appendChild(sayac);
    var alan = el('div', 'ed-alan');
    alan.contentEditable = 'true';
    alan.setAttribute('data-ipucu', o.ipucu || 'Yazmaya başlayın…');
    alan.spellcheck = true;
    alan.innerHTML = kayit.html || '';
    var canliKutu = el('div', 'ed-canli');
    canliKutu.hidden = true;

    kap.appendChild(arac);
    if (o.bas) kap.appendChild(o.bas);
    kap.appendChild(bilgi);
    kap.appendChild(alan);
    kap.appendChild(canliKutu);

    var secim = null;
    function secimiSakla() {
      var s = window.getSelection();
      if (s.rangeCount && alan.contains(s.anchorNode)) secim = s.getRangeAt(0).cloneRange();
    }
    function secimiGeriYukle() {
      alan.focus({ preventScroll: true });
      if (!secim) return;
      var s = window.getSelection();
      s.removeAllRanges();
      s.addRange(secim);
    }
    document.addEventListener('selectionchange', secimDegisti);
    function secimDegisti() { secimiSakla(); durumlariGuncelle(); }

    var zamanlayici = 0;
    function kaydetSonra() {
      durumYazi.textContent = 'Yazılıyor…';
      clearTimeout(zamanlayici);
      zamanlayici = setTimeout(kaydet, 700);
      sayac.textContent = kelimeSayisi(alan.innerHTML) + ' kelime';
    }
    function kaydet() {
      clearTimeout(zamanlayici);
      var k = kayitAl(o.anahtar, o.varsayilan);
      k.html = alan.innerHTML.replace(/\s*class="secili-resim"/g, '');
      kayitYaz(o.anahtar, k);
      durumYazi.textContent = bosMu(k.html) ? '' : '✓ Kaydedildi';
    }
    acikDurum = { anahtar: o.anahtar, yaz: function (m) { durumYazi.textContent = m; } };
    alan.addEventListener('input', kaydetSonra);
    alan.addEventListener('blur', kaydet);
    sayac.textContent = kelimeSayisi(alan.innerHTML) + ' kelime';
    if (!bosMu(kayit.html)) durumYazi.textContent = '✓ Kaydedildi';

    // --- araç çubuğu
    var dugmeler = {};
    function aracDugme(ad, icerik, baslik, tik) {
      var b = el('button');
      b.type = 'button';
      b.title = baslik; b.setAttribute('aria-label', baslik);
      if (typeof icerik === 'string') b.innerHTML = icerik; else b.appendChild(icerik);
      // Odağı düzenleyicide tut (klavye kapanmasın, seçim kaybolmasın)
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); });
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () { tik(b); });
      arac.appendChild(b);
      dugmeler[ad] = b;
      return b;
    }
    function ayrac() { arac.appendChild(el('span', 'ayrac')); }
    function komut(ad, deger) {
      secimiGeriYukle();
      try { document.execCommand('styleWithCSS', false, true); } catch (e) {}
      document.execCommand(ad, false, deger === undefined ? null : deger);
      kaydetSonra(); durumlariGuncelle();
    }
    /** Alıntı: seçili paragraf alıntı kutusuna girer; zaten alıntıysa normal yazıya döner. */
    function alintiYap() {
      secimiGeriYukle();
      var s = window.getSelection(), n = s.rangeCount ? s.getRangeAt(0).startContainer : null;
      while (n && n !== alan && !(n.nodeType === 1 && n.tagName === 'BLOCKQUOTE')) n = n.parentNode;
      komut('formatBlock', n && n !== alan ? 'p' : 'blockquote');
    }
    function durumlariGuncelle() {
      [['kalin', 'bold'], ['italik', 'italic'], ['alti', 'underline'], ['ustu', 'strikeThrough']].forEach(function (x) {
        var a = false;
        try { a = document.queryCommandState(x[1]); } catch (e) {}
        if (dugmeler[x[0]]) dugmeler[x[0]].classList.toggle('acik', a && document.activeElement === alan);
      });
    }

    // --- hızlı biçim çarkı: farenin orta tuşuna basınca imlecin etrafında açılır (SolidWorks'teki fare hareketleri gibi).
    // Ya basılı tutup bir yöne sürükleyip bırakın, ya da bir kez tıklayıp yönü seçip tıklayın.
    var CARK = [
      ['🖍', 'Vurgula', function () { renkUygula('hiliteColor', 'background-color', sonVurgu); }],
      ['<b>K</b>', 'Kalın', function () { komut('bold'); }],
      ['<u>A</u>', 'Altını çiz', function () { komut('underline'); }],
      ['<s>abc</s>', 'Üstünü çiz', function () { komut('strikeThrough'); }],
      ['<span style="font-family:Georgia,serif">❝</span>', 'Alıntı', alintiYap],
      ['<span class="cark-renk">A</span>', 'Renkli yazı', function () { renkUygula('foreColor', 'color', sonYazi); }],
      ['<i style="font-family:Georgia,serif">T</i>', 'İtalik', function () { komut('italic'); }],
      ['T<sub>×</sub>', 'Biçimi temizle', function () { komut('removeFormat'); renkUygula('hiliteColor', 'background-color', ''); }],
    ];
    var CARK_R = 88, cark = el('div', 'cark'), carkIz = el('div', 'cark-iz'), carkOrta = el('div', 'cark-orta');
    var carkDilim = [], carkAcik = false, carkSec = -1, carkM = null, carkBasili = false, carkSecim = null;
    cark.hidden = true;
    cark.appendChild(carkIz); cark.appendChild(carkOrta);
    CARK.forEach(function (x, i) {
      var a = i / CARK.length * Math.PI * 2 - Math.PI / 2;
      var b = el('button', 'cark-dilim'); b.type = 'button';
      b.innerHTML = '<span class="cark-ikon">' + x[0] + '</span>';
      b.appendChild(el('small', '', x[1]));
      b.style.left = Math.round(Math.cos(a) * CARK_R) + 'px'; b.style.top = Math.round(Math.sin(a) * CARK_R) + 'px';
      b.addEventListener('mousedown', function (e) { e.preventDefault(); e.stopPropagation(); });
      b.addEventListener('click', function (e) { e.preventDefault(); carkUygula(i); });
      b.addEventListener('mouseenter', function () { carkIsaretle(i); });
      cark.appendChild(b); carkDilim.push(b);
    });
    document.body.appendChild(cark);
    function carkIsaretle(i) {
      carkSec = i;
      carkDilim.forEach(function (b, j) { b.classList.toggle('secili', j === i); });
      carkOrta.textContent = i >= 0 ? CARK[i][1] : 'Vazgeç';
    }
    function carkAc(x, y) {
      var kenar = CARK_R + 60;
      x = Math.max(kenar, Math.min(window.innerWidth - kenar, x));
      y = Math.max(kenar, Math.min(window.innerHeight - kenar, y));
      carkM = { x: x, y: y };
      cark.style.left = x + 'px'; cark.style.top = y + 'px';
      carkIz.style.width = '0';
      carkIsaretle(-1);
      cark.hidden = false; carkAcik = true;
      requestAnimationFrame(function () { cark.classList.add('acik'); });
    }
    function carkKapat() {
      if (!carkAcik) return;
      carkAcik = false; carkBasili = false;
      cark.classList.remove('acik'); cark.hidden = true;
    }
    function carkUygula(i) {
      carkKapat();
      if (i < 0 || !CARK[i]) return;
      // çark açılırken seçilen yazıya uygula (fare bırakılınca tarayıcı seçimi bozabilir)
      if (carkSecim) { secim = carkSecim.cloneRange(); var sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(secim); }
      CARK[i][2]();
      UI.tost(CARK[i][1] + ' ✓', 1100);
    }
    function carkYon(e) {
      var dx = e.clientX - carkM.x, dy = e.clientY - carkM.y, uz = Math.sqrt(dx * dx + dy * dy);
      carkIz.style.width = Math.min(uz, CARK_R) + 'px';
      carkIz.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)';
      if (uz < 26) { carkIsaretle(-1); return uz; }
      var a = Math.atan2(dy, dx) + Math.PI / 2; if (a < 0) a += Math.PI * 2;
      carkIsaretle(Math.round(a / (Math.PI * 2 / CARK.length)) % CARK.length);
      return uz;
    }
    /** Seçim yoksa imlecin altındaki kelimeyi seçer (tek kelimeyi hızlıca biçimlemek için). */
    function kelimeSec(e) {
      var s = window.getSelection();
      // seçili yazının üstüne basıldıysa o seçim kullanılır; başka yere basıldıysa oradaki kelime seçilir
      if (s.rangeCount && !s.isCollapsed && alan.contains(s.anchorNode)) {
        var ustunde = [].slice.call(s.getRangeAt(0).getClientRects()).some(function (b) {
          return e.clientX >= b.left - 6 && e.clientX <= b.right + 6 && e.clientY >= b.top - 4 && e.clientY <= b.bottom + 4;
        });
        if (ustunde) { secimiSakla(); return; }
      }
      var r = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null;
      if (!r || !alan.contains(r.startContainer)) { secimiSakla(); return; }
      s.removeAllRanges(); s.addRange(r);
      try {
        s.modify('move', 'backward', 'word'); s.modify('extend', 'forward', 'word');
        var r2 = s.getRangeAt(0), t = r2.toString();
        if (/\s$/.test(t) && r2.endContainer.nodeType === 3 && r2.endOffset > 0) { r2.setEnd(r2.endContainer, r2.endOffset - 1); s.removeAllRanges(); s.addRange(r2); }
      } catch (x) {}
      secimiSakla();
    }
    alan.addEventListener('mousedown', function (e) {
      if (e.button !== 1) return;
      e.preventDefault();                               // tekerlek kaydırması ve yapıştırma olmasın
      alan.focus({ preventScroll: true });
      kelimeSec(e);
      carkSecim = secim ? secim.cloneRange() : null;
      carkAc(e.clientX, e.clientY);
      carkBasili = true;
    });
    alan.addEventListener('auxclick', function (e) { if (e.button === 1) e.preventDefault(); });
    alan.addEventListener('mouseup', function (e) { if (e.button === 1) e.preventDefault(); });
    function carkFareHareket(e) { if (carkAcik) carkYon(e); }
    function carkFareBirak(e) {
      if (!carkAcik || !carkBasili || e.button !== 1) return;
      carkBasili = false;
      if (carkYon(e) >= 26 && carkSec >= 0) carkUygula(carkSec);   // sürükleyip bıraktı
    }
    var tikYut = false;                              // çarkı kapatan tıklama altındaki düğmeye geçmesin
    function carkTikYut(e) { if (tikYut) { tikYut = false; e.preventDefault(); e.stopPropagation(); } }
    function carkFareBas(e) {                         // çark açıkken başka yere tıklamak: seçili dilimi uygula ya da kapat
      if (!carkAcik || cark.contains(e.target)) return;
      e.preventDefault(); e.stopPropagation();
      tikYut = true; setTimeout(function () { tikYut = false; }, 600);
      if (carkSec >= 0 && carkYon(e) >= 26) carkUygula(carkSec); else carkKapat();
    }
    function carkTus(e) { if (carkAcik && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); carkKapat(); } }
    function carkKaydir() { carkKapat(); }
    document.addEventListener('mousemove', carkFareHareket);
    document.addEventListener('mouseup', carkFareBirak);
    document.addEventListener('mousedown', carkFareBas, true);
    document.addEventListener('keydown', carkTus, true);
    document.addEventListener('click', carkTikYut, true);
    document.addEventListener('auxclick', carkTikYut, true);
    window.addEventListener('wheel', carkKaydir, { passive: true });

    var dikteDugme = null;
    if (o.dikte !== false) {
      dikteDugme = aracDugme('dikte', '🎙 <span>Dikte</span>', 'Sesi yazıya çevir', dikteTik);
      dikteDugme.classList.add('dikte');
      ayrac();
    }
    aracDugme('kalin', '<b>K</b>', 'Kalın', function () { komut('bold'); });
    aracDugme('italik', '<i style="font-family:Georgia,serif">T</i>', 'İtalik', function () { komut('italic'); });
    aracDugme('alti', '<u>A</u>', 'Altını çiz', function () { komut('underline'); });
    aracDugme('ustu', '<s>abc</s>', 'Üstünü çiz', function () { komut('strikeThrough'); });
    aracDugme('alinti', '<span style="font-size:1.25rem;font-family:Georgia,serif;line-height:1">❝</span>', 'Alıntı', alintiYap);
    ayrac();
    var sonYazi = '#C62828', sonVurgu = '#FFF176';
    var yaziCubuk = el('span', 'renk-cubuk'); yaziCubuk.style.background = sonYazi;
    var yaziIc = el('span'); yaziIc.style.display = 'flex'; yaziIc.style.flexDirection = 'column'; yaziIc.style.alignItems = 'center';
    yaziIc.appendChild(el('span', '', 'A')); yaziIc.appendChild(yaziCubuk);
    aracDugme('renk', yaziIc, 'Yazı rengi', function () { paletAc('Yazı rengi', YAZI_RENK, function (r) { renkUygula('foreColor', 'color', r); if (r) { sonYazi = r; yaziCubuk.style.background = r; } }); });
    var vurguCubuk = el('span', 'renk-cubuk'); vurguCubuk.style.background = sonVurgu;
    var vurguIc = el('span'); vurguIc.style.display = 'flex'; vurguIc.style.flexDirection = 'column'; vurguIc.style.alignItems = 'center';
    vurguIc.appendChild(el('span', '', '🖍')); vurguIc.appendChild(vurguCubuk);
    aracDugme('vurgu', vurguIc, 'Vurgula', function () { paletAc('Vurgu rengi', VURGU_RENK, function (r) { renkUygula('hiliteColor', 'background-color', r); if (r) { sonVurgu = r; vurguCubuk.style.background = r; } }); });
    ayrac();
    aracDugme('buyut', 'A<sup>+</sup>', 'Büyüt', function () { boyutDegis(1.2); });
    aracDugme('kucult', 'A<sup>−</sup>', 'Küçült', function () { boyutDegis(1 / 1.2); });
    ayrac();
    aracDugme('baslik', '<span style="font-size:.8rem">Başlık ▾</span>', 'Başlık / paragraf', function () {
      secimiSakla();
      var p = el('div', 'secim-listesi');
      var kapat;
      [['Başlık 1', 'h1', '1.5rem'], ['Başlık 2', 'h2', '1.25rem'], ['Başlık 3', 'h3', '1.08rem'], ['Normal yazı', 'p', '1rem']].forEach(function (x) {
        var b = el('button', '', x[0]); b.type = 'button'; b.style.fontSize = x[2]; if (x[1] !== 'p') b.style.fontWeight = '700';
        b.addEventListener('click', function () { kapat(); komut('formatBlock', x[1]); });
        p.appendChild(b);
      });
      kapat = UI.pencere('Başlık', p, [{ metin: 'Vazgeç' }]);
    });
    aracDugme('yazitipi', '<span style="font-family:Georgia,serif;font-size:.85rem">Yazı tipi ▾</span>', 'Yazı tipi', function () {
      secimiSakla();
      if (!secim || secim.collapsed) { UI.tost('Önce yazı tipini değiştirmek istediğiniz yazıyı seçin.', 3200); return; }
      var p = el('div', 'secim-listesi');
      var kapat;
      YAZI_TIPLERI.forEach(function (x) {
        var b = el('button', '', x[0]); b.type = 'button'; if (x[1]) b.style.fontFamily = x[1];
        b.addEventListener('click', function () {
          kapat();
          if (x[1]) komut('fontName', x[1]);
          else { komut('removeFormat'); }
        });
        p.appendChild(b);
      });
      kapat = UI.pencere('Yazı tipi', p, [{ metin: 'Vazgeç' }]);
    });
    ayrac();
    aracDugme('sola', '<span class="hiza h-sol"></span>', 'Sola hizala', function () { komut('justifyLeft'); });
    aracDugme('orta', '<span class="hiza h-orta"></span>', 'Ortala', function () { komut('justifyCenter'); });
    aracDugme('saga', '<span class="hiza h-sag"></span>', 'Sağa hizala', function () { komut('justifyRight'); });
    aracDugme('iki', '<span class="hiza h-iki"></span>', 'İki yana yasla', function () { komut('justifyFull'); });
    ayrac();
    var resimSec = document.createElement('input');
    resimSec.type = 'file'; resimSec.accept = 'image/*'; resimSec.multiple = true; resimSec.hidden = true;
    resimSec.addEventListener('change', function () { resimleriEkle([].slice.call(resimSec.files || [])); resimSec.value = ''; });
    kap.appendChild(resimSec);
    aracDugme('resim', '🖼', 'Fotoğraf ekle', function () { secimiSakla(); resimSec.click(); });
    ayrac();
    aracDugme('madde', '•≡', 'Madde işaretli liste', function () { komut('insertUnorderedList'); });
    aracDugme('sira', '1.', 'Numaralı liste', function () { komut('insertOrderedList'); });
    aracDugme('temizle', 'T<sub>×</sub>', 'Biçimi temizle', function () { komut('removeFormat'); });
    ayrac();
    aracDugme('geri', '↶', 'Geri al', function () { komut('undo'); });
    aracDugme('ileri', '↷', 'Yinele', function () { komut('redo'); });

    function paletAc(baslik, renkler, sec) {
      secimiSakla();
      var s = window.getSelection();
      if (!secim || secim.collapsed) {
        UI.tost('Önce renklendirmek istediğiniz yazıyı seçin (üzerine basılı tutun).', 3200);
        return;
      }
      var p = el('div', 'palet');
      var kapat;
      renkler.forEach(function (r) {
        var b = el('button', r[1] ? '' : 'yok');
        b.type = 'button'; b.title = r[0]; b.setAttribute('aria-label', r[0]);
        if (r[1]) b.style.background = r[1];
        b.addEventListener('click', function () { kapat(); sec(r[1]); });
        p.appendChild(b);
      });
      kapat = UI.pencere(baslik, p, [{ metin: 'Vazgeç' }]);
      void s;
    }
    function renkUygula(komutAdi, cssAd, renk) {
      if (renk) { komut(komutAdi, renk); return; }
      // Rengi kaldır: geçici işaret rengi ver, sonra o stili sil
      komut(komutAdi, ISARET);
      alan.querySelectorAll('[style]').forEach(function (n) {
        var v = n.style.getPropertyValue(cssAd);
        if (v && /rgb\(1, 2, 3\)|#010203/i.test(v)) n.style.removeProperty(cssAd);
        if (n.tagName === 'SPAN' && !n.getAttribute('style')) n.removeAttribute('style');
      });
      alan.querySelectorAll('font[color="#010203"]').forEach(function (f) { f.removeAttribute('color'); });
      kaydetSonra();
    }
    function boyutDegis(kat) {
      secimiGeriYukle();
      var s = window.getSelection();
      if (!s.rangeCount || s.isCollapsed) { UI.tost('Önce büyütmek / küçültmek istediğiniz yazıyı seçin.', 3200); return; }
      var n = s.anchorNode.nodeType === 3 ? s.anchorNode.parentNode : s.anchorNode;
      var simdi = parseFloat(getComputedStyle(n).fontSize) || 17;
      var yeni = Math.round(Math.max(10, Math.min(48, simdi * kat)));
      try { document.execCommand('styleWithCSS', false, false); } catch (e) {}
      document.execCommand('fontSize', false, '7');
      var yeniler = [];
      alan.querySelectorAll('font[size="7"]').forEach(function (f) {
        var sp = document.createElement('span');
        sp.style.fontSize = yeni + 'px';
        while (f.firstChild) sp.appendChild(f.firstChild);
        f.parentNode.replaceChild(sp, f);
        // içteki eski boyutları kaldır ki yeni boyut geçerli olsun
        sp.querySelectorAll('[style]').forEach(function (x) { x.style.removeProperty('font-size'); });
        yeniler.push(sp);
      });
      try { document.execCommand('styleWithCSS', false, true); } catch (e) {}
      if (yeniler.length) {
        var r = document.createRange();
        r.setStartBefore(yeniler[0]); r.setEndAfter(yeniler[yeniler.length - 1]);
        s.removeAllRanges(); s.addRange(r); secim = r.cloneRange();
      }
      kaydetSonra();
    }

    // --- fotoğraflar: ekle, boyutlandır, hizala, taşı
    function resimleriEkle(dosyalar) {
      dosyalar = dosyalar.filter(function (f) { return /^image\//.test(f.type); });
      if (!dosyalar.length) return;
      var enCok = (kayitAl(o.anahtar, o.varsayilan).hedef === 'doc') ? 1600 : 1100;
      UI.tost('Fotoğraf ekleniyor…', 1500);
      Promise.all(dosyalar.map(function (f) { return resimHazirla(f, enCok); })).then(function (l) {
        secimiGeriYukle();
        var html = l.map(function (r) {
          return '<p><img src="' + r.src + '" data-w="' + r.w + '" data-h="' + r.h + '" data-hiza="orta" style="width:' + (r.w >= r.h ? 100 : 60) + '%"></p>';
        }).join('') + '<p><br></p>';
        document.execCommand('insertHTML', false, html);
        kaydetSonra();
        var ks = kayitAl(o.anahtar, o.varsayilan);
        if (ks.hedef !== 'doc' && (alan.innerHTML.length > 420000)) UI.tost('Not çok büyüdü; bulut bu kadar fotoğrafı taşıyamayabilir. Fotoğraflı notlar için "Google Doküman"ı seçin.', 6000);
      }, function () { UI.tost('Fotoğraf eklenemedi.'); });
    }
    alan.addEventListener('paste', function (e) {
      var d = e.clipboardData; if (!d) return;
      var dosyalar = [].slice.call(d.files || []).filter(function (f) { return /^image\//.test(f.type); });
      if (dosyalar.length) { e.preventDefault(); resimleriEkle(dosyalar); return; }
      if (/<img/i.test(d.getData('text/html') || '')) setTimeout(alandakileriGom, 60);
    });
    /** Düzenleyicideki adresli (gömülmemiş) resimleri gömer. */
    var gomuyor = false;
    function alandakileriGom(sessiz) {
      if (gomuyor) return;
      var l = [].slice.call(alan.querySelectorAll('img')).filter(function (im) { return !gomuluMu(im.getAttribute('src')); });
      if (!l.length) return;
      gomuyor = true;
      if (!sessiz) UI.tost('📷 Fotoğraf nota ekleniyor…', 1800);
      var enCok = (kayitAl(o.anahtar, o.varsayilan).hedef === 'doc') ? 1600 : 1100, olmayan = 0;
      l.reduce(function (z, im) {
        return z.then(function () {
          return resmiGom(im.getAttribute('src'), enCok).then(function (r) { if (r && im.isConnected) resmeYaz(im, r); else if (!r) olmayan++; });
        });
      }, Promise.resolve()).then(function () {
        gomuyor = false;
        kaydetSonra();
        if (olmayan && !sessiz) UI.tost('⚠️ ' + olmayan + ' fotoğrafın kendisi alınamadı. Fotoğrafı bilgisayara kaydedip 🖼 düğmesiyle ekleyin.', 6000);
      });
    }
    setTimeout(function () { alandakileriGom(true); }, 400);
    alan.addEventListener('drop', function (e) {
      var d = e.dataTransfer; if (!d) return;
      if ((!d.files || !d.files.length) && /<img/i.test(d.getData('text/html') || '')) { setTimeout(alandakileriGom, 60); return; }
      if (!d.files || !d.files.length) return;
      var dosyalar = [].slice.call(d.files).filter(function (f) { return /^image\//.test(f.type); });
      if (!dosyalar.length) return;
      e.preventDefault();
      var r = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null;
      if (r) { var sl = window.getSelection(); sl.removeAllRanges(); sl.addRange(r); secimiSakla(); }
      resimleriEkle(dosyalar);
    });
    var secResim = null;
    var resimArac = el('div', 'resim-arac');
    resimArac.hidden = true;
    var tutamac = el('div', 'resim-tutamac');
    tutamac.hidden = true;
    kap.appendChild(resimArac); kap.appendChild(tutamac);
    function rDug(icerik, baslik, tik) {
      var b = el('button'); b.type = 'button'; b.innerHTML = icerik; b.title = baslik; b.setAttribute('aria-label', baslik);
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () { tik(); konumla(); kaydetSonra(); });
      resimArac.appendChild(b); return b;
    }
    [[25, 'Küçük'], [50, 'Orta'], [75, 'Büyük'], [100, 'Tam']].forEach(function (x) {
      rDug(x[1], 'Genişlik %' + x[0], function () { secResim.style.width = x[0] + '%'; });
    });
    resimArac.appendChild(el('span', 'ayrac'));
    rDug('<span class="hiza h-sol"></span>', 'Sola (yazı yanından akar)', function () { secResim.setAttribute('data-hiza', 'sol'); });
    rDug('<span class="hiza h-orta"></span>', 'Ortaya', function () { secResim.setAttribute('data-hiza', 'orta'); });
    rDug('<span class="hiza h-sag"></span>', 'Sağa (yazı yanından akar)', function () { secResim.setAttribute('data-hiza', 'sag'); });
    resimArac.appendChild(el('span', 'ayrac'));
    function blogu(n) { while (n && n.parentNode !== alan) n = n.parentNode; return n; }
    rDug('⬆', 'Yukarı taşı', function () {
      var b = blogu(secResim); if (!b) return;
      if (b.previousSibling) alan.insertBefore(b, b.previousSibling);
    });
    rDug('⬇', 'Aşağı taşı', function () {
      var b = blogu(secResim); if (!b) return;
      if (b.nextSibling) alan.insertBefore(b.nextSibling, b);
    });
    rDug('🗑', 'Fotoğrafı sil', function () {
      var b = blogu(secResim);
      secResim.remove();
      if (b && b !== secResim && !b.textContent.trim() && !b.querySelector('img')) b.remove();
      resimBirak();
    });
    function konumla() {
      if (!secResim || !secResim.isConnected) { resimBirak(); return; }
      var kr = kap.getBoundingClientRect(), r = secResim.getBoundingClientRect();
      resimArac.hidden = false; tutamac.hidden = false;
      var ust = r.bottom - kr.top + 10;                 // fotoğrafın altında (yazıyı kapatmasın)
      if (r.bottom + resimArac.offsetHeight + 20 > window.innerHeight && r.top - kr.top - resimArac.offsetHeight - 6 > 0) ust = r.top - kr.top - resimArac.offsetHeight - 6;
      resimArac.style.top = ust + 'px';
      resimArac.style.left = Math.max(0, Math.min(kr.width - resimArac.offsetWidth, r.left - kr.left)) + 'px';
      tutamac.style.left = (r.right - kr.left - 12) + 'px';
      tutamac.style.top = (r.bottom - kr.top - 12) + 'px';
    }
    function resimSec2(img) {
      if (secResim) secResim.classList.remove('secili-resim');
      secResim = img; img.classList.add('secili-resim');
      konumla();
    }
    function resimBirak() {
      if (secResim) secResim.classList.remove('secili-resim');
      secResim = null; resimArac.hidden = true; tutamac.hidden = true;
    }
    alan.addEventListener('click', function (e) {
      if (e.target.tagName === 'IMG') resimSec2(e.target); else resimBirak();
    });
    alan.addEventListener('input', function () { if (secResim) setTimeout(konumla, 0); });
    window.addEventListener('resize', konumla);
    function kaydirinca() { if (secResim) konumla(); }
    window.addEventListener('scroll', kaydirinca, true);
    if (getComputedStyle(kap).position === 'static') kap.style.position = 'relative';
    // köşeden sürükleyerek serbest boyut
    tutamac.addEventListener('pointerdown', function (e) {
      if (!secResim) return;
      e.preventDefault();
      tutamac.setPointerCapture(e.pointerId);
      var bas = e.clientX, ilk = secResim.getBoundingClientRect().width, gen = alan.clientWidth || 1;
      function hareket(ev) {
        var w = Math.max(40, Math.min(gen, ilk + (ev.clientX - bas)));
        secResim.style.width = Math.round(w / gen * 100) + '%';
        konumla();
      }
      function bitir() { tutamac.removeEventListener('pointermove', hareket); tutamac.removeEventListener('pointerup', bitir); kaydetSonra(); }
      tutamac.addEventListener('pointermove', hareket);
      tutamac.addEventListener('pointerup', bitir);
    });

    // --- sayfa görünümü (Word sayfası gibi)
    var sayfaAcik = P.al('ed-sayfa');
    if (sayfaAcik === null || sayfaAcik === undefined) sayfaAcik = P.tur === 'pc';
    alan.classList.toggle('sayfa', !!sayfaAcik);

    // --- dikte
    function dikteDurum(acik) {
      if (!dikteDugme) return;
      dikteDugme.classList.toggle('acik', acik);
      dikteDugme.querySelector('span').textContent = acik ? 'Durdur' : 'Dikte';
      if (!acik) canliKutu.hidden = true;
    }
    function dikteTik() {
      if (Dikte.hedef === o.anahtar && P.dikteAcik()) { Dikte.durdur(); dikteDurum(false); return; }
      if (Dikte.hedef && Dikte.hedef !== o.anahtar && P.dikteAcik()) {
        UI.onay('Dikte şu an başka bir notta açık. Onu durdurup bu notta başlatayım mı?', 'Evet, burada başlat').then(function (e) {
          if (!e) return;
          Dikte.durdur();
          setTimeout(dikteSor, 300);
        });
        return;
      }
      dikteSor();
    }
    function dikteSor() {
      kaydet();
      if (P.tur === 'pc') {
        var ic = el('div');
        ic.appendChild(el('p', '', 'Neyi yazıya çevireyim?'));
        UI.pencere('🎙 Dikte', ic, [
          { metin: 'Mikrofon', tik: function () { dikteBaslat('mikrofon'); } },
          { metin: 'Bilgisayar sesi (Zoom)', sinif: 'ana', tik: function () { dikteBaslat('sistem'); } },
        ]);
        return;
      }
      dikteBaslat('mikrofon');
    }
    function dikteBaslat(kaynak) {
      Dikte.basla(o.anahtar, o.varsayilan, kaynak).then(function (ok) {
        if (!ok) return;
        dikteDurum(true);
        canliKutu.hidden = false;
        canliKutu.textContent = kaynak !== 'sistem' ? '🎙 Dinliyor… Konuşmacının söyledikleri buraya yazılacak.' :
          P.tur === 'pc' ? '🎙 Bilgisayardan gelen ses dinleniyor… (Zoom\'da konuşan kişi yazıya dökülür)' : '🎧 Telefonun sesi deneniyor… İlk sonuç 15 saniye sonra burada.';
      });
    }
    var dinleyici = {
      anahtar: o.anahtar,
      ekle: function (html) {
        var altta = window.innerHeight + window.scrollY >= document.body.scrollHeight - 120;
        alan.insertAdjacentHTML('beforeend', html);
        kaydet();
        sayac.textContent = kelimeSayisi(alan.innerHTML) + ' kelime';
        if (altta) canliKutu.scrollIntoView({ block: 'end' });
      },
      canli: function (m, bilgiMi) {
        canliKutu.hidden = false;
        canliKutu.textContent = bilgiMi || /🎙|✍️/.test(m) ? m : (m ? '🎙 ' + m + '…' : '🎙 Dinliyor…');
      },
      durum: dikteDurum,
    };
    Dikte.dinleyici = dinleyici;
    if (Dikte.hedef === o.anahtar && P.dikteAcik()) { dikteDurum(true); canliKutu.hidden = false; canliKutu.textContent = '🎙 Dinliyor…'; }

    if (!kayit.html && o.odakla !== false) setTimeout(function () { alan.focus(); }, 150);

    // videodaki zamana dönen işaretler (⏱ 12:34): tıklayınca oynatıcı o ana gider
    alan.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a.zaman');
      if (!a || !alan.contains(a)) return;
      e.preventDefault();
      if (o.zamanTik) o.zamanTik(Number(a.getAttribute('data-zaman')) || 0);
    });
    return {
      kaydet: kaydet,
      /** Dışarıdan (oynatıcıdan) imlecin olduğu yere içerik ekler; imleç yoksa sona. */
      ekle: function (html) {
        alan.focus({ preventScroll: true });
        var sl = window.getSelection();
        if (secim && alan.contains(secim.startContainer)) { sl.removeAllRanges(); sl.addRange(secim); }
        else { var r = document.createRange(); r.selectNodeContents(alan); r.collapse(false); sl.removeAllRanges(); sl.addRange(r); }
        document.execCommand('insertHTML', false, html);
        secimiSakla(); kaydetSonra();
        var son = sl.rangeCount ? sl.getRangeAt(0).endContainer : null;
        var n = son && (son.nodeType === 1 ? son : son.parentNode);
        if (n && n.scrollIntoView) n.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      },
      kapat: function () {
        kaydet();
        window.removeEventListener('resize', konumla);
        window.removeEventListener('scroll', kaydirinca, true);
        document.removeEventListener('selectionchange', secimDegisti);
        document.removeEventListener('mousemove', carkFareHareket);
        document.removeEventListener('mouseup', carkFareBirak);
        document.removeEventListener('mousedown', carkFareBas, true);
        document.removeEventListener('keydown', carkTus, true);
        document.removeEventListener('click', carkTikYut, true);
        document.removeEventListener('auxclick', carkTikYut, true);
        window.removeEventListener('wheel', carkKaydir);
        if (cark.parentNode) cark.parentNode.removeChild(cark);
        if (acikDurum && acikDurum.anahtar === o.anahtar) acikDurum = null;
        if (Dikte.dinleyici === dinleyici) Dikte.dinleyici = null;
      },
      word: function () {
        kaydet();
        var k = kayitAl(o.anahtar, o.varsayilan);
        wordeAktar(o.wordAdi || k.baslik || 'Not', { baslik: k.baslik, bolumler: [{ baslik: k.baslik || '', alt: k.alt || '', html: k.html }] });
      },
      yazdir: function (pdf) {
        kaydet();
        var k = kayitAl(o.anahtar, o.varsayilan);
        k.wordAdi = o.wordAdi;
        yazdir(k, pdf);
      },
      sayfa: function () {
        sayfaAcik = !alan.classList.contains('sayfa');
        alan.classList.toggle('sayfa', sayfaAcik);
        P.yaz('ed-sayfa', sayfaAcik);
        return sayfaAcik;
      },
    };
  }

  return { ac: ac, resimleriGom: resimleriGom, yazdir: yazdir, kayitAl: kayitAl, kayitYaz: kayitYaz, duzMetin: duzMetin, satirliMetin: satirliMetin, esitlemeDurumu: esitlemeDurumu, onKayit: null, kelimeSayisi: kelimeSayisi, bosMu: bosMu, wordeAktar: wordeAktar, Dikte: Dikte };
})();
