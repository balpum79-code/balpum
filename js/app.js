{
const $=s=>document.querySelector(s);
const H=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let CO=null,ME='',CUR=null,FORCE=false;
const GN={v:'위반 — 고치세요',w:'위반 소지·확인 필요',r:'권고'};
const pad=n=>String(n).padStart(2,'0');
const stamp=d=>d.getFullYear()+'.'+pad(d.getMonth()+1)+'.'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes());

function status(msg,err){const s=$('#status');s.textContent=msg||'';s.classList.toggle('err',!!err);}
function seal(r){
  const c=r.cnt.v?'var(--red)':r.cnt.w?'var(--amb)':'var(--grn)';
  const n=r.cnt.v||r.cnt.w||0;const lab=r.cnt.v?'위반':r.cnt.w?'확인 필요':'검수 통과';
  $('#seal').innerHTML='<circle cx="100" cy="100" r="92" fill="none" stroke="'+c+'" stroke-width="7"/><circle cx="100" cy="100" r="78" fill="none" stroke="'+c+'" stroke-width="2"/>'+
  '<text x="100" y="58" text-anchor="middle" font-size="17" font-weight="700" fill="'+c+'">검 수</text>'+
  (n?'<text x="100" y="128" text-anchor="middle" font-size="64" font-weight="800" fill="'+c+'">'+n+'</text><text x="100" y="160" text-anchor="middle" font-size="17" font-weight="700" fill="'+c+'">'+H(lab)+'</text>'
    :'<text x="100" y="118" text-anchor="middle" font-size="36" font-weight="800" fill="'+c+'">통과</text><text x="100" y="160" text-anchor="middle" font-size="15" font-weight="700" fill="'+c+'">발품부동산</text>');
}
function hl(line,mark){const e=H(line);if(!mark)return e;const m=H(mark);const i=e.indexOf(m);return i<0?e:e.slice(0,i)+'<mark>'+m+'</mark>'+e.slice(i+m.length);}
function kbItem(e){return '<li><span class="chip k">'+H(KB_KINDS[e.k]||e.k)+'</span> <b>'+H(e.t)+'</b> <span class="mut sm">'+H(e.d||'')+'</span><span class="g">'+H(e.g)+'</span>'+(e.u?'<a href="'+H(e.u)+'" target="_blank" rel="noopener">원문 보기</a>':'')+'</li>';}
function srcHTML(id){if(typeof kbFor!=='function')return '';const xs=kbFor(id);if(!xs.length)return '';
  const kinds=[...new Set(xs.map(e=>KB_KINDS[e.k]))].slice(0,4).join('·');
  return '<details class="src"><summary>관련 근거 '+xs.length+'건 — '+H(kinds)+'</summary><ul>'+xs.map(kbItem).join('')+'</ul></details>';}
