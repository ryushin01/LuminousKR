import { Show, createSignal } from 'solid-js'
import { createPreviewFont } from '@/entities/font'
import { downloadFile } from '@/shared/lib/download'
import { formatBytes, formatNumber } from '@/shared/lib/format'
import { Button } from '@/shared/ui/button'
import { RangeField } from '@/shared/ui/range-field'
import { Segmented } from '@/shared/ui/segmented'
import { StatusMessage } from '@/shared/ui/status-message'
import { TextField } from '@/shared/ui/text-field'
import { renderSpecimenImage } from '../lib/specimen-image.ts'
import { SAMPLES, SAMPLE_IDS, type SampleId } from '../model/samples.ts'
import styles from './TextSpecimen.module.css'

/**
 * 글 견본: 입력한 글에 쓰인 글자만 담은 OTF를 워커에서 만들어 FontFace로 등록하고,
 * 브라우저가 그 글꼴 파일로 직접 글을 그리게 합니다 (줄바꿈·자간까지 실제와 같음).
 */
export function TextSpecimen() {
  const [sample, setSample] = createSignal<SampleId>('squirrel')
  const [text, setText] = createSignal(SAMPLES.squirrel.text)
  const [size, setSize] = createSignal(56)
  const [lineHeight, setLineHeight] = createSignal(150)
  // 글을 바꾸면 그 글의 글자만 담은 글꼴을 워커에서 새로 만듭니다
  const font = createPreviewFont(text)

  // 견본 단추를 누르면 입력 칸의 글을 그 견본 글로 바꿉니다
  const choose = (id: SampleId) => {
    setSample(id)
    setText(SAMPLES[id].text)
  }

  const status = () => {
    if (font.state() === 'building') return '미리보기 글꼴을 만드는 중입니다…'
    if (font.state() === 'error')
      return '미리보기 글꼴을 만들지 못했습니다. 글을 조금 바꾸면 다시 만듭니다.'
    const glyphs = Math.max(0, font.glyphCount() - 2)
    return `이 글에 쓰인 글자 ${formatNumber(glyphs)}자(한글·영문·숫자·문장부호)를 담은 글꼴 파일(${formatBytes(font.bytes())})로 그렸습니다.`
  }

  // 그림 저장 결과 안내(저장했습니다 / 만들지 못했습니다). 비어 있으면 보이지 않습니다
  const [saved, setSaved] = createSignal<{ message: string; failed: boolean }>()
  // 지금 보이는 글을 만든 글꼴로 캔버스에 그려 PNG로 내려받습니다. 글꼴이 준비된 뒤에만 누를 수 있습니다
  const saveImage = async () => {
    const family = font.family()
    if (!family) return
    try {
      const blob = await renderSpecimenImage({
        text: text(),
        family,
        size: size(),
        lineHeight: lineHeight() / 100,
      })
      downloadFile(blob, 'luminous-preview.png', 'image/png')
      setSaved({ message: '글 견본을 그림(luminous-preview.png)으로 저장했습니다.', failed: false })
    } catch {
      setSaved({
        message: '그림을 만들지 못했습니다. 글을 줄이거나 다시 시도해 주세요.',
        failed: true,
      })
    }
  }

  return (
    <div class={styles.wrap}>
      <Segmented
        legend="견본 글"
        value={sample()}
        onChange={choose}
        size="small"
        options={SAMPLE_IDS.map((id) => ({ value: id, label: SAMPLES[id].label }))}
      />
      <TextField
        label="미리 볼 글"
        multiline
        rows={3}
        value={text()}
        maxLength={2000}
        onInput={setText}
        hint="한글 음절·낱자(ㄱ, ㅏ …)와 영문·숫자·문장부호는 만든 글꼴로, 그 밖의 글자(한자, 이모지 등)는 운영체제 글꼴로 보입니다."
      />
      <div class={styles.controls}>
        <RangeField
          label="글자 크기"
          value={size()}
          min={16}
          max={160}
          onInput={setSize}
          format={(v) => `${v}px`}
        />
        <RangeField
          label="줄 간격"
          value={lineHeight()}
          min={100}
          max={240}
          step={5}
          onInput={setLineHeight}
          format={(v) => `${v}%`}
        />
      </div>
      <figure class={styles.figure}>
        <p
          lang="ko"
          class={styles.specimen}
          classList={{ [styles.pending!]: font.state() === 'building' }}
          style={{
            'font-family': font.family()
              ? `"${font.family()}", var(--font-body)`
              : 'var(--font-body)',
            'font-size': `${size()}px`,
            'line-height': String(lineHeight() / 100),
          }}
        >
          {text()}
        </p>
        <Show when={SAMPLES[sample()].source && text() === SAMPLES[sample()].text}>
          <figcaption class={styles.source}>{SAMPLES[sample()].source}</figcaption>
        </Show>
      </figure>
      <StatusMessage message={status()} tone={font.state() === 'error' ? 'danger' : 'neutral'} />
      <div class={styles.actions}>
        <Button
          size="small"
          disabled={font.state() !== 'ready' || text().trim() === ''}
          onClick={() => void saveImage()}
        >
          그림으로 저장(PNG)
        </Button>
        <Show when={saved()}>
          {(result) => (
            <StatusMessage
              message={result().message}
              tone={result().failed ? 'danger' : 'success'}
            />
          )}
        </Show>
      </div>
    </div>
  )
}
