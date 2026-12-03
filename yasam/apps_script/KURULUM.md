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
