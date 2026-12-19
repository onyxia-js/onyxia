import {
  defineUniversalComponent,
  universalPlan,
  universalValue,
  useRef,
  universalComponent,
  useState,
  useCallback,
  useInsertionEffect,
} from 'octane/universal/native'

import { rowWindow } from '../window'
import type { View } from './driver'

type Events = {
  onReady?: () => void
  onEnded?: () => void
  onLoad?: () => void
  onError?: () => void
  onValueChange?: (value: string) => void
  onFocus?: (event: unknown) => void
  onBlur?: (event: unknown) => void
  onPress?: () => void
  returnDuration?: number
  onDrag?: (x: number) => void
  onReturn?: () => void
  onScroll?: (offset: number) => void
}

const callbacks = new WeakMap<View, { current: Events }>()

export function listeners(view: View) {
  return callbacks.get(view)?.current
}

// Keep the same ref when a render only changes the callbacks.
export function useEvents(props: Events, target?: { current: View | null }) {
  const latest = useRef(props, 0)

  useInsertionEffect(
    () => {
      latest.current = props
    },
    [props],
    1,
  )

  return useCallback(
    (view: View | null) => {
      if (!view) {
        return
      }

      if (target) {
        target.current = view
      }

      callbacks.set(view, latest)
      return () => {
        if (target) {
          target.current = null
        }

        callbacks.delete(view)
      }
    },
    [target],
    2,
  )
}

const scroll = universalPlan('one', {
  kind: 'host',
  type: 'scroll',
  bindings: [['ref', 0]],
  children: [{ kind: 'host', type: 'content', children: [{ kind: 'slot', slot: 1 }] }],
})

const row = universalPlan('one', {
  kind: 'host',
  type: 'row',
  children: [{ kind: 'slot', slot: 0 }],
})

const drag = universalPlan('one', {
  kind: 'host',
  type: 'drag',
  bindings: [['ref', 0]],
  children: [{ kind: 'slot', slot: 1 }],
})

const frame = universalPlan('one', {
  kind: 'host',
  type: 'div',
  bindings: [['style', 0]],
  children: [{ kind: 'slot', slot: 1 }],
})

const fixedFrame = (height, child) =>
  universalValue(frame, [
    { display: 'flex', flexDirection: 'column', height, flexShrink: 0 },
    child,
  ])

export const ScrollView = defineUniversalComponent('one', (props) => {
  const view = universalValue(scroll, [useEvents(props), props.children])

  return props.height === undefined ? view : fixedFrame(props.height, view)
})

export const ScrollRow = defineUniversalComponent('one', (props) =>
  universalValue(row, [props.children]),
)

export const Draggable = defineUniversalComponent('one', (props) =>
  universalValue(drag, [useEvents(props), props.children]),
)

export const VirtualList = defineUniversalComponent(
  'one',
  ({ items, height, overscan, itemKey, renderItem, onScroll }) => {
    const [offset, setOffset] = useState(0, 0)
    const { first, end, before, after } = rowWindow(items.length, offset, height, overscan)
    const rows = []

    for (let i = first; i < end; i++) {
      const item = items[i]

      rows.push(
        universalComponent('one', ScrollRow, { children: renderItem(item, i) }, itemKey(item, i)),
      )
    }

    return universalComponent('one', ScrollView, {
      height,
      onScroll: (y: number) => {
        setOffset(y)
        onScroll?.(y)
      },
      children: [fixedFrame(before, null), ...rows, fixedFrame(after, null)],
    })
  },
)
