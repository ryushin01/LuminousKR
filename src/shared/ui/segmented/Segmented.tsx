/**
 * "여럿 중 하나 고르기" 버튼 묶음(라디오 버튼 그룹)입니다. Ark UI SegmentGroup 위에 모양만 입혔습니다.
 */
// 숨은 네이티브 라디오를 쓰는 Ark UI 부품
import { SegmentGroup } from '@ark-ui/solid/segment-group'
// For: 배열을 돌며 항목을 그립니다(map 대신 쓰는 Solid 부품, 항목이 바뀔 때 필요한 것만 다시 그림)
import { For, type JSX, Show } from 'solid-js'
import styles from './Segmented.module.css'

// 항목 하나. <T extends string>은 "value가 어떤 문자열 유니온이든 받되 그 타입을 끝까지 유지"하는 제네릭입니다
export type SegmentedOption<T extends string> = {
  value: T
  label: JSX.Element
  accessibleLabel?: string
  description?: string
}

// 묶음이 받는 속성
export type SegmentedProps<T extends string> = {
  legend: string
  hideLegend?: boolean
  options: readonly SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  size?: 'medium' | 'small'
  disabled?: boolean
}

// satisfies: 값의 타입을 CSS 속성으로 검사하되, 타입 자체는 좁게 그대로 둡니다
const COVER = {
  clip: 'auto',
  inset: '0',
  width: '100%',
  height: '100%',
  margin: '0',
  opacity: '0',
  cursor: 'inherit',
} satisfies JSX.CSSProperties

// 제네릭 컴포넌트: 쓰는 쪽이 넘긴 options의 value 타입이 onChange로 그대로 돌아옵니다
export function Segmented<T extends string>(props: SegmentedProps<T>) {
  // 타입 가드: Ark가 주는 string | null이 우리가 아는 선택지 중 하나인지 검사해, 단언(as) 없이 T로 좁힙니다
  const isOption = (value: string | null): value is T =>
    props.options.some((option) => option.value === value)
  return (
    <SegmentGroup.Root
      class={styles.group}
      value={props.value}
      disabled={props.disabled}
      // 선택이 바뀔 때. 알려진 항목이고 현재 값과 다를 때만 위로 알립니다
      onValueChange={(details) => {
        if (isOption(details.value) && details.value !== props.value) props.onChange(details.value)
      }}
    >
      {/* 범례(그룹 이름). hideLegend면 화면에서만 숨깁니다(visually-hidden) */}
      <SegmentGroup.Label class={props.hideLegend ? 'visually-hidden' : styles.legend}>
        {props.legend}
      </SegmentGroup.Label>
      <div class={`${styles.options} ${props.size === 'small' ? styles.small : ''}`}>
        <For each={props.options}>
          {(option) => (
            <SegmentGroup.Item
              class={styles.option}
              value={option.value}
              title={option.description}
            >
              <SegmentGroup.ItemText class={styles.face}>
                {/* 접근 이름이 있으면(아이콘만 보이는 항목) 눈에 보이는 그림은 낭독기에서 감추고 이름 글자를 따로 읽게 합니다 */}
                <Show when={option.accessibleLabel} fallback={option.label}>
                  {(name) => (
                    <>
                      <span class={styles.faceInner} aria-hidden="true">
                        {option.label}
                      </span>
                      <span class="visually-hidden">{name()}</span>
                    </>
                  )}
                </Show>
              </SegmentGroup.ItemText>
              <SegmentGroup.ItemHiddenInput style={COVER} />
            </SegmentGroup.Item>
          )}
        </For>
      </div>
    </SegmentGroup.Root>
  )
}
