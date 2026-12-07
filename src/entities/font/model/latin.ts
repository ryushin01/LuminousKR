/**
 * 영문·숫자·문장부호: ASCII 인쇄 글자 94자(U+0021~U+007E).
 * 한글 자모처럼 획의 뼈대만 그리고, 굵기·대비·끝 모양·이음·기울기는 프로젝트의 획 스타일을 함께 씁니다.
 * 빈칸(U+0020)은 원래 글꼴에 따로 들어 있습니다.
 */
import { presetLatin } from './latin-preset.ts'
import type { FontProject, Stroke } from './types.ts'

export { LATIN_GUIDES } from './latin-preset.ts'

// 영문·숫자·문장부호 94자는 ASCII 0x21('!')부터 0x7e('~')까지입니다
export const LATIN_FIRST = 0x21
export const LATIN_LAST = 0x7e

/** 94자 (번호 차례) */
// 94자를 번호 차례로 담은 배열. Array.from의 length 옵션으로 개수만큼 만들고, 번호를 글자로 바꿉니다
export const LATIN_CHARS: readonly string[] = Array.from(
  { length: LATIN_LAST - LATIN_FIRST + 1 },
  (_, i) => String.fromCharCode(LATIN_FIRST + i),
)

export const isLatinCode = (code: number): boolean => code >= LATIN_FIRST && code <= LATIN_LAST

// 글자 하나(길이 1)이고 범위 안일 때만 참
export const isLatinChar = (value: string): boolean =>
  value.length === 1 && isLatinCode(value.charCodeAt(0))

export type LatinGroup = 'upper' | 'lower' | 'digit' | 'symbol'

// 글자를 대문자·소문자·숫자·기호로 나눕니다(작업실 탭 구분용)
export function latinGroup(char: string): LatinGroup {
  if (char >= 'A' && char <= 'Z') return 'upper'
  if (char >= 'a' && char <= 'z') return 'lower'
  if (char >= '0' && char <= '9') return 'digit'
  return 'symbol'
}

/** 기호 32자의 이름 (화면 낭독기와 작업실 제목에 씀) */
// 기호 32자의 한국어 이름. Readonly<Record<…>>는 바꿀 수 없는 글자→이름 표
const SYMBOL_NAMES: Readonly<Record<string, string>> = {
  '!': '느낌표',
  '"': '큰따옴표',
  '#': '샵',
  $: '달러',
  '%': '퍼센트',
  '&': '앰퍼샌드',
  "'": '작은따옴표',
  '(': '여는 괄호',
  ')': '닫는 괄호',
  '*': '별표',
  '+': '더하기',
  ',': '쉼표',
  '-': '붙임표',
  '.': '마침표',
  '/': '빗금',
  ':': '쌍점',
  ';': '쌍반점',
  '<': '작음 기호',
  '=': '등호',
  '>': '큼 기호',
  '?': '물음표',
  '@': '골뱅이',
  '[': '여는 대괄호',
  '\\': '역빗금',
  ']': '닫는 대괄호',
  '^': '캐럿',
  _: '밑줄',
  '`': '억음 부호',
  '{': '여는 중괄호',
  '|': '세로 막대',
  '}': '닫는 중괄호',
  '~': '물결표',
}

/** 예: '대문자 A', '소문자 a', '숫자 0', '물음표 ?' */
// 화면 낭독기와 제목에 쓰는 이름. 예: '대문자 A', '물음표 ?'
export function latinLabel(char: string): string {
  switch (latinGroup(char)) {
    case 'upper':
      return `대문자 ${char}`
    case 'lower':
      return `소문자 ${char}`
    case 'digit':
      return `숫자 ${char}`
    default:
      return `${SYMBOL_NAMES[char] ?? '기호'} ${char}`
  }
}

/** 이 글자의 그림: 직접 그린 것, 없으면 기본 뼈대 */
// 직접 고친 그림이 있으면 그것, 없으면 기본 뼈대. ?. 는 앞이 없으면 undefined로 멈추는 안전한 접근입니다
export function latinDrawing(
  project: FontProject,
  char: string,
): { readonly strokes: readonly Stroke[] } {
  return project.latin[char]?.drawing ?? { strokes: presetLatin(char)?.strokes ?? [] }
}

/** 기본 뼈대의 너비 (틀 높이 = 1) */
// 기본 너비를 모르는 글자는 0.5로
export function defaultLatinWidth(char: string): number {
  return presetLatin(char)?.width ?? 0.5
}

/** 이 글자의 뼈대 너비 (틀 높이 = 1): 고친 너비, 없으면 기본 너비 */
// 고친 너비가 있으면 그 값(??는 앞이 null·undefined일 때만 뒤를 씀. 0도 유효한 값으로 취급)
export function latinWidth(project: FontProject, char: string): number {
  return project.latin[char]?.width ?? defaultLatinWidth(char)
}
