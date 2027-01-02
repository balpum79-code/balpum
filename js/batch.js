/* 대표용 사무소 매물 일괄 점검 — 확장 프로그램이 부동산뱅크를 천천히 읽고, 이 화면이 검수합니다. */
{
const $=s=>document.querySelector(s);
const H=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const GAP=9000,JIT=3000,BLOCK_WAIT=11*60*1000;
let CO=null,B=null,RES={},RUN=false,STOP=false,FILTERS={bank:'all',dg:'all',cmp:'all'},CURNO=null,DGIDX=null,DGNOTE='',BYME='',REPFILL=null;

/* 백그라운드 탭에서도 느려지지 않는 대기 (Worker 타이머) */
let W=null;try{W=new Worker(URL.createObjectURL(new Blob(['onmessage=e=>setTimeout(()=>postMessage(e.data),e.data.ms)'],{type:'text/javascript'})));}catch(e){W=null;}
let _wid=0;const _wp={};if(W)W.onmessage=e=>{const f=_wp[e.data.id];if(f){delete _wp[e.data.id];f();}};
const sleep=ms=>new Promise(r=>{if(W){const id=++_wid;_wp[id]=r;W.postMessage({id,ms});}else setTimeout(r,ms);});
async function wait(ms,label){const end=Date.now()+ms;while(!STOP&&Date.now()<end){if(label)status(label(Math.ceil((end-Date.now())/1000)));await sleep(Math.min(1000,end-Date.now()));}}

function status(t,err){const s=$('#status');s.textContent=t||'';s.style.color=err?'var(--red)':'';}
const ERRN={GONE:'써브에서 노출 중이 아님(종료·거래완료)',BUSY:'써브 화면 읽는 중',CLOSED:'써브 창이 닫힘',NOPERM:'확장 프로그램 권한 없음(업데이트 필요)',OLDEXT:'확장 프로그램 업데이트 필요',BLOCKED:'부동산뱅크 일시 차단',NOTFOUND:'노출 안 됨(종료·비공개·번호 오류)',PARSE:'화면을 읽지 못함',NET:'연결 실패',TIMEOUT:'응답 없음',BADNO:'번호 오류'};
const fmtDur=s=>s>=3600?Math.floor(s/3600)+'시간 '+Math.round(s%3600/60)+'분':s>=60?Math.round(s/60)+'분':s+'초';
const pad=n=>String(n).padStart(2,'0');
const stamp=d=>d.getFullYear()+'.'+pad(d.getMonth()+1)+'.'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes());

/* 결과 등급(광고업체 표): 그 광고 자체의 위반 > 확인 > 통과. 당근 광고는 당근 표, 두 광고 차이는 비교 표에서 따로 */
function cls(r){if(!r)return 'wait';if(r.st==='err')return 'err';const n=nums(r);return n.v?'v':n.w?'w':'ok';}
const nums=r=>({v:r&&r.v||0,i:0,w:r&&r.w||0,r:r&&r.r||0});
const kShort=k=>String(k||'').replace(/\(.*\)/,'').replace('해당층/총층','층').trim();
function issues(r){return (r&&r.top||[]).slice();}
/* ── 당근 매물 전체 점검: 짝을 못 찾거나 확실하지 않은 당근 매물도 그 자체로 검수해 놓침이 없게 ──
   수정 바로가기는 그 당근 매물 자신의 것이라 언제나 맞음. 부동산뱅크 짝은 확실(sure)할 때만 "같은 매물"로 표시 */
const bankX=b=>({fields:b.f||{},title:b.t||'',plat:b.nv?'nv':'',text:Object.entries(b.f||{}).map(([k,v])=>k+'\t'+v).join('\n')});
const DGKEYS=()=>Object.keys(RES).filter(k=>/^dg:/.test(k));
async function dgPhase(){
  const items=(DGIDX&&DGIDX.items)||[];if(!items.length)return;
  const banks=B.items.map(it=>({no:it.no,r:RES[it.no],det:it.detail||'',addr:it.addr||'',name:it.name||''})).filter(b=>b.r&&b.r.st==='ok'&&b.r.bk).map(b=>{const x=bankX(b.r.bk);return {no:b.no,dg:b.r.dg||{},x,a:dgAddrBank(x,b.det,b.addr,b.name)};});
  let n=0;
  for(const it of items){
    if(STOP)break;const key='dg:'+it.id;n++;
    if(it.st&&!/^(판매중|예약중|광고중)/.test(it.st))continue; /* 숨김·거래완료·미노출은 광고가 아니므로 점검하지 않음 */
    if(RES[key]&&RES[key].st==='ok')continue;
    status('당근 매물 '+it.id+' 점검 중… ('+n+'/'+items.length+') — 짝이 없는 당근 매물도 놓치지 않게 모두 봅니다');
    let g;try{g=await dgFetchC(it.id);}catch(e){if(it.old)continue;RES[key]={st:'err',id:String(it.id),err:(e&&e.message)||'NET',at:Date.now()};continue;}
    const dx=daangnExtract(g.html);if(!dx.ok){if(it.old)continue;RES[key]={st:'err',id:String(it.id),err:'PARSE',at:Date.now()};continue;}
    if(it.old&&(dx.hidden||dx.status==='TRADED'))continue; /* 지난번 목록에서 온 매물: 그사이 거래완료·숨김이면 광고가 아님 */
    const r=dgPost(check(dx.text,CO,dx.type),dx);const id=String(dx.no||it.id);
    const sure=[],maybe=[];
    const da=it.addr?dgAddrOf(it.addr):null;
    const NOT=LS.get('dgNot',{})||{};
    for(const b of banks){const pd=(LS.get('dgPair',{})||{})[b.no];if((NOT[b.no]||[]).includes(id))continue;
      if(pd===id||(b.dg.id===id&&b.dg.level==='sure')){sure.push(b.no);continue;}
      const ac=da?dgAddrCmp(b.a,da):null; /* 당근 중개소 목록 주소로 먼저: 호수까지 같으면 짝, 다르면 아님 */
      if(ac==='ho'){sure.push(b.no);continue;}if(ac==='no')continue;
      const m=dgMatch(b.x,dx);const weak=m.level==='maybe'&&(m.miss||[]).includes('가격이 다름')&&(m.miss||[]).includes('면적을 비교할 수 없음'); /* 가격도 다르고 면적도 못 비교하면 후보로 보지 않음 */
      if(m.level==='sure'&&(ac==='same'||!da))sure.push(b.no);else if((m.level==='maybe'&&!weak)||m.level==='sure'||b.dg.id===id)maybe.push(b.no);}
    const rank={v:0,w:1};const own=r.out.filter(o=>o.lv==='v'||o.lv==='w').sort((a,b)=>rank[a.lv]-rank[b.lv]);
    const solo=!!(B&&B.dgOnly);const one=sure.length===1;const lone=!solo&&!sure.length&&!maybe.length;
    /* 광고업체를 점검할 때 당근 목록에 없던 짝도 여기서 바로 비교(2.6.171) */
    if(one){const br=RES[sure[0]],b=banks.find(q=>q.no===sure[0]);if(br&&b&&!dgSure(br.dg)&&(!br.dg||!br.dg.id||String(br.dg.id)===id)){try{br.dg=dgCmpRes(b.x,dx,{id,confirmed:false,ident:dgIdent(dx.fields||{},parse(dx.text))},new Set(br.ids||[]));}catch(e){}}} /* solo: 당근만 점검(뱅크 짝 맞추기 없음) */
    RES[key]={st:'ok',id,addr:String(it.addr||'').slice(0,80),title:String(dx.title||'').replace(/\s*\|.*$/,'').slice(0,60),ident:dgIdent(dx.fields||{},parse(dx.text)),deal:(dx.fields||{})['거래유형']||'',kind:dx.kind||'',
      v:r.cnt.v,w:r.cnt.w,ownW:r.cnt.w,r:r.cnt.r,solo,top:own.slice(0,3).map(o=>({lv:o.lv,id:o.id,t:String(o.t||'').slice(0,90)})),kl:(own.find(o=>o.kl)||{}).kl||'',more:Math.max(0,own.length-3),
      sure:one?sure:[],maybe:(one?maybe:sure.concat(maybe)).slice(0,3),lone,at:Date.now()};
    batchLog({no:id,cp:'dg'},RES[key]);await keepRes();draw();await sleep(1200);
  }
}
function dgPairTxt(d){if(d.solo)return '—';return d.lone?'광고업체 짝 없음':d.sure&&d.sure.length?'광고업체 '+d.sure[0]:'광고업체 후보 '+(d.maybe||[]).join(', ')+' (확인)';}
/* 당근 매물 자체의 확인 건수(예전 결과는 짝 확인 1건이 더해져 있었음) */
const dgOwnW=d=>d.ownW!=null?d.ownW:Math.max(0,(d.w||0)-(d.solo||(d.sure&&d.sure.length===1)?0:1));
function dgLines(d){return (d.top||[]).slice();}
const dgCls=d=>d.st==='err'?'err':d.v?'v':dgOwnW(d)?'w':'ok';
const noRow=n=>'<tr><td colspan="'+n+'" class="mut">해당하는 매물이 없습니다.</td></tr>';
function drawDg(){const ks=DGKEYS();const sec=$('#dgSec');if(!sec)return;sec.hidden=!ks.length;if(!ks.length)return;
  const ds=ks.map(k=>RES[k]);const nv=ds.filter(d=>d.st==='ok'&&d.v).length,nw=ds.filter(d=>d.st==='ok'&&!d.v&&dgOwnW(d)).length;
  $('#dgSum').textContent=ds.length+'건 · 위반 있음 '+nv+' · 확인 필요 '+nw;
  /* 당근 매물도 매물마다 [오류 신고](2.6.148) — 낱개 검수 화면 ?dg=번호 로 열고 신고 칸을 펼침 */
  const dgBug=d=>{const bq=d.st==='err'?'못 읽음:'+(d.err||''):((d.ids&&d.ids.length?d.ids:(d.top||[]).map(o=>o.id)).slice(0,20).join(',')||'통과');return '<td class="n hide-p"><a class="bugLink" href="'+H('./?dg='+encodeURIComponent(d.id)+'&bug='+encodeURIComponent(bq))+'" target="_blank" rel="noopener" title="이 매물을 낱개 검수 화면으로 열어 오류를 신고합니다">오류 신고</a></td>';};
  $('#dgRows').innerHTML=ds.filter(d=>FILTERS.dg==='all'||dgCls(d)===FILTERS.dg).map(d=>{if(d.st==='err')return '<tr><td class="n"><a href="'+H(DG_BASE+'articles/'+d.id)+'" target="_blank" rel="noopener">'+H(d.id)+'</a></td><td></td><td><span class="chip w">못 읽음</span></td><td class="sm">'+H(d.err)+'</td>'+dgBug(d)+'</tr>';
    const ow=dgOwnW(d);const chip=(d.v?'<span class="chip v">위반 '+d.v+'</span> ':'')+(ow?'<span class="chip w">확인 '+ow+'</span>':'')||'<span class="chip r">통과</span>';
    const its=dgLines(d);
    return '<tr><td class="n"><a href="'+H(DG_BASE+'articles/'+d.id)+'" target="_blank" rel="noopener">'+H(d.id)+'</a><div class="sm"><a href="'+H(dgEditUrl(d.id))+'" target="_blank" rel="noopener">수정 ↗</a></div></td><td>'+H(d.title)+'<div class="sm"><b>'+H(d.ident||'')+'</b> · '+(d.sure&&d.sure.length?'<a href="./?no='+H(d.sure[0])+'" target="_blank" rel="noopener">'+H(dgPairTxt(d))+'</a>':H(dgPairTxt(d)))+'</div></td><td>'+chip+'</td><td><ul class="iss">'+its.slice(0,5).map(o=>'<li><span class="chip '+o.lv+'">'+H(o.id)+'</span> '+H(o.t)+'</li>').join('')+(d.more?'<li class="sm mut">외 '+d.more+'건</li>':'')+'</ul></td>'+dgBug(d)+'</tr>';}).join('')||noRow(5);}
