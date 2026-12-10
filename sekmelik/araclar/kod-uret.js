// Derlemede çalışır: Apps Script kodunu arayüze gömer (Ayarlar › Kurulum rehberi › "Kodu kopyala").
// Kullanım: node sekmelik/araclar/kod-uret.js [hedef-klasör]   (varsayılan: sekmelik/web)
'use strict';
const fs = require('fs');
const path = require('path');
const kok = path.join(__dirname, '..');
const hedef = path.resolve(process.argv[2] || path.join(kok, 'web'));
const kod = fs.readFileSync(path.join(kok, 'apps_script', 'Code.gs'), 'utf8');
const dal = process.env.GITHUB_REF_NAME || 'main';
const icerik = '// Otomatik üretildi (sekmelik/araclar/kod-uret.js). Elle düzenleme.\n'
  + 'window.APPS_SCRIPT_KODU = ' + JSON.stringify(kod).replace(/</g, '\\u003c') + ';\n'
  + 'window.SEKMELIK_DAL = ' + JSON.stringify(dal) + ';\n';
fs.writeFileSync(path.join(hedef, 'appsscript-kodu.js'), icerik);
console.log('appsscript-kodu.js yazıldı →', hedef, '(' + kod.length + ' karakter, dal: ' + dal + ')');
