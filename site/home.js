// 포트폴리오 화면: 이 브라우저에 저장된 규칙, 보유, 장부를 읽어 계산 결과를 보여 줍니다.
{
const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const n0 = v => Math.round(v).toLocaleString('en-US'), n2 = v => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), usd = v => '$' + n0(v), usd2 = v => '$' + n2(v);
const pc = (v, d = 1) => (v * 100).toFixed(d) + '%', sg = (v, d = 1) => (v > 0 ? '+' : '') + pc(v, d), md = s => +s.slice(5, 7) + '/' + +s.slice(8, 10);
const qtyF = v => Number.isInteger(v) ? v.toLocaleString('en-US') : v.toLocaleString('en-US', { maximumFractionDigits: 4 });
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// 규칙에 딸린 이름과 문장은 모두 불러온 파일에서 옵니다
let CLS = {}, CASH, U = {}, A = {}, T = {};
const fill = (s, v = {}) => (s || '').replace(/\{(\w+)\}/g, (_, k) => v[k] ?? ''), frac = u => { if (u >= 1) return '전량'; for (const d of [2, 3, 4, 5]) if (Math.abs(u * d - Math.round(u * d)) < 1e-6) return `${Math.round(u * d)}/${d}`; return pc(u, 0); };
const names = l => l.map(s => nm(s)).join('과 ').replace(/([가-힣])과 /g, (m, c) => c + ((c.charCodeAt(0) - 44032) % 28 ? '과 ' : '와 '));
const F = ['t-date', 't-sym', 't-side', 't-qty', 't-price', 't-cls', 't-sgov', 'p-base', 'p-open', 'p-pend'];
let D, R, X, db = null, edit = null, busy = false, dbState = 'wait', delAsk = null;
const got = { holdings: null, ledger: null, moat: null, book: null }, book = () => ({ holdings: got.holdings || [], ledger: got.ledger || [], moat: Object.fromEntries((got.moat || []).map(m => [m.sym, m])), phase: (got.book || []).find(b => b._id === 'phase') || {} });
const ready = () => Object.values(got).every(Boolean), nm = s => R.assets[s]?.n || s, say = (i, t) => { $(i).textContent = t; };
const lab = s => esc(nm(s)) + (nm(s) !== s && !s.includes('.') ? ` <small>${esc(s)}</small>` : '');

