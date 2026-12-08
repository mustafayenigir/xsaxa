/* Sayfa çizilmeden önce kayıtlı temayı (gece/gündüz) uygular; ekran bir an beyaz yanıp sönmez. */
(function () {
  try {
    var t = JSON.parse(localStorage.getItem('ezb_tema') || 'null');
    if (t !== 'koyu' && t !== 'acik') t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'koyu' : 'acik';
    document.documentElement.setAttribute('data-ezb-tema', t);
  } catch (e) { /* yoksay */ }
})();
