import type { Node as ProseMirrorNode, Schema } from '@tiptap/pm/model'
import { DOMParser, DOMSerializer } from '@tiptap/pm/model'
import { parseFragment } from 'parse5'

type ParsedHTMLNode = {
  nodeName: string
  tagName?: string
  value?: string
  attrs?: Array<{ name: string; value: string }>
  childNodes?: ParsedHTMLNode[]
}

type VirtualParent = VirtualElement | VirtualFragment

class VirtualNode {
  parentNode: VirtualParent | null = null

  constructor(
    readonly ownerDocument: VirtualDocument,
    readonly nodeType: number,
    readonly nodeName: string,
  ) {}

  get previousSibling(): VirtualNode | null {
    const siblings = this.parentNode?.childNodes ?? []

    return siblings[siblings.indexOf(this) - 1] ?? null
  }

  get nextSibling(): VirtualNode | null {
    const siblings = this.parentNode?.childNodes ?? []

    return siblings[siblings.indexOf(this) + 1] ?? null
  }

  contains(other: VirtualNode | null): boolean {
    if (!other) {
      return false
    }

    for (let parent = other.parentNode; parent; parent = parent.parentNode) {
      if ((parent as VirtualNode) === this) {
        return true
      }
    }

    return false
  }
}

class VirtualText extends VirtualNode {
  constructor(
    ownerDocument: VirtualDocument,
    public nodeValue: string,
  ) {
    super(ownerDocument, 3, '#text')
  }
}

class VirtualContainer extends VirtualNode {
  readonly childNodes: VirtualNode[] = []

  get firstChild() {
    return this.childNodes[0] ?? null
  }

  get textContent(): string {
    return this.childNodes
      .map((child) =>
        child instanceof VirtualText
          ? child.nodeValue
          : child instanceof VirtualElement
            ? child.textContent
            : '',
      )
      .join('')
  }

  appendChild<T extends VirtualNode>(child: T): T {
    if (child instanceof VirtualFragment) {
      for (const nested of [...child.childNodes]) {
        this.appendChild(nested)
      }

      return child
    }

    child.parentNode?.childNodes.splice(
      child.parentNode.childNodes.indexOf(child),
      1,
    )

    child.parentNode = this as VirtualParent
    this.childNodes.push(child)
    return child
  }
}

class VirtualFragment extends VirtualContainer {
  constructor(ownerDocument: VirtualDocument) {
    super(ownerDocument, 11, '#document-fragment')
  }
}

class VirtualElement extends VirtualContainer {
  readonly attributes = new Map<string, string>()

  constructor(
    ownerDocument: VirtualDocument,
    tagName: string,
    attributes: Array<{ name: string; value: string }> = [],
  ) {
    super(ownerDocument, 1, tagName.toUpperCase())
    for (const attribute of attributes) {
      this.attributes.set(attribute.name.toLowerCase(), attribute.value)
    }
  }

  get tagName() {
    return this.nodeName
  }

  get firstElementChild(): VirtualElement | null {
    return (
      this.childNodes.find(
        (child): child is VirtualElement => child instanceof VirtualElement,
      ) ?? null
    )
  }

  get classList() {
    const names = (this.getAttribute('class') ?? '')
      .split(/\s+/)
      .filter(Boolean)

    return {
      contains: (name: string) => names.includes(name),
      [Symbol.iterator]: () => names[Symbol.iterator](),
    }
  }

  get style() {
    const properties = new Map<string, string>()

    for (const declaration of (this.getAttribute('style') ?? '').split(';')) {
      const colon = declaration.indexOf(':')

      if (colon > 0) {
        const name = declaration.slice(0, colon).trim().toLowerCase()
        const value = declaration
          .slice(colon + 1)
          .trim()
          .replace(/\s*!important\s*$/i, '')

        properties.set(name, value)
        if (
          name === 'text-decoration-line' &&
          !properties.has('text-decoration')
        ) {
          properties.set('text-decoration', value)
        }
      }
    }

    return {
      get length() {
        return properties.size
      },
      getPropertyValue: (name: string) =>
        properties.get(name.toLowerCase()) ?? '',
    }
  }

  get textContent(): string {
    return super.textContent
  }

  getAttribute(name: string) {
    return this.attributes.get(name.toLowerCase()) ?? null
  }

