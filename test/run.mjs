// 지어낸 가격으로 계산식을 시험합니다.
import { createRequire } from 'node:module';
import { cboe, fred, extend } from '../scripts/vix.mjs';
const q = createRequire(import.meta.url), C = q('../site/calc.js');
let bad = 0; const eq = (n, a, b, t = 1e-6) => { const ok = typeof b === 'number' ? Math.abs(a - b) <= t : JSON.stringify(a) === JSON.stringify(b); if (!ok) { bad++; console.log('FAIL', n, JSON.stringify(a), '≠', JSON.stringify(b)); } else console.log('  ok', n); };
const throws = (n, f) => { try { f(); } catch (e) { return console.log('  ok', n); } bad++; console.log('FAIL', n); };

const days = []; for (let t = Date.UTC(2020, 0, 1); days.length < 320; t += 864e5) if (![0, 6].includes(new Date(t).getUTCDay())) days.push(new Date(t).toISOString().slice(0, 10));
const flat = v => days.map(d => [d, v]);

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
