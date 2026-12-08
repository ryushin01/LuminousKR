/**
 * 메인 스레드와 엔진 워커가 주고받는 요청·응답의 모양입니다. 양쪽이 이 타입을 함께 써서 서로 어긋나지 않게 합니다.
 */
import type { BuildProgress, BuildRequest, BuildResult } from '../lib/build-font.ts'
import type { FontProject, JamoKey, LayoutId } from '../model/types.ts'

// 그릴 대상 둘 중 하나: 글자 하나, 또는 자모를 어떤 배치에 놓은 모습
export type RenderItem =
  { type: 'char'; char: string } | { type: 'jamo'; key: JamoKey; layout: LayoutId }

/** SVG path 데이터 (1em = 1000, 위가 0인 화면 좌표) */
// 결과: SVG path의 d 값과 글자 너비
export type RenderedGlyph = { d: string; advance: number }

// 처리기 이름 → { 보내는 값, 받는 값, (있으면) 진행 상황 }. RpcClient가 이 설계도로 호출의 타입을 검사합니다
export type EngineMethods = {
  render: {
    payload: { project: FontProject; revision: number; items: RenderItem[] }
    result: RenderedGlyph[]
  }
  build: {
    payload: { project: FontProject; request: BuildRequest }
    result: BuildResult
    progress: BuildProgress
  }
  /** 만든 파일들을 ZIP 하나로 (굵기 여러 벌 내보내기) */
  zip: {
    payload: { entries: { name: string; data: ArrayBuffer }[] }
    result: ArrayBuffer
  }
}
