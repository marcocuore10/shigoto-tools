/* 印紙税判定の画面処理 */
(function () {
  'use strict';
  var U = window.UI, S = window.WStamp, T = window.WTax, $ = U.$;
  function num(id) {
    var v = $(id).value.trim();
    return v === '' ? null : T.toInt(v);
  }
  function render() {
    var type = $('#s-type').value, isReceipt = type === 'receipt' || type === 'receipt-other';
    $('#s-receipt-opts').hidden = !isReceipt;
    $('#s-ctax-wrap').hidden = !(type === 'receipt' || type === 'work' || type === 'construction' || type === 'transfer');
    $('#s-amount-wrap').hidden = type === 'basic';
    var r = S.judge({ type: type, amount: num('#s-amount'), ctax: $('#s-ctax-wrap').hidden ? 0 : num('#s-ctax'),
      electronic: $('#s-electronic').checked, card: $('#s-card').checked, nonBusiness: $('#s-nonbiz').checked, date: $('#s-date').value });
    var notes = $('#s-notes');
    notes.textContent = '';
    if (!r) { $('#s-big').textContent = '-'; $('#s-label').textContent = '-'; $('#s-base').textContent = '-'; return; }
    $('#s-big').textContent = r.tax ? U.yen(r.tax) : '不要（0円）';
    $('#s-label').textContent = r.label;
    $('#s-base').textContent = type === 'basic' ? '金額に関係なし' : r.base === null ? '記載なし' : U.yen(r.base);
    r.notes.forEach(function (n) { notes.appendChild(U.el('li', { text: n })); });
  }
  $('#s-date').value = U.today();
  document.addEventListener('input', render);
  document.addEventListener('change', render);
  render();
})();
