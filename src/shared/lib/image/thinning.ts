import type { BinaryImage } from './raster.ts'

/**
 * Zhang–Suen 세선화: 굵은 잉크를 한 픽셀 두께의 가운데 선(뼈대)으로 깎습니다.
 * 테두리 한 줄은 바탕으로 보고 건너뜁니다.
 */
export function thin(image: BinaryImage): BinaryImage {
  const { width, height } = image
  // 입력은 바꾸지 않고 복사본에서 깎습니다
  const data = image.data.slice()
  // 범위 밖은 바탕(0)으로 봅니다
  const at = (x: number, y: number) =>
    x < 0 || y < 0 || x >= width || y >= height ? 0 : data[y * width + x]!
  // 한 번에 지울 화소 목록. 같은 단계 안에서는 지우기 전 상태로 판단해야 해서 모아 두었다가 한꺼번에 지웁니다
  const marked: number[] = []
  let changed = true
  // 더 지울 게 없을 때까지 되풀이하되, 200번을 넘으면 멈춥니다
  for (let guard = 0; changed && guard < 200; guard++) {
    changed = false
    // Zhang–Suen은 한 번에 두 단계(동남쪽 → 서북쪽 가장자리)로 번갈아 깎습니다
    for (let pass = 0; pass < 2; pass++) {
      marked.length = 0
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          if (data[y * width + x] !== 1) continue
          // 중심 화소 둘레 8칸(위부터 시계 방향 p2~p9)
          const p2 = at(x, y - 1)
          const p3 = at(x + 1, y - 1)
          const p4 = at(x + 1, y)
          const p5 = at(x + 1, y + 1)
          const p6 = at(x, y + 1)
          const p7 = at(x - 1, y + 1)
          const p8 = at(x - 1, y)
          const p9 = at(x - 1, y - 1)
          // 둘레의 잉크 수. 1개 이하면 끝점이고 7개 이상이면 안쪽이라 지우지 않습니다
          const neighbors = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9
          if (neighbors < 2 || neighbors > 6) continue
          // 둘레를 한 바퀴 돌며 바탕→잉크로 바뀌는 횟수가 1이어야 지워도 선이 끊기지 않습니다
          const ring = [p2, p3, p4, p5, p6, p7, p8, p9, p2]
          let transitions = 0
          for (let i = 0; i < 8; i++) if (ring[i] === 0 && ring[i + 1] === 1) transitions += 1
          if (transitions !== 1) continue
          if (
            // 단계별 추가 조건(어느 방향 가장자리를 지울지)
            pass === 0
              ? p2 * p4 * p6 !== 0 || p4 * p6 * p8 !== 0
              : p2 * p4 * p8 !== 0 || p2 * p6 * p8 !== 0
          )
            continue
          marked.push(y * width + x)
        }
      }
      for (const index of marked) data[index] = 0
      if (marked.length > 0) changed = true
    }
  }
  return { width, height, data }
}
