/**
 * 뼈대를 그리는 판입니다. 화면은 SVG로 그리고, 마우스·터치·펜·키보드로 모두 조작할 수 있습니다.
 * 좌표가 세 가지라 헷갈리기 쉽습니다: ① 화면 픽셀 ② SVG 좌표(1em=1000) ③ 음절 좌표(틀 안 0~1). 변환은 canvas-geometry.ts가 합니다.
 */
import { For, Index, Show, createMemo, createSignal, createUniqueId } from 'solid-js'
import {
  ASCENDER,
  LATIN_DESCENT,
  LATIN_GUIDES,
  type LayoutBoxes,
  type Point,
  type RenderItem,
  createRenderedGlyphs,
  fontProject,
  sampleSyllable,
  strokeWidths,
} from '@/entities/font'
import { boxToSvg, strokeToSvgPath, toSvg, fromSvg } from '../lib/canvas-geometry.ts'
import { type Press, isDoubleTap } from '../lib/double-tap.ts'
import { ellipseFromCorners } from '../lib/drawing-ops.ts'
import { useEditor } from '../model/editor-context.ts'
import styles from './JamoCanvas.module.css'

// 영문 판에만 보이는 가로 안내선 이름
const GUIDES = [
  { key: 'ascender', label: '어센더' },
  { key: 'capHeight', label: '대문자 높이' },
  { key: 'xHeight', label: 'x높이' },
  { key: 'baseline', label: '기준선' },
  { key: 'descender', label: '디센더' },
] as const

/** 영문 판의 세로 범위: 디센더(획 바깥 −145) 아래까지 보이게 (SVG 단위, 위가 0) */
// 영문은 디센더(기준선 아래로 내려오는 부분)까지 보여야 해서 한글(1000)보다 판이 세로로 깁니다
const LATIN_VIEW_HEIGHT = ASCENDER - LATIN_DESCENT + 35

// 화살표 키 → [가로, 세로] 이동 방향
const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
}

