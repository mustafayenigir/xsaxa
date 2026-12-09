/*
 * Canlılar 3B: balıkların ve diğer deniz canlılarının üç boyutlu modelleri.
 * Her tür kendi yaşam döngüsüyle büyür (5 aşama): yumurta → larva/yeni doğan → yavru → genç → yetişkin.
 * Modeller koddan üretilir (dışarıdan dosya inmez); yüzme hareketi ekran kartında (shader) yapılır.
 *
 *   var c = Canlilar3B.yap('🐠', 3);      // { kok, boy, plan, davranis, guncelle(t, dt, hiz) }
 *   Canlilar3B.zaman(t);                  // her karede bir kez
 *   Canlilar3B.vitrin(kap, { emoji, asama, sec(i) })   // büyüme grafiği sahnesi → { yokEt, sec(i) }
 */
var Canlilar3B = (function () {
  'use strict';
  var T = (typeof THREE !== 'undefined') ? THREE : window.THREE;
  var ORTAK = { uZaman: { value: 0 } };
  function zaman(t) { ORTAK.uZaman.value = t; }
  // Renkler sRGB yazılır, ışık hesabı doğrusal yapılır (gerçekçi gölgelendirme). Eski three sürümünde yönetimi açarız.
  if (T.ColorManagement && 'legacyMode' in T.ColorManagement) T.ColorManagement.legacyMode = false;
  function dogrusal() { var C = T.ColorManagement; return !!C && (C.enabled === true || C.legacyMode === false); }
  function renk(h) { var c = new T.Color(h); if (!dogrusal()) c.convertSRGBToLinear(); return c; }
  /** Çizici ayarı: doğrusal ışık → ekran sRGB. */
  function cizici(r) { if ('outputColorSpace' in r) r.outputColorSpace = T.SRGBColorSpace || 'srgb'; else r.outputEncoding = T.sRGBEncoding; return r; }
  function srgb(tx) { if ('colorSpace' in tx) tx.colorSpace = T.SRGBColorSpace || 'srgb'; else if (T.sRGBEncoding) tx.encoding = T.sRGBEncoding; return tx; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function karis(a, b, t) { return a.clone().lerp(b, t); }
  function smooth(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

  // ------------------------------------------------------------------ türler
  var TURLER = {
    '🐟': { plan: 'balik', ad: 'balık', sirt: 0x2d6a96, karin: 0xdcecf5, desen: 'cizgi', uzun: 1.0, yuk: 0.2, gen: 0.11, yuzgec: 0x7fb3d5 },
    '🐠': { plan: 'balik', ad: 'palyaço balığı', sirt: 0xff7a00, karin: 0xffb74d, desen: 'bant', uzun: 0.95, yuk: 0.27, gen: 0.12, yuzgec: 0xff8f00 },
    '🐡': { plan: 'balik', alt: 'balon', ad: 'balon balığı', sirt: 0xb8902a, karin: 0xfff3c4, desen: 'benek', uzun: 0.9, yuk: 0.36, gen: 0.34, yuzgec: 0xe6c35c },
    '🦈': { plan: 'balik', alt: 'kopek', ad: 'köpek balığı', sirt: 0x5f7283, karin: 0xf1f4f6, desen: 'golge', uzun: 1.6, yuk: 0.15, gen: 0.14, yuzgec: 0x5f7283 },
    '🐬': { plan: 'memeli', alt: 'yunus', ad: 'yunus', sirt: 0x5f7f99, karin: 0xe8eef2, uzun: 1.5, kalin: 0.16, burun: 0.18 },
    '🐳': { plan: 'memeli', alt: 'balina', ad: 'kambur balina', sirt: 0x2b3f52, karin: 0xe9eef2, uzun: 1.8, kalin: 0.33, burun: 0, puskur: true },
    '🐋': { plan: 'memeli', alt: 'mavi', ad: 'mavi balina', sirt: 0x4b6f99, karin: 0xa9bfd3, uzun: 2.1, kalin: 0.24, burun: 0, puskur: true },
    '🐙': { plan: 'kafadan', alt: 'ahtapot', ad: 'ahtapot', sirt: 0xc8423a, karin: 0xf4a593 },
    '🦑': { plan: 'kafadan', alt: 'kalamar', ad: 'kalamar', sirt: 0xe58a5c, karin: 0xfde1d1 },
    '🦀': { plan: 'kabuklu', alt: 'yengec', ad: 'yengeç', sirt: 0xd2461c, karin: 0xffb08a },
    '🦞': { plan: 'kabuklu', alt: 'istakoz', ad: 'ıstakoz', sirt: 0xb71c1c, karin: 0xff8a65 },
    '🐢': { plan: 'kaplumbaga', ad: 'deniz kaplumbağası', sirt: 0x4e6b2e, karin: 0xd7c49e, deri: 0x7f8f4e },
  };
  function tur(emoji) { return TURLER[emoji] || TURLER['🐟']; }

  /** Her türün kendi büyüme aşamaları (uygulamadaki 5 seviyeye karşılık). */
  var ASAMALAR = {
    balik: [['Yumurta', 'Şeffaf yumurtanın içinde küçük gözleri belirdi.'], ['Larva', 'Yumurtadan çıktı; karnındaki besin kesesiyle yaşıyor.'],
      ['Yavru', 'Yüzgeçleri gelişti, renkleri belirmeye başladı.'], ['Genç', 'Kendi başına yüzüyor, sürüye katıldı.'], ['Yetişkin', 'Tam renkleri ve güçlü yüzgeçleriyle olgun bir canlı.']],
    kopek: [['Yumurta kesesi', 'Sert bir kesenin içinde besin kesesiyle büyüyor.'], ['Embriyo', 'Kesenin içinde kıpırdıyor; yüzgeçleri şekilleniyor.'],
      ['Yavru', 'Keseden çıktı; minik ama tam bir köpek balığı.'], ['Genç', 'Güçlendi, hızla yüzüyor.'], ['Yetişkin', 'Denizin saygın bekçisi oldu.']],
    memeli: [['Anne karnında', 'Annesinin karnında kalbi atıyor; doğmaya hazırlanıyor.'], ['Yeni doğan', 'Doğdu! Annesinin yanından ayrılmıyor.'],
      ['Yavru', 'Nefes almak için yüzeye çıkmayı öğrendi.'], ['Genç', 'Sürüyle birlikte uzun yolculuklara çıkıyor.'], ['Yetişkin', 'Okyanusun bilge ve güçlü bir üyesi.']],
    kafadan: [['Yumurta salkımı', 'Annesinin koruduğu salkımda, minik gözleri görünüyor.'], ['Larva', 'Yumurtadan çıktı; suda süzülen minicik bir canlı.'],
      ['Yavru', 'Kolları uzadı, renk değiştirmeyi öğreniyor.'], ['Genç', 'Kayaların arasında avlanmayı öğrendi.'], ['Yetişkin', 'Zeki ve usta bir yüzücü.']],
    kabuklu: [['Yumurta', 'Annesinin karnının altında taşınan turuncu yumurtalar.'], ['Zoea larva', 'Dikenli, şeffaf, suda süzülen minik bir larva.'],
      ['Megalopa', 'Kıskaçları belirdi, dibe inmeye hazırlanıyor.'], ['Genç', 'Kabuğunu değiştirerek büyüyor.'], ['Yetişkin', 'Güçlü kıskaçları ve sert kabuğuyla olgun.']],
    kaplumbaga: [['Yumurta', 'Sıcak kumun altında, yuvada bekliyor.'], ['Yeni çıkmış', 'Kumdan çıktı, denize doğru koşuyor!'],
      ['Yavru', 'Yüzgeçleriyle ilk yüzüşlerini yapıyor.'], ['Genç', 'Kabuğu sertleşti, uzun yolculuklara hazır.'], ['Yetişkin', 'Okyanusların bilge gezgini.']],
  };
  function asamalar(emoji) { var t = tur(emoji); return ASAMALAR[t.alt === 'kopek' ? 'kopek' : t.plan]; }

  // ------------------------------------------------------------------ yardımcılar
  /** Geometrileri tek geometride birleştirir (renk özelliği ekleyerek). */
  function birlestir(parcalar) {
    var pos = [], nor = [], uv = [], col = [], ek = {};
    parcalar.forEach(function (p) {
      var kaynakIdx = p.geo.index;
      var g = kaynakIdx ? p.geo.toNonIndexed() : p.geo;
      var a = g.attributes, n = a.position.count;
      var c = p.renk ? (p.renk.isColor ? p.renk : renk(p.renk)) : null;
      for (var i = 0; i < n; i++) {
        pos.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i));
        nor.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i));
        uv.push(a.uv ? a.uv.getX(i) : 0, a.uv ? a.uv.getY(i) : 0);
        if (a.color && !c) col.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i));
        else col.push(c ? c.r : 1, c ? c.g : 1, c ? c.b : 1);
        var oi = kaynakIdx ? kaynakIdx.getX(i) : i;
        Object.keys(p.ek || {}).forEach(function (k) { (ek[k] = ek[k] || []).push(typeof p.ek[k] === 'function' ? p.ek[k](oi, a) : p.ek[k]); });
      }
    });
    var g2 = new T.BufferGeometry();
    g2.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g2.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g2.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g2.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    Object.keys(ek).forEach(function (k) { g2.setAttribute(k, new T.Float32BufferAttribute(ek[k], 1)); });
    return g2;
  }
  function donustur(geo, o) {
    var m = new T.Matrix4(), q = new T.Quaternion().setFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0));
    m.compose(new T.Vector3(o.x || 0, o.y || 0, o.z || 0), q, new T.Vector3(o.sx || 1, o.sy || 1, o.sz || 1));
    geo.applyMatrix4(m);
    return geo;
  }
  function kure(r, o, seg) { return donustur(new T.SphereGeometry(r, seg || 16, Math.max(8, (seg || 16) * 0.75 | 0)), o || {}); }
  /** Uçlara doğru incelen tüp (kollar, bacaklar, antenler). aS: dipten uca 0→1 */
  function incelenTup(egri, n, rs, r0, r1) {
    var noktalar = egri.getSpacedPoints(n), fr = egri.computeFrenetFrames(n, false);
    var pos = [], nor = [], uv = [], s = [], idx = [];
    for (var i = 0; i <= n; i++) {
      var t = i / n, r = r0 + (r1 - r0) * t, P = noktalar[i], N = fr.normals[i], B = fr.binormals[i];
      for (var j = 0; j <= rs; j++) {
        var v = j / rs * Math.PI * 2, cx = -Math.cos(v), cy = Math.sin(v);
        var nx = cx * N.x + cy * B.x, ny = cx * N.y + cy * B.y, nz = cx * N.z + cy * B.z;
        pos.push(P.x + r * nx, P.y + r * ny, P.z + r * nz); nor.push(nx, ny, nz); uv.push(t, j / rs); s.push(t);
      }
    }
    for (i = 0; i < n; i++) for (j = 0; j < rs; j++) {
      var a = i * (rs + 1) + j, b = a + rs + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    var g = new T.BufferGeometry();
    g.setIndex(idx);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.userData.s = s;
    return g;
  }
  /** Gövde: kuyruktan (−x) başa (+x) profil; yarıçap fonksiyonu r(t) 0..1, yükseklik/genişlik çarpanı. */
  function govdeGeo(L, yuk, gen, rf, seg) {
    var pts = [], N = 30;
    for (var i = 0; i <= N; i++) { var t = i / N; pts.push(new T.Vector2(Math.max(0.0005, rf(t) * 0.5), (t - 0.5) * L)); }
    var g = new T.LatheGeometry(pts, seg || 28);
    g.rotateZ(-Math.PI / 2);
    g.scale(1, yuk * 2, gen * 2);
    g.computeVertexNormals();
    return g;
  }
  /** Yüzgeç: verilen 2B noktalardan (x,y) şekil; dipten uca renk geçişi. */
  function yuzgecGeo(noktalar, dip, uc) {
    var sh = new T.Shape(); sh.moveTo(noktalar[0][0], noktalar[0][1]);
    for (var i = 1; i < noktalar.length; i++) sh.lineTo(noktalar[i][0], noktalar[i][1]);
    var g = new T.ShapeGeometry(sh, 4);
    var p = g.attributes.position, c = [], d0 = renk(dip), d1 = renk(uc);
    var bx = noktalar[0][0], by = noktalar[0][1], enUzak = 0.0001;
    for (i = 0; i < p.count; i++) enUzak = Math.max(enUzak, Math.hypot(p.getX(i) - bx, p.getY(i) - by));
    for (i = 0; i < p.count; i++) {
      var k = Math.hypot(p.getX(i) - bx, p.getY(i) - by) / enUzak, cc = karis(d0, d1, k);
      // ışın çizgileri
      var aci = Math.atan2(p.getY(i) - by, p.getX(i) - bx), isin = Math.abs(Math.sin(aci * 18)) > 0.86 ? 0.82 : 1;
      c.push(cc.r * isin, cc.g * isin, cc.b * isin);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    return g;
  }
  function vertexBoya(geo, f) {
    var p = geo.attributes.position, c = [];
    for (var i = 0; i < p.count; i++) { var r = f(p.getX(i), p.getY(i), p.getZ(i)); c.push(r.r, r.g, r.b); }
    geo.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    return geo;
  }

  // ------------------------------------------------------------------ hareket (ekran kartında)
  var KODLAR = {
    yanal: 'float kq = clamp((uBas - transformed.x) / uBoy, 0.0, 1.0); transformed.z += sin(uZaman * uHiz + uFaz - transformed.x * uDalga) * uGenlik * (kq * kq * 1.1 - 0.12 * (1.0 - kq));',
    dikey: 'float kq = clamp((uBas - transformed.x) / uBoy, 0.0, 1.0); transformed.y += sin(uZaman * uHiz + uFaz - transformed.x * uDalga) * uGenlik * kq * kq;',
    kol: 'float sq = aS; transformed.x += sin(uZaman * uHiz + uFaz + aKol - sq * 4.0) * sq * sq * uGenlik; transformed.z += cos(uZaman * uHiz * 0.8 + aKol * 1.7 - sq * 3.0) * sq * sq * uGenlik;',
    nabiz: 'transformed *= 1.0 + sin(uZaman * uHiz + uFaz) * uGenlik;',
  };
  function hareketli(mat, mod, ayar) {
    var u = { uFaz: { value: ayar.faz || 0 }, uHiz: { value: ayar.hiz || 6 }, uGenlik: { value: ayar.genlik || 0.05 }, uBas: { value: ayar.bas || 0.5 },
      uBoy: { value: ayar.boy || 1 }, uDalga: { value: ayar.dalga || 3 } };
    mat.userData.u = u;
    mat.onBeforeCompile = function (sh) {
      sh.uniforms.uZaman = ORTAK.uZaman;
      Object.keys(u).forEach(function (k) { sh.uniforms[k] = u[k]; });
      sh.vertexShader = 'uniform float uZaman, uFaz, uHiz, uGenlik, uBas, uBoy, uDalga;\n' + (mod === 'kol' ? 'attribute float aS; attribute float aKol;\n' : '') +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + KODLAR[mod]);
    };
    mat.customProgramCacheKey = function () { return 'canli-' + mod; };
    return mat;
  }
  function malzeme(o) {
    var m = new T.MeshStandardMaterial({ vertexColors: true, roughness: o.puruz !== undefined ? o.puruz : 0.45, metalness: o.metal || 0.05,
      transparent: o.saydam !== undefined && o.saydam < 1, opacity: o.saydam !== undefined ? o.saydam : 1, side: o.iki ? T.DoubleSide : T.FrontSide,
      depthWrite: !(o.saydam !== undefined && o.saydam < 0.95), emissive: o.isik ? renk(o.isik) : new T.Color(0), emissiveIntensity: o.isikGuc || 0.25 });
    return m;
  }
  function gozler(x, y, z, r, buyuk) {
    var g = [];
    [-1, 1].forEach(function (k) {
      g.push({ geo: kure(r, { x: x, y: y, z: z * k }, 14), renk: 0xf4f6f6 });
      g.push({ geo: kure(r * (buyuk ? 0.78 : 0.62), { x: x + r * 0.22, y: y, z: (z + r * 0.45) * k }, 12), renk: 0x0b0d10 });
      g.push({ geo: kure(r * 0.2, { x: x + r * 0.5, y: y + r * 0.35, z: (z + r * 0.85) * k }, 8), renk: 0xffffff });
    });
    return g;
  }

  // ------------------------------------------------------------------ BALIK (🐟 🐠 🐡 🦈)
  function balik(tr, asama) {
    var g = new T.Group();
    var L = tr.uzun, H = tr.yuk, W = tr.gen, kopek = tr.alt === 'kopek', balon = tr.alt === 'balon';
    var renkOran = [0, 0.12, 0.55, 0.85, 1][asama];
    var saydam = [1, 0.5, 0.82, 0.97, 1][asama];
    if (asama === 1) { H *= 0.7; W *= 0.7; }
    var rf = balon ? function (t) { return Math.pow(Math.sin(Math.PI * t), 0.5); }
      : kopek ? function (t) { return Math.pow(Math.sin(Math.PI * Math.pow(t, 1.35)), 0.85) * (t > 0.92 ? 1 - (t - 0.92) * 3 : 1); }
        : function (t) { return Math.pow(Math.sin(Math.PI * Math.pow(t, 1.1)), 0.72); };
    var govde = govdeGeo(L, H, W, rf, 32);
    var sirt = renk(tr.sirt), karin = renk(tr.karin), soluk = renk(0xe8eef0), koyu = renk(0x1d1f22), beyaz = renk(0xffffff);
    vertexBoya(govde, function (x, y, z) {
      var c = karis(karin, sirt, smooth(-0.35 * H, 0.55 * H, y));
      if (tr.desen === 'cizgi') { var yan = Math.abs(y - 0.12 * H); if (yan < 0.025) c.lerp(koyu, 0.35); if (y > 0.2 * H && Math.sin(x * 40 + z * 10) > 0.7) c.lerp(sirt.clone().multiplyScalar(0.6), 0.4); }
      if (tr.desen === 'bant') {
        [[0.28, 0.07], [0.0, 0.08], [-0.33, 0.05]].forEach(function (b) {
          var d = Math.abs(x - b[0] * L);
          if (d < b[1] * L) c.copy(beyaz); else if (d < b[1] * L + 0.022) c.copy(koyu);
        });
      }
      if (tr.desen === 'benek' && y > -0.1 * H && Math.sin(x * 26) * Math.sin(y * 24 + 1) * Math.sin(z * 22) > 0.35) c.lerp(renk(0x5b4413), 0.75);
      if (tr.desen === 'golge') { if (x > 0.17 * L && x < 0.27 * L && Math.abs(Math.sin(x * 95)) > 0.92 && Math.abs(y) < 0.5 * H) c.lerp(koyu, 0.5); }
      return karis(soluk, c, renkOran);
    });
    var hz = { bas: L / 2, boy: L, genlik: (kopek ? 0.07 : balon ? 0.06 : 0.085) * L, dalga: kopek ? 2.4 : 3.2, hiz: rnd(6, 9), faz: rnd(0, 6) };
    var gm = hareketli(malzeme({ saydam: saydam, puruz: 0.38, metal: tr.desen === 'cizgi' ? 0.25 : 0.05 }), 'yanal', hz);
    g.add(new T.Mesh(govde, gm));

    // yüzgeçler
    var yz = [], fr = renk(tr.yuzgec), fr2 = karis(soluk, fr, renkOran);
    var uc = karis(fr2, beyaz, 0.25);
    var kuyrukX = -L / 2 + 0.02;
    if (asama === 1) {
      // larva: sırttan kuyruğa uzanan tek yüzgeç zarı
      yz.push(yuzgecGeo([[0.1 * L, 0.85 * H], [-0.2 * L, 1.15 * H], [-0.5 * L, 0.6 * H], [-0.62 * L, 0], [-0.5 * L, -0.6 * H], [-0.2 * L, -1.0 * H], [0.0, -0.8 * H], [0.1 * L, 0.85 * H]], fr2, uc));
    } else if (kopek) {
      yz.push(donustur(yuzgecGeo([[0, 0.02], [-0.18 * L, 0.34 * L * 0.55], [-0.24 * L, 0.36 * L * 0.55], [-0.05 * L, 0], [-0.13 * L, -0.15 * L * 0.55], [-0.03 * L, -0.02], [0, 0.02]], fr2, uc), { x: kuyrukX + 0.04 }));
      yz.push(yuzgecGeo([[0.08 * L, 0.85 * H], [-0.02 * L, 2.7 * H], [-0.08 * L, 2.75 * H], [-0.06 * L, 0.85 * H]], fr2, uc));
      yz.push(yuzgecGeo([[-0.3 * L, 0.6 * H], [-0.34 * L, 1.2 * H], [-0.37 * L, 0.55 * H]], fr2, uc));
      [-1, 1].forEach(function (k) { yz.push(donustur(yuzgecGeo([[0, 0], [-0.08 * L, -0.02], [-0.2 * L, -0.18 * L], [-0.02 * L, -0.03]], fr2, uc), { x: 0.2 * L, y: -0.5 * H, z: k * W * 0.7, rx: k * 0.9 })); });
    } else {
      var ky = balon ? 0.55 : 1;
      yz.push(donustur(yuzgecGeo([[0.02, 0], [-0.2 * L, 0.32 * L * ky], [-0.27 * L, 0.3 * L * ky], [-0.18 * L, 0.02], [-0.27 * L, -0.3 * L * ky], [-0.2 * L, -0.32 * L * ky], [0.02, 0]], fr2, uc), { x: kuyrukX }));
      var sy = H * (balon ? 0.9 : 0.86);
      if (tr.desen === 'bant') {
        yz.push(yuzgecGeo([[0.18 * L, sy], [0.1 * L, sy + 0.45 * H], [0.02 * L, sy + 0.42 * H], [-0.02 * L, sy]], fr2, uc));
        yz.push(yuzgecGeo([[-0.04 * L, sy * 0.98], [-0.12 * L, sy + 0.55 * H], [-0.3 * L, sy + 0.3 * H], [-0.3 * L, sy * 0.6]], fr2, uc));
      } else {
        yz.push(yuzgecGeo([[0.12 * L, sy], [0.02 * L, sy + (balon ? 0.35 : 0.65) * H], [-0.12 * L, sy + (balon ? 0.3 : 0.55) * H], [-0.22 * L, sy * 0.7]], fr2, uc));
      }
      yz.push(yuzgecGeo([[-0.08 * L, -sy * 0.95], [-0.16 * L, -sy - 0.45 * H], [-0.3 * L, -sy - 0.2 * H], [-0.3 * L, -sy * 0.55]], fr2, uc));
      [-1, 1].forEach(function (k) {
        yz.push(donustur(yuzgecGeo([[0, 0], [-0.07 * L, 0.06 * L], [-0.14 * L, 0.02 * L], [-0.1 * L, -0.04 * L], [0, 0]], fr2, uc), { x: 0.22 * L, y: -0.2 * H, z: k * W * 0.95, ry: k * 0.5, rx: k * 0.3 }));
      });
    }
    var yzGeo = birlestir(yz.map(function (x) { return { geo: x }; }));
    var ym = hareketli(malzeme({ saydam: asama === 1 ? 0.45 : 0.86, iki: true, puruz: 0.5 }), 'yanal', hz);
    ym.userData.u = gm.userData.u;
    ym.onBeforeCompile = gm.onBeforeCompile;
    g.add(new T.Mesh(yzGeo, ym));

    // gözler (larvada iri), balon balığında dikenler, larvada besin kesesi
    var p = [];
    var gx = L * (kopek ? 0.36 : 0.33), gr = (asama === 1 ? 0.075 : balon ? 0.065 : 0.05) * (kopek ? 0.75 : 1);
    var tg = (gx / L) + 0.5, gz = W * rf(Math.min(0.99, tg)) * 0.9;
    p = p.concat(gozler(gx, H * 0.22, gz, gr, asama === 1));
    if (balon && asama >= 3) {
      for (var i = 0; i < 70; i++) {
        var a = rnd(0, Math.PI * 2), b = rnd(-1.1, 1.2), t2 = rnd(0.25, 0.85), rr = rf(t2) * 0.5;
        var nx = (t2 - 0.5) * L, ny = Math.sin(b) * rr * H * 2, nz = Math.cos(b) * rr * W * 2 * Math.sign(Math.cos(a));
        var yon = new T.Vector3(0, ny, nz).normalize();
        var cg = new T.ConeGeometry(0.012, 0.06, 5); cg.translate(0, 0.03, 0);
        cg.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), yon));
        cg.translate(nx, ny, nz);
        p.push({ geo: cg, renk: 0xf5e7b5 });
      }
    }
    if (asama === 1) p.push({ geo: kure(H * 0.55, { x: 0.12 * L, y: -H * 0.55, sz: 0.8 }, 16), renk: 0xffb300 });
    var dm = hareketli(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.1 }), 'yanal', hz);
    dm.userData.u = gm.userData.u; dm.onBeforeCompile = gm.onBeforeCompile;
    g.add(new T.Mesh(birlestir(p), dm));

    return { kok: g, boy: L, plan: 'balik', davranis: 'yuz', u: gm.userData.u, temelHiz: hz.hiz };
  }

  // ------------------------------------------------------------------ YUNUS / BALİNA (🐬 🐳 🐋)
  function memeli(tr, asama) {
    var g = new T.Group();
    var L = tr.uzun, K = tr.kalin * (asama === 1 ? 1.12 : 1), yunus = tr.alt === 'yunus', mavi = tr.alt === 'mavi';
    var kambur = tr.alt === 'balina';
    var rf = function (t) {
      var r = Math.pow(Math.sin(Math.PI * Math.pow(t, yunus ? 1.25 : kambur ? 0.85 : 1.05)), yunus ? 0.7 : 0.55);
      if (yunus && t > 0.86) r *= 1 - smooth(0.86, 1, t) * 0.55;
      if (t < 0.12) r *= 0.45 + t * 4.5;
      return r;
    };
    var govde = govdeGeo(L, K, K * 1.05, rf, 32);
    var sirt = renk(tr.sirt), karin = renk(tr.karin), acik = renk(0xc9d6de);
    vertexBoya(govde, function (x, y, z) {
      var c = karis(karin, sirt, smooth(-0.45 * K, 0.25 * K, y + Math.sin(x * 6) * 0.02));
      if (!yunus && y < -0.25 * K && x > -0.1 * L && x < 0.45 * L && Math.abs(Math.sin(z * 90)) > 0.7) c.lerp(sirt, 0.55); // gırtlak çizgileri
      if (yunus && Math.abs(y + 0.05 * K - Math.sin(x * 3) * 0.08 * K) < 0.06 * K && x < 0.3 * L) c.lerp(acik, 0.5);                // yan şerit
      if (kambur && y > 0.6 * K && x > 0.15 * L && Math.sin(x * 70) * Math.sin(z * 70) > 0.5) c.lerp(renk(0x1b2733), 0.6);             // baş yumruları
      if (mavi && Math.sin(x * 33 + z * 17) * Math.sin(y * 29) > 0.55) c.lerp(acik, 0.35);                                     // benekler
      if (asama === 1 && Math.abs(Math.sin(x * 40)) > 0.96) c.lerp(acik, 0.5);                                                  // yeni doğan kıvrımları
      return asama === 1 ? karis(c, acik, 0.25) : c;
    });
    var hz = { bas: L / 2, boy: L, genlik: 0.05 * L, dalga: 1.6, hiz: rnd(2.6, 3.6), faz: rnd(0, 6) };
    var gm = hareketli(malzeme({ puruz: 0.32, metal: 0.08 }), 'dikey', hz);
    g.add(new T.Mesh(govde, gm));
    var fr = sirt.clone(), yz = [];
    // kuyruk yüzgeci (yatay)
    var kuyruk = yuzgecGeo([[0, 0], [-0.08 * L, 0.2 * L], [-0.14 * L, 0.22 * L], [-0.06 * L, 0.01], [-0.14 * L, -0.22 * L], [-0.08 * L, -0.2 * L], [0, 0]], fr, karis(fr, karin, 0.2));
    kuyruk.rotateX(Math.PI / 2); kuyruk.translate(-L / 2 + 0.03, 0, 0); yz.push(kuyruk);
    if (yunus) yz.push(yuzgecGeo([[0.02 * L, K * 0.85], [-0.12 * L, K * 2.1], [-0.16 * L, K * 2.05], [-0.14 * L, K * 0.7]], fr, fr));
    else yz.push(yuzgecGeo([[-0.22 * L, K * 0.75], [-0.27 * L, K * 1.15], [-0.3 * L, K * 0.65]], fr, fr));
    [-1, 1].forEach(function (k) {
      var y2 = kambur ? yuzgecGeo([[0, 0], [-0.05 * L, 0.02], [-0.33 * L, -0.12 * L], [-0.34 * L, -0.14 * L], [-0.03 * L, -0.04]], karin, karin)
        : yuzgecGeo([[0, 0], [-0.06 * L, 0.02], [-(mavi ? 0.12 : 0.16) * L, -0.05 * L], [-0.03 * L, -0.03]], fr, karin);
      yz.push(donustur(y2, { x: 0.24 * L, y: -0.45 * K, z: k * K * 0.85, rx: k * 1.25, ry: k * 0.3 }));
    });
    var ym = hareketli(malzeme({ iki: true, puruz: 0.35 }), 'dikey', hz);
    ym.userData.u = gm.userData.u; ym.onBeforeCompile = gm.onBeforeCompile;
    g.add(new T.Mesh(birlestir(yz.map(function (x) { return { geo: x }; })), ym));
    var p = [];
    var gx = L * (yunus ? 0.3 : 0.26);
    [-1, 1].forEach(function (k) {
      p.push({ geo: kure(0.03, { x: gx, y: -0.1 * K, z: k * K * 0.82 }, 10), renk: 0x101214 });
      p.push({ geo: kure(0.009, { x: gx + 0.012, y: -0.08 * K, z: k * (K * 0.82 + 0.026) }, 6), renk: 0xffffff });
    });
    if (yunus) p.push({ geo: kure(0.06, { x: L * 0.5 - 0.02, y: -0.02, sx: 1.6, sy: 0.55, sz: 0.7 }, 10), renk: tr.sirt }); // gaga
    var dm = hareketli(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.2 }), 'dikey', hz);
    dm.userData.u = gm.userData.u; dm.onBeforeCompile = gm.onBeforeCompile;
    g.add(new T.Mesh(birlestir(p), dm));
    return { kok: g, boy: L, plan: 'memeli', davranis: 'yuz', u: gm.userData.u, temelHiz: hz.hiz, puskur: !!tr.puskur, hava: { x: L * 0.3, y: K } };
  }

  // ------------------------------------------------------------------ AHTAPOT / KALAMAR (🐙 🦑)
  function kafadan(tr, asama) {
    var g = new T.Group();
    var ahtapot = tr.alt === 'ahtapot', larva = asama === 1;
    var sirt = renk(tr.sirt), karin = renk(tr.karin), soluk = renk(0xf2ece6);
    var oran = [0, 0.15, 0.6, 0.9, 1][asama];
    var saydam = larva ? 0.5 : asama === 2 ? 0.85 : 1;
    var parcalar = [], kollar = [];
    var hz = { hiz: rnd(1.6, 2.4), faz: rnd(0, 6), genlik: ahtapot ? 0.09 : 0.05 };
    if (ahtapot) {
      var bas = kure(0.26, { y: 0.32, sx: 1, sy: larva ? 0.95 : 1.25, sz: 1, rz: 0.25 }, 24);
      vertexBoya(bas, function (x, y, z) {
        var c = karis(karin, sirt, smooth(0.1, 0.5, y + x * 0.5));
        if (Math.sin(x * 40) * Math.sin(y * 37) * Math.sin(z * 41) > 0.45) c.multiplyScalar(0.8);
        return karis(soluk, c, oran);
      });
      parcalar.push({ geo: bas });
      parcalar = parcalar.concat(gozler(0.12, 0.16, 0.19, larva ? 0.06 : 0.045, larva));
      var kolSay = 8, kolBoy = larva ? 0.25 : 0.62;
      for (var i = 0; i < kolSay; i++) {
        var a = (i / kolSay) * Math.PI * 2 + 0.2;
        var dx = Math.cos(a), dz = Math.sin(a);
        var egri = new T.CatmullRomCurve3([
          new T.Vector3(dx * 0.08, 0.08, dz * 0.08), new T.Vector3(dx * 0.2, -0.02, dz * 0.2),
          new T.Vector3(dx * 0.32 * kolBoy / 0.62, -0.14, dz * 0.32 * kolBoy / 0.62), new T.Vector3(dx * 0.5 * kolBoy / 0.62, -0.22, dz * 0.5 * kolBoy / 0.62),
          new T.Vector3(dx * 0.62 * kolBoy / 0.62, -0.16 + rnd(-0.05, 0.08), dz * 0.62 * kolBoy / 0.62)]);
        var kg = incelenTup(egri, 22, 8, larva ? 0.025 : 0.055, 0.006);
        vertexBoya(kg, function (x, y, z) { return karis(soluk, karis(sirt, karin, 0.25 + 0.4 * Math.max(0, -y * 3)), oran); });
        kollar.push({ geo: kg, ek: { aS: (function (s) { return function (j) { return s[j]; }; })(kg.userData.s), aKol: i * 0.9 } });
      }
    } else {
      // kalamar: başı +x yönünde; manto −x'e doğru uzar, ucunda yüzgeçler
      var LM = larva ? 0.35 : 0.75;
      var manto = govdeGeo(LM, 0.1 * (larva ? 1.2 : 1), 0.1 * (larva ? 1.2 : 1), function (t) { return Math.pow(Math.min(1, t * 1.15), 0.6) * (t > 0.92 ? 0.8 : 1); }, 24);
      manto.translate(-LM / 2 + 0.02, 0, 0);
      vertexBoya(manto, function (x, y, z) {
        var c = karis(karin, sirt, smooth(-0.05, 0.08, y));
        if (Math.sin(x * 55) * Math.sin(z * 47 + y * 30) > 0.5) c.lerp(renk(0xa8442a), 0.45);
        return karis(soluk, c, oran);
      });
      parcalar.push({ geo: manto });
      if (!larva) {
        var yg = yuzgecGeo([[0, 0], [-0.1, 0.14], [-0.22, 0.02], [-0.22, -0.02], [-0.1, -0.14], [0, 0]], tr.sirt, tr.karin);
        yg.rotateX(Math.PI / 2); yg.translate(-LM + 0.2, 0, 0);
        parcalar.push({ geo: yg });
      }
      parcalar = parcalar.concat(gozler(0.05, 0.03, 0.075, larva ? 0.05 : 0.04, larva));
      for (i = 0; i < 10; i++) {
        var a2 = (i / 8) * Math.PI * 2, uzun = i >= 8, boy = (uzun ? 0.75 : 0.32) * (larva ? 0.4 : 1);
        var oy = i >= 8 ? (i === 8 ? 0.02 : -0.02) : Math.cos(a2) * 0.035, oz = i >= 8 ? (i === 8 ? 0.02 : -0.02) : Math.sin(a2) * 0.035;
        var e2 = new T.CatmullRomCurve3([new T.Vector3(0.08, oy, oz), new T.Vector3(0.08 + boy * 0.4, oy * 1.6, oz * 1.6),
          new T.Vector3(0.08 + boy * 0.75, oy * 2.2, oz * 2.2), new T.Vector3(0.08 + boy, oy * 2.6 + (uzun ? 0.02 : 0), oz * 2.6)]);
        var g2 = incelenTup(e2, 16, 6, uzun ? 0.012 : 0.022, 0.004);
        vertexBoya(g2, function () { return karis(soluk, karin, oran); });
        kollar.push({ geo: g2, ek: { aS: (function (s) { return function (j) { return s[j]; }; })(g2.userData.s), aKol: i * 0.8 } });
      }
    }
    var gm = hareketli(malzeme({ saydam: saydam, puruz: 0.35 }), 'nabiz', { hiz: hz.hiz * 1.6, faz: hz.faz, genlik: 0.035 });
    g.add(new T.Mesh(birlestir(parcalar), gm));
    var km = hareketli(malzeme({ saydam: saydam, puruz: 0.4 }), 'kol', { hiz: hz.hiz, faz: hz.faz, genlik: hz.genlik });
    g.add(new T.Mesh(birlestir(kollar), km));
    if (ahtapot) g.rotation.y = 0;
    return { kok: g, boy: ahtapot ? 0.9 : 1.1, plan: 'kafadan', davranis: ahtapot && asama >= 2 ? 'dip-suzul' : 'suzul', u: gm.userData.u, ahtapot: ahtapot };
  }

  // ------------------------------------------------------------------ YENGEÇ / ISTAKOZ (🦀 🦞)
  function kabuklu(tr, asama) {
    var g = new T.Group();
    var yengec = tr.alt === 'yengec', sirt = renk(tr.sirt), karin = renk(tr.karin), soluk = renk(0xf3ede4);
    var oran = [0, 0.2, 0.6, 0.9, 1][asama];
    var p = [], bacaklar = [];
    if (asama === 1) {
      // zoea larvası: şeffaf, sırtında ve önünde uzun diken, iri gözler
      p.push({ geo: kure(0.12, { sy: 0.9 }, 16), renk: karis(soluk, sirt, 0.25) });
      var d1 = new T.ConeGeometry(0.02, 0.3, 6); d1.translate(0, 0.25, 0); p.push({ geo: d1, renk: karis(soluk, sirt, 0.3) });
      var d2 = new T.ConeGeometry(0.018, 0.25, 6); d2.rotateZ(-Math.PI / 2); d2.translate(0.22, -0.02, 0); p.push({ geo: d2, renk: karis(soluk, sirt, 0.3) });
      var kq = new T.CylinderGeometry(0.012, 0.006, 0.28, 6); kq.rotateZ(1.2); kq.translate(-0.16, -0.12, 0); p.push({ geo: kq, renk: soluk });
      p = p.concat(gozler(0.08, 0.02, 0.08, 0.05, true));
      var m1 = malzeme({ saydam: 0.55, puruz: 0.3 });
      g.add(new T.Mesh(birlestir(p), m1));
      return { kok: g, boy: 0.5, plan: 'kabuklu', davranis: 'suzul', u: null };
    }
    if (yengec) {
      var kab = kure(0.3, { sx: 1, sy: 0.42, sz: 1.35 }, 28);
      vertexBoya(kab, function (x, y, z) {
        var c = karis(karin, sirt, smooth(-0.05, 0.08, y));
        if (y > 0.05 && Math.sin(x * 30) * Math.sin(z * 26) > 0.6) c.lerp(renk(0x8e2a0e), 0.35);
        return karis(soluk, c, oran);
      });
      p.push({ geo: kab });
      [-1, 1].forEach(function (k) {
        var sap = new T.CylinderGeometry(0.012, 0.014, 0.1, 6); sap.translate(0.24, 0.15, k * 0.08); p.push({ geo: sap, renk: sirt });
        p.push({ geo: kure(0.03, { x: 0.24, y: 0.2, z: k * 0.08 }, 10), renk: 0x111111 });
      });
    } else {
      var kafa = kure(0.17, { x: 0.18, sx: 1.6, sy: 0.85, sz: 0.85 }, 22);
      vertexBoya(kafa, function (x, y) { return karis(soluk, karis(karin, sirt, smooth(-0.05, 0.08, y)), oran); });
      p.push({ geo: kafa });
      for (var s = 0; s < 6; s++) {
        var seg = kure(0.13 - s * 0.012, { x: -0.1 - s * 0.085, y: 0.01 * s, sx: 0.75, sy: 0.7, sz: 1 }, 14);
        vertexBoya(seg, function (x, y) { return karis(soluk, karis(karin, sirt, smooth(-0.05, 0.05, y)), oran); });
        p.push({ geo: seg });
      }
      var yel = yuzgecGeo([[0, 0], [-0.12, 0.1], [-0.16, 0.04], [-0.17, 0], [-0.16, -0.04], [-0.12, -0.1], [0, 0]], tr.sirt, tr.karin);
      yel.rotateX(Math.PI / 2); yel.translate(-0.58, 0.05, 0); p.push({ geo: yel });
      [-1, 1].forEach(function (k) {
        var e3 = new T.CatmullRomCurve3([new T.Vector3(0.42, 0.04, k * 0.04), new T.Vector3(0.62, 0.12, k * 0.12), new T.Vector3(0.75, 0.05, k * 0.3), new T.Vector3(0.7, -0.05, k * 0.55)]);
        var an = incelenTup(e3, 20, 5, 0.01, 0.003); vertexBoya(an, function () { return sirt; }); p.push({ geo: an });
        p.push({ geo: kure(0.025, { x: 0.42, y: 0.08, z: k * 0.07 }, 10), renk: 0x111111 });
      });
    }
    var gm = malzeme({ saydam: asama === 2 ? 0.85 : 1, puruz: 0.35, metal: 0.1 });
    g.add(new T.Mesh(birlestir(p), gm));
    // kıskaçlar (açılıp kapanır)
    var kiskaclar = [];
    [-1, 1].forEach(function (k) {
      var kol = new T.Group();
      var c = karis(soluk, sirt, oran);
      var kb = new T.Mesh(birlestir([{ geo: kure(0.09, { x: 0.1, sx: 1.6, sy: 0.75, sz: 0.85 }, 14), renk: c },
        { geo: donustur(new T.CylinderGeometry(0.025, 0.03, 0.18, 8), { x: 0.0, rz: Math.PI / 2 }), renk: c }]), gm);
      kol.add(kb);
      var parmak = new T.Group(); parmak.position.set(0.2, 0.02, 0);
      parmak.add(new T.Mesh(birlestir([{ geo: donustur(new T.ConeGeometry(0.03, 0.16, 8), { x: 0.07, rz: -Math.PI / 2 }), renk: c }]), gm));
      kol.add(parmak);
      var sabit = new T.Mesh(birlestir([{ geo: donustur(new T.ConeGeometry(0.03, 0.15, 8), { x: 0.27, y: -0.04, rz: -Math.PI / 2 }), renk: c }]), gm);
      kol.add(sabit);
      kol.position.set(yengec ? 0.3 : 0.45, yengec ? 0.0 : 0.02, k * (yengec ? 0.32 : 0.14));
      kol.rotation.y = -k * (yengec ? 0.55 : 0.2);
      g.add(kol);
      kiskaclar.push(parmak);
    });
    // yürüme bacakları
    for (var i = 0; i < 8; i++) {
      var k2 = i < 4 ? -1 : 1, sira = i % 4;
      var bacak = new T.Group();
      var cb = karis(soluk, sirt, oran);
      var ust = donustur(new T.CylinderGeometry(0.018, 0.02, 0.22, 6), { y: 0.11 });
      var alt = new T.CylinderGeometry(0.008, 0.017, 0.26, 6); alt.translate(0, 0.13, 0); alt.rotateX(k2 * 0.85); alt.translate(0, 0.22, 0);
      var bm = new T.Mesh(birlestir([{ geo: ust, renk: cb }, { geo: alt, renk: cb }]), gm);
      bacak.add(bm);
      bacak.rotation.x = k2 * 1.75; bacak.rotation.z = (yengec ? 0.35 : 0.2) - sira * 0.25;
      var bx = yengec ? 0.15 - sira * 0.11 : 0.22 - sira * 0.08;
      bacak.position.set(bx, -0.03, k2 * (yengec ? 0.32 : 0.1));
      bacak.userData = { k: k2, sira: sira, temel: bacak.rotation.x };
      g.add(bacak);
      bacaklar.push(bacak);
    }
    var faz = rnd(0, 6);
    return {
      kok: g, boy: yengec ? 0.75 : 1.1, plan: 'kabuklu', davranis: 'yuru', u: null,
      guncelle: function (t, dt, hiz) {
        var h = hiz || 0;
        bacaklar.forEach(function (b) { b.rotation.x = b.userData.temel + Math.sin(t * 9 * Math.min(1, h + 0.15) + b.userData.sira * 1.6 + (b.userData.k > 0 ? Math.PI : 0)) * 0.22 * Math.min(1, h * 3 + 0.2); });
        kiskaclar.forEach(function (p2, j) { p2.rotation.z = 0.15 + Math.max(0, Math.sin(t * 1.3 + faz + j)) * 0.45; });
      },
    };
  }

  // ------------------------------------------------------------------ KAPLUMBAĞA (🐢)
  function kaplumbaga(tr, asama) {
    var g = new T.Group();
    var sirt = renk(tr.sirt), karin = renk(tr.karin), deri = renk(tr.deri), koyu = renk(0x2f3d1c);
    var yavru = asama <= 2;
    var p = [];
    var kab = kure(0.42, { sx: 1.15, sy: 0.42, sz: 0.95 }, 32);
    vertexBoya(kab, function (x, y, z) {
      if (y < 0.02) return karin;
      // altıgen pullar
      var u = x * 9, v = z * 9, q = Math.sin(u) + Math.sin(u * 0.5 + v * 0.866) + Math.sin(-u * 0.5 + v * 0.866);
      var c = karis(sirt, renk(0x8a6d3b), smooth(-0.4, 1.4, q) * 0.6);
      if (Math.abs(q) < 0.2) c.lerp(koyu, 0.6);
      return yavru ? karis(c, renk(0x3e3a2c), 0.55) : c;
    });
    p.push({ geo: kab });
    var bas = kure(0.12, { x: 0.52, y: 0.03, sx: 1.4, sy: 0.9, sz: 0.95 }, 18);
    vertexBoya(bas, function (x, y, z) { var c = deri.clone(); if (Math.sin(x * 60) * Math.sin(z * 60) > 0.6) c.lerp(koyu, 0.4); return c; });
    p.push({ geo: bas });
    [-1, 1].forEach(function (k) {
      p.push({ geo: kure(0.028, { x: 0.6, y: 0.06, z: k * 0.08 }, 10), renk: 0x111111 });
      p.push({ geo: kure(0.008, { x: 0.61, y: 0.075, z: k * 0.1 }, 6), renk: 0xffffff });
    });
    p.push({ geo: donustur(new T.ConeGeometry(0.04, 0.12, 8), { x: -0.5, rz: Math.PI / 2 }), renk: tr.deri });
    var gm = malzeme({ puruz: 0.45, metal: 0.05 });
    g.add(new T.Mesh(birlestir(p), gm));
    var yuzgecler = [];
    [[0.22, 1, 0.42, 1], [0.22, -1, 0.42, 1], [-0.28, 1, 0.22, 0], [-0.28, -1, 0.22, 0]].forEach(function (f) {
      var piv = new T.Group();
      var sh = yuzgecGeo([[0, 0.03], [f[2] * 0.4, 0.06], [f[2], 0.0], [f[2] * 0.45, -0.07], [0, -0.03], [0, 0.03]], tr.deri, karis(deri, karin, 0.3));
      sh.rotateX(Math.PI / 2);
      if (f[1] < 0) sh.scale(1, 1, -1);
      sh.rotateY(f[1] * (f[3] ? 1.1 : 2.2));
      piv.add(new T.Mesh(sh, malzeme({ iki: true, puruz: 0.5 })));
      piv.position.set(f[0], -0.03, f[1] * 0.3);
      piv.userData = { k: f[1], on: f[3] };
      g.add(piv);
      yuzgecler.push(piv);
    });
    var faz = rnd(0, 6);
    return {
      kok: g, boy: 1.1, plan: 'kaplumbaga', davranis: asama === 1 ? 'yuru' : 'suzul', u: null,
      guncelle: function (t, dt, hiz) {
        var hzz = 1.6 + (hiz || 0) * 2;
        yuzgecler.forEach(function (y) {
          y.rotation.x = y.userData.k * Math.sin(t * hzz + faz + (y.userData.on ? 0 : 1.2)) * (y.userData.on ? 0.55 : 0.25);
          y.rotation.y = y.userData.on ? Math.cos(t * hzz + faz) * 0.25 * y.userData.k : 0;
        });
      },
    };
  }

  // ------------------------------------------------------------------ YUMURTA / BAŞLANGIÇ (aşama 0)
  function baslangic(tr, emoji) {
    var g = new T.Group();
    var plan = tr.plan, faz = rnd(0, 6), kabuk = null, ic = null, nabiz = null;
    var embriyoRenk = karis(renk(0xf5f5f0), renk(tr.sirt), 0.25);
    function embriyo(r) {
      var e = new T.Group();
      var tg = new T.TorusGeometry(r * 0.5, r * 0.13, 10, 28, Math.PI * 1.55);
      var m = new T.Mesh(birlestir([{ geo: tg, renk: embriyoRenk }].concat(gozler(r * 0.42, r * 0.22, 0.05 * r, r * 0.11, true).map(function (x) { x.geo.scale(1, 1, 1); return x; }))),
        new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, transparent: true, opacity: 0.9 }));
      e.add(m);
      return e;
    }
    var camsi = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.28, depthWrite: false, clearcoat: 1 });
    if (plan === 'balik' && tr.alt !== 'kopek') {
      kabuk = new T.Mesh(new T.SphereGeometry(0.22, 28, 20), camsi); g.add(kabuk);
      ic = embriyo(0.3); g.add(ic);
      g.add(new T.Mesh(new T.SphereGeometry(0.05, 12, 10), new T.MeshStandardMaterial({ color: renk(0xffc107), roughness: 0.1, transparent: true, opacity: 0.85 })).translateY(-0.08).translateX(0.05));
      return { kok: g, boy: 0.5, plan: plan, davranis: 'yumurta', guncelle: function (t) { ic.rotation.z = Math.sin(t * 0.8 + faz) * 0.25 + (Math.sin(t * 5 + faz) > 0.97 ? 0.3 : 0); } };
    }
    if (tr.alt === 'kopek') {
      var kese = new T.Mesh(kure(0.2, { sx: 1.7, sy: 0.45, sz: 0.85 }, 24), new T.MeshStandardMaterial({ color: renk(0x4a3418), roughness: 0.3, transparent: true, opacity: 0.6, depthWrite: false }));
      g.add(kese);
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (c) {
        var e4 = new T.CatmullRomCurve3([new T.Vector3(c[0] * 0.32, 0, c[1] * 0.12), new T.Vector3(c[0] * 0.45, 0.06, c[1] * 0.2), new T.Vector3(c[0] * 0.5, 0.14, c[1] * 0.1), new T.Vector3(c[0] * 0.44, 0.2, c[1] * 0.05)]);
        g.add(new T.Mesh(incelenTup(e4, 14, 5, 0.014, 0.004), new T.MeshStandardMaterial({ color: renk(0x3a2810), roughness: 0.5 })));
      });
      ic = embriyo(0.26); ic.scale.set(1.4, 0.7, 0.5); g.add(ic);
      g.add(new T.Mesh(new T.SphereGeometry(0.06, 12, 10), new T.MeshStandardMaterial({ color: renk(0xffb300), roughness: 0.2 })).translateX(0.1));
      return { kok: g, boy: 0.8, plan: plan, davranis: 'yumurta', guncelle: function (t) { ic.rotation.z = Math.sin(t * 1.2 + faz) * 0.15; } };
    }
    if (plan === 'memeli') {
      kabuk = new T.Mesh(new T.SphereGeometry(0.3, 28, 20), new T.MeshPhysicalMaterial({ color: renk(0xffc0cb), roughness: 0.1, transparent: true, opacity: 0.32, depthWrite: false, emissive: renk(0xff8fa3), emissiveIntensity: 0.25 }));
      g.add(kabuk);
      ic = embriyo(0.42); g.add(ic);
      nabiz = new T.Mesh(new T.SphereGeometry(0.035, 12, 10), new T.MeshBasicMaterial({ color: renk(0xff2d55) }));
      nabiz.position.set(0.02, -0.02, 0.03); g.add(nabiz);
      return { kok: g, boy: 0.7, plan: plan, davranis: 'suzul', guncelle: function (t) {
        var k = 1 + Math.pow(Math.max(0, Math.sin(t * 7.5)), 8) * 0.6; nabiz.scale.setScalar(k);
        kabuk.scale.setScalar(1 + Math.sin(t * 1.2 + faz) * 0.02); ic.rotation.z = Math.sin(t * 0.6 + faz) * 0.2;
      } };
    }
    if (plan === 'kafadan') {
      var dal = new T.Mesh(incelenTup(new T.CatmullRomCurve3([new T.Vector3(0, 0.35, 0), new T.Vector3(0.02, 0.1, 0), new T.Vector3(-0.02, -0.15, 0)]), 10, 5, 0.012, 0.008),
        new T.MeshStandardMaterial({ color: renk(0xe8dcc8) }));
      g.add(dal);
      for (var i = 0; i < 16; i++) {
        var yu = new T.Group();
        var aci = i * 2.4, yuk = 0.3 - i * 0.03;
        yu.add(new T.Mesh(kure(0.045, { sy: 1.7 }, 12), camsi));
        yu.add(new T.Mesh(new T.SphereGeometry(0.01, 6, 5), new T.MeshBasicMaterial({ color: 0x222222 })).translateY(-0.02).translateX(0.015));
        yu.position.set(Math.cos(aci) * 0.07, yuk, Math.sin(aci) * 0.07);
        yu.rotation.z = Math.cos(aci) * 0.6; yu.rotation.x = Math.sin(aci) * 0.6;
        g.add(yu);
      }
      return { kok: g, boy: 0.5, plan: plan, davranis: 'yumurta', guncelle: function (t) { g.rotation.z = Math.sin(t * 0.7 + faz) * 0.08; } };
    }
    if (plan === 'kabuklu') {
      var tane = [];
      for (var j = 0; j < 40; j++) {
        var v = new T.Vector3(rnd(-1, 1), rnd(-0.6, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(0, 0.16));
        tane.push({ geo: kure(0.035, { x: v.x, y: v.y * 0.7, z: v.z }, 8), renk: 0xff8f00 });
      }
      g.add(new T.Mesh(birlestir(tane), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, transparent: true, opacity: 0.9 })));
      return { kok: g, boy: 0.45, plan: plan, davranis: 'yumurta', guncelle: function (t) { g.scale.setScalar(1 + Math.sin(t * 1.5 + faz) * 0.015); } };
    }
    // kaplumbağa yumurtası (kumda)
    var yum = new T.Mesh(kure(0.14, { sy: 0.92 }, 22), new T.MeshStandardMaterial({ color: renk(0xf6f1e4), roughness: 0.85 }));
    g.add(yum);
    var yum2 = yum.clone(); yum2.position.set(0.2, -0.04, 0.08); g.add(yum2);
    var yum3 = yum.clone(); yum3.position.set(0.06, -0.05, -0.2); g.add(yum3);
    return { kok: g, boy: 0.5, plan: plan, davranis: 'yumurta', guncelle: function (t) { yum.rotation.z = Math.sin(t * 6 + faz) > 0.95 ? 0.12 : 0; } };
  }

  // ------------------------------------------------------------------ dışa açık
  var onbellek = {};
  /** emoji + aşama (0-4) → canlı. Ölçek aşamaya göre büyür. */
  function yap(emoji, asama) {
    asama = Math.max(0, Math.min(4, asama | 0));
    var tr = tur(emoji), c;
    if (asama === 0) c = baslangic(tr, emoji);
    else if (tr.plan === 'balik') c = balik(tr, asama);
    else if (tr.plan === 'memeli') c = memeli(tr, asama);
    else if (tr.plan === 'kafadan') c = kafadan(tr, asama);
    else if (tr.plan === 'kabuklu') c = kabuklu(tr, asama);
    else c = kaplumbaga(tr, asama);
    var olcek = [1, 0.42, 0.6, 0.8, 1][asama] * (tr.plan === 'memeli' && asama > 0 ? 1.1 : 1);
    c.kok.scale.multiplyScalar(olcek);
    c.olcek = olcek; c.asama = asama; c.emoji = emoji; c.tur = tr;
    c.kok.traverse(function (n) { if (n.isMesh) { n.castShadow = false; n.receiveShadow = false; } });
    /** Yüzme hızı (0..1+): kuyruk vuruşu hızlanır. */
    c.hizAyarla = function (h) { if (c.u) c.u.uHiz.value = (c.temelHiz || 6) * (0.6 + h * 0.9); };
    return c;
  }
  /** Canlıyı kendi en uzun yatay boyu hedef uzunluk olacak şekilde ölçekler; kutuyu döndürür. */
  function boyaGetir(c, hedef) {
    c.kok.updateMatrixWorld(true);
    var k = new T.Box3().setFromObject(c.kok), b = k.getSize(new T.Vector3());
    var uz = Math.max(b.x, b.z, b.y * 0.9, 0.05);
    c.kok.scale.multiplyScalar(hedef / uz);
    c.kok.updateMatrixWorld(true);
    return new T.Box3().setFromObject(c.kok);
  }
  function yokEt(kok) {
    kok.traverse(function (n) {
      if (n.geometry) n.geometry.dispose();
      if (n.material) (Array.isArray(n.material) ? n.material : [n.material]).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); });
    });
  }

  // ------------------------------------------------------------------ BÜYÜME GRAFİĞİ (vitrin)
  /** Yumuşak zemin gölgesi için dairesel geçiş. */
  function golgeDoku() {
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(10,60,80,.35)'); g.addColorStop(1, 'rgba(10,60,80,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }
  /**
   * Kişinin canlısının 5 büyüme aşamasını yükselen basamaklar üzerinde gösterir.
   * Geçilen aşamalar renkli, şimdiki aşama halkalı ve hareketli, gelecek aşamalar silik.
   * Bir aşamaya dokununca kamera ona yaklaşır (o.sec(i) çağrılır); boşluğa dokununca hepsini gösterir.
   */
  function vitrin(kap, o) {
    var w = kap.clientWidth || 360, h = kap.clientHeight || 280;
    var renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    cizici(renderer);
    kap.appendChild(renderer.domElement);
    var el = renderer.domElement;
    el.style.display = 'block'; el.style.touchAction = 'pan-y';
    var sahne = new T.Scene();
    var kam = new T.PerspectiveCamera(38, w / h, 0.1, 100);
    sahne.add(new T.HemisphereLight(0xe8f8ff, 0x6f8f9a, 0.85));
    var gunes = new T.DirectionalLight(0xffffff, 1.05); gunes.position.set(3, 7, 6); sahne.add(gunes);
    var arka = new T.DirectionalLight(0xa8ddff, 0.55); arka.position.set(-5, 3, -5); sahne.add(arka);
    var adlar = asamalar(o.emoji), simdi = Math.max(0, Math.min(4, o.asama | 0));
    var noktalar = [], kaideler = [], canlilar = [], etiketler = [];
    var BOY = [0.7, 0.85, 1.1, 1.35, 1.6];
    var zemin = new T.Mesh(new T.PlaneGeometry(12, 6), new T.MeshBasicMaterial({ map: golgeDoku(), transparent: true, depthWrite: false }));
    zemin.rotation.x = -Math.PI / 2; zemin.position.set(0, -1, -0.4); sahne.add(zemin);
    for (var i = 0; i < 5; i++) {
      var px = -3.4 + i * 1.7, t2 = (i - 2) / 2, pz = -(1 - t2 * t2) * 0.8, yuk = 0.3 + i * 0.55;
      var gecti = i <= simdi;
      var kaide = new T.Mesh(new T.CylinderGeometry(0.58, 0.66, yuk, 48), new T.MeshStandardMaterial({ color: renk(gecti ? (i === simdi ? 0xe3f7ea : 0xf3f8fa) : 0xcfdbe0), roughness: 0.55, transparent: !gecti, opacity: gecti ? 1 : 0.6 }));
      kaide.position.set(px, yuk / 2 - 1, pz); sahne.add(kaide); kaideler.push(kaide);
      var ust = yuk - 1;
      if (i === simdi) {
        var halka = new T.Mesh(new T.TorusGeometry(0.62, 0.04, 10, 56), new T.MeshBasicMaterial({ color: renk(0x2ecc71) }));
        halka.rotation.x = Math.PI / 2; halka.position.set(px, ust + 0.01, pz); sahne.add(halka); kaide.userData.halka = halka;
      }
      var c = yap(o.emoji, i);
      var kutu = boyaGetir(c, BOY[i]);
      c.ust = kutu.max.y;
      var havada = c.davranis !== 'yumurta' && c.davranis !== 'yuru' && c.davranis !== 'dip-suzul';
      c.taban = ust - kutu.min.y + (havada ? 0.32 : 0.02);
      c.kok.position.set(px, c.taban, pz);
      c.kok.rotation.y = c.davranis === 'yuru' && c.tur.plan === 'kabuklu' ? -0.5 : -0.35;
      // gelecek aşamalar silik; dokununca belirginleşir
      c.malzemeler = [];
      if (!gecti) c.kok.traverse(function (n) { if (n.isMesh) { (Array.isArray(n.material) ? n.material : [n.material]).forEach(function (m) { m.userData.tam = m.opacity; m.transparent = true; m.opacity = Math.min(m.opacity, 0.2); m.depthWrite = false; c.malzemeler.push(m); }); } });
      sahne.add(c.kok); canlilar.push(c);
      noktalar.push(new T.Vector3(px, ust + 0.03, pz + 0.7));
      // HTML etiketi (her boyutta net okunur)
      var et = document.createElement('div');
      et.className = 'vitrin-etiket' + (i === simdi ? ' simdi' : i < simdi ? ' gecti' : '');
      et.innerHTML = '<b></b><small></small>';
      et.firstChild.textContent = adlar[i][0];
      et.lastChild.textContent = i === simdi ? 'Şu an burada' : i < simdi ? '✓ Geçti' : (i - simdi) + ' aşama sonra';
      et.addEventListener('click', (function (j) { return function () { odakla(j); }; })(i));
      kap.appendChild(et); etiketler.push(et);
    }
    // büyüme eğrisi: geçilen kısım yeşil ve parlak, kalan kısım silik
    var egri = new T.CatmullRomCurve3(noktalar);
    var u = simdi / 4;
    function parca(a, b) { var p = []; for (var k = 0; k <= 30; k++) p.push(egri.getPointAt(a + (b - a) * k / 30)); return new T.CatmullRomCurve3(p); }
    var yesil = null, yesilSay = 0;
    if (u > 0) {
      var tg = new T.TubeGeometry(parca(0, u), 90, 0.045, 10, false);
      yesil = new T.Mesh(tg, new T.MeshStandardMaterial({ color: renk(0x2ecc71), emissive: renk(0x1b7a44), emissiveIntensity: 0.6, roughness: 0.3 }));
      yesilSay = tg.index.count; tg.setDrawRange(0, 0);
      sahne.add(yesil);
    }
    if (u < 1) sahne.add(new T.Mesh(new T.TubeGeometry(parca(u, 1), 60, 0.03, 8, false), new T.MeshStandardMaterial({ color: renk(0x9fb3bb), transparent: true, opacity: 0.55 })));
    var isaret = new T.Mesh(new T.SphereGeometry(0.1, 16, 12), new T.MeshBasicMaterial({ color: renk(0xffffff) }));
    isaret.position.copy(noktalar[simdi]); sahne.add(isaret);
    var isaretHale = new T.Mesh(new T.SphereGeometry(0.16, 16, 12), new T.MeshBasicMaterial({ color: renk(0x2ecc71), transparent: true, opacity: 0.35, depthWrite: false }));
    isaretHale.position.copy(noktalar[simdi]); sahne.add(isaretHale);
    // kabarcıklar
    var kab = [], kabMat = new T.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0, clearcoat: 1, depthWrite: false });
    for (var b = 0; b < 24; b++) { var kk = new T.Mesh(new T.SphereGeometry(rnd(0.025, 0.07), 10, 8), kabMat); kk.position.set(rnd(-5.5, 5.5), rnd(-1, 3.5), rnd(-3, 1)); kk.userData.h = rnd(0.25, 0.6); sahne.add(kk); kab.push(kk); }

    var odak = -1, calis = true, cer = 0, saat = new T.Clock(), giris = 0;
    var kamPos = new T.Vector3(), kamBak = new T.Vector3(0, 0.4, -0.4), hedefPos = new T.Vector3(), hedefBak = new T.Vector3();
    function genelKonum() {
      var a = kam.aspect, tv = Math.tan(kam.fov * Math.PI / 360);
      var d = Math.max(7, 4.35 / (tv * a), 2.75 / tv);
      hedefPos.set(0, 2.3 + d * 0.1, d); hedefBak.set(0, 0.85, -0.4);
    }
    function odakla(i) {
      odak = odak === i ? -1 : i;
      etiketler.forEach(function (e, j) { e.classList.toggle('odak', j === odak); });
      if (o.sec) o.sec(odak < 0 ? simdi : odak, odak >= 0);
    }
    genelKonum(); kamPos.copy(hedefPos).add(new T.Vector3(-2.5, 1.5, 2)); kam.position.copy(kamPos); kam.lookAt(kamBak);
    var isinci = new T.Raycaster(), fare = new T.Vector2(), bas = null;
    el.addEventListener('pointerdown', function (e) { bas = { x: e.clientX, y: e.clientY }; });
    el.addEventListener('pointerup', function (e) {
      if (!bas || Math.abs(e.clientX - bas.x) + Math.abs(e.clientY - bas.y) > 8) { bas = null; return; }
      bas = null;
      var r = el.getBoundingClientRect();
      fare.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      isinci.setFromCamera(fare, kam);
      var hedefler = [];
      canlilar.forEach(function (c, j) { c.kok.traverse(function (n) { if (n.isMesh) { n.userData.i = j; hedefler.push(n); } }); });
      kaideler.forEach(function (k, j) { k.userData.i = j; hedefler.push(k); });
      var v = isinci.intersectObjects(hedefler, false)[0];
      if (v) odakla(v.object.userData.i); else if (odak >= 0) odakla(odak);
    });
    function boyut() { var w2 = kap.clientWidth, h2 = kap.clientHeight; if (!w2 || !h2) return; renderer.setSize(w2, h2); kam.aspect = w2 / h2; kam.updateProjectionMatrix(); }
    var gozlem = window.ResizeObserver ? new ResizeObserver(boyut) : null; if (gozlem) gozlem.observe(kap);
    var ekran = new T.Vector3();
    function dongu() {
      if (!calis) return;
      cer = requestAnimationFrame(dongu);
      if (document.hidden || !kap.isConnected || kap.offsetParent === null) return;
      var dt = Math.min(saat.getDelta(), 0.05), t = saat.elapsedTime;
      zaman((performance.now() / 1000) % 3600);
      giris = Math.min(1, giris + dt / 1.6);
      if (yesil) yesil.geometry.setDrawRange(0, Math.floor(yesilSay * smooth(0, 1, giris) / 3) * 3);
      canlilar.forEach(function (c, i) {
        var hareket = i <= simdi ? 1 : 0.3;
        if (c.guncelle) c.guncelle(t, dt, i === odak || i === simdi ? 0.5 : 0.2);
        if (c.hizAyarla) c.hizAyarla(i === simdi || i === odak ? 0.8 : 0.35);
        c.kok.position.y = c.taban + Math.sin(t * 1.3 + i) * 0.04 * hareket;
        if (i === odak && c.asama > 0) c.kok.rotation.y += dt * 0.5;
        if (c.malzemeler.length) { var hd = i === odak ? 0.8 : 0.2; c.malzemeler.forEach(function (m) { m.opacity += (Math.min(m.userData.tam, hd) - m.opacity) * Math.min(1, dt * 3); }); }
        else if (i === simdi && c.davranis !== 'yumurta') c.kok.rotation.y = -0.35 + Math.sin(t * 0.6) * 0.5;
      });
      if (odak >= 0) {
        var n = noktalar[odak], kc = canlilar[odak];
        var d = kam.aspect < 1 ? 6.2 : 5;
        hedefPos.set(n.x + 0.7, kc.taban + 1.3, n.z + d); hedefBak.set(n.x, kc.taban + 0.15, n.z - 0.6);
      } else genelKonum();
      var k = Math.min(1, dt * 2.2);
      kamPos.lerp(hedefPos, k); kamBak.lerp(hedefBak, k);
      kam.position.copy(kamPos); kam.position.x += Math.sin(t * 0.25) * 0.25; kam.lookAt(kamBak);
      var nabiz = 1 + Math.sin(t * 3.5) * 0.25;
      isaretHale.scale.setScalar(nabiz); isaretHale.material.opacity = 0.45 - (nabiz - 1) * 0.8;
      kaideler.forEach(function (kd) { if (kd.userData.halka) kd.userData.halka.scale.setScalar(1 + Math.sin(t * 3) * 0.035); });
      kab.forEach(function (kk) { kk.position.y += kk.userData.h * dt; if (kk.position.y > 3.8) kk.position.y = -1; });
      renderer.render(sahne, kam);
      // etiketler: her canlının üstünde
      var gw = kap.clientWidth, gh = kap.clientHeight;
      etiketler.forEach(function (e, i) {
        var c = canlilar[i];
        ekran.set(noktalar[i].x, c.kok.position.y + c.ust + 0.3, noktalar[i].z - 0.7).project(kam);
        var gor = ekran.z < 1 && Math.abs(ekran.x) < 1.15;
        e.style.display = gor ? '' : 'none';
        e.style.transform = 'translate(' + ((ekran.x + 1) / 2 * gw).toFixed(1) + 'px,' + ((1 - ekran.y) / 2 * gh).toFixed(1) + 'px) translate(-50%,-100%)';
      });
    }
    dongu();
    return {
      sec: function (i) { if (i !== odak) odakla(i); },
      yokEt: function () {
        calis = false; cancelAnimationFrame(cer); if (gozlem) gozlem.disconnect();
        sahne.traverse(function (n) { if (n.geometry) n.geometry.dispose(); if (n.material) { if (n.material.map) n.material.map.dispose(); n.material.dispose(); } });
        renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {}
        if (el.parentNode) el.parentNode.removeChild(el);
        etiketler.forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); });
      },
    };
  }

  return { yap: yap, boyaGetir: boyaGetir, zaman: zaman, yokEt: yokEt, vitrin: vitrin, asamalar: asamalar, tur: tur, TURLER: TURLER, renk: renk, srgb: srgb, cizici: cizici };
})();
