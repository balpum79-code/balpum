/* 대표 전용: licenses.json 을 GitHub API로 읽고 고칩니다.
   접근 키·관리 비밀번호는 이 브라우저에 저장하고, 관리 비밀번호는 GitHub 저장소 변수(BALPUM_ADMIN_PASS)에도 보관합니다.
   저장소 변수는 저장소 주인만 볼 수 있으므로, 몇 년 뒤 다른 PC에서도 접근 키만 넣으면 관리 비밀번호를 되찾습니다. */
{
const $=s=>document.querySelector(s);
const H=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const REPO='balpum79-code/balpum',PATH='licenses.json',API='https://api.github.com/repos/'+REPO+'/contents/'+PATH;
const VAR='BALPUM_ADMIN_PASS',VAPI='https://api.github.com/repos/'+REPO+'/actions/variables';
const K_TOK='balpum.admin.tok',K_PASS='balpum.admin.pass';
let TOK='',PASS='',L=null,SHA='',KEY=null,VIEW=[],BAD=0,KEPT='',VST='',SVC={bld:'',vw:'',s:0},SVCLOST=false;
const b64e=u8=>{let s='';for(let i=0;i<u8.length;i++)s+=String.fromCharCode(u8[i]);return btoa(s);};
const b64d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const utf8b64=s=>b64e(new TextEncoder().encode(s));
const b64utf8=s=>new TextDecoder().decode(b64d(s.replace(/\s/g,'')));
async function deriveKey(pass,salt,iter){const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:b64d(salt),iterations:iter,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
async function encS(t){if(!t)return '';const iv=crypto.getRandomValues(new Uint8Array(12));const c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},KEY,new TextEncoder().encode(t)));return b64e(iv)+'.'+b64e(c);}
async function decS(s){if(!s)return '';try{const [iv,c]=s.split('.');return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64d(iv)},KEY,b64d(c)));}catch(e){return null;}}
const A32='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode=()=>{const r=crypto.getRandomValues(new Uint8Array(12));let s='';for(let i=0;i<12;i++){s+=A32[r[i]%32];if(i%4===3&&i<11)s+='-';}return 'BP-'+s;};
async function call(url,method,body){const r=await fetch(url,{method,cache:'no-store',headers:{'Authorization':'Bearer '+TOK,'Accept':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},body:body?JSON.stringify(body):undefined});
  const j=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(j.message||('HTTP '+r.status));e.status=r.status;throw e;}return j;}
const gh=(method,body)=>call(API+(method==='GET'?'?ref=main&t='+Date.now():''),method,body);
const vget=()=>call(VAPI+'/'+VAR+'?t='+Date.now(),'GET');
const vput=(isNew,value)=>isNew?call(VAPI,'POST',{name:VAR,value}):call(VAPI+'/'+VAR,'PATCH',{name:VAR,value});
async function fetchFile(){
  const j=await gh('GET');SHA=j.sha;L=JSON.parse(b64utf8(j.content));L.keys=L.keys||{};
  if(!L.kdf){L.kdf={salt:b64e(crypto.getRandomValues(new Uint8Array(16))),iter:200000};}
}
async function unlock(pass){   // 돌려주는 값: 풀지 못한 사무소 수
  KEY=await deriveKey(pass,L.kdf.salt,L.kdf.iter);
  VIEW=[];let bad=0;
  for(const [h,e] of Object.entries(L.keys)){const n=await decS(e.n),c=await decS(e.c);const lost=(e.n&&n===null)||(e.c&&c===null);if(lost)bad++;VIEW.push({h,e,name:n||'',code:c||'',lost});}
  VIEW.sort((a,b)=>String(b.e.t||'').localeCompare(String(a.e.t||'')));
  /* 고객에게 내려줄 인증키(2.6.165): licenses.json의 svc — 관리 비밀번호로 잠가 보관 */
  SVC={bld:'',vw:'',s:0};SVCLOST=false;if(L.svc){const t=await decS(L.svc.k);if(t==null)SVCLOST=true;else{try{const o=JSON.parse(t||'{}');SVC={bld:o.bld||'',vw:o.vw||'',s:+L.svc.s||1};}catch(e){SVCLOST=true;}}}
  return bad;
}
/* 사용 기한(exp, 'YYYY-MM-DD', 그날까지 사용 가능 — license.js: today>exp면 막힘). 2.3.4에서 뺐다가 2.6.67에 다시 넣음(대표 요청 12.16: 무료 체험 후 계속 쓰면 무기한, 아니면 삭제) */
const expAdd=n=>{const d=new Date(Date.now()+9*3600*1000);d.setUTCDate(d.getUTCDate()+n-1);return d.toISOString().slice(0,10);};
function expText(x){const ex=x.e.exp||'';if(!ex)return '무기한';
  const left=Math.round((Date.parse(ex)-Date.parse(licToday()))/864e5)+1;
  return left<=0?'<span class="offs">기한 끝남</span>':'<span'+(left<=3?' style="color:var(--amb,#b45309);font-weight:700"':'')+'>'+H(ex.slice(0,4)===licToday().slice(0,4)?ex.slice(5).replace('-','.'):ex.slice(2).replace(/-/g,'.'))+'까지 · '+left+'일</span>';}
