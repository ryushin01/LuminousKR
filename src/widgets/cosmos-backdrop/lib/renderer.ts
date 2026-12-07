/**
 * WebGL2로 배경(우주와 일식)을 그리는 렌더러를 만듭니다. 화면 UI와 분리해 "그릴 수 있는가"와 "어떻게 그리는가"만 맡습니다.
 */
// 셰이더는 GPU에서 도는 작은 프로그램입니다. 꼭짓점 셰이더는 모양을, 조각 셰이더는 화소마다 색을 정합니다
import { FRAGMENT_SHADER, VERTEX_SHADER } from './shader.ts'

// 만들어진 렌더러가 가진 기능 셋. render: 한 장 그리기, resize: 크기 바꾸기, dispose: GPU 자원 정리
export type CosmosRenderer = {
  render(timeSeconds: number, dim: number): void
  resize(width: number, height: number): void
  dispose(): void
}

// 화면 비율에 따라 행성의 위치(x, y)와 반지름을 고릅니다. 값은 화면 높이를 1로 본 단위입니다
export function planetFor(width: number, height: number): { x: number; y: number; radius: number } {
  // 가로÷세로. Math.max(1, height)는 높이 0으로 나누는 일을 막습니다
  const aspect = width / Math.max(1, height)
  // 세로로 긴 화면(휴대폰)
  if (aspect < 0.9) return { x: aspect * 0.18, y: 0.3, radius: 0.13 }
  return { x: aspect * 0.24, y: 0.13, radius: 0.17 }
}

// 정규식 뒤 i는 대소문자 구분 없음
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|basic render/i

// 소프트웨어 렌더러인지. 전체 화면 셰이더를 CPU로 그리면 화면이 버벅이고 컴파일만 몇 초 걸리므로 쓰지 않습니다.
export function isSoftwareRenderer(gl: WebGL2RenderingContext): boolean {
  // 그래픽 장치의 이름을 알려 주는 확장. 브라우저가 막아 두었으면 null
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  // unknown으로 받고 아래에서 문자열인지 검사합니다(단언 없이 안전하게 쓰기 위함)
  const name = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) as unknown
  return typeof name === 'string' && SOFTWARE_RENDERER.test(name)
}

// 다음 화면 그리기까지 기다립니다 (컴파일이 끝났는지 다시 볼 때).
export const nextFrame = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => resolve()))

// KHR_parallel_shader_compile의 완료 상태 상수
const COMPLETION_STATUS_KHR = 0x91b1

// 셰이더 프로그램이 다 만들어질 때까지 기다립니다.
async function waitForProgram(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  parallel: boolean,
  waitFrame: () => Promise<void>,
): Promise<boolean> {
  // 병렬 컴파일 확장이 있으면 "끝났나?"를 프레임마다 물으며 기다립니다(그동안 화면이 멈추지 않음)
  if (parallel) {
    while (!gl.getProgramParameter(program, COMPLETION_STATUS_KHR)) {
      await waitFrame()
      // 기다리는 중 GPU 연결이 끊겼다면 포기합니다
      if (gl.isContextLost()) return false
    }
  }
  // 링크가 성공했는지(=== true로 정확한 불리언만 인정)
  return gl.getProgramParameter(program, gl.LINK_STATUS) === true
}

// WebGL2 배경 그리기를 준비합니다. 못 쓰거나 셰이더를 만들지 못하면 null (CSS 배경으로 대신함).
export async function createCosmosRenderer(
  canvas: HTMLCanvasElement,
  waitFrame: () => Promise<void> = nextFrame,
): Promise<CosmosRenderer | null> {
  // antialias·alpha를 꺼서 비용을 줄이고, low-power로 배터리 부담을 낮춥니다
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: true,
  })
  // WebGL2를 지원하지 않는 환경
  if (!gl) return null
  // 소프트웨어 렌더러면 GPU 자원을 바로 돌려주고 포기합니다
  if (isSoftwareRenderer(gl)) {
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return null
  }
  // 셰이더 두 개와 프로그램(둘을 묶은 것)을 만듭니다. 만들지 못하면(null) 포기합니다
  const vertex = gl.createShader(gl.VERTEX_SHADER)
  const fragment = gl.createShader(gl.FRAGMENT_SHADER)
  const program = gl.createProgram()
  if (!vertex || !fragment || !program) return null
  const parallel = gl.getExtension('KHR_parallel_shader_compile') !== null
  // 셰이더 소스 글자를 GPU 쪽에 전합니다
  gl.shaderSource(vertex, VERTEX_SHADER)
  gl.shaderSource(fragment, FRAGMENT_SHADER)
  gl.compileShader(vertex)
  gl.compileShader(fragment)
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  // 두 셰이더를 하나의 프로그램으로 잇습니다
  gl.linkProgram(program)

  // 프로그램과 셰이더를 GPU에서 지웁니다
  const release = () => {
    gl.deleteProgram(program)
    gl.deleteShader(vertex)
    gl.deleteShader(fragment)
  }
  // 컴파일·링크가 실패하면 정리하고 null
  if (!(await waitForProgram(gl, program, parallel, waitFrame))) {
    release()
    return null
  }
  gl.useProgram(program)

  // 화면 전체를 덮는 삼각형 하나. 화면 밖으로 크게 삐져나온 삼각형 하나가 사각형 두 개보다 단순하고 빠릅니다
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  // 꼭짓점 셰이더의 aPosition 입력에 위 좌표를 연결합니다
  const position = gl.getAttribLocation(program, 'aPosition')
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

  // uniform: 모든 화소가 함께 읽는 값. 이름으로 위치를 찾아 둡니다
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const uResolution = uniform('uResolution')
  const uTime = uniform('uTime')
  const uDim = uniform('uDim')
  const uPlanet = uniform('uPlanet')
  const uRadius = uniform('uRadius')

  return {
    // 캔버스 화소 수와 시야(viewport)를 바꾸고, 크기에 맞춘 행성 위치를 셰이더에 전합니다
    resize(width, height) {
      canvas.width = width
      canvas.height = height
      gl.viewport(0, 0, width, height)
      gl.uniform2f(uResolution, width, height)
      const planet = planetFor(width, height)
      gl.uniform2f(uPlanet, planet.x, planet.y)
      gl.uniform1f(uRadius, planet.radius)
    },
    // 시간과 밝기를 전하고 삼각형(화면 전체)을 그립니다
    render(timeSeconds, dim) {
      gl.uniform1f(uTime, timeSeconds)
      gl.uniform1f(uDim, dim)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      gl.deleteBuffer(buffer)
      release()
    },
  }
}
