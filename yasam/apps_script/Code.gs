/**
 * YAŞAM AĞACI - Google Apps Script sunucu kodu (eski adı: Meyvem)
 * ------------------------------------------------------------------
 * Telefon ve bilgisayar uygulaması bu betikle konuşur. Meyvem'in E-Tablosunda
 * Uzantılar ▸ Apps Script ile açılan betiğe yapıştırın, sonra
 * Dağıt ▸ Dağıtımları yönet ▸ Düzenle ▸ Sürüm: Yeni sürüm ▸ Dağıt  (adres değişmez).
 *
 * Sayfalar (yoksa kendiliğinden oluşturulur; var olanlara dokunulmaz):
 *
 *  SİZİN DOLDURDUKLARINIZ
 *  "Kişiler"     A: Giriş no | B: Ad Soyad | C: Grup (isteğe bağlı) | D: Şifre | E: Durum (Aktif / Pasif)
 *                F: Cihaz | G: Kayıt | H: Son giriş | I: Toplam süre | J: Giriş sayısı   (F–J uygulama yazar)
 *  "İçerikler"   A: Ad | B: Link (https://...) | C: Açıklama |
 *                D: Kimler — BOŞ = KİMSE GÖRMEZ. "Herkes" yazarsanız herkes görür.
 *                   Ya da giriş no / ad soyad / grup, virgülle: "1001, 1002, Ayşe Yılmaz, A Grubu"
 *  "Eğitimler"   A: Tarih YA DA gün | B: Başlangıç | C: Bitiş | D: Eğitim adı | E: Zoom linki |
 *                F: Eğitim metni (emoji olabilir) | G: Kimler (boş = herkes)
 *                Sabit eğitimler için A'ya gün yazın: "Pazartesi", "Salı, Perşembe", "Hafta içi", "Her gün"
 *                Tek seferlik eğitim için tarih: 05.12.2026
 *
 *  UYGULAMANIN DOLDURDUKLARI (elle değiştirmeyin)
 *  "Giriş Kayıtları" A: Tarih-saat | B: Giriş no | C: Ad | D: Cihaz | E: Olay
 *  "Günlük Süre"     A: Tarih | B: Giriş no | C: Ad | D: Süre | E: Saniye
 *  "Hata Raporları"  A: Tarih-saat | B: Cihaz | C: Giriş no | D: Ad | E: Sürüm | F: Model | G: Rapor
 *
 *  "Balık Durumları"  A: Renk (🟠 🟡 🔵 🔴 …) | B: Anlamı — balıkların durumları ve raporun altındaki açıklama.
 *                Yeni renk eklemek için alta satır ekleyin (ör. 🟢 | Düzenli geliyor).
 *  "Ayarlar"     Gemini API anahtarı | Gemini dikte kullananlar (giriş no, virgülle) | Gemini modeli (boş = otomatik)
 *                Gemini ile yazıya çevirme yalnızca "Gemini dikte kullananlar"da yazan kişilerde çalışır.
 *
 *  KİŞİLERİN YAZDIKLARI (uygulama yazar; okuyabilirsiniz, elle değiştirmeyin)
 *  "Günlük"          A: Giriş no | B: Ad Soyad | C: Tarih | D: Günlük | E: Kelime | F: Son değişiklik | G→: biçimli metin
 *  "Eğitim Notları"  A: Giriş no | B: Ad Soyad | C: Eğitim | D: Eğitim tarihi | E: Saat | F: Not | G: Son değişiklik | H–I: uygulama | J→: biçimli metin
 *  "Balıklar"        A: Giriş no | B: Ad Soyad | C: Balık adı | D: Balık soyadı | E: Telefon | F: Balık | G: Eklendi | H: Not sayısı | I: Son not
 *                    | J: uygulama | K: Durum | L: Eğitim sayısı | M: Son eğitim
 *  "Balık Notları"   A: Giriş no | B: Ad Soyad | C: Balık | D: Tarih-saat | E: Not | F–G: uygulama | H: Tür (Not / Eğitim)
 *  Kişiler K (Bölge) + L (Takım) + C (Grup) aynı olanlar birbirinin balıklarını "Grubum"da görür ve grup raporu alır.
 *    Rapor başlığı: "Bölge. Takım. Grup" (ör. İstanbul 2. Takım 2. GRUP 2). K–L boşsa yalnızca C kullanılır.
 *    Kimler hücrelerine bölge ya da takım adı da yazılabilir (ör. "İzmir" → İzmir bölgesindeki herkes).
 *  Kişiler M–P: Akvaryum, Son besleme, Toplam besleme, Besleme serisi (uygulama yazar).
 *  "Kişisel Eğitimler"  kişilerin kendi takvimlerine eklediği eğitimler (uygulama yazar).
 *  "Yapılacaklar"  kişinin günlük yapılacaklar listesi: kişi + gün başına bir satır, her iş ayrı sütunda (✅ yapıldı, ⬜ yapılmadı).
 *  "Kutsal Kitap İçerik"  SİZİN doldurduğunuz Genel Not / Tarihçe: Kitap | Bölüm | Ayet aralığı | Tür | Metin | Yazan
 *  "Kutsal Kitap Notları" kişilerin ayet renkleri ve notları (uygulama yazar)
 *  "Kutsal Kitap Okuma"   kim hangi bölümü ne kadar okudu (uygulama yazar)
 *                  Kutsal Kitaplar yalnızca "Ayarlar"daki "Kutsal Kitaplar kullananlar" satırında yazan kişilerde görünür.
 *                  Kur'an mealleri "Kur'an Mealleri (veri)" dosyasından OKUNUR; o dosyaya hiçbir şey yazılmaz.
 *  "Zincir"        "Zinciri kırma" yıl mottoları: kişi + motto başına bir satır (Yıl, Motto, Yıl adı, Görevler, Halka).
 *                  "Eğitim Yılı" satırı eğitim notlarından sayılır; diğer mottolarda kişi her gün görevlerine tik atar.
 *  Eğitim Notları: kişi Google Drive'ını bağlayıp notu "Google Doküman" olarak kaydederse "Not" sütununa Doküman'ın linki yazılır.
 *  Uzun yazılar satırı büyütmez (hücre kırpılır); tam metni görmek için hücreye tıklayın.
 * Şifreler "Kişiler" D sütununda AÇIK yazar (şifremi unuttum yok; siz söylersiniz).
 * "Cihaz" hücresini silerseniz kişi giriş no + şifresiyle yeni cihazda yeniden girer.
 *
 * Eski Meyvem sayfaları ("yetkili kişiler giriş no", "web site linkleri") ilk açılışta
 * bir kez "Kişiler" ve "İçerikler" sayfalarına kopyalanır; eski sayfalar silinmez.
 */

const S_PEOPLE = 'Kişiler';
const S_CONTENT = 'İçerikler';
const S_EDU = 'Eğitimler';
const S_LOG = 'Giriş Kayıtları';
const S_DAILY = 'Günlük Süre';
const S_CRASH = 'Hata Raporları';
const S_GUNLUK = 'Günlük';
const S_ENOT = 'Eğitim Notları';
const S_BALIK = 'Balıklar';
const S_BNOT = 'Balık Notları';
const S_AYAR = 'Ayarlar';
const S_DURUM = 'Balık Durumları';
const S_KEGT = 'Kişisel Eğitimler';
const S_YAP = 'Yapılacaklar';
const S_ZINCIR = 'Zincir';
const S_KKICERIK = 'Kutsal Kitap İçerik';
const S_KKNOT = 'Kutsal Kitap Notları';
const S_KKOKU = 'Kutsal Kitap Okuma';
const SATIR_YUK = 21;          // uygulamanın yazdığı satırların yüksekliği (uzun yazılar satırı büyütmesin)
const PARCA = 45000;          // bir hücreye en fazla bu kadar karakter yazılır (Google sınırı 50.000)
const PARCA_SAYI = 10;        // biçimli metin en fazla 10 hücreye bölünür
const S_OLD_AUTH = 'yetkili kişiler giriş no';
const S_OLD_LINKS = 'web site linkleri';

const C_CODE = 1, C_NAME = 2, C_GROUP = 3, C_PWD = 4, C_STATUS = 5, C_DEVICE = 6, C_SINCE = 7, C_LAST = 8, C_TOTAL = 9, C_COUNT = 10;
const C_BOLGE = 11, C_TAKIM = 12, C_AKV = 13;      // M–P: akvaryum, son besleme, toplam besleme, besleme serisi (uygulama yazar)
const P_COLS = 16;

const SURUM = 12;              // uygulama, Excel kodunun güncel olup olmadığını buna bakarak anlar
const TZ = 'Europe/Istanbul';
const MAX_SECONDS_PER_CALL = 7200;
const FAIL_LIMIT = 100;
const FAIL_WINDOW_SEC = 600;
const DAILY_SCAN_ROWS = 6000;
const EDU_PAST_DAYS = 92;
const EDU_FUTURE_DAYS = 365;
const SPREADSHEET_ID = '';     // E-tabloya BAĞLI betikte boş bırakın

function doGet() {
  try {
    ensureSheets_();
    return json_({ ok: true, service: 'yasam-agaci', surum: SURUM, sheets: 'ok' });
  } catch (err) {
    return json_({ ok: false, service: 'yasam-agaci', error: String(err && err.message ? err.message : err) });
  }
}

const READ_ONLY = { home: 1, check: 1, kayitlar: 1, surum: 1, sesYazi: 1, kkBolum: 1, kkIcerik: 1 };

function doPost(e) {
  let b;
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    b = JSON.parse(raw);
  } catch (err) {
    return json_({ ok: false, error: 'bad_request' });
  }
  const action = String(b.action || '');
  const lock = READ_ONLY[action] ? null : LockService.getScriptLock();
  let locked = false;
  try {
    if (lock) { lock.waitLock(25000); locked = true; }
    return json_(route_(action, b));
  } catch (err) {
    return json_({ ok: false, error: 'server', detail: String(err && err.message ? err.message : err).slice(0, 200) });
  } finally {
    if (locked) lock.releaseLock();
  }
}

