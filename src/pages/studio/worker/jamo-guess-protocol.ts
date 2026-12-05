import type { Stroke } from '@/entities/font'

export type JamoCandidate = { char: string; probability: number }

export type JamoGuessMethods = {
  guess: {
    /** 자모 틀(0~1) 좌표의 획 */
    payload: { strokes: Stroke[] }
    /** 확률이 높은 순서로 세 개 */
    result: JamoCandidate[]
  }
}
