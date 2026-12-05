import { axeViolations, blockExternal, expect, openPage, test } from './fixtures.ts'

/**
 * AI 자모 확인: 작업실을 열기만 해서는 TensorFlow.js 워커를 받지 않고, "지금 그림 확인"을 누르면
 * 사이트 안의 워커·모델로 기본 뼈대 ㄱ을 ㄱ으로 맞힙니다. 인터넷 없이도 됩니다.
 */
test('지금 그림 확인을 누르면 저장소 안 모델로 그린 자모를 맞힙니다', async ({
  page,
  context,
  consoleErrors,
}) => {
  const blocked = await blockExternal(context)
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  await openPage(page, '/studio')
  const panel = page.getByRole('region', { name: 'AI 자모 확인' })
  await expect(panel).toBeVisible()
  expect(requests.some((url) => url.includes('jamo-guess.worker'))).toBe(false)

  await panel.getByRole('button', { name: '지금 그림 확인' }).click()
  await expect(panel.getByRole('status')).toHaveText('고른 자모 ㄱ의 모양으로 보입니다.', {
    timeout: 30_000,
  })
  await expect(panel.getByRole('list', { name: '가까운 자모' }).getByRole('listitem')).toHaveCount(
    3,
  )
  expect(requests.some((url) => url.includes('jamo-guess.worker'))).toBe(true)
  expect(requests.some((url) => url.includes('jamo-weights'))).toBe(true)
  expect(blocked).toEqual([])
  expect(await axeViolations(page)).toEqual([])
  expect(consoleErrors).toEqual([])
})