function findingsHTML(r){
  if(!r.out.length)return '<p>지적 사항이 없습니다. 아래 "자동으로 못 보는 것"만 확인하세요.</p>';
  let h='';
  for(const lv of ['v','w','r']){const xs=r.out.filter(o=>o.lv===lv);if(!xs.length)continue;
    h+='<div class="grp"><span class="chip '+lv+'">'+LVN[lv]+'</span>'+GN[lv]+' '+xs.length+'건</div>';
    for(const o of xs)h+='<div class="item"><div><span class="chip '+lv+'">'+H(o.id)+'</span></div><div><h3>'+H(o.t)+'</h3>'+(o.d?'<div class="q">'+hl(o.d,o.mark)+(o.more?' <span class="mut sm">외 '+o.more+'곳</span>':'')+'</div>':'')+'<dl class="meta"><dt>고치는 법</dt><dd>'+H(o.fix||'')+'</dd><dt>근거</dt><dd>'+H(o.b||'')+'</dd>'+(o.fine?'<dt>과태료</dt><dd>'+o.fine+'만원 기준</dd>':'')+'</dl>'+srcHTML(o.id)+'</div></div>';}
  return h;
}
function render(no,x,r,url){
  CUR={no,x,r,url,at:new Date()};
  $('#empty').hidden=true;$('#res').hidden=false;
  const f=x.fields;
  $('#pTitle').textContent=(x.title||'').replace(/\s+-\s+.*$/,'')||('매물 '+no);
  const props=[['매물번호',no],['소재지',f['소재지']],['거래',(f['거래유형']||'')+' '+(f['매매가']||f['매물가']||f['보증금/월세']||f['전세가']||f['보증금']||'')],['면적',(f['연면적']&&f['연면적']!=='-')?('대지 '+(f['대지면적']||'-')+' · 연면적 '+f['연면적']):f['전용면적']],['층',f['해당층/총층']||(f['지하층/총층']?'지하/총 '+f['지하층/총층']:'')||(f['지상/지하']?'지상/지하 '+f['지상/지하']:'')],['검수',stamp(CUR.at)+(ME?' · '+ME:'')]];
  $('#pProp').innerHTML=props.filter(p=>p[1]).map(p=>'<dt>'+H(p[0])+'</dt><dd>'+H(p[1])+'</dd>').join('');
  seal(r);
  $('#nV').textContent=r.cnt.v;$('#nW').textContent=r.cnt.w;$('#nR').textContent=r.cnt.r;
  $('#vTitle').textContent=r.cnt.v?'위반 '+r.cnt.v+'건':r.cnt.w?'확인 '+r.cnt.w+'건':'검수 통과';
  $('#vSub').textContent='판별: '+TYPEN[r.type]+(r.P.whole?' · 건물 전체':' · 호실·일부')+(r.P.deal?' · '+r.P.deal:'')+(x.kind?' (부동산뱅크: '+x.kind+(x.fields&&x.fields['주택구분']?'/'+x.fields['주택구분']:'')+')':'');
  $('#vFine').innerHTML=r.maxV?'이 광고 기준 예상 과태료 최대 <b style="font-size:20px">'+r.maxV+'만원</b><br><span class="sm">한 광고의 여러 위반은 가장 무거운 1개만 부과가 원칙. 고친 뒤 다시 검수하세요.</span>':r.maxW?'확정 위반은 없지만, 확인 항목이 위반으로 판단되면 최대 <b>'+r.maxW+'만원</b>':'자동 점검 범위에서는 과태료 대상이 보이지 않습니다.';
  $('#open').href=url;
  {const gbn=gbnFrom(url),a=$('#edit');a.href=agencyEditUrl(no,gbn);a.dataset.win='bp_edit_'+no;armEditLink(a);
   a.textContent=gbn?'부동산뱅크에서 이 매물 수정 ↗':'중개회원 관리자 매물관리 열기 ↗';
   $('#editNote').textContent=gbn?'새 창에서 중개회원 관리자의 수정 화면이 열립니다. 고친 뒤 이 화면의 "고친 뒤 다시 검수"를 누르세요.':'매물 종류를 알 수 없어 매물관리 목록을 엽니다. 목록에서 '+no+'의 "수정"을 누르세요.';}
  $('#findings').innerHTML=findingsHTML(r);
  $('#chk').innerHTML=r.list.map(z=>'<tr><td>'+H(z.g)+' · '+H(z.k)+'</td><td class="'+(z.ok===true?'ok':z.ok===false?'no':z.ok==='na'?'mut':'wa')+'">'+(z.ok===true?'표시됨':z.ok===false?'문제':z.ok==='na'?'생략 가능':'확인')+'</td><td>'+H(z.v)+'</td></tr>').join('');
  $('#raw').textContent=x.text;
  $('#cmpOut').innerHTML='';$('#cmpSum').textContent='';$('#otherRes').innerHTML='';
  document.title='검수 '+no+' · '+(r.cnt.v?'위반 '+r.cnt.v:r.cnt.w?'확인 '+r.cnt.w:'통과');
  try{Promise.resolve(saveHistory({no,title:$('#pTitle').textContent,at:stamp(CUR.at),v:r.cnt.v,w:r.cnt.w,r:r.cnt.r,by:ME})).then(drawHist);}catch(e){}
}
async function run(no){
  no=String(no||'').replace(/\D/g,'');
  if(no.length<6){status('매물번호를 숫자로 넣어 주세요.',true);$('#no').focus();return;}
  $('#no').value=no;history.replaceState(null,'','?no='+no);
  $('#go').disabled=true;$('#again').disabled=true;status('부동산뱅크에서 매물 '+no+'을 불러오는 중…');
  try{
    let url,html;
    const st=FORCE?null:await getStash(no);
    if(st&&st.html){url=st.url;html=st.html;}
    else{const g=await bankFetch(no);url=g.url;html=g.html;}
    FORCE=false;
    const x=bankExtract(html);
    if(!x.ok)throw new Error('PARSE');
    const sel=$('#type').value;const r=check(x.text,CO,sel==='auto'?x.type:sel);
    render(no,x,r,url);
    status('검수 완료 · '+stamp(new Date()));
  }catch(e){
    const m=e&&e.message;
    status(m==='NOEXT'?'이 PC에 검수기 확장 프로그램이 없어 매물번호로 불러올 수 없습니다. 아래 "광고 글 붙여넣어 검수"를 쓰거나, 설치 안내를 따라 확장 프로그램을 설치하세요.':m==='TIMEOUT'?'확장 프로그램이 응답하지 않습니다. 크롬을 다시 열거나 chrome://extensions에서 검수기를 새로고침하세요.':m==='BLOCKED'?'부동산뱅크가 짧은 시간에 요청이 많다고 이 인터넷(IP)을 잠시 차단했습니다(보통 10분). 잠시 뒤 다시 시도하세요.':m==='NOTFOUND'?'부동산뱅크에 노출 중인 매물이 아닙니다. 번호를 확인하세요 (번호 오류·광고 종료·비공개).':m==='PARSE'?'매물 화면을 읽지 못했습니다. 부동산뱅크 화면 구조가 바뀌었을 수 있습니다.':'부동산뱅크에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도하세요.',true);
  }finally{$('#go').disabled=false;$('#again').disabled=false;}
}
$('#f').addEventListener('submit',e=>{e.preventDefault();run($('#no').value);});
$('#again').addEventListener('click',()=>{if(CUR){FORCE=true;run(CUR.no);}});
$('#type').addEventListener('change',()=>{if(CUR){const sel=$('#type').value;const r=check(CUR.x.text,CO,sel==='auto'?CUR.x.type:sel);render(CUR.no,CUR.x,r,CUR.url);}});
$('#copy').addEventListener('click',async()=>{if(!CUR)return;const r=CUR.r;
  const head=['[매물광고 검수] 부동산뱅크 '+CUR.no+' '+$('#pTitle').textContent,'검수: '+stamp(CUR.at)+(ME?' · '+ME:''),'결과: '+(r.cnt.v?'위반 '+r.cnt.v+'건':r.cnt.w?'확인 '+r.cnt.w+'건':'검수 통과')+' (위반 '+r.cnt.v+' / 소지 '+r.cnt.w+' / 권고 '+r.cnt.r+')'+(r.maxV?' · 예상 최대 '+r.maxV+'만원':''),''];
  const body=r.out.map(o=>'('+LVN[o.lv]+') '+o.t+(o.d?' — "'+o.d.slice(0,60)+'"':'')+'\n  → '+(o.fix||'')+'\n  근거: '+(o.b||'')+(typeof kbFor==='function'&&kbFor(o.id).length?' / 참고: '+kbFor(o.id).slice(0,3).map(e=>e.t).join(', '):''));
  try{await navigator.clipboard.writeText(head.concat(body).join('\n'));$('#copy').textContent='복사됨';setTimeout(()=>$('#copy').textContent='결과 복사',1500);}catch(e){$('#copy').textContent='복사 안 됨';}});
