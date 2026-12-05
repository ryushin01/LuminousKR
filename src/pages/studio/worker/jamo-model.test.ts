import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as tf from '@tensorflow/tfjs-core'
import '@tensorflow/tfjs-backend-cpu'
import { loadLayersModel } from '@tensorflow/tfjs-layers'
import { beforeAll, describe, expect, it } from 'vitest'
import { BASIC_JAMO_KEYS, createPresetProject, jamoChar } from '@/entities/font'
import { RASTER_SIZE, rasterizeStrokes, topCandidates } from '../lib/jamo-raster.ts'
import modelJson from './jamo-model/model.json'

const weights = readFileSync(
  resolve(process.cwd(), 'src/pages/studio/worker/jamo-model/jamo-weights.bin'),
)

async function loadModel() {
  await tf.setBackend('cpu')
  return loadLayersModel(
    tf.io.fromMemory({
      modelTopology: modelJson.modelTopology,
      weightSpecs: modelJson.weightSpecs.map((spec) => ({
        name: spec.name,
        shape: spec.shape,
        dtype: 'float32' as const,
      })),
      weightData: weights.buffer.slice(weights.byteOffset, weights.byteOffset + weights.byteLength),
    }),
  )
}

describe('저장소의 자모 인식 모델', () => {
  let guess: (image: Float32Array) => string

  beforeAll(async () => {
    const model = await loadModel()
    guess = (image) => {
      const probabilities = tf.tidy(() => {
        const output = model.predict(tf.tensor4d(image, [1, RASTER_SIZE, RASTER_SIZE, 1]))
        return (Array.isArray(output) ? output[0]! : output).dataSync()
      })
      return topCandidates(probabilities)[0]!.char
    }
  })

  it('기본 뼈대 24자를 모두 맞힙니다', () => {
    const preset = createPresetProject().jamo
    for (const key of BASIC_JAMO_KEYS) {
      expect(guess(rasterizeStrokes(preset[key]?.base?.strokes ?? []))).toBe(jamoChar(key))
    }
  })

  it('조금 비뚤게 그린 ㄱ도 ㄱ으로 봅니다', () => {
    const image = rasterizeStrokes([
      {
        id: 'g',
        kind: 'path',
        points: [
          { x: 0.15, y: 0.18 },
          { x: 0.8, y: 0.14 },
          { x: 0.84, y: 0.85 },
        ],
        closed: false,
        smooth: true,
      },
    ])
    expect(guess(image)).toBe('ㄱ')
  })
})
