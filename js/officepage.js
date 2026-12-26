/* 사무소 설정 화면(office.html) — 대표가 회사 기준값을 저장소에 저장 → 같은 사용 코드의 모든 PC에 반영 (office.js) */
{
const $=s=>document.querySelector(s);
const ADS=['부동산뱅크','부동산써브','부동산포스','이실장(매경)','산업부동산'];
const ALIAS={'이실장':'이실장(매경)','매경부동산':'이실장(매경)','매경':'이실장(매경)'};
const F={oName:'name',oCeo:'ceo',oReg:'regno',oPh:'phones',oAddr:'addr',oAg:'agents',oAs:'assistants',oDg:'daangn',oSv:'serve',oFos:'fos',oDa:'daara',oBld:'bldKey',oVw:'vwKey'};
let CO={},CODE='',MODE='',NAVER='';
/* 관리 화면(admin.html)의 [관리 → 회사 정보 대신 넣기]로 열렸을 때: 고객 사무소의 회사 기준값을 디테일랩이 대신 넣음(2.6.165).
   코드는 주소에 싣지 않고 이 브라우저에 잠깐 두었다가 바로 지움. 이 PC(디테일랩·발품)의 회사 기준값·인증키는 절대 채우지 않음 */
let ADM=null;
function admTake(){if(new URLSearchParams(location.search).get('admin')!=='1')return null;let a=null;
  try{a=JSON.parse(localStorage.getItem('balpum.adminOffice')||'null');localStorage.removeItem('balpum.adminOffice');}catch(e){}
  if(a&&a.code&&Date.now()-a.at<120000){try{sessionStorage.setItem('balpum.adminOffice',JSON.stringify(a));}catch(e){}return a;}
  try{a=JSON.parse(sessionStorage.getItem('balpum.adminOffice')||'null');}catch(e){}return a&&a.code?a:{code:'',name:''};}
function status(t,err){const s=$('#status');s.textContent=t||'';s.classList.toggle('err',!!err);}
$('#cpsBox').innerHTML=ADS.map((n,i)=>'<label><input type="checkbox" class="cp" value="'+n+'" id="cp'+i+'"> '+n+'</label>').join('');
function cpsList(raw){raw=String(raw||'').trim();if(raw==='-')return [];return [...new Set(raw.split(/[,，]/).map(x=>x.trim()).filter(x=>x&&x!=='-').map(x=>ALIAS[x]||x))];}
const PE={ag:peInit($('#oAg')),as:peInit($('#oAs'),{phoneOptional:true})}; /* 이름·번호 따로(2.6.138) */
async function keyFolds(){const m=(typeof LS!=='undefined'&&LS.get('keyOk',{}))||{};for(const [id,k] of [['oBld','bld'],['oVw','vw']]){const inp=$('#'+id);const h=await keyHash(inp.value);keyFold(inp,h&&m[k]&&m[k].h===h?m[k]:null);}}
function fill(d){for(const [id,k] of Object.entries(F))$('#'+id).value=d[k]||'';setTimeout(()=>{PE.ag.load();PE.as.load();keyFolds();},0);
  const v=cpsList(d.cps);document.querySelectorAll('.cp').forEach(c=>{c.checked=v.includes(c.value);});$('#cpsEtc').value=v.filter(x=>!ADS.includes(x)).join(', ');NAVER=d.naver||'';
  /* 브이월드 키: 저장된 값이 없으면 이 PC에 넣어 둔 키를 불러와 보여 줌(저장하면 모든 PC에 적용) */
  if(!d.vwKey&&!ADM){let pc='';try{pc=JSON.parse(localStorage.getItem('balpum.vwKey')||'""')||'';}catch(e){}if(pc){$('#oVw').value=pc;$('#vwHint').insertAdjacentHTML('afterbegin','<b>이 PC에 넣어 둔 키를 불러왔습니다 — 저장하면 모든 PC에 적용됩니다.</b> ');}}}
function read(){const o={};for(const [id,k] of Object.entries(F))o[k]=$('#'+id).value.trim();
  const v=[...document.querySelectorAll('.cp:checked')].map(c=>c.value).concat($('#cpsEtc').value.split(/[,，]/).map(x=>x.trim()).filter(x=>x&&x!=='-'));o.cps=v.length?[...new Set(v)].join(','):'-';
  o.daangn=(o.daangn.match(/biz-profiles\/(\d+)/)||o.daangn.match(/^(\d{3,10})$/)||[])[1]||'';
  o.serve=(o.serve.replace(/^https?:\/\//,'').match(/^([\w-]{3,40})\.serve\.co\.kr/)||o.serve.match(/[?&]bi=([\w-]{3,40})/)||o.serve.match(/^([\w-]{3,40})$/)||[])[1]||'';if(o.serve==='www')o.serve='';
  o.fos=(o.fos.match(/sale_list_agency\.php\?\S*?PK_ID=(\d{2,9})/i)||o.fos.match(/^(\d{2,9})$/)||[])[1]||'';
  o.daara=(o.daara.match(/land\.daara\.co\.kr\/article\/list\.php\?\S*?user_id=([A-Za-z0-9_.\-]{2,40})/i)||o.daara.match(/^([A-Za-z0-9_.\-]{2,40})$/)||[])[1]||'';
  o.bldKey=o.bldKey.replace(/\s+/g,'');o.vwKey=o.vwKey.replace(/\s+/g,'').toUpperCase();o.naver=NAVER;return o;}
const ERR={AUTH:'사무소 설정 비밀번호가 맞지 않습니다.',LOCKED:'비밀번호를 여러 번 틀려 1시간 동안 저장할 수 없습니다.',NET:'저장소에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.',OFF:'사무소 설정 자동 반영이 아직 꺼져 있습니다.',BLOB:'내용이 너무 깁니다.'};
function setMode(m){MODE=m;$('#sent').hidden=true;$('#pinNew').hidden=$('#pinNew2').hidden=m!=='create';$('#pinCur').hidden=$('#chgBox').hidden=m!=='edit';
  $('#pinHelp').textContent=m==='create'?'이 사무소 설정을 처음 저장합니다. 앞으로 바꿀 때 쓸 비밀번호를 정하세요(직원에게 알려 주지 마세요).':'저장된 사무소 설정이 있습니다. 바꾸려면 사무소 설정 비밀번호를 넣고 저장하세요.';
  if(ADM)admPin(m);}
function admPin(m){$('#pinTtl').textContent='대표 비밀번호 (고객에게 알려 줄 것)';
  if(m==='create'){for(const i of ['#p1','#p2']){$(i).type='text';$(i).inputMode='numeric';}const r=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);if(!$('#p1').value){$('#p1').value=r;$('#p2').value=r;}
    $('#pinHelp').textContent='숫자 6자리를 만들어 두었습니다. 그대로 쓰거나 숫자 4~12자리로 바꾸세요. 고객 대표가 일괄 점검을 쓰거나 회사 정보를 바꿀 때 씁니다.';}
  else $('#pinHelp').textContent='이미 저장된 정보가 있습니다. 바꾸려면 처음에 고객에게 알려 준 대표 비밀번호를 넣으세요. 고객이 바꿨으면 고객에게 물어보세요.';}
function admDone(pin){const t=licStartText(ADM.name||'',CODE,pin);const b=$('#sent');b.hidden=false;
  b.innerHTML='<b>저장했습니다. 이제 아래 글을 고객에게 카톡으로 보내세요.</b><textarea id="sentT" rows="14" readonly style="margin-top:10px;font-size:14px"></textarea><p style="margin:10px 0 0"><button type="button" class="pri" id="sentC">안내 글 복사</button> <span class="sm" id="sentM"></span></p>';
  $('#sentT').value=t;$('#sentC').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(t);}catch(e){$('#sentT').select();document.execCommand('copy');}$('#sentM').textContent='복사했습니다.';});b.scrollIntoView({block:'center'});}
