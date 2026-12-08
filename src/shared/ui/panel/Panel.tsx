/**
 * 제목이 있는 반투명 판(section)입니다. 화면의 한 덩어리를 감싸는 데 씁니다.
 */
// createUniqueId: 서버·브라우저에서 같은 값이 나오는 고유한 id를 만듭니다
import { type JSX, Show, createUniqueId } from 'solid-js'
// Dynamic: 태그 이름(h2·h3)을 값으로 골라 그리는 부품
import { Dynamic } from 'solid-js/web'
import styles from './Panel.module.css'

// 판이 받는 속성
export type PanelProps = {
  title: string
  number?: string
  description?: JSX.Element
  actions?: JSX.Element
  children: JSX.Element
  class?: string
  headingLevel?: 2 | 3
}

// 제목이 있는 반투명 판 (section + h2)
export function Panel(props: PanelProps) {
  // 제목 요소와 section을 이어 줄 id
  const id = createUniqueId()
  return (
    // 이 영역의 이름을 제목 요소에서 가져오게 합니다(낭독기가 "○○ 영역"으로 읽음)
    <section class={`${styles.panel} ${props.class ?? ''}`} aria-labelledby={id}>
      <div class={styles.head}>
        <div class={styles.titles}>
          {/* 기본은 h2, headingLevel이 3이면 h3. 제목 단계가 건너뛰지 않게 쓰는 쪽이 고릅니다 */}
          <Dynamic component={props.headingLevel === 3 ? 'h3' : 'h2'} id={id} class={styles.title}>
            <Show when={props.number}>
              <span class={`${styles.number} numeric`}>{props.number}</span>
            </Show>
            {props.title}
          </Dynamic>
          <Show when={props.description}>
            <p class={styles.description}>{props.description}</p>
          </Show>
        </div>
        <Show when={props.actions}>
          <div class={styles.actions}>{props.actions}</div>
        </Show>
      </div>
      {props.children}
    </section>
  )
}
