/* Küçük arayüz yardımcıları: öğe oluşturma, bildirim (tost), pencere, onay. */
var UI = (function () {
  'use strict';
  function el(etiket, sinif, metin) {
    var e = document.createElement(etiket);
    if (sinif) e.className = sinif;
    if (metin !== undefined && metin !== null) e.textContent = metin;
    return e;
  }
  function dugme(metin, sinif, tik) {
    var b = el('button', 'dugme ' + (sinif || ''), metin);
    b.type = 'button';
    if (tik) b.addEventListener('click', tik);
    return b;
  }
  var tostZaman = 0;
  function tost(m, sure) {
    var t = document.getElementById('tost');
    t.textContent = m;
    t.classList.add('acik');
    clearTimeout(tostZaman);
    tostZaman = setTimeout(function () { t.classList.remove('acik'); }, sure || 2600);
  }
  var acikPencereler = [];
  /** icerik: Node; dugmeler: [{metin, sinif, tik(kapat) → false dönerse kapanmaz}] */
  function pencere(baslik, icerik, dugmeler, kapaninca) {
    var perde = el('div', 'perde');
    var p = el('div', 'pencere');
    p.setAttribute('role', 'dialog');
    if (baslik) p.appendChild(el('h3', '', baslik));
    if (typeof icerik === 'string') p.appendChild(el('p', '', icerik));
    else if (icerik) p.appendChild(icerik);
    var kapandi = false;
    function kapat() {
      if (kapandi) return;
      kapandi = true;
      perde.remove();
      var i = acikPencereler.indexOf(kapat);
      if (i >= 0) acikPencereler.splice(i, 1);
      if (kapaninca) kapaninca();
    }
    if (dugmeler && dugmeler.length) {
      var d = el('div', 'dugmeler');
      dugmeler.forEach(function (x) {
        d.appendChild(dugme(x.metin, x.sinif || '', function () { if (!x.tik || x.tik(kapat) !== false) kapat(); }));
      });
      p.appendChild(d);
    }
    perde.appendChild(p);
    perde.addEventListener('click', function (e) { if (e.target === perde) kapat(); });
    document.getElementById('katman').appendChild(perde);
    acikPencereler.push(kapat);
    var ilk = p.querySelector('input, textarea');
    if (ilk) setTimeout(function () { try { ilk.focus(); } catch (e) {} }, 60);
    return kapat;
  }
  function onay(mesaj, evet, hayir, tehlike) {
    return new Promise(function (coz) {
      var sonuc = false;
      pencere(null, mesaj, [
        { metin: hayir || 'Vazgeç', sinif: '' },
        { metin: evet || 'Evet', sinif: tehlike ? 'tehlike' : 'ana', tik: function () { sonuc = true; } },
      ], function () { coz(sonuc); });
    });
  }
  /** Açık pencere varsa en üsttekini kapatır (geri tuşu için). */
  function ustPencereyiKapat() {
    if (!acikPencereler.length) return false;
    acikPencereler[acikPencereler.length - 1]();
    return true;
  }
  function girdi(tur, ipucu, deger) {
    var i = el(tur === 'textarea' ? 'textarea' : 'input', 'girdi');
    if (tur !== 'textarea') i.type = tur || 'text';
    if (ipucu) i.placeholder = ipucu;
    if (deger !== undefined && deger !== null) i.value = deger;
    return i;
  }
  function etiketli(etiket, alan) {
    var k = el('div');
    k.appendChild(el('label', '', etiket));
    k.appendChild(alan);
    return k;
  }
  return { el: el, dugme: dugme, tost: tost, pencere: pencere, onay: onay, ustPencereyiKapat: ustPencereyiKapat, girdi: girdi, etiketli: etiketli };
})();
