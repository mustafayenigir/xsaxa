/**
 * EZBER SİTESİ — Google Apps Script sunucu kodu
 * ------------------------------------------------------------------------------------
 * Blogger teması (ezber/blogger-tema.xml) bu betikle konuşur. Kurulum: ezber/KURULUM.md
 *
 * Sayfalar (yoksa kendiliğinden oluşturulur; var olanlara dokunulmaz):
 *
 *  SİZİN DOLDURDUKLARINIZ (1. satır başlıktır, bilgiler 2. satırdan başlar)
 *  1. "Kullanıcılar"  A: Kullanıcı adı | B: Şifre | C: Ad Soyad | D: Durum | E: Kayıt tarihi
 *       - Katılımcılar sitedeki "Hesap Oluştur" ile kendi hesaplarını açabilir; satır buraya eklenir.
 *         Siz de elle satır ekleyebilirsiniz. Şifreyi unutan olursa buradan bakıp söyleyebilirsiniz.
 *       - Durum (D): boş ya da Aktif = girer · Pasif = giremez · Onay Bekliyor = siz Aktif yapana dek giremez.
 *       - Yeni hesap açmayı kapatmak ya da onaya bağlamak için aşağıdaki KAYIT_ACIK / YENI_HESAP_ONAYLI ayarları.
 *  2. "Yöneticiler"   A: Yönetici kullanıcı adı | B: Yönetici şifre | C: Ad Soyad (isteğe bağlı)
 *       - Yöneticiyi YALNIZCA siz bu sayfaya satır yazarak eklersiniz. Siteden yönetici hesabı açılamaz.
 *  3. "Metinler"      A: Tarih | B: Günün başlığı | C: Bölüm başlığı | D: Metin / Soru
 *                     E: Boşluklar / Şıklar / Cevap | F: Puan
 *                     G: Tür (Boşluk / Test / Soru) | H: Konumlar | I: Kimlik | J: Eklenme  (G–J'yi site yazar)
 *       - Tarih (A): içeriğin günü, ör. 08.12.2026. Site içerikleri günlere ayırır; o güne girince
 *         bölümler sırayla görünür. Aynı güne ait alt alta satırlarda A boş kalabilir: üstteki tarih geçerlidir.
 *         Tarih yerine bir ad yazılırsa (ör. "Serbest", "Genel Kültür") içerik takvimden bağımsız olur ve
 *         sitede "Serbest Çalışma" menüsünde o adla bir set olarak görünür.
 *       - Günün başlığı (B): o tarihin başlığı. Günün herhangi bir satırına bir kez yazmanız yeter.
 *       - Bölüm başlığı (C): günün içindeki başlıklar, ör. "1. Boşluk Doldurma", "2. Test".
 *         Baştaki sayı sırayı belirler. Boşsa aynı gündeki üst satırın bölümü geçerlidir.
 *       - Boşluk doldurma: D metin; E'deki boşluklar " | " ile ayrılır → "Ankara | 1923". F = boşluk başına puan.
 *         Boşluk kelimenin bir parçası da olabilir ("helikopterler" içinde yalnızca "helikopter"); yeri H'de tutulur.
 *       - Test (çoktan seçmeli): D soru; E şıklar " | " ile ayrılır, doğru şıkkın başına * konur
 *         → "İstanbul | *Ankara | İzmir | Bursa". 2–8 şık. F = sorunun puanı.
 *       - Soru: D soru, E cevap (birden fazla kabul edilecekse " | " ile ayırın; ilki asıl cevap). F = soru puanı.
 *       - Satırı elle de ekleyebilirsiniz: A–F yeterli. G boşsa tür kendiliğinden anlaşılır: E'de "|" ile
 *         ayrılmış şıklardan biri * ile başlıyorsa test; E'deki her parça D'de geçiyorsa boşluk doldurma; değilse soru.
 *       - Önceki sürümdeki "Başlıklandırma" satırları silinmez; soru-cevap olarak (paragraf = soru, başlık = cevap) gösterilir.
 *       - Eski düzendeki sayfa (A: Başlık, B: Metin, C: Boşluklar, D: Puan) ilk açılışta kendiliğinden
 *         yeni düzene geçer: başa "Tarih" ve "Günün Başlığı" sütunları eklenir, eski başlıklar bölüm olur.
 *
 *  SİTENİN DOLDURDUKLARI (okuyabilirsiniz; elle değiştirmeyin)
 *  4. "Puanlar"   A: Kullanıcı | B: Ad | C: Toplam puan | D: Çözüm | E: Doğru | F: Yanlış | G: Seri
 *                 H: En iyi seri | I: Son etkinlik | J: İlerleme (otomatik)
 *  5. "Kayıtlar"  A: Tarih | B: Kullanıcı | C: Ad | D: İçerik (gün · bölüm · metnin başı) | E: Kimlik | F: Mod
 *                 G: Doğru | H: Toplam | I: Başarı % | J: Kazanılan puan | K: Çarpan | L: Süre (sn)
 *                 M: Toplam puan | N: Cevaplar
 *
 * Şifreler açık yazılır (unutan olursa bakabilesiniz diye; E-Tabloyu kimseyle paylaşmayın). Şifre değişince eski oturumlar kapanır.
 * Başında 0 olan şifreleri (ör. 0123) hücreye '0123 diye, başına kesme işaretiyle yazın.
 */

