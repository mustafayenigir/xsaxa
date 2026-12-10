// Sekmelik arayüzü. Veriler ana süreçteki veri.json dosyasında durur; burada düz JavaScript nesnesi olarak tutulur.
'use strict';
const api = window.platform;
const TELEFON = api.tur === 'telefon';
if (TELEFON) document.documentElement.classList.add('telefon');

// ==================================================================== yardımcılar
const $ = (s, k = document) => k.querySelector(s);
const $$ = (s, k = document) => [...k.querySelectorAll(s)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kimlik = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const sayi = (n) => new Intl.NumberFormat('tr-TR').format(n);

const RENKLER = [
  { id: 'mavi', ad: 'Mavi', k: '#3b82f6' },
  { id: 'kirmizi', ad: 'Kırmızı', k: '#ef4444' },
  { id: 'sari', ad: 'Sarı', k: '#eab308' },
  { id: 'yesil', ad: 'Yeşil', k: '#22c55e' },
  { id: 'pembe', ad: 'Pembe', k: '#ec4899' },
  { id: 'mor', ad: 'Mor', k: '#8b5cf6' },
  { id: 'camgobegi', ad: 'Camgöbeği', k: '#06b6d4' },
  { id: 'turuncu', ad: 'Turuncu', k: '#f97316' },
  { id: 'gri', ad: 'Gri', k: '#8a90a6' },
];
const renk = (id) => (RENKLER.find((r) => r.id === id) || RENKLER[0]).k;

const DURUMLAR = {
  sonra: { ad: 'Sonra yapılacak', ikon: '⏰' },
  incele: { ad: 'Sonra incele', ikon: '👀' },
  bitti: { ad: 'Bitti', ikon: '✓' },
};

function alanAdi(url) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (_) { return url || ''; } }
function hostRenk(host) {
  let h = 0;
  for (const c of host) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `hsl(${h % 360} 55% 52%)`;
}
const ilkSatir = (s) => String(s || '').split('\n').find((x) => x.trim()) || '';
// Notlar biçimli (HTML) saklanır; önizleme ve arama için düz metne çevrilir
const notDuz = (h) => Editor.duzMetin(h);
const notOn = (h) => ilkSatir(notDuz(h));
const tarihBicim = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const gunBicim = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' });
const saatBicim = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit' });
function kisaTarih(iso) {
  const d = new Date(iso); if (isNaN(d)) return '';
  const bugun = new Date(); const yarin = new Date(); yarin.setDate(bugun.getDate() + 1);
  const ayni = (a, b) => a.toDateString() === b.toDateString();
  if (ayni(d, bugun)) return 'Bugün ' + saatBicim.format(d);
  if (ayni(d, yarin)) return 'Yarın ' + saatBicim.format(d);
  return gunBicim.format(d) + ' ' + saatBicim.format(d);
}
function uzunTarih(t) { const d = new Date(t); return isNaN(d) ? '' : tarihBicim.format(d); }
function yerelISO(iso) {
  const d = new Date(iso); if (isNaN(d)) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function boyut(b) {
  if (b >= 1024 ** 3) return (b / 1024 ** 3).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' GB';
  if (b >= 1024 ** 2) return Math.round(b / 1024 ** 2).toLocaleString('tr-TR') + ' MB';
  return Math.round(b / 1024).toLocaleString('tr-TR') + ' KB';
}
function sure(sn) {
  const g = Math.floor(sn / 86400), s = Math.floor((sn % 86400) / 3600), d = Math.floor((sn % 3600) / 60);
  if (g) return `${g} gün ${s} sa`;
  if (s) return `${s} sa ${d} dk`;
  return `${d} dk`;
}

// Yazılan metinden linkleri çıkarır: "https://..", "www.ornek.com", "ornek.com/sayfa"
function linkleriCikar(metin) {
  const sonuc = [];
  const kalan = [];
  for (let p of String(metin || '').split(/[\s<>"]+/).filter(Boolean)) {
    const ham = p;
    p = p.replace(/[),.;!?]+$/, '');
    if (!/^https?:\/\//i.test(p)) {
      if (/^www\./i.test(p) || /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(p)) p = 'https://' + p;
      else { kalan.push(ham); continue; }
    }
    try {
      const u = new URL(p);
      if ((u.protocol === 'http:' || u.protocol === 'https:') && (u.hostname.includes('.') || u.hostname === 'localhost')) sonuc.push(u.href);
      else kalan.push(ham);
    } catch (_) { kalan.push(ham); }
  }
  return { urller: [...new Set(sonuc)], metin: kalan.join(' ').trim() };
}

// ==================================================================== veri
function bosAyarlar() {
  return { tarayici: '', yeniPencere: true, tema: 'sistem', tepside: false, windowsIleBaslat: false };
}
function yeniGrup(ad, renkId) {
  return { id: kimlik(), ad: ad || 'Yeni grup', renk: renkId || RENKLER[0].id, not: '', acik: true, gruplar: [], linkler: [], olustu: Date.now() };
}
function yeniLink(url, baslik) {
  return { id: kimlik(), url, baslik: baslik || alanAdi(url), not: '', durum: '', hatirlat: '', hatirlatildi: false, olustu: Date.now(), acilis: 0, sonAcilis: 0 };
}
function duzelt(gruplar) {
  for (const g of gruplar) {
    g.id = g.id || kimlik();
    g.ad = g.ad || 'Grup';
    g.renk = g.renk || 'mavi';
    g.not = g.not || '';
    g.gruplar = Array.isArray(g.gruplar) ? g.gruplar : [];
    g.linkler = (Array.isArray(g.linkler) ? g.linkler : []).filter((l) => l && l.url).map((l) => Object.assign(yeniLink(l.url), l, { id: l.id || kimlik() }));
    duzelt(g.gruplar);
  }
  return gruplar;
}

let veri;
try { veri = JSON.parse(api.yukle() || 'null'); } catch (_) { veri = null; }
if (!veri || !Array.isArray(veri.gruplar)) veri = { surum: 2, gruplar: [], notDefteri: '' };
veri.ayarlar = Object.assign(bosAyarlar(), veri.ayarlar || {});
veri.notDefteri = veri.notDefteri || '';
duzelt(veri.gruplar);
if ((veri.surum || 1) < 2) {
  // Önceki sürümde notlar düz yazıydı: biçimli nota çevir
  for (const { g } of gez()) { g.not = Editor.metindenHtml(g.not); for (const l of g.linkler) l.not = Editor.metindenHtml(l.not); }
  veri.notDefteri = Editor.metindenHtml(veri.notDefteri);
  veri.surum = 2;
}
veri.senkron = Object.assign({ kod: '', imlec: 0, imzalar: {}, sonBasari: 0, tablo: '' }, veri.senkron || {});

let kayitZamanlayici = null;
function kaydet() { kaydetSessiz(); senkronPlanla(); hatirlatmalariBildir(); }
function kaydetSessiz() {
  clearTimeout(kayitZamanlayici);
  kayitZamanlayici = setTimeout(() => {
    kayitZamanlayici = null;
    api.kaydet(JSON.stringify(veri)).then((ok) => { if (!ok) toast('⚠️ Kaydedilemedi. Disk dolu olabilir.'); });
  }, 300);
}
window.addEventListener('beforeunload', () => {
  editorleriKaydet();
  if (kayitZamanlayici) { clearTimeout(kayitZamanlayici); kayitZamanlayici = null; api.kaydetSenkron(JSON.stringify(veri)); }
});

// Geri alma: silme / taşıma gibi işlemlerden önce verinin anlık kopyası
let geriAlKopya = null;
function anlik() {
  geriAlKopya = JSON.stringify(veri);
  // Eski "Geri al" düğmeleri artık geçersiz: yalnızca son işlem geri alınabilir
  $$('.toast.geri-al').forEach((t) => t.remove());
}
function geriAl() {
  if (!geriAlKopya) return;
  const ayarlar = veri.ayarlar;
  veri = JSON.parse(geriAlKopya);
  veri.ayarlar = ayarlar;
  geriAlKopya = null;
  if (gorunum.tur === 'grup' && !grupBul(gorunum.id)) gorunum = { tur: 'kok' };
  kaydet(); ciz();
  toast('Geri alındı.');
}

// ---------------------------------------------------------------- ağaç yardımcıları
function* gez(gruplar = veri.gruplar, ebeveyn = null, derinlik = 0) {
  for (const g of gruplar) { yield { g, ebeveyn, derinlik }; yield* gez(g.gruplar, g, derinlik + 1); }
}
function grupBul(id) { for (const x of gez()) if (x.g.id === id) return x; return null; }
function yolu(id) {
  const ara = (gruplar, yol) => {
    for (const g of gruplar) {
      if (g.id === id) return [...yol, g];
      const r = ara(g.gruplar, [...yol, g]); if (r) return r;
    }
    return null;
  };
  return ara(veri.gruplar, []) || [];
}
const yolMetni = (g) => yolu(g.id).map((x) => x.ad).join(' › ');
const kardesler = (ebeveyn) => (ebeveyn ? ebeveyn.gruplar : veri.gruplar);
function linkBul(id) { for (const { g } of gez()) { const l = g.linkler.find((x) => x.id === id); if (l) return { l, g }; } return null; }
function tumLinkler() { const r = []; for (const { g } of gez()) for (const l of g.linkler) r.push({ l, g }); return r; }
function altLinkler(g) { const r = [...g.linkler]; for (const a of g.gruplar) r.push(...altLinkler(a)); return r; }
function altGrupSayisi(g) { let n = g.gruplar.length; for (const a of g.gruplar) n += altGrupSayisi(a); return n; }
function icindeMi(g, arananId) { if (g.id === arananId) return true; return g.gruplar.some((a) => icindeMi(a, arananId)); }

// ==================================================================== durum
let gorunum = { tur: 'kok' };
let grupSekme = 'linkler';
let acikLink = null;
const secili = new Set();
let tarayiciListesi = [];
let sistemSon = null;
let sistemSirala = 'cpu';
let baslangicListesi = null;

// ==================================================================== tarayıcı seçimi
const kisaAd = (ad) => ad.replace(/^(Google|Microsoft|Mozilla) /, '');
function tarayiciSecenekleri() {
  const s = [];
  for (const t of tarayiciListesi) {
    if (t.profiller && t.profiller.length > 1) {
      for (const p of t.profiller) s.push({ anahtar: t.id + '|' + p.dizin, ad: `${t.ad} — ${p.ad}`, kisa: `${kisaAd(t.ad)} · ${p.ad}` });
    } else s.push({ anahtar: t.id, ad: t.ad, kisa: kisaAd(t.ad) });
  }
  s.push({ anahtar: 'varsayilan', ad: TELEFON ? 'Telefonun varsayılan tarayıcısı' : 'Windows varsayılan tarayıcısı', kisa: 'Varsayılan tarayıcı' });
  return s;
}
function secenek(anahtar) { return tarayiciSecenekleri().find((x) => x.anahtar === anahtar); }
function varsayilanAnahtar() {
  const s = tarayiciSecenekleri();
  if (veri.ayarlar.tarayici && secenek(veri.ayarlar.tarayici)) return veri.ayarlar.tarayici;
  if (TELEFON) return 'varsayilan';
  return (s.find((x) => x.anahtar.startsWith('chrome')) || s[0]).anahtar;
}
function grupTarayicisi(g) {
  for (const x of yolu(g.id).reverse()) if (x.tarayici && secenek(x.tarayici)) return x.tarayici;
  return varsayilanAnahtar();
}

async function linkleriAc(linkler, anahtar, yeniPencere, grup) {
  linkler = linkler.filter((l) => l && l.url);
  if (!linkler.length) { toast('Açılacak link yok.'); return; }
  if (linkler.length > 25) {
    const ok = await onayla(`${linkler.length} sekme açılacak`, 'Bu kadar çok sekme bilgisayarı yorabilir. Yine de açılsın mı?', { evet: 'Hepsini aç' });
    if (!ok) return;
  }
  const [tarayici, profil] = String(anahtar || 'varsayilan').split('|');
  const r = await api.ac({ tarayici, profil: profil || '', urller: linkler.map((l) => l.url), yeniPencere: !!yeniPencere });
  if (!r || !r.ok) { toast('⚠️ ' + ((r && r.hata) || 'Açılamadı.')); return; }
  const simdi = Date.now();
  for (const l of linkler) { l.sonAcilis = simdi; l.acilis = (l.acilis || 0) + 1; }
  if (grup) grup.sonAcilis = simdi;
  kaydet();
  const ad = (secenek(anahtar) || {}).kisa || 'tarayıcı';
  toast(linkler.length === 1 ? `↗ ${ad} içinde açıldı.` : `↗ ${linkler.length} sekme ${ad} içinde açıldı. İşin bitince sekmeleri kapatabilirsin; burada hepsi kayıtlı kalır.`, { sure: 5000 });
  if (gorunum.tur === 'son') cizAna();
  cizYan();
}
function linkAc(l, g, anahtar) { linkleriAc([l], anahtar || grupTarayicisi(g), false); }

// ==================================================================== menü / modal / bildirim
const menuEl = $('#menu');
function menuAc(konum, ogeler) {
  menuEl.innerHTML = '';
  for (const o of ogeler) {
    if (!o) continue;
    if (o.ayirici) { menuEl.insertAdjacentHTML('beforeend', '<div class="m-ayirici"></div>'); continue; }
    if (o.baslik) { menuEl.insertAdjacentHTML('beforeend', `<div class="m-baslik">${esc(o.baslik)}</div>`); continue; }
    const b = document.createElement('button');
    b.className = o.tehlike ? 'tehlike' : '';
    b.disabled = !!o.pasif;
    b.innerHTML = `<span class="m-ikon">${o.ikon || ''}</span><span class="m-yazi">${esc(o.yazi)}</span>${o.ek ? `<span class="m-ek">${esc(o.ek)}</span>` : ''}`;
    b.onclick = () => { menuKapat(); o.tik && o.tik(); };
    menuEl.appendChild(b);
  }
  menuEl.hidden = false;
  let x, y;
  if (konum instanceof Element) { const r = konum.getBoundingClientRect(); x = r.left; y = r.bottom + 4; }
  else { x = konum.clientX; y = konum.clientY; }
  const g = menuEl.offsetWidth, y2 = menuEl.offsetHeight;
  if (x + g > innerWidth - 8) x = Math.max(8, innerWidth - g - 8);
  if (y + y2 > innerHeight - 8) y = Math.max(8, innerHeight - y2 - 8);
  menuEl.style.left = x + 'px'; menuEl.style.top = y + 'px';
}
function menuKapat() { menuEl.hidden = true; }
document.addEventListener('mousedown', (e) => { if (!menuEl.hidden && !menuEl.contains(e.target)) menuKapat(); });
window.addEventListener('blur', menuKapat);
window.addEventListener('resize', menuKapat);

let modalCoz = null;
function modal({ baslik, metin, govde, dugmeler, hazir }) {
  return new Promise((coz) => {
    // Her pencere temiz başlasın (önceki pencerenin dinleyicileri ve sınıfları kalmasın)
    const eski = $('#modal');
    const m = document.createElement('div');
    m.className = 'modal'; m.id = 'modal';
    eski.replaceWith(m);
    m.innerHTML = `${baslik ? `<h2>${esc(baslik)}</h2>` : ''}${metin ? `<p>${esc(metin)}</p>` : ''}${govde || ''}
      <div class="m-dugmeler">${(dugmeler || []).map((d, i) => `<button class="dugme ${d.tur || ''}" data-i="${i}">${esc(d.yazi)}</button>`).join('')}</div>`;
    $('#perde').hidden = false;
    modalCoz = (v) => { $('#perde').hidden = true; modalCoz = null; coz(v); };
    $$('.m-dugmeler button', m).forEach((b) => {
      b.onclick = () => { const d = dugmeler[+b.dataset.i]; modalCoz(typeof d.deger === 'function' ? d.deger(m) : d.deger); };
    });
    if (hazir) hazir(m);
    const ilk = $('input, textarea, select', m) || $('.m-dugmeler .ana-d', m);
    if (ilk) setTimeout(() => { ilk.focus(); if (ilk.select) ilk.select(); }, 20);
  });
}
$('#perde').addEventListener('mousedown', (e) => { if (e.target.id === 'perde' && modalCoz) modalCoz(null); });
document.addEventListener('keydown', (e) => {
  if (!modalCoz) return;
  if (e.key === 'Escape') { e.preventDefault(); modalCoz(null); }
  if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { const b = $('#modal .m-dugmeler .ana-d'); if (b) { e.preventDefault(); b.click(); } }
});
function sor(baslik, varsayilan, { metin, yerTutucu, evet } = {}) {
  return modal({
    baslik, metin,
    govde: `<input class="alan" id="sorGirdi" value="${esc(varsayilan || '')}" placeholder="${esc(yerTutucu || '')}">`,
    dugmeler: [{ yazi: 'Vazgeç', deger: null }, { yazi: evet || 'Tamam', tur: 'ana-d', deger: (m) => $('#sorGirdi', m).value.trim() || null }],
  });
}
function onayla(baslik, metin, { evet, tehlike } = {}) {
  return modal({ baslik, metin, dugmeler: [{ yazi: 'Vazgeç', deger: false }, { yazi: evet || 'Evet', tur: tehlike ? 'tehlike dolu ana-d' : 'ana-d', deger: true }] });
}
function renkSec(mevcut) {
  return modal({
    baslik: 'Grup rengi',
    govde: `<div class="renkler">${RENKLER.map((r) => `<button class="renk-sec ${r.id === mevcut ? 'secili' : ''}" title="${r.ad}" data-renk="${r.id}" style="background:${r.k}"></button>`).join('')}</div>`,
    dugmeler: [{ yazi: 'Vazgeç', deger: null }],
    hazir: (m) => $$('.renk-sec', m).forEach((b) => { b.onclick = () => modalCoz(b.dataset.renk); }),
  });
}
// Grup seçici (taşıma için). haric: kendisi ve altına taşınamayacak grup
function grupSec(baslik, { haricId, kokIzinli, metin } = {}) {
  const haric = haricId ? grupBul(haricId) : null;
  let html = '<div class="secici-liste">';
  if (kokIzinli) html += `<button data-id="__kok"><span>🏠</span> En üst seviye (Tüm gruplar)</button>`;
  for (const { g, derinlik } of gez()) {
    const yasak = haric && icindeMi(haric.g, g.id);
    html += `<button data-id="${g.id}" ${yasak ? 'disabled' : ''} style="padding-left:${10 + derinlik * 18}px"><span class="nokta" style="background:${renk(g.renk)}"></span>${esc(g.ad)}</button>`;
  }
  html += '</div>';
  return modal({
    baslik, metin, govde: html, dugmeler: [{ yazi: 'Vazgeç', deger: null }],
    hazir: (m) => $$('.secici-liste button', m).forEach((b) => { b.onclick = () => modalCoz(b.dataset.id); }),
  });
}

function toast(metin, { eylem, sure: ms } = {}) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = `<span>${esc(metin)}</span>`;
  if (eylem) {
    if (eylem.tik === geriAl) t.classList.add('geri-al');
    const b = document.createElement('button');
    b.textContent = eylem.yazi;
    b.onclick = () => { t.remove(); eylem.tik(); };
    t.appendChild(b);
  }
  const kutu = $('#bildirimler');
  while (kutu.children.length > 2) kutu.firstChild.remove();
  kutu.appendChild(t);
  setTimeout(() => t.remove(), ms || (eylem ? 7000 : 3200));
}

// ==================================================================== gruplar: işlemler
async function grupOlustur(ebeveyn) {
  const ad = await sor(ebeveyn ? `"${ebeveyn.ad}" içine alt grup` : 'Yeni grup', '', { yerTutucu: 'Örn: İş, Alışveriş, Okunacaklar…', evet: 'Oluştur' });
  if (!ad) return null;
  const kardes = kardesler(ebeveyn);
  const kullanilan = new Set(kardes.map((x) => x.renk));
  const renkId = (RENKLER.find((r) => !kullanilan.has(r.id)) || RENKLER[kardes.length % RENKLER.length]).id;
  const g = yeniGrup(ad, ebeveyn ? ebeveyn.renk : renkId);
  kardes.push(g);
  if (ebeveyn) ebeveyn.acik = true;
  kaydet();
  git({ tur: 'grup', id: g.id });
  odakla('#ekleInput');
  return g;
}
async function grupAdlandir(g) {
  const ad = await sor('Grubu yeniden adlandır', g.ad, { evet: 'Kaydet' });
  if (!ad) return;
  g.ad = ad; kaydet(); ciz();
}
async function grupRenk(g) {
  const r = await renkSec(g.renk);
  if (!r) return;
  g.renk = r; kaydet(); ciz();
}
async function grupSil(g) {
  const ln = altLinkler(g).length, gr = altGrupSayisi(g);
  const ayrinti = [ln ? `${ln} link` : '', gr ? `${gr} alt grup` : ''].filter(Boolean).join(' ve ');
  const ok = await onayla(`"${g.ad}" silinsin mi?`, ayrinti ? `İçindeki ${ayrinti} da silinecek. Hemen ardından "Geri al" diyebilirsin.` : 'Grup boş.', { evet: 'Sil', tehlike: true });
  if (!ok) return;
  anlik();
  const x = grupBul(g.id);
  const dizi = kardesler(x.ebeveyn);
  dizi.splice(dizi.indexOf(g), 1);
  if (gorunum.tur === 'grup' && (gorunum.id === g.id || !grupBul(gorunum.id))) gorunum = x.ebeveyn ? { tur: 'grup', id: x.ebeveyn.id } : { tur: 'kok' };
  kaydet(); ciz();
  toast(`"${g.ad}" silindi.`, { eylem: { yazi: 'Geri al', tik: geriAl } });
}
function grupTasi(id, hedefId, konum) {
  const x = grupBul(id); if (!x) return false;
  if (hedefId && hedefId !== '__kok') { const h = grupBul(hedefId); if (!h || icindeMi(x.g, hedefId)) return false; }
  anlik();
  const kaynak = kardesler(x.ebeveyn);
  kaynak.splice(kaynak.indexOf(x.g), 1);
  if (!hedefId || hedefId === '__kok') veri.gruplar.push(x.g);
  else {
    const h = grupBul(hedefId);
    if (konum === 'once' || konum === 'sonra') {
      const d = kardesler(h.ebeveyn);
      d.splice(d.indexOf(h.g) + (konum === 'sonra' ? 1 : 0), 0, x.g);
    } else { h.g.gruplar.push(x.g); h.g.acik = true; }
  }
  kaydet(); ciz();
  return true;
}
async function grupTasiSor(g) {
  const h = await grupSec(`"${g.ad}" nereye taşınsın?`, { haricId: g.id, kokIzinli: true });
  if (!h) return;
  if (grupTasi(g.id, h, 'icine')) toast('Grup taşındı.', { eylem: { yazi: 'Geri al', tik: geriAl } });
}
function grupMenusu(g, konum) {
  const altSayi = altLinkler(g).length;
  menuAc(konum, [
    { ikon: '▶', yazi: 'Grubu aç', ek: g.linkler.length + ' sekme', pasif: !g.linkler.length, tik: () => linkleriAc(g.linkler, grupTarayicisi(g), veri.ayarlar.yeniPencere, g) },
    g.gruplar.length ? { ikon: '⏩', yazi: 'Alt gruplarla birlikte aç', ek: altSayi + ' sekme', pasif: !altSayi, tik: () => linkleriAc(altLinkler(g), grupTarayicisi(g), veri.ayarlar.yeniPencere, g) } : null,
    { ayirici: true },
    { ikon: '📂', yazi: 'Alt grup ekle', tik: () => grupOlustur(g) },
    { ikon: '✏️', yazi: 'Yeniden adlandır', tik: () => grupAdlandir(g) },
    { ikon: '🎨', yazi: 'Rengini değiştir', tik: () => grupRenk(g) },
    { ikon: '📁', yazi: 'Başka yere taşı…', tik: () => grupTasiSor(g) },
    { ikon: '📋', yazi: 'Tüm adresleri kopyala', pasif: !g.linkler.length, tik: () => { api.kopyala(g.linkler.map((l) => l.url).join('\n')); toast('Adresler kopyalandı.'); } },
    { ayirici: true },
    { ikon: '🗑', yazi: 'Grubu sil', tehlike: true, tik: () => grupSil(g) },
  ]);
}

// ==================================================================== linkler: işlemler
function linkEkle(g, metin) {
  const { urller, metin: kalan } = linkleriCikar(metin);
  if (!urller.length) { toast('Bu bir link gibi görünmüyor. Örnek: https://ornek.com'); return false; }
  const mevcut = new Set(g.linkler.map((l) => l.url));
  const eklenen = [];
  let tekrar = 0;
  for (const u of urller) {
    if (mevcut.has(u)) { tekrar++; continue; }
    const l = yeniLink(u, urller.length === 1 && kalan ? kalan : '');
    if (!(urller.length === 1 && kalan)) l._otoBaslik = true;
    g.linkler.push(l); eklenen.push(l);
  }
  kaydet();
  if (gorunum.tur === 'grup' && gorunum.id === g.id) { grupSekme = 'linkler'; cizAna(); }
  cizYan();
  if (eklenen.length) {
    toast(eklenen.length === 1 ? `🔗 Link "${g.ad}" grubuna eklendi.` : `🔗 ${eklenen.length} link "${g.ad}" grubuna eklendi.` + (tekrar ? ` (${tekrar} tanesi zaten vardı)` : ''));
    const son = $(`[data-link="${eklenen[eklenen.length - 1].id}"]`);
    if (son) son.scrollIntoView({ block: 'nearest' });
  } else toast(tekrar > 1 ? 'Bu linkler zaten grupta var.' : 'Bu link zaten grupta var.');
  // Sayfa başlıklarını arka planda getir
  for (const l of eklenen.filter((x) => x._otoBaslik)) {
    delete l._otoBaslik;
    const ilk = l.baslik;
    api.baslik(l.url).then((t) => {
      if (!t || l.baslik !== ilk) return;
      l.baslik = t; kaydet();
      const a = $(`[data-link="${l.id}"] .link-baslik a`);
      if (a) a.textContent = t;
      const inp = $(`[data-link="${l.id}"] [data-alan="baslik"]`);
      if (inp && document.activeElement !== inp) inp.value = t;
    });
  }
  return true;
}
function linkSil(ids) {
  anlik();
  let n = 0;
  for (const id of ids) {
    const x = linkBul(id); if (!x) continue;
    x.g.linkler.splice(x.g.linkler.indexOf(x.l), 1); n++;
    secili.delete(id);
    if (acikLink === id) acikLink = null;
  }
  kaydet(); ciz();
  toast(n === 1 ? 'Link silindi.' : `${n} link silindi.`, { eylem: { yazi: 'Geri al', tik: geriAl } });
}
function linkTasi(ids, hedefId, onceId) {
  const h = grupBul(hedefId); if (!h) return;
  anlik();
  const tasinan = [];
  for (const id of ids) {
    const x = linkBul(id); if (!x || id === onceId) continue;
    x.g.linkler.splice(x.g.linkler.indexOf(x.l), 1);
    tasinan.push(x.l);
  }
  if (!tasinan.length) return;
  let i = onceId ? h.g.linkler.findIndex((l) => l.id === onceId) : -1;
  if (i < 0) i = h.g.linkler.length;
  h.g.linkler.splice(i, 0, ...tasinan);
  kaydet(); ciz();
  return tasinan.length;
}
async function linkTasiSor(ids) {
  const h = await grupSec(ids.length === 1 ? 'Link nereye taşınsın?' : `${ids.length} link nereye taşınsın?`);
  if (!h || h === '__kok') return;
  const n = linkTasi(ids, h);
  if (n) { secili.clear(); cizAna(); toast(`${n === 1 ? 'Link' : n + ' link'} "${grupBul(h).g.ad}" grubuna taşındı.`, { eylem: { yazi: 'Geri al', tik: geriAl } }); }
}
function durumAyarla(ids, durum) {
  for (const id of ids) { const x = linkBul(id); if (x) x.l.durum = durum; }
  kaydet(); ciz();
}
function linkMenusu(l, g, konum) {
  const secs = tarayiciSecenekleri();
  menuAc(konum, [
    { ikon: '↗', yazi: 'Aç', ek: (secenek(grupTarayicisi(g)) || {}).kisa, tik: () => linkAc(l, g) },
    { baslik: 'Başka tarayıcıda aç' },
    ...secs.filter((s) => s.anahtar !== grupTarayicisi(g)).map((s) => ({ ikon: '', yazi: s.ad, tik: () => linkAc(l, g, s.anahtar) })),
    { ayirici: true },
    { ikon: '📝', yazi: 'Not yaz / düzenle', tik: () => { acikLink = l.id; cizAna(); odakla(`[data-link="${l.id}"] .zengin-alan`); } },
    { ikon: '⏰', yazi: 'Sonra yapılacak', tik: () => durumAyarla([l.id], l.durum === 'sonra' ? '' : 'sonra') },
    { ikon: '👀', yazi: 'Sonra incele', tik: () => durumAyarla([l.id], l.durum === 'incele' ? '' : 'incele') },
    { ikon: '✓', yazi: 'Bitti', tik: () => durumAyarla([l.id], l.durum === 'bitti' ? '' : 'bitti') },
    { ayirici: true },
    { ikon: '📁', yazi: 'Başka gruba taşı…', tik: () => linkTasiSor([l.id]) },
    { ikon: '📋', yazi: 'Adresi kopyala', tik: () => { api.kopyala(l.url); toast('Adres kopyalandı.'); } },
    { ikon: '🗑', yazi: 'Sil', tehlike: true, tik: () => linkSil([l.id]) },
  ]);
}
function odakla(secici) {
  const e = $(secici);
  if (!e) return;
  e.focus();
  if (e.setSelectionRange && e.value != null) e.setSelectionRange(e.value.length, e.value.length);
  else if (e.isContentEditable) { const r = document.createRange(); r.selectNodeContents(e); r.collapse(false); const sec = getSelection(); sec.removeAllRanges(); sec.addRange(r); }
  e.scrollIntoView({ block: 'nearest' });
}

// ==================================================================== çizim: yan çubuk
function akilliSayilar() {
  const t = tumLinkler();
  const simdi = Date.now();
  return {
    sonra: t.filter((x) => x.l.durum === 'sonra').length,
    incele: t.filter((x) => x.l.durum === 'incele').length,
    hatirlat: t.filter((x) => x.l.hatirlat).length,
    gecen: t.filter((x) => x.l.hatirlat && new Date(x.l.hatirlat).getTime() <= simdi).length,
    son: t.filter((x) => x.l.sonAcilis).length,
    toplam: t.length,
  };
}
function cizYan() {
  const s = akilliSayilar();
  const oge = (tur, ikon, ad, rozet, dikkat) =>
    `<button class="akilli-oge ${gorunum.tur === tur ? 'secili' : ''}" data-git="${tur}"><span>${ikon}</span><span class="ad">${ad}</span><span class="rozet ${dikkat ? 'dikkat' : ''}">${rozet || ''}</span></button>`;
  $('#akilli').innerHTML =
    oge('kok', '🏠', 'Tüm gruplar', s.toplam) +
    oge('sonra', '⏰', 'Sonra yapılacak', s.sonra) +
    oge('incele', '👀', 'Sonra incele', s.incele) +
    oge('hatirlat', '🔔', 'Hatırlatmalar', s.gecen || s.hatirlat, s.gecen > 0) +
    oge('son', '🕘', 'Son açılanlar', '') +
    oge('not', '📒', 'Not defteri', '');

  const dugum = (g) => {
    const sec = gorunum.tur === 'grup' && gorunum.id === g.id;
    const cocuk = g.gruplar.length;
    const toplam = altLinkler(g).length;
    return `<div class="dugum" data-grup="${g.id}">
      <div class="dugum-satir ${sec ? 'secili' : ''}" draggable="true" data-grup-satir="${g.id}" title="${esc(g.ad)}">
        <button class="ok ${g.acik ? 'acik' : ''} ${cocuk ? '' : 'bos'}" data-ac-kapa="${g.id}" tabindex="-1">▶</button>
        <span class="nokta" style="background:${renk(g.renk)}"></span>
        <span class="ad">${esc(g.ad)}</span>
        <span class="rozet">${toplam || ''}</span>
        <button class="hizli" data-hizli-ac="${g.id}" title="Grubu tarayıcıda aç">▶</button>
        <button class="hizli" data-hizli-menu="${g.id}" title="Diğer">⋯</button>
      </div>
      ${cocuk && g.acik ? `<div class="dugum-cocuk">${g.gruplar.map(dugum).join('')}</div>` : ''}
    </div>`;
  };
  $('#agac').innerHTML = veri.gruplar.length
    ? veri.gruplar.map(dugum).join('')
    : '<div class="agac-bos">Henüz grup yok.<br>Yukarıdaki <b>＋</b> ile ilk grubunu oluştur.</div>';
  $('#sistemMini').classList.toggle('secili', gorunum.tur === 'sistem');
  $('#ayarlarDugme').classList.toggle('secili', gorunum.tur === 'ayarlar');
}

// ==================================================================== çizim: ana alan
let aramaMetni = '';
function vurgula(metin) {
  const e = esc(metin);
  if (!aramaMetni) return e;
  const q = esc(aramaMetni).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return e.replace(new RegExp(q, 'gi'), (m) => `<mark class="vurgu-yazi">${m}</mark>`);
}

function linkHtml(l, g, { yolGoster } = {}) {
  const host = alanAdi(l.url);
  const acik = acikLink === l.id;
  const sec = secili.has(l.id);
  const d = DURUMLAR[l.durum];
  const gecti = l.hatirlat && new Date(l.hatirlat).getTime() <= Date.now();
  return `<div class="link ${acik ? 'acik' : ''} ${sec ? 'secili' : ''} ${l.durum === 'bitti' ? 'bitti-durum' : ''}" data-link="${l.id}">
    <div class="link-satir" draggable="true" data-is="link-tik">
      <input type="checkbox" data-is="sec" ${sec ? 'checked' : ''} title="Seç (birden fazla linki birlikte açmak veya taşımak için)">
      <div class="avatar" style="background:${hostRenk(host)}">${esc((host[0] || '?'))}</div>
      <div class="link-govde">
        <div class="link-baslik"><a href="#" data-is="link-ac" title="Aç: ${esc(l.url)}">${vurgula(l.baslik || host)}</a></div>
        <div class="link-alt">
          ${yolGoster ? `<span class="grup-cip" data-is="git-grup" data-id="${g.id}" title="Gruba git"><span class="nokta" style="display:inline-block;width:7px;height:7px;background:${renk(g.renk)}"></span> ${esc(yolMetni(g))}</span>` : ''}
          <span>${vurgula(host)}</span>
          ${notOn(l.not) ? `<span class="not-on" title="${esc(notDuz(l.not).slice(0, 600))}">📝 ${vurgula(notOn(l.not))}</span>` : ''}
        </div>
      </div>
      ${l.hatirlat ? `<span class="cip zil ${gecti ? 'gecti' : ''}" title="Hatırlatma: ${esc(uzunTarih(l.hatirlat))}">🔔 ${esc(kisaTarih(l.hatirlat))}</span>` : ''}
      ${d ? `<span class="cip ${l.durum}" title="${d.ad}">${d.ikon}<span class="cip-yazi"> ${d.ad}</span></span>` : ''}
      <div class="link-eylem">
        <button class="ikon-dugme" data-is="link-not" title="Not ve ayrıntılar">📝</button>
        <button class="ikon-dugme ac-d" data-is="link-ac" title="Tarayıcıda aç">↗</button>
        <button class="ikon-dugme" data-is="link-menu" title="Diğer">⋯</button>
      </div>
    </div>
    ${acik ? detayHtml(l) : ''}
  </div>`;
}
function detayHtml(l) {
  const durumlar = ['', 'sonra', 'incele', 'bitti'].map((d) =>
    `<button class="durum-d ${d || 'yok'} ${(l.durum || '') === d ? 'secili' : ''}" data-is="durum" data-durum="${d}">${d ? DURUMLAR[d].ikon + ' ' + DURUMLAR[d].ad : 'Durum yok'}</button>`).join('');
  const bilgi = [`Eklendi: ${uzunTarih(l.olustu)}`, l.sonAcilis ? `Son açılış: ${uzunTarih(l.sonAcilis)}` : 'Henüz açılmadı'].join(' · ');
  return `<div class="detay">
    <div class="tam etiket">Not
      <div data-editor="link" data-yer="Bu sekmeyle ilgili notun… Örn: Fiyat düşünce alacağım. / Fatura gelince ödeyeceğim."></div>
    </div>
    <div class="etiket">Durum<div class="durumlar">${durumlar}</div></div>
    <label>Hatırlat
      <div class="hatirlat-satir">
        <input class="alan" type="datetime-local" data-alan="hatirlat" value="${l.hatirlat ? yerelISO(l.hatirlat) : ''}">
        <button class="dugme kucuk" data-is="hatirlat-hizli" data-gun="1">Yarın</button>
        <button class="dugme kucuk" data-is="hatirlat-hizli" data-gun="7">Haftaya</button>
        ${l.hatirlat ? '<button class="dugme kucuk" data-is="hatirlat-sil">Kaldır</button>' : ''}
      </div>
    </label>
    <label>Başlık<input class="alan" data-alan="baslik" value="${esc(l.baslik)}"></label>
    <label>Adres<input class="alan" data-alan="url" value="${esc(l.url)}" spellcheck="false"></label>
    <div class="detay-alt">
      <button class="dugme kucuk" data-is="link-tasi">📁 Taşı</button>
      <button class="dugme kucuk" data-is="link-kopyala">📋 Adresi kopyala</button>
      <button class="dugme kucuk tehlike" data-is="link-sil">🗑 Sil</button>
      <span class="bosluk"></span>
      <span class="zaman">${esc(bilgi)}</span>
      <button class="dugme kucuk" data-is="detay-kapat">Kapat</button>
    </div>
  </div>`;
}
function listeHtml(ogeler, secenekler) {
  if (!ogeler.length) return '';
  return `<div class="liste">${ogeler.map(({ l, g }) => linkHtml(l, g, secenekler)).join('')}</div>`;
}
function kartHtml(g) {
  const ln = altLinkler(g).length, ag = g.gruplar.length;
  const bilgi = [`${ln} link`, ag ? `${ag} alt grup` : ''].filter(Boolean).join(' · ');
  return `<div class="kart" data-kart="${g.id}" title="Gruba git">
    <span class="serit" style="background:${renk(g.renk)}"></span>
    <div class="k-ad">${vurgula(g.ad)}</div>
    <div class="k-bilgi">${bilgi}</div>
    ${notOn(g.not) ? `<div class="k-not">📝 ${vurgula(notOn(g.not))}</div>` : ''}
    <div class="k-alt"><button class="dugme kucuk" data-kart-ac="${g.id}" ${ln ? '' : 'disabled'} title="${ln ? 'Bu gruptaki ve alt gruplarındaki tüm linkleri aç' : 'Grup boş'}">▶ Aç</button></div>
  </div>`;
}
function secimCubugu() {
  if (!secili.size) return '';
  return `<div class="secim-cubugu"><span>${secili.size} link seçili</span>
    <button class="dugme kucuk ana-d" data-is="secili-ac">▶ Seçilenleri aç</button>
    <button class="dugme kucuk" data-is="secili-durum">Durum…</button>
    <button class="dugme kucuk" data-is="secili-tasi">📁 Taşı</button>
    <button class="dugme kucuk" data-is="secili-sil">🗑 Sil</button>
    <button class="dugme kucuk" data-is="secim-temizle">✕</button></div>`;
}

function cizAna() {
  const ana = $('#ana');
  editorleriKaydet();
  bekleyenCizim = false;
  const kaydir = ana.scrollTop;
  const aktif = document.activeElement;
  let odak = null;
  if (aktif && ana.contains(aktif)) {
    if (aktif.id) odak = '#' + aktif.id;
    else if (aktif.classList.contains('zengin-alan')) { const ln = aktif.closest('[data-link]'); const ed = aktif.closest('[data-editor]'); odak = (ln ? `[data-link="${ln.dataset.link}"] ` : `[data-editor="${ed ? ed.dataset.editor : ''}"] `) + '.zengin-alan'; }
    else if (aktif.dataset.alan) { const ln = aktif.closest('[data-link]'); odak = (ln ? `[data-link="${ln.dataset.link}"] ` : '') + `[data-alan="${aktif.dataset.alan}"]`; }
  }
  const sec = odak && aktif.selectionStart != null ? [aktif.selectionStart, aktif.selectionEnd] : null;

  if (gorunum.tur !== 'sistem') sistemDurdur();
  switch (gorunum.tur) {
    case 'grup': ana.innerHTML = grupSayfasi(); break;
    case 'sonra': case 'incele': case 'hatirlat': case 'son': ana.innerHTML = akilliSayfa(gorunum.tur); break;
    case 'not': ana.innerHTML = notDefteriSayfasi(); break;
    case 'ara': ana.innerHTML = aramaSayfasi(); break;
    case 'sistem': ana.innerHTML = sistemSayfasi(); sistemBaslat(); break;
    case 'ayarlar': ana.innerHTML = ayarlarSayfasi(); break;
    default: ana.innerHTML = veri.gruplar.length ? kokSayfasi() : hosgeldinSayfasi();
  }
  editorleriBagla();
  ana.scrollTop = kaydir;
  if (odak) { const e = $(odak, ana); if (e) { if (e.isContentEditable) odakla(odak); else { e.focus(); if (sec && e.setSelectionRange) try { e.setSelectionRange(sec[0], sec[1]); } catch (_) {} } } }
  mobilBaslik();
}
function ciz() { cizYan(); cizAna(); }

// ---------------------------------------------------------------- biçimli not editörleri
function editorleriKaydet() { $$('#ana .editor').forEach((k) => k.__hemenKaydet && k.__hemenKaydet()); }
function linkSor() {
  return sor('Bağlantı ekle', 'https://', { evet: 'Ekle', metin: 'Seçili yazıya ya da imlecin olduğu yere bağlantı eklenir. Notta Ctrl + tıklayınca açılır.' }).then((u) => {
    if (!u) return null;
    if (/^mailto:/i.test(u)) return u;
    return linkleriCikar(u).urller[0] || null;
  });
}
function notOnizlemeGuncelle(l) {
  const on = $(`[data-link="${l.id}"] .link-alt`);
  if (!on) return;
  const n = notOn(l.not);
  let el = $('.not-on', on);
  if (!el) { el = document.createElement('span'); el.className = 'not-on'; on.appendChild(el); }
  el.textContent = n ? '📝 ' + n : '';
  el.hidden = !n;
}
function editorleriBagla() {
  for (const kap of $$('#ana [data-editor]')) {
    const tur = kap.dataset.editor;
    let html, kaydetF;
    if (tur === 'link') {
      const x = linkBul(kap.closest('[data-link]').dataset.link); if (!x) continue;
      const l = x.l;
      html = l.not;
      kaydetF = (h) => { if (h === l.not) return; l.not = h; kaydet(); notOnizlemeGuncelle(l); };
    } else if (tur === 'grup') {
      const x = grupBul(gorunum.id); if (!x) continue;
      const g = x.g;
      html = g.not;
      kaydetF = (h) => { if (h === g.not) return; g.not = h; kaydet(); notKaydedildi(); };
    } else {
      html = veri.notDefteri;
      kaydetF = (h) => { if (h === veri.notDefteri) return; veri.notDefteri = h; kaydet(); notKaydedildi(); };
    }
    Editor.olustur(kap, { html, yerTutucu: kap.dataset.yer, buyuk: tur !== 'link', degisince: kaydetF, linkSor, harici: (u) => api.harici(u) });
  }
}
// Başka cihazdan değişiklik geldi: yazı yazılırken ekranı yeniden çizme (yazı kaybolmasın), bitince çiz
let bekleyenCizim = false;
function yaziyorMu() {
  const a = document.activeElement;
  return !!(a && $('#ana').contains(a) && (a.isContentEditable || a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'));
}
function uzaktanDegisti() {
  if (yaziyorMu() || modalCoz) { bekleyenCizim = true; cizYan(); }
  else ciz();
}
document.addEventListener('focusout', () => setTimeout(() => { if (bekleyenCizim && !modalCoz && !yaziyorMu()) ciz(); }, 250));
function git(g) {
  cekmece(false);
  gorunum = g;
  acikLink = null;
  secili.clear();
  if (g.tur !== 'ara') { aramaMetni = ''; $('#ara').value = ''; }
  if (g.tur === 'grup') {
    grupSekme = 'linkler';
    for (const x of yolu(g.id).slice(0, -1)) x.acik = true;   // yan çubukta görünür olsun
  }
  ciz();
  $('#ana').scrollTop = 0;
}

function hosgeldinSayfasi() {
  return `<div class="hosgeldin">
    <img src="icon.png" alt="" style="width:64px;height:64px;border-radius:16px">
    <h1>Sekmelik'e hoş geldin 👋</h1>
    <p class="giris">Tarayıcında açık duran sekmeleri burada gruplar ve alt gruplar hâlinde sakla.
      Sekmeleri tarayıcıda kapatabilirsin; hiçbiri kaybolmaz. Gerektiğinde tek bir sekmeyi ya da bütün bir grubu tek tıkla açarsın.</p>
    <div class="adimlar">
      <div class="adim"><div class="no">1</div><h3>Grup oluştur</h3><p>İş, Alışveriş, Okunacaklar… Grupların içine istediğin kadar alt grup açabilirsin.</p></div>
      <div class="adim"><div class="no">2</div><h3>Linkleri yapıştır</h3><p>Tarayıcıdaki adresi kopyala, Sekmelik'e yapıştır. Birden fazla link de olur. Sonra o sekmeyi kapat.</p></div>
      <div class="adim"><div class="no">3</div><h3>Not al, tek tıkla aç</h3><p>"Sonra yapacağım, çünkü…" diye not düş. Grubu istediğin tarayıcıda topluca aç.</p></div>
    </div>
    <div class="dugmeler">
      <button class="dugme ana-d" data-is="ilk-grup">＋ İlk grubumu oluştur</button>
      <button class="dugme" data-is="ornek">Örnek gruplarla başla</button>
      <button class="dugme" data-is="ice-aktar">Yer imlerinden / yedekten al</button>
    </div>
  </div>`;
}
function kokSayfasi() {
  const s = akilliSayilar();
  return `<div class="sayfa">
    <div class="yol"></div>
    <div class="baslik-satir"><h1 style="cursor:default">Tüm gruplar</h1><span class="bosluk"></span>
      <button class="dugme ana-d" data-is="ilk-grup">＋ Yeni grup</button></div>
    <div class="alt-bilgi">${veri.gruplar.length} grup · ${s.toplam} link${s.sonra ? ` · ⏰ ${s.sonra} sonra yapılacak` : ''}${s.incele ? ` · 👀 ${s.incele} incelenecek` : ''}</div>
    <div class="kartlar">${veri.gruplar.map(kartHtml).join('')}<div class="kart yeni" data-is="ilk-grup">＋ Yeni grup</div></div>
    <div class="alt-bilgi">💡 İpucu: Bir gruba girip <span class="kbd">Ctrl</span>+<span class="kbd">V</span> ile linkleri doğrudan yapıştırabilirsin. Tarayıcının adres çubuğundaki adresi tutup soldaki bir grubun üzerine sürükleyerek de ekleyebilirsin. Grupları ve linkleri sürükleyip bırakarak taşıyabilirsin.</div>
  </div>`;
}
function grupSayfasi() {
  const x = grupBul(gorunum.id);
  if (!x) { gorunum = { tur: 'kok' }; return kokSayfasi(); }
  const g = x.g;
  const yol = yolu(g.id);
  const anahtar = grupTarayicisi(g);
  const tAd = (secenek(anahtar) || {}).kisa || '';
  const altToplam = altLinkler(g).length;
  const sadeceAlt = !g.linkler.length && altToplam > 0;
  const bilgi = [`${g.linkler.length} link`, g.gruplar.length ? `${g.gruplar.length} alt grup` : '', altToplam > g.linkler.length ? `alt gruplarla toplam ${altToplam} link` : '',
    g.sonAcilis ? `son açılış ${uzunTarih(g.sonAcilis)}` : ''].filter(Boolean).join(' · ');
  let govde;
  if (grupSekme === 'notlar') {
    govde = `<div data-editor="grup" data-yer="Bu grupla ilgili notların… Örn: Ödeme sayfası için faturanın gelmesini bekliyorum."></div>
      <div class="kaydedildi" id="notDurum">Yazdıkların otomatik kaydedilir.</div>`;
  } else {
    const kartlar = g.gruplar.length
      ? `<div class="bolum-baslik">📂 Alt gruplar</div><div class="kartlar">${g.gruplar.map(kartHtml).join('')}<div class="kart yeni" data-is="alt-grup">＋ Alt grup</div></div>` : '';
    const linkler = g.linkler.length
      ? `<div class="bolum-baslik"><span>🔗 Linkler</span><span class="bosluk"></span>
           <button class="dugme kucuk" data-is="hepsini-sec">${g.linkler.every((l) => secili.has(l.id)) ? 'Seçimi kaldır' : 'Hepsini seç'}</button></div>
         ${listeHtml(g.linkler.map((l) => ({ l, g })))}`
      : `<div class="bos-durum"><div class="buyuk">🔗</div><b>Bu grupta henüz link yok.</b><br>
           Tarayıcıdaki adresi kopyala ve yukarıdaki kutuya yapıştır.<br>Ya da bu sayfadayken <span class="kbd">Ctrl</span>+<span class="kbd">V</span> yap.<br>Tarayıcının adres çubuğundaki adresi buraya sürükleyip bırakmak da olur.
           ${g.gruplar.length ? '' : '<br><br><button class="dugme" data-is="alt-grup">＋ Alt grup oluştur</button>'}</div>`;
    govde = kartlar + linkler + secimCubugu();
  }
  return `<div class="sayfa">
    <div class="yol"><a data-git="kok">Tüm gruplar</a>${yol.slice(0, -1).map((y) => ` › <a data-git-grup="${y.id}">${esc(y.ad)}</a>`).join('')}</div>
    <div class="baslik-satir">
      <span class="renk-nokta" data-is="grup-renk" title="Rengi değiştir" style="background:${renk(g.renk)}"></span>
      <h1 data-is="grup-adlandir" title="Yeniden adlandırmak için tıkla">${esc(g.ad)}</h1>
      <span class="bosluk"></span>
      <div class="bolunmus">
        <button class="dugme ana-d" data-is="grup-ac" ${altToplam ? '' : 'disabled'} title="${sadeceAlt ? 'Alt gruplardaki tüm linkleri aç' : 'Bu gruptaki tüm linkleri aç'}">▶ ${sadeceAlt ? 'Alt gruplarla aç' : 'Hepsini aç'} <span class="tarayici-adi">· ${esc(tAd)}</span></button>
        <button class="dugme ana-d" data-is="grup-ac-menu" title="Tarayıcı seç / diğer açma seçenekleri">▾</button>
      </div>
      <button class="dugme" data-is="alt-grup" title="Bu grubun içine alt grup ekle">＋ Alt grup</button>
      <button class="dugme" data-is="grup-menu" title="Diğer">⋯</button>
    </div>
    <div class="alt-bilgi">${esc(bilgi)}</div>
    <div class="ekle-kutu">
      <span class="ikon">🔗</span>
      <input id="ekleInput" placeholder="${TELEFON ? 'Link yapıştır ve ekle' : "Link yapıştır ve Enter'a bas — birden fazla linki birlikte de yapıştırabilirsin"}" autocomplete="off" spellcheck="false">
      <button class="dugme ana-d" data-is="link-ekle">Ekle</button>
    </div>
    <div class="sekmeler">
      <button class="sekme ${grupSekme === 'linkler' ? 'secili' : ''}" data-is="grup-sekme" data-sekme="linkler">🔗 Linkler (${g.linkler.length})</button>
      <button class="sekme ${grupSekme === 'notlar' ? 'secili' : ''}" data-is="grup-sekme" data-sekme="notlar">📝 Notlar${notDuz(g.not).trim() ? '<span class="isaret"></span>' : ''}</button>
    </div>
    ${govde}
  </div>`;
}
function akilliSayfa(tur) {
  const t = tumLinkler();
  let baslik, aciklama, ogeler, bos;
  const simdi = Date.now();
  if (tur === 'sonra') {
    baslik = '⏰ Sonra yapılacak'; aciklama = 'Daha sonra yapacağın işler. Bir linki buraya eklemek için durumunu "Sonra yapılacak" yap.';
    ogeler = t.filter((x) => x.l.durum === 'sonra'); bos = 'Sonra yapılacak bir iş yok. 🎉';
  } else if (tur === 'incele') {
    baslik = '👀 Sonra incele'; aciklama = 'Daha sonra inceleyeceğin sekmeler; hangi grupta olurlarsa olsunlar burada toplanır.';
    ogeler = t.filter((x) => x.l.durum === 'incele'); bos = 'İncelenecek sekme yok.';
  } else if (tur === 'hatirlat') {
    baslik = '🔔 Hatırlatmalar'; aciklama = 'Zamanı gelince Windows bildirimi gelir. Bir linke hatırlatma koymak için 📝 düğmesine bas.';
    ogeler = t.filter((x) => x.l.hatirlat).sort((a, b) => new Date(a.l.hatirlat) - new Date(b.l.hatirlat)); bos = 'Kurulu hatırlatma yok.';
    const gecen = ogeler.filter((x) => new Date(x.l.hatirlat).getTime() <= simdi);
    const gelen = ogeler.filter((x) => new Date(x.l.hatirlat).getTime() > simdi);
    if (ogeler.length) {
      return `<div class="sayfa"><div class="yol"></div><div class="baslik-satir"><h1 style="cursor:default">${baslik}</h1></div><div class="alt-bilgi">${aciklama}</div>
        ${gecen.length ? `<div class="bolum-baslik">Zamanı geldi</div>${listeHtml(gecen, { yolGoster: true })}<div style="height:18px"></div>` : ''}
        ${gelen.length ? `<div class="bolum-baslik">Yaklaşanlar</div>${listeHtml(gelen, { yolGoster: true })}` : ''}${secimCubugu()}</div>`;
    }
  } else {
    baslik = '🕘 Son açılanlar'; aciklama = 'Sekmelik üzerinden en son açtığın linkler.';
    ogeler = t.filter((x) => x.l.sonAcilis).sort((a, b) => b.l.sonAcilis - a.l.sonAcilis).slice(0, 60); bos = 'Henüz bir link açmadın.';
  }
  return `<div class="sayfa"><div class="yol"></div><div class="baslik-satir"><h1 style="cursor:default">${baslik}</h1>
      ${ogeler.length && tur !== 'son' ? `<span class="bosluk"></span><button class="dugme ana-d" data-is="liste-ac">▶ Hepsini aç (${ogeler.length})</button>` : ''}</div>
    <div class="alt-bilgi">${aciklama}</div>
    ${ogeler.length ? listeHtml(ogeler, { yolGoster: true }) : `<div class="bos-durum"><div class="buyuk">✨</div>${bos}</div>`}
    ${secimCubugu()}</div>`;
}
function notDefteriSayfasi() {
  return `<div class="sayfa"><div class="yol"></div><div class="baslik-satir"><h1 style="cursor:default">📒 Not defteri</h1></div>
    <div class="alt-bilgi">Hiçbir gruba ait olmayan genel notların için. Her grubun da kendi "Notlar" sekmesi var.</div>
    <div data-editor="genel" data-yer="Aklına gelenleri buraya yaz…"></div>
    <div class="kaydedildi" id="notDurum">Yazdıkların otomatik kaydedilir.</div></div>`;
}
function aramaSayfasi() {
  const q = aramaMetni.toLocaleLowerCase('tr');
  const icer = (s) => String(s || '').toLocaleLowerCase('tr').includes(q);
  const gruplar = [...gez()].map((x) => x.g).filter((g) => icer(g.ad) || icer(notDuz(g.not)));
  const linkler = tumLinkler().filter(({ l }) => icer(l.baslik) || icer(l.url) || icer(notDuz(l.not)));
  return `<div class="sayfa"><div class="yol"></div><div class="baslik-satir"><h1 style="cursor:default">🔎 "${esc(aramaMetni)}"</h1>
      ${linkler.length ? `<span class="bosluk"></span><button class="dugme ana-d" data-is="liste-ac">▶ Bulunanları aç (${linkler.length})</button>` : ''}</div>
    <div class="alt-bilgi">${gruplar.length} grup, ${linkler.length} link bulundu. Aramayı kapatmak için <span class="kbd">Esc</span>.</div>
    ${gruplar.length ? `<div class="bolum-baslik">📂 Gruplar</div><div class="kartlar">${gruplar.map(kartHtml).join('')}</div>` : ''}
    ${linkler.length ? `<div class="bolum-baslik">🔗 Linkler</div>${listeHtml(linkler, { yolGoster: true })}` : ''}
    ${!gruplar.length && !linkler.length ? '<div class="bos-durum"><div class="buyuk">🤷</div>Hiçbir şey bulunamadı.</div>' : ''}
    ${secimCubugu()}</div>`;
}
// Görünen liste (akıllı sayfalar, arama) için açılacak linkler
function gorunenListe() {
  return $$('#ana .link').map((e) => linkBul(e.dataset.link)).filter(Boolean);
}

// ==================================================================== bilgisayar durumu
let sistemAcik = false;
function sistemBaslat() {
  if (!sistemAcik) { sistemAcik = true; api.sistemBasla(); }
  if (!baslangicListesi) api.baslangic().then((l) => { baslangicListesi = l || []; if (gorunum.tur === 'sistem') sistemYenile(); });
}
function sistemDurdur() { if (sistemAcik) { sistemAcik = false; api.sistemDur(); } }
function olcerSinif(y) { return y >= 85 ? 'yuksek' : y >= 60 ? 'orta' : ''; }
function sistemSayfasi() {
  return `<div class="sayfa"><div class="yol"></div>
    <div class="baslik-satir"><h1 style="cursor:default">💻 Bilgisayar durumu</h1><span class="bosluk"></span>
      <button class="dugme" data-is="gorev-yon">Görev Yöneticisi</button></div>
    <div class="alt-bilgi">Bilgisayarını şu an neyin yorduğunu gösterir. Her 2 saniyede yenilenir; sadece bu sayfa açıkken ölçüm yapılır.</div>
    <div id="sistemIcerik">${sistemIcerik()}</div></div>`;
}
function sistemYenile() { const e = $('#sistemIcerik'); if (e) e.innerHTML = sistemIcerik(); }
function sistemIcerik() {
  const s = sistemSon;
  if (!s) return '<div class="bos-durum"><div class="buyuk">⏳</div>Ölçülüyor…</div>';
  if (s.hata) return `<div class="bos-durum"><div class="buyuk">⚠️</div>${esc(s.hata)}</div>`;
  const kullanilan = s.toplamBellek - s.bosBellek;
  const bellekY = Math.round(100 * kullanilan / s.toplamBellek);
  const programlar = (s.programlar || []).slice();
  const tarayicilar = programlar.filter((p) => p.tarayici);
  const tarayiciBellek = tarayicilar.reduce((a, p) => a + p.bellek, 0);
  programlar.sort(sistemSirala === 'bellek' ? (a, b) => b.bellek - a.bellek : (a, b) => (b.cpu - a.cpu) || (b.bellek - a.bellek));
  const ilk = programlar.slice(0, 14);
  const enCokCpu = Math.max(1, ...ilk.map((p) => p.cpu));
  const enCokBellek = Math.max(1, ...ilk.map((p) => p.bellek));

  // Değerlendirme
  const oneri = [];
  const cpuSirali = (s.programlar || []).slice().sort((a, b) => b.cpu - a.cpu);
  const lider = cpuSirali[0];
  const adi = (p) => p.aciklama ? `${p.aciklama} (${p.ad})` : p.ad;
  if (s.islemci >= 80) oneri.push(['🔥', `İşlemci çok yoğun (%${s.islemci}). Bilgisayarın ısınmasının ve fanın çalışmasının başlıca sebebi budur.${lider ? ` En çok yoran: <b>${esc(adi(lider))}</b>.` : ''}`]);
  else if (s.islemci >= 50) oneri.push(['🟠', `İşlemci orta düzeyde meşgul (%${s.islemci}).${lider ? ` En çok kullanan: <b>${esc(adi(lider))}</b>.` : ''}`]);
  if (bellekY >= 85) oneri.push(['🧠', `Bellek dolmak üzere (%${bellekY}). Bellek dolunca Windows diske yazmaya başlar ve her şey yavaşlar.`]);
  if (tarayiciBellek > 1.5 * 1024 ** 3 || tarayiciBellek > 0.3 * s.toplamBellek) {
    const t = tarayicilar.sort((a, b) => b.bellek - a.bellek)[0];
    oneri.push(['🗂️', `Tarayıcıların toplam <b>${boyut(tarayiciBellek)}</b> bellek kullanıyor${t ? ` (en çok ${esc(t.aciklama || t.ad)}: ${boyut(t.bellek)})` : ''}. Muhtemelen çok sekme açık. Sekmeleri Sekmelik'e kaydedip tarayıcıda kapatırsan bilgisayar rahatlar.`]);
  }
  const bul = (ad) => (s.programlar || []).find((p) => p.ad.toLowerCase() === ad);
  const def = bul('msmpeng'); if (def && def.cpu > 10) oneri.push(['🛡️', 'Windows Defender şu an virüs taraması yapıyor. Tarama bitince yük kendiliğinden düşer.']);
  const wu = bul('tiworker') || bul('trustedinstaller'); if (wu && wu.cpu > 10) oneri.push(['🔄', 'Windows Update arka planda güncelleme kuruyor. Bitince düzelir.']);
  const si = bul('searchindexer'); if (si && si.cpu > 10) oneri.push(['🔍', 'Windows arama dizini dosyaları tarıyor. Genelde kısa sürer.']);
  const od = bul('onedrive'); if (od && od.cpu > 10) oneri.push(['☁️', 'OneDrive dosya eşitliyor.']);
  const wv = bul('msedgewebview2'); if (wv && wv.bellek > 800 * 1024 ** 2) oneri.push(['🧩', `Edge WebView ${boyut(wv.bellek)} kullanıyor. Bu, Teams/Outlook/Widget gibi uygulamaların içindeki web sayfalarıdır.`]);
  if (s.isi && s.isi >= 85) oneri.push(['🌡️', `Sıcaklık yüksek (${s.isi}°C). Havalandırma deliklerinin açık olduğundan emin ol; dizüstüyse sert bir zemine koy.`]);
  if (!oneri.length) oneri.push(['✅', 'Şu an her şey yolunda görünüyor. Bilgisayarı zorlayan bir şey yok.']);

  const isiKart = s.isi
    ? `<div class="o-deger">${s.isi.toLocaleString('tr-TR')}<small> °C</small></div><span class="olcer"><i class="${olcerSinif(s.isi)}" style="width:${Math.min(100, s.isi)}%"></i></span><div class="o-not">Anakart sensörü (yaklaşık değer)</div>`
    : `<div class="o-deger">–</div><div class="o-not">Bu bilgisayar sıcaklığı Windows'a bildirmiyor. Isınmanın asıl sebebi işlemci yüküdür; ona bak.</div>`;

  const baslangic = baslangicListesi == null ? '<div class="ic" style="color:var(--soluk)">Yükleniyor…</div>'
    : baslangicListesi.length
      ? `<ul class="kucuk-liste">${baslangicListesi.map((b) => `<li><div class="ka"><b>${esc(b.ad)}</b><span title="${esc(b.komut)}">${esc(b.komut)}</span></div></li>`).join('')}</ul>`
      : '<div class="ic" style="color:var(--soluk)">Bilgi alınamadı ya da başlangıçta açılan program yok.</div>';

  return `
    <div class="olcum-kartlar">
      <div class="olcum"><div class="o-ad">İşlemci</div><div class="o-deger">%${s.islemci}</div><span class="olcer"><i class="${olcerSinif(s.islemci)}" style="width:${s.islemci}%"></i></span><div class="o-not">${s.cekirdek} çekirdek</div></div>
      <div class="olcum"><div class="o-ad">Bellek (RAM)</div><div class="o-deger">%${bellekY}</div><span class="olcer"><i class="${olcerSinif(bellekY)}" style="width:${bellekY}%"></i></span><div class="o-not">${boyut(kullanilan)} / ${boyut(s.toplamBellek)}</div></div>
      <div class="olcum"><div class="o-ad">Sıcaklık</div>${isiKart}</div>
      <div class="olcum"><div class="o-ad">Açık kalma süresi</div><div class="o-deger" style="font-size:22px">${sure(s.acikKalma)}</div><div class="o-not">${s.acikKalma > 7 * 86400 ? 'Uzun süredir yeniden başlatılmamış. Bir kez yeniden başlatmak bilgisayarı rahatlatır.' : 'Son açılıştan beri'}</div></div>
    </div>
    <div class="degerlendirme"><h3>Değerlendirme</h3><ul>${oneri.map(([i, m]) => `<li><span>${i}</span><span>${m}</span></li>`).join('')}</ul></div>
    <div class="kutu" style="margin-bottom:18px">
      <h3>Bilgisayarı en çok yoran programlar<span class="bosluk"></span><span style="font-weight:400;font-size:12px;color:var(--soluk)">Aynı programın tüm parçaları toplanarak gösterilir</span></h3>
      <table class="tablo"><thead><tr><th>Program</th><th class="sayi">Parça</th>
        <th class="sirala ${sistemSirala === 'cpu' ? 'aktif' : ''}" data-is="sirala" data-sira="cpu" colspan="2">İşlemci ${sistemSirala === 'cpu' ? '▼' : ''}</th>
        <th class="sirala ${sistemSirala === 'bellek' ? 'aktif' : ''}" data-is="sirala" data-sira="bellek" colspan="2">Bellek ${sistemSirala === 'bellek' ? '▼' : ''}</th></tr></thead>
      <tbody>${ilk.map((p) => `<tr class="${p.tarayici ? 'tarayici-satir' : ''}">
          <td><div class="p-ad">${esc(p.aciklama || p.ad)}</div>${p.aciklama && p.aciklama !== p.ad ? `<div class="p-acik">${esc(p.ad)}</div>` : ''}</td>
          <td class="sayi">${p.sayi}</td>
          <td class="sayi">%${p.cpu.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}</td>
          <td class="cubuk"><span class="olcer"><i class="${olcerSinif(p.cpu)}" style="width:${Math.round(100 * p.cpu / enCokCpu)}%"></i></span></td>
          <td class="sayi">${boyut(p.bellek)}</td>
          <td class="cubuk"><span class="olcer"><i style="width:${Math.round(100 * p.bellek / enCokBellek)}%"></i></span></td>
        </tr>`).join('')}</tbody></table>
    </div>
    <div class="iki-sutun">
      <div class="kutu"><h3>🌐 Tarayıcılar</h3>
        ${tarayicilar.length ? `<ul class="kucuk-liste">${tarayicilar.sort((a, b) => b.bellek - a.bellek).map((p) => `<li><div class="ka"><b>${esc(p.aciklama || p.ad)}</b><span>${p.sayi} parça çalışıyor · işlemci %${p.cpu.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}</span></div><b>${boyut(p.bellek)}</b></li>`).join('')}</ul>
          <div class="ic" style="font-size:13px;color:var(--soluk);border-top:1px solid var(--cizgi2)">Tarayıcılar her sekme için ayrı bir parça çalıştırır; parça sayısı kabaca açık sekme sayısını gösterir.</div>`
          : '<div class="ic" style="color:var(--soluk)">Şu an açık tarayıcı yok. 👍</div>'}
      </div>
      <div class="kutu"><h3>🚀 Bilgisayar açılınca başlayan programlar<span class="bosluk"></span><button class="dugme kucuk" data-is="baslangic-ayar">Ayarları aç</button></h3>
        ${baslangic}
        <div class="ic" style="font-size:13px;color:var(--soluk);border-top:1px solid var(--cizgi2)">Gereksiz olanları Windows Ayarları › Uygulamalar › Başlangıç bölümünden kapatabilirsin.</div>
      </div>
    </div>`;
}
api.onSistem((v) => { sistemSon = v; if (gorunum.tur === 'sistem') sistemYenile(); });

// Yan çubuktaki küçük ölçer (çok hafif: yalnızca genel işlemci/bellek)
async function miniOlcer() {
  if (document.hidden || !api.ozellik.sistem) return;
  const o = await api.sistemOzet();
  if (!o) return;
  const bellekY = Math.round(100 * (o.toplamBellek - o.bosBellek) / o.toplamBellek);
  $('#miniCpu').textContent = '%' + o.islemci;
  $('#miniRam').textContent = '%' + bellekY;
  const c = $('#miniCpuBar'), r = $('#miniRamBar');
  c.style.width = o.islemci + '%'; c.className = olcerSinif(o.islemci);
  r.style.width = bellekY + '%'; r.className = olcerSinif(bellekY);
}
setInterval(miniOlcer, 4000);
setTimeout(miniOlcer, 600);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) sistemDurdur();
  else if (gorunum.tur === 'sistem') sistemBaslat();
});

