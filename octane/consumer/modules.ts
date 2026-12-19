import assert from 'node:assert/strict'
import pkg from './node_modules/@onyxia-js/octane/package.json'

const mode = process.argv[2]

for (const [key, entry] of Object.entries(pkg.exports)) {
  if (typeof entry === 'string') {
    continue
  }

  const id = pkg.name + key.slice(1)
  const file =
    mode === 'browser' && 'browser' in entry
      ? entry.browser
      : mode === 'octane-ssr' && 'octane-ssr' in entry
        ? entry['octane-ssr']
        : entry.default

  assert(import.meta.resolve(id).endsWith(file.slice(1)), id + ' under ' + mode)
  if (mode !== 'browser') {
    assert(Object.keys(await import(id)).length, id)
  }
}
