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
 *       - Kutu Aralıkları (gün): 🔴 🟠 🟡 🟢 ayetlerin kaç günde bir tekrar edileceği. Varsayılan "1, 3, 7, 30".
 *       - Günlük Yeni Ayet: "Bugünün Tekrarı"na her gün en çok kaç yeni ayet gelsin. Varsayılan 3.
 *       - Günlük En Çok Tekrar: "Bugünün Tekrarı"nda en çok kaç tekrar ayeti olsun. Fazlası ertesi güne kalır. Varsayılan 30.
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
 *  6. "İlerleme"    A: Kullanıcı | B: Ad | C: Çalışma sayısı | D: Çalışılan ayet | E–H: 🔴 🟠 🟡 🟢 ayet sayısı
 *                   I: ⭐ ezberden yazılan | J: 🔥 seri (gün) | K: en uzun seri | L: Son çalışma
 *                   M ve sonrası: ayet ayet ilerleme (otomatik)
 *
 * SINAV (isteğe bağlı; yalnızca seçtiğiniz kişiler görür) — ayrıntı: KURULUM.md "Sınav"
 *  7. "Sınavlar"        A: Sınav adı | B: Google Form bağlantısı (…/viewform ya da forms.gle) | C: Durum (Açık / Kapalı)
 *                       D: Açıklama | E: Form bilgisi (site yazar) | F: Oluşturma
 *  8. "Sınav Soruları"  A: Sınav | B: Sıra | C: Tür (Boşluk / Soru) | D: Cevaplama (Seçerek / Yazarak) | E: Bölüm | F: Ayet
 *                       G: Soru | H: Metin | I: Kabul edilen cevaplar ( | ile) | J: Çeldiriciler | K: Boşluklar | L: Konumlar
 *  9. "Sınav Kişileri"  A: Kullanıcı adı | B: İsim | C: Soyad | D: Bölge | E: Takım | F ve sonrası: her sınava bir ☑ sütunu
 * 10. "Sınav Cevapları" site yazar: Tarih | Sınav | Kullanıcı | İsim | Soyad | Bölge | Takım | Doğru | Durum | … | Veri
 *   - Formun ilk 4 sorusu her zaman İsim, Soyad, Bölge, Takım'dır; 5. sorusu sınavın 1. sorusudur.
 *   - Sınavı yalnızca Durum "Açık" ve kendi satırında ☑ olan kişi görür; diğerlerine sınav bilgisi hiç gitmez.
 *
 * TEKRAR SİSTEMİ (Leitner kutuları): her katılımcının her ayeti bir kutudadır.
 *   ⚪ yeni · 🔴 1. kutu (her gün) · 🟠 2. kutu (3 günde bir) · 🟡 3. kutu (haftada bir) · 🟢 4. kutu (ayda bir)
 *   - İlk kez çalışılan ayet 🔴 olur. Tekrar günü gelmiş ayet %90+ yapılırsa bir üst kutuya çıkar.
 *   - %60–89: bir alt kutuya iner · %60 altı: 🔴'ye döner. Günü gelmeden yapılan çalışma ayeti yükseltmez.
 *   - "Cümleyi tamamlayın" (ezberden yazma) isteğe bağlıdır: %90+ yapılan ayet ⭐ alır; düşük sonuç kutuyu düşürmez.
 *     Ayet 🔴'ye düşerse ⭐ silinir.
 *
 * Puan ve sıralama yoktur. Şifreler açık yazılır (unutan olursa bakabilesiniz diye; E-Tabloyu kimseyle paylaşmayın).
 */

// ======================= AYARLAR (isterseniz değiştirin) =======================
const SURUM = '2.2.0';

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
const EZBER_ESIGI = 90;           // Bu yüzde ve üstü başarılı sayılır: tekrar günü gelmiş ayet bir üst kutuya çıkar
const ORTA_ESIK = 60;             // EZBER_ESIGI'nin altı ama bu ve üstü: bir alt kutu · bunun altı: 1. kutu (🔴)
// Aşağıdakilerin varsayılanı; E-Tablodaki "Ayarlar" sayfasından değiştirilir
const KUTU_ARALIK = [1, 3, 7, 30]; // 🔴 🟠 🟡 🟢 kaç günde bir tekrar
const GUNLUK_YENI = 3;            // Bugünün Tekrarı'na her gün en çok kaç yeni ayet
const GUNLUK_TEKRAR = 30;         // Bugünün Tekrarı'nda en çok kaç tekrar ayeti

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
    basliklar: ['Kullanıcı', 'Ad', 'Çalışma Sayısı', 'Çalışılan Ayet', '🔴 Kırmızı', '🟠 Turuncu', '🟡 Sarı', '🟢 Yeşil',
      '⭐ Ezberden Yazdı', '🔥 Seri (gün)', 'En Uzun Seri', 'Son Çalışma', 'İlerleme (otomatik)']
  },
  sinav: {
    ad: 'Sınavlar', metinSutunlari: ['A:B', 'D:E'],
    takma: ['sinavlar', 'sinav'],
    basliklar: ['Sınav Adı', 'Form Bağlantısı', 'Durum (Açık / Kapalı)', 'Açıklama (katılımcı görür)', 'Form Bilgisi (otomatik)', 'Oluşturma']
  },
  sinavSoru: {
    ad: 'Sınav Soruları', metinSutunlari: ['G:L'],
    takma: ['sinav sorulari', 'sinav soru'],
    basliklar: ['Sınav', 'Sıra', 'Tür (Boşluk / Soru)', 'Cevaplama (Seçerek / Yazarak)', 'Bölüm', 'Ayet', 'Soru (yönerge)',
      'Metin (boşsa ayetin metni)', 'Kabul Edilen Cevaplar ( | ile)', 'Çeldiriciler ( | ile, isteğe bağlı)', 'Boşluklar (yönetici seçer)', 'Konumlar (otomatik)']
  },
  sinavKisi: {
    ad: 'Sınav Kişileri', metinSutunlari: ['A:E'],
    takma: ['sinav kisileri', 'sinav kisi', 'sinav katilimcilari'],
    basliklar: ['Kullanıcı Adı', 'İsim', 'Soyad', 'Bölge', 'Takım']
  },
  sinavCevap: {
    ad: 'Sınav Cevapları',
    takma: ['sinav cevaplari', 'sinav cevap', 'sinav sonuclari'],
    basliklar: ['Tarih', 'Sınav', 'Kullanıcı', 'İsim', 'Soyad', 'Bölge', 'Takım', 'Doğru (öneri)', 'Durum', 'Durum Tarihi', 'Cevaplar', 'Veri (otomatik)']
  }
};
const SAYFA_SIRASI = ['ayar', 'icerik', 'kullanici', 'yonetici', 'calisma', 'ilerleme', 'sinav', 'sinavSoru', 'sinavKisi', 'sinavCevap'];

const AYAR_SATIRLARI = [
  ['Üst Başlık', '', 'Ana sayfada en üstte büyük yazılır. Boşsa görünmez.'],
  ['Alt Başlık', '', 'Üst başlığın altında küçük yazı (isteğe bağlı).'],
  ['Kutu Aralıkları (gün)', "'" + KUTU_ARALIK.join(', '), '🔴 🟠 🟡 🟢 ayetler kaç günde bir tekrar edilsin (dört sayı, virgülle). Örn. 1, 3, 7, 15'],
  ['Günlük Yeni Ayet', GUNLUK_YENI, 'Bugünün Tekrarı\'na her gün en çok kaç yeni ayet gelsin.'],
  ['Günlük En Çok Tekrar', GUNLUK_TEKRAR, 'Bugünün Tekrarı\'nda en çok kaç tekrar ayeti olsun. Fazlası ertesi güne kalır.']
];

const CALISMA_ADI = { bosluk: 'Boşlukları doldurun', siralama: 'Kelime sıralaması', tamamlama: 'Cümleyi tamamlayın' };
const ILERLEME_OZET = 12;         // A..L: özet sütunları
const ILERLEME_SUTUN = 13;        // M: ilerleme JSON'u buradan başlar
const ESKI_ILERLEME_SUTUN = 7;    // 1.x sürümünde JSON G'den başlıyordu (otomatik taşınır)
const ILERLEME_PARCA = 45000;     // bir hücreye en çok bu kadar karakter (E-Tablo sınırı 50.000)
const ILERLEME_EN_COK_SUTUN = 20; // M..AF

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
  ilerlemeTablosu_(); // 1.x düzenindeki İlerleme sayfası varsa yeni düzene taşınır
  return adlar;
}

const SADECE_OKUMA = { giris: 1, baslangic: 1, calismalarim: 1, yonetimVeri: 1, kisiVerisi: 1, sinavGetir: 1, sinavYonetim: 1 };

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
    case 'kisiVerisi': return kisiVerisi_(b);
    case 'bosluklariKaydet': return bosluklariKaydet_(b);
    case 'sinavGetir': return sinavGetir_(b);
    case 'sinavGonder': return sinavGonder_(b);
    case 'sinavYonetim': return sinavYonetim_(b);
    case 'sinavKaydet': return sinavKaydet_(b);
    case 'sinavFormOku': return sinavFormOku_(b);
    case 'sinavFormAlgila': return sinavFormAlgila_(b);
    case 'sinavSorulariYaz': return sinavSorulariYaz_(b);
    case 'sinavSoruKaydet': return sinavSoruKaydet_(b);
    case 'sinavSoruSil': return sinavSoruSil_(b);
    case 'sinavSoruTasi': return sinavSoruTasi_(b);
    case 'sinavKisiAyarla': return sinavKisiAyarla_(b);
    case 'sinavCevapIsle': return sinavCevapIsle_(b);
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
  function bul(onekler) {
    const k = Object.keys(d).filter(function (x) { return onekler.some(function (o) { return x.indexOf(o) === 0; }); })[0];
    return k ? d[k] : '';
  }
  return {
    ustBaslik: d['ust baslik'] || d['ust basligi'] || d['baslik'] || '',
    altBaslik: d['alt baslik'] || d['alt basligi'] || d['alt yazi'] || '',
    ezberEsigi: EZBER_ESIGI,
    ortaEsik: ORTA_ESIK,
    aralik: aralikOku_(bul(['kutu aralik', 'tekrar aralik'])),
    gunlukYeni: sayiAyar_(bul(['gunluk yeni']), GUNLUK_YENI, 0, 100),
    gunlukTekrar: sayiAyar_(bul(['gunluk en cok tekrar', 'gunluk tekrar']), GUNLUK_TEKRAR, 1, 1000)
  };
}

/** "1, 3, 7, 30" → [1, 3, 7, 30]. Dört sayı (1–365) değilse varsayılan. */
function aralikOku_(v) {
  const n = String(v === null || v === undefined ? '' : v).split(/[^0-9]+/).filter(Boolean).map(Number);
  if (n.length !== 4 || n.some(function (x) { return !(x >= 1 && x <= 365); })) return KUTU_ARALIK.slice();
  return n;
}

function sayiAyar_(v, varsayilan, en, enCok) {
  const s = String(v === null || v === undefined ? '' : v).trim();
  if (!s) return varsayilan;
  const n = Math.floor(Number(s.replace(',', '.')));
  return isFinite(n) ? Math.max(en, Math.min(enCok, n)) : varsayilan;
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
  const ay = ayarlarOku_();
  const tk = takvim_();
  const v = {
    kullanici: { kullanici: o.kullanici, ad: o.ad, rol: o.rol },
    ayarlar: ay,
    icerik: istemciIcerigi_(ic, o.rol === 'yonetici'),
    ilerleme: {},
    seri: seriGoster_(null, tk.bugun)
  };
  if (o.rol === 'katilimci') {
    Object.assign(v, kisiIlerlemesi_(o.kullanici, ay, tk));
    const sl = sinavListesi_(o.kullanici); // atanmamış kişiye "sinavlar" alanı hiç gitmez
    if (sl.length) v.sinavlar = sl;
  }
  return Object.assign(v, takvimBilgisi_(tk));
}

/** Kişinin ayet ayet ilerlemesi (kutularıyla) ve serisi. */
function kisiIlerlemesi_(kullanici, ay, tk) {
  const t = ilerlemeTablosu_();
  const i = ilerlemeSirasi_(t, kullanici);
  const ayr = ilerlemeAyir_(i >= 0 ? ilerlemeOku_(t.sh, i + 2) : {}, ay.aralik, tk);
  return { ilerleme: ayr.ayetler, seri: seriGoster_(ayr.seri, tk.bugun) };
}

/** Site "bugün"ü telefonun saatine göre değil, buradaki saat dilimine göre bilir. */
function takvimBilgisi_(tk) {
  return { bugun: tk.bugun, gunSaniye: tk.gunSn, zaman: tk.sn * 1000 };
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

  const simdi = simdi_();
  sayfa_('calisma').appendRow([
    Utilities.formatDate(simdi, SAAT_DILIMI, 'dd.MM.yyyy HH:mm'),
    yazi_(o.kullanici), yazi_(o.ad), yazi_(bolum.ad), yazi_(araliklariYaz_(ayetler)), CALISMA_ADI[tur],
    dogru, toplam, yuzde, sure, yazi_(tekSatir_(b.ayrinti).slice(0, 1000))
  ]);

  const ay = ayarlarOku_();
  const tk = takvim_(simdi);
  const t = ilerlemeTablosu_();
  let i = ilerlemeSirasi_(t, o.kullanici);
  const satir = i >= 0 ? i + 2 : Math.max(t.sh.getLastRow(), 1) + 1;
  const ayr = ilerlemeAyir_(i >= 0 ? ilerlemeOku_(t.sh, satir) : {}, ay.aralik, tk);
  const il = ayr.ayetler;
  const degisim = {};
  ayetler.forEach(function (no) {
    const k = bolum.anahtar + '|' + sade_(no);
    const y = ayetSonuc[no] !== undefined ? ayetSonuc[no] : yuzde;
    const once = il[k] || null;
    il[k] = kutuGuncelle_(once, y, tur, tk, ay.aralik);
    degisim[no] = { once: once ? once[4] : 0, sonra: il[k][4], yildiz: il[k][6], yildizOnce: once ? once[6] : 0, yuzde: y };
  });
  const seri = seriIlerlet_(ayr.seri, tk.bugun);
  const onceki = i >= 0 ? t.sh.getRange(satir, 3, 1, 1).getValues()[0][0] : 0;
  ilerlemeYaz_(t.sh, satir, o, (Number(onceki) || 0) + 1, il, seri, simdi, tk.bugun);
  return Object.assign({ ok: true, yuzde: yuzde, ilerleme: il, seri: seriGoster_(seri, tk.bugun), degisim: degisim }, takvimBilgisi_(tk));
}

