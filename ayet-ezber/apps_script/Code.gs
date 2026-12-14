/**
 * AYET EZBER SİTESİ — Google Apps Script sunucu kodu
 * ------------------------------------------------------------------------------------
 * Blogger teması (ayet-ezber/blogger-tema.xml) bu betikle konuşur. Kurulum: ayet-ezber/KURULUM.md
 *
 * KURULUM DÜĞMESİ: E-Tabloyu yenileyince üst menüde "🧠 Ezber" çıkar → "Kurulumu yap".
 * Sayfalar yoksa oluşturulur; var olanlara ve içlerindeki yazılara dokunulmaz.
 *
 *  SİZİN DOLDURDUKLARINIZ (1. satır başlıktır, bilgiler 2. satırdan başlar)
 *  1. "Ayarlar"       A: Ayar | B: Değer
 *       - Üst Başlık: sitenin ana sayfasında en üstte büyük yazılır. Boşsa görünmez.
 *       - Alt Başlık: üst başlığın altında küçük yazı (isteğe bağlı).
 *  2. "İçerik"        A: Bölüm (1. kademe) | B: Ayet (2. kademe) | C: İçerik
 *                     D: Boşluklar (yönetici sitede seçer) | E: Konumlar (site yazar)
 *       - Bölüm (A): 1, 2, 3… ya da bir ad (ör. Fatiha). Boş bırakılırsa üst satırın bölümü geçerlidir.
 *       - Ayet (B): 1, 2, 3… Boşsa bölümdeki bir önceki ayetin bir fazlası sayılır.
 *       - İçerik (C): o ayetin metni. Boş satırlar sitede görünmez.
 *       - Boşluklar (D): "Boşlukları doldurun" çalışmasında gizlenecek kelimeler, " | " ile ayrılır.
 *         Yönetici sitede harf harf işaretler; buraya kendiniz de yazabilirsiniz (ör. "Rahmân | Allah").
 *         Boşsa site o ayette boşlukları kendisi seçer.
 *  3. "Kullanıcılar"  A: Kullanıcı adı | B: Şifre | C: Ad Soyad | D: Durum | E: Kayıt tarihi
 *       - Katılımcılar sitedeki "Hesap Oluştur" ile kendi hesabını açar; satır buraya eklenir.
 *         Şifreyi unutan olursa buradan bakabilirsiniz.
 *       - Durum (D): boş ya da Aktif = girer · Pasif = giremez · Onay Bekliyor = siz Aktif yapana dek giremez.
 *  4. "Yöneticiler"   A: Yönetici kullanıcı adı | B: Yönetici şifre | C: Ad Soyad
 *       - Yöneticiyi YALNIZCA siz bu sayfaya yazarak eklersiniz. Siteden yönetici hesabı açılamaz.
 *
 *  SİTENİN DOLDURDUKLARI (okuyabilirsiniz; elle değiştirmeyin)
 *  5. "Çalışmalar"  A: Tarih | B: Kullanıcı | C: Ad | D: Bölüm | E: Ayetler | F: Çalışma | G: Doğru | H: Toplam
 *                   I: Başarı % | J: Süre (sn) | K: Ayrıntı
 *  6. "İlerleme"    A: Kullanıcı | B: Ad | C: Çalışma sayısı | D: Çalışılan ayet | E: Ezberlenen ayet (son başarı %90+)
 *                   F: Son çalışma | G ve sonrası: ayet ayet ilerleme (otomatik)
 *
 * Puan ve sıralama yoktur. Şifreler açık yazılır (unutan olursa bakabilesiniz diye; E-Tabloyu kimseyle paylaşmayın).
 */

// ======================= AYARLAR (isterseniz değiştirin) =======================
const SURUM = '1.1.0';

// Betik E-Tablonun içinden (Uzantılar ▸ Apps Script) açıldıysa boş bırakın.
// Ayrı bir betikse E-Tablonun adresindeki /d/ ile /edit arasındaki kimliği yazın.
const E_TABLO_KIMLIGI = '';

