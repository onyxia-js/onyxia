import { command } from '@ui-sdk/core/command'
import {
  createDialogController,
  type DialogOptions,
  dialog,
} from '@ui-sdk/core/dialog'

import { type ReactNode, useEffect, useRef, useState } from 'react'
import { cx } from 'onyxia/cx/index.js'
import { createParts } from 'onyxia/ui-sdk/index.js'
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
  /** Skip the built-in palette styles. */
  unstyled?: boolean
  /** Classes applied to individual palette parts. */
  classNames?: Partial<Record<CommandPalettePart, string>>
  /** Extra class on the dialog content. */
  className?: string
  /** Replaces a command row's visible content. */
  renderCommand?: (command: PaletteCommand, pending: boolean) => ReactNode
}

/** Parts that accept caller-provided palette classes. */
export type CommandPalettePart =
  | 'trigger'
  | 'backdrop'
  | 'content'
  | 'header'
  | 'title'
  | 'close'
  | 'commands'
  | 'input'
  | 'list'
  | 'item'
  | 'label'
  | 'shortcut'
  | 'status'
  | 'empty'
  | 'error'

/** Headless dialog primitives for composing a palette. */
export const CommandPaletteDialog = createParts(dialog, {
  trigger: 'button',
  backdrop: 'div',
  content: 'div',
  title: 'h2',
  close: 'button',
})

/** Headless search and selection primitives for composing a palette. */
export const CommandPaletteSearch: ReturnType<
  typeof createParts<
    typeof command,
    {
      root: 'div'
      input: 'input'
      list: 'div'
      item: 'div'
      empty: 'div'
      status: 'div'
      shortcut: 'kbd'
    }
  >
> = createParts(command, {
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
  classNames,
  unstyled,
  ...dialogOptions
}: CommandPaletteProps) {
  const { controller, input, pending, failed, byValue, run, onOpenChange } =
    useCommandPalette({
      commands,
      closeOnSelect,
      onCommandError,
      ...dialogOptions,
    })

  const part = (name: CommandPalettePart, defaultClass?: string) =>
    cx(!unstyled && defaultClass, classNames?.[name])

  return (
    <CommandPaletteDialog.Root
      {...dialogOptions}
      controller={controller}
      onOpenChange={onOpenChange}
    >
      <CommandPaletteDialog.Trigger
        className={part('trigger', styles.trigger)}
        shortcut={shortcut}
      >
        {trigger}
      </CommandPaletteDialog.Trigger>
      <CommandPaletteDialog.Backdrop
        className={part('backdrop', styles.backdrop)}
      />
      <CommandPaletteDialog.Content
        initialFocus={() => input.current}
        className={cx(part('content', styles.content), className)}
      >
        <header className={part('header', styles.header)}>
          <CommandPaletteDialog.Title className={part('title', styles.title)}>
            {title}
          </CommandPaletteDialog.Title>
          <CommandPaletteDialog.Close className={part('close', styles.trigger)}>
            Close
          </CommandPaletteDialog.Close>
        </header>
        <CommandPaletteSearch.Root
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
          className={part('commands', styles.commands)}
        >
          <CommandPaletteSearch.Input
            ref={input}
            className={part('input', styles.input)}
            aria-label={searchLabel}
            placeholder={searchLabel}
          />
          <CommandPaletteSearch.List
            className={part('list', styles.list)}
            aria-label={title}
          >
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
                  <CommandPaletteSearch.Item
                    key={entry.value}
                    value={entry.value}
                    label={entry.label}
                    aria-label={entry.label}
                    disabled={entry.disabled}
                    shortcut={entry.shortcut}
                    className={part('item', styles.item)}
                  >
                    {({ pending }) =>
                      renderCommand ? (
                        renderCommand(entry, pending)
                      ) : (
                        <>
                          {entry.icon}
                          <span className={part('label', styles.label)}>
                            {entry.label}
                            {entry.description && (
                              <small>{entry.description}</small>
                            )}
                          </span>
                          {entry.shortcut && (
                            <CommandPaletteSearch.Shortcut
                              className={part('shortcut')}
                            >
                              {({ text }) => text}
                            </CommandPaletteSearch.Shortcut>
                          )}
                        </>
                      )
                    }
                  </CommandPaletteSearch.Item>
                )
              })
            }
          </CommandPaletteSearch.List>
          <CommandPaletteSearch.Status
            className={part(
              'status',
              pending ? styles.empty : styles.announcement,
            )}
          >
            {({ count }) =>
              pending
                ? 'Running command…'
                : `${count} ${count === 1 ? 'command' : 'commands'}`
            }
          </CommandPaletteSearch.Status>
          <CommandPaletteSearch.Empty className={part('empty', styles.empty)}>
            {emptyText}
          </CommandPaletteSearch.Empty>
        </CommandPaletteSearch.Root>
        {failed && (
          <div role="alert" className={part('error')}>
            The command could not be completed.
          </div>
        )}
      </CommandPaletteDialog.Content>
    </CommandPaletteDialog.Root>
  )
}

/** Options for headless palette execution and dialog state. */
export type UseCommandPaletteOptions = Pick<
  CommandPaletteProps,
  | 'commands'
  | 'closeOnSelect'
  | 'onCommandError'
  | 'open'
  | 'defaultOpen'
  | 'onOpenChange'
>

/**
 * Manage palette execution, errors, and dialog state for custom rendering.
 * Pass the returned controller and onOpenChange to CommandPaletteDialog.Root,
 * run to CommandPaletteSearch.Root, and input to the search input ref.
 * @featured
 */
export function useCommandPalette({
  commands,
  closeOnSelect = true,
  onCommandError,
  ...dialogOptions
}: UseCommandPaletteOptions) {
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

  const onOpenChange: NonNullable<DialogOptions['onOpenChange']> = (
    open,
    details,
  ) => {
    dialogOptions.onOpenChange?.(open, details)
    if (!details.canceled) {
      session.current += 1
      if (open) {
        setFailed(false)
      }
    }
  }

  return { controller, input, pending, failed, byValue, run, onOpenChange }
}
