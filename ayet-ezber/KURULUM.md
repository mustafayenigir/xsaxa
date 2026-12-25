# Ayet Ezber Sitesi: Blogger teması + Google E-Tablo

Bölüm bölüm, ayet ayet ezber sitesi. İçeriği siz E-Tabloya yazarsınız (**1. kademe = Bölüm**, **2. kademe = Ayet**,
**İçerik**). Katılımcı bir bölüme dokunur, ezberleyeceği ayet aralığını işaretler ve üç çalışmadan birini seçer:

| Çalışma | Ne yapar |
|---|---|
| 🧩 **Boşlukları doldurun** | Boşluğa uygun kelimeyi seçin. Cümleyi tamamlamaya çalışın! |
| 🔀 **Kelime Sıralaması** | Kelimeleri doğru sıraya göre düzenleyin. Metnin tamamını ezberlemeye çalışın! |
| ✍️ **Cümleyi tamamlayın** | Metnin tamamına bakmadan yazarak mükemmel bir şekilde öğrenin! |

**Puan ve liderlik sıralaması yoktur.** Her çalışmanın sonucu katılımcının **🕒 Çalışmalarım** sayfasına ve
E-Tablodaki **Çalışmalar** sayfasına yazılır. Yönetici, "Boşlukları doldurun"da hangi kelimelerin boşluk olacağını
sitede harf harf seçer.

