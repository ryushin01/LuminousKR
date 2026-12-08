import type {
  Box,
  Drawing,
  FontProject,
  JamoKey,
  LayoutId,
  PlacedStroke,
  Point,
} from '@/entities/font'
import { defaultLatinWidth, homeLayout, mapFromBox, strokeFromSyllable } from '@/entities/font'

/**
 * 그림(정규화 틀 좌표)과 음절 좌표 사이를 오가며 프로젝트를 고치는 순수 함수들.
 * 모두 draft(Solid produce의 초안)를 직접 고칩니다.
 */

// 획 id가 겹치지 않게 하는 일련번호(+ 시각). 화면에서 획을 구별해 고르는 데 씁니다
let idSeq = 0
/** @param prefix 자모 키(L0 …)나 영문 글자의 번호(U41 …) */
export function newStrokeId(prefix: string): string {
  idSeq += 1
  return `${prefix}-${Date.now().toString(36)}${idSeq.toString(36)}`
}

/** 자모 하나를 한 배치에서 고칠 때 */
// 편집 대상은 두 종류: 자모(키 + 배치) 또는 영문 글자. 둘을 하나의 타입으로 다룹니다
export type JamoTarget = { key: JamoKey; layout: LayoutId }
/** 영문·숫자·문장부호 한 글자를 고칠 때 */
export type LatinTarget = { latin: string }
export type EditTarget = JamoTarget | LatinTarget

// 타입 가드: 'latin' 속성이 있으면 영문 대상으로 좁힙니다
export const isLatinTarget = (target: EditTarget): target is LatinTarget => 'latin' in target

const idPrefix = (target: EditTarget) =>
  isLatinTarget(target) ? `U${target.latin.charCodeAt(0).toString(16)}` : target.key

/** 고칠 그림: 영문은 그 글자의 그림, 자모는 기본 배치면 기본 획·아니면 그 배치의 변형 */
// 기본 배치(homeLayout)에서는 기본 획을, 다른 배치에서는 그 배치 전용 그림(변형)을 고칩니다
export function drawingOf(project: FontProject, target: EditTarget): Drawing | undefined {
  if (isLatinTarget(target)) return project.latin[target.latin]?.drawing
  const entry = project.jamo[target.key]
  if (!entry) return undefined
  return target.layout === homeLayout(target.key) ? entry.base : entry.variants?.[target.layout]
}

// 고칠 그림이 아직 없으면 빈 그림을 만들어 돌려줍니다. ??=는 비어 있을 때만 대입합니다
function ensureDrawing(draft: FontProject, target: EditTarget): Drawing {
  if (isLatinTarget(target)) {
    const entry = (draft.latin[target.latin] ??= {})
    return (entry.drawing ??= { strokes: [] })
  }
  const entry = (draft.jamo[target.key] ??= {})
  if (target.layout === homeLayout(target.key)) return (entry.base ??= { strokes: [] })
  const variants = (entry.variants ??= {})
  return (variants[target.layout] ??= { strokes: [] })
}

// 화면에서 그린 획(음절 좌표)을 저장 형식(틀 안 정규화 좌표)으로 바꿔 넣습니다
export function addStroke(
  draft: FontProject,
  target: EditTarget,
  box: Box,
  stroke: PlacedStroke,
): string {
  const id = newStrokeId(idPrefix(target))
  ensureDrawing(draft, target).strokes.push(strokeFromSyllable(stroke, box, id))
  return id
}

export function removeStroke(draft: FontProject, target: EditTarget, id: string): void {
  const drawing = drawingOf(draft, target)
  if (!drawing) return
  const index = drawing.strokes.findIndex((s) => s.id === id)
  if (index >= 0) drawing.strokes.splice(index, 1)
}

/** 획 전체를 음절 좌표 (dx, dy)만큼 옮깁니다. */
// 음절 좌표의 이동량을 틀 비율로 바꿔 모든 점에 더합니다
export function moveStroke(
  draft: FontProject,
  target: EditTarget,
  box: Box,
  id: string,
  delta: Point,
): void {
  const stroke = drawingOf(draft, target)?.strokes.find((s) => s.id === id)
  if (!stroke) return
  const du = delta.x / (box.x1 - box.x0 || 1)
  const dv = delta.y / (box.y1 - box.y0 || 1)
  if (stroke.kind === 'path') {
    for (const p of stroke.points) {
      p.x += du
      p.y += dv
    }
  } else {
    stroke.cx += du
    stroke.cy += dv
  }
}

