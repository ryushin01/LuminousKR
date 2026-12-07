/**
 * 글리프(글자) 윤곽을 워커에게 만들어 오게 하고, 그 결과를 화면이 쓰는 반응형 값으로 돌려주는 도우미입니다.
 */
// Accessor<T>: 값을 읽는 함수 `() => T`의 타입. Solid에서 반응형 값은 이렇게 함수로 읽습니다
import { type Accessor, createEffect, createSignal, on, onCleanup } from 'solid-js'
// unwrap: Solid 저장소(Store)가 감싼 프록시를 벗겨 순수한 객체를 돌려줍니다. 워커로 보낼 때 필요합니다
import { unwrap } from 'solid-js/store'
import { renderGlyphs } from '../api/engine-client.ts'
import type { RenderItem, RenderedGlyph } from '../api/engine-protocol.ts'
import { fontProject, projectRevision } from './store.ts'
import type { FontProject, StrokeStyle } from './types.ts'

// 무엇을 기준으로 그릴지: 프로젝트와, 변경 횟수를 나타내는 revision
export type RenderSource = {
  project: FontProject
  /** 워커 캐시 열쇠. 같은 값이면 같은 프로젝트로 봅니다. */
  revision: number
}

/** 현재 편집 중인 프로젝트 */
// 지금 편집 중인 프로젝트를 기준으로 삼습니다
export const currentSource = (): RenderSource => ({
  project: fontProject,
  revision: projectRevision(),
})

// 글자로 간단한 정수를 만듭니다(31을 곱해 가며 섞는 해시). 같은 글자는 늘 같은 값, | 0은 32비트 정수로 맞춤
function hashText(text: string): number {
  let hash = 0
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) | 0
  return hash
}

/** 프로젝트는 그대로 두고 획 스타일만 바꿔 본 결과 (맛보기용, 저장되지 않음) */
// 저장하지 않고 스타일만 바꿔 본 결과를 위한 기준을 만듭니다(내보내기 미리보기 등)
export function sourceWithStyle(patch: Accessor<Partial<StrokeStyle>>): Accessor<RenderSource> {
  return () => {
    const base = unwrap(fontProject)
    const style = { ...base.style, ...patch() }
    // 음수 번호를 써서, 실제 프로젝트의 번호(양수)와 워커 캐시에서 절대 겹치지 않게 합니다
    const revision = -Math.abs(projectRevision() * 7919 + hashText(JSON.stringify(style))) - 1
    return { project: { ...base, style }, revision }
  }
}

/**
 * 글리프 윤곽을 워커에 요청해 받아 옵니다.
 * 요청이 처리되는 동안 바뀐 것은 모아 두었다가 끝나면 마지막 상태로 한 번만 다시 요청합니다
 * (슬라이더를 끄는 동안 요청이 쌓이지 않게).
 */
export function createRenderedGlyphs(
  items: Accessor<RenderItem[]>,
  source: Accessor<RenderSource> = currentSource,
): Accessor<RenderedGlyph[] | undefined> {
  const [glyphs, setGlyphs] = createSignal<RenderedGlyph[]>()
  // 요청이 처리 중인지. 처리 중에 또 바뀌면 queued만 켜 두었다가 끝난 뒤 한 번만 다시 요청합니다
  let inFlight = false
  let queued = false
  // 부품이 사라진 뒤 도착한 결과는 버립니다
  let disposed = false

  const run = () => {
    if (disposed) return
    if (inFlight) {
      queued = true
      return
    }
    inFlight = true
    const { project, revision } = source()
    const list = items()
    renderGlyphs(project, revision, list)
      .then((result) => {
        if (!disposed) setGlyphs(result)
        // 워커가 다시 시작되며 실패한 요청은 다음 변경 때 다시 그립니다.
      })
      .catch(() => {})
      .finally(() => {
        inFlight = false
        if (queued) {
          queued = false
          run()
        }
      })
  }

  // 글자 목록이나 프로젝트 변경 번호가 바뀔 때만 다시 요청합니다
  createEffect(on([items, () => source().revision], run))
  onCleanup(() => {
    disposed = true
  })
  return glyphs
}
