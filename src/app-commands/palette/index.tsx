import { command } from '@ui-sdk/core/command'
import {
  createDialogController,
  type DialogOptions,
  dialog,
} from '@ui-sdk/core/dialog'

import { type ReactNode, useEffect, useRef, useState } from 'react'
import { cx } from '../../cx/index.js'
import { createParts } from '../../ui-sdk/index.js'
import styles from './palette.module.css'

/** A searchable action in the command palette. */
export type PaletteCommand = {
  /** Unique command identifier. */
  value: string
  /** Visible, searchable command name. */
  label: string
  /** Secondary text shown beneath the name. */
  description?: string
  /** Additional terms matched by the search. */
  keywords?: string[]
  /** Prevents this command from running. */
  disabled?: boolean
  /** Keyboard shortcut available while the palette is open. */
  shortcut?: string
  /** Optional icon placed before the label. */
  icon?: ReactNode
  /** Runs the command. A rejected promise leaves the palette open. */
  run: () => void | Promise<void>
}

/** Settings for a searchable dialog that runs app actions. */
export type CommandPaletteProps = Pick<
  DialogOptions,
  'open' | 'defaultOpen' | 'onOpenChange'
> & {
  /** Commands available in this palette. */
  commands: readonly PaletteCommand[]
  /** Accessible title and visible heading of the dialog. */
  title?: string
  /** Text on the button that opens the palette. */
  trigger?: string
  /** Optional keyboard shortcut for the trigger, such as "mod+k". */
  shortcut?: string
  /** Accessible name and placeholder of the search input. */
  searchLabel?: string
  /** Shown when no command matches. */
  emptyText?: string
  /** Closes the palette after a successful command. Defaults to true. */
  closeOnSelect?: boolean
  /** Called when a command rejects. */
  onCommandError?: (error: unknown, command: PaletteCommand) => void
  /** Extra class on the dialog content. */
  className?: string
  /** Replaces a command row's visible content. */
  renderCommand?: (command: PaletteCommand, pending: boolean) => ReactNode
}

const DialogParts = createParts(dialog, {
  trigger: 'button',
  backdrop: 'div',
  content: 'div',
  title: 'h2',
  close: 'button',
})

const CommandParts = createParts(command, {
  root: 'div',
  input: 'input',
  list: 'div',
  item: 'div',
  empty: 'div',
  status: 'div',
  shortcut: 'kbd',
})

/**
 * Searches and runs app commands in a keyboard-accessible dialog.
 *
 * @featured
 */
export function CommandPalette({
  commands,
  title = 'Command palette',
  trigger = 'Open command palette',
  shortcut,
  searchLabel = 'Search commands',
  emptyText = 'No commands found',
  closeOnSelect = true,
  onCommandError,
  renderCommand,
  className,
  ...dialogOptions
}: CommandPaletteProps) {
  const [controller] = useState(() => createDialogController())
  const input = useRef<HTMLInputElement>(null)
  const [failed, setFailed] = useState(false)
  const [pending, setPending] = useState(false)
  const running = useRef(false)
  const session = useRef(0)

  useEffect(() => {
    session.current += 1
  }, [dialogOptions.open])

  const byValue = new Map(commands.map((entry) => [entry.value, entry]))

  async function run(value: string) {
    const entry = byValue.get(value)

    if (!entry || entry.disabled || running.current) {
      return
    }

    const startedIn = session.current

    running.current = true
    setPending(true)
    setFailed(false)
    try {
      await entry.run()
      if (closeOnSelect && startedIn === session.current) {
        controller.close()
      }
    } catch (error) {
      if (startedIn === session.current) {
        setFailed(true)
      }

      onCommandError?.(error, entry)
    } finally {
      running.current = false
      setPending(false)
    }
  }

  return (
    <DialogParts.Root
      {...dialogOptions}
      controller={controller}
      onOpenChange={(open, details) => {
        dialogOptions.onOpenChange?.(open, details)
        if (!details.canceled) {
          session.current += 1
          if (open) {
            setFailed(false)
          }
        }
      }}
    >
      <DialogParts.Trigger className={styles.trigger} shortcut={shortcut}>
        {trigger}
      </DialogParts.Trigger>
      <DialogParts.Backdrop className={styles.backdrop} />
      <DialogParts.Content
        initialFocus={() => input.current}
        className={cx(styles.content, className)}
      >
        <header className={styles.header}>
          <DialogParts.Title className={styles.title}>
            {title}
          </DialogParts.Title>
          <DialogParts.Close className={styles.trigger}>
            Close
          </DialogParts.Close>
        </header>
        <CommandParts.Root
          items={commands.map(
            ({ value, label, keywords, disabled, shortcut }) => ({
              value,
              label,
              keywords,
              disabled,
              shortcut,
            }),
          )}
          onAction={run}
          // The rendered status provides announcements on One hosts.
          announcement={() => null}
          pendingAnnouncement=""
          className={styles.commands}
        >
          <CommandParts.Input
            ref={input}
            className={styles.input}
            aria-label={searchLabel}
            placeholder={searchLabel}
          />
          <CommandParts.List className={styles.list} aria-label={title}>
            {({ items }) =>
              items.map((item) => {
                if (typeof item === 'string' || !('value' in item)) {
                  return null
                }

                const entry = byValue.get(item.value)

                if (!entry) {
                  return null
                }

                return (
                  <CommandParts.Item
                    key={entry.value}
                    value={entry.value}
                    label={entry.label}
                    aria-label={entry.label}
                    disabled={entry.disabled}
                    shortcut={entry.shortcut}
                    className={styles.item}
                  >
                    {({ pending }) =>
                      renderCommand ? (
                        renderCommand(entry, pending)
                      ) : (
                        <>
                          {entry.icon}
                          <span className={styles.label}>
                            {entry.label}
                            {entry.description && (
                              <small>{entry.description}</small>
                            )}
                          </span>
                          {entry.shortcut && (
                            <CommandParts.Shortcut>
                              {({ text }) => text}
                            </CommandParts.Shortcut>
                          )}
                        </>
                      )
                    }
                  </CommandParts.Item>
                )
              })
            }
          </CommandParts.List>
          <CommandParts.Status
            className={pending ? styles.empty : styles.announcement}
          >
            {({ count }) =>
              pending
                ? 'Running command…'
                : `${count} ${count === 1 ? 'command' : 'commands'}`
            }
          </CommandParts.Status>
          <CommandParts.Empty className={styles.empty}>
            {emptyText}
          </CommandParts.Empty>
        </CommandParts.Root>
        {failed && <div role="alert">The command could not be completed.</div>}
      </DialogParts.Content>
    </DialogParts.Root>
  )
}
