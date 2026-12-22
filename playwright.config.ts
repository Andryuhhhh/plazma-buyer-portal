import { defineConfig } from '@playwright/test'

const localURL = 'http://127.0.0.1:4186/p04/'
const remoteURL = process.env.E2E_BASE_URL

if (remoteURL !== undefined) {
  const url = new URL(remoteURL)
  if (url.protocol !== 'https:' || !remoteURL.endsWith('/') || url.search || url.hash || url.username || url.password) {
    throw new Error('E2E_BASE_URL должен быть HTTPS-адресом с завершающим слешем')
  }
}

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL: remoteURL ?? localURL,
    browserName: 'chromium',
    channel: process.env.PLAYWRIGHT_CHROME === '1' ? 'chrome' : undefined,
  },
  projects: [
    {
      name: 'desktop',
      testMatch: 'order.spec.ts',
      use: { viewport: { width: 1366, height: 768 } },
    },
    {
      name: 'mobile',
      testMatch: 'order.spec.ts',
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
    {
      name: 'narrow',
      testMatch: 'narrow.spec.ts',
      use: { viewport: { width: 320, height: 800 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: remoteURL === undefined ? {
    command: 'vite preview --host 127.0.0.1 --port 4186 --strictPort --base /p04/',
    url: localURL,
    reuseExistingServer: false,
    timeout: 30_000,
  } : undefined,
})
