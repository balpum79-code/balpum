/* 공개 회귀 테스트 (가짜 회사 기준값만 사용) — 실행: node regress/rules.test.js
   2026.12.5 검토에서 찾은 오탐·누락이 다시 생기지 않는지 확인한다.
   비공개 tests/ 폴더의 표본 테스트와 별개다. */
const assert=require('assert');
const {check}=require('../js/engine.js');
const S={name:'가나공인중개사사무소',addr:'원미구,부천',regno:'00000-0000-00000',ceo:'홍길동',phones:'02-000-0000',agents:'김소속 010-0000-0001',assistants:'박보조 010-0000-0002'};
const OFFICE='가나공인중개사사무소 | 경기 부천 원미구 춘의동 | 대표 홍길동 | 등록번호 00000-0000-00000 | 02-000-0000';
const apt=(extra=[],o={})=>[
 '소재지: '+(o.addr||'경기도 부천시 원미구 춘의동 123-4 101동 8층'),
 '거래유형: '+(o.deal||'월세'),
 '보증금/월세: '+(o.price||'1000/60'),
 '건축물용도: '+(o.use||'공동주택(다세대)'),
 '전용면적: '+(o.area||'48.45㎡'),
 '해당층/총층: '+(o.floor||'8/15'),
 '방/욕실수: '+(o.rooms||'방 2 / 욕실 1'),
 '방향: '+(o.dir||'남향(거실 기준)'),
 '주차대수: '+(o.park||'총 10대(세대당 0.5대)'),
 '사용승인일: '+(o.appr||'2015.03.15'),
 '입주가능일: '+(o.move||'즉시입주'),
 '관리비: '+(o.fee||'월 8만원 (정액, 직전 월 기준) 일반(공용)·수도·인터넷 포함, 전기·가스 미포함'),
 ...extra,OFFICE].join('\n');
const ids=(txt,type,opt)=>check(txt,S,type||'auto',opt).out.map(o=>o.id);
const find=(txt,id,type,opt)=>check(txt,S,type||'auto',opt).out.find(o=>o.id===id);
let n=0;const t=(name,fn)=>{fn();n++;console.log('ok -',name);};

t('정상 광고는 아무것도 안 잡힘',()=>assert.deepStrictEqual(ids(apt()),[]));
t('가계약금 안내는 C7 아님',()=>assert.ok(!ids(apt(['가계약금 50만원 입금 시 우선 예약됩니다'])).includes('C7')));
t('계약 중도금 일정은 C7 아님',()=>assert.ok(!ids(apt(['계약 중도금 잔금 일정 협의 가능'])).includes('C7')));
t('계약완료 표기는 C7',()=>assert.ok(ids(apt(['계약완료! 비슷한 매물 문의 주세요'])).includes('C7')));
t('계약중 표기는 C7',()=>assert.ok(ids(apt(['현재 계약중인 매물입니다'])).includes('C7')));
t('가계약 완료 표기는 C7',()=>assert.ok(ids(apt(['가계약 완료된 집'])).includes('C7')));
t('학교 반경은 C1 아님',()=>assert.ok(!ids(apt(['반경 1km 내 초중고 위치'])).includes('C1')));
t('지역 반경은 C1 아님',()=>assert.ok(!ids(apt(['이 지역 반경 500m 상권 활발'])).includes('C1')));
t('역 반경은 C1',()=>assert.ok(ids(apt(['춘의역 반경 300m'])).includes('C1')));
t('직선거리는 C1',()=>assert.ok(ids(apt(['역까지 직선거리 200m'])).includes('C1')));
t('사용승인일 확인불가는 위반 아님(B9c 권고)',()=>{const x=ids(apt([],{appr:'확인불가(건축물대장 미기재)'}));assert.ok(!x.includes('B9'));assert.ok(x.includes('B9c'));assert.strictEqual(find(apt([],{appr:'확인불가'}),'B9c').lv,'r');});
t('사용승인일 비어 있으면 B9',()=>assert.ok(ids(apt().replace(/사용승인일: .*\n/,'')).includes('B9')));
t('주거용 현관 기준 방향은 B12c',()=>assert.strictEqual(find(apt([],{dir:'남향(현관 기준)'}),'B12c').lv,'w'));
t('주거용 안방 기준은 통과',()=>assert.ok(!ids(apt([],{dir:'남향(안방 기준)'})).some(i=>/^B12/.test(i))));
const shop=(dir)=>['소재지: 경기도 부천시 원미구 춘의동','거래유형: 월세','보증금/월세: 3000/150','건축물용도: 제2종 근린생활시설','전용면적: 66㎡','해당층/총층: 1/5','화장실: 공용화장실 남녀 각 1','방향: '+dir,'주차대수: 총 5대','사용승인일: 2010.05.01','입주가능일: 즉시입주',OFFICE].join('\n');
t('상가 출입구 기준은 통과',()=>assert.deepStrictEqual(ids(shop('남향(주된 출입구 기준)')),[]));
t('상가 거실 기준은 B12b 위반 소지',()=>assert.strictEqual(find(shop('남향(거실 기준)'),'B12b').lv,'w'));
const risky=['독점 매물입니다','대박 투자처','개발 확정 지역','실투자금 3천만원','무권리 상가','주차 걱정 없음','완벽한 입지'];
const want=['C32','C3','C33','C34','C35','C36','C3'];
risky.forEach((s,i)=>t('위험 표현 "'+s+'" → '+want[i],()=>assert.ok(ids(apt([s])).includes(want[i]))));
t('확정일자는 C33 아님',()=>assert.ok(!ids(apt(['확정일자 가능'])).includes('C33')));
t('주차 세대당 1.2대를 총 2대로 읽지 않음',()=>{const r=check(apt([],{park:'세대당 1.2대'}),S,'auto');assert.strictEqual(r.P.park.per,1.2);assert.strictEqual(r.P.park.total,null);});
t('주차 총 12대(세대당 2.4대)',()=>{const r=check(apt([],{park:'총 12대(세대당 2.4대)'}),S,'auto');assert.strictEqual(r.P.park.total,12);assert.strictEqual(r.P.park.per,2.4);});
const land=(deal,price)=>['소재지: 경기도 김포시 통진읍 마송리 123','거래유형: '+deal,(deal==='매매'?'매매가: ':'보증금/월세: ')+price,'지목: 대','토지면적: 330㎡',OFFICE].join('\n');
t('토지 임대는 전세·월세 구분 요구 안 함',()=>assert.ok(!ids(land('임대','500/50')).includes('B5a')));
t('토지 매매 정상',()=>assert.deepStrictEqual(ids(land('매매','3억')),[]));
t('건축물 임대는 여전히 B5a',()=>assert.ok(ids(apt([],{deal:'임대'})).includes('B5a')));
const tree=(body)=>['소재지: 강원도 홍천군 내촌면 물걸리','거래유형: 매매','매매가: 2억','입목: '+body,'면적: 10000㎡',OFFICE].join('\n');
t('입목은 건축물 항목을 요구하지 않음',()=>{const r=check(tree('잣나무 1,000주, 수령 30년'),S,'auto');assert.strictEqual(r.type,'tree');assert.deepStrictEqual(r.out.map(o=>o.id),[]);});
t('입목 수령 빠지면 B4T',()=>assert.ok(ids(tree('잣나무 1,000주')).includes('B4T')));
t('공장재단은 소재지·가격·거래형태만',()=>{const r=check(['공장재단 매매','소재지: 경기도 화성시 팔탄면 노하리','거래유형: 매매','매매가: 30억',OFFICE].join('\n'),S,'auto');assert.strictEqual(r.type,'factory');assert.deepStrictEqual(r.out.map(o=>o.id),[]);});
t('현수막(인터넷 외)은 매물 명시사항을 검사하지 않음',()=>{const txt='춘의동 다세대 매매 급매\n'+OFFICE;assert.ok(ids(txt,'auto').some(i=>/^B/.test(i)));assert.ok(!ids(txt,'auto',{media:'offline'}).some(i=>/^B/.test(i)));});
t('현수막도 사무소 명시사항은 검사',()=>assert.ok(ids('춘의동 다세대 매매 02-000-0000','auto',{media:'offline'}).includes('A1')));

