/*
 * Derleme: ayet-ezber/kaynak/ içindeki parçaları birleştirip iki dosya üretir:
 *   ayet-ezber/blogger-tema.xml  → Blogger'a yüklenecek tema
 *   ayet-ezber/onizleme.html     → Google'a bağlanmadan tarayıcıda denenebilen demo
 * Çalıştırma:  node ayet-ezber/araclar/derle.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

const KOK = path.join(__dirname, '..');
const oku = (...p) => fs.readFileSync(path.join(KOK, ...p), 'utf8');

// Kullanıcının Google Apps Script adresi (Blogger temasında AYARLAR içine yazılır)
const API_URL = 'https://script.google.com/macros/s/AKfycbwVilJd-KoDPKr81EFImU9E6wRpc6aa25eMB-u9OHbDBTMSfMM7jxR90MjLYJ3KrKbI1A/exec';

const parca = {
  TEMA: oku('kaynak', 'tema-baslat.js').trim(),
  CSS: oku('kaynak', 'stil.css').trim(),
  JS: oku('kaynak', 'uygulama.js').trim(),
  SAHTE_GAS: oku('araclar', 'sahte-gas.js').trim(),
  CODE_GS: oku('apps_script', 'Code.gs').trim(),
  DEMO: oku('kaynak', 'demo.js').trim(),
  API_URL
};

// XML'in CDATA bölümünü erken kapatacak ya da <script>/<style>'ı bozacak dizileri engelle
for (const [ad, icerik] of Object.entries(parca)) {
  if (icerik.includes(']]>')) throw new Error(ad + ' içinde "]]>" var; Blogger teması bozulur.');
  if (/<\/(script|style)/i.test(icerik)) throw new Error(ad + ' içinde </script> ya da </style> var.');
}

function doldur(sablon, adlar) {
  return adlar.reduce((s, ad) => {
    const yer = '/*@@' + ad + '@@*/';
    if (!s.includes(yer)) throw new Error('Şablonda yer tutucu yok: ' + yer);
    return s.split(yer).join(parca[ad]);
  }, sablon);
}

const tema = doldur(oku('kaynak', 'sablon.xml'), ['TEMA', 'CSS', 'API_URL', 'JS']);
const onizleme = doldur(oku('kaynak', 'onizleme-sablon.html'), ['TEMA', 'CSS', 'SAHTE_GAS', 'CODE_GS', 'DEMO', 'JS']);

fs.writeFileSync(path.join(KOK, 'blogger-tema.xml'), tema);
fs.writeFileSync(path.join(KOK, 'onizleme.html'), onizleme);
console.log('blogger-tema.xml  ' + Math.round(tema.length / 1024) + ' KB');
console.log('onizleme.html     ' + Math.round(onizleme.length / 1024) + ' KB');
