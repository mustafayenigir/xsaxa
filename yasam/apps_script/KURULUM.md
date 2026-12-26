# Yaşam Ağacı — Excel (Apps Script) kurulumu

Meyvem'in E-Tablosu kullanılır; adres (…/exec) **değişmez**.

1. E-Tabloyu açın → **Uzantılar → Apps Script**.
2. `Code.gs` içindekileri silin, bu klasördeki `Code.gs`'nin tamamını yapıştırın, **Kaydet**.
3. **Dağıt → Dağıtımları yönet → kalem (Düzenle) → Sürüm: Yeni sürüm → Dağıt.** (Yeni dağıtım oluşturmayın.)
4. Yeni sayfaların oluşması için üstten **kurulum** fonksiyonunu seçip **Çalıştır** deyin (ya da adresi tarayıcıda bir kez açın).

## Sayfalar
- **Kişiler** — A: Giriş no · B: Ad Soyad · C: Grup · D: Şifre (uygulama yazar, açık) · E: Durum (Aktif/Pasif) · F–J: uygulama yazar.
  Eski "yetkili kişiler giriş no" sayfasındaki numaralar ilk açılışta buraya kopyalanır.
- **İçerikler** — A: Ad · B: Link · C: Açıklama · **D: Kimler**
  - **Boş = kimse görmez.** `Herkes` yazarsanız herkes görür.
  - Ya da giriş no / ad soyad / grup adı, virgülle: `00123, Ayşe Yılmaz, A Grubu`
  - Eski "web site linkleri" buraya kopyalanır; D sütunu boş gelir (siz doldurana kadar kimse görmez).
- **Eğitimler** — A: Tarih **ya da gün** · B: Başlangıç · C: Bitiş · D: Eğitim adı · E: Zoom linki · F: Metin · G: Kimler (boş = herkes)
  - Sabit eğitim: A'ya `Pazartesi`, `Salı, Perşembe`, `Hafta içi`, `Hafta sonu` ya da `Her gün` yazın.
  - Tek seferlik eğitim: A'ya tarih yazın (`05.12.2026`).

## Kişilerin yazdıkları (uygulama yazar, siz okursunuz)
- **Günlük** — kim, hangi gün, ne yazdı.
- **Eğitim Notları** — kim, hangi eğitimde, ne not aldı.
- **Balıklar** — kim hangi balığı kaydetti (ad, telefon, not sayısı, son not).
- **Balık Notları** — balığa bırakılan her not ayrı satırda.

Biçimli metin (renk, vurgu) sağdaki "Biçimli metin" sütunlarında durur; o sütunlara dokunmayın.

## Gemini ile dikte (isteğe bağlı)
"Ayarlar" sayfası:
- **Gemini API anahtarı** — aistudio.google.com/apikey → Create API key → B hücresine yapıştırın.
- **Gemini dikte kullananlar** — kimlerde çalışsın (giriş no, virgülle). Boş = kimse.
- **Gemini modeli** — boş bırakın (en uygun Flash model kendiliğinden seçilir).

Listede olmayanlar bilgisayardaki modeli kullanır (ilk seferde ~800 MB iner).

## Kutsal Kitaplar
- Uygulamada "Kitaplar" sekmesi yalnızca **Ayarlar → "Kutsal Kitaplar kullananlar"** satırında yazan kişilerde görünür
  (giriş no / ad soyad / grup / bölge, virgülle; "Herkes" = herkes; boş = kimse).
- **Kutsal Kitap İçerik** — sizin doldurduğunuz Genel Not / Tarihçe: Kitap · Bölüm (Kur'an'da sure no) · Ayet aralığı · Tür · Metin · Yazan.
- **Kutsal Kitap Notları** ve **Kutsal Kitap Okuma** — uygulama yazar (ayet renkleri / notları, okuma süresi).
- Kur'an mealleri "Kur'an Mealleri (veri)" dosyasından yalnızca okunur. Kutsal Kitap metni getbible.net'ten gelir.
- Blogspot sayfasının Excel'iyle hiçbir bağı yoktur.

## Zincir (yıl mottoları)
- **Zincir** — kişinin "Zinciri kırma" mottoları: Yıl · Motto · Yılın adı · Görevler · Halka (kapanan/toplam).
  - "Eğitim Yılı" satırı kişinin eğitim notlarından sayılır; diğer mottolarda kişi her gün görevlerine tik atar.
  - Bu sayfa kod güncellenince kendiliğinden açılır (kurulum'u çalıştırmak iç sütunları gizler). Elle değiştirmeyin.
  - Kod güncellenmeden önce de uygulama çalışır; mottolar o arada yalnızca kişinin cihazında durur.

## Balıklar
- **Balık Durumları** — A: renk (🟠 🟡 🔵 🔴), B: anlamı. Raporun altındaki açıklama buradan gelir; yeni renk için satır ekleyin.
- **Kişiler C (Grup)** — aynı grubu yazanlar birbirinin balıklarını "Grubum"da görür ve grup raporu alır.
  Rapor başlığı grup adıdır (ör. `İstanbul. Takım 2. GRUP 2`).

## Görünüm
Kod güncellendikten sonra **kurulum**'u bir kez çalıştırın: kişilerin yazdığı sayfalarda uzun yazılar satırı
büyütmez (hücre kırpılır, tam metin hücreye tıklayınca görünür) ve uygulamanın iç sütunları gizlenir.
