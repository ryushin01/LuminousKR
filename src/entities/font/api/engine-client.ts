/**
 * 엔진 워커를 부르는 메인 스레드 쪽 입구입니다. 화면은 이 함수들만 씁니다.
 */
import { unwrap } from 'solid-js/store'
import { reportIfAssetLoadError } from '@/shared/lib/app-update'
import { RpcClient, type RpcClientOptions } from '@/shared/lib/worker-rpc'
import type { BuildProgress, BuildRequest, BuildResult } from '../lib/build-font.ts'
import type { FontProject } from '../model/types.ts'
import type { EngineMethods, RenderItem, RenderedGlyph } from './engine-protocol.ts'

// new URL(..., import.meta.url): Vite가 워커 파일을 따로 묶고 주소를 알아서 채워 줍니다. type: 'module'이라 import를 쓸 수 있습니다
const createWorker = () =>
  new Worker(new URL('./engine.worker.ts', import.meta.url), {
    type: 'module',
    name: 'luminous-engine',
  })

/**
 * 워커 두 개를 씁니다.
 * - live: 편집하면서 보는 미리보기 (짧은 요청이 자주 옴)
 * - build: 11,172자 전체 글꼴 만들기 (몇 초 걸려도 미리보기를 막지 않게 따로)
 */
/** 워커 스크립트를 받지 못하면(배포 뒤 이전 파일 삭제, 연결 끊김) 앱 전체에 새로 고침을 안내합니다. */
const options: RpcClientOptions = { onWorkerError: reportIfAssetLoadError }
const live = new RpcClient<EngineMethods>(createWorker, options)
const builder = new RpcClient<EngineMethods>(createWorker, options)

/** Solid 스토어의 Proxy는 구조화 복제가 안 되므로 원본 객체를 보냅니다. */
const plain = (project: FontProject): FontProject => unwrap(project)

export function renderGlyphs(
  project: FontProject,
  revision: number,
  items: RenderItem[],
): Promise<RenderedGlyph[]> {
  return live.call('render', { project: plain(project), revision, items })
}

export function buildFontFile(
  project: FontProject,
  request: BuildRequest,
  options: { onProgress?: (progress: BuildProgress) => void; signal?: AbortSignal } = {},
): Promise<BuildResult> {
  return builder.call('build', { project: plain(project), request }, options)
}

/** 미리보기용 작은 글꼴(입력한 글자만)은 live 워커에서 빠르게 만듭니다. */
export function buildPreviewFont(
  project: FontProject,
  chars: string,
  signal?: AbortSignal,
): Promise<BuildResult> {
  return live.call(
    'build',
    { project: plain(project), request: { chars, woff: false } },
    { signal },
  )
}

/**
 * 만든 파일들을 ZIP 하나로 묶습니다(글꼴을 만든 작업 스레드에서, 화면을 막지 않게).
 * 넘긴 버퍼는 작업 스레드로 옮겨(복사하지 않음) 이 쪽에서는 비므로, 계속 쓸 파일은 복사본을 넘기세요.
 */
export function zipFiles(
  entries: { name: string; data: ArrayBuffer }[],
  signal?: AbortSignal,
): Promise<ArrayBuffer> {
  return builder.call('zip', { entries }, { signal, transfer: entries.map((entry) => entry.data) })
}
