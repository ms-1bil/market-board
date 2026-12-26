// 지표 계산. 페이지와 build.mjs가 같이 씁니다. rows = [날짜, 시가, 고가, 저가, 종가, 거래량]
(function (root) {
  const RULES = {
    panic: { b: 2, k: 15, cci: -130, rsi: 28 },   // 100일선 아래
    dip: { b: 12, k: 22, cci: -100, rsi: 36 },    // 100일선 위
    sell: { b: 96, k: 88, cci: 140, rsi: 75 },
    low20: 15, buyCool: 20, sellCool: 10, sellNeed: 3,
    macro: { vix: 22, dxy: 106, tnx: 5 },
    split: [5, 3], step2: 0.9, atrStop: 0.5, volMin: 1.2, buyView: 65, avoidView: 35
  };
  const nan = n => Array(n).fill(NaN);
  const roll = (x, n, f) => x.map((_, i) => (i < n - 1 ? NaN : f(x.slice(i - n + 1, i + 1), i)));
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
  const sma = (x, n) => roll(x, n, mean);
  const clip = x => Math.max(0, Math.min(100, x));
  function wilder(x, n) { // x[0]부터 유효한 배열
    const o = nan(n - 1); let a = mean(x.slice(0, n)); o.push(a);
    for (let i = n; i < x.length; i++) { a = (a * (n - 1) + x[i]) / n; o.push(a); }
    return o;
  }
  function rsi(c, n = 14) {
    if (c.length <= n) return nan(c.length);
    const d = c.slice(1).map((v, i) => v - c[i]);
    const u = wilder(d.map(v => Math.max(v, 0)), n), w = wilder(d.map(v => Math.max(-v, 0)), n);
    return [NaN, ...u.map((v, i) => (Number.isNaN(v) ? NaN : w[i] === 0 ? 100 : 100 - 100 / (1 + v / w[i])))];
  }
  function indicators(rows) {
    const [h, l, c, v] = [2, 3, 4, 5].map(k => rows.map(r => r[k]));
    const ma = {}; for (const n of [5, 20, 60, 100]) ma[n] = sma(c, n);
    const sd = roll(c, 20, a => { const m = mean(a); return Math.sqrt(mean(a.map(z => (z - m) ** 2))); });
    const up = ma[20].map((m, i) => m + 2 * sd[i]), lo = ma[20].map((m, i) => m - 2 * sd[i]);
    const hh = n => roll(h, n, a => Math.max(...a)), ll = n => roll(l, n, a => Math.min(...a));
    const h14 = hh(14), l14 = ll(14), h20 = hh(20), l20 = ll(20);
    const tp = rows.map(r => (r[2] + r[3] + r[4]) / 3);
    const cci = roll(tp, 20, a => { const m = mean(a), d = mean(a.map(z => Math.abs(z - m))); return (a[19] - m) / (0.015 * d); });
    const tr = rows.slice(1).map((r, i) => Math.max(r[2], c[i]) - Math.min(r[3], c[i]));
    return {
      c, h, l, v, ma, up, lo, h20, l20, cci,
      b: c.map((z, i) => 100 * (z - lo[i]) / (up[i] - lo[i])),
      k: c.map((z, i) => 100 * (z - l14[i]) / (h14[i] - l14[i])),
      rsi: rsi(c), atr: tr.length >= 14 ? [NaN, ...wilder(tr, 14)] : nan(c.length),
      pos20: c.map((z, i) => 100 * (z - l20[i]) / (h20[i] - l20[i])), v20: sma(v, 20)
    };
  }
  const KEYS = ['b', 'k', 'cci', 'rsi'];
  const buyHits = (I, i) => { const t = I.c[i] >= I.ma[100][i] ? RULES.dip : RULES.panic; return KEYS.map(k => I[k][i] <= t[k]); };
  const sellHits = (I, i) => KEYS.map(k => I[k][i] >= RULES.sell[k]);
  const count = a => a.filter(Boolean).length;
  function signals(rows, I) {
    const out = []; let lb = -999, ls = -999;
    for (let i = 99; i < rows.length; i++) {
      if (count(buyHits(I, i)) === 4 && I.pos20[i] <= RULES.low20 && i - lb > RULES.buyCool) {
        lb = i; out.push({ i, side: 'buy', kind: I.c[i] >= I.ma[100][i] ? '눌림' : '패닉' });
      }
      if (count(sellHits(I, i)) >= RULES.sellNeed && i - ls > RULES.sellCool) { ls = i; out.push({ i, side: 'sell', kind: '과열' }); }
    }
    for (const s of out) {
      s.date = rows[s.i][0]; s.price = I.c[s.i];
      s.after = s.i + 20 < rows.length ? I.c[s.i + 20] / s.price - 1 : null;
    }
    return out;
  }
  const isoWeek = s => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 3 - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
  function weekly(rows) {
    const out = [], key = [];
    for (const r of rows) {
      const k = isoWeek(r[0]), t = out[out.length - 1];
      if (key[key.length - 1] !== k) { key.push(k); out.push([...r]); }
      else { t[0] = r[0]; t[2] = Math.max(t[2], r[2]); t[3] = Math.min(t[3], r[3]); t[4] = r[4]; t[5] += r[5]; }
    }
    return out;
  }
  // 좌우 3일보다 높은 고점. 오른쪽 3일이 지나야 확정됩니다.
  function pivots(h, q = 3) {
    const o = [];
    for (let i = q; i < h.length - q; i++) if (h[i] === Math.max(...h.slice(i - q, i + q + 1))) o.push(i);
    return o;
  }
  function levels(rows, I) {
    const n = rows.length - 1, c = I.c[n];
    const above = pivots(I.h).filter(i => i > n - 60 && I.h[i] > c).map(i => I.h[i]);
    const buy1 = I.lo[n], buy2 = buy1 * RULES.step2, stop = buy2 - RULES.atrStop * I.atr[n];
    const fromPivot = above.length > 0;
    let t1 = fromPivot ? Math.min(...above) : I.up[n], t2 = I.h20[n];
    if (t2 < t1) [t1, t2] = [t2, t1];
    const [w1, w2] = RULES.split, avg = (buy1 * w1 + buy2 * w2) / (w1 + w2);
    return { buy1, buy2, stop, t1, t2, avg, fromPivot, rr: (t1 - avg) / (avg - stop), rrNow: (t1 - c) / (c - stop), risk: 1 - stop / avg };
  }
  // 종가가 1차 매수가와 1차 목표가 중 어디에 가까운지. 0이면 매수가, 1이면 목표가에 닿은 것이고 0.5가 한가운데입니다.
  function near(rows) {
    const r = rows.slice(-300); if (r.length < 21) return null;
    const I = indicators(r), L = levels(r, I), c = I.c[r.length - 1], b = L.buy1, t = L.t1;
    if (!(b > 0 && t > b && L.stop < b)) return null;
    const d = Math.abs(c - b);
    return { c, buy: b, target: t, stop: L.stop, at: c >= t ? c / t : d / (d + t - c), flat: t / b - 1 < .01 };
  }
  // 변동성지수가 없는 시장용: 최근 20거래일 수익률의 표준편차(연율, %)
  function realized(rows, n = 20) {
    const r = rows.map((x, i) => i ? Math.log(x[1] / rows[i - 1][1]) : 0), o = [];
    for (let i = n; i < rows.length; i++) { const a = r.slice(i - n + 1, i + 1), m = mean(a); o.push([rows[i][0], 100 * Math.sqrt(252 * mean(a.map(v => (v - m) ** 2)))]); }
    return o;
  }
  function fearGreed(ixic, vxn, width = .15) {
    const V = new Map(vxn), d = ixic.filter(r => V.has(r[0])), c = d.map(r => r[1]), x = d.map(r => V.get(r[0]));
    const m125 = sma(c, 125), m200 = sma(c, 200), x50 = sma(x, 50), r = rsi(c), hi = roll(c, 252, a => Math.max(...a));
    const band = (z, w) => clip(50 + 50 * z / w), out = [];
    for (let i = 251; i < c.length; i++) {
      const p = [band(c[i] / m125[i] - 1, .10), band(1 - x[i] / x50[i], width), clip((r[i] - 30) / 40 * 100),
        clip(100 * (1 + (c[i] / hi[i] - 1) / .15)), band(c[i] / c[i - 20] - 1, .08), band(c[i] / m200[i] - 1, .15)];
      out.push({ date: d[i][0], parts: p, score: mean(p) });
    }
    return out;
  }
  const fgName = s => (s < 25 ? '극단적 공포' : s < 45 ? '공포' : s <= 55 ? '중립' : s < 75 ? '탐욕' : '극단적 탐욕');
  // 시장 경고 4개. 종목 화면의 '시장 환경' 점수와 첫 화면이 같은 식을 씁니다.
  function warnings(D) {
    const M = RULES.macro, w = weekly(D.ixic.map(r => [r[0], r[1], r[1], r[1], r[1], 0])).map(r => r[4]), nw20 = sma(w, 20).pop(), ix = D.ixic[D.ixic.length - 1][1], x = D.macro;
    return { nw20, ix, on: [x.vix.close >= M.vix, x.dxy.close >= M.dxy, x.tnx.close >= M.tnx, ix < nw20] };
  }
  function analyze(D) {
    const rows = D.stock.rows, I = indicators(rows), n = rows.length - 1, c = I.c[n], L = levels(rows, I);
    const w = weekly(rows), wc = w.map(r => r[4]), w20 = sma(wc, 20), wn = wc.length - 1;
    const { nw20, ix, on: warn } = warnings(D);
    const above = c >= I.ma[100][n], buy = buyHits(I, n), sell = sellHits(I, n), t = above ? RULES.dip : RULES.panic;
    const trend = [c > I.ma[20][n], c > I.ma[60][n], c > I.ma[100][n], I.ma[20][n] > I.ma[60][n], c > w20[wn]];
    let uv = 0, tv = 0; for (let i = Math.max(1, n - 19); i <= n; i++) { tv += I.v[i]; if (I.c[i] > I.c[i - 1]) uv += I.v[i]; }
    let pv = 0, vv = 0; for (let i = Math.max(0, n - 59); i <= n; i++) { pv += (I.h[i] + I.l[i] + I.c[i]) / 3 * I.v[i]; vv += I.v[i]; }
    const views = [
      { name: '추세', s: 20 * count(trend), why: `추세 확인 5개 중 ${count(trend)}개 충족` },
      { name: '역추세', s: mean(KEYS.map(k => clip(100 * (RULES.sell[k] - I[k][n]) / (RULES.sell[k] - t[k])))), why: '네 지표가 매수선에 가까울수록 높음' },
      { name: '거래량', s: 100 * uv / tv, why: '최근 20일 거래량 중 오른 날의 비중' },
      { name: '시장 환경', s: 100 - 25 * count(warn), why: `시장 경고 4개 중 ${count(warn)}개 켜짐` }];
    for (const v of views) v.tag = v.s >= RULES.buyView ? '매수 우위' : v.s < RULES.avoidView ? '회피' : '대기';
    let fake = false;
    for (let i = Math.max(20, n - 4); i <= n; i++) { const p = Math.max(...I.h.slice(i - 20, i)); if (I.h[i] > p && I.c[i] < p) fake = true; }
    const nb = count(buy), ns = count(sell), ready = nb === 4 && I.pos20[n] <= RULES.low20;
    const state = ns >= RULES.sellNeed ? 'sell' : ready ? 'buy' : above ? 'dipwait' : 'wait';
    return { rows, I, n, c, young: !(I.ma[100][n] > 0), prev: I.c[n - 1], L, above, buy, sell, nb, ns, t, state, warn, nw20, ix, trend, views,
      score: mean(views.map(v => v.s)), w20: w20[wn], w20slope: w20[wn] / w20[wn - 4] - 1, vwap: pv / vv, fake,
      rebound: c / I.l20[n] - 1, volx: I.v[n] / I.v20[n], sig: signals(rows, I), fg: fearGreed(D.ixic, D.vxn) };
  }
  const api = { RULES, KEYS, indicators, signals, weekly, pivots, levels, near, warnings, realized, fearGreed, fgName, analyze, sma, rsi };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Calc = api;
})(typeof self !== 'undefined' ? self : this);