/** 경로 획의 꼭짓점 하나를 음절 좌표의 점으로 옮깁니다. */
// 꼭짓점 하나를 새 위치로. 점이 없거나 경로 획이 아니면 무시합니다
export function moveNode(
  draft: FontProject,
  target: EditTarget,
  box: Box,
  id: string,
  index: number,
  to: Point,
): void {
  const stroke = drawingOf(draft, target)?.strokes.find((s) => s.id === id)
  if (stroke?.kind !== 'path' || !stroke.points[index]) return
  const q = mapFromBox(box, to.x, to.y)
  stroke.points[index] = { x: q.x, y: q.y }
}

export function setStrokeSmooth(
  draft: FontProject,
  target: EditTarget,
  id: string,
  smooth: boolean,
): void {
  const stroke = drawingOf(draft, target)?.strokes.find((s) => s.id === id)
  if (stroke?.kind === 'path') stroke.smooth = smooth
}

/** 자동(파생)·기본 획을 이 배치의 그림으로 옮겨 와 직접 고칠 수 있게 합니다. */
// 자동 획을 "내 그림"으로 복사해 와서 직접 고칠 수 있게 합니다
export function adoptStrokes(
  draft: FontProject,
  target: EditTarget,
  box: Box,
  strokes: readonly PlacedStroke[],
): void {
  const drawing = ensureDrawing(draft, target)
  drawing.strokes = strokes.map((s) => strokeFromSyllable(s, box, newStrokeId(idPrefix(target))))
}

/** 이 배치의 그림을 비웁니다 (빈 그림이 남아 파생 규칙 대신 '빈 자모'가 됨). */
// 비운 그림은 "빈 자모"로 취급됩니다. 파생 규칙으로 되돌아가지 않으므로 removeDrawing과 다릅니다
export function clearDrawing(draft: FontProject, target: EditTarget): void {
  ensureDrawing(draft, target).strokes = []
}

/**
 * 직접 그린 것을 지웁니다: 영문은 기본 뼈대로, 자모의 기본 배치면 파생(자동)으로,
 * 다른 배치면 기본 획으로 돌아갑니다.
 */
// 직접 그린 것을 지워 원래 상태(영문은 기본 뼈대, 자모는 파생 또는 기본 획)로 되돌립니다. 비게 된 항목은 키째 지워 저장이 깔끔하게 유지됩니다
export function removeDrawing(draft: FontProject, target: EditTarget): void {
  if (isLatinTarget(target)) {
    const entry = draft.latin[target.latin]
    if (!entry) return
    delete entry.drawing
    if (entry.width === undefined) delete draft.latin[target.latin]
    return
  }
  const entry = draft.jamo[target.key]
  if (!entry) return
  if (target.layout === homeLayout(target.key)) {
    delete entry.base
  } else if (entry.variants) {
    delete entry.variants[target.layout]
    if (Object.keys(entry.variants).length === 0) delete entry.variants
  }
  if (!entry.base && !entry.variants) delete draft.jamo[target.key]
}

/** 영문 글자의 뼈대 너비를 바꿉니다. 기본 너비와 같으면 고친 것으로 남기지 않습니다. */
// 기본 너비와 같으면 "고친 것"으로 남기지 않습니다(부동소수 오차 1e-9 허용)
export function setLatinWidth(draft: FontProject, char: string, width: number): void {
  if (Math.abs(width - defaultLatinWidth(char)) < 1e-9) {
    const entry = draft.latin[char]
    if (!entry) return
    delete entry.width
    if (!entry.drawing) delete draft.latin[char]
    return
  }
  ;(draft.latin[char] ??= {}).width = width
}

/** 두 점으로 정한 사각형에 들어가는 타원 */
// 드래그한 두 점을 모서리로 하는 사각형에 꼭 맞는 타원
export function ellipseFromCorners(a: Point, b: Point): PlacedStroke {
  return {
    kind: 'ellipse',
    cx: (a.x + b.x) / 2,
    cy: (a.y + b.y) / 2,
    rx: Math.abs(b.x - a.x) / 2,
    ry: Math.abs(b.y - a.y) / 2,
  }
}