$('#cmpGo').addEventListener('click',()=>{if(!CUR)return;const t=$('#other').value;if(!t.trim()){$('#cmpSum').textContent='비교할 광고를 붙여넣어 주세요.';return;}
  const rs=compare([{text:CUR.x.text},{text:t}],CO);const bad=[];
  $('#cmpOut').innerHTML=rs.map(z=>{if(z.diff)bad.push(z.k);return '<tr class="'+(z.diff?'diff':'')+'"><td>'+H(z.k)+'</td><td>'+H(z.vals[0]==null?'-':z.vals[0])+'</td><td>'+H(z.vals[1]==null?'-':z.vals[1])+'</td><td class="'+(z.diff?'no':'ok')+'">'+(z.diff?'다름':'같음')+'</td></tr>';}).join('');
  $('#cmpSum').textContent=bad.length?'다른 항목: '+bad.join(', ')+' — 한쪽을 갱신하거나 삭제하세요. 가격이 다르면 거짓 가격 광고(300만원) 대상입니다.':'비교한 항목이 모두 같습니다.';});
$('#cmpCheck').addEventListener('click',()=>{const t=$('#other').value;if(!t.trim())return;const r=check(t,CO,'auto');$('#otherRes').innerHTML='<h3 style="font-size:20px;margin:18px 0 0">붙여넣은 광고 검수: 위반 '+r.cnt.v+' · 소지 '+r.cnt.w+' · 권고 '+r.cnt.r+'</h3>'+findingsHTML(r);});

