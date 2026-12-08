// 요청: 번호(id), 부를 처리기 이름(method), 넘길 값(payload)
export type RpcRequest = { id: number; method: string; payload: unknown }

// 응답 세 종류(kind): 진행 상황, 결과, 오류. 번호로 어느 요청의 응답인지 짝짓습니다
export type RpcResponse =
  | { id: number; kind: 'progress'; data: unknown }
  | { id: number; kind: 'result'; data: unknown }
  | { id: number; kind: 'error'; message: string; name?: string; restart?: boolean }

/** 워커 전역 객체 중 필요한 부분 (DOM·WebWorker 타입 정의가 겹치지 않게 직접 적음) */
export type WorkerScopeLike = {
  postMessage(message: unknown, transfer?: Transferable[]): void
  addEventListener(type: 'message', listener: (event: MessageEvent<RpcRequest>) => void): void
}

// 처리기가 받는 도구: progress는 진행 알림, transfer는 복사 없이 넘길 버퍼 등록
export type HandlerContext = {
  progress(data: unknown): void
  /** 결과와 함께 복사 없이 넘길 버퍼 */
  transfer(...list: Transferable[]): void
}

// 이름 → 처리기 함수 목록. 각 처리기의 payload 타입은 서로 다르므로 등록할 때만 느슨하게 받습니다.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Handlers = Record<string, (payload: any, context: HandlerContext) => unknown>

/**
 * 처리기가 이 표시를 붙인 오류를 던지면, 받는 쪽은 그 요청을 실패시키고 워커를 끝내 다음 요청 때 새로 띄웁니다.
 * 같은 워커에서는 다시 시도해도 소용없는 실패(한 번 실패한 WASM 초기화처럼 모듈이 실패를 기억하는 경우)에 씁니다.
 */
// Object.assign으로 오류 객체에 표시를 붙입니다. 반환 타입으로 표시가 붙었음을 알립니다
export function markWorkerRestart<E extends Error>(error: E): E & { restartWorker: true } {
  return Object.assign(error, { restartWorker: true as const })
}

// unknown 오류를 안전하게 검사합니다(instanceof와 in으로 좁힘)
const needsRestart = (error: unknown) =>
  error instanceof Error && 'restartWorker' in error && error.restartWorker === true

/** 워커 쪽: 요청을 받아 처리기를 부르고 응답합니다. */
// 워커 쪽: 메시지를 받을 때마다 처리기를 찾아 실행하고 결과·오류를 되돌려 보냅니다
export function serveRpc(scope: WorkerScopeLike, handlers: Handlers): void {
  scope.addEventListener('message', async (event) => {
    const { id, method, payload } = event.data
    const handler = handlers[method]
    // 등록되지 않은 요청 이름
    if (!handler) {
      scope.postMessage({
        id,
        kind: 'error',
        message: `알 수 없는 요청: ${method}`,
        // 응답 모양이 맞는지 컴파일 때 검사합니다(타입은 그대로 둠)
      } satisfies RpcResponse)
      return
    }
    // 큰 버퍼는 복사하지 않고 소유권을 넘겨 빠르게 보냅니다
    const transfer: Transferable[] = []
    try {
      const data = await handler(payload, {
        progress: (progressData) =>
          scope.postMessage({ id, kind: 'progress', data: progressData } satisfies RpcResponse),
        transfer: (...list) => transfer.push(...list),
      })
      scope.postMessage({ id, kind: 'result', data } satisfies RpcResponse, transfer)
    } catch (error) {
      // 오류 종류(name)도 넘겨, 받는 쪽이 입력 문제(RangeError 등)와 일시적인 실패를 가려 안내할 수 있게 합니다.
      const message = error instanceof Error ? error.message : String(error)
      const name = error instanceof Error ? error.name : undefined
      // false를 undefined로 바꿔 메시지에서 아예 빠지게 합니다
      const restart = needsRestart(error) || undefined
      scope.postMessage({ id, kind: 'error', message, name, restart } satisfies RpcResponse)
    }
  })
}

/** 워커 파일 안에서: 그 워커의 전역 객체(self)로 요청을 받습니다. */
// 실제 워커 파일에서 쓰는 한 줄 도우미(전역 객체 globalThis를 scope로 넘김)
export function serveRpcInWorker(handlers: Handlers): void {
  serveRpc(
    {
      postMessage: (message, transfer) => globalThis.postMessage(message, { transfer }),
      addEventListener: (type, listener) => globalThis.addEventListener(type, listener),
    },
    handlers,
  )
}

// 처리기마다 payload·result·progress의 타입을 적는 설계도. 부르는 쪽이 타입 검사를 받습니다
export type MethodSpec = { payload: unknown; result: unknown; progress?: unknown }

export type CallOptions<P> = {
  onProgress?: (progress: P) => void
  signal?: AbortSignal
  transfer?: Transferable[]
}

// 아직 응답을 못 받은 요청의 약속(resolve/reject)과 진행 콜백
type Pending = {
  resolve: (value: unknown) => void
  reject: (reason: unknown) => void
  onProgress?: (progress: unknown) => void
}

/**
 * 워커 스크립트를 받지 못했거나 시작하지 못했을 때.
 * 배포 뒤 이전 파일이 지워졌거나(GitHub Pages) 연결이 끊긴 경우로, 새로 고치면 풀립니다.
 */
