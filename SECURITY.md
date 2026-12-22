# 보안 정책

## 취약점 제보

공개 이슈나 PR에 취약점 내용을 적지 말고, 저장소의 **Security 탭 → Report a vulnerability**(GitHub 비공개 취약점 신고)로 알려 주세요.

- 포함할 내용: 영향받는 화면, 재현 단계, 예상 영향
- 확인 회신은 영업일 기준 3일 안을 목표로 하고, 고쳐진 버전을 낼 때까지 비공개로 다룹니다
- 지원 버전은 최신 릴리스입니다

## 데이터

서버가 없는 정적 웹 앱입니다. 그린 획·올린 사진·PDF·만든 글꼴은 브라우저 안에서만 처리하고 어디에도 보내지 않습니다. 자동 저장은 이 브라우저의 `localStorage`(`luminous-kr:project:v1`)에만 남습니다. 사용자의 획·사진·글꼴을 외부로 보내는 코드를 넣지 않으며, 외부로 요청을 보내면 오프라인 E2E(`e2e/offline-network.spec.ts`, `e2e/offline-states.spec.ts`)가 실패합니다.

## 비밀값

앱이 읽는 비밀값은 없습니다. Pages 빌드만 `BASE_PATH=/LuminousKR/`를 씁니다. `.env`를 커밋하지 않고 `VITE_*`에 비밀값을 넣지 않습니다.

## 콘텐츠 보안 정책(CSP)

`vite.config.ts`의 `contentSecurityPolicy` 플러그인이 앱 프로덕션 HTML에 `<meta http-equiv="Content-Security-Policy">`를 넣습니다(스크립트·워커 같은 출처, eval 금지). Referrer-Policy는 `index.html`의 `<meta name="referrer" content="strict-origin-when-cross-origin">`로 넣습니다. GitHub Pages는 응답 헤더를 바꿀 수 없어 `frame-ancestors`·`X-Frame-Options`·`X-Content-Type-Options`·`Permissions-Policy`는 넣지 못합니다(호스팅을 옮기면 헤더로, `ROADMAP.md`). E2E가 모든 화면의 CSP 위반이 없는지 검사합니다. 자세한 내용은 `docs/DEPLOYMENT.md`.

## 열어 들이는 파일

프로젝트 파일(JSON)과 자동 저장은 열 때 형식과 판을 검사하고, 읽지 못하는 저장은 덮어쓰지 않습니다(`entities/font`의 `model/validate.ts`). 사진·PDF는 브라우저 안(Web Worker, pdf.js)에서만 읽습니다.

## 의존성

- 의존성의 빌드 스크립트는 허용 목록(`pnpm-workspace.yaml`의 `allowBuilds`, 지금은 esbuild만)에 있는 것만 실행하고, 목록에 없으면 CI 설치가 실패합니다
- 하위 의존성 취약점은 `pnpm-workspace.yaml`의 `overrides`로 고친 버전에 맞춥니다
- Dependabot PR은 같은 변경을 ryushin01 커밋으로 다시 만들어 병합합니다
