/*
 * 3 boyutlu akvaryum (Three.js). Balıklar kişinin kendi balıkları (emoji), çeşitli akvaryum temaları,
 * besleme (yem düşer, balıklar yer, kalpler çıkar) ve balığa dokununca adı.
 * Kullanım: Akvaryum3B.olustur(kap, { baliklar:[{emoji, ad, durum, id}], tema:'mercan', mutluluk:0..4, tikla(b) })
 *           → { besle(), yokEt() }
 */
var Akvaryum3B = (function () {
  'use strict';

  var TEMALAR = [
    { k: 'okyanus', ad: '🌊 Okyanus', not: 'Herkes için, ferah mavi', su: ['#2f8fd8', '#062a4f'], zemin: 0xe0c98f, sis: 0x0a3c66, isik: 0xcfeaff, dekor: okyanus },
    { k: 'mercan', ad: '🪸 Mercan Resifi', not: 'Rengârenk ve canlı', su: ['#58d8ea', '#0a6c8f'], zemin: 0xf2deb0, sis: 0x147e98, isik: 0xffffff, dekor: mercan },
    { k: 'nehir', ad: '🌿 Tatlı Su', not: 'Doğal ve sakin', su: ['#6cbf7c', '#123a22'], zemin: 0x6f6250, sis: 0x1d4a2c, isik: 0xeaffd8, dekor: nehir },
    { k: 'hazine', ad: '🏴‍☠️ Hazine Avı', not: 'Maceracı çocuklara', su: ['#2c7fb8', '#08253f'], zemin: 0xd9c28a, sis: 0x0d3557, isik: 0xfff2c8, dekor: hazine },
    { k: 'gece', ad: '🌙 Gece Denizi', not: 'Huzurlu bir akşam', su: ['#1d2c5e', '#02040e'], zemin: 0x2a2d3a, sis: 0x070b1c, isik: 0x8fb4ff, dekor: gece, parilti: true },
    { k: 'koi', ad: '🏯 Japon Bahçesi', not: 'Sakin, büyüklerimize', su: ['#79bba7', '#163f3a'], zemin: 0x868b74, sis: 0x24564d, isik: 0xfff6e0, dekor: koi },
    { k: 'kutup', ad: '🧊 Kutup', not: 'Serin ve eğlenceli', su: ['#c4f1ff', '#3a7fa8'], zemin: 0xf4fbff, sis: 0x8cc8e6, isik: 0xffffff, dekor: kutup },
    { k: 'bahar', ad: '🌸 Bahar', not: 'Neşeli ve pastel', su: ['#ffc8e2', '#9d7fd6'], zemin: 0xfff0f6, sis: 0xd9a6dc, isik: 0xffffff, dekor: bahar },
  ];
  function tema(k) { return TEMALAR.filter(function (t) { return t.k === k || t.ad === k; })[0] || TEMALAR[1]; }

  function destek() {
    try {
      var c = document.createElement('canvas');
      return !!(window.THREE && window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) { return false; }
  }

  // ------------------------------------------------------------------ yardımcılar
  var dokuOnbellek = {};
  function emojiDoku(e) {
    if (dokuOnbellek[e]) return dokuOnbellek[e];
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var x = c.getContext('2d');
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '100px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
    x.fillText(e, 64, 70);
    var t = new THREE.CanvasTexture(c);
    return (dokuOnbellek[e] = t);
  }
  function parlamaDoku() {
    if (dokuOnbellek._p) return dokuOnbellek._p;
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var x = c.getContext('2d');
    var g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return (dokuOnbellek._p = new THREE.CanvasTexture(c));
  }
  function arkaPlan(ust, alt) {
    var c = document.createElement('canvas'); c.width = 4; c.height = 256;
    var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, ust); g.addColorStop(1, alt);
    x.fillStyle = g; x.fillRect(0, 0, 4, 256);
    return new THREE.CanvasTexture(c);
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // Dekor parçaları (basit şekillerden)
  function mat(renk, o) { return new THREE.MeshLambertMaterial(Object.assign({ color: renk }, o || {})); }
  function kaya(s, x, z, b, renk) {
    var m = new THREE.Mesh(new THREE.DodecahedronGeometry(b, 0), mat(renk || 0x8a8f96, { flatShading: true }));
    m.position.set(x, s.zeminY + b * 0.45, z); m.scale.y = 0.65; m.rotation.y = rnd(0, 3);
    s.sahne.add(m); return m;
  }
  function bitki(s, x, z, yuk, renk, kalin) {
    var g = new THREE.Group();
    var n = Math.max(3, Math.round(yuk / 0.35));
    var parcalar = [];
    for (var i = 0; i < n; i++) {
      var p = new THREE.Mesh(new THREE.CylinderGeometry((kalin || 0.06) * 0.7, kalin || 0.06, yuk / n, 5), mat(renk));
      p.position.y = (yuk / n) / 2;
      var kol = new THREE.Group(); kol.add(p);
      if (parcalar.length) { kol.position.y = yuk / n; parcalar[parcalar.length - 1].add(kol); } else g.add(kol);
      parcalar.push(kol);
    }
    g.position.set(x, s.zeminY, z);
    s.sahne.add(g);
    s.sallanan.push({ parcalar: parcalar, faz: rnd(0, 6), guc: rnd(0.08, 0.16) });
    return g;
  }
  function kure(s, x, y, z, r, renk, o) {
    var m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat(renk, o));
    m.position.set(x, y, z); s.sahne.add(m); return m;
  }
  function kutu(s, x, y, z, w, h, d, renk, o) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(renk, o));
    m.position.set(x, y, z); s.sahne.add(m); return m;
  }
  function silindir(s, x, y, z, r, h, renk) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), mat(renk));
    m.position.set(x, y, z); s.sahne.add(m); return m;
  }
  function mercanDali(s, x, z, renk, boy) {
    var g = new THREE.Group();
    var m = mat(renk);
    var gov = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, boy, 6), m); gov.position.y = boy / 2; g.add(gov);
    for (var i = 0; i < 4; i++) {
      var d = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, boy * 0.6, 6), m);
      d.position.set(Math.cos(i * 1.6) * 0.12, boy * (0.45 + i * 0.12), Math.sin(i * 1.6) * 0.12);
      d.rotation.z = Math.cos(i * 1.6) * 0.7; d.rotation.x = Math.sin(i * 1.6) * 0.7;
      g.add(d);
      var u = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), m);
      u.position.set(d.position.x + Math.cos(i * 1.6) * boy * 0.22, d.position.y + boy * 0.24, d.position.z + Math.sin(i * 1.6) * boy * 0.22);
      g.add(u);
    }
    g.position.set(x, s.zeminY, z);
    s.sahne.add(g); return g;
  }
  function anemon(s, x, z, renk) {
    var g = new THREE.Group();
    for (var i = 0; i < 14; i++) {
      var t = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.45, 5), mat(renk));
      var a = i / 14 * Math.PI * 2;
      t.position.set(Math.cos(a) * 0.1, 0.22, Math.sin(a) * 0.1);
      t.rotation.z = Math.cos(a) * 0.5; t.rotation.x = -Math.sin(a) * 0.5;
      g.add(t);
    }
    g.position.set(x, s.zeminY, z); s.sahne.add(g); return g;
  }
  function huzmeler(s, renk, adet) {
    for (var i = 0; i < adet; i++) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(rnd(0.5, 1.2), s.H * 2.2),
        new THREE.MeshBasicMaterial({ color: renk, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.position.set(rnd(-s.W / 2, s.W / 2), s.H * 0.4, rnd(-s.D / 2, s.D / 3));
      m.rotation.z = rnd(-0.35, -0.15); m.rotation.y = rnd(-0.4, 0.4);
      s.sahne.add(m); s.huzme.push({ m: m, faz: rnd(0, 6) });
    }
  }
  function noktalar(s, adet, renk, boyut, dusme) {
    var g = new THREE.BufferGeometry();
    var p = new Float32Array(adet * 3);
    for (var i = 0; i < adet; i++) { p[i * 3] = rnd(-s.W / 2, s.W / 2); p[i * 3 + 1] = rnd(s.zeminY, s.H / 2); p[i * 3 + 2] = rnd(-s.D / 2, s.D / 2); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    var m = new THREE.Points(g, new THREE.PointsMaterial({ color: renk, size: boyut, map: parlamaDoku(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.sahne.add(m); s.parcacik.push({ m: m, dusme: dusme }); return m;
  }
  function emojiSprite(s, e, x, y, z, b) {
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiDoku(e), transparent: true }));
    sp.position.set(x, y, z); sp.scale.set(b, b, 1); s.sahne.add(sp); return sp;
  }

  // ------------------------------------------------------------------ temalar
  function okyanus(s) {
    for (var i = 0; i < 7; i++) kaya(s, rnd(-4.5, 4.5), rnd(-2.2, 1.5), rnd(0.25, 0.6), 0x7d8790);
    for (var j = 0; j < 12; j++) bitki(s, rnd(-4.8, 4.8), rnd(-2.3, 0), rnd(1.2, 3.2), j % 2 ? 0x2e7d32 : 0x6d8b3a);
    emojiSprite(s, '⭐', 2.6, s.zeminY + 0.25, 1.2, 0.5);
    emojiSprite(s, '🐚', -3.2, s.zeminY + 0.22, 1.4, 0.45);
    huzmeler(s, 0xffffff, 6);
  }
  function mercan(s) {
    var renk = [0xff6f91, 0xff9f43, 0xa66cff, 0xffd93d, 0xff4d6d, 0x00c2a8];
    for (var i = 0; i < 14; i++) mercanDali(s, rnd(-4.6, 4.6), rnd(-2.3, 0.8), renk[i % renk.length], rnd(0.6, 1.5));
    for (var j = 0; j < 6; j++) anemon(s, rnd(-4.5, 4.5), rnd(-2, 1.2), j % 2 ? 0xff7eb6 : 0x7ee8fa);
    for (var k = 0; k < 6; k++) kaya(s, rnd(-4.5, 4.5), rnd(-2.2, 1.5), rnd(0.2, 0.5), 0xc9b79c);
    emojiSprite(s, '⭐', -1.8, s.zeminY + 0.25, 1.6, 0.45);
    huzmeler(s, 0xffffff, 5);
  }
  function nehir(s) {
    for (var i = 0; i < 26; i++) kure(s, rnd(-4.8, 4.8), s.zeminY + 0.08, rnd(-2.4, 2.2), rnd(0.08, 0.2), [0x8d8d8d, 0x6b6b6b, 0xa1887f][i % 3]);
    for (var j = 0; j < 22; j++) bitki(s, rnd(-4.8, 4.8), rnd(-2.4, 0.4), rnd(1.5, 4.2), [0x2e7d32, 0x43a047, 0x558b2f][j % 3], 0.05);
    var odun = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 3.4, 8), mat(0x6d4c41));
    odun.rotation.z = Math.PI / 2 - 0.15; odun.rotation.y = 0.4; odun.position.set(0.6, s.zeminY + 0.25, 0.4); s.sahne.add(odun);
    huzmeler(s, 0xeaffd8, 4);
  }
  function hazine(s) {
    // sandık
    kutu(s, 1.8, s.zeminY + 0.3, 0.8, 1.1, 0.6, 0.7, 0x8d5524);
    var kapak = kutu(s, 1.8, s.zeminY + 0.72, 0.55, 1.1, 0.12, 0.7, 0x6d3f1a);
    kapak.rotation.x = -0.7;
    for (var i = 0; i < 9; i++) kure(s, 1.8 + rnd(-0.35, 0.35), s.zeminY + 0.62, 0.8 + rnd(-0.2, 0.2), 0.09, 0xffd54f, { emissive: 0x664400 });
    // batık gemi parçaları
    var g = new THREE.Group();
    for (var j = 0; j < 6; j++) { var t = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 0.3), mat(0x5d4037)); t.position.set(0, j * 0.2, j * 0.05); t.rotation.z = 0.25; g.add(t); }
    var direk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8), mat(0x4e342e)); direk.position.set(0.3, 1.6, 0); direk.rotation.z = -0.45; g.add(direk);
    g.position.set(-2.6, s.zeminY + 0.1, -1.4); s.sahne.add(g);
    for (var k = 0; k < 5; k++) kaya(s, rnd(-4.5, 4.5), rnd(-2.2, 1.5), rnd(0.2, 0.45), 0x7d8790);
    for (var m = 0; m < 6; m++) bitki(s, rnd(-4.8, 4.8), rnd(-2.3, 0), rnd(1, 2.6), 0x2e7d32);
    emojiSprite(s, '💎', 2.9, s.zeminY + 0.25, 1.4, 0.4);
    huzmeler(s, 0xfff2c8, 5);
  }
  function gece(s) {
    for (var i = 0; i < 6; i++) kaya(s, rnd(-4.5, 4.5), rnd(-2.2, 1.5), rnd(0.25, 0.55), 0x3b4252);
    for (var j = 0; j < 10; j++) bitki(s, rnd(-4.8, 4.8), rnd(-2.3, 0), rnd(1.2, 3), 0x1b5e5a);
    noktalar(s, 160, 0x7ff6ff, 0.12, 0);
    emojiSprite(s, '🌙', 3.4, s.H / 2 - 0.4, -2.2, 0.8);
    huzmeler(s, 0x8fb4ff, 3);
  }
  function koi(s) {
    for (var i = 0; i < 8; i++) kaya(s, rnd(-4.5, 4.5), rnd(-2.2, 1.6), rnd(0.25, 0.6), 0x9e9e8f);
    // nilüfer yaprakları ve çiçekleri (su yüzünde)
    for (var j = 0; j < 7; j++) {
      var x = rnd(-4.3, 4.3), z = rnd(-2, 1.5);
      var y = new THREE.Mesh(new THREE.CircleGeometry(rnd(0.35, 0.55), 18, 0.3, Math.PI * 1.8), mat(0x4caf50, { side: THREE.DoubleSide }));
      y.rotation.x = -Math.PI / 2; y.position.set(x, s.H / 2 - 0.05, z); s.sahne.add(y);
      if (j % 2) kure(s, x + 0.1, s.H / 2 + 0.05, z, 0.12, 0xf8bbd0);
    }
    // tori kapısı
    silindir(s, -2.2, s.zeminY + 1, -1.6, 0.08, 2, 0xd32f2f);
    silindir(s, -0.8, s.zeminY + 1, -1.6, 0.08, 2, 0xd32f2f);
    kutu(s, -1.5, s.zeminY + 2.05, -1.6, 2.1, 0.14, 0.18, 0xd32f2f);
    kutu(s, -1.5, s.zeminY + 1.7, -1.6, 1.6, 0.1, 0.12, 0xd32f2f);
    // bambu
    for (var k = 0; k < 4; k++) bitki(s, 3.6 + k * 0.25, -2 + k * 0.15, rnd(3, 4.5), 0x7cb342, 0.07);
  }
  function kutup(s) {
    for (var i = 0; i < 6; i++) {
      var b = kutu(s, rnd(-4.2, 4.2), s.zeminY + 0.3, rnd(-2, 1.4), rnd(0.6, 1.3), rnd(0.4, 1), rnd(0.5, 1), 0xd9f5ff, { transparent: true, opacity: 0.85 });
      b.rotation.y = rnd(0, 3);
    }
    noktalar(s, 120, 0xffffff, 0.1, 0.25);
    emojiSprite(s, '🐧', -3.4, s.zeminY + 0.55, 1.2, 0.9);
    emojiSprite(s, '⛄', 3.5, s.zeminY + 0.6, -1.2, 1);
    huzmeler(s, 0xffffff, 4);
  }
  function bahar(s) {
    var renk = [0xff80ab, 0xffd54f, 0xce93d8, 0x80deea, 0xffab91];
    for (var i = 0; i < 16; i++) {
      var x = rnd(-4.6, 4.6), z = rnd(-2.2, 1.2), h = rnd(0.6, 1.6);
      silindir(s, x, s.zeminY + h / 2, z, 0.03, h, 0x66bb6a);
      var r = renk[i % renk.length];
      for (var p = 0; p < 5; p++) kure(s, x + Math.cos(p * 1.256) * 0.13, s.zeminY + h, z + Math.sin(p * 1.256) * 0.13, 0.09, r);
      kure(s, x, s.zeminY + h, z, 0.07, 0xfff59d);
    }
    for (var j = 0; j < 6; j++) bitki(s, rnd(-4.8, 4.8), rnd(-2.3, 0), rnd(1, 2.4), 0x81c784);
    emojiSprite(s, '🦋', 2.8, 1.6, -1, 0.5);
    emojiSprite(s, '🌈', -2.5, s.H / 2 - 0.6, -2.3, 1.4);
  }

  // ------------------------------------------------------------------ akvaryum
  function olustur(kap, o) {
    o = o || {};
    var T = tema(o.tema);
    var genis = kap.clientWidth || 360, yuk = kap.clientHeight || 240;
    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(genis, yuk);
    kap.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'pan-y';

    var s = { W: 10, H: 5.6, D: 5, sallanan: [], huzme: [], parcacik: [] };
    s.zeminY = -s.H / 2;
    s.sahne = new THREE.Scene();
    s.sahne.background = arkaPlan(T.su[0], T.su[1]);
    s.sahne.fog = new THREE.Fog(T.sis, 9, 24);
    var kamera = new THREE.PerspectiveCamera(48, genis / yuk, 0.1, 100);
    s.sahne.add(new THREE.AmbientLight(0xffffff, 0.65));
    var gunes = new THREE.DirectionalLight(T.isik, 0.85); gunes.position.set(2, 8, 5); s.sahne.add(gunes);

    // zemin ve cam
    var zemin = new THREE.Mesh(new THREE.PlaneGeometry(s.W, s.D, 16, 8), mat(T.zemin));
    var zp = zemin.geometry.attributes.position;
    for (var zi = 0; zi < zp.count; zi++) zp.setZ(zi, Math.sin(zp.getX(zi) * 1.3) * 0.05 + Math.cos(zp.getY(zi) * 2.1) * 0.04);
    zemin.geometry.computeVertexNormals();
    zemin.rotation.x = -Math.PI / 2; zemin.position.y = s.zeminY; s.sahne.add(zemin);
    var cam = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s.W, s.H, s.D)),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
    s.sahne.add(cam);
    // akvaryumun durduğu dolap
    var kumKat = new THREE.Mesh(new THREE.BoxGeometry(s.W, 0.2, s.D), mat(T.zemin));
    kumKat.position.y = s.zeminY - 0.1; s.sahne.add(kumKat);
    var dolap = new THREE.Mesh(new THREE.BoxGeometry(s.W + 0.5, 0.75, s.D + 0.5), mat(0x4a3426));
    dolap.position.y = s.zeminY - 0.2 - 0.375; s.sahne.add(dolap);
    var kenar = new THREE.Mesh(new THREE.BoxGeometry(s.W + 0.7, 0.08, s.D + 0.7), mat(0x2e2018));
    kenar.position.y = s.zeminY - 0.24; s.sahne.add(kenar);
    var yuzey = new THREE.Mesh(new THREE.PlaneGeometry(s.W, s.D), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false }));
    yuzey.rotation.x = -Math.PI / 2; yuzey.position.y = s.H / 2; s.sahne.add(yuzey);
    T.dekor(s);

    // kabarcıklar
    var kabarcik = [];
    var kabMat = new THREE.SpriteMaterial({ map: parlamaDoku(), transparent: true, opacity: 0.55, depthWrite: false });
    for (var ki = 0; ki < 26; ki++) {
      var k = new THREE.Sprite(kabMat); var b = rnd(0.06, 0.16);
      k.scale.set(b, b, 1); k.position.set(rnd(-4.5, 4.5), rnd(s.zeminY, s.H / 2), rnd(-2, 2));
      k.userData.h = rnd(0.4, 0.9); s.sahne.add(k); kabarcik.push(k);
    }

    // balıklar
    var mutluluk = typeof o.mutluluk === 'number' ? o.mutluluk : 2;
    var HIZLAR = [0.35, 0.55, 0.85, 1.1, 1.35], HIZ = HIZLAR[mutluluk];
    var listesi = (o.baliklar && o.baliklar.length) ? o.baliklar : [{ emoji: '🐟', ad: 'Misafir balık', bos: true }, { emoji: '🐠', ad: 'Misafir balık', bos: true }];
    var baliklar = listesi.slice(0, 40).map(function (b, i) {
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiDoku(b.yumurta ? '🥚' : (b.emoji || '🐟')), transparent: true }));
      var boy = 1.25 * (b.boy || 1) * rnd(0.9, 1.1);
      sp.scale.set(boy, boy, 1);
      var altSinir = mutluluk <= 1 ? s.zeminY + 0.5 : s.zeminY + 0.8;
      sp.position.set(rnd(-4, 4), rnd(altSinir, s.H / 2 - 0.8), rnd(-1.8, 1.8));
      sp.userData = { b: b, boy: boy, hizK: rnd(0.7, 1.2), hedef: new THREE.Vector3(), yon: 1, sicra: 0, faz: rnd(0, 6), yumurta: !!b.yumurta };
      if (b.yumurta) { boy = 0.55; sp.userData.boy = boy; sp.scale.set(boy, boy, 1); sp.position.set(rnd(-4, 4), s.zeminY + 0.32, rnd(-1.6, 1.8)); }
      if (T.parilti) {
        var hale = new THREE.Sprite(new THREE.SpriteMaterial({ map: parlamaDoku(), color: 0x7ff6ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
        hale.scale.set(2.2, 2.2, 1); sp.add(hale);
      }
      s.sahne.add(sp);
      yeniHedef(sp);
      return sp;
    });
    function yeniHedef(f) {
      var alt = mutluluk <= 1 ? s.zeminY + 0.45 : s.zeminY + 0.7;
      var ust = mutluluk <= 1 ? 0.3 : s.H / 2 - 0.6;
      f.userData.hedef.set(rnd(-s.W / 2 + 0.7, s.W / 2 - 0.7), rnd(alt, ust), rnd(-s.D / 2 + 0.6, s.D / 2 - 0.6));
      // sevecen balıklar ara sıra öne, size doğru yüzer
      if (mutluluk >= 4 && Math.random() < 0.25) f.userData.hedef.z = s.D / 2 - 0.4;
    }

    // yem ve kalpler
    var yemler = [], efektler = [];
    var yemGeo = new THREE.SphereGeometry(0.07, 8, 6), yemMat = mat(0xb5651d, { emissive: 0x3a1a00 });
    function efekt(e, konum, omur, boy) {
      var sp = emojiSprite(s, e, konum.x, konum.y + 0.5, konum.z, boy || 0.45);
      efektler.push({ sp: sp, omur: omur || 1.6, yas: 0 });
    }
    function besle(az) {
      var adet = az ? Math.min(6, baliklar.length + 2) : Math.min(48, Math.max(10, baliklar.length * 4));
      for (var i = 0; i < adet; i++) {
        var y = new THREE.Mesh(yemGeo, yemMat);
        y.position.set(rnd(-3.8, 3.8), s.H / 2 - 0.05, rnd(-1.6, 1.6));
        y.userData.hiz = rnd(0.25, 0.45);
        s.sahne.add(y); yemler.push(y);
      }
    }

    // kamera: sürükleyerek çevir
    var aci = 0, egim = 0.12, hedefAci = 0, hedefEgim = 0.12, bosta = 0;
    var surukle = null;
    var el = renderer.domElement;
    function basla(e) { surukle = { x: e.clientX, y: e.clientY, a: hedefAci, g: hedefEgim, hareket: 0 }; }
    function hareket(e) {
      if (!surukle) return;
      var dx = e.clientX - surukle.x, dy = e.clientY - surukle.y;
      surukle.hareket = Math.max(surukle.hareket, Math.abs(dx) + Math.abs(dy));
      hedefAci = Math.max(-0.75, Math.min(0.75, surukle.a - dx / 260));
      if (Math.abs(dy) > Math.abs(dx)) hedefEgim = Math.max(-0.1, Math.min(0.55, surukle.g + dy / 400));
      bosta = 0;
    }
    function bitir(e) {
      if (surukle && surukle.hareket < 8) dokun(e);
      surukle = null;
    }
    el.addEventListener('pointerdown', basla);
    window.addEventListener('pointermove', hareket);
    window.addEventListener('pointerup', bitir);

    // balığa dokununca: zıplar, kalp, adı
    var isinci = new THREE.Raycaster(), fare = new THREE.Vector2();
    var etiket = document.createElement('div');
    etiket.className = 'akv-etiket'; etiket.hidden = true; kap.appendChild(etiket);
    var etiketBalik = null, etiketSure = 0;
    function dokun(e) {
      var r = el.getBoundingClientRect();
      fare.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      fare.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      isinci.setFromCamera(fare, kamera);
      var vur = isinci.intersectObjects(baliklar, false)[0];
      if (!vur) return;
      var f = vur.object;
      f.userData.sicra = 1;
      efekt(mutluluk >= 2 ? '💖' : '🥺', f.position, 1.4, 0.5);
      etiketBalik = f; etiketSure = 2.4;
      etiket.textContent = (f.userData.b.durum ? f.userData.b.durum + ' ' : '') + (f.userData.b.ad || 'Balık') + (f.userData.yumurta ? ' · 🥚 ilk eğitimle çıkacak' : '');
      etiket.hidden = false;
      if (o.tikla && !f.userData.b.bos) o.tikla(f.userData.b);
    }

    var saat = new THREE.Clock(), calisiyor = true, cerceve = 0, gozlem = null;
    var gecici = new THREE.Vector3();
    function dongu() {
      if (!calisiyor) return;
      cerceve = requestAnimationFrame(dongu);
      if (document.hidden || !kap.isConnected || kap.offsetParent === null) return;
      var dt = Math.min(saat.getDelta(), 0.05), t = saat.elapsedTime;

      // kamera
      bosta += dt;
      if (!surukle && bosta > 4) hedefAci = Math.sin(t * 0.12) * 0.35;
      aci += (hedefAci - aci) * Math.min(1, dt * 3);
      egim += (hedefEgim - egim) * Math.min(1, dt * 3);
      kamera.position.set(Math.sin(aci) * R, Math.sin(egim) * R * 0.6 + 0.3, Math.cos(aci) * R);
      kamera.lookAt(0, -0.45, 0);

      // bitkiler sallanır, ışık huzmeleri kayar
      s.sallanan.forEach(function (b) { b.parcalar.forEach(function (p, i) { p.rotation.z = Math.sin(t * 0.9 + b.faz + i * 0.4) * b.guc; }); });
      s.huzme.forEach(function (h) { h.m.material.opacity = 0.05 + Math.sin(t * 0.5 + h.faz) * 0.03; });
      s.parcacik.forEach(function (p) {
        var a = p.m.geometry.attributes.position;
        for (var i = 0; i < a.count; i++) {
          var y = a.getY(i) - (p.dusme ? p.dusme * dt : -0.05 * dt);
          if (y < s.zeminY) y = s.H / 2; if (y > s.H / 2) y = s.zeminY;
          a.setY(i, y);
        }
        a.needsUpdate = true;
      });
      kabarcik.forEach(function (k) {
        k.position.y += k.userData.h * dt; k.position.x += Math.sin(t * 2 + k.userData.h * 10) * 0.003;
        if (k.position.y > s.H / 2) { k.position.y = s.zeminY; k.position.x = rnd(-4.5, 4.5); }
      });

      // yemler düşer
      for (var yi = yemler.length - 1; yi >= 0; yi--) {
        var ym = yemler[yi];
        if (ym.position.y > s.zeminY + 0.08) ym.position.y -= ym.userData.hiz * dt;
        ym.userData.yas = (ym.userData.yas || 0) + dt;
        if (ym.userData.yas > 25) { s.sahne.remove(ym); yemler.splice(yi, 1); }
      }

      // balıklar
      baliklar.forEach(function (f) {
        var u = f.userData, hedef = u.hedef;
        if (u.yumurta) {                                     // yumurtalar kumda durur, hafifçe sallanır
          f.material.rotation = Math.sin(t * 1.6 + u.faz) * 0.18;
          var sk = u.boy * (1 + (u.sicra > 0 ? Math.sin(u.sicra * Math.PI) * 0.3 : 0));
          if (u.sicra > 0) u.sicra = Math.max(0, u.sicra - dt * 1.5);
          f.scale.set(sk, sk, 1);
          return;
        }
        if (yemler.length) {
          var en = null, enD = 1e9;
          yemler.forEach(function (y) { var d = y.position.distanceToSquared(f.position); if (d < enD) { enD = d; en = y; } });
          hedef = en.position;
          if (enD < 0.16) {
            s.sahne.remove(en); yemler.splice(yemler.indexOf(en), 1);
            if (Math.random() < 0.5) efekt(Math.random() < 0.5 ? '❤️' : '😋', f.position, 1.3, 0.4);
            u.sicra = 0.6;
          }
        }
        gecici.copy(hedef).sub(f.position);
        var mesafe = gecici.length();
        if (!yemler.length && mesafe < 0.3) yeniHedef(f);
        var hiz = u.hizK * HIZ * (yemler.length ? 2.2 : 1);
        gecici.normalize().multiplyScalar(Math.min(hiz * dt, mesafe));
        f.position.add(gecici);
        f.position.y += Math.sin(t * 2 + u.faz) * 0.002;
        if (Math.abs(gecici.x) > 0.001) u.yon = gecici.x > 0 ? -1 : 1;   // emoji balıklar sola bakar
        var sicra = u.sicra > 0 ? Math.sin(u.sicra * Math.PI) * 0.35 : 0;
        if (u.sicra > 0) u.sicra = Math.max(0, u.sicra - dt * 1.5);
        var b = u.boy * (1 + sicra);
        f.scale.x += (b * u.yon - f.scale.x) * Math.min(1, dt * 6);
        f.scale.y = b;
        // çok mutlu balıklardan ara sıra kalp, çok aç balıklardan yem isteği
        if (mutluluk >= 4 && Math.random() < dt * 0.05) efekt('💕', f.position, 1.6, 0.35);
        if (mutluluk === 0 && Math.random() < dt * 0.04) efekt('🍤', f.position, 1.6, 0.4);
      });

      // efektler yükselip kaybolur
      for (var ei = efektler.length - 1; ei >= 0; ei--) {
        var ef = efektler[ei];
        ef.yas += dt; ef.sp.position.y += dt * 0.6;
        ef.sp.material.opacity = Math.max(0, 1 - ef.yas / ef.omur);
        if (ef.yas >= ef.omur) { s.sahne.remove(ef.sp); ef.sp.material.dispose(); efektler.splice(ei, 1); }
      }

      // balık adı etiketi
      if (etiketBalik && etiketSure > 0) {
        etiketSure -= dt;
        gecici.copy(etiketBalik.position); gecici.y += 0.7; gecici.project(kamera);
        etiket.style.left = ((gecici.x + 1) / 2 * kap.clientWidth) + 'px';
        etiket.style.top = ((1 - gecici.y) / 2 * kap.clientHeight) + 'px';
        if (etiketSure <= 0) etiket.hidden = true;
      }
      renderer.render(s.sahne, kamera);
    }
    function boyutla() {
      var w = kap.clientWidth, h = kap.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h); kamera.aspect = w / h; kamera.updateProjectionMatrix();
      uzaklik();
    }
    /** Akvaryum kutuya tam sığsın (dik ekranda yanlar biraz taşabilir). */
    var R = 12;
    function uzaklik() {
      var tv = Math.tan(kamera.fov * Math.PI / 360), th = tv * kamera.aspect;
      var gen = kamera.aspect < 1 ? s.W / 2 * 0.82 : s.W / 2 + 0.25;
      R = Math.max(gen / th, (s.H / 2 + 0.75) / tv) + s.D / 2;
      s.sahne.fog.near = R - 2; s.sahne.fog.far = R + 16;
    }
    uzaklik();
    if (window.ResizeObserver) { gozlem = new ResizeObserver(boyutla); gozlem.observe(kap); }
    dongu();

    return {
      besle: besle,
      mutluluk: function (m) {
        if (m === mutluluk || !(m >= 0 && m <= 4)) return;
        var once = mutluluk;
        mutluluk = m; HIZ = HIZLAR[m];
        if (m > once) baliklar.forEach(function (f, i) { if (i < 8) efekt(m >= 3 ? '💕' : '😊', f.position, 1.6, 0.4); });
        baliklar.forEach(yeniHedef);
      },
      yokEt: function () {
        calisiyor = false;
        cancelAnimationFrame(cerceve);
        if (gozlem) gozlem.disconnect();
        window.removeEventListener('pointermove', hareket);
        window.removeEventListener('pointerup', bitir);
        s.sahne.traverse(function (n) {
          if (n.geometry) n.geometry.dispose();
          if (n.material && !n.material.map) n.material.dispose();
        });
        renderer.dispose();
        try { renderer.forceContextLoss(); } catch (e) {}
        if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
        if (etiket.parentNode) etiket.parentNode.removeChild(etiket);
      },
    };
  }

  return { olustur: olustur, destek: destek, TEMALAR: TEMALAR, tema: tema };
})();
