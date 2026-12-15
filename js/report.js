/* 점검 기록(이 PC) → 월별 점검 보고서(엑셀)
   한 건 검수와 일괄 점검 결과를 이 PC 브라우저에 쌓아 두고(최근 6,000건), 달마다 엑셀로 받는다.
   과태료 사전통지 때 "평소 광고를 점검해 왔다"는 자료로 쓸 수 있게 날짜·매물·결과·주요 지적·검수자를 남긴다.
   광고 원문이나 회사 정보는 남기지 않는다. */
const LOG_MAX=6000;
const PLATN={bank:'부동산뱅크',nv:'네이버부동산',sv:'부동산써브',fos:'부동산포스',mk:'이실장(매경)',dg:'당근',page:'화면 검수',paste:'붙여넣은 글',zb:'직방',db:'다방',pp:'피터팬',blog:'네이버 블로그',da:'산업부동산'};
function platOf(site,x){const id=(site&&site.id)||'bank';if(id==='paste')return 'paste';if(/^(zb|db|pp|blog|da)$/.test(id))return id;if(id==='naver')return x&&x.plat==='nv'?'nv':'page';if(id==='serve')return 'sv';if(id==='daangn')return 'dg';if(id==='bank'||id==='fos'||id==='mk')return id;return 'page';}
function logGet(){const a=LS.get('log',[]);return Array.isArray(a)?a:[];}
function logAdd(e){try{const a=logGet();const t=Date.now();const it={t,no:String(e.no||''),k:e.k||'bank',ti:String(e.ti||'').slice(0,50),v:+e.v||0,w:+e.w||0,r:+e.r||0,by:String(e.by||'').slice(0,20),s:e.s||'one',top:(e.top||[]).slice(0,3).map(s=>String(s).slice(0,70))};if(/^https:\/\/www\.k-apt\.go\.kr\//.test(String(e.kl||'')))it.kl=String(e.kl).slice(0,300);if(+e.f)it.f=+e.f;if(+e.fw)it.fw=+e.fw;if(Array.isArray(e.ids)&&e.ids.length)it.ids=[...new Set(e.ids.map(String))].slice(0,20).join(',');
  /* 같은 매물을 1분 안에 다시 검수하면(새로고침 등) 한 줄로 */
  const last=a[a.length-1];if(last&&last.no===it.no&&last.k===it.k&&t-last.t<60000)a.pop();
  a.push(it);while(a.length>LOG_MAX)a.shift();LS.set('log',a);}catch(x){}}
/* 매물별 마지막 검수 결과(이 PC, 최근 600건) — 다시 검수하면 "고친 것·새로 생긴 것"을 보여 줌.
   it: [[규칙 id, 등급, 제목]] (위반·중요·확인만). full=모든 지적을 담았는지(일괄 점검 결과는 일부만 → 개수로 비교) */
const LAST_MAX=600;
function lastAll(){const o=LS.get('last',{});return o&&typeof o==='object'&&!Array.isArray(o)?o:{};}
function lastOf(k,no){return no?(lastAll()[k+':'+no]||null):null;}
function lastPut(k,no,e){if(!no)return;try{const o=lastAll();o[k+':'+no]=Object.assign({t:Date.now()},e);const ks=Object.keys(o);
  if(ks.length>LAST_MAX)ks.sort((a,b)=>(o[a].t||0)-(o[b].t||0)).slice(0,ks.length-LAST_MAX).forEach(x=>delete o[x]);LS.set('last',o);}catch(x){}}
function lastItems(out){return (out||[]).filter(o=>o.lv==='v'||o.lv==='w'||o.lv==='i').slice(0,30).map(o=>[String(o.id),o.lv,String(o.t||'').slice(0,70)]);}
function lastDiff(prev,cur){if(!prev)return {kind:'new',fixed:[],added:[]};
  const full=!!(prev.full&&cur.full);const pv=+prev.v||0,pw=+prev.w||0,cv=+cur.v||0,cw=+cur.w||0;
  if(full){const pid=new Set((prev.it||[]).map(x=>x[0])),cid=new Set((cur.it||[]).map(x=>x[0]));
    const fixed=(prev.it||[]).filter(x=>!cid.has(x[0])),added=(cur.it||[]).filter(x=>!pid.has(x[0]));
    return {kind:fixed.length&&!added.length?'fixed':added.length&&!fixed.length?'worse':fixed.length||added.length?'mixed':'same',fixed,added,prev};}
  return {kind:pv===cv&&pw===cw?'same':cv<=pv&&cw<=pw?'fixed':cv>=pv&&cw>=pw?'worse':'mixed',fixed:[],added:[],prev};}
const LASTN={new:'처음 점검',fixed:'고침',worse:'새 지적',mixed:'바뀜',same:'그대로'};
function lastChg(d,cur){if(!d)return '';if(d.kind==='new')return LASTN.new;const p=d.prev||{};
  return LASTN[d.kind]+' (위반 '+(+p.v||0)+'→'+(+cur.v||0)+' · 확인 '+(+p.w||0)+'→'+(+cur.w||0)+')';}
/* 지적 "해당 없음"(이 매물만, 이 PC) — 대표가 맞지 않는 지적을 빼면 건수·예상 과태료·보고서에서 빠짐. 되돌리기 가능.
   같은 규칙이 여러 번 나오면(번호 여러 개 등) 표시된 글로 구분. LS skip: {"k:no": {"규칙|글": 시각}} */
const skipKey=o=>String(o.id)+'|'+String(o.mark||o.d||'').slice(0,40);
function skipMap(k,no){const o=LS.get('skip',{})||{};return (no&&o[k+':'+no])||{};}
function skipSet(k,no,key,on){if(!no)return;try{const o=LS.get('skip',{})||{};const kk=k+':'+no;const m=o[kk]||{};if(on)m[key]=Date.now();else delete m[key];if(Object.keys(m).length)o[kk]=m;else delete o[kk];LS.set('skip',o);}catch(e){}}
/* 건축물대장 열람본 확인(2.6.33): 공공데이터 대장 값과 달라 "확인"이 뜬 항목을 대표가 열람본으로 보고 광고 값이 맞다고 누르면
   건물(지번·동·호) 단위로 기억 → 같은 건물의 다른 매물도 같은 값이면 빠짐. 광고 값이 바뀌면 다시 뜸 */
const bldOkKey=o=>String(o.id)+'|'+String(o.av==null?'':o.av);
function bldOkHas(o){if(!o||!o.bk||o.av==null||o.av==='')return false;const m=(LS.get('bldOk',{})||{})[o.bk];return !!(m&&m[bldOkKey(o)]);}
function bldOkSet(bk,key,on){if(!bk)return;try{const o=LS.get('bldOk',{})||{};const m=o[bk]||{};if(on)m[key]=Date.now();else delete m[key];if(Object.keys(m).length)o[bk]=m;else delete o[bk];LS.set('bldOk',o);}catch(e){}}
function skipApply(r,k,no){const m=skipMap(k,no);if(!r||!r.out)return r;
  const sk=o=>!!m[skipKey(o)],bo=o=>bldOkHas(o);
  const out=r.out.filter(o=>!sk(o)&&!bo(o)),skipped=r.out.filter(o=>sk(o)||bo(o)).map(o=>sk(o)?o:Object.assign({},o,{bo:true}));if(!skipped.length)return r;
  return Object.assign({},r,{out,skipped,cnt:Object.assign({},r.cnt,{v:out.filter(o=>o.lv==='v').length,w:out.filter(o=>o.lv==='w').length,r:out.filter(o=>o.lv==='r').length}),
    maxV:Math.max(0,...out.filter(o=>o.lv==='v'&&o.fine).map(o=>o.fine)),maxW:Math.max(0,...out.filter(o=>o.lv!=='r'&&o.fine).map(o=>o.fine))});}
/* 방금 남긴 점검 기록 한 줄을 고침(해당 없음으로 뺐을 때 건수·과태료를 맞춤) */
function logPatch(k,no,e){try{const a=logGet();for(let i=a.length-1;i>=0;i--){if(a[i].k===k&&a[i].no===String(no)){Object.assign(a[i],e);LS.set('log',a);return;}}}catch(x){}}
const ymOf=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');};
function logMonths(){const s=new Set(logGet().map(e=>ymOf(e.t)));return [...s].sort().reverse();}
function reportRows(ym){const p=n=>String(n).padStart(2,'0');const L=logGet().filter(e=>ymOf(e.t)===ym);
  const head=['점검 일시','구분','플랫폼','매물번호','매물','결과','위반','위반 소지','권고','주요 지적','검수자'].map(h=>({v:h,s:'head'}));
  const rows=L.map(e=>{const d=new Date(e.t);const k=e.v?'v':e.w?'w':'ok';
    return [d.getFullYear()+'.'+p(d.getMonth()+1)+'.'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes()),e.s==='batch'?'일괄 점검':'한 건 검수',PLATN[e.k]||e.k,{v:+e.no||e.no,s:'num'},e.ti||'',
      {v:e.v?'위반':e.w?'확인 필요':'통과',s:k},{v:e.v,s:'num'},{v:e.w,s:'num'},{v:e.r,s:'num'},{v:(e.top||[]).join('\n'),s:'wrap'},e.by||''];});
  const n=L.length,nv=L.filter(e=>e.v).length,nw=L.filter(e=>!e.v&&e.w).length,ns=new Set(L.map(e=>e.k+':'+e.no)).size;
  return {rows:[head,...rows],n,nv,nw,ns};}
