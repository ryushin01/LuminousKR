export type Point = { x: number; y: number }

// 획 종류 ①: 점들을 이은 선(kind: 'path'). kind 값으로 두 종류를 구별합니다(구별 유니온)
export type PathStroke = {
  id: string
  kind: 'path'
  /** 틀 안의 정규화 좌표 */
  points: Point[]
  /** 마지막 점과 첫 점을 잇는 닫힌 획 (ㅁ처럼) */
  closed: boolean
  /** 점을 매끄러운 곡선으로 잇기 */
  smooth: boolean
}

// 획 종류 ②: 타원(ㅇ 같은 둥근 획)
export type EllipseStroke = {
  id: string
  kind: 'ellipse'
  cx: number
  cy: number
  rx: number
  ry: number
}

// 둘 중 하나
export type Stroke = PathStroke | EllipseStroke

export type Drawing = { strokes: Stroke[] }

/** 초성(L), 중성(V), 종성(T) — 유니코드 한글 자모 용어(Leading, Vowel, Trailing) */
export type Role = 'L' | 'V' | 'T'

// 템플릿 리터럴 타입: 'L0', 'V8', 'T21'처럼 역할 글자 뒤에 숫자가 붙은 문자열만 허용합니다
export type JamoKey = `${Role}${number}`

/**
 * 배치(벌) — 음절 모양 6가지
 * A 가(세로 모음), B 고(가로 모음), C 과(섞임 모음), D 각, E 곡, F 곽(받침 있음)
 */
export type LayoutId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F'

export type Box = { x0: number; y0: number; x1: number; y1: number }

// 한 배치에서 자모가 놓이는 틀들. ?가 붙은 것은 그 배치에 없을 수 있음(받침이 없는 배치의 T 등)
export type LayoutBoxes = {
  L: Box
  /** 중성 전체 틀. 섞임 모음 배치에서는 Vh와 Vv를 감싸는 틀 */
  V: Box
  /** 섞임 모음의 가로 부분(ㅗ ㅜ ㅡ) */
  Vh?: Box
  /** 섞임 모음의 세로 부분(ㅏ ㅐ ㅓ ㅔ ㅣ) */
  Vv?: Box
  T?: Box
}

// Record<키, 값>: 배치 여섯 가지(A~F) 모두에 틀이 있어야 합니다
export type LayoutSet = Record<LayoutId, LayoutBoxes>

// 자모 하나의 저장 내용. base는 기본 획, variants는 배치별 따로 그린 획(Partial은 일부 배치만 있어도 됨)
export type JamoEntry = {
  /** 직접 그린 기본 획. 없으면 파생 규칙(겹자음, ㅐ, ㅘ, 받침 등)으로 만듭니다. */
  base?: Drawing
  /** 배치마다 따로 그린 획(벌). 있으면 그 배치에서 기본 획 대신 씁니다. */
  variants?: Partial<Record<LayoutId, Drawing>>
}

export type CapStyle = 'round' | 'square' | 'butt'
export type JoinStyle = 'round' | 'miter' | 'bevel'

export type StrokeStyle = {
  /** 세로획 굵기 (글꼴 단위, 1em = 1000) */
  weight: number
  /** 가로획 ÷ 세로획 굵기 (0.3~1) */
  contrast: number
  cap: CapStyle
  join: JoinStyle
  /** 오른쪽으로 기우는 각도(도) */
  slant: number
}

export type Metrics = {
  /** 글자 너비 (글꼴 단위) */
  advance: number
  /** 획 바깥까지 포함한 글자 몸 높이 */
  height: number
  /** 좌우 여백 */
  sideBearing: number
}

export type FontMeta = {
  familyName: string
  familyNameKo: string
  styleName: string
  designer: string
  version: string
  license: string
  description: string
}

/**
 * 영문·숫자·문장부호(ASCII 인쇄 글자 94자) 글자 하나에서 고친 것.
 * 고치지 않은 것은 기본 뼈대(latin-preset)를 씁니다.
 * 좌표는 글자마다의 뼈대 틀 안에서 정규화합니다: y는 0(어센더)~1(디센더)로 아래로 커지고,
 * x도 같은 단위(틀 높이 = 1)라 너비를 바꿔도 그림이 늘어나지 않습니다.
 */
export type LatinEntry = {
  /** 직접 그린 획. 없으면 기본 뼈대 */
  drawing?: Drawing
  /** 뼈대 너비(틀 높이 = 1). 없으면 기본 너비 */
  width?: number
}

// 프로젝트 파일 전체의 모양. 자동 저장과 .json 저장이 모두 이 모양입니다
export type FontProject = {
  // 이 파일이 LuminousKR 프로젝트임을 알리는 표식
  format: 'luminous-kr'
  /** 2판: 영문·숫자·문장부호(latin) 추가. 1판 파일은 읽을 때 2판으로 바꿉니다. */
  version: 2
  name: string
  jamo: Partial<Record<JamoKey, JamoEntry>>
  /** 고친 영문·숫자·문장부호 (글자 → 고친 것) */
  latin: Partial<Record<string, LatinEntry>>
  style: StrokeStyle
  layouts: LayoutSet
  metrics: Metrics
  meta: FontMeta
}