function compute() { Market.own(ready() && got.holdings.length ? new Set(got.holdings.filter(h => h.qty > 0).map(h => h.sym)) : null); if (!R.stages || lack.length) { X = null; document.body.dataset.rules = R.stages ? 'lack' : 'no'; say('h-title', R.stages ? '시세가 빠져 계산을 멈췄어요' : '내 기록이 아직 없어요'); say('h-lead', R.stages ? `${lack.map(nm).join(', ')} 시세를 이번 갱신에서 받지 못했어요. 다음 갱신을 기다려 주세요.` : '아래에서 파일을 불러오면 판정, 한도, 비중이 계산돼요.'); say('h-asof', '내 포트폴리오'); say('pf-line', '내 규칙과 보유를 이 기기에 불러오면 여기서 계산해요.'); for (const i of ['h-nums', 'stage']) $(i).innerHTML = ''; for (const i of ['h-warn', 'h-live', 'stage-n']) say(i, ''); filePanel(); return; } X = Engine.run(R, D, book()); X.ready = ready() && got.holdings.length > 0; render(); filePanel(); }
function gap() { // 마지막으로 장부를 확인한 날 이후 C단계 이상이었던 날
  const p = book().phase, from = p.checkedTo || p.opened; return from ? X.TL.filter(t => t.d > from && t.stage >= 'C') : [];
}
function render() {
  const x = X, st = x.st, now = x.now, ph = x.phase, ero = x.ero.list.filter(e => !e.blocked && e.amt > 0), g = gap(), ok = x.ready, sumO = x.orders.reduce((s, o) => s + o.amt, 0);
  say('h-asof', `${x.asOf} 미국 종가 기준 · ${R.version}`);
  say('h-title', !ok ? `지금은 ${st.id}단계예요` : x.orders.length ? `살 수 있는 타점이 ${x.orders.length}개예요` : '오늘은 ' + nm(CASH) + '를 쓰지 않아요');
  $('h-lead').innerHTML = `VIX ${n2(now.vix)}로 ${st.id}단계(${st.name})예요. ` + (x.use ? `${esc(nm(CASH))} 누적 ${frac(st.use)}까지 쓸 수 있어요.` : `정규 타점에 닿은 종목이 있어도 ${esc(nm(CASH))}는 묶여 있어요.`) + (ok && !x.orders.length && ero.length ? ` ${ero.map(e => esc(nm(e.sym))).join(', ')}는 <span style="white-space:nowrap">${esc(U.ero)}</span> 가격 조건에 닿아 있어요. ${ero.every(e => e.rec) ? '쓸지는 직접 정하실 일이에요.' : `${esc(U.moat)} 판정과 필수 기록이 열려 있어 아직 쓸 수 없어요.`}` : '');
  $('h-nums').innerHTML = !ok ? '' : [[x.use ? '정규 매수 가능' : '정규 매수', usd(x.use ? Math.min(sumO, x.totalAvail) : 0), x.use ? `한도 여유 ${usd(x.totalAvail)}` : `${R.stages.find(s => s.use)?.id}단계부터`], [`${U.ero} 상한`, usd(Math.min(x.ero.left, ero.reduce((s, e) => s + e.amt, 0))), ero.length ? (ero.every(e => e.rec) ? '직접 결정' : '기록 미완료') : '해당 종목 없음'], ['국면 종료까지', ph.open ? `${ph.count}/${R.phase.closeDays}일` : '열린 국면 없음', ph.open ? `VIX ${R.phase.closeVix} 미만 연속` : '']].map(r => `<div><small>${r[0]}</small><span class="num">${r[1]}</span><small>${r[2]}</small></div>`).join('');
  const lv = D.live['^VIX'], age = Math.floor((Date.parse(today()) - Date.parse(x.asOf)) / 864e5); say('h-live', age > 5 ? `시세가 ${age}일 전 종가예요. 매일 갱신이 멈췄는지 확인이 필요해요.` : lv ? `${md(lv.date)} VIX는 ${n2(lv.price)}로 나왔어요. 종목 종가가 아직 확정되지 않아 판정에는 섞지 않았어요.` : '');
  say('h-warn', !ok ? '' : g.length ? `체결 기록은 ${md(book().phase.checkedTo || ph.opened)}까지만 있어요. 그 뒤 거래가 있었다면 위 금액이 달라져요.` : '');
  say('pf-line', !ok ? '판정, 매수 한도, 비중, 보유, 장부는 여기 모았어요.' : `${md(x.asOf)} 종가로 ${st.id}단계(${st.name})이고, ${x.orders.length ? `살 수 있는 타점이 ${x.orders.length}개예요` : '정규 매수는 없어요'}. 매수 한도, 비중, 보유, 장부는 여기 모았어요.`);
  stagePic(); todo(g, ero); lines(); if (ok) { limits(); weights(); hold(); ledger(); } else for (const i of ['lim', 'wgt', 'hold', 'led']) $(i).innerHTML = '';
  for (const e of document.querySelectorAll('[data-need]')) e.hidden = !ok;
  say('dbnote', dbState === 'ok' ? (ok ? '' : '저장된 보유 종목이 없어요. 아래 거래 입력으로 추가할 수 있어요.') : dbState === 'wait' ? '저장된 보유 기록을 불러오는 중이에요.' : '');
  $('dbnote').hidden = !$('dbnote').textContent; rulesText();
}
function stagePic() {
  const s = $('stage'), w = s.clientWidth; if (!w || !X) return; const h = 250, from = X.phase.opened || X.TL[X.TL.length - 60].d, T = X.TL.filter(t => t.d >= from).slice(-250), hi = Math.max(40, ...T.map(t => t.vix)) + 1, lo = 10, pw = w - 92, y = v => 8 + (h - 34) * (hi - v) / (hi - lo), px = i => 6 + (pw - 12) * i / Math.max(1, T.length - 1);
  let o = ''; R.stages.forEach((g, i) => { const a = Math.max(lo, g.min), b = R.stages[i + 1]?.min ?? hi, on = g.id === X.st.id; o += `<rect x="0" width="${pw}" y="${y(b)}" height="${y(a) - y(b)}" fill="#fff" fill-opacity="${.05 + i * .06}"/>` + (on ? `<rect x="${pw + 4}" y="${(y(a) + y(b)) / 2 - 13}" width="${w - pw - 4}" height="26" rx="4" fill="#fff"/>` : '') + `<text x="${pw + 12}" y="${(y(a) + y(b)) / 2 + 5}" font-size="14" font-weight="600" fill="${on ? '#1235b4' : '#fff'}">${g.id} ${g.name}</text>` + (g.min ? `<text x="4" y="${y(g.min) - 4}" font-size="12" fill="#fff" fill-opacity=".85">${g.min}</text>` : ''); });
  o += `<path d="${T.map((t, i) => (i ? 'L' : 'M') + px(i).toFixed(1) + ' ' + y(t.vix).toFixed(1)).join('')}" fill="none" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>`;
  const by = {}; for (const e of X.phase.open ? book().ledger : []) { const i = T.findIndex(t => t.d >= e.date); if (i >= 0 && e.date >= from) by[i] = (by[i] || 0) + 1; }
  for (const i in by) o += `<circle cx="${px(+i)}" cy="${y(T[i].vix)}" r="6" fill="#ffd84a" stroke="#1240e0" stroke-width="2"/>`;
  const z = T.length - 1; o += `<circle cx="${px(z)}" cy="${y(T[z].vix)}" r="6" fill="#fff"/><text x="2" y="${h - 6}" font-size="12" fill="#fff">${md(T[0].d)}</text><text x="${pw - 2}" y="${h - 6}" font-size="12" text-anchor="end" fill="#fff">${md(T[z].d)}</text>`;
  s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.style.height = h + 'px'; s.innerHTML = o;
  say('stage-n', Object.keys(by).length ? 'VIX 종가예요. 노란 점은 장부에 적힌 체결이에요.' : 'VIX 종가예요.');
}
function todo(g, ero) {
  const x = X, l = [], ph = x.phase, p = book().phase, add = (t, b, a) => l.push(`<div class="row"><div class="top"><b>${t}</b><span class="tag">${a}</span></div><span class="small">${b}</span></div>`);
  if (x.ready) {
    if (g.length) add('빠진 체결 기록 확인', `${md(p.checkedTo || ph.opened)} 뒤로 C단계 이상인 날이 ${g.length}일 있었어요(${g.map(t => md(t.d)).join(', ')}). 그때 사신 게 있으면 장부에 넣어 주세요.`, A.gap);
    const old = got.holdings.filter(h => h.qty > 0).map(h => h.asOf).sort()[0]; if (old && (Date.parse(x.asOf) - Date.parse(old)) / 864e5 > 14) add('보유 수량 확인', `가장 오래된 수량이 ${old} 기록이에요. 비중과 한도가 이 수량으로 계산돼요.`, A.qty);
    const sp = D.splits.filter(s => got.holdings.some(h => h.sym === s.sym && h.qty > 0 && h.asOf < s.d)); for (const s of sp) add(`${esc(nm(s.sym))} 분할 반영`, `${s.d}에 ${+s.n.toFixed(4)}대 1로 나뉘었어요. 수량을 고쳐 주세요.`, '자료');
    const un = got.holdings.filter(h => h.qty > 0 && !(h.sym in Store.rules().assets)); if (un.length) add('새로 산 종목 분류', `${un.map(h => esc(nm(h.sym))).join(', ')}의 분류가 규칙 파일에 없어서 AI·테크 비중에 들어가지 않았어요.`, '자료');
    for (const o of x.orders) add(`${esc(nm(o.sym))} ${o.tier}차 ${usd(o.amt)}`, `종가 ${usd2(o.c)} 기준 약 ${Math.floor(o.amt / o.c)}주예요. ${esc(U.moat)} 점검과 주문 뒤 비중을 확인한 금액이에요.`, o.art);
    for (const e of ero) { const left = [['확인된 악재', e.m.n1], ['미확인 위험', e.m.n2], ['교차검증', e.m.dual], [`${esc(U.moat)} 판정 확인`, e.m.moat && e.m.ok]].filter(v => !v[1]).map(v => v[0]); add(`${esc(nm(e.sym))} ${esc(U.ero)} 가격 조건 충족`, `종가 ${usd2(e.c)}가 문턱 ${usd2(e.line)} 아래예요. 사라는 뜻이 아니라, 예외를 쓸지 직접 정하실 일이에요. ${esc(U.moat)} 훼손 가능성은 ${e.m.moat ? `‘${esc(e.m.moat)}’${e.m.ok ? '' : '(잠정)'}이고 높을수록 불리해요` : '아직 비어 있어요'}. ${left.length ? `남은 기록은 ${left.join(', ')}이에요.` : `기록은 채워졌어요. 쓴다면 국면에 한 번, ${usd(e.amt)}까지예요.`}`, esc(U.ero)); }
    for (const e of x.ero.list.filter(e => e.blocked)) add(`${esc(nm(e.sym))} 예외 매수 불가`, `${esc(U.moat)} 훼손 가능성이 높음으로 적혀 있어요. 높을수록 불리해요.`, esc(U.ero));
    for (const [i, q] of ((got.book || []).find(b => b._id === 'gaps')?.items || []).entries()) l.push(`<div class="row"><div class="top"><b>${esc(q.t)}</b><span class="tag">기록 대조</span></div><div class="top"><span class="small">${esc(q.b)}</span><button type="button" data-gap="${i}">확인했어요</button></div></div>`);
    if (ph.closed) add('위기 국면 종료', `${ph.closed}에 종료 조건이 채워졌어요. ${esc(T.closed)}`, A.gap);
    if (x.W.sgov > R.band.high) add(`${esc(nm(CASH))} 초과 현금`, `비중 ${pc(x.W.sgov)}로 상단 ${pc(R.band.high, 0)}보다 ${usd(x.W.cash - R.band.high * x.W.port)} 많아요. ${esc(fill(T.over, { total: usd(R.conversion.total) }))}`, A.over);
    if (x.W.sgov < R.band.low) add(esc(T.lowT), `비중 ${pc(x.W.sgov)}로 하단 ${pc(R.band.low, 0)}보다 낮아요. ${esc(T.low)}`, A.low);
    if (x.W.shield < R.shield.target) add(`${esc(U.g.shield)} 비중 부족`, `${pc(x.W.shield)}로 목표 ${pc(R.shield.target, 0)}보다 낮아요. ${esc(T.shieldLow)}`, A.shield);
  }
  const mt = Store.meta(); if (mt.changed && (!mt.backup || mt.backup < mt.changed)) add('백업 안 된 변경', `마지막 백업 뒤에 기록이 바뀌었어요. <a href="#file">내 파일</a>에서 저장해 두세요.`, '이 기기');
  if (x.now.y >= R.dlock.callY) { let n = 0; for (let i = x.TL.length - 1; i >= 0 && x.TL[i].y >= R.dlock.callY; i--) n++; add(esc(T.callT), `미국 10년물이 ${x.now.y.toFixed(2)}%로 ${n}거래일째 ${R.dlock.callY}% 이상이에요(Yahoo 시세 기준). ${esc(T.call)}`, A.call); }
  for (const t of D.notes.filter(t => t.includes('하루'))) add('시세 확인', esc(t), '자료');
  const mo = +x.asOf.slice(5, 7), da = +x.asOf.slice(8); if (mo === 1 || mo === 7 || ((mo === 12 || mo === 6) && da >= 15)) add(esc(T.halfT), `${mo === 1 || mo === 12 ? 1 : 7}${esc(T.half)}`, A.half);
  say('td-t', l.length ? `확인할 일 ${l.length}가지` : '확인할 일이 없어요'); $('todo').innerHTML = l.join('');
}
const statusOf = (it, t) => t.done ? '배정 완료' : t.hit ? (t.ok ? '매수 가능' : it.g === 'core' ? `가격 충족 · ${t.need}단계 대기` : `가격 충족 · VIX ${t.needVix} 대기`) : `${pc(Math.abs(t.gap))} 더 내려야`;
function lines() {
  const open = new Set([...document.querySelectorAll('#lines details[open]')].map(d => d.dataset.s)); if ($('lines').contains(document.activeElement) && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  const hits = X.items.filter(i => i.tiers.some(t => t.hit && !t.done)); say('ln-t', hits.length ? `가격이 타점에 닿은 종목은 ${hits.length}개예요` : '타점에 닿은 종목이 없어요');
  say('ln-s', `막대는 52주 장중 고점에서 내려온 폭이에요. ${X.now.lock ? fill(T.lockOn, { tiers: R.core.lockTiers.map(v => '-' + pc(v, 0)).join('/') }) : T.lockOff}`);
  const G = U.g, MAX = .5;
  $('lines').innerHTML = Object.keys(G).map(g => `<h3>${esc(G[g])}</h3><div class="rows">` + X.items.filter(i => i.g === g).map(i => {
    const nx = i.tiers.find(t => !t.done && !t.hit), met = i.tiers.filter(t => t.hit && !t.done), pos = v => Math.min(100, Math.max(0, 100 * (1 - v / i.high) / MAX));
    const head = i.tiers.some(t => t.live) ? '매수 가능' : met.length ? `${met.map(t => t.k).join('·')}차 가격 충족` : nx ? `${nx.k}차까지 ${pc(Math.abs(nx.gap))}` : '완료';
    const diff = i.tiers.some(t => t.altHit != null && t.altHit !== t.hit), e = i.e86, m = book().moat[i.sym] || {};
    return `<details class="row" data-s="${i.sym}" ${open.has(i.sym) ? 'open' : ''}><summary><div class="top"><b>${lab(i.sym)}</b><span class="num">${usd2(i.c)}</span></div><div class="bar"><i style="width:${pos(i.c)}%;background:${met.length ? 'var(--m5)' : 'var(--dn)'}"></i>${i.tiers.map(t => `<s style="left:${pos(t.line)}%"></s>`).join('')}</div><div class="top"><span class="small">고점 ${usd2(i.high)}보다 ${pc(-i.drop)} 아래</span><span class="tag ${i.tiers.some(t => t.live) ? 'on' : ''}">${head}</span></div></summary>
<table><thead><tr><th>차수</th><th>타점</th><th>상태</th>${X.ready ? '<th>남은 배정</th>' : ''}</tr></thead><tbody>${i.tiers.map(t => `<tr><td>${t.k}차</td><td class="n">${usd2(t.line)}</td><td style="text-align:right">${statusOf(i, t)}</td>${X.ready ? `<td class="n">${usd(t.left)}${t.fixed ? '' : '<small>C단계 가정</small>'}</td>` : ''}</tr>`).join('')}</tbody></table>
${i.released ? `<p class="small">${esc(T.released)}</p>` : ''}${diff ? `<p class="small">${esc(T.alt)}을 쓰면 ${i.tiers.filter(t => t.altHit !== t.hit).map(t => `${t.k}차 타점이 ${usd2(t.alt)}`).join(', ')}라 판정이 달라져요.</p>` : ''}
${e ? `<p class="small">${esc(U.ero)} 문턱은 ${usd2(e.line)}예요. ${e.usedSlot ? '이번 국면에 이미 썼어요.' : e.hit ? '가격 조건이 맞아요.' : `아직 ${pc(1 - e.line / i.c)} 위예요.`}</p>` : ''}
${e && e.hit && !e.usedSlot && X.ready ? `<form class="moat" data-s="${i.sym}"><b>${esc(U.ero)} 필수 기록</b><p class="small">${m.n1 ? esc(m.date) + '에 저장했어요. ' : m.src ? esc(m.src) + '의 ${esc(U.moat)} 판정을 옮겨 두었어요. ' : ''}${m.dual && m.dualSrc ? '교차검증은 ' + esc(m.dualSrc) + '로 마친 것으로 적혀 있어요. ' : ''}세 가지를 직접 적어 저장해야 기록이 완료돼요. 저장해도 매수로 이어지지 않아요.</p><label>확인된 악재<input name="n1" id="m1-${i.sym}" maxlength="300" value="${esc(m.n1 || '')}"></label><label>미확인 위험<input name="n2" id="m2-${i.sym}" maxlength="300" value="${esc(m.n2 || '')}"></label><label>${esc(U.moat)} 훼손 가능성(높을수록 불리)<select name="moat" id="m3-${i.sym}">${['', '낮음', '중간', '높음'].map(o => `<option ${o === (m.moat || '') ? 'selected' : ''} value="${o}">${o || '고르기'}</option>`).join('')}</select></label><label class="ck"><input type="checkbox" name="dual" id="m4-${i.sym}" ${m.dual ? 'checked' : ''}>${esc(T.dual)}</label><button type="submit">기록 저장</button><span class="small" role="status"></span></form>` : ''}
<a class="go" href="#stock-${i.sym.toLowerCase()}">차트와 지표 보기</a></details>`;
  }).join('') + '</div>').join('');
}
const barRow = (t, v, a, lo, hi, marks, note, tag, on) => `<div class="row"><div class="top"><b>${t}</b><span class="num">${v}</span></div><div class="bar"><i style="width:${Math.max(0, Math.min(100, 100 * (a - lo) / (hi - lo)))}%;background:${on ? 'var(--m5)' : 'var(--dn)'}"></i>${marks.map(m => `<s style="left:${100 * (m - lo) / (hi - lo)}%"></s>`).join('')}</div><div class="top"><span class="small">${note}</span>${tag ? `<span class="tag ${on ? 'on' : ''}">${tag}</span>` : ''}</div></div>`;
function limits() {
  const x = X, p = x.phase; say('lim-t', x.use ? `지금 쓸 수 있는 한도는 ${usd(x.totalAvail)}예요` : '정규 매수 한도는 지금 $0예요');
  say('lim-s', p.open ? `${U.base} ${usd(p.base)}에서 이번 국면에 ${usd(p.used)}를 썼어요.${p.pend ? ` 미체결 주문 ${usd(p.pend)}도 뺐어요.` : ''}` : `열린 국면이 없어 지금 ${nm(CASH)} ${usd(p.base)}를 기준으로 미리 계산했어요.`);
  $('lim').innerHTML = `<table><thead><tr><th>단계가 되면</th><th>누적 한도</th><th>더 살 수 있는 돈</th></tr></thead><tbody>${x.table.map(t => { const s = R.stages.find(q => q.id === t.id); return `<tr><td><b>${t.id} ${s.name}</b><small>VIX ${s.min} 이상</small></td><td class="n">${usd(t.limit)}</td><td class="n">${usd(t.avail)}</td></tr>`; }).join('')}</tbody></table><div class="rows">` +
    Object.entries(U.g).map(([k, n]) => [k, `${esc(n)} 몫 ${pc(R.groups[k], 0)}`]).map(([k, t]) => barRow(t, usd(x.gUsed[k]), x.gUsed[k], 0, Math.max(x.gCap[k], x.gUsed[k]), [], `한도 ${usd(x.gCap[k])}${x.use ? '' : ' (C단계 가정)'}`, '')).join('') + barRow(`${esc(U.ero)} 예외`, usd(x.ero.used), x.ero.used, 0, x.ero.cap, [], `${esc(U.base)}의 ${pc(R.erosion.cap, 0)}인 ${usd(x.ero.cap)}까지`, '') + '</div>';
}
function weights() {
  const w = X.W, K = R.tech, p0 = v => pc(v, 0), of = g => names(Object.keys(R.assets).filter(s => R.assets[s].g === g)), r = []; say('w-t', w.tech > K.stop ? 'AI·테크 비중이 상한을 넘었어요' : w.tech >= K.warn ? 'AI·테크 비중이 경보선에 닿았어요' : 'AI·테크 비중은 경보선 아래예요');
  say('w-s', `총액 ${usd(w.port)}은 저장된 수량에 ${X.asOf} 종가를 곱한 값이에요. 현금은 넣지 않았어요.`);
  r.push(barRow('AI·테크', pc(w.tech), w.tech, .4, .75, [K.warn, K.stop, K.stopE], `경보 ${p0(K.warn)}, 상한 ${p0(K.stop)}(E단계 ${p0(K.stopE)}) · S&P500 ETF도 테크로 보면 ${pc(w.techAlt)}`, w.tech >= K.warn ? '감속' : '여유', w.tech >= K.warn));
  r.push(barRow(esc(nm(CASH)), pc(w.sgov), w.sgov, 0, .4, [R.band.low, R.band.high], `목표 ${p0(R.band.low)}~${p0(R.band.high)} · ${usd(w.cash)}`, w.sgov > R.band.high ? '초과' : w.sgov < R.band.low ? '미달' : '목표 안', w.sgov > R.band.high || w.sgov < R.band.low));
  for (const h of w.top) r.push(barRow(esc(h.a.n), pc(h.w), h.w, 0, .15, [R.single.cap], `한 종목 상한 ${p0(R.single.cap)}`, h.w >= R.single.cap ? '매수 중단' : '', h.w >= R.single.cap));
  r.push(barRow(esc(U.g.shield), pc(w.shield), w.shield, 0, .05, [R.shield.target], `${esc(of('shield'))} 합계, 목표 ${p0(R.shield.target)} 이상`, w.shield < R.shield.target ? '부족' : '충족', w.shield < R.shield.target));
  r.push(barRow('AI 인프라', pc(w.infra), w.infra, 0, .05, [R.infra.cap], `${esc(of('infra'))} 합계, 상한 ${p0(R.infra.cap)}`, w.infra >= R.infra.cap ? '상한' : '여유', w.infra >= R.infra.cap));
  r.push(barRow('한국 자산', pc(w.korea), w.korea, 0, .25, [R.korea.cap], `기초자산 기준 상한 ${p0(R.korea.cap)} · 간접 노출은 빠져 있어요`, w.korea >= R.korea.cap ? '상한' : '여유', w.korea >= R.korea.cap));
  $('wgt').innerHTML = r.join('');
  const calm = X.now.vix < R.supply.calmVix, k = X.korea, bySym = {}; X.falls.forEach(f => (bySym[f.sym] ||= []).push(md(f.d)));
  const mon = X.asOf.slice(0, 7), sup = got.ledger.filter(e => e.cls === 'supply' && e.side !== 'sell' && e.date.startsWith(mon)).reduce((s, e) => s + e.qty * e.price, 0);
  $('sup').innerHTML = `<div class="row"><div class="top"><b>${esc(T.supT)} ${usd(R.supply.monthly)}</b><span class="tag">${esc(A.supply)}</span></div><span class="small">${calm ? `${+mon.slice(5)}월에 적힌 금액은 ${usd(sup)}이고 ${usd(Math.max(0, R.supply.monthly - sup))} 남았어요. ${esc(T.supCalm)} ${X.norm ? esc(T.norm) : w.tech >= K.stop ? '테크 신규 매수는 멈춰요.' : w.tech >= K.warn ? '테크 매수는 줄여요.' : ''}` : esc(T.supHot)}</span></div>
<div class="row"><div class="top"><b>이번 달 하루 ${pc(-R.supply.dropDay, 0)} 이상 하락</b><span class="num">${X.falls.length}번</span></div><span class="small">${X.falls.length ? Object.entries(bySym).map(([s, d]) => `${esc(nm(s))} ${d.join(', ')}`).join(' · ') : esc(T.noFall)}</span></div>
<div class="row"><div class="top"><b>${esc(T.koreaT)}</b><span class="num">${k.gates}/${R.korea.gates.length}</span></div><span class="small">${k.date} 코스피 ${n2(k.c)}는 장중 고점보다 ${pc(-k.drop)}, 종가 고점보다 ${pc(-k.dropC)} 낮아요. ${esc(T.korea)}</span></div>`;
}
function hold() {
  if (edit) return; const a = [...X.H].sort((p, q) => q.val - p.val), dates = [...new Set(a.map(h => h.asOf))].sort();
  say('hd-t', `보유 ${a.length}종목`); say('hd-s', dates.length ? `수량 기준일은 ${dates[0]}${dates.length > 1 ? `부터 ${dates[dates.length - 1]}까지` : ''}예요. 시세가 바뀌어도 수량은 그대로 남아요.` : '');
  $('hold').innerHTML = a.map(h => `<div class="row hrow" data-id="${esc(h._id)}"><div class="top"><b>${lab(h.sym)}</b><span class="num">${qtyF(h.qty)}주</span></div><div class="top"><span class="small">${usd(h.val)} · ${pc(h.w)}${h.date && h.date < X.asOf ? ` · ${md(h.date)} 종가` : ''}<br>${esc(h.asOf || '')} ${esc(h.src || '')}</span><button type="button" data-act="edit">고치기</button></div></div>`).join('') + (X.miss.length ? `<p class="small">시세가 없는 종목: ${X.miss.map(esc).join(', ')}</p>` : '');
}
function ledger() {
  const l = [...got.ledger].sort((p, q) => q.date.localeCompare(p.date) || String(q._id).localeCompare(String(p._id))), p = X.phase, b = book().phase;
  say('ld-t', p.open ? `${md(p.opened)}에 시작한 위기 국면 장부` : '집행 장부'); say('ld-s', `장부는 ${b.checkedTo || '확인한 날이 없고'}${b.checkedTo ? '까지 확인된 기록이에요.' : ', 새로 입력할 수 있어요.'} ${T.led}`);
  $('led').innerHTML = l.map(e => `<div class="row" data-id="${esc(e._id)}"><div class="top"><b>${esc(nm(e.sym))} ${qtyF(e.qty)}주${e.side === 'sell' ? ' 매도' : ''}</b><span class="num">${usd2(e.qty * e.price)}</span></div><div class="top"><span class="small">${esc(e.date)} · ${usd2(e.price)} · ${CLS[e.cls] || ''}<br>${esc(e.src || '')}</span><button type="button" data-act="del">${delAsk === e._id ? '한 번 더 누르면 지워요' : '지우기'}</button></div></div>`).join('') || '<p class="small">적힌 체결이 없어요.</p>';
  if (![...document.querySelectorAll('#phase input')].includes(document.activeElement)) { $('p-base').value ||= b.base ?? ''; $('p-open').value ||= b.opened ?? ''; $('p-pend').value ||= b.pending ?? 0; }
  say('p-src', b.src ? `${U.base} 출처: ${b.src}` : ''); const nw = !p.open && (X.use || X.slow); $('p-new').hidden = !nw; if (nw) say('p-new-t', `${X.st.id}단계라 새 국면이 시작돼요. 지금 ${nm(CASH)} ${usd(X.W.cash)}를 ${U.base}으로 저장할까요?`);
}
function rulesText() {
  if ($('open').dataset.done) return; $('open').dataset.done = 1;
  $('open').innerHTML = R.open.map(o => `<div class="row"><div class="top"><b>${esc(o.q)}</b><span class="tag">${esc(o.art)}</span></div><span class="small">${esc(o.how)}</span></div>`).join('');
  say('r-src', `시세는 Yahoo Finance 일봉이에요. 10년물은 Yahoo의 ^TNX라 재무부 고시와 0.01~0.05%p쯤 다를 수 있어요. 마지막으로 만든 때는 ${new Date(D.built).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })}예요.${D.notes.length ? ' 확인할 점: ' + D.notes.join(', ') + '.' : ''}`);
}

// ---- 저장
const fresh = {}; // 서버가 확인한 목록만 고칩니다
async function guard(fn, where) { if (busy) return; if (!db || dbState !== 'ok' || !Object.keys(got).every(k => fresh[k])) { say(where, '저장된 기록을 아직 확인하지 못했어요. 잠시 뒤 다시 눌러 주세요.'); return; } busy = true; say(where, '저장하는 중이에요.'); try { say(where, await fn() || '저장했어요.'); } catch (e) { say(where, '저장하지 못했어요. 다시 눌러 주세요.'); } busy = false; }
const strip = o => { const { _id, a, p, val, w, date, ...r } = o; return r; };
const setHold = (sym, dq, d) => { const h = got.holdings.find(z => z.sym === sym); const q = Math.round(((h?.qty || 0) + dq) * 1e6) / 1e6; if (q < 0) throw new Error('neg'); return db.doc('holdings/' + (h?._id || sym)).set({ ...(h ? strip(h) : { sym }), qty: q, asOf: h?.asOf > d ? h.asOf : d, src: '거래 입력' }); };
function wire() {
  $('hold').addEventListener('click', e => {
    const b = e.target.closest('button'), row = e.target.closest('.hrow'); if (!b || !row) return; const h = got.holdings.find(z => z._id === row.dataset.id); if (!h) return;
    if (b.dataset.act === 'edit') { edit = h._id; row.innerHTML = `<label>${esc(nm(h.sym))} 수량<input id="q-edit" inputmode="decimal" autocomplete="off" value="${h.qty}"></label><div class="ctl"><button type="button" data-act="save" class="main">저장</button><button type="button" data-act="cancel">취소</button></div><span class="small" id="q-msg" role="status"></span>`; $('q-edit').focus(); }
    if (b.dataset.act === 'cancel') { edit = null; hold(); }
    if (b.dataset.act === 'save') { const q = parseFloat($('q-edit').value.replace(/,/g, '')); if (!(q >= 0)) return say('q-msg', '0 이상의 숫자로 적어 주세요.'); guard(async () => { await db.doc('holdings/' + h._id).set({ ...strip(h), qty: q, asOf: today(), src: '직접 입력' }); edit = null; setTimeout(compute); }, 'q-msg'); }
  });
  $('todo').addEventListener('click', e => { const b = e.target.closest('button[data-gap]'); if (!b) return; guard(async () => { const g = got.book.find(z => z._id === 'gaps'); await db.doc('book/gaps').set({ items: g.items.filter((_, i) => i !== +b.dataset.gap) }); }, 'td-msg'); });
  $('all-ok').onclick = () => guard(async () => { const d = today(); await Promise.all(got.holdings.map(h => db.doc('holdings/' + h._id).set({ ...strip(h), asOf: d, src: '직접 확인' }))); }, 'hd-msg');
  $('led-ok').onclick = () => guard(async () => { await db.doc('book/phase').update({ checkedTo: today() }); }, 'ld-msg');
  $('led').addEventListener('click', e => {
    const b = e.target.closest('button'), row = e.target.closest('.row'); if (!b) return; const it = got.ledger.find(z => z._id === row.dataset.id); if (!it) return;
    if (delAsk !== it._id) { delAsk = it._id; ledger(); return; } delAsk = null;
    guard(async () => { if (it.applied) { await setHold(it.sym, it.side === 'sell' ? it.qty : -it.qty, it.date); if (it.sgov) await setHold(CASH, it.sgov, it.date); } await db.doc('ledger/' + it._id).delete(); return it.applied ? '지우고 수량도 되돌렸어요.' : '장부에서 지웠어요. 보유 수량은 그대로예요.'; }, 'ld-msg');
  });
  $('trade').addEventListener('submit', e => {
    e.preventDefault(); const num = i => parseFloat($(i).value.replace(/[,$]/g, '')), t = { date: $('t-date').value || today(), sym: $('t-sym').value, side: $('t-side').value, qty: num('t-qty'), price: num('t-price'), cls: $('t-cls').value, sgov: num('t-sgov') || 0, applied: $('t-apply').checked, src: '페이지 입력', at: Date.now() };
    if (!t.sym || !(t.qty > 0) || !(t.price > 0)) return say('t-msg', '종목, 수량, 체결가를 적어 주세요.');
    if (t.sgov < 0) return say('t-msg', nm(CASH) + ' 매도 수량은 0 이상으로 적어 주세요.');
    const have = s => got.holdings.find(h => h.sym === s)?.qty || 0; if (t.date > today()) return say('t-msg', '체결일이 오늘보다 뒤예요.');
    if (t.applied && t.side === 'sell' && t.qty > have(t.sym)) return say('t-msg', '가진 수량보다 많아요.'); if (t.applied && t.sgov > have(CASH)) return say('t-msg', `가진 ${nm(CASH)}보다 많아요.`);
    if (t.sym === CASH && t.sgov) return say('t-msg', `${nm(CASH)}를 사고팔 때는 아래 ${nm(CASH)} 칸을 비워 주세요.`);
    guard(async () => {
      const P = book().phase, core = t.side === 'buy' && (t.cls === 'reg' || t.cls === 'e86');
      if (core) {
        const fix = X.phase.open ? { ...(P.fixed || {}) } : {}, it = X.items.find(i => i.sym === t.sym);
        if (it && t.cls === 'reg' && t.date >= X.asOf) for (const k of it.tiers) if (k.live && !k.fixed) { const o = X.orders.find(z => z.sym === t.sym && z.tier === k.k); fix[t.sym + k.k] = Math.round(100 * (k.k > 1 && o ? k.used + o.amt : k.budget)) / 100; }
        if (it && t.cls === 'e86' && !it.tiers[1].fixed) fix[t.sym + 2] = Math.round(100 * it.tiers[1].budget) / 100;
        if (!X.phase.open) { await db.doc('book/phase').set({ opened: t.date, base: Math.round(100 * X.W.cash) / 100, pending: 0, fixed: fix, checkedTo: P.checkedTo || t.date, src: `${t.date} 국면 시작 때 ${nm(CASH)} 평가액` }); $('p-base').value = $('p-open').value = $('p-pend').value = ''; }
        else if (JSON.stringify(fix) !== JSON.stringify(P.fixed || {})) await db.doc('book/phase').update({ fixed: fix });
      }
      const ref = db.doc('ledger/' + t.date.replace(/-/g, '') + '-' + t.at.toString(36)); await ref.set({ ...t, applied: false });
      if (t.applied) try { await setHold(t.sym, t.side === 'sell' ? -t.qty : t.qty, t.date); if (t.sgov) await setHold(CASH, -t.sgov, t.date); await ref.update({ applied: true }); } catch (e) { return '장부에는 넣었지만 보유 수량은 다 바꾸지 못했어요. 수량을 직접 확인해 주세요.'; } for (const i of ['t-date', 't-qty', 't-price', 't-sgov']) $(i).value = ''; keep(); return t.applied ? '장부와 보유 수량에 넣었어요.' : '장부에만 넣었어요.';
    }, 't-msg');
  });
  $('phase').addEventListener('submit', e => { e.preventDefault(); const b = parseFloat($('p-base').value.replace(/[,$]/g, '')), p = parseFloat($('p-pend').value.replace(/[,$]/g, '')) || 0, o = $('p-open').value; if (!(b > 0) || !o || p < 0) return say('p-msg', `시작일과 ${U.base}을 적어 주세요.`); guard(async () => { const P = book().phase, same = P.base === b && P.opened === o; await db.doc('book/phase').set({ ...strip(P), base: b, opened: o, pending: p, src: same ? P.src || '' : `${today()} 직접 입력` }); }, 'p-msg'); });
  $('p-new-b').onclick = () => guard(async () => { const f = X.TL.filter(t => t.d > (X.phase.closed || '')).find(t => t.stage >= 'C' || t.slow) || X.now; await db.doc('book/phase').set({ opened: f.d, base: Math.round(100 * X.W.cash) / 100, pending: 0, fixed: {}, checkedTo: today(), src: `${today()} ${nm(CASH)} 평가액` }); $('p-base').value = $('p-open').value = $('p-pend').value = ''; }, 'p-msg');
  $('lines').addEventListener('submit', e => { e.preventDefault(); const f = e.target, s = f.dataset.s, m = f.querySelector('[role=status]'); m.id = 'moat-msg'; const o = { sym: s, n1: f.n1.value.trim(), n2: f.n2.value.trim(), moat: f.moat.value, dual: f.dual.checked, ok: !!f.moat.value, date: today(), src: `${today()} 직접 기록` }; document.activeElement.blur(); guard(async () => { await db.doc('moat/' + s).set(o); }, 'moat-msg'); });
  const auto = () => { const h = got.holdings?.find(z => z.sym === $('t-sym').value), d = $('t-date').value || today(), late = h && d < h.asOf; $('t-apply').checked = !late; say('t-apply-n', late ? `이 종목 수량은 ${h.asOf} 기준이라 이 거래가 이미 들어 있을 수 있어요. 빠져 있다면 켜 주세요.` : ''); };
  $('t-sym').onchange = $('t-date').onchange = auto;
  $('t-side').onchange = () => say('t-note', $('t-side').value === 'sell' ? T.sell || '' : '');
}
function connect() {
  db = Store; let q = 0; const later = () => { cancelAnimationFrame(q); q = requestAnimationFrame(compute); };
  for (const k in got) Store.collection(k).onSnapshot(l => { got[k] = l; fresh[k] = 1; if (ready()) dbState = 'ok'; later(); });
  Store.onrules = () => { useRules(); later(); };
}
// ---- 화면 전환과 상태 유지
function route() { const h = location.hash.slice(1), m = h !== 'stock-list' && /^stock-([a-z0-9-]+)$/i.exec(h), was = document.body.dataset.view, el = h ? $(h) : null, v = m ? 'stock' : el?.closest('#v-home') ? 'home' : 'market'; document.body.dataset.view = v; for (const a of document.querySelectorAll('nav.main a')) a.dataset.v === v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); if (m) { Stock.show(m[1].toUpperCase()); scrollTo(0, 0); } else { stagePic(); if (was !== v) el && !['market', 'portfolio'].includes(h) ? el.scrollIntoView() : scrollTo(0, 0); else if (h === 'market' || h === 'portfolio') scrollTo(0, 0); } }
// ---- 이 기기의 파일
const when = s => s ? new Date(s).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }) : '없음';
function filePanel() {
  const m = Store.meta(), n = Store.count(), has = Store.rules() || n.holdings || n.ledger;
  say('f-t', has ? '내 기록은 이 기기에만 있어요' : '내 기록 파일을 불러와 주세요');
  say('f-s', has ? `보유 ${n.holdings}건, 장부 ${n.ledger}건이 이 브라우저에 저장돼 있어요. 마지막 변경은 ${when(m.changed)}, 마지막 백업은 ${when(m.backup)}예요.` : '규칙, 보유, 장부가 든 파일 하나를 고르면 바로 계산돼요. 파일 내용은 이 브라우저에만 저장되고 인터넷으로 보내지 않아요.');
  say('f-w', has && m.changed && (!m.backup || m.backup < m.changed) ? '마지막 백업 뒤에 바뀐 기록이 있어요.' : ''); $('f-out').hidden = $('f-clear').hidden = !has; $('f-undo').hidden = !Store.canUndo();
}
let waiting = null, clearAsk = false;
function fileWire() {
  $('f-out').onclick = () => { try { const u = URL.createObjectURL(new Blob([Store.export()], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `my-board-backup-${today().replace(/-/g, '')}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1e4); say('f-msg', '백업 파일을 저장했어요. 다른 기기에서 이 파일을 불러오면 그대로 옮겨져요.'); } catch (e) { say('f-msg', '파일을 만들지 못했어요.'); } filePanel(); };
  $('f-in').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; waiting = null; $('f-yes').hidden = true;
    let o; try { o = Store.parse(await f.text()); } catch (x) { return say('f-msg', x.message.startsWith('파일') ? x.message : '파일을 읽지 못했어요. 이 페이지에서 저장한 파일인지 확인해 주세요.'); }
    const n = Store.count(), m = Store.meta(); if (!(n.holdings || n.ledger || Store.rules())) return apply(o);
    waiting = o; $('f-yes').hidden = false; say('f-msg', `파일은 ${when(o.exported)}에 저장한 것이에요. 보유 ${o.n.holdings}건, 장부 ${o.n.ledger}건이 들어 있어요. 불러오면 이 기기의 기록을 통째로 바꿔요.${m.changed && o.exported < m.changed ? ' 이 기기의 기록이 파일보다 나중에 바뀌었어요.' : ''}`);
  };
  const apply = o => { try { Store.import(o); say('f-msg', '파일을 불러왔어요.'); } catch (e) { say('f-msg', '이 브라우저에 저장하지 못했어요. 시크릿 창이 아닌지 확인해 주세요.'); } waiting = null; $('f-yes').hidden = true; resetForms(); filePanel(); };
  $('f-yes').onclick = () => waiting && apply(waiting);
  $('f-undo').onclick = () => { Store.undo(); say('f-msg', '바로 앞의 기록으로 되돌렸어요.'); resetForms(); filePanel(); };
  $('f-clear').onclick = () => { if (!clearAsk) { clearAsk = true; say('f-clear', '한 번 더 누르면 지워요'); setTimeout(() => { clearAsk = false; say('f-clear', '이 기기에서 지우기'); }, 5000); return; } Store.clear(); say('f-msg', '이 기기의 기록을 지웠어요.'); resetForms(); filePanel(); };
}
function resetForms() { edit = delAsk = null; for (const i of F) if ($(i).tagName === 'INPUT') $(i).value = ''; delete $('open').dataset.done; }
// 공개 종목 목록 위에 불러온 규칙을 얹습니다
let base, lack = [];
function useRules() {
  const r = Store.rules(); R = r ? { ...r, assets: { ...base.assets, ...r.assets } } : base; CASH = R.cashSym; U = R.ui || {}; A = R.arts || {}; T = R.tx || {}; CLS = U.cls || {};
  const need = r ? [...Object.keys(r.core.claim), ...Object.keys(r.shield.items), ...Object.keys(r.semi.items), r.cashSym] : []; lack = need.filter(s => !D.px[s]);
  document.body.dataset.rules = r ? (lack.length ? 'lack' : 'yes') : 'no'; if (r) labels(); Market.list(R);
}
function labels() {
  $('t-cls').innerHTML = Object.entries(CLS).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
  $('t-sym').innerHTML = '<option value="">고르기</option>' + Object.keys(R.assets).map(s => `<option value="${s}">${esc(nm(s))}${nm(s) !== s && !s.includes('.') ? ` (${s})` : ''}</option>`).join('');
  say('l-sgov', `같이 판 ${nm(CASH)} 수량`); say('l-base', `${U.base}(달러)`); say('l-base2', `${U.base}과 시작일 고치기`); say('op-t', `아직 정해지지 않은 규칙 ${R.open.length}가지`); say('op-s', T.openSub || ''); say('op-m', T.mood || '');
}
const keep = () => {};
async function start() {
  let S; try { [S, D] = await Promise.all(['symbols.json', 'data.json'].map(async f => { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw 0; return r.json(); })); } catch (e) { for (const i of ['h-title', 'm-title']) say(i, '자료를 불러오지 못했어요'); for (const i of ['h-lead', 'm-lead']) say(i, '잠시 뒤 페이지를 새로 열어 주세요.'); return; }
  base = { assets: Object.fromEntries(S.map(x => [x.s, { n: x.n, g: '' }])) }; R = base;
  wire(); fileWire(); Stock.init(D, R); Market.init(D, R); connect(); useRules(); filePanel(); compute(); addEventListener('hashchange', route); route(); new ResizeObserver(stagePic).observe($('stage'));
}
start();
}
