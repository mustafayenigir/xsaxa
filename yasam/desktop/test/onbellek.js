// Ses modeli ikinci açılışta yeniden iniyor mu? (iner ise başarısız)
'use strict';
const { yukle } = require('../stt.js');
let indi = false;
const t = Date.now();
yukle((m) => { indi = true; }).then(() => {
  console.log('ikinci yükleme', ((Date.now() - t) / 1000).toFixed(1), 'sn ·', indi ? 'MODEL YENİDEN İNDİ' : 'önbellekten açıldı, indirme yok');
  process.exit(indi ? 1 : 0);
}).catch((e) => { console.error(e); process.exit(1); });
