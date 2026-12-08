/**
 * 글자 한 줄(input) 또는 여러 줄(textarea) 입력칸입니다. 레이블·도움말·오류를 낭독기에 이어 주는 일을 이 부품이 맡습니다.
 */
import { Show, createUniqueId } from 'solid-js'
import styles from './TextField.module.css'

// 입력칸이 받는 속성
export type TextFieldProps = {
  label: string
  value: string
  onInput: (value: string) => void
  hint?: string
  error?: string
  required?: boolean
  multiline?: boolean
  rows?: number
  maxLength?: number
  autocomplete?: string
  inputMode?: 'text' | 'decimal' | 'numeric'
  spellcheck?: boolean
  lang?: string
}

// 값은 쓰는 쪽이 들고 있습니다(제어 컴포넌트)
export function TextField(props: TextFieldProps) {
  const id = createUniqueId()
  // 도움말과 오류 글을 입력칸에 이을 id들
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  // 도움말·오류 중 있는 것의 id를 공백으로 이어 aria-describedby에 줍니다. 둘 다 없으면 속성을 아예 뺍니다(undefined)
  const describedBy = () =>
    [props.hint ? hintId : '', props.error ? errorId : ''].filter(Boolean).join(' ') || undefined
  // input과 textarea가 함께 쓰는 속성. 함수로 만들어 두어야 값이 바뀔 때 따라 갑니다
  const shared = () => ({
    id,
    class: styles.control,
    value: props.value,
    required: props.required,
    maxLength: props.maxLength,
    spellcheck: props.spellcheck,
    lang: props.lang,
    // 오류가 있을 때만 "잘못된 값"으로 표시합니다. as const는 타입을 'true' 글자로 고정합니다
    'aria-invalid': props.error ? ('true' as const) : undefined,
    'aria-describedby': describedBy(),
    'aria-errormessage': props.error ? errorId : undefined,
  })
  return (
    <div class={styles.field}>
      {/* placeholder가 아니라 진짜 레이블로 입력칸 이름을 줍니다(for와 id가 짝) */}
      <label class={styles.label} for={id}>
        {props.label}
        {/* 필수 칸은 색이 아니라 글자로도 알립니다 */}
        <Show when={props.required}>
          <span class={styles.required}>{' (필수)'}</span>
        </Show>
      </label>
      {/* multiline이면 textarea, 아니면 input */}
      <Show
        when={props.multiline}
        fallback={
          <input
            {...shared()}
            type="text"
            autocomplete={props.autocomplete}
            inputMode={props.inputMode}
            onInput={(event) => props.onInput(event.currentTarget.value)}
          />
        }
      >
        <textarea
          {...shared()}
          rows={props.rows ?? 4}
          onInput={(event) => props.onInput(event.currentTarget.value)}
        />
      </Show>
      <Show when={props.hint}>
        <p id={hintId} class={styles.hint}>
          {props.hint}
        </p>
      </Show>
      <Show when={props.error}>
        <p id={errorId} class={styles.error}>
          {props.error}
        </p>
      </Show>
    </div>
  )
}
