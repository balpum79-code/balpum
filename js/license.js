/* 사용 코드(라이선스) 확인
   licenses.json(공개)에는 코드 자체가 아니라 해시만 들어 있습니다.
   켜짐/꺼짐·만료일은 대표 관리 화면(admin.html)에서 바꿉니다. */
const LIC_SALT='balpum-license|';
const LIC_LS='balpum.license',LIC_OK='balpum.licOk';
const LIC_GRACE_DEFAULT='2026-12-31';
const licToday=()=>new Date(Date.now()+9*3600*1000).toISOString().slice(0,10);
const licNorm=c=>String(c||'').trim().toUpperCase().replace(/\s+/g,'');
async function licHash(code){const d=new TextEncoder().encode(LIC_SALT+licNorm(code));const h=await crypto.subtle.digest('SHA-256',d);return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('');}
function licCode(co){let s='';try{s=localStorage.getItem(LIC_LS)||'';}catch(e){}return licNorm((co&&co.license)||s);}
/* 검수 화면에서 넣은 코드는 이 브라우저와 확장 프로그램 설정(사용 코드 칸)에 함께 저장 — 설정의 예전 코드가 앞서지 않게 */
function licSave(code,co){const c=licNorm(code);try{localStorage.setItem(LIC_LS,c);}catch(e){}if(co)co.license=c;try{if(typeof ext==='function'&&typeof EXT!=='undefined'&&EXT.ready)ext('setLicense',{code:c},5000).catch(()=>{});}catch(e){}}
/* 확장 프로그램에 "이 코드로 일괄 점검 가능" 여부를 알림 — 아이콘 팝업·부동산뱅크 화면의 일괄 점검 버튼을 켜고 끔(2.4.0부터) */
function licFlag(r){try{if(typeof ext==='function'&&typeof EXT!=='undefined'&&EXT.ready)ext('setFlags',{licBatch:!!(r&&r.ok&&r.batch)},5000).catch(()=>{});}catch(e){}}
/* 검수 화면에 넣어 둔 코드가 확장 프로그램 설정(사용 코드 칸)에 없으면 옮겨 줌 — 대표가 설정에서 다시 넣지 않아도 되게 */
function licSync(co,r){try{if(!r||r.state!=='ok'||!co||licNorm(co.license))return;const c=licCode(co);if(c)licSave(c,co);}catch(e){}}
/* 위반건축물 자동 확인(브이월드) 인증키 — 관리 화면에서 한 번 넣으면 licenses.json의 사무소 줄(v)에 "그 사무소 사용 코드로 잠근" 키가 들어감.
   코드를 가진 PC만 풀 수 있고(공개 파일에는 잠긴 값만), 푼 키는 이 PC(vwLic)에 두어 다음부터는 바로 씀. 직원 PC마다 넣지 않아도 됨(2.6.58) */
const LIC_VW_SALT='balpum-vw|';
async function licVwKey(code){const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(licNorm(code)),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:new TextEncoder().encode(LIC_VW_SALT),iterations:100000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
async function licVwOpen(blob,code){try{const [iv,c]=String(blob||'').split('.');if(!iv||!c)return '';const b=x=>Uint8Array.from(atob(x),ch=>ch.charCodeAt(0));const k=await licVwKey(code);return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b(iv)},k,b(c)));}catch(e){return '';}}
/* 잠그기(관리 화면에서 저장할 때) — 같은 코드로만 풀림 */
async function licSeal(code,text){if(!text||!licNorm(code))return '';const e=u8=>{let s='';for(let i=0;i<u8.length;i++)s+=String.fromCharCode(u8[i]);return btoa(s);};const k=await licVwKey(code);const iv=crypto.getRandomValues(new Uint8Array(12));return e(iv)+'.'+e(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(String(text)))));}
async function licKeySync(blob,K,code){try{const cur=JSON.parse(localStorage.getItem(K)||'null');
  if(!blob){if(cur)localStorage.removeItem(K);return;}
  if(cur&&cur.b===blob&&cur.k)return;
  const k=await licVwOpen(blob,code);if(k)localStorage.setItem(K,JSON.stringify({b:blob,k}));else if(cur)localStorage.removeItem(K);}catch(x){}}
