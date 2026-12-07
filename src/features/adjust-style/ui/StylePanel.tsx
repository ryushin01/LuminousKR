/**
 * 글꼴 전체의 획 스타일(굵기·대비·기울기·끝 모양·꺾임 모양)과 글자 크기를 바꾸는 판입니다.
 * 값은 프로젝트 데이터(entities/font)에 들어가고, 글자는 그 값으로 다시 그려집니다.
 */
import { Show } from 'solid-js'
// editProject: 프로젝트를 고치는 유일한 길(되돌리기 기록도 여기서 쌓임). fontProject: 지금 프로젝트(반응형 저장소)
import { type CapStyle, type JoinStyle, editProject, fontProject } from '@/entities/font'
import { RangeField } from '@/shared/ui/range-field'
import { Segmented } from '@/shared/ui/segmented'
import styles from './StylePanel.module.css'

// 획 끝 모양 선택지. value는 내부 값, label은 화면 글자, description은 설명(마우스를 올리면 보임)
const CAPS: { value: CapStyle; label: string; description: string }[] = [
  { value: 'round', label: '둥근 끝', description: '획 끝을 반원으로 둥글게' },
  { value: 'square', label: '각진 끝', description: '획 끝을 굵기의 절반만큼 네모로 늘임' },
  { value: 'butt', label: '잘린 끝', description: '획 끝을 뼈대 끝에서 바로 자름' },
]

// 획이 꺾이는 곳의 모양 선택지
const JOINS: { value: JoinStyle; label: string; description: string }[] = [
  { value: 'round', label: '둥근 꺾임', description: '꺾이는 곳을 둥글게' },
  { value: 'miter', label: '뾰족 꺾임', description: '꺾이는 곳을 뾰족하게' },
  { value: 'bevel', label: '깎은 꺾임', description: '꺾이는 곳의 모서리를 비스듬히 깎음' },
]

// showMetrics가 참일 때만 글자 너비·높이·여백 슬라이더도 보입니다
export function StylePanel(props: { showMetrics?: boolean }) {
  // 함수로 감싸 두면 값이 바뀔 때마다 화면이 따라 바뀝니다(Solid의 반응형 읽기)
  const style = () => fontProject.style
  const metrics = () => fontProject.metrics
  return (
    <div class={styles.panel}>
      <RangeField
        label="굵기"
        value={style().weight}
        min={30}
        max={180}
        // d는 프로젝트의 복사본(draft)입니다. 값을 넣으면 Immer 식으로 새 상태가 만들어지고, void는 대입식의 값을 버려 콜백이 아무것도 돌려주지 않게 합니다.
        // coalesce 이름이 같은 연속 변경은 되돌리기 한 번으로 묶입니다(슬라이더를 끄는 동안)
        onInput={(v) => editProject((d) => void (d.style.weight = v), { coalesce: 'style-weight' })}
        format={(v) => `${v} 단위`}
        hint="세로획 굵기입니다 (1em = 1000 단위)."
      />
      <RangeField
        label="가로획 대비"
        // 저장값은 0.3~1 소수이고, 화면에서는 30~100(%)로 보여 줍니다
        value={Math.round(style().contrast * 100)}
        min={30}
        max={100}
        onInput={(v) =>
          editProject((d) => void (d.style.contrast = v / 100), { coalesce: 'style-contrast' })
        }
        format={(v) => `${v}%`}
        hint="가로획을 세로획보다 얼마나 가늘게 할지 정합니다."
      />
      <RangeField
        label="기울기"
        value={style().slant}
        min={0}
        max={15}
        onInput={(v) => editProject((d) => void (d.style.slant = v), { coalesce: 'style-slant' })}
        format={(v) => `${v}도`}
      />
      {/* 하나만 고르는 버튼 묶음 */}
      <Segmented
        legend="획 끝 모양"
        size="small"
        value={style().cap}
        onChange={(v) => editProject((d) => void (d.style.cap = v))}
        options={CAPS}
      />
      <Segmented
        legend="꺾이는 곳 모양"
        size="small"
        value={style().join}
        onChange={(v) => editProject((d) => void (d.style.join = v))}
        options={JOINS}
      />
      <Show when={props.showMetrics}>
        <RangeField
          label="한글 글자 너비"
          value={metrics().advance}
          min={800}
          max={1100}
          step={10}
          onInput={(v) =>
            editProject((d) => void (d.metrics.advance = v), { coalesce: 'metrics-advance' })
          }
          format={(v) => `${v} 단위`}
        />
        <RangeField
          label="한글 글자 높이"
          value={metrics().height}
          min={700}
          max={960}
          step={10}
          onInput={(v) =>
            editProject((d) => void (d.metrics.height = v), { coalesce: 'metrics-height' })
          }
          format={(v) => `${v} 단위`}
          hint="획 바깥까지 포함한 글자 몸의 높이입니다."
        />
        <RangeField
          label="좌우 여백"
          value={metrics().sideBearing}
          min={0}
          max={120}
          step={2}
          onInput={(v) =>
            editProject((d) => void (d.metrics.sideBearing = v), { coalesce: 'metrics-side' })
          }
          format={(v) => `${v} 단위`}
          hint="글자 양옆의 여백입니다. 한글과 영문에 함께 쓰입니다."
        />
      </Show>
    </div>
  )
}
