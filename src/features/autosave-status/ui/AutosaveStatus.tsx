/**
 * 자동 저장 상태를 읽어 AutosaveNotice에 넘기는 연결 부품입니다.
 */
// createEffect: 값이 바뀔 때 실행되는 부수 효과. on: 어떤 값을 지켜볼지 정확히 정하는 도우미. onCleanup: 부품이 사라질 때 정리
import { createEffect, createSignal, on, onCleanup } from 'solid-js'
import {
  discardInPlaceUnreadable,
  discardKeptUnreadable,
  inPlaceUnreadableState,
  inPlaceUnreadableText,
  keptUnreadableTexts,
  projectSaveFailure,
  projectSavePausedByOtherTab,
  projectSyncedAt,
} from '@/entities/font'
import { downloadFile } from '@/shared/lib/download'
import { AutosaveNotice } from './AutosaveNotice.tsx'

export const SYNCED_NOTICE_MS = 8000

// 글자를 .json 파일로 내려받게 합니다
const saveJson = (text: string, name: string) => downloadFile(text, name, 'application/json')

export function AutosaveStatus() {
  const [synced, setSynced] = createSignal(false)
  // 알림을 끌 타이머. 새 알림이 오면 이전 타이머를 지우고 다시 겁니다
  let timer: ReturnType<typeof setTimeout> | undefined

  createEffect(
    // defer: true는 처음 한 번의 실행을 건너뛰고 값이 실제로 바뀔 때부터 반응하게 합니다
    on(
      projectSyncedAt,
      (at) => {
        if (!at) return
        setSynced(true)
        clearTimeout(timer)
        timer = setTimeout(() => setSynced(false), SYNCED_NOTICE_MS)
      },
      { defer: true },
    ),
  )
  // 부품이 사라질 때 타이머를 정리해, 사라진 뒤에 상태를 바꾸는 일을 막습니다
  onCleanup(() => clearTimeout(timer))

  // index번째 보관한 원문을 내려받습니다. 하나만 있으면 이름에 번호를 붙이지 않습니다
  const downloadKept = (index: number) => {
    const kept = keptUnreadableTexts()
    // 배열 밖 번호면 undefined라서 아래에서 확인합니다
    const entry = kept[index]
    if (!entry) return
    const suffix = kept.length > 1 ? `-${index + 1}` : ''
    saveJson(entry.text, `luminous-kr-kept-project${suffix}.json`)
  }
  // null은 "원래 작업이 없음"이라서 빈 글자('')와 구분해 확인합니다
  const downloadInPlace = () => {
    const text = inPlaceUnreadableText()
    if (text !== null) saveJson(text, 'luminous-kr-unreadable-project.json')
  }

  return (
    <AutosaveNotice
      synced={synced()}
      failure={projectSaveFailure()}
      keptCount={keptUnreadableTexts().length}
      inPlace={inPlaceUnreadableState()}
      pausedByOtherTab={projectSavePausedByOtherTab()}
      onDownloadKept={downloadKept}
      onDiscardKept={discardKeptUnreadable}
      onDownloadInPlace={downloadInPlace}
      onDiscardInPlace={discardInPlaceUnreadable}
      onReload={() => location.reload()}
    />
  )
}
