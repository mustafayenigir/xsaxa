// Google E-Tablo ile eşitleme çekirdeği (ekrana dokunmaz; bilgisayar, telefon ve testler ortak kullanır).
//
// Yöntem: Son eşitlemede her kaydın "imzası" saklanır. Bir sonraki eşitlemede imzası değişen kayıtlar
// gönderilir (değişme zamanı "g" ile), kaybolanlar "silindi" diye bildirilir. Sunucu, cihazın son
// eşitlemesinden beri başka yerde değişenleri döndürür. Aynı kayıt iki yerde değiştiyse sonraki kazanır.
'use strict';
(function (kok) {
  const GRUP_ALAN = ['ust', 'sira', 'ad', 'renk', 'not'];
  const LINK_ALAN = ['grup', 'sira', 'baslik', 'url', 'not', 'durum', 'hatirlat', 'hatirlatildi', 'olustu', 'acilis', 'sonAcilis'];

  function grupKaydi(g, ust, sira) {
    return { id: g.id, ust: ust || '', sira, ad: g.ad || '', renk: g.renk || 'mavi', not: g.not || '', g: g.g || 0 };
  }
  function linkKaydi(l, grup, sira) {
    return {
      id: l.id, grup, sira, baslik: l.baslik || '', url: l.url || '', not: l.not || '', durum: l.durum || '',
      hatirlat: l.hatirlat || '', hatirlatildi: !!l.hatirlatildi, olustu: l.olustu || 0, acilis: l.acilis || 0, sonAcilis: l.sonAcilis || 0, g: l.g || 0,
    };
  }
  function imza(tur, k) {
    if (tur === 'n') return JSON.stringify([k.deger]);
    return JSON.stringify((tur === 'g' ? GRUP_ALAN : LINK_ALAN).map((a) => k[a]));
  }

  // Ağaçtaki her kaydı düz listeye çıkarır: anahtar ("g:id", "l:id", "n:notDefteri") → { tur, nesne, kayit }
  function cikar(veri) {
    const m = new Map();
    const gez = (gruplar, ust) => gruplar.forEach((g, i) => {
      m.set('g:' + g.id, { tur: 'g', nesne: g, kayit: grupKaydi(g, ust, i) });
      (g.linkler || []).forEach((l, j) => m.set('l:' + l.id, { tur: 'l', nesne: l, kayit: linkKaydi(l, g.id, j) }));
      gez(g.gruplar || [], g.id);
    });
    gez(veri.gruplar || [], '');
    m.set('n:notDefteri', { tur: 'n', nesne: veri, kayit: { anahtar: 'notDefteri', deger: veri.notDefteri || '', g: veri.notDefteriG || 0 } });
    return m;
  }

  /** Gönderilecek değişiklikleri hazırlar. Değişen kayıtların "g" değeri (değişme zamanı) burada yazılır. */
  function hazirla(veri, simdi) {
    const s = veri.senkron || (veri.senkron = {});
    const imzalar = s.imzalar || {};
    const kayitlar = cikar(veri);
    const istek = { islem: 'senkron', son: s.imlec || 0, gruplar: [], linkler: [], genel: [], silinen: [] };
    const gonderilen = new Map();
    const anlik = new Map();
    kayitlar.forEach((x, anahtar) => {
      const im = imza(x.tur, x.kayit);
      anlik.set(anahtar, im);
      if (imzalar[anahtar] === im) return;
      if (x.tur === 'n') {
        if (!imzalar[anahtar] && !x.kayit.deger) return;       // hiç yazılmamış boş not defteri
        veri.notDefteriG = simdi; x.kayit.g = simdi; istek.genel.push(x.kayit);
      } else {
        x.nesne.g = simdi; x.kayit.g = simdi;
        (x.tur === 'g' ? istek.gruplar : istek.linkler).push(x.kayit);
      }
      gonderilen.set(anahtar, im);
    });
    const silinenAnahtarlar = [];
    Object.keys(imzalar).forEach((anahtar) => {
      if (kayitlar.has(anahtar)) return;
      const [t, id] = [anahtar[0], anahtar.slice(2)];
      if (t === 'n') return;
      istek.silinen.push({ id, tur: t === 'g' ? 'grup' : 'link', g: simdi });
      silinenAnahtarlar.push(anahtar);
    });
    return { istek, baglam: { gonderilen, silinenAnahtarlar, anlik } };
  }

  function degisiklikVar(istek) {
    return istek.gruplar.length + istek.linkler.length + istek.genel.length + istek.silinen.length > 0;
  }

  /**
   * Sunucunun cevabını uygular. İstek yoldayken bu cihazda değiştirilen kayıtlara dokunmaz
   * (onlar bir sonraki eşitlemede gönderilir). Dönüş: { degisti } — ekranın yeniden çizilmesi gerekir mi?
   */
  function uygula(veri, baglam, cevap, yeniGrupYap) {
    const s = veri.senkron || (veri.senkron = {});
    const imzalar = Object.assign({}, s.imzalar || {});
    baglam.gonderilen.forEach((im, a) => { imzalar[a] = im; });
    baglam.silinenAnahtarlar.forEach((a) => { delete imzalar[a]; });

    const simdiki = cikar(veri);
    const yoldaDegisti = (a) => {
      const x = simdiki.get(a);
      const su = x ? imza(x.tur, x.kayit) : undefined;
      return su !== baglam.anlik.get(a);
    };

    // Düz yapılar: gruplar (nesne, ust, sira), linkler (nesne, grup, sira)
    const gruplar = new Map(), linkler = new Map();
    simdiki.forEach((x) => {
      if (x.tur === 'g') gruplar.set(x.kayit.id, { nesne: x.nesne, ust: x.kayit.ust, sira: x.kayit.sira });
      else if (x.tur === 'l') linkler.set(x.kayit.id, { nesne: x.nesne, grup: x.kayit.grup, sira: x.kayit.sira });
    });

    let degisti = false;
    (cevap.gruplar || []).forEach((r) => {
      const a = 'g:' + r.id;
      if (yoldaDegisti(a)) return;
      const yerel = gruplar.get(r.id);
      if (yerel && (yerel.nesne.g || 0) > (r.g || 0)) return;
      const k = grupKaydi(r, r.ust, r.sira);
      if (yerel && imza('g', grupKaydi(yerel.nesne, yerel.ust, yerel.sira)) === imza('g', k)) { yerel.nesne.g = r.g; imzalar[a] = imza('g', k); return; }
      const n = yerel ? yerel.nesne : yeniGrupYap();
      n.id = r.id; n.ad = r.ad || 'Grup'; n.renk = r.renk || 'mavi'; n.not = r.not || ''; n.g = r.g || 0;
      gruplar.set(r.id, { nesne: n, ust: r.ust || '', sira: Number(r.sira) || 0 });
      imzalar[a] = imza('g', k);
      degisti = true;
    });
    (cevap.linkler || []).forEach((r) => {
      const a = 'l:' + r.id;
      if (yoldaDegisti(a)) return;
      const yerel = linkler.get(r.id);
      if (yerel && (yerel.nesne.g || 0) > (r.g || 0)) return;
      const k = linkKaydi(r, r.grup, r.sira);
      if (yerel && imza('l', linkKaydi(yerel.nesne, yerel.grup, yerel.sira)) === imza('l', k)) { yerel.nesne.g = r.g; imzalar[a] = imza('l', k); return; }
      const n = yerel ? yerel.nesne : {};
      LINK_ALAN.forEach((f) => { if (f !== 'grup' && f !== 'sira') n[f] = k[f]; });
      n.id = r.id; n.g = r.g || 0;
      linkler.set(r.id, { nesne: n, grup: r.grup || '', sira: Number(r.sira) || 0 });
      imzalar[a] = imza('l', k);
      degisti = true;
    });
    (cevap.genel || []).forEach((r) => {
      if (r.anahtar !== 'notDefteri') return;
      const a = 'n:notDefteri';
      if (yoldaDegisti(a) || (veri.notDefteriG || 0) > (r.g || 0)) return;
      if ((veri.notDefteri || '') !== (r.deger || '')) { veri.notDefteri = r.deger || ''; degisti = true; }
      veri.notDefteriG = r.g || 0;
      imzalar[a] = imza('n', { deger: veri.notDefteri });
    });
    const sil = (a, harita, id, g) => {
      if (yoldaDegisti(a)) return;
      const yerel = harita.get(id);
      if (yerel && (yerel.nesne.g || 0) > (g || 0)) return;
      if (yerel) { harita.delete(id); degisti = true; }
      delete imzalar[a];
    };
    (cevap.silinen || []).forEach((r) => {
      if (r.tur === 'grup') sil('g:' + r.id, gruplar, r.id, r.g);
      else if (r.tur === 'link') sil('l:' + r.id, linkler, r.id, r.g);
    });
    // Tam liste geldiyse: daha önce eşitlenmiş ama artık tabloda olmayanlar (tablodan elle silinmiş) silinir
    if (cevap.tam) {
      const varGrup = new Set((cevap.gruplar || []).map((r) => r.id));
      const varLink = new Set((cevap.linkler || []).map((r) => r.id));
      Array.from(gruplar.keys()).forEach((id) => { const a = 'g:' + id; if (imzalar[a] && !varGrup.has(id) && !baglam.gonderilen.has(a) && !yoldaDegisti(a)) { gruplar.delete(id); delete imzalar[a]; degisti = true; } });
      Array.from(linkler.keys()).forEach((id) => { const a = 'l:' + id; if (imzalar[a] && !varLink.has(id) && !baglam.gonderilen.has(a) && !yoldaDegisti(a)) { linkler.delete(id); delete imzalar[a]; degisti = true; } });
    }

    if (degisti) agaciKur(veri, gruplar, linkler, yeniGrupYap);
    s.imzalar = imzalar;
    if (cevap.imlec != null) s.imlec = cevap.imlec;
    return { degisti };
  }

  // Düz listeden ağacı yeniden kurar (sıra, üst grup; döngü ve sahipsiz kayıtlar güvenle yerleşir)
  function agaciKur(veri, gruplar, linkler, yeniGrupYap) {
    const sirala = (a, b) => (a.sira - b.sira) || (a.nesne.id < b.nesne.id ? -1 : 1);
    const cocuk = new Map();
    gruplar.forEach((x, id) => {
      x.nesne.gruplar = []; x.nesne.linkler = [];
      const u = x.ust && x.ust !== id && gruplar.has(x.ust) ? x.ust : '';
      if (!cocuk.has(u)) cocuk.set(u, []);
      cocuk.get(u).push(x);
    });
    cocuk.forEach((l) => l.sort(sirala));
    const kokler = [], gorulen = new Set();
    const yerlestir = (liste, hedef) => liste.forEach((x) => {
      if (gorulen.has(x.nesne.id)) return;
      gorulen.add(x.nesne.id);
      hedef.push(x.nesne);
      yerlestir(cocuk.get(x.nesne.id) || [], x.nesne.gruplar);
    });
    yerlestir(cocuk.get('') || [], kokler);
    gruplar.forEach((x) => { if (!gorulen.has(x.nesne.id)) yerlestir([x], kokler); });   // döngüdeki gruplar

    const linkGrubu = new Map();
    linkler.forEach((x) => {
      let g = gruplar.get(x.grup);
      if (!g) {
        let k = gruplar.get('kurtarilanlar');
        if (!k) {
          const n = yeniGrupYap();
          n.id = 'kurtarilanlar'; n.ad = 'Kurtarılanlar'; n.renk = 'gri'; n.gruplar = []; n.linkler = [];
          k = { nesne: n, ust: '', sira: 1e6 };
          gruplar.set('kurtarilanlar', k);
          kokler.push(n);
        }
        g = k;
      }
      if (!linkGrubu.has(g)) linkGrubu.set(g, []);
      linkGrubu.get(g).push(x);
    });
    linkGrubu.forEach((liste, g) => { liste.sort(sirala); g.nesne.linkler = liste.map((x) => x.nesne); });
    veri.gruplar = kokler;
  }

  // Bağlantı kodu: "https://script.google.com/macros/s/.../exec#anahtar"
  function kodCoz(kod) {
    const s = String(kod || '').replace(/\s+/g, '');
    const i = s.lastIndexOf('#');
    if (i < 0) return null;
    let url = s.slice(0, i), anahtar = s.slice(i + 1);
    if (/^AKfyc[\w-]{20,}$/.test(url)) url = 'https://script.google.com/macros/s/' + url + '/exec';   // yalnızca Dağıtım Kimliği
    url = url.replace(/(\/exec)\?.*$/, '$1');
    if (!/^https:\/\/script\.google(usercontent)?\.com\/.+\/exec$/.test(url) || anahtar.length < 16) return null;
    return { url, anahtar };
  }

  // Yalnızca web uygulaması adresi (Dağıt'tan sonra çıkan …/exec) ya da Dağıtım Kimliği: anahtar ilk bağlanışta alınır
  function adresCoz(kod) {
    let s = String(kod || '').replace(/\s+/g, '');
    if (!s || s.includes('#')) return null;
    if (/^AKfyc[\w-]{20,}$/.test(s)) s = 'https://script.google.com/macros/s/' + s + '/exec';
    s = s.replace(/(\/exec)\?.*$/, '$1');
    return /^https:\/\/script\.google(usercontent)?\.com\/.+\/exec$/.test(s) ? s : null;
  }

  const api = { hazirla, uygula, degisiklikVar, kodCoz, adresCoz, cikar, imza };
  kok.Senkron = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
