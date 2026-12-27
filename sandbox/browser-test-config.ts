import { defineConfig } from '@playwright/test'

export function browserTestConfig(options: {
  testMatch: string
  port: number
  route: string
  timeout?: number
}) {
  const { testMatch, port, route, timeout = 60_000 } = options
  const baseURL = `http://127.0.0.1:${port}`

  return defineConfig({
    testDir: './tests',
    testMatch,
    use: { baseURL, screenshot: 'off', video: 'off', trace: 'off' },
    projects: [
      { name: 'chromium', use: { browserName: 'chromium' } },
      { name: 'firefox', use: { browserName: 'firefox' } },
      { name: 'webkit', use: { browserName: 'webkit' } },
    ],
    webServer: {
      command: `bun run --cwd .. build && bun run build && bun run serve --port ${port}`,
      url: `${baseURL}${route}`,
      timeout,
    },
  })
}
