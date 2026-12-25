/* ===================== Ayet ezber sitesi — uygulama ===================== */
(function () {
  'use strict';

  const AYAR = Object.assign({
    API_URL: '',
    SITE_ADI: '', // boşsa Blogger'daki blog adı kullanılır
    SLOGAN: 'Bölüm bölüm, ayet ayet kalıcı ezber',
    CELDIRICI_SAYISI: 2
  }, window.EZBER_AYARLAR || {});

  const kok = document.getElementById('ezber-uygulama');
  if (!kok) return;
  // Site adı: ayarlarda yazılıysa o, değilse Blogger'ın blog başlığı (temada data-site-adi), o da yoksa sayfa başlığı
  AYAR.SITE_ADI = String(AYAR.SITE_ADI || kok.getAttribute('data-site-adi') || document.title || 'Ezber').replace(/\s+/g, ' ').trim();

  const CALISMALAR = {
    bosluk: { ad: 'Boşlukları doldurun', ikon: '🧩', aciklama: 'Boşluğa uygun kelimeyi seçin. Cümleyi tamamlamaya çalışın!' },
    siralama: { ad: 'Kelime Sıralaması', ikon: '🔀', aciklama: 'Kelimeleri doğru sıraya göre düzenleyin. Metnin tamamını ezberlemeye çalışın!', eskiAdlar: ['Cümle Sıralaması'] },
    tamamlama: { ad: 'Cümleyi tamamlayın', ikon: '✍️', aciklama: 'İsteğe bağlı: metne bakmadan ezberden yazın. %' + 90 + ' ve üstü ayete ⭐ kazandırır!' }
  };
  const ADIM_AYET = 5; // Bugünün Tekrarı'nda bir adımda en çok kaç ayet

  const S = {
    oturum: depoOku('aye_oturum'),
    veri: null,
    temizle: [],
    sonRota: '',
    yonetim: null,
    secim: {},
    bakis: null,     // yönetici bir katılımcının gözünden bakıyorsa: { kisi, ilerleme, seri, liste, bugun, … }
    gunYapilan: null, // bu oturumda bitirilen ama sunucuya henüz yansımayan ayetler (yönetici denemesi ya da kayıt hatası)
    sinavY: null      // yönetici: sınav listesi ve ayrıntıları (önbellek; '' = liste, sınav anahtarı = ayrıntı)
  };
  if (S.oturum) {
    S.veri = depoOku('aye_veri_' + S.oturum.kullanici);
    S.secim = depoOku('aye_secim_' + S.oturum.kullanici) || {};
  }

  // ------------------------------------------------------------------ yardımcılar
  function h(etiket, oz) {
    const el = document.createElement(etiket);
    if (oz) {
      Object.keys(oz).forEach(function (k) {
        const v = oz[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') el.className = v;
        else if (k === 'style' && typeof v === 'object') {
          Object.keys(v).forEach(function (x) {
            if (v[x] === null || v[x] === undefined) return;
            if (x.indexOf('--') === 0) el.style.setProperty(x, v[x]); else el.style[x] = v[x];
          });
        }
        else if (k.indexOf('on') === 0 && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else if (k === 'value') el.value = v;
        else el.setAttribute(k, v === true ? '' : v);
      });
    }
    for (let i = 2; i < arguments.length; i++) cocukEkle(el, arguments[i]);
    return el;
  }
  function cocukEkle(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { cocukEkle(el, x); }); return; }
    el.appendChild(c.nodeType ? c : document.createTextNode(String(c)));
  }
  function depoOku(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function depoYaz(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* dolu ya da kapalı */ } }
  function karistir(a) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  // İçerikte "/" (ya da hücre içindeki Alt+Enter) alt satıra geçmek demektir; "/" işaretinin kendisi görünmez.
  const SATIR_RE = /\s*[\/\n]\s*/;
  function satirlar(s) { return String(s || '').split(SATIR_RE); }
  function satirsiz(s) { return satirlar(s).filter(Boolean).join(' '); }
  /** Metni satır satır ekler: her "/" yerine <br>. */
  function satirliEkle(el, s) {
    satirlar(s).forEach(function (p, i) {
      if (i) el.appendChild(document.createElement('br'));
      if (p) el.appendChild(document.createTextNode(p));
    });
    return el;
  }
  function kelimeler(s) { return String(s || '').split(/[\s\/]+/).filter(Boolean); }
  function sayi(n) { return Number(n || 0).toLocaleString('tr-TR'); }
  function iki(n) { return String(n).padStart(2, '0'); }
  function sureYaz(sn) {
    sn = Math.round(Number(sn) || 0);
    return sn < 60 ? sn + ' sn' : Math.floor(sn / 60) + ' dk ' + (sn % 60) + ' sn';
  }
  function kisalt(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function yonetici() { return S.oturum && S.oturum.rol === 'yonetici'; }

  function trKucuk(s) { return String(s).replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase(); }
  /** Code.gs'deki sade_ ile aynı: bölüm/ayet anahtarları için. */
  function sade(s) {
    return trKucuk(String(s === null || s === undefined ? '' : s).normalize('NFC'))
      .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
      .replace(/[âà]/g, 'a').replace(/[îì]/g, 'i').replace(/[ûù]/g, 'u')
      .replace(/\s+/g, ' ').trim();
  }
  // Kelime karşılaştırması: büyük/küçük harf, noktalama, şapka (â î û) ve Arapça harekeler önemsiz
  const NOKTALAMA_RE = /[ -⁯⸀-⹿!-\/:-@\[-`{-~«»¡¿·،؛؟۔]/g;
  const HAREKE_RE = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
  function kelimeSade(s) {
    return trKucuk(String(s === null || s === undefined ? '' : s).normalize('NFC'))
      .replace(HAREKE_RE, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي')
      .replace(/[âà]/g, 'a').replace(/[îì]/g, 'i').replace(/[ûù]/g, 'u')
      .replace(NOKTALAMA_RE, '').replace(/\s+/g, ' ').trim();
  }
  const HARF_RE = /[\p{L}\p{N}\p{M}]/u;
  function harfMi(c) { return !!c && HARF_RE.test(c); }

  // ------------------------------------------------------------------ içerik yardımcıları
  function bolumler() { return (S.veri && S.veri.icerik) || []; }
  function bolumBul(anahtar) { return bolumler().filter(function (b) { return b.anahtar === anahtar; })[0] || null; }
  function bolumAdi(b) { return /^\d+$/.test(b.ad) ? b.ad + '. Bölüm' : b.ad; }
  function ayetAdi(no) {
    if (/^\d+$/.test(no)) return no + '. ayet';
    if (/^\d+\s*[-–~]\s*\d+$/.test(no)) return no.replace(/\s*[-–~]\s*/, '–') + '. ayetler';
    return no;
  }
  /** Bölümde tek ayetin ya da "17-18" gibi ardışık ayetlerin metni (aralıkta " / " ile alt alta). */
  function ayetMetni(b, no) {
    if (!b || !no) return null;
    const tek = b.ayetler.filter(function (a) { return a.no === no; })[0];
    if (tek) return tek.metin;
    const m = String(no).match(/^\s*([^\s\-–~]+)\s*[-–~]\s*([^\s\-–~]+)\s*$/);
    if (!m) return null;
    const sira = b.ayetler.map(function (a) { return a.no; });
    const i = sira.indexOf(m[1]), j = sira.indexOf(m[2]);
    return i >= 0 && j > i ? b.ayetler.slice(i, j + 1).map(function (a) { return a.metin; }).join(' / ') : null;
  }
  /** Seçilen ayetler: "2–5. ayetler", "3. ayet", "Tümü (7 ayet)" */
  function aralikYazisi(b, bas, son) {
    if (bas === son) return ayetAdi(b.ayetler[bas].no);
    const x = b.ayetler[bas].no, y = b.ayetler[son].no;
    return /^\d+$/.test(x) && /^\d+$/.test(y) ? x + '–' + y + '. ayetler' : x + ' – ' + y;
  }
  function aralikYolu(b, bas, son) { return bas === son ? b.ayetler[bas].no : b.ayetler[bas].no + '-' + b.ayetler[son].no; }
  /** "2-5" → [1, 4] (sıra). Ayet adında "-" olabilir: her "-" denenir. */
  function aralikCoz(b, s) {
    const sira = function (no) { for (let i = 0; i < b.ayetler.length; i++) if (b.ayetler[i].no === no) return i; return -1; };
    let i = sira(s);
    if (i >= 0) return [i, i];
    for (let k = s.indexOf('-'); k > 0; k = s.indexOf('-', k + 1)) {
      const x = sira(s.slice(0, k)), y = sira(s.slice(k + 1));
      if (x >= 0 && y >= 0) return [Math.min(x, y), Math.max(x, y)];
    }
    return null;
  }
  // ------------------------------------------------------------------ tekrar sistemi (Leitner kutuları)
  // Her ayet bir kutudadır: 0 yeni (⚪) · 1 🔴 her gün · 2 🟠 3 günde bir · 3 🟡 haftada bir · 4 🟢 ayda bir
  const KUTU = [
    { ad: 'Yeni', ikon: '⚪' }, { ad: 'Kırmızı', ikon: '🔴' }, { ad: 'Turuncu', ikon: '🟠' },
    { ad: 'Sarı', ikon: '🟡' }, { ad: 'Yeşil', ikon: '🟢' }
  ];
  function ayarlar() { return (S.veri && S.veri.ayarlar) || {}; }
  function esik() { return ayarlar().ezberEsigi || 90; }
  function kutuAraligi(k) { const a = ayarlar().aralik; return (Array.isArray(a) && a[k - 1]) || [1, 3, 7, 30][k - 1]; }
  function siklikYazisi(gun) {
    return gun === 1 ? 'Her gün' : gun === 7 ? 'Haftada bir' : gun === 14 ? '2 haftada bir' : gun === 30 ? 'Ayda bir' : gun + ' günde bir';
  }
  function kutuSiklik(k) { return k ? siklikYazisi(kutuAraligi(k)) : 'İlk defa'; }
  /** Ekrandaki kişinin verisi: katılımcının kendisi ya da yöneticinin gözünden baktığı kişi. */
  function kaynak() { return S.bakis || S.veri || {}; }
  function kaynakKullanici() { return S.bakis ? S.bakis.kisi.kullanici : (S.oturum ? S.oturum.kullanici : ''); }
  function katilimciGibi() { return !yonetici() || !!S.bakis; }
  function ilerleme() { return kaynak().ilerleme || {}; }
  function seriAl() { return kaynak().seri || { gun: 0, enUzun: 0, bugunCalisildi: false }; }
  /** Bugünün numarası: telefonun saatine değil, sunucunun bildirdiği güne göre (sayfa açık kalsa da gece yarısı ilerler). */
  function bugunNo() {
    const v = kaynak();
    if (typeof v.bugun !== 'number') return Math.floor(Date.now() / 86400000);
    const gecen = Math.max(0, (Date.now() - (v.alindi || Date.now())) / 1000);
    return v.bugun + Math.floor(((v.gunSaniye || 0) + gecen) / 86400);
  }
  /** Bir zamanın (saniye) gün numarası. */
  function gunu(sn) {
    const v = kaynak();
    const fark = typeof v.bugun === 'number' ? v.bugun * 86400 + (v.gunSaniye || 0) - (v.zaman || 0) / 1000 : 0;
    return Math.floor((Number(sn) + fark) / 86400);
  }
  function ilerlemeAl(b, no) { return ilerleme()[b.anahtar + '|' + sade(no)] || null; }
  /** Ayetin durumu: { kutu 0–4, vade (tekrar günü), yildiz, bekliyor (tekrar günü geldi), x (ham kayıt) } */
  function ayetKaydi(b, no) {
    const x = ilerlemeAl(b, no);
    if (!x) return { kutu: 0, vade: null, yildiz: false, bekliyor: false, x: null };
    const kutu = x[4] >= 1 && x[4] <= 4 ? x[4] : (x[1] >= esik() ? 2 : 1);
    const vade = typeof x[5] === 'number' ? x[5] : bugunNo();
    return { kutu: kutu, vade: vade, yildiz: !!x[6], bekliyor: vade <= bugunNo(), x: x };
  }
  function vadeYazisi(d) {
    const f = d.vade - bugunNo();
    return f <= 0 ? 'bugün tekrar' : f === 1 ? 'yarın tekrar' : f + ' gün sonra tekrar';
  }
  function bolumOzeti(b) {
    const kutular = [0, 0, 0, 0, 0];
    let yildiz = 0, bekleyen = 0;
    b.ayetler.forEach(function (a) {
      const d = ayetKaydi(b, a.no);
      kutular[d.kutu]++;
      if (d.yildiz) yildiz++;
      if (d.kutu && d.bekliyor) bekleyen++;
    });
    return { kutular: kutular, yildiz: yildiz, bekleyen: bekleyen, toplam: b.ayetler.length, calisildi: b.ayetler.length - kutular[0] };
  }
  /** Kapsülün sınıfları: k0–k4, tekrar günü geldiyse "vade", ⭐ varsa "yildiz". */
  function kapsulSinifi(d) { return 'k' + d.kutu + (d.kutu && d.bekliyor ? ' vade' : '') + (d.yildiz ? ' yildiz' : ''); }
  function kutuRozeti(k, sayi_, kucuk) {
    return h('span', { class: 'aye-kutu-rozet k' + k + (kucuk ? ' kucuk' : ''), title: KUTU[k].ad + ' · ' + kutuSiklik(k) },
      h('i', { 'aria-hidden': 'true' }), sayi_ === undefined ? KUTU[k].ad : sayi(sayi_));
  }

  /** Kişiye ve güne bağlı, her gün farklı ama gün içinde değişmeyen sıra için. */
  function ozet32(s) {
    let x = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619) >>> 0;
    x ^= x >>> 15; x = Math.imul(x, 2246822507) >>> 0; x ^= x >>> 13;
    return x >>> 0;
  }
  function oturumYapilanlari() {
    const g = bugunNo(), kim = kaynakKullanici();
    if (!S.gunYapilan || S.gunYapilan.gun !== g || S.gunYapilan.kim !== kim) S.gunYapilan = { gun: g, kim: kim, k: {} };
    return S.gunYapilan.k;
  }

  /**
   * Bugünün Tekrarı: tekrar günü gelmiş ayetler (en acil olanlar, günlük sınır kadar) ve birkaç yeni ayet.
   * Sıra: 🆕 ilk defa → 🔴 → 🟠 → 🟡 → 🟢; her grubun içi her gün farklı karışık.
   * Adım: aynı gruptan ve aynı bölümden en çok ADIM_AYET ayet.
   */
  function bugununPlani() {
    const il = ilerleme(), bugun = bugunNo(), ay = ayarlar();
    const gunlukYeni = ay.gunlukYeni >= 0 ? ay.gunlukYeni : 3;
    const gunlukTekrar = ay.gunlukTekrar >= 1 ? ay.gunlukTekrar : 30;
    const yapilan = oturumYapilanlari();
    const liste = bolumler();
    const bekleyen = [], yeniAday = [];
    let bugunYeni = 0, bugunTekrar = 0, sonB = -1, sonZaman = -1, yarin = 0;
    liste.forEach(function (b, bi) {
      b.ayetler.forEach(function (a, ai) {
        const k = b.anahtar + '|' + sade(a.no);
        const x = il[k];
        if (yapilan[k]) return;
        if (!x) { yeniAday.push({ b: b, a: a, k: k, bi: bi, ai: ai, kutu: 0 }); return; }
        if (x[3] > sonZaman) { sonZaman = x[3]; sonB = bi; }
        if (x[7] === bugun) bugunYeni++; else if (gunu(x[3]) === bugun) bugunTekrar++;
        const d = ayetKaydi(b, a.no);
        if (d.vade <= bugun) bekleyen.push({ b: b, a: a, k: k, kutu: d.kutu, vade: d.vade, yildiz: d.yildiz });
        else if (d.vade === bugun + 1) yarin++;
      });
    });
    Object.keys(yapilan).forEach(function (k) { if (yapilan[k] === 'yeni') bugunYeni++; else bugunTekrar++; });
    bekleyen.sort(function (x, y) { return x.kutu - y.kutu || x.vade - y.vade; });
    const tekrarlar = bekleyen.slice(0, Math.max(0, gunlukTekrar - bugunTekrar));
    const ertelenen = bekleyen.length - tekrarlar.length;
    const yeniHakki = ertelenen > 0 ? 0 : Math.max(0, gunlukYeni - bugunYeni); // tekrar birikmişse yeni ayet gelmez
    const n = liste.length || 1;
    if (sonB >= 0) {
      yeniAday.sort(function (x, y) { return ((x.bi - sonB + n) % n) - ((y.bi - sonB + n) % n) || x.ai - y.ai; });
    }
    const yeniler = yeniAday.slice(0, yeniHakki);
    const tohum = kaynakKullanici() + '|' + bugun + '|';
    const gruplar = [{ kutu: 0, liste: yeniler }].concat([1, 2, 3, 4].map(function (k) {
      return { kutu: k, liste: tekrarlar.filter(function (x) { return x.kutu === k; }) };
    }));
    const adimlar = [];
    gruplar.forEach(function (g) {
      g.liste.sort(function (x, y) { return ozet32(tohum + x.k) - ozet32(tohum + y.k); });
      const sira = [], bolumde = {};
      g.liste.forEach(function (x) {
        if (!bolumde[x.b.anahtar]) { bolumde[x.b.anahtar] = []; sira.push(x.b.anahtar); }
        bolumde[x.b.anahtar].push(x);
      });
      sira.forEach(function (an) {
        const l = bolumde[an];
        for (let i = 0; i < l.length; i += ADIM_AYET) adimlar.push({ kutu: g.kutu, b: l[0].b, ogeler: l.slice(i, i + ADIM_AYET) });
      });
    });
    return {
      gruplar: gruplar, adimlar: adimlar, toplam: yeniler.length + tekrarlar.length, ertelenen: ertelenen,
      yarin: yarin + ertelenen, bugunYapilan: bugunYeni + bugunTekrar
    };
  }
  /** Adımın çalışması: yeni ve 🔴 → Boşlukları doldurun (metnin çoğu görünür) · 🟠 🟡 🟢 → Kelime Sıralaması. */
  function adimTuru(adim) {
    const ayetler = adim.ogeler.map(function (x) { return x.a; });
    return adim.kutu >= 2 && siraKelimeSayisi(ayetler) >= 2 ? 'siralama' : 'bosluk';
  }

  function secimAl(b) {
    const x = S.secim[b.anahtar];
    if (!x || !(x.bas >= 0) || !(x.son >= x.bas) || x.son >= b.ayetler.length) return null;
    return x;
  }
  function secimYaz(b, x) {
    if (x) S.secim[b.anahtar] = x; else delete S.secim[b.anahtar];
    if (S.oturum) depoYaz('aye_secim_' + S.oturum.kullanici, S.secim);
  }

  // ------------------------------------------------------------------ tema
  function temaAl() { return document.documentElement.getAttribute('data-ezb-tema') || 'acik'; }
  function temaUygula(t) {
    document.documentElement.setAttribute('data-ezb-tema', t);
    depoYaz('aye_tema', t);
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
    meta.content = t === 'koyu' ? '#0d1020' : '#f4f5fb';
  }
  (function () {
    const kayitli = depoOku('aye_tema');
    const t = kayitli || temaAl() || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'koyu' : 'acik');
    temaUygula(t === 'koyu' ? 'koyu' : 'acik');
  })();
  // ------------------------------------------------------------------ okuma ayarları (yazı tipi, boyut, harf aralığı)
  const OKUMA_YAZILARI = [['atkinson', 'Atkinson (önerilen)'], ['nunito', 'Nunito'], ['sistem', 'Sistem']];
  const OKUMA_BOYUTLARI = ['Küçük', 'Normal', 'Büyük', 'Çok büyük'];
  function okumaAl() {
    const o = depoOku('aye_okuma') || {};
    return {
      yazi: o.yazi === 'nunito' || o.yazi === 'sistem' ? o.yazi : 'atkinson',
      boyut: o.boyut >= 0 && o.boyut <= 3 ? o.boyut : 1,
      genis: !!o.genis
    };
  }
  function yaziYukle(ad) {
    if (ad !== 'nunito' || document.querySelector('link[data-ezb-yazi-yukle]')) return;
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800&display=swap';
    l.setAttribute('data-ezb-yazi-yukle', ad);
    document.head.appendChild(l);
  }
  function okumaUygula(o) {
    const d = document.documentElement;
    if (o.yazi === 'atkinson') d.removeAttribute('data-ezb-yazi'); else d.setAttribute('data-ezb-yazi', o.yazi);
    if (o.boyut === 1) d.removeAttribute('data-ezb-boyut'); else d.setAttribute('data-ezb-boyut', String(o.boyut));
    if (o.genis) d.setAttribute('data-ezb-aralik', 'genis'); else d.removeAttribute('data-ezb-aralik');
    yaziYukle(o.yazi);
    depoYaz('aye_okuma', o);
  }
  yaziYukle(okumaAl().yazi);

  function okumaDugmesi() {
    const sarmal = h('div', { class: 'ezb-okuma-sarmal' });
    let panel = null;
    const dugme = h('button', {
      class: 'ezb-ikon-dugme ezb-okuma-dugme', type: 'button', title: 'Okuma ayarları: yazı tipi, boyut, harf aralığı',
      'aria-label': 'Okuma ayarları', 'aria-expanded': 'false', 'aria-haspopup': 'dialog',
      onclick: function () { if (panel) kapat(); else ac(); }
    }, 'Aa');
    sarmal.appendChild(dugme);
    function disari(e) { if (panel && !sarmal.contains(e.target)) kapat(); }
    function tus(e) { if (e.key === 'Escape' && panel) { kapat(); dugme.focus(); } }
    function kapat() {
      if (panel) panel.remove();
      panel = null;
      dugme.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', disari, true);
      document.removeEventListener('keydown', tus);
    }
    function ac() {
      panel = h('div', { class: 'ezb-okuma-panel', role: 'dialog', 'aria-label': 'Okuma ayarları' });
      sarmal.appendChild(panel);
      panelCiz();
      dugme.setAttribute('aria-expanded', 'true');
      document.addEventListener('pointerdown', disari, true);
      document.addEventListener('keydown', tus);
      const ilk = panel.querySelector('.ezb-filtre.secili');
      if (ilk) ilk.focus();
    }
    function grup(ad, anahtar, liste) {
      const o = okumaAl();
      return h('div', { class: 'ezb-okuma-grup' }, h('span', null, ad),
        h('div', { class: 'ezb-filtreler', role: 'group', 'aria-label': ad }, liste.map(function (x) {
          const s = o[anahtar] === x[0];
          return h('button', {
            type: 'button', class: 'ezb-filtre' + (s ? ' secili' : ''), 'aria-pressed': String(s), 'data-okuma': anahtar + ':' + x[0],
            onclick: function () {
              const y = okumaAl();
              y[anahtar] = x[0];
              okumaUygula(y);
              panelCiz();
              const b = panel.querySelector('[data-okuma="' + anahtar + ':' + x[0] + '"]');
              if (b) b.focus();
            }
          }, x[1]);
        })));
    }
    function panelCiz() {
      panel.textContent = '';
      panel.appendChild(h('h3', null, 'Aa Okuma ayarları'));
      panel.appendChild(grup('Yazı tipi', 'yazi', OKUMA_YAZILARI));
      panel.appendChild(grup('Yazı boyutu', 'boyut', OKUMA_BOYUTLARI.map(function (x, i) { return [i, x]; })));
      panel.appendChild(grup('Harf aralığı', 'genis', [[false, 'Normal'], [true, 'Geniş']]));
      panel.appendChild(h('div', { class: 'ezb-okuma-ornek' }, 'Helikopterler 1923\'te İzmir\'e indi: Il1 O0 bd ğş'));
      panel.appendChild(h('div', { class: 'ezb-soluk ezb-kucuk' },
        'Atkinson Hyperlegible, benzer harfleri (I, l, 1 · O, 0) kolay ayırt etmek için tasarlandı. Hiçbir yazı tipinin ezberi doğrudan artırdığı kanıtlanmadı; en iyisi rahat okuduğunuzdur. Geniş harf aralığı bazı okurlara (ör. disleksi) yardımcı olabilir.'));
    }
    S.temizle.push(kapat);
    return sarmal;
  }

  function temaDugmesi() {
    const koyu = temaAl() === 'koyu';
    return h('button', {
      class: 'ezb-ikon-dugme', type: 'button', title: koyu ? 'Gündüz moduna geç' : 'Gece moduna geç',
      'aria-label': koyu ? 'Gündüz moduna geç' : 'Gece moduna geç',
      onclick: function () {
        const yeni = temaAl() === 'koyu' ? 'acik' : 'koyu';
        temaUygula(yeni);
        this.textContent = yeni === 'koyu' ? '☀️' : '🌙';
        this.title = yeni === 'koyu' ? 'Gündüz moduna geç' : 'Gece moduna geç';
        this.setAttribute('aria-label', this.title);
      }
    }, koyu ? '☀️' : '🌙');
  }

  // ------------------------------------------------------------------ sunucu
  function api(islem, veri) {
    const govde = Object.assign({ action: islem }, veri || {});
    if (S.oturum && S.oturum.token && !govde.token) govde.token = S.oturum.token;
    let istek;
    if (window.EZBER_DEMO) istek = window.EZBER_DEMO(govde);
    else {
      istek = fetch(AYAR.API_URL, {
        method: 'POST', redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(govde)
      }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      });
    }
    return istek.then(function (j) {
      if (!j || typeof j !== 'object') throw hataYap('Sunucudan beklenmeyen bir yanıt geldi.', 'sunucu');
      if (!j.ok) {
        if (j.hata === 'oturum' && islem !== 'giris') { oturumuKapat(j.mesaj); }
        throw hataYap(j.mesaj || 'Bir hata oluştu.', j.hata);
      }
      return j;
    }, function (e) {
      if (e && e.kod) throw e;
      throw hataYap('Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.', 'ag');
    });
  }
  function hataYap(mesaj, kod) { const e = new Error(mesaj); e.kod = kod; return e; }

  function veriKaydet() {
    if (!S.oturum || !S.veri) return;
    depoYaz('aye_veri_' + S.oturum.kullanici, S.veri);
    if (S.veri.ayarlar) depoYaz('aye_ayar', S.veri.ayarlar);
  }

  function veriYenile() {
    const oturum = S.oturum;
    return api('baslangic').then(function (j) {
      // Yanıt gelene kadar çıkış yapıldıysa ya da başka biri girdiyse bu eski yanıtı kullanma
      if (!oturum || S.oturum !== oturum) return j;
      const bekliyordu = !S.veri;
      S.veri = j;
      S.veri.alindi = Date.now();
      veriKaydet();
      const r = rota(), ad = r.ad;
      const yaziyor = document.activeElement && document.activeElement.closest &&
        document.activeElement.closest('input, textarea, .ezb-isaret-alani');
      // Çalışma ya da işaretleme sürerken ekran yeniden çizilmez
      if ((bekliyordu || ad === 'bolumler' || ad === 'bolum' || (ad === 'bugun' && !r.p[0]) || ad === 'calismalarim' || (ad === 'sinav' && !r.p[0])) && !yaziyor && !S.bakis) ciz();
      return j;
    }).catch(function (e) {
      if (e.kod !== 'oturum') bildir(e.message, 'hata');
    });
  }

  function oturumuKapat(mesaj) {
    if (S.oturum) depoYaz('aye_veri_' + S.oturum.kullanici, null);
    S.oturum = null; S.veri = null; S.yonetim = null; S.secim = {}; S.bakis = null; S.gunYapilan = null; S.sinavY = null;
    depoYaz('aye_oturum', null);
    if (mesaj) S.girisMesaji = mesaj;
    if (location.hash && location.hash !== '#/') location.hash = '#/'; // hashchange yeniden çizer
    else ciz();
  }

  // ------------------------------------------------------------------ bildirim, pencere, konfeti
  let bildirimKutusu = null;
  function bildir(mesaj, tur) {
    if (!bildirimKutusu || !document.body.contains(bildirimKutusu)) {
      bildirimKutusu = h('div', { class: 'ezb-bildirimler', role: 'status', 'aria-live': 'polite' });
      document.body.appendChild(bildirimKutusu);
    }
    const b = h('div', { class: 'ezb-bildirim ' + (tur || '') }, mesaj);
    bildirimKutusu.appendChild(b);
    setTimeout(function () { b.style.transition = 'opacity .3s'; b.style.opacity = '0'; }, 3200);
    setTimeout(function () { b.remove(); }, 3600);
  }

  function onayla(baslik, icerik, evet, tehlikeli) {
    return new Promise(function (coz) {
      const onceki = document.activeElement;
      function kapat(sonuc) { document.removeEventListener('keydown', tus); perde.remove(); if (onceki && onceki.focus) onceki.focus(); coz(sonuc); }
      function tus(e) { if (e.key === 'Escape') kapat(false); }
      const evetDugme = h('button', { class: 'ezb-dugme ' + (tehlikeli ? 'tehlike' : 'ana'), type: 'button', onclick: function () { kapat(true); } }, evet || 'Tamam');
      const perde = h('div', { class: 'ezb-perde', onclick: function (e) { if (e.target === perde) kapat(false); } },
        h('div', { class: 'ezb-pencere', role: 'dialog', 'aria-modal': 'true', 'aria-label': baslik },
          h('h3', null, baslik),
          h('div', { class: 'ezb-soluk' }, icerik),
          h('div', { class: 'ezb-satir' },
            h('button', { class: 'ezb-dugme', type: 'button', onclick: function () { kapat(false); } }, 'Vazgeç'),
            evetDugme)));
      document.body.appendChild(perde);
      document.addEventListener('keydown', tus);
      evetDugme.focus();
    });
  }

  function konfeti() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const renkler = ['#5b57e0', '#b05cf0', '#f6c343', '#0f9d58', '#df3b44', '#38bdf8'];
    const k = h('div', { class: 'ezb-konfeti', 'aria-hidden': 'true' });
    for (let i = 0; i < 90; i++) {
      k.appendChild(h('i', {
        style: {
          left: Math.random() * 100 + 'vw', background: renkler[i % renkler.length],
          animationDuration: (1.6 + Math.random() * 1.6) + 's', animationDelay: (Math.random() * 0.4) + 's',
          '--x': (Math.random() * 30 - 15) + 'vw', '--r': (Math.random() * 900 - 450) + 'deg'
        }
      }));
    }
    document.body.appendChild(k);
    setTimeout(function () { k.remove(); }, 3800);
  }

  function sayiSay(el, bas, son) {
    if (!el) return;
    if (bas === son || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { el.textContent = sayi(son); return; }
    const t0 = performance.now(), sure = 900;
    function adim(t) {
      const p = Math.min(1, (t - t0) / sure), e = 1 - Math.pow(1 - p, 3);
      el.textContent = sayi(Math.round(bas + (son - bas) * e));
      if (p < 1) requestAnimationFrame(adim);
    }
    requestAnimationFrame(adim);
  }

  function yukleniyor(yazi) {
    return h('div', { class: 'ezb-yukleniyor' }, h('span', { class: 'ezb-donen', 'aria-hidden': 'true' }), h('div', null, yazi || 'Yükleniyor…'));
  }
  function mesgul(dugme, durum, yazi) {
    if (durum) {
      dugme.dataset.eski = dugme.innerHTML;
      dugme.disabled = true;
      dugme.textContent = '';
      dugme.append(h('span', { class: 'ezb-donen', 'aria-hidden': 'true' }), ' ' + (yazi || 'Bekleyin…'));
    } else if (dugme.dataset.eski !== undefined) {
      dugme.innerHTML = dugme.dataset.eski;
      dugme.disabled = false;
    }
  }

  // ------------------------------------------------------------------ yönlendirme ve iskelet
  function rota() {
    const p = (location.hash || '').replace(/^#\/?/, '').split('/').map(function (x) {
      try { return decodeURIComponent(x); } catch (e) { return x; }
    });
    return { ad: p[0] || 'bolumler', p: p.slice(1), tam: location.hash };
  }
  function git(yol) {
    if (location.hash === '#/' + yol) ciz();
    else location.hash = '#/' + yol;
  }
  function yol() { return Array.prototype.map.call(arguments, function (x) { return encodeURIComponent(x); }).join('/'); }
  window.addEventListener('hashchange', ciz);

  function ciz() {
    S.temizle.splice(0).forEach(function (f) { try { f(); } catch (e) { /* yoksay */ } });
    const r = rota();
    if (r.tam !== S.sonRota) { S.sonRota = r.tam; window.scrollTo(0, 0); }
    kok.textContent = '';
    if (window.EZBER_DEMO_SERIT) kok.appendChild(window.EZBER_DEMO_SERIT());
    if (!AYAR.API_URL && !window.EZBER_DEMO) { kurulumUyarisi(); return; }
    if (!S.oturum) { girisEkrani(); return; }

    const ad = r.ad;
    if (S.bakis && (ad === 'yonetim' || ad === 'kisiler' || ad === 'bakis' || ad === 'sinavlar')) S.bakis = null; // yönetici ekranlarına dönünce bakış biter
    const aktif = ad === 'bolum' || ad === 'calis' ? 'bolumler' : ad === 'sinav' && yonetici() && !S.bakis ? 'sinavlar' : ad;
    const icerik = iskelet(aktif);
    if (!S.veri) { icerik.appendChild(yukleniyor('İçerik yükleniyor…')); return; }
    if (ad === 'bolum') bolumEkrani(icerik, r.p[0]);
    else if (ad === 'calis') calismaEkrani(icerik, r.p[0], r.p[1], r.p[2]);
    else if (ad === 'bugun' && katilimciGibi()) { if (r.p[0] === 'adim') adimEkrani(icerik); else bugunEkrani(icerik); }
    else if (ad === 'calismalarim' && katilimciGibi()) calismalarimEkrani(icerik);
    else if (ad === 'yonetim' && yonetici()) yonetimEkrani(icerik, r.p[0], r.p[1]);
    else if (ad === 'kisiler' && yonetici()) kisilerEkrani(icerik);
    else if (ad === 'bakis' && yonetici()) bakisBaslat(icerik, r.p[0]);
    // Sınav: yalnızca sunucu bu kişiye sınav gönderdiyse (☑ ve Açık); yönetici önizleyebilir
    else if (ad === 'sinav' && (sinavListesi().length || (yonetici() && r.p[0]))) { if (r.p[0]) sinavEkrani(icerik, r.p[0]); else sinavListeEkrani(icerik); }
    else if (ad === 'sinavlar' && yonetici()) sinavYonetimEkrani(icerik, r.p);
    else anaSayfa(icerik);
  }

  function menuOgeleri() {
    if (yonetici() && !S.bakis) return [['bolumler', '📖', 'Bölümler'], ['yonetim', '✏️', 'Boşluklar'], ['kisiler', '👥', 'Katılımcılar'], ['sinavlar', '📝', 'Sınavlar']];
    const m = [['bolumler', '📖', 'Bölümler'], ['bugun', '📅', 'Bugün'], ['calismalarim', '🕒', 'Çalışmalarım']];
    if (sinavListesi().length) m.push(['sinav', '📝', 'Sınav']); // atanmamış kişide hiç görünmez
    return m;
  }

  function iskelet(aktif) {
    const ogeler = menuOgeleri();
    const sec = function (k) { return k === aktif ? 'secili' : ''; };
    const ust = h('header', { class: 'ezb-ust' },
      h('a', { class: 'ezb-logo', href: '#/' }, h('span', { class: 'ezb-logo-isaret', 'aria-hidden': 'true' }, '📖'), h('span', { class: 'ezb-logo-yazi' }, AYAR.SITE_ADI)),
      h('nav', { class: 'ezb-menu', 'aria-label': 'Ana menü' }, ogeler.map(function (o) {
        return h('a', { href: '#/' + o[0], class: sec(o[0]) }, o[1] + ' ' + o[2]);
      })),
      h('div', { class: 'ezb-bosluk-esnek' }),
      yonetici() && !S.bakis ? h('span', { class: 'ezb-rozet-puan', title: 'Yönetici olarak giriş yaptınız' }, '🛡️ Yönetici') : null,
      okumaDugmesi(),
      temaDugmesi(),
      h('button', { class: 'ezb-dugme kucuk', type: 'button', title: 'Çıkış yap', onclick: cikisSor }, '⎋', h('span', { class: 'ezb-cikis-yazi' }, ' Çıkış'))
    );
    const icerik = h('main', { class: 'ezb-icerik', id: 'ezb-icerik' });
    if (S.bakis) {
      icerik.appendChild(h('div', { class: 'aye-bakis-serit', role: 'status' },
        h('span', { class: 'aye-bakis-ikon', 'aria-hidden': 'true' }, '👁️'),
        h('span', { class: 'aye-bakis-yazi' }, 'Gözünden bakıyorsunuz: ', h('b', null, S.bakis.kisi.ad),
          h('small', null, 'Gördüğünüz her şey onun ekranıdır. Denemeleriniz kaydedilmez, renkleri değişmez.')),
        h('a', { class: 'ezb-dugme kucuk', href: '#/kisiler', onclick: function () { S.bakis = null; } }, '✕ Çık')));
    }
    const alt = h('nav', { class: 'ezb-alt-menu', 'aria-label': 'Alt menü' }, ogeler.map(function (o) {
      return h('a', { href: '#/' + o[0], class: sec(o[0]) }, h('span', { 'aria-hidden': 'true' }, o[1]), o[2]);
    }));
    kok.appendChild(h('div', { class: 'ezb' }, ust, icerik,
      h('footer', { class: 'ezb-altbilgi' }, AYAR.SITE_ADI + ' · ' + (S.oturum.ad || S.oturum.kullanici)), alt));
    return icerik;
  }

  function cikisSor() {
    onayla('Çıkış yapılsın mı?', 'Tekrar girmek için kullanıcı adınız ve şifreniz gerekecek.', 'Çıkış yap').then(function (ok) {
      if (ok) oturumuKapat();
    });
  }

  function kurulumUyarisi() {
    kok.appendChild(h('div', { class: 'ezb-giris-sarmal' }, h('div', { class: 'ezb-kart ezb-giris' },
      h('h2', null, '⚙️ Kurulum gerekli'),
      h('p', null, 'Temadaki EZBER_AYARLAR içinde API_URL boş. Google Apps Script web uygulaması adresinizi (…/exec) yazın.'))));
  }

  // ------------------------------------------------------------------ giriş
  function oturumAc(j, karsilama) {
    S.oturum = { token: j.token, kullanici: j.veri.kullanici.kullanici, ad: j.veri.kullanici.ad, rol: j.veri.kullanici.rol };
    S.veri = j.veri;
    S.veri.alindi = Date.now();
    S.bakis = null;
    S.secim = depoOku('aye_secim_' + S.oturum.kullanici) || {};
    depoYaz('aye_oturum', S.oturum);
    veriKaydet();
    bildir(karsilama || 'Hoş geldin, ' + S.oturum.ad + '! 👋', 'basari');
    if (location.hash && location.hash !== '#/') location.hash = '#/'; else ciz();
  }

  function sifreGosterDugmesi(sifre) {
    return h('button', {
      type: 'button', class: 'ezb-sifre-goster', 'aria-label': 'Şifreyi göster', onclick: function () {
        const goster = sifre.type === 'password';
        sifre.type = goster ? 'text' : 'password';
        this.textContent = goster ? '🙈' : '👁️';
        this.setAttribute('aria-label', goster ? 'Şifreyi gizle' : 'Şifreyi göster');
      }
    }, '👁️');
  }

  function girisKabugu(icerik) {
    kok.appendChild(h('div', { class: 'ezb-giris-sarmal' },
      h('div', { class: 'ezb-giris-tema' }, temaDugmesi()),
      h('div', { class: 'ezb-kart ezb-giris' },
        h('div', { class: 'ezb-logo' }, h('span', { class: 'ezb-logo-isaret', 'aria-hidden': 'true' }, '📖'), AYAR.SITE_ADI),
        h('p', { class: 'ezb-giris-slogan' }, AYAR.SLOGAN),
        icerik)));
  }

  function girisKipi(kip) { S.girisKip = kip; S.girisMesaji = null; ciz(); }

  // ------------------------------------------------------------------ hesap oluştur (yalnız katılımcı)
  function kayitEkrani() {
    const hata = h('div', { class: 'ezb-giris-hata', role: 'alert', style: { display: 'none' } });
    const alan = function (id, etiket, girdi, not) {
      return h('div', { class: 'ezb-alan' }, h('label', { for: id }, etiket), girdi, not ? h('small', { class: 'ezb-ipucu-yazi' }, not) : null);
    };
    const adSoyad = h('input', { class: 'ezb-girdi', id: 'ezb-k-ad', name: 'name', autocomplete: 'name', maxlength: '60' });
    const kAd = h('input', { class: 'ezb-girdi', id: 'ezb-k-kullanici', name: 'username', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', maxlength: '30' });
    const sifre = h('input', { class: 'ezb-girdi', id: 'ezb-k-sifre', name: 'new-password', type: 'password', autocomplete: 'new-password', maxlength: '50' });
    const sifre2 = h('input', { class: 'ezb-girdi', id: 'ezb-k-sifre2', type: 'password', autocomplete: 'new-password', maxlength: '50' });
    const dugme = h('button', { class: 'ezb-dugme ana genis', type: 'submit' }, 'Hesabımı Oluştur');
    const goster = function (m) { hata.textContent = m; hata.style.display = ''; };
    const form = h('form', {
      class: 'ezb-kayit-formu',
      onsubmit: function (e) {
        e.preventDefault();
        hata.style.display = 'none';
        const v = { ad: adSoyad.value.trim().replace(/\s+/g, ' '), kullanici: kAd.value.trim(), sifre: sifre.value.trim() };
        if (!v.ad || !v.kullanici || !v.sifre) return goster('Tüm alanları doldurun.');
        if (v.ad.length < 3) { adSoyad.focus(); return goster('Ad soyadınızı yazın.'); }
        if (v.kullanici.length < 3) { kAd.focus(); return goster('Kullanıcı adı en az 3 karakter olmalı.'); }
        if (!/^[A-Za-z0-9ÇĞİÖŞÜçğıöşü._-]+$/.test(v.kullanici)) { kAd.focus(); return goster('Kullanıcı adında boşluk olmasın; harf, rakam, nokta, alt çizgi ve tire kullanabilirsiniz.'); }
        if (v.sifre.length < 4) { sifre.focus(); return goster('Şifre en az 4 karakter olmalı.'); }
        if (v.sifre !== sifre2.value.trim()) { sifre2.focus(); sifre2.select(); return goster('Şifreler aynı değil.'); }
        mesgul(dugme, true, 'Hesap oluşturuluyor…');
        api('kayitOl', v).then(function (j) {
          if (j.bekliyor) {
            S.girisKip = 'giris';
            S.girisRol = 'katilimci';
            S.girisMesaji = null;
            S.girisBilgi = j.mesaj;
            ciz();
            return;
          }
          S.girisKip = 'giris';
          oturumAc(j, 'Hesabın hazır, hoş geldin ' + j.veri.kullanici.ad + '! 🎉');
        }).catch(function (e) {
          mesgul(dugme, false);
          goster(e.message);
          if (e.kod === 'alinmis') { kAd.focus(); kAd.select(); }
        });
      }
    },
      hata,
      alan('ezb-k-ad', 'Ad Soyad', adSoyad, 'Çalışmalarınızda bu ad görünür.'),
      alan('ezb-k-kullanici', 'Kullanıcı adı', kAd, 'Boşluksuz; harf, rakam, nokta, alt çizgi, tire.'),
      alan('ezb-k-sifre', 'Şifre', h('div', { class: 'ezb-sifre-sarmal' }, sifre, sifreGosterDugmesi(sifre)), 'En az 4 karakter.'),
      alan('ezb-k-sifre2', 'Şifre (tekrar)', sifre2),
      dugme,
      h('p', { class: 'ezb-soluk ezb-kucuk ezb-giris-not' }, 'Bu ekran yalnızca katılımcı hesabı açar. Yönetici hesaplarını site sahibi verir.'),
      h('p', { class: 'ezb-giris-gecis' }, 'Zaten hesabınız var mı? ',
        h('button', { type: 'button', class: 'ezb-bag-dugme', onclick: function () { girisKipi('giris'); } }, 'Giriş yapın')));
    girisKabugu(h('div', null, h('h2', { class: 'ezb-kayit-baslik' }, '✨ Hesap Oluştur'), form));
    setTimeout(function () { if (bosOdak()) adSoyad.focus(); }, 30);
  }

  function girisEkrani() {
    if (S.girisKip === 'kayit') { kayitEkrani(); return; }
    let rol = S.girisRol || 'katilimci';
    const hata = h('div', { class: 'ezb-giris-hata', role: 'alert', style: { display: S.girisMesaji ? '' : 'none' } }, S.girisMesaji || '');
    const bilgi = h('div', { class: 'ezb-giris-bilgi', role: 'status', style: { display: S.girisBilgi ? '' : 'none' } }, S.girisBilgi || '');
    S.girisMesaji = null;
    S.girisBilgi = null;
    const kAd = h('input', { class: 'ezb-girdi', id: 'ezb-kullanici', name: 'username', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false' });
    const sifre = h('input', { class: 'ezb-girdi', id: 'ezb-sifre', name: 'password', type: 'password', autocomplete: 'current-password' });
    const dugme = h('button', { class: 'ezb-dugme ana genis', type: 'submit' }, 'Giriş Yap');
    const etiketK = h('label', { for: 'ezb-kullanici' }, 'Kullanıcı adı');
    const etiketS = h('label', { for: 'ezb-sifre' }, 'Şifre');
    const sekmeler = h('div', { class: 'ezb-sekmeler', role: 'tablist' },
      [['katilimci', '🎓 Katılımcı'], ['yonetici', '🛡️ Yönetici']].map(function (x) {
        return h('button', {
          type: 'button', role: 'tab', class: rol === x[0] ? 'secili' : '', 'aria-selected': String(rol === x[0]),
          onclick: function () {
            rol = S.girisRol = x[0];
            sekmeler.querySelectorAll('button').forEach(function (b, i) {
              const s = (i === 0) === (rol === 'katilimci');
              b.classList.toggle('secili', s); b.setAttribute('aria-selected', String(s));
            });
            etiketK.textContent = rol === 'yonetici' ? 'Yönetici kullanıcı adı' : 'Kullanıcı adı';
            etiketS.textContent = rol === 'yonetici' ? 'Yönetici şifre' : 'Şifre';
            altBilgi.replaceChildren.apply(altBilgi, altYazi());
            kAd.focus();
          }
        }, x[1]);
      }));
    const altBilgi = h('div', { class: 'ezb-giris-alt' });
    function altYazi() {
      return rol === 'yonetici'
        ? [h('p', { class: 'ezb-soluk ezb-kucuk ezb-giris-not' }, '🛡️ Yönetici hesaplarını yalnızca site sahibi verir; buradan yönetici hesabı açılamaz.')]
        : [h('p', { class: 'ezb-giris-gecis' }, 'Hesabınız yok mu? ',
          h('button', { type: 'button', class: 'ezb-bag-dugme', onclick: function () { girisKipi('kayit'); } }, 'Hesap oluşturun')),
          h('p', { class: 'ezb-soluk ezb-kucuk ezb-giris-not' }, 'Şifrenizi unuttuysanız yöneticinize başvurun.')];
    }
    altBilgi.replaceChildren.apply(altBilgi, altYazi());
    if (rol === 'yonetici') { etiketK.textContent = 'Yönetici kullanıcı adı'; etiketS.textContent = 'Yönetici şifre'; }
    const form = h('form', {
      onsubmit: function (e) {
        e.preventDefault();
        hata.style.display = 'none';
        if (!kAd.value.trim() || !sifre.value.trim()) { hata.textContent = 'Kullanıcı adı ve şifreyi yazın.'; hata.style.display = ''; return; }
        mesgul(dugme, true, 'Giriş yapılıyor…');
        bilgi.style.display = 'none';
        api('giris', { rol: rol, kullanici: kAd.value.trim(), sifre: sifre.value }).then(function (j) {
          oturumAc(j);
        }).catch(function (e) {
          mesgul(dugme, false);
          hata.textContent = e.message;
          hata.style.display = '';
          sifre.select();
        });
      }
    },
      bilgi,
      hata,
      h('div', { class: 'ezb-alan' }, etiketK, kAd),
      h('div', { class: 'ezb-alan' }, etiketS, h('div', { class: 'ezb-sifre-sarmal' }, sifre, sifreGosterDugmesi(sifre))),
      dugme,
      altBilgi);
    girisKabugu(h('div', null, sekmeler, form));
    setTimeout(function () { if (bosOdak()) kAd.focus(); }, 30);
  }

  // ------------------------------------------------------------------ ana sayfa: bölümler
  function ustBaslik(icerik) {
    const a = (S.veri && S.veri.ayarlar) || {};
    if (a.ustBaslik) {
      icerik.appendChild(h('div', { class: 'aye-kahraman' },
        h('h1', { class: 'aye-ust-baslik', dir: 'auto' }, a.ustBaslik),
        a.altBaslik ? h('p', { class: 'aye-alt-baslik', dir: 'auto' }, a.altBaslik) : null));
    }
  }

  function anaSayfa(icerik) {
    ustBaslik(icerik);
    const liste = bolumler();
    if (katilimciGibi()) sinavKartlari().forEach(function (k) { icerik.appendChild(k); });
    if (liste.length && katilimciGibi()) icerik.appendChild(bugunKarti());
    if (liste.length && yonetici() && !S.bakis) {
      icerik.appendChild(h('a', { class: 'ezb-kart aye-ipucu-karti', href: '#/kisiler' },
        h('span', { class: 'aye-devam-ikon', 'aria-hidden': 'true' }, '👁️'),
        h('span', { class: 'aye-devam-yazi' }, h('b', null, 'Bir katılımcının gözünden bakın'),
          h('span', null, 'Katılımcılar\'da bir kişiye dokunun: onun Bugünün Tekrarı listesini, renklerini ve çalışmalarını onun ekranındaki gibi görürsünüz.')),
        h('span', { class: 'aye-ok', 'aria-hidden': 'true' }, '›')));
    }
    icerik.appendChild(h('div', { class: 'aye-bolum-ust' },
      h('h2', { class: 'ezb-baslik' }, '📖 Bölümler'),
      h('p', { class: 'ezb-alt-baslik' }, liste.length
        ? 'Kendiniz de çalışabilirsiniz: bir bölüm seçin, ayet aralığını işaretleyin ve başlayın.'
        : '')));
    if (!liste.length) {
      icerik.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' },
        h('div', { class: 'ezb-buyuk-ikon', 'aria-hidden': 'true' }, '📭'),
        h('h3', null, 'Henüz içerik yok'),
        h('p', null, yonetici()
          ? 'E-Tablodaki "İçerik" sayfasına bölüm, ayet ve içerik yazın; sayfayı yenileyince burada görünür.'
          : 'Yöneticiniz içerik eklediğinde burada görünecek.')));
      return;
    }
    const son = !yonetici() && depoOku('aye_son_' + S.oturum.kullanici);
    const sonB = son && bolumBul(son.anahtar);
    const sonA = sonB && aralikCoz(sonB, son.aralik);
    if (sonA && CALISMALAR[son.tur]) {
      icerik.appendChild(h('a', { class: 'ezb-kart aye-devam', href: '#/' + yol('calis', sonB.anahtar, son.aralik, son.tur) },
        h('span', { class: 'aye-devam-ikon', 'aria-hidden': 'true' }, CALISMALAR[son.tur].ikon),
        h('span', { class: 'aye-devam-yazi' }, h('small', null, 'Kaldığınız yerden devam edin'),
          h('b', null, bolumAdi(sonB) + ' · ' + aralikYazisi(sonB, sonA[0], sonA[1])),
          h('span', null, CALISMALAR[son.tur].ad)),
        h('span', { class: 'aye-ok', 'aria-hidden': 'true' }, '›')));
    }
    icerik.appendChild(h('div', { class: 'aye-bolumler' }, liste.map(function (b) {
      const o = bolumOzeti(b);
      const ozet = [];
      if (katilimciGibi() && o.calisildi) {
        [1, 2, 3, 4].forEach(function (k) { if (o.kutular[k]) ozet.push(kutuRozeti(k, o.kutular[k], true)); });
        if (o.yildiz) ozet.push(h('span', { class: 'aye-kutu-rozet yildiz kucuk', title: 'Ezberden yazılan ayet' }, '⭐ ' + sayi(o.yildiz)));
      }
      return h('a', { class: 'ezb-kart aye-bolum-karti', href: '#/' + yol('bolum', b.anahtar), 'data-bolum': b.anahtar },
        h('span', { class: 'aye-bolum-no', 'aria-hidden': 'true', dir: 'auto' }, /^\d+$/.test(b.ad) ? b.ad : b.ad.slice(0, 2)),
        h('span', { class: 'aye-bolum-govde' },
          h('b', { class: 'aye-bolum-ad', dir: 'auto' }, bolumAdi(b)),
          h('small', { class: 'ezb-soluk' }, b.ayetler.length + ' ayet' + (o.calisildi && katilimciGibi()
            ? ' · ' + o.calisildi + ' çalışıldı' + (o.bekleyen ? ' · ⏰ ' + o.bekleyen + ' bugün tekrar' : '') : '')),
          ozet.length ? h('span', { class: 'aye-rozetler' }, ozet) : null,
          katilimciGibi() ? renkCubugu(o) : null,
          b.ayetler.length <= 60 ? h('span', { class: 'aye-noktalar', 'aria-hidden': 'true' }, b.ayetler.map(function (a) {
            return h('i', { class: kapsulSinifi(katilimciGibi() ? ayetKaydi(b, a.no) : { kutu: 0 }) });
          })) : null),
        h('span', { class: 'aye-ok', 'aria-hidden': 'true' }, '›'));
    })));
  }

  /** Bölümün renk dağılımı: 🟢 🟡 🟠 🔴 dilimleri soldan sağa. */
  function renkCubugu(o) {
    return h('span', { class: 'aye-renk-cubugu', title: [4, 3, 2, 1].map(function (k) { return KUTU[k].ikon + ' ' + o.kutular[k]; }).join(' · ') + ' · ⚪ ' + o.kutular[0] },
      [4, 3, 2, 1].map(function (k) {
        return o.kutular[k] ? h('i', { class: 'k' + k, style: { width: (o.kutular[k] * 100 / o.toplam) + '%' } }) : null;
      }));
  }

  function seriRozeti() {
    const sr = seriAl();
    const yazi = sr.gun ? '🔥 ' + sr.gun + ' gün' : '🔥 0';
    const ipucu = sr.gun
      ? (sr.bugunCalisildi ? sr.gun + ' gündür aralıksız çalışıyorsunuz.' : 'Bugün bir çalışma yaparsanız seriniz ' + (sr.gun + 1) + ' gün olur.') + (sr.enUzun > sr.gun ? ' En uzun seri: ' + sr.enUzun + ' gün.' : '')
      : 'Bugün bir çalışma yapın, seriniz başlasın.' + (sr.enUzun ? ' En uzun seri: ' + sr.enUzun + ' gün.' : '');
    return h('span', { class: 'aye-seri' + (sr.gun ? ' acik' : '') + (sr.gun && !sr.bugunCalisildi ? ' bekliyor' : ''), title: ipucu, 'data-seri': sr.gun },
      yazi, h('small', null, sr.gun ? (sr.bugunCalisildi ? 'seri' : 'bugün sürdür') : 'seri başlat'));
  }

  /** Ana sayfanın en üstündeki kart: bugün kaç ayet bekliyor, renklere göre; Başla. */
  function bugunKarti() {
    const p = bugununPlani();
    const sayilar = p.gruplar.map(function (g) { return g.liste.length; });
    const bitti = !p.toplam;
    return h('div', { class: 'ezb-kart aye-bugun-karti' + (bitti ? ' bitti' : '') },
      h('div', { class: 'aye-bugun-ust' },
        h('span', { class: 'aye-bugun-ikon', 'aria-hidden': 'true' }, bitti ? '✅' : '📅'),
        h('div', { class: 'aye-bugun-yazi' },
          h('small', null, 'Bugünün Tekrarı'),
          h('b', null, bitti ? (p.bugunYapilan ? 'Bugünlük tamam! 🎉' : 'Bugün bekleyen ayet yok') : p.toplam + ' ayet sizi bekliyor'),
          h('span', null, bitti
            ? (p.yarin ? 'Yarın ' + p.yarin + ' ayet sizi bekliyor.' : 'Bölümlerden yeni ayetler çalışabilirsiniz.')
            : 'Önce ilk defa çalışacaklarınız, sonra zorluğa göre tekrarlar.')),
        seriRozeti()),
      bitti ? null : h('div', { class: 'aye-rozetler' }, sayilar.map(function (n, k) {
        return n ? h('span', { class: 'aye-kutu-rozet k' + k }, h('i', { 'aria-hidden': 'true' }), (k ? KUTU[k].ad : 'İlk defa') + ' ' + n) : null;
      })),
      h('div', { class: 'aye-bugun-dugmeler' },
        bitti ? null : h('a', { class: 'ezb-dugme ana', href: '#/bugun/adim' }, '▶ Başla'),
        h('a', { class: 'ezb-dugme', href: '#/bugun' }, bitti ? '📅 Bugün' : '📋 Listeyi gör')));
  }

  // ------------------------------------------------------------------ bölüm: aralık seçimi
  function bolumEkrani(icerik, anahtar) {
    const b = bolumBul(anahtar);
    if (!b) { bulunamadi(icerik, 'Bu bölüm bulunamadı. E-Tablodan silinmiş ya da adı değişmiş olabilir.'); return; }
    let x = secimAl(b);
    let bekleyen = x && x.bekle ? x.bas : -1; // ilk dokunuştan sonra ikinci dokunuşu bekleyen başlangıç

    icerik.appendChild(h('a', { class: 'ezb-geri', href: '#/' }, '← Bölümler'));
    icerik.appendChild(h('div', { class: 'aye-bolum-ust' },
      h('h1', { class: 'ezb-baslik', dir: 'auto' }, bolumAdi(b)),
      h('p', { class: 'ezb-alt-baslik' }, b.ayetler.length + ' ayet · Ezberleyeceğiniz aralığı seçin: önce ilk ayete, sonra son ayete dokunun.')));

    const izgara = h('div', { class: 'aye-ayet-izgara', role: 'group', 'aria-label': 'Ayetler' });
    const bilgi = h('div', { class: 'aye-secim-bilgi', 'aria-live': 'polite' });
    const onizleme = h('div', { class: 'aye-onizleme' });
    const kartlar = h('div', { class: 'aye-calisma-kartlari' });
    let gizli = false;
    const gizleDugme = h('button', {
      class: 'ezb-dugme kucuk', type: 'button', 'aria-pressed': 'false', onclick: function () {
        gizli = !gizli;
        this.setAttribute('aria-pressed', String(gizli));
        this.textContent = gizli ? '👁️ Metni göster' : '🙈 Metni gizle';
        onizleme.classList.toggle('gizli', gizli);
      }
    }, '🙈 Metni gizle');

    icerik.appendChild(h('div', { class: 'ezb-kart aye-secim-karti' },
      h('div', { class: 'aye-secim-ust' },
        h('b', null, 'Ayet aralığı'),
        h('div', { class: 'ezb-satir' },
          h('button', { class: 'ezb-dugme kucuk', type: 'button', 'data-secim': 'tumu', onclick: function () { sec(0, b.ayetler.length - 1); } }, 'Tümü'),
          h('button', { class: 'ezb-dugme kucuk', type: 'button', 'data-secim': 'temizle', onclick: function () { bekleyen = -1; x = null; secimYaz(b, null); guncelle(); } }, 'Temizle'))),
      izgara, bilgi,
      katilimciGibi() ? renkLejanti() : null));

    icerik.appendChild(h('h2', { class: 'ezb-h2 aye-ara-baslik' }, 'Çalışma türünü seçin'));
    icerik.appendChild(kartlar);
    icerik.appendChild(h('div', { class: 'aye-onizleme-ust' }, h('h2', { class: 'ezb-h2' }, '📖 Seçilen ayetler'), gizleDugme));
    icerik.appendChild(onizleme);

    function sec(bas, son) {
      x = { bas: bas, son: son };
      bekleyen = -1;
      secimYaz(b, x);
      guncelle();
    }
    function dokun(i) {
      if (bekleyen >= 0) { const bas = bekleyen; sec(Math.min(bas, i), Math.max(bas, i)); return; }
      x = { bas: i, son: i, bekle: true };
      bekleyen = i;
      secimYaz(b, x);
      guncelle();
    }
    function guncelle() {
      const odak = document.activeElement && izgara.contains(document.activeElement) ? document.activeElement.dataset.i : null;
      izgara.textContent = '';
      b.ayetler.forEach(function (a, i) {
        const icinde = x && i >= x.bas && i <= x.son;
        const d = katilimciGibi() ? ayetKaydi(b, a.no) : { kutu: 0 };
        const sinif = ['aye-ayet-dugme', kapsulSinifi(d)];
        if (icinde) sinif.push('secili');
        if (x && (i === x.bas || i === x.son) && icinde) sinif.push('uc');
        if (i === bekleyen) sinif.push('bekliyor');
        izgara.appendChild(h('button', {
          type: 'button', class: sinif.join(' '), 'data-i': i, 'data-kutu': d.kutu, 'aria-pressed': String(!!icinde),
          title: ayetAdi(a.no) + (d.x
            ? ' · ' + KUTU[d.kutu].ikon + ' ' + KUTU[d.kutu].ad + ' (' + kutuSiklik(d.kutu).toLowerCase() + ') · ' + vadeYazisi(d) +
              ' · son %' + d.x[1] + ' · ' + d.x[0] + ' kez çalışıldı' + (d.yildiz ? ' · ⭐ ezberden yazıldı' : '')
            : katilimciGibi() ? ' · ⚪ henüz çalışılmadı' : ''),
          onclick: function () { dokun(i); }
        }, a.no));
      });
      if (odak !== null) { const d = izgara.querySelector('[data-i="' + odak + '"]'); if (d) d.focus({ preventScroll: true }); }

      if (!x) {
        bilgi.textContent = 'Henüz ayet seçilmedi. İlk ayete dokunun.';
        bilgi.className = 'aye-secim-bilgi bos';
      } else {
        const n = x.son - x.bas + 1;
        bilgi.className = 'aye-secim-bilgi';
        bilgi.textContent = '';
        bilgi.append(h('b', null, aralikYazisi(b, x.bas, x.son)), ' · ' + n + ' ayet seçildi');
        if (bekleyen >= 0) bilgi.append(h('span', { class: 'ezb-soluk' }, ' — aralık için son ayete dokunun'));
      }

      kartlar.textContent = '';
      const ayetler = x ? b.ayetler.slice(x.bas, x.son + 1) : [];
      Object.keys(CALISMALAR).forEach(function (k) {
        const c = CALISMALAR[k];
        let engel = !x ? 'Önce ayet seçin' : '';
        if (!engel && k === 'siralama' && siraKelimeSayisi(ayetler) < 2) engel = 'Sıralamak için en az iki kelime gerekir';
        const kart = h(engel ? 'div' : 'a', {
          class: 'ezb-kart aye-calisma-karti' + (engel ? ' kapali' : ''), 'data-calisma': k,
          href: engel ? null : '#/' + yol('calis', b.anahtar, aralikYolu(b, x.bas, x.son), k), 'aria-disabled': engel ? 'true' : null
        },
          h('span', { class: 'aye-calisma-ikon', 'aria-hidden': 'true' }, c.ikon),
          h('span', { class: 'aye-calisma-yazi' }, h('b', null, c.ad), h('span', null, engel || c.aciklama)),
          h('span', { class: 'aye-ok', 'aria-hidden': 'true' }, '›'));
        kartlar.appendChild(kart);
      });

      onizleme.textContent = '';
      if (!ayetler.length) onizleme.appendChild(h('p', { class: 'ezb-soluk' }, 'Seçtiğiniz ayetler burada görünür; çalışmaya başlamadan önce okuyabilirsiniz.'));
      ayetler.forEach(function (a) {
        onizleme.appendChild(h('div', { class: 'aye-ayet' },
          h('span', { class: 'aye-ayet-no' }, a.no),
          satirliEkle(h('div', { class: 'aye-metin', dir: 'auto' }), a.metin)));
      });
    }
    guncelle();
  }

  function renkLejanti() {
    return h('div', { class: 'aye-lejant ezb-kucuk ezb-soluk' },
      [0, 1, 2, 3, 4].map(function (k) {
        return h('span', null, h('i', { class: 'k' + k }), k ? KUTU[k].ad + ' · ' + kutuSiklik(k).toLowerCase() : 'Yeni');
      }),
      h('span', null, '⭐ Ezberden yazıldı'),
      h('span', null, '⏰ Tekrar günü geldi'));
  }

  function bulunamadi(icerik, yazi) {
    icerik.appendChild(h('a', { class: 'ezb-geri', href: '#/' }, '← Bölümler'));
    icerik.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('div', { class: 'ezb-buyuk-ikon' }, '🔎'), h('p', null, yazi)));
  }

  // ------------------------------------------------------------------ Bugünün Tekrarı
  function grupEtiketi(kutu) {
    return h('span', { class: 'aye-kutu-rozet k' + kutu }, h('i', { 'aria-hidden': 'true' }),
      kutu ? KUTU[kutu].ad + ' · ' + kutuSiklik(kutu).toLowerCase() : 'İlk defa');
  }
  function nolarYazisi(ayetler) {
    if (ayetler.length === 1) return ayetAdi(ayetler[0].no);
    const nolar = ayetler.map(function (a) { return a.no; });
    return nolar.join(', ') + (nolar.every(function (n) { return /^\d+$/.test(n); }) ? '. ayetler' : '');
  }

  /** Bugün çalışılacakların listesi: önce ilk defa, sonra 🔴 → 🟢; her grubun içi karışık. */
  function bugunEkrani(icerik) {
    const p = bugununPlani();
    icerik.appendChild(h('div', { class: 'aye-bolum-ust aye-yonetim-ust' },
      h('div', null,
        h('h1', { class: 'ezb-baslik' }, '📅 Bugünün Tekrarı'),
        h('p', { class: 'ezb-alt-baslik' }, 'Bugün çalışacaklarınız bunlar. Önce ilk defa çalışacaklarınız, ardından zorluğa göre tekrarlar gelir (🔴 → 🟢). Her grubun sırası her gün karışık.')),
      seriRozeti()));
    if (!p.toplam) {
      icerik.appendChild(bittiKarti(p));
    } else {
      icerik.appendChild(h('div', { class: 'aye-bugun-dugmeler ust' },
        h('a', { class: 'ezb-dugme ana', href: '#/bugun/adim', 'data-bugun': 'basla' }, '▶ Başla · ' + p.toplam + ' ayet')));
      p.gruplar.forEach(function (g) {
        if (!g.liste.length) return;
        const tur = adimTuru({ kutu: g.kutu, ogeler: g.liste });
        const bolumde = [], dizin = {};
        g.liste.forEach(function (x) {
          if (!dizin[x.b.anahtar]) { dizin[x.b.anahtar] = { b: x.b, ogeler: [] }; bolumde.push(dizin[x.b.anahtar]); }
          dizin[x.b.anahtar].ogeler.push(x);
        });
        icerik.appendChild(h('section', { class: 'ezb-kart aye-bugun-grup k' + g.kutu, 'data-grup': g.kutu },
          h('div', { class: 'aye-bugun-grup-ust' },
            grupEtiketi(g.kutu),
            h('b', null, g.liste.length + ' ayet'),
            h('span', { class: 'ezb-soluk ezb-kucuk' }, CALISMALAR[tur].ikon + ' ' + CALISMALAR[tur].ad + (g.kutu <= 1 ? ' · 🔊 3 kez sesli okuma' : ''))),
          bolumde.map(function (x) {
            return h('div', { class: 'aye-bugun-bolum' },
              h('span', { class: 'aye-bugun-bolum-ad', dir: 'auto' }, bolumAdi(x.b)),
              h('span', { class: 'aye-bugun-ayetler' }, x.ogeler.map(function (o) {
                return h('span', { class: 'aye-kapsul ' + kapsulSinifi(g.kutu ? ayetKaydi(o.b, o.a.no) : { kutu: 0 }), title: ayetAdi(o.a.no) }, o.a.no);
              })));
          })));
      });
      if (p.ertelenen) {
        icerik.appendChild(h('p', { class: 'ezb-bilgi-kutusu' }, '⏳ ' + p.ertelenen + ' tekrar ayeti yarına kaldı (günlük en çok ' + (ayarlar().gunlukTekrar || 30) + ' tekrar). Birikme varken yeni ayet eklenmez.'));
      }
    }
    icerik.appendChild(h('details', { class: 'ezb-kart aye-nasil' },
      h('summary', null, 'ℹ️ Renkler nasıl değişir?'),
      h('ul', null,
        h('li', null, [1, 2, 3, 4].map(function (k) { return KUTU[k].ikon + ' ' + kutuSiklik(k).toLowerCase(); }).join(' · ')),
        h('li', null, 'İlk defa çalışılan ayet 🔴 olur.'),
        h('li', null, 'Tekrar günü gelmiş ayeti %' + esik() + ' ve üstü yaparsanız bir üst renge çıkar. Günü gelmeden yapılan çalışma rengi yükseltmez.'),
        h('li', null, '%' + (ayarlar().ortaEsik || 60) + '–' + (esik() - 1) + ': bir alt renge iner · %' + (ayarlar().ortaEsik || 60) + ' altı: 🔴\'ye döner.'),
        h('li', null, '✍️ Ezberden yazma isteğe bağlıdır: %' + esik() + ' ve üstü ayete ⭐ verir. Ayet 🔴\'ye düşerse ⭐ silinir.'))));
  }

  function bittiKarti(p) {
    return h('div', { class: 'ezb-kart ezb-bos-durum aye-bitti' },
      h('div', { class: 'ezb-buyuk-ikon', 'aria-hidden': 'true' }, p.bugunYapilan ? '🎉' : '🌿'),
      h('h2', null, p.bugunYapilan ? 'Bugünlük tamam!' : 'Bugün bekleyen ayet yok'),
      h('p', null, p.yarin ? 'Yarın ' + p.yarin + ' ayet sizi bekliyor.' : 'Bölümlerden kendiniz de ayet seçip çalışabilirsiniz.'),
      seriRozeti(),
      h('div', { class: 'aye-sonuc-dugmeler' },
        h('a', { class: 'ezb-dugme ana', href: '#/' }, '📖 Bölümler'),
        h('a', { class: 'ezb-dugme', href: '#/calismalarim' }, '🕒 Çalışmalarım')));
  }

  /** Bugünün Tekrarı akışı: Oku → Devam et → Çalış → Sonuç (renk değişimi) → Devam et → sıradaki adım. */
  function adimEkrani(icerik) {
    icerik.appendChild(h('a', { class: 'ezb-geri', href: '#/bugun' }, '← Bugünün Tekrarı'));
    const alan = h('div', { class: 'aye-adim-alani' });
    icerik.appendChild(alan);
    adimCiz(alan);
  }

  function adimCiz(alan) {
    if (!document.body.contains(alan)) return;
    alan.textContent = '';
    window.scrollTo(0, 0);
    const p = bugununPlani();
    if (!p.adimlar.length) {
      alan.appendChild(bittiKarti(p));
      if (p.bugunYapilan) konfeti();
      return;
    }
    okuCiz(alan, p.adimlar[0], p);
  }

  function okuCiz(alan, adim, p) {
    const ayetler = adim.ogeler.map(function (x) { return x.a; });
    const tur = adimTuru(adim);
    const sesli = adim.kutu <= 1;
    const HEDEF = 3;
    let okunan = 0;
    alan.appendChild(h('div', { class: 'aye-adim-ust' }, grupEtiketi(adim.kutu),
      h('span', { class: 'aye-sayac' }, 'Bugün kalan: ' + p.toplam + ' ayet')));
    alan.appendChild(h('h1', { class: 'ezb-baslik' }, '📖 Önce okuyun'));
    alan.appendChild(h('p', { class: 'ezb-alt-baslik' }, h('span', { dir: 'auto' }, bolumAdi(adim.b)), ' · ' + nolarYazisi(ayetler)));
    alan.appendChild(h('p', { class: 'aye-yonerge' }, sesli
      ? '🔊 Ayetleri sesli okuyun. Her okuyuşta aşağıdaki düğmeye dokunun; ' + HEDEF + ' kez okuyunca devam edin.'
      : 'Ayetleri okuyup hatırlayın. Hazır olunca devam edin: ardından ' + CALISMALAR[tur].ikon + ' ' + CALISMALAR[tur].ad + ' gelecek.'));
    alan.appendChild(h('div', { class: 'ezb-kart aye-metin-kutusu aye-oku-metin' }, adim.ogeler.map(function (x) {
      const d = adim.kutu ? ayetKaydi(x.b, x.a.no) : { kutu: 0 };
      return h('div', { class: 'aye-ayet', 'data-a': x.a.no },
        h('span', { class: 'aye-kapsul ' + kapsulSinifi(d) }, x.a.no),
        satirliEkle(h('div', { class: 'aye-metin', dir: 'auto' }), x.a.metin));
    })));
    const devam = h('button', {
      class: 'ezb-dugme' + (sesli ? '' : ' ana'), type: 'button', 'data-akis': 'oku-devam',
      onclick: function () { calisCiz(alan, adim, tur, false); }
    }, 'Devam et → ' + CALISMALAR[tur].ikon + ' ' + CALISMALAR[tur].ad);
    const sesliDugme = sesli ? h('button', {
      class: 'ezb-dugme aye-sesli', type: 'button', 'data-akis': 'sesli', onclick: function () {
        if (okunan >= HEDEF) return;
        okunan++;
        sesliYaz();
        if (okunan >= HEDEF) { devam.classList.add('ana'); devam.focus(); }
      }
    }) : null;
    function sesliYaz() {
      sesliDugme.textContent = okunan >= HEDEF ? '✓ ' + HEDEF + ' kez sesli okudunuz' : '🔊 Sesli okudum (' + okunan + '/' + HEDEF + ')';
      sesliDugme.classList.toggle('tamam', okunan >= HEDEF);
      sesliDugme.setAttribute('aria-label', 'Sesli okudum, ' + okunan + ' / ' + HEDEF);
    }
    if (sesli) sesliYaz();
    alan.appendChild(h('div', { class: 'aye-oku-dugmeler' }, sesliDugme, devam));
  }

  function calisCiz(alan, adim, tur, ekstra) {
    alan.textContent = '';
    window.scrollTo(0, 0);
    const ayetler = adim.ogeler.map(function (x) { return x.a; });
    calismaKur(alan, {
      b: adim.b, ayetler: ayetler, tur: tur,
      ust: h('div', { class: 'aye-adim-ust' }, grupEtiketi(adim.kutu),
        ekstra ? h('span', { class: 'aye-kutu-rozet yildiz' }, '⭐ İsteğe bağlı') : null),
      altBaslik: [h('span', { dir: 'auto' }, bolumAdi(adim.b)), ' · ' + nolarYazisi(ayetler)],
      akis: {
        bitti: function () {
          if (ekstra) return;
          // Kayıt gelmeden "Devam et"e basılsa da aynı adım yeniden gelmesin
          const y = oturumYapilanlari();
          adim.ogeler.forEach(function (x) { y[x.k] = x.kutu ? 'tekrar' : 'yeni'; });
        },
        devam: function () { adimCiz(alan); },
        ekstra: function () { calisCiz(alan, adim, 'tamamlama', true); }
      }
    });
  }

  // ------------------------------------------------------------------ yönetici: katılımcının gözüyle
  function bakisBaslat(icerik, kullanici) {
    const y = yukleniyor('Katılımcının ekranı hazırlanıyor…');
    icerik.appendChild(y);
    api('kisiVerisi', { kullanici: kullanici || '' }).then(function (j) {
      j.alindi = Date.now();
      S.bakis = j;
      S.gunYapilan = null;
      location.hash = '#/';
    }, function (e) {
      y.remove();
      icerik.appendChild(h('p', { class: 'ezb-uyari-yazi' }, e.message));
      icerik.appendChild(h('a', { class: 'ezb-dugme', href: '#/kisiler' }, '← Katılımcılar'));
    });
  }

  // ------------------------------------------------------------------ çalışma ekranı
  function calismaEkrani(icerik, anahtar, aralik, tur) {
    const b = bolumBul(anahtar);
    const ar = b && aralikCoz(b, aralik || '');
    if (!b || !ar || !CALISMALAR[tur]) { bulunamadi(icerik, 'Bu çalışma bulunamadı. Bölümden yeniden seçin.'); return; }
    if (!yonetici()) depoYaz('aye_son_' + S.oturum.kullanici, { anahtar: b.anahtar, aralik: aralik, tur: tur });
    secimYaz(b, { bas: ar[0], son: ar[1] });
    icerik.appendChild(h('a', { class: 'ezb-geri', href: '#/' + yol('bolum', b.anahtar) }, '← ' + bolumAdi(b)));
    calismaKur(icerik, {
      b: b, ayetler: b.ayetler.slice(ar[0], ar[1] + 1), tur: tur, aralik: aralik,
      altBaslik: [h('span', { dir: 'auto' }, bolumAdi(b)), ' · ' + aralikYazisi(b, ar[0], ar[1])]
    });
  }

  /** Bir çalışmayı kurar ve başlatır. o: { b, ayetler, tur, altBaslik, aralik?, akis?, ust? } */
  function calismaKur(icerik, o) {
    const c = CALISMALAR[o.tur];
    const ilerlemeCubugu = h('span', { style: { width: '0%' } });
    const sayac = h('span', { class: 'aye-sayac' });
    icerik.appendChild(h('div', { class: 'aye-calis-ust' },
      h('div', null,
        o.ust || null,
        h('h1', { class: 'ezb-baslik' }, c.ikon + ' ' + c.ad),
        h('p', { class: 'ezb-alt-baslik' }, o.altBaslik)),
      sayac));
    icerik.appendChild(h('div', { class: 'ezb-cubuk aye-calis-cubuk' }, ilerlemeCubugu));
    const govde = h('div', { class: 'aye-calis-govde' });
    icerik.appendChild(govde);

    const baslama = Date.now();
    const C = {
      b: o.b, ayetler: o.ayetler, tur: o.tur, govde: govde, akis: o.akis || null,
      ilerle: function (n, t, yazi) {
        ilerlemeCubugu.style.width = (t ? Math.round(n * 100 / t) : 0) + '%';
        sayac.textContent = yazi || (n + ' / ' + t);
      },
      bitir: function (sonuc) { sonuc.sure = Math.round((Date.now() - baslama) / 1000); sonucEkrani(icerik, C, sonuc, o.aralik); }
    };
    if (o.tur === 'bosluk') boslukCalismasi(C);
    else if (o.tur === 'siralama') siralamaCalismasi(C);
    else tamamlamaCalismasi(C);
    return C;
  }

  // ---------- 1) Boşlukları doldurun
  /** Yöneticinin seçtiği boşluklar; seçilmemişse 3+ harfli kelimelerin yaklaşık dörtte biri (her seferinde farklı). */
  function ayetBosluklari(a) {
    if (a.konumlar && a.konumlar.length) {
      return a.konumlar.map(function (k) { return { s: k[0], e: k[1], cevap: a.metin.slice(k[0], k[1]) }; });
    }
    const adaylar = kelimeKonumlari(a.metin).filter(function (k) { return k.harf >= 3; });
    const liste = adaylar.length ? adaylar : kelimeKonumlari(a.metin);
    if (!liste.length) return [];
    const n = Math.max(1, Math.round(liste.length / 4));
    return karistir(liste).slice(0, n).sort(function (x, y) { return x.s - y.s; })
      .map(function (k) { return { s: k.s, e: k.e, cevap: a.metin.slice(k.s, k.e) }; });
  }
  function kelimeKonumlari(metin) {
    const sonuc = [];
    const re = /[\p{L}\p{M}\p{N}]+/gu;
    let m;
    while ((m = re.exec(metin))) sonuc.push({ s: m.index, e: m.index + m[0].length, harf: m[0].replace(/\p{M}/gu, '').length });
    return sonuc;
  }

  function boslukCalismasi(C) {
    const bosluklar = []; // { ai, s, e, cevap, dolu, hata, ipucu, el }
    const ayetler = C.ayetler.map(function (a, ai) {
      const liste = ayetBosluklari(a).map(function (x) { return Object.assign(x, { ai: ai, dolu: false, hata: 0, ipucu: false }); });
      liste.forEach(function (x) { bosluklar.push(x); });
      return { a: a, bosluklar: liste, havuz: null };
    });
    if (!bosluklar.length) { C.govde.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, 'Bu ayetlerde boşluk yapılacak kelime yok.')); return; }
    const toplamCevap = bosluklar.map(function (x) { return x.cevap; });
    let etkin = 0;

    C.govde.appendChild(h('p', { class: 'aye-yonerge' }, '👆 Sıradaki boşluğa uygun kelimeyi aşağıdan seçin. İsterseniz başka bir boşluğa dokunarak sırayı değiştirebilirsiniz.'));
    const metinKutusu = h('div', { class: 'ezb-kart aye-metin-kutusu' });
    C.govde.appendChild(metinKutusu);
    ayetler.forEach(function (A, ai) {
      const metin = h('div', { class: 'aye-metin', dir: 'auto' });
      let bas = 0;
      A.bosluklar.forEach(function (x) {
        if (x.s > bas) satirliEkle(metin, A.a.metin.slice(bas, x.s));
        const i = bosluklar.indexOf(x);
        x.el = h('button', {
          type: 'button', class: 'aye-bosluk', 'data-i': i, 'aria-label': (i + 1) + '. boşluk',
          style: { minWidth: Math.max(3, Math.min(14, x.cevap.length)) + 'ch' },
          onclick: function () { if (!x.dolu) { etkin = i; ciz(); } }
        });
        metin.appendChild(x.el);
        bas = x.e;
      });
      if (bas < A.a.metin.length) satirliEkle(metin, A.a.metin.slice(bas));
      A.el = h('div', { class: 'aye-ayet', 'data-a': A.a.no }, h('span', { class: 'aye-ayet-no' }, A.a.no), metin);
      metinKutusu.appendChild(A.el);
    });
    const havuzEl = h('div', { class: 'aye-havuz-ic', role: 'group', 'aria-label': 'Kelimeler' });
    const ipucuDugme = h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: goster }, '💡 Göster');
    const havuzKart = h('div', { class: 'ezb-kart aye-havuz' },
      h('div', { class: 'aye-havuz-ust' }, h('b', { class: 'aye-havuz-baslik' }), ipucuDugme),
      havuzEl);
    C.govde.appendChild(havuzKart);
    /** Etkin ayet üstteki menünün ya da alttaki (yapışkan) kelime kutusunun arkasında kalmasın. */
    function gorunurYap(el, yumusak) {
      if (!el || !document.body.contains(el)) return;
      const r = el.getBoundingClientRect();
      const alt = Math.min(window.innerHeight, havuzKart.getBoundingClientRect().top) - 8;
      if (r.top < 70 || r.bottom > alt) el.scrollIntoView({ block: 'start', behavior: yumusak ? 'smooth' : 'auto' });
    }

    /** Ayetin kelime havuzu: o ayetin boşlukları + yanıltıcı kelimeler (aralıktaki başka boşluklardan ya da ayetin diğer kelimelerinden). */
    function havuz(ai) {
      const A = ayetler[ai];
      if (A.havuz) return A.havuz;
      const kendi = A.bosluklar.map(function (x) { return x.cevap; });
      const yasak = {};
      kendi.forEach(function (c) { yasak[kelimeSade(c)] = true; });
      const adaylar = [];
      toplamCevap.concat(kelimeKonumlari(A.a.metin).filter(function (k) { return k.harf >= 3; }).map(function (k) { return A.a.metin.slice(k.s, k.e); }))
        .forEach(function (c) { const s = kelimeSade(c); if (s && !yasak[s]) { yasak[s] = true; adaylar.push(c); } });
      const celdirici = karistir(adaylar).slice(0, Math.max(0, Number(AYAR.CELDIRICI_SAYISI) || 0));
      A.havuz = karistir(kendi.map(function (c) { return { yazi: c, kullanildi: false }; })
        .concat(celdirici.map(function (c) { return { yazi: c, kullanildi: false, celdirici: true }; })));
      return A.havuz;
    }

    function ciz() {
      const odakYazi = document.activeElement && havuzEl.contains(document.activeElement) ? document.activeElement.dataset.k : null;
      const x = bosluklar[etkin];
      bosluklar.forEach(function (y, i) {
        y.el.className = 'aye-bosluk' + (y.dolu ? (y.ipucu ? ' ipucu' : y.hata ? ' duzeltildi' : ' dogru') : '') + (i === etkin && !y.dolu ? ' etkin' : '');
        y.el.textContent = y.dolu ? satirsiz(y.cevap) : '';
        y.el.disabled = y.dolu;
      });
      ayetler.forEach(function (A, ai) { A.el.classList.toggle('etkin', !!x && x.ai === ai); });
      const doluSay = bosluklar.filter(function (y) { return y.dolu; }).length;
      C.ilerle(doluSay, bosluklar.length, doluSay + ' / ' + bosluklar.length + ' boşluk');
      havuzEl.textContent = '';
      if (!x) return;
      havuzEl.closest('.aye-havuz').querySelector('.aye-havuz-baslik').textContent = ayetAdi(ayetler[x.ai].a.no) + ' · ' + (bosluklar.indexOf(x) + 1) + '. boşluk için kelime seçin';
      havuz(x.ai).forEach(function (k, ki) {
        if (k.kullanildi) return;
        havuzEl.appendChild(h('button', {
          type: 'button', class: 'aye-kelime', 'data-k': ki, dir: 'auto',
          onclick: function () { sec(k, this); }
        }, satirsiz(k.yazi)));
      });
      if (odakYazi !== null) {
        const d = havuzEl.querySelector('[data-k="' + odakYazi + '"]') || havuzEl.querySelector('.aye-kelime');
        if (d) d.focus({ preventScroll: true });
      }
    }
    function sec(k, el) {
      const x = bosluklar[etkin];
      if (!x || x.dolu) return;
      if (kelimeSade(k.yazi) === kelimeSade(x.cevap)) {
        x.dolu = true;
        k.kullanildi = true;
        yerlesti(x);
      } else {
        x.hata++;
        el.classList.remove('ezb-salla', 'yanlis');
        void el.offsetWidth;
        el.classList.add('ezb-salla', 'yanlis');
        x.el.classList.remove('ezb-salla');
        void x.el.offsetWidth;
        x.el.classList.add('ezb-salla');
        if (x.hata >= 2) ipucuDugme.classList.add('vurgu');
      }
    }
    function goster() {
      const x = bosluklar[etkin];
      if (!x || x.dolu) return;
      x.dolu = true;
      x.ipucu = true;
      const k = havuz(x.ai).filter(function (k) { return !k.kullanildi && kelimeSade(k.yazi) === kelimeSade(x.cevap); })[0];
      if (k) k.kullanildi = true;
      yerlesti(x);
    }
    function yerlesti(x) {
      ipucuDugme.classList.remove('vurgu');
      const A = ayetler[x.ai];
      if (A.bosluklar.every(function (y) { return y.dolu; })) A.havuz.forEach(function (k) { k.kullanildi = true; });
      // Sıradaki boş: önce bu boşluktan sonrakiler, sonra baştakiler
      let sonraki = -1;
      for (let i = 1; i <= bosluklar.length; i++) {
        const j = (etkin + i) % bosluklar.length;
        if (!bosluklar[j].dolu) { sonraki = j; break; }
      }
      if (sonraki < 0) {
        ciz();
        const sonuclar = ayetler.map(function (A) {
          return { a: A.a.no, d: A.bosluklar.filter(dogruMu).length, t: A.bosluklar.length };
        });
        const yanlis = bosluklar.filter(function (y) { return !dogruMu(y); }).map(function (y) { return satirsiz(y.cevap); });
        setTimeout(function () {
          C.bitir({
            dogru: bosluklar.filter(dogruMu).length, toplam: bosluklar.length, ayetSonuclari: sonuclar,
            ayrinti: yanlis.length ? 'Zorlanılan: ' + yanlis.join(', ') : 'Hepsi ilk denemede doğru',
            yanlislar: yanlis
          });
        }, 450);
        return;
      }
      const ayetDegisti = bosluklar[sonraki].ai !== x.ai;
      etkin = sonraki;
      ciz();
      if (ayetDegisti) gorunurYap(ayetler[bosluklar[sonraki].ai].el, true);
    }
    function dogruMu(y) { return y.dolu && !y.hata && !y.ipucu; }
    ciz();
    setTimeout(function () { const x = bosluklar[etkin]; if (x) gorunurYap(ayetler[x.ai].el, false); }, 60);
  }

  // ---------- 2) Kelime sıralaması
  const CUMLE_SONU = /[.!?؟۔…]["'’”»)\]]*$/;
  const ARA_SONU = /[,;:،؛]["'’”»)\]]*$/;
  const ADIM_EN_FAZLA = 18; // bir seferde dizilecek en fazla kelime; uzun ayetler satır/cümle/virgül sonlarından bölünür

  /** Ayetin kelimeleri: { w, sade, satirSonu }. Yalnız işaretten oluşan parçalar ("—" gibi) komşu kelimeye eklenir. */
  function siraKelimeleri(metin) {
    const k = [];
    let onEk = '';
    satirlar(metin).forEach(function (satir, si, tum) {
      kelimeler(satir).forEach(function (w) {
        const sd = kelimeSade(w);
        if (!sd) {
          if (k.length && !k[k.length - 1].satirSonu) k[k.length - 1].w += ' ' + w; else onEk += w + ' ';
          return;
        }
        k.push({ w: onEk + w, sade: sd, satirSonu: false });
        onEk = '';
      });
      if (k.length && si < tum.length - 1) k[k.length - 1].satirSonu = true;
    });
    if (onEk && k.length) k[k.length - 1].w += ' ' + onEk.trim();
    if (k.length) k[k.length - 1].satirSonu = false;
    return k;
  }
  function siraKelimeSayisi(ayetler) {
    return ayetler.reduce(function (t, a) { return t + siraKelimeleri(a.metin).length; }, 0);
  }
  /** Her ayet bir adım; çok uzun ayetler satır/cümle sonlarından (yoksa virgülden) en fazla ~18 kelimelik parçalara bölünür. */
  function siraAdimlari(ayetler) {
    const adimlar = [];
    ayetler.forEach(function (a) {
      const k = siraKelimeleri(a.metin);
      const parcalar = [];
      let bas = 0;
      while (bas < k.length) {
        let son = k.length;
        if (k.length - bas > ADIM_EN_FAZLA) {
          const ust = bas + ADIM_EN_FAZLA, enAz = bas + Math.ceil(ADIM_EN_FAZLA / 2);
          const kesBul = function (f) { for (let i = ust - 1; i >= enAz - 1; i--) if (f(k[i])) return i + 1; return -1; };
          son = kesBul(function (x) { return x.satirSonu || CUMLE_SONU.test(x.w); });
          if (son < 0) son = kesBul(function (x) { return ARA_SONU.test(x.w); });
          if (son < 0) son = ust;
          if (k.length - son < 4) son = k.length; // sona birkaç kelimelik artık kalmasın
        }
        parcalar.push(k.slice(bas, son));
        bas = son;
      }
      parcalar.forEach(function (p, i) {
        adimlar.push({ a: a.no, kelimeler: p, parca: parcalar.length > 1 ? (i + 1) + '/' + parcalar.length : '' });
      });
    });
    return adimlar;
  }

  function siralamaCalismasi(C) {
    const adimlar = siraAdimlari(C.ayetler);
    const toplam = adimlar.reduce(function (t, A) { return t + A.kelimeler.length; }, 0);
    if (toplam < 2) { C.govde.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, 'Sıralanacak kadar kelime yok.')); return; }
    adimlar.forEach(function (A) {
      A.sira = 0;
      A.kelimeler.forEach(function (x, i) { x.i = i; x.hata = 0; x.ipucu = false; x.yerde = false; });
      let k = karistir(A.kelimeler);
      for (let d = 0; d < 5 && A.kelimeler.length > 1 && k.every(function (x, i) { return x === A.kelimeler[i]; }); d++) k = karistir(A.kelimeler);
      A.karisik = k;
    });
    let ai = 0, yerlesen = 0;

    C.govde.appendChild(h('p', { class: 'aye-yonerge' }, '👆 Kelimeleri doğru sırayla seçin: ayetin ilk kelimesinden başlayarak sıradaki kelimeye dokunun.'));
    const dizilen = h('div', { class: 'ezb-kart aye-metin-kutusu aye-dizilen-metin', 'aria-live': 'polite' });
    const havuzEl = h('div', { class: 'aye-havuz-ic', role: 'group', 'aria-label': 'Karışık kelimeler' });
    const baslik = h('b', { class: 'aye-havuz-baslik' });
    const ipucuDugme = h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: goster }, '💡 Sıradakini göster');
    const havuzKart = h('div', { class: 'ezb-kart aye-havuz aye-havuz-statik' }, h('div', { class: 'aye-havuz-ust' }, baslik, ipucuDugme), havuzEl);
    C.govde.appendChild(dizilen);
    C.govde.appendChild(havuzKart);

    function ciz() {
      C.ilerle(yerlesen, toplam, yerlesen + ' / ' + toplam + ' kelime');
      dizilen.textContent = '';
      let oncekiAyet = null, metin = null, kutu = null;
      adimlar.slice(0, ai + 1).forEach(function (A, j) {
        if (A.a !== oncekiAyet) {
          metin = h('div', { class: 'aye-metin', dir: 'auto' });
          kutu = h('div', { class: 'aye-ayet', 'data-a': A.a }, h('span', { class: 'aye-ayet-no' }, A.a), metin);
          dizilen.appendChild(kutu);
          oncekiAyet = A.a;
        }
        if (j === ai) kutu.classList.add('etkin');
        A.kelimeler.slice(0, A.sira).forEach(function (x) {
          metin.appendChild(h('span', { class: 'aye-dizilen-kelime ' + (x.ipucu ? 'ipucu' : x.hata ? 'duzeltildi' : 'dogru') }, x.w));
          metin.appendChild(x.satirSonu ? document.createElement('br') : document.createTextNode(' '));
        });
        if (j === ai && A.sira < A.kelimeler.length) metin.appendChild(h('span', { class: 'aye-imlec', 'aria-hidden': 'true' }));
      });
      const A = adimlar[ai];
      baslik.textContent = ayetAdi(A.a) + (A.parca ? ' (' + A.parca + ')' : '') + ' · sıradaki kelimeyi seçin';
      const odak = document.activeElement && havuzEl.contains(document.activeElement);
      havuzEl.textContent = '';
      A.karisik.forEach(function (x) {
        if (x.yerde) return;
        havuzEl.appendChild(h('button', { type: 'button', class: 'aye-kelime', dir: 'auto', 'data-i': x.i, onclick: function () { sec(x, this); } }, x.w));
      });
      if (odak) { const d = havuzEl.querySelector('.aye-kelime'); if (d) d.focus({ preventScroll: true }); }
    }
    /** Dizilen ayet ve kelime kutusu birlikte görünsün. */
    function gorunurYap(yumusak) {
      const el = dizilen.querySelector('.aye-ayet.etkin');
      if (!el || !document.body.contains(el)) return;
      const r = el.getBoundingClientRect(), hk = havuzKart.getBoundingClientRect();
      const altMenu = document.querySelector('.ezb-alt-menu');
      const alt = window.innerHeight - (altMenu && altMenu.offsetParent ? altMenu.getBoundingClientRect().height : 0);
      if (r.top < 70 || hk.bottom > alt) el.scrollIntoView({ block: 'start', behavior: yumusak ? 'smooth' : 'auto' });
    }
    function sec(x, el) {
      const A = adimlar[ai];
      const beklenen = A.kelimeler[A.sira];
      if (!beklenen) return;
      if (x === beklenen || x.sade === beklenen.sade) {
        // Aynı kelime iki kez geçiyorsa hangisine dokunulduğu önemsiz
        if (x !== beklenen) { const t = A.karisik.indexOf(x), u = A.karisik.indexOf(beklenen); A.karisik[t] = beklenen; A.karisik[u] = x; }
        yerlestir();
      } else {
        beklenen.hata++;
        el.classList.remove('ezb-salla', 'yanlis');
        void el.offsetWidth;
        el.classList.add('ezb-salla', 'yanlis');
        if (beklenen.hata >= 2) ipucuDugme.classList.add('vurgu');
      }
    }
    function goster() {
      const A = adimlar[ai];
      const beklenen = A.kelimeler[A.sira];
      if (!beklenen) return;
      beklenen.ipucu = true;
      yerlestir();
    }
    function yerlestir() {
      const A = adimlar[ai];
      A.kelimeler[A.sira].yerde = true;
      A.sira++;
      yerlesen++;
      ipucuDugme.classList.remove('vurgu');
      ciz();
      if (A.sira < A.kelimeler.length) return;
      if (ai < adimlar.length - 1) {
        setTimeout(function () { ai++; ciz(); gorunurYap(true); }, 400);
        return;
      }
      const dogruMu = function (y) { return !y.hata && !y.ipucu; };
      const sonuclar = C.ayetler.map(function (a) {
        const ait = [];
        adimlar.forEach(function (B) { if (B.a === a.no) ait.push.apply(ait, B.kelimeler); });
        return { a: a.no, d: ait.filter(dogruMu).length, t: ait.length };
      }).filter(function (x) { return x.t; });
      const zor = [];
      adimlar.forEach(function (B) { B.kelimeler.forEach(function (y) { if (!dogruMu(y) && zor.length < 30) zor.push(y.w); }); });
      const dogru = sonuclar.reduce(function (t, x) { return t + x.d; }, 0);
      setTimeout(function () {
        C.bitir({
          dogru: dogru, toplam: toplam, ayetSonuclari: sonuclar,
          ayrinti: zor.length ? 'Zorlanılan: ' + zor.join(', ') : 'Hepsi ilk denemede doğru',
          yanlislar: zor
        });
      }, 450);
    }
    ciz();
    setTimeout(function () { gorunurYap(false); }, 60);
  }

  // ---------- 3) Cümleyi tamamlayın (ezberden yazma)
  /** En uzun ortak alt dizi ile kelime kelime hizalar. Döner: [{ t: 'es'|'eksik'|'fazla', d, y }] */
  function hizala(dogru, yazilan) {
    const n = dogru.length, m = yazilan.length;
    if ((n + 1) * (m + 1) > 4e6) { // çok uzun: sırayla karşılaştır
      const out = [];
      for (let i = 0; i < Math.max(n, m); i++) {
        if (i < n && i < m && dogru[i] === yazilan[i]) out.push({ t: 'es', d: i, y: i });
        else { if (i < n) out.push({ t: 'eksik', d: i }); if (i < m) out.push({ t: 'fazla', y: i }); }
      }
      return out;
    }
    const L = new Uint16Array((n + 1) * (m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        L[i * (m + 1) + j] = dogru[i] === yazilan[j] ? L[(i + 1) * (m + 1) + j + 1] + 1 : Math.max(L[(i + 1) * (m + 1) + j], L[i * (m + 1) + j + 1]);
      }
    }
    const out = [];
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (dogru[i] === yazilan[j]) { out.push({ t: 'es', d: i, y: j }); i++; j++; }
      else if (L[(i + 1) * (m + 1) + j] >= L[i * (m + 1) + j + 1]) { out.push({ t: 'eksik', d: i }); i++; }
      else { out.push({ t: 'fazla', y: j }); j++; }
    }
    while (i < n) out.push({ t: 'eksik', d: i++ });
    while (j < m) out.push({ t: 'fazla', y: j++ });
    return out;
  }
  /** Yazılanı doğrusuyla karşılaştırır. Noktalama, büyük/küçük harf, şapka ve harekeler önemsiz. */
  function karsilastir(metin, yazilan) {
    const asil = [];
    satirlar(metin).forEach(function (satir, si, tum) {
      const ws = kelimeler(satir).map(function (w) { return { w: w, s: kelimeSade(w) }; }).filter(function (x) { return x.s; });
      if (ws.length && si < tum.length - 1) ws[ws.length - 1].satirSonu = true;
      ws.forEach(function (x) { asil.push(x); });
    });
    const yaz = kelimeler(yazilan).map(function (w) { return { w: w, s: kelimeSade(w) }; }).filter(function (x) { return x.s; });
    const adimlar = hizala(asil.map(function (x) { return x.s; }), yaz.map(function (x) { return x.s; }));
    const dogru = adimlar.filter(function (x) { return x.t === 'es'; }).length;
    return { adimlar: adimlar, asil: asil, yaz: yaz, dogru: dogru, toplam: Math.max(asil.length, yaz.length) };
  }

  function tamamlamaCalismasi(C) {
    const sonuclar = [];
    let ai = 0;
    const kutu = h('div', { class: 'aye-tamamla' });
    C.govde.appendChild(h('p', { class: 'aye-yonerge' }, '✍️ Her ayeti metne bakmadan yazın, sonra kontrol edin. Noktalama, büyük/küçük harf ve şapkalı harfler (â, î, û) önemsizdir.'));
    C.govde.appendChild(kutu);

    function ayetCiz() {
      const a = C.ayetler[ai];
      C.ilerle(ai, C.ayetler.length, (ai + 1) + ' / ' + C.ayetler.length + ' ayet');
      kutu.textContent = '';
      const yazi = h('textarea', {
        class: 'ezb-metin-kutu aye-yazi-kutu', dir: 'auto', rows: '4', placeholder: 'Bu ayeti ezberden yazın…',
        autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': ayetAdi(a.no) + ' — ezberden yazın',
        onkeydown: function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); kontrol(); } }
      });
      const ipucu = satirliEkle(h('div', { class: 'aye-ilk-harfler', dir: 'auto', hidden: true }),
        satirlar(a.metin).map(function (satir) {
          return kelimeler(satir).map(function (w) {
            const ilk = Array.from(w).filter(harfMi)[0] || w.charAt(0);
            return ilk + '…';
          }).join(' ');
        }).join(' / '));
      let ipucuKullanildi = false;
      const kontrolDugme = h('button', { class: 'ezb-dugme ana', type: 'button', onclick: kontrol }, '✅ Kontrol et');
      kutu.appendChild(h('div', { class: 'ezb-kart aye-tamamla-kart' },
        h('div', { class: 'aye-tamamla-ust' }, h('span', { class: 'aye-ayet-no' }, a.no), h('b', null, ayetAdi(a.no)),
          h('span', { class: 'ezb-soluk ezb-kucuk' }, kelimeler(a.metin).length + ' kelime')),
        yazi, ipucu,
        h('div', { class: 'ezb-eylemler' },
          h('button', {
            class: 'ezb-dugme kucuk', type: 'button', 'aria-pressed': 'false', onclick: function () {
              ipucuKullanildi = true;
              ipucu.hidden = !ipucu.hidden;
              this.setAttribute('aria-pressed', String(!ipucu.hidden));
            }
          }, '🔤 İlk harfler'),
          h('span', { class: 'ezb-bosluk-esnek' }), kontrolDugme)));
      setTimeout(function () { if (bosOdak() && document.body.contains(yazi)) yazi.focus({ preventScroll: true }); }, 30);

      function kontrol() {
        if (!yazi.value.trim()) { bildir('Önce ayeti yazın.', 'hata'); yazi.focus(); return; }
        const k = karsilastir(a.metin, yazi.value);
        const yuzde = k.toplam ? Math.round(k.dogru * 100 / k.toplam) : 0;
        sonuclar.push({ a: a.no, d: k.dogru, t: k.toplam, eksik: k.adimlar.filter(function (x) { return x.t === 'eksik'; }).map(function (x) { return k.asil[x.d].w; }), ipucu: ipucuKullanildi });
        yazi.readOnly = true;
        kontrolDugme.remove();
        const satir = h('div', { class: 'aye-karsilastirma', dir: 'auto' });
        k.adimlar.forEach(function (x) {
          if (x.t === 'es') satir.appendChild(h('span', { class: 'es' }, k.asil[x.d].w));
          else if (x.t === 'eksik') satir.appendChild(h('span', { class: 'eksik', title: 'Eksik ya da yanlış yazıldı' }, k.asil[x.d].w));
          else satir.appendChild(h('span', { class: 'fazla', title: 'Fazladan yazıldı' }, k.yaz[x.y].w));
          satir.appendChild(x.t !== 'fazla' && k.asil[x.d].satirSonu ? document.createElement('br') : document.createTextNode(' '));
        });
        const son = ai === C.ayetler.length - 1;
        const devam = h('button', { class: 'ezb-dugme ana', type: 'button', onclick: function () { if (son) bitir(); else { ai++; ayetCiz(); } } }, son ? '🏁 Sonucu gör' : 'Sonraki ayet →');
        kutu.querySelector('.aye-tamamla-kart').appendChild(h('div', { class: 'aye-tamamla-sonuc ' + renkSinifi(yuzde) },
          h('div', { class: 'aye-tamamla-yuzde' }, h('b', null, '%' + yuzde), ' · ' + k.dogru + ' / ' + k.toplam + ' kelime doğru'),
          satir,
          h('div', { class: 'aye-lejant ezb-kucuk ezb-soluk' },
            h('span', null, h('i', { class: 'es' }), 'Doğru'), h('span', null, h('i', { class: 'eksik' }), 'Eksik / yanlış'), h('span', null, h('i', { class: 'fazla' }), 'Fazla')),
          h('div', { class: 'ezb-eylemler' }, h('span', { class: 'ezb-bosluk-esnek' }), devam)));
        C.ilerle(ai + 1, C.ayetler.length, (ai + 1) + ' / ' + C.ayetler.length + ' ayet');
        devam.focus({ preventScroll: true });
        devam.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
    function bitir() {
      const eksikler = [];
      sonuclar.forEach(function (s) { s.eksik.forEach(function (w) { if (eksikler.length < 30) eksikler.push(w); }); });
      const ipucuSay = sonuclar.filter(function (s) { return s.ipucu; }).length;
      C.bitir({
        dogru: sonuclar.reduce(function (t, s) { return t + s.d; }, 0),
        toplam: sonuclar.reduce(function (t, s) { return t + s.t; }, 0),
        ayetSonuclari: sonuclar.map(function (s) { return { a: s.a, d: s.d, t: s.t }; }),
        ayrinti: (eksikler.length ? 'Eksik/yanlış: ' + eksikler.join(', ') : 'Hepsi doğru') + (ipucuSay ? ' · ' + ipucuSay + ' ayette ilk harf ipucu' : ''),
        yanlislar: eksikler
      });
    }
    ayetCiz();
  }

  /** Odak bir giriş alanında değilse true (geç gelen otomatik odak, kullanıcının yazdığı alanı çalmasın). */
  function bosOdak() {
    const a = document.activeElement;
    return !a || a === document.body || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
  }
  function renkSinifi(y) { return y >= esik() ? 'iyi' : y >= 60 ? 'orta' : 'zayif'; }

  // ---------- sonuç
  function sonucEkrani(icerik, C, s, aralik) {
    const yuzde = s.toplam ? Math.round(s.dogru * 100 / s.toplam) : 0;
    const b = C.b;
    const baslik = yuzde >= esik() ? 'Mükemmel! 🎉' : yuzde >= 70 ? 'Çok iyi! 👏' : yuzde >= 40 ? 'İyi gidiyor 💪' : 'Biraz daha tekrar 🔁';
    const durum = h('div', { class: 'aye-kayit-durumu ezb-kucuk', 'aria-live': 'polite' });
    const degisimKutusu = h('div', { class: 'aye-degisimler', 'aria-live': 'polite' });
    const renk = yuzde >= esik() ? 'var(--basari)' : yuzde >= 60 ? 'var(--uyari)' : 'var(--hata)';
    C.govde.textContent = '';
    C.ilerle(1, 1, '✓ Bitti');
    if (C.akis) C.akis.bitti(C, s);
    const digerleri = Object.keys(CALISMALAR).filter(function (k) { return k !== C.tur && (k !== 'siralama' || siraKelimeSayisi(C.ayetler) >= 2); });
    const dugmeler = C.akis
      ? [h('button', { class: 'ezb-dugme ana', type: 'button', 'data-akis': 'devam', onclick: function () { C.akis.devam(); } }, 'Devam et →'),
        C.tur !== 'tamamlama' ? h('button', { class: 'ezb-dugme aye-yildiz-dugme', type: 'button', 'data-akis': 'yildiz', onclick: function () { C.akis.ekstra(C); } }, '✍️ Ezberden yaz, ⭐ kazan') : null]
      : [h('button', { class: 'ezb-dugme ana', type: 'button', onclick: function () { ciz(); } }, '🔁 Tekrar dene'),
        digerleri.map(function (k) {
          return h('a', { class: 'ezb-dugme', href: '#/' + yol('calis', b.anahtar, aralik, k) }, CALISMALAR[k].ikon + ' ' + CALISMALAR[k].ad);
        }),
        h('a', { class: 'ezb-dugme', href: '#/' + yol('bolum', b.anahtar) }, '↔ Aralığı değiştir')];
    C.govde.appendChild(h('div', { class: 'ezb-kart aye-sonuc' },
      h('div', { class: 'ezb-halka', style: { '--yuzde': yuzde, '--halka-renk': renk } }, h('b', null, '%' + yuzde)),
      h('h2', { class: 'aye-sonuc-baslik' }, baslik),
      h('p', { class: 'ezb-soluk' }, s.dogru + ' / ' + s.toplam + ' doğru · ' + sureYaz(s.sure)),
      s.ayetSonuclari.length > 1 ? h('div', { class: 'aye-ayet-sonuclari' }, s.ayetSonuclari.map(function (x) {
        const y = x.t ? Math.round(x.d * 100 / x.t) : 0;
        return h('span', { class: 'aye-ayet-sonuc ' + renkSinifi(y) }, h('b', null, x.a), ' %' + y);
      })) : null,
      s.yanlislar && s.yanlislar.length ? h('p', { class: 'aye-zorlanilan', dir: 'auto' }, h('b', null, 'Tekrar bakın: '), s.yanlislar.join(' · ')) : null,
      degisimKutusu,
      durum,
      C.akis && C.tur !== 'tamamlama' ? h('p', { class: 'ezb-soluk ezb-kucuk aye-yildiz-not' }, '✍️ Ezberden yazma isteğe bağlıdır: %' + esik() + ' ve üstü yazdığınız ayet ⭐ alır, düşük sonuç rengi düşürmez.') : null,
      h('div', { class: 'aye-sonuc-dugmeler' }, dugmeler)));
    if (yuzde >= esik()) konfeti();
    kaydet();

    function kaydet() {
      durum.textContent = '💾 Çalışmalarım\'a kaydediliyor…';
      durum.className = 'aye-kayit-durumu ezb-kucuk';
      api('calismaKaydet', {
        bolum: b.anahtar, ayetler: C.ayetler.map(function (a) { return a.no; }), tur: C.tur,
        dogru: s.dogru, toplam: s.toplam, sure: s.sure, ayetSonuclari: s.ayetSonuclari, ayrinti: s.ayrinti
      }).then(function (j) {
        if (j.kaydedilmedi) {
          durum.textContent = S.bakis ? '🛡️ Yönetici denemesi kaydedilmez; renkler değişmez.' : '🛡️ Yönetici denemesi kaydedilmez.';
          return;
        }
        if (S.veri && j.ilerleme) {
          ['ilerleme', 'seri', 'bugun', 'gunSaniye', 'zaman'].forEach(function (k) { if (j[k] !== undefined) S.veri[k] = j[k]; });
          S.veri.alindi = Date.now();
          veriKaydet();
          // Sunucuya yansıdı: bu ayetler artık "bu oturumda yapılan" listesinde tutulmaz
          const y = oturumYapilanlari();
          C.ayetler.forEach(function (a) { delete y[b.anahtar + '|' + sade(a.no)]; });
        }
        if (j.degisim) degisimCiz(degisimKutusu, C, j.degisim);
        durum.textContent = '✓ Çalışmalarım\'a kaydedildi.';
        durum.classList.add('tamam');
      }, function (e) {
        if (e.kod === 'oturum') return;
        durum.textContent = '⚠️ Kaydedilemedi: ' + e.message + ' ';
        durum.classList.add('hata');
        durum.appendChild(h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: kaydet }, 'Tekrar dene'));
      });
    }
  }

  /** Sonuçtan sonra her ayetin rengi nasıl değişti: 🔴 → 🟠, ⭐ kazanıldı… */
  function degisimCiz(kutu, C, degisim) {
    kutu.textContent = '';
    const satirlar = C.ayetler.map(function (a) {
      const d = degisim[a.no];
      if (!d) return null;
      const kayit = ayetKaydi(C.b, a.no);
      let not, sinif;
      if (!d.once) { not = 'İlk defa çalışıldı · ' + vadeYazisi(kayit); sinif = 'yeni'; }
      else if (d.sonra > d.once) { not = 'Yükseldi · ' + vadeYazisi(kayit); sinif = 'yukari'; }
      else if (d.sonra < d.once) { not = 'Daha sık tekrar · ' + vadeYazisi(kayit); sinif = 'asagi'; }
      else if (d.yuzde >= esik()) { not = (d.sonra === 4 ? 'En üst renkte · ' : 'Tekrar günü gelmeden yükselmez · ') + vadeYazisi(kayit); sinif = 'ayni'; }
      else if (C.tur === 'tamamlama') { not = 'Ezberden yazma rengi düşürmez'; sinif = 'ayni'; }
      else { not = vadeYazisi(kayit); sinif = 'asagi'; }
      const yildiz = d.yildiz && !d.yildizOnce ? h('span', { class: 'aye-yildiz-yeni' }, '⭐ kazandınız!')
        : !d.yildiz && d.yildizOnce ? h('span', { class: 'ezb-soluk' }, '⭐ silindi') : d.yildiz ? h('span', { title: 'Ezberden yazıldı' }, '⭐') : null;
      return h('div', { class: 'aye-degisim ' + sinif, 'data-a': a.no },
        h('span', { class: 'aye-ayet-no' }, a.no),
        h('span', { class: 'aye-degisim-renk' },
          d.once !== d.sonra ? [kutuRozeti(d.once, undefined, true), h('span', { class: 'aye-ok-kucuk', 'aria-hidden': 'true' }, '→')] : null,
          kutuRozeti(d.sonra, undefined, true)),
        h('small', { class: 'ezb-soluk' }, not),
        yildiz);
    }).filter(Boolean);
    if (satirlar.length) kutu.appendChild(h('div', { class: 'aye-degisim-liste' }, h('b', { class: 'aye-degisim-baslik' }, '🎨 Renkler'), satirlar));
  }

  // ------------------------------------------------------------------ çalışmalarım
  function calismalarimEkrani(icerik) {
    const il = ilerleme();
    const kutular = [0, 0, 0, 0, 0];
    let yildiz = 0;
    Object.keys(il).forEach(function (k) {
      const x = il[k];
      kutular[x[4] >= 1 && x[4] <= 4 ? x[4] : 1]++;
      if (x[6]) yildiz++;
    });
    const sr = seriAl();
    icerik.appendChild(h('h1', { class: 'ezb-baslik' }, '🕒 Çalışmalarım'));
    icerik.appendChild(h('p', { class: 'ezb-alt-baslik' }, 'Ayetlerinizin renkleri ve geçmiş çalışmalarınız. Bir çalışmaya dokunarak aynı aralığı yeniden çalışabilirsiniz.'));
    icerik.appendChild(h('div', { class: 'aye-ozet-kutulari' },
      [1, 2, 3, 4].map(function (k) {
        return ozetKutusu(h('i', { class: 'aye-ozet-renk k' + k }), kutular[k], KUTU[k].ad + ' · ' + kutuSiklik(k).toLowerCase());
      }),
      ozetKutusu('⭐', yildiz, 'Ezberden yazdı'),
      ozetKutusu('🔥', sr.gun, 'Gün seri' + (sr.enUzun > sr.gun ? ' (en uzun ' + sr.enUzun + ')' : '')),
      ozetKutusu('🧩', h('span', { id: 'aye-calisma-sayisi' }, '…'), 'Çalışma')));
    const liste = h('div', { class: 'aye-gecmis' }, yukleniyor('Çalışmalar yükleniyor…'));
    icerik.appendChild(liste);
    function goster(l) {
      const sayac = document.getElementById('aye-calisma-sayisi');
      if (sayac) sayac.textContent = sayi(l.length) + (l.length >= 300 ? '+' : '');
      gecmisCiz(liste, l, false);
    }
    if (S.bakis) { goster(S.bakis.liste || []); return; }
    api('calismalarim').then(function (j) {
      if (!document.body.contains(liste)) return;
      goster(j.liste);
    }, function (e) { liste.textContent = ''; liste.appendChild(h('p', { class: 'ezb-uyari-yazi' }, e.message)); });
  }

  function ozetKutusu(ikon, deger, ad) {
    return h('div', { class: 'ezb-kart aye-ozet-kutusu' }, h('span', { class: 'aye-ozet-ikon', 'aria-hidden': 'true' }, ikon),
      h('b', null, typeof deger === 'number' ? sayi(deger) : deger), h('small', null, ad));
  }

  function gecmisCiz(kutu, liste, kisiGoster) {
    kutu.textContent = '';
    if (!liste.length) {
      kutu.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('div', { class: 'ezb-buyuk-ikon' }, '🌱'),
        h('p', null, kisiGoster ? 'Henüz çalışma yok.' : 'Henüz çalışmanız yok. Bir bölüm seçip başlayın!')));
      return;
    }
    let gun = '';
    liste.forEach(function (x) {
      const g = String(x.tarih).slice(0, 10);
      if (g !== gun) { gun = g; kutu.appendChild(h('h3', { class: 'aye-gecmis-gun' }, g)); }
      const ad = trKucuk(x.calisma);
      const tur = Object.keys(CALISMALAR).filter(function (k) {
        return [CALISMALAR[k].ad].concat(CALISMALAR[k].eskiAdlar || []).some(function (y) { return trKucuk(y) === ad; });
      })[0];
      const b = bolumler().filter(function (y) { return y.ad === x.bolum || y.anahtar === sade(x.bolum); })[0];
      const ilk = String(x.ayetler).split(/[,–-]/)[0].trim();
      const sonu = String(x.ayetler).split(/[,–-]/).pop().trim();
      let href = null;
      if (b && tur && !kisiGoster) {
        const ar = aralikCoz(b, ilk === sonu ? ilk : ilk + '-' + sonu);
        if (ar) href = '#/' + yol('calis', b.anahtar, aralikYolu(b, ar[0], ar[1]), tur);
      }
      kutu.appendChild(h(href ? 'a' : 'div', { class: 'ezb-kart aye-gecmis-oge', href: href },
        h('span', { class: 'aye-gecmis-ikon', 'aria-hidden': 'true' }, tur ? CALISMALAR[tur].ikon : '📝'),
        h('span', { class: 'aye-gecmis-govde' },
          h('b', { dir: 'auto' }, (b ? bolumAdi(b) : x.bolum) + ' · ' + (String(x.ayetler).indexOf(',') < 0 && /^[\d–]+$/.test(x.ayetler) ? x.ayetler + (String(x.ayetler).indexOf('–') >= 0 ? '. ayetler' : '. ayet') : x.ayetler)),
          h('small', { class: 'ezb-soluk' }, (kisiGoster ? (x.ad || x.kullanici) + ' · ' : '') + x.calisma + ' · ' + String(x.tarih).slice(11) + ' · ' + sureYaz(x.sure))),
        h('span', { class: 'aye-yuzde ' + renkSinifi(x.yuzde) }, '%' + x.yuzde)));
    });
  }

  // ------------------------------------------------------------------ yönetici: boşluk seçimi
  function yonetimYukle(icerik, sonra) {
    if (S.yonetim) { sonra(); return; }
    const y = yukleniyor('E-Tablo okunuyor…');
    icerik.appendChild(y);
    api('yonetimVeri').then(function (j) {
      S.yonetim = j;
      if (S.veri) { S.veri.icerik = j.icerik; veriKaydet(); }
      y.remove();
      sonra();
    }, function (e) { y.remove(); icerik.appendChild(h('p', { class: 'ezb-uyari-yazi' }, e.message)); });
  }

  function yonetimEkrani(icerik, anahtar, no) {
    yonetimYukle(icerik, function () {
      if (anahtar !== undefined && no !== undefined) isaretEkrani(icerik, anahtar, no);
      else yonetimListesi(icerik);
    });
  }

  function yonetimListesi(icerik) {
    const Y = S.yonetim;
    icerik.appendChild(h('div', { class: 'aye-bolum-ust aye-yonetim-ust' },
      h('div', null,
        h('h1', { class: 'ezb-baslik' }, '✏️ Boşluk Seçimi'),
        h('p', { class: 'ezb-alt-baslik' }, 'İçerik E-Tablodaki "İçerik" sayfasından gelir. Bir ayete dokunup "Boşlukları doldurun" çalışmasında gizlenecek kelimeleri (ya da kelimenin bir kısmını, harf harf) seçin. Boşluk seçilmeyen ayetlerde site kelimeleri kendisi seçer.')),
      h('button', { class: 'ezb-dugme', type: 'button', onclick: function () { S.yonetim = null; ciz(); } }, '🔄 E-Tablodan yenile')));
    if (Y.uyarilar && Y.uyarilar.length) {
      icerik.appendChild(h('div', { class: 'ezb-kart aye-uyarilar' }, h('b', null, '⚠️ E-Tabloda dikkat edilecekler'),
        h('ul', null, Y.uyarilar.slice(0, 30).map(function (u) { return h('li', null, u); }))));
    }
    if (!Y.icerik.length) {
      icerik.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('div', { class: 'ezb-buyuk-ikon' }, '📭'),
        h('p', null, 'E-Tablodaki "İçerik" sayfası boş. A: Bölüm, B: Ayet, C: İçerik sütunlarını doldurup "E-Tablodan yenile"ye basın.')));
      return;
    }
    Y.icerik.forEach(function (b) {
      const secili = b.ayetler.filter(function (a) { return a.konumlar.length; }).length;
      icerik.appendChild(h('details', { class: 'ezb-kart aye-yonetim-bolum', open: Y.icerik.length <= 3 ? true : null },
        h('summary', null, h('b', { dir: 'auto' }, bolumAdi(b)), h('span', { class: 'ezb-soluk ezb-kucuk' }, ' · ' + b.ayetler.length + ' ayet · ' + secili + ' ayette boşluk seçili')),
        h('div', { class: 'aye-yonetim-ayetler' }, b.ayetler.map(function (a) {
          return h('a', { class: 'aye-yonetim-ayet', href: '#/' + yol('yonetim', b.anahtar, a.no), 'data-ayet': a.no },
            h('span', { class: 'aye-ayet-no' }, a.no),
            h('span', { class: 'aye-yonetim-metin', dir: 'auto' }, kisalt(a.metin, 110)),
            a.konumlar.length
              ? h('span', { class: 'aye-rozet secili' }, a.konumlar.length + ' boşluk')
              : h('span', { class: 'aye-rozet' }, 'otomatik'));
        }))));
    });
  }

  function isaretEkrani(icerik, anahtar, no) {
    const Y = S.yonetim;
    const b = Y.icerik.filter(function (x) { return x.anahtar === anahtar; })[0];
    const ai = b ? b.ayetler.map(function (a) { return a.no; }).indexOf(no) : -1;
    if (ai < 0) { bulunamadi(icerik, 'Bu ayet bulunamadı. "E-Tablodan yenile" deyip tekrar deneyin.'); return; }
    const a = b.ayetler[ai];
    const E = { metin: a.metin, konumlar: a.konumlar.map(function (k) { return k.slice(); }) };
    let degisti = false;
    const onceki = b.ayetler[ai - 1], sonraki = b.ayetler[ai + 1];

    icerik.appendChild(h('a', { class: 'ezb-geri', href: '#/yonetim' }, '← Boşluk Seçimi'));
    icerik.appendChild(h('div', { class: 'aye-bolum-ust' },
      h('h1', { class: 'ezb-baslik' }, h('span', { dir: 'auto' }, bolumAdi(b)), ' · ' + ayetAdi(a.no)),
      h('p', { class: 'ezb-alt-baslik' }, 'E-Tablo satırı ' + a.satir + '. Boşluk seçmezseniz site bu ayette kelimeleri kendisi seçer.')));
    const kart = h('div', { class: 'ezb-kart' });
    icerik.appendChild(kart);

    const ozet = h('div', { class: 'ezb-soluk' });
    const kaydetDugme = h('button', { class: 'ezb-dugme basari', type: 'button', onclick: function () { kaydet(false); } }, '💾 Kaydet');
    const sonrakiDugme = sonraki ? h('button', { class: 'ezb-dugme ana', type: 'button', onclick: function () { kaydet(true); } }, 'Kaydet ve sonraki ayet →') : null;

    const ed = isaretEditoru(E, { degisti: function () { degisti = true; }, guncelle: ozetGuncelle });
    kart.appendChild(isaretBasligi(ed.temizle));
    ed.alanlar.forEach(function (x) { kart.appendChild(x); });
    kart.appendChild(h('div', { class: 'ezb-ozet-cubugu' },
      onceki ? h('a', { class: 'ezb-dugme', href: '#/' + yol('yonetim', b.anahtar, onceki.no) }, '← ' + ayetAdi(onceki.no)) : h('span'),
      ozet, kaydetDugme, sonrakiDugme));

    function ozetGuncelle() {
      const n = E.konumlar.length;
      ozet.textContent = n ? n + ' boşluk seçildi' + (degisti ? ' · kaydedilmedi' : '') : 'Boşluk seçilmedi → site otomatik seçer' + (degisti ? ' · kaydedilmedi' : '');
    }

    function kaydet(sonrakineGec) {
      const d = sonrakineGec ? sonrakiDugme : kaydetDugme;
      mesgul(d, true, 'Kaydediliyor…');
      api('bosluklariKaydet', { bolum: b.anahtar, ayet: a.no, metin: a.metin, konumlar: E.konumlar }).then(function (j) {
        a.konumlar = j.konumlar;
        const vb = S.veri && bolumBul(b.anahtar);
        const va = vb && vb.ayetler.filter(function (x) { return x.no === a.no; })[0];
        if (va) { va.konumlar = j.konumlar; veriKaydet(); }
        degisti = false;
        bildir(j.konumlar.length ? '✅ ' + j.konumlar.length + ' boşluk E-Tabloya yazıldı.' : '✅ Boşluklar kaldırıldı; site otomatik seçecek.', 'basari');
        if (sonrakineGec) git(yol('yonetim', b.anahtar, sonraki.no));
        else { mesgul(d, false); ed.ciz(); }
      }, function (e) { mesgul(d, false); bildir(e.message, 'hata'); });
    }
    ed.ciz();
  }

  /**
   * Harf harf boşluk işaretleme alanı (Boşluk Seçimi ve sınav soruları). E: { metin, konumlar }.
   * o.degisti(): her değişiklikte · o.guncelle(): her çizimden sonra.
   */
  function isaretEditoru(E, o) {
    let secili = -1, harfler = [];
    const isaretAlani = h('div', { class: 'ezb-isaret-alani aye-isaret', dir: 'auto', 'aria-label': 'İşaretleme alanı: kelimeye dokunun ya da basılı tutup harf harf seçin' });
    const inceAyar = h('div', { class: 'ezb-ince-ayar', role: 'toolbar', 'aria-label': 'Seçili boşluğu harf harf ayarla', style: { display: 'none' } });
    const liste = h('div', { class: 'ezb-bosluk-listesi', 'aria-live': 'polite' });
    function isaretCiz() {
      isaretAlani.textContent = '';
      harfler = [];
      const t = E.metin;
      let bas = 0;
      E.konumlar.forEach(function (k, bi) {
        if (k[0] > bas) harfEkle(isaretAlani, t, bas, k[0]);
        const isaret = h('mark', { class: 'ezb-isaret' + (bi === secili ? ' secili' : ''), 'data-b': bi, title: 'Ayarlamak için dokunun' });
        harfEkle(isaret, t, k[0], k[1]);
        isaretAlani.appendChild(isaret);
        bas = k[1];
      });
      if (bas < t.length) harfEkle(isaretAlani, t, bas, t.length);
      liste.textContent = '';
      E.konumlar.forEach(function (k, bi) {
        liste.appendChild(h('span', { class: 'ezb-bosluk-cip' + (bi === secili ? ' secili' : '') },
          h('button', { type: 'button', class: 'ezb-cip-yazi', title: 'Harf harf ayarla', onclick: function () { secili = bi; isaretCiz(); } }, h('small', null, (bi + 1) + '.'), ' ' + kisalt(t.slice(k[0], k[1]), 40)),
          h('button', { type: 'button', 'aria-label': (bi + 1) + '. boşluğu kaldır', onclick: function () { E.konumlar.splice(bi, 1); secili = -1; o.degisti(); isaretCiz(); } }, '✕')));
      });
      inceAyarCiz();
      if (o.guncelle) o.guncelle();
    }
    /** Her harf ayrı <span data-k="sıra">; satır kırılımı yalnızca boşluklarda olur, kelimeler bölünmez. */
    function harfEkle(ebeveyn, t, s, e) {
      const parca = document.createDocumentFragment();
      for (let i = s; i < e; i++) {
        const sp = document.createElement('span');
        const kod = t.charCodeAt(i);
        const cift = kod >= 0xd800 && kod <= 0xdbff && i + 1 < e; // emoji gibi iki parçalı karakter
        sp.textContent = cift ? t.slice(i, i + 2) : t.charAt(i);
        sp.dataset.k = i;
        harfler[i] = sp;
        if (sp.textContent === '/') sp.className = 'aye-satir-isareti';
        else if (/\s/.test(sp.textContent) && /\/\s*$/.test(t.slice(Math.max(0, i - 40), i))) sp.className = 'aye-satir-basi';
        parca.appendChild(sp);
        if (sp.textContent === '/') parca.appendChild(document.createElement('br'));
        if (cift) i++;
      }
      ebeveyn.appendChild(parca);
    }
    function harfSirasi(el) {
      const sp = el && el.closest ? el.closest('[data-k]') : null;
      return sp && isaretAlani.contains(sp) ? Number(sp.dataset.k) : null;
    }

    // ---------- seçili boşluğun ince ayarı (başlangıç/bitiş harf harf)
    function inceAyarCiz() {
      const odak = document.activeElement && inceAyar.contains(document.activeElement) ? document.activeElement.dataset.ayar : null;
      inceAyar.textContent = '';
      const k = E.konumlar[secili];
      if (!k) { secili = -1; inceAyar.style.display = 'none'; return; }
      inceAyar.style.display = '';
      const dugme = function (ad, yazi, etiket, f, sinif) {
        return h('button', { class: 'ezb-dugme kucuk' + (sinif ? ' ' + sinif : ''), type: 'button', 'data-ayar': ad, 'aria-label': etiket, title: etiket, onclick: f }, yazi);
      };
      inceAyar.appendChild(h('div', { class: 'ezb-ince-ayar-yazi' }, h('small', null, (secili + 1) + '. boşluk'), h('b', { dir: 'auto' }, '«' + E.metin.slice(k[0], k[1]) + '»')));
      inceAyar.appendChild(h('div', { class: 'ezb-ince-ayar-grup' }, h('span', null, 'Başı'),
        dugme('bas-sol', '◀', 'Başlangıcı bir harf geriye genişlet', function () { kaydir(0, -1); }),
        dugme('bas-sag', '▶', 'Başlangıcı bir harf ileriye daralt', function () { kaydir(0, 1); })));
      inceAyar.appendChild(h('div', { class: 'ezb-ince-ayar-grup' }, h('span', null, 'Sonu'),
        dugme('son-sol', '◀', 'Sonu bir harf geriye daralt', function () { kaydir(1, -1); }),
        dugme('son-sag', '▶', 'Sonu bir harf ileriye genişlet', function () { kaydir(1, 1); })));
      inceAyar.appendChild(h('span', { class: 'ezb-bosluk-esnek' }));
      inceAyar.appendChild(dugme('kaldir', '🗑️ Kaldır', 'Bu boşluğu kaldır', function () { E.konumlar.splice(secili, 1); secili = -1; o.degisti(); isaretCiz(); }, 'tehlike'));
      inceAyar.appendChild(dugme('tamam', '✓ Tamam', 'Ayarı bitir', function () { secili = -1; isaretCiz(); }, 'ana'));
      if (odak) { const x = inceAyar.querySelector('[data-ayar="' + odak + '"]'); if (x) x.focus({ preventScroll: true }); }
    }
    /** uc 0: başlangıç, 1: bitiş; yon -1 geri, +1 ileri. Boşluk karakterleri atlanır, komşu boşluklara taşmaz. */
    function kaydir(uc, yon) {
      const t = E.metin, k = E.konumlar[secili];
      if (!k) return;
      const alt = secili > 0 ? E.konumlar[secili - 1][1] : 0;
      const ust = secili < E.konumlar.length - 1 ? E.konumlar[secili + 1][0] : t.length;
      const bosMu = function (i) { return /\s/.test(t.charAt(i)); };
      let s = k[0], e = k[1];
      if (uc === 0) {
        do { s += yon; } while (s >= alt && s < e && bosMu(s));
        if (s < alt || s >= e) { bildir(yon < 0 ? 'Daha fazla genişletilemez.' : 'Boşlukta en az bir harf kalmalı.'); return; }
      } else {
        do { e += yon; } while (e > s && e <= ust && bosMu(e - 1));
        if (e <= s || e > ust) { bildir(yon > 0 ? 'Daha fazla genişletilemez.' : 'Boşlukta en az bir harf kalmalı.'); return; }
      }
      if (t.slice(s, e).indexOf('|') >= 0) { bildir('Boşluk "|" işareti içeremez.', 'hata'); return; }
      E.konumlar[secili] = [s, e];
      o.degisti();
      isaretCiz();
    }
    /** kelime: true ise dokunulan yer kelime sınırlarına genişletilir; false ise harfi harfine. */
    function boslukEkle(s, e, kelime) {
      const t = E.metin;
      if (kelime) {
        while (s < e && !harfMi(t.charAt(s))) s++;
        while (e > s && !harfMi(t.charAt(e - 1))) e--;
        if (s >= e) return false;
        while (s > 0 && harfMi(t.charAt(s - 1))) s--;
        while (e < t.length && harfMi(t.charAt(e))) e++;
      } else {
        while (s < e && /\s/.test(t.charAt(s))) s++;
        while (e > s && /\s/.test(t.charAt(e - 1))) e--;
        if (s >= e) return false;
      }
      if (t.slice(s, e).indexOf('|') >= 0) { bildir('Boşluk "|" işareti içeremez.', 'hata'); return false; }
      E.konumlar = E.konumlar.filter(function (k) { return k[1] <= s || k[0] >= e; });
      E.konumlar.push([s, e]);
      E.konumlar.sort(function (x, y) { return x[0] - y[0]; });
      secili = -1;
      E.konumlar.forEach(function (k, i) { if (k[0] === s) secili = i; });
      o.degisti();
      isaretCiz();
      return true;
    }

    // ---------- fare / dokunma: tıkla = kelime, sürükle (dokunmatikte basılı tut + kaydır) = harf harf
    let G = null, gosterilen = null;
    function secimGoster(x0, y0) {
      secimTemizle();
      const x = Math.min(x0, y0), y = Math.max(x0, y0);
      for (let i = x; i <= y; i++) if (harfler[i]) harfler[i].classList.add('secim');
      gosterilen = [x, y];
      const yazi = E.metin.slice(x, y + 1 + (harfler[y + 1] ? 0 : 1)).replace(/\s+/g, ' ').trim();
      isaretAlani.setAttribute('data-secim', yazi ? '✂️ ' + kisalt(yazi, 40) : '');
    }
    function secimTemizle() {
      if (gosterilen) for (let i = gosterilen[0]; i <= gosterilen[1]; i++) if (harfler[i]) harfler[i].classList.remove('secim');
      gosterilen = null;
      isaretAlani.removeAttribute('data-secim');
    }
    function hareketBitir() {
      window.removeEventListener('pointermove', hareket);
      window.removeEventListener('pointerup', birak);
      window.removeEventListener('pointercancel', birak);
      isaretAlani.classList.remove('seciyor');
    }
    isaretAlani.addEventListener('pointerdown', function (e) {
      if (G || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const k = harfSirasi(e.target);
      if (k === null) return;
      G = { id: e.pointerId, tur: e.pointerType, x: e.clientX, y: e.clientY, bas: k, son: k, seciyor: false, iptal: false, zaman: null };
      if (e.pointerType === 'mouse') e.preventDefault(); // tarayıcının kendi yazı seçimi başlamasın
      else {
        const g = G;
        g.zaman = setTimeout(function () {
          if (G !== g || g.iptal) return;
          g.seciyor = true;
          isaretAlani.classList.add('seciyor');
          try { if (navigator.vibrate) navigator.vibrate(12); } catch (err) { /* yoksay */ }
          secimGoster(g.bas, g.son);
        }, 320);
      }
      window.addEventListener('pointermove', hareket, { passive: false });
      window.addEventListener('pointerup', birak);
      window.addEventListener('pointercancel', birak);
    });
    function hareket(e) {
      if (!G || e.pointerId !== G.id) return;
      if (!G.seciyor) {
        const uzak = Math.abs(e.clientX - G.x) + Math.abs(e.clientY - G.y);
        if (G.tur === 'mouse') {
          if (uzak < 5) return;
          G.seciyor = true;
          isaretAlani.classList.add('seciyor');
        } else {
          if (uzak > 10) { G.iptal = true; clearTimeout(G.zaman); } // parmak kaydırıyor: sayfa kaysın
          return;
        }
      }
      e.preventDefault();
      const k = harfSirasi(document.elementFromPoint(e.clientX, e.clientY));
      if (k !== null && k !== G.son) { G.son = k; }
      secimGoster(G.bas, G.son);
      if (e.clientY < 60) window.scrollBy(0, -10);
      else if (e.clientY > window.innerHeight - 60) window.scrollBy(0, 10);
    }
    function birak(e) {
      if (!G || e.pointerId !== G.id) return;
      const g = G;
      G = null;
      clearTimeout(g.zaman);
      hareketBitir();
      secimTemizle();
      if (e.type === 'pointercancel' || g.iptal) return;
      if (g.seciyor) { boslukEkle(Math.min(g.bas, g.son), Math.max(g.bas, g.son) + 1, false); return; }
      const sp = harfler[g.bas];
      const isaret = sp && sp.closest('.ezb-isaret');
      if (isaret) { const bi = Number(isaret.dataset.b); secili = secili === bi ? -1 : bi; isaretCiz(); return; }
      boslukEkle(g.bas, g.bas + 1, true);
    }
    // Harf seçerken sayfa kaymasın; uzun basınca tarayıcı menüsü açılmasın
    isaretAlani.addEventListener('touchmove', function (e) { if (G && G.seciyor) e.preventDefault(); }, { passive: false });
    isaretAlani.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    S.temizle.push(function () { G = null; hareketBitir(); });

    return {
      alanlar: [isaretAlani, inceAyar, liste],
      ciz: isaretCiz,
      temizle: function () { if (!E.konumlar.length) return; E.konumlar = []; secili = -1; o.degisti(); isaretCiz(); }
    };
  }

  function isaretBasligi(temizle, yazi) {
    const dokunmatik = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    return h('div', { class: 'ezb-isaret-ust' },
      h('div', null, h('b', null, yazi || '🖍️ Boşluk olacak yerleri işaretleyin'),
        h('div', { class: 'ezb-soluk ezb-kucuk' }, dokunmatik
          ? 'Kelimeye dokunun: tamamı işaretlenir. Kelimenin bir kısmı için harfe basılı tutun, parmağınızı kaydırarak harf harf seçin. İşaretliye dokunursanız harf harf daraltıp genişletebilirsiniz.'
          : 'Kelimeye tıklayın: tamamı işaretlenir. Kelimenin bir kısmı için fareyle harf harf sürükleyerek seçin. İşaretliye tıklarsanız harf harf daraltıp genişletebilirsiniz.')),
      h('button', { class: 'ezb-dugme kucuk tehlike', type: 'button', onclick: temizle }, '🧽 Temizle'));
  }

  // ------------------------------------------------------------------ yönetici: katılımcılar
  function kisilerEkrani(icerik) {
    yonetimYukle(icerik, function () {
      const Y = S.yonetim;
      icerik.appendChild(h('div', { class: 'aye-bolum-ust aye-yonetim-ust' },
        h('div', null, h('h1', { class: 'ezb-baslik' }, '👥 Katılımcılar'),
          h('p', { class: 'ezb-alt-baslik' }, 'Bir kişiye dokunun: onun ekranını (Bugünün Tekrarı, renkler, seri, çalışmalar) onun gördüğü gibi açarsınız. Hesapları E-Tablodaki "Kullanıcılar" sayfasından yönetirsiniz.')),
        h('button', { class: 'ezb-dugme', type: 'button', onclick: function () { S.yonetim = null; ciz(); } }, '🔄 Yenile')));
      if (!Y.kisiler.length) icerik.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('p', null, 'Henüz çalışma yapan katılımcı yok.')));
      else {
        icerik.appendChild(h('div', { class: 'ezb-kart ezb-tablo-sarmal' }, h('table', { class: 'ezb-tablo aye-kisi-tablosu' },
          h('thead', null, h('tr', null, ['Katılımcı', 'Renkler', '⭐', 'Çalışma', 'Son çalışma', ''].map(function (x) { return h('th', null, x); }))),
          h('tbody', null, Y.kisiler.map(function (k) {
            const href = '#/' + yol('bakis', k.kullanici);
            const kutular = k.kutular || [0, 0, 0, 0];
            return h('tr', { 'data-kisi': k.kullanici },
              h('td', null, h('a', { class: 'aye-kisi-ad', href: href }, h('b', null, k.ad || k.kullanici)), h('div', { class: 'ezb-soluk ezb-kucuk' }, k.kullanici)),
              h('td', null, h('span', { class: 'aye-rozetler' }, [1, 2, 3, 4].map(function (x) { return kutuRozeti(x, kutular[x - 1], true); }))),
              h('td', null, sayi(k.yildiz || 0)), h('td', null, sayi(k.calisma)), h('td', null, k.son),
              h('td', null, h('a', { class: 'ezb-dugme kucuk', href: href, title: 'Bu kişinin ekranını onun gördüğü gibi açar' }, '👁️ Gözünden bak')));
          })))));
      }
      icerik.appendChild(h('h2', { class: 'ezb-h2 aye-ara-baslik' }, '🕒 Son çalışmalar'));
      const liste = h('div', { class: 'aye-gecmis' }, yukleniyor());
      icerik.appendChild(liste);
      api('calismalarim').then(function (j) { gecmisCiz(liste, j.liste.slice(0, 100), true); },
        function (e) { liste.textContent = e.message; });
    });
  }

  // ------------------------------------------------------------------ sınav (katılımcı)
  // Sınav menüsü yalnızca sunucu bu kişiye "sinavlar" gönderdiyse görünür (☑ işaretli ve sınav Açık).
  const SINAV_SABIT = ['İsim', 'Soyad', 'Bölge', 'Takım'];
  const FORM_TURU = { '-1': 'Bağlantıdan', 0: 'Kısa yanıt', 1: 'Paragraf', 2: 'Çoktan seçmeli', 3: 'Açılır liste', 4: 'Onay kutuları', 5: 'Doğrusal ölçek', 7: 'Tablo', 9: 'Tarih', 10: 'Saat', 13: 'Dosya' };

  function sinavListesi() { return kaynak().sinavlar || []; }
  function sinavDurumYaz(ad, durum, tarih) {
    const x = sinavListesi().filter(function (s) { return sade(s.ad) === sade(ad); })[0];
    if (!x) return;
    x.durum = durum; x.tarih = tarih || x.tarih; x.yeniden = false;
    if (!S.bakis) veriKaydet();
  }
  function sinavDurumYazisi(d) {
    return d === 'gonderildi' ? '✅ Tamamlandı. Cevaplarınız forma gönderildi.' : '✅ Yöneticiye gönderildi, onay bekliyor.';
  }

  /** Ana sayfadaki "Sınavınız var" kartları. */
  function sinavKartlari() {
    return sinavListesi().filter(function (s) { return s.durum === 'yeni'; }).map(function (s) {
      return h('a', { class: 'ezb-kart aye-devam aye-sinav-karti yeni', href: '#/' + yol('sinav', s.ad) },
        h('span', { class: 'aye-devam-ikon', 'aria-hidden': 'true' }, '📝'),
        h('span', { class: 'aye-devam-yazi' }, h('small', null, s.yeniden ? 'Sınav yeniden açıldı' : 'Sınavınız var'),
          h('b', { dir: 'auto' }, s.ad), h('span', null, s.soruSayisi + ' soru · Başlamak için dokunun')),
        h('span', { class: 'aye-ok', 'aria-hidden': 'true' }, '›'));
    });
  }

  function sinavListeEkrani(icerik) {
    const liste = sinavListesi();
    icerik.appendChild(h('div', { class: 'aye-bolum-ust' },
      h('h1', { class: 'ezb-baslik' }, '📝 Sınav'),
      h('p', { class: 'ezb-alt-baslik' }, 'Yöneticinizin size açtığı sınavlar. Her sınav bir kez gönderilir; göndermeden önce cevaplarınızı istediğiniz kadar düzeltebilirsiniz.')));
    if (!liste.length) { icerik.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('p', null, 'Şu an açık bir sınavınız yok.'))); return; }
    icerik.appendChild(h('div', { class: 'aye-sinav-liste' }, liste.map(function (s) {
      const yeni = s.durum === 'yeni';
      return h(yeni ? 'a' : 'div', { class: 'ezb-kart aye-devam aye-sinav-karti ' + s.durum, href: yeni ? '#/' + yol('sinav', s.ad) : null, 'data-sinav': s.ad },
        h('span', { class: 'aye-devam-ikon', 'aria-hidden': 'true' }, yeni ? '📝' : s.durum === 'gonderildi' ? '🏁' : '⏳'),
        h('span', { class: 'aye-devam-yazi' },
          h('small', null, s.soruSayisi + ' soru'),
          h('b', { dir: 'auto' }, s.ad),
          s.aciklama ? satirliEkle(h('span', { dir: 'auto' }), s.aciklama) : null,
          h('span', { class: 'aye-sinav-durum-yazi' }, yeni ? (s.yeniden ? '↩️ Yöneticiniz sınavı yeniden açtı. ' : '') + 'Başla →' : sinavDurumYazisi(s.durum))),
        yeni ? h('span', { class: 'aye-ok', 'aria-hidden': 'true' }, '›') : null);
    })));
  }

  function sinavGonderildiKarti(icerik, ad, durum, tarih) {
    icerik.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum aye-sinav-sonuc ' + durum },
      h('div', { class: 'ezb-buyuk-ikon', 'aria-hidden': 'true' }, durum === 'gonderildi' ? '🏁' : '✅'),
      h('h2', { dir: 'auto' }, ad),
      h('p', { class: 'aye-sinav-durum-yazi' }, sinavDurumYazisi(durum)),
      tarih ? h('p', { class: 'ezb-soluk ezb-kucuk' }, 'Gönderilme: ' + tarih) : null,
      h('a', { class: 'ezb-dugme', href: '#/' }, '← Ana sayfa')));
  }

  function sinavEkrani(icerik, ad) {
    const onizleme = yonetici();
    icerik.appendChild(h('a', { class: 'ezb-geri', href: onizleme && !S.bakis ? '#/' + yol('sinavlar', ad, 'sorular') : '#/sinav' }, onizleme && !S.bakis ? '← Sınav ayarları' : '← Sınav'));
    const y = yukleniyor('Sınav hazırlanıyor…');
    icerik.appendChild(y);
    api('sinavGetir', { sinav: ad }).then(function (j) {
      y.remove();
      if (j.durum !== 'yeni') { sinavDurumYaz(ad, j.durum, j.tarih); sinavGonderildiKarti(icerik, j.sinav.ad, j.durum, j.tarih); return; }
      sinavCoz(icerik, j.sinav, onizleme);
    }, function (e) {
      y.remove();
      bulunamadi(icerik, e.message);
    });
  }

  function sinavCoz(icerik, sinav, onizleme) {
    const sorular = sinav.sorular;
    const anahtar = 'aye_sinav_' + S.oturum.kullanici + '_' + sade(sinav.ad);
    const imza = sorular.map(function (q) { return q.tur + (q.bosluk || 0); }).join(',');
    let taslak = onizleme ? null : depoOku(anahtar);
    if (!taslak || taslak.imza !== imza) taslak = { imza: imza, c: {} };
    const C = taslak.c;
    sorular.forEach(function (q) {
      const c = C[q.sira];
      if (q.tur === 'bosluk') {
        const b = c && Array.isArray(c.b) ? c.b : [];
        C[q.sira] = { b: Array.from({ length: q.bosluk }, function (x, i) { return String(b[i] || ''); }) };
      } else C[q.sira] = { y: c && typeof c.y === 'string' ? c.y : '' };
    });
    function sakla() { if (!onizleme) depoYaz(anahtar, taslak); sayacGuncelle(); }
    function cevaplandi(q) {
      const c = C[q.sira];
      return q.tur === 'bosluk' ? c.b.every(function (x) { return x.trim(); }) : !!c.y.trim();
    }

    icerik.appendChild(h('div', { class: 'aye-bolum-ust' },
      h('h1', { class: 'ezb-baslik', dir: 'auto' }, '📝 ' + sinav.ad),
      sinav.aciklama ? satirliEkle(h('p', { class: 'ezb-alt-baslik', dir: 'auto' }), sinav.aciklama) : null,
      h('p', { class: 'ezb-soluk ezb-kucuk' }, sorular.length + ' soru · Doğru/yanlış sınav bitince yöneticiniz tarafından değerlendirilir. ' +
        (onizleme ? '' : 'Yazdıklarınız bu cihazda saklanır; sayfayı kapatsanız da kaybolmaz.'))));
    if (onizleme) {
      icerik.appendChild(h('div', { class: 'ezb-kart aye-uyarilar' }, h('b', null, '👁️ Önizleme'),
        h('div', { class: 'ezb-kucuk' }, 'Katılımcının göreceği sınav budur. Buradan gönderilmez; cevaplarınız saklanmaz.')));
    }
    if (!sorular.length) { icerik.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('p', null, 'Bu sınavda henüz soru yok.'))); return; }

    sorular.forEach(function (q) {
      const govde = h('div', { class: 'aye-sinav-govde' });
      const yonerge = q.soru || (q.tur === 'bosluk' ? (q.cevaplama === 'secerek' ? 'Boşluklara uygun kelimeleri aşağıdan seçin.' : 'Boşlukları yazarak doldurun.') : '');
      icerik.appendChild(h('section', { class: 'ezb-kart aye-sinav-soru', 'data-sira': q.sira, 'aria-label': q.sira + '. soru' },
        h('div', { class: 'aye-sinav-soru-ust' },
          h('span', { class: 'aye-sinav-no', 'aria-hidden': 'true' }, q.sira),
          h('div', { class: 'aye-sinav-soru-baslik' },
            q.baslik ? h('b', { dir: 'auto' }, q.baslik) : null,
            yonerge ? satirliEkle(h('div', { class: q.tur === 'soru' ? 'aye-sinav-soru-metni' : 'aye-yonerge', dir: 'auto' }), yonerge) : null)),
        govde));
      if (q.tur === 'soru') soruCiz(q, govde);
      else if (q.cevaplama === 'secerek') secerekCiz(q, govde);
      else yazarakCiz(q, govde);
    });

    const sayac = h('span', { class: 'aye-sinav-sayac' });
    const gonderDugme = h('button', { class: 'ezb-dugme ana', type: 'button', disabled: onizleme ? true : null, onclick: gonder }, onizleme ? '👁️ Önizleme · gönderilmez' : '📨 Yöneticiye gönder');
    icerik.appendChild(h('div', { class: 'ezb-kart aye-sinav-alt' }, sayac, gonderDugme));
    sayacGuncelle();
    function sayacGuncelle() {
      const n = sorular.filter(cevaplandi).length;
      sayac.textContent = n + ' / ' + sorular.length + ' soru cevaplandı';
    }

    function soruCiz(q, govde) {
      const c = C[q.sira];
      const t = h('textarea', {
        class: 'ezb-metin-kutu aye-yazi-kutu aye-sinav-yazi', dir: 'auto', rows: '3', placeholder: 'Cevabınızı yazın…', maxlength: '3000',
        autocomplete: 'off', spellcheck: 'false', 'aria-label': q.sira + '. sorunun cevabı', value: c.y,
        oninput: function () { c.y = this.value; boyutla(this); sakla(); }
      });
      govde.appendChild(t);
      setTimeout(function () { boyutla(t); }, 0);
    }
    function boyutla(t) { t.style.height = 'auto'; t.style.height = Math.min(600, t.scrollHeight + 2) + 'px'; }

    function yazarakCiz(q, govde) {
      const c = C[q.sira];
      let bi = 0;
      const metin = h('div', { class: 'aye-metin aye-sinav-metin', dir: 'auto' });
      q.parcalar.forEach(function (p) {
        if (p !== null) { satirliEkle(metin, p); return; }
        const i = bi++;
        const girdi = h('input', {
          class: 'aye-sinav-girdi', type: 'text', value: c.b[i], 'aria-label': (i + 1) + '. boşluk', autocomplete: 'off', autocapitalize: 'off',
          spellcheck: 'false', maxlength: '300', size: String(Math.max(5, c.b[i].length + 1)),
          oninput: function () { c.b[i] = this.value; this.size = Math.max(5, this.value.length + 1); sakla(); },
          onkeydown: function (e) {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            const hepsi = Array.prototype.slice.call(document.querySelectorAll('.aye-sinav-girdi, .aye-sinav-yazi'));
            const sonraki = hepsi[hepsi.indexOf(this) + 1];
            if (sonraki) sonraki.focus();
          }
        });
        metin.appendChild(h('span', { class: 'aye-sinav-bosluk-sarmal' }, h('sup', { class: 'aye-sinav-bosluk-no', 'aria-hidden': 'true' }, i + 1), girdi));
      });
      govde.appendChild(metin);
    }

    function secerekCiz(q, govde) {
      const c = C[q.sira];
      let etkin = c.b.indexOf('');
      function ciz_() {
        govde.textContent = '';
        // kullanılan kelimeler havuzdan düşer (aynı kelime iki kez varsa ikisi de ayrı sayılır)
        const kullanildi = q.havuz.map(function () { return false; });
        c.b.forEach(function (x) {
          if (!x) return;
          for (let k = 0; k < q.havuz.length; k++) if (!kullanildi[k] && q.havuz[k] === x) { kullanildi[k] = true; break; }
        });
        let bi = 0;
        const metin = h('div', { class: 'aye-metin aye-sinav-metin', dir: 'auto' });
        q.parcalar.forEach(function (p) {
          if (p !== null) { satirliEkle(metin, p); return; }
          const i = bi++;
          metin.appendChild(h('span', { class: 'aye-sinav-bosluk-sarmal' },
            h('sup', { class: 'aye-sinav-bosluk-no', 'aria-hidden': 'true' }, i + 1),
            h('button', {
              type: 'button', class: 'aye-bosluk' + (c.b[i] ? ' secildi' : '') + (i === etkin ? ' etkin' : ''), 'data-i': i,
              'aria-label': (i + 1) + '. boşluk' + (c.b[i] ? ': ' + c.b[i] + ' (boşaltmak için dokunun)' : ''),
              onclick: function () { if (c.b[i]) { c.b[i] = ''; sakla(); } etkin = i; ciz_(); }
            }, c.b[i] || '\u00a0')));
        });
        govde.appendChild(metin);
        govde.appendChild(h('div', { class: 'aye-havuz-ic aye-sinav-havuz', role: 'group', 'aria-label': q.sira + '. soru için kelimeler' },
          q.havuz.map(function (w, k) {
            return kullanildi[k] ? null : h('button', {
              type: 'button', class: 'aye-kelime', dir: 'auto', onclick: function () {
                if (etkin < 0) etkin = c.b.indexOf('');
                if (etkin < 0) { bildir('Bütün boşluklar dolu. Değiştirmek istediğiniz boşluğa dokunun.'); return; }
                c.b[etkin] = w;
                const sonraki = c.b.indexOf('', etkin + 1);
                etkin = sonraki >= 0 ? sonraki : c.b.indexOf('');
                sakla();
                ciz_();
              }
            }, w);
          })));
      }
      ciz_();
    }

    function gonder() {
      if (onizleme) return;
      const bos = sorular.filter(function (q) { return !cevaplandi(q); }).length;
      onayla('Sınav gönderilsin mi?', h('div', null,
        bos ? h('p', { class: 'ezb-uyari-yazi' }, '⚠️ ' + bos + ' soruda boş cevap var.') : null,
        h('p', null, 'Gönderdikten sonra cevaplarınızı değiştiremezsiniz. Cevaplarınız yöneticinize gider.')), '📨 Gönder').then(function (ok) {
        if (!ok) return;
        mesgul(gonderDugme, true, 'Gönderiliyor…');
        api('sinavGonder', {
          sinav: sinav.ad, soruSayisi: sorular.length,
          cevaplar: sorular.map(function (q) { return q.tur === 'bosluk' ? { sira: q.sira, bosluklar: C[q.sira].b } : { sira: q.sira, yazi: C[q.sira].y }; })
        }).then(function (j) {
          depoYaz(anahtar, null);
          sinavDurumYaz(sinav.ad, j.durum, j.tarih);
          icerik.textContent = '';
          window.scrollTo(0, 0);
          sinavGonderildiKarti(icerik, sinav.ad, j.durum, j.tarih);
          bildir('📨 Sınavınız gönderildi.', 'basari');
        }, function (e) {
          mesgul(gonderDugme, false);
          bildir(e.message, 'hata');
          if (e.kod === 'gonderildi' || e.kod === 'yok') veriYenile();
        });
      });
    }
  }

  // ------------------------------------------------------------------ sınav (yönetici)
  function sinavYukle(icerik, ad, sonra) {
    const k = ad === undefined ? '' : sade(ad);
    if (S.sinavY && S.sinavY[k]) { sonra(S.sinavY[k]); return; }
    const y = yukleniyor('E-Tablo okunuyor…');
    icerik.appendChild(y);
    api('sinavYonetim', ad === undefined ? {} : { sinav: ad }).then(function (j) {
      S.sinavY = S.sinavY || {};
      S.sinavY[k] = j;
      y.remove();
      sonra(j);
    }, function (e) {
      y.remove();
      icerik.appendChild(h('p', { class: 'ezb-uyari-yazi' }, e.message));
      icerik.appendChild(h('a', { class: 'ezb-dugme', href: '#/sinavlar' }, '← Sınavlar'));
    });
  }
  function sinavYenile() { S.sinavY = null; }

  function sinavYonetimEkrani(icerik, p) {
    if (!p[0]) { sinavYukle(icerik, undefined, function (j) { sinavlarListesi(icerik, j); }); return; }
    sinavYukle(icerik, p[0], function (D) {
      if (p[1] === 'soru') sinavSoruEditoru(icerik, D, p[2] || 'yeni-bosluk');
      else if (p[1] === 'algila') sinavAlgila(icerik, D);
      else sinavDetay(icerik, D, p[1]);
    });
  }

  function durumCipi(acik) {
    return h('span', { class: 'aye-sinav-cip ' + (acik ? 'acik' : 'kapali') }, acik ? '🔓 Açık' : '🔒 Kapalı');
  }

  function sinavlarListesi(icerik, j) {
    icerik.appendChild(h('div', { class: 'aye-bolum-ust aye-yonetim-ust' },
      h('div', null,
        h('h1', { class: 'ezb-baslik' }, '📝 Sınavlar'),
        h('p', { class: 'ezb-alt-baslik' }, 'Sınavı yalnızca sınav "Açık" iken "Kişiler"de ☑ işaretlediğiniz kişiler görür; başkasına sınavla ilgili hiçbir bilgi gitmez. ' +
          'Cevaplar önce size gelir; onaylayınca Google Form doldurulmuş açılır, Gönder\'e siz basarsınız.')),
      h('button', { class: 'ezb-dugme', type: 'button', onclick: function () { sinavYenile(); ciz(); } }, '🔄 E-Tablodan yenile')));
    if (j.sinavlar.length) {
      icerik.appendChild(h('div', { class: 'aye-sinav-liste' }, j.sinavlar.map(function (s) {
        return h('a', { class: 'ezb-kart aye-devam aye-sinav-yonetim-karti', href: '#/' + yol('sinavlar', s.ad), 'data-sinav': s.ad },
          h('span', { class: 'aye-devam-ikon', 'aria-hidden': 'true' }, '📝'),
          h('span', { class: 'aye-devam-yazi' },
            h('b', { dir: 'auto' }, s.ad),
            h('span', null, s.soruSayisi + ' soru · ☑ ' + s.kisiSayisi + ' kişi' + (s.form ? '' : ' · ⚠️ form okunmadı')),
            h('span', { class: 'aye-rozetler' }, durumCipi(s.acik),
              s.bekleyen ? h('span', { class: 'aye-sinav-cip bekliyor' }, '⏳ ' + s.bekleyen + ' onay bekliyor') : null)),
          h('span', { class: 'aye-ok', 'aria-hidden': 'true' }, '›'));
      })));
    } else {
      icerik.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('div', { class: 'ezb-buyuk-ikon', 'aria-hidden': 'true' }, '📝'), h('p', null, 'Henüz sınav yok. Aşağıdan ilk sınavı oluşturun.')));
    }
    // yeni sınav
    const ad = h('input', { class: 'ezb-girdi', id: 'aye-yeni-sinav-ad', maxlength: '80', placeholder: 'Ör. Fatiha sınavı' });
    const bag = h('input', { class: 'ezb-girdi', id: 'aye-yeni-sinav-form', type: 'url', placeholder: 'https://docs.google.com/forms/d/e/…/viewform', spellcheck: 'false' });
    const ac = h('textarea', { class: 'ezb-metin-kutu', id: 'aye-yeni-sinav-aciklama', rows: '2', maxlength: '2000', placeholder: 'Katılımcı sınavın üstünde görür (isteğe bağlı)' });
    const d = h('button', { class: 'ezb-dugme ana', type: 'submit' }, '➕ Sınavı oluştur');
    icerik.appendChild(h('h2', { class: 'ezb-h2 aye-ara-baslik' }, '➕ Yeni sınav'));
    icerik.appendChild(h('form', {
      class: 'ezb-kart aye-sinav-form', onsubmit: function (e) {
        e.preventDefault();
        if (!ad.value.trim()) { ad.focus(); bildir('Sınav adını yazın.', 'hata'); return; }
        mesgul(d, true, bag.value.trim() ? 'Form okunuyor…' : 'Kaydediliyor…');
        api('sinavKaydet', { ad: ad.value, baglanti: bag.value, aciklama: ac.value, acik: false }).then(function (r) {
          sinavYenile();
          bildir('✅ Sınav oluşturuldu. Şimdilik kapalı: soruları ve kişileri ekleyip açın.', 'basari');
          if (r.formHata) bildir(r.formHata, 'hata');
          git(yol('sinavlar', r.ad, 'ayarlar'));
        }, function (e) { mesgul(d, false); bildir(e.message, 'hata'); });
      }
    },
      h('div', { class: 'ezb-alan' }, h('label', { for: 'aye-yeni-sinav-ad' }, 'Sınav adı'), ad),
      h('div', { class: 'ezb-alan' }, h('label', { for: 'aye-yeni-sinav-form' }, 'Google Form bağlantısı'), bag,
        h('small', { class: 'ezb-ipucu-yazi' }, 'Formda "Gönder" ▸ 🔗 ile aldığınız bağlantı (…/viewform ya da forms.gle/…). Sonra da yazabilirsiniz.')),
      h('div', { class: 'ezb-alan' }, h('label', { for: 'aye-yeni-sinav-aciklama' }, 'Açıklama'), ac),
      h('div', { class: 'ezb-satir' }, d)));
  }

  function sinavDetay(icerik, D, sekme) {
    const s = D.sinav;
    const bekleyen = D.cevaplar.filter(function (c) { return c.durum === 'bekliyor' && c.enSon; }).length;
    if (!sekme) sekme = bekleyen ? 'cevaplar' : 'sorular';
    const atanan = D.kisiler.filter(function (k) { return k.atanmis; }).length;
    icerik.appendChild(h('a', { class: 'ezb-geri', href: '#/sinavlar' }, '← Sınavlar'));
    const acKapa = h('button', {
      class: 'ezb-dugme' + (s.acik ? '' : ' ana'), type: 'button', onclick: function () {
        if (!s.acik && !D.sorular.length) { bildir('Önce soru ekleyin.', 'hata'); return; }
        mesgul(acKapa, true, 'Kaydediliyor…');
        api('sinavKaydet', { eskiAd: s.ad, ad: s.ad, baglanti: s.baglanti, aciklama: s.aciklama, acik: !s.acik }).then(function () {
          sinavYenile();
          bildir(s.acik ? '🔒 Sınav kapatıldı: kimse göremez.' : '🔓 Sınav açıldı: ☑ işaretli ' + atanan + ' kişi görebilir.', 'basari');
          ciz();
        }, function (e) { mesgul(acKapa, false); bildir(e.message, 'hata'); });
      }
    }, s.acik ? '🔒 Kapat' : '🔓 Aç');
    icerik.appendChild(h('div', { class: 'aye-bolum-ust aye-yonetim-ust' },
      h('div', null,
        h('h1', { class: 'ezb-baslik', dir: 'auto' }, '📝 ' + s.ad),
        h('p', { class: 'ezb-alt-baslik' }, durumCipi(s.acik), ' ',
          s.acik ? (atanan ? '☑ işaretli ' + atanan + ' kişi bu sınavı görüyor.' : 'Açık ama henüz kimse ☑ işaretli değil: kimse görmüyor.') : 'Kapalı: hiçbir katılımcı görmez.')),
      h('div', { class: 'ezb-satir' },
        h('a', { class: 'ezb-dugme', href: '#/' + yol('sinav', s.ad), title: 'Katılımcının göreceği sınavı açar' }, '👁️ Önizle'),
        acKapa,
        h('button', { class: 'ezb-dugme', type: 'button', title: 'E-Tablodan yeniden oku', onclick: function () { sinavYenile(); ciz(); } }, '🔄'))));
    const sekmeler = [['sorular', '❓ Sorular (' + D.sorular.length + ')'], ['kisiler', '👥 Kişiler (' + atanan + ')'],
      ['cevaplar', '📨 Cevaplar' + (bekleyen ? ' (⏳ ' + bekleyen + ')' : '')], ['ayarlar', '⚙️ Form ve ayarlar']];
    icerik.appendChild(h('nav', { class: 'ezb-sekmeler kucuk aye-sinav-sekmeler', 'aria-label': 'Sınav bölümleri' }, sekmeler.map(function (x) {
      return h('a', { href: '#/' + yol('sinavlar', s.ad, x[0]), class: x[0] === sekme ? 'secili' : '', 'aria-current': x[0] === sekme ? 'page' : null }, x[1]);
    })));
    const govde = h('div', { class: 'aye-sinav-sekme' });
    icerik.appendChild(govde);
    if (sekme === 'ayarlar') sinavAyarlari(govde, D);
    else if (sekme === 'kisiler') sinavKisileri(govde, D);
    else if (sekme === 'cevaplar') sinavCevaplari(govde, D);
    else sinavSorulari(govde, D);
  }

  /** Formdaki sorular ↔ sitedeki karşılıkları. Döner: { el, uyumlu } */
  function eslesmeTablosu(D) {
    const f = D.sinav.form;
    if (!f) {
      return { uyumlu: false, el: h('div', { class: 'ezb-kart aye-uyarilar' }, h('b', null, '⚠️ Form henüz okunmadı'),
        h('div', { class: 'ezb-kucuk' }, D.sinav.baglanti ? 'Aşağıdaki "🔄 Formu oku" düğmesine basın.' : 'Önce form bağlantısını yazıp kaydedin.')) };
    }
    const gereken = SINAV_SABIT.length + D.sorular.length;
    const n = Math.max(f.alanlar.length, gereken);
    const uyarilar = [];
    const satirlar_ = [];
    for (let i = 0; i < n; i++) {
      const a = f.alanlar[i];
      const q = i >= SINAV_SABIT.length ? D.sorular[i - SINAV_SABIT.length] : null;
      const site = i < SINAV_SABIT.length ? SINAV_SABIT[i] + ' (Sınav Kişileri)' : q ? q.sira + '. soru' + (q.baslik ? ' · ' + q.baslik : ' · ' + kisalt(q.soru || q.metin || '', 40)) : null;
      let hata = !a || !site;
      if (a && q && [2, 3, 4, 5, 7, 9, 10, 13].indexOf(a.t) >= 0) {
        hata = true;
        uyarilar.push('Formun ' + (i + 1) + '. sorusu "' + (FORM_TURU[a.t] || a.t) + '": cevap metin olarak yazılır. Bu soruyu formda "Kısa yanıt" ya da "Paragraf" yapın.');
      }
      satirlar_.push(h('tr', { class: hata ? 'hata' : '' },
        h('td', null, a ? (i + 1) + '.' : '—'),
        h('td', { class: 'kaydir', dir: 'auto' }, a ? a.b : h('i', { class: 'ezb-soluk' }, 'formda yok')),
        h('td', null, a ? FORM_TURU[a.t] || String(a.t) : ''),
        h('td', { 'aria-hidden': 'true' }, hata ? '⚠️' : '↔'),
        h('td', { class: 'kaydir', dir: 'auto' }, site || h('i', { class: 'ezb-soluk' }, 'sitede karşılığı yok'))));
    }
    const uyumlu = f.alanlar.length === gereken && !uyarilar.length;
    return {
      uyumlu: uyumlu,
      el: h('div', null,
        h('p', { class: uyumlu ? 'aye-sinav-uyum iyi' : 'aye-sinav-uyum kotu' }, uyumlu
          ? '✅ Form ve sınav uyumlu: formun ilk 4 sorusu kişi bilgisi, sonraki ' + D.sorular.length + ' soru sınav soruları.'
          : '⚠️ ' + (f.alanlar.length !== gereken ? 'Formda ' + f.alanlar.length + ' soru var; ' + SINAV_SABIT.length + ' sabit + ' + D.sorular.length + ' sınav sorusu = ' + gereken + ' olmalı. ' : '') +
            'Uyum sağlanana kadar "Formu doldurulmuş aç" çalışmaz.'),
        uyarilar.length ? h('ul', { class: 'aye-sinav-uyari-listesi' }, uyarilar.map(function (u) { return h('li', null, u); })) : null,
        h('div', { class: 'ezb-tablo-sarmal' }, h('table', { class: 'ezb-tablo aye-eslesme' },
          h('thead', null, h('tr', null, ['Form', 'Formdaki soru', 'Tür', '', 'Sitedeki karşılığı'].map(function (x) { return h('th', null, x); }))),
          h('tbody', null, satirlar_))),
        h('p', { class: 'ezb-soluk ezb-kucuk' }, (f.baslik ? 'Form: ' + f.baslik + ' · ' : '') + 'okundu: ' + f.okundu +
          (f.kaynak === 'baglanti' ? ' · soru adları okunamadı, sıra önceden doldurulmuş bağlantıdan alındı' : '')))
    };
  }

  function sinavAyarlari(govde, D) {
    const s = D.sinav;
    const ad = h('input', { class: 'ezb-girdi', id: 'aye-sinav-ad', maxlength: '80', value: s.ad });
    const bag = h('input', { class: 'ezb-girdi', id: 'aye-sinav-form', type: 'url', value: s.baglanti, spellcheck: 'false', placeholder: 'https://docs.google.com/forms/d/e/…/viewform' });
    const ac = h('textarea', { class: 'ezb-metin-kutu', id: 'aye-sinav-aciklama', rows: '3', maxlength: '2000', value: s.aciklama });
    const acik = h('input', { type: 'checkbox', id: 'aye-sinav-acik' });
    acik.checked = !!s.acik;
    const kaydet = h('button', { class: 'ezb-dugme basari', type: 'submit' }, '💾 Kaydet');
    govde.appendChild(h('form', {
      class: 'ezb-kart aye-sinav-form', onsubmit: function (e) {
        e.preventDefault();
        mesgul(kaydet, true, bag.value.trim() !== s.baglanti ? 'Form okunuyor…' : 'Kaydediliyor…');
        api('sinavKaydet', { eskiAd: s.ad, ad: ad.value, baglanti: bag.value, aciklama: ac.value, acik: acik.checked }).then(function (r) {
          sinavYenile();
          bildir('✅ Kaydedildi.', 'basari');
          if (r.formHata) bildir(r.formHata, 'hata');
          if (sade(r.ad) !== sade(s.ad) || r.ad !== s.ad) git(yol('sinavlar', r.ad, 'ayarlar')); else ciz();
        }, function (e) { mesgul(kaydet, false); bildir(e.message, 'hata'); });
      }
    },
      h('div', { class: 'ezb-alan' }, h('label', { for: 'aye-sinav-ad' }, 'Sınav adı'), ad,
        h('small', { class: 'ezb-ipucu-yazi' }, 'Ad değişirse E-Tablodaki sütun ve satırlar da değişir.')),
      h('div', { class: 'ezb-alan' }, h('label', { for: 'aye-sinav-form' }, 'Google Form bağlantısı'), bag,
        h('small', { class: 'ezb-ipucu-yazi' }, 'Formda "Gönder" ▸ 🔗 bağlantısı. Form giriş istiyorsa: formda ⋮ ▸ "Önceden doldurulmuş bağlantı al", her soruya bir şey yazın, aldığınız bağlantıyı buraya yapıştırın.')),
      h('div', { class: 'ezb-alan' }, h('label', { for: 'aye-sinav-aciklama' }, 'Açıklama (katılımcı görür)'), ac),
      h('label', { class: 'aye-sinav-onay', for: 'aye-sinav-acik' }, acik, h('span', null, h('b', null, 'Açık'), ' — ☑ işaretli kişiler sınavı görür. Kapalıyken kimse göremez.')),
      h('div', { class: 'ezb-satir' }, kaydet)));

    const oku = h('button', {
      class: 'ezb-dugme', type: 'button', disabled: s.baglanti ? null : true, onclick: function () {
        mesgul(oku, true, 'Form okunuyor…');
        api('sinavFormOku', { sinav: s.ad }).then(function (r) {
          s.form = r.form;
          bildir('✅ Form okundu: ' + r.form.alanlar.length + ' soru.', 'basari');
          sinavYenile();
          ciz();
        }, function (e) { mesgul(oku, false); bildir(e.message, 'hata'); });
      }
    }, '🔄 Formu oku');
    const t = eslesmeTablosu(D);
    govde.appendChild(h('div', { class: 'ezb-kart' },
      h('div', { class: 'aye-havuz-ust' }, h('b', null, '🔗 Form ↔ sınav eşleşmesi'), oku),
      h('p', { class: 'ezb-soluk ezb-kucuk' }, 'Formun ilk 4 sorusu her zaman İsim, Soyad, Bölge, Takım olmalı (Sınav Kişileri\'nden yazılır). 5. sorusu sınavın 1. sorusudur, sonrakiler sırayla. Formda soru ekleyip sıralarsanız "Formu oku"ya yeniden basın.'),
      t.el));
  }

  function sinavSorulari(govde, D) {
    const s = D.sinav;
    govde.appendChild(h('div', { class: 'ezb-satir aye-sinav-ekle' },
      h('a', { class: 'ezb-dugme ana', href: '#/' + yol('sinavlar', s.ad, 'algila'), title: 'Formdaki soruları okuyup E-Tablodaki ayetlerle karşılaştırır' }, '🪄 Formdan algıla'),
      h('a', { class: 'ezb-dugme', href: '#/' + yol('sinavlar', s.ad, 'soru', 'yeni-bosluk') }, '➕ 🧩 Boşluk sorusu'),
      h('a', { class: 'ezb-dugme', href: '#/' + yol('sinavlar', s.ad, 'soru', 'yeni-soru') }, '➕ ✍️ Yazılı soru'),
      h('span', { class: 'ezb-soluk ezb-kucuk' }, 'Sıra formdaki sırayla aynı olmalı: 1. soru = formun 5. sorusu.')));
    if (!D.sorular.length) {
      govde.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('p', null,
        'Henüz soru yok. En kolayı: ', h('a', { href: '#/' + yol('sinavlar', s.ad, 'algila') }, '🪄 Formdan algıla'),
        ' — site formdaki "( )" boşlukları ayetlerle karşılaştırıp soruları kendisi hazırlar. Ya da elle ekleyin: boşluk sorusunda ayeti seçip boşlukları harf harf işaretlersiniz; yazılı soruda cevabı katılımcı yazar.')));
      return;
    }
    function islem(q, ad, veri, d) {
      mesgul(d, true, '');
      api(ad, Object.assign({ sinav: s.ad, satir: q.satir }, veri)).then(function () { sinavYenile(); ciz(); },
        function (e) { mesgul(d, false); bildir(e.message, 'hata'); });
    }
    D.sorular.forEach(function (q, i) {
      const onizleme = h('div', { class: 'aye-metin aye-sinav-onizleme', dir: 'auto' });
      if (q.tur === 'bosluk') {
        let bas = 0;
        q.konumlar.forEach(function (k, bi) {
          if (k[0] > bas) satirliEkle(onizleme, q.metin.slice(bas, k[0]));
          onizleme.appendChild(h('mark', { class: 'aye-sinav-isaret' }, h('sup', null, bi + 1), satirsiz(q.metin.slice(k[0], k[1]))));
          bas = k[1];
        });
        if (bas < q.metin.length) satirliEkle(onizleme, q.metin.slice(bas));
      } else {
        satirliEkle(onizleme, q.soru);
      }
      const yukari = h('button', { class: 'ezb-dugme kucuk', type: 'button', disabled: i === 0 ? true : null, 'aria-label': 'Yukarı taşı', title: 'Yukarı taşı', onclick: function () { islem(q, 'sinavSoruTasi', { yon: -1 }, this); } }, '↑');
      const asagi = h('button', { class: 'ezb-dugme kucuk', type: 'button', disabled: i === D.sorular.length - 1 ? true : null, 'aria-label': 'Aşağı taşı', title: 'Aşağı taşı', onclick: function () { islem(q, 'sinavSoruTasi', { yon: 1 }, this); } }, '↓');
      const sil = h('button', {
        class: 'ezb-dugme kucuk tehlike', type: 'button', 'aria-label': q.sira + '. soruyu sil', onclick: function () {
          const d = this;
          onayla(q.sira + '. soru silinsin mi?', 'E-Tablodaki satırı da silinir; sonraki soruların sırası bir kayar. Formdaki soruyu da silmeyi unutmayın.', '🗑️ Sil', true).then(function (ok) {
            if (ok) islem(q, 'sinavSoruSil', {}, d);
          });
        }
      }, '🗑️');
      govde.appendChild(h('div', { class: 'ezb-kart aye-sinav-soru yonetim', 'data-sira': q.sira },
        h('div', { class: 'aye-sinav-soru-ust' },
          h('span', { class: 'aye-sinav-no' }, q.sira),
          h('div', { class: 'aye-sinav-soru-baslik' },
            h('b', null, (q.tur === 'bosluk' ? '🧩 Boşluk · ' + (q.cevaplama === 'yazarak' ? 'Yazarak' : 'Seçerek') : '✍️ Yazılı soru') + (q.baslik ? ' · ' + q.baslik : '')),
            h('small', { class: 'ezb-soluk' }, 'Formda ' + (q.sira + SINAV_SABIT.length) + '. soru · E-Tablo satırı ' + q.satir)),
          h('div', { class: 'ezb-satir aye-sinav-soru-eylem' }, yukari, asagi,
            h('a', { class: 'ezb-dugme kucuk', href: '#/' + yol('sinavlar', s.ad, 'soru', String(q.satir)) }, '✏️ Düzenle'), sil)),
        onizleme,
        q.tur === 'soru' ? h('div', { class: 'aye-sinav-kabul ezb-kucuk' }, h('b', null, 'Kabul edilen: '),
          q.ayetKabul ? 'ayetin metni' : q.kabul.map(function (x) { return '«' + kisalt(satirsiz(x), 80) + '»'; }).join(' · ')) : null,
        q.tur === 'bosluk' && q.cevaplama === 'secerek' && q.celdirici.length ? h('div', { class: 'aye-sinav-kabul ezb-kucuk' }, h('b', null, 'Çeldiriciler: '), q.celdirici.join(' · ')) : null,
        q.uyarilar.length ? h('div', { class: 'ezb-uyari-yazi' }, '⚠️ ' + q.uyarilar.join(' ')) : null));
    });
  }

  /** Formdaki soruları okuyup E-Tablodaki ayetlerle karşılaştırır; önizleme, sonra hepsini birden sınava yazar. */
  function sinavAlgila(icerik, D) {
    const s = D.sinav;
    const geri = '#/' + yol('sinavlar', s.ad, 'sorular');
    icerik.appendChild(h('a', { class: 'ezb-geri', href: geri }, '← ' + s.ad));
    icerik.appendChild(h('div', { class: 'aye-bolum-ust' },
      h('h1', { class: 'ezb-baslik' }, '🪄 Formdaki soruları algıla'),
      h('p', { class: 'ezb-alt-baslik' }, 'Site formun ' + (SINAV_SABIT.length + 1) + '. sorusundan sonrasını okur: "Fatiha 1:2" gibi başlıktan bölümü, satır başındaki numaradan ayeti, ' +
        'içi boş "(      )" parantezlerden boşlukları bulur ve E-Tablodaki ayetle kelime kelime karşılaştırır. Boşluğun cevabı ayette o yere düşen kelimedir.')));
    const govde = h('div', { class: 'aye-algila' });
    icerik.appendChild(govde);
    if (!s.baglanti) {
      govde.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('p', null, 'Önce ', h('a', { href: '#/' + yol('sinavlar', s.ad, 'ayarlar') }, '⚙️ Form ve ayarlar'), '\'da form bağlantısını yazın.')));
      return;
    }
    function yukle() {
      govde.textContent = '';
      govde.appendChild(yukleniyor('Form okunuyor, ayetlerle karşılaştırılıyor…'));
      api('sinavFormAlgila', { sinav: s.ad }).then(goster, function (e) {
        govde.textContent = '';
        govde.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('p', { class: 'ezb-uyari-yazi' }, '⚠️ ' + e.message),
          h('div', { class: 'ezb-satir' }, h('button', { class: 'ezb-dugme', type: 'button', onclick: yukle }, '🔄 Yeniden dene'),
            h('a', { class: 'ezb-dugme', href: '#/' + yol('sinavlar', s.ad, 'ayarlar') }, '⚙️ Form ve ayarlar'))));
      });
    }
    function goster(r) {
      govde.textContent = '';
      const say = { iyi: 0, kontrol: 0, yok: 0 };
      r.sorular.forEach(function (q) { say[q.durum]++; });
      let cevaplama = 'secerek';
      govde.appendChild(h('div', { class: 'ezb-kart aye-algila-ozet' },
        h('p', null, h('b', null, 'Formda ' + r.form.soruSayisi + ' soru: '), SINAV_SABIT.length + ' kişi bilgisi + ' + r.sorular.length + ' sınav sorusu.'),
        h('div', { class: 'aye-rozetler' },
          say.iyi ? h('span', { class: 'aye-oneri tam' }, '✅ ' + say.iyi + ' bulundu') : null,
          say.kontrol ? h('span', { class: 'aye-oneri benzer' }, '⚠️ ' + say.kontrol + ' kontrol edin') : null,
          say.yok ? h('span', { class: 'aye-oneri yanlis' }, '❌ ' + say.yok + ' bulunamadı') : null),
        r.sorular.some(function (q) { return q.tur === 'bosluk'; }) ? h('div', { class: 'aye-soru-cevaplama', role: 'radiogroup', 'aria-label': 'Boşluk soruları nasıl cevaplansın' },
          [['secerek', '👆 Seçerek', 'cevaplar karışık kelime olarak verilir'], ['yazarak', '⌨️ Yazarak', 'katılımcı boşluğa kendisi yazar']].map(function (x) {
            const g = h('input', { type: 'radio', name: 'aye-algila-cevaplama', value: x[0], onchange: function () {
              cevaplama = x[0];
              govde.querySelectorAll('.aye-algila-ozet .aye-sinav-onay').forEach(function (l) { l.classList.toggle('secili', l.querySelector('input').checked); });
            } });
            g.checked = x[0] === cevaplama;
            return h('label', { class: 'aye-sinav-onay' + (g.checked ? ' secili' : '') }, g, h('span', null, h('b', null, 'Boşluklar ' + x[1]), h('small', { class: 'ezb-soluk' }, ' — ' + x[2])));
          })) : null,
        h('p', { class: 'ezb-soluk ezb-kucuk' }, 'Kaydettikten sonra her soruyu ✏️ Düzenle ile değiştirebilirsiniz (boşluğu daraltmak, Seçerek/Yazarak, kabul edilen cevaplar).')));

      r.sorular.forEach(function (q) {
        const onizleme = h('div', { class: 'aye-metin aye-sinav-onizleme', dir: 'auto' });
        if (q.tur === 'bosluk') {
          let bas = 0;
          q.konumlar.forEach(function (k, bi) {
            if (k[0] > bas) satirliEkle(onizleme, q.metin.slice(bas, k[0]));
            onizleme.appendChild(h('mark', { class: 'aye-sinav-isaret' }, h('sup', null, bi + 1), satirsiz(q.metin.slice(k[0], k[1]))));
            bas = k[1];
          });
          if (bas < q.metin.length) satirliEkle(onizleme, q.metin.slice(bas));
        } else satirliEkle(onizleme, q.onizleme || q.soru || '');
        const durum = { iyi: ['tam', '✅ Bulundu'], kontrol: ['benzer', '⚠️ Kontrol edin'], yok: ['yanlis', '❌ Bulunamadı'] }[q.durum];
        govde.appendChild(h('div', { class: 'ezb-kart aye-sinav-soru aye-algila-soru ' + q.durum, 'data-no': q.no },
          h('div', { class: 'aye-sinav-soru-ust' },
            h('span', { class: 'aye-sinav-no', title: 'Formdaki sıra' }, q.no),
            h('div', { class: 'aye-sinav-soru-baslik' },
              h('b', null, (q.tur === 'bosluk' ? '🧩 Boşluk · ' + q.konumlar.length + ' boşluk' : '✍️ Yazılı soru') + (q.baslik ? ' · ' + q.baslik : '')),
              h('small', { class: 'ezb-soluk' }, 'Formda ' + q.no + '. soru → sitede ' + (q.no - SINAV_SABIT.length) + '. soru' + (q.oran && q.tur === 'bosluk' ? ' · ayetle eşleşme %' + q.oran : ''))),
            h('span', { class: 'aye-oneri ' + durum[0] }, durum[1])),
          onizleme,
          q.tur === 'bosluk' ? h('div', { class: 'aye-algila-cevap' }, h('b', null, 'Forma yazılır: '), q.cevaplar.map(function (c, i) { return (i + 1) + '. ' + c; }).join(' ')) :
            h('div', { class: 'aye-sinav-kabul ezb-kucuk' }, h('b', null, 'Kabul edilen: '), q.ayetKabul ? 'ayetin metni' : 'yok — kaydettikten sonra ✏️ Düzenle ile yazın'),
          q.farklar.length ? h('div', { class: 'aye-algila-farklar' }, h('b', null, '≠ Formdaki metin E-Tablodakinden farklı:'),
            h('ul', null, q.farklar.map(function (f) {
              return h('li', null, f.f && f.t ? ['Formda «', h('b', null, f.f), '» · E-Tabloda «', h('b', null, f.t), '»'] :
                f.f ? ['Formda fazla: «', h('b', null, f.f), '»'] : ['Formda yok: «', h('b', null, f.t), '»']);
            }))) : null,
          q.uyarilar.length ? h('ul', { class: 'aye-sinav-uyari-listesi' }, q.uyarilar.map(function (u) { return h('li', null, u); })) : null,
          h('details', { class: 'aye-cevap-kabul ezb-kucuk' }, h('summary', null, 'Formdaki metin' + (q.kaynak ? ' · ' + q.kaynak : '')),
            (function () { const d = h('div', { class: 'aye-cevap-metin', dir: 'auto' }); satirliEkle(d, q.formMetin || q.formBaslik || ''); return d; })())));
      });

      const yazDugme = h('button', { class: 'ezb-dugme basari', type: 'button', onclick: function () {
        const d = this;
        const ileri = function () {
          mesgul(d, true, 'Yazılıyor…');
          api('sinavSorulariYaz', {
            sinav: s.ad, degistir: true, sorular: r.sorular.map(function (q) {
              return {
                tur: q.tur, bolum: q.bolumAnahtar || '', ayet: q.ayet || '', cevaplama: cevaplama,
                metinKontrol: q.tur === 'bosluk' ? q.metin : undefined, konumlar: q.konumlar || [],
                soru: q.soru || '', kabul: q.ayetKabul ? [] : (q.kabul || [])
              };
            })
          }).then(function (x) {
            sinavYenile();
            bildir('✅ ' + x.eklenen + ' soru sınava yazıldı.' + (say.kontrol + say.yok ? ' ⚠️ işaretlileri ✏️ Düzenle ile kontrol edin.' : ''), 'basari');
            location.hash = geri;
          }, function (e) { mesgul(d, false); bildir(e.message, 'hata'); });
        };
        if (!r.mevcut) { ileri(); return; }
        onayla('Var olan ' + r.mevcut + ' soru silinsin mi?', 'Sınavın şimdiki soruları silinir; yerine formdaki ' + r.sorular.length + ' soru formdaki sırayla yazılır. Gelmiş cevaplar silinmez.', '🪄 Değiştir', true)
          .then(function (ok) { if (ok) ileri(); });
      } }, '✓ ' + r.sorular.length + ' soruyu sınava yaz');
      govde.appendChild(h('div', { class: 'ezb-ozet-cubugu' }, h('a', { class: 'ezb-dugme', href: geri }, 'Vazgeç'),
        h('span', { class: 'ezb-soluk ezb-kucuk' }, r.mevcut ? '⚠️ Sınavdaki ' + r.mevcut + ' soru bunlarla değişir.' : 'Sorular formdaki sırayla yazılır.'), yazDugme));
    }
    yukle();
  }

  function sinavSoruEditoru(icerik, D, param) {
    const s = D.sinav;
    const eski = /^\d+$/.test(param) ? D.sorular.filter(function (q) { return String(q.satir) === param; })[0] : null;
    if (/^\d+$/.test(param) && !eski) { bulunamadi(icerik, 'Bu soru bulunamadı. "🔄" ile yenileyip tekrar deneyin.'); return; }
    const Q = eski ? {
      tur: eski.tur, cevaplama: eski.cevaplama || 'secerek', bolum: eski.bolumAnahtar, ayet: eski.bolumAnahtar ? eski.ayet : '',
      soru: eski.tur === 'soru' && !eski.ozelSoru ? '' : eski.soru, metin: eski.ozelMetin ? eski.metin : '',
      kabul: eski.ayetKabul ? [] : (eski.kabul || []).slice(), celdirici: (eski.celdirici || []).slice(),
      konumlar: (eski.konumlar || []).map(function (k) { return k.slice(); })
    } : { tur: param === 'yeni-soru' ? 'soru' : 'bosluk', cevaplama: 'secerek', bolum: '', ayet: '', soru: '', metin: '', kabul: [], celdirici: [], konumlar: [] };
    if (!eski && bolumler().length && Q.tur === 'bosluk') { Q.bolum = bolumler()[0].anahtar; Q.ayet = bolumler()[0].ayetler[0].no; }
    let degisti = false;
    const geri = '#/' + yol('sinavlar', s.ad, 'sorular');
    icerik.appendChild(h('a', { class: 'ezb-geri', href: geri }, '← ' + s.ad));
    icerik.appendChild(h('div', { class: 'aye-bolum-ust' },
      h('h1', { class: 'ezb-baslik' }, eski ? '✏️ ' + eski.sira + '. soru' : '➕ Yeni soru'),
      h('p', { class: 'ezb-alt-baslik' }, eski ? 'Formda ' + (eski.sira + SINAV_SABIT.length) + '. soru · E-Tablo satırı ' + eski.satir : 'Sona eklenir: formda ' + (D.sorular.length + 1 + SINAV_SABIT.length) + '. soru olur.')));
    const kart = h('div', { class: 'ezb-kart aye-soru-editor' });
    icerik.appendChild(kart);
    const kaydetDugme = h('button', { class: 'ezb-dugme basari', type: 'button', onclick: kaydet }, '💾 Kaydet');
    icerik.appendChild(h('div', { class: 'ezb-ozet-cubugu' }, h('a', { class: 'ezb-dugme', href: geri }, 'Vazgeç'), kaydetDugme));

    function ayetBul() { const m = Q.bolum ? ayetMetni(bolumBul(Q.bolum), Q.ayet) : null; return m === null ? null : { metin: m }; }
    function metinAl() { const a = ayetBul(); return Q.bolum ? (a ? a.metin : '') : Q.metin; }

    function ciz_() {
      kart.textContent = '';
      // tür
      kart.appendChild(h('div', { class: 'ezb-sekmeler kucuk', role: 'tablist', 'aria-label': 'Soru türü' },
        [['bosluk', '🧩 Boşluk doldurma'], ['soru', '✍️ Yazılı soru']].map(function (x) {
          return h('button', {
            type: 'button', role: 'tab', class: Q.tur === x[0] ? 'secili' : '', 'aria-selected': String(Q.tur === x[0]),
            onclick: function () { if (Q.tur === x[0]) return; Q.tur = x[0]; degisti = true; if (Q.tur === 'bosluk' && !Q.bolum && !Q.metin && bolumler().length) { Q.bolum = bolumler()[0].anahtar; Q.ayet = bolumler()[0].ayetler[0].no; Q.konumlar = []; } ciz_(); }
          }, x[1]);
        })));
      // ayet seçimi
      const bSec = h('select', { class: 'ezb-secim', id: 'aye-soru-bolum', onchange: function () {
        Q.bolum = this.value === '__metin' ? '' : this.value;
        const b = Q.bolum ? bolumBul(Q.bolum) : null;
        Q.ayet = b ? b.ayetler[0].no : '';
        if (this.value === '__metin' && !Q.metin) Q.metin = '';
        Q.konumlar = []; degisti = true; ciz_();
      } },
        h('option', { value: Q.tur === 'bosluk' ? '__metin' : '' }, Q.tur === 'bosluk' ? '✏️ Kendi metnim' : '— Ayet yok (serbest soru) —'),
        bolumler().map(function (b) { return h('option', { value: b.anahtar }, bolumAdi(b)); }));
      bSec.value = Q.bolum || (Q.tur === 'bosluk' ? '__metin' : '');
      const b = Q.bolum ? bolumBul(Q.bolum) : null;
      const aralik = b && Q.ayet && !b.ayetler.some(function (a) { return a.no === Q.ayet; }) && ayetMetni(b, Q.ayet) !== null;
      const aSec = b ? h('select', { class: 'ezb-secim', id: 'aye-soru-ayet', onchange: function () { Q.ayet = this.value; Q.konumlar = []; degisti = true; ciz_(); } },
        aralik ? h('option', { value: Q.ayet }, ayetAdi(Q.ayet) + ' (birlikte)') : null,
        b.ayetler.map(function (a) { return h('option', { value: a.no }, ayetAdi(a.no) + ' — ' + kisalt(satirsiz(a.metin), 50)); })) : null;
      if (aSec) aSec.value = Q.ayet;
      kart.appendChild(h('div', { class: 'aye-soru-ayet' },
        h('div', { class: 'ezb-alan' }, h('label', { for: 'aye-soru-bolum' }, Q.tur === 'bosluk' ? 'Metin' : 'Ayet (isteğe bağlı)'), bSec),
        aSec ? h('div', { class: 'ezb-alan' }, h('label', { for: 'aye-soru-ayet' }, 'Ayet'), aSec) : null));
      if (Q.bolum && !ayetBul()) kart.appendChild(h('p', { class: 'ezb-uyari-yazi' }, '⚠️ Bu ayet artık "İçerik" sayfasında yok. Başka bir ayet seçin.'));

      // yönerge / soru metni
      const soruAlan = h('textarea', { class: 'ezb-metin-kutu', id: 'aye-soru-metni', rows: Q.tur === 'soru' ? '3' : '2', maxlength: '2000', dir: 'auto', value: Q.soru,
        placeholder: Q.tur === 'soru' ? (Q.bolum ? 'Boş bırakırsanız: "' + bolumAdi(b) + ' ' + ayetAdi(Q.ayet) + 'i ezberden yazın."' : 'Ör. Tanrı kaç tanedir?') : 'İsteğe bağlı. Boşsa: "Boşluklara uygun kelimeleri seçin."',
        oninput: function () { Q.soru = this.value; degisti = true; } });
      kart.appendChild(h('div', { class: 'ezb-alan' }, h('label', { for: 'aye-soru-metni' }, Q.tur === 'soru' ? 'Soru' : 'Yönerge (isteğe bağlı)'), soruAlan));

      if (Q.tur === 'bosluk') {
        if (!Q.bolum) {
          kart.appendChild(h('div', { class: 'ezb-alan' }, h('label', { for: 'aye-soru-ozel' }, 'Metin ("/" alt satır)'),
            h('textarea', { class: 'ezb-metin-kutu', id: 'aye-soru-ozel', rows: '3', maxlength: '5000', dir: 'auto', value: Q.metin,
              onchange: function () { if (this.value.trim() === Q.metin) return; Q.metin = this.value.trim(); Q.konumlar = []; degisti = true; ciz_(); } })));
        }
        kart.appendChild(h('div', { class: 'aye-soru-cevaplama', role: 'radiogroup', 'aria-label': 'Cevaplama' },
          [['secerek', '👆 Seçerek', 'Cevaplar ve çeldiriciler karışık kelime olarak verilir'], ['yazarak', '⌨️ Yazarak', 'Katılımcı boşluğa kendisi yazar']].map(function (x) {
            const r = h('input', { type: 'radio', name: 'aye-cevaplama', value: x[0], onchange: function () { Q.cevaplama = x[0]; degisti = true; ciz_(); } });
            r.checked = Q.cevaplama === x[0];
            return h('label', { class: 'aye-sinav-onay' + (r.checked ? ' secili' : '') }, r, h('span', null, h('b', null, x[1]), h('small', { class: 'ezb-soluk' }, ' — ' + x[2])));
          })));
        const metin = metinAl();
        if (metin) {
          const E = { metin: metin, konumlar: Q.konumlar };
          const ozet = h('div', { class: 'ezb-soluk ezb-kucuk' });
          const ed = isaretEditoru(E, {
            degisti: function () { degisti = true; },
            guncelle: function () { Q.konumlar = E.konumlar; ozet.textContent = E.konumlar.length ? E.konumlar.length + ' boşluk · forma "1. … 2. …" diye yazılır' : 'En az bir boşluk işaretleyin.'; }
          });
          kart.appendChild(isaretBasligi(ed.temizle, '🖍️ Boşlukları işaretleyin'));
          ed.alanlar.forEach(function (x) { kart.appendChild(x); });
          kart.appendChild(ozet);
          ed.ciz();
        } else if (!Q.bolum) kart.appendChild(h('p', { class: 'ezb-soluk' }, 'Metni yazıp kutunun dışına dokunun; sonra boşlukları işaretleyin.'));
        if (Q.cevaplama === 'secerek') {
          kart.appendChild(h('div', { class: 'ezb-alan aye-ara-baslik' }, h('label', { for: 'aye-soru-celdirici' }, 'Çeldiriciler (isteğe bağlı)'),
            h('input', { class: 'ezb-girdi', id: 'aye-soru-celdirici', dir: 'auto', value: Q.celdirici.join(' | '), placeholder: 'kelime | kelime',
              oninput: function () { Q.celdirici = this.value.split('|').map(function (x) { return x.trim(); }).filter(Boolean); degisti = true; } }),
            h('small', { class: 'ezb-ipucu-yazi' }, '" | " ile ayırın. Boşsa site metnin diğer kelimelerinden seçer.')));
        }
      } else {
        kart.appendChild(h('div', { class: 'ezb-alan' }, h('label', { for: 'aye-soru-kabul' }, 'Kabul edilen cevaplar (her satıra bir cevap)'),
          h('textarea', { class: 'ezb-metin-kutu', id: 'aye-soru-kabul', rows: '3', dir: 'auto', value: Q.kabul.join('\n'),
            placeholder: Q.bolum ? 'Boş bırakırsanız cevap ayetin metni olur.' : 'Tanrı bir tanedir\nTanrı evrende tektir',
            oninput: function () { Q.kabul = this.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); degisti = true; } }),
          h('small', { class: 'ezb-ipucu-yazi' }, 'Site yalnızca öneri yapar (✓ aynı · ≈ benzer · ✗ farklı); doğru sayıp saymamaya siz karar verirsiniz.')));
      }
    }

    function kaydet() {
      const a = ayetBul();
      if (Q.bolum && !a) { bildir('Bir ayet seçin.', 'hata'); return; }
      mesgul(kaydetDugme, true, 'Kaydediliyor…');
      api('sinavSoruKaydet', {
        sinav: s.ad, satir: eski ? eski.satir : '', tur: Q.tur, cevaplama: Q.cevaplama, bolum: Q.bolum, ayet: Q.ayet,
        soru: Q.soru, metin: Q.metin, metinKontrol: Q.tur === 'bosluk' ? metinAl() : undefined, konumlar: Q.konumlar, kabul: Q.kabul, celdirici: Q.celdirici
      }).then(function () {
        degisti = false;
        sinavYenile();
        bildir('✅ Soru E-Tabloya yazıldı.', 'basari');
        location.hash = geri;
      }, function (e) { mesgul(kaydetDugme, false); bildir(e.message, 'hata'); });
    }
    S.temizle.push(function () { if (degisti) bildir('Soru kaydedilmedi.'); });
    ciz_();
  }

  function sinavKisileri(govde, D) {
    const s = D.sinav;
    const ara = h('input', { class: 'ezb-girdi', type: 'search', placeholder: '🔎 Ad, kullanıcı adı, bölge, takım…', 'aria-label': 'Kişi ara', oninput: function () { listeCiz(); } });
    const liste = h('div', { class: 'aye-sinav-kisiler' });
    const sayac = h('span', { class: 'ezb-soluk ezb-kucuk' });
    function gorunen() {
      const q = sade(ara.value);
      return D.kisiler.filter(function (k) { return !q || sade([k.ad, k.kullanici, k.isim, k.soyad, k.bolge, k.takim].join(' ')).indexOf(q) >= 0; });
    }
    function toplu(atanmis, d) {
      const l = gorunen().filter(function (k) { return k.hesap && k.atanmis !== atanmis; });
      if (!l.length) return;
      mesgul(d, true, '…');
      api('sinavKisiAyarla', { sinav: s.ad, kullanicilar: l.map(function (k) { return k.kullanici; }), atanmis: atanmis }).then(function (r) {
        guncelle(r.kisiler);
        mesgul(d, false);
        sinavYenileListe();
        listeCiz();
      }, function (e) { mesgul(d, false); bildir(e.message, 'hata'); });
    }
    function guncelle(gelen) {
      gelen.forEach(function (g) {
        const k = D.kisiler.filter(function (x) { return sade(x.kullanici) === sade(g.kullanici); })[0];
        if (k) Object.assign(k, { isim: g.isim, soyad: g.soyad, bolge: g.bolge, takim: g.takim, atanmis: g.atanmis, kayit: true });
      });
    }
    govde.appendChild(h('div', { class: 'ezb-kart' },
      h('p', { class: 'ezb-kucuk' }, '☑ işaretli kişiler bu sınavı ', h('b', null, 'yalnızca sınav Açık iken'), ' görür. İşaretsiz kişilerin menüsünde sınav hiç çıkmaz. ',
        'İsim, Soyad, Bölge ve Takım formun ilk 4 sorusuna yazılır; E-Tablodaki "Sınav Kişileri" sayfasından ya da ✏️ ile buradan düzenlenir.'),
      h('div', { class: 'ezb-satir' }, ara,
        h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: function () { toplu(true, this); } }, '☑ Görünenlerin hepsi'),
        h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: function () { toplu(false, this); } }, '☐ Hiçbiri'), sayac)));
    govde.appendChild(liste);
    function listeCiz() {
      liste.textContent = '';
      const l = gorunen();
      sayac.textContent = D.kisiler.filter(function (k) { return k.atanmis; }).length + ' kişi işaretli';
      if (!l.length) { liste.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('p', null, D.kisiler.length ? 'Aramaya uyan kişi yok.' : 'Henüz katılımcı hesabı yok.'))); return; }
      l.forEach(function (k) {
        const kutu = h('input', { type: 'checkbox', 'aria-label': (k.ad || k.kullanici) + ' bu sınavı görsün', disabled: k.hesap ? null : true });
        kutu.checked = k.atanmis;
        kutu.addEventListener('change', function () {
          const istenen = kutu.checked;
          kutu.disabled = true;
          api('sinavKisiAyarla', { sinav: s.ad, kullanici: k.kullanici, atanmis: istenen }).then(function (r) {
            guncelle(r.kisiler);
            sinavYenileListe();
            listeCiz();
          }, function (e) { kutu.checked = !istenen; kutu.disabled = false; bildir(e.message, 'hata'); });
        });
        const eksik = SINAV_SABIT.filter(function (x, i) { return !k[['isim', 'soyad', 'bolge', 'takim'][i]]; });
        const bilgi = h('div', { class: 'aye-sinav-kisi-bilgi ezb-kucuk' },
          k.kayit ? [k.isim, k.soyad].filter(Boolean).join(' ') + (k.bolge || k.takim ? ' · ' + [k.bolge, k.takim].filter(Boolean).join(' · ') : '') : h('span', { class: 'ezb-soluk' }, 'Sınav Kişileri\'nde satırı yok (☑ işaretleyince açılır)'),
          k.kayit && eksik.length ? h('span', { class: 'ezb-uyari-yazi' }, ' ⚠️ ' + eksik.join(', ') + ' boş') : null);
        const satir = h('div', { class: 'ezb-kart aye-sinav-kisi' + (k.atanmis ? ' secili' : ''), 'data-kisi': k.kullanici },
          h('label', { class: 'aye-sinav-kisi-sec' }, kutu,
            h('span', null, h('b', null, k.ad || k.kullanici), h('small', { class: 'ezb-soluk' }, ' ' + k.kullanici + (k.hesap ? '' : ' · hesabı yok') + (k.bekliyor ? ' · onay bekliyor' : '')))),
          bilgi,
          k.durum ? h('span', { class: 'aye-sinav-cip ' + k.durum }, k.durum === 'bekliyor' ? '⏳ Cevap bekliyor' : k.durum === 'gonderildi' ? '✅ Forma gönderildi' : '↩️ Geri çevrildi') : null,
          h('button', { class: 'ezb-dugme kucuk', type: 'button', 'aria-label': (k.ad || k.kullanici) + ' bilgilerini düzenle', onclick: function () { duzenle(k, satir); } }, '✏️'));
        liste.appendChild(satir);
      });
    }
    function duzenle(k, satir) {
      const alanlar = ['isim', 'soyad', 'bolge', 'takim'].map(function (a, i) {
        return h('input', { class: 'ezb-girdi', value: k[a] || '', maxlength: '100', placeholder: SINAV_SABIT[i], 'aria-label': SINAV_SABIT[i] });
      });
      const d = h('button', { class: 'ezb-dugme kucuk basari', type: 'submit' }, '💾 Kaydet');
      const form = h('form', {
        class: 'aye-sinav-kisi-form', onsubmit: function (e) {
          e.preventDefault();
          mesgul(d, true, '…');
          api('sinavKisiAyarla', { sinav: s.ad, kullanici: k.kullanici, bilgi: { isim: alanlar[0].value, soyad: alanlar[1].value, bolge: alanlar[2].value, takim: alanlar[3].value } }).then(function (r) {
            guncelle(r.kisiler);
            sinavYenileListe();
            bildir('✅ ' + (k.ad || k.kullanici) + ' bilgileri yazıldı.', 'basari');
            listeCiz();
          }, function (e2) { mesgul(d, false); bildir(e2.message, 'hata'); });
        }
      }, alanlar, d, h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: listeCiz }, 'Vazgeç'));
      satir.appendChild(form);
      alanlar[0].focus();
    }
    listeCiz();
  }
  /** Kişi/işaret değişince ayrıntı önbelleği kalır, sınav listesi yenilenir. */
  function sinavYenileListe() { if (S.sinavY) delete S.sinavY['']; }

  function oneriCipi(x) {
    const o = x.o;
    if (o.t === 'tam') return h('span', { class: 'aye-oneri tam', title: 'Kabul edilen cevapla aynı' }, '✓ tam');
    if (o.t === 'benzer') return h('span', { class: 'aye-oneri benzer', title: 'Kelimelerin %' + o.y + '\'i aynı sırada' }, '≈ %' + o.y + ' benzer');
    if (o.t === 'bos') return h('span', { class: 'aye-oneri bos' }, '∅ boş');
    return h('span', { class: 'aye-oneri yanlis', title: o.y ? 'Benzerlik %' + o.y : '' }, '✗ farklı' + (o.y ? ' (%' + o.y + ')' : ''));
  }

  function sinavCevaplari(govde, D) {
    const s = D.sinav;
    const bekleyen = D.cevaplar.filter(function (c) { return c.durum === 'bekliyor'; });
    if (!D.cevaplar.length) {
      govde.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('div', { class: 'ezb-buyuk-ikon', 'aria-hidden': 'true' }, '📨'), h('p', null, 'Henüz gönderilen cevap yok.')));
      return;
    }
    const es = eslesmeTablosu(D);
    if (!es.uyumlu) {
      govde.appendChild(h('a', { class: 'ezb-kart aye-uyarilar aye-ipucu-karti', href: '#/' + yol('sinavlar', s.ad, 'ayarlar') },
        h('span', { class: 'aye-devam-ikon', 'aria-hidden': 'true' }, '⚠️'),
        h('span', { class: 'aye-devam-yazi' }, h('b', null, 'Form ile sınav şu an uyumlu değil'), h('span', null, 'Yeni cevaplar forma aktarılamayabilir. "Form ve ayarlar"da eşleşmeye bakın.')),
        h('span', { class: 'aye-ok', 'aria-hidden': 'true' }, '›')));
    }
    govde.appendChild(h('p', { class: 'ezb-soluk ezb-kucuk' }, (bekleyen.length ? '⏳ ' + bekleyen.length + ' cevap onayınızı bekliyor. ' : '') +
      'Cevabı inceleyin → "📝 Formu doldurulmuş aç" (yeni sekme) → formda Gönder\'e siz basın → buraya dönüp "✓ Gönderdim". Gizli pencere için bağlantıyı kopyalayıp yapıştırın.'));
    D.cevaplar.forEach(function (c) { govde.appendChild(cevapKarti(c)); });

    function cevapKarti(c) {
      const dogruEl = h('span', { class: 'aye-cevap-dogru' });
      function dogruYaz() { dogruEl.textContent = c.toplam ? c.dogru + ' / ' + c.toplam + ' doğru' : ''; }
      dogruYaz();
      const cip = h('span', { class: 'aye-sinav-cip ' + c.durum }, c.durum === 'bekliyor' ? '⏳ Onay bekliyor' : c.durum === 'gonderildi' ? '✅ Forma gönderildi' : '↩️ Geri çevrildi');
      const kart = h('details', { class: 'ezb-kart aye-cevap-karti ' + c.durum, open: c.durum === 'bekliyor' && c.enSon ? true : null, 'data-cevap': c.id },
        h('summary', null,
          h('span', { class: 'aye-cevap-kim' }, h('b', null, c.ad || c.kullanici), h('small', { class: 'ezb-soluk' }, ' ' + c.tarih)),
          h('span', { class: 'aye-rozetler' }, cip, dogruEl)));
      if (c.hata) { kart.appendChild(h('p', { class: 'ezb-uyari-yazi' }, c.hata)); return kart; }
      kart.appendChild(h('p', { class: 'ezb-kucuk aye-cevap-kisi' }, '👤 ' + [c.isim, c.soyad].filter(Boolean).join(' ') + ' · ' + (c.bolge || '—') + ' · ' + (c.takim || '—')));
      function isaretle(k, deger, d) {
        const yeni = Object.assign({}, c.isaret);
        if (yeni[k] === deger) delete yeni[k]; else yeni[k] = deger;
        d.disabled = true;
        api('sinavCevapIsle', { id: c.id, islem: 'isaret', isaret: yeni }).then(function (r) {
          c.isaret = r.isaret; c.dogru = r.dogru; c.toplam = r.toplam;
          sinavYenileListe();
          dogruYaz();
          sorularCiz();
        }, function (e) { d.disabled = false; bildir(e.message, 'hata'); });
      }
      function karar(k, oneri) {
        const v = c.isaret[k];
        const etkin = v !== undefined ? v : oneri;
        return h('span', { class: 'aye-karar' },
          h('button', { type: 'button', class: 'aye-karar-dugme dogru' + (etkin === 1 ? ' secili' : '') + (v === 1 ? ' elle' : ''), 'aria-pressed': String(etkin === 1), title: v === 1 ? 'Siz doğru saydınız (geri almak için dokunun)' : 'Doğru say', onclick: function () { isaretle(k, 1, this); } }, '✓'),
          h('button', { type: 'button', class: 'aye-karar-dugme yanlis' + (etkin === 0 ? ' secili' : '') + (v === 0 ? ' elle' : ''), 'aria-pressed': String(etkin === 0), title: v === 0 ? 'Siz yanlış saydınız (geri almak için dokunun)' : 'Yanlış say', onclick: function () { isaretle(k, 0, this); } }, '✗'));
      }
      const sorularEl = h('div', { class: 'aye-cevap-sorular' });
      kart.appendChild(sorularEl);
      function sorularCiz() {
        sorularEl.textContent = '';
        c.sorular.forEach(function (x) {
          const blok = h('div', { class: 'aye-cevap-soru' },
            h('div', { class: 'aye-cevap-soru-ust' }, h('span', { class: 'aye-sinav-no kucuk' }, x.s),
              h('b', { dir: 'auto' }, x.b || (x.t === 'bosluk' ? 'Boşluk' : kisalt(satirsiz(x.q), 90)))));
          if (x.t === 'bosluk') {
            blok.appendChild(h('ol', { class: 'aye-cevap-bosluklar' }, x.c.map(function (y, i) {
              const k = x.s + '.' + (i + 1);
              return h('li', null, h('span', { class: 'aye-cevap-yazi', dir: 'auto' }, y || '___'),
                x.o[i] ? h('span', { class: 'aye-oneri tam' }, '✓') : h('span', { class: 'ezb-soluk ezb-kucuk', dir: 'auto' }, ' doğrusu: ' + x.d[i]),
                karar(k, x.o[i]));
            })));
          } else {
            if (x.b) blok.appendChild(satirliEkle(h('div', { class: 'ezb-soluk ezb-kucuk', dir: 'auto' }), x.q));
            blok.appendChild(h('div', { class: 'aye-cevap-metin', dir: 'auto' }, x.c || h('i', { class: 'ezb-soluk' }, '(boş)')));
            blok.appendChild(h('div', { class: 'aye-cevap-satir' }, oneriCipi(x), karar(String(x.s), x.o.t === 'tam' ? 1 : 0)));
            blok.appendChild(h('details', { class: 'aye-cevap-kabul ezb-kucuk' }, h('summary', null, 'Kabul edilen cevaplar'),
              h('ul', null, x.d.map(function (d) { return satirliEkle(h('li', { dir: 'auto' }), d); }))));
          }
          sorularEl.appendChild(blok);
        });
      }
      sorularCiz();

      // form
      const f = c.form || {};
      const eylem = h('div', { class: 'aye-form-eylem' });
      kart.appendChild(h('div', { class: 'aye-cevap-form' }, h('b', null, '📝 Google Form'), eylem));
      if (f.hata) eylem.appendChild(h('p', { class: 'ezb-uyari-yazi' }, '⚠️ ' + f.hata));
      (f.uyarilar || []).forEach(function (u) { eylem.appendChild(h('p', { class: 'ezb-uyari-yazi' }, '⚠️ ' + u)); });
      const ac = f.url ? h('a', {
        class: 'ezb-dugme ana', href: f.url, target: '_blank', rel: 'noopener noreferrer', onclick: function (e) {
          if (window.EZBER_DEMO) { e.preventDefault(); demoFormGoster(f); }
        }
      }, '📝 Formu doldurulmuş aç') : h('button', { class: 'ezb-dugme ana', type: 'button', disabled: true }, '📝 Formu doldurulmuş aç');
      const kopya = h('button', {
        class: 'ezb-dugme', type: 'button', disabled: f.url ? null : true, onclick: function () {
          const bitti = function () { bildir('📋 Bağlantı kopyalandı. Gizli pencereye yapıştırabilirsiniz.', 'basari'); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(f.url).then(bitti, elle);
          else elle();
          function elle() {
            const t = h('textarea', { class: 'aye-kopya-alani', readonly: true, 'aria-label': 'Form bağlantısı' }, f.url);
            eylem.appendChild(t);
            t.select();
            try { if (document.execCommand('copy')) { bitti(); t.remove(); return; } } catch (err) { /* elle kopyalanır */ }
            bildir('Bağlantıyı seçip kopyalayın.');
          }
        }
      }, '📋 Bağlantıyı kopyala');
      const gonderdim = h('button', {
        class: 'ezb-dugme basari', type: 'button', onclick: function () {
          onayla('Formda Gönder\'e bastınız mı?', 'Bu cevap "Forma Gönderildi" olarak işaretlenir; katılımcı "Tamamlandı" görür.', '✓ Evet, gönderdim').then(function (ok) {
            if (ok) durum('gonderildi', gonderdim);
          });
        }
      }, '✓ Gönderdim');
      const geriCevir = h('button', {
        class: 'ezb-dugme tehlike', type: 'button', onclick: function () {
          onayla('Geri çevrilsin mi?', (c.ad || c.kullanici) + ' sınavı yeniden çözebilir. Bu cevaplar silinmez, E-Tabloda "Geri Çevrildi" olarak kalır.', '↩️ Geri çevir', true).then(function (ok) {
            if (ok) durum('geri', geriCevir);
          });
        }
      }, '↩️ Geri çevir');
      function durum(islem, d) {
        mesgul(d, true, '…');
        api('sinavCevapIsle', { id: c.id, islem: islem }).then(function (r) {
          c.durum = r.durum; c.durumTarihi = r.durumTarihi;
          sinavYenile();
          bildir(islem === 'gonderildi' ? '✅ Forma gönderildi olarak işaretlendi.' : '↩️ Geri çevrildi: kişi sınavı yeniden çözebilir.', 'basari');
          git(yol('sinavlar', s.ad, 'cevaplar'));
        }, function (e) { mesgul(d, false); bildir(e.message, 'hata'); });
      }
      if (c.durum !== 'geri') eylem.appendChild(h('div', { class: 'ezb-satir' }, ac, kopya));
      if (c.durum === 'bekliyor') eylem.appendChild(h('div', { class: 'ezb-satir' }, gonderdim, geriCevir));
      else if (c.durum === 'gonderildi') eylem.appendChild(h('div', { class: 'ezb-satir' }, h('span', { class: 'ezb-soluk ezb-kucuk' }, '✅ ' + c.durumTarihi + ' forma gönderildi.'), c.enSon ? geriCevir : null));
      else eylem.appendChild(h('p', { class: 'ezb-soluk ezb-kucuk' }, '↩️ ' + c.durumTarihi + ' geri çevrildi.' + (c.enSon ? ' Kişi sınavı yeniden çözebilir.' : '')));
      if (f.alanlar && c.durum !== 'geri') {
        eylem.appendChild(h('details', { class: 'aye-cevap-kabul ezb-kucuk' }, h('summary', null, 'Forma yazılacaklar'),
          h('ol', null, f.alanlar.map(function (a) { return h('li', null, h('b', { dir: 'auto' }, a.b + ': '), h('span', { dir: 'auto' }, a.d || '—')); }))));
      }
      return kart;
    }
  }

  /** Demoda gerçek form yok: açılacak formu pencerede gösterir. */
  function demoFormGoster(f) {
    onayla('📝 Doldurulmuş form (demo)', h('div', null,
      h('p', null, 'Gerçek sitede bu düğme Google Formu yeni sekmede, aşağıdaki cevaplarla doldurulmuş açar. Gönder\'e siz basarsınız.'),
      h('ol', { class: 'aye-demo-form' }, f.alanlar.map(function (a) { return h('li', null, h('b', null, a.b), h('div', { dir: 'auto' }, a.d || '—')); })),
      h('p', { class: 'ezb-kucuk', style: { wordBreak: 'break-all' } }, f.url)), 'Tamam');
  }

  // ------------------------------------------------------------------ başlat
  ciz();
  if (S.oturum) veriYenile();
})();
