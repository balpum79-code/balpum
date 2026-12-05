# 발품 매물광고 검수기 — 개발 노트 (이어서 작업할 때 먼저 읽기)

마지막 갱신: 2026-12-05 · 사이트 2.2.0 · 검수 기준 2026.12.05 · 확장 프로그램 2.2.0

## 1. 무엇을 하는 프로그램인가
부동산뱅크(neonet)에 올린 매물광고를 현행 공인중개사법·시행령·고시·국토부 가이드·판례·사례에 맞는지 자동 검수한다. 직원은 매물번호만 넣으면 되고, 대표는 사무소 매물 전체를 한 번에 점검할 수 있다.

## 2. 지켜야 할 원칙 (사용자 지시)
- **현행 법령 기준만** 적용한다. 사내 규정을 법 위에 두는 옵션은 만들지 않는다. 혼란만 생긴다는 이유다.
  - 예: 오피스텔 층수는 2025.1.1 개정 고시 6조1호나목에 따라 의뢰인이 원하면 저/중/고 표시가 허용된다. 그래서 권고(B1g)로만 처리한다.
- **회사 정보는 공개 저장소에 넣지 않는다.** 대상은 등록번호, 대표 이름, 전화, 직원 이름·휴대폰이다.
  - 회사 기준값은 확장 프로그램 설정에만 있고, 직원에게는 "설정 코드"로 전달한다.
  - 테스트 자료(fixtures)에도 사무소 연락처가 들어 있으므로 저장소에 올리지 않는다(비공개 작업 파일 zip에만 있음).
- 부동산뱅크는 짧은 시간에 요청이 많으면 IP를 약 10분 차단한다. 테스트할 때 요청 간격을 5초 이상 둔다.
- 중개회원 관리자(agency.neonet.co.kr)는 **읽기만** 한다. 등록·수정·거래완료·노출종료는 절대 누르지 않는다.
- 결과가 의심되면 법령 원문과 고시를 확인한 뒤 고친다. 검증하지 않은 URL이나 주장은 근거 자료집에 넣지 않는다.

## 3. 구조
- **웹 (이 저장소, GitHub Pages)**: https://balpum79-code.github.io/balpum/
  - `index.html` + `js/app.js` — 한 건 검수 화면(매물번호 / 광고 글 붙여넣기)
  - `batch.html` + `js/batch.js` — 대표용 일괄 점검(매물 사이 약 9~12초, 차단되면 11분 쉬고 자동 재개, 결과는 확장 저장소에 보관, 복사·CSV)
  - `kb.html` + `js/kbpage.js` — 근거 자료집
  - `install.html` — 설치 안내, `download/balpum-checker.zip` — 확장 프로그램 배포본
  - `js/engine.js` — **검수 엔진(규칙)**. `parse(text,forceType,S)`, `check(text,S,forceType)` → `{P,out,list,cnt,type}`
  - `js/kb.js` — 근거 68건 + `RULE_KB`(규칙→근거), `kbFor(id)`(가장 긴 접두어 일치)
  - `js/extract.js` — 부동산뱅크 상세 HTML → 텍스트(`bankExtract`), 매물종류 → 유형(`kindToType`)
  - `js/bridge.js` — 웹 ↔ 확장 프로그램 postMessage 연결
    - 메시지 형식: `{src:'balpum-app',id,type,payload}` ↔ `{src:'balpum-ext',id,ok,data,error}`
    - 확장 프로그램이 없으면 붙여넣기 검수만 된다.
