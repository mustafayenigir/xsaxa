/*
 * Goruntule: uygulama içinde basit belge görüntüleyici.
 *   PDF (pdf.js), Word .docx (mammoth), Excel .xlsx/.xls/.csv/.ods (SheetJS), PowerPoint .pptx (kendi okuyucumuz),
 *   düz metin. Kütüphaneler yalnızca gerektiğinde yüklenir.
 *   Goruntule.ac(kap, d, o) → { yokEt }
 *     d: { ad, tur, adres }   o: { notaEkle(html), disAc(), birlikteAc() }
 */
var Goruntule = (function () {
  'use strict';
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }
  function dugme(yazi, baslik, tik, sinif) {
    var b = el('button', 'gor-d' + (sinif ? ' ' + sinif : ''), yazi); b.type = 'button'; if (baslik) b.title = baslik;
    b.addEventListener('click', tik); return b;
  }
  var yuklenen = {};
  function yukle(src) {
    if (!yuklenen[src]) yuklenen[src] = new Promise(function (coz, red) {
      var s = document.createElement('script'); s.src = src; s.onload = coz; s.onerror = function () { delete yuklenen[src]; red(new Error('yüklenemedi: ' + src)); };
      document.head.appendChild(s);
    });
    return yuklenen[src];
  }
  function veriAl(adres) {
    return fetch(adres).then(function (r) { if (!r.ok && r.status !== 0) throw new Error('okunamadı'); return r.arrayBuffer(); });
  }
  function kacis(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  // ------------------------------------------------------------ PDF
  function pdf(govde, arac, veri, o, temizle) {
    return yukle('pdf.min.js').then(function () {
      var L = window.pdfjsLib;
      L.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';
      return L.getDocument({ data: new Uint8Array(veri), isEvalSupported: false }).promise;
    }).then(function (belge) {
      var olcek = 1, sayfalar = [], gozlem = null, sayi = belge.numPages;
      var bilgi = el('span', 'gor-bilgi', '1 / ' + sayi);
      arac.appendChild(dugme('−', 'Küçült', function () { yakinlas(olcek / 1.25); }));
      arac.appendChild(dugme('Sığdır', 'Genişliğe sığdır', function () { yakinlas(1); }));
      arac.appendChild(dugme('+', 'Büyüt', function () { yakinlas(olcek * 1.25); }));
      arac.appendChild(bilgi);
      if (o.notaEkle) arac.appendChild(dugme('📸 Sayfayı nota ekle', 'Görünen sayfayı resim olarak nota ekler', function () { sayfayiNotaEkle(); }, 'vurgulu'));
      var liste = el('div', 'gor-pdf');
      govde.appendChild(liste);
      function genislik() { return Math.max(200, (govde.clientWidth || 360) - 16); }
      for (var i = 1; i <= sayi; i++) {
        var k = el('div', 'gor-sayfa'); k.dataset.no = i;
        k.appendChild(el('span', 'gor-sayfa-no', String(i)));
        liste.appendChild(k);
        sayfalar.push({ kap: k, no: i, cizilen: 0 });
      }
      function boyutla(s) {
        return belge.getPage(s.no).then(function (sy) {
          s.sy = sy;
          var vp = sy.getViewport({ scale: 1 });
          s.oran = vp.height / vp.width;
          s.kap.style.width = Math.round(genislik() * olcek) + 'px';
          s.kap.style.height = Math.round(genislik() * olcek * s.oran) + 'px';
          return sy;
        });
      }
      function ciz(s) {
        var en = Math.round(genislik() * olcek);
        if (s.cizilen === en || s.ciziliyor) return;
        s.ciziliyor = true;
        (s.sy ? Promise.resolve(s.sy) : boyutla(s)).then(function (sy) {
          var vp1 = sy.getViewport({ scale: 1 }), dpr = Math.min(window.devicePixelRatio || 1, 2);
          var vp = sy.getViewport({ scale: en / vp1.width * dpr });
          var c = document.createElement('canvas'); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
          c.style.width = en + 'px'; c.style.height = Math.round(en * vp1.height / vp1.width) + 'px';
          return sy.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.then(function () {
            var eski = s.kap.querySelector('canvas'); if (eski) eski.remove();
            s.kap.insertBefore(c, s.kap.firstChild); s.cizilen = en; s.ciziliyor = false;
          });
        }).catch(function () { s.ciziliyor = false; });
      }
      function gorunur(s) { var r = s.kap.getBoundingClientRect(), g = govde.getBoundingClientRect(); return r.bottom > g.top - 400 && r.top < g.bottom + 400; }
      function yenile() { sayfalar.forEach(function (s) { if (gorunur(s)) ciz(s); }); sayacGuncelle(); }
      function sayacGuncelle() {
        var g = govde.getBoundingClientRect(), orta = g.top + g.height / 3, no = 1;
        sayfalar.forEach(function (s) { if (s.kap.getBoundingClientRect().top <= orta) no = s.no; });
        bilgi.textContent = no + ' / ' + sayi; return no;
      }
      function yakinlas(yeni) {
        olcek = Math.max(0.5, Math.min(4, yeni));
        sayfalar.forEach(function (s) {
          s.kap.style.width = Math.round(genislik() * olcek) + 'px';
          if (s.oran) s.kap.style.height = Math.round(genislik() * olcek * s.oran) + 'px';
          var c = s.kap.querySelector('canvas'); if (c) { c.style.width = '100%'; c.style.height = '100%'; }
        });
        yenile();
      }
      function sayfayiNotaEkle() {
        var s = sayfalar[sayacGuncelle() - 1];
        (s.sy ? Promise.resolve(s.sy) : boyutla(s)).then(function (sy) {
          var vp1 = sy.getViewport({ scale: 1 }), vp = sy.getViewport({ scale: 1400 / vp1.width });
          var c = document.createElement('canvas'); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
          return sy.render({ canvasContext: x, viewport: vp }).promise.then(function () {
            o.notaEkle('<p><img src="' + c.toDataURL('image/jpeg', 0.85) + '" data-w="' + c.width + '" data-h="' + c.height + '" data-hiza="orta" style="width: 100%;"></p><p>📄 Sayfa ' + s.no + '&nbsp;</p>', 'Sayfa ' + s.no + ' nota eklendi');
          });
        });
      }
      Promise.all(sayfalar.slice(0, 3).map(boyutla)).then(function () {
        var ilk = sayfalar[0].oran || 1.414;
        sayfalar.forEach(function (s) { if (!s.oran) { s.oran = ilk; s.kap.style.width = genislik() + 'px'; s.kap.style.height = Math.round(genislik() * ilk) + 'px'; } });
        yenile();
      });
      var zaman = 0;
      function kaydir() { clearTimeout(zaman); zaman = setTimeout(yenile, 80); sayacGuncelle(); }
      govde.addEventListener('scroll', kaydir, { passive: true });
      if (window.ResizeObserver) {
        var sonEn = govde.clientWidth;
        gozlem = new ResizeObserver(function () { if (Math.abs(govde.clientWidth - sonEn) > 20) { sonEn = govde.clientWidth; yakinlas(olcek); } });
        gozlem.observe(govde);
      }
      temizle.push(function () { if (gozlem) gozlem.disconnect(); try { belge.destroy(); } catch (e) {} });
    });
  }

  // ------------------------------------------------------------ Word (.docx)
  function word(govde, arac, veri, o) {
    return yukle('mammoth.browser.min.js').then(function () {
      return window.mammoth.convertToHtml({ arrayBuffer: veri });
    }).then(function (r) {
      var sayfa = el('div', 'gor-word');
      sayfa.innerHTML = r.value || '<p><i>Belge boş görünüyor.</i></p>';
      sayfa.querySelectorAll('script,iframe,object,embed').forEach(function (n) { n.remove(); });
      sayfa.querySelectorAll('a[href]').forEach(function (a) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); });
      govde.appendChild(sayfa);
      if (o.notaEkle) arac.appendChild(dugme('📝 Seçili yazıyı nota aktar', 'Belgede seçtiğiniz kısmı (seçmezseniz tümünü) nota ekler', function () {
        var sl = window.getSelection(), html;
        if (sl.rangeCount && !sl.isCollapsed && sayfa.contains(sl.anchorNode)) { var d = el('div'); d.appendChild(sl.getRangeAt(0).cloneContents()); html = d.innerHTML; }
        else html = sayfa.innerHTML;
        o.notaEkle(html, 'Belgeden nota aktarıldı');
      }, 'vurgulu'));
    });
  }

  // ------------------------------------------------------------ Excel / CSV
  function excel(govde, arac, veri, o, temizle, ad) {
    return yukle('xlsx.full.min.js').then(function () {
      var X = window.XLSX;
      var kitap = /\.csv$/i.test(ad) ? X.read(new TextDecoder('utf-8').decode(veri), { type: 'string', raw: false })
        : X.read(new Uint8Array(veri), { type: 'array', cellDates: true });
      var sekmeler = el('div', 'gor-sekmeler'), tablo = el('div', 'gor-tablo'), not = el('small', 'gor-bilgi');
      govde.appendChild(tablo);
      arac.appendChild(not);
      function sayfaGoster(adi) {
        [].forEach.call(sekmeler.children, function (b) { b.classList.toggle('secili', b.textContent === adi); });
        var ws = kitap.Sheets[adi];
        tablo.textContent = '';
        if (!ws || !ws['!ref']) { tablo.appendChild(el('div', 'gor-bos', 'Bu sayfa boş.')); not.textContent = ''; return; }
        var r = X.utils.decode_range(ws['!ref']), kesik = false;
        if (r.e.r - r.s.r > 999) { r.e.r = r.s.r + 999; kesik = true; }
        if (r.e.c - r.s.c > 59) { r.e.c = r.s.c + 59; kesik = true; }
        var html = X.utils.sheet_to_html(ws, { header: '', footer: '', editable: false, range: X.utils.encode_range(r) });
        var kap = el('div'); kap.innerHTML = html;
        var tb = kap.querySelector('table');
        if (tb) {
          // sütun harfleri ve satır numaraları (Excel gibi)
          var ilk = tb.rows[0], hucre = ilk ? ilk.cells.length : 0, bas = tb.createTHead().insertRow(0);
          bas.appendChild(el('th', 'gor-kose'));
          for (var c = 0; c < hucre; c++) bas.appendChild(el('th', '', X.utils.encode_col(r.s.c + c)));
          [].forEach.call(tb.tBodies[0] ? tb.tBodies[0].rows : [], function (row, i) { var th = el('th', '', String(r.s.r + i + 1)); row.insertBefore(th, row.firstChild); });
          tablo.appendChild(tb);
        }
        not.textContent = kesik ? 'İlk 1000 satır / 60 sütun gösteriliyor' : '';
      }
      kitap.SheetNames.forEach(function (adi) {
        var b = el('button', '', adi); b.type = 'button'; b.addEventListener('click', function () { sayfaGoster(adi); }); sekmeler.appendChild(b);
      });
      if (kitap.SheetNames.length > 1) govde.appendChild(sekmeler);
      sayfaGoster(kitap.SheetNames[0]);
    });
  }

  // ------------------------------------------------------------ PowerPoint (.pptx): slaytlardaki yazı, resim ve kutular
  function pptx(govde, arac, veri, o, temizle) {
    var urller = [];
    temizle.push(function () { urller.forEach(function (u) { URL.revokeObjectURL(u); }); });
    return yukle('jszip.min.js').then(function () { return window.JSZip.loadAsync(veri); }).then(function (zip) {
      var ayr = new DOMParser();
      function xml(yol) { var f = zip.file(yol); return f ? f.async('string').then(function (t) { return ayr.parseFromString(t, 'application/xml'); }) : Promise.resolve(null); }
      function hepsi(n, ad) { return n ? [].slice.call(n.getElementsByTagNameNS('*', ad)) : []; }
      function cocuk(n, ad) { if (!n) return null; for (var c = n.firstElementChild; c; c = c.nextElementSibling) if (c.localName === ad) return c; return null; }
      function cocuklar(n, ad) { var l = []; if (!n) return l; for (var c = n.firstElementChild; c; c = c.nextElementSibling) if (!ad || c.localName === ad) l.push(c); return l; }
      function yol(n, adlar) { for (var i = 0; i < adlar.length && n; i++) n = cocuk(n, adlar[i]); return n; }
      function cozumle(taban, hedef) {
        var p = taban.split('/'); p.pop();
        hedef.split('/').forEach(function (x) { if (x === '..') p.pop(); else if (x && x !== '.') p.push(x); });
        return p.join('/');
      }
      function iliskiler(dosya) {
        var r = dosya.replace(/([^/]+)$/, '_rels/$1.rels');
        return xml(r).then(function (d) {
          var m = {};
          hepsi(d, 'Relationship').forEach(function (x) { m[x.getAttribute('Id')] = { hedef: cozumle(dosya, x.getAttribute('Target')), tur: x.getAttribute('Type') || '' }; });
          return m;
        });
      }
      var tema = {};
      var EMU = 12700;
      return Promise.all([xml('ppt/presentation.xml'), iliskiler('ppt/presentation.xml')]).then(function (a) {
        var sun = a[0], ril = a[1];
        var boy = hepsi(sun, 'sldSz')[0], cx = Number(boy ? boy.getAttribute('cx') : 12192000), cy = Number(boy ? boy.getAttribute('cy') : 6858000);
        var sirali = hepsi(sun, 'sldId').map(function (s) { var r = s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || s.getAttribute('r:id'); return ril[r] && ril[r].hedef; }).filter(Boolean);
        var temaYolu = Object.keys(ril).map(function (k) { return ril[k]; }).filter(function (x) { return /theme/.test(x.tur); })[0];
        return (temaYolu ? xml(temaYolu.hedef) : Promise.resolve(null)).then(function (t) {
          var sema = hepsi(t, 'clrScheme')[0];
          cocuklar(sema).forEach(function (c) {
            var s = cocuk(c, 'srgbClr'), y = cocuk(c, 'sysClr');
            tema[c.localName] = s ? s.getAttribute('val') : y ? (y.getAttribute('lastClr') || '000000') : null;
          });
          tema.tx1 = tema.dk1; tema.bg1 = tema.lt1; tema.tx2 = tema.dk2; tema.bg2 = tema.lt2;
          return { cx: cx, cy: cy, slaytlar: sirali };
        });
      }).then(function (sun) {
        var bilgi = el('span', 'gor-bilgi', sun.slaytlar.length + ' slayt');
        arac.appendChild(bilgi);
        var liste = el('div', 'gor-pptx');
        govde.appendChild(liste);
        function renk(n) {
          if (!n) return null;
          var s = cocuk(n, 'srgbClr'); if (s) return '#' + s.getAttribute('val');
          var t = cocuk(n, 'schemeClr'); if (t && tema[t.getAttribute('val')]) return '#' + tema[t.getAttribute('val')];
          return null;
        }
        function xfrm(n) {
          var x = n && (cocuk(cocuk(n, 'spPr'), 'xfrm') || cocuk(cocuk(n, 'grpSpPr'), 'xfrm') || cocuk(n, 'xfrm'));
          if (!x) return null;
          var off = cocuk(x, 'off'), ext = cocuk(x, 'ext'), choff = cocuk(x, 'chOff'), chext = cocuk(x, 'chExt');
          if (!off || !ext) return null;
          return { x: +off.getAttribute('x'), y: +off.getAttribute('y'), w: +ext.getAttribute('cx'), h: +ext.getAttribute('cy'), rot: +(x.getAttribute('rot') || 0) / 60000,
            chx: choff ? +choff.getAttribute('x') : null, chy: choff ? +choff.getAttribute('y') : null, chw: chext ? +chext.getAttribute('cx') : null, chh: chext ? +chext.getAttribute('cy') : null };
        }
        function yerTutucu(n) { var ph = yol(n, ['nvSpPr', 'nvPr', 'ph']) || yol(n, ['nvPicPr', 'nvPr', 'ph']); return ph ? { tur: ph.getAttribute('type') || 'body', idx: ph.getAttribute('idx') } : null; }
        function yerTutucuHaritasi(d) {
          var m = {};
          hepsi(d, 'sp').forEach(function (sp) {
            var ph = yerTutucu(sp), x = xfrm(sp);
            if (!ph || !x) return;
            if (ph.idx) m['i' + ph.idx] = m['i' + ph.idx] || x;
            m['t' + ph.tur] = m['t' + ph.tur] || x;
          });
          return m;
        }
        function arkaplan(d) {
          var bg = d && hepsi(d, 'bgPr')[0];
          return bg ? renk(cocuk(bg, 'solidFill')) : null;
        }
        function slayt(yolu, no) {
          var kap = el('div', 'gor-slayt');
          kap.style.aspectRatio = sun.cx + ' / ' + sun.cy;
          kap.appendChild(el('span', 'gor-sayfa-no', String(no)));
          liste.appendChild(kap);
          return Promise.all([xml(yolu), iliskiler(yolu)]).then(function (a) {
            var d = a[0], rel = a[1];
            var duzenYolu = Object.keys(rel).map(function (k) { return rel[k]; }).filter(function (x) { return /slideLayout/.test(x.tur); })[0];
            return (duzenYolu ? Promise.all([xml(duzenYolu.hedef), iliskiler(duzenYolu.hedef)]) : Promise.resolve([null, {}])).then(function (b) {
              var duzen = b[0], drel = b[1];
              var anaYolu = Object.keys(drel).map(function (k) { return drel[k]; }).filter(function (x) { return /slideMaster/.test(x.tur); })[0];
              return (anaYolu ? xml(anaYolu.hedef) : Promise.resolve(null)).then(function (ana) {
                var yt = {}, ytA = yerTutucuHaritasi(ana), ytD = yerTutucuHaritasi(duzen);
                Object.keys(ytA).forEach(function (k) { yt[k] = ytA[k]; });
                Object.keys(ytD).forEach(function (k) { yt[k] = ytD[k]; });
                kap.style.background = arkaplan(d) || arkaplan(duzen) || arkaplan(ana) || '#fff';
                var agac = hepsi(d, 'spTree')[0];
                var isler = [];
                function ciz(dugum, donus) {
                  cocuklar(dugum).forEach(function (n) {
                    var t = n.localName;
                    if (t === 'grpSp') {
                      var g = xfrm(n);
                      var alt = g && g.chw ? function (x) {
                        var sx = g.w / (g.chw || 1), sy = g.h / (g.chh || 1);
                        return donus({ x: g.x + (x.x - g.chx) * sx, y: g.y + (x.y - g.chy) * sy, w: x.w * sx, h: x.h * sy, rot: x.rot });
                      } : donus;
                      ciz(n, alt);
                      return;
                    }
                    if (t !== 'sp' && t !== 'pic' && t !== 'graphicFrame' && t !== 'cxnSp') return;
                    var ph = yerTutucu(n);
                    var x = xfrm(n) || (ph && (yt['i' + ph.idx] || yt['t' + ph.tur] || (ph.tur === 'ctrTitle' && yt.ttitle) || (ph.tur === 'subTitle' && yt.tbody)));
                    if (!x) return;
                    x = donus(x);
                    var kutu = el('div', 'gor-sekil');
                    kutu.style.left = (x.x / sun.cx * 100) + '%'; kutu.style.top = (x.y / sun.cy * 100) + '%';
                    kutu.style.width = (x.w / sun.cx * 100) + '%'; kutu.style.height = (x.h / sun.cy * 100) + '%';
                    if (x.rot) kutu.style.transform = 'rotate(' + x.rot + 'deg)';
                    if (t === 'pic') {
                      var blip = hepsi(n, 'blip')[0], rid = blip && (blip.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'embed') || blip.getAttribute('r:embed'));
                      var hedef = rid && rel[rid] && rel[rid].hedef, f = hedef && zip.file(hedef);
                      if (f && /\.(png|jpe?g|gif|bmp|webp|svg)$/i.test(hedef)) {
                        isler.push(f.async('blob').then(function (bl) {
                          var tip = /\.svg$/i.test(hedef) ? 'image/svg+xml' : '';
                          var u = URL.createObjectURL(tip ? new Blob([bl], { type: tip }) : bl); urller.push(u);
                          var im = el('img'); im.src = u; im.alt = ''; kutu.appendChild(im);
                        }));
                      }
                      kap.appendChild(kutu);
                      return;
                    }
                    if (t === 'cxnSp') {
                      var ln = cocuk(cocuk(n, 'spPr'), 'ln'), lr = renk(cocuk(ln, 'solidFill')) || '#888';
                      kutu.style.borderTop = '2px solid ' + lr; kutu.style.height = '0';
                      kap.appendChild(kutu); return;
                    }
                    var spPr = cocuk(n, 'spPr');
                    var dolgu = renk(cocuk(spPr, 'solidFill'));
                    if (dolgu) kutu.style.background = dolgu;
                    var cizgi = cocuk(spPr, 'ln');
                    if (cizgi && !cocuk(cizgi, 'noFill')) { var cr = renk(cocuk(cizgi, 'solidFill')); if (cr) kutu.style.border = '1px solid ' + cr; }
                    var geo = cocuk(spPr, 'prstGeom');
                    if (geo && /ellipse/.test(geo.getAttribute('prst'))) kutu.style.borderRadius = '50%';
                    if (geo && /roundRect/.test(geo.getAttribute('prst'))) kutu.style.borderRadius = '8%';
                    if (t === 'graphicFrame') {
                      var tbl = hepsi(n, 'tbl')[0];
                      if (tbl) {
                        var tb = el('table', 'gor-ptablo');
                        hepsi(tbl, 'tr').forEach(function (tr) {
                          var satir = tb.insertRow();
                          cocuklar(tr, 'tc').forEach(function (tc) { var td = satir.insertCell(); td.textContent = hepsi(tc, 't').map(function (z) { return z.textContent; }).join(' '); td.style.fontSize = (1400 / 100 / (sun.cx / EMU) * 100) + 'cqw'; });
                        });
                        kutu.appendChild(tb);
                      }
                      kap.appendChild(kutu); return;
                    }
                    var gov = cocuk(n, 'txBody');
                    if (gov) {
                      var bp = cocuk(gov, 'bodyPr'), anchor = bp && bp.getAttribute('anchor');
                      kutu.classList.add('yazi');
                      kutu.style.justifyContent = anchor === 'ctr' ? 'center' : anchor === 'b' ? 'flex-end' : 'flex-start';
                      var baslik = ph && /title|ctrTitle/i.test(ph.tur), madde = ph && (ph.tur === 'body' || (ph.idx && !ph.tur)) && !baslik;
                      var varsayilan = baslik ? 3600 : ph && ph.tur === 'subTitle' ? 2400 : madde ? 2000 : 1800;
                      cocuklar(gov, 'p').forEach(function (p) {
                        var pPr = cocuk(p, 'pPr'), pe = el('p');
                        var algn = pPr && pPr.getAttribute('algn');
                        if (!algn && ph && (ph.tur === 'ctrTitle' || ph.tur === 'subTitle')) algn = 'ctr';   // kapak slaytı başlıkları ortalı
                        pe.style.textAlign = algn === 'ctr' ? 'center' : algn === 'r' ? 'right' : algn === 'just' ? 'justify' : 'left';
                        var lvl = +(pPr && pPr.getAttribute('lvl') || 0);
                        if (lvl) pe.style.marginLeft = (lvl * 4) + '%';
                        var bos = true, ilkBoy = 0;
                        cocuklar(p).forEach(function (r) {
                          if (r.localName === 'br') { pe.appendChild(el('br')); return; }
                          if (r.localName !== 'r' && r.localName !== 'fld') return;
                          var tt = cocuk(r, 't'); if (!tt) return;
                          var rp = cocuk(r, 'rPr'), sp = el('span', '', tt.textContent);
                          var sz = +(rp && rp.getAttribute('sz') || 0) || varsayilan;
                          if (!ilkBoy) ilkBoy = sz;
                          sp.style.fontSize = (sz / 100 / (sun.cx / EMU) * 100).toFixed(3) + 'cqw';
                          if (rp && rp.getAttribute('b') === '1' || baslik && !(rp && rp.getAttribute('b') === '0')) sp.style.fontWeight = '700';
                          if (rp && rp.getAttribute('i') === '1') sp.style.fontStyle = 'italic';
                          if (rp && rp.getAttribute('u') && rp.getAttribute('u') !== 'none') sp.style.textDecoration = 'underline';
                          var rr = renk(cocuk(rp, 'solidFill')); if (rr) sp.style.color = rr;
                          if (tt.textContent.trim()) bos = false;
                          pe.appendChild(sp);
                        });
                        if (!bos && madde && !(pPr && cocuk(pPr, 'buNone'))) {
                          var mb = el('span', 'gor-madde', '•'); mb.style.fontSize = ((ilkBoy || varsayilan) / 100 / (sun.cx / EMU) * 100).toFixed(3) + 'cqw';
                          pe.insertBefore(mb, pe.firstChild);
                        }
                        if (bos && !pe.querySelector('br')) pe.innerHTML = '&nbsp;', pe.style.fontSize = (varsayilan / 100 / (sun.cx / EMU) * 100).toFixed(3) + 'cqw';
                        kutu.appendChild(pe);
                      });
                    }
                    kap.appendChild(kutu);
                  });
                }
                ciz(agac, function (x) { return x; });
                return Promise.all(isler);
              });
            });
          }).catch(function () { kap.appendChild(el('div', 'gor-bos', 'Bu slayt okunamadı.')); });
        }
        // slaytlar sırayla (telefon yorulmasın)
        return sun.slaytlar.reduce(function (z, s, i) { return z.then(function () { return slayt(s, i + 1); }); }, Promise.resolve()).then(function () {
          if (o.notaEkle) arac.appendChild(dugme('📝 Slayt yazılarını nota aktar', 'Tüm slaytların yazısını nota ekler', function () {
            var html = [].map.call(liste.querySelectorAll('.gor-slayt'), function (k, i) {
              var satirlar = [].map.call(k.querySelectorAll('.gor-sekil.yazi p'), function (p) {
                var madde = !!p.querySelector('.gor-madde'), c = p.cloneNode(true);
                [].forEach.call(c.querySelectorAll('.gor-madde'), function (m) { m.remove(); });
                var t = c.textContent.replace(/\u00a0/g, ' ').trim();
                return t ? (madde ? '• ' : '') + t : '';
              }).filter(Boolean);
              return '<p><b>Slayt ' + (i + 1) + '</b></p>' + satirlar.map(function (t) { return '<p>' + kacis(t) + '</p>'; }).join('');
            }).join('');
            o.notaEkle(html, 'Slayt yazıları nota aktarıldı');
          }, 'vurgulu'));
        });
      });
    });
  }

  // ------------------------------------------------------------ metin
  function metin(govde, arac, veri) {
    var pre = el('pre', 'gor-metin');
    pre.textContent = new TextDecoder('utf-8').decode(veri).slice(0, 2000000);
    govde.appendChild(pre);
    return Promise.resolve();
  }

  function destekli(d) {
    if (d.tur === 'pdf' || d.tur === 'metin') return true;
    if (d.tur === 'word') return /\.docx$/i.test(d.ad);
    if (d.tur === 'excel') return /\.(xlsx|xlsm|xls|csv|ods)$/i.test(d.ad);
    if (d.tur === 'sunu') return /\.pptx$/i.test(d.ad);
    return false;
  }

  function ac(kap, d, o) {
    o = o || {};
    var kok = el('div', 'gor t-' + d.tur);
    var arac = el('div', 'gor-arac');
    if (o.disAc) arac.appendChild(dugme('📂 Uygulamada aç', 'Telefonun ya da bilgisayarın kendi uygulamasıyla açar', o.disAc));
    if (o.birlikteAc) arac.appendChild(dugme('↗ Birlikte aç…', 'Hangi uygulamayla açılacağını seçin', o.birlikteAc));
    var govde = el('div', 'gor-govde');
    var bekle = el('div', 'gor-bos', '⏳ Açılıyor…');
    govde.appendChild(bekle);
    kok.appendChild(arac); kok.appendChild(govde);
    kap.appendChild(kok);
    var temizle = [];
    if (!destekli(d)) {
      bekle.textContent = (/\.(doc|ppt|pps)$/i.test(d.ad) ? 'Bu eski Office biçimi uygulama içinde gösterilemiyor.' : 'Bu dosya türü uygulama içinde gösterilemiyor.') +
        (o.disAc ? ' Yukarıdaki "Uygulamada aç" ile telefonunuzdaki ya da bilgisayarınızdaki uygulamada açabilirsiniz.' : '');
      return { yokEt: function () {} };
    }
    veriAl(d.adres).then(function (veri) {
      bekle.remove();
      var f = { pdf: pdf, word: word, excel: excel, sunu: pptx, metin: metin }[d.tur];
      return f(govde, arac, veri, o, temizle, d.ad);
    }).catch(function () {
      bekle.remove();
      govde.appendChild(el('div', 'gor-bos', '⚠️ Dosya burada açılamadı.' + (o.disAc ? ' "Uygulamada aç" ile deneyin.' : '')));
    });
    return { yokEt: function () { temizle.forEach(function (f) { try { f(); } catch (e) {} }); } };
  }

  return { ac: ac, destekli: destekli };
})();
