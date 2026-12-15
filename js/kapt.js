/* K-apt 항목별 관리비와 광고 포함 비목 대조 (2.6.64)
   - 국토교통부_공동주택 단지 목록제공 서비스(공공데이터포털 15057332) AptListService4/getLegaldongAptList4
     : 법정동코드(10자리) → 그 동의 K-apt 단지(kaptCode·kaptName)
   - 국토교통부_공동주택관리비(개별사용료)정보제공서비스(공공데이터포털 15059469) AptIndvdlzManageCostServiceV3
     : 단지코드·발생년월(YYYYMM) → 전기·수도·난방·급탕·가스 사용료(필드 끝 C=공용, P=전용)
   - 인증키: 건축물대장과 같은 공공데이터포털 일반 인증키(bldKey). 위 두 서비스 활용신청이 더 필요(자동승인).
   - 판단: 전용(P) 금액이 있으면 세대 사용료를 관리비로 함께 부과 → 광고 "포함 비목"에 있어야 함.
     전용 0원이면 세대가 따로 냄(도시가스·한전 직접 계약 등) → "포함"으로 적으면 사실과 다름.
     K-apt는 단지 전체 공개 자료라 세대마다 다를 수 있어 다르면 '확인 필요'(KP1·KP2).
     광고에 포함 비목이 아예 없는데 K-apt상 세대 사용료를 관리비로 받으면 명시사항 고시 제6조11호 나목 위반으로 올림(B11g). */
const KAPT_LIST='https://apis.data.go.kr/1613000/AptListService4/getLegaldongAptList4';
const KAPT_IND='https://apis.data.go.kr/1613000/AptIndvdlzManageCostServiceV3/';
/* [광고 비목 이름, 오퍼레이션, K-apt 이름] — 가스 오퍼레이션은 없으면(API12) 그냥 모름으로 둠 */
const KAPT_OPS=[['전기','getHsmpElectricityCostInfoV3','전기료'],['수도','getHsmpWaterCostInfoV3','수도료'],['난방','getHsmpHeatCostInfoV3','난방비'],['급탕','getHsmpHotWaterCostInfoV3','급탕비'],['가스','getHsmpGasRentalFeeInfoV3','가스사용료']];
const KAPT_LS=(typeof LS!=='undefined')?LS:{get:(k,d)=>d,set:()=>{}};
const KAPT_NUMRE=/^-?[\d,]+(?:\.\d+)?$/;

function kaptNorm(s){return String(s||'').replace(/\([^)]*\)/g,'').replace(/아파트|APT|주상복합|오피스텔|단지|[\s·.\-_,]/gi,'').toLowerCase();}
function kaptLcs(a,b){let best=0;const n=a.length,m=b.length;const d=new Array(m+1).fill(0);for(let i=1;i<=n;i++){let prev=0;for(let j=1;j<=m;j++){const t=d[j];d[j]=a[i-1]===b[j-1]?prev+1:0;if(d[j]>best)best=d[j];prev=t;}}return best;}
/* 이름 후보(광고 단지명·제목·대장 건물명)와 가장 잘 맞는 단지 하나. 애매하면 null */
function kaptPick(list,names){
  const ns=[...new Set(names.map(kaptNorm).filter(n=>n.length>=2))];if(!ns.length||!list.length)return null;
  const sc=list.map(it=>{const k=kaptNorm(it.kaptName);let s=0;if(!k)return {it,s};for(const n of ns){if(k===n)s=Math.max(s,1000);else if(n.includes(k)&&k.length>=3)s=Math.max(s,500+k.length);else if(k.includes(n)&&n.length>=3)s=Math.max(s,400+n.length);else{const l=kaptLcs(k,n);if(l>=4)s=Math.max(s,l*10);}}return {it,s};}).sort((a,b)=>b.s-a.s);
  if(!sc[0].s)return null;if(sc[1]&&sc[1].s===sc[0].s)return null;return sc[0].it;}
function kaptYms(ym){const out=[];const m=String(ym||'').match(/(\d{4})\D*(\d{1,2})/);if(m)out.push(m[1]+m[2].padStart(2,'0'));
  const d=new Date();for(let i=1;i<=7;i++){const t=new Date(d.getFullYear(),d.getMonth()-i,1);const s=t.getFullYear()+String(t.getMonth()+1).padStart(2,'0');if(!out.includes(s))out.push(s);}return out;}