- **확장 프로그램 (`extension/`, MV3)** — 부동산뱅크 읽기와 저장만 담당한다. 규칙은 웹에 있으므로 법 개정·오류 수정 때 재설치가 필요 없다.
  - `bg.js` — `fetchBank`(EUC-KR 디코딩, BLOCKED/NOTFOUND/NET 오류), `getStash`, `getConfig`, 기록 관리, `getLockState`, 일괄 점검(`getBatch`/`saveBatch`/`clearBatch`/`startBatchList`)
    - 브리지 요청은 `sender.url`이 사이트 주소로 시작할 때만 받는다.
    - 관리자 화면에서 오는 `batchStart`는 agency.neonet.co.kr 탭에서만 받고, 대표 비밀번호를 확인한다.
  - `bridge.js` — github.io 페이지에 주입되어 메시지를 중계한다.
  - `content.js` — 매물 상세 화면의 "광고 검수" 버튼
  - `agency.js` — 매물관리(NaverOfferingsList.neo) 화면의 "광고 일괄 점검(대표)" 상자
    - 표 머리: 번호 / 매물번호(네이버번호) / 거래 / 물건종류 / 소재지 / 매물명 / … / 진행상황
    - 쪽당 50건. `page=N` 링크로 다음 쪽을 읽고, 새 매물이 없으면 멈춘다. "서비스중"만 대상이다.
  - `config.js` — `DEFAULT_COMPANY`는 **빈 값**. 그 밖에 저장 함수와 비밀번호 잠금(SHA-256(salt|pin), 비밀번호 자체는 저장 안 함)
  - `options.*` — 대표 비밀번호, 회사 기준값, 설정 코드(`BALPUM2:` base64 JSON, 잠금 포함 / 예전 `BALPUM1:`도 가져오기 가능)
- 저장 위치
  - `chrome.storage.sync.company` — 회사 기준값
  - `chrome.storage.local` — `me`(검수자), `history`(최근 30건), `stash_<번호>`(10분), `lock`, `batch`

## 4. 부동산뱅크 구조 메모
- 페이지 인코딩은 EUC-KR이다.
- 매물번호 조회
  - `www.neonet.co.kr/novo-rebank/view/offerings/prc_OfferingsCodeSelector.neo?maemul_cd=<번호>` → `Y|<쿼리>`
  - 이어서 `OfferingsDetail.neo?<쿼리>`
- 상세 항목 이름
  - 건물 전체: 대지면적, 연면적, 건축면적, 지하층/총층 또는 지상/지하
  - 건물 일부: 공급/계약면적, 전용면적, 해당층/총층
  - 관리비 상세 형식: "관리비 합계 … / 부과방식 / 포함항목(사용료) : … / 관리비 기준 : …"
  - 그 밖: 주택구분, 매물종류(`#atclType`), 방수, 욕실수
- 관리자 매물 수정 화면(목록의 "수정" 버튼과 같은 주소)
  - `agency.neonet.co.kr/novo-agency/view/offerings/OfferingsRegister.neo?offerings_cd=<번호>&offerings_gbn=<종류코드>&page=1&call_gbn=naver_list&write_gbn=MOD`
  - 종류코드는 공개 상세 주소의 `offerings_gbn`에서 얻는다(`gbnFrom`).
  - 검수 화면 "부동산뱅크에서 이 매물 수정"과 일괄 점검 표의 "수정"이 새 창으로 연다.
  - 신고매물 검증 중에는 부동산뱅크가 수정을 막을 수 있다.
- 관리자 등록 화면 코드
  - `OfferingsRegister.neo?offerings_gbn=` 22종: AT BU OP OB JU JB RB VG SH RH SR LI OR ST OF AF FA WH RD BD SB CO
  - 거래 offer_gbn: A I D E F B C J
  - building_type: 1 = 일부, 2 = 전체
  - 층 공개 floor_display_cd: Y G A
  - 관리비 mnex_nspec_type: A 정액, B 정액(미고지), E 기타부과, Z 확인불가

