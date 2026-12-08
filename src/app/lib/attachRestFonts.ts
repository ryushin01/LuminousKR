/**
 * 나머지 한글 글꼴 CSS를 "나중에" 붙이는 함수입니다.
 *
 * 한글은 글자가 1만 1천 자가 넘어 글꼴 파일이 큽니다. 그래서 화면에 실제로 쓰는 글자만 담은 파일을 먼저 받고,
 * 그 밖의 글자(사용자가 입력한 문장 등)는 작은 조각 파일로 나눠 두었다가 필요할 때만 받습니다.
 * 조각을 알려 주는 CSS를 첫 화면이 그려진 뒤에 붙여, 첫 화면을 늦추지 않습니다.
 */
// 페이지를 다 받은 뒤 기다리는 시간. 첫 화면 그리기와 겹치지 않게 함
const DELAY_MS = 1000
// 한가해지기를 기다리는 최대 시간. 바쁜 화면에서도 이 안에는 붙입니다
const IDLE_TIMEOUT_MS = 2000

/** href의 CSS를 한가할 때 <link>로 붙입니다. 취소 함수를 돌려줍니다 */
export function attachRestFonts(href: string): () => void {
  // ReturnType<typeof setTimeout>: 환경(브라우저·Node)마다 다른 타이머 번호 타입을 그대로 따라 씁니다
  let timer: ReturnType<typeof setTimeout> | undefined
  let idle: number | undefined
  let link: HTMLLinkElement | undefined
  const attach = () => {
    link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    // 인쇄용으로 걸어 두면 화면을 막지 않고 가장 낮은 우선순위로 받습니다. 다 받으면(load) 'all'로 바꿔 화면에 적용
    link.media = 'print'
    link.onload = () => {
      if (link) link.media = 'all'
    }
    document.head.append(link)
  }
  // 기다린 뒤 requestIdleCallback(브라우저가 한가할 때 부름)이 있으면 그것으로, 없으면(Safari 등) 바로 붙입니다
  const schedule = () => {
    timer = setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function')
        idle = window.requestIdleCallback(attach, { timeout: IDLE_TIMEOUT_MS })
      else attach()
    }, DELAY_MS)
  }
  // 이미 다 받았으면 바로 예약, 아니면 load 이벤트를 한 번만 기다립니다({ once: true })
  if (document.readyState === 'complete') schedule()
  else window.addEventListener('load', schedule, { once: true })
  // 취소 함수: 예약·대기·붙인 <link>를 모두 거둡니다
  return () => {
    clearTimeout(timer)
    window.removeEventListener('load', schedule)
    if (idle !== undefined) window.cancelIdleCallback(idle)
    link?.remove()
  }
}