// ==================================================================== ayarlar
function anahtarHtml(ad, acik) { return `<label class="anahtar"><input type="checkbox" data-ayar="${ad}" ${acik ? 'checked' : ''}><span></span></label>`; }
function ayarlarSayfasi() {
  const a = veri.ayarlar;
  const oz = api.ozellik;
  const secs = tarayiciSecenekleri();
  const vars = varsayilanAnahtar();
  const yerImiKaynak = oz.yerImleri ? tarayiciListesi.filter((t) => t.tur === 'chromium') : [];
  const cihaz = TELEFON ? 'Telefon' : 'Windows';
  return `<div class="sayfa" style="max-width:820px"><div class="yol"></div>
    <div class="baslik-satir"><h1 style="cursor:default">⚙️ Ayarlar ve yedek</h1></div><div class="alt-bilgi">Sekmelik ${esc(api.surum())}</div>
    ${senkronAyarHtml()}
    <div class="ayar-bolum"><h3>Tarayıcı</h3>
      <div class="ayar"><div class="a-yazi"><b>Linkler hangi tarayıcıda açılsın?</b><span>Her grup için ayrıca "Hepsini aç ▾" menüsünden farklı bir tarayıcı seçebilirsin.</span></div>
        <select class="alan" data-ayar-sec="tarayici">${secs.map((x) => `<option value="${esc(x.anahtar)}" ${x.anahtar === vars ? 'selected' : ''}>${esc(x.ad)}</option>`).join('')}</select></div>
      ${oz.yeniPencere ? `<div class="ayar"><div class="a-yazi"><b>Grupları yeni pencerede aç</b><span>Bir grubu topluca açınca sekmeler ayrı bir pencerede gelir; işin bitince o pencereyi kapatman yeterli.</span></div>${anahtarHtml('yeniPencere', a.yeniPencere)}</div>` : ''}
      ${TELEFON ? '' : `<div class="ayar"><div class="a-yazi"><b>Bulunan tarayıcılar</b><span>${tarayiciListesi.length ? tarayiciListesi.map((t) => esc(t.ad) + (t.profiller.length > 1 ? ` (${t.profiller.length} profil)` : '')).join(', ') : 'Hiçbiri bulunamadı; Windows varsayılan tarayıcısı kullanılacak.'}</span></div>
        <button class="dugme kucuk" data-is="tarayici-yenile">Yeniden tara</button></div>`}
    </div>
    <div class="ayar-bolum"><h3>Görünüm ve çalışma</h3>
      <div class="ayar"><div class="a-yazi"><b>Tema</b></div>
        <select class="alan" data-ayar-sec="tema"><option value="sistem" ${a.tema === 'sistem' ? 'selected' : ''}>${cihaz} ile aynı</option><option value="acik" ${a.tema === 'acik' ? 'selected' : ''}>Açık</option><option value="koyu" ${a.tema === 'koyu' ? 'selected' : ''}>Koyu</option></select></div>
      ${oz.tepsi ? `<div class="ayar"><div class="a-yazi"><b>Kapatınca arka planda çalışsın</b><span>Pencereyi kapatınca saatin yanındaki simgede bekler; hatırlatmalar zamanında gelir, eşitleme sürer.</span></div>${anahtarHtml('tepside', a.tepside)}</div>
      <div class="ayar"><div class="a-yazi"><b>Windows açılınca başlat</b><span>${a.tepside ? 'Bilgisayar açılınca sessizce simge olarak başlar.' : 'Bilgisayar açılınca Sekmelik de açılır.'}</span></div>${anahtarHtml('windowsIleBaslat', a.windowsIleBaslat)}</div>` : ''}
    </div>
    <div class="ayar-bolum"><h3>Yedek ve içe aktarma</h3>
      <div class="ayar"><div class="a-yazi"><b>Yedek al</b><span>Tüm grupları, linkleri ve notları tek dosyaya kaydeder.${oz.yedekKlasoru ? ' Ayrıca Sekmelik her gün kendiliğinden bir yedek alır (son 30 gün).' : TELEFON ? ' Dosya İndirilenler klasörüne kaydedilir.' : ''}</span></div>
        <div class="dugmeler"><button class="dugme kucuk" data-is="disa-aktar">💾 Yedek dosyası kaydet</button>${oz.yedekKlasoru ? '<button class="dugme kucuk" data-is="yedek-klasoru">Otomatik yedekler</button>' : ''}</div></div>
      <div class="ayar"><div class="a-yazi"><b>Dosyadan al</b><span>Sekmelik yedeği (.json) ya da tarayıcıdan dışa aktarılmış yer imleri (.html).</span></div>
        <button class="dugme kucuk" data-is="dosyadan-al">📂 Dosya seç</button></div>
      ${yerImiKaynak.length ? `<div class="ayar"><div class="a-yazi"><b>Tarayıcının yer imlerinden al</b><span>Yer imi klasörlerin, alt klasörleriyle birlikte yeni bir grup olarak gelir.</span></div>
        <button class="dugme kucuk" data-is="yer-imi-al">⭐ Yer imlerini al</button></div>` : ''}
    </div>
  </div>`;
}
function temaUygula() {
  const t = veri.ayarlar.tema;
  const koyu = t === 'koyu' || (t === 'sistem' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.tema = koyu ? 'koyu' : 'acik';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', temaUygula);

// ---------------------------------------------------------------- içe aktarma
function agacaEkle(kaynak) {
  // kaynak: { ad, gruplar:[...], linkler:[{baslik,url}] } → yeni grup
  let link = 0, grup = 0;
  const cevir = (k, renkId) => {
    const g = yeniGrup(k.ad, renkId); grup++;
    g.linkler = (k.linkler || []).filter((l) => /^https?:/i.test(l.url || '')).map((l) => { link++; return yeniLink(l.url, l.baslik); });
    g.gruplar = (k.gruplar || []).map((a) => cevir(a, renkId));
    g.acik = false;
    return g;
  };
  const kullanilan = new Set(veri.gruplar.map((x) => x.renk));
  const g = cevir(kaynak, (RENKLER.find((r) => !kullanilan.has(r.id)) || RENKLER[0]).id);
  g.acik = true;
  veri.gruplar.push(g);
  kaydet();
  return { g, link, grup };
}
function yerImiHtmlCoz(metin) {
  const doc = new DOMParser().parseFromString(metin, 'text/html');
  const ilk = doc.querySelector('dl');
  if (!ilk) return null;
  const isle = (dl, g) => {
    for (const c of dl.children) {
      if (c.tagName === 'P') { isle(c, g); continue; }
      if (c.tagName !== 'DT') continue;
      const a = c.querySelector(':scope > a');
      const h3 = c.querySelector(':scope > h3');
      if (a) { const u = a.getAttribute('href') || ''; if (/^https?:/i.test(u)) g.linkler.push({ baslik: a.textContent.trim() || u, url: u }); }
      else if (h3) {
        const alt = { ad: h3.textContent.trim() || 'Klasör', gruplar: [], linkler: [] };
        let ic = c.querySelector(':scope > dl');
        if (!ic && c.nextElementSibling && c.nextElementSibling.tagName === 'DL') ic = c.nextElementSibling;
        if (ic) isle(ic, alt);
        g.gruplar.push(alt);
      }
    }
  };
  const kok = { ad: 'İçe aktarılan yer imleri', gruplar: [], linkler: [] };
  isle(ilk, kok);
  // Tek klasörden ibaretse bir seviye atla
  if (!kok.linkler.length && kok.gruplar.length === 1) return Object.assign(kok.gruplar[0], { ad: kok.gruplar[0].ad });
  return kok;
}
async function dosyadanAl() {
  const d = await api.dosyaSec();
  if (!d) return;
  if (d.hata) { toast('⚠️ ' + d.hata); return; }
  let j = null;
  try { j = JSON.parse(d.icerik); } catch (_) {}
  if (j && Array.isArray(j.gruplar)) {
    const secim = await modal({
      baslik: 'Sekmelik yedeği', metin: `"${d.ad}" dosyasında ${[...gez(j.gruplar)].length} grup var. Ne yapılsın?`,
      dugmeler: [{ yazi: 'Vazgeç', deger: null }, { yazi: 'Mevcutların yerine koy', tur: 'tehlike', deger: 'yerine' }, { yazi: 'Mevcutlara ekle', tur: 'ana-d', deger: 'ekle' }],
    });
    if (!secim) return;
    anlik();
    duzelt(j.gruplar);
    if ((j.surum || 1) < 2) {
      for (const { g } of gez(j.gruplar)) { g.not = Editor.metindenHtml(g.not); for (const l of g.linkler) l.not = Editor.metindenHtml(l.not); }
      j.notDefteri = Editor.metindenHtml(j.notDefteri);
    }
    if (secim === 'yerine') { veri.gruplar = j.gruplar; veri.notDefteri = j.notDefteri || veri.notDefteri; }
    else { const g = yeniGrup('Yedekten gelenler', 'gri'); g.gruplar = j.gruplar; veri.gruplar.push(g); }
    kaydet(); git({ tur: 'kok' });
    toast('Yedek yüklendi.', { eylem: { yazi: 'Geri al', tik: geriAl } });
    return;
  }
  if (/<dl/i.test(d.icerik)) {
    const k = yerImiHtmlCoz(d.icerik);
    if (!k) { toast('⚠️ Bu dosyada yer imi bulunamadı.'); return; }
    if (k.ad === 'İçe aktarılan yer imleri') k.ad = 'Yer imleri (' + d.ad.replace(/\.html?$/i, '') + ')';
    const r = agacaEkle(k);
    git({ tur: 'grup', id: r.g.id });
    toast(`⭐ ${r.link} link ve ${r.grup - 1} klasör içe aktarıldı.`);
    return;
  }
  toast('⚠️ Bu dosya tanınmadı.');
}
async function yerImiAl() {
  const secs = [];
  for (const t of tarayiciListesi.filter((x) => x.tur === 'chromium')) {
    if (t.profiller.length) for (const p of t.profiller) secs.push({ t, p });
    else secs.push({ t, p: { dizin: 'Default', ad: '' } });
  }
  const s = await modal({
    baslik: 'Hangi tarayıcının yer imleri?',
    govde: `<div class="secici-liste">${secs.map((x, i) => `<button data-i="${i}">⭐ ${esc(x.t.ad)}${x.p.ad && secs.filter((y) => y.t === x.t).length > 1 ? ' — ' + esc(x.p.ad) : ''}</button>`).join('')}</div>`,
    dugmeler: [{ yazi: 'Vazgeç', deger: null }],
    hazir: (m) => $$('.secici-liste button', m).forEach((b) => { b.onclick = () => modalCoz(secs[+b.dataset.i]); }),
  });
  if (!s) return;
  const k = await api.yerImleri(s.t.id, s.p.dizin);
  if (!k || (!k.gruplar.length && !k.linkler.length)) { toast('Bu profilde yer imi bulunamadı.'); return; }
  const tr = { 'Bookmarks bar': 'Yer işaretleri çubuğu', 'Other bookmarks': 'Diğer yer işaretleri', 'Mobile bookmarks': 'Mobil yer işaretleri', 'Favorites bar': 'Sık kullanılanlar çubuğu' };
  for (const g of k.gruplar) g.ad = tr[g.ad] || g.ad;
  if (s.p.ad && secs.filter((y) => y.t === s.t).length > 1) k.ad += ' — ' + s.p.ad;
  anlik();
  const r = agacaEkle(k);
  git({ tur: 'grup', id: r.g.id });
  toast(`⭐ ${r.link} link içe aktarıldı.`, { eylem: { yazi: 'Geri al', tik: geriAl } });
}
function ornekOlustur() {
  const is = yeniGrup('İş', 'mavi');
  const proje = yeniGrup('Proje A', 'mavi');
  const toplanti = yeniGrup('Toplantı notları', 'mavi');
  proje.not = 'Örnek grup notu: <b>Teklif dosyası</b> müşteriden gelince bu sekmelere <mark style="background-color: #fff176">tekrar bak</mark>.';
  is.gruplar.push(proje, toplanti);
  const alis = yeniGrup('Alışveriş', 'turuncu');
  const oku = yeniGrup('Okunacaklar', 'yesil');
  const w = yeniLink('https://tr.wikipedia.org/wiki/Sekme_(bilgisayar)', 'Sekme (bilgisayar) — Vikipedi');
  w.not = 'Örnek not: <b>Hafta sonu</b> okuyacağım.'; w.durum = 'incele';
  oku.linkler.push(w);
  veri.gruplar.push(is, alis, oku);
  kaydet();
  git({ tur: 'kok' });
  toast('Örnek gruplar oluşturuldu. İstediğin gibi değiştirip silebilirsin.');
}

// ==================================================================== Google E-Tablo eşitleme
const senkronDurum = { calisiyor: false, tekrar: false, hata: '' };
let senkronZaman = null;
function senkronAcik() { return !!Senkron.kodCoz(veri.senkron.kod); }
function senkronPlanla(ms) {
  if (!senkronAcik()) return;
  clearTimeout(senkronZaman);
  senkronZaman = setTimeout(() => senkronEt(), ms == null ? 2500 : ms);
}
async function senkronEt(tam) {
  const b = Senkron.kodCoz(veri.senkron.kod);
  if (!b) return false;
  if (senkronDurum.calisiyor) { senkronDurum.tekrar = true; return false; }
  clearTimeout(senkronZaman);
  senkronDurum.calisiyor = true;
  senkronGoster();
  editorleriKaydet();
  try {
    const { istek, baglam } = Senkron.hazirla(veri, Date.now());
    istek.anahtar = b.anahtar;
    istek.tam = !!tam;
    kaydetSessiz();
    const metin = await api.post(b.url, JSON.stringify(istek));
    let c = null;
    try { c = JSON.parse(metin); } catch (_) {}
    if (!c) throw new Error(metin == null ? 'İnternete ya da E-Tabloya ulaşılamadı.' : 'E-Tablodan anlaşılmayan bir cevap geldi. Web uygulaması "Herkes" erişimiyle dağıtıldı mı?');
    if (!c.ok) throw new Error(c.mesaj || c.hata || 'E-Tablo hatası');
    const { degisti } = Senkron.uygula(veri, baglam, c, () => Object.assign(yeniGrup('', 'mavi'), { acik: false }));
    veri.senkron.sonBasari = Date.now();
    senkronDurum.hata = '';
    kaydetSessiz();
    if (degisti) { uzaktanDegisti(); hatirlatmalariBildir(); }
  } catch (h) {
    senkronDurum.hata = (h && h.message) || String(h);
  } finally {
    senkronDurum.calisiyor = false;
    senkronGoster();
    if (senkronDurum.tekrar) { senkronDurum.tekrar = false; senkronPlanla(400); }
  }
  return !senkronDurum.hata;
}
function senkronMetni() {
  if (!senkronAcik()) return { ikon: '☁️', yazi: 'Eşitleme kapalı', sinif: 'kapali' };
  if (senkronDurum.calisiyor) return { ikon: '⏳', yazi: 'Eşitleniyor…', sinif: 'calisiyor' };
  if (senkronDurum.hata) return { ikon: '⚠️', yazi: 'Eşitlenemedi', sinif: 'hata' };
  const z = veri.senkron.sonBasari;
  return { ikon: '☁️', yazi: z ? 'Eşitlendi · ' + saatBicim.format(new Date(z)) : 'Bağlı', sinif: 'tamam' };
}
function senkronGoster() {
  const m = senkronMetni();
  for (const e of $$('.senkron-durum')) {
    e.className = 'senkron-durum ' + m.sinif;
    e.innerHTML = `<span>${m.ikon}</span><span class="sd-yazi">${esc(m.yazi)}</span>`;
    e.title = senkronDurum.hata || (senkronAcik() ? 'Google E-Tablo ile eşitleniyor. Tıkla: şimdi eşitle' : 'Bilgisayar ve telefon aynı verileri görsün: Ayarlar › Google E-Tablo eşitleme');
  }
  const k = $('#senkronAyarDurum');
  if (k) k.innerHTML = senkronDurumSatiri();
}
function senkronDurumSatiri() {
  const z = veri.senkron.sonBasari;
  if (senkronDurum.calisiyor) return '⏳ Eşitleniyor…';
  if (senkronDurum.hata) return `<span style="color:var(--tehlike)">⚠️ ${esc(senkronDurum.hata)}</span>`;
  return z ? `✅ Son eşitleme: ${esc(uzunTarih(z))}` : 'Henüz eşitlenmedi.';
}
function senkronAyarHtml() {
  if (!senkronAcik()) {
    return `<div class="ayar-bolum vurgulu"><h3>☁️ Google E-Tablo eşitleme</h3>
      <p class="ayar-aciklama">Grupların, linklerin ve notların senin Google E-Tablonda saklanır. Bilgisayar ve telefon aynı verileri görür; birinde yaptığın değişiklik diğerine bir dakika içinde gelir. Tabloyu Google E-Tablolar'da açıp okuyabilir, düzenleyebilirsin.</p>
      <div class="ayar"><div class="a-yazi"><b>1. E-Tabloyu hazırla (bir kerelik, ~3 dakika)</b><span>Adım adım rehberi izle.</span></div>
        <button class="dugme kucuk" data-is="senkron-rehber">📖 Kurulum rehberi</button></div>
      <div class="ayar" style="flex-wrap:wrap"><div class="a-yazi" style="min-width:240px"><b>2. Adresi yapıştır ve bağlan</b><span>"Dağıt"tan sonra çıkan <b>Web uygulaması URL</b>'si (sonu <b>/exec</b>).${TELEFON ? ' Bilgisayar zaten bağlıysa: bilgisayardaki Sekmelik\'te "QR kodu göster", burada "QR kodu tara".' : ' İkinci bir cihaz bağlıyorsan, ilk cihazdaki "QR kodu göster"i ya da E-Tablodaki Sekmelik › Bağlantı kodunu göster menüsünü kullan.'}</span></div>
        <textarea class="alan" id="senkronKod" rows="2" spellcheck="false" placeholder="https://script.google.com/macros/s/…/exec" style="flex-basis:100%;font-family:monospace;font-size:12px"></textarea>
        <div class="dugmeler" style="flex-basis:100%"><button class="dugme ana-d" data-is="senkron-baglan">Bağlan</button>${TELEFON ? '<button class="dugme" data-is="senkron-tara">📷 QR kodu tara</button>' : ''}</div></div>
    </div>`;
  }
  return `<div class="ayar-bolum vurgulu"><h3>☁️ Google E-Tablo eşitleme</h3>
    <div class="ayar"><div class="a-yazi"><b>Bağlı${veri.senkron.tabloAd ? ': ' + esc(veri.senkron.tabloAd) : ''}</b><span id="senkronAyarDurum">${senkronDurumSatiri()}</span></div>
      <div class="dugmeler"><button class="dugme kucuk ana-d" data-is="senkron-simdi">🔄 Şimdi eşitle</button>${veri.senkron.tablo ? '<button class="dugme kucuk" data-is="senkron-tablo">📊 E-Tabloyu aç</button>' : ''}</div></div>
    ${TELEFON ? '' : `<div class="ayar"><div class="a-yazi"><b>Telefona aktar</b><span>Telefondaki Sekmelik'te Ayarlar › "QR kodu tara" ile bu kodu okut; telefon da aynı E-Tabloya bağlanır.</span></div>
      <button class="dugme kucuk" data-is="senkron-qr">📱 QR kodu göster</button></div>`}
    <div class="ayar"><div class="a-yazi"><b>Bağlantıyı kes</b><span>Bu cihazdaki veriler silinmez; yalnızca eşitleme durur.</span></div>
      <button class="dugme kucuk tehlike" data-is="senkron-kes">Bağlantıyı kes</button></div>
  </div>`;
}
// E-Tabloya istek: cevabı çözer, ulaşılamazsa anlaşılır bir uyarı gösterir (null döner)
async function tabloIstek(url, govde) {
  const metin = await api.post(url, JSON.stringify(govde));
  try { return JSON.parse(metin); } catch (_) {}
  toast(metin == null ? '⚠️ E-Tabloya ulaşılamadı. İnternet bağlantını kontrol et.'
    : '⚠️ E-Tablo cevap vermedi. Dağıtımda "Erişimi olan kullanıcılar: Herkes" seçili mi? (Dağıt › Dağıtımları yönet › ✏️)', { sure: 9000 });
  return null;
}
async function senkronBaglan(kod) {
  kod = String(kod || '').trim();
  let b = Senkron.kodCoz(kod);
  if (!b) {
    // Yalnızca web uygulaması adresi yapıştırıldı: ilk cihaz anahtarı kendisi alır
    const url = Senkron.adresCoz(kod);
    if (!url) { toast('⚠️ Bu bir Sekmelik adresi değil. "Dağıt"tan sonra çıkan, sonu /exec ile biten Web uygulaması URL\'sini yapıştır.', { sure: 8000 }); return; }
    toast('⏳ E-Tabloya bağlanılıyor…', { sure: 1500 });
    const c = await tabloIstek(url, { islem: 'sahiplen' });
    if (!c) return;
    if (!c.ok) {
      const m = c.hata === 'kod_gerekli' || c.hata === 'anahtar'
        ? 'Bu E-Tabloya daha önce bir cihaz bağlanmış. Bu cihaz için diğer cihazdaki Sekmelik\'te "📱 QR kodu göster"i kullan ya da E-Tabloda Sekmelik › Bağlantı kodunu göster menüsündeki kodu yapıştır.'
        : (c.mesaj || c.hata);
      toast('⚠️ ' + m, { sure: 12000 });
      return;
    }
    kod = url + '#' + c.anahtar;
    b = { url, anahtar: c.anahtar };
  } else toast('⏳ E-Tabloya bağlanılıyor…', { sure: 1500 });
  const c = await tabloIstek(b.url, { islem: 'dene', anahtar: b.anahtar });
  if (!c) return;
  if (!c.ok) { toast('⚠️ ' + (c.mesaj || c.hata), { sure: 8000 }); return; }
  veri.senkron = { kod, imlec: 0, imzalar: {}, sonBasari: 0, tablo: c.url || '', tabloAd: c.ad || '' };
  kaydetSessiz();
  cizAna();
  const ok = await senkronEt(true);
  ciz();
  toast(ok ? `☁️ "${c.ad}" E-Tablosuna bağlandı ve eşitlendi.` : '⚠️ Bağlandı ama eşitlenemedi: ' + senkronDurum.hata, { sure: 6000 });
}
// Resimli kurulum rehberi (resimler: web/rehber/). Paketteki "Kurulum Rehberi.pdf" ile aynı adımlar.
const REHBER = [
  ['Yeni bir Google E-Tablo aç', 'Tarayıcıda <b>sheets.new</b> adresine git (Google hesabınla). Sol üstteki adına tıkla ve <b>Sekmelik</b> yap.', '01-yeni-tablo', 'tablo'],
  ['Uzantılar › Apps Komut Dosyası', 'Üst menüden <b>Uzantılar</b>\'a, sonra <b>Apps Komut Dosyası</b>\'na tıkla. Yeni bir sekmede kod sayfası açılır.', '02-uzantilar'],
  ['Sekmelik kodunu yapıştır ve kaydet', 'Sayfadaki kodun hepsini sil. Sekmelik kodunu yapıştır ve 💾 <b>Kaydet</b>\'e bas.', '03-kod', 'kod'],
  ['Kurulumu çalıştır', 'Üstteki listeden <b>kurulum</b>\'u seç ve ▶ <b>Çalıştır</b>\'a bas.', '04-calistir'],
  ['İzin ver', 'Google izin ister: <b>İzinleri incele</b> › hesabını seç › <b>Gelişmiş</b> › <b>… (güvenli değil) sayfasına git</b> › <b>İzin ver</b>. Bu uyarı, kodu kendin eklediğin için çıkar; veriler yalnızca senin E-Tablonda kalır.', '05-izin'],
  ['Web uygulaması olarak dağıt', 'Sağ üstte <b>Dağıt › Yeni dağıtım</b>. ⚙️ simgesinden <b>Web uygulaması</b>\'nı seç. <b>Şu kullanıcı olarak yürüt: Ben</b>, <b>Erişimi olan kullanıcılar: Herkes</b>. <b>Dağıt</b>\'a bas.', '06-dagit'],
  ['Adresi kopyala', '"Dağıtım başarıyla güncellendi" yazar. <b>Web uygulaması URL</b>\'nin altındaki <b>Kopyala</b>\'ya bas (sonu <b>/exec</b> ile biter).', '07-adres'],
  ['Sekmelik\'e yapıştır ve bağlan', 'Sekmelik › ⚙️ <b>Ayarlar</b> › <b>Google E-Tablo eşitleme</b> kutusuna yapıştır ve <b>Bağlan</b>\'a bas. Hepsi bu!', '08-baglan'],
  ['Telefonu bağla', 'Bilgisayardaki Sekmelik\'te <b>📱 QR kodu göster</b>\'e bas. Telefondaki Sekmelik\'te Ayarlar › <b>📷 QR kodu tara</b> ile okut.', '09-telefon'],
];
function kurulumRehberi() {
  const adimlar = REHBER.map(([b, m, resim, dugme], i) => `<div class="rehber-adim"><span class="no">${i + 1}</span><div class="ra-govde">
      <b>${b}</b><div>${m}</div>
      ${dugme === 'tablo' ? '<button class="dugme kucuk" data-r="tablo">➕ sheets.new aç</button>' : ''}
      ${dugme === 'kod' ? '<button class="dugme kucuk ana-d" data-r="kod">📋 Sekmelik kodunu kopyala</button>' : ''}
      <img src="rehber/${resim}.png" alt="" loading="lazy" data-r="buyut"></div></div>`).join('');
  return modal({
    baslik: '☁️ Google E-Tablo kurulumu (bir kerelik, ~3 dakika)',
    govde: `<div class="rehber">${adimlar}</div>`,
    dugmeler: [{ yazi: 'Tamam', tur: 'ana-d', deger: true }],
    hazir: (m) => {
      m.classList.add('genis');
      m.addEventListener('click', (e) => {
        const b = e.target.closest('[data-r]');
        if (!b) return;
        e.preventDefault();
        if (b.dataset.r === 'tablo') api.harici('https://sheets.new');
        if (b.dataset.r === 'buyut') b.classList.toggle('buyuk');
        if (b.dataset.r === 'kod') {
          if (window.APPS_SCRIPT_KODU) { api.kopyala(window.APPS_SCRIPT_KODU); b.textContent = '✓ Kopyalandı — şimdi kod sayfasına yapıştır'; }
          else b.textContent = 'Kod, paketteki "Sekmelik-E-Tablo-Kodu.txt" dosyasında';
        }
      });
    },
  });
}
function qrGoster() {
  const q = qrcode(0, 'M');
  q.addData(veri.senkron.kod);
  q.make();
  return modal({
    baslik: '📱 Telefona aktar',
    metin: 'Telefondaki Sekmelik\'te Ayarlar › Google E-Tablo eşitleme › "QR kodu tara" ile bu kodu okut. Kodu kimseyle paylaşma: verilerine erişim sağlar.',
    govde: `<div class="qr-kutu">${q.createSvgTag({ cellSize: 6, margin: 3, scalable: true })}</div>`,
    dugmeler: [{ yazi: 'Kapat', tur: 'ana-d', deger: true }],
  });
}

// Telefonda hatırlatmaları Android'in alarmına bildir (uygulama kapalıyken de bildirim gelsin)
let hatirlatZaman = null;
function hatirlatmalariBildir() {
  if (!TELEFON) return;
  clearTimeout(hatirlatZaman);
  hatirlatZaman = setTimeout(() => {
    const simdi = Date.now();
    const liste = tumLinkler().filter(({ l }) => l.hatirlat && !l.hatirlatildi && new Date(l.hatirlat).getTime() > simdi - 60000)
      .map(({ l, g }) => ({ id: l.id, zaman: new Date(l.hatirlat).getTime(), baslik: '🔔 ' + (l.baslik || alanAdi(l.url)), metin: (notOn(l.not) ? notOn(l.not) + ' · ' : '') + yolMetni(g) }))
      .slice(0, 200);
    api.hatirlatmalar(liste);
  }, 800);
}

// ==================================================================== telefon: çekmece menü, geri tuşu, paylaşılan linkler
function cekmece(ac) { document.body.classList.toggle('cekmece-acik', ac == null ? !document.body.classList.contains('cekmece-acik') : ac); }
function mobilBaslik() {
  const e = $('#mobilBaslik');
  if (!e) return;
  let t = 'Sekmelik';
  if (gorunum.tur === 'grup') { const x = grupBul(gorunum.id); if (x) t = x.g.ad; }
  else if (gorunum.tur === 'sonra') t = 'Sonra yapılacak';
  else if (gorunum.tur === 'incele') t = 'Sonra incele';
  else if (gorunum.tur === 'hatirlat') t = 'Hatırlatmalar';
  else if (gorunum.tur === 'son') t = 'Son açılanlar';
  else if (gorunum.tur === 'not') t = 'Not defteri';
  else if (gorunum.tur === 'ara') t = 'Arama';
  else if (gorunum.tur === 'ayarlar') t = 'Ayarlar';
  else if (gorunum.tur === 'sistem') t = 'Bilgisayar durumu';
  e.textContent = t;
}
// Android geri tuşu: önce açık pencereleri kapat, sonra bir üst gruba çık. true = işlendi
window.sekmelikGeri = () => {
  if (modalCoz) { modalCoz(null); return true; }
  if (!menuEl.hidden) { menuKapat(); return true; }
  if (document.body.classList.contains('cekmece-acik')) { cekmece(false); return true; }
  if (acikLink) { acikLink = null; cizAna(); return true; }
  if (secili.size) { secili.clear(); cizAna(); return true; }
  if (gorunum.tur === 'ara') { $('#ara').value = ''; $('#ara').dispatchEvent(new Event('input')); return true; }
  if (gorunum.tur === 'grup') { const x = grupBul(gorunum.id); git(x && x.ebeveyn ? { tur: 'grup', id: x.ebeveyn.id } : { tur: 'kok' }); return true; }
  if (gorunum.tur !== 'kok') { git({ tur: 'kok' }); return true; }
  return false;
};
// Telefon: uygulama öne gelince eşitle; arka plana geçerken yazılanları kaydet ve hemen gönder
window.sekmelikGorunur = (v) => {
  if (v) { senkronEt(); hatirlatmaKontrol(); }
  else { editorleriKaydet(); kaydetSessiz(); senkronEt(); }
};
// Başka uygulamadan (Chrome › Paylaş › Sekmelik) gelen link
api.onPaylasim(async (metin) => {
  const { urller } = linkleriCikar(metin);
  if (!urller.length) { toast('Paylaşılan içerikte link bulunamadı.'); return; }
  let hedef = gorunum.tur === 'grup' ? gorunum.id : null;
  const secim = await modal({
    baslik: urller.length === 1 ? '🔗 Link hangi gruba eklensin?' : `🔗 ${urller.length} link hangi gruba eklensin?`,
    metin: urller.length === 1 ? urller[0] : '',
    govde: `<div class="secici-liste">${veri.gruplar.length ? '' : '<div style="padding:10px;color:var(--soluk)">Henüz grup yok.</div>'}${[...gez()].map(({ g, derinlik }) => `<button data-id="${g.id}" class="${g.id === hedef ? 'secili' : ''}" style="padding-left:${10 + derinlik * 18}px"><span class="nokta" style="background:${renk(g.renk)}"></span>${esc(g.ad)}</button>`).join('')}</div>`,
    dugmeler: [{ yazi: 'Vazgeç', deger: null }, { yazi: '＋ Yeni grup', deger: '__yeni' }],
    hazir: (m) => $$('.secici-liste button', m).forEach((b) => { b.onclick = () => modalCoz(b.dataset.id); }),
  });
  if (!secim) return;
  let g;
  if (secim === '__yeni') { g = await grupOlustur(null); if (!g) return; }
  else g = grupBul(secim).g;
  // Paylaşımda gelen sayfa başlığı (Chrome: "Başlık\nadres") başlık olsun
  linkEkle(g, urller.length === 1 ? (metin.replace(urller[0], '').replace(/https?:\/\/\S+/g, '').trim().slice(0, 300) + ' ' + urller[0]).trim() : metin);
  if (gorunum.tur !== 'grup' || gorunum.id !== g.id) git({ tur: 'grup', id: g.id });
});

// ==================================================================== olaylar
$('#yeniGrup').onclick = () => grupOlustur(null);
$('#sistemMini').onclick = () => git({ tur: 'sistem' });
$('#sistemMini').hidden = !api.ozellik.sistem;
$$('.senkron-durum').forEach((e) => { e.onclick = () => { if (senkronAcik()) senkronEt(true).then((ok) => { if (!ok && senkronDurum.hata) toast('⚠️ ' + senkronDurum.hata, { sure: 7000 }); }); else git({ tur: 'ayarlar' }); }; });
$('#menuDugme').onclick = () => cekmece();
$('#cekmecePerde').onclick = () => cekmece(false);
$('#mobilAra').onclick = () => { cekmece(true); setTimeout(() => $('#ara').focus(), 250); };
$('#ayarlarDugme').onclick = () => git({ tur: 'ayarlar' });

// Arama
let aramaOnceki = null;
$('#ara').addEventListener('input', (e) => {
  aramaMetni = e.target.value.trim();
  if (aramaMetni) { if (gorunum.tur !== 'ara') { aramaOnceki = gorunum; } gorunum = { tur: 'ara' }; acikLink = null; ciz(); }
  else { gorunum = aramaOnceki || { tur: 'kok' }; ciz(); }
});
$('#ara').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.target.value = ''; e.target.dispatchEvent(new Event('input')); e.target.blur(); }
});

