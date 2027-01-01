import { expect, test } from 'bun:test'
import { createWebDevtoolsInspector } from '@onyxia-js/devtools/bridge/web'

class TestElement extends EventTarget {
  style: Record<string, string> = {}
  children: TestElement[] = []
  textContent = ''
  isConnected = true
  localName = 'button'
  id = 'save'
  classList = ['primary']

  setAttribute() {}
  append(...children: TestElement[]) {
    this.children.push(...children)
  }
  remove() {
    this.isConnected = false
  }
  getBoundingClientRect() {
    return { left: 380, top: 0, bottom: 24, width: 20, height: 24 }
  }
}

test('web picking previews the target, intercepts clicks and preserves the selection on Escape', () => {
  const documentElement = new TestElement()
  const view = Object.assign(new EventTarget(), {
    innerWidth: 400,
    innerHeight: 300,
    setTimeout,
    clearTimeout,
    getComputedStyle: () => ({
      length: 1,
      item: () => 'color',
      getPropertyValue: () => 'red',
    }),
  })

  const globals = {
    document: { documentElement, createElement: () => new TestElement() },
    window: view,
    Element: TestElement,
    CSS: { escape: (value: string) => value },
  }

  const restore = Object.keys(globals).map((key) => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key)

    return () => {
      if (previous) {
        Object.defineProperty(globalThis, key, previous)
      } else {
        Reflect.deleteProperty(globalThis, key)
      }
    }
  })

  const inspector = createWebDevtoolsInspector()
  const target = new TestElement()
  let changes = 0
  const notify = () => changes++

  function dispatch(type: string) {
    const event = Object.assign(new Event(type, { cancelable: true }), {
      composedPath: () => [target],
      button: 0,
      key: 'Escape',
    })

    view.dispatchEvent(event)
    return event.defaultPrevented
  }

  try {
    Object.assign(globalThis, globals)
    inspector.start(notify)
    dispatch('pointermove')

    const [overlay] = documentElement.children
    const [label] = overlay.children

    const [identity, size] = label.children

    expect(identity.textContent).toBe('button#save')
    expect(size.textContent).toBe('20 × 24')
    expect(size.style.flexShrink).toBe('0')
    expect(label.style).toMatchObject({ top: '28px', right: '4px', pointerEvents: 'none' })
    expect(dispatch('click')).toBe(true)
    expect(overlay.isConnected).toBe(false)
    expect(inspector.read()).toMatchObject({
      picking: false,
      element: { id: 1, selector: 'button#save', styles: { color: 'red' } },
    })

    inspector.start(notify)
    expect(dispatch('keydown')).toBe(true)
    expect(changes).toBe(2)
    expect(dispatch('click')).toBe(false)
    expect(inspector.read().element?.id).toBe(1)
    target.isConnected = false
    expect(inspector.read()).toEqual({ picking: false })
  } finally {
    inspector.clear()
    restore.forEach((reset) => reset())
  }
})
