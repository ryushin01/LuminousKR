# 디자인 시스템

검은 우주 배경 위의 빛(Luminous)을 콘셉트로 합니다. 토큰은 `src/app/styles/tokens.css`, 공용 부품은 `src/shared/ui`, 문서·시험은 Storybook(`pnpm storybook`, 운영 https://ryushin01.github.io/LuminousKR/storybook/)에 있습니다.

## 토큰(`tokens.css`)

| 종류   | 변수                                                                                                                     |
| ------ | ------------------------------------------------------------------------------------------------------------------------ |
| 면     | `--c-void` `--c-space` `--c-panel` `--c-panel-raised` `--c-panel-glass`                                                  |
| 선     | `--c-line` `--c-line-strong` `--c-control-line`(입력칸·버튼 테두리, 배경 대비 3:1 이상) `--c-orbit`                       |
| 글자   | `--c-text` `--c-text-dim` `--c-text-faint`                                                                               |
| 강조   | `--c-accent` `--c-accent-hover` `--c-accent-ink` `--c-accent-soft` `--c-glow` `--c-focus`                                |
| 상태   | `--c-danger` `--c-success`                                                                                               |
| 글꼴   | `--font-display`·`--font-body`(영문 Syne, 한글 LuminousSans), `--font-mono`                                              |
| 모양   | `--radius-s/m/l/full`, `--space-1`~`--space-8`, `--gutter`, `--header-height`, `--content-max`, `--ease-out`, `--shadow-glow` |

글자색은 모든 면 색에서 4.5:1 이상(KWCAG 5.4.3)입니다. 색·간격은 토큰으로만 쓰고 값을 직접 적지 않습니다.

## 공용 부품(`shared/ui`)

`Button`, `Icon`, `Logo`, `NoticeCard`, `PageHeader`, `Panel`, `RangeField`, `Segmented`, `SelectField`, `StatusMessage`, `Tabs`, `TextField`. 각각 CSS Modules와 스토리(`*.stories.tsx`)가 있고, Storybook `a11y.test: 'error'`로 axe 위반이 있으면 시험이 실패합니다.

- 슬라이더·하나 고르기 묶음·탭은 Ark UI(`@ark-ui/solid`)로 만들고 키보드·ARIA 동작을 Ark가 맡습니다. 그대로 둔 것과 이유는 `docs/development.md`의 '공용 조작 부품과 Ark UI'
- 조작 크기 24×24px 이상, 초점 표시(`:focus-visible`)를 지우지 않습니다
- 전역 도구 클래스는 `visually-hidden`뿐이고, 나머지 CSS 클래스는 CSS Modules의 camelCase입니다(Stylelint `selector-class-pattern`)

## 형식 검사

CSS는 Stylelint(`stylelint-config-standard`)와 Prettier로 검사합니다(`pnpm lint:css`, `pnpm format:check`). 시각 회귀(`e2e/visual.spec.ts`)가 모든 화면과 스토리를 기준 그림과 비교합니다.
