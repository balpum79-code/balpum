/* 검수기 확장 프로그램 — 부동산뱅크 매물 읽기 + 웹 검수 화면 연결 (검수 기준은 웹에서 자동 갱신) */
importScripts('config.js');
const APP='https://balpum79-code.github.io/balpum/';
const BANK='https://www.neonet.co.kr/novo-rebank/view/offerings/';
const dec=b=>new TextDecoder('euc-kr').decode(b);
async function bankFetch(no){
  if(!/^\d{6,12}$/.test(String(no)))throw new Error('BADNO');
  let r;try{r=await fetch(BANK+'prc_OfferingsCodeSelector.neo?maemul_cd='+no,{credentials:'omit',cache:'no-store'});}catch(e){throw new Error('NET');}
  if(!r.ok)throw new Error('NET');
  const s=dec(await r.arrayBuffer()).trim();
  if(/요청이\s*과도|자동\s*차단/.test(s))throw new Error('BLOCKED');
  if(s.charAt(0)!=='Y')throw new Error('NOTFOUND');
  const qs=(s.split('|')[1]||'').trim();if(!qs||!/^[\w=&%.-]+$/.test(qs))throw new Error('NOTFOUND');
  const url=BANK+'OfferingsDetail.neo?'+qs;
  let r2;try{r2=await fetch(url,{credentials:'omit',cache:'no-store'});}catch(e){throw new Error('NET');}
  if(!r2.ok)throw new Error('NET');
  const html=dec(await r2.arrayBuffer());
  if(html.length<3000&&/요청이\s*과도|자동\s*차단/.test(html))throw new Error('BLOCKED');
  return {url,html};
}
/* 당근부동산: 공개 매물 화면 읽기 + 우리 중개소 매물 목록(프로필 화면을 잠깐 열어 읽음) */
const DG='https://realty.daangn.com/';
async function dgArticle(id){
  if(!/^\d{4,10}$/.test(String(id)))throw new Error('BADNO');
  let r;try{r=await fetch(DG+'articles/'+id,{credentials:'omit',cache:'no-store'});}catch(e){throw new Error('NET');}
  if(r.status===404||r.status===410)throw new Error('NOTFOUND');if(!r.ok)throw new Error('NET');
  return {url:DG+'articles/'+id,html:await r.text()};
}
let dgBusy=null;
function dgCollect(biz){
  if(dgBusy)return dgBusy;
  dgBusy=(async()=>{
    let win=null;
    try{
      win=await readerWin({url:DG+'biz-profiles/'+biz,width:520,height:820});
      const tabId=win.tabs&&win.tabs[0]&&win.tabs[0].id;if(tabId==null)throw new Error('NOTAB');
      const t0=Date.now();let res=null;
      while(Date.now()-t0<130000){
        await new Promise(r=>setTimeout(r,1500));
        let tab;try{tab=await chrome.tabs.get(tabId);}catch(e){throw new Error('CLOSED');}
        if(tab.status!=='complete')continue;
        try{res=await chrome.tabs.sendMessage(tabId,{dgCollect:true});}catch(e){res=null;}
        if(res)break;
      }
      if(!res)throw new Error('TIMEOUT');if(!res.ok)throw new Error(res.error||'ERR');
      return res.items||[];
    }finally{if(win&&win.id!=null){try{await chrome.windows.remove(win.id);}catch(e){}}dgBusy=null;}
  })();
  return dgBusy;
}
/* 당근 중개소 홈(중개사 화면) 매물 목록 — 주소(지번·동·층·호)가 다 나와 같은 매물을 주소로 찾을 수 있음.
   중개사 계정으로 로그인된 크롬에서만. 화면을 내리며 읽기만 함(수정·끌어올리기 등은 누르지 않음). */
