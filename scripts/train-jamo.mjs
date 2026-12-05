// 작업실 'AI 자모 확인' 모델을 기본 자모 24자 뼈대(preset.ts)를 흔들어 만든 그림으로 학습합니다.
// 28×28 그림을 받아 24자 중 어느 자모에 가까운지 맞히는 작은 CNN입니다.
// 실행: pnpm train:jamo (몇 분 걸림, 결과 파일은 커밋)
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'
import * as tf from '@tensorflow/tfjs-core'
import '@tensorflow/tfjs-backend-cpu'
import * as layers from '@tensorflow/tfjs-layers'

const OUT = 'src/pages/studio/worker/jamo-model'
const TRAIN_PER_CLASS = 400
const TEST_PER_CLASS = 100
const EPOCHS = 8

// 같은 결과가 나오도록 고정한 난수
let seed = 20261206
const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
const between = (a, b) => a + (b - a) * rand()
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand())

const vite = await createServer({
  configFile: false,
  root: process.cwd(),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
  resolve: { alias: { '@': `${process.cwd()}/src` } },
})
const { createPresetJamo, BASIC_JAMO_KEYS } = await vite.ssrLoadModule(
  '/src/entities/font/model/preset.ts',
)
const { jamoChar } = await vite.ssrLoadModule('/src/entities/font/model/layout.ts')
const raster = await vite.ssrLoadModule('/src/pages/studio/lib/jamo-raster.ts')
await vite.close()

const preset = createPresetJamo()
const shapes = raster.JAMO_CLASSES.map((char) => {
  const key = BASIC_JAMO_KEYS.find((k) => jamoChar(k) === char)
  if (!key) throw new Error(`${char}의 기본 뼈대가 없습니다.`)
  return preset[key].base.strokes
})

/** 손으로 그린 듯 흔든 선분: 점 흔들기, 전체 늘이기·기울이기·돌리기·옮기기, 선분 가운데 떨림 */
function wobble(strokes) {
  const sx = between(0.72, 1.1)
  const sy = between(0.72, 1.1)
  const angle = between(-0.12, 0.12)
  const shear = between(-0.15, 0.15)
  const tx = between(-0.08, 0.08)
  const ty = between(-0.08, 0.08)
  const jitter = between(0.01, 0.045)
  const move = (p) => {
    const x = (p.x - 0.5) * sx + (p.y - 0.5) * shear
    const y = (p.y - 0.5) * sy
    return {
      x: 0.5 + tx + x * Math.cos(angle) - y * Math.sin(angle),
      y: 0.5 + ty + x * Math.sin(angle) + y * Math.cos(angle),
    }
  }
  const segments = []
  for (const stroke of strokes) {
    const s =
      stroke.kind === 'ellipse'
        ? {
            ...stroke,
            cx: stroke.cx + gauss() * jitter,
            cy: stroke.cy + gauss() * jitter,
            rx: stroke.rx * between(0.8, 1.2),
            ry: stroke.ry * between(0.8, 1.2),
          }
        : {
            ...stroke,
            points: stroke.points.map((p) => ({
              x: p.x + gauss() * jitter,
              y: p.y + gauss() * jitter,
            })),
          }
    for (const [a, b] of raster.strokeSegments(s)) {
      // 선분을 셋으로 나눠 가운데를 조금 떨리게
      const mid1 = {
        x: a.x + (b.x - a.x) / 3 + gauss() * 0.012,
        y: a.y + (b.y - a.y) / 3 + gauss() * 0.012,
      }
      const mid2 = {
        x: a.x + ((b.x - a.x) * 2) / 3 + gauss() * 0.012,
        y: a.y + ((b.y - a.y) * 2) / 3 + gauss() * 0.012,
      }
      segments.push([move(a), move(mid1)], [move(mid1), move(mid2)], [move(mid2), move(b)])
    }
  }
  return raster.rasterizeSegments(segments, between(0.7, 1.9))
}

