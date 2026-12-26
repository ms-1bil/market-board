// 지어낸 규칙과 가격으로 계산기를 시험합니다. 실제 규칙이나 기록은 들어 있지 않습니다.
import { createRequire } from 'node:module';
import { cboe, fred, extend } from '../scripts/vix.mjs';
const q = createRequire(import.meta.url), E = q('../site/engine.js'), C = q('../site/calc.js');
let bad = 0; const eq = (n, a, b, t = 1e-6) => { const ok = typeof b === 'number' ? Math.abs(a - b) <= t : JSON.stringify(a) === JSON.stringify(b); if (!ok) { bad++; console.log('FAIL', n, JSON.stringify(a), '≠', JSON.stringify(b)); } else console.log('  ok', n); };
const throws = (n, f) => { try { f(); } catch (e) { return console.log('  ok', n); } bad++; console.log('FAIL', n); };

// 지어낸 규칙: 숫자는 모두 시험용
const R = {
  stages: [{ id: 'A', name: '하나', min: 0, use: 0 }, { id: 'B', name: '둘', min: 50, use: 0 }, { id: 'C', name: '셋', min: 60, use: .1 }, { id: 'D', name: '넷', min: 70, use: .5 }, { id: 'E', name: '다섯', min: 80, use: 1 }],
  minCash: .01, cashSym: 'CASH', techAltSym: 'ALT', slow: { months: 1, drop: -.5, vixBelow: 60, use: .1 }, phase: { closeVix: 50, closeDays: 3 },
  groups: { core: .5, shield: .3, semi: .2 }, core: { reserve: .9, claim: { AAA: .6, BBB: .4 }, tiers: [.05, .06, .07], lockTiers: [.4, .41, .42], verified: { AAA: { v: 100, alt: 100 }, BBB: { v: 100, alt: 100 } } },
  shield: { vix: 60, target: .01, split: [.5, .5], items: { CCC: { share: 1, abs: [50, 40] } } }, semi: { split: [.5, .5], items: { DDD: { share: 1, drop: [.05, .5], vix: 60 } } },
  erosion: { vixBelow: 60, drop: .5, part: .5, cap: .01 }, dlock: { onY: 90, onVix: 90, offY: 80, offVix: 10, offDays: 2, callY: 95 }, band: { low: .01, high: .99 }, tech: { warn: .8, stop: .9, stopE: .95 },
  single: { cap: .5 }, infra: { cap: .5 }, korea: { cap: .5, gates: [.5, .6] }, supply: { dropDay: -.2 }, arts: { core: 'x', shield: 'y', semi: 'z' },
  assets: { AAA: { n: 'A', g: 'core', tech: 1 }, BBB: { n: 'B', g: 'core', tech: 1 }, CCC: { n: 'C', g: 'shield' }, DDD: { n: 'D', g: 'semi', tech: 1 }, CASH: { n: 'M', g: 'cash', fund: 1 }, ZZZ: { n: 'Z', g: '', fund: 1 }, ALT: { n: 'T', g: '', fund: 1 } }
};
const days = []; for (let t = Date.UTC(2020, 0, 1); days.length < 320; t += 864e5) if (![0, 6].includes(new Date(t).getUTCDay())) days.push(new Date(t).toISOString().slice(0, 10));
const flat = v => days.map(d => [d, v]), bar = (v, end = v) => ({ cur: 'USD', rows: days.map((d, i) => { const c = i === days.length - 1 ? end : v; return [d, c, c, c, c, 1]; }) });
const mk = (vix, end = {}) => { const V = flat(10); V.at(-1)[1] = vix; return { asOf: days.at(-1), vix: V, tnx: flat(1), spx: flat(100), krw: flat(1000), kospi: bar(100).rows, px: Object.fromEntries(Object.keys(R.assets).map(s => [s, bar(100, end[s])])) }; };
const hold = [{ sym: 'CASH', qty: 100 }, { sym: 'ZZZ', qty: 900 }], run = (M, B = {}) => E.run(R, M, { holdings: hold, ledger: [], phase: {}, ...B }), it = (x, s) => x.items.find(i => i.sym === s);

