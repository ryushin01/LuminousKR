// A4 용지 크기(pt). as const는 값을 바꿀 수 없는 정확한 숫자로 고정합니다
export const A4 = { width: 595.28, height: 841.89 } as const

// 숫자를 소수 둘째 자리까지 글자로. -0은 PDF에서 문제가 될 수 있어 '0'으로 바꿉니다
const num = (n: number) => {
  const v = Math.round(n * 100) / 100
  return Object.is(v, -0) ? '0' : String(v)
}

/** PDF 문자열 리터럴(괄호 문자열) 이스케이프. ASCII만 받습니다. */
// PDF 괄호 문자열: 역슬래시와 괄호는 앞에 \를 붙이고, ASCII 밖 글자는 ?로 바꿉니다
function pdfString(text: string): string {
  return `(${text.replace(/[\\()]/g, (c) => `\\${c}`).replace(/[^\x20-\x7e]/g, '?')})`
}

/** 한글 등은 UTF-16BE 16진 문자열(<FEFF…>)로 */
// 글자를 UTF-16 큰 끝 16진수로(앞에 FEFF 표식). 한글 제목 같은 것을 담는 방법입니다
function pdfTextString(text: string): string {
  let hex = 'FEFF'
  for (let i = 0; i < text.length; i++)
    hex += text.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase()
  return `<${hex}>`
}

export type Gray = number

// 한 쪽의 그리기 명령(ops)을 모읍니다. 메서드가 this를 돌려줘 .fill().fillRect()처럼 이어 쓸 수 있습니다
export class PdfPage {
  readonly width: number
  readonly height: number
  // PDF 그리기 연산자 문자열 목록. 쪽을 끝낼 때 줄바꿈으로 이어 붙입니다
  private readonly ops: string[] = []

  constructor(width: number, height: number) {
    this.width = width
    this.height = height
  }

  // PDF는 왼쪽 아래가 원점이라, 화면식(왼쪽 위 원점) y를 뒤집어 줍니다
  private y(value: number): number {
    return this.height - value
  }

  /** 0(검정)~1(흰색) */
  // g: 채움 색(회색), G: 선 색, w: 선 굵기, d: 점선 모양
  fill(gray: Gray): this {
    this.ops.push(`${num(gray)} g`)
    return this
  }

  stroke(gray: Gray, width = 1, dash: number[] = []): this {
    this.ops.push(`${num(gray)} G`, `${num(width)} w`, `[${dash.map(num).join(' ')}] 0 d`)
    return this
  }

  // re: 사각형 경로, f: 채우기, S: 선 긋기
  fillRect(x: number, y: number, w: number, h: number): this {
    this.ops.push(`${num(x)} ${num(this.y(y + h))} ${num(w)} ${num(h)} re f`)
    return this
  }

  strokeRect(x: number, y: number, w: number, h: number): this {
    this.ops.push(`${num(x)} ${num(this.y(y + h))} ${num(w)} ${num(h)} re S`)
    return this
  }

  line(x1: number, y1: number, x2: number, y2: number): this {
    this.ops.push(`${num(x1)} ${num(this.y(y1))} m ${num(x2)} ${num(this.y(y2))} l S`)
    return this
  }

