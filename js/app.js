{
const $=s=>document.querySelector(s);
const H=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* 대장 대조 지적의 확인 단추 이름 — 무엇을 확인했는지 바로 알게(대표 12.23) */
const OKL={R1:'대장 사용승인일과 같음',R2:'대장 층수와 같음',R2u:'대장 층수와 같음',R3:'대장 용도와 같음',R4:'대장 용도 확인 — 사유 맞음',R5:'대장 층 용도와 같음',R6:'대장 주차대수와 같음',R7:'대장 면적과 같음',R7f:'대장 면적 확인 — 맞음',R8:'대장 전용면적과 같음',R8s:'대장 공급면적과 같음',R8m:'상세설명에 이미 씀',R9:'위반건축물 표시 삭제(시정완료)'};
const BUGQ=(()=>{try{return new URLSearchParams(location.search).get('bug');}catch(e){return null;}})();let BUGOPENED=false; /* 일괄 점검 표의 [오류 신고]로 열린 경우(2.6.142) */
let CO=null,ME='',CUR=null,FORCE=false,FORCE_BLD=false,FROMHIST=false,REPFILL=null,RERENDER=false,PREV=null;
const GN={v:'위반 — 고치세요',i:'중요 — 같은 매물인데 두 광고가 서로 다름',w:'위반 소지·확인 필요',r:'권고'};
const pad=n=>String(n).padStart(2,'0');
const stamp=d=>d.getFullYear()+'.'+pad(d.getMonth()+1)+'.'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes());

function status(msg,err){const s=$('#status');s.textContent=msg||'';s.classList.toggle('err',!!err);}
function seal(r){
  const sealName=String((CO&&CO.name)||'').replace(/\s+/g,'').slice(0,14)||'매물광고';const sealFs=Math.max(9,Math.min(15,Math.floor(140/sealName.length)));
  const c=r.cnt.v?'var(--red)':r.cnt.w?'var(--amb)':'var(--grn)';
  const n=r.cnt.v||r.cnt.w||0;const lab=r.cnt.v?'위반':r.cnt.w?'확인 필요':'검수 통과';
  $('#seal').innerHTML='<circle cx="100" cy="100" r="92" fill="none" stroke="'+c+'" stroke-width="7"/><circle cx="100" cy="100" r="78" fill="none" stroke="'+c+'" stroke-width="2"/>'+
  '<text x="100" y="58" text-anchor="middle" font-size="17" font-weight="700" fill="'+c+'">검 수</text>'+
  (n?'<text x="100" y="128" text-anchor="middle" font-size="64" font-weight="800" fill="'+c+'">'+n+'</text><text x="100" y="160" text-anchor="middle" font-size="17" font-weight="700" fill="'+c+'">'+H(lab)+'</text>'
    :'<text x="100" y="118" text-anchor="middle" font-size="36" font-weight="800" fill="'+c+'">통과</text><text x="100" y="160" text-anchor="middle" font-size="'+sealFs+'" font-weight="700" fill="'+c+'">'+H(sealName)+'</text>');
}
function hl(line,mark){const e=H(line);if(!mark)return e;const m=H(mark);const i=e.indexOf(m);return i<0?e:e.slice(0,i)+'<mark>'+m+'</mark>'+e.slice(i+m.length);}
function kbItem(e){return '<li><span class="chip k">'+H(KB_KINDS[e.k]||e.k)+'</span> <b>'+H(e.t)+'</b> <span class="mut sm">'+H(e.d||'')+'</span><span class="g">'+H(e.g)+'</span>'+(e.x?'<span class="x">⚠ '+H(e.x)+'</span>':'')+(e.u?'<a href="'+H(e.u)+'" target="_blank" rel="noopener">원문 보기</a>':'')+'</li>';}
function srcHTML(id){if(typeof kbFor!=='function')return '';const xs=kbFor(id);if(!xs.length)return '';
  const kinds=[...new Set(xs.map(e=>KB_KINDS[e.k]))].slice(0,4).join('·');
  return '<details class="src"><summary>관련 근거 '+xs.length+'건 — '+H(kinds)+'</summary><ul>'+xs.map(kbItem).join('')+'</ul></details>';}
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('.xcopy');if(!b)return;try{await navigator.clipboard.writeText(b.dataset.copy);const t=b.textContent;b.textContent='복사됨 — ○○·[ ]는 실제 값으로';setTimeout(()=>b.textContent=t,2200);}catch(x){b.textContent='복사 안 됨';}});
function skippedHTML(r){const xs=(r&&r.skipped)||[];if(!xs.length)return '';const nb=xs.filter(o=>o.bo).length;
  return '<details class="sm" style="margin-top:14px"><summary>'+(nb===xs.length?'대장을 확인하고 뺀 지적 '+nb+'건 (이 건물, 건수·예상 과태료·보고서에서 빠짐)':'"해당 없음"·대장 확인으로 뺀 지적 '+xs.length+'건 (건수·예상 과태료·보고서에서 빠짐)')+'</summary><ul style="margin:6px 0 0;padding-left:18px">'+xs.map(o=>'<li><span class="chip '+o.lv+'">'+H(o.id)+'</span> '+H(o.t)+(o.bo?' <span class="mut">— '+H(OKL[o.id]||'대장 확인')+'(이 건물)</span> <button type="button" class="x sm unskipBtn" data-bk="'+H(o.bk)+'" data-sk="'+H(bldOkKey(o))+'" style="white-space:nowrap">되돌리기</button>':' <span class="mut">— 이 매물만</span> <button type="button" class="x sm unskipBtn" data-sk="'+H(skipKey(o))+'" style="white-space:nowrap">되돌리기</button>')+'</li>').join('')+'</ul></details>';}
function findingsHTML(r,opt){opt=opt||{};
  if(!r.out.length)return '<p>지적 사항이 없습니다. 아래 "자동으로 못 보는 것"만 확인하세요.</p>';
  let h='';
  for(const lv of ['v','i','w','r']){const xs=r.out.filter(o=>o.lv===lv);if(!xs.length)continue;
    h+='<div class="grp"><span class="chip '+lv+'">'+LVN[lv]+'</span>'+GN[lv]+' '+xs.length+'건</div>';
    for(const o of xs)h+='<div class="item"><div><span class="chip '+lv+'">'+H(o.id)+'</span></div><div><h3>'+H(o.t)+'</h3>'+(o.d?'<div class="q">'+hl(o.d,o.mark)+(o.more?' <span class="mut sm">외 '+o.more+'곳</span>':'')+'</div>':'')+'<dl class="meta"><dt>고치는 법</dt><dd>'+H(o.fix||'')+(o.kl?' <a class="sm kl" href="'+H(o.kl)+'" target="_blank" rel="noopener" style="white-space:nowrap;margin-left:4px;font-weight:700">K-apt에서 바로 보기 ↗</a>':'')+(exCopy(o,r.P&&r.P.text)?' <button type="button" class="sm xcopy" data-copy="'+H(exCopy(o,r.P&&r.P.text))+'" style="white-space:nowrap;margin-left:4px">예시 문구 복사</button>':'')+(o.ex&&/\n/.test(o.ex)?'<pre style="margin:6px 0 0;max-height:none">'+H(o.ex)+'</pre>':'')+'</dd><dt>근거</dt><dd>'+H(o.b||'')+'</dd>'+(o.fine?'<dt>과태료</dt><dd>'+o.fine+'만원 기준</dd>':'')+'</dl>'+srcHTML(o.id)+((opt.skip||opt.bo)?'<p style="margin:6px 0 0;display:flex;gap:6px;flex-wrap:wrap">'+(opt.bo&&o.bk&&o.av!=null&&o.av!==''?'<button type="button" class="x sm skipBtn" data-bk="'+H(o.bk)+'" data-sk="'+H(bldOkKey(o))+'" style="white-space:nowrap" title="'+H(o.okTip||'세움터·정부24 건축물대장 열람본을 보고 광고가 맞으면 누르세요. 이 PC에서 같은 건물의 다른 매물도 더 지적하지 않습니다. 언제든 되돌릴 수 있습니다.')+'">'+H(o.okLabel||OKL[o.id]||'대장 열람본과 같음')+'</button>':'')+(opt.skip?'<button type="button" class="x sm skipBtn" data-sk="'+H(skipKey(o))+'" style="white-space:nowrap" title="이 매물에서는 맞지 않는 지적이면 누르세요. 이 PC에서 이 매물의 건수·예상 과태료·보고서에서 빠지고, 언제든 되돌릴 수 있습니다.">이 매물엔 해당 없음</button>':'')+'</p>':'')+'</div></div>';}
  return h;
}
function drawDiff(prev,cur){const el=$('#vDiff');if(!el)return;if(!prev){el.hidden=true;el.innerHTML='';return;}
  const d=lastDiff(prev,cur);const li=a=>a.map(z=>'<li><span class="chip '+H(z[1])+'">'+H(z[0])+'</span> '+H(z[2])+'</li>').join('');
  el.hidden=false;el.innerHTML='<b>지난 검수('+stamp(new Date(prev.t))+')와 비교: '+H(LASTN[d.kind])+'</b> — 위반 '+(+prev.v||0)+'→'+cur.v+' · 확인 '+(+prev.w||0)+'→'+cur.w
    +((d.fixed.length||d.added.length)?'<details style="margin-top:4px"><summary>고친 것 '+d.fixed.length+'건 · 새로 생긴 것 '+d.added.length+'건</summary>'+(d.fixed.length?'<p style="margin:6px 0 2px;font-weight:700">고친 것</p><ul style="margin:0;padding-left:18px">'+li(d.fixed)+'</ul>':'')+(d.added.length?'<p style="margin:6px 0 2px;font-weight:700">새로 생긴 것</p><ul style="margin:0;padding-left:18px">'+li(d.added)+'</ul>':'')+'</details>':'');}
