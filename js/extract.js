/* 부동산뱅크 매물번호 → 상세페이지 조회·추출 */
function kindToType(k,use,hk){
  if(!k&&!hk)return 'auto';
  k=k||'';use=use||'';hk=hk||'';
  if(/광업\s*재단/.test(k))return 'mine';if(/공장\s*재단/.test(k))return 'factory';if(/입목/.test(k))return 'tree';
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
  return {text:lines.join('\n'),no:noM?noM[1]:null,title,fields,kind,type:kindToType(kind,fields['건축물대장상용도']||fields['건축물용도']||'',fields['주택구분']||''),ok:rows.length>0};
}
if(typeof module!=='undefined')module.exports={bankExtract,kindToType};
