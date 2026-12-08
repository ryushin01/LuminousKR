/**
 * 이미지 처리의 공개 API입니다. 사진 → 회색조 → 이진화 → 덩어리 → 세선화 → 획 추적 순서의 도구들입니다.
 */
export type { BinaryImage, GrayImage } from './raster.ts'
export { countInk, createBinary, createGray, percentile, rgbaToGray, sampleGray } from './raster.ts'
export { adaptiveBinarize, otsuThreshold, relativeBinarize } from './threshold.ts'
export { findComponents, removeSmallComponents } from './components.ts'
export type { Component } from './components.ts'
export { applyHomography, solveHomography } from './homography.ts'
export type { Homography } from './homography.ts'
export { thin } from './thinning.ts'
export { traceSkeleton } from './trace.ts'
export type { TraceOptions, TracedStroke } from './trace.ts'
export { asEllipse, simplifyPolyline } from './simplify.ts'
