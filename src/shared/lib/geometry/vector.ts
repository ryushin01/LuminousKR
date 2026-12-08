/**
 * 점(벡터)과 사각형의 기본 계산입니다. 모두 새 객체를 돌려주고 받은 값을 바꾸지 않습니다(불변).
 */
import type { Point, Rect } from './types.ts'

// 두 벡터 더하기
export const add = (a: Point, b: Point): Point => ({ x: a.x + b.x, y: a.y + b.y })
// a에서 b를 빼기(b → a로 가는 방향)
export const sub = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y })
// 길이를 s배로
export const scale = (a: Point, s: number): Point => ({ x: a.x * s, y: a.y * s })
// 내적: 두 방향이 얼마나 같은 쪽을 보는지(같으면 +, 직각이면 0, 반대면 −)
export const dot = (a: Point, b: Point): number => a.x * b.x + a.y * b.y
// 외적의 z 성분: b가 a의 왼쪽이면 +, 오른쪽이면 −(회전 방향 판별)
export const cross = (a: Point, b: Point): number => a.x * b.y - a.y * b.x
// 벡터 길이. Math.hypot은 √(x² + y²)을 넘침 없이 계산합니다
export const length = (a: Point): number => Math.hypot(a.x, a.y)
// 두 점 사이 거리
export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y)

// 길이 1인 같은 방향 벡터. 길이가 0에 가까우면 나눌 수 없으므로 (0, 0)을 돌려줍니다
export function normalize(a: Point): Point {
  const len = Math.hypot(a.x, a.y)
  return len < 1e-12 ? { x: 0, y: 0 } : { x: a.x / len, y: a.y / len }
}

// 선형 보간: t = 0이면 a, 1이면 b, 0.5면 가운데
export function lerp(a: Point, b: Point, t: number): Point {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

// 점 p에서 선분 a–b까지 가장 가까운 거리.
// 무한 직선이 아니라 선분이라, 획 끝을 지나친 점은 끝점까지의 거리가 됩니다
export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  // 선분 길이의 제곱(√를 아끼려고 제곱으로 비교)
  const len2 = dx * dx + dy * dy
  // a와 b가 같은 점이면 그 점까지의 거리
  if (len2 === 0) return Math.hypot(p.x - a.x, p.y - a.y)
  // p를 선분에 수직으로 내린 자리를 0~1로 나타낸 값. 0·1 밖이면 가까운 끝점으로 자릅니다
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

// 들어오는 방향과 나가는 방향 사이의 꺾인 각(0 = 곧게, π = 되돌아감)
export function turnAngle(incoming: Point, outgoing: Point): number {
  const a = normalize(incoming)
  const b = normalize(outgoing)
  // 부동소수 오차로 내적이 1을 아주 조금 넘으면 acos가 NaN이 되므로 −1~1로 자릅니다
  return Math.acos(Math.max(-1, Math.min(1, dot(a, b))))
}

// 점들을 모두 감싸는 가장 작은 사각형
export function rectOfPoints(points: readonly Point[]): Rect {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const p of points) {
    if (p.x < x0) x0 = p.x
    if (p.y < y0) y0 = p.y
    if (p.x > x1) x1 = p.x
    if (p.y > y1) y1 = p.y
  }
  return { x0, y0, x1, y1 }
}

// 두 사각형을 모두 감싸는 사각형
export function unionRect(a: Rect, b: Rect): Rect {
  return {
    x0: Math.min(a.x0, b.x0),
    y0: Math.min(a.y0, b.y0),
    x1: Math.max(a.x1, b.x1),
    y1: Math.max(a.y1, b.y1),
  }
}

// 두 사각형이 겹치는지. margin만큼 넓혀서 봅니다(가까이 붙은 것도 겹친 것으로 볼 때)
export function rectsOverlap(a: Rect, b: Rect, margin = 0): boolean {
  return (
    a.x0 - margin < b.x1 && b.x0 - margin < a.x1 && a.y0 - margin < b.y1 && b.y0 - margin < a.y1
  )
}

// 다각형의 부호 있는 넓이(신발끈 공식). 부호로 감긴 방향을 압니다.
// y가 위로 커지는 좌표에서 반시계면 +, 시계면 −
export function signedArea(points: readonly Point[]): number {
  let sum = 0
  for (let i = 0, n = points.length; i < n; i++) {
    const a = points[i]!
    // 마지막 점 다음은 첫 점(% n)으로 닫습니다
    const b = points[(i + 1) % n]!
    sum += a.x * b.y - b.x * a.y
  }
  return sum / 2
}