let x = run(mk(10)); eq('평온한 날은 주문 없음', [x.st.id, x.totalAvail, x.orders.length], ['A', 0, 0]); eq('총액', x.W.port, 100000); eq('현금 비중', x.W.sgov, .1);
x = run(mk(65, { AAA: 94.5, CCC: 50 })); eq('세 번째 단계 한도는 현금의 10%', x.totalAvail, 1000); eq('AAA 1차선', it(x, 'AAA').tiers[0].line, 95);
eq('AAA 1차 배정', it(x, 'AAA').tiers[0].budget, 1000 * .5 * .6 / 3); eq('주문', x.orders.map(o => [o.sym, o.tier, Math.round(o.amt * 100) / 100]), [['AAA', 1, 100], ['CCC', 1, 150]]);
const open = { phase: { opened: days.at(-3), base: 10000 }, ledger: [{ date: days.at(-2), sym: 'AAA', qty: 1, price: 60, cls: 'reg' }] };
x = run(mk(65, { AAA: 94 }), open); eq('쓴 돈을 뺀 한도', x.totalAvail, 940); eq('남은 1차 배정', it(x, 'AAA').tiers[0].left, 40);
x = run(mk(85), open); eq('전량 단계는 최소 현금을 남김', x.limit, Math.min(10000, 60 + 10000 - .01 * x.W.port));
x = run(mk(10), { phase: { opened: days.at(-10), base: 10000 } }); eq('낮은 날이 이어지면 국면 종료', x.phase.open, false);
eq('비율대로 나누기', E.prorate([{ amt: 80, w: 3 }, { amt: 40, w: 1 }], 100), [75, 25]); eq('요청보다 많이 주지 않기', E.prorate([{ amt: 10, w: 9 }, { amt: 100, w: 1 }], 50), [10, 40]);
eq('말일 넘기기', E.shiftMonths('2020-03-31', 1), '2020-02-29');

// 기술 지표
const up = Array.from({ length: 60 }, (_, i) => i + 1); eq('이동평균', C.sma(up, 5).at(-1), 58); eq('계속 오르면 RSI 100', C.rsi(up).at(-1), 100);
eq('흔들림이 없으면 변동성 0', C.realized(flat(5)).at(-1)[1], 0);

const wave = (n, end) => days.slice(-n).map((d, i) => { const v = i === n - 1 ? end : 100 + 10 * Math.sin(i / 3); return [d, v, v + 1, v - 1, v, 1000]; }), nr = e => C.near(wave(200, e));
eq('매수가 쪽이 먼저', [nr(92).at < .5, nr(108).at > .5, nr(92).at < nr(100).at], [true, true, true]); { const a = nr(100), z = C.levels(wave(200, 100), C.indicators(wave(200, 100))); eq('기준가는 종목 화면과 같음', [a.buy, a.target], [z.buy1, z.t1]); }
eq('기록이 짧으면 순서에서 뺌', C.near(wave(20, 100)), null); eq('간격이 좁으면 표시', C.near(days.slice(-200).map((d, i) => { const v = 100 + (i % 2) * .01; return [d, v, v + .01, v - .01, v, 1]; })).flat, true);

// VIX 예비 자료
const c = cboe('DATE,OPEN,HIGH,LOW,CLOSE\r\n01/02/2020,13.4,13.7,12.4,12.47\r\n01/03/2020,15,16.2,13.1,14.02\r\n01/06/2020,,,,\r\n'); eq('Cboe 읽기', c, [['2020-01-02', 13.4, 13.7, 12.4, 12.47, 0], ['2020-01-03', 15, 16.2, 13.1, 14.02, 0]]);
eq('FRED 읽기', fred('observation_date,VIXCLS\n2020-01-01,\n2020-01-02,12.47\n2020-01-03,.\n'), [['2020-01-02', 12.47, 12.47, 12.47, 12.47, 0]]);
throws('다른 형식은 거절', () => cboe('<html>')); throws('다른 형식은 거절(FRED)', () => fred('<html>'));
const full = days.map((d, i) => [d, 10 + i % 7, 10 + i % 7, 10 + i % 7, 10 + i % 7, 0]), short = full.slice(0, -1), z = extend(short, full, days.at(-1), days[0]);
eq('빠진 하루 잇기', [z.rows.length, z.from], [full.length, days.at(-1)]); eq('새 값이 없으면 그대로', extend(full, full, days.at(-1), days[0]).from, null);
eq('Yahoo가 통째로 없을 때', extend([], full, days.at(-1), days[0]).from, days[0]); throws('값이 다르면 쓰지 않음', () => extend(short, full.map(r => [r[0], 1, 1, 1, r[4] + 1, 0]), days.at(-1), days[0]));
console.log(bad ? `실패 ${bad}건` : '모두 통과'); process.exit(bad ? 1 : 0);
