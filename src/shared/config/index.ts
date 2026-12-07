/**
 * 앱 전체가 함께 쓰는 설정 값(앱 이름, 버전, 저장소 주소, 메뉴 목록)입니다.
 * FSD에서 shared/config는 어느 층에서나 가져다 쓸 수 있는 가장 아래층의 설정 자리입니다.
 */
// 화면·문서 제목·내려받는 파일에 쓰는 앱 이름
export const APP_NAME = 'LuminousKR'
// 홈 화면 제목에 붙는 한국어 부제
export const APP_SUBTITLE = '한글 모듈 글꼴 조합기'
// 빌드 때 채워진 버전(globals.d.ts). 한 번 상수로 받아 두면 다른 파일은 이 이름만 씁니다
export const APP_VERSION: string = __APP_VERSION__
// 바닥글·메뉴의 GitHub 링크
export const REPO_URL = 'https://github.com/ryushin01/LuminousKR'

// 메뉴 한 칸의 모양. type은 "이런 속성을 가진 객체"라는 설계도입니다
export type NavItem = {
  // 화면 앞에 붙이는 두 자리 번호(01~06). 숫자가 아니라 글자라서 앞의 0이 남습니다
  number: string
  // 라우터 주소(/studio 등)
  path: string
  // 메뉴에 보이는 짧은 이름
  label: string
  // 전체 메뉴에서 이름 아래에 보이는 한 줄 설명
  description: string
  // 브라우저 탭 제목(<title>)에 쓰는 이름
  title: string
}

// 전체 메뉴 목록. readonly 배열이라 실수로 push 같은 변경을 하면 TypeScript가 막습니다
export const NAV_ITEMS: readonly NavItem[] = [
  {
    number: '01',
    path: '/',
    label: '홈',
    description: '11,172자가 빛나는 곳',
    title: '한글 모듈 글꼴 조합기',
  },
  {
    number: '02',
    path: '/studio',
    label: '작업실',
    description: '자모의 뼈대 획 그리기',
    title: '작업실',
  },
  {
    number: '03',
    path: '/import',
    label: '가져오기',
    description: '손글씨 양식 사진·PDF 인식',
    title: '가져오기',
  },
  {
    number: '04',
    path: '/preview',
    label: '미리보기',
    description: '글과 11,172자 둘러보기',
    title: '미리보기',
  },
  {
    number: '05',
    path: '/export',
    label: '내보내기',
    description: 'OTF·WOFF 글꼴 파일 만들기',
    title: '내보내기',
  },
  {
    number: '06',
    path: '/guide',
    label: '안내',
    description: '조합 원리와 키보드 조작',
    title: '안내',
  },
]

// 화면마다 다른 문서 제목을 만듭니다(KWCAG 2.2 "제목 제공").
// 홈은 "앱 이름 — 부제", 나머지 화면은 "화면 이름 — 앱 이름" 순서라 탭이 많아도 화면 이름이 먼저 보입니다.
// NAV_ITEMS[0]! 의 !는 "첫 칸이 꼭 있다"고 TypeScript에 알리는 표시입니다(목록이 위에 고정되어 있음)
export function documentTitle(page: string): string {
  return page === NAV_ITEMS[0]!.title ? `${APP_NAME} — ${page}` : `${page} — ${APP_NAME}`
}
