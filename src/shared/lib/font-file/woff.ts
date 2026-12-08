// 파일 맨 앞 4바이트 표식. 'wOFF' 글자의 코드 값입니다(0x774f4646)
const WOFF_SIGNATURE = 0x774f4646
// WOFF 머리부 44바이트, 표 목록 한 칸 20바이트
const WOFF_HEADER_SIZE = 44
const WOFF_DIRECTORY_ENTRY_SIZE = 20
// 원본 sfnt의 머리부 12바이트, 표 목록 한 칸 16바이트
const SFNT_HEADER_SIZE = 12
const SFNT_DIRECTORY_ENTRY_SIZE = 16

// tag: 표 이름(4글자)을 숫자로 바꾼 값, checksum: 표 검사값, data: 표의 바이트
type SfntTable = { tag: number; checksum: number; data: Uint8Array }

// sfnt 파일에서 표들을 꺼냅니다. flavor는 파일 종류 표식(CFF 글꼴이면 'OTTO')
export function readSfntTables(sfnt: ArrayBuffer): { flavor: number; tables: SfntTable[] } {
  // DataView: 바이트 묶음에서 2·4바이트 정수를 큰 끝(big-endian) 순서로 읽는 도구. 글꼴 파일은 모두 큰 끝입니다
  const view = new DataView(sfnt)
  const flavor = view.getUint32(0)
  // 표의 개수(4바이트째부터 2바이트)
  const numTables = view.getUint16(4)
  const tables: SfntTable[] = []
  // 표 목록을 한 칸씩 읽습니다
  for (let i = 0; i < numTables; i++) {
    // i번째 칸의 시작 위치
    const at = SFNT_HEADER_SIZE + i * SFNT_DIRECTORY_ENTRY_SIZE
    const offset = view.getUint32(at + 8)
    const length = view.getUint32(at + 12)
    tables.push({
      tag: view.getUint32(at),
      checksum: view.getUint32(at + 4),
      // 복사하지 않고 원본 위의 "창"으로 표를 가리킵니다
      data: new Uint8Array(sfnt, offset, length),
    })
  }
  // 규격은 표를 태그 순서로 두라고 합니다
  tables.sort((a, b) => a.tag - b.tag)
  return { flavor, tables }
}

// 바이트를 압축·풀기 스트림에 한 번에 통과시킵니다(Response가 조각들을 하나로 모아 줌).
async function pipeThrough(
  data: Uint8Array,
  transform: CompressionStream | DecompressionStream,
): Promise<Uint8Array> {
  // Blob → 스트림 → 압축 변환. 별도 라이브러리 없이 브라우저·Node에 있는 표준 기능만 씁니다
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(transform)
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

// 'deflate'는 이름과 달리 zlib 형식(머리부 포함)입니다. WOFF가 요구하는 형식과 같습니다
export function zlibCompress(data: Uint8Array): Promise<Uint8Array> {
  return pipeThrough(data, new CompressionStream('deflate'))
}

export function zlibDecompress(data: Uint8Array): Promise<Uint8Array> {
  return pipeThrough(data, new DecompressionStream('deflate'))
}

// 4의 배수로 올림합니다: (n+3)에서 아래 두 비트를 지웁니다(& ~3). 글꼴 표는 4바이트 경계에 놓습니다
const pad4 = (n: number) => (n + 3) & ~3

// sfnt 한 파일을 WOFF 한 파일로 감쌉니다. version은 글꼴 파일 버전 표시
export async function sfntToWoff(
  sfnt: ArrayBuffer,
  version = { major: 1, minor: 0 },
): Promise<ArrayBuffer> {
  const { flavor, tables } = readSfntTables(sfnt)
  // 표마다 병렬로 압축하고, 압축해서 더 작아진 경우만 압축본을 씁니다
  const compressed = await Promise.all(
    tables.map(async (table) => {
      const packed = await zlibCompress(table.data)
      return packed.byteLength < table.data.byteLength ? packed : table.data
    }),
  )

  // 각 표가 놓일 위치를 차례로 계산합니다(머리부와 표 목록 뒤부터)
  let offset = WOFF_HEADER_SIZE + tables.length * WOFF_DIRECTORY_ENTRY_SIZE
  const offsets: number[] = []
  for (const data of compressed) {
    offsets.push(offset)
    offset += pad4(data.byteLength)
  }
  const totalLength = offset
  // 풀었을 때 원래 sfnt 파일의 크기
  const totalSfntSize =
    SFNT_HEADER_SIZE +
    tables.length * SFNT_DIRECTORY_ENTRY_SIZE +
    tables.reduce((sum, t) => sum + pad4(t.data.byteLength), 0)

  // 결과 파일을 담을 빈 바이트 묶음
  const out = new ArrayBuffer(totalLength)
  const view = new DataView(out)
  const bytes = new Uint8Array(out)
  // 머리부를 채웁니다: 표식, 원본 종류, 전체 길이, 표 개수, 예약, 원본 크기, 버전
  view.setUint32(0, WOFF_SIGNATURE)
  view.setUint32(4, flavor)
  view.setUint32(8, totalLength)
  view.setUint16(12, tables.length)
  view.setUint16(14, 0)
  view.setUint32(16, totalSfntSize)
  view.setUint16(20, version.major)
  view.setUint16(22, version.minor)

  // 표 목록 한 칸씩: 태그, 위치, 압축 뒤 길이, 원래 길이, 검사값을 쓰고 표 내용을 복사합니다
  tables.forEach((table, i) => {
    const at = WOFF_HEADER_SIZE + i * WOFF_DIRECTORY_ENTRY_SIZE
    const data = compressed[i]!
    view.setUint32(at, table.tag)
    view.setUint32(at + 4, offsets[i]!)
    view.setUint32(at + 8, data.byteLength)
    view.setUint32(at + 12, table.data.byteLength)
    view.setUint32(at + 16, table.checksum)
    bytes.set(data, offsets[i]!)
  })
  return out
}
