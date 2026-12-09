/* Sayfa çizilmeden önce kayıtlı temayı (gece/gündüz) ve okuma ayarlarını uygular; ekran bir an yanıp sönmez. */
(function () {
  try {
    var d = document.documentElement;
    var t = JSON.parse(localStorage.getItem('ezb_tema') || 'null');
    if (t !== 'koyu' && t !== 'acik') t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'koyu' : 'acik';
    d.setAttribute('data-ezb-tema', t);
    var o = JSON.parse(localStorage.getItem('ezb_okuma') || 'null') || {};
    if (o.yazi === 'nunito' || o.yazi === 'sistem') d.setAttribute('data-ezb-yazi', o.yazi);
    if (o.boyut >= 0 && o.boyut <= 3 && o.boyut !== 1) d.setAttribute('data-ezb-boyut', String(o.boyut));
    if (o.genis) d.setAttribute('data-ezb-aralik', 'genis');
  } catch (e) { /* yoksay */ }
})();
