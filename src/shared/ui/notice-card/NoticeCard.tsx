/**
 * 화면 위에 떠서 안내를 보여 주는 카드 부품 셋(카드, 메시지, 버튼 줄)입니다.
 */
import type { JSX } from 'solid-js'
import styles from './NoticeCard.module.css'

// 카드가 받는 속성
export type NoticeCardProps = {
  active: boolean
  children: JSX.Element
}

// 알림이 없어도 안쪽 영역은 DOM에 남겨 둡니다(위 설명 참고)
export function NoticeCard(props: NoticeCardProps) {
  return (
    // 조건이 참인 클래스만 붙입니다. 이름 뒤 !는 "undefined가 아님"이라고 TypeScript에 알리는 표시입니다
    <div class={styles.card} classList={{ [styles.active!]: props.active }}>
      {props.children}
    </div>
  )
}

// 메시지가 받는 속성
export type NoticeMessageProps = {
  role: 'status' | 'alert'
  tone?: 'neutral' | 'danger'
  children?: JSX.Element
}

// role이 status면 낭독기가 하던 말이 끝난 뒤 읽고, alert면 바로 끊고 읽습니다
export function NoticeMessage(props: NoticeMessageProps) {
  return (
    <p
      role={props.role}
      class={styles.text}
      classList={{ [styles.danger!]: props.tone === 'danger' }}
    >
      {props.children}
    </p>
  )
}

// 카드 안의 버튼 줄 (상태·경고 영역 밖에 둡니다)
export function NoticeActions(props: { children: JSX.Element }) {
  return <div class={styles.actions}>{props.children}</div>
}
