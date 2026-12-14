import { expect, openPage, test } from './fixtures.ts'

test('입력한 글을 그 글자만 담은 글꼴 파일로 그립니다', async ({ page, consoleErrors }) => {
  await openPage(page, '/preview')
  await expect(page.getByRole('status').filter({ hasText: '글꼴 파일(' })).toBeVisible({
    timeout: 15_000,
  })
  // 한글 5자와 영문·숫자·문장부호 3자(빈칸은 원래 들어 있음)
  await page.getByRole('textbox', { name: '미리 볼 글' }).fill('빛나는 한글 A1!')
  await expect(page.getByRole('status').filter({ hasText: '글자 8자' })).toBeVisible({
    timeout: 15_000,
  })
  expect(consoleErrors).toEqual([])
})

test('초성을 바꿔 588자 표를 봅니다', async ({ page }) => {
  await openPage(page, '/preview')
  await page.getByRole('combobox', { name: '초성' }).selectOption({ label: 'ㅎ (히읗)' })
  const table = page.getByRole('table', { name: /초성 ㅎ 음절 588자/ })
  await expect(table.locator('tbody td')).toHaveCount(588)
  await expect(table.getByText('힣')).toBeAttached()
})

test('글 견본을 만든 글꼴로 그린 PNG 그림으로 저장합니다', async ({ page, consoleErrors }) => {
  await openPage(page, '/preview')
  const save = page.getByRole('button', { name: '그림으로 저장(PNG)' })
  // 글꼴이 준비되어야 누를 수 있습니다
  await expect(save).toBeEnabled({ timeout: 15_000 })
  const [download] = await Promise.all([page.waitForEvent('download'), save.click()])
  expect(download.suggestedFilename()).toBe('luminous-preview.png')
  const stream = await download.createReadStream()
  const chunks: Buffer[] = []
  for await (const chunk of stream) chunks.push(Buffer.from(chunk))
  // PNG 서명(\x89PNG)으로 시작하는 진짜 그림 파일인지 봅니다
  expect(Buffer.concat(chunks).subarray(0, 4).toString('latin1')).toBe('\x89PNG')
  await expect(
    page.getByRole('status').filter({ hasText: '그림(luminous-preview.png)으로 저장' }),
  ).toBeVisible()
  expect(consoleErrors).toEqual([])
})
