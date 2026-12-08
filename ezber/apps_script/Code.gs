/**
 * EZBER ATÖLYESİ — Google Apps Script sunucu kodu
 * ------------------------------------------------------------------------------------
 * Blogger teması (ezber/blogger-tema.xml) bu betikle konuşur. Kurulum: ezber/KURULUM.md
 *
 * Sayfalar (yoksa kendiliğinden oluşturulur; var olanlara dokunulmaz):
 *
 *  SİZİN DOLDURDUKLARINIZ (1. satır başlıktır, bilgiler 2. satırdan başlar)
 *  1. "Kullanıcılar"  A: Kullanıcı adı | B: Şifre | C: Ad Soyad (isteğe bağlı) | D: Durum (boş/Aktif = girer, Pasif = giremez)
 *  2. "Yöneticiler"   A: Yönetici kullanıcı adı | B: Yönetici şifre | C: Ad Soyad (isteğe bağlı)
 *  3. "Metinler"      A: Başlık | B: Metin (ham metin ya da soru) | C: Boşluklar ya da cevap | D: Puan
 *                     E: Tür (Boşluk / Soru) | F: Konumlar | G: Kimlik | H: Eklenme   (E–H'yi site yazar)
 *       - Boşluk doldurma: C'deki boşluklar " | " ile ayrılır → "Ankara | 1923 | Cumhuriyet".
 *         D = boşluk başına puan.
 *       - Soru: B soru, C cevap. Birden fazla cevap kabul edilecekse " | " ile ayırın (ilki asıl cevap).
 *         D = sorunun puanı.
 *       - Satırı elle de ekleyebilirsiniz: A, B, C, D yeterli. E boşsa tür kendiliğinden anlaşılır
 *         (C'deki her parça B'de geçiyorsa boşluk doldurma, geçmiyorsa soru).
 *
 *  SİTENİN DOLDURDUKLARI (okuyabilirsiniz; elle değiştirmeyin)
 *  4. "Puanlar"   A: Kullanıcı | B: Ad | C: Toplam puan | D: Çözüm | E: Doğru | F: Yanlış | G: Seri
 *                 H: En iyi seri | I: Son etkinlik | J: İlerleme (otomatik)
 *  5. "Kayıtlar"  A: Tarih | B: Kullanıcı | C: Ad | D: Metin | E: Kimlik | F: Mod | G: Doğru | H: Toplam
 *                 I: Başarı % | J: Kazanılan puan | K: Çarpan | L: Süre (sn) | M: Toplam puan | N: Cevaplar
 *
 * Şifreler açık yazılır (siz verirsiniz, siz değiştirirsiniz). Şifre değişince eski oturumlar kapanır.
 * Başında 0 olan şifreleri (ör. 0123) hücreye '0123 diye, başına kesme işaretiyle yazın.
 */

// ======================= AYARLAR (isterseniz değiştirin) =======================
const SURUM = '1.0.0';

// Betik E-Tablonun içinden (Uzantılar ▸ Apps Script) açıldıysa boş bırakın.
// Ayrı bir betikse E-Tablonun adresindeki /d/ ile /edit arasındaki kimliği yazın.
const E_TABLO_KIMLIGI = '';

const SAAT_DILIMI = 'Europe/Istanbul';

const SAYFA_KULLANICI = 'Kullanıcılar';
const SAYFA_YONETICI = 'Yöneticiler';
const SAYFA_METIN = 'Metinler';
const SAYFA_PUAN = 'Puanlar';
const SAYFA_KAYIT = 'Kayıtlar';

// Puanlama
const VARSAYILAN_PUAN = 5;                       // D sütunu boşsa
const MOD_CARPANI = { yazma: 1, surukle: 0.5 };  // Yazarak tam puan, sürükle-bırak yarım puan
const IPUCU_CARPANI = 0.5;                       // İpucu alınan boşluk yarım puan
const SERI_ADIMI = 0.25;                         // Art arda her tam doğru çözümde çarpan bu kadar artar
const SERI_EN_FAZLA = 3;                         // Çarpan en fazla ×3 olur
// Aynı metinden bu süre içinde bir kez tam puan alınır. Bu sürede tekrar çözülürse yalnızca
// önceki en iyi sonucun geçildiği kısım puanlanır (puan şişirilmesin; tekrar etmek yine serbest).
const TEKRAR_PUAN_ARALIGI_SAAT = 12;

// Cevap karşılaştırma
const BUYUK_KUCUK_HARF_ONEMLI = false;  // false: "ankara" = "Ankara"
const NOKTALAMA_ONEMSIZ = true;         // true: "Ankara." = "Ankara"
const TURKCE_KARAKTER_ESNEK = false;    // true: "sehir" = "şehir"

// Güvenlik
const OTURUM_GUN = 30;            // Giriş kaç gün hatırlansın
const HATALI_GIRIS_SINIRI = 8;    // Bu kadar hatalı denemeden sonra…
const HATALI_GIRIS_SURESI_DK = 15; // …bu kadar dakika giriş kapanır
// ==============================================================================

