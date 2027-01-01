import {
  Component,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react'

import { createTweakStore, TweakProvider } from 'onyxia/tweaks'
import { PreviewContext } from './index.js'
import type { PreviewWindow } from './Window.js'
import type { resolveTarget } from './open.js'
import styles from '../ui/devtools.module.css'
import { Icon } from '../ui/Icon.js'

type Catalog = Pick<Parameters<typeof PreviewWindow>[0], 'Setup' | 'previews'>
type Props = { load: () => Promise<Catalog>; endpoint: string }
type Target = ReturnType<typeof resolveTarget> & { id: string }
type Details = { actions: string[]; logs: string[]; parts: string[] }
type Event =
  | { kind: 'ready' | 'active' }
  | { kind: 'error'; error: string }
  | { kind: 'details'; details: Details }

function send(event: Event) {
  window.parent.postMessage(event, location.origin)
}

class Boundary extends Component<{ children: ReactNode }> {
  state = { error: '' }
  static getDerivedStateFromError(error: unknown) {
    return { error: String(error) }
  }
  componentDidCatch(error: Error) {
    send({ kind: 'error', error: String(error) })
  }
  render() {
    return this.state.error ? <p role="alert">{this.state.error}</p> : this.props.children
  }
}

function Mounted() {
  useEffect(() => send({ kind: 'ready' }), [])
  return null
}

function Canvas({ load, id }: { load: Props['load']; id: string }) {
  const [content, set] = useState<ReactNode>(null)
  const [store] = useState(createTweakStore)
  const actions = useMemo(() => new Map<string, () => void>(), [])
  const [logs, log] = useState<string[]>([])
  const [names, list] = useState<string[]>([])
  const scope = useMemo(
    () => ({
      log: (message: string) => log((previous) => [...previous.slice(-29), message]),
      register(name: string, run: () => void) {
        actions.set(name, run)
        list([...actions.keys()])
        return () => {
          if (actions.get(name) === run) {
            actions.delete(name)
            list([...actions.keys()])
          }
        }
      },
    }),
    [actions],
  )

  useEffect(() => {
    let active = true
    async function mount() {
      const { Setup, previews } = await load()
      const entry = previews.find((p) => p.id === id)

      if (!entry) {
        throw Error('Missing preview ' + id)
      }

      const Example = (await entry.load())[entry.exportName] as ComponentType

      if (!Example) {
        throw Error('Missing export ' + entry.exportName)
      }

      if (active) {
        set(
          <Setup>
            <Example />
            <Mounted />
          </Setup>,
        )
      }
    }

    void mount().catch((error) => {
      if (!active) {
        return
      }

      send({ kind: 'error', error: String(error) })
      set(<p role="alert">{String(error)}</p>)
    })

    return () => {
      active = false
    }
  }, [id, load])

  useEffect(() => {
    const notify = () => send({ kind: 'active' })
    let marked: Element[] = []
    function clear() {
      for (const el of marked) {
        el.classList.remove(styles.mockupHighlight)
      }

      marked = []
    }

    function receive(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== window.parent) {
        return
      }

      const data = event.data

      if (data?.kind === 'theme') {
        document.documentElement.style.colorScheme = data.dark ? 'dark' : 'light'
      }

      if (data?.kind === 'highlight') {
        clear()
        if (data.name) {
          marked = Array.from(document.querySelectorAll('[data-preview-component]')).filter(
            (el) => el.getAttribute('data-preview-component') === data.name,
          )

          for (const el of marked) {
            el.classList.add(styles.mockupHighlight)
          }
        }
      }

      if (data?.kind === 'run') {
        try {
          actions.get(data.name)?.()
        } catch (error) {
          scope.log(String(error))
        }
      }
    }

    window.addEventListener('message', receive)
    window.addEventListener('pointerdown', notify, true)
    window.addEventListener('focusin', notify)
    return () => {
      window.removeEventListener('message', receive)
      clear()
      window.removeEventListener('pointerdown', notify, true)
      window.removeEventListener('focusin', notify)
    }
  }, [actions, scope])

  useEffect(() => {
    function update() {
      const parts = [
        ...new Set(
          Array.from(document.querySelectorAll('[data-preview-component]'), (el) =>
            el.getAttribute('data-preview-component')!,
          ),
        ),
      ]

      send({ kind: 'details', details: { actions: names, logs, parts } })
    }

    update()

    const observer = new MutationObserver(update)

    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributeFilter: ['data-preview-component'],
    })

    return () => observer.disconnect()
  }, [names, logs])

  return (
    <Boundary>
      <PreviewContext.Provider value={scope}>
        <TweakProvider store={store}>{content}</TweakProvider>
      </PreviewContext.Provider>
    </Boundary>
  )
}