/* 사무소마다 한 줄(2.6.166, 대표 12.26 "버튼들이 너무 크니까 지저분하잖아"): 자주 쓰는 것만 보이고 나머지는 [관리]를 누르면 바로 아래 줄에 */
let OPENH='';
function draw(){
  const B=(k,i,t,c)=>'<button type="button" class="sw'+(c?' '+c:'')+'" data-'+k+'="'+i+'">'+t+'</button>';
  $('#rows').innerHTML=VIEW.map((x,i)=>{const op=OPENH===x.h;return '<tr'+(op?' class="op"':'')+'><td class="nm"'+(x.name?' title="'+H(x.name)+'"':'')+'>'+(x.name?H(x.name):'<span class="mut">'+(x.lost?'(비밀번호가 달라 안 보임)':'(이름 없음)')+'</span>')+'</td>'+
    '<td class="code" data-l="사용 코드"><span class="cv">'+(x.code?'<span>'+H(x.code)+'</span> '+B('cp',i,'복사'):B('setc',i,'코드 넣어 두기'))+'</span></td>'+
    '<td data-l="상태"><span class="'+(x.e.on?'on':'offs')+'">'+(x.e.on?'사용 중':'정지')+'</span></td>'+
    '<td data-l="사용 기한">'+expText(x)+'</td>'+
    '<td data-l="일괄 점검"><span class="'+(x.e.b!==false?'':'mut')+'">'+(x.e.b!==false?'켜짐':'꺼짐')+'</span></td>'+
    '<td class="act">'+(x.code?B('ln',i,'안내 글 복사')+' ':'')+B('mg',i,op?'닫기':'관리')+'</td></tr>'+
    '<tr class="sub"'+(op?'':' hidden')+'><td colspan="6"><span class="cv">'+B('ren',i,'이름 바꾸기')+B('tg',i,x.e.on?'사용 정지':'다시 사용')+B('bt',i,x.e.b!==false?'일괄 점검 끄기':'일괄 점검 켜기')+
      '<span class="gap"></span>'+(x.e.exp?B('exinf',i,'무기한으로'):B('ex7',i,'7일 체험으로'))+'<span style="position:relative"><input type="date" data-exp="'+i+'" value="'+H(x.e.exp||'')+'" tabindex="-1" aria-hidden="true" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;border:0;padding:0">'+B('exd',i,'기한 날짜 고르기')+'</span>'+
      '<span class="gap"></span>'+(x.code?B('of',i,'회사 정보 대신 넣기'):'')+B('del',i,'삭제','del')+'<span class="mut mk">'+H(x.e.t||'')+' 만듦</span></span></td></tr>';}).join('')||'<tr><td colspan="6" class="mut">아직 없습니다.</td></tr>';
}
/* 눌렀다는 표시는 짧게 — 단추 크기가 변하지 않게 */
function flash(b){const t=b.textContent,w=b.offsetWidth;b.style.minWidth=w+'px';b.textContent='복사됨';setTimeout(()=>{if(b.isConnected){b.textContent=t;b.style.minWidth='';}},1800);}
$('#rows').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.mg!=null){const h=VIEW[+b.dataset.mg].h;OPENH=OPENH===h?'':h;draw();}
  else if(b.dataset.tg!=null){const x=VIEW[+b.dataset.tg];x.e.on=!x.e.on;draw();dirty();}
  else if(b.dataset.bt!=null){const x=VIEW[+b.dataset.bt];x.e.b=x.e.b===false;draw();dirty();}
  else if(b.dataset.ex7!=null){VIEW[+b.dataset.ex7].e.exp=expAdd(7);draw();dirty();}
  else if(b.dataset.exinf!=null){VIEW[+b.dataset.exinf].e.exp='';draw();dirty();}
  else if(b.dataset.exd!=null){const inp=b.parentElement.querySelector('input[data-exp]');try{inp.showPicker();}catch(_){const v=prompt('사용 기한 (예: 2026-12-31, 비우면 무기한)',VIEW[+b.dataset.exd].e.exp||'');if(v!=null){const t=v.trim().replace(/[./]/g,'-');if(!t||/^\d{4}-\d{2}-\d{2}$/.test(t)){VIEW[+b.dataset.exd].e.exp=t;draw();dirty();}}}}
  else if(b.dataset.cp!=null){try{await navigator.clipboard.writeText(VIEW[+b.dataset.cp].code);flash(b);}catch(x){}}
  else if(b.dataset.ln!=null){const x=VIEW[+b.dataset.ln];if(!L.keys[x.h]){alert('먼저 "변경 저장"을 눌러 주세요. 저장해야 이 코드를 쓸 수 있습니다.');return;}try{await navigator.clipboard.writeText(licStartText(x.name,x.code));flash(b);}catch(_){prompt('아래 글을 복사하세요',licStartText(x.name,x.code));}}
  else if(b.dataset.of!=null){const x=VIEW[+b.dataset.of];if(!L.keys[x.h]){alert('먼저 "변경 저장"을 눌러 주세요. 저장한 뒤에 회사 정보를 넣을 수 있습니다.');return;}try{localStorage.setItem('balpum.adminOffice',JSON.stringify({code:x.code,name:x.name||'',at:Date.now()}));}catch(_){}window.open('office.html?admin=1','_blank');}
  else if(b.dataset.setc!=null){const x=VIEW[+b.dataset.setc];const v=prompt('이 줄의 사용 코드를 넣으면 관리 화면에 보관됩니다 (맞는 코드인지 확인합니다)','');if(v!=null&&licNorm(v)){if(await licHash(v)===x.h){x.code=licNorm(v);draw();dirty();}else alert('이 줄의 코드와 다릅니다.');}}
  else if(b.dataset.ren!=null){const x=VIEW[+b.dataset.ren];const v=prompt('사무소 이름',x.name||'');if(v!=null){x.name=v.trim();draw();dirty();}}
  else if(b.dataset.del!=null){const x=VIEW[+b.dataset.del];if(confirm((x.name||'이 코드')+'를 목록에서 지울까요? 지우면 그 코드는 바로 쓸 수 없게 됩니다.')){VIEW.splice(+b.dataset.del,1);draw();dirty();}}
});
/* 고객에게 내려줄 인증키 — 한 번 넣으면 모든 사무소(사용 중인 줄)에 자동으로 감. 넣은 값은 접어서 보여 줌 */
function drawSvc(){const box=$('#svc');if(!box)return;const f=(k,id,n,ph)=>SVC[k]?'<div><label>'+n+'</label><div class="row" style="padding-top:0;gap:8px;min-height:44px"><span class="on" style="white-space:nowrap">✓ 넣어 둠 (끝 4자리 '+H(SVC[k].slice(-4))+')</span><button type="button" class="sw" data-sx="'+k+'">지우기</button></div></div>':'<div><label for="'+id+'">'+n+'</label><input id="'+id+'" type="password" autocomplete="off" placeholder="'+ph+'"></div>';
  box.innerHTML=SVCLOST?'<p class="offs">관리 비밀번호가 달라 넣어 둔 인증키를 열지 못했습니다.</p>':f('bld','svB','건축물대장 인증키','공공데이터포털 일반 인증키')+f('vw','svV','브이월드 인증키','예: 1A2B3C4D-…');
  const need=!SVCLOST&&(!SVC.bld||!SVC.vw);$('#svcBtn').hidden=!need;$('#svcBox').open=need;$('#svcState').innerHTML=need?'(한 번만 넣으면 됩니다)':SVCLOST?'':'<span class="on">✓ 모든 고객에게 자동으로 들어감</span>';}
