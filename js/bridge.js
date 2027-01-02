/* 확장 프로그램(부동산뱅크 읽기 담당)과 이 웹 화면을 잇는 연결부.
   확장 프로그램이 없으면 붙여넣기 검수만 되고, 기록·설정은 이 브라우저에만 저장됩니다. */
const APP_VERSION='2.6.172';
const NEED_EXT='2.1.0';
const verLt=(a,b)=>{const x=String(a||'0').split('.').map(Number),y=String(b).split('.').map(Number);for(let i=0;i<3;i++){if((x[i]||0)!==(y[i]||0))return (x[i]||0)<(y[i]||0);}return false;};
const EXT={ready:false,version:null,hellos:[]};
const _pend={};let _seq=0;
/* 확장 프로그램이 2개 깔린 PC(스토어판 + 압축 풀어 올린 것 등): 둘 다 대답해 먼저 온 쪽을 쓰게 됨 → "이 화면 검수"는 화면을 읽은 쪽만 그 화면을 갖고 있어
   다른 쪽이 먼저 "없음"이라 하면 "읽어 온 화면이 없습니다"가 뜸(2026.12.14 대표 PC: 2.4.2 + 2.5.0). 화면·보관 글은 "없음" 대답이면 다른 쪽 대답을 잠깐 더 기다림 */
const EXT_WAITNULL=/^(getPage|getStash)$/;
window.addEventListener('message',e=>{
  if(e.source!==window||!e.data||e.data.src!=='balpum-ext')return;
  const d=e.data;
  if(d.type==='hello'){EXT.ready=true;EXT.hellos.push(d.version||'?');if(!EXT.version||verLt(EXT.version,d.version))EXT.version=d.version||EXT.version;document.dispatchEvent(new Event('ext-ready'));return;}
  const p=_pend[d.id];if(!p)return;
  if(d.ok&&d.data==null&&EXT_WAITNULL.test(p.type)&&!p.nullT){p.nullT=setTimeout(()=>{if(_pend[d.id]){delete _pend[d.id];p.res(null);}},1500);return;}
  if(d.ok&&d.data==null&&p.nullT)return;
  delete _pend[d.id];if(p.nullT)clearTimeout(p.nullT);
  if(d.ok)p.res(d.data);else p.rej(new Error(d.error||'EXT'));
});
/* 이 PC에 검수기 확장 프로그램이 몇 개 대답하는지(ping 한 번에 hello 수) */
function extCount(ms){return new Promise(r=>{const vs=[];const h=e=>{if(e.source===window&&e.data&&e.data.src==='balpum-ext'&&e.data.type==='hello')vs.push(e.data.version||'?');};window.addEventListener('message',h);window.postMessage({src:'balpum-app',type:'ping'},location.origin);setTimeout(()=>{window.removeEventListener('message',h);r(vs);},ms||1200);});}
/* 인증키가 검수에서 실제로 작동하면 기록(키 자체가 아니라 해시 앞 16자) — 설정 화면에서 접어 보여 줌(2.6.138) */
const KEY_MARKED={};
async function keyMark(k,key){try{if(!key||KEY_MARKED[k+key])return;KEY_MARKED[k+key]=1;const h=typeof keyHash==='function'?await keyHash(key):await (async()=>{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('balpum-key|'+String(key).trim()));return [...new Uint8Array(b)].slice(0,8).map(x=>x.toString(16).padStart(2,'0')).join('');})();if(!h)return;const m=LS.get('keyOk',{})||{};m[k]={h,at:Date.now()};LS.set('keyOk',m);if(typeof EXT!=='undefined'&&EXT.ready)ext('keyOk',{k,h},4000).catch(()=>{});}catch(e){}}
function ext(type,payload,timeout){
  return new Promise((res,rej)=>{const id=++_seq;_pend[id]={res,rej,type};
    window.postMessage({src:'balpum-app',id,type,payload:payload||{}},location.origin);
    setTimeout(()=>{if(_pend[id]){delete _pend[id];rej(new Error('TIMEOUT'));}},timeout||25000);});
}
function waitExt(ms){
  return new Promise(r=>{if(EXT.ready)return r(true);const t=setTimeout(()=>r(false),ms||1500);
    document.addEventListener('ext-ready',()=>{clearTimeout(t);r(true);},{once:true});
    window.postMessage({src:'balpum-app',type:'ping'},location.origin);});
}
/* 저장소: 확장 프로그램이 있으면 그쪽(PC에 저장), 없으면 이 브라우저 */
/* 이 PC 저장(localStorage, 사이트당 약 5MB). 건축물대장 임시 보관(bldD2:…)이 대단지 전유부 600줄씩 쌓여 가득 차면
   검수 기록·월별 보고서·매물상세가 조용히 저장되지 않던 문제(2026.12.15 대표 PC 4.9MB) → 가득 차면 오래된 대장 임시 보관부터 지우고 다시 저장 */
