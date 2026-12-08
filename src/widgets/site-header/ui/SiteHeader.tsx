/**
 * 화면 위쪽 머리글: 로고, 주 메뉴, 전체 메뉴(대화상자)입니다. 모든 화면에 보입니다.
 */
// useLocation: 지금 주소 정보를 반응형으로 돌려주는 라우터 함수
import { A, useLocation } from '@solidjs/router'
import { For, createEffect, createUniqueId, on } from 'solid-js'
import { APP_VERSION, NAV_ITEMS, REPO_URL } from '@/shared/config'
import { Button } from '@/shared/ui/button'
import { Icon } from '@/shared/ui/icon'
import { LogoMark } from '@/shared/ui/logo'
import styles from './SiteHeader.module.css'

// 전체 메뉴 목록(NAV_ITEMS) 중 위쪽 주 메뉴에 올릴 주소만 골라 낸 목록
const QUICK_LINKS = NAV_ITEMS.filter((item) =>
  ['/', '/studio', '/import', '/preview', '/export'].includes(item.path),
)

// 로고 링크. 머리글과 전체 메뉴 둘 다에 쓰입니다
function Brand() {
  return (
    // end: 주소가 정확히 '/'일 때만 "현재 화면" 표시를 켭니다(안 그러면 모든 화면에서 켜짐)
    <A href="/" end class={styles.brand}>
      <LogoMark size={34} />
      <span class={styles.wordmark}>
        Luminous<span class={styles.kr}>KR</span>
      </span>
      {/* 눈에는 안 보이고 낭독기만 읽습니다. 링크 이름이 "LuminousKR 홈"이 됩니다 */}
      <span class="visually-hidden"> 홈</span>
    </A>
  )
}

// 머리글: 로고, 주 메뉴, 전체 메뉴 버튼.
export function SiteHeader() {
  const location = useLocation()
  // 대화상자와 제목을 이을 고유 id
  const titleId = createUniqueId()
  let dialog!: HTMLDialogElement
  let toggle!: HTMLButtonElement

  // showModal: 배경을 비활성으로 하고 초점을 안에 가둡니다
  const openMenu = () => dialog.showModal()
  const closeMenu = () => dialog.close()
  let closingForNavigation = false

  createEffect(
    on(
      () => location.pathname,
      () => {
        // 아직 만들어지기 전이거나 닫혀 있으면 할 일 없음
        if (!dialog?.open) return
        closingForNavigation = true
        dialog.close()
      },
      { defer: true },
    ),
  )

  // 닫힘이 화면 이동 때문이 아닐 때만 열었던 버튼으로 초점을 돌려줍니다
  const onMenuClose = () => {
    if (!closingForNavigation) toggle.focus()
    closingForNavigation = false
  }

  return (
    <header class={styles.header}>
      <Brand />
      {/* aria-label로 이 메뉴의 이름을 알립니다(화면에 메뉴가 둘이라 구분용) */}
      <nav class={styles.quick} aria-label="주 메뉴">
        <ul class={styles.quickList}>
          <For each={QUICK_LINKS}>
            {(item) => (
              <li>
                <A href={item.path} end={item.path === '/'} class={styles.quickLink}>
                  {/* 번호는 장식이라 낭독기가 읽지 않습니다 */}
                  <span class={`${styles.quickNumber} numeric`} aria-hidden="true">
                    {item.number}
                  </span>
                  {item.label}
                </A>
              </li>
            )}
          </For>
        </ul>
      </nav>
      {/* aria-haspopup="dialog": 누르면 대화상자가 열린다고 미리 알립니다 */}
      <Button ref={toggle} variant="orbit" aria-haspopup="dialog" onClick={openMenu}>
        <Icon name="menu" size={22} />
        <span class="visually-hidden">전체 메뉴 열기</span>
      </Button>

      {/* 네이티브 <dialog>: Esc로 닫기와 초점 가두기가 기본으로 됩니다. onClose는 어떤 방법으로 닫혔든 불립니다 */}
      <dialog ref={dialog} class={styles.menu} aria-labelledby={titleId} onClose={onMenuClose}>
        <div class={styles.menuTop}>
          <Brand />
          <Button variant="orbit" onClick={closeMenu}>
            <Icon name="close" size={22} />
            <span class="visually-hidden">전체 메뉴 닫기</span>
          </Button>
        </div>
        <nav class={styles.menuNav} aria-labelledby={titleId}>
          {/* 대화상자의 이름. 화면에는 숨기고 낭독기에만 읽힙니다 */}
          <h2 id={titleId} class="visually-hidden">
            전체 메뉴
          </h2>
          <ul class={styles.menuList}>
            <For each={NAV_ITEMS}>
              {(item) => (
                <li>
                  <A href={item.path} end={item.path === '/'} class={styles.menuLink}>
                    <span class={`${styles.menuNumber} numeric`}>{item.number}</span>
                    <span class={styles.menuLabel}>{item.label}</span>
                    <span class={styles.menuDescription}>{item.description}</span>
                  </A>
                </li>
              )}
            </For>
          </ul>
        </nav>
        <div class={styles.menuFooter}>
          <span class="numeric">v{APP_VERSION}</span>
          {/* 새 창으로 여는 링크는 낭독기에도 "(새 창)"이라고 알려 줍니다. rel은 새 창이 이 창을 조작하지 못하게 막습니다 */}
          <a class={styles.repoLink} href={REPO_URL} target="_blank" rel="noopener noreferrer">
            GitHub 저장소
            <Icon name="external" size={14} />
            <span class="visually-hidden">(새 창)</span>
          </a>
        </div>
      </dialog>
    </header>
  )
}