  hasAttribute(name: string) {
    return this.attributes.has(name.toLowerCase())
  }

  setAttribute(name: string, value: string) {
    this.attributes.set(name.toLowerCase(), String(value))
  }

  removeAttribute(name: string) {
    this.attributes.delete(name.toLowerCase())
  }

  matches(selector: string): boolean {
    return selector.split(',').some((item) => {
      const source = item.trim()
      const tag = source.match(/^[\w*-]+/)?.[0]?.toLowerCase()

      if (tag && tag !== '*' && tag !== this.nodeName.toLowerCase()) {
        return false
      }

      for (const match of source.matchAll(/\.([\w-]+)/g)) {
        if (!this.classList.contains(match[1])) {
          return false
        }
      }

      for (const match of source.matchAll(
        /\[([^\]=~^$*|]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\]]+)))?\]/g,
      )) {
        const name = match[1].trim()

        if (!this.hasAttribute(name)) {
          return false
        }

        const expected = match[2] ?? match[3] ?? match[4]?.trim()

        if (expected !== undefined && this.getAttribute(name) !== expected) {
          return false
        }
      }

      return true
    })
  }

  querySelector(selector: string): VirtualElement | null {
    for (const child of this.childNodes) {
      if (child instanceof VirtualElement) {
        if (child.matches(selector)) {
          return child
        }

        const nested = child.querySelector(selector)

        if (nested) {
          return nested
        }
      }
    }

    return null
  }
}

class VirtualDocument {
  createElement(tagName: string) {
    return new VirtualElement(this, tagName)
  }

  createTextNode(value: string) {
    return new VirtualText(this, value)
  }

  createDocumentFragment() {
    return new VirtualFragment(this)
  }
}

function virtualizeHTML(
  node: ParsedHTMLNode,
  document: VirtualDocument,
): VirtualNode | null {
  if (node.nodeName === '#text') {
    return document.createTextNode(node.value ?? '')
  }

  if (node.nodeName.startsWith('#')) {
    return null
  }

  const element = new VirtualElement(
    document,
    node.tagName ?? node.nodeName,
    node.attrs,
  )

  for (const child of node.childNodes ?? []) {
    const virtualChild = virtualizeHTML(child, document)

    if (virtualChild) {
      element.appendChild(virtualChild)
    }
  }

  return element
}

export function parseNativeHTML(html: string, schema: Schema): ProseMirrorNode {
  const document = new VirtualDocument()
  const source = parseFragment(html) as unknown as ParsedHTMLNode
  const fragment = document.createDocumentFragment()

  for (const child of source.childNodes ?? []) {
    const virtualChild = virtualizeHTML(child, document)

    if (virtualChild) {
      fragment.appendChild(virtualChild)
    }
  }

  const parsed = DOMParser.fromSchema(schema).parse(fragment as never)
  const content = parsed.childCount
    ? parsed.content
    : schema.nodes.paragraph.create()

  const doc = schema.nodes.doc.create(null, content)

  doc.check()
  return doc
}

function escapeHTML(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function serializeVirtual(node: VirtualNode): string {
  if (node instanceof VirtualText) {
    return escapeHTML(node.nodeValue)
  }

  if (!(node instanceof VirtualElement)) {
    return node instanceof VirtualContainer
      ? node.childNodes.map(serializeVirtual).join('')
      : ''
  }

  const tag = node.nodeName.toLowerCase()
  const attributes = [...node.attributes]
    .map(
      ([name, value]) =>
        ` ${name}="${escapeHTML(value).replaceAll('"', '&quot;')}"`,
    )
    .join('')

  const open = `<${tag}${attributes}>`

  if (
    [
      'area',
      'base',
      'br',
      'col',
      'embed',
      'hr',
      'img',
      'input',
      'link',
      'meta',
      'param',
      'source',
      'track',
      'wbr',
    ].includes(tag)
  ) {
    return open
  }

  return `${open}${node.childNodes.map(serializeVirtual).join('')}</${tag}>`
}

export function serializeNativeHTML(
  node: ProseMirrorNode,
  schema: Schema,
): string {
  const document = new VirtualDocument()
  const fragment = DOMSerializer.fromSchema(schema).serializeFragment(
    node.content,
    {
      document: document as never,
    },
  )

  return serializeVirtual(fragment as unknown as VirtualNode)
}