const TANIMLAR = {
  kullanici: {
    ad: SAYFA_KULLANICI, sira: 0,
    takma: ['kullanicilar', 'kullanici', 'katilimcilar', 'katilimci', 'uyeler', 'ogrenciler', 'users'],
    basliklar: ['Kullanıcı Adı', 'Şifre', 'Ad Soyad (isteğe bağlı)', 'Durum (Aktif / Pasif)']
  },
  yonetici: {
    ad: SAYFA_YONETICI, sira: 1,
    takma: ['yoneticiler', 'yonetici', 'adminler', 'admin', 'admins'],
    basliklar: ['Yönetici Kullanıcı Adı', 'Yönetici Şifre', 'Ad Soyad (isteğe bağlı)']
  },
  metin: {
    ad: SAYFA_METIN, sira: 2, metinSutunlari: 'A:G',
    takma: ['metinler', 'metin', 'sorular', 'icerikler', 'paragraflar', 'texts'],
    basliklar: ['Başlık', 'Metin / Soru', 'Boşluklar / Cevap', 'Puan (boşluk ya da soru başına)', 'Tür (Boşluk / Soru)', 'Konumlar (otomatik)', 'Kimlik (otomatik)', 'Eklenme']
  },
  puan: {
    ad: SAYFA_PUAN,
    takma: ['puanlar', 'puan', 'puan tablosu', 'skorlar'],
    basliklar: ['Kullanıcı', 'Ad', 'Toplam Puan', 'Çözüm', 'Doğru', 'Yanlış', 'Seri', 'En İyi Seri', 'Son Etkinlik', 'İlerleme (otomatik)']
  },
  kayit: {
    ad: SAYFA_KAYIT,
    takma: ['kayitlar', 'kayit', 'gecmis', 'loglar'],
    basliklar: ['Tarih', 'Kullanıcı', 'Ad', 'Metin', 'Kimlik', 'Mod', 'Doğru', 'Toplam', 'Başarı %', 'Kazanılan Puan', 'Çarpan', 'Süre (sn)', 'Toplam Puan', 'Cevaplar']
  }
};

const MOD_ADI = { yazma: 'Yazarak', surukle: 'Sürükle-Bırak' };

// ------------------------------------------------------------------ giriş noktaları

/** Adresi tarayıcıda açınca: sayfaları hazırlar ve durumu gösterir. */
function doGet() {
  try {
    return json_({ ok: true, servis: 'ezber', surum: SURUM, sayfalar: kurulum() });
  } catch (err) {
    return json_({ ok: false, hata: 'sunucu', mesaj: hataMetni_(err) });
  }
}

/** Apps Script düzenleyicisinden de çalıştırılabilir: eksik sayfaları oluşturur. */
function kurulum() {
  return Object.keys(TANIMLAR).map(function (k) { return sayfa_(k).getName(); });
}

const SADECE_OKUMA = { giris: 1, baslangic: 1, profil: 1, liderlik: 1, yonetimVeri: 1 };

function doPost(e) {
  let b;
  try {
    b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_(hata_('gecersiz', 'İstek okunamadı.'));
  }
  if (!b || typeof b !== 'object') b = {};
  const islem = String(b.action || '');
  // Okuma işlemleri kilitsiz (hızlı); yazma işlemleri sırayla yapılır
  const kilit = SADECE_OKUMA[islem] ? null : LockService.getScriptLock();
  let kilitli = false;
  try {
    if (kilit) { kilit.waitLock(25000); kilitli = true; }
    return json_(yonlendir_(islem, b));
  } catch (err) {
    if (err && err.ezber) return json_(err.ezber);
    return json_(hata_('sunucu', hataMetni_(err)));
  } finally {
    if (kilitli) kilit.releaseLock();
  }
}

function yonlendir_(islem, b) {
  switch (islem) {
    case 'giris': return giris_(b);
    case 'baslangic': return baslangic_(b);
    case 'kontrol': return kontrol_(b);
    case 'profil': return profil_(b);
    case 'liderlik': return liderlik_(b);
    case 'yonetimVeri': return yonetimVeri_(b);
    case 'metinKaydet': return metinKaydet_(b);
    case 'topluKaydet': return topluKaydet_(b);
    case 'metinSil': return metinSil_(b);
    default: return hata_('gecersiz', 'Bilinmeyen işlem: ' + islem);
  }
}

// ------------------------------------------------------------------ oturum

function giris_(b) {
  const rol = b.rol === 'yonetici' ? 'yonetici' : 'katilimci';
  const ad = String(b.kullanici || '').trim();
  const sifre = String(b.sifre || '').trim();
  if (!ad || !sifre) return hata_('eksik', 'Kullanıcı adı ve şifre gerekli.');

  const onb = CacheService.getScriptCache();
  const anahtar = ('hg|' + rol + '|' + sade_(ad)).slice(0, 240);
  const sayi = Number(onb.get(anahtar) || 0);
  if (sayi >= HATALI_GIRIS_SINIRI) {
    return hata_('kilitli', 'Çok fazla hatalı deneme yapıldı. ' + HATALI_GIRIS_SURESI_DK + ' dakika sonra tekrar deneyin.');
  }
  const kisi = kisiBul_(rol, ad);
  if (!kisi || kisi.sifre !== sifre) {
    onb.put(anahtar, String(sayi + 1), HATALI_GIRIS_SURESI_DK * 60);
    return hata_('yanlis_giris', rol === 'yonetici'
      ? 'Yönetici kullanıcı adı veya şifresi hatalı.'
      : 'Kullanıcı adı veya şifre hatalı.');
  }
  if (kisi.pasif) return hata_('pasif', 'Hesabınız kapalı. Yöneticinize başvurun.');
  onb.remove(anahtar);
  const o = { rol: rol, kullanici: kisi.kullanici, ad: kisi.ad || kisi.kullanici, kisi: kisi };
  return { ok: true, token: tokenUret_(rol, kisi), veri: baslangicVerisi_(o) };
}

function tokenUret_(rol, kisi) {
  const bitis = Date.now() + OTURUM_GUN * 86400000;
  const govde = rol + '|' + encodeURIComponent(kisi.kullanici) + '|' + bitis;
  return govde + '|' + imza_(govde + '|' + kisi.sifre);
}

