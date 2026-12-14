/**
 * 미리보기의 글 견본을 그림(PNG)으로 만드는 도구입니다.
 * 만든 글꼴은 브라우저(document.fonts)에만 등록되어 있어, 캔버스에 그 글꼴로 글을 그려 그림 파일로 내보냅니다.
 * 서버로 보내는 것은 없고, 모두 이 브라우저 안에서 끝납니다.
 */

/** 글자 폭을 재는 함수. 캔버스의 measureText를 감싸 넘겨, 줄바꿈 계산을 캔버스 없이 시험할 수 있게 합니다 */
export type Measure = (text: string) => number

/**
 * 글을 폭에 맞춰 줄로 나눕니다. 화면 견본과 같은 규칙입니다:
 * 줄바꿈 글자는 그대로 지키고, 낱말 사이(빈칸)에서 끊으며(word-break: keep-all), 한 낱말이 폭보다 길 때만 글자 사이에서 끊습니다.
 */
export function wrapLines(text: string, maxWidth: number, measure: Measure): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (const word of paragraph.split(' ')) {
      const candidate = line ? `${line} ${word}` : word
      if (measure(candidate) <= maxWidth) {
        line = candidate
        continue
      }
      // 넘치면 지금까지의 줄을 내보내고 이 낱말로 새 줄을 시작합니다
      if (line) lines.push(line)
      line = ''
      // 낱말 하나가 폭보다 길면 들어가는 만큼씩 글자 단위로 끊습니다(for…of는 이모지 같은 짝 글자를 쪼개지 않음)
      for (const char of word) {
        if (line && measure(line + char) > maxWidth) {
          lines.push(line)
          line = char
        } else {
          line += char
        }
      }
    }
    // 빈 문단(연속 줄바꿈)도 빈 줄로 남깁니다
    lines.push(line)
  }
  return lines
}

export type SpecimenImageOptions = {
  text: string
  /** 미리보기 글꼴 이름(FontFace로 등록된 것) */
  family: string
  /** 글자 크기(px) */
  size: number
  /** 줄 간격 배수(1.5 = 150%) */
  lineHeight: number
}

/** 그림 폭(px)과 안쪽 여백. 화면 견본 상자와 비슷한 비율로 둡니다 */
const WIDTH = 1200
const PADDING = 64
/** 배경·글자색은 디자인 토큰(--c-space, --c-glow)과 같은 값입니다. 캔버스는 CSS 변수를 읽지 못해 값으로 적습니다 */
const BACKGROUND = '#0b0b10'
const INK = '#ffe9d4'

/** 글 견본을 PNG로 그려 돌려줍니다. 캔버스를 쓸 수 없으면 오류를 던집니다 */
export async function renderSpecimenImage(options: SpecimenImageOptions): Promise<Blob> {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) throw new Error('캔버스를 쓸 수 없습니다')
  // 만든 글꼴에 없는 글자(한자, 이모지)는 화면과 같이 운영체제 글꼴로 그려지게 뒤에 sans-serif를 둡니다
  const font = `${options.size}px "${options.family}", sans-serif`
  context.font = font
  const lines = wrapLines(
    options.text,
    WIDTH - PADDING * 2,
    (text) => context.measureText(text).width,
  )
  const lineGap = options.size * options.lineHeight
  canvas.width = WIDTH
  canvas.height = Math.ceil(PADDING * 2 + lineGap * lines.length)
  // 캔버스 크기를 바꾸면 그리기 설정이 초기화되므로 글꼴을 다시 정합니다
  context.fillStyle = BACKGROUND
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.font = font
  context.fillStyle = INK
  context.textBaseline = 'middle'
  lines.forEach((line, index) => {
    // 줄 상자의 가운데에 글자를 놓아 CSS line-height와 같은 위아래 여백이 되게 합니다
    context.fillText(line, PADDING, PADDING + lineGap * (index + 0.5))
  })
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('그림을 만들지 못했습니다'))),
      'image/png',
    )
  })
}
