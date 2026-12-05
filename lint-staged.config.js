// 커밋할 때 바뀐 파일에만 ESLint·Stylelint(--fix)와 Prettier를 돌린다.
export default {
  '*.{ts,tsx,js,jsx,mjs,cjs}': ['eslint --fix --max-warnings 0', 'prettier --write'],
  '*.css': ['stylelint --fix', 'prettier --write'],
  '*.{json,yml,yaml}': ['prettier --write'],
}
