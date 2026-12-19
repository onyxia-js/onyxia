import { attachVideo } from './video'
import { installStylesheets } from './styles'
import { accessibilityRecord } from '@one/runtime/web/accessibility-record'
import { Commit } from '@one/runtime/web/commit'
import { style, styleRecord } from '@one/runtime/web/client'
import {
  NodeKind,
  FocusFlag,
  FocusOrigin,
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

import { createEditor, editorHost, setEditorFocus } from './editor'
import { createInteraction, createDrag } from './motion'
import { listeners } from './interaction'
import { mount, type ChoiceState, type View, type Surface, type Mutation } from './driver'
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
  installStylesheets(init)
  init.setRoot(root)
  init.commit()

  const container = init.node(root)
  const nodes = new Map<View, number>()
  const choices = new Map<View, ChoiceState>()
  const actionFlags = FocusFlag.focusable | FocusFlag.activateEnter | FocusFlag.activateSpace
  const editors = editorHost(core, surface, {
    activate(node: number) {
      for (const view of taps.keys()) {
        if (nodes.get(view) === node) {
          app.press(view)
          app.flush()
          return
        }
      }
    },
    key(node: number, event) {
      if (event.type !== 'keydown' || event.altKey || event.ctrlKey || event.metaKey) {
        return false
      }

      const direction = ['ArrowLeft', 'ArrowUp'].includes(event.key)
        ? -1
        : ['ArrowRight', 'ArrowDown'].includes(event.key)
          ? 1
          : 0

      if (!direction) {
        return false
      }

      const current = [...choices.keys()].find((v) => nodes.get(v) === node)
      const state = current && choices.get(current)

      if (!current || !state?.group || !state.radio) {
        return false
      }

      const enabled = [...choices]
        .filter(([, item]) => item.group === state.group && !item.disabled)
        .sort((a, b) => a[1].index! - b[1].index!)
        .map(([v]) => v)

      if (!enabled.length) {
        return false
      }

      const target =
        enabled[(enabled.indexOf(current) + direction + enabled.length) % enabled.length]

      core.focus(surface, handle(target), FocusOrigin.keyboard)
      app.press(target)
      app.flush()
      return true
    },
  })

  const drags = new Map<View, ReturnType<typeof createDrag>>()
  const scrolls = new Set<View>()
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

  const videos = new Map<View, ReturnType<typeof attachVideo>>()
  const images = new Map<View, { src: string; resource: number }>()
  const writer: Surface = {
    acceptedRevision,
    commit(changes) {
      if (closed || failed) {
        throw Error('Inactive surface')
      }

      const txn = new Commit(core, surface)
      const sources = new Map<View, { src: string; playing: boolean }>()
      const fields = new Map()
      const created = new Set<View>()

      try {
        for (const c of changes) {
          const v = c.view

          switch (c.op) {
            case 'video':
              sources.set(v, c)
              break
            case 'media': {
              const node = handle(v)
              const { width, height, alt, bytes, src } = c.value

              txn.setStyle(
                node,
                styleRecord([
                  style.point('width', width),
                  style.point('height', height),
                  style.number('flexShrink', 0),
                ]),
              )

              txn.setAccessibility(
                node,
                accessibilityRecord({
                  role: AccessibilityRole.image,
                  label: alt,
                  flags: alt ? AccessibilityFlag.element : 0,
                }),
              )

              if (bytes) {
                txn.setVector(node, bytes)
              }

              if (src && images.get(v)?.src !== src) {
                const old = images.get(v)
                const resource = txn.resourceCreate(src)

                txn.setImage(node, resource)
                if (old) {
                  txn.resourceRelease(old.resource)
                }

                images.set(v, { src, resource })
              }

              break
            }
            case 'field':
              fields.set(v, c.value)
              setEditorFocus(txn, handle(v), c.value.disabled)
              break
            case 'create': {
              if (v.kind === 'image' || v.kind === 'vector') {
                nodes.set(v, txn.create(v.kind === 'image' ? NodeKind.image : NodeKind.vector))
                break
              }

              if (v.kind === 'editor' || v.kind === 'textarea') {
                nodes.set(v, createEditor(txn, v.kind === 'textarea'))
                break
              }

              if (v.kind !== 'box' && v.kind !== '#text') {
                const node = createInteraction(txn, v)

                nodes.set(v, node)
                if (v.kind === 'scroll') {
                  scrolls.add(v)
                }

                if (v.kind === 'drag') {
                  drags.set(v, createDrag(txn, node, v))
                  created.add(v)
                }

                break
              }

              const node = txn.create(v.kind === 'box' ? NodeKind.box : NodeKind.text)

              nodes.set(v, node)
              if (v.kind === 'box' && !v.styled) {
                txn.setStyle(node, flex)
              }

              break
            }
            case 'appearance': {
              if (!c.prior && !v.styled) {
                txn.setStyle(handle(v), styleRecord([style.unset('flex')]), true)
              }

              // CSS records replace removed properties. Keep the original equal-space
              // layout when a previously styled element loses its style.
              const facts = (value: typeof c.value) => ({
                ...value,
                style:
                  value.style || value.className || value.id
                    ? value.style
                    : { display: 'flex', flexDirection: 'column', flex: 1 },
              })

              txn.setCssElement(
                handle(v),
                c.tag === 'box' ? 'div' : c.tag,
                facts(c.value),
                c.prior && facts(c.prior),
              )

              break
            }
            case 'button':
              txn.setFocus(handle(v), c.disabled ? FocusFlag.inert : actionFlags, 0)
              if (c.label) {
                txn.setAccessibility(
                  handle(v),
                  accessibilityRecord({
                    role: AccessibilityRole.button,
                    label: c.label,
                    flags:
                      AccessibilityFlag.element |
                      (c.disabled ? AccessibilityFlag.disabled : AccessibilityFlag.activate),
                  }),
                )
              }

              break
            case 'progress':
              txn.setAccessibility(
                handle(v),
                accessibilityRecord({
                  ...c.value,
                  role: AccessibilityRole.progressBar,
                  flags: AccessibilityFlag.element,
                }),
              )

              break
            case 'switch': {
              choices.set(v, c.value)
              txn.setFocus(
                handle(v),
                c.value.disabled
                  ? FocusFlag.inert
                  : actionFlags | (c.value.radio ? FocusFlag.keys : 0),
                0,
              )

              const flags =
                AccessibilityFlag.element |
                (c.value.disabled ? AccessibilityFlag.disabled : AccessibilityFlag.activate) |
                (c.value.mixed
                  ? AccessibilityFlag.mixed
                  : c.value.checked
                    ? AccessibilityFlag.checked
                    : AccessibilityFlag.unchecked)

              txn.setAccessibility(
                handle(v),
                accessibilityRecord({
                  role: c.value.radio
                    ? AccessibilityRole.radio
                    : c.value.checkbox
                      ? AccessibilityRole.checkbox
                      : AccessibilityRole.switch,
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

              sources.delete(v)
              videos.get(v)?.detach()
              videos.delete(v)
              fields.delete(v)
              choices.delete(v)
              if (v.kind === 'editor' || v.kind === 'textarea') {
                editors.remove(handle(v))
              }

              scrolls.delete(v)
              drags.get(v)?.dispose(txn)
              drags.delete(v)
              created.delete(v)
              txn.release(handle(v))

              const image = images.get(v)

              if (image) {
                txn.resourceRelease(image.resource)
                images.delete(v)
              }

              taps.delete(v)
              nodes.delete(v)
              break
          }
        }

        txn.commit()
        for (const image of images.values()) {
          image.resource = txn.resource(image.resource)
        }

        for (const [v, id] of nodes) {
          nodes.set(v, txn.node(id))
        }

        for (const [v, id] of taps) {
          taps.set(v, txn.recognizer(id))
        }

        for (const v of created) {
          drags.get(v)?.attach(core, txn)
        }

        for (const [view, props] of fields) {
          editors.update(view, handle(view), props)
        }

        for (const [view, { src, playing }] of sources) {
          const player = videos.get(view) ?? attachVideo(core, handle(view), view)

          videos.set(view, player)
          player.update(src, playing)
        }

        trace(changes, nodes)
      } catch (error) {
        failed = true
        throw error
      }
    },
  }

  let app: ReturnType<typeof mount>

  try {
    app = mount(writer, App)
  } catch (error) {
    for (const video of videos.values()) {
      video.detach()
    }

    editors.dispose()
    for (const drag of drags.values()) {
      drag.dispose()
    }

    throw error
  }

  return {
    dispatch(events: readonly PeachEvent[], _work?: unknown, stage?: 'events' | 'finish') {
      if (closed || failed) {
        return
      }

      for (const event of events) {
        if (event.surface !== surface) {
          continue
        }

        if (event.type === EventType.resourceLoaded || event.type === EventType.resourceFailed) {
          for (const [view, image] of images) {
            if (image.resource === event.resource && nodes.get(view) === event.node) {
              if (event.type === EventType.resourceLoaded) {
                listeners(view)?.onLoad?.()
              } else {
                listeners(view)?.onError?.()
              }
            }
          }

          continue
        }

        if (event.type === EventType.scroll) {
          for (const view of scrolls) {
            if (nodes.get(view) === event.node) {
              listeners(view)?.onScroll?.(event.offset.y)
            }
          }

          continue
        }

        if (event.type === EventType.gesture) {
          for (const [view, drag] of drags) {
            if (nodes.get(view) === event.node) {
              drag.dispatch(event)
            }
          }
        }

        if (
          event.type === EventType.accessibilityActionInvoked &&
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
          event.oldState !== GestureState.active
        ) {
          continue
        }

        for (const [view, tap] of taps) {
          if (tap === event.recognizer && nodes.get(view) === event.node) {
            // A tap establishes the starting point for subsequent keyboard input.
            const choice = choices.get(view)

            if (choice && !choice.disabled) {
              core.focus(surface, event.node, FocusOrigin.pointer)
            }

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
        editors.dispose()
        for (const drag of drags.values()) {
          drag.dispose()
        }

        for (const video of videos.values()) {
          video.detach()
        }

        videos.clear()
        drags.clear()
        scrolls.clear()
        nodes.clear()
        taps.clear()
        core.destroySurface(surface)
      }
    },
  }
}
