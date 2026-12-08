# Blogger teması + Google E-Tablo ile günlük ezber sitesi

Her **gün** (tarih) için bir içerik sayfası olan ezber sitesi. Bir günün içinde sırayla başlıklar (bölümler) yer alır,
örneğin **1. Boşluk Doldurma**, **2. Başlıklandırma**, **3. Sorular**. Yönetici metni yapıştırır ve boşluk olacak
yerlerin üzerini çizer, ya da paragrafı ve başlığını yazar; kaydedince E-Tabloya yazılır. Katılımcı günü açar,
o günün bütün bölümlerini tek sayfada çalışır. Puanları ve ne zaman çözdüğü E-Tabloda tutulur. Gece ve gündüz
modu vardır.

Sitenin her yerinde **blogunuzun adı** görünür (Blogger ▸ Ayarlar ▸ Temel ▸ Başlık). Adı değiştirmek için
yalnızca blog başlığını değiştirmeniz yeter.

| Dosya | Ne işe yarar |
|---|---|
| `blogger-tema.xml` | Blogger'a yüklenecek tema (hazır, Apps Script adresiniz içinde yazılı) |
| `apps_script/Code.gs` | E-Tablonun sunucu kodu |
| `onizleme.html` | Google'a bağlanmadan tarayıcıda deneme (demo) |
| `kaynak/`, `araclar/` | Temanın parçaları, derleme ve test dosyaları |

---

## 1. E-Tablo ve Apps Script

1. Google E-Tablonuzu açın → **Uzantılar → Apps Script**.
   (Size verdiğim adres `…AKfycbzOfEiLXo…/exec` hangi Apps Script projesine aitse onu açın.
   Oradaki kodun **tamamı** bu kodla değişir; o proje başka bir iş için kullanılıyorsa yeni bir E-Tablo açın.)
2. `Code.gs` içindekileri silin, bu klasördeki `apps_script/Code.gs`'nin tamamını yapıştırın, **Kaydet**.
3. **Dağıt → Dağıtımları yönet → kalem (Düzenle) → Sürüm: Yeni sürüm → Dağıt.**
   Adres (…/exec) aynı kalır. Ayarlar: *Yürütme: Ben*, *Erişimi olanlar: Herkes*.
   **Kodu her güncellediğinizde bu adımı yeniden yapın**; yapmazsanız site eski kodla çalışmaya devam eder.
   - Hiç dağıtım yoksa: **Dağıt → Yeni dağıtım → Tür: Web uygulaması** → aynı ayarlar → Dağıt → izin verin.
     Çıkan yeni adresi `blogger-tema.xml` içindeki `API_URL:` satırına yazın.
4. Adresi tarayıcıda bir kez açın. `{"ok":true,"servis":"ezber",…}` görmelisiniz; sayfalar kendiliğinden oluşur.
5. **Yöneticiler** sayfasına kendinizi yazın (A: kullanıcı adı, B: şifre).
   **Kullanıcılar** sayfasına katılımcıları yazın (A: kullanıcı adı, B: şifre, C: ad soyad isteğe bağlı).

### Sayfalar (1. satır başlıktır, bilgiler 2. satırdan başlar)

| Sayfa | Sütunlar | Kim doldurur |
|---|---|---|
| **Kullanıcılar** | A: Kullanıcı adı · B: Şifre · C: Ad Soyad · D: Durum (`Pasif` yazarsanız giremez) | Siz |
| **Yöneticiler** | A: Yönetici kullanıcı adı · B: Yönetici şifre · C: Ad Soyad | Siz |
| **Metinler** | A: **Tarih** · B: **Günün Başlığı** · C: Bölüm Başlığı · D: Metin / Soru / Paragraf · E: Boşluklar / Cevap / Paragrafın Başlığı · F: Puan · G–J: site yazar | Site (siz de elle ekleyebilirsiniz) |
| **Puanlar** | Kullanıcı, ad, toplam puan, çözüm, doğru, yanlış, seri, en iyi seri, son etkinlik | Site |
| **Kayıtlar** | Tarih-saat, kim, hangi içerik (`gün · bölüm · metnin başı`), mod, kaç doğru, kazanılan puan, çarpan, süre, verdiği cevaplar | Site |