function route_(action, b) {
  switch (action) {
    case 'check': return check_(b);
    case 'register': return register_(b);
    case 'relogin': return relogin_(b);
    case 'login': return login_(b);
    case 'usage': return usage_(b);
    case 'home': return home_(b);
    case 'crash': return crash_(b);
    case 'kayitlar': return kayitlar_(b);
    case 'kayitYaz': return kayitYaz_(b);
    case 'surum': return { ok: true, surum: SURUM };
    case 'sesYazi': return sesYazi_(b);
    case 'kkBolum': return kkBolum_(b);
    case 'kkIcerik': return kkIcerik_(b);
    default: return { ok: false, error: 'bad_request' };
  }
}

// ------------------------------------------------------------------ hesap

function device_(b) { return b.app === 'w' ? 'Bilgisayar' : 'Telefon'; }

function readPerson_(sh, row) {
  const v = sh.getRange(row, 1, 1, P_COLS).getDisplayValues()[0];
  return {
    row: row, code: normCode_(v[0]), name: String(v[1]).trim(), group: String(v[2]).trim(), pwd: String(v[3]),
    passive: isPassive_(v[4]), device: String(v[5]).trim(), since: v[6],
    bolge: String(v[10] || '').trim(), takim: String(v[11] || '').trim(),
    akvaryum: { tema: String(v[12] || '').trim(), son: isoSaat_(v[13]), toplam: Number(v[14]) || 0, seri: Number(v[15]) || 0 },
  };
}

function isPassive_(s) {
  const t = normCode_(s);
  return t === 'PASIF' || t === 'HAYIR' || t === 'KAPALI';
}

/** 1) Giriş no Excel'de var mı? */
function check_(b) {
  if (tooManyFails_()) return { ok: false, error: 'busy' };
  const code = normCode_(b.code);
  const sh = sheet_(S_PEOPLE);
  const row = code.length >= 2 ? findRow_(sh, code, C_CODE) : 0;
  if (!row) { addFail_(); return { ok: false, error: 'invalid' }; }
  const p = readPerson_(sh, row);
  if (p.passive) return { ok: false, error: 'passive' };
  return { ok: true, name: p.name, hasPassword: p.pwd.length > 0 };
}

/** 2a) İlk kez: şifre belirler (Excel'e açık yazılır), cihaz bağlanır. */
function register_(b) {
  if (tooManyFails_()) return { ok: false, error: 'busy' };
  const code = normCode_(b.code);
  const pwd = String(b.pwd || '');
  if (pwd.length < 4 || pwd.length > 40) return { ok: false, error: 'bad_password' };
  const sh = sheet_(S_PEOPLE);
  const row = code.length >= 2 ? findRow_(sh, code, C_CODE) : 0;
  if (!row) { addFail_(); return { ok: false, error: 'invalid' }; }
  const p = readPerson_(sh, row);
  if (p.passive) return { ok: false, error: 'passive' };
  if (p.pwd.length > 0) return { ok: false, error: 'has_password' };
  const uuid = Utilities.getUuid();
  const now = stamp_();
  setText_(sh.getRange(row, C_PWD), pwd);
  setText_(sh.getRange(row, C_DEVICE), uuid);
  if (!String(p.since).trim()) setText_(sh.getRange(row, C_SINCE), now);
  touchLogin_(sh, row, now);
  addLog_(code, p.name, device_(b), 'Kayıt (şifre oluşturdu)');
  return { ok: true, uuid: uuid, name: p.name };
}

/**
 * 2b) Şifresi olan kişi yeni cihazda / yeniden kurulumda: şifreyle girer.
 * Telefon ve bilgisayar aynı anda kullanılabilsin diye cihaz kimliği "telefon|bilgisayar" olarak iki parça tutulur.
 */
function relogin_(b) {
  if (tooManyFails_()) return { ok: false, error: 'busy' };
  const code = normCode_(b.code);
  const sh = sheet_(S_PEOPLE);
  const row = code.length >= 2 ? findRow_(sh, code, C_CODE) : 0;
  if (!row) { addFail_(); return { ok: false, error: 'invalid' }; }
  const p = readPerson_(sh, row);
  if (p.passive) return { ok: false, error: 'passive' };
  if (!p.pwd.length) return { ok: false, error: 'no_password' };
  if (String(b.pwd || '') !== p.pwd) { addFail_(); return { ok: false, error: 'wrong' }; }
  const slots = deviceSlots_(p.device);
  const i = b.app === 'w' ? 1 : 0;
  let uuid = slots[i];
  if (!uuid || String(b.uuid || '') !== uuid) {
    uuid = Utilities.getUuid();
    slots[i] = uuid;
    setText_(sh.getRange(row, C_DEVICE), slots[1] ? slots[0] + '|' + slots[1] : slots[0]);
    addLog_(code, p.name, device_(b), 'Cihaz bağlandı');
  }
  touchLogin_(sh, row, stamp_());
  return { ok: true, uuid: uuid, name: p.name };
}

function deviceSlots_(s) {
  const parts = String(s || '').split('|');
  return [String(parts[0] || '').trim(), String(parts[1] || '').trim()];
}

function login_(b) {
  const a = auth_(b);
  if (!a) return { ok: false, error: 'auth' };
  touchLogin_(a.sh, a.row, stamp_());
  addLog_(a.code, a.name, device_(b), 'Giriş');
  return { ok: true, name: a.name };
}

function auth_(b) {
  const code = normCode_(b.code);
  const uuid = String(b.uuid || '');
  const pwd = String(b.pwd || '');
  if (code.length < 2 || !uuid || !pwd) return null;
  const sh = sheet_(S_PEOPLE);
  const row = findRow_(sh, code, C_CODE);
  if (!row) return null;
  const p = readPerson_(sh, row);
  if (p.passive || p.pwd !== pwd) return null;
  if (deviceSlots_(p.device).indexOf(uuid) < 0) return null;
  return { sh: sh, row: row, code: code, name: p.name, group: p.group, bolge: p.bolge, takim: p.takim, akvaryum: p.akvaryum };
}

/** Bölge + Takım + Grup → grup anahtarları. Bölge/Takım boşsa yalnızca Grup sütunu (eski yazım) kullanılır. */
/** "Dosya adı | link" satırları → [{ad, link, id}] */
function dosyalarOku_(hucre) {
  return String(hucre || '').split(/\n+/).map(function (t) {
    const i = t.lastIndexOf(' | ');
    if (i < 0) return null;
    const link = t.slice(i + 3).trim(), m = /\/d\/([\w-]+)/.exec(link);
    return { ad: t.slice(0, i).trim(), link: link, id: m ? m[1] : '' };
  }).filter(function (d) { return d && /^https:\/\//.test(d.link); });
}

function grupAnahtarlari_(bolge, takim, grupHucresi) {
  const on = [bolge, takim].map(function (x) { return String(x || '').trim(); }).filter(String);
  const gruplar = String(grupHucresi || '').split(/[,;]+/).map(function (x) { return x.trim(); }).filter(String);
  if (!gruplar.length) return on.length ? [normCode_(on.join(' | '))] : [];
  return gruplar.map(function (g) { return normCode_(on.concat([g]).join(' | ')); });
}
function grupAdi_(a) {
  const g = String(a.group || '').split(/[,;]+/)[0].trim();
  return [a.bolge, a.takim, g].map(function (x) { return String(x || '').trim(); }).filter(String).join('. ');
}
/** "Kimler" hücrelerinde eşleşecek anahtarlar: giriş no, ad, grup, bölge, takım. */
function kisiAnahtarlari_(a) {
  const keys = [a.code];
  if (a.name) keys.push(normCode_(a.name));
  if (a.group) a.group.split(/[,;]+/).map(normCode_).filter(String).forEach(function (g) { keys.push(g); });
  if (a.bolge) keys.push(normCode_(a.bolge));
  if (a.takim) keys.push(normCode_(a.takim));
  grupAnahtarlari_(a.bolge, a.takim, a.group).forEach(function (g) { keys.push(g); });
  return keys;
}

/** Uygulamada geçirilen süre: toplam (Kişiler I) + günlük (Günlük Süre). */
function usage_(b) {
  const a = auth_(b);
  if (!a) return { ok: false, error: 'auth' };
  let add = Math.floor(Number(b.seconds));
  if (!(add > 0)) return { ok: false, error: 'bad_request' };
  add = Math.min(add, MAX_SECONDS_PER_CALL);

  const cell = a.sh.getRange(a.row, C_TOTAL);
  const total = parseDur_(cell.getDisplayValue()) + add;
  setText_(cell, fmtDur_(total));

  const day = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  const d = sheet_(S_DAILY);
  const last = d.getLastRow();
  let row = 0;
  if (last >= 2) {
    const start = Math.max(2, last - DAILY_SCAN_ROWS + 1);
    const vals = d.getRange(start, 1, last - start + 1, 2).getDisplayValues();
    for (let i = vals.length - 1; i >= 0; i--) {
      if (vals[i][0] === day && normCode_(vals[i][1]) === a.code) { row = start + i; break; }
    }
  }
  if (row) {
    const sec = Number(d.getRange(row, 5).getDisplayValue()) + add;
    setTexts_(d.getRange(row, 4, 1, 2), [[fmtDur_(sec), String(sec)]]);
  } else {
    setTexts_(d.getRange(Math.max(last, 1) + 1, 1, 1, 5), [[day, a.code, a.name, fmtDur_(add), String(add)]]);
  }
  return { ok: true, total: total };
}

// ------------------------------------------------------------------ ana sayfa verisi

function home_(b) {
  const a = auth_(b);
  if (!a) return { ok: false, error: 'auth' };
  const tz = ss_().getSpreadsheetTimeZone() || TZ;
  const keys = kisiAnahtarlari_(a);
  return {
    ok: true, name: a.name, code: a.code,
    today: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'),
    bulutDikte: geminiIzinli_(keys),
    kutsalKitap: kkIzinli_(keys),
    akvaryum: a.akvaryum,
    links: links_(keys),
    events: events_(keys, tz),
  };
}

/** İçerikler: "Kimler" BOŞSA kimse görmez; "Herkes" ya da kişinin kodu / adı / grubu yazıyorsa görür. */
function links_(keys) {
  const sh = sheet_(S_CONTENT);
  const last = sh.getLastRow();
  const out = [];
  if (last < 2) return out;
  sh.getRange(2, 1, last - 1, 4).getDisplayValues().forEach(function (r) {
    const url = String(r[1]).trim();
    if (!/^https:\/\/\S+$/i.test(url)) return;
    if (!String(r[3]).trim()) return;                 // boş = kimse
    if (!targets_(r[3], keys)) return;
    out.push({ name: String(r[0]).trim() || url, url: url, desc: String(r[2]).trim() });
  });
  return out;
}

/** Eğitimler: tarihli olanlar (geçmiş 3 ay … gelecek 1 yıl) ve sabit (haftanın günü) olanlar. */
function events_(keys, tz) {
  const sh = sheet_(S_EDU);
  const last = sh.getLastRow();
  const out = [];
  if (last < 2) return out;
  const now = new Date();
  const from = Utilities.formatDate(new Date(now.getTime() - EDU_PAST_DAYS * 864e5), TZ, 'yyyy-MM-dd');
  const to = Utilities.formatDate(new Date(now.getTime() + EDU_FUTURE_DAYS * 864e5), TZ, 'yyyy-MM-dd');
  const rng = sh.getRange(2, 1, last - 1, 7);
  const vals = rng.getValues();
  const disp = rng.getDisplayValues();
  for (let i = 0; i < vals.length; i++) {
    const title = String(disp[i][3]).trim();
    if (!title) continue;
    if (!targets_(disp[i][6], keys)) continue;
    const date = toDate_(vals[i][0], disp[i][0], tz);
    const days = date ? null : weekdays_(disp[i][0]);
    if (!date && !days) continue;
    if (date && (date < from || date > to)) continue;
    const zoom = String(disp[i][4]).trim();
    const start = toTime_(vals[i][1], disp[i][1], tz);
    const ev = {
      title: title,
      start: start,
      end: toTime_(vals[i][2], disp[i][2], tz),
      zoom: /^https:\/\/\S+$/i.test(zoom) ? zoom : '',
      desc: String(disp[i][5]),
    };
    if (date) { ev.date = date; ev.id = 'e' + hash_(date + '|' + title + '|' + start); }
    else { ev.days = days; ev.id = 's' + hash_(days.join('') + '|' + title + '|' + start); }
    out.push(ev);
  }
  return out;
}

/** "Pazartesi", "Salı, Perşembe", "Hafta içi", "Her gün" → [1..7] (1 = Pazartesi). Tanınmazsa null. */
function weekdays_(s) {
  const t = String(s || '').toLocaleLowerCase('tr')
    .replace(/ç/g, 'c').replace(/ş/g, 's').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/â/g, 'a')
    .replace(/\bher\s*gun/g, 'hergun').replace(/hafta\s*/g, 'hafta');
  if (!t.trim()) return null;
  const names = {
    pazartesi: 1, pzt: 1, pts: 1, sali: 2, sal: 2, carsamba: 3, car: 3, crs: 3, persembe: 4, per: 4, prs: 4,
    cuma: 5, cum: 5, cumartesi: 6, cmt: 6, cts: 6, pazar: 7, paz: 7, pzr: 7,
  };
  const set = {};
  const parts = t.split(/[,;/+&-]|\sve\s|\s+/).map(function (x) { return x.replace(/[^a-z]/g, ''); }).filter(String);
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p === 'hergun' || p === 'hergunu' || p === 'hergunler') [1, 2, 3, 4, 5, 6, 7].forEach(function (d) { set[d] = 1; });
    else if (p === 'haftaici' || p === 'haftaicleri') [1, 2, 3, 4, 5].forEach(function (d) { set[d] = 1; });
    else if (p === 'haftasonu' || p === 'haftasonlari') [6, 7].forEach(function (d) { set[d] = 1; });
    else if (p === 'her' || p === 'gunu' || p === 'gunleri' || p === 'ler' || p === 'lari' || p === 'leri') continue;
    else {
      const base = p.replace(/(leri|lari|ler|lar|gunleri|gunu)$/, '');
      if (names[p]) set[names[p]] = 1;
      else if (names[base]) set[names[base]] = 1;
      else return null;
    }
  }
  const out = Object.keys(set).map(Number).sort();
  return out.length ? out : null;
}