/** İstekteki anahtarı doğrular. Geçersizse işlemi durdurur. */
function oturum_(b, gerekenRol) {
  const p = String(b.token || '').split('|');
  const tekrar = 'Oturumunuz kapandı. Lütfen tekrar giriş yapın.';
  if (p.length !== 4) dur_('oturum', tekrar);
  const rol = p[0];
  if (rol !== 'katilimci' && rol !== 'yonetici') dur_('oturum', tekrar);
  let ad;
  try { ad = decodeURIComponent(p[1]); } catch (err) { dur_('oturum', tekrar); }
  if (!(Number(p[2]) > Date.now())) dur_('oturum', 'Oturumun süresi doldu. Lütfen tekrar giriş yapın.');
  const kisi = kisiBul_(rol, ad);
  if (!kisi || kisi.pasif) dur_('oturum', tekrar);
  if (!esitMi_(imza_(p[0] + '|' + p[1] + '|' + p[2] + '|' + kisi.sifre), p[3])) dur_('oturum', tekrar);
  if (gerekenRol === 'yonetici' && rol !== 'yonetici') dur_('yetki', 'Bu işlem için yönetici girişi gerekir.');
  return { rol: rol, kullanici: kisi.kullanici, ad: kisi.ad || kisi.kullanici, kisi: kisi };
}

function imza_(mesaj) {
  const bayt = Utilities.computeHmacSha256Signature(mesaj, gizliAnahtar_());
  return Utilities.base64EncodeWebSafe(bayt).replace(/=+$/, '');
}

function gizliAnahtar_() {
  const ozellik = PropertiesService.getScriptProperties();
  let k = ozellik.getProperty('EZBER_GIZLI_ANAHTAR');
  if (!k) {
    k = Utilities.getUuid() + Utilities.getUuid();
    ozellik.setProperty('EZBER_GIZLI_ANAHTAR', k);
  }
  return k;
}

function esitMi_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let fark = 0;
  for (let i = 0; i < a.length; i++) fark |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return fark === 0;
}

function kisiler_(rol) {
  const sh = sayfa_(rol === 'yonetici' ? 'yonetici' : 'kullanici');
  const son = sh.getLastRow();
  if (son < 2) return [];
  return sh.getRange(2, 1, son - 1, 4).getValues().map(function (r) {
    return {
      kullanici: hucre_(r[0]).trim(),
      sifre: hucre_(r[1]).trim(),
      ad: hucre_(r[2]).trim(),
      pasif: rol !== 'yonetici' && sade_(hucre_(r[3])).indexOf('pasif') === 0
    };
  }).filter(function (k) { return k.kullanici && k.sifre; });
}

function kisiBul_(rol, ad) {
  const aranan = sade_(ad);
  if (!aranan) return null;
  const liste = kisiler_(rol);
  for (let i = 0; i < liste.length; i++) if (sade_(liste[i].kullanici) === aranan) return liste[i];
  return null;
}

// ------------------------------------------------------------------ katılımcı işlemleri

function baslangic_(b) {
  const o = oturum_(b);
  const v = baslangicVerisi_(o);
  v.ok = true;
  return v;
}

function baslangicVerisi_(o) {
  const metinler = metinleriOku_().filter(kullanilabilirMi_).map(istemciIcin_);
  let profil = bosProfil_(o);
  if (o.rol === 'katilimci') {
    const t = puanTablosu_();
    const i = profilSirasi_(t.satirlar, o.kullanici);
    if (i >= 0) profil = profilOku_(t.satirlar[i]);
  }
  return {
    kullanici: { kullanici: o.kullanici, ad: o.ad, rol: o.rol },
    profil: profilOzet_(profil, true),
    metinler: metinler,
    ayarlar: istemciAyarlari_(),
    zaman: Date.now()
  };
}

function istemciAyarlari_() {
  return {
    buyukKucuk: BUYUK_KUCUK_HARF_ONEMLI,
    noktalama: NOKTALAMA_ONEMSIZ,
    turkceEsnek: TURKCE_KARAKTER_ESNEK,
    modCarpani: MOD_CARPANI,
    ipucuCarpani: IPUCU_CARPANI,
    seriAdimi: SERI_ADIMI,
    seriEnFazla: SERI_EN_FAZLA,
    tekrarSaat: TEKRAR_PUAN_ARALIGI_SAAT
  };
}

