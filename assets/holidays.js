/*
 * 日本の祝日（国民の祝日に関する法律）と営業日計算。ブラウザ / Node 両対応。
 * - 2022年以降の現行ルールで算出（ハッピーマンデー、振替休日、国民の休日を含む）。
 * - 春分・秋分は国立天文台の暦要項に基づき前年2月に官報で確定する。ここでは 1980–2099 年に有効な
 *   近似式で算出し、2026・2027年は内閣府公表の祝日一覧と一致することをテストで確認済み
 *   （tests/run.js の KNOWN_2026 / KNOWN_2027）。
 * - 日付は 'YYYY-MM-DD' 文字列で扱い、タイムゾーンの影響を受けないよう UTC で計算する。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WHolidays = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERIFIED_FROM = 2026, VERIFIED_TO = 2027;
  var DAY = 86400000;

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(y, m, d) { return y + '-' + pad(m) + '-' + pad(d); }
  function parse(s) {
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(s).trim().replace(/\//g, '-'));
    if (!m) return null;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    var dt = new Date(t);
    if (dt.getUTCMonth() !== +m[2] - 1) return null; // 2/30 等を弾く
    return t;
  }
  function fmt(t) { var d = new Date(t); return ymd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }
  function dow(t) { return new Date(t).getUTCDay(); }
  function addDays(s, n) { return fmt(parse(s) + n * DAY); }

  function nthMonday(y, m, n) {
    var first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    var d = 1 + ((8 - first) % 7) + (n - 1) * 7;
    return ymd(y, m, d);
  }
  function springEquinox(y) {
    return Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
  }
  function autumnEquinox(y) {
    return Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
  }

  var cache = {};
  /** 指定年の祝日 { 'YYYY-MM-DD': '名称' } */
  function holidaysOf(y) {
    if (cache[y]) return cache[y];
    var h = {};
    h[ymd(y, 1, 1)] = '元日';
    h[nthMonday(y, 1, 2)] = '成人の日';
    h[ymd(y, 2, 11)] = '建国記念の日';
    h[ymd(y, 2, 23)] = '天皇誕生日';
    h[ymd(y, 3, springEquinox(y))] = '春分の日';
    h[ymd(y, 4, 29)] = '昭和の日';
    h[ymd(y, 5, 3)] = '憲法記念日';
    h[ymd(y, 5, 4)] = 'みどりの日';
    h[ymd(y, 5, 5)] = 'こどもの日';
    h[nthMonday(y, 7, 3)] = '海の日';
    h[ymd(y, 8, 11)] = '山の日';
    h[nthMonday(y, 9, 3)] = '敬老の日';
    h[ymd(y, 9, autumnEquinox(y))] = '秋分の日';
    h[nthMonday(y, 10, 2)] = 'スポーツの日';
    h[ymd(y, 11, 3)] = '文化の日';
    h[ymd(y, 11, 23)] = '勤労感謝の日';

    var base = Object.keys(h).sort();
    // 国民の休日: 前日と翌日が祝日である平日（祝日でない日）
    base.forEach(function (d) {
      var next = addDays(d, 1), next2 = addDays(d, 2);
      if (!h[next] && h[next2] && dow(parse(next)) !== 0) h[next] = '国民の休日';
    });
    // 振替休日: 祝日が日曜の場合、その後の最初の「祝日でない日」
    base.forEach(function (d) {
      if (dow(parse(d)) === 0) {
        var t = addDays(d, 1);
        while (h[t]) t = addDays(t, 1);
        h[t] = '振替休日';
      }
    });
    var sorted = {};
    Object.keys(h).sort().forEach(function (k) { sorted[k] = h[k]; });
    cache[y] = sorted;
    return sorted;
  }

  function holidayName(s) {
    var t = parse(s); if (t === null) return null;
    var y = new Date(t).getUTCFullYear();
    return holidaysOf(y)[fmt(t)] || null;
  }

  function isVerifiedYear(y) { return y >= VERIFIED_FROM && y <= VERIFIED_TO; }

  /**
   * 休業日判定オプション:
   * { sat: true, sun: true, holidays: true, yearEnd: false (12/29–1/3), extra: ['YYYY-MM-DD', ...] }
   */
  function normalizeOpts(o) {
    o = o || {};
    var extra = {};
    (o.extra || []).forEach(function (d) { var t = parse(d); if (t !== null) extra[fmt(t)] = true; });
    return {
      sat: o.sat !== false, sun: o.sun !== false, holidays: o.holidays !== false,
      yearEnd: !!o.yearEnd, extra: extra
    };
  }
  function isBusinessDay(s, opts) {
    var o = opts && opts._n ? opts : normalizeOpts(opts);
    var t = parse(s); if (t === null) return false;
    var d = new Date(t), w = d.getUTCDay(), key = fmt(t);
    if (o.sat && w === 6) return false;
    if (o.sun && w === 0) return false;
    if (o.holidays && holidayName(key)) return false;
    if (o.yearEnd) {
      var m = d.getUTCMonth() + 1, dd = d.getUTCDate();
      if ((m === 12 && dd >= 29) || (m === 1 && dd <= 3)) return false;
    }
    if (o.extra[key]) return false;
    return true;
  }

  /**
   * start から n 営業日後の日付。開始日は数えない（翌営業日 = 1）。
   * n が負なら前へ。n = 0 なら start が営業日ならそのまま、休業日なら翌営業日。
   */
  function addBusinessDays(start, n, opts) {
    var o = normalizeOpts(opts); o._n = true;
    if (parse(start) === null) throw new Error('invalid date: ' + start);
    var cur = fmt(parse(start));
    if (n === 0) { while (!isBusinessDay(cur, o)) cur = addDays(cur, 1); return cur; }
    var step = n > 0 ? 1 : -1, left = Math.abs(n), guard = 0;
    while (left > 0) {
      cur = addDays(cur, step);
      if (isBusinessDay(cur, o)) left--;
      if (++guard > 100000) throw new Error('too many iterations');
    }
    return cur;
  }

  /** start〜end（両端を含む）の営業日数 */
  function countBusinessDays(start, end, opts) {
    var o = normalizeOpts(opts); o._n = true;
    var a = parse(start), b = parse(end);
    if (a === null || b === null) throw new Error('invalid date');
    var sign = 1;
    if (a > b) { var tmp = a; a = b; b = tmp; sign = -1; }
    var c = 0;
    for (var t = a; t <= b; t += DAY) if (isBusinessDay(fmt(t), o)) c++;
    return sign * c;
  }

  /** start〜end の祝日一覧 [{date, name}] */
  function listHolidays(start, end) {
    var a = parse(start), b = parse(end), out = [];
    for (var y = new Date(a).getUTCFullYear(); y <= new Date(b).getUTCFullYear(); y++) {
      var h = holidaysOf(y);
      Object.keys(h).forEach(function (d) { var t = parse(d); if (t >= a && t <= b) out.push({ date: d, name: h[d] }); });
    }
    return out;
  }

  var WEEK = ['日', '月', '火', '水', '木', '金', '土'];
  function weekdayJa(s) { var t = parse(s); return t === null ? '' : WEEK[dow(t)]; }

  return {
    holidaysOf: holidaysOf, holidayName: holidayName, isBusinessDay: isBusinessDay,
    addBusinessDays: addBusinessDays, countBusinessDays: countBusinessDays, listHolidays: listHolidays,
    addDays: addDays, parse: parse, format: fmt, weekdayJa: weekdayJa, isVerifiedYear: isVerifiedYear,
    VERIFIED_FROM: VERIFIED_FROM, VERIFIED_TO: VERIFIED_TO
  };
});