$('#svcGet').addEventListener('click',()=>{const g=(k,d)=>{try{const v=localStorage.getItem('balpum.'+k);return v?JSON.parse(v):d;}catch(e){return d;}};const of=((g('office',null)||{}).data)||{};
  const b=String(of.bldKey||g('bldKey','')||'').trim(),v=String(g('vwKey','')||of.vwKey||'').trim();let n=0;if($('#svB')&&b){$('#svB').value=b;n++;}if($('#svV')&&v){$('#svV').value=v;n++;}
  $('#svcMsg').textContent=n?'이 PC에서 쓰는 키를 불러왔습니다. "넣기"를 누르세요.':'이 PC에 저장된 키가 없습니다. 직접 붙여넣어 주세요.';});
$('#svcSet').addEventListener('click',()=>{const b=($('#svB')?$('#svB').value:'').trim().replace(/\s+/g,''),v=($('#svV')?$('#svV').value:'').trim().toUpperCase();
  if(!b&&!v){$('#svcMsg').textContent='인증키를 넣어 주세요.';return;}
  if(b&&b.length<20){$('#svcMsg').textContent='건축물대장 인증키가 너무 짧습니다. 다시 확인해 주세요.';return;}
  if(v&&!/^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/.test(v)){$('#svcMsg').textContent='브이월드 인증키 모양(1A2B3C4D-…)이 아닙니다. 다시 확인해 주세요.';return;}
  if(b)SVC.bld=b;if(v)SVC.vw=v;SVC.s=(+SVC.s||0)+1;drawSvc();$('#svcMsg').textContent='넣었습니다. 아래 "변경 저장"을 눌러야 고객에게 들어갑니다.';dirty();});
