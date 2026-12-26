// 저장소 주인이 남긴 '종목 바꾸기' 요청(Issue)을 읽어 site/symbols.json을 고칩니다. 다른 사람의 요청은 읽지 않습니다.
//   node scripts/edit.mjs                    요청 반영 (결과는 EDIT_OUT에 적어 둠)
//   node scripts/edit.mjs --reply success    요청마다 결과를 답하고 닫기
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
export const TITLE = '종목 바꾸기', MAX = 100, FEW = 3, DAYS = 21;
const KR = /^\d[0-9A-Z]{5}$/, US = /^[A-Z][A-Z0-9]{0,5}(-[A-Z]{1,2})?$/;
// 티커를 한 가지 모양으로 맞춥니다. BRK.B는 BRK-B, 한국 종목은 여섯 자리 코드로.
export const norm = t => { const s = String(t).trim().toUpperCase().replace(/^(\d[0-9A-Z]{5})\.K[SQ]$/, '$1').replace(/^([A-Z][A-Z0-9]*)\.([A-Z]{1,2})$/, '$1-$2'); return KR.test(s) || US.test(s) ? s : null; };
const code = s => s.replace(/\.K[SQ]$/, ''), tidy = n => String(n || '').replace(/[\p{C}<>&"'`]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 30).trim();
export function parse(body) {
  const out = []; for (const l of String(body || '').split(/\r?\n/).slice(0, 200)) {
    const m = /^\s*(넣기|빼기)\s*:\s*(\S+)\s*(.*)$/.exec(l); if (m && out.length < 40) out.push({ add: m[1] === '넣기', s: norm(m[2]), raw: tidy(m[2]).slice(0, 12), n: tidy(m[3]) });
  } return out;
}
// look(심볼) → { s, name } 또는 이유를 담은 오류
export async function apply(list, req, look) {
  let L = [...list]; const say = []; for (const r of req) {
    const i = L.findIndex(x => code(x.s) === r.s), t = r.s || r.raw || '?';
    if (!r.s) say.push(`${t}: 티커 모양이 아니라서 넘어갔어요`);
    else if (!r.add) { if (i < 0) say.push(`${t}: 목록에 없어요`); else if (L.length <= FEW) say.push(`${t}: 종목이 ${FEW}개는 남아 있어야 해요`); else { say.push(`${L[i].n}(${t}): 뺐어요`); L = L.filter((_, k) => k !== i); } }
    else if (i >= 0) say.push(`${L[i].n}(${t}): 이미 목록에 있어요`);
    else if (L.length >= MAX) say.push(`${t}: 종목은 ${MAX}개까지 넣을 수 있어요`);
    else try { const f = await look(r.s), n = r.n || tidy(f.name).replace(/,? (Inc|Corp|Corporation|Company|Co|Ltd|Limited|plc|N\.V|S\.A)\.?( \(.*| Class .*)?$/i, '') || r.s; L.push({ s: f.s, n }); say.push(`${n}(${t}): 넣었어요`); } catch (e) { say.push(`${t}: ${e.message}`); }
  }
  return { list: L.sort((a, b) => /^\d/.test(a.s) - /^\d/.test(b.s) || (a.s < b.s ? -1 : 1)), say, changed: JSON.stringify(L.map(x => x.s).sort()) !== JSON.stringify(list.map(x => x.s).sort()) };
}
// 받은 시세가 화면에 쓸 만한지 봅니다. last는 지금 화면의 미국 기준일입니다.
export function judge(j, last, now = Date.now()) {
  const r = j?.chart?.result?.[0], m = r?.meta; if (!m) throw new Error('시세를 찾지 못했어요');
  if (!['EQUITY', 'ETF'].includes(m.instrumentType)) throw new Error('주식이나 ETF만 넣을 수 있어요');
  if (!['USD', 'KRW'].includes(m.currency) || (m.currency === 'KRW') !== /\.K[SQ]$/.test(m.symbol)) throw new Error('미국과 한국 종목만 넣을 수 있어요');
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: m.exchangeTimezoneName }), q = r.indicators.quote[0], d = (r.timestamp || []).filter((_, i) => q.close[i] > 0 && q.open[i] > 0).map(t => fmt.format(new Date(t * 1000)));
  if (d.length < DAYS) throw new Error(`상장한 지 얼마 안 돼 시세가 ${d.length}일치뿐이에요. ${DAYS}일부터 넣을 수 있어요`);
  if (m.currency === 'USD' ? last && d.at(-1) < last : now - Date.parse(d.at(-1)) > 12 * 864e5) throw new Error(`마지막 종가가 ${d.at(-1)}라서 넣지 않았어요`);
  return { s: m.symbol, name: m.shortName || m.longName };
}
const wait = s => new Promise(r => setTimeout(r, s * 1000));
async function yahoo(s, last) {
  let err; for (const x of KR.test(s) ? [s + '.KS', s + '.KQ'] : [s]) for (let t = 0; t < 3; t++) {
    let out = ''; try { out = execFileSync('curl', ['-sL', '-m', '25', '-A', 'Mozilla/5.0', '-w', '\n%{http_code}', `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(x)}?range=3mo&interval=1d`], { maxBuffer: 1e7 }).toString(); } catch (e) { /* 연결 실패 */ }
    await wait(1.5); const c = out.slice(-3);
    if (c === '200') { try { const f = judge(JSON.parse(out.slice(0, -4)), last); if (f.s !== x) throw new Error('다른 종목의 시세가 왔어요'); return f; } catch (e) { err = e; } break; }
    if (c === '404') { err ??= new Error('시세를 찾지 못했어요'); break; }
    err = new Error('시세를 받지 못했어요. 잠시 뒤 다시 요청해 주세요'); await wait(c === '429' ? 30 : 4);
  } throw err;
}
const gh = (...a) => execFileSync('gh', ['api', ...a], { maxBuffer: 2e7 }).toString();
async function main() {
  const at = p => new URL('../' + p, import.meta.url), repo = process.env.GITHUB_REPOSITORY, owner = process.env.GITHUB_REPOSITORY_OWNER, out = process.env.EDIT_OUT || '/tmp/edit.json';
  if (process.argv.includes('--reply')) {
    const good = process.argv.at(-1) === 'success', site = `https://${owner}.github.io/${repo.split('/')[1]}/`;
    for (const r of existsSync(out) ? JSON.parse(readFileSync(out)) : []) {
      const body = good ? [...r.say.map(x => '- ' + x), '', `화면: ${site}#stock-list`].join('\n') : '이번에는 반영하지 못했어요. 지난 화면과 목록이 그대로 있어요. 잠시 뒤 다시 요청해 주세요.';
      gh('-X', 'POST', `repos/${repo}/issues/${r.id}/comments`, '-f', 'body=' + body); gh('-X', 'PATCH', `repos/${repo}/issues/${r.id}`, '-f', 'state=closed', '-f', 'state_reason=' + (good ? 'completed' : 'not_planned'));
    } return;
  }
  const open = JSON.parse(gh(`repos/${repo}/issues?state=open&creator=${owner}&sort=created&direction=asc&per_page=30`)).filter(i => i.user.login === owner && !i.pull_request && i.title.startsWith(TITLE));
  const f = at('site/symbols.json'), last = JSON.parse(readFileSync(at('status.json'))).us, done = []; let list = JSON.parse(readFileSync(f)), changed = false;
  for (const i of open) { const req = parse(i.body), a = await apply(list, req, s => yahoo(s, last)); list = a.list; changed ||= a.changed; done.push({ id: i.number, say: req.length ? a.say : ['넣거나 뺄 종목을 찾지 못했어요'] }); }
  if (changed) writeFileSync(f, '[\n' + list.map(x => `{"s": ${JSON.stringify(x.s)}, "n": ${JSON.stringify(x.n)}}`).join(',\n') + '\n]\n');
  writeFileSync(out, JSON.stringify(done)); console.log(`요청 ${done.length}건, 종목 ${list.length}개`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
