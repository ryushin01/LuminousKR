/**
 * 버튼과 버튼 모양 링크입니다. 앱 어디서나 같은 모양의 버튼을 쓰려고 한 곳에 모아 둔 공용 부품입니다.
 */
// A: 라우터의 링크 컴포넌트. 페이지를 새로 받지 않고 화면만 바꿉니다
import { A } from '@solidjs/router'
// splitProps: props를 "내가 쓸 것"과 "나머지"로 나눕니다. 구조 분해(const {a} = props)를 쓰면 Solid의 반응성이 끊겨서 이 함수를 씁니다
import { type JSX, splitProps } from 'solid-js'
// CSS Modules: 클래스 이름이 이 파일 전용으로 바뀌어 다른 곳과 겹치지 않습니다
import styles from './Button.module.css'

// 버튼 모양 종류. 문자열 여러 개 중 하나만 허용하는 "유니온 타입"입니다
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'orbit'

// 버튼과 링크가 함께 받는 속성
type Common = {
  variant?: ButtonVariant
  size?: 'medium' | 'small'
  iconOnly?: boolean
}

// 속성에 맞는 CSS 클래스 이름을 공백으로 이어 붙입니다
function classes(props: Common, extra?: string): string {
  // 조건에 안 맞는 항목은 ''가 되고, 아래 .filter(Boolean)이 그 빈 문자열을 걸러 낸 뒤 공백으로 이어 붙입니다
  return [
    styles.button,
    styles[props.variant ?? 'secondary'],
    props.size === 'small' ? styles.small : '',
    props.iconOnly ? styles.icon : '',
    extra ?? '',
  ]
    .filter(Boolean)
    .join(' ')
}

// 공통 속성 + 일반 <button>이 받는 모든 속성(onClick, disabled 등)
export type ButtonProps = Common & JSX.ButtonHTMLAttributes<HTMLButtonElement>

export function Button(props: ButtonProps) {
  // local은 이 컴포넌트가 직접 쓰는 속성, rest는 <button>에 그대로 넘길 나머지
  const [local, rest] = splitProps(props, ['variant', 'size', 'iconOnly', 'class', 'type'])
  // type을 안 주면 폼 안에서 제출 버튼이 되어 버리므로 기본값을 'button'으로 둡니다
  return <button type={local.type ?? 'button'} class={classes(local, local.class)} {...rest} />
}

// 링크용 속성. href는 반드시 있어야 합니다
export type ButtonLinkProps = Common &
  JSX.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }

// 버튼 모양의 앱 안 링크 (이동은 링크, 동작은 버튼으로 구분)
export function ButtonLink(props: ButtonLinkProps) {
  const [local, rest] = splitProps(props, ['variant', 'size', 'iconOnly', 'class', 'href'])
  return <A href={local.href} class={classes(local, local.class)} {...rest} />
}