/** Katılımcının son çalışmaları. Yönetici herkesinkini görür (isterse b.kullanici ile süzer). */
function calismalarim_(b) {
  const o = oturum_(b);
  return { ok: true, liste: calismaListesi_(o.rol === 'yonetici' ? sade_(b.kullanici || '') : sade_(o.kullanici)) };
}

/** "Çalışmalar" sayfasından en yeni 300 kayıt; aranan boşsa herkesinki. */
function calismaListesi_(aranan) {
  const sh = sayfa_('calisma');
  const son = sh.getLastRow();
  const liste = [];
  if (son >= 2) {
    const bas = Math.max(2, son - 4999);
    const r = sh.getRange(bas, 1, son - bas + 1, 11).getValues();
    for (let i = r.length - 1; i >= 0; i--) {
      const x = r[i];
      if (aranan && sade_(hucre_(x[1])) !== aranan) continue;
      if (!hucre_(x[1])) continue;
      liste.push({
        tarih: hucre_tarihSaat_(x[0]), kullanici: hucre_(x[1]), ad: hucre_(x[2]), bolum: hucre_(x[3]),
        ayetler: hucre_(x[4]), calisma: hucre_(x[5]), dogru: Number(x[6]) || 0, toplam: Number(x[7]) || 0,
        yuzde: Number(x[8]) || 0, sure: Number(x[9]) || 0,
        _t: x[0] instanceof Date ? x[0].getTime() : 0, _i: i
      });
    }
  }
  // en yeni en üstte (satırlar elle taşınmış olsa bile tarihe göre)
  liste.sort(function (a, b) { return (b._t - a._t) || (b._i - a._i); });
  return liste.slice(0, 300).map(function (o) { delete o._t; delete o._i; return o; });
}

// ------------------------------------------------------------------ yönetici işlemleri

function yonetimVeri_(b) {
  oturum_(b, 'yonetici');
  const ic = icerikOku_();
  const t = ilerlemeTablosu_();
  const kisiler = t.satirlar.map(function (r) {
    return {
      kullanici: hucre_(r[0]), ad: hucre_(r[1]), calisma: Number(r[2]) || 0, calisilan: Number(r[3]) || 0,
      kutular: [4, 5, 6, 7].map(function (c) { return Number(r[c]) || 0; }), yildiz: Number(r[8]) || 0,
      son: hucre_tarihSaat_(r[11])
    };
  }).filter(function (k) { return k.kullanici; });
  // Henüz hiç çalışmamış katılımcılar da listelenir (yönetici onların gözünden de bakabilsin)
  const var_ = {};
  kisiler.forEach(function (k) { var_[sade_(k.kullanici)] = true; });
  kisiler_('katilimci').forEach(function (k) {
    if (var_[sade_(k.kullanici)] || k.pasif || k.bekliyor) return;
    kisiler.push({ kullanici: k.kullanici, ad: k.ad || k.kullanici, calisma: 0, calisilan: 0, kutular: [0, 0, 0, 0], yildiz: 0, son: '' });
  });
  return { ok: true, icerik: istemciIcerigi_(ic, true), uyarilar: ic.uyarilar, kisiler: kisiler };
}

/**
 * "Kullanıcının gözüyle": yönetici bir katılımcının ekranını görür (ilerleme, seri, çalışmalar).
 * Yalnızca okur; yöneticinin o ekranda yaptığı denemeler kaydedilmez.
 */
