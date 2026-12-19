import type { Commit } from '@one/runtime/web/commit'

// One emits one registration per stylesheet. All routes are statically
// imported before launch, so the first surface transaction owns the sheets.
const sheets = new Map<string, Uint8Array>()

export function registerNativeStylesheet(id: string, source: string, format: string) {
  if (format !== 'pcss') {
    throw Error('Expected a compiled One stylesheet: ' + id)
  }

  const raw = atob(source)
  const bytes = new Uint8Array(raw.length)

  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i)
  }

  sheets.set(id, bytes)
}

export function installStylesheets(txn: Pick<Commit, 'setCssSheet'>) {
  let index = 0

  for (const bytes of sheets.values()) {
    txn.setCssSheet(1, index + 1, index, bytes)
    index++
  }
}
