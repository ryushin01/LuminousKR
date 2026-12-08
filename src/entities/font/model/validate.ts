/**
 * 밖에서 온 프로젝트 데이터(파일, 저장소)를 검사해 안전한 FontProject로 바꿉니다.
 * 사용자가 연 파일은 믿을 수 없으므로 모양·범위를 모두 확인하고, 빠진 값은 기본값으로 채웁니다.
 */
import { isLatinChar } from './latin.ts'
import { DEFAULT_LAYOUTS, LAYOUT_IDS } from './layout.ts'
import { createPresetProject } from './preset.ts'
import type {
  Box,
  Drawing,
  FontProject,
  JamoEntry,
  JamoKey,
  LatinEntry,
  LayoutId,
  LayoutSet,
  Stroke,
} from './types.ts'

/** 이 앱이 쓰는 프로젝트 판. 1판(영문 없음)도 읽어 2판으로 바꿉니다. */
export const PROJECT_VERSION = 2

/** 영문 뼈대 너비의 범위 (틀 높이 = 1) */
export const MAX_LATIN_WIDTH = 1.5

/** 프로젝트 파일을 읽을 수 없을 때 */
// 읽을 수 없는 파일일 때 던지는 오류. 메시지는 사용자에게 그대로 보여 줍니다
export class ProjectFormatError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ProjectFormatError'
  }
}

// 타입 가드: 참이면 TypeScript가 그 값을 객체로 취급합니다(null과 배열은 제외)
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
// NaN·Infinity는 숫자가 아니라고 봅니다
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
// 값을 [min, max] 범위 안으로 끌어옵니다
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

// 올바른 자모 키만 통과시키는 정규식: 초성 L0~L18, 중성 V0~V20, 종성 T1~T27
const JAMO_KEY = /^(L(1[0-8]|[0-9])|V(20|1[0-9]|[0-9])|T(2[0-7]|1[0-9]|[1-9]))$/

/** 손상되거나 일부러 부풀린 파일을 막는 한도 (작업실에서 그린 그림은 이보다 훨씬 작음) */
export const MAX_STROKES_PER_DRAWING = 300
export const MAX_POINTS_PER_STROKE = 2000

// 개수만 세면 되므로 점 목록 길이만 가진 간단한 모양
type CountedStroke = { kind: 'path'; points: readonly unknown[] } | { kind: 'ellipse' }

/**
 * 그림 하나가 위 한도 안에 드는지 봅니다. 넘으면 까닭을 돌려줍니다.
 * 프로젝트에 넣기 전에 검사해야 자동 저장한 작업을 다음에 다시 열 수 있습니다.
 */
// 한도를 넘으면 사용자에게 보여 줄 이유 글자를, 괜찮으면 null을 돌려줍니다
export function drawingLimitError(strokes: readonly CountedStroke[]): string | null {
  if (strokes.length > MAX_STROKES_PER_DRAWING) {
    return `획이 ${strokes.length}개로, 자모 하나에 넣을 수 있는 ${MAX_STROKES_PER_DRAWING}개를 넘습니다.`
  }
  const most = Math.max(0, ...strokes.map((s) => (s.kind === 'path' ? s.points.length : 0)))
  if (most > MAX_POINTS_PER_STROKE) {
    return `점이 ${most}개인 획이 있어, 획 하나에 넣을 수 있는 ${MAX_POINTS_PER_STROKE}개를 넘습니다.`
  }
  return null
}

