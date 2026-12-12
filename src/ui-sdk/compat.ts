// UI SDK checks ancestor fieldsets when binding form controls. One exposes
// fieldsets as ordinary elements and may omit the browser's named interface.
export function installFieldsetInterface() {
  if (typeof HTMLElement === 'undefined' || 'HTMLFieldSetElement' in globalThis) {
    return
  }

  Object.defineProperty(globalThis, 'HTMLFieldSetElement', {
    configurable: true,
    writable: true,
    value: {
      [Symbol.hasInstance](value: unknown) {
        return value instanceof HTMLElement && value.tagName === 'FIELDSET'
      },
    },
  })
}

// Hosts that do not expose paint timings have no entries for the SDK to read.
export function installPerformanceEntries() {
  if (typeof performance !== 'undefined' && !performance.getEntriesByType) {
    Object.defineProperty(performance, 'getEntriesByType', {
      configurable: true,
      value: () => [],
    })
  }
}

const oneDocuments = new WeakSet<Document>()

function installInertReflection(element: HTMLElement) {
  let prototype: object | null = element

  while (prototype) {
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'inert')

    if (descriptor) {
      if (descriptor.get && !descriptor.set && descriptor.configurable) {
        Object.defineProperty(prototype, 'inert', {
          ...descriptor,
          set(this: HTMLElement, value: boolean) {
            if (value) {
              this.setAttribute('inert', '')
            } else {
              this.removeAttribute('inert')
            }
          },
        })
      }

      return
    }

    prototype = Object.getPrototypeOf(prototype)
  }
}

// One exposes element and document objects for each mounted root.
export function installRootDocumentMethods(element: HTMLElement | null) {
  if (!element || typeof document === 'undefined') {
    return
  }

  if (!('hasFocus' in document)) {
    Object.defineProperty(document, 'hasFocus', {
      configurable: true,
      value: () => document.visibilityState === 'visible',
    })
  }

  // Native One trees have no browser shadow roots, slots or frames. The SDK
  // checks both interfaces when moving focus through overlays.
  for (const name of ['ShadowRoot', 'HTMLSlotElement', 'HTMLIFrameElement']) {
    if (!(name in globalThis)) {
      Object.defineProperty(globalThis, name, {
        configurable: true,
        value: { [Symbol.hasInstance]: () => false },
      })
    }
  }

  const rootDocument = element.ownerDocument
  // Some native body objects cannot query elements; use the attached root for focus traversal.
  let root: Element = element

  while (root.parentElement?.ownerDocument === rootDocument) {
    root = root.parentElement
  }

  oneDocuments.add(rootDocument)
  if (!('Document' in globalThis)) {
    Object.defineProperty(globalThis, 'Document', {
      configurable: true,
      value: {
        [Symbol.hasInstance](candidate: Document) {
          return candidate === document || oneDocuments.has(candidate)
        },
      },
    })
  }

  if (!('documentElement' in rootDocument)) {
    Object.defineProperties(rootDocument, {
      documentElement: {
        configurable: true,
        get() {
          return document.documentElement ?? root
        },
      },
      body: {
        configurable: true,
        get() {
          return typeof document.body?.querySelectorAll === 'function'
            ? document.body
            : root
        },
      },
    })
  }

  if (typeof rootDocument.body?.querySelectorAll !== 'function') {
    Object.defineProperty(rootDocument, 'body', {
      configurable: true,
      get: () => root,
    })
  }

  if (!('activeElement' in rootDocument)) {
    Object.defineProperty(rootDocument, 'activeElement', {
      configurable: true,
      get() {
        const focused = document.activeElement

        return focused?.ownerDocument === rootDocument ? focused : null
      },
    })
  }

  if (typeof rootDocument.querySelectorAll !== 'function') {
    // Capture the attached root rather than the part, which may unmount while
    // its owner document and other modal content remain active.
    Object.defineProperty(rootDocument, 'querySelectorAll', {
      configurable: true,
      value(selector: string) {
        // The global document searches only its first mounted root.
        const matches = Array.from(root.querySelectorAll(selector))

        if (root.matches(selector)) {
          matches.unshift(root)
        }

        return matches
      },
    })
  }

  installInertReflection(element)

  for (const candidate of [element, rootDocument]) {
    if ('getRootNode' in candidate) {
      continue
    }

    // The root document is a plain object on One. Extend the instance
    // rather than changing Object.prototype.
    const target = candidate === rootDocument ? candidate : Object.getPrototypeOf(candidate)

    Object.defineProperty(target, 'getRootNode', {
      configurable: true,
      writable: true,
      value(this: Element | Document) {
        return 'ownerDocument' in this ? this.ownerDocument : this
      },
    })
  }

  if (typeof rootDocument.addEventListener !== 'function') {
    Object.defineProperties(rootDocument, {
      addEventListener: {
        configurable: true,
        value: document.addEventListener.bind(document),
      },
      removeEventListener: {
        configurable: true,
        value: document.removeEventListener.bind(document),
      },
    })
  }

  if (!('createTreeWalker' in rootDocument)) {
    Object.defineProperty(rootDocument, 'createTreeWalker', {
      configurable: true,
      value(root: Element) {
        // The SDK walks elements in depth-first document order.
        const pending = Array.from(root.children).reverse()

        return {
          nextNode() {
            const next = pending.pop()

            if (next) {
              pending.push(...Array.from(next.children).reverse())
            }

            return next ?? null
          },
        }
      },
    })
  }
}
