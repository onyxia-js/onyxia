import { rowHeight } from '../window'
import { gesture, mountGestures } from 'one-gestures'
import {
  bindMotion,
  bindStyleValue,
  MotionProperty,
  value,
  timing,
  flushValues,
} from '@one/runtime/value/client'

import { GestureState, Observe, NodeKind, ScrollFlag } from '@one/runtime/web/coreContract'
import { style, styleRecord } from '@one/runtime/web/client'
import { listeners } from './interaction'
import type { View } from './driver'

const fixed = style.number('flexShrink', 0)
const center = style.ordinal('justifyContent', 'center')
const styles = {
  scroll: styleRecord([style.number('flex', 1), style.ordinal('overflow', 'scroll')]),
  content: styleRecord([fixed]),
  row: styleRecord([
    fixed,
    style.point('height', rowHeight),
    style.point('paddingLeft', 16),
    center,
  ]),
  drag: styleRecord([
    fixed,
    style.ordinal('alignSelf', 'center'),
    style.point('height', 60),
    style.point('width', 144),
    style.point('margin', 16),
    style.point('paddingLeft', 16),
    style.rgb('backgroundColor', 0xa5e7dc),
    style.number('borderRadius', 12),
    center,
  ]),
}

const vertical = {
  flags: ScrollFlag.nested,
  alwaysBounce: 0,
  deceleration: 0,
  decelerationRate: 0,
  snapInterval: 0,
  snapAlignment: 0,
  snapOffsets: [],
  refreshBaseTopInset: 0,
  refreshProgressViewOffset: 0,
}

export function createInteraction(txn, view: View) {
  const node = txn.create(view.kind === 'scroll' ? NodeKind.scroll : NodeKind.box)

  txn.setStyle(node, styles[view.kind])
  if (view.kind === 'scroll') {
    txn.setScroll(node, vertical)
    txn.observe(node, Observe.scroll)
  }

  return node
}

export function createDrag(txn, node: number, view: View) {
  const binding = mountGestures(
    txn,
    node,
    gesture.race(
      gesture.pan({ activeOffsetX: [-7, 7], failOffsetY: [-12, 12] }),
      gesture.tap({ cancelsTouchesInView: false }),
    ),
  )

  const x = value(0)
  let unbind
  let live = true

  return {
    attach(core, commit) {
      binding.resolveHandles((handle) => commit.recognizer(handle))
      unbind = bindStyleValue(core, commit.node(node), bindMotion(MotionProperty.translateX, x))
    },
    dispatch(event) {
      if (!live) {
        return
      }

      if (event.recognizer === binding.handles[1] && event.state === GestureState.ended) {
        listeners(view)?.onPress?.()
        return
      }

      if (binding.handles[0] !== event.recognizer) {
        return
      }

      if (event.state === GestureState.active) {
        const offset = Math.max(-100, Math.min(100, event.translationX))

        x.set(offset)
        flushValues()
        listeners(view)?.onDrag?.(offset)
      } else if (event.oldState === GestureState.active) {
        x.setSource(timing(0, { duration: listeners(view)?.returnDuration ?? 320 })).then(
          (finished) => {
            if (live && finished) {
              listeners(view)?.onReturn?.()
            }
          },
        )
      }
    },
    dispose(commit?) {
      if (!live) {
        return
      }

      live = false
      x.stopAnimation()
      unbind?.()
      if (commit) {
        binding.remove(commit)
      }
    },
  }
}