/** 뼈대를 그리는 판. 화면 표시는 SVG, 조작은 포인터와 키보드 모두 됩니다. */
export function JamoCanvas() {
  const editor = useEditor()
  const helpId = createUniqueId()
  // ref에 연결될 요소들. 끝의 !는 "화면이 만들어진 뒤에는 반드시 있음"이라는 표시입니다
  let svg!: SVGSVGElement
  let surface!: HTMLDivElement
  const [focused, setFocused] = createSignal(false)
  const [hovering, setHovering] = createSignal(false)
  // 꼭짓점을 끄는 중인 정보(어느 획의 몇 번째 점을 어느 포인터로). 끄는 중이 아니면 null
  let drag: { id: string; index: number; pointer: number } | null = null
  /** 손가락·펜으로 마지막에 누른 자리 (두 번 누르기 판정) */
  // 손가락·펜이 마지막으로 누른 자리. 두 번 누르기 판정에 씁니다
  let lastTap: Press | null = null

  const frame = editor.frame
  /**
   * 판의 너비 (SVG 단위): 한글은 글자 너비, 영문은 뼈대 틀 전체(너비 1)가 들어가는 너비.
   * 영문 글자 너비를 그보다 넓게 잡으면 그 너비까지 넓힙니다.
   */
  // 판의 너비: 한글은 글자 너비, 영문은 뼈대 틀이 모두 들어가는 너비(글자가 더 넓으면 그 너비)
  const advance = () =>
    editor.isLatin()
      ? Math.max(
          frame().x1 +
            strokeWidths(fontProject.style).vertical / 2 +
            fontProject.metrics.sideBearing,
          editor.latinAdvance(),
        )
      : fontProject.metrics.advance
  const viewHeight = () => (editor.isLatin() ? LATIN_VIEW_HEIGHT : 1000)

  // 워커에 그려 달라고 할 목록: 한글은 [배경의 흐린 음절, 고치는 자모], 영문은 [그 글자]
  const items = createMemo<RenderItem[]>(() => {
    const char = editor.latin()
    return char !== null
      ? [{ type: 'char', char }]
      : [
          { type: 'char', char: sampleSyllable(editor.key(), editor.layout()) },
          { type: 'jamo', key: editor.key(), layout: editor.layout() },
        ]
  })
  const rendered = createRenderedGlyphs(items)
  /** 자모와 영문을 오갈 때 앞 결과(모양이 다른 목록)를 잠깐이라도 잘못 보이지 않게 합니다. */
  // 자모↔영문을 오갈 때 앞 목록의 결과가 잠깐 잘못 보이지 않도록, 길이가 맞을 때만 씁니다
  const glyphs = () => {
    const list = rendered()
    return list && list.length === items().length ? list : undefined
  }
  const contextGlyph = () => (editor.isLatin() ? undefined : glyphs()?.[0])
  const outlineGlyph = () => glyphs()?.[editor.isLatin() ? 0 : 1]

  // 안내선 y 위치를 SVG 좌표로 바꿔 둡니다(틀이 바뀔 때만 다시 계산)
  const guideLines = createMemo(() =>
    editor.isLatin()
      ? GUIDES.map((guide) => ({
          ...guide,
          y: toSvg(frame(), { x: 0, y: LATIN_GUIDES[guide.key] }).y,
        }))
      : [],
  )
  /** 주황 점선 틀: 한글은 자모 틀, 영문은 뼈대 너비만큼 */
  const editBox = () =>
    editor.isLatin() ? { x0: 0, y0: 0, x1: editor.latinWidth(), y1: 1 } : editor.box()

  // 이 배치에서 초성·중성·종성이 놓이는 틀을 흐린 사각형으로 보여 줍니다. 섞임 모음은 큰 틀 대신 가로·세로 부분 틀을 보입니다
  const layoutBoxes = createMemo(() => {
    if (editor.isLatin()) return []
    const boxes: LayoutBoxes = fontProject.layouts[editor.layout()]
    return (['L', 'V', 'Vh', 'Vv', 'T'] as const)
      .filter((part) => boxes[part] && !(part === 'V' && boxes.Vh))
      .map((part) => ({ part, rect: boxToSvg(frame(), boxes[part]!) }))
  })

  // 격자선 목록. 24칸이면 6칸마다(그 밖에는 절반마다) 굵은 선으로 구별합니다
  const gridLines = createMemo(() => {
    const n = editor.divisions()
    const major = n >= 24 ? n / 4 : n / 2
    const lines: { x1: number; y1: number; x2: number; y2: number; major: boolean }[] = []
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const a = toSvg(frame(), { x: t, y: 0 })
      const b = toSvg(frame(), { x: t, y: 1 })
      const c = toSvg(frame(), { x: 0, y: t })
      const d = toSvg(frame(), { x: 1, y: t })
      const isMajor = i % major === 0
      lines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, major: isMajor })
      lines.push({ x1: c.x, y1: c.y, x2: d.x, y2: d.y, major: isMajor })
    }
    return lines
  })

  // 포인터의 화면 위치를 음절 좌표로 바꿉니다. getScreenCTM().inverse()가 화면→SVG 변환 행렬입니다
  const toSyllable = (event: PointerEvent | MouseEvent): Point => {
    const matrix = svg.getScreenCTM()
    if (!matrix) return { x: 0, y: 0 }
    const pt = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    return fromSvg(frame(), { x: pt.x, y: pt.y })
  }

  // 마우스 왼쪽 단추만 반응합니다(button 0)
  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return
    // 끌기·글자 선택 같은 기본 동작을 막으면 초점도 안 옮겨지므로 판에 직접 초점을 줍니다. 그래야 이어서 Enter·Esc·Delete가 동작합니다
    event.preventDefault()
    surface.focus({ preventScroll: true })
    const p = toSyllable(event)
    // 고르기 도구에서 꼭짓점을 누르면 끌기를 시작합니다. setPointerCapture로 포인터가 판 밖으로 나가도 이벤트를 계속 받습니다
    if (editor.tool() === 'select' && editor.canDraw()) {
      const node = editor.nodeAt(p)
      if (node) {
        drag = { ...node, pointer: event.pointerId }
        editor.selectStroke(node.id)
        svg.setPointerCapture(event.pointerId)
        return
      }
    }
    // 손가락·펜은 두 번 누르기를 직접 알아봐, 점을 더하지 않고 획을 마칩니다(마우스는 dblclick).
    // iOS Safari는 두 번 톡에 dblclick을 보내지 않아 직접 판정합니다(마우스는 브라우저 dblclick에 맡김)
    if (event.pointerType !== 'mouse' && editor.tool() !== 'select') {
      const press = { time: event.timeStamp, x: event.clientX, y: event.clientY }
      if (isDoubleTap(lastTap, press)) {
        lastTap = null
        editor.finish()
        return
      }
      lastTap = press
    }
    editor.place(p)
  }

  // 커서를 따라 움직이고, 끄는 중이면 꼭짓점을 옮깁니다
  const onPointerMove = (event: PointerEvent) => {
    const p = toSyllable(event)
    editor.setCursor(editor.normalize(p))
    if (drag && drag.pointer === event.pointerId) editor.dragNode(drag.id, drag.index, p)
  }

  // 끌기를 끝내고 포인터 포획을 풉니다
  const endDrag = (event: PointerEvent) => {
    if (drag && drag.pointer === event.pointerId) {
      drag = null
      if (svg.hasPointerCapture(event.pointerId)) svg.releasePointerCapture(event.pointerId)
    }
  }

  // 키보드로만도 그릴 수 있게 합니다(접근성): 화살표로 커서(Shift는 4칸), 스페이스로 점 찍기, Enter로 획 마치기, Esc 취소, Delete 지우기
  const onKeyDown = (event: KeyboardEvent) => {
    const arrow = ARROWS[event.key]
    if (arrow) {
      event.preventDefault()
      const step = event.shiftKey ? 4 : 1
      editor.moveCursor(arrow[0] * step, arrow[1] * step)
      return
    }
    switch (event.key) {
      case ' ':
        event.preventDefault()
        editor.place(editor.cursor())
        break
      case 'Enter':
        event.preventDefault()
        editor.finish()
        break
      case 'Escape':
        if (editor.pending().length > 0 || editor.selectedId()) {
          event.preventDefault()
          editor.cancel()
        }
        break
      case 'Delete':
      case 'Backspace':
        if (editor.selectedId()) {
          event.preventDefault()
          editor.deleteSelected()
        }
        break
    }
  }

  // 그리는 중인 획 + 지금 커서까지의 선(미리보기)
  const pendingPath = () => {
    const points = editor.pending().map((p) => toSvg(frame(), p))
    if (points.length === 0) return ''
    const cursor = toSvg(frame(), editor.cursor())
    return [...points, cursor]
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join('')
  }

  // 타원을 그리는 중: 첫 모서리와 커서를 모서리로 하는 타원의 SVG 크기
  const pendingEllipse = () => {
    const [first] = editor.pending()
    if (editor.tool() !== 'ellipse' || !first) return null
    const e = ellipseFromCorners(first, editor.cursor())
    if (e.kind !== 'ellipse') return null
    const c = toSvg(frame(), { x: e.cx, y: e.cy })
    const w = frame().x1 - frame().x0
    const h = frame().yTop - frame().yBottom
    return { cx: c.x, cy: c.y, rx: e.rx * w, ry: e.ry * h }
  }

  const cursorSvg = () => toSvg(frame(), editor.cursor())
  // 판에 초점이 있거나 마우스를 올렸을 때만 보입니다
  const showCursor = () => focused() || hovering()
  // 꼭짓점 원 크기. 판이 커져도 화면에서 비슷하게 보이게 너비에 비례합니다
  const nodeRadius = () => Math.max(9, advance() / 90)

  return (
    <div class={styles.wrap}>
      {/* 그리기 판은 키보드 조작을 직접 구현한 application 역할입니다(안내 문구를 aria-describedby로 연결). */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        ref={surface}
        class={styles.surface}
        classList={{
          [styles.readonly!]: !editor.canDraw(),
          [styles.selecting!]: editor.tool() === 'select',
        }}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabindex="0"
        // 키보드 조작을 직접 구현한 판이라 application 역할로 알리고 도움말(aria-describedby)을 이어 줍니다
        role="application"
        aria-roledescription="그리기 판"
        aria-label={`${editor.label()} 그리기 판`}
        aria-describedby={helpId}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onPointerEnter={() => setHovering(true)}
        onPointerLeave={() => setHovering(false)}
      >
        <svg
          ref={svg}
          class={styles.svg}
          // 좌표계: 왼쪽 위가 (0,0), 크기는 SVG 단위. 화면 크기에 맞춰 늘고 줄어 같은 좌표로 조작됩니다
          viewBox={`0 0 ${advance()} ${viewHeight()}`}
          // 그림은 낭독기가 읽지 않고, 대신 바깥 판과 도움말 글로 조작을 안내합니다
          aria-hidden="true"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDblClick={() => editor.finish()}
        >
          <rect
            class={styles.em}
            x="0"
            y="0"
            width={editor.isLatin() ? editor.latinAdvance() : advance()}
            height={viewHeight()}
          />
          <g class={styles.grid}>
            <For each={gridLines()}>
              {(line) => (
                <line
                  x1={line.x1}
                  y1={line.y1}
                  x2={line.x2}
                  y2={line.y2}
                  class={line.major ? styles.gridMajor : styles.gridMinor}
                />
              )}
            </For>
          </g>
          <g>
            <For each={guideLines()}>
              {(guide) => (
                <g
                  classList={{
                    [styles.guide!]: true,
                    [styles.baseline!]: guide.key === 'baseline',
                  }}
                >
                  <line x1="0" x2={advance()} y1={guide.y} y2={guide.y} />
                  <text x={advance() - 10} y={guide.y - 10} text-anchor="end">
                    {guide.label}
                  </text>
                </g>
              )}
            </For>
            <For each={layoutBoxes()}>{(item) => <rect class={styles.box} {...item.rect} />}</For>
            <rect class={styles.frame} {...boxToSvg(frame(), editBox())} />
          </g>
          <Show when={contextGlyph()}>
            {(glyph) => <path class={styles.context} d={glyph().d} />}
          </Show>
          <Show when={outlineGlyph()}>
            {(glyph) => <path class={styles.outline} d={glyph().d} />}
          </Show>
          <Show
            when={editor.source() === 'own'}
            fallback={
              <g class={styles.ghost}>
                <For each={editor.placedStrokes()}>
                  {(stroke) => <path d={strokeToSvgPath(frame(), stroke)} />}
                </For>
              </g>
            }
          >
            <g>
              <For each={editor.ownStrokes()}>
                {(stroke) => (
                  <g
                    classList={{
                      [styles.skeleton!]: true,
                      [styles.selected!]: editor.selectedId() === stroke.id,
                    }}
                  >
                    <path d={strokeToSvgPath(frame(), stroke)} />
                    <Show when={stroke.kind === 'path' ? stroke : null}>
                      {(path) => (
                        <Index each={path().points}>
                          {(point) => {
                            const at = () => toSvg(frame(), point())
                            return (
                              <circle
                                class={styles.node}
                                cx={at().x}
                                cy={at().y}
                                r={nodeRadius()}
                              />
                            )
                          }}
                        </Index>
                      )}
                    </Show>
                  </g>
                )}
              </For>
            </g>
          </Show>
          <path class={styles.pending} d={pendingPath()} />
          {/* Index: 항목이 같은 자리에 머물며 값만 바뀌는 목록에 알맞습니다(점을 끌 때 요소를 다시 만들지 않음) */}
          <Index each={editor.pending()}>
            {(point) => {
              const at = () => toSvg(frame(), point())
              return <circle class={styles.pendingNode} cx={at().x} cy={at().y} r={nodeRadius()} />
            }}
          </Index>
          <Show when={pendingEllipse()}>
            {(e) => (
              <ellipse class={styles.pending} cx={e().cx} cy={e().cy} rx={e().rx} ry={e().ry} />
            )}
          </Show>
          <Show when={showCursor()}>
            <g class={styles.cursor} transform={`translate(${cursorSvg().x} ${cursorSvg().y})`}>
              <line x1="-26" y1="0" x2="26" y2="0" />
              <line x1="0" y1="-26" x2="0" y2="26" />
              <circle r="7" />
            </g>
          </Show>
        </svg>
      </div>
      <p id={helpId} class={styles.help}>
        <Show when={editor.isLatin()}>
          가로 안내선은 위부터 어센더, 대문자 높이, x높이, 기준선, 디센더입니다(격자 24칸에서
          0·2·8·20·24칸).{' '}
        </Show>
        포인터로 점을 찍고 두 번 누르거나 Enter로 획을 마칩니다. 첫 점을 다시 누르면 닫힌 획이
        됩니다. 키보드: 화살표로 점 위치(Shift와 함께 4칸), 스페이스로 점 찍기, Enter 마치기, Esc
        취소, Delete 고른 획 지우기.
      </p>
    </div>
  )
}
