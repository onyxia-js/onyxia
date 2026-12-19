import {
  defineUniversalComponent,
  universalPlan,
  universalValue,
  useRef,
  useCallback,
  useInsertionEffect,
} from 'octane/universal/native'

import type { View } from './driver'

type Events = {
  onValueChange?: (value: string) => void
  onFocus?: (event: unknown) => void
  onBlur?: (event: unknown) => void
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

export const ScrollView = defineUniversalComponent('one', (props) =>
  universalValue(scroll, [useEvents(props), props.children]),
)

export const ScrollRow = defineUniversalComponent('one', (props) =>
  universalValue(row, [props.children]),
)

export const Draggable = defineUniversalComponent('one', (props) =>
  universalValue(drag, [useEvents(props), props.children]),
)
