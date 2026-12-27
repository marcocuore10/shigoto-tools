/* 支払日計算の画面処理（計算は assets/payment.js） */
(function () {
  'use strict';
  var U = window.UI, H = window.WHolidays, P = window.WPayment, $ = U.$;
  function label(d) {
    var p = d.split('-'), name = H.holidayName(d);
    return p[0] + '年' + (+p[1]) + '月' + (+p[2]) + '日（' + H.weekdayJa(d) + '）' + (name ? ' ' + name : '');
  }
  function render() {
    var r = P.schedule({ received: $('#p-received').value, close: +$('#p-close').value, months: +$('#p-months').value,
      pay: +$('#p-pay').value, adjust: $('#p-adjust').value });
    if (!r) {
      $('#p-res').textContent = '-'; $('#p-sub').textContent = $('#p-received').value ? '支払日が締め日より後になるように指定してください。' : '納品日を入力してください。';
      $('#p-judge').textContent = ''; $('#p-warn').textContent = ''; return;
    }
    $('#p-res').textContent = label(r.date);
    $('#p-sub').textContent = '締め日: ' + label(r.closing) + '　/　納品日を1日目として ' + r.days + ' 日目の支払い' +
      (r.date !== r.nominal ? '（本来の支払日 ' + label(r.nominal) + ' が銀行休業日のため調整）' : '');
    $('#p-judge').textContent = r.over ? '⚠ 納品日から2か月（' + label(r.limit) + 'まで）を超えています。フリーランス法の対象となる取引では違反になるおそれがあります。'
      : r.shiftedOver ? '⚠ 休日の後ろ倒しで2か月（' + label(r.limit) + 'まで）を超えます。順延が認められる条件を確認してください。'
      : '納品日から2か月（' + label(r.limit) + 'まで）の範囲内です。';
    var y = [r.closing, r.date].some(function (d) { return !H.isVerifiedYear(+d.slice(0, 4)); });
    $('#p-warn').textContent = y ? '※ ' + H.VERIFIED_FROM + '〜' + H.VERIFIED_TO + '年以外の祝日は推定値です。' : '';
  }
  $('#p-received').value = U.today();
  document.addEventListener('input', render);
  document.addEventListener('change', render);
  render();
})();
