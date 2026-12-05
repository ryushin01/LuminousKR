import type { Stroke } from '@/entities/font'
import { isAssetLoadError, reportAssetLoadFailure } from '@/shared/lib/app-update'
import { RpcClient } from '@/shared/lib/worker-rpc'
import type { JamoCandidate, JamoGuessMethods } from './jamo-guess-protocol.ts'

/** 워커는 처음 물어볼 때 만듭니다(작업실을 열기만 해서는 TensorFlow.js를 받지 않음). */
const client = new RpcClient<JamoGuessMethods>(
  () =>
    new Worker(new URL('./jamo-guess.worker.ts', import.meta.url), {
      type: 'module',
      name: 'luminous-jamo-guess',
    }),
  {
    onWorkerError: (error) => {
      if (isAssetLoadError(error)) reportAssetLoadFailure()
    },
  },
)

/** 편집기 저장소의 프록시를 워커로 보낼 수 있는 보통 객체로 옮깁니다. */
function plain(stroke: Stroke): Stroke {
  return stroke.kind === 'ellipse'
    ? { ...stroke }
    : { ...stroke, points: stroke.points.map((p) => ({ x: p.x, y: p.y })) }
}

export function guessJamo(strokes: readonly Stroke[]): Promise<JamoCandidate[]> {
  return client.call('guess', { strokes: strokes.map(plain) })
}
