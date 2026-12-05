import { describe, expect, it } from 'vitest'
import { RASTER_SIZE, rasterizeStrokes, strokeSegments } from './jamo-raster.ts'

const at = (image: Float32Array, x: number, y: number) => image[y * RASTER_SIZE + x] ?? 0

describe('자모 그림 래스터', () => {
  it('가로획(ㅡ)은 가운데 줄만 칠합니다', () => {
    const image = rasterizeStrokes([
      {
        id: 'a',
        kind: 'path',
        points: [
          { x: 0, y: 0.5 },
          { x: 1, y: 0.5 },
        ],
        closed: false,
        smooth: false,
      },
    ])
    expect(at(image, 14, 14)).toBe(1)
    expect(at(image, 14, 3)).toBe(0)
    expect(at(image, 14, 24)).toBe(0)
  })

  it('닫힌 획은 마지막 점과 첫 점을 잇고, 원은 32조각으로 나눕니다', () => {
    const square = strokeSegments({
      id: 'b',
      kind: 'path',
      points: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
      ],
      closed: true,
      smooth: false,
    })
    expect(square).toHaveLength(3)
    expect(
      strokeSegments({ id: 'c', kind: 'ellipse', cx: 0.5, cy: 0.5, rx: 0.3, ry: 0.2 }),
    ).toHaveLength(32)
  })

  it('빈 그림은 모두 0입니다', () => {
    expect(rasterizeStrokes([]).every((v) => v === 0)).toBe(true)
  })
})
