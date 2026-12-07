/**
 * 진행·결과·오류를 낭독기에 알리는 한 줄 메시지 영역입니다.
 */
import styles from './StatusMessage.module.css'

// 메시지가 받는 속성
export type StatusMessageProps = {
  message: string
  kind?: 'status' | 'alert'
  tone?: 'neutral' | 'success' | 'danger'
  hidden?: boolean
  class?: string
}

// role이 알림 방식을 정합니다
export function StatusMessage(props: StatusMessageProps) {
  return (
    <p
      // status는 하던 말이 끝난 뒤, alert는 바로 읽습니다
      role={props.kind ?? 'status'}
      class={[
        props.hidden ? 'visually-hidden' : styles.message,
        styles[props.tone ?? 'neutral'],
        props.class ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {props.message}
    </p>
  )
}