async function load(){
  CODE=ADM?licNorm(ADM.code):licCode(CO);if(!CODE){status('사용 코드를 먼저 넣어 주세요.',true);return;}
  if(!officeOn()){$('#off').hidden=false;status('');return;}
  status('저장된 사무소 설정을 불러오는 중…');const r=await officeGet(CODE,10000);
  if(r.data){fill(r.data);setMode('edit');status('');}
  else if(r.none&&ADM){fill({name:ADM.name||''});setMode('create');status('');}
  else if(r.none){fill(CO);setMode('create');status('');$('#msg').textContent=String(CO.name||'').trim()?'이 PC의 확장 프로그램 설정값을 불러왔습니다. 확인한 뒤 저장하세요.':'';}
  else{status('사무소 설정을 불러오지 못했습니다('+(r.err||'오류')+'). 잠시 뒤 새로고침해 주세요.',true);return;}
  $('#of').hidden=false;}
$('#of').addEventListener('submit',async e=>{e.preventDefault();const d=read();
  if(!d.name){$('#msg').textContent='중개사무소 명칭을 넣어 주세요.';$('#oName').focus();return;}
  if(d.vwKey&&!/^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/.test(d.vwKey)){$('#msg').textContent='브이월드 인증키 모양(1A2B3C4D-…-…-…-…)이 아닙니다. 다시 확인해 주세요.';$('#oVw').focus();return;}
  let pin='';if(MODE==='create'){const a=$('#p1').value,b=$('#p2').value;if(a.length<4){$('#msg').textContent='비밀번호는 4자 이상으로 정하세요.';$('#p1').focus();return;}if(ADM&&!/^\d{4,12}$/.test(a)){$('#msg').textContent='비밀번호는 숫자 4~12자리로 정하세요.';$('#p1').focus();return;}if(a!==b){$('#msg').textContent='두 번 넣은 비밀번호가 다릅니다.';return;}pin=a;}
  else{pin=$('#pc').value;if(!pin){$('#msg').textContent='사무소 설정 비밀번호를 넣어 주세요.';$('#pc').focus();return;}}
  $('#save').disabled=true;$('#msg').textContent='저장하는 중… (저장소가 쉬고 있었으면 20초쯤 걸릴 수 있습니다)';
  const keep=ADM?officeCache():null;const r=await officePut(CODE,pin,d);if(ADM)officeCachePut(keep); /* 이 PC에 보관된 우리 사무소 값은 그대로 */$('#save').disabled=false;
  if(r.ok){$('#msg').textContent='저장했습니다. 이 사무소의 모든 PC에 반영됩니다(각 PC에서 검수 화면을 새로 열 때, 1분 안쪽).';$('#p1').value=$('#p2').value=$('#pc').value='';const wasNew=MODE==='create';setMode('edit');if(ADM){$('#msg').textContent='저장했습니다.';admDone(wasNew?pin:'');}}
  else $('#msg').textContent=ERR[r.err]||('저장하지 못했습니다('+r.err+').');});
