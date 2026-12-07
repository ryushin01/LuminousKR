// Type 2 charstring(글리프 윤곽을 적는 바이트 명령)의 연산자 번호 중 이 파일이 쓰는 것들. 이동(moveto) 연산자를 기준으로 윤곽을 나눕니다
const OP = {
  vmoveto: 4,
  callsubr: 10,
  return: 11,
  escape: 12,
  endchar: 14,
  hintmask: 19,
  cntrmask: 20,
  rmoveto: 21,
  hmoveto: 22,
  shortint: 28,
  callgsubr: 29,
} as const

// CFF의 DICT(설정 목록)에서 쓰는 연산자 번호. 1200 이상은 두 바이트(12 xx) 연산자를 1200+xx로 적은 것입니다
const DICT = {
  charset: 15,
  encoding: 16,
  charStrings: 17,
  private: 18,
  subrs: 19,
  ros: 1230,
  fdArray: 1236,
  fdSelect: 1237,
} as const

// CFF INDEX: 같은 종류의 덩어리 여러 개를 길이 표(오프셋)와 함께 담는 구조. start·end는 파일 안의 범위
type Index = { items: Uint8Array[]; start: number; end: number }

// INDEX를 읽습니다. 앞 2바이트가 개수, 다음 1바이트가 오프셋 한 칸의 크기(offSize)
function readIndex(data: Uint8Array, at: number): Index {
  const count = (data[at]! << 8) | data[at + 1]!
  if (count === 0) return { items: [], start: at, end: at + 2 }
  const offSize = data[at + 2]!
  // i번째 오프셋(큰 끝 정수)
  const offsetAt = (i: number) => {
    let value = 0
    for (let k = 0; k < offSize; k++) value = value * 256 + data[at + 3 + i * offSize + k]!
    return value
  }
  // 오프셋은 "자료 시작 바로 앞 바이트"를 1로 세므로 그 기준 위치를 1 빼서 구합니다
  const base = at + 3 + (count + 1) * offSize - 1
  const items: Uint8Array[] = []
  for (let i = 0; i < count; i++)
    items.push(data.subarray(base + offsetAt(i), base + offsetAt(i + 1)))
  return { items, start: at, end: base + offsetAt(count) }
}

// INDEX를 씁니다. 가장 큰 오프셋이 들어가는 가장 작은 칸 크기(1~4바이트)를 고릅니다
function writeIndex(items: readonly Uint8Array[]): Uint8Array {
  if (items.length === 0) return new Uint8Array([0, 0])
  const total = items.reduce((sum, item) => sum + item.byteLength, 0)
  const last = total + 1
  const offSize = last < 0x100 ? 1 : last < 0x10000 ? 2 : last < 0x1000000 ? 3 : 4
  const out = new Uint8Array(3 + (items.length + 1) * offSize + total)
  out[0] = items.length >> 8
  out[1] = items.length & 0xff
  out[2] = offSize
  let at = 3
  // 큰 끝으로 offSize바이트를 씁니다
  const putOffset = (value: number) => {
    for (let k = offSize - 1; k >= 0; k--) {
      out[at + k] = value % 256
      value = Math.floor(value / 256)
    }
    at += offSize
  }
  let offset = 1
  putOffset(offset)
  for (const item of items) {
    offset += item.byteLength
    putOffset(offset)
  }
  for (const item of items) {
    out.set(item, at)
    at += item.byteLength
  }
  return out
}

// DICT 항목 하나: 연산자, 피연산자(숫자) 목록, 원래 바이트(바꾸지 않을 때 그대로 다시 쓰기 위함)
type DictEntry = { op: number; operands: number[]; bytes: Uint8Array }

