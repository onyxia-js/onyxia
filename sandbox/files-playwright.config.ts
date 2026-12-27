import { browserTestConfig } from './browser-test-config'

export default browserTestConfig({
  testMatch: 'files.browser.spec.mjs',
  port: 4412,
  route: '/files',
})
