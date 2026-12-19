import {
  createUniversalRoot,
  flushUniversalSync,
  type UniversalHostDriver,
  type UniversalEventListenerDescriptor,
  type UniversalComponent,
} from 'octane/universal/native'

// Object identity scopes a view to this mount. Only the bridge knows native handles.
export type View = {
  readonly styled?: boolean
  readonly kind:
    | 'image'
    | 'vector'
    | 'box'
    | '#text'
    | 'scroll'
    | 'content'
    | 'row'
    | 'drag'
    | 'editor'
    | 'textarea'
}

type Appearance = { style?: Record<string, string | number>; id?: string; className?: string }

export type ChoiceState = {
  radio?: boolean
  checkbox?: boolean
  mixed?: boolean
  group?: object
  index?: number
  label: string
  checked: boolean
  disabled: boolean
}

export type Mutation =
  | { op: 'video'; view: View; src: string; playing: boolean }
  | {
      op: 'media'
      view: View
      value: { width: number; height: number; alt: string; src?: string; bytes?: Uint8Array }
    }
  | { op: 'progress'; view: View; value: { label: string; value: string } }
  | { op: 'button'; view: View; disabled: boolean; label?: string }
  | { op: 'appearance'; view: View; tag: string; value: Appearance; prior?: Appearance }
  | { op: 'field'; view: View; value: Record<string, unknown> }
  | { op: 'create' | 'remove' | 'destroy'; view: View }
  | {
      op: 'switch'
      view: View
      value: ChoiceState
    }
  | { op: 'text'; view: View; value: string }
  | { op: 'press'; view: View; enabled: boolean }
  | { op: 'insert'; view: View; parent: View | null; before: View | null; previous: View | null }

export interface Surface {
  acceptedRevision?(revision: number): void
  commit(changes: readonly Mutation[]): void
}

type Entry = {
  view: View
  parent?: number | null
  children: number[]
  disabled?: boolean
  tag?: string
  appearance?: Appearance
  listener?: UniversalEventListenerDescriptor
}

