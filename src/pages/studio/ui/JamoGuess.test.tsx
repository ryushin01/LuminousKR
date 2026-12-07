import { render, screen, waitFor } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPresetProject, replaceProject } from '@/entities/font'
import { createEditor } from '../model/editor.ts'
import { EditorContext } from '../model/editor-context.ts'
import type { JamoCandidate } from '../worker/jamo-guess-protocol.ts'
import { JamoGuess, jamoVerdict } from './JamoGuess.tsx'

/** 그 자모를 고른 편집기 안에서 AI 자모 확인을 그립니다. */
const withEditor = (jamo: 'L0' | 'L2', guess: Parameters<typeof JamoGuess>[0]['guess']) => (
  <EditorContext.Provider value={createEditor(jamo)}>
    <JamoGuess guess={guess} />
  </EditorContext.Provider>
)

const answer = (...chars: string[]): JamoCandidate[] =>
  chars.map((char, i) => ({ char, probability: [0.9, 0.06, 0.02][i] ?? 0 }))

describe('AI 자모 확인', () => {
  beforeEach(() => replaceProject(createPresetProject()))

  it('누르기 전에는 모델에 묻지 않고, 누르면 가까운 자모와 판정을 보여 줍니다', async () => {
    const user = userEvent.setup()
    const guess = vi.fn(async () => answer('ㄱ', 'ㅋ', 'ㄴ'))
    render(() => withEditor('L0', guess))
    expect(guess).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: '지금 그림 확인' }))
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('고른 자모 ㄱ의 모양으로 보입니다.'),
    )
    const items = screen.getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('ㄱ90%')
    expect(guess).toHaveBeenCalledTimes(1)
  })

  it('다른 자모에 더 가까우면 획을 확인하라고 알립니다', async () => {
    const user = userEvent.setup()
    render(() => withEditor('L2', () => Promise.resolve(answer('ㄷ', 'ㄴ'))))
    await user.click(screen.getByRole('button', { name: '지금 그림 확인' }))
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        '고른 자모(ㄴ)보다 ㄷ 모양에 더 가깝습니다. 획을 확인해 보세요.',
      ),
    )
  })

  it('모델을 불러오지 못하면 오류를 알립니다', async () => {
    const user = userEvent.setup()
    render(() => withEditor('L0', () => Promise.reject(new Error('없음'))))
    await user.click(screen.getByRole('button', { name: '지금 그림 확인' }))
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('자모 인식 모델을 불러오지 못했습니다'),
    )
  })

  it('겹자모는 가장 가까운 기본 자모만 알려 줍니다', () => {
    expect(jamoVerdict('ㄲ', { char: 'ㄱ', probability: 0.8 })).toBe(
      '가장 가까운 기본 자모는 ㄱ입니다. 겹자모·겹받침은 맞는지 따지지 않습니다.',
    )
    expect(jamoVerdict('ㄱ', undefined)).toBe('')
  })
})
