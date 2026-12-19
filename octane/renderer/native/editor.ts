import {
  commitDOMInput,
  domInputValue,
  releaseDOMInput,
  reviseDOMInputFocus,
  markDOMInputSelection,
} from '@one/runtime/web/dom-input'

import { FocusFlag, FocusOrigin, NodeKind } from '@one/runtime/web/coreContract'
import { style, styleRecord } from '@one/runtime/web/client'
import { textEditTypes, compositionEvents } from '@one/runtime/web/text-contract'
import { flushUniversalSync } from 'octane/universal/native'
import { editorHandles } from './input'
import { listeners } from './interaction'
import type { View } from './driver'

const fieldStyle = (height: number) =>
  styleRecord([
    style.number('flexShrink', 0),
    style.point('height', height),
    style.point('marginHorizontal', 16),
    style.point('marginVertical', 8),
    style.rgb('backgroundColor', 0xe6ecf4),
    style.number('borderRadius', 8),
  ])

export function createEditor(txn, multiline: boolean) {
  const node = txn.create(multiline ? NodeKind.leaf : NodeKind.box)

  txn.setStyle(node, fieldStyle(multiline ? 120 : 52))
  return node
}

export function setEditorFocus(txn, node, disabled) {
  txn.setFocus(
    node,
    disabled ? FocusFlag.inert : FocusFlag.focusable | FocusFlag.native | FocusFlag.typed,
    0,
  )
}

export function editorHost(core, surface, actions) {
  const fields = new Map()
  const container = { core, surface }
  function focus(field, focused, origin = FocusOrigin.native) {
    if (fields.get(field.node) !== field || (focused && field.dom.props.disabled)) {
      return
    }

    if (!focused && core.focused(surface).node !== field.node) {
      return
    }

    core.focus(surface, focused ? field.node : 0, origin)
  }

  function change(field) {
    if (field.dom.props.disabled || field.dom.props.readOnly) {
      return
    }

    const value = domInputValue(field)

    if (value === field.dom.props.value) {
      return
    }

    // Let the parent accept, reject or transform this edit before reconciling
    // the host text. Otherwise a controlled input resets on every keystroke.
    flushUniversalSync(() => listeners(field.view)?.onValueChange?.(value))
  }

  function sync(field) {
    if (fields.get(field.node) !== field || field.composing) {
      return
    }

    commitDOMInput(
      field,
      () => change(field),
      (focused) => focus(field, focused),
      () => {},
      () => focus(field, false),
      () => false,
    )
  }

  function notify(node, focused) {
    const field = fields.get(node)

    if (!field) {
      return
    }

    if (!focused && field.composing) {
      field.composing = false
      change(field)
    }

    if (reviseDOMInputFocus(field)) {
      sync(field)
    }

    const props = listeners(field.view)
    const handler = focused ? props?.onFocus : props?.onBlur
    const target = editorHandles.get(field.view)

    if (target) {
      handler?.({ type: focused ? 'focus' : 'blur', currentTarget: target, target })
    }
  }

  core.setFocusClient({
    focus({ previous, next }) {
      if (previous === next) {
        return
      }

      // Android can leave the IME covering the list after Enter clears
      // focus. Let a transfer to another field finish before dismissing it.
      if (PLATFORM === 'android' && fields.has(previous) && !fields.has(next)) {
        queueMicrotask(() => {
          if (fields.size && !fields.has(core.focused(surface).node)) {
            __peachCall('keyboardDismiss')
          }
        })
      }

      notify(previous, false)
      notify(next, true)
    },
    key(node, event) {
      return actions.key(node, event)
    },
    text(node, before, kind) {
      const field = fields.get(node)

      if (!field || before) {
        return false
      }

      const composition = compositionEvents[kind - textEditTypes.length]

      if (composition) {
        field.composing = composition !== 'compositionend'
        if (!field.composing) {
          change(field)
          sync(field)
        }
      } else if (!field.composing && textEditTypes[kind] !== 'insertCompositionText') {
        change(field)
        markDOMInputSelection(field)
        sync(field)
      }

      return false
    },
    activate(node) {
      const field = fields.get(node)

      if (field) {
        focus(field, false)
      } else {
        actions.activate(node)
      }
    },
    close(node) {
      const field = fields.get(node)

      if (field) {
        focus(field, false)
      }
    },
  })

  function remove(node) {
    const field = fields.get(node)

    if (!field) {
      return
    }

    fields.delete(node)
    editorHandles.delete(field.view)
    releaseDOMInput(field)
  }

  return {
    update(view: View, node: number, props) {
      const previous = fields.get(node)
      // One keeps selection, edit revisions and focus acknowledgements by object
      // identity. Preserve this input record for the whole native mount.
      const field = previous ?? { node, view, container, defaultValue: props.value }

      Object.assign(field, {
        dom: { tag: view.kind === 'textarea' ? 'textarea' : 'input', props },
        maxLength: props.maxLength ?? -1,
        inputMode: props.inputMode ?? '',
        enterKeyHint: props.enterKeyHint ?? '',
        autocomplete: props.autoComplete ?? '',
        textareaRows: props.rows ?? 3,
      })

      fields.set(node, field)
      if (!previous) {
        editorHandles.set(view, {
          get value() {
            return domInputValue(field)
          },
          focus() {
            focus(field, true, FocusOrigin.script)
          },
          blur() {
            focus(field, false, FocusOrigin.script)
          },
        })
      }

      sync(field)
      if (!previous && props.autoFocus) {
        queueMicrotask(() => focus(field, true, FocusOrigin.script))
      }
    },
    remove,
    dispose() {
      core.setFocusClient(null)
      for (const node of fields.keys()) {
        remove(node)
      }
    },
  }
}
