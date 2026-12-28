/*
 * 締め日・支払日の計算。ブラウザ / Node 両対応（Node では holidays.js を require）。
 * 日（close / pay）は 1〜28 の数値、または 0 = 末日。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./holidays.js'));
  else root.WPayment = factory(root.WHolidays);
})(typeof self !== 'undefined' ? self : this, function (H) {
  'use strict';

  function lastDay(y, m) { return new Date(Date.UTC(y, m, 0)).getUTCDate(); } // m は 1〜12
  function dayIn(y, m, day) { // m は範囲外でもよい（繰り上げる）
    var first = new Date(Date.UTC(y, m - 1, 1));
    var yy = first.getUTCFullYear(), mm = first.getUTCMonth() + 1;
    var d = day === 0 ? lastDay(yy, mm) : Math.min(day, lastDay(yy, mm));
    return H.format(Date.UTC(yy, mm - 1, d));
  }

  /** 受領日から2か月の期間の末日（受領日を1日目として数える） */
  function twoMonthLimit(received) {
    var p = H.format(H.parse(received)).split('-').map(Number);
    var first = new Date(Date.UTC(p[0], p[1] + 1, 1));
    var y = first.getUTCFullYear(), m = first.getUTCMonth() + 1, last = lastDay(y, m);
    if (p[2] > last) return dayIn(y, m, 0);
    return H.addDays(dayIn(y, m, p[2]), -1);
  }

  /**
   * o: { received: 'YYYY-MM-DD', close: 0|1..28, months: 0|1|2|3, pay: 0|1..28, adjust: 'none'|'prev'|'next' }
   * 支払日が締め日以前になる指定は null。
   */
  function schedule(o) {
    if (H.parse(o.received) === null) return null;
    var received = H.format(H.parse(o.received));
    var p = received.split('-').map(Number);
    var closeMonth = p[1];
    if (dayIn(p[0], closeMonth, o.close) < received) closeMonth++;
    var closing = dayIn(p[0], closeMonth, o.close);
    var c = closing.split('-').map(Number);
    var nominal = dayIn(c[0], c[1] + o.months, o.pay);
    if (nominal <= closing) return null;
    var bank = { sat: true, sun: true, holidays: true, yearEnd: true };
    var date = nominal;
    if (o.adjust === 'prev' || o.adjust === 'next') {
      var step = o.adjust === 'prev' ? -1 : 1;
      while (!H.isBusinessDay(date, bank)) date = H.addDays(date, step);
    }
    var limit = twoMonthLimit(received);
    // 後ろ倒し（順延）の扱い。公取委「考え方」の金融機関休業日の項による
    var delay = Math.max(0, Math.round((H.parse(date) - H.parse(nominal)) / 86400000));
    var postpone = null;
    if (delay > 0 && nominal <= limit) postpone = date <= limit ? 'agree' : delay <= 2 ? 'agreeShort' : 'ng';
    return {
      delay: delay, postpone: postpone,
      closing: closing, nominal: nominal, date: date,
      days: Math.round((H.parse(date) - H.parse(received)) / 86400000) + 1,
      limit: limit, over: nominal > limit, shiftedOver: nominal <= limit && date > limit
    };
  }

  return { schedule: schedule, twoMonthLimit: twoMonthLimit };
});
