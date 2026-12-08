# Ezber Atölyesi — Blogger teması + Google E-Tablo

Boşluk doldurma ve soru-cevap ile ezber yapılan site. Yönetici metni yapıştırır ve boşluk olacak
yerlerin üzerini çizer; kaydedince E-Tabloya yazılır. Katılımcı üç moddan birini seçip çalışır,
puanları ve ne zaman çözdüğü E-Tabloda tutulur. Gece ve gündüz modu vardır.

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
| **Metinler** | A: Başlık · B: Metin / soru · C: Boşluklar / cevap · D: Puan · E–H: site yazar | Site (siz de elle ekleyebilirsiniz) |
| **Puanlar** | Kullanıcı, ad, toplam puan, çözüm, doğru, yanlış, seri, en iyi seri, son etkinlik | Site |
| **Kayıtlar** | Tarih-saat, kim, hangi metin, mod, kaç doğru, kazanılan puan, çarpan, süre, verdiği cevaplar | Site |

- Sayfalarınız zaten varsa ve adları farklıysa (ör. `Sayfa1`, `Sayfa2`, `Sayfa3`), sırasıyla 1. sayfa
  kullanıcılar, 2. sayfa yöneticiler, 3. sayfa metinler olarak kullanılır.
- **Metinler'e elle satır eklemek:** A, B, C, D yeterli. Boşluk doldurmada C'deki boşlukları ` | ` ile ayırın
  (`Ankara | 1923`); D boşluk başına puandır. Soruda C cevaptır; birden çok doğru cevap varsa ` | ` ile ayırın
  (ilki asıl cevap). Tür (E) boşsa kendiliğinden anlaşılır.
- Başında 0 olan şifreleri (`0123`) hücreye `'0123` diye yazın, yoksa E-Tablo sıfırı siler.

---

## 2. Blogger

1. blogger.com → blogunuz → **Tema** → *Özelleştir* yanındaki **▾** → **Yedekle** (eski temanızı indirin).
2. Yine **▾ → HTML'yi düzenle** → içindekilerin hepsini silin → `blogger-tema.xml`'in tamamını yapıştırın → **Kaydet** (💾).
   (İsterseniz **▾ → Geri yükle** ile dosyayı doğrudan da seçebilirsiniz.)
3. Blogunuzu açın: giriş ekranı gelir. Telefonda farklı görünürse **Tema → ▾ → Mobil ayarlar → Masaüstü**.

> Kaydederken Blogger bir hata mesajı gösterirse mesajın tam metnini bana iletin.

---

## 3. Kullanım

### Yönetici
1. Giriş ekranında **🛡️ Yönetici** sekmesi → yönetici kullanıcı adı ve şifre.
2. **➕ Yeni Ekle → ✏️ Boşluk Doldurma:** başlık ve boşluk başına puanı yazın, metni yapıştırın → **İşaretlemeye Geç**.
3. Boşluk olacak kelimeye tıklayın ya da birden fazla kelimeyi fareyle seçin (telefonda basılı tutup seçin,
   sonra **✂️ Seçimi boşluk yap**). İşaretli yerin üzeri çizilir; tekrar tıklarsanız kaldırılır.
   **👁️ Katılımcı Önizlemesi** ile nasıl görüneceğine bakın.
4. **✅ Onayla ve Kaydet** → "Metinler" sayfasına yeni satır yazılır; katılımcılar hemen görür.
- **❓ Soru-Cevap:** tek soru ve cevabı. **📋 Toplu Soru:** her satıra `Soru = Cevap` (Excel'den iki sütun yapıştırılabilir).
- **📚 Metinler** sekmesinde düzenleyin, silin, ▶ ile katılımcı gibi deneyin (yönetici denemesi puan yazmaz).
- **🕒 Son Kayıtlar** ve **🏆 Puanlar** sekmeleri E-Tablodaki bilgileri gösterir.

### Katılımcı
Bir metin seçer ve modu seçer (son seçilen mod hatırlanır):

| Mod | Ne yapar | Puan |
|---|---|---|
| 👁️ **Ezber Modu** (geliştirici modu) | Boşluğa dokununca cevap açılır. **▶ Sıradakini Aç** (ya da boşluk tuşu) cevapları sırayla açar. | Yok |
| ✍️ **Yazarak** | Boşluklara yazar, **Cevabı Kontrol Et** der. Enter sonraki boşluğa geçer. **💡 İpucu** harf harf gösterir. | Tam |
| 🧩 **Sürükle-Bırak** | Cevap parçalarını (yapboz gibi) boşluklara sürükler ya da dokunarak yerleştirir. Araya yanıltıcı parçalar karışır. Soruda cevabın kelimeleri sıralanır. | Yarım |

Kontrolden sonra: doğrular yeşil, yanlışlar kırmızı. **🎯 Yanlışları Tekrarla** doğruları kilitler, yalnız yanlışları
yeniden sorar; **👁️ Doğru Cevapları Göster** yanlışların doğrusunu yanına yazar.

Ana sayfada **⏰ Tekrar Zamanı** filtresi, aralıklı tekrar için tekrar edilmesi gereken metinleri gösterir
(1, 2, 4, 7, 15, 30 gün aralıklarla; tam çözülemeyen metin ertesi gün yeniden gelir).

---

## 4. Puanlama (Code.gs'nin başından değiştirilebilir)

- Her doğru boşluk = D sütunundaki puan. Soru = D puanı.
- **Sürükle-Bırak ×0,5**, **ipucu alınan boşluk ×0,5**.
- **Seri çarpanı (puanlar katlanır):** art arda her tam doğru çözümde çarpan ×0,25 artar:
  ×1 → ×1,25 → ×1,5 → … en fazla **×3**. Bir yanlış seriyi sıfırlar.
- Aynı metinden 12 saat içinde bir kez tam puan alınır. Bu sürede tekrar çözülürse yalnızca önceki en iyi
  sonucu geçen kısım puanlanır (tekrar etmek serbest; puan şişirilemez).
- Seviyeler: Çaylak, Meraklı (50), Çırak (150), Kalfa (350), Usta (700), Uzman (1200), Bilge (2000), Üstat (3500), Efsane (6000).

Cevap karşılaştırmada büyük/küçük harf ve noktalama önemsenmez (`istanbul` = `İstanbul.`).
Türkçe karakter esnekliği (`sehir` = `şehir`) kapalıdır; `TURKCE_KARAKTER_ESNEK = true` ile açılır.

---

## 5. Ayarlar

- **Site adı, slogan, Apps Script adresi:** Blogger'da HTML'yi düzenle → `AYARLAR` bölümü (`API_URL`, `SITE_ADI`, `SLOGAN`, `CELDIRICI_SAYISI`).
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

- `onizleme.html`'yi tarayıcıda açın: Google'a bağlanmaz, örnek verilerle çalışır.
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
