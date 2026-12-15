/* 회사 기준값은 이 파일에 넣지 않습니다(설치 파일이 인터넷에 공개되므로).
   대표가 설정에서 입력하고 "설정 코드"로 직원 PC에 나눠 줍니다. */
const DEFAULT_COMPANY={name:'',addr:'',regno:'',ceo:'',phones:'',agents:'',assistants:'',daangn:'',cps:'',bldKey:'',serve:'',fos:'',daara:'',naver:'',license:''};
/* 네이버 광고업체(쉼표 구분). 비어 있으면 예전 설정 — 부동산뱅크로 봄 */
const AD_COMPANIES=['부동산뱅크','부동산써브','부동산포스','이실장(매경)','산업부동산'];
/* 예전 설정의 '이실장'·'매경부동산'은 같은 업체(매경 계열) → '이실장(매경)' 하나로 */
const CP_ALIAS={'이실장':'이실장(매경)','매경부동산':'이실장(매경)','매경':'이실장(매경)'};
/* cps: 쉼표 구분 업체 이름. '-' = 고른 업체 없음. 비어 있으면 — 회사 정보가 있는 예전 설정은 부동산뱅크로, 새로 설치한 PC는 고른 업체 없음 */
function companyCps(c){const raw=String((c&&c.cps)||'').trim();if(raw==='-')return [];const v=[...new Set(raw.split(/[,，]/).map(x=>x.trim()).filter(x=>x&&x!=='-').map(x=>CP_ALIAS[x]||x))];return v.length?v:(companyEmpty(c)?[]:['부동산뱅크']);}
const usesBank=c=>companyCps(c).includes('부동산뱅크');
function loadCompany(){return new Promise(res=>{try{chrome.storage.sync.get(['company'],r=>{res(Object.assign({},DEFAULT_COMPANY,(r&&r.company)||{}));});}catch(e){res(Object.assign({},DEFAULT_COMPANY));}});}
function loadMe(){return new Promise(res=>{try{chrome.storage.local.get(['me'],r=>res((r&&r.me)||''));}catch(e){res('');}});}
function loadHistory(){return new Promise(res=>{try{chrome.storage.local.get(['history'],r=>res((r&&r.history)||[]));}catch(e){res([]);}});}
function saveHistory(item){return loadHistory().then(h=>{h=h.filter(x=>x.no!==item.no);h.unshift(item);h=h.slice(0,30);return new Promise(res=>chrome.storage.local.set({history:h},res));});}
function deleteHistory(no){return loadHistory().then(h=>new Promise(res=>chrome.storage.local.set({history:h.filter(x=>x.no!==no)},res)));}
function clearHistory(){return new Promise(res=>chrome.storage.local.set({history:[]},res));}
/* 두 번 눌러야 실행되는 버튼 (확인 창 대신) */
function armButton(btn,label,armedLabel,fn){let t=null;btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(btn.dataset.armed){clearTimeout(t);delete btn.dataset.armed;btn.textContent=label;fn();return;}btn.dataset.armed='1';btn.textContent=armedLabel;t=setTimeout(()=>{delete btn.dataset.armed;btn.textContent=label;},3000);});}

/* 대표 비밀번호 잠금 — 비밀번호 자체는 저장하지 않고 해시만 저장 */
function loadLock(){return new Promise(res=>{try{chrome.storage.local.get(['lock'],r=>res((r&&r.lock)||null));}catch(e){res(null);}});}
function saveLock(lock){return new Promise(res=>chrome.storage.local.set({lock},res));}
async function pinHash(pin,salt){const d=new TextEncoder().encode(salt+'|'+String(pin));const h=await crypto.subtle.digest('SHA-256',d);return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('');}
async function makeLock(pin){const salt=[...crypto.getRandomValues(new Uint8Array(12))].map(b=>b.toString(16).padStart(2,'0')).join('');return {salt,hash:await pinHash(pin,salt)};}
async function checkPin(pin){const l=await loadLock();if(!l)return false;return (await pinHash(pin,l.salt))===l.hash;}
function companyEmpty(c){return !c||!(c.name||'').trim();}

/* 대표 PC 표시 — 이 PC에만 저장(설정 코드로 퍼지지 않음). 켜진 PC에서만 일괄 점검 상자·메뉴가 보임 */
function loadBoss(){return new Promise(res=>{try{chrome.storage.local.get(['boss'],r=>res(!!(r&&r.boss)));}catch(e){res(false);}});}
function saveBoss(v){return new Promise(res=>chrome.storage.local.set({boss:!!v},res));}

/* 사용 코드로 일괄 점검을 쓸 수 있는지 — 검수 화면이 사용 코드를 확인할 때 알려 줌(이 PC에만 저장). 모르면 false */
function loadLicBatch(){return new Promise(res=>{try{chrome.storage.local.get(['licBatch'],r=>res(!!(r&&r.licBatch)));}catch(e){res(false);}});}
