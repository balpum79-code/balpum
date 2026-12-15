/* 다른 화면 검수 — 확장 프로그램 "이 화면 검수"로 받은 화면 글을 검수용 글로 바꾼다.
   업체별 부품(SITES): 화면을 정확히 읽는 방법이 있으면 그 방법(부동산뱅크·당근), 없으면 화면 글 그대로(범용). */
const SITES=[
  {id:'bank',name:'부동산뱅크',re:/^https:\/\/(?:www\.)?neonet\.co\.kr\//},
  {id:'daangn',name:'당근부동산',re:/^https:\/\/realty\.daangn\.com\//},
  {id:'serve',name:'부동산써브',re:/^https:\/\/(?:www\.)?serve\.co\.kr\//},
  {id:'fos',name:'부동산포스',re:/^https:\/\/(?:www\.)?rfine\.kr\//},
  {id:'mk',name:'이실장(매경부동산)',re:/^https:\/\/land\.mk\.co\.kr\//},
  {id:'naver',name:'네이버부동산',re:/^https:\/\/(?:[a-z]+\.)?land\.naver\.com\//},
  {id:'zb',name:'직방',re:/^https:\/\/(?:www\.|m\.)?zigbang\.com\//},
  {id:'db',name:'다방',re:/^https:\/\/(?:www\.|m\.)?dabangapp\.com\//},
  {id:'pp',name:'피터팬',re:/^https:\/\/(?:www\.|m\.)?peterpanz\.com\//},
  {id:'blog',name:'네이버 블로그',re:/^https:\/\/(?:m\.)?blog\.naver\.com\//},
  {id:'da',name:'산업부동산',re:/^https:\/\/land\.daara\.co\.kr\//},
];
function siteOf(url){
  for(const s of SITES)if(s.re.test(String(url||'')))return s;
  let h='';try{h=new URL(url).hostname.replace(/^www\./,'');}catch(e){}
  return {id:'other',name:h||'다른 화면'};
}
/* 화면 버튼·메뉴 글자(공유, 신고, 더보기 …)는 지운다 */
const PAGE_NOISE=/^(공유|공유하기|신고|신고하기|허위매물 신고|닫기|더보기|접기|펼치기|목록|목록으로|이전|다음|TOP|top|맨 위로|로그인|회원가입|메뉴|검색|지도|지도보기|사진|동영상|찜|관심|관심등록|저장|인쇄|복사|길찾기|문의하기|전화하기|문자하기)$/;
function cleanPage(t){
  return String(t||'').replace(/\r/g,'').replace(/[ \t ]+/g,' ').split('\n').map(s=>s.trim())
    .filter(s=>s&&!PAGE_NOISE.test(s)).join('\n').replace(/\n{3,}/g,'\n\n').slice(0,40000);
}
/* 핵심 칸을 못 읽었는지 — 못 읽은 칸은 "없음" 지적이 잘못 나올 수 있으므로 화면에 먼저 알린다 */
function pageMiss(P,t){
  const m=[];const f=P.f;
  if(!f.addr)m.push('소재지');
  if(!(f.area||f.land||f.gross))m.push('면적');
  if(!f.price)m.push('가격');
  if(!P.deal)m.push('거래 형태');
  if(P.type!=='land'&&!f.floor&&!f.total&&!f.wfloor)m.push('층');
  if(!/등록번호/.test(t))m.push('중개사무소 등록번호');
  return m;
}
function genericExtract(text,pg,site){
  const t=cleanPage(text);const P=parse(t);const f=P.f;const v=k=>f[k]?String(f[k].v):'';
  const fields={'소재지':v('addr'),'거래유형':P.deal||'','매매가':v('price'),'전용면적':v('area'),'대지면적':v('land'),'연면적':v('gross'),'해당층/총층':v('floor')};
  let no=(t.match(/매물\s*번호\s*[:：]?\s*(\d{6,12})/)||[])[1]||'';
  if(!no)no=(String(pg.url||'').match(/(?:articles?|article_?no|atclNo|offer(?:ing)?s?_?(?:cd|no|id)|maemul_cd)[\/=](\d{6,12})/i)||[])[1]||'';
  const title=String(pg.title||'').replace(/\s*[|:\-–]\s*(네이버\s*부동산|부동산뱅크|당근.*)$/,'').trim();
  return {ok:true,text:t,no,title,fields,kind:'',type:'auto',site,miss:pageMiss(P,t),generic:true};
}
/* 확장 프로그램이 열어 읽은 팝업·접힌 칸·툴팁 글(2.3.3~) → 검수 글 끝에 붙임 */
function pageExtra(pg){const e=pg&&pg.extra;if(!e)return '';const out=[];
  const add=(h,a)=>{a=(Array.isArray(a)?a:[]).map(x=>String(x||'').trim()).filter(x=>x&&!PAGE_NOISE.test(x));if(a.length){out.push(h);out.push(...a);}};
  add('[팝업·상세보기에서 읽은 내용]',e.pop);add('[화면에 접혀 있던 내용]',e.hid);add('[도움말(마우스를 올리면 보이는 설명)]',e.tip);
  return out.join('\n').slice(0,12000);}
function pageExtract(pg){
  const site=siteOf(pg.url);
  if(pg.sel&&pg.sel.trim().length>20)return Object.assign(genericExtract(pg.sel,pg,site),{from:'sel'});
  if(site.id==='bank'&&pg.html&&typeof bankExtract==='function'){try{const x=bankExtract(pg.html);if(x.ok)return Object.assign(x,{site,miss:[]});}catch(e){}}
  if(site.id==='naver'&&typeof nvExtract==='function'&&(pg.lines||/기본 정보[\s\S]*매물번호/.test(pg.text||''))){try{const x=nvExtract({lines:pg.lines,text:pg.text,fee:pg.fee||(pg.extra&&(pg.extra.pop||[]).find(t=>/관리비/.test(t)))||''});if(x.ok)return Object.assign(x,{site,miss:pageMiss(parse(x.text),x.text).filter(k=>k!=='중개사무소 등록번호'||!x.office.reg)});}catch(e){}}
  if((site.id==='fos'||site.id==='mk')&&pg.html&&typeof fosExtract==='function'){try{const x=site.id==='fos'?fosExtract(pg.html,pg.url):mkExtract(pg.html,pg.url);if(x.ok)return Object.assign(x,{site,miss:pageMiss(parse(x.text),x.text).filter(k=>k!=='중개사무소 등록번호'||!x.office.reg)});}catch(e){}}
  if(site.id==='serve'&&pg.text&&typeof serveExtract==='function'&&/매물번호/.test(pg.text)){try{const x=serveExtract({text:pg.text,fee:pg.fee||(pg.extra&&(pg.extra.pop||[]).find(t=>/관리비합계|부과방식/.test(t)))||'',kind:pg.kind||''});if(x.ok)return Object.assign(x,{site,miss:pageMiss(parse(x.text),x.text).filter(k=>k!=='중개사무소 등록번호'||!x.office.reg)});}catch(e){}}
  if(site.id==='daangn'&&pg.html&&typeof daangnExtract==='function'){try{const x=daangnExtract(pg.html);if(x.ok)return Object.assign(x,{site,miss:[]});}catch(e){}}
  const ex=pageExtra(pg);const pp=/^(zb|db|pp)$/.test(site.id)&&typeof platPairs==='function',dp=site.id==='da'&&typeof daaraPairs==='function';const wx=t=>{const u=ex?String(t||'')+'\n\n'+ex:String(t||'');return pp?platPairs(u):dp?daaraPairs(u):u;};
  let a=genericExtract(wx(pg.text||pg.full||''),pg,site);
  if(a.miss.length>=2&&pg.full&&pg.full.length>String(pg.text||'').length){
    const b=genericExtract(wx(pg.full),pg,site);if(b.miss.length<a.miss.length)a=Object.assign(b,{from:'full'});
  }
  return a;
}
const PAGEERR={
  RESTRICTED:'이 화면은 크롬이 확장 프로그램의 읽기를 막는 화면입니다(크롬 설정·웹 스토어 등). 매물 화면에서 다시 눌러 주세요.',
  EMPTY:'화면에서 글을 읽지 못했습니다. 매물 화면이 다 열린 뒤 다시 눌러 주세요. 그래도 안 되면 광고 글을 복사해 아래 "광고 글 붙여넣어 검수"를 쓰세요.',
  NOTAB:'읽을 화면을 찾지 못했습니다. 매물 화면을 앞에 띄운 상태에서 다시 눌러 주세요.'
};
if(typeof module!=='undefined')module.exports={SITES,siteOf,cleanPage,pageMiss,genericExtract,pageExtract,pageExtra,PAGEERR};
