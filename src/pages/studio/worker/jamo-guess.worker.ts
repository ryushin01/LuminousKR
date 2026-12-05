/**
 * 자모 인식 워커: 그린 뼈대를 28×28 그림으로 그려 TensorFlow.js 모델로 기본 자모 24자 중 가까운 것을 고릅니다.
 * TensorFlow.js와 모델은 이 워커 안에만 있어 화면 스레드와 다른 화면의 내려받기에 끼어들지 않습니다.
 */
import * as tf from '@tensorflow/tfjs-core'
import '@tensorflow/tfjs-backend-cpu'
import { loadLayersModel, type LayersModel } from '@tensorflow/tfjs-layers'
import { serveRpc, type WorkerScopeLike } from '@/shared/lib/worker-rpc'
import { RASTER_SIZE, rasterizeStrokes, topCandidates } from '../lib/jamo-raster.ts'
import type { JamoGuessMethods } from './jamo-guess-protocol.ts'
import modelJson from './jamo-model/model.json'
import weightsUrl from './jamo-model/jamo-weights.bin?url'

let loading: Promise<LayersModel> | null = null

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

serveRpc(self as unknown as WorkerScopeLike, {
  async guess(payload: JamoGuessMethods['guess']['payload']) {
    const model = await loadModel()
    const image = rasterizeStrokes(payload.strokes)
    const probabilities = tf.tidy(() => {
      const output = model.predict(tf.tensor4d(image, [1, RASTER_SIZE, RASTER_SIZE, 1]))
      return (Array.isArray(output) ? output[0]! : output).dataSync()
    })
    return topCandidates(probabilities)
  },
})