$('#svc').addEventListener('click',e=>{const b=e.target.closest('button[data-sx]');if(!b)return;if(!confirm('지우면 이 키를 받아 쓰던 고객들의 자동 대조가 멈춥니다. 지울까요?'))return;SVC[b.dataset.sx]='';SVC.s=(+SVC.s||0)+1;drawSvc();dirty();});
function dirty(){$('#saveMsg').textContent='저장하지 않은 변경이 있습니다.';}
$('#rows').addEventListener('change',e=>{const i=e.target.dataset.exp;if(i!=null){VIEW[+i].e.exp=e.target.value||'';draw();dirty();}});
$('#add').addEventListener('click',async()=>{const name=$('#nName').value.trim();if(!name){$('#nName').focus();return;}
  const code=newCode();const h=await licHash(code);
  const nd=+($('#nExp').value||0);VIEW.unshift({h,e:{on:true,exp:nd?expAdd(nd):'',n:'',c:'',t:licToday(),b:true},name,code}); /* 2.6.31부터 새 코드도 일괄 점검·매일 자동 점검 켜짐(대표 결정 12.14) — 끄려면 관리 화면에서 */draw();dirty();
  $('#newCode').hidden=false;$('#newCode').innerHTML='<b>'+H(name)+'</b> 사용 코드: <span class="code" style="font-size:18px">'+H(code)+'</span>'+(nd?' ('+H(expAdd(nd).replace(/-/g,'.'))+'까지 '+nd+'일)':' (무기한)')+' — "변경 저장"을 눌러야 쓸 수 있습니다. 저장한 뒤 그 줄의 [안내 글 복사]를 눌러 카톡으로 보내세요. 회사 정보는 고객 대표가 직접 넣습니다.';
  $('#nName').value='';$('#nExp').value='';});
