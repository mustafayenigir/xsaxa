# Sekmelik — Windows ve telefon uygulaması

Tarayıcıda açık duran sekmeleri **gruplar ve alt gruplar** hâlinde saklar. Sekmeleri tarayıcıda
kapatabilirsin; hiçbiri kaybolmaz. Gerektiğinde tek bir sekmeyi ya da bütün bir grubu, istediğin
tarayıcıda (Chrome, Edge, Brave, Firefox, Opera, Vivaldi) tek tıkla açarsın.

Sekmeler kapalıyken bilgisayar rahatlar: işlemci ve bellek boşalır, ısınma azalır.

## İndir

| | |
|---|---|
| 💻 **Windows** | **https://github.com/mustafayenigir/xsaxa/releases/download/sekmelik-windows/Sekmelik-Kurulum.exe** |
| 📱 **Android telefon** | **https://github.com/mustafayenigir/xsaxa/releases/download/sekmelik-android/Sekmelik.apk** |
| 📦 **Paylaşım paketi** | **https://github.com/mustafayenigir/xsaxa/releases/download/sekmelik-paket/Sekmelik-Paket.zip** |

**Paylaşım paketi**, bir arkadaşına tek dosya olarak gönderebileceğin "üçlü" pakettir. İçinde resimli
kurulum rehberi (PDF), Windows kurulumu, Android APK, E-Tablo kodu (`.txt`) ve rehber resimleri var.
Arkadaşın kendi E-Tablosunu kurar ve kendi bilgisayarını ve telefonunu ona bağlar; senin verilerine erişemez.
Uygulamaların içinde GitHub bağlantısı ya da güncelleme denetimi yoktur.

**Windows:** İndirdiğin dosyayı çalıştır, kurulum kendiliğinden biter. Masaüstünde **Sekmelik** simgesi oluşur.

> Windows "Bilinmeyen yayıncı" uyarısı verirse **Ek bilgi → Yine de çalıştır** de.
> (Uygulama ücretli bir imza sertifikasıyla imzalanmadığı için bu uyarı çıkar.)

**Telefon:** Bağlantıyı telefonda aç, `Sekmelik.apk` iner. Dosyaya dokun ve **Yükle**'ye bas. İlk
seferde Android "bilinmeyen uygulamalara izin ver" diye sorar; tarayıcın için izin ver.

## Bilgisayar ve telefon birlikte: Google E-Tablo eşitleme

Gruplar, linkler ve notlar **senin Google E-Tablonda** saklanır. Bilgisayar ve telefon aynı
E-Tabloya bağlanır. Birinde eklediğin link ya da yazdığın not diğerinde bir dakika içinde görünür.
İnternet yokken de çalışır; bağlantı gelince eşitler.

Bir kerelik kurulum (~3 dakika): **[apps_script/KURULUM.md](apps_script/KURULUM.md)**.
Uygulamada da **⚙️ Ayarlar › Google E-Tablo eşitleme › 📖 Kurulum rehberi** adım adım gösterir.

- E-Tabloyu Google E-Tablolar'da açıp okuyabilir, düzenleyebilirsin.
- **Uzun notlar satırı büyütmez:** tüm satırlar sabit yükseklikte kalır. Notun tamamı hücreye
  tıklayınca formül çubuğunda görünür.
- Telefonu bağlamak için bilgisayarda **📱 QR kodu göster**, telefonda **📷 QR kodu tara**.

## Nasıl kullanılır?

1. **Grup oluştur:** Soldaki **Gruplar ＋** düğmesine bas. Örnek: *İş*, *Alışveriş*, *Okunacaklar*.
   Bir grubun içine **＋ Alt grup** ile istediğin kadar alt grup açabilirsin.
2. **Link ekle:** Tarayıcıda adres çubuğundaki adresi kopyala (`Ctrl+L`, `Ctrl+C`) ve Sekmelik'te
   gruba yapıştır. Birden fazla linki aynı anda da yapıştırabilirsin. Sayfanın başlığı kendiliğinden gelir.
   - Adresi tarayıcının adres çubuğundan tutup soldaki bir grubun üzerine **sürükleyip bırakmak** da olur.
   - Başına bir açıklama yazarsan başlık o olur: `Fatura sayfası https://...`
3. **Tarayıcıdaki sekmeyi kapat.** Link artık Sekmelik'te güvende.
4. **Aç:** Bir linke tıklayınca açılır. **▶ Hepsini aç** grubun tüm linklerini yeni bir pencerede açar.
   **▾** menüsünden o grubun hangi tarayıcıda (ve hangi Chrome/Edge profilinde) açılacağını seçebilirsin.
5. **İşin bitince** tarayıcıdaki pencereyi kapat. Sekmelik'teki kayıtlar yerinde kalır.

### Notlar ve "sonra"

- Bir linkin yanındaki **📝** düğmesine basınca not yazabilirsin: *"Fatura gelince ödeyeceğim"* gibi.
- Notlar **Word gibi biçimlenir**: **kalın**, *italik*, altı çizili, üstü çizili, 🖍 **vurgu**
  (fosforlu kalem, 5 renk), yazı rengi, başlıklar, madde ve numaralı listeler, ☑ **yapılacaklar
  listesi** (işaretlenebilir), alıntı, bağlantı. Word'den ya da bir web sayfasından yapıştırınca
  biçim korunur. Vurgu kısayolu: `Ctrl+Shift+H`.