/* 2026.12.7 현행 법령 재확인분 */
t('계약완료 표기는 위반 소지(w) — 2026.7.3 고시: 알고 광고·통보 후 3일·다른 매물 권유일 때 위반',()=>assert.strictEqual(find(apt(['계약완료! 비슷한 매물 문의 주세요']),'C7').lv,'w'));
t('"100% 보장"은 C3',()=>assert.ok(ids(apt(['수익 100% 보장'])).includes('C3')));
t('역 도보 N분은 C37 권고',()=>assert.strictEqual(find(apt(['춘의역 도보 3분']),'C37').lv,'r'));
t('직선거리가 있으면 C37 대신 C1',()=>{const x=ids(apt(['춘의역 도보 3분, 직선거리 200m']));assert.ok(x.includes('C1'));assert.ok(!x.includes('C37'));});
t('"시세 대비 저렴"은 C38',()=>assert.ok(ids(apt(['주변 시세 대비 1억 저렴'])).includes('C38')));
t('시세 언급만으로는 C38 아님',()=>assert.ok(!ids(apt(['시세 확인 후 연락 주세요'])).includes('C38')));
t('입주가능일 칸이 날짜인데 본문 즉시입주면 D9',()=>assert.ok(ids(apt(['즉시 입주 가능합니다'],{move:'2027.01.10'})).includes('D9')));
t('입주가능일 칸이 즉시입주면 D9 아님',()=>assert.ok(!ids(apt(['즉시 입주 가능합니다'])).includes('D9')));
{const fs=require('fs'),{KB,RULE_KB,kbFor}=require('../js/kb.js');
 const eng=fs.readFileSync(__dirname+'/../js/engine.js','utf8');
 const rids=[...new Set([...eng.matchAll(/id:'([A-Z]+\d+[A-Za-z]*)'/g)].map(m=>m[1]))];
 t('근거 자료집: 연결된 근거 ID가 모두 있음',()=>{const have=new Set(KB.map(e=>e.id));for(const [r,a] of Object.entries(RULE_KB))for(const x of a)assert.ok(have.has(x),r+' → '+x);});
 t('근거 자료집: 근거 ID 중복 없음',()=>assert.strictEqual(new Set(KB.map(e=>e.id)).size,KB.length));
 t('모든 규칙에 근거가 연결됨',()=>{for(const id of rids)assert.ok(kbFor(id).length,id);});
 t('C3x 규칙은 C3 근거를 빌려 쓰지 않음(명시 키)',()=>{for(const id of rids.filter(i=>/^C3\d/.test(i)))assert.ok(RULE_KB[id],id);});
 t('없는 조항·옛 번호 인용 없음',()=>{assert.ok(!/고시 제7조②/.test(eng));assert.ok(!/문답 Q2\d|문답 Q1[13]\b|문답 Q11/.test(eng));assert.ok(!/지체\s*없이\s*삭제[^']*250/.test(eng));});
}
console.log('\n'+n+'개 통과');
