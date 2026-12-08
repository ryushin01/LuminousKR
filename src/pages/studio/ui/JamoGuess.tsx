import { For, Show, createEffect, createMemo, createSignal, on, onCleanup } from 'solid-js'
import { jamoChar } from '@/entities/font'
import { Button } from '@/shared/ui/button'
import { StatusMessage } from '@/shared/ui/status-message'
import { JAMO_CLASSES } from '../lib/jamo-raster.ts'
import { useEditor } from '../model/editor-context.ts'
import { guessJamo } from '../worker/jamo-guess-client.ts'
import type { JamoCandidate } from '../worker/jamo-guess-protocol.ts'
import styles from './JamoGuess.module.css'

// 인식 모델의 상태: 대기 / 불러오는 중 / 준비됨 / 오류
type Phase = 'idle' | 'loading' | 'ready' | 'error'

const BASIC: readonly string[] = JAMO_CLASSES

/** 확인 결과 문장. 받침·초성은 같은 자음으로 봅니다. */
// 결과 문장: 고른 자모와 가장 가까운 후보가 같으면 칭찬, 다르면 어디에 더 가까운지 알립니다. 기본 24자가 아닌 자모(겹자모 등)는 맞는지 따지지 않습니다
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
// props.guess: 시험에서 가짜 인식 함수를 끼워 넣는 자리(의존성 주입). 없으면 실제 워커를 씁니다
export function JamoGuess(props: { guess?: typeof guessJamo }) {
  const editor = useEditor()
  // 사용자가 "지금 그림 확인"을 한 번이라도 눌렀는지. 누르기 전에는 모델을 받지 않습니다(데이터 절약)
  const [armed, setArmed] = createSignal(false)
  const [phase, setPhase] = createSignal<Phase>('idle')
  const [candidates, setCandidates] = createSignal<JamoCandidate[]>([])
  const strokes = createMemo(() => [...(editor.ownDrawing()?.strokes ?? [])])
  const target = () => jamoChar(editor.key())
  // 요청 번호. 오래 걸린 옛 요청의 결과가 새 결과를 덮지 않게 비교합니다
  let run = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  // 획이 없으면 후보를 비우고, 있으면 워커에 물어 후보를 받습니다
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
      const result = await (props.guess ?? guessJamo)(list)
      // 기다리는 사이 새 요청이 생겼으면 이 결과는 버립니다
      if (id !== run) return
      setCandidates(result)
      setPhase('ready')
    } catch {
      if (id === run) setPhase('error')
    }
  }

  // 그림이 바뀔 때마다(armed 뒤에만) 0.3초 쉬었다가 다시 확인합니다(디바운스)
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
        {/* 확률 막대 그래프는 숫자 글자로도 보이게 해서 색·길이에 의존하지 않습니다(aria-hidden은 막대에만) */}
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
