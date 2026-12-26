// 자료를 읽고 화면을 바꿉니다.
{
const $ = i => document.getElementById(i), say = (i, t) => { $(i).textContent = t; };
function route() {
  const h = location.hash.slice(1), m = h !== 'stock-list' && /^stock-([a-z0-9-]+)$/i.exec(h), was = document.body.dataset.view, el = h && !m ? $(h) : null, v = m ? 'stock' : 'market';
  document.body.dataset.view = v; const on = m || h === 'stock-list' ? 'stock' : 'market'; for (const a of document.querySelectorAll('nav.main a')) a.dataset.v === on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  if (m) { Stock.show(m[1].toUpperCase()); scrollTo(0, 0); } else if (el && h !== 'market') el.scrollIntoView(); else if (was !== v || h === 'market') scrollTo(0, 0);
}
// 예전에는 개인 기록을 이 브라우저에 저장할 수 있었습니다. 남아 있으면 백업하거나 지울 수 있게만 합니다.
function old() {
  const get = k => { try { return JSON.parse(localStorage.getItem('board:' + k)); } catch (e) { return null; } }, rules = get('rules'), docs = get('docs'); $('old').hidden = !(rules || (docs && Object.keys(docs).length)); let ask = false;
  $('old-out').onclick = () => { const u = URL.createObjectURL(new Blob([JSON.stringify({ format: 'board-backup', v: 1, exported: new Date().toISOString(), rules, docs: docs || {} })], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `my-board-backup-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1e4); };
  $('old-clear').onclick = () => { if (!ask) { ask = true; say('old-clear', '한 번 더 누르면 지워요'); setTimeout(() => { ask = false; say('old-clear', '이 기기에서 지우기'); }, 5000); return; } for (const k of ['rules', 'docs', 'meta', 'prev']) localStorage.removeItem('board:' + k); $('old').hidden = true; };
}
async function start() {
  try { old(); } catch (e) { /* 저장소를 못 쓰는 브라우저 */ }
  let S, D; try { [S, D] = await Promise.all(['symbols.json', 'data.json'].map(async f => { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw 0; return r.json(); })); } catch (e) { say('m-title', '자료를 불러오지 못했어요'); say('m-lead', '잠시 뒤 페이지를 새로 열어 주세요.'); return; }
  const R = { assets: Object.fromEntries(S.map(x => [x.s, { n: x.n }])) };
  Stock.init(D, R); Market.init(D, R); Edit.init(S); addEventListener('hashchange', route); route();
}
start();
}
