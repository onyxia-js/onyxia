// UI SDK checks ancestor fieldsets when binding form controls. One exposes
// fieldsets as ordinary elements and may omit the browser's named interface.
export function installFieldsetInterface() {
  if (
    typeof HTMLElement === 'undefined' ||
    'HTMLFieldSetElement' in globalThis
  ) {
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

  // Native One trees have no shadow slots. The SDK checks the interface
  // while walking focusable elements inside overlays.
  if (!('HTMLSlotElement' in globalThis)) {
    Object.defineProperty(globalThis, 'HTMLSlotElement', {
      configurable: true,
      value: { [Symbol.hasInstance]: () => false },
    })
  }

  const rootDocument = element.ownerDocument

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

  if (!('activeElement' in rootDocument)) {
    Object.defineProperty(rootDocument, 'activeElement', {
      configurable: true,
      get() {
        const focused = document.activeElement

        return focused?.ownerDocument === rootDocument ? focused : null
      },
    })
  }

  for (const candidate of [element, rootDocument]) {
    if ('getRootNode' in candidate) {
      continue
    }

    // The root document is a plain object on One. Extend the instance
    // rather than changing Object.prototype.
    const target =
      candidate === rootDocument ? candidate : Object.getPrototypeOf(candidate)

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
