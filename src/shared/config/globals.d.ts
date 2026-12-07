/**
 * 빌드할 때 Vite가 값을 채워 넣는 전역 상수의 타입 선언입니다.
 * .d.ts 파일은 코드가 아니라 "이런 이름이 있다"는 약속만 TypeScript에 알려 줍니다.
 */
// package.json의 version 글자. vite.config.ts의 define이 빌드 때 이 이름을 실제 문자열로 바꿔 끼웁니다
declare const __APP_VERSION__: string
