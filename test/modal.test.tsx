import * as OneHost from 'one'
import { expect, spyOn, test } from 'bun:test'
import { act, create } from 'react-test-renderer'
import { useDialogSurface, useModalSurface } from '../src/controls/modal.ts'

function makeDocument() {
  const ownerDocument = {}
  const parentElement: { children: object[]; parentElement: null } = {
    children: [],
    parentElement: null,
  }

  function element() {
    const attributes = new Map<string, string>()

    return {
      ownerDocument,
      parentElement,
      contains(other: unknown) {
        return other === this
      },
      hasAttribute: (key: string) => attributes.has(key),
      getAttribute: (key: string) => attributes.get(key) ?? null,
      setAttribute: (key: string, value: string) => attributes.set(key, value),
      removeAttribute: (key: string) => attributes.delete(key),
    }
  }

  const background = element()
  const dialog = element()
  const palette = element()
  const viewer = element()

  parentElement.children.push(background, dialog, palette, viewer)
  background.setAttribute('aria-hidden', 'false')
  return { background, dialog, palette, viewer }
}

test('dialogs and registration-only surfaces share isolation across out-of-order closes', async () => {
  const realm = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = realm.IS_REACT_ACT_ENVIRONMENT

  realm.IS_REACT_ACT_ENVIRONMENT = true

  const nodes = makeDocument()
  const listeners = new Set<() => void>()
  const height = {
    get: () => 0,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }

  const keyboard = spyOn(OneHost, 'useKeyboardValues').mockReturnValue({ height } as ReturnType<
    typeof OneHost.useKeyboardValues
  >)

  let root: ReturnType<typeof create> | undefined

  function Dialog({ id, modal = true }: { id: 'dialog' | 'palette'; modal?: boolean }) {
    const { surface, top } = useDialogSurface(true, modal)

    return <div id={id} ref={surface} aria-modal={top && modal} />
  }

  function Viewer() {
    const surface = useModalSurface(true)

    return <div id="viewer" ref={surface} />
  }

  function layers({ dialog = false, viewer = false, modal = true } = {}) {
    return (
      <main>
        {dialog && <Dialog id="dialog" />}
        <Dialog id="palette" modal={modal} />
        {viewer && <Viewer />}
      </main>
    )
  }

  const top = (id: string) =>
    root!.root.findAllByType('div').find((node) => node.props.id === id)?.props['aria-modal']

  const hidden = (id: keyof typeof nodes) => nodes[id].getAttribute('aria-hidden')

  try {
    await act(async () => {
      root = create(layers({ dialog: true }), {
        createNodeMock: (element) => nodes[element.props.id as keyof typeof nodes],
      })
    })

    expect(top('dialog')).toBe(false)
    expect(top('palette')).toBe(true)
    expect(hidden('background')).toBe('true')
    expect(hidden('dialog')).toBe('true')
    expect(hidden('palette')).toBeNull()

    await act(async () => {
      root?.update(layers())
    })

    expect(hidden('background')).toBe('true')
    expect(hidden('palette')).toBeNull()
    expect(listeners.size).toBe(1)

    await act(async () => {
      root?.update(layers({ viewer: true }))
    })

    expect(top('palette')).toBe(false)
    expect(hidden('palette')).toBe('true')
    expect(hidden('viewer')).toBeNull()
    expect(listeners.size).toBe(0)

    await act(async () => {
      root?.update(layers())
    })

    expect(top('palette')).toBe(true)
    expect(hidden('palette')).toBeNull()
    expect(hidden('background')).toBe('true')

    await act(async () => {
      root?.update(layers({ modal: false }))
    })

    expect(hidden('background')).toBe('false')
    expect(hidden('dialog')).toBeNull()
    expect(hidden('viewer')).toBeNull()
  } finally {
    await act(async () => {
      root?.unmount()
    })

    keyboard.mockRestore()
    realm.IS_REACT_ACT_ENVIRONMENT = previous
  }
})
