# 개발 가이드

## 구조

[Feature-Sliced Design v2.1](https://feature-sliced.design) 계층을 따르고 `pnpm lint:fsd`(Steiger)로 검사합니다. 슬라이스는 공개 API(`index.ts`)로만 가져옵니다.

| 계층 | 슬라이스 | 하는 일 |
|---|---|---|
| app | (세그먼트) `routes`, `layout`, `lib`, `styles` | 라우터, 본문 바로가기·배경·머리글·바닥글·오류 경계, 되돌리기 단축키, 전역 스타일과 웹 폰트 |
| pages | home, studio, import, preview, export, guide, not-found | 화면. 한 화면에서만 쓰는 코드는 그 화면 슬라이스 안에 둡니다 (예: 그리기 판 편집기, 손글씨 양식·인식 워커) |
| widgets | site-header, cosmos-backdrop | 머리글과 전체 메뉴(`<dialog>`), WebGL 배경 |
| features | adjust-style, manage-project, autosave-status, app-update | 획 스타일 조절, 프로젝트 저장·열기 (작업실·미리보기·내보내기에서 함께 씀), 자동 저장 알림·새로 고침 안내(앱 전체) |
| entities | font | 자모 모델·배치·파생 규칙, 조합 엔진, 조합 워커, 글리프 표시 |
| shared | lib(hangul, geometry, font-file, pdf, image, worker-rpc …), ui, config | 업무와 무관한 도구와 공용 UI |

### 공용 조작 부품과 Ark UI

`shared/ui`의 슬라이더(`RangeField`), 하나 고르기 묶음(`Segmented`), 탭(`Tabs`)은 [Ark UI](https://ark-ui.com)(`@ark-ui/solid`)의 Slider·SegmentGroup·Tabs로 만듭니다. 바깥에 보이는 속성(props)은 그대로이고, 키보드·ARIA 동작은 Ark(Zag.js)가 맡습니다. 겉모양은 부품마다 CSS Modules 클래스를 붙이고, 상태는 Ark가 붙이는 `data-state`·`data-selected`·`data-focus-visible`·`data-disabled`·`data-dragging`으로 고릅니다(`data-scope`·`data-part`로 어떤 부품인지 알 수 있음).

- 슬라이더 손잡이는 `role="slider"`라 E2E에서 `fill()`을 쓸 수 없습니다. `e2e/fixtures.ts`의 `setSlider()`(Home → PageUp → 화살표)로 값을 맞추고 `aria-valuenow`로 확인합니다.
- 탭은 Ark의 수동 활성화에 두고, 탭의 `onFocus`에서 직접 골라 자동 활성화로 씁니다(Ark의 자동 활성화는 초점과 선택을 다른 화면 그리기 때 처리해 이전 탭을 고르는 경우가 있었음).
- 그대로 둔 것: 셀렉트(`SelectField`, 네이티브 `<select>`가 휴대폰의 OS 고르기 화면·키보드·폼을 그대로 주고 Ark Select는 떠 있는 목록 위치 계산이 더 듦), 전체 메뉴(네이티브 `<dialog>`의 `showModal()`이 초점 가두기·Esc·배경 비활성화를 줌), 진행 표시(네이티브 `<progress>`), 툴팁(`title`로 덧붙인 설명뿐이라 따로 띄울 툴팁이 없음), 자모·글자 판(`JamoPalette`, 수십 개 타일의 네이티브 라디오 묶음으로 주소 열기와 묶여 있음), 체크박스.

경로 별칭은 `@/` → `src/`입니다. 같은 슬라이스 안에서는 확장자를 붙인 상대 경로(`./layout.ts`)로 가져옵니다.

## 커밋 전 검사

`pnpm install`이 `prepare`로 husky를 설치하고, 커밋할 때 `.husky/pre-commit`이 `lint-staged`(`lint-staged.config.js`)를 돌려 바뀐 파일에만 ESLint(`--fix`)·Stylelint(`--fix`)·Prettier를 적용합니다. CI와 `.git`이 없는 곳에서는 설치가 실패하지 않으며, `--no-verify`로 우회하지 않습니다.

## 명령

| 명령 | 설명 |
|---|---|
| `pnpm dev` | 개발 서버 (`http://localhost:5173`) |
| `pnpm build` | 프로덕션 빌드 + 화면별 HTML 사본(`scripts/postbuild.mjs`) |
| `pnpm build:all` | 앱 빌드 뒤 Storybook을 `dist/storybook`에 빌드 |
| `pnpm preview` | 빌드 결과 띄우기 (`http://localhost:4173`) |
| `pnpm storybook` | Storybook 개발 서버 (`http://localhost:6006`) |
| `pnpm check` | CI와 같은 검사 전부(정적 검사 → 단위·커버리지 → 빌드·크기 예산 → 성능 기록 → E2E → Lighthouse). `pnpm check static unit`처럼 단계만 고를 수 있음 |
| `pnpm lint` / `lint:css` / `lint:fsd` / `format:check` / `typecheck` | ESLint / Stylelint / Steiger / Prettier / TypeScript (`pnpm format`은 Prettier로 고쳐 씀) |
| `pnpm test` / `test:watch` / `test:coverage` | Vitest 단위·화면 테스트 / 지켜보기 / 커버리지 기준까지 |
| `pnpm test:e2e` | Playwright E2E (먼저 `build:all`, 포트가 겹치면 `E2E_PORT=<빈 포트>`) |
| `pnpm size` / `lhci` / `perf` | 번들 크기 예산(size-limit) / Lighthouse(결과는 `.lighthouseci/`) / 11,172자 계산·OTF 만들기 시간 기록 |
| `pnpm screenshots` | README 화면(`docs/images`) 다시 찍기 (먼저 `build`, macOS Metal로 배경을 그림) |
| `pnpm fonts` | 한글 웹 폰트(LuminousSans)의 화면 글자 파일과 조각 다시 만들기 (fontTools 필요) |
| `pnpm train:jamo` | AI 자모 확인 모델 다시 만들기 (약 1시간, 아래 'AI 자모 확인 모델') |

## 테스트

한 번에: `pnpm check`(CI와 같은 단계, [CI · 배포](DEPLOYMENT.md#ci-githubworkflowsciyml)). 기준은 스스로 낮추지 않습니다.

- **커버리지**(`pnpm test:coverage`, `vitest.config.ts`): 로직 계층(`entities/font/lib`, `entities/font/model/{derivation,layout}`, `shared/lib/geometry`, `shared/lib/{font-file,zip}`·`pages/export/model`, `pages/import/lib/{recognize,template-*}`·`shared/lib/image`)은 줄·문장·함수·분기 80% 이상, 전체는 줄 65·문장 60·함수 47·분기 61% 이상. 화면·워커 진입점은 jsdom에 Worker가 없어 E2E에서 봅니다.
- **시각 회귀**(`e2e/visual.spec.ts`): 모든 화면(1280×800·390×844)과 Storybook 모든 스토리. 기준 그림은 Linux CI 결과라 Linux에서만 돌고(`VISUAL=1`로 억지로 켤 수 있음, macOS 그림은 커밋하지 않음), WebGL 배경은 `e2e/visual.css`로 숨기고 판 번호는 가립니다. 화면을 일부러 바꿨으면 CI의 차이 그림을 확인한 뒤 Linux에서 `--update-snapshots`로 다시 만들거나, 지운 뒤 CI가 올린 `new-snapshots-chromium`을 커밋합니다.
- **성능**: `pnpm size`(size-limit, brotli: 첫 화면·슬라이더 조각·조합 워커·인식 워커·자모 인식 워커(TensorFlow.js)·전체 JS), `pnpm lhci`(Lighthouse CI, 6화면, 결과는 `.lighthouseci/`만), `pnpm perf`(`*.perf.test.ts`: 11,172자 계산·OTF·WOFF 만들기 시간을 `perf-results.json`과 CI 작업 요약에 기록).

- **엔진**: 한글 조합표, 곡선 맞춤(원·사각형·둥근 끝, 좁은 틈은 두고 짧은 바늘만 지움), 스플라인, 영문 94자 뼈대·윤곽·너비·OS/2 높이, OTF 쓰기와 다시 읽기, WOFF·WOFF2 규격·압축 해제 비교(WOFF2: UIntBase128, 알려진 태그 색인, DSIG 빼기, head 11번 비트), 워커 RPC(진행·오류·취소), 배치·파생 규칙, 획 두께가 틀 크기와 무관한지, 음절 윤곽이 글자 틀 안에 드는지, 프로젝트 파일 검사·되돌리기.
- **인식**: 합성한 양식 그림(원근·기울기·한쪽이 어두운 조명·뒤집힘)에서 양식 번호와 칸별 획 인식, 세선화·뼈대 추적(꺾임·교차·고리), 호모그래피, 적응형 이진화, PDF 교차 참조 표, 양식 비트, 가져오기 적용·되돌리기.
- **자동 저장**: 0.4초 뒤 저장과 탭을 닫기 직전 바로 저장, 저장 공간 초과·막힌 저장소 알림, 읽지 못한 저장을 지우지 않고 보관(보관하지 못하면 받거나 버릴 때까지 저장 멈춤), 다른 탭의 저장을 받아 맞추고 되돌리기 기록 비우기, 늦게 온 지난 이벤트·읽지 못하는 다른 탭 저장은 무시, 다른 탭과 쓰기 차례 맞추기(확인한 직후 다른 탭이 쓴 새 작업을 덮지 않음, 잠금을 2초 넘게 못 받으면 잠금 없이, 닫기 직전 저장은 잠금을 기다리지 않고 버린 원문 바꿔 쓰기도 마저 함).
- **복원력**: 브라우저별 조각 받기 실패 문구 알아보기, 워커 스크립트를 받지 못하면 `WorkerLoadError`와 알림, 끝난 요청의 취소 처리기 떼기, 오류 화면(받지 못함은 새로 고침만, 그 밖은 다시 시도), 되돌리기 단축키 판정(글자 입력칸만 제외).
- **화면**: 그리기 편집기(점 찍기·닫힌 획·원·취소·옮기기·자동 자모 가져오기·배치 변형), 내보내기(두 번 눌러도 한 번만, 실패·취소 처리, 입력 검사), 탭 키보드 조작, 입력칸 오류 연결, 메뉴 대화상자 초점 복귀.
- **E2E**(프로덕션 빌드, 크로미움·WebKit 두 엔진). Safari는 마우스로 누른 버튼·라디오와 Tab으로 링크에 초점을 주지 않아, 초점 시험은 키보드로 초점을 주거나 WebKit에서 건너뜁니다. CLS는 크로미움만 봅니다.
  - **접근성·배치**: 모든 화면 axe(WCAG 2.2 AA 태그) 위반 없음, 화면 폭 320~1440px 가로 넘침 없음, 좁은 화면(393×659)에서 아래 알림이 본문 버튼을 가리지 않기, 본문 바로가기, 메뉴 초점 가두기와 복귀, 배경 움직임 멈춤 버튼, Storybook 모든 스토리 axe 검사와 미리보기에 앱 CSP가 붙지 않음(문서 언어 ko).
  - **그리기**: 키보드만으로 그리기, 포인터 그리기와 되돌리기, 포인터로 찍은 뒤 Enter로 마치기, 손가락으로 그리고 어긋난 두 번 톡으로 마치기(Pixel 7 에뮬레이션), 라디오·체크박스에 초점이 있어도 되돌리기, 미리보기에서 되돌리기 단축키, 작업실 주소로 자모·배치 열기와 고르면 주소 바꾸기.
  - **저장**: 자동 저장, 두 탭에서 고친 작업이 서로 덮이지 않고 맞춰지기, 저장 실패 알림, 읽지 못한 저장 받기·지우기, 보관할 공간이 없으면 받기 전까지 덮어쓰지 않기, 바꾸고 바로 닫아도 저장.
  - **내보내기·미리보기**: 11,172자 OTF·WOFF·WOFF2 내려받아 서명(`OTTO`·`wOFF`·`wOF2`) 확인, WOFF2를 `FontFace`로 불러 브라우저 글꼴 검사기(OTS) 통과, 굵기를 더 골라 한 가족 ZIP 받기(항목 이름 확인, WOFF2 포함), 만들기 전 확인에서 빈 자모를 고르면 그 자모를 연 작업실로, 미리보기 글꼴과 588자 표, 미리보기 글 견본을 PNG 그림으로 저장(받은 파일의 PNG 서명 확인).
  - **가져오기**: 앱이 만든 양식 PDF를 다시 올려 pdf.js로 알아보기, 손으로 채운 양식 사진을 인식해 적용하기.
  - **오프라인**(세 파일):
    - `offline-network.spec.ts`: localhost 밖 요청을 모두 막고 처음 연 모든 화면이 외부 요청·axe 위반·콘솔 오류 없이 뜨기.
    - `offline-states.spec.ts`: 같은 조건에서 그리기·파생 규칙·영문 탭·미리보기·OTF·WOFF·WOFF2·ZIP·양식 PDF 받아 다시 올리기·사진 인식·표준 글꼴과 CMYK 색을 쓰는 PDF를 끝까지 쓰고, 상태마다 axe 위반·pdf.js 경고·외부 요청 없음.
    - `offline.spec.ts`: 한 번 연 뒤 연결이 끊겨도 새로 고침·다른 화면·주소로 바로 열기(서비스 워커), 설치 뒤 한 번도 쓰지 않은 PDF 가져오기·WOFF2를 연결이 끊긴 채 쓰기.
  - **배포·보안**: 배포 뒤처럼 화면 조각·워커를 받지 못하면 오류 화면과 새로 고침 안내, 첫 로딩 레이아웃 이동(CLS) 0.02 미만(4화면 × 2너비), 화면별 HTML의 조각·첫 화면 글꼴 미리 받기, 매니페스트·아이콘·공유 미리보기, 웹 폰트 OFL·WOFF2 압축기 사용 허락 전문(`licenses/`), 모든 화면 CSP 위반 없음.

jsdom에는 Web Worker가 없어 `vitest.setup.ts`에서 답하지 않는 워커로 둡니다. 실제 워커 동작은 E2E에서 확인합니다. E2E는 `reducedMotion: 'reduce'`로 돌립니다(앱은 이 설정이면 배경을 멈춤). CI처럼 GPU가 없으면 앱이 WebGL 배경 대신 CSS 배경을 쓰므로(소프트웨어 렌더러 거르기), README 화면 찍기(`pnpm screenshots`)만 macOS의 Metal로 배경을 그립니다.

## 자동 저장

작업은 localStorage `luminous-kr:project:v1`에 프로젝트 전체를 JSON으로 저장합니다(`entities/font/model/persistence.ts`, `store.ts`). 열쇠 이름의 `v1`은 열쇠 체계의 판이고, 저장하는 프로젝트 형식은 2.0.0부터 2판입니다(영문 `latin` 추가). 1판 저장은 그대로 읽어 다음 저장에서 2판으로 쓰고, 1.x 앱은 2판을 아래 '읽지 못하는 다른 탭 저장'으로 보고 덮어쓰지 않습니다.

| 상황 | 동작 |
|---|---|
| 고칠 때 | 0.4초 동안 더 바뀌지 않으면 저장. 탭을 닫거나 숨길 때(`pagehide`·`visibilitychange`)는 기다리지 않고 저장 |
| 저장 실패 | 저장 공간 초과·막힌 저장소를 화면 아래 경고(`role="alert"`)로 알리고, 다음 저장이 성공하면 거둠 |
| 다른 탭이 저장 | `storage` 이벤트가 오면 이벤트 값이 아니라 **지금 저장된 값**을 읽어(쌓였다 늦게 온 지난 이벤트를 거름), 이 탭이 마지막으로 쓰거나 맞춘 값과 다를 때만 그 작업으로 맞추고 되돌리기 기록을 비움(전체 스냅숏이라 다른 탭의 변경까지 되돌리지 않게). 이 탭은 다시 쓰지 않음 |
| 두 탭이 함께 고침 | 이 탭에 아직 쓰지 못한 변경(0.4초를 기다리는 중이거나 저장이 실패함)이 있을 때 다른 탭의 저장이 오면, 지금 보고 있는 탭의 변경이 가장 나중이므로 맞추지 않고 바로 씀(다른 탭이 이것을 받아 맞추며 알림). 다시 써도 실패하면 이 탭의 작업을 메모리에 두고 실패 알림을 유지. 전체 스냅숏이라 거의 동시에 고친 두 편집을 합치지는 않음 |
| 읽지 못한 저장 | 지우지 않고 따로 보관한 뒤 알림. 보관하지 못하면 자동 저장을 멈춤(아래 [읽지 못한 저장](#읽지-못한-저장)) |
| 읽지 못하는 다른 탭 저장 | 더 새 버전의 형식 등으로 저장되면 맞추지 않고, 그 작업을 덮어쓰지 않도록 **이 탭의 자동 저장을 멈추고** 새로 고침을 안내. storage 이벤트가 오기 전에 저장하려 해도, 쓰기 직전에 저장된 값을 확인해 본 적 없는 읽지 못하는 원문이면 덮어쓰지 않고 멈춤. 나중에 다른 탭이 읽을 수 있는 작업을 저장하면 멈춤을 풀고, 멈춘 동안 이 탭에서 고친 것이 있으면 맞추기 전에 먼저 씀 |
| 쓰기 차례 | 확인하고 쓰는 일은 모두 Web Locks의 같은 잠금 안에서 함(아래 [쓰기 차례](#쓰기-차례)) |

운영 주소의 출처(`ryushin01.github.io`)는 다른 GitHub Pages 프로젝트와 함께 쓰므로 저장 공간(약 5MB)도 나눠 씁니다. 큰 작업은 프로젝트 파일(.json)로 저장해 두라고 안내합니다.

### 읽지 못한 저장

- **보관**: 지우지 않고 원문마다 새 열쇠 `luminous-kr:project:v1:unreadable:<시각>`에 복사한 뒤 알립니다. 같은 원문은 한 번만 보관하고, 목록 하나를 읽고-고치고-쓰지 않아 다른 탭과 서로 덮지 않습니다.
- **원래 자리**는 비우지 않습니다(그사이 다른 탭이 쓴 새 작업을 지우지 않게. 보관했으니 다음 저장이 덮어써도 됨).
- **받기·지우기**: 화면에서 하나씩 받거나(한 번에 여러 파일을 받으면 브라우저가 막을 수 있음) 지울 수 있고, 다른 탭이 보관하거나 지우면 맞춥니다. 지울 때는 화면에 보여 준 원문의 열쇠만 지우고, 그 원문이 아직 원래 자리에 있으면 지금 작업으로 바로 써서 새로 고쳐도 다시 보관되지 않게 합니다.
- **보관할 공간이 없으면** 원래 자리에 두고 **'원래 작업 버리기'를 누르기 전까지 자동 저장을 멈춥니다**(받기만으로는 놓지 않음 — 내려받기가 막혀도 알 수 없으므로).
  - 그사이 다른 탭이 그 자리를 덮어쓰면 저장을 다시 켜고, 원문은 이 탭에서만 받을 수 있다고 알립니다(새로 고침 안내도 막음. 새로 고치기 직전에 저장소를 읽어 원래 자리·보관 열쇠에 같은 원문이 없는지 확인).
  - 다른 탭이 같은 원문을 보관하면 놓고 저장을 다시 켭니다.
  - 놓거나 버릴 때 다른 탭이 원래 자리를 이미 새 작업으로 바꿨으면(이벤트 전이라도) 덮지 않고 받아 맞춥니다.

### 쓰기 차례

localStorage에는 확인하고 쓰기를 한 번에 하는 방법이 없어, 저장된 값을 확인한 직후 다른 탭이 쓴 새 작업을 덮을 수 있습니다.

- **잠금 안에서 쓰는 것**: 자동 저장, 보관 원문 지우기, 원래 작업 버리기, 다른 탭 저장을 받은 뒤 쓰기는 모두 Web Locks의 같은 잠금(`luminous-kr:project:v1:write`) 안에서 확인하고 바로 씁니다.
- **잠금 없이 쓰는 세 경우**: 탭을 닫기 직전 저장(기다릴 수 없음), 잠금을 2초 넘게 받지 못함(멈춘 탭), Web Locks 없음.
- **버린 원문 바꿔 쓰기**: 버린 원문을 지금 작업으로 바꿔 쓰는 일이 잠금을 기다리는 사이 새로 고치거나 닫으면 닫기 직전 저장이 마저 바꿔 씁니다(원래 자리가 이미 다른 작업이면 덮지 않음). 쓰지 못하거나 원래 자리를 읽지 못하면(남았는지 모름) 새로 고침이 쓰지 못한 변경으로 알립니다.
- **남는 한계**: 잠금은 같은 잠금 안에서 쓰는 쓰기끼리만 차례를 맞춥니다. 잠금 없이 쓰는 세 경우는 같은 몇 ms 안에 겹치면 다른 탭의 확인과 쓰기 사이에 끼어들 수 있고, 브라우저가 다른 탭의 저장을 이 탭에 전하기까지의 아주 짧은 틈도 남습니다. 닫히는 탭의 변경은 동기로 써야 잃지 않는데 탭 사이 순서를 맞추는 수단(Web Locks·IndexedDB 트랜잭션)은 모두 비동기라, 둘을 함께 가질 수 없어 받아들인 한계입니다. 막으려면 탭마다 따로 쓰고 나중에 합치는 저장 구조가 필요합니다.

## 배포 뒤 열린 탭

GitHub Pages는 배포할 때 이전 파일을 남기지 않아, 배포 전에 연 탭이 아직 받지 않은 화면 조각·워커·pdf.js를 찾으면 404가 됩니다.

- **알아보기**: `shared/lib/app-update`가 이런 오류(브라우저마다 다른 문구, `vite:preloadError`, `WorkerLoadError`)를 알아보고 앱 전체에 알리면, 화면 아래 새로 고침 안내(`features/app-update`)가 나타납니다. 화면을 그리다 난 오류는 `src/app/layout`의 오류 경계(`RouteError`)가 받습니다.
- **새로 고침**: 기다리던(또는 실패한) 자동 저장을 먼저 씁니다. 새로 고치면 잃는 것이 남으면 새로 고치지 않고 까닭(`ReloadBlock`: 저장 공간 초과 등으로 쓰지 못한 변경, 이 탭에만 남은 원래 작업, 둘 다)을 알린 뒤 버리고 새로 고칠지를 따로 고르게 합니다.
- **버리기**는 알린 까닭에만 듣고, 그 뒤 잃을 것이 늘었으면 새로 고치지 않고 늘어난 까닭으로 다시 확인받습니다.

## 글꼴

화면의 제목과 본문은 같은 짝을 씁니다. 영문·숫자는 **Syne**, 한글은 **IBM Plex Sans KR**입니다(`src/app/styles/tokens.css`의 `--font-display`·`--font-body`). IBM Plex Sans KR은 OFL 예약 이름(Plex) 때문에 이름을 바꾼 `LuminousSans`로, 화면 문구에 쓰인 글자만 담은 파일과 나머지 글자 조각을 `pnpm fonts`로 만듭니다(fontTools 필요). JSX 글자·속성값과 HTML에 쓴 이름 있는 엔티티(`&lsquo;` 등)는 화면에 나오는 그 글자로 세고, `pnpm fonts --list`로 모은 글자를 볼 수 있습니다.

두 글꼴은 SIL OFL 1.1이라 사본마다 저작권과 사용 허락을 함께 줍니다. 줄인 파일마다 원본의 저작권·라이선스 설명·라이선스 주소(이름 ID 0·13·14)를 남기고, 빌드(`postbuild`)는 OFL 전문을 `licenses/LuminousSans-OFL.txt`·`licenses/Syne-OFL.txt`에 둡니다. 화면 글자가 빠졌거나 줄인 파일에 이 이름 항목이 없으면 `fonts.test.ts`가 실패합니다.

## 접근성 점검

KWCAG 2.2 항목을 직접 확인한 내용입니다.

| 항목 | 처리 |
|---|---|
| 5.1.1 대체 텍스트 | 글리프 그림은 숨기고 글자를 숨긴 텍스트로 함께 둠, WebGL 배경·진행 그림은 꾸밈(aria-hidden) |
| 5.3.1 표 구성 | 588자 표·규칙 표에 caption·scope, 가로 스크롤 영역에 이름과 tabindex |
| 5.4.3 명도 대비 | 모든 글자색 4.5:1 이상(토큰 계산), 선택된 밝은 칸 위 꼬리표 색 보정 |
| 6.1.1 키보드 | 그리기 판(application 역할)에서 화살표·스페이스·Enter·Esc·Delete, 획 옮기기 버튼, APG 탭 |
| 6.1.2 초점 | 화면을 옮기면 새 화면 h1로 초점(메뉴로 옮겨 닫을 때는 메뉴 버튼이 초점을 되가져가지 않음), 메뉴를 닫으면 여는 버튼으로 복귀, 만드는 중에도 버튼 초점 유지(aria-disabled), 화면 아래 알림만큼 아래를 비워(scroll-padding-bottom) 초점·버튼이 알림 밑에 가려지지 않음 |
| 6.1.4 문자 단축키 | 글자 하나 단축키는 그리기 판에 초점이 있을 때만 |
| 6.2.2 정지 | 배경 움직임 멈추기 버튼, 운영체제 '동작 줄이기'면 처음부터 멈춤 |
| 6.4.1 반복 영역 건너뛰기 | 본문 바로가기 |
| 6.4.2 제목 | 화면마다 문서 제목, 정적 HTML 사본에도 제목 |
| 6.5.1 단일 포인터 | 점은 누르기만으로 찍고, 끌기(꼭짓점 이동)는 버튼으로도 가능. 손가락·펜은 두 번 톡(350ms·24px 안)으로 획을 마침(iOS Safari는 dblclick을 보내지 않음), '획 마치기' 버튼도 있음 |
| 7.3.1 오류 정정 | aria-invalid(잘못된 값일 때만) + aria-describedby·aria-errormessage, 원인과 고치는 방법, 첫 오류 칸으로 초점 |

화면 낭독기로 직접 들어 보는 확인(VoiceOver, NVDA)은 사람이 해야 합니다.

## AI 자모 확인 모델

작업실의 'AI 자모 확인'은 TensorFlow.js 작은 CNN(`src/pages/studio/worker/jamo-model/`: `model.json`·`jamo-weights.bin`)을 자모 인식 워커(`jamo-guess.worker.ts`)에서 씁니다.

- 다시 만들기: `pnpm train:jamo`(이 기기에서 약 1시간). 기본 자모 24자 뼈대(`entities/font/model/preset.ts`)를 점 흔들기·늘이기·기울이기·돌리기·옮기기·떨림·굵기로 흔들어 28×28 그림(`pages/studio/lib/jamo-raster.ts`)으로 만들고, 고정한 난수로 학습합니다. 흔들지 않은 기본 뼈대 24자를 하나라도 틀리면 저장하지 않고 실패합니다.
- 모델: conv 8 → pool → conv 16 → pool → dense 32 → 24(softmax), 가중치 약 58KB. 평가 결과는 `model.json`의 `evaluation`에 남습니다.
- 받기: 작업실에서 "지금 그림 확인"을 처음 누를 때 워커와 가중치를 받습니다. 서비스 워커는 둘을 설치 뒤 따로 받아(WARM) 처음 쓰기 전에 연결이 끊겨도 됩니다.

