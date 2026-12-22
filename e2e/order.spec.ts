import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { expect, test } from './fixtures'

test.beforeEach(async ({ page }) => {
  await page.goto('./')
})

test('исходная заявка, реквизиты и предложение по позиции №8', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Заявка №853933' })).toBeVisible()
  await expect(page.getByText('ООО Учебный покупатель', { exact: true }).filter({ visible: true })).toBeVisible()
  const table = page.getByRole('table', { name: 'Позиции заявки' })
  await expect(table.locator('tbody').getByRole('row')).toHaveCount(10)
  await expect(page.getByText('В счёте 9 из 10 позиций', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Счёт №DEMO-853933' })).toBeVisible()
  await expect(page.getByText('131 786 ₽', { exact: true })).toBeVisible()
  await expect(page.getByText('Не оплачен', { exact: true })).toBeVisible()

  await page.getByText('Реквизиты', { exact: true }).press('Enter')
  const details = page.locator('details[open]')
  await expect(details.getByText('0000000000', { exact: true })).toBeVisible()
  await expect(details.getByText('000000000', { exact: true })).toBeVisible()

  const row = table.getByRole('row').filter({ has: page.getByText('№8', { exact: true }) })
  const product = row.getByRole('rowheader')
  for (const text of ['В заявке', 'Труба DN160, 3 м', 'Предлагаем', 'Труба ПВХ для наружной канализации DN160 SN4, 3000 мм']) {
    await expect(product.getByText(text, { exact: true })).toBeVisible()
  }
  for (const text of ['10 шт.', '4 870 ₽', '48 700 ₽', '5–7 рабочих дней после оплаты']) {
    await expect(row.getByRole('cell', { name: text, exact: true })).toBeVisible()
  }
})

test('при смене этапа меняются предложения, цены и доступность счёта', async ({ page }) => {
  const switcher = page.getByRole('combobox', { name: 'Демо · этап заявки' })
  const filters = page.getByRole('group', { name: 'Фильтр позиций' })
  const rows = page.getByRole('table').locator('tbody').getByRole('row')
  const offers = rows.filter({ has: page.getByText('Предлагаем', { exact: true }) })
  const step = page.getByRole('list', { name: 'Ход обработки' }).locator('[aria-current="step"]')
  const billing = page.getByRole('region', { name: 'Сумма и счёт' })
  const download = page.getByRole('link', { name: 'Скачать счёт (PDF)' })
  const payment = page.getByText('Не оплачен', { exact: true })

  async function checkPartial() {
    await expect(offers).toHaveCount(9)
    await expect(filters.getByRole('button', { name: 'В подборе 1' })).toBeVisible()
    await expect(step).toHaveText(/Часть готова$/)
    await expect(billing.getByText('131 786 ₽', { exact: true })).toBeVisible()
    await expect(payment).toBeVisible()
    await expect(download).toBeVisible()
  }

  await checkPartial()
  await filters.getByRole('button', { name: 'В подборе 1' }).click()
  await expect(rows).toHaveCount(1)
  await switcher.press('Home')
  await expect(switcher).toHaveValue('received')
  await expect(switcher).toBeFocused()
  await expect(filters.getByRole('button', { name: 'Все 10' })).toHaveAttribute('aria-pressed', 'true')
  await expect(rows).toHaveCount(10)
  await expect(filters.getByRole('button', { name: 'Ожидают 10' })).toBeVisible()
  await expect(offers).toHaveCount(0)
  await expect(rows.getByText('Цены пока нет', { exact: true })).toHaveCount(10)
  await expect(rows.getByText(/₽|Арт\./)).toHaveCount(0)
  await expect(billing).not.toContainText('₽')
  await expect(step).toHaveText(/Заявка получена$/)
  await expect(download).toHaveCount(0)
  await expect(payment).toHaveCount(0)

  await switcher.press('ArrowDown')
  await expect(switcher).toHaveValue('sourcing')
  await expect(rows).toHaveCount(10)
  await expect(filters.getByRole('button', { name: 'В подборе 7' })).toBeVisible()
  await expect(offers.getByText(/^№\d+$/)).toHaveText(['№1', '№2', '№3'])
  const pendingRows = rows.filter({ has: page.getByText('Подбираем товар', { exact: true }) })
  await expect(pendingRows).toHaveCount(7)
  await expect(pendingRows.getByText(/₽|Арт\./)).toHaveCount(0)
  await expect(billing.getByText('50 184 ₽', { exact: true })).toBeVisible()
  await expect(step).toHaveText(/Подбор начат$/)
  await expect(download).toHaveCount(0)
  await expect(payment).toHaveCount(0)

  await switcher.press('End')
  await expect(switcher).toHaveValue('partial')
  await checkPartial()
})

test('клавиатурные переходы ставят фокус на выбранный фильтр', async ({ page }) => {
  const filters = page.getByRole('group', { name: 'Фильтр позиций' })
  const rows = page.getByRole('table').locator('tbody').getByRole('row')

  await page.getByRole('button', { name: 'Показать в списке' }).press('Enter')
  const pending = filters.getByRole('button', { name: 'В подборе 1' })
  await expect(pending).toBeFocused()
  await expect(pending).toBeInViewport()
  await expect(pending).toHaveCSS('outline-style', 'solid')
  await expect(pending).toHaveAttribute('aria-pressed', 'true')
  await expect(rows).toHaveCount(1)
  await expect(rows.getByText('№10', { exact: true })).toBeVisible()
  await expect(rows.getByText('Тройник DN160/110 45°', { exact: true })).toBeVisible()
  await expect(rows.getByRole('cell', { name: '4 шт.', exact: true })).toBeVisible()
  await expect(rows).not.toContainText('₽')
  await expect(rows.getByText('В счёт не входит', { exact: true })).toBeVisible()
  await expect(page.getByText('131 786 ₽', { exact: true })).toBeVisible()

  await page.getByRole('combobox', { name: 'Демо · этап заявки' }).press('Home')
  await filters.getByRole('button', { name: 'Подобраны 0' }).press('Enter')
  await expect(rows).toHaveCount(0)
  await expect(page.getByText('По этому фильтру пока нет позиций.')).toBeVisible()
  await page.getByRole('button', { name: 'Показать все', exact: true }).press('Enter')
  const all = filters.getByRole('button', { name: 'Все 10' })
  await expect(all).toBeFocused()
  await expect(all).toHaveCSS('outline-style', 'solid')
  await expect(all).toHaveAttribute('aria-pressed', 'true')
  await expect(rows).toHaveCount(10)
})

test('скачивает оригинальный PDF из подпапки приложения', async ({ page, baseURL }) => {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Скачать счёт (PDF)' }).click(),
  ])
  expect(download.url()).toBe(new URL('materials/invoice-demo.pdf', baseURL).href)
  expect(download.suggestedFilename()).toBe('invoice-demo.pdf')
  const bytes = await readFile(await download.path())
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(
    '2ef1a0789df8505bd1e3615409a79b0af3f1978f07ba7931021730a383d8c7fd',
  )
})
