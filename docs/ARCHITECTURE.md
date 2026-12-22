# 아키텍처

서버 없는 정적 웹 앱입니다(SolidJS 1.9, @solidjs/router, TypeScript 6, Vite 8). 결정 배경은 `docs/adr/001-browser-only-web-worker.md`.

## 계층

Feature-Sliced Design v2.1. 위 층이 아래 층을 가져오며 `pnpm lint:fsd`(Steiger)가 검사합니다. 층별 슬라이스 표는 `docs/DEVELOPMENT.md`의 '구조'에 있습니다.

```
app → pages → widgets → features → entities → shared
```

- `app`: 라우터(`routes`), 레이아웃(본문 바로가기·배경·머리글·바닥글·오류 경계), 되돌리기 단축키, 서비스 워커 등록, 전역 스타일
- `pages`: home, studio, import, preview, export, guide, not-found. 화면별 지연 로딩
- `entities/font`: 자모 모델·배치·파생 규칙, 조합 엔진, 조합 워커, 글리프 표시
- `shared`: 한글·기하·글꼴 파일·PDF·이미지·워커 RPC 등 업무와 무관한 도구와 공용 UI

## 데이터 흐름

```
그리기 판(획 뼈대) ─▶ 프로젝트 상태 ─▶ 자동 저장(localStorage luminous-kr:project:v1, 2판)
                         │
                         └─▶ 조합 워커(Clipper2로 굵기·합치기, 곡선 맞춤) ─▶ 글리프 ─▶ opentype.js ─▶ OTF/WOFF/WOFF2(+ZIP)
손글씨 양식 PDF·사진 ─▶ 인식 워커(pdf.js·이미지) ─▶ 획 ─▶ 프로젝트 상태
```

조합 원리는 `docs/engine.md`, 손글씨 가져오기는 `docs/import.md`, 흐름별 순서는 [시퀀스 다이어그램](sequence-diagrams.md).

## 브라우저 안 실행

- 무거운 계산(조합, 글꼴 만들기, 이미지 인식)은 모두 Web Worker에서 하고 화면 스레드는 그리기만 합니다(`shared/lib/worker-rpc`)
- 배경은 WebGL2(`widgets/cosmos-backdrop`)이며 멈춤 버튼과 `prefers-reduced-motion`을 지킵니다
- 서비스 워커(`scripts/sw-template.js` → `sw.js`)가 설치 뒤 오프라인 사용을 맡습니다(`docs/DEPLOYMENT.md`)

## 저장과 호환

자동 저장·프로젝트 파일 형식을 바꿀 때는 옛 판을 읽을 수 있게 하고, 읽지 못하는 저장은 덮어쓰지 않습니다. 여러 탭이 서로의 작업을 덮어쓰지 않게 맞춥니다.

## 배포

`pnpm build`(`vite build` + `scripts/postbuild.mjs`)가 화면별 HTML 사본·404·서비스 워커·`licenses/`를 만들고, GitHub Pages가 올립니다. 세부는 `docs/DEPLOYMENT.md`.
