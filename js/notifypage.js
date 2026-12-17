/* 카카오톡 연결 돌아오는 화면(notify.html) — 설정(확장 프로그램) → 매일 자동 점검 → 카카오톡 연결 → 카카오 로그인 → 여기 (2.6.75) */
const $=s=>document.querySelector(s);
function say(t,err){const el=$('#status');el.textContent=t||'';el.classList.toggle('err',!!err);}
(async()=>{
  if(typeof checkUpdate==='function'&&await checkUpdate())return;
  const q=new URLSearchParams(location.search);
  if(!q.get('state')||!(q.get('code')||q.get('error')))return;
  history.replaceState(null,'',location.pathname);
  if(q.get('error')){say('카카오톡 연결을 취소했습니다. 설정에서 다시 누르면 됩니다.',true);return;}
  say('카카오톡을 연결하는 중…');
  const r=await nfKakaoDone(q.get('code'),q.get('state'));
  if(r&&r.ok)say('✓ 카카오톡을 연결했습니다.'+(r.sent?' 카카오톡 "나와의 채팅"에 확인 메시지를 보냈습니다.':' (확인 메시지는 보내지 못했습니다 — '+nfErrText(r.err)+')')+' 나와의 채팅은 알림이 울리지 않으니, 알림을 받으려면 설정에서 메일도 함께 고르세요. 이 탭을 닫고 설정으로 돌아가세요.');
  else say(nfErrText(r&&r.err),true);
})();
