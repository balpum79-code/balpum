/* 부동산뱅크 매물번호 → 상세페이지 조회·추출 */
function kindToType(k,use,hk){
  if(!k&&!hk)return 'auto';
  k=k||'';use=use||'';hk=hk||'';
  if(/다가구|다중/.test(hk))return 'multi';
  if(/^(단독|전원|한옥)/.test(hk))return 'house';
  if(/상가주택|점포주택/.test(k)){if(/다가구|다중/.test(use))return 'multi';if(/공동주택|다세대|연립/.test(use))return 'apt';if(/단독주택/.test(use))return 'house';return 'biz';}
  if(/원룸|투룸|쓰리룸|방\)/.test(k)){if(/오피스텔|업무/.test(use))return 'officetel';if(/공동|다세대|연립|아파트/.test(use))return 'apt';if(/다가구|다중/.test(use))return 'multi';if(/단독/.test(use))return 'house';return 'auto';}
  if(/단독\/다가구|^주택/.test(k)){if(/다가구|다중/.test(use))return 'multi';if(/단독/.test(use))return 'house';return 'auto';}
  if(/오피스텔/.test(k))return 'officetel';
  if(/아파트|빌라|다세대|연립|도시형|주상복합|분양권/.test(k))return 'apt';
  if(/다가구|다중/.test(k))return 'multi';
  if(/단독|전원|한옥/.test(k))return 'house';
  if(/토지|임야|대지|전답/.test(k))return 'land';
  if(/상가|사무실|공장|창고|건물|점포|빌딩|숙박|콘도|병원|학원|지식산업|아파트형공장/.test(k))return 'biz';
  return 'auto';
}
function bankExtract(html){
  const doc=new DOMParser().parseFromString(html,'text/html');
  const pa=doc.querySelector('#print_area')||doc.body;
  const T=el=>{if(!el)return '';const c=el.cloneNode(true);c.querySelectorAll('script,style').forEach(x=>x.remove());c.querySelectorAll('br').forEach(b=>b.replaceWith('\n'));c.querySelectorAll('p,div,li,tr,dd,dt').forEach(x=>x.append('\n'));return c.textContent.replace(/ /g,' ').replace(/[ \t]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();};
  const lines=[];const fields={};
  const kindEl0=doc.querySelector('#atclType');const kind0=kindEl0?(kindEl0.getAttribute('value')||'').trim():'';
  if(kind0)lines.push('매물종류\t'+kind0);
  const ttl=pa.querySelector('.mmc_dt_title');
  const noM=(ttl?ttl.textContent:'').match(/매물번호\s*:\s*(\d+)/);
  if(ttl)lines.push(T(ttl));
  const top=pa.querySelector('.mmc_dt_top_agency');if(top)lines.push(T(top).replace(/\n+/g,' '));
  const box=[...pa.querySelectorAll('dd')].find(d=>/거래유형|매물가|매매가|보증금|전세가/.test(d.textContent))||pa;
  const rows=[...box.querySelectorAll('tr')].filter(tr=>tr.querySelector('th')&&tr.querySelector('td'));
  for(const tr of rows){
    const k=tr.querySelector('th').textContent.replace(/\s+/g,'').trim();if(!k)continue;
    const td=tr.querySelector('td').cloneNode(true);
    if(k==='관리비'){const pop=td.querySelector('.mnex_wrapper');let det='';if(pop){det=T(pop).replace(/✕/g,'').replace(/^\s*관리비\s*\n/,'').split('\n').map(s=>s.trim()).filter(Boolean).join(' / ');pop.remove();}const v=td.textContent.replace('상세보기','').replace(/\s+/g,' ').trim();fields[k]=v;lines.push('관리비\t'+v);if(det)lines.push('관리비 상세\t'+det);continue;}
    const v=td.textContent.replace(/\s+/g,' ').trim();fields[k]=v;lines.push(k+'\t'+v);
  }
  const br=pa.querySelector('.mmc_dt_dtxt');if(br){lines.push('매물 브리핑');lines.push(T(br));}
  const ag=pa.querySelector('.mmc_dt_agency');if(ag)lines.push(T(ag));
  const title=((doc.querySelector('title')||{}).textContent||'').trim();
  const kindEl=doc.querySelector('#atclType');const kind=kindEl?(kindEl.getAttribute('value')||'').trim():'';
  return {text:lines.join('\n'),no:noM?noM[1]:null,title,fields,kind,type:kindToType(kind,fields['건축물대장상용도']||fields['건축물용도']||'',fields['주택구분']||''),ok:rows.length>0,coord:coordOf(html)};
}
/* 매물 지도 위치(경도·위도) — 공개 화면의 지도 스크립트(부동산뱅크 var coord_x/coord_y). 지번이 안 나오는 상가·단독의 건축물대장 조회용(2.6.121) */
function coordOf(html){const h=String(html||'');const x=(h.match(/coord_x\s*=\s*["']?(1[23]\d\.\d{4,})/)||[])[1],y=(h.match(/coord_y\s*=\s*["']?(3[3-8]\.\d{4,})/)||[])[1];return x&&y?{x:+x,y:+y}:null;}
/* 부동산뱅크 수정 화면에서 읽은 값(일괄 점검 · 확장 프로그램 2.6.0 이상) — 공개 화면에 안 나오는 칸(화장실 수, 주차 0대·불가능, 위반건축물 여부)만 채워 검수
   대표 12.18: "입력됐다면 뱅크 화면에 안 나와도 굳이 알릴 필요 없음 — 검수 통과로" */
function bankFormLines(f,text){if(!f||typeof parse!=='function')return '';let P=null;try{P=parse(String(text||''));}catch(e){return '';}const L=[];
  if(f.bath&&/\d/.test(f.bath)&&P.rooms&&P.rooms.b==null)L.push('화장실 수\t'+f.bath);
  if(f.park&&!(P.f&&P.f.park))L.push('총주차대수\t'+f.park+(f.parkOk?' (주차 '+f.parkOk+')':''));
  if(f.parkPer&&!/세대\s*당\s*주차/.test(text))L.push('세대당 주차대수\t'+f.parkPer);
  /* 부동산뱅크 "위반 건축물 여부"(해당됨/해당없음)가 "선택안함"이면 확인 필요(B4u) — 수정 화면을 읽었을 때만 앎 (2.6.158 대표 12.24)
     이 칸은 매물 종류마다 다름(수정 화면 12.26 확인, 2.6.161): 필수 = 상가점포·상가건물·상가주택·사무실·빌딩·숙박/콘도·단독/다가구·빌라/다세대/연립(지번 입력), 필수 아님 = 연립/다세대(단지 선택),
     칸 없음 = 아파트·오피스텔·아파트분양권·토지/임야 → 칸이 있는 것이 확인된 종류만 지적 */
  const vk=((text.match(/^매물종류\t(.+)$/m)||[])[1]||'').trim();const vHas=/^(?:연립|빌라|다세대|단독|다가구|상가|사무실|빌딩|숙박)/.test(vk),vOpt=/^연립/.test(vk);
  if(f.viol&&!/위반\s*건축물/.test(text))L.push('위반건축물\t'+f.viol);
  else if(vHas&&!f.viol&&!f.direct&&(f.jibun||f.bath||f.park||f.parkOk||f.parkPer)&&!/위반\s*건축물/.test(text))L.push('위반건축물 여부\t선택안함'+(vOpt?' (필수 칸 아님)':'')); /* 관리자 목록 탭에서 수정 화면 전체를 읽은 경우만(직접 읽기 f.direct는 지번만이라 모름, 로그인 안 됨이면 빈 값) */
  return L.join('\n');}
function bankFormInsert(text,add){text=String(text||'');if(!add)return text;const i=text.search(/^매물\s*브리핑\s*$/m);return i>=0?text.slice(0,i)+add+'\n'+text.slice(i):text+'\n'+add;}
function bankFormGet(no){try{const m=(typeof LS!=='undefined'?LS.get('bankForm',{}):{})||{};const e=m[String(no)];return e&&Date.now()-e.at<3*864e5?e.f:null;}catch(e){return null;}}
function bankFormPut(no,f){try{if(typeof LS==='undefined'||!f)return;const m=LS.get('bankForm',{})||{};m[String(no)]={f,at:Date.now()};const ks=Object.keys(m);if(ks.length>400)ks.sort((a,b)=>m[a].at-m[b].at).slice(0,ks.length-400).forEach(k=>delete m[k]);LS.set('bankForm',m);}catch(e){}}

if(typeof module!=='undefined')module.exports={bankExtract,kindToType};
