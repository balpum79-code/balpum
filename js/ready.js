/* 광고 올리기 전 — 주소로 건축물대장 값 보기 (2.6.29)
   지번 주소(+동·호) → 표제부(용도·층수·사용승인일·주차·면적) · 총괄표제부(단지 주차) · 전유공용면적(호실 전용면적) · 층별개요(일반건축물 층별 용도).
   인증키·법정동 코드·API 부르기는 bld.js를 그대로 씀. 값은 이 화면에만 보이고 저장하지 않음(법정동 코드만 30일 보관). */
{
const $=s=>document.querySelector(s);
const H=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let CO=null,LICBLOCK=false;const MEM=new Map();
function status(t,err){const s=$('#status');s.textContent=t||'';s.classList.toggle('err',!!err);}
const num=v=>{const n=parseFloat(String(v==null?'':v).replace(/,/g,''));return isFinite(n)?n:null;};
const m2=v=>{const n=num(v);if(n==null)return '';return String(+n.toFixed(4))+'㎡';};
const py=v=>{const n=num(v);return n?'약 '+(n/3.305785).toFixed(1)+'평':'';};
const ymd=s=>{s=String(s||'').replace(/\D/g,'');return s.length===8&&+s>19000000?s.slice(0,4)+'.'+s.slice(4,6)+'.'+s.slice(6,8):'';};
const jibun=s=>String(s||'').replace(/\s*번지\s*$/,'').replace(/\s+/g,' ').trim();
const hoKey=s=>String(s||'').replace(/제|호|\s/g,'').replace(/^0+(?=\d)/,'');
const hoDig=s=>String(s||'').replace(/\D/g,'').replace(/^0+(?=\d)/,'');
function hoSame(a,b){const x=hoKey(a),y=hoKey(b);if(!x||!y)return false;if(x===y)return true;const plain=v=>/^\d+$/.test(v);return plain(x)&&plain(y)&&hoDig(a)===hoDig(b);}
const natCmp=(a,b)=>String(a).localeCompare(String(b),'ko',{numeric:true});
const useTxt=o=>[...new Set([o&&o.mainPurpsCdNm,o&&o.etcPurps].map(v=>String(v||'').trim()).filter(Boolean))].join(' · ');
const floorTxt=r=>{const n=num(r.flrNo);if(n==null)return r.flrNoNm||'';return (/지하/.test(r.flrGbCdNm||'')?'지하 ':'')+n+'층';};

/* 한 번 부른 자료는 이 화면을 닫을 때까지 재사용 */
async function cached(k,fn){if(MEM.has(k))return MEM.get(k);const v=await fn();MEM.set(k,v);return v;}
async function pages(op,P,key,max,stop){const all=[];for(let p=1;p<=max;p++){
  const qs=Object.entries(P).filter(([k,v])=>v!=null&&v!=='').map(([k,v])=>k+'='+encodeURIComponent(v)).join('&');
  const j=await bldGetJson(BLD_API+op+'?serviceKey='+encodeURIComponent(key)+'&'+qs+'&_type=json&numOfRows=100&pageNo='+p);
  const it=bldItems(j,o=>o&&(o.mgmBldrgstPk||o.platPlc||o.flrNo!=null||o.exposPubuseGbCdNm));all.push(...it);
  const tc=+(bldItems(j,o=>o&&o.totalCount!=null)[0]||{}).totalCount||0;if(stop&&stop(all))return {rows:all,more:false};if(!tc||p*100>=tc)return {rows:all,more:false};}
  return {rows:all,more:true};}

function keyBox(msg){const b=$('#key');b.hidden=false;
  b.innerHTML='<div class="note"><p style="margin:0">'+msg+'</p><div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px"><input id="keyIn" type="password" autocomplete="off" placeholder="공공데이터포털 인증키(일반 인증키)" style="flex:1;min-width:16em"><button type="button" id="keySave" class="pri" style="white-space:nowrap">이 PC에 저장</button></div><p class="sm mut" style="margin:6px 0 0">검수 화면의 "건축물대장 대조"와 같은 키입니다(확장 프로그램 설정에 넣었다면 그대로 쓰입니다). <a href="install.html#bld" target="_blank" rel="noopener">인증키 받는 법</a></p><p class="sm" id="keyMsg" style="margin:6px 0 0"></p></div>';
  $('#keySave').addEventListener('click',()=>{const v=bldKeyNorm($('#keyIn').value);if(v.length<20){$('#keyMsg').textContent='인증키를 확인해 주세요(공공데이터포털 마이페이지 → 일반 인증키).';return;}LS.set('bldKey',v);$('#keyMsg').textContent='저장했습니다.';b.hidden=true;go();});}

function valRow(k,v,how,copy){return '<tr><td>'+H(k)+'</td><td>'+H(v||'—')+'</td><td>'+H(how||'')+'</td><td>'+(v&&copy!==false?'<button type="button" class="sm cp" data-copy="'+H(copy||v)+'">복사</button>':'')+'</td></tr>';}
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('.cp');if(!b)return;try{await navigator.clipboard.writeText(b.dataset.copy);const t=b.textContent;b.textContent='복사됨';setTimeout(()=>b.textContent=t,1500);}catch(x){b.textContent='복사 안 됨';}});