  /**
   * SVG 경로(절대 좌표 M·L·C·Z, y 아래로)를 채워 그립니다.
   * @param d 예: 조합기 글리프 경로 (1em = 1000)
   * @param x 경로 원점을 놓을 위치
   * @param scale 경로 단위 1 = scale pt
   */
  // SVG 경로 글자를 PDF 경로 명령으로 옮깁니다: M→m(이동), L→l(직선), C→c(곡선), Z→h(닫기)
  svgPath(d: string, x: number, y: number, scale: number): this {
    // 명령 글자와 숫자(음수·소수·지수 표기 포함)를 잘라 냅니다
    const tokens = d.match(/[MLCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []
    const out: string[] = []
    let i = 0
    // 다음 토큰을 숫자로 꺼냅니다(i가 하나씩 앞으로 감)
    const take = () => Number(tokens[i++])
    // 점 하나(x, y 두 숫자)를 읽어 배율을 곱하고 y를 뒤집어 PDF 좌표로
    const pt = () => {
      const px = x + take() * scale
      const py = this.y(y + take() * scale)
      return `${num(px)} ${num(py)}`
    }
    while (i < tokens.length) {
      const command = tokens[i++]!.toUpperCase()
      if (command === 'M') out.push(`${pt()} m`)
      else if (command === 'L') out.push(`${pt()} l`)
      else if (command === 'C') out.push(`${pt()} ${pt()} ${pt()} c`)
      else if (command === 'Z') out.push('h')
    }
    if (out.length > 0) this.ops.push(...out, 'f')
    return this
  }

  /** Helvetica 영문·숫자 (기준선 y) */
  // BT~ET: 글자 블록. /F1은 Helvetica, Td는 위치, Tj는 글자 쓰기
  text(value: string, x: number, y: number, size: number): this {
    this.ops.push(`BT /F1 ${num(size)} Tf ${num(x)} ${num(this.y(y))} Td ${pdfString(value)} Tj ET`)
    return this
  }

  content(): string {
    return this.ops.join('\n')
  }
}

// 여러 쪽을 모아 PDF 파일 바이트를 만듭니다
export class PdfDocument {
  private readonly pages: PdfPage[] = []

  addPage(width: number = A4.width, height: number = A4.height): PdfPage {
    const page = new PdfPage(width, height)
    this.pages.push(page)
    return page
  }

  // PDF 파일 구조: 머리 → 번호 붙은 개체들 → 교차 참조 표(xref: 개체별 위치 목록) → 꼬리(trailer)
  toBytes(info: { title?: string } = {}): Uint8Array<ArrayBuffer> {
    const encoder = new TextEncoder()
    // PDF 개체 목록. 1번 카탈로그, 2번 쪽 목록, 3번 글꼴, 4번 정보, 5번부터 쪽(쪽마다 쪽 개체 + 내용 개체 2개)
    const objects: string[] = []
    const fontId = 3
    const infoId = 4
    const firstPageId = 5
    const pageIds = this.pages.map((_, i) => firstPageId + i * 2)

    objects[1] = '<< /Type /Catalog /Pages 2 0 R >>'
    objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${this.pages.length} >>`
    objects[fontId] =
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
    objects[infoId] =
      `<< /Producer (LuminousKR)${info.title ? ` /Title ${pdfTextString(info.title)}` : ''} >>`
    this.pages.forEach((page, i) => {
      const pageId = pageIds[i]!
      const content = page.content()
      objects[pageId] =
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(page.width)} ${num(page.height)}] ` +
        `/Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${pageId + 1} 0 R >>`
      // /Length는 글자 수가 아니라 바이트 수여야 해서 UTF-8로 인코딩해 잽니다
      objects[pageId + 1] =
        `<< /Length ${encoder.encode(content).length} >>\nstream\n${content}\nendstream`
    })

    let body = '%PDF-1.7\n%âãÏÓ\n'
    // 앞의 주석 줄은 이진 파일임을 알리는 관례 (라틴-1 바이트로 씀)
    const parts: Uint8Array[] = []
    // 머리는 글자 코드를 그대로 한 바이트로 씁니다(UTF-8로 쓰면 이진 표식이 두 바이트로 깨짐)
    const header = new Uint8Array([...body].map((c) => c.charCodeAt(0)))
    parts.push(header)
    let offset = header.length
    const offsets: number[] = []
    // 개체마다 시작 위치(offset)를 기록해 두었다가 xref 표에 씁니다
    for (let id = 1; id < objects.length; id++) {
      const chunk = encoder.encode(`${id} 0 obj\n${objects[id]}\nendobj\n`)
      offsets[id] = offset
      parts.push(chunk)
      offset += chunk.length
    }
    // xref 표가 시작하는 위치. startxref 뒤에 적어 읽는 쪽이 표를 찾게 합니다
    const xrefStart = offset
    // 표 한 줄은 정확히 20바이트(10자리 위치 + 5자리 세대 + n/f 표시)여야 합니다
    body = `xref\n0 ${objects.length}\n0000000000 65535 f \n`
    for (let id = 1; id < objects.length; id++)
      body += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`
    body += `trailer\n<< /Size ${objects.length} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
    parts.push(encoder.encode(body))

    const total = parts.reduce((sum, p) => sum + p.length, 0)
    const bytes = new Uint8Array(total)
    let at = 0
    for (const part of parts) {
      bytes.set(part, at)
      at += part.length
    }
    return bytes
  }
}
