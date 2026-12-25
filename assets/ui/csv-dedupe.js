/* CSV重複チェックの画面処理（解析は assets/csv.js） */
(function () {
  'use strict';
  var U = window.UI, C = window.WCsv, $ = U.$;
  var state = { rows: [], header: null, data: [], delim: ',', dup: [], groups: [] };
  var MAX_PREVIEW = 300;

  function normOpts() { return { trim: $('#c-trim').checked, nfkc: $('#c-nfkc').checked, ignoreCase: $('#c-case').checked, ignoreSpaces: $('#c-space').checked }; }
  function selectedCols() { return U.$$('#c-cols input:checked').map(function (i) { return +i.value; }); }

  function parseText() {
    var p = C.parse($('#c-text').value);
    state.rows = p.rows; state.delim = p.delimiter;
    var hasHeader = $('#c-header').checked && p.rows.length > 0;
    state.header = hasHeader ? p.rows[0] : null;
    state.data = hasHeader ? p.rows.slice(1) : p.rows;
    var width = state.rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
    var prev = selectedCols(), box = $('#c-cols');
    box.textContent = '';
    for (var j = 0; j < width; j++) {
      var name = state.header && state.header[j] ? state.header[j] : '列' + (j + 1);
      var lab = U.el('label'), cb = U.el('input', { type: 'checkbox', value: String(j) });
      if (prev.indexOf(j) >= 0) cb.checked = true;
      lab.appendChild(cb); lab.appendChild(document.createTextNode(name));
      box.appendChild(lab);
    }
    analyze();
  }

  function analyze() {
    var r = C.findDuplicates(state.data, selectedCols(), normOpts());
    state.dup = r.dupIndexes; state.groups = r.groups;
    var dupSet = {}; r.dupIndexes.forEach(function (i) { dupSet[i] = true; });
    var n = state.data.length;
    $('#c-summary').textContent = n ? '重複 ' + r.dupIndexes.length + ' 行 / 全 ' + n + ' 行' : 'データがありません';
    $('#c-sub').textContent = n ? '重複グループ ' + r.groups.length + ' 件。重複を除くと ' + (n - r.dupIndexes.length) + ' 行になります。区切り文字: ' + ({ ',': 'カンマ', '\t': 'タブ', ';': 'セミコロン' })[state.delim] : '';
    var t = $('#c-table'); t.textContent = '';
    var width = state.rows.reduce(function (m, x) { return Math.max(m, x.length); }, 0);
    var thead = U.el('thead'), hr = U.el('tr');
    hr.appendChild(U.el('th', { class: 'num', text: '#' }));
    for (var j = 0; j < width; j++) hr.appendChild(U.el('th', { text: state.header && state.header[j] != null ? state.header[j] : '列' + (j + 1) }));
    hr.appendChild(U.el('th', { text: '判定' }));
    thead.appendChild(hr); t.appendChild(thead);
    var firstOf = {}; r.groups.forEach(function (g) { g.indexes.slice(1).forEach(function (i) { firstOf[i] = g.indexes[0]; }); });
    var tb = U.el('tbody'), off = state.header ? 2 : 1;
    state.data.slice(0, MAX_PREVIEW).forEach(function (row, i) {
      var tr = U.el('tr', dupSet[i] ? { class: 'dup' } : null);
      tr.appendChild(U.el('td', { class: 'num', text: String(i + off) }));
      for (var j = 0; j < width; j++) tr.appendChild(U.el('td', { text: row[j] == null ? '' : row[j] }));
      tr.appendChild(U.el('td', { text: dupSet[i] ? (firstOf[i] + off) + '行目と重複' : '' }));
      tb.appendChild(tr);
    });
    t.appendChild(tb);
  }

  function out(rows) { return '\uFEFF' + C.stringify(state.header ? [state.header].concat(rows) : rows, ','); }
  function stamp() { return new Date().toISOString().slice(0, 10); }

  $('#c-dl-dedupe').addEventListener('click', function () {
    var dup = {}; state.dup.forEach(function (i) { dup[i] = true; });
    U.download('dedupe_' + stamp() + '.csv', out(state.data.filter(function (_, i) { return !dup[i]; })));
  });
  $('#c-dl-dups').addEventListener('click', function () {
    U.download('duplicates_' + stamp() + '.csv', out(state.dup.map(function (i) { return state.data[i]; })));
  });
  $('#c-dl-clean').addEventListener('click', function () {
    var cl = C.clean(state.header ? [state.header].concat(state.data) : state.data, { trim: true, removeEmpty: true, padColumns: true });
    U.download('cleaned_' + stamp() + '.csv', '\uFEFF' + C.stringify(cl, ','));
  });

  $('#c-file').addEventListener('change', function () {
    var f = this.files && this.files[0]; if (!f) return;
    f.arrayBuffer().then(function (buf) {
      var text;
      try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); }
      catch (e) { text = new TextDecoder('shift_jis').decode(buf); }
      $('#c-text').value = text; parseText();
    });
  });
  $('#c-text').addEventListener('input', parseText);
  $('#c-header').addEventListener('change', parseText);
  ['#c-trim', '#c-nfkc', '#c-case', '#c-space'].forEach(function (s) { $(s).addEventListener('change', analyze); });
  $('#c-cols').addEventListener('change', analyze);
  parseText();
  // 初期表示はサンプルの「メール」列で判定
  var mail = U.$$('#c-cols input')[1]; if (mail) { mail.checked = true; analyze(); }
})();
