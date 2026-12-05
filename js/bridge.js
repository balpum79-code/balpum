/* 확장 프로그램(부동산뱅크 읽기 담당)과 이 웹 화면을 잇는 연결부.
   확장 프로그램이 없으면 붙여넣기 검수만 되고, 기록·설정은 이 브라우저에만 저장됩니다. */
const APP_VERSION='2.1.0';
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
function openOptions(){if(EXT.ready)ext('openOptions').catch(()=>{});}
/* 두 번 눌러야 실행되는 버튼 */
function armButton(btn,label,armedLabel,fn){let t=null;btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(btn.dataset.armed){clearTimeout(t);delete btn.dataset.armed;btn.textContent=label;fn();return;}btn.dataset.armed='1';btn.textContent=armedLabel;t=setTimeout(()=>{delete btn.dataset.armed;btn.textContent=label;},3000);});}