/** Cevapları denetler, puanı hesaplar, "Puanlar" ve "Kayıtlar" sayfalarına yazar. */
function kontrol_(b) {
  const o = oturum_(b);
  const m = metinleriOku_().filter(function (x) { return x.id === String(b.id || ''); })[0];
  if (!m || !kullanilabilirMi_(m)) return hata_('bulunamadi', 'Bu metin artık yok. Liste yenileniyor.');
  const mod = b.mod === 'surukle' ? 'surukle' : 'yazma';
  const verilen = (Array.isArray(b.cevaplar) ? b.cevaplar : []).slice(0, 2000).map(function (x) {
    return String(x === null || x === undefined ? '' : x).slice(0, 1000);
  });
  const ipuclari = {};
  (Array.isArray(b.ipuclari) ? b.ipuclari : []).forEach(function (i) { ipuclari[Number(i)] = true; });

  const d = degerlendir_(m, mod, verilen, ipuclari);
  const tam = d.toplam > 0 && d.dogru === d.toplam;
  const yuzde = d.toplam ? Math.round(d.dogru * 100 / d.toplam) : 0;
  const modCarpani = MOD_CARPANI[mod] || 1;
  const etkin = d.hamPuan * modCarpani;
  const sure = Math.max(0, Math.min(86400, Math.round(Number(b.sure) || 0)));
  const yanit = {
    ok: true, sonuclar: d.sonuclar, dogruCevaplar: d.dogruCevaplar, dogru: d.dogru, toplam: d.toplam,
    yuzde: yuzde, tam: tam, hamPuan: yuvarla_(d.hamPuan), enFazla: yuvarla_(d.enFazla), modCarpani: modCarpani
  };

  if (o.rol !== 'katilimci') {
    yanit.kaydedildi = false;
    yanit.kazanilan = Math.round(etkin);
    yanit.seriCarpani = 1;
    yanit.bilgi = 'Yönetici denemesi: puan ve kayıt tutulmaz.';
    return yanit;
  }

  const simdi = Date.now();
  const t = puanTablosu_();
  const sira = profilSirasi_(t.satirlar, o.kullanici);
  const p = sira >= 0 ? profilOku_(t.satirlar[sira]) : bosProfil_(o);
  p.ad = o.kisi.ad || '';
  const il = p.ilerleme[m.id] || { e: 0, n: 0 };
  const ayniPencere = il.w && (simdi - il.w) < TEKRAR_PUAN_ARALIGI_SAAT * 3600000;
  const oncekiEnIyi = ayniPencere ? (Number(il.b) || 0) : 0;
  const zatenTam = ayniPencere && il.tm === 1;

  const seriCarpani = tam ? Math.min(1 + SERI_ADIMI * p.seri, SERI_EN_FAZLA) : 1;
  const kazanilan = Math.round(Math.max(0, etkin - oncekiEnIyi) * seriCarpani);
  if (!tam) p.seri = 0;
  else if (!zatenTam) p.seri += 1;
  p.enIyiSeri = Math.max(p.enIyiSeri, p.seri);
  p.toplam += kazanilan;
  p.cozum += 1;
  p.dogru += d.dogru;
  p.yanlis += d.toplam - d.dogru;
  p.son = simdi;

  il.n = (Number(il.n) || 0) + 1;
  il.t = simdi;
  il.s = yuzde;
  il.e = Math.max(Number(il.e) || 0, yuzde);
  if (ayniPencere) {
    il.b = yuvarla_(Math.max(oncekiEnIyi, etkin));
    il.tm = (il.tm === 1 || tam) ? 1 : 0;
  } else {
    il.w = simdi;
    il.b = yuvarla_(etkin);
    il.tm = tam ? 1 : 0;
  }
  p.ilerleme[m.id] = il;
  profilYaz_(t.sh, sira >= 0 ? sira + 2 : 0, o.kullanici, p);

  const ozet = d.sonuclar.map(function (ok, i) {
    const v = verilen[i] === undefined ? '' : verilen[i];
    return (ok ? '✓ ' : '✗ ') + (v || '(boş)') + (ok ? '' : ' → ' + d.dogruCevaplar[i]);
  }).join(' | ').slice(0, 5000);
  sayfa_('kayit').appendRow([
    new Date(simdi), yazi_(o.kullanici), yazi_(o.kisi.ad || ''), yazi_(m.baslik), yazi_(m.id), MOD_ADI[mod],
    d.dogru, d.toplam, yuzde, kazanilan, '×' + yuvarla_(modCarpani * seriCarpani), sure, p.toplam, yazi_(ozet)
  ]);

  yanit.kaydedildi = true;
  yanit.kazanilan = kazanilan;
  yanit.seriCarpani = seriCarpani;
  if (ayniPencere && kazanilan < Math.round(etkin * seriCarpani)) {
    yanit.bilgi = 'Bu metinden son ' + TEKRAR_PUAN_ARALIGI_SAAT + ' saatte zaten puan aldınız; ' +
      'yalnızca önceki en iyi sonucunuzu geçtiğiniz kısım puanlandı. Tekrar etmeye devam edin!';
  }
  yanit.profil = profilOzet_(p, false);
  yanit.ilerleme = il;
  return yanit;
}

function degerlendir_(m, mod, verilen, ipuclari) {
  const sonuclar = [];
  let dogru = 0, ham = 0, enFazla = 0, dogruCevaplar;
  if (m.tur === 'bosluk') {
    dogruCevaplar = m.cevaplar.slice();
    m.cevaplar.forEach(function (c, i) {
      const ok = esitCevap_(verilen[i], c);
      sonuclar.push(ok);
      enFazla += m.puan;
      if (ok) { dogru++; ham += m.puan * (ipuclari[i] ? IPUCU_CARPANI : 1); }
    });
  } else if (mod === 'surukle') {
    dogruCevaplar = kelimeler_(m.cevap);
    const n = dogruCevaplar.length || 1;
    dogruCevaplar.forEach(function (c, i) {
      const ok = esitCevap_(verilen[i], c);
      sonuclar.push(ok);
      if (ok) { dogru++; ham += m.puan / n; }
    });
    enFazla = m.puan;
  } else {
    dogruCevaplar = [m.cevap];
    const ok = m.kabul.some(function (k) { return esitCevap_(verilen[0], k); });
    sonuclar.push(ok);
    enFazla = m.puan;
    if (ok) { dogru = 1; ham = m.puan * (ipuclari[0] ? IPUCU_CARPANI : 1); }
  }
  return { sonuclar: sonuclar, dogruCevaplar: dogruCevaplar, dogru: dogru, toplam: sonuclar.length, hamPuan: ham, enFazla: enFazla };
}

function profil_(b) {
  const o = oturum_(b);
  const t = puanTablosu_();
  const i = profilSirasi_(t.satirlar, o.kullanici);
  const p = i >= 0 ? profilOku_(t.satirlar[i]) : bosProfil_(o);
  const liste = siralama_();
  let sira = 0;
  liste.forEach(function (x) { if (sade_(x.kullanici) === sade_(o.kullanici)) sira = x.sira; });
  return { ok: true, profil: profilOzet_(p, true), sira: sira, kisiSayisi: liste.length, gecmis: sonKayitlar_(o.kullanici, 60) };
}

