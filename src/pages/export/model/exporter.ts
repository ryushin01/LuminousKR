/**
 * 글꼴 파일을 만들어 내려받게 준비하는 상태 기계입니다. 화면은 state·progress·result 값만 읽습니다.
 */
import { createSignal } from 'solid-js'
import { unwrap } from 'solid-js/store'
import {
  type BuildProgress,
  type BuildResult,
  type FontProject,
  buildFontFile,
  familyMemberNames,
  fontProject,
  strokeWeightFor,
  weightClassOf,
  zipFiles,
} from '@/entities/font'
import { isAssetLoadError } from '@/shared/lib/app-update'
import { RpcAbortError } from '@/shared/lib/worker-rpc'

export type ExportState = 'idle' | 'building' | 'done' | 'error'

/** 한글 글리프 수: 음절 11,172 + 호환 자모 51 */
export const HANGUL_GLYPHS = 11_223
/** 영문·숫자·문장부호 글리프 수 (ASCII 인쇄 글자) */
export const LATIN_GLYPHS = 94

/** 만들 글리프 수 (빈칸·.notdef 제외) */
export const totalGlyphs = (latin: boolean) => HANGUL_GLYPHS + (latin ? LATIN_GLYPHS : 0)

/** 만들지 못한 까닭과 할 일. 입력이 글꼴 규격에 담기지 않으면(RangeError) 다시 눌러도 같으므로 고칠 것만 알립니다. */
function buildErrorText(cause: unknown): string {
  if (isAssetLoadError(cause)) {
    // ChunkLoadError: 작업 스레드 안에서 나중에 받는 파일(WOFF2 압축기 WASM)을 받지 못함
    const what =
      cause instanceof Error && cause.name === 'ChunkLoadError'
        ? 'WOFF2 압축기를 받지 못했습니다'
        : '작업 스레드를 불러오지 못했습니다'
    return `글꼴 파일을 만들지 못했습니다. ${what}(새 버전이 나왔거나 연결이 끊겼을 수 있음). 화면 아래의 새로 고침을 눌러 주세요. 작업은 자동 저장되어 있습니다.`
  }
  const message = cause instanceof Error ? cause.message : String(cause)
  if (cause instanceof Error && cause.name === 'RangeError') {
    return `글꼴 파일을 만들지 못했습니다. ${message}`
  }
  return `글꼴 파일을 만들지 못했습니다(${message}). 잠시 뒤 다시 눌러 주세요.`
}

/** 굵기 여러 벌 가운데 지금 만드는 벌 */
export type MemberProgress = { index: number; total: number; weightClass: number }

/** 굵기 여러 벌을 한 가족으로 만든 결과 */
export type FamilyResult = {
  zip: ArrayBuffer
  members: { weightClass: number; fileBase: string; result: BuildResult }[]
}

/** 그 굵기 등급의 벌을 만들 프로젝트 (지금 굵기면 그대로, 아니면 그 등급의 획 굵기) */
export function memberProject(project: FontProject, weightClass: number): FontProject {
  const plain = structuredClone(unwrap(project))
  if (weightClassOf(plain.style.weight) !== weightClass) {
    plain.style.weight = strokeWeightFor(weightClass)
  }
  return plain
}

/**
 * 글꼴 파일 만들기.
 * 버튼을 빠르게 두 번 눌러도 한 번만 돌도록 동기 잠금(locked)을 씁니다.
 * (상태 신호는 다음 렌더에야 버튼을 막으므로 그 사이의 두 번째 클릭을 막지 못함)
 * 굵기를 여럿 고르면 벌마다 차례로 만들고(같은 작업 스레드), 모두 ZIP 하나로 묶습니다.
 */
/** OTF와 함께 만들 웹 글꼴 형식과 넣을 글자 범위 */
type BuildOptions = {
  woff: boolean
  woff2?: boolean
  /** 영문·숫자·문장부호도 넣을지 (기본 넣음) */
  latin?: boolean
}