- Durum ver: **⏰ Sonra yapılacak**, **👀 Sonra incele**, **✓ Bitti**. Soldaki aynı adlı listelerde,
  hangi grupta olurlarsa olsunlar hepsi toplanır.
- **🔔 Hatırlat:** Bir tarih seç (ya da *Yarın* / *Haftaya*); zamanı gelince Windows bildirimi gelir.
- Her grubun bir **📝 Notlar** sekmesi var; ayrıca genel bir **📒 Not defteri** var.

### Telefonda

- Bilgisayardaki arayüzün aynısı. Grupları görmek için sol üstteki **☰** düğmesine bas.
- Chrome'da (ya da başka bir tarayıcıda) **Paylaş › Sekmelik'e ekle** dersen link, seçtiğin gruba eklenir.
- Linkler telefonun tarayıcısında açılır. Ayarlar'dan Chrome, Edge, Brave, Firefox, Samsung Internet… seçilebilir.
- Hatırlatmalar uygulama kapalıyken de telefon bildirimi olarak gelir. Bildirime dokununca ilgili link açılır.
- Geri tuşu önce açık pencereyi kapatır, sonra bir üst gruba çıkar.

### Bilgisayarı ne yoruyor?

Sol alttaki **İşlemci / Bellek** kutusuna tıkla:

- Hangi program ne kadar işlemci ve bellek kullanıyor (aynı programın tüm parçaları toplanır).
- Tarayıcıların toplam yükü ve kaç parça çalıştığı.
- Bilgisayar açılınca kendiliğinden başlayan programlar.
- Sıcaklık (bilgisayar Windows'a bildiriyorsa) ve "şu an neden yavaş/ısınıyor" değerlendirmesi.

Ölçüm yalnızca bu sayfa açıkken yapılır; Sekmelik arka planda bilgisayarı yormaz.

### Kısayollar

| Tuş | Ne yapar |
|---|---|
| `Ctrl+F` | Ara (grup adları, başlıklar, adresler, notlar) |
| `Ctrl+V` | Açık gruba link yapıştır |
| `Ctrl+L` | Link ekleme kutusuna git |
| `Ctrl+N` | Yeni grup (bir grup açıksa onun alt grubu) |
| `Ctrl+Z` | Son silme/taşımayı geri al |
| `Delete` | Seçili linkleri sil |
| Sağ tık | Grup ve linklerde menü |

## Verilerim nerede?

Bilgisayarında: `%APPDATA%\Sekmelik\veri.json`. Telefonda: uygulamanın kendi klasöründe.
E-Tablo eşitlemesini açarsan ayrıca **senin** Google E-Tablonda. Başka hiçbir yere gönderilmez.

- Sekmelik her gün `%APPDATA%\Sekmelik\yedekler\` klasörüne bir yedek alır (son 30 gün).
- **Ayarlar → Yedek dosyası kaydet** ile tek bir yedek dosyası alıp başka bilgisayara taşıyabilirsin.
- **Ayarlar → Dosyadan al** ile yedeği ya da tarayıcıdan dışa aktarılmış yer imlerini (.html) geri yükleyebilirsin.
- **Ayarlar → Yer imlerini al** Chrome / Edge / Brave / Vivaldi yer imlerini klasörleriyle birlikte grup olarak getirir.

Uygulama yalnızca şu durumlarda internete bağlanır: eklediğin linkin sayfa başlığını almak için o
siteye, ve eşitleme açıksa kendi Google E-Tablona.

## Geliştirici notları

```
sekmelik/
  web/             Ortak arayüz (bilgisayar + telefon): düz HTML/CSS/JS
    platform.js    Electron / Android / tarayıcı farkını tek bir "platform" nesnesinde toplar
    editor.js      Biçimli not editörü ve HTML temizleyici
    senkron.js     E-Tablo eşitlemesi (istemci tarafı: değişiklik bulma, birleştirme)
  apps_script/     Google E-Tablo tarafı (Code.gs) ve kurulum rehberi
  desktop/         Electron: pencere, veri dosyası, bildirimler, tepsi, tarayıcılar, bilgisayar durumu
  android/         Android (Kotlin): WebView + köprü, tarayıcıda açma, hatırlatma, paylaşım, QR
  araclar/         kod-uret.js: Code.gs'yi arayüze gömer ("Kodu kopyala" düğmesi için)
                   rehber-uret.js: rehber resimlerini (web/rehber/) ve PDF'i (paket/) üretir
  paket/           Paylaşım paketine giren rehber PDF'i ve BENI-OKU.txt
  test/            senkron-test.js: sahte E-Tablo ile iki cihaz eşitleme denemesi
```

- Bilgisayarda çalıştırmak: `cd sekmelik/desktop && npm install && npm start`
- Eşitleme testi: `node sekmelik/test/senkron-test.js`
- Rehberi yeniden üretmek (Playwright gerekir): `node sekmelik/araclar/rehber-uret.js`

`sekmelik/` klasörü değişince GitHub Actions iki derleme yapar:

- `.github/workflows/sekmelik-windows.yml`: Windows'ta deneme, `Sekmelik-Kurulum.exe`
- `.github/workflows/sekmelik-android.yml`: eşitleme testi, `Sekmelik.apk`

İkisi de dosyayı yukarıdaki sabit bağlantılara yükler. Ardından ikisinin de `paket` işi
(`sekmelik/araclar/paket-yap.sh`) `Sekmelik-Paket.zip`'i en yeni exe ve apk ile yeniden oluşturur.
