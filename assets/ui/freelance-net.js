/*
 * フリーランス手取り計算の画面処理
 * 手数料率の初期値（2026年12月時点の公表値。変更があれば画面で書き換え可能）:
 *  - ココナラ 出品者の販売手数料 22%（税込）。ビデオチャットは 2025/4/16 以降 27.5%（税込）
 *    ココナラ公式お知らせ https://coconala.com/news/1137 ほか（ビデオチャット改定: https://coconala.com/news/1138 付近）
 *  - ランサーズ 受注者のシステム手数料 一律16.5%（税込, 2022/10/1 改定）
 *    https://www.lancers.jp/ （ヘルプ「システム利用料」）
 */
(function () {
  'use strict';
  var U = window.UI, T = window.WTax, $ = U.$;
  function o() { return { withholding: $('#n-wh').checked, transferFee: T.toInt($('#n-transfer').value) || 0 }; }
  function rate() { var r = parseFloat($('#n-rate').value); return isFinite(r) && r >= 0 && r < 100 ? r : NaN; }
  function render() {
    var fr = rate(), price = T.toInt($('#n-price').value), cnt = Math.max(0, parseInt($('#n-count').value, 10) || 0);
    var ids = ['#n-big', '#n-p', '#n-fee', '#n-wh-v', '#n-tr', '#n-ratio', '#n-month', '#n-year', '#n-need'];
    if (!isFinite(fr) || !isFinite(price) || price < 0) { ids.forEach(function (s) { $(s).textContent = '-'; }); return; }
    var r = T.platformNet(price, fr, o());
    $('#n-big').textContent = U.yen(r.net);
    $('#n-p').textContent = U.yen(r.price);
    $('#n-fee').textContent = '−' + U.yen(r.fee) + '（' + fr + '%）';
    $('#n-wh-v').textContent = r.withholding ? '−' + U.yen(r.withholding) : 'なし';
    $('#n-tr').textContent = r.transferFee ? '−' + U.yen(r.transferFee) : 'なし';
    $('#n-ratio').textContent = (r.ratio * 100).toFixed(1) + '%';
    $('#n-month').textContent = U.yen(r.net * cnt) + '（' + cnt + '件）';
    $('#n-year').textContent = U.yen(r.net * cnt * 12);
    var tgt = T.toInt($('#n-target').value);
    $('#n-need').textContent = isFinite(tgt) && tgt > 0 ? U.yen(T.priceForNet(tgt, fr, o())) + ' 以上' : '-';
    var tb = $('#n-table'); tb.textContent = '';
    [1000, 3000, 5000, 10000, 30000, 50000, 100000].forEach(function (p) {
      var x = T.platformNet(p, fr, o());
      tb.appendChild(U.el('tr', null, [U.el('td', { class: 'num', text: U.yen(p) }), U.el('td', { class: 'num', text: U.yen(x.fee) }), U.el('td', { class: 'num', text: U.yen(x.net) })]));
    });
  }
  $('#n-platform').addEventListener('change', function () {
    var v = this.value;
    if (v !== 'custom') $('#n-rate').value = v; else $('#n-rate').focus();
  });
  $('#n-rate').addEventListener('input', function () {
    var sel = $('#n-platform'), match = Array.prototype.some.call(sel.options, function (op) { return op.value === $('#n-rate').value; });
    if (!match) sel.value = 'custom';
  });
  document.addEventListener('input', render);
  document.addEventListener('change', render);
  render();
})();