Sayfalarınız zaten varsa ve adları farklıysa (ör. `Sayfa1`, `Sayfa2`, `Sayfa3`), sırasıyla 1. sayfa
kullanıcılar, 2. sayfa yöneticiler, 3. sayfa metinler olarak kullanılır.

### Metinler sayfası: tarih en başta

Her satır bir içeriktir. Aynı tarihli satırlar o günün sayfasında toplanır. **C sütunundaki bölüm başlıkları**
günün içindeki başlıklardır ve baştaki sayıya göre sıralanır.

| A: Tarih | B: Günün Başlığı | C: Bölüm Başlığı | D: Metin / Soru / Paragraf | E: Boşluklar / Cevap / Başlık | F: Puan |
|---|---|---|---|---|---|
| 08.12.2026 | Cumhuriyet ve Milli Marş | 1. Boşluk Doldurma | İstiklal Marşı 1921'de kabul edildi… | `1921 \| Mehmet Akif Ersoy` | 5 |
| | | | Cumhuriyet 1923'te ilan edildi… | `1923` | 10 |
| | | 2. Başlıklandırma | Bitkiler güneş ışığını kullanarak… | `Fotosentez` | 5 |
| | | | Okyanuslardan buharlaşan su… | `Su Döngüsü \| Suyun Döngüsü` | 5 |
| 07.12.2026 | Fen ve Genel Kültür | 1. Sorular | Dünyanın en büyük okyanusu hangisidir? | `Büyük Okyanus \| Pasifik Okyanusu` | 10 |

- **Tarih (A):** `08.12.2026`, `8/12/2026` ya da `2026-12-08` yazabilirsiniz. Aynı güne ait alt alta satırlarda
  A'yı boş bırakabilirsiniz: üstteki tarih geçerlidir. Tarih yerine `Deneme 1` gibi bir yazı da yazılabilir;
  o zaman tarihsiz, adı bu olan bir gün oluşur.
- **Günün Başlığı (B):** o tarihin başlığı. Günün herhangi bir satırına bir kez yazmanız yeter. Siteden başlığı
  değiştirirseniz o günün bütün satırları birlikte güncellenir.
- **Bölüm Başlığı (C):** ör. `1. Boşluk Doldurma`, `2. Başlıklandırma`, `3. Sorular`. Baştaki sayı sırayı belirler.
  Boşsa aynı gündeki üst satırın bölümü geçerlidir.
- **Boşluk doldurma:** D metin; E'deki boşluklar ` | ` ile ayrılır (`Ankara | 1923`). F = boşluk başına puan.
- **Başlıklandırma:** D paragraf, E o paragrafın başlığı. Birden fazla başlık kabul edilecekse ` | ` ile ayırın
  (ilki asıl başlık). F = puan.
- **Soru:** D soru, E cevap (birden fazla kabul edilecekse ` | ` ile ayırın; ilki asıl cevap). F = soru puanı.
- Elle eklerken A–F yeterli. G (Tür) boşsa kendiliğinden anlaşılır: bölüm adında "başlık" geçiyorsa
  başlıklandırma; E'deki her parça D'de geçiyorsa boşluk doldurma; değilse soru.
- Başında 0 olan şifreleri (`0123`) hücreye `'0123` diye yazın, yoksa E-Tablo sıfırı siler.

> **Eski düzenden geçiş:** Metinler sayfanız önceki sürümdeki gibiyse (A: Başlık, B: Metin, C: Boşluklar, D: Puan),
> yeni kod ilk çalıştığında başa **Tarih** ve **Günün Başlığı** sütunlarını kendiliğinden ekler. Hiçbir satır
> silinmez; eski başlıklar "Bölüm Başlığı" olur, tarihi olmayan içerikler sitede **Tarihsiz içerikler** kartında görünür.
> Bu satırlara A sütununa tarih yazarak günlerine taşıyabilirsiniz. Önceden çözülmüş içeriklerin ilerlemesi korunur.

---

## 2. Blogger

1. blogger.com → blogunuz → **Tema** → *Özelleştir* yanındaki **▾** → **Yedekle** (eski temanızı indirin).
2. Yine **▾ → HTML'yi düzenle** → içindekilerin hepsini silin → `blogger-tema.xml`'in tamamını yapıştırın → **Kaydet** (💾).
   (İsterseniz **▾ → Geri yükle** ile dosyayı doğrudan da seçebilirsiniz.)
