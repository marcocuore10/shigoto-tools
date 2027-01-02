/* 和暦・西暦変換の画面処理（変換は assets/wareki.js） */
(function () {
  'use strict';
  var U = window.UI, W = window.WWareki, $ = U.$;
  var WEEK = ['日', '月', '火', '水', '木', '金', '土'];
  function wd(y, m, d) { return WEEK[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]; }
  function toW() {
    var v = $('#k-date').value;
    if (!v) { $('#k-wareki').textContent = '-'; $('#k-sub').textContent = ''; return; }
    var p = v.split('-').map(Number), r = W.toWareki(p[0], p[1], p[2]);
    if (!r) { $('#k-wareki').textContent = '明治より前の日付は変換できません'; $('#k-sub').textContent = ''; return; }
    $('#k-wareki').textContent = r.label + '（' + wd(p[0], p[1], p[2]) + '）';
    $('#k-sub').textContent = '略記: ' + r.abbr + r.year + '.' + p[1] + '.' + p[2] + '　/　今日時点の満年齢: ' + Math.max(0, W.age(v, U.today())) + '歳' + (p[0] < 1873 ? '　※明治5年以前は旧暦のため参考値' : '');
  }
  function show(r, warnText) {
    if (!r) { $('#k-seireki').textContent = '日付を確認してください'; $('#k-warn').textContent = warnText || ''; return; }
    $('#k-seireki').textContent = r.year + '年' + r.month + '月' + r.day + '日（' + wd(r.year, r.month, r.day) + '）';
    var real = W.toWareki(r.year, r.month, r.day);
    $('#k-warn').textContent = r.inRange ? '' : '※ この日付は元号の期間外です。正しくは「' + (real ? real.label : '-') + '」です。';
  }
  function toS() { show(W.toSeireki($('#k-era').value, +$('#k-y').value, +$('#k-m').value, +$('#k-d').value)); }
  function fromText() {
    var t = $('#k-text').value.trim(); if (!t) { toS(); return; }
    var r = W.parseWareki(t);
    if (!r) { show(null, '「R8.12.25」「令和8年12月25日」の形式で入力してください。'); return; }
    show(r);
  }
  function table() {
    var tb = $('#k-table'), today = U.today(), ty = +today.slice(0, 4);
    for (var y = ty + 1; y >= 1926; y--) {
      var tr = U.el('tr', y === ty ? { style: 'font-weight:700' } : null);
      tr.appendChild(U.el('td', { text: y + '年' }));
      tr.appendChild(U.el('td', { text: W.yearToWareki(y).join(' / ') }));
      tr.appendChild(U.el('td', { class: 'num', text: ty - y >= 0 ? (ty - y) + '歳' : '-' }));
      tb.appendChild(tr);
    }
  }
  $('#k-date').value = U.today();
  var now = U.today().split('-').map(Number), era = W.toWareki(now[0], now[1], now[2]);
  $('#k-y').value = era.year; $('#k-m').value = now[1]; $('#k-d').value = now[2];
  $('#k-date').addEventListener('input', toW);
  ['#k-era', '#k-y', '#k-m', '#k-d'].forEach(function (s) { $(s).addEventListener('input', function () { $('#k-text').value = ''; toS(); }); });
  $('#k-text').addEventListener('input', fromText);
  toW(); toS(); table();
})();