$('#save').addEventListener('click',async()=>{
  const lost=VIEW.filter(x=>x.lost&&(!x.name||!x.code)).length;
  if(lost&&!confirm('관리 비밀번호가 달라 이름·코드를 풀지 못한 사무소가 '+lost+'곳 있습니다. 이대로 저장하면 그 사무소들의 이름·코드는 지워집니다(정지·재개 상태는 그대로). 계속할까요?'))return;
  $('#save').disabled=true;$('#saveMsg').textContent='저장하는 중…';
  try{
    const keys={};for(const x of VIEW){const k={on:!!x.e.on,b:x.e.b!==false,exp:x.e.exp||'',n:await encS(x.name),c:await encS(x.code),t:x.e.t||licToday()};
      /* 정지한 사무소에는 키를 주지 않음. 관리 비밀번호가 달라 키를 못 연 상태면 있던 줄을 그대로 둠 */
      Object.assign(k,SVCLOST?licKeepKeys(x.e):k.on?await licRowKeys(x.e,x.code,SVC):{});keys[x.h]=k;}
    const out={v:1,graceUntil:L.graceUntil||'',kdf:L.kdf,keys};if(SVCLOST)out.svc=L.svc;else if(SVC.s)out.svc={s:SVC.s,k:await encS(JSON.stringify({bld:SVC.bld,vw:SVC.vw}))};
    const body={message:'사용 코드 변경 (관리 화면)',content:utf8b64(JSON.stringify(out,null,1)+'\n'),sha:SHA,branch:'main'};
    const r=await gh('PUT',body);SHA=r.content&&r.content.sha||SHA;L=out;
    for(const x of VIEW){x.e=L.keys[x.h];x.lost=false;}
    drawSvc();
    if(BAD){BAD=0;try{localStorage.setItem(K_PASS,PASS);}catch(e){}await keep();}
    $('#saveMsg').textContent='저장했습니다. 1~10분 안에 모든 PC에 반영됩니다.';
  }catch(e){$('#saveMsg').textContent=e.status===409||e.status===422?'그 사이 다른 곳에서 바뀌었습니다. 새로고침 후 다시 해 주세요.':e.status===401||e.status===403||e.status===404?'GitHub 접근 키가 맞지 않거나 권한(Contents: Read and write)이 없습니다.':'저장하지 못했습니다: '+e.message;}
  $('#save').disabled=false;
});
/* 관리 비밀번호를 GitHub 저장소 변수에 보관 (맞는 비밀번호로 확인된 뒤에만) */
async function keep(){
  if(!BAD&&PASS&&KEPT!==PASS&&(VST==='ok'||VST==='none')){
    try{await vput(VST==='none',PASS);KEPT=PASS;VST='ok';}catch(e){VST=e.status===401||e.status===403||e.status===404?'noperm':'err';}
  }
  showKeep();
}
function showKeep(){
  const k=$('#keep');let t='';
  if(BAD)t='';
  else if(VST==='ok'&&KEPT===PASS)t='<span class="on">✓</span> 관리 비밀번호가 GitHub에 보관되어 있습니다. 나중에 다른 PC에서는 접근 키만 넣으면 저절로 찾아집니다.';
  else if(VST==='noperm'){t='<span class="offs">!</span> 관리 비밀번호가 아직 GitHub에 보관되지 않았습니다. 접근 키에 <b>Variables</b> 권한을 더해 주세요 — 아래 "이미 만든 키에 권한 더하는 법".';($('#howAdd').hidden=false,$('#howAdd').open=true);}
  else if(VST==='err')t='관리 비밀번호를 GitHub에 보관하지 못했습니다. 잠시 뒤 새로고침해 보세요.';
  if(PASS&&!BAD)t+=' <button type="button" class="sw" id="showPass">비밀번호 보기</button> <span class="code" id="passTxt" hidden></span>';
  k.innerHTML=t;k.hidden=!t;
  const sb=$('#showPass');if(sb)sb.addEventListener('click',()=>{const p=$('#passTxt');p.hidden=!p.hidden;p.textContent=PASS;sb.textContent=p.hidden?'비밀번호 보기':'숨기기';});
}
/* 1. 연결 설정: 깔끔하게 연결되면 접고(✓ 연결됨), 다시 인증해야 할 때만 펼침 — 대표 요청 12.16 */
function fold(){const ok=!$('#main').hidden&&!BAD&&VST!=='noperm';const box=$('#setupBox');if(box)box.open=!ok;
  const st=$('#setState');if(st)st.innerHTML=ok?'<span class="on">✓ 연결됨</span>':'(이 기기에 한 번 — PC·휴대폰 따로)';}
