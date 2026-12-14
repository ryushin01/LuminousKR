import { describe, expect, it } from 'vitest'
import { wrapLines } from './specimen-image.ts'

// 글자 하나를 폭 10으로 보는 가짜 측정기
const measure = (text: string) => [...text].length * 10

describe('wrapLines', () => {
  it('폭 안에 들면 한 줄로 둡니다', () => {
    expect(wrapLines('다람쥐 헌', 100, measure)).toEqual(['다람쥐 헌'])
  })

  it('낱말 사이에서 끊고 낱말은 쪼개지 않습니다', () => {
    expect(wrapLines('다람쥐 헌 쳇바퀴에 타고파', 70, measure)).toEqual([
      '다람쥐 헌',
      '쳇바퀴에',
      '타고파',
    ])
  })

  it('줄바꿈 글자와 빈 줄을 지킵니다', () => {
    expect(wrapLines('하늘에는\n\n가을로', 100, measure)).toEqual(['하늘에는', '', '가을로'])
  })

  it('한 낱말이 폭보다 길면 글자 사이에서 끊습니다', () => {
    expect(wrapLines('가나다라마바사', 30, measure)).toEqual(['가나다', '라마바', '사'])
    expect(wrapLines('가 나다라마바', 30, measure)).toEqual(['가', '나다라', '마바'])
  })

  it('짝 글자(이모지)를 쪼개지 않습니다', () => {
    expect(wrapLines('😀😀😀', 20, measure)).toEqual(['😀😀', '😀'])
  })
})