function liderlik_(b) {
  const o = oturum_(b);
  const ben = sade_(o.kullanici);
  const liste = siralama_().map(function (x) {
    return {
      sira: x.sira, ad: x.ad || maskele_(x.kullanici), toplam: x.toplam, cozum: x.cozum,
      seri: x.seri, enIyiSeri: x.enIyiSeri, basari: x.basari, son: x.son, ben: sade_(x.kullanici) === ben
    };
  });
  return { ok: true, liste: liste.slice(0, 100), ben: liste.filter(function (x) { return x.ben; })[0] || null };
}

// ------------------------------------------------------------------ yönetici işlemleri

function yonetimVeri_(b) {
  oturum_(b, 'yonetici');
  return {
    ok: true,
    metinler: metinleriOku_(),
    kayitlar: sonKayitlar_(null, 200),
    puanlar: siralama_(),
    kullaniciSayisi: kisiler_('katilimci').length
  };
}

function metinKaydet_(b) {
  oturum_(b, 'yonetici');
  const g = b.metin || {};
  const tur = g.tur === 'soru' ? 'soru' : 'bosluk';
  const baslik = String(g.baslik || '').replace(/\s+/g, ' ').trim().slice(0, 300) || 'Başlıksız';
  const metin = String(g.metin || '').replace(/\r\n?/g, '\n');
  if (!metin.trim()) return hata_('eksik', tur === 'soru' ? 'Soru boş olamaz.' : 'Metin boş olamaz.');
  if (metin.length > 45000) return hata_('gecersiz', 'Metin çok uzun (en fazla 45.000 karakter).');
  let puan = Number(String(g.puan).replace(',', '.'));
  if (!(puan > 0)) puan = VARSAYILAN_PUAN;
  puan = Math.min(yuvarla_(puan), 10000);

  let cevapHucresi, konumHucresi = '';
  if (tur === 'bosluk') {
    const k = konumDuzelt_(g.konumlar, metin);
    if (!k.length) return hata_('eksik', 'En az bir boşluk işaretleyin.');
    cevapHucresi = k.map(function (x) { return metin.slice(x[0], x[1]); }).join(' | ');
    konumHucresi = JSON.stringify(k);
  } else {
    cevapHucresi = String(g.cevap || '').replace(/\s+/g, ' ').trim();
    if (!cevapHucresi) return hata_('eksik', 'Cevap boş olamaz.');
  }

  const sh = sayfa_('metin');
  const turAdi = tur === 'soru' ? 'Soru' : 'Boşluk';
  let id;
  if (g.id) {
    const mevcut = metinleriOku_().filter(function (x) { return x.id === String(g.id); })[0];
    if (!mevcut) return hata_('bulunamadi', 'Düzenlenen metin E-Tabloda bulunamadı (silinmiş olabilir).');
    id = mevcut.id;
    const eklenme = sh.getRange(mevcut.satir, 8).getValue() || new Date();
    sh.getRange(mevcut.satir, 1, 1, 8).setValues([[
      yazi_(baslik), yazi_(metin), yazi_(cevapHucresi), puan, turAdi, yazi_(konumHucresi), yazi_(id), eklenme
    ]]);
  } else {
    id = yeniKimlik_();
    sh.appendRow([yazi_(baslik), yazi_(metin), yazi_(cevapHucresi), puan, turAdi, yazi_(konumHucresi), yazi_(id), new Date()]);
  }
  const kayitli = metinleriOku_().filter(function (x) { return x.id === id; })[0];
  return { ok: true, metin: kayitli };
}

function topluKaydet_(b) {
  oturum_(b, 'yonetici');
  const baslik = String(b.baslik || '').replace(/\s+/g, ' ').trim().slice(0, 300) || 'Sorular';
  let puan = Number(String(b.puan).replace(',', '.'));
  if (!(puan > 0)) puan = VARSAYILAN_PUAN;
  puan = Math.min(yuvarla_(puan), 10000);
  const sorular = (Array.isArray(b.sorular) ? b.sorular : []).slice(0, 500).map(function (s) {
    return {
      soru: String((s && s.soru) || '').trim().slice(0, 45000),
      cevap: String((s && s.cevap) || '').replace(/\s+/g, ' ').trim().slice(0, 5000)
    };
  }).filter(function (s) { return s.soru && s.cevap; });
  if (!sorular.length) return hata_('eksik', 'Eklenecek soru bulunamadı. Her satıra "Soru = Cevap" yazın.');
  const simdi = new Date();
  const satirlar = sorular.map(function (s) {
    return [yazi_(baslik), yazi_(s.soru), yazi_(s.cevap), puan, 'Soru', '', yazi_(yeniKimlik_()), simdi];
  });
  const sh = sayfa_('metin');
  sh.getRange(sh.getLastRow() + 1, 1, satirlar.length, 8).setValues(satirlar);
  return { ok: true, eklenen: satirlar.length };
}

function metinSil_(b) {
  oturum_(b, 'yonetici');
  const m = metinleriOku_().filter(function (x) { return x.id === String(b.id || ''); })[0];
  if (!m) return hata_('bulunamadi', 'Metin bulunamadı (zaten silinmiş olabilir).');
  sayfa_('metin').deleteRow(m.satir);
  return { ok: true };
}

// ------------------------------------------------------------------ metinler

function metinleriOku_() {
  const sh = sayfa_('metin');
  const son = sh.getLastRow();
  if (son < 2) return [];
  const gorulen = {};
  const liste = [];
  sh.getRange(2, 1, son - 1, 8).getValues().forEach(function (r, i) {
    const m = metinCoz_(r, i + 2);
    if (!m) return;
    if (gorulen[m.id]) {
      let k = 2;
      while (gorulen[m.id + '-' + k]) k++;
      m.id = m.id + '-' + k;
    }
    gorulen[m.id] = true;
    liste.push(m);
  });
  return liste;
}