function makeSet(perClass) {
  const xs = []
  const ys = []
  shapes.forEach((strokes, label) => {
    for (let i = 0; i < perClass; i += 1) {
      xs.push(wobble(strokes))
      ys.push(label)
    }
  })
  const size = raster.RASTER_SIZE
  const flat = new Float32Array(xs.length * size * size)
  xs.forEach((x, i) => flat.set(x, i * size * size))
  return {
    x: tf.tensor4d(flat, [xs.length, size, size, 1]),
    y: tf.oneHot(tf.tensor1d(ys, 'int32'), shapes.length),
    labels: ys,
  }
}

const train = makeSet(TRAIN_PER_CLASS)
const test = makeSet(TEST_PER_CLASS)
console.log(`학습 그림 ${train.labels.length}장, 평가 그림 ${test.labels.length}장`)

const size = raster.RASTER_SIZE
const model = layers.sequential()
model.add(
  layers.layers.conv2d({
    inputShape: [size, size, 1],
    filters: 8,
    kernelSize: 3,
    activation: 'relu',
  }),
)
model.add(layers.layers.maxPooling2d({ poolSize: 2 }))
model.add(layers.layers.conv2d({ filters: 16, kernelSize: 3, activation: 'relu' }))
model.add(layers.layers.maxPooling2d({ poolSize: 2 }))
model.add(layers.layers.flatten())
model.add(layers.layers.dense({ units: 32, activation: 'relu' }))
model.add(layers.layers.dropout({ rate: 0.2 }))
model.add(layers.layers.dense({ units: shapes.length, activation: 'softmax' }))
model.compile({
  optimizer: tf.train.adam(0.003),
  loss: 'categoricalCrossentropy',
  metrics: ['accuracy'],
})
await model.fit(train.x, train.y, {
  epochs: EPOCHS,
  batchSize: 64,
  shuffle: true,
  verbose: 0,
  callbacks: {
    onEpochEnd: (epoch, logs) =>
      console.log(
        `학습 ${epoch + 1}/${EPOCHS} 손실 ${logs.loss.toFixed(4)} 정확도 ${logs.acc.toFixed(3)}`,
      ),
  },
})

// 학습 결과를 잃지 않도록 평가보다 먼저 가중치를 저장합니다.
mkdirSync(OUT, { recursive: true })
let artifactsSaved
await model.save(
  tf.io.withSaveHandler(async (artifacts) => {
    artifactsSaved = artifacts
    writeFileSync(`${OUT}/jamo-weights.bin`, Buffer.from(artifacts.weightData))
    return { modelArtifactsInfo: { dateSaved: new Date(), modelTopologyType: 'JSON' } }
  }),
)

const accuracyOf = (x, labels) => {
  const predicted = tf.tidy(() => tf.argMax(model.predict(x), -1).dataSync())
  return labels.filter((label, i) => predicted[i] === label).length / labels.length
}
const testAccuracy = accuracyOf(test.x, test.labels)
// 흔들지 않은 기본 뼈대 24자는 모두 맞혀야 합니다.
const clean = shapes.map((strokes) => raster.rasterizeStrokes(strokes))
const cleanFlat = new Float32Array(clean.length * size * size)
clean.forEach((x, i) => cleanFlat.set(x, i * size * size))
const presetAccuracy = accuracyOf(
  tf.tensor4d(cleanFlat, [clean.length, size, size, 1]),
  shapes.map((_, i) => i),
)
console.log(
  `평가 정확도 ${(testAccuracy * 100).toFixed(1)}% · 기본 뼈대 ${(presetAccuracy * 100).toFixed(0)}%`,
)
if (presetAccuracy < 1) throw new Error('기본 뼈대를 모두 맞히지 못했습니다. 다시 학습하세요.')

writeFileSync(
  `${OUT}/model.json`,
  JSON.stringify({
    modelTopology: artifactsSaved.modelTopology,
    weightSpecs: artifactsSaved.weightSpecs,
    classes: raster.JAMO_CLASSES,
    evaluation: { testImages: test.labels.length, testAccuracy: Number(testAccuracy.toFixed(4)) },
  }) + '\n',
)
console.log(`${OUT}에 저장했습니다.`)
