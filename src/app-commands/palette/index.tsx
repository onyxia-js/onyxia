import { Rounded } from 'onyxia/polish/corners.js'
import type { JSX } from 'one/jsx'
import { usePaletteShortcuts } from './bindings'

import { createDialogController, type DialogOptions, dialogParts, usePaletteDialog } from './parts'
import {
  Fragment,
  type ComponentProps,
  type ReactNode,
  createContext,
  useContext,
  useId,
  useMemo,
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

import { cx } from 'onyxia/cx/index.js'

import { paletteEntries, paletteRevision, subscribePalette } from 'onyxia/app-commands/registry.js'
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

/**
 * List registered commands with palette enabled that accept empty input.
 * Refresh on registry changes and check availability on each render.
 */
export function useAppCommandPalette(): PaletteCommand[] {
  useSyncExternalStore(subscribePalette, paletteRevision, paletteRevision)
  return paletteEntries()
}

/** Settings for a searchable dialog that runs app actions. */
export type CommandPaletteProps = Pick<DialogOptions, 'open' | 'defaultOpen' | 'onOpenChange'> & {
  /** Commands available in this palette. */
  commands: readonly PaletteCommand[]
  /** Shortcut overrides by command value. Null clears a default. */
  shortcuts?: Record<string, string | null>
  /** Enable editing and receive the next complete set of overrides. */
  onShortcutsChange?: (shortcuts: Record<string, string | null>) => void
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
  | 'footer'
  | 'editor'

/** Options for headless palette execution and dialog state. */
export type UseCommandPaletteOptions = Pick<
  CommandPaletteProps,
  | 'shortcut'
  | 'shortcuts'
  | 'onShortcutsChange'
  | 'commands'
  | 'closeOnSelect'
  | 'onCommandError'
  | 'open'
  | 'defaultOpen'
  | 'onOpenChange'
>

/**
 * Manage palette execution, errors, and dialog state for custom rendering.
 */
function useExecution({
  commands,
  closeOnSelect = true,
  onCommandError,
  ...dialogOptions
}: UseCommandPaletteOptions) {
  const [controller] = useState(() => createDialogController())
  const input = useRef<HTMLInputElement>(null)
  const [failed, setFailed] = useState(false)
  const [pendingValue, setPending] = useState<string>()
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
    setPending(value)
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
      setPending(undefined)
    }
  }

  const onOpenChange: NonNullable<DialogOptions['onOpenChange']> = (open, details) => {
    dialogOptions.onOpenChange?.(open, details)
    if (!details.canceled) {
      session.current += 1
      if (open) {
        setFailed(false)
      }
    }
  }

  return {
    controller,
    input,
    pending: pendingValue !== undefined,
    pendingValue,
    failed,
    byValue,
    run,
    onOpenChange: onOpenChange as NonNullable<DialogOptions['onOpenChange']>,
  }
}

/** Shared behavior for a custom palette layout. */
export type CommandPaletteRootProps = UseCommandPaletteOptions & {
  /** Trigger, dialog and custom parts. */
  children: ReactNode
}

function Root({ children, ...options }: CommandPaletteRootProps) {
  const palette = useCommandPalette(options)

  return (
    <dialogParts.Root dialog={palette.dialog}>
      <Context.Provider value={palette}>{children}</Context.Provider>
    </dialogParts.Root>
  )
}