function kisiVerisi_(b) {
  oturum_(b, 'yonetici');
  const kisi = kisiBul_('katilimci', b.kullanici);
  const t = ilerlemeTablosu_();
  const i = ilerlemeSirasi_(t, b.kullanici);
  if (!kisi && i < 0) return hata_('yok', 'Bu kişi bulunamadı.');
  const ay = ayarlarOku_(), tk = takvim_();
  const kullanici = kisi ? kisi.kullanici : hucre_(t.satirlar[i][0]);
  const ad = kisi ? (kisi.ad || kisi.kullanici) : (hucre_(t.satirlar[i][1]) || kullanici);
  const v = Object.assign({ ok: true, kisi: { kullanici: kullanici, ad: ad } }, kisiIlerlemesi_(kullanici, ay, tk),
    { liste: calismaListesi_(sade_(kullanici)) }, takvimBilgisi_(tk));
  const sl = sinavListesi_(kullanici); // yönetici, kişinin gördüğü sınavları aynen görür
  if (sl.length) v.sinavlar = sl;
  return v;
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

// ------------------------------------------------------------------ sınav
//
// Görünürlük kuralı: bir katılımcı bir sınavı YALNIZCA şu üçü birden doğruysa görür:
//   1) "Sınavlar" sayfasında Durum "Açık",  2) "Sınav Kişileri"nde o sınavın sütununda ☑,
//   3) sınavda en az bir soru var. Biri eksikse sunucu o kişiye sınavla ilgili HİÇBİR bilgi göndermez.
// Cevaplar sitede toplanır; yönetici onaylayınca Google Form doldurulmuş olarak açılır, Gönder'e yönetici basar.

const SINAV_DURUM = { bekliyor: 'Onay Bekliyor', gonderildi: 'Forma Gönderildi', geri: 'Geri Çevrildi' };
const SINAV_SABIT = ['İsim', 'Soyad', 'Bölge', 'Takım']; // formun ilk 4 sorusu ("Sınav Kişileri" B–E)
const SINAV_KISI_SUTUN = 6;          // "Sınav Kişileri": F'den itibaren her sınava bir ☑ sütunu
const SINAV_EN_COK_SORU = 200;
const SINAV_CEVAP_EN_UZUN = 3000;    // bir cevap en çok kaç karakter
const FORM_BAGLANTI_SINIRI = 7000;   // bundan uzun önceden doldurulmuş bağlantıda uyarı
const FORM_TURLERI = { 0: 'Kısa yanıt', 1: 'Paragraf', 2: 'Çoktan seçmeli', 3: 'Açılır liste', 4: 'Onay kutuları', 5: 'Doğrusal ölçek', 7: 'Tablo', 9: 'Tarih', 10: 'Saat', 13: 'Dosya' };

/** ☑, TRUE, evet, x, 1… işaretli sayılır. */
function evetMi_(v) {
  if (v === true) return true;
  if (v === false || v === null || v === undefined) return false;
  const s = sade_(hucre_(v));
  return ['true', 'dogru', 'evet', 'e', 'yes', 'y', 'x', '1', 'var', 'tik', 'tikli', 'secili', '✓', '✔', '☑', '✅'].indexOf(s) >= 0;
}

/** Durum "Açık" (ya da evet/aktif) değilse kapalıdır: boş hücre = kapalı. */
function acikMi_(v) {
  if (v === true) return true;
  const s = sade_(hucre_(v));
  return s.indexOf('acik') === 0 || ['evet', 'aktif', 'true', 'yes', 'open', '1'].indexOf(s) >= 0;
}

function cokSatir_(v) { return String(v === null || v === undefined ? '' : v).replace(/\r\n?/g, '\n').trim(); }
function satirsiz_(s) { return String(s || '').split(/\s*[\/\n]\s*/).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(); }
function bolumAdi_(ad) { return /^\d+$/.test(ad) ? ad + '. Bölüm' : ad; }
function ayetAdi_(no) {
  if (/^\d+$/.test(no)) return no + '. ayet';
  if (/^\d+\s*[-–~]\s*\d+$/.test(no)) return no.replace(/\s*[-–~]\s*/, '–') + '. ayetler';
  return no;
}

/**
 * Bölümde ayet: tek ayet ("4") ya da ardışık aralık ("17-18", "17–19"). Aralıkta metinler " / " ile (alt satır) birleşir.
 * Döner: { no, metin, aralik } ya da null.
 */
function ayetBul_(bolum, ayetNo) {
  if (!bolum || !tekSatir_(ayetNo)) return null;
  const tek = bolum.ayetler.filter(function (a) { return sade_(a.no) === sade_(ayetNo); })[0];
  if (tek) return { no: tek.no, metin: tek.metin, aralik: false };
  const m = String(ayetNo).match(/^\s*([^\s\-–~]+)\s*[-–~]\s*([^\s\-–~]+)\s*$/);
  if (!m) return null;
  const sira = bolum.ayetler.map(function (a) { return sade_(a.no); });
  const i = sira.indexOf(sade_(m[1])), j = sira.indexOf(sade_(m[2]));
  if (i < 0 || j <= i || j - i >= ALGILA_EN_COK_PENCERE) return null;
  const l = bolum.ayetler.slice(i, j + 1);
  return { no: l[0].no + '-' + l[l.length - 1].no, metin: l.map(function (a) { return a.metin; }).join(' / '), aralik: true };
}
function liste_(v, enCok) {
  return (Array.isArray(v) ? v : String(v === null || v === undefined ? '' : v).split('|'))
    .map(function (x) { return cokSatir_(x).replace(/\|/g, ' '); }).filter(Boolean).slice(0, enCok || 50);
}

/** "Sınavlar" sayfası: [{ ad, anahtar, baglanti, acik, aciklama, form, olusturma, satir }] */
function sinavlarOku_() {
  const sh = sayfaBul_('sinav');
  if (!sh) return [];
  const son = sh.getLastRow();
  if (son < 2) return [];
  const liste = [], var_ = {};
  sh.getRange(2, 1, son - 1, 6).getValues().forEach(function (r, i) {
    const ad = tekSatir_(hucre_(r[0])).slice(0, 80);
    const k = sade_(ad);
    if (!ad || var_[k]) return;
    var_[k] = true;
    let form = null;
    try { form = JSON.parse(hucre_(r[4]) || 'null'); } catch (err) { form = null; }
    liste.push({
      ad: ad, anahtar: k, baglanti: tekSatir_(hucre_(r[1])), acik: acikMi_(r[2]),
      aciklama: cokSatir_(hucre_(r[3])).slice(0, 2000), form: form && Array.isArray(form.alanlar) ? form : null,
      olusturma: hucre_tarihSaat_(r[5]), satir: i + 2
    });
  });
  return liste;
}

function sinavBul_(ad) {
  const k = sade_(ad);
  if (!k) return null;
  return sinavlarOku_().filter(function (s) { return s.anahtar === k; })[0] || null;
}

/**
 * "Sınav Kişileri": { sh, sutunlar: { sınav: sütun }, kisiler: { kullanıcı: { satir, kullanici, isim, soyad, bolge, takim, atama } } }
 * olustur false ise sayfa yoksa boş döner (okuma isteklerinde sayfa oluşturulmaz).
 */
function sinavKisileri_(olustur) {
  const sh = olustur ? sayfa_('sinavKisi') : sayfaBul_('sinavKisi');
  const s = { sh: sh, sutunlar: {}, kisiler: {} };
  if (!sh) return s;
  const son = sh.getLastRow();
  if (son < 1) return s;
  const genis = Math.max(sh.getLastColumn(), 5);
  const veri = sh.getRange(1, 1, son, genis).getValues();
  veri[0].forEach(function (b, c) {
    if (c < SINAV_KISI_SUTUN - 1) return;
    const k = sade_(tekSatir_(hucre_(b)));
    if (k && s.sutunlar[k] === undefined) s.sutunlar[k] = c + 1;
  });
  for (let i = 1; i < veri.length; i++) {
    const r = veri[i];
    const ku = tekSatir_(hucre_(r[0]));
    const k = sade_(ku);
    if (!k || s.kisiler[k]) continue;
    const atama = {};
    Object.keys(s.sutunlar).forEach(function (sa) { if (evetMi_(r[s.sutunlar[sa] - 1])) atama[sa] = true; });
    s.kisiler[k] = {
      satir: i + 1, kullanici: ku, isim: tekSatir_(hucre_(r[1])), soyad: tekSatir_(hucre_(r[2])),
      bolge: tekSatir_(hucre_(r[3])), takim: tekSatir_(hucre_(r[4])), atama: atama
    };
  }
  return s;
}

/** Sınavın ☑ sütunu; yoksa açılır (var olan kişilerin satırlarına boş ☐ konur). */
function sinavSutunu_(sk, sinav) {
  if (sk.sutunlar[sinav.anahtar] !== undefined) return sk.sutunlar[sinav.anahtar];
  const sh = sk.sh;
  let sutun = SINAV_KISI_SUTUN;
  Object.keys(sk.sutunlar).forEach(function (k) { sutun = Math.max(sutun, sk.sutunlar[k] + 1); });
  sutun = Math.max(sutun, sh.getLastColumn() + 1);
  sh.getRange(1, sutun).setValue(yazi_(sinav.ad)).setFontWeight('bold');
  const son = sh.getLastRow();
  if (son >= 2) sh.getRange(2, sutun, son - 1, 1).insertCheckboxes();
  sk.sutunlar[sinav.anahtar] = sutun;
  return sutun;
}

function sinavErisim_(kullanici, sinav) {
  if (!sinav || !sinav.acik) return false;
  const kisi = sinavKisileri_(false).kisiler[sade_(kullanici)];
  return !!(kisi && kisi.atama[sinav.anahtar]);
}

/** Bir sınavın soruları, Sıra'ya göre. sira: 1, 2, 3… (formda 5., 6., 7.… soru) */
function sinavSorulari_(sinavAnahtari, ic) {
  const sh = sayfaBul_('sinavSoru');
  if (!sh) return [];
  const son = sh.getLastRow();
  if (son < 2) return [];
  const liste = [];
  sh.getRange(2, 1, son - 1, 12).getValues().forEach(function (r, i) {
    if (sade_(tekSatir_(hucre_(r[0]))) !== sinavAnahtari) return;
    if (!ic) ic = icerikOku_();
    liste.push(soruCoz_(r, i + 2, ic));
  });
  liste.sort(function (a, b) { return (a.siraHam - b.siraHam) || (a.satir - b.satir); });
  liste.forEach(function (s, i) { s.sira = i + 1; });
  return liste;
}

function soruSayilari_() {
  const sh = sayfaBul_('sinavSoru');
  const say = {};
  if (!sh || sh.getLastRow() < 2) return say;
  sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().forEach(function (r) {
    const k = sade_(tekSatir_(hucre_(r[0])));
    if (k) say[k] = (say[k] || 0) + 1;
  });
  return say;
}

function soruCoz_(r, satir, ic) {
  const tur = sade_(hucre_(r[2])).indexOf('bos') === 0 ? 'bosluk' : 'soru';
  const bolumAd = tekSatir_(hucre_(r[4])), ayetNo = tekSatir_(hucre_(r[5]));
  const bolum = bolumAd ? ic.bolumler.filter(function (b) { return b.anahtar === sade_(bolumAd); })[0] || null : null;
  const ayet = ayetBul_(bolum, ayetNo);
  const siraHam = Number(String(hucre_(r[1])).replace(',', '.'));
  const s = {
    satir: satir, siraHam: isFinite(siraHam) && String(hucre_(r[1])).trim() !== '' ? siraHam : 1e9,
    tur: tur, bolum: bolum ? bolum.ad : bolumAd, bolumAnahtar: bolum ? bolum.anahtar : '', ayet: ayet ? ayet.no : ayetNo,
    soru: cokSatir_(hucre_(r[6])).slice(0, 2000), uyarilar: []
  };
  s.baslik = bolumAd ? bolumAdi_(s.bolum) + (s.ayet ? ' · ' + ayetAdi_(s.ayet) : '') : '';
  if (bolumAd && !ayet) s.uyarilar.push('Ayet "İçerik" sayfasında bulunamadı: ' + bolumAd + (ayetNo ? ' / ' + ayetNo : '') + '.');
  if (tur === 'bosluk') {
    s.cevaplama = sade_(hucre_(r[3])).indexOf('yaz') === 0 ? 'yazarak' : 'secerek';
    const ozel = cokSatir_(hucre_(r[7]));
    s.metin = ozel || (ayet ? ayet.metin : '');
    s.ozelMetin = !!ozel;
    s.celdirici = liste_(hucre_(r[9]), 30).map(satirsiz_);
    s.konumlar = [];
    const parcalar = String(hucre_(r[10])).split('|').map(tekSatir_).filter(Boolean);
    if (s.metin && parcalar.length) {
      const bul = konumlariBul_(s.metin, parcalar, hucre_(r[11]));
      s.konumlar = bul.konumlar;
      if (bul.bulunamayan.length) s.uyarilar.push('Boşluk metinde bulunamadı: ' + bul.bulunamayan.join(', ') + '.');
    }
    if (!s.metin) s.uyarilar.push('Metin yok: bir ayet seçin ya da "Metin" sütununa yazın.');
    else if (!s.konumlar.length) s.uyarilar.push('Boşluk seçilmedi.');
  } else {
    s.kabul = liste_(hucre_(r[8]), 20);
    s.ayetKabul = !s.kabul.length && !!ayet;
    if (s.ayetKabul) s.kabul = [ayet.metin];
    s.ozelSoru = !!s.soru;
    if (!s.soru && ayet) s.soru = bolumAdi_(bolum.ad) + ' ' + ayetAdi_(ayet.no) + 'i ezberden yazın.';
    if (!s.soru) s.uyarilar.push('Soru metni yok.');
    if (!s.kabul.length) s.uyarilar.push('Kabul edilen cevap yok (öneri yapılamaz).');
  }
  return s;
}

/** Katılımcıya gidecek soru: cevaplar YOK. Boşluk metni parçalara bölünür (null = boşluk). */
function istemciSorusu_(s) {
  const x = { sira: s.sira, tur: s.tur, baslik: s.baslik, soru: s.soru };
  if (s.tur === 'bosluk') {
    x.cevaplama = s.cevaplama;
    x.parcalar = [];
    let bas = 0;
    s.konumlar.forEach(function (k) {
      if (k[0] > bas) x.parcalar.push(s.metin.slice(bas, k[0]));
      x.parcalar.push(null);
      bas = k[1];
    });
    if (bas < s.metin.length) x.parcalar.push(s.metin.slice(bas));
    x.bosluk = s.konumlar.length;
    if (s.cevaplama === 'secerek') x.havuz = havuzYap_(s);
  }
  return x;
}

/** Seçerek boşluk: cevaplar + çeldiriciler, karışık. Çeldirici yazılmamışsa metnin diğer kelimelerinden. */
function havuzYap_(s) {
  const cevaplar = s.konumlar.map(function (k) { return satirsiz_(s.metin.slice(k[0], k[1])); });
  const yasak = {};
  cevaplar.forEach(function (c) { yasak[kelimeSade_(c)] = true; });
  let celdirici = s.celdirici.filter(function (c) { const k = kelimeSade_(c); if (!k || yasak[k]) return false; yasak[k] = true; return true; });
  if (!celdirici.length) {
    const adaylar = [];
    (s.metin.match(/[\p{L}\p{M}\p{N}]+/gu) || []).forEach(function (w) {
      const k = kelimeSade_(w);
      if (w.replace(/\p{M}/gu, '').length >= 3 && k && !yasak[k]) { yasak[k] = true; adaylar.push(w); }
    });
    celdirici = karistir_(adaylar).slice(0, Math.min(4, Math.max(2, Math.ceil(cevaplar.length / 2))));
  }
  return karistir_(cevaplar.concat(celdirici));
}

function karistir_(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}

/** Kişinin her sınav için en son cevap satırı: { sınav: { durum: 'bekliyor'|'gonderildi'|'geri', tarih } } */
function sonCevaplar_(kullanici) {
  const sh = sayfaBul_('sinavCevap');
  const s = {};
  if (!sh || sh.getLastRow() < 2) return s;
  const aranan = sade_(kullanici);
  sh.getRange(2, 1, sh.getLastRow() - 1, 9).getValues().forEach(function (r) {
    if (sade_(hucre_(r[2])) !== aranan) return;
    const k = sade_(tekSatir_(hucre_(r[1])));
    if (k) s[k] = { durum: durumKodu_(r[8]), tarih: hucre_tarihSaat_(r[0]) };
  });
  return s;
}

function durumKodu_(v) {
  const s = sade_(hucre_(v));
  if (s.indexOf('forma') === 0 || s.indexOf('gonderildi') === 0 || s.indexOf('tamam') === 0) return 'gonderildi';
  if (s.indexOf('geri') === 0 || s.indexOf('iade') === 0) return 'geri';
  return 'bekliyor';
}

/** Katılımcının göreceği sınavlar (soru yok). Atanmamışsa ya da sınav kapalıysa boş liste. */
function sinavListesi_(kullanici) {
  const kisi = sinavKisileri_(false).kisiler[sade_(kullanici)];
  if (!kisi || !Object.keys(kisi.atama).length) return [];
  const sinavlar = sinavlarOku_().filter(function (s) { return s.acik && kisi.atama[s.anahtar]; });
  if (!sinavlar.length) return [];
  const say = soruSayilari_();
  const son = sonCevaplar_(kullanici);
  return sinavlar.filter(function (s) { return say[s.anahtar] > 0; }).map(function (s) {
    const c = son[s.anahtar];
    return {
      ad: s.ad, aciklama: s.aciklama, soruSayisi: say[s.anahtar],
      durum: c && c.durum !== 'geri' ? c.durum : 'yeni', yeniden: !!(c && c.durum === 'geri'), tarih: c ? c.tarih : ''
    };
  });
}

/** Katılımcı: sınavı çözmek için açar. Yönetici: önizleme (atama gerekmez, gönderemez). */
function sinavGetir_(b) {
  const o = oturum_(b);
  const sinav = sinavBul_(b.sinav);
  const yok = hata_('yok', 'Bu sınav bulunamadı.');
  if (!sinav) return yok;
  if (o.rol !== 'yonetici') {
    if (!sinavErisim_(o.kullanici, sinav)) return yok;
    const c = sonCevaplar_(o.kullanici)[sinav.anahtar];
    if (c && c.durum !== 'geri') return { ok: true, durum: c.durum, tarih: c.tarih, sinav: { ad: sinav.ad, aciklama: sinav.aciklama } };
  }
  const sorular = sinavSorulari_(sinav.anahtar);
  if (!sorular.length && o.rol !== 'yonetici') return yok;
  return {
    ok: true, durum: 'yeni', onizleme: o.rol === 'yonetici',
    sinav: { ad: sinav.ad, aciklama: sinav.aciklama, sorular: sorular.map(istemciSorusu_) }
  };
}

/**
 * Katılımcı cevaplarını gönderir: b.cevaplar = [{ sira, bosluklar: ['..'] } | { sira, yazi: '..' }]
 * Bir sınav bir kez gönderilir; yönetici "Geri çevir" derse yeniden çözülebilir.
 */
function sinavGonder_(b) {
  const o = oturum_(b);
  if (o.rol === 'yonetici') return hata_('yetki', 'Önizlemede sınav gönderilmez.');
  const sinav = sinavBul_(b.sinav);
  if (!sinav || !sinavErisim_(o.kullanici, sinav)) return hata_('yok', 'Bu sınav bulunamadı.');
  const once = sonCevaplar_(o.kullanici)[sinav.anahtar];
  if (once && once.durum !== 'geri') return hata_('gonderildi', 'Bu sınavı zaten gönderdiniz.');
  const sorular = sinavSorulari_(sinav.anahtar);
  if (!sorular.length) return hata_('yok', 'Bu sınav bulunamadı.');
  const gelen = {};
  (Array.isArray(b.cevaplar) ? b.cevaplar : []).slice(0, 1000).forEach(function (c) { if (c && c.sira) gelen[Number(c.sira)] = c; });
  // Sınav çözülürken yönetici soruları değiştirdiyse cevaplar karışmasın
  const degisti = Number(b.soruSayisi) !== sorular.length || sorular.some(function (s) {
    const c = gelen[s.sira];
    return s.tur === 'bosluk' && c && Array.isArray(c.bosluklar) && c.bosluklar.length !== s.konumlar.length;
  });
  if (degisti) return hata_('degisti', 'Siz çözerken sınav değişti. Sayfayı yenileyin; yazdıklarınız saklı kalır.');

  const q = sorular.map(function (s) { return degerlendir_(s, gelen[s.sira]); });
  const id = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  const kisi = sinavKisileri_(false).kisiler[sade_(o.kullanici)] || {};
  const zaman = Utilities.formatDate(simdi_(), SAAT_DILIMI, 'dd.MM.yyyy HH:mm');
  const d = dogruSay_(q, {});
  sayfa_('sinavCevap').appendRow([
    zaman, yazi_(sinav.ad), yazi_(o.kullanici), yazi_(kisi.isim || ''), yazi_(kisi.soyad || ''), yazi_(kisi.bolge || ''), yazi_(kisi.takim || ''),
    yazi_(d.dogru + ' / ' + d.toplam), SINAV_DURUM.bekliyor, zaman,
    yazi_(okunurCevaplar_(q)), yazi_(JSON.stringify({ id: id, q: q, isaret: {} }))
  ]);
  return { ok: true, durum: 'bekliyor', tarih: zaman };
}

/** s: soru, c: gelen cevap → { s: sıra, t: tür, b: başlık, q: soru, c: cevap, d: doğru(lar), o: öneri } */
function degerlendir_(s, c) {
  if (s.tur === 'bosluk') {
    const dogrular = s.konumlar.map(function (k) { return satirsiz_(s.metin.slice(k[0], k[1])); });
    const yazilan = dogrular.map(function (x, i) {
      return tekSatir_(c && Array.isArray(c.bosluklar) ? c.bosluklar[i] : '').slice(0, 300);
    });
    return {
      s: s.sira, t: 'bosluk', b: s.baslik, q: s.soru, c: yazilan, d: dogrular,
      o: yazilan.map(function (y, i) { return y && kelimeSade_(y) === kelimeSade_(dogrular[i]) ? 1 : 0; })
    };
  }
  const yazi = cokSatir_(c && c.yazi).slice(0, SINAV_CEVAP_EN_UZUN);
  return { s: s.sira, t: 'soru', b: s.baslik, q: s.soru, c: yazi, d: s.kabul, o: soruOnerisi_(yazi, s.kabul) };
}

/** Serbest soru için yalnızca öneri: tam (✓), benzer (≈ %), yanlış (✗), boş. Kararı yönetici verir. */
function soruOnerisi_(yazi, kabul) {
  if (!kelimeSade_(yazi)) return { t: 'bos', y: 0 };
  let en = 0;
  for (let i = 0; i < kabul.length; i++) {
    if (kelimeSade_(yazi) === kelimeSade_(kabul[i])) return { t: 'tam', y: 100 };
    en = Math.max(en, benzerlik_(yazi, kabul[i]));
  }
  return { t: en >= 70 ? 'benzer' : 'yanlis', y: en };
}

/** Kelime kelime benzerlik (en uzun ortak dizi), yüzde. */
function benzerlik_(a, b) {
  const x = kelimeSade_(a).split(' ').filter(Boolean).slice(0, 400);
  const y = kelimeSade_(b).split(' ').filter(Boolean).slice(0, 400);
  if (!x.length || !y.length) return 0;
  let onceki = [];
  for (let j = 0; j <= y.length; j++) onceki.push(0);
  for (let i = 1; i <= x.length; i++) {
    const simdiki = [0];
    for (let j = 1; j <= y.length; j++) simdiki.push(x[i - 1] === y[j - 1] ? onceki[j - 1] + 1 : Math.max(onceki[j], simdiki[j - 1]));
    onceki = simdiki;
  }
  return Math.round(200 * onceki[y.length] / (x.length + y.length));
}

/** Yöneticinin işaretleri öneriyi geçersiz kılar. isaret: { '3': 1, '1.2': 0 } (soru / boşluk) */
function dogruSay_(q, isaret) {
  let dogru = 0, toplam = 0;
  q.forEach(function (x) {
    if (x.t === 'bosluk') {
      x.o.forEach(function (o, i) {
        const k = x.s + '.' + (i + 1);
        toplam++;
        if (isaret[k] !== undefined ? isaret[k] : o) dogru++;
      });
    } else {
      toplam++;
      if (isaret[String(x.s)] !== undefined ? isaret[String(x.s)] : x.o.t === 'tam') dogru++;
    }
  });
  return { dogru: dogru, toplam: toplam };
}

/** Forma yazılacak cevap: boşlukta "1. âlemlerin 2. mahsustur" (boş boşluk "___"), soruda yazılanın aynısı. */
function formCevabi_(x) {
  if (x.t === 'bosluk') return x.c.map(function (y, i) { return (i + 1) + '. ' + (y || '___'); }).join(' ');
  return x.c;
}

function okunurCevaplar_(q) {
  return q.map(function (x) { return x.s + ') ' + formCevabi_(x); }).join('\n').slice(0, 45000);
}

// ---------- form

/** Formun soru listesini okur: { id, baslik, alanlar: [{ e: entry, b: başlık, t: tür, s: seçenekler, z: zorunlu }], okundu } */
function formOku_(baglanti, tamMetin) {
  const adres = tekSatir_(baglanti);
  if (!/^https:\/\/(docs\.google\.com\/forms\/|forms\.gle\/)/i.test(adres)) {
    dur_('gecersiz', 'Form bağlantısı "https://docs.google.com/forms/…" ya da "https://forms.gle/…" ile başlamalı.');
  }
  if (/\/forms\/d\/(?!e\/)[^\/]+\/(edit|prefill)/i.test(adres)) {
    dur_('gecersiz', 'Bu, formun DÜZENLEME bağlantısı. Formda "Gönder" ▸ 🔗 ile alınan bağlantıyı (…/viewform ya da forms.gle/…) yazın.');
  }
  let html = '', kod = 0;
  try {
    const y = UrlFetchApp.fetch(adres, { muteHttpExceptions: true, followRedirects: true });
    kod = y.getResponseCode();
    html = y.getContentText();
  } catch (err) {
    html = '';
  }
  const linkId = (adres.match(/\/forms\/d\/e\/([A-Za-z0-9_-]+)/) || [])[1] || '';
  const okundu = Utilities.formatDate(simdi_(), SAAT_DILIMI, 'dd.MM.yyyy HH:mm');
  const m = html.match(/FB_PUBLIC_LOAD_DATA_\s*=\s*([\s\S]*?);\s*<\/script>/);
  if (m) {
    let d = null;
    try { d = JSON.parse(m[1]); } catch (err) { d = null; }
    const id = (html.match(/\/forms\/d\/e\/([A-Za-z0-9_-]{10,})\//) || [])[1] || linkId;
    if (d && Array.isArray(d[1]) && id) {
      const alanlar = [];
      let onceki = ''; // girişsiz başlık/açıklama öğeleri (ör. "Fatiha 1:2, 6" başlığı): sonraki soruya bağlanır
      (d[1][1] || []).forEach(function (q) {
        if (!Array.isArray(q)) return;
        if (!Array.isArray(q[4]) || !q[4].length || !Array.isArray(q[4][0])) {
          if (tamMetin) onceki += String(q[1] || '') + '\n' + String(q[2] || '') + '\n';
          return;
        }
        const g = q[4][0];
        const ilk = String(q[1] || '').split('\n').map(tekSatir_).filter(Boolean)[0] || '';
        const a = { e: String(g[0]), b: ilk.slice(0, 120) || '(başlıksız soru)', t: Number(q[3]) };
        if (Array.isArray(g[1]) && g[1].length) {
          a.s = g[1].map(function (x) { return Array.isArray(x) ? String(x[0] === null || x[0] === undefined ? '' : x[0]) : ''; }).filter(Boolean).slice(0, 100);
          if (!a.s.length) delete a.s;
        }
        if (g[2]) a.z = 1;
        if (q[4].length > 1) a.c = q[4].length;
        if (tamMetin) {
          a.m = (String(q[1] || '') + (q[2] ? '\n' + String(q[2]) : '')).slice(0, 8000);
          if (onceki.trim()) a.on = onceki.slice(0, 2000);
          onceki = '';
        }
        alanlar.push(a);
      });
      const baslik = tekSatir_(String(d[1][8] || d[3] || '')).slice(0, 150);
      return { id: id, baslik: baslik, alanlar: alanlar, okundu: okundu, kaynak: 'form' };
    }
  }
  // Yedek yol: "⋮ ▸ Önceden doldurulmuş bağlantı al" ile alınan bağlantıdaki entry.… numaraları (sırasıyla)
  const onceden = [];
  (adres.split('?')[1] || '').split('&').forEach(function (p) {
    const x = p.match(/^entry\.(\d+)=/);
    if (x && onceden.indexOf(x[1]) < 0) onceden.push(x[1]);
  });
  if (onceden.length && linkId) {
    return {
      id: linkId, baslik: '', okundu: okundu, kaynak: 'baglanti',
      alanlar: onceden.map(function (e, i) { return { e: e, b: (i < SINAV_SABIT.length ? SINAV_SABIT[i] : (i - SINAV_SABIT.length + 1) + '. sınav sorusu') + ' (bağlantıdan)', t: -1 }; })
    };
  }
  if (/accounts\.google\.com|ServiceLogin/i.test(html) || kod === 401 || kod === 403) {
    dur_('form_giris', 'Form açılırken Google hesabıyla giriş istiyor; site formu okuyamadı. Formun Ayarlar ▸ Yanıtlar bölümünde ' +
      '"Oturum açmayı gerektir / 1 yanıtla sınırla" kapalıysa okunur. Açık kalması gerekiyorsa formda ⋮ ▸ ' +
      '"Önceden doldurulmuş bağlantı al" ile her soruya bir şey yazıp aldığınız bağlantıyı buraya yapıştırın.');
  }
  dur_('form_okunamadi', 'Form okunamadı' + (kod ? ' (' + kod + ')' : '') + '. Bağlantının formun "Gönder" bağlantısı olduğundan ve formun yanıt kabul ettiğinden emin olun.');
}

/** Önceden doldurulmuş form bağlantısı: ilk 4 soru "Sınav Kişileri"nden, sonra cevaplar sırayla. */
function formBaglantisi_(form, q, kisi) {
  if (!form || !form.id || !form.alanlar) return { hata: 'Form henüz okunmadı: sınavın "Ayarlar" bölümünde "🔄 Formu oku"ya basın.' };
  const gereken = SINAV_SABIT.length + q.length;
  if (form.alanlar.length !== gereken) {
    return {
      hata: 'Formda ' + form.alanlar.length + ' soru var, ' + gereken + ' olmalı (' + SINAV_SABIT.length + ' sabit soru + ' + q.length +
        ' sınav sorusu). Formu ya da sınav sorularını düzeltip "🔄 Formu oku"ya basın.'
    };
  }
  const degerler = [kisi.isim, kisi.soyad, kisi.bolge, kisi.takim].map(function (x) { return x || ''; }).concat(q.map(formCevabi_));
  const uyarilar = [];
  SINAV_SABIT.forEach(function (ad, i) { if (!degerler[i]) uyarilar.push(ad + ' boş: "Sınav Kişileri" sayfasına yazın.'); });
  form.alanlar.forEach(function (a, i) {
    if (a.s && degerler[i] && a.s.indexOf(degerler[i]) < 0) {
      uyarilar.push('Formun ' + (i + 1) + '. sorusu ("' + a.b + '") yalnızca seçeneklerinden birini kabul eder; "' + kisalt_(degerler[i], 40) + '" seçeneklerde yok.');
    }
  });
  const parca = ['usp=pp_url'];
  form.alanlar.forEach(function (a, i) {
    if (degerler[i] !== '') parca.push('entry.' + a.e + '=' + encodeURIComponent(degerler[i]).replace(/%20/g, '+'));
  });
  const url = 'https://docs.google.com/forms/d/e/' + form.id + '/viewform?' + parca.join('&');
  if (url.length > FORM_BAGLANTI_SINIRI) {
    uyarilar.push('Bağlantı çok uzun (' + url.length + ' karakter); Google açamayabilir. Açılmazsa cevapları formda elle yapıştırın.');
  }
  return {
    url: url, uzunluk: url.length, uyarilar: uyarilar,
    alanlar: form.alanlar.map(function (a, i) { return { b: a.b, d: degerler[i] }; })
  };
}

// ---------- formdaki soruları algılama
//
// Formdaki her sınav sorusu (5. sorudan sonrası) "İçerik"teki ayetle karşılaştırılır:
//  • kaynak satırı: "Fatiha 1:2, 6" ya da "Bakara 2:3~5" (sonraki sorular da bu bölümden sayılır)
//  • satır başındaki numara ayettir: "2 Hamd, ( ) Rabbi…", iki ayet birlikte: "3-4 …"
//  • boşluk: içi boş parantez "(      )", "[   ]" ya da "_____"
// Formdaki kelimeler ayetin kelimeleriyle sırayla eşlenir; boşluğun yerine düşen kelimeler boşluğun cevabıdır.
// Formda olup ayette olmayan (ya da tersi) kelimeler "fark" olarak gösterilir.

const FORM_BOSLUK_RE_ = /\(\s*\)|\[\s*\]|_{3,}/g;
const FORM_KAYNAK_RE_ = /^(.*?)\s*(\d+)\s*:\s*(\d+(?:\s*[-–~,]\s*\d+)*)\s*[.;]?$/;
const ALGILA_EN_COK_PENCERE = 10; // bir soruda en çok kaç ardışık ayet
const ALGILA_ESIK = 0.5;          // formdaki kelimelerin en az yarısı ayette bulunmalı
const ALGILA_IYI = 0.85;

function sinavFormAlgila_(b) {
  oturum_(b, 'yonetici');
  const sinav = sinavBul_(b.sinav);
  if (!sinav) return hata_('yok', 'Bu sınav bulunamadı.');
  if (!sinav.baglanti) return hata_('eksik', 'Önce "Form ve ayarlar"da form bağlantısını yazıp kaydedin.');
  const form = formOku_(sinav.baglanti, true);
  if (form.kaynak !== 'form') {
    return hata_('form_metin', 'Bu bağlantıdan formun soruları okunamıyor (önceden doldurulmuş bağlantıda yalnızca soru numaraları var). ' +
      'Formun "Gönder" ▸ 🔗 bağlantısını yazın; form giriş istiyorsa formun Ayarlar ▸ Yanıtlar bölümünde "Oturum açmayı gerektir"i kapatın.');
  }
  const kayit = JSON.parse(JSON.stringify(form));
  kayit.alanlar.forEach(function (a) { delete a.m; delete a.on; });
  sayfa_('sinav').getRange(sinav.satir, 5).setValue(yazi_(JSON.stringify(kayit)));
  const sabit = SINAV_SABIT.length;
  if (form.alanlar.length <= sabit) {
    return hata_('eksik', 'Formda ' + form.alanlar.length + ' soru var. İlk ' + sabit + ' soru kişi bilgisi (' + SINAV_SABIT.join(', ') +
      '); sınav soruları ' + (sabit + 1) + '. sorudan başlamalı.');
  }
  const ic = icerikOku_();
  const durum = { kaynak: null }, bellek = {};
  const sorular = form.alanlar.slice(sabit).map(function (a, i) {
    const x = formSorusuAlgila_(a, ic, durum, bellek);
    x.no = sabit + i + 1;
    return x;
  });
  return {
    ok: true, sorular: sorular, mevcut: sinavSorulari_(sinav.anahtar, ic).length,
    form: { baslik: form.baslik, okundu: form.okundu, soruSayisi: form.alanlar.length, alanlar: kayit.alanlar }
  };
}

/** Bir form sorusunu çözer. durum.kaynak bir sonraki soruya taşınır. */
function formSorusuAlgila_(a, ic, durum, bellek) {
  const x = { formBaslik: a.b, tur: 'soru', durum: 'yok', uyarilar: [], farklar: [], cevaplar: [], oran: 0 };
  if (a.t > 1) x.uyarilar.push('Formdaki soru "Kısa yanıt" ya da "Paragraf" değil; cevap forma yazılamayabilir.');
  if (a.on) formMetniCoz_(a.on, durum); // sorudan önceki başlık yazısı (yalnızca kaynak satırı alınır)
  const c = formMetniCoz_(a.m || a.b, durum);
  const k = durum.kaynak;
  x.kaynak = k ? k.yazi : '';
  x.formMetin = c.metin.slice(0, 3000);
  const bolum = kaynakBolumu_(ic, k);
  if (k && !bolum) x.uyarilar.push('"' + k.yazi + '" için E-Tabloda bölüm bulunamadı; ayet bütün içerikte arandı.');
  const P = formParcalari_(c.metin);
  const F = P.filter(function (p) { return !p.b; });
  const boslukSayisi = P.length - F.length;

  // Boşluksuz: yalnızca kaynak → "ayeti ezberden yazın"; metin varsa yazılı soru
  if (!boslukSayisi || !F.length) {
    if (!F.length && !boslukSayisi) {
      const nolar = c.nolar.length ? c.nolar : (c.kaynakBurada && k ? k.ayetler : []);
      const p = bolum && nolar.length && ardisikMi_(nolar) ? ayetPenceresi_(bolum, nolar) : null;
      if (p) {
        const ay = ayetBul_(bolum, p.no);
        Object.assign(x, { tur: 'soru', bolum: bolum.ad, bolumAnahtar: bolum.anahtar, ayet: ay.no, baslik: bolumAdi_(bolum.ad) + ' · ' + ayetAdi_(ay.no),
          soru: '', onizleme: bolumAdi_(bolum.ad) + ' ' + ayetAdi_(ay.no) + 'i ezberden yazın.', kabul: [ay.metin], ayetKabul: true, durum: 'iyi', oran: 100 });
        return x;
      }
    }
    x.soru = c.metin || a.b;
    x.kabul = [];
    x.kaynak = '';
    x.durum = 'kontrol';
    x.uyarilar.push(boslukSayisi ? 'Boşlukların çevresinde kelime yok; yazılı soru olarak eklenir.' :
      'Boşluk "( )" yok: yazılı soru olarak eklenir. Kabul edilen cevapları ✏️ Düzenle ile yazın.');
    return x;
  }

  // Ayeti bul: önce kaynak + numara, olmazsa bölümde, olmazsa bütün içerikte
  let en = null;
  const dene = function (pencere) {
    const s = genislet_(F, pencereHizala_(F, pencere, bellek), bellek);
    if (!en || s.eslesen > en.eslesen || (s.eslesen === en.eslesen && s.uzunluk < en.uzunluk)) en = s;
  };
  if (bolum) {
    const nolar = c.nolar.length ? c.nolar : (k && k.ayetler.length === 1 ? k.ayetler : []);
    const p = nolar.length ? ayetPenceresi_(bolum, nolar) : null;
    if (p) dene({ b: bolum, i0: p.i0, i1: p.i1 });
    if (!en || en.oran < ALGILA_IYI) enYakinAyetler_(F, [bolum], 3, bellek).forEach(dene);
  }
  if (!en || en.oran < ALGILA_ESIK) enYakinAyetler_(F, ic.bolumler, 4, bellek).forEach(dene);
  if (!en || en.oran < ALGILA_ESIK) {
    x.soru = c.metin;
    x.kabul = [];
    x.kaynak = '';
    x.oran = en ? Math.round(en.oran * 100) : 0;
    x.uyarilar.push('Bu metin E-Tablodaki ayetlerde bulunamadı. Yazılı soru olarak eklenir; isterseniz ✏️ Düzenle ile boşluk sorusuna çevirin.');
    return x;
  }
  const z = bosluklariYerlestir_(P, en);
  const w = en.w;
  const ay = ayetBul_(w.b, w.i0 === w.i1 ? w.b.ayetler[w.i0].no : w.b.ayetler[w.i0].no + '-' + w.b.ayetler[w.i1].no);
  Object.assign(x, {
    tur: 'bosluk', bolum: w.b.ad, bolumAnahtar: w.b.anahtar, ayet: ay.no, baslik: bolumAdi_(w.b.ad) + ' · ' + ayetAdi_(ay.no),
    metin: en.metin, konumlar: z.konumlar, cevaplar: z.konumlar.map(function (q) { return satirsiz_(en.metin.slice(q[0], q[1])); }),
    farklar: z.farklar, oran: Math.round(en.oran * 100), bosluk: boslukSayisi
  });
  x.uyarilar = x.uyarilar.concat(z.uyarilar);
  if (bolum && w.b !== bolum) x.uyarilar.push('Ayet "' + x.kaynak + '" bölümünde değil, ' + bolumAdi_(w.b.ad) + ' bölümünde bulundu.');
  if (c.nolar.length && bolum === w.b) {
    const bekl = ayetPenceresi_(w.b, c.nolar);
    if (bekl && (bekl.i0 !== w.i0 || bekl.i1 !== w.i1)) x.uyarilar.push('Formdaki ayet numarası (' + c.nolar.join(', ') + ') ile bulunan ayet (' + ay.no + ') farklı.');
  }
  if (!z.konumlar.length) {
    x.tur = 'soru'; x.soru = c.metin; x.kabul = []; delete x.metin; delete x.konumlar;
    x.durum = 'kontrol';
    x.uyarilar.push('Boşlukların cevabı ayette bulunamadı; yazılı soru olarak eklenir.');
    return x;
  }
  x.durum = en.oran >= ALGILA_IYI && !x.uyarilar.length && !x.farklar.length && z.konumlar.length === boslukSayisi ? 'iyi' : 'kontrol';
  return x;
}

/** Metni satırlarına ayırır: kaynak satırlarını durum'a yazar, satır başı ayet numaralarını toplar. */
function formMetniCoz_(metin, durum) {
  const govde = [], nolar = [];
  let kaynakBurada = false;
  String(metin || '').replace(/\r\n?/g, '\n').replace(/[\u00a0\u2007\u202f\u3000]/g, ' ').split('\n').forEach(function (sat) {
    let t = sat.replace(/\s+/g, ' ').trim();
    if (!t) return;
    const k = t.length <= 80 && !new RegExp(FORM_BOSLUK_RE_.source).test(t) ? t.match(FORM_KAYNAK_RE_) : null;
    if (k) {
      durum.kaynak = { yazi: t, kitap: k[1].replace(/[\s,.;:–-]+$/, ''), bolum: k[2], ayetler: sayilar_(k[3]) };
      kaynakBurada = true;
      return;
    }
    // Aynı satırda kaynak ve metin: "Fatiha 1:2 Hamd, ( ) Rabbi…"
    const ks = t.match(/^((?:\d\.?\s*)?\p{L}+(?:\s+\p{L}+){0,2})\s+(\d+)\s*:\s*(\d+(?:\s*[-–~,]\s*\d+)*)\s+(\S.*)$/u);
    if (ks) {
      durum.kaynak = { yazi: ks[1] + ' ' + ks[2] + ':' + ks[3], kitap: ks[1], bolum: ks[2], ayetler: sayilar_(ks[3]) };
      kaynakBurada = true;
      t = ks[4];
    }
    const n = t.match(/^(\d{1,3})(?:\s*[-–~]\s*(\d{1,3}))?(?:\s+|[.)]\s*)(?=\S)/);
    if (n) {
      const a = Number(n[1]), z = n[2] ? Number(n[2]) : a;
      for (let i = a; i <= z && i - a < ALGILA_EN_COK_PENCERE; i++) nolar.push(i);
      govde.push(t.slice(n[0].length));
    } else govde.push(t);
  });
  return { metin: govde.join(' / '), nolar: nolar, kaynakBurada: kaynakBurada };
}

/** "4, 8, 14" → [4, 8, 14]; "17~19" → [17, 18, 19] */
function sayilar_(s) {
  const l = [];
  String(s).split(',').forEach(function (p) {
    const m = p.match(/(\d+)(?:\s*[-–~]\s*(\d+))?/);
    if (!m) return;
    const a = Number(m[1]), z = m[2] ? Number(m[2]) : a;
    for (let i = a; i <= z && i - a < 200; i++) l.push(i);
  });
  return l;
}

function ardisikMi_(nolar) {
  const l = nolar.slice().sort(function (a, b) { return a - b; });
  return l.every(function (n, i) { return i === 0 || n - l[i - 1] <= 1; }) && l[l.length - 1] - l[0] < ALGILA_EN_COK_PENCERE;
}

/** "Bakara 2" → İçerik'te "Bakara 2", "Bakara 2. Bölüm", "2" ya da "2. Bölüm" adlı bölüm. */
function kaynakBolumu_(ic, k) {
  if (!k) return null;
  const temiz = function (x) { return sade_(x).replace(/bolum/g, '').replace(/[^\p{L}\p{N}]/gu, ''); };
  const tam = temiz(k.kitap + ' ' + k.bolum), no = temiz(k.bolum);
  return ic.bolumler.filter(function (b) { return temiz(b.ad) === tam; })[0] ||
    ic.bolumler.filter(function (b) { return temiz(b.ad) === no; })[0] || null;
}

/** Ayet numaralarının kapsadığı ardışık pencere: { i0, i1, no } ya da null */
function ayetPenceresi_(bolum, nolar) {
  const l = nolar.slice().sort(function (a, b) { return a - b; });
  const sira = bolum.ayetler.map(function (a) { return sade_(a.no); });
  const i0 = sira.indexOf(String(l[0])), i1 = sira.indexOf(String(l[l.length - 1]));
  if (i0 < 0 || i1 < i0 || i1 - i0 >= ALGILA_EN_COK_PENCERE) return null;
  return { i0: i0, i1: i1, no: i0 === i1 ? bolum.ayetler[i0].no : bolum.ayetler[i0].no + '-' + bolum.ayetler[i1].no };
}

/** Kelimeler ve konumları: { k: sade, s, e: (noktalamasız çekirdek), y: görünen } */
function kelimeler_(metin) {
  const l = [], re = /\S+/g;
  let m;
  while ((m = re.exec(metin))) {
    const k = kelimeSade_(m[0]).replace(/\s+/g, '');
    if (!k) continue;
    const c = m[0].match(/[\p{L}\p{N}][\s\S]*[\p{L}\p{N}\p{M}]|[\p{L}\p{N}]/u);
    const s = m.index + (c ? c.index : 0);
    l.push({ k: k, s: s, e: s + (c ? c[0].length : m[0].length), y: c ? c[0] : m[0] });
  }
  return l;
}

/** Form metni: kelimeler ve boşluklar sırayla. Boşluğun w'si parantez içindeki genişlik. */
function formParcalari_(metin) {
  const l = [], re = new RegExp(FORM_BOSLUK_RE_.source, 'g');
  let bas = 0, m;
  const ekle = function (t) { kelimeler_(t).forEach(function (x) { l.push({ k: x.k, y: x.y }); }); };
  while ((m = re.exec(metin))) {
    ekle(metin.slice(bas, m.index));
    l.push({ b: true, w: Math.max(1, m[0].replace(/[()\[\]]/g, '').length) });
    bas = m.index + m[0].length;
  }
  ekle(metin.slice(bas));
  return l;
}

function ayetKelimeleri_(bolum, i, bellek) {
  const a = bolum.anahtar + '\u0001' + i;
  if (!bellek[a]) bellek[a] = kelimeler_(bolum.ayetler[i].metin);
  return bellek[a];
}

/** Pencere (ardışık ayetler) metni " / " ile birleşir; kelimeler o metindeki konumlarıyla. */
function pencereHizala_(F, w, bellek) {
  const parcalar = [], A = [];
  let kay = 0;
  for (let i = w.i0; i <= w.i1; i++) {
    const metin = w.b.ayetler[i].metin;
    ayetKelimeleri_(w.b, i, bellek).forEach(function (x) { A.push({ k: x.k, s: x.s + kay, e: x.e + kay, y: x.y, a: i }); });
    parcalar.push(metin);
    kay += metin.length + 3;
  }
  const h = hizala_(F, A);
  return { w: w, A: A, metin: parcalar.join(' / '), es: h.es, yakin: h.yakin, eslesen: h.eslesen, oran: F.length ? h.eslesen / F.length : 0, uzunluk: A.length };
}

/** Eşleşme kötüyse komşu ayetleri de katar (form birkaç ayeti birden içeriyorsa). */
function genislet_(F, s, bellek) {
  while (s.oran < 0.97 && s.w.i1 - s.w.i0 + 1 < ALGILA_EN_COK_PENCERE) {
    const adaylar = [];
    if (s.w.i1 + 1 < s.w.b.ayetler.length) adaylar.push({ b: s.w.b, i0: s.w.i0, i1: s.w.i1 + 1 });
    if (s.w.i0 > 0) adaylar.push({ b: s.w.b, i0: s.w.i0 - 1, i1: s.w.i1 });
    let iyi = null;
    adaylar.forEach(function (w) { const t = pencereHizala_(F, w, bellek); if (!iyi || t.eslesen > iyi.eslesen) iyi = t; });
    if (!iyi || iyi.eslesen < s.eslesen + 2) break;
    s = iyi;
  }
  return s;
}

/** Formdaki (3+ harfli) kelimelerden en çoğunu içeren ayetler: tek ayetlik pencereler. */
function enYakinAyetler_(F, bolumler, kac, bellek) {
  const aranan = {};
  F.forEach(function (x) { if (x.k.length >= 3) aranan[x.k] = true; });
  const puanlar = [];
  bolumler.forEach(function (b) {
    b.ayetler.forEach(function (a, i) {
      const gor = {};
      let p = 0;
      const anahtar = 's\u0001' + b.anahtar + '\u0001' + i;
      if (!bellek[anahtar]) bellek[anahtar] = kelimeSade_(a.metin).split(' ');
      bellek[anahtar].forEach(function (k) { if (aranan[k] && !gor[k]) { gor[k] = true; p++; } });
      if (p >= 2) puanlar.push({ p: p, w: { b: b, i0: i, i1: i } });
    });
  });
  return puanlar.sort(function (x, y) { return y.p - x.p; }).slice(0, kac).map(function (x) { return x.w; });
}

/** İki kelime: aynı (2), bir harf farklı (1, uzun kelimelerde), farklı (0). */
function kelimeEsit_(a, b) {
  if (a === b) return 2;
  if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1) return 0;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let j = 0;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1 ? 1 : 0;
}

/** En uzun ortak dizi (kelime kelime). es[i] = formdaki i. kelimenin ayetteki eşi (-1: yok). */
function hizala_(F, A) {
  const n = F.length, m = A.length, D = [];
  for (let i = 0; i <= n; i++) D.push(new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      const e = kelimeEsit_(F[i].k, A[j].k);
      let v = D[i + 1][j] > D[i][j + 1] ? D[i + 1][j] : D[i][j + 1];
      if (e && D[i + 1][j + 1] + e > v) v = D[i + 1][j + 1] + e;
      D[i][j] = v;
    }
  }
  const es = new Array(n).fill(-1), yakin = new Array(n).fill(false);
  let i = 0, j = 0, eslesen = 0;
  while (i < n && j < m) {
    const e = kelimeEsit_(F[i].k, A[j].k);
    if (e && D[i][j] === D[i + 1][j + 1] + e) { es[i] = j; yakin[i] = e === 1; eslesen++; i++; j++; }
    else if (D[i][j + 1] >= D[i + 1][j]) j++; // ayet kelimesi atlanır (boşluğun cevabı olabilir)
    else i++;
  }
  return { es: es, yakin: yakin, eslesen: eslesen };
}

