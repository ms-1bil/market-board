// 규칙, 보유, 장부를 이 브라우저에만 저장합니다. 어디로도 보내지 않습니다.
window.Store = (() => {
  const K = { rules: 'board:rules', docs: 'board:docs', meta: 'board:meta', prev: 'board:prev' }, FORMAT = 'board-backup';
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, copy = o => JSON.parse(JSON.stringify(o));
  let rules = read(K.rules, null), docs = read(K.docs, {}), meta = read(K.meta, {}); const subs = [];
  const list = c => Object.keys(docs).filter(p => p.startsWith(c + '/')).map(p => ({ ...copy(docs[p]), _id: p.slice(c.length + 1) }));
  const fire = c => { for (const s of subs) if (!c || s.c === c) s.f(list(s.c)); };
  function put(p, v) { // 저장에 성공한 뒤에만 화면의 값을 바꿉니다
    const n = { ...read(K.docs, {}) }; if (v === undefined) delete n[p]; else n[p] = copy(v);
    localStorage.setItem(K.docs, JSON.stringify(n)); docs = n; meta = { ...meta, changed: new Date().toISOString() }; localStorage.setItem(K.meta, JSON.stringify(meta)); fire(p.split('/')[0]);
  }
  const doc = p => ({
    set: async v => put(p, v), delete: async () => put(p),
    update: async v => { const o = read(K.docs, {})[p]; if (!o) throw new Error('missing'); put(p, { ...o, ...v }); }
  });
  const collection = c => ({ onSnapshot: f => { subs.push({ c, f }); f(list(c)); } });
  const count = (d = docs) => { const n = { holdings: 0, ledger: 0 }; for (const p in d) { const c = p.split('/')[0]; if (c in n && (c !== 'holdings' || d[p].qty > 0)) n[c]++; } return n; };
  const num = (...a) => a.every(v => typeof v === 'number' && isFinite(v)), obj = v => v && typeof v === 'object' && !Array.isArray(v);
  // 계산기가 바로 쓰는 값이 다 있는지 봅니다
  const okRules = r => { try {
    return Array.isArray(r.stages) && r.stages.length >= 5 && r.stages.every(s => typeof s.id === 'string' && num(s.min, s.use)) && obj(r.assets) && typeof r.cashSym === 'string' && r.cashSym in r.assets && num(r.minCash, r.groups.core, r.groups.shield, r.groups.semi, r.core.reserve, r.phase.closeVix, r.phase.closeDays, r.tech.warn, r.tech.stop, r.band.low, r.band.high, r.single.cap, r.erosion.cap, r.supply.monthly)
      && Object.keys(r.core.claim).every(s => s in r.assets && num(r.core.verified[s].v, r.core.verified[s].alt)) && obj(r.shield.items) && obj(r.semi.items) && Array.isArray(r.open) && obj(r.ui.cls) && obj(r.ui.g) && obj(r.arts) && obj(r.tx) && Array.isArray(r.korea.gates);
  } catch (e) { return false; } };
  const okDoc = (p, d) => obj(d) && (/^holdings\/[\w.^=-]+$/.test(p) ? typeof d.sym === 'string' && num(d.qty) && d.qty >= 0 : /^ledger\/[\w-]+$/.test(p) ? typeof d.sym === 'string' && num(d.qty, d.price) && /^\d{4}-\d\d-\d\d$/.test(d.date) : /^(book|moat)\/[\w.-]+$/.test(p));
  function parse(text) {
    let o; try { o = JSON.parse(text); } catch (e) { throw new Error('파일이 깨졌거나 다른 형식이에요.'); }
    if (o?.format !== FORMAT || o.v !== 1 || !obj(o.docs)) throw new Error('파일이 이 페이지의 백업 파일이 아니에요.');
    if (!okRules(o.rules)) throw new Error('파일의 규칙에 빠진 값이 있어 불러오지 않았어요.');
    for (const p in o.docs) if (!okDoc(p, o.docs[p])) throw new Error('파일의 기록에 읽을 수 없는 줄이 있어 불러오지 않았어요.');
    return { ...o, n: count(o.docs) };
  }
  function write(r, d, m) { localStorage.setItem(K.rules, JSON.stringify(r)); localStorage.setItem(K.docs, JSON.stringify(d)); localStorage.setItem(K.meta, JSON.stringify(m)); rules = r; docs = d; meta = m; api.onrules?.(); fire(); }
  const api = {
    doc, collection, count, parse, rules: () => rules, meta: () => meta, onrules: null, canUndo: () => !!localStorage.getItem(K.prev),
    export: () => { const s = JSON.stringify({ format: FORMAT, v: 1, exported: new Date().toISOString(), rules, docs }, null, 1); meta = { ...meta, backup: new Date().toISOString() }; localStorage.setItem(K.meta, JSON.stringify(meta)); return s; },
    import: o => { if (rules || Object.keys(docs).length) localStorage.setItem(K.prev, JSON.stringify({ rules, docs, meta })); write(o.rules, o.docs, { changed: o.exported, backup: o.exported }); try { navigator.storage?.persist?.(); } catch (e) { } },
    undo: () => { const o = read(K.prev, null); if (!o) return; localStorage.removeItem(K.prev); write(o.rules, o.docs, o.meta); },
    clear: () => { for (const k in K) localStorage.removeItem(K[k]); rules = null; docs = {}; meta = {}; api.onrules?.(); fire(); }
  };
  // 같은 브라우저의 다른 탭에서 바뀐 것도 따라갑니다
  addEventListener('storage', e => { if (e.key && !Object.values(K).includes(e.key)) return; rules = read(K.rules, null); docs = read(K.docs, {}); meta = read(K.meta, {}); if (!e.key || e.key === K.rules) api.onrules?.(); fire(); });
  return api;
})();
