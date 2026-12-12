import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './browser-tests',
  testMatch: 'lightbox.spec.mjs',
  use: { baseURL: 'http://127.0.0.1:44012', browserName: 'chromium', screenshot: 'off', video: 'off', trace: 'off' },
  webServer: { command: 'bun scripts/lightbox-browser.ts', url: 'http://127.0.0.1:44012/lightbox' },
})