/* 자주 나온 지적: 달의 점검 기록에서 규칙별 횟수·매물 수(ids가 없는 예전 기록은 주요 지적 3개로) */
function topIssues(L){const lab={},cnt={},nos={};
  const note=(id,t)=>{if(t&&(!lab[id]||t.length<lab[id].length))lab[id]=t;};
  for(const e of L){const tops=(e.top||[]).map(x=>{const m=String(x).match(/^\[([^\]]+)\]\s*(.*)$/);return m?[m[1],m[2]]:null;}).filter(Boolean);tops.forEach(([i,t])=>note(i,t));
    const ids=e.ids?String(e.ids).split(',').filter(Boolean):tops.map(x=>x[0]);
    for(const id of new Set(ids)){cnt[id]=(cnt[id]||0)+1;(nos[id]=nos[id]||new Set()).add(e.k+':'+e.no);}}
  try{const o=lastAll();for(const k in o)for(const z of (o[k].it||[]))note(z[0],z[2]);}catch(x){}
  return Object.keys(cnt).map(id=>({id,t:lab[id]||'',n:cnt[id],m:nos[id].size})).sort((a,b)=>b.n-a.n||b.m-a.m);}
/* 고칠 매물: 이 달에 점검한 매물 중 가장 최근 결과가 위반·확인인 것 */
function openItems(ym){const all=logGet();const last={};for(const e of all)if(e.no)last[e.k+':'+e.no]=e;
  return Object.values(last).filter(e=>(e.v||e.w)&&all.some(x=>x.k===e.k&&x.no===e.no&&ymOf(x.t)===ym)).sort((a,b)=>(b.v-a.v)||(b.w-a.w)||(b.t-a.t));}
