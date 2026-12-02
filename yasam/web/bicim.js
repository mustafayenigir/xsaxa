/*
 * Dikte metnini (konuşmacının söyledikleri) okunaklı nota çevirir:
 * cümle başı büyük harf, noktalama, konuya göre emoji ve önemli yerlerde vurgu.
 * Basit kelime kurallarıyla çalışır (internete gitmez).
 */
var Bicim = (function () {
  'use strict';
  var HARF = 'a-zçğıöşüâîû0-9';
  function kalip(kokler) {
    // kökler: "önemli" (önek olarak eşleşir) ya da "isa$" (tam kelime, kesme işaretli ek olabilir)
    var p = kokler.split('|').map(function (k) {
      return k.slice(-1) === '$' ? k.slice(0, -1) + "(?=$|[^" + HARF + "])" : k;
    });
    return new RegExp('(^|[^' + HARF + '])(' + p.join('|') + ')');
  }
  // Sıra önemli: ilk eşleşen kural kullanılır.
  var KURALLAR = [
    [kalip('önemli|dikkat|unutma|mutlaka|şart$|asla$|kesinlikle'), '⚠️', true],
    [kalip('sonuç olarak|özetle|kısacası|toparlarsak|yani demek ki'), '📌', true],
    [kalip('örneğin|mesela|misal$|örnek olarak|bir örnek'), '💡'],
    [kalip('birinci|ikinci|üçüncü|dördüncü|beşinci|ilk olarak|ilk önce|son olarak|öncelikle'), '👉'],
    [kalip('merhaba|selam$|selamlar|hoş geldiniz|günaydın|iyi akşamlar'), '👋'],
    [kalip('dua|teşekkür|şükür|şükret|amin$'), '🙏'],
    [kalip('sevgi|seviyor|sevmek|sevdi|seven$|kalp|kalb|yürek'), '❤️'],
    [kalip('yaşam ağacı|ağaç|ağac'), '🌳'],
    [kalip('meyve'), '🍇'],
    [kalip('tohum|filiz|fidan|kök$|kökler'), '🌱'],
    [kalip('kitap|kitab|ayet|bölüm$|bölümde|incil|tevrat|zebur|vahiy|kutsal yazı|yazılmış|kur.an'), '📖'],
    [kalip('tanrı|rab$|rabb|allah|isa$|mesih|kutsal ruh'), '✨'],
    [kalip('gök$|göğ|gökler|cennet|melek'), '☁️'],
    [kalip('ışık|aydınlık|nur$|güneş'), '☀️'],
    [kalip('müjde|sevin|mutlu|neşe|harika|mükemmel|güzel'), '😊'],
    [kalip('ödev|görev|yapmamız gereken|yapmalıyız'), '📝'],
    [kalip('hatırla|aklınızda|aklımızda'), '🧠'],
    [kalip('zaman$|saat$|dakika|bugün|yarın|hafta$|haftaya'), '⏰'],
    [kalip('balık|deniz'), '🐟'],
    [kalip('söz$|vaat|antlaşma|ahit'), '🤝'],
    [kalip('yol$|yolu$|yolda|yolculuk'), '🛤️'],
    [kalip('savaş|mücadele'), '⚔️'],
    [kalip('su$|suyu|sular'), '💧'],
  ];
  var SORU = kalip('neden|niçin|niye|nasıl|ne zaman|nerede|nereye|nereden|hangi|kim$|kimin|kime|kaç$|ne demek');
  var SORU_SON = new RegExp('(^|[^' + HARF + '])(mi|mı|mu|mü)(sin|sın|sun|sün|yiz|yız|yuz|yüz|siniz|sınız|sunuz|sünüz|dir|dır|dur|dür|ydi|ydı|ydu|ydü)?\\s*[?.!]*$');

  function kacis(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function buyukBasla(s) { return s ? s.charAt(0).toLocaleUpperCase('tr') + s.slice(1) : s; }

  function cumleler(metin) {
    var t = String(metin || '').replace(/\s+/g, ' ').trim();
    if (!t) return [];
    var parca = t.match(/[^.!?…]+[.!?…]*/g) || [t];
    return parca.map(function (x) { return x.trim(); }).filter(Boolean);
  }

  function cumleBicimle(c) {
    var kucuk = c.toLocaleLowerCase('tr');
    var soru = /\?\s*$/.test(c) || SORU_SON.test(kucuk) || SORU.test(kucuk);
    if (!/[.!?…]$/.test(c)) c += soru ? '?' : '.';
    c = buyukBasla(c);
    var emoji = '', guclu = false;
    if (soru) emoji = '❓';
    else {
      for (var i = 0; i < KURALLAR.length; i++) {
        if (KURALLAR[i][0].test(kucuk)) { emoji = KURALLAR[i][1]; guclu = !!KURALLAR[i][2]; break; }
      }
    }
    // Sayıları kalın yap
    var html = kacis(c).replace(/(\d+([.,:]\d+)?)/g, '<b>$1</b>');
    if (guclu) html = '<span style="font-weight: bold; background-color: rgb(255, 243, 163);">' + html.replace(/<\/?b>/g, '') + '</span>';
    return (emoji ? emoji + ' ' : '') + html;
  }

  /** Bir dikte sonucunu HTML paragrafına çevirir. */
  function paragraf(metin) {
    var c = cumleler(metin);
    if (!c.length) return '';
    return '<p>' + c.map(cumleBicimle).join(' ') + '</p>';
  }

  /** Belli aralıklarla araya konan saat başlığı. */
  function saatBasligi(tarih) {
    var d = tarih || new Date();
    var s = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    return '<p><span style="color: rgb(11, 107, 58); font-weight: bold;">🕗 ' + s + '</span></p>';
  }

  return { paragraf: paragraf, saatBasligi: saatBasligi, kacis: kacis };
})();
if (typeof module !== 'undefined') module.exports = Bicim;
