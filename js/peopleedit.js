/* 설정 화면 도우미 (2.6.138)
   1) 소속공인중개사·중개보조원 명단 — 이름·전화번호 칸을 따로 받음.
      저장 형식은 예전 그대로 "이름 010-1234-5678" 한 줄씩(숨긴 textarea) — 검수·다른 PC와 그대로 맞음.
      번호는 띄어쓰기·점(.)·붙여 쓰기를 모두 010-1234-5678 모양으로 맞춤.
   2) 인증키 칸 — 검수에서 실제로 작동한 키면 접어서 "작동 확인됨"만 보여 줌([바꾸기]로 펼침).
   사이트(js/peopleedit.js)와 확장 프로그램(extension/peopleedit.js)이 같은 파일을 씀. */
function peFmtPhone(s){
  const raw=String(s||'').trim();const d=raw.replace(/\D/g,'');
  if(/^02\d{7,8}$/.test(d))return d.length===9?d.replace(/^(02)(\d{3})(\d{4})$/,'$1-$2-$3'):d.replace(/^(02)(\d{4})(\d{4})$/,'$1-$2-$3');
  if(/^0\d{9,10}$/.test(d))return d.length===10?d.replace(/^(0\d{2})(\d{3})(\d{4})$/,'$1-$2-$3'):d.replace(/^(0\d{2})(\d{4})(\d{4})$/,'$1-$2-$3');
  if(/^1\d{7}$/.test(d))return d.replace(/^(\d{4})(\d{4})$/,'$1-$2');
  return raw;
}
function peParse(txt){
  return String(txt||'').split(/\n|,/).map(x=>x.trim()).filter(Boolean).map(x=>{
    const m=x.match(/0\d{1,2}[-.\s)]*\d{3,4}[-.\s]*\d{4}|1\d{3}[-.\s]*\d{4}/);const ph=m?m[0]:'';
    const nm=x.replace(ph,' ').replace(/[^가-힣A-Za-z\s]/g,' ').replace(/\s+/g,' ').trim();
    return {n:nm,p:ph?peFmtPhone(ph):''};});
}
function peSerialize(rows){return rows.filter(r=>r.n||r.p).map(r=>(String(r.n||'').trim()+' '+peFmtPhone(r.p)).trim()).join('\n');}
/* ta: 기존 textarea(숨겨서 저장용으로만 씀) */
function peInit(ta,opt){
  opt=opt||{};if(!ta)return {load(){}};
  const box=document.createElement('div');box.className='pe';ta.hidden=true;ta.parentNode.insertBefore(box,ta.nextSibling);
  const addBtn=document.createElement('button');addBtn.type='button';addBtn.className='peAdd';addBtn.textContent='+ 한 명 추가';box.appendChild(addBtn);
  const sync=()=>{const rows=[...box.querySelectorAll('.peRow')].map(r=>({n:r.querySelector('.peN').value,p:r.querySelector('.peP').value}));const v=peSerialize(rows);if(ta.value!==v){ta.value=v;ta.dispatchEvent(new Event('input',{bubbles:true}));ta.dispatchEvent(new Event('change',{bubbles:true}));}};
  const add=(r,focus)=>{
    const d=document.createElement('div');d.className='peRow';
    d.innerHTML='<input class="peN" placeholder="이름" autocomplete="off" aria-label="이름"><input class="peP" placeholder="'+(opt.phoneOptional?'전화번호(있으면)':'010-0000-0000')+'" inputmode="tel" autocomplete="off" aria-label="전화번호"><button type="button" class="peX" aria-label="이 줄 지우기" title="이 줄 지우기">×</button>';
    const n=d.querySelector('.peN'),p=d.querySelector('.peP');n.value=r?r.n:'';p.value=r?r.p:'';
    n.addEventListener('input',sync);p.addEventListener('input',sync);
    p.addEventListener('blur',()=>{p.value=peFmtPhone(p.value);sync();});
    d.querySelector('.peX').addEventListener('click',()=>{d.remove();if(!box.querySelector('.peRow'))add(null);sync();});
    box.insertBefore(d,addBtn);if(focus)n.focus();};
  addBtn.addEventListener('click',()=>add(null,true));
  const load=()=>{box.querySelectorAll('.peRow').forEach(r=>r.remove());const rs=peParse(ta.value);(rs.length?rs:[null]).forEach(r=>add(r));if(rs.length)ta.value=peSerialize(rs);}; /* 불러올 때 번호 모양도 맞춤(저장하면 그대로 반영) */
  load();return {load};
}
/* 인증키 접기 — inp: 키 입력칸, ok: {at}이면 작동 확인된 키 */
function keyFold(inp,ok){
  if(!inp)return;const wrap=inp.parentNode;let f=wrap.querySelector('.kfold');
  const hide=on=>{[...wrap.children].forEach(c=>{if(c.tagName!=='LABEL'&&!c.classList.contains('kfold'))c.hidden=on;});};
  if(!ok||!String(inp.value||'').trim()){if(f)f.remove();hide(false);return;}
  if(!f){f=document.createElement('div');f.className='kfold';wrap.appendChild(f);}
  const d=ok.at?new Date(ok.at):null;
  f.innerHTML='<span class="kok">✓ 작동 확인됨</span><span class="sm mut">'+(d?' '+(d.getMonth()+1)+'.'+d.getDate()+' 검수에서':'')+'</span><button type="button" class="kchg">바꾸기</button>';
  hide(true);f.hidden=false;
  f.querySelector('.kchg').addEventListener('click',()=>{f.remove();hide(false);inp.focus();});
}
async function keyHash(k){k=String(k||'').trim();if(!k)return '';try{const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('balpum-key|'+k));return [...new Uint8Array(h)].slice(0,8).map(b=>b.toString(16).padStart(2,'0')).join('');}catch(e){return '';}}
if(typeof module!=='undefined')module.exports={peFmtPhone,peParse,peSerialize,keyHash};
