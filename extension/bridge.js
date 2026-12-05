/* 웹 검수 화면(balpum79-code.github.io/balpum)과 확장 프로그램을 잇는 연결부 */
(function(){
  const V=chrome.runtime.getManifest().version;
  const hello=()=>window.postMessage({src:'balpum-ext',type:'hello',version:V},location.origin);
  window.addEventListener('message',e=>{
    if(e.source!==window||!e.data||e.data.src!=='balpum-app')return;
    const d=e.data;
    if(d.type==='ping'){hello();return;}
    if(!d.id)return;
    try{chrome.runtime.sendMessage({bridge:true,type:d.type,payload:d.payload},r=>{
      const err=chrome.runtime.lastError;
      window.postMessage({src:'balpum-ext',id:d.id,ok:!err&&r&&r.ok,data:r&&r.data,error:err?'EXT':(r&&r.error)},location.origin);
    });}catch(ex){window.postMessage({src:'balpum-ext',id:d.id,ok:false,error:'EXT_RELOAD'},location.origin);}
  });
  hello();
})();
