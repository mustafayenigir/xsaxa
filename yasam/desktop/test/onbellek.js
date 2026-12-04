// Ses modeli ikinci açılışta yeniden iniyor mu? (iner ise başarısız)
'use strict';
const { yukle, modelKayitli } = require('../stt.js');
if (!modelKayitli()) { console.error('Model kayıtlı görünmüyor'); process.exit(1); }
const mesajlar = new Set();
const t = Date.now();
yukle((m) => { mesajlar.add(m.replace(/%\d+$/, '')); }).then(() => {
  const indi = [...mesajlar].some((m) => /indiriliyor/.test(m));
  console.log('ikinci yükleme', ((Date.now() - t) / 1000).toFixed(1), 'sn ·', [...mesajlar].join(' | '));
  console.log(indi ? 'HATA: yeniden indiriliyor gibi görünüyor' : 'TAMAM: model diskten açıldı, indirme yok');
  process.exit(indi ? 1 : 0);
}).catch((e) => { console.error(e); process.exit(1); });
