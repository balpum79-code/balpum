/* ===== 검수 엔진 (DOM 없음) ===== */
const RULES_DATE='2026.12.11'; /* 검수 기준일: 법령·고시·가이드 반영 기준 */
const LVN={v:'위반',i:'중요',w:'위반 소지',r:'권고'};
const LVO={v:0,w:1,r:2};
const BASIS={
  mark:'공인중개사법 제18조의2①② · 명시사항 고시(2025.1.1)',
  fine50:50,
};
function esc(s){return String(s).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
function digits(s){return String(s||'').replace(/\D/g,'');}
/* 화면 글(innerText)에서 전화번호 두 개가 띄어쓰기 없이 붙어 오는 경우(네이버 중개사 칸 "032-123-4567010-1234-5678") → 사이를 띄움 */
function telSplit(t){return String(t||'').replace(/(0\d{1,2}-\d{3,4}-\d{4})(?=0\d{1,2}-\d{3,4}-\d{4}(?!\d))/g,'$1 ');}
function norm(t){return telSplit(String(t||'').replace(/\r/g,'').replace(/ /g,' ').replace(/[️​]/g,''));}
/* 중개사무소 등록번호: 앞 5자리는 등록관청(시·군·구) 코드라 시·도 코드(11 서울 … 50 제주, 51 강원·52 전북 특별자치도)로 시작.
   전화번호(0으로 시작)나 붙은 전화번호 조각("…4567010-1234-5678" → "67010-1234-5678")을 등록번호로 읽지 않게 숫자 경계와 시·도 코드를 함께 봄(2026.12.15 대표 제보) */
const REG_SRC='(?<![\\d-])(?:11|2[6-9]|3[0-6]|4[1-8]|5[0-2])\\d{3}-\\d{3,4}-\\d{4,5}(?![\\d-])';
const regFind=t=>String(t||'').match(new RegExp(REG_SRC,'g'))||[];
const regOk=v=>new RegExp('^'+REG_SRC+'$').test(String(v||'').replace(/\s/g,''));

const F={
  addr:['소재지','매물 소재지','매물소재지','매물위치','주소','위치'],
  deal:['거래유형','거래형태','거래종류','거래구분','거래'],
  price:['매매가','매물가격','매물가','매매가격','전세가','전세금','보증금/월세','보증금/차임','보증금','거래금액','희망가','가격','매매','전세','월세'],
  rentf:['월세','차임','월임대료','월 임대료'],
  fee:['관리비','월관리비','월 관리비'],
  use:['건축물대장상용도','대장상용도','건축물용도','건축물 용도','중개대상물 종류','중개대상물종류','용도','지목'],
  area:['전용면적','공급/전용면적','계약/전용면적','공급/전용','계약/전용','토지면적','면적'],
  land:['대지면적','대지 면적','토지면적','대지'],
  gross:['연면적','연 면적','건물연면적','건물 연면적'],
  supply:['공급면적','계약면적'],
  wfloor:['지하층/총층','지상/지하','지상층/지하층','지하/지상'],
  hkind:['주택구분','건물구분','상가구분','숙박업소구분'],
  kindv:['매물종류','매물 종류'],
  viol:['위반건축물','위반건축물여부','위반 건축물'],
  pbase:['최초분양가','분양가'],
  prem:['프리미엄'],
  popt:['옵션가','확장비'],
  dong:['해당동'],
  floor:['해당층/총층','해당층/전체층','층/총층','해당층','층수','층'],
  total:['총층수','총 층수','전체층'],
  rooms:['방/욕실수','방수/욕실수','방/욕실','방 수/욕실 수','방수/욕실 수','방수','방 수','구조','방'],
  bath:['욕실수','욕실 수','욕실','화장실수','화장실 수','화장실'],
  dir:['방향'],
  park:['총주차대수','주차대수','세대당 주차대수','주차가능여부','주차','주차여부'],
  appr:['사용승인일','사용검사일','준공인가일','사용승인','준공일','준공년월','준공연도'],
  move:['입주가능일','입주가능','입주일','입주'],
};

/* "보증금1000 월세70" · "보증금 500만원, 월 40만원" 같은 글 → [보증금, 월세] */
function bwOf(v){const m=String(v||'').replace(/,/g,'').match(/보증금\s*(\d+(?:\.\d+)?)\s*(?:만\s*원?)?\s*[,/·]?\s*(?:월세|월\s*차임|차임|월)\s*(\d+(?:\.\d+)?)/);return m?[+m[1],+m[2]]:null;}
/* 칸 찾기: 1차는 표 칸("이름<탭>값" — 부동산뱅크·당근 등록 칸), 2차는 글 속 "이름: 값".
   상세설명 안의 "✔️ 매물가격: 보증금1000 월세70" 같은 글이 등록 칸(보증금/월세 1,000/70)을 이기지 않게 */
function getField(lines,labels){
  for(const strict of [true,false])for(const lab of labels){
    const re=strict?new RegExp('^'+esc(lab)+'\\t+(.*)$'):new RegExp('^[^0-9A-Za-z가-힣]*'+esc(lab)+'(?:\\s*\\([^)]{0,12}\\))?(?:\\s*[:：]\\s*|\\t+\\s*|\\s+|$)(.*)$');
    for(let i=0;i<lines.length;i++){
      const m=lines[i].match(re);
      if(!m)continue;
      let v=(m[1]||'').trim(),li=i;
      if(/^[-–—]+$/.test(v)||/^[-–—]\s*\/\s*[-–—]$/.test(v))continue;
      if(!v){for(let j=i+1;j<Math.min(lines.length,i+3);j++){const s=lines[j].replace(/^[^0-9A-Za-z가-힣]+/,'').trim();if(s){v=s;li=j;break;}}}
      if(v)return {v,line:i,vline:li,label:lab};
    }
  }
  return null;
}

/* 금액: 만원 단위 */
/* 금액 속 한글 숫자: "1억1천일백만" → "1억1천1백만", "1억천만" → "1억1천만" (2.6.131) */
function hnum(s){const D={일:1,이:2,삼:3,사:4,오:5,육:6,칠:7,팔:8,구:9};return String(s||'').replace(/([일이삼사오육칠팔구])(?=\s*[천백십억만])/g,(m0,d)=>String(D[d])).replace(/(^|[억천백\s(:：])([천백십])(?=[\d천백십만원\s]|$)/g,'$11$2').replace(/(^|[억천백\s(:：])([천백십])(?=[\d천백십만원\s]|$)/g,'$11$2');}
function krw(s){
  if(!s)return null;
  s=hnum(String(s)).replace(/,/g,'').replace(/\s+/g,'');
  /* 만 단위 한글 섞인 수: "1천1백" = 1100, "2천3백5십" = 2350, "5000" = 5000 (2.6.130 — "1억1천1백만원"을 1억1천으로 읽던 것) */
  const part=r=>{if(!r)return 0;if(/^\d+(?:\.\d+)?$/.test(r))return parseFloat(r);let t=0;const re=/(\d+(?:\.\d+)?)(천|백|십)?/g;let q;while((q=re.exec(r))){if(!q[0])break;t+=parseFloat(q[1])*(q[2]==='천'?1000:q[2]==='백'?100:q[2]==='십'?10:1);}return t;};
  let m=s.match(/(\d+(?:\.\d+)?)억((?:\d+(?:\.\d+)?(?:천|백|십)?)*)(만)?/);
  if(m){let v=parseFloat(m[1])*10000;const r=m[2]||'';
    if(r){let n=part(r);if(/^\d+(?:\.\d+)?$/.test(r)&&!m[3]&&parseFloat(r)<10)n=parseFloat(r)*1000; /* "1억2" = 1억2천 */v+=n;}
    return Math.round(v);}
  m=s.match(/((?:\d+(?:\.\d+)?(?:천|백|십))+\d*)만/);if(m)return Math.round(part(m[1])); /* "1천1백만", "5천만" */
  m=s.match(/(\d+(?:\.\d+)?)(천만|천)/);if(m)return Math.round(parseFloat(m[1])*1000);
  m=s.match(/(\d+(?:\.\d+)?)만/);if(m)return Math.round(parseFloat(m[1]));
  m=s.match(/(\d{4,})/);if(m)return +m[1];
  return null;
}
function won(s){
  s=String(s||'').replace(/,/g,'');
  let m=s.match(/(\d+(?:\.\d+)?)\s*만\s*(?:(\d{1,4})\s*원|(\d)\s*천)?/);if(m)return Math.round(parseFloat(m[1])*10000)+(/\./.test(m[1])?0:m[2]?+m[2]:m[3]?+m[3]*1000:0); /* "31만 8,362원" = 318,362 */
  m=s.match(/(\d{3,})\s*원/);if(m)return +m[1];
  if(/없음|없다|무료|0원/.test(s))return 0;
  return null;
}
function man(n){if(n==null)return '-';if(n>=10000){const e=Math.floor(n/10000),r=n%10000;return e+'억'+(r?' '+r.toLocaleString()+'만':'')+'원';}return n.toLocaleString()+'만원';}
function parseDate(s){
  s=String(s||'');
  let m=s.match(/((?:19|20)\d{2})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/);if(m)return {y:+m[1],m:+m[2],d:+m[3],prec:'d'};
  m=s.match(/((?:19|20)\d{2})\s*[.\-\/년]\s*(\d{1,2})/);if(m)return {y:+m[1],m:+m[2],prec:'m'};
  m=s.match(/(?:19|20)\d{2}/);if(m)return {y:+m[0],prec:'y'};
  return null;
}
const DIRS={'북동':45,'북서':315,'남동':135,'남서':225,'동':90,'서':270,'남':180,'북':0};
function findDir(s){const m=String(s).match(/(정)?(북동|북서|남동|남서|동|서|남|북)\s*향/);return m?{name:m[2]+'향',ang:DIRS[m[2]],raw:m[0]}:null;}
function angDiff(a,b){const d=Math.abs(a-b)%360;return Math.min(d,360-d);}

function detectType(P){
  const u=(P.f.use?P.f.use.v:'');const head=P.text.slice(0,300);const hk=P.f.hkind?P.f.hkind.v:'';const kd=P.f.kindv?P.f.kindv.v:'';
  if(/토지|임야|전답|잡종지|^전$|^답$|^대$/.test(u)||/^토지/.test(kd))return 'land';
  if(/오피스텔/.test(u+' '+hk+' '+kd))return 'officetel';
  if(/다가구|다중/.test(hk))return 'multi';
  if(/^(단독|전원|한옥)/.test(hk))return 'house';
  if(/^(아파트|주상복합|재건축|재개발)/.test(kd))return 'apt'; /* 매물종류가 아파트면 건축물용도가 업무·판매시설(주상복합)이어도 아파트 — 저/중/고 층수를 상가처럼 "위반"으로 잡던 것(2.6.129, 다른 사무소 제보) */
  if(/다가구|다중주택/.test(u))return 'multi';
  if(/아파트|공동주택|다세대|연립|빌라|도시형/.test(u))return 'apt';
  if(/단독/.test(u))return 'house';
  if(/근린생활|근생|상가|사무실|사무소|업무시설|공장|창고|숙박|판매시설|의료시설|교육연구|위락|운동시설|문화|종교|노유자/.test(u))return 'biz';
  if(/다가구|다중주택/.test(head))return 'multi';
  if(/아파트|빌라|다세대|연립|도시형|원룸|투룸|쓰리룸/.test(head))return 'apt';
  if(/상가|사무실|점포|매장|공장|창고|빌딩|상가건물/.test(head+' '+kd))return 'biz';
  if(/단독주택/.test(head))return 'house';
  return 'apt';
}
const TYPEN={apt:'아파트·공동주택',officetel:'오피스텔(준주택)',multi:'다가구·다중주택',house:'단독주택',biz:'상가·사무실 등 비주택',land:'토지'};
const RES=t=>t==='apt'||t==='officetel'||t==='multi'||t==='house';

function parse(text,forceType,S){
  const OFF=(()=>{const ws=String((S&&S.addr)||'').split(/[,，]/).map(x=>x.trim()).filter(x=>x.length>=3);return ws.length?new RegExp(ws.map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')):null;})();
  const t=norm(text);
  const L=t.split('\n').map(s=>s.replace(/\s+$/,''));
  const P={text:t,lines:L,f:{}};
  for(const k of Object.keys(F)){const r=getField(L,F[k]);if(r)P.f[k]=r;}
  const f=P.f;
  /* 중개사 칸 안의 "소재지"(중개사무소 주소)를 매물 소재지로 읽지 않음 — 예전 네이버부동산 화면 "중개사 / ○○공인중개사사무소…톡톡문의길찾기 / 대표…등록번호 / 소재지 / 경기 부천시 …"(2026.12.15 대표 제보) */
  const OFFBLK=/(?:^|\n)[ \t]*(?:중개사|중개소|중개사무소|중개업소)(?:[ \t]|$)|톡톡\s*문의|길\s*찾기|(?:^|\n)[ \t]*대표[ \t]*[가-힣]{0,5}[ \t]*등록번호[ \t]*(?:\n|$)/m;
  const inOff=i=>OFFBLK.test(L.slice(Math.max(0,i-4),i).join('\n'));
  if(f.addr&&inOff(f.addr.line))delete f.addr;
  const AD=/(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|충청|전북|전남|전라|경북|경남|경상|제주)[가-힣]*\s+[가-힣]+(?:시|군|구)\s+[^\n]*(?:동|리|가|로|길)\s*\d/;
  if(!f.addr||!/(시|군|구)\s/.test(f.addr.v)){const al=L.findIndex((s,i)=>AD.test(s)&&!/중개사무소|사무소|상담문의/.test(s)&&!(OFF&&OFF.test(s))&&!inOff(i));if(al>=0){const prevOk=f.addr&&/\d/.test(f.addr.v)&&/(동|리)/.test(f.addr.v);if(!prevOk)f.addr={v:L[al].replace(/^[^가-힣]+/,'').trim(),line:al,vline:al,label:'주소'};}}
  P.type=forceType&&forceType!=='auto'?forceType:detectType(P);
  P.kindv=f.kindv?String(f.kindv.v||''):'';
  // 거래형태
  const dsrc=(f.deal?f.deal.v:'')+' '+(f.price?f.price.label:'');
  const dm=dsrc.match(/매매|전세|월세|단기임대|교환|임대/)||t.slice(0,400).match(/\[(매매|전세|월세)\]|(매매|전세|월세)/);
  P.deal=dm?(dm[1]||dm[2]||dm[0]):null;
  // 가격
  if(f.price){P.price=krw(f.price.v);const rm=f.price.v.replace(/,/g,'').match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);if(rm){P.dep=+rm[1];P.rent=+rm[2];P.price=P.dep;}
    else if(bwOf(f.price.v)){const bw=bwOf(f.price.v);P.dep=bw[0];P.rent=bw[1];P.price=P.dep;}
    else if(f.price.label==='보증금'&&f.rentf&&f.rentf.line!==f.price.line){const rv=krw(f.rentf.v);if(rv!=null){P.dep=P.price;P.rent=rv;}}}
  // 면적
  const areaOf=(fd,second)=>{if(!fd)return null;const v=fd.v;const ns=(v.replace(/,/g,'').match(/\d+(?:\.\d+)?/g)||[]).map(Number);if(!ns.length)return {val:null,unit:false,pyeong:/평/.test(v),raw:v};const two=second&&(/\//.test(fd.label)||/\//.test(v))&&ns.length>=2;return {val:two?ns[1]:ns[0],unit:/(㎡|m2|m²|제곱미터|평방미터)/i.test(v),pyeong:/평/.test(v)&&!/㎡|m2|m²/.test(v),raw:v};};
  const scanArea=(re,lab)=>{for(let i=0;i<L.length;i++){const m=L[i].match(re);if(m)return {v:m[1]+(m[2]||''),line:i,vline:i,label:lab};}return null;};
  if(!f.gross){const g=scanArea(/연\s*면적\s*[:：]?\s*(\d[\d,]*(?:\.\d+)?)\s*(㎡|m2|m²|평)?/i,'연면적');if(g)f.gross=g;}
  if(f.land&&/연\s*면적/.test(f.land.v))f.land=Object.assign({},f.land,{v:f.land.v.split(/[\/,]|연\s*면적/)[0]});
  if(!f.land){const g=scanArea(/대지\s*(?:면적)?\s*[:：]?\s*(\d[\d,]*(?:\.\d+)?)\s*(㎡|m2|m²|평)/i,'대지면적');if(g)f.land=g;}
  P.areas={excl:areaOf(f.area,true),land:areaOf(f.land),gross:areaOf(f.gross),supply:areaOf(f.supply)};
  P.redev=/재개발|재건축/.test(f.kindv?f.kindv.v:'');
  P.presale=/분양권|입주권/.test((f.kindv?f.kindv.v:'')+' '+t.slice(0,300));
  P.mixed=/상가주택|점포주택|주상복합(?!\s*아파트)/.test((f.kindv?f.kindv.v:'')+' '+(f.hkind?f.hkind.v:'')+' '+t.slice(0,200));
  const unitFloor=!!(f.floor&&/해당층/.test(f.floor.label));
  P.whole=!!f.wfloor||(!!(P.areas.gross&&P.areas.gross.val!=null)&&!unitFloor)||/건물\s*전체|통\s*(?:매매|건물|임대)|건물\s*통/.test(t.slice(0,500));
  /* 건물·호실의 일부("1층 일부", "101호 일부", "일부 임대") — 건물 전체로 보지 않음 */
  {const PRE=/(\d+\s*층|지하\s*\d*\s*층|\d+\s*호|[가-힣A-Za-z0-9]+동)\s*(?:의\s*)?일부|일부\s*(?:임대|사용|층|호|공간)|부분\s*임대/;
   /* 소재지·층·매물명에서만 찾음(본문의 중개사무소 주소 "104호 일부" 같은 것을 잘못 잡지 않게) */
   const src=[f.addr&&f.addr.v,f.floor&&f.floor.v,f.wfloor&&f.wfloor.v,f.title&&f.title.v].filter(Boolean).join(' \n ');
   const pm=src.match(PRE);P.partial=pm?pm[0].replace(/\s+/g,' ').trim():'';
   if(P.partial)P.whole=false;}
  P.area=P.whole&&P.areas.gross&&P.areas.gross.val!=null?Object.assign({basis:'gross'},P.areas.gross):(P.areas.excl?Object.assign({basis:'excl'},P.areas.excl):null);
  // 층
  P.floor={};
  if(f.wfloor){const v=f.wfloor.v.replace(/\s/g,'');const m=v.match(/^(-?\d*)\/(-?\d*)/);if(m){const a=m[1]===''?null:Math.abs(+m[1]),b=m[2]===''?null:Math.abs(+m[2]);if(/^지상/.test(f.wfloor.label)){P.floor.total=a;P.floor.under=b;}else{P.floor.under=a;P.floor.total=b;}}P.floor.wholeRaw=f.wfloor.v;}
  if(f.floor&&!(f.wfloor&&!/^\S*해당층\s*\/\s*총층/.test(f.floor.label))){const m=f.floor.v.match(/(반지하|지하\s*\d+|B\s*\d+|-\d+|\d+|저|중|고)\s*층?\s*(?:\([^()]{0,20}\)\s*)?\/\s*(?:총|전체|최고)?\s*(\d+)\s*층?/);if(m){P.floor.cur=m[1].replace(/\s/g,'');P.floor.total=+m[2];}else{const m2=f.floor.v.match(/(반지하|지하\s*\d+|B\s*\d+|-\d+|\d+|저|중|고)\s*층?/);if(m2)P.floor.cur=m2[1].replace(/\s/g,'');}}
  if(P.floor.cur&&/^-\d+$/.test(P.floor.cur))P.floor.cur='지하'+P.floor.cur.slice(1);
  if(P.floor.total==null&&!f.wfloor){const fm=t.match(/(반지하|지하\s*\d+|B\s*\d+|-\d+|\d+|저|중|고)\s*층\s*(?:\([^()]{0,20}\)\s*)?\/\s*(\d+)\s*층/);if(fm){P.floor.total=+fm[2];if(!P.floor.cur)P.floor.cur=fm[1].replace(/\s/g,'');}}
  /* 블로그·문자 글: 소재지 줄의 "102동 12층"도 해당 층으로 */
  if(!P.floor.cur&&!f.floor&&f.addr){const m=String(f.addr.v).match(/(?:^|\s)(지하\s*\d+|B\s*\d+|\d{1,3})\s*층(?![\d가-힣/])/);if(m)P.floor.cur=m[1].replace(/\s/g,'');}
  if(P.floor.total==null){const tv=f.total?f.total.v:'';const m=(tv||t).match(tv?/(\d+)/:/(?:총|전체)\s*(\d+)\s*층|(?<!지하\s*)(?<!\d)(\d+)\s*층\s*(?:짜리\s*)?(?:건물|단독\s*주택|주택|다가구|상가\s*주택|빌딩|규모)|지상\s*(\d+)\s*층\s*(?:[,/·]?\s*지하\s*\d+\s*층|건물|규모|단독|주택|빌딩|전체)/);if(m)P.floor.total=+(m[1]||m[2]||m[3]);}
  /* 건물 전체 광고의 "지상 2층" — 플랫폼에 총 층수 칸이 없어(당근 "건물 전체") 설명에 쓴 경우 */
  if(P.floor.total==null&&/건물\s*전체|전체\s*(?:매매|임대)|통\s*(?:매매|임대)|단독\s*주택\s*전부/.test(t)){const m=t.match(/지상\s*(\d+)\s*층/);if(m)P.floor.total=+m[1];}
  /* 지상층 없는 지하 건물(대장 지상 0층·지하 N층 — 지하층은 건축법 시행령 제119조①9호상 층수에 안 들어감): 해당층 지하 + 총층 0, 또는 글에 "지상층 없음" → 총 층수를 적은 것으로 봄(2.6.35) */
  if(!P.floor.total&&(P.floor.total===0||/지상\s*층\s*(?:이\s*)?없|지상\s*0\s*층/.test(t))&&/^(?:반?지하|B|-)/i.test(String(P.floor.cur||''))){P.floor.total=0;P.floor.noAbove=true;}
  // 방/욕실
  P.rooms={};
  if(f.rooms){const v=f.rooms.v;let mm=v.match(/방\s*(\d+)/);const bm=v.match(/(?:욕실|화장실|화)\s*(\d+)/);if(!mm&&bm&&/^\s*\d/.test(v)&&/^방/.test(f.rooms.label))mm=v.match(/^\s*(\d+)/);if(mm||bm){if(mm)P.rooms.r=+mm[1];if(bm)P.rooms.b=+bm[1];}else if(/\//.test(v)){const [a,b]=v.split('/');const na=(a.match(/\d+/)||[])[0],nb=(b.match(/\d+/)||[])[0];if(na!=null)P.rooms.r=+na;if(nb!=null)P.rooms.b=+nb;}else{const ns=(v.match(/\d+/g)||[]).map(Number);if(ns.length>=2){P.rooms.r=ns[0];P.rooms.b=ns[1];}else if(ns.length)P.rooms.r=ns[0];}}
  /* 칸이 없는 화면(부동산뱅크 상가건물 등): 상세설명의 "화장실 총 2개" 등도 화장실 수로 읽음(2.6.91) */
  /* 2.6.143: "화장실은 외부에1있습니다"·"화장실 내부 1개"처럼 조사·위치말이 끼거나 "개" 대신 "있습니다"로 끝나도 읽음("2개월"·"2층"은 아님) */
  /* 욕실·화장실 칸: 값이 숫자로 시작할 때만 개수로 봄 — 설명글 "화장실 리모델링 2개월 전"·"화장실 2층에 있음"이 칸으로 잡혀 2개로 읽히던 것(2.6.143) */
  if(P.rooms.b==null&&f.bath){const m=f.bath.v.match(/^\s*(?:총\s*|전체\s*)?(\d{1,2})(?!\s*(?:층|개월|월|년|\d))/);if(m)P.rooms.b=+m[1];else if(/^\s*공용/.test(f.bath.v))P.rooms.bShared=true;}
  if(P.rooms.b==null){const bm=t.match(/(?:화장실|욕실)\s*(?:수\s*)?(?:은|는|이|가)?\s*[:：]?\s*(?:\d{1,2}\s*층\s*)?(?:(?:내부|외부|실내|실외|안|밖|건물\s*안|건물\s*내|복도|공용|전용|남녀\s*(?:구분|분리)?|각\s*층)\s*(?:에는|에|도)?\s*)?(?:총\s*|전체\s*|건물\s*전체\s*)?(\d{1,2})\s*(?:개(?!월)|칸|곳|(?=있))/);if(bm)P.rooms.b=+bm[1];}
  if(/공용\s*(?:화장실|욕실)|(?:화장실|욕실)\s*(?:은|는)?\s*[:：]?\s*(?:\d{1,2}\s*층\s*)?공용/.test(t))P.rooms.bShared=true;
  // 방향
  if(f.dir){const dl=L[f.dir.line]+' '+f.dir.v;P.dir=findDir(f.dir.v);P.dirBasis=/(거실|안방|주실|출입구|현관)[^\n]{0,4}기준|기준\s*[:：]?\s*(거실|안방|주실|출입구|현관)/.test(dl);P.dirBasisBiz=/출입구|현관/.test(dl);}
  // 주차
  /* 부동산뱅크 "상세정보" 탭의 주차여부는 "2.0 대 (세대기준)"처럼 세대당 대수로 나옴 */
  if(f.park){const v=f.park.v;const per=v.match(/세대당\s*([\d.]+)\s*대/)||v.match(/([\d.]+)\s*대\s*\(?\s*세대\s*기준/);const tot=v.replace(per?per[0]:'\u0000','').match(/(\d+(?:\.\d+)?)\s*대/);P.park={raw:v,per:per?+per[1]:null,total:tot?Math.round(+tot[1]):null};}
  if(!P.park||(P.park.per==null&&P.park.total==null)){const per=t.match(/세대당\s*([\d.]+)\s*대/);const tot=t.match(/총\s*주차\s*(?:대수)?\s*[:：]?\s*(\d+)\s*대|주차\s*(?:대수)?\s*[:：]?\s*(?:건축물\s*대장\s*(?:상|기준)?\s*)?(?:총)?\s*(\d+)\s*대/);const tot2=!tot&&t.match(/(?:총괄\s*표제부|건축물\s*대장)[^\n]{0,25}?(?:주차\s*(?:대수)?\s*)?(\d+)\s*대(?!\s*(?:주택|건물|아파트))/);if(per||tot||tot2)P.park=Object.assign(P.park||{raw:''},{per:per?+per[1]:(P.park?P.park.per:null),total:tot?+(tot[1]||tot[2]):tot2?+tot2[1]:(P.park?P.park.total:null)});}
  // 사용승인
  if(f.appr){P.appr=parseDate(f.appr.v);P.apprLabel=f.appr.label;}
  // 입주
  if(f.move)P.move=f.move.v;
  // 관리비
  if(f.fee){P.fee={raw:f.fee.v,won:won(f.fee.v)};}
  const feeCtx=L.filter(s=>/관리비|관리규약|사용료|부과|포함\s*항목|비목|불가\s*사유/.test(s)).join(' / ');
  P.feeCtx=feeCtx;
  if(P.fee){const F=P.fee,c=feeCtx;
    F.flat=/정액/.test(c);
    F.nonflat=/관리규약|사용량|합산하여|세대수로\s*나누|계량기|실사용|별도\s*부과|기타\s*부과/.test(c);
    F.basis=(c.match(/지난\s*달|직전\s*월|최근\s*3\s*개월|최근\s*1\s*년|최근\s*\d+\s*개월|연\s*평균|1년\s*평균|3개월\s*평균/)||[])[0]||null;
    F.undisclosed=/미제시|미고지|내역\s*(?:미|안)\s*(?:제시|고지)|임대인에게\s*문의|세부\s*내역을?\s*(?:제시하지|알\s*수\s*없)/.test(c);
    F.estimated=/추정/.test(c);
    const IT=[['일반(공용)',/일반\s*\(?\s*공용\s*\)?\s*관리비|일반\s*관리비|공용\s*관리비|공용(?!\s*전기)|청소비|경비비|승강기/],['전기',/전기\s*(?:료|세|요금)?/],['수도',/수도\s*(?:료|세|요금)?/],['가스',/가스\s*(?:사용료|료|비|요금)?/],['난방',/난방\s*(?:비|료)?/],['인터넷',/인터넷\s*(?:사용료|요금|비)?/],['TV',/TV\s*(?:사용료|수신료)?|티비|tv/],['기타',/기타\s*관리비|기타(?!\s*참고)/]];
    // 포함/제외: 비목 뒤에 처음 나오는 말(포함/미포함·제외·별도·실비·사용량에 따라)로 판단
    const inc=new Set(),exc=new Set();
    const SEG=c.split(/\s\/\s|\n|\s·\s/);
    for(let si=0;si<SEG.length;si++){const seg=SEG[si];
      /* "포함: 전기, 수도"·"포함 비목 :"도 읽음(2.6.64) — "미포함:"은 제외로 */
      const pe=seg.match(/(?:제외|미포함|별도\s*부과)\s*(?:항목|비목)?\s*[:：]\s*(.*)$/);const ph=pe?null:seg.match(/(?<!미)포함\s*(?:항목|비목)?[^:：]{0,12}[:：]\s*(.*)$/);
      /* 네이버 관리비 팝업: "포함 항목(사용료) :" 다음 줄에 "공용, 전기, 수도, 기타"(2026.12.15 2667820022) */
      if(ph||pe){const body=String((ph||pe)[1]||'').trim()||String(SEG[si+1]||'');for(const [n,re] of IT)if(re.test(body))(ph?inc:exc).add(n);continue;}
      /* 팝업에서 "포함 항목" 줄 다음 줄에 비목만 오는 경우(쌍점 없음) */
      if(/^\s*(?<!미)포함\s*(?:항목|비목)\s*(?:\([^)]*\))?\s*$/.test(seg)){const body=String(SEG[si+1]||'');for(const [n,re] of IT)if(re.test(body))inc.add(n);si++;continue;}
      for(const [n,re] of IT){const g=new RegExp(re.source,'g');let m;while((m=g.exec(seg))){if(!m[0])break;const after=seg.slice(m.index+m[0].length);
        if(/^\s*[:：]?\s*(?:월\s*)?\d/.test(after)){inc.add(n);continue;}
        const k=after.match(/미포함|제외|별도|실비|사용량에\s*따라|사용량에\s*따른\s*부과|포함/);
        if(k){if(k[0]==='포함')inc.add(n);else exc.add(n);}}}
    }
    F.items=IT.map(x=>x[0]).filter(n=>inc.has(n));F.excluded=IT.map(x=>x[0]).filter(n=>exc.has(n)&&!inc.has(n));
    F.amounts={};
    for(const [n,re] of IT){const m=c.match(new RegExp('(?:'+re.source+')\\s*[:：]?\\s*(?:월\\s*)?(\\d[\\d,.]*)\\s*(만\\s*원|만|천\\s*원|원)'));if(m){let v=parseFloat(m[1].replace(/,/g,''));const u=m[2].replace(/\s/g,'');v=u.startsWith('만')?v*10000:u.startsWith('천')?v*1000:v;if(v>0&&v<(F.won||Infinity)*1.01)F.amounts[n]=Math.round(v);}}
  }
  // 전화번호
  P.phones=[];
  const pre=/(?<![\d-])(0\d{1,2})[-.\s)]?(\d{3,4})[-.\s]?(\d{4})(?![\d-])/g;let pm;
  while((pm=pre.exec(t))){const li=t.slice(0,pm.index).split('\n').length-1;P.phones.push({num:pm[1]+'-'+pm[2]+'-'+pm[3],d:pm[1]+pm[2]+pm[3],line:li,idx:pm.index});}
  return P;
}

/* 금지·주의 문구 사전 */
const KW=[
 {id:'C1',re:/직선\s*거리|반경\s*\d+\s*(?:m|미터|km)/,lv:'v',t:'교통시설 거리를 직선거리로 표시',b:'부당광고 고시 제6조②4호 (현저한 과장)',fine:300,fix:'실제 도보거리·도보시간으로 쓰세요. 예) 춘의역 도보 약 7분(550m)',
  /* 고시 제6조②4호는 "주요 교통시설과의 거리"만 대상 — 그 문장에 역·버스·정류장·터미널·IC 등이 있을 때만. 상권 통계("반경 300m 점포 425곳")·학교·마트 거리는 대상 아님(2.6.110, 대표 12.22) */
  keep:h=>{const t=h.text,i=t.indexOf(h.hit);const a2=Math.max(t.lastIndexOf('.',i),t.lastIndexOf('!',i),t.lastIndexOf('?',i),t.lastIndexOf('·',i),t.lastIndexOf(',',i));const r2=t.slice(i+h.hit.length);const e=r2.search(/[.!?·,]/);const sg=t.slice(a2+1,e<0?t.length:i+h.hit.length+e);
    return /역(?![가-힣]*(?:세권))|역세권|지하철|전철|버스|정류장|정류소|터미널|환승|GTX|KTX|SRT|ITX|공항|IC\b|나들목|톨게이트|고속도로|\d\s*호선|[가-힣]{2,}선(?=\s|[,.)·]|$)/.test(sg)&&!/점포|상가\s*수|업소|가구|세대\s*수|인구|유동|\d+\s*곳/.test(sg)&&!/도보\s*(?:약\s*)?\d+\s*(?:분|m|미터)/.test(t);}},
 {id:'C7',re:/계약\s*완료|거래\s*완료|계약\s*중|가계약|계약\s*되었|판매\s*완료/,lv:'v',t:'계약된 매물을 광고 중인 표현',b:'부당광고 고시 제5조②2호 (계약된 줄 알고도 광고 — 영 제17조의2④1호, 별표2 400만원)',fine:400,fix:'이 매물이 계약됐다면 모든 플랫폼에서 지금 삭제하세요. 다른 매물(같은 단지 다른 호수 등) 이야기라면 문제가 아니니 표현만 다듬으세요. 참고: 2026.7.3부터 "지체 없이 삭제" 규정은 없어졌지만, 등록관청 등에서 통보받고 3일 안에 안 지우거나(②5호) 계약 매물 광고로 다른 매물을 권하면(②4호) 400만원입니다.',
  /* 문장 단위(2.6.111): 임대차·전세·세입자 계약, 공사·리모델링·인테리어 계약, 분양·다른 호수 이야기는 이 매물이 계약됐다는 말이 아님 */
  keep:h=>{const t=h.text,i=t.indexOf(h.hit);const a2=Math.max(t.lastIndexOf('.',i),t.lastIndexOf('!',i),t.lastIndexOf('?',i));const r2=t.slice(i);const e=r2.search(/[.!?]/);const sg=t.slice(a2+1,e<0?t.length:i+e);
    return !/임대차|전세|월세|임차|세입자|임대\s*(?:중|계약)|승계|공사|리모델링|인테리어|시공|수리|도배|분양|다른\s*(?:호|호수|매물|세대|동)|옆\s*(?:호|집|세대)|같은\s*(?:단지|건물)\s*다른|\d+\s*호\s*(?:는|은)|관리\s*(?:업체|계약)|보증보험|대출|중개\s*(?:계약|의뢰)/.test(sg);}},
 {id:'C3',re:/최고(?!층)|최상(?!층)|최저가|유일(?!무이)|넘버\s*원|No\.?\s*1|업계\s*1\s*위|무조건|확정\s*수익|역대급|끝판왕|절대(?!\s*면적)/,lv:'w',t:'근거 없는 최상급·단정 표현',b:'법 제18조의2④2호(사실을 과장되게 하는 광고) · 부당광고 고시 제4조①(열거되지 않아도 위반 가능) · 표시광고법 제3조',fine:300,fix:'객관적 근거가 없으면 빼고, 사실 위주로 쓰세요. 예) "관리 상태 양호", "매물 보유 다수"'},
 {id:'C5',re:/무융자|융자\s*(?:없음|없는|0|제로|無)|융자금\s*없|근저당\s*없|깨끗한\s*등기|(?<=(?:권리|등기|융자|근저당|압류|대출|빚)[^\n.!]{0,15})깨끗한\s*(?:집|매물)|깨끗한\s*(?:집|매물)(?=[^\n.!]{0,12}(?:권리|등기|융자|근저당|압류))|안전\s*매물|안심\s*매물/,lv:'w',t:'권리관계(융자·근저당) 단정 표현',b:'부당광고 고시 제6조①·제7조 — 2026 적발 사례: "융자금 없음" 광고 매물에 근저당 12억',fine:300,fix:'광고 직전 등기부를 떼서 확인하고, 확인일을 함께 적으세요. 예) "융자 없음(2026.12.4 등기부 확인)"',
  /* 권한 대로 확인일과 등기부 확인을 함께 적은 줄은 다시 지적하지 않음(2.6.164) */
  keep:h=>!(/융자|근저당/.test(h.hit)&&/\d{2,4}\s*[.\-\/년]\s*\d{1,2}\s*[.\-\/월]\s*\d{1,2}/.test(h.text)&&/등기[^\n]{0,12}확인/.test(h.text))},
 {id:'C5b',re:/보증보험\s*(?:가능|가입)|HUG|안심전세|전세\s*(?:자금)?\s*대출\s*가능|버팀목|디딤돌|신생아\s*특례/,
  keep:h=>{const t=h.text,i=t.indexOf(h.hit);const sg=t.slice(i,i+h.hit.length+14);return !/불가|안\s*됨|안\s*돼|안\s*되|어렵|제외|제한|불가능|확인\s*(?:필요|요망|후)|요건|조건|심사|개인별|사전\s*확인/.test(sg)&&!/불가|불가능|안\s*됩니다|어렵습니다/.test(segOf(t,h.hit));}, /* "버팀목전세대출불가"는 가능 단정이 아님 */
 lv:'r',t:'보증보험·대출 가능 단정',b:'부당광고 고시 제7조 (거래조건 오인)',fine:null,fix:'가입·대출 가능 여부는 개인 요건에 따라 다릅니다. "요건 충족 시 가능, 사전 확인 필요"처럼 조건을 적으세요.'},
 {id:'C14',re:/100\s*%\s*대출|전액\s*대출|무입주금?|무자본|실입주금\s*0|입주금\s*0|0원\s*입주|최저\s*실입/,lv:'w',t:'대출·입주금 과장 표현',b:'부당광고 고시 제6조②·제7조 (거래조건 과장·기만)',fine:300,fix:'대출 한도·조건은 개인별로 다릅니다. 단정하지 말고 조건과 예시 금액을 함께 쓰세요.'},
 {id:'C15',re:/수익률\s*\d+(?:\.\d+)?\s*%|확정\s*임대|임대료\s*보장|월세\s*보장|수익\s*보장/,lv:'w',t:'수익 보장 표현',b:'부당광고 고시 제6조②·제7조',fine:300,fix:'현재 임대 현황(보증금·월세·만기)을 사실대로 쓰고 "보장"은 빼세요.',
  /* "현 임대료 기준 수익률 4.5%"처럼 계산 근거를 함께 쓴 현재 수익률은 보장 표현이 아님(2.6.111). 보장·확정은 그대로 */
  keep:h=>{if(!/수익률/.test(h.hit))return true;const t=h.text;return !/기준|현재|현\s*임대|임대료|보증금|월세\s*\d|매입가|계산|연\s*\d|세전|세후/.test(t)||/보장|확정/.test(t);}},
 {id:'C4',re:/급급매|초급매|특급매|급매|파격\s*(?:가|할인)|떨이|손절/,lv:'r',t:'"급매" 표현',b:'근거 없는 급매는 과장 소지 (부당광고 고시 제6조②) — 매뉴얼 사례2: 실거래 근거 입증 시 감경·불부과',fine:null,fix:'직전 광고가·실거래가 등 급매 근거를 보관하세요. 근거가 없으면 빼세요.'},
 {id:'C21',re:/GTX|개통\s*(?:예정|시)|착공|개발\s*(?:예정|호재)|재개발\s*예정|재건축\s*예정|신설\s*예정|들어설\s*예정|호재/,lv:'r',t:'미확정 개발 호재 언급',b:'부당광고 고시 제7조 (생활여건 오인)',fine:null,fix:'확정 여부와 시기를 사실대로 쓰세요. 예) "GTX-B ○○역 추진 중(개통 시기 미정)"',
  /* 발표된 사실을 그대로 쓴 문장(예정·목표·추진·공사 중·○○년)은 권고하지 않음 — 단정(확정·무조건·확실·100%)이 섞이면 권고. "☑ 개발 호재" 같은 제목 줄도 뺌(2.6.109, 대표 12.22) */
  keep:(h,P)=>{let t=h.text;let nx='';if(P&&P.lines&&h.line!=null)for(let j=h.line+1;j<Math.min(P.lines.length,h.line+3);j++){const v=String(P.lines[j]||'').trim();if(v){nx=v;break;}}if(nx&&/(?:며|고|서|,|·)\s*$/.test(t.trim()))t=t+' '+nx; /* 쉼표·"~하며"로 끝난 줄은 다음 줄까지 한 문장 */
    const i=t.indexOf(h.hit);const a2=Math.max(t.lastIndexOf('.',i),t.lastIndexOf('!',i),t.lastIndexOf('?',i));const r2=t.slice(i);const e=r2.search(/[.!?]/);const sg=t.slice(a2+1,e<0?t.length:i+e);
    if(h.text.replace(h.hit,'').replace(/[^가-힣A-Za-z0-9]/g,'').length<=2)return false;
    if(/확정(?!되지|\s*(?:아님|안|미정|전))|무조건|반드시|확실|틀림\s*없|100\s*%|보장|(?:시세|가격|가치|집값)\s*(?:상승|오름|급등)|오를\s*(?:것|수밖에)|시세\s*차익|프리미엄\s*(?:보장|확실)/.test(sg))return true;
    if(/(?:개통|완공|준공|개발|들어서|입주)\s*(?:시|되면|하면|후)/.test(sg))return false;
    return !/목표|예정|추진|계획|발표|고시|승인|기대|전망|공사\s*(?:중|진행)|착공|진행\s*중|미정|미확정|확정되지|예비\s*타당성|예타|국토(?:교통)?부|\d{4}\s*년/.test(sg);}},
 {id:'C8',re:/비공개\s*(?:매물|로)|광고\s*(?:못|안)\s*하는|다른\s*매물|더\s*(?:좋은|많은)\s*매물|공개된\s*매물\s*이외/,lv:'w',t:'이 매물이 없다며 다른 매물을 권하는 문구',
  keep:(h,P)=>{const t=h.text+' '+String(P.lines[h.line+1]||'');return /(?:이|본|해당|위|광고)\s*매물[은는이가]?\s*(?:\S+\s*){0,3}(?:계약\s*(?:완료|됐|되었|중)|거래\s*완료|나갔|빠졌|소진|마감|없습니다|없어요)|(?:계약|거래)\s*(?:완료|됐|되었)[^.!?]{0,30}(?:다른|비슷한|비공개|더\s*좋은)\s*매물/.test(t);}, /* "비공개 매물 많으니 문의" 같은 사무소 안내는 위반 아님 — 광고한 매물이 없다며 다른 매물로 끌면 부당광고(2.6.115) */
 b:'부당광고 고시 제5조③(중개요청 불응·다른 매물 권유, 250만원)·②4호(계약된 매물 광고로 다른 매물 권유, 400만원)',fine:null,fix:'계약된 매물은 바로 광고를 내리세요(거래완료 처리). 광고 매물 문의에는 그 매물부터 안내하세요.'},
 {id:'C12',re:/연예인|유명인|셀럽|교수\s*댁|의사\s*부부|이혼|사망|경매\s*직전/,lv:'r',t:'매도인·거주자 사생활 노출',b:'개인정보·사생활 보호 (분쟁 소지)',fine:null,fix:'거주자 신상은 광고에서 빼세요.'},
 {id:'C22',re:/옥탑\s*(?:방|공간|사용|활용|있)|확장\s*(?:형|됨|완료)|발코니\s*확장|베란다\s*확장|개조|증축/, /* 테라스·다락·복층은 흔한 구조라 뺌(2.6.116) */lv:'r',t:'위반건축물 여부 확인 필요 표현',b:'명시사항 고시 제6조4호 — 대장에 위반사항이 있으면 "위반건축물" 표시 의무. 이 문구만으로는 위반이 아님',fix:'건축물대장 위반사항란을 확인하세요. 위반이 있으면 종류에 "위반건축물"을 표시하세요.',skipIf:/위반\s*건축물/,
  /* 아파트·오피스텔의 발코니(베란다) 확장은 2006년부터 합법이라 확장 표현만으로 권고하지 않음(2.6.111) */
  keep:(h,P)=>{if(!/확장/.test(h.hit))return true;const tx=String((P&&P.text)||'');const apt=/(?:매물종류|건물구분|물건종류)\s*\t?\s*(?:아파트|오피스텔)/.test(tx)&&!/빌라|다세대|연립|다가구|단독/.test(tx.split('\n').slice(0,12).join(' '));return !apt||/테라스|옥탑|다락|복층|개조|증축/.test(h.text);}},
 {id:'C24',re:/숙박|생활\s*숙박|레지던스/,cx:['loc','neg','term'],lv:'w',t:'숙박시설 관련 표현',b:'2026 최다 적발: 숙박시설을 주택으로 광고 (부당광고 고시 제6조①)',fine:300,fix:'건축물대장 용도대로 표시하세요. 주거용으로 쓸 수 없는 용도면 주거 표현을 빼세요.',onlyIfUseNot:/숙박/},
];

function feeCtxAll(P){return P.lines.filter(l=>/관리비|관리\s*비용/.test(l)).join(' ');}
/* 단어 문맥(2.6.33) — 같은 단어라도 '이 매물' 이야기가 아니면 지적하지 않음.
   loc: 위치·주변 설명(대단지아파트 사거리, 아파트 단지 내 상가, 주택가, 원룸촌, 숙박업소 밀집)
   name: 건물·단지 이름(삼익아파트, 휴캐슬빌라 — 근생 광고에 나오면 주변·소속 건물 이름)
   term: 다른 낱말의 일부(주택담보대출, 아파트형 공장)
   neg: 부정(주택 아님, 전입 불가, 비주거용) · other: 다른 사람 이야기(주인세대 거주) */
const CX_NEGB=/(?:비|무|非)\s*$/;
const CX_NEG=/^\s*(?:신고\s*)?(?:으로|로)?\s*(?:사용\s*|쓸\s*수\s*)?(?:이\s*)?(?:아님|아닙니다|아니|아닌|불가|안\s*됨|안\s*됩|안\s*돼|안\s*되|제한|금지|어려|없음|없습|X(?![a-zA-Z])|×)/i;
const CX_TERM=/^(?:형\s*공장|담보|청약|금융|보증|기금|공사|정책|시장|임대\s*사업|공시|가격|값)/;
const CX_ATT=/^(?:촌|숲|단지|밀집|타운|지역|지구)/;
const CX_LOC=/^\s*(?:\d[\d,.]*\s*(?:만|천)?\s*(?:세대|가구)|내\s*(?:상가|상권|점포|사무실)|앞|옆|뒤|맞은\s*편|건너\s*편|인근|근처|주변|부근|사이|사거리|삼거리|오거리|교차로|코너|입구|정문|후문|진입로|방향|쪽|라인|밀집|단지|상가|상권|배후|대로|에서|까지|도보|인접|바로\s*앞|많|둘러|가득|수요|입주민|주민|숲|촌|세대|대단지|입주\s*(?:예정|시작|완료|앞))/;
const CX_BIZ=/^\s*(?:1층\s*|지하\s*)?(?:사무실|상가|점포|매장|가게|공장|창고|병원|의원|학원|식당|음식점|카페|편의점|사무소|근생|빌딩|오피스|미용실|약국)/;
const CX_LOCB=/(?:대단지|단지\s*내|\d[\d,.]*\s*(?:만|천)?\s*(?:세대|가구)|배후|주변|인근|근처|옆|앞|건너\s*편|맞은\s*편|뒤)\s*$/;
const CX_OTHER=/(?:주인\s*세대|주인\s*집|집\s*주인|건물\s*주|임대인|소유주|주인|입주민|주민|배후|세대|임차인|세입자)\s*(?:이|가|께서|분)?\s*$/;
const CX_GEN=/(?:신축|구축|준신축|근생|근린|룸|소형|중형|대형|복층|수리|옵션|저층|고층|나홀로|도시형|역세권|주상복합|분양|급매|매매|전세|월세|저렴한?|깨끗한?|넓은|예쁜|이쁜|신혼|단독|다가구|다세대|연립|공동|전원|협소)$/;
function cxOf(line,i,w){const b=line.slice(Math.max(0,i-14),i),a=line.slice(i+w.length,i+w.length+18);
  if(CX_NEGB.test(b)||CX_NEG.test(a))return 'neg';
  if(CX_TERM.test(a))return 'term';
  if(/거주|주거/.test(w)&&CX_OTHER.test(b))return 'other';
  const a2=a.replace(/^[가-힣]{1,4}(?=\s)/,'');
  if(CX_ATT.test(a)||(/주택$/.test(w)&&/^(?:가(?![능격])|지(?![하원]))/.test(a))||CX_LOC.test(a)||CX_LOC.test(a2)||CX_BIZ.test(a)||CX_BIZ.test(a2)||CX_LOCB.test(b))return 'loc';
  /* 2.6.90 나열 뒤 위치 말("아파트,주택 밀집지역", "○○ 아파트와 △△ 아파트 사이로") — 이어진 이름을 건너뛰고 그 뒤를 봄 */
  {const aL=line.slice(i+w.length,i+w.length+44);const mL=aL.match(/^\s*(?:와|과|및|,|·|\/|、|이랑|랑)\s*[^.!?\n]{0,24}?(?:아파트|주택|빌라|맨션|단지|오피스텔)\s*/);
    if(mL){const r=aL.slice(mL[0].length),r2=r.replace(/^[가-힣]{1,4}(?=\s)/,'');if(CX_ATT.test(r)||CX_LOC.test(r)||CX_LOC.test(r2)||CX_BIZ.test(r))return 'loc';}
    if(/^\s*(?:와|과|및|,|·|\/|、|이랑|랑)[^.!?\n]{0,24}?(?:사이|사거리|밀집|인근|근처|주변|옆|앞|뒤|배후|단지\s*내|가운데|중심)/.test(aL))return 'loc';}
  if(/^(?:아파트|빌라|맨션)$/.test(w)){const p=(b.match(/([가-힣A-Za-z0-9]{2,})$/)||[])[1];if(p&&!/(?:동|리|가|구|시|읍|면)$/.test(p)&&!CX_GEN.test(p))return 'name';
    /* "두산위브트레지움 아파트"처럼 이름과 띄어 쓴 경우(세 글자 이상, 꾸밈말 끝 아님) */
    const q=(b.match(/([가-힣A-Za-z0-9]{3,})\s$/)||[])[1];if(q&&!/(?:동|리|가|구|시|읍|면|한|은|는|인|운|적|된|좋은|있는)$/.test(q)&&!CX_GEN.test(q))return 'name';}
  return '';}
/* 줄마다 모든 일치를 보고, drop에 든 문맥은 건너뛴 첫 일치 */
function scanCx(P,re,drop,skipLine){const g=new RegExp(re.source,re.flags.indexOf('g')>=0?re.flags:re.flags+'g');
  for(let i=0;i<P.lines.length;i++){const L=P.lines[i];if(skipLine&&skipLine(L))continue;for(const m of L.matchAll(g)){const c=cxOf(L,m.index,m[0]);if(c&&drop.indexOf(c)>=0)continue;return {line:i,text:L,hit:m[0],cx:c};}}return null;}
/* 매물 화면의 중개사 칸(네이버 등 플랫폼이 표시) — "이 화면 검수"로 읽은 글에서 찾음(2.6.36).
   플랫폼 표시(톡톡문의·길찾기·집주인확인·중개사 매물·공인중개사 상세보기·등록번호) 가까이 있는 "전화" 줄만 → 상세설명에 직접 쓴 번호는 기준으로 쓰지 않음 */
function officeScan(t){
  const L=String(t||'').split('\n').map(s=>s.replace(/\t/g,' ').trim()).filter(Boolean);
  const PH=/0\d{1,2}[-.\s)]?\d{3,4}[-.\s]?\d{4}/g;
  for(let i=0;i<L.length;i++){
    const m=L[i].match(/^(?:대표\s*)?전화(?:번호)?\s*[:：]?\s*(.*)$/);if(!m)continue;
    let tels=m[1].match(PH)||[];if(!tels.length&&L[i+1])tels=L[i+1].match(PH)||[];if(!tels.length)continue;
    const a=Math.max(0,i-8),b=Math.min(L.length,i+9);const W=L.slice(a,b);const wj=W.join('\n');
    if(!/톡톡\s*문의|길\s*찾기|집주인\s*확인|중개사\s*매물|공인중개사\s*상세\s*보기|(?:^|\s)등록번호/m.test(wj))continue;
    const clean=l=>l.replace(/\s*(톡톡\s*문의|길\s*찾기)\s*/g,' ').trim();
    const name=(W.map(clean).find(l=>/(공인중개사사무소|공인중개사|중개사무소|중개법인|부동산)$/.test(l)&&l.length<=30&&!/제공$/.test(l))||'');
    if(!name)continue;
    let ceo='';for(let k=0;k<W.length;k++){const c=W[k].match(/^대표(?:자)?\s*[:：]?\s*([가-힣]{2,5})?(?![가-힣])/);if(c){ceo=c[1]||((W[k+1]||'').match(/^([가-힣]{2,5})$/)||[])[1]||'';if(ceo&&!/^(전화|번호|등록)/.test(ceo))break;ceo='';}}
    const reg=regFind(wj)[0]||'';
    const addr=W.find(l=>/(?:시|군|구)\s+\S+(?:동|로|길)/.test(l)&&!/전화|\d{2,3}-\d{3,4}-\d{4}/.test(l))||'';
    return {name,ceo,reg,addr,tel:[...new Set(tels.map(x=>x.trim()))],scan:true};
  }
  return null;}
function findLine(P,re){for(let i=0;i<P.lines.length;i++){const m=P.lines[i].match(re);if(m)return {line:i,text:P.lines[i],hit:m[0]};}return null;}
/* 문장 조각(마침표·느낌표·물음표 사이)과 "다른 매물·주변·과거 이야기" 판별 — 단어가 아니라 문장으로 판단(2.6.111, 대표 12.22) */
function segOf(t,h){t=String(t||'');const i=Math.max(0,t.indexOf(h));const a=Math.max(t.lastIndexOf('.',i-1),t.lastIndexOf('!',i),t.lastIndexOf('?',i));const r=t.slice(i+String(h||'').length);const e=r.search(/[.!?]/);return t.slice(a+1,e<0?t.length:i+String(h||'').length+e);}
const OTHER_RE=/주변|인근|근처|일대|시세|대비|평균|같은\s*(?:단지|건물|라인|평형|타입)|옆\s*(?:동|집|호|세대|건물)|다른\s*(?:동|호|평형|타입|매물|세대)|타\s*(?:매물|평형|동)|매물도|분양\s*가|분양\s*당시|최초|과거|이전|직전\s*거래|\d{4}\s*년\s*(?:\d{1,2}\s*월\s*)?(?:에\s*)?(?:매매|거래|실거래|분양)|실거래|거래\s*(?:사례|가|됐|되었|된)|호가|\d+\s*평형|(?:\d{2,3}|[A-D])\s*타입|[0-9]+\s*동\s*(?:은|는)|(?:앞|뒤|뒷|맞은편|건너편)\s*(?:동|건물|집|단지)/;
function findAllLines(P,re,skip){const out=[];for(let i=0;i<P.lines.length;i++){if(skip&&skip.has(i))continue;const m=P.lines[i].match(re);if(m)out.push({line:i,text:P.lines[i],hit:m[0],m});}return out;}

function parseList(s){return String(s||'').split(/\n|,/).map(x=>x.trim()).filter(Boolean).map(x=>{const ph=(x.match(/0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}/)||[])[0]||'';const name=x.replace(ph,'').replace(/[^가-힣A-Za-z]/g,'').trim();return {name,d:digits(ph),raw:x};});}

/* "예시 문구 복사"에 넣을 글 (2.6.159 대표 12.24 "기본사항이 틀렸다면 예시 문구는 없어도 돼 — 상세설명에 넣을 것만")
   등록 칸이 있는 매물 화면(부동산뱅크·당근·네이버 등): 상세설명에 붙여 넣을 문구만. 칸 지적(EX_FIELD)은 단추 없음 — 고치는 법이 "상세설명에 쓰세요"인 것은 남김.
   등록 칸이 없는 글(블로그·카페·문자·붙여 넣은 글): 모두 본문에 쓰므로 그대로 */
const EX_FORM=/^(?:매물번호|매물종류|거래유형|매매가|보증금\/월세|전세가|소재지)\t/m;
const EX_FIELD=/^(?:A[1-578]b?|A7b|B1\w?|B2\w?|B3[a-d]|B4[auw]|B5\w?|B6|B7\w?|B8x?|B9[ab]?|B10|B11[a-hjk]?|B12\w?|D2b?|D3|D4|D8|D9m?|D12|KP\d|R\d\w?)$/;
/* 고치는 법 안의 따옴표 예시("…") 중 광고에 바로 쓸 만한 가장 긴 것 — 따옴표를 앞에서부터 짝지어 읽음(짧은 "없음" 뒤 설명글을 예시로 잘못 잡던 것) */
function exQuote(fix){const xs=[...String(fix||'').matchAll(/["“]([^"“”]*)["”]/g)].map(m=>m[1].trim()).filter(x=>x.length>=8&&x.length<=260&&(/\d/.test(x)||x.length>=12));return xs.sort((a,b)=>b.length-a.length)[0]||'';}
/* 고치는 법에 보기로 든 숫자(날짜·개수·금액)는 이 매물 값이 아니므로 복사할 때는 ○○로 비움(2.6.164). "제1종"의 1은 그대로 */
const EX_BLANK=/^(?:C5|C2|C26|B3e|B4m|B8b|B9p|B11w|B13a)$/;
const exBlank=q=>q.replace(/\d{4}\.\d{1,2}\.\d{1,2}/g,'○○○○.○○.○○').replace(/(?<![제\d.])\d+(?:\.\d+)?/g,'○○');
function exCopy(o,text){if(!o)return '';if(o.ex)return o.ex;let q=exQuote(o.fix);if(q&&EX_BLANK.test(o.id))q=exBlank(q);if(!q||!EX_FORM.test(String(text||'')))return q;return EX_FIELD.test(o.id)&&!/상세\s*설명|매물\s*설명|설명란/.test(String(o.fix||''))?'':q;}
function check(text,S,forceType){
  const P=parse(text,forceType,S);
  const out=[];const list=[];
  const add=(o)=>out.push(o);
  const t=P.text;const tt=t.replace(/\s+/g,'');
  const fl=new Set(Object.values(P.f).map(x=>x.vline).concat(Object.values(P.f).map(x=>x.line)));
  const RESI=RES(P.type);

  /* ---- A. 사무소 명시사항 ---- */
  const nm=(S.name||'').replace(/\s/g,'');const nmCore=nm.replace(/(법인)?사무소$/,'');
  const hasName=nm?tt.includes(nmCore):/(공인중개사사무소|부동산중개|중개법인|공인중개사)/.test(t);
  list.push({g:'사무소',k:'명칭',ok:hasName,v:hasName?(S.name||'표시됨'):''});
  if(!hasName)add({id:'A1',lv:'v',cat:'명시사항',t:'중개사무소 명칭이 없습니다',b:'법 제18조의2① · 영 제17조의2①1호 · 명시사항 고시 제3조1호',fine:50,fix:'등록증의 명칭을 그대로 적으세요("사무소" 생략 가능). 예) '+(S.name||'○○공인중개사')});
  const ak=String(S.addr||'').split(/[,\n]/).map(s=>s.replace(/\s/g,'')).filter(Boolean);
  const hasAddr=ak.length?ak.some(k=>tt.includes(k)):/(시|구|군)\s*\S+(동|로|길)/.test(t);
  list.push({g:'사무소',k:'소재지',ok:hasAddr,v:hasAddr?'표시됨':''});
  if(!hasAddr)add({id:'A2',lv:'v',cat:'명시사항',t:'중개사무소 소재지가 없습니다',b:'명시사항 고시 제3조2호 (지번·건물번호 생략, 시·구 줄임 가능)',fine:50,fix:'예) "○○시 ○○구 ○○로 00번길"처럼 등록관청 기준으로 줄여 써도 됩니다.'});
  const offPh=String(S.phones||'').split(/[,\n]/).map(digits).filter(Boolean);
  const hasPh=offPh.length?P.phones.some(p=>offPh.includes(p.d)):P.phones.length>0;
  list.push({g:'사무소',k:'연락처',ok:hasPh,v:hasPh?(S.phones||'표시됨'):''});
  if(!hasPh)add({id:'A3',lv:'v',cat:'명시사항',t:'등록관청에 신고된 사무소 전화번호가 없습니다',b:'명시사항 고시 제3조3호',fine:50,fix:'신고된 사무소 번호('+(S.phones||'신고 번호')+')를 반드시 넣으세요.'});
  const regs=regFind(t);
  const hasReg=S.regno?tt.includes(S.regno.replace(/\s/g,'')):regs.length>0;
  list.push({g:'사무소',k:'등록번호',ok:hasReg,v:hasReg?(S.regno||regs[0]):''});
  if(!hasReg)add({id:'A4',lv:'v',cat:'명시사항',t:'중개사무소 등록번호가 없습니다',b:'영 제17조의2①1호 · 명시사항 고시 제3조4호',fine:50,fix:'등록증의 등록번호를 적으세요.'+(S.regno?' 예) '+S.regno:'')});
  const wrongReg=S.regno?regs.filter(r=>r!==S.regno.trim()):[];
  if(wrongReg.length)add({id:'A4b',lv:'v',cat:'명시사항',t:S.other?'등록번호가 매물 화면의 중개사 칸 번호와 다릅니다':'등록번호가 회사 기준값과 다릅니다',d:'광고: '+wrongReg[0]+(S.other?' / 중개사 칸: ':' / 기준값: ')+S.regno,b:'명시사항 고시 제3조4호',fine:50,fix:'등록증 번호로 고치세요.',mark:wrongReg[0]});
  const hasCeo=S.ceo?t.includes(S.ceo.trim()):/대표/.test(t);
  list.push({g:'사무소',k:'대표자 성명',ok:hasCeo,v:hasCeo?(S.ceo||'표시됨'):''});
  if(!hasCeo)add({id:'A5',lv:'v',cat:'명시사항',t:'대표자(개업공인중개사) 성명이 없습니다',b:'영 제17조의2①2호 · 명시사항 고시 제4조 (법인은 대표자 성명)',fine:50,fix:'예) "대표 '+(S.ceo||'○○○')+'" — 소속공인중개사 이름만 있고 대표자 이름이 없으면 위반입니다.'});

  /* ---- A6~A9. 연락처·직함·보조원 ---- */
  const agents=parseList(S.agents),assists=parseList(S.assistants);
  const TITLE=/(공인중개사|중개사|실장|팀장|과장|부장|차장|대리|이사|본부장|매니저|상담사|코디|담당)/;
  const seen=new Set();
  /* 기준 번호가 하나도 없으면(회사 기준값 없음·화면에 중개사 칸도 없음) 어느 번호가 사무소 번호인지 알 수 없어 개인 연락처 지적(A6·A7)을 하지 않음(2.6.36) */
  const noRefPh=!offPh.length;
  for(const p of P.phones){
    if(offPh.includes(p.d)||seen.has(p.d))continue;seen.add(p.d);
    let ctx=P.lines[p.line];if(ctx.replace(/[^가-힣]/g,'').length<2&&p.line>0)ctx=P.lines[p.line-1]+' '+ctx;
    const near=ctx;
    /* 관리사무소·시청·고객센터 등 다른 기관 번호는 이 사무소 사람 연락처가 아님(2.6.111, 문장 단위) — 보조원 명단에 있는 번호는 그대로 봄 */
    {const ix=ctx.indexOf(p.num);const win=ix<0?ctx:ctx.slice(Math.max(0,ix-25),ix+p.num.length+15);
     if(/관리\s*(?:사무소|사무실|실|소|단|업체)|관리소장|시청|구청|군청|도청|주민\s*센터|행정\s*복지\s*센터|동\s*사무소|민원|콜\s*센터|고객\s*센터|도시\s*가스|가스\s*(?:공사|회사)|한전|한국전력|수도\s*(?:사업소|공사)|K-?apt|LH|SH공사|HUG|주택\s*도시\s*보증|은행|법무사|세무사|세무서|등기소|학교|병원|의원|약국|교회|성당|경찰|소방|건축과|우체국|시공사|하자\s*보수|A\/S|AS\s*센터|이사\s*업체|인테리어\s*업체/.test(win)&&!assists.some(a=>(a.d&&a.d===p.d)))continue;}
    const asg=assists.find(a=>(a.name&&near.replace(/\s/g,'').includes(a.name))||(a.d&&a.d===p.d));
    if(asg){add({id:'A8',lv:'v',cat:'연락처',t:'중개보조원 연락처·이름이 광고에 있습니다',d:near.trim(),mark:p.num,b:'법 제18조의2① 후단 (중개보조원에 관한 사항 명시 금지) · 명시사항 고시 제3조3호',fine:50,fix:'중개보조원의 이름·번호를 모두 빼고 사무소 신고 번호로 바꾸세요. 보조원이 직접 광고하면 무자격 광고(1년 이하 징역·1천만원 이하 벌금)가 될 수 있습니다.'});continue;}
    const sosok=/소속\s*공인\s*중개사/.test(near);
    const nearNS=near.replace(/\s/g,'');
    const ag=agents.find(a=>(a.name&&nearNS.includes(a.name))||(a.d&&a.d===p.d));
    if(noRefPh&&!agents.length)continue;
    if(sosok){
      if(!ag)add({id:'A7',lv:'w',cat:'연락처',t:'명단에 없는 소속공인중개사 연락처',d:near.trim(),mark:p.num,b:'명시사항 고시 제3조3호',fine:50,fix:'등록관청에 소속공인중개사로 신고된 사람인지 확인하고, 맞으면 회사 기준값 명단에 추가하세요.'});
      else if(ag.d&&ag.d!==p.d)add({id:'A7b',lv:'w',cat:'연락처',t:'소속공인중개사 번호가 명단과 다릅니다',d:near.trim(),mark:p.num,b:'명시사항 고시 제3조3호',fine:50,fix:'명단의 번호('+ag.raw+')와 맞추세요.'});
      continue;
    }
    if(S.ceo&&near.includes(S.ceo)){add({id:'A6c',lv:'w',cat:'연락처',t:'대표 휴대폰이 신고 번호인지 확인',d:near.trim(),mark:p.num,b:'명시사항 고시 제3조3호 (등록관청에 신고된 번호만)',fine:50,fix:'신고된 번호라면 회사 기준값 "신고 전화번호"에 추가하세요.'});continue;}
    const tm=near.match(TITLE);
    add({id:'A6',lv:'v',cat:'연락처',t:'"소속공인중개사" 표기 없이 개인 연락처를 적었습니다',d:near.trim(),mark:tm?tm[0]:p.num,b:'명시사항 고시 제3조3호 — 소속공인중개사는 "소속공인중개사임을 명시"한 경우에만 연락처 추가 가능 (현장 과태료 사례)',fine:50,fix:'"소속공인중개사 '+((ag&&ag.name)||'○○○')+' '+p.num+'"처럼 "소속"을 붙이고, 대표자 이름도 함께 두세요. 소속공인중개사가 아니면 이름·번호를 빼세요. 자격 없는 사람(보조원 등)을 "공인중개사"로 표기하면 법 제49조①2호(유사명칭 사용, 1년 이하 징역·1천만원 이하 벌금) 대상입니다.'});
  }
  for(const a of assists){if(a.name&&t.includes(a.name)&&!out.some(o=>o.id==='A8'))add({id:'A8',lv:'v',cat:'연락처',t:'중개보조원 이름이 광고에 있습니다',d:a.name,mark:a.name,b:'법 제18조의2① 후단',fine:50,fix:'중개보조원 이름을 빼세요.'});}
  const ast=findLine(P,/중개\s*보조원|보조원/);
  if(ast&&!out.some(o=>o.id==='A8'))add({id:'A8',lv:'v',cat:'연락처',t:'"중개보조원" 표기가 있습니다',d:ast.text.trim(),mark:ast.hit,b:'법 제18조의2① 후단',fine:50,fix:'중개보조원에 관한 사항은 광고에 쓸 수 없습니다.'});
  /* 사람 이름 + 직함만: "협의이사"(이사 날짜 협의)·"공영주차장"(주차장)·"포장이사" 같은 낱말은 사람이 아님(대표 제보 12.14) */
  const NOTNAME=/^(협의|포장|반포장|입주|즉시|바로|이후|언제|날짜|일정|용달|학기|가능|당일|주말|평일|계약|잔금|중도|빠른|빠른입주|원룸|투룸|가구|짐|이삿|이번|다음|월말|월초|공영|공용|지하|지상|기계식|자주식|전용|무료|유료|인근|근처|단지|건물|옆|앞)$/;
  const ttl=findAllLines(P,/(?:^|[^가-힣])([가-힣]{2,4})\s*(실장|팀장|과장|부장|(?<!주)차장|이사|본부장|매니저|상담사|코디)(?![가-힣])/).filter(x=>!/소속\s*공인중개사/.test(x.text)&&!P.phones.some(p=>p.line===x.line)&&!NOTNAME.test(x.m[1])&&!/주차장|이사\s*(?:가능|날짜|일정|협의|비용|업체)/.test(x.hit));
  if(ttl.length)add({id:'A9',lv:'w',cat:'연락처',t:'직함만 있는 사람 표기',d:ttl[0].text.trim(),mark:ttl[0].hit.replace(/^[^가-힣]+/,''),b:'법 제18조의2① (보조원 오인 소지)',fine:50,fix:'소속공인중개사면 "소속공인중개사 ○○○"로, 아니면 빼세요.'});

  /* ---- B. 매물 명시사항 ---- */
  const T=P.type;const miss=(k,id,title,b,fix)=>{list.push({g:'매물',k,ok:false,v:''});add({id,lv:'v',cat:'명시사항',t:title,b:b||'법 제18조의2② · 영 제17조의2② · 명시사항 고시 제6조',fine:50,fix});};
  const ok=(k,v,warn)=>list.push({g:'매물',k,ok:warn?'warn':true,v:String(v||'')});
  // 소재지
  const av=P.f.addr?P.f.addr.v:'';
  if(!av){miss('소재지','B1','매물 소재지가 없습니다',null,'건축물대장 소재지를 적으세요.');}
  else{
    const hasJibun=/\d+(?:-\d+)?\s*(?:번지)?(?:\s|$|\()/.test(av+' ');const hasDongRi=/[가-힣0-9]+(동|리|가)(?:\s|\d|$|\()/.test(av+' ');
    const onlyEupMyeon=!hasDongRi&&/[가-힣]+(읍|면)\s*$/.test(av.trim());
    if(onlyEupMyeon)add({id:'B1a',lv:'v',cat:'명시사항',t:'소재지를 읍·면까지만 적었습니다',d:av,b:'명시사항 고시 제6조1호 · 국토부 문답 Q11 (최소 동·리까지)',fine:50,fix:'최소한 동·리까지 쓰세요.'});
    const jibunElsewhere=!hasJibun&&new RegExp(esc((av.match(/([가-힣0-9]+(?:동|리|가))\s*$/)||[])[1]||'@@')+'\\s*\\d+(?:-\\d+)?').test(t);
    if(P.mixed&&(P.deal==='매매'||P.whole||RES(T))&&T==='biz'&&!hasJibun&&!jibunElsewhere)add({id:'B1i',lv:'v',cat:'명시사항',t:'상가주택(점포주택)을 주택과 함께 거래하면 지번까지 표시해야 합니다',d:av,b:'명시사항 고시 제6조1호나목 · 감시센터 문답(점포주택: 상가와 주택을 함께 거래하거나 주택만 임대하면 지번까지)',fine:50,fix:'지번까지 쓰세요. 상가만 임대할 때만 동·리까지 쓸 수 있습니다. 부동산뱅크는 "지번 노출"을 체크하세요.'});
    if(T==='apt'||T==='officetel'||T==='multi'){
      const multiGuess=T==='multi'&&P.f.hkind&&/추정/.test(P.f.hkind.v);
      if(!hasJibun&&multiGuess&&!jibunElsewhere)add({id:'B1b',lv:'w',cat:'명시사항',t:'다가구주택이면 지번까지 표시해야 합니다 — 단독주택인지 다가구인지 확인하세요',d:av+' · '+P.f.hkind.v,b:'명시사항 고시 제6조1호 (가목 단독주택: 의뢰인이 원하지 않으면 동·리까지 / 나목 다가구·공동주택·준주택: 지번·동·층수)',fine:50,fix:'건축물대장 주용도가 "다가구주택"이면 지번을 쓰세요. "단독주택"(별표1 제1호 가목)이면 의뢰인이 지번 공개를 원하지 않은 경우에만 동까지 쓸 수 있습니다.'});
      else if(!hasJibun)add({id:'B1b',lv:'v',cat:'명시사항',t:'주택·오피스텔은 지번까지 표시해야 합니다',d:av,b:'명시사항 고시 제6조1호나목 (준주택 포함, 2025.1.1)',fine:50,fix:'지번·동·층수를 모두 쓰세요. 층수만 의뢰인이 원하면 저/중/고로 대체 가능합니다. 호수는 의무가 아닙니다.'});
      const dongNum=(P.f.dong&&/\d/.test(P.f.dong.v))||/\d+\s*동(?![가-힣])/.test(t.slice(0,600));
      if(!dongNum&&T!=='multi'&&!/^(거래유형|매매가|매물가|보증금)\t/m.test(t))add({id:'B1c',lv:'r',cat:'명시사항',t:'동 표시를 확인하세요',b:'명시사항 고시 제6조1호나목 (지번과 동, 층수)',fix:'동이 있는 단지·건물이면 "101동"처럼 동을 쓰세요.'});
    }
    if(T==='house'&&!hasJibun&&!hasDongRi)add({id:'B1d',lv:'v',cat:'명시사항',t:'단독주택 소재지가 부족합니다',d:av,b:'명시사항 고시 제6조1호가목',fine:50,fix:'지번을 쓰고, 의뢰인이 원하지 않으면 동·리까지 쓰세요.'});
    const houseNoJ=T==='house'&&!hasJibun&&!jibunElsewhere&&hasDongRi; /* 단독주택 지번 생략은 의뢰인 요청 시 허용(고시 제6조1호가목) — 알림 안 함(2.6.129) */
    ok('소재지',houseNoJ?av+' (지번 생략 — 의뢰인이 원하면 허용)':av,houseNoJ);
  }
  // 층
  const RENT=P.deal==='전세'||P.deal==='월세'||P.deal==='단기임대'||P.deal==='임대';
  const unitRentOnWhole=P.whole&&RENT&&(T==='apt'||T==='officetel'||T==='multi');
  if(P.whole&&T!=='land'&&!unitRentOnWhole){list.push({g:'매물',k:'층수(건물 전체)',ok:(P.floor.total||P.floor.noAbove)?true:false,v:P.floor.wholeRaw||(P.floor.noAbove?'지상층 없음(지하 건물)':P.floor.total?'총 '+P.floor.total+'층':'')});}
  else if(T!=='land'&&T!=='house'){
    const c=P.floor.cur;
    if(!c){if(unitRentOnWhole){list.push({g:'매물',k:'해당 층',ok:false,v:''});add({id:'B1e',lv:'v',cat:'명시사항',t:'임대하는 호실의 층수가 없습니다 (건물 전체 항목으로 입력)',d:P.floor.wholeRaw?('지하층/총층 '+P.floor.wholeRaw):'',b:'명시사항 고시 제6조1호나목 (단독주택 외 주택은 지번·동·층수) — 건물 전체 매매가 아니면 해당 층 필수',fine:50,fix:'부동산뱅크에서 건물유형을 "건물 일부"로 바꾸고 해당층/총층을 쓰세요.'});}
      else miss('해당 층','B1e','해당 층수가 없습니다','명시사항 고시 제6조1호나·다목 (층수 포함)','"8층"처럼 층수를 쓰세요.');}
    else if(/저|중|고/.test(c)){
      if(T==='biz'){list.push({g:'매물',k:'해당 층',ok:false,v:c});add({id:'B1f',lv:'v',cat:'명시사항',t:'주택이 아닌 건물(상가·사무실·근생 등)은 층수를 저/중/고로 쓸 수 없습니다',d:'해당층: '+c,b:'명시사항 고시 제6조1호다목 (층수 포함) · 문답 Q13',fine:50,fix:'정확한 층수를 쓰세요.'});}
      else{ok('해당 층',c+'층 (의뢰인이 원하면 허용)',true);} /* 주택·오피스텔 저/중/고는 의뢰인 요청 시 허용(고시 제6조1호나목) — 위반이 아니라 알림 안 함(2.6.129) */
    }else ok('해당 층',c+'층');
  }
  // 면적
  const A=P.areas;const has=a=>a&&a.val!=null;
  if(T==='land'){
    if(!P.area&&has(A.land))P.area=Object.assign({basis:'land'},A.land);
    if(!P.area||P.area.val==null){miss('면적','B2','토지 면적이 없습니다','명시사항 고시 제5조2호 (토지대장 면적, ㎡)','토지대장 면적을 ㎡로 쓰세요.');}
    else if(!P.area.unit){list.push({g:'매물',k:'면적',ok:false,v:P.area.raw});add({id:'B2a',lv:'v',cat:'명시사항',t:'면적을 ㎡로 표시하지 않았습니다',d:P.area.raw,b:'명시사항 고시 제5조2호 (제곱미터)',fine:50,fix:'토지대장 면적을 ㎡로 쓰세요.'});}
    else ok('면적(토지대장)',P.area.val+'㎡');
  }else if(P.whole&&!unitRentOnWhole){
    // 건물 전체: 고시 6조2호 "일반건축물대장의 건축물 현황 면적"(= 연면적), 토지도 함께 파는 매매는 대지면적
    if(!has(A.gross)){
      if(has(A.excl)){ok('면적(건물 전체)',A.excl.val+'㎡',true);add({id:'B2g',lv:'w',cat:'명시사항',t:'건물 전체 거래인데 연면적이 없습니다',d:'전용면적 '+A.excl.raw,b:'명시사항 고시 제6조2호 (일반건축물대장의 건축물 현황 면적 = 건물 전체는 연면적)',fine:50,fix:'건축물대장 "건축물 현황"의 면적 합계(연면적)를 ㎡로 쓰세요.'});}
      else miss('면적(연면적)','B2','건물 면적(연면적)이 없습니다','명시사항 고시 제6조2호 (일반건축물대장의 건축물 현황 면적, ㎡)','건축물대장 "건축물 현황"의 면적 합계(연면적)를 ㎡로 쓰세요.');
    }else if(!A.gross.unit){list.push({g:'매물',k:'면적(연면적)',ok:false,v:A.gross.raw});add({id:'B2a',lv:'v',cat:'명시사항',t:'면적을 ㎡로 표시하지 않았습니다',d:A.gross.raw,b:'명시사항 고시 제6조2호 (제곱미터)',fine:50,fix:'"연면적 295.02㎡"처럼 ㎡로 쓰세요.'});}
    else ok('면적(연면적)',A.gross.val+'㎡');
    if(P.deal==='매매'||P.deal==='교환'){
      if(!has(A.land)){list.push({g:'매물',k:'대지면적',ok:'warn',v:''});add({id:'B2L',lv:'w',cat:'명시사항',t:'건물과 토지를 함께 파는 매매인데 대지면적이 없습니다',b:'명시사항 고시 제5조2호(토지: 토지대장 면적) · 감시센터 문답(단독주택은 대지면적 함께 표시) — 부동산뱅크 필수 항목',fine:50,fix:'토지대장 면적을 "대지면적 167.4㎡"처럼 쓰세요.'});}
      else if(!A.land.unit){list.push({g:'매물',k:'대지면적',ok:false,v:A.land.raw});add({id:'B2a',lv:'v',cat:'명시사항',t:'대지면적을 ㎡로 표시하지 않았습니다',d:A.land.raw,b:'명시사항 고시 제5조2호 (제곱미터)',fine:50,fix:'"대지면적 167.4㎡"처럼 ㎡로 쓰세요.'});}
      else ok('대지면적',A.land.val+'㎡');
    }
    if(has(A.gross)&&has(A.excl)&&Math.abs(A.excl.val-A.gross.val)>0.05){const big=Math.abs(A.excl.val-A.gross.val)>1;add({id:'D2b',lv:big?'w':'r',cat:'불일치',t:'건물 전체 거래인데 전용면적란('+A.excl.val+'㎡)이 연면적('+A.gross.val+'㎡)과 다릅니다',d:'전용면적 '+A.excl.raw+' / 연면적 '+A.gross.raw,mark:String(A.excl.val),b:'명시사항 고시 제6조2호 (일반건축물은 건축물 현황 면적) · 부당광고 고시 제6조①2호 (공부와 다른 면적)',fine:big?300:null,fix:big?'건물 전체면 전용면적란을 비우거나 연면적과 같게 쓰세요. 주거 부분 등 일부 면적이면 무엇의 면적인지 상세설명에 밝히세요.':'반올림 차이로 보입니다. 건축물대장 값과 똑같이 쓰세요.'});}
  }else{
    if(unitRentOnWhole&&!has(A.excl)){list.push({g:'매물',k:'면적(전용)',ok:false,v:has(A.gross)?'연면적 '+A.gross.raw:''});add({id:'B2c',lv:'v',cat:'명시사항',t:'임대하는 부분의 전용면적이 없습니다 (건물 전체 연면적만 표시)',d:has(A.gross)?'연면적 '+A.gross.raw:'',b:'명시사항 고시 제6조2호 (전용면적) · 감시센터 문답(다가구 등은 실측·계약서상 전용면적 가능) — 연면적만 쓰면 면적 오인 소지',fine:50,fix:'부동산뱅크에서 "건물 일부"를 선택하고 임대 부분의 전용면적을 ㎡로 쓰세요(대장에 호별 면적이 없으면 실측·계약서 면적).'});}
    else if(!P.area||P.area.val==null){if(has(A.supply)){list.push({g:'매물',k:'면적(전용)',ok:false,v:A.supply.raw});add({id:'B2',lv:'v',cat:'명시사항',t:'전용면적이 없습니다 (공급·계약면적만 있음)',d:A.supply.raw,b:'명시사항 고시 제6조2호 (전용면적 필수, 공급·계약면적은 함께 표시만 가능)',fine:50,fix:'건축물대장 전유면적을 "전용 48.45㎡"처럼 쓰세요.'});}else miss('면적','B2','전용면적이 없습니다',null,'전용면적을 ㎡로 쓰세요.');}
    else if(!P.area.unit){list.push({g:'매물',k:'면적',ok:false,v:P.area.raw});add({id:'B2a',lv:'v',cat:'명시사항',t:'면적을 ㎡로 표시하지 않았습니다',d:P.area.raw,b:'명시사항 고시 제6조2호 (전용면적, 제곱미터)',fine:50,fix:'"전용 48.45㎡"처럼 ㎡로 쓰세요. 평은 법정 단위가 아닙니다.'});}
    else ok('면적(전용)',P.area.val+'㎡');
  }
  // 가격
  if(P.price==null&&P.dep==null){miss('가격','B3','가격이 없습니다',null,'거래예정금액을 단일가격으로 쓰세요.');}
  else{
    const pv=P.f.price?P.f.price.v:'';
    if(/~|∼|협의|조정\s*가능|부터|이상|선택|또는/.test(pv)||/\d\s*-\s*\d+\s*억/.test(pv)){list.push({g:'매물',k:'가격',ok:false,v:pv});add({id:'B3a',lv:'v',cat:'명시사항',t:'가격을 단일가격으로 표시하지 않았습니다',d:pv,b:'명시사항 고시 제6조3호 · 헌재 2026.8 합헌 결정',fine:50,fix:'범위·"협의" 없이 한 가격만 쓰세요. 분양권은 프리미엄 포함 총액 하나로(문답 Q16).'});}
    else if(/조정|협의|네고/.test(pv)){list.push({g:'매물',k:'가격',ok:'warn',v:pv});add({id:'B3c',lv:'w',cat:'명시사항',t:'가격란에 조정·협의 문구가 붙어 있습니다',d:pv,mark:(pv.match(/조정[^)]*|협의|네고/)||[''])[0],b:'명시사항 고시 제6조3호 (중개 완성 전 거래예정금액을 단일가격으로)',fine:50,fix:'조정된 금액이 있으면 그 금액 하나만 쓰고, 조정 문구는 빼세요.'});}
    else if(P.deal==='월세'&&P.rent==null&&!/월\s*세?\s*[:：]?\s*\d|차임/.test(pv)){list.push({g:'매물',k:'가격',ok:false,v:pv});add({id:'B3d',lv:'v',cat:'명시사항',t:'월세는 보증금과 차임(월세)을 나눠 표시해야 합니다',d:pv,b:'명시사항 고시 제6조3호 (임대차는 보증금과 차임으로 구분)',fine:50,fix:'"보증금 3,000만원 / 월세 150만원"처럼 쓰세요.'});}
    else ok('가격',P.rent!=null?P.dep+'/'+P.rent+'만원':man(P.price));
    const pb=findLine(P,/(?:P|피|프리미엄|확장비|발코니\s*확장비|옵션비|옵션\s*가격)\s*(?:\d[\d,.]*\s*(?:억|천|만원?)?\s*)?(?:별도|불포함|미포함|제외)/);
    if(pb)add({id:'B3e',lv:'v',cat:'명시사항',t:'프리미엄·확장비 등을 "별도"로 두어 단일가격이 아닙니다',d:pb.text.trim(),mark:pb.hit,b:'명시사항 고시 제6조3호 · 국토부 문답(분양권: 프리미엄·확장비 포함 최종가격) · 헌재 2022헌마1689',fine:50,fix:'"매매 4억(분양가 3.5억, P 3천, 확장비 2천)"처럼 모두 더한 최종가격 하나를 쓰세요.'});
    const adj=findLine(P,/조정\s*(?:많이|가능|해드|협의)|가격\s*협의|네고/);
    if(adj&&adj.line!==(P.f.price&&P.f.price.line))add({id:'B3b',lv:'r',cat:'명시사항',t:'가격 조정 문구',d:adj.text.trim(),mark:adj.hit,b:'명시사항 고시 제6조3호 (단일가격 원칙)',fix:'조정 가능하면 조정된 가격을 단일가격으로 올리세요.'});
  }
  // 종류
  const uv=P.f.use?P.f.use.v:'';
  if(!uv&&T!=='land'){const g=/(공동주택|단독주택|다세대|연립|아파트|오피스텔|근린생활시설|업무시설|다가구)/.exec(t);if(g)ok('중개대상물 종류',g[0],true);else miss('중개대상물 종류','B4','중개대상물 종류(건축물 용도)가 없습니다',null,'건축물대장 용도대로 쓰세요. 예) 공동주택, 제2종 근린생활시설');}
  else if(uv)ok('중개대상물 종류',uv);
  const tNoFee=P.lines.filter(l=>!/관리비/.test(l)).join('\n');
  if(/미등기|보존\s*등기\s*전/.test(tNoFee)&&!/미등기\s*건물/.test(tNoFee))add({id:'B4a',lv:'v',cat:'명시사항',t:'미등기 건물이면 종류에 "미등기건물"로 표시해야 합니다',b:'명시사항 고시 제6조4호',fine:50,fix:'종류를 "미등기건물"로 쓰고 허가 용도를 병기하세요.'});
  // 거래형태
  if(!P.deal)miss('거래형태','B5','거래형태가 없습니다',null,'매매/전세/월세로 쓰세요.');
  /* 거래형태 칸(월세)과 상세설명("…전세입니다")이 다름 — 다른 매물 문구를 고쳐 쓰다 남은 경우가 많음(2.6.96, 148115183) */
  if(P.deal==='월세'||P.deal==='전세'){const ot=P.deal==='월세'?'전세':'월세';const re=new RegExp('(?<!반)'+ot+'\\s*(?:입니다|이에요|예요|매물(?!도)|물건(?!도)|드립니다|놓습니다|나왔)');
    const hl=P.lines.map((l,i)=>({l,i})).find(z=>!/\t/.test(z.l)&&re.test(z.l));
    if(hl)add({id:'D5m',lv:'w',cat:'불일치',t:'거래형태가 칸('+P.deal+')과 설명글('+ot+')에서 다릅니다',d:'거래형태 칸: '+P.deal+' / 매물특징·상세설명: '+hl.l.trim(),mark:(hl.l.match(re)||[''])[0],b:'명시사항 고시 제6조5호(거래형태 — 임대차는 전세·월세 구분) · 부당광고 고시 제6조(사실과 다른 표시)',fine:300,fix:'매물특징(한 줄 소개)이나 상세설명의 "'+ot+'"를 실제 거래형태("'+P.deal+'")로 고치세요. 부동산뱅크는 매물특징을 매물 브리핑 맨 위에 굵게 보여 주고, 네이버에서도 매물 한 줄 소개로 나옵니다.'});}
  else if(P.deal==='임대')add({id:'B5a',lv:'v',cat:'명시사항',t:'임대차는 전세·월세로 구분해야 합니다',b:'명시사항 고시 제6조5호',fine:50,fix:'"전세" 또는 "월세"로 쓰세요.'});
  else ok('거래형태',P.deal);
  if(T==='land'){
    const JM=/(?:^|[\s(:：,])(전|답|과수원|목장용지|임야|광천지|염전|대|공장용지|학교용지|주차장|주유소용지|창고용지|도로|철도용지|제방|하천|구거|유지|양어장|수도용지|공원|체육용지|유원지|종교용지|사적지|묘지|잡종지)(?=$|[\s),/])/;
    const jm=(uv&&JM.exec(' '+uv+' '))||JM.exec(t);
    if(jm)list.push({g:'매물',k:'중개대상물 종류(지목)',ok:true,v:jm[1]});else{list.push({g:'매물',k:'중개대상물 종류(지목)',ok:false,v:uv});add({id:'B4L',lv:'v',cat:'명시사항',t:'토지의 지목이 없습니다',d:uv,b:'명시사항 고시 제5조4호 (토지대장 지목으로 구분)',fine:50,fix:'토지대장의 지목을 그대로 쓰세요. 예) 대, 전, 답, 임야'});}
  }
  else{
    // 총 층수
    if(!P.floor.total&&!P.floor.noAbove)miss('총 층수','B6','총 층수가 없습니다',null,'건축물대장의 총 층수를 쓰세요.');else ok('총 층수',P.floor.noAbove?'총 0층 — 지상층 없는 지하 건물':P.floor.total+'층');
    if(P.floor.noAbove&&!/지상\s*층\s*(?:이\s*)?없|지상\s*0\s*층|지하\s*(?:\d+\s*층\s*)?(?:단층|전용|건물)/.test(t))add({id:'B6u',lv:'r',cat:'명시사항',t:'총층 0 — 지상층이 없다는 것을 상세설명에 함께 쓰면 좋습니다',d:'해당층 '+P.floor.cur+' / 총층 0',b:'명시사항 고시 제6조6호 (건축물대장에 기재된 총 층수) · 건축법 시행령 제119조①9호 (지하층은 층수에 넣지 않음)',fix:'대장이 지상 0층·지하 1층이면 총층 0이 대장 그대로입니다(등록 화면이 0을 받지 않으면 총층에 지하 층수를 넣습니다). 어느 쪽이든 소비자가 오해하지 않게 상세설명에 "지상층 없는 지하 1층 건물(건축물대장 지상 0층·지하 1층)"처럼 함께 쓰세요.'});
    // 입주가능일
    const mv=P.move||'';
    if(!mv)miss('입주가능일','B7','입주가능일이 없습니다',null,'"즉시입주" 또는 날짜, "1월 중순"처럼 쓰세요.');
    else if(!/즉시|\d{1,2}\s*월\s*(?:초순|중순|하순|초|중|말)|(?:19|20)?\d{2}\s*[.\-\/년]\s*\d{1,2}\s*[.\-\/월]\s*\d{1,2}|\d{1,2}\s*월\s*\d{1,2}\s*일|\d{1,2}\s*월/.test(mv)){list.push({g:'매물',k:'입주가능일',ok:false,v:mv});add({id:'B7a',lv:'v',cat:'명시사항',t:'입주가능일을 "협의" 등으로만 적었습니다',d:mv,b:'명시사항 고시 제6조7호 (세부 날짜·즉시입주·초/중/하순)',fine:50,fix:'"즉시입주(협의 가능)" 또는 "2027년 2월 중순"처럼 쓰세요.'});}
    else if(!/즉시|\d{1,2}\s*월\s*(?:초순|중순|하순)|(?:19|20)?\d{2}\s*[.\-\/년]\s*\d{1,2}\s*[.\-\/월]\s*\d{1,2}|\d{1,2}\s*월\s*\d{1,2}\s*일/.test(mv)){const half=/\d{1,2}\s*월\s*(?:초|중|말)/.test(mv);list.push({g:'매물',k:'입주가능일',ok:half?'warn':false,v:mv});add(half?{id:'B7b',lv:'w',cat:'명시사항',t:'입주가능일을 "초·중·말"로 적었습니다 — 고시 표현은 초순·중순·하순',d:mv,b:'명시사항 고시 제6조7호 (세부 날짜, 조정 가능하면 그 달의 초순·중순·하순) — "월 중"은 "그 달 안"으로도 읽혀 판단이 갈립니다',fine:50,fix:'"2027년 2월 중순"처럼 초순·중순·하순으로 쓰세요.'}:{id:'B7b',lv:'v',cat:'명시사항',t:'입주가능일을 월까지만 적었습니다',d:mv,b:'명시사항 고시 제6조7호 (세부 날짜 또는 즉시입주, 조정 가능하면 그 달의 초순·중순·하순까지 — 월만 쓰는 방법은 없음)',fine:50,fix:'"2027.02.15" 같은 날짜나 "2027년 2월 중순"처럼 쓰세요. 바로 들어올 수 있으면 "즉시입주"라고 쓰세요.'});}
    else ok('입주가능일',mv);
    // 방·욕실
    const r=P.rooms;
    if(RESI){
      if(r.r==null||(r.b==null&&!r.bShared))miss('방 수·욕실 수','B8','방 수·욕실 수가 없습니다',null,'"방 2 / 욕실 1"처럼 쓰세요.');
      else{
        if(!P.whole&&r.b!=null&&(r.b>6||r.b>r.r+2)){list.push({g:'매물',k:'방 수·욕실 수',ok:'warn',v:r.r+' / '+r.b});add({id:'B8x',lv:'w',cat:'명시사항',t:'욕실 수 '+r.b+'개 — 입력 오류로 보입니다',d:(P.f.rooms?P.f.rooms.v:''),mark:String(r.b),b:'명시사항 고시 제6조8호 (건축물 현황도로 확인한 수) — 오기는 명시사항 위반, 거짓 판단 시 300만원',fine:50,fix:'건축물 현황도를 보고 실제 욕실 수로 고치세요.'});}
        else ok('방 수·욕실 수',r.r+' / '+(r.b!=null?r.b:'공용'));
      }
    }else{
      /* 2.6.91: 부동산뱅크는 욕실(화장실)수가 필수 칸인데 상가건물 매물 화면에는 이 칸을 보여 주지 않음(148106876: 등록 2개, 화면 없음) — 없다고 단정하지 않고 확인으로 */
      if(r.b==null&&!r.bShared&&/^(거래유형|매매가|보증금)\t/m.test(t)){list.push({g:'매물',k:'화장실 수',ok:'warn',v:'화면에 안 보임'});add({id:'B8b',lv:'w',cat:'명시사항',t:'화장실 수가 매물 화면에 보이지 않습니다 — 등록 칸 확인',b:'명시사항 고시 제6조8호 (비주택은 방 수만 생략 가능)'+(P.whole?' · 감시센터 문답(건물 전체 매매는 건물 전체 화장실 수)':'')+' · 국토부 관리비 문답 10(플랫폼 칸에 안 나오면 상세설명에 표시)',fix:/^정보제공\t/m.test(t)?'네이버 매물 화면에 욕실(화장실) 수가 없습니다. 매물을 올린 프로그램의 욕실(화장실)수 칸을 채웠는지 확인하세요. 칸이 없거나 채워도 화면에 안 나오면 상세설명에 "화장실 '+(P.whole?'총 ○개(건물 전체)':'○개(전용 ○ / 공용 ○)')+'"를 쓰세요. 그러면 이 확인은 사라집니다.':'부동산뱅크 자체 매물 화면은 상가건물·빌딩 등에서 욕실(화장실)수 칸 값을 보여 주지 않습니다(네이버로 보낸 매물 화면에는 나옵니다 — 2026.12.18 확인). 등록 화면 욕실(화장실)수에 넣은 숫자가 '+(P.whole?'건물 전체 화장실 수':'실제 사용할 수 있는 화장실 수')+'와 맞는지 확인하세요. 화면에도 보이게 하려면 매물 브리핑에 "화장실 '+(P.whole?'총 ○개(건물 전체)':'○개(전용 ○ / 공용 ○)')+'"를 함께 쓰세요. 그러면 이 확인은 사라집니다.'});}
      else if(r.b==null&&!r.bShared&&P.whole){list.push({g:'매물',k:'화장실 수',ok:'warn',v:''});add({id:'B8b',lv:'w',cat:'명시사항',t:'건물 전체 화장실 수를 적으세요',b:'명시사항 고시 제6조8호 · 감시센터 문답(상가건물 전체 매매는 건물 전체 화장실 수 기재)',fine:50,fix:'건축물 현황도로 확인한 건물 전체 화장실 수를 쓰세요. 예) "화장실 층별 2개, 총 8개"'});}
      else if(r.b==null&&!r.bShared){list.push({g:'매물',k:'화장실 수',ok:false,v:''});add({id:'B8b',lv:'v',cat:'명시사항',t:'상가·사무실도 화장실 수를 적어야 합니다',b:'명시사항 고시 제6조8호 (비주택은 방 수만 생략 가능) · 현장 과태료 사례',fine:50,fix:'호실 안에 없으면 공용화장실 수를 쓰세요. 예) "전용 0 / 공용 남녀 각 1(3층)" — 문답 Q21'});}
      else if(r.b===0&&!r.bShared){ok('화장실 수','0',true);add({id:'B8c',lv:'w',cat:'명시사항',t:'화장실 "0개" — 공용화장실을 적으세요',b:'국토부 문답 Q21 (공용화장실 개수 기재) · 현장 과태료 사례',fine:50,fix:'상세설명에 "전용 0 / 공용 남녀 각 1(3층)"처럼 공용화장실을 함께 쓰세요.'});}
      else ok('화장실 수',r.bShared?'공용':String(r.b));
    }
    // 사용승인일
    if(!P.appr&&P.presale){list.push({g:'매물',k:'사용승인일',ok:'na',v:'분양권(준공 전)'});add({id:'B9p',lv:'r',cat:'명시사항',t:'분양권 — 사용승인 전이면 입주 예정 시기를 적으세요',b:'명시사항 고시 제6조9호 (사용승인일) — 준공 전 분양권은 승인일이 없으므로 입주 예정 시기를 밝히는 것이 안전',fix:'"2027년 3월 입주 예정(사용승인 전)"처럼 쓰세요.'});}
    else if(!P.appr)miss('사용승인일','B9','사용승인일(사용검사·준공인가일)이 없습니다',null,'"사용승인일 2021.03.15"처럼 쓰세요.');
    else{ok('사용승인일',P.appr.y+(P.appr.m?'.'+String(P.appr.m).padStart(2,'0'):'')+(P.appr.d?'.'+String(P.appr.d).padStart(2,'0'):''),P.appr.prec!=='d');
      if(P.appr.prec!=='d'&&!P.presale)add({id:'B9a',lv:'r',cat:'명시사항',t:'사용승인일을 연·월까지만 적었습니다',b:'명시사항 고시 제6조9호 (정확한 날짜) · 문답 Q22',fix:'건축물대장에서 일자까지 확인해 쓰세요(확인 불가 시에만 연·월 허용).'});
      if(/준공\s*년월|준공\s*연도/.test(P.apprLabel||''))add({id:'B9b',lv:'r',cat:'명시사항',t:'"준공년월"은 법적 용어가 아닙니다',b:'국토부 문답 Q22',fix:'"사용승인일"로 쓰세요.'});
    }
    // 주차
    const pk=P.park;
    const pkNo=/주차\s*[:：]?\s*(?:불가|불가능|없음|안\s*됨|X)/.test(t);
    /* "주차 불가(능)·없음"만 있으면 0대로 봄 — 대장에 주차장이 없어 불가능을 고른 것(당근은 불가능이면 숫자 칸이 없음). 대장에 주차대수가 있으면 대장 대조(R6)가 잡음 (2.6.156 대표 12.24 "불가능이 맞아") */
    if((!pk||(pk.total==null&&pk.per==null))&&pkNo){list.push({g:'매물',k:'주차대수',ok:true,v:'불가(0대로 봄)'});P.park=Object.assign({},pk||{},{total:0,raw:(pk&&pk.raw)||'주차 불가',byNo:true});}
    else if(!pk||(pk.total==null&&pk.per==null)){list.push({g:'매물',k:'주차대수',ok:false,v:pk?pk.raw:''});add({id:'B10',lv:'v',cat:'명시사항',t:'광고 화면에 주차대수(숫자)가 나오지 않습니다',d:pk&&pk.raw?'주차 "'+pk.raw+'"만 있고 숫자가 없습니다':'매물 화면에 주차대수가 보이지 않습니다 — 등록 때 칸을 비웠거나, 0대(주차 불가)로 넣은 경우입니다. 부동산뱅크는 0대·불가능이면 화면에 주차 칸을 아예 보여 주지 않습니다',b:'명시사항 고시 제6조10호 (건축물대장상 총 주차대수 또는 세대당 주차대수) — 등록 칸이든 상세설명이든 광고 화면에 숫자로 보이면 됩니다',fine:50,fix:(T==='biz'||T==='office'?'상가·사무실은 건물 표제부 주차장 칸이 비어 있으면 총괄표제부(단지 전체) 주차장 칸을 보세요 — 단지내상가는 보통 거기에 단지 전체 대수가 있습니다. 그 숫자를 총 주차대수 칸에 넣고, 상가가 실제로 쓸 수 없으면 매물 브리핑에 "주차대수 ○대(건축물대장 총괄표제부·단지 전체), 상가 이용 주차 불가"처럼 함께 쓰세요. 총괄표제부에도 없을 때만(0대) 등록 칸 0은 화면에 안 나오니 브리핑에 "주차 0대(건축물대장상 주차장 없음)"라고 쓰세요. ':'')+'상세설명에 따로 쓸 필요 없이, 매물 등록(수정) 화면의 "총 주차대수"와 "세대당 주차대수" 칸에 건축물대장 숫자를 넣으세요. 부동산뱅크는 두 칸을 모두 넣어야 네이버에도 그 값이 나오고, 하나만 넣거나 비우면 네이버 단지정보 값이 대신 나와 대장과 다를 수 있습니다. 건축물대장에 주차장이 없으면(0대) 총 주차대수 0, 세대당 주차대수 0을 넣으세요 — 총 주차대수 0은 화면에 "-"로 보이지만 세대당 0은 "세대당 0대"로 보입니다. 세대당 칸이 없는 매물 종류(상가 등)는 상세설명에 "주차 0대(건축물대장상 주차장 없음)"라고 쓰세요. "가능", "100%"만으로는 부족합니다.'});}
    else{ok('주차대수',(pk.total!=null?'총 '+pk.total+'대':'')+(pk.per!=null?' (세대당 '+pk.per+'대)':''));
      /* 설명에 "주차 0대(건축물대장)"·"건축물대장 0대"처럼 대장 숫자를 직접 적었는데 주차대수 칸 숫자가 다르면 — 칸이 대장 숫자가 아님이 광고 안에서 확실하므로 위반
         (고시 6조10호: 주차대수는 건축물대장상 숫자, 실제 사용 대수가 다르면 "함께" 표시) */
      const lm=t.match(/주차[^\n\d]{0,12}?(\d+)\s*대\s*\(\s*(?:건축물\s*)?대장\s*(?:상|기준)?\s*\)/)||t.match(/(?:건축물\s*)?대장\s*(?:상|기준)?\s*(?:총\s*)?(?:주차\s*(?:대수)?\s*)?[:：]?\s*(\d+)\s*대/);
      /* 설명에 실제 대수까지 함께 밝혔으면(광고 전체로 보면 둘 다 표시) 위반 소지, 설명 없이 숫자만 엇갈리면 위반 */
      const lmLine=lm?((P.lines||[]).find(l=>l.indexOf(lm[0])>=0)||lm[0]):'';const expl=!!lm&&(new RegExp('(?<![\\d.])'+pk.total+'\\s*대').test(lmLine.replace(lm[0],' '))||/실제\s*(?:사용|주차)|주변\s*(?:\d+\s*대\s*)?주차|인근\s*주차|노상\s*주차/.test(lmLine));
      if(lm&&pk.total!=null&&+lm[1]!==pk.total&&!/대장/.test(pk.raw||''))add({id:'B10d',lv:expl?'w':'v',cat:'명시사항',t:expl?'주차대수 칸('+pk.total+'대)이 건축물대장 숫자('+lm[1]+'대)가 아닙니다 — 실제 대수는 설명에 있으니 칸을 대장 숫자로 고치세요':'주차대수 칸에 건축물대장 숫자가 아닌 '+pk.total+'대를 적었습니다 (설명에는 건축물대장 '+lm[1]+'대)',d:'주차대수 칸 "'+(pk.raw||pk.total+'대')+'" / 설명 "'+lm[0].trim()+'"',mark:lm[0],b:'명시사항 고시 제6조10호 — 주차대수는 건축물대장상 주차대수(또는 세대당)를 표시하고, 실제 사용 가능한 대수가 다르면 그 대수를 "함께" 표시',fine:50,
        fix:'주차대수 칸에는 건축물대장 숫자('+lm[1]+'대)를 넣고, 실제로 세울 수 있는 대수는 설명에 "건축물대장 '+lm[1]+'대, 실제 '+pk.total+'대 주차 가능"처럼 함께 쓰세요.'+(+lm[1]===0?' 당근은 주차 "가능"을 고르고 총 0대를 넣거나, "불가능"을 고르고 설명에 위 문구를 쓰면 됩니다.':'')});}
    // 관리비
    const fe=P.fee;
    if(!fe){if(T==='house'){list.push({g:'매물',k:'관리비',ok:'warn',v:''});add({id:'B11d',lv:'w',cat:'명시사항',t:'단독주택 관리비 표시를 확인하세요',b:'명시사항 고시 제6조11호 · 국토부 문답 Q24 (사용료 외 별도 관리비가 없으면 생략 가능)',fine:50,fix:'별도 관리비가 있으면 금액을 쓰고, 없으면 "관리비 없음(사용료 실비)"이라고 쓰세요.'});}else if(RESI&&P.whole&&(P.deal==='매매'||P.deal==='교환')){list.push({g:'매물',k:'관리비',ok:'warn',v:''});add({id:'B11w',lv:'w',cat:'명시사항',t:'건물 전체 매매 — 관리비 부과 현황을 적으세요',b:'명시사항 고시 제6조11호 (주택 관리비 월 평균액) · 감시센터 관리비 문답 10(모르면 사유 표시)',fine:50,fix:'세대별 관리비 부과 현황(예: "세대당 월 5만원, 공용전기·청소 포함")이나 확인할 수 없는 사유를 쓰세요.'});}
    else if(RESI)miss('관리비','B11','관리비가 없습니다','명시사항 고시 제6조11호 (주택·준주택 필수)','관리비 월액과 포함 항목을 쓰세요. 없으면 "관리비 없음".');else list.push({g:'매물',k:'관리비',ok:'na',v:'비주택 생략 가능'});}
    else{
      if(fe.won==null&&!/없음/.test(fe.raw)){
        const wc=fe.raw+' '+feeCtxAll(P)+' '+(P.feeCtx||'');
        const why=/미고지|미제시|고지\s*(?:안|않)|확인\s*(?:불가|어려|안\s*됨)|확인할\s*수\s*없|신축|미등기|임대인\s*(?:미|비)공개|가목의?\s*단독주택|오피스텔\s*(?:제외|외)\s*상가/.test(wc);
        if(why){
          /* 관리비 표시를 안 해도 되는 경우(국토부 가이드라인·감시센터 안내): 단독주택(별표1 제1호 가목), 오피스텔 제외 상가건물, 미등기·신축 등 — "확인 불가(사유)"로 표시 */
          const rs=/가목의?\s*단독주택|단독주택에\s*해당하여/.test(wc)?'house':/오피스텔\s*(?:제외|외)\s*상가/.test(wc)?'store':/미등기|신축/.test(wc)?'new':'';
          const fit=rs==='house'?T==='house':rs==='store'?!RESI:rs==='new';
          const rl=(wc.match(/(?:확인\s*불가\s*)?사유\s*[:：]\s*([^/\n)]{4,60})/)||[])[1];
          const fx=rs==='house'?'건축물대장 주용도가 "단독주택"(다가구·다중주택이 아닌 별표1 제1호 가목)이면 이대로 괜찮습니다. 대장 사본을 보관해 두세요.':rs==='store'?'오피스텔이 아닌 상가 건물이면 이대로 괜찮습니다.':rs==='new'?'미등기·신축이라 관리비 내역을 알 수 없다는 근거(분양계약서·사용승인 전 확인 등)를 보관하세요.':'임대인 미고지 등 사유를 뒷받침할 매물의뢰서·문자 등 증빙을 보관하세요.';
          const hasWhy=!!rs||/해당하여\s*중개사가?\s*미기재|미고지|미제시|고지\s*(?:안|않)|임대인|의뢰인|사유\s*[:：]?\s*[가-힣]{2,}/.test(wc);
          list.push({g:'매물',k:'관리비',ok:fit?true:'warn',v:fe.raw});
          if(!hasWhy)add({id:'B11e',lv:'w',cat:'명시사항',t:'관리비 "확인 불가"만 있고 사유가 보이지 않습니다',d:fe.raw,b:'명시사항 고시 제6조11호 · 국토부 관리비 가이드라인·감시센터 안내("관리비 확인 불가(사유)"로 표시) · 관리비 문답 10',fine:50,fix:'확인할 수 없는 사유를 함께 쓰세요. 예) "관리비 확인 불가('+(T==='house'?'건축법 시행령 별표1 제1호 가목의 단독주택':RESI?'임대인 미고지':'오피스텔 제외 상가건물')+')". 플랫폼 팝업(상세보기)에 사유가 나오면 괜찮습니다.'});
          else if(!fit&&RESI)add({id:'B11e',lv:'r',cat:'명시사항',t:fit?'관리비 확인 불가 사유를 표시했습니다 (표시 생략이 허용되는 경우)':'관리비를 확인할 수 없는 사유를 적었습니다',d:rl&&fe.raw.indexOf(rl.trim())<0?fe.raw+' — 사유: '+rl.trim():fe.raw,b:'명시사항 고시 제6조11호 · 국토부 관리비 가이드라인·감시센터 안내(단독주택(가목)·오피스텔 제외 상가건물·미등기·신축 등은 "관리비 확인 불가(사유)" 표시) · 관리비 문답 10',fix:fx});}
        else if(T==='biz'){list.push({g:'매물',k:'관리비',ok:'na',v:fe.raw});add({id:'B11a',lv:'r',cat:'명시사항',t:'관리비란에 금액이 없습니다',d:fe.raw,b:'명시사항 고시 제6조11호 단서 (주택·준주택 외 건축물은 관리비 생략 가능)',fix:'표시한다면 월 금액과 포함 항목을 숫자로 쓰세요. "문의"보다 금액이 분쟁을 줄입니다.'});}
        else{list.push({g:'매물',k:'관리비',ok:false,v:fe.raw});add({id:'B11a',lv:'v',cat:'명시사항',t:'관리비 금액이 없습니다',d:fe.raw,b:'명시사항 고시 제6조11호',fine:50,fix:'월 평균액 또는 정액을 숫자로 쓰세요. 임대인이 알려주지 않았으면 "임대인 미고지"처럼 사유를 적으세요(관리비 문답 10).'});}
      }
      else{
        const n=Object.keys(fe.amounts).length,sum=Object.values(fe.amounts).reduce((x,y)=>x+y,0);
        const its=fe.items.length?fe.items:[];const itemsTxt=its.length?' ('+its.join('·')+' 포함)':'';
        const GL='명시사항 고시 제6조11호 · 국토부 관리비 세부내역 가이드라인(2023.9, 과태료 2024.4.1~)';
        ok('관리비',(fe.won!=null?fe.won.toLocaleString()+'원':fe.raw)+(fe.flat?' 정액':fe.nonflat?' 부과':'')+(fe.basis?' · '+fe.basis:'')+itemsTxt,RESI&&fe.won>0&&!its.length&&!n);
        const APTK=/아파트|주상복합/.test(P.kindv||'');
        /* 아파트 관리비는 보통 관리규약에 따라 매월 실비로 부과 — "정액"이라고 적었다가 과태료를 받은 현장 사례가 있음 */
        if(RESI&&APTK&&fe.flat&&!fe.nonflat)add({id:'B11k',lv:'w',cat:'명시사항',t:'아파트 관리비를 "정액"으로 적었습니다 — 관리규약에 따라 부과되는지 확인하세요',d:fe.raw,b:GL+' — 정액관리비는 매달 같은 금액을 받는 경우. 아파트처럼 관리규약에 따라 매월 실비로 부과되면 "월평균액(직전 월·최근 3개월·1년) + 포함 비목"으로 적어야 하며, 부과 방식을 사실과 다르게 적어 과태료를 받은 현장 사례가 있음',fine:50,fix:'매달 금액이 달라지면 부과 방식을 "관리규약에 따라 부과"(당근은 "기타 부과")로 바꾸고, "관리비 월평균 25만원(최근 3개월 평균, 관리규약에 따라 부과) — 일반관리비·청소·경비·승강기·전기·수도·난방 포함"처럼 적으세요. 정말 매달 같은 금액(정액)이면 그대로 두세요.'});
        if(RESI&&fe.won>0){
          if(fe.flat&&fe.won>=100000){
            if(n>=2||(n>=1&&Math.abs(sum-fe.won)<=fe.won*0.05)){if(n>=2&&Math.abs(sum-fe.won)>Math.max(2000,fe.won*0.05))add({id:'D11',lv:'w',cat:'불일치',t:'관리비 총액('+fe.won.toLocaleString()+'원)과 비목별 금액 합계('+sum.toLocaleString()+'원)가 다릅니다',d:Object.entries(fe.amounts).map(([k,v])=>k+' '+v.toLocaleString()).join(', '),b:GL+' · 부당광고 고시 제6조②2호(관리비 현저한 차이)',fine:300,fix:'비목별 금액의 합이 총액과 맞도록 고치세요. 실비로 따로 내는 항목은 "전기·가스 실비"처럼 금액 없이 적습니다.'});}
            else if(fe.undisclosed){if(its.length)add({id:'B11f',lv:'r',cat:'명시사항',t:'정액 관리비 10만원 이상 — 의뢰인 미제시로 비목별 금액 생략',d:fe.raw,b:GL+' (의뢰인이 세부내역을 제시하지 않으면 비목별 금액 생략 가능, 사유 표시)',fix:'의뢰인이 내역을 안 준 증빙(매물의뢰서·문자)을 보관하세요.'});else add({id:'B11g',lv:'w',cat:'명시사항',t:'정액 관리비 10만원 이상(의뢰인 미제시) — 포함 비목이라도 적으세요',d:fe.raw,b:GL+' — 가이드라인 예시: "관리비 15만원(정액), 의뢰인 미제시로 비목별 금액 미표시, 일반(공용)·수도·인터넷·기타 포함"',fine:50,fix:'포함되는 비목(일반(공용)관리비·수도료·인터넷 등)과 미포함 비목을 적으세요.'});}
            else add({id:'B11b',lv:'v',cat:'명시사항',t:'정액 관리비 10만원 이상 — 비목별 금액이 없습니다',d:fe.raw+(its.length?' / 포함: '+its.join(', '):''),b:GL+' (가목: 일반(공용)·전기·수도·가스·난방·인터넷·TV·기타로 나눠 금액 표시)',fine:50,fix:(APTK?'아파트처럼 관리규약에 따라 매달 달라지는 관리비라면 정액이 아닙니다(B11k 참고). 정말 정액이라면 ':'')+'"관리비 10만원(일반(공용) 5만원, 수도 2만원, 인터넷 1만원, TV 1만원, 기타 1만원 / 전기·가스·난방 사용량 별도)"처럼 쓰세요. 의뢰인이 내역을 안 주면 그 사유와 포함 비목을 쓰세요.'});
          }
          else if(fe.flat){if(!its.length)add({id:'B11g',lv:'w',cat:'명시사항',t:'정액 관리비 — 포함 비목을 적으세요',d:fe.raw,b:GL+' (나목: 10만원 미만 정액은 금액 + 포함 비목)',fine:50,fix:'"관리비 8만원(정액, 직전 월 기준) — 일반(공용)·수도·인터넷·TV 포함, 전기·가스·난방 미포함"처럼 쓰세요.'});}
          else if(fe.nonflat||fe.basis){
            if(!fe.basis)add({id:'B11h',lv:'w',cat:'명시사항',t:'관리비 기준(직전 월·최근 3개월·1년 평균)이 없습니다',d:fe.raw,b:GL+' (월 평균액: 직전 월, 최근 3개월 또는 1년 평균 — 실비 근거·관리비 기준 명시)',fine:50,fix:'"관리비 월평균 25만원(최근 3개월 평균, 관리규약에 따라 부과)"처럼 쓰세요.'});
            if(!its.length&&fe.undisclosed)add({id:'B11f',lv:'r',cat:'명시사항',t:'관리비 — 의뢰인 미제시 사유를 적었습니다',d:fe.raw,b:'명시사항 고시 제6조11호 · 국토부 관리비 세부내역 가이드라인(2023.9) (사유 표시)',fix:'아는 포함 비목을 적고, 의뢰인이 내역을 안 준 증빙을 보관하세요.'});
            else if(!its.length)add({id:'B11g',lv:'w',cat:'명시사항',t:'관리비에 포함된 비목이 없습니다 — 관리규약에 따라 부과해도 포함 비목은 적어야 합니다',d:fe.raw,b:GL+' 나목 (정액이 아니면 월 평균액을 표시하되, 전기·수도·가스·난방·인터넷·TV 등 비목이 포함되면 그 내용을 표시해야 함 — 금액과 관계없음)',fine:50,fix:'포함 비목을 적으세요. 예) "관리비 월평균 25만원(최근 3개월 평균, 관리규약에 따라 부과) — 전기·수도 포함, 난방·가스 별도". 사용료가 하나도 포함되지 않으면 "일반(공용)관리비만 포함"이라고 쓰세요.'});
          }
          else{
            if(fe.undisclosed){if(!its.length)add({id:'B11f',lv:'r',cat:'명시사항',t:'관리비 — 의뢰인 미제시 사유를 적었습니다',d:fe.raw,b:GL+' (사유 표시, 추정 관리비면 "추정"임을 안내)',fix:'전 세입자 확인 등으로 추정한 금액이면 "추정 관리비"라고 쓰고, 아는 포함 비목을 적으세요. 증빙을 보관하세요.'});}
            else if(fe.won>=100000)add({id:'B11c',lv:'w',cat:'명시사항',t:'관리비 10만원 이상 — 부과 방식·포함 비목을 확인하세요',d:fe.raw,b:GL+' 가·나목',fine:50,fix:'정액이면 비목별 금액을, 관리규약·사용량 부과면 "최근 3개월 평균 28만원(공용·전기·수도·난방 포함)"처럼 기준과 포함 비목을 쓰세요.'});
            else if(!its.length)add({id:'B11g',lv:'w',cat:'명시사항',t:'관리비 부과 방식과 포함 비목을 적으세요',d:fe.raw,b:GL+' 나목',fine:50,fix:'"관리비 5만원(정액) — 일반(공용)·수도 포함" 또는 "월평균 5만원(최근 3개월) — 공용관리비 포함"처럼 쓰세요.'});
          }
          if(fe.estimated&&!fe.undisclosed)add({id:'B11i',lv:'r',cat:'명시사항',t:'추정 관리비 — 추정한 근거를 함께 적으세요',d:fe.raw,b:GL+' (의뢰인 미제시로 전 세입자 확인 등으로 추정한 경우 그 사실을 안내)',fix:'"의뢰인 미제시로 전 세입자 확인 내용 기준 추정 관리비"처럼 쓰세요.'});
        }
        else if(T==='biz'&&fe.won>=100000&&!its.length&&!n)add({id:'B11c',lv:'r',cat:'명시사항',t:'관리비 10만원 이상 — 포함 항목을 적으면 좋습니다',d:fe.raw,b:'명시사항 고시 제6조11호 단서 (주택·준주택 외 건축물은 관리비 표시 생략 가능)',fix:'표시한다면 포함 항목(공용관리비·전기·수도 등)을 함께 쓰세요.'});
      }
    }
    // 방향
    if(!P.dir)miss('방향','B12','방향이 없습니다',null,'"남향(거실 기준)"처럼 8방위와 기준을 쓰세요.');
    else if(!P.dirBasis){list.push({g:'매물',k:'방향',ok:false,v:P.f.dir.v});add({id:'B12a',lv:'v',cat:'명시사항',t:'방향의 기준이 없습니다',d:P.f.dir.v,b:'명시사항 고시 제6조12호 (기준을 함께 표시)',fine:50,fix:T==='biz'?'상가는 "남향(주된 출입구 기준)"처럼 쓰세요.':'"남향(거실 기준)"처럼 쓰세요.'});}
    else{ok('방향',P.f.dir.v);if(T==='biz'&&!P.dirBasisBiz&&!P.mixed&&P.rooms.r==null)add({id:'B12b',lv:'r',cat:'명시사항',t:'상가·사무실 방향은 주된 출입구 기준입니다',d:P.f.dir.v,b:'명시사항 고시 제6조12호',fix:'"○향(주된 출입구 기준)"으로 쓰세요.'});}
  }

  /* ---- C. 부당한 표시·광고 ---- */
  // C3 최상급·단정: 매물에 대한 사실 주장(최저가·유일·업계 1위·확정 수익·무조건 대출 등)만 위반 소지.
  // "최고·최상" 같은 주관적 과장, 사무소 소개 문장("○○ 최고의 매물 보유")은 권고 — 법 제18조의2④는 중개대상물 표시·광고에 대한 규정
  const c3=hits=>{
    const OFF=/보유|중개\s*법인|공인\s*중개사|중개\s*사무소|부동산\s*(?:사무소|중개)|저희|당사|상담|친절|고객|서비스|최선|노력|책임\s*중개|전문\s*중개|경력|노하우|만족|신뢰/;
    const STRONG=/최저가|유일(?!무이)|넘버\s*원|No\.?\s*1|업계\s*1\s*위|확정\s*수익|무조건\s*(?:대출|수익|가능|보장|입주|당첨|상승|오름)/;
    const COND=h=>{const sg=segOf(h.text,h.hit);return /컨디션|상태|관리|수리|교체|리모델링|인테리어|도배|장판|깨끗/.test(sg)&&!/수익|가격|시세|입지|투자|위치|조건|요충지|가치/.test(sg);}; /* "보일러 모두 교체로 내부 컨디션 최상"은 상태 설명(2.6.115) */
    hits=hits.filter(h=>STRONG.test(h.text)||OFF.test(h.text)||!COND(h));if(!hits.length)return;
    const prop=hits.filter(h=>!OFF.test(h.text)),strong=prop.filter(h=>STRONG.test(h.text)),office=hits.filter(h=>OFF.test(h.text));
    const one=(xs,o)=>add(Object.assign({id:'C3',cat:'부당광고',d:xs[0].text.trim(),mark:xs[0].hit,more:xs.length-1},o));
    if(strong.length)one(strong,{lv:'w',t:'근거 없는 최상급·단정 표현',b:'법 제18조의2④2호(중개대상물 내용을 사실과 다르게·과장되게 하는 광고) · 부당광고 고시 제4조① · 표시광고법 제3조 — "최저가·유일·업계 1위·확정 수익·무조건 대출"은 사실 주장이라 근거가 없으면 거짓·과장이 됩니다',fine:300,fix:'근거(가격 비교·실거래가·대출 승인 등)가 없으면 빼세요. 예) "주변 시세 대비 저렴" 대신 실제 가격만, "무조건 대출" 대신 "대출 가능 여부는 은행 확인 필요"'});
    /* 대표 원칙(2026.12.11): "부천 최고의 다량의 매물 보유"·"최상의 보금자리" 같은 가벼운 과장은 잡지 않음 — 사실 주장(최저가·유일·1위·확정 수익·무조건)만 알림(2.6.116) */
    else if(false&&prop.length)one(prop,{lv:'r',t:'주관적인 과장 표현("최고·최상" 등)',b:'표시광고법 제3조 — 객관적 근거 없이 쓰면 과장 소지. 공인중개사법 명시사항·부당광고 고시에 바로 해당하는 유형은 아님',fix:'꼭 고칠 필요는 없지만, 사실(채광·층·리모델링 연도 등)로 바꿔 쓰면 더 안전합니다.'});
    else if(false)one(office,{lv:'r',t:'사무소 소개에 최상급 표현',b:'공인중개사법 과태료 대상(제18조의2 중개대상물 표시·광고)은 아님 · 표시광고법 제3조 — 근거 없이 "최고·1위"를 쓰면 과장 광고가 될 수 있음',fix:'바꾸지 않아도 검수 결과에는 영향이 없습니다. 바꾸려면 예) "○○ 지역 매물을 다수 보유하고 있으며"'});
  };
  for(const k of KW){
    if(k.skipIf&&k.skipIf.test(t))continue;
    if(k.onlyIfUseNot&&k.onlyIfUseNot.test(uv))continue;
    const hits=k.cx?(()=>{const h=scanCx(P,k.re,k.cx);return h?[h]:[];})():findAllLines(P,k.re);
    if(k.keep){for(let q=hits.length-1;q>=0;q--)if(!k.keep(hits[q],P))hits.splice(q,1);}
    if(!hits.length)continue;
    if(k.id==='C3'){c3(hits);continue;}
    add({id:k.id,lv:k.lv,cat:'부당광고',t:k.t,d:hits[0].text.trim(),mark:hits[0].hit,more:hits.length-1,b:k.b,fine:k.fine,fix:k.fix});
  }
  // 역세권 + 도보 — "역세권"만 쓰고 도보시간을 안 쓴 건 위반 아님(규정 없음). 적어 둔 도보시간이 길거나(15분·1km 이상) 차·버스로 가야 하는데 "역세권"이라고 한 경우만 알림(2.6.115)
  {const sts=findAllLines(P,/(?:초|더블|트리플|쿼드)?\s*역세권|역\s*(?:인접|바로\s*앞)/);
    for(const st of sts){const ctx=st.text+' '+String(P.lines[st.line+1]||'');
      const mm=[...ctx.matchAll(/도보\s*(?:약\s*)?(\d+)\s*분|도보\s*(?:약\s*)?([\d,.]+)\s*(k?m)\b|([\d,.]+)\s*(k?m)\s*\(?\s*도보/g)].map(m=>m[1]?{min:+m[1],raw:m[0]}:{m:parseFloat(String(m[2]||m[4]).replace(/,/g,''))*(/k/.test(m[3]||m[5])?1000:1),raw:m[0]});
      const far=mm.find(x=>(x.min!=null&&x.min>=15)||(x.m!=null&&x.m>=1000));
      const car=ctx.match(/(?:차량|자차|차로|버스|마을\s*버스|셔틀)\s*(?:로\s*|타고\s*)?(?:약\s*)?\d+\s*분/);
      if(far||car){add({id:'C2',lv:'r',cat:'부당광고',t:'"역세권"이라고 했는데 역까지 '+(far?far.raw.replace(/\s+/g,' '):car[0].replace(/\s+/g,' '))+'입니다',d:st.text.trim(),mark:st.hit,b:'부당광고 고시 제6조② (과장 소지) — 역세권은 보통 역에서 걸어서 가까운 곳(약 500m 안팎)을 말함',fix:'"역세권" 대신 실제 거리만 쓰세요. 예) "○○역 도보 18분", "○○역 마을버스 5분".'});break;}}}
  // 용도 불일치
  if(false&&P.mixed&&T==='biz')add({id:'B4m',lv:'r',cat:'명시사항',t:'상가주택 — 층별 용도를 적으면 좋습니다',d:uv,b:'명시사항 고시 제6조4호 (건축물대장 용도) · 감시센터 문답(일부 층 거래 시 그 층의 용도)',fix:'"1층 제1종 근린생활시설, 2~3층 단독주택(다가구)"처럼 대장의 층별 용도를 상세설명에 쓰세요.'});
  /* 주택 외 용도를 주거용으로 광고(C6) — 2.6.33 문맥 판단: 위치 설명·건물 이름·부정·다른 사람 이야기·상가주택 설명은 빼고 '이 매물'을 주거용으로 내세운 표현만 */
  const MIX=scanCx(P,/상가\s*주택|점포\s*주택|상가\s*겸\s*주택|주택\s*겸\s*(?:상가|점포)|주상\s*복합(?!\s*아파트)|주인\s*세대/,['loc','neg','term']);
  if(false&&!P.mixed&&MIX&&T==='biz'&&/근린생활|근생/.test(uv))add({id:'B4m',lv:'r',cat:'명시사항',t:'상가주택 — 층별 용도를 적으면 좋습니다',d:MIX.text.trim(),mark:MIX.hit,b:'명시사항 고시 제6조4호 (건축물대장 용도) · 감시센터 문답(일부 층 거래 시 그 층의 용도)',fix:'"1층 제1종 근린생활시설, 2~3층 단독주택(다가구)"처럼 대장의 층별 용도를 상세설명에 쓰세요.'});
  if(!P.mixed&&!MIX&&/근린생활|근생|업무시설|숙박|사무소|공장|창고/.test(uv)&&!/오피스텔/.test(uv)){
    const skipKL=l=>/^(?:매물종류|원룸구분|원룸형태|주택구분|건물명|건물구분|상가구분|단지명|소재지|주소|도로명\s*주소|지번|위치|상호|등록번호|연락처|중개사무소[^\t]*|사무소[^\t]*|대표[^\t]*)\t/.test(l)
      ||/(?:주택|주거\s*(?:용)?)\s*(?:이\s*)?(?:아님|아닙니다|아닌|불가)|전입\s*(?:신고\s*)?(?:불가|안\s*됨|안\s*되|제한|어려)/.test(l); /* 주택 아님·전입 불가를 알리는 줄 */
    const DROP=['loc','name','term','neg','other'];
    const strong=scanCx(P,/원룸|투룸|쓰리룸|1\.5\s*룸|주거용|주거\s*(?:가능|겸용|공간)|가정집|전입|신혼집|살림\s*집|실\s*거주|거주\s*(?:가능|용|하기|최적|추천|목적|공간)|살기\s*(?:좋|편)/,DROP,skipKL);
    let weak=strong?null:scanCx(P,/주택|빌라|아파트|맨션/,DROP,skipKL);
    if(weak&&/상권|배후|수요|유동|고객|손님|세대|가구|단지\s*내|단지\s*상가|입주민|밀집|대단지|둘러|사이|사거리|입구|시장/.test(segOf(weak.text,weak.hit)))weak=null; /* "아파트와 재래시장 상권"은 주변 상권 설명(2.6.116) */const roomKind=/원룸|투룸/.test(P.f.kindv?P.f.kindv.v:'');
    if((strong||weak||roomKind)&&T!=='officetel'){const h=strong||weak||{text:'매물종류: '+P.f.kindv.v,hit:P.f.kindv.v};add({id:'C6',lv:(strong&&/전입|주거용|가정집/.test(strong.hit))?'v':'w',cat:'부당광고',t:'주택 외 용도('+uv+')를 주거용으로 광고',d:h.text.trim(),mark:h.hit,weak:!strong&&!roomKind,b:'부당광고 고시 제6조①·제7조 — 2026 최다 적발 유형',fine:300,fix:'건축물대장 용도대로 쓰고, 주거로 쓸 수 없는 용도면 주거 표현을 빼거나 "제2종 근린생활시설 — 주택 아님(전입·주택담보대출·보증보험 제한 가능)"처럼 제한을 분명히 알리세요. 주변 아파트·건물 이름을 위치 설명으로 쓴 것이면 "○○아파트 앞"처럼 위치임이 드러나게 쓰세요.'});}
  }
  // 생활숙박시설·숙박 + 전입 가능
  if(/생활\s*숙박|레지던스|생숙|숙박\s*시설/.test(t)||/숙박/.test(uv)){const jn=findLine(P,/전입\s*(?:신고\s*)?(?:가능|됨|OK|ok|돼요|되요)/);
    if(jn)add({id:'C25',lv:'v',cat:'부당광고',t:'숙박시설을 "전입 가능"으로 광고',d:jn.text.trim(),mark:jn.hit,b:'부당광고 고시 제6조①·제7조 — 2026.6 생활숙박시설 "전입 가능" 광고 315건 적발',fine:300,fix:'숙박시설은 주거용으로 쓸 수 없다는 점을 그대로 쓰고, 전입·주거 표현을 빼세요.'});}
  // 행위제한을 지나치게 생략 (기만 광고 예시)
  {const rx=findLine(P,/(?:행위|개발|건축)\s*제한\s*(?:있음|있습니다|有|O)|제한\s*사항\s*있음|규제\s*있음/);
    if(rx&&!/용도지역|용도지구|자연녹지|생산녹지|보전|개발제한구역|군사|문화재|상수원|접도|도로\s*없|맹지|건폐율|용적률|층\s*이하/.test(rx.text))add({id:'C26',lv:P.type==='land'?'v':'w',cat:'부당광고',t:'제한 내용을 "있음"으로만 적었습니다'+(P.type==='land'?' (고시 예시와 같은 경우)':''),d:rx.text.trim(),mark:rx.hit,b:'부당광고 고시 제7조② (지나치게 생략된 설명 — 고시 예시: "행위제한 있음"만 표시)',fine:300,fix:'어떤 제한인지 구체적으로 쓰세요. 예) "자연녹지지역, 건폐율 20%, 4층 이하 건축 가능".'});}
  // 평 표기
  const py=findAllLines(P,/\d+(?:\.\d+)?\s*평(?!형)|평형/).filter(x=>!/㎡|m2|m²/.test(x.text));
  if(py.length)add({id:'C16',lv:'r',cat:'부당광고',t:'"평" 단위 사용',d:py[0].text.trim(),mark:py[0].hit,b:'계량에 관한 법률 (비법정단위 사용 금지, ㎡가 법정단위) — 공인중개사법과 별도',fix:'㎡로 쓰세요. 예) "전용 84㎡형"'});
  // 지난 날짜
  const now=new Date();const nowYM=now.getFullYear()*12+now.getMonth()+1;
  const dd=findAllLines(P,/((?:20)?\d{2})\s*년\s*(\d{1,2})\s*월/).filter(x=>/입주|이사|까지|가능|협의|오셔도/.test(x.text)&&!/승인|준공|사용검사|분양|모집|거래일/.test(x.text));
  for(const x of dd){let y=+x.m[1];if(y<100)y+=2000;if(y*12+(+x.m[2])<nowYM){add({id:'C20',lv:'r',cat:'부당광고',t:'이미 지난 날짜가 적혀 있습니다',d:x.text.trim(),mark:x.hit,b:'명시사항 고시 제6조7호 · 오래된 광고 방치 위험',fix:'입주가능일과 문구를 지금 기준으로 고치세요.'});break;}}
  /* 면적 근거 예시: 이 매물의 전용면적·층은 채우고 모르는 값만 ○○ (2.6.164 — 전에는 보기 숫자 66㎡·198.5㎡가 그대로 복사됨) */
  const areaEx=()=>{const e=P.areas&&P.areas.excl,v=e&&e.val>0?e.val:'○○',c=P.floor&&/^\d+$/.test(String(P.floor.cur||''))?P.floor.cur+'층':'○층';return P.partial?'전용 '+v+'㎡ (구분등기 안 된 '+c+' 일부, 실측 기준 / '+c+' 전체 대장면적 ○○㎡)':'전용 '+v+'㎡ (건축물대장 기준)';};
  // 건물·호실 일부 — 면적은 그 부분의 면적(실측·계약서 기준), 전체를 뜻하는 표현과 섞지 않기
  if(P.partial&&T!=='land'){
    ok('일부 물건',P.partial);
    const whole=findLine(P,/(?:\d+\s*층|\d+\s*호)\s*전체|통\s*임대|통\s*으로\s*(?:임대|사용)|전\s*층\s*(?:임대|사용)|단독\s*사용|층\s*전체/);
    if(whole&&!/일부/.test(whole.text))add({id:'B13a',lv:'w',cat:'부당광고',t:'일부 물건인데 "전체·통임대"로 읽히는 표현이 있습니다',d:'표시 '+P.partial+' · 본문 "'+whole.text.trim().slice(0,60)+'"',mark:whole.hit,b:'부당광고 고시 제6조 (사실과 다르게·오인 우려)',fine:0,fix:'실제로 쓰는 범위(예: "1층 일부, 약 1/3 구역")를 한 가지로 맞춰 적으세요.'});
    const ex=A.excl,gr=A.gross;
    if(has(ex)&&has(gr)&&Math.abs(ex.val-gr.val)<=0.05)add({id:'B13c',lv:'w',cat:'명시사항',t:'일부 물건인데 전용면적이 건물 전체 연면적과 같습니다',d:'전용 '+ex.raw+' / 연면적 '+gr.raw,b:'명시사항 고시 제6조2호 · 감시센터 문답(대장으로 확인 어려우면 실측·계약서상 전용면적)',fine:50,fix:'임대하는 부분만의 면적(실측·계약서 기준)을 전용면적에 적으세요.'});
    else if(!has(ex)&&has(gr)&&!out.some(o=>o.id==='B2'))add({id:'B13d',lv:'v',cat:'명시사항',t:'일부 물건인데 그 부분의 전용면적이 없습니다',d:P.partial,b:'명시사항 고시 제6조2호 (전용면적) · 감시센터 문답(실측·계약서상 전용면적 가능)',fine:50,fix:'임대하는 부분의 면적을 실측·계약서 기준으로 "전용 66㎡"처럼 ㎡로 적으세요.'});
    else if(has(ex)&&!/실측|계약서|도면|임대\s*면적\s*기준|대장\s*면적|전유\s*면적/.test(t))add({id:'B13b',lv:'r',cat:'명시사항',t:'일부 물건 — 면적의 근거를 적어 두세요',d:P.partial+' · 전용 '+ex.raw,b:'명시사항 고시 제6조2호 · 감시센터 문답(대장으로 확인 어려우면 실측·계약서상 전용면적)',fix:'예) "'+areaEx()+'"'});
  }
  // 면적을 "약 N㎡"로 — 구분등기 안 된 건물 일부 등은 실측·계약서상 면적을 근거와 함께 정확히
  /* 대지·대지지분·토지·주차장 등 이 매물의 전용면적이 아닌 면적의 "약"은 빼고 판단(2.6.111) · "계약 70.565㎡"의 약은 어림이 아님(2.6.164, 우리가 준 호실별 면적 예시 문구가 걸림) */
  {const am=findAllLines(P,/(?<!계)약\s*[\d,]+(?:\.\d+)?\s*(?:㎡|m²|m2|제곱미터|평)/).find(x=>{const i=x.text.indexOf(x.hit);const pre=x.text.slice(Math.max(0,i-12),i);if(/평$/.test(x.hit.trim())&&/\d(?:\.\d+)?\s*(?:㎡|m²|m2)\s*\)?\s*[-(/,~]?\s*\(?\s*$/.test(x.text.slice(Math.max(0,i-16),i)))return false;
    {const nv=parseFloat(x.hit.replace(/[^\d.]/g,''));const sq=/평/.test(x.hit)?nv*3.3058:nv;const fv=['excl','supply','gross','land'].map(k=>P.areas&&P.areas[k]&&P.areas[k].val).filter(v=>v>0);if(sq>0&&fv.some(v=>Math.abs(sq-v)/v<=0.08))return false;} /* 면적 칸에 정확한 ㎡가 있고 "약"은 그 값을 풀어 쓴 것(2.6.116) */ /* "81.48㎡-약25평"처럼 정확한 ㎡ 옆 평 환산은 어림 표시가 아님 */
    return !/대지|지분|토지|부지|공원|단지|건물\s*전체|연면적|주차장|창고|마당|정원|옥상/.test(pre)||/^(land)$/.test(String(P.type||''));});
   if(am){const m=am.text.match(/(?<!계)약\s*[\d,]+(?:\.\d+)?\s*(?:㎡|m²|m2|제곱미터|평)/);
     add({id:'C27',lv:'r',cat:'명시사항',t:'면적을 "약"으로 적었습니다',d:am.text.trim(),mark:m?m[0]:am.hit,b:'명시사항 고시 제6조2호 (전용면적 ㎡) · 감시센터 문답(대장으로 확인이 어려우면 실측·계약서상 전용면적)',
       fix:'"약" 대신 면적 칸과 같은 숫자에 근거를 붙이세요. 예) "'+areaEx()+'"'});}}
  // 임대면적 in 매매
  if(P.deal==='매매'){const im=findLine(P,/임대\s*면적(?!\s*[(（]\s*전용|\s*\/\s*전용)/);if(im)add({id:'C10',lv:'r',cat:'부당광고',t:'매매 광고에 "임대면적" 용어',d:im.text.trim(),mark:im.hit,b:'용어 오인',fix:'"공급면적"(오피스텔은 "계약면적")으로 쓰세요.'});}

  /* ---- D. 같은 광고 안 불일치 ---- */
  // 가격
  if(P.price!=null&&P.rent==null){
    const PR_RE=/(?:매매\s*가격|매매가|매물\s*가격|매물가|가격|매매)\s*[:：]?\s*(\d[\d.,]*\s*억(?:\s*[\d,.]+\s*(?:천만|천|백만|백|십|만)?)*(?:\s*원)?|(?:\d+\s*[천백십]\s*)+\d*\s*만\s*원?|\d[\d,]{3,}\s*만\s*원?)/;const pr=findAllLines(P,PR_RE,fl); /* "1억1천1백만원"·"5천5백만원"·"1억1천일백만원"도 끝까지 */
    for(const x0 of pr){const nt=hnum(x0.text);const mm=nt.match(PR_RE)||x0.m;const x=Object.assign({},x0,{m:mm});if(OTHER_RE.test(segOf(x.text,x0.m[0])))continue;const v=krw(x.m[1]);if(v&&Math.abs(v-P.price)/P.price>0.005){add({id:'D1',lv:'v',cat:'불일치',t:'광고 안의 가격이 서로 다릅니다',d:'가격란 '+man(P.price)+' / 본문 "'+x.m[1].trim()+'"',mark:x.m[1],b:'부당광고 고시 제6조①1호 (의뢰 가격과 다른 가격) — 300만원',fine:300,fix:'본문 가격을 현재 의뢰 가격으로 고치세요. 다른 플랫폼 광고도 함께 확인하세요.'});break;}}
  }
  // 면적
  if(P.areas.excl&&P.areas.excl.val!=null&&!P.whole){
    const ar=findAllLines(P,/전용\s*(?:면적)?\s*\)?\s*[:：]?\s*(?:[\d.]+\s*(?:㎡|m2|m²)\s*\(\s*)?(\d+(?:\.\d+)?)\s*(?:㎡|m2|m²)/i,fl);
    /* 여러 호실 일괄 광고의 호실별 줄("3호: 전용 101.088㎡", "4호: 전용 68.186㎡")은 합계가 면적란과 같으면 불일치가 아님(2.6.104) */
    const hoL=ar.filter(x=>/\d\s*호/.test(x.text||''));const bundle=hoL.length>=2&&Math.abs(hoL.reduce((a2,x)=>a2+(+x.m[1]),0)-P.areas.excl.val)<=0.1*hoL.length;
    const lineSum=x=>{const vs=[...String(x.text).matchAll(/전용\s*(?:면적)?\s*\)?\s*[:：]?\s*(\d+(?:\.\d+)?)\s*(?:㎡|m2|m²)/gi)].map(m=>+m[1]);return vs.length>=2&&Math.abs(vs.reduce((a2,b2)=>a2+b2,0)-P.areas.excl.val)<=0.1*vs.length;}; /* "101호(전용48.165㎡)+102호(전용53.18㎡)를 합한 면적" 한 줄 합계(2.6.117) */
    for(const x of ar){if(bundle&&hoL.includes(x))continue;if(lineSum(x))continue;if(OTHER_RE.test(segOf(x.text,x.m[0])))continue;const v=+x.m[1];if(Math.abs(v-P.areas.excl.val)>0.06){add({id:'D2',lv:'v',cat:'불일치',t:'광고 안의 전용면적이 서로 다릅니다',d:'면적란 '+P.areas.excl.val+'㎡ / 본문 '+v+'㎡',mark:x.m[1],b:'부당광고 고시 제6조①2호 (공부상 면적과 다른 면적) — 300만원',fine:300,fix:'건축물대장 전유면적으로 맞추세요.'});break;}}
  }
  for(const [key,lab,re] of [['gross','연면적',/연\s*면적\s*[:：]?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:㎡|m2|m²)/i],['land','대지면적',/대지\s*(?:면적)?\s*[:：]?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:㎡|m2|m²)/i]]){
    const a=P.areas[key];if(!a||a.val==null)continue;
    for(const x of findAllLines(P,re,fl)){const v=+x.m[1].replace(/,/g,'');if(Math.abs(v-a.val)>0.06){add({id:'D2',lv:'v',cat:'불일치',t:'광고 안의 '+lab+'이 서로 다릅니다',d:lab+'란 '+a.val+'㎡ / 본문 '+v+'㎡',mark:x.m[1],b:'부당광고 고시 제6조①2호 (공부상 면적과 다른 면적) — 300만원',fine:300,fix:'건축물대장·토지대장 면적으로 맞추세요.'});break;}}
  }
  // 방/욕실 — 층별·방별로 나눠 쓴 경우(1층 방2 + 2층 방1)는 합계로 비교
  if(P.rooms.r!=null||P.rooms.b!=null){
    const NB=/방향|방법|방범|방음|방충|방문|방송/;
    const SPLIT=/(?:^|[^\d])[1-4]\s*층\s*(?:엔|에|은|는|:|-|으로)|복층|위층|아래층|윗층|상층|하층|다락|[12]\s*F\b|큰\s*방|작은\s*방|안\s*방|알파\s*룸|드레스\s*룸/;
    const QUAL=/(?:큰|작은|안|드레스|알파|서재|아이|옷)\s*방\s*$/;
    const ms=(re,hit)=>{const out=[];for(let i=0;i<P.lines.length;i++){if(fl.has(i))continue;const t=P.lines[i];if(/관리비/.test(t))continue;re.lastIndex=0;let m;while((m=re.exec(t))){const pre=t.slice(Math.max(0,m.index-6),m.index+m[0].length);if(hit(m,pre,t))out.push({v:+m[1],line:i,text:t,hit:m[0].trim(),split:SPLIT.test(t)||QUAL.test(t.slice(0,m.index+1))});}}return out;};
    const rm=ms(/방\s*(\d{1,2})(?!\d)\s*(?:개)?(?!\s*(?:층|호|동|평|㎡|m))/g,(m,pre)=>!NB.test(pre));
    const bm=ms(/(?:욕실|화장실|(?<![가-힣A-Za-z])화)\s*(\d{1,2})(?!\d)\s*(?:개)?(?!\s*(?:층|호|동|평|㎡|m))/g,()=>true);
    const judge=(xs,tot)=>{if(tot==null||!xs.length)return null;const rest=xs.filter(x=>x.v!==tot);if(!rest.length)return null;
      const sum=rest.reduce((a,x)=>a+x.v,0);if(sum===tot&&rest.length>1)return null;
      return {x:rest[0],lv:rest.every(x=>x.split)?'w':'v',sum,split:rest.length>1};};
    const jr=judge(rm,P.rooms.r),jb=P.rooms.bShared?null:judge(bm,P.rooms.b);
    const j=jr||jb;
    if(j){const isR=j===jr;const tot=isR?P.rooms.r:P.rooms.b;
      add({id:'D3',lv:j.lv,cat:'불일치',t:(isR?'방':'욕실')+' 수가 서로 다릅니다'+(j.lv==='w'?' (층별·방별 설명 합계 확인)':''),
        d:'구조란 '+(P.rooms.r!=null?'방 '+P.rooms.r:'')+(P.rooms.b!=null?' / 욕실 '+P.rooms.b:'')+' · 본문 "'+j.x.hit+'"'+(j.split?' (본문 합계 '+j.sum+')':''),mark:j.x.hit,
        b:'명시사항 고시 제6조8호 · 부당광고 고시 제6조①',fine:j.lv==='v'?50:0,
        fix:j.lv==='w'?'층별·방별로 나눠 썼다면 합계가 구조란('+tot+'개)과 맞는지 확인하세요.':'건축물 현황도 기준으로 하나로 맞추세요.'});}
  }
  // 방향
  if(P.dir){const dl=findAllLines(P,/(?:정)?(?:북동|북서|남동|남서|동|서|남|북)\s*향/,fl);for(const x of dl){if(OTHER_RE.test(segOf(x.text,x.m[0])))continue;const d=findDir(x.text);if(d&&angDiff(d.ang,P.dir.ang)>=90){add({id:'D4',lv:'v',cat:'불일치',t:'방향이 90도 이상 다릅니다',d:'방향란 '+P.dir.name+' / 본문 '+d.name,mark:d.raw,b:'부당광고 고시 제6조②3호 (현저한 과장) — 300만원',fine:300,fix:'같은 기준(주실)으로 확인해 하나로 쓰세요.'});break;}}}
  // 주차
  if(P.park&&P.park.per!=null&&P.park.per<1){const pc=findLine(P,/주차\s*(?:가능\s*여부)?\s*[:：]?\s*100\s*%|100\s*%\s*주차|전\s*세대\s*주차|1\s*세대\s*1\s*(?:주차|대)|세대당\s*1\s*대\s*(?:이상|가능)/);if(pc)add({id:'D5',lv:'v',cat:'불일치',t:'"주차 100%"인데 세대당 '+P.park.per+'대입니다',d:pc.text.trim(),mark:pc.hit,b:'부당광고 고시 제6조① (사실과 다른 표시) · 명시사항 고시 제6조10호',fine:300,fix:'"총 '+(P.park.total||'○')+'대(세대당 '+P.park.per+'대)"로 쓰고, 실제 주차 여건이 다르면 함께 적으세요.'});}
  // 연식
  if(P.appr){
    const ny=new Date().getFullYear();const nth=ny-P.appr.y+1;
    const yc=findLine(P,/(\d+)\s*년\s*차/);
    if(yc){const n=+yc.text.match(/(\d+)\s*년\s*차/)[1];if(n<nth)add({id:'D6',lv:'r',cat:'불일치',t:n+'년차 표기 — 사용승인 기준 '+nth+'년차',d:yc.text.trim(),mark:yc.hit,b:'명시사항 고시 제6조9호 (연식 오인)',fix:'"'+P.appr.y+'년 준공"처럼 사용승인 연도로 쓰세요.'});}
    /* "준신축"은 신축이라는 주장이 아님(2026.12.15). 주변·앞 건물·단지 이야기의 "신축"도 이 매물 이야기가 아님(2.6.108, 문장 단위) */
    const ns=findAllLines(P,/(?<!준)신축/).find(x=>{const i=x.text.indexOf(x.hit);const a2=Math.max(x.text.lastIndexOf('.',i),x.text.lastIndexOf('!',i),x.text.lastIndexOf('?',i));const t2=x.text.slice(i);const e=t2.search(/[.!?]/);const sg=x.text.slice(a2+1,e<0?x.text.length:i+e);
      if(/^관리비|미등기\s*또는\s*신축/.test(x.text.trim()))return false; /* 부동산뱅크 관리비 사유 문구 */
      if(/신축\s*(?:급|같|처럼|못지|느낌|컨디션|수준|버금)/.test(sg)&&(/수리|리모델링|인테리어|리뉴얼|교체|새로|도배|장판/.test(sg)||new Date().getFullYear()-P.appr.y<=10))return false;
      if(/\d+\s*년\s*차|\d{2,4}\s*년\s*(?:\d{1,2}\s*월\s*)?(?:준공|사용\s*승인|건축|완공)/.test(sg))return false; /* "신축 5년차"처럼 연식을 같이 밝힘 — 연식 정확성은 D6에서 */
      if(T==='biz'&&/신축\s*(?:아파트|단지)\s*(?:단지)?\s*(?:내\s*)?(?:상가|앞|옆|상권)/.test(sg))return false; /* 단지 상가의 "신축아파트"는 단지 이야기 */ /* "신축급 올수리"는 수리 상태 설명 */
      return !/주변|인근|근처|건너편|맞은편|(?:앞|옆|뒤)\s*(?:건물|집|부지|땅|단지)|철거|들어설|들어서|예정|입주\s*(?:시작|예정)|분양|\d+\s*세대\s*(?:단지|아파트)|신축\s*(?:아파트|단지)\s*(?:들어|예정|입주)/.test(sg);});
    if(ns&&ny-P.appr.y>=3)add({id:'D7',lv:'r',cat:'불일치',t:'"신축" 표현 — 사용승인 후 '+(ny-P.appr.y)+'년 경과',d:ns.text.trim(),mark:ns.hit,b:'부당광고 고시 제6조② (과장 소지)',fix:'"'+P.appr.y+'년 준공, 관리 양호"처럼 쓰세요.'});
  }

  // 관리비 0원·없음인데 청소비 등 별도 비용
  {const z=findLine(P,/관리비\s*(?:[:：]\s*)?(?:0\s*원|없음|無|제로|free|프리)|관리비\s*0(?!\d)/i);
    if(z){const ex=findAllLines(P,/(?:청소비|청소\s*관리비|공용\s*전기(?:료|세)?|공용\s*관리비|기본\s*관리비|인터넷\s*(?:비|요금)?|정수기|수도\s*(?:료|요금)?|엘리베이터\s*(?:비|유지비)?)\s*[:：]?\s*(?:월\s*)?\d[\d,]*\s*(?:만|천|원)/).filter(x=>!/^\s*관리비\s*상세/.test(x.text))[0];
      if(ex&&ex.line!==z.line)add({id:'D8',lv:'w',cat:'불일치',t:'관리비 0원·없음인데 별도 비용이 적혀 있습니다',d:ex.text.trim(),mark:ex.hit,b:'부당광고 고시 제6조②2호 (관리비 현저한 차이) · 2026.11 국토부 점검 "관리비 0원" 적발',fine:300,fix:'매달 내는 청소비·공용전기 등은 관리비에 넣어 총액과 비목을 쓰세요.'});}}
  // 관리비 0원·없음 (주택) — 공용 사용료 분담·청소비가 정말 없는지 확인하라는 권고 (대표 요청 2026.12.9)
  {const fe=P.fee;if(RESI&&fe&&!P.presale&&!/매매|분양|교환/.test(P.deal||'')&&(fe.won===0||/없음|無/.test(fe.raw||''))&&!out.some(o=>o.id==='D8'))
    add({id:'B11z',lv:'r',cat:'명시사항',t:'관리비 0원·없음 — 따로 받는 돈이 정말 없는지 확인하세요',d:fe.raw,b:'명시사항 고시 제6조11호 · 관리비 가이드라인(공용 전기·수도를 세대수로 나눠 받으면 관리비) · 2026.11 국토부 점검 "관리비 0원" 적발',fix:'전기·가스·수도를 세대별 계량기로 각자 내고, 청소비·공용전기료·공용수도료를 따로 받지 않을 때만 "없음"입니다. 나눠 받는 돈이 있으면 금액과 부과 방식을 쓰세요. 예) "별도 관리비 없음(전기·가스·수도 세대별 계량기 각자 납부)"'});}
  // 즉시입주인데 세입자 거주·특정일 이후
  {const im=findLine(P,/즉시\s*입주|바로\s*입주|당일\s*입주/);
    /* 문장을 보고 판단(2.6.107, 대표 12.22 "GTX-B … 공사 중, 2030~2031년 개통 목표"가 즉시입주와 맞지 않는다고 나옴):
       "공사 중·예정"은 그 문장(쉼표·마침표·줄표로 나눈 조각)이 역·노선·도로·개발 등 주변 이야기면 이 집 이야기가 아니므로 뺌.
       "○월 이후 입주"도 단지·아파트 입주 시작 이야기면 뺌 */
    if(im){const SEG=(t,h)=>{const i=t.indexOf(h);const a2=Math.max(t.lastIndexOf('.',i),t.lastIndexOf('!',i),t.lastIndexOf('?',i),t.lastIndexOf('。',i));const tail=t.slice(i+h.length);const e=tail.search(/[.!?。]/);return t.slice(a2+1,e<0?t.length:i+h.length+e);};
      const AROUND=/(?:앞|옆|뒤|맞은편)\s*(?:건물|집|부지|땅|단지)|철거|역|GTX|[가-힣]{2,}선(?=\s|[,.)·]|$)|연장\s*(?:공사|사업)|지하철|전철|노선|철도|도로|고속|IC\b|개통|착공|정차|신도시|재개발|재건축|정비\s*사업|택지|지구|단지\s*(?:조성|개발)|학교|병원|공원|상권|호재|복합\s*(?:개발|단지)|쇼핑|백화점|마트|청사|인근|주변|근처|건너편|맞은편|\d+(?:\.\d+)?\s*km|도보\s*\d/i;
      const cf=findAllLines(P,/(?:현\s*)?(?:세입자|임차인)\s*(?:거주|있음|살고)|만기\s*(?:\d|일)|퇴거\s*예정|\d{1,2}\s*월\s*(?:\d{1,2}\s*일\s*)?(?:이후|부터)\s*(?:입주|이사)|공사\s*(?:중|예정)/).find(x=>{
        if(/^공사/.test(x.hit)){const sg=SEG(x.text,x.hit);return !AROUND.test(sg)&&!/(?:건물|외벽|엘리베이터|승강기|주차장|도로|옆|앞)\s*(?:공사|보수)/.test(sg);}
        if(/입주|이사/.test(x.hit)&&/(?:단지|아파트|신축|분양|입주\s*(?:시작|예정)\s*(?:단지|아파트))/.test(SEG(x.text,x.hit))&&!/이\s*(?:집|세대|호실|매물)|본\s*(?:세대|호실|매물)/.test(x.text))return false;
        return true;});
      if(cf&&cf.line!==im.line)add({id:'D9',lv:'w',cat:'불일치',t:'"즉시입주"와 맞지 않는 내용이 있습니다',d:cf.text.trim(),mark:cf.hit,b:'명시사항 고시 제6조7호 · 부당광고 고시 제6조 — 2026.11 국토부 점검: 입주가능일 거짓 기재 적발',fine:300,fix:'실제 입주 가능한 날짜(또는 그 달 초·중·하순)를 쓰세요.'});}}

  /* 매매인데 입주가능일 "즉시"이고 설명글에 임차인이 영업·거주 중이라고 씀(2.6.104, 147887408 "현 부동산과 고깃집이 운영되고 있는") */
  {const fm=P.f.move;if(P.deal==='매매'&&fm&&/즉시/.test(fm.v)&&T!=='land'){ /* 토지는 입주 개념이 아님(147163497 "주말농장운영중") */const re=/(?:임대|영업|운영|거주)\s*(?:중|하고\s*있|되고\s*있|하는\s*중)|임차인\s*(?:있|영업|승계|거주)|세입자\s*(?:있|거주)|임대\s*수익|임대\s*승계|승계\s*조건/;
    const hl=P.lines.map((l,i)=>({l,i})).find(z=>!/\t/.test(z.l)&&re.test(z.l)&&!/퇴거|명도|공실|비어\s*있|비워|만료\s*후|인근|주변|근처|상권|옆\s|앞\s/.test(z.l)&&!/(?:소유주|소유자|집주인|건물주|주인\s*세대|주인|매도인|매도자|본인)\s*(?:이\s*|가\s*|께서\s*)?(?:직접\s*)?(?:거주|운영|영업|사용)/.test(z.l)); /* 매도인 본인이 사는 건 임대 중이 아님(147991198 "2층 - 소유주 거주중") */
    if(hl)add({id:'D9r',lv:'w',cat:'불일치',t:'입주가능일은 즉시입주인데 설명글에 임대 중이라고 썼습니다',d:'입주가능일 칸: '+fm.v+' / 설명글: '+hl.l.trim(),mark:(hl.l.match(re)||[''])[0],b:'명시사항 고시 제6조7호 (입주가능일은 실제 입주가 가능한 날짜) · 부당광고 고시 제7조 (거래조건을 사실대로 알기 어렵게 표시)',fine:300,fix:'임차인이 있으면 매수인이 바로 들어갈 수 없습니다. 입주가능일을 "협의"나 임대차 만료일로 바꾸고, 상세설명에 "현재 임대 중, 임대차 승계 조건(보증금 ○○ / 월세 ○○)"처럼 쓰세요. 계약 전에 비워 주기로 했다면 "○월 ○일 명도 예정"처럼 쓰세요.'});}}
  /* 지하층 매물인데 설명글에 "1층입니다"(2.6.104, "공부상 지층이지만 1층 입니다") — 경사지라 도로와 같은 높이여도 층수는 대장대로 */
  {const cur=String(P.floor&&P.floor.cur||'');if(/^(?:지하|-|B)\s*\d/i.test(cur)){const re=/(?:실제|사실상|실질적\s*으?로?|체감|현장)?\s*(?<![지하\d])1\s*층\s*(?:입니다|이에요|예요|임\b|이나\s*다름|과\s*다름\s*없|이라고\s*보)/;
    const hl=P.lines.map((l,i)=>({l,i})).find(z=>!/\t/.test(z.l)&&re.test(z.l)&&!/처럼|같은\s*높이|높이/.test(z.l));
    if(hl)add({id:'B6g',lv:'w',cat:'불일치',t:'지하층 매물인데 설명글에 1층이라고 썼습니다',d:'해당층 칸: '+cur+' / 설명글: '+hl.l.trim(),mark:(hl.l.match(re)||[''])[0].trim(),b:'명시사항 고시 제6조1호 (소재지는 건축물대장 기준, 층수 포함) · 부당광고 고시 제6조 (사실과 다른 표시)',fine:300,fix:'층수는 건축물대장대로 쓰고, 출입 구조만 사실대로 설명하세요. 예: "건축물대장상 지하 1층이며, 도로에서 바로 출입하는 구조입니다"'});}}
  // 입주가능일 칸과 상세설명의 입주 시기가 다름 (예: 칸 "2027년 04월 하순" / 본문 "27년5월 전후 입주협의 가능" — 2026.12.15 대표 화면)
  {const fm=P.f.move;const ym=s=>{const m=String(s||'').match(/(?:(?:20)?(\d{2})\s*[년.]\s*)?(\d{1,2})\s*월/);return m?{y:m[1]?+m[1]:null,m:+m[2]}:null;};
    const a=fm&&!/즉시/.test(fm.v)?ym(fm.v):null;
    if(a&&a.m>=1&&a.m<=12){const ln=new Set([fm.line,fm.vline]);
      const hit=findAllLines(P,/입주/,ln).map(x=>({x,b:ym(x.text)})).find(z=>z.b&&z.b.m>=1&&z.b.m<=12&&z.b.m!==a.m&&(z.b.y==null||a.y==null||z.b.y===a.y)&&!/사용\s*승인|준공|완공|\d{1,2}\s*월\s*(?:초\s*|중순\s*|말\s*)?신축|입주\s*(?:년|연도)|\d{4}\s*년\s*\d{1,2}\s*월\s*입주\s*(?:아파트|단지)/.test(z.x.text));
      if(hit)add({id:'D9m',lv:'w',cat:'불일치',t:'입주가능일이 칸과 설명글에서 다릅니다',d:'입주가능일 칸: '+fm.v+' / 매물특징·상세설명: '+hit.x.text.trim(),mark:hit.x.hit,b:'명시사항 고시 제6조7호(입주가능일) · 부당광고 고시 제6조(사실과 다른 표시) — 2026.11 국토부 점검: 입주가능일 거짓 기재 적발',fine:300,fix:'의뢰인에게 실제 입주 가능 시기를 확인해 칸과 상세설명을 같게 고치세요.'});}}
  if(P.fee&&RES(T)){const fc=P.fee.raw+' '+P.feeCtx;
    if(T!=='house'&&/가목의\s*단독주택|가목\s*단독주택/.test(fc))add({id:'B11j',lv:'w',cat:'명시사항',t:'관리비 확인 불가 사유(단독주택)가 이 매물('+TYPEN[T]+')과 맞지 않습니다',d:(findLine(P,/가목의?\s*단독주택/)||{text:''}).text.trim(),b:'명시사항 고시 제6조11호 · 국토부 관리비 가이드라인(표시 생략은 단독주택(가목)·오피스텔 제외 상가건물·미등기·신축 등만)',fine:50,fix:'다가구·공동주택·오피스텔은 관리비 금액과 포함 비목을 쓰세요. 정말 모르면 "임대인 미고지"처럼 사유를 쓰세요.'});
    else if(/오피스텔\s*(?:제외|외)\s*상가/.test(fc))add({id:'B11j',lv:'w',cat:'명시사항',t:'관리비 확인 불가 사유(상가 건물)가 주택·오피스텔 매물과 맞지 않습니다',d:(findLine(P,/오피스텔\s*(?:제외|외)\s*상가/)||{text:''}).text.trim(),b:'명시사항 고시 제6조11호 단서 (주택·준주택은 관리비 표시 의무)',fine:50,fix:'관리비 금액과 포함 비목을 쓰세요.'});}
  // 분양권 가격 구성 (최초분양가 + 프리미엄 + 옵션가 = 매물가)
  if(P.presale&&P.f.pbase&&P.f.prem&&P.price){const b=krw(P.f.pbase.v),pr=krw(P.f.prem.v)||0,op=P.f.popt?(krw(P.f.popt.v)||0):0;const tol=Math.max(10,P.price*0.005),noOp=Math.abs(b+pr-P.price)<=tol;if(b&&Math.abs(b+pr+op-P.price)>tol)add({id:'D12',lv:noOp?'w':'v',cat:'불일치',t:'분양권 가격 구성의 합('+man(b+pr+op)+')이 매물가('+man(P.price)+')와 다릅니다',d:'최초분양가 '+P.f.pbase.v+' / 프리미엄 '+P.f.prem.v+(P.f.popt?' / 옵션가 '+P.f.popt.v:''),b:'명시사항 고시 제6조3호 · 감시센터 문답(분양권: 프리미엄·확장비 포함 최종가격을 단일가격으로)',fine:50,fix:noOp?'매물가가 분양가+프리미엄과 같고 옵션(확장비)만 빠져 있습니다. 옵션이 거래에 포함되면 더한 금액을 매물가로 쓰고, 선택 사항이면 그렇게 적으세요.':'분양가+프리미엄+옵션(확장비)을 더한 금액을 매물가로 쓰세요. 숫자 하나가 잘못 적혀 있습니다.'});}
  // 주택구분과 건축물용도 충돌
  {const hk=P.f.hkind?P.f.hkind.v:'';
    if(/^(단독|다가구|다중|전원|한옥)/.test(hk)&&/공동주택|다세대|연립|아파트|오피스텔/.test(uv))add({id:'D10',lv:'v',cat:'불일치',t:'주택구분('+hk+')과 건축물용도('+uv+')가 맞지 않습니다',d:'주택구분 '+hk+' / 건축물용도 '+uv,mark:uv,b:'명시사항 고시 제6조4호 (건축물대장 용도) — 한 광고 안에서 단독주택 계열과 공동주택 계열이 함께 적혀 있어 둘 중 하나는 대장과 다릅니다 · 부당광고 고시 제6조 — 2026 적발 1위: 건축물 용도 거짓 기재',fine:300,fix:'건축물대장을 보고 용도와 주택구분을 같게 고치세요. 단독주택 건물의 일부를 임대하면 용도는 "단독주택(다가구주택)" 등 대장 그대로 씁니다.'});}
  // 위반건축물 항목 비어 있음 (부동산뱅크 형식)
  const isVilla=T==='apt'&&/연립|다세대|빌라/.test((P.f.kindv?P.f.kindv.v:'')+' '+uv+' '+t.slice(0,200));
  /* 권고(2.6.162 대표 12.26 "해당없음이라고 표기 안 했다고 위반이나 위반 소지가 있는 것은 아니니까"): 법은 대장에 위반이 있을 때만 표시 의무 — 대장에 위반이 있는데 선택안함이면 R9(대장 대조)가 확인 필요로 잡음 */
  if(/^위반건축물 여부\t선택안함/m.test(t)&&T!=='land')add({id:'B4u',lv:'r',cat:'명시사항',t:'부동산뱅크 "위반 건축물 여부"가 선택안함입니다',d:'부동산뱅크 수정 화면: 위반 건축물 여부 — 선택안함',b:'위반 아님(권고) — 명시사항 고시 제6조4호는 대장에 위반사항이 있을 때만 "위반건축물" 표시 의무'+(/^위반건축물 여부\t선택안함 \(필수 칸 아님\)/m.test(t)?' · 부동산뱅크에서 이 매물 종류는 필수 칸이 아님':' · 부동산뱅크 등록 필수 칸'),fix:'위반 건축물 여부 칸: 선택안함 → 대장에 위반이 없으면 해당없음, 있으면 해당됨.'});
  if((T==='house'||T==='multi'||T==='biz'||isVilla)&&/^(거래유형|매매가|보증금)\t/m.test(t)&&!/위반\s*건축물/.test(t))add({id:'B4w',lv:'r',cat:'명시사항',t:'위반건축물 여부가 매물 화면에 보이지 않습니다 — 등록 칸 확인',b:'명시사항 고시 제6조4호 (대장에 위반사항이 있으면 "위반건축물" 표시) — 2026 국토부 점검: 위반건축물 누락 다수 적발',fix:'부동산뱅크 등록·수정 화면의 "위반 건축물 여부"를 선택했는지 확인하세요(일괄 점검 때는 수정 화면 값을 읽어 자동 확인). 대장에 위반사항이 있으면 반드시 "해당됨".'});
  /* 분양권(2.6.91): 건축물대장이 아직 없어 대장의 지번이 없음 — 분양계약서·입주자 모집공고의 대지위치(○○동 68-4, ○○지구 B2블록)를 어디든 적었으면 통과 */
  if(P.presale){const av0=P.f.addr?String(P.f.addr.v||''):'';const dn=(av0.match(/([가-힣0-9]+(?:동|리|가))\s*$/)||[])[1];
    const site=/\d+\s*(?:번지\s*)?일원|(?:지구|택지)\s*[A-Za-z]?\s*-?\s*\d+\s*(?:블록|BL)|[A-Za-z]\s*-?\s*\d+\s*(?:블록|BL)\b|\d+\s*블록|대지\s*위치/i.test(t)||(dn&&new RegExp(esc(dn)+'\\s*\\d+(?:-\\d+)?').test(t));
    if(site){for(let k=out.length-1;k>=0;k--)if(out[k].id==='B1b')out.splice(k,1);}}
  if(P.presale||P.redev)for(const o of out){
    if(P.presale&&o.id==='B1b'&&P.f.dong){o.lv='r';o.fine=null;o.t='분양권 — 대장이 없어 지번 대신 단지명·동·층으로 표시했습니다';o.d=(o.d||'')+' · '+P.f.dong.v;o.b='명시사항 고시 제6조1호 (소재지는 건축물대장 기준 — 분양권은 대장이 아직 없어 대장 지번이 없음)';o.fix='부동산뱅크 분양권 등록 화면에는 지번 칸이 없어 단지명·동·층으로 위치가 특정됩니다. 더 확실히 하려면 매물 브리핑에 분양계약서의 대지위치(예: "괴안동 68-4, 부천괴안지구 B2블록")를 한 줄 써도 됩니다(선택).';}
    else if(P.presale&&o.id==='B1b'){o.lv='w';o.t='분양권 — 대지위치(지번이나 블록)를 적으세요';o.b='명시사항 고시 제6조1호 (주택은 지번·동·층수 — 고시는 건축물대장 소재지 기준이고, 분양권은 대장이 아직 없음)';o.fix='분양권은 건축물대장이 없어 대장 지번이 없습니다. 분양계약서나 입주자 모집공고의 "대지위치"(예: ○○동 68-4, ○○지구 B2블록)를 단지명·동·층과 함께 매물 브리핑(상세설명)에 적으세요. 그러면 이 지적은 사라집니다.';}
    if(P.redev&&o.lv==='v'&&/^(B1b|B1e|B2|B6|B8|B9|B10|B12)$/.test(o.id)){o.lv='w';o.t='재개발 물건 — '+o.t;o.fix=(o.fix||'')+' 멸실 전 건물이면 지금 건물 기준으로 쓰고, 멸실됐으면 토지(지목·면적)로 쓰세요.';}
  }
  /* 예시 문구(지적의 "예시 문구 복사" 단추) — 고치는 법에 따옴표 예시가 없는 지적에 붙임. 모르는 값은 ○○ (2.6.156 대표 12.24 "서술형 말고 예시 문구, 확실치 않으면 서식형") */
  {const O='○○';const ph=String(S.phones||'').split(/[,\n]/).map(x=>x.trim()).filter(Boolean)[0]||O;
    const office=[S.name||O+'공인중개사사무소',(String(S.addr||'').split(/[,\n]/)[0]||'').trim()||'소재지 '+O,'등록번호 '+(S.regno||O),'대표 '+(S.ceo||O),'☎ '+ph].join(' / ');
    const price=P.deal==='월세'?'보증금 '+O+'만원 / 월세 '+O+'만원':P.deal==='전세'?'전세 '+O+'만원':'매매가 '+O+'만원';
    const fee='관리비 월 '+O+'만원 ('+O+' 기준 · 포함: 일반(공용)관리비·'+O+' / 별도: 전기·가스·'+O+')';
    const EXM={A1:office,A3:office,A4:office,A4b:office,A5:office,A8:office,
      B1a:'소재지: '+O+'시 '+O+'구 '+O+'동',B1b:'소재지: '+O+'동 '+O+'-'+O+', '+O+'동 '+O+'층',B1c:O+'동',B1d:'소재지: '+O+'동 '+O+'-'+O,B1i:'소재지: '+O+'동 '+O+'-'+O+' (지번)',B1f:'해당층/총층: '+O+'층 / '+O+'층',
      B2a:'면적 '+O+'㎡ (토지대장)',B2g:'연면적 '+O+'㎡ (건축물대장 건축물 현황 합계)',B2c:'전용면적 '+O+'㎡ (임대 부분)',B13c:'전용면적 '+O+'㎡ (임대 부분, 실측·계약서 기준)',B13d:'전용면적 '+O+'㎡ (임대 부분, 실측·계약서 기준)',
      B3a:price,B3b:price,B3c:price,D1:price,B4a:'미등기건물 (허가 용도: '+O+')',B5a:P.deal==='전세'?'거래형태: 전세':'거래형태: 월세',
      B8x:'방 '+O+'개 / 욕실 '+O+'개 (건축물 현황도 기준)',D3:'방 '+O+'개 / 욕실 '+O+'개 (건축물 현황도 기준)',B9a:'사용승인일 '+O+O+'.'+O+'.'+O,B9b:'사용승인일 '+O+O+'.'+O+'.'+O,
      B10:'총 주차대수 '+O+'대 (건축물대장 기준)',C22:'건축물 용도: '+O+' (위반건축물)',
      B11a:fee,B11c:fee,B11g:fee,B11j:fee,D8:'관리비 월 '+O+'만원 (포함: 일반(공용)관리비·청소비·공용전기·'+O+')',
      B11f:'관리비 월 '+O+'만원 (포함: '+O+'·'+O+' — 의뢰인이 세부내역 미제시)',
      C10:(P.type==='officetel'?'계약면적 ':'공급면적 ')+O+'㎡ / 전용면적 '+O+'㎡',C16:'전용 '+O+'㎡',D2:'전용면적 '+O+'㎡ (건축물대장 전유면적)',
      D4:'방향: '+O+'향 (거실 기준)',C20:'입주가능일: '+O+'월 '+O+'일 (또는 즉시입주 / '+O+'월 초순·중순·하순)',D9:'입주가능일: '+O+'월 '+O+'일 (또는 즉시입주 / '+O+'월 초순·중순·하순)',D9m:'입주가능일: '+O+'월 '+O+'일 (또는 즉시입주 / '+O+'월 초순·중순·하순)',
      C25:'※ 숙박시설(생활숙박시설) — 주거용 사용·전입신고 불가'};
    const quoted=f=>{const re=/["“]([^"”]{8,260})["”]/g;let m;while((m=re.exec(String(f||''))))if(/\d/.test(m[1])||m[1].length>=12)return true;return false;};
    if(!EX_FORM.test(t))for(const o of out)if(!o.ex&&EXM[o.id]&&!quoted(o.fix))o.ex=EXM[o.id];} /* 등록 칸이 없는 글(블로그·문자 등)만 — 매물 등록 화면은 칸만 고치면 됨(2.6.159) */
  out.sort((a,b)=>LVO[a.lv]-LVO[b.lv]);
  const cnt={v:out.filter(o=>o.lv==='v').length,w:out.filter(o=>o.lv==='w').length,r:out.filter(o=>o.lv==='r').length};
  const maxV=Math.max(0,...out.filter(o=>o.lv==='v'&&o.fine).map(o=>o.fine));
  const maxW=Math.max(0,...out.filter(o=>o.lv!=='r'&&o.fine).map(o=>o.fine));
  return {P,out,list,cnt,maxV,maxW,type:P.type};
}

/* 광고 매체·글 성격에 따른 조정 (붙여넣기 검수)
   법 제18조의2: ① 사무소·대표자 사항은 모든 중개대상물 표시·광고, ② 소재지·면적·가격 등 매물 명시사항은 인터넷 표시·광고만.
   media 'off'(현수막·전단·문자·인쇄물 등 인터넷 아닌 광고) → 매물 명시사항(B·KA) 지적을 뺀다.
   글에 소재지·면적·가격이 하나도 없으면 특정 매물 광고가 아닌 글(사무소 홍보 등)로 보고 매물 명시사항을 빼고, 사무소 명시사항은 권고로 낮춘다. */
function isNonListing(P){const f=(P&&P.f)||{};if(f.addr||f.area||f.land||f.gross||f.price)return false;const t=String((P&&P.text)||'');
  if(/\d+(?:\.\d+)?\s*(?:㎡|m2|m²|평)/i.test(t)||/\d+(?:\.\d+)?\s*억|\d[\d,]{1,}\s*만\s*원?|보증금\s*\d/.test(t))return false;
  if(/(매매|전세|월세|반전세|임대|분양권?|급매|매물|입주)/.test(t)&&/(아파트|빌라|다세대|연립|오피스텔|상가|사무실|원룸|투룸|쓰리룸|주택|토지|대지|공장|창고|건물|점포)/.test(t))return false;
  return true;}
function mediaPost(r,media){
  if(!r||!r.P)return r;const non=isNonListing(r.P);if(media!=='off'&&!non)return r;
  let out=r.out.filter(o=>!/^(B|KA)/.test(o.id));
  if(non)out=out.map(o=>/^A/.test(o.id)&&o.lv!=='r'?Object.assign({},o,{lv:'r',fine:0,t:o.t+' (매물 광고라면 필수)',fix:(o.fix||'')+' 특정 매물을 소개하지 않는 사무소 홍보 글이면 법정 의무는 아니지만, 매물 광고에 쓸 글이면 꼭 넣으세요.'}):o);
  out.sort((a,b)=>LVO[a.lv]-LVO[b.lv]);
  const list=r.list.filter(z=>z.g!=='매물');
  list.push({g:'매물',k:'매물 명시사항',ok:'na',v:non?'특정 매물 광고가 아닌 글로 보여 점검하지 않음':'인터넷 광고가 아니라 의무 아님(법 제18조의2②)'});
  const cnt={v:out.filter(o=>o.lv==='v').length,w:out.filter(o=>o.lv==='w').length,r:out.filter(o=>o.lv==='r').length};
  return Object.assign({},r,{out,list,cnt,media:media==='off'?'off':'net',nonListing:non,maxV:Math.max(0,...out.filter(o=>o.lv==='v'&&o.fine).map(o=>o.fine)),maxW:Math.max(0,...out.filter(o=>o.lv!=='r'&&o.fine).map(o=>o.fine))});}
function compare(texts,S){
  const ps=texts.map(x=>x.text.trim()?parse(x.text):null);
  const rows=[
    ['가격',p=>p.rent!=null?p.dep+'/'+p.rent:(p.price!=null?man(p.price):null)],
    ['면적(전용·건물 전체는 연면적)',p=>p.area&&p.area.val!=null?p.area.val+'㎡':null],
    ['대지면적',p=>p.areas&&p.areas.land&&p.areas.land.val!=null?p.areas.land.val+'㎡':null],
    ['해당층/총층',p=>p.floor.cur||p.floor.total?(p.floor.cur||'?')+'/'+(p.floor.total!=null?p.floor.total:'?'):null],
    ['방/욕실',p=>p.rooms.r!=null||p.rooms.b!=null?(p.rooms.r??'?')+'/'+(p.rooms.b??'?'):null],
    ['방향',p=>p.dir?p.dir.name:null],
    ['관리비',p=>p.fee&&p.fee.won!=null?p.fee.won.toLocaleString()+'원':null],
    ['입주가능일',p=>p.move||null],
    ['주차',p=>p.park?((p.park.total!=null?p.park.total+'대':'')+(p.park.per!=null?' 세대당'+p.park.per:'')).trim()||null:null],
    ['사용승인',p=>p.appr?String(p.appr.y)+(p.appr.m?'.'+p.appr.m:''):null],
  ];
  return rows.map(([k,fn])=>{const vals=ps.map(p=>p?fn(p):null);const norm=v=>v==null?null:String(v).replace(/\s/g,'');const nn=vals.map(norm).filter(v=>v!=null);let diff=new Set(nn).size>1;if(k==='사용승인'){const ys=vals.filter(Boolean).map(v=>String(v).slice(0,4));diff=new Set(ys).size>1;}if(k==='입주가능일')diff=false;return {k,vals,diff};});
}

/* 같은 매물의 두 광고(부동산뱅크·당근 등) 비교 판정
   표시·광고 위반 기준(법 제18조의2④, 부당광고 고시 제6조)에 해당하면 v(위반),
   위반 기준에는 바로 해당하지 않지만 서로 다르면 i(중요), 표기 차이만 있으면 null */
function crossJudge(rw,pa,pb){
  if(!rw.diff||rw.vals[0]==null||rw.vals[1]==null||!pa||!pb)return null;
  const a=String(rw.vals[0]).replace(/\s/g,''),b=String(rw.vals[1]).replace(/\s/g,''),k=rw.k,FX='실제와 맞는 쪽으로 두 광고를 똑같이 고치세요.';
  const V=(t,bs,fix)=>({lv:'v',t,b:bs+' — 같은 매물이므로 적어도 한쪽 광고는 사실과 다름',fine:300,fix:fix||FX});
  const I=(t,why)=>({lv:'i',t,b:(why?why+' — ':'')+'표시·광고 위반으로 바로 보기는 어렵지만 같은 매물을 서로 다르게 광고함',fine:0,fix:FX});
  if(k==='가격')return V('가격이 두 광고에서 다릅니다','부당광고 고시 제6조①1호 (의뢰 가격과 다른 가격)','현재 의뢰 가격으로 두 광고를 똑같이 고치세요.');
  if(k==='대지면적'||/^면적/.test(k)){
    const A=k==='대지면적'?pa.areas&&pa.areas.land:pa.area,B=k==='대지면적'?pb.areas&&pb.areas.land:pb.area;
    if(A&&B&&A.basis&&B.basis&&A.basis!==B.basis)return I('면적 기준이 두 광고에서 다릅니다','한쪽은 연면적, 한쪽은 전용면적으로 적혀 기준이 다름');
    if(A&&B&&A.val!=null&&B.val!=null&&Math.abs(A.val-B.val)<=0.06)return null;
    return V((k==='대지면적'?'대지면적':'면적')+'이 두 광고에서 다릅니다','부당광고 고시 제6조①2호 (공부상 면적과 다른 면적)','건축물대장·토지대장(공부) 면적으로 두 광고를 똑같이 고치세요.');
  }
  if(k==='해당층/총층'){
    const fl=s=>s.replace(/^B(\d+)$/,'지하$1'),NUM=/^(\d+|지하\d+|반지하)$/,kn=s=>!!s&&s!=='?';
    const [ac,at]=a.split('/'),[bc,bt]=b.split('/'),ca=fl(ac||'?'),cb=fl(bc||'?'),tk=kn(at)&&kn(bt);   /* 총층이 양쪽 다 읽혀야 확실히 판정 */
    const FB='법 제18조의2④2호 (가격 등 내용을 사실과 다르게 표시) · 명시사항 고시 제6조 (층수·총층수)';
    if(tk&&at!==bt)return V('총층수가 두 광고에서 다릅니다',FB);
    if(NUM.test(ca)&&NUM.test(cb)&&ca!==cb)return tk?V('층수가 두 광고에서 다릅니다',FB):I('층수가 두 광고에서 다릅니다','한쪽 총층을 읽지 못해 확실하지 않음');
    const band=(c,t)=>{if(!/^\d+$/.test(c)||!/^\d+$/.test(t||'')||+t<1)return null;const g=Math.max(1,Math.round(+t/3));return +c<=g?'저':+c>+t-g?'고':'중';};   /* 저·중·고와 숫자 층이 서로 맞으면 표기 차이일 뿐 */
    const t=kn(at)?at:bt;
    for(const [x,y] of [[ca,cb],[cb,ca]])if(/^[저중고]$/.test(x)){const g=band(y,t);if(g&&g!==x)return I('층 표기가 두 광고에서 서로 맞지 않습니다','저·중·고 표기는 의뢰인이 원하면 쓸 수 있지만(명시사항 고시 제6조), 다른 광고의 숫자 층과 맞지 않음');}
    return null;   /* 한쪽에만 값이 있거나 표기만 다름 */
  }
  if(k==='방/욕실'){
    const A=a.split('/'),B=b.split('/');
    for(let n=0;n<2;n++)if(/^\d+$/.test(A[n]||'')&&/^\d+$/.test(B[n]||'')&&A[n]!==B[n])return V((n?'욕실':'방')+' 수가 두 광고에서 다릅니다','법 제18조의2④2호 (사실과 다르게 표시) · 명시사항 고시 제6조 (방·욕실 수)');
    return null;   /* 한쪽에만 값이 있음 — 빠진 쪽은 명시사항 점검에서 따로 지적 */
  }
  if(k==='방향'){
    const x=pa.dir&&pb.dir?Math.abs(pa.dir.ang-pb.dir.ang)%360:null,d=x==null?null:Math.min(x,360-x);
    if(d!=null&&d>=90)return V('방향이 두 광고에서 90도 이상 다릅니다','부당광고 고시 제6조②3호 (방향 90도 이상 차이)');
    return I('방향이 두 광고에서 다릅니다','부당광고 고시는 90도 이상 차이만 위반 예시로 듦 · 방향 기준(거실·안방)이 다를 수 있음');
  }
  if(k==='사용승인')return V('사용승인 연도가 두 광고에서 다릅니다','법 제18조의2④2호 (사실과 다르게 표시) · 명시사항 고시 제6조 (사용승인일)','건축물대장의 사용승인일로 두 광고를 똑같이 고치세요.');
  if(k==='관리비')return I('관리비가 두 광고에서 다릅니다','부당광고 고시 제6조②2호는 관리비가 "현저하게" 다를 때 위반 — 차이가 크면 위반이 될 수 있음');
  if(k==='주차'){
    const A=pa.park||{},B=pb.park||{};
    if(A.total!=null&&B.total!=null&&A.total!==B.total||A.per!=null&&B.per!=null&&Math.abs(A.per-B.per)>0.01)return I('주차대수가 두 광고에서 다릅니다','명시사항 고시 제6조 (주차대수)');
    return null;   /* 한쪽에만 세대당 대수 등이 있음 */
  }
  return I(k+' 항목이 두 광고에서 다릅니다','');
}

if(typeof module!=='undefined')module.exports={exCopy,exQuote,officeScan,mediaPost,isNonListing,crossJudge,LVN,parse,check,compare,krw,won,findDir,parseDate,TYPEN,RULES_DATE};
