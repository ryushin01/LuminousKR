/**
 * WOFF2에 쓰는 brotli 압축. WASM 압축기(brotli-wasm, 약 1 MB)를 WOFF2를 처음 만들 때 한 번 받아 씁니다
 * (첫 화면 전송량에는 들지 않음). 브라우저 내장 CompressionStream('brotli')은 품질을 정할 수 없어(Chromium에는
 * 아예 없음) 쓰지 않습니다. 그래서 어느 브라우저에서나 같은 파일이 나옵니다.
 *
 * 품질 9: 11,172자 OTF(3.8 MB)에서 147 KB로, 품질 11(127 KB)보다 15% 크지만 100배쯤 빠릅니다
 * (Node 기준 0.1초 vs 13초. WASM은 더 느려 품질 11은 수십 초가 걸림). WOFF(zlib, 214 KB)보다 32% 작습니다.
 */
// 워커를 새로 띄워야 하는 오류에 표시를 붙이는 함수(worker-rpc)
import { markWorkerRestart } from '@/shared/lib/worker-rpc'

// 압축 품질(0~11). 위 설명대로 속도와 크기의 균형이 좋은 9
export const BROTLI_QUALITY = 9

// brotli-wasm이 가진 기능 중 우리가 쓰는 compress만 적은 모양. 시험에서는 가짜로 바꿔 끼울 수 있습니다
type BrotliModule = { compress(data: Uint8Array, options?: { quality?: number }): Uint8Array }

/**
 * 압축기를 처음 쓸 때 load로 받아 두고 다시 씁니다.
 * 받지 못하면 앱 파일 오류(ChunkLoadError, 새 버전 안내)로 실패하고 워커를 새로 띄우라고 표시합니다.
 * brotli-wasm은 초기화 Promise를 모듈을 처음 평가할 때 한 번만 만들어, 같은 워커에서는 다시 불러도 같은 실패가
 * 돌아오기 때문입니다(새 워커에서 모듈부터 다시 받아야 함).
 */
// load를 밖에서 받아 쓰는 이유: 시험에서 실제 WASM 없이 실패 상황을 만들 수 있게 하려는 것
export function createBrotliCompressor(load: () => Promise<BrotliModule>) {
  // 받기 약속(Promise)을 하나만 만들어 둡니다. 여러 번 불려도 한 번만 받습니다
  let loading: Promise<BrotliModule> | undefined
  return async function compress(data: Uint8Array): Promise<Uint8Array> {
    // ??=는 "비어 있을 때만 대입"입니다. 처음 한 번만 load()를 부릅니다
    loading ??= load()
    let brotli: BrotliModule
    try {
      brotli = await loading
      // 받기 실패: 원인(cause)을 달아 오류를 새로 만들고, 앱 파일 오류와 같은 이름(ChunkLoadError)을 붙여 "새 버전 안내"가 뜨게 합니다
    } catch (cause) {
      const error = new Error('WOFF2 압축기(WASM)를 받지 못했습니다.', { cause })
      error.name = 'ChunkLoadError'
      throw markWorkerRestart(error)
    }
    return brotli.compress(data, { quality: BROTLI_QUALITY })
  }
}

// 실제 앱이 쓰는 압축기. import()로 필요할 때 처음 받아 첫 화면 용량에 들지 않게 합니다(동적 불러오기)
export const brotliCompress = createBrotliCompressor(() =>
  import('brotli-wasm').then((module) => module.default as Promise<BrotliModule>),
)
