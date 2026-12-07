/**
 * 기하 계산에서 함께 쓰는 기본 타입입니다.
 * 좌표 방향은 쓰는 곳에 따라 다릅니다. 글꼴 윤곽은 y가 위로 커지고(글꼴 단위), 화면·그림은 y가 아래로 커집니다.
 */
// 점 하나 (또는 방향을 나타내는 벡터)
export type Point = { x: number; y: number }

// 축에 나란한 사각형. (x0, y0)이 작은 쪽 모서리, (x1, y1)이 큰 쪽 모서리
export type Rect = { x0: number; y0: number; x1: number; y1: number }

/**
 * 윤곽선 조각 하나: 직선(L) 또는 3차 베지어(C). SVG path의 L·C 명령과 같습니다.
 * 시작점은 따로 적지 않고 앞 조각의 끝점을 씁니다(공간 절약, 이어짐 보장).
 * | 로 묶은 타입은 "둘 중 하나"이고, type 값으로 어느 쪽인지 가립니다(구별된 유니온)
 */
export type Segment =
  | { type: 'L'; x: number; y: number }
  | { type: 'C'; x1: number; y1: number; x2: number; y2: number; x: number; y: number }

/** 닫힌 윤곽선 하나. 마지막 조각의 끝점이 start로 돌아와야 합니다(글꼴의 닫힌 경로) */
export type Contour = { start: Point; segments: Segment[] }

// 아무것도 담지 않은 사각형. 무한대로 두면 어떤 점과 합쳐도 그 점만 남습니다(최소·최대 계산의 시작 값)
export const EMPTY_RECT: Rect = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