/* 한 줄(item)의 금액: 끝이 C면 공용, P면 전용, 그 밖의 숫자는 합계로 */
function kaptSum(it){const r={c:0,p:0,o:0,hasP:false,known:false};if(!it)return r;
  for(const k in it){if(/^(kaptCode|kaptName|searchDate|pageNo|numOfRows|totalCount|resultCode|resultMsg|bjdCode)$/.test(k))continue;const v=it[k];if(v==null||v==='')continue;const s=String(v).trim();if(!KAPT_NUMRE.test(s))continue;const n=+s.replace(/,/g,'');r.known=true;
    if(/P$/.test(k)){r.p+=n;r.hasP=true;}else if(/C$/.test(k))r.c+=n;else r.o+=n;}
  return r;}
async function kaptGet(url,key){const j=await bldGetJson(url+(url.indexOf('?')<0?'?':'&')+'serviceKey='+encodeURIComponent(key)+'&_type=json',10000);return j;}

/* 단지 찾기 + 최근 공개 달의 개별사용료 */
async function kaptFetch(o,key){
  if(!key)return {off:true};if(!/^\d{10}$/.test(String(o.bjd||'')))return {err:'NOREG'};
  const lk='kaptL:'+o.bjd;let list=null;const lc=KAPT_LS.get(lk,null);if(lc&&Date.now()-lc.at<30*864e5)list=lc.l;
  if(!list){list=[];for(let p=1;p<=3;p++){const j=await kaptGet(KAPT_LIST+'?bjdCode='+o.bjd+'&numOfRows=100&pageNo='+p,key);const it=bldItems(j,v=>v&&v.kaptCode&&v.kaptName);list.push(...it.map(v=>({kaptCode:String(v.kaptCode),kaptName:String(v.kaptName)})));const tc=+(bldItems(j,v=>v&&v.totalCount!=null)[0]||{}).totalCount||0;if(!tc||p*100>=tc)break;}
    KAPT_LS.set(lk,{at:Date.now(),l:list});}
  if(!list.length)return {err:'NOAPT'};
  const pick=kaptPick(list,o.names||[]);if(!pick)return {err:'NOMATCH',names:(o.names||[]).filter(Boolean).slice(0,3),cands:list.map(v=>v.kaptName).slice(0,8)};
  const code=pick.kaptCode;const mk='kaptM:'+code;const known=KAPT_LS.get(mk,null);
  const yms=kaptYms(o.ym);if(known&&known.ym&&Date.now()-known.at<7*864e5&&!yms.includes(known.ym))yms.unshift(known.ym);else if(known&&known.ym&&Date.now()-known.at<7*864e5){yms.splice(yms.indexOf(known.ym),1);yms.unshift(known.ym);}
  let ym='',items=null;
  for(const y of yms){const ck='kaptI:'+code+':'+y;const c=KAPT_LS.get(ck,null);if(c&&Date.now()-c.at<30*864e5){ym=y;items=c.d;break;}
    /* 전기료로 그 달 자료가 있는지 먼저 봄 */
    const j=await kaptGet(KAPT_IND+KAPT_OPS[0][1]+'?kaptCode='+code+'&searchDate='+y,key);const e=kaptSum(bldItems(j,v=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).some(k=>/[CP]$/.test(k)))[0]);
    if(!e.known)continue;
    const d={전기:e};
    await Promise.all(KAPT_OPS.slice(1).map(async([n,op])=>{try{const jj=await kaptGet(KAPT_IND+op+'?kaptCode='+code+'&searchDate='+y,key);d[n]=kaptSum(bldItems(jj,v=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).some(k=>/[CP]$/.test(k)))[0]);}catch(err){d[n]={known:false,err:String(err&&err.message||err)};}}));
    ym=y;items=d;KAPT_LS.set(ck,{at:Date.now(),d});KAPT_LS.set(mk,{at:Date.now(),ym:y});break;}
  if(!items)return {err:'NODATA',code,name:pick.kaptName};
  return {code,name:pick.kaptName,ym,items,bjd:String(o.bjd)};
}
/* 세대 사용료를 관리비로 받는지: 전용(P)이 있으면 P, 없으면 합계 */
function kaptCharge(s){if(!s||!s.known)return null;const v=s.hasP?s.p:(s.c+s.p+s.o);return v>0;}
function kaptErrText(e){if(!e)return '';if(e==='NOMATCH')return '이 동의 K-apt 단지 중 이름이 맞는 단지를 찾지 못했습니다.';if(e==='NOAPT')return '이 동에는 K-apt에 관리비를 공개하는 단지가 없습니다.';if(e==='NODATA')return '최근 공개된 관리비 자료가 없습니다.';if(e==='NOREG')return '법정동 코드를 찾지 못했습니다.';
  const m=String(e).match(/^API(\d+)/);if(m&&/^(20|30)$/.test(m[1]))return '공공데이터포털에서 "공동주택 단지 목록제공 서비스"와 "공동주택관리비(개별사용료)정보제공서비스"를 활용신청하세요(건축물대장과 같은 인증키).';
  return (typeof bldErrText==='function')?bldErrText(e):String(e);}

