/**
 * 입력한 글로 "진짜 글꼴 파일"을 만들어 브라우저에 등록해 미리보기를 보여 주는 도우미입니다.
 * 브라우저가 줄바꿈·글자 사이를 직접 계산하므로 실제로 설치했을 때와 같은 모습이 나옵니다.
 */
import { type Accessor, createEffect, createSignal, on, onCleanup } from 'solid-js'
import { isCompatJamoCode, isSyllableCode } from '@/shared/lib/hangul'
import { buildPreviewFont } from '../api/engine-client.ts'
import { isLatinCode } from './latin.ts'
import { type RenderSource, currentSource } from './rendered.ts'

// 만드는 중 / 준비됨 / 오류
export type PreviewFontState = 'building' | 'ready' | 'error'

// 글꼴 이름이 겹치지 않게 하는 일련번호(같은 이름이면 브라우저가 옛 글꼴을 재사용할 수 있어서)
let familySeq = 0

/** 글에 쓰인 한글 음절·자모와 영문·숫자·문장부호만 중복 없이 뽑습니다(빈칸은 원래 들어 있음). */
// 글에서 조합할 수 있는 글자(한글 음절·호환 자모·영문 기호)만 중복 없이 뽑습니다. Set이 중복을 막습니다
export function composableChars(text: string): string {
  const seen = new Set<string>()
  for (const char of text) {
    // 글자의 유니코드 번호. 값이 없을 수 있어(undefined) ?? 0으로 기본값을 줍니다
    const code = char.codePointAt(0) ?? 0
    if (isSyllableCode(code) || isCompatJamoCode(code) || isLatinCode(code)) seen.add(char)
  }
  return [...seen].join('')
}

/**
 * 입력한 글에 쓰인 글자만 담은 진짜 글꼴 파일(OTF)을 워커에서 만들어
 * FontFace로 등록합니다. 브라우저가 이 파일로 줄바꿈·글자 사이를 직접 처리합니다.
 */
// 반환: 글꼴 이름, 상태, 글리프 수, 파일 크기(모두 반응형)
export function createPreviewFont(
  text: Accessor<string>,
  source: Accessor<RenderSource> = currentSource,
) {
  const [family, setFamily] = createSignal<string>()
  const [state, setState] = createSignal<PreviewFontState>('building')
  const [glyphCount, setGlyphCount] = createSignal(0)
  const [bytes, setBytes] = createSignal(0)
  // 지금 등록된 FontFace. 새로 만들면 이전 것을 지웁니다
  let current: FontFace | undefined
  // 요청 번호. 늦게 끝난 옛 요청의 결과를 버릴 때 비교하는 토큰입니다
  let latest = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  // 0.22초 동안 입력이 멈추면 만듭니다(디바운스). 글을 칠 때마다 만들지 않으려는 것
  const rebuild = () => {
    clearTimeout(timer)
    timer = setTimeout(async () => {
      const token = ++latest
      setState('building')
      try {
        const { project } = source()
        // 워커에서 글꼴 파일(OTF)을 만들어 옵니다
        const result = await buildPreviewFont(project, composableChars(text()))
        // 기다리는 사이 더 새 요청이 생겼으면 이 결과는 버립니다
        if (token !== latest) return
        familySeq += 1
        const name = `Luminous Preview ${familySeq}`
        // 바이트로 글꼴을 만들어 load한 뒤 document.fonts에 등록합니다
        const face = new FontFace(name, result.otf)
        await face.load()
        if (token !== latest) return
        document.fonts.add(face)
        // 새 글꼴이 준비된 뒤에야 이전 것을 지워, 그 사이 글자가 깜빡이지 않게 합니다
        if (current) document.fonts.delete(current)
        current = face
        setFamily(name)
        setGlyphCount(result.glyphCount)
        setBytes(result.otf.byteLength)
        setState('ready')
      } catch {
        if (token === latest) setState('error')
      }
    }, 220)
  }

  // 글이나 프로젝트가 바뀔 때 다시 만듭니다
  createEffect(on([text, () => source().revision], rebuild))
  // 화면이 사라지면 대기 중인 타이머를 끄고, 이후 도착할 결과는 토큰으로 무시하며, 등록한 글꼴을 지웁니다
  onCleanup(() => {
    clearTimeout(timer)
    latest += 1
    if (current) document.fonts.delete(current)
  })

  return { family, state, glyphCount, bytes }
}
