# LuminousKR - 한글 모듈 글꼴 조합기

[![CI](https://github.com/ryushin01/LuminousKR/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ryushin01/LuminousKR/actions/workflows/ci.yml)
![version](https://img.shields.io/badge/version-2.2.2-ff6a1a)
![Storybook](https://img.shields.io/badge/Storybook-10-FF4785?logo=storybook&logoColor=white)

초·중·종성 획의 뼈대만 그리면 한글 11,172자를 조합해 OTF·WOFF·WOFF2 글꼴 파일로 내보내는 웹 도구입니다. 자모 24자만 그려도 겹자음·겹받침·섞임 모음과 모든 음절이 만들어지고, 영문·숫자·문장부호 94자는 같은 획 스타일을 입는 기본 뼈대로 들어 있어 고쳐 쓸 수 있습니다. 손으로 쓴 양식의 사진·스캔 PDF를 올려 획을 인식해 가져올 수도 있습니다.

**[바로 써 보기](https://ryushin01.github.io/LuminousKR/)** · [Storybook](https://ryushin01.github.io/LuminousKR/storybook/)

> **프로젝트 상태:** 개인 **포트폴리오 프로젝트**(v2.2.2)입니다. 서버 없이 브라우저 안에서만 동작하며, 그린 획·올린 사진·만든 글꼴 파일은 어디에도 보내지 않습니다. 화면 글꼴은 Syne(영문)과 IBM Plex Sans KR(한글)이고, 미리보기 견본은 이 조합기가 기본 프리셋으로 만든 글꼴로 그립니다.

## 목차

- [핵심 화면](#핵심-화면)
- [주요 기능](#주요-기능)
- [기술 스택](#기술-스택)
- [시작하기](#시작하기)
- [프로젝트 구조](#프로젝트-구조)
- [문서](#문서)
- [웹 폰트](#웹-폰트)
- [출처](#출처)

## 핵심 화면

화면의 손글씨 양식 사진은 테스트용으로 그린 가상 그림입니다.

| 홈 | 작업실 |
|---|---|
| ![검은 우주의 일식 배경 위에 '획을 그으면 11,172자가 빛납니다' 제목과 굵기 맛보기 견본 글자](docs/images/home.jpg) | ![초성·중성·종성·영문·숫자·기호 탭이 있는 자모·글자 고르기, ㄱ 초성의 뼈대와 윤곽을 보여 주는 그리기 판, 배치별 미리보기와 AI 자모 확인, 획 스타일](docs/images/studio.jpg) |

| 가져오기 | 미리보기 |
|---|---|
| ![손글씨 양식 사진에서 인식한 자모 칸 그림과 찾은 뼈대, 적용 체크 상자](docs/images/import.jpg) | ![견본 글 고르기와 미리 볼 글 입력칸, 미리보기 글꼴로 그린 '다람쥐 헌 쳇바퀴에 타고파' 견본과 오른쪽의 획 스타일](docs/images/preview.jpg) |

| 내보내기 | 안내 |
|---|---|
| ![글꼴 정보 입력칸, '빈 자모가 없습니다'라는 만들기 전 확인, 11,172칸이 모두 켜진 진행 그림](docs/images/export.jpg) | ![조합의 원리 안내: 뼈대에 굵기를 입히는 방식과 여섯 가지 배치(벌) 설명](docs/images/guide.jpg) |

| 모바일 홈 | 모바일 작업실 |
|---|---|
| <img src="docs/images/mobile-home.jpg" alt="좁은 화면의 홈: 위쪽 일식과 제목" width="240"> | <img src="docs/images/mobile-studio.jpg" alt="좁은 화면의 그리기 판" width="240"> |

## 주요 기능

| 화면 | 내용 |
|---|---|
| 작업실 | 직선·곡선·원 도구, 격자 맞춤(12·24·48칸), 꼭짓점 끌기, 키보드만으로 그리기, 획 목록, 되돌리기·다시하기 |
| 작업실 | 배치(벌)별 따로 그리기, 자동으로 만든 자모(ㄲ·ㅘ·ㄺ 등) 가져와 고치기, 굵기·가로획 대비·끝 모양·꺾임·기울기·글자 틀, 주소로 자모·배치 열기(`/studio?jamo=L5&layout=D`) |
| 작업실 | 영문·숫자·문장부호 94자: 안내선(어센더·대문자 높이·x높이·기준선·디센더)이 있는 판에서 기본 뼈대 고치기, 글자 너비, 앞뒤 글자와 함께 보기, 주소로 열기(`/studio?char=A`) |
| 작업실 | AI 자모 확인: 그린 뼈대가 기본 자모 24자 중 어느 것에 가까운지 TensorFlow.js 작은 CNN이 확률 상위 3개로 알려 주고, 고른 자모와 다르면 획을 확인하라고 안내(워커에서 실행, "지금 그림 확인"을 누른 뒤에만 받음) |
| 가져오기 | 인쇄용 손글씨 양식 PDF(3종), 사진·스캔·PDF 인식(표식으로 원근 바로잡기, 세선화·뼈대 추적, ㅇ 타원 판정), 펜 굵기 가져오기, 양식 없이 그림 한 장 |
| 미리보기 | 입력한 글자만 담은 실제 글꼴 파일(FontFace)로 글 그리기, 그 글을 만든 글꼴로 그린 그림(PNG)으로 저장, 초성별 588자 표로 11,172자 확인 |
| 내보내기 | 만들기 전 확인(빈 자모와 획이 빠지는 음절 수, 그 자모를 연 작업실로), 영문·한국어 글꼴 이름, 사용 허락, OTF(CFF)·WOFF·WOFF2 만들기, 영문·숫자·문장부호 넣기·빼기, 굵기 여러 벌을 한 가족으로 묶어 ZIP 하나로(Thin~Black), 11,172칸이 빛나는 진행 그림, 만든 글꼴로 써 보기 |
| 공통 | 브라우저 자동 저장(여러 탭 맞추기, 저장 실패 알림, 읽지 못한 저장 보관), 프로젝트 파일(.json) 저장·열기, 배포 뒤 새로 고침 안내, 홈 화면에 추가(웹 앱 매니페스트), 한 번 연 뒤에는 연결이 끊겨도 열림(서비스 워커), WebGL 우주 배경과 움직임 멈춤, 번호 붙은 주 메뉴(01 홈~05 내보내기)와 전체 메뉴 |

조합 엔진은 뼈대에 두께를 입혀(Clipper2) 겹친 획을 합치고, 둥근 부분을 베지어 곡선으로 다시 맞춘 뒤 opentype.js로 파일을 씁니다. 조합·글꼴 만들기와 이미지 인식은 모두 Web Worker에서 돌아 화면이 멈추지 않습니다(11,319글리프 약 1.2초).

## 기술 스택

![SolidJS, TypeScript, Vite, Vitest, pnpm, GitHub Actions, HTML, CSS](https://skillicons.dev/icons?i=solidjs,ts,vite,vitest,pnpm,githubactions,html,css)

| 구분 | 사용 기술 |
|---|---|
| 프레임워크 | SolidJS 1.9, @solidjs/router, TypeScript, Vite 8 |
| UI 부품 | Ark UI 5(@ark-ui/solid, Zag.js) — 슬라이더·세그먼트·탭. 겉모양은 `data-part`·`data-state` 속성에 CSS Modules를 연결 |
| AI | TensorFlow.js(tfjs-core·layers·backend-cpu, 자모 인식 CNN을 Web Worker에서) |
| 글꼴·그래픽 | opentype.js 2, Clipper2(clipper2-ts), Web Worker, CompressionStream(WOFF), brotli-wasm(WOFF2), FontFace API, WebGL2(GLSL), SVG |
| 이미지·PDF | pdf.js(읽기), 직접 만든 PDF 쓰기, OffscreenCanvas, 적응형 이진화·호모그래피·Zhang–Suen 세선화 |
| 스타일 | CSS Modules, CSS 변수 토큰, 웹 폰트 Syne(영문)·IBM Plex Sans KR(한글) |
| 품질 | ESLint(eslint-plugin-solid, jsx-a11y), Prettier, Steiger(FSD), Vitest + Solid Testing Library, Playwright E2E(크로미움·WebKit, axe 접근성, 화면 폭별 넘침, 키보드·터치 그리기, 파일·인식 검증, Storybook 스토리 검사) |
| 문서 | Storybook 10 (storybook-solidjs-vite, addon-a11y) |
| 배포 | GitHub Pages, GitHub Actions |

## 시작하기

Node.js 26(`.nvmrc`)과 pnpm 12가 필요합니다.

```bash
nvm use
corepack enable pnpm
pnpm install
pnpm dev    # http://localhost:5173
```

| 명령 | 설명 |
|---|---|
| `pnpm build` / `build:all` | 프로덕션 빌드 / Storybook까지 함께 빌드 |
| `pnpm storybook` | Storybook 개발 서버 (`http://localhost:6006`) |
| `pnpm lint` / `lint:css` / `lint:fsd` / `typecheck` | ESLint / Stylelint(CSS) / FSD 구조 검사 / 타입 검사 |
| `pnpm check` | CI와 같은 검사 전부(정적 검사 → 단위·커버리지 → 빌드·크기 예산 → 성능 기록 → E2E → Lighthouse). `pnpm check static unit`처럼 단계만 고를 수 있음 |
| `pnpm test` / `test:coverage` | 엔진·인식·화면 단위 테스트 / 커버리지 기준(로직 계층 80%)까지 |
| `pnpm test:e2e` | 프로덕션 빌드의 실제 화면 검사(axe·오프라인·시각 회귀 포함, 먼저 `build:all` 필요) |
| `pnpm size` / `lhci` / `perf` | 번들 크기 예산(size-limit) / Lighthouse(결과는 `.lighthouseci/`) / 11,172자 계산·OTF 만들기 시간 기록 |
| `pnpm screenshots` | README 화면(`docs/images`) 다시 찍기 (먼저 `pnpm build` 필요) |
| `pnpm fonts` | 제목·본문 한글 글꼴(LuminousSans)의 화면 글자 파일과 조각 다시 만들기 (fontTools 필요) |

비밀값(`.env`) 없이 `pnpm install` → `pnpm dev`, `pnpm build` → `pnpm preview`가 그대로 됩니다. 글꼴·워커·WASM(brotli)·pdf.js가 모두 저장소 안에 있고 외부로 보내는 요청이 없어, 인터넷이 끊겨도 처음 연 화면까지 모두 됩니다. pdf.js가 PDF를 그릴 때 따로 받는 표준 글꼴·WASM 해독기·색 프로필도 사이트 안(`assets/pdfjs-<판>/`)에 있고, 한 번 연 뒤에는 서비스 워커가 pdf.js·WOFF2 압축기까지 받아 두어 쓰기 전에 연결이 끊겨도 PDF 가져오기·WOFF2가 됩니다. E2E가 localhost 밖 요청을 막고 모든 화면(`e2e/offline-network.spec.ts`)과 그리기·파생 규칙·미리보기·OTF·WOFF·WOFF2·ZIP·양식 PDF·사진·PDF 인식(`e2e/offline-states.spec.ts`)을, 연결을 끊고 서비스 워커로 다시 연 경우(`e2e/offline.spec.ts`)를 확인합니다.

전체 명령과 규칙은 [개발 가이드](docs/DEVELOPMENT.md)를 참고하세요.

## 프로젝트 구조

[Feature-Sliced Design](https://feature-sliced.design) 계층으로 나눕니다.

```
src/
├─ app/        진입점, 라우터, 공통 레이아웃, 전역 스타일·웹 폰트
├─ pages/      홈, 작업실(그리기 판), 가져오기(양식·인식 워커), 미리보기, 내보내기, 안내
├─ widgets/    머리글·전체 메뉴, WebGL 우주 배경
├─ features/   획 스타일 조절, 프로젝트 저장·열기, 자동 저장 알림
├─ entities/
│  └─ font/    자모 모델·배치·파생 규칙, 조합 엔진, 조합 워커, 글리프 표시
└─ shared/     한글 표, 기하·곡선 맞춤, OTF·WOFF·WOFF2·PDF 쓰기, 이미지 처리, 워커 RPC, 공용 UI
```

## 문서

| 문서 | 내용 |
|---|---|
| [개발 가이드](docs/DEVELOPMENT.md) | 구조, 명령, 테스트, 글꼴, 접근성 점검 |
| [CI · 배포](docs/DEPLOYMENT.md) | GitHub Actions, GitHub Pages, 화면별 HTML |
| [조합 원리](docs/engine.md) | 뼈대 모델, 여섯 배치, 파생 규칙, 굵기 입히기·곡선 맞춤, 글꼴 파일 구성 |
| [손글씨 가져오기](docs/import.md) | 양식 PDF, 표식·원근 바로잡기, 세선화·뼈대 추적, 적용 |
| [아키텍처](docs/ARCHITECTURE.md) | 계층, 데이터 흐름, 브라우저 안 실행, 저장과 호환 |
| [시퀀스 다이어그램](docs/sequence-diagrams.md) | 그리기·자동 저장, 미리보기 조합, 내보내기, 손글씨 가져오기, 오프라인·배포 뒤 새로 고침 |
| [디자인 시스템](docs/DESIGN_SYSTEM.md) | 색·글꼴·간격 토큰과 공용 UI |
| [런북](docs/RUNBOOK.md) | 배포 확인, 장애 대응, 되돌리기 |
| [로드맵](ROADMAP.md) | 마일스톤과 다음 후보 |
| [보안](SECURITY.md) | 보안 정책과 신고 방법 |
| [버전 기록](CHANGELOG.md) | 버전별 변경 내용 |

## 웹 폰트

| 글꼴 | 저작자 | 사용 허락 | 원본 |
|---|---|---|---|
| Syne (화면 글꼴, 영문·숫자) | Bonjour Monde, Lucas Descroix 외 | SIL OFL 1.1 | [Google Fonts](https://fonts.google.com/specimen/Syne) · [Fontsource](https://fontsource.org/fonts/syne) |
| IBM Plex Sans KR (화면 글꼴, 한글. 줄인 파일 이름은 `LuminousSans`) | IBM Corp. (Mike Abbink, Bold Monday) | SIL OFL 1.1 | [google/fonts](https://github.com/google/fonts/tree/main/ofl/ibmplexsanskr) |

글꼴은 모두 같은 사이트에서 제공하고(외부 CDN 없음), IBM Plex Sans KR은 화면 글자 파일과 글자 묶음별 조각으로 나눕니다([개발 가이드 · 글꼴](docs/DEVELOPMENT.md#글꼴), OFL 전문 `scripts/fonts/ibm-plex-sans-kr/OFL.txt`). 배포본의 `licenses/`에 두 글꼴의 OFL 전문과 WOFF2 압축기(brotli-wasm·rust-brotli)의 사용 허락 전문을 함께 둡니다([LuminousSans](https://ryushin01.github.io/LuminousKR/licenses/LuminousSans-OFL.txt) · [Syne](https://ryushin01.github.io/LuminousKR/licenses/Syne-OFL.txt)). 기본 프리셋(Luminous Modular), 아이콘, 우주 배경(WebGL), 공유 이미지와 화면 사진은 이 프로젝트에서 직접 만들었습니다.

## 출처

| 자료 | 저작자 | 사용 허락 | 원본 |
|---|---|---|---|
| opentype.js (OTF 쓰기) | Frederik De Bleser | MIT | [opentype.js](https://github.com/opentypejs/opentype.js) |
| Clipper2 (두께 입히기·합치기) | Angus Johnson(원작), Jeremy Tribby(TypeScript 이식) | BSL-1.0 | [clipper2-ts](https://github.com/countertype/clipper2-ts) |
| pdf.js (PDF 읽기) | Mozilla | Apache-2.0 | [pdf.js](https://github.com/mozilla/pdf.js) |
| TensorFlow.js (자모 인식, 확인을 누른 뒤에만 받음) | Google | Apache-2.0 | [tfjs](https://github.com/tensorflow/tfjs) |
| SolidJS (화면) | Ryan Carniato | MIT | [solid](https://github.com/solidjs/solid) |
| Ark UI·Zag.js (슬라이더·세그먼트·탭) | Chakra Systems(Segun Adebayo 외) | MIT | [ark](https://github.com/chakra-ui/ark) · [zag](https://github.com/chakra-ui/zag) |
| brotli-wasm (WOFF2 압축, WOFF2를 만들 때만 받음) | Tim Perry(HTTP Toolkit) | Apache-2.0 | [brotli-wasm](https://github.com/httptoolkit/brotli-wasm) |
| rust-brotli (brotli-wasm 안의 압축기) | Dropbox, Brotli Authors | BSD-3-Clause·MIT | [rust-brotli](https://github.com/dropbox/rust-brotli) |