/* ── 두 광고 비교: 같은 매물로 확인된 짝(광고업체 ↔ 당근)의 다른 항목, 짝 확인 필요, 당근에만 있는 매물 ── */
const PLN=it=>it&&it.cp==='nv'?'네이버':it&&it.cp==='sv'?'써브':it&&it.cp==='fos'?'포스':it&&it.cp==='mk'?'이실장':it&&it.cp==='da'?'산업':'뱅크';
function cmpPairs(){const out=[],seen=new Set();const items=(B&&B.items)||[];const byNo={};items.forEach((it,i)=>{byNo[it.no]={it,i};});
  for(const it of items){const r=RES[it.no];if(!r||r.st!=='ok')continue;const d=r.dg||{};if(!d.id)continue;const key=it.no+'|'+d.id;if(seen.has(key))continue;seen.add(key);
    const dr=RES['dg:'+d.id]||{};
    if(dgSure(d)){const xs=d.x||[];const lv=xs.some(o=>o.lv==='v')?'v':xs.length?'i':'ok';out.push({k:'sure',lv,it,r,id:d.id,dt:dr.title||'',ident:d.ident||dr.ident||'',xs});}
    else out.push({k:'maybe',lv:'w',it,r,id:d.id,dt:dr.title||'',ident:d.ident||dr.ident||'',why:(d.miss||[]).join(', ')||'같은 매물인지 확실하지 않음'});}
  for(const k of DGKEYS()){const d=RES[k];if(!d||d.st!=='ok'||d.solo)continue;
    if(d.lone){out.push({k:'lone',lv:'w',id:d.id,dt:d.title||'',ident:d.ident||''});continue;}
    for(const no of (d.sure||[]).concat(d.maybe||[])){const key=no+'|'+d.id;if(seen.has(key))continue;seen.add(key);const b=byNo[no];if(!b)continue;
      out.push({k:(d.sure||[]).includes(no)?'sure0':'maybe',lv:'w',it:b.it,r:RES[no],id:d.id,dt:d.title||'',ident:d.ident||'',why:(d.sure||[]).includes(no)?'주소로 같은 매물 — 비교는 그 매물 한 건 검수에서':'같은 매물인지 확실하지 않음'});}}
  const ord={v:0,i:1,w:2,ok:3};const ko={sure:0,sure0:1,maybe:2,lone:3};
  return out.sort((a,b)=>(ord[a.lv]-ord[b.lv])||(ko[a.k]-ko[b.k]));}
const CMPN={sure:'같은 매물',sure0:'같은 매물',maybe:'같은 매물인지 확인',lone:'당근에만 있음'};
function cmpWhat(p){if(p.k==='lone')return ['광고업체 목록에 같은 매물이 없습니다 — 계약됐거나 의뢰가 끝난 매물이면 당근에서도 내리세요. 광고업체에 올리지 않은 당근 전용 매물이면 그대로 두세요.'];
  if(p.k==='maybe')return [p.why+' — 같은 매물이면 한 건 검수 화면에서 "같은 매물 맞음"을 누르면 다음부터 비교합니다.'];
  if(p.k==='sure0')return [p.why];
  return p.xs.length?p.xs.map(o=>(o.lv==='v'?'[위반] ':'[중요] ')+kShort(o.k)+': '+o.d+(o.t?' — '+o.t:'')):['두 광고의 주요 내용이 같습니다.'];}
const CMPLB={v:'위반',i:'중요',w:'확인 필요',ok:'같음'};
/* 비교 표에 보여 줄 두 주소 — 같은 매물로 맞춘 근거를 눈으로 확인 */
function cmpAddrs(p){const it=p.it;let b='';try{if(it&&p.r&&p.r.bk)b=dgAddrTxt(bankX(p.r.bk),it.detail||'',it.addr||'',it.name||'');}catch(e){}const di=((DGIDX&&DGIDX.items)||[]).find(i=>String(i.id)===String(p.id));const da=(di&&di.addr)||((RES['dg:'+p.id]||{}).addr)||'';return {b,d:da?dgItemAddr(da):''};}
/* 한눈에 보기의 칸: 위반 / 확인 필요(다른 항목 있음·짝 확인) / 같음 / 당근에만 있음 */
const cmpCls=p=>p.k==='lone'?'lone':p.lv==='v'?'v':p.lv==='ok'?'ok':'w';
function cmpSumTxt(ps){const m=f=>ps.filter(f).length,c=k=>m(p=>cmpCls(p)===k);const w=[[m(p=>p.k==='sure'&&cmpCls(p)==='w'),'내용이 다름'],[m(p=>p.k==='maybe'),'같은 매물인지 확인'],[m(p=>p.k==='sure0'),'한 건 검수에서 비교']].filter(x=>x[0]);
  return '위반 있음 '+c('v')+' · 확인 필요 '+c('w')+(w.length?'('+w.map(x=>x[1]+' '+x[0]).join(', ')+')':'')+' · 같음 '+c('ok')+' · 당근에만 있음 '+c('lone');}
function drawCmp(){const sec=$('#cmpSec');if(!sec)return;const ps=cmpPairs();sec.hidden=!ps.length;if(!ps.length)return;
  const n=k=>ps.filter(p=>p.k===k).length;$('#cmpSum').textContent='같은 매물 '+(n('sure')+n('sure0'))+'쌍 · '+cmpSumTxt(ps);
  $('#cmpRows').innerHTML=ps.filter(p=>FILTERS.cmp==='all'||cmpCls(p)===FILTERS.cmp).map(p=>{const it=p.it;const A=cmpAddrs(p);const e=it?(it.cp?cpEdit(it,p.r):(p.r&&p.r.gbn?{u:agencyEditUrl(it.no,p.r.gbn),t:'수정 ↗'}:null)):null;
    const left=it?'<a style="white-space:nowrap" href="'+H(noLink(it))+'" target="_blank" rel="noopener">'+H(PLN(it))+' '+H(it.no)+'</a>'+(e?'<div class="sm"><a class="ed" data-win="cmp_'+H(it.no)+'" href="'+H(e.u)+'" target="_blank" rel="noopener" style="white-space:nowrap">'+H(e.t)+'</a></div>':'')+'<div class="sm">'+H((p.r&&p.r.title)||it.name||'')+'</div>'+(A.b?'<div class="sm mut">'+H(A.b)+'</div>':''):'<span class="mut sm">없음</span>';
    const right='<a style="white-space:nowrap" href="'+H(DG_BASE+'articles/'+p.id)+'" target="_blank" rel="noopener">당근 '+H(p.id)+'</a><div class="sm"><a href="'+H(dgEditUrl(p.id))+'" target="_blank" rel="noopener" style="white-space:nowrap">수정 ↗</a></div><div class="sm">'+H(p.dt)+(p.ident?' <b>['+H(p.ident)+']</b>':'')+'</div>'+(A.d?'<div class="sm mut">'+H(A.d)+'</div>':'');
    return '<tr><td class="n"><span class="chip '+(p.lv==='ok'?'r':p.lv)+'">'+H(CMPLB[p.lv])+'</span><div class="sm mut">'+H(CMPN[p.k])+'</div></td><td>'+left+'</td><td>'+right+'</td><td><ul class="iss">'+cmpWhat(p).map(t=>'<li>'+H(t)+'</li>').join('')+'</ul></td></tr>';}).join('')||noRow(4);
  document.querySelectorAll('#cmpRows a.ed').forEach(armEditLink);}
function counts(){const c={all:B.items.length,v:0,i:0,w:0,ok:0,err:0,done:0};for(const it of B.items){const k=cls(RES[it.no]);if(k!=='wait'){c[k]++;c.done++;}}return c;}
/* 점검 결과 한눈에(2.6.169): ① 광고업체 ② 당근 ③ 두 광고 비교 건수를 맨 위 한곳에. 당근을 안 쓰는 사무소는 ①만 */
function drawSum(c){
  const put=(g,n,why)=>{const w=document.querySelector('.tally[data-g="'+g+'"]');if(!w)return;w.hidden=n===undefined;if(n===undefined)return;
    w.querySelectorAll('button').forEach(b=>{const k=b.dataset.f,x=n?n[k]||0:null;b.querySelector('b').textContent=x==null?'–':x;b.disabled=x==null;b.classList.toggle('on',!!x);b.setAttribute('aria-pressed',String(!!n&&FILTERS[g]===k));});
    const s=w.querySelector('.why');if(s)s.textContent=why||'';};
  const cnt=(xs,f,ks)=>{const o={all:xs.length};ks.forEach(k=>o[k]=0);xs.forEach(x=>o[f(x)]++);return o;};
  const ds=DGKEYS().map(k=>RES[k]).filter(Boolean),only=!!(B&&B.dgOnly),ps=only?[]:cmpPairs();
  const use=only||!!ds.length||!!String((CO&&CO.daangn)||'').trim()&&B.items.some(it=>!it.cp||it.cp==='nv');
  const why=ds.length?'':/로그인/.test(DGNOTE)?'당근 로그인 필요':/옛 버전/.test(DGNOTE)?'확장 프로그램 업데이트':DGNOTE?'당근 목록을 못 불러옴':!RUN&&c.done===c.all?'점검하지 않음':'광고업체 다음에 점검';
  put('bank',only?undefined:c);$('#bankH').hidden=only;$('#rows').closest('table').hidden=only;
  $('#dgTip').hidden=use||only||!B.items.some(it=>!it.cp||it.cp==='nv');
  put('dg',!use?undefined:ds.length?cnt(ds,dgCls,['v','w','ok','err']):null,why);
  put('cmp',!use||only?undefined:ps.length?cnt(ps,cmpCls,['v','w','ok','lone']):null,ps.length?'':why);
  document.querySelectorAll('.fOff').forEach(b=>{b.hidden=FILTERS[b.dataset.g]==='all';});
}
/* 광고업체는 다 봤는데 아직 점검하지 않은 당근 매물이 있으면 그것만 이어서 점검하는 단추(2.6.171) */
async function dgMoreDraw(c){const b=$('#dgMore');if(!b)return;let n=0;
  if(!RUN&&B&&!B.dgOnly&&c.all&&c.done===c.all&&String((CO&&CO.daangn)||'').trim()&&B.items.some(it=>!it.cp||it.cp==='nv')){const f=await dgFullList(String(CO.daangn).replace(/\D/g,''));if(f)n=f.items.filter(i=>(!i.st||DGPUB.test(i.st))&&!RES['dg:'+i.id]).length;}
  b.hidden=RUN||!n;b.textContent='당근 남은 '+n+'건 점검';}
function drawBldNote(){const el=$('#bldNote');if(!el)return;const vs=Object.entries(RES).filter(([k,v])=>!/^dg:/.test(k)&&v&&v.bld);if(!vs.length){el.hidden=true;return;}
  const n=t=>vs.filter(([k,v])=>String(v.bld).indexOf(t)===0).length;const errs=vs.filter(([k,v])=>/^err:/.test(v.bld));
  el.hidden=false;el.textContent='건축물대장 대조: '+(n('same')+n('diff'))+'건 대조 (대장과 다른 항목 있음 '+n('diff')+'건)'+(n('none')?' · 대장 없음 '+n('none')+'건':'')+(errs.length?' · 조회 실패 '+errs.length+'건 — '+bldErrText(errs[0][1].bld.slice(4)):'');}