// 획 하나를 검사해 읽습니다. 못 읽으면 null(그 획만 버림)
function readStroke(raw: unknown, fallbackId: string): Stroke | null {
  if (!isObject(raw)) return null
  // id가 없거나 이상하면 대신 쓸 번호, 너무 길면 40자로 자릅니다
  const id = typeof raw.id === 'string' && raw.id.length > 0 ? raw.id.slice(0, 40) : fallbackId
  // 타원: 숫자 네 개가 모두 유효해야 하고, 반지름은 양수로 만듭니다
  if (raw.kind === 'ellipse') {
    const { cx, cy, rx, ry } = raw
    if (![cx, cy, rx, ry].every(isNumber)) return null
    return {
      id,
      kind: 'ellipse',
      // every(isNumber)로 이미 검사했지만 TypeScript는 그 사실을 모르므로 단언이 필요한 드문 자리입니다
      cx: cx as number,
      cy: cy as number,
      rx: Math.abs(rx as number),
      ry: Math.abs(ry as number),
    }
  }
  // 점 목록: 좌표 모양이 맞는 점만 남기고 -0.5~1.5 범위로 제한합니다
  if (raw.kind === 'path' && Array.isArray(raw.points)) {
    if (raw.points.length > MAX_POINTS_PER_STROKE) {
      // 말없이 잘라 그림이 달라지지 않도록, 넘치면 열지 않고 알립니다.
      // 조용히 잘라 그림이 달라지는 것보다 열지 않고 알리는 편이 안전합니다
      throw new ProjectFormatError(
        `점이 너무 많은 획이 있습니다(획 하나에 ${MAX_POINTS_PER_STROKE}개 넘음). 파일이 손상되지 않았는지 확인해 주세요.`,
      )
    }
    const points = raw.points
      .filter((p): p is { x: number; y: number } => isObject(p) && isNumber(p.x) && isNumber(p.y))
      .map((p) => ({ x: clamp(p.x, -0.5, 1.5), y: clamp(p.y, -0.5, 1.5) }))
    if (points.length === 0) return null
    return { id, kind: 'path', points, closed: raw.closed === true, smooth: raw.smooth === true }
  }
  return null
}

// 그림(획 목록) 하나. 획 수가 한도를 넘으면 오류, 읽지 못한 획은 건너뜁니다
function readDrawing(raw: unknown, key: string, what = '자모'): Drawing | undefined {
  if (!isObject(raw) || !Array.isArray(raw.strokes)) return undefined
  if (raw.strokes.length > MAX_STROKES_PER_DRAWING) {
    throw new ProjectFormatError(
      `획이 너무 많은 ${what}가 있습니다(${key}: ${MAX_STROKES_PER_DRAWING}획 넘음). 파일이 손상되지 않았는지 확인해 주세요.`,
    )
  }
  const strokes = raw.strokes
    .map((s, i) => readStroke(s, `${key}-${i + 1}`))
    .filter((s): s is Stroke => s !== null)
  return { strokes }
}

// 틀(box): 숫자 네 개이고 x1>x0, y1>y0일 때만 쓰고, 아니면 기본 틀로 대신합니다
function readBox(raw: unknown, fallback: Box): Box {
  if (!isObject(raw)) return fallback
  const { x0, y0, x1, y1 } = raw
  if (![x0, y0, x1, y1].every(isNumber)) return fallback
  const box = { x0: x0 as number, y0: y0 as number, x1: x1 as number, y1: y1 as number }
  return box.x1 > box.x0 && box.y1 > box.y0 ? box : fallback
}

// 기본 배치를 복사해 두고, 파일에 있는 유효한 틀만 덮어씁니다
function readLayouts(raw: unknown): LayoutSet {
  const layouts = structuredClone(DEFAULT_LAYOUTS)
  if (!isObject(raw)) return layouts
  for (const id of LAYOUT_IDS) {
    const source = raw[id]
    if (!isObject(source)) continue
    const target = layouts[id]
    for (const part of ['L', 'V', 'Vh', 'Vv', 'T'] as const) {
      const fallback = target[part]
      if (fallback) target[part] = readBox(source[part], fallback)
    }
  }
  return layouts
}

