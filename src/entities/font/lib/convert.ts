/**
 * 저장 좌표(자모 틀 안 0~1)와 음절 좌표(0~1) 사이를 오가는 변환입니다. 작업실에서 그린 획을 저장할 때와 화면에 보일 때 씁니다.
 */
import { mapFromBox, mapToBox } from '../model/layout.ts'
import type { Box, Stroke } from '../model/types.ts'
import type { PlacedStroke } from './resolve.ts'

/** 저장된 획을 음절 좌표로 */
export function strokeToSyllable(stroke: Stroke, box: Box): PlacedStroke & { id: string } {
  if (stroke.kind === 'path') {
    return {
      id: stroke.id,
      kind: 'path',
      points: stroke.points.map((p) => mapToBox(box, p.x, p.y)),
      closed: stroke.closed,
      smooth: stroke.smooth,
    }
  }
  const c = mapToBox(box, stroke.cx, stroke.cy)
  return {
    id: stroke.id,
    kind: 'ellipse',
    cx: c.x,
    cy: c.y,
    rx: stroke.rx * (box.x1 - box.x0),
    ry: stroke.ry * (box.y1 - box.y0),
  }
}

/** 음절 좌표의 획을 저장 형식(틀 안 정규화 좌표)으로 */
// 소수 넷째 자리로 반올림해 저장 파일이 불필요하게 길어지지 않게 합니다
export function strokeFromSyllable(stroke: PlacedStroke, box: Box, id: string): Stroke {
  // 틀 크기가 0이면 0으로 나누므로 1로 대신합니다
  const w = box.x1 - box.x0 || 1
  const h = box.y1 - box.y0 || 1
  const round = (v: number) => Math.round(v * 10000) / 10000
  if (stroke.kind === 'path') {
    return {
      id,
      kind: 'path',
      points: stroke.points.map((p) => {
        const q = mapFromBox(box, p.x, p.y)
        return { x: round(q.x), y: round(q.y) }
      }),
      closed: stroke.closed,
      smooth: stroke.smooth,
    }
  }
  const c = mapFromBox(box, stroke.cx, stroke.cy)
  return {
    id,
    kind: 'ellipse',
    cx: round(c.x),
    cy: round(c.y),
    rx: round(stroke.rx / w),
    ry: round(stroke.ry / h),
  }
}
