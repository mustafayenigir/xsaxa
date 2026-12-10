// Apps Script ortamının küçük bir taklidi (yalnızca Code.gs'nin kullandığı kadarı)
const vm = require('vm'); const fs = require('fs'); const crypto = require('crypto');
function ortam() {
  const sayfalar = new Map(); let aktif = null;
  class Aralik {
    constructor(sh, r, c, nr, nc) { Object.assign(this, { sh, r, c, nr, nc }); }
    getValues() { const o = []; for (let i = 0; i < this.nr; i++) { const s = []; for (let j = 0; j < this.nc; j++) { const v = (this.sh.v[this.r - 1 + i] || [])[this.c - 1 + j]; s.push(v === undefined ? '' : v); } o.push(s); } return o; }
    setValues(d) { if (d.length !== this.nr || d[0].length !== this.nc) throw new Error('boyut ' + d.length + 'x' + d[0].length + ' != ' + this.nr + 'x' + this.nc); d.forEach((s, i) => s.forEach((v, j) => this.sh.yaz(this.r + i, this.c + j, v))); return this; }
    setValue(v) { for (let i = 0; i < this.nr; i++) for (let j = 0; j < this.nc; j++) this.sh.yaz(this.r + i, this.c + j, v); return this; }
    clearContent() { return this.setValue(''); }
    getRow() { return this.r; } getColumn() { return this.c; } getNumRows() { return this.nr; } getNumColumns() { return this.nc; } getSheet() { return this.sh; }
  }
  ['setFontWeight','setBackground','setWrapStrategy','setVerticalAlignment','setNumberFormat','insertCheckboxes','setDataValidation','setFontSize'].forEach((m) => { Aralik.prototype[m] = function () { if (m === 'setWrapStrategy') this.sh.kirpik = true; return this; }; });
  class Sayfa {
    constructor(ad) { this.ad = ad; this.v = []; this.maxR = 1000; this.maxC = 26; this.gizli = []; this.yuk = null; }
    yaz(r, c, v) { while (this.v.length < r) this.v.push([]); this.v[r - 1][c - 1] = v; }
    getName() { return this.ad; } setName(a) { sayfalar.delete(this.ad); this.ad = a; sayfalar.set(a, this); return this; }
    getRange(r, c, nr = 1, nc = 1) { if (typeof r === 'string') throw new Error('A1 yok'); return new Aralik(this, r, c, nr, nc); }
    getLastRow() { for (let i = this.v.length; i > 0; i--) if ((this.v[i - 1] || []).some((x) => x !== '' && x !== undefined && x !== false)) return i; return 0; }
    getMaxRows() { return this.maxR; } getMaxColumns() { return this.maxC; }
    insertRowsAfter(_, n) { this.maxR += n; } insertColumnsAfter(_, n) { this.maxC += n; }
    deleteRow(r) { this.v.splice(r - 1, 1); this.maxR--; }
    setFrozenRows() {} setColumnWidth() {} hideColumns(c, n) { this.gizli = [c, n]; } hideSheet() { this.gizliSayfa = true; }
    setRowHeightsForced(a, n, y) { this.yuk = y; } clear() { this.v = []; }
  }
  const ss = {
    getSheetByName: (a) => sayfalar.get(a) || null,
    insertSheet: (a) => { const s = new Sayfa(a); sayfalar.set(a, s); return s; },
    getSheets: () => [...sayfalar.values()], setActiveSheet() {}, getName: () => 'Sekmelik', getUrl: () => 'https://docs.google.com/x',
  };
  ss.insertSheet('Sayfa1');
  const ozellik = {};
  const g = {
    SpreadsheetApp: { getActive: () => ss, WrapStrategy: { CLIP: 'CLIP' }, newDataValidation: () => ({ requireValueInList() { return this; }, setAllowInvalid() { return this; }, build() { return {}; } }), getUi: () => ({}) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in ozellik ? ozellik[k] : null), setProperty: (k, v) => { ozellik[k] = String(v); }, deleteProperty: (k) => { delete ozellik[k]; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) },
    Utilities: { getUuid: () => crypto.randomUUID() },
    ContentService: { createTextOutput: (t) => ({ setMimeType() { return this; }, metin: t }), MimeType: { JSON: 'json' } },
    HtmlService: { createHtmlOutput: () => ({ setTitle() { return this; } }) },
    ScriptApp: { getService: () => ({ getUrl: () => '' }) },
    console, Date, Math, JSON, Map, Set, Array, Object, String, Number, isFinite, isNaN,
  };
  vm.createContext(g);
  vm.runInContext(fs.readFileSync(require('path').join(__dirname, '..', 'apps_script', 'Code.gs'), 'utf8'), g);
  g.kurulum();
  const post = (govde) => JSON.parse(g.doPost({ postData: { contents: govde } }).metin);
  return { g, ss, sayfalar, ozellik, post, SAYFALAR: vm.runInContext('SAYFALAR', g) };
}
module.exports = { ortam };
