import { createContext, useContext } from 'solid-js'
import type { Editor } from './editor.ts'

/** 작업실 한 화면이 쓰는 편집기. StudioPage가 한 번 만들어 아래 조각들에 나눠 줍니다. */
export const EditorContext = createContext<Editor>()

/** 감싼 StudioPage(또는 스토리·시험)의 편집기를 꺼냅니다. */
export function useEditor(): Editor {
  const editor = useContext(EditorContext)
  if (!editor) throw new Error('useEditor는 EditorContext.Provider 안에서만 쓸 수 있습니다.')
  return editor
}