// Yan çubuk tıklamaları
$('.yan').addEventListener('click', (e) => {
  const t = e.target;
  const ak = t.closest('[data-ac-kapa]');
  if (ak) { const g = grupBul(ak.dataset.acKapa).g; g.acik = !g.acik; kaydet(); cizYan(); return; }
  const ha = t.closest('[data-hizli-ac]');
  if (ha) { const g = grupBul(ha.dataset.hizliAc).g; const l = g.linkler.length ? g.linkler : altLinkler(g); linkleriAc(l, grupTarayicisi(g), veri.ayarlar.yeniPencere, g); return; }
  const hm = t.closest('[data-hizli-menu]');
  if (hm) { grupMenusu(grupBul(hm.dataset.hizliMenu).g, hm); return; }
  const gs = t.closest('[data-grup-satir]');
  if (gs) { git({ tur: 'grup', id: gs.dataset.grupSatir }); return; }
  const ag = t.closest('[data-git]');
  if (ag) git({ tur: ag.dataset.git });
});
$('#agac').addEventListener('dblclick', (e) => {
  const gs = e.target.closest('[data-grup-satir]');
  if (gs && !e.target.closest('button')) grupAdlandir(grupBul(gs.dataset.grupSatir).g);
});
$('#agac').addEventListener('contextmenu', (e) => {
  const gs = e.target.closest('[data-grup-satir]');
  if (gs) { e.preventDefault(); grupMenusu(grupBul(gs.dataset.grupSatir).g, e); }
});