## 4-1. 당근부동산 구조 메모 (2026.12.5 확인, 읽기만)
- 공개 매물 화면: `realty.daangn.com/articles/<번호>` (로그인 불필요, 서버에서 완성된 HTML)
  - `[data-guide-section="매물 설명"|"위치"|"상세정보"]`, `[data-guide-row="<항목>"]`(매물번호·전용면적·공급면적·방/욕실 수·층·관리비·총 주차 대수·입주 가능일·방향·사용승인일 (연식)·건축물 용도 …)
  - JSON-LD: RealEstateListing(가격·중개소), Apartment 등(주소·전용면적·방·욕실·additionalProperty)
  - 관리비 상세: 화면 데이터의 `manageCostChargeType`(FIXED 정액/ETC 기타 부과)과 `ArticleManageCostOptionDetail`(option·payOption USED/FIXED/NONE·fixedCost)
  - 중개사무소 정보(소재지·등록번호·대표자)는 매물 화면에 바로 보이지 않고 프로필 링크로만 연결 → 규칙 DG1(확인)
- 우리 중개소 프로필: `realty.daangn.com/biz-profiles/<중개소번호>` — 목록 카드 `[data-guide-entity="article:<번호>"]`, 스크롤하면 10건씩 더 나옴
  - 확장 프로그램이 이 화면을 작은 창으로 열어 끝까지 스크롤해 카드 글을 모은 뒤 닫는다(6시간 보관, `dg_index`).
  - 당근 내부 API를 직접 부르지 않는다(화면만 읽음).
- 같은 매물 찾기(`js/daangn.js`): 거래·가격이 같은 카드 → 면적·층·동으로 순위 → 상위 3건 화면을 열어 전용면적(0.06㎡)·동으로 확정. 없으면 가격을 빼고 다시 찾아 "가격만 다른 매물"로 표시(DG2).
- 비교: `compare()`로 뱅크·당근 값을 나란히 보여 주고 다른 항목은 DG2(가격)/DG3(그 밖)으로 확인 표시.
- 설정: 회사 기준값 `daangn`(중개소 번호) — 설정 코드에 함께 들어감.

## 5. 적용 근거 (요약)
- 명시사항 고시 2024-748 (2025.1.1 시행)
  - 6조1호나목: 준주택 포함, 의뢰인이 원하지 않으면 층수를 저/중/고로 표시 가능
  - 6조2호: 전용면적. 집합건물은 전유부분, 일반건축물은 건축물 현황 면적이고, 건물 전체면 연면적
  - 6조8호: 방·욕실 수(비주택은 방 수 생략 가능, 화장실 수는 적어야 함)
  - 6조11호 가·나목: 관리비
- 부당광고 고시 2026-345 (2026.7.3)
- 시행령 별표2 과태료: 거짓·과장 300만원, 명시사항 누락 50만원
- 질서위반행위규제법 3조②
- 국토부 관리비 세부 표시 가이드라인(2023.9) 문답
  - 정액 10만 원 이상이면 8개 비목별 금액을 적는다.
  - 그 밖에는 월평균 금액, 산정 기준, 포함 비목을 적는다.
  - 금액을 제시하지 않으면 사유를 적는다. 추정치는 추정이라고 밝힌다.
  - 생략 가능: 단독 가목, 오피스텔을 제외한 상가건물, 미등기·신축
- 매매 단독·건물은 대지면적 + 연면적이 기준이다(전용면적 아님). 임대는 전용면적이 기준이다.
- 규칙 ID 묶음 (자세한 내용은 engine.js와 kb.js의 RULE_KB)
  - A* — 중개사무소·연락처 명시사항 (A1~A9)
  - B* — 매물 명시사항 (B1 소재지·층, B2 면적, B3 가격, B4 종류·거래, B5~B9, B10 주차, B11 관리비, B12)
  - C* — 부당광고 표현 (C1~C26)
  - D* — 광고 안 내용 불일치 (D1~D12)
- 등급: v 위반 · w 위반 소지(확인) · r 권고