// 워커 파일을 못 받았을 때의 오류
export class WorkerLoadError extends Error {
  constructor(message = '작업 스레드를 불러오지 못했습니다.') {
    super(message)
    this.name = 'WorkerLoadError'
  }
}

// 취소된 작업의 오류. name을 AbortError로 해 표준 취소 오류와 같게 다룹니다
export class RpcAbortError extends Error {
  constructor() {
    super('작업을 취소했습니다.')
    this.name = 'AbortError'
  }
}

export type RpcClientOptions = {
  /** 워커를 띄우지 못했거나 워커가 죽었을 때 (앱 전체 알림 등) */
  onWorkerError?: (error: Error) => void
}

/** 메인 스레드 쪽: 워커를 필요할 때 띄우고 요청을 보냅니다. */
// 제네릭 Methods: 처리기 설계도를 받아 call의 인자·결과 타입을 자동으로 맞춥니다
export class RpcClient<Methods extends Record<string, MethodSpec>> {
  // 필요할 때 처음 만들고(지연 생성), 끝내면 null로 되돌려 다음에 새로 만듭니다
  private worker: Worker | null = null
  private nextId = 1
  // 요청 번호 → 대기 중인 약속
  private readonly pending = new Map<number, Pending>()
  private readonly createWorker: () => Worker
  private readonly options: RpcClientOptions

  constructor(createWorker: () => Worker, options: RpcClientOptions = {}) {
    this.createWorker = createWorker
    this.options = options
  }

  // 워커가 없으면 만들고 메시지·오류 처리기를 답니다
  private ensureWorker(): Worker {
    if (this.worker) return this.worker
    const worker = this.createWorker()
    worker.addEventListener('message', (event: MessageEvent<RpcResponse>) => {
      const response = event.data
      // 이미 끝났거나 취소된 요청의 늦은 응답은 무시합니다
      const entry = this.pending.get(response.id)
      if (!entry) return
      if (response.kind === 'progress') {
        entry.onProgress?.(response.data)
        return
      }
      this.pending.delete(response.id)
      if (response.kind === 'result') entry.resolve(response.data)
      else {
        const error = new Error(response.message)
        if (response.name) error.name = response.name
        entry.reject(error)
        // 다시 쓸 수 없는 워커: 끝내고 남은 요청도 모두 실패시킵니다
        if (response.restart) {
          // 이 워커는 다시 쓸 수 없으므로 끝내고 다음 요청 때 새로 띄웁니다(앱 파일을 받지 못한 경우면 알림).
          this.worker?.terminate()
          this.worker = null
          this.failAll(error)
          this.options.onWorkerError?.(error)
        }
      }
    })
    // 워커가 시작하지 못했거나 죽었을 때
    worker.addEventListener('error', (event) => {
      event.preventDefault()
      // 스크립트를 받지 못한 경우(배포 뒤 404, 연결 끊김)에는 문구가 없는 오류 이벤트가 옵니다.
      const error = event.message ? new Error(event.message) : new WorkerLoadError()
      this.failAll(error)
      this.worker?.terminate()
      this.worker = null
      this.options.onWorkerError?.(error)
    })
    this.worker = worker
    return worker
  }

  // 기다리던 모든 요청을 같은 까닭으로 실패시킵니다
  private failAll(reason: unknown): void {
    for (const entry of this.pending.values()) entry.reject(reason)
    this.pending.clear()
  }

  // 처리기를 부르고 결과를 약속으로 돌려줍니다. K는 등록된 처리기 이름만 허용합니다
  call<K extends keyof Methods & string>(
    method: K,
    payload: Methods[K]['payload'],
    options: CallOptions<Methods[K]['progress']> = {},
  ): Promise<Methods[K]['result']> {
    if (options.signal?.aborted) return Promise.reject(new RpcAbortError())
    const worker = this.ensureWorker()
    // 요청 번호를 하나씩 올립니다
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      const { signal } = options
      // 취소: 이미 끝난 요청이면 무시, 아니면 워커를 끝내 모든 요청을 취소로 처리합니다
      const onAbort = () => {
        if (!this.pending.has(id)) return
        // 동기 계산 중인 워커는 메시지를 못 받으므로 끝내고 새로 띄웁니다.
        this.terminate(new RpcAbortError())
      }
      // 끝난 요청의 취소 처리기는 떼어, 오래 쓰는 신호에 처리기가 쌓이지 않게 합니다.
      const settle = () => signal?.removeEventListener('abort', onAbort)
      this.pending.set(id, {
        resolve: (value) => {
          settle()
          resolve(value as Methods[K]['result'])
        },
        reject: (reason) => {
          settle()
          reject(reason)
        },
        onProgress: options.onProgress as ((progress: unknown) => void) | undefined,
      })
      // once: 한 번만 듣고 자동으로 해제
      signal?.addEventListener('abort', onAbort, { once: true })
      // transfer 목록의 버퍼는 복사 대신 이동되어 빠릅니다
      worker.postMessage({ id, method, payload } satisfies RpcRequest, options.transfer ?? [])
    })
  }

  /** 워커를 끝냅니다. 기다리던 요청은 모두 reason으로 실패합니다. */
  terminate(reason: unknown = new RpcAbortError()): void {
    this.worker?.terminate()
    this.worker = null
    this.failAll(reason)
  }
}
