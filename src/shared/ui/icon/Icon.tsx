/**
 * 선으로 그린 24×24 아이콘 모음입니다. 아이콘마다 SVG 경로(d 값) 한 줄만 있으면 되도록 한 부품으로 묶었습니다.
 */
import { type JSX, splitProps } from 'solid-js'

// 아이콘 이름 → SVG 경로 문자열. as const로 이름 목록이 글자 그대로 고정됩니다
const PATHS = {
  menu: 'M4 7h16M4 12h16M4 17h10',
  close: 'M6 6l12 12M18 6L6 18',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  line: 'M5 19L19 5M5 19a1.5 1.5 0 1 0 0 .01M19 5a1.5 1.5 0 1 0 0 .01',
  curve: 'M4 18c4-12 12-12 16 0',
  ellipse: 'M12 5c4.4 0 8 3.1 8 7s-3.6 7-8 7-8-3.1-8-7 3.6-7 8-7z',
  pointer: 'M6 3l12 8-5.5 1.5L10 18z',
  grid: 'M4 4h16v16H4zM4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  upload: 'M12 20V9M7 14l5-5 5 5M5 4h14',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5v14M16 5v14',
  arrowUp: 'M12 19V5M6 11l6-6 6 6',
  arrowDown: 'M12 5v14M6 13l6 6 6-6',
  arrowLeft: 'M19 12H5M11 6l-6 6 6 6',
  arrowRight: 'M5 12h14M13 6l6 6-6 6',
  check: 'M5 12l5 5 9-10',
  sparkle: 'M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3',
  reset: 'M4 12a8 8 0 1 0 2.3-5.7M4 4v5h5',
  file: 'M7 3h7l5 5v13H7zM14 3v5h5',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  plus: 'M12 5v14M5 12h14',
} as const

// keyof typeof PATHS: PATHS의 키 이름들만 허용하는 타입. 없는 이름을 쓰면 컴파일 오류가 납니다
export type IconName = keyof typeof PATHS

// SVG 속성은 모두 받되 children은 막습니다(그림은 이 부품이 정함)
type IconProps = Omit<JSX.SvgSVGAttributes<SVGSVGElement>, 'children'> & {
  name: IconName
  size?: number
}

// name으로 고른 아이콘을 그립니다
export function Icon(props: IconProps) {
  const [local, rest] = splitProps(props, ['name', 'size'])
  return (
    <svg
      width={local.size ?? 20}
      height={local.size ?? 20}
      // 그림 좌표계는 24×24로 고정하고, 실제 크기는 width·height로 늘리고 줄입니다
      viewBox="0 0 24 24"
      fill="none"
      // 선 색을 주변 글자 색에 맞춥니다. 버튼 색이 바뀌면 아이콘도 같이 바뀝니다
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      // 꾸밈이므로 화면 낭독기가 읽지 않게 합니다
      aria-hidden="true"
      {...rest}
    >
      <path d={PATHS[local.name]} />
    </svg>
  )
}
