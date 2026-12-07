/**
 * "앱 파일을 받지 못함"을 앱 전체에 알리는 작은 전역 상태입니다.
 *
 * GitHub Pages는 새로 배포하면 이전 빌드 파일을 지웁니다. 배포 전에 열어 둔 탭이 아직 받지 않은
 * 화면 조각(동적 import)이나 워커를 찾으면 404가 납니다. 연결이 끊겨도 같은 일이 생기고, 둘 다 새로 고치면 풀립니다.
 * 그래서 어디서 실패하든 이 신호를 켜고, 화면 아래 알림(features/app-update)이 새로 고침을 권합니다.
 */
// createSignal: Solid의 가장 작은 반응형 값. [읽는 함수, 바꾸는 함수] 한 쌍을 돌려줍니다
import { createSignal } from 'solid-js'

// 컴포넌트 밖(모듈 맨 위)에서 만든 신호는 앱 전체가 함께 보는 전역 상태가 됩니다
const [failed, setFailed] = createSignal(false)

// 읽기 함수만 내보내 다른 곳에서 마음대로 끄지 못하게 합니다(한 번 실패하면 새로 고칠 때까지 켜짐)
export const assetLoadFailed = failed

// 앱 파일을 받지 못했을 때 어디서든 부릅니다
export function reportAssetLoadFailure(): void {
  setFailed(true)
}

// 브라우저마다 다른 "동적 조각을 받지 못함" 오류 문구를 한 정규식으로 모았습니다
// (Chromium, Safari, Firefox, Vite의 CSS 미리 받기 순서). 끝의 i는 대소문자를 가리지 않는다는 뜻입니다
const CHUNK_ERROR =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|Failed to load module script/i

// 받은 오류가 "앱 파일을 받지 못해서" 생긴 것인지 가립니다. 맞으면 다시 시도보다 새로 고침을 안내합니다
export function isAssetLoadError(error: unknown): boolean {
  // throw는 아무 값이나 던질 수 있어 Error인지부터 봅니다(unknown 타입을 좁히는 타입 가드)
  if (!(error instanceof Error)) return false
  // WorkerLoadError: 워커 스크립트를 받지 못함(shared/lib/worker-rpc),
  // ChunkLoadError: 워커 안에서 나중에 받는 파일(WOFF2 압축기 WASM)을 받지 못함
  return (
    error.name === 'WorkerLoadError' ||
    error.name === 'ChunkLoadError' ||
    CHUNK_ERROR.test(error.message)
  )
}

// 작업 스레드(RpcClient)의 onWorkerError에 그대로 넘기는 처리기.
// 워커가 죽은 까닭이 앱 파일을 받지 못한 것일 때만 앱 전체 알림을 켭니다
export function reportIfAssetLoadError(error: unknown): void {
  if (isAssetLoadError(error)) reportAssetLoadFailure()
}

// 시험끼리 상태가 섞이지 않게 처음으로 되돌립니다(앱 코드에서는 쓰지 않음)
export function resetAssetLoadFailureForTest(): void {
  setFailed(false)
}