async function go(){
  $('#key').hidden=true;$('#out').innerHTML='';
  if(LICBLOCK){status('사용 코드를 먼저 확인해 주세요.',true);return;}
  const raw=$('#addr').value.trim();if(!raw){status('지번 주소를 넣어 주세요.',true);$('#addr').focus();return;}
  const key=bldKeyGet(CO);if(!key){status('');keyBox('건축물대장을 부르려면 공공데이터포털 인증키가 필요합니다(무료, 한 번만).');return;}
  const a=bldAddr(raw);if(!a){status('지번을 찾지 못했습니다. "○○동 123-4"처럼 동·리 이름과 번지를 넣어 주세요(도로명 주소는 안 됩니다).',true);return;}
  const dongIn=$('#dong').value.trim(),hoIn=$('#ho').value.trim();
  $('#go').disabled=true;status('건축물대장 불러오는 중…');
  try{
    const cd=await bldRegion(a,key);
    const pq={sigunguCd:cd.slice(0,5),bjdongCd:cd.slice(5,10),platGbCd:a.san?'1':'0',bun:String(a.bun).padStart(4,'0'),ji:String(a.ji).padStart(4,'0')};const pk=Object.values(pq).join('-');
    const title=(await cached('t'+pk,()=>pages('getBrTitleInfo',pq,key,3))).rows;
    if(!title.length){status('');$('#out').innerHTML='<div class="note"><b>이 지번에는 건축물대장(표제부)이 없습니다.</b> 지번을 다시 확인하세요. 건물이 있는데 대장이 없으면(미등기·무허가) 광고에 "미등기건물"로 표시해야 합니다(명시사항 고시 제6조4호). 토지만 거래하면 토지대장의 지목·면적을 쓰세요.<br><span class="sm mut">조회한 주소: '+H(a.raw)+'</span></div>';return;}
    const coll=title.some(bldColl);
    const recap=(title.length>1&&coll)?(await cached('r'+pk,()=>pages('getBrRecapTitleInfo',pq,key,1).catch(()=>({rows:[]})))).rows:[];
    let mains=title.filter(t=>!/부속/.test(t.mainAtchGbCdNm||''));if(!mains.length)mains=title.slice();
    const want=dongIn?bldDongNo(dongIn):'';
    let pick=want?mains.filter(t=>bldDongNo(t.dongNm)===want):mains;
    if(want&&!pick.length){status('');drawPick(mains,'"'+dongIn+'" 동을 대장에서 찾지 못했습니다. 아래에서 고르세요.');return;}
    if(pick.length>1){status('');drawPick(pick,'이 지번에 건물이 '+pick.length+'개 있습니다. 광고할 건물(동)을 고르세요.');return;}
    const one=pick[0];
    let units=null,more=false,flr=null;
    if(coll){const P=Object.assign({},pq,String(one.dongNm||'').trim()?{dongNm:String(one.dongNm).trim()}:{});
      status('호실(전유부) 불러오는 중…');
      const r=await cached('e'+pk+'|'+(P.dongNm||''),()=>pages('getBrExposPubuseAreaInfo',P,key,15));
      units=r.rows.filter(e=>(/전유/.test(e.exposPubuseGbCdNm||'')||String(e.exposPubuseGbCd)==='1')&&(!e.dongNm||!one.dongNm||bldDongNo(e.dongNm)===bldDongNo(one.dongNm)));more=r.more;}
    else{status('층별 개요 불러오는 중…');const P=Object.assign({},pq,String(one.dongNm||'').trim()?{dongNm:String(one.dongNm).trim()}:{});
      flr=(await cached('f'+pk+'|'+(P.dongNm||''),()=>pages('getBrFlrOulnInfo',P,key,3).catch(()=>({rows:[]})))).rows.filter(r=>!r.dongNm||!one.dongNm||bldDongNo(r.dongNm)===bldDongNo(one.dongNm));}
    /* 위반건축물 — 브이월드 키가 있으면 필지의 건물 공간정보로 1차 확인(2.6.57, 검수 화면과 같은 키) */
    let vw=null;const vk=typeof vwKeyGet==='function'?vwKeyGet():'';
    if(vk){status('위반건축물 여부 확인 중…');vw=await vwFetch(vwPnu(pq,a.san),vk).catch(()=>({err:'FAIL'}));}
    status('');draw({a,one,title,mains,coll,recap,units,more,flr,hoIn,vw});
  }catch(e){status('건축물대장을 불러오지 못했습니다 — '+bldErrText(String(e&&e.message||e)),true);const m=String(e&&e.message||'');if(/^API(30|31|20)/.test(m)&&bldKeyFrom(CO)==='pc')keyBox('저장된 인증키로 조회되지 않습니다. 키를 다시 넣어 주세요.');}
  finally{$('#go').disabled=false;}
}
function drawPick(list,msg){
  $('#out').innerHTML='<div class="note"><b>'+H(msg)+'</b><div class="pick">'+list.slice().sort((x,y)=>natCmp(x.dongNm||'',y.dongNm||'')).map(t=>'<button type="button" data-dong="'+H(String(t.dongNm||'').trim())+'">'+H((String(t.dongNm||'').trim()||String(t.bldNm||'').trim()||'이름 없는 건물')+' · '+(t.mainPurpsCdNm||''))+'</button>').join('')+'</div></div>';
  $('#out').querySelectorAll('[data-dong]').forEach(b=>b.addEventListener('click',()=>{$('#dong').value=b.dataset.dong||'';go();}));}