/** Uygulama çökünce sessizce gönderilen rapor. */
function crash_(b) {
  const a = auth_(b);
  const sh = sheet_(S_CRASH);
  const rep = String(b.report || '').slice(0, 4000);
  if (!rep) return { ok: false, error: 'bad_request' };
  setTexts_(sh.getRange(Math.max(sh.getLastRow(), 1) + 1, 1, 1, 7), [[stamp_(), device_(b), a ? a.code : normCode_(b.code), a ? a.name : '',
    String(b.version || '').slice(0, 20), String(b.model || '').slice(0, 60), rep]]);
  return { ok: true };
}

// ------------------------------------------------------------------ günlük, eğitim notları, balıklar

/** Kişinin bütün kayıtları (uygulama açılınca okunur). */
function kayitlar_(b) {
  const a = auth_(b);
  if (!a) return { ok: false, error: 'auth' };
  const gunluk = satirlar_(S_GUNLUK, a.code, 6 + PARCA_SAYI).map(function (x) {
    return { tarih: x.v[2], html: parcaOku_(x.v, 6) || duzHtml_(x.v[3]), guncel: x.v[5] };
  });
  const egitim = satirlar_(S_ENOT, a.code, 9 + PARCA_SAYI).map(function (x) {
    let bilgi = {};
    try { bilgi = JSON.parse(x.v[8] || '{}'); } catch (e) {}
    const e = { anahtar: x.v[7], baslik: x.v[2], tarih: x.v[3], saat: x.v[4], alt: bilgi.alt || '', zoom: bilgi.zoom || '',
      html: parcaOku_(x.v, 9) || duzHtml_(x.v[5]), guncel: x.v[6] };
    const dl = bilgi.doclar || (bilgi.doc && bilgi.doc.id ? { bilgisayar: bilgi.doc } : null);
    if (dl) { e.doclar = dl; e.html = ''; }
    return e;
  }).filter(function (x) { return x.anahtar; });
  const notlar = {}, egitimler = {};
  satirlar_(S_BNOT, a.code, 8).forEach(function (x) {
    const id = x.v[5];
    if (/^eğitim$/i.test(String(x.v[7]).trim())) {
      (egitimler[id] = egitimler[id] || []).push({ id: x.v[6], t: isoSaat_(x.v[3]), konu: String(x.v[4]).replace(/^🎓\s*/, '') });
    } else (notlar[id] = notlar[id] || []).push({ id: x.v[6], t: isoSaat_(x.v[3]), metin: x.v[4] });
  });
  const yeniOnce = function (p, q) { return p.t < q.t ? 1 : -1; };
  const balik = satirlar_(S_BALIK, a.code, 13).map(function (x) {
    const id = x.v[9];
    return { id: id, ad: x.v[2], soyad: x.v[3], tel: x.v[4], emoji: x.v[5], eklendi: isoSaat_(x.v[6]), durum: durumEmoji_(x.v[10]),
      notlar: (notlar[id] || []).sort(yeniOnce), egitimler: (egitimler[id] || []).sort(yeniOnce) };
  }).filter(function (x) { return x.id; });
  const tz = ss_().getSpreadsheetTimeZone() || TZ;
  const kisisel = satirlar_(S_KEGT, a.code, 10).map(function (x) {
    const tarih = toDate_(x.v[2], x.v[2], tz);
    const e = { id: x.v[8], start: toTime_(x.v[3], x.v[3], tz), end: toTime_(x.v[4], x.v[4], tz), title: x.v[5], zoom: x.v[6], desc: x.v[7], dosyalar: dosyalarOku_(x.v[9]) };
    if (tarih) e.date = tarih; else e.days = weekdays_(x.v[2]);
    return e;
  }).filter(function (e) { return e.id && e.title && (e.date || e.days); });
  const yapSh = sheet_(S_YAP);
  const yapilacak = satirlar_(S_YAP, a.code, Math.max(yapSh.getLastColumn(), 5)).map(function (x) {
    const isler = x.v.slice(4).filter(function (t) { return String(t).trim(); }).map(function (t) {
      t = String(t).trim();
      const bitti = /^(✅|☑|✔|\[x\])/i.test(t);
      return { metin: t.replace(/^(✅|⬜|☑|☐|✔|\[x\]|\[ \])\s*/i, ''), bitti: bitti };
    });
    return { tarih: x.v[3], isler: isler };
  }).filter(function (y) { return /^\d{4}-\d{2}-\d{2}$/.test(y.tarih); });
  const zincir = satirlar_(S_ZINCIR, a.code, 9 + PARCA_SAYI).map(function (x) {
    let z = null;
    try { z = JSON.parse(parcaOku_(x.v, 9) || 'null'); } catch (e) {}
    if (!z || typeof z !== 'object') return null;
    z.id = x.v[8];
    return z;
  }).filter(function (z) { return z && z.id; });
  const cevap = { ok: true, gunluk: gunluk, egitim: egitim, balik: balik, grup: grup_(a), durumlar: durumlar_(), kisisel: kisisel, akvaryum: a.akvaryum, yapilacak: yapilacak, zincir: zincir };
  if (kkIzinli_(kisiAnahtarlari_(a))) { cevap.kk = kkNotlari_(a.code); cevap.ko = kkOkumalari_(a.code); }
  return cevap;
}

/** Balık durumları (renkler ve anlamları) — "Balık Durumları" sayfasından. */
function durumlar_() {
  const sh = findSheet_(S_DURUM);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues()
    .map(function (r) { return { emoji: String(r[0]).trim(), ad: String(r[1]).trim() }; })
    .filter(function (d) { return d.emoji; });
}

/** "🟠 Geldi, gelecek" → "🟠" */
function durumEmoji_(s) { return String(s || '').trim().split(/\s+/)[0] || ''; }

/** Kişinin grubundaki herkesin balıkları (rapor ve "Grubum" için). Grup yoksa yalnızca kendisi. */
function grup_(a) {
  const benim = grupAnahtarlari_(a.bolge, a.takim, a.group);
  const ps = sheet_(S_PEOPLE);
  const last = ps.getLastRow();
  const uyeler = [];
  const gorulen = {};
  if (last >= 2) {
    ps.getRange(2, 1, last - 1, C_TAKIM).getDisplayValues().forEach(function (r) {
      const kod = normCode_(r[0]);
      if (!kod || gorulen[kod] || isPassive_(r[4])) return;
      const ortak = kod === a.code || (benim.length && grupAnahtarlari_(r[10], r[11], r[2]).some(function (g) { return benim.indexOf(g) >= 0; }));
      if (!ortak) return;
      gorulen[kod] = 1;
      uyeler.push({ kod: kod, ad: String(r[1]).trim() || kod, ben: kod === a.code, baliklar: [] });
    });
  }
  const bs = sheet_(S_BALIK);
  if (bs.getLastRow() >= 2) {
    const harita = {};
    uyeler.forEach(function (u) { harita[u.kod] = u; });
    bs.getRange(2, 1, bs.getLastRow() - 1, 13).getDisplayValues().forEach(function (r) {
      const u = harita[normCode_(r[0])];
      if (!u || !r[9]) return;
      u.baliklar.push({ id: r[9], ad: r[2], soyad: r[3], tel: r[4], emoji: r[5], durum: durumEmoji_(r[10]), sonNot: r[8], egitim: Number(r[11]) || 0 });
    });
  }
  return { ad: grupAdi_(a), uyeler: uyeler };
}