// Ana alan tıklamaları
const ana = $('#ana');
ana.addEventListener('click', async (e) => {
  const t = e.target;
  const gitG = t.closest('[data-git-grup]'); if (gitG) { git({ tur: 'grup', id: gitG.dataset.gitGrup }); return; }
  const gitA = t.closest('[data-git]'); if (gitA) { git({ tur: gitA.dataset.git }); return; }
  const kartAc = t.closest('[data-kart-ac]');
  if (kartAc) { const g = grupBul(kartAc.dataset.kartAc).g; linkleriAc(altLinkler(g), grupTarayicisi(g), veri.ayarlar.yeniPencere, g); return; }
  const kart = t.closest('[data-kart]'); if (kart && !t.closest('button')) { git({ tur: 'grup', id: kart.dataset.kart }); return; }

  const isEl = t.closest('[data-is]');
  if (!isEl) return;
  const is = isEl.dataset.is;
  const linkEl = t.closest('[data-link]');
  const x = linkEl ? linkBul(linkEl.dataset.link) : null;
  const g = gorunum.tur === 'grup' ? (grupBul(gorunum.id) || {}).g : null;

  switch (is) {
    // ---- genel
    case 'ilk-grup': grupOlustur(null); break;
    case 'ornek': ornekOlustur(); break;
    case 'ice-aktar': git({ tur: 'ayarlar' }); break;
    // ---- grup
    case 'alt-grup': if (g) grupOlustur(g); break;
    case 'grup-adlandir': if (g) grupAdlandir(g); break;
    case 'grup-renk': if (g) grupRenk(g); break;
    case 'grup-menu': if (g) grupMenusu(g, isEl); break;
    case 'grup-ac': if (g) linkleriAc(g.linkler.length ? g.linkler : altLinkler(g), grupTarayicisi(g), veri.ayarlar.yeniPencere, g); break;
    case 'grup-ac-menu': if (g) acmaMenusu(g, isEl); break;
    case 'grup-sekme': grupSekme = isEl.dataset.sekme; acikLink = null; cizAna(); if (grupSekme === 'notlar') odakla('[data-editor="grup"] .zengin-alan'); break;
    case 'link-ekle': { const i = $('#ekleInput'); if (g && i.value.trim() && linkEkle(g, i.value)) { const yeni = $('#ekleInput'); yeni.value = ''; yeni.focus(); } break; }
    case 'hepsini-sec': if (g) { const hepsi = g.linkler.every((l) => secili.has(l.id)); g.linkler.forEach((l) => (hepsi ? secili.delete(l.id) : secili.add(l.id))); cizAna(); } break;
    case 'liste-ac': linkleriAc(gorunenListe().map((y) => y.l), varsayilanAnahtar(), veri.ayarlar.yeniPencere); break;
    // ---- link
    case 'link-ac': e.preventDefault(); if (x) linkAc(x.l, x.g); break;
    case 'link-menu': if (x) linkMenusu(x.l, x.g, isEl); break;
    case 'link-not': if (x) { acikLink = acikLink === x.l.id ? null : x.l.id; cizAna(); if (acikLink) odakla(`[data-link="${x.l.id}"] .zengin-alan`); } break;
    case 'link-tik':
      if (t.closest('input, button, a, .cip, .grup-cip')) break;
      if (x) { acikLink = acikLink === x.l.id ? null : x.l.id; cizAna(); }
      break;
    case 'sec':
      if (x) { t.checked ? secili.add(x.l.id) : secili.delete(x.l.id); cizAna(); }
      break;
    case 'git-grup': e.stopPropagation(); git({ tur: 'grup', id: isEl.dataset.id }); break;
    case 'durum':
      if (x) {
        x.l.durum = isEl.dataset.durum; kaydet(); ciz();
        if ((x.l.durum === 'sonra' || x.l.durum === 'incele') && !notDuz(x.l.not).trim()) { odakla(`[data-link="${x.l.id}"] .zengin-alan`); toast('İstersen nedenini nota yaz: ne zaman, neden bakacaksın?'); }
      }
      break;
    case 'hatirlat-hizli':
      if (x) {
        const d = new Date(); d.setDate(d.getDate() + +isEl.dataset.gun); d.setHours(9, 0, 0, 0);
        x.l.hatirlat = d.toISOString(); x.l.hatirlatildi = false; kaydet(); ciz();
        toast(`🔔 ${uzunTarih(d)} için hatırlatma kuruldu.`);
      }
      break;
    case 'hatirlat-sil': if (x) { x.l.hatirlat = ''; x.l.hatirlatildi = false; kaydet(); ciz(); } break;
    case 'link-tasi': if (x) linkTasiSor([x.l.id]); break;
    case 'link-kopyala': if (x) { api.kopyala(x.l.url); toast('Adres kopyalandı.'); } break;
    case 'link-sil': if (x) linkSil([x.l.id]); break;
    case 'detay-kapat': acikLink = null; cizAna(); break;
    // ---- seçim
    case 'secili-ac': { const l = [...secili].map(linkBul).filter(Boolean); linkleriAc(l.map((y) => y.l), l[0] ? grupTarayicisi(l[0].g) : varsayilanAnahtar(), veri.ayarlar.yeniPencere); break; }
    case 'secili-tasi': linkTasiSor([...secili]); break;
    case 'secili-sil': linkSil([...secili]); break;
    case 'secili-durum':
      menuAc(isEl, [
        ...Object.entries(DURUMLAR).map(([k, d]) => ({ ikon: d.ikon, yazi: d.ad, tik: () => { durumAyarla([...secili], k); } })),
        { ikon: '', yazi: 'Durumu kaldır', tik: () => durumAyarla([...secili], '') },
      ]);
      break;
    case 'secim-temizle': secili.clear(); cizAna(); break;
    // ---- sistem
    case 'sirala': sistemSirala = isEl.dataset.sira; sistemYenile(); break;
    case 'gorev-yon': api.gorevYoneticisi(); break;
    case 'baslangic-ayar': api.harici('ms-settings:startupapps'); break;
    // ---- ayarlar
    case 'tarayici-yenile': tarayiciListesi = await api.tarayicilar(true); cizAna(); toast(`${tarayiciListesi.length} tarayıcı bulundu.`); break;
    case 'disa-aktar': if (await api.disaAktar(JSON.stringify(veri, null, 1))) toast('💾 Yedek kaydedildi.'); break;
    case 'yedek-klasoru': api.yedekKlasoru(); break;
    case 'dosyadan-al': dosyadanAl(); break;
    case 'yer-imi-al': yerImiAl(); break;
    // ---- eşitleme
    case 'senkron-rehber': kurulumRehberi(); break;
    case 'senkron-baglan': senkronBaglan(($('#senkronKod') || {}).value || ''); break;
    case 'senkron-tara': {
      const kod = await api.qrTara();
      if (kod) { const k = $('#senkronKod'); if (k) k.value = kod; senkronBaglan(kod); }
      else toast('QR kod okunamadı. Bağlantı kodunu kutuya yapıştırabilirsin.');
      break;
    }
    case 'senkron-simdi': if (await senkronEt(true)) toast('☁️ Eşitlendi.'); else if (senkronDurum.hata) toast('⚠️ ' + senkronDurum.hata, { sure: 7000 }); break;
    case 'senkron-tablo': api.harici(veri.senkron.tablo); break;
    case 'senkron-qr': qrGoster(); break;
    case 'senkron-kes':
      if (await onayla('Eşitleme kapatılsın mı?', 'Bu cihazdaki veriler yerinde kalır. Tekrar bağlanmak için bağlantı kodu gerekir.', { evet: 'Bağlantıyı kes', tehlike: true })) {
        veri.senkron = { kod: '', imlec: 0, imzalar: {}, sonBasari: 0, tablo: '' }; senkronDurum.hata = ''; kaydetSessiz(); ciz(); senkronGoster();
      }
      break;
  }
});
function acmaMenusu(g, konum) {
  const secs = tarayiciSecenekleri();
  const mevcut = grupTarayicisi(g);
  const altSayi = altLinkler(g).length;
  menuAc(konum, [
    { baslik: 'Bu grup hangi tarayıcıda açılsın?' },
    ...secs.map((s) => ({ ikon: s.anahtar === mevcut ? '✓' : '', yazi: s.ad, tik: () => { g.tarayici = s.anahtar; kaydet(); cizAna(); toast(`"${g.ad}" artık ${s.kisa} ile açılacak.`); } })),
    { ayirici: true },
    { ikon: '▶', yazi: 'Sadece bu gruptakileri aç', ek: g.linkler.length + ' sekme', pasif: !g.linkler.length, tik: () => linkleriAc(g.linkler, mevcut, veri.ayarlar.yeniPencere, g) },
    { ikon: '⏩', yazi: 'Alt gruplarla birlikte aç', ek: altSayi + ' sekme', pasif: !g.gruplar.length || !altSayi, tik: () => linkleriAc(altLinkler(g), mevcut, veri.ayarlar.yeniPencere, g) },
    { ikon: '⏰', yazi: 'Sadece "Sonra yapılacak" olanları aç', pasif: !g.linkler.some((l) => l.durum === 'sonra'), tik: () => linkleriAc(g.linkler.filter((l) => l.durum === 'sonra'), mevcut, veri.ayarlar.yeniPencere, g) },
    { ikon: '🪟', yazi: veri.ayarlar.yeniPencere ? 'Mevcut pencerede aç' : 'Yeni pencerede aç', pasif: !g.linkler.length, tik: () => linkleriAc(g.linkler, mevcut, !veri.ayarlar.yeniPencere, g) },
  ]);
}
ana.addEventListener('contextmenu', (e) => {
  const linkEl = e.target.closest('[data-link]');
  if (linkEl && !e.target.closest('input, textarea')) { e.preventDefault(); const x = linkBul(linkEl.dataset.link); if (x) linkMenusu(x.l, x.g, e); return; }
  const kart = e.target.closest('[data-kart]');
  if (kart) { e.preventDefault(); grupMenusu(grupBul(kart.dataset.kart).g, e); }
});