/** DICT를 연산자 단위로 나눕니다(바꾸지 않는 항목은 원래 바이트 그대로 다시 씀). */
// DICT를 항목으로 나눕니다. 모르는 바이트가 나오면 null(손대지 않고 포기)
function parseDict(data: Uint8Array): DictEntry[] | null {
  const entries: DictEntry[] = []
  let operands: number[] = []
  let start = 0
  let i = 0
  while (i < data.length) {
    const b0 = data[i]!
    // 0~21은 연산자, 22 이상은 숫자의 시작입니다(CFF 규격). 12는 다음 바이트와 합쳐 두 바이트 연산자
    if (b0 <= 21) {
      let op: number = b0
      // 실수: 값은 다시 쓰지 않으므로 끝(0xf 니블)까지 건너뜁니다.
      i += 1
      if (b0 === OP.escape) {
        op = 1200 + data[i]!
        i += 1
      }
      entries.push({ op, operands, bytes: data.subarray(start, i) })
      operands = []
      start = i
      // 28: 2바이트 정수, 29: 4바이트 정수, 30: 실수(니블 단위), 32~254: 1~2바이트 정수
    } else if (b0 === 28) {
      operands.push((((data[i + 1]! << 8) | data[i + 2]!) << 16) >> 16)
      i += 3
    } else if (b0 === 29) {
      operands.push(
        (data[i + 1]! << 24) | (data[i + 2]! << 16) | (data[i + 3]! << 8) | data[i + 4]!,
      )
      i += 5
    } else if (b0 === 30) {
      i += 1
      while (i < data.length && (data[i]! & 0x0f) !== 0x0f && data[i]! >> 4 !== 0x0f) i += 1
      i += 1
      operands.push(Number.NaN)
    } else if (b0 >= 32 && b0 <= 246) {
      operands.push(b0 - 139)
      i += 1
    } else if (b0 >= 247 && b0 <= 250) {
      operands.push((b0 - 247) * 256 + data[i + 1]! + 108)
      i += 2
    } else if (b0 >= 251 && b0 <= 254) {
      operands.push(-(b0 - 251) * 256 - data[i + 1]! - 108)
      i += 2
    } else {
      return null
    }
  }
  return entries
}

/** DICT 정수를 늘 5바이트로(오프셋을 정하기 전에 DICT 길이를 알 수 있게) */
// DICT 정수를 늘 5바이트(29 + 4바이트)로 써서, 오프셋 값이 바뀌어도 DICT 길이가 변하지 않게 합니다
const int32 = (value: number) => [
  29,
  (value >>> 24) & 0xff,
  (value >>> 16) & 0xff,
  (value >>> 8) & 0xff,
  value & 0xff,
]

/** Type 2 charstring 정수 */
// charstring 정수를 가장 짧은 형식으로 씁니다: 1바이트(-107~107), 2바이트(±108~1131), 아니면 3바이트
function charstringInt(value: number): number[] {
  if (value >= -107 && value <= 107) return [value + 139]
  if (value >= 108 && value <= 1131) {
    const v = value - 108
    return [(v >> 8) + 247, v & 0xff]
  }
  if (value >= -1131 && value <= -108) {
    const v = -value - 108
    return [(v >> 8) + 251, v & 0xff]
  }
  return [OP.shortint, (value >> 8) & 0xff, value & 0xff]
}

/** 서브루틴 수에 따른 번호 바이어스(CFF 규격) */
// 서브루틴 번호에서 빼는 값(바이어스). 서브루틴 수에 따라 규격이 정해 둡니다. 번호를 음수부터 써서 1바이트로 부르게 해 줍니다
const subrBias = (count: number) => (count < 1240 ? 107 : count < 33900 ? 1131 : 32768)

// charset(글리프 이름 번호표)의 바이트 길이. 형식 0은 글리프마다 2바이트, 1·2는 범위로 묶은 형식
function charsetLength(data: Uint8Array, at: number, glyphCount: number): number | null {
  const format = data[at]
  if (format === 0) return 1 + 2 * (glyphCount - 1)
  if (format !== 1 && format !== 2) return null
  let covered = 1
  let p = at + 1
  while (covered < glyphCount) {
    const left = format === 1 ? data[p + 2]! : (data[p + 2]! << 8) | data[p + 3]!
    p += format === 1 ? 3 : 4
    covered += left + 1
  }
  return p - at
}

// 글리프를 나눈 조각: body가 참이면 윤곽 몸체(서브루틴 후보), 거짓이면 이동 등 글리프마다 다른 부분
type Part = { body: boolean; bytes: Uint8Array }

/**
 * 글리프 하나를 이동(첫 이동에는 너비도) 묶음과 윤곽 몸체로 나눕니다.
 * 이미 서브루틴·힌트가 있거나 모르는 모양이면 null(손대지 않음).
 */
