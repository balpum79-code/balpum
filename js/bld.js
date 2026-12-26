/* 건축물대장 자동 조회·대조 (2026.12.9)
   - 국토교통부_건축HUB_건축물대장정보 서비스(공공데이터포털 15134735): 표제부·전유공용면적·층별개요
   - 행정안전부_행정표준코드_법정동코드(공공데이터포털 15077871): 주소 → 시군구·법정동 코드
     (부동산뱅크 매물은 상세 주소의 region_cd를 그대로 씀 → 법정동코드 조회 불필요)
   - 인증키: 회사 설정(설정 코드, 확장 2.3.4~)의 bldKey → 없으면 이 PC에 저장한 키. 키는 저장소(공개)에 넣지 않음.
   - 공공데이터포털은 브라우저에서 바로 부를 수 있음(CORS 허용 확인 2026.12.9) → 확장 프로그램 권한 불필요.
   - 위반건축물 여부는 이 서비스 항목에 없음 → 브이월드 GIS건물통합정보(국가중점 API, getBldgisSpceWFS)의 violt_bild로 확인(2.6.53).
     브이월드는 fetch가 CORS로 막혀 JSONP(output=text/javascript, format_options=callback:이름)로 부름. 키는 서비스URL이
     https://balpum79-code.github.io로 등록된 것만 되고, domain 값을 함께 보내야 함(없으면 INCORRECT_KEY, 2026.12.15 확인).
     키는 이 PC(vwKey)에만 저장 — 저장소에 넣지 않음. */
const BLD_API='https://apis.data.go.kr/1613000/BldRgstHubService/';
const BLD_REG='https://apis.data.go.kr/1741000/StanReginCd/getStanReginCdList';
const BLD_SIDO={서울:'서울특별시',부산:'부산광역시',대구:'대구광역시',인천:'인천광역시',광주:'광주광역시',대전:'대전광역시',울산:'울산광역시',세종:'세종특별자치시',경기:'경기도',강원:'강원특별자치도',충북:'충청북도',충남:'충청남도',전북:'전북특별자치도',전남:'전라남도',경북:'경상북도',경남:'경상남도',제주:'제주특별자치도'};
const BLD_BUSY='공공데이터포털(국토교통부 건축물대장) 서버가 지금 응답을 제대로 못 하고 있습니다. 이 PC 문제가 아니니 1~2분 뒤 다시 눌러 주세요.';
const BLD_ERR={'05':BLD_BUSY,'01':BLD_BUSY,'04':BLD_BUSY,'99':BLD_BUSY,'30':'인증키가 등록되지 않았습니다. 공공데이터포털에서 활용신청이 끝났는지, 키를 정확히 넣었는지 확인하세요.','31':'인증키 사용 기간이 끝났습니다. 공공데이터포털에서 기간을 연장하세요.','22':'오늘 조회 한도를 넘었습니다. 내일 다시 조회됩니다.','20':'이 서비스의 활용신청이 안 되어 있습니다. 공공데이터포털에서 활용신청하세요.','32':'등록되지 않은 도메인·IP입니다.','12':'서비스 주소가 바뀌었습니다. 검수기 업데이트가 필요합니다.'};
const BLD_LS=(typeof LS!=='undefined')?LS:{get:(k,d)=>d,set:()=>{}};
const BLD_IDB=()=>(typeof IDBC!=='undefined'&&IDBC)?IDBC:null; /* 대장 임시 보관은 IndexedDB 먼저(bridge.js, 2.6.55) */
/* 브이월드 GIS건물통합정보 — 필지(PNU 19자리)의 건물들: 대장 연결 건물은 buld_idntfc_no·사용승인일·위반건축물여부(Y/N)가 있음 */
const VW_API='https://api.vworld.kr/ned/wfs/getBldgisSpceWFS',VW_DOMAIN='https://balpum79-code.github.io';
const VW_MEM={};
/* 이 PC에 따로 넣은 키(vwKey) → 대표가 사무소 설정에 저장한 키(office.js 보관값) → 관리 화면에서 사용 코드로 나눠 준 키(vwLic, license.js) 순 */
function vwKeyGet(){return String(BLD_LS.get('vwKey','')||'').trim()||String((((BLD_LS.get('office',null)||{}).data)||{}).vwKey||'').trim()||String(((BLD_LS.get('vwLic',null)||{}).k)||'').trim();}
function vwPnu(pq,san){return pq&&pq.sigunguCd&&pq.bjdongCd?pq.sigunguCd+pq.bjdongCd+(san?'2':'1')+pq.bun+pq.ji:'';}
function vwRow(p){p=p||{};return {bid:String(p.buld_idntfc_no||''),nm:String(p.buld_nm||'').trim(),dong:String(p.dong_nm||'').trim(),de:String(p.use_confm_de||''),viol:p.violt_bild==null?'':String(p.violt_bild).trim().toUpperCase(),totar:p.totar,upd:String(p.last_updt_dt||'').slice(0,10)};}
function vwFetch(pnu,key){
  if(!/^\d{19}$/.test(String(pnu||'')))return Promise.resolve({err:'PNU'});if(!key)return Promise.resolve({off:true});
  const m=VW_MEM[pnu];if(m&&Date.now()-m.at<6*36e5)return Promise.resolve(m.d);
  if(typeof document==='undefined')return Promise.resolve({err:'ENV'});
  return new Promise(res=>{const cb='__vw'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);const s=document.createElement('script');let done=false,t=null;
    const fin=d=>{if(done)return;done=true;clearTimeout(t);try{delete window[cb];}catch(e){window[cb]=undefined;}try{s.remove();}catch(e){}if(!d.err)VW_MEM[pnu]={at:Date.now(),d};res(d);};
    window[cb]=j=>{const fs=(j&&Array.isArray(j.features))?j.features:null;if(fs&&typeof keyMark==='function')keyMark('vw',key);fin(fs?{rows:fs.map(f=>vwRow(f&&f.properties)),pnu}:{err:'FORMAT'});};
    /* 키가 틀리면 XML 오류문이 와서 콜백이 불리지 않음 → 불러온 뒤 콜백이 없으면 키 오류로 봄 */
    s.onload=()=>setTimeout(()=>fin({err:'KEY'}),0);s.onerror=()=>{/* 키 오류와 브이월드 점검(2026.12.18 점검 때 모든 주소가 공지 화면으로 넘어감)을 구분: 브이월드 아이콘이 안 열리면 점검·접속 문제로 봄 */const im=new Image();const pt=setTimeout(()=>fin({err:'DOWN'}),5000);im.onload=()=>{clearTimeout(pt);fin({err:'FAIL'});};im.onerror=()=>{clearTimeout(pt);fin({err:'DOWN'});};im.src='https://www.vworld.kr/favicon.ico?t='+Date.now();}; /* 키가 틀리면 브이월드가 오류 상태로 답해 onerror가 남(2026.12.15 확인) — 연결 문제와 구분 안 됨 */t=setTimeout(()=>fin({err:'TIMEOUT'}),15000);
    s.src=VW_API+'?typename=dt_d010&pnu='+pnu+'&maxFeatures=200&resultType=results&srsName=EPSG:4326&output=text/javascript&format_options=callback:'+cb+'&key='+encodeURIComponent(key)+'&domain='+encodeURIComponent(VW_DOMAIN);
    document.head.appendChild(s);});
}
/* 지도 위치(경도 x·위도 y) → 그 자리 필지(연속지적도) — 브이월드 데이터 API(LP_PA_CBND_BUBUN), 안 되면 주소 API(역지오코딩) (2.6.121)
   돌려줌: {pnu(19자리), addr("경기도 부천시 오정구 작동 428-6")} / {err} */
const VW_PT={};
function vwJsonp(url,ms){if(typeof document==='undefined')return Promise.resolve({err:'ENV'});
  return new Promise(res=>{const cb='__vp'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);const s=document.createElement('script');let done=false;
    const fin=d=>{if(done)return;done=true;clearTimeout(t);try{delete window[cb];}catch(e){window[cb]=undefined;}try{s.remove();}catch(e){}res(d);};
    const t=setTimeout(()=>fin({err:'TIMEOUT'}),ms||15000);window[cb]=j=>fin(j||{err:'FORMAT'});
    s.onload=()=>setTimeout(()=>fin({err:'KEY'}),300);s.onerror=()=>fin({err:'NET'});
    s.src=url+'&callback='+cb;document.head.appendChild(s);});}
async function vwParcelAt(x,y,key){
  x=+x;y=+y;if(!(x>124&&x<132&&y>33&&y<39))return {err:'COORD'};if(!key)return {off:true};
  const ck=x.toFixed(6)+','+y.toFixed(6);const m=VW_PT[ck]||BLD_LS.get('vwPt:'+ck,null);if(m&&m.pnu&&Date.now()-(m.at||0)<30*864e5)return m;
  const D='&format=json&key='+encodeURIComponent(key)+'&domain='+encodeURIComponent(VW_DOMAIN);
  const ok=r=>r&&r.response&&r.response.status==='OK';let out=null,err='';
  const a=await vwJsonp('https://api.vworld.kr/req/data?service=data&request=GetFeature&data=LP_PA_CBND_BUBUN&geomFilter=POINT('+x+'%20'+y+')&geometry=false&attribute=true&crs=EPSG:4326&size=5'+D);
  if(ok(a)){const fs=(((a.response.result||{}).featureCollection||{}).features)||[];const p=(fs[0]&&fs[0].properties)||null;if(p&&/^\d{19}$/.test(String(p.pnu||'')))out={pnu:String(p.pnu),addr:String(p.addr||'').trim()};}
  else err=(a&&a.err)||((a&&a.response&&a.response.status)||'FAIL');
  if(!out){const b=await vwJsonp('https://api.vworld.kr/req/address?service=address&request=getAddress&version=2.0&crs=epsg:4326&point='+x+','+y+'&type=parcel'+D);
    if(ok(b)){const r0=(b.response.result||[])[0]||{};const st=r0.structure||{};const txt=String(r0.text||'').trim();const lc=String(st.level4LC||'');const j=String(st.level5||'').match(/^(산\s*)?(\d{1,4})(?:-(\d{1,4}))?$/);
      if(/^\d{10}$/.test(lc)&&j)out={pnu:lc+(j[1]?'2':'1')+String(j[2]).padStart(4,'0')+String(j[3]||0).padStart(4,'0'),addr:txt};}
    else if(!err||err==='NOT_FOUND')err=(b&&b.err)||((b&&b.response&&b.response.status)||'FAIL');}
  if(!out)return {err:err||'NOT_FOUND'};
  out.at=Date.now();VW_PT[ck]=out;BLD_LS.set('vwPt:'+ck,out);return out;}
function vwErrText(e){return e==='DOWN'?'브이월드가 점검 중이거나 접속되지 않습니다(인증키 문제 아님) — 잠시 후 다시 해 보세요. 점검 공지는 vworld.kr 첫 화면에 나옵니다.':e==='FAIL'||e==='KEY'?'브이월드 인증키가 맞지 않습니다 — 검수기 설정의 "브이월드 인증키"를 확인하세요(서비스URL https://balpum79-code.github.io, 활용API "국가중점 API"로 발급한 키).':e==='NET'||e==='TIMEOUT'?'브이월드에 연결하지 못했습니다(잠시 후 다시).':e==='PNU'?'필지 번호를 만들지 못했습니다.':'브이월드 응답을 읽지 못했습니다.';}

function bldKeyNorm(k){k=String(k||'').trim().replace(/\s+/g,'');if(/%[0-9A-F]{2}/i.test(k)){try{k=decodeURIComponent(k);}catch(e){}}return k;}
/* co: 회사 기준값(app.js·batch.js의 CO — 블록 안 변수라 넘겨 받음) */
let BLD_RAW_LAST=''; /* 설정에 적힌 그대로의 키(인코딩 키 %2B… 포함) — 설정 화면 "작동 확인됨" 비교용(2.6.141) */
/* 사무소 설정에 넣은 키 → 이 PC에 넣은 키 → 디테일랩이 사용 코드로 내려준 키(bldLic, license.js) 순 (2.6.165) */
const bldLicKey=()=>String(((BLD_LS.get('bldLic',null)||{}).k)||'').trim();
let BLD_FROM='';
function bldKeyGet(co){const c=(co&&co.bldKey)||'';const raw=String(c||BLD_LS.get('bldKey','')||bldLicKey()||'').trim();BLD_RAW_LAST=raw;BLD_FROM=bldKeyFrom(co);return bldKeyNorm(raw);}
function bldKeyFrom(co){return (co&&co.bldKey)?'company':BLD_LS.get('bldKey','')?'pc':bldLicKey()?'lic':'';}
/* 대장 자료는 한 달에 한 번 갱신 → 조회한 값을 7일 동안 다시 씀(빈 결과는 하루). 바로 새로 조회하려면 결과 화면의 [대장 다시 조회] (2.6.165) */
const BLD_TTL=7*864e5;const bldFresh=(at,empty)=>Date.now()-at<(empty?864e5:BLD_TTL);