/** Bir kaydı yazar ya da siler. b.tur: g (günlük) / e (eğitim notu) / b (balık); b.veri; b.sil */
function kayitYaz_(b) {
  const a = auth_(b);
  if (!a) return { ok: false, error: 'auth' };
  const v = b.veri || {};
  const simdi = stamp_();
  if (b.tur === 'k') {                       // kişiye özel eğitim
    const id = String(v.id || '');
    if (!id) return { ok: false, error: 'bad_request' };
    const sh = sheet_(S_KEGT);
    const row = bulSatir_(sh, a.code, 9, id);
    if (b.sil) { if (row) sh.deleteRow(row); return { ok: true }; }
    const gunAdlari = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
    let zaman = '';
    const tm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v.tarih || ''));
    if (tm) zaman = tm[3] + '.' + tm[2] + '.' + tm[1];
    else if (v.gunler && v.gunler.length) zaman = v.gunler.map(function (g) { return gunAdlari[Number(g) - 1]; }).filter(String).join(', ');
    if (!zaman || !String(v.title || '').trim()) return { ok: false, error: 'bad_request' };
    const dosyalar = (Array.isArray(v.dosyalar) ? v.dosyalar : []).slice(0, 30).filter(function (d) {
      return d && /^https:\/\/(drive|docs)\.google\.com\//.test(String(d.link || ''));
    }).map(function (d) { return String(d.ad || 'Dosya').replace(/[|\r\n]+/g, ' ').slice(0, 120) + ' | ' + String(d.link); }).join('\n');
    yazSatir_(sh, row, [a.code, a.name, zaman, String(v.start || ''), String(v.end || ''), String(v.title).slice(0, 200),
      String(v.zoom || '').slice(0, 500), kisalt_(String(v.desc || '')), id, dosyalar]);
    return { ok: true };
  }
  if (b.tur === 'y') {                       // yapılacaklar: kişi + gün başına bir satır, her iş ayrı sütunda
    const tarih = String(v.tarih || '');
    const tm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tarih);
    if (!tm) return { ok: false, error: 'bad_request' };
    const sh = sheet_(S_YAP);
    const row = bulSatir_(sh, a.code, 4, tarih);
    const isler = (Array.isArray(v.isler) ? v.isler : []).slice(0, 60).map(function (x) {
      return (x && x.bitti ? '✅ ' : '⬜ ') + String((x && x.metin) || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 500);
    }).filter(function (t) { return t.length > 2; });
    if (!isler.length) { if (row) sh.deleteRow(row); return { ok: true }; }
    const r = row || Math.max(sh.getLastRow(), 1) + 1;
    const eskiSon = sh.getLastColumn();
    if (eskiSon > 4) sh.getRange(r, 5, 1, eskiSon - 4).clearContent();
    const bitti = isler.filter(function (t) { return t.indexOf('✅') === 0; }).length;
    setTexts_(sh.getRange(r, 1, 1, 4 + isler.length), [[a.code, a.name, tm[3] + '.' + tm[2] + '.' + tm[1] + '  (' + bitti + '/' + isler.length + ')', tarih].concat(isler)]);
    for (let i = 0; i < isler.length; i++) {
      const c = 5 + i;
      if (!sh.getRange(1, c).getValue()) sh.getRange(1, c).setValue(i + 1 + '. iş').setFontWeight('bold').setBackground('#E8F5E9');
    }
    satirSabitle_(sh, r, 1);
    return { ok: true };
  }
  if (b.tur === 'kk' || b.tur === 'ko') {     // Kutsal Kitaplar: ayet renkleri / notları, okuma süresi
    if (!kkIzinli_(kisiAnahtarlari_(a))) return { ok: false, error: 'kapali' };
    return b.tur === 'kk' ? kkNotYaz_(a, v, !!b.sil, simdi) : kkOkumaYaz_(a, v, !!b.sil, simdi);
  }
  if (b.tur === 'z') {                       // "zinciri kırma" yıl mottosu (ve Eğitim Yılı ayarı)
    const id = String(v.id || '').slice(0, 40);
    if (!id) return { ok: false, error: 'bad_request' };
    const sh = sheet_(S_ZINCIR);
    const row = bulSatir_(sh, a.code, 9, id);
    if (b.sil) { if (row) sh.deleteRow(row); return { ok: true }; }
    const gorevler = (Array.isArray(v.gorevler) ? v.gorevler : []).slice(0, 30).map(function (g) {
      return { id: String((g && g.id) || '').slice(0, 12), emoji: String((g && g.emoji) || '').slice(0, 8), metin: String((g && g.metin) || '').replace(/[\r\n]+/g, ' ').slice(0, 120) };
    }).filter(function (g) { return g.id && g.metin; });
    const tikler = {};
    if (v.tikler && typeof v.tikler === 'object') Object.keys(v.tikler).forEach(function (t) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(t) && Array.isArray(v.tikler[t])) tikler[t] = v.tikler[t].slice(0, 30).map(function (x) { return String(x).slice(0, 12); });
    });
    const z = { yil: Number(v.yil) || '', motto: String(v.motto || '').slice(0, 200), yilAdi: String(v.yilAdi || '').slice(0, 40), gorevler: gorevler,
      kural: v.kural === 'biri' ? 'biri' : 'hepsi', hedef: Math.max(1, Math.min(7, Number(v.hedef) || 4)), renk: /^#[0-9a-fA-F]{6}$/.test(String(v.renk || '')) ? String(v.renk) : '',
      tikler: tikler, sayac: Number(v.sayac) || 0, olusturma: String(v.olusturma || '').slice(0, 40) };
    const yilYazi = id === 'egitim' ? 'Her yıl' : String(z.yil);
    const gorevYazi = id === 'egitim' ? 'Eğitim notları (otomatik)' : gorevler.map(function (g) { return (g.emoji ? g.emoji + ' ' : '') + g.metin; }).join(' · ');
    yazSatir_(sh, row, [a.code, a.name, yilYazi, z.motto, (z.yilAdi ? z.yilAdi + ' Yılı' : ''), gorevYazi, String(v.ozet || '').slice(0, 80), simdi, id]
      .concat(parcala_(JSON.stringify(z))));
    return { ok: true };
  }
  if (b.tur === 'a') {                       // akvaryum: seçilen çeşit ve besleme
    const tema = String(v.tema || '').slice(0, 60);
    a.sh.getRange(a.row, C_AKV, 1, 4).setNumberFormat('@').setValues([[tema, v.son ? yerelSaat_(v.son) : '', String(Number(v.toplam) || 0), String(Number(v.seri) || 0)]]);
    return { ok: true };
  }
  if (b.tur === 'g') {
    const tarih = String(v.tarih || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tarih)) return { ok: false, error: 'bad_request' };
    const sh = sheet_(S_GUNLUK);
    const row = bulSatir_(sh, a.code, 3, tarih);
    if (b.sil) { if (row) sh.deleteRow(row); return { ok: true }; }
    const metin = String(v.metin || '');
    yazSatir_(sh, row, [a.code, a.name, tarih, kisalt_(metin), String(kelime_(metin)), simdi].concat(parcala_(v.html)));
    return { ok: true };
  }
  if (b.tur === 'e') {
    const anahtar = String(v.anahtar || '');
    if (!anahtar) return { ok: false, error: 'bad_request' };
    const sh = sheet_(S_ENOT);
    const row = bulSatir_(sh, a.code, 8, anahtar);
    if (b.sil) { if (row) sh.deleteRow(row); return { ok: true }; }
    const b0 = { alt: String(v.alt || '').slice(0, 300), zoom: String(v.zoom || '').slice(0, 500) };
    // Not kişinin Google Drive'ında Doküman olarak duruyorsa metin yerine linkler yazılır.
    // Bilgisayar ve telefon ayrı Doküman yazar; gelen cihazınki eklenir, öbürü korunur.
    const gelen = v.doclar || (v.doc ? { bilgisayar: v.doc } : null);
    let doclar = null;
    if (gelen) {
      let eski = {};
      if (row) { try { const ob = JSON.parse(sh.getRange(row, 9).getValue() || '{}'); eski = ob.doclar || (ob.doc ? { bilgisayar: ob.doc } : {}); } catch (e) {} }
      doclar = {};
      ['bilgisayar', 'telefon'].forEach(function (c) {
        const d = gelen[c] || eski[c];
        if (d && /^https:\/\/docs\.google\.com\//.test(String(d.link || ''))) doclar[c] = { id: String(d.id || '').slice(0, 200), link: String(d.link) };
      });
      if (!Object.keys(doclar).length) doclar = null;
    }
    if (doclar) b0.doclar = doclar;
    const AD = { bilgisayar: 'Bilgisayar', telefon: 'Telefon' };
    const linkler = doclar ? Object.keys(doclar).map(function (c) { return AD[c] + ': ' + doclar[c].link; }).join('\n') : '';
    yazSatir_(sh, row, [a.code, a.name, String(v.baslik || '').slice(0, 300), String(v.tarih || ''), String(v.saat || ''),
      linkler || kisalt_(String(v.metin || '')), simdi, anahtar, JSON.stringify(b0)].concat(parcala_(linkler ? '' : v.html)));
    return { ok: true };
  }
  if (b.tur === 'b') {
    const id = String(v.id || '');
    if (!id) return { ok: false, error: 'bad_request' };
    const sh = sheet_(S_BALIK), ns = sheet_(S_BNOT);
    const row = bulSatir_(sh, a.code, 10, id);
    // bu balığın Excel'deki notları
    const varOlan = satirlar_(S_BNOT, a.code, 8).filter(function (x) { return x.v[5] === id; });
    if (b.sil) {
      varOlan.map(function (x) { return x.row; }).sort(function (p, q) { return q - p; }).forEach(function (r) { ns.deleteRow(r); });
      if (row) sh.deleteRow(row);
      return { ok: true };
    }
    const balikAdi = (String(v.ad || '') + ' ' + String(v.soyad || '')).trim();
    const notlar = (v.notlar || []).slice(0, 2000);
    const egitimler = (v.egitimler || []).slice(0, 2000);
    const istenen = {};
    notlar.forEach(function (n) { istenen[String(n.id)] = n; });
    egitimler.forEach(function (n) { istenen[String(n.id)] = n; });
    const bulunan = {};
    const silinecek = [];
    varOlan.forEach(function (x) { if (istenen[x.v[6]]) bulunan[x.v[6]] = x.row; else silinecek.push(x.row); });
    silinecek.sort(function (p, q) { return q - p; }).forEach(function (r) { ns.deleteRow(r); });
    // balık adı değiştiyse eski notlardaki adı da güncelle
    satirlar_(S_BNOT, a.code, 8).forEach(function (x) { if (x.v[5] === id && x.v[2] !== balikAdi) setText_(ns.getRange(x.row, 3), balikAdi); });
    const yeni = notlar.filter(function (n) { return !bulunan[String(n.id)]; }).map(function (n) {
      return [a.code, a.name, balikAdi, yerelSaat_(n.t), kisalt_(String(n.metin || '')), id, String(n.id), 'Not'];
    }).concat(egitimler.filter(function (n) { return !bulunan[String(n.id)]; }).map(function (n) {
      return [a.code, a.name, balikAdi, yerelSaat_(n.t), '🎓 ' + kisalt_(String(n.konu || 'Eğitim')), id, String(n.id), 'Eğitim'];
    }));
    if (yeni.length) {
      const ilk = Math.max(ns.getLastRow(), 1) + 1;
      setTexts_(ns.getRange(ilk, 1, yeni.length, 8), yeni);
      satirSabitle_(ns, ilk, yeni.length);
    }
    const sonNot = notlar.length ? String(notlar[0].metin || '').slice(0, 200) : '';
    const durum = String(v.durum || '');
    const durumAd = (durumlar_().filter(function (d) { return d.emoji === durum; })[0] || {}).ad || '';
    yazSatir_(sh, bulSatir_(sh, a.code, 10, id), [a.code, a.name, String(v.ad || '').slice(0, 100), String(v.soyad || '').slice(0, 100),
      String(v.tel || '').slice(0, 40), String(v.emoji || '🐟').slice(0, 8), yerelSaat_(v.eklendi), String(notlar.length), sonNot, id,
      durum ? (durum + ' ' + durumAd).trim() : '', String(egitimler.length), egitimler.length ? String(egitimler[0].konu || '').slice(0, 200) : '']);
    return { ok: true };
  }
  return { ok: false, error: 'bad_request' };
}

