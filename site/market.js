// 첫 화면: 시장 지표. 각 값은 자기 날짜를 함께 보여 주고, 없는 값은 비워 둡니다.
window.Market = (() => {
  const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const n2 = v => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), n0 = v => Math.round(v).toLocaleString('en-US');
  const md = s => +s.slice(5, 7) + '/' + +s.slice(8, 10), sg = (v, d = 2) => { const t = (v * 100).toFixed(d); return (v > 0 && +t ? '+' : '') + (+t ? t : (0).toFixed(d)) + '%'; }, ar = v => v > 0 ? '▲' : v < 0 ? '▼' : '', cls = v => v > 0 ? 'up' : v < 0 ? 'dn' : '';
  const IX = ['^IXIC', '^GSPC', '^DJI', '^NDX', '^KS11', '^KQ11'], FG = [['^IXIC', '나스닥', '^VXN', 'VXN'], ['^GSPC', 'S&P 500', '^VIX', 'VIX'], ['^DJI', '다우', '^VXD', 'VXD'], ['^KS11', '코스피'], ['^KQ11', '코스닥'], ['BTC-USD', '비트코인']];
  const ST = [{ min: 0, name: '평온' }, { min: 20, name: '경계' }, { min: 30, name: '공포' }]; // 규칙 파일이 없을 때 쓰는 일반 구간
  const PER = [[63, '3개월'], [126, '6개월'], [252, '1년'], [0, '3년']];
  const S = { ix: '^GSPC', per: 126, fg: '^IXIC', q: '', ord: 'near', who: 'all' };
  let D, R, F = {}, geo, held = null; const NR = {}, near = s => s in NR ? NR[s] : (NR[s] = Calc.near(D.px[s].rows));
  const m = s => D.market[s], last = s => { const r = m(s)?.rows; if (!r?.length) return null; const [d, c] = r[r.length - 1], p = r[r.length - 2]?.[1]; return { d, c, p, ch: p ? c / p - 1 : 0 }; };
  const avg = (a, n) => a.length < n ? NaN : a.slice(-n).reduce((s, v) => s + v, 0) / n, year = r => r.slice(-252).map(x => x[1]);
  const spark = r => { const a = r.slice(-60).map(x => x[1]), lo = Math.min(...a), hi = Math.max(...a); return `<svg class="spark" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true"><path d="${a.map((v, i) => (i ? 'L' : 'M') + (100 * i / (a.length - 1)).toFixed(1) + ' ' + (24 - 22 * (v - lo) / (hi - lo || 1)).toFixed(1)).join('')}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`; };

  function head() {
    const u = last('^GSPC'), k = last('^KS11'), v = last('^VIX'), w = c => Math.abs(c) < .0005 ? 0 : Math.sign(c), t = { '1': '올랐어요', '-1': '내렸어요', '0': '제자리예요' }, j = { '1': '오르고', '-1': '내리고', '0': '제자리고' };
    const a = u ? w(u.ch) : null, b = k ? w(k.ch) : null;
    $('m-asof').textContent = [u && `미국 ${md(u.d)}`, k && `한국 ${md(k.d)}`].filter(Boolean).join(' · ') + ' 마감 기준';
    $('m-title').textContent = a === null || b === null ? '받지 못한 지수가 있어요' : a === b ? `미국과 한국 증시가 ${a ? '함께 ' : ''}${t[a]}` : `미국은 ${j[a]} 한국은 ${t[b]}`;
    const st = v && [...(R.stages || ST)].reverse().find(s => v.c >= s.min), top = u && Math.max(...year(m('^GSPC').rows));
    $('m-lead').textContent = (u ? `S&P 500은 1년 최고 종가${u.c >= top ? '예요' : `보다 ${((1 - u.c / top) * 100).toFixed(1)}% 낮아요`}. ` : '') + (v ? `VIX는 ${n2(v.c)}로 ${st.name} 구간이에요.` : 'VIX는 받지 못했어요.');
    const old = u ? Math.floor((Date.now() - Date.parse(u.d)) / 864e5) : 0; $('m-old').textContent = old > 5 ? `${old}일 전 자료예요. 매일 갱신이 멈췄는지 확인이 필요해요.` : '';
  }
  function tiles() {
    $('ix').innerHTML = IX.map((s, i) => { const x = last(s); return `<button type="button" id="ix-${i}" data-s="${s}" aria-pressed="${S.ix === s}"><span>${esc(m(s)?.n || s)}</span>${x ? `<b class="num">${n2(x.c)}</b><span class="num">${ar(x.ch)} ${sg(x.ch)}</span>${spark(m(s).rows)}<small>${md(x.d)} 종가</small>` : '<b>자료 없음</b><small>이번 갱신에서 받지 못했어요</small>'}</button>`; }).join('');
    $('mper').innerHTML = PER.map(([v, t]) => `<button type="button" id="mp-${v}" data-v="${v}" aria-pressed="${S.per === v}">${t}</button>`).join('');
  }
  function big() {
    const s = $('mchart'), w = s.clientWidth, all = m(S.ix)?.rows; if (!w) return; if (!all?.length) { s.innerHTML = ''; geo = null; $('mread').textContent = '이 지수의 자료를 받지 못했어요.'; return; }
    const N = all.length, k = S.per ? Math.min(S.per, N) : N, a = N - k, h = w < 600 ? 250 : 320, pw = w - 8, c = all.map(r => r[1]), ma = []; let q = 0; for (let i = 0; i < N; i++) { q += c[i]; if (i >= 200) q -= c[i - 200]; ma.push(i >= 199 ? q / 200 : NaN); }
    let lo = 1 / 0, hi = -1 / 0; for (let i = a; i < N; i++) for (const v of [c[i], ma[i]]) if (v === v) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    const x = i => 4 + pw * (i - a) / (k - 1), y = v => 14 + (h - 44) * (hi - v) / (hi - lo), P = z => { let o = '', pen = 0; for (let i = a; i < N; i++) { if (z[i] !== z[i]) { pen = 0; continue; } o += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(z[i]).toFixed(1); pen = 1; } return o; };
    let o = ''; for (const f of [.08, .5, .92]) { const v = hi - (hi - lo) * f, yy = y(v); o += `<line x1="0" x2="${w}" y1="${yy}" y2="${yy}" stroke="#fff" stroke-opacity=".22"/><text x="2" y="${yy - 5}" font-size="12" fill="#fff">${n0(v)}</text>`; }
    const line = P(c); o += `<path d="${line}L${x(N - 1)} ${h - 24}L${x(a)} ${h - 24}Z" fill="#fff" fill-opacity=".12"/><path d="${P(ma)}" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="1.5" stroke-dasharray="5 4"/><path d="${line}" fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><line id="mhair" y1="6" y2="${h - 24}" stroke="#ffd84a" stroke-width="1.5" visibility="hidden"/><circle id="mdot" r="6" fill="#ffd84a" stroke="#1240e0" stroke-width="2"/>`;
    o += `<text x="2" y="${h - 6}" font-size="12" fill="#fff">${all[a][0].replace(/-/g, '.')}</text><text x="${w - 2}" y="${h - 6}" font-size="12" fill="#fff" text-anchor="end">${all[N - 1][0].replace(/-/g, '.')}</text>`;
    s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.style.height = h + 'px'; s.innerHTML = o; geo = { a, k, N, x, y, all, ma, w }; read(null);
  }
  function read(i) {
    if (!geo) return; const { all, ma, N, x, y } = geo, j = i ?? N - 1, r = all[j], g = ma[j]; geo.cur = i;
    $('mread').innerHTML = `<b>${esc(m(S.ix).n)}</b><span>${r[0]}</span><span>종가 <b>${n2(r[1])}</b></span>` + (g === g ? `<span>200일선 ${n2(g)} (${sg(r[1] / g - 1, 1)})</span>` : '');
    const l = $('mhair'); l.setAttribute('visibility', i == null ? 'hidden' : 'visible'); l.setAttribute('x1', x(j)); l.setAttribute('x2', x(j)); $('mdot').setAttribute('cx', x(j)); $('mdot').setAttribute('cy', y(r[1]));
  }
  function env() {
    const rng = s => { const a = year(m(s).rows); return [Math.min(...a), Math.max(...a)]; }, btc = last('BTC-USD'), fx = last('KRW=X'), w2 = D.btc200w;
    const L = [['^VIX', 'VIX', n2, 10, 45, (R.stages || ST).slice(1).map(s => s.min), x => [...(R.stages || ST)].reverse().find(s => x.c >= s.min).name, () => `미국 증시가 얼마나 출렁일지 보는 값이에요.${D.sources?.vix && D.sources.vix.name !== 'Yahoo' ? ` ${md(D.sources.vix.from)}부터는 ${esc(D.sources.vix.name)} 자료예요.` : ''}`],
      ['DX-Y.NYB', '달러인덱스', n2, 95, 112, [106], x => x.c >= 106 ? '106 이상' : '106 아래', () => '달러가 강할수록 신흥국 증시와 원화에 부담이에요. 기준선은 106이에요.'],
      ['^TNX', '미국 10년물 금리', v => v.toFixed(3) + '%', 3, 6, [4.5, 5], x => x.c >= 5 ? '5% 이상' : x.c >= 4.5 ? '4.5% 이상' : '4.5% 아래', () => '금리가 높을수록 성장주 가격에 부담이에요. 기준선은 4.5%와 5.0%예요.'],
      ['BTC-USD', '비트코인', v => '$' + n0(v), ...(btc ? rng('BTC-USD') : [0, 1]), w2 ? [w2] : [], x => w2 ? (x.c >= w2 ? '200주선 위' : '200주선 아래') : '', x => `위험을 얼마나 감수하려는지 엿보는 값이에요.${fx ? ` 원화로 약 ${n0(x.c * fx.c / 1e4)}만원` : ''}${w2 ? `, 200주선은 $${n0(w2)}` : ''}${fx || w2 ? '예요.' : ''}`],
      ['KRW=X', '원/달러 환율', v => n2(v) + '원', ...(fx ? rng('KRW=X') : [0, 1]), [], () => '', () => '오르면 달러 자산의 원화 가치가 커져요. 막대는 1년 최저와 최고 사이의 위치예요.']];
    $('env').innerHTML = L.map(([s, t, f, lo, hi, tk, tag, note]) => {
      const x = last(s); if (!x) return `<div class="row"><div class="top"><b>${t}</b><span>자료 없음</span></div><span class="small">이번 갱신에서 받지 못했어요.</span></div>`;
      const z = v => Math.max(0, Math.min(100, 100 * (v - lo) / (hi - lo))), g = tag(x), d = s === '^TNX' ? (x.c - x.p >= 0 ? '+' : '') + (x.c - x.p).toFixed(3) + '%p' : sg(x.ch);
      return `<div class="row"><div class="top"><b>${t}</b><span class="num">${f(x.c)}</span></div><div class="bar"><i style="width:${z(x.c)}%"></i>${tk.filter(v => v > lo && v < hi).map(v => `<s style="left:${z(v)}%"></s>`).join('')}</div><div class="top"><span class="small">${md(x.d)} · <span class="${cls(x.c - x.p)}">${ar(x.c - x.p)} ${d}</span><br>${note(x)}</span><span class="tag"${g ? '' : ' hidden'}>${g}</span></div></div>`;
    }).join('');
  }
  function warn() {
    const W = Calc.warnings(D), M = Calc.RULES.macro, x = D.macro, k = W.on.filter(Boolean).length;
    const L = [['VIX', n2(x.vix.close), `${M.vix} 이상이면 켜져요`, x.vix.date], ['달러인덱스', n2(x.dxy.close), `${M.dxy} 이상이면 켜져요`, x.dxy.date], ['미국 10년물 금리', x.tnx.close.toFixed(3) + '%', `${M.tnx}% 이상이면 켜져요`, x.tnx.date], ['나스닥 종합', n2(W.ix), `20주 평균 ${n2(W.nw20)} 아래면 켜져요`, D.ixic[D.ixic.length - 1][0]]];
    $('wn-t').textContent = k ? `시장 경고 4개 중 ${k}개가 켜졌어요` : '켜진 시장 경고가 없어요';
    $('wn').innerHTML = L.map((r, i) => `<div class="row"><div class="top"><b>${r[0]}</b><span class="num">${r[1]}</span></div><div class="top"><span class="small">${r[2]}${r[3] ? ` · ${md(r[3])}` : ''}</span><span class="tag ${W.on[i] ? 'on' : ''}">${W.on[i] ? '켜짐' : '꺼짐'}</span></div></div>`).join('');
  }
  function mood() {
    $('fgt').innerHTML = FG.map(([s, n], i) => `<button type="button" id="fgt-${i}" data-s="${s}" aria-pressed="${S.fg === s}">${n}</button>`).join('');
    const [s, n, vs, vn] = FG.find(f => f[0] === S.fg), box = $('fgbox'); if (!m(s)?.rows.length || (vs && !m(vs)?.rows.length)) { box.hidden = true; $('fg-t').textContent = `${n} 자료를 받지 못했어요`; return; } box.hidden = false;
    if (!F[s]) { let r = m(s).rows; if (s === 'BTC-USD') r = r.filter(x => ![0, 6].includes(new Date(x[0] + 'T00:00:00Z').getUTCDay())); F[s] = vs ? Calc.fearGreed(r, m(vs).rows) : Calc.fearGreed(r, Calc.realized(r), .5); }
    const A = F[s], g = k => A[A.length - 1 - k], now = g(0), q = Math.round, v = q(now.score), nm = Calc.fgName(v);
    $('fg-t').textContent = `${n} 심리는 ‘${nm}’${nm.endsWith('포') ? '예요' : '이에요'}`; $('fg-d').textContent = `${now.date} 종가로 계산한 추정치`;
    const C = ['#1f5fe0', '#5b93ff', '#8a91a8', '#e08a3c', '#d9542b'], cut = [0, 25, 45, 56, 75, 100], pt = (p, r) => { const a = Math.PI * (1 - p / 100); return (110 + r * Math.cos(a)).toFixed(1) + ' ' + (112 - r * Math.sin(a)).toFixed(1); };
    $('gauge').innerHTML = C.map((c, i) => `<path d="M${pt(cut[i] + (i ? .7 : 0), 92)}A92 92 0 0 1 ${pt(cut[i + 1] - (i < 4 ? .7 : 0), 92)}" fill="none" stroke="${c}" stroke-width="20"/>`).join('') + `<path d="M${pt(v, 104)}L${pt(v, 62)}" stroke="var(--ink)" stroke-width="5" stroke-linecap="round"/><text x="110" y="104" text-anchor="middle" font-size="46" font-weight="600" fill="var(--ink)">${v}</text><text x="8" y="130" font-size="13" fill="var(--mute)">0 공포</text><text x="212" y="130" font-size="13" fill="var(--mute)" text-anchor="end">100 탐욕</text>`;
    $('gauge').setAttribute('aria-label', `${n} 공포탐욕 추정치 ${v}, ${nm}`);
    $('fg-p').innerHTML = [['전일', 1], ['1주 전', 5], ['1개월 전', 21], ['1년 전', 252]].map(([t, k]) => g(k) ? `<div><small>${t} · ${md(g(k).date)}</small><span class="num">${q(g(k).score)}</span><small>${Calc.fgName(q(g(k).score))}</small></div>` : '').join('');
    $('fg-a').innerHTML = ['지수 모멘텀', vn ? `변동성(${vn})` : '실제 변동성', 'RSI', '52주 고점', '단기 추세', '장기 추세'].map((t, i) => { const p = now.parts[i]; return `<div class="row"><div class="top"><b>${t}</b><span class="num">${q(p)}</span></div><div class="bar" style="margin-bottom:2px"><i style="width:${p}%;background:${p > 55 ? 'var(--m5)' : p < 45 ? 'var(--dn)' : 'var(--mute)'}"></i></div></div>`; }).join('');
    const H = A.slice(-30), sc = H.map(x => x.score);
    $('hist').innerHTML = H.map((x, i) => `<button type="button" data-i="${i}" aria-label="${x.date} ${q(x.score)}점"><i class="${q(x.score) > 55 ? 'g' : q(x.score) >= 45 ? 'm' : ''}" style="height:${Math.max(2, x.score)}%"></i></button>`).join(''); $('hist-e').innerHTML = `<span>${md(H[0].date)}</span><span>${md(H[H.length - 1].date)}</span>`;
    hist = i => $('hist-r').textContent = i == null ? `최근 30거래일은 최저 ${q(Math.min(...sc))}, 평균 ${q(sc.reduce((a, b) => a + b, 0) / sc.length)}, 최고 ${q(Math.max(...sc))}점이에요.` : `${H[i].date}: ${q(sc[i])}점, ${Calc.fgName(q(sc[i]))}`; hist(null);
  }
  let hist = () => {};
  function trend() {
    $('trend').innerHTML = IX.map(s => { const r = m(s)?.rows; if (!r?.length) return `<tr><td>${esc(m(s)?.n || s)}</td><td colspan="4" style="text-align:right">자료 없음</td></tr>`; const c = r.map(x => x[1]), z = c[c.length - 1], a = [20, 60, 200].map(n => z / avg(c, n) - 1), up = a.filter(v => v > 0).length; return `<tr><td><b>${esc(m(s).n)}</b><small>${up === 3 ? '상승' : up ? '혼조' : '하락'}</small></td><td class="n">${sg(z / Math.max(...c.slice(-252)) - 1, 1)}</td>${a.map(v => `<td class="n ${cls(v)}">${sg(v, 1)}</td>`).join('')}</tr>`; }).join('');
  }
  const money = (s, v) => D.px[s].cur === 'KRW' ? n0(v) + '원' : '$' + n2(v);
  function item(s, bar) {
    const r = D.px[s].rows, z = r[r.length - 1], p = r[r.length - 2], c = z[4] / p[4] - 1, x = near(s), lo = x && Math.min(x.buy, x.c), hi = x && Math.max(x.target, x.c), at = v => 100 * (v - lo) / (hi - lo);
    const mark = !x || x.flat ? '' : x.c <= x.stop ? '손절가 아래' : x.c <= x.buy ? '매수가 아래' : x.c >= x.target ? '목표가 위' : '';
    return `<a class="row${bar ? ' near' : ''}" data-q="${esc((R.assets[s].n + ' ' + s).toLowerCase())}" href="#stock-${s.toLowerCase().replace('.', '-')}"><span><b>${esc(R.assets[s].n)}</b><small>${s.endsWith('.KS') ? s.slice(0, 6) : s} · ${md(z[0])}${mark ? ` · ${mark}` : ''}</small></span>${bar ? '' : spark(r.map(x => [x[0], x[4]]))}<span class="num"><b>${money(s, z[4])}</b><small class="${cls(c)}">${ar(c)} ${sg(c)}</small></span>`
      + (bar ? `<span class="pos" aria-hidden="true"><i style="left:${at(x.buy)}%;right:${100 - at(x.target)}%"></i><u style="left:${at(x.c)}%"></u></span><span class="ends"><span>매수가 ${money(s, x.buy)} (${sg(x.buy / x.c - 1, 1)})</span><span>목표가 ${money(s, x.target)} (${sg(x.target / x.c - 1, 1)})</span></span>` : '') + '</a>';
  }
  function stocks() {
    const N = R.ui?.g, all = Object.keys(D.px), two = held && all.some(s => !held.has(s)), who = two ? S.who : 'all', L = all.filter(s => who === 'all' || held.has(s) === (who === 'held')), out = (t, sub, l, bar) => l.length ? `<h3>${t}</h3>${sub ? `<p class="small">${sub}</p>` : ''}<div class="rows list">${l.map(s => item(s, bar)).join('')}</div>` : '';
    const btn = (k, v, t) => `<button type="button" id="${k}-${v}" data-v="${v}" aria-pressed="${S[k] === v}">${t}</button>`;
    $('ord').innerHTML = btn('ord', 'near', '매수가에 가까운 순') + btn('ord', 'group', '묶음별');
    $('who').hidden = !two; $('who').innerHTML = two ? btn('who', 'all', `전체 ${all.length}`) + btn('who', 'held', `보유 ${all.filter(s => held.has(s)).length}`) + btn('who', 'cand', `후보 ${all.filter(s => !held.has(s)).length}`) : '';
    $('ord-n').hidden = S.ord !== 'near';
    if (S.ord === 'near') {
      const ok = L.filter(s => near(s) && !near(s).flat).sort((a, b) => near(a).at - near(b).at), up = ok.filter(s => near(s).at < .5), dn = ok.filter(s => near(s).at >= .5), no = L.filter(s => !ok.includes(s));
      $('stocks').innerHTML = out(`매수가에 더 가까운 종목 ${up.length}개`, '', up, 1) + out(`목표가에 더 가까운 종목 ${dn.length}개`, '', dn, 1) + out('순서에서 뺀 종목', '매수가와 목표가의 간격이 1%도 안 되거나 시세 기록이 짧아요.', no) || '<p class="small" style="margin-top:14px">여기에 넣을 종목이 없어요.</p>'; return;
    }
    const G = [...(N ? Object.entries(N) : []), ['', N ? '그 밖의 미국 종목' : '미국 종목'], ['cand', '후보 종목'], ['kr', '한국 상장']], of = s => held && !held.has(s) ? 'cand' : s.endsWith('.KS') ? 'kr' : G.some(g => g[0] === R.assets[s].g) ? R.assets[s].g : '';
    $('stocks').innerHTML = G.map(([g, t]) => out(t, '', L.filter(s => of(s) === g))).join('') || '<p class="small" style="margin-top:14px">여기에 넣을 종목이 없어요.</p>';
  }
  function find() {
    const q = S.q.trim().toLowerCase(); let n = 0;
    for (const l of $('stocks').querySelectorAll('.list')) { let k = 0; for (const a of l.children) { a.hidden = !a.dataset.q.includes(q); k += !a.hidden; } l.hidden = !k; for (let e = l.previousElementSibling; e && !e.classList.contains('list'); e = e.previousElementSibling) e.hidden = !k; n += k; }
    $('find-n').textContent = !q ? '' : n ? `${n}개를 찾았어요` : '이 목록에는 없는 종목이에요.';
  }
  function wire() {
    $('find').value = S.q; $('find').addEventListener('input', e => { S.q = e.target.value; find(); Market.onchange?.(); }); find();
    const keep = () => Market.onchange?.();
    for (const k of ['ord', 'who']) $(k).onclick = e => { const b = e.target.closest('button'); if (!b) return; S[k] = b.dataset.v; const id = b.id; stocks(); find(); $(id).focus(); keep(); };
    $('ix').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.ix = b.dataset.s; const id = b.id; tiles(); big(); $(id).focus(); keep(); };
    $('mper').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.per = +b.dataset.v; tiles(); big(); $('mp-' + S.per).focus(); keep(); };
    $('fgt').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.fg = b.dataset.s; const id = b.id; mood(); $(id).focus(); keep(); };
    for (const e of ['pointerover', 'focusin', 'click']) $('hist').addEventListener(e, v => { const b = v.target.closest('button'); if (b) hist(+b.dataset.i); });
    const c = $('mchart'), at = e => { if (!geo) return; const t = c.getBoundingClientRect(); read(Math.max(geo.a, Math.min(geo.N - 1, geo.a + Math.round((e.clientX - t.left - 4) / (geo.w - 8) * (geo.k - 1))))); };
    c.addEventListener('pointermove', at); c.addEventListener('pointerdown', at); c.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') read(null); });
    c.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d || !geo) return; e.preventDefault(); read(Math.max(geo.a, Math.min(geo.N - 1, (geo.cur ?? geo.N - 1) + d))); });
  }
  function init(d, r, st) { D = d; R = r; for (const k in S) if (st?.[k] != null) S[k] = st[k]; if (!IX.includes(S.ix)) S.ix = '^GSPC'; if (!FG.some(f => f[0] === S.fg)) S.fg = '^IXIC'; head(); tiles(); env(); warn(); mood(); trend(); stocks(); wire(); const mo = new ResizeObserver(big); mo.observe($('mchart')); big(); }
  const same = (a, b) => a === b || (a && b && a.size === b.size && [...a].every(s => b.has(s)));
  return { init, own: h => { if (same(h, held)) return; held = h; stocks(); find(); }, list: r => { R = r; head(); env(); stocks(); find(); }, state: () => ({ ...S }) };
})();