function draw(){
  const c=counts();drawBldNote();
  drawSum(c);
  $('#barI').style.width=(c.all?Math.round(c.done/c.all*100):0)+'%';
  const left=c.all-c.done;$('#eta').textContent=c.done+' / '+c.all+'건 점검'+(left?' · 남은 시간 약 '+fmtDur(Math.round(left*(GAP+JIT/2+1500)/1000)):'')+(B.at?' · 목록 '+stamp(new Date(B.at)):'')+nvInfoTxt();
  $('#retryBtn').hidden=RUN||!c.err;dgMoreDraw(c);
  $('#goBtn').textContent=c.done&&left?'이어서 점검':c.done&&!left?'처음부터 다시':'점검 시작';
  const rows=B.items.map((it,i)=>({it,i,r:RES[it.no]})).filter(x=>FILTERS.bank==='all'||cls(x.r)===FILTERS.bank);
  $('#rows').innerHTML=rows.map(({it,i,r})=>{
    const k=cls(r);
    const n=nums(r),d=r&&r.dg||{};
    const chip=k==='wait'?(it.no===CURNO?'<span class="sm">점검 중…</span>':'<span class="sm mut">대기</span>'):k==='err'?'<span class="chip w">못 읽음</span>':
      ((n.v?'<span class="chip v">위반 '+n.v+'</span> ':'')+(n.i?'<span class="chip i">중요 '+n.i+'</span> ':'')+(n.w?'<span class="chip w">확인 '+n.w+'</span>':'')||'<span class="chip r">통과</span>')+
      (r&&r.chg&&r.chg!=='new'&&r.chg!=='same'?'<div class="sm" style="white-space:nowrap;font-weight:700;color:'+(r.chg==='fixed'?'var(--grn)':r.chg==='worse'?'var(--red)':'var(--amb)')+'" title="'+H(r.chgT||'')+'">지난 점검 대비 '+H(LASTN[r.chg])+'</div>':'')+
      (dgSure(d)?'<div class="sm mut">당근 '+H(d.id)+' → 비교 표</div>':dgMaybe(d)?'<div class="sm mut">당근 짝 확인 → 비교 표</div>':'');
    const its=r&&r.st==='ok'?issues(r):[],extra=(r&&r.more||0)+Math.max(0,its.length-6);
    const iss=r&&r.st==='err'?'<span class="sm">'+H(ERRN[r.err]||r.err)+'</span>':its.length?'<ul class="iss">'+its.slice(0,6).map(o=>'<li><span class="chip '+o.lv+'">'+H(o.id)+'</span> '+H(o.t)+'</li>').join('')+(extra?'<li class="sm mut">외 '+extra+'건</li>':'')+(r&&r.kl?'<li class="sm"><a href="'+H(r.kl)+'" target="_blank" rel="noopener">K-apt 관리비 바로 보기 ↗</a></li>':'')+'</ul>':'';
    const title=(r&&r.title)||it.name||'';
    /* 매물마다 오류 신고(2.6.142): 이 매물을 낱개 검수 화면으로 열고 신고 칸을 바로 펼침 — 일괄 점검 결과도 함께 보냄 */
    const bq=r&&(r.st==='ok'||r.st==='err')?(r.st==='err'?'못 읽음:'+(r.err||''):((r.ids&&r.ids.length?r.ids:(r.top||[]).map(o=>o.id)).slice(0,20).join(',')||'통과')):'';
    const bug=bq?'<a class="bugLink" href="'+H(noLink(it)+'&bug='+encodeURIComponent(bq))+'" target="_blank" rel="noopener" title="이 매물을 낱개 검수 화면으로 열어 오류를 신고합니다">오류 신고</a>':'';
    return '<tr'+(it.no===CURNO?' class="cur"':'')+'><td class="n">'+(i+1)+'</td><td class="n"><a href="'+H(noLink(it))+'" target="_blank" rel="noopener">'+H(it.no)+'</a>'+(it.cp?(e=>e?'<div><a class="sm ed" data-win="'+H(it.cp)+'_edit_'+H(it.no)+'" href="'+H(e.u)+'" target="_blank" rel="noopener">'+H(e.t)+'</a></div>':'')(cpEdit(it,r)):'')+(r&&r.gbn?'<div><a class="sm ed" data-win="bp_edit_'+H(it.no)+'" href="'+H(agencyEditUrl(it.no,r.gbn))+'" target="_blank" rel="noopener">수정 ↗</a></div>':'')+'</td><td class="hide-m">'+H([it.deal,it.kind].filter(Boolean).join(' · '))+'</td><td>'+H(title)+(it.addr?'<div class="sm mut">'+H(addrFix(it.addr))+'</div>':'')+'</td><td class="n">'+chip+'</td><td>'+iss+'</td><td class="n hide-p">'+bug+'</td></tr>';
  }).join('')||'<tr><td colspan="7" class="mut">해당하는 매물이 없습니다.</td></tr>';
  document.querySelectorAll('#rows a.ed').forEach(armEditLink);
  drawDg();drawCmp();
}
/* 건수를 누르면 그 표에서 그 매물만 보이고 그 표로 내려감 */
const SECH={bank:'#bankH',dg:'#dgSec .secH',cmp:'#cmpSec .secH'};
document.querySelectorAll('.tally button').forEach(b=>b.addEventListener('click',()=>{const g=b.closest('.tally').dataset.g;FILTERS[g]=b.dataset.f;draw();if(g!=='bank')$(SECH[g]).scrollIntoView({behavior:'smooth',block:'start'});}));
document.querySelectorAll('.fOff').forEach(b=>b.addEventListener('click',()=>{FILTERS[b.dataset.g]='all';draw();}));

/* 부동산써브 매물: 목록을 읽을 때 상세 칸 글도 함께 읽어 둠(pg). 없으면 매물번호로 써브 화면을 열어 읽음 */
async function checkSv(it){
  const g=it.pg&&it.pg.text?it.pg:await svFetchExt(it.no,it.m);
  const x=serveExtract({text:g.text,fee:g.fee||'',kind:it.kind||''});if(!x.ok)throw new Error('PARSE');
  let r=svPost(check(x.text,CO,x.type),x);
  let J=null;const bk=typeof bldKeyGet==='function'?bldKeyGet(CO):'';if(bk){J=await bldFor(x,r.P,{key:bk});r=svPost(bldPost(r,J),x);}
  if(typeof skipApply==='function')r=skipApply(r,it.cp||'bank',it.no);const rank={v:0,w:1,r:2};const xs=r.out.filter(o=>o.lv==='v'||o.lv==='w').sort((a,b)=>rank[a.lv]-rank[b.lv]);
  return {st:'ok',cp:'sv',v:r.cnt.v,w:r.cnt.w,r:r.cnt.r,title:String(x.title||it.name||'').slice(0,60),bk:{f:x.fields,t:String(x.title||'').slice(0,80)},
    top:xs.slice(0,4).map(o=>({lv:o.lv,id:o.id,t:String(o.t||'').slice(0,90)})),kl:(xs.find(o=>o.kl)||{}).kl||'',more:Math.max(0,xs.length-4),ids:xs.map(o=>o.id).slice(0,30),f:r.maxV||0,fw:r.maxW||0,at:Date.now(),
    bld:J?(J.ok?(J.out.length?'diff':'same'):J.none?'none':'err:'+String(J.err||'').slice(0,20)):''};
}
/* 일괄 점검 첫 화면: 설정에서 고른 광고업체 상자만 보이고, 나머지는 "다른 광고업체 점검 상자도 보기"로 */
function boxVis(){if(typeof daHomeFill==='function')daHomeFill();const cps=String((CO&&CO.cps)||'');const none=!cps.trim()&&!!String((CO&&CO.name)||'').trim(); /* 비어 있으면 예전 설정(부동산뱅크), '-'는 고른 업체 없음 */
  const use={bxBank:none||/부동산뱅크/.test(cps),bxSv:/부동산써브/.test(cps),bxFos:/부동산포스/.test(cps),bxMk:/이실장|매경/.test(cps),bxDa:/산업부동산/.test(cps),bxDg:!!String((CO&&CO.daangn)||'').trim()};
  let hid=0;for(const [id,u] of Object.entries(use)){const el=document.getElementById(id);if(el&&!u){el.hidden=true;hid++;}}
  const more=document.getElementById('bxMore');if(more){more.hidden=!hid;const a=document.getElementById('bxShow');if(a)a.onclick=e=>{e.preventDefault();for(const id of Object.keys(use)){const el=document.getElementById(id);if(el)el.hidden=false;}more.hidden=true;};}
  const sel=document.getElementById('nosCp');if(sel&&use.bxMk&&!use.bxBank)sel.value='mk';}
/* 월별 점검 보고서용 기록(이 PC) */
function batchLog(it,r){if(typeof logAdd!=='function'||!r||r.st!=='ok')return;try{if(typeof lastOf==='function'){const k=it.cp||'bank';const cur={v:r.v,w:r.w,r:r.r,it:(r.top||[]).map(o=>[String(o.id),o.lv,String(o.t||'').slice(0,70)]),full:false};const pv=lastOf(k,it.no);r.pv=pv?(+pv.v||0):null;r.chg=lastDiff(pv,cur).kind;r.chgT=lastChg(lastDiff(pv,cur),cur);lastPut(k,it.no,cur);}}catch(e){}try{logAdd({no:it.no,k:it.cp||'bank',ti:r.title||it.name||'',v:r.v,w:r.w,r:r.r,f:r.f||0,fw:r.fw||0,by:BYME,s:'batch',kl:r.kl||'',ids:r.ids||(r.top||[]).map(o=>o.id),top:(r.top||[]).map(o=>'['+o.id+'] '+o.t)});if(typeof REPFILL==='function')REPFILL();}catch(e){}}
const isSv=it=>!!(it&&it.cp==='sv');
const isCp=it=>!!(it&&(it.cp==='fos'||it.cp==='mk'));
const isNv=it=>!!(it&&it.cp==='nv');
const noLink=it=>it&&it.cp?'./?'+it.cp+'='+it.no:'./?no='+it.no;
const CPNAME={nv:'네이버부동산',sv:'부동산써브',fos:'부동산포스',mk:'이실장(매경)',da:'산업부동산'};
const isDa=it=>!!(it&&it.cp==='da');
function cpEdit(it,r){if(it.cp==='nv')return r&&r.adm?{u:r.adm,t:(r.admn||'업체')+' ↗'}:null;return it.cp==='sv'?{u:svEditUrl(it.no),t:'수정 ↗'}:it.cp==='fos'?{u:fosEditUrl(it.no),t:'수정 ↗'}:it.cp==='mk'?{u:MK_ADMIN,t:'목록 ↗'}:it.cp==='da'?{u:DA_ADMIN,t:'매물관리 ↗'}:null;}
/* 부동산포스·이실장(매경): 공개 매물 화면을 받아 읽음(확장 프로그램이 업체마다 3초 간격으로) */
async function checkCp(it){
  const url=it.cp==='fos'?fosViewUrl(it.no):mkViewUrl(it.no);const g=await cpFetch(url);
  const x=it.cp==='fos'?fosExtract(g.html,url):mkExtract(g.html,url);if(!x.ok||(x.no&&x.no!==it.no))throw new Error('NOTFOUND');
  let r=cpPost(check(x.text,CO,x.type),x);
  let J=null;const bk=typeof bldKeyGet==='function'?bldKeyGet(CO):'';if(bk){J=await bldFor(x,r.P,{key:bk});r=cpPost(bldPost(r,J),Object.assign({},x,{feeMismatch:null}));}
  if(typeof skipApply==='function')r=skipApply(r,it.cp||'bank',it.no);const rank={v:0,w:1,r:2};const xs=r.out.filter(o=>o.lv==='v'||o.lv==='w').sort((a,b)=>rank[a.lv]-rank[b.lv]);
  return {st:'ok',cp:it.cp,v:r.cnt.v,w:r.cnt.w,r:r.cnt.r,title:String(x.title||it.name||'').slice(0,60),bk:{f:x.fields,t:String(x.title||'').slice(0,80)},
    top:xs.slice(0,4).map(o=>({lv:o.lv,id:o.id,t:String(o.t||'').slice(0,90)})),kl:(xs.find(o=>o.kl)||{}).kl||'',more:Math.max(0,xs.length-4),ids:xs.map(o=>o.id).slice(0,30),f:r.maxV||0,fw:r.maxW||0,at:Date.now(),
    bld:J?(J.ok?(J.out.length?'diff':'same'):J.none?'none':'err:'+String(J.err||'').slice(0,20)):''};
}
/* 네이버 중개사무소 매물 목록에는 "동일매물"로 묶인 다른 사무소 매물 번호도 섞여 들어옴(2026.12.15 대표 제보: 자동 점검 33건 중 다른 두 사무소 매물을
   우리 회사 기준값으로 검수해 A1~A4 위반 8건) → 매물 화면 중개사 칸의 등록번호(없으면 사무소 이름)가 우리 회사와 다르면 점검에서 뺌. 번호는 이 PC에 기억해 다음부터 읽지도 않음 */