/** Manage dialog state, filtering, keyboard navigation, shortcuts and command execution. */
export function useCommandPalette(options: UseCommandPaletteOptions) {
  const { commands, shortcut, shortcuts, onShortcutsChange } = options
  const palette = useExecution(options)
  const dialog = usePaletteDialog({
    ...options,
    controller: palette.controller,
    onOpenChange: palette.onOpenChange,
  })

  const { open } = dialog
  const [query, update] = useState('')
  const [selected, highlight] = useState<string>()
  const listId = useId()
  function setQuery(next: string) {
    update(next)
    highlight(undefined)
  }

  useLayoutEffect(() => {
    if (!open) {
      setQuery('')
    }
  }, [open])

  const resolved = useMemo(
    () =>
      commands.map((command) =>
        shortcuts && Object.hasOwn(shortcuts, command.value)
          ? { ...command, shortcut: shortcuts[command.value] ?? undefined }
          : command,
      ),
    [commands, shortcuts],
  )

  const terms = query.toLocaleLowerCase().trim().split(/\s+/)
  const results = resolved.filter((command) => {
    const text = [command.label, command.value, ...(command.keywords ?? [])]
      .join(' ')
      .toLocaleLowerCase()

    return terms.every((term) => text.includes(term))
  })

  const enabled = results.filter((command) => !command.disabled)
  const activeCommand: PaletteCommand | undefined =
    enabled.find((command) => command.value === selected) ?? enabled.at(0)

  const bindings = usePaletteShortcuts({
    open,
    commands: resolved,
    shortcut,
    shortcuts,
    onShortcutsChange,
    palette,
  })

  const editing = bindings.editor.command
  async function run(value: string) {
    if (!editing) {
      await palette.run(value)
    }
  }

  const activeElement = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) {
      activeElement.current?.scrollIntoView?.({ block: 'nearest' })
    }
  }, [open, activeCommand?.value])

  function getInputProps(
    props: JSX.IntrinsicElements['input'] = {},
  ): JSX.IntrinsicElements['input'] & Record<`aria-${string}`, unknown> {
    return {
      ref: palette.input,
      'aria-label': 'Search commands',
      ...props,
      'aria-expanded': true,
      role: 'combobox',
      'aria-autocomplete': 'list',
      'aria-controls': listId,
      'aria-activedescendant': activeCommand
        ? listId + '-' + results.indexOf(activeCommand)
        : undefined,
      readOnly: !!editing || props.readOnly,
      value: query,
      onChange: (event) => {
        props.onChange?.(event)
        if (!event.defaultPrevented) {
          setQuery(event.currentTarget.value)
        }
      },
      onKeyDown: (event) => {
        props.onKeyDown?.(event)
        if (
          event.defaultPrevented ||
          event.isComposing ||
          !activeCommand ||
          editing ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey
        ) {
          return
        }

        if (event.key === 'Enter') {
          event.preventDefault()
          void run(activeCommand.value)
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault()

          const index = enabled.indexOf(activeCommand)

          highlight(
            enabled[
              (index + enabled.length + (event.key === 'ArrowDown' ? 1 : -1)) % enabled.length
            ].value,
          )
        }
      },
    }
  }

  function getItemProps(
    command: PaletteCommand,
    props: Container = {},
  ): JSX.IntrinsicElements['div'] & Record<`data-${string}`, unknown> {
    const active = activeCommand?.value === command.value

    return {
      ref: active ? activeElement : undefined,
      'aria-label': command.label,
      ...props,
      role: 'option',
      id: listId + '-' + results.findIndex((entry) => entry.value === command.value),
      'aria-selected': active,
      'aria-disabled': command.disabled,
      'data-disabled': command.disabled || undefined,
      'data-highlighted': active || undefined,
      onMouseMove: (event) => {
        props.onMouseMove?.(event)
        if (!event.defaultPrevented && !command.disabled) {
          highlight(command.value)
        }
      },
      onMouseDown: (event) => {
        props.onMouseDown?.(event)
        event.preventDefault()
      },
      onClick: (event) => {
        props.onClick?.(event)
        if (!event.defaultPrevented && !command.disabled) {
          void run(command.value)
        }
      },
    }
  }

  return {
    ...palette,
    open,
    query,
    setQuery,
    results,
    enabled,
    activeCommand,
    highlight,
    listId,
    handleKey: bindings.handleKey,
    editing,
    run,
    editor: bindings.editor,
    dialog,
    getInputProps,
    getItemProps,
    listProps: { id: listId, role: 'listbox' as const },
  }
}

const Context = createContext<ReturnType<typeof useCommandPalette> | null>(null)
function usePaletteState() {
  const state = useContext(Context)

  if (!state) {
    throw new Error('Command palette parts require CommandPalette.Root')
  }

  return state
}

/** Read selection, search and command execution inside CommandPalette.Root. */
export function useCommandPaletteContext() {
  return usePaletteState()
}

/** Shortcut editing shared by all controls under one CommandPalette.Root. */
export interface ShortcutEditor {
  /** Command selected for editing, independent of later search highlights. */
  command: PaletteCommand | undefined
  /** Whether the next key combination will be captured. */
  recording: boolean
  /** Captured shortcut awaiting confirmation. */
  draft: string | undefined
  /** Why the draft cannot be saved, including the conflicting command when known. */
  conflict: { message: string; command?: PaletteCommand } | undefined
  /** Why restoring the default would conflict with another binding. */
  resetConflict: ShortcutEditor['conflict']
  /** Whether the open palette accepts recording requests. */
  canRecord: boolean
  /** Whether the draft can be applied. */
  canSave: boolean
  /** Whether an override can be removed safely. */
  canReset: boolean
  /** Whether the command has a shortcut to remove. */
  canClear: boolean
  /** Begin recording for a command value, discarding any previous draft. */
  record(value: string): void
  /** Apply the validated draft through onShortcutsChange. */
  save(): void
  /** Restore the command's default shortcut. */
  reset(): void
  /** Explicitly disable this command's shortcut. */
  clear(): void
  /** Discard the draft without changing bindings. */
  cancel(): void
}

