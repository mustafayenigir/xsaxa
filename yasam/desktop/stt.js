// Konuşmayı yazıya çevirir (OpenAI Whisper "small", Türkçe). Bilgisayarda çalışır; ses internete gitmez.
// Model ilk kullanımda bir kez indirilir (~250 MB) ve bilgisayarda saklanır.
// Electron'da ayrı süreç (utilityProcess) olarak çalışır; arayüz donmaz.
'use strict';
const path = require('path');

const MODEL = process.env.YASAM_MODEL || 'Xenova/whisper-small';
let asr = null;
let yukleniyor = null;

function gonder(m) {
  if (process.parentPort) process.parentPort.postMessage(m);
  else if (process.send) process.send(m);
}

async function yukle(ilerleme) {
  if (asr) return asr;
  if (!yukleniyor) {
    yukleniyor = (async () => {
      const { pipeline, env } = await import('@huggingface/transformers');
      env.cacheDir = process.env.YASAM_MODEL_DIR || path.join(__dirname, '.ses-modeli');
      env.allowLocalModels = false;
      let son = -1;
      asr = await pipeline('automatic-speech-recognition', MODEL, {
        dtype: 'q8',
        device: 'cpu',
        progress_callback: (p) => {
          if (!p || p.status !== 'progress_total' || !p.total) return;
          const y = Math.floor(p.progress || 0);
          if (y === son) return;
          son = y;
          const mb = Math.round(p.total / 1048576);
          (ilerleme || ((m) => gonder({ tur: 'ilerleme', metin: m })))(`Ses tanıma modeli indiriliyor (yalnızca ilk seferde, ~${mb} MB): %${y}`);
        },
      });
      return asr;
    })();
  }
  try {
    return await yukleniyor;
  } catch (e) {
    yukleniyor = null;
    throw e;
  }
}

async function coz(ses) {
  const a = await yukle();
  const sonuc = await a(ses, { language: 'turkish', task: 'transcribe' });
  return String((sonuc && sonuc.text) || '').trim();
}

function dinle(f) {
  if (process.parentPort) process.parentPort.on('message', (e) => f(e.data));
  else process.on('message', f);
}

if (process.parentPort || process.send) {
  dinle(async (m) => {
    if (!m) return;
    try {
      if (m.tur === 'yukle') {
        await yukle();
        gonder({ id: m.id, ok: true });
      } else if (m.tur === 'coz') {
        const ses = m.ses instanceof Float32Array ? m.ses : Float32Array.from(Object.values(m.ses || {}));
        gonder({ id: m.id, ok: true, metin: await coz(ses) });
      }
    } catch (e) {
      gonder({ id: m.id, ok: false, mesaj: 'Ses tanıma hatası: ' + String((e && e.message) || e).slice(0, 200) });
    }
  });
}

module.exports = { yukle, coz };
