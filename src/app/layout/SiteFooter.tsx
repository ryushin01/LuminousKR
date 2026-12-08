/**
 * 모든 화면 아래의 바닥글: 버전, 개인정보 안내, 배경 멈춤 단추, GitHub 링크.
 */
import { APP_NAME, APP_VERSION, REPO_URL } from '@/shared/config'
import { motionPaused, setMotionPaused } from '@/shared/lib/motion'
import { Button } from '@/shared/ui/button'
import { Icon } from '@/shared/ui/icon'
import styles from './AppShell.module.css'

// 배경 멈춤은 KWCAG 2.2 "정지 기능 제공"을 지키는 단추입니다
export function SiteFooter() {
  return (
    <footer class={styles.footer}>
      <p class={styles.footerText}>
        {/* numeric: 숫자를 같은 너비로 맞추는 전역 CSS 클래스(글자가 흔들리지 않음) */}
        <span class="numeric">
          {APP_NAME} v{APP_VERSION}
        </span>
        {/* 장식 구분점은 화면 낭독기가 읽지 않게 숨깁니다 */}
        <span aria-hidden="true"> · </span>
        만든 글꼴과 그 권리는 만든 사람의 것입니다. 그림과 글꼴은 이 브라우저 안에서만 처리하고
        어디에도 보내지 않습니다.
      </p>
      <div class={styles.footerActions}>
        {/* 글자가 '멈추기/재생'으로 바뀌므로 aria-pressed는 쓰지 않습니다. 누르면 멈춤 설정을 뒤집고(저장까지 함) 아이콘과 글자가 따라 바뀝니다 */}
        <Button variant="ghost" size="small" onClick={() => setMotionPaused(!motionPaused())}>
          <Icon name={motionPaused() ? 'play' : 'pause'} size={16} />
          {motionPaused() ? '배경 움직임 재생' : '배경 움직임 멈추기'}
        </Button>
        {/* 새 창으로 열리는 링크라 rel="noopener noreferrer"로 열린 창이 이 창에 닿지 못하게 합니다 */}
        <a class={styles.footerLink} href={REPO_URL} target="_blank" rel="noopener noreferrer">
          GitHub
          {/* 화면에는 숨기고 화면 낭독기에만 읽히는 글자 */}
          <span class="visually-hidden">(새 창)</span>
        </a>
      </div>
    </footer>
  )
}
