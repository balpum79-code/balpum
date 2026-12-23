/* 사무소 설정 화면(office.html) — 대표가 회사 기준값을 저장소에 저장 → 같은 사용 코드의 모든 PC에 반영 (office.js) */
{
const $=s=>document.querySelector(s);
const ADS=['부동산뱅크','부동산써브','부동산포스','이실장(매경)','산업부동산'];
const ALIAS={'이실장':'이실장(매경)','매경부동산':'이실장(매경)','매경':'이실장(매경)'};
const F={oName:'name',oCeo:'ceo',oReg:'regno',oPh:'phones',oAddr:'addr',oAg:'agents',oAs:'assistants',oDg:'daangn',oSv:'serve',oFos:'fos',oDa:'daara',oBld:'bldKey',oVw:'vwKey'};
let CO={},CODE='',MODE='',NAVER='';
function status(t,err){const s=$('#status');s.textContent=t||'';s.classList.toggle('err',!!err);}
$('#cpsBox').innerHTML=ADS.map((n,i)=>'<label><input type="checkbox" class="cp" value="'+n+'" id="cp'+i+'"> '+n+'</label>').join('');
function cpsList(raw){raw=String(raw||'').trim();if(raw==='-')return [];return [...new Set(raw.split(/[,，]/).map(x=>x.trim()).filter(x=>x&&x!=='-').map(x=>ALIAS[x]||x))];}
const PE={ag:peInit($('#oAg')),as:peInit($('#oAs'),{phoneOptional:true})}; /* 이름·번호 따로(2.6.138) */
async function keyFolds(){const m=(typeof LS!=='undefined'&&LS.get('keyOk',{}))||{};for(const [id,k] of [['oBld','bld'],['oVw','vw']]){const inp=$('#'+id);const h=await keyHash(inp.value);keyFold(inp,h&&m[k]&&m[k].h===h?m[k]:null);}}
function fill(d){for(const [id,k] of Object.entries(F))$('#'+id).value=d[k]||'';setTimeout(()=>{PE.ag.load();PE.as.load();keyFolds();},0);
  const v=cpsList(d.cps);document.querySelectorAll('.cp').forEach(c=>{c.checked=v.includes(c.value);});$('#cpsEtc').value=v.filter(x=>!ADS.includes(x)).join(', ');NAVER=d.naver||'';
  /* 브이월드 키: 저장된 값이 없으면 이 PC에 넣어 둔 키를 불러와 보여 줌(저장하면 모든 PC에 적용) */
  if(!d.vwKey){let pc='';try{pc=JSON.parse(localStorage.getItem('balpum.vwKey')||'""')||'';}catch(e){}if(pc){$('#oVw').value=pc;$('#vwHint').insertAdjacentHTML('afterbegin','<b>이 PC에 넣어 둔 키를 불러왔습니다 — 저장하면 모든 PC에 적용됩니다.</b> ');}}}
function read(){const o={};for(const [id,k] of Object.entries(F))o[k]=$('#'+id).value.trim();
  const v=[...document.querySelectorAll('.cp:checked')].map(c=>c.value).concat($('#cpsEtc').value.split(/[,，]/).map(x=>x.trim()).filter(x=>x&&x!=='-'));o.cps=v.length?[...new Set(v)].join(','):'-';
  o.daangn=(o.daangn.match(/biz-profiles\/(\d+)/)||o.daangn.match(/^(\d{3,10})$/)||[])[1]||'';
  o.serve=(o.serve.replace(/^https?:\/\//,'').match(/^([\w-]{3,40})\.serve\.co\.kr/)||o.serve.match(/[?&]bi=([\w-]{3,40})/)||o.serve.match(/^([\w-]{3,40})$/)||[])[1]||'';if(o.serve==='www')o.serve='';
  o.fos=(o.fos.match(/sale_list_agency\.php\?\S*?PK_ID=(\d{2,9})/i)||o.fos.match(/^(\d{2,9})$/)||[])[1]||'';
  o.daara=(o.daara.match(/land\.daara\.co\.kr\/article\/list\.php\?\S*?user_id=([A-Za-z0-9_.\-]{2,40})/i)||o.daara.match(/^([A-Za-z0-9_.\-]{2,40})$/)||[])[1]||'';
  o.bldKey=o.bldKey.replace(/\s+/g,'');o.vwKey=o.vwKey.replace(/\s+/g,'').toUpperCase();o.naver=NAVER;return o;}
const ERR={AUTH:'사무소 설정 비밀번호가 맞지 않습니다.',LOCKED:'비밀번호를 여러 번 틀려 1시간 동안 저장할 수 없습니다.',NET:'저장소에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.',OFF:'사무소 설정 자동 반영이 아직 꺼져 있습니다.',BLOB:'내용이 너무 깁니다.'};
function setMode(m){MODE=m;$('#pinNew').hidden=$('#pinNew2').hidden=m!=='create';$('#pinCur').hidden=$('#chgBox').hidden=m!=='edit';
  $('#pinHelp').textContent=m==='create'?'이 사무소 설정을 처음 저장합니다. 앞으로 바꿀 때 쓸 비밀번호를 정하세요(직원에게 알려 주지 마세요).':'저장된 사무소 설정이 있습니다. 바꾸려면 사무소 설정 비밀번호를 넣고 저장하세요.';}
async function load(){
  CODE=licCode(CO);if(!CODE){status('사용 코드를 먼저 넣어 주세요.',true);return;}
  if(!officeOn()){$('#off').hidden=false;status('');return;}
  status('저장된 사무소 설정을 불러오는 중…');const r=await officeGet(CODE,10000);
  if(r.data){fill(r.data);setMode('edit');status('');}
  else if(r.none){fill(CO);setMode('create');status('');$('#msg').textContent=String(CO.name||'').trim()?'이 PC의 확장 프로그램 설정값을 불러왔습니다. 확인한 뒤 저장하세요.':'';}
  else{status('사무소 설정을 불러오지 못했습니다('+(r.err||'오류')+'). 잠시 뒤 새로고침해 주세요.',true);return;}
  $('#of').hidden=false;}
$('#of').addEventListener('submit',async e=>{e.preventDefault();const d=read();
  if(!d.name){$('#msg').textContent='중개사무소 명칭을 넣어 주세요.';$('#oName').focus();return;}
  if(d.vwKey&&!/^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/.test(d.vwKey)){$('#msg').textContent='브이월드 인증키 모양(1A2B3C4D-…-…-…-…)이 아닙니다. 다시 확인해 주세요.';$('#oVw').focus();return;}
  let pin='';if(MODE==='create'){const a=$('#p1').value,b=$('#p2').value;if(a.length<4){$('#msg').textContent='비밀번호는 4자 이상으로 정하세요.';$('#p1').focus();return;}if(a!==b){$('#msg').textContent='두 번 넣은 비밀번호가 다릅니다.';return;}pin=a;}
  else{pin=$('#pc').value;if(!pin){$('#msg').textContent='사무소 설정 비밀번호를 넣어 주세요.';$('#pc').focus();return;}}
  $('#save').disabled=true;$('#msg').textContent='저장하는 중… (저장소가 쉬고 있었으면 20초쯤 걸릴 수 있습니다)';
  const r=await officePut(CODE,pin,d);$('#save').disabled=false;
  if(r.ok){$('#msg').textContent='저장했습니다. 이 사무소의 모든 PC에 반영됩니다(각 PC에서 검수 화면을 새로 열 때, 1분 안쪽).';$('#p1').value=$('#p2').value=$('#pc').value='';setMode('edit');}
  else $('#msg').textContent=ERR[r.err]||('저장하지 못했습니다('+r.err+').');});
$('#chgGo').addEventListener('click',async()=>{const a=$('#c0').value,b=$('#c1').value,c=$('#c2').value;
  if(!a||b.length<4||b!==c){$('#chgMsg').textContent='지금 비밀번호와, 4자 이상 새 비밀번호를 두 번 같게 넣으세요.';return;}
  $('#chgMsg').textContent='바꾸는 중…';const r=await officePut(CODE,a,read(),b);
  $('#chgMsg').textContent=r.ok?'비밀번호를 바꿨습니다.':(ERR[r.err]||('바꾸지 못했습니다('+r.err+').'));if(r.ok)$('#c0').value=$('#c1').value=$('#c2').value='';});
(async()=>{
  if(await checkUpdate())return;
  const hasExt=await waitExt(1500);
  /* 확장 2.5.3부터는 검수기 설정의 회사 기준값이 모든 PC 공통 — 이 화면 대신 설정으로 안내(설정이 여러 곳에 있지 않게) */
  if(hasExt&&!verLt(EXT.version,'2.5.3')){$('#off').hidden=false;$('#off').innerHTML='<b>회사 기준값은 이제 검수기 설정에서 고칩니다.</b> 검수기 아이콘 → <b>설정</b>의 회사 기준값에서 저장하면 모든 PC에 반영됩니다. <button type="button" class="pri" id="goOpt" style="white-space:nowrap;margin-left:6px">설정 열기</button>';$('#goOpt').addEventListener('click',()=>openOptions());document.querySelector('.note').hidden=true;return;}
  const cfg=await loadConfig();CO=cfg.company||{};
  const block=await licGate(CO,()=>{load();});
  if(!block)load();
})();
}
