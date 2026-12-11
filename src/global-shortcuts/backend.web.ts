import { unsupportedBackend } from 'onyxia/global-shortcuts/backend-unsupported.js'

export const backend = unsupportedBackend(
  'web',
  'Browsers do not expose an API for OS-wide background shortcuts.',
)