export function createDriver(surface: Surface, deliver: (id: number) => void) {
  let tree = new Map<number | null, Entry>([[null, { view: { kind: 'box' }, children: [] }]])
  let busy = false
  let stopped = false
  const queued: View[] = []

  function connected(item: Entry | undefined) {
    while (item && item.parent !== null) {
      if (item.parent === undefined) {
        return false
      }

      item = tree.get(item.parent)
    }

    return !!item
  }

  function press(view: View) {
    if (stopped) {
      return
    }

    if (busy) {
      return void queued.push(view)
    }

    const item = [...tree.values()].find((entry) => entry.view === view)

    if (item?.listener && !item.disabled && connected(item)) {
      deliver(item.listener.id)
    }
  }

  const driver: UniversalHostDriver<Surface> = {
    id: 'one',
    capabilities: { text: 'host' },
    events: {
      classify: (name) =>
        name === 'onPress' || name === 'onClick' ? { type: 'press', priority: 'discrete' } : null,
    },
    getPublicInstance(container, id) {
      if (stopped || container !== surface) {
        return null
      }

      const item = tree.get(id)

      return item && connected(item) ? item.view : null
    },
    prepareBatch(container, batch) {
      if (stopped || busy || container !== surface || batch.renderer !== 'one') {
        throw Error('Unavailable surface')
      }

      const base = tree
      const next = new Map<number | null, Entry>()

      for (const [id, entry] of tree) {
        next.set(id, { ...entry, children: [...entry.children] })
      }

      let revision: number | undefined
      const changes: Mutation[] = []
      function get(id: number | null): Entry {
        const item = next.get(id)

        if (!item) {
          throw Error('Unknown view')
        }

        return item
      }

      function detach(item: Entry, id: number) {
        if (item.parent === undefined) {
          throw Error('Detached view')
        }

        const siblings = get(item.parent).children

        siblings.splice(siblings.indexOf(id), 1)
        delete item.parent
      }

      for (const cmd of batch.commands) {
        if (!('id' in cmd) || !Number.isSafeInteger(cmd.id) || cmd.id <= 0) {
          throw Error('Unsupported command or id')
        }

        const { id } = cmd

        if (cmd.op === 'create') {
          if (
            next.has(id) ||
            ![
              'box',
              'div',
              'span',
              'button',
              '#text',
              'scroll',
              'content',
              'row',
              'drag',
              'editor',
              'textarea',
              'image',
              'vector',
              'video',
            ].includes(cmd.type)
          ) {
            throw Error('Invalid or unsupported One native view ' + cmd.type)
          }

          const view = Object.freeze({
            styled: cmd.props.style != null || !!cmd.props.className || !!cmd.props.id,
            kind: ['div', 'span', 'button', 'video'].includes(cmd.type) ? 'box' : cmd.type,
          }) as View

          next.set(id, { view, children: [], tag: cmd.type })
          changes.push({ op: 'create', view })
        }

        const item = get(id)
        const { view } = item

        switch (cmd.op) {
          case 'create':
          case 'update':
            let props = cmd.props

            if (item.tag === 'button') {
              const { disabled, 'aria-label': label, ...rest } = props

              if (label != null && typeof label !== 'string') {
                throw Error('Expected a text button label')
              }

              item.disabled = !!disabled
              changes.push({ op: 'button', view, disabled: !!disabled, label })
              props = rest
            }

            if (
              view.kind === 'box' &&
              (item.appearance || 'style' in props || 'className' in props || 'id' in props)
            ) {
              const { style, id: elementId, className, ...rest } = props

              if (
                (style != null && (typeof style !== 'object' || Array.isArray(style))) ||
                (elementId != null && typeof elementId !== 'string') ||
                (className != null && typeof className !== 'string')
              ) {
                throw Error('Invalid One native appearance')
              }

              const value = {
                style: style ?? undefined,
                id: elementId ?? undefined,
                className: className ?? undefined,
              }

              if (item.appearance || style != null || className || elementId) {
                changes.push({
                  op: 'appearance',
                  view,
                  tag: item.tag!,
                  value,
                  prior: item.appearance,
                })

                item.appearance = value
              }

              props = rest
            }

            if (item.tag === 'video') {
              if (
                typeof props.src !== 'string' ||
                !props.src ||
                typeof props.playing !== 'boolean' ||
                Object.keys(props).length !== 2
              ) {
                throw Error('Invalid video source')
              }

              changes.push({ op: 'video', view, src: props.src, playing: props.playing })
            } else if (view.kind === 'image' || view.kind === 'vector') {
              const media = props.media

              if (
                !media ||
                Object.keys(props).length !== 1 ||
                !Number.isFinite(media.width) ||
                media.width <= 0 ||
                !Number.isFinite(media.height) ||
                media.height <= 0 ||
                typeof media.alt !== 'string' ||
                (view.kind === 'image'
                  ? typeof media.src !== 'string' || !media.src
                  : !(media.bytes instanceof Uint8Array))
              ) {
                throw Error('Invalid image or icon')
              }

              changes.push({ op: 'media', view, value: media })
            } else if (view.kind === 'editor' || view.kind === 'textarea') {
              const field = props.field

              if (!field || typeof field.value !== 'string' || Object.keys(props).length !== 1) {
                throw Error('Invalid native editor props')
              }

              changes.push({ op: 'field', view, value: field })
            } else if (
              view.kind === '#text' &&
              typeof props.value === 'string' &&
              Object.keys(props).length === 1
            ) {
              changes.push({ op: 'text', view, value: props.value })
            } else if (
              view.kind === 'box' &&
              typeof props.revision === 'number' &&
              Number.isSafeInteger(props.revision) &&
              props.revision > 0 &&
              Object.keys(props).length === 1 &&
              revision === undefined
            ) {
              revision = props.revision
            } else if (
              view.kind === 'box' &&
              Object.keys(props).length === 1 &&
              'switchState' in props
            ) {
              const state = props.switchState

              if (
                !state ||
                typeof state.label !== 'string' ||
                typeof state.checked !== 'boolean' ||
                typeof state.disabled !== 'boolean'
              ) {
                throw Error('Invalid switch state')
              }

              item.disabled = state.disabled
              changes.push({ op: 'switch', view, value: state })
            } else if (
              view.kind === 'box' &&
              Object.keys(props).length === 1 &&
              typeof props.progress?.label === 'string' &&
              typeof props.progress?.value === 'string'
            ) {
              changes.push({ op: 'progress', view, value: props.progress })
            } else if (view.kind === '#text' || Object.keys(props).length) {
              throw Error('Unsupported One native props ' + Object.keys(props).join(', '))
            }

            break
          case 'event': {
            const { listener } = cmd

            if (
              cmd.type !== 'press' ||
              view.kind !== 'box' ||
              (listener !== null &&
                (!Number.isSafeInteger(listener.id) ||
                  listener.id <= 0 ||
                  listener.priority !== 'discrete'))
            ) {
              throw Error('Invalid press')
            }

            if (item.listener?.id !== listener?.id) {
              changes.push({ op: 'press', view, enabled: !!listener })
            }

            item.listener = listener ?? undefined
            break
          }
          case 'insert':
          case 'move': {
            if (typeof cmd.parent === 'object' && cmd.parent !== null) {
              throw Error('Portal')
            }

            const parent = get(cmd.parent)

            if (
              parent.tag === 'video' ||
              ['#text', 'editor', 'textarea', 'image', 'vector'].includes(parent.view.kind)
            ) {
              throw Error('Text parent')
            }

            for (let p = parent; ; p = get(p.parent)) {
              if (p === item) {
                throw Error('Cycle')
              }

              if (p.parent == null) {
                break
              }
            }

            if (item.parent !== undefined) {
              detach(item, id)
            }

            const list = parent.children
            const index = cmd.before === null ? list.length : list.indexOf(cmd.before)

            if (index < 0) {
              throw Error('Invalid sibling')
            }

            changes.push({
              op: 'insert',
              view,
              parent: cmd.parent === null ? null : parent.view,
              previous: index ? get(list[index - 1]).view : null,
              before: cmd.before === null ? null : get(cmd.before).view,
            })

            list.splice(index, 0, id)
            item.parent = cmd.parent
            break
          }
          case 'remove':
            if (item.parent !== cmd.parent) {
              throw Error('Invalid parent')
            }

            detach(item, id)
            changes.push({ op: 'remove', view })
            break
          case 'destroy':
            if (item.children.length) {
              throw Error('Live children')
            }

            if (item.parent !== undefined) {
              detach(item, id)
            }

            changes.push({ op: 'destroy', view })
            next.delete(id)
            break
          default:
            throw Error('Unsupported mutation')
        }
      }

      let pending = true

      return {
        abort() {
          pending = false
        },
        apply() {
          if (!pending || stopped || busy || tree !== base) {
            throw Error('Stale batch')
          }

          pending = false
          busy = true
          try {
            surface.commit(changes)
            tree = next
          } catch (error) {
            // One can stream records. A partially written surface must be discarded.
            stopped = true
            queued.length = 0
            throw error
          }
        },
        afterAccept() {
          if (tree !== next || !busy) {
            return
          }

          busy = false
          if (revision !== undefined) {
            surface.acceptedRevision?.(revision)
          }

          for (const target of queued.splice(0)) {
            press(target)
          }
        },
      }
    },
  }

  return {
    driver,
    press,
    stop() {
      stopped = true
      queued.length = 0
    },
  }
}

export function mount(surface: Surface, App: UniversalComponent<{}>) {
  const adapter = createDriver(surface, (id) => root.dispatchEvent(id, {}))
  const root = createUniversalRoot(surface, adapter.driver)

  root.render(App, {})

  let disposed = false

  return {
    press: adapter.press,
    flush() {
      if (!disposed) {
        flushUniversalSync(() => {})
      }
    },
    dispose() {
      if (disposed) {
        return
      }

      disposed = true
      try {
        root.unmount()
      } finally {
        adapter.stop()
      }
    },
  }
}