const SAAT_DILIMI = 'Europe/Istanbul';

// Hesap açma
const KAYIT_ACIK = true;          // false: sitede "Hesap Oluştur" çalışmaz, hesapları yalnız siz eklersiniz
const YENI_HESAP_ONAYLI = true;   // false: yeni hesap "Onay Bekliyor" yazılır; Durum'u Aktif yapınca girebilir
const KAYIT_SAATLIK_SINIR = 60;   // Bir saatte en fazla bu kadar yeni hesap açılır (kötüye kullanıma karşı)
const SIFRE_EN_AZ = 4;            // Yeni hesaplarda şifre en az kaç karakter

// Ezber
const EZBER_ESIGI = 90;           // Bir ayetin son çalışmadaki başarısı bu yüzde ve üstündeyse "ezberlendi" sayılır

// Güvenlik
const OTURUM_GUN = 30;            // Giriş kaç gün hatırlansın
const HATALI_GIRIS_SINIRI = 8;    // Bu kadar hatalı denemeden sonra…
const HATALI_GIRIS_SURESI_DK = 15; // …bu kadar dakika giriş kapanır
// ==============================================================================

const TANIMLAR = {
  ayar: {
    ad: 'Ayarlar',
    takma: ['ayarlar', 'ayar', 'settings'],
    basliklar: ['Ayar', 'Değer', 'Açıklama']
  },
  icerik: {
    ad: 'İçerik', metinSutunlari: ['C:E'],
    takma: ['icerik', 'icerikler', 'ayetler', 'metinler'],
    basliklar: ['Bölüm (1. kademe)', 'Ayet (2. kademe)', 'İçerik', 'Boşluklar (yönetici seçer)', 'Konumlar (otomatik)']
  },
  kullanici: {
    ad: 'Kullanıcılar',
    takma: ['kullanicilar', 'kullanici', 'katilimcilar', 'katilimci', 'uyeler', 'ogrenciler', 'users'],
    basliklar: ['Kullanıcı Adı', 'Şifre', 'Ad Soyad', 'Durum (Aktif / Pasif / Onay Bekliyor)', 'Kayıt Tarihi']
  },
  yonetici: {
    ad: 'Yöneticiler',
    takma: ['yoneticiler', 'yonetici', 'adminler', 'admin', 'admins'],
    basliklar: ['Yönetici Kullanıcı Adı', 'Yönetici Şifre', 'Ad Soyad (isteğe bağlı)']
  },
  calisma: {
    ad: 'Çalışmalar',
    takma: ['calismalar', 'calisma', 'kayitlar', 'gecmis'],
    basliklar: ['Tarih', 'Kullanıcı', 'Ad', 'Bölüm', 'Ayetler', 'Çalışma', 'Doğru', 'Toplam', 'Başarı %', 'Süre (sn)', 'Ayrıntı']
  },
  ilerleme: {
    ad: 'İlerleme',
    takma: ['ilerleme', 'ilerlemeler'],
    basliklar: ['Kullanıcı', 'Ad', 'Çalışma Sayısı', 'Çalışılan Ayet', 'Ezberlenen Ayet (%' + EZBER_ESIGI + '+)', 'Son Çalışma', 'İlerleme (otomatik)']
  }
};
const SAYFA_SIRASI = ['ayar', 'icerik', 'kullanici', 'yonetici', 'calisma', 'ilerleme'];

const AYAR_SATIRLARI = [
  ['Üst Başlık', '', 'Ana sayfada en üstte büyük yazılır. Boşsa görünmez.'],
  ['Alt Başlık', '', 'Üst başlığın altında küçük yazı (isteğe bağlı).']
];

