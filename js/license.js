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
function licSave(code){try{localStorage.setItem(LIC_LS,licNorm(code));}catch(e){}}
async function licLoad(){try{const r=await fetch('licenses.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)return null;return await r.json();}catch(e){return null;}}
/* → {ok, state:'ok'|'grace'|'offline'|'nocode'|'unknown'|'off'|'expired'|'offline-block', exp, until} */
async function licCheck(co,codeOverride){
  const code=codeOverride!=null?licNorm(codeOverride):licCode(co);const today=licToday();
  const L=await licLoad();
  if(!L){
    let last=null;try{last=JSON.parse(localStorage.getItem(LIC_OK)||'null');}catch(e){}
    if(code&&last&&last.h===await licHash(code)&&Date.now()-last.at<3*24*3600*1000)return {ok:true,state:'offline'};
    if(!code&&today<=LIC_GRACE_DEFAULT)return {ok:true,state:'grace',until:LIC_GRACE_DEFAULT};
    return {ok:false,state:'offline-block'};
  }
  const grace=L.graceUntil||'';
  if(!code)return grace&&today<=grace?{ok:true,state:'grace',until:grace}:{ok:false,state:'nocode'};
  const h=await licHash(code);const e=(L.keys||{})[h];
  if(!e)return {ok:false,state:'unknown'};
  if(!e.on)return {ok:false,state:'off'};
  if(e.exp&&today>e.exp)return {ok:false,state:'expired',exp:e.exp};
  try{localStorage.setItem(LIC_OK,JSON.stringify({h,at:Date.now()}));}catch(x){}
  return {ok:true,state:'ok',exp:e.exp||''};
}
const LIC_TXT={
  grace:r=>['사용 코드를 넣어 주세요.',r.until+'까지는 코드 없이 쓸 수 있고, 그 뒤에는 코드가 있어야 검수할 수 있습니다.'],
  nocode:()=>['사용 코드가 필요합니다.','대표(관리자)에게 받은 사용 코드를 넣어 주세요.'],
  unknown:()=>['사용 코드가 맞지 않습니다.','코드를 다시 확인하거나 대표(관리자)에게 문의하세요.'],
  off:()=>['이 사무소의 검수기 사용이 중지되었습니다.','다시 쓰려면 대표(관리자)에게 문의하세요.'],
  expired:r=>['사용 기간이 끝났습니다 ('+r.exp+').','연장하려면 대표(관리자)에게 문의하세요.'],
  'offline-block':()=>['사용 코드를 확인하지 못했습니다.','인터넷 연결을 확인한 뒤 새로고침해 주세요.'],
};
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
      if(r2.ok&&r2.state==='ok'){licSave(v);box.hidden=true;onChange&&onChange(r2);}
      else document.getElementById('licMsg').textContent=(LIC_TXT[r2.state]||LIC_TXT.unknown)(r2)[0];};
    document.getElementById('licGo').addEventListener('click',go);
    document.getElementById('licIn').addEventListener('keydown',e=>{if(e.key==='Enter')go();});
  };
  draw(r);
  return !r.ok;
}