/** 외부에서 읽은 값을 검사하고, 빠진 값은 기본값으로 채운 프로젝트로 돌려줍니다. */
// 프로젝트 데이터를 검사해 채운 완전한 프로젝트로 돌려줍니다. 형식이 틀리면 ProjectFormatError
export function normalizeProject(raw: unknown): FontProject {
  if (!isObject(raw) || raw.format !== 'luminous-kr') {
    throw new ProjectFormatError(
      'LuminousKR 프로젝트 파일이 아닙니다. 내보내기에서 받은 .json 파일을 골라 주세요.',
    )
  }
  // 더 새 버전 파일은 읽다 일부를 잃을 수 있어 열지 않고, 새로 고침을 안내합니다
  if (isNumber(raw.version) && raw.version > PROJECT_VERSION) {
    throw new ProjectFormatError(
      `이 LuminousKR보다 새 판(${raw.version}판)에서 만든 프로젝트입니다. 페이지를 새로 고쳐 최신 판으로 열어 주세요.`,
    )
  }
  if (raw.version !== 1 && raw.version !== 2) {
    throw new ProjectFormatError(
      `지원하지 않는 프로젝트 판(${String(raw.version)})입니다. 최신 LuminousKR에서 다시 내보내 주세요.`,
    )
  }
  // 빠진 값을 채울 기본값의 출처
  const preset = createPresetProject()
  const jamo: Partial<Record<JamoKey, JamoEntry>> = {}
  if (isObject(raw.jamo)) {
    // 자모별로: 올바른 키만, 기본 획과 배치별 획을 읽습니다
    for (const [key, value] of Object.entries(raw.jamo)) {
      if (!JAMO_KEY.test(key) || !isObject(value)) continue
      const entry: JamoEntry = {}
      const base = readDrawing(value.base, key)
      if (base) entry.base = base
      if (isObject(value.variants)) {
        const variants: Partial<Record<LayoutId, Drawing>> = {}
        for (const id of LAYOUT_IDS) {
          const drawing = readDrawing(value.variants[id], `${key}${id}`)
          if (drawing) variants[id] = drawing
        }
        if (Object.keys(variants).length > 0) entry.variants = variants
      }
      jamo[key as JamoKey] = entry
    }
  }
  // 1판에는 영문이 없습니다(모두 기본 뼈대).
  // 영문·숫자·문장부호: 글자 하나인지 확인하고 그림과 너비(0~1.5)를 읽습니다
  const latin: Partial<Record<string, LatinEntry>> = {}
  if (isObject(raw.latin)) {
    for (const [char, value] of Object.entries(raw.latin)) {
      if (!isLatinChar(char) || !isObject(value)) continue
      const entry: LatinEntry = {}
      const drawing = readDrawing(value.drawing, char, '글자')
      if (drawing) entry.drawing = drawing
      if (isNumber(value.width)) entry.width = clamp(value.width, 0, MAX_LATIN_WIDTH)
      if (entry.drawing || entry.width !== undefined) latin[char] = entry
    }
  }
  const style = isObject(raw.style) ? raw.style : {}
  const metrics = isObject(raw.metrics) ? raw.metrics : {}
  const meta = isObject(raw.meta) ? raw.meta : {}
  // 글자 값 도우미: 문자열이면 최대 길이로 자르고, 아니면 기본값
  const text = (v: unknown, fallback: string, max = 120) =>
    typeof v === 'string' ? v.slice(0, max) : fallback
  // 모든 값을 허용 범위로 제한해 새 객체를 만듭니다(굵기 20~200, 대비 0.3~1 등). 받은 객체를 그대로 쓰지 않아 엉뚱한 속성이 끼어들지 못합니다
  return {
    format: 'luminous-kr',
    version: PROJECT_VERSION,
    name: text(raw.name, '가져온 글꼴', 60),
    jamo,
    latin,
    style: {
      weight: isNumber(style.weight) ? clamp(style.weight, 20, 200) : preset.style.weight,
      contrast: isNumber(style.contrast) ? clamp(style.contrast, 0.3, 1) : preset.style.contrast,
      cap: style.cap === 'square' || style.cap === 'butt' ? style.cap : 'round',
      join: style.join === 'miter' || style.join === 'bevel' ? style.join : 'round',
      slant: isNumber(style.slant) ? clamp(style.slant, 0, 20) : 0,
    },
    layouts: readLayouts(raw.layouts),
    metrics: {
      advance: isNumber(metrics.advance)
        ? clamp(metrics.advance, 700, 1200)
        : preset.metrics.advance,
      height: isNumber(metrics.height) ? clamp(metrics.height, 600, 1000) : preset.metrics.height,
      sideBearing: isNumber(metrics.sideBearing)
        ? clamp(metrics.sideBearing, 0, 150)
        : preset.metrics.sideBearing,
    },
    meta: {
      familyName: text(meta.familyName, preset.meta.familyName, 48),
      familyNameKo: text(meta.familyNameKo, preset.meta.familyNameKo, 48),
      styleName: text(meta.styleName, preset.meta.styleName, 32),
      designer: text(meta.designer, '', 80),
      version: text(meta.version, preset.meta.version, 12),
      license: text(meta.license, '', 200),
      description: text(meta.description, preset.meta.description, 300),
    },
  }
}

// 파일 글자를 JSON으로 읽고(실패하면 안내 오류) 검사합니다
export function parseProjectJson(text: string): FontProject {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new ProjectFormatError(
      '파일을 JSON으로 읽을 수 없습니다. 파일이 손상되지 않았는지 확인해 주세요.',
    )
  }
  return normalizeProject(raw)
}
