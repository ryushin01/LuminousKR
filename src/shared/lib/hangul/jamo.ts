/**
 * 한글 음절 조합 표 (유니코드 Hangul Syllables 블록, U+AC00 '가' ~ U+D7A3 '힣')
 *
 * 현대 한글 음절 11,172자는 유니코드에 "초성 → 중성 → 종성" 순서로 빈틈없이 늘어서 있어 계산으로 오갈 수 있습니다.
 *   음절 코드 = 0xAC00 + (초성 번호 × 21 + 중성 번호) × 28 + 종성 번호
 * 예: '각' = 0xAC00 + (0 × 21 + 0) × 28 + 1. 이 앱은 자모를 이 번호(L0, V0, T1 …)로 부릅니다.
 */

// 첫 음절 '가'의 코드
export const SYLLABLE_BASE = 0xac00
// 초성 19자
export const LEAD_COUNT = 19
// 중성 21자
export const VOWEL_COUNT = 21
// 종성 27자 + 받침 없음 1 = 28
export const TAIL_COUNT = 28
// 19 × 21 × 28 = 11,172
export const SYLLABLE_COUNT = LEAD_COUNT * VOWEL_COUNT * TAIL_COUNT
// 마지막 음절 '힣'의 코드
export const SYLLABLE_LAST = SYLLABLE_BASE + SYLLABLE_COUNT - 1

/**
 * 초성 19자. 화면에는 호환 자모 글자(ㄱ, U+3131 쪽)로 보여 줍니다.
 * as const: 배열을 읽기 전용 튜플로 굳혀, 글자 하나하나가 타입이 됩니다
 */
export const LEADS = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const // prettier-ignore

/** 중성 21자 */
export const VOWELS = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ',
  'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ',
] as const // prettier-ignore

