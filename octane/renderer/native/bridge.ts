import { accessibilityRecord } from '@one/runtime/web/accessibility-record'
import { Commit } from '@one/runtime/web/commit'
import { style, styleRecord } from '@one/runtime/web/client'
import {
  NodeKind,
  AccessibilityFlag,
  AccessibilityRole,
  AccessibilityAction,
  EventType,
  GestureState,
  RecognizerKind,
  RecognizerFlag,
  Toggle,
  type PeachCore,
  type PeachEvent,
} from '@one/runtime/web/coreContract'

import { mount, type View, type Surface, type Mutation } from './driver'
import type { UniversalComponent } from 'octane/universal/native'

const flex = styleRecord([style.number('flex', 1)])
const tap = {
  kind: RecognizerKind.tap,
  flags: RecognizerFlag.failsPastTouchSlop,
  cancelsTouchesInView: Toggle.off,
}

type Trace = (changes: readonly Mutation[], nodes: ReadonlyMap<View, number>) => void

// Integration boundary inside the host entry. The app receives no engine objects.
export function start(
  core: PeachCore,
  surface: number,
  App: UniversalComponent<{}>,
  trace: Trace = () => {},
  acceptedRevision?: Surface['acceptedRevision'],
) {
  try {
    return attach(core, surface, App, trace, acceptedRevision)
  } catch (error) {
    core.destroySurface(surface)
    throw error
  }
}

function attach(
  core: PeachCore,
  surface: number,
  App: UniversalComponent<{}>,
  trace: Trace,
  acceptedRevision?: Surface['acceptedRevision'],
) {
  const init = new Commit(core, surface)
  const root = init.create(NodeKind.box)

  init.setStyle(root, flex)
  init.setRoot(root)
  init.commit()

  const container = init.node(root)
  const nodes = new Map<View, number>()
  const taps = new Map<View, number>()
  let closed = false
  let failed = false
  const handle = (view: View) => {
    const id = nodes.get(view)

    if (!id) {
      throw Error('Foreign or released view')
    }

    return id
  }

  const writer: Surface = {
    acceptedRevision,
    commit(changes) {
      if (closed || failed) {
        throw Error('Inactive surface')
      }

      const txn = new Commit(core, surface)

      try {
        for (const c of changes) {
          const v = c.view

          switch (c.op) {
            case 'create': {
              const node = txn.create(v.kind === 'box' ? NodeKind.box : NodeKind.text)

              nodes.set(v, node)
              if (v.kind === 'box') {
                txn.setStyle(node, flex)
              }

              break
            }
            case 'switch': {
              const flags =
                AccessibilityFlag.element |
                (c.value.disabled ? AccessibilityFlag.disabled : AccessibilityFlag.activate) |
                (c.value.checked ? AccessibilityFlag.checked : AccessibilityFlag.unchecked)

              txn.setAccessibility(
                handle(v),
                accessibilityRecord({
                  role: AccessibilityRole.switch,
                  label: c.value.label,
                  flags,
                }),
              )

              break
            }
            case 'text':
              txn.setText(handle(v), c.value)
              break
            case 'press': {
              const old = taps.get(v)

              if (old) {
                txn.removeRecognizer(old)
              }

              taps.delete(v)
              if (c.enabled) {
                taps.set(v, txn.addRecognizer(handle(v), tap))
              }

              break
            }
            case 'insert':
              txn.insert(
                c.parent ? handle(c.parent) : container,
                handle(v),
                c.before ? handle(c.before) : 0,
                c.previous ? handle(c.previous) : 0,
              )

              break
            case 'remove':
              txn.remove(handle(v))
              break
            case 'destroy':
              if (taps.has(v)) {
                txn.removeRecognizer(taps.get(v)!)
              }

              txn.release(handle(v))
              taps.delete(v)
              nodes.delete(v)
              break
          }
        }

        txn.commit()
        for (const [v, id] of nodes) {
          nodes.set(v, txn.node(id))
        }

        for (const [v, id] of taps) {
          taps.set(v, txn.recognizer(id))
        }

        trace(changes, nodes)
      } catch (error) {
        failed = true
        throw error
      }
    },
  }

  const app = mount(writer, App)

  return {
    dispatch(events: readonly PeachEvent[], _work?: unknown, stage?: 'events' | 'finish') {
      if (closed || failed) {
        return
      }

      for (const event of events) {
        if (
          event.type === EventType.accessibilityActionInvoked &&
          event.surface === surface &&
          event.action === AccessibilityAction.activate
        ) {
          for (const view of taps.keys()) {
            if (nodes.get(view) === event.node) {
              app.press(view)
            }
          }

          continue
        }

        if (
          event.type !== EventType.gesture ||
          event.state !== GestureState.ended ||
          event.surface !== surface ||
          event.oldState !== GestureState.active
        ) {
          continue
        }

        for (const [view, tap] of taps) {
          if (tap === event.recognizer && nodes.get(view) === event.node) {
            app.press(view)
            break
          }
        }
      }

      // Apple can split a frame into several event deliveries and one finish.
      if (stage !== 'events') {
        app.flush()
      }
    },
    flush() {
      if (!closed && !failed) {
        app.flush()
      }
    },
    dispose() {
      if (closed) {
        return
      }

      try {
        if (!failed) {
          app.dispose()
        }
      } finally {
        closed = true
        nodes.clear()
        taps.clear()
        core.destroySurface(surface)
      }
    },
  }
}
