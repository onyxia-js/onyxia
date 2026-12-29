import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { iconsPlugin } from 'onyxia/icons'

const root = fileURLToPath(new URL('../', import.meta.url))

async function buildIconImports(
  imports: string[],
  localSvg?: string,
  entrySource = "export * from './icons'",
) {
  const fixture = await mkdtemp(join(tmpdir(), 'onyxia-icons-'))

  try {
    const entry = join(fixture, 'index.ts')
    const source = imports.map(
      (specifier, i) => `export { default as Icon${i} } from "${specifier}";`,
    )

    await writeFile(join(fixture, 'icons.ts'), source.join('\n'))
    await writeFile(entry, entrySource)
    if (localSvg) {
      await writeFile(join(fixture, 'logo.svg'), localSvg)
    }

    return await Bun.build({
      entrypoints: [entry],
      external: ['one/jsx-runtime', 'react'],
      plugins: [iconsPlugin({ root, localDir: fixture })],
      throw: false,
    })
  } finally {
    await rm(fixture, { recursive: true, force: true })
  }
}

test('bundles only imported Iconify icons', async () => {
  const result = await buildIconImports(['icons:heroicons/check'])

  expect(result.success).toBe(true)

  const output = await result.outputs[0].text()
  const { icons: collection } = await import('@iconify-json/heroicons')
  const usedPath = collection.icons.check.body.match(/ d="([^"]+)"/)?.[1]
  const otherPath = collection.icons['academic-cap'].body.match(/ d="([^"]+)"/)?.[1]

  expect(usedPath).toBeDefined()
  expect(otherPath).toBeDefined()
  expect(output).toContain(usedPath as string)
  expect(output).not.toContain(otherPath as string)
  expect(output).not.toContain('@iconify-json')
})

test('drops unused nested artwork re-exported by an icon library', async () => {
  const result = await buildIconImports(
    ['icons:heroicons/check', 'icons:app/logo'],
    '<svg><g><path d="M123 456h7"/><circle r="987"/></g></svg>',
    "export { Icon0 } from './icons'",
  )

  expect(result.success).toBe(true)

  const output = await result.outputs[0].text()

  expect(output).not.toContain('M123 456h7')
  expect(output).not.toContain('987')
})

async function loadIcons(result: Awaited<ReturnType<typeof buildIconImports>>) {
  expect(result.success).toBe(true)

  const code = await result.outputs[0].arrayBuffer()

  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)
}

test('reuses static artwork while keeping each inline SVG and its props independent', async () => {
  const { Icon0, Icon1 } = await loadIcons(
    await buildIconImports(
      ['icons:heroicons/check-solid', 'icons:app/logo'],
      '<svg viewBox="0 0 2 2"><g><path d="M0 0h2"/></g><circle r="1"/></svg>',
    ),
  )

  for (const Icon of [Icon0, Icon1]) {
    const first = Icon({ width: 18, 'aria-label': 'First' })
    const second = Icon({ width: 24, 'aria-hidden': true })

    expect(first.type).toBe('svg')
    expect(first).not.toBe(second)
    expect(first.props.children).toBe(second.props.children)
    expect(first.props.width).toBe(18)
    expect(second.props.width).toBe(24)
    expect(first.props['aria-label']).toBe('First')
    expect(second.props['aria-hidden']).toBe(true)
    expect(second.props['aria-label']).toBeUndefined()
  }

  expect(Icon0({}).props.children.type).toBe('path')
  expect(Icon1({}).props.children.map((child: { type: string }) => child.type)).toEqual([
    'g',
    'circle',
  ])
})

test('generates a component for a local SVG and scopes its definitions', async () => {
  const result = await buildIconImports(
    ['icons:app/logo'],
    '<svg viewBox="0 0 2 2"><defs><linearGradient id="paint"/></defs><path stroke-width="2" style="fill:url(#paint)" d="M0 0h2"/></svg>',
  )

  expect(result.success).toBe(true)

  const output = await result.outputs[0].text()

  expect(output).toContain('strokeWidth')
  expect(output).toContain('useId')
  expect(output).toContain('url(#')
  expect(output).toContain('M0 0h2')

  const { Icon0 } = await loadIcons(result)
  const markup = renderToStaticMarkup(
    createElement(Fragment, null, createElement(Icon0), createElement(Icon0)),
  )

  const ids = [...markup.matchAll(/id="([^"]+)"/g)].map((match) => match[1])

  expect(ids).toHaveLength(2)
  expect(ids[0]).not.toBe(ids[1])
  for (const id of ids) {
    expect(markup).toContain(`url(#${id})`)
  }
})

test.each(['icons:heroicons/missing-icon', 'icons:app/missing-icon'])(
  'fails the build with the missing import %s',
  async (specifier) => {
    const result = await buildIconImports([specifier])

    expect(result.success).toBe(false)
    expect(result.logs[0]?.message).toContain(specifier)
  },
)
