import { TweakEditor } from '../workspace/LiveTweaks.js'
import { wordFilter } from '../ui/wordFilter.js'
import { focusSearch, handleSearchKey } from '../ui/focusSearch.js'
import {
  Component,
  Fragment,
  createElement,
  useEffect,
  useMemo,
  useRef,
  useLayoutEffect,
  useState,
  type ComponentType,
  type ReactNode,
  type Ref,
} from 'react'

import { createTweakStore, TweakProvider, type TweakStore } from 'onyxia/tweaks'
import { Focus } from 'one/ui'
import { TextInput } from 'onyxia/controls'
import { listAppCommands } from 'onyxia/app-commands'
import { subscribeConsole } from '../bridge/console.js'
import { StyleCallDetails } from '../ui/StyleCallDetails.js'
import { captureStyleCalls } from '../style-calls.js'
import { cx } from 'onyxia/cx'
import { ProjectBar } from '../ui/Chrome.js'
import { Choice } from '../ui/Choice.js'
import { Icon } from '../ui/Icon.js'
import { EditorRow, GrowingText } from '../ui/Editors.js'
import styles from '../ui/devtools.module.css'
import { displayCommands } from '../workspace/action-input.js'
import { PreviewCommand } from './PreviewCommand.js'
import { PreviewContext } from './index.js'

type Entry = {
  id: string
  groupId: string
  group: string
  name: string
  source: string
  line: number
  exportName: string
  load: () => Promise<Record<string, unknown>>
}

type Props = {
  onKeepOnTopChange?: (pinned: boolean) => void
  Setup: ComponentType<{ children?: ReactNode }>
  endpoint: string
  previews: Entry[]
}

type Example = ComponentType & {
  preview?: {
    Component: ComponentType<Record<string, unknown>>
    props: Record<string, unknown>
    options?: Record<string, readonly (string | number)[]>
  }
}

type BoundaryProps = { children: ReactNode; inputs: Record<string, unknown> }

function previewError(error: unknown, fallback: string) {
  if (error instanceof Error) {
    return (error.name === 'Error' ? error.message.trim() : String(error)) || fallback
  }

  return typeof error === 'string' && error.trim() ? error.trim() : fallback
}

function PreviewFailure({ message }: { message: string }) {
  return (
    <div role="alert" className={styles.previewFailure}>
      <Icon name="error" size={16} />
      <span>{message}</span>
    </div>
  )
}

class Boundary extends Component<BoundaryProps> {
  state = { message: '', inputs: this.props.inputs }

  // Retry a failed render after a prop edit. Remounting on every edit would lose component state.
  static getDerivedStateFromProps({ inputs }: BoundaryProps, previous: Boundary['state']) {
    return inputs === previous.inputs ? null : { inputs, message: '' }
  }

  static getDerivedStateFromError(error: unknown) {
    return { message: previewError(error, 'Could not render this preview.') }
  }

  render() {
    return this.state.message ? (
      <PreviewFailure message={this.state.message} />
    ) : (
      this.props.children
    )
  }
}

function editable(value: unknown): value is string | number | boolean {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
}

// An export can change its props or available choices without changing its ID.
function compatibleEdits(edits: Record<string, unknown>, meta: Example['preview']) {
  if (!meta) {
    return {}
  }

  const next: Record<string, unknown> = {}

  for (const [name, value] of Object.entries(edits)) {
    const options = meta.options?.[name]

    if (
      Object.hasOwn(meta.props, name) &&
      (options
        ? options.some((option) => option === value)
        : typeof meta.props[name] === typeof value)
    ) {
      next[name] = value
    }
  }

  return next
}

