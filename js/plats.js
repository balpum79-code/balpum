/* 직방·다방·피터팬·네이버 블로그 (2.6.31 / 확장 2.5.0)
   확장 프로그램이 매물 화면(블로그 글)을 창으로 열어 "이 화면 검수"와 같은 방법으로 읽어 오면(readUrl),
   여기서 "이름 줄 + 값 줄"로 된 칸을 검수 엔진이 읽는 "이름<탭>값" 줄로 바꿔 앞에 붙인다(원문은 그대로 뒤에 — 표현 점검용).
   업체 화면이 바뀌면 이 파일만 고치면 됨(확장 프로그램 재심사 불필요). */
const PLATS={
  zb:{name:'직방',re:/^https:\/\/(?:www\.|m\.)?zigbang\.com\//,origin:'https://www.zigbang.com'},
  db:{name:'다방',re:/^https:\/\/(?:www\.|m\.)?dabangapp\.com\//,origin:'https://www.dabangapp.com'},
  pp:{name:'피터팬',re:/^https:\/\/(?:www\.|m\.)?peterpanz\.com\//,origin:'https://www.peterpanz.com'},
  blog:{name:'네이버 블로그',re:/^https:\/\/(?:m\.)?blog\.naver\.com\//,origin:'https://m.blog.naver.com'},
  da:{name:'산업부동산',re:/^https:\/\/land\.daara\.co\.kr\//,origin:'https://land.daara.co.kr'}
};
const daViewUrl=no=>'https://land.daara.co.kr/article/view.php?sell_idx='+encodeURIComponent(no);
const DA_ADMIN='https://land.daara.co.kr/admin/article_list.php'; /* 산업부동산 매물관리센터(로그인) */
function daOfficeOf(s){s=String(s||'').trim();const m=s.match(/land\.daara\.co\.kr\/article\/list\.php\?\S*?user_id=([A-Za-z0-9_.\-]{2,40})/i)||s.match(/^([A-Za-z0-9_.\-]{2,40})$/);return m?m[1]:'';}
/* 링크 → {k, url(읽을 주소), no(매물번호·글번호)} */
function platOfUrl(v){v=String(v||'').trim();const m0=v.match(/https?:\/\/[^\s"'<>]+/);if(!m0)return null;let u;try{u=new URL(m0[0].replace(/^http:/,'https:'));}catch(e){return null;}
  const h=u.hostname.replace(/^(www|m)\./,'');
  if(h==='zigbang.com'){const m=u.pathname.match(/\/items\/(\d{5,12})/)||u.pathname.match(/\/(\d{6,12})(?:\/|$)/);return m?{k:'zb',no:m[1],url:'https://www.zigbang.com'+u.pathname.replace(/\/$/,'')}:{k:'zb',no:'',url:u.href};}
  if(h==='dabangapp.com'){const id=u.searchParams.get('detail_id')||(u.pathname.match(/\/room\/([\w]{6,40})/)||[])[1]||'';return {k:'db',no:id,url:u.href};}
  if(h==='peterpanz.com'){const m=u.pathname.match(/\/house\/(\d{5,12})/);return {k:'pp',no:m?m[1]:'',url:m?'https://www.peterpanz.com/house/'+m[1]:u.href};}
  if(h==='land.daara.co.kr'){const no=u.searchParams.get('sell_idx')||'';return /^\d{5,10}$/.test(no)?{k:'da',no,url:daViewUrl(no)}:null;}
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

/* 산업부동산(land.daara.co.kr) 매물 화면(2.6.39): "이름 : 값" 줄 + 표(이름→값→이름→값, 탭) → 엔진이 읽는 "이름<탭>값"
   (2026.12.15 대표 크롬에서 본 화면: 매물번호 : … 최초게재일 : … / 79.63 / 32.2㎡ + "계약/전용면적" / 월세 1,000 / 100만원 / 주소 : … / 해당층/총층 : 2/49층 /
    중개사 칸(이름 줄 · 대표 : · 전화 : a / b · 주소 : · 중개사 등록번호 : ) / 건물 정보 표(사용승인일·총 주차대수·방향 "주출입구기준 남향"·월 평균관리비·건축물용도·위반건축물) */
const DA_LAB={'사용승인일':'사용승인일','총 주차대수':'총주차대수','주차대수':'총주차대수','건축물용도':'건축물용도','위반건축물':'위반건축물여부','난방방식':'난방','입주가능일':'입주가능일','융자금':'융자금','해당층/총층':'해당층/총층','방수/욕실수':'방수/욕실수','방 수/욕실 수':'방수/욕실수','매물번호':'매물번호','관리비':'관리비','월 평균관리비':'관리비','용도지역':'용도지역','현재용도':'현재용도','지목':'지목','대지면적':'대지면적','연면적':'연면적'};
function daaraPairs(text){
  const raw=String(text||'').replace(/(\d)(최초\s*게재일)/g,'$1\n$2');const L=raw.split('\n').map(s=>s.replace(/[  ]+/g,' ').trim()).filter(Boolean);
  const out=[];let office=false,sawAddr=false;const put=(k,v)=>{v=String(v||'').trim();if(v&&v!=='-')out.push(k+'\t'+v);};
  const pair=(a,b)=>{a=a.replace(/\s+/g,' ').trim();b=String(b||'').trim();if(!b||b==='-')return;
    if(a==='방향'){const m=b.match(/^(.*?기준)\s*([동서남북]{1,2}향?)$/);if(m)put('방향',(/향$/.test(m[2])?m[2]:m[2]+'향')+' ('+m[1].replace(/기준$/,' 기준')+')');else put('방향',b);return;}
    if(DA_LAB[a]){put(DA_LAB[a],DA_LAB[a]==='총주차대수'?b.replace(/\s+대$/,'대'):b);}};
  for(let i=0;i<L.length;i++){const s=L[i];
    if(/\t/.test(s)){const c=s.split('\t').map(x=>x.trim());for(let j=0;j+1<c.length;j+=2)pair(c[j],c[j+1]);continue;}
    let m=s.match(/^([\d.]+)\s*\/\s*([\d.]+)\s*㎡/);if(m&&L[i+1]){const nx=L[i+1];if(/(계약|공급)\s*\/\s*전용/.test(nx)){put('공급면적',m[1]+'㎡');put('전용면적',m[2]+'㎡');continue;}if(/대지\s*\/\s*연/.test(nx)){put('대지면적',m[1]+'㎡');put('연면적',m[2]+'㎡');continue;}if(/전용\s*\/\s*(계약|공급)/.test(nx)){put('전용면적',m[1]+'㎡');put('공급면적',m[2]+'㎡');continue;}}
    m=s.match(/^(매매|전세|월세|단기임대)\s+(.+)$/);if(m&&/\d/.test(m[2])&&!out.some(x=>/^거래유형\t/.test(x))){put('거래유형',m[1]);const pv=m[2].trim();put(m[1]==='매매'?'매매가':m[1]==='전세'?'전세가':'보증금/월세',pv);continue;}
    m=s.match(/^([^:：]{1,14}?)\s*[:：]\s*(.+)$/);
    if(m){const a=m[1].trim(),b=m[2].trim();
      if(a==='주소'){if(office)put('중개사무소 소재지',b);else if(!sawAddr){put('소재지',b);sawAddr=true;}continue;}
      if(office&&/^대표(자)?$/.test(a)){put('대표',b);continue;}
      if(office&&/^전화(번호)?$/.test(a)){put('대표번호',b.replace(/\s*\/\s*/g,', '));continue;}
      if(/등록번호$/.test(a)&&/\d{5}-\d{3,4}-\d{4,5}/.test(b)){put('등록번호',(b.match(/\d{5}-\d{3,4}-\d{4,5}(?![\d-])/)||[''])[0]);office=false;continue;}
      if(a==='최초게재일'||a==='특징')continue;
      pair(a,b);continue;}
    if(!office&&/^(관심매물|매물알림)$/.test(s)){const nm=L.slice(i+1,i+3).find(x=>/(공인중개사사무소|공인중개사|중개사무소|중개법인|부동산)$/.test(x)&&x.length<=30);if(nm){put('중개사무소',nm);office=true;}continue;}
    if(!office&&/(공인중개사사무소|중개사무소|중개법인)$/.test(s)&&s.length<=30&&/^대표\s*[:：]/.test(L[i+1]||'')){put('중개사무소',s);office=true;continue;}
  }
  return out.length?[...new Set(out)].join('\n')+'\n\n'+L.join('\n'):String(text||'');}
if(typeof module!=='undefined')module.exports={PLATS,platOfUrl,platPairs,platNo,daaraPairs,daOfficeOf,daViewUrl,DA_ADMIN};
