/**
 * 화면 뒤에 깔리는 우주 배경 부품입니다. 그리기 자체는 lib/renderer.ts가 하고, 여기서는 언제 그릴지(타이머·크기·탭 숨김)를 다룹니다.
 */
// untrack: 읽어도 "값이 바뀌면 다시 실행"에 걸리지 않게 읽는 도구
import { createEffect, createSignal, on, onCleanup, onMount, untrack } from 'solid-js'
import { type CosmosRenderer, createCosmosRenderer } from '../lib/renderer.ts'
import styles from './CosmosBackdrop.module.css'

// 배경이 받는 속성
export type CosmosBackdropProps = {
  dim: number
  paused: boolean
}

const RESOLUTION_SCALE = 0.6
// 초당 30장(1000ms÷30)으로 제한해 부담을 줄입니다
const FRAME_INTERVAL = 1000 / 30
// 화면을 옮길 때 밝기가 바뀌는 시간
const DIM_DURATION_MS = 600

const IDLE_TIMEOUT_MS = 800

// 첫 화면을 그리고 화면 조각까지 붙인 뒤, 메인 스레드가 한가할 때 부릅니다. 돌려주는 함수는 취소용입니다
export function afterFirstPaint(callback: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  let idle: number | undefined
  // 다음 화면 그리기 직전에 실행
  const frame = requestAnimationFrame(() => {
    // 브라우저가 한가할 때 부르는 기능. 없는 브라우저(Safari)는 setTimeout으로 대신합니다
    if (typeof window.requestIdleCallback === 'function') {
      idle = window.requestIdleCallback(() => callback(), { timeout: IDLE_TIMEOUT_MS })
    } else {
      timer = setTimeout(callback, 0)
    }
  })
  return () => {
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    if (idle !== undefined) window.cancelIdleCallback(idle)
  }
}

// 꾸밈용 WebGL 배경. 보조기기에서는 숨기고, 멈춤 설정·탭 숨김일 때는 그리지 않습니다.
export function CosmosBackdrop(props: CosmosBackdropProps) {
  // ref로 채워질 캔버스. !는 "나중에 반드시 채워짐"이라고 TypeScript에 알리는 표시
  let canvas!: HTMLCanvasElement
  // WebGL을 쓸 수 없으면 거짓이 되어 CSS 배경으로 바뀝니다
  const [supported, setSupported] = createSignal(true)
  // 반응형이 아닌 일반 변수: 바뀌어도 화면을 다시 그릴 필요가 없는 값들입니다
  let renderer: CosmosRenderer | null = null
  // 부품이 사라졌는지. 비동기 준비가 끝났을 때 이미 사라졌다면 만든 것을 버립니다
  let disposed = false
  let frame = 0
  let lastDraw = 0
  // 움직임에 쓰는 누적 시간(ms). 탭이 숨겨진 동안은 쌓지 않아 돌아왔을 때 튀지 않습니다
  let elapsed = 0
  let lastTick = 0
  let dimFrame = 0
  let dim = untrack(() => props.dim)

  // 한 장 그립니다(렌더러가 아직 없으면 아무것도 안 함)
  const draw = () => renderer?.render(elapsed / 1000, dim)

  // 매 프레임 불리는 반복 함수
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop)
    // 프레임 사이가 100ms를 넘어도 100ms만 더해, 느려졌다 돌아와도 장면이 건너뛰지 않게 합니다
    if (lastTick) elapsed += Math.min(now - lastTick, 100)
    lastTick = now
    // 아직 간격이 안 됐으면 그리지 않고 다음 프레임으로
    if (now - lastDraw < FRAME_INTERVAL) return
    lastDraw = now
    draw()
  }

  const stop = () => {
    cancelAnimationFrame(frame)
    frame = 0
    lastTick = 0
  }

  // 이미 돌고 있거나, 렌더러가 없거나, 멈춤·숨김 상태면 시작하지 않습니다
  const start = () => {
    if (frame || !renderer || props.paused || document.hidden) return
    frame = requestAnimationFrame(loop)
  }

  // 화면 크기에 맞춰 캔버스를 바꿉니다. 화소 비율은 1.5배까지만, 거기에 낮춘 해상도 비율을 곱합니다
  const resize = () => {
    if (!renderer) return
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5) * RESOLUTION_SCALE
    renderer.resize(
      Math.max(1, Math.round(innerWidth * ratio)),
      Math.max(1, Math.round(innerHeight * ratio)),
    )
    draw()
  }

  // 탭이 숨겨지면 멈추고 보이면 다시 시작해 배터리를 아낍니다
  const onVisibility = () => (document.hidden ? stop() : start())

  // 렌더러를 비동기로 만들고, 그 사이 부품이 사라졌으면 버립니다
  const init = async () => {
    const created = await createCosmosRenderer(canvas)
    if (disposed) {
      created?.dispose()
      return
    }
    if (!created) {
      setSupported(false)
      return
    }
    renderer = created
    resize()
    start()
  }

  // 이벤트 구독을 한꺼번에 끊기 위한 AbortController
  const listening = new AbortController()

  // 부품이 화면에 붙은 뒤 한 번 실행
  onMount(() => {
    const { signal } = listening
    canvas.addEventListener(
      // GPU 연결이 끊기면(드라이버 재시작 등) 그리기를 멈추고 CSS 배경으로 바꿉니다
      'webglcontextlost',
      (event) => {
        event.preventDefault()
        stop()
        renderer = null
        setSupported(false)
      },
      { signal },
    )
    window.addEventListener('resize', resize, { signal })
    document.addEventListener('visibilitychange', onVisibility, { signal })
    const cancelInit = afterFirstPaint(() => void init())
    onCleanup(cancelInit)
  })

  // paused가 바뀔 때 반응합니다. on(...)은 지켜볼 값을 정확히 한 가지로 정합니다
  createEffect(
    on(
      () => props.paused,
      (paused) => {
        // 멈추면 마지막 한 장은 다시 그려 화면에 남깁니다
        if (paused) {
          stop()
          draw()
        } else {
          start()
        }
      },
    ),
  )

  createEffect(
    on(
      () => props.dim,
      (target) => {
        cancelAnimationFrame(dimFrame)
        const from = dim
        const started = performance.now()
        // 밝기를 현재 값에서 목표로 600ms 동안 부드럽게 바꿉니다. (1 - (1 - t) ** 3)은 처음엔 빠르고 끝에서 느려지는 곡선입니다
        const step = (now: number) => {
          const t = Math.min(1, (now - started) / DIM_DURATION_MS)
          dim = from + (target - from) * (1 - (1 - t) ** 3)
          // 반복이 돌고 있지 않을 때는 밝기 변화가 보이도록 직접 그립니다
          if (props.paused || !frame) draw()
          dimFrame = t < 1 ? requestAnimationFrame(step) : 0
        }
        dimFrame = requestAnimationFrame(step)
      },
      { defer: true },
    ),
  )

  // 부품이 사라질 때 모든 반복·이벤트·GPU 자원을 정리합니다
  onCleanup(() => {
    disposed = true
    stop()
    cancelAnimationFrame(dimFrame)
    listening.abort()
    renderer?.dispose()
  })

  return (
    <div
      class={styles.backdrop}
      classList={{ [styles.fallback!]: !supported() }}
      aria-hidden="true"
    >
      <canvas ref={canvas} class={styles.canvas} />
    </div>
  )
}
