# CI · 배포

## CI (`.github/workflows/ci.yml`)

pull request와 main push마다 실행합니다. 같은 브랜치에 새 커밋이 오면 이전 실행은 취소합니다.

모든 작업은 `pnpm check <단계>`(`scripts/check.mjs`)를 불러, 로컬에서 `pnpm check`로 같은 검사를 돌릴 수 있습니다.

1. **바뀐 경로**(`dorny/paths-filter`): 마크다운·`docs/`만 바뀌었으면 아래 무거운 작업을 건너뛰고 **문서 서식** 작업(`pnpm format:check`)만 돌립니다.
2. **정적 검사 · 단위 · 성능 기록**(빌드와 동시에): `pnpm check static unit perf` — 린트·FSD·형식·타입, 단위 시험과 커버리지 기준(로직 계층 80%, 전체는 2.0.5 측정값 이상), 커버리지 표와 성능 기록(11,172자 계산·OTF 만들기 시간)을 작업 요약(`$GITHUB_STEP_SUMMARY`)에 씁니다.
3. **빌드 · 크기 예산**: `pnpm check build` — `build:all`과 크기 예산(`.size-limit.json`). 만든 `dist`를 결과물로 넘깁니다(1일).
4. **E2E (엔진 × 2조각)**: 크로미움·WebKit을 각각 `--shard=1/2`·`2/2`로 나눠 넷이 동시에. `dist`를 받아 `pnpm check e2e -- --project=<엔진> --shard=<n>/2`. 시각 회귀(`e2e/visual.spec.ts`)는 크로미움에서만, 기준 그림이 없으면 `new-snapshots-*`로 올리고 실패합니다.
5. **Lighthouse**: `dist`를 받아 `pnpm check lhci`(접근성·권장 사항·검색 100점, 성능은 2.0.5 CI 최저값 0.69 아래면 경고만).
6. **결과**(`Lint · Typecheck · Test · Build · E2E`): 저장소 보호 규칙의 필수 검사 이름. 위 작업이 모두 통과하거나 건너뛰어야 통과합니다.

- 캐시: pnpm 저장소(`setup-node`), Vite·Storybook 빌드 캐시(`node_modules/.vite`, `node_modules/.cache`), Playwright 브라우저(`~/.cache/ms-playwright`, 판·엔진별. 있으면 시스템 의존성만 설치). 원격 캐시는 쓰지 않습니다.
- 리포트는 실패할 때만 올리고 7일 보관합니다: `coverage-report`, `playwright-report-<엔진>`(보고서·추적·시각 차이 그림), `lighthouse-report`.

pnpm 12는 허용하지 않은 의존성의 빌드 스크립트가 있으면 CI 설치를 실패로 끝냅니다. 의존성을 추가한 뒤 `pnpm ignored-builds`로 확인하고 필요한 것만 `pnpm approve-builds <패키지>`로 `pnpm-workspace.yaml`의 `allowBuilds`에 넣습니다(지금은 esbuild만).

## GitHub Pages (`.github/workflows/pages.yml`)

main에 push하면 `BASE_PATH=/LuminousKR/`로 빌드해 배포합니다. 수동 실행(`workflow_dispatch`)으로 다른 브랜치를 골라도 배포 잡의 `if: github.ref == 'refs/heads/main'`과 `github-pages` 환경의 배포 브랜치 규칙(main만)이 막습니다.

- 앱: https://ryushin01.github.io/LuminousKR/
- Storybook: https://ryushin01.github.io/LuminousKR/storybook/

정적 호스팅에서는 `/studio` 같은 주소로 바로 들어오면 파일이 없어 404가 납니다. 그래서 `scripts/postbuild.mjs`가 빌드 뒤에 다음을 합니다.