// Yazı alanları: anında kaydet (yeniden çizmeden)
let notZaman = null;
function notKaydedildi() {
  const d = $('#notDurum'); if (!d) return;
  d.textContent = 'Kaydediliyor…';
  clearTimeout(notZaman); notZaman = setTimeout(() => { if ($('#notDurum')) $('#notDurum').textContent = '✓ Kaydedildi'; }, 600);
}
ana.addEventListener('input', (e) => {
  const t = e.target;
  const linkEl = t.closest('[data-link]');
  if (!linkEl || !t.dataset.alan) return;
  const x = linkBul(linkEl.dataset.link); if (!x) return;
  if (t.dataset.alan === 'baslik') { x.l.baslik = t.value; kaydet(); }
});
ana.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.ayar) {
    veri.ayarlar[t.dataset.ayar] = t.checked; kaydet();
    api.kaydet(JSON.stringify(veri)).then(() => api.ayarlarDegisti());
    if (t.dataset.ayar === 'tepside') cizAna();
    return;
  }
  if (t.dataset.ayarSec) {
    veri.ayarlar[t.dataset.ayarSec] = t.value; kaydet();
    if (t.dataset.ayarSec === 'tema') temaUygula();
    return;
  }
  const linkEl = t.closest('[data-link]');
  if (!linkEl || !t.dataset.alan) return;
  const x = linkBul(linkEl.dataset.link); if (!x) return;
  if (t.dataset.alan === 'url') {
    const { urller } = linkleriCikar(t.value);
    if (urller[0]) { x.l.url = urller[0]; kaydet(); cizAna(); } else { toast('Geçerli bir adres değil.'); t.value = x.l.url; }
  } else if (t.dataset.alan === 'hatirlat') {
    const d = new Date(t.value);
    x.l.hatirlat = t.value && !isNaN(d) ? d.toISOString() : ''; x.l.hatirlatildi = false; kaydet(); ciz();
  } else if (t.dataset.alan === 'baslik') {
    cizYan();
    // Başlık/not satırını güncelle (detay açık kalır)
    const a = $(`[data-link="${x.l.id}"] .link-baslik a`); if (a) a.textContent = x.l.baslik || alanAdi(x.l.url);
  }
});
ana.addEventListener('keydown', (e) => {
  if (e.target.id === 'ekleInput' && e.key === 'Enter') {
    e.preventDefault();
    const g = grupBul(gorunum.id);
    if (g && e.target.value.trim() && linkEkle(g.g, e.target.value)) { const yeni = $('#ekleInput'); yeni.value = ''; yeni.focus(); }
  }
});
// Birden fazla satırlık link yapıştırınca satırlar kaybolmasın
ana.addEventListener('paste', (e) => {
  if (e.target.id !== 'ekleInput') return;
  const metin = e.clipboardData.getData('text');
  const { urller } = linkleriCikar(metin);
  if (urller.length > 1) {
    e.preventDefault();
    const g = grupBul(gorunum.id);
    if (g) linkEkle(g.g, metin);
  }
});
// Sayfanın herhangi bir yerinde Ctrl+V: grup açıksa linkleri o gruba ekle
document.addEventListener('paste', (e) => {
  const t = e.target;
  if (t.closest && t.closest('input, textarea, [contenteditable]')) return;
  if (modalCoz) return;
  const metin = e.clipboardData.getData('text');
  if (!metin.trim()) return;
  if (gorunum.tur !== 'grup') { if (linkleriCikar(metin).urller.length) toast('Link eklemek için önce soldan bir grup seç.'); return; }
  e.preventDefault();
  linkEkle(grupBul(gorunum.id).g, metin);
});

