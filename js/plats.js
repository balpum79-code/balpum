/* 직방·다방·피터팬·네이버 블로그 (2.6.31 / 확장 2.5.0)
   확장 프로그램이 매물 화면(블로그 글)을 창으로 열어 "이 화면 검수"와 같은 방법으로 읽어 오면(readUrl),
   여기서 "이름 줄 + 값 줄"로 된 칸을 검수 엔진이 읽는 "이름<탭>값" 줄로 바꿔 앞에 붙인다(원문은 그대로 뒤에 — 표현 점검용).
   업체 화면이 바뀌면 이 파일만 고치면 됨(확장 프로그램 재심사 불필요). */
const PLATS={
  zb:{name:'직방',re:/^https:\/\/(?:www\.|m\.)?zigbang\.com\//,origin:'https://www.zigbang.com'},
  db:{name:'다방',re:/^https:\/\/(?:www\.|m\.)?dabangapp\.com\//,origin:'https://www.dabangapp.com'},
  pp:{name:'피터팬',re:/^https:\/\/(?:www\.|m\.)?peterpanz\.com\//,origin:'https://www.peterpanz.com'},
  blog:{name:'네이버 블로그',re:/^https:\/\/(?:m\.)?blog\.naver\.com\//,origin:'https://m.blog.naver.com'}
};
/* 링크 → {k, url(읽을 주소), no(매물번호·글번호)} */
function platOfUrl(v){v=String(v||'').trim();const m0=v.match(/https?:\/\/[^\s"'<>]+/);if(!m0)return null;let u;try{u=new URL(m0[0].replace(/^http:/,'https:'));}catch(e){return null;}
  const h=u.hostname.replace(/^(www|m)\./,'');
  if(h==='zigbang.com'){const m=u.pathname.match(/\/items\/(\d{5,12})/)||u.pathname.match(/\/(\d{6,12})(?:\/|$)/);return m?{k:'zb',no:m[1],url:'https://www.zigbang.com'+u.pathname.replace(/\/$/,'')}:{k:'zb',no:'',url:u.href};}
  if(h==='dabangapp.com'){const id=u.searchParams.get('detail_id')||(u.pathname.match(/\/room\/([\w]{6,40})/)||[])[1]||'';return {k:'db',no:id,url:u.href};}
  if(h==='peterpanz.com'){const m=u.pathname.match(/\/house\/(\d{5,12})/);return {k:'pp',no:m?m[1]:'',url:m?'https://www.peterpanz.com/house/'+m[1]:u.href};}
  if(h==='blog.naver.com'){let id=u.searchParams.get('blogId')||'',no=u.searchParams.get('logNo')||'';if(!id||!no){const p=u.pathname.split('/').filter(Boolean);if(p.length>=2&&/^\d{6,}$/.test(p[1])){id=p[0];no=p[1];}}
    return id&&no?{k:'blog',no,url:'https://m.blog.naver.com/'+encodeURIComponent(id)+'/'+no}:null;}
  return null;}
/* 이름 줄 다음 줄이 값인 화면 → 엔진이 읽는 "이름\t값" */
const PL_LAB={'해당층/건물층':'해당층/총층','해당층/전체층':'해당층/총층','해당층/총층':'해당층/총층','층/건물층':'해당층/총층',
  '방 수/욕실 수':'방수/욕실수','방/욕실개수':'방수/욕실수','방/욕실 수':'방수/욕실수','방수/욕실수':'방수/욕실수',
  '전용면적':'전용면적','공급면적':'공급면적','계약면적':'공급면적','대지면적':'대지면적','연면적':'연면적',
  '총 주차대수':'총주차대수','총주차대수':'총주차대수','주차대수':'총주차대수','세대당 주차대수':'세대당 주차대수',
  '입주가능일':'입주가능일','입주 가능일':'입주가능일','사용승인일':'사용승인일','준공인가일':'준공인가일','사용검사일':'사용승인일',
  '건축물용도':'건축물용도','건축물 용도':'건축물용도','방종류':'매물종류','건물형태':'주택구분','매물종류':'매물종류',
  '위반건축물 여부':'위반건축물여부','위반건축물여부':'위반건축물여부','난방종류':'난방','난방방식':'난방','해당동':'해당동','동':'해당동'};
const PL_STOP=new Set([...Object.keys(PL_LAB),'방향','관리비','주실기준/방향','전용/공급면적','공급/전용면적','거래방식','가격정보','월세','전세','매매','상세정보','매물정보','거래정보','위치정보','위치 및 주변시설','중개사무소 정보','주소','대표명','중개등록번호','대표번호','상세설명','옵션','시설정보']);
const plNum=s=>String(s||'').replace(/m2|m²/gi,'㎡');
function platPairs(text){
  const L=String(text||'').split('\n').map(s=>s.replace(/\s+/g,' ').trim()).filter(Boolean);const out=[];const val=i=>i<L.length&&!PL_STOP.has(L[i])?L[i]:'';
  let office=false;
  for(let i=0;i<L.length;i++){const a=L[i],b=val(i+1);
    if(/^중개사무소\s*정보$|^중개사\s*정보$|^중개업소\s*정보$/.test(a)){office=true;if(L[i+1]&&!PL_STOP.has(L[i+1]))out.push('중개사무소\t'+L[i+1]);continue;}
    if(office){if(a==='주소'&&b){out.push('중개사무소 소재지\t'+b);continue;}if(/^대표(명|자)?$/.test(a)&&b){out.push('대표\t'+b);continue;}if(/^(중개)?등록번호$/.test(a)&&b){out.push('등록번호\t'+b);continue;}if(/^대표\s*번호$|^전화(번호)?$/.test(a)&&b){out.push('대표번호\t'+b);continue;}}
    if(!b)continue;
    if(PL_LAB[a]){out.push(PL_LAB[a]+'\t'+plNum(b));continue;}
    if(a==='방향'){const c=L[i+2]||'';const dir=/향$/.test(b)?b:b+'향';out.push('방향\t'+dir+(/기준/.test(c)&&!/기준/.test(b)?' ('+c+')':''));continue;}
    if(a==='주실기준/방향'){const m=b.split('/');if(m.length===2)out.push('방향\t'+(/향$/.test(m[1])?m[1]:m[1]+'향')+' ('+m[0]+' 기준)');continue;}
    if(a==='전용/공급면적'||a==='공급/전용면적'){const xs=plNum(b).match(/\d+(?:\.\d+)?\s*㎡/g)||[];if(xs.length>=2){const [e,s2]=a==='전용/공급면적'?[xs[0],xs[1]]:[xs[1],xs[0]];out.push('전용면적\t'+e);out.push('공급면적\t'+s2);}continue;}
    if(a==='관리비'){const c=L[i+2]||'';out.push('관리비\t'+b+(/정액|부과|기준/.test(c)?' '+c:''));continue;}
    if(a==='거래방식'||a==='가격정보'){const t=a==='가격정보'?(L[i+1]+' '+(L[i+2]||'')):b;const m=t.match(/(매매|전세|월세|단기임대)\s*(.*)$/);if(m){out.push('거래유형\t'+m[1]);const pv=m[2].replace(/만원/g,'').trim();if(pv)out.push((m[1]==='매매'?'매매가':m[1]==='전세'?'전세가':'보증금/월세')+'\t'+pv+(m[1]==='월세'&&!/억|만/.test(pv)?' 만원':''));}continue;}
    if(/^위치정보$|^위치 및 주변시설$|^매물\s*위치$/.test(a)&&/[가-힣]+(동|리|가)\s*\d/.test(b)){out.push('소재지\t'+b);continue;}
  }
  /* 팝업(관리비 상세보기)에서 읽은 줄 → 관리비 칸에 이어 붙임(정액 10만원 이상이면 비목별 금액이 필요해서) */
  const pi=L.indexOf('[팝업·상세보기에서 읽은 내용]');
  if(pi>=0){const pop=[];for(let j=pi+1;j<L.length&&!/^\[/.test(L[j]);j++)pop.push(L[j]);const fl=pop.filter(x=>/관리비|일반|공용|수도|전기|가스|난방|인터넷|TV|기타|정액|부과|기준|직전|평균|원/.test(x)&&!/^관리비\s*상세$/.test(x));
    const fi=out.findIndex(x=>/^관리비\t/.test(x));if(fl.length&&/관리비|비목|부과|정액/.test(fl.join(' '))){const add=' — '+fl.join(' · ').slice(0,600);if(fi>=0)out[fi]+=add;else out.push('관리비\t'+add.slice(3));}}
  return out.length?out.join('\n')+'\n\n'+L.join('\n'):String(text||'');}
/* 매물 화면에서 매물번호 */
function platNo(k,text,fallback){const t=String(text||'');const m=t.match(/매물\s*번호\s*[:：]?\s*(\d{5,12})/);return m?m[1]:fallback||'';}
if(typeof module!=='undefined')module.exports={PLATS,platOfUrl,platPairs,platNo};
