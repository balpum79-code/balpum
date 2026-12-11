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
];
function nvAdminFor(prov){prov=String(prov||'');for(const [re,u,n] of NV_CP_ADMIN)if(re.test(prov))return {url:u,name:n};return null;}
const NV_NOISE=/^(인쇄하기|상세보기|면적 단위 변경|평|㎡|기본|확장|도움말|도움말 보기|평당가 도움말|알림|관심매물|공유하기|더보기|자세히|상세내용 숨기기|상세내용 보기|지도보기|이미지|보기|개)$/;
const NV_BASIC=['매매가','전세가','보증금','월세','보증금/월세','기보증금/월세','관리비','공급면적','계약면적','전용면적','대지면적','연면적','건축면적','토지면적','해당층/총층','총층','방수/욕실수','방수','욕실수','화장실 수','향','복층여부','주차가능여부','총주차대수','입주가능일','매물번호','융자금','권리금','현재업종','추천업종','용도지역','지목','해당동','난방','현관구조','건축물용도','사용승인일','위반건축물','위반건축물여부','방구조','옵션'];
const NV_BLD=['위치','건축물용도','주구조','사용승인일','세대수','현관구조','난방','주차','용적률/건폐율','건설사','엘리베이터','지목','용도지역','대지면적','연면적','건축면적','총 동수','동수','총층','최고층'];
const NV_STOP=/^(단지 정보 더보기|개발예정|주변 분양|분양 정보 더보기|중개사|매물 분포|실거래가|주변 대중교통|배정 초등학교|중개 보수|세금|관리비 부과|공시가격 더보기)/;
function nvLines(pg){const a=Array.isArray(pg&&pg.lines)?pg.lines:String(pg&&pg.text||'').split('\n');return a.map(x=>(typeof cpN==='function'?cpN(x):String(x).trim())).filter(Boolean);}
/* 이름표 → 값(다음 이름표 앞까지, 잡글 빼고) */
function nvPairs(L,from,to,labels){const S=new Set(labels),R={};for(let i=from;i<to;i++){const l=L[i];if(!S.has(l)||l in R)continue;const v=[];let j=i+1;while(j<to&&!S.has(L[j])&&!NV_STOP.test(L[j])){if(!NV_NOISE.test(L[j]))v.push(L[j]);j++;}R[l]=v.join(' ').trim();i=j-1;}return R;}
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
  const kind=head[0]&&!/㎡|층$|^\d{4}\./.test(head[0])?head[0]:'';
  const feat=head.filter(l=>l.length>=8&&!/㎡|^\d+\/\d+층$|향$|확인매물|^\d{4}\.\d{1,2}\(/.test(l)&&l!==kind).join(' ');
  const iIntro=L.indexOf('매물 소개');const iNo=L.indexOf('매물번호');
  const endBasic=iIntro>iB?iIntro:(iNo>iB?iNo+2:Math.min(L.length,iB+60));
  const B=iB>=0?nvPairs(L,iB+1,endBasic,NV_BASIC):{};
  const no=(String(B['매물번호']||'').match(/\d{8,12}/)||[''])[0];
  /* 매물 소개 → 최초게재·○○ 제공 */
  let desc='',first='',prov='';
  {let i=iIntro>=0?iIntro+1:-1;const d=[];if(i>0){for(;i<L.length;i++){const l=L[i];const fm=l.match(/^(\d{4}\.\s*\d{1,2}\.\s*\d{1,2}\.?)\s*최초\s*게재$/);if(fm){first=fm[1];const pm=String(L[i+1]||'').match(/^(.+?)\s*제공$/);if(pm)prov=pm[1];break;}if(l==='더보기'||l==='허위 매물 신고하기')continue;d.push(l);}}desc=d.join('\n');}
  if(!prov){const pl=L.find(l=>/^\S.{0,20}\s제공$/.test(l)&&!/정보|공사|공단/.test(l));if(pl)prov=pl.replace(/\s*제공$/,'');}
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
  {const fl=B['해당층/총층']||'';const m=fl.match(/^\s*(.+?)\s*\/\s*(\d+)\s*층?/);if(m)rows.push(['해당층/총층',m[1].replace(/층$/,'')+' / '+m[2]+'층']);else if(fl)rows.push(['해당층/총층',fl]);}
  {const rb=B['방수/욕실수']||'';const m=rb.match(/(\d+)\s*\/\s*(\d+)/);if(m){rows.push(['방수',m[1]+'개']);rows.push(['욕실수',m[2]+'개']);}if(B['화장실 수'])rows.push(['화장실수',B['화장실 수']]);}
  {const h=B['향']||'';const m=h.match(/^\((.+?)\)\s*(.+)$/);rows.push(['방향',m?m[2]+' ('+m[1]+')':h]);}
  rows.push(['복층여부',B['복층여부']&&B['복층여부']!=='단층'?B['복층여부']:''],['주차가능여부',B['주차가능여부']],['총주차대수',B['총주차대수']||G['주차']],['입주가능일',B['입주가능일']],
    ['사용승인일',(B['사용승인일']||G['사용승인일']||'').replace(/\s*\(\d+년차\)/,'')],['세대수',G['세대수']],['난방',B['난방']||G['난방']],['현관구조',B['현관구조']||G['현관구조']],['주구조',G['주구조']],
    ['융자금',B['융자금']],['권리금',B['권리금']],['현재업종',B['현재업종']],['기보증금/월세',B['기보증금/월세']],['용도지역',B['용도지역']||G['용도지역']],['지목',B['지목']||G['지목']],
    ['위반건축물',B['위반건축물여부']||B['위반건축물']],['특징',feat]);
  {const fv=B['관리비']||'';rows.push(['관리비',fv]);const fd=nvLines({text:pg&&pg.fee||''}).filter(l=>!/^(관리비 상세|닫기|확인)$/.test(l)).join(' / ');if(fd)rows.push(['관리비 상세',fd]);}
  rows.push(['정보제공',prov?prov+' 제공':'']);
  const use=B['건축물용도']||G['건축물용도']||'';
  const addr=G['위치']||'';
  const Bd=typeof cpBuild==='function'?cpBuild({kind,addr:addr||title,use,D,rows,desc,office}):{fields:{},text:'',type:'auto'};
  return {ok:!!(no&&D.deal),no,title,text:Bd.text,fields:Bd.fields,kind,seller:office.name,office,type:Bd.type,D,prov,admin:nvAdminFor(prov),first,
    noJibun:!!addr&&typeof cpJibun==='function'&&!cpJibun(addr),plat:'nv'};
}
/* 네이버 화면 배치에서 생기는 지적 정리 */
function nvPost(r,x){
  r.cnt={v:r.out.filter(o=>o.lv==='v').length,w:r.out.filter(o=>o.lv==='w').length,r:r.out.filter(o=>o.lv==='r').length};
  return r;}
if(typeof module!=='undefined')module.exports={nvExtract,nvPost,nvNoOf,nvRealtorOf,nvViewUrl,nvRealtorUrl,nvAdminFor};
