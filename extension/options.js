{
const $=s=>document.querySelector(s);
const CF={coLic:'license',coName:'name',coCeo:'ceo',coReg:'regno',coPh:'phones',coAddr:'addr',coAg:'agents',coAs:'assistants',coDg:'daangn',coCps:'cps',coBld:'bldKey',coVw:'vwKey',coSv:'serve',coFos:'fos',coDa:'daara',coNv:'naver'};
const APP='https://balpum79-code.github.io/balpum/';
$('#cpsBox').innerHTML=AD_COMPANIES.map((n,i)=>'<label><input type="checkbox" class="cp" value="'+n+'" id="cp'+i+'"> '+n+'</label>').join('');
/* 고른 광고업체의 홈 주소 칸만 보임(값이 있으면 그대로 보임) — 설정에는 꼭 필요한 칸만 */
const homeVis=()=>{const v=[...document.querySelectorAll('.cp:checked')].map(c=>c.value);document.querySelectorAll('[data-cp]').forEach(d=>{const inp=d.querySelector('input');d.hidden=!(v.includes(d.dataset.cp)||(inp&&inp.value.trim()));});};
document.addEventListener('change',e=>{if(e.target&&e.target.classList&&e.target.classList.contains('cp'))homeVis();});
const cpsFill=()=>{const v=companyCps(CO);document.querySelectorAll('.cp').forEach(c=>{c.checked=v.includes(c.value);});$('#cpsEtc').value=v.filter(x=>!AD_COMPANIES.includes(x)).join(', ');linkDraw();homeVis();};
const cpsRead=()=>{const v=[...document.querySelectorAll('.cp:checked')].map(c=>c.value).concat($('#cpsEtc').value.split(/[,，]/).map(x=>x.trim()).filter(x=>x&&x!=='-'));$('#coCps').value=v.length?[...new Set(v)].join(','):'-';}; /* 하나도 안 고르면 '-'(고른 업체 없음) — 비워 두면 예전 설정처럼 부동산뱅크로 보기 때문 */
/* 업체 연결(사이트 읽기 허용) — 연결 정보는 웹(adapters.json)에서 받아 재설치 없이 늘어남 */
let ADP=null;
async function linkDraw(){try{if(!ADP)ADP=(await fetch(APP+'adapters.json',{cache:'no-store'}).then(r=>r.json())).adapters||[];}catch(e){ADP=[];}
  const sel=companyCps(CO);const need=[];for(const a of ADP){if(!sel.includes(a.name)||!Array.isArray(a.origins)||!a.origins.length)continue;let has=false;try{has=await chrome.permissions.contains({origins:a.origins});}catch(e){continue;}need.push({a,has});}
  const b=$('#linkBox');b.hidden=!need.length;if(!need.length)return;
  b.innerHTML='<p class="sm" style="margin:0 0 6px"><b>업체 연결</b> — 매물번호로 검수하려면 그 업체 사이트를 읽도록 한 번 허용해 주세요.</p>'+need.map((x,i)=>'<div class="row" style="margin:4px 0"><b style="min-width:7em">'+x.a.name+'</b>'+(x.has?'<span class="sm">연결됨</span>':'<button type="button" data-i="'+i+'">연결 허용</button>')+'</div>').join('');
  b.querySelectorAll('button[data-i]').forEach(btn=>btn.addEventListener('click',()=>{const x=need[+btn.dataset.i];chrome.permissions.request({origins:x.a.origins},()=>linkDraw());}));}
let CO={},LOCK=null,UNLOCKED=false,PINV='',REMOTE='';/* PINV: 이 화면에서 잠금 해제·정한 대표 비밀번호(메모리에만), REMOTE: 모든 PC 공통 설정(저장소) 상태 yes|none|err|off */
const PE={ag:peInit($('#coAg')),as:peInit($('#coAs'),{phoneOptional:true})}; /* 이름·번호 따로(2.6.2) */
async function keyFolds(){const m=await new Promise(r=>chrome.storage.local.get('keyOk',x=>r((x&&x.keyOk)||{})));for(const [id,k] of [['coBld','bld'],['coVw','vw']]){const inp=$('#'+id);const h=await keyHash(inp.value);keyFold(inp,h&&m[k]&&m[k].h===h?m[k]:null);}}
const fill=()=>{for(const[id,k]of Object.entries(CF))$('#'+id).value=CO[k]||'';$('#emptyWarn').hidden=!companyEmpty(CO);cpsFill();PE.ag.load();PE.as.load();keyFolds();};
const read=()=>{cpsRead();const o={};for(const[id,k]of Object.entries(CF))o[k]=$('#'+id).value.trim();o.license=o.license.toUpperCase().replace(/\s+/g,'');const dg=(o.daangn.match(/biz-profiles\/(\d+)/)||o.daangn.match(/^(\d{3,10})$/)||[])[1];o.daangn=dg||'';o.serve=(o.serve.replace(/^https?:\/\//,'').match(/^([\w-]{3,40})\.serve\.co\.kr/)||o.serve.match(/[?&]bi=([\w-]{3,40})/)||o.serve.match(/^([\w-]{3,40})$/)||[])[1]||'';if(o.serve==='www')o.serve='';o.naver=(o.naver.match(/land\.naver\.com\/realtors\/([\w-]{4,40})/i)||o.naver.match(/^([\w-]{6,40})$/)||[])[1]||'';o.fos=(o.fos.match(/sale_list_agency\.php\?\S*?PK_ID=(\d{2,9})/i)||o.fos.match(/^(\d{2,9})$/)||[])[1]||'';o.daara=(o.daara.match(/land\.daara\.co\.kr\/article\/list\.php\?\S*?user_id=([A-Za-z0-9_.\-]{2,40})/i)||o.daara.match(/^([A-Za-z0-9_.\-]{2,40})$/)||[])[1]||'';o.vwKey=String(o.vwKey||'').replace(/\s+/g,'').toUpperCase();return o;};
const save=o=>new Promise(r=>chrome.storage.sync.set({company:o},r));
const canEdit=()=>!LOCK||UNLOCKED;
function applyLock(){
  const ed=canEdit();setTimeout(()=>{try{autoDraw();}catch(e){}},0);
  for(const id of Object.keys(CF))$('#'+id).disabled=!ed;
  document.querySelectorAll('.pe input,.pe button,.kfold button').forEach(c=>{c.disabled=!ed;});
  document.querySelectorAll('.cp,#cpsEtc').forEach(c=>{c.disabled=!ed;});
  $('#coSave').disabled=!ed;
  const b=$('#lockBox');
  if(!LOCK){b.innerHTML='<div><label for="p1">새 비밀번호</label><input id="p1" type="password" inputmode="numeric" autocomplete="new-password"><p class="sm mut hint">숫자 4~12자리</p></div><div><label for="p2">한 번 더</label><input id="p2" type="password" inputmode="numeric" autocomplete="new-password"></div><div class="full row"><button type="button" id="setPin" class="pri">비밀번호 정하기</button><span id="pinMsg" class="sm"></span></div>';
    $('#setPin').addEventListener('click',async()=>{const a=$('#p1').value.trim(),c=$('#p2').value.trim();if(!/^\d{4,12}$/.test(a)){$('#pinMsg').textContent='숫자 4~12자리로 정하세요.';return;}if(a!==c){$('#pinMsg').textContent='두 번 입력한 값이 다릅니다.';return;}LOCK=await makeLock(a);await saveLock(LOCK);await saveBoss(true);UNLOCKED=true;PINV=a;applyLock();ofDraw();$('#pinMsg2')&&($('#pinMsg2').textContent='비밀번호를 정했습니다. 지금은 잠금이 풀려 있습니다.');});}
  else if(!UNLOCKED){b.innerHTML='<div><label for="pu">대표 비밀번호</label><input id="pu" type="password" inputmode="numeric" autocomplete="current-password"></div><div class="row" style="align-items:end"><button type="button" id="unlock" class="pri">잠금 해제</button><span id="pinMsg" class="sm">회사 기준값이 잠겨 있습니다.</span></div>';
    const go=async()=>{const v=$('#pu').value.trim();if(await checkPin(v)){UNLOCKED=true;PINV=v;applyLock();ofDraw();}else $('#pinMsg').textContent='비밀번호가 맞지 않습니다.';};
    $('#unlock').addEventListener('click',go);$('#pu').addEventListener('keydown',e=>{if(e.key==='Enter')go();});}
  else{b.innerHTML='<div class="full row"><b>잠금 해제됨</b><button type="button" id="relock">다시 잠그기</button><button type="button" id="chg">비밀번호 바꾸기</button><span id="pinMsg2" class="sm"></span></div><div class="full"><label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" id="boss" style="width:auto;min-height:0"> 이 PC를 대표 PC로 쓰기 <span class="sm mut">(부동산뱅크 매물관리 화면에 "광고 일괄 점검" 상자 표시)</span></label></div><div id="chgBox" class="full" hidden><div class="row"><input id="n1" type="password" inputmode="numeric" placeholder="새 비밀번호" autocomplete="new-password"><input id="n2" type="password" inputmode="numeric" placeholder="한 번 더" autocomplete="new-password"><button type="button" id="chgGo">바꾸기</button></div></div>';
    $('#relock').addEventListener('click',()=>{UNLOCKED=false;PINV='';applyLock();ofDraw();});
    loadBoss().then(v=>{$('#boss').checked=v;});loadLicBatch().then(lb=>{const w=$('#boss').closest('.full');if(w)w.hidden=!lb;});$('#boss').addEventListener('change',async()=>{await saveBoss($('#boss').checked);$('#pinMsg2').textContent=$('#boss').checked?'이 PC에서 일괄 점검 상자가 보입니다.':'이 PC에서는 일괄 점검 상자가 보이지 않습니다.';});
    $('#chg').addEventListener('click',()=>{$('#chgBox').hidden=false;});
    $('#chgGo').addEventListener('click',async()=>{const a=$('#n1').value.trim(),c=$('#n2').value.trim();if(!/^\d{4,12}$/.test(a)||a!==c){$('#pinMsg2').textContent='숫자 4~12자리, 두 번 같게 넣으세요.';return;}const prev=PINV;LOCK=await makeLock(a);await saveLock(LOCK);PINV=a;$('#chgBox').hidden=true;$('#pinMsg2').textContent='비밀번호를 바꿨습니다.';if(REMOTE==='yes'&&prev&&typeof officePut==='function'){const r=await officePut(CO.license,prev,CO,a);$('#pinMsg2').textContent=r.ok?'비밀번호를 바꿨습니다. 모든 PC 공통 설정의 비밀번호도 함께 바꿨습니다.':'비밀번호를 바꿨습니다. 모든 PC 공통 설정은 회사 기준값을 저장할 때 새 비밀번호로 맞춥니다.';}});}
}
Promise.all([loadCompany(),loadLock()]).then(([c,l])=>{CO=c;LOCK=l;fill();applyLock();ofLoad();});
/* 회사 기준값 = 모든 PC 공통(2.5.3): 사용 코드가 있으면 저장소(office.js, 대표님 구글 시트)의 값을 불러와 보여 주고, 저장하면 저장소와 이 PC에 함께 저장 */
const ofDate=t=>{const m=String(t||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?(+m[2])+'월 '+(+m[3])+'일':'';};
function ofDraw(){const st=$('#ofState');const code=ofNorm(CO.license||'');
  st.textContent=!officeOn()?'':!code?'사용 코드를 넣으면 모든 PC 공통으로 씁니다.':REMOTE==='yes'?'모든 PC 공통 값을 불러왔습니다'+(CO._at?' ('+ofDate(CO._at)+' 저장)':'')+'.':REMOTE==='none'?'아직 모든 PC 공통 값이 없습니다. 저장하면 만들어집니다.':REMOTE==='err'?'모든 PC 공통 값을 불러오지 못했습니다(인터넷 확인 후 새로고침).':'';
  $('#pinRow').hidden=!(officeOn()&&code&&!PINV&&REMOTE==='yes'&&canEdit());}
async function ofLoad(){const code=ofNorm(CO.license||'');if(!officeOn()||!code){REMOTE='off';ofDraw();return;}
  $('#ofState').textContent='모든 PC 공통 값을 불러오는 중…';const r=await officeGet(code,12000);
  if(r.data){REMOTE='yes';const keep=CO.license;Object.assign(CO,r.data,{license:keep});Object.defineProperty(CO,'_at',{value:r.at,enumerable:false,configurable:true,writable:true});fill();await save(CO);}
  else REMOTE=r.none?'none':'err';ofDraw();}
loadMe().then(me=>{$('#me').value=me;});
$('#me').addEventListener('change',()=>chrome.storage.local.set({me:$('#me').value.trim()}));
$('#coForm').addEventListener('submit',async e=>{e.preventDefault();const msg=t=>{$('#msg').textContent=t;};
  if(!canEdit()){msg('대표 비밀번호로 잠금을 해제해야 바꿀 수 있습니다.');return;}
  const N=read();if(N.license&&!/^BP(-[A-Z0-9]{4}){3}$/.test(N.license)){msg('사용 코드는 BP-ABCD-EFGH-JKLM 모양입니다. 다시 확인해 주세요.');$('#coLic').focus();return;}
  if(N.vwKey&&!/^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/.test(N.vwKey)){msg('브이월드 인증키 모양(1A2B3C4D-…)이 아닙니다. 다시 확인해 주세요.');$('#coVw').focus();return;}
  const codeChanged=ofNorm(N.license)!==ofNorm(CO.license);
  if(!officeOn()||!N.license){CO=N;await save(CO);fill();msg('이 PC에 저장했습니다.'+(N.license?'':' 사용 코드를 넣으면 모든 PC에 반영됩니다.'));return;}
  if(codeChanged){CO=N;await save(CO);fill();msg('사용 코드를 저장했습니다. 모든 PC 공통 값을 불러옵니다…');await ofLoad();msg(REMOTE==='yes'?'사용 코드를 저장하고 모든 PC 공통 값을 불러왔습니다.':'사용 코드를 저장했습니다.');return;}
  if(!N.name){msg('중개사무소 명칭을 넣어 주세요.');$('#coName').focus();return;}
  let pin=PINV||$('#pinSave').value.trim();
  if(!pin){if(REMOTE!=='yes'&&!LOCK){msg('먼저 위 "대표 비밀번호"를 정해 주세요. 그 비밀번호로 모든 PC 공통 값을 저장합니다.');$('#lockBox').scrollIntoView({block:'center'});return;}
    $('#pinRow').hidden=false;$('#pinSave').focus();msg('모든 PC에 반영하려면 대표 비밀번호를 넣고 다시 누르세요.');return;}
  $('#coSave').disabled=true;msg('모든 PC에 저장하는 중… (처음엔 20초쯤 걸릴 수 있습니다)');
  let r=await officePut(N.license,pin,N);
  if(!r.ok&&r.err==='AUTH'&&PINV){const old=$('#pinOld').value;
    if(old)r=await officePut(N.license,old,N,PINV);
    if(!r.ok&&r.err==='AUTH'){$('#coSave').disabled=false;$('#oldRow').hidden=false;$('#pinOld').focus();msg(old?'예전 비밀번호도 맞지 않습니다.':'모든 PC 공통 값의 비밀번호가 대표 비밀번호와 다릅니다. 예전에 정한 사무소 설정 비밀번호를 넣고 다시 누르면 대표 비밀번호로 맞춥니다.');return;}}
  $('#coSave').disabled=false;
  if(r.ok){CO=N;await save(CO);REMOTE='yes';PINV=PINV||pin;$('#pinSave').value='';$('#pinOld').value='';$('#oldRow').hidden=true;fill();ofDraw();msg('저장했습니다. 이 사무소의 모든 PC에 반영됩니다(각 PC에서 검수 화면을 새로 열 때).');}
  else msg(r.err==='AUTH'?'대표 비밀번호가 맞지 않습니다.':r.err==='LOCKED'?'비밀번호를 여러 번 틀려 1시간 동안 저장할 수 없습니다.':r.err==='NET'?'저장소에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.':'저장하지 못했습니다('+r.err+').');});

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
  const ed=canEdit();['#autoOn','#autoAt','#autoNoti'].forEach(id=>{$(id).disabled=!ed;});if(typeof ntLoad==='function')ntLoad();$('#autoMsg').textContent=ed?'':'바꾸려면 위 "대표 비밀번호"에서 잠금을 해제하세요.';
  const r=a.result;const p=n=>String(n).padStart(2,'0');const dt=t=>{const d=new Date(t);return (d.getMonth()+1)+'월 '+d.getDate()+'일 '+p(d.getHours())+':'+p(d.getMinutes());};
  $('#autoLast').textContent=r?'마지막 자동 점검: '+dt(r.at)+' — '+(r.err?'멈춤('+(r.msg||r.err)+')':'매물 '+r.n+'건 · 위반 '+r.v+'건(새로 생김 '+r.nv+'건) · 확인 '+r.w+'건'):(a.on?'아직 자동 점검을 하지 않았습니다.':'');}
const autoSave=async()=>{if(!canEdit())return autoDraw();const a=await autoGet();a.on=$('#autoOn').checked;a.at=$('#autoAt').value;if(!a.on)delete a.last;else{const d=new Date(Date.now()+9*3600*1000);if(d.toISOString().slice(11,16)>=a.at)a.last=d.toISOString().slice(0,10);}await autoPut(a);
  $('#autoMsg').textContent=a.on?'켰습니다. 매일 '+$('#autoAt').selectedOptions[0].textContent+'부터 크롬이 켜져 있을 때 한 번 점검합니다(오늘 시각이 이미 지났으면 내일부터).':'껐습니다.';};
$('#autoOn').addEventListener('change',autoSave);
/* 휴대폰으로 결과 받기(메일·카카오톡, 2.5.7) — 저장소(대표님 구글 Apps Script)에 사무소별로 보관, 대표 비밀번호(잠금 해제한 값)로 바꿈 */
let NT=null;const ntMsg=(t,err)=>{const m=$('#ntMsg');m.textContent=t||'';m.style.color=err?'var(--red,#c62828)':'';};
const ntPick=()=>({mail:$('#ntMail').checked,kakao:$('#ntKakao').checked});
function ntVis(){const p=ntPick();$('#ntMailRow').hidden=!p.mail;$('#ntKakaoRow').hidden=!p.kakao&&!(NT&&NT.kakao);}
function ntShow(v){NT=v;$('#ntMail').checked=!!v.mail_on;$('#ntKakao').checked=!!v.kakao_on;$('#ntAddr').value=v.mail||'';
  $('#ntKst').textContent=v.kakao?'✓ 연결됨':(v.kgone?'연결이 풀렸습니다':'연결 안 됨');$('#ntKst').style.color=v.kakao?'#1b7f3b':v.kgone?'#c62828':'';
  $('#ntKgo').textContent=v.kakao?'다시 연결':'카카오톡 연결';$('#ntKgo').disabled=!v.kready;$('#ntKdel').hidden=!v.kakao;$('#ntKakao').disabled=!v.kready&&!v.kakao_on;ntVis();}
function ntReady(){const code=ofNorm(CO.license||'');
  if(typeof nfBoss!=='function'||!officeOn()||!code){ntMsg('사용 코드를 넣으면 쓸 수 있습니다.');return '';}
  if(!PINV){ntMsg(LOCK?'바꾸려면 위 "대표 비밀번호"에서 잠금을 해제하세요.':'먼저 위 "대표 비밀번호"를 정하고 회사 기준값을 저장해 주세요.');return '';}
  return code;}
async function ntLoad(){const box=$('#ntBox');if(!box||$('#auto').hidden)return;const ed=!!PINV;
  ['#ntMail','#ntKakao','#ntAddr','#ntKgo','#ntKdel','#ntSave','#ntTest'].forEach(id=>{$(id).disabled=!ed;});
  const code=ntReady();if(!code)return;ntMsg('불러오는 중…');
  const r=await nfBoss('nget',code,PINV);if(!r||!r.ok){ntMsg(nfErrText(r&&r.err),true);return;}ntShow(r);ntMsg('');}
$('#ntMail').addEventListener('change',ntVis);$('#ntKakao').addEventListener('change',ntVis);
$('#ntSave').addEventListener('click',async()=>{const code=ntReady();if(!code||!NT)return;const p=ntPick(),mail=$('#ntAddr').value.trim();
  if(p.mail&&!mail){$('#ntAddr').focus();ntMsg('메일 주소를 넣어 주세요.',true);return;}
  if(p.kakao&&!NT.kakao){ntMsg('카카오톡은 먼저 "카카오톡 연결"을 눌러 연결해 주세요.',true);return;}
  $('#ntSave').disabled=true;ntMsg('저장하는 중…');
  const r=await nfBoss('nset',code,PINV,{mail_on:p.mail,kakao_on:p.kakao,mail});$('#ntSave').disabled=false;
  if(!r||!r.ok){ntMsg(nfErrText(r&&r.err),true);return;}ntShow(r);
  ntMsg(!p.mail&&!p.kakao?'저장했습니다 — 휴대폰으로 받지 않습니다.':'저장했습니다 — 자동 점검이 끝나면 '+(p.mail&&p.kakao?'메일과 카카오톡으로':p.mail?'메일로':'카카오톡으로')+' 보냅니다.'+(p.kakao&&!p.mail?' 카카오톡은 나와의 채팅이라 알림이 울리지 않습니다.':''));});
$('#ntTest').addEventListener('click',async()=>{const code=ntReady();if(!code||!NT)return;$('#ntTest').disabled=true;ntMsg('보내는 중…');
  const r=await nfBoss('ntest',code,PINV);$('#ntTest').disabled=false;
  if(r&&r.ok)ntMsg('보냈습니다. '+(r.via||[]).map(v=>v==='kakao'?'카카오톡 "나와의 채팅"':'메일함').join('과 ')+'을 확인해 주세요.'+(r.part?' (일부는 보내지 못했습니다 — '+nfErrText(r.part)+')':''),!!r.part);
  else ntMsg(nfErrText(r&&r.err),true);});
$('#ntKgo').addEventListener('click',async()=>{const code=ntReady();if(!code||!NT)return;const p=ntPick(),mail=$('#ntAddr').value.trim();
  if(p.mail&&!mail){$('#ntAddr').focus();ntMsg('메일도 받으려면 메일 주소를 넣어 주세요.',true);return;}
  $('#ntKgo').disabled=true;ntMsg('카카오 로그인 창을 여는 중…');
  if(p.mail!==!!NT.mail_on||mail!==(NT.mail||'')){const s=await nfBoss('nset',code,PINV,{mail_on:p.mail,kakao_on:!!(NT.kakao&&NT.kakao_on),mail});if(!s||!s.ok){$('#ntKgo').disabled=false;ntMsg(nfErrText(s&&s.err),true);return;}ntShow(s);}
  const r=await nfBoss('kstart',code,PINV);$('#ntKgo').disabled=false;
  if(r&&r.ok&&/^https:\/\/kauth\.kakao\.com\//.test(r.url||'')){chrome.tabs.create({url:r.url});ntMsg('새 탭에서 카카오 로그인 → "카카오톡 메시지 전송" 동의를 하고, "연결했습니다"가 나오면 이 화면으로 돌아오세요.');}
  else ntMsg(nfErrText(r&&r.err),true);});
$('#ntKdel').addEventListener('click',async()=>{const code=ntReady();if(!code||!confirm('카카오톡 연결을 끊을까요?'))return;
  const r=await nfBoss('kdel',code,PINV);if(r&&r.ok){ntShow(r);ntMsg('카카오톡 연결을 끊었습니다.');}else ntMsg(nfErrText(r&&r.err),true);});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&NT&&PINV)ntLoad();});$('#autoAt').addEventListener('change',autoSave);
$('#autoNoti').addEventListener('change',()=>{if(!canEdit())return autoDraw();if($('#autoNoti').checked)chrome.permissions.request({permissions:['notifications']},ok=>{$('#autoNoti').checked=!!ok;});else chrome.permissions.remove({permissions:['notifications']},()=>{});});
autoDraw();
}
