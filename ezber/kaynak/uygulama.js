/* ===================== Ezber Atölyesi — uygulama ===================== */
(function () {
  'use strict';

  const AYAR = Object.assign({
    API_URL: '',
    SITE_ADI: 'Ezber Atölyesi',
    SLOGAN: 'Boşluk doldurarak ve soru çözerek kalıcı ezber',
    CELDIRICI_SAYISI: 2
  }, window.EZBER_AYARLAR || {});

  const kok = document.getElementById('ezber-uygulama');
  if (!kok) return;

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
    sonListe: [],
    yonetim: null,
    yonetimSekme: 'yeni',
    calis: null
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
    return [m.cevap];
  }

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
    return api('baslangic').then(function (j) {
      const bekliyordu = !S.veri;
      S.veri = j;
      veriKaydet();
      const ekran = etkinEkran();
      const yaziyor = document.activeElement && document.activeElement.closest &&
        document.activeElement.closest('input, textarea, .ezb-isaret-alani');
      if ((bekliyordu || ekran === 'metinler') && !yaziyor && ekran !== 'yonetim') ciz();
      else rozetGuncelle();
      return j;
    }).catch(function (e) {
      if (e.kod !== 'oturum') bildir(e.message, 'hata');
    });
  }

  function oturumuKapat(mesaj) {
    if (S.oturum) depoYaz('ezb_veri_' + S.oturum.kullanici, null);
    S.oturum = null; S.veri = null; S.yonetim = null;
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
    return { ad: p[0] || 'metinler', p: p.slice(1), tam: location.hash };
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
    const icerik = iskelet(ad);
    if (ad === 'calis') calisEkrani(icerik, r.p[0]);
    else if (ad === 'profil' && !yonetici()) profilEkrani(icerik);
    else if (ad === 'liderlik') liderlikEkrani(icerik);
    else if (ad === 'yonetim' && yonetici()) yonetimEkrani(icerik, r.p[0]);
    else anaSayfa(icerik);
  }

  /** Yönetici adresi boş açınca yönetim paneline gider. */
  function etkinEkran() {
    const r = rota();
    if (yonetici() && r.ad === 'metinler' && !r.tam.replace(/^#\/?/, '')) return 'yonetim';
    return r.ad;
  }

  function menuOgeleri() {
    if (yonetici()) {
      return [['yonetim', '⚙️', 'Yönetim'], ['metinler', '📚', 'Metinler'], ['liderlik', '🏆', 'Liderlik']];
    }
    return [['metinler', '📚', 'Metinler'], ['liderlik', '🏆', 'Liderlik'], ['profil', '👤', 'Profilim']];
  }

  function iskelet(aktif) {
    const ogeler = menuOgeleri();
    const p = (S.veri && S.veri.profil) || { toplam: 0, seri: 0 };
    const sec = function (k) { return k === aktif || (k === 'metinler' && aktif === 'calis') ? 'secili' : ''; };
    const yol = function (k) { return k === 'metinler' ? '#/metinler' : '#/' + k; };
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
  function girisEkrani() {
    let rol = S.girisRol || 'katilimci';
    const hata = h('div', { class: 'ezb-giris-hata', role: 'alert', style: { display: S.girisMesaji ? '' : 'none' } }, S.girisMesaji || '');
    S.girisMesaji = null;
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
            kAd.focus();
          }
        }, x[1]);
      }));
    if (rol === 'yonetici') { etiketK.textContent = 'Yönetici kullanıcı adı'; etiketS.textContent = 'Yönetici şifre'; }
    const form = h('form', {
      onsubmit: function (e) {
        e.preventDefault();
        hata.style.display = 'none';
        if (!kAd.value.trim() || !sifre.value.trim()) { hata.textContent = 'Kullanıcı adı ve şifreyi yazın.'; hata.style.display = ''; return; }
        mesgul(dugme, true, 'Giriş yapılıyor…');
        api('giris', { rol: rol, kullanici: kAd.value.trim(), sifre: sifre.value }).then(function (j) {
          S.oturum = { token: j.token, kullanici: j.veri.kullanici.kullanici, ad: j.veri.kullanici.ad, rol: j.veri.kullanici.rol };
          S.veri = j.veri;
          depoYaz('ezb_oturum', S.oturum);
          veriKaydet();
          bildir('Hoş geldin, ' + S.oturum.ad + '! 👋', 'basari');
          if (location.hash && location.hash !== '#/') location.hash = '#/'; else ciz();
        }).catch(function (e) {
          mesgul(dugme, false);
          hata.textContent = e.message;
          hata.style.display = '';
          sifre.select();
        });
      }
    },
      hata,
      h('div', { class: 'ezb-alan' }, etiketK, kAd),
      h('div', { class: 'ezb-alan' }, etiketS, h('div', { class: 'ezb-sifre-sarmal' }, sifre,
        h('button', {
          type: 'button', class: 'ezb-sifre-goster', 'aria-label': 'Şifreyi göster', onclick: function () {
            const goster = sifre.type === 'password';
            sifre.type = goster ? 'text' : 'password';
            this.textContent = goster ? '🙈' : '👁️';
            this.setAttribute('aria-label', goster ? 'Şifreyi gizle' : 'Şifreyi göster');
          }
        }, '👁️'))),
      dugme,
      h('p', { class: 'ezb-soluk ezb-kucuk', style: { textAlign: 'center', marginBottom: '0' } }, 'Kullanıcı adınızı ve şifrenizi yöneticiniz verir.'));
    kok.appendChild(h('div', { class: 'ezb-giris-sarmal' },
      h('div', { class: 'ezb-giris-tema' }, temaDugmesi()),
      h('div', { class: 'ezb-kart ezb-giris' },
        h('div', { class: 'ezb-logo' }, h('span', { class: 'ezb-logo-isaret', 'aria-hidden': 'true' }, '🧠'), AYAR.SITE_ADI),
        h('p', { class: 'ezb-giris-slogan' }, AYAR.SLOGAN),
        sekmeler, form)));
    setTimeout(function () { kAd.focus(); }, 30);
  }

  // ------------------------------------------------------------------ ana sayfa (metin listesi)
  function anaSayfa(icerik) {
    if (!S.veri) { icerik.appendChild(yukleniyor('Metinler yükleniyor…')); return; }
    const p = S.veri.profil || {};
    const sv = seviye(p.toplam || 0);
    const metinler = S.veri.metinler || [];
    const a = ayarlar();
    const cevapSay = (p.dogru || 0) + (p.yanlis || 0);
    const bekleyen = metinler.filter(function (m) { return tekrarDurumu((p.ilerleme || {})[m.id]).kod === 'tekrar'; }).length;

    icerik.appendChild(h('h1', { class: 'ezb-baslik' }, 'Merhaba, ' + (S.oturum.ad || S.oturum.kullanici).split(' ')[0] + ' 👋'));
    icerik.appendChild(h('p', { class: 'ezb-alt-baslik' }, yonetici()
      ? 'Yönetici olarak metinleri deneyebilirsiniz; puan kaydedilmez.'
      : (bekleyen ? bekleyen + ' metnin tekrar zamanı geldi. Kısa bir tekrar ezberi kalıcı yapar!' : 'Bir metin seç, önce Ezber Modu ile çalış, sonra kendini sına.')));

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

    const filtreler = [['hepsi', 'Tümü'], ['bosluk', '✏️ Boşluk Doldurma'], ['soru', '❓ Soru-Cevap']];
    if (!yonetici()) filtreler.push(['tekrar', '⏰ Tekrar Zamanı' + (bekleyen ? ' (' + bekleyen + ')' : '')], ['yeni', '🆕 Çalışılmamış']);
    const liste = h('div', { class: 'ezb-izgara', id: 'ezb-liste' });
    const ara = h('input', {
      class: 'ezb-girdi', type: 'search', placeholder: 'Başlık ya da metin ara…', 'aria-label': 'Metin ara', value: S.filtre.ara,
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
      const il = p.ilerleme || {};
      let goster = metinler.filter(function (m) {
        if (S.filtre.tur === 'bosluk' && m.tur !== 'bosluk') return false;
        if (S.filtre.tur === 'soru' && m.tur !== 'soru') return false;
        const d = tekrarDurumu(il[m.id]);
        if (S.filtre.tur === 'tekrar' && d.kod !== 'tekrar') return false;
        if (S.filtre.tur === 'yeni' && d.kod !== 'yeni') return false;
        return !q || aramaSade(m.baslik + ' ' + m.metin).indexOf(q) >= 0;
      });
      if (S.filtre.tur === 'tekrar') goster = goster.sort(function (a, b) { return (il[a.id].t || 0) - (il[b.id].t || 0); });
      S.sonListe = goster.map(function (m) { return m.id; });
      if (!goster.length) {
        liste.appendChild(h('div', { class: 'ezb-bos-durum', style: { gridColumn: '1 / -1' } },
          h('div', { class: 'ezb-buyuk-ikon' }, metinler.length ? '🔍' : '📭'),
          h('div', null, metinler.length ? 'Bu filtreye uyan metin yok.' : 'Henüz metin eklenmemiş. Yönetici metin eklediğinde burada görünecek.')));
        return;
      }
      goster.forEach(function (m) { liste.appendChild(metinKarti(m, il[m.id])); });
    }
    listeCiz();
  }

  function onizlemeYazisi(m) {
    const kap = h('div', { class: 'ezb-onizleme-yazi' });
    if (m.tur === 'soru') { kap.textContent = m.metin; return kap; }
    let bas = 0, uzunluk = 0;
    for (let i = 0; i < m.konumlar.length && uzunluk < 220; i++) {
      const k = m.konumlar[i];
      const parca = m.metin.slice(bas, k[0]);
      kap.appendChild(document.createTextNode(parca));
      kap.appendChild(h('span', { class: 'ezb-cizgi-bosluk' }, ' '));
      uzunluk += parca.length;
      bas = k[1];
    }
    if (uzunluk < 220) kap.appendChild(document.createTextNode(m.metin.slice(bas, bas + 220)));
    return kap;
  }

  function metinKarti(m, il) {
    const d = tekrarDurumu(il);
    const n = m.tur === 'bosluk' ? m.konumlar.length : 1;
    return h('button', { class: 'ezb-metin-karti', type: 'button', onclick: function () { git('calis/' + encodeURIComponent(m.id)); } },
      h('div', { class: 'ezb-satir' },
        h('span', { class: 'ezb-etiket ' + m.tur }, m.tur === 'bosluk' ? '✏️ Boşluk Doldurma' : '❓ Soru'),
        yonetici() ? null : h('span', { class: 'ezb-etiket ' + (d.kod === 'tekrar' ? 'tekrar' : d.kod === 'tamam' ? 'tamam' : '') }, d.yazi)),
      h('h3', null, m.baslik),
      onizlemeYazisi(m),
      il && il.e ? h('div', { class: 'ezb-cubuk yesil', title: 'En iyi sonuç %' + il.e }, h('span', { style: { width: il.e + '%' } })) : null,
      h('div', { class: 'ezb-kart-alt' },
        h('span', null, m.tur === 'bosluk' ? n + ' boşluk · ' + sayi(m.enFazla) + ' puan' : sayi(m.enFazla) + ' puan'),
        h('span', null, il && il.n ? il.n + ' kez · ' + onceYaz(il.t) : 'Başla →')));
  }

  // ------------------------------------------------------------------ çalışma ekranı
  function metinBul(id) { return ((S.veri && S.veri.metinler) || []).filter(function (m) { return m.id === id; })[0]; }

  function calisEkrani(icerik, id) {
    if (!S.veri) { icerik.appendChild(yukleniyor()); return; }
    const m = metinBul(id);
    if (!m) {
      icerik.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('div', { class: 'ezb-buyuk-ikon' }, '🤔'),
        h('p', null, 'Bu metin bulunamadı. Silinmiş ya da değiştirilmiş olabilir.'),
        h('a', { class: 'ezb-dugme ana', href: '#/metinler' }, '← Metinlere dön')));
      return;
    }
    const C = S.calis = { m: m, mod: depoOku('ezb_mod') || 'ezber' };
    if (!MODLAR[C.mod]) C.mod = 'ezber';
    const a = ayarlar();
    const il = ((S.veri.profil || {}).ilerleme || {})[m.id];
    const n = m.tur === 'bosluk' ? m.konumlar.length : 1;

    icerik.appendChild(h('a', { class: 'ezb-geri', href: yonetici() ? '#/yonetim/metinler' : '#/metinler' }, '← ' + (yonetici() ? 'Yönetim' : 'Metinler')));
    icerik.appendChild(h('div', { class: 'ezb-calis-ust' },
      h('div', null,
        h('h1', { class: 'ezb-baslik' }, m.baslik),
        h('div', { class: 'ezb-satir' },
          h('span', { class: 'ezb-etiket ' + m.tur }, m.tur === 'bosluk' ? '✏️ Boşluk Doldurma · ' + n + ' boşluk' : '❓ Soru-Cevap'),
          h('span', { class: 'ezb-etiket' }, m.tur === 'bosluk' ? '⭐ Boşluk başına ' + sayi(m.puan) + ' puan' : '⭐ ' + sayi(m.puan) + ' puan'),
          il && il.n ? h('span', { class: 'ezb-etiket tamam' }, 'En iyi %' + (il.e || 0) + ' · ' + il.n + ' kez') : null))));

    const modSec = h('div', { class: 'ezb-sekmeler ezb-mod-sec', role: 'tablist', 'aria-label': 'Çalışma modu' });
    Object.keys(MODLAR).forEach(function (k) {
      modSec.appendChild(h('button', {
        type: 'button', role: 'tab', 'data-mod': k,
        onclick: function () { if (C.mod !== k) { C.mod = k; depoYaz('ezb_mod', k); modBaslat(); } }
      }, MODLAR[k].ikon + ' ' + MODLAR[k].ad));
    });
    const modBilgi = h('p', { class: 'ezb-mod-bilgi', 'aria-live': 'polite' });
    const govde = h('div');
    icerik.appendChild(modSec);
    icerik.appendChild(modBilgi);
    icerik.appendChild(govde);

    function modBaslat() {
      C.girdiler = []; C.ipucu = {}; C.ipucuHarf = {}; C.acik = {}; C.kilit = {};
      C.sonuc = null; C.dogrulariGoster = false; C.baslangic = Date.now(); C.odak = 0;
      if (C.mod === 'surukle') surukleHazirla();
      modSec.querySelectorAll('button').forEach(function (b) {
        const s = b.dataset.mod === C.mod;
        b.classList.toggle('secili', s); b.setAttribute('aria-selected', String(s));
      });
      const surPuan = Math.round(a.modCarpani.surukle * 100) / 100;
      modBilgi.textContent = C.mod === 'ezber'
        ? '👁️ Boşluklara dokunarak cevabı görün. Önce sırayla açıp okuyun, sonra Yazarak moduna geçip kendinizi sınayın. Bu modda puan verilmez.'
        : C.mod === 'yazma'
          ? '✍️ Boşluklara cevabı yazın, sonra "Cevabı Kontrol Et" deyin. Enter ile sonraki boşluğa geçersiniz. İpucu alınan boşluk yarım puan.'
          : '🧩 Parçaları boşluklara sürükleyin ya da önce boşluğa sonra parçaya dokunun. Bu mod ×' + surPuan + ' puan verir.';
      yeniden();
      if (C.mod === 'yazma') setTimeout(function () { const g = govde.querySelector('.ezb-bosluk-girdi'); if (g) g.focus(); }, 30);
    }

    // ---------- sürükle-bırak hazırlığı
    function surukleHazirla() {
      const dogrular = m.tur === 'bosluk' ? m.cevaplar : kelimeler(m.cevap);
      const parcalar = dogrular.map(function (t) { return { t: t }; });
      let havuz = [];
      (S.veri.metinler || []).forEach(function (x) {
        if (x.id === m.id || x.tur !== m.tur) return;
        (x.tur === 'bosluk' ? x.cevaplar : kelimeler(x.cevap)).forEach(function (t) { havuz.push(t); });
      });
      const gorulen = {};
      dogrular.forEach(function (d) { gorulen[cevapSade(d)] = 1; });
      havuz = havuz.filter(function (t) { const k = cevapSade(t); if (!k || gorulen[k]) return false; gorulen[k] = 1; return true; });
      const celdirici = Number(AYAR.CELDIRICI_SAYISI) || 0;
      karistir(havuz).slice(0, Math.max(0, celdirici)).forEach(function (t) { parcalar.push({ t: t, celdirici: true }); });
      C.parcalar = karistir(parcalar).map(function (p, i) { p.id = i; return p; });
      C.dogrular = dogrular;
      C.yerlesim = dogrular.map(function () { return null; });
      C.aktif = 0;
    }
    function parcaYeri(pid) { return C.yerlesim.indexOf(pid); }
    function sonrakiBos(bas) {
      const n2 = C.yerlesim.length;
      for (let k = 0; k < n2; k++) {
        const i = (bas + k) % n2;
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
      if (C.sonuc) C.sonuc = null;
    }
    function gerial(pid) {
      const i = parcaYeri(pid);
      if (i < 0 || C.kilit[i]) return;
      C.yerlesim[i] = null;
      C.aktif = i;
      if (C.sonuc) C.sonuc = null;
    }
    function parcaEl(p) {
      return h('button', { class: 'ezb-parca', type: 'button', 'data-p': p.id, 'aria-label': p.t + (parcaYeri(p.id) >= 0 ? ' (yerleşti, geri almak için dokunun)' : '') }, p.t);
    }

    // ---------- boşluk görünümleri
    function boslukEl(i) {
      const dogru = bosluklar(m)[i];
      const sonuc = C.sonuc ? C.sonuc.sonuclar[i] : undefined;
      if (C.mod === 'ezber') {
        const kabul = m.tur === 'soru' && m.kabul && m.kabul.length > 1 ? ' (ya da: ' + m.kabul.slice(1).join(', ') + ')' : '';
        return h('button', {
          type: 'button', class: 'ezb-gizli' + (C.acik[i] ? ' acik' : ''), 'data-i': i, 'aria-pressed': String(!!C.acik[i]),
          'aria-label': C.acik[i] ? dogru : (i + 1) + '. boşluk, cevabı görmek için dokunun',
          onclick: function () { C.acik[i] = !C.acik[i]; this.classList.toggle('acik', !!C.acik[i]); this.setAttribute('aria-pressed', String(!!C.acik[i])); this.setAttribute('aria-label', C.acik[i] ? dogru : (i + 1) + '. boşluk, cevabı görmek için dokunun'); sayacGuncelle(); }
        }, dogru + (C.acik[i] ? kabul : ''));
      }
      if (C.mod === 'yazma') {
        const uzun = m.tur === 'soru' && dogru.length > 28;
        const harf = C.ipucuHarf[i] || 0;
        const oz = {
          class: 'ezb-bosluk-girdi' + (C.ipucu[i] ? ' ipuclu' : '') + (sonuc === true ? ' dogru' : sonuc === false ? ' yanlis' + (C.sonucYeni ? ' ezb-salla' : '') : ''),
          'data-i': i, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'next',
          'aria-label': (m.tur === 'soru' ? 'Cevap' : (i + 1) + '. boşluk') + (sonuc === true ? ' (doğru)' : sonuc === false ? ' (yanlış)' : ''),
          placeholder: harf ? dogru.slice(0, harf) + '…' : '',
          readonly: C.kilit[i] || (C.sonuc && sonuc === true) ? true : null,
          value: C.girdiler[i] || '',
          style: uzun ? null : { width: 'calc(' + Math.max(4, Math.ceil(dogru.length * 1.15) + 2) + 'ch + 16px)' },
          oninput: function () {
            C.girdiler[i] = this.value;
            if (this.classList.contains('yanlis')) this.classList.remove('yanlis');
          },
          onfocus: function () { C.odak = i; },
          onkeydown: function (e) {
            if (e.key === 'Enter' && !(uzun && e.shiftKey)) {
              e.preventDefault();
              const tum = Array.prototype.slice.call(govde.querySelectorAll('.ezb-bosluk-girdi:not([readonly])'));
              const sira = tum.indexOf(this);
              if (sira >= 0 && sira < tum.length - 1) tum[sira + 1].focus();
              else kontrolEt();
            }
          }
        };
        const girdi = uzun ? h('textarea', Object.assign(oz, { rows: 2 })) : h('input', oz);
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
        'aria-label': (i + 1) + '. boşluk' + (p ? ': ' + p.t : ' (boş)'),
        style: p ? null : { minWidth: Math.max(3, Math.ceil(dogruS.length * 0.9)) + 'ch' }
      }, p ? parcaEl(p) : ' ');
      const yanlisGoster = C.sonuc && C.dogrulariGoster && sonuc === false;
      return yanlisGoster ? [yuva, h('span', { class: 'ezb-dogrusu' }, '✓ ' + dogruS)] : yuva;
    }

    function metinAlani() {
      const alan = h('div', { class: 'ezb-kart ezb-calisma-metni', id: 'ezb-metin-alani' });
      if (m.tur === 'bosluk') {
        let bas = 0;
        m.konumlar.forEach(function (k, i) {
          if (k[0] > bas) alan.appendChild(document.createTextNode(m.metin.slice(bas, k[0])));
          cocukEkle(alan, boslukEl(i));
          bas = k[1];
        });
        if (bas < m.metin.length) alan.appendChild(document.createTextNode(m.metin.slice(bas)));
      } else {
        alan.appendChild(h('div', { class: 'ezb-soru-etiket' }, 'Soru'));
        alan.appendChild(h('div', { class: 'ezb-soru-metni' }, m.metin));
        alan.appendChild(h('div', { class: 'ezb-soru-etiket' }, 'Cevap'));
        const satir = h('div', { class: 'ezb-cevap-satiri' });
        if (C.mod === 'surukle') C.dogrular.forEach(function (x, i) { cocukEkle(satir, boslukEl(i)); });
        else cocukEkle(satir, boslukEl(0));
        alan.appendChild(satir);
      }
      return alan;
    }

    let sayacEl = null;
    function sayacGuncelle() {
      if (!sayacEl) return;
      const toplam = m.tur === 'bosluk' ? m.konumlar.length : 1;
      const acik = Object.keys(C.acik).filter(function (k) { return C.acik[k]; }).length;
      sayacEl.textContent = acik + ' / ' + toplam + ' açık';
      const tumu = govde.querySelector('[data-tumu]');
      if (tumu) tumu.textContent = acik === toplam ? '🙈 Tümünü Gizle' : '👀 Tümünü Göster';
    }

    function eylemler() {
      if (C.mod === 'ezber') {
        sayacEl = h('span', { class: 'ezb-soluk ezb-kucuk' });
        const toplam = m.tur === 'bosluk' ? m.konumlar.length : 1;
        const e = h('div', { class: 'ezb-eylemler' },
          h('button', { class: 'ezb-dugme ana', type: 'button', onclick: siradakiniAc, title: 'Kısayol: boşluk tuşu ya da →' }, '▶ Sıradakini Aç'),
          h('button', {
            class: 'ezb-dugme', type: 'button', 'data-tumu': '1', onclick: function () {
              const acik = Object.keys(C.acik).filter(function (k) { return C.acik[k]; }).length;
              const hepsi = acik !== toplam;
              for (let i = 0; i < toplam; i++) C.acik[i] = hepsi;
              yeniden();
            }
          }, '👀 Tümünü Göster'),
          sayacEl,
          h('span', { class: 'ezb-bosluk-esnek' }),
          h('button', { class: 'ezb-dugme', type: 'button', onclick: function () { C.mod = 'yazma'; depoYaz('ezb_mod', 'yazma'); modBaslat(); } }, '✍️ Kendimi Sına'));
        setTimeout(sayacGuncelle, 0);
        return e;
      }
      if (C.sonuc) return null;
      if (C.mod === 'yazma') {
        return h('div', { class: 'ezb-eylemler' },
          h('button', { class: 'ezb-dugme', type: 'button', onclick: ipucuVer, title: 'Odaklı boşluğun sıradaki harfini gösterir (o boşluk yarım puan)' }, '💡 İpucu'),
          h('button', {
            class: 'ezb-dugme', type: 'button', onclick: function () {
              Object.keys(C.girdiler).forEach(function (k) { if (!C.kilit[k]) C.girdiler[k] = ''; });
              yeniden();
            }
          }, '🧹 Temizle'),
          h('span', { class: 'ezb-bosluk-esnek' }),
          h('button', { class: 'ezb-dugme ana', type: 'button', onclick: kontrolEt }, '✅ Cevabı Kontrol Et'));
      }
      return h('div', { class: 'ezb-eylemler' },
        h('button', { class: 'ezb-dugme', type: 'button', onclick: function () { surukleHazirla(); C.kilit = {}; yeniden(); } }, '↺ Karıştır / Sıfırla'),
        h('span', { class: 'ezb-bosluk-esnek' }),
        h('button', { class: 'ezb-dugme ana', type: 'button', onclick: kontrolEt }, '✅ Kontrol Et'));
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
      const baslik = s.tam ? '🎉 Harika! Hepsi doğru' : s.yuzde >= 70 ? '👏 Çok iyi, az kaldı!' : s.yuzde >= 40 ? '💪 İyi gidiyorsun' : '📚 Biraz daha tekrar';
      let kazanc;
      if (s.bekliyor) kazanc = h('div', { class: 'ezb-soluk' }, h('span', { class: 'ezb-donen', style: { width: '16px', height: '16px', verticalAlign: 'middle' } }), ' Puan hesaplanıyor…');
      else if (s.hata) {
        kazanc = h('div', { class: 'ezb-uyari-yazi' }, '⚠️ ' + s.hata + ' ',
          s.yeniden ? h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: function () { s.bekliyor = true; s.hata = null; yeniden(); s.yeniden(); } }, 'Tekrar gönder') : null);
      } else if (s.kaydedildi === false) kazanc = h('div', { class: 'ezb-soluk' }, '🛡️ ' + (s.bilgi || 'Deneme: puan kaydedilmez.') + ' (Katılımcı olsaydı +' + s.kazanilan + ')');
      else {
        const parcalar = ['Temel ' + s.hamPuan];
        if (s.modCarpani !== 1) parcalar.push(MODLAR[C.mod].ad + ' ×' + s.modCarpani);
        if (s.seriCarpani > 1) parcalar.push('Seri ×' + s.seriCarpani);
        kazanc = h('div', null,
          h('div', { class: 'ezb-kazanc' }, '+' + sayi(s.kazanilan) + ' puan'),
          h('div', { class: 'ezb-soluk ezb-kucuk' }, parcalar.join(' · ')),
          s.profil ? h('div', { class: 'ezb-kucuk', style: { marginTop: '4px' } },
            s.tam ? '🔥 Seri: ' + s.profil.seri + ' — sonraki tam doğruda ×' + Math.min(1 + a.seriAdimi * s.profil.seri, a.seriEnFazla)
              : '💔 Seri sıfırlandı. Tam doğru çözümlerle puanını katla!') : null,
          s.bilgi ? h('div', { class: 'ezb-bilgi-kutusu' }, 'ℹ️ ' + s.bilgi) : null);
      }
      const eyl = h('div', { class: 'ezb-eylemler' });
      if (!s.tam) {
        eyl.appendChild(h('button', { class: 'ezb-dugme ana', type: 'button', onclick: yanlislariTekrarla }, '🎯 Yanlışları Tekrarla'));
        eyl.appendChild(h('button', {
          class: 'ezb-dugme', type: 'button', onclick: function () { C.dogrulariGoster = !C.dogrulariGoster; yeniden(); }
        }, C.dogrulariGoster ? '🙈 Doğruları Gizle' : '👁️ Doğru Cevapları Göster'));
      }
      eyl.appendChild(h('button', { class: 'ezb-dugme', type: 'button', onclick: function () { modBaslat(); } }, '🔁 Baştan'));
      const sonraki = sonrakiMetin();
      if (sonraki) eyl.appendChild(h('button', { class: 'ezb-dugme' + (s.tam ? ' ana' : ''), type: 'button', onclick: function () { git('calis/' + encodeURIComponent(sonraki)); } }, '➡️ Sonraki'));
      return h('div', { class: 'ezb-kart ezb-sonuc' + (C.sonucYeni ? ' yeni' : ''), id: 'ezb-sonuc', tabindex: '-1' },
        h('div', { class: 'ezb-halka', style: { '--yuzde': s.yuzde, '--halka-renk': renk } }, h('b', null, '%' + s.yuzde)),
        h('div', null,
          h('p', { class: 'ezb-sonuc-baslik' }, baslik),
          h('div', { class: 'ezb-soluk', style: { marginBottom: '6px' } }, s.dogru + ' / ' + s.toplam + ' doğru'),
          kazanc, eyl));
    }

    function sonrakiMetin() {
      const liste = S.sonListe.length ? S.sonListe : (S.veri.metinler || []).map(function (x) { return x.id; });
      const i = liste.indexOf(m.id);
      for (let k = 1; k <= liste.length; k++) {
        const aday = liste[(i + k) % liste.length];
        if (aday !== m.id && metinBul(aday)) return aday;
      }
      return null;
    }

    function yeniden() {
      const odakI = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.i : undefined;
      // Sonuç ilk kez çiziliyorsa canlandırılır; aynı sonuç yeniden çizilirken (ör. "Doğruları göster") canlandırılmaz
      C.sonucYeni = !!C.sonuc && C.sonuc !== C.sonCizilen;
      C.sonCizilen = C.sonuc;
      govde.textContent = '';
      govde.appendChild(metinAlani());
      if (C.mod === 'surukle' && !C.sonuc) govde.appendChild(havuzEl());
      const e = eylemler();
      if (e) govde.appendChild(e);
      const s = sonucEl();
      if (s) govde.appendChild(s);
      if (odakI !== undefined && !C.sonuc) {
        const yeniOdak = govde.querySelector('[data-i="' + odakI + '"]');
        if (yeniOdak && C.mod !== 'ezber') yeniOdak.focus({ preventScroll: true });
      }
      if (S.parcaSecimiOdak !== undefined) {
        const p = govde.querySelector('.ezb-havuz .ezb-parca');
        if (p) p.focus({ preventScroll: true });
        S.parcaSecimiOdak = undefined;
      }
    }

    // ---------- eylemler
    function siradakiniAc() {
      const toplam = m.tur === 'bosluk' ? m.konumlar.length : 1;
      for (let i = 0; i < toplam; i++) {
        if (!C.acik[i]) {
          C.acik[i] = true;
          const el = govde.querySelector('.ezb-gizli[data-i="' + i + '"]');
          if (el) {
            el.classList.add('acik'); el.setAttribute('aria-pressed', 'true'); el.setAttribute('aria-label', bosluklar(m)[i]);
            el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          }
          sayacGuncelle();
          return;
        }
      }
      bildir('Tüm boşluklar açık. Şimdi "Kendimi Sına" ile deneyin! ✍️');
    }

    function ipucuVer() {
      const i = C.odak || 0;
      if (C.kilit[i]) return;
      const dogru = bosluklar(m)[i];
      const harf = Math.min((C.ipucuHarf[i] || 0) + 1, Math.max(1, dogru.length - 1));
      C.ipucuHarf[i] = harf;
      C.ipucu[i] = true;
      yeniden();
      const g = govde.querySelector('.ezb-bosluk-girdi[data-i="' + i + '"]');
      if (g) g.focus();
    }

    function cevaplariTopla() {
      if (C.mod === 'surukle') return C.yerlesim.map(function (pid) { return pid === null ? '' : C.parcalar[pid].t; });
      const n2 = m.tur === 'bosluk' ? m.konumlar.length : 1;
      const v = [];
      for (let i = 0; i < n2; i++) v.push(C.girdiler[i] || '');
      return v;
    }

    function yerelDegerlendir(cevaplar) {
      let dogrular;
      let sonuclar;
      if (m.tur === 'bosluk') { dogrular = m.cevaplar; sonuclar = dogrular.map(function (d, i) { return esitCevap(cevaplar[i], d); }); }
      else if (C.mod === 'surukle') { dogrular = C.dogrular; sonuclar = dogrular.map(function (d, i) { return esitCevap(cevaplar[i], d); }); }
      else { dogrular = [m.cevap]; sonuclar = [(m.kabul || [m.cevap]).some(function (k) { return esitCevap(cevaplar[0], k); })]; }
      const dogru = sonuclar.filter(Boolean).length;
      return { sonuclar: sonuclar, dogruCevaplar: dogrular, dogru: dogru, toplam: sonuclar.length, yuzde: Math.round(dogru * 100 / (sonuclar.length || 1)), tam: dogru === sonuclar.length };
    }

    function kontrolEt() {
      if (C.sonuc && C.sonuc.bekliyor) return;
      const cevaplar = cevaplariTopla();
      if (!cevaplar.some(function (x) { return String(x).trim(); })) {
        bildir(C.mod === 'surukle' ? 'Önce parçaları boşluklara yerleştirin.' : 'Önce boşlukları doldurun.', 'hata');
        return;
      }
      const sure = Math.round((Date.now() - C.baslangic) / 1000);
      C.sonuc = Object.assign(yerelDegerlendir(cevaplar), { bekliyor: true });
      yeniden();
      const sEl = document.getElementById('ezb-sonuc');
      if (sEl) { sEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); sEl.focus({ preventScroll: true }); }
      const sonuc = C.sonuc;
      const oncekiPuan = (S.veri.profil || {}).toplam || 0;
      function gonder() {
        api('kontrol', { id: m.id, mod: C.mod, cevaplar: cevaplar, ipuclari: Object.keys(C.ipucu).map(Number), sure: sure }).then(function (j) {
          if (j.profil && S.veri) {
            const il = S.veri.profil.ilerleme || {};
            S.veri.profil = Object.assign({}, S.veri.profil, j.profil, { ilerleme: il });
            if (j.ilerleme) il[m.id] = j.ilerleme;
            veriKaydet();
            rozetGuncelle(oncekiPuan);
          }
          Object.assign(sonuc, j, { bekliyor: false, hata: null });
          if (S.calis === C && C.sonuc === sonuc) {
            yeniden();
            if (j.tam) konfeti();
          }
        }).catch(function (e) {
          sonuc.bekliyor = false;
          sonuc.hata = e.message;
          sonuc.yeniden = gonder;
          if (S.calis === C && C.sonuc === sonuc) yeniden();
        });
      }
      gonder();
    }

    function yanlislariTekrarla() {
      const s = C.sonuc;
      s.sonuclar.forEach(function (ok, i) {
        if (ok) C.kilit[i] = true;
        else if (C.mod === 'surukle') { C.yerlesim[i] = null; }
        else C.girdiler[i] = '';
      });
      C.sonuc = null;
      C.dogrulariGoster = false;
      C.baslangic = Date.now();
      if (C.mod === 'surukle') C.aktif = sonrakiBos(0);
      yeniden();
      const ilk = govde.querySelector('.ezb-bosluk-girdi:not([readonly])');
      if (ilk) ilk.focus();
    }

    // ---------- klavye (ezber modu) ve sürükleme olayları
    function tus(e) {
      if (S.calis !== C || C.mod !== 'ezber') return;
      const hedef = e.target;
      if (hedef && (hedef.tagName === 'INPUT' || hedef.tagName === 'TEXTAREA' || hedef.tagName === 'SELECT')) return;
      // Diğer düğmelerde boşluk tuşu düğmenin kendi işini yapar; gizli cevap düğmelerinde "sıradakini aç" olur
      if (hedef && hedef.tagName === 'BUTTON' && !hedef.classList.contains('ezb-gizli') && e.key !== 'ArrowRight') return;
      if (e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); siradakiniAc(); }
    }
    document.addEventListener('keydown', tus);
    S.temizle.push(function () { document.removeEventListener('keydown', tus); });

    govde.addEventListener('pointerdown', function (e) {
      if (C.mod !== 'surukle' || C.sonuc) return;
      const p = e.target.closest('.ezb-parca');
      if (!p || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const pid = Number(p.dataset.p);
      const yer = parcaYeri(pid);
      if (yer >= 0 && C.kilit[yer]) return;
      e.preventDefault();
      const d = { x: e.clientX, y: e.clientY, surukle: false, hayalet: null, hedef: null };
      const kutu = p.getBoundingClientRect();
      const ofX = e.clientX - kutu.left, ofY = e.clientY - kutu.top;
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
        const alt = document.elementFromPoint(ev.clientX, ev.clientY);
        const yuva = alt && alt.closest('.ezb-yuva');
        if (d.hedef && d.hedef !== yuva) d.hedef.classList.remove('uzerinde');
        if (yuva && !C.kilit[yuva.dataset.i]) { yuva.classList.add('uzerinde'); d.hedef = yuva; } else d.hedef = null;
        if (ev.clientY < 70) window.scrollBy(0, -12);
        else if (ev.clientY > window.innerHeight - 70) window.scrollBy(0, 12);
      }
      function birak(ev) {
        document.removeEventListener('pointermove', hareket);
        document.removeEventListener('pointerup', birak);
        document.removeEventListener('pointercancel', birak);
        if (!d.surukle) { parcayaDokun(pid); return; }
        d.hayalet.remove();
        p.classList.remove('surukleniyor');
        const alt = ev.type === 'pointercancel' ? null : document.elementFromPoint(ev.clientX, ev.clientY);
        const yuva = alt && alt.closest('.ezb-yuva');
        if (yuva) yerlestir(pid, Number(yuva.dataset.i));
        else if (alt && alt.closest('.ezb-havuz')) gerial(pid);
        yeniden();
      }
      document.addEventListener('pointermove', hareket, { passive: false });
      document.addEventListener('pointerup', birak);
      document.addEventListener('pointercancel', birak);
    });
    function parcayaDokun(pid) {
      const yer = parcaYeri(pid);
      if (yer >= 0) gerial(pid);
      else {
        let hedef = C.aktif;
        if (hedef === null || hedef < 0 || C.kilit[hedef]) hedef = sonrakiBos(0);
        if (hedef < 0) { bildir('Tüm boşluklar dolu. Değiştirmek için bir parçayı geri alın ya da sürükleyin.'); return; }
        yerlestir(pid, hedef);
      }
      yeniden();
    }
    govde.addEventListener('click', function (e) {
      if (C.mod !== 'surukle' || C.sonuc) return;
      const p = e.target.closest('.ezb-parca');
      if (p) {
        if (e.detail === 0) { S.parcaSecimiOdak = parcaYeri(Number(p.dataset.p)) < 0 ? 1 : undefined; parcayaDokun(Number(p.dataset.p)); } // klavye ile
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
        S.parcaSecimiOdak = 1;
        yeniden();
      }
    });

    modBaslat();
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
      if (!j.gecmis.length) { gecmis.appendChild(h('div', { class: 'ezb-bos-durum' }, 'Henüz çalışma yok. İlk metninizi çözün! 🚀')); return; }
      gecmis.appendChild(tablo(['Tarih', 'Metin', 'Mod', 'Sonuç', 'Puan', 'Süre'], j.gecmis.map(function (g) {
        return [tarihYaz(g.tarih), { kaydir: kisalt(g.baslik, 60) }, g.mod, g.dogru + '/' + g.toplam + ' (%' + g.yuzde + ')', '+' + g.kazanilan + (g.carpan ? ' ' + g.carpan : ''), sureYaz(g.sure)];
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
  function bosTaslak(tur) { return { tur: tur || 'bosluk', adim: 1, id: null, baslik: '', puan: 5, metin: '', isaretliMetin: '', konumlar: [], cevap: '', toplu: '' }; }
  function taslak() { if (!S.E) S.E = depoOku('ezb_taslak') || bosTaslak(); return S.E; }
  function taslakKaydet() { depoYaz('ezb_taslak', S.E); }

  function yonetimYukle() {
    return api('yonetimVeri').then(function (j) { S.yonetim = j; return j; });
  }

  function yonetimEkrani(icerik, sekme) {
    if (sekme) S.yonetimSekme = sekme;
    sekme = S.yonetimSekme;
    const y = S.yonetim;
    const metinSay = y ? y.metinler.length : (S.veri ? S.veri.metinler.length : 0);
    function ozetKutulari() {
      const y2 = S.yonetim;
      return h('div', { class: 'ezb-istatistik' },
        kutu('📚', 'Metin / Soru', sayi(y2 ? y2.metinler.length : metinSay)),
        kutu('👥', 'Katılımcı', y2 ? sayi(y2.kullaniciSayisi) : '…'),
        kutu('✅', 'Toplam Çözüm', y2 ? sayi(y2.puanlar.reduce(function (t, x) { return t + x.cozum; }, 0)) : '…'),
        kutu('🕒', 'Bugün', y2 ? sayi(y2.kayitlar.filter(function (k) { return new Date(k.tarih).toDateString() === new Date().toDateString(); }).length) + ' çözüm' : '…'));
    }
    let ozet = ozetKutulari();
    icerik.appendChild(h('div', { class: 'ezb-calis-ust' },
      h('div', null, h('h1', { class: 'ezb-baslik' }, '⚙️ Yönetim Paneli'), h('p', { class: 'ezb-alt-baslik', style: { marginBottom: '0' } }, 'Metin ekleyin, boşlukları işaretleyin; kaydettiğinizde E-Tabloya yazılır.')),
      h('button', {
        class: 'ezb-dugme kucuk', type: 'button', onclick: function () {
          const b = this; mesgul(b, true, 'Yenileniyor');
          Promise.all([yonetimYukle(), veriYenile()]).then(function () { ciz(); }, function (e) { mesgul(b, false); bildir(e.message, 'hata'); });
        }
      }, '🔄 Yenile')));
    icerik.appendChild(ozet);
    const sekmeler = [['yeni', taslak().id ? '✏️ Düzenle' : '➕ Yeni Ekle'], ['metinler', '📚 Metinler (' + metinSay + ')'], ['kayitlar', '🕒 Son Kayıtlar'], ['puanlar', '🏆 Puanlar']];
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

  function yonetimMetinler(alan) {
    const y = S.yonetim;
    let q = '';
    const liste = h('div');
    alan.appendChild(h('div', { class: 'ezb-araclar' },
      h('div', { class: 'ezb-arama' }, h('input', { class: 'ezb-girdi', type: 'search', placeholder: 'Ara…', 'aria-label': 'Metin ara', oninput: function () { q = aramaSade(this.value); ciz2(); } })),
      h('button', { class: 'ezb-dugme ana', type: 'button', onclick: function () { S.E = bosTaslak(); taslakKaydet(); git('yonetim/yeni'); } }, '➕ Yeni Ekle')));
    alan.appendChild(h('div', { class: 'ezb-kart' }, liste));
    function ciz2() {
      liste.textContent = '';
      const goster = y.metinler.filter(function (m) { return !q || aramaSade(m.baslik + ' ' + m.metin + ' ' + (m.cevap || '')).indexOf(q) >= 0; });
      if (!goster.length) { liste.appendChild(h('div', { class: 'ezb-bos-durum' }, y.metinler.length ? 'Sonuç yok.' : 'Henüz metin yok. "Yeni Ekle" ile başlayın.')); return; }
      goster.slice().reverse().forEach(function (m) {
        const kullanilir = m.tur === 'bosluk' ? m.konumlar.length > 0 : !!m.cevap;
        liste.appendChild(h('div', { class: 'ezb-liste-satiri' },
          h('div', { class: 'ezb-liste-orta' },
            h('h4', { class: 'ezb-tek-satir' }, m.baslik),
            h('div', { class: 'ezb-satir ezb-kucuk' },
              h('span', { class: 'ezb-etiket ' + m.tur }, m.tur === 'bosluk' ? '✏️ ' + m.konumlar.length + ' boşluk' : '❓ Soru'),
              h('span', { class: 'ezb-soluk' }, '⭐ ' + sayi(m.puan) + (m.tur === 'bosluk' ? ' / boşluk' : '')),
              h('span', { class: 'ezb-soluk' }, 'Satır ' + m.satir + (m.eklenme ? ' · ' + tarihYaz(m.eklenme).slice(0, 10) : ''))),
            h('div', { class: 'ezb-soluk ezb-kucuk ezb-tek-satir', style: { marginTop: '4px' } }, kisalt(m.tur === 'soru' ? m.metin + ' → ' + m.cevap : m.metin, 140)),
            (m.uyarilar || []).map(function (u) { return h('div', { class: 'ezb-uyari-yazi' }, '⚠️ ' + u); })),
          h('div', { class: 'ezb-satir' },
            kullanilir ? h('a', { class: 'ezb-dugme kucuk', href: '#/calis/' + encodeURIComponent(m.id), title: 'Katılımcı gibi dene' }, '▶') : null,
            h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: function () { duzenle(m); } }, '✏️ Düzenle'),
            h('button', {
              class: 'ezb-dugme kucuk tehlike', type: 'button', 'aria-label': 'Sil: ' + m.baslik, onclick: function () {
                const b = this;
                onayla('Silinsin mi?', '"' + m.baslik + '" E-Tablodan (satır ' + m.satir + ') silinecek. Bu geri alınamaz.', '🗑️ Sil', true).then(function (ok) {
                  if (!ok) return;
                  mesgul(b, true, '');
                  api('metinSil', { id: m.id }).then(function () {
                    bildir('Silindi.', 'basari');
                    return Promise.all([yonetimYukle(), veriYenile()]);
                  }).then(function () { ciz(); }, function (e) { mesgul(b, false); bildir(e.message, 'hata'); });
                });
              }
            }, '🗑️'))));
      });
    }
    ciz2();
  }

  function duzenle(m) {
    S.E = bosTaslak(m.tur);
    Object.assign(S.E, { id: m.id, baslik: m.baslik, puan: m.puan, metin: m.metin });
    if (m.tur === 'bosluk') { S.E.konumlar = m.konumlar.map(function (k) { return k.slice(); }); S.E.isaretliMetin = m.metin; S.E.adim = 2; }
    else S.E.cevap = (m.kabul && m.kabul.length ? m.kabul : [m.cevap]).join(' | ');
    taslakKaydet();
    git('yonetim/yeni');
  }

  function yonetimKayitlar(alan) {
    const k = S.yonetim.kayitlar;
    if (!k.length) { alan.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, 'Henüz kayıt yok. Katılımcılar çözdükçe burada (ve E-Tablodaki "Kayıtlar" sayfasında) görünür.')); return; }
    alan.appendChild(tablo(['Tarih', 'Kişi', 'Metin', 'Mod', 'Sonuç', 'Puan', 'Süre'], k.map(function (x) {
      return [tarihYaz(x.tarih), x.ad || x.kullanici, { kaydir: kisalt(x.baslik, 50) }, x.mod, x.dogru + '/' + x.toplam + ' (%' + x.yuzde + ')', '+' + x.kazanilan + ' ' + x.carpan, sureYaz(x.sure)];
    })));
  }

  function yonetimPuanlar(alan) {
    const p = S.yonetim.puanlar;
    if (!p.length) { alan.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, 'Henüz puan alan katılımcı yok.')); return; }
    alan.appendChild(tablo(['Sıra', 'Ad', 'Kullanıcı', 'Puan', 'Çözüm', 'Doğru', 'Yanlış', 'Başarı', 'Seri', 'En İyi', 'Son Etkinlik'], p.map(function (x) {
      return [x.sira + '.', x.ad || '—', x.kullanici, sayi(x.toplam), x.cozum, x.dogru, x.yanlis, '%' + x.basari, x.seri, x.enIyiSeri, tarihYaz(x.son)];
    })));
  }

  // ---------- metin ekleme / düzenleme
  function editor(alan) {
    const E = taslak();
    const tur = h('div', { class: 'ezb-sekmeler', role: 'tablist', 'aria-label': 'Tür', style: { marginBottom: '16px' } },
      [['bosluk', '✏️ Boşluk Doldurma'], ['soru', '❓ Soru-Cevap'], ['toplu', '📋 Toplu Soru']].map(function (t) {
        return h('button', {
          type: 'button', role: 'tab', class: E.tur === t[0] ? 'secili' : '', 'aria-selected': String(E.tur === t[0]),
          disabled: E.id && E.tur !== t[0] ? true : null,
          onclick: function () { E.tur = t[0]; taslakKaydet(); ciz(); }
        }, t[1]);
      }));
    const kart = h('div', { class: 'ezb-kart' });
    if (E.id) {
      kart.appendChild(h('div', { class: 'ezb-bilgi-kutusu', style: { marginTop: '0', marginBottom: '14px' } },
        '✏️ Var olan kaydı düzenliyorsunuz: ', h('b', null, E.baslik), ' ',
        h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: function () { S.E = bosTaslak(); taslakKaydet(); ciz(); } }, 'Vazgeç, yeni ekle')));
    }
    kart.appendChild(tur);
    alan.appendChild(kart);
    if (E.tur === 'soru') soruEditoru(kart, E);
    else if (E.tur === 'toplu') topluEditoru(kart, E);
    else boslukEditoru(kart, E);
  }

  function alanYap(etiket, girdi, ipucu) {
    const id = 'ezb-a-' + Math.random().toString(36).slice(2, 8);
    girdi.id = id;
    return h('div', { class: 'ezb-alan' }, h('label', { for: id }, etiket), girdi, ipucu ? h('div', { class: 'ezb-ipucu-yazi' }, ipucu) : null);
  }
  function baslikPuanAlanlari(E, puanEtiketi) {
    return h('div', { class: 'ezb-izgara-2' },
      alanYap('Başlık (A sütunu)', h('input', { class: 'ezb-girdi', maxlength: '300', placeholder: 'ör. İstiklal Marşı 1. kıta', value: E.baslik, oninput: function () { E.baslik = this.value; taslakKaydet(); } })),
      alanYap(puanEtiketi, h('input', { class: 'ezb-girdi', type: 'number', min: '1', max: '10000', step: '1', inputmode: 'numeric', value: E.puan, oninput: function () { E.puan = Number(this.value) || 0; taslakKaydet(); ozetGuncelle(); } })));
  }
  let ozetGuncelle = function () {};

  function kaydetSonrasi(mesaj) {
    bildir(mesaj, 'basari');
    const tur = S.E.tur;
    S.E = bosTaslak(tur);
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
      kart.appendChild(baslikPuanAlanlari(E, 'Boşluk başına puan (D sütunu)'));
      kart.appendChild(alanYap('Metin (B sütunu)', metin, 'Bir sonraki adımda boşluk olacak kelimelerin üzerini çizerek işaretleyeceksiniz.'));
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

    // 2. adım: işaretleme
    let onizleme = false;
    const isaretAlani = h('div', { class: 'ezb-isaret-alani', 'aria-label': 'İşaretleme alanı: boşluk yapılacak kelimelere tıklayın ya da seçin' });
    const liste = h('div', { class: 'ezb-bosluk-listesi', 'aria-live': 'polite' });
    const ozet = h('div', { class: 'ezb-soluk' });
    const secimDugmesi = h('button', { class: 'ezb-dugme ana ezb-secim-dugmesi', type: 'button', style: { display: 'none' }, onmousedown: function (e) { e.preventDefault(); }, onclick: function () { secimdenBosluk(); } }, '✂️ Seçimi boşluk yap');
    const onizlemeDugmesi = h('button', { class: 'ezb-dugme kucuk', type: 'button', onclick: function () { onizleme = !onizleme; this.textContent = onizleme ? '✏️ İşaretlemeye Dön' : '👁️ Katılımcı Önizlemesi'; isaretCiz(); } }, '👁️ Katılımcı Önizlemesi');

    kart.appendChild(baslikPuanAlanlari(E, 'Boşluk başına puan (D sütunu)'));
    kart.appendChild(h('div', { class: 'ezb-isaret-ust' },
      h('div', null, h('b', null, '🖍️ Boşluk olacak yerlerin üzerini çizin'),
        h('div', { class: 'ezb-soluk ezb-kucuk' }, 'Kelimeye tıklayın ya da birden fazla kelimeyi fareyle/parmağınızla seçin. İşaretliye tıklarsanız kaldırılır.')),
      h('div', { class: 'ezb-satir' }, onizlemeDugmesi,
        h('button', { class: 'ezb-dugme kucuk tehlike', type: 'button', onclick: function () { if (!E.konumlar.length) return; onayla('Tüm işaretler kaldırılsın mı?', E.konumlar.length + ' boşluk kaldırılacak.', 'Kaldır', true).then(function (ok) { if (ok) { E.konumlar = []; taslakKaydet(); isaretCiz(); } }); } }, '🧽 Temizle'))));
    kart.appendChild(isaretAlani);
    kart.appendChild(liste);
    kart.appendChild(h('div', { class: 'ezb-ozet-cubugu' },
      h('button', { class: 'ezb-dugme', type: 'button', onclick: function () { E.adim = 1; taslakKaydet(); ciz(); } }, '← Metni Düzenle'),
      ozet,
      h('button', { class: 'ezb-dugme basari', type: 'button', onclick: kaydet }, '✅ Onayla ve Kaydet')));
    document.body.appendChild(secimDugmesi);
    S.temizle.push(function () { secimDugmesi.remove(); document.removeEventListener('selectionchange', secimDegisti); });

    ozetGuncelle = function () {
      const n = E.konumlar.length, p = Number(E.puan) || 0;
      ozet.textContent = n ? n + ' boşluk · boşluk başına ' + p + ' puan · toplam ' + sayi(n * p) + ' puan' : 'Henüz boşluk işaretlenmedi';
    };

    function isaretCiz() {
      isaretAlani.textContent = '';
      const t = E.metin;
      let bas = 0;
      E.konumlar.forEach(function (k, bi) {
        if (k[0] > bas) tokenEkle(isaretAlani, t, bas, k[0]);
        if (onizleme) {
          isaretAlani.appendChild(h('span', { class: 'ezb-bosluk-girdi', style: { display: 'inline-block', minWidth: Math.max(4, Math.ceil((k[1] - k[0]) * 1.1)) + 'ch' } }, ' '));
        } else {
          const isaret = h('mark', { class: 'ezb-isaret', 'data-b': bi, title: 'Kaldırmak için tıklayın' });
          tokenEkle(isaret, t, k[0], k[1]);
          isaretAlani.appendChild(isaret);
        }
        bas = k[1];
      });
      if (bas < t.length) tokenEkle(isaretAlani, t, bas, t.length);
      liste.textContent = '';
      E.konumlar.forEach(function (k, bi) {
        liste.appendChild(h('span', { class: 'ezb-bosluk-cip' }, h('small', null, (bi + 1) + '.'), kisalt(t.slice(k[0], k[1]), 40),
          h('button', { type: 'button', 'aria-label': (bi + 1) + '. boşluğu kaldır', onclick: function () { E.konumlar.splice(bi, 1); taslakKaydet(); isaretCiz(); } }, '✕')));
      });
      ozetGuncelle();
    }
    function tokenEkle(ebeveyn, t, s, e) {
      const re = /[\p{L}\p{N}\p{M}]+|[^\p{L}\p{N}\p{M}]+/gu;
      const parca = t.slice(s, e);
      let x;
      while ((x = re.exec(parca))) {
        const sp = document.createElement('span');
        sp.textContent = x[0];
        sp.dataset.s = s + x.index;
        if (harfMi(x[0].charAt(0))) sp.className = 'ezb-tk';
        ebeveyn.appendChild(sp);
      }
    }
    function ofset(dugum, off) {
      if (dugum.nodeType === 3) {
        const sp = dugum.parentNode;
        return sp && sp.dataset && sp.dataset.s !== undefined ? Number(sp.dataset.s) + off : null;
      }
      if (dugum.dataset && dugum.dataset.s !== undefined) return Number(dugum.dataset.s) + (off > 0 ? dugum.textContent.length : 0);
      const cocuk = dugum.childNodes[off];
      if (cocuk) {
        const ilk = cocuk.nodeType === 1 ? (cocuk.dataset.s !== undefined ? cocuk : cocuk.querySelector('[data-s]')) : null;
        if (ilk) return Number(ilk.dataset.s);
      }
      const hepsi = dugum.querySelectorAll ? dugum.querySelectorAll('[data-s]') : [];
      if (hepsi.length) { const son = hepsi[hepsi.length - 1]; return Number(son.dataset.s) + son.textContent.length; }
      return null;
    }
    function boslukEkle(s, e) {
      const t = E.metin;
      while (s < e && !harfMi(t.charAt(s))) s++;
      while (e > s && !harfMi(t.charAt(e - 1))) e--;
      if (s >= e) return false;
      while (s > 0 && harfMi(t.charAt(s - 1))) s--;
      while (e < t.length && harfMi(t.charAt(e))) e++;
      if (t.slice(s, e).indexOf('|') >= 0) { bildir('Boşluk "|" işareti içeremez.', 'hata'); return false; }
      E.konumlar = E.konumlar.filter(function (k) { return k[1] <= s || k[0] >= e; });
      E.konumlar.push([s, e]);
      E.konumlar.sort(function (a, b) { return a[0] - b[0]; });
      taslakKaydet();
      isaretCiz();
      return true;
    }
    function secimdenBosluk() {
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount || sel.isCollapsed) return false;
      const r = sel.getRangeAt(0);
      if (!isaretAlani.contains(r.commonAncestorContainer)) return false;
      const s = ofset(r.startContainer, r.startOffset), e = ofset(r.endContainer, r.endOffset);
      sel.removeAllRanges();
      secimDugmesi.style.display = 'none';
      if (s === null || e === null || e <= s) return false;
      return boslukEkle(s, e);
    }
    function secimDegisti() {
      const sel = window.getSelection();
      const goster = !onizleme && sel && sel.rangeCount && !sel.isCollapsed && isaretAlani.contains(sel.getRangeAt(0).commonAncestorContainer);
      secimDugmesi.style.display = goster ? '' : 'none';
    }
    document.addEventListener('selectionchange', secimDegisti);
    let yeniSecim = false;
    isaretAlani.addEventListener('mouseup', function () {
      // Seçim boşluğa çevrildiyse hemen ardından gelebilecek "click" yok sayılır (DOM yenilendiği için çoğu zaman hiç gelmez)
      if (!onizleme && secimdenBosluk()) { yeniSecim = true; setTimeout(function () { yeniSecim = false; }, 0); }
    });
    isaretAlani.addEventListener('click', function (e) {
      if (yeniSecim) { yeniSecim = false; return; }
      if (onizleme) return;
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) return;
      const isaret = e.target.closest('.ezb-isaret');
      if (isaret) { E.konumlar.splice(Number(isaret.dataset.b), 1); taslakKaydet(); isaretCiz(); return; }
      const tk = e.target.closest('.ezb-tk');
      if (tk) { const s = Number(tk.dataset.s); boslukEkle(s, s + tk.textContent.length); }
    });

    function kaydet() {
      if (!E.konumlar.length) { bildir('En az bir boşluk işaretleyin.', 'hata'); return; }
      const p = Number(E.puan) || 5;
      const icerik = h('div', null,
        h('p', null, h('b', null, E.baslik || 'Başlıksız'), ' — ', E.konumlar.length + ' boşluk, boşluk başına ' + p + ' puan (toplam ' + (E.konumlar.length * p) + ').'),
        h('p', null, 'Boşluklar: ', E.konumlar.map(function (k) { return E.metin.slice(k[0], k[1]); }).join(' | ')),
        h('p', null, E.id ? 'E-Tablodaki satır güncellenecek.' : 'E-Tablonun "Metinler" sayfasına yeni satır olarak yazılacak.'));
      onayla(E.id ? 'Değişiklikler kaydedilsin mi?' : 'Onaylıyor musunuz?', icerik, '✅ Onayla ve Kaydet').then(function (ok) {
        if (!ok) return;
        const dugme = kart.querySelector('.ezb-dugme.basari');
        mesgul(dugme, true, 'Kaydediliyor…');
        api('metinKaydet', { metin: { id: E.id, tur: 'bosluk', baslik: E.baslik, puan: p, metin: E.metin, konumlar: E.konumlar } }).then(function () {
          kaydetSonrasi('✅ Kaydedildi! E-Tabloya yazıldı, katılımcılar artık görebilir.');
        }, function (e) { mesgul(dugme, false); bildir(e.message, 'hata'); });
      });
    }
    isaretCiz();
  }

  function soruEditoru(kart, E) {
    const soru = h('textarea', { class: 'ezb-metin-kutu', style: { minHeight: '110px' }, placeholder: 'ör. Türkiye Büyük Millet Meclisi hangi tarihte açıldı?', value: E.metin, oninput: function () { E.metin = this.value; taslakKaydet(); } });
    const cevap = h('input', { class: 'ezb-girdi', placeholder: 'ör. 23 Nisan 1920', value: E.cevap, oninput: function () { E.cevap = this.value; taslakKaydet(); } });
    kart.appendChild(baslikPuanAlanlari(E, 'Sorunun puanı (D sütunu)'));
    kart.appendChild(alanYap('Soru (B sütunu)', soru));
    kart.appendChild(alanYap('Cevap (C sütunu)', cevap, 'Birden fazla doğru cevap kabul edilecekse | ile ayırın: 23 Nisan 1920 | 23.04.1920'));
    const dugme = h('button', {
      class: 'ezb-dugme basari', type: 'button', onclick: function () {
        if (!E.metin.trim()) { bildir('Soruyu yazın.', 'hata'); soru.focus(); return; }
        if (!E.cevap.trim()) { bildir('Cevabı yazın.', 'hata'); cevap.focus(); return; }
        onayla('Onaylıyor musunuz?', h('div', null, h('p', null, h('b', null, 'Soru: '), E.metin), h('p', null, h('b', null, 'Cevap: '), E.cevap), h('p', null, 'Puan: ' + (Number(E.puan) || 5))), '✅ Onayla ve Kaydet').then(function (ok) {
          if (!ok) return;
          mesgul(dugme, true, 'Kaydediliyor…');
          api('metinKaydet', { metin: { id: E.id, tur: 'soru', baslik: E.baslik, puan: Number(E.puan) || 5, metin: E.metin, cevap: E.cevap } }).then(function () {
            kaydetSonrasi('✅ Soru kaydedildi! E-Tabloya yazıldı.');
          }, function (e) { mesgul(dugme, false); bildir(e.message, 'hata'); });
        });
      }
    }, '✅ Onayla ve Kaydet');
    kart.appendChild(h('div', { class: 'ezb-eylemler' }, h('span', { class: 'ezb-bosluk-esnek' }), dugme));
  }

  function topluCoz(yazi) {
    return String(yazi || '').split(/\r?\n/).map(function (s) {
      if (!s.trim()) return null;
      let i = s.indexOf('\t'), uz = 1;
      if (i < 0) { i = s.indexOf('='); uz = 1; }
      if (i < 0) return { hata: s };
      return { soru: s.slice(0, i).trim(), cevap: s.slice(i + uz).trim() };
    }).filter(Boolean);
  }

  function topluEditoru(kart, E) {
    const onizleme = h('div');
    const kutu2 = h('textarea', {
      class: 'ezb-metin-kutu', value: E.toplu,
      placeholder: 'Türkiye\'nin başkenti neresidir? = Ankara\nSuyun kimyasal formülü nedir? = H2O\nİstiklal Marşı\'nın şairi kimdir? = Mehmet Akif Ersoy',
      oninput: function () { E.toplu = this.value; taslakKaydet(); goster(); }
    });
    kart.appendChild(baslikPuanAlanlari(E, 'Soru başına puan (D sütunu)'));
    kart.appendChild(alanYap('Sorular — her satıra bir soru', kutu2, 'Biçim: Soru = Cevap. Excel\'den iki sütunu (soru, cevap) kopyalayıp yapıştırabilirsiniz. Hepsi aynı başlıkla ayrı satırlara yazılır.'));
    kart.appendChild(onizleme);
    const dugme = h('button', {
      class: 'ezb-dugme basari', type: 'button', onclick: function () {
        const s = topluCoz(E.toplu).filter(function (x) { return x.soru && x.cevap; });
        if (!s.length) { bildir('Geçerli satır yok. Her satıra "Soru = Cevap" yazın.', 'hata'); return; }
        onayla(s.length + ' soru kaydedilsin mi?', 'Hepsi "' + (E.baslik || 'Sorular') + '" başlığıyla, soru başına ' + (Number(E.puan) || 5) + ' puan olarak E-Tabloya yazılacak.', '✅ Onayla ve Kaydet').then(function (ok) {
          if (!ok) return;
          mesgul(dugme, true, 'Kaydediliyor…');
          api('topluKaydet', { baslik: E.baslik, puan: Number(E.puan) || 5, sorular: s }).then(function (j) {
            kaydetSonrasi('✅ ' + j.eklenen + ' soru E-Tabloya yazıldı.');
          }, function (e) { mesgul(dugme, false); bildir(e.message, 'hata'); });
        });
      }
    }, '✅ Onayla ve Kaydet');
    kart.appendChild(h('div', { class: 'ezb-eylemler' }, h('span', { class: 'ezb-bosluk-esnek' }), dugme));
    function goster() {
      onizleme.textContent = '';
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
