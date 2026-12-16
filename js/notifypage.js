/* 결과 알림 화면(notify.html) — 2.6.74 */
const $=s=>document.querySelector(s);
let CODE='',PIN='',CUR=null;
function say(t,err){const el=$('#status');el.textContent=t||'';el.classList.toggle('err',!!err);}
function mode(){const r=document.querySelector('input[name=mode]:checked');return r?r.value:'off';}
function show(v){
  CUR=v;$('#set').hidden=false;
  for(const r of document.querySelectorAll('input[name=mode]'))r.checked=r.value===(v.mode||'off');
  $('#mail').value=v.mail||'';
  $('#mKakao').disabled=!v.kready&&!v.kakao;
  $('#kst').textContent=v.kakao?'✓ 연결됨':(v.kgone?'연결이 풀렸습니다':'연결 안 됨');
  $('#kst').style.color=v.kakao?'var(--grn,#1b7f3b)':v.kgone?'var(--red)':'';
  $('#kgo').textContent=v.kakao?'다시 연결':'카카오톡 연결';$('#kgo').disabled=!v.kready;
  $('#kdel').hidden=!v.kakao;
  if(!v.kready)$('#khint').textContent='카카오톡 알림은 준비 중입니다. 지금은 메일로 받아 주세요.';
  vis();
}
function vis(){const m=mode();$('#mailBox').hidden=m==='off';$('#kakaoBox').hidden=m!=='kakao'&&!(CUR&&CUR.kakao);}
document.addEventListener('change',e=>{if(e.target&&e.target.name==='mode')vis();});
async function who(){
  CODE=licNorm($('#code').value);PIN=$('#pin').value;
  if(!CODE){$('#code').focus();say('사용 코드를 넣어 주세요.',true);return false;}
  if(!PIN){$('#pin').focus();say('대표 비밀번호를 넣어 주세요.',true);return false;}
  return true;
}
$('#who').addEventListener('submit',async e=>{e.preventDefault();if(!await who())return;
  say('불러오는 중…');$('#load').disabled=true;
  try{const r=await nfBoss('nget',CODE,PIN);if(!r||!r.ok){say(nfErrText(r&&r.err),true);return;}
    show(r);say('');}finally{$('#load').disabled=false;}});
$('#save').addEventListener('click',async()=>{if(!CUR)return;const m=mode(),mail=$('#mail').value.trim();
  if(m==='mail'&&!mail){$('#mail').focus();say('메일 주소를 넣어 주세요.',true);return;}
  if(m==='kakao'&&!CUR.kakao){say('먼저 "카카오톡 연결"을 눌러 연결해 주세요.',true);return;}
  say('저장하는 중…(처음엔 20초쯤 걸릴 수 있습니다)');$('#save').disabled=true;
  try{const r=await nfBoss('nset',CODE,PIN,{mode:m,mail});if(!r||!r.ok){say(nfErrText(r&&r.err),true);return;}
    show(r);say(m==='off'?'저장했습니다 — 결과를 받지 않습니다.':'저장했습니다 — 다음 자동 점검부터 '+(m==='mail'?'메일':'카카오톡')+'로 보냅니다.');}
  finally{$('#save').disabled=false;}});
$('#test').addEventListener('click',async()=>{if(!CUR)return;say('보내는 중…');$('#test').disabled=true;
  try{const r=await nfBoss('ntest',CODE,PIN);say(r&&r.ok?'보냈습니다. '+(CUR.mode==='kakao'?'카카오톡 "나와의 채팅"':'메일함')+'을 확인해 주세요.':nfErrText(r&&r.err),!(r&&r.ok));}
  finally{$('#test').disabled=false;}});
$('#kgo').addEventListener('click',async()=>{if(!CUR)return;say('카카오로 넘어가는 중…');$('#kgo').disabled=true;
  const r=await nfBoss('kstart',CODE,PIN);if(r&&r.ok&&/^https:\/\/kauth\.kakao\.com\//.test(r.url||'')){location.href=r.url;return;}
  $('#kgo').disabled=false;say(nfErrText(r&&r.err),true);});
$('#kdel').addEventListener('click',async()=>{if(!CUR||!confirm('카카오톡 연결을 끊을까요? 메일 주소가 있으면 메일로 받습니다.'))return;
  const r=await nfBoss('kdel',CODE,PIN);if(r&&r.ok){show(r);say('카카오톡 연결을 끊었습니다.');}else say(nfErrText(r&&r.err),true);});
(async()=>{
  if(typeof checkUpdate==='function'&&await checkUpdate())return;
  try{$('#code').value=licCode(null)||'';}catch(e){}
  const q=new URLSearchParams(location.search);
  if(q.get('state')&&(q.get('code')||q.get('error'))){
    history.replaceState(null,'',location.pathname);
    if(q.get('error')){say('카카오톡 연결을 취소했습니다.',true);return;}
    say('카카오톡을 연결하는 중…');
    const r=await nfKakaoDone(q.get('code'),q.get('state'));
    if(r&&r.ok)say(r.sent?'카카오톡을 연결했습니다. 카카오톡 "나와의 채팅"에 확인 메시지를 보냈습니다. 다음 자동 점검부터 카카오톡으로 받습니다.':'카카오톡을 연결했습니다. (확인 메시지는 보내지 못했습니다 — '+nfErrText(r.err)+')');
    else say(nfErrText(r&&r.err),true);
  }
  if($('#code').value)$('#pin').focus();
})();
