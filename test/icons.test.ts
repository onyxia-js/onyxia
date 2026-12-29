import { expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement, Fragment, type ComponentType } from 'react'
import { renderToString } from 'react-dom/server'
import { act, create } from 'react-test-renderer'
import { iconsPlugin } from 'onyxia/icons'

const root = fileURLToPath(new URL('../', import.meta.url))

async function buildIconImports(imports: string[], localSvg?: string) {
  const fixture = await mkdtemp(join(tmpdir(), 'onyxia-icons-'))

  try {
    const entry = join(fixture, 'index.ts')
    const source = imports.map(
      (specifier, i) => `export { default as Icon${i} } from "${specifier}";`,
    )

    await writeFile(entry, source.join('\n'))
    if (localSvg) {
      await writeFile(join(fixture, 'logo.svg'), localSvg)
    }

    return await Bun.build({
      entrypoints: [entry],
      format: 'cjs',
      external: ['one', 'one/jsx-runtime', 'react'],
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
})

test.each(['icons:heroicons/missing-icon', 'icons:app/missing-icon'])(
  'fails the build with the missing import %s',
  async (specifier) => {
    const result = await buildIconImports([specifier])

    expect(result.success).toBe(false)
    expect(result.logs[0]?.message).toContain(specifier)
  },
)

const logo = `<svg viewBox="0 0 4 4" fill="url(#ink)" aria-labelledby="name">
<title id="name">Logo</title>
<defs><linearGradient id="ink"/><path id="line" d="M0 0h2"/></defs>
<use xlink:href="#line" style="stroke:url(#ink)"/>
</svg>`

test('sprite imports hydrate from regular SVGs and share only the artwork on web', async () => {
  const result = await buildIconImports(
    ['icons:heroicons/check?sprite', 'icons:app/logo?sprite', 'icons:heroicons/check'],
    logo,
  )

  expect(result.success).toBe(true)

  const code = await result.outputs[0].text()
  const host = { platform: 'macos' }
  const nodes: Record<string, string>[] = []
  const document = {
    body: { appendChild() {} },
    getElementById: (id: string) => nodes.find((node) => node.id === id),
    createElementNS(_: string, tag: string) {
      const attrs: Record<string, string> = { tag }

      nodes.push(attrs)
      return {
        get id() {
          return attrs.id
        },
        isConnected: true,
        setAttribute(key: string, value: string) {
          attrs[key] = value
        },
        append() {},
      }
    },
  }

  // Execute the actual plugin output with React, isolating the host and DOM per test.
  const module = { exports: {} as Record<string, ComponentType<Record<string, unknown>>> }

  new Function('module', 'require', 'document', code)(
    module,
    (name: string) =>
      name === 'one'
        ? { One: host }
        : require(name === 'one/jsx-runtime' ? 'react/jsx-runtime' : name),
    document,
  )

  const { Icon0, Icon1, Icon2 } = module.exports
  const sprites = createElement(
    Fragment,
    null,
    createElement(Icon0, { width: 32, 'aria-label': 'OK' }),
    createElement(Icon0, { 'aria-hidden': true }),
    createElement(Icon1),
    createElement(Icon1),
  )

  const tree = createElement(Fragment, null, sprites, createElement(Icon2))

  const native = renderToString(sprites)

  host.platform = 'web'
  expect(renderToString(sprites)).toBe(native)
  expect(native).toContain('stroke-linecap="round"')
  expect(native).toMatch(/xlink:href="#icon-[^"]+-line"/)
  expect(native).not.toContain('onyxia-icon-')
  expect(nodes).toHaveLength(0)

  const base = code.match(/onyxia-icon-[a-f0-9]+/)![0]

  nodes.push({ tag: 'div', id: base })

  const realm = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = realm.IS_REACT_ACT_ENVIRONMENT

  realm.IS_REACT_ACT_ENVIRONMENT = true

  let view!: ReturnType<typeof create>

  try {
    host.platform = 'macos'
    await act(() => {
      view = create(tree)
    })

    expect(nodes).toHaveLength(1)
    expect(view.root.findAllByType('path')).toHaveLength(5)
    await act(() => view.unmount())
    host.platform = 'web'
    await act(() => {
      view = create(tree)
    })

    const icons = view.root.findAllByType('svg')

    expect(icons[0].props).toMatchObject({ width: 32, 'aria-label': 'OK' })
    expect(icons[1].props['aria-hidden']).toBe(true)
    expect(icons[4].findAllByType('path')).toHaveLength(1)

    const hrefs = view.root.findAllByType('use').map((node) => node.props.href)

    expect(hrefs).toHaveLength(4)
    expect(hrefs[0]).toBe(hrefs[1])
    expect(hrefs[2]).toBe(hrefs[3])
    expect(hrefs[0]).not.toBe(hrefs[2])
    expect(hrefs).not.toContain('#' + base)
    expect(nodes.filter((node) => node.tag === 'symbol')).toHaveLength(2)

    const id = hrefs[2].slice(1)

    expect(document.getElementById(id + '-ink')?.tag).toBe('linearGradient')
    expect(nodes.find((node) => node.tag === 'use')).toMatchObject({
      href: '#' + id + '-line',
      style: 'stroke:url(#' + id + '-ink)',
    })

    expect(icons[2].props.fill).toBe('url(#' + id + '-ink)')
    expect(icons[2].props['aria-labelledby']).toBe(icons[2].findByType('title').props.id)
    expect(icons[2].props['aria-labelledby']).not.toBe(icons[3].props['aria-labelledby'])
  } finally {
    await act(() => view?.unmount())
    realm.IS_REACT_ACT_ENVIRONMENT = previous
  }
})

test.each([
  '<script/>',
  '<foreignObject/>',
  '<path onload="alert(1)"/>',
  '<use href="&#106;avascript:alert(1)"/>',
  '<use xlink:href="https://example.org/icon.svg"/>',
  '<path style="fill:url(https://example.org)"/>',
  '<path id="a"/><path id="a"/>',
  '<use href="#missing"/>',
])('rejects unsafe or ambiguous sprite artwork %s', async (body) => {
  const result = await buildIconImports(['icons:app/logo?sprite'], '<svg>' + body + '</svg>')

  expect(result.success).toBe(false)
  expect(result.logs[0]?.message).toContain('icons:app/logo?sprite')
})

test.each(['?sprite=true', '?other', '?sprite&other', '?sprite?sprite'])(
  'rejects invalid icon query %s',
  async (query) => {
    const result = await buildIconImports(['icons:heroicons/check' + query])

    expect(result.success).toBe(false)
    expect(result.logs[0]?.message).toContain('Invalid icon import')
  },
)
