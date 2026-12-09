// Bilgisayar durumu: hangi program ne kadar işlemci/bellek kullanıyor, başlangıç programları, sıcaklık.
// Windows'ta tek bir PowerShell süreci açık kalır ve her 2 sn'de ölçüm gönderir (her seferinde
// yeni süreç başlatmak bilgisayarı yorardı). Yalnızca "Bilgisayar durumu" sayfası açıkken çalışır.
'use strict';
const os = require('os');
const { spawn, execFile } = require('child_process');

// Not: Get-Process hafiftir (WMI performans sayaçları her 2 sn'de sorgulanınca kendisi işlemci yer).
// İşlemci yüzdesi, iki ölçüm arasındaki işlemci süresi farkından hesaplanır.
const PS_IZLE = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
function Yaz($s) { [Console]::Out.WriteLine($s); [Console]::Out.Flush() }
$aciklama = @{}
Get-Process | ForEach-Object { if ($_.Description -and -not $aciklama.ContainsKey($_.ProcessName)) { $aciklama[$_.ProcessName] = [string]$_.Description } }
Yaz ('ACIKLAMA ' + (ConvertTo-Json -InputObject $aciklama -Compress))
$tur = 0
while ($true) {
  $g = @(Get-Process | ForEach-Object { [pscustomobject]@{ a = [string]$_.ProcessName; i = [int]$_.Id; c = [double]$_.CPU; m = [double]$_.WorkingSet64 } })
  Yaz ('GP ' + (ConvertTo-Json -InputObject $g -Compress))
  if ($tur % 15 -eq 0) {
    $s = @(Get-CimInstance -Namespace root/wmi -ClassName MSAcpi_ThermalZoneTemperature | ForEach-Object { [math]::Round($_.CurrentTemperature / 10 - 273.15, 1) })
    Yaz ('ISI ' + (ConvertTo-Json -InputObject $s -Compress))
  }
  $tur++
  Start-Sleep -Seconds 2
}
`;

const PS_BASLANGIC = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$l = @(Get-CimInstance Win32_StartupCommand | ForEach-Object { [pscustomobject]@{ ad = [string]$_.Name; komut = [string]$_.Command; yer = [string]$_.Location } })
[Console]::Out.WriteLine((ConvertTo-Json -InputObject $l -Compress))
`;

// Betik, komut satırına UTF-16LE base64 olarak verilir (stdin ile çok satırlı betik PowerShell 5.1'de sorun çıkarır)
function powershell(betik) {
  const kod = Buffer.from(betik, 'utf16le').toString('base64');
  return spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', kod], { windowsHide: true });
}
// PowerShell 5.1 bazen diziyi {"value":[...],"Count":n} diye yazar
const dizi = (j) => (Array.isArray(j) ? j : j && Array.isArray(j.value) ? j.value : j == null ? [] : [j]);

// Bilinen süreç adlarına anlaşılır Türkçe açıklama
const TANIDIK = {
  chrome: 'Google Chrome', msedge: 'Microsoft Edge', brave: 'Brave', firefox: 'Mozilla Firefox', opera: 'Opera', vivaldi: 'Vivaldi',
  msedgewebview2: 'Edge WebView (başka uygulamaların içindeki web sayfaları)',
  explorer: 'Windows Gezgini (masaüstü ve klasörler)', svchost: 'Windows hizmetleri', dwm: 'Windows pencere çizimi',
  msmpeng: 'Windows Defender virüs taraması', mpdefendercoreservice: 'Windows Defender', searchindexer: 'Windows arama dizini',
  searchhost: 'Windows arama', system: 'Windows çekirdeği', 'memory compression': 'Windows bellek sıkıştırma', registry: 'Windows kayıt defteri',
  onedrive: 'OneDrive eşitleme', teams: 'Microsoft Teams', 'ms-teams': 'Microsoft Teams', discord: 'Discord', spotify: 'Spotify',
  steam: 'Steam', steamwebhelper: 'Steam (web)', code: 'Visual Studio Code', winword: 'Microsoft Word', excel: 'Microsoft Excel',
  powerpnt: 'PowerPoint', outlook: 'Outlook', zoom: 'Zoom', whatsapp: 'WhatsApp', telegram: 'Telegram', sekmelik: 'Sekmelik (bu uygulama)',
  tiworker: 'Windows Update kurulumu', trustedinstaller: 'Windows Update', wuauclt: 'Windows Update', compattelrunner: 'Windows uyumluluk taraması',
  audiodg: 'Windows ses', csrss: 'Windows çekirdek hizmeti', lsass: 'Windows güvenlik', wmiprvse: 'Windows yönetim (WMI)',
  powershell: 'PowerShell', 'node': 'Node.js', antimalware: 'Virüs koruması',
};

const TARAYICI = { chrome: 'Google Chrome', msedge: 'Microsoft Edge', brave: 'Brave', firefox: 'Mozilla Firefox', opera: 'Opera', vivaldi: 'Vivaldi' };

// ---------------------------------------------------------------- genel işlemci yükü (her sistemde, çok hafif)
let oncekiCpu = os.cpus();
function islemciYuzde() {
  const simdi = os.cpus();
  let bos = 0, top = 0;
  simdi.forEach((c, i) => {
    const o = oncekiCpu[i] || c;
    const t = (x) => x.times.user + x.times.nice + x.times.sys + x.times.idle + x.times.irq;
    top += t(c) - t(o);
    bos += c.times.idle - o.times.idle;
  });
  oncekiCpu = simdi;
  return top > 0 ? Math.max(0, Math.min(100, Math.round(100 * (1 - bos / top)))) : 0;
}
function ozet() {
  return { islemci: islemciYuzde(), toplamBellek: os.totalmem(), bosBellek: os.freemem(), acikKalma: os.uptime(), cekirdek: os.cpus().length };
}

