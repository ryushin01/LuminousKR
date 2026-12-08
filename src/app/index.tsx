/**
 * 브라우저 쪽 진입점입니다. index.html의 <script>가 이 파일을 불러옵니다.
 * 이 앱은 서버 없이 정적 파일만 올리므로, 여기서 화면을 그리기 전에 필요한 준비(탭 사이 저장 맞추기,
 * 파일 받기 실패 알림, 나중에 붙일 글꼴, 서비스 워커)를 한 번씩 걸어 둡니다.
 */
// render: 빈 #root 요소에 Solid 컴포넌트를 그려 넣는 함수
import { render } from 'solid-js/web'
// 다른 탭의 저장을 받아 맞추는 기능 (entities/font의 공개 API로만 가져옴)
import { startProjectSync } from '@/entities/font'
import { reportAssetLoadFailure } from '@/shared/lib/app-update'
// 결과를 쓰지 않고 파일만 불러오는 import(side-effect import). Vite가 CSS를 묶음에 넣어 줍니다
import './styles/index.css'
import { AppRouter } from './routes/AppRouter.tsx'
import { attachRestFonts } from './lib/attachRestFonts'
import { registerServiceWorker } from './lib/registerServiceWorker'
// 끝에 ?url을 붙이면 CSS 내용이 아니라 "그 파일의 주소(문자열)"를 받습니다. 첫 화면 뒤에 <link>로 붙이려고 주소만 받아 둡니다
import restFontsCss from './styles/fonts/luminous-sans-rest.css?url'

// 앱을 그릴 자리(index.html의 #root)
const root = document.getElementById('root')
// 없으면 아무것도 그릴 수 없으니 바로 오류로 알립니다. 이 줄 뒤에서 root는 null이 아님이 확정됩니다(타입 좁히기)
if (!root) throw new Error('#root 요소가 없습니다.')

// 다른 탭의 저장을 받아 맞추고, 탭을 닫기 직전에는 기다리던 저장을 바로 씁니다
startProjectSync()
// 화면 조각의 CSS·JS를 미리 받지 못하면(배포 뒤 열린 탭, 연결 끊김) Vite가 이 이벤트를 보냅니다.
// 새로 고침 안내를 켜고, 오류 자체는 그대로 던져져 화면의 오류 경계가 받습니다
window.addEventListener('vite:preloadError', reportAssetLoadFailure)
// render의 첫 인자는 "컴포넌트를 돌려주는 함수"여야 합니다(Solid가 반응형 범위를 만들어 줌)
render(() => <AppRouter />, root)
// 화면 글자 파일에 없는 한글(입력한 문장 등)을 위한 글꼴 조각은 첫 화면 뒤에 붙입니다
attachRestFonts(restFontsCss)
// 한 번 연 뒤에는 연결이 끊겨도 열리게 함(프로덕션 빌드에서만)
registerServiceWorker()