function nvNotMine(x){const o=(x&&x.office)||{};const ns=v=>String(v||'').replace(/\s/g,'');const mine=ns(CO&&CO.regno),reg=ns(o.reg);
  const nn=v=>ns(v).replace(/(공인중개사)?(사무소|중개법인|부동산)$/,'');
  if(reg&&mine)return reg!==mine&&!(o.name&&CO&&CO.name&&nn(o.name)===nn(CO.name)); /* 이름이 같으면 우리 매물(등록번호 차이는 A4b로 지적) */
  if(!reg&&o.name&&CO&&CO.name)return nn(o.name)!==nn(CO.name)&&!(o.ceo&&CO.ceo&&ns(o.ceo)===ns(CO.ceo));
  return false;}
/* 직접 붙여넣은 번호는 다른 사무소 매물이라도 그대로 점검(사용자가 고른 것) — 네이버 목록에서 모은 번호만 거름 */
/* 네이버 중개사무소 화면의 "매물 N개"와 실제로 모은 수(2.6.89) — 모자라면 목록을 끝까지 못 읽은 것 */
function nvInfoTxt(){const ni=LS.get('nvListInfo',null);if(!ni||!ni.total||!B.items.some(it=>it.cp==='nv'))return '';return ' · 네이버 화면 매물 '+ni.total+'개'+(ni.got<ni.total?' 중 '+ni.got+'개만 읽힘':'');}
function nvFromList(no){return String(LS.get('nvListSet','')||'').split(',').includes(String(no));}
function nvOtherMark(no){try{const m=LS.get('nvOther',{})||{};const now=Date.now();m[no]=now;for(const k of Object.keys(m))if(now-m[k]>180*864e5)delete m[k];LS.set('nvOther',m);}catch(e){}}
function nvOtherSkip(ids){const m=LS.get('nvOther',{})||{};const keep=ids.filter(no=>!m[no]);return {keep,skip:ids.length-keep.length};}
let OTHERN=0;
/* 네이버부동산: 사용자 크롬에서 네이버 매물 화면을 잠깐 열어 읽음(어느 광고업체로 올렸든) */
async function checkNv(it){
  const g=await nvFetchExt(it.no);const x=nvExtract({lines:g.lines,fee:g.fee});if(!x.ok)throw new Error('PARSE');
  if(nvFromList(it.no)&&nvNotMine(x))return {st:'other',cp:'nv',title:String(x.title||'').slice(0,60),office:String((x.office&&x.office.name)||'').slice(0,40),at:Date.now()};
  let r=nvPost(check(x.text,CO,x.type),x);
  let J=null;const bk=typeof bldKeyGet==='function'?bldKeyGet(CO):'';if(bk){J=await bldFor(x,r.P,{key:bk});r=nvPost(bldPost(r,J),x);}
  if(typeof skipApply==='function')r=skipApply(r,it.cp||'bank',it.no);const rank={v:0,w:1,r:2};const xs=r.out.filter(o=>o.lv==='v'||o.lv==='w').sort((a,b)=>rank[a.lv]-rank[b.lv]);
  return {st:'ok',cp:'nv',v:r.cnt.v,w:r.cnt.w,r:r.cnt.r,title:String(x.title||'').slice(0,60),prov:x.prov||'',adm:x.admin?x.admin.url:'',admn:x.admin?x.admin.name:'',bk:{f:x.fields,t:String(x.title||'').slice(0,80),nv:1},dg:DGIDX?await dgOne(x,r,it.no).catch(()=>({none:1})):undefined,
    top:xs.slice(0,4).map(o=>({lv:o.lv,id:o.id,t:String(o.t||'').slice(0,90)})),kl:(xs.find(o=>o.kl)||{}).kl||'',more:Math.max(0,xs.length-4),ids:xs.map(o=>o.id).slice(0,30),f:r.maxV||0,fw:r.maxW||0,at:Date.now(),
    bld:J?(J.ok?(J.out.length?'diff':'same'):J.none?'none':'err:'+String(J.err||'').slice(0,20)):''};
}
/* 산업부동산: 확장 프로그램이 매물 화면을 창으로 잠깐 열어 읽음(readUrl, 설정에서 읽기 허용 필요) */
async function checkDa(it){
  const u=daViewUrl(it.no);const g=await readUrlExt(u);const x=pageExtract({url:g.url||u,text:g.text,full:g.full,title:g.title,extra:g.extra,lines:null});
  if(!x||!String(x.text||'').trim())throw new Error('PARSE');
  let r=check(x.text,CO,x.type);
  let J=null;const bk=typeof bldKeyGet==='function'?bldKeyGet(CO):'';if(bk){J=await bldFor(x,r.P,{key:bk});r=bldPost(r,J);}
  if(typeof skipApply==='function')r=skipApply(r,'da',it.no);const rank={v:0,w:1,r:2};const xs=r.out.filter(o=>o.lv==='v'||o.lv==='w').sort((a,b)=>rank[a.lv]-rank[b.lv]);
  return {st:'ok',cp:'da',v:r.cnt.v,w:r.cnt.w,r:r.cnt.r,title:String(x.title||g.title||'').replace(/\s*-\s*산업부동산.*$/,'').slice(0,60),bk:{f:x.fields,t:String(x.title||'').slice(0,80)},
    top:xs.slice(0,4).map(o=>({lv:o.lv,id:o.id,t:String(o.t||'').slice(0,90)})),kl:(xs.find(o=>o.kl)||{}).kl||'',more:Math.max(0,xs.length-4),ids:xs.map(o=>o.id).slice(0,30),f:r.maxV||0,fw:r.maxW||0,at:Date.now(),
    bld:J?(J.ok?(J.out.length?'diff':'same'):J.none?'none':'err:'+String(J.err||'').slice(0,20)):''};
}
async function checkOne(it){
  if(isNv(it))return await checkNv(it);
  if(isDa(it))return await checkDa(it);
  if(isSv(it))return await checkSv(it);
  if(isCp(it))return await checkCp(it);
  const g=await bankFetch(it.no);
  const x=bankExtract(g.html);if(!x.ok)throw new Error('PARSE');
  x.no=x.no||it.no;if(it.detail)x.ho=it.detail; /* 호수로 전유부 대조 */
  let r=check(x.text,CO,x.type);
  /* 공개 화면에 안 나오는 칸(화장실 수·주차 0대·위반건축물 여부)은 수정 화면 값으로 채워 다시 검수 — 입력돼 있으면 통과(2.6.100) */
  let EF;const getEF=async()=>{if(EF===undefined)EF=await readAgencyEdit(it.no,gbnFrom(g.url));return EF;}; /* 수정 화면은 한 번만 읽음 */
  if(r.out.some(o=>/^(B8|B8b|B10|B4w)$/.test(o.id))){const f=await getEF();if(f){bankFormPut(it.no,f);const add=bankFormLines(f,x.text);if(add){x.text=bankFormInsert(x.text,add);r=check(x.text,CO,x.type);}}}
  let J=null;const bk=typeof bldKeyGet==='function'?bldKeyGet(CO):'';if(bk){J=await bldFor(x,r.P,{regionCd:bldRegionFromUrl(g.url),key:bk,edit:getEF});r=bldPost(r,J);}
  if(typeof skipApply==='function')r=skipApply(r,it.cp||'bank',it.no);const rank={v:0,w:1,r:2};
  const xs=r.out.filter(o=>o.lv==='v'||o.lv==='w').sort((a,b)=>rank[a.lv]-rank[b.lv]);
  return {st:'ok',v:r.cnt.v,w:r.cnt.w,r:r.cnt.r,title:(x.title||'').replace(/\s+-\s+.*$/,'').slice(0,60),
    bk:{f:x.fields,t:String(x.title||'').slice(0,80)},gbn:gbnFrom(g.url),top:xs.slice(0,4).map(o=>({lv:o.lv,id:o.id,t:String(o.t||'').slice(0,90)})),kl:(xs.find(o=>o.kl)||{}).kl||'',more:Math.max(0,xs.length-4),ids:xs.map(o=>o.id).slice(0,30),f:r.maxV||0,fw:r.maxW||0,at:Date.now(),
    bld:J?(J.ok?(J.out.length?'diff':'same'):J.none?'none':'err:'+String(J.err||'').slice(0,20)):'',
    dg:DGIDX?await dgOne(x,r,it.no).catch(()=>({none:1})):undefined};
}
/* 당근부동산 같은 매물 찾기 → 당근 광고 검수 + 두 광고 비교 (한 건 검수와 같은 방법) */
async function dgPrep(){
  DGIDX=null;DGNOTE='';
  if(!(CO&&String(CO.daangn||'').trim())){DGNOTE=' (설정에 당근 중개소 번호가 없어 당근은 빼고 점검)';return;}
  if(!dgReady()){DGNOTE=' (확장 프로그램이 옛 버전이라 당근은 빼고 점검)';return;}
  status('당근부동산 매물 목록을 불러오는 중… "검수 중" 창이 뒤에서 잠깐 열렸다 닫힐 수 있습니다.');
  try{DGIDX=await dgIndex(false);if(DGIDX&&Date.now()-DGIDX.at>30*60*1000)DGIDX=await dgIndex(true);if(DGIDX&&DGIDX.part)DGNOTE=' ('+dgPartTxt(DGIDX.part)+')';else if(dgFew(DGIDX))DGNOTE=' (당근 목록은 '+DGIDX.items.length+'건 읽혔습니다 — 실제로 더 많으면 목록을 읽는 창이 가려진 것이니 다시 점검하세요)';}catch(e){DGNOTE=e&&e.message==='DGLOGIN'?' (당근 중개사 계정으로 로그인돼 있지 않아 당근은 빼고 점검)':' (당근 목록을 불러오지 못해 당근은 빼고 점검)';}
}
/* 당근 같은 매물: 확실할 때(sure)만 수정 바로가기. 비슷하기만 하면(maybe) 확인 필요로 — 엉뚱한 매물을 고치지 않게 */
const DGC=new Map();
async function dgFetchC(id){id=String(id);if(DGC.has(id))return DGC.get(id);const g=await dgFetch(id);DGC.set(id,g);if(DGC.size>400)DGC.delete(DGC.keys().next().value);return g;}
async function dgOne(x,br,no){
  const pair=(LS.get('dgPair',{})||{})[no],not=(LS.get('dgNot',{})||{})[no]||[];
  const it0=(B.items||[]).find(i=>i.no===no)||{};const det=it0.detail||'';
  const res=await dgFindMatch(x,DGIDX.items||[],dgFetchC,{pair,not,detail:det,addr:it0.addr||'',name:it0.name||'',pause:()=>sleep(400)});
  if(!res||res.level==='none')return {none:1};
  if(res.level!=='sure')return {id:res.id,level:'maybe',ident:res.m.ident||'',miss:(res.m.miss||[]).slice(0,3),n:(res.cands||[]).length};
  return dgCmpRes(x,res.dx,{id:res.id,confirmed:!!res.confirmed,ident:res.m.ident||''},new Set((br&&br.out||[]).map(o=>o.id)));
}
/* 확실한 짝의 당근 광고 지적 + 두 광고 비교 */
function dgCmpRes(x,dx,o0,bankIds){const {r,cm}=dgReview(x,dx,CO);
  const own=r.out.filter(o=>!/^DG[123]$/.test(o.id)&&(o.lv==='v'||o.lv==='w')&&!bankIds.has(o.id)).sort((a,b)=>(a.lv==='v'?0:1)-(b.lv==='v'?0:1));
  const xs=cm.diff.map(rw=>({lv:rw.j.lv,k:rw.k,t:rw.j.t,d:(x&&x.plat==='nv'?'네이버':'부동산뱅크')+' '+rw.vals[0]+' / 당근 '+rw.vals[1]}));
  return {id:o0.id,level:'sure',confirmed:o0.confirmed,ident:o0.ident,v:xs.filter(o=>o.lv==='v').length+own.filter(o=>o.lv==='v').length,i:xs.filter(o=>o.lv==='i').length,w:own.filter(o=>o.lv==='w').length,r:r.cnt.r,
    x:xs,top:own.slice(0,3).map(o=>({lv:o.lv,id:o.id,t:String(o.t||'').slice(0,90)})),kl:(own.find(o=>o.kl)||{}).kl||'',more:Math.max(0,own.length-3)};
}
/* 당근 매물 하나가 부동산뱅크 매물 둘 이상과 "확실"로 맞으면 어느 쪽인지 모름 → 모두 확인 필요로 */
function dgDedupe(no){const d=RES[no]&&RES[no].dg;if(!d||d.level!=='sure'||d.confirmed)return;
  for(const [o,r] of Object.entries(RES)){if(o===no||!r||!r.dg||r.dg.level!=='sure'||r.dg.id!==d.id||r.dg.confirmed)continue;
    for(const q of [o,no]){const g=RES[q].dg;RES[q].dg={id:g.id,level:'maybe',ident:g.ident,miss:['당근 1건이 뱅크 '+o+'·'+no+'과 모두 맞음'],n:2};}}}
