/*
 * Medya: Dosyalarım için dosya türleri ve gelişmiş video / ses oynatıcı.
 *   Medya.tur(ad, mime)      → 'video' | 'ses' | 'pdf' | 'word' | 'excel' | 'sunu' | 'resim' | 'metin' | 'diger'
 *   Medya.oynatici(kap, o)   → { video, kare(), git(t), zaman(), oynat(), yokEt() }
 *     o: { adres, tur, ad, baslangic, hiz, kareAl(dataUrl, t), zamanEkle(t), konum(t), hizDegisti(h) }
 * Hız 0,25x – 5x; klavye ve dokunma kısayolları; ekran görüntüsü (kare) ve zaman damgası notlara gider.
 */
var Medya = (function () {
  'use strict';
  var UZANTI = {
    video: /\.(mp4|m4v|webm|mkv|mov|avi|ogv|3gp|wmv|flv|mpe?g|ts)$/i,
    ses: /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|weba|amr|wma|3ga)$/i,
    pdf: /\.pdf$/i,
    word: /\.(docx?|odt|rtf)$/i,
    excel: /\.(xlsx?|ods|csv)$/i,
    sunu: /\.(pptx?|odp|pps|ppsx)$/i,
    resim: /\.(png|jpe?g|gif|webp|bmp|heic)$/i,
    metin: /\.(txt|md)$/i,
  };
  var SIMGE = { video: '🎬', ses: '🎵', pdf: '📕', word: '📘', excel: '📗', sunu: '📙', resim: '🖼', metin: '📄', diger: '📎', klasor: '📁' };
  var AD = { video: 'Video', ses: 'Ses kaydı', pdf: 'PDF', word: 'Word', excel: 'Excel', sunu: 'PowerPoint', resim: 'Resim', metin: 'Metin', diger: 'Dosya' };
  function tur(ad, mime) {
    for (var k in UZANTI) if (UZANTI[k].test(ad || '')) return k;
    mime = mime || '';
    if (/^video\//.test(mime)) return 'video';
    if (/^audio\//.test(mime)) return 'ses';
    if (/pdf/.test(mime)) return 'pdf';
    if (/^image\//.test(mime)) return 'resim';
    if (/wordprocessing|msword/.test(mime)) return 'word';
    if (/spreadsheet|ms-excel/.test(mime)) return 'excel';
    if (/presentation|powerpoint/.test(mime)) return 'sunu';
    return 'diger';
  }
  function boyutYaz(n) {
    if (!n) return '';
    if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + ' KB';
    if (n < 1024 * 1024 * 1024) return (n / 1048576).toFixed(n < 10485760 ? 1 : 0).replace('.', ',') + ' MB';
    return (n / 1073741824).toFixed(1).replace('.', ',') + ' GB';
  }
  function iki(n) { return (n < 10 ? '0' : '') + n; }
  function sureYaz(s) {
    s = Math.max(0, Math.floor(s || 0));
    var sa = Math.floor(s / 3600), dk = Math.floor(s / 60) % 60, sn = s % 60;
    return sa ? sa + ':' + iki(dk) + ':' + iki(sn) : dk + ':' + iki(sn);
  }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }
  function dugme(icerik, baslik, sinif) {
    var b = el('button', 'oyn-d' + (sinif ? ' ' + sinif : '')); b.type = 'button';
    b.innerHTML = icerik; b.title = baslik; b.setAttribute('aria-label', baslik);
    return b;
  }
  var HIZLAR = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3, 3.5, 4, 4.5, 5];

  function oynatici(kap, o) {
    var kok = el('div', 'oyn' + (o.tur === 'ses' ? ' ses' : ''));
    var ekran = el('div', 'oyn-ekran');
    var v = document.createElement('video');
    v.setAttribute('playsinline', ''); v.preload = 'metadata';
    if (!/^blob:/.test(o.adres)) v.crossOrigin = 'anonymous';    // ekran görüntüsü alınabilsin
    v.src = o.adres;
    ekran.appendChild(v);
    if (o.tur === 'ses') {
      var kapak = el('div', 'oyn-kapak');
      kapak.appendChild(el('div', 'oyn-kapak-simge', '🎵'));
      kapak.appendChild(el('div', 'oyn-kapak-ad', o.ad || ''));
      ekran.appendChild(kapak);
    }
    var rozet = el('div', 'oyn-rozet'); ekran.appendChild(rozet);
    var flas = el('div', 'oyn-flas'); ekran.appendChild(flas);
    var buyukOyna = el('button', 'oyn-buyuk', '▶'); buyukOyna.type = 'button'; buyukOyna.setAttribute('aria-label', 'Oynat'); ekran.appendChild(buyukOyna);
    var hataKutu = el('div', 'oyn-hata'); hataKutu.hidden = true; ekran.appendChild(hataKutu);

    // denetimler (tam ekranda da görünsün diye ekranın içinde)
    var den = el('div', 'oyn-denetim');
    var cubuk = el('div', 'oyn-cubuk');
    var ilerleme = document.createElement('input'); ilerleme.type = 'range'; ilerleme.min = 0; ilerleme.max = 1000; ilerleme.value = 0; ilerleme.className = 'oyn-ilerleme';
    ilerleme.setAttribute('aria-label', 'Konum');
    var sure = el('span', 'oyn-sure', '0:00 / 0:00');
    cubuk.appendChild(ilerleme); cubuk.appendChild(sure);
    var sira1 = el('div', 'oyn-sira');
    var geri10 = dugme('<b>↺</b><small>10</small>', '10 saniye geri (J)');
    var oyna = dugme('▶', 'Oynat / duraklat (Boşluk)', 'oyn-oyna');
    var ileri10 = dugme('<b>↻</b><small>10</small>', '10 saniye ileri (L)');
    var hizEksi = dugme('−', 'Yavaşlat ( [ )', 'oyn-kucuk');
    var hizDug = dugme('1x', 'Oynatma hızı', 'oyn-hiz');
    var hizArti = dugme('+', 'Hızlandır ( ] )', 'oyn-kucuk');
    var kareDug = dugme('📸<small>Kare al</small>', 'Ekran görüntüsü al, nota ekle (S)', 'oyn-kare');
    var zamanDug = dugme('⏱<small>Zaman</small>', 'Şu anki zamanı nota ekle (T)', 'oyn-zaman');
    var sesDug = dugme('🔊', 'Sesi kapat / aç (M)', 'oyn-kucuk');
    var sesSeviye = document.createElement('input'); sesSeviye.type = 'range'; sesSeviye.min = 0; sesSeviye.max = 1; sesSeviye.step = 0.05; sesSeviye.value = 1; sesSeviye.className = 'oyn-ses';
    sesSeviye.setAttribute('aria-label', 'Ses düzeyi');
    var pipDug = dugme('⧉', 'Küçük pencerede oynat', 'oyn-kucuk');
    var tamDug = dugme('⛶', 'Tam ekran (F)', 'oyn-kucuk');
    [geri10, oyna, ileri10, el('span', 'oyn-ayrac'), hizEksi, hizDug, hizArti, el('span', 'oyn-ayrac'), kareDug, zamanDug, el('span', 'oyn-bosluk'), sesDug, sesSeviye, pipDug, tamDug]
      .forEach(function (x) { sira1.appendChild(x); });
    if (o.tur === 'ses') { kareDug.hidden = true; pipDug.hidden = true; }
    if (!document.pictureInPictureEnabled) pipDug.hidden = true;
    var hizPanel = el('div', 'oyn-hiz-panel'); hizPanel.hidden = true;
    HIZLAR.forEach(function (h) {
      var b = el('button', '', String(h).replace('.', ',') + 'x'); b.type = 'button';
      b.addEventListener('click', function () { hizAyarla(h); hizPanel.hidden = true; });
      hizPanel.appendChild(b);
    });
    var hizNot = el('small', 'oyn-hiz-not', '4x üstünde tarayıcı sesi kısabilir.');
    hizPanel.appendChild(hizNot);
    den.appendChild(cubuk); den.appendChild(sira1); den.appendChild(hizPanel);
    ekran.appendChild(den);
    kok.appendChild(ekran);
    var ipucu = el('div', 'oyn-ipucu', '⌨ Boşluk: oynat · ←/→: 5 sn · J/L: 10 sn · [ ]: hız · S: kare al · T: zaman ekle · F: tam ekran · Notu yazarken Alt ile: Alt+K, Alt+S, Alt+T, Alt+←/→');
    if (!(window.matchMedia && window.matchMedia('(pointer: fine)').matches)) ipucu.textContent = '👆 İki kez dokunun: sağda 10 sn ileri, solda 10 sn geri · Basılı tutun: 2x hız';
    kok.appendChild(ipucu);
    kap.appendChild(kok);

    // ------------------------------------------------------------ davranış
    var surukleniyor = false, konumZamani = 0, bitti = false;
    function rozetGoster(t) {
      rozet.textContent = t; rozet.classList.remove('gor'); void rozet.offsetWidth; rozet.classList.add('gor');
    }
    function oynatDuraklat() { if (v.paused || v.ended) { var r = v.play(); if (r && r.catch) r.catch(function () {}); } else v.pause(); }
    function git(t) {
      if (!isFinite(v.duration)) { v.currentTime = Math.max(0, t); return; }
      v.currentTime = Math.max(0, Math.min(v.duration - 0.05, t));
    }
    function kay(s) { git(v.currentTime + s); rozetGoster((s > 0 ? '⏩ +' : '⏪ ') + s + ' sn'); }
    function hizAyarla(h) {
      h = Math.max(0.25, Math.min(5, Math.round(h * 100) / 100));
      v.playbackRate = h; v.defaultPlaybackRate = h;
      hizDug.textContent = String(h).replace('.', ',') + 'x';
      hizDug.classList.toggle('hizli', h !== 1);
      rozetGoster('⚡ ' + String(h).replace('.', ',') + 'x');
      [].forEach.call(hizPanel.querySelectorAll('button'), function (b, i) { b.classList.toggle('secili', HIZLAR[i] === h); });
      if (o.hizDegisti) o.hizDegisti(h);
    }
    function hizAdim(yon) {
      var h = v.playbackRate, i;
      if (yon > 0) { for (i = 0; i < HIZLAR.length; i++) if (HIZLAR[i] > h + 0.001) { hizAyarla(HIZLAR[i]); return; } }
      else { for (i = HIZLAR.length - 1; i >= 0; i--) if (HIZLAR[i] < h - 0.001) { hizAyarla(HIZLAR[i]); return; } }
    }
    function sureGuncelle() {
      var d = isFinite(v.duration) ? v.duration : 0;
      sure.textContent = sureYaz(v.currentTime) + ' / ' + sureYaz(d);
      if (!surukleniyor && d) ilerleme.value = Math.round(v.currentTime / d * 1000);
      if (d) {
        var b = 0;
        for (var i = 0; i < v.buffered.length; i++) if (v.buffered.start(i) <= v.currentTime) b = v.buffered.end(i);
        ilerleme.style.setProperty('--dolu', (v.currentTime / d * 100) + '%');
        ilerleme.style.setProperty('--yuklu', (b / d * 100) + '%');
      }
    }
    function oynaGuncelle() {
      var d = v.paused || v.ended;
      oyna.innerHTML = d ? '▶' : '❚❚';
      buyukOyna.hidden = !d || surukleniyor;
      kok.classList.toggle('oynuyor', !d);
    }
    /** Videonun şu anki karesi → JPEG (en çok 1600 px genişlik). */
    function kare() {
      if (!v.videoWidth) return null;
      var en = Math.min(1600, v.videoWidth), boy = Math.round(v.videoHeight * en / v.videoWidth);
      var c = document.createElement('canvas'); c.width = en; c.height = boy;
      try {
        c.getContext('2d').drawImage(v, 0, 0, en, boy);
        return { src: c.toDataURL('image/jpeg', 0.85), w: en, h: boy, t: v.currentTime };
      } catch (e) { return null; }
    }
    function kareAl() {
      var k = kare();
      if (!k) { rozetGoster('⚠️ Görüntü alınamadı'); if (o.kareAl) o.kareAl(null, v.currentTime); return; }
      flas.classList.remove('gor'); void flas.offsetWidth; flas.classList.add('gor');
      rozetGoster('📸 Nota eklendi');
      if (o.kareAl) o.kareAl(k, v.currentTime);
    }
    function zamanEkle() { rozetGoster('⏱ ' + sureYaz(v.currentTime) + ' nota eklendi'); if (o.zamanEkle) o.zamanEkle(v.currentTime); }
    function tamEkran() {
      if (document.fullscreenElement) { document.exitFullscreen(); return; }
      var r = ekran.requestFullscreen ? ekran.requestFullscreen() : null;
      if (r && r.catch) r.catch(function () {});
    }
    function sesAyarla() { sesDug.textContent = v.muted || v.volume === 0 ? '🔇' : v.volume < 0.5 ? '🔉' : '🔊'; }

    oyna.addEventListener('click', oynatDuraklat);
    buyukOyna.addEventListener('click', oynatDuraklat);
    geri10.addEventListener('click', function () { kay(-10); });
    ileri10.addEventListener('click', function () { kay(10); });
    hizEksi.addEventListener('click', function () { hizAdim(-1); });
    hizArti.addEventListener('click', function () { hizAdim(1); });
    hizDug.addEventListener('click', function () { hizPanel.hidden = !hizPanel.hidden; });
    kareDug.addEventListener('click', kareAl);
    zamanDug.addEventListener('click', zamanEkle);
    sesDug.addEventListener('click', function () { v.muted = !v.muted; sesAyarla(); });
    sesSeviye.addEventListener('input', function () { v.volume = Number(sesSeviye.value); v.muted = v.volume === 0; sesAyarla(); });
    pipDug.addEventListener('click', function () {
      if (document.pictureInPictureElement) document.exitPictureInPicture(); else if (v.requestPictureInPicture) v.requestPictureInPicture().catch(function () {});
    });
    tamDug.addEventListener('click', tamEkran);
    ilerleme.addEventListener('input', function () {
      surukleniyor = true;
      if (isFinite(v.duration)) { var t = ilerleme.value / 1000 * v.duration; sure.textContent = sureYaz(t) + ' / ' + sureYaz(v.duration); ilerleme.style.setProperty('--dolu', (ilerleme.value / 10) + '%'); }
    });
    ilerleme.addEventListener('change', function () { surukleniyor = false; if (isFinite(v.duration)) git(ilerleme.value / 1000 * v.duration); });
    v.addEventListener('timeupdate', function () {
      sureGuncelle();
      if (o.konum && Date.now() - konumZamani > 3000) { konumZamani = Date.now(); o.konum(v.currentTime, v.duration); }
    });
    v.addEventListener('progress', sureGuncelle);
    v.addEventListener('loadedmetadata', function () {
      sureGuncelle();
      if (o.baslangic && o.baslangic > 3 && isFinite(v.duration) && o.baslangic < v.duration - 5) { git(o.baslangic); rozetGoster('▶ Kaldığınız yerden: ' + sureYaz(o.baslangic)); }
      if (o.tur !== 'ses' && !v.videoWidth) ekran.classList.add('goruntusuz');
    });
    v.addEventListener('play', oynaGuncelle);
    v.addEventListener('pause', function () { oynaGuncelle(); if (o.konum) o.konum(v.currentTime, v.duration); });
    v.addEventListener('ended', function () { bitti = true; oynaGuncelle(); if (o.konum) o.konum(0, v.duration); });
    v.addEventListener('ratechange', function () { if (Math.abs(v.playbackRate - parseFloat(hizDug.textContent.replace(',', '.'))) > 0.001) hizAyarla(v.playbackRate); });
    v.addEventListener('volumechange', sesAyarla);
    // okuma bir an aksarsa: kaldığı yerden kendiliğinden yeniden dener (2 kez); olmazsa ne olduğunu söyler
    var sonIyi = 0, oynuyordu = false, deneme = 0, hataNoktasi = 0;
    v.addEventListener('timeupdate', function () {
      if (v.currentTime > 0) sonIyi = v.currentTime;
      if (deneme && v.currentTime > hataNoktasi + 30) deneme = 0;   // bir süre sorunsuz oynadıysa yeniden deneme hakkı
    });
    v.addEventListener('playing', function () { hataKutu.hidden = true; });
    v.addEventListener('error', function () {
      var kod = v.error ? v.error.code : 0;
      if (deneme < 2 && kod !== 4) {
        deneme++; hataNoktasi = sonIyi;
        oynuyordu = oynuyordu || !v.paused;
        var t = sonIyi, hiz = v.playbackRate;
        rozetGoster('🔄 Yeniden bağlanıyor…');
        v.src = o.adres + (/^blob:/.test(o.adres) ? '' : (o.adres.indexOf('?') >= 0 ? '&' : '?') + 'y=' + deneme);
        v.load();
        v.addEventListener('loadedmetadata', function geri() {
          v.removeEventListener('loadedmetadata', geri);
          if (t) git(t);
          v.playbackRate = hiz;
          var r = v.play(); if (r && r.catch) r.catch(function () {});
        });
        return;
      }
      hataKutu.hidden = false;
      hataKutu.textContent = (kod === 4 ? '⚠️ Bu video biçimi burada oynatılamıyor (en güvenlisi MP4).' : kod === 3 ? '⚠️ Videonun bir kısmı çözülemedi.' : '⚠️ Video okunamadı.') +
        ' (hata ' + kod + ') ';
      if (o.disAc) {
        var hb = el('button', 'oyn-hata-dugme', '📂 Kendi oynatıcısında aç'); hb.type = 'button';
        hb.addEventListener('click', o.disAc);
        hataKutu.appendChild(hb);
      }
      var yb = el('button', 'oyn-hata-dugme', '🔄 Yeniden dene'); yb.type = 'button';
      yb.addEventListener('click', function () { deneme = 0; hataKutu.hidden = true; v.src = o.adres + (/^blob:/.test(o.adres) ? '' : (o.adres.indexOf('?') >= 0 ? '&' : '?') + 'z=' + Date.now()); v.load(); v.addEventListener('loadedmetadata', function g2() { v.removeEventListener('loadedmetadata', g2); if (sonIyi) git(sonIyi); }); });
      hataKutu.appendChild(yb);
      if (o.hata) o.hata(kod);
    });

    // fare: videoya tıklayınca oynat/duraklat, çift tıklayınca tam ekran
    var tikZaman = 0, tikSayac = 0;
    v.addEventListener('click', function (e) {
      if (e.pointerType === 'touch') return;
      clearTimeout(tikSayac);
      tikSayac = setTimeout(oynatDuraklat, 220);
    });
    v.addEventListener('dblclick', function (e) { if (e.pointerType === 'touch') return; clearTimeout(tikSayac); tamEkran(); });
    // dokunma: iki kez dokun → ±10 sn, basılı tut → 2x
    var basili = 0, eskiHiz = 1, ikiKat = false, sonDokunma = 0;
    v.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      basili = setTimeout(function () { ikiKat = true; eskiHiz = v.playbackRate; v.playbackRate = Math.max(2, eskiHiz); rozetGoster('⚡ 2x (bırakınca normale döner)'); if (v.paused) v.play(); }, 550);
    }, { passive: true });
    v.addEventListener('touchend', function (e) {
      clearTimeout(basili);
      if (ikiKat) { ikiKat = false; v.playbackRate = eskiHiz; e.preventDefault(); return; }
      var t = e.changedTouches[0], r = v.getBoundingClientRect(), simdi = Date.now();
      if (simdi - sonDokunma < 320) {
        sonDokunma = 0;
        var x = (t.clientX - r.left) / r.width;
        if (x < 0.4) kay(-10); else if (x > 0.6) kay(10); else tamEkran();
        e.preventDefault();
      } else {
        sonDokunma = simdi;
        setTimeout(function () { if (sonDokunma === simdi) { kok.classList.toggle('denetim-gizli'); } }, 330);
      }
    });
    v.addEventListener('touchmove', function () { clearTimeout(basili); }, { passive: true });

    // klavye: yazı alanında değilken tek tuş; not yazarken Alt ile
    function klavye(e) {
      if (!kok.isConnected) return;
      var t = e.target, yaziyor = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) && t !== ilerleme && t !== sesSeviye;
      if (yaziyor && !e.altKey) return;
      if (e.ctrlKey || e.metaKey) return;
      var k = e.key, islendi = true;
      if (k === ' ' || k === 'k' || k === 'K') oynatDuraklat();
      else if (k === 'ArrowLeft') kay(e.shiftKey ? -10 : -5);
      else if (k === 'ArrowRight') kay(e.shiftKey ? 10 : 5);
      else if (k === 'j' || k === 'J') kay(-10);
      else if (k === 'l' || k === 'L') kay(10);
      else if (k === '[' || k === '{') hizAdim(-1);
      else if (k === ']' || k === '}') hizAdim(1);
      else if ((k === 's' || k === 'S') && o.tur !== 'ses') kareAl();
      else if (k === 't' || k === 'T') zamanEkle();
      else if (k === 'f' || k === 'F') tamEkran();
      else if (k === 'm' || k === 'M') { v.muted = !v.muted; }
      else if ((k === ',' || k === '.') && v.paused) git(v.currentTime + (k === '.' ? 1 / 30 : -1 / 30));
      else if (!yaziyor && /^[0-9]$/.test(k) && isFinite(v.duration)) git(v.duration * Number(k) / 10);
      else islendi = false;
      if (islendi) { e.preventDefault(); e.stopPropagation(); }
    }
    document.addEventListener('keydown', klavye, true);

    if (o.hiz) hizAyarla(o.hiz); else hizAyarla(1);
    rozet.classList.remove('gor');
    sesAyarla(); oynaGuncelle();

    return {
      video: v, kok: kok, kare: kare, git: git, zaman: function () { return v.currentTime; },
      oynat: function () { var r = v.play(); if (r && r.catch) r.catch(function () {}); },
      yokEt: function () {
        document.removeEventListener('keydown', klavye, true);
        try { if (o.konum && v.currentTime) o.konum(bitti ? 0 : v.currentTime, v.duration); } catch (e) {}
        try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {}
      },
    };
  }

  return { tur: tur, SIMGE: SIMGE, AD: AD, boyutYaz: boyutYaz, sureYaz: sureYaz, oynatici: oynatici };
})();
