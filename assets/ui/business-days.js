/* 営業日計算の画面処理（祝日は assets/holidays.js） */
(function () {
  'use strict';
  var U = window.UI, H = window.WHolidays, $ = U.$;
  function opts() {
    return { sat: $('#b-sat').checked, sun: $('#b-sun').checked, holidays: $('#b-hol').checked, yearEnd: $('#b-ye').checked,
      extra: $('#b-extra').value.split(/[\s,]+/).filter(Boolean) };
  }
  function label(d) {
    var p = d.split('-'), name = H.holidayName(d);
    return p[0] + '年' + (+p[1]) + '月' + (+p[2]) + '日（' + H.weekdayJa(d) + '）' + (name ? ' ' + name : '');
  }
  function yearOf(d) { return +String(d).slice(0, 4); }
  function warnFor(a, b) {
    var ys = [yearOf(a), yearOf(b)].filter(function (y) { return y && !H.isVerifiedYear(y); });
    return ys.length ? '※ ' + H.VERIFIED_FROM + '〜' + H.VERIFIED_TO + '年以外の祝日は推定値です（春分・秋分の日や法改正で変わる可能性があります）。' : '';
  }
  function render() {
    var o = opts(), s = $('#b-start').value, n = parseInt($('#b-n').value, 10);
    if (s && isFinite(n) && Math.abs(n) <= 3650 && H.parse(s) !== null) {
      var r = H.addBusinessDays(s, n, o);
      $('#b-res-label').textContent = label(s) + ' の ' + (n === 0 ? '当日（休業日なら翌営業日）' : Math.abs(n) + '営業日' + (n > 0 ? '後' : '前'));
      $('#b-res').textContent = label(r);
      $('#b-warn').textContent = warnFor(s, r);
    } else { $('#b-res').textContent = '-'; $('#b-res-label').textContent = '基準日と日数を入力してください'; $('#b-warn').textContent = ''; }
    var f = $('#b-from').value, t = $('#b-to').value;
    if (f && t && H.parse(f) !== null && H.parse(t) !== null && Math.abs(H.parse(t) - H.parse(f)) < 3650 * 86400000 * 3) {
      var c = H.countBusinessDays(f, t, o);
      var days = Math.abs(Math.round((H.parse(t) - H.parse(f)) / 86400000)) + 1;
      $('#b-count').textContent = Math.abs(c) + ' 営業日';
      $('#b-count-sub').textContent = '暦日 ' + days + ' 日のうち、休業日 ' + (days - Math.abs(c)) + ' 日。' + (c < 0 ? '（開始日が終了日より後です）' : '') + warnFor(f, t);
    } else { $('#b-count').textContent = '-'; $('#b-count-sub').textContent = ''; }
  }
  function hols() {
    var y = +U.radio('b-year'), tb = $('#b-hols'); tb.textContent = '';
    var h = H.holidaysOf(y);
    Object.keys(h).forEach(function (d) {
      var p = d.split('-');
      tb.appendChild(U.el('tr', { class: 'holiday' }, [U.el('td', { text: (+p[1]) + '月' + (+p[2]) + '日' }), U.el('td', { text: H.weekdayJa(d) }), U.el('td', { text: h[d] })]));
    });
  }
  var today = U.today();
  $('#b-start').value = today;
  $('#b-from').value = today.slice(0, 8) + '01';
  var p = today.split('-').map(Number), eom = new Date(Date.UTC(p[0], p[1], 0));
  $('#b-to').value = H.format(eom.getTime());
  var yr = document.querySelector('input[name=b-year][value="' + p[0] + '"]');
  if (yr) yr.checked = true;
  document.addEventListener('input', function (e) { if (e.target.name === 'b-year') hols(); else render(); });
  document.addEventListener('change', function (e) { if (e.target.name === 'b-year') hols(); else render(); });
  render(); hols();
})();
