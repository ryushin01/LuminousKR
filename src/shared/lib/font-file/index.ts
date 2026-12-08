/**
 * 글꼴 파일을 만드는 코드의 공개 API입니다. 윤곽 → OTF(build-otf) → WOFF·WOFF2로 감싸기 순서로 쓰입니다.
 */
export { buildOtf, contoursToPath } from './build-otf.ts'
export type { FontMetrics, FontNames, GlyphSpec } from './build-otf.ts'
export { readSfntTables, sfntToWoff, zlibCompress, zlibDecompress } from './woff.ts'
export { encodeUIntBase128, sfntToWoff2 } from './woff2.ts'
export { BROTLI_QUALITY, brotliCompress, createBrotliCompressor } from './brotli.ts'
export {
  buildNameTable,
  keepWindowsNames,
  parseNameTable,
  tableChecksum,
  tidySfnt,
  writeSfnt,
} from './sfnt.ts'
export type { NameRecord, SfntTable } from './sfnt.ts'