const CALISMA_ADI = { bosluk: 'Boşlukları doldurun', siralama: 'Kelime sıralaması', tamamlama: 'Cümleyi tamamlayın' };
const ILERLEME_SUTUN = 7;         // G: ilerleme JSON'u buradan başlar
const ILERLEME_PARCA = 45000;     // bir hücreye en çok bu kadar karakter (E-Tablo sınırı 50.000)
const ILERLEME_EN_COK_SUTUN = 20; // G..Z

let KILIT_BENDE = false;

// ------------------------------------------------------------------ E-Tablo menüsü (kurulum düğmesi)

/** E-Tablo açılınca üst menüye "🧠 Ezber" ekler. */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('🧠 Ezber')
    .addItem('Kurulumu yap (sayfaları oluştur)', 'kurulumMenusu')
    .addItem('İçeriği denetle', 'denetleMenusu')
    .addToUi();
}

function kurulumMenusu() {
  const adlar = kurulum();
  SpreadsheetApp.getUi().alert('✅ Kurulum tamam',
    'Sayfalar hazır: ' + adlar.join(', ') + '.\n\n' +
    '1) "Yöneticiler" sayfasına kendi kullanıcı adınızı ve şifrenizi yazın.\n' +
    '2) "İçerik" sayfasına bölüm, ayet ve içerikleri yazın.\n' +
    '3) "Ayarlar" sayfasında Üst Başlık\'ı doldurun.\n' +
    '4) Dağıt ▸ Dağıtımları yönet ▸ Düzenle ▸ Yeni sürüm ile yayınlayın.',
    SpreadsheetApp.getUi().ButtonSet.OK);
}

function denetleMenusu() {
  const ic = icerikOku_();
  const satirlar = ic.bolumler.map(function (b) {
    const isaretli = b.ayetler.filter(function (a) { return a.konumlar.length; }).length;
    return '• ' + b.ad + ': ' + b.ayetler.length + ' ayet (' + isaretli + ' ayette boşluk seçili)';
  });
  const mesaj = (satirlar.length ? satirlar.join('\n') : 'İçerik sayfasında henüz içerik yok.') +
    (ic.uyarilar.length ? '\n\n⚠️ Uyarılar:\n' + ic.uyarilar.slice(0, 20).join('\n') : '\n\nSorun bulunmadı.');
  SpreadsheetApp.getUi().alert('İçerik denetimi', mesaj, SpreadsheetApp.getUi().ButtonSet.OK);
}

// ------------------------------------------------------------------ giriş noktaları

/** Adresi tarayıcıda açınca: sayfaları hazırlar ve durumu gösterir. */
function doGet() {
  try {
    return json_({ ok: true, servis: 'ayet-ezber', surum: SURUM, sayfalar: kurulum() });
  } catch (err) {
    return json_(hata_('sunucu', hataMetni_(err)));
  }
}

/** Eksik sayfaları başlıklarıyla oluşturur (E-Tablo menüsündeki "Kurulumu yap" bunu çalıştırır). */
function kurulum() {
  const adlar = SAYFA_SIRASI.map(function (k) { return sayfa_(k).getName(); });
  ayarSatirlariniTamamla_();
  return adlar;
}

const SADECE_OKUMA = { giris: 1, baslangic: 1, calismalarim: 1, yonetimVeri: 1 };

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
    case 'calismaKaydet': return calismaKaydet_(b);
    case 'calismalarim': return calismalarim_(b);
    case 'yonetimVeri': return yonetimVeri_(b);
    case 'bosluklariKaydet': return bosluklariKaydet_(b);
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
 * Şifresi boş satırlar (kisiler_ onları atlar) ve İlerleme sayfasındaki adlar da alınmış sayılır:
 * silinmiş bir hesabın adını alan yeni kişi eski çalışmaları devralmasın.
 */