/* 예상 과태료(추정): 그 달에 점검한 매물마다 가장 최근 결과의 가장 무거운 기준금액 1건만(한 광고의 여러 위반은 가장 무거운 1개가 원칙) */
function fineSum(ym){const last={};for(const e of logGet())if(e.no&&ymOf(e.t)===ym)last[e.k+':'+e.no]=e;const L=Object.values(last);
  return {v:L.reduce((a,e)=>a+(+e.f||0),0),nv:L.filter(e=>+e.f).length,w:L.reduce((a,e)=>a+Math.max(+e.f||0,+e.fw||0),0),n:L.length};}
const manTxt=n=>n>=10000?(Math.floor(n/10000)+'억'+(n%10000?' '+(n%10000).toLocaleString()+'만':'')+'원'):n.toLocaleString()+'만원';
function reportXlsx(ym,office){const R=reportRows(ym);const [y,m]=ym.split('-');
  const top=[[{v:(office?office+' ':'')+'매물광고 점검 기록 '+y+'년 '+(+m)+'월',s:'head'}],
    ['점검 '+R.n+'회 · 매물 '+R.ns+'건 · 위반 '+R.nv+'회 · 확인 필요 '+R.nw+'회'],
    (F=>['예상 과태료(추정, 매물별 마지막 점검 기준): 위반 '+manTxt(F.v)+'(매물 '+F.nv+'건) · 확인 항목까지 위반이면 최대 '+manTxt(F.w)+' — 시행령 별표2 기준금액, 실제 부과는 등록관청 판단'])(fineSum(ym)),
    ['부동산 매물광고 검수기로 이 PC에서 점검한 기록입니다. 자동 검수 결과는 참고용이며 법적 적합성을 보증하지 않습니다.'],[]];
  const p=n=>String(n).padStart(2,'0');const dt=t=>{const d=new Date(t);return d.getFullYear()+'.'+p(d.getMonth()+1)+'.'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes());};
  const TI=topIssues(logGet().filter(e=>ymOf(e.t)===ym));
  const s2=[[{v:'자주 나온 지적 '+y+'년 '+(+m)+'월',s:'head'}],['같은 실수가 반복되는 항목부터 사무소 안에서 함께 고치면 좋습니다(위반·확인만 셈).'],[],['순위','규칙','지적 내용','나온 횟수','매물 수'].map(h=>({v:h,s:'head'}))].concat(TI.map((x,i)=>[{v:i+1,s:'num'},x.id,{v:x.t,s:'wrap'},{v:x.n,s:'num'},{v:x.m,s:'num'}]));
  const OI=openItems(ym);
  const s3=[[{v:'아직 고칠 매물 (가장 최근 점검 기준)',s:'head'}],['이 달에 점검한 매물 중 마지막 점검에서도 위반·확인이 남은 매물입니다. 고친 뒤 다시 검수하면 빠집니다.'],[],['매물번호','플랫폼','매물','마지막 점검','결과','위반','확인','주요 지적','K-apt'].map(h=>({v:h,s:'head'}))].concat(OI.map(e=>[{v:+e.no||e.no,s:'num'},PLATN[e.k]||e.k,e.ti||'',dt(e.t),{v:e.v?'위반':'확인 필요',s:e.v?'v':'w'},{v:e.v,s:'num'},{v:e.w,s:'num'},{v:(e.top||[]).join('\n'),s:'wrap'},e.kl?{v:'K-apt 관리비',link:e.kl}:'']));
  return makeXlsx({sheets:[{sheet:y+'년 '+(+m)+'월',title:'매물광고 점검 기록 '+ym,rows:top.concat(R.rows),cols:[17,10,13,13,30,10,7,9,7,60,10],freeze:0,filter:false},
    {sheet:'자주 나온 지적',rows:s2,cols:[7,9,70,11,9],freeze:0,filter:false},{sheet:'아직 고칠 매물',rows:s3,cols:[13,13,30,17,10,7,7,60,13],freeze:0,filter:false}]});}
