// 새 data.json이 화면에 올려도 되는 상태인지 봅니다. 하나라도 어긋나면 실패로 끝나 지난 화면이 남습니다.
//   node scripts/check.mjs           검사
//   node scripts/check.mjs --write   검사한 뒤 status.json 고치기
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const at = p => new URL('../' + p, import.meta.url), D = JSON.parse(readFileSync(at('site/data.json'))), S = JSON.parse(readFileSync(at('site/symbols.json'))), bad = [];
const day = /^\d{4}-\d\d-\d\d$/, ago = d => (Date.now() - Date.parse(d)) / 864e5, need = (c, t) => { if (!c) bad.push(t); };
need(day.test(D.asOf) && ago(D.asOf) < 10 && ago(D.asOf) > -1, `기준일이 이상함: ${D.asOf}`);
const series = (n, r, min) => { need(r.length >= min, `${n}: ${r.length}일뿐`); for (let i = 0; i < r.length; i++) if (!day.test(r[i][0]) || r[i].slice(1, r[i].length > 2 ? 5 : 2).some(v => !(v > 0)) || (i && r[i][0] <= r[i - 1][0])) { bad.push(`${n}: ${r[i][0]} 줄이 이상함`); break; } };
for (const [s, m] of Object.entries(D.market)) if (!D.missing.includes(s)) { series(s, m.rows, 260); const [a, b] = m.rows.slice(-2); if (a && b && !/^(\^V|BTC)/.test(s)) need(Math.abs(b[1] / a[1] - 1) < .2, `${s}: 하루 만에 20% 넘게 바뀜`); }
for (const { s } of S) if (!D.lost.includes(s)) series(s, D.px[s]?.rows || [], 20);
for (const k of ['vix', 'tnx', 'spx', 'ixic', 'vxn']) { series(k, D[k], 260); need(D[k].at(-1)?.[0] === D.asOf, `${k}: 기준일 값이 없음`); }
need(D.lost.length <= Math.max(3, Math.floor(S.length / 10)), '빠진 종목이 너무 많음');
const f = at('status.json'), old = existsSync(f) ? JSON.parse(readFileSync(f)) : {}, now = { us: D.asOf, kr: D.market['^KS11'].rows.at(-1)[0], vix: D.sources.vix.name, missing: [...D.missing, ...D.lost] };
need(!old.us || D.asOf >= old.us, `기준일이 뒤로 감: ${old.us} → ${D.asOf}`);
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
if (process.argv.includes('--write')) writeFileSync(f, JSON.stringify(now) + '\n');
console.log('검사 통과', JSON.stringify(now));
