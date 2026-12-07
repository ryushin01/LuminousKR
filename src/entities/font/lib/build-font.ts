/**
 * 프로젝트로 실제 글꼴 파일(OTF·WOFF·WOFF2)을 만드는 곳입니다. 무거운 일이라 Web Worker 안에서 부릅니다.
 */
import {
  brotliCompress,
  buildOtf,
  sfntToWoff,
  sfntToWoff2,
  type FontNames,
  type GlyphSpec,
} from '@/shared/lib/font-file'
import { type Contour, type Cubic, cubicPoint } from '@/shared/lib/geometry'
import {
  COMPAT_JAMO_FIRST,
  COMPAT_JAMO_LAST,
  SYLLABLE_BASE,
  SYLLABLE_LAST,
} from '@/shared/lib/hangul'
import { LATIN_FIRST, LATIN_LAST, isLatinCode } from '../model/latin.ts'
import type { FontProject } from '../model/types.ts'
import { type ComponentCache, Composer, isComposable } from './composer.ts'
import { ASCENDER, DESCENDER, UNITS_PER_EM } from './outline.ts'

// 만드는 단계: 글자 윤곽 만들기 → 파일로 쓰기 → 압축
export type BuildPhase = 'compose' | 'encode' | 'compress'
export type BuildProgress = { phase: BuildPhase; done: number; total: number }

// 무엇을 만들지: chars를 주면 그 글자만(미리보기), 안 주면 전체 글꼴
export type BuildRequest = {
  /** 이 글자만 넣은 작은 글꼴(미리보기용). 없으면 전체(영문 94자 + 호환 자모 51자 + 음절 11,172자) */
  chars?: string
  /** 영문·숫자·문장부호(94자)도 넣을지. 기본은 넣음. 다른 영문 글꼴과 짝지어 쓸 때 끕니다. */
  latin?: boolean
  woff: boolean
  /** WOFF2(brotli)도 만들지 */
  woff2?: boolean
  /** 굵기 여러 벌을 한 가족으로 만들 때 이 벌의 굵기 등급(100~900). 이름·스타일 연결을 가족 규칙으로 */
  member?: { weightClass: number }
}

export type BuildResult = {
  otf: ArrayBuffer
  woff?: ArrayBuffer
  woff2?: ArrayBuffer
  glyphCount: number
  syllableCount: number
  durationMs: number
}

// 글리프 이름은 유니코드 번호로 정합니다. 예: 가 → uniAC00
export function glyphName(code: number): string {
  return `uni${code.toString(16).toUpperCase().padStart(4, '0')}`
}

// 획 굵기(세로획, 1em=1000)와 굵기 등급(100~900)의 대응표. 사이 값은 weightClassOf가 직선으로 이어 계산합니다
const WEIGHT_STOPS: readonly [weight: number, weightClass: number][] = [
  [30, 100], [45, 200], [60, 300], [76, 400], [92, 500], [110, 600], [130, 700], [155, 800], [185, 900],
] // prettier-ignore

/** 굵기 등급의 영문 이름 (OpenType 관례) */
export const WEIGHT_NAMES: Readonly<Record<number, string>> = {
  100: 'Thin',
  200: 'ExtraLight',
  300: 'Light',
  400: 'Regular',
  500: 'Medium',
  600: 'SemiBold',
  700: 'Bold',
  800: 'ExtraBold',
  900: 'Black',
}

export const WEIGHT_CLASSES: readonly number[] = WEIGHT_STOPS.map(([, weightClass]) => weightClass)

/** 굵기 등급에 맞는 획 굵기 (가족의 다른 벌을 만들 때) */
// find로 등급이 같은 줄의 굵기를 찾고, 없으면 기본 76
export function strokeWeightFor(weightClass: number): number {
  return WEIGHT_STOPS.find(([, c]) => c === weightClass)?.[0] ?? 76
}

/** 획 굵기를 OS/2 usWeightClass(100~900)로 */
// 굵기를 등급으로: 표의 두 점 사이를 선형 보간한 뒤 100 단위로 반올림합니다
export function weightClassOf(weight: number): number {
  const stops = WEIGHT_STOPS
  if (weight <= stops[0]![0]) return 100
  for (let i = 1; i < stops.length; i++) {
    const [w1, c1] = stops[i]!
    if (weight <= w1) {
      const [w0, c0] = stops[i - 1]!
      const value = c0 + ((weight - w0) / (w1 - w0)) * (c1 - c0)
      return Math.round(value / 100) * 100
    }
  }
  return 900
}

