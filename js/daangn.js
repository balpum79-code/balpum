/* 당근부동산 — 공개 매물 화면 읽기, 같은 매물 찾기 (부동산뱅크와 대조) */
const DG_BASE='https://realty.daangn.com/';
function dgArticleId(s){s=String(s||'').trim();const m=s.match(/articles\/(\d{4,10})/)||s.match(/^(\d{4,10})$/);return m?m[1]:'';}
function dgBizId(s){s=String(s||'').trim();const m=s.match(/biz-profiles\/(\d{3,10})/)||s.match(/^(\d{3,10})$/);return m?m[1]:'';}
const dgNorm=s=>String(s==null?'':s).replace(/ /g,' ').replace(/m²|m2(?![\d])/g,'㎡').replace(/[ \t]+/g,' ').trim();

/* 금액 "2억 2,000" / "1,000 / 30" → 만원 숫자 */
function dgMan(s){s=String(s||'').replace(/,/g,'').replace(/만\s*원?/g,'').trim();const m=s.match(/(?:(\d+(?:\.\d+)?)\s*억)?\s*(\d+)?/);if(!m||(m[1]==null&&m[2]==null))return null;return Math.round((m[1]?parseFloat(m[1])*10000:0)+(m[2]?+m[2]:0));}
/* "매매 2억 2,000만원" "월세 1,000 / 30만원" "전세 2억" → {deal,price,dep,rent} */
function dgDeal(s){s=dgNorm(s);const m=s.match(/(매매|전세|월세|단기\s*임대|단기)\s*(.*)$/);if(!m)return null;const deal=/단기/.test(m[1])?'단기':m[1];const rest=m[2];
  if(deal==='월세'||deal==='단기'||/\//.test(rest)){const p=rest.split('/');return {deal,dep:dgMan(p[0]),rent:dgMan(p[1]||'')};}
  return {deal,price:dgMan(rest)};}

/* 관리비 상세보기(화면 데이터에 들어 있는 값) → "부과방식 : … / 확인 불가 사유 : … / 관리비 기준 : … / 포함항목(사용료) : … / 별도 부과 : …"
   당근 화면의 이름표(2026.12 당근 화면 코드 기준): 부과방식 FIXED 정액 관리비·ETC 기타 부과·UNAVAILABLE 확인 불가 */
const DG_FEE={WATERWORKS:'수도',ELECTRIC:'전기',GAS:'가스',INTERNET:'인터넷',TV:'TV',BOILER:'난방',HEATING:'난방',COMMON:'일반(공용) 관리비',CLEANING:'청소비',ELEVATOR:'승강기',PARKING:'주차비',ETC:'기타'};
const DG_FEE_TYPE={FIXED:'정액',ETC:'기타 부과',UNAVAILABLE:'확인 불가'};
const DG_FEE_WHY={SINGLE_HOUSE:'건축법 시행령 별표 1의 제1호 가목의 단독주택',STORE_NOT_OFFICETEL:'오피스텔 제외 상가 건물에 해당하는 경우',UNREGISTERED_OR_NEW:'미등기건물, 신축건물 등 관리비 내역이 확인불가한 경우'};
const DG_FEE_PERIOD={LAST_MONTH:'직전 월',AVG_3_MONTHS:'최근 3개월 평균',AVG_1_YEAR:'최근 1년 평균'};
const DG_FEE_BASIS={BY_INDIVIDUAL_METER:'세대별 사용량에 따라 부과',BY_REGULATIONS:'관리규약에 따라 부과',COMMON_BY_AREA_OR_UNITS_AND_USAGE_BY_METER:'공용관리비는 면적/세대별로 부과하고 사용료는 사용량에 따른 부과',ESTIMATED_BY_AGENT_DUE_TO_NO_OWNER_INFO:'중개의뢰인 관리비 미제시',SHARED_BY_UNITS:'전체 사용량을 세대수로 나누어 부과'};
/* 매물 상태·미노출 사유 (2026.12 당근 화면 코드 기준) */
const DG_STATUS={ON_GOING:'판매중',RESERVED:'예약중',TRADED:'거래완료'};
const DG_HIDE_WHY={COR_DANGEROUS_KEYWORD_DETECTED:'등기부에서 소유권 관련 우려사항 발견',RENTAL_HOUSE_DETECTED:'공공임대주택으로 확인',FAKE_SALES_TRADED:'허위·거래완료 매물 신고 확인',DUPLICATE_ARTICLE:'중복 매물 신고 확인',COMMERCIAL_PROMOTION:'업체 홍보성 게시글 신고 확인',LOOKING_FOR_REQUEST:'"구해요" 게시글 신고 확인',PERSONAL_INFO_EXPOSED:'개인정보 노출 신고 확인',HARMFUL_BUSINESS:'유해업소 게시글 신고 확인',SHOP_IN_SHOP:'샵인샵 게시글 신고 확인',SHARED_HOUSE:'쉐어하우스/하숙집 게시글 신고 확인',UNVERIFIED_SHORT_RENTAL:'미인증 집주인 단기임대 신고 확인',BROKER_ASSISTANT_CONTACT:'중개보조원 연락처 기재 신고 확인',DEVELOPER_LISTING:'분양업자 매물 신고 확인',UNAUTHORIZED_PHOTO_USE:'타인 촬영 매물사진 무단 사용 신고 확인',COR_DANGEROUS_REPORT:'등기부등본상 위험 매물 신고 확인'};
/* 화면 데이터의 값 하나: 이름표(대문자) 또는 글자. null이면 '' */
function dgVal(seg,key){const m=seg.match(new RegExp('\\b'+key+':(?:"((?:[^"\\\\]|\\\\.)*)"|null|[^,}]*)'));if(!m||m[1]==null)return '';try{return JSON.parse('"'+m[1]+'"').trim();}catch(e){return m[1].trim();}}
function dgFeeInfo(html,no){
  const a=no?html.indexOf('__typename:"Article",originalId:"'+no+'"'):-1;const seg=a>=0?html.slice(a,a+20000):html;
  const ct=dgVal(seg,'manageCostChargeType');const rc=dgVal(seg,'manageCostUnavailableReason');
  const pd=dgVal(seg,'manageCostCalculationPeriod'),pdc=dgVal(seg,'manageCostCalculationPeriodCustom');
  const bs=dgVal(seg,'manageCostEtcChargeBasis'),bsc=dgVal(seg,'manageCostEtcChargeBasisCustom');
  return {seg,ct,typ:DG_FEE_TYPE[ct]||ct,why:rc?(DG_FEE_WHY[rc]||rc):'',period:pd==='ETC'?pdc:(DG_FEE_PERIOD[pd]||pd),basis:bs==='ETC'?bsc:(DG_FEE_BASIS[bs]||bs),desc:dgVal(seg,'manageCostDescription')};
}
function dgFeeDetail(html,no){try{
  let rid='';if(no){const m=html.match(new RegExp('__typename:"Article",originalId:"'+no+'"[\\s\\S]{0,4000}?\\bid:"([\\w-]+)"'));if(m)rid=m[1];}
  const I=dgFeeInfo(html,no);
  const re=rid?new RegExp('__id:"client:'+rid+':includeManageCostOptionV3:\\d+"[^}]*\\}','g'):/__typename:"ArticleManageCostOptionDetail"[^}]*\}/g;
  /* "10만원 미만 혹은 의뢰인이 세부 내역 미제공"을 체크하면(manageCostDetailIsDisclosed:false) 체크한 포함 항목이 payOption "USED"로 옴 — 별도 부과가 아니라 포함 항목(금액 없이)
     (2.6.156 대표 12.24: 5405349 등 "공용, 기타(계단청소비…)" 포함인데 "별도 부과"로 읽어 B11g "포함 비목을 적으세요") */
  const nd=/manageCostDetailIsDisclosed:(?:!1|false)\b/.test(I.seg);const tot=+((I.seg.match(/totalManageCost:"?([\d.]+)/)||[])[1]||NaN);
  const inc=[],sep=[];for(const m of html.matchAll(re)){const o=m[0];const op=(o.match(/option:"(\w+)"/)||[])[1];const pay=(o.match(/payOption:"?(\w+)"?/)||[])[1];const fc=(o.match(/fixedCost:"?([\d.]+)"?/)||[])[1];const cn=(o.match(/customOptionName:"([^"]+)"/)||[])[1];
    const nm=(op==='ETC'&&cn?'기타('+cn+')':cn)||DG_FEE[op]||op;if(!nm||pay==='NONE')continue;if(pay==='FIXED'||pay==='INCLUDED'||nd)inc.push(nm+(fc?' '+fc+'만원':''));else sep.push(nm);}
  if(!I.ct&&!inc.length&&!sep.length)return '';
  return [I.typ?'부과방식 : '+I.typ:'',I.why?'확인 불가 사유 : '+I.why:'',nd?'세부 내역 : '+(tot>=10?'의뢰인 미제시(비목별 금액 생략)':'총 관리비 10만원 미만(비목별 금액 생략)'):'',I.period?'관리비 기준 : '+I.period:'',I.basis?'부과 기준 : '+I.basis:'',inc.length?'포함항목(사용료) : '+inc.join(', '):'',sep.length?'별도 부과 : '+sep.join(', ')+' (사용량에 따라)':'',I.desc?'관리비 설명 : '+I.desc.replace(/\s+/g,' '):''].filter(Boolean).join(' / ');
}catch(e){return '';}}

/* 공개 매물 화면 HTML → 검수용 텍스트(부동산뱅크와 같은 "항목\t값" 형식) */
function daangnExtract(html){
  const d=new DOMParser().parseFromString(html,'text/html');
  const ld=[];for(const s of d.querySelectorAll('script[type="application/ld+json"]')){try{const j=JSON.parse(s.textContent);for(const x of (j['@graph']||[j]))if(x)ld.push(x);}catch(e){}}
  const place=ld.find(x=>Array.isArray(x.additionalProperty))||{};
  const listing=ld.find(x=>[].concat(x['@type']||[]).includes('RealEstateListing'))||{};
  const AP={};(place.additionalProperty||[]).forEach(p=>{if(p&&p.name)AP[p.name]=dgNorm(p.value);});
  const sec=name=>d.querySelector('[data-guide-section="'+name+'"]');
  const rows={};d.querySelectorAll('[data-guide-row]').forEach(r=>{const k=r.getAttribute('data-guide-row').trim();const kids=[...r.children];const v=dgNorm((kids.length>1?kids.slice(1).map(x=>x.textContent).join(' '):r.textContent.replace(k,'')).replace(/상세보기|복사/g,''));if(k&&!(k in rows))rows[k]=v;});
  const h1=dgNorm((d.querySelector('h1')||{}).textContent);
  const h2=[...d.querySelectorAll('h2')].map(h=>dgNorm(h.textContent));
  const dealTxt=h2.find(t=>/^(매매|전세|월세|단기)/.test(t))||(h1.match(/(매매|전세|월세|단기)[^|]*$/)||[''])[0];
  const D=dgDeal(dealTxt)||{};
  const T=el=>{if(!el)return '';const c=el.cloneNode(true);c.querySelectorAll('script,style,svg,h2,button').forEach(x=>x.remove());c.querySelectorAll('br').forEach(b=>b.replaceWith('\n'));c.querySelectorAll('p,div,li').forEach(x=>x.append('\n'));return c.textContent.replace(/ /g,' ').replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();};
  const descEl=sec('매물 설명');const descP=descEl&&descEl.querySelector('p');
  const desc=descP?descP.textContent.replace(/ /g,' ').replace(/\r/g,'').replace(/\n{3,}/g,'\n\n').trim():T(descEl);
  const locEl=sec('위치');let loc=AP.streetAddress||'';
  const addr=(place.address&&place.address.streetAddress)||dgNorm(place.name)||'';
  if(locEl){const a=[...locEl.querySelectorAll('span')].map(x=>dgNorm(x.textContent)).find(t=>/(시|군|구)\s/.test(t)&&/\d|동|리/.test(t)&&t.length<120);loc=a||addr;}else loc=addr;
  loc=dgNorm(loc).replace(/[\s·]+$/,'');
  const kind=AP.propertyType||'';const use=rows['건축물 용도']||AP.buildingUsage||'';
  const L=[];const fields={};const put=(k,v)=>{v=dgNorm(v);if(!v)return;fields[k]=v;L.push(k+'\t'+v);};
  put('매물종류',kind);
  put('소재지',loc||addr);
  put('거래유형',D.deal||'');
  if(D.deal==='매매')put('매매가',D.price!=null?D.price.toLocaleString()+' 만원':'');
  else if(D.deal==='전세')put('전세가',D.price!=null?D.price.toLocaleString()+' 만원':'');
  else if(D.deal)put('보증금/월세',(D.dep!=null?D.dep.toLocaleString():'')+'/'+(D.rent!=null?D.rent.toLocaleString():'')+' 만원');
  put('건축물용도',use);
  const R=k=>rows[k]||'';
  const area=v=>dgNorm(v).replace(/\s*\([\d.]+\s*평\)/,'');
  if(R('전용면적')||place.floorSize)put('전용면적',R('전용면적')?area(R('전용면적')):(place.floorSize.value+' ㎡'));
  if(R('공급면적')||AP.supplyArea)put('공급/계약면적',area(R('공급면적')||AP.supplyArea));
  if(R('대지면적'))put('대지면적',area(R('대지면적')));
  if(R('연면적'))put('연면적',area(R('연면적')));
  {const fl=R('층')||((AP.floor||'')+(AP.topFloor?' / '+AP.topFloor:''));const m=fl.match(/^\s*(.+?)\s*\/\s*(\d+)\s*층/);
    /* 해당 층을 비우고 전체 층수만 넣으면 "최고층 3층"으로 나옴(단독·건물 전체 등) → 총 층수만 있는 것으로 */
    const tm=fl.match(/^\s*(?:최고층|총|전체)\s*(\d+)\s*층\s*$/);
    if(tm)put('총층수',tm[1]+'층');else put('해당층/총층',m?(m[1].replace(/층$/,'')+' / '+m[2]+'층'):fl);}
  {const rb=R('방/욕실 수');const r=(rb.match(/방\s*(\d+)/)||[])[1]??(place.numberOfRooms!=null?String(place.numberOfRooms):'');const b=(rb.match(/욕실\s*(\d+)/)||[])[1]??(place.numberOfBathroomsTotal!=null?String(place.numberOfBathroomsTotal):'');if(r!=='')put('방수',r+'개');if(b!=='')put('욕실수',b+'개');}
  put('방향',R('방향')||AP.buildingOrientation);
  {const pk=R('총 주차 대수')||AP.parking;put('총주차대수',/^(불가|불가능|없음)$/.test(pk)?'주차 '+pk:pk);}
  {const FI=dgFeeInfo(html,R('매물번호'));const fv=R('관리비')||AP.manageCost||'';
    /* 확인 불가: 화면에는 "확인 필요"만 보이고 사유는 상세보기(팝업)에 있음 → 사유를 함께 적어 검수 */
    put('관리비',FI.ct==='UNAVAILABLE'?(fv&&!/확인\s*불가/.test(fv)?fv+' — ':'')+'확인 불가'+(FI.why?' (사유: '+FI.why+')':''):fv);}
  {const fd=dgFeeDetail(html,R('매물번호'));if(fd)put('관리비 상세',fd);}
  /* 화면의 "지번" 버튼(도로명↔지번 전환)으로 보이는 지번 주소 */
  const AI=dgFeeInfo(html,R('매물번호'));const jibun=dgVal(AI.seg,'publicJibunAddress');
  if(jibun&&jibun!==loc)put('지번',jibun);
  const stc=dgVal(AI.seg,'status');const hidden=/\bisHide:!0/.test(AI.seg.slice(0,600));const invis=dgVal(AI.seg,'invisibleReason');
  /* 상태는 검수 글에 넣지 않음("거래완료" 글자가 계약 매물 표현(C7)으로 잘못 잡히지 않게) — 판정은 dgPost에서 */
  if(stc)fields['거래상태']=(DG_STATUS[stc]||stc)+(hidden?' (숨김)':'');
  put('입주가능일',R('입주 가능일')||AP.moveInDate);
  put('사용승인일',(R('사용승인일 (연식)')||R('사용승인일')||'').replace(/\s*\(\d+년차\)/,'')||(place.yearBuilt?place.yearBuilt+'년':''));
  for(const k of ['권리금','융자금','현재 업종','업종','난방','해당 동','동']){if(R(k))put(k.replace(/\s+/g,''),R(k));}
  const no=R('매물번호')||(String(listing.url||'').match(/articles\/(\d+)/)||[])[1]||'';
  const seller=listing.offers&&listing.offers.seller&&listing.offers.seller.name||'';
  if(desc){L.push('상세설명');L.push(desc);}
  if(seller)L.push('중개사무소\t'+seller);
  return {ok:!!(D.deal&&(rows['매물번호']||place.additionalProperty)),no,title:h1,text:L.join('\n'),fields,kind,seller,
    status:stc,hidden,invisible:invis?(DG_HIDE_WHY[invis]||invis):'',jibun,
    type:typeof kindToType==='function'?kindToType(/빌라|투룸/.test(kind)?(/단독|다가구|다중|공동|다세대|연립|오피스텔/.test(use)?'투룸':'빌라'):kind,use,''):'auto',D};
}

/* 프로필 목록 카드 글 → 비교용 값 */
function dgCard(it){const t=dgNorm(String(it.t||'').replace(/\n/g,' ¦ '));const parts=t.split('¦').map(s=>s.trim()).filter(s=>s&&s!=='·');
  const dealPart=parts.find(p=>/^(매매|전세|월세|단기)/.test(p))||'';const D=dgDeal(dealPart)||{};
  const am=t.match(/(전용|공급|계약|연|대지)\s*[\d.]+\s*평\s*\(([\d.]+)\s*㎡\)/);const fm=t.match(/(반지하|옥탑|저층|중층|고층|지하\s*\d+\s*층|\d+\s*층)/);
  const di=parts.indexOf(dealPart);const where=di>=0&&parts[di+1]&&!/평|층/.test(parts[di+1])?parts[di+1]:'';
  return {id:String(it.id),kind:parts[0]||'',D,areaKind:am?am[1]:'',area:am?parseFloat(am[2]):null,floor:fm?fm[1].replace(/\s/g,'').replace(/^(\d+)층$/,'$1'):'',where,raw:t};}

/* 부동산뱅크 추출값 → 비교 기준 */
function dgBankKey(x){const f=x.fields||{};const g=k=>f[k]||'';
  const dealRaw=g('거래유형');const deal=/매매/.test(dealRaw)?'매매':/전세/.test(dealRaw)?'전세':/월세/.test(dealRaw)?'월세':/단기/.test(dealRaw)?'단기':'';
  let price=null,dep=null,rent=null;
  if(deal==='매매')price=dgMan(g('매매가')||g('매물가'));else if(deal==='전세')price=dgMan(g('전세가')||g('보증금')||g('매물가'));
  else{const v=g('보증금/월세')||g('매물가');const p=v.split('/');dep=dgMan(p[0]);rent=dgMan(p[1]||'');}
  const num=s=>{const m=String(s||'').replace(/,/g,'').match(/([\d.]+)\s*㎡/)||String(s||'').replace(/,/g,'').match(/([\d.]+)/);return m?parseFloat(m[1]):null;};
  const excl=num(g('전용면적'));const supply=num((g('공급/계약면적')||g('공급면적')||g('계약면적')).split('/')[0]);const gross=num(g('연면적'));
  const fl=g('해당층/총층')||g('지하층/총층');const floor=(fl.match(/^\s*([^/]+?)\s*\//)||[])[1]||'';
  const addr=g('소재지');const dong=(addr.match(/([가-힣0-9]+(?:동|리|가))(?:\s|$|\d)/)||[])[1]||'';
  return {deal,price,dep,rent,excl,supply,gross,floor:floor.replace(/층$/,'').trim(),dong,addr};}

const dgPriceEq=(k,D)=>k.deal&&D.deal===k.deal&&(k.deal==='매매'||k.deal==='전세'?(k.price!=null&&k.price===D.price):(k.dep===D.dep&&k.rent===D.rent));
function dgFloorEq(a,b){a=String(a||'').replace(/층/g,'');b=String(b||'').replace(/층/g,'');if(!a||!b)return null;const na=/^\d+$/.test(a),nb=/^\d+$/.test(b);if(na&&nb)return +a===+b;return a.replace(/\s/g,'')===b.replace(/\s/g,'');}
/* 후보 고르기: 같은 거래·가격 → 면적·층으로 순위. samePrice=false 면 가격 빼고(가격 바뀐 매물 찾기) */
function dgCandidates(k,items,samePrice){
  const out=[];
  for(const it of items){const c=dgCard(it);if(!c.D.deal||c.D.deal!==k.deal)continue;
    if(samePrice&&!dgPriceEq(k,c.D))continue;
    let s=samePrice?3:0;
    /* 당근 카드는 평은 공급, ㎡는 전용인 경우가 있어 뱅크의 전용·공급·연면적 중 가장 가까운 값과 비교 */
    const bases=[k.excl,k.supply,k.gross].filter(v=>v!=null);
    if(c.area!=null&&bases.length){const dA=Math.min(...bases.map(b=>Math.abs(c.area-b)));if(dA<=1.01)s+=2;else if(dA<=3)s+=0.5;else s-=3;}
    const fe=dgFloorEq(k.floor,c.floor);if(fe===true)s+=1;else if(fe===false)s-=1;
    if(k.dong&&c.where&&c.where.includes(k.dong))s+=1;
    if(!samePrice&&s<2.5)continue;
    out.push({c,s});}
  return out.sort((a,b)=>b.s-a.s);
}
/* 후보 화면을 열어 확정: 전용면적(0.06㎡ 이내)과 동이 같아야 같은 매물 */
function dgVerify(k,dx){const f=dx.fields||{};const num=s=>{const m=String(s||'').replace(/,/g,'').match(/([\d.]+)/);return m?parseFloat(m[1]):null;};
  const e=num(f['전용면적']);const sameArea=(k.excl!=null&&e!=null)?Math.abs(k.excl-e)<=0.06:(k.supply!=null&&num(f['공급/계약면적'])!=null?Math.abs(k.supply-num(f['공급/계약면적']))<=0.06:null);
  const sameDong=k.dong?String(f['소재지']||'').includes(k.dong):null;
  return {sameArea,sameDong,ok:sameArea!==false&&sameDong!==false&&(sameArea===true||sameDong===true)};}

function dgPost(r,dx){
  /* 당근 화면에는 사무소 정보가 링크로만 보임 → 개별 "없음" 대신 하나로 묶어 확인 필요로 */
  const off=r.out.filter(o=>/^A[2-5]$/.test(o.id));
  r.out=r.out.filter(o=>!/^A[2-5]$/.test(o.id)&&o.id!=='B4w');
  if(off.length){const names=off.map(o=>o.t.replace(/이?가? 없습니다.*$/,'').replace(/^등록관청에 신고된 /,'').replace(/\(개업공인중개사\)\s*/,'').trim());
    r.out.unshift({id:'DG1',lv:'w',cat:'명시사항',t:'당근 매물 화면에 바로 보이지 않는 사무소 정보: '+names.join(', '),d:'당근은 이 정보를 "중개사무소 정보"(프로필)·"전화번호 보기"로만 보여 줍니다',b:'영 제17조의2①1호 · 명시사항 고시 제4조 — 링크 표시로 충분한지는 확인되지 않음',fix:'매물 설명 끝에 "중개사무소 명칭·소재지·등록번호·대표자·전화번호"를 함께 적어 두세요.'});}
  if(dx&&dx.invisible)r.out.unshift({id:'DG5',lv:'w',cat:'플랫폼',t:'당근에서 미노출 처리된 매물입니다 — '+dx.invisible,d:'당근이 신고·점검으로 이 매물을 다른 사람에게 보여 주지 않고 있습니다',b:/중개보조원/.test(dx.invisible)?'법 제18조의2① 후단 (중개보조원에 관한 사항 명시 금지) · 당근 운영정책':'당근 운영정책(신고 확인)',fix:'당근 중개사 화면에서 사유를 확인해 고치세요. 같은 내용이 부동산뱅크·네이버 광고에도 있으면 함께 고치세요.'});
  else if(dx&&dx.hidden)r.out.unshift({id:'DG5',lv:'r',cat:'플랫폼',t:'당근에서 "숨김" 상태인 매물입니다',d:'다른 사람에게는 보이지 않습니다',b:'당근 매물 상태',fix:'다시 광고하려면 내용을 고친 뒤 숨김을 푸세요.'});
  if(dx&&dx.status==='RESERVED')r.out.unshift({id:'DG4',lv:'w',cat:'계약 매물',t:'당근에서 "예약중"으로 표시된 매물입니다 — 계약됐는지 확인하세요',d:'예약중은 계약이 진행 중이라는 뜻일 수 있습니다',b:'부당광고 고시 제5조②2호 (계약된 줄 알고도 광고 — 영 제17조의2④1호, 별표2 400만원)',fine:400,fix:'계약이 됐다면 당근은 "거래완료"로 바꾸고, 부동산뱅크·네이버 등 다른 곳의 같은 광고도 모두 내리세요. 아직 계약 전이면 그대로 두어도 됩니다.'});
  else if(dx&&dx.status==='TRADED')r.out.unshift({id:'DG4',lv:'w',cat:'계약 매물',t:'당근에서 "거래완료"로 표시된 매물입니다 — 다른 곳 광고를 내리세요',d:'당근에는 거래완료로 보입니다',b:'부당광고 고시 제5조②2호 (계약된 줄 알고도 광고 — 영 제17조의2④1호, 별표2 400만원)',fine:400,fix:'부동산뱅크·네이버 등 다른 곳에 같은 매물 광고가 남아 있으면 지금 지우세요.'});
  /* 당근은 층 정보에서 "건물 전체"를 고르면 전체·해당 층 칸이 막혀 총 층수를 넣을 수 없음 → 매물 설명에 쓰게 안내 */
  {const fl=String(((dx&&dx.fields)||{})['해당층/총층']||'');const o=r.out.find(o=>o.id==='B6');
    if(o&&/건물\s*전체/.test(fl)){o.t='총 층수가 없습니다 — 당근에서 "건물 전체"를 고르면 층수 칸이 막힙니다';o.d='당근 층: 건물 전체';o.dgWhole=1;
      o.b='명시사항 고시 제6조6호(건축물대장에 기재된 총 층수) · 국토부 문답 명시사항 5(총 층수는 필수, 단독주택은 해당 층만 생략) · 문답 명시사항 18(플랫폼 양식으로 못 쓰면 상세설명란에 쓰면 충분)';
      o.fix='당근 매물 수정 → 층 정보에서 "건물 전체" 체크를 풀고, "전체" 칸에 건축물대장의 총 층수를 넣고 "해당" 칸은 비워 두세요(당근에 "최고층 ○층"으로 나옵니다). 또는 매물 설명 맨 위에 "총 [확인 필요]층(지상 [확인 필요]층·지하 없음), 건물 전체"처럼 쓰세요. "1층·2층"처럼 층별 설명만 있으면 총 층수로 보기 어렵습니다.';}}
  /* 주차: 당근은 "가능/불가능"을 고르고, "가능"이면 아래에 "총 ○대·세대당 ○대" 칸이 나옴. 숫자를 안 넣었거나 "불가능"이면 숫자가 안 보임 */
  {const o=r.out.find(o=>o.id==='B10');const pv=String(((dx&&dx.fields)||{})['총주차대수']||'');
    if(o&&dx){o.t=/불가/.test(pv)?'당근에 "주차 불가능"만 보이고 주차대수(숫자)가 없습니다':'당근에 주차대수(숫자)가 보이지 않습니다'+(pv?' — "'+pv+'"':'');
      o.b='명시사항 고시 제6조10호(건축물대장상 주차대수 또는 세대당 주차대수를 구분해 표시, 실제와 다르면 함께 표시) · 문답 명시사항 18(플랫폼 칸이 없으면 상세설명란에)';
      o.fix=/불가/.test(pv)?'건축물대장에 주차대수가 없으면 매물 설명에 "주차대수 0대(건축물대장 기준)"처럼 숫자로 쓰세요. 당근은 "불가능"을 고르면 숫자 칸이 없습니다.':'당근 매물 수정 → 주차 "가능"을 고르면 나오는 "총 ○대 · 세대당 ○대" 칸에 건축물대장 숫자를 넣으세요. 숫자 칸이 나오지 않는 매물 종류면 매물 설명에 "주차대수: 건축물대장 총 ○대(실제 ○대 주차 가능)"처럼 쓰세요.';}}
  r.cnt={v:r.out.filter(o=>o.lv==='v').length,w:r.out.filter(o=>o.lv==='w').length,r:r.out.filter(o=>o.lv==='r').length};
  return r;}
/* 당근 중개사 화면의 매물 수정 주소 (매물번호 = 공개 매물 화면 번호) */
const dgEditUrl=id=>DG_BASE+'ceo/articles/'+String(id).replace(/\D/g,'')+'/edit';
/* ── 같은 매물인지 판정 (엉뚱한 매물을 고치지 않도록) ──
   'sure'  : 호실을 가르는 값(면적·건물·동·해당층)이 모두 있고 같으며 가격도 같음 → 수정 바로가기를 줌
   'maybe' : 비슷하지만 확인할 값이 없거나(동·층 없음) 가격·방향·방/욕실이 다름 → 수정 바로가기 없이 "같은 매물인지 확인"
   'no'    : 면적·건물·법정동·아파트 동·해당층 중 하나라도 다름 → 다른 매물(같은 단지의 다른 호실 등) */
function aptDongOf(s){s=String(s||'');const m=s.match(/\(([^()]*)\)\s*(.*)$/);if(!m)return '';
  const seg=(m[1].split(',').slice(1).join(',')+' '+m[2]).trim();
  const mm=seg.match(/(\d{1,4}|[A-Za-z]|[가나다라마바사아자차카타파하]|에이|비|씨|디)\s*동(?![가-힣])/);return mm?mm[1].toUpperCase():'';}
function dongNo(v){const m=String(v||'').replace(/\s+/g,'').match(/^(\d{1,4}|[A-Za-z]|[가나다라마바사아자차카타파하]|에이|비|씨|디)동?$/);return m?m[1].toUpperCase():'';}
function dgIdent(f,P){const dn=dongNo(f['해당동'])||aptDongOf(f['소재지']);const fl=P&&P.floor&&P.floor.cur;
  return [dn?dn+'동':'',fl?(/^\d+$/.test(fl)?fl+'층':fl):'',f['전용면적']||''].filter(Boolean).join(' ');}
function dgMatch(x,dx,k){
  k=k||dgBankKey(x);const fa=x.fields||{},fb=dx.fields||{};
  const a=parse(x.text),b=parse(dx.text);
  const num=s=>{const m=String(s||'').replace(/,/g,'').match(/([\d.]+)/);return m?parseFloat(m[1]):null;};
  const no=why=>({level:'no',why:[why],miss:[],ident:dgIdent(fb,b),bident:dgIdent(fa,a)});const miss=[];
  /* 1. 면적: 두 광고에 다 있는 면적(전용·공급·연면적·대지)은 모두 0.06㎡ 안에서 같아야 */
  const pairs=[[k.excl,num(fb['전용면적'])],[k.supply,num(fb['공급/계약면적'])],[k.gross,num(fb['연면적'])],[num(fa['대지면적']),num(fb['대지면적'])]].filter(p=>p[0]!=null&&p[1]!=null);
  for(const [p,q] of pairs)if(Math.abs(p-q)>0.06)return no('면적이 다름('+p+'㎡ / '+q+'㎡)');
  if(!pairs.length)miss.push('면적을 비교할 수 없음');
  /* 2. 건물: 사용승인 연도·총층 */
  let bld=0;
  if(a.appr&&b.appr&&a.appr.y&&b.appr.y){if(+a.appr.y!==+b.appr.y)return no('사용승인 연도가 다름');bld++;}
  if(a.floor.total&&b.floor.total){if(+a.floor.total!==+b.floor.total)return no('총층이 다름');bld++;}
  if(!bld)miss.push('같은 건물인지 확인할 값(사용승인·총층)이 없음');
  /* 3. 법정동: 당근 주소 괄호 안의 동이 다르면 다른 매물 */
  const ld=(String(fb['소재지']||'').match(/\(([가-힣0-9]+(?:동|리|가))[,)]/)||[])[1];
  if(k.dong&&ld&&ld!==k.dong)return no('동네가 다름('+k.dong+' / '+ld+')');
  /* 4. 아파트 동(102동 등) */
  const da=dongNo(fa['해당동'])||((dgAddrOf(fa['주소']||'')||{}).bd||'')||dongNo((String(x.title||'').match(/\s(\d{1,4})\s*동\s/)||[])[1]),db=dongNo(fb['해당동'])||aptDongOf(fb['소재지']);
  if(da&&db&&da!==db)return no('동이 다름('+da+'동 / '+db+'동)');
  const oneDong=!!da!==!!db,oneDongTxt='한쪽에만 동('+(da||db)+'동)이 있어 같은 동인지 모름';let floorEq=false;
  /* 5. 해당층: 건물 전체 매물이 아니면 꼭 같아야 */
  if(!(a.whole&&b.whole)){const ca=a.floor.cur,cb=b.floor.cur;
    if(ca&&cb){const na=/^\d+$/.test(ca),nb=/^\d+$/.test(cb);
      if(na&&nb){if(+ca!==+cb)return no('해당층이 다름('+ca+'층 / '+cb+'층)');floorEq=true;}
      else if(na!==nb)miss.push('층 표기가 달라(숫자/저·중·고) 같은 층인지 모름');
      else if(ca.replace(/층/g,'')!==cb.replace(/층/g,''))return no('해당층이 다름('+ca+' / '+cb+')');}
    else miss.push('한쪽에 해당층이 없어 같은 호실인지 모름');}
  /* 5-2. 지번: 당근 "지번" 버튼 뒤 주소와 뱅크 소재지 지번이 같은 동인데 번지가 다르면 확인 필요(대표지번 표기 차이가 있을 수 있어 "다른 매물"로 단정하지 않음) */
  {const jb=s=>{const m=[...String(s||'').matchAll(/([가-힣0-9]+(?:동|리|가))\s*(산\s*)?(\d{1,5})(?:\s*-\s*(\d{1,5}))?(?![\d가-힣])/g)].pop();return m?{d:m[1],n:(m[2]?'산':'')+m[3]+(m[4]?'-'+m[4]:'')}:null;};
    let ja=jb(fa['소재지']);if(!ja){const um=(String(fa['소재지']||'').match(/([가-힣]+\d*(?:동|리|가))\s*$/)||[])[1];const pj=dgJbParen(fa['단지명']);if(um&&pj)ja={d:um,n:pj};}const jbb=jb(fb['지번']);
    if(ja&&jbb&&ja.d===jbb.d&&ja.n!==jbb.n)miss.push('지번이 다름('+ja.n+' / '+jbb.n+')');}
  /* 6. 같은 호실이라도 다르면 확인할 것: 가격·방향·방/욕실 */
  const D=dgDeal((fb['매매가']?'매매 '+fb['매매가']:fb['보증금/월세']?(fb['거래유형']||'월세')+' '+fb['보증금/월세']:fb['전세가']?'전세 '+fb['전세가']:''))||{};
  const priceEq=!!(D.deal&&dgPriceEq(k,D));if(D.deal&&!priceEq)miss.push('가격이 다름');
  const ra=a.rooms||{},rb=b.rooms||{};if((ra.r!=null&&rb.r!=null&&ra.r!==rb.r)||(ra.b!=null&&rb.b!=null&&ra.b!==rb.b))miss.push('방·욕실 수가 다름');
  const fd=s=>{const m=String(s||'').match(/(북동|북서|남동|남서|동|서|남|북)향/);return m?({'북동':45,'북서':315,'남동':135,'남서':225,'동':90,'서':270,'남':180,'북':0})[m[1]]:null;};
  const xa=fd(fa['방향']),xb=fd(fb['방향']);if(xa!=null&&xb!=null){const d=Math.abs(xa-xb)%360;if(Math.min(d,360-d)>=90)miss.push('방향이 다름');}
  /* 동이 한쪽에만 있을 때: 아파트가 아니고 면적·건물(사용승인·총층)·해당층·가격·방향 등이 모두 같으면 같은 매물로 봄(빌라 "1동" 표기 차이가 흔함).
     같은 조건의 당근 매물이 둘 이상이면 dgFindMatch가 "어느 것인지 모름"으로 돌림 */
  const note=[];
  if(oneDong){const aptLike=/아파트|주상복합/.test([x.kind,dx.kind,fa['매물종류'],fb['매물종류']].join(' '));
    if(!aptLike&&!miss.length&&pairs.length&&bld&&floorEq&&priceEq)note.push('동('+(da||db)+'동)이 한쪽 광고에만 있음 — 면적·건물·층·가격이 모두 같아 같은 매물로 봄');
    else miss.unshift(oneDongTxt);}
  return {level:miss.length?'maybe':'sure',miss,note,why:[],ident:dgIdent(fb,b),bident:dgIdent(fa,a)};
}
/* 예전 이름 유지(테스트·다른 화면 호환) */
function dgIdOk(x,dx){return dgMatch(x,dx).level!=='no';}
/* 당근 목록에서 같은 매물 찾기 — 한 건 검수·일괄 점검 공용.
   같은 가격 후보를 여러 개 열어 보고, 'sure'가 딱 하나일 때만 확정. 둘 이상이면 'maybe'(어느 것인지 모름).
   opt.pair: 사장님이 "같은 매물 맞음"으로 확인해 둔 당근 번호, opt.not: "다른 매물"로 표시한 번호들 */
/* ── 주소로 같은 매물 찾기 (2026.12.9) ──
   당근 중개소 홈 목록은 주소가 지번·동·층·호까지 다 나옴. 부동산뱅크는 소재지(지번) + 해당동·해당층 + 관리자 목록 "매물상세"(동·호).
   지번이 같고 호수까지 같으면 같은 매물로 확정. 호수가 한쪽에 없으면 지번·동·층이 같은 매물이 하나이고 면적·가격 중 하나가 맞을 때만 확정. */
const DG_ABC={'에이':'A','비':'B','씨':'C','디':'D'};
const dgBd=s=>{let v=String(s||'').replace(/^제/,'').replace(/동$/,'').replace(/\s/g,'').toUpperCase();return DG_ABC[v]||v;};
/* 층은 둘 다 지상 숫자일 때만 비교(지하·반지하·B1 표기는 사이트마다 달라 비교하지 않음) */
const dgFlOk=(a,b)=>!(/^\d+$/.test(a||'')&&/^\d+$/.test(b||''))||+a===+b;
function dgAddrOf(s){
  s=String(s||'').replace(/\s+/g,' ').trim();if(!s)return null;
  const br=(s.match(/\[([^\]]+)\]/)||[])[1]||'';const main=s.replace(/\[[^\]]*\]/g,' ').replace(/\s+/g,' ');
  const jre=/(^|[\s(,])([가-힣]+\d*(?:동|리|가))\s+(산\s*)?(\d{1,5})(?:\s*-\s*(\d{1,5}))?(?![\d가-힣])/;
  let src=main,m=jre.exec(main);if(!m&&br){src=' '+br;m=jre.exec(src);}
  const r={umd:'',jb:'',bd:'',fl:'',ho:'',part:/일부/.test(s)};
  if(m){r.umd=m[2];r.jb=(m[3]?'산':'')+(+m[4])+(m[5]&&+m[5]?'-'+(+m[5]):'');}
  else if(/[가-힣](?:시|군|구)\s/.test(main))return r; /* 지번 없는 주소("…원미구 원미동")에서 법정동을 건물 동으로 읽지 않게 */
  const rest=(m&&src===main?main.slice(m.index+m[0].length):main).replace(/제\s*(?=[\dA-Za-z가-힣])/g,'');
  const fm=rest.match(/(지하\s*\d+|B\s*\d+|\d+)\s*층/);if(fm)r.fl=fm[1].replace(/\s/g,'').replace(/^B/i,'지하');
  const hm=rest.match(/([A-Za-z]?\d+(?:-\d+)?)\s*호/);if(hm){let h=hm[1];if(/-/.test(h)){const pr=h.split('-');r.bd=dgBd(pr[0]);h=pr[1];}r.ho=h.replace(/^0+(?=\d)/,'').toUpperCase();}
  /* 여러 호실을 묶은 매물("1층 일부(105호, 106호)", "105·106호"): 호수를 모두 모아 하나라도 같으면 같은 호실로 봄 */
  r.hos=[...rest.matchAll(/([A-Za-z]?\d{1,5})(?=\s*(?:호|[,·~]\s*[A-Za-z]?\d{1,5}\s*호))/g)].map(m=>m[1].replace(/^0+(?=\d)/,'').toUpperCase());if(r.ho&&!r.hos.includes(r.ho))r.hos.unshift(r.ho);
  const dm=rest.match(/(?:^|\s)([A-Za-z가-힣0-9]{1,6})\s*동(?=\s*(?:지하\s*)?\d+\s*층|\s*\d+\s*호|\s*$)/);if(dm&&!r.bd)r.bd=dgBd(dm[1]);
  return r;}
/* 부동산뱅크 쪽 주소: 소재지 지번 + 해당동 + 해당층 + 매물상세(관리자 목록의 동·층·호) */
/* 단지명 끝 괄호의 지번 — 부동산뱅크는 빌라 등의 지번을 소재지가 아니라 단지명에 붙임("하이트뷰(55-20)") */
function dgJbParen(s){const m=String(s||'').match(/\((?:[가-힣]+\d*(?:동|리|가)\s*)?(산\s*)?(\d{1,5})(?:\s*-\s*(\d{1,5}))?\)\s*$/);return m?(m[1]?'산':'')+(+m[2])+(m[3]&&+m[3]?'-'+(+m[3]):''):'';}
function dgAddrBank(x,detail,addr2,name2){const f=(x&&x.fields)||{};const a=dgAddrOf(f['소재지']||'')||{umd:'',jb:'',bd:'',fl:'',ho:''};
  /* 소재지에 지번이 없으면: 단지명 괄호 지번 → 관리자 목록 소재지 → 매물상세 앞 숫자 */
  if(!a.jb){const um=(String(f['소재지']||'').match(/([가-힣]+\d*(?:동|리|가))\s*$/)||[])[1]||'';const pj=dgJbParen(f['단지명'])||dgJbParen(name2);
    if(um&&pj){a.umd=um;a.jb=pj;}
    else if(addr2){const b2=dgAddrOf(addr2);if(b2&&b2.jb){a.umd=b2.umd;a.jb=b2.jb;}}}
  /* 상가 등은 소재지에 지번이 없고 매물상세 앞에 있음("60-8 1층 일부") */
  if(!a.jb){const jm=String(detail||'').trim().match(/^(산\s*)?(\d{1,5})(?:\s*-\s*(\d{1,5}))?(?=\s|$)/);const um=String(f['소재지']||'').match(/([가-힣]+\d*(?:동|리|가))\s*$/);
    if(jm&&um){a.umd=um[1];a.jb=(jm[1]?'산':'')+(+jm[2])+(jm[3]&&+jm[3]?'-'+(+jm[3]):'');}}
  const d=dgAddrOf(detail||'')||{};if(d.ho){a.ho=d.ho;a.hos=d.hos;}if(d.bd&&!a.bd)a.bd=d.bd;if(d.fl&&!a.fl)a.fl=d.fl;
  /* 부동산뱅크 매물 화면의 "주소" 칸(동·호: "1동 202호") */
  const z=dgAddrOf(f['주소']||'')||{};if(z.ho&&!a.ho){a.ho=z.ho;a.hos=z.hos;}if(z.bd&&!a.bd)a.bd=z.bd;if(z.fl&&!a.fl)a.fl=z.fl;
  if(!a.bd&&f['해당동'])a.bd=dgBd(String(f['해당동']).replace(/\s/g,''));
  if(!a.fl){const k=dgBankKey(x);if(/^(지하)?\d+$/.test(k.floor||''))a.fl=k.floor;}
  return a;}
/* 'ho' 호수까지 같음 · 'same' 지번(·동·층) 같음(호수 비교 못 함) · 'no' 다름 · null 비교 못 함 */
function dgAddrCmp(a,b){if(!a||!b||!a.jb||!b.jb)return null;if(a.umd!==b.umd||a.jb!==b.jb)return 'no';
  if(a.bd&&b.bd&&a.bd!==b.bd)return 'no';if(!dgFlOk(a.fl,b.fl))return 'no';
  const hn=h=>String(h||'').replace(/^([A-Z]?)0+(?=\d)/,'$1');if(a.ho&&b.ho){const ha=(a.hos&&a.hos.length?a.hos:[a.ho]).map(hn),hb=(b.hos&&b.hos.length?b.hos:[b.ho]).map(hn);return ha.some(h=>hb.includes(h))?'ho':'no';}return 'same';}
/* 화면·엑셀에 보여 줄 주소 — 광고업체 쪽(소재지 + 단지명 괄호 지번 + 동·층·호), 당근 쪽(중개소 목록 주소에서 도 이름만 뺌) */
function dgAddrTxt(x,detail,addr2,name2){const f=(x&&x.fields)||{};const a=dgAddrBank(x,detail,addr2,name2);let s=String(f['소재지']||addr2||'').replace(/^(경기도?|서울(?:특별시)?|인천(?:광역시)?|[가-힣]+광역시|[가-힣]+특별자치(?:시|도))\s+/,'').trim();
  if(a.jb&&s.indexOf(a.jb)<0)s+=' '+a.jb;const u=[a.bd?a.bd+'동':'',a.fl?a.fl+'층':'',a.ho?a.ho+'호':''].filter(Boolean).join(' ');return (s+(u?' · '+u:'')).trim();}
function dgItemAddr(s){return String(s||'').replace(/(^|\s)(경기도|서울특별시|인천광역시|[가-힣]+광역시|[가-힣]+특별자치(?:시|도))\s+/,'$1').trim();}
function dgAddrFind(x,items,detail,addr2,name2){
  const rows=(items||[]).filter(it=>it&&it.addr);if(!rows.length)return null;
  const a=dgAddrBank(x,detail,addr2,name2);if(!a.jb)return null;const k=dgBankKey(x);
  const hits=[];for(const it of rows){const b=dgAddrOf(it.addr);const c=dgAddrCmp(a,b);if(!c||c==='no')continue;const cd=dgCard(it);if(cd.D.deal&&k.deal&&cd.D.deal!==k.deal)continue;hits.push({it,b,c,cd});}
  /* 같은 호실이 숨김·거래완료로도 남아 있으면 지금 광고 중(판매중·예약중)인 것을 고름 */
  const pub=h=>!h.it.st||/^(판매중|예약중|광고중)/.test(h.it.st);
  let strong=hits.filter(h=>h.c==='ho');if(strong.length>1&&strong.filter(pub).length>=1)strong=strong.filter(pub);
  if(strong.length===1){const h=strong[0];return {sure:h.it,how:'지번'+(a.bd&&h.b.bd?'·동':'')+(a.fl&&h.b.fl?'·층':'')+'·호수'};}
  if(strong.length>1)return {maybe:strong.map(h=>h.it),how:'호수까지 같은 당근 매물이 '+strong.length+'건'};
  let hs=hits;if(hs.length>1&&hs.filter(pub).length>=1)hs=hs.filter(pub);
  if(hs.length===1){const h=hs[0];const py=parseFloat(h.it.py);const m2=isFinite(py)?py*3.3058:null;const bases=[k.excl,k.supply,k.gross].filter(v=>v!=null);
    const areaOk=m2!=null&&bases.some(b=>Math.abs(b-m2)<=Math.max(1.5,b*0.03));const priceOk=dgPriceEq(k,h.cd.D);
    if(areaOk||priceOk)return {sure:h.it,how:'지번'+(a.bd||h.b.bd?'·동':'')+(a.fl||h.b.fl?'·층':'')+(priceOk?'·가격':'·면적')};
    return {maybe:[h.it],how:'지번'+(a.fl?'·층':'')+'은 같은데 면적·가격이 다름'};}
  if(hs.length>1)return {maybe:hs.map(h=>h.it),how:'지번'+(a.fl?'·층':'')+'이 같은 당근 매물이 '+hs.length+'건 — 호수를 확인하세요'};
  return {none:true};}
async function dgFindMatch(x,items,fetchFn,opt){
  opt=opt||{};const k=dgBankKey(x);const seen=new Set(opt.not||[]);const sure=[],maybe=[],near=[];
  const look=async id=>{let g;try{g=await fetchFn(id);}catch(e){return null;}const dx=daangnExtract(g.html);if(!dx.ok)return null;return {id:String(dx.no||id),g,dx,m:dgMatch(x,dx,k)};};
  if(opt.pair){const r=await look(opt.pair);if(r&&r.m.level!=='no')return Object.assign(r,{level:'sure',confirmed:true});}
  /* 1. 주소로(당근 중개소 홈 목록이 있을 때) */
  const A=dgAddrFind(x,items,opt.detail,opt.addr,opt.name);let capMaybe=false;
  if(A&&A.sure&&!seen.has(String(A.sure.id))){const r=await look(A.sure.id);
    if(r){const ho=/호수/.test(A.how);if(ho||r.m.level!=='no'){r.m=Object.assign({},r.m,{level:'sure',byAddr:A.how,miss:[]});return Object.assign(r,{level:'sure',byAddr:A.how});}
      return Object.assign(r,{level:'maybe',cands:[r],byAddr:A.how,m:Object.assign({},r.m,{level:'maybe',miss:['주소('+A.how+')는 같지만 '+(r.m.why||[]).slice(0,1).join('')]})});}}
  if(A&&A.maybe){const cands=[];for(const it of A.maybe.slice(0,4)){if(seen.has(String(it.id)))continue;seen.add(String(it.id));const r=await look(it.id);if(r)cands.push(r);if(opt.pause)await opt.pause();}
    if(cands.length)return Object.assign(cands[0],{level:'maybe',cands,multi:cands.length>1,byAddr:A.how,m:Object.assign({},cands[0].m,{level:'maybe',miss:[A.how]})});}
  /* 당근 목록 주소에 이 매물이 없을 때: 뱅크 쪽 호수까지 알면 당근에 없는 매물로 봄(다른 호수를 엉뚱하게 잇지 않음).
     호수를 모르면 예전 방식(가격·면적)으로 찾되, 같은 법정동 매물만, "확실"로는 정하지 않음 */
  let sameDong=null;
  if(A&&A.none){const ba=dgAddrBank(x,opt.detail,opt.addr,opt.name);if(ba.ho)return {level:'none',near:[],byAddr:'당근 중개소 목록에 이 주소(지번·호수) 매물 없음'};
    sameDong=new Set(items.filter(it=>{const b=dgAddrOf(it.addr);return b&&b.umd===ba.umd;}).map(it=>String(it.id)));}
  if(A&&(A.none||A.maybe))capMaybe=true;
  for(const same of [true,false]){
    for(const c of dgCandidates(k,items,same).filter(c=>!sameDong||sameDong.has(String(c.c.id))).slice(0,4)){
      if(seen.has(c.c.id))continue;seen.add(c.c.id);
      const r=await look(c.c.id);if(opt.cancelled&&opt.cancelled())return null;
      if(r){if(r.m.level==='sure')sure.push(r);else if(r.m.level==='maybe')maybe.push(r);else if(/해당층|동이 다름/.test((r.m.why||[]).join('')))near.push({id:r.id,ident:r.m.ident,why:r.m.why[0]});}
      if(opt.pause)await opt.pause();
    }
    if(sure.length)break;
  }
  if(sure.length===1&&capMaybe)return Object.assign(sure[0],{level:'maybe',cands:sure,m:Object.assign({},sure[0].m,{level:'maybe',miss:['당근 중개소 목록 주소(지번)와 맞지 않음 — 주소를 확인하세요']})});
  if(sure.length===1)return Object.assign(sure[0],{level:'sure'});
  if(sure.length>1)return Object.assign(sure[0],{level:'maybe',cands:sure,multi:true,m:Object.assign({},sure[0].m,{miss:['조건(면적·동·층·가격)이 같은 당근 매물이 '+sure.length+'건이라 어느 것인지 모름']})});
  if(maybe.length){maybe.sort((p,q)=>p.m.miss.length-q.m.miss.length);return Object.assign(maybe[0],{level:'maybe',cands:maybe});}
  return {level:'none',near};
}
/* 부동산뱅크 광고(x)와 당근 광고(dx)를 함께 검수: 당근 광고 자체 지적 + 두 광고 비교(위반 DG2 / 중요 DG3) — 한 건 검수·일괄 점검 공용 */
function dgReview(x,dx,S){
  const r=dgPost(check(dx.text,S,dx.type),dx);
  const rows=compare([{text:x.text},{text:dx.text}],S)||[];
  const pa=parse(x.text),pb=parse(dx.text);
  /* 당근 "건물 전체"로 총 층수를 못 넣은 경우: 같은 매물의 다른 광고(뱅크·네이버)에 있는 층수로 예시 문구를 채움 */
  {const o=r.out.find(o=>o.id==='B6'&&o.dgWhole);if(o&&pa.floor&&pa.floor.total){const tot=pa.floor.total,un=pa.floor.under;o.fix=o.fix.replace('"총 [확인 필요]층(지상 [확인 필요]층·지하 없음), 건물 전체"','"총 '+tot+'층(지상 '+tot+'층'+(un?'·지하 '+un+'층':'·지하 없음')+'), 건물 전체"')+' ('+(x&&x.plat==='nv'?'네이버':'부동산뱅크')+' 광고의 층수 기준 — 건축물대장과 같은지 확인하세요)';}}
  const keep=rows.filter(rw=>rw.vals[0]!=null||rw.vals[1]!=null);
  for(const rw of keep)rw.j=crossJudge(rw,pa,pb);
  const diff=keep.filter(rw=>rw.j);
  r.out=diff.map(rw=>({id:rw.j.lv==='v'?'DG2':'DG3',lv:rw.j.lv,cat:'두 광고 불일치',t:rw.j.t,d:(x&&x.plat==='nv'?'네이버':'부동산뱅크')+' '+rw.vals[0]+' / 당근 '+rw.vals[1],b:rw.j.b,fine:rw.j.fine,fix:rw.j.fix,k:rw.k})).concat(r.out);
  r.cnt={v:r.out.filter(o=>o.lv==='v').length,i:r.out.filter(o=>o.lv==='i').length,w:r.out.filter(o=>o.lv==='w').length,r:r.out.filter(o=>o.lv==='r').length};
  return {r,cm:{keep,diff}};
}

if(typeof module!=='undefined')module.exports={dgAddrTxt,dgItemAddr,dgJbParen,dgAddrOf,dgAddrBank,dgAddrCmp,dgAddrFind,dgEditUrl,dgIdOk,dgMatch,dgFindMatch,aptDongOf,dongNo,dgIdent,dgPost,dgReview,dgArticleId,dgBizId,dgMan,dgDeal,daangnExtract,dgCard,dgBankKey,dgCandidates,dgVerify,dgPriceEq,dgFloorEq};
