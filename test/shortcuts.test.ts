import { describe, expect, test } from 'bun:test'
import { createShortcuts } from '../src/shortcuts/index.js'
import type { ShortcutEvent } from '../src/shortcuts/shared.js'

function keyboardEvent(
  key: string,
  options: Partial<ShortcutEvent> = {},
): ShortcutEvent {
  const target = options.target ?? { tagName: 'BUTTON' }
  let defaultPrevented = false

  return {
    type: options.type ?? 'keydown',
    key,
    code: options.code ?? (key.length === 1 ? `Key${key.toUpperCase()}` : key),
    altKey: options.altKey ?? false,
    ctrlKey: options.ctrlKey ?? false,
    metaKey: options.metaKey ?? false,
    shiftKey: options.shiftKey ?? false,
    repeat: options.repeat ?? false,
    isComposing: options.isComposing ?? false,
    target,
    get defaultPrevented() {
      return defaultPrevented
    },
    preventDefault() {
      defaultPrevented = true
    },
    stopPropagation() {},
  }
}

describe('in-app shortcuts', () => {
  test('attaches to a DOM event boundary and removes its listeners on dispose', () => {
    const owner = new EventTarget()
    const documentOwner = Object.assign(new EventTarget(), {
      hidden: false,
      defaultView: owner,
    })

    const target = Object.assign(new EventTarget(), {
      nodeType: 1,
      ownerDocument: documentOwner,
    })

    const shortcuts = createShortcuts({ target })
    let calls = 0

    shortcuts.bind({ combo: 'Ctrl+k', handler: () => calls++ })

    const event = new Event('keydown', { cancelable: true })

    Object.defineProperties(event, {
      key: { value: 'k' },
      code: { value: 'KeyK' },
      ctrlKey: { value: true },
      altKey: { value: false },
      metaKey: { value: false },
      shiftKey: { value: false },
      repeat: { value: false },
      isComposing: { value: false },
    })

    target.dispatchEvent(event)
    expect(calls).toBe(1)
    expect(shortcuts.getCapabilities().eventSource).toBe('dom')
    shortcuts.dispose()
    target.dispatchEvent(new Event('keydown'))
    expect(calls).toBe(1)
  })

  test('matches combos, respects editable and composition rules, and consumes a winner', () => {
    const shortcuts = createShortcuts({ platform: 'mac' })
    let calls = 0

    shortcuts.bind({
      combo: 'Mod+k',
      editablePolicy: 'allow-if-meta',
      preventDefault: true,
      handler: () => calls++,
    })

    const editable = { tagName: 'INPUT' }
    const event = keyboardEvent('k', { metaKey: true, target: editable })

    shortcuts.handleEvent(event)
    expect(calls).toBe(1)
    expect(event.defaultPrevented).toBe(true)

    shortcuts.handleEvent(
      keyboardEvent('k', { metaKey: true, isComposing: true }),
    )

    expect(calls).toBe(1)
    shortcuts.dispose()
  })

  test('evaluates scopes and dynamic predicates and reports why candidates lose', () => {
    const activeScopes = ['editor']
    const shortcuts = createShortcuts({ getActiveScopes: () => activeScopes })

    shortcuts.setContext('editor.dirty', true)

    let calls = 0

    shortcuts.bind({
      combo: 'Ctrl+s',
      scope: 'editor',
      when: 'editor.dirty && !event.repeat',
      handler: () => calls++,
    })

    const event = keyboardEvent('s', { ctrlKey: true })

    expect(shortcuts.handleEvent(event).winner).toBeDefined()
    expect(calls).toBe(1)
    shortcuts.setContext('editor.dirty', false)

    const trace = shortcuts.explain(keyboardEvent('s', { ctrlKey: true }))

    expect(trace.candidates[0]?.rejectedBy).toBe('when')
    expect(
      shortcuts.isAvailable({ scope: 'editor', when: 'editor.dirty' }),
    ).toBe(false)

    shortcuts.dispose()
  })

  test('matches sequences and drops partial state on reset', () => {
    const shortcuts = createShortcuts({ sequenceTimeout: 1000 })
    let calls = 0

    shortcuts.bind({ sequence: 'g p', handler: () => calls++ })
    shortcuts.handleEvent(keyboardEvent('g'))
    expect(shortcuts.getActiveSequences()).toHaveLength(1)
    shortcuts.reset()
    shortcuts.handleEvent(keyboardEvent('p'))
    expect(calls).toBe(0)
    shortcuts.handleEvent(keyboardEvent('g'))

    const trace = shortcuts.handleEvent(keyboardEvent('p'))

    expect(trace.winner).toBeDefined()
    expect(calls).toBe(1)
    shortcuts.dispose()
  })

  test('validates reserved shortcuts and allows browser policy to prevent defaults', () => {
    const shortcuts = createShortcuts({
      platform: 'windows',
      blocklist: [
        { combo: 'Ctrl+w', category: 'browser', browser: 'chrome' },
        { combo: 'Ctrl+Alt+Delete', category: 'os', platform: 'windows' },
      ],
    })

    shortcuts.bind({ combo: 'Ctrl+w', handler: () => {} })

    const event = keyboardEvent('w', { ctrlKey: true })

    expect(shortcuts.handleEvent(event).blockedBy).toHaveLength(1)
    expect(event.defaultPrevented).toBe(true)
    expect(shortcuts.validateShortcut('Ctrl+Alt+Delete').valid).toBe(false)
    expect(shortcuts.validateShortcut('g g').valid).toBe(false)
    shortcuts.dispose()
  })

  test('replaces binding sets atomically and reports diagnostic snapshots', () => {
    const shortcuts = createShortcuts({})
    const bindings = shortcuts.createBindingSet()

    bindings.replace([{ combo: 'Ctrl+a', handler: () => {} }])

    const before = bindings.getBindings()

    expect(() =>
      bindings.replace([{ combo: 'Ctrl+a+b', handler: () => {} }]),
    ).toThrow()

    expect(bindings.getBindings()).toEqual(before)
    expect(
      shortcuts.explain(keyboardEvent('a', { ctrlKey: true })).candidates[0]
        ?.matcherMatched,
    ).toBe(true)

    bindings.dispose()
    expect(bindings.getBindings()).toEqual([])
    shortcuts.dispose()
  })

  test('records keys, pauses scopes, and reports caller-fed host capability', async () => {
    const shortcuts = createShortcuts({})
    const calls: string[] = []

    shortcuts.bind({
      combo: 'Ctrl+x',
      scope: 'editor',
      handler: () => calls.push('binding'),
    })

    shortcuts.pause('editor')
    shortcuts.handleEvent(keyboardEvent('x', { ctrlKey: true }))
    expect(calls).toEqual([])
    shortcuts.resume('editor')

    const session = shortcuts.record({ timeout: 500, suppressHandlers: true })
    const result = session.finished

    shortcuts.handleEvent(keyboardEvent('x', { ctrlKey: true }))
    expect((await result).expression).toBe('Ctrl+x')
    expect(calls).toEqual([])
    expect(shortcuts.getCapabilities().globalRegistration).toBe(false)
    expect(shortcuts.getCapabilities().eventSource).toBe('caller')
    shortcuts.dispose()
  })
})