// ---------------------------------------------------------------- süreç izleyici
class Izleyici {
  constructor(gonder) {
    this.gonder = gonder;     // (veri) => void
    this.ps = null;
    this.aciklama = {};
    this.oncekiGp = null;     // önceki ölçümdeki işlemci süreleri (yüzde hesabı için)
    this.isi = null;
    this.zamanlayici = null;
  }

  baslat() {
    if (this.ps || this.zamanlayici) return;
    this.oncekiGp = null;
    if (process.platform === 'win32') this.windowsBaslat();
    else this.linuxBaslat();
  }

  durdur() {
    if (this.ps) { try { this.ps.kill(); } catch (_) {} this.ps = null; }
    if (this.zamanlayici) { clearInterval(this.zamanlayici); this.zamanlayici = null; }
  }

  windowsBaslat() {
    const p = powershell(PS_IZLE);
    this.ps = p;
    let tampon = '';
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (d) => {
      tampon += d;
      let i;
      while ((i = tampon.indexOf('\n')) >= 0) {
        const satir = tampon.slice(0, i).trim();
        tampon = tampon.slice(i + 1);
        if (satir) this.satir(satir);
      }
    });
    p.on('error', () => this.gonder({ hata: 'Ölçüm başlatılamadı (PowerShell bulunamadı).' }));
    p.on('exit', () => { if (this.ps === p) this.ps = null; });
  }

  satir(s) {
    const bosluk = s.indexOf(' ');
    if (bosluk < 0) return;
    const tur = s.slice(0, bosluk), govde = s.slice(bosluk + 1);
    let j; try { j = JSON.parse(govde); } catch (_) { return; }
    if (tur === 'ACIKLAMA') { this.aciklama = j || {}; return; }
    if (tur === 'ISI') { const l = dizi(j).filter((x) => typeof x === 'number' && x > 0 && x < 130); this.isi = l.length ? Math.max(...l) : null; return; }
    if (tur !== 'GP') return;
    const cek = os.cpus().length || 1;
    const simdi = Date.now();
    const onceki = this.oncekiGp;
    const yeni = new Map();
    const liste = dizi(j).map((r) => {
      yeni.set(r.i, r.c || 0);
      let cpu = 0;
      if (onceki && onceki.harita.has(r.i)) cpu = Math.max(0, ((r.c || 0) - onceki.harita.get(r.i)) / ((simdi - onceki.zaman) / 1000) * 100 / cek);
      return { ad: String(r.a || ''), pid: r.i, cpu: Math.min(100, cpu), bellek: r.m || 0 };
    });
    this.oncekiGp = { zaman: simdi, harita: yeni };
    if (!onceki) return;   // ilk ölçümde işlemci yüzdesi henüz hesaplanamaz
    this.gonder(this.grupla(liste.filter((p) => p.ad && p.ad !== 'Idle')));
  }

  linuxBaslat() {
    const olc = () => {
      execFile('ps', ['-eo', 'pid=,comm=,pcpu=,rss='], { timeout: 5000 }, (h, cikti) => {
        if (h) return this.gonder({ hata: 'Ölçüm alınamadı.' });
        const cek = os.cpus().length || 1;
        const liste = String(cikti).split('\n').map((l) => l.trim().split(/\s+/)).filter((p) => p.length >= 4)
          .map((p) => ({ pid: +p[0], ad: p.slice(1, -2).join(' '), cpu: +p[p.length - 2] / cek, bellek: +p[p.length - 1] * 1024 }));
        this.gonder(this.grupla(liste));
      });
    };
    olc();
    this.zamanlayici = setInterval(olc, 2500);
  }

  grupla(liste) {
    const g = new Map();
    for (const p of liste) {
      const ad = p.ad.replace(/\.exe$/i, '');
      const k = ad.toLowerCase();
      if (!g.has(k)) g.set(k, { ad, sayi: 0, cpu: 0, bellek: 0 });
      const x = g.get(k);
      x.sayi++; x.cpu += p.cpu || 0; x.bellek += p.bellek || 0;
    }
    const programlar = [...g.entries()].map(([k, x]) => ({
      ad: x.ad,
      aciklama: TANIDIK[k] || this.aciklama[x.ad] || '',
      tarayici: !!TARAYICI[k],
      sayi: x.sayi,
      cpu: Math.round(x.cpu * 10) / 10,
      bellek: x.bellek,
    }));
    programlar.sort((a, b) => (b.cpu - a.cpu) || (b.bellek - a.bellek));
    return { programlar, isi: this.isi, ...ozet() };
  }
}

function baslangicProgramlari() {
  return new Promise((coz) => {
    if (process.platform !== 'win32') return coz([]);
    const p = powershell(PS_BASLANGIC);
    let c = '';
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (d) => { c += d; });
    p.on('error', () => coz([]));
    p.on('exit', () => { try { coz(dizi(JSON.parse(c.trim() || '[]')).filter((x) => x && x.ad)); } catch (_) { coz([]); } });
    setTimeout(() => { try { p.kill(); } catch (_) {} }, 20000);
  });
}

module.exports = { Izleyici, ozet, baslangicProgramlari };
