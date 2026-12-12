import { expect, test } from 'bun:test'
import { installRootDocumentMethods } from '../src/ui-sdk/compat'

test('adapts synthetic One documents without leaking results across roots', () => {
  const globals = [
    'document',
    'Document',
    'ShadowRoot',
    'HTMLSlotElement',
    'HTMLIFrameElement',
  ] as const

  const original = new Map(
    globals.map((name) => [
      name,
      Object.getOwnPropertyDescriptor(globalThis, name),
    ]),
  )

  try {
    const root = {
      activeElement: null,
      getRootNode() {
        return this
      },
      addEventListener() {},
      removeEventListener() {},
      createTreeWalker() {},
    }

    const other = {}
    class NativeElement {
      ownerDocument = root
      parentElement: NativeElement | null = null
      descendants: NativeElement[] = []
      isStatus = false
      attributes = new Set<string>()
      get inert() {
        return this.attributes.has('inert')
      }
      setAttribute(name: string) {
        this.attributes.add(name)
      }
      removeAttribute(name: string) {
        this.attributes.delete(name)
      }
      getRootNode() {
        return this.ownerDocument
      }
      matches(selector: string) {
        return selector === '[role="status"]' && this.isStatus
      }
      querySelectorAll(selector: string) {
        return this.descendants.filter((element) => element.matches(selector))
      }
    }

    const target = new NativeElement()
    const ancestor = new NativeElement()

    target.parentElement = ancestor
    target.isStatus = true
    ancestor.isStatus = true
    ancestor.descendants = [target]

    const outside = { ownerDocument: other }

    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: {
        body: { tagName: 'BODY' },
        querySelectorAll: () => [target, outside],
      },
    })

    installRootDocumentMethods(target as unknown as HTMLElement)

    const adapted = target as NativeElement & { inert: boolean }

    adapted.inert = true
    expect(target.attributes.has('inert')).toBe(true)
    adapted.inert = false
    expect(target.attributes.has('inert')).toBe(false)

    const query = root as typeof root & {
      querySelectorAll(selector: string): unknown[]
    }

    expect((root as typeof root & { body: unknown }).body).toBe(ancestor)
    expect(
      (root as typeof root & { documentElement: unknown }).documentElement,
    ).toBe(ancestor)

    expect(query.querySelectorAll('[role="status"]')).toEqual([
      ancestor,
      target,
    ])

    const replacement = new NativeElement()

    replacement.isStatus = true
    target.parentElement = null
    ancestor.descendants = [replacement]
    expect((root as typeof root & { body: unknown }).body).toBe(ancestor)
    expect(
      (root as typeof root & { documentElement: unknown }).documentElement,
    ).toBe(ancestor)

    expect(query.querySelectorAll('[role="status"]')).toEqual([
      ancestor,
      replacement,
    ])
  } finally {
    for (const name of globals) {
      const descriptor = original.get(name)

      if (descriptor) {
        Object.defineProperty(globalThis, name, descriptor)
      } else {
        Reflect.deleteProperty(globalThis, name)
      }
    }
  }
})
