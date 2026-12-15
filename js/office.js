/* 사무소 설정 자동 반영 (2.6.59) — 설정 코드 없이 대표가 한 번 저장하면 그 사무소 모든 PC에 반영
   - 대표가 "사무소 설정"(office.html)에서 저장 → 저장소(대표님 구글 시트의 Apps Script 웹 앱, OFFICE_URL)에 그 사무소 사용 코드로 잠가 보관
   - 같은 사용 코드를 쓰는 PC는 검수 화면을 열 때(license.js licCheck) 받아서 회사 기준값(CO)에 합침. 받은 값은 이 PC에도 보관(인터넷이 잠깐 안 돼도 씀)
   - 저장소에는 잠긴 값과 쓰기 확인값의 해시만 들어감. 사무소 id = SHA-256("balpum-office|"+사용 코드) — 코드 자체는 보내지 않음
   - 쓰기는 사무소 설정 비밀번호(처음 저장할 때 정함). 확인값 = SHA-256("balpum-boss|"+코드+"|"+비밀번호)
   - OFFICE_URL이 비어 있으면 이 기능은 꺼져 있고 예전처럼 확장 프로그램 설정(설정 코드)을 씀 */
let OFFICE_URL='https://script.google.com/macros/s/AKfycbzWVxJ4t6VaJ52TF-FqVL4Q87ppcAy-Wi6ACvr_3yKR8K9c05Y2rBEygs_0alETUmcJfA/exec'; /* 대표님 구글 시트 "검수기 사무소 설정"의 Apps Script 웹 앱(2026.12.15 배포, 실행 나·액세스 모든 사용자) */
function officeSetUrl(u){OFFICE_URL=String(u||'');} /* 시험용 */
const OFFICE_FIELDS=['name','ceo','regno','phones','addr','agents','assistants','cps','daangn','serve','fos','daara','naver','bldKey','vwKey'];
const OF_LS='balpum.office';
const ofNorm=c=>String(c||'').trim().toUpperCase().replace(/\s+/g,'');
async function ofHex(s){const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('');}
const ofB64e=u8=>{let s='';for(let i=0;i<u8.length;i++)s+=String.fromCharCode(u8[i]);return btoa(s);};
const ofB64d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function officeOn(){return !!OFFICE_URL;}
async function officeId(code){return ofHex('balpum-office|'+ofNorm(code));}
async function officeAuth(code,pin){return ofHex('balpum-boss|'+ofNorm(code)+'|'+String(pin||''));}
async function officeKey(code){const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(ofNorm(code)),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:new TextEncoder().encode('balpum-office-key|'),iterations:100000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
async function officeSeal(code,obj){const k=await officeKey(code);const iv=crypto.getRandomValues(new Uint8Array(12));const c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(JSON.stringify(obj))));return ofB64e(iv)+'.'+ofB64e(c);}
async function officeOpen(code,blob){try{const [iv,c]=String(blob||'').split('.');if(!iv||!c)return null;const k=await officeKey(code);return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:ofB64d(iv)},k,ofB64d(c))));}catch(e){return null;}}
function officePick(o){const d={};for(const k of OFFICE_FIELDS)if(o&&typeof o[k]==='string')d[k]=o[k];return d;}
function officeCache(){try{return JSON.parse(localStorage.getItem(OF_LS)||'null');}catch(e){return null;}}
function officeCachePut(v){try{if(v)localStorage.setItem(OF_LS,JSON.stringify(v));else localStorage.removeItem(OF_LS);}catch(e){}}
/* 저장소에서 읽기 → {data,ver,at} | {none} | {err} | {off} */
async function officeGet(code,ms){
  if(!OFFICE_URL)return {off:true};if(!ofNorm(code))return {err:'NOCODE'};
  const id=await officeId(code);const ctl=typeof AbortController!=='undefined'?new AbortController():null;const t=setTimeout(()=>{try{ctl&&ctl.abort();}catch(e){}},ms||8000);
  try{const r=await fetch(OFFICE_URL+'?op=get&id='+id+'&t='+Date.now(),{cache:'no-store',signal:ctl?ctl.signal:undefined});const j=await r.json();
    if(!j||!j.ok)return {err:(j&&j.err)||'ERR'};if(j.none)return {none:true,id};
    const d=await officeOpen(code,j.blob);if(!d)return {err:'OPEN'};return {data:officePick(d),ver:+j.ver||1,at:j.at||'',id};}
  catch(e){return {err:e&&e.name==='AbortError'?'TIMEOUT':'NET'};}
  finally{clearTimeout(t);}
}
/* 저장(대표) → {ok,ver} | {ok:false,err:'AUTH'|'LOCKED'|…} */
async function officePut(code,pin,data,newPin){
  if(!OFFICE_URL)return {ok:false,err:'OFF'};
  const id=await officeId(code),auth=await officeAuth(code,pin),blob=await officeSeal(code,officePick(data));
  const body={op:'put',id,auth,blob};if(newPin)body.newAuth=await officeAuth(code,newPin);
  try{const r=await fetch(OFFICE_URL,{method:'POST',body:JSON.stringify(body)});const j=await r.json();
    if(j&&j.ok){officeCachePut({id,got:Date.now(),ver:+j.ver||1,data:officePick(data)});return {ok:true,ver:+j.ver||1,created:!!j.created};}
    return {ok:false,err:(j&&j.err)||'ERR'};}
  catch(e){return {ok:false,err:'NET'};}
}
function officeMerge(co,d){if(!co||!d)return;for(const k of OFFICE_FIELDS)if(typeof d[k]==='string')co[k]=d[k];try{Object.defineProperty(co,'_office',{value:true,enumerable:false,configurable:true,writable:true});}catch(e){co._office=true;}}
/* license.js licCheck(사용 코드 확인 성공)에서 부름: 이 PC에 받아 둔 값을 먼저 합치고, 1분이 지났으면 새로 받아 다시 합침(기다리는 시간 제한) */
async function officeSync(co,code){
  if(!OFFICE_URL||!co||!ofNorm(code))return;
  const id=await officeId(code);const c=officeCache();const mine=c&&c.id===id;
  if(mine&&c.data)officeMerge(co,c.data);
  if(mine&&Date.now()-(c.got||0)<60*1000)return;
  const r=await officeGet(code,mine?3000:8000);
  if(r.data){officeCachePut({id,got:Date.now(),at:r.at,ver:r.ver,data:r.data});officeMerge(co,r.data);}
  else if(r.none){if(mine)officeCachePut(null);}
  else if(mine)officeCachePut(Object.assign({},c,{got:Date.now()-30*1000})); /* 실패 — 30초 뒤 다시 */
}
if(typeof module!=='undefined')module.exports={officeSetUrl,OFFICE_FIELDS,officeId,officeAuth,officeSeal,officeOpen,officeGet,officePut,officeMerge,officeSync,officePick,officeCache};