// Klavye kısayolları
document.addEventListener('keydown', (e) => {
  if (modalCoz) return;
  if (e.ctrlKey && (e.key === 'f' || e.key === 'F')) { e.preventDefault(); $('#ara').focus(); $('#ara').select(); }
  else if (e.ctrlKey && (e.key === 'l' || e.key === 'L')) { const i = $('#ekleInput'); if (i) { e.preventDefault(); i.focus(); } }
  else if (e.ctrlKey && (e.key === 'n' || e.key === 'N')) { e.preventDefault(); grupOlustur(gorunum.tur === 'grup' ? grupBul(gorunum.id).g : null); }
  else if (e.ctrlKey && (e.key === 'z' || e.key === 'Z') && !e.target.closest('input, textarea') && geriAlKopya) { e.preventDefault(); geriAl(); }
  else if (e.key === 'Escape') {
    if (!menuEl.hidden) { menuKapat(); return; }
    if (e.target.closest && e.target.closest('input, textarea')) { e.target.blur(); return; }
    if (acikLink) { acikLink = null; cizAna(); return; }
    if (secili.size) { secili.clear(); cizAna(); }
  }
  else if (e.key === 'Delete' && secili.size && !e.target.closest('input, textarea')) linkSil([...secili]);
});

// ---------------------------------------------------------------- sürükle-bırak
let surukle = null;   // { tur: 'link'|'grup', ids }
document.addEventListener('dragstart', (e) => {
  const ls = e.target.closest && e.target.closest('.link-satir');
  if (ls) {
    const id = ls.parentElement.dataset.link;
    const ids = secili.has(id) ? [...secili] : [id];
    surukle = { tur: 'link', ids };
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', ids.map((i) => (linkBul(i) || { l: {} }).l.url).join('\n'));
    return;
  }
  const gs = e.target.closest && e.target.closest('[data-grup-satir]');
  if (gs) {
    surukle = { tur: 'grup', id: gs.dataset.grupSatir };
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', grupBul(surukle.id).g.ad);
  }
});
function birakTemizle() { $$('.birak-icine, .birak-ust, .birak-alt').forEach((x) => x.classList.remove('birak-icine', 'birak-ust', 'birak-alt')); }
document.addEventListener('dragend', () => { surukle = null; birakTemizle(); });
// Tarayıcıdan (adres çubuğu, sayfadaki bir link) sürüklenip bırakılan adresler
function distanGelenMi(e) {
  const t = [...(e.dataTransfer && e.dataTransfer.types || [])];
  return !surukle && (t.includes('text/uri-list') || t.includes('text/plain'));
}
function distanLinkler(e) {
  const u = (e.dataTransfer.getData('text/uri-list') || '').split(/\r?\n/).filter((x) => x && !x.startsWith('#')).join('\n');
  return u || e.dataTransfer.getData('text/plain') || '';
}
function birakHedefi(e) {
  if (distanGelenMi(e)) {
    const gs = e.target.closest('[data-grup-satir]');
    const kart = e.target.closest('[data-kart]');
    const id = gs ? gs.dataset.grupSatir : kart ? kart.dataset.kart : (gorunum.tur === 'grup' && e.target.closest('#ana') ? gorunum.id : null);
    if (!id || !grupBul(id)) return null;
    const el = gs || kart || e.target.closest('.liste') || $('#ana .ekle-kutu') || $('#ana');
    return { el, sinif: 'birak-icine', tik: (ev) => linkEkle(grupBul(id).g, distanLinkler(ev)) };
  }
  if (!surukle) return null;
  const gs = e.target.closest('[data-grup-satir]');
  if (gs) {
    const id = gs.dataset.grupSatir;
    if (surukle.tur === 'link') return { el: gs, sinif: 'birak-icine', tik: () => birakLink(id) };
    const kaynak = grupBul(surukle.id);
    if (!kaynak || icindeMi(kaynak.g, id)) return null;
    const r = gs.getBoundingClientRect();
    const oran = (e.clientY - r.top) / r.height;
    const konum = oran < 0.28 ? 'once' : oran > 0.72 ? 'sonra' : 'icine';
    return { el: gs, sinif: konum === 'once' ? 'birak-ust' : konum === 'sonra' ? 'birak-alt' : 'birak-icine', tik: () => { grupTasi(surukle.id, id, konum); toast('Grup taşındı.', { eylem: { yazi: 'Geri al', tik: geriAl } }); } };
  }
  const kart = e.target.closest('[data-kart]');
  if (kart && surukle.tur === 'link') return { el: kart, sinif: 'birak-icine', tik: () => birakLink(kart.dataset.kart) };
  if (kart && surukle.tur === 'grup' && !icindeMi(grupBul(surukle.id).g, kart.dataset.kart))
    return { el: kart, sinif: 'birak-icine', tik: () => { grupTasi(surukle.id, kart.dataset.kart, 'icine'); toast('Grup taşındı.', { eylem: { yazi: 'Geri al', tik: geriAl } }); } };
  const ls = e.target.closest('.link-satir');
  if (ls && surukle.tur === 'link' && gorunum.tur === 'grup') {
    const onceId = ls.parentElement.dataset.link;
    if (surukle.ids.includes(onceId)) return null;
    return { el: ls, sinif: 'birak-ust', tik: () => linkTasi(surukle.ids, gorunum.id, onceId) };
  }
  const yb = e.target.closest('.yan-baslik');
  if (yb && surukle.tur === 'grup') return { el: yb, sinif: 'birak-icine', tik: () => grupTasi(surukle.id, '__kok') };
  return null;
}
function birakLink(hedefId) {
  const n = linkTasi(surukle.ids, hedefId);
  if (n) { secili.clear(); cizAna(); toast(`${n === 1 ? 'Link' : n + ' link'} "${grupBul(hedefId).g.ad}" grubuna taşındı.`, { eylem: { yazi: 'Geri al', tik: geriAl } }); }
}
document.addEventListener('dragover', (e) => {
  const h = birakHedefi(e);
  birakTemizle();
  if (h) { e.preventDefault(); e.dataTransfer.dropEffect = surukle ? 'move' : 'copy'; h.el.classList.add(h.sinif); }
  else if (!surukle) { e.preventDefault(); e.dataTransfer.dropEffect = 'none'; }
});
document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) birakTemizle(); });
document.addEventListener('drop', (e) => {
  const h = birakHedefi(e);
  birakTemizle();
  e.preventDefault();   // dosya/link bırakılınca pencere o adrese gitmesin
  if (h) h.tik(e);
  else if (!surukle && distanLinkler(e).trim()) toast('Linki bırakmak için soldaki bir grubun üzerine ya da açık bir grubun sayfasına bırak.');
  surukle = null;
});

