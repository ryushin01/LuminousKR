/**
 * 작은 ZIP 작성기입니다(PKWARE APPNOTE 형식, 외부 라이브러리 없음).
 *
 * ZIP 파일은 [파일마다: 지역 머리 + 내용] → [중앙 목록: 파일마다 한 줄] → [끝 표시] 순서입니다.
 * 파일마다 브라우저 표준 CompressionStream('deflate-raw')로 줄이고, 줄지 않으면(이미 압축된 WOFF2 등) 그대로 넣습니다.
 * 파일 이름은 UTF-8이라고 표시(일반 목적 비트 11)해 한글 이름도 깨지지 않습니다.
 */

// 넣을 파일 하나: 이름과 바이트
export type ZipEntry = { name: string; data: Uint8Array }

// CRC-32를 바이트 하나씩 빨리 계산하려고 256칸 표를 한 번만 만듭니다(즉시 실행 함수)
const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    // 비트마다 다항식 0xEDB88320으로 나누는 과정(반사된 CRC-32)
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    // >>> 0: 부호 없는 32비트 정수로 맞춤
    table[n] = c >>> 0
  }
  return table
})()

// 파일 내용이 깨지지 않았는지 확인하는 검사 값. 푸는 프로그램이 이 값을 다시 계산해 비교합니다
export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < data.length; i++) crc = CRC_TABLE[(crc ^ data[i]!) & 0xff]! ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

// 내용을 deflate로 줄입니다. 'deflate-raw'는 zlib 머리 없이 ZIP이 쓰는 날 deflate입니다
async function deflateRaw(data: Uint8Array): Promise<Uint8Array> {
  // Uint8Array의 버퍼 타입이 넓어(SharedArrayBuffer 가능) BlobPart로 알려 줍니다
  const stream = new Blob([data as BlobPart])
    .stream()
    .pipeThrough(new CompressionStream('deflate-raw'))
  // Response로 감싸면 스트림을 한 번에 ArrayBuffer로 받을 수 있습니다
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

// ZIP 안의 시각은 MS-DOS 형식(16비트 시각 + 16비트 날짜)입니다
function dosDateTime(date: Date): { time: number; date: number } {
  // DOS 날짜는 1980년부터라 그 전은 1980으로
  const year = Math.max(1980, date.getFullYear())
  return {
    // 시 5비트 · 분 6비트 · 초/2 5비트(초는 2초 단위)
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    // 해 7비트 · 월 4비트 · 일 5비트
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  }
}

// 압축 방법 0: 그대로 저장
const METHOD_STORE = 0
// 압축 방법 8: deflate
const METHOD_DEFLATE = 8
// 일반 목적 비트 11: 파일 이름이 UTF-8
const FLAG_UTF8 = 1 << 11

// 파일들을 ZIP 하나로 묶습니다. 압축은 파일마다 동시에(Promise.all) 합니다
export async function createZip(
  entries: readonly ZipEntry[],
  modified: Date = new Date(),
): Promise<Uint8Array> {
  const encoder = new TextEncoder()
  const stamp = dosDateTime(modified)
  // 1단계: 파일마다 이름 바이트, CRC, 압축 결과를 준비합니다
  const prepared = await Promise.all(
    entries.map(async (entry) => {
      const name = encoder.encode(entry.name)
      const packed = await deflateRaw(entry.data)
      // 줄어들었을 때만 압축본을 씁니다(늘어나면 저장)
      const deflated = packed.length < entry.data.length
      return {
        name,
        crc: crc32(entry.data),
        size: entry.data.length,
        method: deflated ? METHOD_DEFLATE : METHOD_STORE,
        body: deflated ? packed : entry.data,
      }
    }),
  )

  // 2단계: 전체 크기를 미리 계산해 바이트 배열을 한 번만 만듭니다.
  // 지역 머리는 30바이트 + 이름, 중앙 목록 한 줄은 46바이트 + 이름, 끝 표시는 22바이트
  const localSize = prepared.reduce((sum, e) => sum + 30 + e.name.length + e.body.length, 0)
  const centralSize = prepared.reduce((sum, e) => sum + 46 + e.name.length, 0)
  const out = new Uint8Array(localSize + centralSize + 22)
  // DataView: 바이트 배열에 16·32비트 정수를 원하는 바이트 순서로 씁니다(ZIP은 작은 끝, true)
  const view = new DataView(out.buffer)
  let at = 0
  const offsets: number[] = []

  // 3단계: 파일마다 지역 머리와 내용을 씁니다
  for (const e of prepared) {
    offsets.push(at)
    // 지역 머리 표시 'PK\x03\x04'
    view.setUint32(at, 0x04034b50, true)
    // 풀 때 필요한 판 2.0
    view.setUint16(at + 4, 20, true)
    view.setUint16(at + 6, FLAG_UTF8, true)
    view.setUint16(at + 8, e.method, true)
    view.setUint16(at + 10, stamp.time, true)
    view.setUint16(at + 12, stamp.date, true)
    view.setUint32(at + 14, e.crc, true)
    // 압축한 크기와 원래 크기
    view.setUint32(at + 18, e.body.length, true)
    view.setUint32(at + 22, e.size, true)
    view.setUint16(at + 26, e.name.length, true)
    // 덧붙임 길이 0
    view.setUint16(at + 28, 0, true)
    out.set(e.name, at + 30)
    out.set(e.body, at + 30 + e.name.length)
    at += 30 + e.name.length + e.body.length
  }

  // 4단계: 중앙 목록(풀 프로그램이 먼저 읽는 목차)
  const centralStart = at
  prepared.forEach((e, i) => {
    // 중앙 목록 표시 'PK\x01\x02'
    view.setUint32(at, 0x02014b50, true)
    // 만든 판과 풀 때 필요한 판
    view.setUint16(at + 4, 20, true)
    view.setUint16(at + 6, 20, true)
    view.setUint16(at + 8, FLAG_UTF8, true)
    view.setUint16(at + 10, e.method, true)
    view.setUint16(at + 12, stamp.time, true)
    view.setUint16(at + 14, stamp.date, true)
    view.setUint32(at + 16, e.crc, true)
    view.setUint32(at + 20, e.body.length, true)
    view.setUint32(at + 24, e.size, true)
    view.setUint16(at + 28, e.name.length, true)
    // 덧붙임·주석 길이, 디스크 번호, 속성은 0으로 두고(새 배열은 0으로 차 있음), 이 파일의 지역 머리 위치만 적습니다
    view.setUint32(at + 42, offsets[i]!, true)
    out.set(e.name, at + 46)
    at += 46 + e.name.length
  })

  // 5단계: 끝 표시 'PK\x05\x06'과 파일 수, 중앙 목록의 크기·위치
  view.setUint32(at, 0x06054b50, true)
  view.setUint16(at + 8, prepared.length, true)
  view.setUint16(at + 10, prepared.length, true)
  view.setUint32(at + 12, at - centralStart, true)
  view.setUint32(at + 16, centralStart, true)
  return out
}