3. **Ayarlar → Temel → Başlık**: sitenin adı buradan gelir.
4. Blogunuzu açın: giriş ekranı gelir. Telefonda farklı görünürse **Tema → ▾ → Mobil ayarlar → Masaüstü**.

> Kaydederken Blogger bir hata mesajı gösterirse mesajın tam metnini bana iletin.

---

## 3. Kullanım

### Yönetici
1. Giriş ekranında **🛡️ Yönetici** sekmesi → yönetici kullanıcı adı ve şifre.
2. **➕ Yeni Ekle**. Önce üstteki ortak alanları doldurun: **Tarih** (bugün hazır gelir), **Günün Başlığı**,
   **Bölüm Başlığı** ve **Puan**. O tarihte içerik varsa günün başlığı ve bölüm kendiliğinden dolar; altta o günde
   kaç içerik olduğu yazar.
3. Türü seçin:
   - **✏️ Boşluk Doldurma:** metni yapıştırın → **İşaretlemeye Geç**. Boşluk olacak kelimeye tıklayın ya da birden fazla
     kelimeyi fareyle seçin (telefonda basılı tutup seçin, sonra **✂️ Seçimi boşluk yap**). İşaretli yerin üzeri
     çizilir; tekrar tıklarsanız kaldırılır. **👁️ Katılımcı Önizlemesi** ile nasıl görüneceğine bakın.
   - **🏷️ Başlıklandırma:** paragrafı ve o paragrafın başlığını yazın (bölüm kendiliğinden `2. Başlıklandırma` olur).
   - **❓ Soru-Cevap:** tek soru ve cevabı. **📋 Toplu Soru:** her satıra `Soru = Cevap` (Excel'den iki sütun yapıştırılabilir).
4. **✅ Onayla ve Kaydet** → "Metinler" sayfasına yeni satır yazılır; katılımcılar hemen görür. Tarih, günün başlığı ve
   bölüm bir sonraki içerik için hazır kalır; aynı güne art arda ekleyebilirsiniz.
- **📅 Günler ve İçerikler** sekmesi içerikleri gün gün ve bölüm bölüm gösterir. **▶ Aç** günü katılımcı gibi açar
  (yönetici denemesi puan yazmaz), **➕ Bu güne ekle** o güne içerik ekler, ✏️ düzenler, 🗑️ siler.
- **🕒 Son Kayıtlar** ve **🏆 Puanlar** sekmeleri E-Tablodaki bilgileri gösterir.

### Katılımcı
Ana sayfada günler takvim kartları olarak sıralanır (en yeni gün en üstte, bugünün kartı işaretli). Her kartta
günün başlığı, bölümleri ve ilerlemesi görünür. Gün açılınca o günün bütün bölümleri sırayla tek sayfadadır.
Mod sayfanın üstünden seçilir ve bütün güne uygulanır (son seçilen mod hatırlanır):

| Mod | Ne yapar | Puan |
|---|---|---|
| 👁️ **Ezber Modu** (geliştirici modu) | Boşluğa ya da gizli başlığa dokununca cevap açılır. **▶ Sıradakini Aç** (ya da boşluk tuşu) cevapları sırayla açar; **Tümünü Göster** hepsini açar. | Yok |
| ✍️ **Yazarak** | Boşluklara ve başlık kutusuna yazar, her içeriğin altında **Cevabı Kontrol Et** der. Enter sonraki kutuya geçer. **💡 İpucu** harf harf gösterir. | Tam |
| 🧩 **Sürükle-Bırak** | Cevap parçalarını (yapboz gibi) boşluklara sürükler ya da dokunarak yerleştirir. Araya yanıltıcı parçalar karışır. Başlıklandırmada doğru başlık o günün diğer başlıklarının arasından seçilir; soruda cevabın kelimeleri sıralanır. | Yarım |

- Sayfanın sonundaki **Tümünü Kontrol Et** henüz kontrol edilmemiş bütün içerikleri tek seferde kontrol eder
  (boş bırakılanlar atlanır). Altta günün özeti çıkar: kaç içerik kontrol edildi, bu günden kaç puan kazanıldı.
- Kontrolden sonra doğrular yeşil, yanlışlar kırmızı olur. **🎯 Yanlışları Tekrarla** doğruları kilitler, yalnız
  yanlışları yeniden sorar; **👁️ Doğru Cevapları Göster** yanlışların doğrusunu yanına yazar.
  **Günü Baştan Çöz** bütün günü sıfırlar, **Sonraki gün ▶** takvimde bir sonraki güne geçer.
- Ana sayfadaki **⏰ Tekrar Zamanı** filtresi tekrar edilmesi gereken günleri gösterir. Aralıklı tekrar
  1, 2, 4, 7, 15 ve 30 gün arayla yapılır; tam çözülemeyen içerik ertesi gün yeniden gelir.

---

## 4. Puanlama (Code.gs'nin başından değiştirilebilir)

- Her doğru boşluk = F sütunundaki puan. Soru ve başlıklandırma = F puanı.
- **Sürükle-Bırak ×0,5**, **ipucu alınan boşluk ×0,5**.
- **Seri çarpanı (puanlar katlanır):** art arda her tam doğru çözümde çarpan ×0,25 artar:
  ×1 → ×1,25 → ×1,5 → … en fazla **×3**. Bir yanlış seriyi sıfırlar. **Tümünü Kontrol Et** ile kontrol edilen
  içerikler sayfadaki sırayla sayılır; bir günü baştan sona doğru çözmek seriyi büyütür.
- Aynı içerikten 12 saat içinde bir kez tam puan alınır. Bu sürede tekrar çözülürse yalnızca önceki en iyi
  sonucu geçen kısım puanlanır (tekrar etmek serbest; puan şişirilemez).
- Seviyeler: Çaylak, Meraklı (50), Çırak (150), Kalfa (350), Usta (700), Uzman (1200), Bilge (2000), Üstat (3500), Efsane (6000).

Cevap karşılaştırmada büyük/küçük harf ve noktalama önemsenmez (`istanbul` = `İstanbul.`).
Türkçe karakter esnekliği (`sehir` = `şehir`) kapalıdır; `TURKCE_KARAKTER_ESNEK = true` ile açılır.

---

## 5. Ayarlar

- **Site adı:** Blogger ▸ Ayarlar ▸ Temel ▸ Başlık. Blog başlığından farklı bir ad isterseniz HTML'yi düzenle →
  `AYARLAR` bölümündeki `SITE_ADI: ''` satırına yazın.
- **Slogan, Apps Script adresi, yanıltıcı parça sayısı:** aynı yerde `SLOGAN`, `API_URL`, `CELDIRICI_SAYISI`.
- **Puanlama ve karşılaştırma kuralları:** `Code.gs`'nin en üstündeki `AYARLAR` bölümü. Değiştirdikten sonra
  yine **Dağıt → Dağıtımları yönet → Düzenle → Yeni sürüm**.

## 6. Güvenlik notları

- Şifreler E-Tabloda açık yazılır; E-Tabloyu kimseyle paylaşmayın. Şifre değişince o kişinin açık oturumları kapanır.
- 15 dakikada 8 hatalı denemeden sonra o kullanıcı adıyla giriş 15 dakika kapanır.
- Ezber ve sürükle-bırak modları için cevaplar katılımcının tarayıcısına gelir; puanı ise her zaman sunucu
  (Code.gs) hesaplar, tarayıcıdan puan gönderilemez.
- Katılımcının yazdığı cevaplar E-Tabloya formül olarak değil, düz yazı olarak kaydedilir.

---

## Önizleme ve geliştirme

- `onizleme.html`'yi tarayıcıda açın: Google'a bağlanmaz, örnek verilerle (bugün, dün ve 3 gün önce) çalışır.
  Katılımcı `ogrenci / 1234`, yönetici `yonetici / 1234`. Üstteki **Demoyu sıfırla** her şeyi baştan kurar.
- Temayı değiştirmek için `kaynak/` içindeki dosyaları düzenleyip derleyin:
  ```bash
  node ezber/araclar/derle.js
  ```
- Testler (sunucu kodu ve uçtan uca arayüz):
  ```bash
  node ezber/araclar/test-sunucu.js
  ```
  ```bash
  node ezber/araclar/test-arayuz.js
  ```