// 만들기 한 번의 상태(대기·만드는 중·완료·오류)와 진행률을 들고, 취소도 여기서 맡습니다
export function createExporter(build = buildFontFile, zip = zipFiles) {
  const [state, setState] = createSignal<ExportState>('idle')
  const [progress, setProgress] = createSignal<BuildProgress | null>(null)
  const [member, setMember] = createSignal<MemberProgress | null>(null)
  const [result, setResult] = createSignal<BuildResult | null>(null)
  const [family, setFamily] = createSignal<FamilyResult | null>(null)
  const [error, setError] = createSignal('')
  const [resultHasLatin, setResultHasLatin] = createSignal(true)
  // 버튼을 빨리 두 번 누르는 것을 막는 즉시 잠금. 상태 신호는 다음 화면 그리기에야 버튼을 막으므로 따로 둡니다
  let locked = false
  let controller: AbortController | null = null

  // 굵기 여러 벌을 한 가족으로 만듭니다. 만드는 중 획을 고쳐도 모든 벌이 같은 원본을 쓰도록 시작할 때 복사해 둡니다
  async function buildFamily(
    weights: readonly number[],
    formats: Required<BuildOptions>,
    signal: AbortSignal,
  ): Promise<void> {
    // 만드는 동안 글꼴 정보·획을 고쳐도 모든 벌이 같은 가족이 되도록, 시작할 때의 프로젝트 하나로 만듭니다.
    const snapshot = structuredClone(unwrap(fontProject))
    const members: FamilyResult['members'] = []
    for (const [index, weightClass] of weights.entries()) {
      if (signal.aborted) throw new RpcAbortError()
      setMember({ index, total: weights.length, weightClass })
      setProgress({ phase: 'compose', done: 0, total: totalGlyphs(formats.latin) })
      const project = memberProject(snapshot, weightClass)
      const built = await build(
        project,
        { ...formats, member: { weightClass } },
        { onProgress: setProgress, signal },
      )
      const fileBase = familyMemberNames(project, weightClass).postScriptName
      members.push({ weightClass, fileBase, result: built })
    }
    // ZIP에 넣을 파일 목록. slice(0)으로 복사본을 넘겨 화면에 쓰는 결과가 옮겨 가지 않게 합니다
    const entries = members.flatMap((m) => [
      // 결과 파일은 화면에서도 쓰므로 복사본을 넘깁니다.
      { name: `${m.fileBase}.otf`, data: m.result.otf.slice(0) },
      ...(m.result.woff ? [{ name: `${m.fileBase}.woff`, data: m.result.woff.slice(0) }] : []),
      ...(m.result.woff2 ? [{ name: `${m.fileBase}.woff2`, data: m.result.woff2.slice(0) }] : []),
    ])
    const packed = await zip(entries, signal)
    const current = weightClassOf(snapshot.style.weight)
    setFamily({ zip: packed, members })
    setResult((members.find((m) => m.weightClass === current) ?? members[0]!).result)
  }

  /** @param weights 함께 만들 굵기 등급. 둘 이상이면 한 가족으로 만들어 ZIP으로 묶음 */
  // 만들기 시작. 굵기가 둘 이상이면 가족 ZIP, 하나면 글꼴 파일 하나를 만듭니다
  async function start(options: BuildOptions & { weights?: readonly number[] }): Promise<void> {
    if (locked) return
    locked = true
    controller = new AbortController()
    const signal = controller.signal
    setState('building')
    setError('')
    setResult(null)
    setFamily(null)
    setMember(null)
    const formats = {
      woff: options.woff,
      woff2: options.woff2 ?? false,
      latin: options.latin ?? true,
    }
    setProgress({ phase: 'compose', done: 0, total: totalGlyphs(formats.latin) })
    const weights = [...new Set(options.weights ?? [])].sort((a, b) => a - b)
    try {
      if (weights.length > 1) {
        await buildFamily(weights, formats, signal)
      } else {
        const built = await build(fontProject, formats, { onProgress: setProgress, signal })
        setResult(built)
      }
      setResultHasLatin(formats.latin)
      setState('done')
    } catch (cause) {
      // 사용자가 취소한 것은 오류가 아니라 대기 상태로 되돌립니다
      if (cause instanceof Error && cause.name === 'AbortError') {
        setState('idle')
        setError('')
      } else {
        setState('error')
        setError(buildErrorText(cause))
      }
      // 성공·실패·취소 어느 쪽이든 잠금을 풀고 진행 표시를 지웁니다
    } finally {
      setMember(null)
      locked = false
      controller = null
    }
  }

  function cancel(): void {
    controller?.abort()
  }

  return { state, progress, member, result, family, error, resultHasLatin, start, cancel }
}

export type Exporter = ReturnType<typeof createExporter>
