/**
 * 모든 화면을 감싸는 껍데기입니다: 배경, 머리글, 본문(오류 경계·불러오는 중 표시), 바닥글, 아래 알림.
 * 라우터의 root로 걸려 있어 화면을 옮겨도 이 껍데기는 다시 만들어지지 않습니다.
 */
// RouteSectionProps: 라우터가 root 컴포넌트에 넘겨 주는 속성(props.children이 지금 화면)
import { type RouteSectionProps, useLocation } from '@solidjs/router'
// ErrorBoundary: 안쪽 화면을 그리다 난 오류를 잡아 대체 화면을 보여 주는 Solid의 도구
import { ErrorBoundary, Suspense, createEffect, on, onCleanup, onMount } from 'solid-js'
import { UpdateNotice } from '@/features/app-update'
import { AutosaveStatus } from '@/features/autosave-status'
import { motionPaused } from '@/shared/lib/motion'
import { CosmosBackdrop } from '@/widgets/cosmos-backdrop'
import { SiteHeader } from '@/widgets/site-header'
// 같은 슬라이스(app) 안이라 확장자를 붙인 상대 경로로 가져옵니다
import { useUndoShortcuts } from '../lib/undoShortcuts.ts'
import styles from './AppShell.module.css'
import { RouteError } from './RouteError.tsx'
import { SiteFooter } from './SiteFooter.tsx'

/** 화면을 옮긴 뒤 새 화면의 제목(h1)으로 초점을 옮겨, 화면 낭독기가 바뀐 화면을 알 수 있게 합니다(WCAG 2.2) */
function focusPageHeading(): void {
  // 새 화면이 DOM에 그려진 다음 프레임에 찾아야 제목이 있습니다
  requestAnimationFrame(() => {
    const heading = document.querySelector<HTMLElement>('main h1')
    if (!heading) return
    // 제목은 원래 초점을 받지 못하는 요소라, 코드로만 초점을 받게 tabindex -1을 붙입니다(Tab 순서에는 안 들어감)
    heading.setAttribute('tabindex', '-1')
    // 초점을 주되 브라우저가 알아서 스크롤하지 못하게 하고
    heading.focus({ preventScroll: true })
    // 맨 위로는 직접 올립니다
    window.scrollTo({ top: 0 })
  })
}

/**
 * 화면 아래에 떠 있는 알림이 차지하는 높이를 --notices-space(CSS 변수)로 둡니다.
 * 좁은 화면에서 알림이 본문 버튼을 덮지 않게 페이지 아래를 그만큼 비우고, 초점이 가려지지 않게 합니다
 */
function trackNoticesSpace(notices: HTMLElement): void {
  // 아주 옛 환경(시험 환경 포함)에는 크기 관찰자가 없어 그냥 건너뜁니다
  if (typeof ResizeObserver === 'undefined') return
  const root = document.documentElement
  // 예약해 둔 requestAnimationFrame 번호(0 = 예약 없음)
  let frame = 0
  // 마지막으로 쓴 값. 같은 값이면 다시 쓰지 않습니다
  let last = ''
  // 알림의 위 끝에서 화면 아래까지 높이 + 여백 8px. 알림이 없으면(높이 0) 0px
  const update = () => {
    frame = 0
    const rect = notices.getBoundingClientRect()
    const space = rect.height > 0 ? `${Math.ceil(window.innerHeight - rect.top) + 8}px` : '0px'
    // 값이 같으면 CSS를 건드리지 않아 불필요한 레이아웃 계산을 막습니다
    if (space === last) return
    last = space
    root.style.setProperty('--notices-space', space)
  }
  // 크기가 바뀔 때마다 부르는 관찰자.
  // 관찰 콜백 안에서 레이아웃을 바꾸면(아래 여백 → 스크롤바 → 폭) 같은 프레임에 알림이 또 생겨 WebKit이
  // 'ResizeObserver loop' 오류를 남기므로, 다음 프레임으로 미뤄 값이 바뀔 때만 씁니다
  const observer = new ResizeObserver(() => {
    if (!frame) frame = requestAnimationFrame(update)
  })
  // 알림 영역 하나만 지켜봅니다
  observer.observe(notices)
  // 화면에서 사라질 때 관찰을 끊고 예약을 취소하고 CSS 변수를 지웁니다
  onCleanup(() => {
    observer.disconnect()
    cancelAnimationFrame(frame)
    root.style.removeProperty('--notices-space')
  })
}

