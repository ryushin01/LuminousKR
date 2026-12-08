import { createContext, useContext } from 'solid-js'
import type { Editor } from './editor.ts'

/** 작업실 한 화면이 쓰는 편집기. StudioPage가 한 번 만들어 아래 조각들에 나눠 줍니다. */
// Solid Context: 컴포넌트 트리 아래쪽 어디서든 속성 전달 없이 편집기를 꺼내 쓰게 합니다
export const EditorContext = createContext<Editor>()

/** 감싼 StudioPage(또는 스토리·시험)의 편집기를 꺼냅니다. */
// Provider 밖에서 쓰면 바로 알아채도록 오류를 던집니다
export function useEditor(): Editor {
  const editor = useContext(EditorContext)
  if (!editor) throw new Error('useEditor는 EditorContext.Provider 안에서만 쓸 수 있습니다.')
  return editor
}
