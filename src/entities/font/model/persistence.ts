/**
 * 작업 중인 프로젝트를 브라우저 저장소(localStorage)에 읽고 쓰는 일을 맡습니다.
 * 핵심 원칙: 읽을 수 없는 저장본(옛·새 버전, 손상)은 절대 지우거나 덮어쓰지 않고 따로 "보관"합니다.
 */
import type { FontProject } from './types.ts'
// 저장본을 읽을 때 모양을 검사하고 빠진 값을 채우는 함수(validate.ts)
import { normalizeProject } from './validate.ts'

/** 작업 중인 프로젝트를 자동 저장하는 열쇠 */
// localStorage의 키. 뒤의 v1은 저장 형식 이름표이고, 형식이 바뀌어도 옛 저장을 읽을 수 있게 합니다
export const STORAGE_KEY = 'luminous-kr:project:v1'
/**
 * 읽지 못한 저장 원문을 지우지 않고 옮겨 두는 열쇠의 앞부분. 원문마다 열쇠를 하나씩 씁니다
 * (목록 하나를 읽고-고치고-쓰면 그사이 다른 탭이 쓴 것을 덮으므로, 더하기·지우기가 열쇠 하나만 건드리게).
 */
export const UNREADABLE_PREFIX = `${STORAGE_KEY}:unreadable:`

/** 이 앱의 탭들이 저장 원문을 확인하고 쓰는 차례를 맞추는 Web Lock 이름 */
// Web Locks API의 잠금 이름. 같은 이름의 잠금은 한 번에 한 탭만 가질 수 있습니다
const WRITE_LOCK = `${STORAGE_KEY}:write`
/** 잠금을 이만큼 기다려도 받지 못하면(멈춘 탭이 받아 둔 채 실행하지 못하는 등) 잠금 없이 씁니다. */
const WRITE_LOCK_WAIT_MS = 2000

/** 저장 결과. quota: 저장 공간이 모자람, unavailable: 브라우저가 저장소를 막음 */
export type SaveOutcome = 'ok' | 'quota' | 'unavailable'

/**
 * 다른 탭과 쓰기 차례를 맞춰(Web Locks) task를 부릅니다. localStorage에는 확인하고 쓰기를 한 번에 하는 방법이 없으므로,
 * task가 잠금 안에서 기다리지 않고 저장된 값을 확인하고 쓰면, 같은 잠금을 쓰는 다른 탭의 쓰기가 그 사이에 끼어들지 않습니다.
 * Web Locks가 없으면(옛 브라우저, 보안 출처가 아님) 바로 부르고, 잠금을 오래 받지 못하면 잠금 없이 부릅니다.
 * 잠금은 비동기로 주므로 탭을 닫기 직전처럼 기다릴 수 없는 저장은 이 함수를 거치지 않고 바로 씁니다.
 */
// task를 잠금 안에서 실행해, 다른 탭이 "확인하고 쓰는" 사이에 끼어들지 못하게 합니다
export function withWriteLock(task: () => void): void {
  // 잠금 기능이 없는 환경(옛 브라우저, https가 아닌 곳)에서는 undefined
  const locks: LockManager | undefined = globalThis.navigator?.locks
  if (!locks) {
    task()
    return
  }
  // task가 이미 실행됐는지. 잠금을 못 받은 경우와 task 안에서 난 오류를 구별하려는 표시입니다
  let ran = false
  const run = () => {
    ran = true
    task()
  }
  // 2초 안에 잠금을 못 받으면 기다림을 취소하는 장치
  const waiting = new AbortController()
  const timer = setTimeout(() => waiting.abort(), WRITE_LOCK_WAIT_MS)
  locks
    .request(WRITE_LOCK, { signal: waiting.signal }, run)
    .catch((error: unknown) => {
      // 잠금을 받지 못한 채 그만뒀으면 잠금 없이 씁니다. task 안에서 난 오류는 그대로 드러냅니다.
      if (ran) throw error
      run()
    })
    .finally(() => clearTimeout(timer))
}

/** 보관한 읽지 못한 원문 하나 */
export type KeptText = { key: string; text: string }

/** 저장소에 닿지 못하면(사생활 보호 설정 등으로 접근만 해도 예외) undefined */
// 사생활 보호 모드 등에서는 localStorage에 접근만 해도 예외가 나므로 try로 감쌉니다
export function projectStorage(): Storage | undefined {
  try {
    return globalThis.localStorage ?? undefined
  } catch {
    return undefined
  }
}

// 저장 공간 초과 오류인지. 브라우저마다 이름이 달라 여러 경우를 확인합니다
function isQuotaError(error: unknown): boolean {
  if (!(error instanceof DOMException)) return false
  // 옛 Firefox는 이름이 다르고, 옛 WebKit은 code 22만 줍니다.
  return (
    error.name === 'QuotaExceededError' ||
    error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    error.code === 22
  )
}

export function serializeProject(project: FontProject): string {
  return JSON.stringify(project)
}

/** 저장 원문을 프로젝트로 읽습니다. 형식이 맞지 않으면 예외 */
// JSON으로 읽고(실패하면 예외) 모양을 검사해 프로젝트로 만듭니다
export function parseSaved(text: string): FontProject {
  return normalizeProject(JSON.parse(text))
}

/** 지금 저장되어 있는 원문 (없거나 저장소에 닿지 못하면 null) */
export function readSavedText(storage: Storage | undefined): string | null {
  return tryReadSavedText(storage) ?? null
}