/** 종성 27자. 0번 빈 글자는 "받침 없음"이라 번호와 위치가 맞습니다 */
export const TAILS = [
  '', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ',
  'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const // prettier-ignore

/** 초성의 이름(화면 낭독기와 title에 씀) */
export const LEAD_NAMES = [
  '기역', '쌍기역', '니은', '디귿', '쌍디귿', '리을', '미음', '비읍', '쌍비읍', '시옷',
  '쌍시옷', '이응', '지읒', '쌍지읒', '치읓', '키읔', '티읕', '피읖', '히읗',
] as const // prettier-ignore

/** 중성의 소리 이름 */
export const VOWEL_NAMES = [
  '아', '애', '야', '얘', '어', '에', '여', '예', '오', '와', '왜',
  '외', '요', '우', '워', '웨', '위', '유', '으', '의', '이',
] as const // prettier-ignore

/** 종성의 이름(겹받침은 두 자음 이름을 이어 씀) */
export const TAIL_NAMES = [
  '', '기역', '쌍기역', '기역시옷', '니은', '니은지읒', '니은히읗', '디귿', '리을',
  '리을기역', '리을미음', '리을비읍', '리을시옷', '리을티읕', '리을피읖', '리을히읗',
  '미음', '비읍', '비읍시옷', '시옷', '쌍시옷', '이응', '지읒', '치읓', '키읔', '티읕',
  '피읖', '히읗',
] as const // prettier-ignore

/**
 * 중성의 모양 갈래. 모양에 따라 초성·종성이 놓일 자리(배치)가 달라집니다.
 * - vertical: 세로 모음(ㅏ ㅐ ㅑ ㅒ ㅓ ㅔ ㅕ ㅖ ㅣ). 초성 오른쪽에 놓임
 * - horizontal: 가로 모음(ㅗ ㅛ ㅜ ㅠ ㅡ). 초성 아래에 놓임
 * - mixed: 섞임 모음(ㅘ ㅙ ㅚ ㅝ ㅞ ㅟ ㅢ). 아래와 오른쪽을 함께 감쌈
 */
export type VowelShape = 'vertical' | 'horizontal' | 'mixed'

// 중성 번호 순서대로 적은 모양 갈래(VOWELS와 한 칸씩 짝)
const VOWEL_SHAPES: readonly VowelShape[] = [
  'vertical', 'vertical', 'vertical', 'vertical', 'vertical', 'vertical', 'vertical',
  'vertical', 'horizontal', 'mixed', 'mixed', 'mixed', 'horizontal', 'horizontal',
  'mixed', 'mixed', 'mixed', 'horizontal', 'horizontal', 'mixed', 'vertical',
] // prettier-ignore

// 중성 번호의 모양 갈래. 범위를 벗어난 번호는 조용히 넘어가지 않고 오류로 알립니다
export function vowelShape(vowel: number): VowelShape {
  const shape = VOWEL_SHAPES[vowel]
  if (!shape) throw new RangeError(`중성 번호가 범위를 벗어났습니다: ${vowel}`)
  return shape
}

// 음절을 나눈 세 번호
export type SyllableParts = { lead: number; vowel: number; tail: number }

// 코드가 '가'~'힣' 안인지
export function isSyllableCode(code: number): boolean {
  return code >= SYLLABLE_BASE && code <= SYLLABLE_LAST
}

// 세 번호로 음절 코드를 만듭니다. tail = 0은 "받침 없음"의 기본값입니다
export function composeCode(lead: number, vowel: number, tail = 0): number {
  if (lead < 0 || lead >= LEAD_COUNT || vowel < 0 || vowel >= VOWEL_COUNT) {
    throw new RangeError(`초성·중성 번호가 범위를 벗어났습니다: ${lead}, ${vowel}`)
  }
  if (tail < 0 || tail >= TAIL_COUNT) {
    throw new RangeError(`종성 번호가 범위를 벗어났습니다: ${tail}`)
  }
  // 맨 위 머리말의 공식 그대로
  return SYLLABLE_BASE + (lead * VOWEL_COUNT + vowel) * TAIL_COUNT + tail
}

// 코드 대신 글자 한 자로
export function composeSyllable(lead: number, vowel: number, tail = 0): string {
  return String.fromCharCode(composeCode(lead, vowel, tail))
}

// 음절 코드를 세 번호로 나눕니다(composeCode의 거꾸로). 음절이 아니면 null
export function decomposeCode(code: number): SyllableParts | null {
  if (!isSyllableCode(code)) return null
  const index = code - SYLLABLE_BASE
  return {
    // 한 초성에 588자(21 × 28)가 들어 있으므로 588로 나눈 몫이 초성
    lead: Math.floor(index / (VOWEL_COUNT * TAIL_COUNT)),
    // 588 안에서 28로 나눈 몫이 중성
    vowel: Math.floor((index % (VOWEL_COUNT * TAIL_COUNT)) / TAIL_COUNT),
    // 28로 나눈 나머지가 종성
    tail: index % TAIL_COUNT,
  }
}

// 글자 한 자를 나눕니다. codePointAt(0)은 빈 문자열이면 undefined를 돌려줍니다
export function decomposeSyllable(char: string): SyllableParts | null {
  const code = char.codePointAt(0)
  return code === undefined ? null : decomposeCode(code)
}

// 글에서 한글 음절만 처음 나온 순서대로 한 번씩 뽑습니다(Set은 넣은 순서를 지킴)
export function uniqueSyllables(text: string): string[] {
  const seen = new Set<string>()
  // for…of로 문자열을 돌면 이모지처럼 두 칸짜리 글자도 한 글자로 받습니다
  for (const char of text) {
    const code = char.codePointAt(0)
    if (code !== undefined && isSyllableCode(code)) seen.add(char)
  }
  return [...seen]
}

// 호환 자모 블록(U+3131 ㄱ ~ U+3163 ㅣ): 음절이 아닌 낱자 ㄱ, ㅏ를 쓸 때의 글자
export const COMPAT_JAMO_FIRST = 0x3131
export const COMPAT_JAMO_LAST = 0x3163

/** 호환 자모 자음 30자의 블록 안 순서(겹받침도 섞여 있어 초성·종성 목록과 순서가 다름) */
export const COMPAT_CONSONANTS = [
  'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ',
  'ㅀ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const // prettier-ignore

// 코드가 호환 자모 블록 안인지
export function isCompatJamoCode(code: number): boolean {
  return code >= COMPAT_JAMO_FIRST && code <= COMPAT_JAMO_LAST
}
