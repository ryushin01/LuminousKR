/**
 * 되돌리기·다시하기 키보드 단축키입니다. 되돌리기 기록은 앱 전체 공통이라 모든 화면에서 듣습니다.
 */
import { onCleanup, onMount } from 'solid-js'
import { redo, undo } from '@/entities/font'

// 글자를 입력하는 칸의 type. 이 칸에서는 브라우저의 글자 되돌리기를 그대로 씁니다
const TEXT_INPUT_TYPES = new Set([
  'text',
  'search',
  'email',
  'url',
  'tel',
  'password',
  'number',
  'date',
  'datetime-local',
  'month',
  'week',
  'time',
])

/**
 * 글자를 입력하는 중인지. 라디오·체크박스·슬라이더·셀렉트·버튼은 입력 중이 아니므로
 * 이때는 프로젝트 되돌리기가 듣습니다(도구를 고르면 초점이 라디오에 있어 자주 있는 경우)
 */
export function isEditingText(target: EventTarget | null): boolean {
  // instanceof로 요소인지 확인하면 이 줄 아래에서 HTMLElement의 속성을 안전하게 씁니다
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true
  return target instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(target.type)
}

// 키 입력이 되돌리기·다시하기 단축키면 그 동작을, 아니면 null
export function undoShortcutOf(event: KeyboardEvent): 'undo' | 'redo' | null {
  // ⌘(Mac)나 Ctrl(Windows)이 눌려야 하고, Alt가 함께면 다른 단축키라 무시합니다
  if (!(event.metaKey || event.ctrlKey) || event.altKey || isEditingText(event.target)) return null
  // Shift를 누르면 대문자가 오므로 소문자로 맞춥니다
  const key = event.key.toLowerCase()
  // Shift + Z는 다시하기, Z만은 되돌리기. Ctrl + Y도 다시하기
  if (key === 'z') return event.shiftKey ? 'redo' : 'undo'
  if (key === 'y' && !event.shiftKey) return 'redo'
  return null
}

/** 앱 전체에 단축키를 겁니다. 화면에서 사라지면 리스너를 떼도록 AbortController의 signal 하나로 묶었습니다 */
export function useUndoShortcuts(): void {
  const onKeyDown = (event: KeyboardEvent) => {
    const action = undoShortcutOf(event)
    if (!action) return
    // 브라우저 기본 동작(예: 페이지 되돌리기)을 막고 프로젝트 되돌리기만 합니다
    event.preventDefault()
    if (action === 'undo') undo()
    else redo()
  }
  const listening = new AbortController()
  onMount(() => document.addEventListener('keydown', onKeyDown, { signal: listening.signal }))
  onCleanup(() => listening.abort())
}
