/* 부동산포스(rfine.kr) · 이실장(매경부동산 land.mk.co.kr) — 공개 매물 화면(서버가 만든 HTML) → 검수용 글·항목
   확장 프로그램이 공개 화면 HTML을 받아 오고(fetchPage, 업체마다 3초 간격), 여기서 읽는다. 항목 이름은 뱅크·당근·써브와 같게.
   화면 구조: 2026.12.10 실제 화면에서 확인(포스 sale_detail.php, 매경 memul/detail.php). */
/* NFKC: 전각 숫자(０１０)를 보통 숫자로 — 대신 ㎡가 m2로 바뀌므로 되돌림 */
const cpNF=s=>String(s==null?'':s).normalize('NFKC').replace(/\u00a0/g,' ').replace(/m²|m2(?![\d])/g,'㎡');
const cpN=s=>cpNF(s).replace(/[ \t\r\n]+/g,' ').trim();
const cpD=s=>String(s||'').replace(/\D/g,'');
/* 부동산포스 */
const FOS_BASE='https://www.rfine.kr/';
const fosViewUrl=no=>FOS_BASE+'html/sale_detail.php?PK_ID='+cpD(no);
const fosEditUrl=no=>FOS_BASE+'manage/saleModify.php?PK_ID='+cpD(no); /* 매물관리센터 목록 행을 누르면 가는 수정 주소와 같음 */
const fosOfficeUrl=(id,page)=>FOS_BASE+'html/sale_list_agency.php?PK_ID='+cpD(id)+(page>1?'&page='+page:'');
function fosNoOf(s){s=String(s||'').trim();let m=s.match(/rfine\.kr\/\S*?(?:sale_detail|agency_detail)\.php\?\S*?PK_ID=(\d{5,10})/i);if(m)return m[1];m=s.match(/^(?:부동산)?포스\s*[:#]?\s*(\d{5,10})$/);return m?m[1]:'';}
function fosOfficeOf(s){s=String(s||'').trim();const m=s.match(/sale_list_agency\.php\?\S*?PK_ID=(\d{2,9})/i)||s.match(/^(\d{2,9})$/);return m?m[1]:'';}
/* 이실장 매물은 매경부동산 공개 화면에 "매경 매물번호"(mseq)로 나옴 */
const MK_BASE='https://land.mk.co.kr/';
const mkViewUrl=no=>MK_BASE+'memul/detail.php?mseq='+cpD(no);
const MK_ADMIN='https://www.aipartner.com/offerings/ad_list'; /* 이실장 수정은 목록에서 양식 제출로만 열림 → 목록을 열고 매물번호로 찾음 */
function mkNoOf(s){s=String(s||'').trim();let m=s.match(/land\.mk\.co\.kr\/\S*?[?&]mseq=(\d{6,12})/i);if(m)return m[1];m=s.match(/^(?:매경|이실장)\s*[:#]?\s*(\d{6,12})$/);return m?m[1]:'';}

function cpDoc(html){return new DOMParser().parseFromString(String(html||''),'text/html');}
function cpText(el){if(!el)return '';const c=el.cloneNode(true);c.querySelectorAll('script,style').forEach(x=>x.remove());return cpN(c.textContent);}
function cpBlock(el){if(!el)return '';const c=el.cloneNode(true);c.querySelectorAll('script,style').forEach(x=>x.remove());c.querySelectorAll('br').forEach(b=>b.replaceWith('\n'));c.querySelectorAll('p,div,li,tr').forEach(x=>x.append('\n'));
  return cpNF(c.textContent).replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();}
/* 표의 이름표(th) → 값(td) */
function cpRows(d){const R={};d.querySelectorAll('th').forEach(th=>{const k=cpN(th.textContent).replace(/\s+/g,'');const td=th.nextElementSibling;if(!k||!td||td.tagName!=='TD'||k in R)return;R[k]=td;});return R;}
/* "매매가 2억 2,000 만원" "전세가 38,000만원" "월세 1,000/50만원" → dgDeal 형식 */
function cpDeal(label,val){const l=cpN(label),v=cpN(val);let deal=(l.match(/매매|전세|월세|단기/)||[''])[0];if(!deal&&/보증금/.test(l))deal='월세';if(!deal)return null;
  return typeof dgDeal==='function'?dgDeal((deal==='단기'?'단기임대':deal)+' '+v.replace(/만\s*원/g,'')):null;}
const cpTel=s=>(cpN(s).match(/0\d{1,2}-\d{3,4}-\d{4}/g)||[]);
const cpJibun=s=>/(동|리|가)\s*(산\s*)?\d+(-\d+)?(\s|$|,)/.test(cpN(s));
/* 공통: 항목·글 만들기 */
function cpBuild(o){
  const fields={};const L=[];const put=(k,v)=>{v=cpN(v);if(!v||v==='-'||/^-\s*(만원|세대|원)?$/.test(v))return;fields[k]=v;L.push(k+'\t'+v);};
  const D=o.D||{};
  put('매물종류',o.kind);put('소재지',o.addr);put('거래유형',D.deal||'');
  if(D.deal==='매매')put('매매가',D.price!=null?D.price.toLocaleString()+' 만원':'');
  else if(D.deal==='전세')put('전세가',D.price!=null?D.price.toLocaleString()+' 만원':'');
  else if(D.deal)put('보증금/월세',(D.dep!=null?D.dep.toLocaleString():'')+'/'+(D.rent!=null?D.rent.toLocaleString():'')+' 만원');
  put('건축물용도',o.use);
  for(const [k,v] of o.rows)put(k,v);
  if(o.desc){L.push('상세설명');L.push(o.desc);}
  const of=o.office||{};
  if(of.name){L.push('중개사무소\t'+of.name);if(of.ceo)L.push('대표\t'+of.ceo);if(of.addr)L.push('중개사무소 소재지\t'+of.addr);if(of.tel&&of.tel.length)L.push('전화\t'+[...new Set(of.tel)].join(', '));if(of.reg)L.push('등록번호\t'+of.reg);}
  const kind=o.kind||'',use=o.use||'';
  const kk=kind||(/다가구|다중/.test(use)?'다가구':/단독/.test(use)?'단독':/오피스텔/.test(use)?'오피스텔':/공동|아파트|다세대|연립/.test(use)?'빌라':/근린|판매|업무|숙박|공장|창고/.test(use)?'상가':'');
  const type=typeof kindToType==='function'?kindToType(/빌라|다세대|연립/.test(kk)?'빌라':/^(단독|다가구|다중)/.test(kk)?'단독/다가구':/원룸|투룸|쓰리룸/.test(kk)?'원룸':kk,use,/다가구|다중/.test(kk)?'다가구':/^단독/.test(kk)?'단독':''):'auto';
  return {fields,text:L.join('\n'),type};
}
/* 면적 "A / B ㎡" + 이름표("공급 / 전용면적" "대지/연면적" …) → 항목 */
function cpArea(label,val,rows){const m=cpN(val).replace(/㎡/g,'').match(/([\d.]+|-)\s*\/\s*([\d.]+|-)/);if(!m)return;const lb=cpN(label).replace(/\s/g,'');
  const add=(k,v)=>{if(v&&v!=='-')rows.push([k,v+' ㎡']);};
  if(/대지.*연/.test(lb)){add('대지면적',m[1]);add('연면적',m[2]);}else if(/연.*대지/.test(lb)){add('연면적',m[1]);add('대지면적',m[2]);}
  else if(/계약/.test(lb)){add('전용면적',m[2]);add('공급/계약면적',m[1]);}else{add('전용면적',m[2]);add('공급/계약면적',m[1]);}}

function fosExtract(html,url){
  const d=cpDoc(html);const R=cpRows(d);const V=k=>R[k]?cpText(R[k]):'';
  const no=cpD(V('매물번호'))||(String(url||'').match(/PK_ID=(\d+)/)||[])[1]||'';
  const t1=cpText(d.querySelector('.tit_1'));const t2=d.querySelector('.tit_2');const t3=cpText(d.querySelector('.tit_3'));
  const head=t1.replace(/^\d{2}\.\d{2}\.\d{2}\s*/,'');
  const am=head.match(/\(([^()]*)\)\s*$/);const addr=am?cpN(am[1]):'';
  const kind=V('매물종류')||(head.match(/^(\S+)/)||[])[1]||'';
  const title=cpN(head.replace(/\([^()]*\)\s*$/,'').replace(new RegExp('^'+kind.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s*'),''));
  const pm=t3.match(/^(\S+)\s*(.*)$/);const D=pm?cpDeal(pm[1],pm[2]):null;
  const rows=[];
  {const sp=t2?[...t2.querySelectorAll('span')].map(cpText).find(s=>/[\d.\-]+\s*\/\s*[\d.\-]+\s*㎡/.test(s)):'';cpArea(t2?cpText(t2).split(/단위/)[0]:'',sp||'',rows);}
  {const fl=V('해당층/총층');const m=fl.match(/^\s*(.+?)\s*\/\s*(?:총|전체|최고)?\s*(\d+)\s*층?/);rows.push(['해당층/총층',m?m[1].replace(/층$/,'')+' / '+m[2]+'층':fl]);}
  {const rb=V('방수/욕실수');const m=rb.match(/(\d+)\s*\/\s*(\d+)/);if(m){rows.push(['방수',m[1]+'개']);rows.push(['욕실수',m[2]+'개']);}}
  rows.push(['해당동',V('해당동')],['방향',V('방향')],['입주가능일',V('입주가능일')],['사용승인일',V('사용승인일')],['융자금',V('융자금')],['권리금',V('권리금')],['현재업종',V('현업종')||V('현재업종')],
    ['총주차대수',V('총주차대수')?V('총주차대수')+(/대/.test(V('총주차대수'))?'':'대'):(/불가|없음/.test(V('주차가능여부'))?'주차 '+V('주차가능여부'):'')],['주차가능여부',V('주차가능여부')],['세대당주차대수',V('세대당주차대수')],
    ['세대수',V('총세대수')],['난방',[V('난방방식'),V('난방연료')].filter(Boolean).join('/')],['기보증금/월세',/\d/.test(V('기보증금/월세'))?V('기보증금/월세'):''],['대지지분',V('대지지분')],['특징',V('특징')],['위반건축물',V('위반건축물여부')||V('위반건축물')]);
  /* 관리비: 칸 글(상세보기 버튼 앞) + 숨은 상세 칸(합계·부과 기준·포함 항목·관리비 기준) */
  if(R['관리비']){const c=R['관리비'].cloneNode(true);c.querySelectorAll('script,style').forEach(x=>x.remove());
    const dv=[...c.querySelectorAll('div')].map(cpText);const det=(dv.filter(t=>/관리비\s*합계/.test(t)).sort((a,b)=>a.length-b.length)[0])||(dv.filter(t=>/부과|포함\s*항목/.test(t)).sort((a,b)=>b.length-a.length)[0])||'';
    c.querySelectorAll('div').forEach(x=>x.remove());rows.push(['관리비',cpN(c.textContent).replace(/상세보기/g,'').trim()]);
    if(det)rows.push(['관리비 상세',det.replace(/^관리비\s*(?=관리비)/,'').replace(/※/g,' / ').replace(/\s*\/\s*\/\s*/g,' / ')]);}
  rows.push(['관리비 포함항목',V('관리비포함항목')]);
  /* 매물설명: 상세 칸들 중 "매물설명" 글 */
  const tabs=[...d.querySelectorAll('.new_detail .tab_con00, .tab_con00')];const descEl=tabs.filter(e=>!/지적편집도|자전거도로|매물사진/.test(e.textContent||'')).sort((a,b)=>cpText(b).length-cpText(a).length)[0];
  const desc=cpBlock(descEl);
  /* 중개업소 */
  const ag=d.querySelector('.sub_ag_info');const agT=cpText(ag);
  const office={name:'',ceo:'',addr:'',tel:[],reg:''};
  {const td=R['중개업소'];const t=td?cpText(td):'';office.name=cpN(t.split(/\s0\d/)[0]).replace(/\s*소재지.*$/,'');office.tel=cpTel(t);}
  if(agT){const g=(re)=>(agT.match(re)||[])[1]||'';office.ceo=cpN(g(/대\s*표\s*([^·]+)/));office.reg=cpN(g(/개설등록번호\s*([^·]+)/));office.addr=cpN(g(/소재지\s*([^·]+)/));office.tel=office.tel.concat(cpTel(g(/전화번호\s*([^·]+)/)));}
  const use=V('건축물용도');
  const B=cpBuild({kind,addr:addr+(V('해당동')&&!/동\s*$/.test(addr)?'':''),use,D:D||{},rows,desc,office});
  return {ok:!!(no&&D&&D.deal),no,title,text:B.text,fields:B.fields,kind,seller:office.name,office,type:B.type,D:D||{},noJibun:!!addr&&!cpJibun(addr),plat:'fos'};
}

function mkExtract(html,url){
  const d=cpDoc(html);const R=cpRows(d);const V=k=>R[k]?cpText(R[k]):'';
  const no=cpD(V('매물번호'))||(String(url||'').match(/mseq=(\d+)/)||[])[1]||'';
  const title=cpText(d.querySelector('h2.TextAddress'));const loc=cpText(d.querySelector('.TextPhoto h3'));
  const pz=d.querySelector('.PriceZone');const pzT=cpText(pz);const pv=cpText(pz&&pz.querySelector('.RateInfo'));
  const D=cpDeal((pzT.match(/^(\S+)/)||[])[1]||'',pv);
  const az=d.querySelector('.AreaZone');const azT=cpText(az);const av=cpText(az&&az.querySelector('.RateInfo'));
  const kind=V('세부종류')||V('매물종류')||'';const use=V('건축물용도');
  const rows=[];cpArea(azT.split(/\(|단위/)[0],av,rows);
  {const fl=V('해당층/총층');const m=fl.match(/^\s*(.+?)\s*\/\s*(?:총|전체|최고)?\s*(\d+)\s*층?/);rows.push(['해당층/총층',m?m[1].replace(/층$/,'')+' / '+m[2]+'층':fl]);}
  {const rb=V('방수/욕실수');const m=rb.match(/(\d+)\s*\/\s*(\d+)/);if(m){rows.push(['방수',m[1]+'개']);rows.push(['욕실수',m[2]+'개']);}}
  const park=V('총주차대수');
  /* 매경은 방향을 "남서 (거실기준)"처럼 "향" 없이 보여 줌 → "남서향 (거실기준)" */
  const dir=V('방향').replace(/^(정?(?:북동|북서|남동|남서|동|서|남|북))(?!\s*향)(?=\s|\(|$)/,'$1향');
  rows.push(['해당동',V('해당동')],['방향',dir],['입주가능일',V('입주가능일')],['사용승인일',V('사용승인일')],['융자금',V('융자금')],['권리금',V('권리금')],['현재업종',V('현업종')||V('현재업종')],
    ['총주차대수',park],['세대수',V('총세대수')],['해당면적세대수',V('해당면적세대수')],['총동수',V('총동수')],['난방',[V('난방방식'),V('난방연료')].filter(Boolean).join('/')],['현관구조',V('현관구조')],['특징',V('특징')],['위반건축물',V('위반건축물여부')||V('위반건축물')]);
  const fee=V('월평균관리비')||V('관리비');const feeDet=[V('관리비세부내역'),V('관리비부과기준')?'관리비 기준 : '+V('관리비부과기준'):'',V('관리비포함내역')&&V('관리비포함내역')!=='-'?'포함내역 : '+V('관리비포함내역'):''].filter(Boolean).join(' / ');
  rows.push(['관리비',fee]);if(feeDet)rows.push(['관리비 상세',feeDet.replace(/\s*·\s*/g,' / ')]);
  const desc=cpBlock(d.querySelector('p.TextInfo'));
  /* 중개업소: 연락처(이름·전화), 대표(이름·전화), 개설등록번호, 소재지(접힌 칸) */
  const office={name:'',ceo:'',addr:'',tel:[],reg:cpN(V('개설등록번호'))};
  {const t=V('연락처');office.name=cpN(t.split(/\s0\d/)[0]);office.tel=cpTel(t);}
  {const k=Object.keys(R).find(k=>/대표/.test(k));if(k){const t=cpText(R[k]);office.ceo=cpN(t.split(/\s0\d/)[0]);office.tel=office.tel.concat(cpTel(t));}}
  {const k=Object.keys(R).find(k=>/소재지/.test(k));const tr=k&&R[k].closest('tr');const pool=[...(tr?tr.querySelectorAll('*'):[]),...d.querySelectorAll('[style*="display:none"],[style*="display: none"],.none')];
    const a=pool.map(cpText).filter(t=>/(시|도)\s*\S+\s*(시|구|군)\s/.test(t)&&!/0\d{1,2}-\d{3,4}-\d{4}/.test(t)&&t.length<120&&t!==loc&&!/단지매물/.test(t)).sort((x,y)=>x.length-y.length)[0];office.addr=a||'';}
  const B=cpBuild({kind,addr:loc||title,use,D:D||{},rows,desc,office});
  const feeWon=+cpD(fee)||0;const detWon=+cpD((V('관리비세부내역').match(/합계\s*([\d,]+)/)||[])[1]||'')||0;
  return {ok:!!(no&&D&&D.deal),no,title,text:B.text,fields:B.fields,kind,seller:office.name,office,type:B.type,D:D||{},noJibun:!(loc&&cpJibun(loc)),plat:'mk',
    feeMismatch:feeWon!==detWon&&detWon>0?{fee:feeWon,det:detWon}:null,first:(cpText(d.body).match(/최초게재일\s*([\d.]+)/)||[])[1]||''};
}
/* 업체 화면 배치 때문에 생기는 지적 정리 + 업체 화면에서만 보이는 점 */
function cpPost(r,x){
  if(x&&x.noJibun){const o=r.out.find(o=>o.id==='B1b');if(o){o.lv='w';o.id='CP1';o.cat='플랫폼';o.t=(x.plat==='fos'?'부동산포스':'매경부동산')+' 공개 화면에는 소재지가 동까지만 보입니다 — 네이버 광고에 지번이 나오는지 확인하세요';o.fine=null;o.b='명시사항 고시 제6조1호나목 (주택은 지번까지) — 업체 공개 화면은 지번을 숨기기도 함';o.fix='업체 매물관리에서 지번까지 맞게 넣었는지 보고, 네이버부동산 광고 화면에서 지번이 보이는지 확인하세요.';}}
  if(x&&x.feeMismatch)r.out=r.out.filter(o=>o.id!=='B11a'); /* 월평균 칸만 0원이고 세부내역에 합계가 있으면 "금액 없음" 대신 CP2(서로 다름)로 */
  if(x&&x.feeMismatch)r.out.unshift({id:'CP2',lv:'w',cat:'명시사항',t:'관리비가 화면에 서로 다르게 보입니다 — 월평균 '+x.feeMismatch.fee.toLocaleString()+'원 / 세부내역 합계 '+x.feeMismatch.det.toLocaleString()+'원',d:(x.fields&&x.fields['관리비 상세'])||'',b:'명시사항 고시 제6조11호 (관리비 금액) · 부당광고 고시(사실과 다른 표시)',fix:'이실장 매물관리에서 월평균 관리비와 세부내역 금액을 같게 맞추세요.'});
  r.cnt={v:r.out.filter(o=>o.lv==='v').length,w:r.out.filter(o=>o.lv==='w').length,r:r.out.filter(o=>o.lv==='r').length};
  return r;}
/* 포스 중개사무소 홈(업체매물) 한 쪽 → 매물번호 */
function fosOfficeIds(html){const d=cpDoc(html);const ids=new Set();
  d.querySelectorAll('a[href],[onclick]').forEach(a=>{const s=(a.getAttribute('href')||'')+' '+(a.getAttribute('onclick')||'');const m=s.match(/(?:agency_detail|sale_detail)\.php\?[^'"\s]*?PK_ID=(\d{5,10})/i);if(m)ids.add(m[1]);});
  const name=cpN((d.querySelector('title')||{}).textContent||'').replace(/^부동산포스-?/,'');
  return {ids:[...ids],name};}
if(typeof module!=='undefined')module.exports={fosExtract,mkExtract,cpPost,fosOfficeIds,fosNoOf,mkNoOf,fosOfficeOf,fosViewUrl,fosEditUrl,fosOfficeUrl,mkViewUrl,MK_ADMIN};
