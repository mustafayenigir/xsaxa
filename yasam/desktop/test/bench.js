// Türkçe yazıya çevirme karşılaştırması: node bench.js <klasör> <model> <dtype-json> <device>
'use strict';
const fs = require('fs');
const path = require('path');
const [, , klasor, model, dtypeJson, device] = process.argv;
function norm(s) {
  return String(s).toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
}
function wer(ref, hyp) {
  const r = norm(ref), h = norm(hyp);
  const d = Array.from({ length: r.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= h.length; j++) d[0][j] = j;
  for (let i = 1; i <= r.length; i++) for (let j = 1; j <= h.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (r[i - 1] === h[j - 1] ? 0 : 1));
  return [d[r.length][h.length], r.length];
}
(async () => {
  const { pipeline, env } = await import('@huggingface/transformers');
  env.cacheDir = path.join(__dirname, '.model');
  const t0 = Date.now();
  const asr = await pipeline('automatic-speech-recognition', model, { dtype: JSON.parse(dtypeJson.replace(/\\"/g, '"')), device: device || 'cpu' });
  console.log(`[${model} ${dtypeJson} ${device}] yükleme ${((Date.now() - t0) / 1000).toFixed(0)} sn`);
  const liste = JSON.parse(fs.readFileSync(path.join(klasor, 'liste.json'), 'utf8'));
  let hata = 0, kelime = 0, sure = 0, ses = 0;
  for (const x of liste) {
    const ham = fs.readFileSync(path.join(klasor, x.dosya));
    const a = new Float32Array(ham.length / 2);
    for (let i = 0; i < a.length; i++) a[i] = ham.readInt16LE(i * 2) / 32768;
    const t = Date.now();
    const out = await asr(a, { language: 'turkish', task: 'transcribe' });
    sure += Date.now() - t; ses += a.length / 16000;
    const [e, n] = wer(x.metin, out.text);
    hata += e; kelime += n;
    console.log(`  ${(a.length / 16000).toFixed(1)}sn ${((Date.now() - t) / 1000).toFixed(1)}sn | DOĞRU: ${x.metin}\n${' '.repeat(16)}| MODEL: ${out.text.trim()}`);
  }
  console.log(`SONUÇ ${model} ${dtypeJson} ${device}: WER %${(100 * hata / kelime).toFixed(1)} · ${ses.toFixed(0)} sn ses ${(sure / 1000).toFixed(0)} sn'de çevrildi (hız x${(ses / (sure / 1000)).toFixed(2)})`);
})().catch((e) => { console.error('HATA', e && e.message || e); process.exit(1); });
