/*
 * 3 boyutlu akvaryum (Three.js). Balıklar kişinin kendi balıkları: Canlilar3B yüklüyse her biri kendi türünün
 * gerçek 3B modeli ve büyüme aşamasıyla (yumurta → yetişkin) canlı canlı yüzer; değilse emoji olarak görünür.
 * Dalgalanan su yüzeyi, kumda ışık desenleri (kostik), ışık huzmeleri, temalar, besleme ve dokununca adı.
 * Kullanım: Akvaryum3B.olustur(kap, { baliklar:[{emoji, ad, durum, asama:0..4}], tema:'mercan', mutluluk:0..4, tikla(b) })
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
  /** Canlilar3B yüklenince renkler doğrusal hesaplanır, ekrana sRGB çıkar. */
  function dogrusal() { var C = THREE.ColorManagement; return !!C && (C.enabled === true || C.legacyMode === false); }
  function srgb(t) { if (dogrusal()) { if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace || 'srgb'; else t.encoding = THREE.sRGBEncoding; } return t; }
  function emojiDoku(e) {
    if (dokuOnbellek[e]) return dokuOnbellek[e];
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var x = c.getContext('2d');
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '100px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
    x.fillText(e, 64, 70);
    var t = srgb(new THREE.CanvasTexture(c));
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
    return srgb(new THREE.CanvasTexture(c));
  }
  /** Kum dokusu: tanecikler ve hafif dalga izleri. */
  function kumDoku(renk) {
    var k = '_kum' + renk;
    if (dokuOnbellek[k]) return dokuOnbellek[k];
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var x = c.getContext('2d');
    var r = (renk >> 16) & 255, g = (renk >> 8) & 255, b = renk & 255;
    x.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')'; x.fillRect(0, 0, 256, 256);
    for (var y = 0; y < 256; y += 2) {                                // yumuşak dalga izleri
      var d = Math.sin(y * 0.16 + Math.sin(y * 0.05) * 2) * 0.5 + 0.5;
      x.fillStyle = 'rgba(0,0,0,' + (d * 0.05).toFixed(3) + ')'; x.fillRect(0, y, 256, 2);
    }
    for (var i = 0; i < 5200; i++) {                                  // tanecikler
      var a = Math.random();
      x.fillStyle = a < 0.5 ? 'rgba(0,0,0,' + (0.05 + Math.random() * 0.12).toFixed(2) + ')' : 'rgba(255,255,255,' + (0.08 + Math.random() * 0.2).toFixed(2) + ')';
      x.fillRect(Math.random() * 256, Math.random() * 256, a < 0.9 ? 1 : 2, a < 0.9 ? 1 : 2);
    }
    var t = srgb(new THREE.CanvasTexture(c));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1.5);
    return (dokuOnbellek[k] = t);
  }
  /** Işık huzmesi: yukarıda parlak, aşağı doğru kaybolan yumuşak şerit. */
  function huzmeDoku() {
    if (dokuOnbellek._h) return dokuOnbellek._h;
    var c = document.createElement('canvas'); c.width = 64; c.height = 256;
    var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 256);
    x.globalCompositeOperation = 'destination-in';
    var h = x.createLinearGradient(0, 0, 64, 0);
    h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.5, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = h; x.fillRect(0, 0, 64, 256);
    return (dokuOnbellek._h = new THREE.CanvasTexture(c));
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
      var boy = s.H * 1.25;
      var geo = new THREE.PlaneGeometry(rnd(0.6, 1.5), boy); geo.translate(0, -boy / 2, 0);   // üst kenardan sarkar
      var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: renk, map: huzmeDoku(), transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      m.position.set(rnd(-s.W / 2 + 0.5, s.W / 2 - 0.5), s.H / 2, rnd(-s.D / 2 + 0.3, s.D / 3));
      m.rotation.z = rnd(-0.32, -0.16); m.rotation.y = rnd(-0.5, 0.5);
      s.sahne.add(m); s.huzme.push({ m: m, faz: rnd(0, 6), z: m.rotation.z });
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

  // ------------------------------------------------------------------ su yüzeyi ve kostikler (ekran kartında)
  function v3(hex) { var h = typeof hex === 'string' ? parseInt(hex.replace('#', ''), 16) : hex; return new THREE.Vector3(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255); }
  var AG_GLSL = [
    // ışığın dalgalı yüzeyden kırılıp oluşturduğu parlak ağ deseni
    'float ag(vec2 p, float t) {',
    '  float v = 0.0;',
    '  for (int i = 0; i < 2; i++) {',
    '    float k = float(i);',
    '    vec2 q = p * (1.0 + k * 0.6) + vec2(k * 3.1, k * 1.7);',
    '    q += vec2(sin(q.y * 1.3 + t * (0.7 + k * 0.2)), cos(q.x * 1.1 - t * (0.6 + k * 0.15))) * 0.55;',
    '    q += vec2(sin(q.y * 2.3 - t * 0.9), cos(q.x * 2.1 + t * 0.8)) * 0.25;',
    '    float a = abs(sin(q.x * 2.0) + sin(q.y * 2.2));',
    '    v += pow(max(0.0, 1.0 - a), 7.0) * (1.0 - k * 0.35);',
    '  }',
    '  return v;',
    '}'].join('\n');
  function suYuzeyi(s, T, zaman) {
    var geo = new THREE.PlaneGeometry(s.W, s.D, 80, 40);
    var m = new THREE.ShaderMaterial({
      uniforms: { uZaman: zaman, uIsik: { value: v3(T.isik) }, uSu: { value: v3(T.su[0]) } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: [
        'uniform float uZaman; varying vec3 vN; varying vec3 vV; varying vec2 vP;',
        'float h(vec2 p) { return sin(p.x * 1.5 + uZaman * 1.2) * 0.045 + sin(p.y * 2.2 - uZaman * 1.05 + p.x * 0.55) * 0.035 + sin((p.x + p.y) * 3.6 + uZaman * 2.0) * 0.015; }',
        'void main() {',
        '  vec2 p = position.xy; float e = 0.04;',
        '  float hx = (h(p + vec2(e, 0.0)) - h(p - vec2(e, 0.0))) / (2.0 * e);',
        '  float hy = (h(p + vec2(0.0, e)) - h(p - vec2(0.0, e))) / (2.0 * e);',
        '  vec4 mv = modelViewMatrix * vec4(p, h(p), 1.0);',
        '  vN = normalize(normalMatrix * normalize(vec3(-hx, -hy, 1.0))); vV = -mv.xyz; vP = p;',
        '  gl_Position = projectionMatrix * mv;',
        '}'].join('\n'),
      fragmentShader: [
        'uniform float uZaman; uniform vec3 uIsik; uniform vec3 uSu; varying vec3 vN; varying vec3 vV; varying vec2 vP;',
        AG_GLSL,
        'void main() {',
        '  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;',
        '  vec3 v = normalize(vV);',
        '  float fr = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 2.5);',
        '  float c = ag(vP * 1.1, uZaman * 0.8);',
        '  float kenar = smoothstep(0.0, 0.25, 0.5 - abs(vP.x) / ' + s.W.toFixed(1) + ') * smoothstep(0.0, 0.2, 0.5 - abs(vP.y) / ' + s.D.toFixed(1) + ');',
        '  vec3 renk = mix(uSu, uIsik, 0.45 + 0.55 * fr) + uIsik * c * 0.6;',
        '  float a = (0.16 + 0.5 * fr + c * 0.3) * (0.55 + 0.45 * kenar);',
        '  gl_FragColor = vec4(renk, clamp(a, 0.0, 0.85));',
        '}'].join('\n'),
    });
    var y = new THREE.Mesh(geo, m);
    y.rotation.x = -Math.PI / 2; y.position.y = s.H / 2; y.renderOrder = 5;
    s.sahne.add(y);
    return y;
  }
  /** Kumun üstünde dans eden ışık desenleri (eklemeli karışım). */
  function kostik(s, T, zaman, zeminGeo) {
    var m = new THREE.ShaderMaterial({
      uniforms: { uZaman: zaman, uIsik: { value: v3(T.isik) }, uGuc: { value: T.k === 'gece' ? 0.2 : (T.k === 'kutup' || T.k === 'bahar' || T.k === 'mercan') ? 0.2 : T.k === 'hazine' || T.k === 'okyanus' ? 0.36 : 0.3 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform float uZaman; uniform vec3 uIsik; uniform float uGuc; varying vec2 vP;',
        AG_GLSL,
        'void main() {',
        '  float c = ag(vP * 1.25 + vec2(0.3, 0.0), uZaman * 0.8) + 0.5 * ag(vP * 1.25 + vec2(0.06, 0.05), uZaman * 0.8 + 0.1);',
        '  float kenar = smoothstep(0.0, 0.12, 0.5 - abs(vP.x) / ' + s.W.toFixed(1) + ') * smoothstep(0.0, 0.12, 0.5 - abs(vP.y) / ' + s.D.toFixed(1) + ');',
        '  gl_FragColor = vec4(uIsik * c * uGuc * kenar, 1.0);',
        '}'].join('\n'),
    });
    var k = new THREE.Mesh(zeminGeo, m);
    k.rotation.x = -Math.PI / 2; k.position.y = s.zeminY + 0.012; k.renderOrder = 1;
    s.sahne.add(k);
    return k;
  }

  // ------------------------------------------------------------------ akvaryum
  function olustur(kap, o) {
    o = o || {};
    var T = tema(o.tema);
    var C3 = !!(window.Canlilar3B && dogrusal());
    var genis = kap.clientWidth || 360, yuk = kap.clientHeight || 240;
    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(genis, yuk);
    if (dogrusal()) { if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace || 'srgb'; else renderer.outputEncoding = THREE.sRGBEncoding; }
    kap.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'pan-y';

    var s = { W: 10, H: 5.6, D: 5, sallanan: [], huzme: [], parcacik: [] };
    var ZAMAN = { value: 0 };
    s.zeminY = -s.H / 2;
    s.sahne = new THREE.Scene();
    s.sahne.background = arkaPlan(T.su[0], T.su[1]);
    s.sahne.fog = new THREE.Fog(T.sis, 9, 24);
    var kamera = new THREE.PerspectiveCamera(48, genis / yuk, 0.1, 100);
    s.sahne.add(new THREE.HemisphereLight(T.isik, T.zemin, 0.55));
    s.sahne.add(new THREE.AmbientLight(0xffffff, 0.3));
    var gunes = new THREE.DirectionalLight(T.isik, 0.9); gunes.position.set(2, 8, 5); s.sahne.add(gunes);
    var arkaIsik = new THREE.DirectionalLight(0xbfe9ff, 0.35); arkaIsik.position.set(-3, 2, -6); s.sahne.add(arkaIsik);

    // zemin (kum), cam ve dolap
    var zeminGeo = new THREE.PlaneGeometry(s.W, s.D, 40, 20);
    var zp = zeminGeo.attributes.position;
    for (var zi = 0; zi < zp.count; zi++) zp.setZ(zi, Math.sin(zp.getX(zi) * 1.3) * 0.05 + Math.cos(zp.getY(zi) * 2.1) * 0.04 + Math.sin(zp.getX(zi) * 5 + zp.getY(zi) * 2) * 0.012);
    zeminGeo.computeVertexNormals();
    var zemin = new THREE.Mesh(zeminGeo, mat(0xffffff, { map: kumDoku(T.zemin) }));
    zemin.rotation.x = -Math.PI / 2; zemin.position.y = s.zeminY; s.sahne.add(zemin);
    kostik(s, T, ZAMAN, zeminGeo);
    var cam = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s.W, s.H, s.D)),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
    s.sahne.add(cam);
    var kumKat = new THREE.Mesh(new THREE.BoxGeometry(s.W, 0.2, s.D), mat(T.zemin));
    kumKat.position.y = s.zeminY - 0.1; s.sahne.add(kumKat);
    var dolap = new THREE.Mesh(new THREE.BoxGeometry(s.W + 0.5, 0.75, s.D + 0.5), mat(0x4a3426));
    dolap.position.y = s.zeminY - 0.2 - 0.375; s.sahne.add(dolap);
    var kenar = new THREE.Mesh(new THREE.BoxGeometry(s.W + 0.7, 0.08, s.D + 0.7), mat(0x2e2018));
    kenar.position.y = s.zeminY - 0.24; s.sahne.add(kenar);
    suYuzeyi(s, T, ZAMAN);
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
    var listesi = (o.baliklar && o.baliklar.length) ? o.baliklar : [{ emoji: '🐟', ad: 'Misafir balık', bos: true, asama: 3 }, { emoji: '🐠', ad: 'Misafir balık', bos: true, asama: 4 }];
    var EN_FAZLA_3B = 30;                                  // telefonlar yorulmasın
    function asamaNo(b) { return typeof b.asama === 'number' ? Math.max(0, Math.min(4, b.asama)) : (b.yumurta ? 0 : 2); }
    function hale(f, olcek) {
      if (!T.parilti) return;
      var h = new THREE.Sprite(new THREE.SpriteMaterial({ map: parlamaDoku(), color: 0x7ff6ff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
      h.scale.set(olcek, olcek, 1); f.add(h);
    }
    /** Emoji balık (eski görünüm; WebGL zayıfsa ya da çok kalabalıksa). */
    function spriteKur(b) {
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiDoku(asamaNo(b) === 0 ? '🥚' : (b.emoji || '🐟')), transparent: true }));
      var boy = 1.25 * (b.boy || 1) * rnd(0.9, 1.1);
      sp.scale.set(boy, boy, 1);
      sp.position.set(rnd(-4, 4), rnd(s.zeminY + 0.8, s.H / 2 - 0.8), rnd(-1.8, 1.8));
      sp.userData = { b: b, boy: boy, hizK: rnd(0.7, 1.2), hedef: new THREE.Vector3(), yon: 1, sicra: 0, faz: rnd(0, 6), yumurta: asamaNo(b) === 0, davranis: asamaNo(b) === 0 ? 'yumurta' : 'yuz' };
      if (sp.userData.yumurta) { boy = 0.55; sp.userData.boy = boy; sp.scale.set(boy, boy, 1); sp.position.set(rnd(-4, 4), s.zeminY + 0.32, rnd(-1.6, 1.8)); }
      hale(sp, 2.2);
      return sp;
    }
    /** Gerçek 3B canlı: türü ve büyüme aşamasıyla. */
    function canliKur(b) {
      var asama = asamaNo(b);
      var c = Canlilar3B.yap(b.emoji || '🐟', asama);
      var tr = c.tur || {};
      // aşamaya göre boy; büyük türler (balina, köpek balığı) yetişkinken daha uzun
      var turBoy = tr.alt === 'mavi' ? 1.75 : tr.plan === 'memeli' ? 1.45 : tr.alt === 'kopek' ? 1.4 : tr.plan === 'kafadan' ? 0.95 : 1;
      var hedefBoy = [0.5, 0.55, 0.82, 1.08, 1.32][asama] * (asama >= 2 ? turBoy : 1);
      var kutu = Canlilar3B.boyaGetir(c, Math.min(2.4, hedefBoy));
      var f = new THREE.Group();
      f.rotation.order = 'YZX';
      f.add(c.kok);
      var u = {
        b: b, c: c, asama: asama, hizK: rnd(0.75, 1.15), hedef: new THREE.Vector3(), sicra: 0, faz: rnd(0, 6), sure: 0,
        davranis: c.davranis, yumurta: c.davranis === 'yumurta', altY: -kutu.min.y, yari: Math.max(kutu.max.x - kutu.min.x, kutu.max.z - kutu.min.z) / 2,
        temel: c.kok.scale.x, yaw: rnd(-Math.PI, Math.PI), yawHiz: 0, egim: 0, hiz: 0,
        // gövde yönü: kalamar geri geri (manto önde), yengeç yan yan yürür, ahtapot ve anne karnındaki yavru dönmez
        ofset: tr.alt === 'kalamar' ? Math.PI : (tr.plan === 'kabuklu' && c.davranis === 'yuru') ? Math.PI / 2 : 0,
        donmez: tr.plan === 'kafadan' && tr.alt === 'ahtapot' || (tr.plan === 'memeli' && asama === 0) || (tr.plan === 'kabuklu' && asama === 1),
        donus: tr.plan === 'memeli' ? 1.3 : tr.plan === 'kabuklu' ? 2.5 : 2.2,
        hizCarpan: c.davranis === 'yuru' ? 0.4 : c.davranis === 'dip-suzul' ? 0.35 : c.davranis === 'suzul' ? 0.5 : tr.plan === 'kaplumbaga' ? 0.6 : 1,
        yerde: c.davranis === 'yumurta' || c.davranis === 'yuru' || c.davranis === 'dip-suzul',
        yuzeyeCikar: !!c.puskur || (tr.plan === 'memeli' && asama > 0),
      };
      f.userData = u;
      var sinirX = s.W / 2 - 0.4 - u.yari * 0.5, sinirZ = s.D / 2 - 0.4 - u.yari * 0.3;
      f.position.set(rnd(-sinirX, sinirX), u.yerde ? s.zeminY + u.altY + (c.davranis === 'dip-suzul' ? 0.12 : 0.01) : rnd(s.zeminY + 0.9, s.H / 2 - 0.9), rnd(-sinirZ, sinirZ));
      if (u.yumurta) f.rotation.y = rnd(0, 6);
      hale(f, 1.6 * Math.max(0.6, u.yari));
      return f;
    }
    var baliklar = listesi.slice(0, 40).map(function (b, i) {
      var f = null;
      if (C3 && i < EN_FAZLA_3B) { try { f = canliKur(b); } catch (e) { f = null; } }
      if (!f) f = spriteKur(b);
      s.sahne.add(f);
      yeniHedef(f);
      return f;
    });
    function yeniHedef(f) {
      var u = f.userData;
      var alt = mutluluk <= 1 ? s.zeminY + 0.45 : s.zeminY + 0.7;
      var ust = mutluluk <= 1 ? 0.3 : s.H / 2 - 0.6;
      var pay = u.c ? u.yari * 0.5 : 0;
      u.sure = 0;
      u.hedef.set(rnd(-s.W / 2 + 0.7 + pay, s.W / 2 - 0.7 - pay), rnd(alt + pay * 0.5, ust - pay * 0.3), rnd(-s.D / 2 + 0.6, s.D / 2 - 0.6));
      if (u.c && u.yerde) u.hedef.y = f.position.y;
      // memeliler nefes almak için ara sıra yüzeye çıkar
      if (u.yuzeyeCikar && Math.random() < 0.3) u.hedef.y = s.H / 2 - 0.45 - u.altY * 0.5;
      // sevecen balıklar ara sıra öne, size doğru yüzer
      if (mutluluk >= 4 && !u.yerde && Math.random() < 0.25) u.hedef.z = s.D / 2 - 0.5;
    }

    // yem, kalpler ve su fışkırması
    var yemler = [], efektler = [];
    var yemGeo = new THREE.SphereGeometry(0.07, 8, 6), yemMat = mat(0xb5651d, { emissive: 0x3a1a00 });
    function efekt(e, konum, omur, boy) {
      var sp = emojiSprite(s, e, konum.x, konum.y + 0.5, konum.z, boy || 0.45);
      efektler.push({ sp: sp, omur: omur || 1.6, yas: 0 });
    }
    var fiskirMat = new THREE.SpriteMaterial({ map: parlamaDoku(), color: 0xffffff, transparent: true, depthWrite: false });
    function fiskir(konum) {
      for (var i = 0; i < 14; i++) {
        var sp = new THREE.Sprite(fiskirMat.clone()); var b = rnd(0.1, 0.22);
        sp.scale.set(b, b, 1); sp.position.set(konum.x + rnd(-0.05, 0.05), s.H / 2, konum.z + rnd(-0.05, 0.05)); s.sahne.add(sp);
        efektler.push({ sp: sp, omur: rnd(0.9, 1.4), yas: 0, v: new THREE.Vector3(rnd(-0.25, 0.25), rnd(1.6, 2.6), rnd(-0.25, 0.25)) });
      }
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

    // balığa dokununca: zıplar, kalp, adı ve büyüme aşaması
    var isinci = new THREE.Raycaster(), fare = new THREE.Vector2();
    var etiket = document.createElement('div');
    etiket.className = 'akv-etiket'; etiket.hidden = true; kap.appendChild(etiket);
    var etiketBalik = null, etiketSure = 0;
    function sahibi(n) { while (n && baliklar.indexOf(n) < 0) n = n.parent; return n; }
    function dokun(e) {
      var r = el.getBoundingClientRect();
      fare.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      fare.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      isinci.setFromCamera(fare, kamera);
      var vur = isinci.intersectObjects(baliklar, true).filter(function (v) { return !v.object.isSprite || baliklar.indexOf(v.object) >= 0; })[0];
      if (!vur) return;
      var f = sahibi(vur.object);
      if (!f) return;
      var u = f.userData;
      u.sicra = 1;
      efekt(mutluluk >= 2 ? '💖' : '🥺', f.position, 1.4, 0.5);
      etiketBalik = f; etiketSure = 2.6;
      var asamaAdi = (u.c && window.Canlilar3B) ? Canlilar3B.asamalar(u.b.emoji || '🐟')[u.asama][0] : '';
      etiket.textContent = (u.b.durum ? u.b.durum + ' ' : '') + (u.b.ad || 'Balık') + (asamaAdi ? ' · ' + asamaAdi : '') + (u.yumurta ? ' · ilk eğitimle çıkacak' : '');
      etiket.hidden = false;
      if (o.tikla && !u.b.bos) o.tikla(u.b);
    }

    var saat = new THREE.Clock(), calisiyor = true, cerceve = 0, gozlem = null;
    var gecici = new THREE.Vector3(), ileri = new THREE.Vector3();
    function aciFark(a, b) { var d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
    /** Yakındaki yemi bulur; yerdekiler yalnızca dibe inmiş yemi görür. */
    function yemBul(f, yerde) {
      var en = null, enD = 1e9;
      yemler.forEach(function (y) {
        if (yerde && y.position.y > s.zeminY + 0.9) return;
        var d = y.position.distanceToSquared(f.position); if (d < enD) { enD = d; en = y; }
      });
      return en ? { y: en, d: enD } : null;
    }
    function ye(f, y) {
      s.sahne.remove(y); yemler.splice(yemler.indexOf(y), 1);
      if (Math.random() < 0.5) efekt(Math.random() < 0.5 ? '❤️' : '😋', f.position, 1.3, 0.4);
      f.userData.sicra = 0.6;
    }
    /** 3B canlının bir karelik hareketi: hedefe doğru dönerek, yavaşlayıp hızlanarak yüzer. */
    function canliHareket(f, t, dt) {
      var u = f.userData, c = u.c;
      var sicra = u.sicra > 0 ? Math.sin(u.sicra * Math.PI) * 0.3 : 0;
      if (u.sicra > 0) u.sicra = Math.max(0, u.sicra - dt * 1.5);
      c.kok.scale.setScalar(u.temel * (1 + sicra));
      if (u.yumurta) { if (c.guncelle) c.guncelle(t, dt, 0); return; }
      var hedef = u.hedef, yem = yemler.length ? yemBul(f, u.yerde) : null;
      if (yem) { hedef = yem.y.position; if (yem.d < Math.pow(0.25 + u.yari * 0.35, 2)) ye(f, yem.y); }
      gecici.copy(hedef).sub(f.position);
      if (u.yerde) gecici.y = 0;
      var mesafe = gecici.length();
      u.sure += dt;
      if (!yem && (mesafe < 0.35 + u.yari * 0.3 || u.sure > 14)) { yeniHedef(f); gecici.copy(u.hedef).sub(f.position); if (u.yerde) gecici.y = 0; mesafe = gecici.length(); }
      // hız: hedefe yaklaşınca yavaşlar
      var istenen = u.hizK * HIZ * u.hizCarpan * (yem ? 2 : 1) * Math.min(1, 0.35 + mesafe / 1.2);
      u.hiz += (istenen - u.hiz) * Math.min(1, dt * 1.8);
      // yön: yatayda dönüş hızı sınırlı, dikeyde yumuşak eğim
      var istenenYaw = Math.atan2(-gecici.z, gecici.x);
      var fark = aciFark(istenenYaw, u.yaw);
      var adim = Math.max(-u.donus * dt, Math.min(u.donus * dt, fark));
      u.yaw += adim;
      u.yawHiz += ((adim / Math.max(dt, 1e-4)) - u.yawHiz) * Math.min(1, dt * 4);
      var yatay = Math.sqrt(gecici.x * gecici.x + gecici.z * gecici.z);
      var egimSiniri = u.c.tur && (u.c.tur.plan === 'memeli' || u.c.tur.alt === 'kopek') ? 0.3 : 0.45;
      var istenenEgim = u.yerde ? 0 : Math.max(-egimSiniri, Math.min(egimSiniri, Math.atan2(gecici.y, Math.max(1.1, yatay))));
      u.egim += (istenenEgim - u.egim) * Math.min(1, dt * 2);
      // dönerken yavaşla (balıklar keskin dönüşte durur gibi)
      var donusYavas = 1 - Math.min(0.6, Math.abs(fark) / Math.PI * 0.7);
      ileri.set(Math.cos(u.yaw) * Math.cos(u.egim), Math.sin(u.egim), -Math.sin(u.yaw) * Math.cos(u.egim));
      f.position.addScaledVector(ileri, u.hiz * donusYavas * dt);
      // sınırlar
      var sx = s.W / 2 - 0.35 - u.yari * 0.45, sz = s.D / 2 - 0.3 - u.yari * 0.25;
      f.position.x = Math.max(-sx, Math.min(sx, f.position.x));
      f.position.z = Math.max(-sz, Math.min(sz, f.position.z));
      if (u.yerde) f.position.y = s.zeminY + u.altY + (u.davranis === 'dip-suzul' ? 0.12 + Math.sin(t * 1.3 + u.faz) * 0.05 : 0.01);
      else {
        f.position.y = Math.max(s.zeminY + u.altY + 0.15, Math.min(s.H / 2 - 0.25 - u.altY * 0.3, f.position.y));
        f.position.y += Math.sin(t * 1.7 + u.faz) * 0.0015;
      }
      // gövdenin duruşu
      if (u.donmez) {
        f.rotation.set(0, u.faz + t * 0.12, 0);
        if (u.davranis !== 'yuru') { f.rotation.z = Math.sin(t * 0.9 + u.faz) * 0.08; }
      } else {
        f.rotation.y = u.yaw + u.ofset;
        f.rotation.z = u.yerde ? 0 : (u.ofset === Math.PI ? -u.egim : u.egim);
        f.rotation.x = u.yerde ? 0 : Math.max(-0.45, Math.min(0.45, -u.yawHiz * 0.22));
      }
      var oran = u.hiz / Math.max(0.2, HIZ * u.hizCarpan);
      if (c.hizAyarla) c.hizAyarla(Math.min(1.6, oran));
      if (c.guncelle) c.guncelle(t, dt, Math.min(1.5, oran));
      // balinalar ve yunuslar yüzeyde nefes alır
      if (c.puskur && f.position.y > s.H / 2 - 0.9 && (u.son || 0) < t - 3 && Math.random() < dt * 1.2) {
        u.son = t;
        gecici.set(c.hava ? c.hava.x : 0, 0, 0).applyQuaternion(f.quaternion).multiplyScalar(u.temel).add(f.position);
        fiskir(gecici);
      }
    }
    function dongu() {
      if (!calisiyor) return;
      cerceve = requestAnimationFrame(dongu);
      if (document.hidden || !kap.isConnected || kap.offsetParent === null) return;
      var dt = Math.min(saat.getDelta(), 0.05), t = saat.elapsedTime;
      var genel = (performance.now() / 1000) % 3600;
      ZAMAN.value = genel;
      if (C3) Canlilar3B.zaman(genel);

      // kamera
      bosta += dt;
      if (!surukle && bosta > 4) hedefAci = Math.sin(t * 0.12) * 0.35;
      aci += (hedefAci - aci) * Math.min(1, dt * 3);
      egim += (hedefEgim - egim) * Math.min(1, dt * 3);
      kamera.position.set(Math.sin(aci) * R, Math.sin(egim) * R * 0.6 + 0.3, Math.cos(aci) * R);
      kamera.lookAt(0, -0.45, 0);

      // bitkiler sallanır, ışık huzmeleri kayar
      s.sallanan.forEach(function (b) { b.parcalar.forEach(function (p, i) { p.rotation.z = Math.sin(t * 0.9 + b.faz + i * 0.4) * b.guc; }); });
      s.huzme.forEach(function (h) { h.m.material.opacity = 0.11 + Math.sin(t * 0.45 + h.faz) * 0.06; h.m.rotation.z = h.z + Math.sin(t * 0.2 + h.faz) * 0.04; });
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

      // canlılar birbirinin içinden geçmesin: yakın olanlar nazikçe ayrılır
      for (var ai = 0; ai < baliklar.length; ai++) {
        var fa = baliklar[ai], ua = fa.userData;
        if (!ua.c || ua.yumurta) continue;
        for (var bi = ai + 1; bi < baliklar.length; bi++) {
          var fb = baliklar[bi], ub = fb.userData;
          if (!ub.c || ub.yumurta) continue;
          gecici.copy(fa.position).sub(fb.position);
          var uz = gecici.length(), en = (ua.yari + ub.yari) * 0.75;
          if (uz > 1e-4 && uz < en) {
            gecici.multiplyScalar((en - uz) / en * dt * 0.9 / uz);
            fa.position.add(gecici); fb.position.sub(gecici);
          }
        }
      }

      // balıklar
      baliklar.forEach(function (f) {
        var u = f.userData, hedef = u.hedef;
        if (u.c) { canliHareket(f, t, dt); }
        else if (u.yumurta) {                                     // yumurtalar kumda durur, hafifçe sallanır
          f.material.rotation = Math.sin(t * 1.6 + u.faz) * 0.18;
          var sk = u.boy * (1 + (u.sicra > 0 ? Math.sin(u.sicra * Math.PI) * 0.3 : 0));
          if (u.sicra > 0) u.sicra = Math.max(0, u.sicra - dt * 1.5);
          f.scale.set(sk, sk, 1);
          return;
        } else {
          if (yemler.length) {
            var y = yemBul(f, false);
            hedef = y.y.position;
            if (y.d < 0.16) ye(f, y.y);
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
          var bb = u.boy * (1 + sicra);
          f.scale.x += (bb * u.yon - f.scale.x) * Math.min(1, dt * 6);
          f.scale.y = bb;
        }
        // çok mutlu balıklardan ara sıra kalp, çok aç balıklardan yem isteği
        if (mutluluk >= 4 && Math.random() < dt * 0.05) efekt('💕', f.position, 1.6, 0.35);
        if (mutluluk === 0 && !u.yumurta && Math.random() < dt * 0.04) efekt('🍤', f.position, 1.6, 0.4);
      });

      // efektler yükselip kaybolur
      for (var ei = efektler.length - 1; ei >= 0; ei--) {
        var ef = efektler[ei];
        ef.yas += dt;
        if (ef.v) { ef.v.y -= 3.2 * dt; ef.sp.position.addScaledVector(ef.v, dt); }
        else ef.sp.position.y += dt * 0.6;
        ef.sp.material.opacity = Math.max(0, 1 - ef.yas / ef.omur) * (ef.v ? 0.8 : 1);
        if (ef.yas >= ef.omur) { s.sahne.remove(ef.sp); ef.sp.material.dispose(); efektler.splice(ei, 1); }
      }

      // balık adı etiketi
      if (etiketBalik && etiketSure > 0) {
        etiketSure -= dt;
        gecici.copy(etiketBalik.position); gecici.y += 0.55 + (etiketBalik.userData.c ? etiketBalik.userData.yari * 0.4 : 0.15); gecici.project(kamera);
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