- **화면별 사본**: 화면마다 `index.html` 사본(문서 제목 포함)을 만들어 200으로 열리게 하고, 없는 주소는 `404.html`(같은 앱)이 받아 '없는 화면'을 보여 줍니다.
- **조각 미리 받기**: 사본마다 그 화면 조각의 JS(`modulepreload`)·CSS를 넣어, 진입 JS를 받은 뒤 화면 조각을 다시 요청하는 왕복을 없앱니다(빌드 매니페스트 `dist/.vite/manifest.json`으로 찾고 다 쓰면 지움).
- **글꼴 미리 받기**: 모든 화면의 첫 화면에 쓰는 글꼴(LuminousSans 화면 글자 400·600·700, Syne 영문)을 `<link rel="preload" as="font">`로 미리 받아, 늦게 도착한 글꼴로 제목 줄 수가 바뀌며 아래가 밀리지 않게 합니다.

Web Worker(`engine.worker`)와 글꼴·이미지는 기준 경로를 따라 상대 경로로 묶이므로 하위 경로에서도 그대로 동작합니다.

## 되돌리는 방법

GitHub Pages에는 이전 배포로 돌리는 단추가 없습니다. 옛 코드를 다시 배포합니다. 배포 직후 문제가 생기면 원인을 고치기 전에 먼저 되돌립니다.

1. 문제 배포와 직전 정상 배포를 찾습니다.

   ```bash
   gh run list -w pages.yml -L 10      # 문제 배포의 커밋과 직전 성공한 배포를 찾음
   ```

2. (급할 때) 직전 정상 배포의 실행을 다시 돌려 그때의 커밋을 배포합니다: `gh run rerun <직전 정상 실행 번호>`. 임시 조치입니다. `main`에는 문제 코드가 남아 있어 다음 병합 때 다시 올라가므로 3번까지 해야 끝납니다. 이 방법은 아직 실제로 해 본 적이 없습니다.
3. 문제 커밋을 되돌리는 PR을 병합합니다. `main`에 올라가면 `Pages`가 다시 배포합니다(`main`에 직접 푸시하지 않음).

   ```bash
   git fetch origin && git switch -c fix/revert-<PR 번호> origin/main
   git revert --no-commit <커밋>      # 여러 개면 최신 것부터
   git commit -m "fix: <무엇>을 되돌림"
   git push -u origin fix/revert-<PR 번호>
   gh pr create --fill && gh pr checks --watch
   gh pr merge --squash
   ```

### 되돌린 뒤 확인