/* v = 브이월드 키, d = 건축물대장(공공데이터포털) 키 — 디테일랩 키를 사무소마다 그 사무소 코드로 잠가 내려줌(2.6.165). 사무소가 설정에 자기 키를 넣었으면 그 키가 먼저 */
async function licVwSync(e,code){await licKeySync(e&&e.w!==false?e.v:'','balpum.vwLic',code);await licKeySync(e?e.d:'','balpum.bldLic',code);}
/* 관리 화면이 저장할 사무소 한 줄의 잠긴 키 — 키가 바뀌지 않았으면(s 같음) 전에 잠근 것을 그대로 둠(PC들이 다시 풀지 않게). svc={bld,vw,s} */
async function licRowKeys(e,code,svc){const o={};if(!svc||!svc.s)return o;
  if(e&&e.s===svc.s&&(e.d||!svc.bld)&&(e.v||!svc.vw)){if(e.d)o.d=e.d;if(e.v)o.v=e.v;o.s=svc.s;return o;}
  if(!licNorm(code)){if(e&&e.d)o.d=e.d;if(e&&e.v)o.v=e.v;if(e&&e.s)o.s=e.s;return o;}
  if(svc.bld)o.d=await licSeal(code,svc.bld);if(svc.vw)o.v=await licSeal(code,svc.vw);o.s=svc.s;return o;}
