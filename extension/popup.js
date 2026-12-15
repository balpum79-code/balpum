{
const APP='https://balpum79-code.github.io/balpum/';
const $=s=>document.querySelector(s);
try{const v=document.getElementById('ver');if(v)v.textContent='v'+chrome.runtime.getManifest().version;}catch(e){}
const H=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const open=(path)=>{chrome.tabs.create({url:APP+(path||'')});window.close();};
/* 번호 칸: 네이버 매물번호(10자리)·업체 매물번호·매물 링크 — 업체 판별은 검수 화면이 함 */
$('#f').addEventListener('submit',e=>{e.preventDefault();const v=$('#no').value.trim();const d=v.replace(/\D/g,'');const link=/https?:\/\//.test(v)||/(land\.naver|daangn|neonet|serve\.co|rfine|mk\.co|zigbang|dabangapp|peterpanz|blog\.naver|daara)\./.test(v);if(!link&&d.length<6){$('#pageMsg').hidden=false;$('#pageMsg').textContent=v?'매물번호는 6자리 이상입니다. 네이버 매물번호는 10자리예요.':'매물번호나 매물 링크를 넣어 주세요.';$('#no').focus();return;}open('?no='+encodeURIComponent(link?v:d));});
$('#newtab').addEventListener('click',e=>{e.preventDefault();open('');});
$('#kb').addEventListener('click',e=>{e.preventDefault();open('kb.html');});
$('#batch').addEventListener('click',e=>{e.preventDefault();open('batch.html');});
$('#office').addEventListener('click',e=>{e.preventDefault();open('office.html');}); /* 사무소 설정(대표가 저장 → 같은 사용 코드의 모든 PC에 반영, 2.5.2) */
Promise.all([loadBoss(),loadLicBatch()]).then(([v,lb])=>{$('#batch').hidden=!(v&&lb);}); /* 대표 PC + 일괄 점검이 켜진 사용 코드일 때만 */
$('#opt').addEventListener('click',e=>{e.preventDefault();chrome.runtime.openOptionsPage();window.close();});
$('#page').addEventListener('click',()=>{const b=$('#page');b.disabled=true;b.textContent='화면 읽는 중…';
  try{chrome.runtime.sendMessage({grabActive:true},r=>{if(chrome.runtime.lastError||!r||!r.ok){b.disabled=false;b.textContent='이 화면 검수';$('#pageMsg').hidden=false;$('#pageMsg').textContent='이 화면을 읽지 못했습니다. 화면을 새로고침한 뒤 다시 눌러 주세요.';return;}window.close();});}
  catch(e){b.disabled=false;b.textContent='이 화면 검수';}});
Promise.all([loadMe(),loadCompany()]).then(([me,co])=>{
  let h=me?'검수자: '+H(me):'처음이면 <a href="#" class="setme">설정</a>에서 이름을 넣어 주세요.';
  if(companyEmpty(co)&&!String(co.license||'').trim())h='<b>처음 쓰시나요?</b> <a href="#" class="openapp">검수 화면</a>을 열어 사용 코드를 넣어 주세요. 회사 정보는 대표가 사무소 설정에 저장한 값이 저절로 들어옵니다.<br>'+h;
  $('#me').innerHTML=h;document.querySelectorAll('.setme').forEach(s=>s.addEventListener('click',e=>{e.preventDefault();chrome.runtime.openOptionsPage();}));document.querySelectorAll('.openapp').forEach(s=>s.addEventListener('click',e=>{e.preventDefault();open('');}));});
function draw(){loadHistory().then(h=>{
  $('#clear').hidden=!h.length;
  if(!h.length){$('#recent').innerHTML='';return;}
  $('#recent').innerHTML='<ul>'+h.slice(0,8).map(x=>'<li data-no="'+H(x.no)+'" data-k="'+H(x.k||'')+'" tabindex="0"><div><div class="t">'+H(x.title||x.no)+'</div><div class="d">'+H(x.no)+' · '+H(x.at)+'</div></div><span class="chip '+(x.v?'v':x.w?'w':'r')+'">'+(x.v?'위반 '+x.v:x.w?'확인 '+x.w:'통과')+'</span><button type="button" class="x" data-del="'+H(x.no)+'" aria-label="'+H(x.no)+' 기록 삭제" title="기록 삭제">×</button></li>').join('')+'</ul>'+(h.length>8?'<p class="d mut">외 '+(h.length-8)+'건 — 검수 화면의 "검수 기록"에서 볼 수 있습니다.</p>':'');
  const go=li=>{const k=li.dataset.k;open('?'+(/^(dg|nv|sv|fos|mk)$/.test(k)?k:'no')+'='+encodeURIComponent(li.dataset.no));};
  document.querySelectorAll('#recent li').forEach(li=>{li.addEventListener('click',()=>go(li));li.addEventListener('keydown',e=>{if(e.key==='Enter')go(li);});});
  document.querySelectorAll('#recent [data-del]').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();deleteHistory(b.dataset.del).then(draw);}));
});}
armButton($('#clear'),'기록 전체 삭제','한 번 더 누르면 삭제',()=>clearHistory().then(draw));
draw();

/* 매일 자동 점검 결과(2.5.0) — 아이콘 숫자를 본 뒤 지움 */
chrome.storage.local.get(['auto'],x=>{const a=x&&x.auto;const r=a&&a.result;if(!r||r.seen)return;const el=document.createElement('p');el.className='sm';el.style.cssText='margin:8px 0 0;padding:8px 10px;border-radius:8px;background:var(--pan)';
  const d=new Date(r.at);el.innerHTML='<b>자동 점검('+(d.getMonth()+1)+'/'+d.getDate()+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')+')</b> '+(r.err?H(r.msg||'멈춤'):'위반 '+r.v+'건(새로 생김 '+r.nv+'건) · 확인 '+r.w+'건')+' <a href="#" id="autoSee" style="white-space:nowrap">결과 보기</a>';
  $('#me').after(el);$('#autoSee').addEventListener('click',e=>{e.preventDefault();a.result.seen=true;chrome.storage.local.set({auto:a},()=>{try{chrome.action.setBadgeText({text:''});}catch(x){}open('batch.html');});});});
}
