/**
 * 한글 음절 조합 표의 공개 API입니다. 다른 곳은 jamo.ts를 직접 가리키지 않고 이 파일로만 가져옵니다.
 */
export {
  COMPAT_CONSONANTS,
  COMPAT_JAMO_FIRST,
  COMPAT_JAMO_LAST,
  LEAD_COUNT,
  LEAD_NAMES,
  LEADS,
  SYLLABLE_BASE,
  SYLLABLE_COUNT,
  SYLLABLE_LAST,
  TAIL_COUNT,
  TAIL_NAMES,
  TAILS,
  VOWEL_COUNT,
  VOWEL_NAMES,
  VOWELS,
  composeCode,
  composeSyllable,
  decomposeCode,
  decomposeSyllable,
  isCompatJamoCode,
  isSyllableCode,
  uniqueSyllables,
  vowelShape,
} from './jamo.ts'
export type { SyllableParts, VowelShape } from './jamo.ts'
