import assert from 'node:assert/strict'
import { iconsPlugin } from '@onyxia-js/octane/icons'
import { createElement, renderToString } from 'octane/server'

await Bun.write(
  'mark.svg',
  '<svg viewBox="0 0 8 8"><path id="mark" d="M0 0H8"/><use href="#mark"/></svg>',
)

await Bun.write('icon-entry.ts', "export {default as Icon} from 'icons:app/mark'")

const result = await Bun.build({
  entrypoints: ['./icon-entry.ts'],
  target: 'bun',
  outdir: './generated',
  external: ['octane', 'octane/server'],
  plugins: [iconsPlugin({ localDir: '.' })],
})

assert(result.success, result.logs.join('\n'))

const { Icon } = await import(result.outputs[0].path)
const { html } = renderToString(
  createElement('div', null, createElement(Icon, {}), createElement(Icon, {})),
)

const ids = [...html.matchAll(/id="([^"]+)"/g)].map((match) => match[1])

assert.equal(ids.length, 2)
assert.notEqual(ids[0], ids[1])
for (const id of ids) {
  assert(html.includes('href="#' + id + '"'))
}