/** Build custom shortcut controls inside CommandPalette.Root. Content forwards hardware key events. */
export function useShortcutEditor(): ShortcutEditor {
  return usePaletteState().editor
}

function Content(props: ComponentProps<typeof dialogParts.Content>) {
  const { input, handleKey } = useCommandPaletteContext()

  return (
    <dialogParts.Content
      initialFocus={() => input.current}
      {...props}
      onKeyDown={(event) => {
        props.onKeyDown?.(event)
        if (!event.defaultPrevented) {
          handleKey(event.nativeEvent)
          if (event.nativeEvent.defaultPrevented) {
            event.preventDefault()
          }
        }
      }}
    />
  )
}

function Input(props: JSX.IntrinsicElements['input']) {
  const { getInputProps } = useCommandPaletteContext()

  return (
    <Rounded.input
      cornerRadius={props.className?.split(' ').includes(styles.input) ? 6 : 0}
      {...getInputProps(props)}
    />
  )
}

type Container = Omit<JSX.IntrinsicElements['div'], 'children'>
type Row = { command: PaletteCommand; active: boolean; pending: boolean }
function List({ children, ...props }: Container & { children: (row: Row) => ReactNode }) {
  const { results, listProps, activeCommand, pendingValue } = useCommandPaletteContext()

  return (
    <div {...props} {...listProps}>
      {results.map((command) => (
        <Fragment key={command.value}>
          {children({
            command,
            active: activeCommand === command,
            pending: pendingValue === command.value,
          })}
        </Fragment>
      ))}
    </div>
  )
}

const Current = createContext<PaletteCommand | null>(null)
function Item({
  command,
  children,
  ...props
}: Container & { command: PaletteCommand; children: ReactNode }) {
  const { getItemProps } = useCommandPaletteContext()

  return (
    <div {...getItemProps(command, props)}>
      <Current.Provider value={command}>{children}</Current.Provider>
    </div>
  )
}

function useCurrent() {
  const command = useContext(Current)

  if (!command) {
    throw new Error('Command details require CommandPalette.Item')
  }

  return command
}

function Icon() {
  return <>{useCurrent().icon}</>
}

function Label(props: JSX.IntrinsicElements['span']) {
  return <span {...props}>{useCurrent().label}</span>
}

function Description(props: JSX.IntrinsicElements['small']) {
  const text = useCurrent().description

  return text ? <small {...props}>{text}</small> : null
}

function Shortcut(props: JSX.IntrinsicElements['kbd']) {
  const text = useCurrent().shortcut

  return text ? <kbd {...props}>{text}</kbd> : null
}

function Empty(props: JSX.IntrinsicElements['div']) {
  return useCommandPaletteContext().results.length ? null : <div {...props} />
}

function Preview({
  children,
  ...props
}: Container & { children?: (command: PaletteCommand) => ReactNode }) {
  const { activeCommand } = useCommandPaletteContext()

  return activeCommand ? (
    <div {...props}>{children ? children(activeCommand) : activeCommand.description}</div>
  ) : null
}

function Footer(props: JSX.IntrinsicElements['footer']) {
  return <footer {...props} />
}

function Status({
  children,
  ...props
}: Container & { children?: (state: { count: number; pending: boolean }) => ReactNode }) {
  const { results, pending } = useCommandPaletteContext()
  const count = results.length

  return (
    <div {...props} role="status">
      {children
        ? children({ count, pending })
        : pending
          ? 'Running command…'
          : count + (count === 1 ? ' command' : ' commands')}
    </div>
  )
}

function Failure(props: JSX.IntrinsicElements['div']) {
  return useCommandPaletteContext().failed ? (
    <div role="alert" {...props}>
      {props.children ?? 'The command could not be completed.'}
    </div>
  ) : null
}

