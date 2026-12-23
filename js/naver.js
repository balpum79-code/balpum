/* 네이버부동산(fin.land.naver.com) 매물 화면 → 검수용 글·항목
   어느 광고업체로 올렸든 모든 매물이 모이는 곳. 확장 프로그램이 사용자 크롬에서 매물 화면을 잠깐 열어
   상세 칸의 글 조각(text node)을 한 줄씩(lines) 읽어 오고, 관리비 "상세보기" 팝업 글(fee)도 읽는다.
   구조: 2026.12.11 실제 저장 화면(아파트·빌라·상가)에서 확인. 항목 이름은 뱅크·써브·포스와 같게(cps.js cpBuild). */
const NV_BASE='https://fin.land.naver.com/';
const nvViewUrl=no=>NV_BASE+'articles/'+String(no).replace(/\D/g,'');
const nvRealtorUrl=id=>NV_BASE+'realtors/'+String(id||'').replace(/[^\w-]/g,'');
/* 링크·"네이버 2667177994" → 매물번호 (fin·new·m.land 모두) */
function nvNoOf(s){s=String(s||'').trim();let m=s.match(/land\.naver\.com\/\S*?(?:articles?\/|articleNo=|article\/info\/)(\d{8,12})/i);if(m)return m[1];m=s.match(/^네이버\s*[:#]?\s*(\d{8,12})$/);return m?m[1]:'';}
/* 중개사무소 매물 목록 주소 …/realtors/아이디 → 아이디 */
function nvRealtorOf(s){s=String(s||'').trim();const m=s.match(/land\.naver\.com\/realtors\/([\w-]{4,40})/i)||s.match(/^([\w-]{6,40})$/);return m&&!/^\d+$/.test(m[1])?m[1]:'';}
/* 네이버 "○○ 제공"의 광고업체 → 그 업체 매물관리 화면(고치는 곳). 업체가 늘면 여기에 한 줄 */
const NV_CP_ADMIN=[
  [/부동산뱅크|네오넷/,'https://agency.neonet.co.kr/novo-agency/view/offerings/NaverOfferingsList.neo','부동산뱅크'],
  [/부동산써브|미디어윌/,'https://ma.serve.co.kr/good/articleRegistList','부동산써브'],
  [/부동산포스|두인/,'https://www.rfine.kr/manage/saleNaverList.php','부동산포스'],
  [/매경|이실장/,'https://www.aipartner.com/offerings/ad_list','이실장'],
  [/산업부동산|다아라/,'https://land.daara.co.kr/admin/article_list.php','산업부동산'],
];
function nvAdminFor(prov){prov=String(prov||'');for(const [re,u,n] of NV_CP_ADMIN)if(re.test(prov))return {url:u,name:n};return null;}
const NV_NOISE=/^(인쇄하기|상세보기|로딩중|다음|이전|번째|선택됨|\d+\s*번째\s*(?:선택됨)?|면적 단위 변경|평|㎡|기본|확장|도움말|도움말 보기|평당가 도움말|알림|관심매물|공유하기|더보기|자세히|상세내용 숨기기|상세내용 보기|지도보기|이미지|보기|개)$/;
const NV_BASIC=['관리비부과기준','지상층/지하층','추천업종','매매가','전세가','보증금','월세','보증금/월세','기보증금/월세','관리비','공급면적','계약면적','전용면적','대지면적','연면적','건축면적','토지면적','해당층/총층','총층','방수/욕실수','방수','욕실수','화장실 수','향','복층여부','주차가능여부','총주차대수','입주가능일','매물번호','융자금','권리금','현재업종','추천업종','용도지역','지목','해당동','난방','현관구조','건축물용도','사용승인일','위반건축물','위반건축물여부','방구조','옵션'];
const NV_BLD=['지역','지구','구역','위치','건축물용도','주구조','사용승인일','세대수','현관구조','난방','주차','용적률/건폐율','건설사','엘리베이터','지목','용도지역','대지면적','연면적','건축면적','총 동수','동수','총층','최고층'];
const NV_STOP=/^(단지 정보 더보기|개발예정|주변 분양|분양 정보 더보기|중개사|매물 분포|실거래가|주변 대중교통|배정 초등학교|중개 보수|세금|관리비 부과|공시가격 더보기)/;
/* 매물 소개(상세설명) 뒤에 오는 네이버 자체 안내 칸 제목 — 광고 글이 아님 */
const NV_DESC_END=/^(이 매물 어때요\?.*|대출 정보|대출 계산기|매물 분포|매매\/전세 흐름|실거래가|단지 정보|건축물 정보|토지 정보|건물 정보|개발예정|주변 분양|중개사|중개소|중개 보수|세금|배정 초등학교|주변 대중교통)$/;
function nvLines(pg){const a=Array.isArray(pg&&pg.lines)?pg.lines:String(pg&&pg.text||'').split('\n');return a.map(x=>(typeof cpN==='function'?cpN(x):String(x).trim())).filter(Boolean);}
/* 이름표 → 값(다음 이름표 앞까지, 잡글 빼고) */
function nvPairs(L,from,to,labels){const S=new Set(labels),R={};for(let i=from;i<to;i++){const l=L[i];if(!S.has(l)||l in R)continue;const v=[];let j=i+1;while(j<to&&!S.has(L[j])&&!NV_STOP.test(L[j])){if(!NV_NOISE.test(L[j])&&!(/^\d+$/.test(L[j])&&/^번째/.test(L[j+1]||'')))v.push(L[j]);j++;}R[l]=v.join(' ').replace(/\(\s+/g,'(').replace(/\s+\)/g,')').replace(/(\d)\s+(대|세대|가구|년차)(?![가-힣])/g,'$1$2').replace(/상세보기/g,'').replace(/(?:\s*\b\d+\s*번째(?:\s*선택됨)?)+/g,'').replace(/\s+/g,' ').trim();i=j-1;}return R;} /* "24만원상세보기 로딩중 …" 같은 단추 글 뺌(2026.12.15) */
function nvExtract(pg){
  const L=nvLines(pg);
  const iB=L.indexOf('기본 정보');
  const iShare=(()=>{for(let i=iB;i>=0;i--)if(L[i]==='공유하기')return i;return -1;})();
  const DEAL=/^(매매|전세|월세|단기\s*임대|단기)\s*[\d억,]/;
  let iDeal=-1;for(let i=(iShare>=0?iShare:iB);i>=0&&i>(iShare>=0?iShare:iB)-12;i--)if(DEAL.test(L[i])){iDeal=i;break;}
  /* 제목: 거래 줄 앞 1~3줄(사진 단추 글 등 잡글 빼고) */
  const tParts=[];for(let i=iDeal-1;i>=0&&tParts.length<3;i--){const l=L[i];if(/이미지|^보기$|^\d+$|^개$|창닫기|^매물\s*\d+/.test(l))break;if(NV_NOISE.test(l))continue;tParts.unshift(l);}
  const title=tParts.join(' ');
  /* 머리 요약: 종류·준공·면적·층·향·특징 */
  const head=(iShare>=0&&iB>iShare?L.slice(iShare+1,iB):[]).filter(l=>!NV_NOISE.test(l));
  const NVK=/^(아파트|오피스텔|빌라\/연립|단독\/다가구|전원주택|상가주택|한옥주택|원룸|투룸|상가점포|사무실|공장\/창고|지식산업센터|건물|토지|분양권|재건축|재개발)/;
  let kind=head[0]&&!/㎡|층$|^\d{4}\./.test(head[0])?head[0]:'';
  if(!kind){const km=String(head[0]||'').match(NVK);if(km)kind=km[1];} /* 화면 글에서는 "아파트84㎡ (전용61)11/25층남동향"처럼 붙어 옴 */
  const feat=head.filter(l=>l.length>=8&&!/㎡|^\d+\/\d+층$|향$|확인매물|^\d{4}\.\d{1,2}\(/.test(l)&&l!==kind).join(' ');
  const iIntro=L.indexOf('매물 소개');const iNo=L.indexOf('매물번호');
  const endBasic=iIntro>iB?iIntro:(iNo>iB?iNo+2:Math.min(L.length,iB+60));
  const B=iB>=0?nvPairs(L,iB+1,endBasic,NV_BASIC):{};
  const no=(String(B['매물번호']||'').match(/\d{8,12}/)||[''])[0];
  /* 매물 소개 → 최초게재·○○ 제공 */
  let desc='',first='',prov='';
  /* "이 화면 검수"(화면 글 innerText)에서는 "2026. 12. 15. 최초게재부동산포스 제공"처럼 게재일·업체가 한 줄로 붙어 옴(2026.12.15 대표 제보).
     게재일 줄을 못 찾으면 대출·매물 분포·실거래가·중개사 칸까지 상세설명으로 읽어 엉뚱한 가격·번호를 지적했음 → 붙은 줄도 끝으로 보고, 네이버 안내 칸 제목에서도 멈춤 */
  {let i=iIntro>=0?iIntro+1:-1;const d=[];if(i>0){for(;i<L.length;i++){const l=L[i];const fm=l.match(/^(\d{4}\.\s*\d{1,2}\.\s*\d{1,2}\.?)\s*최초\s*게재(?:일)?\s*(.*)$/);if(fm){first=fm[1];const rest=fm[2].trim();const pm=(rest||String(L[i+1]||'')).match(/^(.+?)\s*제공$/);if(pm)prov=pm[1];break;}if(NV_DESC_END.test(l))break;if(l==='더보기'||l==='접기'||l==='허위 매물 신고하기')continue;d.push(l);}}desc=d.join('\n');}
  if(!prov){const pl=L.find(l=>/^\S.{0,20}\s제공$/.test(l)&&!/정보|공사|공단/.test(l))||L.find(l=>/최초\s*게재(?:일)?\s*\S.{0,20}\s*제공$/.test(l));if(pl)prov=pl.replace(/^.*최초\s*게재(?:일)?\s*/,'').replace(/\s*제공$/,'');}
  /* 단지·건축물·토지 정보 */
  const iBld=L.findIndex((l,i)=>i>iB&&/^(단지 정보|건축물 정보|토지 정보|건물 정보)/.test(l));
  let endBld=L.length;if(iBld>=0){for(let i=iBld+1;i<L.length;i++)if(NV_STOP.test(L[i])&&!/^(단지 정보|건축물 정보|토지 정보)/.test(L[i])){endBld=i;break;}}
  const G=iBld>=0?nvPairs(L,iBld+1,endBld,NV_BLD):{};
  /* 중개사무소: 중개소 / 대표·사무소명 / 전화 / 위치 / 등록번호 */
  const office={name:'',ceo:'',addr:'',tel:[],reg:''};
  {const iO=L.findIndex((l,i)=>l==='중개소'&&i>iB);if(iO>=0){let iEnd=L.length;for(let i=iO+1;i<L.length;i++)if(/^(중개 보수|중개사 매물|전화\/문자 상담|채팅 상담)/.test(L[i])){iEnd=i;break;}
      const blk=L.slice(iO+1,iEnd);const nm=blk.slice(0,4).filter(l=>!NV_NOISE.test(l)&&!/응답|^전화$|^위치$/.test(l));
      office.name=nm.find(l=>/공인중개사|중개사무소|부동산|중개법인|중개인|컨설팅|공인/.test(l))||nm[1]||'';office.ceo=nm.find(l=>l!==office.name&&/^[가-힣]{2,5}$/.test(l))||'';
      const O=nvPairs(blk,0,blk.length,['전화','위치','등록번호','대표']);office.tel=(typeof cpTel==='function'?cpTel(O['전화']||''):[]);office.addr=O['위치']||'';office.reg=O['등록번호']||'';if(O['대표'])office.ceo=O['대표'];}}
  const D=typeof dgDeal==='function'?(dgDeal(L[iDeal]||'')||{}):{};
  const num=v=>(String(v||'').match(/[\d.]+/)||[''])[0];
  const rows=[];
  {const ex=num(B['전용면적']);if(ex)rows.push(['전용면적',ex+' ㎡']);const sp=num(B['공급면적']||B['계약면적']);if(sp)rows.push(['공급/계약면적',sp+' ㎡']);
    for(const k of ['대지면적','연면적','건축면적','토지면적'])if(num(B[k]||G[k]))rows.push([k,num(B[k]||G[k])+' ㎡']);}
  {const fl=B['해당층/총층']||'';const m=fl.match(/^\s*(.+?)\s*\/\s*(?:총|전체|최고)?\s*(\d+)\s*층?/);if(m)rows.push(['해당층/총층',m[1].replace(/층$/,'')+' / '+m[2]+'층']);else if(fl)rows.push(['해당층/총층',fl]);}
  {const rb=B['방수/욕실수']||'';const m=rb.match(/(\d+)\s*\/\s*(\d+)/);if(m){rows.push(['방수',m[1]+'개']);rows.push(['욕실수',m[2]+'개']);}if(B['화장실 수'])rows.push(['화장실수',B['화장실 수']]);}
  {const h=B['향']||'';const m=h.match(/^\((.+?)\)\s*(.+)$/);rows.push(['방향',m?m[2]+' ('+m[1]+')':h]);}
  rows.push(['복층여부',B['복층여부']&&B['복층여부']!=='단층'?B['복층여부']:''],['주차가능여부',B['주차가능여부']],['총주차대수',B['총주차대수']||G['주차']],['입주가능일',B['입주가능일']],
    ['사용승인일',(B['사용승인일']||G['사용승인일']||'').replace(/\s*\(\s*\d+\s*년차\s*\)/,'').replace(/\s*\(해당\s*동\)/,'')],['세대수',G['세대수']],['난방',B['난방']||G['난방']],['현관구조',B['현관구조']||G['현관구조']],['주구조',G['주구조']],
    ['융자금',B['융자금']],['권리금',B['권리금']],['현재업종',B['현재업종']],['기보증금/월세',B['기보증금/월세']],['용도지역',B['용도지역']||G['용도지역']],['지목',B['지목']||G['지목']],
    ['위반건축물',B['위반건축물여부']||B['위반건축물']],['특징',feat]);
  if(B['지상층/지하층'])rows.push(['지상층/지하층',B['지상층/지하층'].replace(/\s/g,'').replace(/B(\d+)/i,'$1').replace(/\/-(?=층|$)/,'/')]); /* 단독·상가주택 등 건물 전체: "3/B1층" → 지상 3 / 지하 1 */
  if(B['관리비부과기준'])rows.push(['관리비부과기준',B['관리비부과기준']]); /* "정액관리비" 등 — 2026.12 네이버 새 칸 */
  {const fv=B['관리비']||'';rows.push(['관리비',fv]);const fd=nvLines({text:pg&&pg.fee||''}).filter(l=>!/^(관리비 상세|닫기|확인)$/.test(l)).join(' / ');if(fd)rows.push(['관리비 상세',fd]);}
  rows.push(['정보제공',prov?prov+' 제공':'']);
  const use=B['건축물용도']||G['건축물용도']||'';
  const addr=G['위치']||'';
  /* 네이버 "단독/다가구"는 둘을 묶은 분류 이름 — 다가구로 단정하지 않음(2026.12.15 상동 단독: 다가구로 보고 지번 누락을 위반 처리).
     용도에 다가구·다중이 있으면 다가구, 가구 수 2 이상이면 "다가구(추정)", 아니면 단독 */
  let kindB=kind;
  if(kind==='단독/다가구'){const gn=+((String(G['세대수']||'').match(/(\d+)\s*가구/)||[])[1]||0);
    if(/다가구|다중/.test(use)){kindB='다가구';}else if(gn>=2){kindB='다가구';rows.push(['주택구분','다가구(추정 — 가구 수 '+gn+', 건축물대장 주용도 확인 필요)']);}else{kindB='단독';rows.push(['주택구분','단독주택']);}}
  const Bd=typeof cpBuild==='function'?cpBuild({kind:kindB,addr:addr||title,use,D,rows,desc,office}):{fields:{},text:'',type:'auto'};
  /* 아파트 동(제목 끝 "103동") — 당근 같은 매물을 주소로 찾을 때 씀 */
  {const m=title.match(/\s(\d{1,4}|[A-Za-z가-하])동$/);if(m&&Bd.fields&&!Bd.fields['해당동'])Bd.fields['해당동']=m[1]+'동';}
  return {ok:!!(no&&D.deal),no,title,text:Bd.text,fields:Bd.fields,kind,seller:office.name,office,type:Bd.type,D,prov,admin:nvAdminFor(prov),first,
    noJibun:!!addr&&typeof cpJibun==='function'&&!cpJibun(addr),plat:'nv',kapt:nvKapt(L,iB)};
}
/* 화면 아래 "관리비 … 국토교통부 기준" = K-apt(공동주택관리정보시스템) 단지 공개 관리비. 아파트(공개 대상 단지)에만 나옴.
   예) 관리비 / 2026. 07. / 36만 2,471원 / 월 평균 / 31만 8,362원 / 여름 (6월~8월) 평균 33만 6,477원 / 겨울 … / 국토교통부 기준
   광고 관리비(그 세대의 직전 월·3개월·1년 평균)와 같은 값이 아니므로 차이가 클 때 "확인"에만 씀. */
function nvWon(s){s=String(s||'').replace(/\s/g,'');const m=s.match(/^(?:(\d+)억)?(?:([\d,]+)만)?([\d,]+)?원$/);if(!m||!(m[1]||m[2]||m[3]))return null;const n=x=>+(String(x||'0').replace(/,/g,''));return n(m[1])*1e8+n(m[2])*1e4+n(m[3]);}
function nvKapt(L,iB){
  let iK=-1;for(let i=L.length-1;i>Math.max(iB,0);i--)if(/^국토(?:교통)?부\s*기준$/.test(L[i])){iK=i;break;}if(iK<0)return null;
  let iF=-1;for(let i=iK-1;i>=Math.max(iB+1,iK-30);i--)if(L[i]==='관리비'){iF=i;break;}if(iF<0)return null;
  const K={ym:'',last:null,avg:null,summer:null,winter:null};let want='last';
  for(let i=iF+1;i<iK;i++){const l=L[i];
    if(/^\d{4}\.\s*\d{1,2}\.?$/.test(l)){K.ym=l.replace(/\s/g,'').replace(/\.$/,'');want='last';continue;}
    if(/^월\s*평균$/.test(l)){want='avg';continue;}if(/^여름/.test(l)){want='summer';continue;}if(/^겨울/.test(l)){want='winter';continue;}
    const w=nvWon(l);if(w!=null&&w>0&&K[want]==null){K[want]=w;}}
  return K.last||K.avg?K:null;}
const nvWonTxt=n=>{n=Math.round(n);const m=Math.floor(n/1e4),r=n%1e4;return (m?m.toLocaleString()+'만'+(r?' ':''):'')+(r?r.toLocaleString():'')+'원';};
const nvWonAbout=n=>{const m=Math.round(n/1e4);return '약 '+m.toLocaleString()+'만원';};
/* 네이버 화면 배치에서 생기는 지적 정리 */
function nvPost(r,x){
  const K=x&&x.kapt;
  if(K&&r&&r.out&&!r.out.some(o=>/^KA/.test(o.id))){
    const ref=K.avg||K.last;const F=r.P&&r.P.fee;const add=o=>r.out.push(Object.assign({cat:'명시사항'},o));
    const kv=[K.avg?'월평균 '+nvWonTxt(K.avg):'',K.last?(K.ym?K.ym+'. ':'직전 달 ')+nvWonTxt(K.last):'',K.summer?'여름 '+nvWonTxt(K.summer):'',K.winter?'겨울 '+nvWonTxt(K.winter):''].filter(Boolean).join(' · ');
    if(Array.isArray(r.list)&&!r.list.some(z=>z.k==='국토부 기준 관리비'))r.list.push({g:'참고',k:'국토부 기준 관리비',ok:'ref',v:kv+' (단지 평균, 세대별 금액 아님)'});
    const B='부당광고 고시 제6조②2호(관리비 총액이 최근 3개월·1년 평균 또는 직전 월 관리비와 현저하게 차이) · 네이버 "국토교통부 기준" 관리비 = K-apt 단지 공개 관리비(세대별 부과액 아님, 공동주택관리법 제23조④)';
    const sug='"관리비 월평균 '+nvWonAbout(ref)+'(국토부 단지 관리비 기준 추정, 관리규약에 따라 부과) — 포함 비목: 일반(공용)관리비·전기·수도·난방 등 [확인 필요]"';
    const ctx=String((F&&F.raw)||'')+' '+String((r.P&&r.P.feeCtx)||'');
    if(F&&F.won>0&&ref>0){const q=F.won/ref;
      const sep=(F.excluded||[]).length>=2||/별도|실비|사용량에\s*따라/.test(ctx);
      if(q<0.5)add({id:'KA1',lv:sep?'r':'w',t:'광고 관리비('+nvWonTxt(F.won)+')가 국토부 기준 단지 관리비('+nvWonTxt(ref)+')의 절반도 안 됩니다',d:kv,b:B,fine:sep?null:300,
        fix:(sep?'사용료를 따로 내는 구조라 차이가 날 수 있습니다. 그래도 ':'')+'임대인·매도인에게 최근 고지서를 받아 직전 월·최근 3개월·1년 평균 중 하나로 고치고 기준을 쓰세요. 고지서를 받을 수 없으면 '+sug+'처럼 추정임을 밝히세요.'});
      else if(q>1.5)add({id:'KA1',lv:'r',t:'광고 관리비('+nvWonTxt(F.won)+')가 국토부 기준 단지 관리비('+nvWonTxt(ref)+')보다 훨씬 많습니다',d:kv,b:B,
        fix:'금액을 잘못 넣지 않았는지(보증금·월세 칸 혼동, 단위) 확인하세요. 실제 부과액이 맞으면 기준(직전 월·최근 3개월·1년 평균)을 함께 쓰세요.'});
      const same=[K.avg,K.last,K.summer,K.winter].filter(Boolean).some(v=>Math.abs(F.won-v)<=Math.max(1000,v*0.02));
      if(same&&!F.estimated&&!/K-?\s*apt|케이\s*아파트|단지\s*평균|국토(?:교통)?부/i.test(ctx))add({id:'KA4',lv:'r',t:'관리비가 국토부(K-apt) 단지 관리비와 같습니다 — 단지 평균을 그대로 썼다면 추정임을 밝히세요',d:'광고 '+nvWonTxt(F.won)+' / 국토부 '+kv,b:'명시사항 고시 제6조11호(그 세대의 관리비 월 평균액) · 국토부 관리비 가이드라인("추정 관리비"는 추정임을 안내) · K-apt는 단지 평균(세대별 부과액 아님)',
        fix:'그 세대의 실제 고지서 금액이면 그대로 두고 기준(직전 월·최근 3개월·1년 평균)을 쓰세요. 광고업체의 "K-apt 관리비 적용"처럼 단지 평균을 넣었다면 '+sug+'처럼 쓰세요.'});}
    else if(F&&(F.won===0||/없음|無/.test(F.raw||'')))add({id:'KA2',lv:'w',t:'관리비를 0원·없음으로 적었지만 이 단지는 국토부(K-apt)에 관리비가 공개되는 단지입니다',d:'광고 '+(F.raw||'0원')+' / 국토부 '+kv,b:B,fine:300,
      fix:'공개 대상 아파트는 관리규약에 따라 매달 관리비가 부과됩니다. 고지서 기준 금액과 포함 비목으로 고치세요. 고지서를 받을 수 없으면 '+sug+'처럼 쓰세요.'});
    else if(!F)add({id:'KA2',lv:'r',t:'관리비 참고값: 국토부(K-apt) 단지 관리비',d:kv,b:B,fix:'관리비를 쓸 때 고지서 금액을 우선 쓰고, 받을 수 없으면 '+sug+'처럼 추정임을 밝히세요.'});
    if(F&&F.flat&&!F.nonflat){const k=r.out.find(o=>o.id==='B11k');const why=' — 이 단지는 국토부(K-apt)에 관리비가 공개되는 공동주택이라 관리규약에 따라 매달 부과됩니다';
      if(k){if(k.t.indexOf('K-apt')<0)k.t+=why;}
      else add({id:'KA3',lv:'w',t:'관리비를 "정액"으로 적었습니다'+why,d:F.raw,b:'명시사항 고시 제6조11호 나목 · 국토부 관리비 가이드라인(관리규약에 따라 부과되면 월평균액 + 포함 비목)',fine:50,
        fix:'부과 방식을 "관리규약에 따라 부과"로 바꾸고 '+sug+'처럼 기준과 포함 비목을 쓰세요.'});}
  }
  /* 네이버 화면에서 알 수 없는 것: 관리비 "확인 어려움"의 사유(네이버는 사유를 안 보여 줌), 위반건축물이 아닐 때의 표시(아무것도 안 나옴) */
  if(r&&r.out){for(const o of r.out){
    if(o.id==='B11e'&&o.lv==='w'&&/확인\s*어려움/.test(String(o.d||''))){o.lv='r';o.fine=null;o.t='관리비 "확인 어려움" — 네이버 화면은 사유를 보여 주지 않습니다';o.fix='광고업체 입력 화면에서 확인 불가 사유(예: "건축법 시행령 별표1 제1호 가목의 단독주택", "임대인 미고지")를 골랐는지 확인하세요. 사유 없이 "확인 불가"만 보내면 위반입니다.';}
    if(o.id==='B4w'){o.t='위반건축물 여부 — 네이버 화면에는 위반건축물이 아니면 아무 표시가 없습니다';o.fix='건축물대장 위반사항란을 확인하세요. 위반건축물이면 광고업체 입력 화면에서 "위반건축물"을 선택해야 합니다.';}}}
  r.cnt={v:r.out.filter(o=>o.lv==='v').length,w:r.out.filter(o=>o.lv==='w').length,r:r.out.filter(o=>o.lv==='r').length};
  r.maxV=Math.max(0,...r.out.filter(o=>o.lv==='v'&&o.fine).map(o=>o.fine));r.maxW=Math.max(0,...r.out.filter(o=>o.lv!=='r'&&o.fine).map(o=>o.fine));
  return r;}
if(typeof module!=='undefined')module.exports={nvExtract,nvPost,nvKapt,nvWon,nvNoOf,nvRealtorOf,nvViewUrl,nvRealtorUrl,nvAdminFor};
