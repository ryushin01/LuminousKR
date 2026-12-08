/**
 * 프로젝트 저장(파일 내려받기), 열기(파일 올리기), 기본·빈 글꼴로 새로 시작하는 버튼 묶음입니다.
 */
import { Show, createSignal, createUniqueId } from 'solid-js'
import {
  ProjectFormatError,
  createBlankProject,
  createPresetProject,
  fontProject,
  parseProjectJson,
  projectToJson,
  replaceProject,
} from '@/entities/font'
import { downloadFile, safeFileName } from '@/shared/lib/download'
import { Button } from '@/shared/ui/button'
import { Icon } from '@/shared/ui/icon'
import { StatusMessage } from '@/shared/ui/status-message'
import styles from './ProjectActions.module.css'

// 열 수 있는 프로젝트 파일의 최대 크기(5MB). 너무 큰 파일을 읽다 화면이 멈추는 것을 막습니다
const MAX_PROJECT_BYTES = 5 * 1024 * 1024

// compact가 참이면 '기본 글꼴로'·'빈 글꼴로 시작' 버튼을 감춥니다
export function ProjectActions(props: { compact?: boolean }) {
  // 숨긴 파일 입력과 보이는 레이블을 이어 줄 id
  const inputId = createUniqueId()
  const [message, setMessage] = createSignal('')
  const [error, setError] = createSignal('')

  // 프로젝트를 JSON 글자로 만들어 파일로 내려받습니다. 파일 이름의 특수문자는 safeFileName이 걸러 줍니다
  const save = () => {
    downloadFile(
      projectToJson(),
      `${safeFileName(fontProject.name, 'luminous-project')}.luminous.json`,
      'application/json',
    )
    setError('')
    setMessage('프로젝트 파일(.json)을 내려받았습니다.')
  }

  // 고른 파일을 읽어 프로젝트로 바꿉니다. 파일이 없으면 그냥 끝
  const open = async (file: File | undefined) => {
    if (!file) return
    setMessage('')
    if (file.size > MAX_PROJECT_BYTES) {
      setError('파일이 너무 큽니다(5MB 넘음). LuminousKR에서 저장한 .json 파일을 골라 주세요.')
      return
    }
    try {
      // 외부 파일이므로 모양을 검사하며 읽습니다. 잘못된 파일이면 ProjectFormatError를 던집니다
      const project = parseProjectJson(await file.text())
      // 지금 프로젝트를 통째로 바꿉니다. 되돌리기로 이전 작업에 돌아갈 수 있습니다
      replaceProject(project)
      setError('')
      setMessage(
        `'${project.name}' 프로젝트를 열었습니다. 되돌리기로 이전 작업에 돌아갈 수 있습니다.`,
      )
    } catch (cause) {
      setError(
        // 우리가 아는 형식 오류면 그 안내 글을, 그 밖의 예외면 일반 안내를 보여 줍니다
        cause instanceof ProjectFormatError
          ? cause.message
          : '파일을 읽지 못했습니다. 다른 파일로 다시 시도해 주세요.',
      )
    }
  }

  // blank가 참이면 빈 글꼴, 아니면 기본 글꼴로 바꿉니다
  const reset = (blank: boolean) => {
    replaceProject(blank ? createBlankProject() : createPresetProject())
    setError('')
    setMessage(
      blank
        ? '빈 글꼴로 시작합니다. 기본 자모 24자를 그리면 11,172자가 만들어집니다. 되돌리기로 돌아갈 수 있습니다.'
        : '기본 글꼴로 되돌렸습니다. 되돌리기로 이전 작업에 돌아갈 수 있습니다.',
    )
  }

  return (
    <div class={styles.wrap}>
      <div class={styles.actions}>
        <Button size="small" variant="secondary" onClick={save}>
          <Icon name="download" size={16} />
          프로젝트 저장
        </Button>
        <span class={styles.fileButton}>
          {/* 파일 입력은 모양을 꾸미기 어려워 화면에서 숨기고, 연결된 <label>을 버튼처럼 꾸며 누르게 합니다 */}
          <input
            id={inputId}
            class="visually-hidden"
            type="file"
            accept=".json,application/json"
            onChange={(event) => {
              // 같은 파일을 다시 골라도 다시 열리도록 아래에서 입력값을 비웁니다. void는 약속(Promise)을 기다리지 않겠다는 표시
              void open(event.currentTarget.files?.[0])
              event.currentTarget.value = ''
            }}
          />
          <label for={inputId} class={styles.fileLabel}>
            <Icon name="upload" size={16} />
            프로젝트 열기
          </label>
        </span>
        <Show when={!props.compact}>
          <Button size="small" variant="ghost" onClick={() => reset(false)}>
            <Icon name="reset" size={16} />
            기본 글꼴로
          </Button>
          <Button size="small" variant="ghost" onClick={() => reset(true)}>
            <Icon name="plus" size={16} />빈 글꼴로 시작
          </Button>
        </Show>
      </div>
      {/* 성공 안내(status)와 오류(alert) 영역은 처음부터 두고 글자만 바꿉니다 */}
      <StatusMessage message={message()} tone="success" />
      <StatusMessage kind="alert" message={error()} tone="danger" />
    </div>
  )
}
