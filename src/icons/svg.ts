import { spriteRuntime, validateSprite } from 'onyxia/icons/sprite.js'
import { find, hastToReact, svg } from 'property-information'
import { SaxesParser } from 'saxes'
import parseStyle from 'style-to-object'

export interface SvgElement {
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

function scopedValue(
  value: string,
  ids: Set<string>,
  attribute: string,
  shared?: Set<string>,
): string {
  // Root paint can point into the symbol while its label stays on the instance.
  const prefixFor = (id: string) => (shared?.has(id) ? 'symbolPrefix' : 'prefix')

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

    parts.push(JSON.stringify(value.slice(start, offset)), prefixFor(match[2]))
    start = offset
  }

  if (
    (attribute === 'href' || attribute === 'xlinkHref') &&
    value.startsWith('#') &&
    ids.has(value.slice(1))
  ) {
    return `"#" + ${prefixFor(value.slice(1))} + ${JSON.stringify(value.slice(1))}`
  }

  if (attribute === 'aria-labelledby' || attribute === 'aria-describedby') {
    return value
      .split(/\s+/)
      .map((id) => (ids.has(id) ? `${prefixFor(id)} + ${JSON.stringify(id)}` : JSON.stringify(id)))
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

export function compileSvg(source: string, sprite?: string): string {
  const root = parseSvg(source)
  const ids = new Set<string>()

  function collectIds(node: SvgElement) {
    if (node.attributes.id) {
      if (sprite && ids.has(node.attributes.id)) {
        throw new Error('Duplicate sprite ID.')
      }

      ids.add(node.attributes.id)
    }

    for (const child of node.children) {
      if (typeof child !== 'string') {
        collectIds(child)
      }
    }
  }

  collectIds(root)

  const artwork = (child: SvgElement | string) =>
    typeof child === 'string' || !['title', 'desc'].includes(child.tag)

  const shared = new Set(ids)

  shared.delete(root.attributes.id)
  for (const child of root.children) {
    if (typeof child !== 'string' && !artwork(child)) {
      shared.delete(child.attributes.id)
    }
  }

  function propertyName(name: string) {
    const key = name.startsWith('aria-') ? name : find(svg, name).property

    return sprite && Object.hasOwn(hastToReact, key) ? hastToReact[key] : key
  }

  function symbolChild(node: SvgElement | string): string {
    if (typeof node === 'string') {
      return JSON.stringify(node)
    }

    const attrs = Object.entries(node.attributes).map(
      ([name, value]) =>
        `${JSON.stringify(name)}: ${scopedValue(value, shared, propertyName(name))}`,
    )

    return `element(${JSON.stringify(node.tag)}, {${attrs.join(', ')}}, ${node.children.map(symbolChild).join(', ')})`
  }

  if (sprite) {
    validateSprite(root, shared)
  }

  function render(node: SvgElement, mounted = false): string {
    const props = Object.entries(node.attributes).map(([name, value]) => {
      const property = propertyName(name)

      if (name === 'style') {
        const declarations = Object.entries(parseStyle(value) ?? {}).map(
          ([key, val]) =>
            `${JSON.stringify(styleProperty(key))}: ${scopedValue(val, ids, '', mounted ? shared : undefined)}`,
        )

        return `style: { ${declarations.join(', ')} }`
      }

      return `${JSON.stringify(property)}: ${scopedValue(value, ids, property, mounted ? shared : undefined)}`
    })

    if (node === root) {
      props.push('...props')
    }

    const children = node.children
      .filter((child) => !mounted || !artwork(child))
      .map((child) => (typeof child === 'string' ? JSON.stringify(child) : render(child)))

    if (mounted) {
      children.push('jsx("use", { href: "#" + symbol })')
    }

    if (children.length === 1) {
      props.push(`children: ${children[0]}`)
    }

    if (children.length > 1) {
      props.push(`children: [${children.join(', ')}]`)
    }

    const factory = children.length > 1 ? 'jsxs' : 'jsx'

    return `${factory}(${JSON.stringify(node.tag)}, { ${props.join(', ')} })`
  }

  return [
    'import { jsx, jsxs } from "one/jsx-runtime";',
    ids.size ? 'import { useId } from "react";' : '',
    sprite
      ? spriteRuntime(sprite, source, shared, root.children.filter(artwork).map(symbolChild))
      : '',
    'export default function Icon(props) {',
    sprite ? 'const symbol = useSymbol();' : '',
    // Use selector-friendly characters while preserving the uniqueness of React's ID.
    ids.size
      ? 'const prefix = "icon-" + Array.from(useId(), char => char.codePointAt(0).toString(16)).join("-") + "-";'
      : '',
    sprite
      ? `if (symbol) { const symbolPrefix = symbol + "-"; return ${render(root, true)}; }`
      : '',
    `return ${render(root)};`,
    '}',
  ].join('\n')
}