- `gh run list -w pages.yml -L 3`: 되돌린 커밋의 `Pages`가 성공했는지
- 앱 https://ryushin01.github.io/LuminousKR/ 과 Storybook https://ryushin01.github.io/LuminousKR/storybook/ 이 200인지
- 버전: 앱 머리글·바닥글의 `v<버전>`이 되돌린 커밋의 `package.json`과 같은지. 버전을 올리지 않은 변경을 되돌렸으면 바뀌지 않으므로 문제였던 화면을 직접 봅니다
- 옛 화면이 계속 보이면 새로 고칩니다. 화면(HTML)은 네트워크를 먼저 씁니다([보안과 공유](#보안과-공유)의 서비스 워커)

## 보안과 공유

- **CSP**: `vite.config.ts`의 `contentSecurityPolicy` 플러그인이 앱 프로덕션 빌드의 HTML에만 `<meta http-equiv="Content-Security-Policy">`를 넣습니다.
  - 내용: 스크립트·워커 같은 출처, eval 금지, 인라인 style 속성·`blob:`·`data:` 그림 허용.
  - 넣지 않는 곳: 개발 서버(HMR), Storybook 빌드(미리보기의 인라인 설정 스크립트 때문에 `.storybook/main.ts`의 `viteFinal`에서 뺌).
- **Referrer-Policy**: `index.html`의 `<meta name="referrer" content="strict-origin-when-cross-origin">`로 넣고 E2E(`e2e/launch.spec.ts`)가 모든 화면에서 확인합니다.
- **넣지 못하는 헤더**: GitHub Pages는 응답 헤더를 바꿀 수 없어 `frame-ancestors`·`X-Frame-Options`·`X-Content-Type-Options`·`Permissions-Policy`는 넣지 못합니다(호스팅을 옮기면 헤더로, [로드맵](../ROADMAP.md)).
- **공유 미리보기**: `index.html`에 운영 주소 기준의 `og:*`·트위터 카드·`canonical`이 있고, `postbuild`가 화면별 사본의 `og:url`·`canonical`을 그 화면 주소로 바꿉니다. `404.html`은 `noindex`.
- **웹 앱 매니페스트**: `public/manifest.webmanifest`와 `public/icons/`(192·512·마스크). 주소는 매니페스트 기준 상대 경로라 하위 경로(`/LuminousKR/`)에서도 맞습니다.
- **서비스 워커**(오프라인): `postbuild`가 `scripts/sw-template.js`에 빌드 결과를 채워 `sw.js`를 씁니다. 앱은 프로덕션 빌드에서 첫 화면을 다 연 뒤 등록합니다(`src/app/lib/registerServiceWorker.ts`).
  - 화면(HTML)은 네트워크를 먼저 쓰고 연결이 없을 때만 저장해 둔 것을 씁니다. 그래서 온라인이면 지금처럼 새로 고치면 새 판이 열립니다(갱신 안내 없이 `skipWaiting`).
  - 해시가 붙은 `assets/`는 캐시를 먼저 씁니다. 설치할 때 화면별 HTML, JS·CSS, 화면 글자 글꼴을 미리 받습니다(약 1 MB). 쓸 때만 불러오는 pdf.js와 그 자료(표준 글꼴·WASM·색 프로필)·WOFF2 압축기(약 3.9 MB)는 설치를 마친 뒤 페이지가 `'warm'`을 보내면 따로 받아(`WARM` 목록, 데이터 절약 모드면 건너뜀), 한 번도 쓰지 않은 채 연결이 끊겨도 PDF 가져오기·WOFF2가 됩니다. 글자 조각과 한중일 문자표는 쓸 때 저장합니다.
  - pdf.js 자료는 pdf.js가 '주소 + 원래 파일 이름'으로 받아서 해시 없이 `assets/pdfjs-<판>/`에 둡니다(`vite.config.ts`의 `pdfjsData`, 판 번호가 경로에 있어 캐시 먼저와 맞음). 앞 판 정리 목록(`KNOWN_ASSETS`)은 이 하위 폴더까지 셉니다.
  - 이번 판과 바로 앞 판의 자산만 남겨, 배포 전에 연 탭이 옛 화면 조각을 찾아도 캐시에서 받습니다.
  - 서버가 `Vary: Origin`을 붙여도 대조되도록 캐시를 찾을 때 Vary를 보지 않습니다(자산은 이름이 내용마다 다름).
  - E2E는 서비스 워커를 막고(`serviceWorkers: 'block'`, 요청 가로채기로 흉내 낸 실패가 캐시에 가려지지 않게) 오프라인 시험만 켭니다.
- **웹 폰트·WASM 사용 허락**: 배포하는 두 글꼴(LuminousSans·Syne)은 SIL OFL 1.1이라, `postbuild`가 OFL 전문을 `licenses/LuminousSans-OFL.txt`·`licenses/Syne-OFL.txt`로 함께 둡니다(줄인 글꼴 파일의 이름 표에도 저작권·라이선스 설명·주소가 있음). WOFF2 압축에 쓰는 WASM도 함께 배포하므로 `brotli-wasm`의 Apache-2.0 전문(`postbuild`가 복사)과 그 안의 rust-brotli 전문(BSD-3-Clause·MIT, `public/licenses/`)을 둡니다. pdf.js와 그 자료(Liberation Sans OFL·Foxit 표준 글꼴, OpenJPEG·JBIG2·qcms WASM, 색 프로필)의 사용 허락도 `licenses/pdfjs-*.txt`로 둡니다.

