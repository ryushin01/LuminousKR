/**
 * 목록에서 하나 고르는 입력칸(네이티브 <select>)입니다. 모바일에서도 기기 기본 선택창이 떠서 쓰기 쉽습니다.
 */
import { For, Show, createUniqueId } from 'solid-js'
import styles from './SelectField.module.css'

// 선택지 하나: 내부 값(value)과 화면 글자(label)
export type SelectOption<T extends string> = { value: T; label: string }

// 입력칸이 받는 속성
export type SelectFieldProps<T extends string> = {
  label: string
  value: T
  options: readonly SelectOption<T>[]
  onChange: (value: T) => void
  hint?: string
}

// 값은 쓰는 쪽이 들고 있습니다(제어 컴포넌트)
export function SelectField<T extends string>(props: SelectFieldProps<T>) {
  // label의 for와 select의 id를 이어 주는 고유 값. 이 연결로 글자를 눌러도 입력칸이 선택됩니다
  const id = createUniqueId()
  const hintId = `${id}-hint`
  return (
    <div class={styles.field}>
      <label class={styles.label} for={id}>
        {props.label}
      </label>
      <select
        id={id}
        class={styles.control}
        value={props.value}
        // 도움말이 있을 때만 입력칸에 이어 낭독기가 함께 읽게 합니다
        aria-describedby={props.hint ? hintId : undefined}
        onChange={(event) => {
          // 선택된 항목의 값은 항상 문자열로 오므로
          const value = event.currentTarget.value
          // 선택지 목록에서 같은 값의 항목을 찾아, 그 항목의 value(T 타입)를 넘깁니다
          const option = props.options.find((item) => item.value === value)
          if (option) props.onChange(option.value)
        }}
      >
        <For each={props.options}>
          {(option) => <option value={option.value}>{option.label}</option>}
        </For>
      </select>
      <Show when={props.hint}>
        <p id={hintId} class={styles.hint}>
          {props.hint}
        </p>
      </Show>
    </div>
  )
}
