/**
 * 메모리에 만든 데이터(글꼴, ZIP, PDF, JSON)를 파일로 내려받게 하는 도구입니다.
 * 서버가 없으므로 Blob을 만들고 그 주소(object URL)를 <a download>로 눌러 브라우저가 저장하게 합니다.
 */
// data: 문자열이나 바이트 배열 등 Blob에 담을 수 있는 것, type: MIME 형식(font/otf 등)
export function downloadFile(data: BlobPart, fileName: string, type: string): void {
  // Blob을 브라우저 안에서만 통하는 임시 주소(blob:…)로 바꿉니다
  const url = URL.createObjectURL(new Blob([data], { type }))
  // 화면에 보이지 않는 링크를 만들어
  const anchor = document.createElement('a')
  anchor.href = url
  // download 속성이 있으면 이동하지 않고 이 이름으로 저장합니다
  anchor.download = fileName
  // 혹시 새 창으로 열리더라도 이 창(window.opener)에 닿지 못하게 합니다
  anchor.rel = 'noopener'
  // 옛 Firefox는 문서에 붙은 링크만 click()을 받아 잠깐 붙였다가
  document.body.append(anchor)
  anchor.click()
  // 바로 뗍니다
  anchor.remove()
  // 임시 주소를 풀어 메모리를 돌려줍니다. 바로 풀면 내려받기가 시작되기 전에 끊길 수 있어 30초 뒤에 풉니다
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

// 운영체제가 파일 이름에 쓰지 못하게 하는 글자를 지우고 빈칸을 하이픈으로 바꿉니다
export function safeFileName(name: string, fallback = 'luminous'): string {
  // 차례로: ① normalize('NFC')로 풀어진 한글 자모(NFD, macOS 파일 이름에서 흔함)를 완성형으로 모으고
  // ② Windows가 막는 글자와 제어 문자(\p{Cc}, u 플래그가 있어야 씀)를 지우고 ③ 빈칸을 하이픈 하나로 바꾸고
  // ④ 60자에서 잘라 경로 길이 한도를 넘지 않게 합니다
  const cleaned = name
    .normalize('NFC')
    .replace(/[\\/:*?"<>|\p{Cc}]/gu, '')
    .replace(/\s+/g, '-')
    .slice(0, 60)
  // 다 지워져 빈 이름이 되면 대신할 이름을 씁니다
  return cleaned.length > 0 ? cleaned : fallback
}