const dgSure=d=>!!(d&&d.id&&d.level==='sure');
const dgMaybe=d=>!!(d&&d.id&&d.level!=='sure');
/* 일괄 점검은 한 번에 하나만(2.6.170): 확장 프로그램이 점검 목록을 하나만 보관하므로, 두 탭이 함께 돌면 목록과 결과가 서로 섞임
   (2026.12.29 대표 PC: 부동산뱅크 282건을 점검하는 사이 매일 자동 점검이 네이버 36건 목록으로 바꿔, 새로고침하면 282건 결과가 "36건 대기"로 보임) */
const RUNID=Math.random().toString(36).slice(2);
const runOther=()=>{const r=LS.get('batchRun',null);return !!(r&&r.id!==RUNID&&Date.now()-r.at<40000);};
async function runBeat(){while(RUN){LS.set('batchRun',{id:RUNID,at:Date.now()});await sleep(5000);}}
const runFree=()=>{const r=LS.get('batchRun',null);if(r&&r.id===RUNID)LS.set('batchRun',null);};
window.addEventListener('pagehide',runFree);
/* 결과를 저장할 때 어느 목록의 결과인지도 남김 */
async function keepRes(){if(B&&!B.dgOnly&&B.at)LS.set('batchOwner',B.at);await saveBatch(RES);}
/* 보관된 결과가 지금 목록의 것이 아니면 그 결과의 목록으로 되돌려 보여 줌: 이 PC에 적어 둔 목록 → 없으면 결과에서 다시 만듦 */
async function batchOf(b){
  if(!b||!Array.isArray(b.items)||!b.results||typeof b.results!=='object')return b;
  const R=b.results,ks=Object.keys(R).filter(k=>!/^dg:/.test(k)&&R[k]);const own=+LS.get('batchOwner',0)||0;const hit=b.items.some(it=>R[it.no]);
  if(!ks.length||(hit&&(!own||own===b.at)))return b;
  let s=null;if(own&&own!==b.at){try{s=await IDBC.get('bi:'+own);}catch(e){}}
  if(s&&Array.isArray(s.items)&&s.items.some(it=>R[it.no]))return Object.assign({},b,{items:s.items,at:own});
  if(hit)return b;
  const D=LS.get('bankDetail',{})||{},at=k=>+R[k].at||0;ks.sort((x,y)=>at(x)-at(y));
  return Object.assign({},b,{at:at(ks[0])||b.at,items:ks.map(no=>{const f=(R[no].bk||{}).f||{};return Object.assign({no,name:'',deal:f['거래유형']||'',kind:'',addr:f['소재지']||'',detail:D[no]||''},R[no].cp?{cp:R[no].cp}:{});})});
}
async function runAll(onlyErr){
  if(RUN)return;
  if(runOther()){status('다른 탭이나 자동 점검 창에서 일괄 점검을 하고 있습니다. 그 점검이 끝난 뒤 이 화면에서 "점검 시작"을 누르세요.',true);return;}
  RUN=true;STOP=false;runBeat();if(onlyErr==='dg')DGIDX=null;
  $('#goBtn').disabled=true;$('#stopBtn').disabled=false;$('#retryBtn').hidden=true;$('#clrBtn').disabled=true;
  if(!onlyErr&&B.items.every(it=>RES[it.no])){RES={};await keepRes();}
  const todo=onlyErr==='dg'?[]:B.items.filter(it=>onlyErr?cls(RES[it.no])==='err':!RES[it.no]);
  const hasBank=B.items.some(it=>!it.cp||it.cp==='nv')||!!B.dgOnly; /* 부동산뱅크·네이버 일괄은 당근 같은 매물도 */
  if(todo.length&&hasBank)await dgPrep();
  let first=true,blocked=0;
  for(let i=0;i<todo.length&&!STOP;i++){
    const it=todo[i];
    if(!first&&isNv(it))await wait(3000+Math.round(Math.random()*2500),s=>'다음 네이버 매물까지 '+s+'초 · '+(i)+'/'+todo.length);
    else if(!first&&!it.cp)await wait(GAP+Math.round(Math.random()*JIT),s=>'다음 매물까지 '+s+'초 · '+(i)+'/'+todo.length);
    else if(!first&&!(it.pg&&it.pg.text))await sleep(1500);
    if(STOP)break;first=false;
    CURNO=it.no;draw();status('매물 '+it.no+' 읽는 중… ('+(i+1)+'/'+todo.length+')');
    try{RES[it.no]=await checkOne(it);if(RES[it.no]&&RES[it.no].st==='other'){OTHERN++;nvOtherMark(it.no);B.items=B.items.filter(x=>x.no!==it.no);}else{dgDedupe(it.no);batchLog(it,RES[it.no]);}blocked=0;}
    catch(e){
      const m=(e&&e.message)||'NET';
      if(m==='BLOCKED'){
        blocked++;
        if(blocked>=3){RES[it.no]={st:'err',err:'BLOCKED',at:Date.now()};status('부동산뱅크 차단이 계속됩니다. 오늘은 멈추고 나중에 "이어서 점검"을 누르세요.',true);STOP=true;break;}
        await wait(BLOCK_WAIT,s=>'부동산뱅크가 잠시 차단했습니다. '+fmtDur(s)+' 뒤 저절로 이어서 합니다. (이 사이 한 건 검수도 쉬어 주세요)');
        i--;continue;
      }
      if((m==='BLOCKED'||m==='CLOSED')&&isNv(it)){RES[it.no]={st:'err',err:m,at:Date.now()};status(m==='BLOCKED'?'네이버가 잠시 자동 접근을 막아 멈췄습니다(보안 문자 등). 네이버 창에서 직접 풀고 몇 분 뒤 "이어서 점검"을 누르세요.':'네이버 창이 닫혀 멈췄습니다. "이어서 점검"을 누르면 남은 매물부터 합니다.',true);STOP=true;break;}
      if(m==='CLOSED'&&isSv(it)){RES[it.no]={st:'err',err:m,at:Date.now()};status('써브 창이 닫혀 멈췄습니다. "이어서 점검"을 누르면 남은 매물부터 합니다.',true);STOP=true;break;}
      if(m==='NOEXT'||m==='TIMEOUT'){status('확장 프로그램이 응답하지 않습니다. chrome://extensions에서 검수기를 새로고침한 뒤 "이어서 점검"을 누르세요.',true);STOP=true;break;}
      RES[it.no]={st:'err',err:m,at:Date.now()};
    }
    CURNO=null;await keepRes();draw();
  }
  CURNO=null;
  if(!STOP&&hasBank){const c0=counts();if(c0.done===c0.all){if(!DGIDX)await dgPrep();if(DGIDX)await dgPhase();}}
  RUN=false;runFree();
  $('#goBtn').disabled=false;$('#stopBtn').disabled=true;$('#clrBtn').disabled=false;
  const c=counts();
  if(B&&B.dgOnly)status('당근 매물 점검 끝 · '+stamp(new Date())+' — 아래 "당근 매물" 표를 보세요. 이 결과는 이 화면에만 있으니 필요하면 "엑셀 저장"을 누르세요.'+DGNOTE);
  else if(c.done===c.all){const ds=DGKEYS().map(k=>RES[k]).filter(d=>d.st==='ok'),ps=cmpPairs();status('점검 끝 · '+stamp(new Date())+' — 광고업체: 위반 있음 '+c.v+'건, 확인 필요 '+c.w+'건, 통과 '+c.ok+'건'+(c.err?', 못 읽음 '+c.err+'건':'')+(OTHERN?' · 네이버 목록에 섞여 온 다른 사무소 매물 '+OTHERN+'건은 뺐습니다':'')+(ds.length?' / 당근: 위반 있음 '+ds.filter(d=>d.v).length+'건, 확인 필요 '+ds.filter(d=>!d.v&&dgOwnW(d)).length+'건':'')+(ps.length?' / 비교: 위반 있음 '+ps.filter(p=>cmpCls(p)==='v').length+'쌍, 확인 필요 '+ps.filter(p=>cmpCls(p)==='w').length+'쌍, 당근에만 있음 '+ps.filter(p=>p.k==='lone').length+'건':'')+DGNOTE);}
  else if(!$('#status').style.color)status('멈췄습니다. '+c.done+'/'+c.all+'건 점검했습니다. "이어서 점검"을 누르면 남은 매물부터 합니다.');
  draw();
}
$('#goBtn').addEventListener('click',()=>runAll(false));
$('#dgMore').addEventListener('click',()=>runAll('dg'));
/* 당근 매물만 일괄 점검(부동산뱅크 없이) — 결과는 이 화면에만(엑셀 저장 가능) */
/* 부동산써브 중개사무소 홈의 매물 전체 점검 */
{const sh=$('#svHome');if(sh)sh.value=LS.get('svHome','')||'';}
$('#svGo').addEventListener('click',async()=>{
  const msg=t=>{$('#svMsg').textContent=t;};
  const pin=$('#pin').value.trim();if(!pin){msg('대표 비밀번호를 넣어 주세요.');return;}
  if(!svReady()){msg('확장 프로그램을 '+NEED_EXT_SV+' 이상으로 업데이트해야 써브 매물을 읽을 수 있습니다.');return;}
  const id=svOfficeOf($('#svHome').value)||svOfficeOf((CO&&CO.serve)||'');if(!id){msg('써브 중개사무소 홈 주소를 넣어 주세요. 써브 매물 상세 아래 "광고주"에 보이는 …serve.co.kr 주소입니다.');return;}
  try{await startBatchList(pin,[]);}catch(e){const m=e&&e.message;if(m!=='EMPTY'){msg(m==='PIN'?'대표 비밀번호가 맞지 않습니다.':m==='NOLOCK'?'먼저 확장 프로그램 설정에서 대표 비밀번호를 정하세요.':'시작하지 못했습니다.');return;}}
  LS.set('svHome',id);$('#svGo').disabled=true;
  const rows=[];let start=0,count=0;
  try{do{msg('써브 중개사무소 화면에서 매물을 읽는 중… '+start+(count?'/'+count:'')+'건 (써브 창을 닫지 마세요)');
      const r=await svOfficeExt(id,start,40);count=r.count||0;rows.push(...(r.rows||[]));start+=40;}while(start<count);}
  catch(e){const m=e&&e.message;msg(m==='NONE'?'이 써브 중개사무소 홈에 올라 있는 매물이 없습니다.':m==='NOSV'?'써브 중개사무소 홈 주소를 확인해 주세요.':m==='CLOSED'?'써브 창이 닫혀 멈췄습니다. 다시 누르세요.':m==='BUSY'?'써브 화면을 읽는 중입니다. 잠시 뒤 다시 누르세요.':'써브 매물 목록을 읽지 못했습니다('+(m||'오류')+').');$('#svGo').disabled=false;return;}
  const SVM=t=>/아파트|오피스텔|분양권|도시형|주상/.test(t)?'1':/원룸|투룸|쓰리룸/.test(t)?'3':/상가|사무실|점포|지식산업/.test(t)?'4':/빌딩|공장|창고|토지|건물/.test(t)?'5':'2';
  const items=rows.filter(x=>x.no).map(x=>{const c=String(x.card||'').split('\n');const dm=String(x.card||'').match(/(매매|전세|월세|단기임대)/);
    return {no:x.no,cp:'sv',m:SVM(x.type||''),deal:dm?dm[1]:'',kind:String(x.type||''),name:(c[1]||'').slice(0,60),pg:x.text?{url:svViewUrl(x.no,SVM(x.type||'')),text:x.text,fee:x.fee||''}:undefined};});
  const miss=rows.length-items.length;
  try{await startBatchList(pin,items);}catch(e){msg(e&&e.message==='EMPTY'?'써브 매물 번호를 하나도 읽지 못했습니다.':'시작하지 못했습니다.');$('#svGo').disabled=false;return;}
  $('#pin').value='';$('#svGo').disabled=false;msg('');
  await load();if(miss)status('써브 목록 '+rows.length+'건 중 '+miss+'건은 번호를 읽지 못해 뺐습니다. 나머지 '+items.length+'건을 점검합니다.');
  if(B&&B.items.length)await runAll(false);
});
/* 네이버부동산 중개사무소 매물 전체 점검 — 어느 광고업체로 올렸든 */
{const nh=$('#nvHome');if(nh)nh.value=LS.get('nvRealtor','')?nvRealtorUrl(LS.get('nvRealtor','')):(CO&&CO.naver?nvRealtorUrl(CO.naver):'');}
$('#nvGo').addEventListener('click',async()=>{
  const msg=t=>{$('#nvMsg').textContent=t;};
  const pin=$('#pin').value.trim();if(!pin){msg('대표 비밀번호를 넣어 주세요.');return;}
  if(!nvReady()){msg('확장 프로그램을 '+NEED_EXT_NV+' 이상으로 업데이트해야 네이버 매물을 읽을 수 있습니다.');return;}
  const id=nvRealtorOf($('#nvHome').value)||nvRealtorOf((CO&&CO.naver)||'');if(!id){msg('네이버 중개사무소 매물 목록 주소가 아직 없습니다. 검수 화면에서 우리 사무소 네이버 매물을 번호로 한 번 검수한 뒤 다시 누르세요(주소가 저절로 채워집니다). 또는 네이버 매물 화면 아래 중개사 칸의 "매매 ○○" 숫자를 누르면 열리는 화면 주소(…/realtors/…)를 넣으세요.');return;}
  try{await startBatchList(pin,[]);}catch(e){const m=e&&e.message;if(m!=='EMPTY'){msg(m==='PIN'?'대표 비밀번호가 맞지 않습니다.':m==='NOLOCK'?'먼저 확장 프로그램 설정에서 대표 비밀번호를 정하세요.':'시작하지 못했습니다.');return;}}
  LS.set('nvRealtor',id);$('#nvGo').disabled=true;msg('네이버 중개사무소 매물 목록을 읽는 중… "검수 중" 창이 뒤에서 열립니다(창을 닫지 마세요).');
  let r;try{r=await nvOfficeExt(id);}catch(e){const m=e&&e.message;msg(m==='BLOCKED'?'네이버가 잠시 자동 접근을 막았습니다. 네이버 창에서 직접 풀고 몇 분 뒤 다시 누르세요.':m==='EMPTY'?'이 주소에서 매물을 찾지 못했습니다. 주소를 확인해 주세요.':m==='BUSY'?'네이버 화면을 읽는 중입니다. 잠시 뒤 다시 누르세요.':'네이버 매물 목록을 읽지 못했습니다('+(m||'오류')+').');$('#nvGo').disabled=false;return;}
  const sk=nvOtherSkip((r.ids||[]).filter(x=>/^\d{8,12}$/.test(x)));const ids=sk.keep;OTHERN=sk.skip;LS.set('nvListSet',ids.join(','));LS.set('nvListInfo',{total:+r.total||0,got:(r.ids||[]).length,at:Date.now()});
  if(!ids.length){msg('이 주소에서 매물을 찾지 못했습니다.');$('#nvGo').disabled=false;return;}
  try{await startBatchList(pin,ids.map(no=>({no,cp:'nv'})));}catch(e){msg('시작하지 못했습니다.');$('#nvGo').disabled=false;return;}
  $('#pin').value='';$('#nvGo').disabled=false;msg('');
  await load();status('네이버 매물 '+ids.length+'건'+(r.total&&r.total>ids.length?'(목록 '+r.total+'건 중 읽힌 것)':'')+'을 점검합니다. 네이버를 배려해 4~5초 간격으로 읽습니다(100건에 약 15분).');
  if(B&&B.items.length)await runAll(false);
});
/* 산업부동산 중개사무소 "매물 전체보기"의 매물 전체 점검 — 목록과 쪽 번호가 화면에서 그려져, 확장 프로그램이 창을 열어 쪽 번호를 눌러 가며 매물번호를 모음 */
function daHomeFill(){const dh=$('#daHome');if(dh&&!dh.value)dh.value=LS.get('daHome','')||(CO&&CO.daara?'https://land.daara.co.kr/article/list.php?user_id='+CO.daara:'');}
daHomeFill();
{const dg=$('#daGo');if(dg)dg.addEventListener('click',async()=>{
  const msg=t=>{$('#daMsg').textContent=t;};
  const pin=$('#pin').value.trim();if(!pin){msg('대표 비밀번호를 넣어 주세요.');return;}
  if(typeof daReady==='function'&&!daReady()){msg('확장 프로그램을 2.5.1 이상으로 업데이트해야 산업부동산 매물을 읽을 수 있습니다.');return;}
  const id=daOfficeOf($('#daHome').value)||daOfficeOf((CO&&CO.daara)||'');if(!id){msg('산업부동산 매물 전체보기 주소를 넣어 주세요(…list.php?user_id=아이디).');return;}
  try{await startBatchList(pin,[]);}catch(e){const m=e&&e.message;if(m!=='EMPTY'){msg(m==='PIN'?'대표 비밀번호가 맞지 않습니다.':m==='NOLOCK'?'먼저 확장 프로그램 설정에서 대표 비밀번호를 정하세요.':'시작하지 못했습니다.');return;}}
  LS.set('daHome',$('#daHome').value.trim()||id);$('#daGo').disabled=true;msg('산업부동산 매물 목록을 읽는 중… "검수 중" 창이 뒤에서 잠깐 열렸다 닫힙니다(매물이 많으면 1~2분).');
  let r;try{r=await ext('daOffice',{id},300000);}catch(e){const m=e&&e.message;msg(m==='NOPERM'?'산업부동산을 읽도록 아직 허용하지 않았습니다. 확장 프로그램 설정의 "다른 플랫폼·블로그 읽기 허용"에서 산업부동산을 허용한 뒤 다시 누르세요.':m==='UNKNOWN'?'확장 프로그램을 2.5.1 이상으로 업데이트해야 합니다.':'산업부동산 매물 목록을 읽지 못했습니다('+(m||'오류')+').');$('#daGo').disabled=false;return;}
  const ids=(r&&r.ids)||[];if(!ids.length){msg('이 주소에서 매물을 찾지 못했습니다. 주소를 확인해 주세요.');$('#daGo').disabled=false;return;}
  try{await startBatchList(pin,ids.map(no=>({no,cp:'da'})));}catch(e){msg('시작하지 못했습니다.');$('#daGo').disabled=false;return;}
  $('#pin').value='';$('#daGo').disabled=false;msg('');
  await load();status(((r&&r.name)?r.name+' — ':'')+'산업부동산 매물 '+ids.length+'건을 점검합니다(매물 화면을 하나씩 열어 읽음).');
  if(B&&B.items.length)await runAll(false);
});}
/* 부동산포스 중개사무소 홈(업체매물)의 매물 전체 점검 — 목록 쪽을 차례로 받아 매물번호를 모음 */
{const fh=$('#fosHome');if(fh)fh.value=LS.get('fosHome','')||'';}
$('#fosGo').addEventListener('click',async()=>{
  const msg=t=>{$('#fosMsg').textContent=t;};
  const pin=$('#pin').value.trim();if(!pin){msg('대표 비밀번호를 넣어 주세요.');return;}
  if(!cpReady()){msg('확장 프로그램을 '+NEED_EXT_CP+' 이상으로 업데이트해야 포스 매물을 읽을 수 있습니다.');return;}
  const id=fosOfficeOf($('#fosHome').value)||fosOfficeOf((CO&&CO.fos)||'');if(!id){msg('포스 중개사무소 홈 주소를 넣어 주세요. 포스 매물 상세의 "업체매물" 주소(…sale_list_agency.php?PK_ID=숫자)입니다.');return;}
  try{await startBatchList(pin,[]);}catch(e){const m=e&&e.message;if(m!=='EMPTY'){msg(m==='PIN'?'대표 비밀번호가 맞지 않습니다.':m==='NOLOCK'?'먼저 확장 프로그램 설정에서 대표 비밀번호를 정하세요.':'시작하지 못했습니다.');return;}}
  LS.set('fosHome',id);$('#fosGo').disabled=true;
  const ids=[];let name='';
  try{for(let p=1;p<=50;p++){msg('포스 중개사무소 매물 목록 '+p+'쪽을 읽는 중… (지금까지 '+ids.length+'건)');
      const g=await cpFetch(fosOfficeUrl(id,p));const o=fosOfficeIds(g.html);if(p===1)name=o.name;const add=o.ids.filter(x=>!ids.includes(x));if(!add.length)break;ids.push(...add);}}
  catch(e){msg('포스 매물 목록을 읽지 못했습니다('+((e&&e.message)||'오류')+').');$('#fosGo').disabled=false;return;}
  if(!ids.length){msg('이 포스 중개사무소 홈에서 매물을 찾지 못했습니다. 주소를 확인해 주세요.');$('#fosGo').disabled=false;return;}
  try{await startBatchList(pin,ids.map(no=>({no,cp:'fos'})));}catch(e){msg('시작하지 못했습니다.');$('#fosGo').disabled=false;return;}
  $('#pin').value='';$('#fosGo').disabled=false;msg('');
  await load();status((name?name+' — ':'')+'포스 매물 '+ids.length+'건을 점검합니다(업체 화면을 3초 간격으로 읽음).');
  if(B&&B.items.length)await runAll(false);
});
$('#dgOnlyGo').addEventListener('click',async()=>{
  const pin=$('#pin').value.trim();if(!pin){$('#dgOnlyMsg').textContent='대표 비밀번호를 넣어 주세요.';return;}
  try{await startBatchList(pin,[]);}catch(e){const m=e&&e.message;if(m!=='EMPTY'){$('#dgOnlyMsg').textContent=m==='PIN'?'대표 비밀번호가 맞지 않습니다.':m==='NOLOCK'?'먼저 확장 프로그램 설정에서 대표 비밀번호를 정하세요.':'시작하지 못했습니다.';return;}}
  $('#pin').value='';if(!(CO&&String(CO.daangn||'').trim())){$('#dgOnlyMsg').textContent='확장 프로그램 설정에 당근부동산 중개소 번호를 넣어 주세요.';return;}
  B={items:[],at:Date.now(),dgOnly:true};RES={};$('#start').hidden=true;$('#run').hidden=false;draw();await runAll(false);});
