/* 점검 기록(이 PC) → 월별 점검 보고서(엑셀)
   한 건 검수와 일괄 점검 결과를 이 PC 브라우저에 쌓아 두고(최근 6,000건), 달마다 엑셀로 받는다.
   과태료 사전통지 때 "평소 광고를 점검해 왔다"는 자료로 쓸 수 있게 날짜·매물·결과·주요 지적·검수자를 남긴다.
   광고 원문이나 회사 정보는 남기지 않는다. */
const LOG_MAX=6000;
const PLATN={bank:'부동산뱅크',nv:'네이버부동산',sv:'부동산써브',fos:'부동산포스',mk:'이실장(매경)',dg:'당근',page:'화면 검수'};
function platOf(site,x){const id=(site&&site.id)||'bank';if(id==='naver')return x&&x.plat==='nv'?'nv':'page';if(id==='serve')return 'sv';if(id==='daangn')return 'dg';if(id==='bank'||id==='fos'||id==='mk')return id;return 'page';}
function logGet(){const a=LS.get('log',[]);return Array.isArray(a)?a:[];}
function logAdd(e){try{const a=logGet();const t=Date.now();const it={t,no:String(e.no||''),k:e.k||'bank',ti:String(e.ti||'').slice(0,50),v:+e.v||0,w:+e.w||0,r:+e.r||0,by:String(e.by||'').slice(0,20),s:e.s||'one',top:(e.top||[]).slice(0,3).map(s=>String(s).slice(0,70))};
  /* 같은 매물을 1분 안에 다시 검수하면(새로고침 등) 한 줄로 */
  const last=a[a.length-1];if(last&&last.no===it.no&&last.k===it.k&&t-last.t<60000)a.pop();
  a.push(it);while(a.length>LOG_MAX)a.shift();LS.set('log',a);}catch(x){}}
const ymOf=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');};
function logMonths(){const s=new Set(logGet().map(e=>ymOf(e.t)));return [...s].sort().reverse();}
function reportRows(ym){const p=n=>String(n).padStart(2,'0');const L=logGet().filter(e=>ymOf(e.t)===ym);
  const head=['점검 일시','구분','플랫폼','매물번호','매물','결과','위반','위반 소지','권고','주요 지적','검수자'].map(h=>({v:h,s:'head'}));
  const rows=L.map(e=>{const d=new Date(e.t);const k=e.v?'v':e.w?'w':'ok';
    return [d.getFullYear()+'.'+p(d.getMonth()+1)+'.'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes()),e.s==='batch'?'일괄 점검':'한 건 검수',PLATN[e.k]||e.k,{v:+e.no||e.no,s:'num'},e.ti||'',
      {v:e.v?'위반':e.w?'확인 필요':'통과',s:k},{v:e.v,s:'num'},{v:e.w,s:'num'},{v:e.r,s:'num'},{v:(e.top||[]).join('\n'),s:'wrap'},e.by||''];});
  const n=L.length,nv=L.filter(e=>e.v).length,nw=L.filter(e=>!e.v&&e.w).length,ns=new Set(L.map(e=>e.k+':'+e.no)).size;
  return {rows:[head,...rows],n,nv,nw,ns};}
function reportXlsx(ym,office){const R=reportRows(ym);const [y,m]=ym.split('-');
  const top=[[{v:(office?office+' ':'')+'매물광고 점검 기록 '+y+'년 '+(+m)+'월',s:'head'}],
    ['점검 '+R.n+'회 · 매물 '+R.ns+'건 · 위반 '+R.nv+'회 · 확인 필요 '+R.nw+'회'],
    ['부동산 매물광고 검수기로 이 PC에서 점검한 기록입니다. 자동 검수 결과는 참고용이며 법적 적합성을 보증하지 않습니다.'],[]];
  return makeXlsx({sheet:y+'년 '+(+m)+'월',title:'매물광고 점검 기록 '+ym,rows:top.concat(R.rows),cols:[17,10,13,13,30,10,7,9,7,60,10],freeze:0,filter:false});}
function reportDownload(ym,office){const blob=reportXlsx(ym,office);const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='매물광고_점검기록_'+ym+'.xlsx';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}
/* 보고서 칸 그리기: <select id=repYm> <button id=repGo> <span id=repMsg> */
function reportUI(getOffice){const sel=document.getElementById('repYm'),go=document.getElementById('repGo'),msg=document.getElementById('repMsg');if(!sel||!go)return;
  const fill=()=>{const ms=logMonths();const cur=sel.value;sel.innerHTML=ms.length?ms.map(m=>'<option value="'+m+'">'+m.replace('-','년 ')+'월</option>').join(''):'<option value="">기록 없음</option>';if(ms.includes(cur))sel.value=cur;go.disabled=!ms.length;
    if(msg){const R=ms.length?reportRows(sel.value):null;msg.textContent=R?'점검 '+R.n+'회 · 매물 '+R.ns+'건':'';}};
  sel.addEventListener('change',fill);go.addEventListener('click',()=>{if(sel.value)reportDownload(sel.value,getOffice?getOffice():'');});
  const clr=document.getElementById('repClr');if(clr){let armed=0;clr.addEventListener('click',()=>{if(!armed){armed=1;clr.textContent='한 번 더 누르면 이 PC의 점검 기록을 모두 지웁니다';setTimeout(()=>{armed=0;clr.textContent='점검 기록 지우기';},4000);return;}armed=0;LS.set('log',[]);clr.textContent='점검 기록 지우기';fill();});}
  fill();return fill;}
if(typeof module!=='undefined')module.exports={logAdd,logGet,logMonths,reportRows,platOf,ymOf};
