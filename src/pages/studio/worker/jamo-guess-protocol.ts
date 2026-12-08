import type { Stroke } from '@/entities/font'

export type JamoCandidate = { char: string; probability: number }

// 이 워커가 받는 요청 설계도. guess 하나뿐입니다
export type JamoGuessMethods = {
  guess: {
    /** 자모 틀(0~1) 좌표의 획 */
    payload: { strokes: Stroke[] }
    /** 확률이 높은 순서로 세 개 */
    result: JamoCandidate[]
  }
}
