/* 대표 전용: licenses.json 을 GitHub API로 읽고 고칩니다 (접근 키·관리 비밀번호는 이 브라우저에만 저장) */
{
const $=s=>document.querySelector(s);
const H=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const REPO='balpum79-code/balpum',PATH='licenses.json',API='https://api.github.com/repos/'+REPO+'/contents/'+PATH;
const K_TOK='balpum.admin.tok',K_PASS='balpum.admin.pass';
let TOK='',PASS='',L=null,SHA='',KEY=null,VIEW=[];
const b64e=u8=>{let s='';for(let i=0;i<u8.length;i++)s+=String.fromCharCode(u8[i]);return btoa(s);};
const b64d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const utf8b64=s=>b64e(new TextEncoder().encode(s));
const b64utf8=s=>new TextDecoder().decode(b64d(s.replace(/\s/g,'')));
async function deriveKey(pass,salt,iter){const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:b64d(salt),iterations:iter,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
async function encS(t){if(!t)return '';const iv=crypto.getRandomValues(new Uint8Array(12));const c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},KEY,new TextEncoder().encode(t)));return b64e(iv)+'.'+b64e(c);}
async function decS(s){if(!s)return '';try{const [iv,c]=s.split('.');return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64d(iv)},KEY,b64d(c)));}catch(e){return null;}}
const A32='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode=()=>{const r=crypto.getRandomValues(new Uint8Array(12));let s='';for(let i=0;i<12;i++){s+=A32[r[i]%32];if(i%4===3&&i<11)s+='-';}return 'BP-'+s;};
async function gh(method,body){const r=await fetch(API+(method==='GET'?'?ref=main&t='+Date.now():''),{method,cache:'no-store',headers:{'Authorization':'Bearer '+TOK,'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},body:body?JSON.stringify(body):undefined});
  const j=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(j.message||('HTTP '+r.status));e.status=r.status;throw e;}return j;}
async function load(){
  const j=await gh('GET');SHA=j.sha;L=JSON.parse(b64utf8(j.content));L.keys=L.keys||{};
  if(!L.kdf){L.kdf={salt:b64e(crypto.getRandomValues(new Uint8Array(16))),iter:200000};}
  KEY=await deriveKey(PASS,L.kdf.salt,L.kdf.iter);
  VIEW=[];let bad=0;
  for(const [h,e] of Object.entries(L.keys)){const n=await decS(e.n),c=await decS(e.c);if((e.n&&n===null)||(e.c&&c===null))bad++;VIEW.push({h,e,name:n||'',code:c||''});}
  VIEW.sort((a,b)=>String(b.e.t||'').localeCompare(String(a.e.t||'')));
  $('#grace').value=L.graceUntil||'';
  draw();
  return bad;
}
function draw(){
  $('#rows').innerHTML=VIEW.map((x,i)=>'<tr><td>'+(x.name?H(x.name):'<span class="mut">(이름 없음)</span>')+' <button type="button" class="sw" data-ren="'+i+'">이름</button></td>'+
    '<td class="code">'+(x.code?H(x.code)+' <button type="button" class="sw" data-cp="'+i+'">복사</button>':'<button type="button" class="sw" data-setc="'+i+'">코드 넣어 두기</button>')+'</td>'+
    '<td><span class="'+(x.e.on?'on':'offs')+'">'+(x.e.on?'사용 중':'정지')+'</span> <button type="button" class="sw" data-tg="'+i+'">'+(x.e.on?'정지':'재개')+'</button></td>'+
    '<td><input type="date" data-exp="'+i+'" value="'+H(x.e.exp||'')+'" style="width:auto"></td><td class="sm">'+H(x.e.t||'')+'</td>'+
    '<td><button type="button" class="sw x" data-del="'+i+'">삭제</button></td></tr>').join('')||'<tr><td colspan="6" class="mut">아직 없습니다.</td></tr>';
}
$('#rows').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.tg!=null){const x=VIEW[+b.dataset.tg];x.e.on=!x.e.on;draw();dirty();}
  else if(b.dataset.cp!=null){try{await navigator.clipboard.writeText(VIEW[+b.dataset.cp].code);b.textContent='복사됨';}catch(x){}}
  else if(b.dataset.setc!=null){const x=VIEW[+b.dataset.setc];const v=prompt('이 줄의 사용 코드를 넣으면 관리 화면에 보관됩니다 (맞는 코드인지 확인합니다)','');if(v!=null&&licNorm(v)){if(await licHash(v)===x.h){x.code=licNorm(v);draw();dirty();}else alert('이 줄의 코드와 다릅니다.');}}
  else if(b.dataset.ren!=null){const x=VIEW[+b.dataset.ren];const v=prompt('사무소 이름',x.name||'');if(v!=null){x.name=v.trim();draw();dirty();}}
  else if(b.dataset.del!=null){const x=VIEW[+b.dataset.del];if(confirm((x.name||'이 코드')+'를 목록에서 지울까요? 지우면 그 코드는 바로 쓸 수 없게 됩니다.')){VIEW.splice(+b.dataset.del,1);draw();dirty();}}
});
$('#rows').addEventListener('change',e=>{const i=e.target.dataset.exp;if(i!=null){VIEW[+i].e.exp=e.target.value||'';dirty();}});
$('#grace').addEventListener('change',dirty);
function dirty(){$('#saveMsg').textContent='저장하지 않은 변경이 있습니다.';}
$('#add').addEventListener('click',async()=>{const name=$('#nName').value.trim();if(!name){$('#nName').focus();return;}
  const code=newCode();const h=await licHash(code);
  VIEW.unshift({h,e:{on:true,exp:$('#nExp').value||'',n:'',c:'',t:licToday()},name,code});draw();dirty();
  $('#newCode').hidden=false;$('#newCode').innerHTML='<b>'+H(name)+'</b> 사용 코드: <span class="code" style="font-size:18px">'+H(code)+'</span> — "변경 저장"을 눌러야 쓸 수 있습니다. 이 코드를 그 사무소 대표에게 전달하세요.';
  $('#nName').value='';$('#nExp').value='';});