/* 소재지 → {sido, sgg[], umd, san, bun, ji}. 괄호 안 지번("(원미동 151-6)")도 읽음 */
function bldAddr(s){
  s=String(s||'').replace(/\s+/g,' ').trim();if(!s)return null;
  const re=/(^|[\s(,])([가-힣]+\d*(?:동|리|가))\s+(산\s*)?(\d{1,4})(?:\s*-\s*(\d{1,4}))?(?![\d가-힣])/g;
  const m=re.exec(s);if(!m)return null;
  const before=s.slice(0,m.index+m[1].length).replace(/[()]/g,' ').trim().split(' ').filter(Boolean);
  let sido='';if(before.length){const h=before[0];if(BLD_SIDO[h]){sido=BLD_SIDO[h];before.shift();}else if(/(특별시|광역시|특별자치시|특별자치도)$/.test(h)||(/[^시군구]도$/.test(h))){sido=h;before.shift();}}
  const sgg=before.filter(x=>/^[가-힣]+(시|군|구)$/.test(x));
  const eup=before.filter(x=>/^[가-힣]+\d*(읍|면)$/.test(x));
  return {sido,sgg,umd:[...eup,m[2]].join(' '),san:!!m[3],bun:m[4],ji:m[5]||'0',raw:s};
}
/* 부동산뱅크 상세 주소의 region_cd(10자리 법정동코드) */
function bldRegionFromUrl(u){try{const v=new URL(String(u||'')).searchParams.get('region_cd')||'';return /^\d{10}$/.test(v)?v:'';}catch(e){return '';}}

/* 공공데이터포털이 잠깐 응답을 못 하면(연결 실패·서버 오류·시간 초과) 조금 쉬었다 다시 해 봄 (2.6.77)
   - 1·2·3초 쉬며 세 번 더(서버가 몇 초씩 끊겼다 붙었다 함). 화면에는 "다시 시도하는 중"
   - 다시 해도 안 되면 1분 동안은 한 번만 해 봄(서버가 아예 멈췄을 때 일괄 점검이 매물마다 오래 기다리지 않게)
   - 인증키·활용신청·한도 같은 오류는 다시 해도 같으니 바로 알림 */
const BLD_RETRY=/^(NET|BUSY|FORMAT|API0[1245]|API99)$/;let BLD_DOWN_AT=0;let BLD_ONRETRY=null;
async function bldGetJson(url,ms){
  const tries=Date.now()-BLD_DOWN_AT<60*1000?1:4;let last=null;
  for(let i=0;i<tries;i++){if(i){if(typeof BLD_ONRETRY==='function')try{BLD_ONRETRY(i);}catch(x){}await new Promise(r=>setTimeout(r,1000*i));}
    try{const j=await bldGetJson1(url,ms);BLD_DOWN_AT=0;return j;}
    catch(e){last=e;if(!BLD_RETRY.test(String(e&&e.message||'')))throw e;}}
  BLD_DOWN_AT=Date.now();throw last;
}
async function bldGetJson1(url,ms){
  const ac=typeof AbortController!=='undefined'?new AbortController():null;const t=ac?setTimeout(()=>ac.abort(),ms||8000):null;
  let r;try{r=await fetch(url,ac?{signal:ac.signal}:{});}catch(e){throw new Error('NET');}finally{if(t)clearTimeout(t);}
  const tx=await r.text();let j=null;try{j=JSON.parse(tx);}catch(e){}
  if(!j&&r.status>=500&&!/<returnReasonCode>/.test(tx))throw new Error('BUSY');
  const code=j?((j.OpenAPI_ServiceResponse&&j.OpenAPI_ServiceResponse.cmmMsgHeader&&j.OpenAPI_ServiceResponse.cmmMsgHeader.returnReasonCode)||''):((tx.match(/<returnReasonCode>(\d+)</)||[])[1]||'');
  if(code&&code!=='00')throw new Error('API'+code);
  const rc=j&&j.response&&j.response.header&&j.response.header.resultCode;if(rc&&rc!=='00'&&rc!=='0'&&rc!=='INFO-0')throw new Error('API'+rc);
  if(!j)throw new Error('FORMAT');
  return j;
}
/* JSON 안에서 test를 만족하는 객체들을 모두 찾음(응답 모양이 조금 달라도 읽히게) */
function bldItems(j,test){const out=[];const walk=v=>{if(Array.isArray(v)){v.forEach(walk);return;}if(v&&typeof v==='object'){if(test(v))out.push(v);else for(const k in v)walk(v[k]);}};walk(j);return out;}

async function bldRegion(a,key){
  const name=[a.sido,...a.sgg,a.umd].filter(Boolean).join(' ');const ck='bldR:'+name;
  const c=BLD_LS.get(ck,null);if(c&&c.cd&&Date.now()-c.at<30*864e5)return c.cd;
  const tries=[name,[...a.sgg,a.umd].join(' ')];if(/광주|전라남도|전남/.test(a.sido))tries.push(['전남광주통합특별시',...a.sgg,a.umd].join(' '));
  const umdLast=a.umd.split(' ').pop();
  for(const q of [...new Set(tries)]){if(!q.trim())continue;
    const j=await bldGetJson(BLD_REG+'?ServiceKey='+encodeURIComponent(key)+'&type=json&pageNo=1&numOfRows=50&flag=Y&locatadd_nm='+encodeURIComponent(q));
    let rows=bldItems(j,o=>o&&o.region_cd&&o.locatadd_nm).filter(o=>{const n=String(o.locatadd_nm);return n.split(' ').pop()===umdLast&&a.sgg.every(t=>n.indexOf(t)>=0)&&!/00000$/.test(String(o.region_cd).slice(5))&&a.umd.split(' ').every(t=>n.indexOf(t)>=0);});
    if(rows.length>1&&a.sido)rows=rows.filter(o=>String(o.locatadd_nm).indexOf(a.sido)===0).concat(rows.filter(o=>String(o.locatadd_nm).indexOf(a.sido)!==0)).slice(0,rows.length);
    const uniq=[...new Set(rows.map(o=>String(o.region_cd)))];
    if(uniq.length===1){BLD_LS.set(ck,{cd:uniq[0],at:Date.now()});return uniq[0];}
    if(uniq.length>1)throw new Error('AMBREG');
  }
  throw new Error('NOREG');
}

async function bldOp(op,P,key,maxPages){
  const all=[];for(let p=1;p<=(maxPages||1);p++){
    const qs=Object.entries(P).filter(([k,v])=>v!=null&&v!=='').map(([k,v])=>k+'='+encodeURIComponent(v)).join('&');
    const j=await bldGetJson(BLD_API+op+'?serviceKey='+encodeURIComponent(key)+'&'+qs+'&_type=json&numOfRows=100&pageNo='+p);
    const it=bldItems(j,o=>o&&(o.mgmBldrgstPk||o.platPlc||o.flrNo!=null||o.exposPubuseGbCd!=null||o.exposPubuseGbCdNm));all.push(...it);
    const tc=+(bldItems(j,o=>o&&o.totalCount!=null)[0]||{}).totalCount||0;if(!tc||p*100>=tc)break;}
  return all;
}

/* 광고(x·P)로 대장 자료를 가져옴 */
async function bldFetch(x,P,opts){
  opts=opts||{};const key=opts.key||'';if(!key)return {off:true};
  const f=x.fields||{};const src=f['지번']||f['소재지']||(P&&P.f&&P.f.addr?P.f.addr.v:'')||'';
  let a=bldAddr(src),srcUsed=src,alt=false;
  /* 광고 화면에 지번이 없을 때(부동산뱅크 공개 화면의 단독·상가 등 — "경기도 부천시 원미구 상동"만 나옴)
     부동산뱅크 관리자 목록의 "매물상세"(예: "511-4", "181-16 2층", "222 이안더부천근린생활시설 지층3호")의 앞 지번으로 대장을 찾음 (2026.12.15 제프로 비교: 단독·상가 대장 대조가 지번 없음으로 빠지던 것) */
  if(!a){const det=String((x&&x.ho)||((x&&x.no&&(BLD_LS.get('bankDetail',{})||{})[x.no])||''));const m=det.match(/^\s*(산\s*)?(\d{1,4}(?:-\d{1,4})?)(?![\d-])(?!\s*(?:동|층|호|차|단지|세대|가구))/);
    const s0=String(src||'').trim();if(m&&/[가-힣](?:동|리|가)$/.test(s0)){srcUsed=s0+' '+(m[1]?'산 ':'')+m[2];a=bldAddr(srcUsed);alt=!!a;}}
  /* 그래도 없으면 부동산뱅크 관리자 수정 화면의 지번·법정동코드(확장 2.6.1, GET만) — 한 건 검수·새로 올린 매물도 대장을 찾음(2.6.120) */
  let edCd='';
  if(!a&&typeof opts.edit==='function'){const e=await Promise.resolve(opts.edit()).catch(()=>null);
    if(e&&e.jibun&&/^(산\s)?\d{1,4}(-\d{1,4})?$/.test(e.jibun)){const s0=String(src||'').trim();const ri=e.ri&&!new RegExp(e.ri+'$').test(s0)?' '+e.ri:'';
      if(/[가-힣](?:동|리|가|면|읍)$/.test(s0)){srcUsed=s0+ri+' '+e.jibun;a=bldAddr(srcUsed);if(a){alt='edit';if(/^\d{10}$/.test(e.bjd||''))edCd=e.bjd;
        if(x&&!x.ho)x.ho=(e.jibun+' '+(e.dtl||'')).trim();
        try{if(x&&x.no){const mm=BLD_LS.get('bankDetail',{})||{};if(!mm[x.no]){mm[x.no]=(e.jibun+' '+(e.dtl||'')).trim().slice(0,80);BLD_LS.set('bankDetail',mm);}}}catch(er){}}}}}
  /* 그래도 없으면 공개 화면 지도 위치(좌표)로 그 자리 필지를 찾음 — 로그인 없이, 직원 PC·다른 업체도 (2.6.121). 찾은 필지의 동·리가 광고 소재지와 다르면(지도 핀이 엉뚱한 곳) 쓰지 않음 */
  let why='';if(!a){why=!(x&&x.coord)?'NOCOORD':!opts.vwKey?'NOVWKEY':'';} /* 왜 못 찾았는지 화면에 정확히(2.6.134) */
  if(!a&&x&&x.coord&&opts.vwKey){const s0=String(src||'').trim();const um=(s0.match(/([가-힣0-9]+(?:동|리|가))$/)||[])[1]||'';if(!um)why='NODONG';
    if(um){const g=await vwParcelAt(x.coord.x,x.coord.y,opts.vwKey).catch(()=>({err:'NET'}));
      if(g&&g.pnu){const san=g.pnu.charAt(10)==='2',bun=+g.pnu.slice(11,15),ji=+g.pnu.slice(15,19);const jb=(san?'산 ':'')+bun+(ji?'-'+ji:'');
        const same=new RegExp('(^|\\s)'+um+'(\\s|$)').test(String(g.addr||''))||!g.addr;
        if(same&&bun>0){srcUsed=s0+' '+jb;a=bldAddr(srcUsed);if(a){alt='map';edCd=g.pnu.slice(0,10);}}
        else if(!same)return {err:'MAPDIFF',addr:src+' (지도 위치: '+String(g.addr||'').slice(0,60)+')'};}
      else if(g&&g.err&&!g.off)return {err:'NOJIBUN',addr:src,vw:g.err,why:'VWFAIL'};}}
  if(!a)return {err:'NOJIBUN',addr:src,why:why||(typeof opts.edit==='function'?'':'')};
  let cd=opts.regionCd||edCd||'';if(!cd)cd=await bldRegion(a,key);
  const pq={sigunguCd:cd.slice(0,5),bjdongCd:cd.slice(5,10),platGbCd:a.san?'1':'0',bun:String(a.bun).padStart(4,'0'),ji:String(a.ji).padStart(4,'0')};
  if(opts._ji)pq.ji=opts._ji; /* 같은 단지 다른 필지(아래 bldSibPick)로 다시 조회 */
  const pk='bldD2:'+Object.values(pq).join('-');const IDB=BLD_IDB();let hit=null;if(IDB&&!opts.force)hit=(await IDB.get(pk).catch(()=>null))||null;if(!hit)hit=BLD_LS.get(pk,null);
  const pnu=vwPnu(pq,a.san);
  /* 같은 지번의 다른 매물(예: 아파트 101동)로 받아 둔 호실 목록을 이 매물(예: 단지내상가)에 쓰지 않도록, 호실 목록은 받은 동(exposDong)이 맞을 때만 다시 씀(2.6.95 — 이안더부천 단지내상가가 아파트 호실과 비교돼 R8) */
  const cached=hit&&hit.d&&bldFresh(hit.at,!(hit.d.title||[]).length)&&!opts.force;
  const title=cached?(hit.d.title||[]):await bldOp('getBrTitleInfo',pq,key,3);
  /* 단지가 여러 필지에 나뉜 다세대·연립 — 부동산뱅크 "단지 선택" 매물은 단지 대표지번만 나옴(대림프라우드빌(83-1) B동 = 실제 원미동 83-8, 대표 12.24 148381346).
     광고 동이 이 지번 대장에 없으면 같은 본번의 같은 이름 건물 중 광고 동의 건물을 찾아 그 대장으로 대조 */
  let sibAmb=null;
  if(!opts._ji&&P&&!P.whole&&title.length){const adDong=bldAdDong(x,P);
    if(adDong&&title.some(bldColl)&&!title.some(t=>bldDongNo(t.dongNm)===adDong||bldNmDong(t.bldNm)===adDong)){
      const s=await bldSibPick(pq,title,adDong,P,x,key,IDB,opts.force).catch(()=>null);
      if(s&&s.ji){const D2=await bldFetch(x,P,Object.assign({},opts,{_ji:s.ji,_addr:s.addr}));if(D2&&!D2.err&&!D2.off)return Object.assign(D2,{dongPick:{from:a.raw,to:s.addr,jb:s.jb,how:s.how,dong:adDong}});}
      else if(s&&s.amb)sibAmb=s;}}
  const d=cached?Object.assign({},hit.d,{expos:null,flr:null}):{pq,addr:opts._addr||a.raw,title,expos:null,flr:null,recap:null};
  if(!cached&&title.length>1&&title.some(bldColl))d.recap=await bldOp('getBrRecapTitleInfo',pq,key,1).catch(()=>null);
  let got=false;
  if(title.length&&P&&!P.whole){
    const adDong=bldAdDong(x,P);const mains=bldMains(title,adDong,P);
    const coll=title.some(bldColl);
    if(coll&&mains.length===1&&((P.areas&&P.areas.excl&&P.areas.excl.val!=null)||bldHoOf(x))){const dn=String(mains[0].dongNm||'').trim();
      if(cached&&hit.d.expos&&hit.d.exposDong===dn){d.expos=hit.d.expos;d.exposDong=dn;}else{d.expos=await bldOp('getBrExposPubuseAreaInfo',Object.assign({},pq,dn?{dongNm:mains[0].dongNm}:{}),key,6);d.exposDong=dn;got=true;}}
    else if(!coll&&P.floor&&P.floor.cur&&/^(지하)?\d+$/.test(P.floor.cur)){if(cached&&hit.d.flr)d.flr=hit.d.flr;else{d.flr=await bldOp('getBrFlrOulnInfo',pq,key,2);got=true;}}
  }
  if(cached&&!got)return Object.assign({},d,{cached:true,at:hit.at,alt,pnu,sibAmb});
  /* 아파트 등 단지: 주차대수는 동별 표제부가 아니라 총괄표제부(단지 전체)에 있음 — 위에서 받음 */
  /* 임시 보관은 대조에 쓰는 칸만. IndexedDB(큰 공간)가 되면 대단지 전유부도 보관, 안 되면 localStorage(약 5MB)에 작은 것만 */
  {const slim=r=>({hoNm:r.hoNm,dongNm:r.dongNm,flrNo:r.flrNo,flrGbCdNm:r.flrGbCdNm,exposPubuseGbCd:r.exposPubuseGbCd,exposPubuseGbCdNm:r.exposPubuseGbCdNm,area:r.area,mainPurpsCdNm:r.mainPurpsCdNm,etcPurps:r.etcPurps});
    const big=d.expos&&d.expos.length>250;const v={at:cached?hit.at:Date.now(),d:Object.assign({},d,{expos:d.expos?d.expos.map(slim):null})};
    const saved=IDB?await IDB.set(pk,v).catch(()=>false):false;
    if(!saved&&!big)BLD_LS.set(pk,v);}
  return Object.assign({},d,{alt,pnu,sibAmb});
}
/* 건물명 끝의 동("○○빌 B동"·"○○빌라 가동"·"○○ 101동") → 동 번호/글자, 없으면 '' · 동을 뺀 건물명(같은 단지 찾기용) */
const BLD_NMDONG=[/(?<![A-Za-z0-9])([A-Za-z]|\d{1,3})\s*동\s*\)?\s*$/,/(?<=[\s(])([가나다라마바사아자차카타파하])\s*동\s*\)?\s*$/];
function bldNmDong(nm){const s=String(nm||'').trim();for(const re of BLD_NMDONG){const m=s.match(re);if(m&&s.slice(0,m.index).trim())return bldDongNo(m[1]);}return '';}
const bldNmBase=nm=>{let s=String(nm||'').trim();if(bldNmDong(s))for(const re of BLD_NMDONG)s=s.replace(re,'');return s.replace(/[\s()]/g,'').toLowerCase();};
/* 같은 본번(예: 83-1·83-8)에서 이 지번 건물과 이름이 같은 건물들 중 광고 동의 건물 → {ji,jb,addr,how} / 정하지 못하면 {amb:[{jb,txt}]} / 다른 필지 없음 null
   ① 대장 동 이름(동명칭·건물명 끝 동)이 광고 동과 같은 건물이 한 필지에만 있을 때 ② 대장에 동 이름이 아예 없으면 광고 사용승인일·총 층수·총세대수가 어긋나지 않는 필지가 하나뿐일 때 */
async function bldSibPick(pq,title,adDong,P,x,key,IDB,force){
  const main=t=>!/부속/.test((t&&t.mainAtchGbCdNm)||'');
  const names=new Set(title.filter(main).map(t=>bldNmBase(t.bldNm)).filter(Boolean));if(!names.size)return null;
  const bq={sigunguCd:pq.sigunguCd,bjdongCd:pq.bjdongCd,platGbCd:pq.platGbCd,bun:pq.bun};const ck='bldB:'+Object.values(bq).join('-');
  let rows=null;if(!force){const h=IDB?await IDB.get(ck).catch(()=>null):BLD_LS.get(ck,null);if(h&&h.rows&&bldFresh(h.at,!h.rows.length))rows=h.rows;}
  if(!rows){const all=await bldOp('getBrTitleInfo',bq,key,3);
    rows=all.filter(t=>main(t)&&names.has(bldNmBase(t.bldNm))).map(t=>({ji:String(t.ji||'0').padStart(4,'0'),bldNm:t.bldNm,dongNm:t.dongNm,useAprDay:t.useAprDay,grndFlrCnt:t.grndFlrCnt,hhldCnt:t.hhldCnt,platPlc:t.platPlc}));
    const v={at:Date.now(),rows};if(!(IDB&&await IDB.set(ck,v).catch(()=>false)))BLD_LS.set(ck,v);}
  const sib=rows.filter(t=>t.ji!==pq.ji);if(!sib.length)return null;
  const jb=ji=>(pq.platGbCd==='1'?'산 ':'')+(+pq.bun)+(+ji?'-'+(+ji):'');
  const addrOf=t=>String(t.platPlc||'').replace(/\s*번지\s*$/,'').trim();
  const pickOf=(ji,how)=>{const t=sib.find(z=>z.ji===ji);return {ji,jb:jb(ji),addr:addrOf(t)||jb(ji),how};};
  const dn=t=>bldDongNo(t.dongNm)||bldNmDong(t.bldNm);
  const byDong=[...new Set(sib.filter(t=>dn(t)===adDong).map(t=>t.ji))];if(byDong.length===1)return pickOf(byDong[0],'dong');
  const cur=title.filter(main).map(t=>({ji:pq.ji,dongNm:t.dongNm,bldNm:t.bldNm,useAprDay:t.useAprDay,grndFlrCnt:t.grndFlrCnt,hhldCnt:t.hhldCnt}));
  const all=cur.concat(sib);const lots=[...new Set(all.map(t=>t.ji))];
  const sum=ji=>{const ts=all.filter(t=>t.ji===ji);return [...new Set(ts.map(t=>{const d=bldYmd(t.useAprDay);return [d?'사용승인 '+bldYmdTxt(d):'',bldNum(t.grndFlrCnt)!=null?'지상 '+bldNum(t.grndFlrCnt)+'층':'',bldNum(t.hhldCnt)?t.hhldCnt+'세대':''].filter(Boolean).join(' · ');}))].join(' / ');};
  const amb={amb:lots.filter(j=>j!==pq.ji).map(j=>({jb:jb(j),txt:sum(j)})),cur:{jb:jb(pq.ji),txt:sum(pq.ji)}};
  if(all.some(t=>dn(t)))return amb; /* 동 이름이 있는데 광고 동과 맞는 게 없음 — 추정하지 않음 */
  const a=P&&P.appr,tot=P&&P.floor&&(P.floor.total||P.floor.noAbove)?P.floor.total:null;
  const hh=(()=>{const m=String((((x&&x.fields)||{})['총세대수'])||'').match(/^\s*(\d{1,4})\s*세대/);return m?+m[1]:null;})();
  const eqD=t=>{const d=bldYmd(t.useAprDay);return a&&d?(d.y===a.y&&(a.prec==='y'||d.m===a.m)&&(a.prec!=='d'||d.d===a.d)):null;};
  const fit=ji=>{const ts=all.filter(t=>t.ji===ji);let yes=0;for(const t of ts){const f=[eqD(t),tot!=null&&bldNum(t.grndFlrCnt)!=null?bldNum(t.grndFlrCnt)===tot:null,hh!=null&&bldNum(t.hhldCnt)?bldNum(t.hhldCnt)===hh:null];if(f.some(v=>v===false))continue;if(f.some(v=>v===true))yes++;}return yes>0;};
  const ok=lots.filter(fit);
  if(ok.length===1){if(ok[0]===pq.ji)return null;return pickOf(ok[0],'facts');}
  return amb;
}