async function CEOGRAB(){
  const sl=ms=>new Promise(r=>setTimeout(r,ms));const t0=Date.now();
  while(Date.now()-t0<25000&&!document.querySelector('[data-index]')){if(!/^\/ceo\//.test(location.pathname))return {ok:false,error:'LOGIN'};await sl(500);}
  if(!document.querySelector('[data-index]'))return {ok:false,error:/로그인/.test(document.body?document.body.innerText:'')?'LOGIN':'EMPTY'};
  const M=new Map(),I=new Map();
  const grab=()=>{for(const r of document.querySelectorAll('[data-index]')){const inner=r.firstElementChild;if(!inner)continue;const c=[...inner.children].map(x=>(x.innerText||'').replace(/\s+/g,' ').trim());const no=(c.join(' ').match(/(?:^|\s)(\d{6,9})(?:\s|$)/)||[])[1];if(no){M.set(no,c);I.set(+r.getAttribute('data-index'),no);}}};
  /* 화면 위 단추의 건수("판매중 136"·"미노출 3") — 다 읽었는지 견주는 기준(2.6.3) */
  const num=w=>{for(const e of document.querySelectorAll('button span,button,label,span')){const m=String(e.innerText||'').trim().match(new RegExp('^'+w+'\\s*([\\d,]+)$'));if(m)return +m[1].replace(/,/g,'');}return null;};
  const got=()=>{let n=0;for(const c of M.values())if(c.some(v=>/^(판매중|예약중)/.test(v)))n++;return n;};
  const left=()=>{const t=num('판매중');return t==null?null:t-got();};
  /* 창이 다른 창에 가려지면 크롬이 화면을 그리지 않아 스크롤 알림이 가지 않음 → 직접 알려 목록이 이어지게 함 */
  const move=y=>{window.scrollTo(0,y);window.dispatchEvent(new Event('scroll'));document.dispatchEvent(new Event('scroll'));};
  const pass=async(step,wait,limit)=>{move(0);await sl(600);grab();const t=Date.now();let still=0;
    while(Date.now()-t<limit){const y=window.scrollY,h=document.documentElement.scrollHeight,n=M.size;move(y+step);await sl(wait);grab();
      if(window.scrollY===y&&document.documentElement.scrollHeight===h&&M.size===n){const l=left();still++;if(l!=null&&l<=0&&still>=2)break;if(still>=(l==null?3:6))break;await sl(900);}else still=0;}};
  await pass(document.hidden?700:350,220,60000);
  const missing=()=>{const mx=I.size?Math.max(...I.keys()):-1;let n=0;for(let i=0;i<=mx;i++)if(!I.has(i))n++;return n;};
  if(missing())await pass(200,350,30000);
  const l=left();
  return {ok:true,rows:[...M.values()],miss:missing(),total:num('판매중'),full:l==null?null:l<=0&&!missing()};
}
function dgCeoCollect(){
  if(dgBusy)return dgBusy;
  dgBusy=(async()=>{
    let win=null;
    try{
      win=await readerWin({url:DG+'ceo/home'});
      const tabId=win.tabs&&win.tabs[0]&&win.tabs[0].id;if(tabId==null)throw new Error('NOTAB');
      const ready=async()=>{const t0=Date.now();await new Promise(r=>setTimeout(r,1500));while(Date.now()-t0<20000){let tab;try{tab=await chrome.tabs.get(tabId);}catch(e){throw new Error('CLOSED');}if(tab.status==='complete'&&/^https:\/\/realty\.daangn\.com\//.test(tab.url||''))return;await new Promise(r=>setTimeout(r,800));}};
      let res=null;
      for(let i=0;i<2&&!res;i++){await ready();
        try{const rs=await chrome.scripting.executeScript({target:{tabId},func:CEOGRAB});res=rs&&rs[0]&&rs[0].result;}
        catch(e){if(i===0&&/error page/i.test(String(e&&e.message))){try{await chrome.tabs.reload(tabId);}catch(e2){throw new Error('CLOSED');}continue;}throw new Error('NET');}}
      if(!res)throw new Error('TIMEOUT');if(!res.ok)throw new Error(res.error||'ERR');
      /* 덜 읽혔으면 창을 잠깐 맨 앞으로 올려 한 번 더(가려진 창은 그려지지 않음) — 다 읽으면 닫혀 원래 창으로 돌아감 */
      if(res.full===false){try{await chrome.windows.update(win.id,{focused:true});await new Promise(r=>setTimeout(r,700));const rs=await chrome.scripting.executeScript({target:{tabId},func:CEOGRAB});const r2=rs&&rs[0]&&rs[0].result;if(r2&&r2.ok&&r2.rows.length>=res.rows.length)res=r2;}catch(e){}
        if(res.full===false&&!res.miss&&res.rows.length>=res.total*0.9)res.full=null;} /* 건수 세는 기준이 조금 다를 때 매번 다시 읽지 않게 */
      const items=res.rows.map(c=>{const id=(c.join(' ').match(/(?:^|\s)(\d{6,9})(?:\s|$)/)||[])[1];
        const st=(c.find(v=>/^(판매중|예약중|거래완료|숨김|미노출|광고중|임시)/.test(v))||'').split(' ')[0];
        const addr=c.find(v=>/[가-힣]+\d*(?:동|리|가)\s+(?:산\s*)?\d/.test(v)&&/(?:시|군|구)\s/.test(v))||'';
        const py=c.find(v=>/^[\d.]+\s*평$/.test(v))||'';const price=c.find(v=>/^(매매|전세|월세|단기|연세)\s/.test(v))||'';
        return {id,st,addr:addr.slice(0,160),py,price,agent:String(c[1]||'').slice(0,20),t:[st,addr,py,price].join('\n').slice(0,300)};}).filter(x=>x.id);
      return {items,full:res.full,total:res.total};
    }finally{if(win&&win.id!=null){try{await chrome.windows.remove(win.id);}catch(e){}}dgBusy=null;}
  })();
  return dgBusy;
}
async function dgIndex(force){
  const co=await loadCompany();const biz=String(co.daangn||'').replace(/\D/g,'');
  const c=await getLocal('dg_index');
  if(!force&&c&&c.full!==false&&(c.src==='ceo'||c.biz===biz)&&Date.now()-c.at<6*3600*1000)return c;
  /* 1순위: 중개소 홈(주소 전체). 로그인 안 돼 있으면 공개 중개소 화면으로 */
  let ceoErr='';try{const g=await dgCeoCollect();const v={src:'ceo',biz,at:Date.now(),items:g.items,full:g.full,total:g.total};await setLocal({dg_index:v});return v;}catch(e){ceoErr=(e&&e.message)||'ERR';}
  if(!biz)throw new Error(ceoErr==='LOGIN'?'DGLOGIN':'NODG');
  const items=(await dgCollect(biz)).map(x=>({id:String(x.id).replace(/\D/g,''),t:String(x.t||'').slice(0,300)})).filter(x=>x.id);
  const v={biz,at:Date.now(),items};await setLocal({dg_index:v});return v;
}
/* 부동산써브: 공개 매물 화면(지도 오른쪽 상세 칸)을 창으로 열어 읽기만 함. 써브 내부 자료 주소는 부르지 않음.
   한 건: 매물번호 주소로 열기(종류 칸 m이 다르면 머리 글이 비어 다른 m으로 다시) / 일괄: 중개사무소 홈(매물 목록)에서 매물을 하나씩 눌러 읽음 */
const SV='https://www.serve.co.kr/';
const svUrl=(no,m)=>SV+'good/map?m='+m+'&lat=37.5&lng=127.0&atcl='+no;
async function SVPAGE(mode,want,max){
  const sl=ms=>new Promise(r=>setTimeout(r,ms));
  const T=s=>String(s||'').replace(/ /g,' ').replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{2,}/g,'\n').trim();
  const wrap=()=>document.querySelector('.t-map-saleDetail-wrap');
  const has=(w,no)=>w&&new RegExp('매물번호\\s*'+no+'(?!\\d)').test(String(w.innerText||'').replace(/\s+/g,' '));
  async function readOne(no,limit){
    const t0=Date.now();let w=null;
    while(Date.now()-t0<limit){w=wrap();if(has(w,no))break;
      if(w&&/현재 노출중인 매물이 아닙니다/.test(w.innerText||'')&&!/매물번호/.test(w.innerText||''))return {no,gone:true};
      w=null;await sl(300);}
    if(!w)return {no,err:'NOTFOUND'};
    await sl(500);
    const tx=T(w.innerText); /* 관리비 팝업을 열기 전 글(팝업이 상세설명 칸 안에 끼어 보이므로) */
    let fee='';const btn=[...w.querySelectorAll('button,a')].find(b=>(b.innerText||'').trim()==='상세보기');
    if(btn){try{btn.click();}catch(e){}await sl(900);
      const p=[...document.querySelectorAll('div')].filter(e=>/관리비 상세/.test(e.innerText||'')&&/관리비합계|부과방식/.test(e.innerText||'')).sort((a,b)=>a.innerText.length-b.innerText.length)[0];
      if(p){fee=T(String(p.innerText||'').replace(/\t+/g,' : '));const cl=[...p.querySelectorAll('button')].find(b=>/닫기|close/i.test((b.innerText||'')+' '+(b.getAttribute('aria-label')||'')+' '+String(b.className||'')));if(cl){try{cl.click();}catch(e){}}}}
    return {no,text:tx.slice(0,20000),fee:fee.slice(0,2000),undef:/undefined/.test(tx.split('매물번호')[0].slice(0,800))};
  }
  if(mode==='one')return await readOne(String(want),12000);
  /* 중개사무소 홈: 목록 카드를 하나씩 눌러(보기만) 매물번호와 상세 칸을 읽음. 오래 걸리므로 start부터 n개씩 나눠서 */
  const start=+want||0;
  const t0=Date.now();while(Date.now()-t0<25000&&!document.querySelector('div.tag'))await sl(500);
  const total=+((String(document.body.innerText||'').match(/조회결과\s*([\d,]+)\s*건/)||[])[1]||'0').replace(/,/g,'');
  const cards=()=>[...document.querySelectorAll('div.tag')].map(t=>t.closest('li')).filter(Boolean);
  if(!cards().length)return {ok:false,error:/조회결과\s*0\s*건/.test(document.body.innerText||'')?'NONE':'EMPTY'};
  for(let i=0;i<60&&cards().length<total;i++){const c=cards();c[c.length-1].scrollIntoView({block:'end'});await sl(700);}
  const all=cards();const out=[];let prev=new URL(location.href).searchParams.get('atcl');
  for(const li of all.slice(start,start+(max||40))){
    const card=T(li.innerText).slice(0,400);const type=T((li.querySelector('.type')||{}).innerText||'');
    try{(li.querySelector('a,button,div')||li).click();}catch(e){}
    let a=null;const t1=Date.now();while(Date.now()-t1<6000){await sl(150);a=new URL(location.href).searchParams.get('atcl');if(a&&a!==prev)break;}
    if(!a||a===prev){out.push({no:'',card,type,err:'NOCLICK'});continue;}
    prev=a;const r=await readOne(a,10000);out.push(Object.assign(r,{card,type}));
  }
  return {ok:true,total,count:all.length,rows:out};
}
let svBusy=null,svWinId=null,svIdle=null;
async function svTab(url){
  clearTimeout(svIdle);
  if(svWinId!=null){try{const w=await chrome.windows.get(svWinId,{populate:true});const t=w.tabs&&w.tabs[0];if(t){await chrome.tabs.update(t.id,{url});return t.id;}}catch(e){svWinId=null;}}
  const w=await readerWin({url});svWinId=w.id;
  const t=w.tabs&&w.tabs[0];if(!t)throw new Error('NOTAB');return t.id;
}
function svDone(){clearTimeout(svIdle);svIdle=setTimeout(async()=>{if(svBusy)return;if(svWinId!=null){try{await chrome.windows.remove(svWinId);}catch(e){}svWinId=null;}},12000);}
async function svReady(tabId){const t0=Date.now();await new Promise(r=>setTimeout(r,1200));
  while(Date.now()-t0<25000){let tab;try{tab=await chrome.tabs.get(tabId);}catch(e){throw new Error('CLOSED');}
    if(tab.status==='complete'&&/^https:\/\/www\.serve\.co\.kr\//.test(tab.url||''))return;await new Promise(r=>setTimeout(r,600));}throw new Error('TIMEOUT');}
async function svRun(tabId,args){let rs;
  try{rs=await chrome.scripting.executeScript({target:{tabId},func:SVPAGE,args});}catch(e){throw new Error(/error page/i.test(String(e&&e.message))?'NET':'NOPERM');}
  return rs&&rs[0]&&rs[0].result;}
function svLock(fn){if(svBusy)throw new Error('BUSY');svBusy=(async()=>{try{return await fn();}finally{svBusy=null;svDone();}})();return svBusy;}
/* 한 건: m(종류 칸) 추측 순서대로 열어 머리 글(면적·층)이 제대로 나오는 것을 씀 */
const SV_M={'1':[1,2,3,4,5],'2':[2,1,3,4,5],'3':[3,2,1,4,5],'4':[4,5,2,1,3],'5':[5,4,2,1,3]};
function svFetch(no,m){
  if(!/^\d{6,12}$/.test(String(no)))throw new Error('BADNO');
  return svLock(async()=>{
    let last=null;
    for(const mm of (SV_M[String(m||'')]||SV_M['2'])){
      const tabId=await svTab(svUrl(no,mm));await svReady(tabId);
      let r;try{r=await svRun(tabId,['one',String(no)]);}
      catch(e){if((e&&e.message)!=='NET')throw e;try{await chrome.tabs.reload(tabId);}catch(e2){throw new Error('CLOSED');}await svReady(tabId);r=await svRun(tabId,['one',String(no)]);} /* 처음 열 때 오류 화면이면 한 번 새로고침 */
      if(!r)throw new Error('NET');if(r.gone)throw new Error('GONE');if(r.err)throw new Error(r.err);
      last=Object.assign(r,{url:svUrl(no,mm),m:mm});if(!r.undef)return last;
    }
    return last;
  });
}
function svOffice(id,start,n){
  id=String(id||'').trim().replace(/^https?:\/\//,'').replace(/\.serve\.co\.kr.*$/,'');if(!/^[\w-]{3,40}$/.test(id))throw new Error('NOSV');
  start=Math.max(0,+start||0);n=Math.min(60,Math.max(1,+n||40));
  return svLock(async()=>{
    const want=SV+'good/map?bi='+encodeURIComponent(id)+'&m=1';let tabId=null;
    if(start>0&&svWinId!=null){try{const w=await chrome.windows.get(svWinId,{populate:true});const t=w.tabs&&w.tabs[0];if(t&&/^https:\/\/www\.serve\.co\.kr\/good\/map/.test(t.url||''))tabId=t.id;}catch(e){svWinId=null;}}
    if(tabId==null){tabId=await svTab(want);await svReady(tabId);}
    let r;try{r=await svRun(tabId,['office',String(start),n]);}
    catch(e){if((e&&e.message)!=='NET'||start>0)throw e;try{await chrome.tabs.reload(tabId);}catch(e2){throw new Error('CLOSED');}await svReady(tabId);r=await svRun(tabId,['office',String(start),n]);}
    if(!r)throw new Error('NET');if(!r.ok)throw new Error(r.error||'ERR');
    return r;
  });
}
/* 네이버부동산: 사용자 크롬에서 매물 화면(fin.land.naver.com/articles/번호)을 창으로 열어 읽기만 함 — 네이버 내부 자료 주소는 부르지 않음.
   상세 칸의 글 조각을 한 줄씩(lines), 관리비 "상세보기" 팝업 글(fee), 중개사무소 매물 목록 주소(realtor)를 돌려줌.
   일괄: 중개사무소 매물 목록(realtors/아이디)을 내려 보며 매물번호를 모음. */
const NV='https://fin.land.naver.com/';
async function NVPAGE(mode,want){
  const sl=ms=>new Promise(r=>setTimeout(r,ms));
  const lines=(el,max)=>{const out=[];if(!el)return out;const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,{acceptNode:n=>{const p=n.parentElement;if(!p||/^(SCRIPT|STYLE|NOSCRIPT|SVG|TEMPLATE)$/i.test(p.tagName)||p.closest('svg'))return NodeFilter.FILTER_REJECT;return String(n.nodeValue||'').trim()?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;}});let n;while((n=w.nextNode())&&out.length<(max||2000)){for(const x of String(n.nodeValue).split(/\n+/)){const y=x.replace(/[ \t\u00a0]+/g,' ').trim();if(y)out.push(y);}}return out;}; /* 글 조각 안의 줄바꿈(매물 소개)은 줄로 나눔 */
  const bodyT=()=>String(document.body&&document.body.innerText||'');
  const blocked=()=>/자동입력\s*방지|보안\s*문자|비정상적인\s*(접근|트래픽)|일시적으로\s*제한|captcha/i.test(bodyT());
  if(mode==='one'){
    const no=String(want);const has=e=>{const t=e.textContent||'';return t.includes('기본 정보')&&t.includes('매물번호')&&t.includes(no)&&/등록번호|중개소/.test(t);};
    let panel=null;const t0=Date.now();
    while(Date.now()-t0<20000){if(blocked())return {blocked:true};
      const c=[...document.querySelectorAll('div,section,article,aside,main')].filter(has);if(c.length){panel=c.sort((a,b)=>(a.textContent||'').length-(b.textContent||'').length)[0];break;}
      if(Date.now()-t0>6000&&/삭제된\s*매물|존재하지\s*않|거래(가)?\s*완료된|노출(이)?\s*종료|찾을\s*수\s*없/.test(bodyT()))return {gone:true};
      await sl(400);}
    if(!panel)return {err:'NOTFOUND'};
    await sl(600);
    const L=lines(panel,2500);
    /* 관리비 줄의 "상세보기"만 누름(보기 전용) */
    let fee='';const fb=[...panel.querySelectorAll('button,a')].find(b=>{if((b.innerText||'').trim()!=='상세보기')return false;let r=b;for(let k=0;k<4&&r;k++){r=r.parentElement;const t=(r&&r.textContent||'').replace(/\s+/g,' ');if(r&&t.length<90&&/관리비/.test(t))return true;}return false;});
    const feeLike=()=>[...document.querySelectorAll('div,section')].filter(d=>d.offsetParent!==null&&/관리비/.test(d.textContent||'')&&/부과|포함|기준|정액|항목/.test(d.textContent||'')&&(d.textContent||'').length<1500);
    if(fb&&fb.tagName!=='A'){const before=new Set([...document.querySelectorAll('[role="dialog"],[aria-modal="true"]'),...feeLike()]);try{fb.click();}catch(e){}await sl(1100);
      let dlg=[...document.querySelectorAll('[role="dialog"],[aria-modal="true"]')].filter(d=>!before.has(d)&&/관리비/.test(d.textContent||''))[0];
      if(!dlg){dlg=feeLike().filter(d=>!before.has(d)).sort((a,b)=>(a.textContent||'').length-(b.textContent||'').length)[0];} /* 누른 뒤 새로 보이는 칸만 */
      if(dlg){fee=lines(dlg,200).join('\n');const cl=[...dlg.querySelectorAll('button')].find(b=>/닫기|close/i.test((b.innerText||'')+' '+(b.getAttribute('aria-label')||'')+' '+String(b.className||'')));if(cl){try{cl.click();}catch(e){}}else document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));}}
    const rl=[...panel.querySelectorAll('a[href*="/realtors/"]')].map(a=>a.getAttribute('href')||'').find(h=>/\/realtors\/[\w-]+/.test(h))||'';
    return {no,lines:L,fee:fee.slice(0,3000),realtor:(rl.match(/\/realtors\/([\w-]+)/)||[])[1]||''};
  }
  /* 중개사무소 매물 목록: 매물번호 모으기 */
  const t0=Date.now();while(Date.now()-t0<25000&&!document.querySelector('a[href*="/articles/"]')){if(blocked())return {ok:false,error:'BLOCKED'};await sl(500);}
  const first=document.querySelector('a[href*="/articles/"]');if(!first)return {ok:false,error:'EMPTY'};
  const total=+((bodyT().match(/매물\s*([\d,]+)\s*개/)||[])[1]||'0').replace(/,/g,'');
  let box=first.parentElement;while(box&&box!==document.body){const cs=getComputedStyle(box);if(box.scrollHeight>box.clientHeight+40&&/(auto|scroll)/.test(cs.overflowY))break;box=box.parentElement;}
  if(!box||box===document.body)box=document.scrollingElement||document.documentElement;
  const ids=new Set();let still=0;if(want==='again'){box.scrollTop=0;await sl(500);}
  for(let i=0;i<400;i++){const before=ids.size;document.querySelectorAll('a[href*="/articles/"]').forEach(a=>{const m=(a.getAttribute('href')||'').match(/\/articles\/(\d{8,12})/);if(m)ids.add(m[1]);});
    if(total&&ids.size>=total)break;still=ids.size===before?still+1:0;if(still>=8)break;if(blocked())return {ok:false,error:'BLOCKED',ids:[...ids],total};
    box.scrollTop=box.scrollTop+Math.max(300,box.clientHeight*0.85);box.dispatchEvent(new Event('scroll'));window.dispatchEvent(new Event('scroll'));await sl(650);} /* 가려진 창에서는 스크롤 알림이 가지 않아 직접 알림(2.6.3) */
  return {ok:true,total,ids:[...ids]};
}
let nvBusy=null,nvWinId=null,nvIdle=null;
async function nvTab(url){
  clearTimeout(nvIdle);
  if(nvWinId!=null){try{const w=await chrome.windows.get(nvWinId,{populate:true});const t=w.tabs&&w.tabs[0];if(t){await chrome.tabs.update(t.id,{url});return t.id;}}catch(e){nvWinId=null;}}
  const w=await readerWin({url});nvWinId=w.id;const t=w.tabs&&w.tabs[0];if(!t)throw new Error('NOTAB');return t.id;
}
function nvDone(){clearTimeout(nvIdle);nvIdle=setTimeout(async()=>{if(nvBusy)return;if(nvWinId!=null){try{await chrome.windows.remove(nvWinId);}catch(e){}nvWinId=null;}},12000);}
async function nvReadyTab(tabId){const t0=Date.now();await new Promise(r=>setTimeout(r,1200));
  while(Date.now()-t0<25000){let tab;try{tab=await chrome.tabs.get(tabId);}catch(e){throw new Error('CLOSED');}
    if(tab.status==='complete'&&/^https:\/\/fin\.land\.naver\.com\//.test(tab.url||''))return;await new Promise(r=>setTimeout(r,600));}throw new Error('TIMEOUT');}
async function nvRun(tabId,args){let rs;try{rs=await chrome.scripting.executeScript({target:{tabId},func:NVPAGE,args});}catch(e){throw new Error(/error page/i.test(String(e&&e.message))?'NET':'NOPERM');}return rs&&rs[0]&&rs[0].result;}
function nvLock(fn){if(nvBusy)throw new Error('BUSY');nvBusy=(async()=>{try{return await fn();}finally{nvBusy=null;nvDone();}})();return nvBusy;}
function nvFetch(no){
  if(!/^\d{8,12}$/.test(String(no)))throw new Error('BADNO');
  return nvLock(async()=>{
    const url=NV+'articles/'+no;const tabId=await nvTab(url);await nvReadyTab(tabId);
    let r;try{r=await nvRun(tabId,['one',String(no)]);}catch(e){if((e&&e.message)!=='NET')throw e;try{await chrome.tabs.reload(tabId);}catch(e2){throw new Error('CLOSED');}await nvReadyTab(tabId);r=await nvRun(tabId,['one',String(no)]);}
    if(!r)throw new Error('NET');if(r.blocked)throw new Error('BLOCKED');if(r.gone)throw new Error('GONE');if(r.err)throw new Error(r.err);
    return Object.assign(r,{url});
  });
}
function nvOffice(id){
  id=String(id||'').trim();if(!/^[\w-]{4,40}$/.test(id))throw new Error('NONV');
  return nvLock(async()=>{
    const tabId=await nvTab(NV+'realtors/'+encodeURIComponent(id));await nvReadyTab(tabId);
    let r;try{r=await nvRun(tabId,['realtor','']);}catch(e){if((e&&e.message)!=='NET')throw e;await new Promise(q=>setTimeout(q,1500));try{await chrome.tabs.reload(tabId);}catch(e2){throw new Error('CLOSED');}await nvReadyTab(tabId);r=await nvRun(tabId,['realtor','']);} /* 첫 화면이 오류 화면이면 한 번 새로고침 */
    if(!r)throw new Error('NET');if(!r.ok)throw new Error(r.error||'ERR');
    /* 화면에 적힌 건수보다 적게 모였으면(창이 가려져 목록이 이어지지 않음) 창을 잠깐 앞으로 올려 한 번 더 모으고 다시 뒤로 보냄(2.6.3) */
    if(r.total&&r.ids.length<r.total&&nvWinId!=null){try{await chrome.windows.update(nvWinId,{focused:true});await new Promise(q=>setTimeout(q,700));const r2=await nvRun(tabId,['realtor','again']);if(r2&&Array.isArray(r2.ids))r={ok:true,total:r.total,ids:[...new Set(r.ids.concat(r2.ids))]};}catch(e){}
      try{await chrome.windows.update(nvWinId,{focused:false});}catch(e){}}
    return r;
  });
}
/* ── 이 화면 검수: 사람이 보고 있는 매물 화면의 글을 읽어 검수 화면으로 (activeTab — 누른 탭만, 사이트별 권한 없이) ── */
async function GRAB(selMode){
  try{
    const body=document.body;if(!body)return null;
    const host=location.hostname;const sel0=String(window.getSelection?getSelection():'').slice(0,20000);
    /* 매물 상세에만 나오는 칸 이름(목록·추천 매물에도 흔한 매매·전세·가격 같은 말은 뺌) */
    const KEYS=['소재지','전용','공급','면적','해당층','총층','층수','방향','입주','주차','관리비','사용승인','준공','욕실','방수','화장실','매물번호','매물종류','용도','현관','난방','융자','등록번호','대표','중개사'];
    const sc=t=>{let n=0;for(const k of KEYS)if(t.indexOf(k)>=0)n++;return n;};
    const pick=()=>{const all=body.textContent||'';const total=sc(all);let best=body,bl=all.length;
      if(total>=5){const els=body.querySelectorAll(document.querySelectorAll('div').length>8000?'main,article,section,aside':'main,article,section,aside,div,table,dl,ul');
        for(const el of els){const t=el.textContent||'';const L=t.length;if(L<150||L>=bl)continue;if(sc(t)>=total-2){best=el;bl=L;}}}
      return {best,total,all};};
    let P0=pick();let best=P0.best;
    const vis=el=>{if(!el||!el.isConnected||!el.getClientRects().length)return false;const cs=getComputedStyle(el);return cs.visibility!=='hidden'&&cs.display!=='none';};
    const lines=s=>String(s||'').split('\n').map(x=>x.replace(/\s+/g,' ').trim()).filter(x=>x.length>1);
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    /* 1. 팝업·접힌 칸 열어 읽기: 보기 전용 버튼(상세보기·더보기·?)만 누름. 부동산뱅크·당근은 화면 데이터로 읽으므로 누르지 않음 */
    const pop=[];let opened=0;
    if(!selMode&&sel0.trim().length<=20&&!/(^|\.)neonet\.co\.kr$|^realty\.daangn\.com$/.test(host)&&P0.total>=5){
      const OPEN=/^(?:[가-힣A-Za-z()·]{1,8}\s?)?(?:상세\s*보기|상세\s*정보|자세히(?:\s*보기)?|더\s*보기|펼치기|펼쳐\s*보기|전체\s*보기|내용\s*보기)$|^(?:상세|\?|ⓘ|i)$/;
      const HELP=/관리비|부과|사유|도움말|안내|설명|기준|상세|자세히/;
      const NO=/전화|문의|채팅|신고|공유|관심|찜|저장|로그인|회원|지도|로드뷰|사진|이미지|동영상|영상|비슷한|추천|다른\s*매물|매물\s*더|단지\s*더|광고|대출|계산|길찾기|복사|닫기|접기|리뷰|후기|댓글|시세|실거래|뉴스|이웃|동네|학교|학군|분양|매물\s*목록|전체\s*매물|중개사\s*매물|다른\s*중개/;
      const seen=new Set(lines(body.innerText));
      const collect=()=>{for(const l of lines(body.innerText))if(!seen.has(l)){seen.add(l);pop.push(l);}};
      const shut=async()=>{for(const d of [...document.querySelectorAll('[role=dialog],[aria-modal="true"]')].filter(vis)){const form=d.querySelector('input:not([type=hidden]),textarea,select');const c=[...d.querySelectorAll('button,[role=button]')].find(b=>{const t=((b.innerText||'')+' '+(b.getAttribute('aria-label')||'')).trim();return /^(닫기|✕|×|X|close)$/i.test(t)||/닫기|close/i.test(b.getAttribute('aria-label')||'')||(!form&&/^확인$/.test(t));});if(c)try{c.click();}catch(e){}}
        try{(document.activeElement||document).dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',keyCode:27,bubbles:true}));}catch(e){}await sleep(150);};
      const cands=[...best.querySelectorAll('button,[role=button],summary,a,[aria-expanded="false"],[aria-haspopup]')];
      const t0=Date.now();
      for(const el of cands){
        if(opened>=10||Date.now()-t0>7000||pop.join('\n').length>6000)break;
        if(!vis(el))continue;
        const tx=(el.innerText||'').replace(/\s+/g,' ').trim();const al=((el.getAttribute('aria-label')||'')+' '+(el.getAttribute('title')||'')).trim();
        if(tx.length>16)continue;
        const ok=OPEN.test(tx)||(tx.length<=2&&HELP.test(al))||(el.getAttribute('aria-expanded')==='false'&&/상세|자세히|더\s*보기|펼치|관리비/.test(tx+' '+al));
        if(!ok||NO.test(tx+' '+al))continue;
        if(el.tagName==='A'){const h=(el.getAttribute('href')||'').trim();if((h&&h!=='#'&&!/^javascript:/i.test(h))||el.target==='_blank')continue;}
        if(el.closest('a[href]')&&el.tagName!=='A'){const h=el.closest('a[href]').getAttribute('href')||'';if(h&&h!=='#'&&!/^javascript:/i.test(h))continue;}
        if(el.closest('form'))continue; /* 입력 양식 안의 버튼은 누르지 않음(<button>은 기본 type이 submit이라 type으로는 거르지 않음) */
        try{if(el.tagName==='SUMMARY'){if(el.parentElement)el.parentElement.open=true;}else el.click();}catch(e){continue;}
        opened++;await sleep(400);
        if(location.hostname!==host)break;
        collect();await shut();
      }
      if(opened){P0=pick();best=P0.best;}
    }
    let text=best.innerText||'';
    if(text.indexOf('등록번호')<0&&P0.all.indexOf('등록번호')>=0){
      let reg=null,rl=1e9;for(const el of body.querySelectorAll('div,section,aside,dl,ul,table,p')){const t=el.textContent||'';if(t.length<rl&&t.length<4000&&t.indexOf('등록번호')>=0){reg=el;rl=t.length;}}
      if(reg){let r=reg;for(let i=0;i<3&&r.parentElement&&(r.parentElement.textContent||'').length<1500;i++)r=r.parentElement;text+='\n\n'+(r.innerText||'');}
    }
    /* 2. 화면에 숨겨져 있는 칸(접힌 설명·숨은 탭·닫힌 팝업)의 글 */
    const shown=new Set(lines(text));const hid=[];const hs=new Set();
    const blockText=el=>{const c=el.cloneNode(true);c.querySelectorAll('script,style,svg,noscript,template').forEach(x=>x.remove());c.querySelectorAll('br').forEach(b=>b.replaceWith('\n'));c.querySelectorAll('div,p,li,tr,dd,dt,h1,h2,h3,h4,h5,h6,section,table').forEach(x=>x.append('\n'));c.querySelectorAll('td,th').forEach(x=>x.append('\t'));return c.textContent;};
    let n=0;
    for(const el of best.querySelectorAll('*')){
      if(++n>6000||hid.join('\n').length>5000)break;
      if(/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|SVG|PATH|OPTION|SELECT|IMG|INPUT)$/i.test(el.tagName))continue;
      let up=el.parentElement,inside=false;while(up&&up!==best){if(hs.has(up)){inside=true;break;}up=up.parentElement;}if(inside)continue;
      const cs=getComputedStyle(el);if(!(cs.display==='none'||cs.visibility==='hidden'||el.hidden))continue;
      hs.add(el);
      for(const l of lines(blockText(el)))if(!shown.has(l)&&!hid.includes(l)&&!pop.includes(l))hid.push(l);
    }
    /* 3. 마우스를 올려야 보이는 설명(title·툴팁) */
    const tip=[];
    for(const el of best.querySelectorAll('[title],[data-tooltip],[data-tip],[data-original-title],[data-bs-original-title],[aria-description]')){
      if(tip.length>=40)break;
      const v=(el.getAttribute('data-tooltip')||el.getAttribute('data-tip')||el.getAttribute('data-original-title')||el.getAttribute('data-bs-original-title')||el.getAttribute('aria-description')||el.getAttribute('title')||'').replace(/\s+/g,' ').trim();
      if(v.length<4||v.length>300||shown.has(v)||tip.includes(v)||(el.innerText||'').trim()===v)continue;tip.push(v);
    }
    const popL=pop.filter(l=>!shown.has(l));
    return {url:location.href,title:document.title,text:text.slice(0,40000),full:(body.innerText||'').slice(0,80000),score:sc(text),
      extra:{pop:popL.slice(0,300),hid:hid.slice(0,300),tip,opened},
      sel:sel0,top:window===window.top,
      html:/(^|\.)neonet\.co\.kr$|^realty\.daangn\.com$/.test(host)?document.documentElement.outerHTML:null};
  }catch(e){return null;}
}
async function grabTab(tab,selText){
  const at=Date.now();const url=String((tab&&tab.url)||'');
  const fail=async e=>{await setLocal({page:{at,url,error:e}});chrome.tabs.create({url:APP+'?page='+at,index:tab?tab.index+1:undefined});};
  if(!tab||tab.id==null)return fail('NOTAB');
  if(/^(chrome|edge|about|chrome-extension|devtools|view-source):/i.test(url)||/^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore)/.test(url))return fail('RESTRICTED');
  let rs=null;
  const sm=!!selText;
  try{rs=await chrome.scripting.executeScript({target:{tabId:tab.id,allFrames:true},func:GRAB,args:[sm]});}
  catch(e){try{rs=await chrome.scripting.executeScript({target:{tabId:tab.id},func:GRAB,args:[sm]});}catch(e2){return fail('RESTRICTED');}}
  const got=(rs||[]).map(r=>r&&r.result).filter(Boolean);
  if(!got.length)return fail('EMPTY');
  got.sort((a,b)=>(b.score-a.score)||((b.top?1:0)-(a.top?1:0)));
  const g=got[0];
  if(selText&&!g.sel)g.sel=String(selText).slice(0,20000);
  /* 부동산뱅크 매물 화면이면 예전처럼 매물번호 검수(당근 비교·수정 바로가기 포함) */
  const bk=g.html&&/^https:\/\/www\.neonet\.co\.kr\/novo-rebank\/view\/offerings\/OfferingsDetail\.neo/.test(g.url)?(g.text.match(/매물번호\s*:?\s*(\d{6,12})/)||[])[1]:null;
  if(bk&&!g.sel){const o={};o['stash_'+bk]={html:g.html,url:g.url,at};await setLocal(o);chrome.tabs.create({url:APP+'?no='+bk+'&from=page',index:tab.index+1});return;}
  await setLocal({page:Object.assign(g,{at})});
  chrome.tabs.create({url:APP+'?page='+at,index:tab.index+1});
}
function makeMenus(){try{chrome.contextMenus.removeAll(()=>{chrome.contextMenus.create({id:'balpum-page',title:'이 화면 매물광고 검수',contexts:['page','frame','link','image']});chrome.contextMenus.create({id:'balpum-sel',title:'선택한 글 매물광고 검수',contexts:['selection']});});}catch(e){}}
chrome.runtime.onInstalled.addListener(makeMenus);
chrome.runtime.onStartup.addListener(makeMenus);
chrome.contextMenus.onClicked.addListener((info,tab)=>{if(info.menuItemId==='balpum-page'||info.menuItemId==='balpum-sel')grabTab(tab,info.menuItemId==='balpum-sel'?info.selectionText:'');});
/* 다른 광고업체 연결용: 사용자가 설정에서 허용한 사이트만 읽음(optional_host_permissions). 같은 사이트는 3초 간격 */
const lastHit={};
async function fetchPage(u){
  let url;try{url=new URL(String(u||''));}catch(e){throw new Error('BADURL');}
  if(url.protocol!=='https:')throw new Error('BADURL');
  const ok=await chrome.permissions.contains({origins:[url.origin+'/*']});if(!ok)throw new Error('NOPERM');
  const w=3000-(Date.now()-(lastHit[url.host]||0));if(w>0)await new Promise(r=>setTimeout(r,w));lastHit[url.host]=Date.now();
  let r;try{r=await fetch(url.href,{credentials:'include',cache:'no-store'});}catch(e){throw new Error('NET');}
  if(r.status===404||r.status===410)throw new Error('NOTFOUND');if(!r.ok)throw new Error('NET');
  const buf=await r.arrayBuffer();const ct=r.headers.get('content-type')||'';
  let cs=(ct.match(/charset=([\w-]+)/i)||[])[1];
  if(!cs){const head=new TextDecoder('latin1').decode(buf.slice(0,4000));cs=(head.match(/charset=["']?([\w-]+)/i)||[])[1];}
  let html;try{html=new TextDecoder(cs||'utf-8').decode(buf);}catch(e){html=new TextDecoder('utf-8').decode(buf);}
  return {url:r.url||url.href,html};
}
const getLocal=k=>new Promise(res=>chrome.storage.local.get([k],r=>res(r&&r[k])));
const setLocal=o=>new Promise(res=>chrome.storage.local.set(o,res));
const delLocal=k=>new Promise(res=>chrome.storage.local.remove(k,res));
function cleanItems(a){const seen=new Set();return (Array.isArray(a)?a:[]).map(x=>({no:String(x&&x.no||'').replace(/\D/g,''),deal:String(x.deal||'').slice(0,10),kind:String(x.kind||'').slice(0,20),addr:String(x.addr||'').slice(0,40),name:String(x.name||'').slice(0,60),detail:String(x.detail||'').slice(0,80),...(x.cp==='sv'?{cp:'sv',m:String(x.m||'').slice(0,2),pg:x.pg&&typeof x.pg==='object'?{url:String(x.pg.url||'').slice(0,300),text:String(x.pg.text||'').slice(0,9000),fee:String(x.pg.fee||'').slice(0,2000)}:undefined}:(x.cp==='fos'||x.cp==='mk'||x.cp==='nv'||x.cp==='da')?{cp:x.cp}:{})})).filter(x=>/^\d{5,12}$/.test(x.no)&&!seen.has(x.no)&&seen.add(x.no)).slice(0,600);}
async function needPin(pin){const l=await loadLock();if(!l)throw new Error('NOLOCK');if(!(await checkPin(String(pin||''))))throw new Error('PIN');}
async function handle(type,p,sender){
  switch(type){
    case 'fetchBank':return await bankFetch(p.no);
    case 'getStash':{if(!/^\d{6,12}$/.test(String(p.no)))return null;const k='stash_'+p.no;const st=await getLocal(k);if(st){await delLocal(k);if(Date.now()-st.at<10*60*1000)return {url:st.url,html:st.html};}return null;}
    case 'getConfig':return {company:await loadCompany(),me:await loadMe()};
    case 'getHistory':return await loadHistory();
    case 'saveHistory':{const it=p.item||{};if(!/^\d{6,12}$/.test(String(it.no)))throw new Error('BADNO');await saveHistory({no:String(it.no),k:/^(bank|nv|sv|fos|mk|dg|page)$/.test(String(it.k||''))?String(it.k):'',title:String(it.title||'').slice(0,80),at:String(it.at||''),v:+it.v||0,w:+it.w||0,r:+it.r||0,by:String(it.by||'').slice(0,20)});return true;}
    case 'deleteHistory':await deleteHistory(String(p.no));await delLocal('stash_'+p.no);return true;
    case 'clearHistory':await clearHistory();return true;
    case 'openOptions':chrome.runtime.openOptionsPage();return true;
    case 'dgArticle':return await dgArticle(String(p.id||''));
    case 'dgIndex':return await dgIndex(!!p.force);
    case 'svFetch':return await svFetch(String(p.no||''),String(p.m||''));
    case 'svOffice':return await svOffice(p.id,p.start,p.n);
    case 'nvFetch':return await nvFetch(String(p.no||''));
    case 'nvOffice':return await nvOffice(p.id);
    case 'getLockState':return {locked:!!(await loadLock()),empty:companyEmpty(await loadCompany())};
    case 'getBatch':return (await getLocal('batch'))||null;
    case 'saveBatch':{const b=await getLocal('batch');if(!b)return false;const res=(p.results&&typeof p.results==='object')?p.results:{};b.results=res;await setLocal({batch:b});return true;}
    case 'clearBatch':await delLocal('batch');return true;
    case 'getPage':{const pg=await getLocal('page');if(!pg||String(pg.at)!==String(p.at||pg.at)||Date.now()-pg.at>60*60*1000)return null;return pg;}
    case 'fetchPage':return await fetchPage(p.url);
    case 'hostAllowed':{try{const o=new URL(String(p.url||'')).origin;return await chrome.permissions.contains({origins:[o+'/*']});}catch(e){return false;}}
    case 'setFlags':{if(typeof p.licBatch==='boolean')await setLocal({licBatch:p.licBatch});return true;}
    case 'setLicense':{const code=String(p.code||'').trim().toUpperCase().replace(/\s+/g,'');if(!/^BP(-[A-Z0-9]{4}){3}$/.test(code))throw new Error('BADCODE');const co=await loadCompany();if(co.license===code)return true;co.license=code;await new Promise(r=>chrome.storage.sync.set({company:co},r));return true;}
    case 'startBatchList':{if(!(p.auto&&await isAutoTab(sender)))await needPin(p.pin);const items=cleanItems(p.items);if(!items.length)throw new Error('EMPTY');await setLocal({batch:{items,at:Date.now(),results:{}}});return items.length;}
    case 'keyOk':{const k=String(p.k||'');const h=String(p.h||'');if(!/^(bld|vw)$/.test(k)||!/^[0-9a-f]{16}$/.test(h))throw new Error('BAD');const m=(await getLocal('keyOk'))||{};m[k]={h,at:Date.now()};await setLocal({keyOk:m});return true;} /* 검수에서 인증키가 작동함 — 설정 화면에서 접기(2.6.2) */
    case 'readUrl':return await readUrl(String(p.url||''));
    case 'daOffice':return await daOffice(String(p.id||''));
    case 'readPerm':{try{const o=new URL(String(p.url||'')).origin;return READ_ORIGINS.includes(o)?await chrome.permissions.contains({origins:[o+'/*']}):false;}catch(e){return false;}}
    case 'openOptionsAt':{const h=/^[a-z]{2,12}$/.test(String(p.hash||''))?'#'+p.hash:'';chrome.tabs.create({url:chrome.runtime.getURL('options.html')+h});return true;}
    case 'sleep':{const ms=Math.max(0,Math.min(60000,+p.ms||0));await new Promise(r=>setTimeout(r,ms));return true;}
    case 'autoStart':{if(!(await isAutoTab(sender)))throw new Error('NOAUTO');const a=(await getLocal('auto'))||{};return {on:!!a.on,at:a.at||''};}
    case 'autoDone':{if(!(await isAutoTab(sender)))throw new Error('NOAUTO');await autoFinish(p||{},sender);return true;}
    case 'autoState':{const a=(await getLocal('auto'))||{};return {on:!!a.on,at:a.at||'',last:a.last||'',result:a.result||null};}
    /* 일괄 점검(2.6.0): 부동산뱅크 공개 화면에 안 나오는 칸(화장실 수·주차대수 0·위반건축물 여부)을, 점검을 시작한 관리자 목록 탭에서 그 매물의 수정 화면을 읽어(GET만, 저장 안 함) 채움 */
    case 'readAgencyEdit':{const no=String(p.no||'').replace(/\D/g,''),gbn=String(p.gbn||'');if(!/^\d{6,12}$/.test(no)||!/^[A-Z]{2}$/.test(gbn))throw new Error('BADNO');
      /* 2.6.1: ① 일괄 점검을 시작한 관리자 목록 탭 ② 열려 있는 관리자 목록 탭 ③ 둘 다 없으면 여기서 직접 수정 화면을 읽어 소재지 지번만(한 건 검수의 건축물대장 조회용) — 모두 GET, 저장 안 함 */
      const viaTab=id=>new Promise(res=>{try{chrome.tabs.sendMessage(id,{readEdit:{no,gbn}},r=>{if(chrome.runtime.lastError)return res(null);res(r&&r.ok?r.f:null);});}catch(e){res(null);}});
      const t=await getLocal('agencyTab');if(t&&t.id&&Date.now()-t.at<=12*3600*1000){const f=await viaTab(t.id);if(f)return f;}
      try{const tabs=await chrome.tabs.query({url:'https://agency.neonet.co.kr/novo-agency/view/offerings/NaverOfferingsList.neo*'});for(const tb of tabs.slice(0,2)){const f=await viaTab(tb.id);if(f)return f;}}catch(e){}
      return await agencyAddrDirect(no,gbn);}
    case 'autoSeen':{const a=(await getLocal('auto'))||{};if(a.result){a.result.seen=true;await setLocal({auto:a});}try{await chrome.action.setBadgeText({text:''});}catch(e){}return true;}
  }
  throw new Error('UNKNOWN');
}
chrome.runtime.onMessage.addListener((m,sender,send)=>{
  if(m&&m.open&&sender.tab&&/^https:\/\/www\.neonet\.co\.kr\//.test(sender.url||'')){chrome.tabs.create({url:APP+'?no='+encodeURIComponent(m.open)+'&from=page'});return;}
  if(m&&m.batchStart&&sender.tab&&/^https:\/\/agency\.neonet\.co\.kr\//.test(sender.url||'')){
    (async()=>{await needPin(m.pin);const items=cleanItems(m.batchStart.items);if(!items.length)throw new Error('EMPTY');
      await setLocal({batch:{items,at:Date.now(),results:{}},agencyTab:{id:sender.tab.id,at:Date.now()}});chrome.tabs.create({url:APP+'batch.html'});return items.length;})()
      .then(n=>send({ok:true,n})).catch(e=>send({ok:false,error:(e&&e.message)||'ERR'}));
    return true;}
  if(m&&m.grabActive&&!sender.tab){chrome.tabs.query({active:true,currentWindow:true},ts=>{grabTab(ts&&ts[0]).then(()=>send({ok:true})).catch(e=>send({ok:false,error:(e&&e.message)||'ERR'}));});return true;}
  if(!m||!m.bridge)return;
  if(!(sender.url||'').startsWith(APP)){send({ok:false,error:'ORIGIN'});return;}
  handle(m.type,m.payload||{},sender).then(d=>send({ok:true,data:d})).catch(e=>send({ok:false,error:(e&&e.message)||'ERR'}));
  return true;
});

/* ── 다른 플랫폼 매물·블로그 글 읽기 (2.5.0): 직방·다방·피터팬·네이버 블로그. 설정에서 "읽기 허용"을 한 번 눌러야 함(optional_host_permissions).
   창을 열어 화면이 다 그려진 뒤 "이 화면 검수"와 같은 방법(GRAB)으로 읽고, 1분 쉬면 창을 닫음. 판정·칸 읽기는 검수 사이트가 함 ── */
/* 부동산뱅크 중개회원 관리자 수정 화면에서 소재지 지번만 읽음(2.6.1) — 로그인돼 있어야 함. 서비스 워커엔 DOMParser가 없어 숨은 입력칸 값만 정규식으로 */
let agLast=0;
async function agencyAddrDirect(no,gbn){
  const wait=1500-(Date.now()-agLast);if(wait>0)await new Promise(r=>setTimeout(r,wait));agLast=Date.now();
  let r;try{r=await fetch('https://agency.neonet.co.kr/novo-agency/view/offerings/OfferingsRegister.neo?offerings_cd='+no+'&offerings_gbn='+gbn+'&page=1&call_gbn=naver_list&write_gbn=MOD',{credentials:'include',cache:'no-store'});}catch(e){return null;}
  if(!r.ok)return null;const h=dec(await r.arrayBuffer());
  const iv=n=>{const m=h.match(new RegExp('<input[^>]*\\bname\\s*=\\s*["\']?'+n+'(?=["\'\\s/>])["\']?[^>]*>','i'));if(!m)return '';const v=m[0].match(/\bvalue\s*=\s*(?:"([^"]*)"|'([^']*)')/i);return v?String(v[1]!=null?v[1]:v[2]).trim():'';};
  const n1=iv('house_no1'),n2=iv('house_no2'),ty=iv('house_type'),dc=(iv('dong_cd').match(/^\d{10}/)||[''])[0];
  if(!/^\d{1,4}$/.test(n1)||/^Y$/i.test(iv('is_virtual_addr')))return null;
  const f={jibun:(ty==='M'?'산 ':'')+n1+(/^\d{1,4}$/.test(n2)&&n2!=='0'?'-'+n2:''),direct:true};if(dc)f.bjd=dc;const ri=iv('ri_nm');if(ri)f.ri=ri.slice(0,20);const dt=iv('detail_addr');if(dt)f.dtl=dt.slice(0,60);
  return f;
}
const READ_ORIGINS=['https://www.zigbang.com','https://www.dabangapp.com','https://www.peterpanz.com','https://m.blog.naver.com','https://blog.naver.com','https://land.daara.co.kr'];
let rdBusy=false,rdWinId=null,rdIdle=null;
async function readUrl(u){
  let url;try{url=new URL(u);}catch(e){throw new Error('BADURL');}
  if(url.protocol!=='https:'||!READ_ORIGINS.includes(url.origin))throw new Error('BADURL');
  if(!(await chrome.permissions.contains({origins:[url.origin+'/*']})))throw new Error('NOPERM');
  if(rdBusy)throw new Error('BUSY');rdBusy=true;clearTimeout(rdIdle);
  try{
    let tabId=null;
    if(rdWinId!=null){try{const w=await chrome.windows.get(rdWinId,{populate:true});const t=w.tabs&&w.tabs[0];if(t){await chrome.tabs.update(t.id,{url:url.href});tabId=t.id;}}catch(e){rdWinId=null;}}
    if(tabId==null){const w=await readerWin({url:url.href});rdWinId=w.id;tabId=w.tabs&&w.tabs[0]&&w.tabs[0].id;if(tabId==null)throw new Error('NOTAB');}
    const t0=Date.now();await new Promise(r=>setTimeout(r,1500));
    while(Date.now()-t0<30000){let tab;try{tab=await chrome.tabs.get(tabId);}catch(e){throw new Error('CLOSED');}if(tab.status==='complete')break;await new Promise(r=>setTimeout(r,600));}
    let best=null;
    for(let i=0;i<4;i++){await new Promise(r=>setTimeout(r,i?1800:2200));
      let rs=null;try{rs=await chrome.scripting.executeScript({target:{tabId,allFrames:true},func:GRAB,args:[false]});}catch(e){try{rs=await chrome.scripting.executeScript({target:{tabId},func:GRAB,args:[false]});}catch(e2){throw new Error('NOPERM');}}
      const got=(rs||[]).map(r=>r&&r.result).filter(Boolean).sort((a,b)=>(b.score-a.score)||((b.top?1:0)-(a.top?1:0)));
      if(got[0]&&(!best||got[0].score>best.score))best=got[0];
      if(best&&best.score>=6)break;}
    if(!best)throw new Error('EMPTY');
    let tu=url.href;try{tu=(await chrome.tabs.get(tabId)).url||tu;}catch(e){}
    return Object.assign(best,{url:tu,req:url.href});
  }finally{rdBusy=false;rdIdle=setTimeout(async()=>{if(rdBusy)return;if(rdWinId!=null){try{await chrome.windows.remove(rdWinId);}catch(e){}rdWinId=null;}},12000);}
}
/* ── 매일 자동 점검 (2.5.0): 대표 PC + 일괄 점검이 켜진 사용 코드 + 설정에서 켠 경우에만.
   정한 시각이 지나고 그날 아직 안 했으면(크롬이 켜져 있을 때, 꺼져 있었으면 다음에 켤 때) 일괄 점검 화면을 작은 창으로 열어
   네이버 중개사무소 매물 전체(+당근)를 점검 → 끝나면 아이콘에 새 위반 수, 알림을 허용했으면 알림. 대표 비밀번호는 켤 때 한 번만 ── */
let autoRunMem=null;
function autoBusy(){return !!(autoRunMem&&Date.now()-autoRunMem.at<4*3600*1000);}
async function isAutoTab(sender){const r=autoRunMem||(await getLocal('autoRun'));return !!(r&&sender&&sender.tab&&sender.tab.id===r.tab&&Date.now()-r.at<4*3600*1000);}
const kstNow=()=>{const d=new Date(Date.now()+9*3600*1000);return {day:d.toISOString().slice(0,10),hm:d.toISOString().slice(11,16)};};
async function autoTick(){
  try{const a=(await getLocal('auto'))||{};if(!a.on||!/^\d{2}:\d{2}$/.test(a.at||''))return;
    const [boss,lb]=[!!(await getLocal('boss')),!!(await getLocal('licBatch'))];if(!boss||!lb)return;
    const n=kstNow();if(a.last===n.day||n.hm<a.at)return;
    const r=await getLocal('autoRun');if(r&&Date.now()-r.at<4*3600*1000)return;
    a.last=n.day;await setLocal({auto:a});
    const w=await chrome.windows.create({url:APP+'batch.html?auto=1',type:'popup',width:760,height:640,focused:false});
    const tab=w.tabs&&w.tabs[0];if(!tab)return;autoRunMem={tab:tab.id,win:w.id,at:Date.now()};await setLocal({autoRun:autoRunMem});
    try{await chrome.windows.update(w.id,{state:'minimized'});}catch(e){}
  }catch(e){}
}
async function autoFinish(p,sender){
  const a=(await getLocal('auto'))||{};
  const res={at:Date.now(),n:+p.n||0,v:+p.v||0,w:+p.w||0,nv:+p.newV||0,err:String(p.err||'').slice(0,40),msg:String(p.msg||'').slice(0,200),seen:false};
  a.result=res;await setLocal({auto:a});
  try{await chrome.action.setBadgeBackgroundColor({color:res.err?'#b45309':res.nv?'#c62828':'#2e7d32'});await chrome.action.setBadgeText({text:res.err?'!':res.nv?String(res.nv):'✓'});}catch(e){}
  try{if(await chrome.permissions.contains({permissions:['notifications']}))chrome.notifications.create('balpum-auto',{type:'basic',iconUrl:'icons/icon128.png',title:'매물광고 자동 점검 '+(res.err?'멈춤':'끝'),message:res.msg||('매물 '+res.n+'건 · 위반 '+res.v+'건(새로 생김 '+res.nv+'건) · 확인 '+res.w+'건'),priority:1});}catch(e){}
  const r=autoRunMem||(await getLocal('autoRun'));autoRunMem=null;await delLocal('autoRun');
  if(r&&r.win!=null)setTimeout(()=>{chrome.windows.remove(r.win).catch(()=>{});},8000);
}
try{chrome.notifications.onClicked.addListener(id=>{if(id==='balpum-auto'){chrome.tabs.create({url:APP+'batch.html'});chrome.notifications.clear(id);}});}catch(e){}
chrome.alarms.onAlarm.addListener(al=>{if(al.name==='balpum-auto')autoTick();});
const autoArm=()=>{try{chrome.alarms.create('balpum-auto',{periodInMinutes:10,delayInMinutes:1});}catch(e){}};
chrome.runtime.onInstalled.addListener(autoArm);chrome.runtime.onStartup.addListener(()=>{autoArm();setTimeout(autoTick,90000);});
chrome.windows.onRemoved.addListener(async id=>{const r=autoRunMem||(await getLocal('autoRun'));if(r&&r.win===id){autoRunMem=null;await delLocal('autoRun');}});
getLocal('autoRun').then(r=>{if(r&&Date.now()-r.at<4*3600*1000&&!autoRunMem)autoRunMem=r;}).catch(()=>{});

/* ── 읽기 창 (2.5.0, 대표 요청 "검수할 때 팝업이 안 떴으면"): 네이버·당근·써브·직방 등 화면을 읽는 창은 앞으로 나오지 않게(포커스 없이) 열고,
   창 안은 "매물광고 검수 중입니다" 화면으로 덮어 매물 화면이 보이지 않게 함(reader.js — 이 창들에서만). 다 읽으면 12초 뒤 저절로 닫힘.
   글 읽기에는 영향 없음: 덮개는 <body> 밖(<html> 바로 아래)에 붙고, 읽기는 <body> 안 글만 봄 ── */
const RD_KEY='readerTabs';
async function readerSet(){try{const x=await chrome.storage.session.get(RD_KEY);return new Set((x&&x[RD_KEY])||[]);}catch(e){return new Set();}}
async function readerAdd(id){const s=await readerSet();s.add(id);try{await chrome.storage.session.set({[RD_KEY]:[...s].slice(-30)});}catch(e){}}
async function readerWin(o){const w=await chrome.windows.create(Object.assign({type:'popup',width:1280,height:900,focused:false},o));const t=w.tabs&&w.tabs[0];if(t)await readerAdd(t.id);return w;}
chrome.tabs.onRemoved.addListener(async id=>{const s=await readerSet();if(s.delete(id)){try{await chrome.storage.session.set({[RD_KEY]:[...s]});}catch(e){}}});
chrome.runtime.onMessage.addListener((m,sender,send)=>{if(!m||!m.reader||!sender.tab)return;readerSet().then(s=>send({yes:s.has(sender.tab.id),msg:'화면을 읽는 동안만 잠깐 열리는 창입니다. 다 읽으면 저절로 닫힙니다 — 닫지 마세요.'}));return true;});
/* reader.js는 읽기 권한이 있는 사이트에만 등록(허용한 플랫폼이 바뀌면 다시 등록) */
const RD_HOSTS=['https://fin.land.naver.com/*','https://realty.daangn.com/*','https://www.serve.co.kr/*','https://www.rfine.kr/*','https://land.mk.co.kr/*','https://www.zigbang.com/*','https://www.dabangapp.com/*','https://www.peterpanz.com/*','https://m.blog.naver.com/*','https://blog.naver.com/*','https://land.daara.co.kr/*'];
async function readerReg(){try{const ok=[];for(const h of RD_HOSTS){if(await chrome.permissions.contains({origins:[h]}))ok.push(h);}
  try{await chrome.scripting.unregisterContentScripts({ids:['balpum-reader']});}catch(e){}
  if(ok.length)await chrome.scripting.registerContentScripts([{id:'balpum-reader',matches:ok,js:['reader.js'],runAt:'document_start',allFrames:false,persistAcrossSessions:true}]);}catch(e){}}
chrome.runtime.onInstalled.addListener(readerReg);chrome.runtime.onStartup.addListener(readerReg);
try{chrome.permissions.onAdded.addListener(readerReg);chrome.permissions.onRemoved.addListener(readerReg);}catch(e){}

/* ── 산업부동산(land.daara.co.kr) 중개사무소 매물 목록 (2.5.1): 목록과 쪽 번호가 화면에서 그려짐 →
   창을 열어 쪽 번호를 눌러 가며 매물번호만 모음(보기만 함, 설정의 "읽기 허용" 필요). 매물 한 건은 readUrl로 읽음 ── */
function DA_READ(){const ids=[...new Set([...document.querySelectorAll('a[href*="sell_idx="]')].map(a=>((a.getAttribute('href')||'').match(/sell_idx=(\d{5,10})/)||[])[1]).filter(Boolean))];
  return {ids,name:String(document.title||'').replace(/\s*상세\s*-\s*산업부동산.*$/,'').trim()};}
function DA_NEXT(n){const box=[...document.querySelectorAll('.page-list,.paging,.pagination')].find(b=>b.offsetParent!==null)||document;
  const a=[...box.querySelectorAll('a')].find(x=>x.textContent.trim()===String(n));if(a){a.click();return 'page';}
  const nx=[...box.querySelectorAll('a')].find(x=>/다음|next|›|»|＞|>/i.test((x.textContent||'')+' '+(x.className||'')+' '+(x.getAttribute('title')||'')));if(nx&&box!==document){nx.click();return 'group';}return '';}
async function daOffice(id){
  id=String(id||'').trim();if(!/^[A-Za-z0-9_.\-]{2,40}$/.test(id))throw new Error('BADID');
  const o='https://land.daara.co.kr';if(!(await chrome.permissions.contains({origins:[o+'/*']})))throw new Error('NOPERM');
  if(rdBusy)throw new Error('BUSY');rdBusy=true;clearTimeout(rdIdle);let winId=null;
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  try{const w=await readerWin({url:o+'/article/list.php?user_id='+encodeURIComponent(id)});winId=w.id;const tabId=w.tabs&&w.tabs[0]&&w.tabs[0].id;if(tabId==null)throw new Error('NOTAB');
    const t0=Date.now();await sleep(1500);while(Date.now()-t0<30000){let tab;try{tab=await chrome.tabs.get(tabId);}catch(e){throw new Error('CLOSED');}if(tab.status==='complete')break;await sleep(600);}
    const run=async(func,args)=>{const rs=await chrome.scripting.executeScript({target:{tabId},func,args:args||[]});return rs&&rs[0]&&rs[0].result;};
    const ids=[];let name='',prev='';
    for(let p=1;p<=80;p++){
      let got=null;for(let k=0;k<14;k++){await sleep(p===1&&k===0?1200:700);const r=await run(DA_READ);if(r&&r.ids.length&&(p===1||r.ids[0]!==prev)){got=r;break;}}
      if(!got)break;name=name||got.name;prev=got.ids[0];
      const add=got.ids.filter(x=>!ids.includes(x));ids.push(...add);if(!add.length||ids.length>=1500)break;
      const nx=await run(DA_NEXT,[p+1]);if(!nx)break;}
    return {name,ids};
  }finally{rdBusy=false;if(winId!=null){try{await chrome.windows.remove(winId);}catch(e){}}}
}
/* 도구 모음 아이콘에 마우스를 올리면 버전이 보이게(2.5.1) */
function setActTitle(){try{chrome.action.setTitle({title:'매물광고 검수 (이 화면 검수) · 버전 '+chrome.runtime.getManifest().version});}catch(e){}}
chrome.runtime.onInstalled.addListener(setActTitle);chrome.runtime.onStartup.addListener(setActTitle);setActTitle();
