/* 請求書作成ツールの画面処理（計算は assets/tax.js） */
(function () {
  'use strict';
  var U = window.UI, T = window.WTax, $ = U.$, el = U.el;
  var Q = document.body.classList.contains('page-estimate'); // 見積書ページは同じ画面処理を使う
  var W = Q
    ? { doc: '見積書', msg: '下記のとおりお見積り申し上げます。', date: '見積日', no: '見積番号', period: '納期', due: '有効期限', total: 'お見積金額', net: '差引お支払金額', bank: 'お支払条件' }
    : { doc: '請求書', msg: '下記のとおりご請求申し上げます。', date: '請求日', no: '請求書番号', period: '取引年月日', due: 'お支払期限', total: 'ご請求金額', net: '差引ご請求金額', bank: 'お振込先' };
  var KEY = Q ? 'webtools.estimate.v1' : 'webtools.invoice.v1';
  var FIELDS = ['f-issuer', 'f-reg', 'f-to', 'f-honor', 'f-no', 'f-date', 'f-period', 'f-due', 'f-subject', 'f-round', 'f-bank', 'f-note'];
  var itemsBox = $('#items');

  function addItem(it) {
    it = it || { name: '', qty: 1, unitPrice: '', rate: 10 };
    var n = itemsBox.children.length + 1, id = 'it' + Date.now().toString(36) + n;
    var row = el('div', { class: 'item-row' });
    row.innerHTML =
      '<div class="name"><label for="' + id + 'n">品目・内容</label><input type="text" id="' + id + 'n" data-k="name"></div>' +
      '<div><label for="' + id + 'q">数量</label><input type="text" inputmode="decimal" id="' + id + 'q" data-k="qty"></div>' +
      '<div><label for="' + id + 'p">単価（円）</label><input type="text" inputmode="decimal" id="' + id + 'p" data-k="unitPrice"></div>' +
      '<div><label for="' + id + 'r">税率</label><select id="' + id + 'r" data-k="rate"><option value="10">10%</option><option value="8">8%（軽減）</option><option value="0">対象外</option></select></div>' +
      '<button type="button" class="btn danger small del" aria-label="この明細を削除">削除</button>';
    row.querySelector('[data-k=name]').value = it.name;
    row.querySelector('[data-k=qty]').value = it.qty;
    row.querySelector('[data-k=unitPrice]').value = it.unitPrice;
    row.querySelector('[data-k=rate]').value = String(it.rate);
    row.querySelector('.del').addEventListener('click', function () { row.remove(); render(); });
    itemsBox.appendChild(row);
  }

  function readItems() {
    return U.$$('.item-row', itemsBox).map(function (r) {
      var o = {};
      U.$$('[data-k]', r).forEach(function (i) { o[i.getAttribute('data-k')] = i.value; });
      return o;
    });
  }

  function jpDate(s) {
    if (!s) return '';
    var p = s.split('-');
    return p[0] + '年' + (+p[1]) + '月' + (+p[2]) + '日';
  }
  function txt(tag, cls, text) { return el(tag, { class: cls || '', text: text }); }

  function render() {
    var v = function (id) { return $('#' + id).value; };
    var items = readItems();
    var r = T.invoice(items, { taxMode: U.radio('taxMode'), rounding: v('f-round'), withholding: $('#f-wh').checked });
    var reg = v('f-reg').trim();
    $('#reg-msg').textContent = reg && !T.isRegistrationNumber(reg) ? '登録番号は「T」＋13桁の数字で入力してください。' : '';
    var regNorm = reg.replace(/[-\s]/g, '').replace(/^[tｔＴ]/, 'T');

    var s = $('#sheet');
    s.textContent = '';
    s.appendChild(el('h2', { class: 'inv-title', text: W.doc }));
    var head = el('div', { class: 'inv-head' });
    var left = el('div', null, [
      txt('div', 'inv-to', (v('f-to') || '　') + (v('f-honor') ? '　' + v('f-honor') : '')),
      txt('p', '', v('f-subject') ? '件名：' + v('f-subject') : ''),
      txt('p', '', W.msg)
    ]);
    var right = el('div', null, [
      txt('div', 'inv-meta', W.date + '：' + jpDate(v('f-date'))),
      txt('div', 'inv-meta', W.no + '：' + v('f-no')),
      v('f-period') ? txt('div', 'inv-meta', W.period + '：' + v('f-period')) : null,
      txt('div', 'inv-issuer', v('f-issuer')),
      regNorm ? txt('div', 'inv-meta', '登録番号：' + regNorm) : null
    ]);
    head.appendChild(left); head.appendChild(right); s.appendChild(head);

    s.appendChild(el('div', { class: 'inv-total' }, [
      txt('span', '', W.total + (r.withholding ? '（源泉徴収税控除後）' : '（税込）')),
      txt('span', 'amt', U.yen(r.due))
    ]));
    if (v('f-due')) s.appendChild(txt('p', '', W.due + '：' + jpDate(v('f-due'))));

    var tbl = el('table');
    tbl.innerHTML = '<thead><tr><th>品目</th><th class="num">数量</th><th class="num">単価</th><th class="num">金額' + (r.taxMode === 'inclusive' ? '（税込）' : '（税抜）') + '</th><th class="num">税率</th></tr></thead>';
    var tb = el('tbody');
    var hasReduced = false;
    r.lines.forEach(function (l) {
      if (l.rate === 8) hasReduced = true;
      if (!l.name && !l.amount) return;
      tb.appendChild(el('tr', null, [
        txt('td', '', l.name + (l.rate === 8 ? ' ※' : '')),
        txt('td', 'num', String(l.qty)),
        txt('td', 'num', U.num(l.unitPrice)),
        txt('td', 'num', U.num(l.amount)),
        txt('td', 'num', l.rate ? l.rate + '%' : '対象外')
      ]));
    });
    tbl.appendChild(tb);
    s.appendChild(el('div', { class: 'table-wrap', style: 'border:0' }, [tbl]));
    if (hasReduced) s.appendChild(txt('p', 'inv-small', '※は軽減税率（8%）対象'));

    var sum = el('table', { class: 'inv-sum' });
    var sb = el('tbody');
    function srow(k, val) { sb.appendChild(el('tr', null, [txt('th', '', k), txt('td', 'num', val)])); }
    srow('小計（税抜）', U.yen(r.exclusive));
    r.byRate.forEach(function (g) {
      if (g.rate) srow(g.rate + '%対象 ' + U.yen(g.exclusive) + ' の消費税', U.yen(g.tax));
      else srow('消費税対象外', U.yen(g.exclusive));
    });
    srow('合計（税込）', U.yen(r.inclusive));
    if (r.withholding) {
      srow('源泉徴収税額（' + U.yen(r.exclusive) + ' × ' + (r.exclusive > 1000000 ? '10.21%/20.42%' : '10.21%') + '）', '−' + U.yen(r.withholding));
      srow(W.net, U.yen(r.due));
    }
    sum.appendChild(sb); s.appendChild(sum);
    if (v('f-bank')) s.appendChild(el('div', { class: 'inv-note' }, [txt('strong', '', W.bank), document.createElement('br'), document.createTextNode(v('f-bank'))]));
    if (v('f-note')) s.appendChild(el('div', { class: 'inv-note' }, [txt('strong', '', '備考'), document.createElement('br'), document.createTextNode(v('f-note'))]));
  }

  function save() {
    var data = { items: readItems(), taxMode: U.radio('taxMode'), wh: $('#f-wh').checked };
    FIELDS.forEach(function (id) { data[id] = $('#' + id).value; });
    try { localStorage.setItem(KEY, JSON.stringify(data)); $('#save-msg').textContent = 'この端末のブラウザに保存しました（外部には送信していません）。'; }
    catch (e) { $('#save-msg').textContent = '保存できませんでした（プライベートブラウズ等では保存できません）。'; }
  }
  function load() {
    var raw; try { raw = localStorage.getItem(KEY); } catch (e) { return false; }
    if (!raw) return false;
    try {
      var d = JSON.parse(raw);
      FIELDS.forEach(function (id) { if (d[id] != null) $('#' + id).value = d[id]; });
      $('#f-wh').checked = !!d.wh;
      var tm = document.querySelector('input[name=taxMode][value="' + d.taxMode + '"]'); if (tm) tm.checked = true;
      (d.items || []).forEach(addItem);
      return (d.items || []).length > 0;
    } catch (e) { return false; }
  }

  var today = U.today();
  $('#f-date').value = today;
  var dt = new Date(); var eom = new Date(dt.getFullYear(), dt.getMonth() + 2, 0);
  $('#f-due').value = eom.getFullYear() + '-' + ('0' + (eom.getMonth() + 1)).slice(-2) + '-' + ('0' + eom.getDate()).slice(-2);
  $('#f-period').value = dt.getFullYear() + '年' + (dt.getMonth() + 1) + '月分';
  if (Q) { // 有効期限は30日後
    var limit = new Date(); limit.setDate(limit.getDate() + 30);
    $('#f-due').value = limit.getFullYear() + '-' + ('0' + (limit.getMonth() + 1)).slice(-2) + '-' + ('0' + limit.getDate()).slice(-2);
    $('#f-period').value = 'ご発注後2週間';
  }
  if (!load()) {
    addItem({ name: 'Webサイト修正作業', qty: 1, unitPrice: 50000, rate: 10 });
    addItem({ name: '打ち合わせ用 茶菓子', qty: 2, unitPrice: 540, rate: 8 });
  }

  $('#inv-form').addEventListener('input', render);
  $('#inv-form').addEventListener('change', render);
  $('#add-item').addEventListener('click', function () { addItem(); render(); var last = itemsBox.lastElementChild; if (last) last.querySelector('input').focus(); });
  $('#save').addEventListener('click', save);
  $('#clear').addEventListener('click', function () {
    try { localStorage.removeItem(KEY); } catch (e) {}
    $('#save-msg').textContent = '保存データを消去しました。';
  });
  $('#print').addEventListener('click', function () {
    var no = $('#f-no').value.replace(/[\\/:*?"<>|]/g, '');
    var old = document.title;
    document.title = W.doc + '_' + no + '_' + ($('#f-to').value || '').replace(/[\\/:*?"<>|]/g, ''); // PDFの既定ファイル名になる
    window.print();
    setTimeout(function () { document.title = old; }, 500);
  });
  render();
})();
