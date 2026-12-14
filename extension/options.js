{
const $=s=>document.querySelector(s);
const CF={coLic:'license',coName:'name',coCeo:'ceo',coReg:'regno',coPh:'phones',coAddr:'addr',coAg:'agents',coAs:'assistants',coDg:'daangn',coCps:'cps',coBld:'bldKey',coSv:'serve',coFos:'fos',coNv:'naver'};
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
const fill=()=>{for(const[id,k]of Object.entries(CF))$('#'+id).value=CO[k]||'';$('#emptyWarn').hidden=!companyEmpty(CO);const fb=$('#nvFillBox');if(fb&&companyEmpty(CO))fb.open=true;cpsFill();}; /* 회사 정보가 비었을 때만 자동 채우기 상자를 펼쳐 둠 */
const read=()=>{cpsRead();const o={};for(const[id,k]of Object.entries(CF))o[k]=$('#'+id).value.trim();o.license=o.license.toUpperCase().replace(/\s+/g,'');const dg=(o.daangn.match(/biz-profiles\/(\d+)/)||o.daangn.match(/^(\d{3,10})$/)||[])[1];o.daangn=dg||'';o.serve=(o.serve.replace(/^https?:\/\//,'').match(/^([\w-]{3,40})\.serve\.co\.kr/)||o.serve.match(/[?&]bi=([\w-]{3,40})/)||o.serve.match(/^([\w-]{3,40})$/)||[])[1]||'';if(o.serve==='www')o.serve='';o.naver=(o.naver.match(/land\.naver\.com\/realtors\/([\w-]{4,40})/i)||o.naver.match(/^([\w-]{6,40})$/)||[])[1]||'';o.fos=(o.fos.match(/sale_list_agency\.php\?\S*?PK_ID=(\d{2,9})/i)||o.fos.match(/^(\d{2,9})$/)||[])[1]||'';return o;};
const save=o=>new Promise(r=>chrome.storage.sync.set({company:o},r));
const canEdit=()=>!LOCK||UNLOCKED;
function applyLock(){
  const ed=canEdit();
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
    loadBoss().then(v=>{$('#boss').checked=v;});loadLicBatch().then(lb=>{const w=$('#boss').closest('.full');if(w)w.hidden=!lb;const nr=$('#coNvRow');if(nr)nr.hidden=!lb;});$('#boss').addEventListener('change',async()=>{await saveBoss($('#boss').checked);$('#pinMsg2').textContent=$('#boss').checked?'이 PC에서 일괄 점검 상자가 보입니다.':'이 PC에서는 일괄 점검 상자가 보이지 않습니다.';});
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
/* 네이버 매물 1건 → 중개사무소 정보(명칭·대표·전화·소재지·등록번호)로 회사 기준값 채우기. 저장은 사람이 확인 후 */
function nvOfficeParse(lines){const L=(lines||[]).map(x=>String(x).replace(/\s+/g,' ').trim()).filter(Boolean);
  const NO=/^(인쇄하기|상세보기|더보기|도움말|공유하기|응답률.*|평균 응답.*|전화|위치|문자|채팅)$/;
  let iO=-1;for(let i=L.length-1;i>=0;i--)if(L[i]==='중개소'){iO=i;break;}if(iO<0)return null;
  let iE=L.length;for(let i=iO+1;i<L.length;i++)if(/^(중개 보수|중개사 매물|전화\/문자 상담|채팅 상담|세금|관리비)$/.test(L[i])){iE=i;break;}
  const B=L.slice(iO+1,iE);const val=k=>{const i=B.indexOf(k);if(i<0)return '';const v=[];for(let j=i+1;j<B.length&&!/^(전화|위치|등록번호|대표)$/.test(B[j]);j++)if(!NO.test(B[j]))v.push(B[j]);return v.join(' ');};
  const head=B.slice(0,4).filter(l=>!NO.test(l));const name=head.find(l=>/공인중개사|중개사무소|부동산|중개법인|중개인|컨설팅/.test(l))||'';
  const ceo=val('대표')||head.find(l=>l!==name&&/^[가-힣]{2,5}$/.test(l))||'';
  const tel=(val('전화').match(/0\d{1,2}-?\d{3,4}-?\d{4}/g)||[]).join(', ');const addr=val('위치');const reg=(val('등록번호').match(/[\d-]{8,}/)||[''])[0];
  return {name,ceo,tel,addr,reg};}
function addrWords(a){a=String(a||'');const w=[];const r=a.match(/([가-힣\d]+(?:로|길)\s*\d+(?:-\d+)?)/);if(r)w.push(r[1].replace(/\s+/g,' '));const j=a.match(/([가-힣]+\d*동)\s+(\d+(?:-\d+)?)/);if(j)w.push(j[1]+' '+j[2]);return w.join(', ');}
$('#nvFill').addEventListener('click',()=>{const v=$('#nvFillNo').value.trim();const no=(v.match(/(?:articles?\/|articleNo=|article\/info\/)(\d{8,12})/)||v.match(/^(\d{8,12})$/)||[])[1];const m=$('#nvFillMsg');
  if(!no){m.textContent='네이버 매물번호(10자리)나 매물 링크를 넣어 주세요.';return;}
  if(!canEdit()){m.textContent='대표 비밀번호로 잠금을 해제한 뒤 채울 수 있습니다.';return;}
  const b=$('#nvFill');b.disabled=true;m.textContent='네이버 매물 화면을 읽는 중… (네이버 창이 잠깐 열립니다)';
  chrome.runtime.sendMessage({nvOfficeFill:no},r=>{b.disabled=false;
    if(chrome.runtime.lastError||!r||!r.ok){const e=(r&&r.error)||'';m.textContent=e==='BLOCKED'?'네이버가 잠시 자동 접근을 막았습니다. 네이버 창에서 직접 풀고 몇 분 뒤 다시 누르세요.':e==='GONE'?'삭제됐거나 노출이 끝난 매물입니다. 다른 매물번호로 해 보세요.':'네이버 매물 화면을 읽지 못했습니다. 번호를 확인하고 다시 눌러 주세요.';return;}
    const o=nvOfficeParse(r.lines);if(!o||!o.name){m.textContent='매물 화면에서 중개사무소 정보를 찾지 못했습니다. 직접 넣어 주세요.';return;}
    const set=(id,val)=>{if(val)$('#'+id).value=val;};set('coName',o.name);set('coCeo',o.ceo);set('coReg',o.reg);set('coPh',o.tel);set('coAddr',addrWords(o.addr));if(r.realtor)set('coNv','https://fin.land.naver.com/realtors/'+r.realtor);
    m.textContent='채웠습니다: '+[o.name,o.ceo,o.reg].filter(Boolean).join(' · ')+'. 등록증과 같은지 확인하고 아래 저장을 누르세요.';});});
const hc=()=>loadHistory().then(h=>{$('#hN').textContent=h.length;});hc();
armButton($('#hClear'),'기록 전체 삭제','한 번 더 누르면 전부 삭제',()=>clearHistory().then(()=>{hc();$('#hMsg').textContent='검수 기록을 모두 지웠습니다.';}));
}
