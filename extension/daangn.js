/* 당근부동산 중개소 프로필 화면 — 검수기가 요청할 때만 매물 목록을 읽어 돌려줍니다(읽기만, 누르지 않음) */
(function(){
  if(window.__balpumDg)return;window.__balpumDg=true;
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const cards=()=>document.querySelectorAll('[data-guide-entity^="article:"]');
  async function collect(){
    for(let i=0;i<60&&!cards().length;i++)await sleep(250);
    if(!cards().length)throw new Error('NOCARDS');
    let sc=cards()[0];while(sc&&!(sc.scrollHeight>sc.clientHeight+20&&/(auto|scroll)/.test(getComputedStyle(sc).overflowY)))sc=sc.parentElement;
    let last=-1,stable=0;const t0=Date.now();
    while(Date.now()-t0<100000){
      const n=cards().length;if(n===last){if(++stable>=5)break;}else{stable=0;last=n;}
      if(sc)sc.scrollTop=sc.scrollHeight;else window.scrollTo(0,document.documentElement.scrollHeight);
      await sleep(800);
    }
    const out=[],seen=new Set();
    for(const c of cards()){const id=((c.getAttribute('data-guide-entity')||'').match(/article:(\d+)/)||[])[1];if(!id||seen.has(id))continue;seen.add(id);
      out.push({id,t:(c.innerText||c.textContent||'').replace(/\s*\n\s*/g,'\n').trim().slice(0,300)});}
    return out;
  }
  chrome.runtime.onMessage.addListener((m,sender,send)=>{
    if(!m||!m.dgCollect)return;
    collect().then(items=>send({ok:true,items})).catch(e=>send({ok:false,error:(e&&e.message)||'ERR'}));
    return true;
  });
})();