function label(name: string) {
  return name.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
}

function Comparison({ target, endpoint }: { target: Target; endpoint: string }) {
  const [single, select] = useState(target.selected)
  const [active, focus] = useState(target.selected ?? target.names[0])
  const [inspecting, inspect] = useState(false)
  const [dark, theme] = useState(false)
  const [width, resize] = useState(374)
  const [height, resizeHeight] = useState(574)
  const [revisions, reset] = useState<Record<string, number>>({})
  const [details, update] = useState<Record<string, Details>>({})
  const [error, fail] = useState('')
  const frames = useRef(new Map<string, HTMLIFrameElement>())
  const pending = useRef(new Set(target.selected ? [target.selected] : target.names))
  const info = details[active]
  const [part, highlight] = useState('')

  useEffect(() => {
    const frame = frames.current.get(active)?.contentWindow

    if (!frame || !inspecting || !part || !info?.parts.includes(part)) {
      return
    }

    frame.postMessage({ kind: 'highlight', name: part }, location.origin)
    return () => frame.postMessage({ kind: 'highlight' }, location.origin)
  }, [part, active, inspecting, info])

  useEffect(() => highlight(''), [active, inspecting])

  function applyTheme(frame: HTMLIFrameElement) {
    frame.contentWindow?.postMessage({ kind: 'theme', dark }, location.origin)
  }

  useEffect(() => {
    for (const frame of frames.current.values()) {
      applyTheme(frame)
    }
  }, [dark])

  useEffect(() => {
    function receive(event: MessageEvent<Event>) {
      if (event.origin !== location.origin) {
        return
      }

      const entry = [...frames.current].find(([, frame]) => frame.contentWindow === event.source)

      if (!entry) {
        return
      }

      const [name, frame] = entry
      const data = event.data

      if (data?.kind === 'active') {
        focus(name)
      }

      if (
        data?.kind === 'details' &&
        Array.isArray(data.details?.parts) &&
        Array.isArray(data.details?.logs) &&
        Array.isArray(data.details?.actions)
      ) {
        update((prev) => ({ ...prev, [name]: data.details }))
      }

      if (data?.kind === 'ready' || data?.kind === 'error') {
        applyTheme(frame)

        const error = data.kind === 'error' ? data.error : ''

        if (error) {
          fail(error)
        }

        if (!pending.current.delete(name) || (!error && pending.current.size)) {
          return
        }

        pending.current.clear()
        void fetch(endpoint + '?mounted=' + target.id, { method: 'POST', body: error }).catch(() =>
          fail('Could not confirm preview'),
        )
      }
    }

    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [target, endpoint, dark])

  function resetFrames(names: string[]) {
    fail('')

    const next = { ...revisions }
    const cleared = { ...details }

    for (const name of names) {
      next[name] = (next[name] ?? 0) + 1
      delete cleared[name]
    }

    reset(next)
    update(cleared)
  }

  const button = (selected: boolean) => styles.button + (selected ? ' ' + styles.projectPinned : '')

  return (
    <main className={styles.previewShell}>
      <header className={styles.mockupBar}>
        <strong>Mockups / {target.group.split('/').pop()}</strong>
        <div className={styles.mockupModes}>
          {target.names.length > 1 && (
            <button
              className={button(!single)}
              aria-pressed={!single}
              onClick={() => select(undefined)}
            >
              Compare
            </button>
          )}
          {target.names.map((name) => (
            <button
              key={name}
              className={button(single === name)}
              aria-pressed={single === name}
              onClick={() => {
                select(name)
                focus(name)
              }}
            >
              {label(name)}
            </button>
          ))}
        </div>
        <div className={styles.inline}>
          <button className={styles.button} onClick={() => resetFrames(target.names)}>
            <Icon name="revert" /> Reset all
          </button>
          <button
            className={button(inspecting)}
            aria-pressed={inspecting}
            onClick={() => inspect(!inspecting)}
          >
            <Icon name="pick" /> Inspect
          </button>
        </div>
      </header>
      {error && <div role="alert">{error}</div>}
      <div className={styles.previewBody}>
        <div className={styles.mockupStage}>
          {target.names.map((name) => {
            // A targeted open must not run siblings until the user explicitly visits them.
            if (single && single !== name && !frames.current.has(name)) {
              return null
            }

            return (
              <section key={name} hidden={!!single && single !== name}>
                <div className={styles.mockupTitle}>
                  <button className={button(active === name)} onClick={() => focus(name)}>
                    {label(name)}
                  </button>
                  <button
                    aria-label={'Reset ' + name}
                    className={styles.button}
                    onClick={() => resetFrames([name])}
                  >
                    <Icon name="revert" />
                  </button>
                </div>
                <iframe
                  key={revisions[name] ?? 0}
                  className={styles.mockupFrame}
                  ref={(frame) => {
                    if (frame) {
                      frames.current.set(name, frame)
                    } else {
                      frames.current.delete(name)
                    }
                  }}
                  title={name}
                  width={width}
                  height={height}
                  src={'/?canvas=' + encodeURIComponent(target.group + '#' + name)}
                  style={{ colorScheme: dark ? 'dark' : 'light' }}
                />
              </section>
            )
          })}
        </div>
        {inspecting && (
          <aside className={styles.previewInspector} aria-label="Inspector">
            <div className={styles.previewControls}>
              <h2>{label(active)}</h2>
              <h2 className={styles.heading}>Mockup actions</h2>
              {info?.actions.map((name) => (
                <button
                  key={name}
                  className={styles.button}
                  onClick={() =>
                    frames.current
                      .get(active)
                      ?.contentWindow?.postMessage({ kind: 'run', name }, location.origin)
                  }
                >
                  {name}
                </button>
              ))}
              {!info?.actions.length && <span className={styles.meta}>No actions registered</span>}
              <h2 className={styles.heading}>App components</h2>
              {info?.parts.map((name) => (
                <button
                  className={button(part === name)}
                  aria-pressed={part === name}
                  key={name}
                  onClick={() => highlight(part === name ? '' : name)}
                >
                  <code>{name}</code>
                </button>
              ))}
              {!info?.parts.length && <span className={styles.meta}>No labeled components</span>}
              <h2 className={styles.heading}>Local events</h2>
              {info?.logs.map((line, index) => (
                <code key={index} className={styles.previewLog}>
                  {line}
                </code>
              ))}
              {!info?.logs.length && <span className={styles.meta}>No events yet</span>}
            </div>
          </aside>
        )}
      </div>
      <footer className={styles.mockupBar}>
        <code>{target.source}</code>
        <div className={styles.inline}>
          <Icon name="phone" />
          <select
            aria-label="Canvas width"
            value={width}
            onChange={(e) => resize(Number(e.currentTarget.value))}
          >
            {[320, 374, 428, 768, 1024].map((w) => (
              <option key={w} value={w}>
                {w} px
              </option>
            ))}
          </select>
          <select
            aria-label="Canvas height"
            value={height}
            onChange={(e) => resizeHeight(Number(e.currentTarget.value))}
          >
            {[480, 574, 680, 844, 1024].map((h) => (
              <option key={h} value={h}>
                {h} px high
              </option>
            ))}
          </select>
          {['Light', 'Dark'].map((value, n) => (
            <button
              key={value}
              className={button(dark === !!n)}
              aria-pressed={dark === !!n}
              onClick={() => theme(!!n)}
            >
              {value}
            </button>
          ))}
        </div>
      </footer>
    </main>
  )
}

export function Review({ endpoint, load }: Props) {
  const [target, set] = useState<Target>()
  const [offline, disconnect] = useState(false)
  const id = new URLSearchParams(location.search).get('canvas')

  useEffect(() => {
    if (id) {
      return
    }

    document.title = 'Mockups · Onyxia DevTools'

    let alive = true
    let timer: number
    async function poll() {
      try {
        const response = await fetch(endpoint + '?target', { method: 'POST' })
        const next = (await response.json()) as Target | null

        if (!alive) {
          return
        }

        disconnect(false)
        if (next) {
          set((prev) => (prev?.id === next.id ? prev : next))
        }
      } catch {
        if (alive) {
          disconnect(true)
        }
      } finally {
        if (alive) {
          timer = window.setTimeout(poll, 750)
        }
      }
    }

    void poll()
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [endpoint, id])

  if (id) {
    return <Canvas id={id} load={load} />
  }

  if (offline) {
    return <p role="alert">Preview server disconnected.</p>
  }

  return target ? (
    <Comparison key={target.id} target={target} endpoint={endpoint} />
  ) : (
    <p>Waiting for a mockup…</p>
  )
}
