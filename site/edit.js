// 넣고 뺄 종목을 골라 GitHub 요청 화면으로 넘깁니다. 이 페이지는 목록을 직접 바꾸지 못하고, 저장소 주인의 요청만 반영됩니다.
window.Edit = (() => {
  const $ = i => document.getElementById(i), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), REPO = 'https://github.com/ms-1bil/market-board', MAX = 40;
  const norm = t => { const s = t.trim().toUpperCase().replace(/^(\d[0-9A-Z]{5})\.K[SQ]$/, '$1').replace(/^([A-Z][A-Z0-9]*)\.([A-Z]{1,2})$/, '$1-$2'); return /^\d[0-9A-Z]{5}$/.test(s) || /^[A-Z][A-Z0-9]{0,5}(-[A-Z]{1,2})?$/.test(s) ? s : null; };
  const code = s => s.replace(/\.K[SQ]$/, ''); let L = [], add = [], cut = new Set(), timer;
  const say = t => { $('ed-msg').textContent = t; };
  function draw() {
    $('ed-cut').innerHTML = L.map(x => `<button type="button" data-s="${esc(code(x.s))}" aria-pressed="${cut.has(code(x.s))}">${esc(x.n)}</button>`).join('');
    $('ed-add').innerHTML = add.map(x => `<button type="button" data-s="${esc(x.s)}" aria-label="${esc(x.n || x.s)} 넣기 취소">${esc(x.n ? `${x.n} (${x.s})` : x.s)} ✕</button>`).join(''); $('ed-add').hidden = !add.length;
    const n = add.length + cut.size, body = [...add.map(x => `넣기: ${x.s} ${x.n}`.trim()), ...[...cut].map(s => `빼기: ${s}`)].join('\n');
    $('ed-sum').textContent = n ? [add.length && `넣기 ${add.length}개`, cut.size && `빼기 ${cut.size}개`].filter(Boolean).join(', ') : '아직 고른 종목이 없어요.';
    $('ed-go').hidden = !n; $('ed-go').href = `${REPO}/issues/new?title=${encodeURIComponent('종목 바꾸기')}&body=${encodeURIComponent(body)}`;
  }
  function put() {
    const [t, ...r] = $('ed-in').value.trim().split(/\s+/), s = norm(t || ''), n = r.join(' ').replace(/[<>&"'`]/g, '').slice(0, 30);
    if (!t) return say('티커나 여섯 자리 코드를 적어 주세요.'); if (!s) return say('티커나 여섯 자리 코드로 적어 주세요. 예: AMD 또는 005380 현대차');
    if (L.some(x => code(x.s) === s)) return say(`${s}는 이미 목록에 있어요.`); if (add.length + cut.size >= MAX) return say(`한 번에 ${MAX}개까지 바꿀 수 있어요.`);
    add = [...add.filter(x => x.s !== s), { s, n }]; $('ed-in').value = ''; say(''); draw(); $('ed-in').focus();
  }
  // 요청한 뒤에는 새 목록이 올라왔는지 20초마다 봅니다.
  function watch() {
    clearInterval(timer); const a = add.map(x => x.s), c = [...cut], end = Date.now() + 15 * 6e4; $('ed-wait').hidden = false; $('ed-re').hidden = true; $('ed-st').textContent = '새로 열린 GitHub 화면에서 초록색 버튼을 누르면 3분쯤 뒤에 바뀌어요. 바뀌면 여기에 알려 드려요.';
    timer = setInterval(async () => {
      if (Date.now() > end) { clearInterval(timer); $('ed-st').textContent = '아직 바뀌지 않았어요. GitHub 요청 화면에 이유가 적혀 있는지 확인해 주세요.'; return; }
      try { const r = await fetch('symbols.json', { cache: 'no-cache' }); if (!r.ok) return; const h = new Set((await r.json()).map(x => code(x.s))); if (a.every(s => h.has(s)) && c.every(s => !h.has(s))) { clearInterval(timer); $('ed-st').textContent = '목록이 바뀌었어요.'; $('ed-re').hidden = false; } } catch (e) { /* 다음 번에 다시 봅니다 */ }
    }, 2e4);
  }
  function init(list) {
    L = list; $('ed-open').onclick = () => { const o = $('edit').hidden; $('edit').hidden = !o; $('ed-open').setAttribute('aria-expanded', o); if (o) $('ed-in').focus(); };
    $('ed-put').onclick = put; $('ed-in').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); put(); } };
    $('ed-add').onclick = e => { const b = e.target.closest('button'); if (b) { add = add.filter(x => x.s !== b.dataset.s); draw(); $('ed-in').focus(); } };
    $('ed-cut').onclick = e => { const b = e.target.closest('button'); if (!b) return; const s = b.dataset.s; if (cut.has(s)) cut.delete(s); else if (L.length - cut.size <= 3) return say('종목이 3개는 남아 있어야 해요.'); else if (add.length + cut.size >= MAX) return say(`한 번에 ${MAX}개까지 바꿀 수 있어요.`); else cut.add(s); say(''); draw(); $('ed-cut').querySelector(`[data-s="${s}"]`).focus(); };
    $('ed-go').onclick = watch; $('ed-re').onclick = () => location.reload(); draw();
  }
  return { init };
})();
