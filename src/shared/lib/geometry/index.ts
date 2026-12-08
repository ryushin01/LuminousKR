/**
 * 2차원 기하 도구(점·사각형·베지어·윤곽선)의 공개 API입니다.
 * 조합 엔진(entities/font)과 손글씨 인식(pages/import)이 함께 씁니다.
 */
export type { Contour, Point, Rect, Segment } from './types.ts'
export {
  add,
  cross,
  distance,
  distanceToSegment,
  dot,
  length,
  lerp,
  normalize,
  rectOfPoints,
  rectsOverlap,
  scale,
  signedArea,
  sub,
  turnAngle,
  unionRect,
} from './vector.ts'
export { catmullRomToCubics, cubicPoint, flattenCubic, flattenEllipse } from './spline.ts'
export type { Cubic } from './spline.ts'
export { DEFAULT_FIT, fitClosedPolygon } from './fit-curve.ts'
export type { FitOptions } from './fit-curve.ts'
export { contoursBounds, contoursToSvgPath, roundContours, transformContours } from './path-data.ts'
export type { Transform } from './path-data.ts'
