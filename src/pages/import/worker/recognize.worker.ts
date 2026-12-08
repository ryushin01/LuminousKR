/**
 * 손글씨 인식 워커: 그림 해독, 원근 바로잡기, 세선화·뼈대 추적을 모두 메인 스레드 밖에서 합니다.
 */
import { type GrayImage, rgbaToGray } from '@/shared/lib/image'
import { serveRpcInWorker } from '@/shared/lib/worker-rpc'
import { recognizePage, recognizeSingle } from '../lib/recognize.ts'
import type { RecognizeMethods } from './recognize-protocol.ts'

/** 큰 사진은 이 크기로 줄여 다룹니다 (표식·칸을 찾기에 충분) */
const MAX_SIDE = 1800

function bitmapToGray(bitmap: ImageBitmap): GrayImage {
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = new OffscreenCanvas(width, height)
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  // 투명한 부분이 검게 잡히지 않도록 흰 바탕을 먼저 깝니다
  context.fillStyle = '#fff'
  context.fillRect(0, 0, width, height)
  context.drawImage(bitmap, 0, 0, width, height)
  // 워커로 옮겨 온 그림은 쓰고 나면 바로 닫아 메모리를 돌려줍니다
  bitmap.close()
  return rgbaToGray(context.getImageData(0, 0, width, height).data, width, height)
}

function rasterToPng(raster: GrayImage): Promise<Blob> {
  const canvas = new OffscreenCanvas(raster.width, raster.height)
  const context = canvas.getContext('2d')!
  const image = context.createImageData(raster.width, raster.height)
  // 밝기 값 하나를 R·G·B에 같게 넣고 불투명하게 해 흑백 그림을 RGBA로 만듭니다
  raster.data.forEach((v, i) => {
    image.data[i * 4] = v
    image.data[i * 4 + 1] = v
    image.data[i * 4 + 2] = v
    image.data[i * 4 + 3] = 255
  })
  context.putImageData(image, 0, 0)
  return canvas.convertToBlob({ type: 'image/png' })
}

// 메인 스레드의 요청을 받아 아래 두 처리기를 부릅니다
serveRpcInWorker({
  async page(payload: RecognizeMethods['page']['payload']) {
    // 그림을 회색조로 바꾼 뒤 양식을 인식합니다
    const result = recognizePage(bitmapToGray(payload.bitmap), payload.geometry, payload.options)
    // 표식·양식을 못 찾은 이유는 그대로 화면에 넘깁니다
    if (!result.ok) return result
    // 칸마다 그림을 PNG로 바꿉니다. 칸 수만큼 함께 기다립니다
    const cells = await Promise.all(
      // 큰 그림(raster)은 보내지 않고 나머지 정보와 PNG만 보냅니다
      result.cells.map(async ({ raster, ...cell }) => ({
        ...cell,
        preview: await rasterToPng(raster),
      })),
    )
    return { ok: true, setId: result.setId, cells, empty: result.empty }
  },

  async single(payload: RecognizeMethods['single']['payload']) {
    const result = recognizeSingle(bitmapToGray(payload.bitmap), payload.frame, payload.options)
    // 잉크가 없으면 화면에 보일 안내 문구를 돌려줍니다
    if (!result) {
      return {
        ok: false,
        message:
          '그림에서 잉크(어두운 선)를 찾지 못했습니다. 밝은 종이에 진한 펜으로 그린 그림을 올려 주세요.',
      }
    }
    return {
      ok: true,
      strokes: result.strokes,
      penWidth: result.penWidth,
      preview: await rasterToPng(result.raster),
    }
  },
})
