/**
 * 화면 맨 위의 번호·이름·큰 제목 부분입니다. 화면마다 h1이 하나씩 있도록 이 부품이 맡습니다.
 */
// Show: 조건이 참일 때만 안쪽을 그립니다(if 대신 쓰는 Solid의 부품)
import { type JSX, Show } from 'solid-js'
import styles from './PageHeader.module.css'

// 머리글이 받는 속성
export type PageHeaderProps = {
  number: string
  label: string
  title: JSX.Element
  lead?: JSX.Element
  children?: JSX.Element
}

// 번호 붙은 이름과 큰 제목(h1)
export function PageHeader(props: PageHeaderProps) {
  return (
    <header class={styles.header}>
      <p class={styles.eyebrow}>
        <span class={`${styles.number} numeric`}>{props.number}</span>
        {/* 번호와 이름 사이의 줄표는 장식이라 낭독기가 읽지 않게 합니다 */}
        <span aria-hidden="true">—</span>
        {props.label}
      </p>
      <h1 class={styles.title}>{props.title}</h1>
      {/* 설명 글(lead)이 있을 때만 그립니다 */}
      <Show when={props.lead}>
        <p class={styles.lead}>{props.lead}</p>
      </Show>
      {props.children}
    </header>
  )
}
