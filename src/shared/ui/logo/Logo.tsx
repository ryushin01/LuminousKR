/**
 * 로고 그림(이미지)을 보여 주는 부품입니다.
 */
// Vite는 이미지 import를 "빌드된 파일의 주소 문자열"로 바꿔 줍니다
import logoUrl from './logo.svg'

// size를 안 주면 32px. 이미지 안의 둥근 모서리는 style로 줍니다
export function LogoMark(props: { size?: number; class?: string }) {
  return (
    <img
      class={props.class}
      src={logoUrl}
      width={props.size ?? 32}
      height={props.size ?? 32}
      // 비워 두면 장식 이미지로 취급되어 낭독기가 건너뜁니다
      alt=""
      style={{ 'border-radius': '22%' }}
    />
  )
}
