// 시세를 받아 site/data.json을 만듭니다. 하나라도 꼭 필요한 값이 없으면 멈추고, 지난 화면이 그대로 남습니다.
//   node scripts/build.mjs            새로 받기 (약 1분 30초)
//   node scripts/build.mjs --cached   RAW_DIR에 받아 둔 응답 재사용 (시험용)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cboe, fred, extend } from './vix.mjs';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), S = JSON.parse(readFileSync(join(root, 'site/symbols.json'))).map(x => x.s);
const raw = process.env.RAW_DIR || '/tmp/board-raw', cached = process.argv.includes('--cached'); mkdirSync(raw, { recursive: true });
const sleep = s => new Promise(r => setTimeout(r, s * 1000)), p4 = v => Math.round(v * 1e4) / 1e4;

async function download(url, file) {
  const f = join(raw, file);
  if (!(cached && existsSync(f))) for (let t = 0; ; t++) {
    let code = '000'; try { code = execFileSync('curl', ['-sL', '-m', '25', '-A', 'Mozilla/5.0', '-o', f, '-w', '%{http_code}', url]).toString(); } catch (e) { /* 시간 초과나 연결 실패 */ }
    await sleep(1.5);
    if (code === '200') break;
    if (t >= 2 || !['429', '500', '502', '503', '000'].includes(code)) throw new Error(`HTTP ${code}`);
    await sleep(code === '429' ? 60 : 5);
  }
  return f;
}
async function yahoo(sym, range = '3y', interval = '1d') {
  try {
    const f = await download(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${range}&interval=${interval}&events=split`, encodeURIComponent(sym) + (interval === '1d' ? '' : '-' + interval) + '.json');
    const r = JSON.parse(readFileSync(f)).chart.result[0], q = r.indicators.quote[0], m = r.meta, tz = m.exchangeTimezoneName;
    const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz }), day = t => fmt.format(new Date(t * 1000));
    // 종가가 비어 있는 날은 버립니다. 채워 넣지 않습니다.
    const rows = r.timestamp.map((t, i) => [day(t), q.open[i], q.high[i], q.low[i], q.close[i], q.volume[i]])
      .filter(x => x.slice(1, 5).every(v => v != null && v > 0)).map(x => [x[0], ...x.slice(1, 5).map(p4), x[5] || 0]);
    // 장이 아직 안 끝난 날의 임시 가격도 버립니다 (마감 뒤 15분까지)
    const end = m.currentTradingPeriod?.regular?.end; if (end && rows.length && rows.at(-1)[0] === day(end) && statSync(f).mtimeMs / 1000 < end + 900) rows.pop();
    if (rows.length < 2) throw new Error('자료가 비어 있음');
    const time = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(new Date(m.regularMarketTime * 1000));
    const splits = Object.values(r.events?.splits || {}).map(s => ({ d: day(s.date), n: s.numerator / s.denominator }));
    return { rows, cur: m.currency, live: { price: m.regularMarketPrice, date: day(m.regularMarketTime), time }, splits };
  } catch (e) { throw new Error(`Yahoo ${sym}: ${e.message}`); }
}

const T = {}, missing = [], log = [];
// 1. 꼭 있어야 하는 지표. 첫 요청이 막히면 여기서 바로 멈춥니다.
for (const s of ['^GSPC', '^IXIC', '^TNX', '^VXN', '^KS11', '^KQ11', 'DX-Y.NYB', 'KRW=X']) T[s] = await yahoo(s);
// 2. VIX. Yahoo에 없거나 하루 이상 늦으면 Cboe, 그다음 FRED로 뒤를 잇습니다.
const last = s => T[s].rows.at(-1)[0], want = last('^GSPC'); let vix = null, vsrc = { name: 'Yahoo' };
try { vix = await yahoo('^VIX'); } catch (e) { log.push(e.message); }
if (!vix || vix.rows.at(-1)[0] < want) for (const [name, url, file, read] of [
  ['Cboe', 'https://cdn.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv', 'cboe.csv', cboe],
  ['FRED', 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=VIXCLS', 'fred.csv', fred]]) {
  try {
    const add = extend(vix?.rows || [], read(readFileSync(await download(url, file), 'utf8')), want, T['^GSPC'].rows[0][0]);
    if (add.from) { vix = { cur: 'USD', live: { date: '' }, splits: [], ...(vix || {}), rows: add.rows }; vsrc = { name, from: add.from }; }
    if (vix && vix.rows.at(-1)[0] >= want) break;
  } catch (e) { log.push(`${name}: ${e.message}`); }
}
if (!vix) throw new Error('VIX를 세 곳에서 모두 받지 못했습니다: ' + log.join(' / ')); T['^VIX'] = vix;
// 3. 없어도 되는 지표
for (const s of ['^DJI', '^NDX', '^VXD', 'BTC-USD']) try { T[s] = await yahoo(s); } catch (e) { missing.push(s); log.push(e.message); }
let btc200w = null; try { const w = (await yahoo('BTC-USD', '5y', '1wk')).rows.map(r => r[4]); if (w.length >= 200) btc200w = p4(w.slice(-200).reduce((a, b) => a + b, 0) / 200); } catch (e) { missing.push('BTC 200주선'); }
// 4. 종목. 열에 하나까지는 빠져도 '자료 없음'으로 두고 계속합니다.
const lost = [], most = Math.max(3, Math.floor(S.length / 10)); for (const s of S) try { T[s] = await yahoo(s); } catch (e) { lost.push(s); log.push(e.message); if (lost.length > most) throw new Error(`종목 시세가 ${lost.length}개 빠졌습니다: ` + lost.join(', ')); }
const have = S.filter(s => T[s]);

// 기준일: 미국 지표와 미국 종목이 모두 가진 마지막 날. 일주일 넘게 멈춘 종목은 따로 알립니다.
const old = new Date(Date.parse(want) - 7 * 864e5).toISOString().slice(0, 10), us = have.filter(s => T[s].cur === 'USD'), notes = [];
const base = ['^GSPC', '^IXIC', '^TNX', '^VXN', '^VIX', ...us.filter(s => last(s) >= old)], asOf = base.map(last).sort()[0];
for (const s of us) if (last(s) < old) notes.push(`${s} 마지막 종가 ${last(s)}`);
const cut = s => T[s].rows.filter(r => r[0] <= asOf), cl = s => cut(s).map(r => [r[0], r[4]]);
for (const s of base) if (cut(s).at(-1)?.[0] !== asOf) throw new Error(`${s}: ${asOf} 종가가 없습니다`);
const from = new Date(Date.parse(asOf) - 120 * 864e5).toISOString().slice(0, 10), px = {}, splits = [];
for (const s of have) {
  const r = cut(s); px[s] = { cur: T[s].cur, rows: r };
  for (const x of T[s].splits) if (x.d >= from) splits.push({ sym: s, ...x });
  const z = r.slice(-2); if (Math.abs(z[1][4] / z[0][4] - 1) > .25) notes.push(`${s} 하루 ${((z[1][4] / z[0][4] - 1) * 100).toFixed(1)}%: 분할이나 자료 오류인지 확인`);
}
const two = s => { const r = cut(s); return { date: r.at(-1)[0], close: r.at(-1)[4], prev: r.at(-2)[4] }; };
const live = {}; for (const s of [...have, '^VIX']) if (T[s].live.date > asOf) live[s] = T[s].live;
const NM = { '^GSPC': 'S&P 500', '^IXIC': '나스닥 종합', '^DJI': '다우존스', '^NDX': '나스닥 100', '^KS11': '코스피', '^KQ11': '코스닥', '^VIX': 'VIX', '^VXN': 'VXN', '^VXD': 'VXD', '^TNX': '미국 10년물', 'DX-Y.NYB': '달러인덱스', 'KRW=X': '원/달러', 'BTC-USD': '비트코인' };
// 시장 지표는 기준일로 자르지 않고 저마다의 마지막 종가까지 둡니다.
const market = Object.fromEntries(Object.entries(NM).map(([s, n]) => [s, { n, rows: (T[s]?.rows || []).map(r => [r[0], r[4]]) }]));
const D = { asOf, built: new Date().toISOString(), sources: { vix: vsrc }, missing, lost, notes, splits, live, market, btc200w, px, vix: cl('^VIX'), tnx: cl('^TNX'), spx: cl('^GSPC'), kospi: cut('^KS11').slice(-300), krw: cl('KRW=X').slice(-120), ixic: cl('^IXIC'), vxn: cl('^VXN'), macro: { vix: two('^VIX'), dxy: two('DX-Y.NYB'), tnx: two('^TNX') } };
writeFileSync(join(root, 'site/data.json'), JSON.stringify(D).replace(/\],\[/g, '],\n['));
console.log(JSON.stringify({ asOf, kr: market['^KS11'].rows.at(-1)[0], vix: vsrc, missing, lost, notes, log }, null, 1));
