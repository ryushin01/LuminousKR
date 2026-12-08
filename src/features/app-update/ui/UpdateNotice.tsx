/**
 * 앱 파일을 받지 못했을 때(새 버전이 배포됐거나 연결이 끊김) 새로 고침을 안내합니다.
 * 새로 고치면 잃는 작업이 있으면 새로 고치지 않고 까닭을 알려 사용자가 고르게 합니다.
 */
import { Show, createSignal } from 'solid-js'
// flushProjectSave: 기다리던 자동 저장을 지금 바로 씁니다. 저장에 성공했는지 돌려줍니다
import { flushProjectSave, inPlaceUnreadableOnlyHere } from '@/entities/font'
// 앱 파일 받기 실패 여부(반응형 값). app 층이 vite:preloadError에서 켭니다
import { assetLoadFailed } from '@/shared/lib/app-update'
import { Button } from '@/shared/ui/button'
import { Icon } from '@/shared/ui/icon'
import { NoticeActions, NoticeCard, NoticeMessage } from '@/shared/ui/notice-card'

// 세 가지 중 하나만 가지는 유니온 타입
export type ReloadBlock = 'changes' | 'unreadable' | 'both'

// 화면만 그리는 부품이 받는 속성. 저장 상태를 직접 읽지 않아 시험·스토리에서 값만 넣어 볼 수 있습니다
export type UpdateNoticeViewProps = {
  failed: boolean
  blocked: ReloadBlock | null
  onReload: () => void
  onForceReload: () => void
}

export const UPDATE_NOTICE_TEXT =
  '앱 파일을 받지 못했습니다. 새 버전이 나왔거나 연결이 끊겼을 수 있습니다. 작업은 자동 저장되어 있으니 새로 고쳐 주세요.'

// Record<키, 값>: 위 세 가지 까닭마다 안내 글과 버튼 이름을 하나씩 반드시 갖게 합니다(빠뜨리면 컴파일 오류)
const BLOCKED: Record<ReloadBlock, { text: string; discard: string }> = {
  changes: {
    text: '자동 저장하지 못한 변경이 있어 새로 고치지 않았습니다. 작업실이나 내보내기에서 프로젝트 파일(.json)로 저장한 뒤 새로 고치거나, 그 변경을 버리고 새로 고치세요.',
    discard: '변경을 버리고 새로 고침',
  },
  unreadable: {
    text: "이 탭에만 남은 원래 작업(열지 못하고 보관하지도 못한 저장)이 있어 새로 고치지 않았습니다. 화면 아래 안내의 '원래 작업 받기'로 받아 둔 뒤 새로 고치거나, 원래 작업을 버리고 새로 고치세요.",
    discard: '원래 작업을 버리고 새로 고침',
  },
  both: {
    text: "자동 저장하지 못한 변경과 이 탭에만 남은 원래 작업(열지 못하고 보관하지도 못한 저장)이 있어 새로 고치지 않았습니다. 프로젝트 파일(.json)로 저장하고 화면 아래 안내의 '원래 작업 받기'로 받아 둔 뒤 새로 고치거나, 모두 버리고 새로 고치세요.",
    discard: '모두 버리고 새로 고침',
  },
}

// 새로 고치지 않은 까닭과 할 일
export const reloadBlockedText = (block: ReloadBlock) => BLOCKED[block].text

// 잃는 것을 버리고 새로 고치는 버튼의 이름
export const reloadDiscardLabel = (block: ReloadBlock) => BLOCKED[block].discard

// 앱 파일을 받지 못했을 때의 새로 고침 안내 (경고 영역은 처음부터 DOM에, 버튼은 영역 밖)
export function UpdateNoticeView(props: UpdateNoticeViewProps) {
  // 실패가 아니면 빈 글자. 영역은 남기고 글자만 바꿔야 낭독기가 읽습니다
  const text = () => {
    if (!props.failed) return ''
    return props.blocked ? reloadBlockedText(props.blocked) : UPDATE_NOTICE_TEXT
  }
  return (
    <NoticeCard active={props.failed}>
      <NoticeMessage role="alert">{text()}</NoticeMessage>
      <Show when={props.failed}>
        <NoticeActions>
          <Show
            when={props.blocked}
            fallback={
              <Button size="small" variant="primary" onClick={() => props.onReload()}>
                <Icon name="reset" size={16} />
                새로 고침
              </Button>
            }
          >
            {/* Show에 함수를 자식으로 주면 when 값(null이 아님이 확정된 값)을 인자로 받습니다. block()은 호출해서 읽습니다 */}
            {(block) => (
              <Button size="small" variant="danger" onClick={() => props.onForceReload()}>
                <Icon name="reset" size={16} />
                {reloadDiscardLabel(block())}
              </Button>
            )}
          </Show>
        </NoticeActions>
      </Show>
    </NoticeCard>
  )
}

// 잃는 것 두 가지 여부를 하나의 까닭으로 합칩니다
function lossOf(changes: boolean, unreadable: boolean): ReloadBlock | null {
  if (changes && unreadable) return 'both'
  if (changes) return 'changes'
  return unreadable ? 'unreadable' : null
}

// 새로 고치기 전에 기다리던(또는 실패한) 자동 저장을 바로 씁니다. 그래도 새로 고치면 잃는 것이 남으면
// (저장 공간 초과로 쓰지 못한 변경, 이 탭에만 남은 원래 작업) 새로 고치지 않고 그 까닭을 돌려줍니다.
export function reloadApp(discard: ReloadBlock | null = null): ReloadBlock | null {
  // !flushProjectSave(): 저장에 실패했다면 잃는 변경이 있다는 뜻
  const loss = lossOf(!flushProjectSave(), inPlaceUnreadableOnlyHere())
  // 잃을 것이 있는데, 사용자가 그것까지 버리기로 확인하지 않았다면 새로 고치지 않고 까닭을 돌려줍니다
  if (loss !== null && discard !== 'both' && discard !== loss) return loss
  // 여기서 페이지가 다시 열리므로 아래 return은 사실상 도달하지 않지만, 형식상 null을 돌려줍니다
  location.reload()
  return null
}

// 저장 상태와 화면을 이어 주는 부품. blocked는 "지금 알리고 있는 까닭"입니다
export function UpdateNotice() {
  // createSignal: 바뀌면 화면이 따라 바뀌는 값 하나. [읽기 함수, 쓰기 함수] 쌍을 돌려줍니다
  const [blocked, setBlocked] = createSignal<ReloadBlock | null>(null)
  return (
    <UpdateNoticeView
      failed={assetLoadFailed()}
      blocked={blocked()}
      onReload={() => setBlocked(reloadApp())}
      onForceReload={() => setBlocked(reloadApp(blocked()))}
    />
  )
}
