// 종목 상세 화면 (참고용 기술 지표)
window.Stock=(()=>{

const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const f2=v=>v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),usd=v=>v!==v?'없음':kr?Math.round(v).toLocaleString('en-US')+'원':'$'+f2(v),fp=v=>kr?Math.round(v).toLocaleString('en-US'):f2(v),f1=v=>v.toFixed(1).replace('-0.0','0.0');
const pct=(v,d=1)=>{if(v!==v)return'없음';const t=(v*100).toFixed(d);return(v>0&&+t!==0?'+':'')+(+t===0?(0).toFixed(d):t)+'%'},cls=v=>v>0?'up':v<0?'dn':'';
const md=s=>+s.slice(5,7)+'/'+ +s.slice(8,10),ymd=s=>s.slice(2).replace(/-/g,'.');
const S={tf:'d',per:120,off:0,ma:1,bb:1,sig:1,lv:1,tr:1,log:1,cur:null,acct:'10000',risk:'1',tab:'chart'};
let D,RU,A,W,sym='GOOGL',kr=false;
function text(){
  const L=A.L,n=A.n,I=A.I,m100=I.ma[100][n],ch=A.c/A.prev-1,gap=L.buy1/A.c-1;
  $('asof').textContent=`${RU.assets[sym].n}(${kr?sym.slice(0,6):sym}) · ${A.rows[A.n][0]} 종가 기준 참고 지표`;
  $('title').textContent={wait:'지표로는 매수 자리가 아니에요',dipwait:'눌림을 기다릴 구간이에요',buy:'1차 매수 조건이 모두 맞았어요',sell:'과열이라 나눠 팔 구간이에요'}[A.state];
  $('lead').textContent={wait:`100일선 ${usd(m100)} 아래라 하락 추세로 봐요. 매수 조건은 4개 중 ${A.nb}개 맞았고, 1차 매수가 ${usd(L.buy1)}까지 ${f1(Math.abs(gap*100))}% 남았어요.`,
    dipwait:`100일선 ${usd(m100)} 위예요. 눌림 조건은 4개 중 ${A.nb}개 맞았고, 1차 매수가는 ${usd(L.buy1)}예요.`,
    buy:`네 지표가 동시에 매수선에 닿았어요. 1차 매수가는 ${usd(L.buy1)}, 손절가는 ${usd(L.stop)}예요.`,sell:`매도 조건 4개 중 ${A.ns}개가 맞았어요. 1차 목표는 ${usd(L.t1)}예요.`}[A.state];
  if(A.young){$('title').textContent='아직 판단할 기록이 짧아요';$('lead').textContent=`시세가 ${n+1}거래일치뿐이라 100일선이 없어요. 아래 기준가는 짧은 기록으로 계산한 참고값이에요.`}
  $('px').textContent=usd(A.c);$('chg').textContent=`${A.c>=A.prev?'▲':'▼'} ${fp(Math.abs(A.c-A.prev))} (${pct(ch,2)})`;
  $('late').textContent=D.live[sym]?`${md(D.live[sym].date)} ${D.live[sym].time}(현지 시각) 마지막 체결가는 ${usd(D.live[sym].price)}예요. 확정된 일봉 종가가 아직 없어 계산에는 넣지 않았어요.`:'';
  $('rr').textContent=`손익비는 분할 매수 때 1:${f1(L.rr)}, 종가에 바로 사면 1:${f1(L.rrNow)}이에요.`;
  $('ch-t').textContent=A.above?'100일선 위에 있어요':'가격이 60일선과 100일선 아래예요';
  if(!A.above&&A.c>I.ma[60][n])$('ch-t').textContent='가격이 100일선 아래예요';
  if(A.young)$('ch-t').textContent='100일선이 아직 없어요';
  $('ch-s').textContent=A.young?`20일 저점보다 ${f1(A.rebound*100)}% 올랐어요. 차트를 누르면 그날 값이 보여요.`:`20일 저점보다 ${f1(A.rebound*100)}% 올랐고, 100일선까지는 ${f1(Math.abs(m100/A.c-1)*100)}% ${A.above?'여유가 있어요':'남았어요'}. 차트를 누르면 그날 값이 보여요.`;
  $('ru-t').textContent=`매수 조건 ${A.nb}/4, 매도 조건 ${A.ns}/4`;
  $('ru-s').textContent=`${A.young?'100일선이 없어 더 엄격한 패닉':A.above?'100일선 위라 눌림':'100일선 아래라 패닉'} 기준을 써요. 매수는 4개 모두, 매도는 3개 이상이 필요해요.`;
  const nm={b:'볼린저 %B',k:'스토캐스틱 %K(14)',cci:'CCI(20)',rsi:'RSI(14)'};
  $('cond').innerHTML=Calc.KEYS.map((k,i)=>{const v=I[k][n],lo=A.t[k],hi=Calc.RULES.sell[k],p=Math.max(0,Math.min(100,100*(v-lo)/(hi-lo)));
    return`<div class="row"><div class="top"><b>${nm[k]}</b><span class="num">${f1(v)}</span></div><div class="bar"><u style="left:${p}%"></u></div><div class="ends"><span>매수 ${lo} 이하${A.buy[i]?' · 충족':''}</span><span>매도 ${hi} 이상${A.sell[i]?' · 충족':''}</span></div></div>`}).join('');
  const chk=[['20일 가격 범위 하위 15%',`${f1(I.pos20[n])}% 위치`,I.pos20[n]<=15,'매수 신호에 필요해요'],['거래량 1.2배',`${A.volx.toFixed(2)}배`,A.volx>=1.2,'20일 평균 대비, 1차 매수 확인용'],
    ['20주선 위',usd(A.w20),A.c>A.w20,`현재 ${pct(A.c/A.w20-1)}, 4주 기울기 ${pct(A.w20slope)}`],['60일 평균 단가 위',usd(A.vwap),A.c>A.vwap,'거래량으로 가중한 평균 가격'],['가짜 돌파 없음',A.fake?'있음':'없음',!A.fake,'5일 안에 20일 고점을 넘었다가 밀린 날']];
  $('checks').innerHTML=chk.map(c=>`<div class="row"><div class="top"><b>${c[0]}</b><span class="num">${c[1]}</span></div><div class="top"><span class="small">${c[3]}</span><span class="tag ${c[2]?'on':''}">${c[2]?'충족':'미충족'}</span></div></div>`).join('');
  $('lv').innerHTML=[['2차 목표',L.t2,'최근 20거래일 최고가'],['1차 목표',L.t1,L.fromPivot?'종가 바로 위의 직전 고점':'볼린저 상단. 종가 위에 확정된 고점이 없어요'],['1차 매수',L.buy1,'볼린저(20,2) 하단. 계획 물량의 5/8'],['2차 매수',L.buy2,'1차 매수가보다 10% 아래. 계획 물량의 3/8'],['손절',L.stop,`2차 매수가에서 ATR(14) ${fp(I.atr[n])}의 절반을 뺀 값. 종가 기준`]].sort((a,b)=>b[1]-a[1])
    .map(r=>`<div class="row"><div class="top"><b>${r[0]}</b><span class="num">${usd(r[1])}</span></div><div class="top"><span class="small">${r[2]}</span><span class="small num" style="font-size:14px">${pct(r[1]/A.c-1)}</span></div></div>`).join('')+`<p class="small" style="margin-top:12px">두 번 모두 사면 평균 ${usd(L.avg)}이고, 1차 목표까지 ${pct(L.t1/L.avg-1)}, 손절까지 ${pct(-L.risk)}예요.</p>`;
  $('vw-t').textContent=`네 관점 평균은 ${Math.round(A.score)}점이에요`;
  $('views').innerHTML=A.views.map(v=>`<div class="row"><div class="top"><span><b>${v.name}</b> <span class="tag">${v.tag}</span></span><span class="num">${Math.round(v.s)}</span></div><div class="bar"><i style="width:${v.s}%"></i></div><span class="small">${v.why}</span></div>`).join('');
  const sg=[...A.sig].reverse(),B=A.sig.filter(s=>s.side==='buy'&&s.after!==null),C=A.sig.filter(s=>s.side==='sell'&&s.after!==null);
  $('sg-t').textContent=`매수 신호 ${B.length}번 중 ${B.filter(s=>s.after>0).length}번만 올랐어요`;if(B.every(s=>s.after>0))$('sg-t').textContent=`지난 매수 신호 ${B.length}번`;
  $('sg-s').textContent=A.young?'100거래일이 쌓이면 지난 신호를 세기 시작해요.':`${A.rows[99][0]}부터 같은 규칙을 적용하고 20거래일 뒤 종가와 비교했어요. 매도 신호는 ${C.length}번 중 ${C.filter(s=>s.after<0).length}번 내렸어요. 횟수가 적어 규칙의 성능을 말하기는 어려워요.`;
  const tr=s=>`<tr><td class="num">${ymd(s.date)}</td><td style="text-align:right">${s.side==='buy'?'매수':'매도'}(${s.kind})</td><td class="n">${usd(s.price)}</td><td class="n ${cls(s.after)}">${s.after===null?'아직':pct(s.after)}</td></tr>`;
  $('sg').innerHTML=sg.slice(0,6).map(tr).join('');$('sg2').innerHTML=sg.slice(6).map(tr).join('');
  $('src').textContent=`Yahoo Finance 일봉 ${A.rows.length}거래일(${A.rows[0][0]}~${A.rows[A.n][0]})을 썼어요. 새 종가는 하루에 한 번 들어와요.`;
}
function spread(a,g,lo,hi){a.sort((p,q)=>p.y-q.y);a.forEach((p,i)=>p.t=Math.max(p.y,i?a[i-1].t+g:lo));for(let i=a.length-1,m=hi;i>=0;i--){a[i].t=Math.min(a[i].t,m);m=a[i].t-g}return a}
function ladder(){
  const s=$('ladder'),w=s.clientWidth;if(!w)return;const h=330,L=A.L,n=A.n,v=[...(A.young?[]:[['100일선',A.I.ma[100][n],1]]),['2차 목표',L.t2],['1차 목표',L.t1],['종가',A.c,2],['1차 매수',L.buy1],['2차 매수',L.buy2],['손절',L.stop]];
  const hi=Math.max(...v.map(r=>r[1])),lo=Math.min(...v.map(r=>r[1])),y=p=>16+(h-32)*(hi-p)/(hi-lo),x=16;
  const a=spread(v.map(r=>({n:r[0],p:r[1],k:r[2]||0,y:y(r[1])})),27,16,h-16);
  s.setAttribute('viewBox',`0 0 ${w} ${h}`);s.style.height=h+'px';
  s.innerHTML=`<line x1="${x}" x2="${x}" y1="16" y2="${h-16}" stroke="#fff" stroke-opacity=".45" stroke-width="2"/><rect x="${x-6}" width="12" y="${y(L.buy1)}" height="${y(L.stop)-y(L.buy1)}" fill="#fff" fill-opacity=".35"/>`+a.map(r=>{const c=r.k===2;return(c?`<rect x="48" y="${r.t-14}" width="${w-48}" height="28" rx="4" fill="#fff"/>`:'')+`<path d="M${x} ${r.y}L36 ${r.t}H${c?48:52}" fill="none" stroke="#fff" stroke-opacity=".7"/><circle cx="${x}" cy="${r.y}" r="${c?7:4}" fill="#fff"/><g font-size="16" fill="${c?'#1235b4':'#fff'}" font-weight="${c?600:500}"><text x="58" y="${r.t+5.5}">${r.n}</text><text x="${w-74}" y="${r.t+5.5}" text-anchor="end">${usd(r.p)}</text><text x="${w-8}" y="${r.t+5.5}" text-anchor="end" font-size="15">${c?'':pct(r.p/A.c-1)}</text></g>`}).join('');
}
const PER={d:[[60,'60일'],[120,'120일'],[250,'250일'],[0,'전체']],w:[[52,'1년'],[104,'2년'],[0,'전체']]};
function controls(){
  $('per').innerHTML=PER[S.tf].map(([v,t])=>`<button id="per-${v}" data-v="${v}" aria-pressed="${S.per===v}">${t}</button>`).join('');
  for(const b of $('tf').children)b.setAttribute('aria-pressed',b.dataset.v===S.tf);
  $('show').innerHTML=[['ma','이동평균'],['bb','볼린저']].concat(S.tf==='d'?[['sig','신호'],['lv','기준선']]:[],[['tr','추세선'],['log','로그']]).map(([k,t])=>`<button id="s-${k}" data-k="${k}" aria-pressed="${!!S[k]}">${t}</button>`).join('');
}
$('tf').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.tf=b.dataset.v;S.per=S.tf==='d'?120:104;S.off=0;S.cur=null;controls();chart();keep()};
$('per').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.per=+b.dataset.v;S.off=0;S.cur=null;controls();chart();$('per-'+S.per).focus();keep()};
$('show').onclick=e=>{const b=e.target.closest('button');if(!b)return;S[b.dataset.k]^=1;controls();chart();$('s-'+b.dataset.k).focus();keep()};
$('older').onclick=()=>{S.off+=Math.round(win().m/2);S.cur=null;chart();keep()};$('newer').onclick=()=>{S.off=Math.max(0,S.off-Math.round(win().m/2));S.cur=null;chart();keep()};
function win(){const G=S.tf==='d'?A:W,N=G.rows.length,m=S.per?Math.min(S.per,N):N;S.off=Math.min(S.off,N-m);return{G,m,a:N-m-S.off,b:N-S.off}}
let geo;
function chart(){
  const s=$('chart'),w=s.clientWidth;if(!w)return;const{G,m,a,b}=win(),I=G.I,R=G.rows,day=S.tf==='d';
  $('older').disabled=a===0;$('newer').disabled=S.off===0;
  const lb=kr?88:70,pw=w-lb,H1=w<600?300:380,yv=H1+14,hv=44,yr=yv+hv+22,hr=84,h=yr+hr+24,L=A.L;
  const lv=day&&S.lv&&S.off===0?[['2차 목표',L.t2],['1차 목표',L.t1],['1차 매수',L.buy1]]:[];
  let lo=1/0,hi=-1/0;const ex=v=>{if(v===v){lo=Math.min(lo,v);hi=Math.max(hi,v)}};
  for(let i=a;i<b;i++){ex(R[i][2]);ex(R[i][3]);if(S.ma)ex(I.ma[100][i]);if(S.bb){ex(I.up[i]);ex(I.lo[i])}}lv.forEach(r=>ex(r[1]));
  const T=S.log?Math.log:z=>z,U=S.log?Math.exp:z=>z,y=p=>10+(H1-20)*(T(hi)-T(p))/(T(hi)-T(lo)),st=pw/m,x=i=>(i-a+.5)*st,F=v=>v.toFixed(1);
  const path=(z,f=y)=>{let o='',pen=0;for(let i=a;i<b;i++){if(z[i]!==z[i]){pen=0;continue}o+=(pen?'L':'M')+F(x(i))+' '+F(f(z[i]));pen=1}return o};
  let o='',ax='';for(let k=0;k<4;k++){const p=U(T(hi)-(T(hi)-T(lo))*(k+.5)/4),yy=y(p);o+=`<line x1="0" x2="${pw}" y1="${F(yy)}" y2="${F(yy)}" stroke="var(--line)"/>`;ax+=`<text x="2" y="${F(yy-4)}" font-size="12" fill="var(--ink)" stroke="var(--bg)" stroke-width="4" stroke-linejoin="round" paint-order="stroke">${Math.round(p).toLocaleString('en-US')}</text>`}
  if(S.bb){const u=path(I.up),l=path(I.lo);let r='';for(let i=b-1;i>=a;i--)if(I.lo[i]===I.lo[i])r+='L'+F(x(i))+' '+F(y(I.lo[i]));if(u)o+=`<path d="${u+r}Z" fill="var(--mute)" fill-opacity=".1"/><path d="${u}${l}" fill="none" stroke="var(--mute)" stroke-opacity=".6"/>`}
  if(st>=2){const bw=Math.max(1.4,Math.min(9,st*.62));for(const up of[1,0]){let wk='',bd='';for(let i=a;i<b;i++){const r=R[i];if((r[4]>=r[1]?1:0)!==up)continue;const X=x(i),t=y(Math.max(r[1],r[4])),q=y(Math.min(r[1],r[4]));wk+=`M${F(X)} ${F(y(r[2]))}V${F(y(r[3]))}`;bd+=`M${F(X-bw/2)} ${F(t)}h${F(bw)}v${F(Math.max(1,q-t))}h${F(-bw)}z`}o+=`<path d="${wk}" stroke="var(--${up?'up':'dn'})"/><path d="${bd}" fill="var(--${up?'up':'dn'})"/>`}}
  else o+=`<path d="${path(I.c)}" fill="none" stroke="var(--ink)" stroke-width="1.5"/>`;
  if(S.ma)for(const[k,c]of[[60,'m60'],[20,'m20'],[5,'m5']])o+=`<path d="${path(I.ma[k])}" fill="none" stroke="var(--${c})" stroke-width="2" stroke-linejoin="round"/>`;
  if(S.ma)o+=`<path d="${path(I.ma[100])}" fill="none" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="5 4"/>`;
  if(S.tr){let pk=a;for(let i=a;i<b;i++)if(I.h[i]>I.h[pk])pk=i;const c=Calc.pivots(I.h).filter(i=>i>pk+5&&i<b);if(c.length){let g=-1/0;for(const i of c)g=Math.max(g,(T(I.h[i])-T(I.h[pk]))/(i-pk));const e=U(T(I.h[pk])+g*(b-1-pk));if(g<0)o+=`<path d="M${F(x(pk))} ${F(y(I.h[pk]))}L${F(x(b-1))} ${F(y(e))}" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="1 4" stroke-linecap="round"/>`}}
  if(day&&S.sig)for(const g of A.sig)if(g.i>=a&&g.i<b){const B=g.side==='buy',yy=B?Math.min(H1-22,y(I.l[g.i])+5):Math.max(24,y(I.h[g.i])-5),X=x(g.i),d=B?1:-1;o+=`<path d="M${F(X)} ${F(yy)}l-5 ${9*d}h10z" fill="var(--ink)"/>`+(m<=130?`<text x="${F(Math.max(18,Math.min(pw-18,X)))}" y="${F(yy+(B?22:-13))}" text-anchor="middle" font-size="13" font-weight="600" fill="var(--ink)" stroke="var(--bg)" stroke-width="3" paint-order="stroke">${B?'매수':'매도'}</text>`:'')}
  const tags=lv.map(r=>({n:r[0],p:r[1],y:y(r[1])}));if(S.off===0)tags.push({n:'종가',p:I.c[b-1],y:y(I.c[b-1]),now:1});
  for(const t of spread(tags,31,16,H1-14)){o+=`<line x1="0" x2="${pw}" y1="${F(t.y)}" y2="${F(t.y)}" stroke="var(--link)" stroke-opacity="${t.now?1:.75}" stroke-dasharray="${t.now?'2 3':'7 5'}"/><path d="M${F(pw)} ${F(t.y)}L${F(pw+6)} ${F(t.t)}" stroke="var(--link)"/>`+(t.now?`<rect x="${F(pw+6)}" y="${F(t.t-15)}" width="${lb-6}" height="30" rx="4" fill="var(--brand)"/>`:'')+`<g fill="${t.now?'#fff':'var(--ink)'}"><text x="${F(pw+11)}" y="${F(t.t-2)}" font-size="12">${t.n}</text><text x="${F(pw+11)}" y="${F(t.t+12)}" font-size="13" font-weight="600">${fp(t.p)}</text></g>`}
  let vm=0;for(let i=a;i<b;i++)vm=Math.max(vm,I.v[i]);let vp='';for(let i=a;i<b;i++){const q=hv*I.v[i]/vm;vp+=`M${F(x(i))} ${F(yv+hv)}v${F(-q)}`}o+=`<path d="${vp}" stroke="var(--mute)" stroke-opacity=".7" stroke-width="${F(Math.max(.6,st*.6))}"/><text x="${F(pw+6)}" y="${yv+hv}" font-size="12" fill="var(--mute)">거래량</text>`;
  const ry=v=>yr+hr*(1-v/100);o+=`<rect x="0" width="${pw}" y="${ry(70)}" height="${ry(30)-ry(70)}" fill="var(--mute)" fill-opacity=".1"/>`+[70,30].map(v=>`<text x="${F(pw+6)}" y="${ry(v)+4}" font-size="12" fill="var(--mute)">RSI ${v}</text>`).join('')+`<path d="${path(I.rsi,ry)}" fill="none" stroke="var(--link)" stroke-width="2"/>`;
  [[a,'start'],[Math.floor((a+b)/2),'middle'],[b-1,'end']].forEach(([i,k])=>o+=`<text x="${F(k==='start'?0:k==='end'?pw:x(i))}" y="${h-6}" font-size="12" fill="var(--mute)" text-anchor="${k}">${ymd(R[i][0])}</text>`);
  o+=ax+`<line id="hair" y1="0" y2="${yr+hr}" stroke="var(--ink)" stroke-opacity=".6" visibility="hidden"/>`;
  s.setAttribute('viewBox',`0 0 ${w} ${h}`);s.style.height=h+'px';s.innerHTML=o;geo={a,b,st,G};read(S.cur);
}
function read(i){
  const{a,b,st,G}=geo;if(i==null||i<a||i>=b)i=null;S.cur=i;const j=i??b-1,r=G.rows[j],I=G.I,q=v=>v===v?fp(v):'없음',u=S.tf==='d'?'일선':'주선';
  $('read').innerHTML=`<span><b>${r[0]}</b></span><span>종가 <b>${fp(r[4])}</b></span><span>고 ${fp(r[2])}</span><span>저 ${fp(r[3])}</span>`+(S.ma?[[5,'m5'],[20,'m20'],[60,'m60'],[100,'ink']].map(([k,c])=>`<span><i style="background:${k===100?'repeating-linear-gradient(90deg,var(--ink) 0 4px,transparent 4px 7px)':`var(--${c})`}"></i>${k}${u} <b>${q(I.ma[k][j])}</b></span>`).join(''):'')+`<span>RSI <b>${I.rsi[j]===I.rsi[j]?f1(I.rsi[j]):'없음'}</b></span>`;
  const l=$('hair');l.setAttribute('visibility',i==null?'hidden':'visible');l.setAttribute('x1',(j-a+.5)*st);l.setAttribute('x2',(j-a+.5)*st);
}
const pick=e=>{if(!geo)return;const t=$('chart').getBoundingClientRect();read(Math.max(geo.a,Math.min(geo.b-1,geo.a+Math.floor((e.clientX-t.left)/geo.st))))};
$('chart').addEventListener('pointermove',pick);$('chart').addEventListener('pointerdown',pick);$('chart').addEventListener('pointerleave',e=>{if(geo&&e.pointerType==='mouse')read(null)});
$('chart').addEventListener('keydown',e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(!d||!geo)return;e.preventDefault();read(Math.max(geo.a,Math.min(geo.b-1,(S.cur??geo.b-1)+d)))});
function size(){
  const L=A.L,ac=parseFloat($('acct').value.replace(/,/g,'')),rk=parseFloat($('risk').value);S.acct=$('acct').value;S.risk=$('risk').value;
  if(!(ac>0)||!(rk>0)||rk>100){$('size').innerHTML='';$('size-n').textContent='투자금은 0보다 크게, 허용 손실은 0~100 사이로 적어 주세요.';return}
  const cap=A.above?.8:.3,want=rk/100/L.risk,p=Math.min(cap,want),amt=ac*p,s1=Math.floor(amt*5/8/L.buy1),s2=Math.floor(amt*3/8/L.buy2),loss=s1*(L.buy1-L.stop)+s2*(L.buy2-L.stop);
  $('size').innerHTML=[['최대 비중',f1(p*100)+'%'],['손절 때 손실',usd(loss)],['1차 매수',s1.toLocaleString('en-US')+'주'],['2차 매수',s2.toLocaleString('en-US')+'주']].map(r=>`<div><small>${r[0]}</small><span class="num">${r[1]}</span></div>`).join('');
  $('size-n').textContent=`${want>cap?`계산값 ${f1(want*100)}%가 상한을 넘어 ${cap*100}%로 줄였어요.`:`${A.young?'기록이 짧은 종목':A.above?'100일선 위':'하락 추세'} 상한은 ${cap*100}%예요.`} 수수료, 세금, 손절가 아래로 갑자기 떨어지는 경우는 넣지 않았어요. 입력값은 저장하지 않아요.`;
}
for(const i of['acct','risk'])$(i).addEventListener('input',()=>{size();keep()});
const keep=()=>Stock.onchange?.();
function tab(){for(const b of $('st-tabs').children)b.setAttribute('aria-pressed',b.dataset.v===S.tab);for(const x of document.querySelectorAll('#v-stock [data-tab]'))x.hidden=x.dataset.tab!==S.tab;chart()}
$('st-tabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.tab=b.dataset.v;tab();keep()};
function show(s){
  s=s.replace(/-KS$/,'.KS');if(!D.px[s]||D.px[s].rows[0].length<6)s='GOOGL';kr=D.px[s].cur==='KRW';$('kr-note').hidden=!kr;$('acct-l').textContent=kr?'투자금(원)':'투자금(달러)';if(s!==sym){S.off=0;S.cur=null}sym=s;$('pick').value=s;
  A=Calc.analyze({asOf:D.asOf,stock:{symbol:s,rows:D.px[s].rows},ixic:D.ixic,vxn:D.vxn,macro:D.macro});const wr=Calc.weekly(A.rows);W={rows:wr,I:Calc.indicators(wr),sig:[]};
  text();controls();ladder();size();tab();
}
function init(d,rules,state){
  D=d;RU=rules;for(const k in state||{})if(k in S&&k!=='cur')S[k]=state[k];$('acct').value=S.acct;$('risk').value=S.risk;
  $('pick').innerHTML=Object.keys(D.px).map(s=>`<option value="${s}">${esc(RU.assets[s].n)} (${s.replace('.KS','')})</option>`).join('');
  $('pick').onchange=()=>{location.hash='stock-'+$('pick').value.toLowerCase().replace('.','-')};
  const ro=new ResizeObserver(()=>{if(A){ladder();chart()}});ro.observe($('chart'));ro.observe($('ladder'));
}
return{init,show,state:()=>({...S})}
})();
