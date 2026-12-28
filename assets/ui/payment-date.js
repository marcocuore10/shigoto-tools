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
    var lim = '納品日から2か月（' + label(r.limit) + 'まで）';
    var agree = 'あらかじめ書面かメールなどで合意していれば';
    var judge;
    if (r.over) judge = '⚠ ' + lim + 'を超えています。フリーランス法の対象となる取引では違反になるおそれがあります。';
    else if (r.postpone === 'ng') judge = '⚠ 後ろ倒しが' + r.delay + '日間で、' + lim + 'も超えます。2か月を超える順延が認められるのは2日以内の場合だけです。前倒しを検討してください。';
    else if (r.postpone === 'agreeShort') judge = '⚠ 後ろ倒しで' + lim + 'を超えます。順延は' + r.delay + '日間なので、' + agree + '問題ないとされています。合意がなければ前倒しにしてください。';
    else if (r.postpone === 'agree') judge = lim + 'の範囲内です。後ろ倒し（' + r.delay + '日間）にするには、事前の書面かメールなどでの合意が必要です。';
    else judge = lim + 'の範囲内です。';
    $('#p-judge').textContent = judge;
    var y = [r.closing, r.date].some(function (d) { return !H.isVerifiedYear(+d.slice(0, 4)); });
    $('#p-warn').textContent = y ? '※ ' + H.VERIFIED_FROM + '〜' + H.VERIFIED_TO + '年以外の祝日は推定値です。' : '';
  }
  $('#p-received').value = U.today();
  document.addEventListener('input', render);
  document.addEventListener('change', render);
  render();
})();