/** Sayfada A sütunu kişinin kodu olan satırlar: [{ row, v: [hücreler] }] */
function satirlar_(ad, code, sutun) {
  const sh = sheet_(ad);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const vals = sh.getRange(2, 1, last - 1, Math.max(sutun, 1)).getDisplayValues();
  const out = [];
  for (let i = 0; i < vals.length; i++) if (normCode_(vals[i][0]) === code) out.push({ row: i + 2, v: vals[i] });
  return out;
}

function bulSatir_(sh, code, anahtarSutun, deger) {
  const last = sh.getLastRow();
  if (last < 2) return 0;
  const a = sh.getRange(2, 1, last - 1, 1).getDisplayValues();
  const k = sh.getRange(2, anahtarSutun, last - 1, 1).getDisplayValues();
  for (let i = 0; i < a.length; i++) if (normCode_(a[i][0]) === code && String(k[i][0]) === deger) return i + 2;
  return 0;
}

function yazSatir_(sh, row, degerler) {
  const r = row || Math.max(sh.getLastRow(), 1) + 1;
  setTexts_(sh.getRange(r, 1, 1, degerler.length), [degerler]);
  satirSabitle_(sh, r, 1);
}

/** Uzun / çok satırlı yazı satırı büyütmesin: hücreyi kırp, satır yüksekliğini sabitle (tam metin hücreye tıklayınca görünür). */
function satirSabitle_(sh, ilk, sayi) {
  try {
    sh.getRange(ilk, 1, sayi, sh.getMaxColumns()).setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP).setVerticalAlignment('top');
    sh.setRowHeightsForced(ilk, sayi, SATIR_YUK);
  } catch (e) {}
}

/** Kurulumda bir kez: kişilerin yazdığı sayfaları düzenler (satırlar küçük, iç sütunlar gizli). */
function gorunumDuzenle_() {
  const ayar = [
    // [sayfa, geniş sütunlar, gizlenecek ilk sütun, gizlenecek sütun sayısı]
    [S_GUNLUK, [[4, 420]], 7, PARCA_SAYI],
    [S_ENOT, [[3, 220], [6, 420]], 8, 2 + PARCA_SAYI],
    [S_BALIK, [[9, 300], [11, 200], [13, 220]], 10, 1],
    [S_BNOT, [[5, 420]], 6, 2],
    [S_EDU, [[6, 420]], 0, 0],
    [S_KEGT, [[6, 220], [8, 360], [10, 360]], 9, 1],
    [S_YAP, [[3, 150], [5, 220], [6, 220], [7, 220], [8, 220], [9, 220]], 4, 1],
    [S_ZINCIR, [[4, 260], [5, 140], [6, 320], [7, 170]], 9, 1 + PARCA_SAYI],
    [S_KKICERIK, [[1, 170], [3, 160], [4, 140], [5, 480], [6, 140]], 0, 0],
    [S_KKNOT, [[3, 140], [7, 420], [8, 150]], 0, 0],
    [S_KKOKU, [[3, 140], [5, 130], [6, 150]], 7, 1],
  ];
  ayar.forEach(function (x) {
    const sh = findSheet_(x[0]);
    if (!sh) return;
    try {
      x[1].forEach(function (g) { sh.setColumnWidth(g[0], g[1]); });
      if (x[3]) sh.hideColumns(x[2], x[3]);
      if (sh.getLastRow() >= 2) satirSabitle_(sh, 2, sh.getLastRow() - 1);
    } catch (e) {}
  });
}

/** Biçimli metni (HTML) hücrelere böler; her zaman PARCA_SAYI hücre döner (kalanlar boş). */
function parcala_(html) {
  const s = String(html || '');
  const out = [];
  for (let i = 0; i < PARCA_SAYI; i++) out.push(s.slice(i * PARCA, (i + 1) * PARCA));
  return out;
}
function parcaOku_(v, bas) { return v.slice(bas, bas + PARCA_SAYI).join(''); }
function kisalt_(s) { return s.length > PARCA ? s.slice(0, PARCA - 1) + '…' : s; }
function kelime_(s) { const t = String(s).trim(); return t ? t.split(/\s+/).length : 0; }
function duzHtml_(t) {
  return String(t || '').split('\n').map(function (x) {
    return '<p>' + x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</p>';
  }).join('');
}
/** ISO tarih → Excel'de okunur "2026-12-03 14:05" (İstanbul saati) */
function yerelSaat_(iso) {
  const d = iso ? new Date(iso) : new Date();
  return Utilities.formatDate(isNaN(d) ? new Date() : d, TZ, 'yyyy-MM-dd HH:mm');
}
/** "2026-12-03 14:05" → "2026-12-03T14:05:00+03:00" */
function isoSaat_(s) {
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})/.exec(String(s || ''));
  return m ? m[1] + 'T' + m[2] + ':' + m[3] + ':00+03:00' : '';
}

// ------------------------------------------------------------------ Gemini ile dikte (yalnızca izin verilen kişiler)

const AYAR_ANAHTAR = 'Gemini API anahtarı';
const AYAR_KIMLER = 'Gemini dikte kullananlar';
const AYAR_MODEL = 'Gemini modeli (isteğe bağlı)';

function durumlariDoldur_(sh) {
  setTexts_(sh.getRange(2, 1, 4, 2), [['🟠', 'Geldi, gelecek'], ['🟡', 'Gelmedi, kontrol edilecek, aranmalı'], ['🔵', 'Bu ay dahil olamayacak'], ['🔴', 'Katılmak istemiyor']]);
  try { sh.setColumnWidth(2, 360); } catch (e) {}
  return 4;
}

function ayarlariDoldur_(sh) {
  setTexts_(sh.getRange(2, 1, 4, 3), [
    [AYAR_ANAHTAR, '', 'aistudio.google.com/apikey → "Create API key" → anahtarı B hücresine yapıştırın. Kimseyle paylaşmayın.'],
    [AYAR_KIMLER, '', 'Gemini ile yazıya çevirme kimlerde çalışsın: giriş no / ad soyad, virgülle. Boş = kimse. Diğerleri bilgisayardaki modeli kullanır.'],
    [AYAR_MODEL, '', 'Boş bırakın: en uygun hızlı (Flash) model kendiliğinden seçilir.'],
    [AYAR_KK, '', AYAR_KK_ACIKLAMA],
  ]);
  try { sh.setColumnWidth(1, 230); sh.setColumnWidth(2, 320); sh.setColumnWidth(3, 520); } catch (e) {}
  return 4;
}

/** Ayarlar'da satır yoksa ekler (açıklamasıyla); değerini döner. */
function ayarSatiri_(etiket, aciklama) {
  const sh = sheet_(S_AYAR);
  const last = sh.getLastRow();
  const v = last >= 2 ? sh.getRange(2, 1, last - 1, 2).getDisplayValues() : [];
  const k = key_(etiket);
  for (let i = 0; i < v.length; i++) if (key_(v[i][0]) === k) return String(v[i][1]).trim();
  setTexts_(sh.getRange(Math.max(last, 1) + 1, 1, 1, 3), [[etiket, '', aciklama]]);
  return '';
}

function ayar_(etiket) {
  const sh = findSheet_(S_AYAR);
  if (!sh || sh.getLastRow() < 2) return '';
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues();
  const k = key_(etiket);
  for (let i = 0; i < v.length; i++) if (key_(v[i][0]) === k) return String(v[i][1]).trim();
  return '';
}

function geminiIzinli_(keys) {
  if (!ayar_(AYAR_ANAHTAR)) return false;
  const kimler = ayar_(AYAR_KIMLER);
  if (!kimler) return false;
  return targets_(kimler, keys);
}