**Tekrar sistemi:** her katılımcının her ayeti bir renktedir: ⚪ yeni · 🔴 her gün · 🟠 3 günde bir · 🟡 haftada bir ·
🟢 ayda bir. Site her gün **📅 Bugünün Tekrarı**'nı hazırlar: önce ilk defa çalışılacak ayetler, sonra tekrar günü
gelenler (🔴 → 🟢). Katılımcı **▶ Başla** der: okur → çalışır → renklerin nasıl değiştiğini görür → **Devam et**.
İsteyen ayeti ezberden yazıp **⭐** kazanır. Her gün çalışanın **🔥 serisi** artar. Ayrıntılar aşağıda
([Tekrar sistemi](#tekrar-sistemi-renkler)).

**Sınav (Google Form):** sınavı katılımcı sitede çözer (boşluklar seçerek ya da yazarak, yazılı sorular). Cevap önce
size gelir; inceleyip **📝 Formu doldurulmuş aç** dersiniz, Google Form yeni sekmede dolu açılır, **Gönder**'e siz
basarsınız. Sınavı **yalnızca ☑ işaretlediğiniz kişiler** görür; diğerlerinin menüsünde sınav hiç çıkmaz ve
tarayıcılarına sınavla ilgili hiçbir bilgi gitmez. Ayrıntılar: [Sınav](#sınav-google-form).

Sitenin adı **blogunuzun başlığından** gelir (Blogger ▸ Ayarlar ▸ Temel ▸ Başlık). Ana sayfanın en üstündeki büyük
başlık ise E-Tablodaki **Ayarlar** sayfasındaki **Üst Başlık** satırından gelir.

| Dosya | Ne işe yarar |
|---|---|
| `blogger-tema.xml` | Blogger'a yüklenecek tema. Apps Script adresiniz (`…AKfycbwVil…/exec`) içinde yazılı. |
| `apps_script/Code.gs` | E-Tablonun sunucu kodu |
| `E-Tablo-Sablonu.xlsx` | E-Tablonun sayfaları, başlıkları ve örnek satırları (Google E-Tablolar'a yüklenebilir) |
| `onizleme.html` | Google'a bağlanmadan tarayıcıda deneme (demo). Katılımcı: `ogrenci / 1234` (sınavı görür), `elif / 1234` (sınavı görmez), yönetici: `yonetici / 1234`. Demodaki Google Form sahtedir. |
| `kaynak/`, `araclar/` | Temanın parçaları, derleme ve test dosyaları |

---

## 1. E-Tablo ve Apps Script

1. **E-Tabloyu hazırlayın.** İki yol var:
   - `E-Tablo-Sablonu.xlsx`'i Google Drive'a yükleyin → sağ tık → **Birlikte aç → Google E-Tablolar**.
     (Örnek içerik, örnek katılımcı ve yönetici satırlarıyla gelir.)
   - Ya da kendi E-Tablonuzu kullanın: sayfaları birazdan **Kurulumu yap** düğmesi oluşturur.
2. E-Tabloda **Uzantılar → Apps Script**. Size verdiğim adres (`…AKfycbwVil…/exec`) **bu E-Tablonun** Apps Script
   projesine ait olmalı. Başka bir projeye aitse o projeyi açın. Projedeki kodun tamamı bu kodla değişir.
3. `Code.gs` içindekileri silin, bu klasördeki `apps_script/Code.gs`'nin **tamamını** yapıştırın → **Kaydet** (💾).
4. **Kurulum düğmesi:** E-Tablo sekmesine dönün ve sayfayı **yenileyin**. Üst menüde (Yardım'ın yanında)
   **🧠 Ezber** çıkar → **Kurulumu yap (sayfaları oluştur)**. İlk seferde Google izin ister:
   *Devam → hesabınızı seçin → Gelişmiş → (güvenli değil) sayfasına git → İzin ver*. Sonra bir kez daha
   **Kurulumu yap** deyin. "✅ Kurulum tamam" penceresi çıkar.
   - Var olan sayfalara ve içlerindeki yazılara dokunulmaz; yalnızca eksik sayfalar ve başlıklar eklenir.
     İstediğiniz kadar basabilirsiniz.
   - Kendi içerik sayfanız varsa (başlığında `1. kademe`, `2. kademe`, `içerik` yazan) o sayfa tanınır ve
     **İçerik** sayfası olarak kullanılır; yenisi açılmaz.
   - **🧠 Ezber → İçeriği denetle** bölümleri, ayet sayılarını ve E-Tablodaki sorunları gösterir.
   - Menü çıkmıyorsa betik E-Tabloya bağlı değildir (ayrı bir Apps Script projesidir). O zaman `Code.gs`'nin
     başındaki `E_TABLO_KIMLIGI` satırına E-Tablonun adresindeki `/d/` ile `/edit` arasındaki kimliği yazın;
     Apps Script'te üstteki işlev listesinden `kurulum`'u seçip **Çalıştır**'a basın.
   - **Eski sürümden güncelliyorsanız:** yeni `Code.gs`'yi yapıştırıp kaydettikten sonra **Kurulumu yap**'a bir kez
     basın: Ayarlar'a üç yeni satır (Kutu Aralıkları, Günlük Yeni Ayet, Günlük En Çok Tekrar) eklenir, İlerleme
     sayfası yeni düzene (renk sütunları) taşınır. Basmasanız da site ilk çalışmada İlerleme'yi kendisi taşır.
     Eski çalışmalar kaybolmaz: son sonucu %90 ve üstü olan ayetler 🟠, diğerleri 🔴 olarak başlar.
   - **Sınav özelliği için yeni izin (2.1 sürümü):** site, Google Formunuzun sorularını okumak için "dış hizmete
     bağlanma" izni ister. Yeni kodu yapıştırdıktan sonra **🧠 Ezber → Kurulumu yap**'a basın; Google yeniden izin
     sorar (*Devam → hesabınız → Gelişmiş → … sayfasına git → İzin ver*). Listede **"Harici bir hizmete bağlanma"**
     satırı görünür. İzin vermeden dağıtırsanız **🔄 Formu oku** çalışmaz. Kurulum 4 yeni sayfayı da ekler
     (Sınavlar, Sınav Soruları, Sınav Kişileri, Sınav Cevapları).
5. **Dağıtın:** Apps Script'te **Dağıt → Dağıtımları yönet → kalem (Düzenle) → Sürüm: Yeni sürüm → Dağıt.**
   Ayarlar: *Şu kullanıcı olarak yürüt: Ben*, *Erişimi olan: Herkes*. Adres (…/exec) aynı kalır.
   **Kodu her değiştirdiğinizde bu adımı yeniden yapın**; yapmazsanız site eski kodla çalışır.
   - Hiç dağıtım yoksa: **Dağıt → Yeni dağıtım → Tür: Web uygulaması** → aynı ayarlar → Dağıt.
     Çıkan adres farklıysa `blogger-tema.xml` içindeki `API_URL:` satırına yeni adresi yazın.
6. Adresi tarayıcıda açın: `{"ok":true,"servis":"ayet-ezber",…}` görmelisiniz.
7. **Yöneticiler** sayfasına kendinizi yazın (A: kullanıcı adı, B: şifre). Şablondaki `BURAYI-DEGISTIRIN`
   şifresini mutlaka değiştirin.
8. **Ayarlar** sayfasında **Üst Başlık** (ve isterseniz **Alt Başlık**) satırının B sütununu doldurun. Tekrar
   sisteminin üç ayarı da buradadır (aşağıdaki tabloya bakın); değiştirmezseniz varsayılanlar geçerlidir.
9. **İçerik** sayfasına içeriğinizi yazın (şablondaki örnek satırları silebilirsiniz).

### Sayfalar (1. satır başlıktır, bilgiler 2. satırdan başlar)

| Sayfa | Sütunlar | Kim doldurur |
|---|---|---|
| **Ayarlar** | A: Ayar · B: Değer · C: Açıklama. Satırlar: **Üst Başlık**, **Alt Başlık**, **Kutu Aralıkları (gün)**, **Günlük Yeni Ayet**, **Günlük En Çok Tekrar** | Siz (yalnız B sütunu) |
| **İçerik** | A: **Bölüm** (1. kademe) · B: **Ayet** (2. kademe) · C: **İçerik** · D: Boşluklar · E: Konumlar | A–C siz, D–E site |
| **Kullanıcılar** | A: Kullanıcı adı · B: Şifre · C: Ad Soyad · D: Durum · E: Kayıt tarihi | Katılımcı kendisi (Hesap Oluştur) ya da siz |
| **Yöneticiler** | A: Yönetici kullanıcı adı · B: Şifre · C: Ad Soyad | **Yalnızca siz** |
| **Çalışmalar** | Tarih · Kullanıcı · Ad · Bölüm · Ayetler · Çalışma · Doğru · Toplam · Başarı % · Süre (sn) · Ayrıntı | Site |
| **İlerleme** | Kullanıcı · Ad · Çalışma sayısı · Çalışılan ayet · 🔴 · 🟠 · 🟡 · 🟢 · ⭐ Ezberden yazdı · 🔥 Seri · En uzun seri · Son çalışma · (M ve sonrası otomatik) | Site |
| **Sınavlar** | A: Sınav adı · B: Form bağlantısı · C: Durum (**Açık** / Kapalı) · D: Açıklama · E: Form bilgisi · F: Oluşturma | Siz ya da site (E–F site) |
| **Sınav Soruları** | Sınav · Sıra · Tür (Boşluk / Soru) · Cevaplama (Seçerek / Yazarak) · Bölüm · Ayet · Soru · Metin · Kabul edilen cevaplar · Çeldiriciler · Boşluklar · Konumlar | Siz ya da site (sitede seçmek kolaydır) |
| **Sınav Kişileri** | A: Kullanıcı adı · B: İsim · C: Soyad · D: Bölge · E: Takım · **F ve sonrası: her sınava bir ☑ sütunu** (başlık = sınav adı) | Siz ya da site |
| **Sınav Cevapları** | Tarih · Sınav · Kullanıcı · İsim · Soyad · Bölge · Takım · Doğru (öneri) · Durum · Durum tarihi · Cevaplar · Veri | Site |

### Ayarlar sayfası

| A: Ayar | B: Değer (örnek) | Ne yapar |
|---|---|---|
| Üst Başlık | `Ayet Ayet Ezber` | Ana sayfanın en üstündeki büyük başlık |
| Alt Başlık | `Bölümü seçin, …` | Üst başlığın altındaki küçük yazı (isteğe bağlı) |
| Kutu Aralıkları (gün) | `1, 3, 7, 30` | 🔴 🟠 🟡 🟢 ayetler kaç günde bir tekrar edilsin. Dört sayı, virgülle (ör. `1, 2, 5, 15`). Hücreye `'1, 3, 7, 30` diye yazarsanız E-Tablo onu tarihe çevirmez |
| Günlük Yeni Ayet | `3` | Bugünün Tekrarı'na her gün en çok kaç yeni (ilk defa) ayet gelsin. `0` = yeni ayet gelmez |
| Günlük En Çok Tekrar | `30` | Bugünün Tekrarı'nda en çok kaç tekrar ayeti olsun; fazlası ertesi güne kalır |

Satırlar yoksa **Kurulumu yap** ekler. Yanlış bir değer yazılırsa site varsayılanı kullanır.

### İçerik sayfası

| A: Bölüm (1. kademe) | B: Ayet (2. kademe) | C: İçerik |
|---|---|---|
| 1 | 1 | Rahmân ve Rahîm olan Allah'ın adıyla. |
| 1 | 2 | Hamd, âlemlerin Rabbi Allah'a mahsustur. |
| … | … | … |
| 1 | 7 | Kendilerine nimet verdiğin kimselerin yolunu; … |
| 2 | 1 | Elif Lâm Mîm. |
| 2 | 2 | O kitap (Kur'an); onda asla şüphe yoktur. … |

- **Bölüm (A):** `1`, `2`, `3`… (sitede "1. Bölüm" yazar) ya da bir ad (`Fatiha`, `Bakara`). Aynı bölümün alt alta
  satırlarında boş bırakabilirsiniz: üstteki geçerlidir. Bölümler sitede E-Tablodaki sırayla görünür.
- **Ayet (B):** `1`, `2`, `3`… Boşsa bir önceki ayetin bir fazlası sayılır. Aynı bölümde aynı ayet iki kez yazılırsa
  ikincisi atlanır ve yönetici panelinde uyarı çıkar.
- **İçerik (C):** o ayetin metni. Arapça da yazabilirsiniz (sağdan sola doğru görünür). C'si boş satırlar görünmez.
- **Alt satıra geçmek için `/`:** içerikte `/` yazdığınız yerde sitede alt satıra geçilir (Enter gibi); `/` işaretinin
  kendisi görünmez. Örneğin `kutsalların / Ve yeryüzünde` sitede iki satır olur:
  > kutsalların<br>Ve yeryüzünde

  Bu, bütün ekranlarda geçerlidir: seçilen ayetlerin metni, "Boşlukları doldurun", "Cümleyi tamamlayın" (sonuçtaki
  karşılaştırma ve ilk harf ipucu da satır satır görünür). **Kelime Sıralaması**'nda dizilen ayet de satır satır
  görünür. Katılımcı yazarken `/` ya da Enter kullanmak zorunda değildir; puanlamada önemsizdir.
  Yönetici boşluk seçerken `/` soluk görünür ve satır orada biter. E-Tablo hücresinde Alt+Enter ile alt satıra
  geçmeniz de aynı işi görür.
- **Boşluklar (D) ve Konumlar (E):** yönetici sitede boşluk seçince site yazar. D'ye elle de yazabilirsiniz
  (`Hamd | Rabbi`): site kelimeleri metinde kendisi bulur. Boş bırakılan ayetlerde site boşlukları kendisi seçer
  (en az 3 harfli kelimelerin yaklaşık dörtte biri, her çalışmada farklı).
- Bir ayetin **metnini değiştirirseniz** o ayetin boşluklarını sitede yeniden seçin (eski konumlar yeni metne uymayabilir;
  site bulamadığı boşluk için uyarı gösterir).

### Tekrar sistemi (renkler)

Her katılımcının her ayeti bir **renkte** (kutuda) durur. Renk, ayetin ne sıklıkla tekrar edileceğini gösterir:

| Renk | Ne zaman tekrar | Çalışma |
|---|---|---|
| ⚪ Yeni | henüz çalışılmadı | 🧩 Boşlukları doldurun · 🔊 3 kez sesli okuma |
| 🔴 Kırmızı | her gün | 🧩 Boşlukları doldurun · 🔊 3 kez sesli okuma |
| 🟠 Turuncu | 3 günde bir | 🔀 Kelime Sıralaması |
| 🟡 Sarı | haftada bir | 🔀 Kelime Sıralaması |
| 🟢 Yeşil | ayda bir | 🔀 Kelime Sıralaması |
| ⭐ | ezberden yazıldı (en üst mertebe) | ✍️ Cümleyi tamamlayın (isteğe bağlı) |

- **İlk çalışma:** ayet 🔴 olur, ertesi gün tekrar gelir.
- **Tekrar günü gelmiş** ayet (⏰): %90 ve üstü → **bir üst renk** · %60–89 → **bir alt renk** · %60 altı → **🔴**.
- **Tekrar günü gelmeden** yapılan çalışma (ör. bölümden kendi seçtiği aralık): iyi sonuç rengi yükseltmez (ezber
  aralığı korunsun diye), düşük sonuç yine düşürür.
- **⭐ Ezberden yazma isteğe bağlıdır.** Sonuç ekranında **✍️ Ezberden yaz, ⭐ kazan** çıkar. %90 ve üstü ayete ⭐
  kazandırır; düşük sonuç rengi düşürmez. Ayet 🔴'ye düşerse ⭐ silinir (yeniden kazanılabilir).
- **📅 Bugünün Tekrarı:** her gün şu sırayla hazırlanır: 🆕 ilk defa → 🔴 → 🟠 → 🟡 → 🟢. Her grubun içindeki sıra her
  gün farklıdır (gün içinde aynı kalır). Yeni ayetler en son çalışılan bölümden sırayla seçilir. Tekrarlar birikmişse
  (Günlük En Çok Tekrar dolduysa) o gün yeni ayet eklenmez.
- **Akış:** 📖 önce okuyun (yeni ve 🔴 ayetlerde **🔊 Sesli okudum (1/3)** sayacı) → **Devam et** → çalışma → sonuçta
  renk değişimleri (ör. 🟠 → 🟡) → **Devam et** → sıradaki grup → **Bugünlük tamam 🎉**.
- **🔥 Seri:** o gün en az bir çalışma tamamlanırsa seri sürer; bir gün atlanırsa sıfırdan başlar. Seriyi yalnızca
  katılımcı (ve gözünden bakan yönetici) görür.
- Gün, E-Tablonun saat dilimine göre (`SAAT_DILIMI`, varsayılan İstanbul) gece yarısı değişir.

---

## 2. Blogger

1. blogger.com → blogunuz → **Tema** → *Özelleştir* yanındaki **▾** → **Yedekle** (eski temanızı indirin).
2. Yine **▾ → HTML'yi düzenle** → içindekilerin hepsini silin → `blogger-tema.xml`'in tamamını yapıştırın → **Kaydet** (💾).
   (Ya da **▾ → Geri yükle** ile dosyayı doğrudan seçin.)
3. **Ayarlar → Temel → Başlık**: sitenin adı buradan gelir.
4. Blogunuzu açın: giriş ekranı gelir. Telefonda farklı görünürse **Tema → ▾ → Mobil ayarlar → Masaüstü**.

> Kaydederken Blogger bir hata gösterirse mesajın tam metnini bana iletin.

Temanın başındaki ayarlar (`blogger-tema.xml` içinde, `AYAR` bölümü):
- `API_URL`: Apps Script adresi (hazır yazılı).
- `SITE_ADI`: boşsa blog başlığı kullanılır.
- `SLOGAN`: giriş ekranındaki kısa yazı.
- `CELDIRICI_SAYISI`: "Boşlukları doldurun"da doğru kelimelere eklenen yanıltıcı kelime sayısı (varsayılan 2; 0 = yok).

---

## 3. Kullanım

### Katılımcı
1. **Hesap oluşturun** (giriş ekranında, Katılımcı sekmesinin altında) ya da size verilen hesapla giriş yapın.
2. Ana sayfada en üstte **Üst Başlık**, altında **📅 Bugünün Tekrarı** kartı vardır: bugün kaç ayetin beklediği,
   renklere göre dağılımı ve **🔥 seri**. **▶ Başla** ile günün çalışmasına girilir, **📋 Listeyi gör** ile bugün
   çalışılacak ayetler gruplar hâlinde görünür (menüdeki **📅 Bugün** de aynı listeyi açar). Altında **📖 Bölümler**
   kartları: ayet sayısı, renklerin dağılımı, bugün tekrarı gelen (⏰) ayet sayısı ve ayet ayet renkli noktalar.
   Daha önce çalıştıysa **Kaldığınız yerden devam edin** kartı da çıkar.
3. Bir bölüme dokunun. Ayet numaraları kutucuk olarak sıralanır:
   - **Önce ilk ayete, sonra son ayete dokunun**: aradaki ayetler seçilir (ör. 2'ye sonra 5'e → 2–5. ayetler).
     Ters sırada dokunmak da olur. **Tümü** bütün bölümü, **Temizle** seçimi siler. Son seçim hatırlanır.
   - Kutucuk renkleri: ⚪ yeni · 🔴 · 🟠 · 🟡 · 🟢 (yukarıdaki tekrar sistemi). ⏰ tekrar günü geldi, ⭐ ezberden yazıldı.
     Kutucuğun üzerine gelince bir sonraki tekrar günü yazar.
   - Altta seçilen ayetlerin metni görünür; **🙈 Metni gizle** ile kapatıp kendinizi deneyebilirsiniz.
4. Çalışma türünü seçin:
   - **🧩 Boşlukları doldurun:** metindeki boşluklar sırayla seçilir; alttaki kutudan doğru kelimeye dokunun.
     Yanlışta kelime sallanır. İki yanlıştan sonra **💡 Göster** öne çıkar. Başka bir boşluğa dokunarak sırayı
     değiştirebilirsiniz. İlk denemede doğru bilinen boşluklar "doğru" sayılır.
   - **🔀 Kelime Sıralaması:** seçilen ayetler sırayla gelir; her ayetin kelimeleri karışık olarak alttaki kutuda
     durur. Ayetin ilk kelimesinden başlayarak sıradaki kelimeye dokunun; kelime yukarıda ayetin yerine dizilir.
     Yanlış kelime sallanır; iki yanlıştan sonra **💡 Sıradakini göster** öne çıkar. Ayet tamamlanınca bir sonraki ayete
     geçilir. Aynı kelime ayette iki kez geçiyorsa hangisine dokunulduğu önemsizdir. Çok uzun ayetler (18 kelimeden
     fazla) satır, cümle ya da virgül sonlarından parçalara bölünür. İlk denemede doğru seçilen kelimeler "doğru" sayılır.
   - **✍️ Cümleyi tamamlayın:** her ayeti bakmadan yazın, **✅ Kontrol et** (Ctrl+Enter) deyin. Doğru kelimeler yeşil,
     eksik/yanlışlar kırmızı, fazladan yazılanlar soluk görünür. Büyük/küçük harf, noktalama ve şapkalı harfler
     (â, î, û) önemsenmez. **🔤 İlk harfler** ipucu verir.
5. Sonuç ekranında başarı yüzdesi, ayet ayet sonuçlar, **🎨 Renkler** (her ayetin rengi nasıl değişti) ve **Tekrar
   bakın** kelimeleri görünür. Sonuç **Çalışmalarım**'a kaydedilir. Buradan **🔁 Tekrar dene**, diğer çalışma türlerine
   ya da **↔ Aralığı değiştir**'e geçilir.
6. **🕒 Çalışmalarım:** 🔴 🟠 🟡 🟢 renklerdeki ayet sayıları, ⭐ sayısı, 🔥 seri ve çalışma sayısı; altında gün gün geçmiş
   çalışmalar. Bir çalışmaya dokununca aynı aralık aynı türle yeniden açılır.

Üst çubuktaki **Aa** yazı tipi, boyutu ve harf aralığını; **🌙** gece/gündüz modunu değiştirir (cihazda hatırlanır).

### Yönetici
Giriş ekranında **🛡️ Yönetici** sekmesi → Yöneticiler sayfasındaki kullanıcı adı ve şifre.
- **✏️ Boşluklar:** İçerik sayfasındaki bütün bölümler ve ayetler listelenir. Her ayetin yanında kaç boşluk seçildiği
  ya da **otomatik** yazar. Bir ayete dokunun:
  - **Kelimenin tamamı:** kelimeye tıklayın / dokunun.
  - **Kelimenin bir kısmı ya da birkaç kelime (harf harf):** bilgisayarda fareyle harflerin üzerinden sürükleyin;
    telefonda harfe **basılı tutun**, parmağınızı kaydırarak seçin, bırakın. Parmağı hemen kaydırırsanız sayfa kayar.
  - **İnce ayar:** işaretli yere dokunun → **Başı ◀ ▶**, **Sonu ◀ ▶** ile harf harf daraltıp genişletin
    (ör. `Rahmân'dır` → `Rahmân`), **🗑️ Kaldır**, **✓ Tamam**. **🧽 Temizle** hepsini kaldırır (ayet "otomatik" olur).
  - **💾 Kaydet** ya da **Kaydet ve sonraki ayet →**: E-Tablodaki D ve E sütunlarına yazılır; katılımcılar hemen görür.
  - E-Tabloda içeriği değiştirdiyseniz **🔄 E-Tablodan yenile** deyin.
- **📖 Bölümler:** siteyi katılımcı gibi deneyebilirsiniz. Yönetici denemeleri **kaydedilmez**.
- **👥 Katılımcılar:** her katılımcının renklere göre ayet sayıları (🔴 🟠 🟡 🟢), ⭐ sayısı, çalışma sayısı ve son
  çalışması; altında herkesin son çalışmaları. Henüz çalışmamış katılımcılar da listelenir.
- **👁️ Gözünden bak:** bir katılımcının adına ya da **Gözünden bak** düğmesine dokunun: site onun ekranını onun gördüğü
  gibi açar (Bugünün Tekrarı, renkler, seri, Çalışmalarım). Üstte **👁️ Gözünden bakıyorsunuz · ✕ Çık** şeridi durur.
  Bu sırada yaptığınız denemeler **kaydedilmez**, katılımcının renkleri değişmez. **✕ Çık** Katılımcılar'a döner.

### Hesaplar
- Katılımcı **Hesap oluşturun**'a dokunur: ad soyad, kullanıcı adı, şifre ve şifre tekrarı. Hesap açılınca hemen girer.
- Bilgiler **Kullanıcılar** sayfasına yeni satır olarak yazılır (şifre açık yazılır). **Şifresini unutan olursa**
  B sütunundan bakıp söyleyebilir ya da değiştirebilirsiniz.
- Kurallar: kullanıcı adı 3–30 karakter, boşluksuz (harf, rakam, `.` `_` `-`); büyük/küçük harf ve Türkçe karakter
  farkı yok sayılır (`Ayşe` = `ayse`); alınmış ad ikinci kez alınamaz. Şifre en az 4 karakter.
- **Yöneticiler siteden hesap açamaz.** Hesap Oluştur yalnızca katılımcı hesabı açar; Yöneticiler sayfasındaki adları
  ve `admin`, `yonetici` gibi adları alamaz. Birini yönetici yapmak için **Yöneticiler** sayfasına siz yazarsınız.
- Bir hesabı kapatmak için D sütununa `Pasif` yazın.
- Başında 0 olan şifreleri (`0123`) hücreye `'0123` diye yazın, yoksa E-Tablo sıfırı siler.

### Sınav (Google Form)

**Kim görür?** Bir sınavı yalnızca şu üçü birden doğruysa bir kişi görür: sınavın Durumu **Açık**, kişi
**Sınav Kişileri**'nde o sınavın sütununda **☑** (ya da `Evet`, `x`), sınavda en az bir soru var. Biri eksikse
o kişinin menüsünde **📝 Sınav** hiç çıkmaz; adresi yazsa da açılmaz; sunucu ona sınavla ilgili tek bir bilgi
göndermez. Durum boşsa sınav kapalı sayılır. Aynı anda birden fazla sınav açık olabilir.

**Google Formu hazırlayın**
1. Formun **ilk 4 sorusu her zaman** İsim, Soyad, Bölge, Takım olsun (Kısa yanıt). Site bunları **Sınav Kişileri**'nden
   yazar; katılımcı bunları sitede görmez.
2. **5. soru = sınavın 1. sorusu**, 6. soru = 2. soru, … Bu soruları **Kısa yanıt** ya da **Paragraf** yapın
   (çoktan seçmeli ya da onay kutusu olmaz).
3. Formda **Gönder → 🔗** ile bağlantıyı alın (`…/viewform` ya da `forms.gle/…`). **Düzenleme** (`/edit`) bağlantısı değil.
   - Form "Google'da oturum açılmasını" istiyorsa site soruları okuyamaz. O zaman formda **⋮ → Önceden doldurulmuş
     bağlantı al**, her soruya bir şey yazın, **Bağlantı al** deyin ve o bağlantıyı yapıştırın.

**Sitede (Yönetici → 📝 Sınavlar)**
1. **➕ Yeni sınav:** ad, form bağlantısı, açıklama. Sınav **kapalı** açılır; hazırlarken kimse görmez.
2. **⚙️ Form ve ayarlar → 🔄 Formu oku:** formun soruları okunur ve **Form ↔ sınav eşleşmesi** tablosu çıkar
   (Form 5. soru ↔ Site 1. soru …). Sayılar tutmazsa kırmızı uyarı çıkar ve cevaplarda form açma düğmesi kapanır.
   Formda soru ekleyip çıkarırsanız **🔄 Formu oku**'ya yeniden basın.
3. **❓ Sorular → 🪄 Formdan algıla (en kolayı):** site formdaki sınav sorularını okur ve E-Tablodaki ayetlerle
   karşılaştırır; soruları kendisi hazırlar. Formu şöyle yazdığınızda tanır:
   - **Kaynak satırı:** `Fatiha 1:2, 6` ya da `Bakara 2:3~5` (sorunun başlığında ya da formdaki bir başlık
     öğesinde). Sonraki sorular da bu bölümden sayılır. E-Tablodaki bölüm adı `Bakara 2`, `Bakara 2. Bölüm` ya da `2` olabilir.
   - **Satır başında ayet numarası:** `2 Hamd, (          ) Rabbi Allah'a (          ).`, iki ayet birlikteyse `3-4 …`.
   - **Boşluk:** içi boş parantez `(        )` (ya da `[   ]`, `_____`). Boşluğun cevabı, ayette o yere düşen kelimelerdir:
     `âlemlerin`, `mahsustur` → forma `1. âlemlerin 2. mahsustur` yazılır.
   - Yalnızca kaynak yazan soru (`Fatiha 1:4`) "ayeti ezberden yazın" sorusu olur. Boşluksuz başka bir soru yazılı soru
     olur (kabul edilen cevapları siz yazarsınız).

   Her soru için **✅ Bulundu**, **⚠️ Kontrol edin** ya da **❌ Bulunamadı** yazar. Formdaki metin E-Tablodakinden
   farklıysa farkı gösterir (ör. *Formda «Rabbı» · E-Tabloda «Rabbi»*). Yan yana iki boşluk (`( ) ( )`) ya da metnin
   başındaki boşluk gibi emin olunamayan yerlerde uyarır. Boşlukların **👆 Seçerek** mi **⌨️ Yazarak** mı
   cevaplanacağını seçip **✓ … soruyu sınava yaz** deyin: sınavın var olan soruları silinir, yerine formdaki sorular
   **formdaki sırayla** yazılır (eşleşme her zaman tutar). Bulunamayan soru da sıra kaymasın diye yazılı soru olarak
   eklenir. Sonra ⚠️ olanları **✏️ Düzenle** ile düzeltin.
4. **➕ 🧩 Boşluk sorusu** (elle): bölüm ve ayeti seçin (ya da **✏️ Kendi metnim**), boşlukları işaretleyin
   (Boşluklar ekranındaki gibi harf harf), **👆 Seçerek** (kelimeler karışık verilir; isterseniz çeldirici yazın)
   ya da **⌨️ Yazarak**. Forma `1. âlemlerin 2. mahsustur` diye yazılır; boş bırakılan boşluk `___` olur.
5. **➕ ✍️ Yazılı soru:** soruyu ve kabul edilen cevapları yazın (her satıra bir cevap; E-Tabloda ` | ` ile).
   **Ayeti ezberden yazdırmak** için bölüm ve ayeti seçip soruyu boş bırakın: soru "X. Bölüm N. ayeti ezberden yazın."
   olur, kabul edilen cevap ayetin metnidir. ↑ ↓ ile sıra, 🗑️ ile silme. Sıra formdaki sırayla aynı olmalı.
6. **👥 Kişiler:** sınavı görecekleri ☑ işaretleyin (arama, **Görünenlerin hepsi**, **Hiçbiri**). ✏️ ile İsim, Soyad,
   Bölge, Takım düzenlenir; boş olanlar ⚠️ ile gösterilir. E-Tabloda da yapabilirsiniz.
7. **👁️ Önizle** ile katılımcının göreceği ekranı görün, sonra **🔓 Aç**.

**Katılımcı** ana sayfada ve menüde **📝 Sınav**'ı görür, soruları çözer (yazdıkları cihazda saklanır), **📨 Yöneticiye
gönder** der. Sınav sırasında doğru/yanlış gösterilmez. Gönderdikten sonra "✅ Yöneticiye gönderildi, onay bekliyor."
yazar ve sınav bir daha açılmaz (her kişi bir kez gönderir).

**Cevaplar (📨 Cevaplar)**
- Her cevapta site bir öneri yapar: boşluklarda ✓ / ✗, yazılı sorularda **✓ tam**, **≈ %80 benzer**, **✗ farklı**.
  Son karar sizin: her cevabın yanındaki **✓** / **✗** ile değiştirin (Doğru sayısı buna göre yenilenir).
- **📝 Formu doldurulmuş aç:** form yeni sekmede İsim, Soyad, Bölge, Takım ve cevaplarla dolu açılır; kontrol edip
  **Gönder**'e siz basın. Formu başka bir Google hesabıyla göndermek için **📋 Bağlantıyı kopyala** deyip gizli
  pencereye yapıştırın. Bağlantı çok uzunsa uyarı çıkar.
- Gönderdikten sonra **✓ Gönderdim** deyin (Durum: Forma Gönderildi). **↩️ Geri çevir** sınavı o kişi için yeniden açar.

---

## 4. Ayarlar (`Code.gs`'nin başında)

| Ayar | Varsayılan | Ne yapar |
|---|---|---|
| `KAYIT_ACIK` | `true` | `false` → Hesap Oluştur kapanır, hesapları yalnız siz eklersiniz |
| `YENI_HESAP_ONAYLI` | `true` | `false` → yeni hesaplar `Onay Bekliyor` yazılır; D sütununu `Aktif` yapınca girebilirler |
| `SIFRE_EN_AZ` | `4` | Yeni hesaplarda en kısa şifre |
| `KAYIT_SAATLIK_SINIR` | `60` | Bir saatte en fazla kaç hesap açılabilir (kötüye kullanıma karşı) |
| `EZBER_ESIGI` | `90` | Bu yüzde ve üstü başarılı: tekrar günü gelmiş ayet bir üst renge çıkar; ezberden yazmada ⭐ verir |
| `ORTA_ESIK` | `60` | `EZBER_ESIGI`'nin altı ama bu ve üstü: bir alt renk · bunun altı: 🔴 |
| `KUTU_ARALIK`, `GUNLUK_YENI`, `GUNLUK_TEKRAR` | `1,3,7,30` · `3` · `30` | Ayarlar sayfası boşsa kullanılan varsayılanlar (asıl ayar Ayarlar sayfasındadır) |
| `OTURUM_GUN` | `30` | Giriş kaç gün hatırlanır |
| `HATALI_GIRIS_SINIRI` / `HATALI_GIRIS_SURESI_DK` | `8` / `15` | Bu kadar hatalı denemeden sonra giriş bu kadar dakika kapanır |

Değiştirdikten sonra **Dağıt → Dağıtımları yönet → Düzenle → Yeni sürüm → Dağıt** yapmayı unutmayın.

---

## 5. Güvenlik notları

- E-Tabloyu kimseyle paylaşmayın: şifreler açık yazılıdır (unutan olursa bakabilmeniz için).
- Site E-Tabloya yalnızca Apps Script üzerinden erişir; katılımcılar E-Tabloyu göremez.
- Girişler imzalı bir anahtarla (token) korunur; yönetici işlemleri (boşluk kaydetme, katılımcı listesi) yalnızca
  yönetici girişiyle çalışır. Hatalı giriş denemeleri sınırlanır.
- Sınav soruları, kabul edilen cevaplar ve form bağlantısı katılımcıya hiç gönderilmez; sınav sorularını yalnızca
  ☑ işaretli kişiler, sınav açıkken alır (cevapsız olarak). Site formu yalnızca okur; forma kendisi bir şey göndermez.
- Sitenin E-Tabloya yazdığı metinler formül olarak çalışmaz (hepsi düz metin olarak saklanır).

---

## 6. Deneme ve testler (isteğe bağlı)

- `onizleme.html`'i tarayıcıda açın: Google'a bağlanmadan bütün site çalışır (veriler yalnızca o tarayıcıda tutulur).
- Geliştirici için:

```bash
node ayet-ezber/araclar/test-sunucu.js
```

```bash
node ayet-ezber/araclar/derle.js && node ayet-ezber/araclar/test-arayuz.js
```