function metinCoz_(r, satir) {
  const metin = hucre_(r[1]).replace(/\r\n?/g, '\n');
  if (!metin.trim()) return null;
  const baslik = hucre_(r[0]).replace(/\s+/g, ' ').trim() || 'Başlıksız';
  let puan = Number(String(r[3]).replace(',', '.'));
  if (!(puan > 0)) puan = VARSAYILAN_PUAN;
  const turHam = sade_(hucre_(r[4]));
  const id = hucre_(r[6]).trim() || ('s' + ozet_(baslik + '\u0001' + metin));
  const eklenme = r[7] instanceof Date ? r[7].getTime() : (Date.parse(String(r[7] || '')) || 0);
  const parcalar = hucre_(r[2]).split('|').map(function (s) { return s.replace(/\s+/g, ' ').trim(); }).filter(Boolean);

  let tur = turHam.indexOf('soru') === 0 ? 'soru' : (turHam.indexOf('bosluk') === 0 ? 'bosluk' : '');
  let k = null;
  if (tur !== 'soru' && parcalar.length) {
    k = konumlariBul_(metin, parcalar, hucre_(r[5]));
    if (!tur) tur = k.bulunamayan.length === 0 ? 'bosluk' : 'soru';
  }
  if (!tur) tur = 'soru';

  const m = { id: id, satir: satir, baslik: baslik, tur: tur, metin: metin, puan: yuvarla_(puan), eklenme: eklenme, uyarilar: [] };
  if (tur === 'bosluk') {
    m.konumlar = k ? k.konumlar : [];
    m.cevaplar = m.konumlar.map(function (x) { return metin.slice(x[0], x[1]); });
    m.enFazla = yuvarla_(m.puan * m.konumlar.length);
    if (k && k.bulunamayan.length) m.uyarilar.push('Metinde bulunamayan boşluk: ' + k.bulunamayan.join(', '));
    if (!m.konumlar.length) m.uyarilar.push('Hiç boşluk yok; katılımcılara gösterilmez.');
  } else {
    m.kabul = parcalar;
    m.cevap = parcalar[0] || '';
    m.enFazla = m.puan;
    if (!m.cevap) m.uyarilar.push('Cevap (C sütunu) boş; katılımcılara gösterilmez.');
  }
  return m;
}

function kullanilabilirMi_(m) {
  return m.tur === 'bosluk' ? m.konumlar.length > 0 : !!m.cevap;
}

function istemciIcin_(m) {
  const x = { id: m.id, baslik: m.baslik, tur: m.tur, metin: m.metin, puan: m.puan, enFazla: m.enFazla, eklenme: m.eklenme };
  if (m.tur === 'bosluk') { x.konumlar = m.konumlar; x.cevaplar = m.cevaplar; }
  else { x.cevap = m.cevap; x.kabul = m.kabul; }
  return x;
}

/** F sütunundaki konumlar geçerliyse onları, değilse C'deki parçaları metinde sırayla arar. */
function konumlariBul_(metin, parcalar, konumHam) {
  let k = null;
  try { k = JSON.parse(konumHam); } catch (err) { k = null; }
  if (Array.isArray(k) && k.length === parcalar.length && k.every(function (x, i) {
    return Array.isArray(x) && x.length === 2 && Number.isInteger(x[0]) && Number.isInteger(x[1]) &&
      x[0] >= 0 && x[1] > x[0] && x[1] <= metin.length && (i === 0 || x[0] >= k[i - 1][1]) &&
      metin.slice(x[0], x[1]).replace(/\s+/g, ' ').trim() === parcalar[i];
  })) {
    return { konumlar: k, bulunamayan: [] };
  }
  const konumlar = [], bulunamayan = [];
  let bas = 0;
  parcalar.forEach(function (p) {
    let i = ara_(metin, p, bas, false);
    if (i < 0) i = ara_(metin, p, bas, true);
    if (i < 0) { bulunamayan.push(p); return; }
    konumlar.push([i, i + p.length]);
    bas = i + p.length;
  });
  return { konumlar: konumlar, bulunamayan: bulunamayan };
}

/** Önce tam kelime olarak, bulunamazsa kelime içinde arar. */
function ara_(metin, parca, bas, harfDuyarsiz) {
  let samanlik = metin, igne = parca;
  if (harfDuyarsiz) {
    samanlik = trKucuk_(metin);
    igne = trKucuk_(parca);
    if (samanlik.length !== metin.length || igne.length !== parca.length) return -1;
  }
  let ilk = -1;
  let i = samanlik.indexOf(igne, bas);
  while (i >= 0) {
    if (ilk < 0) ilk = i;
    if (!harfMi_(samanlik.charAt(i - 1)) && !harfMi_(samanlik.charAt(i + igne.length))) return i;
    i = samanlik.indexOf(igne, i + 1);
  }
  return ilk;
}

/** Yönetici ekranından gelen konumları temizler: sıralar, çakışanları atar, kenar boşluklarını kırpar. */
function konumDuzelt_(ham, metin) {
  const liste = (Array.isArray(ham) ? ham : []).map(function (x) {
    return Array.isArray(x) ? [Math.floor(Number(x[0])), Math.floor(Number(x[1]))] : null;
  }).filter(function (x) {
    return x && isFinite(x[0]) && isFinite(x[1]) && x[0] >= 0 && x[1] <= metin.length && x[1] > x[0];
  }).sort(function (a, b) { return a[0] - b[0]; });
  const sonuc = [];
  let sonBitis = 0;
  liste.forEach(function (x) {
    let s = x[0], e = x[1];
    while (s < e && /\s/.test(metin.charAt(s))) s++;
    while (e > s && /\s/.test(metin.charAt(e - 1))) e--;
    if (e <= s || s < sonBitis) return;
    if (metin.slice(s, e).indexOf('|') >= 0) return;
    sonuc.push([s, e]);
    sonBitis = e;
  });
  return sonuc;
}

