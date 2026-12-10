# Blogger teması + Google E-Tablo ile günlük ezber sitesi

Her **gün** (tarih) için bir içerik sayfası olan ezber sitesi. Bir günün içinde sırayla başlıklar (bölümler) yer alır,
örneğin **1. Boşluk Doldurma**, **2. Test**, **3. Sorular**. Yönetici metni yapıştırır ve boşluk olacak
yerleri (kelimenin tamamını ya da harf harf bir kısmını) işaretler, test sorusunu ve şıklarını yazar; kaydedince
E-Tabloya yazılır. Katılımcı günü açar, o günün bütün bölümlerini tek sayfada çalışır. Takvimden bağımsız
**🎯 Serbest Çalışma** setleri ve karışık turlarla da istediği an puan toplar. Puanları ve ne zaman çözdüğü
E-Tabloda tutulur. Gece ve gündüz modu vardır.

Sitenin her yerinde **blogunuzun adı** görünür (Blogger ▸ Ayarlar ▸ Temel ▸ Başlık). Adı değiştirmek için
yalnızca blog başlığını değiştirmeniz yeter.

| Dosya | Ne işe yarar |
|---|---|
| `blogger-tema.xml` | Blogger'a yüklenecek tema (hazır, Apps Script adresiniz içinde yazılı) |
| `apps_script/Code.gs` | E-Tablonun sunucu kodu |
| `onizleme.html` | Google'a bağlanmadan tarayıcıda deneme (demo) |
| `E-Tablo-Sablonu.xlsx` | E-Tablonun 5 sayfası, başlıkları ve örnek satırlarıyla (Google E-Tablolar'a içe aktarılabilir) |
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
   Katılımcılar sitedeki **Hesap Oluştur** ile kendi hesaplarını açar ve **Kullanıcılar** sayfasına kendiliğinden
   eklenir. İsterseniz siz de elle satır ekleyebilirsiniz (A: kullanıcı adı, B: şifre, C: ad soyad).

### Sayfalar (1. satır başlıktır, bilgiler 2. satırdan başlar)

| Sayfa | Sütunlar | Kim doldurur |
|---|---|---|
| **Kullanıcılar** | A: Kullanıcı adı · B: Şifre · C: Ad Soyad · D: Durum (`Pasif` = giremez, `Onay Bekliyor` = siz `Aktif` yapana dek giremez) · E: Kayıt tarihi | Katılımcı kendisi (Hesap Oluştur) ya da siz |
| **Yöneticiler** | A: Yönetici kullanıcı adı · B: Yönetici şifre · C: Ad Soyad | **Yalnızca siz** |
| **Metinler** | A: **Tarih ya da set adı** · B: **Günün Başlığı** · C: Bölüm Başlığı · D: Metin / Soru · E: Boşluklar / Şıklar (doğrusu `*`) / Cevap · F: Puan · G: Tür · H–J: site yazar | Site (siz de elle ekleyebilirsiniz) |
| **Puanlar** | Kullanıcı, ad, toplam puan, çözüm, doğru, yanlış, seri, en iyi seri, son etkinlik | Site |
| **Kayıtlar** | Tarih-saat, kim, hangi içerik (`gün · bölüm · metnin başı`), mod, kaç doğru, kazanılan puan, çarpan, süre, verdiği cevaplar | Site |

Sayfalarınız zaten varsa ve adları farklıysa (ör. `Sayfa1`, `Sayfa2`, `Sayfa3`), sırasıyla 1. sayfa
kullanıcılar, 2. sayfa yöneticiler, 3. sayfa metinler olarak kullanılır.

### Metinler sayfası: tarih (ya da set adı) en başta

Her satır bir içeriktir. Aynı tarihli satırlar o günün sayfasında toplanır. **C sütunundaki bölüm başlıkları**
günün içindeki başlıklardır ve baştaki sayıya göre sıralanır.

| A: Tarih / set adı | B: Günün Başlığı | C: Bölüm Başlığı | D: Metin / Soru | E: Boşluklar / Şıklar / Cevap | F: Puan | G: Tür |
|---|---|---|---|---|---|---|
| 08.12.2026 | Cumhuriyet ve Milli Marş | 1. Boşluk Doldurma | İstiklal Marşı 1921'de kabul edildi… | `1921 \| Mehmet Akif Ersoy` | 5 | Boşluk |
| | | | Helikopterler havada asılı kalabilir. | `Helikopter` | 5 | Boşluk |
| | | 2. Test | Türkiye'nin başkenti neresidir? | `İstanbul \| *Ankara \| İzmir \| Bursa` | 10 | Test |
| | | 3. Sorular | Suyun kimyasal formülü nedir? | `H2O` | 10 | Soru |
| Genel Kültür | | 1. Test | En büyük gezegen hangisidir? | `Mars \| *Jüpiter \| Satürn` | 10 | Test |

- **Tarih (A):** `08.12.2026`, `8/12/2026` ya da `2026-12-08` yazabilirsiniz. Aynı güne ait alt alta satırlarda
  A'yı boş bırakabilirsiniz: üstteki tarih geçerlidir.
- **Set adı (A):** tarih yerine bir ad (`Genel Kültür`, `İngilizce Kelimeler`) yazarsanız o satırlar takvimden
  bağımsız bir **set** olur ve sitede **🎯 Serbest** menüsünde görünür. Katılımcı setleri istediği gün çözer.
- **Günün Başlığı (B):** o tarihin başlığı. Günün herhangi bir satırına bir kez yazmanız yeter. Siteden başlığı
  değiştirirseniz o günün bütün satırları birlikte güncellenir.
- **Bölüm Başlığı (C):** ör. `1. Boşluk Doldurma`, `2. Test`, `3. Sorular`. Baştaki sayı sırayı belirler.
  Boşsa aynı gündeki üst satırın bölümü geçerlidir.
- **Boşluk doldurma:** D metin; E'deki boşluklar ` | ` ile ayrılır (`Ankara | 1923`). F = boşluk başına puan.
  Boşluk bir kelimenin parçası da olabilir: metinde `Helikopterler` varken E'ye `Helikopter` yazarsanız
  katılımcı `Helikopter___ler` görür, yalnızca "Helikopter"i yazar.
- **Test (çoktan seçmeli):** D soru; E şıklar ` | ` ile ayrılır, **doğru şıkkın başına `*`** konur:
  `İstanbul | *Ankara | İzmir | Bursa`. 2 ile 8 arası şık olur; şıkların başına `A)` `B)` yazmanıza gerek yok
  (yazarsanız atılır). F = sorunun puanı. Doğru şık işaretli değilse soru katılımcılara gösterilmez ve yönetim
  panelinde uyarı çıkar.
- **Soru:** D soru, E cevap (birden fazla kabul edilecekse ` | ` ile ayırın; ilki asıl cevap). F = soru puanı.
- Elle eklerken A–F yeterli. G (Tür) boşsa kendiliğinden anlaşılır: E'de `*` ile işaretli şık varsa test;
  E'deki her parça D'de geçiyorsa boşluk doldurma; değilse soru. İsterseniz G'ye `Boşluk`, `Test` ya da `Soru` yazın.
- Başında 0 olan şifreleri (`0123`) hücreye `'0123` diye yazın, yoksa E-Tablo sıfırı siler.

> **Başlıklandırma kaldırıldı:** Eski sürümde eklenmiş "Başlıklandırma" satırları silinmez; sitede **soru**
> olarak görünür (paragraf soru, başlık cevap olur). İsterseniz bu satırları silebilir ya da teste çevirebilirsiniz.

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
2. **➕ Yeni Ekle**. Önce nereye ekleneceğini seçin: **📅 Takvim günü** (bir tarihin sayfası) ya da
   **🎯 Serbest set** (takvimden bağımsız; set adını yazın, ör. `Genel Kültür`; var olan setler listede çıkar).
   Sonra ortak alanları doldurun: **Tarih** (bugün hazır gelir) ya da **Set adı**, **Günün Başlığı**,
   **Bölüm Başlığı** ve **Puan**. O tarihte (sette) içerik varsa günün başlığı ve bölüm kendiliğinden dolar; altta
   kaç içerik olduğu yazar. Tarih ya da set adı boşsa kaydedilmez.
3. Türü seçin:
   - **✏️ Boşluk Doldurma:** metni yapıştırın → **İşaretlemeye Geç**.
     - **Kelimenin tamamı:** kelimeye tıklayın / dokunun.
     - **Harf harf (kelimenin bir kısmı ya da birkaç kelime):** bilgisayarda fareyle harflerin üzerinden sürükleyin;
       telefonda harfe **basılı tutun** (kısa bir titreşim olur), parmağınızı kaydırarak harf harf seçin, bırakın.
       Seçerken üstte seçilen yazı görünür. Parmağı hemen kaydırırsanız sayfa kayar, işaretleme olmaz.
     - **İnce ayar:** işaretli yere dokunun; çıkan çubukta **Başı ◀ ▶** ve **Sonu ◀ ▶** ile boşluğu harf harf
       daraltıp genişletin (ör. `Helikopterler` → `Helikopter`), **🗑️ Kaldır** ile silin, **✓ Tamam** ile kapatın.
     - **👁️ Katılımcı Önizlemesi** ile nasıl görüneceğine bakın.
   - **🔘 Test:** soruyu ve şıkları yazın (başta 4 şık; **➕ Şık ekle** ile 8'e kadar, ✕ ile silin; Enter sonraki
     şıkka geçer). Doğru şıkkın solundaki daireyi işaretleyin. Bölüm kendiliğinden `2. Test` olur.
   - **❓ Soru-Cevap:** tek soru ve cevabı.
   - **📋 Toplu Ekle:** *Soru-Cevap* için her satıra `Soru = Cevap` (Excel'den iki sütun yapıştırılabilir).
     *Test* için soruyu yazıp altına şıkları `A) …`, `B) …` diye sıralayın; doğrusunun başına `*` koyun ya da
     şıklardan sonra `Cevap: B` yazın. Excel'den `Soru | A | B | C | D | Cevap harfi` sütunları da yapıştırılabilir.
     Altta kaç sorunun hazır olduğu ve atlanacak bozuk sorular görünür.
4. **✅ Onayla ve Kaydet** → "Metinler" sayfasına yeni satır yazılır; katılımcılar hemen görür. Tarih, günün başlığı ve
   bölüm bir sonraki içerik için hazır kalır; aynı güne art arda ekleyebilirsiniz.
- **📅 Günler ve İçerikler** sekmesi içerikleri gün gün ve bölüm bölüm gösterir. **▶ Aç** günü katılımcı gibi açar
  (yönetici denemesi puan yazmaz), **➕ Bu güne ekle** o güne içerik ekler, ✏️ düzenler, 🗑️ siler.
- **🕒 Son Kayıtlar** ve **🏆 Puanlar** sekmeleri E-Tablodaki bilgileri gösterir.

### Hesap açma (katılımcılar kendi hesabını açar)
- Giriş ekranında **🎓 Katılımcı** sekmesinin altındaki **Hesap oluşturun** bağlantısı açar: ad soyad, kullanıcı adı,
  şifre ve şifre tekrarı istenir. Hesap açılınca katılımcı hemen giriş yapmış olur.
- Bilgiler **Kullanıcılar** sayfasına yeni bir satır olarak yazılır: kullanıcı adı, şifre (açık), ad soyad,
  `Aktif` ve kayıt tarihi. **Şifresini unutan olursa** B sütunundan bakıp söyleyebilir ya da değiştirebilirsiniz.
  Giriş ekranında da "Şifrenizi unuttuysanız yöneticinize başvurun." yazar.
- Kurallar: kullanıcı adı 3–30 karakter, boşluksuz (harf, rakam, `.` `_` `-`); büyük/küçük harf ve Türkçe karakter
  farkı yok sayılır (`Ayşe` ile `ayse` aynı kişidir), alınmış ad ikinci kez alınamaz. Şifre en az 4 karakter.
- **Yöneticiler siteden hesap açamaz.** Hesap Oluştur yalnızca katılımcı hesabı açar; Yöneticiler sayfasının adlarını,
  `admin`, `yonetici` gibi adları da alamaz. Birini yönetici yapmak için onu **Yöneticiler** sayfasına siz yazarsınız.
- `Code.gs`'nin başındaki ayarlar:
  - `KAYIT_ACIK = false` → Hesap Oluştur kapanır; hesapları yalnız siz eklersiniz.
  - `YENI_HESAP_ONAYLI = false` → yeni hesaplar `Onay Bekliyor` yazılır; siz D sütununu `Aktif` yapınca girebilirler.
  - `SIFRE_EN_AZ` (en kısa şifre), `KAYIT_SAATLIK_SINIR` (saatte en fazla kaç hesap; kötüye kullanıma karşı).
- Bir hesabı kapatmak için D sütununa `Pasif` yazın; satırı silseniz de o ad (Puanlar sayfasında kaldığı için) başkası tarafından alınamaz.

### Katılımcı
Ana sayfada günler takvim kartları olarak sıralanır (en yeni gün en üstte, bugünün kartı işaretli). Her kartta
günün başlığı, bölümleri ve ilerlemesi görünür. Gün açılınca o günün bütün bölümleri sırayla tek sayfadadır.
Mod sayfanın üstünden seçilir ve bütün güne uygulanır (son seçilen mod hatırlanır):

| Mod | Ne yapar | Puan |
|---|---|---|
| 👁️ **Ezber Modu** (geliştirici modu) | Boşluğa ya da gizli cevaba dokununca cevap açılır; testte doğru şık yeşil yanar. **▶ Sıradakini Aç** (ya da boşluk tuşu) cevapları sırayla açar; **Tümünü Göster** hepsini açar. | Yok |
| ✍️ **Yazarak** | Boşluklara yazar, testte şıkkı seçer (klavyede A–H ya da 1–8 tuşları), her içeriğin altında **Kontrol Et** der. Enter sonraki kutuya geçer. **💡 İpucu** harf harf gösterir; testte **½ Yarı Yarıya** yanlış şıklardan biri dışında hepsini eler. | Tam |
| 🧩 **Sürükle-Bırak** | Cevap parçalarını (yapboz gibi) boşluklara sürükler ya da dokunarak yerleştirir. Araya yanıltıcı parçalar karışır; soruda cevabın kelimeleri sıralanır. Testler bu modda da şık seçilerek çözülür. | Yarım (test tam) |

- Sayfanın sonundaki **Tümünü Kontrol Et** henüz kontrol edilmemiş bütün içerikleri tek seferde kontrol eder
  (boş bırakılanlar atlanır). Altta günün özeti çıkar: kaç içerik kontrol edildi, bu günden kaç puan kazanıldı.
- Kontrolden sonra doğrular yeşil, yanlışlar kırmızı olur. **🎯 Yanlışları Tekrarla** doğruları kilitler, yalnız
  yanlışları yeniden sorar; **👁️ Doğru Cevapları Göster** yanlışların doğrusunu yanına yazar.
  **Günü Baştan Çöz** bütün günü sıfırlar, **Sonraki gün ▶** takvimde bir sonraki güne geçer.
- Ana sayfadaki **⏰ Tekrar Zamanı** filtresi tekrar edilmesi gereken günleri gösterir. Aralıklı tekrar
  1, 2, 4, 7, 15 ve 30 gün arayla yapılır; tam çözülemeyen içerik ertesi gün yeniden gelir.

### 🎯 Serbest Çalışma (takvimden bağımsız puan)
Üst menüdeki (telefonda alt menüdeki) **🎯 Serbest** sekmesi:
- **🎲 Karışık Tur:** kaç içerik (10 / 20 / 30), hangi tür (hepsi, boşluk, test, soru) ve kaynak (günler + setler ya da
  yalnız setler) seçilir, **Turu Başlat** denir. İçerikler bütün günlerden ve setlerden seçilir: önce tekrar zamanı
  gelenler, sonra hiç çalışılmamışlar, sonra en zayıf olanlar. Tur bitince **🎲 Yeni Tur** ile devam edilir.
- **📁 Setler:** E-Tablonun A sütununa tarih yerine ad yazılmış içerikler. Setler arasında ◀ ▶ ile geçilir.
- Puan kuralları aynıdır: her içerik 12 saatte bir puan kazandırır, seri çarpanı burada da işler.

### Aa Okuma ayarları
Üst çubuktaki **Aa** düğmesi: yazı tipi (**Atkinson Hyperlegible** önerilen, Nunito ya da cihazın yazısı), yazı boyutu
(4 kademe) ve **geniş harf aralığı**. Seçim o cihazda hatırlanır.

---

## 4. Puanlama (Code.gs'nin başından değiştirilebilir)

- Her doğru boşluk = F sütunundaki puan. Soru ve test = F puanı.
- **Sürükle-Bırak ×0,5**, **ipucu alınan boşluk ×0,5**, **testte Yarı Yarıya ×0,5**. Testin puanı moddan etkilenmez.
- **Seri çarpanı (puanlar katlanır):** art arda her tam doğru çözümde çarpan ×0,25 artar:
  ×1 → ×1,25 → ×1,5 → … en fazla **×3**. Bir yanlış seriyi sıfırlar. **Tümünü Kontrol Et** ile kontrol edilen
  içerikler sayfadaki sırayla sayılır; bir günü baştan sona doğru çözmek seriyi büyütür.
- Aynı içerikten 12 saat içinde bir kez tam puan alınır. Bu sürede tekrar çözülürse yalnızca önceki en iyi
  sonucu geçen kısım puanlanır (tekrar etmek serbest; puan şişirilemez).
- **Testte** 12 saat içinde yalnızca **ilk deneme** puan alır: yanlış şıktan sonra doğrusunu seçmek puan
  kazandırmaz ve seriyi büyütmez (şıkları tek tek deneyerek puan toplanamaz). Tekrar çözmek yine serbesttir.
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

## 6. Yazı tipi: ezber için bilimsel olarak ne biliniyor?

Kısaca: **hiçbir yazı tipinin ezberi doğrudan artırdığı güvenilir biçimde gösterilmedi.** Bu yüzden sitede
"ezber yazı tipi" yerine **okunaklılığı** en yüksek seçenek kullanılıyor: **Atkinson Hyperlegible Next**.

- **Okuması zor yazılar (Sans Forgetica) işe yaramıyor.** "Zorlaştırınca daha iyi hatırlanır" fikriyle yapılan
  Sans Forgetica, büyük ön kayıtlı deneylerde hatırlamayı artırmadı (Taylor ve ark., 2020, *Memory*; Geller ve ark.,
  2021; Huff ve ark., 2022). Bir meta-analiz de okuması zor yazının etkisini sıfıra yakın buldu
  (Xie ve ark., 2018, *Educational Psychology Review*).
- **Büyük yazı "daha iyi öğrendim" hissi verir, ama hatırlamaya etkisi küçüktür** (Rhodes ve Castel, 2008;
  2021 tarihli bir meta-analiz). Boyutu okuma rahatlığı için seçin.
- **Disleksi yazı tipleri** (OpenDyslexic, Dyslexie) disleksili okurlarda bile okumayı hızlandırmadı (Wery ve
  Diliberto, 2017; Kuster ve ark., 2018; 2026 meta-analizi). **Harf aralığını genişletmek** ise disleksili
  çocuklarda okumayı hızlandırdı ve hataları azalttı (Zorzi ve ark., 2012, *PNAS*): bu yüzden **Aa → Geniş harf
  aralığı** seçeneği var.
- **Satır uzunluğu ve satır aralığı:** çok uzun satırlar okumayı zorlaştırır; metin alanı ~70 karakterle sınırlı.
- **Atkinson Hyperlegible** (Braille Enstitüsü) benzer harfleri (I l 1, O 0, b d) ayırt etmeyi kolaylaştırmak için
  tasarlandı; az gören okurlar için geliştirildi. Bunun ezberi artırdığına dair çalışma yok, ama yanlış okunan harf
  yanlış ezberlenir: amaç bu hatayı azaltmak. Türkçe harflerin hepsi (ç ğ ı İ ö ş ü â î û) yazı tipinde var.

## 7. Güvenlik notları

- Şifreler E-Tabloda açık yazılır (unutanlara bakabilesiniz diye); E-Tabloyu kimseyle paylaşmayın.
  Katılımcılara başka sitelerde kullandıkları şifreyi kullanmamalarını söyleyin.
- Hesap Oluştur yalnızca katılımcı hesabı açar; yönetici yetkisi yalnızca Yöneticiler sayfasına sizin yazdığınız kişilerdedir. Şifre değişince o kişinin açık oturumları kapanır.
- 15 dakikada 8 hatalı denemeden sonra o kullanıcı adıyla giriş 15 dakika kapanır.
- Ezber ve sürükle-bırak modları için cevaplar katılımcının tarayıcısına gelir; puanı ise her zaman sunucu
  (Code.gs) hesaplar, tarayıcıdan puan gönderilemez.
- Katılımcının yazdığı cevaplar E-Tabloya formül olarak değil, düz yazı olarak kaydedilir.

---

## Önizleme ve geliştirme

- `onizleme.html`'yi tarayıcıda açın: Google'a bağlanmaz, örnek verilerle (bugün, dün, 3 gün önce ve
  "Genel Kültür", "İngilizce Kelimeler" setleri) çalışır.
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