/* 집합건축물(아파트·다세대·오피스텔 등): regstrGbCdNm='집합' (regstrKindCdNm은 '표제부'·'총괄표제부'·'일반건축물') — 2026.12.10 실제 응답 확인 */
const bldColl=t=>/집합/.test((t&&t.regstrGbCdNm)||'')||/^(총괄)?표제부$/.test(((t&&t.regstrKindCdNm)||'').trim());
const bldNum=v=>{const n=parseFloat(String(v==null?'':v).replace(/,/g,''));return isFinite(n)?n:null;};
const bldDongNo=s=>{const m=String(s||'').match(/(\d+)/);if(m)return String(+m[1]);const l=String(s||'').replace(/제|동|\s/g,'');return ({'에이':'A','비':'B','씨':'C','디':'D'})[l]||(/^[a-z]$/.test(l)?l.toUpperCase():l)||'';}; /* 비동 = B동 (2.6.163) */
function bldAdDong(x,P){const f=(x&&x.fields)||{};const v=f['해당동']||(P&&P.f&&P.f.dong?P.f.dong.v:'')||'';if(v)return bldDongNo(v);const m=String(f['소재지']||'').match(/(\d{1,4})\s*동(?!\s*\d)/);if(m)return String(+m[1]);
  /* 상가·사무실은 공개 화면에 동이 안 나옴 → 부동산뱅크 매물상세("115-1 유림연립 나동 1층 107호 일부")에서. 층·호 앞이나 맨 끝의 짧은 동만(법정동 "원미동" 등 제외) (2.6.163 — 147454110이 가동 대장과 비교돼 통과) */
  const det=String((x&&x.ho)||((x&&x.no&&(BLD_LS.get('bankDetail',{})||{})[x.no])||''));const d=det.match(/(?:^|\s)제?\s*(\d{1,4}|[A-Za-z]|[가나다라마바사아자차카타파하]|에이|비|씨|디)\s*동(?=\s*(?:$|(?:제|지하|지|B|반)?\s*\d+\s*(?:층|호)|지층|반지하|옥탑))/);return d?bldDongNo(d[1]):'';}
function bldMains(title,adDong,P){let c=title.filter(t=>!/부속/.test(t.mainAtchGbCdNm||''));if(!c.length)c=title.slice();if(adDong){const m=c.filter(t=>bldDongNo(t.dongNm)===adDong);if(m.length)return m;}
  /* 동 표시가 없는 상가·사무실 광고인데 단지에 주거용이 아닌 건물이 하나뿐이면 그 건물(단지내상가 — 2.6.95 이안더부천) */
  if(c.length>1&&P&&/^(biz|office)$/.test(String(P.type||''))){const nr=c.filter(t=>!/공동주택|아파트|연립|다세대|오피스텔|단독주택|다가구/.test([t.mainPurpsCdNm,t.etcPurps].join(' ')));if(nr.length===1)return nr;}
  return c;}
function bldUseCls(s){s=String(s||'');const c=new Set();
  /* 공공데이터의 "기타제1종근린생활시설" 등은 종을 정하지 않은 코드 — 대장 열람본에는 "근린생활시설"로만 나옴(2.6.98 이안더부천 단지내상가 4호). 종을 가리지 않는 근린생활시설로 봄 */
  s=s.replace(/기타\s*제?\s*[12]\s*종\s*근린\s*생활\s*시설/g,'근린생활시설');
  if(/아파트|연립|다세대|기숙사|공동주택/.test(s))c.add('공동');if(/단독주택|다가구|다중주택|공관/.test(s))c.add('단독');
  if(/오피스텔|업무시설/.test(s))c.add('업무');
  if(/제\s*1\s*종\s*근린|1종\s*근(?:린|생)/.test(s))c.add('근생1');if(/제\s*2\s*종\s*근린|2종\s*근(?:린|생)/.test(s))c.add('근생2');
  if(/1\s*[,.·ㆍ및]\s*2\s*종\s*근(?:린|생)/.test(s)){c.add('근생1');c.add('근생2');} /* "제1,2종근린생활시설"·"제1.2종" = 둘 다 */
  /* 대장에 종 없이 세부 용도만 있으면(소매점·일반음식점·학원 등) 건축법 시행령 별표1의 종으로 봄 — 면적 기준에 따라 갈리는 것(휴게음식점·사무소·부동산중개사무소 등)은 정하지 않음 (2026.12.15 제프로 비교) */
  if(!c.has('근생1')&&!c.has('근생2')){
    if(/소매점|수퍼\s*마켓|슈퍼\s*마켓|의원|치과|한의원|조산원|안마원|산후조리원|이용원|미용원|목욕장|세탁소|마을회관|대피소|공중화장실|지역아동센터/.test(s))c.add('근생1');
    if(/일반\s*음식점|대중\s*음식점|학원|교습소|직업훈련소|독서실|기원|노래\s*연습장|단란주점|고시원|다중생활시설|당구장|피시방|PC방|인터넷\s*컴퓨터|게임\s*제공|동물병원|장의사|제조업|수리점|총포|사진관|표구점|테니스장|체력단련장|볼링장|골프연습장|실내낚시터|안마시술소/.test(s))c.add('근생2');}
  if(/근린생활|근생/.test(s)&&!c.has('근생1')&&!c.has('근생2'))c.add('근생');
  for(const [re,k] of [[/숙박/,'숙박'],[/판매시설/,'판매'],[/공장/,'공장'],[/창고/,'창고'],[/교육연구/,'교육연구'],[/의료시설/,'의료'],[/노유자/,'노유자'],[/문화\s*및\s*집회|문화집회/,'문화집회'],[/종교/,'종교'],[/운동시설/,'운동'],[/위락/,'위락'],[/자동차\s*관련/,'자동차'],[/위험물/,'위험물'],[/동\s*[·ㆍ]?\s*식물/,'동식물']])if(re.test(s))c.add(k);
  return c;}
/* 제1종·제2종 근린생활시설은 같은 근린생활시설로 봄(2.6.152 대표 12.24) — 같은 근린생활시설군이고, 용도제한에 맞는 범위의 1·2종 상호 용도변경은 대장 기재내용 변경 신청도 하지 않아도 됨(건축법 제19조③ 단서·시행령 제14조④2호) → 대장 종과 실제 쓰는 종이 다를 수 있음 */
const BLD_KN=new Set(['근생','근생1','근생2']);
function bldUseOk(ad,reg){if(!ad.size||!reg.size)return null;for(const a of ad){if(reg.has(a))return true;if(BLD_KN.has(a)&&[...reg].some(r=>BLD_KN.has(r)))return true;}return false;}
/* 근생 종 비교(2.6.153 대표 12.24): 대장에 "제1종·제2종 근린생활시설"이라고 적혀 있으면 광고도 똑같이(다르면 확인 필요),
   소매점·학원 등 세부 용도로만 적혀 있으면 그 업종이 몇 종인지 알려 줌(권고). 대장 글 한 줄씩 보고 1종·2종이 섞여 있으면 비교 안 함.
   "기타제1종근린생활시설" 등은 종을 정하지 않은 코드라 적힌 종으로 보지 않음(2.6.98) */
function bldKnSide(s){s=String(s||'');const c=bldUseCls(s);const h1=c.has('근생1'),h2=c.has('근생2');if(h1===h2)return {k:0};const t=s.replace(/기타\s*제?\s*[12]\s*종\s*근린\s*생활\s*시설/g,'');return {k:h1?1:2,ex:/[12]\s*종\s*근(?:린|생)/.test(t)};}
function bldKnCmp(uv,regs){const a=bldKnSide(uv);if(!a.k)return null;const rs=(Array.isArray(regs)?regs:[regs]).map(bldKnSide).filter(z=>z.k);const ks=new Set(rs.map(z=>z.k));if(ks.size!==1)return null;const rk=[...ks][0];if(rk===a.k)return null;return {ak:a.k,rk,ex:rs.some(z=>z.ex)};}
const bldYmd=s=>{s=String(s||'').replace(/\D/g,'');return s.length===8&&+s>19000000?{y:+s.slice(0,4),m:+s.slice(4,6),d:+s.slice(6,8)}:null;};
const bldYmdTxt=d=>d?d.y+'.'+String(d.m).padStart(2,'0')+'.'+String(d.d).padStart(2,'0'):'';
/* 주차대수 — 공공데이터는 자주식·기계식(옥내·옥외) 칸과 총주차수(totPkngCnt) 칸이 따로 있고, 두 값이 열람본과 각각 다를 수 있음
   (두산 151-1: 칸 합 887, 총주차수 897 = 열람본 / 휴캐슬 도당동 114-1: 칸 합·총주차수 모두 17(옥내 9+옥외 8), 대표가 본 열람본 8+8=16 — 2026.12.14)
   → 한 값만 골라 "대장과 다름"이라 하지 않고, 공공데이터에 있는 값 모두와 비교하고 칸별 내역을 그대로 보여 줌 */
const BLD_PK=[['indrAutoUtcnt','옥내 자주식'],['oudrAutoUtcnt','옥외 자주식'],['indrMechUtcnt','옥내 기계식'],['oudrMechUtcnt','옥외 기계식']];
function bldParkInfo(t){if(!t)return null;let sum=0,any=false;const parts=[];
  const ks=BLD_PK.concat(Object.keys(t).filter(k=>/Utcnt$/i.test(k)&&!BLD_PK.some(p=>p[0]===k)).map(k=>[k,k]));
  for(const [k,n] of ks){const v=bldNum(t[k]);if(v!=null){any=true;sum+=v;if(v)parts.push(n+' '+v);}}
  const tp=bldNum(t.totPkngCnt);const tpOk=tp!=null&&tp>0;if(!any&&!tpOk)return null;
  const cands=[...new Set([any?sum:null,tpOk?tp:null].filter(v=>v!=null))];
  const txt=(any?(parts.length>1?parts.join(' + ')+' = '+sum+'대':parts.length?parts[0]+'대':'0대'):'')+(tpOk&&(!any||tp!==sum)?(any?' · ':'')+'총주차수 칸 '+tp+'대':'');
  return {cands,best:tpOk&&(!any||tp>=sum)?tp:sum,txt};}
const bldPark=t=>{const i=bldParkInfo(t);return i?i.best:null;};

/* 광고한 호수: 부동산뱅크 관리자 목록의 매물상세(동·층·호, 이 PC에 보관) → 소재지 칸 → 제목 순. "제101-704호"는 704, "1층 일부(105호)"는 105 */
function bldHoOf(x){const det=(x&&x.ho)||((x&&x.no&&(BLD_LS.get('bankDetail',{})||{})[x.no])||'');const f=(x&&x.fields)||{};
  for(const t of [det,f['소재지']||'',f['해당호']||'',(x&&x.title)||'']){const ms=[...String(t).matchAll(/(?:제\s*)?(?:[A-Za-z가-힣]?\d{0,4}\s*-\s*)?([A-Za-z]?\d{1,4})\s*호(?![가-힣\d])/g)];if(ms.length)return ms[ms.length-1][1].replace(/^0+(?=\d)/,'');}
  return '';}
const bldHoKey=s=>String(s||'').replace(/제|호|\s/g,'').replace(/^(?:(?:지하|B)?\d+층|지층|반지하|지하층?)(?=.)/,'').replace(/^0+(?=\d)/,''); /* 대장 호명칭 "1층102호"도 102호(147086702), "지층 2호"도 2호(148061473) */
/* 층: 광고 "-1"·"지하1"·"B1"·"반지하" = 지하 1층 / 대장 줄은 flrGbCdNm·flrNo, 없으면 호명칭 앞(지층·N층) (2.6.149) */
function bldAdFloor(P){const c=String((P&&P.floor&&P.floor.cur)||'').replace(/\s/g,'');let m=c.match(/^(?:지하|B|-)(\d+)$/i);if(m)return {u:true,n:+m[1]};if(/^반지하$/.test(c))return {u:true,n:1};m=c.match(/^(\d+)$/);return m?{u:false,n:+m[1]}:null;}
function bldRowFloor(e){const n=bldNum(e&&e.flrNo);const g=String((e&&e.flrGbCdNm)||'');if(n!=null&&n>0&&/지하|지상/.test(g))return {u:/지하/.test(g),n};const h=String((e&&e.hoNm)||'').replace(/\s/g,'');let m=h.match(/^(?:지하|B)(\d+)층/);if(m)return {u:true,n:+m[1]};if(/^(?:지층|반지하|지하층)/.test(h))return {u:true,n:1};m=h.match(/^(\d+)층/);return m?{u:false,n:+m[1]}:null;}
const bldSameFloor=(a,b)=>!!a&&!!b&&a.u===b.u&&a.n===b.n;
/* 여러 호실을 묶은 광고(예: "지층3호.4호", "3호,4호", "3·4호", "101호 및 102호") — 호수 목록. 2개 이상일 때만 씀(2.6.103, 147887408 단지내상가 3·4호 일괄 매매) */
/* 상세설명의 일괄 문장("107호와108호를 합한 면적", "201호( 118.45㎡)와 202호(118.45㎡)를 합한 면적")에서 호수들 — 사무소 주소("근린생활시설 3호")·"7호선"은 안 읽음 (2.6.156 대표 12.24) */
const BLD_BUNDLE=/합(?:한|친|쳐|산|계)|일괄|통\s*(?:으로|임대|매매|분양)|함께\s*(?:임대|매매|내놓|사용)|[2-6]\s*개\s*호실|호실\s*(?:모두|전체)/;
function bldHosText(t){for(const ln of String(t||'').split(/\n|(?<=[.!?。])\s+/)){if(!BLD_BUNDLE.test(ln))continue;
    const hs=[...new Set([...ln.matchAll(/(?:^|[^\d-])([A-Za-z]?\d{1,4})\s*호(?=\s|$|[와과및,·.:：\/()（\[\]를을이가의는은도만에+＋&]|\d)/g)].map(z=>z[1].replace(/^0+(?=\d)/,'')))];
    if(hs.length>=2&&hs.length<=6)return hs;}
  return [];}