$('#save').addEventListener('click',async()=>{
  $('#save').disabled=true;$('#saveMsg').textContent='저장하는 중…';
  try{
    const keys={};for(const x of VIEW){keys[x.h]={on:!!x.e.on,exp:x.e.exp||'',n:await encS(x.name),c:await encS(x.code),t:x.e.t||licToday()};}
    const out={v:1,graceUntil:$('#grace').value||'',kdf:L.kdf,keys};
    const body={message:'사용 코드 변경 (관리 화면)',content:utf8b64(JSON.stringify(out,null,1)+'\n'),sha:SHA,branch:'main'};
    const r=await gh('PUT',body);SHA=r.content&&r.content.sha||SHA;L=out;
    $('#saveMsg').textContent='저장했습니다. 1~10분 안에 모든 PC에 반영됩니다.';
  }catch(e){$('#saveMsg').textContent=e.status===409||e.status===422?'그 사이 다른 곳에서 바뀌었습니다. 새로고침 후 다시 해 주세요.':e.status===401||e.status===403||e.status===404?'GitHub 접근 키가 맞지 않거나 권한(Contents: Read and write)이 없습니다.':'저장하지 못했습니다: '+e.message;}
  $('#save').disabled=false;
});
async function connect(){
  TOK=$('#tok').value.trim()||TOK;PASS=$('#pass').value||PASS;
  if(!TOK||!PASS){$('#setMsg').textContent='접근 키와 관리 비밀번호를 넣어 주세요.';return;}
  $('#setMsg').textContent='연결하는 중…';
  try{const bad=await load();localStorage.setItem(K_TOK,TOK);localStorage.setItem(K_PASS,PASS);
    $('#setMsg').textContent=bad?'연결했지만 일부 사무소 이름을 풀지 못했습니다. 관리 비밀번호가 처음 정한 것과 다른지 확인하세요.':'연결했습니다.';$('#main').hidden=false;$('#tok').value='';$('#pass').value='';}
  catch(e){$('#setMsg').textContent=e.status===401||e.status===403||e.status===404?'GitHub 접근 키가 맞지 않거나 이 저장소 권한이 없습니다.':'연결하지 못했습니다: '+e.message;}
}
$('#connect').addEventListener('click',connect);
$('#forget').addEventListener('click',()=>{localStorage.removeItem(K_TOK);localStorage.removeItem(K_PASS);TOK='';PASS='';$('#main').hidden=true;$('#setMsg').textContent='이 PC에서 접근 키와 관리 비밀번호를 지웠습니다.';});
window.addEventListener('beforeunload',e=>{if(/저장하지 않은/.test($('#saveMsg').textContent)){e.preventDefault();e.returnValue='';}});
try{TOK=localStorage.getItem(K_TOK)||'';PASS=localStorage.getItem(K_PASS)||'';}catch(e){}
(async()=>{if(typeof checkUpdate==='function'&&await checkUpdate())return;if(TOK&&PASS)connect();})();
}
