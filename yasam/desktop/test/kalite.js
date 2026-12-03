// Uygulamanın kullandığı ses modeliyle (stt.js) Türkçe FLEURS kayıtlarında kelime hata oranı
'use strict';
const fs = require('fs');
const path = require('path');
const { yukle, coz } = require('../stt.js');
const klasor = process.argv[2];
const norm = (s) => String(s).toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
function wer(ref, hyp) {
  const r = norm(ref), h = norm(hyp);
  const d = Array.from({ length: r.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= h.length; j++) d[0][j] = j;
  for (let i = 1; i <= r.length; i++) for (let j = 1; j <= h.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (r[i - 1] === h[j - 1] ? 0 : 1));
  return [d[r.length][h.length], r.length];
}
(async () => {
  await yukle((m) => { if (/%(0|50|100)$/.test(m)) console.log(m); });
  const liste = JSON.parse(fs.readFileSync(path.join(klasor, 'liste.json'), 'utf8'));
  let e = 0, n = 0, sure = 0, ses = 0;
  for (const x of liste) {
    const ham = fs.readFileSync(path.join(klasor, x.dosya));
    const a = new Float32Array(ham.length / 2);
    for (let i = 0; i < a.length; i++) a[i] = ham.readInt16LE(i * 2) / 32768;
    const t = Date.now();
    const m = await coz(a);
    sure += Date.now() - t; ses += a.length / 16000;
    const [ee, nn] = wer(x.metin, m); e += ee; n += nn;
    console.log('DOĞRU:', x.metin, '\nMODEL:', m);
  }
  const oran = 100 * e / n;
  console.log(`SONUÇ: kelime hatası %${oran.toFixed(1)} · hız x${(ses / (sure / 1000)).toFixed(2)}`);
  if (oran > 25) { console.error('Kalite beklenenden düşük'); process.exit(1); }
})().catch((err) => { console.error(err); process.exit(1); });
