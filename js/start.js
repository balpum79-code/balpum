/* 시작 링크(start.html#사용코드) — 고객이 링크를 열면 ① 설치 확인 ② 사용 코드 저장(이 브라우저 + 확장 프로그램 설정) ③ 인증키 받기까지 저절로. 회사 정보는 고객 대표가 설정에서 한 번 직접 넣음(2.6.167), 그다음 PC부터는 저절로 받음
   코드는 # 뒤에 있어 서버로 가지 않음. 읽은 뒤 주소창에서 지우고, 설치하고 돌아와 새로 불러와도 이어지게 이 탭(sessionStorage)에만 둠 */
{
const $=s=>document.querySelector(s);const H=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const K='balpum.start';const RE=/^BP(-[A-Z0-9]{4}){3}$/;
function takeCode(){let c='';try{c=licNorm(decodeURIComponent(location.hash.replace(/^#/,'')));}catch(e){}
  if(RE.test(c)){try{sessionStorage.setItem(K,c);}catch(e){}try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}return c;}
  try{c=sessionStorage.getItem(K)||'';}catch(e){}return RE.test(c)?c:'';}
const note=h=>{const n=$('#note');n.innerHTML=h;n.hidden=!h;};
async function copyLink(code,btn){const u=licStartUrl(code);try{await navigator.clipboard.writeText(u);btn.textContent='복사했습니다';}catch(e){prompt('아래 주소를 복사하세요',u);}}
function wrongPlace(code){const ua=navigator.userAgent;const link='<p style="margin:12px 0 0"><button type="button" id="cp">링크 복사</button></p>';
  if(/Android|iPhone|iPad|iPod|Mobile/i.test(ua))return '<b>PC에서 열어 주세요</b><p style="margin:6px 0 0">검수기는 PC의 크롬에서 씁니다. PC 카카오톡에서 이 링크를 다시 누르거나, 아래 링크를 복사해 PC로 보내세요.</p>'+link;
  if(/Edg\/|Whale\/|OPR\/|Firefox\//.test(ua)||!/Chrome\//.test(ua))return '<b>크롬(Chrome)에서 열어 주세요</b><p style="margin:6px 0 0">지금은 다른 인터넷 창입니다. 아래 링크를 복사해 크롬 주소창에 붙여넣으세요.</p>'+link;
  return '';}
function step(n,cls,html){const s=$('#s'+n);s.className='st '+cls;$('#b'+n).innerHTML=html;if(cls==='done')s.querySelector('.no2').textContent='✓';}
function needInstall(){
  step(1,'','<p>아래 단추를 누르고, 열린 화면에서 <b>Chrome에 추가</b> → <b>확장 프로그램 추가</b>를 누르세요.</p><a class="big" id="inst" href="'+STORE_URL+'" target="_blank" rel="noopener">크롬 웹 스토어에서 설치</a><p class="sm mut" style="margin-top:12px">설치한 뒤 이 화면으로 돌아오면 저절로 이어집니다. 안 넘어가면 <a href="#" id="rl">여기를 눌러 주세요</a>.</p>');
  $('#rl').addEventListener('click',e=>{e.preventDefault();location.reload();});
  /* 설치하면 열려 있던 탭에는 연결이 안 되므로, 스토어 탭에 갔다가 돌아올 때 한 번 새로 불러옴 */
  let left=false;document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')left=true;else if(left)location.reload();});}
async function connect(code){
  step(1,'done','<p class="mut">설치되어 있습니다.</p>');step(2,'','<p>연결하는 중…</p>');
  const cfg=await loadConfig();const co=cfg.company||{};const had=licCode(co);
  /* 이 PC에 다른 사무소 코드가 이미 있으면 묻고 바꿈 — 우리 PC에서 고객 링크를 열어 봐도 우리 설정이 바뀌지 않게 */
  if(had&&had!==code){step(2,'','<p>이 PC에는 이미 <b>'+H(co.name||'다른 사무소')+'</b>의 사용 코드가 들어 있습니다. 이 링크의 사무소로 바꿀까요?</p><p style="margin-top:12px"><button type="button" class="pri" id="chg">이 링크의 사무소로 바꾸기</button> <button type="button" id="kp">그대로 두기</button></p>');
    const yes=await new Promise(r=>{$('#chg').addEventListener('click',()=>r(true));$('#kp').addEventListener('click',()=>r(false));});
    if(!yes){try{sessionStorage.removeItem(K);}catch(e){}step(2,'done','<p>'+H(co.name||'원래 사무소')+' 설정을 그대로 두었습니다.</p>');step(3,'','<a class="big" href="./">검수 화면 열기</a>');return;}
    step(2,'','<p>연결하는 중…</p>');}
  const fresh=had===code?co:Object.assign({},EMPTY_COMPANY);
  const r=await licCheck(fresh,code);
  if(!r.ok||(r.state!=='ok'&&r.state!=='offline')){const t=(LIC_TXT[r.state]||LIC_TXT.unknown)(r);step(2,'','<p><b style="color:var(--red)">'+H(t[0])+'</b> 링크를 보낸 곳(디테일랩)에 알려 주세요.</p><p style="margin-top:10px"><button type="button" id="rt">다시 해 보기</button></p>');$('#rt').addEventListener('click',()=>location.reload());return;}
  licSave(code,fresh);licFlag(r);let saved=true;try{await ext('setLicense',{code},6000);}catch(e){saved=false;}
  if(!saved){step(2,'','<p><b style="color:var(--red)">검수기 설정에 저장하지 못했습니다.</b> 이 화면을 새로고침해 주세요.</p><p style="margin-top:10px"><button type="button" id="rt">새로고침</button></p>');$('#rt').addEventListener('click',()=>location.reload());return;}
  /* 저장소에 회사 정보가 있는지: 정말 아직 안 넣은 것(none)과 불러오지 못한 것(err)을 가름 — 이미 넣은 사무소에 또 넣으라고 하지 않게.
     old: 코드 없이 쓰던 PC에 넣어 둔 회사 정보(무료 기간 사용자) — 설정에 그대로 남아 있어 확인하고 저장만 하면 됨 */
  let name=String(fresh.name||'').trim(),miss='';const old=(!had||had===code)?String(co.name||'').trim():'';
  if(!fresh._office&&typeof officeGet==='function'&&(typeof officeOn!=='function'||officeOn())){const o=await officeGet(code,10000);if(o.data&&o.data.name)name=String(o.data.name).trim();else if(o.none){miss='none';name='';}else if(!name)miss='err';}
  const bk=!!(fresh.bldKey||LS.get('bldKey','')||((LS.get('bldLic',null)||{}).k));const vk=!!(fresh.vwKey||LS.get('vwKey','')||((LS.get('vwLic',null)||{}).k));
  const lk0=miss==='none'?await getLockState():null;
  const li=t=>'<li><b style="color:#1d8a4e">✓</b> '+t+'</li>';
  step(2,name?'done':'','<ul class="chk">'+(name?li('사무소: <b>'+H(name)+'</b>'):li('사용 코드'))+(bk?li('건축물대장 자동 대조'):'')+(vk?li('위반건축물 자동 확인'):'')+'</ul>'
    +(name?'':miss==='err'?'<p><b style="color:var(--red)">회사 정보를 불러오지 못했습니다.</b> 인터넷 연결을 확인하고 다시 해 보세요.</p><p style="margin-top:10px"><button type="button" id="rt">다시 해 보기</button></p>'
    /* 회사 정보는 고객 대표가 직접 넣음(2.6.167, 대표 12.26 "그들이 직접 넣는게 좋은거 같은데") — 설정 한 화면에서 비밀번호 정하기 + 회사 기준값 저장 */
    :'<div class="box" id="coBox"><b>대표님만 한 번 — 회사 정보 넣기</b><ol style="margin:10px 0 0;padding-left:20px;line-height:1.8"><li>아래 단추를 누르면 설정 화면이 열립니다.</li>'+(lk0&&lk0.locked?'<li><b style="font-size:inherit">대표 비밀번호</b>를 넣고 <b style="font-size:inherit">잠금 해제</b>를 누릅니다.</li>':'<li><b style="font-size:inherit">새 비밀번호</b>와 <b style="font-size:inherit">한 번 더</b>에 앞으로 쓸 숫자(4~12자리)를 넣고 <b style="font-size:inherit">비밀번호 정하기</b>를 누릅니다.</li>')+(old?'<li>이 PC에 넣어 둔 <b style="font-size:inherit">'+H(old)+'</b> 정보가 그대로 있습니다. 맞는지 보고 <b style="font-size:inherit">모든 PC에 저장</b>을 누릅니다.</li>':'<li><b style="font-size:inherit">회사 기준값</b> 칸을 등록증대로 채우고 <b style="font-size:inherit">모든 PC에 저장</b>을 누릅니다.</li>')+'<li>이 화면으로 돌아오면 저절로 이어집니다.</li></ol><button type="button" class="big" id="co">회사 정보 넣기</button><p class="sm mut" style="margin-top:12px">직원은 넣지 않아도 됩니다. 대표님이 저장하면 직원 PC에도 저절로 들어옵니다.</p></div>'));
  if($('#rt'))$('#rt').addEventListener('click',()=>location.reload());
  if($('#co'))$('#co').addEventListener('click',()=>{let left=false;document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')left=true;else if(left)location.reload();});openOptions();});
  /* 일괄 점검 안내: 이 PC에 대표 비밀번호가 있으면 바로 열기, 없으면(직원 PC·대표의 다른 PC) 한 번 정하는 법 */
  const lk=name&&r.batch?await getLockState():null;
  step(3,'','<p>네이버 매물번호나 매물 링크를 넣고 검수하세요.</p><form id="go" class="row" style="margin-top:12px;gap:8px"><input id="gn" placeholder="네이버 매물번호 또는 매물 링크" style="flex:1;min-width:14em;min-height:54px;font-size:17px"><button class="pri" style="min-height:54px;padding:0 24px;font-size:17px">검수</button></form>'
    +'<div class="box"><b>다음부터는</b><p>크롬 오른쪽 위 퍼즐 모양을 누르고 "부동산 매물광고 검수기" 옆의 핀을 눌러 두세요. 검수기 아이콘을 누르면 바로 쓸 수 있습니다.</p>'
    +(lk?(lk.locked?'<p style="margin-top:10px"><b style="font-size:15px">대표만</b> — 매물 전체를 한 번에 점검하려면 <a href="batch.html">일괄 점검</a>을 여세요.</p>'
      :'<p style="margin-top:10px"><b style="font-size:15px">대표만</b> — 이 PC에서 매물 전체를 한 번에 점검하려면 <button type="button" class="x" id="op" style="white-space:nowrap">설정 열기</button>를 누르고, 대표 비밀번호를 <b style="font-size:15px">새 비밀번호</b>와 <b style="font-size:15px">한 번 더</b> 칸에 똑같이 넣은 뒤 <b style="font-size:15px">비밀번호 정하기</b>를 누르세요.</p>'):'')+'</div>');
  $('#go').addEventListener('submit',e=>{e.preventDefault();const v=$('#gn').value.trim();if(!v){$('#gn').focus();return;}const u=new URL('./',location.href);if(/^\d{8,12}$/.test(v))u.searchParams.set('no',v);else u.searchParams.set('url',v);location.href=u.href;});
  if($('#op'))$('#op').addEventListener('click',()=>openOptions());
}
(async()=>{
  if(await checkUpdate())return;
  const code=takeCode();
  if(!code){note('<b>시작 링크를 다시 눌러 주세요</b><p style="margin:6px 0 0">카카오톡으로 받은 링크 전체를 눌러야 합니다. 코드를 직접 넣으려면 <a href="./">검수 화면</a> 위쪽 칸에 넣으세요.</p>');return;}
  const w=wrongPlace(code);if(w){note(w);$('#cp').addEventListener('click',e=>copyLink(code,e.currentTarget));return;}
  $('#steps').hidden=false;
  if(await waitExt(1800))await connect(code);else needInstall();
})();
}
