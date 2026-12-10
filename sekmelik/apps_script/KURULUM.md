# Sekmelik — Google E-Tablo kurulumu

Bu kurulumla grupların, linklerin ve notların **senin Google E-Tablonda** saklanır.
Bilgisayardaki ve telefondaki Sekmelik aynı E-Tabloya bağlanır. Birinde yaptığın değişiklik
diğerinde en geç bir dakika içinde görünür.

Kurulum bir kerelik yapılır ve yaklaşık 3 dakika sürer. Kod senin Google hesabında çalışır;
verilerin başka bir sunucuya gitmez.

---

## 1. E-Tabloyu aç

1. **https://sheets.new** adresine git (yeni, boş bir Google E-Tablo açılır).
2. Sol üstteki "Adsız e-tablo" yazısına tıkla ve adını **Sekmelik** yap.

## 2. Kodu yapıştır

1. Üst menüden **Uzantılar › Apps Komut Dosyası**'nı aç.
2. Açılan sayfadaki kodun hepsini sil.
3. Sekmelik kodunu yapıştır. Kodu iki yerden alabilirsin:
   - Sekmelik'te **Ayarlar › Kurulum rehberi › 📋 Sekmelik kodunu kopyala** (en kolayı), ya da
   - [`Code.gs`](Code.gs) dosyasını açıp **Raw**'a bas, hepsini seç ve kopyala.
4. 💾 **Kaydet**'e bas (ya da `Ctrl+S`).

## 3. Kurulumu çalıştır

1. Üstteki işlev listesinden **kurulum**'u seç ve ▶ **Çalıştır**'a bas.
2. Google izin ister:
   - **İzinleri incele** › Google hesabını seç
   - "Google bu uygulamayı doğrulamadı" uyarısında **Gelişmiş** › **… (güvenli değil) sayfasına git**
   - **İzin ver**

   > Bu uyarı, kodu Google'ın mağazasından değil kendin eklediğin için çıkar. Kod yalnızca bu
   > E-Tabloyu okur ve yazar.

3. E-Tabloya dön. **Gruplar**, **Linkler**, **Genel** ve **Bilgi** sayfaları oluşmuş olmalı.

## 4. Web uygulaması olarak dağıt

Sekmelik, E-Tabloya bu adres üzerinden ulaşır.

1. Apps Komut Dosyası sayfasında sağ üstteki **Dağıt › Yeni dağıtım**'a bas.
2. ⚙️ (tür seç) › **Web uygulaması**.
3. Ayarlar:
   - **Şu kullanıcı olarak yürüt:** Ben
   - **Erişimi olan kullanıcılar:** Herkes
4. **Dağıt**'a bas. Çıkan **Web uygulaması URL'sini** (sonu `/exec` ile biter) kopyala.

> "Herkes" seçeneği gerekli, çünkü Sekmelik uygulaması Google hesabına giriş yapmadan bağlanır.
> Yine de adresi bilen biri tek başına hiçbir şey yapamaz. Her istekte, yalnızca senin
> E-Tablonda saklanan gizli bir **bağlantı anahtarı** gerekir.

## 5. Bağlantı kodunu al ve Sekmelik'e yapıştır

1. E-Tabloya dön ve sayfayı yenile (`F5`). Üst menüde **Sekmelik** menüsü belirir.
2. **Sekmelik › Bağlantı kodunu göster**'i aç. Kutuya 4. adımda kopyaladığın `/exec` adresini
   yapıştır ve **Kopyala**'ya bas.
3. **Bilgisayarda:** Sekmelik › ⚙️ Ayarlar › **Google E-Tablo eşitleme** kutusuna yapıştır ve **Bağlan**'a bas.
4. **Telefonda:** Bilgisayardaki Sekmelik'te **📱 QR kodu göster**'e bas. Telefondaki Sekmelik'te
   Ayarlar › **📷 QR kodu tara** ile bu kodu okut. İstersen kodu telefonda kutuya yapıştırabilirsin.

Bağlanınca cihazdaki gruplar E-Tabloya gönderilir, E-Tablodakiler cihaza gelir. Hiçbir şey silinmez.

---

## E-Tabloyu kullanmak

- **Gruplar** ve **Linkler** sayfalarını okuyabilir, elle düzenleyebilirsin: başlık, adres, not,
  durum ve hatırlatma. Değişiklik bir sonraki eşitlemede uygulamaya gelir.
- **Uzun notlar satırı büyütmez.** Tüm satırlar sabit yükseklikte kalır, hücreye sığmayan metin
  kırpılır. Notun tamamını görmek için hücreye tıkla. Tam metin üstteki formül çubuğunda görünür.
- Uygulamadaki **biçimli notlar** (kalın, vurgu, renk, liste…) tabloda düz metin olarak görünür.
  Biçim, gizli `not_html` sütununda saklanır. Notu tabloda değiştirirsen o not düz metne döner.
- **Satır silmek için** o satırdaki **Sil** kutusunu işaretle. Grubu silersen içindeki linkler
  ve alt gruplar da silinir. Satırı doğrudan silmek de olur. Sekmelik bunu bir sonraki tam
  eşitlemede (uygulama açılırken) fark eder.
- **Yeni link eklemek için** Linkler sayfasının altına adres yaz. Grup sütununa grubun adını ya
  da yolunu (`İş › Proje A`) yazabilirsin. Boş bırakırsan link **Gelen kutusu** grubuna gider.
- Gri sütunlar (`id`, `g`, `s`, …) Sekmelik'in kendi bilgileridir. Gizlidir; değiştirme.
- Görünüm bozulursa: **Sekmelik › Kurulum / görünümü düzelt**.

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| "E-Tablo cevap vermedi" | 4. adımda **Erişimi olan kullanıcılar: Herkes** seçili mi? Değilse **Dağıt › Dağıtımları yönet › ✏️** ile düzelt. |
| "Bağlantı kodu yanlış" | Bağlantı kodunu yeniden **Sekmelik › Bağlantı kodunu göster**'den kopyala. |
| Kodu güncelledim ama değişmedi | **Dağıt › Dağıtımları yönet › ✏️ › Sürüm: Yeni sürüm › Dağıt**. Adres aynı kalır. |
| "Eşitlenemedi" | İnternet bağlantısını kontrol et. Sol üstteki ☁️ düğmesine basınca yeniden dener. |

## Gizlilik

- Veriler yalnızca senin Google Drive'ındaki bu E-Tabloda ve cihazlarında durur.
- Bağlantı kodu, E-Tablona yazma yetkisi verir. Kimseyle paylaşma.
- Kodu değiştirmek istersen: Apps Komut Dosyası › ⚙️ Proje ayarları › Komut dosyası özellikleri
  › `SEKMELIK_ANAHTAR` değerini sil ve **kurulum**'u yeniden çalıştır. Sonra cihazları yeni kodla
  yeniden bağla.
