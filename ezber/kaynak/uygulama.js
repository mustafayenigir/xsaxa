/* ===================== Ezber sitesi — uygulama ===================== */
(function () {
  'use strict';

  const AYAR = Object.assign({
    API_URL: '',
    SITE_ADI: '', // boşsa Blogger'daki blog adı kullanılır
    SLOGAN: 'Boşluk doldurma, test ve soru-cevapla kalıcı ezber',
    CELDIRICI_SAYISI: 2
  }, window.EZBER_AYARLAR || {});

  const kok = document.getElementById('ezber-uygulama');
  if (!kok) return;
  // Site adı: ayarlarda yazılıysa o, değilse Blogger'ın blog başlığı (temada data-site-adi), o da yoksa sayfa başlığı
  AYAR.SITE_ADI = String(AYAR.SITE_ADI || kok.getAttribute('data-site-adi') || document.title || 'Ezber').replace(/\s+/g, ' ').trim();

  const SEVIYELER = [
    [0, 'Çaylak', '🌱'], [50, 'Meraklı', '🔍'], [150, 'Çırak', '📘'], [350, 'Kalfa', '📗'], [700, 'Usta', '🎓'],
    [1200, 'Uzman', '🧠'], [2000, 'Bilge', '🦉'], [3500, 'Üstat', '🏅'], [6000, 'Efsane', '👑']
  ];
  const ARALIK_GUN = [1, 2, 4, 7, 15, 30]; // aralıklı tekrar: n. çalışmadan kaç gün sonra tekrar edilmeli
  const MODLAR = {
    ezber: { ad: 'Ezber Modu', ikon: '👁️' },
    yazma: { ad: 'Yazarak', ikon: '✍️' },
    surukle: { ad: 'Sürükle-Bırak', ikon: '🧩' }
  };
  const VARSAYILAN_AYARLAR = {
    buyukKucuk: false, noktalama: true, turkceEsnek: false, modCarpani: { yazma: 1, surukle: 0.5 },
    ipucuCarpani: 0.5, seriAdimi: 0.25, seriEnFazla: 3, tekrarSaat: 12
  };

  const S = {
    oturum: depoOku('ezb_oturum'),
    veri: null,
    filtre: { ara: '', tur: 'hepsi' },
    temizle: [],
    sonRota: '',
    yonetim: null,
    yonetimSekme: 'yeni',
    gun: null
  };
  if (S.oturum) S.veri = depoOku('ezb_veri_' + S.oturum.kullanici);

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
  function kelimeler(s) { return String(s || '').split(/\s+/).filter(Boolean); }
  function sayi(n) { return Number(n || 0).toLocaleString('tr-TR'); }
  function iki(n) { return String(n).padStart(2, '0'); }
  function tarihYaz(ms) {
    if (!ms) return '—';
    const d = new Date(ms);
    return iki(d.getDate()) + '.' + iki(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + iki(d.getHours()) + ':' + iki(d.getMinutes());
  }
  function onceYaz(ms) {
    if (!ms) return 'hiç';
    const fark = Math.max(0, Date.now() - ms) / 1000;
    if (fark < 60) return 'az önce';
    if (fark < 3600) return Math.floor(fark / 60) + ' dk önce';
    if (fark < 86400) return Math.floor(fark / 3600) + ' saat önce';
    if (fark < 86400 * 30) return Math.floor(fark / 86400) + ' gün önce';
    return tarihYaz(ms).slice(0, 10);
  }
  function sureYaz(sn) {
    sn = Number(sn) || 0;
    return sn < 60 ? sn + ' sn' : Math.floor(sn / 60) + ' dk ' + (sn % 60) + ' sn';
  }
  function kisalt(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function ayarlar() { return Object.assign({}, VARSAYILAN_AYARLAR, (S.veri && S.veri.ayarlar) || {}); }
  function yonetici() { return S.oturum && S.oturum.rol === 'yonetici'; }

  // Cevap karşılaştırma — Code.gs'deki cevapSade_ ile aynı kurallar
  const NOKTALAMA_RE = /[ -⁯⸀-⹿!-\/:-@\[-`{-~«»¡¿·]/g;
  function trKucuk(s) { return String(s).replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase(); }
  function cevapSade(s) {
    const a = ayarlar();
    s = String(s === null || s === undefined ? '' : s).normalize('NFC');
    if (!a.buyukKucuk) s = trKucuk(s);
    if (a.noktalama) s = s.replace(NOKTALAMA_RE, '');
    if (a.turkceEsnek) {
      s = s.replace(/[çÇ]/g, 'c').replace(/[ğĞ]/g, 'g').replace(/[ıİ]/g, 'i').replace(/[öÖ]/g, 'o')
        .replace(/[şŞ]/g, 's').replace(/[üÜ]/g, 'u').replace(/[âÂ]/g, 'a').replace(/[îÎ]/g, 'i').replace(/[ûÛ]/g, 'u');
    }
    return s.replace(/\s+/g, ' ').trim();
  }
  function esitCevap(v, b) {
    const sv = cevapSade(v), sb = cevapSade(b);
    if (!sb) return String(v || '').replace(/\s+/g, ' ').trim() === String(b || '').replace(/\s+/g, ' ').trim() && !!String(b || '').trim();
    return sv === sb;
  }
  /** Arama için: büyük/küçük harf ve Türkçe karakter farkı gözetilmez ("osmanli" = "Osmanlı"). */
  function aramaSade(s) {
    return trKucuk(String(s || '').normalize('NFC')).replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i')
      .replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/[âà]/g, 'a').replace(/[îì]/g, 'i').replace(/[ûù]/g, 'u')
      .replace(NOKTALAMA_RE, ' ').replace(/\s+/g, ' ').trim();
  }
  const HARF_RE = /[\p{L}\p{N}\p{M}]/u;
  function harfMi(c) { return !!c && HARF_RE.test(c); }

  function seviye(puan) {
    let i = 0;
    while (i + 1 < SEVIYELER.length && puan >= SEVIYELER[i + 1][0]) i++;
    const s = SEVIYELER[i], sn = SEVIYELER[i + 1];
    return {
      no: i + 1, ad: s[1], ikon: s[2], sonraki: sn ? sn[1] : null, kalan: sn ? sn[0] - puan : 0,
      yuzde: sn ? Math.max(0, Math.min(100, Math.round((puan - s[0]) * 100 / (sn[0] - s[0])))) : 100
    };
  }

  function tekrarDurumu(il) {
    if (!il || !il.n) return { kod: 'yeni', yazi: 'Yeni' };
    let gun = ARALIK_GUN[Math.min(il.n - 1, ARALIK_GUN.length - 1)];
    if ((il.s || 0) < 100) gun = Math.min(gun, 1);
    if (Date.now() >= (il.t || 0) + gun * 86400000) return { kod: 'tekrar', yazi: '⏰ Tekrar zamanı' };
    if ((il.s || 0) === 100) return { kod: 'tamam', yazi: '✓ Ezberlendi' };
    return { kod: 'devam', yazi: 'En iyi %' + (il.e || 0) };
  }

  function bosluklar(m) {
    if (m.tur === 'bosluk') return m.cevaplar;
    if (m.tur === 'test') return [sikYazisi(m, m.dogruSik)];
    return [m.cevap];
  }
  const SIK_HARFLERI = 'ABCDEFGH';
  /** Test şıkkı: "B) Ankara" */
  function sikYazisi(m, i) { return m.siklar && m.siklar[i] !== undefined ? SIK_HARFLERI.charAt(i) + ') ' + m.siklar[i] : '—'; }

  // ------------------------------------------------------------------ tema
  function temaAl() { return document.documentElement.getAttribute('data-ezb-tema') || 'acik'; }
  function temaUygula(t) {
    document.documentElement.setAttribute('data-ezb-tema', t);
    depoYaz('ezb_tema', t);
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
    meta.content = t === 'koyu' ? '#0d1020' : '#f4f5fb';
  }
  (function () {
    const kayitli = depoOku('ezb_tema');
    const t = kayitli || temaAl() || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'koyu' : 'acik');
    temaUygula(t === 'koyu' ? 'koyu' : 'acik');
  })();
  // ------------------------------------------------------------------ okuma ayarları (yazı tipi, boyut, harf aralığı)
  const OKUMA_YAZILARI = [['atkinson', 'Atkinson (önerilen)'], ['nunito', 'Nunito'], ['sistem', 'Sistem']];
  const OKUMA_BOYUTLARI = ['Küçük', 'Normal', 'Büyük', 'Çok büyük'];
  function okumaAl() {
    const o = depoOku('ezb_okuma') || {};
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
    depoYaz('ezb_okuma', o);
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

  function veriKaydet() { if (S.oturum && S.veri) depoYaz('ezb_veri_' + S.oturum.kullanici, S.veri); }

  function veriYenile() {
    const oturum = S.oturum;
    return api('baslangic').then(function (j) {
      // Yanıt gelene kadar çıkış yapıldıysa ya da başka biri girdiyse bu eski yanıtı kullanma
      if (!oturum || S.oturum !== oturum) return j;
      const bekliyordu = !S.veri;
      S.veri = j;
      veriKaydet();
      const ekran = etkinEkran();
      const yaziyor = document.activeElement && document.activeElement.closest &&
        document.activeElement.closest('input, textarea, .ezb-isaret-alani');
      if ((bekliyordu || ekran === 'gunler') && !yaziyor && ekran !== 'yonetim') ciz();
      else rozetGuncelle();
      return j;
    }).catch(function (e) {
      if (e.kod !== 'oturum') bildir(e.message, 'hata');
    });
  }

  function oturumuKapat(mesaj) {
    if (S.oturum) depoYaz('ezb_veri_' + S.oturum.kullanici, null);
    S.oturum = null; S.veri = null; S.yonetim = null; S.tur = null;
    depoYaz('ezb_oturum', null);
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
    let ad = p[0] || 'gunler';
    if (ad === 'metinler') ad = 'gunler'; // eski adres
    return { ad: ad, p: p.slice(1), tam: location.hash };
  }
  function git(yol) {
    if (location.hash === '#/' + yol) ciz();
    else location.hash = '#/' + yol;
  }
  window.addEventListener('hashchange', ciz);

  function ciz() {
    S.temizle.splice(0).forEach(function (f) { try { f(); } catch (e) { /* yoksay */ } });
    const r = rota();
    if (r.tam !== S.sonRota) { S.sonRota = r.tam; window.scrollTo(0, 0); }
    kok.textContent = '';
    if (window.EZBER_DEMO_SERIT) kok.appendChild(window.EZBER_DEMO_SERIT());
    if (!AYAR.API_URL && !window.EZBER_DEMO) { kurulumUyarisi(); return; }
    if (!S.oturum) { girisEkrani(); return; }

    const ad = etkinEkran();
    if (ad === 'calis') { // eski adres: #/calis/<kimlik> → o içeriğin günü
      if (!S.veri) { iskelet('gunler').appendChild(yukleniyor()); return; }
      const m = metinBul(r.p[0]);
      location.replace(m ? gunYolu(m.gun || 'tarihsiz', m.id) : '#/gunler');
      return;
    }
    // Tarihsiz gün (set) sayfaları menüde "Serbest" altında görünür
    const icerik = iskelet(ad === 'gun' && !tarihliMi(r.p[0]) ? 'set' : ad);
    if (ad === 'gun') gunEkrani(icerik, r.p[0], r.p[1]);
    else if (ad === 'serbest') serbestEkrani(icerik);
    else if (ad === 'tur') turEkrani(icerik);
    else if (ad === 'profil' && !yonetici()) profilEkrani(icerik);
    else if (ad === 'liderlik') liderlikEkrani(icerik);
    else if (ad === 'yonetim' && yonetici()) yonetimEkrani(icerik, r.p[0]);
    else anaSayfa(icerik);
  }

  /** Yönetici adresi boş açınca yönetim paneline gider. */
  function etkinEkran() {
    const r = rota();
    if (yonetici() && r.ad === 'gunler' && !r.tam.replace(/^#\/?/, '')) return 'yonetim';
    return r.ad;
  }

  function menuOgeleri() {
    if (yonetici()) {
      return [['yonetim', '⚙️', 'Yönetim'], ['gunler', '📅', 'Günler'], ['serbest', '🎯', 'Serbest'], ['liderlik', '🏆', 'Liderlik']];
    }
    return [['gunler', '📅', 'Günler'], ['serbest', '🎯', 'Serbest'], ['liderlik', '🏆', 'Liderlik'], ['profil', '👤', 'Profilim']];
  }

  function iskelet(aktif) {
    const ogeler = menuOgeleri();
    const p = (S.veri && S.veri.profil) || { toplam: 0, seri: 0 };
    const sec = function (k) { return k === aktif || (k === 'gunler' && aktif === 'gun') || (k === 'serbest' && (aktif === 'set' || aktif === 'tur')) ? 'secili' : ''; };
    const yol = function (k) { return '#/' + k; };
    const ust = h('header', { class: 'ezb-ust' },
      h('a', { class: 'ezb-logo', href: '#/' }, h('span', { class: 'ezb-logo-isaret', 'aria-hidden': 'true' }, '🧠'), h('span', { class: 'ezb-logo-yazi' }, AYAR.SITE_ADI)),
      h('nav', { class: 'ezb-menu', 'aria-label': 'Ana menü' }, ogeler.map(function (o) {
        return h('a', { href: yol(o[0]), class: sec(o[0]) }, o[1] + ' ' + o[2]);
      })),
      h('div', { class: 'ezb-bosluk-esnek' }),
      yonetici()
        ? h('span', { class: 'ezb-rozet-puan', title: 'Yönetici olarak giriş yaptınız' }, '🛡️ Yönetici')
        : [
          h('span', { class: 'ezb-rozet-puan ezb-rozet-seri', title: 'Seri: art arda tam doğru çözüm' }, '🔥 ', h('b', { id: 'ezb-seri-rozet' }, String(p.seri || 0))),
          h('span', { class: 'ezb-rozet-puan', title: 'Toplam puan' }, '⭐ ', h('b', { id: 'ezb-puan-rozet' }, sayi(p.toplam)))
        ],
      okumaDugmesi(),
      temaDugmesi(),
      h('button', { class: 'ezb-dugme kucuk', type: 'button', title: 'Çıkış yap', onclick: cikisSor }, '⎋', h('span', { class: 'ezb-cikis-yazi' }, ' Çıkış'))
    );
    const icerik = h('main', { class: 'ezb-icerik', id: 'ezb-icerik' });
    const alt = h('nav', { class: 'ezb-alt-menu', 'aria-label': 'Alt menü' }, ogeler.map(function (o) {
      return h('a', { href: yol(o[0]), class: sec(o[0]) }, h('span', { 'aria-hidden': 'true' }, o[1]), o[2]);
    }));
    kok.appendChild(h('div', { class: 'ezb' }, ust, icerik,
      h('footer', { class: 'ezb-altbilgi' }, AYAR.SITE_ADI + ' · ' + (S.oturum.ad || S.oturum.kullanici)), alt));
    return icerik;
  }

  function rozetGuncelle(oncekiPuan) {
    const p = (S.veri && S.veri.profil) || {};
    const pr = document.getElementById('ezb-puan-rozet');
    if (pr) sayiSay(pr, oncekiPuan === undefined ? p.toplam : oncekiPuan, p.toplam || 0);
    const sr = document.getElementById('ezb-seri-rozet');
    if (sr) sr.textContent = String(p.seri || 0);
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
    depoYaz('ezb_oturum', S.oturum);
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
        h('div', { class: 'ezb-logo' }, h('span', { class: 'ezb-logo-isaret', 'aria-hidden': 'true' }, '🧠'), AYAR.SITE_ADI),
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
      alan('ezb-k-ad', 'Ad Soyad', adSoyad, 'Puan tablosunda bu ad görünür.'),
      alan('ezb-k-kullanici', 'Kullanıcı adı', kAd, 'Boşluksuz; harf, rakam, nokta, alt çizgi, tire.'),
      alan('ezb-k-sifre', 'Şifre', h('div', { class: 'ezb-sifre-sarmal' }, sifre, sifreGosterDugmesi(sifre)), 'En az 4 karakter.'),
      alan('ezb-k-sifre2', 'Şifre (tekrar)', sifre2),
      dugme,
      h('p', { class: 'ezb-soluk ezb-kucuk ezb-giris-not' }, 'Bu ekran yalnızca katılımcı hesabı açar. Yönetici hesaplarını site sahibi verir.'),
      h('p', { class: 'ezb-giris-gecis' }, 'Zaten hesabınız var mı? ',
        h('button', { type: 'button', class: 'ezb-bag-dugme', onclick: function () { girisKipi('giris'); } }, 'Giriş yapın')));
    girisKabugu(h('div', null, h('h2', { class: 'ezb-kayit-baslik' }, '✨ Hesap Oluştur'), form));
    setTimeout(function () { adSoyad.focus(); }, 30);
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
    setTimeout(function () { kAd.focus(); }, 30);
  }

  // ------------------------------------------------------------------ günler (tarihe göre gruplama)
  const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const HAFTA_GUNLERI = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  const HAFTA_KISA = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const TUR = {
    bosluk: { ad: 'Boşluk Doldurma', kisa: 'Boşluk doldurma', ikon: '✏️' },
    test: { ad: 'Test', kisa: 'Test', ikon: '🔘' },
    soru: { ad: 'Soru-Cevap', kisa: 'Soru', ikon: '❓' }
  };
  // Code.gs'deki VARSAYILAN_BOLUM ile aynı: baştaki sayı gün sayfasındaki sırayı belirler
  const VARSAYILAN_BOLUM = { bosluk: '1. Boşluk Doldurma', test: '2. Test', soru: '3. Soru-Cevap' };

  function tarihAnahtari(d) { return d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate()); }
  function bugun() { return tarihAnahtari(new Date()); }
  function tarihliMi(k) { return /^\d{4}-\d{2}-\d{2}$/.test(k || ''); }
  function tarihParca(k) {
    const p = k.split('-').map(Number);
    const d = new Date(p[0], p[1] - 1, p[2]);
    return { gun: p[2], ay: AYLAR[p[1] - 1], yil: p[0], haftaGunu: HAFTA_GUNLERI[d.getDay()], haftaKisa: HAFTA_KISA[d.getDay()] };
  }
  /** "08.12.2026", "8/12/2026", "2026-12-08" → "2026-12-08"; tarih değilse yazının kendisi. */
  function tarihNormal(s) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    let x = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(s);
    if (x) return x[3] + '-' + iki(Number(x[2])) + '-' + iki(Number(x[1]));
    x = /^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/.exec(s);
    if (x) return x[1] + '-' + iki(Number(x[2])) + '-' + iki(Number(x[3]));
    return s;
  }
  function tarihGoster(s) {
    const k = tarihNormal(s);
    if (tarihliMi(k)) { const p = k.split('-'); return p[2] + '.' + p[1] + '.' + p[0]; }
    return k || 'Tarihsiz';
  }
  function gunAdi(g) {
    if (g.tarihli) { const t = tarihParca(g.anahtar); return t.gun + ' ' + t.ay + ' ' + t.yil + ', ' + t.haftaGunu; }
    return g.anahtar === 'tarihsiz' ? 'Tarihsiz içerikler' : g.yazi;
  }
  function gunBaslik(g) { return g.baslik || gunAdi(g); }
  function gunYolu(g, id) { return '#/gun/' + encodeURIComponent(g.anahtar || g) + (id ? '/' + encodeURIComponent(id) : ''); }
  /** "2. Test" → { no: 2, ad: 'Test' } */
  function bolumCoz(s) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    const x = /^(\d{1,3})\s*[.):-]\s*/.exec(s);
    return { no: x ? Number(x[1]) : null, ad: (x ? s.slice(x[0].length) : s) || s || 'Bölüm' };
  }

  /** İçerikleri günlere, günleri bölümlere ayırır. Tarihli günler yeniden eskiye, sonra adlı günler, en sonda tarihsizler. */
  function gunleriGrupla(metinler) {
    const harita = {}, liste = [];
    (metinler || []).forEach(function (m, i) {
      const k = m.gun || 'tarihsiz';
      let g = harita[k];
      if (!g) {
        g = harita[k] = { anahtar: k, yazi: m.gunYazi || '', baslik: '', tarihli: tarihliMi(k), sira: i, bolumler: [], ogeler: [], b: {} };
        liste.push(g);
      }
      if (!g.baslik && m.gunBasligi) g.baslik = m.gunBasligi;
      const bk = m.bolum || '';
      let b = g.b[bk];
      if (!b) {
        const c = bolumCoz(bk);
        b = g.b[bk] = { ham: bk, ad: c.ad, no: c.no, ilk: g.bolumler.length, sira: 0, ogeler: [] };
        g.bolumler.push(b);
      }
      b.ogeler.push(m);
    });
    liste.forEach(function (g) {
      g.bolumler.sort(function (a, b) { return ((a.no === null ? 1e4 : a.no) - (b.no === null ? 1e4 : b.no)) || (a.ilk - b.ilk); });
      g.bolumler.forEach(function (b, i) { b.sira = i + 1; Array.prototype.push.apply(g.ogeler, b.ogeler); });
      delete g.b;
    });
    const sinif = function (g) { return g.tarihli ? 0 : g.anahtar === 'tarihsiz' ? 2 : 1; };
    return liste.sort(function (a, b) {
      return (sinif(a) - sinif(b)) || (sinif(a) === 0 ? (a.anahtar < b.anahtar ? 1 : a.anahtar > b.anahtar ? -1 : 0) : a.sira - b.sira);
    });
  }

  function gunDurumu(g, il) {
    il = il || {};
    let yeni = 0, tekrar = 0, tamam = 0, top = 0, son = 0, kez = 0, enEski = Infinity;
    g.ogeler.forEach(function (m) {
      const x = il[m.id], d = tekrarDurumu(x);
      if (d.kod === 'yeni') yeni++; else if (d.kod === 'tekrar') tekrar++; else if (d.kod === 'tamam') tamam++;
      if (x) {
        top += x.e || 0; son = Math.max(son, x.t || 0); kez += x.n || 0;
        if (d.kod === 'tekrar') enEski = Math.min(enEski, x.t || 0);
      }
    });
    const n = g.ogeler.length;
    const yuzde = n ? Math.round(top / n) : 0;
    let kod, yazi;
    if (yeni === n) { kod = 'yeni'; yazi = '🆕 Yeni'; }
    else if (tekrar) { kod = 'tekrar'; yazi = '⏰ Tekrar zamanı'; }
    else if (tamam === n) { kod = 'tamam'; yazi = '✓ Ezberlendi'; }
    else { kod = 'devam'; yazi = '%' + yuzde + ' tamam'; }
    return { kod: kod, yazi: yazi, yuzde: yuzde, son: son, kez: kez, enEski: enEski };
  }

  function takvimEl(g, buyuk) {
    const sinif = 'ezb-takvim' + (buyuk ? ' buyuk' : '') + (g.anahtar === bugun() ? ' bugun' : '');
    if (!g.tarihli) return h('div', { class: sinif + ' adsiz', 'aria-hidden': 'true' }, h('b', null, g.anahtar === 'tur' ? '🎲' : g.anahtar === 'tarihsiz' ? '🗂️' : '📁'));
    const t = tarihParca(g.anahtar);
    return h('div', { class: sinif, 'aria-hidden': 'true' },
      h('span', { class: 'ezb-takvim-ay' }, t.ay.slice(0, 3) + (buyuk ? ' ' + t.yil : '')), h('b', null, String(t.gun)), h('span', { class: 'ezb-takvim-gun' }, t.haftaKisa));
  }

  // ------------------------------------------------------------------ ana sayfa (gün listesi)
  function anaSayfa(icerik) {
    if (!S.veri) { icerik.appendChild(yukleniyor('İçerikler yükleniyor…')); return; }
    const p = S.veri.profil || {};
    const il = p.ilerleme || {};
    const sv = seviye(p.toplam || 0);
    const a = ayarlar();
    const tumGruplar = gunleriGrupla(S.veri.metinler);
    const gunler = tumGruplar.filter(function (g) { return g.tarihli; }); // tarihsizler "Serbest Çalışma"da
    const setSayisi = tumGruplar.length - gunler.length;
    const durum = {};
    gunler.forEach(function (g) { durum[g.anahtar] = gunDurumu(g, il); });
    const cevapSay = (p.dogru || 0) + (p.yanlis || 0);
    const bekleyen = gunler.filter(function (g) { return durum[g.anahtar].kod === 'tekrar'; }).length;
    const bugunku = gunler.filter(function (g) { return g.anahtar === bugun(); })[0];

    icerik.appendChild(h('h1', { class: 'ezb-baslik' }, 'Merhaba, ' + (S.oturum.ad || S.oturum.kullanici).split(' ')[0] + ' 👋'));
    icerik.appendChild(h('p', { class: 'ezb-alt-baslik' }, yonetici()
      ? 'Yönetici olarak günleri katılımcı gibi deneyebilirsiniz; puan kaydedilmez.'
      : bekleyen ? bekleyen + ' günün tekrar zamanı geldi. Kısa bir tekrar ezberi kalıcı yapar!'
        : bugunku ? 'Bugünün içeriği hazır: ' + gunBaslik(bugunku) + '. Önce Ezber Modu ile çalış, sonra kendini sına.'
          : 'Bir gün seç; önce Ezber Modu ile çalış, sonra kendini sına.'));

    if (!yonetici()) {
      const seri = p.seri || 0;
      const sonrakiCarpan = Math.min(1 + a.seriAdimi * seri, a.seriEnFazla);
      icerik.appendChild(h('div', { class: 'ezb-istatistik' },
        h('div', { class: 'ezb-kutu' }, h('span', { class: 'ezb-kutu-ikon' }, sv.ikon), h('div', { class: 'ezb-kutu-ust' }, 'Toplam Puan'),
          h('div', { class: 'ezb-kutu-deger' }, sayi(p.toplam)),
          h('div', { class: 'ezb-kutu-alt' }, sv.ad + (sv.sonraki ? ' · ' + sv.sonraki + ' için ' + sayi(sv.kalan) + ' puan' : ' · en üst seviye')),
          h('div', { class: 'ezb-cubuk' }, h('span', { style: { width: sv.yuzde + '%' } }))),
        h('div', { class: 'ezb-kutu' }, h('span', { class: 'ezb-kutu-ikon' }, '🔥'), h('div', { class: 'ezb-kutu-ust' }, 'Seri'),
          h('div', { class: 'ezb-kutu-deger' }, String(seri)),
          h('div', { class: 'ezb-kutu-alt' }, 'Sonraki tam doğruda puan ×' + sonrakiCarpan)),
        h('div', { class: 'ezb-kutu' }, h('span', { class: 'ezb-kutu-ikon' }, '✅'), h('div', { class: 'ezb-kutu-ust' }, 'Çözüm'),
          h('div', { class: 'ezb-kutu-deger' }, sayi(p.cozum)),
          h('div', { class: 'ezb-kutu-alt' }, 'En iyi seri: ' + (p.enIyiSeri || 0))),
        h('div', { class: 'ezb-kutu' }, h('span', { class: 'ezb-kutu-ikon' }, '🎯'), h('div', { class: 'ezb-kutu-ust' }, 'Başarı'),
          h('div', { class: 'ezb-kutu-deger' }, cevapSay ? '%' + Math.round((p.dogru || 0) * 100 / cevapSay) : '—'),
          h('div', { class: 'ezb-kutu-alt' }, sayi(p.dogru) + ' doğru · ' + sayi(p.yanlis) + ' yanlış'),
          h('div', { class: 'ezb-cubuk yesil' }, h('span', { style: { width: (cevapSay ? Math.round((p.dogru || 0) * 100 / cevapSay) : 0) + '%' } })))));
    }

    icerik.appendChild(h('a', { class: 'ezb-kart ezb-serbest-serit', href: '#/serbest' },
      h('span', { class: 'ezb-serbest-ikon', 'aria-hidden': 'true' }, '🎯'),
      h('span', { class: 'ezb-liste-orta' }, h('b', null, 'Serbest Çalışma'),
        h('span', { class: 'ezb-soluk ezb-kucuk' }, (setSayisi ? setSayisi + ' set · ' : '') + 'Takvimden bağımsız: karışık turlarla istediğin an puan topla')),
      h('span', { class: 'ezb-dugme kucuk ana' }, 'Başla →')));

    const filtreler = [['hepsi', '📅 Tüm Günler']];
    if (!yonetici()) filtreler.push(['tekrar', '⏰ Tekrar Zamanı' + (bekleyen ? ' (' + bekleyen + ')' : '')], ['yeni', '🆕 Çalışılmamış'], ['tamam', '✓ Ezberlenen']);
    if (!filtreler.some(function (f) { return f[0] === S.filtre.tur; })) S.filtre.tur = 'hepsi';
    const liste = h('div', { class: 'ezb-izgara ezb-gunler', id: 'ezb-liste' });
    const ara = h('input', {
      class: 'ezb-girdi', type: 'search', placeholder: 'Tarih, başlık ya da metin ara…', 'aria-label': 'Gün ara', value: S.filtre.ara,
      oninput: function () { S.filtre.ara = this.value; listeCiz(); }
    });
    const filtreKutusu = h('div', { class: 'ezb-filtreler', role: 'group', 'aria-label': 'Filtre' }, filtreler.map(function (f) {
      return h('button', {
        type: 'button', class: 'ezb-filtre' + (S.filtre.tur === f[0] ? ' secili' : ''), 'aria-pressed': String(S.filtre.tur === f[0]),
        onclick: function () {
          S.filtre.tur = f[0];
          filtreKutusu.querySelectorAll('button').forEach(function (b) { b.classList.remove('secili'); b.setAttribute('aria-pressed', 'false'); });
          this.classList.add('secili'); this.setAttribute('aria-pressed', 'true');
          listeCiz();
        }
      }, f[1]);
    }));
    icerik.appendChild(h('div', { class: 'ezb-araclar' }, h('div', { class: 'ezb-arama' }, ara), filtreKutusu));
    icerik.appendChild(liste);

    function listeCiz() {
      liste.textContent = '';
      const q = aramaSade(S.filtre.ara);
      let goster = gunler.filter(function (g) {
        const d = durum[g.anahtar];
        if (S.filtre.tur !== 'hepsi' && d.kod !== S.filtre.tur) return false;
        if (!q) return true;
        const yazi = [gunBaslik(g), gunAdi(g), g.yazi, g.anahtar.split('-').reverse().join('.')]
          .concat(g.bolumler.map(function (b) { return b.ad; }), g.ogeler.map(function (m) { return m.metin; })).join(' ');
        return aramaSade(yazi).indexOf(q) >= 0;
      });
      if (S.filtre.tur === 'tekrar') goster = goster.slice().sort(function (x, y) { return durum[x.anahtar].enEski - durum[y.anahtar].enEski; });
      if (!goster.length) {
        liste.appendChild(h('div', { class: 'ezb-bos-durum', style: { gridColumn: '1 / -1' } },
          h('div', { class: 'ezb-buyuk-ikon' }, gunler.length ? '🔍' : '📭'),
          h('div', null, gunler.length ? 'Bu filtreye uyan gün yok.' : setSayisi ? 'Tarihli gün yok. Setler ve karışık turlar için "Serbest" sekmesine bakın.' : 'Henüz içerik eklenmemiş. Yönetici içerik eklediğinde burada tarihe göre görünecek.')));
        return;
      }
      goster.forEach(function (g) { liste.appendChild(gunKarti(g, durum[g.anahtar])); });
    }
    listeCiz();
  }

  function gunKarti(g, d) {
    const bugunMu = g.anahtar === bugun();
    const ileri = g.tarihli && g.anahtar > bugun();
    const enFazla = g.ogeler.reduce(function (t, m) { return t + (Number(m.enFazla) || 0); }, 0);
    return h('button', { class: 'ezb-gun-karti' + (bugunMu ? ' bugun' : ''), type: 'button', 'data-gun': g.anahtar, onclick: function () { location.hash = gunYolu(g); } },
      takvimEl(g),
      h('div', { class: 'ezb-gun-govde' },
        h('div', { class: 'ezb-satir ezb-gun-etiketler' },
          bugunMu ? h('span', { class: 'ezb-etiket bugun' }, '📌 Bugün') : ileri ? h('span', { class: 'ezb-etiket' }, '🔜 İleri tarih') : null,
          yonetici() ? null : h('span', { class: 'ezb-etiket ' + (d.kod === 'tekrar' ? 'tekrar' : d.kod === 'tamam' ? 'tamam' : '') }, d.yazi)),
        h('h3', null, gunBaslik(g)),
        g.baslik ? h('div', { class: 'ezb-soluk ezb-kucuk' }, gunAdi(g)) : null,
        h('ol', { class: 'ezb-bolum-ozet' }, g.bolumler.map(function (b) {
          return h('li', null, h('span', { class: 'ezb-tek-satir' }, b.sira + '. ' + b.ad), h('b', null, String(b.ogeler.length)));
        })),
        !yonetici() && d.yuzde ? h('div', { class: 'ezb-cubuk yesil', title: 'Ortalama en iyi sonuç %' + d.yuzde }, h('span', { style: { width: d.yuzde + '%' } })) : null,
        h('div', { class: 'ezb-kart-alt' },
          h('span', null, g.ogeler.length + ' içerik · ' + sayi(enFazla) + ' puan'),
          h('span', null, d.kez ? onceYaz(d.son) : 'Başla →'))));
  }

  // ------------------------------------------------------------------ serbest çalışma (takvimden bağımsız)
  const TUR_SAYILARI = [10, 20, 30];
  function turAyarlari() {
    const a = depoOku('ezb_tur_ayar') || {};
    return {
      sayi: TUR_SAYILARI.indexOf(a.sayi) >= 0 ? a.sayi : 10,
      tur: ['hepsi', 'bosluk', 'test', 'soru'].indexOf(a.tur) >= 0 ? a.tur : 'hepsi',
      kaynak: a.kaynak === 'setler' ? 'setler' : 'hepsi'
    };
  }
  function turAdaylari(ay) {
    return ((S.veri && S.veri.metinler) || []).filter(function (m) {
      if (ay.tur !== 'hepsi' && m.tur !== ay.tur) return false;
      if (ay.kaynak === 'setler' && tarihliMi(m.gun)) return false;
      return true;
    });
  }
  /** Önce tekrar zamanı gelenler, sonra hiç çalışılmamışlar, sonra en zayıflar; eşitler rastgele. */
  function turOlustur(ay) {
    const il = ((S.veri && S.veri.profil) || {}).ilerleme || {};
    const oncelik = { tekrar: 0, yeni: 1, devam: 2, tamam: 3 };
    const secilen = karistir(turAdaylari(ay)).map(function (m) {
      const x = il[m.id];
      return { m: m, o: oncelik[tekrarDurumu(x).kod], e: x ? x.e || 0 : 0 };
    }).sort(function (a, b) { return (a.o - b.o) || (a.e - b.e); }).slice(0, ay.sayi).map(function (x) { return x.m; });
    S.tur = { ids: secilen.map(function (m) { return m.id; }), ay: ay, zaman: Date.now() };
    depoYaz('ezb_tur_' + S.oturum.kullanici, S.tur);
    return S.tur;
  }
  function turAl() {
    if (!S.tur && S.oturum) S.tur = depoOku('ezb_tur_' + S.oturum.kullanici);
    return S.tur && Array.isArray(S.tur.ids) ? S.tur : null;
  }

  function serbestEkrani(icerik) {
    if (!S.veri) { icerik.appendChild(yukleniyor()); return; }
    const il = ((S.veri.profil || {}).ilerleme) || {};
    const setler = gunleriGrupla(S.veri.metinler).filter(function (g) { return !g.tarihli; });
    const tarihliVar = S.veri.metinler.some(function (m) { return tarihliMi(m.gun); });
    const ay = turAyarlari();
    const adaylar = turAdaylari(ay);
    let tekrar = 0, yeni = 0;
    adaylar.forEach(function (m) { const k = tekrarDurumu(il[m.id]).kod; if (k === 'tekrar') tekrar++; else if (k === 'yeni') yeni++; });

    icerik.appendChild(h('h1', { class: 'ezb-baslik' }, '🎯 Serbest Çalışma'));
    icerik.appendChild(h('p', { class: 'ezb-alt-baslik' }, 'Takvimden bağımsız: setleri istediğin zaman çöz ya da tüm içeriklerden karışık bir tur oluştur. ' +
      (yonetici() ? 'Yönetici denemelerinde puan kaydedilmez.' : 'Her içerik 12 saatte bir puan kazandırır; tekrar zamanı gelenler önce sorulur.')));

    function secenekler(ad, anahtar, liste) {
      return h('div', { class: 'ezb-tur-satir' }, h('span', { class: 'ezb-tur-etiket' }, ad),
        h('div', { class: 'ezb-filtreler', role: 'group', 'aria-label': ad }, liste.map(function (x) {
          const s = ay[anahtar] === x[0];
          return h('button', {
            type: 'button', class: 'ezb-filtre' + (s ? ' secili' : ''), 'aria-pressed': String(s), 'data-tur-ayar': anahtar + ':' + x[0],
            onclick: function () { if (s) return; ay[anahtar] = x[0]; depoYaz('ezb_tur_ayar', ay); ciz(); }
          }, x[1]);
        })));
    }
    const devam = turAl();
    icerik.appendChild(h('section', { class: 'ezb-kart ezb-tur-kart' },
      h('div', { class: 'ezb-tur-ust' },
        h('div', null, h('h2', null, '🎲 Karışık Tur'),
          h('div', { class: 'ezb-soluk ezb-kucuk' }, 'İçerikler günlerden ve setlerden karışık seçilir: önce tekrar zamanı gelenler, sonra yeniler, sonra en zayıfların.'))),
      secenekler('Kaç içerik', 'sayi', TUR_SAYILARI.map(function (n) { return [n, String(n)]; })),
      secenekler('Tür', 'tur', [['hepsi', 'Hepsi'], ['bosluk', TUR.bosluk.ikon + ' Boşluk'], ['test', TUR.test.ikon + ' Test'], ['soru', TUR.soru.ikon + ' Soru']]),
      setler.length && tarihliVar ? secenekler('Kaynak', 'kaynak', [['hepsi', '📅 Günler + 📁 Setler'], ['setler', '📁 Yalnız setler']]) : null,
      h('div', { class: 'ezb-eylemler' },
        h('button', {
          class: 'ezb-dugme ana', type: 'button', disabled: adaylar.length ? null : true,
          onclick: function () { turOlustur(ay); git('tur'); }
        }, '🎲 Turu Başlat'),
        devam && devam.ids.length ? h('a', { class: 'ezb-dugme', href: '#/tur' }, '↩ Son tura dön') : null,
        h('span', { class: 'ezb-soluk ezb-kucuk' }, adaylar.length
          ? adaylar.length + ' uygun içerik' + (tekrar ? ' · ⏰ ' + tekrar + ' tekrar zamanı' : '') + (yeni ? ' · 🆕 ' + yeni + ' yeni' : '')
          : 'Bu seçime uyan içerik yok.'))));

    icerik.appendChild(h('div', { class: 'ezb-satir ezb-bolum-ust' },
      h('h2', { class: 'ezb-bolum-baslik', style: { margin: '0' } }, '📁 Setler', h('small', null, setler.length + ' set')),
      yonetici() ? h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: function () { S.E = Object.assign(bosTaslak(), { serbest: true, tarih: '' }); taslakKaydet(); git('yonetim/yeni'); } }, '➕ Set ekle') : null));
    if (!setler.length) {
      icerik.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('div', { class: 'ezb-buyuk-ikon' }, '📁'),
        h('p', null, yonetici()
          ? 'Henüz set yok. İçerik eklerken "🎯 Serbest set"i seçip bir ad (ör. "Genel Kültür") yazın ya da E-Tablonun A sütununa tarih yerine bu adı yazın.'
          : 'Henüz set eklenmemiş. Yukarıdaki karışık turla tüm içeriklerden çalışabilirsin.')));
      return;
    }
    icerik.appendChild(h('div', { class: 'ezb-izgara ezb-gunler' }, setler.map(function (g) { return gunKarti(g, gunDurumu(g, il)); })));
  }

  function turEkrani(icerik) {
    if (!S.veri) { icerik.appendChild(yukleniyor()); return; }
    const t = turAl();
    const harita = {};
    S.veri.metinler.forEach(function (m) { harita[m.id] = m; });
    const ogeler = t ? t.ids.map(function (id) { return harita[id]; }).filter(Boolean) : [];
    if (!ogeler.length) {
      icerik.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('div', { class: 'ezb-buyuk-ikon' }, '🎲'),
        h('p', null, 'Etkin bir tur yok.'), h('a', { class: 'ezb-dugme ana', href: '#/serbest' }, '🎯 Tur oluştur')));
      return;
    }
    const bolumler = ['bosluk', 'test', 'soru'].map(function (tur) {
      return { ham: tur, ad: TUR[tur].ad, no: 0, sira: 0, ogeler: ogeler.filter(function (m) { return m.tur === tur; }) };
    }).filter(function (b) { return b.ogeler.length; });
    const sirali = [];
    bolumler.forEach(function (b, i) { b.sira = b.no = i + 1; Array.prototype.push.apply(sirali, b.ogeler); });
    const ay = t.ay || turAyarlari();
    const g = {
      anahtar: 'tur', tarihli: false, baslik: '🎲 Karışık Tur', bolumler: bolumler, ogeler: sirali,
      yazi: sirali.length + ' içerik · ' + (ay.tur === 'hepsi' ? 'tüm türler' : TUR[ay.tur].ad) + ' · ' + tarihYaz(t.zaman)
    };
    gunEkrani(icerik, 'tur', null, {
      g: g, yeniTur: function () { turOlustur(ay); ciz(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    });
  }

  // ------------------------------------------------------------------ gün sayfası
  function metinBul(id) { return ((S.veri && S.veri.metinler) || []).filter(function (m) { return m.id === id; })[0]; }

  function profilGuncelle(j, oncekiPuan) {
    if (!j || !j.profil || !S.veri) return;
    const il = (S.veri.profil && S.veri.profil.ilerleme) || {};
    S.veri.profil = Object.assign({}, S.veri.profil, j.profil, { ilerleme: il });
    (j.parcalar || [j]).forEach(function (y) { if (y && y.ok && y.id && y.ilerleme) il[y.id] = y.ilerleme; });
    veriKaydet();
    rozetGuncelle(oncekiPuan);
  }

  function gunGezinti(onceki, sonraki, ad1) {
    ad1 = ad1 || 'gün';
    const et = function (g) {
      if (!g.tarihli) return kisalt(gunAdi(g), 18);
      const t = tarihParca(g.anahtar);
      return t.gun + ' ' + t.ay.slice(0, 3);
    };
    return h('nav', { class: 'ezb-gun-gezinti', 'aria-label': ad1 === 'set' ? 'Setler arasında geçiş' : 'Günler arasında geçiş' },
      onceki ? h('a', { class: 'ezb-dugme kucuk', href: gunYolu(onceki), title: 'Önceki ' + ad1 + ': ' + gunBaslik(onceki), 'data-yon': 'onceki' }, '◀ ' + et(onceki)) : null,
      sonraki ? h('a', { class: 'ezb-dugme kucuk', href: gunYolu(sonraki), title: 'Sonraki ' + ad1 + ': ' + gunBaslik(sonraki), 'data-yon': 'sonraki' }, et(sonraki) + ' ▶') : null);
  }

  /** ozel: { g, geri, yeniTur } — karışık tur gibi E-Tabloda olmayan bir "gün" çizmek için. */
  function gunEkrani(icerik, anahtar, odakId, ozel) {
    if (!S.veri) { icerik.appendChild(yukleniyor()); return; }
    let g, onceki = null, sonraki = null;
    const setMi = !ozel && !tarihliMi(anahtar);
    if (ozel) g = ozel.g;
    else {
      // Önceki/sonraki yalnızca aynı türde: tarihli günler kendi aralarında, setler kendi aralarında
      const gunler = gunleriGrupla(S.veri.metinler).filter(function (x) { return x.tarihli !== setMi; });
      let gi = -1;
      gunler.forEach(function (x, i) { if (x.anahtar === anahtar) gi = i; });
      if (gi < 0) {
        icerik.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('div', { class: 'ezb-buyuk-ikon' }, '🤔'),
          h('p', null, setMi ? 'Bu set bulunamadı. Silinmiş ya da adı değiştirilmiş olabilir.' : 'Bu güne ait içerik bulunamadı. Silinmiş ya da tarihi değiştirilmiş olabilir.'),
          h('a', { class: 'ezb-dugme ana', href: setMi ? '#/serbest' : '#/gunler' }, setMi ? '← Serbest Çalışma' : '← Günlere dön')));
        return;
      }
      g = gunler[gi];
      onceki = gunler[gi + 1]; sonraki = gunler[gi - 1];
      if (setMi) { onceki = gunler[gi - 1]; sonraki = gunler[gi + 1]; } // setler eklenme sırasıyla
    }
    const ad1 = ozel ? 'tur' : setMi ? 'set' : 'gün';
    const ad1in = { gün: 'günün', set: 'setin', tur: 'turun' }[ad1];
    let mod = depoOku('ezb_mod');
    if (!MODLAR[mod]) mod = 'ezber';
    const D = S.gun = { g: g, mod: mod, bilesenler: [], kazanilan: 0 };
    D.etkin = function () { return S.gun === D; };
    const a = ayarlar();
    const d = gunDurumu(g, (S.veri.profil || {}).ilerleme);

    const geri = ozel || setMi ? ['#/serbest', 'Serbest Çalışma'] : yonetici() ? ['#/yonetim/metinler', 'Yönetim'] : ['#/gunler', 'Günler'];
    icerik.appendChild(h('div', { class: 'ezb-gun-ust-satir' },
      h('a', { class: 'ezb-geri', href: geri[0] }, '← ' + geri[1]),
      gunGezinti(onceki, sonraki, ad1)));
    const bolumDugmeleri = g.bolumler.map(function (b) {
      return h('button', { type: 'button', class: 'ezb-etiket ezb-icindekiler', onclick: function () { if (b.el) b.el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
        b.sira + '. ' + b.ad + ' · ' + b.ogeler.length);
    });
    icerik.appendChild(h('div', { class: 'ezb-kart ezb-gun-kapak' },
      takvimEl(g, true),
      h('div', { class: 'ezb-gun-kapak-orta' },
        g.baslik ? h('div', { class: 'ezb-gun-tarih' }, gunAdi(g) + (g.anahtar === bugun() ? ' · 📌 Bugün' : '')) : (g.anahtar === bugun() ? h('div', { class: 'ezb-gun-tarih' }, '📌 Bugün') : null),
        h('h1', { class: 'ezb-baslik' }, gunBaslik(g)),
        h('div', { class: 'ezb-satir' }, bolumDugmeleri,
          yonetici() || d.kod === 'yeni' ? null : h('span', { class: 'ezb-etiket ' + (d.kod === 'tekrar' ? 'tekrar' : d.kod === 'tamam' ? 'tamam' : '') }, d.yazi)))));

    const modSec = h('div', { class: 'ezb-sekmeler ezb-mod-sec', role: 'tablist', 'aria-label': 'Çalışma modu' });
    Object.keys(MODLAR).forEach(function (k) {
      modSec.appendChild(h('button', {
        type: 'button', role: 'tab', 'data-mod': k,
        onclick: function () { if (D.mod !== k) modDegistir(k); }
      }, MODLAR[k].ikon + ' ' + MODLAR[k].ad));
    });
    const modBilgi = h('p', { class: 'ezb-mod-bilgi', 'aria-live': 'polite' });
    const arac = h('div', { class: 'ezb-gun-araclari' });
    icerik.appendChild(modSec);
    icerik.appendChild(modBilgi);
    icerik.appendChild(arac);

    g.bolumler.forEach(function (b) {
      const bEl = h('section', { class: 'ezb-bolum', 'aria-label': b.sira + '. ' + b.ad },
        h('h2', { class: 'ezb-bolum-baslik' }, h('span', { class: 'ezb-bolum-no' }, String(b.sira)), h('span', null, b.ad),
          h('small', null, b.ogeler.length + ' içerik')));
      b.ogeler.forEach(function (m, i) {
        const B = ogeBileseni(m, D, i + 1);
        D.bilesenler.push(B);
        bEl.appendChild(B.el);
      });
      b.el = bEl;
      icerik.appendChild(bEl);
    });
    const alt = h('div', { class: 'ezb-kart ezb-gun-ozet', id: 'ezb-gun-ozet', tabindex: '-1' });
    icerik.appendChild(alt);
    icerik.appendChild(h('div', { class: 'ezb-gun-alt-gezinti' }, gunGezinti(onceki, sonraki, ad1)));

    function modDegistir(k) {
      D.mod = k;
      depoYaz('ezb_mod', k);
      modBaslat();
    }
    D.modDegistir = modDegistir;

    function modBaslat() {
      modSec.querySelectorAll('button').forEach(function (b) {
        const s = b.dataset.mod === D.mod;
        b.classList.toggle('secili', s); b.setAttribute('aria-selected', String(s));
      });
      const surPuan = Math.round(a.modCarpani.surukle * 100) / 100;
      modBilgi.textContent = D.mod === 'ezber'
        ? '👁️ Boşluklara ve gizli cevaplara dokunarak cevabı görün; boşluk tuşu (ya da →) sıradakini açar. Önce okuyup ezberleyin, sonra "Kendimi Sına" ile deneyin. Bu modda puan verilmez.'
        : D.mod === 'yazma'
          ? '✍️ Cevapları yazın, testlerde doğru şıkkı seçin. Her içeriği ayrı ayrı ya da en alttaki "Tümünü Kontrol Et" ile hepsini birden kontrol edin. Enter sonraki boşluğa geçer; ipucu alınan boşluk yarım puan.'
          : '🧩 Parçaları boşluklara sürükleyin ya da önce boşluğa sonra parçaya dokunun. Bu mod ×' + surPuan + ' puan verir (testler her modda tam puan).';
      D.kazanilan = 0;
      D.bilesenler.forEach(function (B) { B.baslat(); });
      aracCiz();
      ozetCiz();
      if (D.mod === 'yazma') {
        setTimeout(function () {
          // Kullanıcı bu arada bir kutuya geçip yazmaya başladıysa odağı geri çalma
          const a = document.activeElement;
          if (D.mod !== 'yazma' || (a && a.matches && a.matches('input, textarea, select'))) return;
          const x = icerik.querySelector('.ezb-bosluk-girdi:not([readonly])');
          if (x) x.focus({ preventScroll: true });
        }, 30);
      }
    }

    // ---------- ezber modu: günün tamamında sıradaki boşluğu aç
    let sayacEl = null, tumuDugme = null;
    function aracCiz() {
      arac.textContent = '';
      sayacEl = tumuDugme = null;
      if (D.mod !== 'ezber') return;
      sayacEl = h('span', { class: 'ezb-soluk ezb-kucuk' });
      tumuDugme = h('button', { class: 'ezb-dugme', type: 'button', onclick: tumunuGoster }, '👀 Tümünü Göster');
      arac.appendChild(h('div', { class: 'ezb-eylemler' },
        h('button', { class: 'ezb-dugme ana', type: 'button', onclick: siradakiniAc, title: 'Kısayol: boşluk tuşu ya da →' }, '▶ Sıradakini Aç'),
        tumuDugme, sayacEl,
        h('span', { class: 'ezb-bosluk-esnek' }),
        h('button', { class: 'ezb-dugme', type: 'button', onclick: function () { modDegistir('yazma'); } }, '✍️ Kendimi Sına')));
      sayacGuncelle();
    }
    function sayacGuncelle() {
      if (!sayacEl) return;
      let acik = 0, toplam = 0;
      D.bilesenler.forEach(function (B) { acik += B.acikSayisi(); toplam += B.n; });
      sayacEl.textContent = acik + ' / ' + toplam + ' açık';
      tumuDugme.textContent = acik === toplam ? '🙈 Tümünü Gizle' : '👀 Tümünü Göster';
    }
    D.sayacGuncelle = sayacGuncelle;
    function siradakiniAc() {
      for (let i = 0; i < D.bilesenler.length; i++) if (D.bilesenler[i].siradakiniAc()) return;
      bildir('Hepsi açık. Şimdi "Kendimi Sına" ile deneyin! ✍️');
    }
    function tumunuGoster() {
      let acik = 0, toplam = 0;
      D.bilesenler.forEach(function (B) { acik += B.acikSayisi(); toplam += B.n; });
      const hepsi = acik !== toplam;
      D.bilesenler.forEach(function (B) { B.tumunuAc(hepsi); });
      sayacGuncelle();
    }
    function tus(e) {
      if (!D.etkin() || D.mod !== 'ezber') return;
      const hedef = e.target;
      if (hedef && (hedef.tagName === 'INPUT' || hedef.tagName === 'TEXTAREA' || hedef.tagName === 'SELECT')) return;
      // Diğer düğmelerde boşluk tuşu düğmenin kendi işini yapar; gizli cevap düğmelerinde "sıradakini aç" olur
      if (hedef && (hedef.tagName === 'BUTTON' || hedef.tagName === 'A') && !hedef.classList.contains('ezb-gizli') && e.key !== 'ArrowRight') return;
      if (e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); siradakiniAc(); }
    }
    document.addEventListener('keydown', tus);
    S.temizle.push(function () { document.removeEventListener('keydown', tus); });

    // ---------- günün özeti ve toplu kontrol
    function ozetCiz() {
      alt.textContent = '';
      if (D.mod === 'ezber') {
        alt.appendChild(h('div', { class: 'ezb-satir' },
          h('div', { style: { flex: '1', minWidth: '220px' } }, h('b', null, '👁️ Ezberlediniz mi?'),
            h('div', { class: 'ezb-soluk ezb-kucuk' }, 'Hazır olunca bu ' + ad1in + ' tamamını yazarak ya da sürükle-bırakla çözün.')),
          h('button', { class: 'ezb-dugme ana', type: 'button', onclick: function () { modDegistir('yazma'); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, '✍️ Kendimi Sına'),
          h('button', { class: 'ezb-dugme', type: 'button', onclick: function () { modDegistir('surukle'); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, '🧩 Sürükle-Bırak')));
        return;
      }
      const n = D.bilesenler.length;
      const kontrol = D.bilesenler.filter(function (B) { return B.C.sonuc; });
      const bekliyor = kontrol.some(function (B) { return B.C.sonuc.bekliyor; });
      let dogru = 0, toplam = 0, tamSay = 0;
      kontrol.forEach(function (B) { dogru += B.C.sonuc.dogru; toplam += B.C.sonuc.toplam; if (B.C.sonuc.tam) tamSay++; });
      const yuzde = toplam ? Math.round(dogru * 100 / toplam) : 0;
      const kalan = n - kontrol.length;
      const hepsiTam = n > 0 && tamSay === n;
      const renk = hepsiTam ? 'var(--basari)' : yuzde >= 50 ? 'var(--uyari)' : 'var(--hata)';
      const eyl = h('div', { class: 'ezb-eylemler' });
      if (kalan) eyl.appendChild(h('button', { class: 'ezb-dugme ana', type: 'button', disabled: bekliyor ? true : null, onclick: tumunuKontrolEt }, '✅ Tümünü Kontrol Et' + (kontrol.length ? ' (' + kalan + ' kaldı)' : '')));
      if (kontrol.length > tamSay && !bekliyor) eyl.appendChild(h('button', { class: 'ezb-dugme' + (kalan ? '' : ' ana'), type: 'button', onclick: yanlislariTekrarla }, '🎯 Yanlışları Tekrarla'));
      if (kontrol.length) eyl.appendChild(h('button', { class: 'ezb-dugme', type: 'button', onclick: function () { modBaslat(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, ozel ? '🔁 Turu Baştan Çöz' : setMi ? '🔁 Seti Baştan Çöz' : '🔁 Günü Baştan Çöz'));
      if (!kalan && sonraki) eyl.appendChild(h('a', { class: 'ezb-dugme' + (hepsiTam ? ' ana' : ''), href: gunYolu(sonraki) }, 'Sonraki ' + ad1 + ' ▶'));
      if (!kalan && ozel && ozel.yeniTur) eyl.appendChild(h('button', { class: 'ezb-dugme ana', type: 'button', onclick: ozel.yeniTur }, '🎲 Yeni Tur'));
      const baslik = !kontrol.length ? '📝 ' + n + ' içerik sizi bekliyor'
        : hepsiTam ? (ozel ? '🎉 Turun tamamı doğru!' : setMi ? '🎉 Setin tamamı doğru!' : '🎉 Günün tamamı doğru!')
          : kalan ? kontrol.length + ' / ' + n + ' içerik kontrol edildi'
            : yuzde >= 70 ? '👏 Çok iyi, az kaldı!' : yuzde >= 40 ? '💪 İyi gidiyorsun' : '📚 Biraz daha tekrar';
      const bilgi = !kontrol.length
        ? 'Doldurduklarınızı tek tek ya da hepsini birden kontrol edebilirsiniz.'
        : dogru + ' / ' + toplam + ' doğru' + (bekliyor ? ' · puan hesaplanıyor…' : yonetici() ? ' · yönetici denemesi (puan kaydedilmez)' : ' · bu ' + (ozel ? 'turdan' : setMi ? 'setten' : 'günden') + ' +' + sayi(D.kazanilan) + ' puan');
      alt.appendChild(h('div', { class: 'ezb-gun-ozet-ic' },
        kontrol.length ? h('div', { class: 'ezb-halka', style: { '--yuzde': yuzde, '--halka-renk': renk } }, h('b', null, '%' + yuzde)) : h('div', { class: 'ezb-buyuk-ikon', 'aria-hidden': 'true' }, '🧠'),
        h('div', null,
          h('p', { class: 'ezb-sonuc-baslik' }, baslik),
          h('div', { class: 'ezb-soluk' }, bilgi),
          eyl)));
    }
    D.ozetCiz = ozetCiz;

    function tumunuKontrolEt() {
      if (D.mod === 'ezber') return;
      if (D.bilesenler.some(function (B) { return B.C.sonuc && B.C.sonuc.bekliyor; })) return;
      const hazir = [], istekler = [];
      let bos = 0;
      D.bilesenler.forEach(function (B) {
        if (B.C.sonuc) return;
        const istek = B.istekHazirla(false);
        if (istek) { hazir.push(B); istekler.push(istek); } else bos++;
      });
      if (!hazir.length) {
        bildir(D.mod === 'surukle' ? 'Önce parçaları boşluklara yerleştirin.' : 'Önce boşlukları doldurun.', 'hata');
        return;
      }
      if (bos) bildir(bos + ' boş içerik atlandı; doldurduklarınız kontrol ediliyor.');
      ozetCiz();
      alt.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      const oncekiPuan = (S.veri.profil || {}).toplam || 0;
      api('kontrol', { parcalar: istekler }).then(function (j) {
        profilGuncelle(j, oncekiPuan);
        (j.parcalar || []).forEach(function (y, i) {
          const B = hazir[i];
          if (!B) return;
          if (y.ok) B.sonucUygula(B.C.sonuc, y); else B.hataUygula(B.C.sonuc, y.mesaj);
        });
        if (!D.etkin()) return;
        ozetCiz();
        if (hazir.every(function (B) { return B.C.sonuc && B.C.sonuc.tam; })) konfeti();
      }, function (e) {
        hazir.forEach(function (B) { B.hataUygula(B.C.sonuc, e.message); });
        if (D.etkin()) ozetCiz();
      });
    }
    D.tumunuKontrolEt = tumunuKontrolEt;

    function yanlislariTekrarla() {
      let ilk = null;
      D.bilesenler.forEach(function (B) {
        if (B.C.sonuc && !B.C.sonuc.tam && !B.C.sonuc.bekliyor) { B.yanlislariTekrarla(); if (!ilk) ilk = B; }
      });
      ozetCiz();
      if (ilk) {
        ilk.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        const x = ilk.el.querySelector('.ezb-bosluk-girdi:not([readonly]), .ezb-sik:not([disabled])');
        if (x) x.focus({ preventScroll: true });
      }
    }

    /** Yazarken bir içeriğin son boşluğunda Enter: sonraki içeriğin ilk boşluğuna geçer. */
    D.sonrakineGec = function (B) {
      const i = D.bilesenler.indexOf(B);
      for (let k = i + 1; k < D.bilesenler.length; k++) {
        const x = D.bilesenler[k].C.sonuc ? null : D.bilesenler[k].el.querySelector('.ezb-bosluk-girdi:not([readonly]), .ezb-sik:not([disabled])');
        if (x) { x.focus({ preventScroll: true }); x.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      }
      alt.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };

    modBaslat();
    if (odakId) {
      const B = D.bilesenler.filter(function (x) { return x.m.id === odakId; })[0];
      if (B) setTimeout(function () { B.el.scrollIntoView({ block: 'center' }); B.el.classList.add('ezb-vurgu'); }, 60);
    }
  }

  /** Bir içerik (boşluk doldurma, test ya da soru): kendi durumu, görünümü ve kontrolü vardır. */
  function ogeBileseni(m, D, no) {
    const a = ayarlar();
    const n = m.tur === 'bosluk' ? m.konumlar.length : 1;
    const C = { girdiler: [], ipucu: {}, ipucuHarf: {}, acik: {}, kilit: {}, elenen: {}, sonuc: null };
    const B = { m: m, C: C, n: n };
    const durumEl = h('span', { class: 'ezb-etiket', style: { display: 'none' } });
    const govde = h('div', { class: 'ezb-oge-govde' });
    const el = h('article', { class: 'ezb-kart ezb-oge ezb-oge-' + m.tur, 'data-id': m.id, 'aria-label': TUR[m.tur].ad + ' ' + no },
      h('div', { class: 'ezb-oge-ust' },
        h('span', { class: 'ezb-oge-no', 'aria-hidden': 'true' }, String(no)),
        h('span', { class: 'ezb-etiket ' + m.tur }, TUR[m.tur].ikon + ' ' + (m.tur === 'bosluk' ? n + ' boşluk' : m.tur === 'test' ? 'Test · ' + m.siklar.length + ' şık' : TUR[m.tur].kisa)),
        h('span', { class: 'ezb-etiket' }, '⭐ ' + (m.tur === 'bosluk' ? sayi(m.puan) + ' / boşluk' : sayi(m.puan) + ' puan')),
        h('span', { class: 'ezb-bosluk-esnek' }),
        yonetici() ? null : durumEl),
      govde);
    B.el = el;

    function durumGuncelle() {
      const il = ((S.veri && S.veri.profil) || {}).ilerleme || {};
      const d = tekrarDurumu(il[m.id]);
      durumEl.style.display = d.kod === 'yeni' ? 'none' : '';
      durumEl.className = 'ezb-etiket ' + (d.kod === 'tekrar' ? 'tekrar' : d.kod === 'tamam' ? 'tamam' : '');
      durumEl.textContent = d.yazi;
    }

    B.baslat = function () {
      C.girdiler = []; C.ipucu = {}; C.ipucuHarf = {}; C.acik = {}; C.kilit = {}; C.elenen = {};
      C.sonuc = null; C.dogrulariGoster = false; C.baslangic = Date.now(); C.odak = 0;
      if (D.mod === 'surukle' && m.tur !== 'test') surukleHazirla(); // testte her modda şık seçilir
      yeniden();
    };

    // ---------- sürükle-bırak hazırlığı
    function adaylar(x) { return x.tur === 'bosluk' ? x.cevaplar : x.tur === 'soru' ? kelimeler(x.cevap) : [x.cevap]; }
    function surukleHazirla() {
      const dogrular = adaylar(m);
      const parcalar = dogrular.map(function (t) { return { t: t }; });
      // Yanıltıcı parçalar aynı türdeki diğer içeriklerden; önce aynı günden
      const ayniGun = [], diger = [];
      (S.veri.metinler || []).forEach(function (x) {
        if (x.id === m.id || x.tur !== m.tur) return;
        adaylar(x).forEach(function (t) { (x.gun === m.gun ? ayniGun : diger).push(t); });
      });
      const gorulen = {};
      dogrular.forEach(function (d) { gorulen[cevapSade(d)] = 1; });
      const havuz = karistir(ayniGun).concat(karistir(diger)).filter(function (t) {
        const k = cevapSade(t); if (!k || gorulen[k]) return false; gorulen[k] = 1; return true;
      });
      const celdirici = Math.max(0, Number(AYAR.CELDIRICI_SAYISI) || 0);
      havuz.slice(0, celdirici).forEach(function (t) { parcalar.push({ t: t, celdirici: true }); });
      C.parcalar = karistir(parcalar).map(function (p, i) { p.id = i; return p; });
      C.dogrular = dogrular;
      C.yerlesim = dogrular.map(function () { return null; });
      C.aktif = 0;
    }
    function parcaYeri(pid) { return C.yerlesim.indexOf(pid); }
    function sonrakiBos(bas) {
      const k2 = C.yerlesim.length;
      for (let k = 0; k < k2; k++) {
        const i = (bas + k) % k2;
        if (C.yerlesim[i] === null && !C.kilit[i]) return i;
      }
      return -1;
    }
    function yerlestir(pid, i) {
      if (C.kilit[i]) return;
      const kaynak = parcaYeri(pid);
      if (kaynak >= 0 && C.kilit[kaynak]) return;
      if (kaynak === i) return;
      const onceki = C.yerlesim[i];
      if (kaynak >= 0) C.yerlesim[kaynak] = onceki; // iki boşluk arasında yer değiştir
      C.yerlesim[i] = pid;
      C.aktif = sonrakiBos(0); // sıradaki dokunuş ilk boş yere gider
    }
    function gerial(pid) {
      const i = parcaYeri(pid);
      if (i < 0 || C.kilit[i]) return;
      C.yerlesim[i] = null;
      C.aktif = i;
    }
    function parcaEl(p) {
      return h('button', { class: 'ezb-parca', type: 'button', 'data-p': p.id, 'aria-label': p.t + (parcaYeri(p.id) >= 0 ? ' (yerleşti, geri almak için dokunun)' : '') }, p.t);
    }

    // ---------- boşluk görünümleri
    function boslukEl(i) {
      const dogru = bosluklar(m)[i];
      const sonuc = C.sonuc ? C.sonuc.sonuclar[i] : undefined;
      const ad = m.tur === 'bosluk' ? (i + 1) + '. boşluk' : 'Cevap';
      if (D.mod === 'ezber') {
        const kabul = m.tur !== 'bosluk' && m.kabul && m.kabul.length > 1 ? ' (ya da: ' + m.kabul.slice(1).join(', ') + ')' : '';
        const etiket = function () { return C.acik[i] ? dogru : ad + ', cevabı görmek için dokunun'; };
        return h('button', {
          type: 'button', class: 'ezb-gizli' + (C.acik[i] ? ' acik' : ''), 'data-i': i, 'aria-pressed': String(!!C.acik[i]), 'aria-label': etiket(),
          onclick: function () {
            C.acik[i] = !C.acik[i];
            this.classList.toggle('acik', !!C.acik[i]); this.setAttribute('aria-pressed', String(!!C.acik[i])); this.setAttribute('aria-label', etiket());
            this.textContent = dogru + (C.acik[i] ? kabul : '');
            sayacGuncelle();
          }
        }, dogru + (C.acik[i] ? kabul : ''));
      }
      if (D.mod === 'yazma') {
        const uzun = m.tur !== 'bosluk' && dogru.length > 22;
        const harf = C.ipucuHarf[i] || 0;
        const girdi = h('input', {
          class: 'ezb-bosluk-girdi' + (uzun ? ' genis' : '') + (C.ipucu[i] ? ' ipuclu' : '') + (sonuc === true ? ' dogru' : sonuc === false ? ' yanlis' + (C.sonucYeni ? ' ezb-salla' : '') : ''),
          'data-i': i, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'next',
          'aria-label': ad + (sonuc === true ? ' (doğru)' : sonuc === false ? ' (yanlış)' : ''),
          placeholder: harf ? dogru.slice(0, harf) + '…' : '',
          readonly: C.kilit[i] || C.sonuc ? true : null,
          value: C.girdiler[i] || '',
          style: uzun ? null : { width: 'calc(' + Math.max(4, Math.ceil(dogru.length * 1.15) + 2) + 'ch + 16px)' },
          oninput: function () {
            C.girdiler[i] = this.value;
            if (this.classList.contains('yanlis')) this.classList.remove('yanlis');
          },
          onfocus: function () { C.odak = i; },
          onkeydown: function (e) {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            const tum = Array.prototype.slice.call(govde.querySelectorAll('.ezb-bosluk-girdi:not([readonly])'));
            const sira = tum.indexOf(this);
            if (sira >= 0 && sira < tum.length - 1) tum[sira + 1].focus();
            else if (kontrolEt()) D.sonrakineGec(B);
          }
        });
        const yanlisGoster = C.sonuc && C.dogrulariGoster && sonuc === false;
        return yanlisGoster ? [girdi, h('span', { class: 'ezb-dogrusu', title: 'Doğru cevap' }, '✓ ' + dogru)] : girdi;
      }
      // sürükle
      const pid = C.yerlesim[i];
      const p = pid === null ? null : C.parcalar[pid];
      const dogruS = C.dogrular[i];
      const yuva = h('span', {
        class: 'ezb-yuva' + (p ? ' dolu' : '') + (!C.sonuc && C.aktif === i && !p ? ' aktif' : '') + (sonuc === true ? ' dogru' : sonuc === false ? ' yanlis' + (C.sonucYeni ? ' ezb-salla' : '') : ''),
        'data-i': i, role: 'button', tabindex: '0',
        'aria-label': (m.tur === 'bosluk' ? (i + 1) + '. boşluk' : ad) + (p ? ': ' + p.t : ' (boş)'),
        style: p ? null : { minWidth: Math.max(3, Math.min(24, Math.ceil(dogruS.length * 0.9))) + 'ch' }
      }, p ? parcaEl(p) : ' ');
      const yanlisGoster = C.sonuc && C.dogrulariGoster && sonuc === false;
      return yanlisGoster ? [yuva, h('span', { class: 'ezb-dogrusu' }, '✓ ' + dogruS)] : yuva;
    }

    /** Test: soru, şıklar (A, B, C…) ve ezber modunda gizli doğru cevap. */
    function testAlani() {
      const ezber = D.mod === 'ezber';
      const sonuc = C.sonuc;
      const secilen = C.girdiler[0] === undefined || C.girdiler[0] === '' ? -1 : Number(C.girdiler[0]);
      const dogruyuGoster = ezber ? !!C.acik[0] : !!(sonuc && C.dogrulariGoster);
      const liste = h('div', { class: 'ezb-siklar' + (ezber ? ' ezber' : ''), role: ezber ? 'list' : 'radiogroup', 'aria-label': 'Şıklar' });
      m.siklar.forEach(function (t, i) {
        const elendi = !ezber && !!C.elenen[i];
        let sinif = 'ezb-sik';
        if (!ezber && secilen === i) sinif += ' secili';
        if (sonuc && secilen === i) sinif += sonuc.sonuclar[0] ? ' dogru' : ' yanlis' + (C.sonucYeni ? ' ezb-salla' : '');
        else if (dogruyuGoster && i === m.dogruSik) sinif += ' dogru';
        if (elendi) sinif += ' elendi';
        const ic = [h('span', { class: 'ezb-sik-harf', 'aria-hidden': 'true' }, SIK_HARFLERI.charAt(i)), h('span', { class: 'ezb-sik-yazi' }, t)];
        if (ezber) { liste.appendChild(h('div', { class: sinif, role: 'listitem', 'data-s': i }, ic)); return; }
        liste.appendChild(h('button', {
          class: sinif, type: 'button', role: 'radio', 'data-s': i,
          'aria-checked': String(secilen === i), 'aria-label': SIK_HARFLERI.charAt(i) + ') ' + t + (elendi ? ' (elendi)' : ''),
          disabled: sonuc || elendi ? true : null,
          onclick: function () {
            if (C.sonuc || C.elenen[i]) return;
            C.girdiler[0] = String(i);
            yeniden();
          }
        }, ic));
      });
      if (!ezber) {
        // A–H ya da 1–8 tuşu şıkkı seçer; oklar şıklar arasında gezer
        liste.addEventListener('keydown', function (e) {
          if (C.sonuc || e.ctrlKey || e.metaKey || e.altKey) return;
          const dugmeler = Array.prototype.slice.call(liste.querySelectorAll('.ezb-sik:not([disabled])'));
          const k = e.key.length === 1 ? e.key.toLocaleUpperCase('tr') : e.key;
          let i = SIK_HARFLERI.indexOf(k);
          if (i < 0 && /^[1-8]$/.test(k)) i = Number(k) - 1;
          if (i >= 0 && i < m.siklar.length && !C.elenen[i]) { e.preventDefault(); C.girdiler[0] = String(i); yeniden(); return; }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            const sira = dugmeler.indexOf(document.activeElement);
            const yeni = dugmeler[(sira + (e.key === 'ArrowDown' ? 1 : dugmeler.length - 1)) % dugmeler.length];
            if (yeni) { e.preventDefault(); yeni.focus(); }
          }
        });
      }
      let gizli = null;
      if (ezber) {
        const dogru = sikYazisi(m, m.dogruSik);
        gizli = h('button', {
          type: 'button', class: 'ezb-gizli' + (C.acik[0] ? ' acik' : ''), 'data-i': 0, 'aria-pressed': String(!!C.acik[0]),
          'aria-label': C.acik[0] ? dogru : 'Doğru şık, görmek için dokunun',
          onclick: function () {
            C.acik[0] = !C.acik[0];
            yeniden();
            const x = govde.querySelector('.ezb-gizli[data-i="0"]');
            if (x) x.focus({ preventScroll: true });
            sayacGuncelle();
          }
        }, dogru);
      }
      return h('div', null,
        h('div', { class: 'ezb-soru-etiket' }, 'Soru'),
        h('div', { class: 'ezb-soru-metni' }, m.metin),
        h('div', { class: 'ezb-soru-etiket' }, ezber ? 'Şıklar' : 'Şıklar — doğru olanı seçin'),
        liste,
        gizli ? h('div', { class: 'ezb-cevap-satiri' }, h('span', { class: 'ezb-soru-etiket', style: { margin: '0' } }, 'Doğru cevap'), gizli) : null);
    }
    function yariYariya() {
      if (C.sonuc) return;
      const yanlislar = [];
      m.siklar.forEach(function (x, i) { if (i !== m.dogruSik && !C.elenen[i]) yanlislar.push(i); });
      if (yanlislar.length < 2) return;
      const kalan = yanlislar[Math.floor(Math.random() * yanlislar.length)];
      yanlislar.forEach(function (i) { if (i !== kalan) C.elenen[i] = true; });
      C.ipucu[0] = true;
      if (C.girdiler[0] !== undefined && C.girdiler[0] !== '' && C.elenen[Number(C.girdiler[0])]) C.girdiler[0] = '';
      yeniden();
    }

    function metinAlani() {
      if (m.tur === 'test') return testAlani();
      if (m.tur === 'bosluk') {
        const alan = h('div', { class: 'ezb-calisma-metni' });
        let bas = 0;
        m.konumlar.forEach(function (k, i) {
          if (k[0] > bas) alan.appendChild(document.createTextNode(m.metin.slice(bas, k[0])));
          cocukEkle(alan, boslukEl(i));
          bas = k[1];
        });
        if (bas < m.metin.length) alan.appendChild(document.createTextNode(m.metin.slice(bas)));
        return alan;
      }
      const satir = h('div', { class: 'ezb-cevap-satiri' });
      if (D.mod === 'surukle') C.dogrular.forEach(function (x, i) { cocukEkle(satir, boslukEl(i)); });
      else cocukEkle(satir, boslukEl(0));
      return h('div', null,
        h('div', { class: 'ezb-soru-etiket' }, 'Soru'),
        h('div', { class: 'ezb-soru-metni' }, m.metin),
        h('div', { class: 'ezb-soru-etiket' }, 'Cevap'),
        satir);
    }

    let ogeSayac = null;
    function sayacGuncelle() {
      if (ogeSayac) {
        const acik = B.acikSayisi();
        const d = ogeSayac.querySelector('button');
        if (d) d.textContent = acik === n ? '🙈 Gizle' : '👀 Göster';
        const s = ogeSayac.querySelector('span');
        if (s) s.textContent = n > 1 ? acik + ' / ' + n + ' açık' : '';
      }
      if (D.sayacGuncelle) D.sayacGuncelle();
    }

    function eylemler() {
      ogeSayac = null;
      if (D.mod === 'ezber') {
        ogeSayac = h('div', { class: 'ezb-eylemler ezb-oge-eylem' },
          h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: function () { B.tumunuAc(B.acikSayisi() !== n); } }, '👀 Göster'),
          h('span', { class: 'ezb-soluk ezb-kucuk' }));
        setTimeout(sayacGuncelle, 0);
        return ogeSayac;
      }
      if (C.sonuc) return null;
      if (m.tur === 'test') {
        let kalanYanlis = 0;
        m.siklar.forEach(function (x, i) { if (i !== m.dogruSik && !C.elenen[i]) kalanYanlis++; });
        return h('div', { class: 'ezb-eylemler ezb-oge-eylem' },
          h('button', { class: 'ezb-dugme kucuk', type: 'button', disabled: kalanYanlis < 2 ? true : null, onclick: yariYariya, title: 'Yanlış şıklardan biri dışında hepsini eler (bu soru yarım puan)' }, '½ Yarı Yarıya'),
          C.girdiler[0] ? h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: function () { C.girdiler[0] = ''; yeniden(); } }, '🧹 Seçimi Kaldır') : null,
          h('span', { class: 'ezb-bosluk-esnek' }),
          h('button', { class: 'ezb-dugme kucuk ana', type: 'button', onclick: function () { kontrolEt(); } }, '✅ Kontrol Et'));
      }
      if (D.mod === 'yazma') {
        return h('div', { class: 'ezb-eylemler ezb-oge-eylem' },
          h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: ipucuVer, title: 'Son tıkladığınız boşluğun sıradaki harfini gösterir (o boşluk yarım puan)' }, '💡 İpucu'),
          h('button', {
            class: 'ezb-dugme kucuk', type: 'button', onclick: function () {
              Object.keys(C.girdiler).forEach(function (k) { if (!C.kilit[k]) C.girdiler[k] = ''; });
              yeniden();
            }
          }, '🧹 Temizle'),
          h('span', { class: 'ezb-bosluk-esnek' }),
          h('button', { class: 'ezb-dugme kucuk ana', type: 'button', onclick: function () { kontrolEt(); } }, '✅ Kontrol Et'));
      }
      return h('div', { class: 'ezb-eylemler ezb-oge-eylem' },
        h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: function () { surukleHazirla(); C.kilit = {}; yeniden(); } }, '↺ Karıştır'),
        h('span', { class: 'ezb-bosluk-esnek' }),
        h('button', { class: 'ezb-dugme kucuk ana', type: 'button', onclick: function () { kontrolEt(); } }, '✅ Kontrol Et'));
    }

    function havuzEl() {
      const kalan = C.parcalar.filter(function (p) { return parcaYeri(p.id) < 0; });
      return h('div', { class: 'ezb-havuz', 'aria-label': 'Parçalar' },
        h('div', { class: 'ezb-havuz-baslik' }, kalan.length ? '🧩 Parçalar — sürükleyin ya da dokunun' : '🧩 Tüm boşluklar dolu'),
        h('div', { class: 'ezb-havuz-ic' }, kalan.length ? kalan.map(parcaEl) : h('span', { class: 'ezb-soluk ezb-kucuk' }, 'Bir parçayı geri almak için üzerine dokunun ya da buraya sürükleyin.')));
    }

    function sonucEl() {
      const s = C.sonuc;
      if (!s) return null;
      const renk = s.tam ? 'var(--basari)' : s.yuzde >= 50 ? 'var(--uyari)' : 'var(--hata)';
      const baslik = s.tam ? '🎉 Doğru!' : s.dogru ? '👏 ' + s.dogru + ' / ' + s.toplam + ' doğru' : '📚 Yanlış';
      let kazanc;
      if (s.bekliyor) kazanc = h('div', { class: 'ezb-soluk ezb-kucuk' }, h('span', { class: 'ezb-donen', style: { width: '14px', height: '14px', verticalAlign: 'middle' } }), ' Puan hesaplanıyor…');
      else if (s.hata) {
        kazanc = h('div', { class: 'ezb-uyari-yazi' }, '⚠️ ' + s.hata + ' ',
          h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: function () { B.gonder(); } }, 'Tekrar gönder'));
      } else if (s.kaydedildi === false) kazanc = h('div', { class: 'ezb-soluk ezb-kucuk' }, '🛡️ ' + (s.bilgi || 'Deneme: puan kaydedilmez.') + ' (Katılımcı olsaydı +' + s.kazanilan + ')');
      else {
        const parcalar = ['Temel ' + s.hamPuan];
        if (s.modCarpani !== 1) parcalar.push(MODLAR[D.mod].ad + ' ×' + s.modCarpani);
        if (s.seriCarpani > 1) parcalar.push('Seri ×' + s.seriCarpani);
        kazanc = h('div', null,
          h('span', { class: 'ezb-kazanc' }, '+' + sayi(s.kazanilan) + ' puan'), ' ',
          h('span', { class: 'ezb-soluk ezb-kucuk' }, parcalar.join(' · ')),
          s.profil ? h('div', { class: 'ezb-kucuk' },
            s.tam ? '🔥 Seri: ' + s.profil.seri + ' — sonraki tam doğruda ×' + Math.min(1 + a.seriAdimi * s.profil.seri, a.seriEnFazla)
              : '💔 Seri sıfırlandı. Tam doğru çözümlerle puanını katla!') : null,
          s.bilgi ? h('div', { class: 'ezb-bilgi-kutusu' }, 'ℹ️ ' + s.bilgi) : null);
      }
      const eyl = h('div', { class: 'ezb-eylemler' });
      if (!s.tam && !s.bekliyor) {
        eyl.appendChild(h('button', { class: 'ezb-dugme kucuk ana', type: 'button', onclick: function () { B.yanlislariTekrarla(); D.ozetCiz(); } }, '🎯 Yanlışları Tekrarla'));
        eyl.appendChild(h('button', {
          class: 'ezb-dugme kucuk', type: 'button', onclick: function () { C.dogrulariGoster = !C.dogrulariGoster; yeniden(); }
        }, C.dogrulariGoster ? '🙈 Doğruları Gizle' : '👁️ Doğruları Göster'));
      }
      if (!s.bekliyor) eyl.appendChild(h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: function () { B.baslat(); D.ozetCiz(); } }, '🔁 Baştan'));
      return h('div', { class: 'ezb-oge-sonuc' + (C.sonucYeni ? ' yeni' : '') + (s.tam ? ' tam' : ''), role: 'status' },
        h('div', { class: 'ezb-halka kucuk', style: { '--yuzde': s.yuzde, '--halka-renk': renk } }, h('b', null, '%' + s.yuzde)),
        h('div', { class: 'ezb-oge-sonuc-orta' }, h('div', { class: 'ezb-sonuc-baslik' }, baslik), kazanc, eyl));
    }

    function yeniden() {
      const aktifEl = document.activeElement;
      const odakI = aktifEl && govde.contains(aktifEl) && aktifEl.dataset ? aktifEl.dataset.i : undefined;
      const odakS = aktifEl && govde.contains(aktifEl) && aktifEl.dataset ? aktifEl.dataset.s : undefined;
      // Sonuç ilk kez çiziliyorsa canlandırılır; aynı sonuç yeniden çizilirken (ör. "Doğruları göster") canlandırılmaz
      C.sonucYeni = !!C.sonuc && !C.sonuc.bekliyor && C.sonuc !== C.sonCizilen;
      if (C.sonuc && !C.sonuc.bekliyor) C.sonCizilen = C.sonuc;
      govde.textContent = '';
      govde.appendChild(metinAlani());
      if (D.mod === 'surukle' && !C.sonuc && m.tur !== 'test') govde.appendChild(havuzEl());
      const e = eylemler();
      if (e) govde.appendChild(e);
      const s = sonucEl();
      if (s) govde.appendChild(s);
      el.classList.toggle('tam', !!(C.sonuc && C.sonuc.tam && !C.sonuc.bekliyor));
      el.classList.toggle('eksik', !!(C.sonuc && !C.sonuc.tam && !C.sonuc.bekliyor));
      if (odakI !== undefined && !C.sonuc && D.mod !== 'ezber') {
        const yeniOdak = govde.querySelector('[data-i="' + odakI + '"]');
        if (yeniOdak) yeniOdak.focus({ preventScroll: true });
      }
      if (odakS !== undefined && m.tur === 'test') {
        const sik = govde.querySelector('.ezb-sik[data-s="' + odakS + '"]:not([disabled])') || govde.querySelector('.ezb-sik.secili') || govde.querySelector('.ezb-eylemler .ana');
        if (sik) sik.focus({ preventScroll: true });
      }
      if (C.parcaSecimiOdak) {
        const p = govde.querySelector('.ezb-havuz .ezb-parca');
        if (p) p.focus({ preventScroll: true });
        C.parcaSecimiOdak = false;
      }
      durumGuncelle();
    }

    // ---------- ezber
    B.acikSayisi = function () {
      if (D.mod !== 'ezber') return 0;
      let k = 0;
      for (let i = 0; i < n; i++) if (C.acik[i]) k++;
      return k;
    };
    B.siradakiniAc = function () {
      if (D.mod !== 'ezber') return false;
      for (let i = 0; i < n; i++) {
        if (!C.acik[i]) {
          const x = govde.querySelector('.ezb-gizli[data-i="' + i + '"]');
          if (x) { x.click(); x.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } else { C.acik[i] = true; sayacGuncelle(); }
          return true;
        }
      }
      return false;
    };
    B.tumunuAc = function (ac) {
      for (let i = 0; i < n; i++) C.acik[i] = ac;
      yeniden();
      sayacGuncelle();
    };

    function ipucuVer() {
      const i = C.odak || 0;
      if (C.kilit[i]) return;
      const dogru = bosluklar(m)[i];
      C.ipucuHarf[i] = Math.min((C.ipucuHarf[i] || 0) + 1, Math.max(1, dogru.length - 1));
      C.ipucu[i] = true;
      yeniden();
      const x = govde.querySelector('.ezb-bosluk-girdi[data-i="' + i + '"]');
      if (x) x.focus();
    }

    // ---------- kontrol
    function cevaplariTopla() {
      if (m.tur === 'test') return [C.girdiler[0] || ''];
      if (D.mod === 'surukle') return C.yerlesim.map(function (pid) { return pid === null ? '' : C.parcalar[pid].t; });
      const v = [];
      for (let i = 0; i < n; i++) v.push(C.girdiler[i] || '');
      return v;
    }
    function yerelDegerlendir(cevaplar) {
      let dogrular, sonuclar;
      if (m.tur === 'bosluk') { dogrular = m.cevaplar; sonuclar = dogrular.map(function (d, i) { return esitCevap(cevaplar[i], d); }); }
      else if (m.tur === 'test') { dogrular = [sikYazisi(m, m.dogruSik)]; sonuclar = [String(cevaplar[0]) !== '' && Number(cevaplar[0]) === m.dogruSik]; }
      else if (D.mod === 'surukle' && m.tur === 'soru') { dogrular = C.dogrular; sonuclar = dogrular.map(function (d, i) { return esitCevap(cevaplar[i], d); }); }
      else { dogrular = [m.cevap]; sonuclar = [(m.kabul || [m.cevap]).some(function (k) { return esitCevap(cevaplar[0], k); })]; }
      const dogru = sonuclar.filter(Boolean).length;
      return { sonuclar: sonuclar, dogruCevaplar: dogrular, dogru: dogru, toplam: sonuclar.length, yuzde: Math.round(dogru * 100 / (sonuclar.length || 1)), tam: dogru === sonuclar.length };
    }

    /** Cevapları toplar, sonucu hemen (yerel) gösterir; gönderilecek isteği döndürür. Boşsa null. */
    B.istekHazirla = function (uyar) {
      if (C.sonuc || D.mod === 'ezber') return null;
      const cevaplar = cevaplariTopla();
      if (!cevaplar.some(function (x) { return String(x).trim(); })) {
        if (uyar) bildir(m.tur === 'test' ? 'Önce bir şık seçin.' : D.mod === 'surukle' ? 'Önce parçaları boşluklara yerleştirin.' : 'Önce boşlukları doldurun.', 'hata');
        return null;
      }
      // Testin puanı moddan etkilenmez (sunucu da "test" sayar)
      const istek = { id: m.id, mod: m.tur === 'test' ? 'yazma' : D.mod, cevaplar: cevaplar, ipuclari: Object.keys(C.ipucu).map(Number), sure: Math.round((Date.now() - C.baslangic) / 1000) };
      C.sonuc = Object.assign(yerelDegerlendir(cevaplar), { bekliyor: true, istek: istek });
      yeniden();
      return istek;
    };
    B.gonder = function () {
      const sonuc = C.sonuc;
      if (!sonuc || !sonuc.istek) return;
      sonuc.bekliyor = true; sonuc.hata = null;
      yeniden();
      D.ozetCiz();
      const oncekiPuan = (S.veri.profil || {}).toplam || 0;
      api('kontrol', sonuc.istek).then(function (j) {
        if (!j.id) j.id = m.id;
        profilGuncelle(j, oncekiPuan);
        B.sonucUygula(sonuc, j);
        if (D.etkin()) {
          D.ozetCiz();
          if (j.tam) konfeti();
        }
      }, function (e) {
        B.hataUygula(sonuc, e.message);
        if (D.etkin()) D.ozetCiz();
      });
    };
    B.sonucUygula = function (sonuc, j) {
      Object.assign(sonuc, j, { bekliyor: false, hata: null });
      if (j.kaydedildi !== false) D.kazanilan += Number(j.kazanilan) || 0;
      if (C.sonuc === sonuc && D.etkin()) yeniden();
    };
    B.hataUygula = function (sonuc, mesaj) {
      if (!sonuc) return;
      sonuc.bekliyor = false;
      sonuc.hata = mesaj || 'Bir hata oluştu.';
      if (C.sonuc === sonuc && D.etkin()) yeniden();
    };
    function kontrolEt() {
      if (C.sonuc) return false;
      if (!B.istekHazirla(true)) return false;
      B.gonder();
      return true;
    }

    B.yanlislariTekrarla = function () {
      const s = C.sonuc;
      if (!s) return;
      s.sonuclar.forEach(function (ok, i) {
        if (ok) C.kilit[i] = true;
        else if (D.mod === 'surukle' && m.tur !== 'test') C.yerlesim[i] = null;
        else C.girdiler[i] = '';
      });
      C.sonuc = null;
      C.dogrulariGoster = false;
      C.baslangic = Date.now();
      if (D.mod === 'surukle' && m.tur !== 'test') C.aktif = sonrakiBos(0);
      yeniden();
      const ilk = govde.querySelector('.ezb-bosluk-girdi:not([readonly]), .ezb-sik:not([disabled])');
      if (ilk) ilk.focus({ preventScroll: true });
    };

    // ---------- sürükleme olayları
    govde.addEventListener('pointerdown', function (e) {
      if (D.mod !== 'surukle' || C.sonuc) return;
      const p = e.target.closest('.ezb-parca');
      if (!p || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const pid = Number(p.dataset.p);
      const yer = parcaYeri(pid);
      if (yer >= 0 && C.kilit[yer]) return;
      e.preventDefault();
      const d = { x: e.clientX, y: e.clientY, surukle: false, hayalet: null, hedef: null };
      const kutu = p.getBoundingClientRect();
      const ofX = e.clientX - kutu.left, ofY = e.clientY - kutu.top;
      function yuvaBul(alt) {
        const y = alt && alt.closest('.ezb-yuva');
        return y && govde.contains(y) ? y : null; // yalnızca bu içeriğin boşlukları
      }
      function hareket(ev) {
        if (!d.surukle) {
          if (Math.abs(ev.clientX - d.x) + Math.abs(ev.clientY - d.y) < 7) return;
          d.surukle = true;
          d.hayalet = p.cloneNode(true);
          d.hayalet.classList.add('ezb-hayalet');
          d.hayalet.style.width = kutu.width + 'px';
          document.body.appendChild(d.hayalet);
          p.classList.add('surukleniyor');
        }
        ev.preventDefault();
        d.hayalet.style.transform = 'translate(' + (ev.clientX - ofX) + 'px,' + (ev.clientY - ofY) + 'px)';
        const yuva = yuvaBul(document.elementFromPoint(ev.clientX, ev.clientY));
        if (d.hedef && d.hedef !== yuva) d.hedef.classList.remove('uzerinde');
        if (yuva && !C.kilit[yuva.dataset.i]) { yuva.classList.add('uzerinde'); d.hedef = yuva; } else d.hedef = null;
        if (ev.clientY < 70) window.scrollBy(0, -12);
        else if (ev.clientY > window.innerHeight - 70) window.scrollBy(0, 12);
      }
      function birak(ev) {
        document.removeEventListener('pointermove', hareket);
        document.removeEventListener('pointerup', birak);
        document.removeEventListener('pointercancel', birak);
        sonrakiTiklamayiYut(ev.clientX, ev.clientY);
        if (!d.surukle) { parcayaDokun(pid); return; }
        d.hayalet.remove();
        p.classList.remove('surukleniyor');
        const alt = ev.type === 'pointercancel' ? null : document.elementFromPoint(ev.clientX, ev.clientY);
        const yuva = yuvaBul(alt);
        if (yuva) yerlestir(pid, Number(yuva.dataset.i));
        else if (alt && alt.closest('.ezb-havuz') && govde.contains(alt)) gerial(pid);
        yeniden();
      }
      document.addEventListener('pointermove', hareket, { passive: false });
      document.addEventListener('pointerup', birak);
      document.addEventListener('pointercancel', birak);
    });
    /**
     * Dokunup bırakınca parça hemen yerleşir ve içerik yeniden çizilir. Tarayıcının hemen ardından
     * aynı noktaya gönderdiği "click", o an oraya kayan düğmeye (ör. Karıştır) gider; yalnızca onu yut.
     * Başka yere yapılan tıklamalar ve klavyeyle basmalar (detail 0) etkilenmez.
     */
    function sonrakiTiklamayiYut(x, y) {
      let zaman = null;
      function yut(e) {
        if (e.detail === 0 || Math.abs(e.clientX - x) > 12 || Math.abs(e.clientY - y) > 12) return;
        e.stopPropagation(); e.preventDefault(); kaldir();
      }
      function kaldir() { window.removeEventListener('click', yut, true); clearTimeout(zaman); }
      window.addEventListener('click', yut, true);
      zaman = setTimeout(kaldir, 400);
    }
    function parcayaDokun(pid) {
      const yer = parcaYeri(pid);
      if (yer >= 0) gerial(pid);
      else {
        let hedef = C.aktif;
        if (hedef === null || hedef < 0 || C.kilit[hedef] || C.yerlesim[hedef] !== null) hedef = sonrakiBos(0);
        if (hedef < 0) { bildir('Tüm boşluklar dolu. Değiştirmek için bir parçayı geri alın ya da sürükleyin.'); return; }
        yerlestir(pid, hedef);
      }
      yeniden();
    }
    govde.addEventListener('click', function (e) {
      if (D.mod !== 'surukle' || C.sonuc) return;
      const p = e.target.closest('.ezb-parca');
      if (p) {
        if (e.detail === 0) { C.parcaSecimiOdak = parcaYeri(Number(p.dataset.p)) < 0; parcayaDokun(Number(p.dataset.p)); } // klavye ile
        return;
      }
      const yuva = e.target.closest('.ezb-yuva');
      if (yuva && !C.kilit[yuva.dataset.i]) { C.aktif = Number(yuva.dataset.i); yeniden(); }
    });
    govde.addEventListener('keydown', function (e) {
      const yuva = e.target.classList && e.target.classList.contains('ezb-yuva') ? e.target : null;
      if (yuva && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        C.aktif = Number(yuva.dataset.i);
        C.parcaSecimiOdak = true;
        yeniden();
      }
    });

    return B;
  }

  // ------------------------------------------------------------------ profil
  function profilEkrani(icerik) {
    const p = (S.veri && S.veri.profil) || {};
    const sv = seviye(p.toplam || 0);
    const ad = S.oturum.ad || S.oturum.kullanici;
    const harfler = ad.split(/\s+/).map(function (x) { return x.charAt(0); }).join('').slice(0, 2).toLocaleUpperCase('tr-TR');
    const cevapSay = (p.dogru || 0) + (p.yanlis || 0);
    const siraEl = h('span', null, '…');
    icerik.appendChild(h('div', { class: 'ezb-kart', style: { marginBottom: '18px' } },
      h('div', { class: 'ezb-profil-ust' },
        h('div', { class: 'ezb-avatar', 'aria-hidden': 'true' }, harfler),
        h('div', { style: { flex: '1', minWidth: '200px' } },
          h('h1', { class: 'ezb-baslik' }, ad),
          h('div', { class: 'ezb-seviye' }, sv.ikon + ' Seviye ' + sv.no + ' · ' + sv.ad),
          h('div', { class: 'ezb-cubuk', style: { maxWidth: '420px' } }, h('span', { style: { width: sv.yuzde + '%' } })),
          h('div', { class: 'ezb-soluk ezb-kucuk', style: { marginTop: '4px' } }, sv.sonraki ? sv.sonraki + ' seviyesine ' + sayi(sv.kalan) + ' puan kaldı' : 'En üst seviyedesiniz! 👑')),
        h('div', { style: { textAlign: 'right' } }, h('div', { class: 'ezb-kutu-ust' }, 'Sıralama'), h('div', { class: 'ezb-kutu-deger' }, siraEl)))));
    icerik.appendChild(h('div', { class: 'ezb-istatistik' },
      kutu('⭐', 'Toplam Puan', sayi(p.toplam)),
      kutu('🔥', 'Seri / En İyi', (p.seri || 0) + ' / ' + (p.enIyiSeri || 0)),
      kutu('✅', 'Çözüm', sayi(p.cozum)),
      kutu('🎯', 'Başarı', cevapSay ? '%' + Math.round((p.dogru || 0) * 100 / cevapSay) : '—')));
    const gecmis = h('div', null, yukleniyor('Geçmiş yükleniyor…'));
    icerik.appendChild(h('div', { class: 'ezb-kart' }, h('h2', { class: 'ezb-h2' }, '🕒 Son Çalışmalarım'), gecmis));
    api('profil').then(function (j) {
      siraEl.textContent = j.sira ? j.sira + '. / ' + j.kisiSayisi : '—';
      gecmis.textContent = '';
      if (!j.gecmis.length) { gecmis.appendChild(h('div', { class: 'ezb-bos-durum' }, 'Henüz çalışma yok. Bir günü açıp ilk içeriğinizi çözün! 🚀')); return; }
      gecmis.appendChild(tablo(['Çözüm Zamanı', 'İçerik', 'Mod', 'Sonuç', 'Puan', 'Süre'], j.gecmis.map(function (g) {
        return [tarihYaz(g.tarih), { kaydir: kisalt(g.baslik, 90) }, g.mod, g.dogru + '/' + g.toplam + ' (%' + g.yuzde + ')', '+' + g.kazanilan + (g.carpan ? ' ' + g.carpan : ''), sureYaz(g.sure)];
      })));
    }).catch(function (e) { gecmis.textContent = ''; gecmis.appendChild(h('div', { class: 'ezb-uyari-yazi' }, e.message)); });
  }

  function kutu(ikon, baslik, deger, alt) {
    return h('div', { class: 'ezb-kutu' }, h('span', { class: 'ezb-kutu-ikon' }, ikon), h('div', { class: 'ezb-kutu-ust' }, baslik),
      h('div', { class: 'ezb-kutu-deger' }, deger), alt ? h('div', { class: 'ezb-kutu-alt' }, alt) : null);
  }

  function tablo(basliklar, satirlar, satirSinifi) {
    return h('div', { class: 'ezb-tablo-sarmal' }, h('table', { class: 'ezb-tablo' },
      h('thead', null, h('tr', null, basliklar.map(function (b) { return h('th', { scope: 'col' }, b); }))),
      h('tbody', null, satirlar.map(function (s, i) {
        return h('tr', { class: satirSinifi ? satirSinifi(i) : null }, s.map(function (x) {
          if (x && typeof x === 'object' && !x.nodeType && 'kaydir' in x) return h('td', { class: 'kaydir' }, x.kaydir);
          return h('td', null, x);
        }));
      }))));
  }

  // ------------------------------------------------------------------ liderlik
  function liderlikEkrani(icerik) {
    icerik.appendChild(h('h1', { class: 'ezb-baslik' }, '🏆 Liderlik Tablosu'));
    icerik.appendChild(h('p', { class: 'ezb-alt-baslik' }, 'Art arda tam doğru çözümler puanı katlar (en fazla ×' + ayarlar().seriEnFazla + ').'));
    const alan = h('div', null, yukleniyor());
    icerik.appendChild(alan);
    api('liderlik').then(function (j) {
      alan.textContent = '';
      if (!j.liste.length) { alan.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('div', { class: 'ezb-buyuk-ikon' }, '🏁'), 'Henüz puan alan yok. İlk sen ol!')); return; }
      const ilk3 = j.liste.slice(0, 3);
      const sira = [ilk3[1], ilk3[0], ilk3[2]];
      alan.appendChild(h('div', { class: 'ezb-kursu' }, sira.map(function (x, i) {
        if (!x) return h('div');
        const no = [2, 1, 3][i];
        return h('div', { class: 'ezb-kursu-kisi ezb-kursu-' + no },
          h('div', { class: 'ezb-madalya' }, ['🥇', '🥈', '🥉'][no - 1]),
          h('div', { class: 'ezb-kursu-ad' }, x.ad + (x.ben ? ' (sen)' : '')),
          h('div', { class: 'ezb-kursu-blok' }, h('b', null, sayi(x.toplam)), 'puan'));
      })));
      alan.appendChild(tablo(['Sıra', 'Ad', 'Puan', 'Seviye', 'Çözüm', 'Başarı', 'En İyi Seri', 'Son Etkinlik'], j.liste.map(function (x) {
        const sv = seviye(x.toplam);
        return [x.sira + '.', x.ad + (x.ben ? ' (sen)' : ''), sayi(x.toplam), sv.ikon + ' ' + sv.ad, sayi(x.cozum), '%' + x.basari, '🔥 ' + x.enIyiSeri, onceYaz(x.son)];
      }), function (i) { return j.liste[i].ben ? 'ben' : null; }));
    }).catch(function (e) { alan.textContent = ''; alan.appendChild(h('div', { class: 'ezb-kart ezb-uyari-yazi' }, e.message)); });
  }

  // ------------------------------------------------------------------ yönetim
  function bosTaslak(tur) {
    tur = tur || 'bosluk';
    return {
      tur: tur, adim: 1, id: null, tarih: bugun(), gunBasligi: '', bolum: VARSAYILAN_BOLUM[tur === 'toplu' ? 'soru' : tur],
      gunBasligiElle: false, bolumElle: false, puan: 5, metin: '', isaretliMetin: '', konumlar: [], cevap: '',
      siklar: ['', '', '', ''], dogru: -1, toplu: '', topluTest: '', topluTur: 'soru'
    };
  }
  /** Taslağın E-Tabloya yazılacak türü: toplu eklemede seçilen tür (soru ya da test). */
  function taslakTuru(E) { return E.tur === 'toplu' ? (E.topluTur === 'test' ? 'test' : 'soru') : E.tur; }
  /** Code.gs'deki kullanilabilirMi_ ile aynı: katılımcıya gösterilir mi? */
  function icerikKullanilir(m) {
    if (m.tur === 'test') return !!(m.siklar && m.siklar.length >= 2 && m.dogruSik >= 0);
    return m.tur === 'bosluk' ? m.konumlar.length > 0 : !!m.cevap;
  }
  function taslak() {
    if (!S.E) {
      const k = depoOku('ezb_taslak');
      S.E = k && typeof k === 'object' ? Object.assign(bosTaslak(k.tur), k) : bosTaslak();
      if (S.E.tarih === undefined || S.E.tarih === null) S.E.tarih = bugun();
    }
    return S.E;
  }
  function taslakKaydet() { depoYaz('ezb_taslak', S.E); }

  function yonetimYukle() {
    const oturum = S.oturum;
    return api('yonetimVeri').then(function (j) { if (oturum && S.oturum === oturum) S.yonetim = j; return j; });
  }
  function tumIcerik() { return (S.yonetim && S.yonetim.metinler) || (S.veri && S.veri.metinler) || []; }
  /** Taslaktaki tarihe ait (E-Tabloda zaten olan) içerikler. */
  function gunIcerikleri(tarih) {
    const k = tarihNormal(tarih);
    return tumIcerik().filter(function (m) { return tarihliMi(k) ? m.gun === k : k ? (m.gunYazi === k && !tarihliMi(m.gun)) : !m.gun; });
  }
  /** Aynı gündeki aynı türden içeriklerin bölümü, yoksa varsayılan bölüm. */
  function bolumOner(ogeler, tur) {
    const t = tur === 'toplu' ? 'soru' : tur;
    const ayni = ogeler.filter(function (m) { return m.tur === t; });
    return ayni.length ? ayni[ayni.length - 1].bolum : VARSAYILAN_BOLUM[t];
  }

  function yonetimEkrani(icerik, sekme) {
    if (sekme) S.yonetimSekme = sekme;
    sekme = S.yonetimSekme;
    const y = S.yonetim;
    const metinSay = y ? y.metinler.length : (S.veri ? S.veri.metinler.length : 0);
    function ozetKutulari() {
      const y2 = S.yonetim;
      const liste = y2 ? y2.metinler : (S.veri ? S.veri.metinler : []);
      return h('div', { class: 'ezb-istatistik' },
        kutu('📅', 'Gün', sayi(gunleriGrupla(liste).length)),
        kutu('📚', 'İçerik', sayi(liste.length)),
        kutu('👥', 'Katılımcı', y2 ? sayi(y2.kullaniciSayisi) : '…'),
        kutu('🕒', 'Bugün', y2 ? sayi(y2.kayitlar.filter(function (k) { return new Date(k.tarih).toDateString() === new Date().toDateString(); }).length) + ' çözüm' : '…'));
    }
    let ozet = ozetKutulari();
    icerik.appendChild(h('div', { class: 'ezb-calis-ust' },
      h('div', null, h('h1', { class: 'ezb-baslik' }, '⚙️ Yönetim Paneli'), h('p', { class: 'ezb-alt-baslik', style: { marginBottom: '0' } }, 'Tarihi ya da serbest set adını seçin, içeriği ekleyin; kaydettiğinizde E-Tabloya yazılır ve o günün (ya da setin) sayfasında görünür.')),
      h('button', {
        class: 'ezb-dugme kucuk', type: 'button', onclick: function () {
          const b = this, oturum = S.oturum; mesgul(b, true, 'Yenileniyor');
          Promise.all([yonetimYukle(), veriYenile()]).then(function () { if (S.oturum === oturum) ciz(); }, function (e) { mesgul(b, false); bildir(e.message, 'hata'); });
        }
      }, '🔄 Yenile')));
    icerik.appendChild(ozet);
    const sekmeler = [['yeni', taslak().id ? '✏️ Düzenle' : '➕ Yeni Ekle'], ['metinler', '📅 Günler ve İçerikler (' + metinSay + ')'], ['kayitlar', '🕒 Son Kayıtlar'], ['puanlar', '🏆 Puanlar']];
    icerik.appendChild(h('div', { class: 'ezb-sekmeler', role: 'tablist', style: { marginBottom: '16px' } }, sekmeler.map(function (s) {
      return h('button', { type: 'button', role: 'tab', class: sekme === s[0] ? 'secili' : '', 'aria-selected': String(sekme === s[0]), onclick: function () { git('yonetim/' + s[0]); } }, s[1]);
    })));
    const alan = h('div');
    icerik.appendChild(alan);
    if (sekme === 'yeni') {
      editor(alan);
      if (!y) yonetimYukle().then(function () { if (document.body.contains(ozet)) { const yeni = ozetKutulari(); ozet.replaceWith(yeni); ozet = yeni; } }, function () {});
      return;
    }
    if (!y) {
      alan.appendChild(yukleniyor());
      yonetimYukle().then(function () { if (etkinEkran() === 'yonetim') ciz(); }, function (e) { alan.textContent = ''; alan.appendChild(h('div', { class: 'ezb-kart ezb-uyari-yazi' }, e.message)); });
      return;
    }
    if (sekme === 'metinler') yonetimMetinler(alan);
    else if (sekme === 'kayitlar') yonetimKayitlar(alan);
    else yonetimPuanlar(alan);
  }

  function icerikOzeti(m) {
    if (m.tur === 'soru') return m.metin + ' → ' + (m.cevap || '—');
    if (m.tur === 'test') return m.metin + ' → ' + (m.dogruSik >= 0 ? sikYazisi(m, m.dogruSik) : '—') + ' (' + (m.siklar || []).length + ' şık)';
    return m.metin;
  }

  function yonetimMetinler(alan) {
    const y = S.yonetim;
    let q = '';
    const liste = h('div', { class: 'ezb-yonetim-gunler' });
    alan.appendChild(h('div', { class: 'ezb-araclar' },
      h('div', { class: 'ezb-arama' }, h('input', { class: 'ezb-girdi', type: 'search', placeholder: 'Tarih, başlık ya da metin ara…', 'aria-label': 'İçerik ara', oninput: function () { q = aramaSade(this.value); ciz2(); } })),
      h('button', { class: 'ezb-dugme ana', type: 'button', onclick: function () { S.E = bosTaslak(); taslakKaydet(); git('yonetim/yeni'); } }, '➕ Yeni Ekle')));
    alan.appendChild(liste);
    function ciz2() {
      liste.textContent = '';
      let say = 0;
      gunleriGrupla(y.metinler).forEach(function (g) {
        const gunEsler = !q || aramaSade([gunBaslik(g), gunAdi(g), g.yazi, g.anahtar.split('-').reverse().join('.')].join(' ')).indexOf(q) >= 0;
        const bolumler = g.bolumler.map(function (b) {
          return { b: b, ogeler: b.ogeler.filter(function (m) { return gunEsler || aramaSade(b.ham + ' ' + m.metin + ' ' + (m.cevap || '')).indexOf(q) >= 0; }) };
        }).filter(function (x) { return x.ogeler.length; });
        if (!bolumler.length) return;
        say++;
        const kullanilir = g.ogeler.some(icerikKullanilir);
        liste.appendChild(h('div', { class: 'ezb-kart ezb-yonetim-gun', 'data-gun': g.anahtar },
          h('div', { class: 'ezb-yonetim-gun-ust' },
            takvimEl(g),
            h('div', { class: 'ezb-liste-orta' },
              h('h3', { class: 'ezb-tek-satir' }, gunBaslik(g)),
              h('div', { class: 'ezb-soluk ezb-kucuk' }, (g.baslik ? gunAdi(g) + ' · ' : '') + g.ogeler.length + ' içerik · ' + g.bolumler.length + ' bölüm')),
            h('div', { class: 'ezb-satir' },
              kullanilir ? h('a', { class: 'ezb-dugme kucuk', href: gunYolu(g), title: 'Günü katılımcı gibi aç' }, '▶ Aç') : null,
              h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: function () { buGuneEkle(g); } }, '➕ Bu güne ekle'))),
          bolumler.map(function (x) {
            return h('div', { class: 'ezb-yonetim-bolum' },
              h('div', { class: 'ezb-yonetim-bolum-ad' }, x.b.sira + '. ' + x.b.ad),
              x.ogeler.map(icerikSatiri));
          })));
      });
      if (!say) liste.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, y.metinler.length ? 'Sonuç yok.' : 'Henüz içerik yok. "Yeni Ekle" ile başlayın.'));
    }
    function icerikSatiri(m) {
      const kullanilir = icerikKullanilir(m);
      return h('div', { class: 'ezb-liste-satiri' },
        h('div', { class: 'ezb-liste-orta' },
          h('div', { class: 'ezb-satir ezb-kucuk' },
            h('span', { class: 'ezb-etiket ' + m.tur }, TUR[m.tur].ikon + ' ' + (m.tur === 'bosluk' ? m.konumlar.length + ' boşluk' : m.tur === 'test' ? 'Test · ' + (m.siklar || []).length + ' şık' : TUR[m.tur].kisa)),
            h('span', { class: 'ezb-soluk' }, '⭐ ' + sayi(m.puan) + (m.tur === 'bosluk' ? ' / boşluk' : '')),
            h('span', { class: 'ezb-soluk' }, 'Satır ' + m.satir)),
          h('div', { class: 'ezb-tek-satir', style: { marginTop: '4px' } }, kisalt(icerikOzeti(m), 160)),
          (m.uyarilar || []).map(function (u) { return h('div', { class: 'ezb-uyari-yazi' }, '⚠️ ' + u); })),
        h('div', { class: 'ezb-satir' },
          kullanilir ? h('a', { class: 'ezb-dugme kucuk', href: gunYolu(m.gun || 'tarihsiz', m.id), title: 'Katılımcı gibi dene', 'aria-label': 'Dene' }, '▶') : null,
          h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: function () { duzenle(m); } }, '✏️ Düzenle'),
          h('button', {
            class: 'ezb-dugme kucuk tehlike', type: 'button', 'aria-label': 'Sil', onclick: function () {
              const b = this;
              onayla('Silinsin mi?', '"' + kisalt(m.metin, 70) + '" E-Tablodan (satır ' + m.satir + ') silinecek. Bu geri alınamaz.', '🗑️ Sil', true).then(function (ok) {
                if (!ok) return;
                mesgul(b, true, '');
                const oturum = S.oturum;
                api('metinSil', { id: m.id }).then(function () {
                  bildir('Silindi.', 'basari');
                  return Promise.all([yonetimYukle(), veriYenile()]);
                }).then(function () { if (S.oturum === oturum) ciz(); }, function (e) { mesgul(b, false); bildir(e.message, 'hata'); });
              });
            }
          }, '🗑️')));
    }
    ciz2();
  }

  function buGuneEkle(g) {
    S.E = bosTaslak();
    S.E.tarih = g.tarihli ? g.anahtar : g.anahtar === 'tarihsiz' ? '' : g.yazi;
    S.E.serbest = !g.tarihli;
    S.E.gunBasligi = g.baslik;
    S.E.bolum = bolumOner(g.ogeler, 'bosluk');
    taslakKaydet();
    git('yonetim/yeni');
  }

  function duzenle(m) {
    S.E = bosTaslak(m.tur);
    Object.assign(S.E, {
      id: m.id, tarih: tarihliMi(m.gun) ? m.gun : (m.gunYazi || ''), serbest: !tarihliMi(m.gun), gunBasligi: m.gunBasligi || '', bolum: m.bolum,
      gunBasligiElle: true, bolumElle: true, puan: m.puan, metin: m.metin
    });
    if (m.tur === 'bosluk') { S.E.konumlar = m.konumlar.map(function (k) { return k.slice(); }); S.E.isaretliMetin = m.metin; S.E.adim = 2; }
    else if (m.tur === 'test') { S.E.siklar = (m.siklar || []).slice(); while (S.E.siklar.length < 2) S.E.siklar.push(''); S.E.dogru = m.dogruSik; }
    else S.E.cevap = (m.kabul && m.kabul.length ? m.kabul : [m.cevap]).join(' | ');
    taslakKaydet();
    git('yonetim/yeni');
  }

  function yonetimKayitlar(alan) {
    const k = S.yonetim.kayitlar;
    if (!k.length) { alan.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, 'Henüz kayıt yok. Katılımcılar çözdükçe burada (ve E-Tablodaki "Kayıtlar" sayfasında) görünür.')); return; }
    alan.appendChild(tablo(['Çözüm Zamanı', 'Kişi', 'İçerik', 'Mod', 'Sonuç', 'Puan', 'Süre'], k.map(function (x) {
      return [tarihYaz(x.tarih), x.ad || x.kullanici, { kaydir: kisalt(x.baslik, 80) }, x.mod, x.dogru + '/' + x.toplam + ' (%' + x.yuzde + ')', '+' + x.kazanilan + ' ' + x.carpan, sureYaz(x.sure)];
    })));
  }

  function yonetimPuanlar(alan) {
    const p = S.yonetim.puanlar;
    if (!p.length) { alan.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, 'Henüz puan alan katılımcı yok.')); return; }
    alan.appendChild(tablo(['Sıra', 'Ad', 'Kullanıcı', 'Puan', 'Çözüm', 'Doğru', 'Yanlış', 'Başarı', 'Seri', 'En İyi', 'Son Etkinlik'], p.map(function (x) {
      return [x.sira + '.', x.ad || '—', x.kullanici, sayi(x.toplam), x.cozum, x.dogru, x.yanlis, '%' + x.basari, x.seri, x.enIyiSeri, tarihYaz(x.son)];
    })));
  }

  // ---------- içerik ekleme / düzenleme
  function editor(alan) {
    const E = taslak();
    const tur = h('div', { class: 'ezb-sekmeler', role: 'tablist', 'aria-label': 'Tür', style: { marginBottom: '16px' } },
      [['bosluk', '✏️ Boşluk Doldurma'], ['test', '🔘 Test'], ['soru', '❓ Soru-Cevap'], ['toplu', '📋 Toplu Ekle']].map(function (t) {
        return h('button', {
          type: 'button', role: 'tab', class: E.tur === t[0] ? 'secili' : '', 'aria-selected': String(E.tur === t[0]),
          disabled: E.id && E.tur !== t[0] ? true : null,
          onclick: function () {
            E.tur = t[0];
            if (!E.bolumElle) E.bolum = bolumOner(gunIcerikleri(E.tarih), taslakTuru(E));
            taslakKaydet(); ciz();
          }
        }, t[1]);
      }));
    const kart = h('div', { class: 'ezb-kart' });
    if (E.id) {
      kart.appendChild(h('div', { class: 'ezb-bilgi-kutusu', style: { marginTop: '0', marginBottom: '14px' } },
        '✏️ Var olan içeriği düzenliyorsunuz (', tarihGoster(E.tarih), ' · ', bolumCoz(E.bolum).ad, '). ',
        h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: function () { S.E = bosTaslak(); taslakKaydet(); ciz(); } }, 'Vazgeç, yeni ekle')));
    }
    kart.appendChild(tur);
    alan.appendChild(kart);
    if (E.tur === 'soru') soruEditoru(kart, E);
    else if (E.tur === 'test') testEditoru(kart, E);
    else if (E.tur === 'toplu') topluEditoru(kart, E);
    else boslukEditoru(kart, E);
  }

  function alanYap(etiket, girdi, ipucu) {
    const id = 'ezb-a-' + Math.random().toString(36).slice(2, 8);
    girdi.id = id;
    return h('div', { class: 'ezb-alan' }, h('label', { for: id }, etiket), girdi, ipucu ? h('div', { class: 'ezb-ipucu-yazi' }, ipucu) : null);
  }

  /** Taslak takvim gününe mi, serbest bir sete mi yazılacak? */
  function serbestMi(E) {
    if (E.serbest === true || E.serbest === false) return E.serbest;
    return !!E.tarih && !tarihliMi(tarihNormal(E.tarih));
  }
  /** Kaydetmeden önce: A sütunu boş kalmamalı (boş A, E-Tabloda üstteki satırın tarihini alır). */
  function ortakGecerli(E) {
    if (tarihNormal(E.tarih)) return true;
    bildir(serbestMi(E) ? 'Set adını yazın (ör. Genel Kültür).' : 'Tarihi seçin.', 'hata');
    const x = document.querySelector('[data-alan=tarih]');
    if (x) x.focus();
    return false;
  }
  function setAdlari() {
    const ad = {};
    tumIcerik().forEach(function (m) { if (m.gun && !tarihliMi(m.gun) && m.gunYazi) ad[m.gunYazi] = 1; });
    return Object.keys(ad);
  }

  /** Tarih ya da set adı (A), günün başlığı (B), bölüm başlığı (C) ve puan (F) alanları. */
  function ortakAlanlar(E, puanEtiketi) {
    const dl = 'ezb-bolumler-' + Math.random().toString(36).slice(2, 8);
    const setDl = dl + '-set';
    const serbest = serbestMi(E);
    const tarihG = h('input', serbest
      ? { class: 'ezb-girdi', type: 'text', maxlength: '80', list: setDl, placeholder: 'ör. Genel Kültür', value: E.tarih, 'data-alan': 'tarih', oninput: degisti }
      : { class: 'ezb-girdi', type: 'date', value: tarihNormal(E.tarih), 'data-alan': 'tarih', onchange: degisti, oninput: degisti });
    const gunG = h('input', {
      class: 'ezb-girdi', maxlength: '300', placeholder: 'ör. Pazartesi tekrarı', value: E.gunBasligi, 'data-alan': 'gunBasligi',
      oninput: function () { E.gunBasligi = this.value; E.gunBasligiElle = true; taslakKaydet(); }
    });
    const bolumG = h('input', {
      class: 'ezb-girdi', maxlength: '300', list: dl, placeholder: VARSAYILAN_BOLUM[taslakTuru(E)], value: E.bolum, 'data-alan': 'bolum',
      oninput: function () { E.bolum = this.value; E.bolumElle = true; taslakKaydet(); }
    });
    const liste = h('datalist', { id: dl });
    const setListe = h('datalist', { id: setDl }, setAdlari().map(function (x) { return h('option', { value: x }); }));
    const bilgi = h('div', { class: 'ezb-ipucu-yazi' });
    function degisti() {
      if (E.tarih === this.value) return;
      E.tarih = this.value;
      const og = gunIcerikleri(E.tarih);
      if (!E.gunBasligiElle) { E.gunBasligi = (og.filter(function (m) { return m.gunBasligi; })[0] || {}).gunBasligi || ''; gunG.value = E.gunBasligi; }
      if (!E.bolumElle) { E.bolum = bolumOner(og, taslakTuru(E)); bolumG.value = E.bolum; }
      taslakKaydet();
      bilgiCiz();
    }
    function bilgiCiz() {
      const og = tarihNormal(E.tarih) ? gunIcerikleri(E.tarih) : [];
      const gruplar = og.length ? gunleriGrupla(og)[0].bolumler : [];
      liste.textContent = '';
      const secenek = {};
      gruplar.map(function (b) { return b.ham; }).concat([VARSAYILAN_BOLUM.bosluk, VARSAYILAN_BOLUM.test, VARSAYILAN_BOLUM.soru]).forEach(function (x) {
        if (x && !secenek[x]) { secenek[x] = 1; liste.appendChild(h('option', { value: x })); }
      });
      const ad = serbest ? 'set' : 'gün';
      bilgi.textContent = !tarihNormal(E.tarih) ? (serbest ? '🎯 Set adını yazın; aynı adı yazdığınız içerikler aynı sette toplanır.' : '📅 Tarihi seçin.')
        : og.length
          ? (serbest ? '📁 Bu sette ' : '📅 Bu günde ') + og.length + ' içerik var: ' + gruplar.map(function (b) { return b.sira + '. ' + b.ad + ' (' + b.ogeler.length + ')'; }).join(', ')
          : (serbest ? '📁 Yeni bir set oluşturuyorsunuz.' : '📅 Bu ' + ad + 'e ilk içeriği ekliyorsunuz.');
    }
    bilgiCiz();
    const mod = h('div', { class: 'ezb-sekmeler kucuk', role: 'tablist', 'aria-label': 'Nereye eklenecek', style: { marginBottom: '12px' } },
      [[false, '📅 Takvim günü'], [true, '🎯 Serbest set']].map(function (x) {
        const s = serbest === x[0];
        return h('button', {
          type: 'button', role: 'tab', class: s ? 'secili' : '', 'aria-selected': String(s), 'data-yer': x[0] ? 'serbest' : 'takvim',
          title: x[0] ? 'Takvimden bağımsız: katılımcılar "Serbest" menüsünde istediği zaman çözer' : 'Belirli bir tarihin sayfasında görünür',
          onclick: function () {
            if (s) return;
            E.serbest = x[0];
            E.tarih = x[0] ? (setAdlari().slice(-1)[0] || '') : bugun();
            const og = tarihNormal(E.tarih) ? gunIcerikleri(E.tarih) : [];
            if (!E.gunBasligiElle || x[0]) E.gunBasligi = x[0] ? '' : (og.filter(function (m) { return m.gunBasligi; })[0] || {}).gunBasligi || '';
            if (!E.bolumElle) E.bolum = bolumOner(og, taslakTuru(E));
            taslakKaydet(); ciz();
          }
        }, x[1]);
      }));
    return h('div', { class: 'ezb-ortak-alanlar' },
      mod,
      serbest
        ? alanYap('Set adı (A sütunu)', tarihG, 'Takvimden bağımsız bir çalışma seti. E-Tabloda A sütununa tarih yerine bu ad yazılır.')
        : h('div', { class: 'ezb-izgara-2 ezb-izgara-esit' },
          alanYap('Tarih (A sütunu)', tarihG),
          alanYap('Günün başlığı (B sütunu)', gunG, 'O günün sayfasında en üstte görünür; günün tüm satırlarına yazılır.')),
      h('div', { class: 'ezb-izgara-2' },
        alanYap('Bölüm başlığı (C sütunu)', bolumG, (serbest ? 'Setin' : 'Günün') + ' içindeki başlık. Baştaki sayı sırayı belirler: "1. Boşluk Doldurma", "2. Test".'),
        alanYap(puanEtiketi, h('input', { class: 'ezb-girdi', type: 'number', min: '1', max: '10000', step: '1', inputmode: 'numeric', value: E.puan, 'data-alan': 'puan', oninput: function () { E.puan = Number(this.value) || 0; taslakKaydet(); ozetGuncelle(); } }))),
      liste, setListe, bilgi);
  }
  let ozetGuncelle = function () {};

  function konumYazisi(E) {
    return h('p', null, '📅 ', h('b', null, tarihGoster(E.tarih)), E.gunBasligi ? ' — ' + E.gunBasligi : '', ' › ', bolumCoz(E.bolum || VARSAYILAN_BOLUM[taslakTuru(E)]).ad);
  }
  function ortakVeri(E) {
    return { tarih: tarihNormal(E.tarih), gunBasligi: E.gunBasligi, bolum: E.bolum, puan: Number(E.puan) || 5 };
  }

  function kaydetSonrasi(mesaj) {
    bildir(mesaj, 'basari');
    const E = S.E;
    // Aynı güne art arda ekleme kolay olsun: tarih, günün başlığı, bölüm ve puan korunur
    S.E = Object.assign(bosTaslak(E.tur), {
      tarih: E.tarih, serbest: E.serbest, gunBasligi: E.gunBasligi, bolum: E.bolum, puan: E.puan, topluTur: E.topluTur,
      gunBasligiElle: E.gunBasligiElle, bolumElle: E.bolumElle
    });
    taslakKaydet();
    Promise.all([yonetimYukle(), veriYenile()]).then(function () {
      const yaziyor = document.activeElement && document.activeElement.closest && document.activeElement.closest('input, textarea');
      if (etkinEkran() === 'yonetim' && !yaziyor) ciz();
    }, function () {});
    ciz();
  }

  function boslukEditoru(kart, E) {
    kart.appendChild(h('div', { class: 'ezb-adimlar' },
      h('span', { class: 'ezb-adim' + (E.adim === 1 ? ' secili' : '') }, h('i', null, '1'), 'Metni yapıştır'), '→',
      h('span', { class: 'ezb-adim' + (E.adim === 2 ? ' secili' : '') }, h('i', null, '2'), 'Boşlukları işaretle'), '→',
      h('span', { class: 'ezb-adim' }, h('i', null, '3'), 'Onayla ve kaydet')));
    if (E.adim !== 2) {
      const metin = h('textarea', { class: 'ezb-metin-kutu', placeholder: 'Ezberlenecek metni buraya yapıştırın…', value: E.metin, oninput: function () { E.metin = this.value; taslakKaydet(); } });
      kart.appendChild(ortakAlanlar(E, 'Boşluk başına puan (F sütunu)'));
      kart.appendChild(alanYap('Metin (D sütunu)', metin, 'Bir sonraki adımda boşluk olacak kelimeleri (ya da kelimenin bir kısmını, harf harf) işaretleyeceksiniz.'));
      kart.appendChild(h('div', { class: 'ezb-eylemler' }, h('span', { class: 'ezb-bosluk-esnek' }),
        h('button', {
          class: 'ezb-dugme ana', type: 'button', onclick: function () {
            E.metin = E.metin.replace(/\r\n?/g, '\n');
            if (!E.metin.trim()) { bildir('Önce metni yapıştırın.', 'hata'); metin.focus(); return; }
            if (E.isaretliMetin !== E.metin && E.konumlar.length) {
              const eski = E.konumlar.map(function (k) { return E.isaretliMetin.slice(k[0], k[1]); });
              const yeni = konumlariAra(E.metin, eski);
              if (yeni.length < eski.length) bildir((eski.length - yeni.length) + ' boşluk yeni metinde bulunamadı; kontrol edin.');
              E.konumlar = yeni;
            }
            E.isaretliMetin = E.metin;
            E.adim = 2; taslakKaydet(); ciz();
          }
        }, 'İşaretlemeye Geç →')));
      return;
    }

    // 2. adım: işaretleme — her harf ayrı seçilebilir (ör. "helikopterler" içinden yalnızca "helikopter")
    let onizleme = false;
    let secili = -1; // ince ayarı yapılan boşluk
    let harfler = []; // metindeki sıra → o harfin <span>'i
    const isaretAlani = h('div', { class: 'ezb-isaret-alani', 'aria-label': 'İşaretleme alanı: kelimeye dokunun ya da basılı tutup harf harf seçin' });
    const inceAyar = h('div', { class: 'ezb-ince-ayar', role: 'toolbar', 'aria-label': 'Seçili boşluğu harf harf ayarla', style: { display: 'none' } });
    const liste = h('div', { class: 'ezb-bosluk-listesi', 'aria-live': 'polite' });
    const ozet = h('div', { class: 'ezb-soluk' });
    const onizlemeDugmesi = h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: function () { onizleme = !onizleme; secili = -1; this.textContent = onizleme ? '✏️ İşaretlemeye Dön' : '👁️ Katılımcı Önizlemesi'; isaretCiz(); } }, '👁️ Katılımcı Önizlemesi');
    const dokunmatik = window.matchMedia && matchMedia('(pointer: coarse)').matches;

    kart.appendChild(ortakAlanlar(E, 'Boşluk başına puan (F sütunu)'));
    kart.appendChild(h('div', { class: 'ezb-isaret-ust' },
      h('div', null, h('b', null, '🖍️ Boşluk olacak yerleri işaretleyin'),
        h('div', { class: 'ezb-soluk ezb-kucuk' }, dokunmatik
          ? 'Kelimeye dokunun: tamamı işaretlenir. Kelimenin bir kısmı için harfe basılı tutun, parmağınızı kaydırarak harf harf seçin. İşaretliye dokunursanız harf harf daraltıp genişletebilirsiniz.'
          : 'Kelimeye tıklayın: tamamı işaretlenir. Kelimenin bir kısmı için fareyle harf harf sürükleyerek seçin. İşaretliye tıklarsanız harf harf daraltıp genişletebilirsiniz.')),
      h('div', { class: 'ezb-satir' }, onizlemeDugmesi,
        h('button', { class: 'ezb-dugme kucuk tehlike', type: 'button', onclick: function () { if (!E.konumlar.length) return; onayla('Tüm işaretler kaldırılsın mı?', E.konumlar.length + ' boşluk kaldırılacak.', 'Kaldır', true).then(function (ok) { if (ok) { E.konumlar = []; secili = -1; taslakKaydet(); isaretCiz(); } }); } }, '🧽 Temizle'))));
    kart.appendChild(isaretAlani);
    kart.appendChild(inceAyar);
    kart.appendChild(liste);
    kart.appendChild(h('div', { class: 'ezb-ozet-cubugu' },
      h('button', { class: 'ezb-dugme', type: 'button', onclick: function () { E.adim = 1; taslakKaydet(); ciz(); } }, '← Metni Düzenle'),
      ozet,
      h('button', { class: 'ezb-dugme basari', type: 'button', onclick: kaydet }, '✅ Onayla ve Kaydet')));

    ozetGuncelle = function () {
      const n = E.konumlar.length, p = Number(E.puan) || 0;
      ozet.textContent = n ? n + ' boşluk · boşluk başına ' + p + ' puan · toplam ' + sayi(n * p) + ' puan' : 'Henüz boşluk işaretlenmedi';
    };

    function isaretCiz() {
      isaretAlani.textContent = '';
      harfler = [];
      const t = E.metin;
      let bas = 0;
      E.konumlar.forEach(function (k, bi) {
        if (k[0] > bas) harfEkle(isaretAlani, t, bas, k[0]);
        if (onizleme) {
          isaretAlani.appendChild(h('span', { class: 'ezb-bosluk-girdi', style: { display: 'inline-block', minWidth: Math.max(4, Math.ceil((k[1] - k[0]) * 1.1)) + 'ch' } }, ' '));
        } else {
          const isaret = h('mark', { class: 'ezb-isaret' + (bi === secili ? ' secili' : ''), 'data-b': bi, title: 'Ayarlamak için dokunun' });
          harfEkle(isaret, t, k[0], k[1]);
          isaretAlani.appendChild(isaret);
        }
        bas = k[1];
      });
      if (bas < t.length) harfEkle(isaretAlani, t, bas, t.length);
      liste.textContent = '';
      E.konumlar.forEach(function (k, bi) {
        liste.appendChild(h('span', { class: 'ezb-bosluk-cip' + (bi === secili ? ' secili' : '') },
          h('button', { type: 'button', class: 'ezb-cip-yazi', title: 'Harf harf ayarla', onclick: function () { secili = bi; isaretCiz(); } }, h('small', null, (bi + 1) + '.'), ' ' + kisalt(t.slice(k[0], k[1]), 40)),
          h('button', { type: 'button', 'aria-label': (bi + 1) + '. boşluğu kaldır', onclick: function () { E.konumlar.splice(bi, 1); secili = -1; taslakKaydet(); isaretCiz(); } }, '✕')));
      });
      inceAyarCiz();
      ozetGuncelle();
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
        parca.appendChild(sp);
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
      if (onizleme || !k) { secili = -1; inceAyar.style.display = 'none'; return; }
      inceAyar.style.display = '';
      const dugme = function (ad, yazi, etiket, f, sinif) {
        return h('button', { class: 'ezb-dugme kucuk' + (sinif ? ' ' + sinif : ''), type: 'button', 'data-ayar': ad, 'aria-label': etiket, title: etiket, onclick: f }, yazi);
      };
      inceAyar.appendChild(h('div', { class: 'ezb-ince-ayar-yazi' }, h('small', null, (secili + 1) + '. boşluk'), h('b', null, '«' + E.metin.slice(k[0], k[1]) + '»')));
      inceAyar.appendChild(h('div', { class: 'ezb-ince-ayar-grup' }, h('span', null, 'Başı'),
        dugme('bas-sol', '◀', 'Başlangıcı bir harf sola genişlet', function () { kaydir(0, -1); }),
        dugme('bas-sag', '▶', 'Başlangıcı bir harf sağa daralt', function () { kaydir(0, 1); })));
      inceAyar.appendChild(h('div', { class: 'ezb-ince-ayar-grup' }, h('span', null, 'Sonu'),
        dugme('son-sol', '◀', 'Sonu bir harf sola daralt', function () { kaydir(1, -1); }),
        dugme('son-sag', '▶', 'Sonu bir harf sağa genişlet', function () { kaydir(1, 1); })));
      inceAyar.appendChild(h('span', { class: 'ezb-bosluk-esnek' }));
      inceAyar.appendChild(dugme('kaldir', '🗑️ Kaldır', 'Bu boşluğu kaldır', function () { E.konumlar.splice(secili, 1); secili = -1; taslakKaydet(); isaretCiz(); }, 'tehlike'));
      inceAyar.appendChild(dugme('tamam', '✓ Tamam', 'Ayarı bitir', function () { secili = -1; isaretCiz(); }, 'ana'));
      if (odak) { const x = inceAyar.querySelector('[data-ayar="' + odak + '"]'); if (x) x.focus({ preventScroll: true }); }
    }
    /** uc 0: başlangıç, 1: bitiş; yon -1 sola, +1 sağa. Boşluk karakterleri atlanır, komşu boşluklara taşmaz. */
    function kaydir(uc, yon) {
      const t = E.metin, k = E.konumlar[secili];
      if (!k) return;
      const alt = secili > 0 ? E.konumlar[secili - 1][1] : 0;
      const ust = secili < E.konumlar.length - 1 ? E.konumlar[secili + 1][0] : t.length;
      const bosMu = function (i) { return /\s/.test(t.charAt(i)); };
      let s = k[0], e = k[1];
      if (uc === 0) {
        do { s += yon; } while (s >= alt && s < e && bosMu(s));
        if (s < alt || s >= e) { bildir(yon < 0 ? 'Daha sola genişletilemez.' : 'Boşlukta en az bir harf kalmalı.'); return; }
      } else {
        do { e += yon; } while (e > s && e <= ust && bosMu(e - 1));
        if (e <= s || e > ust) { bildir(yon > 0 ? 'Daha sağa genişletilemez.' : 'Boşlukta en az bir harf kalmalı.'); return; }
      }
      if (t.slice(s, e).indexOf('|') >= 0) { bildir('Boşluk "|" işareti içeremez.', 'hata'); return; }
      E.konumlar[secili] = [s, e];
      taslakKaydet();
      isaretCiz();
    }

    /** kelime: true ise dokunulan yer kelime sınırlarına genişletilir; false ise harfi harfine (yalnızca baş/son boşlukları atılır). */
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
      E.konumlar.sort(function (a, b) { return a[0] - b[0]; });
      secili = -1;
      E.konumlar.forEach(function (k, i) { if (k[0] === s) secili = i; });
      taslakKaydet();
      isaretCiz();
      return true;
    }

    // ---------- fare / dokunma: tıkla = kelime, sürükle (dokunmatikte basılı tut + kaydır) = harf harf
    let G = null, gosterilen = null;
    function secimGoster(a, b) {
      secimTemizle();
      const x = Math.min(a, b), y = Math.max(a, b);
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
      if (onizleme || G || (e.pointerType === 'mouse' && e.button !== 0)) return;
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
      if (isaret) { const b = Number(isaret.dataset.b); secili = secili === b ? -1 : b; isaretCiz(); return; }
      boslukEkle(g.bas, g.bas + 1, true);
    }
    // Harf seçerken sayfa kaymasın; uzun basınca tarayıcı menüsü açılmasın
    isaretAlani.addEventListener('touchmove', function (e) { if (G && G.seciyor) e.preventDefault(); }, { passive: false });
    isaretAlani.addEventListener('contextmenu', function (e) { if (!onizleme) e.preventDefault(); });
    S.temizle.push(function () { G = null; hareketBitir(); });

    function kaydet() {
      if (!ortakGecerli(E)) return;
      if (!E.konumlar.length) { bildir('En az bir boşluk işaretleyin.', 'hata'); return; }
      const p = Number(E.puan) || 5;
      const icerik = h('div', null,
        konumYazisi(E),
        h('p', null, E.konumlar.length + ' boşluk, boşluk başına ' + p + ' puan (toplam ' + (E.konumlar.length * p) + ').'),
        h('p', null, 'Boşluklar: ', E.konumlar.map(function (k) { return E.metin.slice(k[0], k[1]); }).join(' | ')),
        h('p', null, E.id ? 'E-Tablodaki satır güncellenecek.' : 'E-Tablonun "Metinler" sayfasına yeni satır olarak yazılacak.'));
      onayla(E.id ? 'Değişiklikler kaydedilsin mi?' : 'Onaylıyor musunuz?', icerik, '✅ Onayla ve Kaydet').then(function (ok) {
        if (!ok) return;
        const dugme = kart.querySelector('.ezb-dugme.basari');
        mesgul(dugme, true, 'Kaydediliyor…');
        api('metinKaydet', { metin: Object.assign(ortakVeri(E), { id: E.id, tur: 'bosluk', metin: E.metin, konumlar: E.konumlar }) }).then(function () {
          kaydetSonrasi('✅ Kaydedildi! E-Tabloya yazıldı, katılımcılar o günün sayfasında görebilir.');
        }, function (e) { mesgul(dugme, false); bildir(e.message, 'hata'); });
      });
    }
    isaretCiz();
  }

  /** Soru-cevap: D'ye soru, E'ye cevap. */
  function tekCevapEditoru(kart, E, o) {
    const metin = h('textarea', { class: 'ezb-metin-kutu', style: { minHeight: o.yukseklik }, placeholder: o.metinOrnek, value: E.metin, 'data-alan': 'metin', oninput: function () { E.metin = this.value; taslakKaydet(); } });
    const cevap = h('input', { class: 'ezb-girdi', placeholder: o.cevapOrnek, value: E.cevap, 'data-alan': 'cevap', oninput: function () { E.cevap = this.value; taslakKaydet(); } });
    kart.appendChild(ortakAlanlar(E, o.puanEtiketi));
    kart.appendChild(alanYap(o.metinEtiketi, metin));
    kart.appendChild(alanYap(o.cevapEtiketi, cevap, o.cevapIpucu));
    const dugme = h('button', {
      class: 'ezb-dugme basari', type: 'button', onclick: function () {
        if (!ortakGecerli(E)) return;
        if (!E.metin.trim()) { bildir(o.metinEksik, 'hata'); metin.focus(); return; }
        if (!E.cevap.trim()) { bildir(o.cevapEksik, 'hata'); cevap.focus(); return; }
        onayla(E.id ? 'Değişiklikler kaydedilsin mi?' : 'Onaylıyor musunuz?', h('div', null, konumYazisi(E),
          h('p', null, h('b', null, o.metinAdi + ': '), kisalt(E.metin, 300)), h('p', null, h('b', null, o.cevapAdi + ': '), E.cevap),
          h('p', null, 'Puan: ' + (Number(E.puan) || 5))), '✅ Onayla ve Kaydet').then(function (ok) {
          if (!ok) return;
          mesgul(dugme, true, 'Kaydediliyor…');
          api('metinKaydet', { metin: Object.assign(ortakVeri(E), { id: E.id, tur: o.tur, metin: E.metin, cevap: E.cevap }) }).then(function () {
            kaydetSonrasi(o.basari);
          }, function (e) { mesgul(dugme, false); bildir(e.message, 'hata'); });
        });
      }
    }, '✅ Onayla ve Kaydet');
    kart.appendChild(h('div', { class: 'ezb-eylemler' }, h('span', { class: 'ezb-bosluk-esnek' }), dugme));
  }

  function soruEditoru(kart, E) {
    tekCevapEditoru(kart, E, {
      tur: 'soru', yukseklik: '110px', puanEtiketi: 'Sorunun puanı (F sütunu)',
      metinEtiketi: 'Soru (D sütunu)', metinOrnek: 'ör. Türkiye Büyük Millet Meclisi hangi tarihte açıldı?', metinAdi: 'Soru', metinEksik: 'Soruyu yazın.',
      cevapEtiketi: 'Cevap (E sütunu)', cevapOrnek: 'ör. 23 Nisan 1920', cevapAdi: 'Cevap', cevapEksik: 'Cevabı yazın.',
      cevapIpucu: 'Birden fazla doğru cevap kabul edilecekse | ile ayırın: 23 Nisan 1920 | 23.04.1920',
      basari: '✅ Soru kaydedildi! E-Tabloya yazıldı.'
    });
  }

  /** Test: D'ye soru, E'ye şıklar ("İstanbul | *Ankara | İzmir", doğrusu *). */
  function testEditoru(kart, E) {
    if (!Array.isArray(E.siklar) || E.siklar.length < 2) E.siklar = ['', '', '', ''];
    if (typeof E.dogru !== 'number') E.dogru = -1;
    const grup = 'ezb-dogru-' + Math.random().toString(36).slice(2, 8);
    const soru = h('textarea', {
      class: 'ezb-metin-kutu', style: { minHeight: '100px' }, placeholder: 'ör. Türkiye\'nin başkenti neresidir?', value: E.metin, 'data-alan': 'metin',
      oninput: function () { E.metin = this.value; taslakKaydet(); }
    });
    const siklarEl = h('div', { class: 'ezb-sik-editor', role: 'radiogroup', 'aria-label': 'Şıklar ve doğru şık' });
    kart.appendChild(ortakAlanlar(E, 'Sorunun puanı (F sütunu)'));
    kart.appendChild(alanYap('Soru (D sütunu)', soru));
    kart.appendChild(h('div', { class: 'ezb-alan' },
      h('label', null, 'Şıklar (E sütunu) — doğru şıkkı soldaki daireden işaretleyin'),
      siklarEl,
      h('div', { class: 'ezb-ipucu-yazi' }, 'En az 2, en fazla ' + SIK_HARFLERI.length + ' şık. Boş bıraktığınız şıklar kaydedilmez. E-Tabloda doğru şıkkın başında * görünür: İstanbul | *Ankara | İzmir')));

    function siklarCiz(odak) {
      siklarEl.textContent = '';
      E.siklar.forEach(function (t, i) {
        const radyo = h('input', {
          type: 'radio', name: grup, class: 'ezb-sik-radyo', 'aria-label': SIK_HARFLERI.charAt(i) + ' şıkkı doğru', checked: E.dogru === i ? true : null,
          onchange: function () { E.dogru = i; taslakKaydet(); siklarEl.querySelectorAll('.ezb-sik-satir').forEach(function (x, k) { x.classList.toggle('dogru', k === i); }); }
        });
        const girdi = h('input', {
          class: 'ezb-girdi', maxlength: '1000', value: t, 'data-sik': i, placeholder: i === 0 ? 'ör. İstanbul' : i === 1 ? 'ör. Ankara' : 'Şık ' + SIK_HARFLERI.charAt(i),
          'aria-label': SIK_HARFLERI.charAt(i) + ' şıkkı',
          oninput: function () { E.siklar[i] = this.value; taslakKaydet(); },
          onkeydown: function (e) {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            if (i < E.siklar.length - 1) siklarEl.querySelector('[data-sik="' + (i + 1) + '"]').focus();
            else if (E.siklar.length < SIK_HARFLERI.length) { E.siklar.push(''); taslakKaydet(); siklarCiz(i + 1); }
          }
        });
        siklarEl.appendChild(h('div', { class: 'ezb-sik-satir' + (E.dogru === i ? ' dogru' : '') },
          h('label', { class: 'ezb-sik-sec', title: 'Doğru şık bu' }, radyo, h('span', { class: 'ezb-sik-harf' }, SIK_HARFLERI.charAt(i))),
          girdi,
          E.siklar.length > 2 ? h('button', {
            class: 'ezb-dugme kucuk', type: 'button', 'aria-label': SIK_HARFLERI.charAt(i) + ' şıkkını sil', onclick: function () {
              E.siklar.splice(i, 1);
              if (E.dogru === i) E.dogru = -1; else if (E.dogru > i) E.dogru--;
              taslakKaydet(); siklarCiz(Math.min(i, E.siklar.length - 1));
            }
          }, '✕') : null));
      });
      if (E.siklar.length < SIK_HARFLERI.length) {
        siklarEl.appendChild(h('button', {
          class: 'ezb-dugme kucuk', type: 'button', onclick: function () { E.siklar.push(''); taslakKaydet(); siklarCiz(E.siklar.length - 1); }
        }, '➕ Şık ekle'));
      }
      if (odak !== undefined) { const x = siklarEl.querySelector('[data-sik="' + odak + '"]'); if (x) x.focus(); }
    }
    siklarCiz();

    const dugme = h('button', {
      class: 'ezb-dugme basari', type: 'button', onclick: function () {
        if (!ortakGecerli(E)) return;
        if (!E.metin.trim()) { bildir('Soruyu yazın.', 'hata'); soru.focus(); return; }
        const dolu = E.siklar.map(function (x) { return String(x || '').trim(); });
        if (dolu.filter(Boolean).length < 2) { bildir('En az iki şık yazın.', 'hata'); return; }
        if (!(E.dogru >= 0) || !dolu[E.dogru]) { bildir('Doğru şıkkı işaretleyin (şıkkın solundaki daire).', 'hata'); return; }
        if (dolu.some(function (x) { return x.indexOf('|') >= 0; })) { bildir('Şıklar "|" işareti içeremez.', 'hata'); return; }
        // Boş şıklar atılır, doğru şıkkın sırası buna göre kayar
        const siklar = [], harfler = [];
        let dogru = -1;
        dolu.forEach(function (x, i) { if (!x) return; if (i === E.dogru) dogru = siklar.length; siklar.push(x); });
        siklar.forEach(function (x, i) { harfler.push(h('li', { class: i === dogru ? 'ezb-basari-yazi' : null }, SIK_HARFLERI.charAt(i) + ') ' + x + (i === dogru ? '  ✓' : ''))); });
        onayla(E.id ? 'Değişiklikler kaydedilsin mi?' : 'Onaylıyor musunuz?', h('div', null, konumYazisi(E),
          h('p', null, h('b', null, 'Soru: '), kisalt(E.metin, 300)),
          h('ol', { class: 'ezb-onay-siklar' }, harfler),
          h('p', null, 'Puan: ' + (Number(E.puan) || 5))), '✅ Onayla ve Kaydet').then(function (ok) {
          if (!ok) return;
          mesgul(dugme, true, 'Kaydediliyor…');
          api('metinKaydet', { metin: Object.assign(ortakVeri(E), { id: E.id, tur: 'test', metin: E.metin, siklar: siklar, dogru: dogru }) }).then(function () {
            kaydetSonrasi('✅ Test sorusu kaydedildi! Sıradakini ekleyebilirsiniz.');
          }, function (e) { mesgul(dugme, false); bildir(e.message, 'hata'); });
        });
      }
    }, '✅ Onayla ve Kaydet');
    kart.appendChild(h('div', { class: 'ezb-eylemler' }, h('span', { class: 'ezb-bosluk-esnek' }), dugme));
  }

  function topluCoz(yazi) {
    return String(yazi || '').split(/\r?\n/).map(function (s) {
      if (!s.trim()) return null;
      let i = s.indexOf('\t');
      if (i < 0) i = s.indexOf('=');
      if (i < 0) return { hata: s };
      return { soru: s.slice(0, i).trim(), cevap: s.slice(i + 1).trim() };
    }).filter(Boolean);
  }

  /**
   * Toplu test yazısı → [{ soru, siklar, dogru }]. İki biçim:
   *  1) Alt alta: soru satırı, ardından "A) …" şık satırları; doğrusu "*B) …" ya da "Cevap: B".
   *  2) Excel'den sekmeli satır: Soru ⇥ Şık ⇥ Şık ⇥ … ⇥ Cevap harfi (ya da doğru şık * ile).
   */
  function topluTestCoz(yazi) {
    const sorular = [];
    let son = null;
    const SIK = /^\s*(\*?)\s*([A-Ha-h])\s*[).:-]\s*(\*?)\s*(.+)$/;
    const CEVAP = /^\s*(?:cevap|doğru|dogru|yanıt|yanit|doğru cevap)\s*[:=]\s*\*?\s*([A-Ha-h])\b/i;
    function yeni(soru) { son = { soru: soru, siklar: [], dogru: -1, harfDogru: '' }; sorular.push(son); }
    String(yazi || '').split(/\r?\n/).forEach(function (satir) {
      if (!satir.trim()) return;
      if (satir.indexOf('\t') >= 0) {
        const h2 = satir.split('\t').map(function (x) { return x.trim(); });
        const s = { soru: h2.shift().replace(/^\d{1,3}\s*[.)-]\s+/, ''), siklar: [], dogru: -1, harfDogru: '' };
        while (h2.length && !h2[h2.length - 1]) h2.pop();
        const sonH = h2.length > 2 ? h2[h2.length - 1] : '';
        if (/^[A-Ha-h]$/.test(sonH)) { s.harfDogru = sonH.toLocaleUpperCase('tr'); h2.pop(); }
        else if (/^[1-8]$/.test(sonH)) { s.harfDogru = SIK_HARFLERI.charAt(Number(sonH) - 1); h2.pop(); }
        h2.forEach(function (x) {
          if (!x) return;
          if (x.charAt(0) === '*') { if (s.dogru < 0) s.dogru = s.siklar.length; x = x.slice(1).trim(); }
          s.siklar.push(x.replace(/^[A-Ha-h]\s*[).:-]\s+/, ''));
        });
        sorular.push(s); son = null;
        return;
      }
      const c = CEVAP.exec(satir);
      if (c && son) { son.harfDogru = c[1].toLocaleUpperCase('tr'); return; }
      const x = SIK.exec(satir);
      // "A) …" satırı şıktır; ama henüz soru yoksa ya da harf sırası tutmuyorsa yeni sorunun metnidir
      if (x && son && SIK_HARFLERI.indexOf(x[2].toLocaleUpperCase('tr')) === son.siklar.length) {
        if ((x[1] || x[3]) && son.dogru < 0) son.dogru = son.siklar.length;
        son.siklar.push(x[4].trim());
        return;
      }
      const metin = satir.trim().replace(/^\d{1,3}\s*[.)-]\s+/, '');
      if (son && !son.siklar.length) son.soru += '\n' + metin; // soru birden çok satırsa
      else yeni(metin);
    });
    return sorular.map(function (s) {
      if (s.dogru < 0 && s.harfDogru) s.dogru = SIK_HARFLERI.indexOf(s.harfDogru);
      if (s.dogru >= s.siklar.length) s.dogru = -1;
      let hata = '';
      if (!s.soru) hata = 'soru boş';
      else if (s.siklar.length < 2) hata = 'en az iki şık gerekli';
      else if (s.siklar.length > SIK_HARFLERI.length) hata = 'en fazla ' + SIK_HARFLERI.length + ' şık';
      else if (s.dogru < 0) hata = 'doğru şık belirtilmemiş';
      else if (s.siklar.some(function (y) { return y.indexOf('|') >= 0; })) hata = 'şıkta "|" var';
      return { soru: s.soru, siklar: s.siklar, dogru: s.dogru, hata: hata };
    });
  }

  function topluEditoru(kart, E) {
    const test = E.topluTur === 'test';
    const onizleme = h('div');
    kart.appendChild(h('div', { class: 'ezb-sekmeler kucuk', role: 'tablist', 'aria-label': 'Toplu eklenecek tür', style: { marginBottom: '14px' } },
      [['soru', '❓ Soru-Cevap'], ['test', '🔘 Test']].map(function (t) {
        const s = (E.topluTur || 'soru') === t[0];
        return h('button', {
          type: 'button', role: 'tab', class: s ? 'secili' : '', 'aria-selected': String(s), onclick: function () {
            if (s) return;
            E.topluTur = t[0];
            if (!E.bolumElle) E.bolum = bolumOner(gunIcerikleri(E.tarih), taslakTuru(E));
            taslakKaydet(); ciz();
          }
        }, t[1]);
      })));
    const kutu2 = h('textarea', {
      class: 'ezb-metin-kutu', value: test ? E.topluTest : E.toplu, 'data-alan': 'toplu', style: test ? { minHeight: '260px' } : null,
      placeholder: test
        ? '1. Türkiye\'nin başkenti neresidir?\nA) İstanbul\n*B) Ankara\nC) İzmir\nD) Bursa\n\n2. Suyun kimyasal formülü nedir?\nA) CO2\nB) H2O\nC) O2\nCevap: B'
        : 'Türkiye\'nin başkenti neresidir? = Ankara\nSuyun kimyasal formülü nedir? = H2O\nİstiklal Marşı\'nın şairi kimdir? = Mehmet Akif Ersoy',
      oninput: function () { if (test) E.topluTest = this.value; else E.toplu = this.value; taslakKaydet(); goster(); }
    });
    kart.appendChild(ortakAlanlar(E, 'Soru başına puan (F sütunu)'));
    kart.appendChild(alanYap(test ? 'Test soruları' : 'Sorular — her satıra bir soru', kutu2, test
      ? 'Her sorudan sonra şıkları "A) …", "B) …" diye alt alta yazın. Doğru şıkkın başına * koyun ya da şıklardan sonra "Cevap: B" yazın. Excel\'den kopyalarken: Soru | A | B | C | D | Cevap harfi sütunları.'
      : 'Biçim: Soru = Cevap. Excel\'den iki sütunu (soru, cevap) kopyalayıp yapıştırabilirsiniz. Hepsi aynı gün ve bölümle ayrı satırlara yazılır.'));
    kart.appendChild(onizleme);
    function hazirlar() {
      return test
        ? topluTestCoz(E.topluTest).filter(function (x) { return !x.hata; }).map(function (x) { return { soru: x.soru, siklar: x.siklar, dogru: x.dogru }; })
        : topluCoz(E.toplu).filter(function (x) { return x.soru && x.cevap; });
    }
    const dugme = h('button', {
      class: 'ezb-dugme basari', type: 'button', onclick: function () {
        if (!ortakGecerli(E)) return;
        const s = hazirlar();
        if (!s.length) { bildir(test ? 'Geçerli test sorusu yok. Örnekteki biçime bakın.' : 'Geçerli satır yok. Her satıra "Soru = Cevap" yazın.', 'hata'); return; }
        onayla(s.length + (test ? ' test sorusu' : ' soru') + ' kaydedilsin mi?', h('div', null, konumYazisi(E), h('p', null, 'Soru başına ' + (Number(E.puan) || 5) + ' puan olarak E-Tabloya yazılacak.')), '✅ Onayla ve Kaydet').then(function (ok) {
          if (!ok) return;
          mesgul(dugme, true, 'Kaydediliyor…');
          api('topluKaydet', Object.assign(ortakVeri(E), { tur: test ? 'test' : 'soru', sorular: s })).then(function (j) {
            kaydetSonrasi('✅ ' + j.eklenen + (test ? ' test sorusu' : ' soru') + ' E-Tabloya yazıldı.');
          }, function (e) { mesgul(dugme, false); bildir(e.message, 'hata'); });
        });
      }
    }, '✅ Onayla ve Kaydet');
    kart.appendChild(h('div', { class: 'ezb-eylemler' }, h('span', { class: 'ezb-bosluk-esnek' }), dugme));
    function goster() {
      onizleme.textContent = '';
      if (test) {
        const t = topluTestCoz(E.topluTest);
        if (!t.length) return;
        const iyi = t.filter(function (x) { return !x.hata; });
        const kotu = t.filter(function (x) { return x.hata; });
        onizleme.appendChild(h('p', { class: kotu.length ? 'ezb-uyari-yazi' : 'ezb-soluk' }, iyi.length + ' test sorusu hazır' + (kotu.length ? ' · ' + kotu.length + ' soru atlanacak' : '')));
        kotu.slice(0, 5).forEach(function (x) { onizleme.appendChild(h('div', { class: 'ezb-uyari-yazi ezb-kucuk' }, '⚠️ "' + kisalt(x.soru, 60) + '": ' + x.hata)); });
        if (iyi.length) {
          onizleme.appendChild(tablo(['#', 'Soru', 'Şıklar', 'Doğru'], iyi.slice(0, 6).map(function (x, i) {
            return [i + 1, { kaydir: kisalt(x.soru, 90) }, { kaydir: x.siklar.map(function (y, k) { return SIK_HARFLERI.charAt(k) + ') ' + y; }).join('  ') }, sikYazisi(x, x.dogru)];
          })));
          if (iyi.length > 6) onizleme.appendChild(h('p', { class: 'ezb-soluk ezb-kucuk' }, '… ve ' + (iyi.length - 6) + ' soru daha'));
        }
        return;
      }
      const s = topluCoz(E.toplu);
      if (!s.length) return;
      const iyi = s.filter(function (x) { return x.soru && x.cevap; });
      const kotu = s.length - iyi.length;
      onizleme.appendChild(h('p', { class: kotu ? 'ezb-uyari-yazi' : 'ezb-soluk' }, iyi.length + ' soru hazır' + (kotu ? ' · ' + kotu + ' satır anlaşılamadı ("=" eksik ya da cevap boş)' : '')));
      if (iyi.length) {
        onizleme.appendChild(tablo(['#', 'Soru', 'Cevap'], iyi.slice(0, 6).map(function (x, i) { return [i + 1, { kaydir: kisalt(x.soru, 90) }, { kaydir: x.cevap }]; })));
        if (iyi.length > 6) onizleme.appendChild(h('p', { class: 'ezb-soluk ezb-kucuk' }, '… ve ' + (iyi.length - 6) + ' soru daha'));
      }
    }
    goster();
  }

  /** Metinde parçaları sırayla arar (önce tam kelime). Code.gs'deki konumlariBul_ ile aynı mantık. */
  function konumlariAra(metin, parcalar) {
    const sonuc = [];
    let bas = 0;
    parcalar.forEach(function (p) {
      let i = ara(metin, p, bas, false);
      if (i < 0) i = ara(metin, p, bas, true);
      if (i < 0) return;
      sonuc.push([i, i + p.length]);
      bas = i + p.length;
    });
    return sonuc;
  }
  function ara(metin, parca, bas, duyarsiz) {
    let a = metin, b = parca;
    if (duyarsiz) { a = trKucuk(metin); b = trKucuk(parca); if (a.length !== metin.length || b.length !== parca.length) return -1; }
    let ilk = -1, i = a.indexOf(b, bas);
    while (i >= 0) {
      if (ilk < 0) ilk = i;
      if (!harfMi(a.charAt(i - 1)) && !harfMi(a.charAt(i + b.length))) return i;
      i = a.indexOf(b, i + 1);
    }
    return ilk;
  }

  // ------------------------------------------------------------------ başlat
  ciz();
  if (S.oturum) veriYenile();
})();
