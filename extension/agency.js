/* 부동산뱅크 중개회원 관리자 > 매물관리 화면 — "광고 일괄 점검(대표)" 버튼 */
(async function(){
  if(document.getElementById('balpum-batch'))return;
  const st=await new Promise(r=>{try{chrome.storage.local.get(['boss','lock','licBatch'],x=>r(x||{}));}catch(e){r({});}});
  if(!st.boss||!st.lock||!st.licBatch)return; /* 대표 PC + 일괄 점검이 켜진 사용 코드일 때만 상자를 띄움 */
  /* 일괄 점검 중 확장 프로그램이 물으면, 그 매물의 수정 화면을 읽기만 해서(GET, 저장·수정 단추는 누르지 않음) 공개 화면에 안 나오는 칸을 돌려줌 (2.6.0) */
  let lastRead=0;
  chrome.runtime.onMessage.addListener((m,sender,send)=>{
    if(!m||!m.readEdit||sender.tab)return;const no=String(m.readEdit.no||'').replace(/\D/g,''),gbn=String(m.readEdit.gbn||'');
    if(!/^\d{6,12}$/.test(no)||!/^[A-Z]{2}$/.test(gbn)){send({ok:false});return;}
    (async()=>{const wait=1500-(Date.now()-lastRead);if(wait>0)await new Promise(r=>setTimeout(r,wait));lastRead=Date.now();
      const doc=await fetchDoc('/novo-agency/view/offerings/OfferingsRegister.neo?offerings_cd='+no+'&offerings_gbn='+gbn+'&page=1&call_gbn=naver_list&write_gbn=MOD');
      const f={};
      for(const th of doc.querySelectorAll('th')){const lab=th.textContent.replace(/필수/g,'').replace(/\s+/g,' ').trim();const k=/욕실|화장실/.test(lab)?'bath':/주차\s*가능/.test(lab)?'parkOk':/세대\s*당\s*주차/.test(lab)?'parkPer':/주차/.test(lab)?'park':/위반\s*건축물/.test(lab)?'viol':'';if(!k||f[k])continue;
        const td=th.nextElementSibling;if(!td)continue;const vs=[];
        for(const el of td.querySelectorAll('input,select')){
          if(el.tagName==='SELECT'){const o=[...el.options].find(o=>o.selected||o.hasAttribute('selected'));if(o&&o.value)vs.push(o.textContent.trim());continue;}
          if(/radio|checkbox/.test(el.type)){if(el.checked||el.hasAttribute('checked')){const lb=(el.id&&doc.querySelector('label[for="'+el.id+'"]'))||el.nextSibling;const tx=String((lb&&lb.textContent)||'').trim();if(tx)vs.push(tx.slice(0,20));}continue;}
          if(el.type==='text'||el.type==='number'){const v=String(el.getAttribute('value')||'').trim();if(v){const u=String((el.nextSibling&&el.nextSibling.textContent)||'').trim().slice(0,2);vs.push(v+(/^[대개]/.test(u)?u[0]:''));}}}
        if(vs.length)f[k]=vs.join(' ').slice(0,40);}
      /* 소재지 지번(2.6.1): 상가·단독은 공개 화면에 지번이 안 나와 건축물대장을 못 찾음 — 수정 화면의 지번·법정동코드를 함께 돌려줌 */
      {const iv=n=>{const el=doc.querySelector('input[name="'+n+'"]');return el?String(el.getAttribute('value')||'').trim():'';};
        const n1=iv('house_no1'),n2=iv('house_no2'),ty=iv('house_type'),dc=(iv('dong_cd').match(/^\d{10}/)||[''])[0];
        if(/^\d{1,4}$/.test(n1)&&!/^Y$/i.test(iv('is_virtual_addr'))){f.jibun=(ty==='M'?'산 ':'')+n1+(/^\d{1,4}$/.test(n2)&&n2!=='0'?'-'+n2:'');if(dc)f.bjd=dc;const ri=iv('ri_nm');if(ri)f.ri=ri.slice(0,20);const dt=iv('detail_addr');if(dt)f.dtl=dt.slice(0,60);}}
      return f;})().then(f=>send({ok:true,f})).catch(()=>send({ok:false}));
    return true;});
  const findTable=doc=>[...doc.querySelectorAll('table')].find(t=>/매물번호/.test(t.textContent)&&/진행상황/.test(t.textContent));
  function parseRows(doc){
    const tbl=findTable(doc);if(!tbl)return [];
    const head=[...tbl.querySelectorAll('thead th, tr:first-child th')].map(th=>th.textContent.replace(/\s+/g,''));
    const idx=k=>head.findIndex(h=>h.startsWith(k));
    const iNo=idx('매물번호'),iDeal=idx('거래'),iKind=idx('물건종류'),iAddr=idx('소재지'),iName=idx('매물명'),iDet=idx('매물상세'),iSt=idx('진행상황');
    const out=[];
    for(const tr of tbl.querySelectorAll('tbody tr')){
      const tds=[...tr.children];if(tds.length<5)continue;
      const cell=i=>i>=0&&tds[i]?tds[i].textContent.replace(/\s+/g,' ').trim():'';
      const m=(cell(iNo)||tr.textContent).match(/\b(1\d{8})\b/);if(!m)continue;
      const st=cell(iSt);
      out.push({no:m[1],deal:cell(iDeal),kind:cell(iKind),addr:cell(iAddr),name:cell(iName),detail:cell(iDet),status:st,live:/서비스중/.test(st)}); /* detail: 매물상세(동·층·호) — 당근 주소와 맞춰 같은 매물 찾기 */
    }
    return out;
  }
  function pageBase(){
    const a=[...document.querySelectorAll('a[href*="NaverOfferingsList.neo"]')].map(x=>x.href).find(h=>/[?&]page=\d+/.test(h));
    return a||null;
  }
  async function fetchDoc(url){
    const r=await fetch(url,{credentials:'include'});const buf=await r.arrayBuffer();
    let cs=(r.headers.get('content-type')||'').match(/charset=([\w-]+)/i);cs=cs?cs[1]:(document.characterSet||'utf-8');
    let html;try{html=new TextDecoder(cs).decode(buf);}catch(e){html=new TextDecoder('utf-8').decode(buf);}
    return new DOMParser().parseFromString(html,'text/html');
  }
  const box=document.createElement('div');box.id='balpum-batch';
  box.style.cssText='position:fixed;right:18px;bottom:18px;z-index:2147483647;width:300px;padding:14px;border-radius:14px;border:3px solid #0b0c0c;background:#b8f5d0;color:#0b0c0c;font:14px/1.5 "Malgun Gothic","Apple SD Gothic Neo",sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.25)';
  box.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:16px">광고 일괄 점검 (대표)</b><button type="button" data-x style="border:0;background:none;font-size:18px;cursor:pointer">×</button></div>'+
    '<div style="margin:6px 0">서비스중인 매물만 부동산뱅크 화면 그대로 검수합니다. 부동산뱅크 차단을 피하려고 매물 사이 간격을 두어 50건에 약 10분 걸립니다.</div>'+
    '<input type="password" inputmode="numeric" data-pin placeholder="대표 비밀번호" style="width:100%;box-sizing:border-box;padding:8px;border:2px solid #0b0c0c;border-radius:8px;margin:4px 0">'+
    '<div style="display:flex;gap:6px;margin-top:4px"><button type="button" data-one style="flex:1;padding:8px;border-radius:8px;border:2px solid #0b0c0c;background:#fff;font-weight:700;cursor:pointer">이 화면 매물</button><button type="button" data-all style="flex:1;padding:8px;border-radius:8px;border:2px solid #0b0c0c;background:#0b0c0c;color:#fff;font-weight:700;cursor:pointer">전체 페이지</button></div>'+
    '<div data-msg style="margin-top:8px;font-weight:700"></div>';
  document.body.appendChild(box);
  const msg=t=>{box.querySelector('[data-msg]').textContent=t;};
  box.querySelector('[data-x]').addEventListener('click',()=>box.remove());
  async function start(all){
    const pin=box.querySelector('[data-pin]').value.trim();
    msg('매물 목록을 모으는 중…');
    let rows=parseRows(document);
    if(all){const base=pageBase();if(base){const acc=[],seenNo=new Set();
      for(let p=1;p<=40;p++){msg('목록 '+p+'쪽 읽는 중…');let got=[];
        try{got=parseRows(await fetchDoc(base.replace(/([?&]page=)\d+/,'$1'+p)));}catch(e){break;}
        const fresh=got.filter(r=>!seenNo.has(r.no));if(!fresh.length)break;
        fresh.forEach(r=>{seenNo.add(r.no);acc.push(r);});await new Promise(r=>setTimeout(r,700));}
      if(acc.length)rows=acc;}}
    const seen=new Set();const items=rows.filter(r=>r.live&&!seen.has(r.no)&&seen.add(r.no));
    if(!items.length){msg('서비스중인 매물을 찾지 못했습니다.');return;}
    try{chrome.runtime.sendMessage({batchStart:{items,at:Date.now()},pin},r=>{
      if(chrome.runtime.lastError){msg('검수기를 새로고침(chrome://extensions)한 뒤 다시 눌러 주세요.');return;}
      if(r&&r.ok)msg(items.length+'건 점검을 새 탭에서 시작했습니다.');
      else msg(r&&r.error==='NOLOCK'?'먼저 검수기 설정에서 대표 비밀번호를 정하세요.':r&&r.error==='PIN'?'대표 비밀번호가 맞지 않습니다.':'시작하지 못했습니다.');
    });}catch(e){msg('검수기를 새로고침(chrome://extensions)한 뒤 다시 눌러 주세요.');}
  }
  box.querySelector('[data-one]').addEventListener('click',()=>start(false));
  box.querySelector('[data-all]').addEventListener('click',()=>start(true));
})();
