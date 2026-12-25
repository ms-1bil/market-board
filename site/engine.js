// 규칙 계산기. 규칙(R)과 보유, 장부(B)는 사용자가 불러온 파일에서만 오고, 시세(M)는 data.json에서 옵니다.
(function (root) {
  const sum = a => a.reduce((s, v) => s + v, 0), clamp0 = v => Math.max(0, v);
  const stageOf = (R, v) => [...R.stages].reverse().find(s => v >= s.min);
  // 여러 요청을 비율대로 나누되, 각 요청액은 넘기지 않습니다.
  function prorate(reqs, room) {
    let left = clamp0(room), open = reqs.filter(r => r.amt > 0), out = new Map(reqs.map(r => [r, 0]));
    if (sum(open.map(r => r.amt)) <= left) { for (const r of open) out.set(r, r.amt); return reqs.map(r => out.get(r)); }
    while (open.length && left > 1e-9) {
      const w = sum(open.map(r => r.w)), full = open.filter(r => left * r.w / w >= r.amt - out.get(r) - 1e-9);
      if (!full.length) { for (const r of open) out.set(r, out.get(r) + left * r.w / w); break; }
      for (const r of full) { left -= r.amt - out.get(r); out.set(r, r.amt); }
      open = open.filter(r => !full.includes(r));
    }
    return reqs.map(r => out.get(r));
  }
  // 당일 누적 한도. 전량을 쓰는 단계에서도 규칙이 정한 최소 비율은 남깁니다.
  function limitOf(R, use, base, used, port, cash) {
    if (use < 1) return base * use;
    return Math.min(base, used + clamp0(cash - R.minCash * port));
  }
  const tierBudget = (R, limit, sym) => limit * R.groups.core * R.core.claim[sym] / 3;
  const shiftMonths = (d, m) => { const [y, mo, da] = d.split('-').map(Number), t = new Date(Date.UTC(y, mo - 1 - m, 1)), l = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); t.setUTCDate(Math.min(da, l)); return t.toISOString().slice(0, 10); };
  const daysBefore = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10);
  const lastOn = (s, d) => { let r = null; for (const x of s) { if (x[0] > d) break; r = x; } return r; };
  // 52주 장중 고점 (365일)
  function high52(rows, d) { const from = daysBefore(d, 365); let m = null; for (const r of rows) if (r[0] >= from && r[0] <= d && (!m || r[2] > m[1])) m = [r[0], r[2]]; return m; }
  function timeline(R, M, asOf) {
    const V = new Map(M.vix), T = M.tnx, S = M.spx, L = R.dlock, out = []; let lock = false, low = 0;
    for (const [d, s] of S) {
      if (d > asOf) break; const v = V.get(d); if (v == null) continue;
      const y = lastOn(T, d)?.[1] ?? null, p = lastOn(S, shiftMonths(d, R.slow.months)), r3 = p ? s / p[1] - 1 : null;
      low = v <= L.offVix ? low + 1 : 0;
      if (lock) { if ((y != null && y <= L.offY) || low >= L.offDays) lock = false; }
      else if (y != null && y >= L.onY && v >= L.onVix) lock = true;
      out.push({ d, vix: v, y, spx: s, r3, stage: stageOf(R, v).id, slow: v < R.slow.vixBelow && r3 != null && r3 <= R.slow.drop, lock, lockLow: lock ? low : 0 });
    }
    return out;
  }
  function phaseState(R, TL, ph) {
    if (!ph?.opened) return { open: false, count: 0 };
    let n = 0, closed = null, firstE = null, peak = 'A';
    for (const t of TL) {
      if (t.d < ph.opened) continue;
      n = t.vix < R.phase.closeVix ? n + 1 : 0;
      if (t.stage > peak) peak = t.stage;
      if (t.stage === 'E' && !firstE) firstE = t.d;
      if (n >= R.phase.closeDays && !t.slow) { closed = t.d; break; }
    }
    return { open: !closed, count: n, closed, firstE, peak };
  }
  // 첫 묶음 종목의 타점. 1차와 예외는 52주 고점, 2·3차는 규칙에 적힌 고점을 씁니다.
  function coreLines(R, sym, roll, lock, ver) {
    const t = lock ? R.core.lockTiers : R.core.tiers;
    return [roll * (1 - t[0]), ver * (1 - t[1]), ver * (1 - t[2])];
  }
  function run(R, M, B, asOfIn) {
    const asOf = asOfIn || M.asOf, TL = timeline(R, M, asOf), now = TL[TL.length - 1], st = R.stages.find(s => s.id === now.stage);
    const px = {}, miss = [];
    for (const s in M.px) { const r = lastOn(M.px[s].rows, asOf); if (r) px[s] = { date: r[0], c: r[4] ?? r[1], cur: M.px[s].cur }; }
    const fx = lastOn(M.krw, asOf), usd = s => px[s] ? (px[s].cur === 'KRW' ? px[s].c / fx[1] : px[s].c) : null;
    // 보유 평가
    const H = B.holdings.filter(h => h.qty > 0).map(h => { const p = usd(h.sym), a = R.assets[h.sym] || { n: h.sym, g: 'etc' }; if (p == null) miss.push(h.sym); return { ...h, a, p, val: p == null ? 0 : p * h.qty, date: px[h.sym]?.date }; });
    const port = sum(H.map(h => h.val)), val = s => sum(H.filter(h => h.sym === s).map(h => h.val)), by = f => sum(H.filter(f).map(h => h.val));
    for (const h of H) h.w = port ? h.val / port : 0;
    const CASH = R.cashSym, cash = val(CASH), tech = by(h => h.a.tech);
    const W = { port, cash, sgov: cash / port, tech: tech / port, techAlt: (tech + val(R.techAltSym)) / port, shield: by(h => h.a.g === 'shield') / port, infra: by(h => h.a.g === 'infra') / port, korea: by(h => h.a.kr) / port };
    W.top = H.filter(h => !h.a.fund).sort((a, b) => b.val - a.val).slice(0, 3);
    // 국면과 장부
    const P = B.phase || {}, PS = phaseState(R, TL, P), base = PS.open ? P.base : cash;
    const led = PS.open ? B.ledger.filter(e => e.date >= P.opened && e.date <= (asOfIn ? B.ledgerTo || asOf : '9999') && (e.cls === 'reg' || e.cls === 'e86') && e.side !== 'sell') : [];
    const amt = e => e.qty * e.price, used = sum(led.map(amt));
    const grp = s => R.core.claim[s] ? 'core' : R.shield.items[s] ? 'shield' : R.semi.items[s] ? 'semi' : null;
    const slow = now.slow, use = st.use || (slow ? R.slow.use : 0), pend = P.pending || 0;
    const L = limitOf(R, use, base, used, port, cash), third = base * R.stages[2].use, calcL = use ? L : third;
    const table = ['C', 'D', 'E'].map(id => { const s = R.stages.find(x => x.id === id), lim = limitOf(R, s.use, base, used, port, cash); return { id, limit: lim, avail: clamp0(lim - used - pend) }; });
    const totalAvail = use ? clamp0(L - used - pend) : 0;
    const gUsed = { core: 0, shield: 0, semi: 0 }; for (const e of led) { const g = grp(e.sym); if (g) gUsed[g] += amt(e); }
    const gCap = { core: calcL * R.groups.core, shield: calcL * R.groups.shield, semi: calcL * R.groups.semi };
    const fixed = PS.open ? P.fixed || {} : {};
    // 종목별 차수
    const items = [];
    const day = d => TL.find(t => t.d === d);
    for (const s in R.core.claim) {
      const rows = M.px[s].rows, h = high52(rows, asOf), c = px[s].c, v = R.core.verified[s];
      const ln = coreLines(R, s, h[1], now.lock, v.v), alt = coreLines(R, s, h[1], now.lock, v.alt);
      const tiers = ln.map((p, i) => ({ k: i + 1, line: p, alt: alt[i], hit: i === 2 ? c < p : c <= p, altHit: i === 2 ? c < alt[i] : c <= alt[i], budget: fixed[s + (i + 1)] ?? tierBudget(R, calcL, s), fixed: fixed[s + (i + 1)] != null, used: 0, need: i === 2 ? 'D' : 'C', ok: i === 2 ? st.id >= 'D' : st.id >= 'C' || slow }));
      const e86 = led.filter(e => e.sym === s && e.cls === 'e86'); tiers[1].used += sum(e86.map(amt));
      let r = sum(led.filter(e => e.sym === s && e.cls === 'reg').map(amt)); for (const t of tiers) { const x = Math.min(r, clamp0(t.budget - t.used)); t.used += x; r -= x; }
      let reached = tiers[0].used > 0, reachedE = reached;
      if (PS.open) for (const t of TL) { if (t.d < P.opened) continue; const q = rows.find(x => x[0] === t.d); if (!q) continue; const lim = high52(rows, t.d)[1] * (1 - (t.lock ? R.core.lockTiers[0] : R.core.tiers[0])); if (q[4] <= lim) { reached = true; if (!PS.firstE || t.d <= PS.firstE) reachedE = true; } }
      const line86 = h[1] * (1 - R.erosion.drop);
      items.push({ sym: s, g: 'core', c, date: px[s].date, high: h[1], highDate: h[0], drop: c / h[1] - 1, tiers, over: r, e86: { line: line86, hit: c <= line86, usedSlot: e86.length > 0 }, reached, released: !!PS.firstE && !reachedE, w: val(s) / port, claim: R.core.claim[s] });
    }
    for (const [g, conf] of [['shield', R.shield], ['semi', R.semi]]) for (const s in conf.items) {
      const it = conf.items[s], h = high52(M.px[s].rows, asOf), c = px[s].c, vix = it.vix || conf.vix, sh = gCap[g] * it.share;
      const tiers = [0, 1].map(i => { const p = it.abs ? it.abs[i] : h[1] * (1 - it.drop[i]); return { k: i + 1, line: p, hit: c <= p, budget: fixed[s + (i + 1)] ?? sh * conf.split[i], fixed: fixed[s + (i + 1)] != null, used: 0, needVix: vix, ok: now.vix >= vix }; });
      let r = sum(led.filter(e => e.sym === s).map(amt)); for (const t of tiers) { const x = Math.min(r, t.budget); t.used += x; r -= x; }
      items.push({ sym: s, g, c, date: px[s].date, high: h[1], highDate: h[0], drop: c / h[1] - 1, tiers, over: r, abs: !!it.abs, w: val(s) / port });
    }
    for (const it of items) for (const t of it.tiers) { t.left = clamp0(t.budget - t.used); t.done = t.budget > 0 && t.left < it.c; t.gap = t.line / it.c - 1; t.live = t.hit && t.ok && !t.done; }
    // 오늘 가능한 주문
    const cap = st.id === 'E' ? R.tech.stopE : R.tech.stop; let techRoom = clamp0(cap * port - tech), totalLeft = totalAvail;
    const single = s => clamp0(R.single.cap * port - val(s)), orders = [], core = items.filter(i => i.g === 'core');
    const freed = sum(core.filter(i => i.released).map(i => i.tiers[0].left)), pool = clamp0(gCap.core * (1 - R.core.reserve) + freed - sum(core.map(i => i.tiers[1].used + i.tiers[2].used)));
    if (use) {
      const r1 = core.filter(i => i.tiers[0].live).map(i => ({ i, t: i.tiers[0], w: i.claim, amt: i.tiers[0].left }));
      const r2 = core.flatMap(i => i.tiers.slice(1).filter(t => t.live).map(t => ({ i, t, w: i.claim, amt: t.left })));
      const fromPool = r1.filter(r => r.i.released), firm = r1.filter(r => !r.i.released), q = [...fromPool, ...r2], a = prorate(q, pool); q.forEach((r, k) => r.amt = a[k]);
      const all = [...firm, ...q], seen = {}; for (const r of all) { const m = single(r.i.sym) - (seen[r.i.sym] || 0); r.amt = Math.min(r.amt, clamp0(m)); seen[r.i.sym] = (seen[r.i.sym] || 0) + r.amt; }
      const b = prorate(all, Math.min(totalLeft, clamp0(gCap.core - gUsed.core), techRoom)); all.forEach((r, k) => { r.amt = b[k]; totalLeft -= b[k]; techRoom -= b[k]; });
      const more = (g, tech) => { const l = items.filter(i => i.g === g).flatMap(i => i.tiers.filter(t => t.live).map(t => ({ i, t, w: t.left, amt: Math.min(t.left, single(i.sym) || (R.assets[i.sym].fund ? t.left : 0)) }))); const z = prorate(l, Math.min(totalLeft, clamp0(gCap[g] - gUsed[g]), tech ? techRoom : Infinity)); l.forEach((r, k) => { r.amt = z[k]; totalLeft -= z[k]; if (tech) techRoom -= z[k]; }); return l; };
      for (const r of [...all, ...more('shield', 0), ...more('semi', 1)]) if (r.amt > 0) orders.push({ sym: r.i.sym, tier: r.t.k, amt: r.amt, c: r.i.c, art: R.arts?.[r.i.g] || '' });
    }
    // 예외 매수
    const ero = { used: sum(led.filter(e => e.cls === 'e86').map(amt)), cap: base * R.erosion.cap, active: now.vix < R.erosion.vixBelow, list: [] }; ero.left = clamp0(ero.cap - ero.used);
    if (ero.active) for (const i of core) if (i.e86.hit && !i.e86.usedSlot) {
      const m = (B.moat || {})[i.sym] || {}, t2 = i.tiers[1].fixed ? i.tiers[1].budget : tierBudget(R, third, i.sym);
      const amt = Math.min(t2 * R.erosion.part, i.tiers[1].left, ero.left, clamp0(R.tech.stop * port - tech), single(i.sym));
      const rec = [m.dual, m.n1, m.n2, m.moat, m.ok].every(Boolean);
      ero.list.push({ sym: i.sym, amt, c: i.c, line: i.e86.line, moat: m.moat || null, blocked: m.moat === '높음', rec, m });
    }
    // 한국 게이트
    const kh = M.kospi.filter(r => r[0] >= daysBefore(asOf, 365) && r[0] <= asOf), kc = kh[kh.length - 1], kHi = Math.max(...kh.map(r => r[2])), kCl = Math.max(...kh.map(r => r[4]));
    const korea = { date: kc[0], c: kc[4], hi: kHi, hiC: kCl, drop: kc[4] / kHi - 1, dropC: kc[4] / kCl - 1 }; korea.gates = R.korea.gates.filter(g => korea.drop <= -g).length; korea.gatesC = R.korea.gates.filter(g => korea.dropC <= -g).length;
    // 이번 달 하루 급락
    const mon = asOf.slice(0, 7), falls = []; for (const s in M.px) { if (M.px[s].cur !== 'USD' || s === CASH) continue; const r = M.px[s].rows; for (let k = 1; k < r.length; k++) if (r[k][0].startsWith(mon) && r[k][0] <= asOf) { const x = (r[k][4] ?? r[k][1]) / (r[k - 1][4] ?? r[k - 1][1]) - 1; if (x <= R.supply.dropDay) falls.push({ sym: s, d: r[k][0], x }); } }
    let norm = false; if (PS.peak >= 'C' && W.tech > R.tech.warn && st.id <= 'B') norm = true;
    return { asOf, now, st, use, slow, TL, px, fx, H, W, miss, phase: { ...PS, base, opened: P.opened, src: P.src, used, pend }, limit: L, calcL, table, totalAvail, gUsed, gCap, pool, items, orders, ero, korea, falls, norm, techCap: cap, ledUsed: led };
  }
  const api = { run, stageOf, prorate, limitOf, tierBudget, timeline, phaseState, high52, coreLines, shiftMonths };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