// Solid 컴포넌트는 한 번만 실행되는 함수입니다. 상태가 바뀌어도 이 함수가 다시 돌지 않고, 아래 JSX의 { } 안만 필요한 만큼 갱신됩니다
export function AppShell(props: RouteSectionProps) {
  // 지금 주소. location.pathname을 읽는 곳은 주소가 바뀔 때마다 자동으로 다시 계산됩니다
  const location = useLocation()
  // 오류 경계의 "다시 그리기" 함수를 담아 두는 자리(아래 fallback이 채움)
  let resetError: (() => void) | undefined
  // 아래 JSX의 ref로 채워지는 요소. 끝의 !는 "나중에 반드시 채워진다"는 확정 표시(definite assignment)입니다
  let notices!: HTMLDivElement
  // onMount: 화면에 붙은 뒤 한 번. 이때는 notices가 채워져 있습니다
  onMount(() => trackNoticesSpace(notices))
  // createEffect: 안에서 읽은 값이 바뀌면 다시 도는 부수 효과
  createEffect(
    // on(의존값, 실행할 일): 의존값이 바뀔 때만 돌게 합니다
    on(
      () => location.pathname,
      () => {
        // 오류 화면에서 다른 화면으로 옮기면 오류 경계를 풀어 새 화면을 그립니다
        resetError?.()
        resetError = undefined
        focusPageHeading()
      },
      // defer: 처음 한 번은 건너뛰고 주소가 "바뀔 때"부터 돕니다(첫 열기에는 초점을 옮기지 않음)
      { defer: true },
    ),
  )
  // Ctrl·⌘ + Z 되돌리기 단축키를 앱 전체에 겁니다
  useUndoShortcuts()

  // "본문 바로가기" 링크: 기본 이동(#main 주소 바꾸기) 대신 본문에 초점만 줍니다. 라우터 주소를 건드리지 않으려는 것입니다
  const skipToMain = (event: MouseEvent) => {
    event.preventDefault()
    document.getElementById('main')?.focus()
  }

  return (
    <div class={styles.shell}>
      {/* 화면 낭독기·키보드 사용자가 머리글을 건너뛰게 하는 링크(처음 Tab에서 보임) */}
      <a class={styles.skip} href="#main" onClick={skipToMain}>
        본문 바로가기
      </a>
      {/* 꾸밈용 WebGL 배경. 홈은 밝게(1), 작업 화면은 어둡게(0.42). 멈춤 설정을 따릅니다 */}
      <CosmosBackdrop dim={location.pathname === '/' ? 1 : 0.42} paused={motionPaused()} />
      <SiteHeader />
      <main id="main" class={styles.main} tabindex="-1">
        {/* Suspense: 화면 조각(lazy)을 받는 동안 대신 보여 줄 것을 지정합니다 */}
        <Suspense fallback={<p class={styles.loading}>화면을 불러오는 중입니다…</p>}>
          <ErrorBoundary
            // 오류가 나면 이 함수가 대체 화면을 만듭니다. reset을 저장해 두었다가 화면을 옮길 때 호출합니다
            fallback={(error, reset) => {
              resetError = reset
              return <RouteError error={error} reset={reset} />
            }}
          >
            {props.children}
          </ErrorBoundary>
        </Suspense>
      </main>
      <SiteFooter />
      {/* 화면 아래에 떠서 내용을 밀어내지 않는 알림들. ref에 변수를 넘기면 요소가 만들어질 때 그 변수에 담깁니다 */}
      <div ref={notices} class={styles.notices}>
        <UpdateNotice />
        <AutosaveStatus />
      </div>
    </div>
  )
}