## 6. 고치고 배포하는 법
1. 규칙 수정은 `js/engine.js`, 근거 추가는 `js/kb.js`에서 한다. RULE_KB 키 중복이 없게 한다.
2. 규칙 기준이 바뀌면 `RULES_DATE`(engine.js)를 바꾼다.
   - 화면을 고칠 때마다 `python3 tools/bump_version.py 2.1.5`처럼 버전을 올린다.
   - 이 스크립트는 `APP_VERSION`, `version.json`, html의 `?v=`를 한 번에 바꾼다.
   - 열려 있던 옛 화면은 `checkUpdate()`가 version.json을 보고 한 번 새로 불러온다.
3. 확장 프로그램을 고치면 `extension/manifest.json`의 version을 올린다.
   - `extension/` 폴더를 `발품광고검수기/` 이름으로 압축해 `download/balpum-checker.zip`을 다시 만든다.
   - `js/bridge.js`의 `NEED_EXT`도 필요하면 올린다.
   - 직원은 이때만 재설치한다.
4. main에 push하면 1~2분 뒤 Pages에 반영된다(브라우저 캐시 최대 약 10분).
5. 회사 정보가 들어가지 않았는지 push 전에 확인한다(등록번호·휴대폰 번호 검색).

## 7. 테스트
비공개 작업 파일 zip(`발품검수기_작업파일.zip`)에 있다.
- 압축을 푼 `tests/`, `fixtures/` 폴더를 저장소 폴더 안에 두고 실행한다. `.gitignore`로 커밋에서 빠진다.
- `tests/*.js` — node 회귀 테스트(매물종류 32건 표본, 관리비, 방·욕실 합계 등). 대부분 가짜 회사 기준값을 쓴다. 사내 매물 표본만 `fixtures/company.json`(실제 값, 비공개)을 읽는다.
- `tests/batch_real.py` — Playwright + 실제 크롬. 확장 프로그램을 로드한 뒤 github.io와 관리자 화면을 가짜로 응답시켜 잠금·일괄 점검 흐름을 확인한다.
- 실제 부동산뱅크 읽기는 사용자 PC에서만 확인 가능하다. 클라우드 작업 공간에서는 neonet에 접속할 수 없다.

## 8. 버전 이력
- 1.x — 단독 확장 프로그램(규칙 내장). claude.ai 아티팩트(v1.3.1)는 이 시기 버전이라 지금은 쓰지 않는다.
- 2.0.0 — 웹(Pages) + 얇은 확장 프로그램으로 분리, 자동 갱신
- 2.1.0
  - 대표 비밀번호 잠금, 사무소 매물 일괄 점검
  - 설치 파일에서 회사 정보 제거, 저장소 기록 정리(강제 덮어쓰기)
  - 근거 자료집의 사내 사례를 "현장 사례"로 중립화
- 2.1.1 — 방·욕실 수 대조(D3): 층별·방별로 나눠 쓴 설명은 합계로 비교
  - 합계가 맞으면 통과, 모자라면 확인(w)
  - 전체 숫자가 다르면 위반(v)
- 2.1.2 — 검수 화면과 일괄 점검 표에 "부동산뱅크에서 수정" 링크 추가(새 창, 중개회원 관리자 수정 화면)
- 2.1.3 — 명시사항 점검표 결과 칸 한 줄
- 2.1.4 — 옛 화면 캐시 문제 해결(파일 주소에 버전 붙임, 새 버전이면 자동으로 한 번 새로 불러옴)
- 2.2.0 — 당근부동산 같은 매물 자동 찾기·함께 검수·두 광고 비교(확장 프로그램 2.2 필요), 반지하 층 표기 인식

## 9. 남은 일 / 확인할 것
- 사용자 PC에서 2.1 설치 후 실제 매물로 한 건 검수와 일괄 점검이 되는지 확인(부동산뱅크 읽기)
- 직원 PC에 새 설정 코드(BALPUM2, 잠금 포함) 배포
- 사용하면서 나오는 오탐·누락은 "오류·개선 의견 복사" 내용을 받아 규칙을 고친다
