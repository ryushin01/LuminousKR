/**
 * 자모 인식 워커: 그린 뼈대를 28×28 그림으로 그려 TensorFlow.js 모델로 기본 자모 24자 중 가까운 것을 고릅니다.
 * TensorFlow.js와 모델은 이 워커 안에만 있어 화면 스레드와 다른 화면의 내려받기에 끼어들지 않습니다.
 */
// TensorFlow.js 핵심 + CPU 연산. WebGL 대신 CPU를 쓰는 것은 모델이 작아 충분하고 환경 차이가 없기 때문입니다
import * as tf from '@tensorflow/tfjs-core'
import '@tensorflow/tfjs-backend-cpu'
import { loadLayersModel, type LayersModel } from '@tensorflow/tfjs-layers'
import { serveRpcInWorker } from '@/shared/lib/worker-rpc'
import { RASTER_SIZE, rasterizeStrokes, topCandidates } from '../lib/jamo-raster.ts'
import type { JamoGuessMethods } from './jamo-guess-protocol.ts'
// 모델 구조(JSON). 가중치(숫자 덩어리)는 아래 ?url로 주소만 받아 필요할 때 내려받습니다
import modelJson from './jamo-model/model.json'
import weightsUrl from './jamo-model/jamo-weights.bin?url'

// 모델을 한 번만 불러오도록 약속(Promise)을 보관합니다. 실패하면 비워 다음에 다시 시도합니다
let loading: Promise<LayersModel> | null = null

// 가중치 파일을 받아 메모리에서 모델로 조립합니다
function loadModel(): Promise<LayersModel> {
  loading ??= (async () => {
    await tf.setBackend('cpu')
    const response = await fetch(weightsUrl)
    if (!response.ok) throw new Error(`자모 인식 모델을 받지 못했습니다(${response.status}).`)
    const weightData = await response.arrayBuffer()
    const weightSpecs = modelJson.weightSpecs.map((spec) => ({
      name: spec.name,
      shape: spec.shape,
      dtype: 'float32' as const,
    }))
    return loadLayersModel(
      tf.io.fromMemory({ modelTopology: modelJson.modelTopology, weightSpecs, weightData }),
    )
  })()
  loading.catch(() => {
    loading = null
  })
  return loading
}

serveRpcInWorker({
  async guess(payload: JamoGuessMethods['guess']['payload']) {
    const model = await loadModel()
    const image = rasterizeStrokes(payload.strokes)
    // tf.tidy: 계산 중 만든 임시 텐서를 끝나면 자동으로 지워 메모리 누수를 막습니다
    const probabilities = tf.tidy(() => {
      // [배치, 높이, 너비, 채널] = [1, 28, 28, 1] 모양의 입력
      const output = model.predict(tf.tensor4d(image, [1, RASTER_SIZE, RASTER_SIZE, 1]))
      return (Array.isArray(output) ? output[0]! : output).dataSync()
    })
    return topCandidates(probabilities)
  },
})
