import { browserTestConfig } from './browser-test-config'

export default browserTestConfig({
  testMatch: 'sortable-list.browser.spec.ts',
  port: 4410,
  route: '/sortable-list',
})