/** Boşluk gruplarını ayetteki kelimelere yerleştirir; farkları çıkarır. */
function bosluklariYerlestir_(P, s) {
  const A = s.A, es = s.es, konumlar = [], uyarilar = [], farklar = [], kapali = {};
  let fi = 0, bno = 0;
  const ayetBasi = function (t) { let x = t; while (x > 0 && A[x - 1].a === A[t].a) x--; return x; };
  const ayetSonu = function (t) { let x = t; while (x + 1 < A.length && A[x + 1].a === A[t].a) x++; return x + 1; };
  const genislik = function (l) { return l.reduce(function (t, x) { return t + x.y.length; }, 0) + Math.max(0, l.length - 1); };
  for (let p = 0; p < P.length;) {
    if (!P[p].b) { fi++; p++; continue; }
    const grup = [];
    while (p < P.length && P[p].b) { grup.push(P[p]); p++; }
    const ilkNo = bno + 1;
    bno += grup.length;
    const ad = grup.length > 1 ? ilkNo + '–' + bno + '. boşluklar' : ilkNo + '. boşluk';
    let lo = null, hi = null, emin = true;
    if (fi > 0) {
      let q = fi - 1;
      if (es[q] < 0) emin = false;
      while (q >= 0 && es[q] < 0) q--;
      lo = q >= 0 ? es[q] + 1 : null;
    }
    if (fi < es.length) {
      let q = fi;
      if (es[q] < 0) emin = false;
      while (q < es.length && es[q] < 0) q++;
      hi = q < es.length ? es[q] : null;
    }
    let kenar = '';
    if (lo === null && hi === null) { uyarilar.push(ad + ': yeri bulunamadı.'); continue; }
    if (lo === null) { lo = ayetBasi(hi < A.length ? hi : A.length - 1); kenar = 'bas'; }
    if (hi === null) { hi = ayetSonu(Math.max(0, lo - 1)); kenar = 'son'; }
    let kelime = A.slice(lo, hi);
    if (!emin) uyarilar.push(ad + ': yanındaki kelime ayetle eşleşmedi; cevabı kontrol edin.');
    if (kenar && grup.length === 1 && kelime.length > 3) {
      // Metnin başındaki/sonundaki boşluk: parantezin genişliğine en yakın kelime sayısı
      const hedef = grup[0].w / 2;
      let iyi = 1, fark = Infinity;
      for (let n = 1; n <= kelime.length; n++) {
        const l = kenar === 'bas' ? kelime.slice(kelime.length - n) : kelime.slice(0, n);
        const d = Math.abs(genislik(l) - hedef);
        if (d < fark) { fark = d; iyi = n; }
      }
      kelime = kenar === 'bas' ? kelime.slice(kelime.length - iyi) : kelime.slice(0, iyi);
      uyarilar.push(ad + ': metnin ' + (kenar === 'bas' ? 'başında' : 'sonunda') + '; cevabı kontrol edin.');
    }
    if (!kelime.length) { uyarilar.push(ad + ': cevabı bulunamadı (boşluğun iki yanındaki kelimeler ayette yan yana).'); continue; }
    let gruplar;
    if (grup.length === 1) gruplar = [kelime];
    else if (kelime.length <= grup.length) {
      gruplar = kelime.map(function (x) { return [x]; });
      if (kelime.length < grup.length) uyarilar.push(ad + ': ' + grup.length + ' boşluk ama ' + kelime.length + ' kelime; fazla boşluk atlandı.');
    } else {
      gruplar = bol_(kelime, grup.map(function (g) { return g.w; }), genislik);
      uyarilar.push(ad + ': yan yana boşluklar; kelimeleri parantez genişliğine göre böldüm, kontrol edin.');
    }
    gruplar.forEach(function (l) {
      konumlar.push([l[0].s, l[l.length - 1].e]);
      l.forEach(function (x) { kapali[A.indexOf(x)] = true; });
    });
  }
  // Farklar: eşleşen kelimeler arasında formda fazla / ayette fazla kalanlar
  const ciftler = [];
  es.forEach(function (j, i) { if (j >= 0) ciftler.push([i, j]); });
  let fBas = 0, aBas = ciftler.length ? ciftler[0][1] : 0;
  const Fk = P.filter(function (x) { return !x.b; });
  const farkEkle = function (f0, f1, a0, a1, ayetDahil) {
    const fl = [], al = [];
    for (let i = f0; i < f1; i++) if (es[i] < 0) fl.push(Fk[i].y);
    if (ayetDahil) for (let t = a0; t < a1; t++) if (!kapali[t]) al.push(A[t].y);
    if (fl.length || al.length) farklar.push({ f: fl.join(' '), t: al.join(' ') });
  };
  ciftler.forEach(function (c, n) {
    farkEkle(fBas, c[0], aBas, c[1], n > 0);
    if (s.yakin[c[0]]) farklar.push({ f: Fk[c[0]].y, t: A[c[1]].y });
    fBas = c[0] + 1; aBas = c[1] + 1;
  });
  farkEkle(fBas, Fk.length, aBas, aBas, false);
  return { konumlar: konumlar, uyarilar: uyarilar, farklar: farklar.slice(0, 20) };
}