$('#chgGo').addEventListener('click',async()=>{const a=$('#c0').value,b=$('#c1').value,c=$('#c2').value;
  if(!a||b.length<4||b!==c){$('#chgMsg').textContent='지금 비밀번호와, 4자 이상 새 비밀번호를 두 번 같게 넣으세요.';return;}
  $('#chgMsg').textContent='바꾸는 중…';const r=await officePut(CODE,a,read(),b);
  $('#chgMsg').textContent=r.ok?'비밀번호를 바꿨습니다.':(ERR[r.err]||('바꾸지 못했습니다('+r.err+').'));if(r.ok)$('#c0').value=$('#c1').value=$('#c2').value='';});
(async()=>{
  ADM=admTake();
  if(ADM){document.title='고객 회사 정보 넣기 · 매물광고 검수';$('#ttl').textContent='고객 회사 정보 넣기';$('#ttl2').textContent=ADM.name||'';$('#chgBox').style.display='none';
    document.querySelector('.note').innerHTML='<b>'+String(ADM.name||'고객').replace(/[&<>"]/g,'')+'</b>의 등록증과 직원 명단을 보고 대신 넣는 화면입니다. 저장하면 이 사무소의 모든 PC에 저절로 들어갑니다. 직원 이름·전화번호는 <b>고객 동의를 받은 것만</b> 넣으세요.';
    /* 인증키 칸은 접어 둠 — 디테일랩 키가 자동으로 가므로 보통 비워 둠 */
    const dt=document.createElement('details');dt.className='full';dt.innerHTML='<summary class="sm" style="white-space:nowrap">자기 인증키를 쓰는 사무소만 (보통 비워 둠)</summary>';$('#bxBld').before(dt);$('#bxBld').style.marginTop='10px';$('#bxVw').style.marginTop='14px';dt.append($('#bxBld'),$('#bxVw'));
    if(!ADM.code){status('관리 화면의 [회사 정보 대신 넣기]를 다시 눌러 주세요.',true);return;}
    await load();
    /* 업체 홈 주소 칸은 고른 업체만(값이 있으면 그대로 보임) */
    const HM={oSv:'부동산써브',oFos:'부동산포스',oDa:'산업부동산'};const hm=()=>{for(const [i,n] of Object.entries(HM))$('#'+i).closest('.full').hidden=!$('#'+i).value&&!document.querySelector('.cp[value="'+n+'"]').checked;};
    $('#cpsBox').addEventListener('change',hm);hm();return;}
  if(await checkUpdate())return;
  const hasExt=await waitExt(1500);
  /* 확장 2.5.3부터는 검수기 설정의 회사 기준값이 모든 PC 공통 — 이 화면 대신 설정으로 안내(설정이 여러 곳에 있지 않게) */
  if(hasExt&&!verLt(EXT.version,'2.5.3')){$('#off').hidden=false;$('#off').innerHTML='<b>회사 기준값은 이제 검수기 설정에서 고칩니다.</b> 검수기 아이콘 → <b>설정</b>의 회사 기준값에서 저장하면 모든 PC에 반영됩니다. <button type="button" class="pri" id="goOpt" style="white-space:nowrap;margin-left:6px">설정 열기</button>';$('#goOpt').addEventListener('click',()=>openOptions());document.querySelector('.note').hidden=true;return;}
  const cfg=await loadConfig();CO=cfg.company||{};
  const block=await licGate(CO,()=>{load();});
  if(!block)load();
})();
}