function lsEvict(all){const ks=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^balpum\.bldD2?:/.test(k))ks.push(k);}
  let n=0;const now=Date.now();const meta=ks.map(k=>{let at=0;if(/^balpum\.bldD:/.test(k))at=-1;else{try{const v=localStorage.getItem(k)||'';const m=v.match(/"at":(\d{10,})/);at=m?+m[1]:0;}catch(e){}}return {k,at};});
  for(const o of meta)if(all||o.at<0||now-o.at>864e5){try{localStorage.removeItem(o.k);n++;}catch(e){}}
  if(!n){meta.sort((a,b)=>a.at-b.at);for(const o of meta.slice(0,Math.max(1,Math.ceil(meta.length/2)))){try{localStorage.removeItem(o.k);n++;}catch(e){}}}
  return n;}
const LS={get:(k,d)=>{try{const v=localStorage.getItem('balpum.'+k);return v?JSON.parse(v):d;}catch(e){return d;}},set:(k,v)=>{const s=JSON.stringify(v);
  for(let i=0;i<3;i++){try{localStorage.setItem('balpum.'+k,s);return true;}catch(e){if(/^bldD2?:/.test(k)&&i>0)return false;if(!lsEvict(i>0))return false;}}return false;}};
try{lsEvict(false);}catch(e){} /* 시작할 때 하루 지난 대장 임시 보관·예전 형식(bldD:) 정리 */
/* 큰 임시 보관(건축물대장 자료)은 IndexedDB에 둠 — localStorage(사이트당 약 5MB, 크롬이 정한 크기)를 채우지 않게 (2.6.55).
   IndexedDB는 디스크 여유 공간에 비례해 훨씬 큼. 디스크가 부족하면 크롬이 지울 수 있으나 임시 보관이라 다시 조회하면 됨.
   열 수 없으면(사생활 보호 창 등) null → 예전처럼 localStorage 사용 */
const IDBC=(()=>{let dbp=null;
  const open=()=>dbp||(dbp=new Promise(res=>{try{if(typeof indexedDB==='undefined')return res(null);const r=indexedDB.open('balpum',1);r.onupgradeneeded=()=>{try{r.result.createObjectStore('cache');}catch(e){}};r.onsuccess=()=>res(r.result);r.onerror=()=>res(null);r.onblocked=()=>res(null);}catch(e){res(null);}}));
  const tx=async(mode,fn)=>{const db=await open();if(!db)return {ok:false};return await new Promise(res=>{try{const t=db.transaction('cache',mode);const rq=fn(t.objectStore('cache'));t.oncomplete=()=>res({ok:true,v:rq&&rq.result});t.onerror=t.onabort=()=>res({ok:false});}catch(e){res({ok:false});}});};
  return {ok:async()=>!!(await open()),
    get:async k=>{const r=await tx('readonly',st=>st.get(k));return r.ok?r.v:undefined;},
    set:async(k,v)=>(await tx('readwrite',st=>st.put(v,k))).ok,
    del:async k=>(await tx('readwrite',st=>st.delete(k))).ok,
    sweep:async maxAge=>{const db=await open();if(!db)return 0;let n=0;await new Promise(res=>{try{const t=db.transaction('cache','readwrite');const c=t.objectStore('cache').openCursor();c.onsuccess=()=>{const cur=c.result;if(!cur)return;const v=cur.value;if(!v||!v.at||Date.now()-v.at>maxAge){try{cur.delete();n++;}catch(e){}}cur.continue();};t.oncomplete=t.onerror=t.onabort=()=>res();}catch(e){res();}});return n;}};})();
