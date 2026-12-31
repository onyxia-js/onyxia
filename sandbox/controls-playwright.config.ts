import { browserTestConfig } from './browser-test-config'

export default browserTestConfig({
  testMatch: 'controls.browser.spec.ts',
  port: 4411,
  route: '/slider-preview',
  timeout: 180_000,
})
