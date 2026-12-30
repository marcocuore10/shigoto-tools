/*
 * 印紙税額の判定（ブラウザ / Node 両対応の純粋関数）
 * 出典（国税庁タックスアンサー 令和8年4月1日現在）:
 *   No.7140/7141 印紙税額の一覧表、No.7105 受取書、No.7108 軽減措置、No.7124 消費税額等の区分記載、No.7125 営業に関しない受取書
 *   軽減措置は令和9年3月31日まで。令和12年3月31日への延長は令和9年度税制改正で示されたが法律は未成立（2026-12-30 確認）。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WStamp = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var M = 10000, OKU = 100000000, INF = Infinity;
  /* 各表は [上限額（以下）, 税額] */
  var TRANSFER = [[10 * M, 200], [50 * M, 400], [100 * M, 1000], [500 * M, 2000], [1000 * M, 10000], [5000 * M, 20000], [OKU, 60000], [5 * OKU, 100000], [10 * OKU, 200000], [50 * OKU, 400000], [INF, 600000]];
  var CONTRACT = [[100 * M, 200], [200 * M, 400], [300 * M, 1000], [500 * M, 2000], [1000 * M, 10000], [5000 * M, 20000], [OKU, 60000], [5 * OKU, 100000], [10 * OKU, 200000], [50 * OKU, 400000], [INF, 600000]];
  var TRANSFER_REDUCED = [[10 * M, 200], [50 * M, 200], [100 * M, 500], [500 * M, 1000], [1000 * M, 5000], [5000 * M, 10000], [OKU, 30000], [5 * OKU, 60000], [10 * OKU, 160000], [50 * OKU, 320000], [INF, 480000]];
  var CONTRACT_REDUCED = [[100 * M, 200], [200 * M, 200], [300 * M, 500], [500 * M, 1000], [1000 * M, 5000], [5000 * M, 10000], [OKU, 30000], [5 * OKU, 60000], [10 * OKU, 160000], [50 * OKU, 320000], [INF, 480000]];
  var RECEIPT = [[100 * M, 200], [200 * M, 400], [300 * M, 600], [500 * M, 1000], [1000 * M, 2000], [2000 * M, 4000], [3000 * M, 6000], [5000 * M, 10000], [OKU, 20000], [2 * OKU, 40000], [3 * OKU, 60000], [5 * OKU, 100000], [10 * OKU, 150000], [INF, 200000]];
  var REDUCED_END = '2027-03-31';

  function lookup(table, amount) {
    for (var i = 0; i < table.length; i++) if (amount <= table[i][0]) return table[i][1];
  }

  /**
   * opts: { type: 'receipt'|'receipt-other'|'work'|'construction'|'transfer'|'loan'|'basic',
   *         amount: 記載金額（円。記載なしは null）, ctax: 区分記載された消費税額（円）,
   *         electronic: bool, card: bool（カード利用の旨を記載した領収書）, nonBusiness: bool,
   *         date: 作成日 'YYYY-MM-DD' }
   * loan = 土地の賃貸借・金銭消費貸借・運送（第1号のその他）
   * 戻り値: { tax, base, label, notes[] }
   */
  function judge(o) {
    var type = o.type, notes = [];
    var labels = { receipt: '第17号の1文書（売上代金の受取書）', 'receipt-other': '第17号の2文書（売上代金以外の受取書）', work: '第2号文書（請負に関する契約書）', construction: '第2号文書（建設工事の請負）', transfer: '第1号文書（不動産等の譲渡）', loan: '第1号文書（土地の賃貸借・消費貸借・運送）', basic: '第7号文書（継続的取引の基本となる契約書）' };
    if (!labels[type]) throw new Error('unknown type: ' + type);
    var isReceipt = type === 'receipt' || type === 'receipt-other';
    var amount = o.amount == null || o.amount === '' ? null : Math.floor(Number(o.amount));
    if (amount !== null && !(amount >= 0)) return null;
    var r = { tax: 0, base: amount, label: labels[type], notes: notes };

    if (o.electronic) { notes.push('PDFのメール送信など電子データでの交付は、紙の文書を作らないため印紙は不要です。紙を交付した場合は判定が変わります。'); return r; }
    if (isReceipt && o.nonBusiness) { notes.push('営業に関しない受取書は非課税です。'); return r; }
    if (isReceipt && o.card) { notes.push('クレジットカード払いで、その旨を領収書に書いた場合は、金銭の受取書に当たらず印紙は不要です。'); return r; }
    if (type === 'basic') {
      r.tax = 4000; r.base = null;
      notes.push('契約期間が3か月以内で更新の定めがないものは、第7号文書から除かれます。ほかの号にも当たる場合は、扱いが変わることがあります。');
      return r;
    }

    var ctax = Math.floor(Number(o.ctax) || 0);
    if (amount !== null && ctax > 0 && ctax < amount && (type === 'receipt' || type === 'work' || type === 'construction' || type === 'transfer')) {
      amount -= ctax; r.base = amount;
      notes.push('区分記載した消費税額は記載金額に含めずに判定しています（課税事業者の場合）。');
    }

    if (amount === null) { r.tax = 200; notes.push('金額の記載がない場合の税額です。'); return r; }

    if (isReceipt) {
      if (amount < 50000) { notes.push('5万円未満の受取書は非課税です。'); return r; }
      r.tax = type === 'receipt' ? lookup(RECEIPT, amount) : 200;
      return r;
    }

    if (amount < 10000) { notes.push('1万円未満の契約書は非課税です（ほかの号にも当たる文書などは例外があります）。'); return r; }
    if (type === 'loan') { r.tax = lookup(TRANSFER, amount); return r; }

    var normal = type === 'transfer' ? TRANSFER : CONTRACT;
    r.tax = lookup(normal, amount);
    if (type === 'transfer' || type === 'construction') {
      var reduced = lookup(type === 'transfer' ? TRANSFER_REDUCED : CONTRACT_REDUCED, amount);
      if (reduced < r.tax) {
        if (!o.date || o.date <= REDUCED_END) {
          r.tax = reduced; notes.push('軽減措置（2027年3月31日までに作成する契約書）を適用した税額です。');
        } else {
          notes.push('2027年4月以降の軽減措置は、3年延長の方針が示されていますが法律は未成立です。成立すれば ' + reduced.toLocaleString('ja-JP') + '円になる見込みです。表示は本則の税額です。');
        }
      }
    }
    return r;
  }

  return { judge: judge, tables: { TRANSFER: TRANSFER, CONTRACT: CONTRACT, TRANSFER_REDUCED: TRANSFER_REDUCED, CONTRACT_REDUCED: CONTRACT_REDUCED, RECEIPT: RECEIPT } };
});
