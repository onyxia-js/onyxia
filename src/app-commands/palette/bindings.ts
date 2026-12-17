import { useLayoutEffect, useRef, useState } from 'react'
import {
  createShortcuts,
  commonBrowserShortcuts,
  type ShortcutEvent,
  type ShortcutRuntime,
  type RecordingSession,
} from 'onyxia/shortcuts/index.js'

import type { CommandPaletteRootProps, ShortcutEditor, PaletteCommand } from './index'

type Options = Omit<CommandPaletteRootProps, 'children'> & {
  palette: {
    controller: { open(): void }
    run(value: string): Promise<void>
    pending: boolean
    byValue: Map<string, PaletteCommand>
    input: { current: HTMLInputElement | null }
  }
}

type Edit = { value: string; recording: boolean; draft?: string }

function check(expression: string, options: Options, value: string, reset = false) {
  const validator = createShortcuts({ blocklist: commonBrowserShortcuts })

  try {
    const result = validator.validateShortcut(expression)

    if (!reset && !result.valid) {
      return { message: 'Invalid or reserved shortcut.' }
    }

    if (!reset && !/(^|\+)(Ctrl|Meta)\+/i.test(expression)) {
      return { message: 'Include Control or Command so the shortcut works while searching.' }
    }

    if (!result.canonicalCombo) {
      return
    }

    const matches = (sequence?: string) =>
      sequence &&
      validator.validateShortcut(sequence.trim().split(/\s+/)[0]).canonicalCombo ===
        result.canonicalCombo

    if (matches(options.shortcut)) {
      return { message: 'Already used to open the palette.' }
    }

    const conflict = options.commands.find(
      (entry) => entry.value !== value && matches(entry.shortcut),
    )

    if (conflict) {
      return { message: 'Already used by ' + conflict.label + '.', command: conflict }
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

  const canRecord = !!onShortcutsChange && !!open && !palette.pending
  function record(value: string) {
    const keys = runtime.current

    if (!keys || !canRecord || !palette.byValue.has(value)) {
      return
    }

    cancelEdit()
    palette.input.current?.focus()
    setEdit({ value, recording: true })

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
        setEdit(expression ? { value, recording: false, draft: expression } : undefined)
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

  const canSave = !!editing && !!edit?.draft && !issue
  const canClear = !!editing?.shortcut
  const canReset =
    !!editing && !!shortcuts && Object.hasOwn(shortcuts, editing.value) && !resetIssue

  function commit(next: Record<string, string | null>) {
    cancelEdit()
    onShortcutsChange?.(next)
    palette.input.current?.focus()
  }

  const editor: ShortcutEditor = {
    command: editing,
    recording: !!edit?.recording,
    draft: edit?.draft,
    conflict: issue,
    resetConflict: resetIssue,
    canRecord,
    canSave,
    canReset,
    canClear,
    record,
    save() {
      if (canSave && editing && edit?.draft) {
        commit({ ...shortcuts, [editing.value]: edit.draft })
      }
    },
    clear() {
      if (canClear && editing) {
        commit({ ...shortcuts, [editing.value]: null })
      }
    },
    reset() {
      if (!canReset || !editing) {
        return
      }

      const next = { ...shortcuts }

      delete next[editing.value]
      commit(next)
    },
    cancel: cancelEdit,
  }

  function handleKey(event: ShortcutEvent) {
    if (edit && event.key === 'Escape') {
      event.preventDefault()
      cancelEdit()
      return
    }

    if (session.current && edit && event.key === 'Tab') {
      session.current.cancel()
      session.current = null
      setEdit({ ...edit, recording: false })
      return
    }

    runtime.current?.handleEvent(event)
  }

  return { editor, handleKey }
}
