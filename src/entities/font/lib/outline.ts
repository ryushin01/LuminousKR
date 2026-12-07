/**
 * 획의 뼈대에 굵기를 입혀 글자의 윤곽선(채워진 도형)으로 만드는 곳입니다. 다각형 계산은 Clipper2가 합니다.
 */
import {
  ClipperOffset,
  EndType,
  FillRule,
  JoinType,
  union,
  type Path64,
  type Paths64,
} from 'clipper2-ts'
import {
  DEFAULT_FIT,
  catmullRomToCubics,
  fitClosedPolygon,
  flattenCubic,
  flattenEllipse,
  roundContours,
  transformContours,
  type Contour,
  type Point,
  type Rect,
} from '@/shared/lib/geometry'
import type { Metrics, StrokeStyle } from '../model/types.ts'
import type { PlacedStroke } from './resolve.ts'

/** 글꼴 세로 기준 (1em = 1000) */
export const UNITS_PER_EM = 1000
// 글꼴 세로 기준(1em = 1000 단위): 어센더 880, 디센더 -120. 글자 몸의 세로 가운데가 CENTER_Y
export const ASCENDER = 880
export const DESCENDER = -120
/** 한글 글자 몸의 세로 가운데 */
export const CENTER_Y = (ASCENDER + DESCENDER) / 2

/** 클리퍼는 정수 좌표를 쓰므로 1/8 단위까지 살립니다. */
// Clipper는 정수 좌표만 쓰므로 8배로 키워 계산하고 마지막에 되돌립니다
const SCALE = 8
/** 둥근 끝을 점으로 나눌 때 허용하는 오차 (글꼴 단위) */
const ARC_TOLERANCE = 0.12
/** 곡선을 펼칠 간격 (글꼴 단위) */
const FLATTEN_STEP = 4

// 음절 좌표(0~1, y 아래로)를 글꼴 좌표(y 위로)로 옮기는 틀
export type BodyFrame = { x0: number; x1: number; yTop: number; yBottom: number }

export function strokeWidths(style: StrokeStyle): { vertical: number; horizontal: number } {
  return { vertical: style.weight, horizontal: style.weight * style.contrast }
}

/**
 * 획 바깥이 글자 너비·높이 안에 들어오도록 뼈대가 놓일 범위를 정합니다.
 * 굵기가 커지면 뼈대 범위가 줄어듭니다.
 */
// 굵기가 커지면 획 바깥이 글자 몸을 넘지 않도록 뼈대 범위를 그만큼 안쪽으로 줄입니다
export function bodyFrame(metrics: Metrics, style: StrokeStyle): BodyFrame {
  const { vertical, horizontal } = strokeWidths(style)
  const half = metrics.height / 2 - horizontal / 2
  return {
    x0: metrics.sideBearing + vertical / 2,
    x1: metrics.advance - metrics.sideBearing - vertical / 2,
    yTop: CENTER_Y + half,
    yBottom: CENTER_Y - half,
  }
}

/** 영문 획 바깥의 위 끝(어센더)과 아래 끝(디센더). 기준선은 0입니다. */
export const LATIN_ASCENT = 790
export const LATIN_DESCENT = -145

/**
 * 영문 글자의 뼈대 틀. 위(0)·아래(1)는 어센더·디센더에서 가로획 굵기의 절반만큼 안쪽이라
 * 한글 글자 몸처럼 굵기를 바꿔도 획 바깥이 그 높이를 지킵니다. 가로도 같은 단위(틀 높이)라 정사각 비율이고,
 * 왼쪽은 좌우 여백 + 세로획 굵기의 절반에서 시작합니다.
 */
// 영문은 어센더~디센더를 틀 높이로 하고, 가로도 같은 단위로 잡아 정사각 비율을 만듭니다
export function latinFrame(metrics: Metrics, style: StrokeStyle): BodyFrame {
  const { vertical, horizontal } = strokeWidths(style)
  const yTop = LATIN_ASCENT - horizontal / 2
  const yBottom = LATIN_DESCENT + horizontal / 2
  const x0 = metrics.sideBearing + vertical / 2
  return { x0, x1: x0 + (yTop - yBottom), yTop, yBottom }
}

/** 영문 글자 너비: 뼈대 너비(틀 높이 = 1) × 틀 높이 + 세로획 굵기 + 좌우 여백 둘 */
export function latinAdvance(metrics: Metrics, style: StrokeStyle, width: number): number {
  const frame = latinFrame(metrics, style)
  return Math.round(
    width * (frame.yTop - frame.yBottom) + strokeWidths(style).vertical + 2 * metrics.sideBearing,
  )
}

// 정규화 좌표 → 글꼴 좌표. y는 위아래를 뒤집습니다
export function toFontUnits(frame: BodyFrame, p: Point): Point {
  return {
    x: frame.x0 + p.x * (frame.x1 - frame.x0),
    y: frame.yTop - p.y * (frame.yTop - frame.yBottom),
  }
}

/** 획 하나를 글꼴 좌표의 꺾은선으로 */
// 획 하나를 점들의 꺾은선으로. 타원과 매끄러운 곡선은 잘게 펼쳐 점으로 만듭니다
function polyline(stroke: PlacedStroke, frame: BodyFrame): Point[] {
  if (stroke.kind === 'ellipse') {
    const c = toFontUnits(frame, { x: stroke.cx, y: stroke.cy })
    const rx = stroke.rx * (frame.x1 - frame.x0)
    const ry = stroke.ry * (frame.yTop - frame.yBottom)
    return flattenEllipse(c.x, c.y, Math.abs(rx), Math.abs(ry), FLATTEN_STEP)
  }
  const points = stroke.points.map((p) => toFontUnits(frame, p))
  if (!stroke.smooth || points.length < 3) return points
  const cubics = catmullRomToCubics(points, stroke.closed)
  const out: Point[] = []
  cubics.forEach((cubic, i) => out.push(...flattenCubic(cubic, FLATTEN_STEP, i === 0)))
  if (stroke.closed) out.pop()
  return out
}

