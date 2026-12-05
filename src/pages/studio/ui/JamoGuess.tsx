import { For, Show, createEffect, createMemo, createSignal, on, onCleanup } from 'solid-js'
import { jamoChar } from '@/entities/font'
import { Button } from '@/shared/ui/button'
import { StatusMessage } from '@/shared/ui/status-message'
import { JAMO_CLASSES } from '../lib/jamo-raster.ts'
import type { Editor } from '../model/editor.ts'
import { guessJamo } from '../worker/jamo-guess-client.ts'
import type { JamoCandidate } from '../worker/jamo-guess-protocol.ts'
import styles from './JamoGuess.module.css'

type Phase = 'idle' | 'loading' | 'ready' | 'error'

const BASIC: readonly string[] = JAMO_CLASSES

/** 확인 결과 문장. 받침·초성은 같은 자음으로 봅니다. */
export function jamoVerdict(target: string, top: JamoCandidate | undefined): string {
  if (!top) return ''
  if (!BASIC.includes(target)) {
    return `가장 가까운 기본 자모는 ${top.char}입니다. 겹자모·겹받침은 맞는지 따지지 않습니다.`
  }
  return top.char === target
    ? `고른 자모 ${target}의 모양으로 보입니다.`
    : `고른 자모(${target})보다 ${top.char} 모양에 더 가깝습니다. 획을 확인해 보세요.`
}

/**
 * AI 자모 확인: 그린 뼈대가 기본 자모 24자 중 어느 것에 가까운지 TensorFlow.js 모델로 알려 줍니다.
 * 처음 "지금 그림 확인"을 누를 때 워커와 모델을 받고, 그 뒤로는 그림을 고칠 때마다 다시 확인합니다.
 */
export function JamoGuess(props: { editor: Editor; guess?: typeof guessJamo }) {
  // eslint-disable-next-line solid/reactivity -- 편집기 객체와 확인 함수는 화면마다 한 번 정해지고 바뀌지 않습니다.
  const { editor, guess = guessJamo } = props
  const [armed, setArmed] = createSignal(false)
  const [phase, setPhase] = createSignal<Phase>('idle')
  const [candidates, setCandidates] = createSignal<JamoCandidate[]>([])
  const strokes = createMemo(() => [...(editor.ownDrawing()?.strokes ?? [])])
  const target = () => jamoChar(editor.key())
  let run = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  async function check() {
    const id = (run += 1)
    const list = strokes()
    if (list.length === 0) {
      setCandidates([])
      setPhase('idle')
      return
    }
    if (phase() !== 'ready') setPhase('loading')
    try {
      const result = await guess(list)
      if (id !== run) return
      setCandidates(result)
      setPhase('ready')
    } catch {
      if (id === run) setPhase('error')
    }
  }

  createEffect(
    on(
      strokes,
      () => {
        if (!armed()) return
        clearTimeout(timer)
        timer = setTimeout(() => void check(), 300)
      },
      { defer: true },
    ),
  )
  onCleanup(() => clearTimeout(timer))

  const message = createMemo(() => {
    if (!armed()) return ''
    if (phase() === 'loading') return '자모 인식 모델을 불러오는 중입니다.'
    if (phase() === 'error') return '자모 인식 모델을 불러오지 못했습니다. 다시 눌러 보세요.'
    if (strokes().length === 0) return '획을 그리면 어느 자모에 가까운지 알려 줍니다.'
    return phase() === 'ready' ? jamoVerdict(target(), candidates()[0]) : ''
  })
  const matched = () => phase() === 'ready' && candidates()[0]?.char === target()

  return (
    <div class={styles.wrap}>
      <Show when={phase() === 'ready' && strokes().length > 0}>
        <ol class={styles.list} aria-label="가까운 자모">
          <For each={candidates()}>
            {(candidate) => (
              <li class={styles.item}>
                <span class={styles.char}>{candidate.char}</span>
                <span class={styles.bar} aria-hidden="true">
                  <span style={{ width: `${Math.round(candidate.probability * 100)}%` }} />
                </span>
                <span class={`${styles.value} numeric`}>
                  {Math.round(candidate.probability * 100)}%
                </span>
              </li>
            )}
          </For>
        </ol>
      </Show>
      <Button
        size="small"
        variant="secondary"
        disabled={phase() === 'loading'}
        onClick={() => {
          setArmed(true)
          void check()
        }}
      >
        지금 그림 확인
      </Button>
      <StatusMessage
        message={message()}
        tone={phase() === 'error' ? 'danger' : matched() ? 'success' : 'neutral'}
      />
    </div>
  )
}