function Field({
  name,
  value,
  change,
  dirty,
  revert,
  options,
  min,
  max,
  step,
}: {
  name: string
  dirty: boolean
  revert: () => void
  value: unknown
  change: (v: string | number | boolean) => void
  options?: readonly (string | number)[]
  min?: number
  max?: number
  step?: number
}) {
  if (!editable(value)) {
    return null
  }

  if (!options && typeof value === 'boolean') {
    return <EditorRow {...{ name, value, dirty, change, revert }} />
  }

  // The menu can quote empty strings and distinguish text from a number like 2.
  const inlineChoices =
    options?.length === 2 &&
    String(options[0]) !== String(options[1]) &&
    options.every((item) => String(item).trim() && String(item).length <= 5)

  return (
    <div className={cx(styles.editorRow, dirty && styles.dirty)}>
      <span className={styles.fill}>{name}</span>
      <div className={styles.editorValue}>
        {inlineChoices ? (
          options.map((item) => (
            <button
              key={typeof item + item}
              className={cx(styles.button, styles.fill, item === value && styles.projectPinned)}
              aria-label={name + ' ' + item}
              aria-pressed={item === value}
              onClick={() => change(item)}
            >
              {item}
            </button>
          ))
        ) : options ? (
          <Choice label={name} value={value} options={options} onChange={change} />
        ) : typeof value === 'string' ? (
          <GrowingText aria-label={name} value={value} onValueChange={change} />
        ) : (
          <NumberField
            name={name}
            value={Number(value)}
            change={change}
            min={min}
            max={max}
            step={step}
          />
        )}
      </div>
      <button
        className={cx(styles.button, styles.iconButton, styles.revert)}
        aria-label={'Revert ' + name}
        disabled={!dirty}
        onClick={revert}
      >
        <Icon name="revert" />
      </button>
    </div>
  )
}

function Tweaks({ store }: { store: TweakStore }) {
  const [entries, set] = useState(() => store.entries())

  useEffect(() => {
    const update = () => set(store.entries())

    update()
    return store.subscribe(update)
  }, [store])

  return (
    <>
      {entries.length > 0 && (
        <h2 data-testid="preview-heading-tweaks" className={styles.heading}>
          Tweaks
        </h2>
      )}
      {entries.map((tweak) => {
        const { id, name, value, override, input } = tweak

        if (
          input.type === 'color' ||
          input.type === 'xy' ||
          input.type === 'easing' ||
          input.type === 'spring'
        ) {
          return (
            <TweakEditor
              key={id}
              tweak={tweak}
              visible
              pending={false}
              set={async (next) => store.set(id, next)}
              revert={async () => {
                store.revert(id)
                return true
              }}
            />
          )
        }

        return (
          <Field
            key={id}
            name={name}
            value={override ?? value}
            dirty={override !== null}
            revert={() => store.revert(id)}
            change={(v) => store.set(id, v)}
            {...input}
          />
        )
      })}
    </>
  )
}

type PreviewAction = {
  run(): void
  pending?: boolean
  error?: string
}

