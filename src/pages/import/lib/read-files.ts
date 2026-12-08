/** 올린 파일을 그림(ImageBitmap)으로 바꿉니다. PDF는 쪽마다 한 장씩. */
import { isAssetLoadError, reportAssetLoadFailure } from '@/shared/lib/app-update'

export class ImportFileError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ImportFileError'
  }
}

export type PageSource = { label: string; bitmap: ImageBitmap }

/** 읽은 쪽과, 쪽 수 한도 때문에 건너뛴 쪽 수 */
export type ReadResult = { pages: PageSource[]; skippedPages: number }

// 한 번에 읽을 쪽 수 상한. 긴 PDF가 메모리를 다 쓰지 않게 막습니다
export const MAX_PDF_PAGES = 6
const MAX_FILE_BYTES = 40 * 1024 * 1024
/** PDF를 그림으로 바꿀 때의 배율 (1 = 72dpi, 2.5 ≈ 180dpi) */
const PDF_SCALE = 2.5
/** 쪽 하나를 그림으로 바꿀 때의 최대 픽셀 수 (RGBA 약 95MiB). 큰 판형도 메모리를 넘치지 않게 */
export const MAX_PAGE_PIXELS = 25_000_000

/**
 * 쪽을 그릴 캔버스 크기: 2.5배로 그리되, 정수로 내린 가로×세로가 MAX_PAGE_PIXELS를 넘지 않게
 * 배율을 줄입니다 (반올림하면 상한을 조금 넘을 수 있어 내림).
 */
export function pageCanvasSize(
  width: number,
  height: number,
): { scale: number; width: number; height: number } {
  // 넓이 비율의 제곱근을 쓰면 가로·세로 길이 비율로 바뀌어, 넓이가 상한을 넘지 않게 됩니다
  const scale = Math.min(PDF_SCALE, Math.sqrt(MAX_PAGE_PIXELS / (width * height)))
  const w = Math.max(1, Math.floor(width * scale))
  // 가로를 정수로 내린 뒤 세로가 상한 안에 들도록 한 번 더 줄입니다
  const h = Math.max(1, Math.min(Math.floor(height * scale), Math.floor(MAX_PAGE_PIXELS / w)))
  return { scale, width: w, height: h }
}

// 브라우저가 붙인 종류(MIME)나 .pdf 확장자 중 하나라도 맞으면 PDF로 봅니다
export function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
}

/**
 * pdf.js가 따로 받는 자료(표준 글꼴·WASM·색 프로필·문자표)의 주소. 빌드가 사이트 안 `assets/pdfjs-<판>/`에
 * 두므로(vite.config.ts) 인터넷 없이도 받고, 한 번 받으면 서비스 워커가 저장합니다.
 * pdf.js 워커가 직접 받도록 절대 주소로 줍니다(네 가지를 모두 주어야 워커가 직접 받음).
 */
export function pdfjsDataUrls(pdfjsVersion: string, baseUri = document.baseURI) {
  const root = new URL(`${import.meta.env.BASE_URL}assets/pdfjs-${pdfjsVersion}/`, baseUri).href
  return {
    cMapUrl: `${root}cmaps/`,
    cMapPacked: true,
    iccUrl: `${root}iccs/`,
    standardFontDataUrl: `${root}standard_fonts/`,
    wasmUrl: `${root}wasm/`,
  }
}

async function renderPdf(file: File): Promise<ReadResult> {
  // pdf.js는 PDF를 올렸을 때만 받습니다 (큰 라이브러리와 워커).
  const [pdfjs, { default: workerUrl }] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  // pdf.js 6은 글꼴 해석에 eval을 쓰지 않습니다(앱의 CSP도 eval을 막음).
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    ...pdfjsDataUrls(pdfjs.version),
  })
  // 브라우저 전역 이름 document와 겹치지 않도록 뒤에 _를 붙였습니다
  const document_ = await task.promise
  try {
    const pages: PageSource[] = []
    // 쪽 수가 한도를 넘으면 앞쪽만 읽고, 나머지 쪽 수는 알림에 씁니다
    const count = Math.min(document_.numPages, MAX_PDF_PAGES)
    for (let i = 1; i <= count; i++) {
      const page = await document_.getPage(i)
      const natural = page.getViewport({ scale: 1 })
      const size = pageCanvasSize(natural.width, natural.height)
      const viewport = page.getViewport({ scale: size.scale })
      const canvas = document.createElement('canvas')
      try {
        canvas.width = size.width
        canvas.height = size.height
        await page.render({ canvas, viewport }).promise
        pages.push({ label: `${file.name} ${i}쪽`, bitmap: await createImageBitmap(canvas) })
      } finally {
        // 다 쓴 캔버스(쪽당 수십 MB)를 바로 돌려줍니다(그리다 실패해도). iOS Safari는 캔버스 메모리 전체 한도가 있어,
        // 가비지 수집을 기다리면 큰 PDF에서 다음 쪽을 그리지 못할 수 있습니다.
        canvas.width = 0
        canvas.height = 0
      }
      // pdf.js가 이 쪽을 위해 잡아 둔 내부 자료를 풀어 줍니다
      page.cleanup()
    }
    return { pages, skippedPages: document_.numPages - count }
  } finally {
    await task.destroy()
  }
}

export async function readPageSources(file: File): Promise<ReadResult> {
  if (file.size > MAX_FILE_BYTES) {
    throw new ImportFileError(
      `${file.name}: 파일이 너무 큽니다(40MB 넘음). 해상도를 줄이거나 쪽을 나눠 올려 주세요.`,
    )
  }
  if (isPdf(file)) {
    try {
      return await renderPdf(file)
    } catch (error) {
      if (isAssetLoadError(error)) {
        // PDF 도구(pdf.js)는 PDF를 올릴 때 받으므로, 배포 뒤 열린 탭이면 여기서 처음 실패합니다.
        reportAssetLoadFailure()
        throw new ImportFileError(
          `${file.name}: PDF를 여는 도구를 불러오지 못했습니다(새 버전이 나왔거나 연결이 끊겼을 수 있음). 화면 아래의 새로 고침을 눌러 주세요.`,
        )
      }
      throw new ImportFileError(
        `${file.name}: PDF를 열지 못했습니다. 암호가 걸렸거나 손상되지 않았는지 확인해 주세요.`,
      )
    }
  }
  if (!file.type.startsWith('image/')) {
    throw new ImportFileError(`${file.name}: PDF나 그림 파일(PNG·JPEG·WebP)만 올릴 수 있습니다.`)
  }
  try {
    // 그림 파일은 브라우저가 바로 해독해 비트맵으로 만듭니다
    return { pages: [{ label: file.name, bitmap: await createImageBitmap(file) }], skippedPages: 0 }
  } catch {
    throw new ImportFileError(
      `${file.name}: 그림을 열지 못했습니다. HEIC 사진이면 JPEG로 바꾸거나 화면을 찍어 올려 주세요.`,
    )
  }
}
