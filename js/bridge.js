/* 확장 프로그램(부동산뱅크 읽기 담당)과 이 웹 화면을 잇는 연결부.
   확장 프로그램이 없으면 붙여넣기 검수만 되고, 기록·설정은 이 브라우저에만 저장됩니다. */
const APP_VERSION='2.6.35';
const NEED_EXT='2.1.0';
const verLt=(a,b)=>{const x=String(a||'0').split('.').map(Number),y=String(b).split('.').map(Number);for(let i=0;i<3;i++){if((x[i]||0)!==(y[i]||0))return (x[i]||0)<(y[i]||0);}return false;};
const EXT={ready:false,version:null};
const _pend={};let _seq=0;
window.addEventListener('message',e=>{
  if(e.source!==window||!e.data||e.data.src!=='balpum-ext')return;
  const d=e.data;
  if(d.type==='hello'){EXT.ready=true;EXT.version=d.version||null;document.dispatchEvent(new Event('ext-ready'));return;}
  const p=_pend[d.id];if(!p)return;delete _pend[d.id];
  if(d.ok)p.res(d.data);else p.rej(new Error(d.error||'EXT'));
});
function ext(type,payload,timeout){
  return new Promise((res,rej)=>{const id=++_seq;_pend[id]={res,rej};
    window.postMessage({src:'balpum-app',id,type,payload:payload||{}},location.origin);
    setTimeout(()=>{if(_pend[id]){delete _pend[id];rej(new Error('TIMEOUT'));}},timeout||25000);});
}
function waitExt(ms){
  return new Promise(r=>{if(EXT.ready)return r(true);const t=setTimeout(()=>r(false),ms||1500);
    document.addEventListener('ext-ready',()=>{clearTimeout(t);r(true);},{once:true});
    window.postMessage({src:'balpum-app',type:'ping'},location.origin);});
}
/* 저장소: 확장 프로그램이 있으면 그쪽(PC에 저장), 없으면 이 브라우저 */
const LS={get:(k,d)=>{try{const v=localStorage.getItem('balpum.'+k);return v?JSON.parse(v):d;}catch(e){return d;}},set:(k,v)=>{try{localStorage.setItem('balpum.'+k,JSON.stringify(v));}catch(e){}}};
const EMPTY_COMPANY={name:'',addr:'',regno:'',ceo:'',phones:'',agents:'',assistants:''};
async function loadConfig(){if(EXT.ready){try{return await ext('getConfig');}catch(e){}}return {company:Object.assign({},EMPTY_COMPANY,LS.get('company',{})),me:LS.get('me','')};}
async function loadHistory(){if(EXT.ready){try{return await ext('getHistory');}catch(e){}}return LS.get('history',[]);}
async function saveHistory(item){if(EXT.ready){try{return await ext('saveHistory',{item});}catch(e){}}let h=LS.get('history',[]).filter(x=>x.no!==item.no);h.unshift(item);LS.set('history',h.slice(0,30));}
async function deleteHistory(no){if(EXT.ready){try{return await ext('deleteHistory',{no});}catch(e){}}LS.set('history',LS.get('history',[]).filter(x=>x.no!==no));}
async function clearHistory(){if(EXT.ready){try{return await ext('clearHistory');}catch(e){}}LS.set('history',[]);}
async function bankFetch(no){if(!EXT.ready)throw new Error('NOEXT');return await ext('fetchBank',{no});}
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
const LATEST_EXT='2.5.0'; /* 배포 중인 확장 프로그램 최신 버전 — 이보다 낮으면 다시 설치 안내 */
const dgReady=()=>EXT.ready&&!verLt(EXT.version,NEED_EXT_DG);
async function dgIndex(force){if(!dgReady())throw new Error('OLDEXT');return await ext('dgIndex',{force:!!force},150000);}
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
async function readUrlExt(url){if(!readReady())throw new Error('OLDEXT');return await ext('readUrl',{url},90000);}
function openOptionsAt(hash){if(EXT.ready)ext('openOptionsAt',{hash}).catch(()=>{});}
function openOptions(){if(EXT.ready)ext('openOptions').catch(()=>{});}
/* 두 번 눌러야 실행되는 버튼 */
function armButton(btn,label,armedLabel,fn){let t=null;btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(btn.dataset.armed){clearTimeout(t);delete btn.dataset.armed;btn.textContent=label;fn();return;}btn.dataset.armed='1';btn.textContent=armedLabel;t=setTimeout(()=>{delete btn.dataset.armed;btn.textContent=label;},3000);});}