function render(no,x,r,url){
  const site=x.site||{id:'bank',name:'부동산뱅크'};const r0=r;
  {const k=typeof platOf==='function'?platOf(site,x):'bank';if(typeof skipApply==='function')r=skipApply(r,k,String(no||''));}
  CUR={no,x,r,url,at:new Date(),site,r0};
  if(BUGQ!==null&&!BUGOPENED){BUGOPENED=true;setTimeout(()=>{const b=$('#bugBox'),g=$('#bug');if(!b)return;b.hidden=false;bugMsg('일괄 점검에서 연 매물입니다 — 이상한 지적을 적고 [보내기]를 누르세요.');if(g)g.scrollIntoView({block:'center'});const n=$('#bugNote');if(n)n.focus({preventScroll:true});},400);}
  $('#empty').hidden=true;$('#res').hidden=false;
  const f=x.fields;
  $('#pTitle').textContent=(x.title||'').replace(/\s+-\s+.*$/,'')||('매물 '+no);
  const props=[['매물번호',no],['소재지',f['소재지']],['거래',(f['거래유형']||'')+' '+(f['매매가']||f['매물가']||f['보증금/월세']||f['전세가']||f['보증금']||'')],['면적',(f['연면적']&&f['연면적']!=='-')?('대지 '+(f['대지면적']||'-')+' · 연면적 '+f['연면적']):f['전용면적']],['층',f['해당층/총층']||(f['지하층/총층']?'지하/총 '+f['지하층/총층']:'')||(f['지상/지하']?'지상/지하 '+f['지상/지하']:'')],['검수',stamp(CUR.at)+(ME?' · '+ME:'')]];
  $('#pProp').innerHTML=props.filter(p=>p[1]).map(p=>'<dt>'+H(p[0])+'</dt><dd>'+H(p[1])+'</dd>').join('');
  seal(r);
  $('#nV').textContent=r.cnt.v;$('#nW').textContent=r.cnt.w;$('#nR').textContent=r.cnt.r;
  $('#vTitle').textContent=r.cnt.v?'위반 '+r.cnt.v+'건':r.cnt.w?'확인 '+r.cnt.w+'건':'검수 통과';
  $('#vSub').textContent='판별: '+TYPEN[r.type]+(r.P.whole?' · 건물 전체':' · 호실·일부')+(r.P.deal?' · '+r.P.deal:'')+(x.kind?' ('+site.name+': '+x.kind+(x.fields&&x.fields['주택구분']?'/'+x.fields['주택구분']:'')+')':'');
  $('#vFine').innerHTML=r.maxV?'이 광고 기준 예상 과태료 최대 <b style="font-size:20px">'+r.maxV+'만원</b><br><span class="sm">한 광고의 여러 위반은 가장 무거운 1개만 부과가 원칙. 고친 뒤 다시 검수하세요.</span>':r.maxW?'확정 위반은 없지만, 확인 항목이 위반으로 판단되면 최대 <b>'+r.maxW+'만원</b>':'자동 점검 범위에서는 과태료 대상이 보이지 않습니다.';
  $('#fromLab').textContent='('+site.name+(x.from==='sel'?' · 고른 글':'')+')';$('#cmpA').textContent=site.name;
  {const w=$('#pageWarn');const pm=site.id!=='bank'||!!x.generic;w.hidden=!pm;
   if(pm&&x.from==='paste')w.innerHTML=r.nonListing?'<b>소재지·면적·가격이 없어 특정 매물 광고가 아닌 글로 보고</b> 사무소 명시사항과 표현만 점검했습니다. 매물을 소개하는 광고 글이면 소재지·면적·가격 등 매물 정보를 넣고 다시 검수하세요.'
     :x.media==='off'?'<b>인터넷 아닌 광고(현수막·전단·문자·인쇄물 등)로 점검했습니다.</b> 중개사무소 명칭·소재지·연락처·등록번호·대표자 성명(법 제18조의2①)과 거짓·과장 표현을 봅니다. 소재지·면적·가격 등 매물 명시사항은 인터넷 광고에만 의무입니다(같은 조 ②).'
          :'<b>'+(site.id==='blog'?'네이버 블로그 글을 읽어 검수했습니다.':'붙여넣은 글로 검수했습니다.')+'</b> 블로그·카페·SNS·유튜브 설명 등 인터넷 광고도 매물 플랫폼 광고와 같은 명시사항을 모두 적어야 합니다.'+(x.miss&&x.miss.length?' 글에서 <b>'+H(x.miss.join(', '))+'</b>을(를) 찾지 못했습니다 — 광고에 없으면 아래 지적대로 넣으세요.':'');
   else if(pm)w.innerHTML=(x.miss&&x.miss.length?'<b>'+H(site.name)+' 화면에서 '+H(x.miss.join(', '))+' 칸을 읽지 못했습니다.</b> 이 칸이 "없다"는 지적은 화면을 못 읽어서일 수 있습니다. 매물 상세 화면이 다 열리고 해당 부분이 보이게 펼친 뒤 다시 누르세요.<br>':'')
     +'<span class="sm">'+H(site.name)+' 화면'+(x.from==='sel'?'에서 고른 글':'에 보이는 글')+'로 검수했습니다. 읽어 온 글은 맨 아래 "읽어 온 광고 원문"에서 확인할 수 있습니다. 결과가 이상하면 지적 사항 옆 "검수 오류 신고"로 보내 주세요.</span>';}
  if(site.id!=='bank'){const a=$('#edit');a.hidden=true;const d=$('#dgEdit');d.hidden=!(((site.id==='daangn'||site.id==='serve'||site.id==='fos'||site.id==='mk')&&x.no)||(site.id==='naver'&&x.admin));if(!d.hidden){if(site.id==='naver'){d.href=x.admin.url;d.dataset.win='nv_edit_'+x.admin.name;d.textContent=x.admin.name+'에서 고치기 ↗';d.style.background='#03a94d';armEditLink(d);}else if(site.id==='fos'){d.href=fosEditUrl(x.no);d.dataset.win='fos_edit_'+x.no;d.textContent='부동산포스에서 이 매물 수정 ↗';d.style.background='#2b6a3f';armEditLink(d);}else if(site.id==='mk'){d.href=MK_ADMIN;d.dataset.win='mk_edit';d.textContent='이실장 매물광고 목록 열기 ↗';d.style.background='#e8590c';armEditLink(d);}else if(site.id==='serve'){d.href=svEditUrl(x.no);d.dataset.win='sv_edit_'+x.no;d.textContent='부동산써브에서 이 매물 수정 ↗';d.style.background='#1d4fa8';armEditLink(d);}else{d.href=dgEditUrl(x.no);d.dataset.win='dg_edit_'+x.no;d.textContent='당근에서 이 매물 수정 ↗';d.style.background='#ff6f0f';}}
   $('#dg').hidden=true;$('#editNote').textContent=site.id==='naver'&&x.plat==='nv'?(x.prov?'이 광고는 네이버에 "'+x.prov+' 제공"으로 올라 있습니다. '+(x.admin?x.admin.name+' 매물관리 화면이 새 창으로 열리니 네이버 매물번호 '+(x.no||'')+'인 매물을 찾아 고친 뒤':x.prov+' 매물관리에서 고친 뒤'):'광고를 올린 업체의 매물관리에서 고친 뒤')+' 이 화면의 "고친 뒤 다시 검수"를 누르세요(네이버에 바뀐 내용이 나오기까지 시간이 걸릴 수 있습니다).':site.id==='fos'?'부동산포스 매물관리센터(rfine.kr)에 로그인된 크롬에서 이 매물의 수정 화면이 새 창으로 열립니다. 고친 뒤 이 화면의 "고친 뒤 다시 검수"를 누르세요.':site.id==='mk'?'이실장은 매물마다 따로 여는 수정 주소가 없어 매물광고 목록을 엽니다. 목록의 "매물번호" 검색에 매경 매물번호 '+(x.no||'')+'을 넣어 찾은 뒤 "수정"을 누르세요.':site.id==='serve'?'써브 통합매물관리(ma.serve.co.kr)에 로그인된 크롬에서 이 매물의 수정 화면이 새 창으로 열립니다. 고친 뒤 이 화면의 "고친 뒤 다시 검수"를 누르세요.':site.id==='daangn'?'당근 중개사 계정으로 로그인된 크롬에서 수정 화면이 열립니다. 고친 뒤 당근 매물 화면에서 다시 "이 화면 검수"를 누르세요.':(site.id==='naver'?'네이버부동산 광고는 매물을 올린 광고업체(부동산뱅크·부동산써브 등)에서 고칩니다.':site.name+'에서 광고를 고칩니다.')+' 고친 뒤 매물 화면에서 다시 "이 화면 검수"를 누르세요.';}
  else{$('#edit').hidden=false;}
  /* 네이버 검수: 고치기 단추는 #edit(초록), #dgEdit은 당근 같은 매물용으로 비워 둠 */
  if(site.id==='naver'&&x.plat==='nv'&&x.admin){const a=$('#edit'),d=$('#dgEdit');d.hidden=true;d.style.background='';a.hidden=false;a.href=x.admin.url;a.dataset.win='nv_edit_'+x.admin.name;a.textContent=x.admin.name+'에서 고치기 ↗';a.style.background='#03a94d';a.style.color='#fff';armEditLink(a);}
  if(site.id==='bank'){const gbn=gbnFrom(url),a=$('#edit');a.style.background='var(--ink)';a.style.color='var(--bg)';a.href=agencyEditUrl(no,gbn);a.dataset.win='bp_edit_'+no;armEditLink(a);
   a.textContent=gbn?'부동산뱅크에서 이 매물 수정 ↗':'중개회원 관리자 매물관리 열기 ↗';
   $('#editNote').textContent=gbn?'새 창에서 수정 화면이 열립니다(당근은 당근 중개사 계정으로 로그인된 크롬에서). 고친 뒤 이 화면의 "고친 뒤 다시 검수"를 누르세요.':'매물 종류를 알 수 없어 매물관리 목록을 엽니다. 목록에서 '+no+'의 "수정"을 누르세요.';}
  if(site.id==='blog')$('#editNote').textContent='블로그 글을 고친 뒤 "고친 뒤 다시 검수"를 누르세요(글을 다시 읽습니다).';
  else if(site.id==='paste')$('#editNote').textContent='광고 글을 고친 뒤 아래 "광고 글 붙여넣어 검수" 칸에 다시 붙여넣고 검수를 누르세요.';
  $('#findings').innerHTML=findingsHTML(r,{skip:!!no&&typeof skipKey==='function',bo:typeof bldOkSet==='function'})+skippedHTML(r);
  $('#chk').innerHTML=r.list.map(z=>'<tr><td>'+H(z.g)+' · '+H(z.k)+'</td><td class="'+(z.ok===true?'ok':z.ok===false?'no':z.ok==='na'||z.ok==='ref'?'mut':'wa')+'">'+(z.ok===true?'표시됨':z.ok===false?'문제':z.ok==='na'?'생략 가능':z.ok==='ref'?'참고':'확인')+'</td><td>'+H(z.v)+'</td></tr>').join('');
  {const L=r.list;const c=k=>L.filter(z=>k(z.ok)).length;const nOk=c(o=>o===true),nNo=c(o=>o===false),nW=c(o=>o==='warn');$('#chkSum').innerHTML='<b>'+(nOk+nNo+nW)+'개 중 '+nOk+'개 표시됨</b>'+(nNo?' · <span style="color:var(--red);font-weight:700">문제 '+nNo+'</span>':'')+(nW?' · <span style="color:var(--amb);font-weight:700">확인 '+nW+'</span>':'');}
  $('#raw').textContent=x.text;
  $('#cmpOut').innerHTML='';$('#cmpSum').textContent='';$('#otherRes').innerHTML='';
  document.title='검수 '+(no||site.name)+' · '+(r.cnt.v?'위반 '+r.cnt.v:r.cnt.w?'확인 '+r.cnt.w:'통과');
  /* 지난 검수와 비교 — 같은 매물을 이 PC에서 전에 검수했으면 고친 것·새로 생긴 것 */
  if(typeof lastOf==='function'){const k=typeof platOf==='function'?platOf(site,x):'bank';const key=/^\d{5,12}$/.test(String(no||''))?String(no):'';const cur={v:r.cnt.v,w:r.cnt.w,r:r.cnt.r,it:lastItems(r.out),full:true};
    if(!RERENDER){PREV=key?lastOf(k,key):null;if(key)lastPut(k,key,cur);}drawDiff(PREV,cur);}
  /* 검수 기록(최근 30건)·점검 기록(월별 보고서) — 모든 업체 */
  {const k=typeof platOf==='function'?platOf(site,x):'bank';const ti=$('#pTitle').textContent;
    if(/^\d{5,12}$/.test(String(no||''))&&!/^(zb|db|pp|blog|paste|da)$/.test(site.id)){try{Promise.resolve(saveHistory({no:String(no),k,title:(k==='bank'?'':'['+(PLATN[k]||site.name)+'] ')+ti,at:stamp(CUR.at),v:r.cnt.v,w:r.cnt.w,r:r.cnt.r,by:ME})).then(drawHist);}catch(e){}}
    if(typeof logAdd==='function'&&!FROMHIST&&!RERENDER){const rk={v:0,w:1,r:2};logAdd({no:no||'',k,ti,v:r.cnt.v,w:r.cnt.w,r:r.cnt.r,f:r.maxV||0,fw:r.maxW||0,by:ME,s:'one',kl:(r.out.find(o=>o.kl)||{}).kl||'',ids:r.out.filter(o=>o.lv==='v'||o.lv==='w').map(o=>o.id),top:r.out.filter(o=>o.lv!=='r').sort((a,b)=>rk[a.lv]-rk[b.lv]).map(o=>'['+o.id+'] '+o.t)});if(typeof REPFILL==='function')REPFILL();}}
}
/* 건축물대장 대조 칸 */
function drawBld(J){
  const sec=$('#bld');if(!sec)return;const body=$('#bldBody');sec.hidden=false;
  const from=bldKeyFrom(CO);
  const keyBox='<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px"><input id="bldKeyIn" type="password" autocomplete="off" placeholder="공공데이터포털 인증키(일반 인증키)" style="flex:1;min-width:16em"><button type="button" id="bldKeySave" class="pri">이 PC에 저장</button></div><p class="sm mut" style="margin:6px 0 0">키는 이 PC에만 저장됩니다. 직원 PC에 한꺼번에 나눠 주려면 확장 프로그램 설정(2.3.4 이상)의 "건축물대장 인증키"에 넣고 설정 코드를 다시 만드세요. <a href="install.html#bld" target="_blank" rel="noopener">인증키 받는 법</a></p><p class="sm" id="bldKeyMsg" style="margin:6px 0 0"></p>';
  if(!J||J.off){body.innerHTML='<p style="margin:6px 0 0">건축물대장 자동 조회가 꺼져 있습니다. 공공데이터포털 인증키를 넣으면 <b>용도·사용승인일·총 층수·주차대수·면적</b>을 건축물대장과 자동으로 대조합니다.</p>'+keyBox;bldKeyBind();return;}
  if(J.err){body.innerHTML='<p style="margin:6px 0 0;color:var(--amb)">건축물대장을 불러오지 못했습니다 — '+H(bldErrText(J.err,J.why))+'</p>'+(J.addr?'<p class="sm mut" style="margin:4px 0 0">조회한 주소: '+H(J.addr)+'</p>':'')+(/^API(30|31|20)/.test(J.err)&&from==='pc'?keyBox:'');if(/^API(30|31|20)/.test(J.err)&&from==='pc')bldKeyBind();return;}
  if(J.none){body.innerHTML='<p style="margin:6px 0 0">이 지번에 건축물대장(표제부)이 없습니다. 미등기·무허가 건물이면 광고에 "미등기건물"로 표시해야 합니다(명시사항 고시 제6조4호).</p><p class="sm mut">조회한 주소: '+H(J.addr||'')+'</p>'+((J.rows||[]).some(r=>/K-apt/.test(r.k))?'<div class="scroll"><table style="margin-top:8px"><thead><tr><th>항목</th><th>광고</th><th>K-apt</th><th>판정</th></tr></thead><tbody>'+J.rows.filter(r=>/K-apt/.test(r.k)).map(r=>'<tr><td style="white-space:nowrap">'+H(r.k)+'</td><td>'+H(r.ad||'')+'</td><td>'+H(r.reg||'')+(r.u?' <a class="sm" href="'+H(r.u)+'" target="_blank" rel="noopener" style="white-space:nowrap">K-apt ↗</a>':'')+'</td><td style="white-space:nowrap">'+H(r.j||'')+'</td></tr>').join('')+'</tbody></table></div>':'');return;}
  const jc=j=>j==='다름'?'color:var(--red);font-weight:700':/^같음/.test(j)?'color:var(--grn)':'color:var(--mut)';
  const jOf=r=>r.j==='다름'&&typeof bldOkHas==='function'&&bldOkHas(r)?'같음(열람본 확인)':r.j;
  body.innerHTML='<div class="scroll"><table style="margin-top:8px"><thead><tr><th>항목</th><th>광고</th><th>건축물대장</th><th>판정</th></tr></thead><tbody>'+J.rows.map(r=>'<tr><td style="white-space:nowrap">'+H(r.k)+'</td><td>'+H(r.ad||'')+'</td><td>'+H(r.reg||'')+(r.u?' <a class="sm" href="'+H(r.u)+'" target="_blank" rel="noopener" style="white-space:nowrap">K-apt ↗</a>':'')+'</td><td style="white-space:nowrap;'+jc(jOf(r))+'">'+H(jOf(r))+'</td></tr>').join('')+'</tbody></table></div>'
    +(J.out.filter(o=>!(typeof bldOkHas==='function'&&bldOkHas(o))).length?'<p style="margin:10px 0 0;font-weight:700">대장 데이터와 다른 항목을 위 지적 사항에 "확인 필요"로 넣었습니다. 대장 열람본을 보고 광고가 맞으면 그 지적 아래 단추(예: "대장 면적과 같음", "위반건축물 표시 삭제(시정완료)")를 누르세요 — 이 건물의 다른 매물에도 적용됩니다.</p>':'<p style="margin:10px 0 0;font-weight:700">대조한 항목은 건축물대장 데이터와 맞습니다.</p>')
    +'<p class="sm mut" style="margin:6px 0 0">공공데이터포털의 대장 데이터는 대장 열람본과 드물게 다를 수 있어, 다른 항목은 "위반"이 아니라 "확인 필요"로 표시합니다. '+(J.vw==='ok'?'위반건축물 여부는 브이월드 공간정보(GIS건물통합정보)로 확인했습니다 — 대장과 다를 수 있어 세움터·정부24 대장 위반사항란으로 최종 확인하세요. ':'위반건축물 여부는 이 조회로 확인되지 않습니다 — 세움터·정부24에서 대장 위반사항란을 보세요. ')+'출처: 국토교통부 건축HUB 건축물대장정보(공공데이터포털, 월 1회 갱신)'+(J.vw==='ok'?' · 브이월드 GIS건물통합정보':'')+(J.cached?' · '+(J.at?((d)=>(d.getMonth()+1)+'월 '+d.getDate()+'일')(new Date(J.at)):'앞서')+'에 조회한 결과':'')+'</p>'
    +(J.cached&&CUR&&CUR.no?'<p style="margin:8px 0 0"><button type="button" class="x" id="bldAgain" style="white-space:nowrap">대장 다시 조회</button></p>':'');
  const ag=$('#bldAgain');if(ag)ag.addEventListener('click',()=>{FORCE_BLD=true;ag.disabled=true;ag.textContent='조회하는 중…';$('#again').click();});
}
function bldKeyBind(){const b=$('#bldKeySave');if(!b)return;b.addEventListener('click',()=>{const v=bldKeyNorm($('#bldKeyIn').value);if(v.length<20){$('#bldKeyMsg').textContent='인증키를 확인해 주세요(공공데이터포털 마이페이지 → 일반 인증키).';return;}LS.set('bldKey',v);$('#bldKeyMsg').textContent='저장했습니다. "고친 뒤 다시 검수"를 누르면 대장과 대조합니다.';});}
/* 매물번호·링크 → 어느 업체인지. 링크·"포스 123" 같은 앞말이 있으면 그대로, 숫자만 있으면 자릿수 + 설정의 광고업체로 고름.
   부동산뱅크(1로 시작 9자리) · 이실장/매경(9자리, 뱅크와 겹침) · 부동산써브(3으로 시작 9자리) · 부동산포스(8자리 안팎) · 당근(6~8자리) · 네이버(10자리) */
