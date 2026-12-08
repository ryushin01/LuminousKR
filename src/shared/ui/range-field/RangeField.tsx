/**
 * 값을 끌어서 고르는 슬라이더 입력칸입니다. 직접 만들지 않고 접근성이 검증된 Ark UI 슬라이더를 감쌌습니다.
 */
// Ark UI: 동작·키보드·ARIA만 맡고 모양은 없는 부품 모음
import { Slider } from '@ark-ui/solid/slider'
import { Show, createUniqueId } from 'solid-js'
import styles from './RangeField.module.css'

// 슬라이더가 받는 속성
export type RangeFieldProps = {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onInput: (value: number) => void
  format?: (value: number) => string
  hint?: string
  disabled?: boolean
}

// 값은 쓰는 쪽이 들고 있고(value), 바뀔 때만 onInput으로 알립니다(제어 컴포넌트)
export function RangeField(props: RangeFieldProps) {
  // 도움말 글을 손잡이에 이어 줄 id
  const hintId = `${createUniqueId()}-hint`
  // 값을 화면에 보일 글자로 바꿉니다. format이 없으면 숫자 그대로
  const text = (value: number) => (props.format ? props.format(value) : String(value))
  return (
    <Slider.Root
      class={styles.field}
      min={props.min}
      max={props.max}
      step={props.step ?? 1}
      // Ark 슬라이더는 손잡이가 여러 개일 수 있어 값이 배열입니다. 여기서는 손잡이 하나
      value={[props.value]}
      disabled={props.disabled}
      thumbAlignment="center"
      // 낭독기가 읽을 값 글자 ("76"이 아니라 "76 단위")
      getAriaValueText={(details) => text(details.value)}
      onValueChange={(details) => {
        // 손잡이가 하나뿐이라 첫 값만 씁니다. 배열 밖 접근은 undefined일 수 있어 아래에서 확인합니다
        const next = details.value[0]
        // 값이 실제로 달라졌을 때만 알려 불필요한 갱신을 막습니다
        if (next !== undefined && next !== props.value) props.onInput(next)
      }}
    >
      <div class={styles.top}>
        {/* 레이블 요소: 손잡이의 이름이 됩니다 */}
        <Slider.Label class={styles.label}>{props.label}</Slider.Label>
        <Slider.ValueText class={`${styles.output} numeric`}>{text(props.value)}</Slider.ValueText>
      </div>
      <Slider.Control class={styles.control}>
        <Slider.Track class={styles.track}>
          <Slider.Range class={styles.range} />
        </Slider.Track>
        <Slider.Thumb
          index={0}
          class={styles.thumb}
          aria-describedby={props.hint ? hintId : undefined}
        >
          {/* 폼 제출·자동 완성용 숨은 input */}
          <Slider.HiddenInput />
        </Slider.Thumb>
      </Slider.Control>
      <Show when={props.hint}>
        <p id={hintId} class={styles.hint}>
          {props.hint}
        </p>
      </Show>
    </Slider.Root>
  )
}
