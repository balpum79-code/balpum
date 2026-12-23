/* 부동산써브 — 공개 매물 화면(지도 오른쪽 상세 칸) 글 → 검수용 글·항목
   확장 프로그램이 써브 화면을 창으로 열어 상세 칸 글(text)과 관리비 상세보기 팝업 글(fee)을 읽어 온다.
   항목 이름은 부동산뱅크·당근과 같게 맞춘다(같은 검수 규칙이 그대로 적용되게). */
const SV_BASE='https://www.serve.co.kr/';
/* 써브 중개사 화면(통합매물관리, ma.serve.co.kr — 로그인 필요). 매물번호는 공개 화면 atcl과 같은 번호(atclNo).
   수정: 등록 리스트의 수정과 같은 주소(type=articleUpdate) — 2026.12.10 써브 화면 코드에서 확인 */
const SV_MA='https://ma.serve.co.kr/';
const SV_ADMIN=SV_MA+'good/articleRegistList';
const svEditUrl=no=>{no=String(no||'').replace(/\D/g,'');return no?SV_MA+'good/articleRegistManage?atclNo='+no+'&type=articleUpdate':SV_ADMIN;};
const svViewUrl=(no,m)=>SV_BASE+'good/map?m='+(m||2)+'&lat=37.5&lng=127.0&atcl='+String(no).replace(/\D/g,'');
/* 링크·"써브 337868073" → 매물번호 */
function svNoOf(s){s=String(s||'').trim();let m=s.match(/serve\.co\.kr\/\S*?[?&]atcl=(\d{6,12})/);if(m)return m[1];m=s.match(/^(?:부동산)?써브\s*[:#]?\s*(\d{6,12})$/);return m?m[1]:'';}
/* 중개사무소 홈 주소 "https://01012345678.serve.co.kr" · "bi=…" · 아이디 → 아이디 */
function svOfficeOf(s){s=String(s||'').trim().replace(/^https?:\/\//,'');const m=s.match(/[?&]bi=([\w-]{3,40})/)||s.match(/^([\w-]{3,40})\.serve\.co\.kr/)||s.match(/^([\w-]{3,40})$/);const v=m?m[1]:'';return v==='www'?'':v;}
/* 상세 칸의 이름표(써브 화면 2026.12 기준). 이름표 다음 줄이 값 — 값이 빈 칸이면 다음 줄이 곧 다른 이름표 */
const SV_LABELS=['계약기간','주소','해당층/총층','방/욕실','방향','복층여부','입주가능일','융자','관리비','관리비 포함항목','난방(방식/연료)','사용승인일','총 세대수','해당면적 세대수','세대수','총 주차대수','주차가능여부','위반건축물여부','건축물 용도','매물번호',
  '계약/전용면적','공급/전용면적','연/대지 면적','건축/전용 면적','대지면적','연면적','토지면적','용적률/건폐율','지상총층/지하총층','기보증금/월세','권리금','현업종','추천업종','현재용도','추천용도','점포수','화장실수','사용전력','건축구조','현관구조','지목','용도지역','총 동수','해당동','준공년월','건축면적'];
const SV_END=/^(매물 상세설명|관리비 상세|생활시설|보안시설|매물위치|비용 정보|광고주|단지정보|실거래정보|학교정보|교통정보)$/;
const SV_NAV=/^(상세닫기|평|㎡|공유하기|매물정보|실거래정보|학교정보|교통정보|단지정보|리뷰|허위신고|관심매물)$/;
const svN=s=>String(s==null?'':s).replace(/ /g,' ').replace(/m²/g,'㎡').replace(/[ \t]+/g,' ').trim();
function serveExtract(pg){
  const lines=String(pg&&pg.text||'').replace(/\r/g,'').split('\n').map(svN).filter(Boolean);
  const LS=new Set(SV_LABELS);
  const noI=lines.indexOf('매물번호');const no=noI>=0?(String(lines[noI+1]||'').match(/^\d{6,12}$/)||[''])[0]:'';
  /* 머리: 제목·거래·요약(면적·방·층·방향·종류) */
  const dealI=lines.findIndex(l=>/^(매매|전세|월세|단기\s*임대|단기)\s+[\d억,]/.test(l));
  const firstLab=lines.findIndex((l,i)=>i>dealI&&LS.has(l));
  /* 아파트 등 단지 매물: [단지명, 단지명+동, (제목)] / 그 밖: [제목] */
  let title='',complex='';
  if(dealI>0){const pre=lines.slice(0,dealI).filter(l=>!SV_NAV.test(l));title=pre[pre.length-1]||'';complex=pre.length===2?pre[1]:pre.length>2?pre[pre.length-2]:'';}
  const head=(dealI>=0&&firstLab>dealI?lines.slice(dealI+1,firstLab):[]).filter(l=>!SV_NAV.test(l));
  /* 이름표 → 값 */
  const R={};
  for(let i=Math.max(0,firstLab);i>=0&&i<lines.length;i++){const l=lines[i];if(SV_END.test(l))break;if(!LS.has(l))continue;
    const vals=[];let j=i+1;while(j<lines.length&&!LS.has(lines[j])&&!SV_END.test(lines[j])){vals.push(lines[j]);j++;}
    if(!(l in R))R[l]=vals.filter(v=>v!=='상세보기').join(' ').trim();i=j-1;if(l==='매물번호')break;}
  const dI=lines.indexOf('매물 상세설명');let desc='';
  if(dI>=0){const d=[];for(let i=dI+1;i<lines.length;i++){if(SV_END.test(lines[i]))break;d.push(lines[i]);}desc=d.join('\n');}
  /* 광고주(중개사무소) */
  const aI=lines.lastIndexOf('광고주');const ag=aI>=0?lines.slice(aI+1,aI+12):[];
  const agName=ag[0]||'';const agCeo=(ag.find(l=>/^대표\s/.test(l))||'').replace(/^대표\s*/,'');
  const agReg=(ag.find(l=>/개설등록번호|등록번호/.test(l))||'').replace(/^.*?등록번호\s*/,'');
  const agTel=ag.filter(l=>/^0\d{1,2}-\d{3,4}-\d{4}$/.test(l));
  const agAddr=ag.find(l=>/(시|도|군|구)\s/.test(l)&&!/^대표\s/.test(l)&&l!==agName&&!/등록번호|serve\.co\.kr/.test(l))||'';
  const agHome=(ag.find(l=>/serve\.co\.kr/.test(l))||'');
  const D=typeof dgDeal==='function'?(dgDeal(lines[dealI]||'')||{}):{};
  /* 종류: 머리 요약 끝의 종류(빌딩·일반상가…) 또는 건축물 용도 */
  const use=R['건축물 용도']||'';
  const kindHead=head.find(l=>/^(아파트|오피스텔|분양권|빌라|다세대|연립|단독|다가구|다중|상가주택|전원주택|한옥|원룸|투룸|쓰리룸|일반상가|단지내상가|상가건물|상가|사무실|지식산업센터|빌딩|공장|창고|토지|건물|숙박|점포)/.test(l))||'';
  const kind=kindHead||(pg&&pg.kind)||'';
  const fields={};const L=[];const put=(k,v)=>{v=svN(v);if(!v||v==='-')return;fields[k]=v;L.push(k+'\t'+v);};
  put('매물종류',kind);
  put('소재지',R['주소']||complex);
  put('거래유형',D.deal||'');
  if(D.deal==='매매')put('매매가',D.price!=null?D.price.toLocaleString()+' 만원':'');
  else if(D.deal==='전세')put('전세가',D.price!=null?D.price.toLocaleString()+' 만원':'');
  else if(D.deal)put('보증금/월세',(D.dep!=null?D.dep.toLocaleString():'')+'/'+(D.rent!=null?D.rent.toLocaleString():'')+' 만원');
  put('건축물용도',use);
  /* 면적: 본문 칸이 있으면 그것, 없으면 머리 요약 "A / B㎡"(써브는 계약(공급)/전용 순서로 보여 줌) */
  const two=v=>{const m=svN(v).replace(/㎡/g,'').match(/^([\d.]+|-)\s*\/\s*([\d.]+|-)$/);return m?[m[1],m[2]]:null;};
  const a1=two(R['공급/전용면적']||R['계약/전용면적']||'');const hA=two((head.find(l=>/^[\d.\-]+\s*\/\s*[\d.\-]+\s*㎡$/.test(l))||''));
  const yd=two(R['연/대지 면적']||'');const bj=two(R['건축/전용 면적']||'');
  if(a1){if(a1[1]!=='-')put('전용면적',a1[1]+' ㎡');if(a1[0]!=='-')put('공급/계약면적',a1[0]+' ㎡');}
  else if(yd||bj){if(yd&&yd[0]!=='-')put('연면적',yd[0]+' ㎡');if(yd&&yd[1]!=='-')put('대지면적',yd[1]+' ㎡');if(bj&&bj[1]!=='-')put('전용면적',bj[1]+' ㎡');if(bj&&bj[0]!=='-')put('건축면적',bj[0]+' ㎡');}
  else if(hA){if(hA[1]!=='-')put('전용면적',hA[1]+' ㎡');if(hA[0]!=='-')put('공급/계약면적',hA[0]+' ㎡');}
  if(R['대지면적'])put('대지면적',R['대지면적']);if(R['연면적'])put('연면적',R['연면적']);if(R['토지면적'])put('토지면적',R['토지면적']);
  {const fl=R['해당층/총층']||'';const m=fl.match(/^\s*(.+?)\s*[|\/]\s*(?:총|전체|최고)?\s*(\d+)\s*층?/);const g=(R['지상총층/지하총층']||'').match(/^\s*(\d+)\s*\|\s*(\d+)/);
    if(m)put('해당층/총층',m[1].replace(/층$/,'')+' / '+m[2]+'층');else if(g)put('지상층/지하층',g[1]+'층 / '+(+g[2]?'지하 '+g[2]+'층':'지하 없음')); /* 건물 전체(빌딩·상가건물): 뱅크와 같은 이름표 → 건물 전체로 판별 */else put('해당층/총층',fl);}
  {const rb=R['방/욕실']||head.find(l=>/방\s*\d+\s*개/.test(l))||'';const r=(rb.match(/방\s*(\d+)/)||[])[1];const b=(rb.match(/욕실(?:수)?\s*(\d+)/)||[])[1];if(r!=null)put('방수',r+'개');if(b!=null)put('욕실수',b+'개');}
  put('방향',R['방향']);
  {const pk=R['총 주차대수']||'';const ok=R['주차가능여부']||'';put('총주차대수',pk||(/불가|없음/.test(ok)?'주차 '+ok:''));if(ok)put('주차가능여부',ok);}
  {const fv=String(R['관리비']||'').replace(/상세보기/g,'').trim();put('관리비',fv);
    const fd=String(pg&&pg.fee||'').split('\n').map(l=>svN(String(l).replace(/\t+/g,' : '))).filter(l=>l&&l!=='관리비 상세').join(' / ');if(fd)put('관리비 상세',fd);
    if(R['관리비 포함항목'])put('관리비 포함항목',R['관리비 포함항목']);}
  put('입주가능일',R['입주가능일']);put('사용승인일',R['사용승인일']);
  put('융자금',R['융자']);put('권리금',R['권리금']);put('현재업종',R['현업종']);put('난방',R['난방(방식/연료)']);
  put('위반건축물',R['위반건축물여부']);put('세대수',R['총 세대수']||R['세대수']);put('해당동',R['해당동']);
  if(R['기보증금/월세'])put('기보증금/월세',R['기보증금/월세']);if(R['계약기간'])put('계약기간',R['계약기간']);
  for(const k of ['점포수','화장실수','용적률/건폐율','지목','용도지역','현관구조','건축구조']){if(R[k])put(k.replace(/\s+/g,''),R[k]);}
  if(R['복층여부']&&R['복층여부']!=='단층')put('복층여부',R['복층여부']); /* "단층"은 넣지 않음 — "복층" 글자가 위반건축물 표현(C22)으로 잡히지 않게 */
  if(desc){L.push('상세설명');L.push(desc);}
  if(agName){L.push('중개사무소\t'+agName);if(agCeo)L.push('대표\t'+agCeo);if(agAddr)L.push('중개사무소 소재지\t'+agAddr);if(agTel.length)L.push('전화\t'+agTel.join(', '));if(agReg)L.push('등록번호\t'+agReg);}
  /* 종류를 못 읽으면 건축물 용도로 유형을 정함 */
  const kk=kind||(/다가구|다중/.test(use)?'다가구':/단독/.test(use)?'단독':/오피스텔/.test(use)?'오피스텔':/공동|아파트|다세대|연립/.test(use)?'빌라':/근린|판매|업무|숙박|공장|창고/.test(use)?'상가':'');
  const type=typeof kindToType==='function'?kindToType(/빌라|다세대|연립/.test(kk)?'빌라':/^(단독|다가구|다중)/.test(kk)?'단독/다가구':/원룸|투룸|쓰리룸/.test(kk)?'원룸':kk,use,/다가구|다중/.test(kk)?'다가구':/^단독/.test(kk)?'단독':''):'auto';
  return {ok:!!(no&&D.deal),no,title,text:L.join('\n'),fields,kind,seller:agName,office:{name:agName,ceo:agCeo,reg:agReg,tel:agTel,addr:agAddr,home:agHome},type,D,aptNoAddr:!R['주소']&&!!complex,undef:/undefined/.test(head.join(' '))};
}
/* 써브 화면 배치 때문에 생기는 지적 정리 */
function svPost(r,x){
  if(x&&x.aptNoAddr){const o=r.out.find(o=>o.id==='B1b');if(o){o.lv='r';o.id='SV1';o.cat='플랫폼';o.t='써브 매물정보 칸에는 단지명·동만 보입니다 — 지번은 써브 "단지정보"에 나옵니다';o.d=(x.fields&&x.fields['소재지'])||'';o.b='명시사항 고시 제6조1호나목 (주택은 지번까지) — 써브는 단지 주소를 단지정보 칸에 보여 줌';o.fine=null;o.fix='써브에 매물을 올릴 때 단지(동)를 맞게 골랐는지만 확인하세요. 상세설명에 지번 주소를 함께 적어 두면 더 확실합니다.';}}
  r.cnt={v:r.out.filter(o=>o.lv==='v').length,w:r.out.filter(o=>o.lv==='w').length,r:r.out.filter(o=>o.lv==='r').length};
  return r;}
if(typeof module!=='undefined')module.exports={svNoOf,svOfficeOf,serveExtract,svPost,svViewUrl,svEditUrl,SV_ADMIN,SV_LABELS};
