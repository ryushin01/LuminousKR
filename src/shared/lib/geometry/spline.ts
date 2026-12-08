/**
 * 점을 지나는 매끄러운 곡선(스플라인)과 베지어 계산입니다.
 * 사용자가 찍은 점들을 곡선 획으로 잇고, 굵기를 입히기 전에 곡선을 잘게 나눈 꺾은선으로 펼칠 때 씁니다.
 */
import type { Point } from './types.ts'
import { distance } from './vector.ts'

/** 3차 베지어 한 조각: p0에서 시작해 p3에서 끝나고, p1·p2는 곡선을 끌어당기는 조절점입니다 */
export type Cubic = [Point, Point, Point, Point]

// 같은 점이 겹칠 때 0으로 나누지 않게 하는 아주 작은 값
const EPSILON = 1e-6

/**
 * 캣멀-롬 스플라인을 3차 베지어 조각들로 바꿉니다.
 * 캣멀-롬은 "모든 점을 지나는" 곡선이라 사용자가 찍은 꼭짓점이 그대로 곡선 위에 남습니다.
 * 구심(centripetal, α = 0.5) 방식은 점 간격을 √거리로 재어, 간격이 고르지 않아도 고리나 뾰족점이 잘 생기지 않습니다.
 */
export function catmullRomToCubics(points: readonly Point[], closed: boolean): Cubic[] {
  const n = points.length
  // 점이 하나 이하면 곡선이 없습니다
  if (n < 2) return []
  // i번째 점. 닫힌 곡선은 앞뒤가 이어지고, 열린 곡선은 끝 밖의 가상 점을 만듭니다
  const at = (i: number): Point => {
    // ((i % n) + n) % n: 음수 번호도 0~n-1로 돌려 맞추는 나머지 계산
    if (closed) return points[((i % n) + n) % n]!
    // 첫 점 앞의 가상 점: 첫 점을 기준으로 둘째 점을 거울처럼 뒤집은 자리(끝이 곧게 나감)
    if (i < 0) {
      const a = points[0]!
      const b = points[1]!
      return { x: 2 * a.x - b.x, y: 2 * a.y - b.y }
    }
    // 마지막 점 뒤의 가상 점도 같은 방법으로
    if (i >= n) {
      const a = points[n - 1]!
      const b = points[n - 2]!
      return { x: 2 * a.x - b.x, y: 2 * a.y - b.y }
    }
    return points[i]!
  }

  const cubics: Cubic[] = []
  // 닫힌 곡선은 마지막 점에서 첫 점으로 가는 조각이 하나 더 있습니다
  const count = closed ? n : n - 1
  for (let i = 0; i < count; i++) {
    // 조각 하나(p1 → p2)를 만들려면 앞뒤 점 하나씩(p0, p3)까지 네 점이 필요합니다
    const p0 = at(i - 1)
    const p1 = at(i)
    const p2 = at(i + 1)
    const p3 = at(i + 2)
    // 점 사이 "시간 간격" = √거리(구심 방식). 0이 되지 않게 EPSILON 아래로 내려가지 않게 합니다
    const t01 = Math.max(Math.sqrt(distance(p0, p1)), EPSILON)
    const t12 = Math.max(Math.sqrt(distance(p1, p2)), EPSILON)
    const t23 = Math.max(Math.sqrt(distance(p2, p3)), EPSILON)
    // p1에서의 접선(곡선이 나가는 방향과 빠르기)
    const m1 = {
      x: p2.x - p1.x + t12 * ((p1.x - p0.x) / t01 - (p2.x - p0.x) / (t01 + t12)),
      y: p2.y - p1.y + t12 * ((p1.y - p0.y) / t01 - (p2.y - p0.y) / (t01 + t12)),
    }
    // p2에서의 접선
    const m2 = {
      x: p2.x - p1.x + t12 * ((p3.x - p2.x) / t23 - (p3.x - p1.x) / (t12 + t23)),
      y: p2.y - p1.y + t12 * ((p3.y - p2.y) / t23 - (p3.y - p1.y) / (t12 + t23)),
    }
    // 에르미트 곡선(끝점 + 접선)을 베지어로: 조절점은 끝점에서 접선의 1/3만큼 나간 자리
    cubics.push([
      p1,
      { x: p1.x + m1.x / 3, y: p1.y + m1.y / 3 },
      { x: p2.x - m2.x / 3, y: p2.y - m2.y / 3 },
      p2,
    ])
  }
  return cubics
}

// 베지어 위 t(0~1) 자리의 점. 번스타인 다항식 (1−t)³, 3(1−t)²t, 3(1−t)t², t³을 가중치로 씁니다
export function cubicPoint([p0, p1, p2, p3]: Cubic, t: number): Point {
  const mt = 1 - t
  const a = mt * mt * mt
  const b = 3 * mt * mt * t
  const c = 3 * mt * t * t
  const d = t * t * t
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  }
}

/**
 * 베지어를 꺾은선으로 펼칩니다(굵기 입히기·겹침 계산은 꺾은선으로 함).
 * 조절 다각형 길이(곡선 길이보다 늘 길거나 같음)를 step으로 나눠 나눌 수를 정합니다
 */
export function flattenCubic(cubic: Cubic, step: number, includeStart: boolean): Point[] {
  const [p0, p1, p2, p3] = cubic
  const hull = distance(p0, p1) + distance(p1, p2) + distance(p2, p3)
  // 너무 적으면 각지고, 너무 많으면 느려서 2~96 사이로 둡니다
  const parts = Math.min(96, Math.max(2, Math.ceil(hull / step)))
  // 이어 붙일 때 앞 조각의 끝점과 겹치지 않게 시작점을 뺄 수 있습니다
  const out: Point[] = includeStart ? [p0] : []
  for (let i = 1; i <= parts; i++) out.push(cubicPoint(cubic, i / parts))
  return out
}

/** 타원 둘레를 점으로 펼칩니다(시작점을 끝에 다시 넣지 않음) */
export function flattenEllipse(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  step: number,
): Point[] {
  // 라마누잔의 타원 둘레 근사식. 정확한 둘레는 적분이라 근사로 충분합니다
  const perimeter = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)))
  // 큰 원도 매끄럽게, 작은 원도 최소 24점
  const count = Math.min(192, Math.max(24, Math.ceil(perimeter / step)))
  const out: Point[] = []
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2
    out.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry })
  }
  return out
}
