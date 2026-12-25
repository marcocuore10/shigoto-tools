/*
 * 消費税・請求書・源泉徴収の計算ロジック（ブラウザ / Node 両対応の純粋関数）
 * - 金額はすべて「円単位の整数」で扱い、浮動小数点誤差を避けるため整数演算で計算する。
 * - 消費税の端数処理は既定で「切り捨て」（事業者が選択可。インボイス制度では
 *   1枚の請求書につき税率ごとに1回だけ端数処理する）。
 * - 源泉徴収（報酬・料金等, 所得税＋復興特別所得税）:
 *     100万円以下の部分 10.21% / 100万円超の部分 20.42%、1円未満切り捨て。
 *   出典: 国税庁 No.2795「源泉徴収が必要な報酬・料金等とは」
 *   令和8年度改正で2027年1月以降は 所得税＋防衛特別所得税(1%)＋復興特別所得税(1.1%) になるが、
 *   合計税率は 10.21% / 20.42% のまま（国税庁パンフレット 0026005-024）。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WTax = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ROUNDERS = {
    floor: Math.floor,
    ceil: Math.ceil,
    round: function (x) { return Math.round(x); } // 四捨五入（正の数のみ扱う前提）
  };

  function toInt(v) {
    if (typeof v === 'string') v = v.replace(/[,，\s円¥￥]/g, '').replace(/[０-９．－]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
    });
    var n = Number(v);
    if (!isFinite(n)) return NaN;
    return n;
  }

  function roundBy(mode, numerator, denominator) {
    // numerator / denominator を指定方式で整数化（整数同士の割り算で誤差を避ける）
    var r = ROUNDERS[mode || 'floor'];
    if (!r) throw new Error('unknown rounding: ' + mode);
    if (mode === 'floor' || !mode) return Math.floor(numerator / denominator);
    if (mode === 'ceil') return Math.ceil(numerator / denominator);
    // 四捨五入: (2n + d) / 2d の切り捨て
    return Math.floor((2 * numerator + denominator) / (2 * denominator));
  }

  /** 税抜 → 税込。rate は 10 / 8 / 0 などの百分率整数 */
  function fromExclusive(amount, rate, rounding) {
    amount = Math.round(toInt(amount));
    var tax = roundBy(rounding, amount * rate, 100);
    return { exclusive: amount, tax: tax, inclusive: amount + tax, rate: rate };
  }

  /** 税込 → 税抜。税額 = 税込 × rate / (100 + rate) を端数処理し、税抜 = 税込 − 税額 */
  function fromInclusive(amount, rate, rounding) {
    amount = Math.round(toInt(amount));
    var tax = roundBy(rounding, amount * rate, 100 + rate);
    return { exclusive: amount - tax, tax: tax, inclusive: amount, rate: rate };
  }

  /** 源泉徴収税額（報酬・料金等）。base は源泉の対象額（消費税を区分記載していれば税抜額でよい） */
  function withholding(base) {
    base = Math.floor(toInt(base));
    if (!(base > 0)) return 0;
    if (base <= 1000000) return Math.floor(base * 1021 / 10000);
    return Math.floor(((base - 1000000) * 2042 + 1000000 * 1021) / 10000);
  }

  /** 手取り（源泉控除後）から必要な額面（源泉対象額）を逆算。最小の額面を返す */
  function grossFromNet(net) {
    net = Math.ceil(toInt(net));
    if (!(net > 0)) return 0;
    var g = net <= 1000000 - 102100
      ? Math.floor(net * 10000 / (10000 - 1021))
      : Math.floor((net * 10000 - 1000000 * 1021) / (10000 - 2042));
    g = Math.max(0, g - 3);
    while (g - withholding(g) < net) g++;
    while (g > 0 && (g - 1) - withholding(g - 1) >= net) g--;
    return g;
  }

  /**
   * 請求書の集計。インボイス（適格請求書）の要件に合わせ、税率ごとに合計してから1回だけ端数処理する。
   * items: [{ qty, unitPrice, rate }]  rate: 10 | 8 | 0（0 = 非課税/不課税/対象外）
   * opts: { taxMode: 'exclusive'|'inclusive', rounding: 'floor'|'round'|'ceil', withholding: bool }
   */
  function invoice(items, opts) {
    opts = opts || {};
    var mode = opts.taxMode === 'inclusive' ? 'inclusive' : 'exclusive';
    var groups = {};
    var lines = (items || []).map(function (it) {
      var qty = toInt(it.qty), price = toInt(it.unitPrice);
      if (!isFinite(qty)) qty = 0;
      if (!isFinite(price)) price = 0;
      // 明細金額は1円未満を四捨五入（数量に小数を許容するため）
      var amount = Math.round(qty * price * 1000) / 1000;
      amount = Math.round(amount);
      var rate = Number(it.rate) || 0;
      groups[rate] = (groups[rate] || 0) + amount;
      return { name: it.name || '', qty: qty, unitPrice: price, rate: rate, amount: amount };
    });
    var byRate = Object.keys(groups).map(Number).sort(function (a, b) { return b - a; }).map(function (rate) {
      var r = mode === 'exclusive'
        ? fromExclusive(groups[rate], rate, opts.rounding)
        : fromInclusive(groups[rate], rate, opts.rounding);
      return r;
    });
    var exclusive = 0, tax = 0, inclusive = 0;
    byRate.forEach(function (r) { exclusive += r.exclusive; tax += r.tax; inclusive += r.inclusive; });
    var wh = opts.withholding ? withholding(exclusive) : 0;
    return {
      lines: lines, byRate: byRate, exclusive: exclusive, tax: tax, inclusive: inclusive,
      withholding: wh, due: inclusive - wh, taxMode: mode
    };
  }

  /** 適格請求書発行事業者の登録番号の形式チェック（T + 13桁の数字） */
  function isRegistrationNumber(s) {
    return /^T\d{13}$/.test(String(s || '').trim().replace(/[Ｔｔt]/, 'T').replace(/[-\s]/g, ''));
  }

  /**
   * プラットフォーム手数料差引後の手取り（概算）。
   * feeRate は税込の百分率（例: 22 / 16.5）。手数料は1円未満切り捨ての概算。
   * opts: { transferFee: 振込手数料(円), withholding: bool（発注者が源泉する場合）}
   */
  function platformNet(price, feeRate, opts) {
    opts = opts || {};
    price = Math.round(toInt(price));
    if (!(price > 0)) price = 0;
    var fee = Math.floor(price * Math.round(feeRate * 1000) / 100000);
    var wh = opts.withholding ? withholding(price) : 0;
    var transfer = Math.max(0, Math.round(toInt(opts.transferFee || 0)) || 0);
    var net = price - fee - wh - transfer;
    return { price: price, fee: fee, withholding: wh, transferFee: transfer, net: net,
      ratio: price ? net / price : 0 };
  }

  /** 目標手取りを得るのに必要な販売価格（最小の整数）を逆算 */
  function priceForNet(targetNet, feeRate, opts) {
    targetNet = Math.ceil(toInt(targetNet));
    if (!(targetNet > 0)) return 0;
    // net(p) はほぼ単調増加（端数で±1揺れる）ため、二分探索の後に近傍を線形確認する
    var lo = 0, hi = targetNet * 4 + 1000 + Math.max(0, Math.round(toInt(opts && opts.transferFee || 0)) || 0);
    while (lo < hi) {
      var mid = Math.floor((lo + hi) / 2);
      if (platformNet(mid, feeRate, opts).net >= targetNet) hi = mid; else lo = mid + 1;
    }
    var p = lo;
    for (var c = Math.max(0, lo - 5); c < lo; c++) {
      if (platformNet(c, feeRate, opts).net >= targetNet) { p = c; break; }
    }
    return p;
  }

  return {
    toInt: toInt, roundBy: roundBy, fromExclusive: fromExclusive, fromInclusive: fromInclusive,
    withholding: withholding, grossFromNet: grossFromNet, invoice: invoice,
    isRegistrationNumber: isRegistrationNumber, platformNet: platformNet, priceForNet: priceForNet
  };
});
