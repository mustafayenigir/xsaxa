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
    tamamlama: { ad: 'Cümleyi tamamlayın', ikon: '✍️', aciklama: 'Metnin tamamına bakmadan yazarak mükemmel bir şekilde öğrenin!' }
  };

  const S = {
    oturum: depoOku('aye_oturum'),
    veri: null,
    temizle: [],
    sonRota: '',
    yonetim: null,
    secim: {}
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
  function ayetAdi(no) { return /^\d+$/.test(no) ? no + '. ayet' : no; }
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
  function ilerlemeAl(b, no) {
    const il = (S.veri && S.veri.ilerleme) || {};
    return il[b.anahtar + '|' + sade(no)] || null;
  }
  function esik() { return (S.veri && S.veri.ayarlar && S.veri.ayarlar.ezberEsigi) || 90; }
  /** 'yeni' | 'calisildi' | 'ezber' */
  function ayetDurumu(b, no) {
    const x = ilerlemeAl(b, no);
    if (!x) return 'yeni';
    return x[1] >= esik() ? 'ezber' : 'calisildi';
  }
  function bolumOzeti(b) {
    let ezber = 0, calisildi = 0;
    b.ayetler.forEach(function (a) { const d = ayetDurumu(b, a.no); if (d === 'ezber') ezber++; if (d !== 'yeni') calisildi++; });
    return { ezber: ezber, calisildi: calisildi, toplam: b.ayetler.length };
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
      veriKaydet();
      const ad = rota().ad;
      const yaziyor = document.activeElement && document.activeElement.closest &&
        document.activeElement.closest('input, textarea, .ezb-isaret-alani');
      // Çalışma ya da işaretleme sürerken ekran yeniden çizilmez
      if ((bekliyordu || ad === 'bolumler' || ad === 'bolum') && !yaziyor) ciz();
      return j;
    }).catch(function (e) {
      if (e.kod !== 'oturum') bildir(e.message, 'hata');
    });
  }

  function oturumuKapat(mesaj) {
    if (S.oturum) depoYaz('aye_veri_' + S.oturum.kullanici, null);
    S.oturum = null; S.veri = null; S.yonetim = null; S.secim = {};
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
    const aktif = ad === 'bolum' || ad === 'calis' ? 'bolumler' : ad;
    const icerik = iskelet(aktif);
    if (!S.veri) { icerik.appendChild(yukleniyor('İçerik yükleniyor…')); return; }
    if (ad === 'bolum') bolumEkrani(icerik, r.p[0]);
    else if (ad === 'calis') calismaEkrani(icerik, r.p[0], r.p[1], r.p[2]);
    else if (ad === 'calismalarim') calismalarimEkrani(icerik);
    else if (ad === 'yonetim' && yonetici()) yonetimEkrani(icerik, r.p[0], r.p[1]);
    else if (ad === 'kisiler' && yonetici()) kisilerEkrani(icerik);
    else anaSayfa(icerik);
  }

  function menuOgeleri() {
    if (yonetici()) return [['bolumler', '📖', 'Bölümler'], ['yonetim', '✏️', 'Boşluklar'], ['kisiler', '👥', 'Katılımcılar']];
    return [['bolumler', '📖', 'Bölümler'], ['calismalarim', '🕒', 'Çalışmalarım']];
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
      yonetici() ? h('span', { class: 'ezb-rozet-puan', title: 'Yönetici olarak giriş yaptınız' }, '🛡️ Yönetici') : null,
      okumaDugmesi(),
      temaDugmesi(),
      h('button', { class: 'ezb-dugme kucuk', type: 'button', title: 'Çıkış yap', onclick: cikisSor }, '⎋', h('span', { class: 'ezb-cikis-yazi' }, ' Çıkış'))
    );
    const icerik = h('main', { class: 'ezb-icerik', id: 'ezb-icerik' });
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
    icerik.appendChild(h('div', { class: 'aye-bolum-ust' },
      h('h2', { class: 'ezb-baslik' }, '📖 Bölümler'),
      h('p', { class: 'ezb-alt-baslik' }, liste.length
        ? 'Bir bölüm seçin, ezberleyeceğiniz ayet aralığını işaretleyin ve çalışmaya başlayın.'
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
      const yuzde = o.toplam ? Math.round(o.ezber * 100 / o.toplam) : 0;
      return h('a', { class: 'ezb-kart aye-bolum-karti', href: '#/' + yol('bolum', b.anahtar), 'data-bolum': b.anahtar },
        h('span', { class: 'aye-bolum-no', 'aria-hidden': 'true', dir: 'auto' }, /^\d+$/.test(b.ad) ? b.ad : b.ad.slice(0, 2)),
        h('span', { class: 'aye-bolum-govde' },
          h('b', { class: 'aye-bolum-ad', dir: 'auto' }, bolumAdi(b)),
          h('small', { class: 'ezb-soluk' }, b.ayetler.length + ' ayet' + (o.calisildi ? ' · ' + o.ezber + ' ezberlendi · ' + o.calisildi + ' çalışıldı' : '')),
          h('span', { class: 'ezb-cubuk yesil', title: '%' + yuzde + ' ezberlendi' }, h('span', { style: { width: yuzde + '%' } })),
          b.ayetler.length <= 60 ? h('span', { class: 'aye-noktalar', 'aria-hidden': 'true' }, b.ayetler.map(function (a) {
            return h('i', { class: ayetDurumu(b, a.no) });
          })) : null),
        h('span', { class: 'aye-ok', 'aria-hidden': 'true' }, '›'));
    })));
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
      h('div', { class: 'aye-lejant ezb-kucuk ezb-soluk' },
        h('span', null, h('i', { class: 'yeni' }), 'Çalışılmadı'),
        h('span', null, h('i', { class: 'calisildi' }), 'Çalışıldı'),
        h('span', null, h('i', { class: 'ezber' }), 'Ezberlendi (%' + esik() + '+)'))));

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
        const sinif = ['aye-ayet-dugme', ayetDurumu(b, a.no)];
        if (icinde) sinif.push('secili');
        if (x && (i === x.bas || i === x.son) && icinde) sinif.push('uc');
        if (i === bekleyen) sinif.push('bekliyor');
        const il = ilerlemeAl(b, a.no);
        izgara.appendChild(h('button', {
          type: 'button', class: sinif.join(' '), 'data-i': i, 'aria-pressed': String(!!icinde),
          title: ayetAdi(a.no) + (il ? ' · son %' + il[1] + ' · ' + il[0] + ' kez çalışıldı' : ' · henüz çalışılmadı'),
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

  function bulunamadi(icerik, yazi) {
    icerik.appendChild(h('a', { class: 'ezb-geri', href: '#/' }, '← Bölümler'));
    icerik.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('div', { class: 'ezb-buyuk-ikon' }, '🔎'), h('p', null, yazi)));
  }

  // ------------------------------------------------------------------ çalışma ekranı
  function calismaEkrani(icerik, anahtar, aralik, tur) {
    const b = bolumBul(anahtar);
    const ar = b && aralikCoz(b, aralik || '');
    if (!b || !ar || !CALISMALAR[tur]) { bulunamadi(icerik, 'Bu çalışma bulunamadı. Bölümden yeniden seçin.'); return; }
    const ayetler = b.ayetler.slice(ar[0], ar[1] + 1);
    const c = CALISMALAR[tur];
    if (!yonetici()) depoYaz('aye_son_' + S.oturum.kullanici, { anahtar: b.anahtar, aralik: aralik, tur: tur });
    secimYaz(b, { bas: ar[0], son: ar[1] });

    icerik.appendChild(h('a', { class: 'ezb-geri', href: '#/' + yol('bolum', b.anahtar) }, '← ' + bolumAdi(b)));
    const ilerlemeCubugu = h('span', { style: { width: '0%' } });
    const sayac = h('span', { class: 'aye-sayac' });
    icerik.appendChild(h('div', { class: 'aye-calis-ust' },
      h('div', null,
        h('h1', { class: 'ezb-baslik' }, c.ikon + ' ' + c.ad),
        h('p', { class: 'ezb-alt-baslik' }, h('span', { dir: 'auto' }, bolumAdi(b)), ' · ' + aralikYazisi(b, ar[0], ar[1]))),
      sayac));
    icerik.appendChild(h('div', { class: 'ezb-cubuk aye-calis-cubuk' }, ilerlemeCubugu));
    const govde = h('div', { class: 'aye-calis-govde' });
    icerik.appendChild(govde);

    const baslama = Date.now();
    const C = {
      b: b, ayetler: ayetler, tur: tur, govde: govde,
      ilerle: function (n, t, yazi) {
        ilerlemeCubugu.style.width = (t ? Math.round(n * 100 / t) : 0) + '%';
        sayac.textContent = yazi || (n + ' / ' + t);
      },
      bitir: function (sonuc) { sonuc.sure = Math.round((Date.now() - baslama) / 1000); sonucEkrani(icerik, C, sonuc, aralik); }
    };
    if (tur === 'bosluk') boslukCalismasi(C);
    else if (tur === 'siralama') siralamaCalismasi(C);
    else tamamlamaCalismasi(C);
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
    const renk = yuzde >= esik() ? 'var(--basari)' : yuzde >= 60 ? 'var(--uyari)' : 'var(--hata)';
    C.govde.textContent = '';
    C.ilerle(1, 1, '✓ Bitti');
    const digerleri = Object.keys(CALISMALAR).filter(function (k) { return k !== C.tur && (k !== 'siralama' || siraKelimeSayisi(C.ayetler) >= 2); });
    C.govde.appendChild(h('div', { class: 'ezb-kart aye-sonuc' },
      h('div', { class: 'ezb-halka', style: { '--yuzde': yuzde, '--halka-renk': renk } }, h('b', null, '%' + yuzde)),
      h('h2', { class: 'aye-sonuc-baslik' }, baslik),
      h('p', { class: 'ezb-soluk' }, s.dogru + ' / ' + s.toplam + ' doğru · ' + sureYaz(s.sure)),
      s.ayetSonuclari.length > 1 ? h('div', { class: 'aye-ayet-sonuclari' }, s.ayetSonuclari.map(function (x) {
        const y = x.t ? Math.round(x.d * 100 / x.t) : 0;
        return h('span', { class: 'aye-ayet-sonuc ' + renkSinifi(y) }, h('b', null, x.a), ' %' + y);
      })) : null,
      s.yanlislar && s.yanlislar.length ? h('p', { class: 'aye-zorlanilan', dir: 'auto' }, h('b', null, 'Tekrar bakın: '), s.yanlislar.join(' · ')) : null,
      durum,
      h('div', { class: 'aye-sonuc-dugmeler' },
        h('button', { class: 'ezb-dugme ana', type: 'button', onclick: function () { ciz(); } }, '🔁 Tekrar dene'),
        digerleri.map(function (k) {
          return h('a', { class: 'ezb-dugme', href: '#/' + yol('calis', b.anahtar, aralik, k) }, CALISMALAR[k].ikon + ' ' + CALISMALAR[k].ad);
        }),
        h('a', { class: 'ezb-dugme', href: '#/' + yol('bolum', b.anahtar) }, '↔ Aralığı değiştir'))));
    if (yuzde >= esik()) konfeti();
    kaydet();

    function kaydet() {
      durum.textContent = '💾 Çalışmalarım\'a kaydediliyor…';
      durum.className = 'aye-kayit-durumu ezb-kucuk';
      api('calismaKaydet', {
        bolum: b.anahtar, ayetler: C.ayetler.map(function (a) { return a.no; }), tur: C.tur,
        dogru: s.dogru, toplam: s.toplam, sure: s.sure, ayetSonuclari: s.ayetSonuclari, ayrinti: s.ayrinti
      }).then(function (j) {
        if (j.kaydedilmedi) { durum.textContent = '🛡️ Yönetici denemesi kaydedilmez.'; return; }
        if (S.veri && j.ilerleme) { S.veri.ilerleme = j.ilerleme; veriKaydet(); }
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

  // ------------------------------------------------------------------ çalışmalarım
  function calismalarimEkrani(icerik) {
    let ezber = 0, calisilan = 0;
    const il = (S.veri && S.veri.ilerleme) || {};
    Object.keys(il).forEach(function (k) { calisilan++; if (il[k][1] >= esik()) ezber++; });
    icerik.appendChild(h('h1', { class: 'ezb-baslik' }, '🕒 Çalışmalarım'));
    icerik.appendChild(h('p', { class: 'ezb-alt-baslik' }, 'Geçmiş ezber çalışmalarınız. Bir çalışmaya dokunarak aynı aralığı yeniden çalışabilirsiniz.'));
    icerik.appendChild(h('div', { class: 'aye-ozet-kutulari' },
      ozetKutusu('📚', calisilan, 'Çalışılan ayet'),
      ozetKutusu('✅', ezber, 'Ezberlenen ayet (%' + esik() + '+)'),
      ozetKutusu('🧩', h('span', { id: 'aye-calisma-sayisi' }, '…'), 'Çalışma')));
    const liste = h('div', { class: 'aye-gecmis' }, yukleniyor('Çalışmalar yükleniyor…'));
    icerik.appendChild(liste);
    api('calismalarim').then(function (j) {
      if (!document.body.contains(liste)) return;
      const sayac = document.getElementById('aye-calisma-sayisi');
      if (sayac) sayac.textContent = sayi(j.liste.length) + (j.liste.length >= 300 ? '+' : '');
      gecmisCiz(liste, j.liste, false);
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

    let secili = -1, harfler = [];
    const isaretAlani = h('div', { class: 'ezb-isaret-alani aye-isaret', dir: 'auto', 'aria-label': 'İşaretleme alanı: kelimeye dokunun ya da basılı tutup harf harf seçin' });
    const inceAyar = h('div', { class: 'ezb-ince-ayar', role: 'toolbar', 'aria-label': 'Seçili boşluğu harf harf ayarla', style: { display: 'none' } });
    const liste = h('div', { class: 'ezb-bosluk-listesi', 'aria-live': 'polite' });
    const ozet = h('div', { class: 'ezb-soluk' });
    const dokunmatik = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    const kaydetDugme = h('button', { class: 'ezb-dugme basari', type: 'button', onclick: function () { kaydet(false); } }, '💾 Kaydet');
    const sonrakiDugme = sonraki ? h('button', { class: 'ezb-dugme ana', type: 'button', onclick: function () { kaydet(true); } }, 'Kaydet ve sonraki ayet →') : null;

    kart.appendChild(h('div', { class: 'ezb-isaret-ust' },
      h('div', null, h('b', null, '🖍️ Boşluk olacak yerleri işaretleyin'),
        h('div', { class: 'ezb-soluk ezb-kucuk' }, dokunmatik
          ? 'Kelimeye dokunun: tamamı işaretlenir. Kelimenin bir kısmı için harfe basılı tutun, parmağınızı kaydırarak harf harf seçin. İşaretliye dokunursanız harf harf daraltıp genişletebilirsiniz.'
          : 'Kelimeye tıklayın: tamamı işaretlenir. Kelimenin bir kısmı için fareyle harf harf sürükleyerek seçin. İşaretliye tıklarsanız harf harf daraltıp genişletebilirsiniz.')),
      h('button', { class: 'ezb-dugme kucuk tehlike', type: 'button', onclick: function () { if (!E.konumlar.length) return; E.konumlar = []; secili = -1; degisti = true; isaretCiz(); } }, '🧽 Temizle')));
    kart.appendChild(isaretAlani);
    kart.appendChild(inceAyar);
    kart.appendChild(liste);
    kart.appendChild(h('div', { class: 'ezb-ozet-cubugu' },
      onceki ? h('a', { class: 'ezb-dugme', href: '#/' + yol('yonetim', b.anahtar, onceki.no) }, '← ' + ayetAdi(onceki.no)) : h('span'),
      ozet, kaydetDugme, sonrakiDugme));

    function ozetGuncelle() {
      const n = E.konumlar.length;
      ozet.textContent = n ? n + ' boşluk seçildi' + (degisti ? ' · kaydedilmedi' : '') : 'Boşluk seçilmedi → site otomatik seçer' + (degisti ? ' · kaydedilmedi' : '');
    }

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
          h('button', { type: 'button', 'aria-label': (bi + 1) + '. boşluğu kaldır', onclick: function () { E.konumlar.splice(bi, 1); secili = -1; degisti = true; isaretCiz(); } }, '✕')));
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
      inceAyar.appendChild(dugme('kaldir', '🗑️ Kaldır', 'Bu boşluğu kaldır', function () { E.konumlar.splice(secili, 1); secili = -1; degisti = true; isaretCiz(); }, 'tehlike'));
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
      degisti = true;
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
      degisti = true;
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
        else { mesgul(d, false); isaretCiz(); }
      }, function (e) { mesgul(d, false); bildir(e.message, 'hata'); });
    }
    isaretCiz();
  }

  // ------------------------------------------------------------------ yönetici: katılımcılar
  function kisilerEkrani(icerik) {
    yonetimYukle(icerik, function () {
      const Y = S.yonetim;
      icerik.appendChild(h('div', { class: 'aye-bolum-ust aye-yonetim-ust' },
        h('div', null, h('h1', { class: 'ezb-baslik' }, '👥 Katılımcılar'),
          h('p', { class: 'ezb-alt-baslik' }, 'Katılımcıların ilerlemesi ve son çalışmalar. Hesapları E-Tablodaki "Kullanıcılar" sayfasından yönetirsiniz.')),
        h('button', { class: 'ezb-dugme', type: 'button', onclick: function () { S.yonetim = null; ciz(); } }, '🔄 Yenile')));
      if (!Y.kisiler.length) icerik.appendChild(h('div', { class: 'ezb-kart ezb-bos-durum' }, h('p', null, 'Henüz çalışma yapan katılımcı yok.')));
      else {
        icerik.appendChild(h('div', { class: 'ezb-kart ezb-tablo-sarmal' }, h('table', { class: 'ezb-tablo' },
          h('thead', null, h('tr', null, ['Katılımcı', 'Çalışma', 'Çalışılan ayet', 'Ezberlenen', 'Son çalışma'].map(function (x) { return h('th', null, x); }))),
          h('tbody', null, Y.kisiler.map(function (k) {
            return h('tr', null, h('td', null, h('b', null, k.ad || k.kullanici), h('div', { class: 'ezb-soluk ezb-kucuk' }, k.kullanici)),
              h('td', null, sayi(k.calisma)), h('td', null, sayi(k.calisilan)), h('td', null, sayi(k.ezber)), h('td', null, k.son));
          })))));
      }
      icerik.appendChild(h('h2', { class: 'ezb-h2 aye-ara-baslik' }, '🕒 Son çalışmalar'));
      const liste = h('div', { class: 'aye-gecmis' }, yukleniyor());
      icerik.appendChild(liste);
      api('calismalarim').then(function (j) { gecmisCiz(liste, j.liste.slice(0, 100), true); },
        function (e) { liste.textContent = e.message; });
    });
  }

  // ------------------------------------------------------------------ başlat
  ciz();
  if (S.oturum) veriYenile();
})();