// 한 윤곽은 [이동][몸체]이고, 이동은 앞 윤곽이 끝난 점 기준 상대값이라 글리프마다 다르지만 몸체는 같을 수 있습니다
function splitContours(charstring: Uint8Array): Part[] | null {
  const parts: Part[] = []
  let operandsStart = 0
  let bodyStart = -1
  let ended = false
  let i = 0
  while (i < charstring.length) {
    const b0 = charstring[i]!
    // 숫자 자리(피연산자)는 건너뛰고 연산자만 찾습니다: 28은 3바이트, 32~246은 1바이트, 247~254는 2바이트, 255는 5바이트
    if (b0 === OP.shortint) {
      i += 3
      continue
    }
    if (b0 >= 32) {
      i += b0 <= 246 ? 1 : b0 <= 254 ? 2 : 5
      continue
    }
    // endchar 뒤에 뭔가 더 있으면 모르는 모양이라 포기
    if (ended) return null
    const op = b0 === OP.escape ? 1200 + charstring[i + 1]! : b0
    i += b0 === OP.escape ? 2 : 1
    if (
      // 이미 서브루틴·힌트가 있으면 이 방식이 맞지 않아 손대지 않습니다
      op === OP.callsubr ||
      op === OP.callgsubr ||
      op === OP.return ||
      op === OP.hintmask ||
      op === OP.cntrmask
    ) {
      return null
    }
    const move = op === OP.rmoveto || op === OP.hmoveto || op === OP.vmoveto
    // 이동이나 끝을 만나면 지금까지의 몸체를 한 조각으로 닫고, 이동 자체는 별도 조각으로 둡니다
    if (move || op === OP.endchar) {
      if (bodyStart >= 0 && operandsStart > bodyStart) {
        parts.push({ body: true, bytes: charstring.subarray(bodyStart, operandsStart) })
      }
      parts.push({ body: false, bytes: charstring.subarray(operandsStart, i) })
      bodyStart = move ? i : -1
      ended = op === OP.endchar
    } else if (bodyStart < 0) {
      return null
    }
    operandsStart = i
  }
  // endchar로 정확히 끝난 글리프만 인정
  return ended && operandsStart === charstring.length ? parts : null
}

// 바이트 배열을 Map의 키로 쓰려고 글자로 바꿉니다(latin1은 바이트 하나가 글자 하나라 손실이 없음)
const latin1 = new TextDecoder('latin1')

