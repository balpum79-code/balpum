{
const $=s=>document.querySelector(s);
const CF={coLic:'license',coName:'name',coCeo:'ceo',coReg:'regno',coPh:'phones',coAddr:'addr',coAg:'agents',coAs:'assistants',coDg:'daangn',coCps:'cps',coBld:'bldKey',coSv:'serve',coFos:'fos',coDa:'daara',coNv:'naver'};
const APP='https://balpum79-code.github.io/balpum/';
$('#cpsBox').innerHTML=AD_COMPANIES.map((n,i)=>'<label><input type="checkbox" class="cp" value="'+n+'" id="cp'+i+'"> '+n+'</label>').join('');
const cpsFill=()=>{const v=companyCps(CO);document.querySelectorAll('.cp').forEach(c=>{c.checked=v.includes(c.value);});$('#cpsEtc').value=v.filter(x=>!AD_COMPANIES.includes(x)).join(', ');linkDraw();};
const cpsRead=()=>{const v=[...document.querySelectorAll('.cp:checked')].map(c=>c.value).concat($('#cpsEtc').value.split(/[,，]/).map(x=>x.trim()).filter(x=>x&&x!=='-'));$('#coCps').value=v.length?[...new Set(v)].join(','):'-';}; /* 하나도 안 고르면 '-'(고른 업체 없음) — 비워 두면 예전 설정처럼 부동산뱅크로 보기 때문 */
/* 업체 연결(사이트 읽기 허용) — 연결 정보는 웹(adapters.json)에서 받아 재설치 없이 늘어남 */
let ADP=null;
async function linkDraw(){try{if(!ADP)ADP=(await fetch(APP+'adapters.json',{cache:'no-store'}).then(r=>r.json())).adapters||[];}catch(e){ADP=[];}
  const sel=companyCps(CO);const need=[];for(const a of ADP){if(!sel.includes(a.name)||!Array.isArray(a.origins)||!a.origins.length)continue;let has=false;try{has=await chrome.permissions.contains({origins:a.origins});}catch(e){continue;}need.push({a,has});}
  const b=$('#linkBox');b.hidden=!need.length;if(!need.length)return;
  b.innerHTML='<p class="sm" style="margin:0 0 6px"><b>업체 연결</b> — 매물번호로 검수하려면 그 업체 사이트를 읽도록 한 번 허용해 주세요.</p>'+need.map((x,i)=>'<div class="row" style="margin:4px 0"><b style="min-width:7em">'+x.a.name+'</b>'+(x.has?'<span class="sm">연결됨</span>':'<button type="button" data-i="'+i+'">연결 허용</button>')+'</div>').join('');
  b.querySelectorAll('button[data-i]').forEach(btn=>btn.addEventListener('click',()=>{const x=need[+btn.dataset.i];chrome.permissions.request({origins:x.a.origins},()=>linkDraw());}));}
let CO={},LOCK=null,UNLOCKED=false;
const fill=()=>{for(const[id,k]of Object.entries(CF))$('#'+id).value=CO[k]||'';$('#emptyWarn').hidden=!companyEmpty(CO);cpsFill();};
const read=()=>{cpsRead();const o={};for(const[id,k]of Object.entries(CF))o[k]=$('#'+id).value.trim();o.license=o.license.toUpperCase().replace(/\s+/g,'');const dg=(o.daangn.match(/biz-profiles\/(\d+)/)||o.daangn.match(/^(\d{3,10})$/)||[])[1];o.daangn=dg||'';o.serve=(o.serve.replace(/^https?:\/\//,'').match(/^([\w-]{3,40})\.serve\.co\.kr/)||o.serve.match(/[?&]bi=([\w-]{3,40})/)||o.serve.match(/^([\w-]{3,40})$/)||[])[1]||'';if(o.serve==='www')o.serve='';o.naver=(o.naver.match(/land\.naver\.com\/realtors\/([\w-]{4,40})/i)||o.naver.match(/^([\w-]{6,40})$/)||[])[1]||'';o.fos=(o.fos.match(/sale_list_agency\.php\?\S*?PK_ID=(\d{2,9})/i)||o.fos.match(/^(\d{2,9})$/)||[])[1]||'';o.daara=(o.daara.match(/land\.daara\.co\.kr\/article\/list\.php\?\S*?user_id=([A-Za-z0-9_.\-]{2,40})/i)||o.daara.match(/^([A-Za-z0-9_.\-]{2,40})$/)||[])[1]||'';return o;};
const save=o=>new Promise(r=>chrome.storage.sync.set({company:o},r));
const canEdit=()=>!LOCK||UNLOCKED;
function applyLock(){
  const ed=canEdit();setTimeout(()=>{try{autoDraw();}catch(e){}},0);
  for(const id of Object.keys(CF))$('#'+id).disabled=!ed;
  document.querySelectorAll('.cp,#cpsEtc').forEach(c=>{c.disabled=!ed;});
  $('#coSave').disabled=!ed;$('#exp').disabled=!ed;
  const b=$('#lockBox');
  if(!LOCK){b.innerHTML='<div><label for="p1">새 비밀번호</label><input id="p1" type="password" inputmode="numeric" autocomplete="new-password"><p class="sm mut hint">숫자 4~12자리</p></div><div><label for="p2">한 번 더</label><input id="p2" type="password" inputmode="numeric" autocomplete="new-password"></div><div class="full row"><button type="button" id="setPin" class="pri">비밀번호 정하기</button><span id="pinMsg" class="sm"></span></div>';
    $('#setPin').addEventListener('click',async()=>{const a=$('#p1').value.trim(),c=$('#p2').value.trim();if(!/^\d{4,12}$/.test(a)){$('#pinMsg').textContent='숫자 4~12자리로 정하세요.';return;}if(a!==c){$('#pinMsg').textContent='두 번 입력한 값이 다릅니다.';return;}LOCK=await makeLock(a);await saveLock(LOCK);await saveBoss(true);UNLOCKED=true;applyLock();$('#pinMsg2')&&($('#pinMsg2').textContent='비밀번호를 정했습니다. 지금은 잠금이 풀려 있습니다.');});}
  else if(!UNLOCKED){b.innerHTML='<div><label for="pu">대표 비밀번호</label><input id="pu" type="password" inputmode="numeric" autocomplete="current-password"></div><div class="row" style="align-items:end"><button type="button" id="unlock" class="pri">잠금 해제</button><span id="pinMsg" class="sm">회사 기준값이 잠겨 있습니다.</span></div>';
    const go=async()=>{if(await checkPin($('#pu').value.trim())){UNLOCKED=true;applyLock();}else $('#pinMsg').textContent='비밀번호가 맞지 않습니다.';};
    $('#unlock').addEventListener('click',go);$('#pu').addEventListener('keydown',e=>{if(e.key==='Enter')go();});}
  else{b.innerHTML='<div class="full row"><b>잠금 해제됨</b><button type="button" id="relock">다시 잠그기</button><button type="button" id="chg">비밀번호 바꾸기</button><span id="pinMsg2" class="sm"></span></div><div class="full"><label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" id="boss" style="width:auto;min-height:0"> 이 PC를 대표 PC로 쓰기 <span class="sm mut">(부동산뱅크 매물관리 화면에 "광고 일괄 점검" 상자 표시)</span></label></div><div id="chgBox" class="full" hidden><div class="row"><input id="n1" type="password" inputmode="numeric" placeholder="새 비밀번호" autocomplete="new-password"><input id="n2" type="password" inputmode="numeric" placeholder="한 번 더" autocomplete="new-password"><button type="button" id="chgGo">바꾸기</button></div></div>';
    $('#relock').addEventListener('click',()=>{UNLOCKED=false;applyLock();});
    loadBoss().then(v=>{$('#boss').checked=v;});loadLicBatch().then(lb=>{const w=$('#boss').closest('.full');if(w)w.hidden=!lb;});$('#boss').addEventListener('change',async()=>{await saveBoss($('#boss').checked);$('#pinMsg2').textContent=$('#boss').checked?'이 PC에서 일괄 점검 상자가 보입니다.':'이 PC에서는 일괄 점검 상자가 보이지 않습니다.';});
    $('#chg').addEventListener('click',()=>{$('#chgBox').hidden=false;});
    $('#chgGo').addEventListener('click',async()=>{const a=$('#n1').value.trim(),c=$('#n2').value.trim();if(!/^\d{4,12}$/.test(a)||a!==c){$('#pinMsg2').textContent='숫자 4~12자리, 두 번 같게 넣으세요.';return;}LOCK=await makeLock(a);await saveLock(LOCK);$('#chgBox').hidden=true;$('#pinMsg2').textContent='비밀번호를 바꿨습니다. 직원 PC에도 새 설정 코드를 다시 보내 주세요.';});}
}
Promise.all([loadCompany(),loadLock()]).then(([c,l])=>{CO=c;LOCK=l;fill();applyLock();});
loadMe().then(me=>{$('#me').value=me;});
$('#me').addEventListener('change',()=>chrome.storage.local.set({me:$('#me').value.trim()}));
$('#coForm').addEventListener('submit',async e=>{e.preventDefault();if(!canEdit()){$('#msg').textContent='대표 비밀번호로 잠금을 해제해야 바꿀 수 있습니다.';return;}CO=read();if(CO.license&&!/^BP(-[A-Z0-9]{4}){3}$/.test(CO.license)){$('#msg').textContent='사용 코드는 BP-ABCD-EFGH-JKLM 모양입니다. 다시 확인해 주세요.';$('#coLic').focus();return;}await save(CO);fill();$('#msg').textContent='저장했습니다.'+(CO.license?' 사용 코드는 검수 화면을 열 때 확인됩니다.':'');});
const enc=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))),dec=t=>JSON.parse(decodeURIComponent(escape(atob(t))));
$('#exp').addEventListener('click',async()=>{if(!canEdit())return;const o=Object.assign(read(),LOCK?{lock:LOCK}:{});const code='BALPUM2:'+enc(o);$('#code').value=code;try{await navigator.clipboard.writeText(code);$('#expMsg').textContent='코드를 복사했습니다. 직원에게 보내세요.';}catch(e){$('#expMsg').textContent='아래 코드를 직접 복사하세요.';}});
$('#imp').addEventListener('click',async()=>{const t=$('#code').value.trim();
  if(LOCK&&!UNLOCKED){$('#impMsg').textContent='이 PC는 잠겨 있습니다. 대표 비밀번호로 잠금을 해제한 뒤 가져오세요.';return;}
  try{const m=t.match(/^BALPUM([12]):(.+)$/s);if(!m)throw 0;const o=dec(m[2].trim());const c={};for(const k of Object.values(CF))if(typeof o[k]==='string')c[k]=o[k];
    CO=Object.assign({},DEFAULT_COMPANY,c);await save(CO);
    if(o.lock&&o.lock.salt&&o.lock.hash){LOCK={salt:String(o.lock.salt),hash:String(o.lock.hash)};await saveLock(LOCK);await saveBoss(false);UNLOCKED=false;}
    fill();applyLock();$('#impMsg').textContent='설정을 가져와 저장했습니다.'+(o.lock?' 대표 비밀번호 잠금도 적용됐습니다.':'');}
  catch(e){$('#impMsg').textContent='코드가 올바르지 않습니다.';}});
const hc=()=>loadHistory().then(h=>{$('#hN').textContent=h.length;});hc();
armButton($('#hClear'),'기록 전체 삭제','한 번 더 누르면 전부 삭제',()=>clearHistory().then(()=>{hc();$('#hMsg').textContent='검수 기록을 모두 지웠습니다.';}));

/* 다른 플랫폼·블로그 읽기 허용 (2.5.0, optional_host_permissions) */
const READS=[{n:'직방',o:['https://www.zigbang.com/*']},{n:'다방',o:['https://www.dabangapp.com/*']},{n:'피터팬',o:['https://www.peterpanz.com/*']},{n:'네이버 블로그',o:['https://blog.naver.com/*','https://m.blog.naver.com/*']},{n:'산업부동산',o:['https://land.daara.co.kr/*']}];
async function readDraw(){const b=$('#readBox');if(!b)return;const st=await Promise.all(READS.map(r=>chrome.permissions.contains({origins:r.o}).catch(()=>false)));
  b.innerHTML='<div class="full">'+READS.map((r,i)=>'<div class="row" style="margin:4px 0;gap:10px;align-items:center"><b style="min-width:7em;white-space:nowrap">'+r.n+'</b>'+(st[i]?'<span class="sm">허용됨</span> <button type="button" class="x" data-off="'+i+'" style="white-space:nowrap">허용 끄기</button>':'<button type="button" data-on="'+i+'" style="white-space:nowrap">읽기 허용</button>')+'</div>').join('')+(st.every(Boolean)?'':'<p class="sm mut" style="margin:6px 0 0"><button type="button" id="readAll" style="white-space:nowrap">모두 허용</button></p>')+'</div>';
  b.querySelectorAll('[data-on]').forEach(x=>x.addEventListener('click',()=>chrome.permissions.request({origins:READS[+x.dataset.on].o},()=>readDraw())));
  b.querySelectorAll('[data-off]').forEach(x=>x.addEventListener('click',()=>chrome.permissions.remove({origins:READS[+x.dataset.off].o},()=>readDraw())));
  const a=$('#readAll');if(a)a.addEventListener('click',()=>chrome.permissions.request({origins:READS.flatMap(r=>r.o)},()=>readDraw()));}
readDraw();
/* 매일 자동 점검 (2.5.0) — 대표 PC + 일괄 점검이 켜진 사용 코드에서만 보임. 바꾸려면 잠금 해제 */
{const sel=$('#autoAt');for(let h=6;h<=22;h++)for(const m of ['00','30']){const v=String(h).padStart(2,'0')+':'+m;sel.insertAdjacentHTML('beforeend','<option value="'+v+'">'+(h<12?'오전 ':'오후 ')+(h>12?h-12:h)+':'+m+'</option>');}sel.value='09:00';}
const autoGet=()=>new Promise(r=>chrome.storage.local.get(['auto'],x=>r((x&&x.auto)||{})));
const autoPut=a=>new Promise(r=>chrome.storage.local.set({auto:a},r));
async function autoDraw(){const [boss,lb]=await Promise.all([loadBoss(),loadLicBatch()]);const sec=$('#auto');sec.hidden=!(boss&&lb);if(sec.hidden)return;
  const a=await autoGet();$('#autoOn').checked=!!a.on;if(a.at)$('#autoAt').value=a.at;$('#autoNoti').checked=await chrome.permissions.contains({permissions:['notifications']}).catch(()=>false);
  const ed=canEdit();['#autoOn','#autoAt','#autoNoti'].forEach(id=>{$(id).disabled=!ed;});$('#autoMsg').textContent=ed?'':'바꾸려면 위 "대표 비밀번호"에서 잠금을 해제하세요.';
  const r=a.result;const p=n=>String(n).padStart(2,'0');const dt=t=>{const d=new Date(t);return (d.getMonth()+1)+'월 '+d.getDate()+'일 '+p(d.getHours())+':'+p(d.getMinutes());};
  $('#autoLast').textContent=r?'마지막 자동 점검: '+dt(r.at)+' — '+(r.err?'멈춤('+(r.msg||r.err)+')':'매물 '+r.n+'건 · 위반 '+r.v+'건(새로 생김 '+r.nv+'건) · 확인 '+r.w+'건'):(a.on?'아직 자동 점검을 하지 않았습니다.':'');}
const autoSave=async()=>{if(!canEdit())return autoDraw();const a=await autoGet();a.on=$('#autoOn').checked;a.at=$('#autoAt').value;if(!a.on)delete a.last;else{const d=new Date(Date.now()+9*3600*1000);if(d.toISOString().slice(11,16)>=a.at)a.last=d.toISOString().slice(0,10);}await autoPut(a);
  $('#autoMsg').textContent=a.on?'켰습니다. 매일 '+$('#autoAt').selectedOptions[0].textContent+'부터 크롬이 켜져 있을 때 한 번 점검합니다(오늘 시각이 이미 지났으면 내일부터).':'껐습니다.';};
$('#autoOn').addEventListener('change',autoSave);$('#autoAt').addEventListener('change',autoSave);
$('#autoNoti').addEventListener('change',()=>{if(!canEdit())return autoDraw();if($('#autoNoti').checked)chrome.permissions.request({permissions:['notifications']},ok=>{$('#autoNoti').checked=!!ok;});else chrome.permissions.remove({permissions:['notifications']},()=>{});});
autoDraw();
}
