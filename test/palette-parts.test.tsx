import { expect, test } from 'bun:test'
import { createShortcuts } from 'onyxia/shortcuts'
import { useState } from 'react'
import { act, create } from 'react-test-renderer'
import {
  CommandPalette as Palette,
  useCommandPaletteContext,
  useShortcutEditor,
  type PaletteCommand,
} from 'onyxia/app-commands/palette'

type State = ReturnType<typeof useCommandPaletteContext> & {
  editor: ReturnType<typeof useShortcutEditor>
}

function key(key: string, ctrlKey = false) {
  return {
    key,
    ctrlKey,
    code: 'Key' + key.toUpperCase(),
    type: 'keydown',
    isComposing: false,
    repeat: false,
    altKey: false,
    metaKey: false,
    shiftKey: false,
    target: { tagName: 'INPUT' },
    defaultPrevented: false,
    preventDefault() {
      this.defaultPrevented = true
    },
    stopPropagation() {},
  }
}

async function withPalette(
  commands: PaletteCommand[],
  run: (state: () => State, root: ReturnType<typeof create>) => Promise<void>,
) {
  const realm = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
  const previous = realm.IS_REACT_ACT_ENVIRONMENT

  realm.IS_REACT_ACT_ENVIRONMENT = true

  let state: State
  let root: ReturnType<typeof create>
  function Probe() {
    state = { ...useCommandPaletteContext(), editor: useShortcutEditor() }
    return null
  }

  function App() {
    const [shortcuts, setShortcuts] = useState<Record<string, string | null>>({})

    return (
      <Palette.Root
        defaultOpen
        closeOnSelect={false}
        commands={commands}
        shortcut="Ctrl+k"
        shortcuts={shortcuts}
        onShortcutsChange={setShortcuts}
      >
        <Probe />
        <Palette.Input />
        <Palette.List>
          {({ command }) => (
            <Palette.Item command={command}>
              <Palette.Label />
              <Palette.Shortcut />
            </Palette.Item>
          )}
        </Palette.List>
        <Palette.Preview />
        <Palette.Empty>No results</Palette.Empty>
        <Palette.Error />
      </Palette.Root>
    )
  }

  try {
    await act(async () => {
      root = create(<App />)
    })

    await run(() => state, root!)
  } finally {
    await act(async () => root?.unmount())
    realm.IS_REACT_ACT_ENVIRONMENT = previous
  }
}

test('custom parts share filtering, selection, disabled state and execution', async () => {
  let calls = 0

  await withPalette(
    [
      { value: 'one', label: 'One', run() {} },
      { value: 'two', label: 'Two', disabled: true, run() {} },
      {
        value: 'three',
        label: 'Three',
        description: 'Preview',
        keywords: ['last'],
        run() {
          calls++
        },
      },
    ],
    async (state, root) => {
      const input = () => root.root.findByType('input').props

      await act(async () => input().onKeyDown(key('ArrowDown')))
      expect(state().activeCommand?.value).toBe('three')
      expect(root.root.findByType(Palette.Preview).findByType('div').children).toEqual(['Preview'])
      await act(async () => input().onKeyDown(key('Enter')))
      expect(calls).toBe(1)
      await act(async () => state().setQuery('last'))
      expect(state().results.map((command) => command.value)).toEqual(['three'])
      await act(async () => state().setQuery('none'))
      expect(state().activeCommand).toBeUndefined()
      await act(async () => state().controller.close())
      expect(state().query).toBe('')
    },
  )
})

test('recording suppresses dispatch and checks conflicts before saving, clearing and resetting', async () => {
  let calls = 0

  await withPalette(
    [
      {
        value: 'one',
        label: 'One',
        shortcut: 'Ctrl+j',
        run() {
          calls++
        },
      },
      {
        value: 'two',
        label: 'Two',
        shortcut: 'Ctrl+b',
        run() {
          calls++
        },
      },
    ],
    async (state) => {
      async function press(letter: string) {
        await act(async () => state().handleKey(key(letter, true)))
      }

      async function record(letter: string) {
        await act(async () => state().editor.record('one'))
        await press(letter)
      }

      await record('b')
      expect(state().editor.conflict?.message).toContain('Two')
      expect(state().editor.canSave).toBe(false)
      expect(state().editor.conflict?.command?.value).toBe('two')
      await act(async () => state().editor.save())
      expect(state().editor.command?.value).toBe('one')
      expect(calls).toBe(0)
      await record('k')
      expect(state().editor.conflict?.message).toContain('open')

      const runtime = createShortcuts({})
      const metaKey = runtime.validateShortcut('Mod+w').canonicalCombo === 'Meta+w'

      runtime.dispose()
      await act(async () => state().editor.record('one'))
      await act(async () => state().handleKey({ ...key('w', !metaKey), metaKey }))
      expect(state().editor.conflict?.message).toContain('reserved')
      await record('y')
      expect(state().editor.conflict?.message).toBeUndefined()
      await act(async () => state().editor.save())
      expect(state().activeCommand?.shortcut?.toLowerCase()).toBe('ctrl+y')
      await press('y')
      expect(calls).toBe(1)
      await act(async () => state().editor.record('one'))
      await act(async () => state().editor.clear())
      expect(state().activeCommand?.shortcut).toBeUndefined()
      await act(async () => state().editor.record('one'))
      await act(async () => state().editor.record('two'))
      await press('j')
      await act(async () => state().editor.save())
      await act(async () => state().editor.record('one'))
      expect(state().editor.resetConflict?.message).toContain('Two')
      await act(async () => state().editor.reset())
      expect(state().activeCommand?.shortcut).toBeUndefined()
      await act(async () => state().editor.record('two'))
      await act(async () => state().editor.reset())
      await act(async () => state().editor.record('one'))
      await act(async () => state().editor.reset())
      expect(state().activeCommand?.shortcut).toBe('Ctrl+j')
      await act(async () => state().editor.record('one'))
      await act(async () => state().handleKey(key('Escape')))
      expect(state().editing).toBeUndefined()
      expect(state().open).toBe(true)
    },
  )
})

test('an old rejection cannot set an error in a reopened palette', async () => {
  const work = Promise.withResolvers<void>()

  await withPalette([{ value: 'slow', label: 'Slow', run: () => work.promise }], async (state) => {
    let done: Promise<void>

    await act(async () => {
      done = state().run('slow')
    })

    expect(state().pending).toBe(true)
    await act(async () => state().controller.close())
    await act(async () => state().controller.open())
    await act(async () => {
      work.reject(new Error('old session'))
      await done
    })

    expect(state().failed).toBe(false)
    expect(state().pending).toBe(false)
    expect(state().open).toBe(true)
  })
})

test('Tab leaves recording for custom controls and cancel discards the edit', async () => {
  await withPalette(
    [{ value: 'first', label: 'First', shortcut: 'Ctrl+j', run() {} }],
    async (state) => {
      await act(async () => state().editor.record('first'))
      expect(state().editor.recording).toBe(true)
      await act(async () => state().handleKey(key('Tab')))
      expect(state().editor.recording).toBe(false)
      expect(state().editor.command?.value).toBe('first')
      expect(state().editor.canClear).toBe(true)
      expect(state().editor.canReset).toBe(false)
      expect(state().editor.canSave).toBe(false)
      await act(async () => state().editor.cancel())
      expect(state().editor.command).toBeUndefined()
      expect(state().activeCommand?.shortcut).toBe('Ctrl+j')
    },
  )
})
