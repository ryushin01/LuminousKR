/**
 * 진행률을 별자리처럼 칸이 하나씩 켜지는 그림으로 보여 줍니다(꾸밈). 진행 수치는 옆의 progress와 문구로 따로 알립니다.
 */
import { createEffect, onMount } from 'solid-js'
import { SYLLABLE_COUNT } from '@/shared/lib/hangul'
import { HANGUL_GLYPHS } from '../model/exporter.ts'
import styles from './ConstellationProgress.module.css'

/** 초성 19개 묶음(가로 28 종성 × 세로 21 중성)을 5×4로 늘어놓은 11,172칸 */
// 음절 표를 블록으로 나눠 배치합니다. 한 블록은 종성 28 × 중성 21 = 588칸으로, 초성 하나에 해당하는 음절 묶음입니다
const COLS_PER_BLOCK = 28
const ROWS_PER_BLOCK = 21
const BLOCKS_PER_ROW = 5
const CELL = 4
const GAP = 1
const BLOCK_GAP = 10
// 음절보다 먼저 조합되는 호환 자모 수(51). 진행 수에서 빼야 음절 칸과 맞습니다
const COMPAT = HANGUL_GLYPHS - SYLLABLE_COUNT
const BLOCK_W = COLS_PER_BLOCK * (CELL + GAP)
const BLOCK_H = ROWS_PER_BLOCK * (CELL + GAP)
const WIDTH = BLOCKS_PER_ROW * BLOCK_W + (BLOCKS_PER_ROW - 1) * BLOCK_GAP
const HEIGHT = 4 * BLOCK_H + 3 * BLOCK_GAP

// 음절 번호를 캔버스 위치로 바꿉니다: 블록 위치 + 블록 안의 행·열
function cellPosition(syllableIndex: number): [number, number] {
  const block = Math.floor(syllableIndex / (COLS_PER_BLOCK * ROWS_PER_BLOCK))
  const inBlock = syllableIndex % (COLS_PER_BLOCK * ROWS_PER_BLOCK)
  const row = Math.floor(inBlock / COLS_PER_BLOCK)
  const col = inBlock % COLS_PER_BLOCK
  const bx = (block % BLOCKS_PER_ROW) * (BLOCK_W + BLOCK_GAP)
  const by = Math.floor(block / BLOCKS_PER_ROW) * (BLOCK_H + BLOCK_GAP)
  return [bx + col * (CELL + GAP), by + row * (CELL + GAP)]
}

/**
 * 조합된 음절이 별처럼 하나씩 켜지는 진행 그림 (꾸밈).
 * 진행 정도는 옆의 <progress>와 상태 문구로 따로 알립니다.
 */
export function ConstellationProgress(props: { done: number; complete: boolean }) {
  let canvas!: HTMLCanvasElement
  let lit = 0

  // 빈 칸 그림을 다시 그리고 켜진 칸 수를 0으로 되돌립니다
  const reset = (context: CanvasRenderingContext2D) => {
    context.clearRect(0, 0, WIDTH, HEIGHT)
    context.fillStyle = 'rgba(255,255,255,0.07)'
    for (let i = 0; i < SYLLABLE_COUNT; i++) {
      const [x, y] = cellPosition(i)
      context.fillRect(x, y, CELL, CELL)
    }
    lit = 0
  }

  onMount(() => {
    // 고해상도 화면에서 선명하게 그리려고 화소 비율을 맞춥니다(최대 2배)
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = WIDTH * ratio
    canvas.height = HEIGHT * ratio
    const context = canvas.getContext('2d')
    if (!context) return
    context.scale(ratio, ratio)
    reset(context)
  })

  createEffect(() => {
    const context = canvas?.getContext('2d')
    if (!context) return
    // 완료면 전체, 아니면 진행 수에서 호환 자모를 뺀 값을 음절 칸 수로 씁니다
    const target = Math.max(
      0,
      Math.min(SYLLABLE_COUNT, (props.complete ? HANGUL_GLYPHS : props.done) - COMPAT),
    )
    // 진행이 뒤로 가면(새 만들기) 다시 그리고, 앞으로 가면 새로 켜진 칸만 칠합니다
    if (target < lit) reset(context)
    context.fillStyle = '#ffe9d4'
    context.shadowColor = 'rgba(255,140,70,0.9)'
    // 켜진 칸에 은은한 빛 번짐 효과
    context.shadowBlur = 6
    for (let i = lit; i < target; i++) {
      const [x, y] = cellPosition(i)
      context.fillRect(x, y, CELL, CELL)
    }
    context.shadowBlur = 0
    lit = target
  })

  return (
    <canvas
      ref={canvas}
      class={styles.canvas}
      style={{ 'aspect-ratio': `${WIDTH} / ${HEIGHT}` }}
      aria-hidden="true"
    />
  )
}
