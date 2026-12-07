/**
 * 숫자·크기·시간을 화면 글자로 바꾸는 작은 함수들입니다.
 */
// Intl.NumberFormat은 만드는 비용이 있어 한 번 만들어 두고 다시 씁니다(ko-KR: 1,234처럼 세 자리마다 쉼표)
const numberFormat = new Intl.NumberFormat('ko-KR')

// 11172 → "11,172"
export function formatNumber(value: number): string {
  return numberFormat.format(value)
}

// 바이트 수를 B·KB·MB로. 1KB = 1024바이트로 셉니다
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`
}

// 1초 안이면 ms, 넘으면 소수 한 자리 초(1.4초)
export function formatSeconds(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(1)}초`
}
