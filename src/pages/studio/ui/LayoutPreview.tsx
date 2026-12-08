import { For, createMemo } from 'solid-js'
import {
  LAYOUT_INFO,
  type RenderItem,
  createRenderedGlyphs,
  layoutsOf,
  parseJamoKey,
  sampleSyllable,
} from '@/entities/font'
import { GlyphView } from '@/entities/font'
import { formatNumber } from '@/shared/lib/format'
import { useEditor } from '../model/editor-context.ts'
import styles from './LayoutPreview.module.css'

// 초성이 쓰이는 음절 수 = 모음 21 × 받침 28 = 588, 중성 = 초성 19 × 받침 28 = 532, 종성 = 초성 19 × 모음 21 = 399
const SYLLABLES_PER_ROLE = { L: 21 * 28, V: 19 * 28, T: 19 * 21 } as const

/** 지금 자모가 배치마다 어떻게 놓이는지 음절로 보여 주고, 누르면 그 배치를 고칩니다. */
export function LayoutPreview() {
  const editor = useEditor()
  const layouts = () => layoutsOf(editor.key())
  // 배치마다 대표 음절 하나씩을 워커에 그려 달라고 요청할 목록
  const items = createMemo<RenderItem[]>(() =>
    layouts().map((layout) => ({ type: 'char', char: sampleSyllable(editor.key(), layout) })),
  )
  // 워커가 돌려주는 윤곽(비동기). 아직 안 왔으면 undefined라 GlyphView가 자리표시를 보여 줍니다
  const glyphs = createRenderedGlyphs(items)
  return (
    <div class={styles.wrap}>
      <ul class={styles.list}>
        <For each={layouts()}>
          {(layout, index) => {
            const char = () => sampleSyllable(editor.key(), layout)
            return (
              <li>
                <button
                  type="button"
                  class={styles.cell}
                  // 지금 고치는 배치를 눌림 상태로 알립니다(토글 버튼)
                  aria-pressed={editor.layout() === layout ? 'true' : 'false'}
                  onClick={() => editor.selectLayout(layout)}
                >
                  <GlyphView glyph={glyphs()?.[index()]} class={styles.glyph} />
                  <span class={styles.caption}>
                    {char()}
                    <span class="visually-hidden">
                      {' '}
                      — {LAYOUT_INFO[layout].sample} 모양 배치 고치기
                    </span>
                  </span>
                </button>
              </li>
            )
          }}
        </For>
      </ul>
      <p class={styles.note}>
        이 자모는 11,172자 가운데{' '}
        <strong class="numeric">
          {formatNumber(SYLLABLES_PER_ROLE[parseJamoKey(editor.key()).role])}자
        </strong>
        에 들어갑니다.
      </p>
    </div>
  )
}
