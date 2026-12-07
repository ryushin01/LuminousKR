import type { Point } from '../geometry/index.ts'
import type { BinaryImage } from './raster.ts'

// 추적한 획 하나: 점 목록과, 처음과 끝이 이어진 고리(ㅇ 등)인지
export type TracedStroke = { points: Point[]; closed: boolean }

export type TraceOptions = {
  /** 이보다 짧은 끝가지(굵은 획을 깎을 때 생기는 잔가지)는 지웁니다 (픽셀) */
  spurLength: number
  /** 교차점에서 두 가지가 이만큼 곧게 이어지면 한 획으로 봅니다 (방향 코사인, -1이 정반대) */
  straightness: number
  /** 가지 방향을 잴 때 교차점에서 떨어진 거리 (픽셀) */
  directionReach: number
}

// 기본값(옵션을 주지 않았을 때)
const DEFAULT_TRACE: TraceOptions = { spurLength: 8, straightness: -0.72, directionReach: 8 }

// 가지(edge): 마디 a에서 b까지 이어진 화소 길(points). alive가 거짓이면 지워진 가지
type Edge = { a: number; b: number; points: Point[]; alive: boolean }
// 마디(node): 끝점이나 교차점. edges는 붙은 가지 번호들, end는 끝점 여부
type GraphNode = { x: number; y: number; edges: Set<number>; end: boolean }
type End = 'a' | 'b'

/**
 * 한 픽셀 두께 뼈대를 획(꺾은선)으로 바꿉니다.
 * 1) m-인접(대각선은 사이에 직교 이웃이 없을 때만)으로 이웃 수를 세어 끝점·교차점을 찾고
 * 2) 교차점 픽셀 무리를 한 마디로 묶은 뒤 마디 사이 가지를 따라가고
 * 3) 짧은 끝가지를 지우고, 교차점에서 곧게 이어지는 가지끼리 한 획으로 잇습니다.
 */
