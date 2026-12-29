import { find, svg } from 'property-information'
import { SaxesParser } from 'saxes'
import parseStyle from 'style-to-object'

interface SvgElement {
  tag: string
  attributes: Record<string, string>
  children: (SvgElement | string)[]
}

function parseSvg(source: string): SvgElement {
  const parser = new SaxesParser()
  const stack: SvgElement[] = []
  let root: SvgElement | undefined

  parser.on('opentag', ({ name, attributes }) => {
    const node = { tag: name, attributes, children: [] }
    const parent = stack.at(-1)

    if (parent) {
      parent.children.push(node)
    } else {
      root = node
    }

    stack.push(node)
  })

  parser.on('closetag', () => stack.pop())

  const addText = (value: string) => {
    stack.at(-1)?.children.push(value)
  }

  parser.on('text', addText)
  parser.on('cdata', addText)
  parser.write(source).close()

  if (root?.tag !== 'svg') {
    throw new Error('Expected an <svg> root element.')
  }

  return root
}

function scopedValue(value: string, ids: Set<string>, attribute: string): string {
  if (attribute === 'id' && ids.has(value)) {
    return `prefix + ${JSON.stringify(value)}`
  }

  // SVG definitions must have a different ID in each rendered instance.
  const parts: string[] = []
  const references = /url\(\s*(['"]?)#([^\s)'"]+)\1\s*\)/g
  let start = 0

  for (const match of value.matchAll(references)) {
    if (!ids.has(match[2])) {
      continue
    }

    const offset = match.index + match[0].indexOf('#') + 1

    parts.push(JSON.stringify(value.slice(start, offset)), 'prefix')
    start = offset
  }

  if (
    (attribute === 'href' || attribute === 'xlinkHref') &&
    value.startsWith('#') &&
    ids.has(value.slice(1))
  ) {
    return `"#" + prefix + ${JSON.stringify(value.slice(1))}`
  }

  if (attribute === 'aria-labelledby' || attribute === 'aria-describedby') {
    return value
      .split(/\s+/)
      .map((id) => (ids.has(id) ? `prefix + ${JSON.stringify(id)}` : JSON.stringify(id)))
      .join(' + " " + ')
  }

  return [...parts, JSON.stringify(value.slice(start))].join(' + ')
}

function styleProperty(name: string): string {
  if (name.startsWith('--')) {
    return name
  }

  return name
    .replace(/^-ms-/, 'ms-')
    .replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())
}

export function compileSvg(source: string): string {
  const root = parseSvg(source)
  const ids = new Set<string>()

  function collectIds(node: SvgElement) {
    if (node.attributes.id) {
      ids.add(node.attributes.id)
    }

    for (const child of node.children) {
      if (typeof child !== 'string') {
        collectIds(child)
      }
    }
  }

  collectIds(root)

  let artwork = ''

  function render(node: SvgElement): string {
    const props = Object.entries(node.attributes).map(([name, value]) => {
      const property = name.startsWith('aria-') ? name : find(svg, name).property

      if (name === 'style') {
        const declarations = Object.entries(parseStyle(value) ?? {}).map(
          ([key, val]) => `${JSON.stringify(styleProperty(key))}: ${scopedValue(val, ids, '')}`,
        )

        return `style: { ${declarations.join(', ')} }`
      }

      return `${JSON.stringify(property)}: ${scopedValue(value, ids, property)}`
    })

    if (node === root) {
      props.push('...props')
    }

    const children = node.children.map((child) =>
      typeof child === 'string' ? JSON.stringify(child) : render(child),
    )

    if (children.length) {
      const value = children.length === 1 ? children[0] : `[${children.join(', ')}]`

      // Only the outer SVG receives props. Definitions scoped with useId
      // must still be created separately for each mounted icon.
      if (node === root && !ids.size) {
        artwork = `const artwork = ${value};`
        props.push('children: artwork')
      } else {
        props.push(`children: ${value}`)
      }
    }

    const factory = children.length > 1 ? 'jsxs' : 'jsx'

    // Bun must be able to drop every nested factory call for unused re-exports.
    const pure = node !== root && !ids.size ? '/* @__PURE__ */ ' : ''

    return `${pure}${factory}(${JSON.stringify(node.tag)}, { ${props.join(', ')} })`
  }

  const component = render(root)

  return [
    'import { jsx, jsxs } from "one/jsx-runtime";',
    ids.size ? 'import { useId } from "react";' : '',
    artwork,
    'export default function Icon(props) {',
    // Use selector-friendly characters while preserving the uniqueness of React's ID.
    ids.size
      ? 'const prefix = "icon-" + Array.from(useId(), char => char.codePointAt(0).toString(16)).join("-") + "-";'
      : '',
    `return ${component};`,
    '}',
  ].join('\n')
}
