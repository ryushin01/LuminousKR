/**
 * 탭 목록과 탭 내용 부품입니다. Ark UI Tabs 위에 모양을 입히고 키보드 동작은 그쪽에 맡깁니다.
 */
// 이 파일의 부품 이름과 겹치지 않게 별칭(as)을 붙입니다
import { Tabs as ArkTabs } from '@ark-ui/solid/tabs'
import { For, type JSX } from 'solid-js'
import styles from './Tabs.module.css'

// 탭 하나. panel은 "내용을 돌려주는 함수"라서 열린 탭의 내용만 만들 수 있습니다
export type TabItem<T extends string> = {
  id: T
  label: JSX.Element
  panel: () => JSX.Element
}

// 탭이 받는 속성
export type TabsProps<T extends string> = {
  label?: string
  labelledBy?: string
  items: readonly TabItem<T>[]
  selected: T
  onSelect: (id: T) => void
  class?: string
}

// 선택한 탭(selected)은 쓰는 쪽이 들고 있습니다(제어 컴포넌트)
export function Tabs<T extends string>(props: TabsProps<T>) {
  // Ark가 주는 값(문자열 또는 null)으로 우리 항목을 찾습니다. 못 찾으면 undefined
  const find = (value: string | null) => props.items.find((item) => item.id === value)
  return (
    <ArkTabs.Root
      class={props.class}
      value={props.selected}
      activationMode="manual"
      // 끝에서 한 번 더 누르면 처음으로 돌아갑니다
      loopFocus
      onValueChange={(details) => {
        const item = find(details.value)
        if (item && item.id !== props.selected) props.onSelect(item.id)
      }}
    >
      <ArkTabs.List
        class={styles.list}
        // 보이는 제목이 있으면 그 제목으로 이름을 잇고, 없으면 label 글자를 이름으로 씁니다
        aria-label={props.labelledBy ? undefined : props.label}
        aria-labelledby={props.labelledBy}
      >
        <For each={props.items}>
          {(item) => (
            <ArkTabs.Trigger
              class={styles.tab}
              value={item.id}
              onFocus={() => {
                if (item.id !== props.selected) props.onSelect(item.id)
              }}
            >
              {item.label}
            </ArkTabs.Trigger>
          )}
        </For>
      </ArkTabs.List>
      <For each={props.items}>
        {(item) => (
          <ArkTabs.Content class={styles.panel} value={item.id}>
            {/* 각 항목의 내용 함수를 호출해 그립니다 */}
            {item.panel()}
          </ArkTabs.Content>
        )}
      </For>
    </ArkTabs.Root>
  )
}