// 반환값은 획 목록입니다. 끝점·교차점이 없는 고리는 마지막에 따로 붙습니다
export function traceSkeleton(
  skeleton: BinaryImage,
  partial: Partial<TraceOptions> = {},
): TracedStroke[] {
  // 준 옵션만 기본값 위에 덮어씁니다
  const options = { ...DEFAULT_TRACE, ...partial }
  const { width, height, data } = skeleton
  // 범위 안이고 잉크인 화소인지
  const on = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < height && data[y * width + x] === 1

  // 이웃 화소 번호들: 상하좌우는 무조건, 대각선은 사이의 직교 이웃이 없을 때만(m-인접) 셉니다. 이렇게 해야 "ㄴ" 모서리가 교차점으로 오인되지 않습니다
  const neighbors = (index: number): number[] => {
    const x = index % width
    const y = (index - x) / width
    const out: number[] = []
    for (const [dx, dy] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ] as const) {
      if (on(x + dx, y + dy)) out.push((y + dy) * width + x + dx)
    }
    for (const [dx, dy] of [
      [1, -1],
      [1, 1],
      [-1, 1],
      [-1, -1],
    ] as const) {
      if (on(x + dx, y + dy) && !on(x + dx, y) && !on(x, y + dy))
        out.push((y + dy) * width + x + dx)
    }
    return out
  }

  // 잉크 화소 번호 목록과 화소별 이웃 수(degree). 이웃 1개=끝점, 2개=선 중간, 3개 이상=교차점
  const pixels: number[] = []
  const degree = new Int8Array(data.length)
  for (let i = 0; i < data.length; i++) {
    if (data[i] !== 1) continue
    pixels.push(i)
    degree[i] = Math.min(8, neighbors(i).length)
  }

  // 끝점·교차점 마디 (교차점 픽셀 무리는 하나로)
  // 화소 → 마디 번호. -1은 마디가 아님
  const nodeOf = new Int32Array(data.length).fill(-1)
  const nodes: GraphNode[] = []
  for (const start of pixels) {
    // 선 중간이거나 외톨이거나 이미 마디에 넣은 화소는 마디가 아닙니다
    if (degree[start] === 2 || degree[start] === 0 || nodeOf[start] !== -1) continue
    const id = nodes.length
    const cluster = [start]
    nodeOf[start] = id
    // 교차점은 붙어 있는 교차점 화소들을 모두 한 마디로 묶습니다(너비를 가진 교차점을 점 하나로)
    if (degree[start]! >= 3) {
      for (let k = 0; k < cluster.length; k++) {
        for (const n of neighbors(cluster[k]!)) {
          if (degree[n]! >= 3 && nodeOf[n] === -1) {
            nodeOf[n] = id
            cluster.push(n)
          }
        }
      }
    }
    let sx = 0
    let sy = 0
    for (const p of cluster) {
      sx += p % width
      sy += Math.floor(p / width)
    }
    // 마디 위치는 묶은 화소들의 평균
    nodes.push({
      x: sx / cluster.length,
      y: sy / cluster.length,
      edges: new Set(),
      end: degree[start] === 1,
    })
  }

  const point = (index: number): Point => ({ x: index % width, y: Math.floor(index / width) })
  const edges: Edge[] = []
  const visited = new Uint8Array(data.length)
  const directPairs = new Set<string>()

  // 가지의 양 끝 점을 화소 위치가 아니라 마디 중심으로 맞춰, 가지들이 마디에서 정확히 만나게 합니다
  const addEdge = (a: number, b: number, path: number[]) => {
    const points = path.map(point)
    points[0] = { x: nodes[a]!.x, y: nodes[a]!.y }
    points[points.length - 1] = { x: nodes[b]!.x, y: nodes[b]!.y }
    const id = edges.length
    edges.push({ a, b, points, alive: true })
    nodes[a]!.edges.add(id)
    nodes[b]!.edges.add(id)
  }

  // 마디에서 출발해 이웃을 따라 걸으며 다음 마디에 닿을 때까지의 길을 가지로 만듭니다
  for (const start of pixels) {
    const from = nodeOf[start]!
    if (from === -1) continue
    for (const first of neighbors(start)) {
      if (nodeOf[first] === from) continue
      if (nodeOf[first]! >= 0) {
        // 마디끼리 바로 붙은 경우: 같은 쌍을 두 번 세지 않게 작은 번호를 앞에 둔 키로 중복을 막습니다
        const key = start < first ? `${start}-${first}` : `${first}-${start}`
        if (!directPairs.has(key)) {
          directPairs.add(key)
          addEdge(from, nodeOf[first]!, [start, first])
        }
        continue
      }
      if (visited[first]) continue
      const path = [start, first]
      visited[first] = 1
      let prev = start
      let current = first
      let to = -1
      // 길을 따라가기. guard는 이상한 모양에서 무한 반복을 막는 안전장치
      for (let guard = 0; guard < data.length; guard++) {
        // 왔던 곳(prev)이 아닌 이웃으로 한 걸음
        const next = neighbors(current).find((n) => n !== prev)
        if (next === undefined) break
        if (nodeOf[next]! >= 0) {
          path.push(next)
          to = nodeOf[next]!
          break
        }
        if (visited[next]) break
        visited[next] = 1
        path.push(next)
        prev = current
        current = next
      }
      if (to >= 0) addEdge(from, to, path)
    }
  }

  // 끝점·교차점이 없는 고리 (ㅇ처럼)
  // 끝점도 교차점도 없는 닫힌 고리: 이웃이 모두 2개이므로 마디가 없어 위 과정에서 빠집니다
  const loops: TracedStroke[] = []
  for (const start of pixels) {
    if (degree[start] !== 2 || visited[start]) continue
    const path = [start]
    visited[start] = 1
    let prev = -1
    let current = start
    for (let guard = 0; guard < data.length; guard++) {
      const next = neighbors(current).find((n) => n !== prev && (!visited[n] || n === start))
      if (next === undefined || next === start) break
      visited[next] = 1
      path.push(next)
      prev = current
      current = next
    }
    // 너무 짧은 고리는 잡티라 버립니다
    if (path.length >= 8) loops.push({ points: path.map(point), closed: true })
  }

  const lengthOf = (points: Point[]) => {
    let sum = 0
    for (let i = 1; i < points.length; i++)
      sum += Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.y - points[i - 1]!.y)
    return sum
  }
  /** 마디에 붙은 가지 수 (자기 자신으로 돌아오는 고리는 양 끝이 모두 붙으므로 둘로 셈) */
  // 마디에 붙은 가지 수
  const branchCount = (nodeId: number) => {
    let count = 0
    for (const id of nodes[nodeId]!.edges) {
      const edge = edges[id]!
      if (edge.a === nodeId) count += 1
      if (edge.b === nodeId) count += 1
    }
    return count
  }
  // 가지를 지우고 양 끝 마디에서도 떼어 냅니다
  const kill = (id: number) => {
    const edge = edges[id]!
    edge.alive = false
    nodes[edge.a]!.edges.delete(id)
    nodes[edge.b]!.edges.delete(id)
  }

  // 짧은 끝가지 지우기 (교차점에 붙은 것), 아주 짧은 외톨이 조각 지우기
  // 가지를 지우면 다른 가지가 새 끝가지가 될 수 있어 최대 3번 되풀이합니다
  for (let round = 0; round < 3; round++) {
    let removed = false
    edges.forEach((edge, id) => {
      if (!edge.alive) return
      const a = nodes[edge.a]!
      const b = nodes[edge.b]!
      const length = lengthOf(edge.points)
      // 끝점에서 교차점으로 이어지는 짧은 가지(굵은 획을 깎을 때 생기는 잔가지)
      const spur = (a.end && branchCount(edge.b) >= 3) || (b.end && branchCount(edge.a) >= 3)
      // 양 끝이 모두 끝점인 아주 짧은 조각(떠다니는 점)
      const crumb = a.end && b.end && length < options.spurLength * 0.6
      if ((spur && length < options.spurLength) || crumb) {
        kill(id)
        removed = true
      }
    })
    if (!removed) break
  }

  // 교차점에서 곧게 이어지는 가지끼리 짝짓기
  // 이어 붙일 가지 끝끼리의 짝. 키는 "가지번호:끝(a|b)"
  const links = new Map<string, { edge: number; end: End }>()
  const endKey = (edge: number, end: End) => `${edge}:${end}`
  // 교차점에서 가지가 뻗는 방향(단위 벡터). 너무 가까운 점은 흔들리므로 directionReach만큼 걸은 점을 기준으로 잽니다
  const directionFrom = (edge: Edge, end: End): Point => {
    const pts = end === 'a' ? edge.points : [...edge.points].reverse()
    const origin = pts[0]!
    let target = pts[pts.length - 1]!
    let walked = 0
    for (let i = 1; i < pts.length; i++) {
      walked += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y)
      if (walked >= options.directionReach) {
        target = pts[i]!
        break
      }
    }
    const dx = target.x - origin.x
    const dy = target.y - origin.y
    const len = Math.hypot(dx, dy) || 1
    return { x: dx / len, y: dy / len }
  }

  nodes.forEach((node, nodeId) => {
    const ends: { edge: number; end: End; dir: Point }[] = []
    for (const id of node.edges) {
      const edge = edges[id]!
      if (edge.a === nodeId) ends.push({ edge: id, end: 'a', dir: directionFrom(edge, 'a') })
      if (edge.b === nodeId) ends.push({ edge: id, end: 'b', dir: directionFrom(edge, 'b') })
    }
    if (ends.length < 2) return
    const pairs: { i: number; j: number; dot: number }[] = []
    for (let i = 0; i < ends.length; i++) {
      for (let j = i + 1; j < ends.length; j++) {
        // 두 방향의 내적(코사인). -1에 가까울수록 정반대, 곧 곧게 이어지는 한 획
        const dot = ends[i]!.dir.x * ends[j]!.dir.x + ends[i]!.dir.y * ends[j]!.dir.y
        // 가지가 둘뿐이면 무조건 잇고, 셋 이상이면 충분히 곧은 쌍만 이웃으로 인정합니다
        if (ends.length === 2 || dot < options.straightness) pairs.push({ i, j, dot })
      }
    }
    // 가장 곧은 쌍부터 짝짓고, 이미 짝지은 가지 끝은 다시 쓰지 않습니다
    pairs.sort((p, q) => p.dot - q.dot)
    const used = new Set<number>()
    for (const { i, j } of pairs) {
      if (used.has(i) || used.has(j)) continue
      used.add(i)
      used.add(j)
      const a = ends[i]!
      const b = ends[j]!
      links.set(endKey(a.edge, a.end), { edge: b.edge, end: b.end })
      links.set(endKey(b.edge, b.end), { edge: a.edge, end: a.end })
    }
  })

  // 이어진 가지들을 한 획으로 모읍니다.
  const strokes: TracedStroke[] = []
  const used = new Set<number>()
  // 가지를 들어온 끝(entry)부터 시작하는 방향의 점 목록으로 만듭니다
  const oriented = (edge: Edge, entry: End) =>
    entry === 'a' ? edge.points : [...edge.points].reverse()
  edges.forEach((edge, id) => {
    if (!edge.alive || used.has(id)) return
    used.add(id)
    let points = [...edge.points]
    let closed = false
    // 뒤로 늘이기: b 끝에서 이어진 가지를 따라가며 점을 붙입니다
    let tail: { edge: number; end: End } = { edge: id, end: 'b' }
    for (;;) {
      const next = links.get(endKey(tail.edge, tail.end))
      if (!next) break
      // 한 바퀴 돌아 자기 자신에게 돌아왔으면 고리
      if (next.edge === id) {
        closed = true
        break
      }
      // 이미 다른 획에 넣은 가지는 다시 쓰지 않습니다
      if (used.has(next.edge)) break
      used.add(next.edge)
      points = points.concat(oriented(edges[next.edge]!, next.end).slice(1))
      tail = { edge: next.edge, end: next.end === 'a' ? 'b' : 'a' }
    }
    // 앞으로 늘이기 (a 끝에서)
    if (!closed) {
      // 앞으로 늘이기: a 끝에서 반대 방향으로 이어진 가지를 앞에 붙입니다
      let head: { edge: number; end: End } = { edge: id, end: 'a' }
      for (;;) {
        const prev = links.get(endKey(head.edge, head.end))
        if (!prev || used.has(prev.edge)) break
        used.add(prev.edge)
        const segment = oriented(edges[prev.edge]!, prev.end === 'a' ? 'b' : 'a')
        points = segment.slice(0, -1).concat(points)
        head = { edge: prev.edge, end: prev.end === 'a' ? 'b' : 'a' }
      }
    }
    // 고리는 마지막 점이 처음 점과 같으므로 하나를 뺍니다
    if (closed && points.length > 1) points.pop()
    strokes.push({ points, closed })
  })

  return [...strokes, ...loops]
}
