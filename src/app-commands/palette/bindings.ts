import { useLayoutEffect, useRef, useState } from 'react'
import {
  createShortcuts,
  commonBrowserShortcuts,
  type ShortcutEvent,
  type ShortcutRuntime,
  type RecordingSession,
} from 'onyxia/shortcuts/index.js'

import type { CommandPaletteRootProps, useCommandPalette } from './index'

type Options = Omit<CommandPaletteRootProps, 'children'> & {
  palette: ReturnType<typeof useCommandPalette>
}

type Edit = { value: string; draft?: string }

function check(expression: string, options: Options, value: string, reset = false) {
  const validator = createShortcuts({ blocklist: commonBrowserShortcuts })

  try {
    const result = validator.validateShortcut(expression)

    if (!reset && !result.valid) {
      return 'Invalid or reserved shortcut.'
    }

    if (!reset && !/(^|\+)(Ctrl|Meta)\+/i.test(expression)) {
      return 'Include Control or Command so the shortcut works while searching.'
    }

    if (!result.canonicalCombo) {
      return
    }

    const matches = (sequence?: string) =>
      sequence &&
      validator.validateShortcut(sequence.trim().split(/\s+/)[0]).canonicalCombo ===
        result.canonicalCombo

    if (matches(options.shortcut)) {
      return 'Already used to open the palette.'
    }

    const conflict = options.commands.find(
      (entry) => entry.value !== value && matches(entry.shortcut),
    )

    if (conflict) {
      return 'Already used by ' + conflict.label + '.'
    }
  } finally {
    validator.dispose()
  }
}

export function usePaletteShortcuts(options: Options) {
  const { commands, open, palette, shortcut, shortcuts, onShortcutsChange } = options
  const runtime = useRef<ShortcutRuntime | null>(null)
  const session = useRef<RecordingSession | null>(null)
  const [edit, setEdit] = useState<Edit>()
  const editing = commands.find((entry) => entry.value === edit?.value)
  const latest = useRef(palette)

  useLayoutEffect(() => {
    latest.current = palette
  })

  useLayoutEffect(() => {
    const keys = createShortcuts({
      target: !open && shortcut && typeof document !== 'undefined' ? document : undefined,
    })

    runtime.current = keys
    if (!open && shortcut) {
      keys.bind({
        sequence: shortcut,
        preventDefault: true,
        handler: () => latest.current.controller.open(),
      })
    }

    return () => {
      session.current?.cancel()
      session.current = null
      keys.dispose()
      runtime.current = null
    }
  }, [open, shortcut])

  useLayoutEffect(() => {
    const keys = runtime.current

    if (!open || !keys || edit) {
      return
    }

    const bindings = keys.createBindingSet()

    bindings.replace(
      commands.flatMap((command) =>
        command.disabled || !command.shortcut
          ? []
          : [
              {
                sequence: command.shortcut,
                editablePolicy: 'allow-if-meta' as const,
                preventDefault: true,
                handler: () => {
                  void latest.current.run(command.value)
                },
              },
            ],
      ),
    )

    return () => bindings.dispose()
  }, [open, commands, edit, shortcut])

  function cancelEdit() {
    session.current?.cancel()
    session.current = null
    setEdit(undefined)
  }

  useLayoutEffect(() => {
    if (!open || !editing || !onShortcutsChange) {
      cancelEdit()
    }
  }, [open, editing?.value, !!onShortcutsChange])

  useLayoutEffect(() => {
    cancelEdit()
  }, [shortcut])

  function record(value: string) {
    const keys = runtime.current

    if (!keys || !onShortcutsChange || palette.pending || !open) {
      return
    }

    cancelEdit()
    palette.input.current?.focus()
    setEdit({ value })

    const recording = keys.record({
      consumeEvents: true,
      timeout: 15000,
      onUpdate: () => recording.stop(),
    })

    session.current = recording
    void recording.finished.then(
      ({ expression }) => {
        if (session.current !== recording) {
          return
        }

        session.current = null
        setEdit(expression ? { value, draft: expression } : undefined)
      },
      () => {},
    )
  }

  const issue = edit?.draft ? check(edit.draft, options, edit.value) : undefined
  const original = editing && palette.byValue.get(editing.value)?.shortcut
  const resetIssue =
    editing && original && editing.shortcut !== original
      ? check(original.trim().split(/\s+/)[0], options, editing.value, true)
      : undefined

  function change(action: 'save' | 'clear' | 'reset') {
    if (!editing || !onShortcutsChange) {
      return
    }

    let next = { ...shortcuts }

    if (action === 'reset') {
      if (resetIssue) {
        return
      }

      delete next[editing.value]
    } else if (action === 'clear') {
      next = { ...next, [editing.value]: null }
    } else {
      if (!edit?.draft || issue) {
        return
      }

      next = { ...next, [editing.value]: edit.draft }
    }

    cancelEdit()
    onShortcutsChange(next)
    palette.input.current?.focus()
  }

  function handleKey(event: ShortcutEvent) {
    if (edit && event.key === 'Escape') {
      event.preventDefault()
      cancelEdit()
      return
    }

    if (session.current && event.key === 'Tab') {
      cancelEdit()
      return
    }

    runtime.current?.handleEvent(event)
  }

  return {
    editing,
    record,
    cancelEdit,
    change,
    issue,
    resetIssue,
    draft: edit?.draft,
    handleKey,
    editable: !!onShortcutsChange,
  }
}