// CFF 표를 받아 반복되는 윤곽 몸체를 전역 서브루틴으로 바꾼 새 표를 돌려줍니다. 어떤 조건이든 맞지 않으면 원본을 그대로 돌려줘 안전합니다
export function subroutinizeCff(cff: Uint8Array): Uint8Array {
  // CFF 1판만 다룹니다
  if (cff[0] !== 1) return cff
  const headerSize = cff[2]!
  // CFF 파일 구성 순서대로 읽습니다: 머리 → 이름 INDEX → Top DICT INDEX → 문자열 INDEX → 전역 서브루틴 INDEX
  const names = readIndex(cff, headerSize)
  const topDicts = readIndex(cff, names.end)
  const strings = readIndex(cff, topDicts.end)
  const globalSubrs = readIndex(cff, strings.end)
  // Top DICT가 하나가 아니거나 이미 전역 서브루틴이 있으면 포기
  if (topDicts.items.length !== 1 || globalSubrs.items.length > 0) return cff
  const top = parseDict(topDicts.items[0]!)
  if (!top) return cff
  const find = (op: number) => top.find((entry) => entry.op === op)
  // CID 글꼴, 사용자 정의 Encoding 같은 구조는 지원하지 않습니다
  const unsupported = [DICT.encoding, DICT.ros, DICT.fdArray, DICT.fdSelect].some((op) => {
    const entry = find(op)
    // Encoding 0·1은 미리 정한 표(따로 담긴 자료 없음)
    return entry && !(op === DICT.encoding && (entry.operands[0] ?? 0) <= 1)
  })
  const charsetEntry = find(DICT.charset)
  const charStringsEntry = find(DICT.charStrings)
  const privateEntry = find(DICT.private)
  if (unsupported || !charsetEntry || !charStringsEntry || !privateEntry) return cff

  const charStrings = readIndex(cff, charStringsEntry.operands[0]!)
  const glyphCount = charStrings.items.length
  const charsetAt = charsetEntry.operands[0]!
  const charsetSize = charsetAt > 2 ? charsetLength(cff, charsetAt, glyphCount) : 0
  // Private DICT의 크기와 위치
  const [privateSize, privateAt] = privateEntry.operands as [number, number]
  const privateDict = cff.subarray(privateAt, privateAt + privateSize)
  // 로컬 서브루틴(Subrs)이 이미 있으면 포기
  if (charsetSize === null || parseDict(privateDict)?.some((entry) => entry.op === DICT.subrs)) {
    return cff
  }

  // 1. 윤곽 몸체를 나누고 되풀이를 셉니다.
  // 1단계: 모든 글리프를 조각으로 나누고, 몸체가 몇 번 나오는지 셉니다
  const glyphs: Part[][] = []
  const counts = new Map<string, { bytes: Uint8Array; count: number }>()
  for (const charstring of charStrings.items) {
    const parts = splitContours(charstring)
    if (!parts) return cff
    glyphs.push(parts)
    for (const part of parts) {
      if (!part.body) continue
      const key = latin1.decode(part.bytes)
      const seen = counts.get(key)
      if (seen) seen.count += 1
      else counts.set(key, { bytes: part.bytes, count: 1 })
    }
  }

  // 2. 옮겨서 줄어드는 몸체만 서브루틴으로(부르는 데 2~3바이트, 서브루틴 끝 return 1바이트와 INDEX 오프셋)
  // 2단계: 서브루틴으로 옮겨 이득인 몸체만 고릅니다(부르는 데 드는 바이트와 서브루틴 자체의 비용을 따져 count × (길이−3) > 길이+5일 때만).
  // 많이 나온 것이 앞(작은 번호=짧은 호출)에 오게 정렬하고, 같으면 키 순으로 해 결과가 항상 같게 합니다
  const chosen = [...counts.entries()]
    .filter(
      ([, { bytes, count }]) => count >= 2 && count * (bytes.byteLength - 3) > bytes.byteLength + 5,
    )
    .sort(([keyA, a], [keyB, b]) => b.count - a.count || (keyA < keyB ? -1 : keyA > keyB ? 1 : 0))
  if (chosen.length === 0) return cff
  const bias = subrBias(chosen.length)
  const calls = new Map<string, Uint8Array>()
  const subrs: Uint8Array[] = []
  // 몸체마다 호출 바이트(번호 + callgsubr)와 서브루틴 본문(몸체 + return)을 만듭니다
  chosen.forEach(([key, { bytes }], index) => {
    calls.set(key, new Uint8Array([...charstringInt(index - bias), OP.callgsubr]))
    const subr = new Uint8Array(bytes.byteLength + 1)
    subr.set(bytes)
    subr[bytes.byteLength] = OP.return
    subrs.push(subr)
  })

  // 3. 글리프마다 몸체를 부르기로 바꿔 다시 씁니다.
  // 3단계: 고른 몸체를 호출 바이트로 바꿔 글리프를 다시 이어 붙입니다
  const nextCharStrings = glyphs.map((parts) => {
    const pieces = parts.map((part) =>
      part.body ? (calls.get(latin1.decode(part.bytes)) ?? part.bytes) : part.bytes,
    )
    const out = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.byteLength, 0))
    let at = 0
    for (const piece of pieces) {
      out.set(piece, at)
      at += piece.byteLength
    }
    return out
  })

  // 4. 차례대로 놓고 Top DICT의 오프셋(charset·CharStrings·Private)을 고칩니다.
  // 4단계: 새 파일 배치. 오프셋(위치) 값이 DICT 안에 들어가므로, 길이를 먼저 알아야 위치를 정할 수 있습니다
  const globalSubrIndex = writeIndex(subrs)
  const charStringIndex = writeIndex(nextCharStrings)
  const charset = charsetSize > 0 ? cff.subarray(charsetAt, charsetAt + charsetSize) : null
  // Top DICT를 다시 씁니다. charset·CharStrings·Private 위치만 새 값으로 바꾸고 나머지 항목은 원래 바이트 그대로
  const encodeTop = (offsets: { charset: number; charStrings: number; private: number }) => {
    const bytes: number[] = []
    for (const entry of top) {
      if (entry.op === DICT.charset && charset) bytes.push(...int32(offsets.charset), DICT.charset)
      else if (entry.op === DICT.charStrings) {
        bytes.push(...int32(offsets.charStrings), DICT.charStrings)
      } else if (entry.op === DICT.private) {
        bytes.push(...int32(privateSize), ...int32(offsets.private), DICT.private)
      } else bytes.push(...entry.bytes)
    }
    return new Uint8Array(bytes)
  }
  // 위치를 0으로 두고 한 번 써서 길이만 잽니다(int32가 늘 5바이트라 위치가 바뀌어도 길이는 같음)
  const topLength = writeIndex([encodeTop({ charset: 0, charStrings: 0, private: 0 })]).byteLength
  const head = cff.subarray(0, headerSize)
  const nameIndex = cff.subarray(names.start, names.end)
  const stringIndex = cff.subarray(strings.start, strings.end)
  // 파일 순서대로 각 구역이 놓일 위치를 계산합니다
  let at = headerSize + nameIndex.byteLength + topLength + stringIndex.byteLength
  at += globalSubrIndex.byteLength
  const offsets = { charset: at, charStrings: 0, private: 0 }
  at += charset?.byteLength ?? 0
  offsets.charStrings = at
  at += charStringIndex.byteLength
  offsets.private = at
  at += privateDict.byteLength

  // 새 CFF 표를 이루는 구역들(순서가 위치 계산과 같아야 합니다)
  const pieces = [
    head,
    nameIndex,
    writeIndex([encodeTop(offsets)]),
    stringIndex,
    globalSubrIndex,
    ...(charset ? [charset] : []),
    charStringIndex,
    privateDict,
  ]
  // 구역들을 순서대로 이어 붙입니다
  const out = new Uint8Array(at)
  let cursor = 0
  for (const piece of pieces) {
    out.set(piece, cursor)
    cursor += piece.byteLength
  }
  return out
}
