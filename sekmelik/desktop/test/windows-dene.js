// Windows derlemesinde çalışan kısa deneme: tarayıcılar bulunuyor mu, PowerShell ölçümü gerçekten veri gönderiyor mu?
'use strict';
const { Izleyici, baslangicProgramlari, ozet } = require('../sistem.js');
const tarayicilar = require('../tarayicilar.js');

(async () => {
  const t = await tarayicilar.bul();
  console.log('Bulunan tarayıcılar:', t.map((x) => `${x.ad} (${x.yol})`).join(', ') || 'yok');
  if (process.platform === 'win32' && !t.some((x) => x.id === 'edge' || x.id === 'chrome')) throw new Error('Edge/Chrome bulunamadı');

  const b = await baslangicProgramlari();
  console.log('Başlangıç programları:', b.length);

  console.log('Genel:', JSON.stringify(ozet()));

  const z = new Izleyici(() => {});
  let sayac = 0;
  await new Promise((coz, red) => {
    const zt = setTimeout(() => red(new Error('60 sn içinde ölçüm gelmedi')), 60000);
    z.gonder = (v) => {
      if (v.hata) { clearTimeout(zt); red(new Error(v.hata)); return; }
      sayac++;
      console.log(`Ölçüm ${sayac}: ${v.programlar.length} program, işlemci %${v.islemci}, sıcaklık ${v.isi}`);
      for (const p of v.programlar.slice(0, 5)) console.log(`   ${p.ad} — ${p.aciklama || '-'} · ${p.sayi} parça · %${p.cpu} · ${Math.round(p.bellek / 1048576)} MB`);
      if (!v.programlar.length) { clearTimeout(zt); red(new Error('program listesi boş')); return; }
      if (sayac >= 2) { clearTimeout(zt); coz(); }
    };
    z.baslat();
  });
  z.durdur();
  console.log('Tamam');
  process.exit(0);
})().catch((h) => { console.error('HATA:', h.message); process.exit(1); });