$('#retryBtn').addEventListener('click',()=>runAll(true));
/* 진행 막대·단추 묶음 상단 고정(2.6.160 대표 12.24 "한참 내렸는데 멈추려면 맨 위로 올려야") — 붙으면 줄인 모양. 줄어든 높이만큼 아래 여백을 줘서 표가 튀거나 붙었다 떨어졌다 하지 않게 */
(()=>{const bar=$('#runBar'),top=$('#runTop');if(!bar||!top||typeof IntersectionObserver==='undefined')return;
  const set=on=>{if(on===bar.classList.contains('stuck'))return;if(on){const nx=bar.nextElementSibling,y=()=>nx?nx.offsetTop:0;const y0=y();bar.classList.add('stuck');let m=0;for(let i=0;i<2;i++){m=Math.max(0,m+y0-y());bar.style.marginBottom=m+'px';}}else{bar.classList.remove('stuck');bar.style.marginBottom='';}};
  new IntersectionObserver(es=>{const e=es[es.length-1];set(!e.isIntersecting&&e.boundingClientRect.top<0);}).observe(top);
  $('#topBtn').addEventListener('click',()=>window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'}));})();
$('#stopBtn').addEventListener('click',()=>{STOP=true;$('#stopBtn').disabled=true;status('멈추는 중…');});

/* "부천시 원미구춘의동" → "부천시 원미구 춘의동" (관리자 목록 칸의 줄바꿈이 붙어서 생긴 것) */
const addrFix=a=>String(a||'').replace(/(^|\s)([가-힣]+?[시군구])([가-힣0-9]+(?:동|읍|면|리|가))(?=\s|$)/g,'$1$2 $3');
const APPBASE=()=>location.origin+location.pathname.replace(/batch\.html$/,'');
function table(){
  const LB={v:'위반',w:'확인 필요',ok:'통과',err:'못 읽음',wait:'미점검'};
  const head=['순번','매물번호','광고업체','거래','종류','매물','결과','지난 점검 대비','위반','확인','권고','주요 지적','결과 보기','고치기','K-apt'].map(h=>({v:h,s:'head'}));const out=[head];
  B.items.forEach((it,i)=>{const r=RES[it.no];const k=cls(r);const ok=r&&r.st==='ok';const n=nums(r);const e=it.cp?cpEdit(it,r):(r&&r.gbn?{u:agencyEditUrl(it.no,r.gbn)}:null);
    out.push([{v:i+1,s:'num'},{v:+it.no||it.no,s:'num'},{v:PLN(it)+(it.cp==='nv'&&r&&r.admn?'('+r.admn+')':''),s:'num'},{v:it.deal||'',s:'num'},it.kind||'',(r&&r.title)||it.name||'',
      {v:LB[k],s:k==='wait'?'err':k},ok&&r.chgT?{v:r.chgT,s:'wrap'}:'',ok?{v:n.v,s:'num'}:'',ok?{v:n.w,s:'num'}:'',ok?{v:n.r,s:'num'}:'',
      {v:r?(r.st==='err'?(ERRN[r.err]||r.err):issues(r).map(o=>'['+o.id+'] '+o.t).join('\n')+(r.more?'\n외 '+r.more+'건':'')):'',s:'wrap'},
      {v:'결과 보기',link:APPBASE()+(it.cp?'?'+it.cp+'=':'?no=')+it.no},e?{v:it.cp==='mk'?'이실장 목록':it.cp==='nv'?((r&&r.admn)||'업체')+' 매물관리':'수정하기',link:e.u}:'',r&&r.kl?{v:'K-apt 관리비',link:r.kl}:'']);});
  return out;
}
function tableDg(){const LB={v:'위반',w:'확인 필요',ok:'통과'};
  const out=[['순번','당근번호','거래','종류','당근 매물','결과','위반','확인','권고','주요 지적','당근 보기','당근 수정','K-apt'].map(h=>({v:h,s:'head'}))];
  DGKEYS().forEach((k,i)=>{const d=RES[k];if(d.st!=='ok'){out.push([{v:i+1,s:'num'},{v:+d.id||d.id,s:'num'},'','','',{v:'못 읽음',s:'err'},'','','',d.err||'',{v:'당근 보기',link:DG_BASE+'articles/'+d.id},'']);return;}
    const ow=dgOwnW(d);const kk=d.v?'v':ow?'w':'ok';
    out.push([{v:i+1,s:'num'},{v:+d.id||d.id,s:'num'},{v:d.deal||'',s:'num'},d.kind||'',(d.title||'')+(d.ident?' ['+d.ident+']':''),{v:LB[kk],s:kk},{v:d.v,s:'num'},{v:ow,s:'num'},{v:d.r,s:'num'},
      {v:dgLines(d).map(o=>'['+o.id+'] '+o.t).join('\n')+(d.more?'\n외 '+d.more+'건':''),s:'wrap'},{v:'당근 보기',link:DG_BASE+'articles/'+d.id},{v:'수정하기',link:dgEditUrl(d.id)},d.kl?{v:'K-apt 관리비',link:d.kl}:'']);});
  return out;}
function tableCmp(){const out=[['순번','결과','구분','광고업체 매물','당근 매물','다른 항목 · 확인할 것','광고업체 결과','당근 수정'].map(h=>({v:h,s:'head'}))];
  cmpPairs().forEach((p,i)=>{const it=p.it;const A=cmpAddrs(p);out.push([{v:i+1,s:'num'},{v:CMPLB[p.lv],s:p.lv==='ok'?'ok':p.lv},CMPN[p.k],{v:(it?PLN(it)+' '+it.no+' '+((p.r&&p.r.title)||it.name||''):'없음')+(A.b?'\n'+A.b:''),s:'wrap'},{v:p.id+' '+p.dt+(p.ident?' ['+p.ident+']':'')+(A.d?'\n'+A.d:''),s:'wrap'},{v:cmpWhat(p).join('\n'),s:'wrap'},
    it?{v:'결과 보기',link:APPBASE()+(it.cp?'?'+it.cp+'=':'?no=')+it.no}:'',{v:'수정하기',link:dgEditUrl(p.id)}]);});
  return out;}
$('#copyBtn').addEventListener('click',async()=>{
  const c=counts();const lines=['[사무소 매물 일괄 점검] '+stamp(new Date())+' · 기준 '+RULES_DATE,'※ 자동 검수 참고 결과이며 법적 적합성을 보증하지 않습니다(최종 판단은 등록관청).','',
    '1. 광고업체 매물 — 전체 '+c.all+' · 위반 있음 '+c.v+' · 확인 필요 '+c.w+' · 통과 '+c.ok+(c.err?' · 못 읽음 '+c.err:'')];
  for(const it of B.items){const r=RES[it.no];const k=cls(r);if(k!=='v'&&k!=='w')continue;const n=nums(r);lines.push(PLN(it)+' '+it.no+' '+((r&&r.title)||it.name||'')+' — '+[n.v?'위반 '+n.v:'',n.w?'확인 '+n.w:''].filter(Boolean).join(' · '));for(const o of issues(r))lines.push('  · '+o.t);}
  const dk=DGKEYS().map(k=>RES[k]).filter(d=>d.st==='ok');
  if(dk.length){lines.push('','2. 당근 매물 — '+dk.length+'건 · 위반 있음 '+dk.filter(d=>d.v).length+' · 확인 필요 '+dk.filter(d=>!d.v&&dgOwnW(d)).length);
    for(const d of dk){if(!d.v&&!dgOwnW(d))continue;lines.push('당근 '+d.id+' '+(d.title||'')+(d.ident?' ['+d.ident+']':'')+' — '+(d.v?'위반 '+d.v+' ':'')+(dgOwnW(d)?'확인 '+dgOwnW(d):''));for(const o of dgLines(d))lines.push('  · '+o.t);}}
  const pa=cmpPairs(),ps=pa.filter(p=>p.lv!=='ok');
  if(pa.length){lines.push('','3. 두 광고 비교 — '+pa.length+'건 · '+cmpSumTxt(pa));for(const p of ps){lines.push('['+CMPLB[p.lv]+' · '+CMPN[p.k]+'] '+(p.it?PLN(p.it)+' '+p.it.no+' ↔ ':'')+'당근 '+p.id);for(const t of cmpWhat(p))lines.push('  · '+t);}}
  try{await navigator.clipboard.writeText(lines.join('\n'));$('#ctlMsg').textContent='광고업체·당근·비교 결과를 복사했습니다.';}catch(e){$('#ctlMsg').textContent='복사하지 못했습니다.';}});

$('#printBtn').addEventListener('click',()=>{const ps=document.getElementById('printStamp');if(ps){const co=(typeof CO!=='undefined'&&CO&&CO.name)||'';ps.textContent=(co?co+' · ':'')+'인쇄 '+stamp(new Date())+' · 검수기 '+APP_VERSION+' · 기준 '+RULES_DATE+' — 자동 검수 참고 결과이며 최종 판단은 등록관청이 합니다.';}window.print();}); /* 인쇄·PDF 저장(2.6.136) — 크롬 인쇄 창에서 "PDF로 저장" */
$('#csvBtn').addEventListener('click',()=>{
  const d=new Date();const day=d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate());
  const sheets=[{sheet:'광고업체 매물',rows:table(),cols:[7,13,14,8,13,34,11,24,7,7,7,62,11,14,13],freeze:1,filter:true}];
  if(DGKEYS().length)sheets.push({sheet:'당근 매물',rows:tableDg(),cols:[7,11,8,13,40,11,7,7,7,62,11,11,13],freeze:1,filter:true});
  if(cmpPairs().length)sheets.push({sheet:'두 광고 비교',rows:tableCmp(),cols:[7,11,16,40,40,70,11,11],freeze:1,filter:true});
  const blob=makeXlsx({title:'매물광고 일괄 점검 '+stamp(d),sheets});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='매물광고_일괄점검_'+day+'.xlsx';document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),10000);
});
armButton($('#clrBtn'),'점검 목록 지우기','한 번 더 누르면 지웁니다',async()=>{if(RUN)return;await clearBatch();B=null;RES={};$('#run').hidden=true;$('#start').hidden=false;});

