import { expect, test } from './fixtures'

test('на 320 px реквизиты и скачивание доступны без горизонтальной прокрутки', async ({ page }) => {
  await page.goto('./')
  await page.getByText('Реквизиты', { exact: true }).click()
  await expect(page.locator('details[open]').getByText('0000000000', { exact: true })).toBeVisible()
  await expect(page.locator('details[open]').getByText('000000000', { exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }))).toEqual({ viewport: 320, content: 320 })

  const link = page.getByRole('link', { name: 'Скачать счёт (PDF)' })
  await link.scrollIntoViewIfNeeded()
  await expect(link).toBeInViewport()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    link.click(),
  ])
  expect(download.suggestedFilename()).toBe('invoice-demo.pdf')
  expect(await download.failure()).toBeNull()
})