/** 지금 저장되어 있는 원문. 없으면 null, 저장소에 닿지 못했거나 읽다 실패하면 undefined(값 없음과 구분할 때) */
// 반환 세 가지를 구별합니다: 글자(있음), null(저장된 것이 없음), undefined(읽을 수 없음)
export function tryReadSavedText(storage: Storage | undefined): string | null | undefined {
  try {
    return storage ? storage.getItem(STORAGE_KEY) : undefined
  } catch {
    return undefined
  }
}

/** 지금 보관 열쇠들에 있는 원문 (보관한 차례대로) */
// 저장소 전체를 훑어 보관 열쇠로 시작하는 항목을 모읍니다. 열쇠 이름에 시각이 들어 있어 정렬하면 보관한 차례대로입니다
export function readKept(storage: Storage | undefined): KeptText[] {
  if (!storage) return []
  try {
    const kept: KeptText[] = []
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i)
      if (!key?.startsWith(UNREADABLE_PREFIX)) continue
      const text = storage.getItem(key)
      if (text !== null) kept.push({ key, text })
      // 지우지 못해도 화면에서는 닫습니다.
    }
    return kept.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
  } catch {
    return []
  }
}

// 같은 밀리초에 여러 개를 보관해도 열쇠가 겹치지 않게 하는 일련번호
let keySeq = 0
/** 보관한 차례대로 정렬되는 새 보관 열쇠 */
// 시각(36진수, 10자리로 맞춤) + 일련번호 + 무작위 글자
function newKeptKey(): string {
  keySeq += 1
  const time = Date.now().toString(36).padStart(10, '0')
  const tail = `${keySeq.toString(36)}${Math.random().toString(36).slice(2, 8)}`
  return `${UNREADABLE_PREFIX}${time}-${tail}`
}

// 불러온 결과. project가 null이면 쓸 수 있는 저장본이 없다는 뜻
export type LoadResult = {
  project: FontProject | null
  /**
   * 이 탭이 저장소와 맞춰진 기준이 되는 저장 원문. 읽은 프로젝트의 원문이거나,
   * 읽지 못했지만 보관했으므로 덮어써도 되는 원문입니다.
   */
  text: string | null
  /** 보관 열쇠에 둔 읽지 못한 원문들 (전에 보관한 것과 이번에 보관한 것) */
  kept: KeptText[]
  /**
   * 읽지 못했는데 저장 공간이 모자라 보관하지 못하고 원래 자리에만 있는 원문.
   * 사용자가 받아 두고 버리기 전까지 자동 저장이 덮어쓰면 안 됩니다.
   */
  inPlace: string | null
}

/**
 * 저장된 작업을 읽습니다.
 * 읽지 못하면 원문을 새 보관 열쇠에 복사해 둡니다(이미 같은 원문을 보관했으면 그대로).
 * 원래 자리는 비우지 않습니다. 그사이 다른 탭이 쓴 새 작업을 지울 수 있고, 보관했으니 다음 저장이 덮어써도 됩니다.
 * 저장 공간이 모자라 보관하지 못하면 원래 자리에만 있다고(inPlace) 알립니다.
 */
// 앱을 시작할 때 한 번 부릅니다
export function loadSaved(storage: Storage | undefined): LoadResult {
  const empty: LoadResult = { project: null, text: null, kept: [], inPlace: null }
  if (!storage) return empty
  let text: string | null
  try {
    text = storage.getItem(STORAGE_KEY)
  } catch {
    return empty
  }
  const kept = readKept(storage)
  // 저장된 것이 없으면(처음 방문) 빈 결과
  if (!text) return { ...empty, kept }
  try {
    // 읽는 데 성공한 보통의 경우
    return { project: parseSaved(text), text, kept, inPlace: null }
  } catch {
    // 이미 같은 원문을 보관해 두었으면 다시 보관하지 않습니다
    if (kept.some((entry) => entry.text === text)) return { ...empty, text, kept }
    const key = newKeptKey()
    try {
      // 읽지 못한 원문을 지우지 않고 새 열쇠에 복사해 둡니다
      storage.setItem(key, text)
    } catch {
      return { ...empty, kept, inPlace: text }
    }
    return { ...empty, text, kept: [...kept, { key, text }] }
  }
}

/** 저장 원문을 씁니다. 실패해도 예외를 던지지 않고 까닭을 돌려줍니다. */
// 예외를 던지지 않고 결과 이름('ok'·'quota'·'unavailable')으로 돌려줘, 부르는 쪽이 안내를 고를 수 있게 합니다
export function writeSaved(storage: Storage | undefined, text: string): SaveOutcome {
  if (!storage) return 'unavailable'
  try {
    storage.setItem(STORAGE_KEY, text)
    return 'ok'
  } catch (error) {
    return isQuotaError(error) ? 'quota' : 'unavailable'
  }
}

/**
 * 보여 준 보관 원문의 열쇠만 지우고, 지금 남아 있는 보관 원문을 돌려줍니다.
 * 열쇠마다 따로 지우므로 그사이 다른 탭이 더한 원문은 지우지 않습니다.
 */
// 열쇠를 하나씩 지워, 그사이 다른 탭이 새로 보관한 원문은 건드리지 않습니다
export function removeKept(storage: Storage | undefined, keys: readonly string[]): KeptText[] {
  for (const key of keys) {
    try {
      storage?.removeItem(key)
    } catch {
      // 지우지 못해도 화면에서는 닫습니다.
    }
  }
  return readKept(storage)
}
