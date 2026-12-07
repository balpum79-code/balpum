{
const $=s=>document.querySelector(s);
const H=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const RULE_NAMES={A:'사무소 명시',B:'매물 명시',C:'부당광고 표현',D:'광고 안 불일치'};
const rev={};for(const [r,ids] of Object.entries(RULE_KB))for(const id of ids)(rev[id]=rev[id]||[]).push(r);
let kind='all';
function draw(){
  const q=$('#q').value.trim().toLowerCase();
  const xs=KB.filter(e=>(kind==='all'||e.k===kind)&&(!q||(e.t+' '+e.d+' '+e.g+' '+(e.x||'')).toLowerCase().includes(q)));
  $('#cnt').textContent='전체 '+KB.length+'건'+(xs.length!==KB.length?' 중 '+xs.length+'건 표시':'')+'.';
  let h='';
  for(const [k,name] of Object.entries(KB_KINDS)){const ys=xs.filter(e=>e.k===k);if(!ys.length)continue;
    h+='<h2>'+H(name)+' <span class="mut sm">'+ys.length+'</span></h2><ul class="kbl">'+ys.map(e=>{
      const rs=(rev[e.id]||[]);const grp=[...new Set(rs.map(r=>RULE_NAMES[r[0]]))].join('·');
      return '<li><b>'+H(e.t)+'</b> <span class="mut sm">'+H(e.d||'')+'</span><span class="g">'+H(e.g)+'</span>'+(e.x?'<span class="x">⚠ '+H(e.x)+'</span>':'')+(rs.length?'<span class="rules">연결 규칙: '+H(rs.join(', '))+(grp?' ('+H(grp)+')':'')+'</span>':'')+(e.u?'<a href="'+H(e.u)+'" target="_blank" rel="noopener">원문 보기</a>':'')+'</li>';}).join('')+'</ul>';}
  $('#list').innerHTML=h||'<p>찾는 자료가 없습니다.</p>';
}
$('#kinds').innerHTML='<button type="button" data-k="all" aria-pressed="true">전체</button>'+Object.entries(KB_KINDS).filter(([k])=>KB.some(e=>e.k===k)).map(([k,n])=>'<button type="button" data-k="'+k+'" aria-pressed="false">'+H(n)+'</button>').join('');
$('#kinds').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;kind=b.dataset.k;document.querySelectorAll('#kinds button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));draw();});
$('#q').addEventListener('input',draw);
draw();
}