/** Uygun Gemini modelini bulur (adlar zamanla değiştiği için listeden seçer); 6 saat hatırlar. */
function geminiModeli_(anahtar) {
  const elle = ayar_(AYAR_MODEL);
  if (elle) return elle.indexOf('models/') === 0 ? elle : 'models/' + elle;
  const c = CacheService.getScriptCache();
  const onbellek = c.get('gemini_model');
  if (onbellek) return onbellek;
  let secilen = 'models/gemini-flash-latest';
  try {
    const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', {
      headers: { 'x-goog-api-key': anahtar }, muteHttpExceptions: true,
    });
    const liste = (JSON.parse(r.getContentText()).models || []).filter(function (m) {
      return (m.supportedGenerationMethods || []).indexOf('generateContent') >= 0;
    }).map(function (m) { return m.name; });
    if (liste.indexOf('models/gemini-flash-latest') < 0) {
      let enIyi = null, surum = -1;
      liste.forEach(function (n) {
        const m = /^models\/gemini-(\d+(?:\.\d+)?)-flash$/.exec(n);
        if (m && Number(m[1]) > surum) { surum = Number(m[1]); enIyi = n; }
      });
      if (enIyi) secilen = enIyi;
    }
  } catch (e) {}
  c.put('gemini_model', secilen, 21600);
  return secilen;
}

/** 15 saniyelik ses parçasını (WAV, base64) Gemini'ye yazdırır. */
function sesYazi_(b) {
  const a = auth_(b);
  if (!a) return { ok: false, error: 'auth' };
  const keys = kisiAnahtarlari_(a);
  if (!geminiIzinli_(keys)) return { ok: false, error: 'kapali' };
  const ses = String(b.ses || '');
  if (!ses || ses.length > 8000000) return { ok: false, error: 'bad_request' };
  const anahtar = ayar_(AYAR_ANAHTAR);
  const model = geminiModeli_(anahtar);
  const onceki = String(b.onceki || '').slice(-300);
  const istem = 'Bu, Türkçe bir eğitimden alınmış kısa bir ses parçası. Konuşulanları Türkçe olarak kelimesi kelimesine, ' +
    'doğru büyük harf ve noktalamayla yazıya dök. Özetleme, yorum ekleme, çeviri yapma; başlık, açıklama ya da tırnak ekleme. ' +
    'Yalnızca konuşmanın metnini yaz. Konuşma yoksa, yalnızca müzik ya da gürültü varsa veya anlaşılmıyorsa tamamen boş yanıt ver.' +
    (onceki ? '\nBağlam için bir önceki kısmın sonu (bunu tekrar yazma): «' + onceki + '»' : '');
  const govde = {
    contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'audio/wav', data: ses } }, { text: istem }] }],
    generationConfig: { temperature: 0 },
  };
  const c = CacheService.getScriptCache();
  const dusunmeYok = c.get('gemini_dusunme') !== 'hayir';
  if (dusunmeYok) govde.generationConfig.thinkingConfig = { thinkingBudget: 0 };
  const iste = function (g) {
    return UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/' + model + ':generateContent', {
      method: 'post', contentType: 'application/json', payload: JSON.stringify(g),
      headers: { 'x-goog-api-key': anahtar }, muteHttpExceptions: true,
    });
  };
  let r = iste(govde);
  if (r.getResponseCode() === 400 && dusunmeYok) {
    // Bu model "düşünme kapalı" ayarını kabul etmiyor: ayarsız tekrar dene ve hatırla
    delete govde.generationConfig.thinkingConfig;
    c.put('gemini_dusunme', 'hayir', 21600);
    r = iste(govde);
  }
  const kod = r.getResponseCode();
  let j = {};
  try { j = JSON.parse(r.getContentText()); } catch (e) {}
  if (kod !== 200) {
    if (kod === 404) c.remove('gemini_model');
    const m = (j.error && j.error.message) || ('HTTP ' + kod);
    return { ok: false, error: 'gemini', kod: kod, mesaj: String(m).slice(0, 200) };
  }
  const parcalar = (((j.candidates || [])[0] || {}).content || {}).parts || [];
  const metin = parcalar.map(function (p) { return p.text || ''; }).join('').trim();
  return { ok: true, metin: metin, model: model.replace('models/', '') };
}

// ------------------------------------------------------------------ yardımcılar

// ------------------------------------------------------------------ Kutsal Kitaplar (yalnızca izin verilen kişiler)
// Blogspot sayfasının Excel'inden AYRI çalışır. Kur'an mealleri "Kur'an Mealleri (veri)" dosyasından yalnızca OKUNUR.

const AYAR_KK = 'Kutsal Kitaplar kullananlar';
const AYAR_KK_ACIKLAMA = 'Uygulamada "Kitaplar" sekmesini kimler görsün: giriş no / ad soyad / grup / bölge, virgülle. "Herkes" = herkes. Boş = kimse (sekme hiç görünmez).';
const AYAR_KK_MEAL = 'Kur\'an mealleri dosyası (isteğe bağlı)';
const KK_MEAL_DOSYA = '1ipkoXhUIjETsc4Dmh2UgeaCnfg-tcWMj4VUrqe7jXQU';   // "Kur'an Mealleri (veri)" — yalnızca sahibine açık
const KK_KURAN = "Kur'an-ı Kerim";
const KK_AYET = [7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135, 112, 78, 118, 64, 77, 227, 93, 88, 69, 60,
  34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30, 52, 52, 44,
  28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6];
const KK_RENK = { 1: 'Sarı', 2: 'Yeşil', 3: 'Mavi' };

function kkIzinli_(keys) {
  const kimler = ayarSatiri_(AYAR_KK, AYAR_KK_ACIKLAMA);
  if (!kimler) return false;                       // boş = kimse
  return targets_(kimler, keys);
}

/** "Kur'an", "kuran-ı kerim", "Kur’an" … hepsi aynı; Türkçe harf / büyük-küçük farkı yok. */
function kkSade_(s) {
  return String(s || '').toLocaleLowerCase('tr').replace(/[çÇ]/g, 'c').replace(/[ğĞ]/g, 'g').replace(/[ıİI]/g, 'i').replace(/[öÖ]/g, 'o')
    .replace(/[şŞ]/g, 's').replace(/[üÜ]/g, 'u').replace(/[âÂ]/g, 'a').replace(/[îÎ]/g, 'i').replace(/[ûÛ]/g, 'u').replace(/[^a-z0-9]/g, '');
}
function kkKitapAdi_(s) {
  const t = String(s || '').trim().slice(0, 60);
  return /^kuran/.test(kkSade_(t)) ? KK_KURAN : t;
}

/** Büyük metinler önbellekte parça parça durur (Google'da bir değer en fazla 100 KB). */
function onbellekYaz_(c, k, s) {
  const P = 30000, n = Math.max(1, Math.ceil(s.length / P)), o = {};
  for (let i = 0; i < n; i++) o[k + ':' + i] = s.slice(i * P, (i + 1) * P);
  o[k] = String(n);
  try { c.putAll(o, 21600); } catch (e) {}
}
function onbellekAl_(c, k) {
  const n = Number(c.get(k) || 0);
  if (!n) return null;
  const ks = [];
  for (let i = 0; i < n; i++) ks.push(k + ':' + i);
  const v = c.getAll(ks);
  let s = '';
  for (let i = 0; i < n; i++) { if (v[ks[i]] === undefined || v[ks[i]] === null) return null; s += v[ks[i]]; }
  return s;
}

function kkMealDosyasi_() {
  let d = '';
  try { d = ayarSatiri_(AYAR_KK_MEAL, 'Boş bırakın: "Kur\'an Mealleri (veri)" kullanılır. Başka bir dosya için linkini yapıştırın (sütunlar: Sure | Ayet | meal kimlikleri).'); } catch (e) {}
  const m = /\/d\/([a-zA-Z0-9_-]{20,})/.exec(d) || /^([a-zA-Z0-9_-]{20,})$/.exec(d);
  return m ? m[1] : KK_MEAL_DOSYA;
}

/** Bir surenin seçilen mealdeki ayetleri: [[ayet no, metin], …]. Altı saat önbellekte durur. */
function kkMealOku_(sure, meal) {
  const c = CacheService.getScriptCache(), ck = 'kkm:' + meal + ':' + sure;
  const hazir = onbellekAl_(c, ck);
  if (hazir) return JSON.parse(hazir);
  const ss = SpreadsheetApp.openById(kkMealDosyasi_());
  const sh = ss.getSheetByName('mealler') || ss.getSheets().filter(function (x) { return x.getLastColumn() > 2; })[0];
  if (!sh) return null;
  let bas = null;
  try { bas = JSON.parse(c.get('kkm:bas:' + ss.getId()) || 'null'); } catch (e) {}
  if (!bas) {
    bas = {};
    sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].forEach(function (x, i) { if (String(x).trim()) bas[String(x).trim()] = i + 1; });
    c.put('kkm:bas:' + ss.getId(), JSON.stringify(bas), 21600);
  }
  const col = bas[meal];
  if (!col || col < 3) return null;
  let ilk = 2, n = KK_AYET[sure - 1];
  for (let i = 0; i < sure - 1; i++) ilk += KK_AYET[i];
  let ab = sh.getRange(ilk, 1, n, 2).getDisplayValues();
  if (Number(ab[0][0]) !== sure || Number(ab[0][1]) !== 1) {   // sıra farklıysa A sütunundan bul
    const a = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getDisplayValues();
    ilk = 0; n = 0;
    for (let i = 0; i < a.length; i++) if (Number(a[i][0]) === sure) { if (!ilk) ilk = i + 2; n++; }
    if (!ilk) return [];
    ab = sh.getRange(ilk, 1, n, 2).getDisplayValues();
  }
  const m = sh.getRange(ilk, col, n, 1).getDisplayValues();
  const out = [];
  for (let i = 0; i < n; i++) {
    if (Number(ab[i][0]) !== sure) continue;
    const t = String(m[i][0]).replace(/\s+/g, ' ').trim();
    if (t) out.push([Number(ab[i][1]), t]);
  }
  onbellekYaz_(c, ck, JSON.stringify(out));
  return out;
}

