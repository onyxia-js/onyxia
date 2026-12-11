import { unsupportedBackend } from 'onyxia/global-shortcuts/backend-unsupported.js'

export const backend = unsupportedBackend(
  'mobile',
  'Android does not expose an API for app-registered OS-wide shortcuts.',
)
