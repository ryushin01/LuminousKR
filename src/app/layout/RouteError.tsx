/**
 * 화면을 그리다 난 오류를 보여 주는 대체 화면(오류 경계의 fallback)입니다.
 */
import { Show, createSignal, onMount, untrack } from 'solid-js'
import {
  type ReloadBlock,
  reloadApp,
  reloadBlockedText,
  reloadDiscardLabel,
} from '@/features/app-update'
import { isAssetLoadError, reportAssetLoadFailure } from '@/shared/lib/app-update'
import { Button } from '@/shared/ui/button'
import { Icon } from '@/shared/ui/icon'
import { PageHeader } from '@/shared/ui/page-header'
import styles from './AppShell.module.css'

// 오류 경계가 넘겨 주는 두 가지: 난 오류와 "다시 그리기" 함수
export type RouteErrorProps = {
  // catch한 값은 무엇이든 될 수 있어 unknown입니다. 쓰기 전에 종류를 확인해야 합니다
  error: unknown
  reset: () => void
}

/** 앱 파일을 받지 못한 경우(배포 뒤 열린 탭, 연결 끊김)는 새로 고침을, 그 밖에는 다시 시도도 함께 보여 줍니다 */
export function RouteError(props: RouteErrorProps) {
  // untrack: 안에서 읽은 반응형 값을 추적하지 않고 지금 값만 읽습니다. 오류마다 대체 화면을 새로 그리므로 처음 값이면 충분합니다
  const asset = untrack(() => isAssetLoadError(props.error))
  // 새로 고치면 잃는 것이 있어 새로 고치지 않았을 때 그 까닭(없으면 null)
  const [blocked, setBlocked] = createSignal<ReloadBlock | null>(null)
  // 함수로 만들어 두면 blocked가 바뀔 때마다 화면 글자가 따라 바뀝니다
  const blockedText = () => {
    const block = blocked()
    return block ? reloadBlockedText(block) : ''
  }
  // 화면에 붙은 뒤 한 번: 받지 못한 경우면 앱 전체 알림도 켭니다
  onMount(() => {
    if (asset) reportAssetLoadFailure()
    // 원인을 개발자 도구에서 볼 수 있게 남깁니다(서버가 없어 따로 모으지 않음)
    console.error(props.error)
  })
  return (
    <div class={styles.errorPage}>
      <PageHeader
        number="!"
        label="문제"
        // 오류 종류에 따라 제목과 안내를 다르게 보여 줍니다
        title={asset ? '화면을 불러오지 못했습니다' : '화면을 그리다 문제가 생겼습니다'}
        lead={
          asset
            ? '새 버전이 나왔거나 연결이 끊겼을 수 있습니다. 작업은 자동 저장되어 있으니 새로 고쳐 주세요.'
            : '작업은 자동 저장되어 있습니다. 다시 시도해 보고, 계속되면 새로 고쳐 주세요.'
        }
      >
        {/* 새로 고치면 잃는 것이 있어 새로 고치지 않았을 때의 안내(영역은 처음부터 두고 글자만 바꿈). role="alert": 글자가 바뀌면 화면 낭독기가 바로 읽습니다. 영역을 처음부터 두어야 바뀐 글자를 읽어 줍니다 */}
        <p role="alert" class={styles.errorAlert}>
          {blockedText()}
        </p>
        <div class={styles.errorActions}>
          {/* Show: 조건에 따라 보여 주는 Solid의 도구. when이 참이 아니면 fallback을 그립니다 */}
          <Show
            when={blocked()}
            fallback={
              <Button variant="primary" onClick={() => setBlocked(reloadApp())}>
                <Icon name="reset" size={18} />
                새로 고침
              </Button>
            }
          >
            {/* when이 참일 때 그 값(block)을 함수로 받습니다. 값이 바뀌면 block()으로 읽습니다 */}
            {(block) => (
              <Button variant="danger" onClick={() => setBlocked(reloadApp(block()))}>
                <Icon name="reset" size={18} />
                {reloadDiscardLabel(block())}
              </Button>
            )}
          </Show>
          <Show when={!asset}>
            <Button variant="secondary" onClick={() => props.reset()}>
              다시 시도
            </Button>
          </Show>
        </div>
      </PageHeader>
    </div>
  )
}