function draw(D){
  const {one,coll,recap,units,more,flr,hoIn}=D;const dongNm=String(one.dongNm||'').trim();
  const multi=D.title.length>1&&coll;
  const piR=recap&&recap.length?bldParkInfo(recap[0]):null;const piO=bldParkInfo(one);const pi=multi?piR:piO;
  const park=pi?pi.best:null;
  const use=useTxt(one);
  const g=num(one.grndFlrCnt),u=num(one.ugrndFlrCnt);const under=g===0&&u>0;/* 지상층 없이 지하에만 있는 건물(단지 지하 상가 등) — 건축법상 층수에 지하층은 안 들어가 대장 지상 0층 */
  const floors=under?'지하 '+u+'층 (지상층 없음)':g!=null?'지상 '+g+'층'+(u?' · 지하 '+u+'층':''):'';
  let unit=null,cand=[];
  if(units&&hoIn){cand=units.filter(e=>hoSame(e.hoNm,hoIn));unit=cand.length===1?cand[0]:null;}
  const loc=jibun(one.platPlc)+(dongNm?' '+dongNm:'')+(unit?' '+floorTxt(unit):'');
  let h='<h2>'+H(String(one.bldNm||'').trim()||jibun(one.platPlc))+(dongNm?' '+H(dongNm):'')+(unit?' '+H(hoKey(unit.hoNm))+'호':'')+'</h2>';
  h+='<p class="sm mut" style="margin:0">'+H(coll?'집합건축물(호실마다 전유부가 있는 건물)':'일반건축물')+(String(one.newPlatPlc||'').trim()?' · 도로명 '+H(String(one.newPlatPlc).trim()):'')+'</p>';
  h+='<div class="scroll"><table class="vals kv" style="margin-top:10px"><thead><tr><th>항목</th><th>건축물대장</th><th>광고에 쓰는 법</th><th></th></tr></thead><tbody>';
  h+=valRow('소재지',loc,'명시사항 고시 제6조1호 — 단독주택은 지번(의뢰인이 원하지 않으면 동·리까지), 그 밖의 주택·오피스텔은 지번·동·층수, 상가·사무실 등은 동·리와 층수');
  if(unit)h+=valRow('해당 층',floorTxt(unit),'주택·오피스텔은 의뢰인이 층수 공개를 원하지 않으면 저/중/고로 대신할 수 있음(상가·사무실은 정확한 층)');
  if(unit)h+=valRow('전용면적',m2(unit.area)+' ('+py(unit.area)+')','명시사항 고시 제6조2호 — 집합건물은 전유부 면적, ㎡로',m2(unit.area));
  const uUse=unit?useTxt(unit):'';
  if(uUse&&uUse!==use)h+=valRow('호실 용도',uUse,'명시사항 고시 제6조4호 — 대장 용도대로(대장에 위반사항이 있으면 "위반건축물"도)');
  h+=valRow(uUse&&uUse!==use?'건물 용도':'건축물 용도',use,'명시사항 고시 제6조4호 — 대장 용도대로(대장에 위반사항이 있으면 "위반건축물"도)');
  /* 위반건축물(브이월드) — 대장 연결 건물 중 이 동 */
  let vwOk=false;
  if(D.vw&&D.vw.rows){let fs=D.vw.rows.filter(r=>r.bid||r.viol);if(dongNm){const m=fs.filter(r=>r.dong&&bldDongNo(r.dong)===bldDongNo(dongNm));if(m.length)fs=m;}
    const yes=fs.some(r=>/^(Y|1)$/.test(r.viol)),no=fs.some(r=>/^(N|0)$/.test(r.viol));
    if(yes||no){vwOk=true;h+=valRow('위반건축물',yes?'브이월드에 위반으로 나옴 — 대장 확인':'표시 없음 (브이월드)',yes?'명시사항 고시 제6조4호 — 표시 의무는 건축물대장 기준. 브이월드는 위반이 해제된 뒤에도 Y로 남아 있는 경우가 있으니 대장 열람본(정부24·세움터)의 위반사항란과 변동사항을 보세요. 변동사항에 "위반건축물 표시 삭제"(시정완료)가 있고 그 뒤 새로 등재된 것이 없으면 해제된 것이라 표시하지 않습니다. 위반이 남아 있으면 용도에 "위반건축물"을 함께 표시(예: 위반건축물(제2종근린생활시설)). 집합건물은 거래하는 호실에 위반이 없으면 표시하지 않을 수 있음':'참고 — 공간정보 값이라 최종 확인은 대장 열람본 위반사항란',false);}}
  h+=valRow('총 층수',floors,'명시사항 고시 제6조6호 — 대장의 총 층수. 지하층은 건축법상 층수에 넣지 않아 대장에 지상·지하가 따로 적힙니다(건축법 시행령 제119조①9호)'+(under?'. 지상층이 없는 건물입니다. 등록 화면이 총 층수 0을 받지 않으므로 총 층수 칸에 지하 층수 '+u+'을 넣고, 상세설명에 "지상층 없는 지하 '+u+'층 건물(건축물대장 지상 0층·지하 '+u+'층)"을 꼭 함께 쓰세요. 해당 층은 B1처럼 지하로':''),under?String(u):g!=null?g+'층':'');
  h+=valRow('사용승인일',ymd(one.useAprDay),'명시사항 고시 제6조9호 — 연·월·일까지');
  h+=valRow('주차대수',park!=null?(multi?'단지 전체 ':'')+pi.txt:(multi?'단지 합계는 대장 열람본으로 확인':''),'명시사항 고시 제6조10호 — 대장 주차대수(실제 쓸 수 있는 대수가 다르면 함께). 공공데이터 값이 열람본과 다를 수 있으니 열람본 주차장 칸(옥내·옥외 자주식·기계식, 전기차 포함)과 맞춰 보고 쓰세요',park!=null?'총 '+park+'대':false);
  if(!unit&&!coll){h+=valRow('연면적',m2(one.totArea),'건물 전체 거래의 면적(명시사항 고시 제6조2호)');h+=valRow('대지면적',m2(one.platArea),'토지까지 함께 파는 매매는 대지면적도');}
  else if(!unit&&multi)h+=valRow('연면적(이 동)',m2(one.totArea),'참고',false);
  {const s=[num(one.hhldCnt)?one.hhldCnt+'세대':'',num(one.fmlyCnt)?one.fmlyCnt+'가구':'',num(one.hoCnt)?one.hoCnt+'호':''].filter(Boolean).join(' · ');if(s)h+=valRow('세대·가구·호수',s,'참고',false);}
  h+='</tbody></table></div>';
  /* 호실 */
  if(units){
    if(hoIn&&!unit)h+='<div class="note" style="border-left:4px solid var(--amb)">'+(cand.length>1?'"'+H(hoIn)+'"에 맞는 호실이 '+cand.length+'개입니다('+cand.map(e=>H(e.hoNm)).join(', ')+'). 아래에서 고르세요.':'"'+H(hoIn)+'" 호실을 '+(dongNm?H(dongNm)+' ':'')+'전유부에서 찾지 못했습니다. 아래에서 고르세요.')+'</div>';
    if(!unit&&units.length){const byA=new Map();for(const e of units){const k=m2(e.area);if(!byA.has(k))byA.set(k,[]);byA.get(k).push(e);}
      const types=[...byA.entries()].sort((x,y)=>num(x[0])-num(y[0]));
      h+='<h2>호실 고르기</h2><p class="sm mut" style="margin:0">'+(dongNm?H(dongNm)+' ':'')+'전유부 '+units.length+'호'+(more?'(호실이 많아 일부만 불러옴 — 호를 넣어 다시 불러오세요)':'')+' · 전용면적 '+types.length+'종류: '+types.slice(0,8).map(([k,v])=>H(k)+' '+v.length+'호').join(', ')+(types.length>8?' 외':'')+'</p>';
      h+='<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><select id="hoSel" aria-label="호실"><option value="">호실 선택</option>'+units.slice().sort((x,y)=>natCmp(x.hoNm,y.hoNm)).map(e=>'<option value="'+H(e.hoNm)+'">'+H(hoKey(e.hoNm)+'호 · '+floorTxt(e)+' · '+m2(e.area))+'</option>').join('')+'</select></div>';}
  }
  /* 일반건축물 층별 */
  if(flr&&flr.length){const rows=flr.slice().sort((x,y)=>(/지하/.test(x.flrGbCdNm||'')?-1:1)*(num(x.flrNo)||0)-(/지하/.test(y.flrGbCdNm||'')?-1:1)*(num(y.flrNo)||0));
    h+='<h2>층별 용도·면적</h2><p class="sm mut" style="margin:0">상가·사무실·주택 일부를 광고할 때: 그 층의 대장 용도와 면적을 확인하세요. 한 층에 호실이 여럿이면 층 면적을 나눠 쓴 실제 호실 면적을 적습니다.</p><div class="scroll"><table class="vals" style="margin-top:8px"><thead><tr><th>층</th><th>용도</th><th>면적</th><th></th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+H(floorTxt(r))+'</td><td>'+H(useTxt(r))+'</td><td>'+H(m2(r.area))+'</td><td><button type="button" class="sm cp" data-copy="'+H(m2(r.area))+'">복사</button></td></tr>').join('')+'</tbody></table></div>';}
  h+='<div class="note"><b>대장에 없는 것</b> — 방향(기준 함께)·방 수·욕실 수·입주가능일·관리비는 현장과 의뢰인에게 확인해 적으세요. '+(vwOk?'<b>위반건축물 여부</b>는 브이월드 공간정보로 1차 확인한 값입니다 — 최종은 <a href="https://www.eais.go.kr" target="_blank" rel="noopener">세움터</a>나 정부24의 대장 열람본 "위반건축물"란으로 확인하세요.':'<b>위반건축물 여부</b>는 '+(D.vw&&D.vw.err?'브이월드 조회가 안 되어 나오지 않았습니다 — '+H(typeof vwErrText==='function'?vwErrText(D.vw.err):'잠시 후 다시 해 보세요'):'이 조회로 나오지 않습니다(브이월드 인증키를 넣으면 1차 확인 — <a href="install.html#vw" target="_blank" rel="noopener">켜는 법</a>)')+' — <a href="https://www.eais.go.kr" target="_blank" rel="noopener">세움터</a>나 정부24의 대장 열람본 "위반건축물"란을 보세요.')+'<br><span class="sm mut">출처: 국토교통부 건축HUB 건축물대장정보(공공데이터포털, 월 1회 갱신)'+(vwOk?' · 브이월드 GIS건물통합정보':'')+'. 공공데이터 값은 대장 열람본과 드물게 다를 수 있으니, 열람본과 다르면 열람본을 따르세요. 다 쓴 광고는 <a href="./">검수 화면</a>에서 매물번호나 글 붙여넣기로 검수하세요.</span></div>';
  $('#out').innerHTML=h;
  const s=$('#hoSel');if(s)s.addEventListener('change',()=>{if(!s.value)return;$('#ho').value=hoKey(s.value);draw(Object.assign({},D,{hoIn:s.value}));});
}
$('#f').addEventListener('submit',e=>{e.preventDefault();go();});
BLD_ONRETRY=()=>status('공공데이터포털 서버 응답이 늦어 다시 시도하는 중…');
(async()=>{
  if(await checkUpdate())return;
  await waitExt(1500);
  const cfg=await loadConfig();CO=cfg.company||{};
  LICBLOCK=await licGate(CO,()=>{LICBLOCK=false;});
  const sp=new URLSearchParams(location.search);const q=sp.get('addr');if(q){$('#addr').value=q;$('#dong').value=sp.get('dong')||'';$('#ho').value=sp.get('ho')||'';go();}else $('#addr').focus();
})();
}
