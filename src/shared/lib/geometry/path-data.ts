/**
 * 윤곽선(Contour)을 바꾸고, 반올림하고, SVG path 글자로 쓰는 도구입니다.
 */
import type { Contour, Point, Rect } from './types.ts'

// 점 하나를 받아 옮긴 점을 돌려주는 함수(이동·늘이기·기울이기)
export type Transform = (p: Point) => Point

/**
 * 윤곽선의 모든 점(끝점과 조절점)에 변환을 적용합니다.
 * 아핀 변환(이동·늘이기·기울이기)은 베지어의 조절점만 옮겨도 곡선 모양이 그대로 따라옵니다
 */
export function transformContours(contours: readonly Contour[], fn: Transform): Contour[] {
  return contours.map((c) => ({
    start: fn(c.start),
    segments: c.segments.map((s) => {
      const end = fn({ x: s.x, y: s.y })
      // 'L' as const: 글자 'L'을 그냥 string이 아니라 'L' 타입으로 남겨 Segment 유니온에 맞춥니다
      if (s.type === 'L') return { type: 'L' as const, x: end.x, y: end.y }
      const c1 = fn({ x: s.x1, y: s.y1 })
      const c2 = fn({ x: s.x2, y: s.y2 })
      return { type: 'C' as const, x1: c1.x, y1: c1.y, x2: c2.x, y2: c2.y, x: end.x, y: end.y }
    }),
  }))
}

/**
 * 좌표를 정수로 맞추고(글꼴 파일은 정수 좌표), 반올림으로 길이가 0이 된 조각을 지웁니다.
 * 마지막에 조각이 둘보다 적은 윤곽(넓이가 없음)은 버립니다
 */
export function roundContours(contours: readonly Contour[]): Contour[] {
  const r = Math.round
  return contours
    .map((c) => {
      const start = { x: r(c.start.x), y: r(c.start.y) }
      let prev = start
      const segments = []
      for (const s of c.segments) {
        const end = { x: r(s.x), y: r(s.y) }
        if (s.type === 'L') {
          // 길이 0인 직선은 글꼴 검사기가 싫어하므로 넣지 않습니다
          if (end.x === prev.x && end.y === prev.y) continue
          segments.push({ type: 'L' as const, ...end })
        } else {
          const c1 = { x: r(s.x1), y: r(s.y1) }
          const c2 = { x: r(s.x2), y: r(s.y2) }
          // 끝점과 조절점이 모두 시작점과 같으면 점 하나뿐인 곡선
          const degenerate =
            end.x === prev.x &&
            end.y === prev.y &&
            c1.x === prev.x &&
            c1.y === prev.y &&
            c2.x === prev.x &&
            c2.y === prev.y
          if (degenerate) continue
          segments.push({ type: 'C' as const, x1: c1.x, y1: c1.y, x2: c2.x, y2: c2.y, ...end })
        }
        prev = end
      }
      return { start, segments }
    })
    .filter((c) => c.segments.length >= 2)
}

// 소수 한 자리로 줄여 SVG 글자 수를 아낍니다. -0은 '0'으로(같은 값인데 글자가 달라지지 않게)
const fmt = (n: number) => {
  const v = Math.round(n * 10) / 10
  return Object.is(v, -0) ? '0' : String(v)
}

/**
 * 윤곽선을 SVG <path d="…"> 글자로 씁니다.
 * flipY를 주면 y를 flipY − y로 뒤집어, 위로 커지는 글꼴 좌표를 아래로 커지는 화면 좌표에 맞춥니다
 */
export function contoursToSvgPath(contours: readonly Contour[], flipY?: number): string {
  const y = (v: number) => (flipY === undefined ? v : flipY - v)
  let d = ''
  for (const c of contours) {
    d += `M${fmt(c.start.x)} ${fmt(y(c.start.y))}`
    for (const s of c.segments) {
      if (s.type === 'L') d += `L${fmt(s.x)} ${fmt(y(s.y))}`
      else
        d += `C${fmt(s.x1)} ${fmt(y(s.y1))} ${fmt(s.x2)} ${fmt(y(s.y2))} ${fmt(s.x)} ${fmt(y(s.y))}`
    }
    // Z: 경로를 닫음(마지막 점에서 시작점으로)
    d += 'Z'
  }
  return d
}

/**
 * 끝점과 조절점을 모두 감싸는 사각형.
 * 베지어는 조절 다각형 안에 있으므로 이 사각형은 실제 곡선보다 같거나 조금 큽니다(넉넉한 경계)
 */
export function contoursBounds(contours: readonly Contour[]): Rect | null {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  const visit = (x: number, y: number) => {
    if (x < x0) x0 = x
    if (y < y0) y0 = y
    if (x > x1) x1 = x
    if (y > y1) y1 = y
  }
  for (const c of contours) {
    visit(c.start.x, c.start.y)
    for (const s of c.segments) {
      visit(s.x, s.y)
      if (s.type === 'C') {
        visit(s.x1, s.y1)
        visit(s.x2, s.y2)
      }
    }
  }
  // 점이 하나도 없었으면 경계가 없습니다
  return x0 === Infinity ? null : { x0, y0, x1, y1 }
}
