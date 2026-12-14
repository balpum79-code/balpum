/* 검수기가 화면을 읽으려고 연 창에서만: 매물 화면 대신 "매물광고 검수 중입니다"를 보여 줌(2.5.0). 사람이 직접 연 창에는 아무것도 하지 않음 */
(()=>{try{chrome.runtime.sendMessage({reader:true},r=>{if(chrome.runtime.lastError||!r||!r.yes)return;
  const show=()=>{if(document.getElementById('__balpum_ov'))return;const root=document.documentElement;if(!root)return;
    const d=document.createElement('div');d.id='__balpum_ov';d.setAttribute('data-m',r.msg||'');
    const st=document.createElement('style');st.textContent='#__balpum_ov{position:fixed;inset:0;z-index:2147483647;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:24px;text-align:center;font-family:system-ui,"Malgun Gothic",sans-serif;color:#1f2937;cursor:progress}#__balpum_ov::before{content:"매물광고 검수 중입니다";font-size:28px;font-weight:800}#__balpum_ov::after{content:attr(data-m);font-size:16px;color:#6b7280;max-width:32em;line-height:1.6}';
    d.appendChild(st);root.appendChild(d);};
  show();const mo=new MutationObserver(show);if(document.documentElement)mo.observe(document.documentElement,{childList:true});setTimeout(()=>mo.disconnect(),180000);});}catch(e){}})();
