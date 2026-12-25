/*
 * Zincir — "Zinciri kırma" yıl görünümü (Takvim'in sağ üst menüsünden açılır).
 * 52 (bazı yıllar 53) haftalık halka sonsuzluk işaretinin üstünde; her boncukta hafta numarası.
 * Her halka 4 parçalı: 1-3 gün → halkanın o kadarı çizilir, hedef gün (4) → halka kapanır, içi dolar,
 * fazlası → güneş gibi parlar. Yarım kalan hafta yarım kalır, sıradaki halkadan devam edilir.
 *   Zincir.svg({ yil, haftalar:[{ gun, pzt: Date }], bugunHafta, dikey, motto, yilAdi, renk, hedef, ipucu(i), yazdir })
 * Yazı tipi: Anton (SIL Open Font License 1.1, The Anton Project Authors) — yalnızca Türkçe harfler ve rakamlar.
 */
var Zincir = (function () {
  'use strict';
  var AYLAR = ['OCAK', 'ŞUBAT', 'MART', 'NİSAN', 'MAYIS', 'HAZİRAN', 'TEMMUZ', 'AĞUSTOS', 'EYLÜL', 'EKİM', 'KASIM', 'ARALIK'];
  var FONT = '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';
  var SAYI = 'ZnAnton, Anton, "Archivo Black", Impact, "Arial Narrow", sans-serif';
  var SERIF = 'Georgia, "Crimson Text", "Noto Serif", "Times New Roman", serif';
  var CSS =
    '.zn{display:block;width:100%;height:auto;color:#7A6A4F;font-family:' + SAYI + ';-webkit-user-select:none;user-select:none}' +
    '.zn-zemin{fill:none;stroke:#B8AC96;stroke-width:1.6;stroke-dasharray:4 3.2}' +
    '.zn-isin{stroke:#CFC4AE;stroke-width:1.4;stroke-linecap:round}' +
    '.zn-h.gelecek{opacity:.55}' +
    '.zn-yay{fill:none;stroke:#2B2B2B;stroke-width:3.2;stroke-linecap:round}' +
    '.zn-dolgu{stroke-width:1.6}' +
    '.zn-h.parlak .zn-isin{stroke-width:2.6}' +
    '.zn-gun{text-anchor:middle;font-size:13px;fill:#5d5446;font-family:' + SAYI + ';letter-spacing:.3px;pointer-events:none}' +
    '.zn-ay{text-anchor:middle;font-size:11px;fill:#3b3326;letter-spacing:.6px;font-style:italic;font-family:' + SAYI + '}' +
    '.zn-simdi{fill:none;stroke-width:2.6}' +
    '.zn-h.simdi .zn-simdi{animation:zn-nabiz 1.6s ease-in-out infinite}' +
    '@keyframes zn-nabiz{50%{opacity:.4}}' +
    '.zn-orta text{text-anchor:middle}' +
    '.zn-ust{font-family:' + SERIF + ';font-style:italic;font-size:13px;fill:#6d6253}' +
    '.zn-motto{font-family:' + SERIF + ';font-size:19px;fill:#2a241b;font-weight:700}' +
    '.zn-yiladi{font-family:' + SAYI + ';letter-spacing:1px}' +
    '.zn-yil-kelime{font-family:' + SAYI + ';font-size:16px;fill:#2a241b;letter-spacing:3px}' +
    '.zn-h{cursor:pointer}.zn-h:hover .zn-zemin{stroke:#5d5446}.zn-h:hover .zn-dokun{fill:rgba(0,0,0,.05)}';
  function fontCss() { return '@font-face{font-family:"ZnAnton";src:url(data:font/woff2;base64,' + FONT + ') format("woff2");font-display:swap}'; }
  // uygulamada bir kez: yazı tipi tüm sayfada kullanılabilsin
  try { var st = document.createElement('style'); st.textContent = fontCss() + CSS; document.head.appendChild(st); } catch (e) {}

  function kac(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  /** Yılın haftalarının Pazartesileri (ISO): 4 Ocak'ı içeren hafta 1. haftadır. */
  function haftalar(yil) {
    var d = new Date(yil, 0, 4), g = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - g);
    var l = [];
    while (l.length < 54) {
      l.push(new Date(d.getFullYear(), d.getMonth(), d.getDate()));
      d.setDate(d.getDate() + 7);
      var per = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 3);   // haftanın Perşembesi hangi yıldaysa hafta o yılın
      if (per.getFullYear() !== yil) break;
    }
    return l;
  }
  /** Bir günün ait olduğu hafta-yılı (ISO). 30 Aralık 2026 → 2026, 1 Ocak 2027 → 2026 (53. hafta) gibi. */
  function isoYil(t) {
    var d = new Date(t.getFullYear(), t.getMonth(), t.getDate());
    d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
    return d.getFullYear();
  }

  /**
   * Sonsuzluk eğrisi: iki daire ve ortada kesişen iki teğet çizgi.
   * Ortadaki kesişimde 1. hafta durur; bir halkada ilk yarı, ötekinde ikinci yarı.
   */
  function noktalar(n, R, d) {
    var a = Math.acos(R / d), cizgi = Math.sqrt(d * d - R * R), yay = R * (2 * Math.PI - 2 * a);
    var yarim = 2 * cizgi + yay;
    function yer(s) {
      var sol = s < yarim; if (!sol) s -= yarim;
      var k = sol ? -1 : 1, x, y, nx, ny, cx = k * d;
      var giris = { x: cx - k * R * Math.cos(a), y: R * Math.sin(a) };
      var cikis = { x: cx - k * R * Math.cos(a), y: -R * Math.sin(a) };
      if (s < cizgi) {
        var f = s / cizgi; x = giris.x * f; y = giris.y * f;
        nx = -giris.y; ny = giris.x; var l0 = Math.hypot(nx, ny); nx /= l0; ny /= l0; if (sol) { nx = -nx; ny = -ny; }
      } else if (s < cizgi + yay) {
        var b = (s - cizgi) / R, bas = sol ? a : Math.PI - a, ac = sol ? bas + b : bas - b;
        x = cx + R * Math.cos(ac); y = R * Math.sin(ac); nx = Math.cos(ac); ny = Math.sin(ac);
      } else {
        var f2 = (s - cizgi - yay) / cizgi; x = cikis.x * (1 - f2); y = cikis.y * (1 - f2);
        nx = cikis.y; ny = -cikis.x; var l1 = Math.hypot(nx, ny); nx /= l1; ny /= l1; if (sol) { nx = -nx; ny = -ny; }
      }
      return { x: x, y: y, nx: nx, ny: ny };
    }
    var solSay = Math.ceil((n - 1) / 2), sagSay = n - 1 - solSay, l = [yer(0)];
    for (var i = 1; i <= solSay; i++) l.push(yer(yarim * i / (solSay + 1)));
    for (var j = 1; j <= sagSay; j++) l.push(yer(yarim + yarim * j / (sagSay + 1)));
    return { l: l, aralik: yarim / (solSay + 1) };
  }
  function yayYolu(r, bas, bit) {                                       // derece; 0 = tepe, saat yönü
    var a1 = (bas - 90) * Math.PI / 180, a2 = (bit - 90) * Math.PI / 180;
    return 'M' + (r * Math.cos(a1)).toFixed(2) + ' ' + (r * Math.sin(a1)).toFixed(2) + ' A' + r.toFixed(2) + ' ' + r.toFixed(2) + ' 0 0 1 ' + (r * Math.cos(a2)).toFixed(2) + ' ' + (r * Math.sin(a2)).toFixed(2);
  }
  function karis(hex, hedefHex, t) {
    var a = parseInt(hex.slice(1), 16), b = parseInt(hedefHex.slice(1), 16);
    return '#' + [16, 8, 0].map(function (k) { var x = (a >> k) & 255, y = (b >> k) & 255; return ('0' + Math.round(x + (y - x) * t).toString(16)).slice(-2); }).join('');
  }
  function satirlar(t, en, sinif, y0) {
    var kel = String(t).split(/\s+/).filter(String), sat = [], s = '';
    kel.forEach(function (k) { if (s && (s + ' ' + k).length > en) { sat.push(s); s = k; } else s = (s + ' ' + k).trim(); });
    if (s) sat.push(s);
    if (sat.length > 4) { sat = sat.slice(0, 4); sat[3] += '…'; }
    var bas = y0 - (sat.length - 1) * 11;
    return sat.map(function (x, i) { return '<text class="' + sinif + '" y="' + (bas + i * 22) + '">' + kac(x) + '</text>'; }).join('');
  }

  function svg(o) {
    var hafta = o.haftalar, n = hafta.length, hedef = o.hedef || 4, ozel = !!o.renk, renk = o.renk || '#E08600';
    var acik = ozel ? karis(renk, '#ffffff', 0.5) : '#FFD27A', koyu = ozel ? karis(renk, '#000000', 0.45) : '#8A4F00';
    var isinRenk = ozel ? renk : '#E39A00', yazi = ozel ? karis(renk, '#000000', 0.6) : '#5a3300', simdiRenk = ozel ? koyu : '#0B6B3A';
    var R = 190, d = 222, g = noktalar(n, R, d), rr = g.aralik * 0.36;
    var gen = 2 * (d + R) + (o.dikey ? 90 : 150), yuk = 2 * R + (o.dikey ? 150 : 90);
    var W = o.dikey ? yuk : gen, H = o.dikey ? gen : yuk, gid = 'zn-dolgu-' + renk.slice(1);
    function xy(q) { return o.dikey ? { x: q.y, y: q.x } : { x: q.x, y: -q.y }; }   // ekran: y aşağı
    var p = [];
    p.push('<svg class="zn" viewBox="' + (-W / 2) + ' ' + (-H / 2) + ' ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + kac(o.yil + ' ' + (o.yilAdi || '') + ' yılı zinciri') + '"' +
      (o.yazdir ? ' style="width:auto;height:' + (o.dikey ? '218mm' : '120mm') + ';max-width:100%;margin:0 auto"' : '') + '>');
    p.push('<style>' + (o.yazdir ? fontCss() : '') + CSS + '</style>');
    p.push('<defs><filter id="zn-isilti" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3.2"/></filter>' +
      '<radialGradient id="' + gid + '" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="' + acik + '"/><stop offset="1" stop-color="' + renk + '"/></radialGradient></defs>');
    var yol = noktalar(240, R, d).l.map(function (q, i) { var s = xy(q); return (i ? 'L' : 'M') + s.x.toFixed(1) + ' ' + s.y.toFixed(1); });
    p.push('<path d="' + yol.join(' ') + ' Z" fill="none" stroke="currentColor" stroke-opacity=".08" stroke-width="' + (rr * 1.2).toFixed(1) + '" stroke-linejoin="round"/>');
    var oncekiAy = -1;
    hafta.forEach(function (h, i) {
      var q = g.l[i], s = xy(q), nn = o.dikey ? { x: q.ny, y: q.nx } : { x: q.nx, y: -q.ny };
      var durum = o.bugunHafta == null ? 'gecmis' : i < o.bugunHafta ? 'gecmis' : i === o.bugunHafta ? 'simdi' : 'gelecek';
      var gun = Math.min(7, h.gun || 0);
      p.push('<g class="zn-h ' + durum + (gun >= hedef ? ' dolu' : '') + (gun > hedef ? ' parlak' : '') + '" data-i="' + i + '" transform="translate(' + s.x.toFixed(1) + ' ' + s.y.toFixed(1) + ')">');
      if (o.ipucu) p.push('<title>' + kac(o.ipucu(i)) + '</title>');
      p.push('<circle class="zn-dokun" r="' + (rr * 1.5).toFixed(1) + '" fill="transparent"/>');
      var isinBoy = gun > hedef ? rr * (0.42 + (gun - hedef) * 0.1) : rr * 0.22, isin = '';
      for (var k = 0; k < 10; k++) {
        var a = k / 10 * Math.PI * 2, r1 = rr * 1.22, r2 = r1 + isinBoy;
        isin += 'M' + (Math.cos(a) * r1).toFixed(2) + ' ' + (Math.sin(a) * r1).toFixed(2) + 'L' + (Math.cos(a) * r2).toFixed(2) + ' ' + (Math.sin(a) * r2).toFixed(2);
      }
      if (gun > hedef) p.push('<circle r="' + (rr * 1.35).toFixed(1) + '" fill="' + acik + '" opacity=".6" filter="url(#zn-isilti)"/>');
      p.push('<path class="zn-isin" d="' + isin + '"' + (gun > hedef ? ' style="stroke:' + isinRenk + '"' : '') + '/>');
      p.push('<circle class="zn-zemin" r="' + rr.toFixed(1) + '"/>');
      if (gun >= hedef) p.push('<circle class="zn-dolgu" r="' + rr.toFixed(1) + '" fill="url(#' + gid + ')" style="stroke:' + koyu + '"/>');
      else for (var y = 0; y < gun; y++) {
        var dilim = 360 / hedef;
        p.push('<path class="zn-yay" d="' + yayYolu(rr, y * dilim + 6, (y + 1) * dilim - 6) + '"/>');
      }
      if (durum === 'simdi') p.push('<circle class="zn-simdi" r="' + (rr + 5).toFixed(1) + '" style="stroke:' + simdiRenk + '"/>');
      p.push('<text class="zn-gun" dy=".36em"' + (gun >= hedef ? ' style="fill:' + yazi + '"' : '') + '>' + (i + 1) + '</text>');
      p.push('</g>');
      var ay = h.pzt.getMonth();                                       // ay adı: ayın ilk haftasında, dışa doğru
      if (ay !== oncekiAy && !(i === 0 && h.pzt.getFullYear() < o.yil)) {
        var lx = s.x + nn.x * rr * 2.6, ly = s.y + nn.y * rr * 2.6;
        if (i === 0) { lx = s.x + rr * (o.dikey ? 3.4 : 3.3); ly = s.y + rr * 0.15; }
        p.push('<text class="zn-ay" x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" dy=".35em">' + AYLAR[ay] + '</text>');
      }
      oncekiAy = ay;
    });
    var m1 = o.dikey ? { x: 0, y: -d } : { x: -d, y: 0 }, m2 = o.dikey ? { x: 0, y: d } : { x: d, y: 0 };
    p.push('<g class="zn-orta" transform="translate(' + m1.x + ' ' + m1.y + ')"><text class="zn-ust" y="-52">' + o.yil + ' MOTTOM</text>' +
      satirlar(o.motto || 'Mottonuzu yazın', 18, 'zn-motto', 4) + '</g>');
    var ad = String(o.yilAdi || '').toLocaleUpperCase('tr'), boy = Math.max(16, Math.min(34, Math.floor(270 / Math.max(1, ad.length * 0.5))));
    p.push('<g class="zn-orta" transform="translate(' + m2.x + ' ' + m2.y + ')"><text class="zn-ust" y="-44">Bir yıl sonra bu yılı</text><text class="zn-ust" y="-28">hangi adla anacağım?</text>' +
      '<text class="zn-yiladi" y="' + (2 + boy * 0.3).toFixed(0) + '" style="font-size:' + boy + 'px;fill:' + renk + '">' + kac(ad || '……') + '</text><text class="zn-yil-kelime" y="' + (2 + boy * 0.3 + 26).toFixed(0) + '">YILI</text></g>');
    p.push('</svg>');
    return p.join('');
  }

  return { svg: svg, haftalar: haftalar, isoYil: isoYil, karis: karis, AYLAR: AYLAR };
})();
