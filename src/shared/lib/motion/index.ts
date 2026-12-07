/**
 * 배경 애니메이션 멈춤 설정(KWCAG 2.2 "정지 기능 제공")을 앱 전체가 함께 씁니다.
 * 처음에는 운영체제의 "동작 줄이기" 설정을 따르고, 사용자가 바닥글에서 바꾸면 그 선택을 기억합니다.
 */
import { createSignal } from 'solid-js'

// localStorage에 선택을 둘 열쇠. 앱 이름을 앞에 붙여 다른 사이트·기능과 겹치지 않게 합니다
const STORAGE_KEY = 'luminous-kr:motion-paused'

// 처음 값: 저장된 선택 → 없으면 운영체제 설정
function initial(): boolean {
  try {
    // globalThis를 쓰면 브라우저·시험 환경 어디서나 같은 코드로 닿습니다. ?.는 없으면 undefined로 넘어갑니다
    const saved = globalThis.localStorage?.getItem(STORAGE_KEY)
    // 저장된 'true'/'false' 글자를 불리언으로
    if (saved !== null && saved !== undefined) return saved === 'true'
  } catch {
    // 사생활 보호 모드처럼 저장소에 닿기만 해도 예외가 나면 운영체제 설정만 따릅니다
  }
  // (prefers-reduced-motion: reduce)가 맞으면 처음부터 멈춤
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

// 모듈 맨 위의 신호라 바닥글 단추와 배경이 같은 값을 봅니다
const [paused, setPaused] = createSignal(initial())

// 읽기만 내보내고, 바꾸기는 저장까지 하는 아래 함수로만
export const motionPaused = paused

// 값을 바꾸고 다음 방문을 위해 저장합니다
export function setMotionPaused(value: boolean): void {
  setPaused(value)
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, String(value))
  } catch {
    // 저장하지 못하면 이번 방문에서만 유지됩니다
  }
}
