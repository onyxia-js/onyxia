import { unsupportedBackend } from './backend-unsupported.js'

export const backend = unsupportedBackend(
  'unknown',
  'This One target does not expose a package extension for OS-wide shortcuts.',
)
