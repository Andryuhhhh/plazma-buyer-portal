import { expect, test as base } from '@playwright/test'

export const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const errors: string[] = []
    if (!baseURL) throw new Error('Для браузерных тестов нужен baseURL')
    const origin = new URL(baseURL).origin

    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text())
    })
    page.on('response', response => {
      if (response.status() >= 400 && new URL(response.url()).origin === origin) {
        errors.push(`${response.status()} ${response.url()}`)
      }
    })
    page.on('requestfailed', request => {
      if (new URL(request.url()).origin === origin) {
        errors.push(`${request.failure()?.errorText} ${request.url()}`)
      }
    })

    await use(page)
    expect(errors, 'Ошибки страницы, консоли и загрузки ресурсов').toEqual([])
  },
})

export { expect }