function reportDownload(ym,office){const blob=reportXlsx(ym,office);const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='매물광고_점검기록_'+ym+'.xlsx';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}
/* 보고서 칸 그리기: <select id=repYm> <button id=repGo> <span id=repMsg> */
function reportUI(getOffice){const sel=document.getElementById('repYm'),go=document.getElementById('repGo'),msg=document.getElementById('repMsg');if(!sel||!go)return;
  const fill=()=>{const ms=logMonths();const cur=sel.value;sel.innerHTML=ms.length?ms.map(m=>'<option value="'+m+'">'+m.replace('-','년 ')+'월</option>').join(''):'<option value="">기록 없음</option>';if(ms.includes(cur))sel.value=cur;go.disabled=!ms.length;
    if(msg){const R=ms.length?reportRows(sel.value):null;let t=R?'점검 '+R.n+'회 · 매물 '+R.ns+'건':'';if(R){const F=fineSum(sel.value);if(F.v)t+=' · 예상 과태료 '+manTxt(F.v)+'(매물 '+F.nv+'건)';const T=topIssues(logGet().filter(e=>ymOf(e.t)===sel.value));if(T.length)t+=' · 가장 많이 나온 지적: '+T[0].id+(T[0].t?' '+T[0].t.slice(0,30):'')+' ('+T[0].n+'회)';const O=openItems(sel.value).length;if(O)t+=' · 아직 고칠 매물 '+O+'건';}msg.textContent=t;}};
  sel.addEventListener('change',fill);go.addEventListener('click',()=>{if(sel.value)reportDownload(sel.value,getOffice?getOffice():'');});
  const clr=document.getElementById('repClr');if(clr){let armed=0;clr.addEventListener('click',()=>{if(!armed){armed=1;clr.textContent='한 번 더 누르면 이 PC의 점검 기록을 모두 지웁니다';setTimeout(()=>{armed=0;clr.textContent='점검 기록 지우기';},4000);return;}armed=0;LS.set('log',[]);LS.set('last',{});clr.textContent='점검 기록 지우기';fill();});}
  fill();return fill;}
if(typeof module!=='undefined')module.exports={bldOkKey,bldOkHas,bldOkSet,skipKey,skipMap,skipSet,skipApply,logPatch,fineSum,topIssues,openItems,lastOf,lastPut,lastDiff,lastItems,lastChg,LASTN,logAdd,logGet,logMonths,reportRows,platOf,ymOf};
