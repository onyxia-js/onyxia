import { unsupportedBackend } from './backend-unsupported.js'

export const backend = unsupportedBackend(
  'mobile',
  'iOS does not expose an API for app-registered OS-wide shortcuts.',
)
