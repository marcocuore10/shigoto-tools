/* 消費税計算の画面処理 */
(function () {
  'use strict';
  var U = window.UI, T = window.WTax, $ = U.$;
  function calc(v) {
    var rate = +U.radio('t-rate'), mode = U.radio('t-mode'), rd = $('#t-round').value;
    return mode === 'inclusive' ? T.fromInclusive(v, rate, rd) : T.fromExclusive(v, rate, rd);
  }
  function render() {
    var raw = $('#t-amount').value, n = T.toInt(raw);
    var mode = U.radio('t-mode');
    $('#t-label').textContent = mode === 'inclusive' ? '税抜金額' : '税込金額';
    if (raw.trim() === '' || !isFinite(n) || n < 0) {
      ['#t-big', '#t-ex', '#t-tax', '#t-in'].forEach(function (s) { $(s).textContent = '-'; });
    } else {
      var r = calc(n);
      $('#t-big').textContent = U.yen(mode === 'inclusive' ? r.exclusive : r.inclusive);
      $('#t-ex').textContent = U.yen(r.exclusive);
      $('#t-tax').textContent = U.yen(r.tax);
      $('#t-in').textContent = U.yen(r.inclusive);
    }
    var tb = $('#t-rows'); tb.textContent = '';
    var sum = { e: 0, t: 0, i: 0 }, any = false;
    $('#t-bulk').value.split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      var v = T.toInt(line);
      var tr = U.el('tr');
      tr.appendChild(U.el('td', { text: line.trim() }));
      if (!isFinite(v) || v < 0) {
        tr.appendChild(U.el('td', { class: 'num error', colspan: '3', text: '数値として読めません' }));
      } else {
        var r = calc(v); any = true;
        sum.e += r.exclusive; sum.t += r.tax; sum.i += r.inclusive;
        [r.exclusive, r.tax, r.inclusive].forEach(function (x) { tr.appendChild(U.el('td', { class: 'num', text: U.yen(x) })); });
      }
      tb.appendChild(tr);
    });
    $('#t-foot').innerHTML = any ? '<tr><th>合計</th><th class="num">' + U.yen(sum.e) + '</th><th class="num">' + U.yen(sum.t) + '</th><th class="num">' + U.yen(sum.i) + '</th></tr>' : '';
  }
  document.addEventListener('input', render);
  document.addEventListener('change', render);
  $('#t-copy').addEventListener('click', function (e) {
    U.copy('税抜 ' + $('#t-ex').textContent + ' / 消費税 ' + $('#t-tax').textContent + ' / 税込 ' + $('#t-in').textContent, e.currentTarget);
  });
  render();
})();