/** n kelimeyi k parçaya böler: parçaların uzunluk oranı parantez genişliklerine en yakın olacak biçimde. */
function bol_(kelime, genislikler, genislik) {
  const n = kelime.length, k = genislikler.length;
  const topW = genislikler.reduce(function (t, x) { return t + x; }, 0);
  const topU = genislik(kelime);
  const M = [];
  for (let i = 0; i <= k; i++) M.push(new Array(n + 1).fill(Infinity));
  const geri = [];
  for (let i = 0; i <= k; i++) geri.push(new Array(n + 1).fill(-1));
  M[0][0] = 0;
  for (let g = 1; g <= k; g++) {
    for (let e = g; e <= n - (k - g); e++) {
      for (let b = g - 1; b < e; b++) {
        if (M[g - 1][b] === Infinity) continue;
        const c = M[g - 1][b] + Math.abs(genislik(kelime.slice(b, e)) / topU - genislikler[g - 1] / topW);
        if (c < M[g][e]) { M[g][e] = c; geri[g][e] = b; }
      }
    }
  }
  const l = [];
  let e = n;
  for (let g = k; g >= 1; g--) { const b = geri[g][e]; l.unshift(kelime.slice(b, e)); e = b; }
  return l;
}

function kisalt_(s, n) { s = tekSatir_(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

// ---------- yönetici: sınav listesi ve ayrıntısı

function cevaplarOku_(sinavAnahtari) {
  const sh = sayfaBul_('sinavCevap');
  if (!sh || sh.getLastRow() < 2) return [];
  const liste = [];
  sh.getRange(2, 1, sh.getLastRow() - 1, 12).getValues().forEach(function (r, i) {
    const k = sade_(tekSatir_(hucre_(r[1])));
    if (!k || (sinavAnahtari && k !== sinavAnahtari)) return;
    liste.push({ satir: i + 2, r: r, sinav: k, durum: durumKodu_(r[8]), kullanici: hucre_(r[2]) });
  });
  return liste;
}

function cevapVerisi_(r) {
  let v = null;
  try { v = JSON.parse(hucre_(r[11]) || 'null'); } catch (err) { v = null; }
  if (!v || !Array.isArray(v.q)) return null;
  if (!v.isaret || typeof v.isaret !== 'object') v.isaret = {};
  return v;
}

/** Yönetici: sınavlar (b.sinav verilirse o sınavın soruları, kişileri ve cevapları da). */
function sinavYonetim_(b) {
  oturum_(b, 'yonetici');
  const sinavlar = sinavlarOku_();
  const sk = sinavKisileri_(false);
  const say = soruSayilari_();
  const cevaplar = cevaplarOku_('');
  const son = {}; // sınav|kullanıcı → en son satır
  cevaplar.forEach(function (c) { son[c.sinav + '|' + sade_(c.kullanici)] = c; });
  const v = {
    ok: true,
    sinavlar: sinavlar.map(function (s) {
      let kisi = 0, bekleyen = 0;
      Object.keys(sk.kisiler).forEach(function (k) { if (sk.kisiler[k].atama[s.anahtar]) kisi++; });
      Object.keys(son).forEach(function (k) { if (k.indexOf(s.anahtar + '|') === 0 && son[k].durum === 'bekliyor') bekleyen++; });
      return {
        ad: s.ad, baglanti: s.baglanti, acik: s.acik, aciklama: s.aciklama, form: s.form, olusturma: s.olusturma,
        soruSayisi: say[s.anahtar] || 0, kisiSayisi: kisi, bekleyen: bekleyen, sutun: sk.sutunlar[s.anahtar] !== undefined
      };
    })
  };
  if (b.sinav === undefined || b.sinav === null || b.sinav === '') return v;
  const sinav = sinavlar.filter(function (s) { return s.anahtar === sade_(b.sinav); })[0];
  if (!sinav) return hata_('yok', 'Bu sınav bulunamadı. E-Tablodaki "Sınavlar" sayfasına bakın.');
  v.sinav = v.sinavlar.filter(function (s) { return sade_(s.ad) === sinav.anahtar; })[0];
  v.sorular = sinavSorulari_(sinav.anahtar).map(function (s) {
    const x = Object.assign({}, s);
    delete x.siraHam;
    return x;
  });
  // Kişiler: "Kullanıcılar"daki hesaplar + "Sınav Kişileri"nde olup hesabı olmayanlar
  const hesaplar = kisiler_('katilimci');
  const adlar = {};
  const kisiler = [];
  hesaplar.forEach(function (h) {
    const k = sade_(h.kullanici);
    adlar[k] = h.ad || h.kullanici;
    if (h.pasif) return;
    kisiler.push(kisiSatiri_(sk.kisiler[k], h, sinav, son));
  });
  Object.keys(sk.kisiler).forEach(function (k) {
    if (hesaplar.some(function (h) { return sade_(h.kullanici) === k; })) return;
    kisiler.push(kisiSatiri_(sk.kisiler[k], null, sinav, son));
  });
  v.kisiler = kisiler;
  v.cevaplar = cevaplar.filter(function (c) { return c.sinav === sinav.anahtar; }).reverse().map(function (c) {
    const r = c.r, veri = cevapVerisi_(r);
    const kayitli = sk.kisiler[sade_(c.kullanici)];
    const kisi = kayitli || { isim: hucre_(r[3]), soyad: hucre_(r[4]), bolge: hucre_(r[5]), takim: hucre_(r[6]) };
    const x = {
      id: veri ? veri.id : '', satir: c.satir, tarih: hucre_tarihSaat_(r[0]), kullanici: hucre_(r[2]),
      ad: adlar[sade_(c.kullanici)] || hucre_(r[2]), isim: kisi.isim, soyad: kisi.soyad, bolge: kisi.bolge, takim: kisi.takim,
      durum: c.durum, durumTarihi: hucre_tarihSaat_(r[9]), enSon: son[c.sinav + '|' + sade_(c.kullanici)] === c
    };
    if (!veri) { x.hata = 'Bu satırın "Veri" sütunu okunamadı.'; return x; }
    x.sorular = veri.q;
    x.isaret = veri.isaret;
    const d = dogruSay_(veri.q, veri.isaret);
    x.dogru = d.dogru;
    x.toplam = d.toplam;
    x.form = formBaglantisi_(sinav.form, veri.q, kisi);
    return x;
  });
  return v;
}

function kisiSatiri_(sk, hesap, sinav, son) {
  const k = sade_(hesap ? hesap.kullanici : sk.kullanici);
  const c = son[sinav.anahtar + '|' + k];
  return {
    kullanici: hesap ? hesap.kullanici : sk.kullanici, ad: hesap ? (hesap.ad || hesap.kullanici) : '',
    hesap: !!hesap, bekliyor: !!(hesap && hesap.bekliyor), kayit: !!sk,
    isim: sk ? sk.isim : '', soyad: sk ? sk.soyad : '', bolge: sk ? sk.bolge : '', takim: sk ? sk.takim : '',
    atanmis: !!(sk && sk.atama[sinav.anahtar]), durum: c ? c.durum : ''
  };
}

/** Yönetici: sınav oluşturur ya da değiştirir (ad, form bağlantısı, açık/kapalı, açıklama). */
function sinavKaydet_(b) {
  oturum_(b, 'yonetici');
  const ad = tekSatir_(b.ad).slice(0, 80);
  if (!ad) return hata_('eksik', 'Sınav adı gerekli.');
  if (/^[=+\-@]/.test(ad)) return hata_('gecersiz', 'Sınav adı bir harf ya da rakamla başlamalı.');
  const ayrik = ['kullanici adi', 'isim', 'soyad', 'soyisim', 'bolge', 'takim', 'ad', 'ad soyad'];
  if (ayrik.indexOf(sade_(ad)) >= 0) return hata_('gecersiz', 'Bu ad "Sınav Kişileri" sütun adlarıyla karışır; başka bir ad yazın.');
  const sinavlar = sinavlarOku_();
  const eski = b.eskiAd ? sinavlar.filter(function (s) { return s.anahtar === sade_(b.eskiAd); })[0] : null;
  if (b.eskiAd && !eski) return hata_('yok', 'Bu sınav bulunamadı. Sayfayı yenileyin.');
  if (sinavlar.some(function (s) { return s.anahtar === sade_(ad) && s !== eski; })) return hata_('alinmis', 'Bu adla bir sınav zaten var.');
  const baglanti = tekSatir_(b.baglanti).slice(0, 2000);
  const aciklama = cokSatir_(b.aciklama).slice(0, 2000);
  let form = eski && eski.baglanti === baglanti ? eski.form : null;
  let formHata = '';
  if (baglanti && (!form || b.formuOku)) {
    try { form = formOku_(baglanti); } catch (err) {
      if (!err || !err.ezber) throw err;
      formHata = err.ezber.mesaj;
      form = null;
    }
  }
  const sh = sayfa_('sinav');
  const satir = eski ? eski.satir : Math.max(sh.getLastRow(), 1) + 1;
  sh.getRange(satir, 1, 1, 5).setValues([[yazi_(ad), yazi_(baglanti), b.acik ? 'Açık' : 'Kapalı', yazi_(aciklama), form ? yazi_(JSON.stringify(form)) : '']]);
  if (!eski) sh.getRange(satir, 6).setValue(Utilities.formatDate(simdi_(), SAAT_DILIMI, 'dd.MM.yyyy HH:mm'));
  // Ad değiştiyse diğer sayfalardaki adı da değişir
  if (eski && eski.ad !== ad) {
    [['sinavSoru', 1], ['sinavCevap', 2]].forEach(function (x) {
      const s2 = sayfaBul_(x[0]);
      if (!s2 || s2.getLastRow() < 2) return;
      const r = s2.getRange(2, x[1], s2.getLastRow() - 1, 1);
      const v = r.getValues();
      let degisti = false;
      v.forEach(function (h) { if (sade_(tekSatir_(hucre_(h[0]))) === eski.anahtar) { h[0] = yazi_(ad); degisti = true; } });
      if (degisti) r.setValues(v);
    });
  }
  const sk = sinavKisileri_(true);
  const yeni = { ad: ad, anahtar: sade_(ad) };
  if (eski && sk.sutunlar[eski.anahtar] !== undefined) {
    const sutun = sk.sutunlar[eski.anahtar];
    if (eski.ad !== ad) sk.sh.getRange(1, sutun).setValue(yazi_(ad));
  } else sinavSutunu_(sk, yeni);
  return { ok: true, ad: ad, form: form, formHata: formHata };
}

/** Yönetici: formu yeniden okur (soru eklendi, sıra değişti…). */
function sinavFormOku_(b) {
  oturum_(b, 'yonetici');
  const sinav = sinavBul_(b.sinav);
  if (!sinav) return hata_('yok', 'Bu sınav bulunamadı.');
  if (!sinav.baglanti) return hata_('eksik', 'Önce form bağlantısını yazıp kaydedin.');
  const form = formOku_(sinav.baglanti);
  sayfa_('sinav').getRange(sinav.satir, 5).setValue(yazi_(JSON.stringify(form)));
  return { ok: true, form: form };
}

/**
 * Yönetici: soru ekler/değiştirir. b: { sinav, satir (değiştirmede), tur, cevaplama, bolum, ayet,
 *   soru, metin, metinKontrol, kabul: [], celdirici: [], konumlar: [[s,e]] }
 */
function sinavSoruKaydet_(b) {
  oturum_(b, 'yonetici');
  const sinav = sinavBul_(b.sinav);
  if (!sinav) return hata_('yok', 'Bu sınav bulunamadı.');
  const ic = icerikOku_();
  const sorular = sinavSorulari_(sinav.anahtar, ic);
  let eski = null;
  if (b.satir) {
    eski = sorular.filter(function (s) { return s.satir === Number(b.satir); })[0];
    if (!eski) return hata_('degisti', 'Bu soru E-Tabloda bulunamadı (satırlar değişmiş olabilir). Sayfayı yenileyin.');
  } else if (sorular.length >= SINAV_EN_COK_SORU) return hata_('cok', 'Bir sınavda en çok ' + SINAV_EN_COK_SORU + ' soru olabilir.');
  const r = soruSatiri_(b, ic, false);
  if (r.hata) return hata_(r.kod, r.hata);
  const sh = sayfa_('sinavSoru');
  siralariYaz_(sorular); // Sıra 1, 2, 3… olur; yeni soru sona eklenir
  const satir = eski ? eski.satir : Math.max(sh.getLastRow(), 1) + 1;
  r.satir[0] = yazi_(sinav.ad);
  r.satir[1] = eski ? eski.sira : sorular.length + 1;
  sh.getRange(satir, 1, 1, 12).setValues([r.satir]);
  return { ok: true, satir: satir };
}

/**
 * Bir sorunun "Sınav Soruları" satırı (A ve B boş; çağıran doldurur). Döner { satir: [...12] } ya da { hata, kod }.
 * kabulsuz: yazılı soru kabul edilen cevapsız da yazılabilir (formdan algılananlar; uyarısı görünür).
 */
function soruSatiri_(b, ic, kabulsuz) {
  const tur = b.tur === 'bosluk' ? 'bosluk' : 'soru';
  let bolum = null, ayet = null;
  if (tekSatir_(b.bolum)) {
    bolum = ic.bolumler.filter(function (x) { return x.anahtar === sade_(b.bolum); })[0];
    ayet = ayetBul_(bolum, b.ayet);
    if (!ayet) return { kod: 'yok', hata: 'Seçilen ayet "İçerik" sayfasında bulunamadı. Sayfayı yenileyin.' };
  }
  const soru = cokSatir_(b.soru).slice(0, 2000);
  let metin = '', konumlar = [], kabul = [], celdirici = [];
  const cevaplama = tur === 'bosluk' ? (b.cevaplama === 'yazarak' ? 'yazarak' : 'secerek') : '';
  if (tur === 'bosluk') {
    metin = ayet ? ayet.metin : cokSatir_(b.metin).slice(0, 5000);
    if (!metin) return { kod: 'eksik', hata: 'Bir ayet seçin ya da metni yazın.' };
    if (b.metinKontrol !== undefined && cokSatir_(b.metinKontrol) !== metin) {
      return { kod: 'degisti', hata: 'Ayetin metni E-Tabloda değişmiş. Sayfayı yenileyip boşlukları yeniden işaretleyin.' };
    }
    konumlar = konumDuzelt_(b.konumlar, metin);
    if (!konumlar.length) return { kod: 'eksik', hata: 'En az bir boşluk işaretleyin.' };
    if (cevaplama === 'secerek') celdirici = liste_(b.celdirici, 20).map(satirsiz_);
  } else {
    kabul = liste_(b.kabul, 20).map(function (x) { return x.slice(0, SINAV_CEVAP_EN_UZUN); });
    if (!soru && !ayet) return { kod: 'eksik', hata: 'Soru metnini yazın.' };
    if (!kabul.length && !ayet && !kabulsuz) return { kod: 'eksik', hata: 'En az bir kabul edilen cevap yazın (ya da bir ayet seçin: cevap ayetin metni olur).' };
  }
  return {
    satir: [
      '', '',
      tur === 'bosluk' ? 'Boşluk' : 'Soru', tur === 'bosluk' ? (cevaplama === 'yazarak' ? 'Yazarak' : 'Seçerek') : '',
      bolum ? yazi_(bolum.ad) : '', ayet ? yazi_(ayet.no) : '', yazi_(soru),
      tur === 'bosluk' && !ayet ? yazi_(metin) : '', yazi_(kabul.join(' | ')), yazi_(celdirici.join(' | ')),
      yazi_(konumlar.map(function (k) { return tekSatir_(metin.slice(k[0], k[1])); }).join(' | ')),
      konumlar.length ? yazi_(JSON.stringify(konumlar)) : ''
    ]
  };
}

/**
 * Yönetici: birden çok soruyu birden yazar (formdan algılananlar). b: { sinav, sorular: [...], degistir }
 * degistir: sınavın var olan soruları silinir, yerine bunlar yazılır (formla sıra birebir tutsun diye).
 */
function sinavSorulariYaz_(b) {
  oturum_(b, 'yonetici');
  const sinav = sinavBul_(b.sinav);
  if (!sinav) return hata_('yok', 'Bu sınav bulunamadı.');
  const liste = Array.isArray(b.sorular) ? b.sorular : [];
  if (!liste.length) return hata_('eksik', 'Yazılacak soru yok.');
  const ic = icerikOku_();
  const eski = sinavSorulari_(sinav.anahtar, ic);
  if ((b.degistir ? 0 : eski.length) + liste.length > SINAV_EN_COK_SORU) return hata_('cok', 'Bir sınavda en çok ' + SINAV_EN_COK_SORU + ' soru olabilir.');
  const satirlar = [];
  for (let i = 0; i < liste.length; i++) {
    const r = soruSatiri_(liste[i] || {}, ic, true);
    if (r.hata) return hata_(r.kod, (i + 1) + '. soru: ' + r.hata);
    satirlar.push(r.satir);
  }
  const sh = sayfa_('sinavSoru');
  if (b.degistir) eski.map(function (x) { return x.satir; }).sort(function (x, y) { return y - x; }).forEach(function (x) { sh.deleteRow(x); });
  else siralariYaz_(eski);
  const bas = b.degistir ? 0 : eski.length;
  satirlar.forEach(function (r, i) { r[0] = yazi_(sinav.ad); r[1] = bas + i + 1; });
  sh.getRange(Math.max(sh.getLastRow(), 1) + 1, 1, satirlar.length, 12).setValues(satirlar);
  return { ok: true, eklenen: satirlar.length, silinen: b.degistir ? eski.length : 0 };
}

function soruBul_(b) {
  const sinav = sinavBul_(b.sinav);
  if (!sinav) dur_('yok', 'Bu sınav bulunamadı.');
  const sorular = sinavSorulari_(sinav.anahtar);
  const i = sorular.map(function (s) { return s.satir; }).indexOf(Number(b.satir));
  if (i < 0) dur_('degisti', 'Bu soru E-Tabloda bulunamadı (satırlar değişmiş olabilir). Sayfayı yenileyin.');
  return { sinav: sinav, sorular: sorular, i: i };
}

/** Sıra sütununu 1, 2, 3… diye yeniden yazar. */
function siralariYaz_(sorular) {
  const sh = sayfa_('sinavSoru');
  sorular.forEach(function (s, i) { if (s.siraHam !== i + 1) sh.getRange(s.satir, 2).setValue(i + 1); });
}

function sinavSoruSil_(b) {
  oturum_(b, 'yonetici');
  const x = soruBul_(b);
  const silinen = x.sorular[x.i];
  sayfa_('sinavSoru').deleteRow(silinen.satir);
  const kalan = x.sorular.filter(function (s) { return s !== silinen; }).map(function (s) {
    return Object.assign({}, s, { satir: s.satir > silinen.satir ? s.satir - 1 : s.satir });
  });
  siralariYaz_(kalan);
  return { ok: true };
}

function sinavSoruTasi_(b) {
  oturum_(b, 'yonetici');
  const x = soruBul_(b);
  const j = x.i + (Number(b.yon) < 0 ? -1 : 1);
  if (j < 0 || j >= x.sorular.length) return { ok: true };
  const l = x.sorular.slice();
  const t = l[x.i]; l[x.i] = l[j]; l[j] = t;
  siralariYaz_(l); // siraHam hücredeki değerdir: yalnızca değişen satırlar yazılır
  return { ok: true };
}

/**
 * Yönetici: kişiyi sınava ekler/çıkarır (☑) ve/veya İsim, Soyad, Bölge, Takım bilgisini yazar.
 * b: { sinav, kullanici | kullanicilar: [], atanmis: true/false, bilgi: { isim, soyad, bolge, takim } }
 */
function sinavKisiAyarla_(b) {
  oturum_(b, 'yonetici');
  const sinav = b.sinav ? sinavBul_(b.sinav) : null;
  if (b.sinav && !sinav) return hata_('yok', 'Bu sınav bulunamadı.');
  const adlar = (Array.isArray(b.kullanicilar) ? b.kullanicilar : [b.kullanici]).map(tekSatir_).filter(Boolean).slice(0, 2000);
  if (!adlar.length) return hata_('eksik', 'Kişi seçilmedi.');
  const sk = sinavKisileri_(true);
  const sh = sk.sh;
  const sutun = sinav && b.atanmis !== undefined ? sinavSutunu_(sk, sinav) : 0;
  const sonuc = [];
  adlar.forEach(function (ad) {
    let kisi = sk.kisiler[sade_(ad)];
    const hesap = kisiBul_('katilimci', ad);
    if (!kisi && !hesap) return;
    if (!kisi) {
      const p = tekSatir_(hesap.ad).split(' ').filter(Boolean);
      const soyad = p.length > 1 ? p.pop() : '';
      kisi = { satir: Math.max(sh.getLastRow(), 1) + 1, kullanici: hesap.kullanici, isim: p.join(' '), soyad: soyad, bolge: '', takim: '', atama: {} };
      sh.getRange(kisi.satir, 1, 1, 5).setValues([[yazi_(kisi.kullanici), yazi_(kisi.isim), yazi_(kisi.soyad), '', '']]);
      let enSag = 0;
      Object.keys(sk.sutunlar).forEach(function (k) { enSag = Math.max(enSag, sk.sutunlar[k]); });
      if (enSag >= SINAV_KISI_SUTUN) sh.getRange(kisi.satir, SINAV_KISI_SUTUN, 1, enSag - SINAV_KISI_SUTUN + 1).insertCheckboxes();
      sk.kisiler[sade_(kisi.kullanici)] = kisi;
    }
    if (b.bilgi && typeof b.bilgi === 'object' && adlar.length === 1) {
      ['isim', 'soyad', 'bolge', 'takim'].forEach(function (k) { kisi[k] = tekSatir_(b.bilgi[k]).slice(0, 100); });
      sh.getRange(kisi.satir, 2, 1, 4).setValues([[yazi_(kisi.isim), yazi_(kisi.soyad), yazi_(kisi.bolge), yazi_(kisi.takim)]]);
    }
    if (sutun) {
      const h = sh.getRange(kisi.satir, sutun);
      h.insertCheckboxes();
      h.setValue(!!b.atanmis);
      if (b.atanmis) kisi.atama[sinav.anahtar] = true; else delete kisi.atama[sinav.anahtar];
    }
    sonuc.push({ kullanici: kisi.kullanici, isim: kisi.isim, soyad: kisi.soyad, bolge: kisi.bolge, takim: kisi.takim, atanmis: !!(sinav && kisi.atama[sinav.anahtar]) });
  });
  if (!sonuc.length) return hata_('yok', 'Bu kullanıcı bulunamadı.');
  return { ok: true, kisiler: sonuc };
}

/** Yönetici: cevap satırı işlemleri. islem: gonderildi (✓ Gönderdim) | geri (↩️ Geri çevir) | bekliyor | isaret */
function sinavCevapIsle_(b) {
  oturum_(b, 'yonetici');
  const id = String(b.id || '');
  const sh = sayfaBul_('sinavCevap');
  const yok = hata_('yok', 'Bu cevap bulunamadı. Sayfayı yenileyin.');
  if (!sh || !id || sh.getLastRow() < 2) return yok;
  const r = sh.getRange(2, 1, sh.getLastRow() - 1, 12).getValues();
  let i = -1, veri = null;
  for (let k = 0; k < r.length; k++) {
    if (String(r[k][11]).indexOf(id) < 0) continue;
    const v = cevapVerisi_(r[k]);
    if (v && v.id === id) { i = k; veri = v; break; }
  }
  if (i < 0) return yok;
  const satir = i + 2;
  const zaman = Utilities.formatDate(simdi_(), SAAT_DILIMI, 'dd.MM.yyyy HH:mm');
  if (b.islem === 'isaret') {
    const isaret = {};
    const gecerli = {};
    veri.q.forEach(function (x) {
      if (x.t === 'bosluk') x.o.forEach(function (o, j) { gecerli[x.s + '.' + (j + 1)] = true; });
      else gecerli[String(x.s)] = true;
    });
    Object.keys(b.isaret && typeof b.isaret === 'object' ? b.isaret : {}).slice(0, 2000).forEach(function (k) {
      const v = b.isaret[k];
      if (gecerli[k] && (v === 0 || v === 1)) isaret[k] = v;
    });
    veri.isaret = isaret;
    const d = dogruSay_(veri.q, isaret);
    sh.getRange(satir, 8).setValue(yazi_(d.dogru + ' / ' + d.toplam));
    sh.getRange(satir, 12).setValue(yazi_(JSON.stringify(veri)));
    return { ok: true, dogru: d.dogru, toplam: d.toplam, isaret: isaret };
  }
  if (!SINAV_DURUM[b.islem]) return hata_('gecersiz', 'Bilinmeyen işlem.');
  sh.getRange(satir, 9, 1, 2).setValues([[SINAV_DURUM[b.islem], zaman]]);
  return { ok: true, durum: b.islem, durumTarihi: zaman };
}

// Cevap karşılaştırması (sitedeki kelimeSade ile aynı): büyük/küçük harf, noktalama, şapka ve harekeler önemsiz
const NOKTALAMA_RE_ = /[\u2000-\u206f\u2e00-\u2e7f!-\/:-@\[-`{-~\u00ab\u00bb\u00a1\u00bf\u00b7\u060c\u061b\u061f\u06d4]/g;
const HAREKE_RE_ = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g;
function kelimeSade_(s) {
  return trKucuk_(String(s === null || s === undefined ? '' : s).normalize('NFC'))
    .replace(/[\/\n]/g, ' ')
    .replace(HAREKE_RE_, '').replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0649/g, '\u064a')
    .replace(/[âà]/g, 'a').replace(/[îì]/g, 'i').replace(/[ûù]/g, 'u')
    .replace(NOKTALAMA_RE_, '').replace(/\s+/g, ' ').trim();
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

/**
 * "İlerleme" sayfası. 1.x düzeninde (JSON G sütunundaysa) önce yeni düzene taşınır.
 * satirlar: A..L özet sütunları.
 */
function ilerlemeTablosu_() {
  const sh = sayfa_('ilerleme');
  if (eskiIlerlemeMi_(sh)) ilerlemeTasi_(sh);
  const son = sh.getLastRow();
  return { sh: sh, satirlar: son >= 2 ? sh.getRange(2, 1, son - 1, ILERLEME_OZET).getValues() : [] };
}

function ilerlemeSirasi_(t, kullanici) {
  const aranan = sade_(kullanici);
  for (let i = 0; i < t.satirlar.length; i++) if (sade_(hucre_(t.satirlar[i][0])) === aranan) return i;
  return -1;
}

/** M sütunundan başlayan (gerekirse birkaç hücreye bölünmüş) JSON: { "bölüm|ayet": kayıt, "~": seri } */
function ilerlemeOku_(sh, satir) {
  return jsonParcaOku_(sh.getRange(satir, ILERLEME_SUTUN, 1, ILERLEME_EN_COK_SUTUN).getValues()[0]);
}

function jsonParcaOku_(parca) {
  let s = '';
  for (let i = 0; i < parca.length; i++) { const x = hucre_(parca[i]); if (!x) break; s += x; }
  try { const v = JSON.parse(s || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (err) { return {}; }
}

function ilerlemeYaz_(sh, satir, o, calismaSayisi, il, seri, zaman, bugun) {
  const sonYazi = Utilities.formatDate(zaman, SAAT_DILIMI, 'dd.MM.yyyy HH:mm');
  sh.getRange(satir, 1, 1, ILERLEME_OZET + ILERLEME_EN_COK_SUTUN)
    .setValues([ilerlemeSatiri_(o.kullanici, o.ad, calismaSayisi, il, seri, sonYazi, bugun)]);
}

/** Bir kişinin İlerleme satırı: A..L özet + M.. JSON parçaları. */
function ilerlemeSatiri_(kullanici, ad, calismaSayisi, il, seri, sonYazi, bugun) {
  const anahtarlar = Object.keys(il);
  const kutu = [0, 0, 0, 0];
  let yildiz = 0;
  anahtarlar.forEach(function (k) { kutu[il[k][4] - 1]++; if (il[k][6]) yildiz++; });
  const hepsi = {};
  anahtarlar.forEach(function (k) { hepsi[k] = il[k]; });
  if (seri) hepsi['~'] = seri;
  let json = JSON.stringify(hepsi);
  const parcalar = [];
  while (json.length && parcalar.length < ILERLEME_EN_COK_SUTUN) { parcalar.push(json.slice(0, ILERLEME_PARCA)); json = json.slice(ILERLEME_PARCA); }
  while (parcalar.length < ILERLEME_EN_COK_SUTUN) parcalar.push('');
  const sg = seriGoster_(seri, bugun);
  return [yazi_(kullanici), yazi_(ad), calismaSayisi, anahtarlar.length, kutu[0], kutu[1], kutu[2], kutu[3], yildiz,
    sg.gun, sg.enUzun, yazi_(sonYazi)].concat(parcalar.map(function (p) { return p ? yazi_(p) : ''; }));
}

/** 1.x: G1 "İlerleme (otomatik)" ise eski düzendir. */
function eskiIlerlemeMi_(sh) {
  if (sh.getLastRow() === 0) return false;
  const b = sh.getRange(1, ESKI_ILERLEME_SUTUN, 1, 1).getValues()[0][0];
  return sade_(hucre_(b)).indexOf('ilerleme') === 0;
}

/** Eski düzendeki satırları (JSON G..Z) yeni düzene (özet A..L, JSON M..) çevirir. Ayetler son başarısına göre kutuya yerleşir. */
function ilerlemeTasi_(sh) {
  const kilit = KILIT_BENDE ? null : LockService.getScriptLock();
  if (kilit) kilit.waitLock(25000);
  try {
    if (!eskiIlerlemeMi_(sh)) return;
    const son = sh.getLastRow();
    const eskiGen = ESKI_ILERLEME_SUTUN - 1 + ILERLEME_EN_COK_SUTUN;
    const gen = ILERLEME_OZET + ILERLEME_EN_COK_SUTUN;
    const ay = ayarlarOku_(), tk = takvim_();
    const satirlar = son >= 2 ? sh.getRange(2, 1, son - 1, eskiGen).getValues() : [];
    const yeni = satirlar.map(function (r) {
      if (!hucre_(r[0])) return bosDizi_(gen);
      const ayr = ilerlemeAyir_(jsonParcaOku_(r.slice(ESKI_ILERLEME_SUTUN - 1)), ay.aralik, tk);
      return ilerlemeSatiri_(hucre_(r[0]), hucre_(r[1]), Number(r[2]) || 0, ayr.ayetler, null, hucre_tarihSaat_(r[5]), tk.bugun);
    });
    const baslik = TANIMLAR.ilerleme.basliklar;
    sh.getRange(1, 1, 1, gen).setValues([baslik.concat(bosDizi_(gen - baslik.length))]).setFontWeight('bold');
    if (yeni.length) sh.getRange(2, 1, yeni.length, gen).setValues(yeni);
  } finally {
    if (kilit) kilit.releaseLock();
  }
}

function bosDizi_(n) { const a = []; for (let i = 0; i < n; i++) a.push(''); return a; }

// ------------------------------------------------------------------ tekrar (Leitner kutuları)

function simdi_() { return new Date(); }

/** Saat dilimine göre gün numarası (1970'ten beri) ve günün kaçıncı saniyesi. */
function takvim_(d) {
  d = d || simdi_();
  const g = Utilities.formatDate(d, SAAT_DILIMI, 'yyyy-MM-dd HH:mm:ss').split(/[- :]/).map(Number);
  const bugun = Math.round(Date.UTC(g[0], g[1] - 1, g[2]) / 86400000);
  const gunSn = g[3] * 3600 + g[4] * 60 + g[5];
  const sn = Math.floor(d.getTime() / 1000);
  const fark = bugun * 86400 + gunSn - sn; // saat dilimi farkı (sn)
  return { bugun: bugun, gunSn: gunSn, sn: sn, gun: function (t) { return Math.floor((Number(t) + fark) / 86400); } };
}

/**
 * Ham ilerleme → { ayetler: { "bölüm|ayet": kayıt }, seri: [seri, en uzun, son gün] | null }
 * Kayıt: [kez, son %, en iyi %, zaman (sn), kutu 1–4, tekrar günü, yıldız 0/1, ilk gün]
 * 1.x kayıtları ([kez, son, en iyi, zaman]) son başarısına göre kutuya yerleşir: %90+ 🟠, altı 🔴.
 */
function ilerlemeAyir_(ham, aralik, tk) {
  const ayetler = {};
  let seri = null;
  Object.keys(ham || {}).forEach(function (k) {
    const e = ham[k];
    if (k === '~') {
      if (Array.isArray(e) && e.length >= 3) seri = [Number(e[0]) || 0, Number(e[1]) || 0, Number(e[2]) || 0];
      return;
    }
    if (k.indexOf('|') < 0 || !Array.isArray(e)) return;
    const x = [0, 1, 2, 3].map(function (i) { return Number(e[i]) || 0; });
    const gun = x[3] ? tk.gun(x[3]) : tk.bugun;
    let kutu = Math.floor(Number(e[4]));
    let vade = typeof e[5] === 'number' ? Math.floor(e[5]) : NaN;
    if (!(kutu >= 1 && kutu <= 4)) { kutu = x[1] >= EZBER_ESIGI ? 2 : 1; vade = NaN; }
    if (!isFinite(vade)) vade = gun + aralik[kutu - 1];
    const ilk = typeof e[7] === 'number' ? Math.floor(e[7]) : gun;
    ayetler[k] = [x[0], x[1], x[2], x[3], kutu, vade, e[6] ? 1 : 0, ilk];
  });
  return { ayetler: ayetler, seri: seri };
}

/**
 * Bir çalışmanın bir ayete etkisi. e: önceki kayıt (yoksa null: ilk kez çalışılıyor). y: ayetin bu çalışmadaki yüzdesi.
 * - İlk kez: 🔴 1. kutu, yarın tekrar.
 * - %90+: tekrar günü geldiyse bir üst kutu (günü gelmediyse kutu değişmez).
 * - %60–89: bir alt kutu · %60 altı: 1. kutu. 1. kutuya düşen ayetin ⭐'ı silinir.
 * - Ezberden yazma (tamamlama) isteğe bağlıdır: %90+ ⭐ verir; düşük sonuç kutuyu düşürmez.
 */
function kutuGuncelle_(e, y, tur, tk, aralik) {
  const yazma = tur === 'tamamlama';
  const bugun = tk.bugun;
  if (!e) return [1, y, y, tk.sn, 1, bugun + aralik[0], yazma && y >= EZBER_ESIGI ? 1 : 0, bugun];
  let kutu = e[4], vade = e[5], yildiz = e[6];
  if (y >= EZBER_ESIGI) {
    if (bugun >= vade) { kutu = Math.min(4, kutu + 1); vade = bugun + aralik[kutu - 1]; }
    if (yazma) yildiz = 1;
  } else if (!yazma) {
    kutu = y >= ORTA_ESIK ? Math.max(1, kutu - 1) : 1;
    vade = bugun + aralik[kutu - 1];
    if (kutu === 1) yildiz = 0;
  }
  return [e[0] + 1, y, Math.max(e[2], y), tk.sn, kutu, vade, yildiz, e[7]];
}

/** Seri: o gün en az bir çalışma bitirildiyse devam eder. [seri, en uzun, son çalışma günü] */
function seriIlerlet_(m, bugun) {
  m = m ? m.slice() : [0, 0, 0];
  if (m[2] === bugun) return m;
  m[0] = m[2] === bugun - 1 ? m[0] + 1 : 1;
  m[2] = bugun;
  m[1] = Math.max(m[1], m[0]);
  return m;
}

/** Ekranda görünen seri: dün ya da bugün çalışıldıysa sürer, yoksa 0. */
function seriGoster_(m, bugun) {
  if (!m) return { gun: 0, enUzun: 0, bugunCalisildi: false };
  return { gun: m[2] >= bugun - 1 ? m[0] : 0, enUzun: m[1], bugunCalisildi: m[2] === bugun };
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
  let sh = sayfaBul_(anahtar);
  if (sh) return sh;
  const hepsi = ss.getSheets();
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

/** Sayfayı adıyla ya da benzer adıyla bulur; yoksa null (oluşturmaz). */
function sayfaBul_(anahtar) {
  const t = TANIMLAR[anahtar];
  const ss = tablo_();
  const sh = ss.getSheetByName(t.ad);
  if (sh) return sh;
  const hepsi = ss.getSheets();
  for (let i = 0; i < hepsi.length; i++) {
    if (t.takma.indexOf(sade_(hepsi[i].getName())) >= 0) return hepsi[i];
  }
  return null;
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