// ------------------------------------------------------------------ puanlar ve kayıtlar

function puanTablosu_() {
  const sh = sayfa_('puan');
  const son = sh.getLastRow();
  return { sh: sh, satirlar: son >= 2 ? sh.getRange(2, 1, son - 1, 10).getValues() : [] };
}

function profilSirasi_(satirlar, kullanici) {
  const aranan = sade_(kullanici);
  for (let i = 0; i < satirlar.length; i++) if (sade_(hucre_(satirlar[i][0])) === aranan) return i;
  return -1;
}

function bosProfil_(o) {
  return { kullanici: o.kullanici, ad: (o.kisi && o.kisi.ad) || '', toplam: 0, cozum: 0, dogru: 0, yanlis: 0, seri: 0, enIyiSeri: 0, son: 0, ilerleme: {} };
}

function profilOku_(r) {
  let ilerleme = {};
  try { ilerleme = JSON.parse(hucre_(r[9]) || '{}') || {}; } catch (err) { ilerleme = {}; }
  if (typeof ilerleme !== 'object' || Array.isArray(ilerleme)) ilerleme = {};
  return {
    kullanici: hucre_(r[0]).trim(), ad: hucre_(r[1]).trim(),
    toplam: Number(r[2]) || 0, cozum: Number(r[3]) || 0, dogru: Number(r[4]) || 0, yanlis: Number(r[5]) || 0,
    seri: Number(r[6]) || 0, enIyiSeri: Number(r[7]) || 0,
    son: r[8] instanceof Date ? r[8].getTime() : (Date.parse(String(r[8] || '')) || 0),
    ilerleme: ilerleme
  };
}

function profilYaz_(sh, satir, kullanici, p) {
  // İlerleme hücresi çok büyürse (50.000 karakter sınırı) en eski kayıtlar atılır
  let il = p.ilerleme;
  let metin = JSON.stringify(il);
  if (metin.length > 45000) {
    const anahtarlar = Object.keys(il).sort(function (a, b) { return (il[b].t || 0) - (il[a].t || 0); });
    const yeni = {};
    for (let i = 0; i < anahtarlar.length && JSON.stringify(yeni).length < 40000; i++) yeni[anahtarlar[i]] = il[anahtarlar[i]];
    p.ilerleme = yeni;
    metin = JSON.stringify(yeni);
  }
  const satirVerisi = [[
    yazi_(kullanici), yazi_(p.ad || ''), p.toplam, p.cozum, p.dogru, p.yanlis, p.seri, p.enIyiSeri,
    p.son ? new Date(p.son) : '', yazi_(metin)
  ]];
  if (satir) sh.getRange(satir, 1, 1, 10).setValues(satirVerisi);
  else sh.getRange(sh.getLastRow() + 1, 1, 1, 10).setValues(satirVerisi);
}

function profilOzet_(p, ilerlemeIle) {
  const x = {
    toplam: p.toplam, cozum: p.cozum, dogru: p.dogru, yanlis: p.yanlis,
    seri: p.seri, enIyiSeri: p.enIyiSeri, son: p.son
  };
  if (ilerlemeIle) x.ilerleme = p.ilerleme || {};
  return x;
}

function siralama_() {
  const t = puanTablosu_();
  const liste = t.satirlar.map(profilOku_).filter(function (p) { return p.kullanici; });
  liste.sort(function (a, b) { return (b.toplam - a.toplam) || (b.enIyiSeri - a.enIyiSeri) || (b.dogru - a.dogru); });
  return liste.map(function (p, i) {
    const toplamCevap = p.dogru + p.yanlis;
    return {
      sira: i + 1, kullanici: p.kullanici, ad: p.ad, toplam: p.toplam, cozum: p.cozum, dogru: p.dogru, yanlis: p.yanlis,
      seri: p.seri, enIyiSeri: p.enIyiSeri, son: p.son, basari: toplamCevap ? Math.round(p.dogru * 100 / toplamCevap) : 0
    };
  });
}

/** "Kayıtlar" sayfasının sonundan geriye doğru okur (en yeni önce). */
function sonKayitlar_(kullanici, adet) {
  const sh = sayfa_('kayit');
  const son = sh.getLastRow();
  if (son < 2) return [];
  const okunacak = Math.min(son - 1, 5000);
  const satirlar = sh.getRange(son - okunacak + 1, 1, okunacak, 13).getValues();
  const aranan = kullanici ? sade_(kullanici) : '';
  const sonuc = [];
  for (let i = satirlar.length - 1; i >= 0 && sonuc.length < adet; i--) {
    const r = satirlar[i];
    if (aranan && sade_(hucre_(r[1])) !== aranan) continue;
    sonuc.push({
      tarih: r[0] instanceof Date ? r[0].getTime() : (Date.parse(String(r[0])) || 0),
      kullanici: hucre_(r[1]), ad: hucre_(r[2]), baslik: hucre_(r[3]), id: hucre_(r[4]), mod: hucre_(r[5]),
      dogru: Number(r[6]) || 0, toplam: Number(r[7]) || 0, yuzde: Number(r[8]) || 0,
      kazanilan: Number(r[9]) || 0, carpan: hucre_(r[10]), sure: Number(r[11]) || 0, toplamPuan: Number(r[12]) || 0
    });
  }
  return sonuc;
}

// ------------------------------------------------------------------ sayfalar

function tablo_() {
  const ss = E_TABLO_KIMLIGI ? SpreadsheetApp.openById(E_TABLO_KIMLIGI) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('E-Tablo bulunamadı. Betiği E-Tablodan (Uzantılar ▸ Apps Script) açın ya da E_TABLO_KIMLIGI yazın.');
  return ss;
}

