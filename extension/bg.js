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
      win=await chrome.windows.create({url:DG+'biz-profiles/'+biz,type:'popup',width:520,height:820,focused:true});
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
async function dgIndex(force){
  const co=await loadCompany();const biz=String(co.daangn||'').replace(/\D/g,'');
  if(!biz)throw new Error('NODG');
  const c=await getLocal('dg_index');
  if(!force&&c&&c.biz===biz&&Date.now()-c.at<6*3600*1000)return c;
  const items=(await dgCollect(biz)).map(x=>({id:String(x.id).replace(/\D/g,''),t:String(x.t||'').slice(0,300)})).filter(x=>x.id);
  const v={biz,at:Date.now(),items};await setLocal({dg_index:v});return v;
}
/* ── 이 화면 검수: 사람이 보고 있는 매물 화면의 글을 읽어 검수 화면으로 (activeTab — 누른 탭만, 사이트별 권한 없이) ── */
function GRAB(){
  try{
    const body=document.body;if(!body)return null;
    /* 매물 상세에만 나오는 칸 이름(목록·추천 매물에도 흔한 매매·전세·가격 같은 말은 뺌) */
    const KEYS=['소재지','전용','공급','면적','해당층','총층','층수','방향','입주','주차','관리비','사용승인','준공','욕실','방수','화장실','매물번호','매물종류','용도','현관','난방','융자','등록번호','대표','중개사'];
    const sc=t=>{let n=0;for(const k of KEYS)if(t.indexOf(k)>=0)n++;return n;};
    const all=body.textContent||'';const total=sc(all);
    let best=body,bl=all.length;
    if(total>=5){
      const els=body.querySelectorAll(document.querySelectorAll('div').length>8000?'main,article,section,aside':'main,article,section,aside,div,table,dl,ul');
      for(const el of els){const t=el.textContent||'';const L=t.length;if(L<150||L>=bl)continue;if(sc(t)>=total-2){best=el;bl=L;}}
    }
    let text=best.innerText||'';
    if(text.indexOf('등록번호')<0&&all.indexOf('등록번호')>=0){
      let reg=null,rl=1e9;for(const el of body.querySelectorAll('div,section,aside,dl,ul,table,p')){const t=el.textContent||'';if(t.length<rl&&t.length<4000&&t.indexOf('등록번호')>=0){reg=el;rl=t.length;}}
      if(reg){let r=reg;for(let i=0;i<3&&r.parentElement&&(r.parentElement.textContent||'').length<1500;i++)r=r.parentElement;text+='\n\n'+(r.innerText||'');}
    }
    const host=location.hostname;
    return {url:location.href,title:document.title,text:text.slice(0,40000),full:(body.innerText||'').slice(0,80000),score:sc(text),
      sel:String(window.getSelection?getSelection():'').slice(0,20000),top:window===window.top,
      html:/(^|\.)neonet\.co\.kr$|^realty\.daangn\.com$/.test(host)?document.documentElement.outerHTML:null};
  }catch(e){return null;}
}
async function grabTab(tab,selText){
  const at=Date.now();const url=String((tab&&tab.url)||'');
  const fail=async e=>{await setLocal({page:{at,url,error:e}});chrome.tabs.create({url:APP+'?page='+at,index:tab?tab.index+1:undefined});};
  if(!tab||tab.id==null)return fail('NOTAB');
  if(/^(chrome|edge|about|chrome-extension|devtools|view-source):/i.test(url)||/^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore)/.test(url))return fail('RESTRICTED');
  let rs=null;
  try{rs=await chrome.scripting.executeScript({target:{tabId:tab.id,allFrames:true},func:GRAB});}
  catch(e){try{rs=await chrome.scripting.executeScript({target:{tabId:tab.id},func:GRAB});}catch(e2){return fail('RESTRICTED');}}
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
function cleanItems(a){const seen=new Set();return (Array.isArray(a)?a:[]).map(x=>({no:String(x&&x.no||'').replace(/\D/g,''),deal:String(x.deal||'').slice(0,10),kind:String(x.kind||'').slice(0,20),addr:String(x.addr||'').slice(0,40),name:String(x.name||'').slice(0,60)})).filter(x=>/^\d{6,12}$/.test(x.no)&&!seen.has(x.no)&&seen.add(x.no)).slice(0,600);}
async function needPin(pin){const l=await loadLock();if(!l)throw new Error('NOLOCK');if(!(await checkPin(String(pin||''))))throw new Error('PIN');}
async function handle(type,p){
  switch(type){
    case 'fetchBank':return await bankFetch(p.no);
    case 'getStash':{if(!/^\d{6,12}$/.test(String(p.no)))return null;const k='stash_'+p.no;const st=await getLocal(k);if(st){await delLocal(k);if(Date.now()-st.at<10*60*1000)return {url:st.url,html:st.html};}return null;}
    case 'getConfig':return {company:await loadCompany(),me:await loadMe()};
    case 'getHistory':return await loadHistory();
    case 'saveHistory':{const it=p.item||{};if(!/^\d{6,12}$/.test(String(it.no)))throw new Error('BADNO');await saveHistory({no:String(it.no),title:String(it.title||'').slice(0,80),at:String(it.at||''),v:+it.v||0,w:+it.w||0,r:+it.r||0,by:String(it.by||'').slice(0,20)});return true;}
    case 'deleteHistory':await deleteHistory(String(p.no));await delLocal('stash_'+p.no);return true;
    case 'clearHistory':await clearHistory();return true;
    case 'openOptions':chrome.runtime.openOptionsPage();return true;
    case 'dgArticle':return await dgArticle(String(p.id||''));
    case 'dgIndex':return await dgIndex(!!p.force);
    case 'getLockState':return {locked:!!(await loadLock()),empty:companyEmpty(await loadCompany())};
    case 'getBatch':return (await getLocal('batch'))||null;
    case 'saveBatch':{const b=await getLocal('batch');if(!b)return false;const res=(p.results&&typeof p.results==='object')?p.results:{};b.results=res;await setLocal({batch:b});return true;}
    case 'clearBatch':await delLocal('batch');return true;
    case 'getPage':{const pg=await getLocal('page');if(!pg||String(pg.at)!==String(p.at||pg.at)||Date.now()-pg.at>60*60*1000)return null;return pg;}
    case 'fetchPage':return await fetchPage(p.url);
    case 'hostAllowed':{try{const o=new URL(String(p.url||'')).origin;return await chrome.permissions.contains({origins:[o+'/*']});}catch(e){return false;}}
    case 'startBatchList':{await needPin(p.pin);const items=cleanItems(p.items);if(!items.length)throw new Error('EMPTY');await setLocal({batch:{items,at:Date.now(),results:{}}});return items.length;}
  }
  throw new Error('UNKNOWN');
}
chrome.runtime.onMessage.addListener((m,sender,send)=>{
  if(m&&m.open&&sender.tab&&/^https:\/\/www\.neonet\.co\.kr\//.test(sender.url||'')){chrome.tabs.create({url:APP+'?no='+encodeURIComponent(m.open)+'&from=page'});return;}
  if(m&&m.batchStart&&sender.tab&&/^https:\/\/agency\.neonet\.co\.kr\//.test(sender.url||'')){
    (async()=>{await needPin(m.pin);const items=cleanItems(m.batchStart.items);if(!items.length)throw new Error('EMPTY');
      await setLocal({batch:{items,at:Date.now(),results:{}}});chrome.tabs.create({url:APP+'batch.html'});return items.length;})()
      .then(n=>send({ok:true,n})).catch(e=>send({ok:false,error:(e&&e.message)||'ERR'}));
    return true;}
  if(m&&m.grabActive&&!sender.tab){chrome.tabs.query({active:true,currentWindow:true},ts=>{grabTab(ts&&ts[0]).then(()=>send({ok:true})).catch(e=>send({ok:false,error:(e&&e.message)||'ERR'}));});return true;}
  if(!m||!m.bridge)return;
  if(!(sender.url||'').startsWith(APP)){send({ok:false,error:'ORIGIN'});return;}
  handle(m.type,m.payload||{}).then(d=>send({ok:true,data:d})).catch(e=>send({ok:false,error:(e&&e.message)||'ERR'}));
  return true;
});
