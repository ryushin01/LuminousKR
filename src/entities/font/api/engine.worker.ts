/**
 * 글꼴 조합 워커: 미리보기 윤곽과 글꼴 파일을 메인 스레드 밖에서 만듭니다.
 */
import { contoursToSvgPath } from '@/shared/lib/geometry'
import { createZip } from '@/shared/lib/zip'
import { serveRpcInWorker } from '@/shared/lib/worker-rpc'
import { buildFont } from '../lib/build-font.ts'
import { ComponentCache, Composer } from '../lib/composer.ts'
import { ASCENDER } from '../lib/outline.ts'
import type { FontProject } from '../model/types.ts'
import type { EngineMethods, RenderedGlyph } from './engine-protocol.ts'

/**
 * 판(revision)이 바뀌어도 이어 쓰는 윤곽 캐시. 점 하나를 옮기면 그 자모가 들어간 조각·음절만 다시 만들고,
 * 나머지(자모 판의 다른 자모, 588자 표의 다른 음절)는 그대로 씁니다.
 */
// 판이 바뀌어도 이어 쓰는 윤곽 캐시(워커가 살아 있는 동안 유지)
const shared = new ComponentCache({ syllables: true })
// 가장 최근 판의 조합기 하나. 같은 판이면 그대로 재사용합니다
let current: { revision: number; composer: Composer } | null = null

/** 같은 판(revision)의 프로젝트면 조합기를 다시 쓰고, 판이 바뀌면 이어 쓰는 캐시로 새 조합기를 만듭니다. */
// 판 번호가 같으면 같은 조합기, 다르면 새로 만들되 캐시는 이어 받습니다
function composerFor(project: FontProject, revision: number): Composer {
  if (!current || current.revision !== revision) {
    current = { revision, composer: new Composer(project, shared) }
  }
  return current.composer
}

// 메인 스레드가 부를 수 있는 처리기 목록(render·build·zip). 이름이 engine-protocol.ts의 EngineMethods와 짝입니다
serveRpcInWorker({
  // 글자·자모 목록을 받아 SVG 경로 글자로 돌려줍니다(화면에 그리기용)
  render(payload: EngineMethods['render']['payload']): RenderedGlyph[] {
    const composer = composerFor(payload.project, payload.revision)
    return payload.items.map((item) => {
      if (item.type === 'char') {
        const code = item.char.codePointAt(0) ?? 0
        return {
          d: contoursToSvgPath(composer.glyphContours(code), ASCENDER),
          // 영문은 글자마다 너비가 다릅니다.
          advance: composer.glyphAdvance(code),
        }
      }
      const contours = composer.jamoContours(item.key, item.layout)
      return { d: contoursToSvgPath(contours, ASCENDER), advance: payload.project.metrics.advance }
    })
  },

  // 글꼴 파일을 만듭니다. 파일 버퍼는 transfer로 복사 없이 넘깁니다
  async build(payload: EngineMethods['build']['payload'], context) {
    // 입력한 글자만 담는 미리보기 글꼴은 편집할 때마다 다시 만들므로 이어 쓰는 캐시를 쓰고,
    // 11,172자 전체는 한 번만 만들므로 캐시에 담아 두지 않습니다.
    // 글자 일부만 만드는 미리보기는 캐시를 쓰고, 전체 글꼴은 한 번만 만들어 캐시에 담지 않습니다
    const cache = payload.request.chars !== undefined ? shared : undefined
    const result = await buildFont(
      payload.project,
      payload.request,
      (progress) => context.progress(progress),
      cache,
    )
    context.transfer(result.otf)
    if (result.woff) context.transfer(result.woff)
    if (result.woff2) context.transfer(result.woff2)
    return result
  },

  // 여러 파일을 ZIP 하나로 묶습니다(굵기 여러 벌 내보내기)
  async zip(payload: EngineMethods['zip']['payload'], context) {
    const zip = await createZip(
      payload.entries.map((entry) => ({ name: entry.name, data: new Uint8Array(entry.data) })),
    )
    context.transfer(zip.buffer)
    return zip.buffer
  },
})