function bldHosOf(x){const det=String((x&&x.ho)||((x&&x.no&&(BLD_LS.get('bankDetail',{})||{})[x.no])||''));const f=(x&&x.fields)||{};
  for(const t of [det,f['소재지']||'',f['해당호']||'']){const s=String(t).replace(/호(?=\d)/g,'호 ');let hs=[]; /* "제1층107호108호"도 두 호실(147793158) */
    const m=s.match(/((?:[A-Za-z]?\d{1,4}\s*호?\s*(?:[.,·\/]|및|와|과)\s*)+[A-Za-z]?\d{1,4})\s*호(?![가-힣\d])/);
    if(m)hs=(m[1].match(/[A-Za-z]?\d{1,4}/g)||[]);
    if(hs.length<2)hs=[...s.matchAll(/([A-Za-z]?\d{1,4})\s*호(?![가-힣\d])/g)].map(z=>z[1]);
    hs=[...new Set(hs.map(h=>h.replace(/^0+(?=\d)/,'')))];if(hs.length>=2&&hs.length<=6)return hs;}
  return bldHosText(x&&x.text);}
/* 한 호실의 전유부가 여러 줄(예: 1층 점포 48.54 + 1층 다세대주택 32.91 = 102호 81.45)이면 합계 — 같은 줄 중복은 한 번만 */
function bldHoSum(rows){const seen=new Set();let t=0,n=0;for(const e of rows||[]){const k=[e.flrGbCdNm,e.flrNo,e.mainPurpsCdNm,e.etcPurps,e.area].join('|');if(seen.has(k))continue;seen.add(k);const v=bldNum(e.area);if(v){t+=v;n++;}}return {sum:Math.round(t*1000)/1000,n};}
/* 대장 "1층 7호" = 광고 "107호"(층+두 자리 호수로 부르는 건물, 147454110) — 지하는 부르는 방식이 제각각이라 제외 (2.6.163) */
const bldHoFl=(a,b)=>{const m=String(a||'').replace(/\s/g,'').match(/^(\d{1,2})층(?:제)?(\d{1,2})호?$/);return !!m&&/^\d{3,4}$/.test(b)&&+b===+m[1]*100+ +m[2];};
function bldHoSame(a,b){const x=bldHoKey(a),y=bldHoKey(b);if(!x||!y)return false;if(x===y||bldHoFl(a,y)||bldHoFl(b,x))return true;const d=v=>v.replace(/\D/g,'').replace(/^0+(?=\d)/,'');return /^\d+$/.test(x)&&/^\d+$/.test(y)&&d(x)===d(y);}
/* 층별개요 줄이 광고 층인지 — 옥탑(flrGbCdNm "옥탑", flrNo 1)은 지상 1층이 아님(2.6.151 147784663 원미동 82-16: 옥탑 계단실 "기타제2종근린생활시설 · 연면적제외"가 1층 용도로 섞임) */
const bldFlrOn=(r,n,under)=>bldNum(r&&r.flrNo)===n&&/지하/.test((r&&r.flrGbCdNm)||'')===!!under&&!/옥탑/.test((r&&r.flrGbCdNm)||'');
/* 대장 세부 용도(소매점·학원 등)가 몇 종 근린생활시설인지(bldUseCls의 건축법 시행령 별표1 대응) — 용도 이름에 종이 없을 때만 붙임 */
function bldKindTxt(s){s=String(s||'');if(/제?\s*[12]\s*종/.test(s))return '';const c=bldUseCls(s);const k1=c.has('근생1'),k2=c.has('근생2');return k1&&!k2?'제1종 근린생활시설':k2&&!k1?'제2종 근린생활시설':'';}
const bldKindOf=s=>{const k=bldKindTxt(s);return k?String(s)+' → '+k:String(s);};
/* 광고 글에 적힌 여러 호실 면적(예: "201호( 118.45㎡)와 202호(118.45㎡)를 합한 면적") — 지번이 다른 호실을 함께 내놓은 매물은 대장을 한 곳만 찾으므로
   광고 전용면적이 그 합계와 같고 그중 한 호실이 이 대장과 맞으면 지적하지 않음, 합계와 다르면 합계를 알려 줌 (2.6.154 — 147616047 원미동 94-4 201호 + 94-7 2층) */
