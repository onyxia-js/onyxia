import { unsupportedBackend } from 'onyxia/global-shortcuts/backend-unsupported.js'

// One's Linux host has no package hook for GObject Introspection or D-Bus.
// The XDG portal cannot be reached from app JavaScript without that host seam.
export const backend = unsupportedBackend(
  'linux',
  'One does not expose the Linux GTK/D-Bus extension needed for XDG global shortcuts.',
)
