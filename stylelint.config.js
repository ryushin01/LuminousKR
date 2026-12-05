export default {
  extends: ['stylelint-config-standard'],
  rules: {
    // CSS 모듈 클래스는 이 저장소의 기존 이름 관례인 camelCase를 쓰고, 전역 도구 클래스(`visually-hidden`)만 kebab-case입니다.
    'selector-class-pattern': [
      '^([a-z][a-zA-Z0-9]*|[a-z]+(-[a-z]+)+)$',
      {
        message: (name) =>
          `클래스 "${name}"는 camelCase(전역 도구 클래스는 kebab-case)여야 합니다.`,
      },
    ],
  },
  ignoreFiles: [
    'dist/**',
    'storybook-static/**',
    'coverage/**',
    'public/**',
    'playwright-report/**',
    'test-results/**',
    '.lighthouseci/**',
  ],
}
