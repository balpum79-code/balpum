{
const APP='https://balpum79-code.github.io/balpum/';
const $=s=>document.querySelector(s);
const H=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const open=(path)=>{chrome.tabs.create({url:APP+(path||'')});window.close();};
$('#f').addEventListener('submit',e=>{e.preventDefault();const no=$('#no').value.replace(/\D/g,'');if(no.length<6){$('#page').addEventListener('click',()=>{const b=$('#page');b.disabled=true;b.textContent='화면 읽는 중…';
  try{chrome.runtime.sendMessage({grabActive:true},r=>{if(chrome.runtime.lastError||!r||!r.ok){b.disabled=false;b.textContent='이 화면 검수';$('#pageMsg').hidden=false;$('#pageMsg').textContent='이 화면을 읽지 못했습니다. 화면을 새로고침한 뒤 다시 눌러 주세요.';return;}window.close();});}
  catch(e){b.disabled=false;b.textContent='이 화면 검수';}});
loadCompany().then(co=>{if(!usesBank(co)){$('#f').hidden=true;}});return;}open('?no='+no);});
$('#newtab').addEventListener('click',e=>{e.preventDefault();open('');});
$('#kb').addEventListener('click',e=>{e.preventDefault();open('kb.html');});
$('#batch').addEventListener('click',e=>{e.preventDefault();open('batch.html');});
loadBoss().then(v=>{$('#batch').hidden=!v;});
$('#opt').addEventListener('click',e=>{e.preventDefault();chrome.runtime.openOptionsPage();window.close();});
$('#page').addEventListener('click',()=>{const b=$('#page');b.disabled=true;b.textContent='화면 읽는 중…';
  try{chrome.runtime.sendMessage({grabActive:true},r=>{if(chrome.runtime.lastError||!r||!r.ok){b.disabled=false;b.textContent='이 화면 검수';$('#pageMsg').hidden=false;$('#pageMsg').textContent='이 화면을 읽지 못했습니다. 화면을 새로고침한 뒤 다시 눌러 주세요.';return;}window.close();});}
  catch(e){b.disabled=false;b.textContent='이 화면 검수';}});
loadCompany().then(co=>{if(!usesBank(co)){$('#f').hidden=true;}});
Promise.all([loadMe(),loadCompany()]).then(([me,co])=>{
  let h=me?'검수자: '+H(me):'처음이면 <a href="#" class="setme">설정</a>에서 이름을 넣어 주세요.';
  if(companyEmpty(co))h='<b>회사 기준값이 비어 있습니다.</b> 대표에게 받은 설정 코드를 <a href="#" class="setme">설정</a>에 붙여넣으세요.<br>'+h;
  $('#me').innerHTML=h;document.querySelectorAll('.setme').forEach(s=>s.addEventListener('click',e=>{e.preventDefault();chrome.runtime.openOptionsPage();}));});
function draw(){loadHistory().then(h=>{
  $('#clear').hidden=!h.length;
  if(!h.length){$('#recent').innerHTML='';return;}
  $('#recent').innerHTML='<ul>'+h.slice(0,8).map(x=>'<li data-no="'+H(x.no)+'" tabindex="0"><div><div class="t">'+H(x.title||x.no)+'</div><div class="d">'+H(x.no)+' · '+H(x.at)+'</div></div><span class="chip '+(x.v?'v':x.w?'w':'r')+'">'+(x.v?'위반 '+x.v:x.w?'확인 '+x.w:'통과')+'</span><button type="button" class="x" data-del="'+H(x.no)+'" aria-label="'+H(x.no)+' 기록 삭제" title="기록 삭제">×</button></li>').join('')+'</ul>'+(h.length>8?'<p class="d mut">외 '+(h.length-8)+'건 — 검수 화면의 "검수 기록"에서 볼 수 있습니다.</p>':'');
  document.querySelectorAll('#recent li').forEach(li=>{li.addEventListener('click',()=>open('?no='+li.dataset.no));li.addEventListener('keydown',e=>{if(e.key==='Enter')open('?no='+li.dataset.no);});});
  document.querySelectorAll('#recent [data-del]').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();deleteHistory(b.dataset.del).then(draw);}));
});}
armButton($('#clear'),'기록 전체 삭제','한 번 더 누르면 삭제',()=>clearHistory().then(draw));
draw();
}
