import { browserTestConfig } from './browser-test-config'

export default browserTestConfig({
  testMatch: 'data-grid.browser.spec.ts',
  port: 4411,
  route: '/data-grid-edit',
  timeout: 180_000,
})