$('#listGo').addEventListener('click',async()=>{
  const sel=($('#nosCp')&&$('#nosCp').value)||'bank';const seen=new Set();const items=[];
  for(const tok of $('#nos').value.split(/[\n,，\t]+/).map(x=>x.trim()).filter(Boolean)){
    let cp=sel,no='';const nv=nvNoOf(tok),sv=svNoOf(tok),fo=fosNoOf(tok),mk=mkNoOf(tok),bk=(tok.match(/maemul_cd=(\d{6,12})/)||[])[1],da=(tok.match(/land\.daara\.co\.kr\/\S*?sell_idx=(\d{5,10})/)||[])[1];
    if(da){cp='da';no=da;}else if(nv){cp='nv';no=nv;}else if(sv){cp='sv';no=sv;}else if(fo){cp='fos';no=fo;}else if(mk){cp='mk';no=mk;}else if(bk){cp='bank';no=bk;}else{no=(tok.match(/\d{5,12}/)||[''])[0];if(/^\d{10}$/.test(no))cp='nv';}
    if(!no||seen.has(cp+no))continue;seen.add(cp+no);items.push(cp==='bank'?{no}:{no,cp});}
  if(!items.length){$('#listMsg').textContent='매물번호를 넣어 주세요.';return;}
  if(items.some(i=>i.cp==='sv')&&!svReady()){$('#listMsg').textContent='써브 매물은 확장 프로그램 '+NEED_EXT_SV+' 이상이 필요합니다.';return;}
  if(items.some(i=>i.cp==='nv')&&!nvReady()){$('#listMsg').textContent='네이버 매물은 확장 프로그램 '+NEED_EXT_NV+' 이상이 필요합니다.';return;}
  if(items.some(i=>i.cp==='da')&&typeof daReady==='function'&&!daReady()){$('#listMsg').textContent='산업부동산 매물은 확장 프로그램 2.5.1 이상이 필요합니다.';return;}
  if(items.some(i=>i.cp==='fos'||i.cp==='mk')&&!cpReady()){$('#listMsg').textContent='부동산포스·이실장 매물은 확장 프로그램 '+NEED_EXT_CP+' 이상이 필요합니다.';return;}
  try{await startBatchList($('#pin').value.trim(),items);$('#pin').value='';await load();}
  catch(e){const m=e&&e.message;$('#listMsg').textContent=m==='PIN'?'대표 비밀번호가 맞지 않습니다.':m==='NOLOCK'?'먼저 확장 프로그램 설정에서 대표 비밀번호를 정하세요.':m==='UNKNOWN'?'확장 프로그램을 2.1 이상으로 다시 설치하세요.':'시작하지 못했습니다.';}
});