/** Kutsal Kitap bölümü (getbible.net, Türkçe): [[ayet no, metin], …]. */
function kkKitapOku_(no, bolum) {
  const c = CacheService.getScriptCache(), ck = 'kkb:' + no + ':' + bolum;
  const hazir = onbellekAl_(c, ck);
  if (hazir) return JSON.parse(hazir);
  const r = UrlFetchApp.fetch('https://api.getbible.net/v2/turkish/' + no + '/' + bolum + '.json', { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return null;
  const d = JSON.parse(r.getContentText());
  const out = (d.verses || []).map(function (x) { return [Number(x.verse), String(x.text || '').replace(/\s+/g, ' ').trim()]; })
    .filter(function (x) { return x[0] > 0 && x[1]; }).sort(function (p, q) { return p[0] - q[0]; });
  if (out.length) onbellekYaz_(c, ck, JSON.stringify(out));
  return out;
}

/** { tur:'kuran', sure, meal } ya da { tur:'kitap', no (1–66), bolum } → ayetler */
function kkBolum_(b) {
  const a = auth_(b);
  if (!a) return { ok: false, error: 'auth' };
  if (!kkIzinli_(kisiAnahtarlari_(a))) return { ok: false, error: 'kapali' };
  if (b.tur === 'kuran') {
    const sure = Math.floor(Number(b.sure));
    const meal = String(b.meal || '');
    if (!(sure >= 1 && sure <= 114) || !/^[a-z0-9]{2,40}$/.test(meal)) return { ok: false, error: 'bad_request' };
    const l = kkMealOku_(sure, meal);
    if (l === null) return { ok: false, error: 'meal_yok' };
    return { ok: true, ayetler: l };
  }
  const no = Math.floor(Number(b.no)), bolum = Math.floor(Number(b.bolum));
  if (!(no >= 1 && no <= 66) || !(bolum >= 1 && bolum <= 150)) return { ok: false, error: 'bad_request' };
  const l = kkKitapOku_(no, bolum);
  if (!l || !l.length) return { ok: false, error: 'metin_yok' };
  return { ok: true, ayetler: l };
}

/** "Kutsal Kitap İçerik": bir bölümün Genel Not ve Tarihçe yazıları. */
function kkIcerik_(b) {
  const a = auth_(b);
  if (!a) return { ok: false, error: 'auth' };
  if (!kkIzinli_(kisiAnahtarlari_(a))) return { ok: false, error: 'kapali' };
  const kitap = kkSade_(kkKitapAdi_(b.kitap)), bolum = Math.floor(Number(b.bolum));
  const c = CacheService.getScriptCache();
  let satir = null;
  try { satir = JSON.parse(c.get('kki:hepsi') || 'null'); } catch (e) {}
  if (!satir) {
    const sh = sheet_(S_KKICERIK), last = sh.getLastRow();
    satir = last < 2 ? [] : sh.getRange(2, 1, last - 1, 6).getDisplayValues().filter(function (r) { return String(r[0]).trim() && String(r[4]).trim(); });
    const js = JSON.stringify(satir);
    if (js.length < 90000) c.put('kki:hepsi', js, 300);
  }
  const out = { ok: true, genelNot: [], tarihce: [] };
  satir.forEach(function (r) {
    if (kkSade_(kkKitapAdi_(r[0])) !== kitap || Math.floor(Number(String(r[1]).replace(/[^0-9]/g, ''))) !== bolum) return;
    const ar = String(r[2]).trim(), m = /^(\d+)\s*(?:[-–~:]\s*(\d+))?$/.exec(ar);
    const x = { aralik: ar, a1: m ? Number(m[1]) : 0, a2: m ? Number(m[2] || m[1]) : 0, metin: String(r[4]), yazan: String(r[5]).trim() };
    (/tarih/i.test(kkSade_(r[3])) ? out.tarihce : out.genelNot).push(x);
  });
  return out;
}

/** Kişinin bütün renk ve notları, bölüm bölüm: [{ kitap, bolum, ayetler: { no: { r, n, t } } }] */
function kkNotlari_(code) {
  const ters = { 'sari': 1, 'yesil': 2, 'mavi': 3 }, g = {};
  satirlar_(S_KKNOT, code, 8).forEach(function (x) {
    const kitap = kkKitapAdi_(x.v[2]), bolum = Number(x.v[3]), ayet = Number(x.v[4]);
    if (!kitap || !bolum || !ayet) return;
    const k = kitap + '|' + bolum;
    g[k] = g[k] || { kitap: kitap, bolum: bolum, ayetler: {} };
    g[k].ayetler[ayet] = { r: ters[kkSade_(x.v[5])] || 0, n: String(x.v[6] || ''), t: isoSaat_(x.v[7]) };
  });
  return Object.keys(g).map(function (k) { return g[k]; });
}
function kkOkumalari_(code) {
  return satirlar_(S_KKOKU, code, 7).map(function (x) {
    return { kitap: kkKitapAdi_(x.v[2]), bolum: Number(x.v[3]), saniye: Number(x.v[6]) || Math.round(Number(String(x.v[4]).replace(',', '.')) * 60) || 0, son: isoSaat_(x.v[5]) };
  }).filter(function (x) { return x.kitap && x.bolum; });
}

/** Bir bölümün renk/not kaydı: kişinin o bölümdeki satırları istenen duruma getirilir (eksikler eklenir, fazlalar silinir). */
function kkNotYaz_(a, v, sil, simdi) {
  const kitap = kkKitapAdi_(v.kitap), bolum = Math.floor(Number(v.bolum));
  if (!kitap || !(bolum >= 1 && bolum <= 150)) return { ok: false, error: 'bad_request' };
  const sh = sheet_(S_KKNOT);
  const istenen = {};
  const ayetler = sil ? {} : (v.ayetler && typeof v.ayetler === 'object' ? v.ayetler : {});
  Object.keys(ayetler).slice(0, 400).forEach(function (no) {
    const x = ayetler[no] || {}, n = Math.floor(Number(no)), r = Number(x.r) || 0, metin = String(x.n || '').slice(0, 5000);
    if (n >= 1 && n <= 300 && (KK_RENK[r] || metin.trim())) istenen[n] = { r: KK_RENK[r] ? r : 0, n: metin, t: x.t || '' };
  });
  const mevcut = {}, silinecek = [];
  satirlar_(S_KKNOT, a.code, 5).forEach(function (x) {
    if (kkKitapAdi_(x.v[2]) !== kitap || Number(x.v[3]) !== bolum) return;
    const n = Number(x.v[4]);
    if (istenen[n] && !mevcut[n]) mevcut[n] = x.row; else silinecek.push(x.row);
  });
  function satir(n) {
    const x = istenen[n];
    return [a.code, a.name, kitap, String(bolum), String(n), KK_RENK[x.r] || '', x.n, x.t ? yerelSaat_(x.t) : simdi];
  }
  Object.keys(mevcut).forEach(function (n) { setTexts_(sh.getRange(mevcut[n], 1, 1, 8), [satir(n)]); });
  silinecek.sort(function (p, q) { return q - p; }).forEach(function (r) { sh.deleteRow(r); });
  const yeni = Object.keys(istenen).filter(function (n) { return !mevcut[n]; }).sort(function (p, q) { return p - q; }).map(satir);
  if (yeni.length) {
    const ilk = Math.max(sh.getLastRow(), 1) + 1;
    setTexts_(sh.getRange(ilk, 1, yeni.length, 8), yeni);
    satirSabitle_(sh, ilk, yeni.length);
  }
  return { ok: true };
}

/** Okuma süresi: kişi + kitap + bölüm başına bir satır (toplam süre uygulamadan gelir). */
function kkOkumaYaz_(a, v, sil, simdi) {
  const kitap = kkKitapAdi_(v.kitap), bolum = Math.floor(Number(v.bolum));
  if (!kitap || !(bolum >= 1 && bolum <= 150)) return { ok: false, error: 'bad_request' };
  const sh = sheet_(S_KKOKU);
  const var0 = satirlar_(S_KKOKU, a.code, 4).filter(function (x) { return kkKitapAdi_(x.v[2]) === kitap && Number(x.v[3]) === bolum; });
  const row = var0.length ? var0[0].row : 0;
  if (sil) { if (row) sh.deleteRow(row); return { ok: true }; }
  const sn = Math.max(0, Math.min(Math.floor(Number(v.saniye) || 0), 1e7));
  yazSatir_(sh, row, [a.code, a.name, kitap, String(bolum), (Math.round(sn / 6) / 10).toLocaleString('tr-TR'), v.son ? yerelSaat_(v.son) : simdi, String(sn)]);
  return { ok: true };
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function ss_() {
  return SPREADSHEET_ID ? SpreadsheetApp.openById(SPREADSHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
}

function key_(name) { return String(name).trim().toLocaleLowerCase('tr'); }

const sheetCache_ = {};
function findSheet_(name) {
  const want = key_(name);
  const all = ss_().getSheets();
  for (let i = 0; i < all.length; i++) if (key_(all[i].getName()) === want) return all[i];
  return null;
}
function sheet_(name) {
  if (sheetCache_[name]) return sheetCache_[name];
  let sh = findSheet_(name);
  if (!sh) { ensureSheets_(); sh = findSheet_(name); }
  if (!sh) throw new Error('Sayfa bulunamadı: ' + name);
  return (sheetCache_[name] = sh);
}

function normCode_(v) {
  // Büyük harf; i/ı/İ/I aynı sayılır (klavye farkı kodu bozmasın)
  return String(v === null || v === undefined ? '' : v).trim().toLocaleUpperCase('tr').replace(/İ/g, 'I').replace(/\s+/g, ' ');
}

/** "Kimler" hücresi boşsa / "Herkes" ise herkes; doluysa anahtarlardan biri geçmeli. */
function targets_(cell, keys) {
  const raw = String(cell || '').trim();
  if (!raw || normCode_(raw) === 'HERKES') return true;
  const list = raw.split(/[,;\n]+/).map(normCode_).filter(String);
  for (let i = 0; i < list.length; i++) if (list[i] === 'HERKES' || keys.indexOf(list[i]) >= 0) return true;
  return false;
}

function findRow_(sheet, code, col) {
  const last = sheet.getLastRow();
  if (last < 2) return 0;
  const vals = sheet.getRange(2, col || 1, last - 1, 1).getDisplayValues();
  for (let i = 0; i < vals.length; i++) if (normCode_(vals[i][0]) === code) return i + 2;
  return 0;
}

function setText_(range, value) { range.setNumberFormat('@'); range.setValue(value); }
function setTexts_(range, values) { range.setNumberFormat('@'); range.setValues(values); }

function touchLogin_(sh, row, now) {
  const v = sh.getRange(row, C_LAST, 1, 3).getDisplayValues()[0];
  setTexts_(sh.getRange(row, C_LAST, 1, 3), [[now, v[1] || '0:00:00', String((Number(v[2]) || 0) + 1)]]);
}

function addLog_(code, name, dev, ev) {
  const lg = sheet_(S_LOG);
  setTexts_(lg.getRange(Math.max(lg.getLastRow(), 1) + 1, 1, 1, 5), [[stamp_(), code, name, dev, ev]]);
}

function stamp_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }

/** Hücredeki tarihi "yyyy-MM-dd" yapar (tarih hücresi ya da 27.11.2026 / 2026-11-27 yazısı). */
function toDate_(v, shown, tz) {
  if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  const s = String(shown || v || '').trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return m[1] + '-' + pad_(m[2]) + '-' + pad_(m[3]);
  m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})/.exec(s);
  if (m) return m[3] + '-' + pad_(m[2]) + '-' + pad_(m[1]);
  return '';
}

/** Hücredeki saati "HH:mm" yapar; boşsa "". */
function toTime_(v, shown, tz) {
  if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, tz, 'HH:mm');
  const s = String(shown || v || '').trim();
  const m = /^(\d{1,2})[:.](\d{2})/.exec(s);
  if (!m || Number(m[1]) > 24 || Number(m[2]) > 59) return '';
  if (Number(m[1]) === 24) return '23:59';
  return pad_(m[1]) + ':' + m[2];
}

