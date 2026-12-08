# 부동산 매물광고 검수기

부동산뱅크·네이버부동산·당근 등 매물 광고를 공인중개사법·시행령·명시사항 고시·부당광고 고시·국토부 가이드라인 기준으로 검수하는 웹 화면입니다.

- 검수 화면: https://balpum79-code.github.io/balpum/
- 근거 자료집: https://balpum79-code.github.io/balpum/kb.html
- 설치 안내: https://balpum79-code.github.io/balpum/install.html
- 크롬 웹 스토어: https://chromewebstore.google.com/detail/jbiipdihilieaelakcihjjgohaincbko

이어서 개발할 때는 [DEVNOTES.md](DEVNOTES.md)를 먼저 읽으세요.

## 구성

| 경로 | 내용 |
| --- | --- |
| `index.html`, `js/app.js` | 검수 화면 |
| `js/engine.js` | 검수 규칙 (`RULES_DATE` = 기준일) |
| `js/kb.js` | 근거 자료집 (법령·고시·문답·해석·판례·사례) |
| `js/extract.js` | 부동산뱅크 상세화면 읽기 |
| `js/pages.js`, `adapters.json` | "이 화면 검수" — 업체별 화면 읽기 |
| `js/bridge.js` | 확장 프로그램 연결 |
| `batch.html`, `js/batch.js` | 대표용 사무소 매물 일괄 점검 |
| `extension/` | 크롬 확장 프로그램 소스 (화면 읽기·이 화면 검수·설정·대표 잠금) |
| `download/balpum-checker.zip` | `extension/`을 압축한 배포본 |

회사 정보(등록번호·직원 연락처)는 이 저장소에 두지 않고 각 PC의 확장 프로그램 설정에만 저장합니다.