async function load(){
  B=await batchOf(await getBatch());
  /* 관리자 목록의 매물상세(동·층·호) — 한 건 검수에서도 당근 주소와 맞춰 보도록 이 PC에 보관 */
  try{if(B&&B.items){const m=LS.get('bankDetail',{})||{};for(const it of B.items)if(it.detail)m[it.no]=String(it.detail).slice(0,80);LS.set('bankDetail',m);}}catch(e){}
  if(!B||!Array.isArray(B.items)||!B.items.length){B=null;$('#start').hidden=false;$('#run').hidden=true;return;}
  RES=(B.results&&typeof B.results==='object')?B.results:{};
  {const n0=B.items.length;const OM=LS.get('nvOther',{})||{};B.items=B.items.filter(it=>!(RES[it.no]&&RES[it.no].st==='other')&&!(it.cp==='nv'&&OM[it.no]&&nvFromList(it.no)));if(B.items.length<n0)OTHERN=Math.max(OTHERN,n0-B.items.length);} /* 다른 사무소 매물(네이버 목록에 섞여 온 것)은 표·건수에서 뺌 */
  if(B.at)IDBC.set('bi:'+B.at,{at:Date.now(),items:B.items}).catch(()=>{});
  $('#start').hidden=true;$('#run').hidden=false;
  const c=counts();
  status(c.done?(c.done===c.all?'지난 점검 결과입니다. 다시 점검하려면 "처음부터 다시"를 누르세요.':c.done+'/'+c.all+'건까지 점검했습니다. "이어서 점검"을 누르세요.'):'서비스중인 매물 '+c.all+'건을 점검합니다. "점검 시작"을 누르세요.');
  draw();
}
/* 매일 자동 점검(확장 프로그램 2.5.0) — 확장 프로그램이 정한 시각에 이 화면을 작은 창으로 열면(?auto=1)
   대표 비밀번호 없이 네이버 중개사무소 매물 전체(+당근)를 점검하고, 끝나면 결과를 확장 프로그램에 알림(아이콘 숫자·알림) */
const AUTO=new URLSearchParams(location.search).get('auto')==='1';
async function autoDone(o){try{await autoNotify(o);}catch(e){}try{await ext('autoDone',o,10000);}catch(e){}}
/* 결과 알림(2.6.74): 사무소가 "결과 알림"에서 메일·카카오톡을 골랐으면 저장소가 보냄 — 받지 않음이면 저장소가 바로 끝냄 */
async function autoNotify(o){
  if(typeof notifySend!=='function')return;const code=(typeof licCode==='function')?licCode(CO):'';if(!code)return;
  const d=new Date(),p2=n=>String(n).padStart(2,'0'),when=(d.getMonth()+1)+'.'+d.getDate()+' '+p2(d.getHours())+':'+p2(d.getMinutes());
  let title,lines=[];
  if(o&&o.err&&o.err!=='STOP')title='자동 점검 멈춤 '+when+' — '+String(o.msg||o.err).slice(0,80);
  else{
    title='자동 점검 끝 '+when+' · 위반 '+(+o.v||0)+'건'+(o.newV?'(새로 '+o.newV+'건)':'')+' · 확인 '+(+o.w||0)+'건 · 매물 '+(+o.n||0)+'건'+(o&&o.err==='STOP'?' · 중간에 멈춤':'')+((ni=>ni&&ni.total>ni.got?' (네이버 화면 '+ni.total+'개 중 '+ni.got+'개만 읽힘)':'')(LS.get('nvListInfo',null)));
    const isNew=x=>x.pv==null||x.v>x.pv;
    const vs=B.items.map(it=>[it,RES[it.no]]).filter(([it,x])=>x&&x.st==='ok'&&x.v>0).sort((a,b)=>(isNew(b[1])?1:0)-(isNew(a[1])?1:0));
    lines=vs.slice(0,40).map(([it,x])=>{const tp=(x.top||[]).find(t=>t.lv==='v')||(x.top||[])[0]||{};
      return {t:(isNew(x)?'[새] ':'')+it.no+' '+String(x.title||'').slice(0,28)+' — '+String(tp.t||('위반 '+x.v+'건')).slice(0,70),u:/^\d{8,12}$/.test(String(it.no))?'https://fin.land.naver.com/articles/'+it.no:''};});
  }
  const r=await notifySend(code,title,lines);
  try{LS.set('notifyLast',{at:Date.now(),ok:!!(r&&r.ok),off:!!(r&&r.off),err:String((r&&r.err)||'')});}catch(e){}
}
async function autoRun(){
  try{await ext('autoStart',{},10000);}catch(e){status('자동 점검으로 열린 화면이 아닙니다.',true);return;}
  document.title='자동 점검 중 · 매물광고 검수';
  const BUSYMSG={err:'BUSY',msg:'일괄 점검을 하고 있어 자동 점검은 건너뛰었습니다. 하던 점검은 그대로 이어집니다.'};
  if(runOther())return autoDone(BUSYMSG);
  const id=LS.get('nvRealtor','')||String((CO&&CO.naver)||'');
  if(!id)return autoDone({err:'NONV',msg:'네이버 중개사무소 매물 목록 주소가 아직 없어 자동 점검을 못 했습니다. 검수 화면에서 우리 사무소 네이버 매물을 번호로 한 번 검수하면 저절로 채워집니다.'});
  if(!nvReady())return autoDone({err:'OLDEXT',msg:'확장 프로그램을 업데이트해야 자동 점검을 할 수 있습니다.'});
  status('자동 점검: 네이버 중개사무소 매물 목록을 읽는 중…');
  let r;try{r=await nvOfficeExt(id);}catch(e){const m=(e&&e.message)||'ERR';return autoDone({err:m,msg:m==='BLOCKED'?'네이버가 잠시 자동 접근을 막아 멈췄습니다. 나중에 일괄 점검 화면에서 다시 해 주세요.':'네이버 매물 목록을 읽지 못했습니다('+m+').'});}
  const sk=nvOtherSkip((r.ids||[]).filter(x=>/^\d{8,12}$/.test(x)));const ids=sk.keep;OTHERN=sk.skip;LS.set('nvListSet',ids.join(','));LS.set('nvListInfo',{total:+r.total||0,got:(r.ids||[]).length,at:Date.now()});
  if(!ids.length)return autoDone({err:'EMPTY',msg:'네이버 중개사무소 매물을 찾지 못했습니다.'});
  if(runOther())return autoDone(BUSYMSG);
  try{await ext('startBatchList',{auto:true,items:ids.map(no=>({no,cp:'nv'}))},20000);}catch(e){return autoDone({err:'START',msg:'점검을 시작하지 못했습니다.'});}
  await load();await runAll(false);
  const c=counts();const nv=B.items.filter(it=>{const x=RES[it.no];return x&&x.st==='ok'&&x.v&&(x.pv==null||x.v>x.pv);}).length;
  const full=c.done===c.all;
  await autoDone({n:c.all,v:c.v,w:c.w,newV:nv,err:full?'':'STOP',msg:full?'':'자동 점검이 '+c.done+'/'+c.all+'건에서 멈췄습니다. 일괄 점검 화면에서 "이어서 점검"을 누르세요.'});
  status('자동 점검 끝 — 이 창은 곧 닫힙니다. 결과는 일괄 점검 화면에 남아 있습니다.');
}
{const dt=document.querySelector('#dgTip a');if(dt)dt.addEventListener('click',e=>{e.preventDefault();openOptions();});}
{const ao=document.getElementById('autoOpt');if(ao)ao.addEventListener('click',e=>{e.preventDefault();if(typeof openOptionsAt==='function')openOptionsAt('auto');});}
window.addEventListener('beforeunload',e=>{if(RUN){e.preventDefault();e.returnValue='';}});

(async()=>{
  if(await checkUpdate())return;
  const hasExt=await waitExt(1500);
  $('#appVer').textContent='검수기 '+APP_VERSION+' · 기준 '+RULES_DATE+(hasExt?' · 확장 프로그램 '+(EXT.version||'연결됨'):' · 확장 프로그램 없음');
  if(!hasExt||verLt(EXT.version,NEED_EXT)){$('#noext').hidden=false;return;}
  const cfg=await loadConfig();CO=cfg.company;BYME=cfg.me||'';boxVis();if(typeof reportUI==='function')REPFILL=reportUI(()=>String((CO&&CO.name)||''));
  if(await licBatchGate(CO)){$('#start').hidden=true;$('#run').hidden=true;if(AUTO)autoDone({err:'LIC',msg:'사용 코드에서 일괄 점검이 꺼져 있어 자동 점검을 하지 않았습니다.'});return;}
  if(!(CO&&String(CO.name||'').trim()))$('#noco').hidden=false;
  try{await load();}catch(e){$('#noext').hidden=false;}
  if(AUTO)autoRun();
})();
}