function bldTextUnits(t){const m=new Map();const lotOf=(s,i)=>{const b=s.slice(Math.max(0,i-18),i);const z=b.match(/(\d{1,4}-\d{1,4})(?!.*\d{1,4}-\d{1,4})/);return z?z[1]:'';};
  for(const ln of String(t||'').split('\n')){
    /* "201호( 118.45㎡)" "201호.118.45㎡" "201호: 118.45㎡" "201호는 전용 118.45㎡" (2.6.157 148397619 "94-4. (201호.118.45㎡)") */
    for(const z of ln.matchAll(/([A-Za-z]?\d{1,4})\s*호\s*(?:은|는|이|가)?\s*[.:：,·]?\s*[(（\[]?\s*(?:전용\s*(?:면적)?\s*[:：]?\s*)?(\d{1,4}(?:\.\d{1,3})?)\s*(?:㎡|m²|m2|제곱미터)/g)){const h=z[1].replace(/^0+(?=\d)/,'');if(!m.has(h))m.set(h,{a:+z[2],lot:lotOf(ln,z.index)});}
    /* "118.45㎡(201호)" */
    for(const z of ln.matchAll(/(\d{1,4}(?:\.\d{1,3})?)\s*(?:㎡|m²|m2|제곱미터)\s*[(（]\s*([A-Za-z]?\d{1,4})\s*호/g)){const h=z[2].replace(/^0+(?=\d)/,'');if(!m.has(h))m.set(h,{a:+z[1],lot:lotOf(ln,z.index)});}}
  if(m.size<2)return null;const ps=[...m].map(([h,v])=>({h,a:v.a,lot:v.lot}));const lots=new Set(ps.map(p=>p.lot).filter(Boolean));
  return {ps,sum:Math.round(ps.reduce((a,p)=>a+p.a,0)*100)/100,txt:ps.map(p=>p.h+'호'+(lots.size>1&&p.lot?'('+p.lot+')':'')+' '+p.a+'㎡').join(' + ')};}
/* 상세설명에 붙여 쓸 예시 문구(예시 문구 복사 단추, 2.6.155) */
function bldTuEx(TU){if(!TU)return '';const n=TU.ps.length;return '✔️ 전용면적 '+TU.sum+'㎡ ('+TU.txt+', '+(n===2?'두 호실':'호실 '+n+'개')+' 일괄 임대 — 호실별 건축물대장 전유면적 합계)';}
function bldTuCheck(TU,av,here,D,fl){if(!TU||av==null)return null;const here1=(here||[]).filter(e=>/전유/.test(e.exposPubuseGbCdNm||'')||String(e.exposPubuseGbCd)==='1'||e.exposPubuseGbCd==null);const vals=[...new Set(here1.map(e=>bldNum(e.area)).filter(v=>v))];const same=Math.abs(TU.sum-av)<=0.05;const cur=D&&D.pq?(+D.pq.bun)+(+D.pq.ji?'-'+(+D.pq.ji):''):'';
  /* 설명에 호실마다 지번이 있으면(예: "94-4 201호", "94-7 202호") 그 지번 대장(bldLotFetch)으로 각각 대조 (2.6.157) */
  const eq=(v,a)=>Math.abs(v-a)<=0.05;
  const res=TU.ps.map(p=>{const other=p.lot&&cur&&p.lot!==cur;if(other&&D.lotRows&&D.lotRows[p.lot]){const R=D.lotRows[p.lot].filter(e=>(/전유/.test(e.exposPubuseGbCdNm||'')||String(e.exposPubuseGbCd)==='1')&&(fl==null||bldFlrOn(e,fl,false)));const byHo=R.filter(e=>bldHoSame(e.hoNm,p.h));const rv=[...new Set((byHo.length?byHo:R).map(e=>bldNum(e.area)).filter(v=>v))];return {p,src:p.lot,rv,chk:!rv.length?'?':rv.some(v=>eq(v,p.a))?'ok':'diff'};}
    if(other)return {p,src:p.lot,rv:[],chk:'?'};const bh=here1.filter(e=>bldHoSame(e.hoNm,p.h));if(bh.length){const rv=[...new Set(bh.map(e=>bldNum(e.area)).filter(v=>v))];return {p,src:p.lot||'',rv,chk:rv.some(v=>eq(v,p.a))?'ok':'diff',here:1};}
    /* 설명에 이 지번이라고 적었고 그 층에 같은 면적 호실이 있으면 맞는 것으로(대장 호명칭이 "2층"처럼 호수가 아닐 때 — 94-7 "2층" = 설명의 202호) */
    const vm=vals.some(v=>eq(v,p.a));return {p,src:p.lot||'',rv:vals,chk:vm?(p.lot&&p.lot===cur&&fl!=null?'ok':'val'):'?'};});
  const hit=(res.find(r=>r.chk==='ok'||r.chk==='val')||{}).p;
  return {same,hit,ok:same&&!!hit&&!res.some(r=>r.chk==='diff'),all:res.every(r=>r.chk==='ok'),diff:res.filter(r=>r.chk==='diff'),res,cur};}
function bldTuRow(TU,tc,av){const lots=tc.res.some(r=>r.src);return {k:'여러 호실',ad:av+'㎡',reg:'광고 설명 '+TU.txt+' = '+TU.sum+'㎡ — '+tc.res.map(r=>r.p.h+'호 '+(r.chk==='ok'?(r.src&&r.src!==tc.cur?r.src+' 대장':'이 대장')+'과 같음':r.chk==='diff'?(r.src&&r.src!==tc.cur?r.src:'이')+' 대장 '+r.rv.join('·')+'㎡':r.chk==='val'?'(이 대장 같은 층에 같은 면적 호실 있음 — 호수 확인)':(r.src?r.src+' 대장 못 찾음':'다른 지번·다른 대장일 수 있음'))).join(', ')+(tc.all?'':lots?'':' (설명에 호실별 지번을 쓰면 그 대장까지 대조)'),j:tc.all?'같음':'참고'};}
/* 설명에 호실별 면적이 적힌 매물의 전용면적 지적 — 대장 값으로 바로잡은 합계(칸)와 상세설명 문구(예시) */
function bldTuOut(TU,tc,av,vals){const ps=TU.ps.map(p=>{const d=tc.diff.find(r=>r.p===p);return Object.assign({},p,{a:d&&d.rv.length===1?d.rv[0]:p.a});});
  const sum=Math.round(ps.reduce((a,p)=>a+p.a,0)*100)/100;const lots=new Set(ps.map(p=>p.lot).filter(Boolean));const T2={ps,sum,txt:ps.map(p=>p.h+'호'+(lots.size>1&&p.lot?'('+p.lot+')':'')+' '+p.a+'㎡').join(' + ')};
  const fld=Math.abs(sum-av)>0.05?bldFld('전용면적',av+'㎡',sum+'㎡(호실별 전유면적 합계)')+' ':'';
  if(tc.diff.length)return {t:'설명에 적은 호실 면적이 대장과 다릅니다',d:tc.diff.map(r=>r.p.h+'호'+(r.src?'('+r.src+')':'')+' 광고 '+r.p.a+'㎡ / 대장 '+r.rv.join('·')+'㎡').join(' · '),fix:fld+'상세설명의 호실 면적은 예시 문구로 바꾸세요.',ex:bldTuEx(T2)};
  if(fld)return {t:'전용면적이 설명에 적은 호실 면적 합계와 다릅니다',d:'광고 전용면적 '+av+'㎡ / 설명 '+TU.txt+' = '+TU.sum+'㎡',fix:fld+'상세설명은 예시 문구로 맞추세요.',ex:bldTuEx(T2)};
  return {t:'설명에 적은 호실 면적을 대장에서 찾지 못했습니다',d:'설명 '+TU.txt+' / 이 대장 전유면적 '+vals.slice(0,8).join(', ')+'㎡',fix:'호실별 대장 전유면적과 같은지 확인하세요. 설명에 호실마다 지번을 쓰면(예: 94-4 201호) 그 대장까지 대조합니다.'};}
/* 설명에 적힌 다른 지번 호실의 전유부(없으면 층별개요) — 같은 법정동으로 봄, 3곳까지, 7일 보관 */
async function bldLotFetch(x,P,D,opts){const TU=bldTextUnits((x&&x.text)||(P&&P.text));if(!TU||!D||!D.pq||!opts||!opts.key)return;const cur=(+D.pq.bun)+(+D.pq.ji?'-'+(+D.pq.ji):'');
  const lots=[...new Set(TU.ps.map(p=>p.lot).filter(l=>l&&l!==cur))].slice(0,3);if(!lots.length)return;D.lotRows={};const IDB=BLD_IDB();
  for(const l of lots){const [b,j]=l.split('-');const pq2=Object.assign({},D.pq,{bun:String(+b).padStart(4,'0'),ji:String(+j||0).padStart(4,'0')});const ck='bldX:'+Object.values(pq2).join('-');
    let h=null;if(!opts.force){h=IDB?await IDB.get(ck).catch(()=>null):BLD_LS.get(ck,null);if(h&&!bldFresh(h.at,!(h.rows||[]).length))h=null;}
    if(!h){let rows=await bldOp('getBrExposPubuseAreaInfo',pq2,opts.key,3).catch(()=>[]);
      if(!rows.length)rows=(await bldOp('getBrFlrOulnInfo',pq2,opts.key,2).catch(()=>[])).map(r=>Object.assign({},r,{hoNm:'',exposPubuseGbCd:'1',exposPubuseGbCdNm:'전유'}));
      h={at:Date.now(),rows:rows.map(r=>({hoNm:r.hoNm,flrNo:r.flrNo,flrGbCdNm:r.flrGbCdNm,exposPubuseGbCd:r.exposPubuseGbCd,exposPubuseGbCdNm:r.exposPubuseGbCdNm,area:r.area}))};
      if(!(IDB&&await IDB.set(ck,h).catch(()=>false)))BLD_LS.set(ck,h);}
    D.lotRows[l]=h.rows;}}
/* 예시 문구(지적의 "예시 문구 복사" 단추, 2.6.156 대표 12.24 "서술형 말고 예시 문구, 확실치 않으면 서식형 — 숫자는 직접 넣음") — 모르는 값은 ○○ */
const BLD_O='○○';const bldR3=v=>String(Math.round(v*1000)/1000);
/* 등록 칸(기본사항) 지적은 "○○ 칸: 지금 값 → 대장 값"으로만 알려 주고 예시 문구는 만들지 않음 — 칸만 고치면 되고 붙여 넣을 곳이 없음.
   예시 문구(o.ex)는 상세설명에 넣을 것만: 여러 호실 서식(R8m), 설명에 적힌 호실별 면적(bldTuOut), 설명에 틀린 면적이 적혀 있을 때 그 줄을 고친 것(bldDescFix) (2.6.159 대표 12.24) */
const bldR2=v=>String(Math.round(v*100)/100);
const bldFld=(name,from,to)=>name+' 칸: '+from+' → '+to+'.';
function bldDescFix(text,wrong,right){if(wrong==null||right==null)return '';const t=String(text||'');const m=t.match(/^(?:매물\s*(?:브리핑|설명|소개)|상세\s*설명)(?=\t|[ ]*$)/m);
  const src='(?<![\\d.,])'+String(wrong).replace('.','\\.')+(Number.isInteger(+wrong)?'(?:\\.0+)?':'0*')+'(?=\\s*(?:㎡|m²|m2|제곱미터))';
  const ls=(m?t.slice(m.index+m[0].length):t).split('\n').map(l=>l.trim()).filter(l=>l&&(m||l.indexOf('\t')<0));
  const ln=ls.find(l=>(l.match(new RegExp(src,'g'))||[]).length===1);if(!ln)return '';
  const py=+wrong/3.3058;
  return ln.replace(new RegExp(src),bldR2(right)).replace(/(\d+(?:\.\d+)?)(\s*평)/g,(z,n,u)=>Math.abs(+n-py)<=1?(right/3.3058).toFixed((n.split('.')[1]||'').length)+u:z);}
const bldDescNote=(ex,wrong)=>ex?' 상세설명에도 '+wrong+'㎡가 적혀 있으니 예시 문구로 바꾸세요.':'';
/* 공급·계약면적 지적: 광고에 쓴 칸 이름대로 — 공급면적은 주차장·기계실 등을 뺀 공용, 계약면적은 공용 전체. 칸 이름을 모르면 공동주택은 공급, 그 밖은 계약 */
function bldSupLab(P){const l=String((P&&P.f&&P.f.supply&&P.f.supply.label)||'');return /계약/.test(l)?'계약면적':/공급/.test(l)?'공급면적':String(P&&P.type)==='apt'?'공급면적':'계약면적';}
function bldSupOut(P,text,sv,ev,pn,pa,who){const lab=bldSupLab(P),sup=lab==='공급면적',pu=sup?pn:pa,v=bldR2(ev+pu),v2=bldR2(ev+(sup?pa:pn));const ex=bldDescFix(text,sv,+v);
  return {d:'광고 '+lab+' '+sv+'㎡ / 대장 '+(who?who+' ':'')+'전용 '+bldR3(ev)+' + 공용 '+bldR3(pu)+' = '+v+'㎡'+(v2!==v?' (주차장·기계실 등을 '+(sup?'넣으면 ':'빼면 ')+v2+'㎡)':''),
    fix:bldFld(lab,sv+'㎡',v+'㎡')+bldDescNote(ex,sv),ex:ex||undefined};}
/* 여러 호실 일괄 — 상세설명 서식(아는 값은 대장 값, 모르면 ○○) */
function bldBundleEx(hos,units,deal){deal=deal||'거래';const u=hos.map(h=>units&&units[h]||{});const all=u.every(z=>z.ev!=null);const allPu=all&&u.every(z=>z.pu);
  const sum=all?u.reduce((a,z)=>a+z.ev,0):null,puT=allPu?u.reduce((a,z)=>a+z.pu,0):null;
  return ['■ '+hos.join('·')+'호 '+hos.length+'개 호실 일괄 '+deal+' (호실별 분리 '+deal+' [가능/불가])','','■ 호실별 면적 (집합건축물대장 기준)']
    .concat(hos.map((h,i)=>{const z=u[i];return '· '+h+'호'+(z.flr?'('+z.flr+')':'')+(z.lot?' ['+z.lot+']':'')+': 전용 '+(z.ev!=null?bldR3(z.ev):BLD_O)+'㎡ / 계약 '+(z.ev!=null&&z.pu?bldR3(z.ev+z.pu):BLD_O)+'㎡';}))
    .concat(['· 합계: 전용 '+(sum!=null?bldR3(sum):BLD_O)+'㎡ / 계약 '+(sum!=null&&puT!=null?bldR3(sum+puT):BLD_O)+'㎡']).join('\n');}
/* 세부 용도(소매점 등)의 종과 광고 종이 다를 때 알려 주는 권고(과태료 없음) */
function bldKnTip(id,uv,where,regs,kn){const nm=[...new Set(regs.map(r=>String(r).split(' · ')[0].trim()).filter(Boolean))].join(', ');
  const last=nm.charCodeAt(nm.length-1),jo=last>=0xAC00&&last<=0xD7A3&&(last-0xAC00)%28===0?'는':'은';
  return {id,lv:'r',cat:'대장 대조',t:where+' "'+nm+'"'+jo+' 제'+kn.rk+'종 근린생활시설입니다 — 광고는 제'+kn.ak+'종',d:'광고 용도 '+uv+' / '+where+' '+regs.map(bldKindOf).join(', '),b:'건축법 시행령 별표1 제3호(제1종)·제4호(제2종) — 대장에 종 없이 세부 용도만 적혀 있어 그 업종의 종으로 봄 · 시행령 제14조④2호(1·2종 상호 변경은 대장 기재변경 신청 불요)',fix:'실제 업종이 제'+kn.ak+'종이면 그대로 두세요. 아니면 '+bldFld('건축물 용도','제'+kn.ak+'종','제'+kn.rk+'종 근린생활시설')};}
/* 광고에 "위반건축물"이라고 밝혔는지 — 용도, 등록 칸(해당됨), 상세설명 문장("위반건축물입니다"). 아파트·오피스텔은 등록 칸이 없어 상세설명에 쓸 수밖에 없음(2.6.162).
   "위반건축물 여부 선택안함·해당없음·없음·아님·확인·해제" 등은 밝힌 것으로 보지 않음 */
function bldAdViol(uv,text){if(/위반\s*건축물/.test(String(uv||'')))return true;for(const m of String(text||'').matchAll(/위반\s*건축물([^\n]{0,18})/g)){const a=m[1];if(/^\s*(?:여부)?\s*[:\t ]*\s*(?:해당(?!\s*없)|예|Y\b)/.test(a))return true;if(!/여부|없|아닙|아님|아니|아닌|해제|삭제|시정|선택\s*안|확인|신고|문의|N\b/.test(a))return true;}return false;}
/* 광고와 대장 대조 → 표 줄(rows)·지적(out) */
function bldJudge(P,D,x){
  const rows=[],out=[];if(!D||!D.title||!D.title.length)return {rows,out,none:true};
  const adDong=bldAdDong(x,P);const mains=bldMains(D.title,adDong,P);const amb=mains.length>1;const lv='w';
  /* 호수를 모르면(공개 화면에 호가 안 나오는 상가 등, 직원 PC) 같은 층에 광고 전용면적과 같은 전유부 호실이 딱 하나일 때 그 호실로 봄 — 호실 용도·공급면적 대조(2.6.122) */
  let hoInf='',hoCands=[];
  if(x&&!bldHoOf(x)&&D.expos&&P&&!P.whole&&P.areas&&P.areas.excl&&P.areas.excl.val!=null){const av=P.areas.excl.val;const cur=String((P.floor&&P.floor.cur)||'');const af0=bldAdFloor(P);const under=af0?af0.u:/^지하/.test(cur);const fl=af0?af0.n:(/\d/.test(cur)?+cur.replace(/\D/g,''):null);
    const ex=D.expos.filter(e=>(/전유/.test(e.exposPubuseGbCdNm||'')||String(e.exposPubuseGbCd)==='1')&&(!adDong||!e.dongNm||bldDongNo(e.dongNm)===adDong)&&(fl==null||bldSameFloor(bldRowFloor(e),{u:under,n:fl})));
    const byHo={};for(const e of ex){const h=String(e.hoNm||'').replace(/\s/g,'');if(h)(byHo[h]=byHo[h]||[]).push(e);}
    const hs=Object.keys(byHo).filter(h=>byHo[h].some(e=>Math.abs((bldNum(e.area)||0)-av)<=0.05)||Math.abs(bldHoSum(byHo[h]).sum-av)<=0.05); /* 한 호실 전유부 여러 줄이면 합계로도 */
    if(hs.length===1){const m=hs[0].match(/([A-Za-z]?\d{1,4})호?$/);if(m){hoInf=m[1].replace(/^0+(?=\d)/,'');x=Object.assign({},x,{ho:hoInf+'호'});}}
    else if(hs.length>=2&&hs.length<=12)hoCands=hs;}
  const one=mains[0];const many=s=>[...new Set(mains.map(s).filter(v=>v!==''&&v!=null))].join(' / ');
  const AMBN=amb?' (같은 지번에 건물 '+mains.length+'개 — 동을 특정하지 못해 모두와 비교)':'';
  /* 같은 이름 건물이 다른 필지에도 있는데 대장에 동 이름이 없어 광고 동의 필지를 정하지 못함(bldSibPick) — 다른 필지 값도 함께 보여 줌 */
  const SIB=D.sibAmb&&D.sibAmb.amb&&D.sibAmb.amb.length?D.sibAmb:null;
  const SIBN=SIB?' · 같은 단지 다른 필지 대장: '+SIB.amb.map(z=>z.jb+' '+z.txt).join(', ')+' — 대장에 동 이름이 없어 광고 '+adDong+'동이 어느 필지인지 정하지 못했습니다':'';
  if(SIB)rows.push({k:'단지 필지',ad:adDong+'동',reg:SIB.cur.jb+' '+SIB.cur.txt+' / '+SIB.amb.map(z=>z.jb+' '+z.txt).join(' / ')+' (대장에 동 이름 없음 — 광고 동이 어느 필지인지 대장 열람본으로 확인)',j:'참고'});
  /* 공공데이터 대장 값은 대장 열람본과 드물게 다를 수 있음(2026.12.10 사례: 데이터 19960605 / 열람본 1996.06.08) → 다르면 모두 "확인 필요" */
  const CHK=' 대장 열람본(세움터·정부24)과 광고가 같으면 고치지 말고 아래 단추를 누르세요(이 건물 다른 매물에도 적용).';
  const TX=(x&&x.text)||P.text;
  const BK=D.pq?Object.values(D.pq).join('-'):'';
  const B4='명시사항 고시 제6조4호 (건축물대장 용도) · 부당광고 고시 제6조 (사실과 다른 표시)';
  rows.push({k:'건물',ad:'',reg:[String(one.bldNm||'').trim(),amb?'':String(one.dongNm||'').trim(),bldColl(one)?'집합건축물':'일반건축물'].filter(Boolean).join(' · '),j:'참고'});
  if(hoInf)rows.push({k:'호실',ad:'',reg:hoInf+'호 — 광고에 호수가 없어 같은 층·같은 전용면적의 호실로 봄',j:'참고'});
  // 용도
  let regUse=mains.map(t=>[t.mainPurpsCdNm,t.etcPurps].filter(Boolean).join(' · '));let unitUse=false;const uv=P.f&&P.f.use?String(P.f.use.v||''):'';
  /* 집합건축물에서 광고한 호실을 알면 그 호실(전유부)의 용도로 대조 — 표제부는 건물 전체 용도라 상가 호실·오피스텔 건물 상가와 맞지 않음(2026.12.15 태강시티 101호: 표제부 업무시설 / 전유부 제1종근린생활시설) */
  {const ho=bldHoOf(x);if(ho&&D.expos){const hr=D.expos.filter(e=>(/전유/.test(e.exposPubuseGbCdNm||'')||String(e.exposPubuseGbCd)==='1')&&bldHoSame(e.hoNm,ho)&&(!adDong||!e.dongNm||bldDongNo(e.dongNm)===adDong));
    const hu=[...new Set(hr.map(e=>[e.mainPurpsCdNm,e.etcPurps].filter(Boolean).join(' · ')).filter(Boolean))];if(hu.length){regUse=hu.map(u=>u+' ('+ho+'호 전유부)');unitUse=true;}}}
  /* 건물 일부(호실·층) 광고를 표제부(건물 전체 용도)와 대조할 때는 근린생활시설 1종·2종을 가리지 않음 — 층·호실 용도로 따로 대조(R5·전유부) */
  const gen=c=>{const o=new Set(c);if(o.has('근생1')||o.has('근생2')){o.delete('근생1');o.delete('근생2');o.add('근생');}return o;};const coarse=!P.whole&&!unitUse;
  /* 집합건축물 일부(호실)인데 호실 용도를 못 찾았으면, 상가·사무실로 광고한 호실은 표제부(건물 주용도)와 다르다고 잡지 않음 — 오피스텔·주상복합 건물의 상가 호실을 "업무시설과 다름"으로 잡던 것 */
  const collPart=!P.whole&&!unitUse&&mains.some(bldColl);
  /* 건물 일부(층) 광고는 표제부 주용도가 아니라 그 층의 용도로 판단 — 층별개요가 있으면 표제부와 달라도 R3로 잡지 않고 층 용도(R5)로만 대조 (대표 12.23: 1층 2종근생 상가를 주용도 다가구라고 "다름"으로 잡던 것) */
  let flrFu=[];if(!P.whole&&!unitUse&&D.flr&&P.floor&&P.floor.cur){const c0=String(P.floor.cur);const un=/^지하/.test(c0);const n0=+c0.replace(/\D/g,'');let fr0=D.flr.filter(r=>bldFlrOn(r,n0,un));if(adDong)fr0=fr0.filter(r=>!r.dongNm||bldDongNo(r.dongNm)===adDong);flrFu=[...new Set(fr0.map(r=>[r.mainPurpsCdNm,r.etcPurps].filter(Boolean).join(' · ')).filter(Boolean))];}
  {let ok=bldUseOk(coarse?gen(bldUseCls(uv)):bldUseCls(uv),coarse?gen(bldUseCls(regUse.join(' '))):bldUseCls(regUse.join(' ')));
   const knR=ok&&!coarse?bldKnCmp(uv,regUse):null;if(knR&&knR.ex)ok=false; /* 대장에 종이 적혀 있으면 똑같이 */
   if(ok===false&&collPart){const a0=bldUseCls(uv);const resA=a0.has('공동')||a0.has('단독');if(!resA)ok=null;}
   if(ok===false&&flrFu.length)ok=null; /* 층 용도로 대조(R5) */ /* 상가·사무실 호실은 건물 주용도와 달라도 표제부로는 판단 안 함(주거로 광고한 경우는 그대로 대조) */rows.push({k:unitUse?'건축물 용도(호실)':flrFu.length?'건축물 용도(건물 전체)':'건축물 용도',ad:uv||'—',reg:[...new Set(regUse)].map(bldKindOf).join(' / ')+(knR&&!knR.ex?' (광고 제'+knR.ak+'종)':''),j:ok==null?'참고':ok?'같음':'다름',id:'R3',bk:BK,av:uv});
    if(knR&&!knR.ex)out.push(bldKnTip('R3k',uv,'대장'+(unitUse?' 호실':'')+' 용도',[...new Set(regUse)],knR));
    if(ok===false&&knR&&knR.ex)out.push({id:'R3',lv,cat:'대장 대조',t:'건축물 용도가 대장과 다릅니다 — 대장은 제'+knR.rk+'종 근린생활시설'+AMBN,d:'광고 '+uv+' / 대장 '+[...new Set(regUse)].join(' / '),mark:uv,b:B4,fine:300,fix:bldFld('건축물 용도',uv,'제'+knR.rk+'종 근린생활시설')+CHK,bk:BK,av:uv});
    else if(ok===false)out.push({id:'R3',lv,cat:'대장 대조',t:'건축물 용도가 건축물대장 데이터와 다릅니다 — 대장으로 확인하세요'+AMBN,d:'광고 '+uv+' / 대장 '+[...new Set(regUse)].join(' / '),mark:uv,b:B4+' — 2026 적발 1위: 건축물 용도 거짓 기재',fine:300,fix:bldFld('건축물 용도',uv||'—',(()=>{const ns=[...new Set(regUse.map(r=>String(r).split(' · ')[0].replace(/\s*\(.*$/,'').trim()).filter(Boolean))];return ns.length!==1?'건축물대장 용도('+ns.join(' / ')+' 중 해당 건물)':bldKindTxt(ns[0])||ns[0];})())+CHK,bk:BK,av:uv});}
  // 관리비 확인 불가 사유(단독주택 가목)인데 대장이 다가구·다중주택
  {const reg=regUse.join(' ');const fc=((P.fee&&P.fee.raw)||'')+' '+(P.feeCtx||'');
    if(/다가구|다중주택/.test(reg)&&/가목의?\s*단독주택/.test(fc))out.push({id:'R4',bk:BK,av:String(reg||'').slice(0,40),lv:'w',cat:'대장 대조',t:'관리비 확인 불가 사유(단독주택 가목)가 대장과 맞지 않습니다 — 대장상 '+(reg.match(/다가구주택|다가구|다중주택/)||[''])[0],d:'대장 '+reg,mark:'단독주택',b:'명시사항 고시 제6조11호 · 국토부 관리비 가이드라인(표시 생략은 별표1 제1호 가목 단독주택만)',fine:50,fix:'관리비 칸: "확인 불가" 대신 월 관리비와 포함 비목을 넣으세요. 관리비가 없으면 "관리비 없음"으로 — 다가구·다중주택은 관리비 표시 대상입니다.'});}
  // 사용승인일
  {const regD=mains.map(t=>bldYmd(t.useAprDay));const a=P.appr;const regTxt=[...new Set(regD.filter(Boolean).map(bldYmdTxt))].join(' / ');
    if(regTxt){const eq=d=>d&&a&&d.y===a.y&&(a.prec==='y'||d.m===a.m)&&(a.prec!=='d'||d.d===a.d);const ok=a?regD.some(eq):null;const dayOnly=!!(a&&a.prec==='d'&&regD.some(d=>d&&d.y===a.y&&d.m===a.m));
      const raw=[...new Set(mains.map(t=>String(t.useAprDay||'').trim()).filter(Boolean))].join(', ');
      rows.push({k:'사용승인일',ad:a?(a.y+(a.m?'.'+String(a.m).padStart(2,'0'):'')+(a.d?'.'+String(a.d).padStart(2,'0'):'')):'—',reg:regTxt+' (공공데이터 원본 값 '+raw+')',j:ok==null?'참고':ok?'같음':'다름',id:'R1',bk:BK});rows[rows.length-1].av=rows[rows.length-1].ad;
      if(ok===false)out.push({id:'R1',lv,cat:'대장 대조',t:'사용승인일이 건축물대장 데이터와 다릅니다'+(dayOnly?' (일자만 다름)':'')+' — 대장으로 확인하세요'+AMBN,d:'광고 '+rows[rows.length-1].ad+' / 대장 데이터 '+regTxt+' (원본 값 '+raw+')'+SIBN,b:'명시사항 고시 제6조9호 (행정기관이 승인한 날짜를 정확하게) · 부당광고 고시 제6조 (사실과 다른 표시)',fine:300,fix:bldFld('사용승인일',rows[rows.length-1].ad,new Set(regD.filter(Boolean).map(bldYmdTxt)).size===1?regTxt:'대장 사용승인일('+regTxt+' 중 해당 건물)')+' 단지 선택으로 자동으로 채워진 값이면 광고업체에 단지 정보 수정을 요청하세요.'+CHK,bk:BK,av:rows[rows.length-1].ad});}}
  // 총 층수
  {const g=mains.map(t=>({g:bldNum(t.grndFlrCnt),u:bldNum(t.ugrndFlrCnt)}));const tot=P.floor&&(P.floor.total||P.floor.noAbove)?P.floor.total:null;
    const regTxt=[...new Set(g.filter(v=>v.g!=null).map(v=>v.g===0&&v.u?'지하 '+v.u+'층(지상층 없음)':'지상 '+v.g+'층'+(v.u?' · 지하 '+v.u+'층':'')))].join(' / ');
    if(regTxt){const ok=tot!=null?g.some(v=>v.g===tot||(v.u&&v.g+v.u===tot)):null;rows.push({k:'총 층수',ad:tot!=null?(tot===0?'0층(지상층 없음)':tot+'층'):'—',reg:regTxt,j:ok==null?'참고':ok?'같음':'다름',id:'R2',bk:BK,av:String(tot)});
      /* 지상층 없는 지하 건물을 등록 화면이 총층 0을 받지 않아 지하 층수로 적은 경우(대표 12.16) — 대장과 같음으로 보되 상세설명에 함께 쓰라고 권함 */
      {const und=g.find(v=>v.g===0&&v.u);const cur=String((P.floor&&P.floor.cur)||'');
        if(und&&tot&&tot===und.u&&(!cur||/^(?:반?지하|B|-)/i.test(cur))&&!/지상\s*층\s*(?:이\s*)?없|지상\s*0\s*층/.test(String(P.text||'')))out.push({id:'R2u',lv:'r',cat:'대장 대조',t:'지상층 없는 지하 건물 — 상세설명에 함께 쓰세요',d:'광고 총 '+tot+'층 / 대장 지하 '+und.u+'층(지상층 없음)',b:'명시사항 고시 제6조6호 (건축물대장에 기재된 총 층수) · 건축법 시행령 제119조①9호 (지하층은 층수에 넣지 않음)',fix:'총 층수 칸의 '+tot+'은 지하 층수입니다. 지상 '+tot+'층 건물로 알지 않게 상세설명에 "지상층 없는 지하 '+und.u+'층 건물(건축물대장 지상 0층·지하 '+und.u+'층)"을 함께 쓰세요.',bk:BK,av:String(tot)});}
      if(ok===false)out.push({id:'R2',lv,cat:'대장 대조',t:'총 층수가 건축물대장 데이터와 다릅니다 — 대장으로 확인하세요'+AMBN,d:'광고 '+tot+'층 / 대장 '+regTxt+SIBN,b:'명시사항 고시 제6조6호 (건축물대장에 기재된 총 층수) · 부당광고 고시 제6조',fine:300,fix:bldFld('총 층수',tot+'층',(gs=>gs.length===1&&gs[0]?gs[0]+'층':'대장 총 층수('+regTxt+')')([...new Set(g.filter(v=>v.g!=null).map(v=>v.g))]))+CHK,bk:BK,av:String(tot)});}}
  // 주차대수 — 단지(집합·여러 동)는 총괄표제부 또는 전 동 합계와 비교. 공공데이터의 어느 값과든 같으면 같음
  {const ad=P.park&&P.park.total;const cx=D.title.length>1&&D.title.some(bldColl);
    const ri=cx&&D.recap&&D.recap.length?bldParkInfo(D.recap[0]):null;const ts=D.title.map(bldPark).filter(v=>v!=null);const tot=ts.length?ts.reduce((a,b)=>a+b,0):null;
    let cands,show,sure;
    if(cx){cands=[...new Set([...(ri?ri.cands:[]),...(tot?[tot]:[])])];show=ri?'총괄표제부(단지 전체) '+ri.txt+(tot&&!ri.cands.includes(tot)?' · 동별 표제부 합계 '+tot+'대':''):(tot!=null?'동별 표제부 합계 '+tot+'대':'');sure=!!ri;}
    else{const is=mains.map(bldParkInfo).filter(Boolean);cands=[...new Set([].concat(...is.map(i=>i.cands)))];show=[...new Set(is.map(i=>i.txt))].join(' / ');sure=true;}
    if(cands.length){
      const ok=ad!=null?cands.includes(ad):null;
      rows.push({k:'주차대수(대장)',ad:ad!=null?ad+'대':(P.park&&P.park.per!=null?'세대당 '+P.park.per+'대':'—'),reg:show,j:ok==null||(!ok&&!sure)?'참고':ok?'같음':'다름',id:'R6',bk:BK,av:ad!=null?String(ad):''});
      if(ad==null&&P.park&&P.park.per>0&&sure&&cands.every(v=>v===0))out.push({id:'R6',lv:'w',cat:'대장 대조',t:'건축물대장 주차대수는 0대인데 광고에 세대당 '+P.park.per+'대가 있습니다',d:'광고 세대당 '+P.park.per+'대 / 대장 데이터 0대',b:'명시사항 고시 제6조10호 (건축물대장상 주차대수, 실제와 다르면 함께 표시)',fix:'주차대수는 건축물대장대로 "총 0대"로 쓰고, 실제로 쓸 수 있는 공간이 있으면 "건축물대장상 주차장 없음, 실제 주차 가능 ○대(협의)"처럼 함께 쓰세요.'+CHK,bk:BK,av:'per'+P.park.per});
      /* 상가·사무실(2.6.104, 147887408 단지내상가 13대 / 대장 단지 251): 칸이 대장 숫자와 다르고 설명글에도 대장 숫자가 없으면 */
      if(ok===false&&sure&&/^(biz|office)$/.test(P.type||'')){const tx=String(P.text||'');const said=cands.some(v=>new RegExp('(?:대장|표제부)[^\\n]{0,40}?'+v+'\\s*대').test(tx));
        if(!said)out.push({id:'R6',lv:'w',cat:'대장 대조',t:'주차대수가 건축물대장과 다릅니다 — 대장 숫자를 함께 쓰세요',d:'광고 '+ad+'대 / 대장 데이터 '+show,b:'명시사항 고시 제6조10호 (건축물대장상 주차대수, 실제와 다르면 함께 표시)',fix:'주차대수 칸에는 건축물대장 숫자('+cands[0]+'대)를 넣고, 실제 이용할 수 있는 대수가 다르면 상세설명에 "주차: 건축물대장'+(cx?'(총괄표제부) 단지 전체':'')+' '+cands[0]+'대, 상가 이용 가능 '+ad+'대"처럼 함께 쓰세요.'+CHK,bk:BK,av:String(ad)});}
      if(ok===false&&sure&&/^(apt|officetel|multi|house)$/.test(P.type||''))out.push({id:'R6',lv:'w',cat:'대장 대조',t:'주차대수가 건축물대장 데이터와 다릅니다 — 열람본으로 확인하세요',d:'광고 '+ad+'대 / 대장 데이터 '+show,b:'명시사항 고시 제6조10호 (건축물대장상 주차대수, 실제와 다르면 함께 표시)',fix:'대장 열람본(세움터·정부24)의 주차장 칸(옥내·옥외 자주식·기계식 합계)을 보세요. 열람본이 광고('+ad+'대)와 같으면 아래 [대장 주차대수와 같음] 단추를 누르세요 — 이 건물의 다른 매물에도 적용됩니다. 열람본과도 다르면 열람본 합계로 고치고, 실제 쓸 수 있는 대수가 다르면 "실제 주차 가능 ○대"를 함께 쓰세요.',bk:BK,av:String(ad)});}}
  // 면적
  const tol=b=>Math.max(0.5,b*0.005);
  if(P.whole){
    for(const [k,lab,fld] of [['gross','연면적','totArea'],['land','대지면적','platArea']]){const av=P.areas&&P.areas[k]&&P.areas[k].val;const rv=[...new Set(mains.map(t=>bldNum(t[fld])).filter(v=>v))];if(!rv.length)continue;
      const ok=av!=null?rv.some(v=>Math.abs(v-av)<=tol(v)):null;rows.push({k:lab,ad:av!=null?av+'㎡':'—',reg:rv.map(v=>v+'㎡').join(' / '),j:ok==null?'참고':ok?'같음':'다름',id:'R7',bk:BK,av:k+av});
      if(ok===false)out.push({id:'R7',lv,cat:'대장 대조',t:lab+'이 건축물대장 데이터와 다릅니다 — 대장으로 확인하세요'+AMBN,d:'광고 '+av+'㎡ / 대장 '+rv.join(', ')+'㎡',b:'명시사항 고시 제6조2호 (일반건축물대장의 건축물 현황 면적) · 부당광고 고시 제6조',fine:300,fix:bldFld(lab,av+'㎡',rv.length===1?rv[0]+'㎡':'대장 '+lab+'('+rv.join(' / ')+'㎡ 중 해당 건물)')+bldDescNote(rv.length===1&&bldDescFix(TX,av,rv[0]),av)+CHK,ex:(rv.length===1&&bldDescFix(TX,av,rv[0]))||undefined,bk:BK,av:k+av});}
  }else if(D.expos&&P.areas&&P.areas.excl&&P.areas.excl.val!=null){
    const av=P.areas.excl.val;const cur=P.floor&&P.floor.cur;const fl=cur&&/^\d+$/.test(cur)?+cur:null;
    let ex=D.expos.filter(e=>/전유/.test(e.exposPubuseGbCdNm||'')||String(e.exposPubuseGbCd)==='1');if(adDong)ex=ex.filter(e=>!e.dongNm||bldDongNo(e.dongNm)===adDong);
    /* 호수를 알면 그 호실과 바로 대조(제프로 비교 12.14 — 같은 층 다른 호실 면적과 맞아 통과되던 것) */
    const hoAd=bldHoOf(x);let hu=hoAd?ex.filter(e=>bldHoSame(e.hoNm,hoAd)):[];
    {const af=bldAdFloor(P);if(af&&hu.length>1){const f=hu.filter(e=>bldSameFloor(bldRowFloor(e),af));if(f.length)hu=f;}}
    const huNm=new Set(hu.map(e=>String(e.hoNm||'').replace(/\s/g,''))); /* 공용부도 이 호명칭 그대로만 */
    const huFl=new Set(hu.map(e=>{const f=bldRowFloor(e);return f?(f.u?'B':'')+f.n:'?';}));
    /* "일부" 임대(예: "1층 107호 일부", "단지내상가 6호 일부")는 그 호실보다 작게 쓰는 게 맞음 — 호수를 대장에서 못 찾아도 같은 층 호실보다 작으면 통과(2.6.94) */
    const part=/일부/.test([(x&&x.ho)||'',(x&&x.fields&&x.fields['소재지'])||'',(x&&x.title)||'',(x&&x.no&&(BLD_LS.get('bankDetail',{})||{})[x.no])||''].join(' '));
    const hos=part?[]:bldHosOf(x);const hps=hos.map(h=>({h,ex:ex.filter(e=>bldHoSame(e.hoNm,h))}));let bundleDone=false;
    if(hos.length>=2&&hps.every(z=>z.ex.length)){
      const each=hps.map(z=>({h:z.h,v:Math.max(...z.ex.map(e=>bldNum(e.area)||0))}));const sum=Math.round(each.reduce((a2,b2)=>a2+b2.v,0)*1000)/1000;const ok=Math.abs(sum-av)<=0.1*hos.length;
      rows.push({k:'전용면적('+hos.join('·')+'호 합계)',ad:av+'㎡',reg:each.map(e=>e.h+'호 '+e.v+'㎡').join(' + ')+' = '+sum+'㎡',j:ok?'같음':'다름',id:'R8',av:String(av)});
      {const sv=P.areas&&P.areas.supply&&P.areas.supply.val;if(sv!=null){const pubAll=(D.expos||[]).filter(e=>(/공용/.test(e.exposPubuseGbCdNm||'')||String(e.exposPubuseGbCd)==='2')&&hos.some(h=>bldHoSame(e.hoNm,h))&&(!adDong||!e.dongNm||bldDongNo(e.dongNm)===adDong));
        const all=pubAll.reduce((a2,e)=>a2+(bldNum(e.area)||0),0);const noPk=pubAll.filter(e=>!/주차|기계실|전기실|발전기/.test([e.mainPurpsCdNm,e.etcPurps].join(' '))).reduce((a2,e)=>a2+(bldNum(e.area)||0),0);
        const cs=[...new Set([sum+noPk,sum+all].map(v=>Math.round(v*100)/100))];const sok=cs.some(v=>Math.abs(v-sv)<=Math.max(0.5,v*0.01));
        rows.push({k:'공급·계약면적('+hos.join('·')+'호 합계)',ad:sv+'㎡',reg:cs.map(v=>v+'㎡').join(' / ')+' (전유 '+sum+' + 공용)',j:sok?'같음':'다름'});
        if(!sok){const so=bldSupOut(P,TX,sv,sum,noPk,all,hos.join('·')+'호');out.push(Object.assign({id:'R8s',bk:BK,av:String(sv),lv:'w',cat:'대장 대조',t:bldSupLab(P)+'이 건축물대장 '+hos.join('·')+'호 전유+공용 합계와 다릅니다',b:'부당광고 고시 제6조 (면적을 사실과 다르게 표시) · 명시사항 고시 제6조2호'},so));}}}
      /* 상세설명 안내(대표 12.19 "이런 경우 상세설명을 고치는 법에 넣어 줘"): 호실별 면적이나 "일괄"이 설명글에 없으면 대장 값으로 만든 문구를 보여 줌 */
      {const tx=String(P.text||'').replace(/,/g,'');const r3=v=>String(Math.round(v*1000)/1000);const has=v=>{const a3=r3(v),a2=(Math.round(v*100)/100).toFixed(2).replace(/0$/,'');return tx.includes(a3)||tx.includes(a2);};
        const units=hps.map(z=>{const e0=z.ex[0];const ev=each.find(e=>e.h===z.h).v;const pu=(D.expos||[]).filter(e=>(/공용/.test(e.exposPubuseGbCdNm||'')||String(e.exposPubuseGbCd)==='2')&&bldHoSame(e.hoNm,z.h)&&(!adDong||!e.dongNm||bldDongNo(e.dongNm)===adDong)).reduce((a2,e)=>a2+(bldNum(e.area)||0),0);
          const fn=bldNum(e0.flrNo);const flr=(/지하/.test(e0.flrGbCdNm||'')?'지하 ':'')+(fn!=null?fn+'층':'');return {h:z.h,ev,pu,flr};});
        const puT=units.reduce((a2,u)=>a2+u.pu,0);const deal=P.deal||'거래';
        const ex=['■ '+hos.join('·')+'호 '+hos.length+'개 호실 일괄 '+deal+' (호실별 분리 '+deal+' [가능/불가])','','■ 호실별 면적 (집합건축물대장 기준)'].concat(units.map(u=>'· '+u.h+'호'+(u.flr?'('+u.flr+')':'')+': 전용 '+r3(u.ev)+'㎡'+(u.pu?' / 공용 '+r3(u.pu)+'㎡ / 계약 '+r3(u.ev+u.pu)+'㎡':''))).concat(['· 합계: 전용 '+r3(sum)+'㎡'+(puT?' / 계약 '+r3(sum+puT)+'㎡':'')]).join('\n');bundleDone=true;
        const hasA=each.every(e=>has(e.v));const hasB=/일괄|통\s*(?:매매|임대|분양)|함께\s*(?:매매|임대)|[2-6]\s*개\s*호실|호실\s*(?:모두|전체)/.test(String(P.text||''));
        if(!hasA)out.push({id:'R8m',bk:BK,av:hos.join('·'),lv:'w',cat:'대장 대조',t:'여러 호실을 묶은 광고 — 호실별 면적을 상세설명에 쓰세요',d:'대장 '+each.map(e=>e.h+'호 '+e.v+'㎡').join(' + ')+' = '+sum+'㎡ / 광고 전용 '+av+'㎡',b:'명시사항 고시 제6조2호 (중개대상물의 전용면적 — 호실마다 대장이 따로 있음) · 부당광고 고시 제7조 (면적·가격 등을 사실대로 알기 어렵게 생략)',fix:'합계만 있으면 손님이 호실별 면적을 알 수 없습니다. 아래 문구를 상세설명에 넣고 [가능/불가]는 사실대로 고르세요. 매물특징(한 줄 소개)에도 "'+hos.join('·')+'호 '+hos.length+'개 호실 일괄 '+deal+'"를 넣으세요.',ex});
        else if(!hasB)out.push({id:'R8m',bk:BK,av:hos.join('·')+'|일괄',lv:'w',cat:'대장 대조',t:'여러 호실을 묶은 광고 — "일괄 '+deal+'"라고 밝혀 두세요',d:'대장 '+hos.join('·')+'호',b:'부당광고 고시 제7조 (거래조건을 사실대로 알기 어렵게 표시)',fix:'가격이 한 호실 값으로 읽히지 않게 매물특징과 상세설명 첫 줄에 "'+hos.join('·')+'호 '+hos.length+'개 호실 일괄 '+deal+'"라고 쓰고, 호실별로 따로도 거래하는지 밝혀 두세요. 아래 문구를 상세설명에 그대로 넣고 [가능/불가]만 사실대로 고르세요.',ex});}
      if(!ok)out.push({id:'R8',bk:BK,av:String(av),lv:'w',cat:'대장 대조',t:'전용면적이 건축물대장 '+hos.join('·')+'호 전유면적 합계('+sum+'㎡)와 다릅니다',d:'광고 '+av+'㎡ / 대장 '+each.map(e=>e.h+'호 '+e.v+'㎡').join(' + ')+' = '+sum+'㎡',b:'명시사항 고시 제6조2호 (집합건축물대장의 전유부분 면적) · 부당광고 고시 제6조',fine:300,fix:bldFld('전용면적',av+'㎡',bldR2(sum)+'㎡')+bldDescNote(bldDescFix(TX,av,sum),av),ex:bldDescFix(TX,av,sum)||undefined});
    }
    else if(hu.length){let hv=[...new Set(hu.map(e=>bldNum(e.area)).filter(v=>v))];const hs0=bldHoSum(hu);const multi=hs0.n>=2&&huFl.size===1;if(multi)hv=hv.concat([hs0.sum]); /* 한 호실 전유부 여러 줄이면 합계도 후보 */
      const okPart=part&&hv.some(v=>av<v-0.1);const ok=okPart||hv.some(v=>Math.abs(v-av)<=0.1);const sumHit=multi&&Math.abs(hs0.sum-av)<=0.1;
      rows.push({k:'전용면적('+hoAd+'호)',ad:av+'㎡',reg:(multi?[...new Set(hu.map(e=>bldNum(e.area)).filter(v=>v))].join(' + ')+' = '+hs0.sum+'㎡ (전유부 '+hoAd+'호 '+hs0.n+'줄 합계)':hv.map(v=>v+'㎡').join(', ')+' (전유부 '+hoAd+'호)')+(okPart?' — "일부" 임대':''),j:okPart?'참고':ok?'같음':'다름',id:'R8',bk:BK+'#'+hoAd,av:String(av)});
      /* 공급·계약면적: 전유 + 공용(그 호실 몫). 대장 공용에는 지하주차장 등 기타공용까지 들어 있어 "주차장 뺀 공용"과 "공용 전체" 둘 다와 비교 (제프로 비교 12.15) */
      {const sv=P.areas&&P.areas.supply&&P.areas.supply.val;const pub=(D.expos||[]).filter(e=>(/공용/.test(e.exposPubuseGbCdNm||'')||String(e.exposPubuseGbCd)==='2')&&huNm.has(String(e.hoNm||'').replace(/\s/g,''))&&(!adDong||!e.dongNm||bldDongNo(e.dongNm)===adDong));
        if(sv!=null&&pub.length&&!part){const ex0=sumHit?hs0.sum:hv.reduce((b,v)=>Math.abs(v-av)<Math.abs(b-av)?v:b,hv[0]);const all=pub.reduce((a,e)=>a+(bldNum(e.area)||0),0);const noPk=pub.filter(e=>!/주차|기계실|전기실|발전기/.test([e.mainPurpsCdNm,e.etcPurps].join(' '))).reduce((a,e)=>a+(bldNum(e.area)||0),0);
          const cs=[...new Set([ex0+noPk,ex0+all].map(v=>Math.round(v*100)/100))];const sok=cs.some(v=>Math.abs(v-sv)<=Math.max(0.5,v*0.01));
          rows.push({k:'공급·계약면적('+hoAd+'호)',ad:sv+'㎡',reg:cs.map(v=>v+'㎡').join(' / ')+' (전유 '+ex0+' + 공용'+(cs.length>1?', 주차장 등 제외 / 포함':'')+')',j:sok?'같음':'다름'});
          if(!sok){const so=bldSupOut(P,TX,sv,ex0,noPk,all,huNm.size===1&&/호|층/.test(String(hu[0].hoNm||''))?String(hu[0].hoNm||'').trim():hoAd+'호');so.fix+=CHK;out.push(Object.assign({id:'R8s',bk:BK,av:String(sv),lv:'w',cat:'대장 대조',t:bldSupLab(P)+'이 건축물대장 전유+공용 면적과 다릅니다',b:'부당광고 고시 제6조 (면적을 사실과 다르게 표시) · 명시사항 고시 제6조2호 (전용면적이 기본, 공급·계약면적은 함께 쓸 때 정확하게)'},so));}}}
      const TU1=!ok?bldTextUnits((x&&x.text)||P.text):null,tc1=bldTuCheck(TU1,av,hu,D,null);
      if(tc1&&tc1.ok)rows.push(bldTuRow(TU1,tc1,av));
      if(!ok&&!(tc1&&tc1.ok)){const B8={id:'R8',lv:'w',cat:'대장 대조',b:'명시사항 고시 제6조2호 (집합건축물대장의 전유부분 면적) · 부당광고 고시 제6조',fine:300,bk:BK+'#'+hoAd,av:String(av)};
        if(TU1){const z=bldTuOut(TU1,tc1,av,hv);z.fix+=CHK;out.push(Object.assign(B8,z));}
        else{const one=hv.length===1?hv[0]:null,dx=bldDescFix(TX,av,one);out.push(Object.assign(B8,{t:'전용면적이 건축물대장 '+hoAd+'호 전유면적('+hv.join(', ')+'㎡)과 다릅니다',d:'광고 '+av+'㎡ / 대장 '+hoAd+'호 '+hv.join(', ')+'㎡',ex:dx||undefined,
          fix:bldFld('전용면적',av+'㎡',one!=null?bldR2(one)+'㎡':'대장 전유면적('+hv.join(' / ')+'㎡)')+bldDescNote(dx,av)+' 호수가 맞는지도 확인하세요.'+CHK}));}}}
    else{
    const onFl=fl!=null?ex.filter(e=>bldFlrOn(e,fl,false)):ex;const pool=onFl.length?onFl:ex;
    let vals=[...new Set(pool.map(e=>bldNum(e.area)).filter(v=>v))];{const g={};for(const e of pool){const k=bldHoKey(e.hoNm);if(k)(g[k]=g[k]||[]).push(e);}for(const k in g){const z=bldHoSum(g[k]);if(z.n>=2)vals.push(z.sum);}}vals=[...new Set(vals)].sort((a,b)=>a-b); /* 호실별 전유 합계도 후보 */
    if(vals.length){const okPart=part&&vals.some(v=>av<v-0.1);const ok=okPart||vals.some(v=>Math.abs(v-av)<=0.05);const TU=!ok?bldTextUnits((x&&x.text)||P.text):null,tc=bldTuCheck(TU,av,pool,D,onFl.length?fl:null);
      rows.push({k:'전용면적(전유부)',ad:av+'㎡',reg:(onFl.length&&fl!=null?fl+'층: ':'')+vals.slice(0,8).map(v=>v+'㎡').join(', ')+(vals.length>8?' 외':'')+(okPart?' — "일부" 임대':''),j:okPart||(tc&&tc.ok)?'참고':ok?'같음':'다름',id:'R8',bk:BK+'#f'+(fl==null?'':fl),av:String(av)});
      if(tc&&tc.ok)rows.push(bldTuRow(TU,tc,av));
      const hosX=!part&&hos.length>=2&&!TU?hos:null;
      if(!ok&&hosX){const units={};for(const z of hps)if(z.ex.length){const e0=z.ex[0];const fn=bldNum(e0.flrNo);units[z.h]={ev:Math.max(...z.ex.map(e=>bldNum(e.area)||0)),flr:(/지하/.test(e0.flrGbCdNm||'')?'지하 ':'')+(fn!=null?fn+'층':'')};}
        const known=hosX.filter(h=>units[h]);
        out.push({id:'R8m',bk:BK,av:hosX.join('·'),lv:'w',cat:'대장 대조',t:'여러 호실을 묶은 광고 — 호실별 면적을 상세설명에 쓰세요',d:'광고 전용 '+av+'㎡ / '+hosX.join('·')+'호 중 '+(known.length?known.map(h=>h+'호 '+bldR3(units[h].ev)+'㎡').join(', ')+'만 ':'')+'이 대장('+(D.addr||'')+')에서 찾음'+(known.length<hosX.length?' — 나머지는 다른 지번·다른 대장일 수 있음':''),b:'명시사항 고시 제6조2호 (호실마다 대장이 따로 있음 — 전용면적은 호실별 합계) · 부당광고 고시 제7조',fix:'아래 서식을 상세설명에 넣고 ○○에 호실별 대장 면적, [가능/불가]는 사실대로. 전용면적 칸은 호실별 전유면적 합계.',ex:bldBundleEx(hosX,units,P.deal)});}
      else if(!ok&&!(tc&&tc.ok)){const B8={id:'R8',lv:'w',cat:'대장 대조',b:'명시사항 고시 제6조2호 (집합건축물대장의 전유부분 면적)',fine:300,bk:BK+'#f'+(fl==null?'':fl),av:String(av)};
        if(TU){const z=bldTuOut(TU,tc,av,vals);z.fix+=CHK;out.push(Object.assign(B8,z));}
        else{const one=vals.length===1?vals[0]:null,dx=bldDescFix(TX,av,one);out.push(Object.assign(B8,{t:'광고한 전용면적과 같은 호실이 대장 데이터에 없습니다'+(onFl.length&&fl!=null?' ('+fl+'층)':''),d:'광고 '+av+'㎡ / 대장 전유면적 '+vals.slice(0,8).join(', ')+'㎡',ex:dx||undefined,
          fix:bldFld('전용면적',av+'㎡',one!=null?bldR2(one)+'㎡':'그 호실의 대장 전유면적')+bldDescNote(dx,av)+CHK}));}}}
    }
  }
  // 해당 층 용도(일반건축물 일부 임대: 상가주택·다가구 등)
  if(D.flr&&P.floor&&P.floor.cur){const cur=P.floor.cur;const under=/^지하/.test(cur);const n=+String(cur).replace(/\D/g,'');
    let fr=D.flr.filter(r=>bldFlrOn(r,n,under));if(adDong)fr=fr.filter(r=>!r.dongNm||bldDongNo(r.dongNm)===adDong);
    if(fr.length){const frU=fr.filter(r=>!/연면적\s*제외/.test([r.mainPurpsCdNm,r.etcPurps].join(' ')));const fu=[...new Set((frU.length?frU:fr).map(r=>[...new Set([r.mainPurpsCdNm,r.etcPurps].map(v=>String(v||'').trim()).filter(Boolean))].join(' · ')))];let ok=bldUseOk(bldUseCls(uv),bldUseCls(fu.join(' ')));const kn=ok?bldKnCmp(uv,fu):null;if(kn&&kn.ex)ok=false;
      const fk=fu.map(bldKindOf),kinds=[...new Set(fu.map(bldKindTxt).filter(Boolean))];
      rows.push({k:cur+'층 용도',ad:uv||'—',reg:fk.join(' / ')+(kn&&!kn.ex?' (광고 제'+kn.ak+'종)':''),j:ok==null?'참고':ok?'같음':'다름'});
      if(kn&&!kn.ex)out.push(bldKnTip('R5k',uv,'대장 '+cur+'층 용도',fu,kn));
      /* 일반건축물 일부 임대: 광고 전용면적이 그 층 바닥면적 합계보다 크면 있을 수 없는 값(제프로 "전용면적(층초과)" 비교 12.15) */
      {const av=P.areas&&P.areas.excl&&P.areas.excl.val;const fa=Math.round(fr.reduce((s2,r)=>s2+(bldNum(r.area)||0),0)*100)/100;
        if(av!=null&&fa>0){const over=av>fa*1.02+0.5;rows.push({k:cur+'층 바닥면적',ad:av+'㎡',reg:fa+'㎡ (층별개요 합계)',j:over?'다름':'참고'});
          if(over)out.push({id:'R7f',bk:BK,av:String(av),lv:'w',cat:'대장 대조',t:'광고 전용면적('+av+'㎡)이 대장의 '+cur+'층 바닥면적 합계('+fa+'㎡)보다 큽니다',d:'광고 '+av+'㎡ / 대장 '+cur+'층 '+fa+'㎡',b:'명시사항 고시 제6조2호 (건축물대장상 면적) · 부당광고 고시 제6조 (면적을 사실과 다르게 표시)',fine:300,fix:'전용면적 칸: 그 층에서 실제로 임대하는 부분의 면적으로('+fa+'㎡ 이하). 여러 층을 함께 내놓았으면 해당 층을 모두 적으세요.'+CHK});}}
      if(ok===false)out.push({id:'R5',bk:BK,av:String(uv||''),lv:'w',cat:'대장 대조',t:'광고한 층('+cur+'층)의 대장 용도는 "'+fu.join(', ')+'"'+(kinds.length===1?'('+kinds[0]+')':'')+'입니다'+(kn&&kn.ex?' — 광고 제'+kn.ak+'종':''),d:'광고 용도 '+uv+' / 대장 '+cur+'층 '+fk.join(', ')+(kinds.length?' (건축법 시행령 별표1 '+kinds.map(k=>/제1종/.test(k)?'제3호 제1종 근린생활시설':'제4호 제2종 근린생활시설').join('·')+')':''),mark:uv,b:B4+' · 층별개요'+(kinds.length?' · 건축법 시행령 별표1(용도별 건축물의 종류)':''),fine:300,fix:bldFld('건축물 용도',uv||'—',kn&&kn.ex?'제'+kn.rk+'종 근린생활시설':kinds.length===1?kinds[0]:fu.length===1?fu[0].split(' · ')[0]:'대장 '+cur+'층 용도('+fu.map(z=>z.split(' · ')[0]).join(' / ')+')')+' '+'근린생활시설을 주거용으로 쓰는 경우 위반건축물·용도변경 여부를 먼저 확인하세요.'});}}
  // 세대·가구·호수(참고)
  {const s=mains.map(t=>[bldNum(t.hhldCnt)?t.hhldCnt+'세대':'',bldNum(t.fmlyCnt)?t.fmlyCnt+'가구':'',bldNum(t.hoCnt)?t.hoCnt+'호':''].filter(Boolean).join(' ')).filter(Boolean);if(s.length)rows.push({k:'세대·가구·호수',ad:'',reg:[...new Set(s)].join(' / '),j:'참고'});}
  // 위반 표시(서비스에 항목이 생기면 잡히도록)
  for(const t of mains)for(const k in t)if(/viol|vio[A-Z]|위반/i.test(k)&&/^(Y|1|위반)/.test(String(t[k]||''))){if(!bldAdViol(uv,x&&x.text))out.push({id:'R9',lv:'w',cat:'대장 대조',t:'건축물대장에 위반건축물로 표시돼 있습니다',d:k+'='+t[k],b:'명시사항 고시 제6조4호 (대장에 위반사항이 있으면 "위반건축물" 표시)',fine:50,fix:'광고 용도에 "위반건축물"이라고 표시하세요. 대장 변동사항에 "위반건축물 표시 삭제(시정완료)"가 있으면 아래 단추를 누르세요.',bk:BK,av:'Y'});break;}
  /* 브이월드 GIS건물통합정보의 위반건축물여부(violt_bild) — 대장과 연결된 건물만, 광고한 동을 알면 그 동만 */
  if(D.vw&&!D.vw.off){const V=D.vw;const adV=bldAdViol(uv,x&&x.text);
    if(V.err)rows.push({k:'위반건축물(브이월드)',ad:'',reg:'조회 못 함 — '+vwErrText(V.err),j:'참고'});
    else{let fs=V.rows.filter(r=>r.bid||r.viol);if(adDong){const m=fs.filter(r=>r.dong&&bldDongNo(r.dong)===adDong);if(m.length)fs=m;}
      const yes=fs.filter(r=>/^(Y|1)$/.test(r.viol)),no=fs.filter(r=>/^(N|0)$/.test(r.viol));const nm=r=>[r.nm,r.dong].filter(Boolean).join(' ')||'건물';
      const upd=[...new Set(fs.map(r=>r.upd).filter(Boolean))].sort().pop()||'';
      rows.push({k:'위반건축물(브이월드)',ad:adV?'위반건축물 표시':'표시 없음',reg:yes.length?'위반건축물'+(fs.length>1?' — '+yes.map(nm).join(', '):''):no.length?'해당 없음':'자료 없음',j:yes.length?(adV?'같음':'다름'):'참고'});
      if(yes.length&&!adV&&!out.some(o=>o.id==='R9'))out.push({id:'R9',lv:'w',cat:'대장 대조',t:'브이월드에 이 건물이 위반건축물로 나옵니다 — 건축물대장으로 확인하세요',d:'브이월드 GIS건물통합정보 위반건축물여부 Y'+(fs.length>1?' ('+yes.map(nm).join(', ')+')':'')+(upd?' · 자료 갱신 '+upd:''),mark:uv,b:'명시사항 고시 제6조4호 (대장에 위반사항이 있으면 "위반건축물" 표시) · 국토부 문답(용도 표시)',fine:50,fix:'표시 의무는 건축물대장 기준입니다. 브이월드 값은 위반이 해제된 뒤에도 Y로 남아 있는 경우가 있습니다(예: 대장에서 2025.4 시정완료로 삭제됐는데 2026.12 자료에 Y). 건축물대장(세움터·정부24) 위반사항란과 변동사항을 확인하고, 위반이 남아 있으면 광고의 건축물 용도에 "위반건축물"이라고 표시하세요(예: 위반건축물(제2종근린생활시설)). 집합건물은 거래하는 호실에 위반이 없으면 표시하지 않을 수 있습니다(법제처 14-0210). 변동사항에 "위반건축물 표시 삭제"(시정완료)가 있고 그 뒤 새로 등재된 것이 없으면 해제된 것이니 표시하지 않아도 됩니다 — [위반건축물 표시 삭제(시정완료)]를 누르면 이 PC에서 이 건물의 다른 매물도 더 묻지 않습니다. 브이월드·건축물대장 공공데이터에는 위반 내역(시정완료 등)이 없어 자동으로는 알 수 없습니다.',bk:BK,av:'Y',okTip:'세움터·정부24 건축물대장 변동사항에 "위반건축물 표시 삭제(시정완료)"가 있고 그 뒤 새 위반이 없으면 누르세요. 이 PC에서 이 건물의 다른 매물도 더 묻지 않습니다. 언제든 되돌릴 수 있습니다.'});}}
  /* 건물에 주택 용도가 있음(상가주택·다세대 1층 근생 등) → 광고의 '주택·거주' 같은 약한 표현은 건물 설명일 수 있음(C6 약한 지적 뺌) */
  /* 호수를 몰라 같은 층·같은 전용면적 호실이 여러 개면, 그 호실들 모두가 광고와 다를 때만 알림(하나라도 같으면 그 호실일 수 있어 잡지 않음) (2.6.123) */
  if(hoCands.length&&!out.some(o=>o.id==='R3'||o.id==='R8s')){const uv0=P.f&&P.f.use?String(P.f.use.v||''):'';const nm=hoCands.join('·');
    const unitRows=h=>(D.expos||[]).filter(e=>String(e.hoNm||'').replace(/\s/g,'')===h&&(!adDong||!e.dongNm||bldDongNo(e.dongNm)===adDong));
    if(uv0){const us=hoCands.map(h=>[...new Set(unitRows(h).filter(e=>/전유/.test(e.exposPubuseGbCdNm||'')||String(e.exposPubuseGbCd)==='1').map(e=>[e.mainPurpsCdNm,e.etcPurps].filter(Boolean).join(' · ')))].join(' / '));
      /* 후보 호실 모두에 다른 종(제1종↔제2종)이라고 적혀 있을 때도 다름 — 2.6.152에서 1·2종을 같은 근생으로 보면서 빠졌던 것(2.6.159) */
      if(us.every(u=>u&&(bldUseOk(bldUseCls(uv0),bldUseCls(u))===false||(bldKnCmp(uv0,u)||{}).ex))){rows.push({k:'건축물 용도(호실 '+hoCands.length+'곳)',ad:uv0,reg:hoCands.map((h,i)=>h+' '+us[i]).join(' / '),j:'다름'});
        out.push({id:'R3',lv:'w',cat:'대장 대조',t:'건축물 용도가 같은 층·같은 전용면적 호실('+nm+') 모두와 다릅니다 — 대장으로 확인하세요',d:'광고 '+uv0+' / 대장 '+hoCands.map((h,i)=>h+' '+us[i]).join(' / '),mark:uv0,b:B4+' — 광고에 호수가 없어 같은 층·같은 면적 호실과 비교',fine:300,fix:bldFld('건축물 용도',uv0,new Set(us).size===1?(u0=>bldKindTxt(u0)||u0)(String(us[0]).split(' · ')[0]):'그 호실의 대장 용도')+CHK,bk:BK,av:uv0});}}
    const sv=P.areas&&P.areas.supply&&P.areas.supply.val;
    if(sv!=null&&!/일부/.test(String((x&&x.fields&&x.fields['소재지'])||'')+' '+String((x&&x.title)||''))){const cs=hoCands.map(h=>{const R=unitRows(h);const ex0=Math.max(0,...R.filter(e=>/전유/.test(e.exposPubuseGbCdNm||'')||String(e.exposPubuseGbCd)==='1').map(e=>bldNum(e.area)||0));const pub=R.filter(e=>/공용/.test(e.exposPubuseGbCdNm||'')||String(e.exposPubuseGbCd)==='2');if(!pub.length)return null;
        const all=pub.reduce((a2,e)=>a2+(bldNum(e.area)||0),0);const noPk=pub.filter(e=>!/주차|기계실|전기실|발전기/.test([e.mainPurpsCdNm,e.etcPurps].join(' '))).reduce((a2,e)=>a2+(bldNum(e.area)||0),0);const r=[...new Set([ex0+noPk,ex0+all].map(v=>Math.round(v*100)/100))];r.q=[ex0,noPk,all];return r;});
      if(cs.every(c=>c&&!c.some(v=>Math.abs(v-sv)<=Math.max(0.5,v*0.01)))){const vs=[...new Set(cs.flat())];rows.push({k:'공급·계약면적(호실 '+hoCands.length+'곳)',ad:sv+'㎡',reg:vs.join(' / ')+'㎡ (전유+공용)',j:'다름'});
        const lab=bldSupLab(P),qs=[...new Set(cs.map(c=>bldR2(c.q[0]+(lab==='공급면적'?c.q[1]:c.q[2]))))];const so=qs.length===1?bldSupOut(P,TX,sv,cs[0].q[0],cs[0].q[1],cs[0].q[2],nm):{d:'광고 '+lab+' '+sv+'㎡ / 대장 전용+공용 '+qs.join(' 또는 ')+'㎡',fix:bldFld(lab,sv+'㎡','그 호실의 대장 전용+공용('+qs.join(' / ')+'㎡ 중)')};so.fix+=CHK;
        out.push(Object.assign({id:'R8s',lv:'w',cat:'대장 대조',t:lab+'이 같은 층·같은 전용면적 호실('+nm+')의 전유+공용 면적과 다릅니다',b:'부당광고 고시 제6조 (면적을 사실과 다르게 표시) · 명시사항 고시 제6조2호 (전용면적이 기본, 공급·계약면적은 함께 쓸 때 정확히)',bk:BK,av:String(sv)},so));}}}
  const resBld=D.title.concat(D.flr||[]).some(t=>{const c=bldUseCls([t.mainPurpsCdNm,t.etcPurps].join(' '));return c.has('공동')||c.has('단독');});
  return {rows,out,amb,count:mains.length,resBld,bk:BK};
}

/* 검수 결과(r)에 대장 대조 지적을 합침 */
function bldPost(r,J){if(!J||!J.ok&&!J.out)return r;const dropC6=!!J.resBld&&r.out.some(o=>o.id==='C6'&&o.weak);if(!dropC6&&(!J.out||!J.out.length))return r;const O={v:0,w:1,r:2};
  /* 대장상 건물에 주택 용도가 있으면(상가주택·다세대 1층 근생 등) "주택·빌라" 같은 약한 표현은 건물 설명일 수 있어 C6을 뺌 */
  let base=r.out.filter(o=>!/^(R\d|KP\d)$/.test(o.id)&&!(dropC6&&o.id==='C6'&&o.weak));let add=J.out||[];
  /* K-apt상 세대 사용료를 관리비로 받는데 광고에 포함 비목이 아예 없음 → 관리비 지적(B11g·B11c)을 위반으로 올리고 KP1은 뺌(명시사항 고시 제6조11호 나목) */
  if(J.kaptUp&&base.some(o=>o.id==='B11g'||o.id==='B11c')){const U=J.kaptUp;base=base.map(o=>(o.id==='B11g'||o.id==='B11c')?Object.assign({},o,{lv:'v',fine:50,t:'관리비에 포함된 비목이 없습니다 — K-apt상 이 단지는 '+U.list.join('·')+'를 관리비로 함께 부과합니다',d:String(o.d||'')+' / K-apt('+U.name+', '+U.ym+'): '+U.list.join('·')+' 관리비로 부과',b:String(o.b||'')+' · K-apt 개별사용료(전용 사용료를 관리비로 부과)',kl:U.kl||'',fix:'"관리비 월평균 ○○만원(최근 3개월 평균, 관리규약에 따라 부과) — '+U.list.join('·')+' 포함"처럼 포함 비목을 적으세요.'+(typeof kaptHow==='function'?' 확인: '+kaptHow(U.name,U.ym,U.list):'')}):o);add=add.filter(o=>!o.up);}
  const out=base.concat(add).sort((a,b)=>O[a.lv]-O[b.lv]);
  const cnt={v:out.filter(o=>o.lv==='v').length,w:out.filter(o=>o.lv==='w').length,r:out.filter(o=>o.lv==='r').length};
  return Object.assign({},r,{out,cnt,maxV:Math.max(0,...out.filter(o=>o.lv==='v'&&o.fine).map(o=>o.fine)),maxW:Math.max(0,...out.filter(o=>o.lv!=='r'&&o.fine).map(o=>o.fine))});}

/* 한 매물: 조회 + 대조. 실패해도 검수는 계속(오류는 J.err로) */
async function bldFor(x,P,opts){
  try{const vk=(opts&&opts.vwKey!=null)?opts.vwKey:vwKeyGet();
    const D=await bldFetch(x,P,Object.assign({},opts,{vwKey:vk}));if(D.off)return {off:true};if(D.err)return {err:D.err,addr:D.addr,vw:D.vw||'',why:D.why||''};
    if(typeof keyMark==='function'&&opts&&opts.key)keyMark('bld',BLD_RAW_LAST&&bldKeyNorm(BLD_RAW_LAST)===opts.key?BLD_RAW_LAST:opts.key); /* 인코딩 키를 넣었으면 그 모양 그대로 기록해야 설정 화면과 맞음 */ /* 설정 화면에서 "작동 확인됨"으로 접기 */
    if(vk&&D.pnu&&D.title&&D.title.length){D.vw=await vwFetch(D.pnu,vk).catch(()=>({err:'NET'}));}
    await bldLotFetch(x,P,D,opts).catch(()=>{});
    const J=bldJudge(P,D,x);J.vw=D.vw?(D.vw.err?'err':D.vw.off?'off':'ok'):(vk?'':'off');J.vwErr=D.vw&&D.vw.err||'';J.addr=D.addr;J.alt=!!D.alt;J.cached=!!D.cached;J.at=D.at||0;J.ok=true;
    if(D.alt==='map'&&J.out)for(const o of J.out)if(o.lv==='v'){o.lv='w';o.t=o.t+' (지도 위치로 찾은 대장)';}
    if(D.dongPick&&J.rows){const k=D.dongPick;const fr=(String(k.from||'').match(/(?:산\s*)?\d{1,4}(?:-\d{1,4})?\s*$/)||[''])[0].trim();
      J.rows.unshift({k:'조회 지번',ad:fr,reg:k.to+' — '+(k.how==='dong'?'광고 지번'+(fr?' '+fr:'')+'의 대장에는 '+k.dong+'동이 없어 같은 단지 '+k.dong+'동 대장('+k.jb+')으로 대조':'광고 지번'+(fr?' '+fr:'')+'은 단지 대표지번 — 대장에 동 이름이 없어, 같은 이름 건물 중 광고 사용승인일·총 층수가 맞는 '+k.jb+' 대장으로 대조('+k.dong+'동이 '+k.jb+'이 아니면 알려 주세요)'),j:'참고'});J.dongPick=k;}
    if(D.alt&&J.rows)J.rows.unshift({k:'조회 지번',ad:'',reg:D.addr+(D.alt==='map'?' (광고 화면에 지번이 없어 매물 지도 위치로 찾음 — 지도 핀이 옆 필지에 찍혔으면 다를 수 있음)':D.alt==='edit'?' (광고 화면에 지번이 없어 부동산뱅크 수정 화면의 지번으로 찾음)':' (광고 화면에 지번이 없어 부동산뱅크 관리자 목록의 매물상세 지번으로 찾음)'),j:'참고'});
    /* K-apt 개별사용료로 관리비 포함 비목 대조(kapt.js, 2.6.64) — 아파트·주상복합만 */
    if(typeof kaptFor==='function'&&opts&&opts.key){const K=await kaptFor(x,P,D,opts.key);if(K){J.kapt=K;const kj=kaptJudge(P,K);if(kj){J.rows=(J.rows||[]).concat(kj.rows);J.out=(J.out||[]).concat(kj.out);if(kj.up)J.kaptUp=kj.up;}}}
    return J;}
  catch(e){return {err:String(e&&e.message||e)};}
}
function bldErrText(e,why){if(!e)return '';
  /* 디테일랩이 내려준 키의 문제는 사무소가 고칠 수 없음 */
  if(BLD_FROM==='lic'&&/^API(20|30|31|32)/.test(e))return '건축물대장 조회 키에 문제가 생겼습니다. 이 사무소에서 할 일은 없습니다 — 검수기 제공자(디테일랩)에게 알려 주세요.';if(e==='NOJIBUN'){const W={NOCOORD:'이 광고 화면에서는 매물 지도 위치(좌표)를 읽지 못했습니다(지도 위치를 표시하지 않은 매물, 또는 아직 지도 위치를 읽지 못하는 플랫폼 화면 — 지금은 부동산뱅크 화면만 읽음).',NOVWKEY:'이 PC에 브이월드 인증키가 없어 지도 위치로 찾지 못했습니다(대표가 "사무소 설정"에 넣고 저장하면 모든 PC에 반영).',VWFAIL:'브이월드가 응답하지 않아 지도 위치로 찾지 못했습니다(잠시 뒤 다시 검수).',NODONG:'소재지의 동·리 이름을 읽지 못해 지도 위치로 찾지 못했습니다.'};
  return '광고 화면에 지번이 없어 대장을 찾지 못했습니다. '+(W[why]||'')+' 부동산뱅크 매물은 이 PC 크롬이 중개회원 관리자에 로그인돼 있으면 수정 화면의 지번으로도 찾습니다(확장 프로그램 2.6.1 이상).';}if(e==='MAPDIFF')return '광고 화면에 지번이 없고, 매물 지도 위치가 광고 소재지와 다른 동을 가리켜 대장을 찾지 않았습니다. 지도 위치(핀)를 확인하세요.';if(e==='NOREG')return '주소의 법정동 코드를 찾지 못했습니다. 행정안전부 법정동코드 서비스도 활용신청했는지 확인하세요.';if(e==='AMBREG')return '같은 이름의 법정동이 여러 곳이라 특정하지 못했습니다.';if(e==='NET')return '공공데이터포털에 연결하지 못했습니다. 인터넷 연결을 확인하고 잠시 뒤 다시 눌러 주세요.';if(e==='BUSY'||e==='FORMAT')return BLD_BUSY;const m=String(e).match(/^API(\d+)/);if(m)return BLD_ERR[m[1]]||('공공데이터포털 오류 '+m[1]);return String(e);}

if(typeof module!=="undefined")module.exports={bldAdViol,bldTextUnits,bldHosOf,bldHosText,bldGetJson,bldParkInfo,bldPark,bldHoOf,bldHoSame,bldKeyNorm,bldKeyGet,bldKeyFrom,bldAddr,bldRegionFromUrl,bldItems,bldUseCls,bldUseOk,bldJudge,bldPost,bldFor,bldFetch,bldRegion,bldErrText,bldMains,bldAdDong,vwPnu,vwFetch,vwKeyGet,vwErrText,vwRow,VW_MEM};
