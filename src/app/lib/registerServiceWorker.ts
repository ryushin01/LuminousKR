/**
 * 서비스 워커(sw.js) 등록입니다. 서비스 워커는 브라우저가 앱과 네트워크 사이에 두는 작은 중계 프로그램으로,
 * 한 번 받아 둔 파일을 저장해 두었다가 연결이 끊겨도 앱을 열 수 있게 합니다(오프라인 동작).
 */
/** 프로덕션 빌드에서만 등록합니다(개발 서버에서는 파일 갱신이 꼬이지 않게 끔) */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  // GitHub Pages 하위 경로(/LuminousKR/)에서도 맞도록 기준 경로를 붙입니다
  const base = import.meta.env.BASE_URL
  // 첫 화면을 그리는 데 쓰는 연결과 다투지 않게 다 열린 뒤에 등록합니다
  window.addEventListener('load', () => {
    // 등록하지 못해도(사생활 보호 모드, 시험에서 막음 등) 앱은 그대로 씁니다
    navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => {})
    // 설치를 마치면 쓸 때만 불러오는 pdf.js·WOFF2 압축기도 받아 두게 합니다(처음 쓰기 전에 연결이 끊겨도 되게).
    // 데이터 절약 모드면 받지 않고 쓸 때 저장합니다
    if (!saveData())
      // void: 결과를 기다리지 않겠다는 표시(떠 있는 Promise를 일부러 둠)
      void navigator.serviceWorker.ready.then((registration) =>
        registration.active?.postMessage('warm'),
      )
  })
}

/** 데이터 절약 모드인지(Network Information API, 크로미움 계열만 있음) */
function saveData(): boolean {
  // 표준 타입에 없는 API라 unknown으로 받고, 아래에서 하나씩 확인하며 좁힙니다(as 단언을 쓰지 않으려는 방법)
  const connection: unknown = Reflect.get(navigator, 'connection')
  return (
    typeof connection === 'object' &&
    connection !== null &&
    Reflect.get(connection, 'saveData') === true
  )
}
