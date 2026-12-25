/*
 * 西暦 ⇔ 和暦変換（明治〜令和）。ブラウザ / Node 両対応。
 * 元号の開始日（グレゴリオ暦）: 明治 1868-01-25（改暦前は旧暦。慣例で明治元年=1868年として扱う）,
 * 大正 1912-07-30, 昭和 1926-12-25, 平成 1989-01-08, 令和 2019-05-01
 * ※ 明治5年（1872年）以前は旧暦のため、日付単位の換算は参考値。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WWareki = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ERAS = [
    { name: '令和', abbr: 'R', start: '2019-05-01', y: 2019 },
    { name: '平成', abbr: 'H', start: '1989-01-08', y: 1989 },
    { name: '昭和', abbr: 'S', start: '1926-12-25', y: 1926 },
    { name: '大正', abbr: 'T', start: '1912-07-30', y: 1912 },
    { name: '明治', abbr: 'M', start: '1868-01-25', y: 1868 }
  ];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function key(y, m, d) { return y + '-' + pad(m) + '-' + pad(d); }
  function valid(y, m, d) {
    var dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }

  /** 西暦の年月日 → { era, year, label } */
  function toWareki(y, m, d) {
    y = +y; m = +m; d = +d;
    if (!valid(y, m, d)) return null;
    var k = key(y, m, d);
    for (var i = 0; i < ERAS.length; i++) {
      if (k >= ERAS[i].start) {
        var ey = y - ERAS[i].y + 1;
        return { era: ERAS[i].name, abbr: ERAS[i].abbr, year: ey,
          label: ERAS[i].name + (ey === 1 ? '元' : ey) + '年' + m + '月' + d + '日' };
      }
    }
    return null;
  }

  /** 西暦年 → その年に該当する和暦表記（改元年は2つ） 例: 2019 → ['平成31年', '令和元年'] */
  function yearToWareki(y) {
    y = +y; var out = [];
    for (var i = ERAS.length - 1; i >= 0; i--) {
      var e = ERAS[i], endY = i > 0 ? ERAS[i - 1].y : Infinity;
      if (y >= e.y && y <= endY) {
        var ey = y - e.y + 1;
        if (i > 0 && y === endY && ERAS[i - 1].start === key(y, 1, 1)) continue;
        out.push(e.name + (ey === 1 ? '元' : ey) + '年');
      }
    }
    return out;
  }

  /** 和暦 → 西暦。範囲外（例: 平成32年）も西暦換算はするが inRange=false を返す */
  function toSeireki(eraName, ey, m, d) {
    var e = ERAS.filter(function (x) { return x.name === eraName || x.abbr === String(eraName).toUpperCase(); })[0];
    if (!e) return null;
    ey = +ey;
    if (!(ey >= 1)) return null;
    var y = e.y + ey - 1;
    if (m == null) return { year: y, inRange: true };
    m = +m; d = +d;
    if (!valid(y, m, d)) return null;
    var k = key(y, m, d), idx = ERAS.indexOf(e);
    var inRange = k >= e.start && (idx === 0 || k < ERAS[idx - 1].start);
    return { year: y, month: m, day: d, date: k, inRange: inRange };
  }

  /** 'R8.12.25' 'H31/4/30' '令和元年5月1日' などの文字列を解析 */
  function parseWareki(s) {
    s = String(s || '').normalize('NFKC').trim();
    var m = /^(令和|平成|昭和|大正|明治|[RHSTMrhstm])\s*(元|\d{1,2})\s*[年.\/\-]\s*(\d{1,2})\s*[月.\/\-]\s*(\d{1,2})\s*日?$/.exec(s);
    if (!m) return null;
    return toSeireki(m[1], m[2] === '元' ? 1 : +m[2], +m[3], +m[4]);
  }

  /** 満年齢（基準日時点） */
  function age(birth, on) {
    var b = String(birth).split('-').map(Number), o = String(on).split('-').map(Number);
    var a = o[0] - b[0];
    if (o[1] < b[1] || (o[1] === b[1] && o[2] < b[2])) a--;
    return a;
  }

  return { ERAS: ERAS, toWareki: toWareki, yearToWareki: yearToWareki, toSeireki: toSeireki,
    parseWareki: parseWareki, age: age };
});
