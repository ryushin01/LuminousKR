# 시퀀스 다이어그램

LuminousKR의 주요 흐름을 순서대로 그렸습니다. 서버가 없으므로 모든 참여자는 브라우저 안(화면 스레드, Web Worker, 서비스 워커, 브라우저 저장소)에 있습니다. 구성은 [아키텍처](ARCHITECTURE.md), 조합 원리는 [조합 원리](engine.md), 가져오기는 [손글씨 가져오기](import.md), 배포·오프라인은 [CI · 배포](DEPLOYMENT.md)에 있습니다. GitHub는 Mermaid 블록을 그림으로 보여 줍니다.

## 1. 그리기와 자동 저장

획을 고치면 프로젝트 상태(Solid 스토어)가 바뀌고, 마지막 변경 뒤 0.4초가 지나면 Web Locks로 다른 탭과 차례를 맞춰 `localStorage`에 씁니다(`entities/font/model/store.ts`, `persistence.ts`). 다른 탭의 저장은 `storage` 이벤트로 받아 맞추고, 탭을 닫거나 숨기면 기다리던 저장을 잠금 없이 바로 씁니다.

```mermaid
sequenceDiagram
  autonumber
  actor U as 사용자
  participant C as 그리기 판(JamoCanvas)
  participant S as 프로젝트 상태(store.ts)
  participant L as Web Locks
  participant LS as localStorage(luminous-kr:project:v1)
  participant O as 다른 탭

  U->>C: 획 그리기·옮기기(포인터 또는 키보드)
  C->>S: 획 바꾸기(되돌리기 기록은 0.9초 안 변경을 하나로 묶음)
  S->>S: scheduleSave(0.4초 디바운스)
  S->>L: withWriteLock
  L-->>S: 차례
  S->>LS: 저장된 원문 확인(canOverwrite)
  alt 읽지 못하는 저장이 있음
    S->>S: 덮어쓰지 않고 보관(:unreadable:) 뒤 자동 저장 멈춤 알림(role="alert")
  else 쓸 수 있음
    S->>LS: setItem(직렬화한 프로젝트 2판)
    alt 저장 공간 초과
      S-->>U: 저장 실패 안내(원인과 할 일)
    end
  end
  LS--)O: storage 이벤트(쓴 탭이 아닌 탭에만 감)
  O->>O: 받은 작업으로 맞춤(receiveOtherTabSave)
  U->>S: 탭 닫기·숨기기(pagehide, visibilitychange)
  S->>LS: flushProjectSave(잠금 없이 바로 씀)
```

## 2. 미리보기 조합(조합 워커)

화면은 `entities/font/api/engine-client.ts`만 부르고, 계산은 Web Worker(`engine.worker.ts`)가 합니다. 워커는 편집 미리보기용(live)과 전체 글꼴 만들기용(build) 두 개라 큰 작업이 미리보기를 막지 않습니다. 호출 모양은 `engine-protocol.ts`, 전달은 `shared/lib/worker-rpc`입니다.

```mermaid
sequenceDiagram
  autonumber
  participant V as 화면(GlyphView·미리보기)
  participant EC as engine-client(live)
  participant R as RpcClient(worker-rpc)
  participant W as 조합 워커(engine.worker.ts)

  V->>EC: renderGlyphs(project, revision, items)
  EC->>R: call('render', unwrap한 프로젝트)
  R->>W: postMessage(요청 id, 구조화 복제)
  W->>W: 파생 규칙·배치 → Clipper2로 굵기·합치기 → 곡선 맞춤
  W-->>R: SVG path d·글자 너비
  R-->>V: RenderedGlyph[]
  alt 워커 스크립트를 받지 못함(배포 뒤 옛 파일 삭제·연결 끊김)
    R->>V: reportIfAssetLoadError → 새로 고침 안내(features/app-update)
  end
```

## 3. 글꼴 내보내기(OTF·WOFF·WOFF2·ZIP)

`pages/export/model/exporter.ts`가 build 워커에 11,172자(영문을 켜면 94자 더) 조합과 파일 만들기를 맡기고, 진행 상황(compose → encode → compress)을 받아 화면에 그립니다. 굵기를 여러 벌 고르면 굵기마다 만든 뒤 ZIP 하나로 묶습니다. 결과는 브라우저 안에서만 내려받습니다.

