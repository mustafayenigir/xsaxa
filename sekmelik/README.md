# Sekmelik — Windows uygulaması

Tarayıcıda açık duran sekmeleri **gruplar ve alt gruplar** hâlinde saklar. Sekmeleri tarayıcıda
kapatabilirsin; hiçbiri kaybolmaz. Gerektiğinde tek bir sekmeyi ya da bütün bir grubu, istediğin
tarayıcıda (Chrome, Edge, Brave, Firefox, Opera, Vivaldi) tek tıkla açarsın.

Sekmeler kapalıyken bilgisayar rahatlar: işlemci ve bellek boşalır, ısınma azalır.

## İndir

**https://github.com/mustafayenigir/xsaxa/releases/download/sekmelik-windows/Sekmelik-Kurulum.exe**

İndirdiğin dosyayı çalıştır, kurulum kendiliğinden biter. Masaüstünde **Sekmelik** simgesi oluşur.

> Windows "Bilinmeyen yayıncı" uyarısı verirse **Ek bilgi → Yine de çalıştır** de.
> (Uygulama ücretli bir imza sertifikasıyla imzalanmadığı için bu uyarı çıkar.)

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
- Durum ver: **⏰ Sonra yapılacak**, **👀 Sonra incele**, **✓ Bitti**. Soldaki aynı adlı listelerde,
  hangi grupta olurlarsa olsunlar hepsi toplanır.
- **🔔 Hatırlat:** Bir tarih seç (ya da *Yarın* / *Haftaya*); zamanı gelince Windows bildirimi gelir.
- Her grubun bir **📝 Notlar** sekmesi var; ayrıca genel bir **📒 Not defteri** var.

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

Bilgisayarında: `%APPDATA%\Sekmelik\veri.json`. İnternete gönderilmez.

- Sekmelik her gün `%APPDATA%\Sekmelik\yedekler\` klasörüne bir yedek alır (son 30 gün).
- **Ayarlar → Yedek dosyası kaydet** ile tek bir yedek dosyası alıp başka bilgisayara taşıyabilirsin.
- **Ayarlar → Dosyadan al** ile yedeği ya da tarayıcıdan dışa aktarılmış yer imlerini (.html) geri yükleyebilirsin.
- **Ayarlar → Yer imlerini al** Chrome / Edge / Brave / Vivaldi yer imlerini klasörleriyle birlikte grup olarak getirir.

Uygulama yalnızca iki durumda internete bağlanır: eklediğin linkin sayfa başlığını almak için o
siteye, ve yeni sürüm var mı diye GitHub'a bakmak için.

## Geliştirici notları

```
sekmelik/desktop/
  main.js          Electron ana süreci: pencere, veri dosyası, bildirimler, tepsi simgesi
  preload.js       Arayüzle ana süreç arasındaki köprü
  tarayicilar.js   Kurulu tarayıcıları ve profillerini bulma, linkleri açma
  sistem.js        Bilgisayar durumu (PowerShell ile süreç listesi, başlangıç programları, sıcaklık)
  renderer/        Arayüz (düz HTML/CSS/JS)
  test/            Windows derlemesinde çalışan kısa deneme
```

Çalıştırmak için: `cd sekmelik/desktop && npm install && npm start`

`sekmelik/` klasörü değişince GitHub Actions (`.github/workflows/sekmelik-windows.yml`)
Windows'ta denemeyi çalıştırır, `Sekmelik-Kurulum.exe` dosyasını derler ve yukarıdaki sabit bağlantıya yükler.