/* 중개사가 직접 확인하는 길 — K-apt는 단지별 바로가기 주소가 없음(직접 열면 "허용되지 않는 요청") → 메뉴 경로로 안내 (2026.12.15 실제 화면 확인) */
/* K-apt 바로가기 — 그 단지·그 달의 "우리단지 관리비등 조회" 화면을 바로 연다(selectKapt.do가 단지를 고른 뒤 조회 화면으로 넘김, 2026.12.15 확인) */
function kaptLink(K){if(!K||!/^A\d{8}$/.test(String(K.code||''))||!/^\d{10}$/.test(String(K.bjd||'')))return '';const ym=String(K.ym||'').replace(/\D/g,'').slice(0,6);
  return 'https://www.k-apt.go.kr/cmmn/selectKapt.do?go_url=/apiinfo/goApiInfoSearch.do&bjd_code='+K.bjd+'&kapt_code='+K.code+(/^\d{6}$/.test(ym)?'&search_date='+ym:'');}
function kaptHow(name,ymT,items){const m=String(ymT||'').match(/(\d{4})\D?(\d{1,2})/);const ym=m?m[1]+'년 '+(+m[2])+'월':'해당 월';return 'K-apt(www.k-apt.go.kr) [관리비] → [우리단지 관리비등 조회] → [단지명]에 '+name+' 넣고 조회·선택 → 오른쪽 위 '+ym+' 고르고 [발생월 기준 조회] → 관리비(금액) 표에서 [+ 개별사용료] → '+items.map(n=>({전기:'전기료',수도:'수도료',가스:'가스사용료',난방:'난방비·급탕비'})[n]||n).join('·')+'. 금액이 있으면 관리비에 들어가고, 0원이면 세대가 따로 냅니다.';}
/* 광고(P.fee)와 K-apt(K)를 대조 → 대조 표 줄(rows)과 지적(out) */
function kaptJudge(P,K){
  const k='관리비 포함 비목(K-apt)';if(!K||K.off)return null;
  if(K.err)return {rows:[{k,ad:'',reg:'조회 못 함 — '+kaptErrText(K.err)+(K.err==='NOMATCH'&&K.cands&&K.cands.length?' (이 동의 단지: '+K.cands.join(', ')+')':''),j:'참고'}],out:[]};
  const F=P&&P.fee;const I=K.items||{};const ymT=String(K.ym).slice(0,4)+'.'+String(K.ym).slice(4);
  const st={};for(const n of ['전기','수도','가스'])st[n]=kaptCharge(I[n]);
  {const h=kaptCharge(I['난방']),w=kaptCharge(I['급탕']);st['난방']=(h===true||w===true)?true:(h===false&&(w===false||w===null))?false:(h===null&&w===false)?false:null;}
  const on=Object.keys(st).filter(n=>st[n]===true),off=Object.keys(st).filter(n=>st[n]===false);
  const reg=(on.length?'관리비로 부과: '+on.join('·'):'관리비로 받는 세대 사용료 없음')+(off.length?' / 따로 냄: '+off.join('·'):'')+' ('+K.name+', '+ymT+')';
  const inc=(F&&F.items)||[],exc=(F&&F.excluded)||[];
  const ad=!F?'관리비 표시 없음':inc.length?inc.join('·')+' 포함'+(exc.length?' / '+exc.join('·')+' 별도':''):(exc.length?exc.join('·')+' 별도 (포함 비목 없음)':'포함 비목 없음');
  const out=[];const B='명시사항 고시 제6조11호 나목(가목의 비목이 포함되면 그 내용을 표시) · K-apt(공동주택관리정보시스템) 개별사용료 '+ymT+' — 전용(세대) 사용료를 관리비로 함께 부과하는지';
  let up=null;
  if(F&&F.won>0&&on.length){
    if(!inc.length){up={list:on,ym:ymT,name:K.name,kl:kaptLink(K)};out.push({id:'KP1',lv:'w',kl:kaptLink(K),cat:'명시사항',up:true,t:'관리비 포함 비목이 없습니다 — K-apt상 이 단지는 '+on.join('·')+'를 관리비로 함께 부과합니다',d:'광고 '+(F.raw||'')+' / K-apt '+reg,b:B,fine:50,fix:'"관리비 월평균 ○○만원(최근 3개월 평균, 관리규약에 따라 부과) — '+on.join('·')+' 포함'+(off.length?', '+off.join('·')+' 별도':'')+'"처럼 포함 비목을 적으세요. 확인: '+kaptHow(K.name,ymT,on.concat(off))});}
    else{const miss=on.filter(n=>!inc.includes(n));if(miss.length)out.push({id:'KP1',lv:'w',kl:kaptLink(K),cat:'명시사항',t:'포함 비목에 '+miss.join('·')+'가 빠졌습니다 — K-apt상 이 단지는 관리비로 함께 부과합니다',d:'광고 '+ad+' / K-apt '+reg,b:B,fine:50,fix:'포함 비목에 '+miss.join('·')+'를 추가하세요. 확인: '+kaptHow(K.name,ymT,miss)+' 이 세대만 따로 낸다면(한전 직접 납부 등) "'+miss.join('·')+' 별도"로 쓰세요.'});}}
  if(F&&inc.length){const wrong=inc.filter(n=>off.includes(n));if(wrong.length)out.push({id:'KP2',lv:'w',kl:kaptLink(K),cat:'명시사항',t:'광고는 '+wrong.join('·')+'를 관리비 포함으로 적었지만 K-apt상 이 단지는 세대가 따로 냅니다',d:'광고 '+ad+' / K-apt '+reg,b:B+' · 부당광고 고시 제4조(사실과 다른 표시)',fix:'포함 비목에서 '+wrong.join('·')+'를 빼고 "'+wrong.join('·')+' 별도(사용량에 따라 직접 납부)"라고 쓰세요. 확인: '+kaptHow(K.name,ymT,wrong)});}
  const bad=out.length>0;
  return {rows:[{k,ad,reg,u:kaptLink(K),j:!F?'참고':bad?'다름':'같음'}],out,up};
}
/* 대장 조회(D)에 이어 K-apt를 볼 매물인지: 아파트·주상복합(광고 매물종류, 네이버 국토부 관리비, 대장 용도) */
function kaptWant(x,P,D){if(P&&P.type&&P.type==='biz')return false;const kv=String((P&&P.kindv)||'');if(/아파트|주상복합/.test(kv))return true;if(x&&x.kapt)return true;
  const t=(D&&D.title)||[];return t.some(r=>/아파트/.test(String(r.etcPurps||''))||/아파트/.test(String(r.mainPurpsCdNm||'')));}
function kaptNames(x,P,D){const f=(x&&x.fields)||{};const ns=[f['단지명'],f['건물명'],x&&x.title,x&&x.name,P&&P.f&&P.f.addr&&P.f.addr.v];
  for(const r of ((D&&D.title)||[]).concat((D&&D.recap)||[]))ns.push(r.bldNm);return ns.filter(Boolean).map(String);}
async function kaptFor(x,P,D,key){
  if(!key||!D||!D.pq||!kaptWant(x,P,D))return null;
  try{return await kaptFetch({bjd:D.pq.sigunguCd+D.pq.bjdongCd,names:kaptNames(x,P,D),ym:x&&x.kapt&&x.kapt.ym},key);}
  catch(e){return {err:String(e&&e.message||e)};}
}
if(typeof module!=='undefined')module.exports={kaptLink,kaptHow,kaptNorm,kaptLcs,kaptPick,kaptYms,kaptSum,kaptCharge,kaptFetch,kaptJudge,kaptWant,kaptNames,kaptFor,kaptErrText};
