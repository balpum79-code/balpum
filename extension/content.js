/* 부동산뱅크 매물 상세화면에 "광고 검수" 버튼 — 지금 보이는 화면을 그대로 검수기로 보냄 */
(function(){
  if(document.getElementById('balpum-check-btn'))return;
  const t=(document.querySelector('.mmc_dt_title')||document.body).textContent||'';
  const m=t.match(/매물번호\s*:\s*(\d{6,12})/);if(!m)return;
  const no=m[1];
  const b=document.createElement('button');
  b.id='balpum-check-btn';b.type='button';b.textContent='광고 검수';
  b.title='부동산 매물광고 검수기로 이 매물('+no+')을 검수합니다';
  b.style.cssText='position:fixed;right:22px;bottom:22px;z-index:2147483647;padding:14px 22px;border-radius:999px;border:3px solid #c4211a;background:#b8f5d0;color:#0b0c0c;font:700 16px/1 "Malgun Gothic","Apple SD Gothic Neo",sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.25);cursor:pointer';
  b.addEventListener('click',()=>{
    try{
      const o={};o['stash_'+no]={html:document.documentElement.outerHTML,url:location.href,at:Date.now()};
      chrome.storage.local.set(o,()=>chrome.runtime.sendMessage({open:no}));
    }catch(e){alert('검수기를 새로고침(chrome://extensions)한 뒤 다시 눌러 주세요.');}
  });
  document.body.appendChild(b);
})();