async function connect(){
  const tIn=$('#tok').value.trim(),pIn=$('#pass').value,hadLocal=!!PASS;
  if(tIn)TOK=tIn;
  if(!TOK){$('#setMsg').textContent='GitHub 접근 키를 넣어 주세요.';return;}
  $('#setMsg').textContent='연결하는 중…';$('#keep').hidden=true;
  try{await fetchFile();}
  catch(e){$('#setMsg').textContent=e.status===401||e.status===403||e.status===404?'GitHub 접근 키가 맞지 않거나 이 저장소 권한이 없습니다.':'연결하지 못했습니다: '+e.message;return;}
  KEPT='';VST='';
  try{KEPT=(await vget()).value||'';VST='ok';}catch(e){VST=e.status===404?'none':e.status===401||e.status===403?'noperm':'err';}
  const cands=[...new Set([pIn,PASS,KEPT].filter(Boolean))];
  if(!cands.length){
    const first=!Object.values(L.keys).some(e=>e.n||e.c);
    $('#setMsg').textContent=first?'처음이면 관리 비밀번호를 새로 정해 넣고 다시 "연결"을 눌러 주세요.':VST==='noperm'?'관리 비밀번호를 넣어 주세요. (접근 키에 Variables 권한이 없어 GitHub에서 찾아올 수 없습니다)':'관리 비밀번호를 넣어 주세요.';
    if(VST==='noperm')($('#howAdd').hidden=false,$('#howAdd').open=true);
    return;
  }
  let pick='';
  for(const c of cands){if(!(await unlock(c))){pick=c;break;}}
  if(pick){BAD=0;PASS=pick;}
  else{PASS=cands[0];BAD=await unlock(PASS);}
  draw();drawSvc();
  try{localStorage.setItem(K_TOK,TOK);if(!BAD)localStorage.setItem(K_PASS,PASS);}catch(e){}
  $('#tok').value='';$('#pass').value='';$('#main').hidden=false;
  if(BAD)$('#setMsg').innerHTML='<span class="offs">관리 비밀번호가 맞지 않아 사무소 '+BAD+'곳의 이름·코드가 안 보입니다.</span> 처음 정한 비밀번호를 넣고 다시 "연결"을 눌러 주세요. 정지·재개는 지금도 할 수 있습니다.';
  else if(pick===KEPT&&pIn&&pIn!==KEPT)$('#setMsg').textContent='넣으신 비밀번호가 처음 것과 달라서, GitHub에 보관된 관리 비밀번호로 열었습니다.';
  else if(pick===KEPT&&!pIn&&!hadLocal)$('#setMsg').textContent='GitHub에 보관된 관리 비밀번호를 찾아 연결했습니다.';
  else $('#setMsg').textContent='연결했습니다.';
  await keep();
}
$('#connect').addEventListener('click',async()=>{await connect();fold();});
$('#forget').addEventListener('click',()=>{try{localStorage.removeItem(K_TOK);localStorage.removeItem(K_PASS);}catch(e){}TOK='';PASS='';KEPT='';VST='';BAD=0;$('#main').hidden=true;$('#keep').hidden=true;$('#setMsg').textContent='이 기기에서 접근 키와 관리 비밀번호를 지웠습니다. GitHub에 보관된 비밀번호는 그대로 있습니다.';fold();});
window.addEventListener('beforeunload',e=>{if(/저장하지 않은/.test($('#saveMsg').textContent)){e.preventDefault();e.returnValue='';}});
try{TOK=localStorage.getItem(K_TOK)||'';PASS=localStorage.getItem(K_PASS)||'';}catch(e){}
(async()=>{if(typeof checkUpdate==='function'&&await checkUpdate())return;if(TOK){const box=$('#setupBox');if(box)box.open=false;const st=$('#setState');if(st)st.textContent='연결하는 중…';await connect();}fold();})();
}
