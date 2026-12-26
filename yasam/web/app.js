/* Yaşam Ağacı — ana uygulama: giriş, sayfalar, takvim, günlük, Balıklarım, profil. */
(function () {
  'use strict';
  var el = UI.el, tost = UI.tost;
  var $ = function (id) { return document.getElementById(id); };

  // ================================================================ tarih yardımcıları
  var AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var GUNLER = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
  var GUN_KISA = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
  function iki(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate()); }
  function tarihten(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function gunNo(d) { return (d.getDay() + 6) % 7 + 1; }          // 1 = Pazartesi
  function gunEkle(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function bugun() { return iso(new Date()); }
  function uzunTarih(s) { var d = tarihten(s); return d.getDate() + ' ' + AYLAR[d.getMonth()] + ' ' + d.getFullYear() + ' ' + GUNLER[gunNo(d) - 1]; }
  function kisaTarih(s) { var d = tarihten(s); return d.getDate() + ' ' + AYLAR[d.getMonth()]; }
  function dakika(saat) { if (!saat) return -1; var p = saat.split(':'); return +p[0] * 60 + +p[1]; }
  function saatAraligi(o) { return o.start ? o.start + (o.end ? ' – ' + o.end : '') : 'Gün boyu'; }
  function gunlerYazi(days) {
    if (!days) return '';
    var s = days.join(',');
    if (s === '1,2,3,4,5,6,7') return 'Her gün';
    if (s === '1,2,3,4,5') return 'Hafta içi her gün';
    if (s === '6,7') return 'Hafta sonları';
    return 'Her ' + days.map(function (d) { return GUNLER[d - 1]; }).join(', ');
  }
  function bugunMu(s) { return s === bugun(); }

  // ================================================================ durum
  var hesap = P.al('hesap');            // { code, uuid, pwd, ad }
  var ayar = Object.assign({ olcek: 100, tema: 'sistem', parmak: false, takvimMod: 'hafta' }, P.al('ayarlar') || {});
  var veri = null;                       // sunucudan son ana sayfa verisi
  var kilitli = true, gizlenme = 0, iceride = false;
  var guncelleme = null;

  function ayarYaz() { P.yaz('ayarlar', ayar); }
  function K(k) { return 'u:' + (hesap ? hesap.code : '_') + ':' + k; }   // kişiye özel yerel anahtar
  function hepsi(on) { return P.hepsi(K(on)); }

  function api(eylem, ek) {
    var b = Object.assign({ action: eylem, app: P.tur === 'pc' ? 'w' : 'a' }, ek || {});
    if (hesap && eylem !== 'check' && eylem !== 'register' && eylem !== 'relogin') { b.code = hesap.code; b.uuid = hesap.uuid; b.pwd = hesap.pwd; }
    return P.post(b);
  }

  // ================================================================ tema / yazı boyutu
  var sistemKoyu = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function temaUygula() {
    var sk = sistemKoyuZorla !== null ? sistemKoyuZorla : !!(sistemKoyu && sistemKoyu.matches);
    var koyu = ayar.tema === 'koyu' || (ayar.tema === 'sistem' && sk);
    document.documentElement.setAttribute('data-tema', koyu ? 'koyu' : 'acik');
    document.documentElement.style.setProperty('--olcek', String((ayar.olcek || 100) / 100));
  }
  var sistemKoyuZorla = null;   // Android uygulaması sistem temasını kendisi bildirir
  window.yasamSistemKoyu = function (k) { sistemKoyuZorla = !!k; temaUygula(); };
  if (sistemKoyu && sistemKoyu.addEventListener) sistemKoyu.addEventListener('change', temaUygula);
  temaUygula();

  // ================================================================ giriş (Kitap girişine benzer)
  var adim = 'kod';
  var bekleyen = P.al('bekleyen');      // { code, ad, sifreVar }
  var parmakSoruldu = false;

  function adimBelirle() {
    if (hesap && hesap.uuid) return 'gir';
    if (bekleyen) return bekleyen.sifreVar ? 'eski' : 'yeni';
    return 'kod';
  }
  function mesaj(m, hata) { var e = $('k-mesaj'); e.textContent = m || ''; e.className = 'k-mesaj' + (hata ? ' hata' : ''); }
  function adimGoster(a, m, hata) {
    adim = a;
    $('kilit').hidden = false; $('kabuk').hidden = true;
    var ad = (hesap && hesap.ad) || (bekleyen && bekleyen.ad) || '';
    var ilkAd = ad.split(' ')[0];
    var baslik = { kod: 'Hoş geldiniz', yeni: 'Şifre oluşturun', eski: 'Şifrenizi girin', gir: ilkAd ? 'Merhaba ' + ilkAd : 'Tekrar hoş geldiniz' }[a];
    var bilgi = {
      kod: 'Size verilen giriş numarasını yazın.',
      yeni: (ilkAd ? 'Merhaba ' + ilkAd + '! ' : '') + 'Her girişte kullanacağınız şifreyi belirleyin (en az 4 karakter). Unutursanız yönetimden öğrenebilirsiniz.',
      eski: (ilkAd ? ilkAd + ', b' : 'B') + 'u giriş numarası için daha önce şifre oluşturulmuş. Şifrenizi yazın.',
      gir: '',
    }[a];
    $('k-baslik').textContent = baslik;
    $('k-bilgi').textContent = bilgi; $('k-bilgi').hidden = !bilgi;
    $('k-kod').hidden = a !== 'kod';
    $('k-sifre').hidden = a === 'kod';
    $('k-sifre2').hidden = a !== 'yeni';
    $('k-sifre').value = ''; $('k-sifre2').value = '';
    $('k-giris').textContent = { kod: 'Devam', yeni: 'Şifreyi kaydet', eski: 'Giriş', gir: 'Giriş' }[a];
    $('k-alt').hidden = a === 'kod';
    $('k-alt').textContent = a === 'gir' ? 'Başka giriş numarasıyla gir' : 'Başka giriş numarası';
    var parmak = a === 'gir' && ayar.parmak && P.parmakVar();
    $('k-parmak').hidden = !parmak;
    mesaj(m, hata);
    setTimeout(function () { var i = a === 'kod' ? $('k-kod') : $('k-sifre'); try { i.focus(); } catch (e) {} }, 80);
    if (parmak && !parmakSoruldu) { parmakSoruldu = true; setTimeout(parmakIleGir, 350); }
  }
  function mesgul(m) { $('k-giris').disabled = m; $('k-parmak').disabled = m; if (m) mesaj('Bekleyin…'); }
  function hataMetni(r) {
    if (!r) return 'İnternet bağlantısı yok gibi görünüyor ya da sunucuya ulaşılamadı.';
    return {
      invalid: 'Bu giriş numarası listede bulunamadı. Size numarayı veren kişiye başvurun.',
      passive: 'Bu hesap şu an kullanıma kapalı. Size numarayı veren kişiye başvurun.',
      busy: 'Şu an çok fazla deneme var, biraz sonra tekrar deneyin.',
      wrong: 'Şifre yanlış.',
      bad_password: 'Şifre 4 ile 40 karakter arasında olmalı.',
    }[r.error] || 'Sunucuya ulaşılamadı, biraz sonra tekrar deneyin.';
  }
  function eylem() {
    if ($('k-giris').disabled) return;
    if (adim === 'kod') return kodGonder();
    if (adim === 'yeni') return sifreOlustur();
    if (adim === 'eski') return eskiSifre();
    return gir();
  }
  function kodGonder() {
    var kod = $('k-kod').value.trim();
    if (kod.length < 2) return mesaj('Giriş numaranızı yazın.', true);
    mesgul(true);
    api('check', { code: kod }).then(function (r) {
      mesgul(false);
      if (!r || !r.ok) return mesaj(hataMetni(r), true);
      bekleyen = { code: kod, ad: r.name || '', sifreVar: !!r.hasPassword };
      P.yaz('bekleyen', bekleyen);
      adimGoster(bekleyen.sifreVar ? 'eski' : 'yeni');
    });
  }
  function sifreOlustur() {
    var s1 = $('k-sifre').value, s2 = $('k-sifre2').value;
    if (s1.length < 4) return mesaj('Şifre en az 4 karakter olmalı.', true);
    if (s1 !== s2) return mesaj('Şifreler aynı değil.', true);
    mesgul(true);
    api('register', { code: bekleyen.code, pwd: s1 }).then(function (r) {
      mesgul(false);
      if (r && r.ok) return girisTamam(r, s1, true);
      if (r && r.error === 'has_password') { bekleyen.sifreVar = true; P.yaz('bekleyen', bekleyen); return adimGoster('eski', 'Bu numara için şifre zaten belirlenmiş. Şifrenizi girin.'); }
      if (r && r.error === 'invalid') { sifirla(); return adimGoster('kod', hataMetni(r), true); }
      mesaj(hataMetni(r), true);
    });
  }
  function eskiSifre() {
    var s = $('k-sifre').value;
    if (!s) return mesaj('Şifrenizi yazın.', true);
    mesgul(true);
    api('relogin', { code: bekleyen.code, pwd: s }).then(function (r) {
      mesgul(false);
      if (r && r.ok) return girisTamam(r, s, false);
      if (r && r.error === 'no_password') { bekleyen.sifreVar = false; P.yaz('bekleyen', bekleyen); return adimGoster('yeni'); }
      if (r && r.error === 'invalid') { sifirla(); return adimGoster('kod', hataMetni(r), true); }
      mesaj(hataMetni(r), true);
    });
  }
  function girisTamam(r, sifre, yeniKayit) {
    hesap = { code: String(bekleyen.code).trim().toLocaleUpperCase('tr'), uuid: r.uuid, pwd: sifre, ad: r.name || bekleyen.ad || '' };
    P.yaz('hesap', hesap);
    P.sil('bekleyen'); bekleyen = null;
    if (P.parmakVar() && !ayar.parmak) {
      UI.onay('Bundan sonra parmak izinizle girmek ister misiniz? (Ayarlar\'dan değiştirebilirsiniz)', 'Evet', 'Hayır').then(function (e) {
        if (!e) return kilidiAc(true);
        P.parmak('Parmak izinizi okutun').then(function (p) {
          if (p && p.ok) { ayar.parmak = true; ayarYaz(); }
          kilidiAc(true);
        });
      });
      return;
    }
    kilidiAc(!yeniKayit);
  }
  function gir() {
    var s = $('k-sifre').value;
    if (!s) return mesaj('Şifrenizi yazın.', true);
    if (s === hesap.pwd) { kilidiAc(true); return; }
    // Şifre yönetimde değişmiş olabilir: sunucuya sor
    mesgul(true);
    api('relogin', { code: hesap.code, pwd: s, uuid: hesap.uuid }).then(function (r) {
      mesgul(false);
      if (r && r.ok) { hesap.pwd = s; hesap.uuid = r.uuid; hesap.ad = r.name || hesap.ad; P.yaz('hesap', hesap); return kilidiAc(true); }
      if (!r) return mesaj('Şifre yanlış ya da internet yok.', true);
      mesaj(hataMetni(r), true);
    });
  }
  function parmakIleGir() {
    if (adim !== 'gir' || !kilitli) return;
    P.parmak('Yaşam Ağacı\'na giriş').then(function (r) { if (r && r.ok && adim === 'gir' && kilitli) kilidiAc(true); });
  }
  function sifirla() {
    if (Editor.Dikte.hedef) Editor.Dikte.durdur();
    hesap = null; bekleyen = null; veri = null;
    P.sil('hesap'); P.sil('bekleyen');
    ayar.parmak = false; ayarYaz();
  }
  $('k-giris').addEventListener('click', eylem);
  ['k-kod', 'k-sifre', 'k-sifre2'].forEach(function (id) {
    $(id).addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      if (id === 'k-sifre' && adim === 'yeni') { $('k-sifre2').focus(); return; }
      eylem();
    });
  });
  $('k-parmak').addEventListener('click', parmakIleGir);
  $('k-alt').addEventListener('click', function () {
    if (adim === 'gir') {
      UI.onay('Bu cihazdan çıkış yapılsın mı? Başka giriş numarasıyla girebilirsiniz. (Günlük, notlar ve balıklarınız hesabınızda saklı; aynı numarayla girince geri gelir.)', 'Çıkış yap').then(function (e) {
        if (!e) return;
        sifirla(); adimGoster('kod');
      });
      return;
    }
    sifirla(); adimGoster('kod');
  });

  // ================================================================ kabuk ve sayfa yönetimi
  var yigin = [];
  var aktifEditor = null, acikNot = null;
  var SAYFALAR = {};

  function kilidiAc(sunucuyaBildir) {
    kilitli = false;
    $('kilit').hidden = true; $('kabuk').hidden = false;
    veri = P.al(K('ev'));
    kkSekmeGuncelle();
    sekme('ana');
    yenile(true);
    kayitlariGetir();
    Esitle.gonder();
    DocEsitle.planla(3000);
    if (sunucuyaBildir) api('login').then(function (r) { if (r && r.error === 'auth') oturumReddedildi(); });
    Editor.Dikte.bekleyenleriAl();
    guncellemeyeBak(false);
  }
  function kilitle(m) {
    kilitli = true;
    kkOkumaBitir(); kkBalonKapat();
    if (aktifEditor) { aktifEditor.kapat(); aktifEditor = null; }
    if (aktifOynatici) { try { aktifOynatici.yokEt(); } catch (e) {} aktifOynatici = null; }
    if (yuzen) yuzen.goster(false);
    Medya.siyahEkran(false);
    UI.ustPencereyiKapat();
    parmakSoruldu = false;
    adimGoster(adimBelirle(), m);
  }
  function oturumReddedildi() {
    // Şifre değişmiş ya da hesap başka cihazda açılmış: güncel şifreyle tekrar girsin
    if (!hesap) return;
    bekleyen = { code: hesap.code, ad: hesap.ad, sifreVar: true };
    P.yaz('bekleyen', bekleyen);
    hesap = null; P.sil('hesap');
    kilitli = true;
    adimGoster('eski', 'Şifreniz değişmiş olabilir. Güncel şifrenizle tekrar girin.', true);
  }

  function sekme(ad) { yigin = [{ sayfa: ad }]; ciz(); }
  function git(sayfa, param) { if (yigin.length) yigin[yigin.length - 1].kaydirma = window.scrollY; yigin.push({ sayfa: sayfa, param: param }); ciz(); }
  function geri() {
    if (znMenuKapat) return znMenuKapat();
    if (UI.ustPencereyiKapat()) return true;
    if (kilitli) { cikisSor(); return true; }
    if (yigin.length > 1) { yigin.pop(); ciz(true); return true; }
    if (yigin[0].sayfa !== 'ana') { sekme('ana'); return true; }
    cikisSor();
    return true;
  }
  function cikisSor() {
    UI.onay('Uygulamadan çıkmak istediğinizden emin misiniz?', 'Çık', 'Vazgeç').then(function (e) { if (e) P.cik(); });
  }
  window.yasamGeri = function () { return geri(); };
  $('u-geri').addEventListener('click', geri);
  document.querySelectorAll('#alt button').forEach(function (b) {
    b.addEventListener('click', function () {
      var ad = b.getAttribute('data-sayfa');
      if (yigin.length === 1 && yigin[0].sayfa === ad) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      sekme(ad);
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !kilitli && !e.defaultPrevented) geri();
  });

  function ciz(geriDonus) {
    if (znMenuKapat) znMenuKapat();
    kkOkumaBitir(); kkBalonKapat(); kkSecimBosalt = null;
    if (aktifEditor) { aktifEditor.kapat(); aktifEditor = null; }
    if (aktifOynatici) { try { aktifOynatici.yokEt(); } catch (e) {} aktifOynatici = null; }
    if (aktifGoruntu) { try { aktifGoruntu.yokEt(); } catch (e) {} aktifGoruntu = null; }
    Medya.siyahEkran(false);
    acikNot = null;
    eskiAkv = aktifAkv; aktifAkv = null;
    eskiVitrin = aktifVitrin; aktifVitrin = null;
    var s = yigin[yigin.length - 1];
    var t = SAYFALAR[s.sayfa];
    var kap = $('icerik');
    kap.textContent = '';
    var sag = $('u-sag');
    sag.textContent = '';
    $('ust').classList.toggle('alt-sayfa', yigin.length > 1);
    $('kabuk').classList.toggle('alt-yok', !!t.altYok);
    kap.classList.toggle('genis', !!(s.param && s.param.medya) || (s.sayfa === 'takvim' && !!znAktif() && !znDikey()));
    var sekmeAdi = yigin[0].sayfa;
    document.querySelectorAll('#alt button').forEach(function (b) { b.classList.toggle('secili', b.getAttribute('data-sayfa') === sekmeAdi); });
    $('u-baslik').textContent = typeof t.baslik === 'function' ? t.baslik(s.param) : t.baslik;
    t.ciz(kap, s.param, sag);
    yuzenGuncelle();
    if (eskiAkv) { try { eskiAkv.nesne.yokEt(); } catch (e) {} eskiAkv = null; }
    if (eskiVitrin) { try { eskiVitrin.nesne.yokEt(); } catch (e) {} eskiVitrin = null; }
    window.scrollTo(0, geriDonus ? (s.kaydirma || 0) : 0);
  }
  function yenidenCiz() { if (!kilitli && yigin.length) { var y = window.scrollY; ciz(); window.scrollTo(0, y); } }

  function ustDugme(sag, svgYol, baslik, tik) {
    var b = el('button', 'ikon-dugme');
    b.type = 'button'; b.title = baslik; b.setAttribute('aria-label', baslik);
    b.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + svgYol + '"/></svg>';
    b.addEventListener('click', tik);
    sag.appendChild(b);
    return b;
  }
  var IKON = {
    yenile: 'M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z',
    word: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6zm-1.2 16h-1.5l-1.3-4.9L8.7 18H7.2L5.4 11h1.5l1.1 4.9 1.3-4.9h1.4l1.3 4.9 1.1-4.9h1.5l-1.8 7zM13 9V3.5L18.5 9H13z',
    sil: 'M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
    doc: 'M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-2 14H7v-2h10v2zm0-4H7v-2h10v2zm0-4H7V7h10v2z',
    duzenle: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
    takvim: 'M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10z',
  };

  // ================================================================ sunucu verisi
  var yenileniyor = false, sonYenileme = 0;
  function yenile(sessiz) {
    if (!hesap || yenileniyor) return;
    yenileniyor = true;
    api('home').then(function (r) {
      yenileniyor = false;
      if (r && r.ok) {
        veri = r; sonYenileme = Date.now();
        P.yaz(K('ev'), r);
        kkSekmeGuncelle();
        if (r.name && hesap.ad !== r.name) { hesap.ad = r.name; P.yaz('hesap', hesap); }
        if (r.akvaryum) akvaryumSunucudan(r.akvaryum);
        var s = yigin.length && yigin[yigin.length - 1].sayfa;
        if (s === 'ana' || s === 'takvim') yenidenCiz();
        if (!sessiz) tost('Güncellendi');
        return;
      }
      if (r && r.error === 'auth') return oturumReddedildi();
      if (!sessiz) tost(r ? 'Sunucuya ulaşılamadı.' : 'İnternet yok; son kaydedilen bilgiler gösteriliyor.');
    });
  }

  // ================================================================ Excel'e kaydetme (günlük, eğitim notları, balıklar)
  // Her değişiklik önce cihaza yazılır (hızlı, internetsiz de çalışır), sonra sırayla Excel'e gönderilir.
  function sunucuKaydi(yerel, kayit) {
    var k = yerel.slice(K('').length), tur = k.charAt(0), ad = k.slice(2);
    if (k.charAt(1) !== ':') return null;
    if (tur === 'g') return { tur: 'g', veri: kayit ? { tarih: ad, html: kayit.html, metin: Editor.satirliMetin(kayit.html) } : { tarih: ad } };
    if (tur === 'e') {
      if (!kayit) return { tur: 'e', veri: { anahtar: ad } };
      var v = { anahtar: ad, baslik: kayit.baslik || '', alt: kayit.alt || '', tarih: kayit.tarih || '', saat: kayit.saat || '', zoom: kayit.zoom || '' };
      if (kayit.hedef === 'doc') {
        if (!kayit.doc) return null;                         // önce Google Doküman açılsın, sonra buluta linki gider
        v.html = ''; v.metin = kayit.doc.link;
        v.doclar = {}; v.doclar[CIHAZ] = { id: kayit.doc.id, link: kayit.doc.link };
      } else { v.html = kayit.html; v.metin = Editor.satirliMetin(kayit.html); }
      return { tur: 'e', veri: v };
    }
    if (tur === 'b') return { tur: 'b', veri: kayit ? { id: ad, ad: kayit.ad || '', soyad: kayit.soyad || '', tel: kayit.tel || '', emoji: kayit.emoji || '🐟',
      eklendi: kayit.eklendi || '', notlar: kayit.notlar || [], durum: kayit.durum || '', egitimler: kayit.egitimler || [] } : { id: ad } };
    if (tur === 'k') return { tur: 'k', veri: kayit ? { id: ad, tarih: kayit.date || '', gunler: kayit.days || [], start: kayit.start || '', end: kayit.end || '',
      title: kayit.title || '', zoom: kayit.zoom || '', desc: kayit.desc || '', dosyalar: kayit.dosyalar || [] } : { id: ad } };
    if (tur === 'y') return { tur: 'y', veri: { tarih: ad, isler: kayit ? (kayit.isler || []).map(function (x) { return { metin: x.metin, bitti: !!x.bitti }; }) : [] } };
    if (tur === 'a' && kayit) return { tur: 'a', veri: { tema: kayit.tema || '', son: kayit.son || '', toplam: kayit.toplam || 0, seri: kayit.seri || 0 } };
    if (tur === 'v') {                               // Kutsal Kitaplar: bir bölümün renk / notları
      var kv = kkAnahtarCoz(ad);
      return { tur: 'kk', veri: { kitap: kv.kitap, bolum: kv.bolum, ayetler: kayit ? (kayit.ayetler || {}) : {} } };
    }
    if (tur === 'o') {                               // Kutsal Kitaplar: okuma süresi
      var ko = kkAnahtarCoz(ad);
      return { tur: 'ko', veri: { kitap: ko.kitap, bolum: ko.bolum, saniye: kayit ? kayit.saniye || 0 : 0, son: kayit ? kayit.son || '' : '' } };
    }
    if (tur === 'z') {
      if (!kayit) return { tur: 'z', veri: { id: ad } };
      var zk = znKayit(ad), ozet = '';
      try { ozet = zk ? znOzet(zk) : ''; } catch (e) {}
      return { tur: 'z', veri: { id: ad, yil: kayit.yil || '', motto: kayit.motto || '', yilAdi: kayit.yilAdi || '', gorevler: kayit.gorevler || [], kural: kayit.kural || 'hepsi',
        hedef: kayit.hedef || 4, renk: kayit.renk || '', tikler: kayit.tikler || {}, sayac: kayit.sayac || 0, olusturma: kayit.olusturma || '', ozet: ozet } };
    }
    return null;
  }
  var GEREKEN_SURUM = { k: 7, a: 7, y: 9, z: 11, kk: 12, ko: 12 };   // dosyalar (k) Excel kodu 10 ister; eski kod dosyaları yok sayar, eğitim yine kaydedilir     // bu kayıt türlerini tanıyan en eski Excel kodu
  var Esitle = {
    zaman: 0, gidiyor: false, eskiSunucu: false, zEski: false, zDene: 0, eskiTur: {},
    kuyruk: function () { return (hesap && P.al(K('kuyruk'))) || {}; },
    yaz: function (q) { P.yaz(K('kuyruk'), q); },
    // Excel'de olduğu doğrulanmış kayıtlar (başka cihazda silinenleri anlamak için)
    onayli: function () { return (hesap && P.al(K('excelde'))) || {}; },
    onayYaz: function (o) { P.yaz(K('excelde'), o); },
    ekle: function (yerel, kayit) {
      if (!hesap) return;
      var x = sunucuKaydi(yerel, kayit);
      if (!x) return;
      var q = this.kuyruk();
      x.sil = !kayit;
      x.surum = ((q[yerel] && q[yerel].surum) || 0) + 1;
      q[yerel] = x;
      this.yaz(q);
      Editor.esitlemeDurumu(yerel, 'bekliyor');
      this.planla(2500);
    },
    planla: function (ms) {
      var hedef = Date.now() + ms;
      if (this.zaman && this.hedef <= hedef) return;     // yazarken sürekli ertelenmesin
      clearTimeout(this.zaman);
      var self = this;
      this.hedef = hedef;
      this.zaman = setTimeout(function () { self.zaman = 0; self.gonder(); }, ms);
    },
    gonder: function (elle) {
      if (this.gidiyor || !hesap) return;
      var q = this.kuyruk(), self0 = this;
      if (this.zEski && Date.now() > this.zDene) this.zEski = false;      // arada bir yeniden dene
      var ad = Object.keys(q).filter(function (a) { return !(self0.zEski && q[a].tur === 'z') && !(self0.eskiTur[q[a].tur] > Date.now()); })[0];
      if (!ad) return;
      var x = q[ad], self = this;
      this.gidiyor = true;
      api('kayitYaz', { tur: x.tur, veri: x.veri, sil: !!x.sil }).then(function (r) {
        self.gidiyor = false;
        if (r && r.ok) {
          self.eskiSunucuDegil();
          if (x.tur === 'z' && self.zEski) { self.zEski = false; yenidenCiz(); }
          var q2 = self.kuyruk();
          if (q2[ad] && q2[ad].surum === x.surum) { delete q2[ad]; self.yaz(q2); }
          var o = self.onayli();
          if (x.sil) delete o[ad]; else o[ad] = 1;
          self.onayYaz(o);
          Editor.esitlemeDurumu(ad, q2[ad] ? 'bekliyor' : 'tamam');
          if (elle && !Object.keys(q2).length) { tost('Gönderildi ✓'); yenidenCiz(); }
          self.planla(100);
          return;
        }
        if (r && r.error === 'auth') { oturumReddedildi(); return; }
        if (r && r.error === 'kapali') {                 // izin kaldırılmış: bu kayıt gönderilmez, diğerleri beklemesin
          var qk = self.kuyruk(); delete qk[ad]; self.yaz(qk); self.planla(100); return;
        }
        if (r && r.error === 'bad_request') {
          // Ya Excel kodu eski (yeni sürüm dağıtılmamış) ya da kayıt bozuk: sunucuya sor
          api('surum').then(function (s) {
            if (s && s.ok && (s.surum || 0) >= (GEREKEN_SURUM[x.tur] || 0)) {
              var q3 = self.kuyruk(); delete q3[ad]; self.yaz(q3); self.planla(100);  // gerçekten bozuk kayıt
            } else if (s && (s.ok || s.error === 'bad_request') && (x.tur === 'kk' || x.tur === 'ko')) {
              self.eskiTur[x.tur] = Date.now() + 15 * 60000;     // Excel kodu henüz güncellenmemiş: sonra yeniden dener
              self.planla(100);
            } else if (s && (s.ok || s.error === 'bad_request') && x.tur === 'z') {
              // Excel kodu mottoları henüz tanımıyor: mottolar cihazda kalsın, diğer kayıtlar beklemesin
              if (!self.zEski) { self.zEski = true; yenidenCiz(); }
              self.zDene = Date.now() + 15 * 60000;
              self.planla(100);
            } else if (s && (s.ok || s.error === 'bad_request')) {
              self.eskiSunucuOldu();
              Editor.esitlemeDurumu(ad, 'eski');
              if (elle) tost('Şu an gönderilemiyor; yazdıklarınız kaybolmaz.', 4000);
              self.planla(120000);
            } else self.planla(30000);
          });
          return;
        }
        Editor.esitlemeDurumu(ad, 'hata');
        if (elle) tost('İnternet yok gibi görünüyor; bağlanınca gönderilecek.');
        self.planla(30000);
      });
    },
    eskiSunucuOldu: function () { if (!this.eskiSunucu) { this.eskiSunucu = true; yenidenCiz(); } },
    eskiSunucuDegil: function () { if (this.eskiSunucu) { this.eskiSunucu = false; yenidenCiz(); } },
  };
  Editor.onKayit = function (anahtar, kayit) {
    if (kayit && kayit.hedef === 'doc') { DocEsitle.ekle(anahtar); return; }
    Esitle.ekle(anahtar, kayit);
  };

  // ================================================================ GOOGLE DOKÜMAN (Drive) — notu kişinin kendi Drive'ına yazar
  var CIHAZ = P.tur === 'android' ? 'telefon' : 'bilgisayar';
  var CIHAZ_AD = { bilgisayar: '💻 Bilgisayar', telefon: '📱 Telefon' };
  /** Doküman'lı not: her cihaz kendi Doküman'ını yazar (bilgisayar ve telefon ayrı dosya). Eski tek dosyalı kayıtları çevirir. */
  function docDuzelt(k) {
    if (!k || k.doclar || !k.doc) return k;
    k.doclar = { bilgisayar: { id: k.doc.id, link: k.doc.link } };
    if (CIHAZ !== 'bilgisayar') { k.doc = null; k.html = ''; }
    return k;
  }
  function docVar(k) { return !!(k && (k.doc || (k.doclar && Object.keys(k.doclar).length))); }
  Drive.kur({
    ayarAl: function () { return hesap ? P.al(K('drive')) : null; },
    ayarYaz: function (a) { if (hesap) P.yaz(K('drive'), a); },
  });
  function driveBagli() { return Drive.destek() && !!Drive.ayar().bagli; }
  var DocEsitle = {
    zaman: 0, gidiyor: false,
    kuyruk: function () { return (hesap && P.al(K('dockuyruk'))) || {}; },
    ekle: function (anahtar) {
      var q = this.kuyruk(); q[anahtar] = 1; P.yaz(K('dockuyruk'), q);
      Editor.esitlemeDurumu(anahtar, 'doc-bekliyor');
      var dd = docDurumlari[anahtar];
      if (!dd || dd.durum !== 'gidiyor') docDurumYaz(anahtar, 'bekliyor');
      this.planla(4000);
    },
    planla: function (ms) {
      clearTimeout(this.zaman);
      var self = this;
      this.zaman = setTimeout(function () { self.zaman = 0; self.gonder(); }, ms);
    },
    gonder: function () {
      if (this.gidiyor || !hesap) return;
      var q = this.kuyruk(), anahtar = Object.keys(q)[0], self = this;
      if (!anahtar) return;
      var k = docDuzelt(P.al(anahtar));
      function bitir() { var q2 = self.kuyruk(); delete q2[anahtar]; P.yaz(K('dockuyruk'), q2); self.planla(200); }
      if (!k || k.hedef !== 'doc') { bitir(); return; }
      if (!driveBagli()) { Editor.esitlemeDurumu(anahtar, 'doc-bagli-degil'); docDurumYaz(anahtar, 'bagli-degil'); return; }
      this.gidiyor = true;
      var giden = k.html;
      docDurumYaz(anahtar, 'gidiyor');
      notuDokumanaYaz(anahtar, k).then(function (r) {
        self.gidiyor = false;
        var durumBilgi = { foto: r.foto, eksik: r.fotoEksik, kalan: r.kalan, klasor: r.klasor, zaman: Date.parse(r.zaman) || Date.now() };
        var k2 = docDuzelt(P.al(anahtar));
        if (!k2) { docDurumYaz(anahtar, r.fotoEksik ? 'foto-hata' : 'tamam', durumBilgi); bitir(); return; }
        var eski = k2.doc || {};
        k2.doc = { id: r.id, link: r.link, ad: r.ad, zaman: r.zaman };
        k2.doclar = k2.doclar || {}; k2.doclar[CIHAZ] = { id: r.id, link: r.link };
        P.yaz(anahtar, k2);
        if (eski.id !== r.id || eski.link !== r.link || !eski.excelde) { k2.doc.excelde = 1; P.yaz(anahtar, k2); Esitle.ekle(anahtar, k2); }
        docDurumYaz(anahtar, r.fotoEksik ? 'foto-hata' : 'tamam', durumBilgi);   // kayıt yazıldıktan sonra: "Aç" düğmesi linki görsün
        if (k2.html === giden || k2.html === r.html) bitir(); else self.planla(1500);
        Editor.esitlemeDurumu(anahtar, 'doc-tamam');
        if (window.__docLinkGeldi) window.__docLinkGeldi(anahtar);
      }, function (e) {
        self.gidiyor = false;
        if (e && (e.kod === 'izin' || e.kod === 'izin_gerek')) { Editor.esitlemeDurumu(anahtar, 'doc-izin'); docDurumYaz(anahtar, 'izin'); return; }
        Editor.esitlemeDurumu(anahtar, 'hata');
        docDurumYaz(anahtar, 'hata', { mesaj: e && e.kod === 'ag' ? 'İnternet yok' : '' });
        self.planla(e && e.kod === 'ag' ? 30000 : 60000);
      });
    },
  };
  // ---- Doküman'a giden notların durumu (not sayfasındaki "Gönder ✅" düğmesi)
  var docDurumlari = {};
  function docDurumYaz(anahtar, durum, ek) {
    docDurumlari[anahtar] = Object.assign({ durum: durum, zaman: Date.now() }, ek || {});
    if (window.__docDurum) window.__docDurum(anahtar);
  }
  /**
   * Notu Google Doküman'a yazar. Fotoğraflı not Word (.docx) olarak gönderilir; Google onu Doküman'a çevirir,
   * böylece fotoğraflar belgenin içinde kalır (ayrıca paylaşılmaz). Olmazsa yazı fotoğrafsız gönderilir.
   */
  function fotoSayisi(html) { return (String(html || '').match(/<img[^>]+src="data:image\/(png|jpe?g);base64,/gi) || []).length; }
  function fotosuz(html) { return String(html || '').replace(/<img[^>]*src="data:image[^"]*"[^>]*>/g, ''); }
  function cihazEki() { return CIHAZ === 'telefon' ? 'Telefon' : 'Bilgisayar'; }
  /** Başka yerden yapıştırılıp yalnızca adresi gelen fotoğrafları nota gömer ve notu günceller. */
  function notResimleriniGom(anahtar, html) {
    if (!/<img/i.test(html || '')) return Promise.resolve({ html: html, gomulen: 0, kalan: 0 });
    return Editor.resimleriGom(html, 1600).then(function (g) {
      if (g.gomulen) { var m = P.al(anahtar); if (m && m.html === html) { m.html = g.html; P.yaz(anahtar, m); } }
      return g;
    }, function () { return { html: html, gomulen: 0, kalan: 0 }; });
  }
  function izIsareti(t) { var h = 0x811c9dc5; for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36) + t.length.toString(36); }
  /** Nottaki fotoğrafları günün "Fotoğraflar" klasörüne de koyar (bir kez; yalnızca sahibi görür). */
  function fotolariKlasoreKoy(anahtar, html, tarih, baslik) {
    var srcler = [];
    String(html || '').replace(/src="(data:image\/(?:png|jpe?g);base64,[^"]+)"/g, function (_, x) { if (srcler.indexOf(x) < 0) srcler.push(x); return ''; });
    if (!srcler.length) return Promise.resolve({ sayi: 0, yeni: 0 });
    var ak = K('f:' + String(anahtar).replace(/^u:[^:]*:/, '')), harita = P.al(ak) || {}, yeni = 0;
    var ad = Drive.dosyaAdi(baslik, tarih, cihazEki());
    return srcler.reduce(function (z, src, i) {
      return z.then(function () {
        var iz = izIsareti(src);
        if (harita[iz]) return;
        return Drive.fotoKaydet(src, tarih, ad + ' - foto ' + (i + 1)).then(function (r) { harita[iz] = r.id; yeni++; P.yaz(ak, harita); });
      });
    }, Promise.resolve()).then(function () { return { sayi: srcler.length, yeni: yeni }; });
  }
  function notuDokumanaYaz(anahtar, k) {
    var o = { docId: k.doc && k.doc.id, baslik: k.baslik, ek: cihazEki(), tarih: k.tarih || bugun() };
    return notResimleriniGom(anahtar, k.html).then(function (g) {
      var html = g.html, foto = fotoSayisi(html);
      var yaz;
      if (!foto) yaz = Drive.notYaz(Object.assign({ html: html }, o));
      else {
        var b64 = null;
        try { b64 = Docx.olustur({ baslik: '', bolumler: [{ baslik: '', html: html }] }); } catch (e) { b64 = null; }
        var fotosuzGonder = function () { return Drive.notYaz(Object.assign({ html: fotosuz(html) }, o)).then(function (r) { r.fotoEksik = foto; return r; }); };
        yaz = !b64 ? fotosuzGonder() : Drive.notYaz(Object.assign({ b64: b64 }, o)).then(function (r) { r.foto = foto; return r; }, function (e) {
          if (e && (e.kod === 'ag' || e.kod === 'izin' || e.kod === 'izin_gerek')) throw e;
          return fotosuzGonder();
        });
      }
      return yaz.then(function (r) {
        r.kalan = g.kalan; r.html = html;
        if (!foto) return r;
        docDurumYaz(anahtar, 'gidiyor', { klasorde: true });
        return fotolariKlasoreKoy(anahtar, html, o.tarih, o.baslik).then(function (f) { r.klasor = f.sayi; return r; }, function () { r.klasor = 0; return r; });
      });
    });
  }
  /** Docs'tan geri alınan notta fotoğraf sayısı aynıysa cihazdaki fotoğraflar kullanılır (internetsiz de görünsün). */
  function yerelFotolariKoru(yeniHtml, eskiHtml) {
    var d1 = document.createElement('div'), d2 = document.createElement('div');
    d1.innerHTML = yeniHtml || ''; d2.innerHTML = eskiHtml || '';
    var y = d1.querySelectorAll('img'), e = d2.querySelectorAll('img');
    if (!y.length || y.length !== e.length) return yeniHtml;
    y.forEach(function (im, i) {
      ['src', 'data-w', 'data-h', 'data-hiza'].forEach(function (a) { if (e[i].getAttribute(a)) im.setAttribute(a, e[i].getAttribute(a)); });
      if (e[i].style.width) im.style.width = e[i].style.width;
    });
    return d1.innerHTML;
  }
  /** Not sayfasındaki Google Drive paneli: büyük "Kaydet" düğmesi, ne olduğu, Drive'daki yeri ve "Aç". */
  function docGonderDugmesi(anahtar) {
    var kutu = el('div', 'drive-panel');
    var satir = el('div', 'drive-satir');
    var b = el('button', 'doc-gonder'); b.type = 'button';
    var ac = el('button', 'dugme cizgi kucuk drive-ac', '📂 Aç'); ac.type = 'button';
    satir.appendChild(b); satir.appendChild(ac);
    var durum = el('div', 'drive-durum');
    var yer = el('small', 'soluk drive-yer');
    kutu.appendChild(satir); kutu.appendChild(durum); kutu.appendChild(yer);
    function yaz() {
      var m = P.al(anahtar) || {};
      kutu.hidden = m.hedef !== 'doc';
      var d = docDurumlari[anahtar] || (m.doc ? { durum: DocEsitle.kuyruk()[anahtar] ? 'bekliyor' : 'tamam', zaman: Date.parse(m.doc.zaman || 0) } : { durum: 'yeni' });
      var saat = d.zaman ? new Date(d.zaman) : null, ss = saat ? iki(saat.getHours()) + ':' + iki(saat.getMinutes()) : '';
      var foto = (String(m.html || '').match(/<img\b/gi) || []).length;
      b.textContent = {
        yeni: '📤 Google Drive\'a kaydet', bekliyor: '📤 Google Drive\'a kaydet', gidiyor: '⏳ Kaydediliyor…',
        tamam: '✅ Drive\'a kaydedildi', 'foto-hata': '🔁 Fotoğraflarla tekrar dene', hata: '🔁 Tekrar dene',
        izin: '🔗 Google\'a izin ver', 'bagli-degil': '🔗 Google Drive\'ı bağla',
      }[d.durum] || '📤 Google Drive\'a kaydet';
      durum.textContent = {
        yeni: 'Henüz Drive\'a kaydedilmedi. Düğmeye basın; yazmaya devam ederseniz birkaç saniyede kendiliğinden de kaydedilir.',
        bekliyor: '✏️ Son yazdıklarınız birkaç saniye içinde Drive\'a kaydedilecek' + (foto ? ' (📷 ' + foto + ' fotoğrafla birlikte)' : '') + '.',
        gidiyor: d.klasorde ? '📷 Fotoğraflar günün "Fotoğraflar" klasörüne de konuyor…' : 'Google Drive\'a gönderiliyor' + (foto ? ', 📷 ' + foto + ' fotoğraf da belgenin içinde gidiyor' : '') + '…',
        tamam: (ss ? 'Saat ' + ss + '\'de kaydedildi' : 'Kaydedildi') +
          (d.foto ? ' · 📷 ' + d.foto + ' fotoğraf belgenin içinde' + (d.klasor ? ' ve günün "Fotoğraflar" klasöründe' : '') : '') + '. Yazdıkça kendiliğinden güncellenir.' +
          (d.kalan ? ' ⚠️ ' + d.kalan + ' fotoğrafın kendisi alınamadı; onu bilgisayara kaydedip 🖼 düğmesiyle yeniden ekleyin.' : ''),
        'foto-hata': '⚠️ Yazı kaydedildi ama ' + (d.eksik || '') + ' fotoğraf gönderilemedi. Düğmeye basıp tekrar deneyin.',
        hata: '⚠️ Kaydedilemedi' + (d.mesaj ? ' (' + d.mesaj + ')' : '') + '. Notunuz bu cihazda güvende; internet gelince kendiliğinden yeniden denenir.',
        izin: '⚠️ Google izni gerekiyor. Düğmeye basıp izin verin.',
        'bagli-degil': '⚠️ Google Drive bağlı değil. Not şimdilik bu cihazda saklanıyor.',
      }[d.durum] || '';
      b.className = 'doc-gonder ' + d.durum;
      b.disabled = d.durum === 'gidiyor';
      ac.hidden = !(m.doc && m.doc.link);
      yer.textContent = '📁 Drive\'daki yeri: ' + Drive.yol(m.tarih || bugun()).join(' › ');
    }
    b.addEventListener('click', function () {
      var d = docDurumlari[anahtar] || {};
      if (d.durum === 'gidiyor') return;
      if (!driveBagli() || d.durum === 'izin' || d.durum === 'bagli-degil') { driveBaglan().then(function (ok) { if (ok) gonder(); }); return; }
      gonder();
    });
    ac.addEventListener('click', function () {
      if (aktifEditor) aktifEditor.kaydet();
      var m = P.al(anahtar);
      if (DocEsitle.kuyruk()[anahtar]) { DocEsitle.planla(0); tost('Son yazdıklarınız Drive\'a gönderiliyor…'); }
      if (m && m.doc && m.doc.link) P.disAc(m.doc.link);
    });
    function gonder() {
      if (aktifEditor) aktifEditor.kaydet();
      DocEsitle.ekle(anahtar); DocEsitle.planla(0);
    }
    window.__docDurum = function (a) { if (a === anahtar) yaz(); };
    yaz();
    return { el: kutu, yaz: yaz };
  }
  /** Notu Word dosyası (.docx) olarak Google Drive'a kaydeder; aynı not tekrar kaydedilince aynı dosya güncellenir. */
  function driveyeWord(o) {
    if (!Drive.destek()) { tost('Bu cihazda Google Drive kullanılamıyor.'); return; }
    var hazir = driveBagli() ? Promise.resolve(true) : UI.onay('Word dosyasını Google Drive\'ınıza kaydetmek için Drive\'ı bağlamanız gerekiyor. Şimdi bağlansın mı?', 'Bağla', 'Vazgeç')
      .then(function (e) { return e ? driveBaglan() : false; });
    hazir.then(function (ok) {
      if (!ok) return;
      var ak = K('w:' + String(o.anahtar).replace(/^u:[^:]*:/, ''));
      var once = P.al(ak) || {};
      tost('⏳ Word dosyası Google Drive\'a kaydediliyor…', 8000);
      var bolum = o.belge.bolumler[0], g0 = null, foto = 0;
      notResimleriniGom(o.anahtar, bolum.html).then(function (g) {
        g0 = g; bolum.html = g.html; foto = fotoSayisi(g.html);
        var b64 = Docx.olustur(o.belge);
        return Drive.wordYaz({ id: once.id, baslik: o.baslik, tarih: o.tarih, ek: cihazEki(), b64: b64 });
      }).then(function (r) {
        P.yaz(ak, { id: r.id, link: r.link, zaman: Date.now() });
        return (foto ? fotolariKlasoreKoy(o.anahtar, bolum.html, o.tarih, o.baslik) : Promise.resolve({ sayi: 0 }))
          .then(function (f) { r.klasor = f.sayi; return r; }, function () { r.klasor = 0; return r; });
      }).then(function (r) {
        var ic = el('div', 'alanlar');
        ic.appendChild(el('p', '', '✅ Word dosyası Google Drive\'ınıza kaydedildi' + (once.id ? ' (aynı dosya güncellendi)' : '') + '.'));
        ic.appendChild(el('p', 'soluk', '📁 ' + r.yol.join(' › ')));
        ic.appendChild(el('p', 'soluk', '📝 ' + r.ad));
        ic.appendChild(el('p', '', foto ? '📷 ' + foto + ' fotoğraf Word dosyasının içinde' + (r.klasor ? ', ayrıca günün "Fotoğraflar" klasöründe.' : '.') :
          '📷 Bu notta fotoğraf yok. Eklemek için not ekranındaki 🖼 düğmesini kullanın.'));
        if (g0 && g0.kalan) ic.appendChild(el('p', 'uyari-metin', '⚠️ ' + g0.kalan + ' fotoğrafın kendisi alınamadı (başka bir yerden yapıştırılmış). Fotoğrafı bilgisayara kaydedip 🖼 düğmesiyle yeniden ekleyin.'));
        UI.pencere('📤 Drive\'a kaydedildi', ic, [{ metin: 'Tamam' }, { metin: '📂 Aç', sinif: 'ana', tik: function () { P.disAc(r.link); } }]);
      }, function (e) {
        if (e && (e.kod === 'izin' || e.kod === 'izin_gerek')) { tost('Google izni gerekiyor; Profilim\'den Drive\'ı yeniden bağlayın.'); return; }
        tost(e && e.kod === 'ag' ? '📴 İnternet yok; bağlanınca tekrar deneyin.' : 'Drive\'a kaydedilemedi. Biraz sonra tekrar deneyin.', 4000);
      });
    });
  }
  /** Word seçenekleri: Google Drive'a kaydet ya da bu cihaza indir. */
  function wordSecenekleri(o) {
    var l = el('div', 'secim-listesi'), kapat;
    function sec(yazi, alt, tik) {
      var b = el('button', ''); b.type = 'button';
      b.appendChild(el('b', '', yazi)); if (alt) b.appendChild(el('small', 'soluk', alt));
      b.addEventListener('click', function () { kapat(); tik(); }); l.appendChild(b);
    }
    if (Drive.destek()) sec('📤 Google Drive\'a kaydet', 'Word dosyası, notlarınızın gün klasörüne gider', function () { driveyeWord(o); });
    sec('⬇️ Bu cihaza indir', P.tur === 'pc' ? 'Bilgisayarda bir klasöre kaydedersiniz' : 'Telefonun İndirilenler klasörüne', function () { Editor.wordeAktar(o.indirAdi, o.belge); });
    kapat = UI.pencere('📝 Word dosyası', l, [{ metin: 'Vazgeç' }]);
  }
  // Gemini ile dikte: Excel "Ayarlar"da izin verilen kişide bilgisayar uygulaması sesi Gemini'ye yazdırır
  Editor.dikteEk = function () {
    return veri && veri.bulutDikte && hesap ? { bulut: true, kimlik: { code: hesap.code, uuid: hesap.uuid, pwd: hesap.pwd } } : {};
  };
  function yeniKimlik() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function balikYaz(anahtar, kayit) {
    delete kayit.anahtar;
    (kayit.notlar || []).forEach(function (n) { if (!n.id) n.id = yeniKimlik(); });
    P.yaz(anahtar, kayit);
    Esitle.ekle(anahtar, kayit);
  }

  /**
   * Excel'deki günlük, eğitim notları ve balıkları cihaza alır (Excel esas alınır).
   * Cihazda olup Excel'e hiç ulaşmamış kayıtlar Excel'e gönderilir; Excel'e ulaşmış ama
   * artık orada olmayanlar (başka cihazda silinmiş) cihazdan da silinir.
   */
  var kayitGetiriliyor = false, sonKayitGetirme = 0;
  function kayitlariGetir() {
    if (!hesap || kayitGetiriliyor) return;
    kayitGetiriliyor = true;
    sonKayitGetirme = Date.now();
    var kod = hesap.code;
    api('kayitlar').then(function (r) {
      kayitGetiriliyor = false;
      if (!hesap || hesap.code !== kod) return;
      if (!r || !r.ok) {
        if (r && r.error === 'auth') oturumReddedildi();
        else if (r && r.error === 'bad_request') Esitle.eskiSunucuOldu();
        return;
      }
      Esitle.eskiSunucuDegil();
      var q = Esitle.kuyruk(), onayli = Esitle.onayli(), sunucu = {};
      (r.gunluk || []).forEach(function (g) {
        sunucu[K('g:' + g.tarih)] = { tur: 'gunluk', baslik: 'Günlük — ' + uzunTarih(g.tarih), tarih: g.tarih, html: g.html, guncel: g.guncel };
      });
      (r.egitim || []).forEach(function (e) {
        var s2 = { tur: 'egitim', baslik: e.baslik, alt: e.alt, tarih: e.tarih, saat: e.saat, zoom: e.zoom, html: e.html, guncel: e.guncel };
        var dl = e.doclar || (e.doc && e.doc.id ? { bilgisayar: e.doc } : null);
        if (dl) {
          var yer = docDuzelt(P.al(K('e:' + e.anahtar)));
          var kendi = dl[CIHAZ];
          s2.hedef = 'doc'; s2.html = ''; s2.doclar = dl; s2.doc = kendi ? { id: kendi.id, link: kendi.link, excelde: 1 } : null;
          if (yer && yer.doc && (!kendi || yer.doc.id === kendi.id)) { s2.html = yer.html || ''; s2.doc = yer.doc; s2.doclar[CIHAZ] = { id: yer.doc.id, link: yer.doc.link }; }
        } else {
          var yer2 = P.al(K('e:' + e.anahtar));            // Excel kodu eskiyse Doküman bilgisi gelmez: cihazdakini koru
          if (yer2 && yer2.doc && yer2.doc.link && String(e.html || '').indexOf(yer2.doc.link) >= 0) s2 = yer2;
        }
        sunucu[K('e:' + e.anahtar)] = s2;
      });
      (r.balik || []).forEach(function (b) {
        sunucu[K('b:' + b.id)] = { ad: b.ad, soyad: b.soyad, tel: b.tel, emoji: b.emoji, eklendi: b.eklendi || new Date().toISOString(), notlar: b.notlar || [],
          durum: b.durum || '', egitimler: b.egitimler || [] };
      });
      (r.kisisel || []).forEach(function (e) {
        sunucu[K('k:' + e.id)] = { id: e.id, date: e.date, days: e.days, start: e.start, end: e.end, title: e.title, zoom: e.zoom, desc: e.desc, dosyalar: e.dosyalar || [] };
      });
      if (r.akvaryum) akvaryumSunucudan(r.akvaryum);
      (r.yapilacak || []).forEach(function (y) {
        var yer3 = P.al(K('y:' + y.tarih));
        sunucu[K('y:' + y.tarih)] = { tarih: y.tarih, isler: y.isler.map(function (x, i) {
          var eski = yer3 && yer3.isler && yer3.isler[i];
          return { id: eski && eski.metin === x.metin ? eski.id : y.tarih + '-' + i, metin: x.metin, bitti: !!x.bitti };
        }) };
      });
      (r.zincir || []).forEach(function (z) {
        if (!z || !z.id) return;
        var zk = Object.assign({}, z); delete zk.id; delete zk.ozet;
        sunucu[K('z:' + z.id)] = zk;
      });
      if (Array.isArray(r.zincir) && Esitle.zEski) Esitle.zEski = false;
      (r.kk || []).forEach(function (x) { if (x && x.kitap && x.bolum) sunucu[K('v:' + kkAnahtar(x.kitap, x.bolum))] = { ayetler: x.ayetler || {} }; });
      (r.ko || []).forEach(function (x) { if (x && x.kitap && x.bolum) sunucu[K('o:' + kkAnahtar(x.kitap, x.bolum))] = { saniye: x.saniye || 0, son: x.son || '' }; });
      if (r.grup) P.yaz(K('grup'), r.grup);
      if (r.durumlar && r.durumlar.length) P.yaz(K('durumlar'), r.durumlar);
      var dq = DocEsitle.kuyruk();
      var mesgul = function (a) { return q[a] || dq[a] || a === acikNot || a === Editor.Dikte.hedef; };
      ['g:', 'e:', 'b:'].concat(Array.isArray(r.kisisel) ? ['k:'] : []).concat(Array.isArray(r.yapilacak) ? ['y:'] : []).concat(Array.isArray(r.zincir) ? ['z:'] : []).concat(Array.isArray(r.kk) ? ['v:', 'o:'] : []).forEach(function (on) {
        var yerel = hepsi(on);
        Object.keys(yerel).forEach(function (a) {
          if (sunucu[a] || mesgul(a)) return;
          if (onayli[a]) P.sil(a);                       // Excel'den silinmiş
          else if (on === 'b:') balikYaz(a, yerel[a]);   // hiç gönderilememiş: şimdi gönder
          else Esitle.ekle(a, yerel[a]);
        });
      });
      var yeniOnay = {};
      Object.keys(sunucu).forEach(function (a) { yeniOnay[a] = 1; if (!mesgul(a)) P.yaz(a, sunucu[a]); });
      Esitle.onayYaz(yeniOnay);
      var s = yigin.length && yigin[yigin.length - 1].sayfa;
      if (!kilitli && s && s !== 'duzenle') yenidenCiz();
    });
  }

  /** Excel kodu eski sürümdeyse yöneticiye ne yapacağını söyleyen uyarı. */
  function eskiSunucuAfisi(k) {
    if (!Esitle.eskiSunucu) return;
    var af = el('div', 'afis');
    af.appendChild(el('span', '', '⚠️'));
    af.appendChild(el('div', 'metin', 'Günlük, notlar ve balıklar şu an kaydedilemiyor; yazdıklarınız kaybolmaz, düzelince kendiliğinden gönderilir. ' +
      '(Yönetim için: Apps Script\'te Dağıt → Dağıtımları yönet → Düzenle → Yeni sürüm → Dağıt.)'));
    k.appendChild(af);
  }

  /** Eğitimlerin [bas, son] tarihleri arasındaki tekrarları (sabit eğitimler dahil). */
  function egitimler(bas, son) {
    var out = [];
    ((veri && veri.events) || []).concat(kisiselEgitimler()).forEach(function (e) {
      if (e.date) { if (e.date >= bas && e.date <= son) out.push(olus(e, e.date)); return; }
      if (!e.days) return;
      for (var d = tarihten(bas); iso(d) <= son; d = gunEkle(d, 1)) if (e.days.indexOf(gunNo(d)) >= 0) out.push(olus(e, iso(d)));
    });
    out.sort(function (a, b) { return (a.tarih + (a.start || '00:00')) < (b.tarih + (b.start || '00:00')) ? -1 : 1; });
    return out;
  }
  /** Kişinin kendi takvimine eklediği eğitimler (Excel "Kişisel Eğitimler"). */
  function kisiselEgitimler() {
    if (!hesap) return [];
    var h = hepsi('k:');
    return Object.keys(h).map(function (a) {
      var e = Object.assign({}, h[a]);
      e.id = 'k-' + a.slice(K('k:').length);
      e.kisisel = a;
      return e;
    });
  }
  function olus(e, tarih) { var o = Object.assign({}, e); o.tarih = tarih; o.anahtar = e.id + '@' + tarih; return o; }
  function egitimNotAnahtari(o) { return K('e:' + o.anahtar); }
  function egitimNotVarsayilan(o) {
    return { tur: 'egitim', baslik: o.title, alt: uzunTarih(o.tarih) + ' · ' + saatAraligi(o), tarih: o.tarih, saat: o.start || '', zoom: o.zoom || '' };
  }
  function notVar(o) { var k = P.al(egitimNotAnahtari(o)); return k && (!Editor.bosMu(k.html) || docVar(k)); }

  function egitimOgesi(o, tarihGoster) {
    var b = el('button', 'oge' + (o.kisisel ? ' ozel' : ''));
    b.type = 'button';
    var s = el('div', 'saat', o.start || '—');
    if (tarihGoster) s.appendChild(el('small', '', kisaTarih(o.tarih)));
    else if (o.end) s.appendChild(el('small', '', o.end));
    b.appendChild(s);
    var m = el('div', 'metin');
    m.appendChild(el('div', 'ust-satir', o.title));
    var alt = (o.desc || '').split('\n').filter(function (x) { return x.trim(); })[0] || (o.days ? '🔁 ' + gunlerYazi(o.days) : '');
    if (o.kisisel) alt = '🔒 Size özel' + (alt ? ' · ' + alt : '');
    if (alt) m.appendChild(el('div', 'alt-satir', alt));
    b.appendChild(m);
    if (notVar(o)) b.appendChild(el('span', 'rozet', '📝 Not'));
    else if (o.zoom) b.appendChild(el('span', 'rozet', '🎥 Zoom'));
    b.addEventListener('click', function () { git('egitim', o); });
    return b;
  }

  // ================================================================ ANA SAYFA
  function selamla() { var h = new Date().getHours(); return h < 5 ? 'İyi geceler' : h < 11 ? 'Günaydın' : h < 18 ? 'İyi günler' : 'İyi akşamlar'; }
  function renkAl(s) {
    var r = ['#2E7D32', '#1565C0', '#6A1B9A', '#C62828', '#EF6C00', '#00838F', '#AD1457', '#4E342E', '#283593', '#558B2F'];
    var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return r[Math.abs(h) % r.length];
  }
  function basHarfler(ad) {
    var p = String(ad || '').trim().split(/\s+/).filter(Boolean);
    if (!p.length) return '?';
    return (p.length > 1 ? p[0][0] + p[1][0] : p[0].slice(0, 2)).toLocaleUpperCase('tr');
  }
  SAYFALAR.ana = {
    baslik: 'Yaşam Ağacı',
    ciz: function (k, p, sag) {
      ustDugme(sag, IKON.yenile, 'Yenile', function () { yenile(false); kayitlariGetir(); Esitle.gonder(true); });
      eskiSunucuAfisi(k);
      if (guncelleme && guncelleme.yeni) {
        var af = el('div', 'afis');
        af.appendChild(el('span', '', '⬆️'));
        af.appendChild(el('div', 'metin', 'Yeni sürüm hazır (' + (guncelleme.ad || '') + ').'));
        af.appendChild(UI.dugme('Güncelle', 'ana kucuk', function () { P.guncelle(guncelleme.url); }));
        k.appendChild(af);
      }
      var ad = (veri && veri.name) || (hesap && hesap.ad) || '';
      var sl = el('div', 'selam');
      sl.appendChild(el('h2', '', selamla() + (ad ? ', ' + ad.split(' ')[0] : '')));
      sl.appendChild(el('p', '', uzunTarih(bugun())));
      sl.appendChild(el('span', 'agac', '🌳'));
      k.appendChild(sl);
      if (!veri) k.appendChild(el('p', 'cevrimdisi', 'Bilgiler yükleniyor…'));

      var hz = el('div', 'hizli');
      var bg = P.al(K('g:' + bugun()));
      var gb = el('button'); gb.type = 'button';
      gb.appendChild(el('b', '', '📔 Bugünün günlüğü'));
      gb.appendChild(el('span', '', bg && !Editor.bosMu(bg.html) ? Editor.kelimeSayisi(bg.html) + ' kelime yazdınız' : 'Bugün neler yaptınız?'));
      gb.addEventListener('click', function () { gunlukAc(bugun()); });
      var bs = Object.keys(hepsi('b:')).length;
      var bb = el('button'); bb.type = 'button';
      bb.appendChild(el('b', '', '🐟 Balıklarım'));
      if (bs) {
        var bl0 = baliklar(), bekleyen = bl0.filter(function (b) { return canlilik(b).oneri; }).length;
        bb.appendChild(el('span', '', '🎯 ' + haftalikIlgi(bl0) + '/' + haftalikHedef() + ' bu hafta' + (bekleyen ? ' · 💛 ' + bekleyen + ' ilgi bekliyor' : ' · ' + RUHLAR[mutluluk(akvaryumBilgi())][0] + ' ' + bs + ' balık')));
      } else bb.appendChild(el('span', '', 'İlk balığınızı ekleyin'));
      bb.addEventListener('click', function () { sekme('baliklar'); });
      var db = el('button'); db.type = 'button';
      db.appendChild(el('b', '', '📂 Dosyalarım'));
      var sonD = sonAcilanlar()[0];
      db.appendChild(el('span', '', sonD ? 'Son: ' + sonD.ad : 'Video, ses, PDF, Word… açın, not alın'));
      db.addEventListener('click', function () { git('dosyalar'); });
      hz.appendChild(gb); hz.appendChild(bb); hz.appendChild(db);
      k.appendChild(hz);
      yeniliklerKarti(k);
      yapilacakKarti(k, bugun(), true);

      var b0 = bugun(), b1 = iso(gunEkle(new Date(), 1));
      [[b0, 'Bugünkü eğitimler'], [b1, 'Yarınki eğitimler']].forEach(function (x) {
        var bb2 = el('div', 'bolum-baslik'); bb2.appendChild(el('h3', '', x[1])); k.appendChild(bb2);
        var l = egitimler(x[0], x[0]);
        if (!l.length) { k.appendChild(el('div', 'bos', x[0] === b0 ? 'Bugün eğitim yok.' : 'Yarın eğitim yok.')); return; }
        var ls = el('div', 'liste');
        l.forEach(function (o) { ls.appendChild(egitimOgesi(o)); });
        k.appendChild(ls);
      });

      var ib = el('div', 'bolum-baslik'); ib.appendChild(el('h3', '', 'İçerikler')); k.appendChild(ib);
      var linkler = (veri && veri.links) || [];
      if (!linkler.length) k.appendChild(el('div', 'bos', veri ? 'Size açılmış içerik yok. Yönetim izin verince burada görünür.' : '…'));
      else {
        var kt = el('div', 'kutucuklar');
        linkler.forEach(function (l) {
          var b = el('button', 'kutucuk'); b.type = 'button'; b.title = l.desc || l.name;
          var i = el('i', '', basHarfler(l.name)); i.style.background = renkAl(l.name);
          b.appendChild(i); b.appendChild(el('span', '', l.name));
          b.addEventListener('click', function () { iceride = true; P.siteAc(l.url, l.name); });
          kt.appendChild(b);
        });
        k.appendChild(kt);
      }

      var notlar = egitimNotlari().slice(0, 3);
      var nb = el('div', 'bolum-baslik'); nb.appendChild(el('h3', '', 'Eğitim notlarım'));
      if (notlar.length) { var tum = el('button', 'bag', 'Tümü'); tum.type = 'button'; tum.addEventListener('click', function () { git('notlar'); }); nb.appendChild(tum); }
      k.appendChild(nb);
      if (!notlar.length) k.appendChild(el('div', 'bos', 'Bir eğitime dokunup "Not al" deyin; notlarınız burada görünür.'));
      else { var nl = el('div', 'liste'); notlar.forEach(function (n) { nl.appendChild(notOgesi(n)); }); k.appendChild(nl); }
      if (Date.now() - sonYenileme > 5 * 60000) yenile(true);
    },
  };

  function egitimNotlari() {
    var h = hepsi('e:'), l = [];
    Object.keys(h).forEach(function (a) { var r = h[a]; if (!Editor.bosMu(r.html) || docVar(r)) { r.anahtar = a; l.push(r); } });
    l.sort(function (a, b) { return ((b.tarih || '') + (b.saat || '')).localeCompare((a.tarih || '') + (a.saat || '')); });
    return l;
  }
  function notOgesi(n) {
    var b = el('button', 'oge'); b.type = 'button';
    var s = el('div', 'saat', tarihten(n.tarih).getDate());
    s.appendChild(el('small', '', AYLAR[tarihten(n.tarih).getMonth()].slice(0, 3)));
    b.appendChild(s);
    var m = el('div', 'metin');
    m.appendChild(el('div', 'ust-satir', (n.hedef === 'doc' ? '📄 ' : '') + (n.baslik || 'Not')));
    m.appendChild(el('div', 'alt-satir', Editor.duzMetin(n.html, 140) || (n.hedef === 'doc' ? 'Google Doküman' : '')));
    b.appendChild(m);
    b.addEventListener('click', function () { kayitliNotuAc(n); });
    return b;
  }
  /** Kaydedilmiş eğitim notunu düzenleyicide açar (n.anahtar: cihazdaki tam anahtar). */
  function kayitliNotuAc(n) {
    git('duzenle', { anahtar: n.anahtar, varsayilan: { tur: n.tur, baslik: n.baslik, alt: n.alt, tarih: n.tarih, saat: n.saat, zoom: n.zoom }, baslik: 'Eğitim notu' });
  }

  // ================================================================ EĞİTİM SAYFASI
  function linkliMetin(kap, metin) {
    var parca = String(metin || '').split(/(https?:\/\/\S+)/g);
    parca.forEach(function (x, i) {
      if (i % 2) { var a = el('a', '', x); a.href = '#'; a.addEventListener('click', function (e) { e.preventDefault(); P.disAc(x); }); kap.appendChild(a); }
      else kap.appendChild(document.createTextNode(x));
    });
  }
  SAYFALAR.egitim = {
    baslik: function (o) { return o && o.kisisel ? 'Size özel eğitim' : 'Eğitim'; },
    ciz: function (k, o, sag) {
      if (o.kisisel) {
        var guncel = P.al(o.kisisel);
        if (!guncel) { k.appendChild(el('div', 'bos', 'Bu eğitim silinmiş.')); return; }
        ustDugme(sag, IKON.duzenle, 'Düzenle', function () { kisiselFormu(o.kisisel); });
        ustDugme(sag, IKON.sil, 'Eğitimi sil', function () {
          UI.onay('"' + o.title + '" takviminizden silinsin mi?' + (guncel.days ? ' (Her hafta tekrarlanan tüm günlerden kalkar.)' : '') + ' Aldığınız notlar silinmez.', 'Sil', 'Vazgeç', true).then(function (e) {
            if (!e) return;
            P.sil(o.kisisel); Esitle.ekle(o.kisisel, null);
            tost('Eğitim silindi'); geri();
          });
        });
      }
      var c = el('div', 'kart egitim-kart' + (o.kisisel ? ' ozel' : ''));
      if (o.kisisel) c.appendChild(el('span', 'rozet ozel-rozet', '🔒 Size özel'));
      c.appendChild(el('h2', '', o.title));
      c.appendChild(el('div', 'bilgi-satir', '📅 ' + uzunTarih(o.tarih)));
      c.appendChild(el('div', 'bilgi-satir', '⏰ ' + saatAraligi(o)));
      if (o.days) c.appendChild(el('div', 'bilgi-satir', '🔁 ' + gunlerYazi(o.days)));
      if (o.desc) { var m = el('div', 'egitim-metin'); linkliMetin(m, o.desc); c.appendChild(m); }
      k.appendChild(c);

      var nk = el('div', 'kart not-kutu');
      nk.appendChild(el('b', '', '📝 Notum'));
      var kay = P.al(egitimNotAnahtari(o));
      var dolu = kay && (!Editor.bosMu(kay.html) || docVar(kay));
      nk.appendChild(el('div', 'not-onizleme', dolu ? (Editor.duzMetin(kay.html, 300) || '📄 Not Google Doküman\'da') : 'Bu eğitim için henüz not almadınız. Eğitim sırasında yazabilirsiniz' + (P.tur === 'android' ? '.' : '; "Dikte" ile konuşmacıyı yazıya da döktürebilirsiniz.')));
      var ds = el('div', 'eylemler'); ds.style.justifyContent = 'flex-start';
      ds.appendChild(UI.dugme(dolu ? 'Notu aç' : 'Not al', 'ana', function () { egitimNotuAc(o); }));
      if (dolu && !Editor.bosMu(kay.html)) ds.appendChild(UI.dugme('📝 Word', 'cizgi', function () {
        var r = P.al(egitimNotAnahtari(o));
        wordSecenekleri({ anahtar: egitimNotAnahtari(o), baslik: o.title, tarih: o.tarih, indirAdi: 'Eğitim notu - ' + o.title + ' - ' + kisaTarih(o.tarih),
          belge: { baslik: r.baslik, bolumler: [{ baslik: r.baslik, alt: r.alt, html: r.html }] } });
      }));
      docDuzelt(kay);
      if (kay && kay.doclar) Object.keys(CIHAZ_AD).forEach(function (c) {
        var d = kay.doclar[c];
        if (d && d.link) ds.appendChild(UI.dugme('📄 ' + CIHAZ_AD[c] + ' notu', 'cizgi', function () { P.disAc(d.link); }));
      });
      nk.appendChild(ds);
      k.appendChild(nk);
      if (o.kisisel) egitimDosyalari(k, o.kisisel);

      if (o.zoom) {
        var y = el('div', 'yapiskan-alt');
        y.appendChild(UI.dugme('🎥 Katıl', 'ana genis', function () { P.zoomAc(o.zoom); }));
        k.appendChild(y);
      }
    },
  };
  function egitimNotuAc(o) {
    git('duzenle', { anahtar: egitimNotAnahtari(o), varsayilan: egitimNotVarsayilan(o), baslik: 'Eğitim notu', zoom: o.zoom });
  }

  // ================================================================ DÜZENLEYİCİ SAYFASI
  // ================================================================ DOSYALARIM — klasördeki video, ses, PDF, Word, Excel, PowerPoint
  var aktifOynatici = null, aktifGoruntu = null, yuzen = null, medyaArkada = false;
  function arkaSesAcik() { return P.al('medya-arka') !== false; }
  function yuzenAcik() { return P.al('yuzen-dugme') !== false; }
  function siyahAc() {
    Medya.siyahEkran(true);
    tost(aktifOynatici && aktifOynatici.oynuyor() ? '⬛ Ekran karardı; video ve ses sürüyor' : '⬛ Siyah ekran', 2500);
  }
  /** Dosyalarım'da ve dosya notlarında görünen yüzen düğme (iPhone'daki gibi): dokun → panel, çift dokun → siyah ekran. */
  function yuzenGuncelle() {
    var s = yigin[yigin.length - 1];
    var gerek = !kilitli && yuzenAcik() && s && (s.sayfa === 'dosyalar' || (s.sayfa === 'duzenle' && s.param && s.param.medya));
    if (!gerek) { if (yuzen) yuzen.goster(false); return; }
    if (!yuzen) yuzen = Medya.yuzenDugme({
      konumAl: function () { return P.al('yuzen-konum'); },
      konumYaz: function (k) { P.yaz('yuzen-konum', k); },
      ciftTik: siyahAc,
      ogeler: function () {
        var l = [
          { simge: '🏠', ad: 'Ana Sayfa', tik: function () { sekme('ana'); } },
          { simge: '←', ad: 'Geri', tik: geri },
          { simge: '📂', ad: 'Dosyalarım', tik: function () { sekme('ana'); git('dosyalar'); } },
          { simge: '⬛', ad: 'Siyah ekran', tik: siyahAc },
          { simge: arkaSesAcik() ? '🎧' : '🔇', ad: arkaSesAcik() ? 'Ekran kapanınca ses: Sürer' : 'Ekran kapanınca ses: Durur', secili: arkaSesAcik(), acikKalsin: true,
            tik: function () { P.yaz('medya-arka', !arkaSesAcik()); tost(arkaSesAcik() ? '🎧 Ekran kapanınca ses sürecek' : '🔇 Ekran kapanınca video duracak'); } },
        ];
        if (aktifOynatici) l = l.concat([
          { simge: aktifOynatici.oynuyor() ? '⏸' : '▶', ad: aktifOynatici.oynuyor() ? 'Duraklat' : 'Oynat', tik: function () { aktifOynatici.oynatDuraklat(); } },
          { simge: '⏪', ad: '10 sn geri', acikKalsin: true, tik: function () { aktifOynatici.kay(-10); } },
          { simge: '⏩', ad: '10 sn ileri', acikKalsin: true, tik: function () { aktifOynatici.kay(10); } },
          { simge: '⛶', ad: 'Tam ekran', tik: function () { aktifOynatici.tamEkran(); } },
        ]);
        else l.push({ simge: '🔄', ad: 'Yenile', tik: function () { var p = yigin[yigin.length - 1].param; if (p) p.ogeler = null; yenidenCiz(); } });
        return l;
      },
    });
    yuzen.goster(true);
  }
  function b64url(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function klasorler() { return P.al(K('klasorler')) || []; }
  /** Listeden gelen öğeyi uygulamanın dosya nesnesine çevirir (oynatma adresi, sistemde açma, kimlik). */
  function dosyaNesnesi(x) {
    var d = { ad: x.ad, boyut: x.boyut || 0, zaman: x.zaman || 0, tur: Medya.tur(x.ad, x.mime) };
    if (x.yol) { d.kaynak = 'pc'; d.ac = x.yol; d.kimlik = 'pc:' + x.yol; d.adres = 'yasam-dosya://d/' + b64url(x.yol) + '/' + encodeURIComponent(x.ad); }
    else if (x.uri) { d.kaynak = 'an'; d.ac = x.uri; d.kimlik = 'an:' + x.uri; d.adres = '/dosya/?u=' + encodeURIComponent(x.uri); }
    return d;
  }
  function medyaNotAnahtari(d) { return K('m:' + izIsareti(d.kimlik)); }
  function medyaKonumAnahtari(d) { return K('mk:' + izIsareti(d.kimlik)); }
  function sonAcilanlar() { return P.al(K('medya-son')) || []; }
  function sonaEkle(d) {
    var l = sonAcilanlar().filter(function (x) { return x.kimlik !== d.kimlik; });
    l.unshift({ ad: d.ad, tur: d.tur, kimlik: d.kimlik, ac: d.ac || null, adres: d.kaynak === 'secilen' ? null : d.adres, kaynak: d.kaynak, boyut: d.boyut, zaman: Date.now() });
    P.yaz(K('medya-son'), l.slice(0, 30));
  }
  function adsiz(ad) { return String(ad || 'Dosya').replace(/\.[^.]{1,5}$/, ''); }
  function medyaParam(d) {
    return { anahtar: medyaNotAnahtari(d), baslik: adsiz(d.ad), medya: d,
      varsayilan: { baslik: adsiz(d.ad), alt: Medya.SIMGE[d.tur] + ' ' + Medya.AD[d.tur] + ' notu · ' + uzunTarih(bugun()), tarih: bugun(), tur: 'medya' } };
  }
  /** Dosyaya dokununca: video, ses, resim (ve bilgisayarda PDF) not sayfasında yanında açılır; diğerleri sistem uygulamasıyla. */
  function dosyayiAc(d) {
    var yaninda = d.tur !== 'diger';
    if (yaninda && d.adres) { sonaEkle(d); git('duzenle', medyaParam(d)); return; }
    var l = el('div', 'secim-listesi'), kapat;
    function sec(yazi, alt, tik) { var b = el('button', ''); b.type = 'button'; b.appendChild(el('b', '', yazi)); if (alt) b.appendChild(el('small', 'soluk', alt)); b.addEventListener('click', function () { kapat(); tik(); }); l.appendChild(b); }
    if (d.ac) sec('📂 Aç', Medya.AD[d.tur] + ' dosyasını ' + (P.tur === 'android' ? 'telefonun' : 'bilgisayarın') + ' kendi uygulamasıyla açar', function () { sonaEkle(d); P.dosyaAc(d.ac); });
    if (d.ac && P.birlikteAc) sec('↗ Birlikte aç…', 'Hangi uygulamayla açılacağını siz seçin', function () { P.birlikteAc(d.ac); });
    sec('📝 Bu dosya için not al', 'Notunuz Drive\'a ve Word\'e de kaydedilebilir', function () { sonaEkle(d); git('duzenle', medyaParam(d)); });
    kapat = UI.pencere(Medya.SIMGE[d.tur] + ' ' + d.ad, l, [{ metin: 'Vazgeç' }]);
  }
  /** Tek dosya seç (yeni sürüm kurulmamış olsa da çalışır): seçilen dosya bu oturumda oynatılır. */
  function dosyaSec() {
    var g = document.createElement('input'); g.type = 'file';
    g.accept = 'video/*,audio/*,image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.mkv,.mov,.m4a,.mp3,.wav';
    g.addEventListener('change', function () {
      var f = g.files && g.files[0]; if (!f) return;
      var d = { ad: f.name, boyut: f.size, zaman: f.lastModified, tur: Medya.tur(f.name, f.type), kaynak: 'secilen', kimlik: 'sec:' + f.name + ':' + f.size, adres: URL.createObjectURL(f), ac: null };
      dosyayiAc(d);
    });
    g.click();
  }
  function klasorEkle() {
    if (!P.klasorSec) { tost('Klasör seçmek için uygulamanın yeni sürümünü kurun. Şimdilik "Dosya seç" ile tek dosya açabilirsiniz.', 5000); return; }
    P.klasorSec().then(function (r) {
      if (!r || !r.ok) { if (r && !r.iptal) tost('Klasör açılamadı.'); return; }
      var konum = r.yol || (r.agac + '|' + r.belge);
      var l = klasorler().filter(function (x) { return x.konum !== konum; });
      l.unshift({ ad: r.ad, konum: konum, agac: r.agac || null });
      P.yaz(K('klasorler'), l);
      git('dosyalar', { konum: konum, ad: r.ad, iz: [r.ad] });
    });
  }
  function dosyaSatiri(d, tik, menu) {
    var b = el('button', 'oge dosya-oge'); b.type = 'button';
    b.appendChild(el('i', 'dosya-simge t-' + d.tur, d.klasor ? '📁' : Medya.SIMGE[d.tur]));
    var m = el('div', 'metin');
    m.appendChild(el('b', '', d.ad));
    var bilgi = [];
    if (!d.klasor) {
      if (d.boyut) bilgi.push(Medya.boyutYaz(d.boyut));
      if (d.zaman) { var t = new Date(d.zaman); bilgi.push(t.getDate() + ' ' + AYLAR[t.getMonth()] + ' ' + t.getFullYear()); }
      if (d.kimlik) {
        var not = P.al(medyaNotAnahtari(d));
        if (not && !Editor.bosMu(not.html)) bilgi.push('📝 Notlu');
        var kn = P.al(medyaKonumAnahtari(d));
        if (kn) bilgi.push('▶ ' + Medya.sureYaz(kn) + '\'da kaldınız');
      }
    } else bilgi.push('Klasör');
    m.appendChild(el('small', 'soluk', bilgi.join(' · ')));
    b.appendChild(m);
    b.addEventListener('click', tik);
    if (menu) b.addEventListener('contextmenu', function (e) { e.preventDefault(); menu(); });
    return b;
  }

  SAYFALAR.dosyalar = {
    baslik: function (p) { return (p && p.ad) || 'Dosyalarım'; },
    ciz: function (k, p, sag) {
      p = p || {};
      if (!p.konum) {
        var tan = el('div', 'kart dosya-tanitim');
        tan.appendChild(el('b', '', '📂 Dosyalarım'));
        tan.appendChild(el('p', 'soluk', 'Bir klasör seçin; içindeki video, ses kaydı, PDF, Word, Excel ve PowerPoint dosyalarını buradan açın. Videoları 5x\'e kadar hızlı izlerken not alın, ekran görüntüsünü nota ekleyin, notu Drive\'a ve Word\'e kaydedin.'));
        var ds = el('div', 'eylemler'); ds.style.justifyContent = 'flex-start';
        ds.appendChild(UI.dugme('➕ Klasör ekle', 'ana', klasorEkle));
        ds.appendChild(UI.dugme('📄 Dosya seç', 'cizgi', dosyaSec));
        tan.appendChild(ds);
        if (!P.klasorSec && (P.tur === 'android' || P.tur === 'pc')) tan.appendChild(el('small', 'soluk', 'ℹ️ Klasör eklemek için uygulamanın yeni sürümünü kurun. Şimdilik "Dosya seç" ile tek tek açabilirsiniz.'));
        k.appendChild(tan);
        var kl = klasorler();
        if (kl.length) {
          var kb = el('div', 'bolum-baslik'); kb.appendChild(el('h3', '', '📁 Klasörlerim')); k.appendChild(kb);
          var ls = el('div', 'liste');
          kl.forEach(function (x) {
            var s = dosyaSatiri({ ad: x.ad, klasor: true }, function () { git('dosyalar', { konum: x.konum, ad: x.ad, iz: [x.ad] }); }, unut);
            function unut() {
              UI.onay('"' + x.ad + '" klasörü listeden kaldırılsın mı? Dosyalarınız silinmez.', 'Kaldır', 'Vazgeç').then(function (e) {
                if (!e) return;
                P.yaz(K('klasorler'), klasorler().filter(function (y) { return y.konum !== x.konum; }));
                if (P.klasorUnut) P.klasorUnut(x.agac || x.konum);
                yenidenCiz();
              });
            }
            var ux = el('span', 'dosya-unut', '✕'); ux.title = 'Listeden kaldır';
            ux.addEventListener('click', function (e) { e.stopPropagation(); unut(); });
            s.appendChild(ux);
            ls.appendChild(s);
          });
          k.appendChild(ls);
        }
        var son = sonAcilanlar();
        if (son.length) {
          var sb = el('div', 'bolum-baslik'); sb.appendChild(el('h3', '', '🕘 Son açılanlar')); k.appendChild(sb);
          var sl = el('div', 'liste');
          son.slice(0, 10).forEach(function (x) {
            sl.appendChild(dosyaSatiri(x, function () {
              if (x.adres || x.ac) dosyayiAc(x);
              else git('duzenle', medyaParam(x));          // seçilen dosya kapandıysa: notu açılır, video yeniden seçilir
            }));
          });
          k.appendChild(sl);
        }
        return;
      }
      // klasör içi
      ustDugme(sag, IKON.yenile, 'Yenile', function () { p.ogeler = null; yenidenCiz(); });
      k.appendChild(el('div', 'dosya-iz soluk', '📁 ' + (p.iz || [p.ad]).join(' › ')));
      var arac = el('div', 'dosya-arac');
      var ara = document.createElement('input'); ara.type = 'search'; ara.placeholder = '🔎 Bu klasörde ara'; ara.value = p.ara || '';
      var suz = el('div', 'secenek kucuk-secenek');
      var SUZ = [['', 'Tümü'], ['video', '🎬 Video'], ['ses', '🎵 Ses'], ['belge', '📄 Belge'], ['resim', '🖼 Resim']];
      arac.appendChild(ara); arac.appendChild(suz);
      k.appendChild(arac);
      var liste = el('div', 'liste');
      k.appendChild(liste);
      function suzgecCiz() {
        suz.textContent = '';
        SUZ.forEach(function (x) {
          var b = el('button', (p.suz || '') === x[0] ? 'secili' : '', x[1]); b.type = 'button';
          b.addEventListener('click', function () { p.suz = x[0]; suzgecCiz(); listeCiz(); });
          suz.appendChild(b);
        });
        var sr = el('button', '', p.sira === 'tarih' ? '🕒 Tarihe göre' : '🔤 Ada göre'); sr.type = 'button';
        sr.addEventListener('click', function () { p.sira = p.sira === 'tarih' ? '' : 'tarih'; suzgecCiz(); listeCiz(); });
        suz.appendChild(sr);
      }
      function listeCiz() {
        liste.textContent = '';
        var q = (p.ara || '').toLocaleLowerCase('tr');
        var l = (p.ogeler || []).filter(function (x) {
          if (q && x.ad.toLocaleLowerCase('tr').indexOf(q) < 0) return false;
          if (x.klasor || !p.suz) return true;
          var t = Medya.tur(x.ad, x.mime);
          return p.suz === 'belge' ? /pdf|word|excel|sunu|metin/.test(t) : t === p.suz;
        });
        l.sort(function (a, b) {
          if (a.klasor !== b.klasor) return a.klasor ? -1 : 1;
          if (p.sira === 'tarih') return (b.zaman || 0) - (a.zaman || 0);
          return a.ad.localeCompare(b.ad, 'tr', { numeric: true, sensitivity: 'base' });
        });
        if (!l.length) { liste.appendChild(el('div', 'bos', q || p.suz ? 'Eşleşen dosya yok.' : 'Bu klasör boş.')); return; }
        l.slice(0, 500).forEach(function (x) {
          if (x.klasor) {
            liste.appendChild(dosyaSatiri({ ad: x.ad, klasor: true }, function () {
              var konum = x.yol || (p.konum.split('|')[0] + '|' + x.belge);
              git('dosyalar', { konum: konum, ad: x.ad, iz: (p.iz || [p.ad]).concat(x.ad) });
            }));
            return;
          }
          var d = dosyaNesnesi(x);
          liste.appendChild(dosyaSatiri(d, function () { dosyayiAc(d); }, d.ac ? function () {
            var lm = el('div', 'secim-listesi'), kp;
            [['📂 Sistem uygulamasıyla aç', function () { P.dosyaAc(d.ac); }]].concat(P.birlikteAc ? [['↗ Birlikte aç…', function () { P.birlikteAc(d.ac); }]] : [])
              .concat([['📝 Not al', function () { sonaEkle(d); git('duzenle', medyaParam(d)); }]])
              .concat(P.tur === 'pc' ? [['🗂 Klasörde göster', function () { P.dosyaPaylas(d.ac); }]] : [])
              .forEach(function (y) { var bb = el('button', '', y[0]); bb.type = 'button'; bb.addEventListener('click', function () { kp(); y[1](); }); lm.appendChild(bb); });
            kp = UI.pencere(d.ad, lm, [{ metin: 'Vazgeç' }]);
          } : null));
        });
        if (l.length > 500) liste.appendChild(el('div', 'bos', 'İlk 500 dosya gösteriliyor; aramayla daraltın.'));
      }
      var zamanlayici = 0;
      ara.addEventListener('input', function () { clearTimeout(zamanlayici); zamanlayici = setTimeout(function () { p.ara = ara.value; listeCiz(); }, 150); });
      suzgecCiz();
      if (p.ogeler) { listeCiz(); return; }
      if (!P.klasorListe) { liste.appendChild(el('div', 'bos', 'Klasörü açmak için uygulamanın yeni sürümü gerekiyor.')); return; }
      liste.appendChild(el('div', 'bos', 'Yükleniyor…'));
      P.klasorListe(p.konum).then(function (r) {
        if (!r || !r.ok) {
          liste.textContent = '';
          liste.appendChild(el('div', 'bos', r && r.izin ? '🔒 Bu klasöre izin kalmamış. Dosyalarım\'a dönüp klasörü yeniden ekleyin.' : '⚠️ Klasör açılamadı (taşınmış ya da silinmiş olabilir).'));
          return;
        }
        p.ogeler = r.ogeler || [];
        if (yigin.length && yigin[yigin.length - 1].param === p) listeCiz();
      });
    },
  };
  /** Not sayfasının solunda (telefonda üstünde) dosyanın kendisi: oynatıcı, PDF, resim ya da dosya kartı. */
  function medyaDuzeni(k, p) {
    var d = p.medya;
    var duzen = el('div', 'medya-duzen t-' + d.tur);
    var sol = el('div', 'medya-sol'), sag2 = el('div', 'medya-sag');
    duzen.appendChild(sol); duzen.appendChild(sag2);
    k.appendChild(duzen);
    function zamanBag(t) { return '<a class="zaman" contenteditable="false" data-zaman="' + t.toFixed(1) + '" href="#t=' + Math.floor(t) + '">⏱ ' + Medya.sureYaz(t) + '</a>'; }
    if (!d.adres) {
      var yok = el('div', 'kart medya-kart');
      yok.appendChild(el('div', 'medya-kart-simge', Medya.SIMGE[d.tur]));
      yok.appendChild(el('b', '', d.ad));
      yok.appendChild(el('p', 'soluk', 'Dosya bu oturumda seçilmişti. Videoyu yeniden açmak için "Dosya seç" ile tekrar seçin; notunuz yerinde duruyor.'));
      yok.appendChild(UI.dugme('📄 Dosya seç', 'cizgi', dosyaSec));
      sol.appendChild(yok);
    } else if (d.tur === 'video' || d.tur === 'ses') {
      aktifOynatici = Medya.oynatici(sol, {
        adres: d.adres, tur: d.tur, ad: d.ad,
        disAc: d.ac ? function () { P.dosyaAc(d.ac); } : null,
        baslangic: P.al(medyaKonumAnahtari(d)) || 0,
        arkaPlan: arkaSesAcik,
        servis: function (ac) { if (P.arkaSes) P.arkaSes(ac, d.ad); },
        arkaBaslat: d.kaynak === 'an' && P.arkaOynat ? function (t, h) { P.arkaOynat(d.ac, t, h); } : null,
        arkaBitir: P.arkaDurdur ? function () { return P.arkaDurdur().then(function (r) { return r && r.ok ? r.konum : null; }); } : null,
        hiz: P.al('medya-hiz') || 1,
        hizDegisti: function (h) { P.yaz('medya-hiz', h); },
        konum: function (t, sure) { P.yaz(medyaKonumAnahtari(d), t > 5 && (!sure || sure - t > 5) ? Math.floor(t) : 0); },
        kareAl: function (r, t) {
          if (!aktifEditor) return;
          if (!r) { tost('Bu videodan görüntü alınamadı.'); return; }
          aktifEditor.ekle('<p><img src="' + r.src + '" data-w="' + r.w + '" data-h="' + r.h + '" data-hiza="orta" style="width: 100%;"></p><p>🎬 ' + zamanBag(t) + '&nbsp;</p>');
        },
        zamanEkle: function (t) { if (aktifEditor) aktifEditor.ekle(zamanBag(t) + '&nbsp;'); },
      });
    } else if (d.tur === 'pdf' || d.tur === 'word' || d.tur === 'excel' || d.tur === 'sunu' || d.tur === 'metin') {
      aktifGoruntu = Goruntule.ac(sol, d, {
        disAc: d.ac ? function () { P.dosyaAc(d.ac); } : null,
        birlikteAc: d.ac && P.birlikteAc ? function () { P.birlikteAc(d.ac); } : null,
        notaEkle: function (html, mesaj) { if (aktifEditor) { aktifEditor.ekle(html); tost((mesaj || 'Nota eklendi') + ' ✓'); } },
      });
    } else if (d.tur === 'resim') {
      var im = document.createElement('img'); im.className = 'medya-resim'; im.src = d.adres; im.alt = d.ad; im.crossOrigin = /^blob:/.test(d.adres) ? null : 'anonymous';
      sol.appendChild(im);
      sol.appendChild(UI.dugme('📸 Resmi nota ekle', 'cizgi kucuk', function () {
        try {
          var en = Math.min(1600, im.naturalWidth), boy = Math.round(im.naturalHeight * en / im.naturalWidth);
          var c = document.createElement('canvas'); c.width = en; c.height = boy; c.getContext('2d').drawImage(im, 0, 0, en, boy);
          if (aktifEditor) aktifEditor.ekle('<p><img src="' + c.toDataURL('image/jpeg', 0.85) + '" data-w="' + en + '" data-h="' + boy + '" data-hiza="orta" style="width: 100%;"></p><p></p>');
        } catch (e) { tost('Resim nota eklenemedi.'); }
      }));
    } else {
      var kart = el('div', 'kart medya-kart');
      kart.appendChild(el('div', 'medya-kart-simge', Medya.SIMGE[d.tur]));
      kart.appendChild(el('b', '', d.ad));
      kart.appendChild(el('p', 'soluk', Medya.AD[d.tur] + (d.boyut ? ' · ' + Medya.boyutYaz(d.boyut) : '')));
      if (d.ac) kart.appendChild(UI.dugme('📂 Dosyayı aç', 'ana', function () { P.dosyaAc(d.ac); }));
      sol.appendChild(kart);
    }
    // telefonda oynatıcı üstte sabit kalır; not araç çubuğu onun altına otursun
    if (window.ResizeObserver && aktifOynatici) {
      var ro = new ResizeObserver(function () { duzen.style.setProperty('--medya-yuk', sol.offsetHeight + 'px'); });
      ro.observe(sol);
      var eskiYokEt = aktifOynatici.yokEt;
      aktifOynatici.yokEt = function () { ro.disconnect(); eskiYokEt(); };
    }
    return { sag: sag2, zamanTik: function (t) { if (aktifOynatici) { aktifOynatici.git(t); aktifOynatici.oynat(); } } };
  }

  SAYFALAR.duzenle = {
    baslik: function (p) { return p.baslik || 'Not'; },
    altYok: true,
    ciz: function (k, p, sag) {
      var v = p.varsayilan || {};
      var md = p.medya ? medyaDuzeni(k, p) : null;
      if (md) k = md.sag;
      var bas = el('div', 'kart');
      bas.style.padding = '12px 14px'; bas.style.marginTop = '12px';
      bas.appendChild(el('b', '', v.baslik || ''));
      if (v.alt) bas.appendChild(el('div', 'soluk', v.alt));
      var zoom = p.zoom || v.zoom;
      if (zoom) {
        var z = UI.dugme('🎥 Zoom\'a katıl', 'kucuk', function () { P.zoomAc(zoom); });
        z.style.marginTop = '8px';
        bas.appendChild(z);
      }
      var egitimNotu = v.tur !== 'gunluk';
      var mevcut = P.al(p.anahtar);
      if (mevcut && mevcut.doc && !mevcut.doclar) { mevcut = docDuzelt(mevcut); P.yaz(p.anahtar, mevcut); }
      // Not Google Doküman'daysa: Docs'ta elle değiştirilmiş olabilir, önce oradan al
      if (egitimNotu && mevcut && mevcut.doc && mevcut.doc.id && !p.docBakildi) {
        p.docBakildi = true;
        if (driveBagli()) {
          var bek = el('div', 'bos', '📄 Google Doküman açılıyor…');
          k.appendChild(bek);
          Drive.bilgi(mevcut.doc.id).then(function (b) {
            var yerelZaman = Date.parse(mevcut.doc.zaman || 0) || 0, docZaman = Date.parse(b.modifiedTime || 0) || 0;
            if (b.trashed) return null;
            if (Editor.bosMu(mevcut.html) || docZaman > yerelZaman + 3000) return Drive.notOku(mevcut.doc.id).then(function (html) { return { html: html, zaman: b.modifiedTime }; });
            return null;
          }).then(function (yeni) {
            if (yeni) {
              var m2 = P.al(p.anahtar) || mevcut;
              m2.html = yerelFotolariKoru(yeni.html, mevcut.html); m2.doc.zaman = yeni.zaman; P.yaz(p.anahtar, m2);
            }
          }, function () { p.docHata = true; }).then(function () {
            if (yigin.length && yigin[yigin.length - 1].param === p) yenidenCiz();
          });
          return;
        }
        p.docHata = true;
      }
      if (egitimNotu && mevcut && mevcut.doc && Editor.bosMu(mevcut.html) && p.docHata) {
        var bk = el('div', 'kart');
        bk.style.marginTop = '12px';
        bk.appendChild(el('p', '', driveBagli() ? '📴 Not Google Doküman\'da duruyor; şu an açılamadı. İnternet gelince yeniden deneyin.' :
          '📄 Bu not Google Doküman\'da. Uygulamada açmak için Profilim\'den Google Drive\'ı bağlayın.'));
        var bd = el('div', 'eylemler'); bd.style.justifyContent = 'flex-start';
        bd.appendChild(UI.dugme('📄 Google Docs\'ta aç', 'ana', function () { P.disAc(mevcut.doc.link); }));
        bd.appendChild(UI.dugme('Yeniden dene', 'cizgi', function () { p.docBakildi = false; p.docHata = false; yenidenCiz(); }));
        bk.appendChild(bd);
        k.appendChild(bk);
        return;
      }
      if (egitimNotu && Drive.destek()) bas.appendChild(kayitYeriSecici(p.anahtar, v));
      if (egitimNotu && mevcut && mevcut.doclar) {
        var oteki = Object.keys(mevcut.doclar).filter(function (c) { return c !== CIHAZ && mevcut.doclar[c] && mevcut.doclar[c].link; });
        if (oteki.length) {
          var ob = el('div', 'oteki-not');
          oteki.forEach(function (c) {
            var d = mevcut.doclar[c];
            ob.appendChild(el('span', 'soluk', CIHAZ_AD[c] + '\'da ayrı bir notunuz var:'));
            ob.appendChild(UI.dugme('Görüntüle', 'kucuk', function () { otekiNotuGoster(c, d); }));
            ob.appendChild(UI.dugme('Docs\'ta aç', 'kucuk', function () { P.disAc(d.link); }));
          });
          bas.appendChild(ob);
        }
      }
      acikNot = p.anahtar;
      aktifEditor = Editor.ac(k, {
        anahtar: p.anahtar, varsayilan: v, bas: bas, dikte: P.tur !== 'android',
        zamanTik: md ? md.zamanTik : null, odakla: !md,
        ipucu: v.tur === 'gunluk' ? 'Bugün neler yaptınız? Yazmaya başlayın…' : v.tur === 'medya' ? (p.medya.tur === 'video' ? 'Notlarınızı yazın… 📸 "Kare al" görüntüyü, ⏱ "Zaman" o anı nota ekler.' : 'Bu dosya için notlarınızı yazın…') : 'Eğitim notlarınızı buraya yazın…',
        wordAdi: v.tur === 'medya' ? 'Not - ' + (v.baslik || '') : v.tur === 'gunluk' ? 'Günlük ' + kisaTarih(v.tarih) + ' ' + tarihten(v.tarih).getFullYear() : 'Eğitim notu - ' + (v.baslik || '') + ' - ' + kisaTarih(v.tarih || bugun()),
      });
      ustDugme(sag, IKON.word, 'Word, PDF, yazdır', function () {
        if (!aktifEditor) return;
        var l = el('div', 'secim-listesi');
        var kapat;
        function sec(yazi, tik) { var b = el('button', '', yazi); b.type = 'button'; b.addEventListener('click', function () { kapat(); tik(); }); l.appendChild(b); }
        var r0 = Editor.kayitAl(p.anahtar, v);
        var wBelge = { baslik: r0.baslik || v.baslik || '', bolumler: [{ baslik: r0.baslik || v.baslik || '', alt: r0.alt || v.alt || '', html: r0.html }] };
        if (Drive.destek()) sec('📤 Google Drive\'a Word dosyası olarak kaydet', function () {
          aktifEditor.kaydet();
          var r1 = Editor.kayitAl(p.anahtar, v);
          if (Editor.bosMu(r1.html)) { tost('Kaydedilecek not yok.'); return; }
          wBelge.bolumler[0].html = r1.html;
          driveyeWord({ anahtar: p.anahtar, belge: wBelge, baslik: v.tur === 'gunluk' ? 'Günlük' : (v.baslik || 'Not'), tarih: r1.tarih || v.tarih || bugun() });
        });
        sec('⬇️ Bu cihaza Word dosyası indir (.docx)', function () { aktifEditor.word(); });
        if (P.tur === 'android') sec('🖨 Yazdır ya da PDF olarak kaydet', function () { aktifEditor.yazdir(false); });
        else { sec('📄 PDF olarak kaydet', function () { aktifEditor.yazdir(true); }); sec('🖨 Yazdır', function () { aktifEditor.yazdir(false); }); }
        sec('📃 Sayfa görünümü: aç / kapat', function () { var a = aktifEditor.sayfa(); tost(a ? 'Sayfa görünümü açık 📃' : 'Sayfa görünümü kapalı'); });
        kapat = UI.pencere('Dışa aktar', l, [{ metin: 'Vazgeç' }]);
      });
      var docDug = null;
      function docDugmesi() {
        var m = P.al(p.anahtar);
        var link = m && m.hedef === 'doc' && m.doc && m.doc.link;
        if (link && !docDug) docDug = ustDugme(sag, IKON.doc, 'Google Docs\'ta aç', function () {
          if (aktifEditor) aktifEditor.kaydet();
          var m2 = P.al(p.anahtar);
          if (DocEsitle.kuyruk()[p.anahtar]) { DocEsitle.planla(0); tost('Son yazdıklarınız Doküman\'a gönderiliyor…'); }
          P.disAc(m2.doc.link);
        });
      }
      docDugmesi();
      window.__docLinkGeldi = function (a) { if (a === p.anahtar) docDugmesi(); };
      ustDugme(sag, IKON.sil, 'Notu sil', function () {
        UI.onay('Bu not silinsin mi? Geri alınamaz.', 'Sil', 'Vazgeç', true).then(function (e) {
          if (!e) return;
          if (Editor.Dikte.hedef === p.anahtar) Editor.Dikte.durdur();
          if (aktifEditor) { aktifEditor.kapat(); aktifEditor = null; }
          if (P.al(p.anahtar)) { P.sil(p.anahtar); Esitle.ekle(p.anahtar, null); }
          tost('Not silindi');
          geri();
        });
      });
    },
  };

  /** Notun nereye kaydedileceği: uygulamanın bulutu ya da kişinin kendi Google Drive'ı (Google Doküman). */
  function kayitYeriSecici(anahtar, varsayilan) {
    var kutu = el('div', 'kayit-yeri');
    kutu.appendChild(el('div', 'ky-baslik', '💾 Bu not nereye kaydedilsin?'));
    var sec = el('div', 'secenek kucuk-secenek');
    var bilgi = el('small', 'soluk ky-bilgi');
    function hedef() {
      var m = P.al(anahtar);
      if (m && m.hedef) return m.hedef;
      return (driveBagli() && Drive.ayar().varsayilan === 'doc') ? 'doc' : 'excel';
    }
    function ciz2() {
      sec.textContent = '';
      var h = hedef();
      var yerel = varsayilan && varsayilan.tur === 'medya';
      [['excel', yerel ? '📱 Bu cihazda' : '☁️ Uygulamada'], ['doc', '📁 Google Drive\'ımda']].forEach(function (x) {
        var b = el('button', h === x[0] ? 'secili' : '', x[1]); b.type = 'button';
        b.addEventListener('click', function () { degistir(x[0]); });
        sec.appendChild(b);
      });
      bilgi.textContent = h === 'doc'
        ? 'Not, kendi Google Drive\'ınızda Google Doküman (Word gibi bir belge) olarak durur. Fotoğraflar da belgenin içine gider.'
        : yerel ? 'Not yalnızca bu cihazda saklanır. Kaybolmasın ve öbür cihazda da açılsın diye "Google Drive\'ımda"yı seçebilirsiniz.'
          : 'Not uygulamanın bulutunda saklanır. Kendi Google Drive\'ınıza belge olarak kaydetmek için "Google Drive\'ımda"yı seçin.';
    }
    function degistir(yeni) {
      if (yeni === hedef() && P.al(anahtar)) return;
      if (yeni === 'doc' && !driveBagli()) {
        UI.onay('Notu kendi Google Drive\'ınıza kaydetmek için Drive\'ı bir kez bağlamanız gerekiyor. Şimdi bağlansın mı?', 'Bağla', 'Vazgeç').then(function (e) {
          if (!e) return;
          driveBaglan().then(function (ok) { if (ok) degistir('doc'); else ciz2(); });
        });
        return;
      }
      if (aktifEditor) aktifEditor.kaydet();
      var m = P.al(anahtar) || Object.assign({ html: '' }, varsayilan);
      m.hedef = yeni;
      if (yeni === 'excel' && m.doc) m.doc.excelde = 0;
      if (Editor.bosMu(m.html) && !m.doc) {                    // henüz yazılmamış not: yalnızca tercihi hatırla
        P.yaz(anahtar, m); ciz2();
        tost(yeni === 'doc' ? 'Yazdıklarınız Google Drive\'ınıza kaydedilecek 📁' : 'Yazdıklarınız uygulamada saklanacak ☁️');
        return;
      }
      P.yaz(anahtar, m);
      Editor.onKayit(anahtar, m);
      if (yeni === 'doc') DocEsitle.planla(0);
      ciz2();
      tost(yeni === 'doc' ? 'Not Google Drive\'ınıza kaydediliyor 📁' : 'Not bundan sonra uygulamada saklanacak ☁️');
    }
    ciz2();
    kutu.appendChild(sec);
    kutu.appendChild(bilgi);
    var gd = docGonderDugmesi(anahtar);
    kutu.appendChild(gd.el);
    var eskiCiz = ciz2;
    ciz2 = function () { eskiCiz(); gd.yaz(); };
    return kutu;
  }
  /** Kişiye özel eğitimin dosyaları (Word, PDF, sunum…): kişinin Drive'ına yüklenir, buluta linki yazılır. */
  function egitimDosyalari(k, anahtar) {
    var kayit = P.al(anahtar); if (!kayit) return;
    var kart = el('div', 'kart dosya-kutu');
    var bas = el('div', 'dosya-bas');
    bas.appendChild(el('b', '', '📎 Eğitim dosyaları'));
    var ekle = UI.dugme('+ Dosya ekle', 'kucuk ana', function () {
      if (!driveBagli()) {
        UI.onay('Dosyalar kendi Google Drive\'ınıza yüklenir. Önce Google Drive\'ı bağlamanız gerekiyor. Şimdi bağlansın mı?', 'Bağla', 'Vazgeç').then(function (e) {
          if (e) driveBaglan().then(function (ok) { if (ok) sec.click(); });
        });
        return;
      }
      sec.click();
    });
    bas.appendChild(ekle);
    kart.appendChild(bas);
    var sec = document.createElement('input');
    sec.type = 'file'; sec.multiple = true; sec.hidden = true;
    sec.accept = '.doc,.docx,.pdf,.ppt,.pptx,.xls,.xlsx,.txt,.odt,image/*';
    kart.appendChild(sec);
    var liste = el('div', 'dosya-liste');
    kart.appendChild(liste);
    function ciz2() {
      liste.textContent = '';
      var l = (P.al(anahtar) || {}).dosyalar || [];
      if (!l.length) { liste.appendChild(el('div', 'soluk', 'Bu eğitime ait Word, PDF ya da sunum dosyalarını buraya ekleyebilirsiniz.')); return; }
      l.forEach(function (d, i) {
        var sat = el('div', 'dosya-oge');
        var ad = el('button', 'dosya-ad', dosyaSimgesi(d.ad) + ' ' + d.ad); ad.type = 'button';
        ad.addEventListener('click', function () { P.disAc(d.link); });
        sat.appendChild(ad);
        var x = el('button', 'ikon-dugme', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Listeden kaldır');
        x.addEventListener('click', function () {
          UI.onay('"' + d.ad + '" bu eğitimden kaldırılsın mı? Dosya Drive\'ınızda kalır.', 'Kaldır', 'Vazgeç').then(function (e) {
            if (!e) return;
            var m = P.al(anahtar); m.dosyalar.splice(i, 1); P.yaz(anahtar, m); Esitle.ekle(anahtar, m); ciz2();
          });
        });
        sat.appendChild(x);
        liste.appendChild(sat);
      });
    }
    sec.addEventListener('change', function () {
      var dosyalar = [].slice.call(sec.files || []); sec.value = '';
      var buyuk = dosyalar.filter(function (f) { return f.size > 5 * 1024 * 1024; });
      if (buyuk.length) tost('5 MB\'tan büyük dosyalar eklenemiyor: ' + buyuk.map(function (f) { return f.name; }).join(', '), 5000);
      dosyalar = dosyalar.filter(function (f) { return f.size <= 5 * 1024 * 1024; });
      if (!dosyalar.length) return;
      var i = 0;
      function sonraki() {
        if (i >= dosyalar.length) { tost('Dosyalar eklendi ✅'); ekle.disabled = false; ekle.textContent = '+ Dosya ekle'; return; }
        var f = dosyalar[i++];
        ekle.disabled = true; ekle.textContent = '⏳ Yükleniyor ' + i + '/' + dosyalar.length;
        var fr = new FileReader();
        fr.onload = function () {
          var b64 = String(fr.result).split(',')[1] || '';
          var m0 = P.al(anahtar) || kayit;
          Drive.yolKlasoru(['Eğitim Dosyaları', String(m0.title || 'Eğitim').replace(/[\\/]/g, '-').slice(0, 80)]).then(function (kid) {
            return Drive.dosyaYukle({ ad: f.name, mime: f.type || 'application/octet-stream', b64: b64, klasorId: kid });
          }).then(function (r) {
            var m = P.al(anahtar); if (!m) return;
            m.dosyalar = (m.dosyalar || []).concat([{ ad: r.ad, id: r.id, link: r.link }]);
            P.yaz(anahtar, m); Esitle.ekle(anahtar, m); ciz2(); sonraki();
          }, function () {
            tost(f.name + ' yüklenemedi; internetinizi kontrol edin.', 4000);
            ekle.disabled = false; ekle.textContent = '+ Dosya ekle';
          });
        };
        fr.readAsDataURL(f);
      }
      sonraki();
    });
    ciz2();
    k.appendChild(kart);
  }
  function dosyaSimgesi(ad) {
    var u = String(ad || '').split('.').pop().toLowerCase();
    return { doc: '📝', docx: '📝', odt: '📝', pdf: '📕', ppt: '📊', pptx: '📊', xls: '📗', xlsx: '📗', txt: '📄', jpg: '🖼', jpeg: '🖼', png: '🖼' }[u] || '📄';
  }
  /** Öbür cihazda yazılmış notu (ayrı Doküman) uygulamada okunur hâlde gösterir. */
  function otekiNotuGoster(c, d) {
    var ic = el('div', 'oteki-icerik ed-alan');
    ic.textContent = 'Açılıyor…';
    UI.pencere('📄 ' + CIHAZ_AD[c] + '\'daki not', ic, [{ metin: 'Docs\'ta aç', tik: function () { P.disAc(d.link); } }, { metin: 'Kapat', sinif: 'ana' }]);
    if (!driveBagli()) { ic.textContent = 'Uygulamada görmek için Profilim\'den Google Drive\'ı bağlayın ya da "Docs\'ta aç"a basın.'; return; }
    Drive.notOku(d.id).then(function (html) { ic.innerHTML = Editor.temizle ? Editor.temizle(html) : html; },
      function () { ic.textContent = 'Açılamadı. İnternetinizi kontrol edin ya da "Docs\'ta aç"a basın.'; });
  }
  function driveBaglan() {
    tost('Google hesabınız açılıyor…');
    return Drive.baglan().then(function (a) {
      tost('Google Drive bağlandı ✓ ' + (a.email || ''), 3000);
      return true;
    }, function (e) {
      if (e && e.kod === 'iptal') tost('Bağlama iptal edildi.');
      else if (e && e.kod === 'ayar_yok') tost('Bu sürümde Google bağlantısı henüz hazır değil; uygulamayı güncelleyin.', 4000);
      else tost('Google Drive bağlanamadı. İnternetinizi kontrol edip yeniden deneyin.', 4000);
      return false;
    });
  }

  // ================================================================ EĞİTİM NOTLARIM
  SAYFALAR.notlar = {
    baslik: 'Eğitim notlarım',
    ciz: function (k, p, sag) {
      var l = egitimNotlari();
      ustDugme(sag, IKON.word, 'Tümünü Word\'e aktar', function () {
        var sirali = l.slice().reverse();
        Editor.wordeAktar('Eğitim notlarım ' + kisaTarih(bugun()) + ' ' + new Date().getFullYear(), {
          baslik: 'Eğitim notlarım', alt: sirali.length + ' not',
          bolumler: sirali.map(function (n) { return { baslik: n.baslik, alt: n.alt, html: n.html }; }),
        });
      });
      if (!l.length) { k.appendChild(el('div', 'bos', 'Henüz eğitim notunuz yok.')); return; }
      var ls = el('div', 'liste');
      l.forEach(function (n) { ls.appendChild(notOgesi(n)); });
      k.appendChild(ls);
    },
  };

  // ================================================================ TAKVİM (Kitap'taki gibi: Ay / Hafta / Gün)
  var takvimOdak = new Date();
  var SAAT_BAS = 6, SAAT_SON = 24;
  SAYFALAR.takvim = {
    baslik: function () { var z = znAktif(); return z ? znBaslik(z, znYilAl(z)) : 'Takvim'; },
    ciz: function (k, p, sag) {
      var zn = znAktif();
      if (ayar.takvimGorunum && !zn) { ayar.takvimGorunum = ''; ayarYaz(); }
      if (zn) { znCiz(k, zn, sag); znModDugmesi(sag); return; }
      ustDugme(sag, IKON.yenile, 'Yenile', function () { yenile(false); });
      znModDugmesi(sag);
      var mod = ayar.takvimMod;
      var bas = el('div', 'tk-bas');
      var onceki = el('button', 'ikon-dugme'); onceki.type = 'button'; onceki.setAttribute('aria-label', 'Önceki');
      onceki.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>';
      var sonraki = el('button', 'ikon-dugme'); sonraki.type = 'button'; sonraki.setAttribute('aria-label', 'Sonraki');
      sonraki.innerHTML = '<svg viewBox="0 0 24 24"><path d="M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>';
      var baslik = el('h3');
      var bugunB = UI.dugme('Bugün', 'kucuk', function () { takvimOdak = new Date(); yenidenCiz(); });
      bas.appendChild(onceki); bas.appendChild(baslik); bas.appendChild(sonraki); bas.appendChild(bugunB);
      k.appendChild(bas);
      var sec = el('div', 'secenek');
      [['ay', 'Ay'], ['hafta', 'Hafta'], ['gun', 'Gün']].forEach(function (x) {
        var b = el('button', mod === x[0] ? 'secili' : '', x[1]); b.type = 'button';
        b.addEventListener('click', function () { ayar.takvimMod = x[0]; ayarYaz(); yenidenCiz(); });
        sec.appendChild(b);
      });
      k.appendChild(sec);
      function adim(n) {
        var d = new Date(takvimOdak.getTime());
        if (mod === 'ay') d = new Date(d.getFullYear(), d.getMonth() + n, 1);
        else d = gunEkle(d, n * (mod === 'hafta' ? 7 : 1));
        takvimOdak = d; yenidenCiz();
      }
      onceki.addEventListener('click', function () { adim(-1); });
      sonraki.addEventListener('click', function () { adim(1); });
      var govde = el('div');
      k.appendChild(govde);
      // kaydırarak ileri / geri
      var x0 = null, y0 = null;
      govde.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
      govde.addEventListener('touchend', function (e) {
        if (x0 === null) return;
        var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
        x0 = null;
        if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) adim(dx < 0 ? 1 : -1);
      });
      if (mod === 'ay') ayCiz(govde, baslik);
      else zamanCiz(govde, baslik, mod === 'hafta' ? 7 : 1);
      if (!veri) govde.appendChild(el('p', 'cevrimdisi', 'Eğitimler yükleniyor…'));
      var fab = el('button', 'fab', '+'); fab.type = 'button'; fab.title = 'Kendime özel eğitim ekle'; fab.setAttribute('aria-label', 'Kendime özel eğitim ekle');
      fab.addEventListener('click', function () { kisiselFormu(null, iso(takvimOdak) < bugun() ? bugun() : iso(takvimOdak)); });
      k.appendChild(fab);
    },
  };
  function ayCiz(kap, baslik) {
    var y = takvimOdak.getFullYear(), m = takvimOdak.getMonth();
    baslik.textContent = AYLAR[m] + ' ' + y;
    var ilk = new Date(y, m, 1);
    var bas = gunEkle(ilk, -(gunNo(ilk) - 1));
    var son = gunEkle(bas, 41);
    var olaylar = egitimler(iso(bas), iso(son));
    var grid = el('div', 'ay');
    GUN_KISA.forEach(function (g) { grid.appendChild(el('div', 'gun-adi', g)); });
    for (var i = 0; i < 42; i++) {
      (function (d) {
        var s = iso(d);
        var h = el('button', 'hucre' + (d.getMonth() !== m ? ' disari' : '') + (bugunMu(s) ? ' bugun' : ''));
        h.type = 'button';
        h.appendChild(el('span', 'no', d.getDate()));
        var gunun = olaylar.filter(function (o) { return o.tarih === s; });
        gunun.slice(0, 2).forEach(function (o) { h.appendChild(el('span', 'cip' + (notVar(o) ? ' notlu' : '') + (o.kisisel ? ' ozel' : ''), (o.start ? o.start + ' ' : '') + o.title)); });
        var yg = yapilacakGun(iso(d));
        if (yg.isler.length) {
          var bitenler = yg.isler.filter(function (x) { return x.bitti; }).length;
          h.appendChild(el('span', 'cip cip-is' + (bitenler === yg.isler.length ? ' tamam' : ''), '☑ ' + bitenler + '/' + yg.isler.length));
        }
        if (gunun.length > 2) h.appendChild(el('span', 'fazla', '+' + (gunun.length - 2)));
        h.addEventListener('click', function () { takvimOdak = d; ayar.takvimMod = 'gun'; ayarYaz(); yenidenCiz(); });
        grid.appendChild(h);
      })(gunEkle(bas, i));
    }
    kap.appendChild(grid);
  }
  function zamanCiz(kap, baslik, gunSayi) {
    if (gunSayi === 1) yapilacakKarti(kap, iso(takvimOdak), false);
    var bas = gunSayi === 7 ? gunEkle(takvimOdak, -(gunNo(takvimOdak) - 1)) : new Date(takvimOdak.getTime());
    var son = gunEkle(bas, gunSayi - 1);
    if (gunSayi === 7) baslik.textContent = bas.getDate() + (bas.getMonth() !== son.getMonth() ? ' ' + AYLAR[bas.getMonth()].slice(0, 3) : '') + ' – ' + son.getDate() + ' ' + AYLAR[son.getMonth()] + ' ' + son.getFullYear();
    else baslik.textContent = uzunTarih(iso(bas));
    var olaylar = egitimler(iso(bas), iso(son));
    var SY = 44;                                       // bir saatin yüksekliği (ince ızgara)
    var sablon = '44px repeat(' + gunSayi + ', 1fr)';
    var z = el('div', 'zaman');
    var gunler = [];
    for (var i = 0; i < gunSayi; i++) gunler.push(gunEkle(bas, i));
    if (gunSayi === 7) {
      var bsl = el('div', 'basliklar'); bsl.style.gridTemplateColumns = sablon;
      bsl.appendChild(el('div'));
      gunler.forEach(function (d) {
        var h = el('div', bugunMu(iso(d)) ? 'bugun' : '', GUN_KISA[gunNo(d) - 1]);
        h.appendChild(el('b', '', d.getDate()));
        h.addEventListener('click', function () { takvimOdak = d; ayar.takvimMod = 'gun'; ayarYaz(); yenidenCiz(); });
        bsl.appendChild(h);
      });
      z.appendChild(bsl);
    }
    var saatsiz = olaylar.filter(function (o) { return !o.start; });
    if (saatsiz.length) {
      var tg = el('div', 'tumgun'); tg.style.gridTemplateColumns = sablon;
      tg.appendChild(el('div'));
      gunler.forEach(function (d) {
        var c = el('div');
        saatsiz.filter(function (o) { return o.tarih === iso(d); }).forEach(function (o) {
          var b = el('div', 'cip-tg' + (o.kisisel ? ' ozel' : ''), o.title); b.addEventListener('click', function () { git('egitim', o); }); c.appendChild(b);
        });
        tg.appendChild(c);
      });
      z.appendChild(tg);
    }
    var izg = el('div', 'izgara'); izg.style.gridTemplateColumns = sablon;
    var yuk = (SAAT_SON - SAAT_BAS) * SY;
    var sc = el('div', 'saat-col'); sc.style.height = yuk + 'px';
    for (var s = SAAT_BAS + 1; s < SAAT_SON; s++) { var e = el('div', 'saat-et', iki(s) + ':00'); e.style.top = (s - SAAT_BAS) * SY + 'px'; sc.appendChild(e); }
    izg.appendChild(sc);
    var simdi = new Date();
    gunler.forEach(function (d) {
      var col = el('div', 'sutun'); col.style.height = yuk + 'px';
      for (var s2 = SAAT_BAS + 1; s2 < SAAT_SON; s2++) { var c = el('div', 'cizgi-s'); c.style.top = (s2 - SAAT_BAS) * SY + 'px'; col.appendChild(c); }
      var gunun = olaylar.filter(function (o) { return o.tarih === iso(d) && o.start; });
      // çakışanları yan yana diz
      var sutunlar = [];
      gunun.forEach(function (o) {
        var b0 = Math.max(dakika(o.start), SAAT_BAS * 60), b1 = Math.max(b0 + 30, o.end && dakika(o.end) > dakika(o.start) ? dakika(o.end) : b0 + 60);
        o._b0 = b0; o._b1 = b1;
        var yer = 0; while (sutunlar[yer] && sutunlar[yer] > b0) yer++;
        sutunlar[yer] = b1; o._yer = yer;
      });
      var genis = Math.max(1, sutunlar.length);
      gunun.forEach(function (o) {
        var b = el('button', 'olay' + (o.kisisel ? ' ozel' : '')); b.type = 'button';
        b.style.top = ((o._b0 - SAAT_BAS * 60) / 60 * SY) + 'px';
        b.style.height = Math.max(22, (o._b1 - o._b0) / 60 * SY - 2) + 'px';
        b.style.left = 'calc(' + (o._yer * 100 / genis) + '% + 2px)';
        b.style.right = 'auto'; b.style.width = 'calc(' + (100 / genis) + '% - 4px)';
        b.appendChild(el('b', '', o.title + (notVar(o) ? ' 📝' : '')));
        if (gunSayi === 1) b.appendChild(el('span', '', saatAraligi(o)));
        b.addEventListener('click', function () { git('egitim', o); });
        col.appendChild(b);
      });
      if (bugunMu(iso(d))) {
        var dk = simdi.getHours() * 60 + simdi.getMinutes();
        if (dk >= SAAT_BAS * 60) { var cz = el('div', 'simdi'); cz.style.top = ((dk - SAAT_BAS * 60) / 60 * SY) + 'px'; col.appendChild(cz); }
      }
      izg.appendChild(col);
    });
    z.appendChild(izg);
    kap.appendChild(z);
    if (gunSayi === 1 && !olaylar.length) { var bos = el('div', 'bos', 'Bu gün eğitim yok.'); bos.style.marginTop = '12px'; kap.insertBefore(bos, z); }
    // 07:00 civarına kaydır (bugünse şimdiki saate)
    setTimeout(function () {
      var hedefSaat = bugunMu(iso(bas)) || (gunSayi === 7 && iso(bas) <= bugun() && bugun() <= iso(son)) ? Math.max(SAAT_BAS, simdi.getHours() - 2) : 7;
      var ilk = olaylar.filter(function (o) { return o.start; })[0];
      if (ilk && gunSayi === 1) hedefSaat = Math.max(SAAT_BAS, +ilk.start.slice(0, 2) - 1);
      var y = z.getBoundingClientRect().top + window.scrollY + (hedefSaat - SAAT_BAS) * SY - 120;
      window.scrollTo(0, Math.max(0, y));
    }, 0);
  }


  // ================================================================ ZİNCİR — "Zinciri kırma" yılı (Takvim'in sağ üst menüsü)
  // Eğitim Yılı sabittir: eğitim notu yazılan her gün kendiliğinden işaretlenir.
  // Kişinin eklediği mottolarda başta görevler yazılır; her gün görevlere tik atılır.
  // Kayıt: K('z:<id>') = { yil, motto, yilAdi, gorevler:[{id, emoji, metin}], kural:'hepsi'|'biri', hedef, renk, tikler:{ tarih: [görev id] }, sayac, olusturma }
  var ZN_RENKLER = ['#E08600', '#1E88E5', '#2E7D32', '#C2185B', '#6A1B9A', '#00897B'];
  var ZN_EMOJI = ['✅', '🚶', '🏃', '💪', '🧘', '💧', '🍎', '🥗', '😴', '📖', '📚', '✍️', '🙏', '📿', '🧠', '🎯', '💰', '🚭', '📵', '🌅', '🧹', '👪', '❤️', '🎵'];
  var znYil = null, znMenuKapat = null, znSonDikey = null;

  function znKayit(id) {
    if (!id || !hesap) return null;
    if (id === 'egitim') {
      return Object.assign({ motto: 'Bu yıl benim için eğitim yılıdır', yilAdi: 'Eğitim', hedef: 4, renk: '' }, P.al(K('z:egitim')) || {}, { id: 'egitim', sabit: true });
    }
    var z = P.al(K('z:' + id));
    return z && z.yil ? Object.assign({ gorevler: [], tikler: {}, kural: 'hepsi', hedef: 4 }, z, { id: id }) : null;
  }
  function znMottolar() {
    var h = hepsi('z:'), l = [];
    Object.keys(h).forEach(function (a) { var id = a.slice(K('z:').length); if (id !== 'egitim') { var z = znKayit(id); if (z) l.push(z); } });
    l.sort(function (a, b) { return (b.yil - a.yil) || String(a.olusturma || '').localeCompare(String(b.olusturma || '')); });
    return l;
  }
  function znAktif() { return znKayit(ayar.takvimGorunum); }
  function znBaslik(z, yil) { return (z.yilAdi || 'Benim') + ' Yılı ' + yil; }
  function znYilAl(z) { return z.sabit ? (znYil || Zincir.isoYil(new Date())) : z.yil; }
  function znYaz(z) {
    var kayit = Object.assign({}, z); delete kayit.id; delete kayit.sabit;
    var a = K('z:' + z.id);
    P.yaz(a, kayit);
    Esitle.ekle(a, kayit);
  }
  function znDikey() {
    var y = ayar.zincirYon || 'oto';
    return y === 'kum' ? true : y === 'sonsuz' ? false : window.innerWidth < 760;
  }
  function haftaAraligi(pzt) {
    var paz = gunEkle(pzt, 6);
    return pzt.getDate() + (pzt.getMonth() !== paz.getMonth() ? ' ' + AYLAR[pzt.getMonth()] : '') + '–' + paz.getDate() + ' ' + AYLAR[paz.getMonth()];
  }

  /** İşaretli günler: { 'YYYY-AA-GG': true }. Eğitim Yılı'nda eğitim notu olan günler; mottolarda görevleri biten günler. */
  function znIsaretli(z) {
    var m = {};
    if (z.sabit) { egitimNotlari().forEach(function (n) { if (n.tarih) m[n.tarih] = true; }); return m; }
    var ids = (z.gorevler || []).map(function (g) { return g.id; });
    if (!ids.length) return m;
    Object.keys(z.tikler || {}).forEach(function (t) {
      var biten = (z.tikler[t] || []).filter(function (x) { return ids.indexOf(x) >= 0; }).length;
      if (z.kural === 'biri' ? biten > 0 : biten === ids.length) m[t] = true;
    });
    return m;
  }
  /** Yılın haftaları, her haftada kaç gün işaretli ve özet sayılar. */
  function znDurum(z, yil) {
    var pzt = Zincir.haftalar(yil), isaretli = znIsaretli(z), bs = bugun(), hedef = z.hedef || 4;
    var l = pzt.map(function (p, i) {
      var gunler = [], say = 0;
      for (var g = 0; g < 7; g++) { var s = iso(gunEkle(p, g)); gunler.push({ tarih: s, var: !!isaretli[s] }); if (isaretli[s]) say++; }
      return { no: i + 1, pzt: p, gun: say, gunler: gunler };
    });
    var ilk = l[0].gunler[0].tarih, son = l[l.length - 1].gunler[6].tarih;
    var simdi = bs < ilk ? -1 : bs > son ? l.length : l.filter(function (h) { return h.gunler[0].tarih <= bs; }).length - 1;
    var kapanan = 0, parlayan = 0, enUzun = 0, seri = 0, toplam = 0;
    l.forEach(function (h, i) {
      if (i > simdi) return;
      toplam += h.gun;
      if (h.gun >= hedef) { kapanan++; seri++; enUzun = Math.max(enUzun, seri); } else if (i < simdi) seri = 0;
      if (h.gun > hedef) parlayan++;
    });
    return { yil: yil, l: l, simdi: simdi, gelecek: simdi < 0, bitti: simdi >= l.length, kapanan: kapanan, parlayan: parlayan, enUzun: enUzun, toplam: toplam, hedef: hedef };
  }
  function znOzet(z) { var d = znDurum(z, znYilAl(z)); return d.kapanan + '/' + d.l.length + ' halka · ' + d.toplam + ' gün'; }

  /** Takvim'in sağ üstündeki açılır menü düğmesi. */
  function znModDugmesi(sag) {
    var z = znAktif();
    var b = el('button', 'zn-mod', (z ? '♾️ ' + (z.yilAdi || (z.sabit ? 'Eğitim' : 'Motto')) : '📅 Takvim') + ' ▾');
    b.type = 'button'; b.setAttribute('aria-label', 'Görünüm: takvim ya da yıl mottosu');
    b.addEventListener('click', function () { znMenuAc(); });
    sag.insertBefore(b, sag.firstChild);
  }
  function znMenuAc() {
    if (znMenuKapat) { znMenuKapat(); return; }
    var secili = znAktif() ? znAktif().id : '';
    var perde = el('div', 'zn-menu-perde'), m = el('div', 'zn-menu');
    m.setAttribute('role', 'menu');
    function oge(simge, baslik, alt, sec, tik, renk) {
      var b = el('button', 'zn-menu-oge' + (sec ? ' secili' : '')); b.type = 'button';
      var s = el('span', 'zn-menu-simge', simge); if (renk) s.style.background = Zincir.karis(renk, '#ffffff', 0.82);
      b.appendChild(s);
      var t = el('span', 'zn-menu-yazi'); t.appendChild(el('b', '', baslik)); if (alt) t.appendChild(el('small', '', alt));
      b.appendChild(t);
      if (sec) b.appendChild(el('span', 'zn-menu-tik', '✓'));
      b.addEventListener('click', function () { znMenuKapat(); tik(); });
      m.appendChild(b);
    }
    function sec(id) { ayar.takvimGorunum = id; ayarYaz(); yenidenCiz(); window.scrollTo(0, 0); }
    oge('📅', 'Takvim', 'Ay / hafta / gün görünümü', !secili, function () { sec(''); });
    m.appendChild(el('hr'));
    var eg = znKayit('egitim');
    oge('♾️', znBaslik(eg, znYilAl(eg)), 'Eğitim notlarından, otomatik · ' + znOzet(eg), secili === 'egitim', function () { sec('egitim'); });
    znMottolar().forEach(function (z) {
      oge('♾️', znBaslik(z, z.yil), (z.gorevler || []).length + ' görev · ' + znOzet(z), secili === z.id, function () { sec(z.id); }, z.renk);
    });
    m.appendChild(el('hr'));
    oge('➕', 'Yeni motto ekle', 'Kendi yılınızı ilan edin, görevlerinizi yazın', false, function () { znFormu(null); });
    perde.appendChild(m);
    perde.addEventListener('click', function (e) { if (e.target === perde) znMenuKapat(); });
    $('katman').appendChild(perde);
    znMenuKapat = function () { perde.remove(); znMenuKapat = null; return true; };
  }

  /** Lejant: 1-2-3 gün yay, hedefte kapanır, fazlası parlar. */
  function znLejant(z) {
    var renk = z.renk || '#E08600', hedef = z.hedef || 4;
    var dol = z.renk ? Zincir.karis(renk, '#ffffff', 0.35) : '#F0A92E', kny = z.renk ? Zincir.karis(renk, '#000000', 0.45) : '#8A4F00', isn = z.renk || '#E39A00';
    function halka(g) {
      var s = '<svg viewBox="-20 -20 40 40" aria-hidden="true">';
      if (g > hedef) for (var k = 0; k < 10; k++) { var a = k / 10 * 6.283; s += '<line x1="' + (Math.cos(a) * 12.5).toFixed(2) + '" y1="' + (Math.sin(a) * 12.5).toFixed(2) + '" x2="' + (Math.cos(a) * 17).toFixed(2) + '" y2="' + (Math.sin(a) * 17).toFixed(2) + '" stroke="' + isn + '" stroke-width="2.2" stroke-linecap="round"/>'; }
      s += '<circle r="10" fill="' + (g >= hedef ? dol : 'none') + '" stroke="' + (g >= hedef ? kny : '#B8AC96') + '" stroke-width="1.5"' + (g >= hedef ? '' : ' stroke-dasharray="3 2.5"') + '/>';
      var dilim = 360 / hedef;
      for (var y = 0; y < g && g < hedef; y++) {
        var a1 = (y * dilim + 6 - 90) * Math.PI / 180, a2 = ((y + 1) * dilim - 6 - 90) * Math.PI / 180;
        s += '<path d="M' + (Math.cos(a1) * 10).toFixed(2) + ' ' + (Math.sin(a1) * 10).toFixed(2) + ' A10 10 0 0 1 ' + (Math.cos(a2) * 10).toFixed(2) + ' ' + (Math.sin(a2) * 10).toFixed(2) + '" fill="none" stroke="#2B2B2B" stroke-width="3" stroke-linecap="round"/>';
      }
      return s + '</svg>';
    }
    var d = el('div', 'zn-lejant'), h = '';
    for (var g = 1; g < hedef && g <= 3; g++) h += '<div>' + halka(g) + g + '. gün</div>';
    h += '<div>' + halka(hedef) + hedef + '. gün: kapanır</div>';
    if (hedef < 7) h += '<div>' + halka(hedef + 1) + (hedef + 1 < 7 ? (hedef + 1) + '–7' : '7') + ': parlar</div>';
    d.innerHTML = h;
    return d;
  }

  /** Zincir sayfası (Takvim sekmesinde, menüden seçilince). */
  function znCiz(k, z, sag) {
    var yil = znYilAl(z);
    if (z.sabit) znYil = yil;
    var d = znDurum(z, yil), dikey = znDikey();
    znSonDikey = dikey;
    ustDugme(sag, IKON.duzenle, z.sabit ? 'Eğitim Yılı ayarları' : 'Mottoyu düzenle', function () { znFormu(z); });

    var sayfa = el('div', 'zn-sayfa' + (dikey ? '' : ' yatay'));
    var sol = el('div', 'zn-sol'), yan = el('div', 'zn-yan');
    sayfa.appendChild(sol); sayfa.appendChild(yan);
    k.appendChild(sayfa);

    if (z.sabit) {                                                     // yıl seçici
      var ys = el('div', 'zn-yil');
      var ge = el('button', 'ikon-dugme'); ge.type = 'button'; ge.setAttribute('aria-label', 'Önceki yıl');
      ge.innerHTML = '<svg viewBox="0 0 24 24"><path d="M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>';
      var il = el('button', 'ikon-dugme'); il.type = 'button'; il.setAttribute('aria-label', 'Sonraki yıl');
      il.innerHTML = '<svg viewBox="0 0 24 24"><path d="M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>';
      var buYil = Zincir.isoYil(new Date());
      il.disabled = yil >= buYil + 1;
      ge.addEventListener('click', function () { znYil = yil - 1; yenidenCiz(); });
      il.addEventListener('click', function () { znYil = yil + 1; yenidenCiz(); });
      ys.appendChild(ge); ys.appendChild(el('b', '', String(yil))); ys.appendChild(il);
      if (yil !== buYil) ys.appendChild(UI.dugme('Bu yıl', 'kucuk', function () { znYil = buYil; yenidenCiz(); }));
      sol.appendChild(ys);
    } else znBugunKarti(sol, z, d);
    if (Esitle.zEski && !z.sabit) sol.appendChild(el('div', 'afis', '☁️ Mottolarınız şimdilik bu cihazda duruyor; Excel kodu güncellenince diğer cihazınıza da geçer.'));

    var kart = el('div', 'zn-kart');
    kart.innerHTML = Zincir.svg({
      yil: yil, haftalar: d.l, bugunHafta: d.bitti ? null : d.simdi, dikey: dikey, motto: z.motto, yilAdi: z.yilAdi, renk: z.renk, hedef: d.hedef,
      ipucu: function (i) { var h = d.l[i]; return h.no + '. hafta · ' + haftaAraligi(h.pzt) + (i <= d.simdi ? ' · ' + h.gun + ' gün' : ''); },
    });
    kart.addEventListener('click', function (e) {
      var g = e.target && e.target.closest ? e.target.closest('[data-i]') : null;
      if (g) znHaftaSayfasi(z.id, yil, +g.getAttribute('data-i'));
    });
    kart.appendChild(znLejant(z));
    kart.appendChild(el('div', 'zn-ipucu', z.sabit ? 'Bir haftaya dokunun: o haftanın günleri ve eğitim notları açılır.' : 'Bir haftaya dokunun: günlerin karşısındaki görevlere tik atın.'));
    sol.appendChild(kart);

    var ist = el('div', 'zn-istat');
    [[d.kapanan + ' / ' + d.l.length, 'kapanan halka'], ['☀️ ' + d.parlayan, 'parlayan hafta'], ['🔗 ' + d.enUzun, 'en uzun zincir']].forEach(function (x) {
      var c = el('div'); c.appendChild(el('b', '', x[0])); c.appendChild(el('small', '', x[1])); ist.appendChild(c);
    });
    yan.appendChild(ist);
    if (d.simdi >= 0 && d.simdi < d.l.length) znBuHafta(yan, z, d);
    else if (d.gelecek) yan.appendChild(el('div', 'kart zn-bilgi', '🗓 ' + yil + ' yılı ' + uzunTarih(iso(d.l[0].pzt)) + ' günü başlıyor. İlk halka o hafta dolmaya başlar.'));
    else yan.appendChild(el('div', 'kart zn-bilgi', '🏁 ' + yil + ' tamamlandı: ' + d.toplam + ' gün, ' + d.kapanan + ' halka.'));

    var ey = el('div', 'kart zn-eylem');
    var yb = el('div', 'zn-eylem-satir');
    if (P.tur === 'android') yb.appendChild(UI.dugme('🖨 Yazdır / PDF', 'cizgi kucuk', function () { znYazdir(z, d, false); }));
    else { yb.appendChild(UI.dugme('📄 PDF olarak kaydet', 'cizgi kucuk', function () { znYazdir(z, d, true); })); yb.appendChild(UI.dugme('🖨 Yazdır', 'cizgi kucuk', function () { znYazdir(z, d, false); })); }
    ey.appendChild(yb);
    var gs = el('div', 'secenek zn-yon');
    [['oto', 'Otomatik'], ['sonsuz', '♾️ Yatay'], ['kum', '⏳ Dikey']].forEach(function (x) {
      var b = el('button', (ayar.zincirYon || 'oto') === x[0] ? 'secili' : '', x[1]); b.type = 'button';
      b.addEventListener('click', function () { ayar.zincirYon = x[0]; ayarYaz(); yenidenCiz(); });
      gs.appendChild(b);
    });
    ey.appendChild(gs);
    yan.appendChild(ey);
  }

  /** Eğitim Yılı: bu haftanın günleri (eğitim notu olanlar dolu). */
  function znBuHafta(kap, z, d) {
    var h = d.l[d.simdi], kalan = Math.max(0, d.hedef - h.gun);
    var c = el('div', 'kart zn-buhafta');
    var b = el('h4', '', 'Bu hafta · ' + h.no + '. hafta ');
    b.appendChild(el('small', '', '(' + haftaAraligi(h.pzt) + ')'));
    c.appendChild(b);
    var ne = z.sabit ? 'eğitim notu yazdınız' : 'görevlerinizi bitirdiniz';
    var p = el('p');
    if (!h.gun) p.textContent = z.sabit ? 'Bu hafta henüz eğitim notu yok. İlk notla halkanın ilk parçası çizilir.' : 'Bu hafta henüz tamamlanan gün yok.';
    else if (kalan) { p.appendChild(document.createTextNode(h.gun + ' gün ' + ne + '. ')); p.appendChild(el('b', 'zn-yesil', kalan + ' gün daha, halka kapansın.')); }
    else if (h.gun === d.hedef) { p.appendChild(document.createTextNode(h.gun + ' gün ' + ne + '. ')); p.appendChild(el('b', 'zn-yesil', 'Halka kapandı! Her yeni gün onu güneş gibi parlatır.')); }
    else { p.appendChild(document.createTextNode(h.gun + ' gün ' + ne + '. ')); p.appendChild(el('b', 'zn-yesil', 'Halkanız güneş gibi parlıyor ☀️')); }
    c.appendChild(p);
    var gl = el('div', 'zn-gunler');
    h.gunler.forEach(function (g, i) {
      var x = el('button', ''); x.type = 'button';
      var t = tarihten(g.tarih);
      var top = el('i', g.var ? 'v' : bugunMu(g.tarih) ? 'b' : '', g.var ? '✓' : String(t.getDate()));
      if (z.renk && g.var) top.style.background = z.renk;
      x.appendChild(top); x.appendChild(document.createTextNode(GUN_KISA[i]));
      x.addEventListener('click', function () { znHaftaSayfasi(z.id, d.yil, d.simdi); });
      gl.appendChild(x);
    });
    c.appendChild(gl);
    kap.appendChild(c);
  }

  /** Mottolarda: bugünün görevleri, dokununca tik. */
  function znBugunKarti(kap, z, d) {
    var c = el('div', 'kart zn-bugun');
    var bs = bugun();
    if (d.gelecek) {
      c.appendChild(el('h4', '', '🗓 Yılınız ' + uzunTarih(iso(d.l[0].pzt)) + ' başlıyor'));
      c.appendChild(el('p', 'soluk', 'O günden itibaren görevlerinizi buradan işaretleyeceksiniz: ' + (z.gorevler || []).map(function (g) { return g.emoji + ' ' + g.metin; }).join(', ') + '.'));
      kap.appendChild(c); return;
    }
    if (d.bitti) { c.appendChild(el('h4', '', '🏁 ' + z.yil + ' tamamlandı: ' + d.toplam + ' gün, ' + d.kapanan + ' halka')); kap.appendChild(c); return; }
    var tik = (z.tikler && z.tikler[bs]) || [], gorev = z.gorevler || [];
    var biten = gorev.filter(function (g) { return tik.indexOf(g.id) >= 0; }).length;
    var tamam = z.kural === 'biri' ? biten > 0 : gorev.length && biten === gorev.length;
    c.appendChild(el('h4', '', 'Bugün · ' + uzunTarih(bs).replace(/ \d{4}/, '')));
    c.appendChild(el('div', 'soluk zn-kucuk', tamam ? '✓ Bugün halkaya işlendi' + (biten < gorev.length ? ' (' + biten + '/' + gorev.length + ' görev)' : '') :
      biten + '/' + gorev.length + ' görev · ' + (z.kural === 'biri' ? 'bir görev bitince' : (gorev.length - biten) + ' görev kaldı,') + ' bugün halkaya işlensin'));
    gorev.forEach(function (g) {
      var v = tik.indexOf(g.id) >= 0;
      var r = el('button', 'zn-tik-satir' + (v ? ' v' : '')); r.type = 'button';
      var kt = el('span', 'zn-kt' + (v ? ' v' : ''), '✓'); if (v && z.renk) { kt.style.background = z.renk; kt.style.borderColor = z.renk; }
      r.appendChild(kt); r.appendChild(el('span', 'zn-em', g.emoji || '✅')); r.appendChild(el('span', 'zn-metin', g.metin));
      r.addEventListener('click', function () { znTikle(z.id, bs, g.id); yenidenCiz(); });
      c.appendChild(r);
    });
    if (!gorev.length) c.appendChild(UI.dugme('Görev ekle', 'kucuk', function () { znFormu(z); }));
    kap.appendChild(c);
  }
  function znTikle(id, tarih, gid) {
    var z = znKayit(id);
    if (!z || tarih > bugun()) return;
    var t = Object.assign({}, z.tikler || {}), l = (t[tarih] || []).slice(), i = l.indexOf(gid);
    if (i >= 0) l.splice(i, 1); else l.push(gid);
    if (l.length) t[tarih] = l; else delete t[tarih];
    z.tikler = t;
    znYaz(z);
  }

  /** Haftaya dokununca: Eğitim Yılı'nda o haftanın eğitim notları (dokununca açılır); mottolarda görev tikleri. */
  function znHaftaSayfasi(id, yil, i) {
    var ic = el('div', 'zn-hafta'), kapat = null;
    function doldur() {
      var z = znKayit(id);
      if (!z) { if (kapat) kapat(); return; }
      var d = znDurum(z, yil), h = d.l[i], hedef = d.hedef;
      ic.textContent = '';
      var bas = el('div', 'zn-hafta-bas');
      bas.appendChild(el('span', 'zn-hafta-simge', h.gun > hedef ? '☀️' : h.gun >= hedef ? '🟠' : h.gun ? '◔' : '○'));
      var bt = el('div');
      var b = el('b', '', h.no + '. hafta '); bt.appendChild(b);
      bt.appendChild(el('span', 'soluk', '· ' + haftaAraligi(h.pzt)));
      var ozet = i > d.simdi ? 'Bu hafta henüz gelmedi' : h.gun + ' gün' + (z.sabit ? ' eğitim notu' : ' tamam') + ' · ' +
        (h.gun > hedef ? 'halka kapandı ve parladı' : h.gun >= hedef ? 'halka kapandı' : i === d.simdi ? (hedef - h.gun) + ' gün daha, halka kapansın' : 'yarım kaldı, sıradaki halkadan devam');
      bt.appendChild(el('div', 'soluk zn-kucuk', ozet));
      bas.appendChild(bt);
      ic.appendChild(bas);
      if (z.sabit) znHaftaNotlari(ic, h, function () { if (kapat) kapat(); });
      else znHaftaTikleri(ic, z, h, function () { doldur(); yenidenCiz(); });
    }
    doldur();
    kapat = UI.pencere(null, ic, [{ metin: 'Kapat' }]);
  }
  function znHaftaNotlari(ic, h, kapat) {
    var notlar = {};
    egitimNotlari().forEach(function (n) { if (n.tarih >= h.gunler[0].tarih && n.tarih <= h.gunler[6].tarih) (notlar[n.tarih] = notlar[n.tarih] || []).push(n); });
    var plan = egitimler(h.gunler[0].tarih, h.gunler[6].tarih);
    h.gunler.forEach(function (g, gi) {
      var t = tarihten(g.tarih), satir = el('div', 'zn-gun-satir' + (bugunMu(g.tarih) ? ' bugun' : ''));
      var gad = el('div', 'zn-gad', GUN_KISA[gi] + ' ' + t.getDate());
      satir.appendChild(gad);
      satir.appendChild(el('span', 'zn-dr' + (g.var ? ' v' : ''), g.var ? '✓' : ''));
      var sag = el('div', 'zn-gun-icerik');
      var ln = (notlar[g.tarih] || []).slice().sort(function (a, b) { return (a.saat || '').localeCompare(b.saat || ''); });
      ln.forEach(function (n) {
        var nb = el('button', 'zn-not'); nb.type = 'button';
        nb.appendChild(el('b', '', (n.hedef === 'doc' ? '📄 ' : '📝 ') + (n.baslik || 'Eğitim notu')));
        var on = Editor.duzMetin(n.html, 90) || (docVar(n) ? 'Google Doküman' : '');
        nb.appendChild(el('small', '', (n.saat ? n.saat + ' · ' : '') + on));
        nb.appendChild(el('span', 'zn-ac', 'Aç ›'));
        nb.addEventListener('click', function () { kapat(); kayitliNotuAc(n); });
        sag.appendChild(nb);
      });
      if (!ln.length) {
        var gunun = plan.filter(function (o) { return o.tarih === g.tarih; });
        if (gunun.length && g.tarih <= bugun()) gunun.forEach(function (o) {
          var ab = el('button', 'zn-not bos'); ab.type = 'button';
          ab.appendChild(el('b', '', o.title));
          ab.appendChild(el('small', '', (o.start ? o.start + ' · ' : '') + 'Not yok — dokunun, not alın'));
          ab.appendChild(el('span', 'zn-ac', 'Not al ›'));
          ab.addEventListener('click', function () { kapat(); egitimNotuAc(o); });
          sag.appendChild(ab);
        });
        else sag.appendChild(el('small', 'soluk', g.tarih > bugun() ? '—' : 'Not yok'));
      }
      satir.appendChild(sag);
      ic.appendChild(satir);
    });
    ic.appendChild(el('p', 'soluk zn-kucuk', 'Eğitim notu yazdığınız günler kendiliğinden işaretlenir, tik atmanıza gerek yok. Nota dokununca hemen açılır.'));
  }
  function znHaftaTikleri(ic, z, h, degisti) {
    var gorev = z.gorevler || [];
    if (!gorev.length) { ic.appendChild(el('p', 'soluk', 'Bu mottoda henüz görev yok. Düzenle\'den görev ekleyin.')); return; }
    var kap = el('div', 'zn-izgara-kap'), tb = el('table', 'zn-izgara');
    var ust = el('tr'); ust.appendChild(el('th'));
    gorev.forEach(function (g) { var th = el('th'); th.appendChild(el('b', '', g.emoji || '✅')); th.appendChild(el('span', '', g.metin)); ust.appendChild(th); });
    var thg = el('th'); thg.appendChild(el('b', '', '⭕')); thg.appendChild(el('span', '', 'Gün')); ust.appendChild(thg);
    tb.appendChild(ust);
    h.gunler.forEach(function (g, gi) {
      var gelecek = g.tarih > bugun(), tr = el('tr', bugunMu(g.tarih) ? 'bugun' : gelecek ? 'gelecek' : '');
      var td0 = el('td', 'g', GUN_KISA[gi] + ' ' + tarihten(g.tarih).getDate());
      if (bugunMu(g.tarih)) td0.appendChild(el('small', '', 'bugün'));
      tr.appendChild(td0);
      var tik = (z.tikler && z.tikler[g.tarih]) || [];
      gorev.forEach(function (gv) {
        var v = tik.indexOf(gv.id) >= 0, td = el('td');
        var kb = el('button', 'zn-kt' + (v ? ' v' : ''), '✓'); kb.type = 'button';
        kb.setAttribute('aria-label', gv.metin + ' — ' + GUN_KISA[gi] + (v ? ' (yapıldı)' : ''));
        if (v && z.renk) { kb.style.background = z.renk; kb.style.borderColor = z.renk; }
        kb.disabled = gelecek;
        kb.addEventListener('click', function () { znTikle(z.id, g.tarih, gv.id); degisti(); });
        td.appendChild(kb); tr.appendChild(td);
      });
      var tdd = el('td'), dr = el('span', 'zn-dr' + (g.var ? ' v' : ''), g.var ? '✓' : '');
      if (g.var && z.renk) dr.style.background = z.renk;
      tdd.appendChild(dr); tr.appendChild(tdd);
      tb.appendChild(tr);
    });
    kap.appendChild(tb);
    ic.appendChild(kap);
    ic.appendChild(el('p', 'soluk zn-kucuk', 'Görevin karşısındaki kutuya dokunun, tik atılsın. ' +
      (z.kural === 'biri' ? 'Bir görev bitince o gün halkaya işlenir.' : 'Bir günün bütün görevleri bitince o gün halkaya bir parça olarak işlenir.')));
  }

  /** Yeni motto / mottoyu düzenle / Eğitim Yılı ayarları. */
  function znFormu(z) {
    var yeni = !z, sabit = !!(z && z.sabit);
    var buYil = Zincir.isoYil(new Date()), aralik = new Date().getMonth() === 11;
    var v = z ? JSON.parse(JSON.stringify(z)) : { yil: aralik ? buYil + 1 : buYil, motto: '', yilAdi: '', gorevler: [], kural: 'hepsi', hedef: 4, renk: ZN_RENKLER[1], tikler: {}, sayac: 0 };
    if (yeni) v.gorevler = [{ id: 'g1', emoji: '✅', metin: '' }], v.sayac = 1;
    var ic = el('div', 'alanlar zn-form');
    if (!sabit) {
      var yk = el('div'); yk.appendChild(el('label', '', 'Hangi yıl?'));
      var ys = el('div', 'secenek');
      var yillar = [buYil, buYil + 1]; if (yillar.indexOf(v.yil) < 0) yillar.unshift(v.yil);
      yillar.forEach(function (y) {
        var b = el('button', v.yil === y ? 'secili' : '', String(y)); b.type = 'button';
        b.addEventListener('click', function () { v.yil = y; ys.querySelectorAll('button').forEach(function (x) { x.classList.toggle('secili', x === b); }); });
        ys.appendChild(b);
      });
      yk.appendChild(ys); ic.appendChild(yk);
    }
    var mi = UI.girdi('text', 'Bu yıl benim için … yılıdır', v.motto); mi.maxLength = 80;
    ic.appendChild(UI.etiketli('Mottom', mi));
    var ai = UI.girdi('text', sabit ? 'Eğitim' : 'Ör. Sağlık', v.yilAdi); ai.maxLength = 24;
    var aiK = UI.etiketli('Bir yıl sonra bu yılı hangi adla anacağım?', ai);
    var ipucu = el('small', 'soluk');
    function ipucuYaz() { var a = ai.value.trim(); ipucu.textContent = a ? 'Sonsuzluğun ortasında “' + a.toLocaleUpperCase('tr') + ' YILI” yazar.' : ''; if (!mi.value.trim() || mi.dataset.oto) { if (a) { mi.value = 'Bu yıl benim için ' + a.toLocaleLowerCase('tr') + ' yılıdır'; mi.dataset.oto = '1'; } } }
    mi.addEventListener('input', function () { delete mi.dataset.oto; });
    ai.addEventListener('input', ipucuYaz);
    aiK.appendChild(ipucu); ic.appendChild(aiK);
    ipucu.textContent = v.yilAdi ? 'Sonsuzluğun ortasında “' + v.yilAdi.toLocaleUpperCase('tr') + ' YILI” yazar.' : '';

    var liste = null;
    if (!sabit) {
      var gk = el('div');
      var gl = el('label', '', 'Görevlerim '); gl.appendChild(el('small', 'soluk', '(her gün tik atacaklarınız)'));
      gk.appendChild(gl);
      liste = el('div', 'zn-gorevler');
      gk.appendChild(liste);
      var ekle = el('button', 'zn-gorev-ekle', '＋ Görev ekle'); ekle.type = 'button';
      ekle.addEventListener('click', function () { v.sayac = (v.sayac || v.gorevler.length) + 1; v.gorevler.push({ id: 'g' + v.sayac, emoji: '✅', metin: '' }); gorevCiz(true); });
      gk.appendChild(ekle);
      ic.appendChild(gk);
      var kk = el('div'); kk.appendChild(el('label', '', 'Bir gün ne zaman sayılsın?'));
      var ks = el('div', 'zn-secim');
      [['hepsi', 'Tüm görevler bitince', 'Görevlerin hepsi tiklenince o gün halkaya işlenir'], ['biri', 'En az bir görev bitince', '']].forEach(function (x) {
        var b = el('button', v.kural === x[0] ? 'secili' : ''); b.type = 'button';
        b.appendChild(el('span', 'zn-yuvar'));
        var t = el('span'); t.appendChild(el('b', '', x[1])); if (x[2]) t.appendChild(el('small', '', x[2])); b.appendChild(t);
        b.addEventListener('click', function () { v.kural = x[0]; ks.querySelectorAll('button').forEach(function (y) { y.classList.toggle('secili', y === b); }); });
        ks.appendChild(b);
      });
      kk.appendChild(ks); ic.appendChild(kk);
    }
    function gorevCiz(odak) {
      liste.textContent = '';
      v.gorevler.forEach(function (g, i) {
        var r = el('div', 'zn-gorev');
        var eb = el('button', 'zn-em-sec', g.emoji || '✅'); eb.type = 'button'; eb.setAttribute('aria-label', 'Simge seç');
        var gi = UI.girdi('text', 'Ör. 30 dk yürüyüş', g.metin); gi.maxLength = 60;
        gi.addEventListener('input', function () { g.metin = gi.value; });
        var sb = el('button', 'ikon-dugme', '✕'); sb.type = 'button'; sb.setAttribute('aria-label', 'Görevi kaldır');
        sb.addEventListener('click', function () { v.gorevler.splice(i, 1); gorevCiz(); });
        var izg = el('div', 'zn-emoji'); izg.hidden = true;
        ZN_EMOJI.forEach(function (em) { var x = el('button', '', em); x.type = 'button'; x.addEventListener('click', function () { g.emoji = em; eb.textContent = em; izg.hidden = true; }); izg.appendChild(x); });
        eb.addEventListener('click', function () { izg.hidden = !izg.hidden; });
        r.appendChild(eb); r.appendChild(gi); r.appendChild(sb);
        liste.appendChild(r); liste.appendChild(izg);
        if (odak && i === v.gorevler.length - 1) setTimeout(function () { try { gi.focus(); } catch (e) {} }, 30);
      });
    }
    if (liste) gorevCiz();

    var hk = el('div'); hk.appendChild(el('label', '', 'Haftada kaç gün olunca halka kapansın?'));
    var hs = el('div', 'zn-adim'), hb = el('b', '', String(v.hedef || 4));
    var eksi = el('button', '', '−'), arti = el('button', '', '+'); eksi.type = arti.type = 'button';
    eksi.addEventListener('click', function () { v.hedef = Math.max(1, (v.hedef || 4) - 1); hb.textContent = v.hedef; });
    arti.addEventListener('click', function () { v.hedef = Math.min(7, (v.hedef || 4) + 1); hb.textContent = v.hedef; });
    hs.appendChild(eksi); hs.appendChild(hb); hs.appendChild(arti); hs.appendChild(el('small', 'soluk', 'Fazlası güneş gibi parlar'));
    hk.appendChild(hs); ic.appendChild(hk);

    var rk = el('div'); rk.appendChild(el('label', '', 'Renk'));
    var rs = el('div', 'zn-renkler');
    (sabit ? [''].concat(ZN_RENKLER.slice(1)) : ZN_RENKLER).forEach(function (r) {
      var b = el('button', (v.renk || '') === r ? 'secili' : ''); b.type = 'button';
      b.style.background = r || '#E08600'; b.setAttribute('aria-label', r ? 'Renk' : 'Turuncu (varsayılan)');
      b.addEventListener('click', function () { v.renk = r; rs.querySelectorAll('button').forEach(function (y) { y.classList.toggle('secili', y === b); }); });
      rs.appendChild(b);
    });
    rk.appendChild(rs); ic.appendChild(rk);
    if (sabit) ic.appendChild(el('div', 'zn-not-kutu', '♾️ Eğitim Yılı sabittir: eğitim notu yazdığınız her gün kendiliğinden işaretlenir, görev yazmanıza gerek yok.'));

    var dugmeler = [];
    if (z && !sabit) dugmeler.push({ metin: 'Sil', sinif: 'tehlike', tik: function (kapat) {
      UI.onay('"' + znBaslik(z, z.yil) + '" silinsin mi? Tikleriniz de silinir.', 'Sil', 'Vazgeç', true).then(function (e) {
        if (!e) return;
        P.sil(K('z:' + z.id)); Esitle.ekle(K('z:' + z.id), null);
        if (ayar.takvimGorunum === z.id) { ayar.takvimGorunum = ''; ayarYaz(); }
        kapat(); tost('Motto silindi'); yenidenCiz();
      });
      return false;
    } });
    dugmeler.push({ metin: 'Vazgeç' });
    dugmeler.push({ metin: yeni ? 'Yılımı ilan et' : 'Kaydet', sinif: 'ana', tik: function () {
      v.yilAdi = ai.value.trim(); v.motto = mi.value.trim();
      if (!v.yilAdi) { tost('Bu yılı hangi adla anacağınızı yazın (ör. Sağlık).'); ai.focus(); return false; }
      if (!v.motto) v.motto = 'Bu yıl benim için ' + v.yilAdi.toLocaleLowerCase('tr') + ' yılıdır';
      if (!sabit) {
        v.gorevler = v.gorevler.map(function (g) { return { id: g.id, emoji: g.emoji || '✅', metin: String(g.metin || '').trim() }; }).filter(function (g) { return g.metin; });
        if (!v.gorevler.length) { tost('En az bir görev yazın (ör. 30 dk yürüyüş).'); return false; }
      }
      if (yeni) { v.id = yeniKimlik(); v.olusturma = new Date().toISOString(); }
      if (sabit) { var e2 = P.al(K('z:egitim')) || {}; v = { id: 'egitim', motto: v.motto, yilAdi: v.yilAdi, hedef: v.hedef || 4, renk: v.renk || '', olusturma: e2.olusturma || new Date().toISOString() }; }
      znYaz(v);
      ayar.takvimGorunum = v.id; ayarYaz();
      if (!yigin.length || yigin[0].sayfa !== 'takvim' || yigin.length > 1) sekme('takvim'); else { yenidenCiz(); window.scrollTo(0, 0); }
      tost(yeni ? '✨ ' + znBaslik(v, v.yil) + ' ilan edildi' : 'Kaydedildi');
    } });
    UI.pencere(yeni ? '♾️ Yeni motto' : sabit ? '♾️ Eğitim Yılı' : '✏️ Mottoyu düzenle', ic, dugmeler);
  }

  /** A4'e yazdır / PDF: dikey (kum saati) görünüm. */
  function znYazdir(z, d, pdf) {
    var svg = Zincir.svg({ yil: d.yil, haftalar: d.l, bugunHafta: null, dikey: true, motto: z.motto, yilAdi: z.yilAdi, renk: z.renk, hedef: d.hedef, yazdir: true });
    var aciklama = '1 gün = halkanın bir parçası · ' + d.hedef + ' gün = halka kapanır' + (d.hedef < 7 ? ' · fazlası = güneş gibi parlar' : '') + ' · Yarım kalan hafta yarım kalsın, sıradaki halkadan devam et.' +
      (z.sabit ? '' : '<br>Görevler: ' + (z.gorevler || []).map(function (g) { return g.emoji + ' ' + String(g.metin).replace(/</g, '&lt;'); }).join(' · '));
    Editor.yazdir({
      baslik: znBaslik(z, d.yil), wordAdi: znBaslik(z, d.yil),
      alt: d.kapanan + '/' + d.l.length + ' halka kapandı · ☀️ ' + d.parlayan + ' parlayan hafta · 🔗 en uzun zincir ' + d.enUzun + ' · ' + d.toplam + ' gün',
      html: '<div style="text-align:center">' + svg + '</div><p style="text-align:center;color:#5F7066;font-size:9.5pt;margin-top:6pt">' + aciklama + '</p>',
    }, pdf);
  }
  var znBoyutZaman = 0;
  window.addEventListener('resize', function () {
    clearTimeout(znBoyutZaman);
    znBoyutZaman = setTimeout(function () {
      if (kilitli || !yigin.length || yigin.length > 1 || yigin[0].sayfa !== 'takvim' || !znAktif()) return;
      if (znDikey() !== znSonDikey) yenidenCiz();
    }, 250);
  });


  // ================================================================ KUTSAL KİTAPLAR (yalnızca Excel'de izin verilen kişiler)
  // Sekme yalnızca sunucu "kutsalKitap: true" dediğinde görünür. Metinler sunucudan (Kur'an mealleri ayrı Excel'den,
  // Kutsal Kitap getbible.net'ten) gelir ve cihazda saklanır. Renk / not: K('v:<kitap>|<bölüm>'), okuma: K('o:<kitap>|<bölüm>').
  var KK_KURAN = "Kur'an-ı Kerim", KK_ESKI_SON = 39;
  var KK_KITAPLAR = [
    ['Yaratılış', 50], ["Mısır'dan Çıkış", 40], ['Levililer', 27], ['Çölde Sayım', 36], ["Yasa'nın Tekrarı", 34],
    ['Yeşu', 24], ['Hakimler', 21], ['Rut', 4], ['1. Samuel', 31], ['2. Samuel', 24], ['1. Krallar', 22], ['2. Krallar', 25],
    ['1. Tarihler', 29], ['2. Tarihler', 36], ['Ezra', 10], ['Nehemya', 13], ['Ester', 10], ['Eyüp', 42], ['Mezmurlar', 150],
    ["Süleyman'ın Özdeyişleri", 31], ['Vaiz', 12], ['Ezgiler Ezgisi', 8], ['Yeşaya', 66], ['Yeremya', 52], ['Ağıtlar', 5],
    ['Hezekiel', 48], ['Daniel', 12], ['Hoşea', 14], ['Yoel', 3], ['Amos', 9], ['Ovadya', 1], ['Yunus', 4], ['Mika', 7],
    ['Nahum', 3], ['Habakkuk', 3], ['Sefanya', 3], ['Hagay', 2], ['Zekeriya', 14], ['Malaki', 4], ['Matta', 28], ['Markos', 16],
    ['Luka', 24], ['Yuhanna', 21], ['Elçilerin İşleri', 28], ['Romalılar', 16], ['1. Korintliler', 16], ['2. Korintliler', 13],
    ['Galatyalılar', 6], ['Efesliler', 6], ['Filipililer', 4], ['Koloseliler', 4], ['1. Selanikliler', 5], ['2. Selanikliler', 3],
    ['1. Timoteos', 6], ['2. Timoteos', 4], ['Titus', 3], ['Filimon', 1], ['İbraniler', 13], ['Yakup', 5], ['1. Petrus', 5],
    ['2. Petrus', 3], ['1. Yuhanna', 5], ['2. Yuhanna', 1], ['3. Yuhanna', 1], ['Yahuda', 1], ['Vahiy', 22]];
  var KK_SURELER = ['Fâtiha', 'Bakara', 'Âl-i İmrân', 'Nisâ', 'Mâide', "En'âm", "A'râf", 'Enfâl', 'Tevbe', 'Yûnus', 'Hûd', 'Yûsuf', "Ra'd", 'İbrâhîm', 'Hicr', 'Nahl', 'İsrâ', 'Kehf',
    'Meryem', 'Tâhâ', 'Enbiyâ', 'Hac', "Mü'minûn", 'Nûr', 'Furkân', 'Şuarâ', 'Neml', 'Kasas', 'Ankebût', 'Rûm', 'Lokmân', 'Secde', 'Ahzâb', "Sebe'", 'Fâtır', 'Yâsîn', 'Sâffât',
    'Sâd', 'Zümer', "Mü'min", 'Fussilet', 'Şûrâ', 'Zuhruf', 'Duhân', 'Câsiye', 'Ahkâf', 'Muhammed', 'Fetih', 'Hucurât', 'Kâf', 'Zâriyât', 'Tûr', 'Necm', 'Kamer', 'Rahmân',
    'Vâkıa', 'Hadîd', 'Mücâdele', 'Haşr', 'Mümtehine', 'Saff', 'Cuma', 'Münâfikûn', 'Teğâbün', 'Talâk', 'Tahrîm', 'Mülk', 'Kalem', 'Hâkka', 'Meâric', 'Nûh', 'Cin', 'Müzzemmil',
    'Müddessir', 'Kıyâme', 'İnsan', 'Mürselât', "Nebe'", 'Nâziât', 'Abese', 'Tekvîr', 'İnfitâr', 'Mutaffifîn', 'İnşikâk', 'Bürûc', 'Târık', "A'lâ", 'Gâşiye', 'Fecr', 'Beled',
    'Şems', 'Leyl', 'Duhâ', 'İnşirâh', 'Tîn', 'Alak', 'Kadir', 'Beyyine', 'Zilzâl', 'Âdiyât', 'Kâria', 'Tekâsür', 'Asr', 'Hümeze', 'Fîl', 'Kureyş', 'Mâûn', 'Kevser', 'Kâfirûn',
    'Nasr', 'Tebbet', 'İhlâs', 'Felak', 'Nâs'];
  var KK_AYET = [7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60,
    34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44,
    28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6];
  var KK_VAHIY = [
    [1, 1, 8, 'Vahiy 1:1~8 - Vahiy Kitabı Genel Olaylarının Özeti ve Sonucu'], [1, 9, 20, 'Vahiy 1:9~20 - Vahiy Olaylarının Başlangıcı ve Yedi Yıldız ve Altın Kandilliğin Sırrı'],
    [2, 0, 0, 'Vahiy 2 - Yedi Kilisenin Meleğine Gönderilen Mektup'], [3, 0, 0, 'Vahiy 3 - Yedi Kilisenin Meleğine Gönderilen Mektup'],
    [4, 0, 0, 'Vahiy 4 - Ruhsal Dünyadaki Tanrının Tahtı ve Sistemi'], [5, 0, 0, 'Vahiy 5 - Yedi Mühürle Mühürlenmiş Kitap'],
    [6, 0, 0, 'Vahiy 6 - İsyan Etmiş İlk Gök Güneş - Ay - Yıldızın Yargılanması'], [7, 0, 0, 'Vahiy 7 - Yeniden Yaratılmış Ruhsal Yeni İsrail ve 12 Oymak'],
    [8, 0, 0, 'Vahiy 8 - Son Mühür ve Yedi Borazan'], [9, 0, 0, 'Vahiy 9 - Dipsiz Derinliklerdeki Çekirgeler ve İsyan Eden Melek'],
    [10, 0, 0, 'Vahiy 10 - Gökten Gelen Açık Kitap ve Antlaşma Çobanı'], [11, 0, 0, 'Vahiy 11 - İki Tanık ve Yedinci Borazan'],
    [12, 0, 0, 'Vahiy 12 - Ejderha ve Tanrının Savaşı'], [13, 0, 0, 'Vahiy 13 - Canavar Tarafından İşaret Alıp İsyan Etmiş Seçilmiş Halk'],
    [14, 0, 0, 'Vahiy 14 - İlk Olgunlaşmış Meyve Siyon Dağı 144.000'], [15, 0, 0, 'Vahiy 15 - Tüm Ulusların Gelip Tapınacağı Tanıklık Çadır Tapınağı'],
    [16, 0, 0, 'Vahiy 16 - Öfkenin Yedi Kasesi'], [17, 0, 0, 'Vahiy 17 - Şeytanın Yemeği Fuhşun Şarabı'], [18, 0, 0, 'Vahiy 18 - Ulusları Yıkan Şeytanla Evlilik'],
    [19, 0, 0, 'Vahiy 19 - Ruhsal-Fiziksel Kuzunun Düğün Şöleni'], [20, 0, 0, 'Vahiy 20 - Kendini Feda Edenlerin Ruhları ve Yaşayanların Birinci Dirilişi'],
    [21, 0, 0, 'Vahiy 21 - Vaat Verilen Yeni Gök Yeni Yer Shincheonji'], [22, 0, 0, 'Vahiy 22 - Yaşam Ağacının Olduğu Kutsal Kent']];
  var KK_MEALLER = [
    ['transliteration', 'Türkçe Transcript'], ['golpinarli', 'Abdulbaki Gölpınarlı Meali'], ['aakgul', 'Abdullah-Ahmet Akgül Meali'], ['aparliyan', 'Abdullah Parlıyan Meali'],
    ['ahmettekin', 'Ahmet Tekin Meali'], ['ahmetvarol', 'Ahmet Varol Meali'], ['abulac', 'Ali Bulaç Meali'], ['alifikriyavuz', 'Ali Fikri Yavuz Meali'],
    ['bahaeddinsaglam', 'Bahaeddin Sağlam Meali'], ['bayraktar', 'Bayraktar Bayraklı Meali'], ['besimatalay', 'Besim Atalay Meali (1965)'], ['cemalkulunkoglu', 'Cemal Külünkoğlu Meali'],
    ['cemilsaid', 'Cemil Said (1924)'], ['diyanetislerieski', 'Diyanet İşleri Meali (Eski)'], ['diyanetisleriyeni', 'Diyanet İşleri Meali (Yeni)'], ['kuranyolu', "Kur'an Yolu (Diyanet İşleri)"],
    ['diyanetvakfi', 'Diyanet Vakfı Meali'], ['elmalilisade', 'Elmalılı Hamdi Yazır Meali'], ['elmaliliorj', 'Elmalılı Meali (Orijinal)'], ['demiryent', 'Emrah Demiryent Meali'],
    ['erhanaktas', 'Erhan Aktaş Meali'], ['hbasricantay', 'Hasan Basri Çantay Meali'], ['haydarozturkserkanyilmaz', 'Haydar Öztürk-Serkan Yılmaz Meali'], ['hayrat', 'Hayrat Neşriyat Meali'],
    ['ihsanaktas', 'İhsan Aktaş Meali'], ['ilyasyorulmaz', 'İlyas Yorulmaz Meali'], ['baltacioglu', 'İsmayıl Hakkı Baltacıoğlu'], ['ismailhakkiizmirli', 'İsmail Hakkı İzmirli'],
    ['ismailyakit', 'İsmail Yakıt'], ['kadricelik', 'Kadri Çelik Meali'], ['mahmutkisa', 'Mahmut Kısa Meali'], ['mahmutozdemir', 'Mahmut Özdemir Meali'],
    ['mehmetcakir', 'Mehmet Çakır Meali'], ['mehmetcoban', 'Mehmet Çoban Meali'], ['mehmetokuyan', 'Mehmet Okuyan Meali'], ['mehmetturk', 'Mehmet Türk Meali'],
    ['muhammedesed', 'Muhammed Esed Meali'], ['mustafacavdar', 'Mustafa Çavdar Meali'], ['islamoglu', 'Mustafa İslamoğlu Meali'], ['orhankuntman', 'Orhan Kuntman Meali'],
    ['osmanfirat', 'Osman Fırat Meali'], ['omererdogdu', 'Ömer Erdoğdu Meali'], ['omernasuhi', 'Ömer Nasuhi Bilmen Meali'], ['syildirim', 'Suat Yıldırım Meali'],
    ['sates', 'Süleyman Ateş Meali'], ['suleymantevfik', 'Süleyman Tevfik (1927)'], ['abayindir', 'Süleymaniye Vakfı Meali'], ['spiris', 'Şaban Piriş Meali'],
    ['simsek', 'Ümit Şimşek Meali'], ['ynuri', 'Yaşar Nuri Öztürk Meali'], ['sardorxonjahongir', 'Sardorxon Jahongir'], ['eskianadoluturkcesi', 'Eski Anadolu Türkçesi'],
    ['satiralti', 'Satıraltı Meal (1534)'], ['bunyadov', 'Bunyadov-Memmedeliyev'], ['pickthall', 'M. Pickthall (English)'], ['yusufali', 'Yusuf Ali (English)']];
  var KK_RENKLER = [[1, 'Sarı'], [2, 'Yeşil'], [3, 'Mavi']];
  var KK_YAZI = [0.95, 1.05, 1.18, 1.32];
  var kkGrupAcik = '', kkOkuma = null, kkBalon = null, kkSecimBosalt = null;

  function kkIzinli() { return !!(hesap && veri && veri.kutsalKitap); }
  /** Sekme yalnızca izin verilen kişide görünür; izin kalkarsa sayfalar kapanır. */
  function kkSekmeGuncelle() {
    var b = document.querySelector('#alt button[data-sayfa="kitaplar"]');
    var izin = kkIzinli();
    if (b) b.hidden = !izin;
    if (!izin && !kilitli && yigin.length && yigin[0].sayfa === 'kitaplar') sekme('ana');
  }
  function kkMeal() {
    var id = ayar.kkMeal || 'diyanetisleriyeni';
    return KK_MEALLER.filter(function (m) { return m[0] === id; })[0] || KK_MEALLER[14];
  }
  function kkKitapNo(kitap) { for (var i = 0; i < KK_KITAPLAR.length; i++) if (KK_KITAPLAR[i][0] === kitap) return i + 1; return 0; }
  function kkBolumSayisi(kitap) { if (kitap === KK_KURAN) return 114; var n = kkKitapNo(kitap); return n ? KK_KITAPLAR[n - 1][1] : 0; }
  function kkBaslik(kitap, bolum, etiket) {
    if (etiket) return etiket;
    return kitap === KK_KURAN ? bolum + '. ' + (KK_SURELER[bolum - 1] || '') : kitap + ' ' + bolum;
  }
  function kkAnahtar(kitap, bolum) { return kitap + '|' + bolum; }
  function kkAnahtarCoz(ad) { var i = ad.lastIndexOf('|'); return { kitap: ad.slice(0, i), bolum: Number(ad.slice(i + 1)) || 0 }; }

  // Türkçe harf / büyük-küçük farkını siler (uzunluk korunur) — aramada işaretleme için
  var KK_KATLA = { 'ç': 'c', 'Ç': 'c', 'ğ': 'g', 'Ğ': 'g', 'ı': 'i', 'İ': 'i', 'I': 'i', 'ö': 'o', 'Ö': 'o', 'ş': 's', 'Ş': 's', 'ü': 'u', 'Ü': 'u',
    'â': 'a', 'Â': 'a', 'î': 'i', 'Î': 'i', 'û': 'u', 'Û': 'u', '\u2019': "'", '\u2018': "'", '\u02BC': "'", '\u00B4': "'", '`': "'" };
  function kkKatla(s) {
    var t = String(s == null ? '' : s), o = '';
    for (var i = 0; i < t.length; i++) { var c = t.charAt(i), m = KK_KATLA[c]; if (m) { o += m; continue; } var l = c.toLowerCase(); o += l.length === 1 ? l : c; }
    return o;
  }
  function kkSade(s) { return kkKatla(s).replace(/[^a-z0-9]/g, ''); }

  // ---------- metin: sunucudan bir kez, sonra cihazdan ----------
  var kkIstekler = {};
  function kkMetinAnahtari(kitap, bolum) { return kitap === KK_KURAN ? 'kkm:k:' + kkMeal()[0] + ':' + bolum : 'kkm:b:' + kkKitapNo(kitap) + ':' + bolum; }
  function kkOnbellekDokun(a) {
    var d = P.al('kkm:dizin') || [], i = d.indexOf(a);
    if (i >= 0) d.splice(i, 1);
    d.push(a);
    while (d.length > 250) P.sil(d.shift());
    P.yaz('kkm:dizin', d);
  }
  function kkMetinGetir(kitap, bolum) {
    var a = kkMetinAnahtari(kitap, bolum), hazir = P.al(a);
    if (hazir && hazir.l && hazir.l.length) { kkOnbellekDokun(a); return Promise.resolve(hazir.l); }
    if (kkIstekler[a]) return kkIstekler[a];
    var b = kitap === KK_KURAN ? { tur: 'kuran', sure: bolum, meal: kkMeal()[0] } : { tur: 'kitap', no: kkKitapNo(kitap), bolum: bolum };
    var p = api('kkBolum', b).then(function (r) {
      delete kkIstekler[a];
      if (!r) throw new Error('internet');
      if (!r.ok) throw new Error(r.error || 'hata');
      var l = (r.ayetler || []).filter(function (x) { return x && x[0] > 0 && x[1]; });
      if (!l.length) throw new Error('bos');
      P.yaz(a, { l: l, t: Date.now() });
      kkOnbellekDokun(a);
      return l;
    }, function (e) { delete kkIstekler[a]; throw e; });
    kkIstekler[a] = p;
    return p;
  }
  /** Ardışık ve aynı metinli ayetler tek satır: [ilk, metin, son] (Kur'an'da birleştirilmez). */
  function kkBirlestir(l, kuran) {
    var o = [];
    l.forEach(function (a) {
      var s = o.length ? o[o.length - 1] : null;
      if (!kuran && s && s[1] === a[1] && a[0] === s[2] + 1) s[2] = a[0];
      else o.push([a[0], a[1], a[0]]);
    });
    return o;
  }

  // ---------- renk / not ----------
  function kkNotlar(kitap, bolum) { var k = P.al(K('v:' + kkAnahtar(kitap, bolum))); return (k && k.ayetler) || {}; }
  function kkNotlariYaz(kitap, bolum, ayetler) {
    var a = K('v:' + kkAnahtar(kitap, bolum)), temiz = {};
    Object.keys(ayetler).forEach(function (n) {
      var x = ayetler[n];
      if (x && (x.r || String(x.n || '').trim())) temiz[n] = { r: x.r || 0, n: String(x.n || ''), t: x.t || new Date().toISOString() };
    });
    if (Object.keys(temiz).length) { P.yaz(a, { ayetler: temiz }); Esitle.ekle(a, { ayetler: temiz }); }
    else { P.sil(a); Esitle.ekle(a, null); }
  }

  // ---------- okuma süresi: yalnızca gerçekten bakılan süre (sayfa açık + son 3 dk içinde hareket) ----------
  function kkOkumaYaz(zorla) {
    var o = kkOkuma;
    if (!o) return;
    var sn = Math.floor(o.bekleyen);
    if (sn < 1 || (!zorla && sn < 60)) return;
    o.bekleyen -= sn;
    var a = K('o:' + kkAnahtar(o.kitap, o.bolum)), k = P.al(a) || { saniye: 0 };
    k.saniye = (k.saniye || 0) + sn; k.son = new Date().toISOString();
    P.yaz(a, k);
    Esitle.ekle(a, k);
  }
  function kkOkumaBitir() { if (kkOkuma) { kkOkumaYaz(true); kkOkuma = null; } }
  setInterval(function () {
    var o = kkOkuma;
    if (!o) return;
    var s = Date.now(), f = (s - o.sonTik) / 1000;
    o.sonTik = s;
    if (document.hidden || kilitli || s - o.sonEtkinlik > 180000) return;
    o.bekleyen += Math.min(f, 2);
    if (o.bekleyen >= 60) kkOkumaYaz(false);
  }, 1000);
  ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(function (ev) {
    document.addEventListener(ev, function () { if (kkOkuma) kkOkuma.sonEtkinlik = Date.now(); }, { passive: true, capture: true });
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) kkOkumaYaz(true); });
  /** Okunan bölümler (en az 1 dk) ve notlu bölümler: { 'Matta|5': true } */
  function kkOkunanlar() { var h = hepsi('o:'), o = {}; Object.keys(h).forEach(function (a) { if ((h[a].saniye || 0) >= 60) o[a.slice(K('o:').length)] = true; }); return o; }
  function kkNotluBolumler() { var h = hepsi('v:'), o = {}; Object.keys(h).forEach(function (a) { if (h[a] && h[a].ayetler && Object.keys(h[a].ayetler).length) o[a.slice(K('v:').length)] = true; }); return o; }

  function kkMealSecici(degisti) {
    var s = el('select', 'girdi kk-meal');
    s.setAttribute('aria-label', 'Meal');
    KK_MEALLER.forEach(function (m) { var o = el('option', '', m[1]); o.value = m[0]; if (m[0] === kkMeal()[0]) o.selected = true; s.appendChild(o); });
    s.addEventListener('change', function () { ayar.kkMeal = s.value; ayarYaz(); tost('Meal: ' + kkMeal()[1]); if (degisti) degisti(); });
    return s;
  }
  function kkAc(kitap, bolum, ek) { git('kkOku', Object.assign({ kitap: kitap, bolum: bolum }, ek || {})); }

  // ---------- arama: "Matta 12", "Bakara 255", "1 samuel 3:5" + notlarımda ----------
  function kkKitapAdiBul(ad) {
    var s = kkSade(ad), i;
    if (!s) return [];
    if (['kuran', 'kurani', 'kuranikerim', 'kurankerim', 'kuranmeali', 'quran'].indexOf(s) >= 0) return [{ kitap: KK_KURAN, sure: 0 }];
    var tam = [], bas = [], ice = [];
    KK_KITAPLAR.forEach(function (k) { var x = kkSade(k[0]), r = { kitap: k[0], sure: 0 }; if (x === s) tam.push(r); else if (x.indexOf(s) === 0) bas.push(r); else if (s.length > 2 && x.indexOf(s) >= 0) ice.push(r); });
    for (i = 0; i < KK_SURELER.length; i++) { var x2 = kkSade(KK_SURELER[i]), r2 = { kitap: KK_KURAN, sure: i + 1 }; if (x2 === s) tam.push(r2); else if (x2.indexOf(s) === 0) bas.push(r2); else if (s.length > 2 && x2.indexOf(s) >= 0) ice.push(r2); }
    return tam.length ? tam : bas.length ? bas : ice;
  }
  function kkReferansCoz(q) {
    var t = String(q).trim().replace(/\s+/g, ' ');
    var m = t.match(/^(.*?)\s*([0-9]{1,3})\s*(?:[:.,]\s*([0-9]{1,3}))?$/), ad = [], s1 = 0, s2 = 0;
    if (m && m[1].replace(/[^a-zA-ZçğıöşüÇĞİÖŞÜâîû]/g, '')) { ad = kkKitapAdiBul(m[1]); s1 = parseInt(m[2], 10); s2 = m[3] ? parseInt(m[3], 10) : 0; }
    if (!ad.length) { ad = kkKitapAdiBul(t); s1 = 0; s2 = 0; }
    return ad.map(function (a) {
      var o = { kitap: a.kitap, bolum: a.sure || s1, ayet: s2 };
      if (a.sure) o.ayet = s2 || (s1 && s1 <= KK_AYET[a.sure - 1] ? s1 : 0);
      if (o.bolum > kkBolumSayisi(o.kitap)) { o.bolum = 0; o.ayet = 0; }
      return o;
    });
  }
  function kkReferansAc(r) {
    if (r.bolum > 0) kkAc(r.kitap, r.bolum, r.ayet ? { hedef: r.ayet } : null);
    else git('kkBolumler', { kitap: r.kitap });
  }
  function kkAramaSonuclari(q, kap) {
    kap.textContent = '';
    var adaylar = kkReferansCoz(q);
    if (adaylar.length === 1) { kkReferansAc(adaylar[0]); return; }
    var terim = kkKatla(q).trim(), notlar = [];
    if (terim.length >= 2) {
      var h = hepsi('v:');
      Object.keys(h).forEach(function (a) {
        var yer = kkAnahtarCoz(a.slice(K('v:').length)), ay = (h[a] && h[a].ayetler) || {};
        Object.keys(ay).forEach(function (n) { if (ay[n].n && kkKatla(ay[n].n).indexOf(terim) >= 0) notlar.push({ kitap: yer.kitap, bolum: yer.bolum, ayet: Number(n), metin: ay[n].n }); });
      });
    }
    if (!adaylar.length && !notlar.length) { kap.appendChild(el('div', 'bos', 'Sonuç yok. "Matta 12" ya da "Bakara 255" gibi yazın.')); return; }
    if (adaylar.length) {
      kap.appendChild(el('div', 'kk-ara-baslik', 'Kitaplar ve bölümler'));
      adaylar.slice(0, 30).forEach(function (r) {
        var b = el('button', 'kk-kitap'); b.type = 'button';
        b.appendChild(el('span', 'kk-sira', '📖'));
        b.appendChild(el('span', 'kk-ad', r.kitap === KK_KURAN ? (r.bolum ? KK_KURAN + ' · ' + r.bolum + '. ' + KK_SURELER[r.bolum - 1] : KK_KURAN) : r.kitap + (r.bolum ? ' ' + r.bolum : '')));
        b.appendChild(el('small', '', r.bolum ? 'Aç ›' : 'Bölümler ›'));
        b.addEventListener('click', function () { kkReferansAc(r); });
        kap.appendChild(b);
      });
    }
    if (notlar.length) {
      kap.appendChild(el('div', 'kk-ara-baslik', 'Notlarım (' + notlar.length + ')'));
      notlar.slice(0, 50).forEach(function (n) {
        var b = el('button', 'kk-sonuc'); b.type = 'button';
        b.appendChild(el('b', '', (n.kitap === KK_KURAN ? KK_SURELER[n.bolum - 1] + ' ' : n.kitap + ' ') + n.bolum + ':' + n.ayet));
        b.appendChild(el('span', '', n.metin.length > 160 ? n.metin.slice(0, 160) + '…' : n.metin));
        b.addEventListener('click', function () { kkAc(n.kitap, n.bolum, { hedef: n.ayet, notAc: true }); });
        kap.appendChild(b);
      });
    }
  }

  // ---------- 1) Kitaplar sekmesi ----------
  SAYFALAR.kitaplar = {
    baslik: 'Kutsal Kitaplar',
    ciz: function (k) {
      if (!kkIzinli()) { setTimeout(function () { sekme('ana'); }, 0); return; }
      var son = P.al(K('kkson'));
      if (son && son.kitap && son.bolum) {
        var dv = el('button', 'kart kk-devam'); dv.type = 'button';
        dv.appendChild(el('span', 'kk-devam-s', '📖'));
        var dt = el('span', 'kk-devam-m');
        dt.appendChild(el('small', '', 'Kaldığınız yer'));
        dt.appendChild(el('b', '', (son.kitap === KK_KURAN ? KK_KURAN + ' · ' : '') + kkBaslik(son.kitap, son.bolum, son.etiket && son.etiket.length < 40 ? son.etiket : '')));
        dt.appendChild(el('small', '', (son.kitap === KK_KURAN ? kkMeal()[1] + ' · ' : '') + kisaZaman(son.zaman)));
        dv.appendChild(dt);
        dv.appendChild(el('span', 'kk-devam-ok', 'Devam ›'));
        dv.addEventListener('click', function () { kkAc(son.kitap, son.bolum, { a1: son.a1, a2: son.a2, etiket: son.etiket }); });
        k.appendChild(dv);
      }
      var ak = el('div', 'kk-ara');
      var gi = UI.girdi('search', 'Bölüm ara: Matta 12, Bakara 255… (notlarımda da arar)');
      gi.setAttribute('enterkeyhint', 'search');
      var sonuc = el('div', 'kk-sonuclar');
      function ara() { var q = gi.value.trim(); if (q.length < 2) { sonuc.textContent = ''; return; } kkAramaSonuclari(q, sonuc); }
      gi.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ara(); } });
      ak.appendChild(gi);
      ak.appendChild(UI.dugme('Ara', 'ana', ara));
      k.appendChild(ak);
      k.appendChild(sonuc);

      var okunan = kkOkunanlar(), notlu = kkNotluBolumler();
      function grup(no, ad, not, doldur) {
        var acik = kkGrupAcik === no;
        var b = el('button', 'kk-grup' + (acik ? ' acik' : '')); b.type = 'button';
        b.setAttribute('aria-expanded', acik ? 'true' : 'false');
        b.appendChild(el('span', 'kk-grup-no', no));
        b.appendChild(el('span', 'kk-grup-ad', ad));
        b.appendChild(el('small', '', not));
        b.addEventListener('click', function () { kkGrupAcik = acik ? '' : no; yenidenCiz(); if (!acik) setTimeout(function () { var x = document.querySelector('.kk-grup.acik'); if (x) window.scrollTo({ top: x.getBoundingClientRect().top + window.scrollY - ($('ust').offsetHeight || 56) - 8, behavior: 'smooth' }); }, 30); });
        k.appendChild(b);
        if (acik) { var ic = el('div', 'kk-grup-ic'); doldur(ic); k.appendChild(ic); }
      }
      function kitapDugmesi(kt, sira) {
        var b = el('button', 'kk-kitap'); b.type = 'button';
        b.appendChild(el('span', 'kk-sira', String(sira)));
        b.appendChild(el('span', 'kk-ad', kt[0]));
        var oku = 0; for (var i = 1; i <= kt[1]; i++) if (okunan[kkAnahtar(kt[0], i)]) oku++;
        b.appendChild(el('small', '', (oku ? oku + '/' : '') + kt[1] + ' bölüm'));
        var il = el('span', 'kk-ilerle'), ii = el('i'); ii.style.width = Math.round(oku / kt[1] * 100) + '%'; il.appendChild(ii); b.appendChild(il);
        b.addEventListener('click', function () { git('kkBolumler', { kitap: kt[0] }); });
        return b;
      }
      grup('1', 'Eski Antlaşma', KK_ESKI_SON + ' kitap', function (ic) { KK_KITAPLAR.slice(0, KK_ESKI_SON).forEach(function (kt, i) { ic.appendChild(kitapDugmesi(kt, i + 1)); }); });
      grup('2', 'Yeni Antlaşma', (KK_KITAPLAR.length - KK_ESKI_SON) + ' kitap', function (ic) { KK_KITAPLAR.slice(KK_ESKI_SON).forEach(function (kt, i) { ic.appendChild(kitapDugmesi(kt, i + 1)); }); });
      grup('3', KK_KURAN, '114 sure · ' + KK_MEALLER.length + ' meal', function (ic) {
        var ms = el('div', 'kk-meal-satir'); ms.appendChild(el('span', 'soluk', 'Meal:')); ms.appendChild(kkMealSecici()); ic.appendChild(ms);
        KK_SURELER.forEach(function (ad, i) { ic.appendChild(kkSureDugmesi(i + 1, okunan, notlu)); });
      });
    },
  };
  function kkSureDugmesi(no, okunan, notlu) {
    var a = kkAnahtar(KK_KURAN, no), b = el('button', 'kk-sure' + (okunan[a] ? ' okundu' : '')); b.type = 'button';
    b.appendChild(el('span', 'kk-sira', String(no)));
    b.appendChild(el('span', 'kk-ad', KK_SURELER[no - 1]));
    if (notlu[a]) b.appendChild(el('i', 'kk-nokta'));
    b.appendChild(el('small', '', (okunan[a] ? '✓ ' : '') + KK_AYET[no - 1] + ' ayet'));
    b.addEventListener('click', function () { kkAc(KK_KURAN, no); });
    return b;
  }

  // ---------- 2) Bölümler ----------
  SAYFALAR.kkBolumler = {
    baslik: function (p) { return p.kitap === KK_KURAN ? KK_KURAN + ' Meali' : p.kitap; },
    ciz: function (k, p) {
      if (!kkIzinli()) return;
      var kitap = p.kitap, n = kkBolumSayisi(kitap), okunan = kkOkunanlar(), notlu = kkNotluBolumler(), son = P.al(K('kkson')) || {};
      var gi = UI.girdi('search', kitap === KK_KURAN ? 'Sure ara (ör. 12 ya da Bakara)' : 'Bu kitapta bölüm ara (ör. 12)');
      var ak = el('div', 'kk-ara'); ak.appendChild(gi); k.appendChild(ak);
      if (kitap === KK_KURAN) {
        var ms = el('div', 'kk-meal-satir'); ms.appendChild(el('span', 'soluk', 'Meal:')); ms.appendChild(kkMealSecici()); k.insertBefore(ms, ak);
      }
      var okSay = 0; for (var i = 1; i <= n; i++) if (okunan[kkAnahtar(kitap, i)]) okSay++;
      var lj = el('div', 'kk-lejant');
      lj.innerHTML = '✓ okundu · <b style="color:var(--vurgu)">●</b> notunuz var · <b style="color:var(--vurgu)">▢</b> kaldığınız yer — ' + Number(okSay) + '/' + Number(n) + ' bölüm okundu';
      k.appendChild(lj);
      var liste = el('div', kitap === KK_KURAN || kitap === 'Vahiy' ? 'kk-satirlar' : 'kk-izgara');
      if (kitap === KK_KURAN) KK_SURELER.forEach(function (ad, i) { var b = kkSureDugmesi(i + 1, okunan, notlu); b.dataset.ara = (i + 1) + ' ' + kkSade(ad); b.dataset.no = String(i + 1); liste.appendChild(b); });
      else if (kitap === 'Vahiy') KK_VAHIY.forEach(function (v) {
        var a = kkAnahtar(kitap, v[0]), b = el('button', 'kk-sure' + (okunan[a] ? ' okundu' : '')); b.type = 'button';
        b.appendChild(el('span', 'kk-ad', v[3])); if (notlu[a]) b.appendChild(el('i', 'kk-nokta'));
        b.dataset.ara = v[0] + ' ' + kkSade(v[3]); b.dataset.no = String(v[0]);
        b.addEventListener('click', function () { kkAc(kitap, v[0], { a1: v[1], a2: v[2], etiket: v[3] }); });
        liste.appendChild(b);
      });
      else for (var j = 1; j <= n; j++) (function (no) {
        var a = kkAnahtar(kitap, no);
        var b = el('button', 'kk-bno' + (okunan[a] ? ' okundu' : '') + (notlu[a] ? ' notlu' : '') + (son.kitap === kitap && son.bolum === no ? ' son' : ''), String(no)); b.type = 'button';
        b.dataset.ara = String(no); b.dataset.no = String(no);
        b.addEventListener('click', function () { kkAc(kitap, no); });
        liste.appendChild(b);
      })(j);
      k.appendChild(liste);
      gi.addEventListener('input', function () {
        var q = gi.value.trim(), f = kkSade(q), sayi = /^[0-9]{1,3}$/.test(q);
        Array.prototype.forEach.call(liste.children, function (b) {
          var uy = !f || (sayi ? b.dataset.no.indexOf(q) === 0 : b.dataset.ara.indexOf(f) >= 0);
          b.style.display = uy ? '' : 'none';
        });
      });
      gi.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        var g = Array.prototype.filter.call(liste.children, function (b) { return b.style.display !== 'none'; });
        if (g.length === 1) g[0].click();
      });
    },
  };

  // ---------- 3) Okuyucu ----------
  function kkBalonKapat() { if (kkBalon) { kkBalon.remove(); kkBalon = null; } }
  function kkSecimiKapat() { if (kkSecimBosalt) kkSecimBosalt(); else kkBalonKapat(); }
  document.addEventListener('click', function (e) {
    if (!kkBalon) return;
    if (kkBalon.contains(e.target) || (e.target.closest && e.target.closest('.kk-ayet, .kk-not-kutu'))) return;
    kkSecimiKapat();
  });
  window.addEventListener('scroll', function () { if (kkBalon && Math.abs(window.scrollY - (kkBalon.kaydirma || 0)) > 40) kkSecimiKapat(); }, { passive: true });

  SAYFALAR.kkOku = {
    baslik: function (p) { return p.kitap === KK_KURAN ? KK_KURAN : p.kitap; },
    ciz: function (k, p, sag) {
      if (!kkIzinli()) return;
      var kitap = p.kitap, bolum = Number(p.bolum), kuran = kitap === KK_KURAN, n = kkBolumSayisi(kitap);
      var a1 = Number(p.a1) || 0, a2 = Number(p.a2) || 0, etiket = p.etiket || '';
      P.yaz(K('kkson'), { kitap: kitap, bolum: bolum, a1: a1, a2: a2, etiket: etiket, zaman: new Date().toISOString() });
      var durum = { liste: [], notlar: kkNotlar(kitap, bolum), secili: {}, terimler: null, eslesme: [], eslesmeNo: -1 };

      var aramaKutusu = el('div', 'kk-ara kk-bolum-ara'); aramaKutusu.hidden = true;
      ustDugme(sag, 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
        'Bu bölümde ara', function () { aramaKutusu.hidden = !aramaKutusu.hidden; if (!aramaKutusu.hidden) ag.focus(); });

      var ust = el('div', 'kk-okbas');
      var once = el('button', 'ikon-dugme kk-gez', '‹'); once.type = 'button'; once.setAttribute('aria-label', 'Önceki bölüm'); once.disabled = bolum <= 1;
      var sonra = el('button', 'ikon-dugme kk-gez', '›'); sonra.type = 'button'; sonra.setAttribute('aria-label', 'Sonraki bölüm'); sonra.disabled = bolum >= n;
      once.addEventListener('click', function () { yigin[yigin.length - 1] = { sayfa: 'kkOku', param: { kitap: kitap, bolum: bolum - 1 } }; ciz(); });
      sonra.addEventListener('click', function () { yigin[yigin.length - 1] = { sayfa: 'kkOku', param: { kitap: kitap, bolum: bolum + 1 } }; ciz(); });
      var ad = el('div', 'kk-okad');
      ad.appendChild(el('b', '', kkBaslik(kitap, bolum, etiket)));
      var alt = el('small', '', kuran ? KK_AYET[bolum - 1] + ' ayet' : '');
      ad.appendChild(alt);
      ust.appendChild(once); ust.appendChild(ad); ust.appendChild(sonra);
      k.appendChild(ust);

      var arac = el('div', 'kk-arac');
      if (kuran) arac.appendChild(kkMealSecici(function () { yenidenCiz(); }));
      else arac.appendChild(el('span', 'kk-ipucu', 'Ayete dokunun: renk, not, kopyala. Birden çok ayete sırayla dokunabilirsiniz.'));
      var yb = el('button', 'kk-cip', 'Aa'); yb.type = 'button'; yb.title = 'Yazı boyutu';
      yb.addEventListener('click', function () { ayar.kkYazi = ((ayar.kkYazi || 1) + 1) % KK_YAZI.length; ayarYaz(); ayetler.style.setProperty('--kk-yazi', KK_YAZI[ayar.kkYazi] + 'rem'); });
      arac.appendChild(yb);
      k.appendChild(arac);

      var ag = UI.girdi('search', 'Bu bölümde (ayetlerde) ara…');
      var sayac = el('div', 'kk-ara-sayac');
      aramaKutusu.appendChild(ag);
      aramaKutusu.appendChild(UI.dugme('Ara', 'ana', bolumAra));
      k.appendChild(aramaKutusu);
      k.appendChild(sayac);
      ag.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); bolumAra(); } });

      var bilgi = el('div', 'bos', 'Bölüm yükleniyor…');
      k.appendChild(bilgi);
      var ayetler = el('div', 'kk-ayetler'); ayetler.hidden = true;
      ayetler.style.setProperty('--kk-yazi', KK_YAZI[ayar.kkYazi == null ? 1 : ayar.kkYazi] + 'rem');
      k.appendChild(ayetler);
      var sekmeler = el('div', 'kk-sekmeler');
      k.appendChild(sekmeler);
      kkIcerikCiz(sekmeler, kitap, bolum);

      function grupBul(no) { for (var i = 0; i < durum.liste.length; i++) { var g = durum.liste[i]; if (no >= g[0] && no <= g[2]) return g; } return null; }
      function uyeler(nolar) { var o = []; nolar.forEach(function (x) { var g = grupBul(x); if (!g) o.push(x); else for (var i = g[0]; i <= g[2]; i++) o.push(i); }); return o; }
      function kayit(no) {
        var g = grupBul(no), b = g ? g[0] : no, s = g ? g[2] : no, r = 0, nt = '', t = '';
        for (var i = b; i <= s; i++) { var x = durum.notlar[i]; if (!x) continue; if (!r && x.r) r = x.r; if (!nt && x.n) { nt = x.n; t = x.t; } }
        return { r: r, n: nt, t: t };
      }
      function etiketNo(no) { var g = grupBul(no); return g && g[2] > g[0] ? g[0] + '-' + g[2] : String(no); }
      function satir(no) { var g = grupBul(no); return ayetler.querySelector('.kk-ayet[data-no="' + (g ? g[0] : no) + '"]'); }
      function metinYaz(kap, metin) {
        // [12] gibi dipnot işaretleri küçük; arama varsa eşleşmeler işaretli
        kap.textContent = '';
        String(metin).split(/(\[\d{1,3}\])/).forEach(function (parca) {
          if (!parca) return;
          if (/^\[\d{1,3}\]$/.test(parca)) { kap.appendChild(el('sup', 'kk-dn', parca)); return; }
          if (!durum.terimler) { kap.appendChild(document.createTextNode(parca)); return; }
          var f = kkKatla(parca), ar = [];
          durum.terimler.forEach(function (t) { var i = f.indexOf(t); while (i >= 0) { ar.push([i, i + t.length]); i = f.indexOf(t, i + t.length); } });
          ar.sort(function (x, y) { return x[0] - y[0]; });
          var kon = 0;
          ar.forEach(function (r) { if (r[0] < kon) return; if (r[0] > kon) kap.appendChild(document.createTextNode(parca.slice(kon, r[0]))); kap.appendChild(el('mark', 'kk-isaret', parca.slice(r[0], r[1]))); kon = r[1]; });
          if (kon < parca.length) kap.appendChild(document.createTextNode(parca.slice(kon)));
        });
      }
      function ayetGuncelle(no) {
        var d = satir(no);
        if (!d) return;
        var x = kayit(no), g = grupBul(no) || [no, '', no];
        d.classList.remove('v1', 'v2', 'v3');
        if (x.r) d.classList.add('v' + x.r);
        d.classList.toggle('kk-aralik', a1 > 0 && g[2] >= a1 && a2 >= g[0]);
        var ik = d.querySelector('.kk-not-ikon');
        if (x.n && !ik) {
          ik = el('button', 'kk-not-ikon', '✎'); ik.type = 'button'; ik.setAttribute('aria-label', 'Notu göster');
          ik.addEventListener('click', function (e) { e.stopPropagation(); kkBalonKapat(); var kt = notKutusu(no); if (kt) kt.remove(); else notAc(no, 'goster'); });
          d.appendChild(ik);
        } else if (!x.n && ik) ik.remove();
        var kt = notKutusu(no);
        if (kt && kt.dataset.mod === 'goster') { if (x.n) notAc(no, 'goster'); else kt.remove(); }
      }
      function hepsiniGuncelle() { durum.liste.forEach(function (g) { ayetGuncelle(g[0]); }); }
      function notKutusu(no) { var g = grupBul(no); return ayetler.querySelector('.kk-not-kutu[data-no="' + (g ? g[0] : no) + '"]'); }
      function yaz(nolar, f) {
        var l = Object.assign({}, kkNotlar(kitap, bolum));
        uyeler(nolar).forEach(function (no) { var x = Object.assign({ r: 0, n: '', t: '' }, l[no] || {}); f(x); x.t = new Date().toISOString(); l[no] = x; });
        kkNotlariYaz(kitap, bolum, l);
        durum.notlar = kkNotlar(kitap, bolum);
        nolar.forEach(ayetGuncelle);
      }
      function notAc(no, mod, coklu) {
        var g = grupBul(no), bas = g ? g[0] : no, d = satir(no);
        if (!d) return;
        var eski = ayetler.querySelector('.kk-not-kutu.coklu'); if (eski) eski.remove();
        var e2 = notKutusu(no); if (e2) e2.remove();
        var x = kayit(no);
        if (mod === 'goster' && !x.n) mod = 'duzenle';
        var kutu = el('div', 'kk-not-kutu' + (coklu ? ' coklu' : ''));
        kutu.dataset.no = String(bas); kutu.dataset.mod = mod;
        kutu.addEventListener('click', function (e) { e.stopPropagation(); });
        if (mod === 'goster') {
          if (x.t) kutu.appendChild(el('small', '', kisaZaman(x.t)));
          var m = el('div', 'kk-not-metin', x.n); kutu.appendChild(m);
          var dm = el('div', 'kk-not-dugmeler');
          dm.appendChild(UI.dugme('Düzenle', 'kucuk', function () { notAc(no, 'duzenle'); }));
          dm.appendChild(UI.dugme('Sil', 'kucuk tehlike', function () {
            UI.onay('Bu not silinsin mi?', 'Sil', 'Vazgeç', true).then(function (ev) { if (ev) { yaz([no], function (y) { y.n = ''; }); kutu.remove(); tost('Not silindi'); } });
          }));
          dm.appendChild(UI.dugme('Kapat', 'kucuk', function () { kutu.remove(); }));
          kutu.appendChild(dm);
        } else {
          var hedefler = coklu || [no], tum = uyeler(hedefler);
          if (coklu) kutu.appendChild(el('b', 'kk-coklu-baslik', tum.length + ' ayet için not: ' + kkAraliklar(tum)));
          var dolu = coklu ? tum.filter(function (y) { return durum.notlar[y] && durum.notlar[y].n; }) : [];
          if (dolu.length) kutu.appendChild(el('div', 'kk-uyari', dolu.length + ' ayette notunuz var; kaydedince bu not onların yerine yazılır.'));
          var ta = el('textarea', 'girdi kk-not-yaz'); ta.maxLength = 5000; ta.placeholder = coklu ? 'Seçili ayetlerin hepsine yazılacak not…' : 'Bu ayet için notunuz…';
          ta.value = coklu ? '' : x.n;
          kutu.appendChild(ta);
          var dm2 = el('div', 'kk-not-dugmeler');
          dm2.appendChild(UI.dugme(x.n && !coklu ? 'Güncelle' : 'Kaydet', 'ana kucuk', function () {
            var t = ta.value.trim();
            if (!t) { tost('Önce notunuzu yazın.'); return; }
            yaz(hedefler, function (y) { y.n = t; });
            kutu.remove();
            secimiBosalt();
            if (!coklu) notAc(no, 'goster');
            tost(coklu ? tum.length + ' ayete not kaydedildi' : 'Not kaydedildi');
          }));
          dm2.appendChild(UI.dugme('Vazgeç', 'kucuk', function () { kutu.remove(); if (!coklu && x.n) notAc(no, 'goster'); }));
          kutu.appendChild(dm2);
          setTimeout(function () { try { ta.focus(); } catch (e) {} }, 30);
        }
        var hedef = coklu ? satir(coklu[coklu.length - 1]) : d;
        hedef.parentNode.insertBefore(kutu, hedef.nextSibling);
      }
      function secilenler() { return Object.keys(durum.secili).map(Number).sort(function (p1, q1) { return p1 - q1; }); }
      function secimiBosalt() { durum.secili = {}; ayetler.querySelectorAll('.kk-sec').forEach(function (x) { x.classList.remove('kk-sec'); }); kkBalonKapat(); }
      kkSecimBosalt = secimiBosalt;
      var balonXY = [0, 0];
      function kopyala(nolar) {
        var tum = uyeler(nolar), yer = kkAraliklar(tum);
        var bas = kuran ? KK_KURAN + ', ' + KK_SURELER[bolum - 1] + ' ' + bolum + ':' + yer + ' (' + kkMeal()[1] + ')' : kitap + ' ' + bolum + ':' + yer;
        var govde = nolar.length === 1 ? (grupBul(nolar[0]) || [0, ''])[1] : nolar.map(function (x) { return etiketNo(x) + '. ' + (grupBul(x) || [0, ''])[1]; }).join('\n');
        P.kopyala(bas + '\n' + String(govde).replace(/\[\d{1,3}\]/g, ''));
        tost(tum.length > 1 ? tum.length + ' ayet kopyalandı' : 'Kopyalandı');
      }
      function balonAc(x, y) {
        kkBalonKapat();
        var nolar = secilenler();
        if (!nolar.length) return;
        if (x !== undefined) balonXY = [x, y, arguments[2] || null];
        var tek = nolar.length === 1 ? nolar[0] : 0, b = el('div', 'kk-balon');
        b.setAttribute('role', 'toolbar'); b.setAttribute('aria-label', 'Ayet işlemleri');
        if (!tek) b.appendChild(el('span', 'kk-balon-sayi', uyeler(nolar).length + ' ayet'));
        function dug(sinif, metin, baslik, tik) { var d = el('button', 'kk-bl ' + sinif, metin); d.type = 'button'; d.title = baslik; d.setAttribute('aria-label', baslik); d.addEventListener('click', function (e) { e.stopPropagation(); tik(); }); b.appendChild(d); return d; }
        dug('', '⧉', 'Kopyala', function () { kopyala(nolar); secimiBosalt(); });
        b.appendChild(el('span', 'kk-bl-ayrac'));
        var hepsiAyni = function (r) { return nolar.every(function (z) { return kayit(z).r === r; }); };
        KK_RENKLER.forEach(function (r) {
          var ayni = hepsiAyni(r[0]);
          dug('r' + r[0] + (ayni ? ' secili' : ''), '', r[1] + ' vurgu', function () { yaz(nolar, function (z) { z.r = ayni ? 0 : r[0]; }); if (tek) secimiBosalt(); else balonAc(); });
        });
        if (nolar.some(function (z) { return kayit(z).r; })) dug('', '✕', 'Vurguyu kaldır', function () { yaz(nolar, function (z) { z.r = 0; }); if (tek) secimiBosalt(); else balonAc(); });
        b.appendChild(el('span', 'kk-bl-ayrac'));
        dug('', '✎', tek ? (kayit(tek).n ? 'Notu göster' : 'Not al') : 'Seçili ayetlere aynı notu yaz', function () {
          kkBalonKapat();
          if (tek) { secimiBosalt(); notAc(tek, kayit(tek).n ? 'goster' : 'duzenle'); } else notAc(nolar[0], 'duzenle', nolar);
        });
        document.body.appendChild(b);
        kkBalon = b; b.kaydirma = window.scrollY;
        var px = b.offsetWidth, py = b.offsetHeight, vw = document.documentElement.clientWidth, vh = window.innerHeight;
        var sol = Math.min(Math.max(8, balonXY[0] - px / 2), vw - px - 8), us = balonXY[1] - py - 14;
        var hd = balonXY[2] && balonXY[2].isConnected ? balonXY[2].getBoundingClientRect() : null, ustSinir = ($('ust').offsetHeight || 56) + 8;
        if (hd) { us = hd.top - py - 6; if (us < ustSinir) us = hd.bottom + 6; }
        else if (us < ustSinir) us = balonXY[1] + 18;
        if (us + py > vh - 80) us = Math.max(70, vh - py - 80);
        b.style.left = sol + 'px'; b.style.top = us + 'px';
      }
      ayetler.addEventListener('click', function (e) {
        var d = e.target.closest ? e.target.closest('.kk-ayet') : null;
        if (!d || e.target.closest('.kk-not-ikon')) return;
        var no = Number(d.dataset.no);
        var eski = ayetler.querySelector('.kk-not-kutu.coklu'); if (eski) eski.remove();
        if (durum.secili[no]) { delete durum.secili[no]; d.classList.remove('kk-sec'); }
        else { durum.secili[no] = true; d.classList.add('kk-sec'); }
        if (!secilenler().length) { kkBalonKapat(); return; }
        balonAc(e.clientX, e.clientY, d);
      });
      function bolumAra() {
        var q = ag.value.trim();
        if (!q) { durum.terimler = null; sayac.textContent = ''; ciziAyetler(); return; }
        if (q.length < 2) { tost('En az 2 harf yazın'); return; }
        durum.terimler = kkKatla(q).split(/\s+/).filter(String).slice(0, 6);
        ciziAyetler();
        durum.eslesme = durum.liste.filter(function (g) { var f = kkKatla(g[1]); return durum.terimler.every(function (t) { return f.indexOf(t) >= 0; }); }).map(function (g) { return g[0]; });
        durum.eslesmeNo = -1;
        sayacYaz();
        if (durum.eslesme.length) eslesmeGoster(0);
      }
      function sayacYaz() {
        sayac.textContent = '';
        if (!durum.terimler) return;
        var nn = durum.eslesme.length;
        sayac.appendChild(el('span', '', nn ? nn + ' ayette eşleşme' + (durum.eslesmeNo >= 0 ? ' (' + (durum.eslesmeNo + 1) + '. gösteriliyor)' : '') : 'Bu bölümde eşleşme yok'));
        if (nn > 1) sayac.appendChild(UI.dugme('‹ Önceki', 'kucuk', function () { eslesmeGoster(durum.eslesmeNo - 1); }));
        if (nn > 1) sayac.appendChild(UI.dugme('Sonraki ›', 'kucuk', function () { eslesmeGoster(durum.eslesmeNo + 1); }));
        sayac.appendChild(UI.dugme('Temizle', 'kucuk', function () { ag.value = ''; bolumAra(); }));
      }
      function eslesmeGoster(i) {
        var nn = durum.eslesme.length; if (!nn) return;
        durum.eslesmeNo = ((i % nn) + nn) % nn;
        ayetler.querySelectorAll('.kk-hedef').forEach(function (x) { x.classList.remove('kk-hedef'); });
        var d = satir(durum.eslesme[durum.eslesmeNo]);
        if (d) { d.classList.add('kk-hedef'); d.scrollIntoView({ block: 'center' }); }
        sayacYaz();
      }
      function ciziAyetler() {
        ayetler.textContent = '';
        var fr = document.createDocumentFragment();
        durum.liste.forEach(function (g) {
          var d = el('div', 'kk-ayet'); d.dataset.no = String(g[0]);
          d.appendChild(el('sup', 'kk-no', etiketNo(g[0])));
          var m = el('span', 'kk-metin'); metinYaz(m, g[1]); d.appendChild(m);
          fr.appendChild(d);
        });
        ayetler.appendChild(fr);
        hepsiniGuncelle();
      }
      function yukle() {
        bilgi.hidden = false; bilgi.className = 'bos'; bilgi.textContent = 'Bölüm yükleniyor…';
        kkMetinGetir(kitap, bolum).then(function (l) {
          if (!ayetler.isConnected) return;
          durum.liste = kkBirlestir(l, kuran);
          bilgi.hidden = true; ayetler.hidden = false;
          if (!kuran) alt.textContent = durum.liste[durum.liste.length - 1][2] + ' ayet';
          ciziAyetler();
          kkOkuma = { kitap: kitap, bolum: bolum, bekleyen: 0, sonEtkinlik: Date.now(), sonTik: Date.now() };
          var hedef = Number(p.hedef) || 0;
          if (hedef) {
            var d = satir(hedef);
            if (d) { d.classList.add('kk-hedef'); setTimeout(function () { d.scrollIntoView({ block: 'center' }); }, 50); if (p.notAc && kayit(hedef).n) notAc(hedef, 'goster'); }
          } else if (a1 > 0) { var d1 = satir(a1); if (d1) setTimeout(function () { d1.scrollIntoView({ block: 'start' }); }, 50); }
          if (bolum < n) setTimeout(function () { kkMetinGetir(kitap, bolum + 1).catch(function () {}); }, 800);   // sonrakini hazırla
        }).catch(function (err) {
          if (!ayetler.isConnected) return;
          var msj = err && err.message === 'internet' ? 'İnternet yok ve bu bölüm daha önce açılmamış.' :
            kuran ? 'Bu meal şu an gelmedi. Başka bir meal seçebilir ya da tekrar deneyebilirsiniz.' : 'Bölüm metni alınamadı.';
          bilgi.className = 'bos kk-hata'; bilgi.textContent = msj + ' ';
          bilgi.appendChild(UI.dugme('Tekrar dene', 'kucuk', yukle));
        });
      }
      yukle();
    },
  };
  /** [1,2,3,7] → "1-3, 7" */
  function kkAraliklar(l) {
    if (!l.length) return '';
    var o = [], b = l[0], s = l[0];
    for (var i = 1; i <= l.length; i++) { var x = l[i]; if (x === s + 1) { s = x; continue; } o.push(b === s ? String(b) : b + '-' + s); b = x; s = x; }
    return o.join(', ');
  }
  /** Genel Not / Tarihçe sekmeleri ("Kutsal Kitap İçerik"); önce cihazdaki, sonra sunucudaki. */
  function kkIcerikCiz(kap, kitap, bolum) {
    var a = 'kki:' + kkAnahtar(kitap, bolum), sec = 'not';
    function ciz2(ic) {
      kap.textContent = '';
      var gn = ic ? ic.genelNot.length : 0, th = ic ? ic.tarihce.length : 0;
      var s = el('div', 'kk-sekme-bas');
      [['not', 'Genel Not', gn], ['tarihce', 'Tarihçe', th]].forEach(function (x) {
        var b = el('button', sec === x[0] ? 'secili' : '', x[1] + (x[2] ? ' (' + x[2] + ')' : '')); b.type = 'button';
        b.addEventListener('click', function () { sec = x[0]; ciz2(ic); });
        s.appendChild(b);
      });
      kap.appendChild(s);
      var p = el('div', 'kk-sekme-ic');
      var l = ic ? (sec === 'not' ? ic.genelNot : ic.tarihce) : null;
      if (!l) p.appendChild(el('div', 'soluk', 'Yükleniyor…'));
      else if (!l.length) p.appendChild(el('div', 'soluk', sec === 'not' ? 'Bu bölüm için genel not yok.' : 'Bu bölüm için tarihçe yok.'));
      else l.forEach(function (x) {
        var d = el('div', 'kk-icerik');
        var u = el('div', 'kk-icerik-ust');
        if (x.aralik) u.appendChild(el('span', 'kk-etiket', (kitap === KK_KURAN ? bolum : kitap + ' ' + bolum) + ':' + x.aralik));
        if (x.yazan) u.appendChild(el('small', 'soluk', 'Yazan: ' + x.yazan));
        if (u.firstChild) d.appendChild(u);
        d.appendChild(el('div', 'kk-icerik-metin', x.metin));
        p.appendChild(d);
      });
      kap.appendChild(p);
    }
    var hazir = P.al(a);
    ciz2(hazir);
    api('kkIcerik', { kitap: kitap, bolum: bolum }).then(function (r) {
      if (!r || !r.ok || !kap.isConnected) { if (!hazir && kap.isConnected) ciz2({ genelNot: [], tarihce: [] }); return; }
      var ic = { genelNot: r.genelNot || [], tarihce: r.tarihce || [] };
      if (ic.genelNot.length || ic.tarihce.length) P.yaz(a, ic); else P.sil(a);
      ciz2(ic);
    });
  }
  function kisaZaman(isoT) {
    if (!isoT) return '';
    var d = new Date(isoT); if (isNaN(d)) return '';
    var g = Math.floor((new Date(bugun() + 'T00:00:00') - new Date(iso(d) + 'T00:00:00')) / 864e5);
    var saat = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    return g <= 0 ? 'bugün ' + saat : g === 1 ? 'dün ' + saat : d.getDate() + ' ' + AYLAR[d.getMonth()] + ' ' + saat;
  }

  /** Güncellemeden sonra bir kez: neler yeni? */
  var YENILIK_SURUMU_TEMEL = 'aralik-2026-h';
  function yeniliklerKarti(k) {
    var YENILIK_SURUMU = kkIzinli() ? 'aralik-2026-kk' : YENILIK_SURUMU_TEMEL;
    if (!hesap || P.al(K('yenilik')) === YENILIK_SURUMU) return;
    var kart = el('div', 'kart yenilik');
    var x = el('button', 'ikon-dugme', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Kapat');
    x.addEventListener('click', function () { P.yaz(K('yenilik'), YENILIK_SURUMU); kart.remove(); });
    kart.appendChild(x);
    kart.appendChild(el('b', '', '✨ Yeni neler var?'));
    var ul = el('ul');
    (kkIzinli() ? ['📖 Kitaplar: alttaki yeni sekmeden Eski Antlaşma, Yeni Antlaşma ve Kur\'an-ı Kerim\'i (56 meal) okuyun; ayetlere renk verin, not alın. Kaldığınız yeri hatırlar.'] : []).concat([
     '♾️ Zinciri kırma: Takvim\'in sağ üstündeki menüden "Eğitim Yılı"nı açın. Eğitim notu yazdığınız her gün halkaya işlenir; 4 gün halkayı kapatır, fazlası güneş gibi parlatır. Kendi mottonuzu ve görevlerinizi de ekleyebilirsiniz.',
     '🔘 Dosyalarım\'da yüzen düğme: iki kez dokunun, ekran kararsın, video ve ses sürsün. "Ekran kapanınca ses sürsün" ayarı Profilim\'de.',
     '📄 PDF, Word, Excel ve PowerPoint artık uygulamanın içinde açılıyor; istersen "Uygulamada aç" ya da "Birlikte aç…".',
     '📂 Dosyalarım: klasör seçin; video, ses, PDF, Word, Excel, PowerPoint açın. Videoyu 5x\'e kadar hızlı izlerken not alın, 📸 ekran görüntüsünü nota ekleyin.',
     '🖱 Notlarda farenin orta tuşu: imlecin etrafında hızlı biçim çarkı açılır (vurgu, altını/üstünü çiz, alıntı, kalın…).',
     '📷 Drive\'a giden notların fotoğrafları hem belgenin içinde hem günün "Fotoğraflar" klasöründe.',
     '🐠 Akvaryumda gerçek 3 boyutlu canlılar: yüzgeçleriyle yüzen balıklar, yürüyen yengeçler, yüzeyde nefes alan balinalar.',
     '🥚 Her canlının kendi büyüme aşamaları: balığa dokunun, yumurtadan yetişkine 3B büyüme grafiğini görün.',
     '✅ Yapılacaklar: bugünün işlerini yazın, işaretleyin, başka güne taşıyın.',
     '🐟 Balıklarım: yaşam döngüsü, haftalık hedef ve rozetler.',
     '🖼 Notlara fotoğraf; başlık, yazı tipi, sayfa görünümü, PDF ve yazdırma.',
     '📁 Notu Google Drive\'a kaydet: not sayfasında büyük "Google Drive\'a kaydet" düğmesi; fotoğraflar belgenin içinde gider.',
     '📝 Word düğmesi: Word dosyasını Google Drive\'a kaydedin ya da cihaza indirin.',
     '📎 Kendinize özel eğitimlere Word, PDF gibi dosyalar ekleyin.']).forEach(function (t) { ul.appendChild(el('li', '', t)); });
    kart.appendChild(ul);
    k.appendChild(kart);
  }

  // ================================================================ YAPILACAKLAR (buluttaki "Yapılacaklar" sayfası: kişi + gün başına bir satır)
  function yapilacakGun(tarih) { return (hesap && P.al(K('y:' + tarih))) || { tarih: tarih, isler: [] }; }
  function yapilacakYaz(g) {
    var a = K('y:' + g.tarih);
    if (!g.isler.length) { P.sil(a); Esitle.ekle(a, null); return; }
    P.yaz(a, g); Esitle.ekle(a, g);
  }
  /** Geçmiş günlerden (son 30 gün) bitmemiş işler. */
  function kalanIsler() {
    var h = hepsi('y:'), out = [], b = bugun(), sinir = iso(gunEkle(new Date(), -30));
    Object.keys(h).forEach(function (a) {
      var g = h[a];
      if (!g || g.tarih >= b || g.tarih < sinir) return;
      (g.isler || []).forEach(function (x) { if (!x.bitti) out.push({ tarih: g.tarih, is: x }); });
    });
    return out.sort(function (x, y) { return x.tarih < y.tarih ? -1 : 1; });
  }
  function isTasi(tarih, id, yeniTarih) {
    if (tarih === yeniTarih) return;
    var g = yapilacakGun(tarih), i = g.isler.map(function (x) { return x.id; }).indexOf(id);
    if (i < 0) return;
    var is = g.isler.splice(i, 1)[0];
    yapilacakYaz(g);
    var g2 = yapilacakGun(yeniTarih);
    g2.isler.push({ id: yeniKimlik(), metin: is.metin, bitti: false });
    yapilacakYaz(g2);
  }
  /** Bir günün yapılacaklar kartı (ana sayfada bugün, takvimin gün görünümünde o gün). */
  function yapilacakKarti(k, tarih, anaSayfa) {
    var bas = el('div', 'bolum-baslik');
    bas.appendChild(el('h3', '', bugunMu(tarih) ? '✅ Bugün yapılacaklar' : '✅ Yapılacaklar'));
    var tum = el('button', 'baglanti', 'Tümü ›'); tum.type = 'button';
    tum.addEventListener('click', function () { git('yapilacaklar', { tarih: tarih }); });
    bas.appendChild(tum);
    k.appendChild(bas);
    var kart = el('div', 'kart yapilacak');
    k.appendChild(kart);
    yapilacakListesi(kart, tarih, { kisa: anaSayfa });
    if (anaSayfa) {
      var kalan = kalanIsler();
      if (kalan.length) {
        var kl = el('button', 'kalan-uyari'); kl.type = 'button';
        kl.textContent = '⏳ Önceki günlerden ' + kalan.length + ' iş kaldı · Bugüne al';
        kl.addEventListener('click', function () { git('yapilacaklar', { tarih: bugun() }); });
        kart.appendChild(kl);
      }
    }
  }
  function yapilacakListesi(kart, tarih, o) {
    o = o || {};
    function ciz2() {
      kart.querySelectorAll('.is, .is-ekle, .bos-is').forEach(function (n) { n.remove(); });
      var g = yapilacakGun(tarih);
      var ilk = kart.firstChild;
      if (!g.isler.length) kart.insertBefore(el('div', 'bos-is', 'Henüz iş yok. Aşağıya yazıp ekleyin.'), ilk);
      g.isler.forEach(function (x) {
        var sat = el('div', 'is' + (x.bitti ? ' bitti' : ''));
        var kutu = el('button', 'is-kutu', x.bitti ? '✓' : ''); kutu.type = 'button';
        kutu.setAttribute('aria-label', x.bitti ? 'Yapılmadı olarak işaretle' : 'Yapıldı olarak işaretle');
        kutu.addEventListener('click', function () {
          var g2 = yapilacakGun(tarih);
          g2.isler.forEach(function (y) { if (y.id === x.id) y.bitti = !y.bitti; });
          yapilacakYaz(g2); ciz2();
          if (!x.bitti && g2.isler.every(function (y) { return y.bitti; })) tost('Harika! Bugünün işleri tamam 🎉');
        });
        sat.appendChild(kutu);
        var m = el('span', 'is-metin', x.metin);
        m.addEventListener('click', function () { isMenusu(x); });
        sat.appendChild(m);
        var men = el('button', 'is-men', '⋯'); men.type = 'button'; men.setAttribute('aria-label', 'İş seçenekleri');
        men.addEventListener('click', function () { isMenusu(x); });
        sat.appendChild(men);
        kart.insertBefore(sat, ilk);
      });
      var ek = el('form', 'is-ekle');
      var g3 = UI.girdi('text', '+ Yeni iş yazın…');
      g3.setAttribute('enterkeyhint', 'done');
      ek.appendChild(g3);
      var eb = el('button', 'dugme ana kucuk', 'Ekle'); eb.type = 'submit';
      ek.appendChild(eb);
      ek.addEventListener('submit', function (e) {
        e.preventDefault();
        var t = g3.value.trim(); if (!t) return;
        var g4 = yapilacakGun(tarih);
        g4.isler.push({ id: yeniKimlik(), metin: t.slice(0, 500), bitti: false });
        yapilacakYaz(g4); ciz2();
        var yeni = kart.querySelector('.is-ekle input'); if (yeni) yeni.focus();
      });
      kart.insertBefore(ek, ilk);
    }
    function isMenusu(x) {
      var l = el('div', 'secim-listesi');
      var kapat;
      function sec(yazi, tik) { var b = el('button', '', yazi); b.type = 'button'; b.addEventListener('click', function () { kapat(); tik(); }); l.appendChild(b); }
      sec('✏️ Düzenle', function () {
        var g = UI.girdi('text', '', x.metin);
        UI.pencere('İşi düzenle', g, [{ metin: 'Vazgeç' }, { metin: 'Kaydet', sinif: 'ana', tik: function () {
          var t = g.value.trim(); if (!t) return false;
          var g2 = yapilacakGun(tarih); g2.isler.forEach(function (y) { if (y.id === x.id) y.metin = t.slice(0, 500); }); yapilacakYaz(g2); ciz2();
        } }]);
      });
      sec('📅 Yarına taşı', function () { isTasi(tarih, x.id, iso(gunEkle(tarihten(tarih), 1))); tost('Yarına taşındı'); ciz2(); });
      sec('🗓 Başka bir güne taşı', function () {
        var t = UI.girdi('date'); t.value = iso(gunEkle(tarihten(tarih), 1));
        UI.pencere('Hangi güne?', UI.etiketli('Tarih', t), [{ metin: 'Vazgeç' }, { metin: 'Taşı', sinif: 'ana', tik: function () {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(t.value)) return false;
          isTasi(tarih, x.id, t.value); tost(kisaTarih(t.value) + ' gününe taşındı'); ciz2();
        } }]);
      });
      sec('🗑 Sil', function () {
        var g2 = yapilacakGun(tarih); g2.isler = g2.isler.filter(function (y) { return y.id !== x.id; }); yapilacakYaz(g2); ciz2();
      });
      kapat = UI.pencere(x.metin.length > 40 ? x.metin.slice(0, 39) + '…' : x.metin, l, [{ metin: 'Vazgeç' }]);
    }
    ciz2();
  }
  SAYFALAR.yapilacaklar = {
    baslik: 'Yapılacaklar',
    ciz: function (k, p) {
      p = p || {};
      var tarih = p.tarih || bugun();
      var gez = el('div', 'gun-gez');
      var on = el('button', '', '‹'); on.type = 'button'; on.setAttribute('aria-label', 'Önceki gün');
      var so = el('button', '', '›'); so.type = 'button'; so.setAttribute('aria-label', 'Sonraki gün');
      var bs = el('div', 'gun-ad');
      bs.appendChild(el('b', '', bugunMu(tarih) ? 'Bugün' : tarih === iso(gunEkle(new Date(), 1)) ? 'Yarın' : GUNLER[gunNo(tarihten(tarih)) - 1]));
      bs.appendChild(el('span', '', uzunTarih(tarih)));
      on.addEventListener('click', function () { p.tarih = iso(gunEkle(tarihten(tarih), -1)); yenidenCiz(); });
      so.addEventListener('click', function () { p.tarih = iso(gunEkle(tarihten(tarih), 1)); yenidenCiz(); });
      gez.appendChild(on); gez.appendChild(bs); gez.appendChild(so);
      k.appendChild(gez);
      var kart = el('div', 'kart yapilacak');
      k.appendChild(kart);
      yapilacakListesi(kart, tarih);
      if (!bugunMu(tarih)) {
        var bd = el('div', 'eylemler'); bd.style.justifyContent = 'center';
        bd.appendChild(UI.dugme('Bugüne dön', 'cizgi', function () { p.tarih = bugun(); yenidenCiz(); }));
        k.appendChild(bd);
      }
      var kalan = bugunMu(tarih) ? kalanIsler() : [];
      if (kalan.length) {
        var kb = el('div', 'bolum-baslik'); kb.appendChild(el('h3', '', '⏳ Önceki günlerden kalanlar'));
        var hepsiDug = el('button', 'baglanti', 'Hepsini bugüne al'); hepsiDug.type = 'button';
        hepsiDug.addEventListener('click', function () { kalan.forEach(function (x) { isTasi(x.tarih, x.is.id, bugun()); }); tost(kalan.length + ' iş bugüne alındı'); yenidenCiz(); });
        kb.appendChild(hepsiDug);
        k.appendChild(kb);
        var kk = el('div', 'kart');
        kalan.forEach(function (x) {
          var sat = el('div', 'is');
          sat.appendChild(el('span', 'is-tarih', kisaTarih(x.tarih)));
          sat.appendChild(el('span', 'is-metin', x.is.metin));
          sat.appendChild(UI.dugme('Bugüne al', 'kucuk', function () { isTasi(x.tarih, x.is.id, bugun()); yenidenCiz(); }));
          kk.appendChild(sat);
        });
        k.appendChild(kk);
      }
      k.appendChild(el('p', 'kisa-not', 'İşaretlediğiniz işler buluttaki "Yapılacaklar" sayfasına kaydedilir. İşin üstüne dokunarak düzenleyebilir ya da başka bir güne taşıyabilirsiniz.'));
    },
  };

  // ================================================================ KİŞİYE ÖZEL EĞİTİM (yalnızca kişinin kendi takviminde)
  function kisiselFormu(anahtar, varsayilanTarih) {
    var e = (anahtar && P.al(anahtar)) || {};
    var yeni = !anahtar;
    var f = el('div', 'alanlar');
    f.appendChild(el('p', 'soluk', 'Bu eğitimi yalnızca siz görürsünüz. Takviminizde mor renkte durur; not alabilirsiniz.'));
    var ad = UI.girdi('text', 'Ör. Özel ders, birebir eğitim', e.title);
    f.appendChild(UI.etiketli('Eğitimin adı', ad));
    var tekrar = !!(e.days && e.days.length);
    var sec = el('div', 'secenek'); sec.style.boxShadow = 'none'; sec.style.margin = '0'; sec.style.background = 'var(--arka)';
    var t = UI.girdi('date'); t.value = e.date || varsayilanTarih || bugun();
    var tarihAlan = UI.etiketli('Tarih', t);
    var gunler = (e.days || [gunNo(tarihten(t.value))]).slice();
    var gs = el('div', 'gun-sec');
    GUN_KISA.forEach(function (g, i) {
      var b = el('button', gunler.indexOf(i + 1) >= 0 ? 'secili' : '', g); b.type = 'button';
      b.addEventListener('click', function () {
        var j = gunler.indexOf(i + 1);
        if (j >= 0) gunler.splice(j, 1); else gunler.push(i + 1);
        b.classList.toggle('secili', j < 0);
      });
      gs.appendChild(b);
    });
    var gunAlan = UI.etiketli('Hangi günler?', gs);
    function goster() {
      tarihAlan.hidden = tekrar; gunAlan.hidden = !tekrar;
      sec.querySelectorAll('button').forEach(function (b, i) { b.classList.toggle('secili', (i === 1) === tekrar); });
    }
    [['📅 Bir kez', false], ['🔁 Her hafta', true]].forEach(function (x) {
      var b = el('button', '', x[0]); b.type = 'button';
      b.addEventListener('click', function () { tekrar = x[1]; goster(); });
      sec.appendChild(b);
    });
    f.appendChild(sec); f.appendChild(tarihAlan); f.appendChild(gunAlan);
    goster();
    var saatler = el('div', 'iki-sutun');
    var bas = UI.girdi('time'); bas.value = e.start || (yeni ? '20:00' : '');
    var bit = UI.girdi('time'); bit.value = e.end || '';
    saatler.appendChild(UI.etiketli('Başlangıç', bas)); saatler.appendChild(UI.etiketli('Bitiş (isteğe bağlı)', bit));
    f.appendChild(saatler);
    var link = UI.girdi('url', 'https://… (isteğe bağlı)', e.zoom);
    f.appendChild(UI.etiketli('Zoom ya da başka bir link', link));
    var ac = UI.girdi('textarea', 'Kısa açıklama (isteğe bağlı)', e.desc);
    ac.style.minHeight = '64px';
    f.appendChild(UI.etiketli('Açıklama', ac));
    UI.pencere(yeni ? '🔒 Kendime özel eğitim' : '✏️ Eğitimi düzenle', f, [{ metin: 'Vazgeç' }, { metin: yeni ? 'Takvime ekle' : 'Kaydet', sinif: 'ana', tik: function () {
      var baslik = ad.value.trim();
      if (!baslik) { tost('Eğitimin adını yazın.'); return false; }
      if (!tekrar && !/^\d{4}-\d{2}-\d{2}$/.test(t.value)) { tost('Bir tarih seçin.'); return false; }
      if (tekrar && !gunler.length) { tost('En az bir gün seçin.'); return false; }
      if (bit.value && bas.value && bit.value <= bas.value) { tost('Bitiş saati başlangıçtan sonra olmalı.'); return false; }
      var zoom = link.value.trim();
      if (zoom && !/^[a-z]+:\/\//i.test(zoom)) zoom = 'https://' + zoom;
      var id = e.id || yeniKimlik();
      var anahtar2 = anahtar || K('k:' + id);
      var kayit = { id: id, title: baslik.slice(0, 200), start: bas.value || '', end: bas.value ? bit.value || '' : '', zoom: zoom, desc: ac.value.trim() };
      if (tekrar) kayit.days = gunler.slice().sort(); else kayit.date = t.value;
      P.yaz(anahtar2, kayit);
      Esitle.ekle(anahtar2, kayit);
      tost(yeni ? 'Takviminize eklendi 🔒' : 'Kaydedildi');
      if (!tekrar) takvimOdak = tarihten(kayit.date);
      setTimeout(function () { if (!yeni && yigin.length && yigin[yigin.length - 1].sayfa === 'egitim') geri(); else yenidenCiz(); }, 0);
    } }]);
  }

  // ================================================================ GÜNLÜK
  function gunlukAc(tarih) {
    git('duzenle', { anahtar: K('g:' + tarih), varsayilan: { tur: 'gunluk', baslik: 'Günlük — ' + uzunTarih(tarih), tarih: tarih }, baslik: 'Günlük' });
  }
  function gunlukler() {
    var h = hepsi('g:'), l = [];
    Object.keys(h).forEach(function (a) { var r = h[a]; if (!Editor.bosMu(r.html)) { r.anahtar = a; l.push(r); } });
    l.sort(function (a, b) { return b.tarih.localeCompare(a.tarih); });
    return l;
  }
  SAYFALAR.gunluk = {
    baslik: 'Günlüğüm',
    ciz: function (k, p, sag) {
      var l = gunlukler();
      ustDugme(sag, IKON.takvim, 'Başka bir gün', baskaGun);
      ustDugme(sag, IKON.word, 'Günlüğü Word\'e aktar', function () {
        var sirali = l.slice().reverse();
        Editor.wordeAktar('Günlüğüm ' + kisaTarih(bugun()) + ' ' + new Date().getFullYear(), {
          baslik: 'Günlüğüm', alt: (hesap && hesap.ad ? hesap.ad + ' · ' : '') + sirali.length + ' gün',
          bolumler: sirali.map(function (g) { return { baslik: uzunTarih(g.tarih), html: g.html }; }),
        });
      });
      eskiSunucuAfisi(k);
      var t = bugun(), d = new Date();
      var kart = el('button', 'kart gunluk-bugun oge'); kart.type = 'button';
      var tb = el('div', 'tarih-blok'); tb.appendChild(el('b', '', d.getDate())); tb.appendChild(el('small', '', AYLAR[d.getMonth()].slice(0, 3)));
      kart.appendChild(tb);
      var m = el('div', 'metin');
      m.appendChild(el('div', 'ust-satir', 'Bugün · ' + GUNLER[gunNo(d) - 1]));
      var bg = P.al(K('g:' + t));
      m.appendChild(el('div', 'alt-satir', bg && !Editor.bosMu(bg.html) ? Editor.duzMetin(bg.html, 120) : 'Bugün neler yaptınız? Yazmak için dokunun ✍️'));
      kart.appendChild(m);
      kart.addEventListener('click', function () { gunlukAc(t); });
      k.appendChild(kart);
      var bb = UI.dugme('📅 Başka bir günü yaz', 'cizgi genis', baskaGun); bb.style.marginTop = '10px';
      k.appendChild(bb);
      var eski = l.filter(function (g) { return g.tarih !== t; });
      if (!eski.length) { var bos = el('div', 'bos', 'Yazdığınız günler burada listelenir. Her gün kısa da olsa bir şeyler yazın 🌱'); bos.style.marginTop = '16px'; k.appendChild(bos); return; }
      var ay = '';
      var ls = null;
      eski.forEach(function (g) {
        var gd = tarihten(g.tarih), ayAdi = AYLAR[gd.getMonth()] + ' ' + gd.getFullYear();
        if (ayAdi !== ay) { ay = ayAdi; k.appendChild(el('div', 'ay-baslik', ayAdi)); ls = el('div', 'liste'); k.appendChild(ls); }
        var b = el('button', 'oge'); b.type = 'button';
        var s = el('div', 'saat', gd.getDate()); s.appendChild(el('small', '', GUN_KISA[gunNo(gd) - 1])); b.appendChild(s);
        var mm = el('div', 'metin');
        mm.appendChild(el('div', 'alt-satir', Editor.duzMetin(g.html, 160)));
        mm.appendChild(el('small', 'soluk', Editor.kelimeSayisi(g.html) + ' kelime'));
        b.appendChild(mm);
        b.addEventListener('click', function () { gunlukAc(g.tarih); });
        ls.appendChild(b);
      });
    },
  };
  function baskaGun() {
    var i = UI.girdi('date'); i.value = bugun(); i.max = bugun();
    UI.pencere('Hangi günü yazmak istersiniz?', i, [{ metin: 'Vazgeç' }, { metin: 'Aç', sinif: 'ana', tik: function () {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(i.value)) { tost('Bir tarih seçin.'); return false; }
      setTimeout(function () { gunlukAc(i.value); }, 0);
    } }]);
  }

  // ================================================================ BALIKLARIM
  var BALIKLAR = ['🐟', '🐠', '🐡', '🐬', '🐳', '🦈', '🐙', '🦑', '🦀', '🐢', '🦞', '🐋'];
  var BALIK_RENK = { '🐟': '#B3E5FC', '🐠': '#FFE0B2', '🐡': '#FFF9C4', '🐬': '#BBDEFB', '🐳': '#B2EBF2', '🦈': '#CFD8DC', '🐙': '#F8BBD0', '🦑': '#FFCCBC', '🦀': '#FFCDD2', '🐢': '#C8E6C9', '🦞': '#FFAB91', '🐋': '#C5CAE9' };
  function baliklar() {
    var h = hepsi('b:'), l = [];
    Object.keys(h).forEach(function (a) { var r = h[a]; r.anahtar = a; l.push(r); });
    l.sort(function (a, b) { return (a.ad + ' ' + a.soyad).localeCompare(b.ad + ' ' + b.soyad, 'tr'); });
    return l;
  }
  function balikAdi(b) { return ((b.ad || '') + ' ' + (b.soyad || '')).trim() || 'İsimsiz balık'; }
  function telTemiz(t) { return String(t || '').replace(/[^\d+]/g, ''); }
  function waNo(t) {
    var n = telTemiz(t).replace(/^\+/, '');
    if (/^0\d{10}$/.test(n)) n = '9' + n;             // 05xx → 905xx
    else if (/^5\d{9}$/.test(n)) n = '90' + n;
    return n;
  }
  // ---- durumlar (Excel "Balık Durumları"), eğitim seviyesi, rapor
  var VARSAYILAN_DURUM = [{ emoji: '🟠', ad: 'Geldi, gelecek' }, { emoji: '🟡', ad: 'Gelmedi, kontrol edilecek, aranmalı' },
    { emoji: '🔵', ad: 'Bu ay dahil olamayacak' }, { emoji: '🔴', ad: 'Katılmak istemiyor' }];
  function durumlar() { var d = P.al(K('durumlar')); return d && d.length ? d : VARSAYILAN_DURUM; }
  function durumAdi(e) { var d = durumlar().filter(function (x) { return x.emoji === e; })[0]; return d ? d.ad : ''; }
  // ================================================================ YAŞAM DÖNGÜSÜ: eğitimle büyüme, ilgiyle canlılık
  // [gereken eğitim, emoji, genel ad, kişiye dair anlam]
  var SEVIYELER = [
    [0, '🥚', 'Yumurta', 'Yeni tanıştınız. İlk eğitimle hayata merhaba der.'],
    [1, '🐣', 'Bebek', 'İlk adımını attı. Düzenli ilgiyle büyür.'],
    [3, '🐟', 'Yavru', 'Kendi adımlarını atıyor; ilginizi hissediyor.'],
    [6, '🐠', 'Genç', 'Başkalarına örnek oluyor, sürüyü taşıyor.'],
    [10, '🐳', 'Yetişkin', 'Olgunlaştı! Artık o da yeni balıklar getirebilir.'],
  ];
  /** Her canlının gerçek büyüme aşamaları (3B görünümle aynı). */
  var TUR_GRUP = { '🦈': 'kopek', '🐬': 'memeli', '🐳': 'memeli', '🐋': 'memeli', '🐙': 'kafadan', '🦑': 'kafadan', '🦀': 'kabuklu', '🦞': 'kabuklu', '🐢': 'kaplumbaga' };
  var TUR_ASAMA = {
    balik: [['Yumurta', 'Şeffaf yumurtanın içinde minik gözleri belirdi.'], ['Larva', 'Yumurtadan çıktı; karnındaki besin kesesiyle yaşıyor.'],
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
  function turAsamalari(emoji) { return TUR_ASAMA[TUR_GRUP[emoji] || 'balik']; }
  /** Aşama simgesi: ilk aşama yumurta (memelilerde kalp atışı), sonra canlının kendisi. */
  function asamaEmoji(emoji, i) { return i === 0 ? (TUR_GRUP[emoji] === 'memeli' ? '💗' : '🥚') : (emoji || '🐟'); }
  /** n eğitimle ulaşılan aşama. emoji verilirse o canlının kendi aşama adları ve açıklaması kullanılır. */
  function seviye(n, emoji) {
    var i = 0; while (i + 1 < SEVIYELER.length && n >= SEVIYELER[i + 1][0]) i++;
    var s = SEVIYELER[i], son = SEVIYELER[i + 1];
    var r = { no: i, emoji: s[1], ad: s[2], aciklama: s[3], anlam: s[3], sonraki: son ? son[0] : null, ilk: s[0], sonrakiAd: son ? son[2] : '', sonrakiEmoji: son ? son[1] : '',
      yuzde: son ? Math.round(100 * (n - s[0]) / (son[0] - s[0])) : 100, kalan: son ? son[0] - n : 0 };
    if (emoji) {
      var ta = turAsamalari(emoji);
      r.emoji = asamaEmoji(emoji, i); r.ad = ta[i][0]; r.aciklama = ta[i][1];
      if (son) { r.sonrakiAd = ta[i + 1][0]; r.sonrakiEmoji = asamaEmoji(emoji, i + 1); }
    }
    return r;
  }
  /** Son ilgi: en yeni not ya da eğitim (yoksa eklendiği gün). */
  function sonTemas(b) {
    var t = Date.parse(b.eklendi) || 0;
    (b.notlar || []).concat(b.egitimler || []).forEach(function (n) { var x = Date.parse(n.t) || 0; if (x > t) t = x; });
    return t;
  }
  function gunOnce(t) {
    if (!t) return '';
    var g = Math.floor((Date.now() - t) / 864e5);
    return g <= 0 ? 'bugün' : g === 1 ? 'dün' : g + ' gün önce';
  }
  /** Canlılık: durum + son ilgiden bu yana geçen gün. */
  function canlilik(b) {
    if (b.durum === '🔵') return { k: 'ara', emoji: '💤', ad: 'Bu ay ara veriyor', renk: '#90A4AE', oneri: false };
    if (b.durum === '🔴') return { k: 'uzak', emoji: '🌙', ad: 'Şimdilik uzakta', renk: '#B0BEC5', oneri: false };
    var t = sonTemas(b), g = t ? (Date.now() - t) / 864e5 : 99;
    if (g <= 7) return { k: 'canli', emoji: '💚', ad: 'Canlı ve mutlu', renk: '#43A047', gun: g, oneri: false };
    if (g <= 14) return { k: 'ilgi', emoji: '💛', ad: 'İlgi bekliyor', renk: '#F9A825', gun: g, oneri: true };
    if (g <= 30) return { k: 'ozledi', emoji: '🧡', ad: 'Sizi özledi', renk: '#EF6C00', gun: g, oneri: true };
    return { k: 'sessiz', emoji: '🤍', ad: 'Uzun zamandır sessiz', renk: '#9E9E9E', gun: g, oneri: true };
  }
  function haftaBasi() { var d = new Date(); d.setHours(0, 0, 0, 0); return gunEkle(d, -(gunNo(d) - 1)).getTime(); }
  /** Bu haftaki ilgi sayısı (verilen eğitim + bırakılan not). */
  function haftalikIlgi(l) {
    var b0 = haftaBasi(), n = 0;
    l.forEach(function (b) { (b.notlar || []).concat(b.egitimler || []).forEach(function (x) { if ((Date.parse(x.t) || 0) >= b0) n++; }); });
    return n;
  }
  function haftalikHedef() { return (hesap && P.al(K('balik-hedef'))) || 5; }
  var ROZETLER = [
    ['🐣', 'İlk balık', 'İlk balığınızı ekleyin', function (o) { return [o.balik, 1]; }],
    ['🐠', 'Küçük sürü', '5 balık', function (o) { return [o.balik, 5]; }],
    ['🌊', 'Koca sürü', '10 balık', function (o) { return [o.balik, 10]; }],
    ['🎓', 'İlk eğitim', 'Bir balığı eğitin', function (o) { return [o.egitim, 1]; }],
    ['📚', 'Eğitmen', '10 eğitim', function (o) { return [o.egitim, 10]; }],
    ['🏅', 'Usta eğitmen', '25 eğitim', function (o) { return [o.egitim, 25]; }],
    ['🏆', 'Efsane eğitmen', '50 eğitim', function (o) { return [o.egitim, 50]; }],
    ['💬', 'Sohbet ustası', '20 not', function (o) { return [o.not, 20]; }],
    ['🐬', 'İlk usta yüzücü', 'Bir balık 6 eğitime ulaşsın', function (o) { return [o.enCok, 6]; }],
    ['🐳', 'Okyanusa ulaştı', 'Bir balık 10 eğitime ulaşsın', function (o) { return [o.enCok, 10]; }],
    ['🎯', 'Haftalık hedef', 'Bu haftanın hedefini tamamlayın', function (o) { return [o.hafta, o.hedef]; }],
    ['🔥', 'Sadık bakıcı', '7 gün üst üste besleyin', function (o) { return [o.seri, 7]; }],
  ];
  function rozetDurumu(l) {
    var o = { balik: l.length, egitim: 0, not: 0, enCok: 0, hafta: haftalikIlgi(l), hedef: haftalikHedef(), seri: seriGecerli(akvaryumBilgi()) };
    l.forEach(function (b) { var e = (b.egitimler || []).length; o.egitim += e; o.not += (b.notlar || []).length; if (e > o.enCok) o.enCok = e; });
    return ROZETLER.map(function (r) { var x = r[3](o); return { emoji: r[0], ad: r[1], kosul: r[2], deger: Math.min(x[0], x[1]), hedef: x[1], tamam: x[0] >= x[1] }; });
  }
  /** Kutlama: ekranda konfeti yağar. */
  function konfeti() {
    var k = el('div', 'konfeti');
    var parcalar = ['🎉', '✨', '🫧', '💙', '⭐', '🐟', '🎊'];
    for (var i = 0; i < 28; i++) {
      var p = el('span', '', parcalar[i % parcalar.length]);
      p.style.left = Math.random() * 100 + '%';
      p.style.animationDelay = (Math.random() * 0.6) + 's';
      p.style.animationDuration = (1.8 + Math.random() * 1.4) + 's';
      p.style.fontSize = (16 + Math.random() * 18) + 'px';
      k.appendChild(p);
    }
    document.body.appendChild(k);
    setTimeout(function () { k.remove(); }, 3800);
  }
  /** Balıklarım sayfasının üstündeki yaşam döngüsü paneli. */
  function yasamPaneli(k, l) {
    var kart = el('div', 'kart yasam-panel');
    // haftalık hedef halkası
    var hedef = haftalikHedef(), yapilan = haftalikIlgi(l), oran = Math.min(1, yapilan / hedef);
    var ust = el('div', 'yp-ust');
    var halka = el('button', 'yp-halka'); halka.type = 'button'; halka.title = 'Haftalık hedefi değiştir';
    halka.style.setProperty('--oran', (oran * 360) + 'deg');
    halka.appendChild(el('b', '', yapilan + '/' + hedef));
    halka.appendChild(el('small', '', 'bu hafta'));
    halka.addEventListener('click', function () {
      var g = UI.girdi('number', '5', String(hedef)); g.min = 1; g.max = 50;
      UI.pencere('🎯 Haftalık hedef', UI.etiketli('Haftada kaç kez balıklarınızla ilgilenmek istersiniz? (eğitim + not)', g), [{ metin: 'Vazgeç' }, { metin: 'Kaydet', sinif: 'ana', tik: function () {
        var n = Math.max(1, Math.min(50, parseInt(g.value, 10) || 5)); P.yaz(K('balik-hedef'), n); yenidenCiz();
      } }]);
    });
    ust.appendChild(halka);
    var ym = el('div', 'yp-metin');
    ym.appendChild(el('b', '', yapilan >= hedef ? '🎯 Haftalık hedef tamam! Harikasınız' : yapilan ? 'Güzel gidiyor! Hedefe ' + (hedef - yapilan) + ' ilgi kaldı' : 'Bu hafta balıklarınız sizi bekliyor'));
    ym.appendChild(el('small', 'soluk', 'Her eğitim ve bırakılan not bir ilgi sayılır. İlgi gören balıklar büyür ve canlı kalır.'));
    ust.appendChild(ym);
    kart.appendChild(ust);
    // büyüme basamakları
    var dagilim = SEVIYELER.map(function () { return 0; });
    l.forEach(function (b) { dagilim[seviye((b.egitimler || []).length).no]++; });
    var bs = el('div', 'yp-basamak');
    SEVIYELER.forEach(function (sv, i) {
      var c = el('button', 'yp-adim' + (dagilim[i] ? ' var' : '') + (seviyeSuzgec === i ? ' secili' : '')); c.type = 'button';
      c.title = sv[2] + ': ' + sv[3];
      c.appendChild(el('span', 'yp-emoji', sv[1]));
      c.appendChild(el('b', '', String(dagilim[i])));
      c.appendChild(el('small', '', sv[2]));
      c.addEventListener('click', function () { seviyeSuzgec = seviyeSuzgec === i ? -1 : i; yenidenCiz(); });
      bs.appendChild(c);
      if (i < SEVIYELER.length - 1) bs.appendChild(el('span', 'yp-ok', '›'));
    });
    kart.appendChild(bs);
    // rozetler
    var rz = rozetDurumu(l), kazanilan = rz.filter(function (r) { return r.tamam; }).length;
    var rb = el('button', 'yp-rozetler'); rb.type = 'button';
    rb.appendChild(el('span', 'soluk', 'Rozetler ' + kazanilan + '/' + rz.length));
    var dizi = el('span', 'yp-rozet-dizi');
    rz.forEach(function (r) { dizi.appendChild(el('span', r.tamam ? 'kazanildi' : 'kilitli', r.emoji)); });
    rb.appendChild(dizi);
    rb.addEventListener('click', function () { rozetPenceresi(rz); });
    kart.appendChild(rb);
    k.appendChild(kart);
    // bugün kimle ilgilenelim?
    var oneriler = l.filter(function (b) { return canlilik(b).oneri; })
      .sort(function (a, b) { return sonTemas(a) - sonTemas(b); }).slice(0, 3);
    if (oneriler.length) {
      var ob = el('div', 'bolum-baslik'); ob.appendChild(el('h3', '', '💌 Bugün kimle ilgilenelim?')); k.appendChild(ob);
      var ok2 = el('div', 'kart yp-oneri');
      oneriler.forEach(function (b) {
        var c = canlilik(b), sat = el('div', 'yp-oneri-oge');
        var ad = el('button', 'yp-oneri-ad'); ad.type = 'button';
        ad.appendChild(el('span', 'yp-av', b.emoji || '🐟'));
        var t = el('span'); t.appendChild(el('b', '', balikAdi(b))); t.appendChild(el('small', '', c.emoji + ' ' + c.ad + ' · ' + gunOnce(sonTemas(b))));
        ad.appendChild(t);
        ad.addEventListener('click', function () { git('balik', b.anahtar); });
        sat.appendChild(ad);
        if (b.tel) {
          var wa = el('button', 'yp-hizli', '💬'); wa.type = 'button'; wa.setAttribute('aria-label', 'WhatsApp'); wa.title = 'WhatsApp';
          wa.addEventListener('click', function () { P.disAc('https://wa.me/' + waNo(b.tel)); });
          sat.appendChild(wa);
        }
        var eg = el('button', 'yp-hizli', '🎓'); eg.type = 'button'; eg.setAttribute('aria-label', 'Eğit');
        eg.addEventListener('click', function () { egitimVer(b.anahtar); });
        sat.appendChild(eg);
        ok2.appendChild(sat);
      });
      k.appendChild(ok2);
    }
  }
  function rozetPenceresi(rz) {
    var ic = el('div', 'rozet-izgara');
    rz.forEach(function (r) {
      var c = el('div', 'rozet-kart' + (r.tamam ? ' tamam' : ''));
      c.appendChild(el('span', 'rozet-emoji', r.emoji));
      c.appendChild(el('b', '', r.ad));
      c.appendChild(el('small', '', r.tamam ? 'Kazanıldı ✓' : r.kosul + ' · ' + r.deger + '/' + r.hedef));
      if (!r.tamam) { var br = el('div', 'ilerleme'); var i2 = el('i'); i2.style.width = Math.round(100 * r.deger / r.hedef) + '%'; br.appendChild(i2); c.appendChild(br); }
      ic.appendChild(c);
    });
    UI.pencere('🏅 Rozetlerim', ic, [{ metin: 'Kapat', sinif: 'ana' }]);
  }
  /** Balığın yaşam döngüsü: 3B büyüme grafiği (varsa), türe özgü basamaklar, ilerleme, açıklama. */
  var aktifVitrin = null, eskiVitrin = null;
  function yasamDongusu(n, emoji) {
    var sv = seviye(n, emoji), ta = turAsamalari(emoji);
    var k = el('div', 'dongu');
    var aciklama = el('p', 'dongu-aciklama');
    function anlat(i, odak) {
      var gecti = i < sv.no, simdi = i === sv.no;
      aciklama.textContent = asamaEmoji(emoji, i) + ' ' + ta[i][0] + ': ' + ta[i][1] +
        (simdi ? '' : gecti ? ' (bu aşamayı geçti ✓)' : ' (' + (SEVIYELER[i][0] - n) + ' eğitim sonra)');
      adimlar.querySelectorAll('.dongu-adim').forEach(function (a, j) { a.classList.toggle('odak', !!odak && j === i); });
    }
    // 3B büyüme grafiği: her aşamadaki canlı kendi kaidesinde
    if (ucBoyut === 2 && window.Canlilar3B) {
      var imza = emoji + '|' + sv.no;
      var vk;
      if (eskiVitrin && eskiVitrin.imza === imza) { vk = eskiVitrin.kok; aktifVitrin = eskiVitrin; eskiVitrin = null; aktifVitrin.anlat = anlat; }
      else {
        vk = el('div', 'vitrin');
        try {
          var v = { kok: vk, imza: imza, anlat: anlat };
          v.nesne = Canlilar3B.vitrin(vk, { emoji: emoji, asama: sv.no, sec: function (i, odak) { if (v.anlat) v.anlat(i, odak); } });
          aktifVitrin = v;
        } catch (e) { vk = null; }
      }
      if (vk) {
        k.appendChild(vk);
        k.appendChild(el('small', 'soluk vitrin-ipucu', '👆 Bir aşamaya dokunun, yakından görün'));
      }
    } else if (ucBoyut === 0) ucBoyutYukle();
    var adimlar = el('div', 'dongu-adimlar');
    SEVIYELER.forEach(function (x, i) {
      var a = el('button', 'dongu-adim' + (i < sv.no ? ' gecti' : i === sv.no ? ' simdi' : '')); a.type = 'button';
      var se = el('span', 'dongu-emoji');
      var ie = el('i', '', asamaEmoji(emoji, i)); ie.style.fontSize = i === 0 ? '1.15rem' : (0.8 + i * 0.18).toFixed(2) + 'rem';
      se.appendChild(ie);
      a.appendChild(se);
      a.appendChild(el('small', '', ta[i][0]));
      a.addEventListener('click', function () {
        if (aktifVitrin && aktifVitrin.nesne && aktifVitrin.kok.isConnected) aktifVitrin.nesne.sec(i);
        else anlat(i, true);
      });
      adimlar.appendChild(a);
    });
    k.appendChild(adimlar);
    k.appendChild(aciklama);
    anlat(sv.no, false);
    k.appendChild(el('small', 'soluk dongu-anlam', '💡 ' + sv.anlam));
    if (sv.sonraki !== null) {
      var bar = el('div', 'ilerleme'); var ic = el('i'); ic.style.width = sv.yuzde + '%'; bar.appendChild(ic); k.appendChild(bar);
      k.appendChild(el('small', 'soluk', sv.kalan + ' eğitim sonra ' + sv.sonrakiEmoji + ' ' + sv.sonrakiAd));
    } else k.appendChild(el('small', 'soluk', '🌊 En büyük hâline ulaştı'));
    return k;
  }
  function grupBilgisi() { return P.al(K('grup')) || { ad: '', uyeler: [] }; }
  function grupVar() { var g = grupBilgisi(); return (g.uyeler || []).filter(function (u) { return !u.ben; }).length > 0; }

  var aramaMetni = '', durumSuzgec = '', balikGorunum = 'benim', seviyeSuzgec = -1;
  SAYFALAR.baliklar = {
    baslik: 'Balıklarım',
    ciz: function (k, p, sag) {
      ustDugme(sag, 'M19 3h-4.18C14.4 1.84 13.3 1 12 1s-2.4.84-2.82 2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-7 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm2 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z', 'Balık raporu', raporAc);
      var l = baliklar();
      eskiSunucuAfisi(k);
      var egitimToplam = l.reduce(function (t, b) { return t + (b.egitimler || []).length; }, 0);
      akvaryumBolumu(k, l, false, 'Balıklar candır 💙 · ' + (l.length ? l.length + ' balık' + (egitimToplam ? ' · 🎓 ' + egitimToplam + ' eğitim' : '') : 'Henüz balık yok'));

      if (grupVar()) {
        var sec = el('div', 'secenek'); sec.style.marginTop = '12px';
        [['benim', '🐟 Balıklarım'], ['grup', '👥 Grubum']].forEach(function (x) {
          var bt = el('button', balikGorunum === x[0] ? 'secili' : '', x[1]); bt.type = 'button';
          bt.addEventListener('click', function () { balikGorunum = x[0]; yenidenCiz(); });
          sec.appendChild(bt);
        });
        k.appendChild(sec);
      } else balikGorunum = 'benim';
      if (balikGorunum === 'grup') { grupCiz(k); return; }
      if (l.length) yasamPaneli(k, l);

      // durum süzgeci
      var sayilar = {}; l.forEach(function (b) { var d = b.durum || ''; sayilar[d] = (sayilar[d] || 0) + 1; });
      if (l.length) {
        var cipler = el('div', 'cipler');
        var tum = el('button', 'cip-d' + (!durumSuzgec ? ' secili' : ''), 'Tümü ' + l.length); tum.type = 'button';
        tum.addEventListener('click', function () { durumSuzgec = ''; yenidenCiz(); });
        cipler.appendChild(tum);
        durumlar().concat(sayilar[''] ? [{ emoji: '⚪', ad: 'Durum yok', bos: true }] : []).forEach(function (d) {
          var anahtar = d.bos ? '-' : d.emoji, n = d.bos ? sayilar[''] : (sayilar[d.emoji] || 0);
          if (!n) return;
          var c = el('button', 'cip-d' + (durumSuzgec === anahtar ? ' secili' : ''), d.emoji + ' ' + n); c.type = 'button'; c.title = d.ad;
          c.addEventListener('click', function () { durumSuzgec = durumSuzgec === anahtar ? '' : anahtar; yenidenCiz(); });
          cipler.appendChild(c);
        });
        k.appendChild(cipler);
      }
      var liste = el('div', 'liste');
      if (l.length > 4) {
        var ara = UI.girdi('search', 'Balık ara (ad, telefon)', aramaMetni);
        ara.classList.add('balik-ara');
        ara.addEventListener('input', function () { aramaMetni = ara.value; doldur(); });
        k.appendChild(ara);
      } else liste.style.marginTop = '12px';
      k.appendChild(liste);
      function doldur() {
        liste.textContent = '';
        var q = aramaMetni.trim().toLocaleLowerCase('tr');
        var g = l.filter(function (b) {
          if (durumSuzgec && (durumSuzgec === '-' ? !!b.durum : b.durum !== durumSuzgec)) return false;
          if (seviyeSuzgec >= 0 && seviye((b.egitimler || []).length).no !== seviyeSuzgec) return false;
          return !q || (balikAdi(b) + ' ' + (b.tel || '')).toLocaleLowerCase('tr').indexOf(q) >= 0;
        });
        if (!l.length) { liste.appendChild(el('div', 'bos', 'Sağ alttaki + ile ilk balığınızı ekleyin 🐠')); return; }
        if (!g.length) { liste.appendChild(el('div', 'bos', 'Bulunamadı.')); return; }
        g.forEach(function (b) { liste.appendChild(balikKarti(b, function () { git('balik', b.anahtar); })); });
      }
      doldur();
      var fab = el('button', 'fab', '+'); fab.type = 'button'; fab.setAttribute('aria-label', 'Balık ekle');
      fab.addEventListener('click', function () { balikFormu(null); });
      k.appendChild(fab);
    },
  };

  // ================================================================ AKVARYUM (3 boyutlu; besleme ve akvaryum çeşitleri Excel'e yazılır)
  var RUHLAR = [
    ['😢', 'Çok acıktılar, sizi özlediler', 'Acıktılar'],
    ['😕', 'Acıktılar, yem bekliyorlar', 'Acıktılar'],
    ['🙂', 'Keyifleri yerinde', 'Keyifli'],
    ['😊', 'Neşeli ve oyuncular', 'Neşeli'],
    ['🥰', 'Çok mutlu ve sevecenler', 'Çok mutlu'],
  ];
  function akvaryumBilgi() { return (hesap && P.al(K('a:akvaryum'))) || { tema: '', son: '', toplam: 0, seri: 0 }; }
  function akvaryumYaz(a) { P.yaz(K('a:akvaryum'), a); Esitle.ekle(K('a:akvaryum'), a); }
  function akvaryumSunucudan(a) {
    if (!hesap || Esitle.kuyruk()[K('a:akvaryum')]) return;      // cihazdaki değişiklik henüz gitmediyse onu koru
    P.yaz(K('a:akvaryum'), { tema: a.tema || '', son: a.son || '', toplam: +a.toplam || 0, seri: +a.seri || 0 });
  }
  /** 0 (çok aç) … 4 (çok mutlu): son beslemeden bu yana geçen süre, üst üste beslenen günler artırır. */
  function mutluluk(a) {
    if (!a.son) return 2;
    var saat = (Date.now() - new Date(a.son).getTime()) / 3600e3;
    if (saat < 6) return 4;
    if (saat < 24) return (a.seri || 0) >= 3 ? 4 : 3;
    if (saat < 48) return 2;
    return saat < 96 ? 1 : 0;
  }
  function seriGecerli(a) {
    if (!a.son) return 0;
    var g = iso(new Date(a.son));
    return g === bugun() || g === iso(gunEkle(new Date(), -1)) ? (a.seri || 0) : 0;
  }
  function seviyeNo(n) { var i = 0; while (i + 1 < SEVIYELER.length && n >= SEVIYELER[i + 1][0]) i++; return i; }

  // Three.js yalnızca akvaryum açılınca yüklenir (uygulama açılışı yavaşlamasın)
  var ucBoyut = 0;                                       // 0 yüklenmedi · 1 yükleniyor · 2 hazır · 3 bu cihazda olmuyor
  function ucBoyutYukle() {
    if (ucBoyut) return;
    ucBoyut = 1;
    function yukle(src, sonra) {
      var sc = document.createElement('script');
      sc.src = src; sc.onload = sonra; sc.onerror = function () { ucBoyut = 3; };
      document.head.appendChild(sc);
    }
    yukle('three.min.js', function () {
      // canlı modelleri yüklenemezse akvaryum yine emoji balıklarla çalışır
      function sonra() {
        yukle('akvaryum.js', function () {
          ucBoyut = window.Akvaryum3B && Akvaryum3B.destek() ? 2 : 3;
          var sy = yigin.length && yigin[yigin.length - 1].sayfa;
          if (!kilitli && (sy === 'baliklar' || sy === 'akvaryum' || sy === 'balik')) yenidenCiz();
        });
      }
      var sc = document.createElement('script');
      sc.src = 'canlilar.js'; sc.onload = sonra; sc.onerror = sonra;
      document.head.appendChild(sc);
    });
  }
  var aktifAkv = null, eskiAkv = null;
  function akvaryumKur(kutu, l, a, m) {
    if (ucBoyut !== 2) { akvaryum2D(kutu, l, a); ucBoyutYukle(); return null; }
    var liste = l.map(function (b) {
      var no = seviyeNo((b.egitimler || []).length);
      return { emoji: b.emoji || '🐟', ad: balikAdi(b), durum: b.durum || '', boy: [0.8, 0.9, 1, 1.15, 1.3][no], asama: no, yumurta: no === 0 && !!b.egitimler };
    });
    var imza = (a.tema || '') + '|' + JSON.stringify(liste);
    if (eskiAkv && eskiAkv.imza === imza) {           // aynı akvaryum: baştan kurmadan taşı
      kutu.appendChild(eskiAkv.kok);
      aktifAkv = eskiAkv; eskiAkv = null;
      aktifAkv.nesne.mutluluk(m);
      return aktifAkv.nesne;
    }
    var kok = el('div', 'akv3');
    kutu.appendChild(kok);
    try {
      var nesne = Akvaryum3B.olustur(kok, { baliklar: liste, tema: a.tema, mutluluk: m });
      aktifAkv = { nesne: nesne, kok: kok, imza: imza };
      return nesne;
    } catch (e) {
      ucBoyut = 3;
      kutu.removeChild(kok);
      akvaryum2D(kutu, l, a);
      return null;
    }
  }
  /** WebGL olmayan cihazlar için basit akvaryum. */
  function akvaryum2D(kutu, l, a) {
    kutu.classList.add('akvaryum');
    if (window.Akvaryum3B) { var T = Akvaryum3B.tema(a.tema); kutu.style.background = 'linear-gradient(180deg,' + T.su[0] + ',' + T.su[1] + ')'; }
    var yuzenler = l.length ? l.slice(0, 8).map(function (b) { return b.emoji || '🐟'; }) : ['🐟', '🐠'];
    yuzenler.forEach(function (e, i) {
      var y = el('span', 'yuzen', e);
      y.style.top = (48 + (i * 23) % 90) + 'px';
      y.style.animationDuration = (9 + (i * 3.7) % 8) + 's';
      y.style.animationDelay = (-i * 2.3) + 's';
      kutu.appendChild(y);
    });
    for (var i = 0; i < 7; i++) {
      var kb = el('span', 'kabarcik');
      kb.style.left = (8 + i * 13) + '%';
      kb.style.animationDuration = (3 + (i % 4)) + 's';
      kb.style.animationDelay = (-i * 0.9) + 's';
      kutu.appendChild(kb);
    }
    kutu.appendChild(el('div', 'kum'));
  }
  function akvaryumBolumu(k, l, buyuk, altYazi) {
    var a = akvaryumBilgi(), m = mutluluk(a);
    var kutu = el('div', 'akv-kutu' + (buyuk ? ' buyuk' : ''));
    k.appendChild(kutu);
    var akv = akvaryumKur(kutu, l, a, m);
    if (!buyuk) {
      var ust = el('div', 'akv-ust');
      ust.appendChild(el('h2', '', '🐟 Balıklarım'));
      if (altYazi) ust.appendChild(el('p', '', altYazi));
      kutu.appendChild(ust);
      var buyut = el('button', 'akv-buyut', '⛶'); buyut.type = 'button'; buyut.title = 'Akvaryumu büyüt'; buyut.setAttribute('aria-label', 'Akvaryumu büyüt');
      buyut.addEventListener('click', function () { git('akvaryum'); });
      kutu.appendChild(buyut);
    }
    var alt = el('div', 'akv-alt');
    var ruh = el('div', 'akv-ruh');
    alt.appendChild(ruh);
    var dg = el('div', 'akv-dugmeler');
    dg.appendChild(UI.dugme('🍤 Besle', 'ana kucuk', function () { besle(akv, yaz); }));
    dg.appendChild(UI.dugme('🎨 Akvaryum', 'kucuk', akvaryumSec));
    alt.appendChild(dg);
    k.appendChild(alt);
    var ist = null;
    if (buyuk) { ist = el('div', 'akv-ist'); k.appendChild(ist); }
    function yaz() {
      var a2 = akvaryumBilgi(), m2 = mutluluk(a2);
      ruh.textContent = '';
      ruh.appendChild(el('span', 'akv-yuz', RUHLAR[m2][0]));
      var ry = el('div');
      ry.appendChild(el('b', '', a2.son ? RUHLAR[m2][1] : 'Sizi bekliyorlar, besleyin 🍤'));
      var seri = seriGecerli(a2);
      ry.appendChild(el('small', 'soluk', a2.son ? 'Son besleme: ' + gecenZaman(a2.son) + (seri >= 2 ? ' · 🔥 ' + seri + ' gün üst üste' : '') : 'Besledikçe daha neşeli ve sevecen olurlar'));
      ruh.appendChild(ry);
      if (akv) akv.mutluluk(m2);
      if (ist) {
        ist.textContent = '';
        [['🍤', a2.toplam || 0, 'kez beslendi'], ['🔥', seri, 'gün üst üste'], ['🐟', l.length, 'balık'], ['🎨', (window.Akvaryum3B ? Akvaryum3B.tema(a2.tema).ad : '🪸 Mercan Resifi').replace(/^\S+\s/, ''), 'akvaryum']].forEach(function (x) {
          var d = el('div'); d.appendChild(el('span', '', x[0])); d.appendChild(el('b', '', String(x[1]))); d.appendChild(el('small', '', x[2])); ist.appendChild(d);
        });
      }
    }
    yaz();
    if (buyuk) k.appendChild(el('p', 'kisa-not akv-ipucu', 'Balıklara dokunun: adları görünür, kalp bırakırlar. Parmağınızla kaydırıp akvaryumu çevirin. Sık beslerseniz daha neşeli ve sevecen olurlar 💕'));
  }
  function gecenZaman(t) {
    var dk = Math.max(0, Math.round((Date.now() - new Date(t).getTime()) / 60000));
    if (dk < 1) return 'az önce';
    if (dk < 60) return dk + ' dakika önce';
    if (dk < 24 * 60) return Math.round(dk / 60) + ' saat önce';
    var g = Math.round(dk / 1440);
    return g === 1 ? 'dün' : g + ' gün önce';
  }
  function besle(akv, yaz) {
    var a = akvaryumBilgi(), simdi = new Date();
    if (a.son && simdi - new Date(a.son) < 45 * 60000) {
      if (akv) akv.besle(true);
      tost('Karınları tok 😋 Biraz sonra yine besleyebilirsiniz.');
      return;
    }
    if (akv) akv.besle();
    var sonGun = a.son ? iso(new Date(a.son)) : '';
    a.seri = sonGun === bugun() ? Math.max(1, a.seri || 0) : sonGun === iso(gunEkle(simdi, -1)) ? (a.seri || 0) + 1 : 1;
    a.toplam = (a.toplam || 0) + 1;
    a.son = simdi.toISOString();
    if (!a.tema && window.Akvaryum3B) a.tema = Akvaryum3B.tema('').ad;
    akvaryumYaz(a);
    var ozel = { 3: '🔥 3 gün üst üste! Balıklar sizi çok sevdi', 7: '🏆 Bir hafta üst üste! Harikasınız', 30: '👑 30 gün üst üste! Okyanusun kahramanısınız' };
    tost(sonGun !== bugun() && ozel[a.seri] ? ozel[a.seri] : 'Afiyet olsun! 🍤 Balıklar çok mutlu', 3200);
    yaz();
  }
  function akvaryumSec() {
    if (!window.Akvaryum3B) { tost('Akvaryum hazırlanıyor, birazdan tekrar deneyin.'); ucBoyutYukle(); return; }
    var secili = Akvaryum3B.tema(akvaryumBilgi().tema).k;
    var ic = el('div', 'tema-sec');
    var kapat = null;
    Akvaryum3B.TEMALAR.forEach(function (t) {
      var b = el('button', t.k === secili ? 'secili' : ''); b.type = 'button';
      b.style.background = 'linear-gradient(180deg,' + t.su[0] + ',' + t.su[1] + ')';
      b.appendChild(el('b', '', t.ad));
      b.appendChild(el('small', '', t.not));
      b.addEventListener('click', function () {
        var a = akvaryumBilgi(); a.tema = t.ad; akvaryumYaz(a);
        if (kapat) kapat();
        tost(t.ad + ' akvaryumunuz hazır');
        setTimeout(yenidenCiz, 0);
      });
      ic.appendChild(b);
    });
    kapat = UI.pencere('🎨 Hangi akvaryumu seversiniz?', ic, [{ metin: 'Kapat' }]);
  }
  SAYFALAR.akvaryum = {
    baslik: 'Akvaryumum',
    ciz: function (k) { akvaryumBolumu(k, baliklar(), true); },
  };

  /** Liste kartı. b: yerel balık ya da grup özetindeki balık ({ sonNot, egitim }) */
  function balikKarti(b, tik) {
    var o = el('button', 'oge balik-oge'); o.type = 'button';
    var em = el('div', 'emoji', b.emoji || '🐟'); em.style.background = BALIK_RENK[b.emoji] || '#B3E5FC';
    if (b.durum) em.appendChild(el('span', 'durum-nokta', b.durum));
    var yerel = !!b.egitimler;
    if (yerel) {
      var sv0 = seviye(b.egitimler.length, b.emoji || '🐟'), cn = canlilik(b);
      em.style.boxShadow = '0 0 0 3px var(--yuzey), 0 0 0 5px ' + cn.renk;
      var rz0 = el('span', 'seviye-rozet' + (sv0.no ? ' sayi' : ''), sv0.no ? String(sv0.no + 1) : '🥚'); rz0.title = sv0.ad + ' (' + (sv0.no + 1) + '/5)';
      em.appendChild(rz0);
    }
    o.appendChild(em);
    var m = el('div', 'metin');
    m.appendChild(el('div', 'ust-satir', balikAdi(b)));
    if (yerel) {
      var bs = el('div', 'buyume-satir');
      bs.appendChild(el('span', '', sv0.ad));
      var br = el('span', 'mini-ilerleme'); var bi = el('i'); bi.style.width = sv0.yuzde + '%'; br.appendChild(bi); bs.appendChild(br);
      bs.appendChild(el('span', 'soluk', cn.emoji + ' ' + (cn.gun !== undefined ? gunOnce(sonTemas(b)) : cn.ad)));
      m.appendChild(bs);
    }
    var son = b.sonNot !== undefined ? b.sonNot : ((b.notlar || [])[0] || {}).metin;
    var alt = [];
    if (b.tel) alt.push('📞 ' + b.tel);
    if (son) alt.push('📝 ' + son);
    if (alt.length) m.appendChild(el('div', 'alt-satir', alt.join(' · ')));
    o.appendChild(m);
    var eg = b.egitim !== undefined ? b.egitim : (b.egitimler || []).length;
    if (eg) o.appendChild(el('span', 'rozet', '🎓 ' + eg));
    if (tik) o.addEventListener('click', tik);
    return o;
  }

  function grupCiz(k) {
    var g = grupBilgisi();
    var bas = el('div', 'bolum-baslik'); bas.appendChild(el('h3', '', '👥 ' + (g.ad || 'Grubum'))); k.appendChild(bas);
    (g.uyeler || []).forEach(function (u) {
      var bl = u.ben ? baliklar() : (u.baliklar || []);
      var h = el('div', 'uye-baslik', '🦋 ' + u.ad + (u.ben ? ' (siz)' : ''));
      h.appendChild(el('span', 'soluk', ' · ' + bl.length + ' balık'));
      k.appendChild(h);
      if (!bl.length) { var bos = el('div', 'kisa-not', 'Henüz balık yok.'); bos.style.margin = '0 4px 6px'; k.appendChild(bos); return; }
      var ls = el('div', 'liste');
      bl.forEach(function (b) {
        ls.appendChild(balikKarti(b, function () { if (u.ben) git('balik', b.anahtar); else grupBalikPenceresi(u, b); }));
      });
      k.appendChild(ls);
    });
    if (Date.now() - sonKayitGetirme > 60000) kayitlariGetir();
  }

  function grupBalikPenceresi(u, b) {
    var ic = el('div');
    ic.appendChild(el('p', 'soluk', '🦋 ' + u.ad + ' balığı'));
    if (b.durum) ic.appendChild(el('p', '', b.durum + ' ' + durumAdi(b.durum)));
    if (b.tel) ic.appendChild(el('p', '', '📞 ' + b.tel));
    if (b.sonNot) ic.appendChild(el('p', '', '📝 ' + b.sonNot));
    var sv = seviye(b.egitim || 0, b.emoji || '🐟');
    ic.appendChild(el('p', '', sv.emoji + ' ' + sv.ad + ' · 🎓 ' + (b.egitim || 0) + ' eğitim'));
    var d = [{ metin: 'Kapat' }];
    if (b.tel) {
      d.unshift({ metin: '💬 WhatsApp', tik: function () { P.disAc('https://wa.me/' + waNo(b.tel)); } });
      d.unshift({ metin: '📞 Ara', tik: function () { P.disAc('tel:' + telTemiz(b.tel)); } });
    }
    UI.pencere((b.emoji || '🐟') + ' ' + balikAdi(b), ic, d);
  }

  // ---- rapor (ekipteki standart biçimde)
  function raporMetni(grupla) {
    var g = grupBilgisi();
    var benimAdim = (veri && veri.name) || (hesap && hesap.ad) || '';
    var tarih = new Date();
    var bas = ((grupla && g.ad) || (g.ad || benimAdim)).trim();
    var satirlar = [(bas ? bas + ' ' : '') + 'BALIK RAPOR ' + iki(tarih.getDate()) + '.' + iki(tarih.getMonth() + 1) + '.' + tarih.getFullYear() + ' Tarihli', ''];
    var uyeler = grupla && grupVar() ? g.uyeler : [{ ad: benimAdim, ben: true }];
    if (!uyeler.some(function (u) { return u.ben; })) uyeler = uyeler.concat([{ ad: benimAdim, ben: true }]);
    uyeler.forEach(function (u) {
      var bl = u.ben ? baliklar().map(function (b) { return { ad: b.ad, soyad: b.soyad, tel: b.tel, durum: b.durum, sonNot: ((b.notlar || [])[0] || {}).metin || '' }; }) : (u.baliklar || []);
      if (!bl.length) return;
      satirlar.push('🦋' + (u.ad || ''), '');
      bl.forEach(function (b) {
        var not = String(b.sonNot || '').replace(/\s+/g, ' ').trim();
        if (not.length > 120) not = not.slice(0, 119) + '…';
        satirlar.push((b.durum || '⚪') + balikAdi(b) + (b.tel ? '  ' + b.tel : '') + (not ? ' (' + not + ')' : ''));
      });
      satirlar.push('');
    });
    durumlar().forEach(function (d) { satirlar.push(d.emoji + d.ad); });
    return satirlar.join('\n');
  }
  function raporAc() {
    var grupla = grupVar();
    var ic = el('div');
    var kutu = el('pre', 'rapor-kutu');
    function guncelle() { kutu.textContent = raporMetni(grupla); }
    if (grupVar()) {
      var sec = el('div', 'secenek'); sec.style.boxShadow = 'none';
      [[true, '👥 Grubun raporu'], [false, '🐟 Sadece benimki']].forEach(function (x) {
        var bt = el('button', grupla === x[0] ? 'secili' : '', x[1]); bt.type = 'button';
        bt.addEventListener('click', function () { grupla = x[0]; sec.querySelectorAll('button').forEach(function (y) { y.classList.toggle('secili', y === bt); }); guncelle(); });
        sec.appendChild(bt);
      });
      ic.appendChild(sec);
    }
    ic.appendChild(kutu);
    guncelle();
    var d = [{ metin: 'Kapat' }, { metin: '📋 Kopyala', sinif: P.tur === 'android' ? '' : 'ana', tik: function () { P.kopyala(kutu.textContent); tost('Rapor kopyalandı ✓'); } }];
    if (P.tur === 'android') d.push({ metin: '📤 Paylaş', sinif: 'ana', tik: function () { P.paylasMetin(kutu.textContent); } });
    UI.pencere('📋 Balık raporu', ic, d);
  }

  function balikFormu(b) {
    var yeni = !b;
    b = b || { emoji: BALIKLAR[Math.floor(Math.random() * 6)], durum: '🟡' };
    var f = el('div', 'alanlar');
    var ad = UI.girdi('text', 'Ad', b.ad), soyad = UI.girdi('text', 'Soyad', b.soyad), tel = UI.girdi('tel', 'Telefon (ör. 0532 123 45 67)', b.tel);
    ad.autocapitalize = 'words'; soyad.autocapitalize = 'words';
    f.appendChild(UI.etiketli('Ad', ad)); f.appendChild(UI.etiketli('Soyad', soyad)); f.appendChild(UI.etiketli('Telefon', tel));
    var secim = b.emoji || '🐟', durum = b.durum || '';
    var ds = durumSecici(durum, function (d) { durum = d; });
    f.appendChild(UI.etiketli('Durumu', ds));
    var es = el('div', 'emoji-sec');
    BALIKLAR.forEach(function (e) {
      var x = el('button', e === secim ? 'secili' : '', e); x.type = 'button';
      x.addEventListener('click', function () { secim = e; es.querySelectorAll('button').forEach(function (y) { y.classList.toggle('secili', y === x); }); });
      es.appendChild(x);
    });
    f.appendChild(UI.etiketli('Balığınız', es));
    UI.pencere(yeni ? '🐟 Yeni balık' : '✏️ Balığı düzenle', f, [{ metin: 'Vazgeç' }, { metin: yeni ? 'Ekle' : 'Kaydet', sinif: 'ana', tik: function () {
      if (!ad.value.trim() && !soyad.value.trim()) { tost('Ad yazın.'); return false; }
      var anahtar = b.anahtar || K('b:' + yeniKimlik());
      var eski = (b.anahtar && P.al(b.anahtar)) || b;
      var kayit = { ad: ad.value.trim(), soyad: soyad.value.trim(), tel: tel.value.trim(), emoji: secim, durum: durum,
        eklendi: eski.eklendi || new Date().toISOString(), notlar: eski.notlar || [], egitimler: eski.egitimler || [] };
      balikYaz(anahtar, kayit);
      tost(yeni ? 'Balık eklendi 🐟' : 'Kaydedildi');
      if (yeni) setTimeout(function () { git('balik', anahtar); }, 0); else setTimeout(yenidenCiz, 0);
    } }]);
  }
  /** Durum düğmeleri (🟠 🟡 🔵 🔴 …); seçilene tekrar basınca durum kalkar. */
  function durumSecici(secili, degis) {
    var k = el('div', 'durum-sec');
    durumlar().forEach(function (d) {
      var b = el('button', d.emoji === secili ? 'secili' : '');
      b.type = 'button';
      b.appendChild(el('span', 'e', d.emoji));
      b.appendChild(el('span', '', d.ad));
      b.addEventListener('click', function () {
        secili = secili === d.emoji ? '' : d.emoji;
        k.querySelectorAll('button').forEach(function (y) { y.classList.remove('secili'); });
        if (secili) b.classList.add('secili');
        degis(secili);
      });
      k.appendChild(b);
    });
    return k;
  }

  function egitimVer(anahtar) {
    var f = el('div', 'alanlar');
    var konu = UI.girdi('text', 'Ör. Yaşam ağacı 1. ders');
    var t = UI.girdi('date'); t.value = bugun(); t.max = bugun();
    f.appendChild(UI.etiketli('Ne eğitimi verdiniz?', konu));
    f.appendChild(UI.etiketli('Tarih', t));
    UI.pencere('🎓 Balığı eğit', f, [{ metin: 'Vazgeç' }, { metin: 'Eğitildi 🎓', sinif: 'ana', tik: function () {
      var g = P.al(anahtar); if (!g) return;
      var once = seviye((g.egitimler || []).length, g.emoji || '🐟');
      var zaman = /^\d{4}-\d{2}-\d{2}$/.test(t.value) && t.value !== bugun() ? new Date(tarihten(t.value).getTime() + 12 * 3600e3).toISOString() : new Date().toISOString();
      g.egitimler = [{ id: yeniKimlik(), t: zaman, konu: konu.value.trim() || 'Eğitim' }].concat(g.egitimler || []);
      g.egitimler.sort(function (a, b) { return a.t < b.t ? 1 : -1; });
      balikYaz(anahtar, g);
      var sonra = seviye(g.egitimler.length, g.emoji || '🐟');
      if (sonra.no !== once.no) {
        konfeti();
        var ic = el('div', 'buyudu');
        var be = el('div', 'buyudu-emoji');
        var e1 = el('span', 'buyudu-once', once.emoji), e2 = el('span', 'buyudu-sonra', sonra.emoji);
        be.appendChild(e1); be.appendChild(el('span', 'buyudu-ok', '➜')); be.appendChild(e2);
        ic.appendChild(be);
        ic.appendChild(el('div', 'buyudu-adlar', once.ad + '  ➜  ' + sonra.ad));
        ic.appendChild(el('p', '', balikAdi(g) + ' büyüdü! Şimdi ' + sonra.ad + ' aşamasında (' + g.egitimler.length + ' eğitim).'));
        ic.appendChild(el('p', 'soluk', sonra.aciklama + ' ' + sonra.anlam));
        UI.pencere('🎉 Büyüdü!', ic, [{ metin: 'Harika!', sinif: 'ana' }]);
      } else {
        var hd = haftalikHedef(), yp = haftalikIlgi(baliklar());
        tost(yp === hd ? '🎯 Haftalık hedef tamam! 🎓 ' + balikAdi(g) + ' eğitildi' : '🎓 ' + balikAdi(g) + ' eğitildi · ' + sonra.kalan + ' eğitim sonra ' + (sonra.sonrakiEmoji || '🌊'), 3200);
        if (yp === hd) konfeti();
      }
      setTimeout(yenidenCiz, 0);
    } }]);
  }

  SAYFALAR.balik = {
    baslik: function (a) { var b = P.al(a); return b ? balikAdi(b) : 'Balık'; },
    ciz: function (k, anahtar, sag) {
      var b = P.al(anahtar);
      if (!b) { k.appendChild(el('div', 'bos', 'Bu balık bulunamadı.')); return; }
      b.anahtar = anahtar;
      ustDugme(sag, IKON.duzenle, 'Düzenle', function () { balikFormu(b); });
      var bas = el('div', 'kart balik-bas');
      var em = el('div', 'emoji', b.emoji || '🐟'); em.style.background = BALIK_RENK[b.emoji] || '#B3E5FC';
      bas.appendChild(em);
      bas.appendChild(el('h2', '', balikAdi(b)));
      if (b.tel) bas.appendChild(el('div', 'soluk', '📞 ' + b.tel));
      var egler = b.egitimler || [];
      var cn = canlilik(b);
      var cs = el('div', 'canlilik', cn.emoji + ' ' + cn.ad + (cn.gun !== undefined ? ' · son ilgi ' + gunOnce(sonTemas(b)) : ''));
      cs.style.borderColor = cn.renk;
      bas.appendChild(cs);
      bas.appendChild(el('div', 'soluk', '🎓 ' + egler.length + ' eğitim · 📝 ' + (b.notlar || []).length + ' not'));
      bas.appendChild(yasamDongusu(egler.length, b.emoji || '🐟'));
      bas.appendChild(el('div', 'soluk', 'Eklendi: ' + uzunTarih(iso(new Date(b.eklendi))).replace(/ [^ ]+$/, '')));
      var ey = el('div', 'eylemler');
      ey.appendChild(UI.dugme('🎓 Eğit', 'ana kucuk', function () { egitimVer(anahtar); }));
      if (b.tel) {
        ey.appendChild(UI.dugme('📞 Ara', 'kucuk', function () { P.disAc('tel:' + telTemiz(b.tel)); }));
        ey.appendChild(UI.dugme('💬 WhatsApp', 'kucuk', function () { P.disAc('https://wa.me/' + waNo(b.tel)); }));
        ey.appendChild(UI.dugme('✉️ SMS', 'kucuk', function () { P.disAc('sms:' + telTemiz(b.tel)); }));
      }
      bas.appendChild(ey);
      k.appendChild(bas);

      var db = el('div', 'bolum-baslik'); db.appendChild(el('h3', '', '🚦 Durumu')); k.appendChild(db);
      k.appendChild(durumSecici(b.durum || '', function (d) {
        var g = P.al(anahtar) || b; g.durum = d; balikYaz(anahtar, g);
        tost(d ? d + ' ' + durumAdi(d) : 'Durum kaldırıldı');
      }));

      var nb = el('div', 'bolum-baslik'); nb.appendChild(el('h3', '', '📝 Balığa not bırak')); k.appendChild(nb);
      var nt = UI.girdi('textarea', 'Ör. Bugün çay içtik, kitap hediye ettim… (son not rapora yazılır)');
      k.appendChild(nt);
      var kd = UI.dugme('Notu kaydet', 'ana genis', function () {
        var m = nt.value.trim();
        if (!m) { tost('Notunuzu yazın.'); return; }
        var g = P.al(anahtar) || b;
        g.notlar = [{ id: yeniKimlik(), t: new Date().toISOString(), metin: m }].concat(g.notlar || []);
        balikYaz(anahtar, g);
        var hd2 = haftalikHedef(), yp2 = haftalikIlgi(baliklar());
        if (yp2 === hd2) { konfeti(); tost('🎯 Haftalık hedef tamam! Not bırakıldı 🐟', 3200); } else tost('Not bırakıldı 🐟 · ' + canlilik(g).emoji + ' ' + canlilik(g).ad);
        yenidenCiz();
      });
      kd.style.marginTop = '8px';
      k.appendChild(kd);
      zamanListesi(k, anahtar, 'notlar', 'Notlar', function (n) { return n.metin; });
      zamanListesi(k, anahtar, 'egitimler', '🎓 Verilen eğitimler', function (n) { return '🎓 ' + n.konu; });
      var sb = UI.dugme('🌊 Balığı denize bırak (sil)', 'tehlike genis', function () {
        UI.onay(balikAdi(b) + ' ve tüm notları silinsin mi? Geri alınamaz.', 'Sil', 'Vazgeç', true).then(function (e) {
          if (!e) return;
          P.sil(anahtar); Esitle.ekle(anahtar, null); tost('Balık denize bırakıldı 🌊'); geri();
        });
      });
      sb.style.marginTop = '24px';
      k.appendChild(sb);
    },
  };
  /** Balığın notları / eğitimleri: tarihli liste, tek tek silinebilir. */
  function zamanListesi(k, anahtar, alan, baslik, metin) {
    var b = P.al(anahtar) || {};
    var l = b[alan] || [];
    if (!l.length) return;
    var h = el('div', 'bolum-baslik'); h.appendChild(el('h3', '', baslik + ' (' + l.length + ')')); k.appendChild(h);
    var ls = el('div', 'liste');
    l.forEach(function (n, i) {
      var o = el('div', 'not-oge');
      var ub = el('div', 'ust-bilgi');
      var d = new Date(n.t);
      ub.appendChild(el('span', '', uzunTarih(iso(d)) + ' · ' + iki(d.getHours()) + ':' + iki(d.getMinutes())));
      var x = el('button', 'ikon-dugme', '✕'); x.type = 'button'; x.style.width = '32px'; x.style.height = '32px'; x.setAttribute('aria-label', 'Sil');
      x.addEventListener('click', function () {
        UI.onay('Silinsin mi?', 'Sil', 'Vazgeç', true).then(function (e) {
          if (!e) return;
          var g = P.al(anahtar); g[alan].splice(i, 1); balikYaz(anahtar, g); yenidenCiz();
        });
      });
      ub.appendChild(x);
      o.appendChild(ub);
      o.appendChild(el('p', '', metin(n)));
      ls.appendChild(o);
    });
    k.appendChild(ls);
  }

  // ================================================================ PROFİLİM
  function satir(ikon, baslik, alt, sagOge) {
    var s = el('div', 'ayar-satir');
    s.appendChild(el('span', 'sol-ikon', ikon));
    var m = el('div', 'metin');
    m.appendChild(el('div', '', baslik));
    if (alt) m.appendChild(el('small', '', alt));
    s.appendChild(m);
    if (sagOge) s.appendChild(sagOge);
    return s;
  }
  function anahtarOge(acik, degis) {
    var l = el('label', 'anahtar');
    var i = el('input'); i.type = 'checkbox'; i.checked = acik;
    i.addEventListener('change', function () { degis(i.checked, i); });
    l.appendChild(i); l.appendChild(el('span'));
    return l;
  }
  function grup(k, baslik) {
    var b = el('div', 'bolum-baslik'); b.appendChild(el('h3', '', baslik)); k.appendChild(b);
    var g = el('div', 'ayar'); k.appendChild(g); return g;
  }
  SAYFALAR.profil = {
    baslik: 'Profilim',
    ciz: function (k) {
      var ad = (veri && veri.name) || (hesap && hesap.ad) || '';
      var bas = el('div', 'kart profil-bas');
      bas.appendChild(el('div', 'avatar', basHarfler(ad || (hesap && hesap.code))));
      bas.appendChild(el('h2', '', ad || 'Yaşam Ağacı'));
      bas.appendChild(el('div', 'soluk', 'Giriş no: ' + (hesap ? hesap.code : '')));
      k.appendChild(bas);

      var g1 = grup(k, 'Hesap');
      var gDurum = el('small', '', 'Bakılıyor…');
      var gDug = UI.dugme('Bağla', 'kucuk', null);
      var gs = satir('🔗', 'İçeriklerde Google girişi (isteğe bağlı)', '', gDug);
      gs.querySelector('.metin').appendChild(gDurum);
      g1.appendChild(gs);
      function googleGuncelle() {
        P.googleDurum().then(function (r) {
          var bagli = !!(r && r.bagli);
          gDurum.textContent = bagli ? 'Bağlı ✓ İçeriklerde (YouTube vb.) hesabınızla açılır.' : 'Bağlı değil. İsterseniz bağlayın; zorunlu değildir.';
          gDug.textContent = bagli ? 'Kaldır' : 'Bağla';
          gDug.onclick = function () {
            if (!bagli) { iceride = true; P.googleAc(); setTimeout(googleGuncelle, 4000); return; }
            UI.onay('Google hesabının bağlantısı kaldırılsın mı?', 'Kaldır').then(function (e) { if (e) P.googleCikis().then(googleGuncelle); });
          };
        });
      }
      googleGuncelle();
      window.__googleGuncelle = googleGuncelle;

      // Google Drive: eğitim notlarını Google Doküman olarak saklama
      if (Drive.destek()) {
        var gd = grup(k, 'Google Drive (eğitim notları)');
        var da = Drive.ayar();
        if (!da.bagli) {
          gd.appendChild(satir('📄', 'Notları Google Doküman olarak sakla', 'Eğitim notlarınız kendi Google Drive\'ınızda, ay ve gün klasörlerinde Doküman olarak durur. Buluttaki kaydınıza da linki yazılır. İsteğe bağlıdır.',
            UI.dugme('Bağla', 'kucuk ana', function () { driveBaglan().then(function () { yenidenCiz(); }); })));
        } else {
          gd.appendChild(satir('✅', 'Bağlı', da.email || '', UI.dugme('Kaldır', 'kucuk', function () {
            UI.onay('Google Drive bağlantısı kaldırılsın mı? Drive\'daki Dokümanlarınız silinmez.', 'Kaldır').then(function (e) {
              if (e) Drive.kopar().then(function () { tost('Bağlantı kaldırıldı'); yenidenCiz(); });
            });
          })));
          var ks = satir('📁', 'Notlarınızın klasörü', da.kokAd + ' / ' + new Date().getFullYear() + ' / ay / gün',
            UI.dugme('Drive\'da aç', 'kucuk', function () { P.disAc(Drive.kokLinki()); }));
          gd.appendChild(ks);
          gd.appendChild(satir('✏️', 'Klasörün adı', 'Yıl, ay ve gün klasörleri kendiliğinden açılır.', UI.dugme('Değiştir', 'kucuk', function () {
            var g = UI.girdi('text', Drive.VARSAYILAN_KOK, Drive.ayar().kokAd);
            UI.pencere('📁 Klasörün adı', UI.etiketli('Google Drive\'daki ana klasör', g), [{ metin: 'Vazgeç' }, { metin: 'Kaydet', sinif: 'ana', tik: function () {
              Drive.kokAdiDegistir(g.value).then(function () { tost('Klasörün adı değişti'); yenidenCiz(); }, function () { tost('Değiştirilemedi; internetinizi kontrol edin.'); });
            } }]);
          })));
          gd.appendChild(satir('📍', 'Klasörün yeri', 'Klasörü Drive\'da istediğiniz yere taşıyabilirsiniz; uygulama yeni yerinde de bulur.', UI.dugme('Değiştir', 'kucuk', function () {
            var ic = el('div', 'alanlar');
            ic.appendChild(el('p', '', 'Google, uygulamaların Drive\'ınızdaki diğer klasörleri görmesine izin vermiyor; bu yüzden klasörü Drive\'da siz taşıyorsunuz. Uygulama klasörü adından değil kimliğinden tanır; taşıdıktan sonra notlar yine oraya gider.'));
            var ol = el('ol', 'adimlar');
            [P.tur === 'android' ? 'Aşağıdaki düğmeyle Google Drive\'ı açın.' : 'Aşağıdaki düğmeyle Google Drive\'ı açın.',
             '"' + Drive.ayar().kokAd + '" klasörünü bulun.',
             P.tur === 'android' ? 'Klasörün yanındaki ⋮ düğmesine, sonra "Taşı"ya dokunun.' : 'Klasöre sağ tıklayın, "Düzenle" → "Taşı"yı seçin.',
             'Yeni yeri seçip "Taşı"ya basın.'].forEach(function (t) { ol.appendChild(el('li', '', t)); });
            ic.appendChild(ol);
            UI.pencere('📍 Klasörün yerini değiştir', ic, [{ metin: 'Kapat' }, { metin: 'Drive\'ı aç', sinif: 'ana', tik: function () { P.disAc('https://drive.google.com/drive/my-drive'); } }]);
          })));
          var vs = el('div', 'secenek kucuk-secenek');
          [['excel', '☁️ Uygulamada'], ['doc', '📁 Google Drive\'ımda']].forEach(function (x) {
            var b = el('button', (Drive.ayar().varsayilan || 'excel') === x[0] ? 'secili' : '', x[1]); b.type = 'button';
            b.addEventListener('click', function () { var a2 = Drive.ayar(); a2.varsayilan = x[0]; P.yaz(K('drive'), a2); yenidenCiz(); });
            vs.appendChild(b);
          });
          var vsat = satir('⭐', 'Yeni notlar nereye kaydedilsin?', '"Google Drive\'ımda" seçilirse her not, fotoğraflarıyla birlikte Drive\'ınızda Google Doküman olarak durur. Her notta ayrıca seçebilirsiniz.');
          vsat.style.flexWrap = 'wrap'; vs.style.marginLeft = 'auto'; vsat.appendChild(vs);
          gd.appendChild(vsat);
        }
      }

      var g2 = grup(k, 'Görünüm');
      var ys = el('div', 'ayar-satir'); ys.style.display = 'block';
      ys.appendChild(el('div', '', '🔠 Yazı boyutu: '));
      var yd = el('b', '', ayar.olcek + '%'); ys.firstChild.appendChild(yd);
      var r = el('input'); r.type = 'range'; r.min = 80; r.max = 150; r.step = 5; r.value = ayar.olcek;
      var on = el('div', 'onizleme', 'Önizleme: Yaşam Ağacı\'nda yazılar bu boyutta görünür. 🌳');
      on.style.fontSize = (ayar.olcek / 100) + 'rem';
      r.addEventListener('input', function () { yd.textContent = r.value + '%'; on.style.fontSize = (r.value / 100) + 'rem'; });
      r.addEventListener('change', function () { ayar.olcek = +r.value; ayarYaz(); temaUygula(); });
      ys.appendChild(r); ys.appendChild(on);
      g2.appendChild(ys);
      var ts = el('div', 'secenek'); ts.style.boxShadow = 'none'; ts.style.margin = '0'; ts.style.background = 'transparent';
      [['sistem', 'Sistem'], ['acik', 'Açık'], ['koyu', 'Koyu']].forEach(function (x) {
        var b = el('button', ayar.tema === x[0] ? 'secili' : '', x[1]); b.type = 'button';
        b.addEventListener('click', function () { ayar.tema = x[0]; ayarYaz(); temaUygula(); yenidenCiz(); });
        ts.appendChild(b);
      });
      g2.appendChild(satir('🌓', 'Tema', '', ts));

      var gv = grup(k, 'Video ve ses (Dosyalarım)');
      gv.appendChild(satir('🎧', 'Ekran kapanınca ses sürsün', 'Video ya da ses kaydı dinlerken telefonu kilitleseniz de, başka uygulamaya geçseniz de ses devam eder. Kapalıysa video duraklar.',
        anahtarOge(arkaSesAcik(), function (a) { P.yaz('medya-arka', a); tost(a ? '🎧 Ekran kapanınca ses sürecek' : '🔇 Ekran kapanınca video duracak'); })));
      gv.appendChild(satir('🔘', 'Yüzen düğme', 'Dosyalarım\'da ve videoda ekranın kenarında durur. Dokunun: hızlı panel (Ana Sayfa, Geri, siyah ekran, ses ayarı, oynat/duraklat). İki kez dokunun: siyah ekran.',
        anahtarOge(yuzenAcik(), function (a) { P.yaz('yuzen-dugme', a); })));
      gv.appendChild(satir('⬛', 'Siyah ekran', 'Ekran kararır, video ve ses sürer (pil tasarrufu). Çıkmak için ekrana iki kez dokunun.',
        UI.dugme('Dene', 'kucuk', siyahAc)));

      var g3 = grup(k, 'Güvenlik');
      if (P.parmakVar()) {
        g3.appendChild(satir('☝️', 'Parmak iziyle giriş', '', anahtarOge(ayar.parmak, function (acik, i) {
          if (!acik) { ayar.parmak = false; ayarYaz(); return; }
          P.parmak('Parmak izinizi okutun').then(function (p) {
            if (p && p.ok) { ayar.parmak = true; ayarYaz(); tost('Parmak iziyle giriş açıldı'); }
            else i.checked = false;
          });
        })));
      }
      g3.appendChild(satir('🔒', 'Uygulamayı kilitle', 'Tekrar şifreyle girilir', UI.dugme('Kilitle', 'kucuk', function () { kilitle(); })));

      var g4 = grup(k, 'Notlarım');
      g4.appendChild(satir('📝', 'Eğitim notlarım', egitimNotlari().length + ' not', UI.dugme('Aç', 'kucuk', function () { git('notlar'); })));
      var bek = Object.keys(Esitle.kuyruk()).length;
      // Yalnızca gönderilmeyi bekleyen kayıt varsa görünür
      if (bek) g4.appendChild(satir('⏳', 'Gönderilmeyi bekleyen', bek + ' kayıt (internet gelince kendiliğinden gider)',
        UI.dugme('Şimdi gönder', 'kucuk', function () { Esitle.gonder(true); })));

      var g5 = grup(k, 'Uygulama');
      var gu = UI.dugme('Denetle', 'kucuk', function () { guncellemeyeBak(true); });
      g5.appendChild(satir('⬆️', 'Güncellemeleri denetle', 'Sürüm ' + P.surum(), gu));
      var cik = UI.dugme('Başka giriş numarasıyla gir', 'tehlike genis', function () {
        UI.onay('Bu cihazdan çıkış yapılsın mı? (Günlük, notlar ve balıklarınız hesabınızda saklı; aynı numarayla girince geri gelir.)', 'Çıkış yap', 'Vazgeç', true).then(function (e) {
          if (!e) return; sifirla(); kilitli = true; adimGoster('kod');
        });
      });
      cik.style.marginTop = '22px';
      k.appendChild(cik);
    },
  };

  // ================================================================ güncelleme
  function guncellemeyeBak(elle) {
    var son = P.al('guncelleme-bakildi') || 0;
    if (!elle && Date.now() - son < 6 * 3600e3) return;
    P.yaz('guncelleme-bakildi', Date.now());
    P.guncellemeDenetle().then(function (r) {
      if (!r || !r.ok) { if (elle) tost('Güncelleme bilgisine ulaşılamadı.'); return; }
      guncelleme = r;
      if (r.yeni) {
        if (elle) UI.pencere('⬆️ Yeni sürüm: ' + (r.ad || ''), 'Şimdi güncellensin mi?', [{ metin: 'Sonra' }, { metin: 'Güncelle', sinif: 'ana', tik: function () { P.guncelle(r.url); } }]);
        else if (yigin.length && yigin[yigin.length - 1].sayfa === 'ana') yenidenCiz();
      } else if (elle) tost('En güncel sürümü kullanıyorsunuz (' + P.surum() + ').');
    });
  }

  // ================================================================ kullanım süresi
  var bekleyenSaniye = +(P.al('kullanim') || 0);
  setInterval(function () {
    if (kilitli || document.hidden) return;
    bekleyenSaniye += 15;
    P.yaz('kullanim', bekleyenSaniye);
  }, 15000);
  function kullanimGonder() {
    if (!hesap || bekleyenSaniye < 30) return;
    var parca = Math.min(bekleyenSaniye, 7200);
    api('usage', { seconds: parca }).then(function (r) {
      if (r && r.ok) { bekleyenSaniye = Math.max(0, bekleyenSaniye - parca); P.yaz('kullanim', bekleyenSaniye); }
    });
  }
  setInterval(kullanimGonder, 10 * 60000);

  // ================================================================ görünürlük / kilit
  function gorunur(acik) {
    if (!acik) {
      gizlenme = Date.now(); kullanimGonder(); if (aktifEditor) aktifEditor.kaydet();
      medyaArkada = !!(aktifOynatici && aktifOynatici.oynuyor() && arkaSesAcik());
      return;
    }
    if (medyaArkada) { medyaArkada = false; iceride = true; }   // video dinlerken ekran kapandıysa dönüşte şifre sorma
    Editor.Dikte.bekleyenleriAl();
    if (window.__googleGuncelle && yigin.length && yigin[yigin.length - 1].sayfa === 'profil') window.__googleGuncelle();
    // Telefonda 3 dakikadan uzun arka planda kalınca tekrar şifre sorulur (uygulama içi içerikten dönüş hariç)
    if (iceride) { iceride = false; gizlenme = 0; }
    if (!kilitli && P.tur === 'android' && gizlenme && Date.now() - gizlenme > 3 * 60000) kilitle();
    else if (!kilitli && Date.now() - sonYenileme > 10 * 60000) { yenile(true); kayitlariGetir(); }
    if (!kilitli) { Esitle.gonder(); DocEsitle.planla(1500); }
    gizlenme = 0;
  }
  window.yasamGorunur = gorunur;
  document.addEventListener('visibilitychange', function () { gorunur(!document.hidden); });

  // ================================================================ hata raporu (sessiz)
  var raporSayisi = 0;
  function rapor(m) {
    if (raporSayisi++ >= 3) return;
    try { api('crash', { report: String(m).slice(0, 3500), version: P.surum(), model: P.model() }); } catch (e) {}
  }
  window.addEventListener('error', function (e) { rapor((e.message || 'hata') + ' @ ' + (e.filename || '').split('/').pop() + ':' + e.lineno + '\n' + (e.error && e.error.stack || '')); });
  window.addEventListener('unhandledrejection', function (e) { rapor('promise: ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason)); });

  // ================================================================ başla
  adimGoster(adimBelirle());
  window.__yasam = { sekme: sekme, git: git, durum: function () { return { kilitli: kilitli, yigin: yigin, veri: veri }; } };
})();