// ======================= AYARLAR (isterseniz değiştirin) =======================
const SURUM = '1.2.0';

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

// Hesap açma
const KAYIT_ACIK = true;          // false: sitede "Hesap Oluştur" çalışmaz, hesapları yalnız siz eklersiniz
const YENI_HESAP_ONAYLI = true;   // false: yeni hesap "Onay Bekliyor" yazılır; Durum'u Aktif yapınca girebilir
const KAYIT_SAATLIK_SINIR = 60;   // Bir saatte en fazla bu kadar yeni hesap açılır (kötüye kullanıma karşı)
const SIFRE_EN_AZ = 4;            // Yeni hesaplarda şifre en az kaç karakter

// Güvenlik
const OTURUM_GUN = 30;            // Giriş kaç gün hatırlansın
const HATALI_GIRIS_SINIRI = 8;    // Bu kadar hatalı denemeden sonra…
const HATALI_GIRIS_SURESI_DK = 15; // …bu kadar dakika giriş kapanır
// ==============================================================================

const TANIMLAR = {
  kullanici: {
    ad: SAYFA_KULLANICI, sira: 0,
    takma: ['kullanicilar', 'kullanici', 'katilimcilar', 'katilimci', 'uyeler', 'ogrenciler', 'users'],
    basliklar: ['Kullanıcı Adı', 'Şifre', 'Ad Soyad', 'Durum (Aktif / Pasif / Onay Bekliyor)', 'Kayıt Tarihi']
  },
  yonetici: {
    ad: SAYFA_YONETICI, sira: 1,
    takma: ['yoneticiler', 'yonetici', 'adminler', 'admin', 'admins'],
    basliklar: ['Yönetici Kullanıcı Adı', 'Yönetici Şifre', 'Ad Soyad (isteğe bağlı)']
  },
  metin: {
    ad: SAYFA_METIN, sira: 2, metinSutunlari: ['A:E', 'G:I'],
    takma: ['metinler', 'metin', 'sorular', 'icerikler', 'paragraflar', 'texts'],
    basliklar: ['Tarih (ya da set adı)', 'Günün Başlığı', 'Bölüm Başlığı', 'Metin / Soru', 'Boşluklar / Şıklar (doğrusu *) / Cevap',
      'Puan (boşluk ya da soru başına)', 'Tür (Boşluk / Test / Soru)', 'Konumlar (otomatik)', 'Kimlik (otomatik)', 'Eklenme']
  },
  puan: {
    ad: SAYFA_PUAN,
    takma: ['puanlar', 'puan', 'puan tablosu', 'skorlar'],
    basliklar: ['Kullanıcı', 'Ad', 'Toplam Puan', 'Çözüm', 'Doğru', 'Yanlış', 'Seri', 'En İyi Seri', 'Son Etkinlik', 'İlerleme (otomatik)']
  },
  kayit: {
    ad: SAYFA_KAYIT,
    takma: ['kayitlar', 'kayit', 'gecmis', 'loglar'],
    basliklar: ['Tarih', 'Kullanıcı', 'Ad', 'İçerik', 'Kimlik', 'Mod', 'Doğru', 'Toplam', 'Başarı %', 'Kazanılan Puan', 'Çarpan', 'Süre (sn)', 'Toplam Puan', 'Cevaplar']
  }
};

const MOD_ADI = { yazma: 'Yazarak', surukle: 'Sürükle-Bırak', test: 'Test' };
const TUR_ADI = { bosluk: 'Boşluk', test: 'Test', soru: 'Soru' };
// Bölüm başlığı (C) boşsa: baştaki sayı, gün sayfasındaki sırayı belirler
const VARSAYILAN_BOLUM = { bosluk: '1. Boşluk Doldurma', test: '2. Test', soru: '3. Soru-Cevap' };
const SIK_HARFLERI = 'ABCDEFGH';
const EN_FAZLA_SIK = 8;
const METIN_SUTUN = 10; // A–J

let KILIT_BENDE = false;              // bu çalıştırma yazma kilidini tutuyor mu
let METIN_DUZENI_DENETLENDI = false;  // eski sütun düzeni bu çalıştırmada denetlendi mi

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
    if (kilit) { kilit.waitLock(25000); kilitli = true; KILIT_BENDE = true; }
    return json_(yonlendir_(islem, b));
  } catch (err) {
    if (err && err.ezber) return json_(err.ezber);
    return json_(hata_('sunucu', hataMetni_(err)));
  } finally {
    KILIT_BENDE = false;
    if (kilitli) kilit.releaseLock();
  }
}