const CPN={nv:'네이버부동산',bank:'부동산뱅크',sv:'부동산써브',fos:'부동산포스',mk:'이실장(매경)',da:'산업부동산',dg:'당근',naver:'네이버'};
/* 광고업체 칸이 비어 있고 회사 정보가 있으면 예전 설정 — 부동산뱅크로 봄. '-'는 고른 업체 없음 */
function cpsLegacyBank(){return !String((CO&&CO.cps)||'').trim()&&!!String((CO&&CO.name)||'').trim();}
function cpsHas(n){return String((CO&&CO.cps)||'').split(/[,，]/).map(x=>x.trim()).includes(n);}
function noKind(v){v=String(v||'').trim();if(!v)return null;
  {const pl=typeof platOfUrl==='function'?platOfUrl(v):null;if(pl)return pl;}
  let m=v.match(/daangn\.com\/(?:[^\s?#]*\/)?articles\/(\d{4,10})/);if(m)return {k:'dg',no:m[1]};
  {const nv=typeof nvNoOf==='function'?nvNoOf(v):'';if(nv)return {k:'naver',no:nv};}
  m=v.match(/maemul_cd=(\d{6,12})|offerings_cd=[A-Z]+_(\d{6,12})/);if(m)return {k:'bank',no:m[1]||m[2]};
  {const sv=typeof svNoOf==='function'?svNoOf(v):'';if(sv)return {k:'sv',no:sv};}
  {const fo=typeof fosNoOf==='function'?fosNoOf(v):'';if(fo)return {k:'fos',no:fo};}
  {const mk=typeof mkNoOf==='function'?mkNoOf(v):'';if(mk)return {k:'mk',no:mk};}
  if(/^(?:부동산)?뱅크\s*[:#]?\s*\d{6,12}$/.test(v))return {k:'bank',no:v.replace(/\D/g,'')};
  {const m2=v.match(/^(?:산업부동산|산업|다아라)\s*[:#]?\s*(\d{5,10})$/);if(m2)return {k:'da',no:m2[1],url:daViewUrl(m2[1])};}
  const d=v.replace(/\D/g,'');
  const bankU=cpsLegacyBank()||cpsHas('부동산뱅크'),mkU=/이실장|매경/.test(String((CO&&CO.cps)||'')),fosU=cpsHas('부동산포스'),dgU=!!String((CO&&CO.daangn)||'').trim();
  if(/^1\d{8}$/.test(d)){if(mkU&&!bankU)return {k:'mk',no:d};if(mkU&&bankU)return {k:'ask',no:d,c:['bank','mk']};return {k:'bank',no:d};}
  if(/^3\d{8}$/.test(d))return {k:'sv',no:d};
  if(/^\d{10}$/.test(d))return {k:'naver',no:d};
  if(/^\d{7,8}$/.test(d)){const daU=cpsHas('산업부동산');const c=[fosU?'fos':'',daU?'da':'',dgU?'dg':''].filter(Boolean);if(c.length===1)return c[0]==='da'?{k:'da',no:d,url:daViewUrl(d)}:{k:c[0],no:d};if(c.length>1)return {k:'ask',no:d,c};return {k:'dg',no:d};}
  if(/^\d{6}$/.test(d))return {k:'dg',no:d};
  return d.length>=6?{k:'bank',no:d}:null;}
/* 같은 자릿수를 쓰는 업체가 둘이면 고르게 함 */
function askKind(no,c){const s=$('#status');s.classList.remove('err');s.innerHTML='매물번호 '+H(no)+'은 어느 업체 번호인가요? '+c.map(k=>'<button type="button" class="sm" data-k="'+k+'" style="margin-left:6px;white-space:nowrap">'+H(CPN[k])+'</button>').join('')+' <span class="sm mut">(매물 링크를 붙여넣으면 고르지 않고 바로 검수합니다)</span>';
  s.querySelectorAll('button[data-k]').forEach(b=>b.addEventListener('click',()=>runKind({k:b.dataset.k,no})));}
function runKind(k){if(k.k==='da'&&!k.url)k=Object.assign({},k,{url:daViewUrl(k.no)});if(/^(zb|db|pp|blog|da)$/.test(k.k))return runUrl(k);if(k.k==='dg')return runDg(k.no);if(k.k==='sv')return runSv(k.no);if(k.k==='fos'||k.k==='mk')return runCp(k.k,k.no);if(k.k==='ask')return askKind(k.no,k.c);
  if(k.k==='naver')return runNv(k.no);
  return run(k.no);}
async function runAny(v){const k=noKind(v);
  if(!k){status('매물번호를 숫자로 넣거나 매물 링크를 붙여넣어 주세요.',true);$('#no').focus();return;}
  return runKind(k);}
/* 네이버부동산 매물번호로 검수 — 어느 광고업체로 올렸든 네이버 매물 화면을 사용자 크롬에서 잠깐 열어 읽음 */
const NVERR={OLDEXT:'네이버 매물을 읽으려면 확장 프로그램을 '+NEED_EXT_NV+' 이상으로 업데이트해야 합니다(크롬 웹 스토어판은 자동 업데이트).',NOTFOUND:'네이버부동산에 노출 중인 매물이 아닙니다. 번호를 확인하세요 (번호 오류·광고 종료·비공개).',GONE:'네이버부동산에서 삭제됐거나 거래완료·노출 종료된 매물입니다.',BLOCKED:'네이버가 잠시 자동 접근을 막았습니다(보안 문자 등). 네이버 창에서 직접 풀고 몇 분 뒤 다시 누르세요.',BUSY:'네이버 화면을 읽는 중입니다. 잠시 뒤 다시 누르세요.',NOPERM:'확장 프로그램에 네이버 읽기 권한이 없습니다. 확장 프로그램을 '+NEED_EXT_NV+' 이상으로 업데이트하세요.',TIMEOUT:'네이버 화면이 늦게 열립니다. 잠시 뒤 다시 누르세요.',CLOSED:'네이버 창이 닫혀 읽지 못했습니다. 다시 누르고, 읽는 동안 창을 닫지 마세요.',NET:'네이버 화면을 열지 못했습니다. 인터넷 연결을 확인하세요.'};
async function runNv(no,via,pg0){
  if(LICBLOCK){status('사용 코드를 먼저 확인해 주세요.',true);return;}
  if(!EXT.ready){status('이 PC에 검수기 확장 프로그램이 없어 네이버 매물을 불러올 수 없습니다.',true);return;}
  if(!nvReady()){status(NVERR.OLDEXT,true);return;}
  $('#no').value=no;history.replaceState(null,'','?nv='+no);
  $('#go').disabled=true;status('네이버부동산에서 매물 '+no+'을 불러오는 중… 읽는 동안 "검수 중" 창이 뒤에서 잠깐 열렸다 닫힙니다(최대 30초).');
  try{const g=await nvFetchExt(no);
    if(g.realtor&&CO&&CO.regno){try{const x=nvExtract({lines:g.lines});if(x.office&&String(x.office.reg).replace(/\s/g,'')===String(CO.regno).replace(/\s/g,''))LS.set('nvRealtor',g.realtor);}catch(e){}}
    await runPageData({url:nvViewUrl(no),lines:g.lines,text:(g.lines||[]).join('\n'),fee:g.fee,title:'',full:''});
    if(via==='old'){const w=$('#pageWarn');w.hidden=false;w.insertAdjacentHTML('afterbegin','<b>예전 네이버부동산 화면이라 같은 매물번호('+H(no)+')의 네이버 매물 화면을 다시 읽어 검수했습니다.</b> 예전 화면은 표 배치가 달라 가격·소재지·중개사 칸을 바르게 읽을 수 없습니다.<br>');}
    if(via==='screen'){const w=$('#pageWarn');w.hidden=false;w.insertAdjacentHTML('afterbegin','<span class="sm">네이버 매물 '+H(no)+'은 관리비 상세 등 팝업까지 읽도록 매물번호로 다시 읽어 검수했습니다(일괄 점검과 같은 방식).</span><br>');}}
  catch(e){if(via==='screen'&&pg0){try{await runPageData(pg0);return;}catch(e2){}}status(NVERR[e&&e.message]||'네이버 매물을 불러오지 못했습니다.',true);if(via==='old')status((NVERR[e&&e.message]||'네이버 매물을 불러오지 못했습니다.')+' 예전 네이버부동산 화면은 자동으로 바르게 읽을 수 없어 검수하지 않았습니다. 매물번호('+no+')를 검수 칸에 넣어 다시 눌러 주세요.',true);}
  finally{$('#go').disabled=false;}
}
/* 부동산포스·이실장(매경) 매물번호로 검수 — 공개 매물 화면을 받아 읽음 */
const CPERR={OLDEXT:'부동산포스·이실장(매경) 매물을 읽으려면 확장 프로그램을 '+NEED_EXT_CP+' 이상으로 업데이트해야 합니다(크롬 웹 스토어판은 자동 업데이트).',NOPERM:'확장 프로그램에 이 업체 읽기 권한이 없습니다. 확장 프로그램을 '+NEED_EXT_CP+' 이상으로 업데이트하세요.',NOTFOUND:'노출 중인 매물이 아닙니다. 번호를 확인하세요 (번호 오류·광고 종료·비공개).',NET:'업체 화면을 열지 못했습니다. 인터넷 연결을 확인하세요.',TIMEOUT:'업체 화면이 늦게 열립니다. 잠시 뒤 다시 누르세요.'};
async function runCp(kind,no){
  if(LICBLOCK){status('사용 코드를 먼저 확인해 주세요.',true);return;}
  if(!EXT.ready){status('이 PC에 검수기 확장 프로그램이 없어 '+CPN[kind]+' 매물을 불러올 수 없습니다.',true);return;}
  if(!cpReady()){status(CPERR.OLDEXT,true);return;}
  no=String(no).replace(/\D/g,'');$('#no').value=no;history.replaceState(null,'','?'+kind+'='+no);
  $('#go').disabled=true;status(CPN[kind]+'에서 매물 '+no+'을 불러오는 중…');
  try{const url=kind==='fos'?fosViewUrl(no):mkViewUrl(no);const g=await cpFetch(url);
    const x=kind==='fos'?fosExtract(g.html,url):mkExtract(g.html,url);if(!x.ok||(x.no&&x.no!==no))throw new Error('NOTFOUND');
    await runPageData({url,html:g.html,title:'',text:'',full:''});}
  catch(e){status(CPN[kind]+': '+(CPERR[e&&e.message]||'매물을 불러오지 못했습니다.'),true);}
  finally{$('#go').disabled=false;}
}
/* 당근 매물번호로 검수 */
async function runDg(id){
  if(LICBLOCK){status('사용 코드를 먼저 확인해 주세요.',true);return;}
  if(!EXT.ready){status('이 PC에 검수기 확장 프로그램이 없어 당근 매물을 불러올 수 없습니다.',true);return;}
  if(typeof dgReady!=='function'||!dgReady()){status(DGERR.OLDEXT,true);return;}
  $('#no').value=id;history.replaceState(null,'','?dg='+id);
  $('#go').disabled=true;status('당근부동산에서 매물 '+id+'을 불러오는 중…');
  try{const g=await dgFetch(id);await runPageData({url:g.url,html:g.html,title:'',text:'',full:''});}
  catch(e){status(DGERR[e&&e.message]||'당근 매물을 불러오지 못했습니다.',true);}
  finally{$('#go').disabled=false;}
}
/* 부동산써브 매물번호로 검수 — 확장 프로그램이 써브 매물 화면을 잠깐 열어 읽음 */
const SVERR={OLDEXT:'부동산써브 매물을 읽으려면 확장 프로그램을 '+NEED_EXT_SV+' 이상으로 업데이트해야 합니다(크롬 웹 스토어판은 자동 업데이트).',NOTFOUND:'부동산써브에 노출 중인 매물이 아닙니다. 번호를 확인하세요 (번호 오류·광고 종료·비공개).',GONE:'부동산써브에서 "현재 노출중인 매물이 아닙니다"로 나옵니다 (광고 종료·거래완료·비공개).',BUSY:'부동산써브 화면을 읽는 중입니다. 잠시 뒤 다시 누르세요.',NOPERM:'확장 프로그램에 부동산써브 읽기 권한이 없습니다. 확장 프로그램을 '+NEED_EXT_SV+' 이상으로 업데이트하세요.',TIMEOUT:'부동산써브 화면이 늦게 열립니다. 잠시 뒤 다시 누르세요.',CLOSED:'부동산써브 창이 닫혀 읽지 못했습니다. 다시 누르고, 읽는 동안 창을 닫지 마세요.',NET:'부동산써브 화면을 열지 못했습니다. 인터넷 연결을 확인하세요.'};
async function runSv(no){
  if(LICBLOCK){status('사용 코드를 먼저 확인해 주세요.',true);return;}
  if(!EXT.ready){status('이 PC에 검수기 확장 프로그램이 없어 부동산써브 매물을 불러올 수 없습니다.',true);return;}
  if(!svReady()){status(SVERR.OLDEXT,true);return;}
  $('#no').value=no;history.replaceState(null,'','?sv='+no);
  $('#go').disabled=true;status('부동산써브에서 매물 '+no+'을 불러오는 중… 읽는 동안 "검수 중" 창이 뒤에서 잠깐 열렸다 닫힙니다(최대 30초).');
  try{const g=await svFetchExt(no);await runPageData({url:g.url,text:g.text,fee:g.fee,title:'',full:''});}
  catch(e){status(SVERR[e&&e.message]||'부동산써브 매물을 불러오지 못했습니다.',true);}
  finally{$('#go').disabled=false;}
}
let LICBLOCK=false;
async function run(no){
  if(LICBLOCK){status('사용 코드를 먼저 확인해 주세요.',true);return;}
  no=String(no||'').replace(/\D/g,'');
  if(no.length<6){status('매물번호를 숫자로 넣어 주세요.',true);$('#no').focus();return;}
  $('#no').value=no;history.replaceState(null,'','?no='+no);
  $('#go').disabled=true;$('#again').disabled=true;status('부동산뱅크에서 매물 '+no+'을 불러오는 중…');
  try{
    let url,html;
    const st=FORCE?null:await getStash(no);
    if(st&&st.html){url=st.url;html=st.html;}
    else{const g=await bankFetch(no);url=g.url;html=g.html;}
    const F0=FORCE;FORCE=false;
    const x=bankExtract(html);
    if(!x.ok)throw new Error('PARSE');
    x.no=x.no||String(no);x.ho=x.ho||((LS.get('bankDetail',{})||{})[String(no)]||''); /* 관리자 목록의 동·층·호 → 전유부 호수 대조 */
    const bf=typeof bankFormGet==='function'&&!F0?bankFormGet(no):null; /* "고친 뒤 다시 검수"는 수정 화면을 새로 읽음(2.6.158) */if(bf){const add=bankFormLines(bf,x.text);if(add)x.text=bankFormInsert(x.text,add);} /* 일괄 점검 때 읽은 수정 화면 값(3일) */
    /* 수정 화면(관리자, GET만)은 필요할 때 한 번만 읽음 — 공개 화면에 안 나오는 칸 보충·지번(건축물대장 조회) (2.6.120, 확장 2.6.1) */
    let EF;const getEF=async()=>{if(EF===undefined){EF=typeof readAgencyEdit==='function'?await readAgencyEdit(no,gbnFrom(url)):null;if(EF&&(EF.bath||EF.park||EF.parkPer||EF.viol))bankFormPut(no,EF);}return EF;};
    const sel=$('#type').value;let r=check(x.text,CO,sel==='auto'?x.type:sel);
    if(!bf&&r.out.some(o=>/^(B8|B8b|B10|B4w)$/.test(o.id))){const f=await getEF();const add=f?bankFormLines(f,x.text):'';if(add){x.text=bankFormInsert(x.text,add);r=check(x.text,CO,sel==='auto'?x.type:sel);}}
    let J=null;const bk=bldKeyGet(CO);if(bk){status('건축물대장 조회 중…');J=await bldFor(x,r.P,{regionCd:bldRegionFromUrl(url),force:FORCE_BLD,key:bk,edit:getEF});r=bldPost(r,J);}FORCE_BLD=false;
    render(no,x,r,url);CUR.bld=J;drawBld(J);
    status('검수 완료 · '+stamp(new Date())+(J&&J.ok?' · 건축물대장 대조':''));
    dgStart(no,x).catch(()=>{});
  }catch(e){
    const m=e&&e.message;
    status(m==='NOEXT'?'이 PC에 검수기 확장 프로그램이 없어 매물번호로 불러올 수 없습니다. 아래 "광고 글 붙여넣어 검수"를 쓰거나, 설치 안내를 따라 확장 프로그램을 설치하세요.':m==='TIMEOUT'?'확장 프로그램이 응답하지 않습니다. 크롬을 다시 열거나 chrome://extensions에서 검수기를 새로고침하세요.':m==='BLOCKED'?'부동산뱅크가 짧은 시간에 요청이 많다고 이 인터넷(IP)을 잠시 차단했습니다(보통 10분). 잠시 뒤 다시 시도하세요.':m==='NOTFOUND'?'부동산뱅크에 노출 중인 매물이 아닙니다. 번호를 확인하세요 (번호 오류·광고 종료·비공개).':m==='PARSE'?'매물 화면을 읽지 못했습니다. 부동산뱅크 화면 구조가 바뀌었을 수 있습니다.':'부동산뱅크에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도하세요.',true);
  }finally{$('#go').disabled=false;$('#again').disabled=false;}
}
/* 매물 화면의 중개사 정보로 사무소 명시사항·연락처를 대조(2.6.31, 2.6.36 넓힘)
   - 다른 중개사무소 광고(공동중개·시세 조사 등): 등록번호가 우리와 다르거나, 등록번호가 접혀 안 보이면 사무소 이름·대표가 우리와 다를 때
   - 회사 기준값이 비어 있을 때: 어느 사무소 광고든 화면의 중개사 정보를 기준으로
   네이버 등은 등록된 중개사무소만 광고를 올릴 수 있고, 중개사 칸은 플랫폼이 보여 주는 사실 → 그 번호는 사무소 번호로 보고, 상세설명에 그와 다른 번호·이름이 있으면 지적(대표 제보 2026.12.14) */
function officeOf(x){if(x&&x.office&&(x.office.reg||x.office.name))return x.office;const t=String((x&&x.text)||'');const g=re=>((t.match(re)||[])[1]||'').trim();
  /* 직방·다방·피터팬·써브 등 "이름표 값" 줄(탭 또는 띄어쓰기 — 다방 실제 화면은 띄어쓰기, 2026.12.14) */
  const reg=g(/^(?:중개)?등록번호[\t ]+(\d{5}-\d{3,4}-\d{4,5})(?![\d-])/m);if(reg)return {name:g(/^중개사무소(?:명)?[\t ]+(?!소재지)(.+)$/m),ceo:g(/^대표(?:자)?[\t ]+([가-힣]{2,5})/m),reg,addr:g(/^중개사무소 소재지[\t ]+(.+)$/m),tel:(t.match(/^(?:대표번호|전화번호|연락처)[\t ]+(.+)$/m)||['',''])[1].match(/0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}/g)||[]};
  return typeof officeScan==='function'?officeScan(t):null;}
function refCo(x){const of=officeOf(x);if(!of)return CO;
  const ns=v=>String(v||'').replace(/\s/g,'');const mine=ns(CO&&CO.regno);let reg=ns(of.reg);if(reg&&!(typeof regOk==='function'?regOk(reg):/^\d{5}-\d{3,4}-\d{4,5}$/.test(reg)))reg='';
  const noCo=!CO||!(CO.name||CO.regno||CO.phones);
  const nn=v=>ns(v).replace(/(공인중개사)?(사무소|중개법인|부동산)$/,'');
  let other;if(reg&&mine)other=reg!==mine;else if(noCo)other=true;else other=!!of.name&&nn(of.name)!==nn(CO.name)&&!(of.ceo&&CO.ceo&&ns(of.ceo)===ns(CO.ceo));
  if(!other||(!reg&&!(of.tel&&of.tel.length)))return CO;
  const aw=String(of.addr||'').split(/[\s,()]+/).filter(w=>/^[가-힣0-9]+(구|동|로|길|읍|면)$/.test(w)).slice(0,4);
  return Object.assign({},EMPTY_COMPANY,{name:String(of.name||''),ceo:String(of.ceo||''),regno:reg,phones:(of.tel||[]).join(','),addr:aw.join(','),agents:'',assistants:'',other:true,noCo,noReg:!reg,license:CO&&CO.license});}
function otherNote(S){const w=$('#pageWarn');w.hidden=false;const info='(대표 '+H(S.ceo||'—')+' · 전화 '+H(S.phones||'—')+(S.regno?' · 등록번호 '+H(S.regno):'')+')';
  w.insertAdjacentHTML('afterbegin',(S.noCo?'<b>매물 화면의 중개사 정보'+(S.name?'('+H(S.name)+')':'')+'로 대조했습니다.</b> '+info+' 광고 글에 이 정보와 다른 번호·이름이 있으면 지적합니다.<br>'
    :'<b>다른 중개사무소 광고입니다'+(S.name?'('+H(S.name)+')':'')+'.</b> 회사 기준값 대신 매물 화면의 중개사 정보'+info+'로 대조했습니다. 광고 글에 이 정보와 다른 번호·이름이 있으면 지적합니다.<br>'));}
function runPageData_S(){return (CUR&&CUR.S)||CO;}
async function runPageData(pg){
  const x=pageExtract(pg);const sel=$('#type').value;const S=refCo(x);
  let r=check(x.text,S,sel==='auto'?x.type:sel);
  if(S.other){const out=r.out.filter(o=>!/^A7b?$/.test(o.id)&&!(S.noReg&&o.id==='A4'));if(S.noReg)r.list=r.list.map(z=>z.g==='사무소'&&z.k==='등록번호'&&z.ok===false?Object.assign({},z,{ok:'ref',v:'화면의 중개사 칸(펼치면 보임) — 자동으로 못 읽음'}):z);r=Object.assign({},r,{out,cnt:{v:out.filter(o=>o.lv==='v').length,w:out.filter(o=>o.lv==='w').length,r:out.filter(o=>o.lv==='r').length},maxV:Math.max(0,...out.filter(o=>o.lv==='v'&&o.fine).map(o=>o.fine)),maxW:Math.max(0,...out.filter(o=>o.lv!=='r'&&o.fine).map(o=>o.fine))});} /* 다른 사무소의 소속공인중개사 명단은 알 수 없음 */
  if(x.site.id==='daangn'&&!x.generic)r=dgPost(r,x);
  if(x.site.id==='serve'&&!x.generic&&typeof svPost==='function')r=svPost(r,x);
  if((x.site.id==='fos'||x.site.id==='mk')&&!x.generic&&typeof cpPost==='function')r=cpPost(r,x);
  if(x.site.id==='naver'&&x.plat==='nv'&&typeof nvPost==='function')r=nvPost(r,x);
  let J=null;const bk=bldKeyGet(CO);if(bk&&x.from!=='sel'){status('건축물대장 조회 중…');J=await bldFor(x,r.P,{regionCd:bldRegionFromUrl(pg.url),force:FORCE_BLD,key:bk});r=bldPost(r,J);}FORCE_BLD=false;
  render(x.no||'',x,r,pg.url);CUR.bld=J;CUR.S=S;drawBld(J);
  if(S.other){otherNote(S);const nc=$('#noco');if(nc)nc.hidden=true;}
  if(!S.other&&x.site.id==='naver'&&x.plat==='nv'&&x.no&&CO&&String(CO.daangn||'').trim())dgStart(x.no,x).catch(()=>{}); /* 네이버 검수도 당근 같은 매물 함께 */
  const e=pg.extra||{};const xn=(e.pop||[]).length+(e.hid||[]).length+(e.tip||[]).length;
  status('검수 완료 · '+stamp(new Date())+' · '+x.site.name+' 화면'+(x.generic&&x.from!=='sel'?(e.opened?' · 상세보기·더보기 '+e.opened+'곳을 열어 읽음':'')+(xn?' · 팝업·접힌 내용 '+xn+'줄 포함':''):''));
}
function nvOldNo(pg){try{const u=new URL(pg.url||'');if(!/^(?:new|m)\.land\.naver\.com$/.test(u.host))return '';}catch(e){return '';}
  const t=String(pg.text||'');if(Array.isArray(pg.lines)||/기본 정보[\s\S]*매물번호/.test(t))return '';
  return (t.match(/매물번호[ \t:：]*(\d{10})(?!\d)/)||[])[1]||'';}
/* 새 네이버 화면(fin.land)도 "이 화면 검수"는 매물번호로 다시 읽어 검수 — 화면 글(innerText)은 게재일·업체가 붙거나 관리비 상세 팝업을 못 읽는 일이 있어,
   일괄·자동 점검과 같은 읽기(nvFetch: 글 조각 줄 + 관리비 상세 팝업)로 통일(2026.12.15 대표 요청 "네이버 검수가 제일 중요"). 고른 글 검수는 그대로 */
function nvScreenNo(pg){try{const u=new URL(pg.url||'');if(u.host!=='fin.land.naver.com')return '';}catch(e){return '';}
  if(pg.sel&&String(pg.sel).trim().length>20)return '';const t=String(pg.text||'');if(!/기본 정보[\s\S]*매물번호/.test(t))return '';
  return (t.match(/매물번호\s*\n?\s*(\d{10})(?!\d)/)||[])[1]||'';}
async function runPage(at){
  if(LICBLOCK){status('사용 코드를 먼저 확인해 주세요.',true);return;}
  if(!EXT.ready){status('이 PC에 검수기 확장 프로그램이 없어 화면을 받아 올 수 없습니다.',true);return;}
  status('보고 있던 화면을 불러오는 중…');
  let pg=null;try{pg=await ext('getPage',{at});}catch(e){}
  if(!pg){status(verLt(EXT.version,NEED_EXT_PAGE)?'확장 프로그램을 '+NEED_EXT_PAGE+' 이상으로 업데이트해야 "이 화면 검수"를 쓸 수 있습니다.':'읽어 온 화면이 없습니다(1시간이 지났거나 다른 화면을 새로 읽음). 매물 화면에서 확장 프로그램 아이콘 → "이 화면 검수"를 다시 눌러 주세요.',true);return;}
  if(pg.error){status(PAGEERR[pg.error]||'이 화면을 읽지 못했습니다.',true);return;}
  /* 예전 네이버부동산(new.land.naver.com) 매물 패널: 표가 두 칸씩 붙고 가격·소재지는 표 밖에 있어 화면 글로는 바르게 못 읽음
     → 패널의 매물번호로 새 네이버 매물 화면(fin.land)을 읽어 검수(2026.12.15 대표 제보 2667820022: 중개사무소 주소를 매물 소재지로 읽고 가격·방수·사용승인일을 "없음"으로 지적) */
  {const sn=nvScreenNo(pg);if(sn&&nvReady())return runNv(sn,'screen',pg);}
  {const no=nvOldNo(pg);if(no){if(nvReady())return runNv(no,'old');status('예전 네이버부동산 화면은 자동으로 바르게 읽을 수 없습니다. 매물번호('+no+')를 검수 칸에 넣어 검수해 주세요.',true);$('#no').value=no;return;}}
  try{await runPageData(pg);}catch(e){status('화면 글을 검수하지 못했습니다. 광고 글을 복사해 "광고 글 붙여넣어 검수"를 쓰세요.',true);}
}
$('#f').addEventListener('submit',e=>{e.preventDefault();runAny($('#no').value);});
$('#again').addEventListener('click',async()=>{if(!CUR)return;const st=CUR.site||{id:'bank'};
  if(st.id==='bank'&&/^\d{6,12}$/.test(CUR.no)){FORCE=true;run(CUR.no);return;}
  if(st.id==='daangn'&&CUR.no&&typeof dgReady==='function'&&dgReady()){status('당근에서 매물 '+CUR.no+'을 다시 불러오는 중…');try{const g=await dgFetch(CUR.no);await runPageData({url:g.url,html:g.html,title:'',text:'',full:''});}catch(e){status('당근 매물을 다시 불러오지 못했습니다. 당근 매물 화면에서 "이 화면 검수"를 다시 누르세요.',true);}return;}
  if(st.id==='serve'&&CUR.no&&!CUR.x.generic){runSv(CUR.no);return;}
  if((st.id==='fos'||st.id==='mk')&&CUR.no&&!CUR.x.generic){runCp(st.id,CUR.no);return;}
  if(st.id==='naver'&&CUR.x.plat==='nv'&&CUR.no){runNv(CUR.no);return;}
  if(st.id==='paste'){runPaste();return;}
  if(/^(zb|db|pp|blog|da)$/.test(st.id)&&CUR.x.reqUrl){runUrl(platOfUrl(CUR.x.reqUrl));return;}
  status('고친 뒤 '+st.name+' 매물 화면에서 다시 "이 화면 검수"를 눌러 주세요(화면을 새로 읽어야 합니다).');});
$('#type').addEventListener('change',()=>{if(CUR){const sel=$('#type').value;let r=check(CUR.x.text,runPageData_S(),sel==='auto'?CUR.x.type:sel);if(CUR.site&&CUR.site.id==='daangn'&&!CUR.x.generic)r=dgPost(r,CUR.x);if(CUR.site&&CUR.site.id==='serve'&&!CUR.x.generic)r=svPost(r,CUR.x);if(CUR.site&&(CUR.site.id==='fos'||CUR.site.id==='mk')&&!CUR.x.generic)r=cpPost(r,CUR.x);if(CUR.site&&CUR.site.id==='naver'&&CUR.x.plat==='nv')r=nvPost(r,CUR.x);if(CUR.x.from==='paste')r=mediaPost(r,CUR.x.media);const bj=CUR.bld,S0=CUR.S;r=bldPost(r,bj);RERENDER=true;try{render(CUR.no,CUR.x,r,CUR.url);}finally{RERENDER=false;}CUR.S=S0;CUR.bld=bj;drawBld(bj);}});
/* 지적 "해당 없음" 빼기·되돌리기 → 결과·지난 결과·점검 기록을 함께 고침 */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.skipBtn,.unskipBtn');if(!b||!CUR)return;const bk=b.dataset.bk||'';if(!bk&&!CUR.no)return;
  const C=CUR;const k=platOf(C.site,C.x);const on=b.classList.contains('skipBtn');if(bk)bldOkSet(bk,b.dataset.sk,on);else skipSet(k,String(C.no),b.dataset.sk,on);
  RERENDER=true;try{render(C.no,C.x,C.r0,C.url);}finally{RERENDER=false;}CUR.bld=C.bld;CUR.S=C.S;if(C.S&&C.S.other)otherNote(C.S);if(C.bld&&bk)drawBld(C.bld);if(!C.no){status(on?'대장 확인으로 기록했습니다. 이 건물의 다른 매물도 같은 값이면 지적하지 않습니다.':'되돌렸습니다.');return;}
  const r=CUR.r,rk={v:0,w:1,r:2};const top=r.out.filter(o=>o.lv!=='r').sort((a,b)=>rk[a.lv]-rk[b.lv]);
  try{lastPut(k,String(C.no),{v:r.cnt.v,w:r.cnt.w,r:r.cnt.r,it:lastItems(r.out),full:true});logPatch(k,String(C.no),{v:r.cnt.v,w:r.cnt.w,r:r.cnt.r,f:r.maxV||0,fw:r.maxW||0,ids:top.map(o=>o.id).join(','),top:top.slice(0,3).map(o=>('['+o.id+'] '+o.t).slice(0,70))});if(typeof REPFILL==='function')REPFILL();}catch(x){}
  status(on?(bk?'대장 확인으로 기록했습니다. 이 건물의 다른 매물도 같은 값이면 지적하지 않습니다. 아래 "뺀 지적"에서 되돌릴 수 있습니다.':'"해당 없음"으로 뺐습니다. 아래 "해당 없음으로 뺀 지적"에서 되돌릴 수 있습니다.'):'되돌렸습니다.');});
$('#print').addEventListener('click',()=>{if(CUR)window.print();});
$('#copy').addEventListener('click',async()=>{if(!CUR)return;const r=CUR.r;
  const head=['[매물광고 검수] '+((CUR.site&&CUR.site.name)||'부동산뱅크')+' '+CUR.no+' '+$('#pTitle').textContent,...(CUR.site&&CUR.site.id!=='bank'&&CUR.url?['화면: '+CUR.url]:[]),'검수: '+stamp(CUR.at)+(ME?' · '+ME:''),'결과: '+(r.cnt.v?'위반 '+r.cnt.v+'건':r.cnt.w?'확인 '+r.cnt.w+'건':'검수 통과')+' (위반 '+r.cnt.v+' / 소지 '+r.cnt.w+' / 권고 '+r.cnt.r+')'+(r.maxV?' · 예상 최대 '+r.maxV+'만원':''),''];
  head.push('※ 자동 검수 참고 결과이며 법적 적합성을 보증하지 않습니다(최종 판단은 등록관청).');
  const body=r.out.map(o=>'('+LVN[o.lv]+') '+o.t+(o.d?' — "'+o.d.slice(0,60)+'"':'')+'\n  → '+(o.fix||'')+(o.ex&&/\n/.test(o.ex)?'\n'+o.ex.split('\n').map(l=>'    '+l).join('\n'):'')+(o.kl?'\n  K-apt 바로가기: '+o.kl:'')+'\n  근거: '+(o.b||'')+(typeof kbFor==='function'&&kbFor(o.id).length?' / 참고: '+kbFor(o.id).slice(0,3).map(e=>e.t).join(', '):''));
  if(DG&&DG.no===CUR.no&&!DG.sure)body.push('','[당근부동산 '+DG.id+'] 같은 매물인지 확인 필요 — 확인 전이라 결과에 넣지 않음');
  if(DG&&DG.no===CUR.no&&DG.sure){const d=DG.r;body.push('','[당근부동산 '+DG.id+'] 위반 '+d.cnt.v+' / 중요 '+d.cnt.i+' / 소지 '+d.cnt.w+' / 권고 '+d.cnt.r);
    for(const o of d.out)body.push('('+LVN[o.lv]+') '+o.t+(o.d?' — "'+o.d.slice(0,60)+'"':'')+'\n  → '+(o.fix||'')+'\n  근거: '+(o.b||''));}
  try{await navigator.clipboard.writeText(head.concat(body).join('\n'));$('#copy').textContent='복사됨';setTimeout(()=>$('#copy').textContent='결과 복사',1500);}catch(e){$('#copy').textContent='복사 안 됨';}});
$('#cmpGo').addEventListener('click',()=>{if(!CUR)return;const t=$('#other').value;if(!t.trim()){$('#cmpSum').textContent='비교할 광고를 붙여넣어 주세요.';return;}
  const rs=compare([{text:CUR.x.text},{text:t}],CO);const pa=parse(CUR.x.text),pb=parse(t);const bv=[],bi=[];
  $('#cmpOut').innerHTML=rs.map(z=>{const j=crossJudge(z,pa,pb);if(j)(j.lv==='v'?bv:bi).push(z.k);return '<tr class="'+(j?'diff '+j.lv:'')+'"><td>'+H(z.k)+'</td><td>'+H(z.vals[0]==null?'-':z.vals[0])+'</td><td>'+H(z.vals[1]==null?'-':z.vals[1])+'</td><td>'+(j?'<span class="chip '+j.lv+'" title="'+H(j.b)+'">'+LVN[j.lv]+'</span>':(z.vals[0]!=null&&z.vals[1]!=null?'<span class="ok">'+(z.diff?'표기만 다름':'같음')+'</span>':'-'))+'</td></tr>';}).join('');
  $('#cmpSum').textContent=bv.length||bi.length?[bv.length?'위반: '+bv.join(', ')+' (같은 매물이라 한쪽은 사실과 다른 광고 — 300만원 대상)':'',bi.length?'중요: '+bi.join(', ')+' (위반 기준엔 못 미치지만 서로 다름)':''].filter(Boolean).join(' · ')+' — 실제와 맞는 쪽으로 똑같이 고치세요.':'비교한 항목이 모두 같습니다.';});
$('#cmpCheck').addEventListener('click',()=>{const t=$('#other').value;if(!t.trim())return;const r=check(t,CO,'auto');$('#otherRes').innerHTML='<h3 style="font-size:20px;margin:18px 0 0">붙여넣은 광고 검수: 위반 '+r.cnt.v+' · 소지 '+r.cnt.w+' · 권고 '+r.cnt.r+'</h3>'+findingsHTML(r);});

function drawHist(){loadHistory().then(h=>{
  $('#histN').textContent=h.length?h.length+'건':'없음';
  $('#histAll').hidden=!h.length;
  $('#hist').innerHTML=h.length?h.map(x=>'<tr><td><a href="#" data-run="'+H(x.no)+'" data-k="'+H(x.k||'')+'">'+H(x.no)+'</a></td><td>'+H(x.title||'')+'</td><td><span class="chip '+(x.v?'v':x.w?'w':'r')+'">'+(x.v?'위반 '+x.v:x.w?'확인 '+x.w:'통과')+'</span></td><td class="sm">'+H(x.at||'')+(x.by?' · '+H(x.by):'')+'</td><td><button type="button" class="x" data-del="'+H(x.no)+'" aria-label="'+H(x.no)+' 기록 삭제">삭제</button></td></tr>').join(''):'<tr><td colspan="5" class="mut">검수 기록이 없습니다.</td></tr>';
  document.querySelectorAll('#hist [data-run]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();const k=a.dataset.k;const KM={nv:'naver',sv:'sv',fos:'fos',mk:'mk',dg:'dg',bank:'bank'};if(KM[k])runKind({k:KM[k],no:a.dataset.run});else runAny(a.dataset.run);window.scrollTo({top:0});}));
  document.querySelectorAll('#hist [data-del]').forEach(b=>b.addEventListener('click',()=>{deleteHistory(b.dataset.del).then(drawHist);}));
});}
armButton($('#histAll'),'기록 전체 삭제','한 번 더 누르면 전부 삭제',()=>clearHistory().then(drawHist));
/* 붙여넣은 광고 글 — 매물번호 검수와 같은 결과 화면(도장·점검표·건축물대장 대조·점검 기록) */
async function runText(t,media,o){o=o||{};
  const site=o.site||{id:'paste',name:'붙여넣은 광고'};
  const x=Object.assign(genericExtract(t,{url:o.url||'',title:o.title||''},site),{from:'paste',media,reqUrl:o.url||''});if(o.no)x.no=o.no;
  x.title=(o.title||'').slice(0,60)||(x.fields['소재지']||'').slice(0,40)||site.name;
  const sel=$('#type').value;let r=mediaPost(check(x.text,CO,sel==='auto'?x.type:sel),media);
  let J=null;const bk=bldKeyGet(CO);if(bk&&!r.nonListing&&x.fields['소재지']){status('건축물대장 조회 중…');J=await bldFor(x,r.P,{force:FORCE_BLD,key:bk});r=bldPost(r,J);}FORCE_BLD=false;
  render(x.no||'',x,r,o.url||'');CUR.bld=J;if(!r.nonListing)drawBld(J);else{const b=$('#bld');if(b)b.hidden=true;}
  status('검수 완료 · '+stamp(new Date())+' · '+(site.id==='paste'?'붙여넣은 광고('+(media==='off'?'인터넷 아닌 광고':'인터넷 광고')+')':site.name+' 글'));
}
/* 붙여넣은 광고 글 — 매물번호 검수와 같은 결과 화면(도장·점검표·건축물대장 대조·점검 기록) */
async function runPaste(){
  const t=$('#paste').value;if(!t.trim()){$('#pasteOut').innerHTML='<p>광고 글을 붙여넣어 주세요.</p>';return;}
  if(LICBLOCK){status('사용 코드를 먼저 확인해 주세요.',true);return;}
  await runText(t,($('#media')&&$('#media').value)||'net');
  $('#pasteOut').innerHTML='<p class="sm" style="margin:10px 0 0">결과를 맨 위에 띄웠습니다. 글을 고친 뒤 다시 <b>검수</b>를 누르거나 결과 칸의 "고친 뒤 다시 검수"를 누르세요.</p>';
  window.scrollTo({top:0,behavior:'smooth'});
}
/* 직방·다방·피터팬 매물 링크, 네이버 블로그 글 주소 — 확장 프로그램(2.5.0~)이 창으로 열어 읽음 */
const RDERR={OLDEXT:'직방·다방·피터팬·블로그 주소로 검수하려면 확장 프로그램을 '+NEED_EXT_READ+' 이상으로 업데이트해야 합니다(크롬 웹 스토어판은 자동 업데이트).',BUSY:'다른 화면을 읽는 중입니다. 잠시 뒤 다시 누르세요.',EMPTY:'화면에서 글을 읽지 못했습니다. 주소를 확인하세요. 화면을 직접 열고 검수기 아이콘 → "이 화면 검수"를 눌러도 됩니다.',CLOSED:'읽던 창이 닫혀 멈췄습니다. 다시 누르세요.',BADURL:'읽을 수 없는 주소입니다.',TIMEOUT:'화면이 늦게 열립니다. 잠시 뒤 다시 누르세요.'};
async function runUrl(k){
  if(!k)return;if(LICBLOCK){status('사용 코드를 먼저 확인해 주세요.',true);return;}
  const nm=(PLATS[k.k]||{}).name||'화면';
  if(!EXT.ready){status('이 PC에 검수기 확장 프로그램이 없어 '+nm+' 화면을 읽을 수 없습니다. 글을 복사해 "광고 글 붙여넣어 검수"를 쓰세요.',true);return;}
  if(!readReady()){status(RDERR.OLDEXT,true);return;}
  if(k.k==='da'&&!daReady()){status('산업부동산 화면을 읽으려면 확장 프로그램 '+NEED_EXT_DA+' 이상이 필요합니다(지금 '+(EXT.version||'?')+'). 크롬이 곧 저절로 업데이트합니다. 그 전에는 산업부동산 매물 화면에서 "이 화면 검수"를 누르세요.',true);return;}
  $('#no').value=k.url;history.replaceState(null,'','?url='+encodeURIComponent(k.url));
  $('#go').disabled=true;status(nm+' 화면을 읽는 중… "검수 중" 창이 뒤에서 잠깐 열렸다 닫힙니다(최대 40초).');
  try{const g=await readUrlExt(k.url);
    if(k.k==='blog')await runText(String(g.text||g.full||''),'net',{site:{id:'blog',name:'네이버 블로그'},url:k.url,no:k.no,title:String(g.title||'').replace(/\s*[:|]\s*네이버\s*블로그.*$/,'')});
    else{await runPageData({url:g.url||k.url,text:g.text,full:g.full,title:g.title,extra:g.extra,lines:null});if(CUR&&CUR.x)CUR.x.reqUrl=k.url;}}
  catch(e){const m=e&&e.message;
    if(m==='NOPERM'){const s=$('#status');s.classList.add('err');s.innerHTML=H(nm)+' 화면을 읽도록 아직 허용하지 않았습니다. <button type="button" id="permGo" class="sm" style="white-space:nowrap;margin-left:6px">읽기 허용하러 가기</button> <span class="sm mut">(설정의 "다른 플랫폼·블로그 읽기 허용"에서 한 번만 누르면 됩니다. 허용한 뒤 다시 검수를 누르세요)</span>';$('#permGo').addEventListener('click',()=>openOptionsAt('read'));}
    else status(nm+': '+(RDERR[m]||'화면을 읽지 못했습니다.'),true);}
  finally{$('#go').disabled=false;}
}
$('#pasteGo').addEventListener('click',()=>{runPaste().catch(()=>status('붙여넣은 글을 검수하지 못했습니다.',true));});
$('#noco-opt').addEventListener('click',e=>{e.preventDefault();openOptions();});
$('#optBtn').addEventListener('click',e=>{e.preventDefault();if(EXT.ready)openOptions();else status('설정은 확장 프로그램에서 합니다. 먼저 확장 프로그램을 설치하세요.',true);});
/* 검수 오류 신고(2.6.133): 결과 화면에서 한 줄 적고 [보내기] → 검수기 만든 곳(디테일랩) 구글 시트 "검수 오류 신고" 탭 + 메일 알림. 안 되면 [복사만]으로 카톡 */
/* 검수 오류 신고에는 다른 사무소 매물의 실제 주소가 드러나지 않게 지번·도로명 건물번호·호수 숫자를 0으로 가림(2.6.145) — 검수 자체는 원래 주소로 함 */
function bugMask(s){const z=m=>m.replace(/\d/g,'0');return String(s||'')
  .replace(/([가-힣]\d*(?:동|리|가))(\s*)(산\s*)?(\d{1,5}(?:-\d{1,5})?)(?!\d|-\d|[.,]\d|\s*(?:층|호|동(?![가-힣])|㎡|m|평|만|억|천|년|월|일|개|대|세대|분|km|번\s*출구|단지|차|명|원|%))/g,(m,a,b,c,d)=>a+b+(c||'')+z(d))
  .replace(/([가-힣\d]*[가-힣](?:로|길))(\s*)(\d{1,5}(?:-\d{1,5})?)(?!\d|-\d|[.,]\d|\s*(?:층|㎡|m|평|만|억|천|년|월|일|개|대|분|km|명|원|%|번길|가길|길))/g,(m,a,b,d)=>a+b+z(d))
  .replace(/(?<![\d-])\d{1,5}-\d{1,5}(?![\d-])(?!\s*(?:층|호|평|㎡|m|년|월|일|분|세|명|개|대|%))/g,z) /* "539-1, 539-2"처럼 동 이름 없이 이어 쓴 지번 */
  .replace(/(\d{2,5})(\s*호)(?![가-힣])/g,(m,d,h)=>z(d)+h);}
function bugData(){const r=CUR&&CUR.r;const site=(CUR&&CUR.site&&CUR.site.name)||'부동산뱅크';const note=String(($('#bugNote')||{}).value||'').trim();
  return {note,site,no:CUR?String(CUR.no||''):'',title:bugMask(String(($('#pTitle')||{}).textContent||'').trim()),verdict:String(($('#vTitle')||{}).textContent||'').trim(),
    res:r?r.out.map(o=>o.id+'('+o.lv+')').join(', '):'',type:r?(TYPEN[r.type]||'')+(r.P.whole?' 건물 전체':'')+' '+(r.P.deal||''):'',office:(CO&&CO.name)||'',text:bugMask(String((CUR&&CUR.x&&CUR.x.text)||'').slice(0,5000)),batch:BUGQ?String(BUGQ).slice(0,300):''};}
function bugLines(d){return ['[검수기 오류 신고]','검수기 '+APP_VERSION+' / 기준 '+RULES_DATE+' / 확장 '+(EXT.version||'없음'),'사무소: '+(d.office||'-'),'매물: '+d.site+' '+(d.no||'-')+' '+d.title,'판별: '+(d.type||'-'),'결과: '+(d.res||'-'),...(d.batch?['일괄 점검 결과: '+d.batch]:[]),'','무엇이 이상한가요? → '+(d.note||'(여기에 적어 주세요)'),'','[읽어 온 광고 원문 — 오검수 원인 확인용]',d.text].join('\n');}
const bugMsg=(t,err)=>{const m=$('#bugMsg');if(m){m.textContent=t||'';m.style.color=err?'var(--red)':'';}};
$('#bug').addEventListener('click',()=>{const b=$('#bugBox');if(!b)return;b.hidden=!b.hidden;bugMsg('');if(!b.hidden)setTimeout(()=>{const n=$('#bugNote');if(n)n.focus();},0);});
$('#bugX').addEventListener('click',()=>{$('#bugBox').hidden=true;});
$('#bugCopy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(bugLines(bugData()));bugMsg('복사했습니다 — 카톡 등으로 대표님께 보내 주세요.');}catch(e){bugMsg('복사가 안 됐습니다.',true);}});
$('#bugSend').addEventListener('click',async()=>{const d=bugData();if(!CUR||!CUR.r){bugMsg('먼저 검수하세요.',true);return;}
  if(typeof OFFICE_URL==='undefined'||!OFFICE_URL){bugMsg('보내는 곳이 설정돼 있지 않습니다 — [복사만]을 눌러 카톡으로 보내 주세요.',true);return;}
  const btn=$('#bugSend');btn.disabled=true;bugMsg('보내는 중…');
  try{const ctl=typeof AbortController!=='undefined'?new AbortController():null;const tm=setTimeout(()=>{if(ctl)ctl.abort();},20000);
    const r=await fetch(OFFICE_URL,{method:'POST',body:JSON.stringify(Object.assign({op:'report',v:APP_VERSION,ext:EXT.version||''},d,d.batch?{res:(d.res||'')+' / 일괄 점검: '+d.batch}:{})),signal:ctl?ctl.signal:undefined});clearTimeout(tm);const j=await r.json();
    if(j&&j.ok){bugMsg('보냈습니다. 고쳐지면 검수 화면을 새로 고침(F5)한 뒤 다시 검수해 보세요.');$('#bugNote').value='';}
    else bugMsg(j&&j.err==='LIMIT'?'오늘은 신고가 너무 많아 받지 못했습니다 — [복사만]으로 보내 주세요.':'보내지 못했습니다 — [복사만]을 눌러 카톡으로 보내 주세요.',true);}
  catch(e){bugMsg('보내지 못했습니다 — [복사만]을 눌러 카톡으로 보내 주세요.',true);}finally{btn.disabled=false;}});
/* ── 당근부동산 같은 매물 ── */
let DG=null,DGRUN=0;
const dgMsg=(h,err)=>{const m=$('#dgMsg');m.innerHTML=h||'';m.style.color=err?'var(--red)':'';};
const DGERR={DGLOGIN:'당근 중개사 계정으로 로그인된 크롬에서 다시 해 주세요(당근 중개소 홈의 매물 목록을 읽습니다).',NODG:'설정에서 당근부동산 중개소 번호를 넣어 주세요.',TIMEOUT:'당근 화면에서 매물 목록을 읽지 못했습니다(시간 초과). "당근 목록 다시 불러오기"를 눌러 주세요.',CLOSED:'당근 화면이 닫혀 목록을 읽지 못했습니다. "당근 목록 다시 불러오기"를 눌러 주세요.',NOCARDS:'당근 중개소 화면에 매물이 보이지 않습니다. 중개소 번호를 확인하세요.',NOTFOUND:'당근에 없는 매물번호입니다(삭제·거래완료·번호 오류).',NET:'당근부동산에 연결하지 못했습니다.',BADNO:'당근 매물번호를 숫자로 넣어 주세요.',OLDEXT:'당근 검수는 확장 프로그램 2.2부터 됩니다. <a href="install.html">설치 안내</a>에서 다시 받아 설치해 주세요.'};
/* 당근 같은 매물 — 확실(sure)할 때만 수정 바로가기. 비슷하기만 하면 사장님이 "같은 매물 맞음"을 눌러야 연결 */
/* 당근과 견주는 쪽 이름: 부동산뱅크 검수면 뱅크, 네이버 검수면 네이버 */
const SRCN=full=>CUR&&CUR.site&&CUR.site.id==='naver'?(full?'네이버부동산':'네이버'):(full?'부동산뱅크':'뱅크');
const dgPairs=()=>LS.get('dgPair',{})||{},dgNots=()=>LS.get('dgNot',{})||{};
function dgSetPair(no,id){const p=dgPairs();if(id)p[no]=String(id);else delete p[no];LS.set('dgPair',p);}
function dgAddNot(no,id){const n=dgNots();n[no]=[...new Set([...(n[no]||[]),String(id)])].slice(-20);LS.set('dgNot',n);const p=dgPairs();if(p[no]===String(id))dgSetPair(no,null);}
function dgRender(no,x,res,note){
  if(!CUR||CUR.no!==no)return;
  const dx=res.dx,id=res.id,m=res.m||{},sure=res.level==='sure';
  const {r,cm}=dgReview(x,dx,CO);
  const xv=cm.diff.filter(d=>d.j.lv==='v').length,xi=cm.diff.length-xv;
  DG={no,id,dx,r,url:res.g&&res.g.url,sure};
  if(sure){const e=$('#dgEdit');e.href=dgEditUrl(id);e.dataset.win='dg_edit_'+id;e.textContent='당근에서 이 매물 수정 ↗';armEditLink(e);dgBtn('edit');}
  else dgBtn('check');
  $('#dgRes').hidden=false;
  /* 확인 전에는 두 광고 비교(DG2·DG3)는 세지 않고, 이 당근 매물 자체의 지적만 셈 */
  const ownOut=r.out.filter(o=>!/^DG[23]$/.test(o.id));const oc={v:ownOut.filter(o=>o.lv==='v').length,w:ownOut.filter(o=>o.lv==='w').length,r:ownOut.filter(o=>o.lv==='r').length};
  const cc=sure?r.cnt:Object.assign({i:0},oc);
  const tot=(cc.v?'<span class="chip v">위반 '+cc.v+'</span>':'')+(cc.i?'<span class="chip i">중요 '+cc.i+'</span>':'');
  const tw=cc.w?'<span class="chip w">확인 '+cc.w+'</span>':'';const tr=cc.r?'<span class="chip r">권고 '+cc.r+'</span>':'';
  const idb=(t,v)=>v?'<b style="background:var(--pan);border-radius:6px;padding:2px 8px;white-space:nowrap">'+H(t)+' '+H(v)+'</b> ':'';
  $('#dgHead').innerHTML='<b>당근 '+H(id)+'</b> '+(sure?idb('',m.ident):idb(SRCN(1),m.bident)+idb('당근',m.ident))+H((dx.title||'').replace(/\s*\|.*$/,''))+' '+(tot+tw+tr||'<span class="chip r">통과</span>')+(sure?'':' <span class="chip w">'+SRCN()+'와 같은 매물인지 확인 필요</span>')+
    ' <a href="'+H(DG_BASE+'articles/'+id)+'" target="_blank" rel="noopener">당근에서 보기 ↗</a> <a href="'+H(dgEditUrl(id))+'" target="_blank" rel="noopener">'+(sure?'당근에서 수정 ↗':'이 당근 매물('+H(m.ident||id)+') 수정 ↗')+'</a>';
  const bAddr=dgAddrTxt(x,(LS.get('bankDetail',{})||{})[no]||''),dAddr=res.dgAddr?dgItemAddr(res.dgAddr):(((dx.fields||{})['지번']||'')+((dx.fields||{})['층']?' · '+String((dx.fields||{})['층']).split('/')[0].trim():'')).trim();
  const addrRow='<tr><td>주소</td><td>'+H(bAddr||'-')+'</td><td>'+H(dAddr||'-')+'</td><td><span class="mut sm">'+(sure&&res.byAddr?'주소로 확인':'참고')+'</span></td></tr>';
  $('#dgCmp').innerHTML=cm.keep.length?(sure?'':'<p class="sm" style="margin:10px 0 0"><b>같은 매물이라면</b> 아래처럼 다릅니다(확인 전이라 위반으로 세지 않음).</p>')+'<div class="scroll" style="margin-top:10px"><table class="cmp"><thead><tr><th>항목</th><th>'+SRCN(1)+'</th><th>당근</th><th>판정</th></tr></thead><tbody>'+addrRow+cm.keep.map(rw=>'<tr'+(rw.j?' class="diff '+rw.j.lv+'"':'')+'><td>'+H(rw.k)+'</td><td>'+H(rw.vals[0]??'-')+'</td><td>'+H(rw.vals[1]??'-')+'</td><td>'+(rw.j?'<span class="chip '+rw.j.lv+'">'+LVN[rw.j.lv]+'</span>':(rw.vals[0]!=null&&rw.vals[1]!=null?'<span class="mut sm">'+(rw.diff?'표기만 다름':'같음')+'</span>':''))+'</td></tr>').join('')+'</tbody></table></div>':'';
  $('#dgSum').textContent='당근 광고 지적 사항 '+r.out.length+'건';$('#dgFind').innerHTML=findingsHTML(r);$('#dgDet').open=!!(cc.v||cc.i||cc.w);
  if(sure){
    dgMsg((res.confirmed?'사장님이 같은 매물로 확인해 둔 당근 매물입니다.'+(m.level==='no'?' <b style="color:var(--red)">다만 '+H((m.why||[]).join(', '))+' — 같은 매물이 맞다면 한쪽 광고가 틀린 것입니다.</b>':''):(note||(res.byAddr?'당근 중개소 목록에서 주소('+H(res.byAddr)+')가 같은 매물을 찾아 함께 검수했습니다.':'면적·건물·동·층·가격이 모두 같은 당근 매물을 찾아 함께 검수했습니다.')))+
      (cm.diff.length?' <b style="color:var(--'+(xv?'red':'amb')+')">두 광고가 서로 다릅니다 — '+[xv?'위반 '+xv+'건':'',xi?'중요 '+xi+'건':''].filter(Boolean).join(' · ')+'</b>':' 두 광고의 주요 내용이 같습니다.')+
      (res.confirmed?' <button type="button" class="x" id="dgUnpair">확인 취소</button>':''));
    const u=$('#dgUnpair');if(u)u.addEventListener('click',()=>{dgSetPair(no,null);dgStart(no,x).catch(()=>{});});
  }else{
    const others=(res.cands||[]).filter(c=>c.id!==id).slice(0,3);
    dgMsg('<b style="color:var(--amb)">'+SRCN(1)+' 매물과 같은 매물인지 확실하지 않습니다.</b> '+H((m.miss||m.why||[]).join(', '))+'.<br>'+
      '"당근에서 보기"로 주소·동·층·호수를 확인한 뒤, 같은 매물이 맞으면 <b>같은 매물 맞음</b>을, 아니면 <b>다른 매물</b>을 누르세요. '+
      (oc.v||oc.w?'<br><b>이 당근 매물 자체의 지적(아래 '+(oc.v?'위반 '+oc.v:'')+(oc.v&&oc.w?' · ':'')+(oc.w?'확인 '+oc.w:'')+'건)은 같은 매물 여부와 관계없이 고쳐야 합니다.</b> 고칠 때 '+SRCN(1)+' 매물의 값(가격·층 등)으로 바꾸지 마세요. ':'')+
      '<span class="row" style="display:inline-flex;gap:8px;margin-top:6px"><button type="button" id="dgYes" class="pri">같은 매물 맞음</button><button type="button" id="dgNoBtn">다른 매물</button></span>'+
      (others.length?'<br><span class="sm">다른 후보: '+others.map(c=>'<a href="'+H(DG_BASE+'articles/'+c.id)+'" target="_blank" rel="noopener">'+H(c.id)+(c.m&&c.m.ident?' ('+H(c.m.ident)+')':'')+'</a>').join(' · ')+' — 맞는 번호를 위 칸에 넣어 검수할 수도 있습니다.</span>':''));
    $('#dgYes').addEventListener('click',()=>{dgSetPair(no,id);dgRender(no,x,Object.assign({},res,{level:'sure',confirmed:true}));});
    $('#dgNoBtn').addEventListener('click',()=>{dgAddNot(no,id);dgStart(no,x).catch(()=>{});});
  }
}
/* 부동산뱅크 수정 버튼 옆 당근 버튼: 찾는 중 → 수정 / 확인 필요 / 다시 찾기 / 매물 없음 */
function dgBtn(st){for(const [id,k] of [['#dgEdit','edit'],['#dgChk','check'],['#dgRe','retry'],['#dgBusy','busy'],['#dgNone','none']])$(id).hidden=st!==k;}
async function dgStart(no,x,opt){
  const box=$('#dg');const run=++DGRUN;DG=null;$('#dgRes').hidden=true;dgBtn('hide');
  if(!EXT.ready){box.hidden=true;return;}
  box.hidden=false;
  if(!dgReady()){dgMsg(DGERR.OLDEXT);return;}
  if(!(CO&&String(CO.daangn||'').trim())){dgMsg('설정에서 <b>당근부동산 중개소 번호</b>를 넣으면 같은 매물을 찾아 함께 검수합니다. 대표에게 받은 새 설정 코드를 넣어도 됩니다.');return;}
  dgMsg('당근부동산에서 같은 매물을 찾는 중…'+(opt&&opt.force?' "검수 중" 창이 뒤에서 잠깐 열렸다 닫힙니다.':' (오랜만이면 당근 중개소 화면이 잠깐 열렸다 닫힙니다)'));
  dgBtn('busy');
  let idx;try{idx=await dgIndex(opt&&opt.force);}catch(e){if(run===DGRUN){dgMsg(DGERR[e&&e.message]||'당근 목록을 불러오지 못했습니다.',true);dgBtn(e&&e.message==='NODG'?'hide':'retry');}return;}
  if(run!==DGRUN||!CUR||CUR.no!==no)return;
  const items=idx.items||[];const age=Math.round((Date.now()-idx.at)/60000);
  const ageTxt=' (당근 목록 '+(age<1?'방금':age<60?age+'분 전':Math.round(age/60)+'시간 전')+' 기준 '+items.length+'건'+(idx.part?' — '+dgPartTxt(idx.part):'')+')';
  const res=await dgFindMatch(x,items,dgFetch,{pair:dgPairs()[no],not:dgNots()[no]||[],detail:(LS.get('bankDetail',{})||{})[no]||'',cancelled:()=>run!==DGRUN,pause:()=>new Promise(r=>setTimeout(r,400))});
  if(!res||run!==DGRUN)return;
  if(res.id){const it=items.find(i=>String(i.id)===String(res.id));res.dgAddr=it&&it.addr||'';}
  if(res.level!=='none'){dgRender(no,x,res);return;}
  dgBtn(!idx.part&&!dgFew(idx)&&((opt&&opt.force)||Date.now()-idx.at<120000)?'none':'retry');
  const nr=(res.near||[]).slice(0,3);
  if(res.byAddr&&!(opt&&opt.force)&&Date.now()-idx.at>10*60*1000){dgStart(no,x,{force:true}).catch(()=>{});return;} /* 목록이 오래됐으면 한 번 새로 읽고 다시 찾음 */
  if(res.byAddr){dgMsg('당근 중개소 목록에 같은 주소(지번·호수)의 매물이 없습니다'+ageTxt+'. 당근에 올리지 않은 매물이면 그대로 두세요. '+(dgFew(idx)?DGFEW:'최근에 올렸으면 "당근 목록 다시 불러오기"를 눌러 주세요.'));return;}
  dgMsg('당근부동산에서 같은 매물을 찾지 못했습니다'+ageTxt+'. 당근에 올리지 않았거나, 최근에 올렸으면 "당근 목록 다시 불러오기"를, 번호를 알면 위 칸에 넣어 주세요.'+(nr.length?'<br><span class="sm">같은 건물의 <b>다른 호실</b> 당근 매물: '+nr.map(c=>'<a href="'+H(DG_BASE+'articles/'+c.id)+'" target="_blank" rel="noopener">'+H(c.id)+(c.ident?' ('+H(c.ident)+')':'')+'</a>').join(' · ')+' — 이 매물과는 다른 매물이라 연결하지 않았습니다. 그 매물 자체는 일괄 점검의 "당근 매물" 표에서 따로 검수됩니다.</span>':''));
}
$('#dgRefresh').addEventListener('click',()=>{if(CUR)dgStart(CUR.no,CUR.x,{force:true}).catch(()=>{});});
$('#dgRe').addEventListener('click',()=>{if(CUR)dgStart(CUR.no,CUR.x,{force:true}).catch(()=>{});});
$('#dgChk').addEventListener('click',()=>{$('#dg').scrollIntoView({behavior:'smooth',block:'start'});});
/* 번호를 직접 넣어도 같은 매물인지 따져 봄 — 확실하지 않으면 "같은 매물 맞음"을 눌러야 수정 바로가기 */
$('#dgGo').addEventListener('click',async()=>{if(!CUR)return;const id=dgArticleId($('#dgNo').value);if(!id){dgMsg(DGERR.BADNO,true);return;}
  DGRUN++;$('#dgRes').hidden=true;dgMsg('당근 매물 '+id+'을 불러오는 중…');
  try{const g=await dgFetch(id);const dx=daangnExtract(g.html);if(!dx.ok){dgMsg('당근 매물 화면을 읽지 못했습니다.',true);return;}
    const m=dgMatch(CUR.x,dx);const res={id:String(dx.no||id),g,dx,m,level:m.level==='sure'?'sure':'maybe'};
    if(m.level==='no')m.miss=['입력한 매물은 '+(m.why||[]).join(', ')+' — 다른 매물로 보입니다'];
    if(dgPairs()[CUR.no]===res.id){res.level='sure';res.confirmed=true;}
    dgRender(CUR.no,CUR.x,res,'입력한 번호의 당근 매물이 면적·건물·동·층·가격 모두 같아 함께 검수했습니다.');}
  catch(e){dgMsg(DGERR[e&&e.message]||'당근 매물을 불러오지 못했습니다.',true);}});
$('#dgNo').addEventListener('keydown',e=>{if(e.key==='Enter')$('#dgGo').click();});

(async()=>{
  if(await checkUpdate())return;
  const hasExt=await waitExt(1500);
  const cfg=await loadConfig();CO=cfg.company;ME=cfg.me||'';
  LICBLOCK=await licGate(CO,()=>{LICBLOCK=false;$('#go').disabled=!hasExt;$('#pasteGo').disabled=false;});
  if(LICBLOCK){$('#go').disabled=true;$('#pasteGo').disabled=true;}
  /* 일괄 점검은 일괄 점검이 켜진 사용 코드에서만 보임 */
  licCheck(CO).then(r=>{licFlag(r);licSync(CO,r);const b=document.getElementById('startBatch');if(b)b.hidden=!(r&&r.ok&&r.batch);}).catch(()=>{});
  $('#appVer').textContent='검수기 '+APP_VERSION+' · 기준 '+RULES_DATE+(hasExt?' · 확장 프로그램 '+(EXT.version||'연결됨'):' · 확장 프로그램 없음');
  if(!hasExt){$('#noext').hidden=false;$('#go').disabled=true;}
  /* 사용 설명서·안내 글의 바로가기(2.6.168): ?go=set 설정 열기, ?go=read 설정의 읽기 허용 칸, ?go=paste 광고 글 붙여넣기 칸. 새로고침하면 또 열리지 않게 주소에서 지움 */
  {const g=new URLSearchParams(location.search).get('go');if(g){try{history.replaceState(null,'',location.pathname);}catch(e){}
    if(g==='paste'){const b=$('#pasteBox');b.open=true;setTimeout(()=>{b.scrollIntoView({block:'start'});$('#paste').focus({preventScroll:true});},300);}
    else if(hasExt&&(g==='set'||g==='read')){if(g==='read'&&typeof openOptionsAt==='function')openOptionsAt('read');else openOptions();status('설정을 새 탭으로 열었습니다.');}}}
  if(hasExt&&verLt(EXT.version,LATEST_EXT)){$('#latestExt').textContent=LATEST_EXT;$('#oldext').hidden=false;}
  /* 회사 기준값(모든 PC 공통): 확장 2.5.3부터는 검수기 설정 한 곳에서 저장 → 사무소 설정 링크 숨김. 그 전 버전만 사이트의 사무소 설정 화면 */
  if(typeof officeOn==='function'&&officeOn()){const old=!(hasExt&&!verLt(EXT.version,'2.5.3'));$('#officeLink').hidden=!old;
    $('#noco').innerHTML='<b>회사 기준값이 비어 있습니다.</b> 우리 사무소 광고를 등록 정보(명칭·등록번호·신고 전화번호·소속공인중개사)와 대조하려면 대표가 '+(old?'<a href="office.html">사무소 설정</a>':'<a href="#" class="noco-opt2">설정</a>의 회사 기준값')+'에 한 번 저장해 주세요. 저장하면 이 사무소의 모든 PC에 저절로 채워집니다(사용 코드가 들어 있는 PC). 다른 사무소 광고는 매물 화면의 중개사 정보로 대조하므로 상관없습니다.';
    document.querySelectorAll('.noco-opt2').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();openOptions();}));}
  if(hasExt&&!(CO&&String(CO.name||'').trim()))$('#noco').hidden=false;
  /* 확장 프로그램 2개(스토어판 + 압축 풀어 올린 것 등) → 설정·화면 읽기가 엇갈림 */
  if(hasExt)extCount().then(vs=>{if(vs.length<2)return;const el=$('#dupext');if(!el)return;el.hidden=false;el.innerHTML='<b>이 크롬에 검수기 확장 프로그램이 '+vs.length+'개 설치되어 있습니다('+H(vs.join(', '))+').</b> 둘이 서로 대답해서 회사 기준값이 비어 보이거나 "이 화면 검수"가 "읽어 온 화면이 없습니다"로 끝날 수 있습니다. 크롬 주소창에 <code>chrome://extensions</code>를 넣고, 크롬 웹 스토어판(ID jbiipdihilieaelakcihjjgohaincbko)만 남기고 나머지 "부동산 매물광고 검수기"는 <b>삭제</b>하세요.';}).catch(()=>{});
  drawHist();
  if(typeof reportUI==='function')REPFILL=reportUI(()=>String((CO&&CO.name)||''));
  const bankUser=cpsLegacyBank()||/부동산뱅크/.test(String(CO.cps||''));
  if(!hasExt||verLt(EXT.version,NEED_EXT_PAGE)){const t=$('#pageTip');if(t)t.hidden=true;if(!bankUser)$('#empty').insertAdjacentHTML('beforeend','<p class="sm" style="margin:8px 0 0;color:var(--red)">이 PC의 확장 프로그램을 '+NEED_EXT_PAGE+' 이상으로 업데이트해야 "이 화면 검수"가 보입니다(크롬 웹 스토어판은 자동 업데이트).</p>');}
  const sp=new URLSearchParams(location.search);const uq=sp.get('url');if(uq&&!LICBLOCK){runAny(uq);return;}const q=sp.get('no'),pq=sp.get('page'),dq=sp.get('dg'),sq=sp.get('sv'),fq=sp.get('fos'),mq=sp.get('mk'),nq=sp.get('nv'),daq=sp.get('da');if(daq&&/^\d{5,10}$/.test(daq)&&!LICBLOCK){runKind({k:'da',no:daq});return;}
  if(pq&&!LICBLOCK)runPage(pq);else if(dq&&/^\d{4,10}$/.test(dq)&&!LICBLOCK)runDg(dq);else if(sq&&/^\d{6,12}$/.test(sq)&&!LICBLOCK)runSv(sq);else if(fq&&/^\d{5,10}$/.test(fq)&&!LICBLOCK)runCp('fos',fq);else if(mq&&/^\d{6,12}$/.test(mq)&&!LICBLOCK)runCp('mk',mq);else if(nq&&/^\d{8,12}$/.test(nq)&&!LICBLOCK)runNv(nq);else if(q&&!LICBLOCK){const k=noKind(q);if(k&&/^(naver|sv|fos|dg|mk)$/.test(k.k))runKind(k);else run(k&&k.no?k.no:q);}else $('#no').focus();
})();
}