setTimeout(async()=>{try{if(await IDBC.ok()){await IDBC.sweep(7*864e5);lsEvict(true);}}catch(e){}},1500); /* 7일 지난 자료 정리(대장은 7일 다시 씀, 2.6.165) + IndexedDB가 되면 localStorage에 남은 대장 임시 보관은 모두 비움 */
const EMPTY_COMPANY={name:'',addr:'',regno:'',ceo:'',phones:'',agents:'',assistants:''};
async function loadConfig(){if(EXT.ready){try{return await ext('getConfig');}catch(e){}}return {company:Object.assign({},EMPTY_COMPANY,LS.get('company',{})),me:LS.get('me','')};}
async function loadHistory(){if(EXT.ready){try{return await ext('getHistory');}catch(e){}}return LS.get('history',[]);}
async function saveHistory(item){if(EXT.ready){try{return await ext('saveHistory',{item});}catch(e){}}let h=LS.get('history',[]).filter(x=>x.no!==item.no);h.unshift(item);LS.set('history',h.slice(0,30));}
async function deleteHistory(no){if(EXT.ready){try{return await ext('deleteHistory',{no});}catch(e){}}LS.set('history',LS.get('history',[]).filter(x=>x.no!==no));}
async function clearHistory(){if(EXT.ready){try{return await ext('clearHistory');}catch(e){}}LS.set('history',[]);}
async function bankFetch(no){if(!EXT.ready)throw new Error('NOEXT');return await ext('fetchBank',{no});}
/* 일괄 점검: 점검을 시작한 관리자 목록 탭에서 그 매물의 수정 화면 값을 읽어 옴(확장 2.6.0, 읽기만) — 없거나 옛 버전이면 null */
async function readAgencyEdit(no,gbn){if(!EXT.ready||verLt(EXT.version,'2.6.0')||!/^[A-Z]{2}$/.test(gbn||''))return null;try{return await ext('readAgencyEdit',{no:String(no),gbn});}catch(e){return null;}}
async function getStash(no){if(!EXT.ready)return null;try{return await ext('getStash',{no});}catch(e){return null;}}
/* 대표 일괄 점검 (확장 프로그램 2.1.0 이상) */
async function getLockState(){if(!EXT.ready)return null;try{return await ext('getLockState');}catch(e){return null;}}
async function getBatch(){if(!EXT.ready)throw new Error('NOEXT');return await ext('getBatch');}
async function saveBatch(results){if(!EXT.ready)return;try{await ext('saveBatch',{results});}catch(e){}}
async function clearBatch(){if(!EXT.ready)return;try{await ext('clearBatch');}catch(e){}}
async function startBatchList(pin,items){if(!EXT.ready)throw new Error('NOEXT');return await ext('startBatchList',{pin,items});}
/* 부동산뱅크 중개회원 관리자의 매물 수정 화면 (관리자 목록의 "수정" 버튼과 같은 주소) */
const AGENCY_BASE='https://agency.neonet.co.kr/novo-agency/view/offerings/';
function gbnFrom(url){return (String(url||'').match(/[?&]offerings_gbn=([A-Z]{2})(?![A-Za-z])/)||[])[1]||'';}
function agencyEditUrl(no,gbn){no=String(no||'').replace(/\D/g,'');if(!no||!/^[A-Z]{2}$/.test(gbn||''))return AGENCY_BASE+'NaverOfferingsList.neo';return AGENCY_BASE+'OfferingsRegister.neo?offerings_cd='+no+'&offerings_gbn='+gbn+'&page=1&call_gbn=naver_list&write_gbn=MOD';}
function openEditWin(u,name){try{const w=window.open('about:blank',name||'bp_edit','width=1280,height=920,left=40,top=30,scrollbars=yes,resizable=yes');if(!w)return false;w.opener=null;w.location.href=u;w.focus();return true;}catch(e){return false;}}
function armEditLink(a){if(a.dataset.armed)return;a.dataset.armed='1';a.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.button)return;if(openEditWin(a.href,a.dataset.win))e.preventDefault();});}
/* 새 버전이 올라갔는데 브라우저가 옛 화면을 쓰고 있으면 한 번 새로 불러온다 */
async function checkUpdate(){try{const j=await fetch('version.json',{cache:'no-store'}).then(r=>r.json());
  if(j&&j.app&&j.app!==APP_VERSION){const k='balpum.reload.'+j.app;let done=false;try{done=!!sessionStorage.getItem(k);sessionStorage.setItem(k,'1');}catch(e){done=true;}
    if(!done){const u=new URL(location.href);u.searchParams.set('_v',j.app);location.replace(u.toString());return true;}}}catch(e){}return false;}
