import type { BodyFrame, Box, PlacedStroke, Point } from '@/entities/font'
import { ASCENDER } from '@/entities/font'
import { distanceToSegment } from '@/shared/lib/geometry'

// 판의 좌표계 변환: 음절 좌표(0~1, y 아래로) ↔ SVG 좌표(1em=1000). ASCENDER로 위쪽 기준을 맞춥니다
export function toSvg(frame: BodyFrame, p: Point): Point {
  return {
    x: frame.x0 + p.x * (frame.x1 - frame.x0),
    y: ASCENDER - frame.yTop + p.y * (frame.yTop - frame.yBottom),
  }
}

export function fromSvg(frame: BodyFrame, p: Point): Point {
  return {
    x: (p.x - frame.x0) / (frame.x1 - frame.x0),
    y: (p.y - (ASCENDER - frame.yTop)) / (frame.yTop - frame.yBottom),
  }
}

export function boxToSvg(
  frame: BodyFrame,
  box: Box,
): { x: number; y: number; width: number; height: number } {
  const a = toSvg(frame, { x: box.x0, y: box.y0 })
  const b = toSvg(frame, { x: box.x1, y: box.y1 })
  return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y }
}

/** 격자 칸 수에 맞춰 가장 가까운 격자점으로 옮깁니다. */
// 격자에 붙이기: 비율에 칸 수를 곱해 반올림한 뒤 다시 나눕니다
export function snapPoint(p: Point, divisions: number): Point {
  return { x: Math.round(p.x * divisions) / divisions, y: Math.round(p.y * divisions) / divisions }
}

// 틀을 조금(margin) 벗어난 곳까지는 허용하고 그 밖은 끌어옵니다
export function clampPoint(p: Point, margin = 0.15): Point {
  return {
    x: Math.min(1 + margin, Math.max(-margin, p.x)),
    y: Math.min(1 + margin, Math.max(-margin, p.y)),
  }
}

export const samePoint = (a: Point, b: Point, epsilon = 1e-6) =>
  Math.abs(a.x - b.x) < epsilon && Math.abs(a.y - b.y) < epsilon

/** 획을 꺾은선으로 펼칩니다 (맞히기 판정·화면 표시용). */
// 타원은 48개 점의 꺾은선으로 펼치고, 닫힌 경로는 처음 점을 끝에 한 번 더 붙입니다
export function strokePolyline(stroke: PlacedStroke): Point[] {
  if (stroke.kind === 'ellipse') {
    const out: Point[] = []
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2
      out.push({ x: stroke.cx + Math.cos(a) * stroke.rx, y: stroke.cy + Math.sin(a) * stroke.ry })
    }
    return out
  }
  return stroke.closed && stroke.points.length > 2
    ? [...stroke.points, stroke.points[0]!]
    : stroke.points
}

export function distanceToStroke(p: Point, stroke: PlacedStroke): number {
  const line = strokePolyline(stroke)
  if (line.length === 1) return Math.hypot(p.x - line[0]!.x, p.y - line[0]!.y)
  let best = Infinity
  for (let i = 1; i < line.length; i++)
    best = Math.min(best, distanceToSegment(p, line[i - 1]!, line[i]!))
  return best
}

// 점과 가장 가까운 획을 허용 거리(tolerance) 안에서 찾습니다. 제네릭 T로 id가 있는 획 타입을 그대로 돌려줍니다
export function hitStroke<T extends PlacedStroke & { id: string }>(
  p: Point,
  strokes: readonly T[],
  tolerance: number,
): T | null {
  let best: T | null = null
  let bestDistance = tolerance
  for (const stroke of strokes) {
    const d = distanceToStroke(p, stroke)
    if (d <= bestDistance) {
      best = stroke
      bestDistance = d
    }
  }
  return best
}

// 가장 가까운 꼭짓점(경로 획만)과 그 번호
export function hitNode(
  p: Point,
  strokes: readonly (PlacedStroke & { id: string })[],
  tolerance: number,
): { id: string; index: number } | null {
  let best: { id: string; index: number } | null = null
  let bestDistance = tolerance
  for (const stroke of strokes) {
    if (stroke.kind !== 'path') continue
    stroke.points.forEach((q, index) => {
      const d = Math.hypot(p.x - q.x, p.y - q.y)
      if (d <= bestDistance) {
        best = { id: stroke.id, index }
        bestDistance = d
      }
    })
  }
  return best
}

/** SVG path 데이터로 (뼈대 표시) */
export function strokeToSvgPath(frame: BodyFrame, stroke: PlacedStroke): string {
  const line = strokePolyline(stroke).map((p) => toSvg(frame, p))
  return line.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('')
}
