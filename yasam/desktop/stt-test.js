// CI denemesi: node stt-test.js ses.raw  (16 kHz, tek kanal, 16-bit PCM)
'use strict';
const fs = require('fs');
const { yukle, coz } = require('./stt.js');

(async () => {
  const t0 = Date.now();
  await yukle((m) => { if (/%(0|25|50|75|100)$/.test(m)) console.log(m); });
  console.log('model hazır:', ((Date.now() - t0) / 1000).toFixed(1), 'sn');
  let ham = fs.readFileSync(process.argv[2]);
  if (ham.slice(0, 4).toString() === 'RIFF') {          // .wav: "data" bölümünü bul
    let i = 12;
    while (i < ham.length - 8 && ham.slice(i, i + 4).toString() !== 'data') i += 8 + ham.readUInt32LE(i + 4);
    ham = ham.slice(i + 8, i + 8 + ham.readUInt32LE(i + 4));
  }
  const ses = new Float32Array(ham.length / 2);
  for (let i = 0; i < ses.length; i++) ses[i] = ham.readInt16LE(i * 2) / 32768;
  console.log('ses süresi:', (ses.length / 16000).toFixed(1), 'sn');
  const t1 = Date.now();
  const metin = await coz(ses);
  console.log('çözme süresi:', ((Date.now() - t1) / 1000).toFixed(1), 'sn');
  console.log('METİN:', metin);
  if (!metin) { console.error('Boş sonuç'); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