function pad_(x) { x = String(x); return x.length < 2 ? '0' + x : x; }

function hash_(s) {
  let h = 0;
  s = String(s);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

function parseDur_(s) {
  const m = /^(\d+):(\d{1,2}):(\d{1,2})$/.exec(String(s).trim());
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
}

function fmtDur_(total) {
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h + ':' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}

function tooManyFails_() {
  return Number(CacheService.getScriptCache().get('fails') || 0) >= FAIL_LIMIT;
}

function addFail_() {
  const c = CacheService.getScriptCache();
  c.put('fails', String(Number(c.get('fails') || 0) + 1), FAIL_WINDOW_SEC);
}

// ------------------------------------------------------------------ ilk kurulum

/** Bir kez elle çalıştırabilirsiniz (Çalıştır ▸ kurulum); adresi tarayıcıda açmak da aynı işi yapar. */
function kurulum() {
  ensureSheets_();
  gorunumDuzenle_();
}

function ensureSheets_() {
  const ss = ss_();
  if (!ss) throw new Error('Bu betik bir E-Tabloya bağlı değil. E-Tabloyu açıp Uzantılar > Apps Script ile açılan betiğe yapıştırın.');
  const pHead = ['Giriş no', 'Ad Soyad', 'Grup (isteğe bağlı)', 'Şifre', 'Durum (Aktif / Pasif)', 'Cihaz (uygulama yazar)', 'Kayıt', 'Son giriş', 'Toplam süre (s:dk:sn)', 'Giriş sayısı',
    'Bölge (ör. İstanbul 1, İzmir)', 'Takım (ör. Takım 2)', 'Akvaryum', 'Son besleme', 'Toplam besleme', 'Besleme serisi (gün)'];
  const defs = [
    [S_PEOPLE, pHead, ['DENEME1', 'Deneme Kişi', '', '', 'Aktif'], true, migratePeople_],
    [S_CONTENT, ['Ad', 'Link (https://...)', 'Açıklama', 'Kimler (boş = kimse; Herkes; ya da giriş no / ad / grup, virgülle)'],
      ['Örnek içerik', 'https://www.youtube.com/', 'Örnek (silebilirsiniz) — yalnızca DENEME1 görür', 'DENEME1'], false, migrateLinks_],
    [S_EDU, ['Tarih ya da gün (05.12.2026 / Pazartesi / Hafta içi / Her gün)', 'Başlangıç', 'Bitiş', 'Eğitim adı', 'Zoom linki', 'Eğitim metni (emoji olabilir)', 'Kimler (boş = herkes)'],
      ['Pazartesi, Perşembe', '20:00', '21:00', 'Örnek sabit eğitim (silebilirsiniz)', '',
        '🌳 Haftalık eğitimimize hoş geldiniz!\n\n✅ Konu: Örnek konu\n⏰ Lütfen 5 dakika önce hazır olun.', ''], false, null],
    [S_LOG, ['Tarih-saat', 'Giriş no', 'Ad', 'Cihaz', 'Olay'], null, false, null],
    [S_DAILY, ['Tarih', 'Giriş no', 'Ad', 'Süre (s:dk:sn)', 'Saniye'], null, false, null],
    [S_CRASH, ['Tarih-saat', 'Cihaz', 'Giriş no', 'Ad', 'Sürüm', 'Model', 'Rapor'], null, false, null],
    [S_GUNLUK, ['Giriş no', 'Ad Soyad', 'Tarih', 'Günlük', 'Kelime', 'Son değişiklik', 'Biçimli metin (uygulama kullanır) →'], null, true, null],
    [S_ENOT, ['Giriş no', 'Ad Soyad', 'Eğitim', 'Eğitim tarihi', 'Saat', 'Not', 'Son değişiklik', 'Anahtar (uygulama)', 'Bilgi (uygulama)', 'Biçimli metin (uygulama kullanır) →'], null, true, null],
    [S_BALIK, ['Giriş no', 'Ad Soyad', 'Balık adı', 'Balık soyadı', 'Telefon', 'Balık', 'Eklendi', 'Not sayısı', 'Son not', 'Kimlik (uygulama)', 'Durum', 'Eğitim sayısı', 'Son eğitim'], null, true, null],
    [S_BNOT, ['Giriş no', 'Ad Soyad', 'Balık', 'Tarih-saat', 'Not', 'Balık kimliği (uygulama)', 'Not kimliği (uygulama)', 'Tür (Not / Eğitim)'], null, true, null],
    [S_DURUM, ['Renk', 'Anlamı (raporun altında yazar)'], null, false, durumlariDoldur_],
    [S_KEGT, ['Giriş no', 'Ad Soyad', 'Tarih ya da gün', 'Başlangıç', 'Bitiş', 'Eğitim adı', 'Link', 'Açıklama', 'Kimlik (uygulama)', 'Dosyalar (Google Drive)'], null, true, null],
    [S_YAP, ['Giriş no', 'Ad Soyad', 'Tarih (yapılan/toplam)', 'Gün (uygulama)', '1. iş', '2. iş', '3. iş', '4. iş', '5. iş'], null, true, null],
    [S_ZINCIR, ['Giriş no', 'Ad Soyad', 'Yıl', 'Motto', 'Yılın adı', 'Görevler', 'Halka (kapanan/toplam · gün)', 'Son değişiklik', 'Kimlik (uygulama)', 'Veri (uygulama) →'], null, true, null],
    [S_KKICERIK, ['Kitap (ör. Matta / Kur\'an-ı Kerim)', 'Bölüm (Kur\'an\'da sure no)', 'Ayet aralığı (ör. 1-5; boş = tüm bölüm)', 'Tür (Genel Not / Tarihçe)', 'Metin', 'Yazan (isteğe bağlı)'], null, false, null],
    [S_KKNOT, ['Giriş no', 'Ad Soyad', 'Kitap', 'Bölüm', 'Ayet', 'Renk', 'Not', 'Tarih'], null, true, null],
    [S_KKOKU, ['Giriş no', 'Ad Soyad', 'Kitap', 'Bölüm', 'Okuma süresi (dk)', 'Son okuma', 'Saniye (uygulama)'], null, true, null],
    [S_AYAR, ['Ayar', 'Değer', 'Açıklama'], null, false, ayarlariDoldur_],
  ];
  defs.forEach(function (d) {
    let sh = findSheet_(d[0]);
    if (sh) {
      for (let col = 1; col <= d[1].length; col++) {
        if (!String(sh.getRange(1, col).getDisplayValue()).trim()) sh.getRange(1, col).setValue(d[1][col - 1]).setFontWeight('bold');
      }
      return; // var olan sayfanın verisine dokunma
    }
    sh = ss.insertSheet(d[0]);
    sh.getRange(1, 1, 1, d[1].length).setValues([d[1]]).setFontWeight('bold');
    sh.setFrozenRows(1);
    if (d[3]) {
      sh.getRange(2, 1, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat('@');
      if (d[0] === S_PEOPLE) sh.getRange(2, C_PWD, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat('@');
    }
    const moved = d[4] ? d[4](sh) : 0;
    if (!moved && d[2]) setTexts_(sh.getRange(2, 1, 1, d[2].length), [d[2]]);
  });
  try { ayarSatiri_(AYAR_KK, AYAR_KK_ACIKLAMA); } catch (e) {}
  ss.getSheets().forEach(function (s) {
    if (/^(sayfa|sheet)1$/i.test(s.getName()) && s.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(s);
  });
}

/** Meyvem'deki "yetkili kişiler giriş no" numaralarını yeni "Kişiler" sayfasına bir kez kopyalar. */
function migratePeople_(sh) {
  const old = findSheet_(S_OLD_AUTH);
  if (!old || old.getLastRow() < 2) return 0;
  const rows = old.getRange(2, 1, old.getLastRow() - 1, 1).getDisplayValues()
    .map(function (r) { return String(r[0]).trim(); }).filter(String)
    .map(function (no) { return [no, '', '', '', 'Aktif']; });
  if (rows.length) setTexts_(sh.getRange(2, 1, rows.length, 5), rows);
  return rows.length;
}

/** Meyvem'deki "web site linkleri" satırlarını "İçerikler"e bir kez kopyalar (Kimler boş = henüz kimse görmez). */
function migrateLinks_(sh) {
  const old = findSheet_(S_OLD_LINKS);
  if (!old || old.getLastRow() < 2) return 0;
  const rows = old.getRange(2, 1, old.getLastRow() - 1, 3).getDisplayValues()
    .filter(function (r) { return /^https:\/\//i.test(String(r[1]).trim()); })
    .map(function (r) { return [String(r[0]).trim(), String(r[1]).trim(), String(r[2]).trim(), '']; });
  if (rows.length) setTexts_(sh.getRange(2, 1, rows.length, 4), rows);
  return rows.length;
}
