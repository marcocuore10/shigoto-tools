/* 源泉徴収税額計算の画面処理 */
(function () {
  'use strict';
  var U = window.UI, T = window.WTax, $ = U.$;
  var last = null;
  function render() {
    var mode = U.radio('w-mode'), ctax = $('#w-ctax').checked;
    $('#w-amount-label').textContent = mode === 'net' ? 'ほしい振込額（手取り・円）' : '報酬額（税抜・円）';
    var n = T.toInt($('#w-amount').value);
    if (!isFinite(n) || n <= 0) { ['#w-big', '#w-gross', '#w-tax', '#w-wh', '#w-net'].forEach(function (s) { $(s).textContent = '-'; }); last = null; return; }
    var gross;
    if (mode === 'net') {
      // 振込額 = 報酬 + 消費税(10%切り捨て) − 源泉(報酬) を満たす最小の報酬を探す
      gross = ctax ? searchGross(n) : T.grossFromNet(n);
    } else gross = Math.floor(n);
    var tax = ctax ? T.fromExclusive(gross, 10).tax : 0;
    var wh = T.withholding(gross);
    var net = gross + tax - wh;
    $('#w-big').textContent = U.yen(wh);
    $('#w-gross').textContent = U.yen(gross);
    $('#w-tax').textContent = ctax ? U.yen(tax) : '請求しない';
    $('#w-wh').textContent = '−' + U.yen(wh);
    $('#w-net').textContent = U.yen(net);
    $('#w-formula').textContent = gross <= 1000000
      ? '計算式: ' + U.num(gross) + '円 × 10.21% = ' + (gross * 0.1021).toFixed(4) + '円 → 1円未満切り捨て'
      : '計算式: (' + U.num(gross) + '円 − 1,000,000円) × 20.42% ＋ 102,100円 → 1円未満切り捨て';
    last = { gross: gross, tax: tax, wh: wh, net: net, ctax: ctax };
  }
  function searchGross(target) {
    var lo = 0, hi = target * 2 + 10;
    var f = function (g) { return g + T.fromExclusive(g, 10).tax - T.withholding(g); };
    while (lo < hi) { var m = Math.floor((lo + hi) / 2); if (f(m) >= target) hi = m; else lo = m + 1; }
    for (var c = Math.max(0, lo - 3); c < lo; c++) if (f(c) >= target) return c;
    return lo;
  }
  function table() {
    var tb = $('#w-table');
    [10000, 30000, 50000, 100000, 200000, 300000, 500000, 1000000, 1500000, 2000000].forEach(function (g) {
      var wh = T.withholding(g);
      tb.appendChild(U.el('tr', null, [U.el('td', { class: 'num', text: U.yen(g) }), U.el('td', { class: 'num', text: U.yen(wh) }), U.el('td', { class: 'num', text: U.yen(g - wh) })]));
    });
  }
  document.addEventListener('input', render);
  document.addEventListener('change', render);
  $('#w-copy').addEventListener('click', function (e) {
    if (!last) return;
    var lines = ['報酬額　' + U.yen(last.gross)];
    if (last.ctax) lines.push('消費税（10%）　' + U.yen(last.tax));
    lines.push('源泉徴収税額　−' + U.yen(last.wh), 'ご請求金額　' + U.yen(last.net));
    U.copy(lines.join('\n'), e.currentTarget);
  });
  table(); render();
})();