const licKeepKeys=e=>{const o={};for(const k of ['d','v','s'])if(e&&e[k])o[k]=e[k];return o;};
/* 고객에게 보내는 시작 링크·안내 글(2.6.165). 코드는 # 뒤에 — 서버로 전송되지 않음 */
const LIC_SITE='https://balpum79-code.github.io/balpum/';
const licStartUrl=code=>LIC_SITE+'start.html#'+licNorm(code);
function licStartText(name,code,pin){return ['[부동산 매물광고 검수기]'+(name?' '+name:'')+' 시작 안내','','1. PC에서 크롬으로 아래 링크를 엽니다.',licStartUrl(code),'2. [크롬 웹 스토어에서 설치]를 누르고, 설치한 뒤 그 화면으로 돌아옵니다.',pin?null:'3. 대표님만 한 번: [회사 정보 넣기]를 눌러 비밀번호를 정하고 회사 정보를 저장합니다.','','· 휴대폰이 아니라 PC에서 열어 주세요.','· 직원 PC는 같은 링크를 열어 설치만 하면 됩니다. 회사 정보는 저절로 들어갑니다.',pin?'· 대표 비밀번호: '+pin+' (일괄 점검과 회사 정보를 바꿀 때 대표만 씁니다)':null,'· 이 링크는 이 사무소 전용입니다. 다른 사무소에 보내지 마세요.','','문의: 카카오톡 채널 "디테일랩" https://pf.kakao.com/_BxlxgxmX'].filter(l=>l!=null).join('\n');}
async function licLoad(){try{const r=await fetch('licenses.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return null;return await r.json();}catch(e){return null;}}
/* → {ok, state:'ok'|'grace'|'offline'|'nocode'|'unknown'|'off'|'expired'|'offline-block', exp, until, batch}
   batch: 이 코드로 일괄 점검을 쓸 수 있는지(관리 화면의 "일괄 점검" 켜기). 예전에 만든 코드(b 칸 없음)는 켜진 것으로 봄. 코드 없이 쓰는 기간에는 일괄 점검 안 됨 */
async function licCheck(co,codeOverride){
  const code=codeOverride!=null?licNorm(codeOverride):licCode(co);const today=licToday();
  const L=await licLoad();
  if(!L){
    let last=null;try{last=JSON.parse(localStorage.getItem(LIC_OK)||'null');}catch(e){}
    if(code&&last&&last.h===await licHash(code)&&Date.now()-last.at<3*24*3600*1000){if(typeof officeSync==='function'&&co)await officeSync(co,code);return {ok:true,state:'offline',batch:!!last.b};}
    if(!code&&today<=LIC_GRACE_DEFAULT)return {ok:true,state:'grace',until:LIC_GRACE_DEFAULT};
    return {ok:false,state:'offline-block'};
  }
  const grace=L.graceUntil||'';
  if(!code)return grace&&today<=grace?{ok:true,state:'grace',until:grace}:{ok:false,state:'nocode'};
  const h=await licHash(code);const e=(L.keys||{})[h];
  if(!e){await licVwSync(null);return {ok:false,state:'unknown'};}
  if(!e.on){await licVwSync(null);return {ok:false,state:'off'};}
  if(e.exp&&today>e.exp){await licVwSync(null);return {ok:false,state:'expired',exp:e.exp};}
  const batch=e.b!==false;
  await licVwSync(e,code);
  if(typeof officeSync==='function'&&co)await officeSync(co,code); /* 사무소 설정(대표가 저장한 회사 기준값) 받아 합침 — office.js */
  try{localStorage.setItem(LIC_OK,JSON.stringify({h,at:Date.now(),b:batch}));}catch(x){}
  return {ok:true,state:'ok',exp:e.exp||'',batch};
}
/* 코드를 어디서 받는지(2.6.167) — 무료 기간에 코드 없이 쓰던 사람이 연락할 곳을 알 수 있게 */
const LIC_ASK='코드가 없으면 <a href="https://pf.kakao.com/_BxlxgxmX" target="_blank" rel="noopener" style="white-space:nowrap">카카오톡으로 신청하기</a>';
const LIC_TXT={
  grace:r=>[(+r.until.slice(5,7))+'월 '+(+r.until.slice(8,10))+'일까지 무료로 쓸 수 있습니다.','그 뒤에도 쓰려면 사용 코드가 필요합니다. '+LIC_ASK],
  nocode:()=>['사용 코드가 필요합니다.','받은 코드가 있으면 아래에 넣어 주세요. '+LIC_ASK],
  unknown:()=>['사용 코드가 맞지 않습니다.','코드를 다시 확인하거나 대표(관리자)에게 문의하세요.'],
  off:()=>['이 사무소의 검수기 사용이 중지되었습니다.','다시 쓰려면 대표(관리자)에게 문의하세요.'],
  expired:r=>['사용 기간이 끝났습니다 ('+r.exp+').','계속 쓰려면 '+LIC_ASK.replace('코드가 없으면 ','').replace('신청하기','문의하기')+'를 눌러 주세요.'],
  'offline-block':()=>['사용 코드를 확인하지 못했습니다.','인터넷 연결을 확인한 뒤 새로고침해 주세요.'],
};
/* 일괄 점검 화면: 일괄 점검이 켜진 사용 코드가 있어야 함. 막아야 하면 true(안내 상자 #lic에 코드 넣는 칸) */
async function licBatchGate(co){
  const box=document.getElementById('lic');if(!box)return false;
  const r=await licCheck(co);licFlag(r);licSync(co,r);if(r.ok&&r.batch){box.hidden=true;return false;}
  const why=!r.ok?(LIC_TXT[r.state]||LIC_TXT.unknown)(r).join(' '):r.state==='grace'?'코드 없이 쓰는 기간에도 일괄 점검은 일괄 점검이 켜진 사용 코드가 있어야 합니다.':'이 사무소의 사용 코드는 매물번호 검수용입니다. 일괄 점검은 쓸 수 없습니다.';
  box.hidden=false;box.style.background='#fde2e2';
  box.innerHTML='<b>일괄 점검을 쓸 수 없습니다.</b> '+why+' 매물 검수는 <a href="./">검수 화면</a>에서 매물번호로 하세요.<div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><input id="licIn" placeholder="일괄 점검이 켜진 사용 코드" style="max-width:20em" autocomplete="off"><button type="button" id="licGo" class="pri">확인</button><span id="licMsg" class="sm"></span></div>';
  const go=async()=>{const v=document.getElementById('licIn').value;if(!licNorm(v))return;const r2=await licCheck(co,v);
    if(r2.ok&&r2.state==='ok'&&r2.batch){licSave(v,co);licFlag(r2);location.reload();}
    else document.getElementById('licMsg').textContent=r2.ok?'이 코드는 일괄 점검이 꺼져 있습니다.':(LIC_TXT[r2.state]||LIC_TXT.unknown)(r2)[0];};
  document.getElementById('licGo').addEventListener('click',go);document.getElementById('licIn').addEventListener('keydown',e=>{if(e.key==='Enter')go();});
  return true;}
/* 화면 안내 상자(#lic)를 그리고, 막아야 하면 true */
async function licGate(co,onChange){
  const box=document.getElementById('lic');if(!box)return false;
  const r=await licCheck(co);
  const draw=r=>{
    if(r.ok&&r.state!=='grace'){box.hidden=true;return;}
    const [t,d]=(LIC_TXT[r.state]||LIC_TXT.unknown)(r);
    box.hidden=false;box.style.background=r.ok?'var(--pan)':'#fde2e2';
    box.innerHTML='<b>'+t+'</b> '+d+'<div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><input id="licIn" placeholder="사용 코드 (예: BP-ABCD-EFGH-JKLM)" style="max-width:20em" autocomplete="off"><button type="button" id="licGo" class="pri">확인</button><span id="licMsg" class="sm"></span></div>';
    const go=async()=>{const v=document.getElementById('licIn').value;if(!licNorm(v))return;const r2=await licCheck(co,v);
      if(r2.ok&&r2.state==='ok'){licSave(v,co);licFlag(r2);box.hidden=true;onChange&&onChange(r2);}
      else document.getElementById('licMsg').textContent=(LIC_TXT[r2.state]||LIC_TXT.unknown)(r2)[0];};
    document.getElementById('licGo').addEventListener('click',go);
    document.getElementById('licIn').addEventListener('keydown',e=>{if(e.key==='Enter')go();});
  };
  draw(r);
  return !r.ok;
}