// 글꼴 이름은 운영체제가 받아들이는 문자(영문·숫자·공백·붙임표)만 남깁니다
export function sanitizeLatinName(name: string, fallback: string): string {
  const cleaned = name
    .replace(/[^A-Za-z0-9 -]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return cleaned.length > 0 ? cleaned.slice(0, 48) : fallback
}

export function postScriptName(family: string, style: string): string {
  return `${family}-${style}`.replace(/[^A-Za-z0-9-]/g, '').slice(0, 63)
}

// .notdef: 글꼴에 없는 글자 대신 보이는 네모 상자. 바깥 사각형은 반시계, 안쪽 구멍은 시계 방향으로 그려 속이 빈 테두리가 됩니다
function notdef(advance: number): GlyphSpec {
  const x0 = 100
  const x1 = advance - 100
  const y0 = 0
  const y1 = 700
  const t = 50
  const rect = (a: number, b: number, c: number, d: number, clockwise: boolean): Contour => {
    const pts = clockwise
      ? [
          { x: a, y: d },
          { x: c, y: d },
          { x: c, y: b },
          { x: a, y: b },
        ]
      : [
          { x: a, y: b },
          { x: c, y: b },
          { x: c, y: d },
          { x: a, y: d },
        ]
    return {
      start: pts[0]!,
      segments: [...pts.slice(1), pts[0]!].map((p) => ({ type: 'L' as const, ...p })),
    }
  }
  return {
    name: '.notdef',
    advance,
    contours: [rect(x0, y0, x1, y1, false), rect(x0 + t, y0 + t, x1 - t, y1 - t, true)],
  }
}

/** 그 글자 글리프 윤곽의 위 끝 (곡선은 곡선 위의 점으로 잼, 글리프가 없으면 undefined) */
// 글리프 윤곽의 가장 높은 y. 곡선은 중간 점들도 재어야 정확합니다
function topOf(glyphs: readonly GlyphSpec[], code: number): number | undefined {
  const glyph = glyphs.find((g) => g.unicode === code)
  if (!glyph || glyph.contours.length === 0) return undefined
  let top = -Infinity
  for (const contour of glyph.contours) {
    let from = contour.start
    top = Math.max(top, from.y)
    for (const s of contour.segments) {
      if (s.type === 'C') {
        const cubic: Cubic = [from, { x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }, { x: s.x, y: s.y }]
        for (let i = 1; i < 16; i++) top = Math.max(top, cubicPoint(cubic, i / 16).y)
      }
      top = Math.max(top, s.y)
      from = { x: s.x, y: s.y }
    }
  }
  return Math.round(top)
}

// 글꼴에 넣을 글자 번호 목록: 영문 94자 + 호환 자모 + 한글 음절 11,172자(번호 순)
export function glyphCodes(chars?: string, latin = true): number[] {
  const wanted = (code: number) => isComposable(code) && (latin || !isLatinCode(code))
  if (chars !== undefined) {
    const set = new Set<number>()
    for (const char of chars) {
      const code = char.codePointAt(0)
      if (code !== undefined && wanted(code)) set.add(code)
    }
    return [...set].sort((a, b) => a - b)
  }
  const codes: number[] = []
  if (latin) for (let c = LATIN_FIRST; c <= LATIN_LAST; c++) codes.push(c)
  for (let c = COMPAT_JAMO_FIRST; c <= COMPAT_JAMO_LAST; c++) codes.push(c)
  for (let c = SYLLABLE_BASE; c <= SYLLABLE_LAST; c++) codes.push(c)
  return codes
}

// 프로젝트의 메타 정보를 글꼴 이름 정보로. 비어 있으면 undefined로 두어 글꼴 파일에 빈 값이 적히지 않게 합니다
export function fontNamesOf(project: FontProject): FontNames {
  const familyName = sanitizeLatinName(project.meta.familyName, 'Luminous Custom')
  const styleName = sanitizeLatinName(project.meta.styleName, 'Regular')
  return {
    familyName,
    familyNameKo: project.meta.familyNameKo.trim() || undefined,
    styleName,
    postScriptName: postScriptName(familyName, styleName),
    version: /^\d+\.\d{1,3}$/.test(project.meta.version) ? project.meta.version : '1.000',
    designer: project.meta.designer.trim() || undefined,
    description: project.meta.description.trim() || undefined,
    license: project.meta.license.trim() || undefined,
  }
}

/**
 * 굵기 여러 벌을 한 가족으로 묶을 때 그 벌의 이름.
 * Regular·Bold는 같은 가족 이름(이름 ID 1)에 스타일 이름만 다르고(스타일 연결), 그 밖의 굵기는
 * '가족 이름 굵기'를 이름 ID 1로, 원래 가족 이름과 굵기를 typographic family·subfamily(ID 16·17)로 둡니다.
 * 기울기가 있으면(이탤릭 비트·각도를 쓰는 벌) 이름에도 Italic을 넣어 똑바른 벌과 구별합니다
 * (Italic·Bold Italic·Light Italic, PostScript 이름 -Italic·-BoldItalic·-LightItalic).
 */
// 굵기 여러 벌을 한 가족으로 묶는 이름 규칙(OpenType 이름 ID 1·2·16·17). Regular·Bold만 같은 가족 이름을 공유하고 나머지는 이름에 굵기를 붙입니다
export function familyMemberNames(project: FontProject, weightClass: number): FontNames {
  const base = fontNamesOf(project)
  const weightName = WEIGHT_NAMES[weightClass] ?? 'Regular'
  // Regular(400)·Bold(700)는 스타일 연결 대상
  const linked = weightClass === 400 || weightClass === 700
  const italic = project.style.slant !== 0
  /** 가족 안에서 이 벌을 부르는 이름 (typographic subfamily) */
  const subfamily = italic ? (weightClass === 400 ? 'Italic' : `${weightName} Italic`) : weightName
  /** 이름 ID 1 가족 안의 스타일 이름 (스타일 연결: Regular·Italic·Bold·Bold Italic) */
  const styleName = linked ? subfamily : italic ? 'Italic' : 'Regular'
  const ko = base.familyNameKo
  return {
    ...base,
    familyName: linked ? base.familyName : `${base.familyName} ${weightName}`,
    familyNameKo: ko && !linked ? `${ko} ${weightName}` : ko,
    styleName,
    fullName: `${base.familyName} ${subfamily}`,
    fullNameKo: ko ? `${ko} ${subfamily}` : undefined,
    postScriptName: postScriptName(base.familyName, subfamily),
    typographicFamily: base.familyName,
    typographicFamilyKo: ko,
    typographicSubfamily: subfamily,
  }
}

/**
 * 프로젝트로 글꼴 파일을 만듭니다. (Web Worker 안에서 부르는 것을 전제로 합니다)
 * @param cache 미리보기용 작은 글꼴을 편집하면서 거듭 만들 때 이어 쓸 윤곽 캐시
 */
// 전체 과정: ① 글리프 목록 만들기 ② OTF 쓰기 ③ 필요하면 WOFF·WOFF2로 감싸기. 단계마다 진행 상황을 알립니다
export async function buildFont(
  project: FontProject,
  request: BuildRequest,
  onProgress?: (progress: BuildProgress) => void,
  cache?: ComponentCache,
  /** WOFF2용 brotli 압축기 (시험에서 바꿔 끼움) */
  brotli: (data: Uint8Array) => Promise<Uint8Array> = brotliCompress,
): Promise<BuildResult> {
  const started = performance.now()
  const composer = new Composer(project, cache)
  const { advance } = project.metrics
  const codes = glyphCodes(request.chars, request.latin ?? true)
  const total = codes.length
  const glyphs: GlyphSpec[] = [
    notdef(advance),
    // 빈칸과 줄바꿈 없는 빈칸(U+00A0)이 같은 글리프를 씁니다
    { name: 'space', unicodes: [32, 0xa0], advance: Math.round(advance * 0.28), contours: [] },
  ]
  let syllableCount = 0
  // 글자마다 윤곽을 만들고, 256자마다 진행 상황을 알립니다(너무 자주 알리면 느려짐)
  codes.forEach((code, i) => {
    if (code >= SYLLABLE_BASE) syllableCount += 1
    const contours = composer.glyphContours(code)
    // 사용자가 다 지운 영문 글자는 글꼴에 넣지 않습니다. 빈 글리프를 넣으면 다른 글꼴로 대신 보이지 않고 비어 보이기 때문입니다
    if (contours.length > 0 || !isLatinCode(code)) {
      glyphs.push({
        name: glyphName(code),
        unicode: code,
        advance: composer.glyphAdvance(code),
        contours,
      })
    }
    if ((i + 1) % 256 === 0) onProgress?.({ phase: 'compose', done: i + 1, total })
  })
  onProgress?.({ phase: 'encode', done: total, total })

  const member = request.member
  const names = member ? familyMemberNames(project, member.weightClass) : fontNamesOf(project)
  // italicAngle은 부호가 반대: 오른쪽 기울기를 음수로 적는 OpenType 규칙
  const otf = buildOtf(glyphs, names, {
    unitsPerEm: UNITS_PER_EM,
    ascender: ASCENDER,
    descender: DESCENDER,
    weightClass: member?.weightClass ?? weightClassOf(project.style.weight),
    italicAngle: -project.style.slant,
    // OS/2 x높이·대문자 높이: 넣은 x·H 윤곽의 위 끝 (없으면 buildOtf의 기본값)
    xHeight: topOf(glyphs, 0x78),
    capHeight: topOf(glyphs, 0x48),
  })

  let woff: ArrayBuffer | undefined
  let woff2: ArrayBuffer | undefined
  if (request.woff || request.woff2) onProgress?.({ phase: 'compress', done: total, total })
  if (request.woff) woff = await sfntToWoff(otf)
  if (request.woff2) woff2 = await sfntToWoff2(otf, brotli)
  return {
    otf,
    woff,
    woff2,
    glyphCount: glyphs.length,
    syllableCount,
    durationMs: Math.round(performance.now() - started),
  }
}