// 우리 스타일 이름 → Clipper의 꺾임·끝 모양 상수
const JOIN: Record<StrokeStyle['join'], JoinType> = {
  round: JoinType.Round,
  miter: JoinType.Miter,
  bevel: JoinType.Bevel,
}

const END: Record<StrokeStyle['cap'], EndType> = {
  round: EndType.Round,
  square: EndType.Square,
  butt: EndType.Butt,
}

/**
 * 뼈대에 두께를 입혀 다각형으로 만들고 모두 합칩니다.
 * 가로·세로 굵기 차이(대비)는 x축을 줄인 공간에서 같은 두께로 부풀린 뒤 되돌려 만듭니다
 * (타원 펜으로 쓴 효과). 결과 좌표는 그 줄인 공간의 정수 좌표입니다.
 */
// 굵기를 입히는 핵심. 가로·세로 굵기가 다르면(대비) x를 kx배로 줄인 공간에서 같은 두께로 부풀리고 나중에 되돌립니다. 타원 펜으로 쓴 효과입니다
export function expandStrokes(
  strokes: readonly PlacedStroke[],
  style: StrokeStyle,
  frame: BodyFrame,
): Paths64 {
  const { vertical, horizontal } = strokeWidths(style)
  if (strokes.length === 0 || vertical <= 0) return []
  // 가로 대비 비율(가로획 ÷ 세로획 굵기)
  const kx = horizontal / vertical
  // ClipperOffset: 선을 두께만큼 부풀려 다각형으로 만드는 도구
  const offset = new ClipperOffset(2, ARC_TOLERANCE * SCALE)
  for (const stroke of strokes) {
    const path: Path64 = []
    for (const p of polyline(stroke, frame)) {
      const q = { x: Math.round(p.x * kx * SCALE), y: Math.round(p.y * SCALE) }
      const last = path[path.length - 1]
      if (!last || last.x !== q.x || last.y !== q.y) path.push(q)
    }
    if (path.length === 0) continue
    // 닫힌 도형(타원·닫힌 획)은 Joined로 안팎을 부풀리고, 열린 획은 끝 모양(cap)을 적용합니다
    if (stroke.kind === 'ellipse') {
      offset.addPath(path, JoinType.Round, EndType.Joined)
    } else if (stroke.closed && path.length >= 3) {
      offset.addPath(path, stroke.smooth ? JoinType.Round : JOIN[style.join], EndType.Joined)
    } else {
      offset.addPath(path, stroke.smooth ? JoinType.Round : JOIN[style.join], END[style.cap])
    }
  }
  const solution: Paths64 = []
  // 굵기의 절반만큼 부풀립니다(양쪽으로 퍼지므로)
  offset.execute((horizontal / 2) * SCALE, solution)
  return solution
}

// 겹치는 획들을 하나의 도형으로 합칩니다(NonZero: 겹쳐도 구멍이 생기지 않음)
export function unionPaths(groups: readonly Paths64[]): Paths64 {
  const all = groups.flat()
  return all.length === 0 ? [] : union(all, FillRule.NonZero)
}

// 줄인 공간의 정수 좌표를 글꼴 좌표로 되돌려 경계 상자를 구합니다
export function pathsBounds(paths: Paths64, style: StrokeStyle): Rect | null {
  const { vertical, horizontal } = strokeWidths(style)
  const kx = horizontal / vertical
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const path of paths) {
    for (const p of path) {
      if (p.x < x0) x0 = p.x
      if (p.y < y0) y0 = p.y
      if (p.x > x1) x1 = p.x
      if (p.y > y1) y1 = p.y
    }
  }
  if (x0 === Infinity) return null
  return { x0: x0 / (kx * SCALE), y0: y0 / SCALE, x1: x1 / (kx * SCALE), y1: y1 / SCALE }
}

/**
 * 다각형을 곡선 윤곽선으로 맞추고, 기울기를 적용한 뒤 정수 좌표로 맞춥니다.
 * 바깥 윤곽은 반시계(PostScript 규칙), 구멍은 시계 방향입니다.
 */
// 다각형을 곡선 윤곽으로 맞추고(fit-curve), 기울기(shear)를 적용한 뒤 정수로 반올림합니다
export function pathsToContours(paths: Paths64, style: StrokeStyle): Contour[] {
  const { vertical, horizontal } = strokeWidths(style)
  const kx = horizontal / vertical
  const fit = {
    ...DEFAULT_FIT,
    tolerance: 0.45,
    lineLength: Math.min(40, Math.max(8, vertical * 0.3)),
  }
  const contours: Contour[] = []
  for (const path of paths) {
    const points = path.map((p) => ({ x: p.x / (kx * SCALE), y: p.y / SCALE }))
    const contour = fitClosedPolygon(points, fit)
    if (contour) contours.push(contour)
  }
  // 기울기: 위로 갈수록 오른쪽으로 밀립니다. 글자 몸의 가운데 높이를 기준으로 밀어 균형을 유지합니다
  const slant = Math.tan((style.slant * Math.PI) / 180)
  const sheared =
    slant === 0
      ? contours
      : transformContours(contours, (p) => ({ x: p.x + (p.y - CENTER_Y) * slant, y: p.y }))
  return roundContours(sheared)
}
