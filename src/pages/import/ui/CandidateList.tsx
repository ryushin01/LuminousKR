import { A } from '@solidjs/router'
import { For, Index, Show, createSignal } from 'solid-js'
import {
  type JamoKey,
  bodyFrame,
  fontProject,
  frameBox,
  homeLayout,
  jamoLabel,
} from '@/entities/font'
import { Button } from '@/shared/ui/button'
import { Icon } from '@/shared/ui/icon'
import type { RecognizedStroke } from '../lib/recognize.ts'
import type { Candidate, Importer } from '../model/importer.ts'
import styles from './ImportPage.module.css'

// 획 하나를 SVG 경로 문자열로 바꿉니다(칸 그림 위 100×100 좌표). 타원은 반원 두 개로 그립니다
function strokePath(stroke: RecognizedStroke): string {
  if (stroke.kind === 'ellipse') {
    const { cx, cy, rx, ry } = stroke
    return `M${(cx - rx) * 100} ${cy * 100}a${rx * 100} ${ry * 100} 0 1 0 ${rx * 200} 0a${rx * 100} ${ry * 100} 0 1 0 ${-rx * 200} 0`
  }
  const d = stroke.points
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${(p.x * 100).toFixed(1)} ${(p.y * 100).toFixed(1)}`)
    .join('')
  return stroke.closed ? `${d}Z` : d
}

function describe(candidate: Candidate): string {
  const width = bodyFrame(fontProject.metrics, fontProject.style)
  // 펜 굵기 비율에 본문 가로 길이를 곱해 글꼴 단위로 보여 줍니다
  const pen = Math.round(candidate.penWidth * (width.x1 - width.x0))
  return `획 ${candidate.strokes.length}개 · 펜 굵기 약 ${pen}단위`
}

/** 3단계: 인식 결과를 칸 그림과 나란히 보고 적용할 자모를 고릅니다. */
export function CandidateList(props: { importer: Importer }) {
  // 체크하면 고른 칸들의 평균 펜 굵기를 글꼴 굵기로 씁니다
  const [usePen, setUsePen] = createSignal(false)
  const [applied, setApplied] = createSignal<JamoKey[]>([])
  // 같은 자모를 둘 이상 올렸는지. 그렇다면 안내 문구를 띄웁니다
  const hasRepeats = () => {
    const keys = props.importer.candidates.map((c) => c.key)
    return new Set(keys).size < keys.length
  }

  return (
    <Show
      when={props.importer.candidates.length > 0}
      fallback={
        <p class={styles.note}>
          아직 인식한 자모가 없습니다. 위에서 양식 사진이나 PDF를 올려 주세요.
        </p>
      }
    >
      <div class={styles.stack}>
        <div class={styles.bulk}>
          <Button size="small" variant="ghost" onClick={() => props.importer.selectAll(true)}>
            모두 고르기
          </Button>
          <Button size="small" variant="ghost" onClick={() => props.importer.selectAll(false)}>
            모두 풀기
          </Button>
        </div>
        <Show when={hasRepeats()}>
          <p class={styles.note}>
            같은 자모를 여러 번 올렸습니다. 자모마다 하나만 적용하므로, 하나를 고르면 같은 자모의
            다른 칸은 풀립니다.
          </p>
        </Show>
        <ul class={styles.candidates}>
          <For each={props.importer.candidates}>
            {(candidate) => {
              // 칸 그림 위에 겹쳐 보일 자모 틀의 자리
              const frame = () =>
                frameBox(fontProject.layouts, candidate.key, homeLayout(candidate.key))
              return (
                <li
                  class={styles.candidate}
                  classList={{ [styles.candidateOn!]: candidate.selected }}
                >
                  <div class={styles.candidateImages}>
                    <img
                      class={styles.scan}
                      src={candidate.preview}
                      alt={`${jamoLabel(candidate.key)} 칸을 바로잡은 그림`}
                      width="160"
                      height="160"
                    />
                    <svg class={styles.skeleton} viewBox="0 0 100 100" aria-hidden="true">
                      <rect
                        class={styles.skeletonFrame}
                        x={frame().x0 * 100}
                        y={frame().y0 * 100}
                        width={(frame().x1 - frame().x0) * 100}
                        height={(frame().y1 - frame().y0) * 100}
                      />
                      <Index each={candidate.strokes}>
                        {(stroke) => <path d={strokePath(stroke())} />}
                      </Index>
                    </svg>
                  </div>
                  <label class={styles.check}>
                    <input
                      type="checkbox"
                      checked={candidate.selected}
                      onChange={(event) =>
                        props.importer.toggle(candidate.id, event.currentTarget.checked)
                      }
                    />
                    <span>
                      <strong>{jamoLabel(candidate.key)} 적용</strong>
                      <span class={styles.checkHint}>
                        {describe(candidate)} · {candidate.source}
                      </span>
                    </span>
                  </label>
                </li>
              )
            }}
          </For>
        </ul>
        <label class={styles.check}>
          <input
            type="checkbox"
            checked={usePen()}
            onChange={(event) => setUsePen(event.currentTarget.checked)}
          />
          <span>
            <strong>펜 굵기를 글꼴 굵기로</strong>
            <span class={styles.checkHint}>고른 칸의 평균 펜 굵기로 획 굵기를 바꿉니다</span>
          </span>
        </label>
        <div class={styles.applyRow}>
          <Button
            variant="primary"
            disabled={props.importer.selectedCount() === 0}
            onClick={() => setApplied(props.importer.apply(usePen()))}
          >
            <Icon name="check" size={18} />
            고른 자모 {props.importer.selectedCount()}자 적용
          </Button>
          <Show when={applied()[0]}>
            {(first) => (
              <A href={`/studio?jamo=${first()}`} class={styles.studioLink}>
                작업실에서 다듬기
                <Icon name="arrowRight" size={16} />
              </A>
            )}
          </Show>
        </div>
      </div>
    </Show>
  )
}
