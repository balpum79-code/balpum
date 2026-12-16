/* 자동 점검 결과 알림 (2.6.74) — 저장소(tools/office_store.gs)의 nget·nset·ntest·kstart·kdone·kdel·notify
   - 받는 방법(받지 않음·메일·카카오톡)과 메일 주소, 카카오 연결은 저장소에 사무소별로 보관(대표 비밀번호로만 바꿈)
   - 자동 점검이 끝나면 batch.js가 notifySend로 결과 요약을 보냄(사용 코드만 있으면 됨) */
async function nfCall(body,ms){
  if(typeof OFFICE_URL==='undefined'||!OFFICE_URL)return {ok:false,err:'OFF_STORE'};
  const ctl=typeof AbortController!=='undefined'?new AbortController():null;const t=setTimeout(()=>{try{ctl&&ctl.abort();}catch(e){}},ms||30000);
  try{const r=await fetch(OFFICE_URL,{method:'POST',body:JSON.stringify(body),signal:ctl?ctl.signal:undefined});return await r.json();}
  catch(e){return {ok:false,err:e&&e.name==='AbortError'?'TIMEOUT':'NET'};}
  finally{clearTimeout(t);}
}
async function nfBoss(op,code,pin,extra){const id=await officeId(code),auth=await officeAuth(code,pin);return nfCall(Object.assign({op,id,auth},extra||{}),40000);}
async function nfKakaoDone(code,state){return nfCall({op:'kdone',code:String(code||''),state:String(state||'')},40000);}
async function notifySend(code,title,lines){
  if(typeof OFFICE_URL==='undefined'||!OFFICE_URL||!ofNorm(code))return {ok:false,err:'OFF_STORE'};
  const id=await officeId(code);return nfCall({op:'notify',id,title:String(title||'').slice(0,120),lines:(lines||[]).slice(0,60)},25000);
}
function nfErrText(e){
  const m={AUTH:'대표 비밀번호가 맞지 않습니다.',LOCKED:'비밀번호를 10번 틀려 1시간 동안 막혔습니다. 잠시 뒤 다시 해 주세요.',
    NOOFFICE:'먼저 검수기 설정에서 회사 기준값을 "모든 PC에 저장"해 주세요. 그때 정한 대표 비밀번호로 여기서도 바꿉니다.',
    MAIL_BAD:'메일 주소를 확인해 주세요.',NOKAKAO:'먼저 "카카오톡 연결"을 눌러 연결해 주세요.',
    NOKEY:'카카오톡 알림은 아직 준비 중입니다. 지금은 메일로 받아 주세요.',
    KAKAO_RELOGIN:'카카오 연결이 풀렸습니다. "카카오톡 연결"을 다시 눌러 주세요.',KAKAO_TOKEN:'카카오 연결에 실패했습니다. 잠시 뒤 다시 해 주세요.',
    STATE:'연결 시간이 지났습니다. "카카오톡 연결"을 다시 눌러 주세요.',MAIL:'메일을 보내지 못했습니다. 주소를 확인해 주세요.',
    OFF:'받는 방법이 "받지 않음"입니다.',LIMIT:'짧은 시간에 너무 많이 보냈습니다. 몇 시간 뒤 다시 해 주세요.',
    OFF_STORE:'저장소가 연결되어 있지 않습니다.',NET:'인터넷 연결을 확인해 주세요.',TIMEOUT:'저장소 응답이 늦습니다. 잠시 뒤 다시 해 주세요.',BAD:'요청이 올바르지 않습니다.'};
  e=String(e||'');if(m[e])return m[e];if(/^KAKAO_/.test(e))return '카카오톡으로 보내지 못했습니다('+e.slice(6)+').';return '처리하지 못했습니다('+(e||'ERR')+').';
}
if(typeof module!=='undefined')module.exports={nfCall,nfBoss,nfKakaoDone,notifySend,nfErrText};
