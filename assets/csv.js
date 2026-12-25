/*
 * CSV/TSV の解析・整形・重複チェック。ブラウザ / Node 両対応。
 * - RFC 4180 準拠（ダブルクォート内のカンマ・改行・"" エスケープに対応）
 * - 区切り文字はカンマ / タブ / セミコロンを自動判定
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WCsv = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function detectDelimiter(text) {
    var firstLine = String(text).split(/\r?\n/)[0] || '';
    var cands = [',', '\t', ';'], best = ',', bestN = -1;
    cands.forEach(function (c) {
      var n = firstLine.split(c).length - 1;
      if (n > bestN) { best = c; bestN = n; }
    });
    return best;
  }

  function parse(text, delimiter) {
    text = String(text || '').replace(/^\uFEFF/, '');
    var d = delimiter || detectDelimiter(text);
    var rows = [], row = [], field = '', i = 0, q = false, n = text.length;
    while (i < n) {
      var c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          q = false; i++; continue;
        }
        field += c; i++; continue;
      }
      if (c === '"' && field === '') { q = true; i++; continue; }
      if (c === d) { row.push(field); field = ''; i++; continue; }
      if (c === '\r') { i++; continue; }
      if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }
      field += c; i++;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    // 末尾の完全な空行を除去
    while (rows.length && rows[rows.length - 1].every(function (v) { return v === ''; })) rows.pop();
    return { rows: rows, delimiter: d };
  }

  function escapeField(v, d) {
    v = v == null ? '' : String(v);
    if (v.indexOf('"') >= 0 || v.indexOf(d) >= 0 || /[\r\n]/.test(v) || /^\s|\s$/.test(v)) {
      return '"' + v.replace(/"/g, '""') + '"';
    }
    return v;
  }
  function stringify(rows, delimiter) {
    var d = delimiter || ',';
    return rows.map(function (r) { return r.map(function (v) { return escapeField(v, d); }).join(d); }).join('\r\n');
  }

  /**
   * 比較用キーの正規化
   * opts: { trim, nfkc (全角英数・半角カナ等を統一), ignoreCase, ignoreSpaces }
   */
  function normalize(v, opts) {
    v = v == null ? '' : String(v);
    opts = opts || {};
    if (opts.nfkc && v.normalize) v = v.normalize('NFKC');
    if (opts.trim) v = v.trim();
    if (opts.ignoreSpaces) v = v.replace(/[\s\u3000]+/g, '');
    if (opts.ignoreCase) v = v.toLowerCase();
    return v;
  }

  /**
   * 重複チェック
   * rows: データ行（ヘッダーを除く）, cols: キー列のインデックス配列（空なら全列）
   * 戻り値: { groups: [{key, indexes:[...]}], dupIndexes: Set相当の配列, firstIndexes }
   */
  function findDuplicates(rows, cols, opts) {
    var map = {}, order = [];
    rows.forEach(function (r, i) {
      var c = cols && cols.length ? cols : r.map(function (_, j) { return j; });
      var k = JSON.stringify(c.map(function (j) { return normalize(r[j], opts); }));
      if (!map[k]) { map[k] = []; order.push(k); }
      map[k].push(i);
    });
    var groups = [], dup = [];
    order.forEach(function (k) {
      if (map[k].length > 1) {
        groups.push({ key: JSON.parse(k), indexes: map[k] });
        map[k].slice(1).forEach(function (i) { dup.push(i); });
      }
    });
    dup.sort(function (a, b) { return a - b; });
    return { groups: groups, dupIndexes: dup };
  }

  /** 重複を除去（最初の行を残す） */
  function dedupe(rows, cols, opts) {
    var dup = {};
    findDuplicates(rows, cols, opts).dupIndexes.forEach(function (i) { dup[i] = true; });
    return rows.filter(function (_, i) { return !dup[i]; });
  }

  /** 整形: セル前後の空白除去 / NFKC / 空行除去 / 列数をそろえる */
  function clean(rows, opts) {
    opts = opts || {};
    var out = rows.map(function (r) {
      return r.map(function (v) {
        if (opts.nfkc && v.normalize) v = v.normalize('NFKC');
        if (opts.trim) v = v.replace(/^[\s\u3000]+|[\s\u3000]+$/g, '');
        return v;
      });
    });
    if (opts.removeEmpty) out = out.filter(function (r) { return r.some(function (v) { return v !== ''; }); });
    if (opts.padColumns) {
      var w = out.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
      out = out.map(function (r) { while (r.length < w) r.push(''); return r; });
    }
    return out;
  }

  return { parse: parse, stringify: stringify, detectDelimiter: detectDelimiter, normalize: normalize,
    findDuplicates: findDuplicates, dedupe: dedupe, clean: clean };
});