function kayitliAdVar_(sAd) {
  return ['kullanici', 'ilerleme'].some(function (k) {
    const sh = sayfa_(k);
    const son = sh.getLastRow();
    if (son < 2) return false;
    return sh.getRange(2, 1, son - 1, 1).getValues().some(function (r) { return sade_(hucre_(r[0]).trim()) === sAd; });
  });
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

// ------------------------------------------------------------------ içerik

/** "Ayarlar" sayfasındaki Üst Başlık ve Alt Başlık. */
function ayarlarOku_() {
  const sh = sayfa_('ayar');
  const son = sh.getLastRow();
  const d = {};
  if (son >= 2) {
    sh.getRange(2, 1, son - 1, 2).getValues().forEach(function (r) {
      const k = sade_(hucre_(r[0]));
      if (k && d[k] === undefined) d[k] = tekSatir_(hucre_(r[1])).slice(0, 300);
    });
  }
  return {
    ustBaslik: d['ust baslik'] || d['ust basligi'] || d['baslik'] || '',
    altBaslik: d['alt baslik'] || d['alt basligi'] || d['alt yazi'] || ''
  };
}

/** Ayarlar sayfasında Üst Başlık / Alt Başlık satırları yoksa ekler. */
function ayarSatirlariniTamamla_() {
  const sh = sayfa_('ayar');
  const son = sh.getLastRow();
  const var_ = {};
  if (son >= 2) sh.getRange(2, 1, son - 1, 1).getValues().forEach(function (r) { var_[sade_(hucre_(r[0]))] = true; });
  const eksik = AYAR_SATIRLARI.filter(function (s) { return !var_[sade_(s[0])]; });
  if (eksik.length) sh.getRange(Math.max(son, 1) + 1, 1, eksik.length, 3).setValues(eksik);
}

/**
 * "İçerik" sayfasını okur: bölümler sırayla, her bölümün ayetleri sırayla.
 * Döner: { bolumler: [{ ad, anahtar, ayetler: [{ no, metin, konumlar, satir }] }], uyarilar: [] }
 */
function icerikOku_() {
  const sh = sayfa_('icerik');
  const son = sh.getLastRow();
  const bolumler = [], dizin = {}, uyarilar = [];
  if (son < 2) return { bolumler: bolumler, uyarilar: uyarilar };
  let bolum = '';
  sh.getRange(2, 1, son - 1, 5).getValues().forEach(function (r, i) {
    const satir = i + 2;
    const a = tekSatir_(hucre_(r[0]));
    if (a) bolum = a.slice(0, 80);
    const metin = String(hucre_(r[2])).replace(/\r\n?/g, '\n').trim();
    if (!metin) return;
    if (!bolum) { uyarilar.push(satir + '. satır: bölüm (A) boş; atlandı.'); return; }
    const anahtar = sade_(bolum);
    let b = dizin[anahtar];
    if (!b) { b = dizin[anahtar] = { ad: bolum, anahtar: anahtar, ayetler: [], nolar: {} }; bolumler.push(b); }
    let no = tekSatir_(hucre_(r[1])).slice(0, 20);
    if (!no) {
      const onceki = b.ayetler.length ? b.ayetler[b.ayetler.length - 1].no : '0';
      no = /^\d+$/.test(onceki) ? String(Number(onceki) + 1) : String(b.ayetler.length + 1);
    }
    if (b.nolar[sade_(no)]) { uyarilar.push(satir + '. satır: ' + bolum + ' bölümünde ' + no + '. ayet iki kez yazılmış; ikincisi atlandı.'); return; }
    b.nolar[sade_(no)] = true;
    const parcalar = String(hucre_(r[3])).split('|').map(tekSatir_).filter(Boolean);
    let konumlar = [];
    if (parcalar.length) {
      const bul = konumlariBul_(metin, parcalar, hucre_(r[4]));
      konumlar = bul.konumlar;
      if (bul.bulunamayan.length) uyarilar.push(satir + '. satır: boşluk metinde bulunamadı: ' + bul.bulunamayan.join(', '));
    }
    b.ayetler.push({ no: no, metin: metin, konumlar: konumlar, satir: satir });
  });
  bolumler.forEach(function (b) { delete b.nolar; });
  return { bolumler: bolumler, uyarilar: uyarilar };
}

/** İstemciye gidecek sade biçim. */
function istemciIcerigi_(ic, yonetici) {
  return ic.bolumler.map(function (b) {
    return {
      ad: b.ad, anahtar: b.anahtar,
      ayetler: b.ayetler.map(function (a) {
        const x = { no: a.no, metin: a.metin, konumlar: a.konumlar };
        if (yonetici) x.satir = a.satir;
        return x;
      })
    };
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
  const ic = icerikOku_();
  let ilerleme = {};
  if (o.rol === 'katilimci') {
    const t = ilerlemeTablosu_();
    const i = ilerlemeSirasi_(t, o.kullanici);
    if (i >= 0) ilerleme = ilerlemeOku_(t.sh, i + 2);
  }
  return {
    kullanici: { kullanici: o.kullanici, ad: o.ad, rol: o.rol },
    ayarlar: Object.assign(ayarlarOku_(), { ezberEsigi: EZBER_ESIGI }),
    icerik: istemciIcerigi_(ic, o.rol === 'yonetici'),
    ilerleme: ilerleme,
    zaman: Date.now()
  };
}

/**
 * Bir çalışmanın sonucunu "Çalışmalar" sayfasına yazar, "İlerleme"yi günceller.
 * b: { bolum, ayetler: ['2','3'], tur, dogru, toplam, sure, ayetSonuclari: [{ a, d, t }], ayrinti }
 * Puan yoktur; sonuç sitede hesaplanır, burada yalnızca denetlenip kaydedilir.
 */
function calismaKaydet_(b) {
  const o = oturum_(b);
  const tur = String(b.tur || '');
  if (!CALISMA_ADI[tur]) return hata_('gecersiz', 'Bilinmeyen çalışma türü.');
  const ic = icerikOku_();
  const bolum = ic.bolumler.filter(function (x) { return x.anahtar === sade_(b.bolum); })[0];
  if (!bolum) return hata_('yok', 'Bu bölüm artık yok. Sayfayı yenileyin.');
  const nolar = {};
  bolum.ayetler.forEach(function (a) { nolar[sade_(a.no)] = a.no; });
  const ayetler = [];
  (Array.isArray(b.ayetler) ? b.ayetler : []).slice(0, 1000).forEach(function (x) {
    const no = nolar[sade_(x)];
    if (no !== undefined && ayetler.indexOf(no) < 0) ayetler.push(no);
  });
  if (!ayetler.length) return hata_('yok', 'Seçilen ayetler bulunamadı. Sayfayı yenileyin.');
  const toplam = tamSayi_(b.toplam, 0, 100000);
  const dogru = Math.min(tamSayi_(b.dogru, 0, 100000), toplam);
  if (!toplam) return hata_('gecersiz', 'Çalışmada değerlendirilecek bir şey yoktu.');
  const sure = tamSayi_(b.sure, 0, 86400);
  const yuzde = Math.round(dogru * 100 / toplam);

  if (o.rol === 'yonetici') return { ok: true, kaydedilmedi: true, yuzde: yuzde };

  // Ayet ayet sonuç (gelmezse herkes genel yüzdeyi alır)
  const ayetSonuc = {};
  (Array.isArray(b.ayetSonuclari) ? b.ayetSonuclari : []).slice(0, 1000).forEach(function (x) {
    const no = x && nolar[sade_(x.a)];
    if (no === undefined || ayetler.indexOf(no) < 0) return;
    const t = tamSayi_(x.t, 0, 100000), d = Math.min(tamSayi_(x.d, 0, 100000), t);
    if (t) ayetSonuc[no] = Math.round(d * 100 / t);
  });

  const simdi = new Date();
  sayfa_('calisma').appendRow([
    Utilities.formatDate(simdi, SAAT_DILIMI, 'dd.MM.yyyy HH:mm'),
    yazi_(o.kullanici), yazi_(o.ad), yazi_(bolum.ad), yazi_(araliklariYaz_(ayetler)), CALISMA_ADI[tur],
    dogru, toplam, yuzde, sure, yazi_(tekSatir_(b.ayrinti).slice(0, 1000))
  ]);

  const t = ilerlemeTablosu_();
  let i = ilerlemeSirasi_(t, o.kullanici);
  const satir = i >= 0 ? i + 2 : Math.max(t.sh.getLastRow(), 1) + 1;
  const il = i >= 0 ? ilerlemeOku_(t.sh, satir) : {};
  const sn = Math.floor(simdi.getTime() / 1000);
  ayetler.forEach(function (no) {
    const k = bolum.anahtar + '|' + sade_(no);
    const y = ayetSonuc[no] !== undefined ? ayetSonuc[no] : yuzde;
    const e = il[k] || [0, 0, 0, 0];
    il[k] = [e[0] + 1, y, Math.max(e[2], y), sn];
  });
  const onceki = i >= 0 ? t.sh.getRange(satir, 3, 1, 1).getValues()[0][0] : 0;
  ilerlemeYaz_(t.sh, satir, o, (Number(onceki) || 0) + 1, il, simdi);
  return { ok: true, yuzde: yuzde, ilerleme: il };
}

/** Katılımcının son çalışmaları. Yönetici herkesinkini görür (isterse b.kullanici ile süzer). */
function calismalarim_(b) {
  const o = oturum_(b);
  const sh = sayfa_('calisma');
  const son = sh.getLastRow();
  const liste = [];
  if (son >= 2) {
    const bas = Math.max(2, son - 4999);
    const aranan = o.rol === 'yonetici' ? sade_(b.kullanici || '') : sade_(o.kullanici);
    const r = sh.getRange(bas, 1, son - bas + 1, 11).getValues();
    for (let i = r.length - 1; i >= 0 && liste.length < 300; i--) {
      const x = r[i];
      if (aranan && sade_(hucre_(x[1])) !== aranan) continue;
      if (!hucre_(x[1])) continue;
      liste.push({
        tarih: hucre_tarihSaat_(x[0]), kullanici: hucre_(x[1]), ad: hucre_(x[2]), bolum: hucre_(x[3]),
        ayetler: hucre_(x[4]), calisma: hucre_(x[5]), dogru: Number(x[6]) || 0, toplam: Number(x[7]) || 0,
        yuzde: Number(x[8]) || 0, sure: Number(x[9]) || 0
      });
    }
  }
  return { ok: true, liste: liste };
}

// ------------------------------------------------------------------ yönetici işlemleri

function yonetimVeri_(b) {
  oturum_(b, 'yonetici');
  const ic = icerikOku_();
  const t = ilerlemeTablosu_();
  const kisiler = t.satirlar.map(function (r) {
    return {
      kullanici: hucre_(r[0]), ad: hucre_(r[1]), calisma: Number(r[2]) || 0, calisilan: Number(r[3]) || 0,
      ezber: Number(r[4]) || 0, son: hucre_tarihSaat_(r[5])
    };
  }).filter(function (k) { return k.kullanici; });
  return { ok: true, icerik: istemciIcerigi_(ic, true), uyarilar: ic.uyarilar, kisiler: kisiler };
}

/** Yönetici bir ayette boşluk olacak yerleri seçer: D'ye boşluklar, E'ye konumlar yazılır. Boş liste = otomatik. */
function bosluklariKaydet_(b) {
  oturum_(b, 'yonetici');
  const ic = icerikOku_();
  const bolum = ic.bolumler.filter(function (x) { return x.anahtar === sade_(b.bolum); })[0];
  const ayet = bolum && bolum.ayetler.filter(function (a) { return sade_(a.no) === sade_(b.ayet); })[0];
  if (!ayet) return hata_('yok', 'Bu ayet E-Tabloda bulunamadı. Sayfayı yenileyin.');
  if (String(b.metin || '').replace(/\r\n?/g, '\n').trim() !== ayet.metin) {
    return hata_('degisti', 'Bu ayetin metni E-Tabloda değişmiş. Sayfayı yenileyip yeniden işaretleyin.');
  }
  const konumlar = konumDuzelt_(b.konumlar, ayet.metin);
  const sh = sayfa_('icerik');
  if (!hucre_(sh.getRange(1, 4).getValue())) sh.getRange(1, 4, 1, 2).setValues([TANIMLAR.icerik.basliklar.slice(3, 5)]).setFontWeight('bold');
  const parcalar = konumlar.map(function (k) { return tekSatir_(ayet.metin.slice(k[0], k[1])); });
  sh.getRange(ayet.satir, 4, 1, 2).setValues([[
    parcalar.length ? yazi_(parcalar.join(' | ')) : '',
    konumlar.length ? yazi_(JSON.stringify(konumlar)) : ''
  ]]);
  return { ok: true, konumlar: konumlar };
}

// ------------------------------------------------------------------ boşluk konumları

/** Kayıtlı konumlar hâlâ doğruysa onları, değilse parçaları metinde sırayla arayarak konumları döndürür. */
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
  const liste = (Array.isArray(ham) ? ham : []).slice(0, 500).map(function (x) {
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

// ------------------------------------------------------------------ ilerleme

function ilerlemeTablosu_() {
  const sh = sayfa_('ilerleme');
  const son = sh.getLastRow();
  return { sh: sh, satirlar: son >= 2 ? sh.getRange(2, 1, son - 1, 6).getValues() : [] };
}

function ilerlemeSirasi_(t, kullanici) {
  const aranan = sade_(kullanici);
  for (let i = 0; i < t.satirlar.length; i++) if (sade_(hucre_(t.satirlar[i][0])) === aranan) return i;
  return -1;
}

/** G sütunundan başlayan (gerekirse birkaç hücreye bölünmüş) JSON: { "bölüm|ayet": [kez, son %, en iyi %, zaman] } */
function ilerlemeOku_(sh, satir) {
  const parca = sh.getRange(satir, ILERLEME_SUTUN, 1, ILERLEME_EN_COK_SUTUN).getValues()[0];
  let s = '';
  for (let i = 0; i < parca.length; i++) { const x = hucre_(parca[i]); if (!x) break; s += x; }
  try { const v = JSON.parse(s || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (err) { return {}; }
}

function ilerlemeYaz_(sh, satir, o, calismaSayisi, il, zaman) {
  const anahtarlar = Object.keys(il);
  const ezber = anahtarlar.filter(function (k) { return il[k][1] >= EZBER_ESIGI; }).length;
  let json = JSON.stringify(il);
  const parcalar = [];
  while (json.length && parcalar.length < ILERLEME_EN_COK_SUTUN) { parcalar.push(json.slice(0, ILERLEME_PARCA)); json = json.slice(ILERLEME_PARCA); }
  while (parcalar.length < ILERLEME_EN_COK_SUTUN) parcalar.push('');
  sh.getRange(satir, 1, 1, 6).setValues([[
    yazi_(o.kullanici), yazi_(o.ad), calismaSayisi, anahtarlar.length, ezber,
    Utilities.formatDate(zaman, SAAT_DILIMI, 'dd.MM.yyyy HH:mm')
  ]]);
  sh.getRange(satir, ILERLEME_SUTUN, 1, ILERLEME_EN_COK_SUTUN).setValues([parcalar.map(function (p) { return p ? yazi_(p) : ''; })]);
}

// ------------------------------------------------------------------ sayfalar

function tablo_() {
  const ss = E_TABLO_KIMLIGI ? SpreadsheetApp.openById(E_TABLO_KIMLIGI) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('E-Tablo bulunamadı. Betiği E-Tablodan (Uzantılar ▸ Apps Script) açın ya da E_TABLO_KIMLIGI yazın.');
  return ss;
}

/**
 * Sayfayı önce adıyla, sonra benzer adıyla ("Icerik", "Kullanicilar"…) bulur. İçerik sayfası ayrıca
 * başlığından da tanınır ("1. kademe | 2. kademe | içerik"). Hiçbiri yoksa başlıklarıyla oluşturur.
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
  if (anahtar === 'icerik') {
    for (let i = 0; i < hepsi.length; i++) if (icerikBasligiMi_(hepsi[i])) return hepsi[i];
    // Yeni E-Tablodaki boş "Sayfa1" içerik sayfası olur
    for (let i = 0; i < hepsi.length; i++) {
      const ad = sade_(hepsi[i].getName());
      if ((ad === 'sayfa1' || ad === 'sheet1') && hepsi[i].getLastRow() === 0) {
        hepsi[i].setName(t.ad);
        basliklariYaz_(hepsi[i], t);
        return hepsi[i];
      }
    }
  }
  sh = ss.insertSheet(t.ad);
  basliklariYaz_(sh, t);
  if (anahtar === 'ayar') sh.getRange(2, 1, AYAR_SATIRLARI.length, 3).setValues(AYAR_SATIRLARI);
  return sh;
}

/** A1'de "kademe" ya da "bölüm", B1 ya da C1'de "ayet"/"kademe"/"içerik" geçiyorsa içerik sayfasıdır. */
function icerikBasligiMi_(sh) {
  if (sh.getLastRow() === 0) return false;
  const b = sh.getRange(1, 1, 1, 3).getValues()[0].map(function (x) { return sade_(hucre_(x)); });
  return (b[0].indexOf('kademe') >= 0 || b[0].indexOf('bolum') >= 0) &&
    (b[2].indexOf('icerik') >= 0 || b[1].indexOf('ayet') >= 0 || b[1].indexOf('kademe') >= 0);
}

function basliklariYaz_(sh, t) {
  sh.getRange(1, 1, 1, t.basliklar.length).setValues([t.basliklar]).setFontWeight('bold');
  sh.setFrozenRows(1);
  // Metin sütunları düz metin olsun: E-Tablo yazıları kendi biçimine çevirmesin
  (t.metinSutunlari || []).forEach(function (a1) { sh.getRange(a1).setNumberFormat('@'); });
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

/** Tarih-saat hücresi: E-Tablo tarihe çevirdiyse saatini de yazar. */
function hucre_tarihSaat_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, SAAT_DILIMI, 'dd.MM.yyyy HH:mm');
  return hucre_(v);
}

/**
 * Hücreye yazılacak metnin başına kesme işareti koyar: E-Tablo onu formül, sayı ya da tarih
 * sanmaz ("=..." çalışmaz, "0123" olduğu gibi kalır). İşaret hücrede görünmez.
 */
function yazi_(s) {
  s = String(s === null || s === undefined ? '' : s);
  return s === '' ? '' : "'" + s;
}

function tekSatir_(s) {
  return String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim();
}

function tamSayi_(v, en, enCok) {
  const n = Math.floor(Number(v));
  if (!isFinite(n)) return en;
  return Math.max(en, Math.min(enCok, n));
}

/** ['1','2','3','5'] → "1–3, 5" (sayı olmayanlar olduğu gibi). */
function araliklariYaz_(nolar) {
  const parca = [];
  let bas = null, onceki = null;
  function kapat() { if (bas !== null) parca.push(bas === onceki ? String(bas) : bas + '–' + onceki); bas = onceki = null; }
  nolar.forEach(function (no) {
    if (!/^\d+$/.test(no)) { kapat(); parca.push(no); return; }
    const n = Number(no);
    if (bas !== null && n === onceki + 1) { onceki = n; return; }
    kapat();
    bas = onceki = n;
  });
  kapat();
  return parca.join(', ');
}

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