/**
 * Sayfayı önce adıyla, sonra benzer adıyla ("Kullanicilar", "Katılımcılar"…), ilk üç sayfa için
 * en son sırasıyla (1., 2., 3. sayfa) bulur. Hiçbiri yoksa başlıklarıyla oluşturur.
 */
function sayfa_(anahtar) {
  const t = TANIMLAR[anahtar];
  const ss = tablo_();
  let sh = ss.getSheetByName(t.ad);
  if (sh) return sh;
  const hepsi = ss.getSheets();
  for (let i = 0; i < hepsi.length; i++) {
    if (t.takma.indexOf(sade_(hepsi[i].getName())) >= 0) return hepsi[i];
  }
  if (t.sira !== undefined && hepsi[t.sira]) {
    const aday = hepsi[t.sira];
    const ad = sade_(aday.getName());
    const baskasinin = Object.keys(TANIMLAR).some(function (k) { return TANIMLAR[k].takma.indexOf(ad) >= 0; });
    if (!baskasinin) {
      if (aday.getLastRow() === 0) { // boş sayfa: adını ve başlıklarını biz koyarız
        aday.setName(t.ad);
        basliklariYaz_(aday, t);
      }
      return aday;
    }
  }
  sh = ss.insertSheet(t.ad);
  basliklariYaz_(sh, t);
  return sh;
}

function basliklariYaz_(sh, t) {
  sh.getRange(1, 1, 1, t.basliklar.length).setValues([t.basliklar]).setFontWeight('bold');
  sh.setFrozenRows(1);
  if (t.metinSutunlari) sh.getRange(t.metinSutunlari).setNumberFormat('@');
}

// ------------------------------------------------------------------ yardımcılar

function hata_(kod, mesaj) { return { ok: false, hata: kod, mesaj: mesaj }; }

function dur_(kod, mesaj) {
  const e = new Error(mesaj);
  e.ezber = hata_(kod, mesaj);
  throw e;
}

function hataMetni_(err) {
  return String(err && err.message ? err.message : err).slice(0, 300);
}

function json_(nesne) {
  return ContentService.createTextOutput(JSON.stringify(nesne)).setMimeType(ContentService.MimeType.JSON);
}

/** Hücre değerini yazıya çevirir (tarih hücreleri gg.aa.yyyy olur). */
function hucre_(v) {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return Utilities.formatDate(v, SAAT_DILIMI, 'dd.MM.yyyy');
  return String(v);
}

/**
 * Hücreye yazılacak metnin başına kesme işareti koyar: E-Tablo onu formül, sayı ya da tarih
 * sanmaz ("=..." çalışmaz, "0123" ve "29.10.1923" olduğu gibi kalır). İşaret hücrede görünmez.
 */
function yazi_(s) {
  s = String(s === null || s === undefined ? '' : s);
  return s === '' ? '' : "'" + s;
}

function yeniKimlik_() {
  return 'm' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
}

function yuvarla_(n) { return Math.round(Number(n) * 100) / 100; }

function trKucuk_(s) {
  return String(s).replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
}

/** Ad/sayfa karşılaştırması için: küçük harf, Türkçe karakterler sadeleşir, boşluklar teke iner. */
function sade_(s) {
  return trKucuk_(String(s === null || s === undefined ? '' : s).normalize('NFC'))
    .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
    .replace(/[âà]/g, 'a').replace(/[îì]/g, 'i').replace(/[ûù]/g, 'u')
    .replace(/\s+/g, ' ').trim();
}

const HARF_RE = /[\p{L}\p{N}\p{M}]/u;
function harfMi_(c) { return !!c && HARF_RE.test(c); }

const NOKTALAMA_RE = /[ -⁯⸀-⹿!-\/:-@\[-`{-~«»¡¿·]/g;

/** Cevap karşılaştırması (sitedeki kopyasıyla aynı kurallar). */
function cevapSade_(s) {
  s = String(s === null || s === undefined ? '' : s).normalize('NFC');
  if (!BUYUK_KUCUK_HARF_ONEMLI) s = trKucuk_(s);
  if (NOKTALAMA_ONEMSIZ) s = s.replace(NOKTALAMA_RE, '');
  if (TURKCE_KARAKTER_ESNEK) {
    s = s.replace(/[çÇ]/g, 'c').replace(/[ğĞ]/g, 'g').replace(/[ıİ]/g, 'i').replace(/[öÖ]/g, 'o')
      .replace(/[şŞ]/g, 's').replace(/[üÜ]/g, 'u').replace(/[âÂ]/g, 'a').replace(/[îÎ]/g, 'i').replace(/[ûÛ]/g, 'u');
  }
  return s.replace(/\s+/g, ' ').trim();
}

function esitCevap_(verilen, beklenen) {
  const v = cevapSade_(verilen), b = cevapSade_(beklenen);
  if (!b) return String(verilen || '').replace(/\s+/g, ' ').trim() === String(beklenen || '').replace(/\s+/g, ' ').trim() && !!String(beklenen || '').trim();
  return v === b;
}

function kelimeler_(s) {
  return String(s || '').split(/\s+/).filter(Boolean);
}

function maskele_(s) {
  s = String(s || '');
  return s.length <= 2 ? s.charAt(0) + '*' : s.slice(0, 2) + '***';
}

/** Kısa ve kararlı özet (elle eklenen satırlara kimlik vermek için). */
function ozet_(s) {
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x5bd1e995) >>> 0;
    b ^= b >>> 15;
  }
  return ('0000000' + a.toString(16)).slice(-8) + ('0000000' + (b >>> 0).toString(16)).slice(-4);
}