function Card({
  ref,
  entry,
  Setup,
  width,
  height,
  dark,
  single,
  selected,
  select,
  inspect,
}: {
  ref?: Ref<HTMLElement>
  entry: Entry
  Setup: Props['Setup']
  width: number
  height: number
  dark: boolean
  single: boolean
  selected: boolean
  select: () => void
  inspect: (content: ReactNode) => void
}) {
  const [store] = useState(createTweakStore)
  const [loaded, setLoaded] = useState<{ Example: Example } | { error: string }>()
  const Example = loaded && 'Example' in loaded ? loaded.Example : undefined
  const error = loaded && 'error' in loaded ? loaded.error : undefined
  const [edits, edit] = useState<Record<string, unknown>>({})
  const [logs, setLogs] = useState<string[]>([])
  const [actions, setActions] = useState(new Map<string, PreviewAction>())
  const readStyles = useMemo(() => (single ? captureStyleCalls(4096) : () => []), [single])
  const [commandRuns, setCommandRuns] = useState(0)
  const [commands, setCommands] = useState<ReturnType<typeof displayCommands>>([])
  const scope = useMemo(
    () => ({
      log: (line: string) => setLogs((prev) => [...prev.slice(-29), line]),
      register(name: string, run: () => void) {
        function update(action?: PreviewAction) {
          setActions((previous) => {
            // An effect can replace the handler before a prior run settles.
            if (previous.get(name)?.run !== invoke) {
              return previous
            }

            const next = new Map(previous)

            if (action) {
              return next.set(name, action)
            }

            next.delete(name)
            return next
          })
        }

        async function invoke() {
          try {
            const result: unknown = run()

            if (result !== undefined) {
              update({ run: invoke, pending: true })
              await result
            }

            update({ run: invoke })
          } catch (error) {
            update({
              run: invoke,
              error: (error instanceof Error && error.message) || 'Could not run ' + name + '.',
            })
          }
        }

        setActions((prev) => new Map(prev).set(name, { run: invoke }))
        return () => update()
      },
    }),
    [],
  )

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const module = await entry.load()
        const item = module[entry.exportName]

        if (!item) {
          throw new Error('Missing export “' + entry.exportName + '”')
        }

        if (active) {
          const Example = item as Example

          edit((current) => compatibleEdits(current, Example.preview))
          setLoaded({ Example })
        }
      } catch (error) {
        if (active) {
          setLoaded({ error: previewError(error, 'Could not load ' + entry.exportName + '.') })
        }
      }
    }

    void load()

    return () => {
      active = false
    }
  }, [entry])

  useEffect(() => {
    if (!single) {
      return
    }

    return subscribeConsole((e) => scope.log(e.line))
  }, [single, scope])

  useEffect(() => {
    if (!single) {
      return
    }

    let previous = ''
    function refresh() {
      const next = listAppCommands()
      const signature = JSON.stringify([next, readStyles()])

      if (signature !== previous) {
        previous = signature
        setCommands(displayCommands(next))
      }
    }

    // Read availability after React commits the effects of a command or a new example.
    if (Example) {
      refresh()
    }

    const timer = setInterval(refresh, 1000)

    return () => clearInterval(timer)
  }, [single, Example, commandRuns, readStyles])

  const meta = Example?.preview
  // Preserve edits through a transient missing export, but never render them without its schema.
  const props = useMemo(() => (meta ? { ...meta.props, ...edits } : {}), [meta, edits])
  const content = useMemo(
    () =>
      Example ? (
        <Setup>{meta ? createElement(meta.Component, props) : <Example />}</Setup>
      ) : (
        !error && 'Loading…'
      ),
    [Example, Setup, meta, props, error],
  )

  // Keep controls outside the scrolling canvas. Only the selected card publishes its editors.
  useLayoutEffect(() => {
    if (!selected) {
      return
    }

    const fields = Object.entries(props).filter(([, value]) => editable(value))
    const calls = readStyles()

    inspect(
      <div key={entry.id} className={styles.previewControls} data-choice-boundary="">
        {fields.length > 0 && (
          <h2 data-testid="preview-heading-props" className={styles.heading}>
            Props
          </h2>
        )}
        {fields.map(([key, value]) => (
          <Field
            key={key}
            name={key}
            value={value}
            dirty={!Object.is(meta?.props[key], value)}
            revert={() =>
              edit((current) => {
                const next = { ...current }

                delete next[key]
                return next
              })
            }
            options={meta?.options?.[key]}
            change={(v) => edit({ ...edits, [key]: v })}
          />
        ))}
        <Tweaks store={store} />

        {(actions.size > 0 || (single && commands.length > 0)) && (
          <h2 data-testid="preview-heading-actions" className={styles.heading}>
            Actions
          </h2>
        )}
        {[...actions].map(([name, { run, pending, error }]) => (
          <Fragment key={name}>
            <button
              className={styles.button}
              aria-disabled={pending}
              onClick={pending ? undefined : run}
            >
              <Icon name={pending ? 'clock' : 'play'} />
              {pending ? 'Running ' + name + '…' : name}
            </button>
            {error && (
              <span role="alert" className={styles.error}>
                {error}
              </span>
            )}
          </Fragment>
        ))}
        {single &&
          commands.map((command) => (
            <PreviewCommand
              key={command.editorKey}
              action={command}
              onResult={(line) => {
                scope.log(line)
                setCommandRuns((runs) => runs + 1)
              }}
            />
          ))}
        {logs.length > 0 && (
          <div className={cx(styles.inline, styles.previewLogHeader)}>
            <h2 data-testid="preview-heading-logs" className={cx(styles.heading, styles.fill)}>
              Logs
            </h2>
            <button
              type="button"
              className={cx(styles.button, styles.iconButton)}
              aria-label="Clear logs"
              onClick={() => setLogs([])}
            >
              <Icon name="clear" />
            </button>
          </div>
        )}
        {logs.map((line, i) => (
          <code className={styles.previewLog} key={i}>
            {line}
          </code>
        ))}
        {calls.length > 0 && <h2 className={styles.heading}>Styles · window</h2>}
        {calls.map((call) => (
          <StyleCallDetails key={call.location} call={call} testId="preview-style-call" />
        ))}
      </div>,
    )

    return () => inspect(null)
  }, [
    selected,
    inspect,
    entry,
    meta,
    props,
    edits,
    store,
    actions,
    single,
    commands,
    logs,
    scope,
    readStyles,
  ])

  return (
    <section
      ref={ref}
      data-testid={entry.id}
      className={styles.previewCard}
      onClickCapture={select}
      onFocus={select}
    >
      {!single && (
        <button
          className={cx(styles.button, styles.previewCaption)}
          aria-label={'Inspect ' + entry.name}
          aria-pressed={selected}
          onClick={select}
        >
          {entry.name}
        </button>
      )}
      <div
        className={cx(styles.previewFrame, !single && selected && styles.previewSelected)}
        role="group"
        aria-label={`${entry.name}, ${width} by ${height}, ${dark ? 'dark' : 'light'}`}
        style={{
          width,
          height,
          colorScheme: dark ? 'dark' : 'light',
          backgroundColor: dark ? '#17191f' : '#fff',
          color: dark ? 'white' : '#15161a',
        }}
      >
        {error && <PreviewFailure message={error} />}
        <Boundary inputs={props}>
          <PreviewContext.Provider value={scope}>
            <TweakProvider store={store}>{content}</TweakProvider>
          </PreviewContext.Provider>
        </Boundary>
      </div>
    </section>
  )
}