function DefaultShortcutEditor({ className }: { className?: string }) {
  const { activeCommand } = useCommandPaletteContext()
  const editor = useShortcutEditor()
  const { command, conflict, resetConflict, draft } = editor

  return (
    <div className={className}>
      {command ? (
        <>
          <span role="status">
            {command.label} ·{' '}
            {editor.recording
              ? 'Press a shortcut with Control or Command'
              : (draft ?? 'Choose an action')}
          </span>
          {conflict && <span role="alert">{conflict.message}</span>}
          {draft && (
            <button type="button" disabled={!editor.canSave} onClick={editor.save}>
              Save
            </button>
          )}
          {!editor.recording && (
            <button
              type="button"
              disabled={!editor.canRecord}
              onClick={() => editor.record(command.value)}
            >
              Record again
            </button>
          )}
          <button type="button" disabled={!editor.canClear} onClick={editor.clear}>
            Clear
          </button>
          {resetConflict && <span role="status">Cannot reset. {resetConflict.message}</span>}
          <button type="button" disabled={!editor.canReset} onClick={editor.reset}>
            Reset
          </button>
          <button type="button" onClick={editor.cancel}>
            Cancel
          </button>
        </>
      ) : (
        <button
          type="button"
          disabled={!editor.canRecord || !activeCommand}
          onClick={() => activeCommand && editor.record(activeCommand.value)}
        >
          Edit shortcut
        </button>
      )}
    </div>
  )
}

function DefaultPalette({
  title = 'Command palette',
  trigger = 'Open command palette',
  searchLabel = 'Search commands',
  emptyText = 'No commands found',
  renderCommand,
  className,
  classNames,
  unstyled,
  ...options
}: CommandPaletteProps) {
  const part = (name: CommandPalettePart, defaultClass?: string) =>
    cx(!unstyled && defaultClass, classNames?.[name])

  return (
    <Root {...options}>
      <dialogParts.Trigger className={part('trigger', styles.trigger)}>
        {trigger}
      </dialogParts.Trigger>
      <dialogParts.Backdrop className={part('backdrop', styles.backdrop)} />
      <Content className={cx(part('content', styles.content), className)}>
        <header className={part('header', styles.header)}>
          <dialogParts.Title className={part('title', styles.title)}>{title}</dialogParts.Title>
          <dialogParts.Close className={part('close', styles.trigger)}>Close</dialogParts.Close>
        </header>
        <div className={part('commands', styles.commands)}>
          <Input
            className={part('input', styles.input)}
            aria-label={searchLabel}
            placeholder={searchLabel}
          />
          <List className={part('list', styles.list)} aria-label={title}>
            {({ command, pending }) => (
              <Item command={command} className={part('item', styles.item)}>
                {renderCommand ? (
                  renderCommand(command, pending)
                ) : (
                  <>
                    <Icon />
                    <span className={part('label', styles.label)}>
                      <Label />
                      <Description />
                    </span>
                    <Shortcut className={part('shortcut', styles.shortcut)} />
                  </>
                )}
              </Item>
            )}
          </List>
          <DefaultStatus part={part} />
          <Empty className={part('empty', styles.empty)}>{emptyText}</Empty>
        </div>
        <Failure className={part('error')} />
        {options.onShortcutsChange && (
          <Footer className={part('footer')}>
            <DefaultShortcutEditor className={part('editor', styles.editor)} />
          </Footer>
        )}
      </Content>
    </Root>
  )
}

function DefaultStatus({
  part,
}: {
  part: (name: CommandPalettePart, defaultClass?: string) => string
}) {
  const { pending } = useCommandPaletteContext()

  return <Status className={part('status', pending ? styles.empty : styles.announcement)} />
}

/**
 * Search and run commands with the default dialog or compose a layout inside Root.
 * @featured
 */
export const CommandPalette = Object.assign(DefaultPalette, {
  /** Share dialog, search, keyboard and execution state. */
  Root,
  /** Open the palette. */
  Trigger: dialogParts.Trigger,
  /** Dismiss on an outside press. */
  Backdrop: dialogParts.Backdrop,
  /** Contain focus and handle dialog keys. */
  Content,
  /** Name the dialog. */
  Title: dialogParts.Title,
  /** Request dismissal. */
  Close: dialogParts.Close,
  /** Filter commands and navigate results. */
  Input,
  /** Render one row per matching command. */
  List,
  /** Select and execute a result. */
  Item,
  /** Display the command icon. */
  Icon,
  /** Display the command label. */
  Label,
  /** Display the command description when present. */
  Description,
  /** Display the effective shortcut. */
  Shortcut,
  /** Render when there are no matches. */
  Empty,
  /** Show details of the active command. */
  Preview,
  /** Announce result counts and progress. */
  Status,
  /** Render when execution fails. */
  Error: Failure,
  /** Group secondary actions outside the listbox. */
  Footer,
})
