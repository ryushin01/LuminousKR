/**
 * 인식 워커와 주고받는 메시지의 모양입니다. 양쪽이 같은 타입을 쓰므로 어긋나면 컴파일 때 잡힙니다.
 */
import type { TemplateGeometry } from '../lib/template-geometry.ts'
import type { RecognizeOptions, RecognizedStroke } from '../lib/recognize.ts'

// 칸 하나: 칸 이름(키), 획, 잉크 양, 펜 굵기, 바로잡은 칸 그림
export type RecognizedCell = {
  key: string
  strokes: RecognizedStroke[]
  ink: number
  penWidth: number
  /** 바로잡은 칸 그림 (PNG) */
  preview: Blob
}

export type PageRecognition =
  | { ok: true; setId: number; cells: RecognizedCell[]; empty: string[] }
  | { ok: false; reason: 'markers' | 'set'; message: string }

export type SingleRecognition =
  | { ok: true; strokes: RecognizedStroke[]; penWidth: number; preview: Blob }
  | { ok: false; message: string }

// 메서드 이름 → 보낼 값(payload)과 받을 값(result)의 짝. RpcClient가 이 타입으로 검사합니다
export type RecognizeMethods = {
  page: {
    payload: { bitmap: ImageBitmap; geometry: TemplateGeometry; options: RecognizeOptions }
    result: PageRecognition
  }
  single: {
    payload: {
      bitmap: ImageBitmap
      frame: { x0: number; y0: number; x1: number; y1: number }
      options: RecognizeOptions
    }
    result: SingleRecognition
  }
}