export function PreviewWindow({ previews, Setup, endpoint, onKeepOnTopChange }: Props) {
  const [inspector, inspect] = useState<ReactNode>(null)
  const [focused, focus] = useState('')
  const [host, setHost] = useState<{ query: string; status: 'pending' | 'failed' }>()
  const [query, search] = useState('')
  const firstResult = useRef<HTMLButtonElement | null>(null)
  const selectedResult = useRef<HTMLButtonElement | null>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const [selection, select] = useState<{ example: string } | { group: string }>()
  const selectedCard = useRef<HTMLElement>(null)
  const [revisions, setRevisions] = useState(() => new Map<string, number>())
  const [dark, theme] = useState(false)
  const [customWidth, resize] = useState<number>()
  const [height, resizeHeight] = useState(320)
  const [fit, setFit] = useState(true)
  const [available, measure] = useState(0)
  const stage = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!fit || !stage.current || typeof ResizeObserver === 'undefined') {
      return
    }

    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        measure(entry.contentRect.width)
      }
    })

    observer.observe(stage.current)
    return () => observer.disconnect()
  }, [fit])

  const groups = new Map<string, Entry[]>()
  const groupSizes = new Map<string, number>()
  const groupIds = new Map<string, Set<string>>()

  const matchesQuery = wordFilter(query)

  for (const item of previews) {
    const ids = groupIds.get(item.group) ?? new Set<string>()

    groupSizes.set(item.groupId, (groupSizes.get(item.groupId) ?? 0) + 1)
    ids.add(item.groupId)
    groupIds.set(item.group, ids)

    if (
      !matchesQuery(
        item.groupId,
        item.group,
        item.name,
        item.exportName,
        item.source + ':' + item.line,
      )
    ) {
      continue
    }

    const list = groups.get(item.groupId) ?? []

    list.push(item)
    groups.set(item.groupId, list)
  }

  const first = groups.values().next().value?.[0]

  function openExample(item: Entry) {
    select({ example: item.id })
    focus(item.id)
  }

  const comparing = selection && 'group' in selection ? selection.group : undefined
  const chosen = previews.filter((entry) =>
    selection && 'example' in selection
      ? entry.id === selection.example
      : entry.groupId === comparing,
  )

  const visible = chosen.length ? chosen : previews.slice(0, 1)

  // Two comparison frames fit the standard window until a width is chosen.
  const requestedWidth = customWidth ?? (visible.length > 1 ? 300 : 480)
  // Resize the actual viewport so native control hit areas follow the fitted content.
  const width =
    fit && available > 2 ? Math.min(requestedWidth, Math.floor(available) - 2) : requestedWidth

  const active = visible.find((e) => e.id === focused) ?? visible[0]

  // Clearing a filter can put the selection many rows below the search results.
  useLayoutEffect(() => {
    if (!query) {
      selectedResult.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }, [query, selection])

  // Reveal the requested card on navigation, without moving a canvas during a click inside it.
  useLayoutEffect(() => {
    if (selection && 'group' in selection) {
      selectedCard.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }, [selection])

  function reset(items: Entry[]) {
    setRevisions((current) => {
      const next = new Map(current)

      for (const { id } of items) {
        next.set(id, (current.get(id) ?? 0) + 1)
      }

      return next
    })
  }

  const source = active && 'source=' + encodeURIComponent(active.source)
  const busy = host?.status === 'pending'
  const reloading = busy && host.query === 'reload'
  const opening = busy && host.query === source

  // A response for an earlier selection must not overwrite the next source request.
  useEffect(() => {
    setHost((current) => (current?.query === 'reload' ? current : undefined))
  }, [source])

  async function request(query: string) {
    const operation = { query, status: 'pending' } as const

    setHost(operation)
    try {
      const response = await fetch(endpoint + '?' + query, { method: 'POST' })

      if (!response.ok) {
        throw Error('Preview request failed')
      }

      if (query === 'reload') {
        reset(previews)
      }

      setHost((current) => (current === operation ? undefined : current))
    } catch {
      setHost((current) => (current === operation ? { query, status: 'failed' } : current))
    }
  }

  return (
    <main
      className={styles.previewShell}
      onKeyDown={(event) => focusSearch(event, searchInput.current)}
    >
      <ProjectBar onKeepOnTopChange={onKeepOnTopChange}>
        {previews.length > 0 && (
          <div className={cx(styles.inline, styles.previewSearch)}>
            <input
              ref={searchInput}
              className={cx(styles.input, styles.fill)}
              aria-label="Search"
              placeholder="Search components"
              value={query}
              onChange={(event) => search(event.currentTarget.value)}
              onKeyDown={(event) => {
                handleSearchKey(event, query, {
                  clear: () => search(''),
                  openFirst: first && (() => openExample(first)),
                  firstResult: () => firstResult.current,
                })
              }}
            />
            {query && (
              <button
                className={cx(styles.button, styles.iconButton)}
                aria-label="Clear search"
                onClick={() => {
                  search('')
                  searchInput.current?.focus()
                }}
              >
                <Icon name="clear" />
              </button>
            )}
          </div>
        )}
        <span className={styles.fill} role="status">
          {host?.status === 'failed' &&
            (host.query === 'reload' ? 'Reload failed' : 'Cannot open source')}
        </span>
        <button className={styles.button} disabled={!active} onClick={() => reset(visible)}>
          <Icon name="revert" />
          {visible.length > 1 ? 'Reset all' : 'Reset'}
        </button>
        <button
          className={styles.button}
          disabled={opening}
          aria-disabled={reloading || undefined}
          onClick={busy ? undefined : () => void request('reload')}
        >
          <Icon name={reloading ? 'clock' : 'refresh'} />
          <span>{reloading ? 'Reloading…' : 'Reload'}</span>
        </button>
      </ProjectBar>
      <div className={styles.previewBody}>
        <Focus.Group
          orientation="vertical"
          loop={false}
          render={<nav aria-label="Components" className={styles.previewNav} />}
        >
          {[...groups].map(([id, list]) => (
            <section key={id} className={styles.previewGroup}>
              {groupSizes.get(id) === 1 ? (
                <h2 className={styles.previewGroupName}>{list[0].group}</h2>
              ) : (
                <Focus.Item
                  render={
                    <button
                      className={cx(styles.button, styles.previewItem, styles.previewGroupButton)}
                      ref={comparing === id ? selectedResult : undefined}
                      aria-pressed={comparing === id}
                      onClick={() => {
                        select({ group: id })
                        focus(list.includes(active) ? active.id : list[0].id)
                      }}
                    >
                      <Icon name="compare" />
                      <span>{list[0].group} · Compare</span>
                    </button>
                  }
                />
              )}
              {id.includes('/') && groupIds.get(list[0].group)?.size !== 1 && (
                <small className={styles.meta}>{id.slice(0, id.lastIndexOf('/'))}</small>
              )}
              {list.map((item) => (
                <Focus.Item
                  key={item.id}
                  render={
                    <button
                      className={cx(styles.button, styles.previewItem, styles.previewChild)}
                      ref={(button) => {
                        if (item === first) {
                          firstResult.current = button
                        }

                        if (active === item && visible.length === 1) {
                          selectedResult.current = button
                        }
                      }}
                      aria-pressed={active === item && visible.length === 1}
                      onClick={() => openExample(item)}
                    >
                      {item.name}
                    </button>
                  }
                />
              ))}
            </section>
          ))}
          {previews.length > 0 && !groups.size && (
            <span role="status" className={styles.empty}>
              No matching previews
            </span>
          )}
        </Focus.Group>
        <div className={styles.previewStage} ref={stage}>
          {visible.map((entry) => (
            <Card
              key={entry.id + ':' + (revisions.get(entry.id) ?? 0)}
              {...{ entry, Setup, width, height, dark, inspect }}
              single={visible.length === 1}
              ref={active === entry ? selectedCard : undefined}
              selected={active === entry}
              select={() => focus(entry.id)}
            />
          ))}
          {!active && <span className={styles.empty}>Add a .preview.tsx file to get started.</span>}
        </div>
        <aside className={styles.previewInspector} aria-label="Inspector">
          <header className={styles.projectBar}>
            <span className={cx(styles.previewTitle, styles.fill)}>
              {active ? active.group + ' / ' + active.name : 'Inspector'}
            </span>
            {active && visible.length > 1 && (
              <button
                className={styles.button}
                aria-label={'Reset ' + active.name}
                onClick={() => reset([active])}
              >
                <Icon name="revert" /> Reset
              </button>
            )}
          </header>
          {inspector}
        </aside>
      </div>
      <footer className={cx(styles.inline, styles.previewFooter)}>
        {['Light', 'Dark'].map((name) => (
          <button
            key={name}
            aria-label={name}
            className={cx(
              styles.button,
              styles.iconButton,
              dark === (name === 'Dark') && styles.projectPinned,
            )}
            aria-pressed={dark === (name === 'Dark')}
            onClick={() => theme(name === 'Dark')}
          >
            <Icon name={name === 'Dark' ? 'moon' : 'sun'} size={16} />
          </button>
        ))}
        <NumberField
          dimension
          min={1}
          name="Width"
          value={width}
          change={(next) => {
            setFit(false)
            resize(next)
          }}
        />
        <NumberField dimension min={1} name="Height" value={height} change={resizeHeight} />
        <button
          className={cx(styles.button, fit && styles.projectPinned)}
          aria-pressed={fit}
          disabled={!active}
          onClick={() => setFit(!fit)}
        >
          <Icon name="fitWidth" />
          <span>Fit width</span>
        </button>
        <span className={cx(styles.meta, styles.fill, styles.previewPath)}>
          {active && active.source + ':' + active.line}
        </span>
        <button
          className={styles.button}
          disabled={!source || reloading}
          aria-disabled={opening || undefined}
          onClick={busy || !source ? undefined : () => void request(source)}
        >
          <Icon name={opening ? 'clock' : 'code'} />
          <span>{opening ? 'Opening…' : 'Open source'}</span>
        </button>
      </footer>
    </main>
  )
}

function NumberField({
  name,
  value,
  change,
  dimension,
  min,
  max,
  step,
}: {
  name: string
  value: number
  change: (value: number) => void
  dimension?: boolean
  min?: number
  max?: number
  step?: number
}) {
  const [draft, setDraft] = useState<string>()

  return (
    <TextInput
      data-testid={dimension ? undefined : 'preview-field-' + name}
      className={styles.input}
      label={dimension ? name : undefined}
      classNames={{ field: dimension ? styles.dimension : styles.fill, label: styles.meta }}
      aria-label={name}
      type="number"
      min={min}
      max={max}
      step={step}
      value={draft ?? String(value)}
      onValueChange={(text) => {
        const next = Number(text)

        setDraft(text)
        if (!text.trim() || !Number.isFinite(next) || (dimension && next < 1)) {
          return
        }

        change(Math.max(min ?? -Infinity, Math.min(max ?? Infinity, next)))
      }}
      onBlur={() => setDraft(undefined)}
      onKeyDown={(event) => {
        if (!event.nativeEvent.isComposing && (event.key === 'Enter' || event.key === 'Escape')) {
          setDraft(undefined)
        }
      }}
    />
  )
}
