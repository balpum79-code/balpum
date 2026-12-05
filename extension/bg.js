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
    case 'getLockState':return {locked:!!(await loadLock()),empty:companyEmpty(await loadCompany())};
    case 'getBatch':return (await getLocal('batch'))||null;
    case 'saveBatch':{const b=await getLocal('batch');if(!b)return false;const res=(p.results&&typeof p.results==='object')?p.results:{};b.results=res;await setLocal({batch:b});return true;}
    case 'clearBatch':await delLocal('batch');return true;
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
  if(!m||!m.bridge)return;
  if(!(sender.url||'').startsWith(APP)){send({ok:false,error:'ORIGIN'});return;}
  handle(m.type,m.payload||{}).then(d=>send({ok:true,data:d})).catch(e=>send({ok:false,error:(e&&e.message)||'ERR'}));
  return true;
});
