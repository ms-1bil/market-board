// VIX 예비 자료를 읽습니다. 모두 [날짜, 시가, 고가, 저가, 종가, 거래량] 줄로 맞춥니다.
const ok = r => /^\d{4}-\d\d-\d\d$/.test(r[0]) && r.slice(1, 5).every(v => Number.isFinite(v) && v > 0);
const lines = t => t.replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.split(',').map(x => x.trim().replace(/^"|"$/g, '')));
// Cboe: DATE,OPEN,HIGH,LOW,CLOSE (날짜는 MM/DD/YYYY)
export function cboe(text) {
  const [h, ...b] = lines(text), i = ['DATE', 'OPEN', 'HIGH', 'LOW', 'CLOSE'].map(k => h.map(x => x.toUpperCase()).indexOf(k));
  if (i.includes(-1)) throw new Error('형식이 다름');
  return b.map(c => { const m = /^(\d\d?)\/(\d\d?)\/(\d{4})$/.exec(c[i[0]] || ''); return [m ? `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : c[i[0]] || '', ...i.slice(1).map(k => parseFloat(c[k])), 0]; }).filter(ok);
}
// FRED: observation_date,VIXCLS (빈 날은 비어 있거나 점). 종가만 있습니다.
export function fred(text) {
  const [h, ...b] = lines(text), k = h.indexOf('VIXCLS'); if (k < 1) throw new Error('형식이 다름');
  return b.map(c => { const v = parseFloat(c[k]); return [c[0], v, v, v, v, 0]; }).filter(ok);
}
// 가진 자료 뒤에 이어 붙입니다. 이미 있는 날은 바꾸지 않고, 겹치는 최근 날의 값이 크게 다르면 쓰지 않습니다.
export function extend(rows, more, until, since) {
  const m = more.filter(r => r[0] <= until && r[0] >= since).sort((a, b) => a[0] < b[0] ? -1 : 1);
  if (!rows.length) { if (m.length < 250) throw new Error('자료가 짧음'); return { rows: m, from: m[0][0] }; }
  const at = new Map(m.map(r => [r[0], r[4]])), same = rows.slice(-20).filter(r => at.has(r[0]));
  if (same.length < 5) throw new Error('겹치는 날이 적어 비교할 수 없음');
  if (same.some(r => Math.abs(at.get(r[0]) - r[4]) > .3)) throw new Error('Yahoo와 값이 다름');
  const add = m.filter(r => r[0] > rows.at(-1)[0]); return { rows: [...rows, ...add], from: add[0]?.[0] || null };
}
