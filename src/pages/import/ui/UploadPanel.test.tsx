import { fireEvent, render, screen } from '@solidjs/testing-library'
import { describe, expect, it } from 'vitest'
import { createImporter } from '../model/importer.ts'
import styles from './ImportPage.module.css'
import { UploadPanel } from './UploadPanel.tsx'

/** jsdom에는 DragEvent가 없어 relatedTarget을 담을 수 있는 MouseEvent로 dragleave를 보냅니다. */
const dragLeave = (target: Element, relatedTarget: Element) =>
  target.dispatchEvent(new MouseEvent('dragleave', { bubbles: true, relatedTarget }))

/** 끌어다 놓는 영역 (파일 고르기 버튼을 감싼 곳) */
function dropZone(): HTMLElement {
  const zone = screen.getByText(/여기에 파일을 끌어다 놓으세요/).parentElement
  if (!zone) throw new Error('끌어다 놓는 영역이 없습니다.')
  return zone
}

describe('사진·스캔 올리기', () => {
  it('끄는 동안 영역 안의 버튼 위를 지나도 강조가 꺼지지 않고, 영역 밖으로 나가야 꺼집니다', () => {
    render(() => <UploadPanel importer={createImporter()} />)
    const zone = dropZone()
    const label = screen.getByText('사진·스캔·PDF 고르기')

    fireEvent.dragOver(zone)
    expect(zone).toHaveClass(styles.dropActive!)

    // 영역 안의 자식(버튼 글자)으로 옮겨 가면 영역에서 dragleave가 오지만, 아직 영역 안입니다.
    dragLeave(zone, label)
    expect(zone).toHaveClass(styles.dropActive!)

    // 영역 밖(문서 본문)으로 나가면 강조를 끕니다.
    dragLeave(zone, document.body)
    expect(zone).not.toHaveClass(styles.dropActive!)
  })
})