function drawHist(){loadHistory().then(h=>{
  $('#histN').textContent=h.length?h.length+'건':'없음';
  $('#histAll').hidden=!h.length;
  $('#hist').innerHTML=h.length?h.map(x=>'<tr><td><a href="#" data-run="'+H(x.no)+'">'+H(x.no)+'</a></td><td>'+H(x.title||'')+'</td><td><span class="chip '+(x.v?'v':x.w?'w':'r')+'">'+(x.v?'위반 '+x.v:x.w?'확인 '+x.w:'통과')+'</span></td><td class="sm">'+H(x.at||'')+(x.by?' · '+H(x.by):'')+'</td><td><button type="button" class="x" data-del="'+H(x.no)+'" aria-label="'+H(x.no)+' 기록 삭제">삭제</button></td></tr>').join(''):'<tr><td colspan="5" class="mut">검수 기록이 없습니다.</td></tr>';
  document.querySelectorAll('#hist [data-run]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();run(a.dataset.run);window.scrollTo({top:0});}));
  document.querySelectorAll('#hist [data-del]').forEach(b=>b.addEventListener('click',()=>{deleteHistory(b.dataset.del).then(drawHist);}));
});}
armButton($('#histAll'),'기록 전체 삭제','한 번 더 누르면 전부 삭제',()=>clearHistory().then(drawHist));
$('#pasteGo').addEventListener('click',()=>{const t=$('#paste').value;if(!t.trim()){$('#pasteOut').innerHTML='<p>광고 글을 붙여넣어 주세요.</p>';return;}const sel=$('#type').value;const r=check(t,CO,sel,{media:$('#media').value});$('#pasteOut').innerHTML='<h3 style="font-size:20px;margin:18px 0 0">붙여넣은 광고: 위반 '+r.cnt.v+' · 소지 '+r.cnt.w+' · 권고 '+r.cnt.r+' ('+TYPEN[r.type]+')</h3>'+findingsHTML(r);});
$('#noco-opt').addEventListener('click',e=>{e.preventDefault();openOptions();});
$('#optBtn').addEventListener('click',e=>{e.preventDefault();if(EXT.ready)openOptions();else status('설정은 확장 프로그램에서 합니다. 먼저 확장 프로그램을 설치하세요.',true);});
$('#bug').addEventListener('click',async()=>{const r=CUR&&CUR.r;const lines=['[검수기 오류·개선 의견]','검수기 '+APP_VERSION+' / 기준 '+RULES_DATE+' / 확장 '+(EXT.version||'없음'),'매물번호: '+(CUR?CUR.no:'-')+' '+(CUR?$('#pTitle').textContent:''),'판별: '+(r?TYPEN[r.type]+(r.P.whole?' 건물 전체':'')+' '+(r.P.deal||''):'-'),'결과: '+(r?r.out.map(o=>o.id+'('+o.lv+')').join(', '):'-'),'','무엇이 이상한가요? → (여기에 적어 주세요)'];try{await navigator.clipboard.writeText(lines.join('\n'));$('#bug').textContent='복사됨 — 대표에게 보내 주세요';setTimeout(()=>$('#bug').textContent='오류·개선 의견 복사',2500);}catch(e){$('#bug').textContent='복사 안 됨';}});
(async()=>{
  if(await checkUpdate())return;
  const hasExt=await waitExt(1500);
  const cfg=await loadConfig();CO=cfg.company;ME=cfg.me||'';
  $('#appVer').textContent='검수기 '+APP_VERSION+' · 기준 '+RULES_DATE+(hasExt?' · 확장 프로그램 '+(EXT.version||'연결됨'):' · 확장 프로그램 없음');
  if(!hasExt){$('#noext').hidden=false;$('#go').disabled=true;}
  if(hasExt&&verLt(EXT.version,NEED_EXT))$('#oldext').hidden=false;
  if(hasExt&&!(CO&&String(CO.name||'').trim()))$('#noco').hidden=false;
  drawHist();
  const q=new URLSearchParams(location.search).get('no');
  if(q)run(q);else $('#no').focus();
})();
}
