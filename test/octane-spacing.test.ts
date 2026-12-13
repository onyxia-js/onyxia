import { expect, test } from 'bun:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))

function formatSource(source: string) {
  const result = Bun.spawnSync({
    cmd: ['./node_modules/.onyxia-fmt/bin/onyxia-fmt', '--stdin-filepath', 'example.tsx'],
    cwd: root,
    stdin: Buffer.from(source),
    stdout: 'pipe',
    stderr: 'pipe',
  })

  expect(result.stderr.toString()).toBe('')
  expect(result.exitCode).toBe(0)
  return result.stdout.toString()
}

test('Octane spacing separates statement groups without moving comments or ASI guards', () => {
  const source = `#!/usr/bin/env bun
// header
'use client'
'use strict'
import { first } from 'first'
import { second } from 'second'
export const result = first(second) // trailing
// attached to the declaration
const café = '🎉'
render(café)
function render(value: string) {
  'use strict'
  const item = (
    <p>{value}</p>
  )
  // attached to the guard
  ;[item].forEach(show)
  show(item)
}
class Example {
  static {
    const item = café /* keep
      this exact */
    show(item)
  }
}
`

  const expected = source
    .replace("'use strict'\nimport", "'use strict'\n\nimport")
    .replace("'second'\nexport", "'second'\n\nexport")
    .replace('// trailing\n', '// trailing\n\n')
    .replace("'🎉'\nrender", "'🎉'\n\nrender")
    .replace('render(café)\nfunction', 'render(café)\n\nfunction')
    .replace("  'use strict'\n", "  'use strict'\n\n")
    .replace('  const item = (\n    <p>{value}</p>\n  )\n', '  const item = <p>{value}</p>\n\n')
    .replace('}\nclass', '}\n\nclass')
    .replace('this exact */\n', 'this exact */\n\n')

  expect(formatSource(source)).toBe(expected)
  expect(formatSource(expected)).toBe(expected)
})

test('Onyxia formatter normalizes CRLF and separates statements', () => {
  const source = 'const a = 1;show()\r\nconst b = 2\r\nshow()\r\n'
  const expected = 'const a = 1\n\nshow()\n\nconst b = 2\n\nshow()\n'

  expect(formatSource(source)).toBe(expected)
  expect(formatSource(expected)).toBe(expected)
})

test('Onyxia formatter spaces long declarations', () => {
  const literal = `'${'x'.repeat(60_000)}'`
  const source = `const value = ${literal}\nshow(value)\n`
  const expected = `const value =\n  ${literal}\n\nshow(value)\n`

  expect(formatSource(source)).toBe(expected)
  expect(formatSource(expected)).toBe(expected)
})

test('Onyxia formatter applies safe brace fixes before formatting', () => {
  expect(formatSource('if (ready) show()\n')).toBe('if (ready) {\n  show()\n}\n')
})