// ---------------------------------------------------------------- hatırlatmalar
function hatirlatmaKontrol() {
  const simdi = Date.now();
  let degisti = false;
  for (const { l, g } of tumLinkler()) {
    if (l.hatirlat && !l.hatirlatildi && new Date(l.hatirlat).getTime() <= simdi) {
      l.hatirlatildi = true; degisti = true;
      api.bildirim('🔔 ' + (l.baslik || alanAdi(l.url)), (notOn(l.not) ? notOn(l.not) + '\n' : '') + 'Grup: ' + yolMetni(g), l.id);
    }
  }
  if (degisti) { kaydet(); cizYan(); }
}
setInterval(hatirlatmaKontrol, 30000);
setTimeout(hatirlatmaKontrol, 3000);
api.onGit((id) => {
  const x = linkBul(id); if (!x) return;
  git({ tur: 'grup', id: x.g.id });
  acikLink = id; cizAna();
  const e = $(`[data-link="${id}"]`); if (e) e.scrollIntoView({ block: 'center' });
});

// ==================================================================== başlangıç
if (TELEFON) $('#ara').placeholder = 'Ara…';
temaUygula();
ciz();
senkronGoster();
api.tarayicilar(false).then((l) => { tarayiciListesi = l || []; ciz(); });
// Açılışta tam eşitleme, sonra her 45 saniyede bir (yalnızca pencere/uygulama görünürken) ve her değişiklikten sonra
setTimeout(() => senkronEt(true), 1200);
setInterval(() => { if (!document.hidden) senkronEt(); }, 45000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) senkronEt(); });
window.addEventListener('focus', () => { if (veri.senkron.sonBasari && Date.now() - veri.senkron.sonBasari > 15000) senkronEt(); });
hatirlatmalariBildir();
