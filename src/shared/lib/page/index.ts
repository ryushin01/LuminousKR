/**
 * 화면마다 문서 제목(<title>)을 바꾸는 훅입니다(KWCAG 2.2 "제목 제공").
 * 한 페이지 앱(SPA)은 화면이 바뀌어도 문서가 그대로라 제목을 직접 바꿔 주어야 탭과 화면 낭독기가 새 화면을 압니다.
 */
import { onMount } from 'solid-js'
import { documentTitle } from '@/shared/config'

// use로 시작하는 이름은 "컴포넌트 안에서 부르는 함수"라는 관례입니다
export function usePageTitle(title: string): void {
  // onMount: 컴포넌트가 화면에 붙은 뒤 한 번 돕니다(서버 렌더링 때는 돌지 않음)
  onMount(() => {
    document.title = documentTitle(title)
  })
}