/* 당근부동산 (확장 프로그램 2.2 이상) */
const NEED_EXT_DG='2.2.0';
const NEED_EXT_PAGE='2.3.0'; /* 이 화면 검수 */
const STORE_URL='https://chromewebstore.google.com/detail/jbiipdihilieaelakcihjjgohaincbko'; /* 크롬 웹 스토어 주소 — 넣으면 설치 안내에 스토어 설치가 먼저 보임 */
const LATEST_EXT='2.6.3'; /* 배포 중인 확장 프로그램 최신 버전 — 이보다 낮으면 다시 설치 안내 */
const dgReady=()=>EXT.ready&&!verLt(EXT.version,NEED_EXT_DG);
async function dgRaw(force){if(!dgReady())throw new Error('OLDEXT');return await ext('dgIndex',{force:!!force},150000);}
/* 당근 목록이 덜 읽혔을 때(2.6.171): 목록을 읽는 창이 다른 창에 완전히 가려지면 크롬이 그 창을 그리지 않아 처음 10여 건에서 멈춤
   (2027.1.2 대표 PC: 판매중 136건인데 11건만 읽고 "당근 매물 없음"). 다 읽었던 목록(건수·내용)을 이 PC에 두고, 이번 건수가 턱없이 적으면
   한 번 더 읽고, 그래도 적으면 지난번 목록(7일 안)을 더해서 찾음. 확장 2.6.3부터는 full·total로 다 읽었는지 알려 줌 */
const DGPUB=/^(판매중|예약중|광고중)/;
function dgShort(r,ref){if(!r||r.src!=='ceo'||r.full===true)return false;if(r.full===false)return true;
  const n=(r.items||[]).length,m=ref&&(!ref.biz||!r.biz||ref.biz===r.biz)?+ref.n||0:0;return n<m*0.5||(n<=20&&n<m*0.8);}
async function dgIndex(force){
  let r=await dgRaw(force);const ref=LS.get('dgFullN',null);
  if(!force&&dgShort(r,ref)){try{const r2=await dgRaw(true);if((r2.items||[]).length>=(r.items||[]).length)r=r2;}catch(e){}}
  const n=(r.items||[]).length;
  if(!dgShort(r,ref)){if(r.src==='ceo'&&n&&!(ref&&ref.at===r.at)){LS.set('dgFullN',{n,biz:r.biz||'',at:r.at});try{await IDBC.set('dgFull',{at:r.at,biz:r.biz||'',items:r.items});}catch(e){}}return r;}
  const f=await dgFullList(r.biz);const have=new Set((r.items||[]).map(i=>String(i.id)));
  return Object.assign({},r,{items:(r.items||[]).concat(f?f.items.filter(i=>!have.has(String(i.id))).map(i=>Object.assign({},i,{old:1})):[]),part:{got:n,of:+r.total||(ref&&+ref.n)||0,at:f?f.at:0}});}
