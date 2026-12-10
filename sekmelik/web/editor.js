// Biçimli not editörü (Word benzeri): kalın, italik, altı çizili, üstü çizili, vurgu, yazı rengi,
// başlık, madde/numaralı liste, yapılacaklar listesi, alıntı, bağlantı, biçimi temizle.
// Notlar HTML olarak saklanır; ekrana basılmadan önce her zaman temizlenir (yalnızca izinli etiketler).
'use strict';
(function () {
  const VURGULAR = [
    { ad: 'Sarı', k: '#fff176' }, { ad: 'Yeşil', k: '#b9f6ca' }, { ad: 'Mavi', k: '#b3e5fc' },
    { ad: 'Pembe', k: '#f8bbd0' }, { ad: 'Turuncu', k: '#ffcc80' },
  ];
  const RENKLER = [
    { ad: 'Kırmızı', k: '#d32f2f' }, { ad: 'Mavi', k: '#1565c0' }, { ad: 'Yeşil', k: '#2e7d32' },
    { ad: 'Turuncu', k: '#ef6c00' }, { ad: 'Mor', k: '#6a1b9a' }, { ad: 'Gri', k: '#757575' },
  ];

  // ------------------------------------------------------------ temizleyici
  const IZINLI = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'DEL', 'MARK', 'SPAN', 'FONT', 'P', 'DIV', 'BR', 'H1', 'H2', 'H3', 'H4',
    'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A', 'HR', 'CODE', 'PRE', 'SUB', 'SUP']);
  const ATILACAK = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'SVG', 'MATH', 'NOSCRIPT', 'LINK', 'META', 'TITLE', 'HEAD', 'FORM', 'INPUT', 'BUTTON', 'SELECT', 'TEXTAREA', 'IMG', 'VIDEO', 'AUDIO']);
  const RENK_DEGER = /^(#[0-9a-f]{3,8}|rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(,\s*[\d.]+\s*)?\)|[a-z]{3,20})$/i;

  function guvenliStil(stil) {
    const izin = [];
    String(stil || '').split(';').forEach((p) => {
      const i = p.indexOf(':');
      if (i < 0) return;
      const ad = p.slice(0, i).trim().toLowerCase(), v = p.slice(i + 1).trim();
      if ((ad === 'color' || ad === 'background-color') && RENK_DEGER.test(v) && v.toLowerCase() !== 'transparent' && !/^rgba\(.*,\s*0\s*\)$/i.test(v)) izin.push(`${ad}: ${v}`);
      if (ad === 'font-weight' && /^(bold|[6-9]00)$/.test(v)) izin.push('font-weight: bold');
      if (ad === 'font-style' && v === 'italic') izin.push('font-style: italic');
      if (ad === 'text-decoration' || ad === 'text-decoration-line') { if (/underline/.test(v)) izin.push('text-decoration: underline'); else if (/line-through/.test(v)) izin.push('text-decoration: line-through'); }
    });
    return izin.join('; ');
  }

  function temizleDugum(d) {
    Array.from(d.childNodes).forEach((c) => {
      if (c.nodeType === 3) return;
      if (c.nodeType !== 1) { c.remove(); return; }
      const ad = c.tagName.toUpperCase();
      if (ATILACAK.has(ad)) { c.remove(); return; }
      temizleDugum(c);
      if (!IZINLI.has(ad)) { c.replaceWith(...Array.from(c.childNodes)); return; }
      // FONT color → span style
      let yeni = c;
      if (ad === 'FONT') {
        yeni = c.ownerDocument.createElement('span');
        const renk = c.getAttribute('color');
        if (renk && RENK_DEGER.test(renk)) yeni.setAttribute('style', 'color: ' + renk);
        yeni.append(...Array.from(c.childNodes));
        c.replaceWith(yeni);
      }
      const href = ad === 'A' ? (yeni.getAttribute('href') || '').trim() : '';
      const stil = guvenliStil(yeni.getAttribute('style'));
      const sinif = (yeni.getAttribute('class') || '').split(/\s+/).filter((x) => x === 'yapilacak' || x === 'tamam').join(' ');
      Array.from(yeni.attributes).forEach((a) => yeni.removeAttribute(a.name));
      if (stil) yeni.setAttribute('style', stil);
      if (sinif) yeni.setAttribute('class', sinif);
      if (ad === 'A') {
        if (/^(https?:|mailto:)/i.test(href)) { yeni.setAttribute('href', href); yeni.setAttribute('title', href + '  (açmak için Ctrl + tıkla)'); }
        else yeni.replaceWith(...Array.from(yeni.childNodes));
      }
      if (ad === 'SPAN' && !stil && !sinif && yeni.parentNode) yeni.replaceWith(...Array.from(yeni.childNodes));
    });
  }

  function temizle(html) {
    const s = String(html || '');
    if (!s.trim()) return '';
    const doc = new DOMParser().parseFromString('<!doctype html><body>' + s + '</body>', 'text/html');
    temizleDugum(doc.body);
    let sonuc = doc.body.innerHTML.trim();
    if (/^(<br\s*\/?>|<div><br><\/div>|<p><br><\/p>|\s|&nbsp;)*$/i.test(sonuc)) sonuc = '';
    return sonuc;
  }

  function duzMetin(html) {
    const s = String(html || '');
    if (!s) return '';
    if (s.indexOf('<') < 0 && s.indexOf('&') < 0) return s;
    return s
      .replace(/<\s*br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|h[1-6]|li|blockquote|pre)\s*>/gi, '\n')
      .replace(/<(p|div|h[1-6]|ul|ol|blockquote|pre)(\s[^>]*)?>/gi, '\n')
      .replace(/<hr[^>]*>/gi, '\n―――\n')
      .replace(/<li[^>]*>/gi, '• ')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
      .replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim();
  }

  function metindenHtml(t) {
    const s = String(t || '').replace(/\r\n?/g, '\n').trim();
    if (!s) return '';
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
  }

  // ------------------------------------------------------------ editör
  const ARACLAR = [
    { k: 'bold', i: '<b>K</b>', t: 'Kalın (Ctrl+B)' },
    { k: 'italic', i: '<i>İ</i>', t: 'İtalik (Ctrl+I)' },
    { k: 'underline', i: '<u>A</u>', t: 'Altı çizili (Ctrl+U)' },
    { k: 'strikeThrough', i: '<s>Ü</s>', t: 'Üstü çizili' },
    { ayirici: true },
    { k: 'vurgu', i: '<span class="vurgu-ikon">🖍</span>', t: 'Vurgula (fosforlu kalem)', menu: true },
    { k: 'renk', i: '<span class="renk-ikon">A</span>', t: 'Yazı rengi', menu: true },
    { ayirici: true },
    { k: 'h2', i: 'B1', t: 'Büyük başlık' },
    { k: 'h3', i: 'B2', t: 'Küçük başlık' },
    { k: 'p', i: '¶', t: 'Normal yazı' },
    { ayirici: true },
    { k: 'insertUnorderedList', i: '•≡', t: 'Madde işaretli liste' },
    { k: 'insertOrderedList', i: '1≡', t: 'Numaralı liste' },
    { k: 'yapilacak', i: '☑', t: 'Yapılacaklar listesi (işaretlenebilir)' },
    { k: 'blockquote', i: '❝', t: 'Alıntı' },
    { k: 'link', i: '🔗', t: 'Bağlantı ekle' },
    { k: 'insertHorizontalRule', i: '―', t: 'Ayırıcı çizgi' },
    { ayirici: true },
    { k: 'removeFormat', i: '⌫', t: 'Biçimi temizle' },
    { k: 'undo', i: '↶', t: 'Geri al (Ctrl+Z)' },
    { k: 'redo', i: '↷', t: 'Yinele (Ctrl+Y)' },
  ];

  let acikPalet = null;
  function paletKapat() { if (acikPalet) { acikPalet.remove(); acikPalet = null; } }
  document.addEventListener('mousedown', (e) => { if (acikPalet && !acikPalet.contains(e.target) && !e.target.closest('[data-k="vurgu"],[data-k="renk"]')) paletKapat(); });

  /**
   * kap: editörün yerleşeceği eleman. secenek: { html, yerTutucu, buyuk, degisince(html), linkSor(): Promise<url>, harici(url) }
   */
  function olustur(kap, secenek) {
    const s = secenek || {};
    kap.classList.add('editor');
    if (s.buyuk) kap.classList.add('buyuk');
    kap.innerHTML = `<div class="arac" role="toolbar">${ARACLAR.map((a) => a.ayirici ? '<span class="arac-ayir"></span>'
      : `<button type="button" tabindex="-1" data-k="${a.k}" title="${a.t}">${a.i}</button>`).join('')}</div>
      <div class="zengin-alan" contenteditable="true" spellcheck="true"></div>`;
    const alan = kap.querySelector('.zengin-alan');
    alan.innerHTML = temizle(s.html);
    alan.dataset.yer = s.yerTutucu || '';
    const bosMu = () => !alan.textContent.trim() && !alan.querySelector('li, hr');
    const yerTutucuGuncelle = () => alan.classList.toggle('bos', bosMu());
    yerTutucuGuncelle();

    let zaman = null;
    const bildir = () => {
      yerTutucuGuncelle();
      clearTimeout(zaman);
      zaman = setTimeout(() => { zaman = null; if (s.degisince) s.degisince(temizle(alan.innerHTML)); }, 350);
    };
    // Sayfa kapanırken/başka yere geçerken bekleyen değişiklik kaybolmasın
    kap.__hemenKaydet = () => { if (zaman) { clearTimeout(zaman); zaman = null; if (s.degisince) s.degisince(temizle(alan.innerHTML)); } };
    alan.addEventListener('input', bildir);
    alan.addEventListener('blur', () => kap.__hemenKaydet());

    const komut = (k, deger) => {
      alan.focus();
      try { document.execCommand('styleWithCSS', false, k === 'hiliteColor' || k === 'foreColor'); } catch (_) {}
      document.execCommand(k, false, deger);
      bildir();
    };

    const palet = (dugme, liste, kaldirYazi, uygula) => {
      paletKapat();
      const p = document.createElement('div');
      p.className = 'editor-palet';
      p.innerHTML = liste.map((x) => `<button type="button" data-r="${x.k}" title="${x.ad}" style="background:${x.k}"></button>`).join('')
        + `<button type="button" data-r="" class="kaldir" title="${kaldirYazi}">✕</button>`;
      document.body.appendChild(p);
      const r = dugme.getBoundingClientRect();
      p.style.left = Math.min(r.left, innerWidth - p.offsetWidth - 8) + 'px';
      p.style.top = (r.bottom + 4) + 'px';
      p.addEventListener('mousedown', (e) => e.preventDefault());
      p.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; paletKapat(); uygula(b.dataset.r); });
      acikPalet = p;
    };

    const arac = kap.querySelector('.arac');
    arac.addEventListener('mousedown', (e) => e.preventDefault());   // seçim kaybolmasın
    arac.addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-k]');
      if (!b) return;
      const k = b.dataset.k;
      if (k === 'vurgu') return palet(b, VURGULAR, 'Vurguyu kaldır', (r) => komut('hiliteColor', r || 'transparent'));
      if (k === 'renk') return palet(b, RENKLER, 'Varsayılan renk', (r) => komut('foreColor', r || 'inherit'));
      if (k === 'h2' || k === 'h3' || k === 'p' || k === 'blockquote') {
        const mevcut = document.queryCommandValue('formatBlock').toLowerCase();
        return komut('formatBlock', mevcut === k ? '<p>' : '<' + k + '>');
      }
      if (k === 'yapilacak') {
        komut('insertUnorderedList');
        const sec = getSelection();
        let d = sec.anchorNode; while (d && d !== alan && d.nodeName !== 'UL') d = d.parentNode;
        if (d && d.nodeName === 'UL') d.classList.toggle('yapilacak');
        bildir();
        return;
      }
      if (k === 'link') {
        const sec = getSelection();
        const aralik = sec.rangeCount ? sec.getRangeAt(0).cloneRange() : null;
        const url = s.linkSor ? await s.linkSor() : null;
        if (!url) return;
        alan.focus();
        if (aralik) { sec.removeAllRanges(); sec.addRange(aralik); }
        if (aralik && !aralik.collapsed) komut('createLink', url);
        else komut('insertHTML', `<a href="${url.replace(/"/g, '&quot;')}">${url.replace(/</g, '&lt;')}</a>&nbsp;`);
        return;
      }
      if (k === 'removeFormat') { komut('removeFormat'); komut('unlink'); return; }
      komut(k);
    });

    // Yapılacaklar listesi: maddenin solundaki kutuya tıklayınca işaretle
    alan.addEventListener('click', (e) => {
      const li = e.target.closest('ul.yapilacak > li');
      if (li && e.clientX - li.getBoundingClientRect().left < 24) { li.classList.toggle('tamam'); bildir(); return; }
      const a = e.target.closest('a[href]');
      if (a && (e.ctrlKey || e.metaKey) && s.harici) { e.preventDefault(); s.harici(a.getAttribute('href')); }
    });
    // Yapıştırılan içerik temizlenerek eklenir (Word / web sayfası biçimi bozulmadan, tehlikeli kod olmadan)
    alan.addEventListener('paste', (e) => {
      const html = e.clipboardData.getData('text/html');
      const metin = e.clipboardData.getData('text/plain');
      e.preventDefault();
      if (html) document.execCommand('insertHTML', false, temizle(html.replace(/<!--[\s\S]*?-->/g, '')));
      else document.execCommand('insertHTML', false, metindenHtml(metin));
      bildir();
    });
    alan.addEventListener('keydown', (e) => {
      // Sekme (Tab) liste girintisi
      if (e.key === 'Tab' && document.queryCommandState('insertUnorderedList') + document.queryCommandState('insertOrderedList')) {
        e.preventDefault(); komut(e.shiftKey ? 'outdent' : 'indent');
      }
      if (e.ctrlKey && e.shiftKey && (e.key === 'H' || e.key === 'h')) { e.preventDefault(); komut('hiliteColor', VURGULAR[0].k); }
    });
    return alan;
  }

  window.Editor = { olustur, temizle, duzMetin, metindenHtml };
})();