```mermaid
sequenceDiagram
  autonumber
  actor U as 사용자
  participant E as 내보내기 화면(ExportPage)
  participant X as exporter
  participant B as engine-client(build)
  participant W as 조합 워커(build)

  U->>E: 형식·굵기 고르고 내보내기
  Note over E: ExportCheck가 비어 있는 자모를 미리 알림(precheckProject)
  E->>X: 시작, AbortController 만듦
  loop 고른 굵기마다
    X->>B: buildFontFile(굵기를 맞춘 프로젝트, 형식, onProgress, signal)
    B->>W: call('build')
    W-->>X: 진행(compose·encode·compress, ConstellationProgress)
    W->>W: opentype.js로 OTF, WOFF, brotli-wasm으로 WOFF2
    W-->>X: BuildResult(ArrayBuffer들)
  end
  opt 굵기 여러 벌
    X->>B: zipFiles(entries, 버퍼 전달)
    W-->>X: ZIP ArrayBuffer
  end
  X-->>E: 결과(done) → 내려받기 링크
  U->>E: 취소
  E->>X: abort → RpcAbortError로 멈춤
```

## 4. 손글씨 가져오기(양식 PDF·사진)

`pages/import/model/importer.ts`가 파일마다 쪽 그림(ImageBitmap)을 만들고 인식 워커(`recognize.worker.ts`)에 넘깁니다. PDF는 pdf.js를 쓸 때만 불러오고, 표준 글꼴·WASM·색 프로필도 사이트 안 `assets/pdfjs-<판>/`에서 받습니다(`read-files.ts`). PDF는 6쪽까지 읽고 넘는 쪽 수를 알립니다.

```mermaid
sequenceDiagram
  autonumber
  actor U as 사용자
  participant I as 가져오기 화면(ImportPage)
  participant M as importer
  participant P as pdf.js(지연 로딩)
  participant RW as 인식 워커(recognize.worker.ts)
  participant S as 프로젝트 상태

  U->>I: 양식 PDF·사진 올리기
  I->>M: 파일 목록
  alt PDF
    M->>P: getDocument(사이트 안 자료 주소)
    P-->>M: 쪽마다 캔버스 → ImageBitmap(최대 6쪽)
  else 사진
    M->>M: createImageBitmap
  end
  M->>RW: page(bitmap, 양식 칸 위치) 또는 single(bitmap, 테두리), bitmap 전달
  RW-->>M: 칸마다 획(한도 넘는 칸은 까닭과 함께 제외)
  M-->>I: 후보 목록(자모마다 마지막 것 하나만 고름, 늦게 끝난 앞 파일이 덮지 않음)
  U->>I: 적용
  I->>M: apply(펜 굵기 쓸지)
  M->>S: 고른 자모의 기본 그림 바꾸기(되돌리기 가능)
```

## 5. 오프라인과 배포 뒤 새로 고침

프로덕션 빌드는 첫 화면을 다 연 뒤 서비스 워커를 등록하고(`src/app/lib/registerServiceWorker.ts`), 데이터 절약 모드가 아니면 쓸 때만 받는 pdf.js·WOFF2 압축기도 미리 받아 둡니다. 화면 주소는 네트워크 우선, 빌드 자산은 캐시 우선입니다(`scripts/sw-template.js`).

```mermaid
sequenceDiagram
  autonumber
  participant P as 화면
  participant SW as 서비스 워커(sw.js)
  participant C as Cache Storage
  participant N as GitHub Pages

  P->>SW: register(sw.js, scope=BASE_URL)(load 뒤)
  SW->>C: install: 화면·자산 미리 담기, skipWaiting
  SW->>C: activate: 옛 판 캐시 지우기, clients.claim
  P->>SW: postMessage('warm')(데이터 절약 모드면 생략)
  SW->>N: 지연 자산 받기(이미 있으면 건너뜀)
  P->>SW: 화면 이동(navigate)
  SW->>N: 네트워크 먼저
  alt 연결 끊김
    SW->>C: 담아 둔 화면(없으면 첫 화면)
  end
  P->>SW: /assets/ 요청
  SW->>C: 캐시 먼저, 없으면 받아서 담기
  alt 새 배포로 옛 조각이 없음(404·vite:preloadError·WorkerLoadError)
    P->>P: app-update가 알아보고 새로 고침 안내
    P->>P: 기다리던 자동 저장을 먼저 쓰고, 잃을 것이 있으면 까닭을 알린 뒤 따로 확인
  end
```
