import type { Point, Stroke } from '@/entities/font'

/** 인식 모델이 맞히는 기본 자모 24자 (모델 출력 순서) */
export const JAMO_CLASSES = [
  'ㄱ',
  'ㄴ',
  'ㄷ',
  'ㄹ',
  'ㅁ',
  'ㅂ',
  'ㅅ',
  'ㅇ',
  'ㅈ',
  'ㅊ',
  'ㅋ',
  'ㅌ',
  'ㅍ',
  'ㅎ',
  'ㅏ',
  'ㅑ',
  'ㅓ',
  'ㅕ',
  'ㅗ',
  'ㅛ',
  'ㅜ',
  'ㅠ',
  'ㅡ',
  'ㅣ',
] as const

/** 모델 입력 그림 한 변의 칸 수 */
export const RASTER_SIZE = 28
/** 자모 틀(0~1) 바깥에 두는 여백 칸 수 */
const PAD = 2
const ELLIPSE_STEPS = 32

type Segment = readonly [Point, Point]

/** 획을 선분으로 펼칩니다. 곡선(smooth)은 꼭짓점을 잇는 꺾은선으로 봅니다. */
export function strokeSegments(stroke: Stroke): Segment[] {
  if (stroke.kind === 'ellipse') {
    const ring = Array.from({ length: ELLIPSE_STEPS }, (_, i) => {
      const angle = (i / ELLIPSE_STEPS) * Math.PI * 2
      return {
        x: stroke.cx + stroke.rx * Math.cos(angle),
        y: stroke.cy + stroke.ry * Math.sin(angle),
      }
    })
    return ring.map((p, i) => [p, ring[(i + 1) % ring.length]!] as const)
  }
  const segments: Segment[] = []
  for (let i = 1; i < stroke.points.length; i += 1) {
    segments.push([stroke.points[i - 1]!, stroke.points[i]!])
  }
  if (stroke.closed && stroke.points.length > 2) {
    segments.push([stroke.points.at(-1)!, stroke.points[0]!])
  }
  return segments
}

function distanceToSegment(px: number, py: number, [a, b]: Segment): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = dx * dx + dy * dy
  const t =
    length === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / length))
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy))
}

/**
 * 자모 틀(0~1) 좌표의 선분을 28×28 흑백 그림(0~1, 획이 1)으로 그립니다.
 * @param radius 획 반지름(칸 단위)
 */
export function rasterizeSegments(segments: readonly Segment[], radius = 1.2): Float32Array {
  const out = new Float32Array(RASTER_SIZE * RASTER_SIZE)
  const span = RASTER_SIZE - PAD * 2
  const scaled = segments.map(
    ([a, b]) =>
      [
        { x: PAD + a.x * span, y: PAD + a.y * span },
        { x: PAD + b.x * span, y: PAD + b.y * span },
      ] as const,
  )
  for (let y = 0; y < RASTER_SIZE; y += 1) {
    for (let x = 0; x < RASTER_SIZE; x += 1) {
      let nearest = Infinity
      for (const segment of scaled) {
        nearest = Math.min(nearest, distanceToSegment(x + 0.5, y + 0.5, segment))
      }
      out[y * RASTER_SIZE + x] = Math.max(0, Math.min(1, radius + 0.5 - nearest))
    }
  }
  return out
}

export function rasterizeStrokes(strokes: readonly Stroke[], radius?: number): Float32Array {
  return rasterizeSegments(strokes.flatMap(strokeSegments), radius)
}

/** 모델 출력(자모별 확률)에서 확률이 높은 순서로 몇 개 */
export function topCandidates(
  probabilities: ArrayLike<number>,
  count = 3,
): { char: string; probability: number }[] {
  return JAMO_CLASSES.map((char, i) => ({ char, probability: probabilities[i] ?? 0 }))
    .sort((a, b) => b.probability - a.probability)
    .slice(0, count)
}