function yonlendir_(islem, b) {
  switch (islem) {
    case 'giris': return giris_(b);
    case 'kayitOl': return kayitOl_(b);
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
  if (kisi.bekliyor) return hata_('bekliyor', 'Hesabınız yönetici onayı bekliyor. Onaylanınca giriş yapabilirsiniz.');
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
  if (!kisi || kisi.pasif || kisi.bekliyor) dur_('oturum', tekrar);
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
    const durum = rol === 'yonetici' ? '' : sade_(hucre_(r[3]));
    return {
      kullanici: hucre_(r[0]).trim(),
      sifre: hucre_(r[1]).trim(),
      ad: hucre_(r[2]).trim(),
      pasif: durum.indexOf('pasif') === 0,
      bekliyor: durum.indexOf('onay') === 0 || durum.indexOf('bekl') === 0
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

/**
 * Sitedeki "Hesap Oluştur": yalnızca KATILIMCI hesabı açar ("Kullanıcılar" sayfasına satır ekler).
 * Yönetici hesabı buradan hiçbir şekilde açılamaz; "Yöneticiler" sayfasına yalnızca siz yazarsınız.
 */
function kayitOl_(b) {
  if (!KAYIT_ACIK) return hata_('kayit_kapali', 'Yeni hesap açma şu an kapalı. Hesap için yöneticinize başvurun.');
  const ad = String(b.kullanici || '').trim();
  const sifre = String(b.sifre || '').trim();
  const adSoyad = tekSatir_(b.ad);
  if (!ad || !sifre || !adSoyad) return hata_('eksik', 'Ad soyad, kullanıcı adı ve şifre gerekli.');
  if (ad.length < 3 || ad.length > 30) return hata_('gecersiz', 'Kullanıcı adı 3–30 karakter olmalı.');
  if (!/^[A-Za-z0-9ÇĞİÖŞÜçğıöşü._-]+$/.test(ad)) {
    return hata_('gecersiz', 'Kullanıcı adında yalnızca harf, rakam, nokta, alt çizgi ve tire olabilir (boşluk olmaz).');
  }
  if (sifre.length < SIFRE_EN_AZ) return hata_('gecersiz', 'Şifre en az ' + SIFRE_EN_AZ + ' karakter olmalı.');
  if (sifre.length > 50) return hata_('gecersiz', 'Şifre en fazla 50 karakter olabilir.');
  if (adSoyad.length < 3 || adSoyad.length > 60) return hata_('gecersiz', 'Ad soyad 3–60 karakter olmalı.');
  if (/^[=+\-@]/.test(adSoyad)) return hata_('gecersiz', 'Ad soyad bir harfle başlamalı.');

  const ayrik = ['admin', 'administrator', 'yonetici', 'yonetim', 'root', 'sistem'];
  const sAd = sade_(ad);
  if (ayrik.indexOf(sAd) >= 0 || kisiBul_('katilimci', ad) || kisiBul_('yonetici', ad) || kayitliAdVar_(sAd)) {
    return hata_('alinmis', 'Bu kullanıcı adı alınmış. Başka bir ad deneyin.');
  }

  const onb = CacheService.getScriptCache();
  const sayacAnahtari = 'kayit|' + Utilities.formatDate(new Date(), SAAT_DILIMI, 'yyyyMMddHH');
  const sayi = Number(onb.get(sayacAnahtari) || 0);
  if (sayi >= KAYIT_SAATLIK_SINIR) return hata_('cok', 'Şu an çok fazla hesap açılıyor. Biraz sonra tekrar deneyin.');
  onb.put(sayacAnahtari, String(sayi + 1), 3600);

  const sh = sayfa_('kullanici');
  if (!hucre_(sh.getRange(1, 5).getValue())) sh.getRange(1, 5).setValue(TANIMLAR.kullanici.basliklar[4]).setFontWeight('bold');
  const durum = YENI_HESAP_ONAYLI ? 'Aktif' : 'Onay Bekliyor';
  sh.getRange(sh.getLastRow() + 1, 1, 1, 5).setValues([[
    yazi_(ad), yazi_(sifre), yazi_(adSoyad), durum,
    Utilities.formatDate(new Date(), SAAT_DILIMI, 'dd.MM.yyyy HH:mm')
  ]]);

  if (!YENI_HESAP_ONAYLI) {
    return { ok: true, bekliyor: true, mesaj: 'Hesabınız oluşturuldu. Yönetici onaylayınca giriş yapabilirsiniz.' };
  }
  const kisi = kisiBul_('katilimci', ad);
  const o = { rol: 'katilimci', kullanici: kisi.kullanici, ad: kisi.ad || kisi.kullanici, kisi: kisi };
  return { ok: true, token: tokenUret_('katilimci', kisi), veri: baslangicVerisi_(o) };
}

/**
 * Şifresi boş satırlar (kisiler_ onları atlar) ve Puanlar sayfasındaki adlar da alınmış sayılır:
 * silinmiş bir hesabın adını alan yeni kişi eski puanları devralmasın.
 */
function kayitliAdVar_(sAd) {
  return ['kullanici', 'puan'].some(function (k) {
    const sh = sayfa_(k);
    const son = sh.getLastRow();
    if (son < 2) return false;
    return sh.getRange(2, 1, son - 1, 1).getValues().some(function (r) { return sade_(hucre_(r[0]).trim()) === sAd; });
  });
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

/**
 * Cevapları denetler, puanı hesaplar, "Puanlar" ve "Kayıtlar" sayfalarına yazar.
 * Tek içerik: { id, mod, cevaplar, ipuclari, sure }. Günün tamamı: { parcalar: [ {id, mod, cevaplar, …}, … ] }.
 */
function kontrol_(b) {
  const o = oturum_(b);
  const tekli = !Array.isArray(b.parcalar);
  const istekler = tekli ? [b] : b.parcalar.slice(0, 300);
  if (!istekler.length) return hata_('eksik', 'Kontrol edilecek cevap yok.');
  const sozluk = {};
  metinleriOku_().forEach(function (m) { sozluk[m.id] = m; });

  const durum = { o: o, simdi: Date.now(), p: null, kayitlar: [] };
  let t = null, sira = -1;
  if (o.rol === 'katilimci') {
    t = puanTablosu_();
    sira = profilSirasi_(t.satirlar, o.kullanici);
    durum.p = sira >= 0 ? profilOku_(t.satirlar[sira]) : bosProfil_(o);
    durum.p.ad = o.kisi.ad || '';
  }
  const yanitlar = istekler.map(function (x) {
    x = x && typeof x === 'object' ? x : {};
    const m = sozluk[String(x.id || '')];
    if (!m || !kullanilabilirMi_(m)) {
      return { ok: false, id: String(x.id || ''), hata: 'bulunamadi', mesaj: 'Bu içerik artık yok. Liste yenileniyor.' };
    }
    return tekKontrol_(m, x, durum);
  });
  if (durum.p && durum.kayitlar.length) {
    profilYaz_(t.sh, sira >= 0 ? sira + 2 : 0, o.kullanici, durum.p);
    const sh = sayfa_('kayit');
    sh.getRange(sh.getLastRow() + 1, 1, durum.kayitlar.length, durum.kayitlar[0].length).setValues(durum.kayitlar);
  }
  const profil = durum.p ? profilOzet_(durum.p, false) : null;
  if (tekli) {
    const y = yanitlar[0];
    if (!y.ok) return hata_(y.hata, y.mesaj);
    if (profil) y.profil = profil;
    return y;
  }
  return {
    ok: true, parcalar: yanitlar, profil: profil, kaydedildi: !!durum.p,
    kazanilan: yanitlar.reduce(function (s, y) { return s + (y.ok ? Number(y.kazanilan) || 0 : 0); }, 0)
  };
}

function tekKontrol_(m, x, durum) {
  const o = durum.o;
  const mod = m.tur === 'test' ? 'test' : x.mod === 'surukle' ? 'surukle' : 'yazma';
  const verilen = (Array.isArray(x.cevaplar) ? x.cevaplar : []).slice(0, 2000).map(function (v) {
    return String(v === null || v === undefined ? '' : v).slice(0, 1000);
  });
  const ipuclari = {};
  (Array.isArray(x.ipuclari) ? x.ipuclari : []).forEach(function (i) { ipuclari[Number(i)] = true; });

  const d = degerlendir_(m, mod, verilen, ipuclari);
  const tam = d.toplam > 0 && d.dogru === d.toplam;
  const yuzde = d.toplam ? Math.round(d.dogru * 100 / d.toplam) : 0;
  const modCarpani = MOD_CARPANI[mod] || 1;
  const etkin = d.hamPuan * modCarpani;
  const sure = Math.max(0, Math.min(86400, Math.round(Number(x.sure) || 0)));
  const yanit = {
    ok: true, id: m.id, sonuclar: d.sonuclar, dogruCevaplar: d.dogruCevaplar, dogru: d.dogru, toplam: d.toplam,
    yuzde: yuzde, tam: tam, hamPuan: yuvarla_(d.hamPuan), enFazla: yuvarla_(d.enFazla), modCarpani: modCarpani
  };

  const p = durum.p;
  if (!p) {
    yanit.kaydedildi = false;
    yanit.kazanilan = Math.round(etkin);
    yanit.seriCarpani = 1;
    yanit.bilgi = 'Yönetici denemesi: puan ve kayıt tutulmaz.';
    return yanit;
  }

  const simdi = durum.simdi;
  const il = p.ilerleme[m.id] || { e: 0, n: 0 };
  const ayniPencere = il.w && (simdi - il.w) < TEKRAR_PUAN_ARALIGI_SAAT * 3600000;
  const oncekiEnIyi = ayniPencere ? (Number(il.b) || 0) : 0;
  // Testte şıklar denenerek puan toplanamasın: pencere içinde yalnızca ilk deneme puanlanır, seriyi de büyütmez
  const testTekrari = m.tur === 'test' && ayniPencere;
  const zatenTam = ayniPencere && (il.tm === 1 || testTekrari);

  const seriCarpani = tam ? Math.min(1 + SERI_ADIMI * p.seri, SERI_EN_FAZLA) : 1;
  const kazanilan = testTekrari ? 0 : Math.round(Math.max(0, etkin - oncekiEnIyi) * seriCarpani);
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

  const ozet = d.sonuclar.map(function (ok, i) {
    let v = verilen[i] === undefined ? '' : verilen[i];
    if (m.tur === 'test') v = sikYazisi_(m, v);
    return (ok ? '✓ ' : '✗ ') + (v || '(boş)') + (ok ? '' : ' → ' + d.dogruCevaplar[i]);
  }).join(' | ').slice(0, 5000);
  durum.kayitlar.push([
    new Date(simdi), yazi_(o.kullanici), yazi_(o.kisi.ad || ''), yazi_(etiket_(m)), yazi_(m.id), MOD_ADI[mod],
    d.dogru, d.toplam, yuzde, kazanilan, '×' + yuvarla_(modCarpani * seriCarpani), sure, p.toplam, yazi_(ozet)
  ]);

  yanit.kaydedildi = true;
  yanit.kazanilan = kazanilan;
  yanit.seriCarpani = seriCarpani;
  if (testTekrari) {
    yanit.bilgi = 'Testte puan, son ' + TEKRAR_PUAN_ARALIGI_SAAT + ' saatteki ilk denemeye verilir; bu deneme puansız. ' +
      'Daha sonra yeniden çözdüğünüzde yine puan alırsınız.';
  } else if (ayniPencere && kazanilan < Math.round(etkin * seriCarpani)) {
    yanit.bilgi = 'Bundan son ' + TEKRAR_PUAN_ARALIGI_SAAT + ' saatte zaten puan aldınız; ' +
      'yalnızca önceki en iyi sonucunuzu geçtiğiniz kısım puanlandı. Tekrar etmeye devam edin!';
  }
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
  } else if (m.tur === 'test') {
    const secilen = String(verilen[0] === undefined ? '' : verilen[0]).trim();
    const ok = secilen !== '' && Number(secilen) === m.dogruSik;
    dogruCevaplar = [sikYazisi_(m, m.dogruSik)];
    sonuclar.push(ok);
    enFazla = m.puan;
    if (ok) { dogru = 1; ham = m.puan * (ipuclari[0] ? IPUCU_CARPANI : 1); }
  } else if (mod === 'surukle' && m.tur === 'soru') {
    // Soru cevabı sürüklemede kelime kelime dizilir
    dogruCevaplar = kelimeler_(m.cevap);
    const n = dogruCevaplar.length || 1;
    dogruCevaplar.forEach(function (c, i) {
      const ok = esitCevap_(verilen[i], c);
      sonuclar.push(ok);
      if (ok) { dogru++; ham += m.puan / n; }
    });
    enFazla = m.puan;
  } else {
    // Soru (yazarak): tek cevap, alternatifler kabul edilir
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

/** Ortak alanlar: tarih, günün başlığı, bölüm başlığı, puan. */
function kayitAlanlari_(g, tur) {
  const gun = tarihCoz_(g.tarih);
  let puan = Number(String(g.puan).replace(',', '.'));
  if (!(puan > 0)) puan = VARSAYILAN_PUAN;
  return {
    gun: gun,
    tarih: gun ? gun.yazi : '',
    gunBasligi: tekSatir_(g.gunBasligi).slice(0, 300),
    bolum: tekSatir_(g.bolum || g.baslik).slice(0, 300) || VARSAYILAN_BOLUM[tur],
    puan: Math.min(yuvarla_(puan), 10000)
  };
}

function metinKaydet_(b) {
  oturum_(b, 'yonetici');
  const g = b.metin || {};
  const tur = TUR_ADI[g.tur] ? g.tur : 'bosluk';
  const a = kayitAlanlari_(g, tur);
  // Boş A hücresi üstteki satırın tarihini alırdı; yeni içerik her zaman bir tarih ya da set adıyla yazılır
  if (!a.tarih) return hata_('eksik', 'Tarih ya da set adı yazın.');
  const metin = String(g.metin || '').replace(/\r\n?/g, '\n');
  if (!metin.trim()) return hata_('eksik', tur === 'bosluk' ? 'Metin boş olamaz.' : 'Soru boş olamaz.');
  if (metin.length > 45000) return hata_('gecersiz', 'Metin çok uzun (en fazla 45.000 karakter).');

  let cevapHucresi, konumHucresi = '';
  if (tur === 'bosluk') {
    const k = konumDuzelt_(g.konumlar, metin);
    if (!k.length) return hata_('eksik', 'En az bir boşluk işaretleyin.');
    cevapHucresi = k.map(function (x) { return metin.slice(x[0], x[1]); }).join(' | ');
    konumHucresi = JSON.stringify(k);
  } else if (tur === 'test') {
    const t = testHucresi_(g.siklar, g.dogru);
    if (t.hata) return hata_('eksik', t.hata);
    cevapHucresi = t.hucre;
  } else {
    cevapHucresi = tekSatir_(g.cevap).slice(0, 5000);
    if (!cevapHucresi) return hata_('eksik', 'Cevap boş olamaz.');
  }

  const sh = sayfa_('metin');
  let id, eklenme = new Date(), satirNo = 0;
  if (g.id) {
    const mevcut = metinleriOku_().filter(function (x) { return x.id === String(g.id); })[0];
    if (!mevcut) return hata_('bulunamadi', 'Düzenlenen içerik E-Tabloda bulunamadı (silinmiş olabilir).');
    id = mevcut.id;
    satirNo = mevcut.satir;
    eklenme = sh.getRange(satirNo, METIN_SUTUN).getValue() || eklenme;
  } else {
    id = yeniKimlik_();
  }
  const satir = [
    yazi_(a.tarih), yazi_(a.gunBasligi), yazi_(a.bolum), yazi_(metin), yazi_(cevapHucresi), a.puan,
    TUR_ADI[tur], yazi_(konumHucresi), yazi_(id), eklenme
  ];
  if (satirNo) sh.getRange(satirNo, 1, 1, METIN_SUTUN).setValues([satir]);
  else sh.appendRow(satir);
  gunBasligiYay_(sh, a.gun ? a.gun.anahtar : '', a.gunBasligi);
  const kayitli = metinleriOku_().filter(function (x) { return x.id === id; })[0];
  return { ok: true, metin: kayitli };
}

function topluKaydet_(b) {
  oturum_(b, 'yonetici');
  const tur = b.tur === 'test' ? 'test' : 'soru';
  const a = kayitAlanlari_(b, tur);
  // Boş A hücresi üstteki satırın tarihini alırdı; yeni içerik her zaman bir tarih ya da set adıyla yazılır
  if (!a.tarih) return hata_('eksik', 'Tarih ya da set adı yazın.');
  const sorular = (Array.isArray(b.sorular) ? b.sorular : []).slice(0, 500).map(function (s) {
    const soru = String((s && s.soru) || '').trim().slice(0, 45000);
    if (tur === 'test') {
      const t = testHucresi_(s && s.siklar, s && s.dogru);
      return { soru: soru, cevap: t.hata ? '' : t.hucre };
    }
    return { soru: soru, cevap: tekSatir_(s && s.cevap).slice(0, 5000) };
  }).filter(function (s) { return s.soru && s.cevap; });
  if (!sorular.length) {
    return hata_('eksik', tur === 'test' ? 'Eklenecek test sorusu bulunamadı. Her sorunun en az iki şıkkı ve bir doğru şıkkı olmalı.'
      : 'Eklenecek soru bulunamadı. Her satıra "Soru = Cevap" yazın.');
  }
  const simdi = new Date();
  const satirlar = sorular.map(function (s) {
    return [yazi_(a.tarih), yazi_(a.gunBasligi), yazi_(a.bolum), yazi_(s.soru), yazi_(s.cevap), a.puan, TUR_ADI[tur], '', yazi_(yeniKimlik_()), simdi];
  });
  const sh = sayfa_('metin');
  sh.getRange(sh.getLastRow() + 1, 1, satirlar.length, METIN_SUTUN).setValues(satirlar);
  gunBasligiYay_(sh, a.gun ? a.gun.anahtar : '', a.gunBasligi);
  return { ok: true, eklenen: satirlar.length };
}

/** Günün başlığı değiştiyse aynı tarihli diğer satırlardaki başlığı da günceller. */
function gunBasligiYay_(sh, anahtar, baslik) {
  if (!baslik) return;
  const son = sh.getLastRow();
  if (son < 2) return;
  let gun = null;
  sh.getRange(2, 1, son - 1, 2).getValues().forEach(function (r, i) {
    const g = tarihCoz_(r[0]);
    if (g) gun = g;
    const eski = tekSatir_(r[1]);
    if ((gun ? gun.anahtar : '') === anahtar && eski && eski !== baslik) sh.getRange(i + 2, 2).setValue(yazi_(baslik));
  });
}

function metinSil_(b) {
  oturum_(b, 'yonetici');
  const m = metinleriOku_().filter(function (x) { return x.id === String(b.id || ''); })[0];
  if (!m) return hata_('bulunamadi', 'Metin bulunamadı (zaten silinmiş olabilir).');
  sayfa_('metin').deleteRow(m.satir);
  return { ok: true };
}

// ------------------------------------------------------------------ metinler

/**
 * "Metinler" sayfasını okur. Boş bırakılan tarih ve bölüm üst satırdan alınır;
 * günün başlığı o tarihli satırlardan ilk dolu olanıdır.
 */
function metinleriOku_() {
  const sh = sayfa_('metin');
  const son = sh.getLastRow();
  if (son < 2) return [];
  const gorulen = {}, liste = [], gunBasliklari = {};
  let gun = null, bolum = '', bolumGunu = null;
  sh.getRange(2, 1, son - 1, METIN_SUTUN).getValues().forEach(function (r, i) {
    const g = tarihCoz_(r[0]);
    if (g) gun = g;
    const anahtar = gun ? gun.anahtar : '';
    const gb = tekSatir_(hucre_(r[1]));
    if (gb && !gunBasliklari[anahtar]) gunBasliklari[anahtar] = gb;
    const bolumHam = tekSatir_(hucre_(r[2]));
    if (bolumHam) { bolum = bolumHam; bolumGunu = anahtar; }
    else if (bolumGunu !== anahtar) bolum = '';
    const m = metinCoz_(r, i + 2, { gun: gun, bolum: bolum, bolumHam: bolumHam });
    if (!m) return;
    if (gorulen[m.id]) {
      let k = 2;
      while (gorulen[m.id + '-' + k]) k++;
      m.id = m.id + '-' + k;
    }
    gorulen[m.id] = true;
    liste.push(m);
  });
  liste.forEach(function (m) { m.gunBasligi = gunBasliklari[m.gun] || ''; });
  return liste;
}

function metinCoz_(r, satir, bag) {
  const metin = hucre_(r[3]).replace(/\r\n?/g, '\n');
  if (!metin.trim()) return null;
  let puan = Number(String(r[5]).replace(',', '.'));
  if (!(puan > 0)) puan = VARSAYILAN_PUAN;
  const turHam = sade_(hucre_(r[6]));
  const id = hucre_(r[8]).trim() || ('s' + ozet_((bag.bolumHam || 'Başlıksız') + '\u0001' + metin));
  const eklenme = r[9] instanceof Date ? r[9].getTime() : (Date.parse(String(r[9] || '')) || 0);
  const parcalar = hucre_(r[4]).split('|').map(tekSatir_).filter(Boolean);

  // Önceki sürümdeki "Başlıklandırma" satırları soru-cevap olarak okunur (paragraf = soru, başlık = cevap)
  let tur = turHam.indexOf('soru') === 0 || turHam.indexOf('baslik') === 0 ? 'soru' : turHam.indexOf('bosluk') === 0 ? 'bosluk' :
    turHam.indexOf('test') === 0 || turHam.indexOf('coktan') === 0 ? 'test' : '';
  if (!tur && parcalar.length >= 2 && parcalar.some(function (x) { return x.charAt(0) === '*'; })) tur = 'test';
  let k = null;
  if (tur !== 'soru' && tur !== 'test' && parcalar.length) {
    k = konumlariBul_(metin, parcalar, hucre_(r[7]));
    if (!tur) tur = k.bulunamayan.length === 0 ? 'bosluk' : 'soru';
  }
  if (!tur) tur = 'soru';

  const m = {
    id: id, satir: satir, gun: bag.gun ? bag.gun.anahtar : '', gunYazi: bag.gun ? bag.gun.yazi : '', gunBasligi: '',
    bolum: bag.bolum || VARSAYILAN_BOLUM[tur], tur: tur, metin: metin, puan: yuvarla_(puan), eklenme: eklenme, uyarilar: []
  };
  if (tur === 'test') {
    const t = siklariCoz_(parcalar);
    m.siklar = t.siklar;
    m.dogruSik = t.dogru;
    m.cevap = t.dogru >= 0 ? t.siklar[t.dogru] : '';
    m.enFazla = m.puan;
    if (t.siklar.length < 2) m.uyarilar.push('Testte en az iki şık olmalı (E sütununda " | " ile ayırın); katılımcılara gösterilmez.');
    else if (t.dogru < 0) m.uyarilar.push('Doğru şık işaretli değil: doğru şıkkın başına * koyun (ör. *Ankara); katılımcılara gösterilmez.');
    if (t.cokYildiz) m.uyarilar.push('Birden fazla şık * ile işaretli; ilki doğru sayıldı.');
    if (t.fazla) m.uyarilar.push('En fazla ' + EN_FAZLA_SIK + ' şık gösterilir; fazlası atlandı.');
  } else if (tur === 'bosluk') {
    m.konumlar = k ? k.konumlar : [];
    m.cevaplar = m.konumlar.map(function (x) { return metin.slice(x[0], x[1]); });
    m.enFazla = yuvarla_(m.puan * m.konumlar.length);
    if (k && k.bulunamayan.length) m.uyarilar.push('Metinde bulunamayan boşluk: ' + k.bulunamayan.join(', '));
    if (!m.konumlar.length) m.uyarilar.push('Hiç boşluk yok; katılımcılara gösterilmez.');
  } else {
    m.kabul = parcalar;
    m.cevap = parcalar[0] || '';
    m.enFazla = m.puan;
    if (!m.cevap) m.uyarilar.push('Cevap (E sütunu) boş; katılımcılara gösterilmez.');
  }
  return m;
}

function kullanilabilirMi_(m) {
  if (m.tur === 'test') return m.siklar.length >= 2 && m.dogruSik >= 0;
  return m.tur === 'bosluk' ? m.konumlar.length > 0 : !!m.cevap;
}

/** "İstanbul", "*Ankara", "İzmir" → { siklar: ['İstanbul', 'Ankara', 'İzmir'], dogru: 1 } */
function siklariCoz_(parcalar) {
  const siklar = [];
  let dogru = -1, cokYildiz = false;
  parcalar.forEach(function (p) {
    let t = tekSatir_(p);
    const yildiz = t.charAt(0) === '*';
    if (yildiz) t = tekSatir_(t.slice(1));
    t = t.replace(/^[A-Ha-h]\s*[).:-]\s+/, ''); // "B) Ankara" gibi yazılmışsa harfi at
    if (!t) return;
    if (yildiz) { if (dogru < 0) dogru = siklar.length; else cokYildiz = true; }
    siklar.push(t);
  });
  return { siklar: siklar.slice(0, EN_FAZLA_SIK), dogru: dogru < EN_FAZLA_SIK ? dogru : -1, cokYildiz: cokYildiz, fazla: siklar.length > EN_FAZLA_SIK };
}

/** Yönetici ekranından gelen şıklar → E hücresi ("İstanbul | *Ankara | İzmir") ya da hata. */
function testHucresi_(ham, dogru) {
  const siklar = (Array.isArray(ham) ? ham : []).map(function (x) { return tekSatir_(x).slice(0, 1000); });
  const d = Math.floor(Number(dogru));
  if (siklar.filter(Boolean).length < 2) return { hata: 'En az iki şık yazın.' };
  if (siklar.length > EN_FAZLA_SIK) return { hata: 'En fazla ' + EN_FAZLA_SIK + ' şık olabilir.' };
  if (!(d >= 0 && d < siklar.length) || !siklar[d]) return { hata: 'Doğru şıkkı işaretleyin.' };
  if (siklar.some(function (x) { return x.indexOf('|') >= 0; })) return { hata: 'Şıklar "|" işareti içeremez.' };
  const dolu = [], yeniDogru = { i: -1 };
  siklar.forEach(function (x, i) {
    if (!x) return;
    if (i === d) yeniDogru.i = dolu.length;
    dolu.push(x.charAt(0) === '*' ? x.slice(1).trim() : x);
  });
  return { hucre: dolu.map(function (x, i) { return (i === yeniDogru.i ? '*' : '') + x; }).join(' | ') };
}

/** Test cevabını Kayıtlar'a yazmak için: 1 → "B) Ankara" */
function sikYazisi_(m, i) {
  const n = Number(i);
  if (String(i) === '' || !(n >= 0 && n < m.siklar.length)) return '';
  return SIK_HARFLERI.charAt(n) + ') ' + m.siklar[n];
}

function istemciIcin_(m) {
  const x = {
    id: m.id, gun: m.gun, gunYazi: m.gunYazi, gunBasligi: m.gunBasligi, bolum: m.bolum,
    tur: m.tur, metin: m.metin, puan: m.puan, enFazla: m.enFazla, eklenme: m.eklenme
  };
  if (m.tur === 'bosluk') { x.konumlar = m.konumlar; x.cevaplar = m.cevaplar; }
  else if (m.tur === 'test') { x.siklar = m.siklar; x.dogruSik = m.dogruSik; x.cevap = m.cevap; }
  else { x.cevap = m.cevap; x.kabul = m.kabul; }
  return x;
}

/** H sütunundaki konumlar geçerliyse onları, değilse E'deki parçaları metinde sırayla arar. */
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
  const sh = sayfaBul_(anahtar);
  if (anahtar === 'metin' && !METIN_DUZENI_DENETLENDI) {
    METIN_DUZENI_DENETLENDI = true;
    metinDuzeniniGuncelle_(sh);
  }
  return sh;
}

function sayfaBul_(anahtar) {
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
  // Metin sütunları düz metin olsun: E-Tablo "08.12.2026"yı ya da "0123"ü kendi biçimine çevirmesin
  (t.metinSutunlari || []).forEach(function (a1) { sh.getRange(a1).setNumberFormat('@'); });
}

/**
 * "Metinler" sayfası eski düzendeyse (A: Başlık, B: Metin, C: Boşluklar, D: Puan …) başa
 * "Tarih" ve "Günün Başlığı" sütunlarını ekler. Veriler kaybolmaz; eski başlıklar "Bölüm Başlığı" olur.
 */
function metinDuzeniniGuncelle_(sh) {
  if (sh.getLastRow() === 0) { basliklariYaz_(sh, TANIMLAR.metin); return; }
  if (!eskiDuzenMi_(sh)) {
    // Önceki sürümün başlık satırı ("… Başlıklandırma") yeni adlarla yazılır; veriye dokunulmaz
    const g1 = sade_(hucre_(sh.getRange(1, 7).getValue()));
    if (g1.indexOf('basliklandirma') >= 0) sh.getRange(1, 1, 1, METIN_SUTUN).setValues([TANIMLAR.metin.basliklar]);
    return;
  }
  let kilit = null;
  if (!KILIT_BENDE) { kilit = LockService.getScriptLock(); kilit.waitLock(25000); }
  try {
    if (!eskiDuzenMi_(sh)) return; // beklerken başka bir istek geçirmiş olabilir
    sh.insertColumnsBefore(1, 2);
    basliklariYaz_(sh, TANIMLAR.metin);
  } finally {
    if (kilit) kilit.releaseLock();
  }
}

function eskiDuzenMi_(sh) {
  const b = sh.getRange(1, 1, 1, 5).getValues()[0].map(function (x) { return sade_(hucre_(x)); });
  if (b[0].indexOf('tarih') === 0) return false;
  return b[0].indexOf('baslik') === 0 || b[0].indexOf('paragraf') === 0 || b[1].indexOf('metin') === 0 ||
    b[3].indexOf('puan') === 0 || b[4].indexOf('tur') === 0;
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

function tekSatir_(s) {
  return String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim();
}

function iki_(n) { return (n < 10 ? '0' : '') + n; }

/**
 * Tarih hücresini çözer: E-Tablo tarihi, "08.12.2026", "8/12/2026", "2026-12-08" olur.
 * Tarih olmayan bir yazı (ör. "1. Hafta") da gün adı olarak kullanılabilir. Boşsa null.
 * → { anahtar: '2026-12-08', yazi: '08.12.2026' }
 */
function tarihCoz_(v) {
  if (v === null || v === undefined || v === '') return null;
  let y, a, g;
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return null;
    const p = Utilities.formatDate(v, SAAT_DILIMI, 'yyyy-MM-dd').split('-');
    y = Number(p[0]); a = Number(p[1]); g = Number(p[2]);
  } else {
    const s = tekSatir_(v);
    if (!s) return null;
    let x = s.match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})(?!\d)/);
    if (x) { g = Number(x[1]); a = Number(x[2]); y = Number(x[3]); }
    else if ((x = s.match(/^(\d{4})[.\/-](\d{1,2})[.\/-](\d{1,2})(?!\d)/))) { y = Number(x[1]); a = Number(x[2]); g = Number(x[3]); }
    const gecerli = x && y >= 1900 && y <= 2200 && a >= 1 && a <= 12 && g >= 1 &&
      new Date(Date.UTC(y, a - 1, g)).getUTCDate() === g;
    if (!gecerli) return { anahtar: 'e' + ozet_(sade_(s)).slice(0, 10), yazi: s.slice(0, 80) };
  }
  return { anahtar: y + '-' + iki_(a) + '-' + iki_(g), yazi: iki_(g) + '.' + iki_(a) + '.' + y };
}

/** "1. Boşluk Doldurma" → "Boşluk Doldurma" */
function bolumAdi_(s) {
  s = tekSatir_(s);
  return s.replace(/^\d{1,3}\s*[.):-]\s*/, '') || s;
}

/** "Kayıtlar" sayfasında içeriği tanıtan kısa yazı: gün · bölüm · metnin başı */
function etiket_(m) {
  const metin = tekSatir_(m.metin);
  return [m.gunYazi, bolumAdi_(m.bolum), metin.length > 40 ? metin.slice(0, 39) + '…' : metin].filter(Boolean).join(' · ');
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