async function dgFullList(biz){try{const f=await IDBC.get('dgFull');return f&&Array.isArray(f.items)&&(!biz||!f.biz||f.biz===biz)?f:null;}catch(e){return null;}}
/* 확장 2.6.2까지는 다 읽었는지 알 수 없음 → 20건 이하로 읽혔으면 덜 읽혔을 수 있다고 안내 */
const dgFew=r=>!!r&&r.src==='ceo'&&r.full===undefined&&!r.part&&(r.items||[]).length<=20;
const DGFEW='당근에 올린 매물이 이보다 많으면 목록이 덜 읽힌 것입니다. "당근 목록 다시 불러오기"를 누른 뒤, 잠깐 열리는 "매물광고 검수 중입니다" 창이 다른 창에 가려지지 않게 두세요.';
function dgPartTxt(p){const d=p.at?new Date(p.at):null;return '이번에 당근 목록이 '+(p.of?p.of+'건 중 ':'')+p.got+'건만 읽혀'+(d?' '+(d.getMonth()+1)+'월 '+d.getDate()+'일에 읽은 목록까지 더해 찾았습니다':' 못 본 매물이 있을 수 있습니다');}
async function dgFetch(id){if(!dgReady())throw new Error('OLDEXT');return await ext('dgArticle',{id},30000);}
/* 부동산써브 (확장 프로그램 2.3.6 이상) */
const NEED_EXT_SV='2.3.6';
const svReady=()=>EXT.ready&&!verLt(EXT.version,NEED_EXT_SV);
async function svFetchExt(no,m){if(!svReady())throw new Error('OLDEXT');return await ext('svFetch',{no,m:m||''},120000);}
async function svOfficeExt(id,start,n){if(!svReady())throw new Error('OLDEXT');return await ext('svOffice',{id,start,n},240000);}
/* 부동산포스·이실장(매경) 공개 매물 화면 (확장 프로그램 2.3.7 이상 — 업체마다 3초 간격) */
const NEED_EXT_CP='2.3.7';
const cpReady=()=>EXT.ready&&!verLt(EXT.version,NEED_EXT_CP);
async function cpFetch(url){if(!cpReady())throw new Error('OLDEXT');return await ext('fetchPage',{url},45000);}
/* 네이버부동산 매물 화면 (확장 프로그램 2.3.9 이상) */
const NEED_EXT_NV='2.3.9';
const nvReady=()=>EXT.ready&&!verLt(EXT.version,NEED_EXT_NV);
async function nvFetchExt(no){if(!nvReady())throw new Error('OLDEXT');return await ext('nvFetch',{no},120000);}
async function nvOfficeExt(id){if(!nvReady())throw new Error('OLDEXT');return await ext('nvOffice',{id},280000);}
/* 직방·다방·피터팬·네이버 블로그 읽기, 매일 자동 점검 (확장 프로그램 2.5.0 이상) */
const NEED_EXT_READ='2.5.0';
const readReady=()=>EXT.ready&&!verLt(EXT.version,NEED_EXT_READ);
const NEED_EXT_DA='2.5.1'; /* 산업부동산 매물 읽기·사무소 매물 목록 */
const daReady=()=>EXT.ready&&!verLt(EXT.version,NEED_EXT_DA);
async function readUrlExt(url){if(!readReady())throw new Error('OLDEXT');return await ext('readUrl',{url},90000);}
function openOptionsAt(hash){if(EXT.ready)ext('openOptionsAt',{hash}).catch(()=>{});}
function openOptions(){if(EXT.ready)ext('openOptions').catch(()=>{});}
/* 두 번 눌러야 실행되는 버튼 */
function armButton(btn,label,armedLabel,fn){let t=null;btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(btn.dataset.armed){clearTimeout(t);delete btn.dataset.armed;btn.textContent=label;fn();return;}btn.dataset.armed='1';btn.textContent=armedLabel;t=setTimeout(()=>{delete btn.dataset.armed;btn.textContent=label;},3000);});}
