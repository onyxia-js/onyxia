import {
  defineUniversalComponent,
  universalPlan,
  universalValue,
  universalComponent,
  useInsertionEffect,
  useRef,
} from 'octane/universal/native'

import { pushOverlay } from './dismiss'

const layer = universalPlan('one', {
  kind: 'host',
  type: 'div',
  bindings: [['style', 0]],
  children: [
    {
      kind: 'host',
      type: 'div',
      bindings: [['style', 1]],
      children: [
        { kind: 'host', type: 'div', children: [{ kind: 'text', slot: 2 }] },
        { kind: 'slot', slot: 3 },
        {
          kind: 'host',
          type: 'button',
          bindings: [
            ['style', 4],
            ['onPress', 5],
            ['aria-label', 6],
          ],
          children: [{ kind: 'text', slot: 7 }],
        },
      ],
    },
  ],
})

const panel = {
  display: 'flex',
  flexDirection: 'column',
  padding: 20,
  gap: 16,
  backgroundColor: '#fff',
  borderRadius: 16,
}

const action = { padding: 14, backgroundColor: '#b6f0df', borderRadius: 10 }

export const Overlay = defineUniversalComponent(
  'one',
  ({ open, title, onDismiss, children, placement = 'center' }) => {
    const close = useRef(onDismiss, 0)

    useInsertionEffect(
      () => {
        close.current = onDismiss
      },
      [onDismiss],
      1,
    )

    useInsertionEffect(() => (open ? pushOverlay(() => close.current()) : undefined), [open], 2)
    if (!open) {
      return null
    }

    const style = {
      display: 'flex',
      flexDirection: 'column',
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
      backgroundColor: '#16274088',
      padding: 28,
      justifyContent: placement === 'bottom' ? 'flex-end' : 'center',
    }

    return universalValue(layer, [
      style,
      panel,
      title,
      children,
      action,
      onDismiss,
      'Close ' + title,
      'Close',
    ])
  },
)

export const Dialog = defineUniversalComponent('one', (props) =>
  universalComponent('one', Overlay, { ...props, placement: 'center' }),
)

export const Sheet = defineUniversalComponent('one', (props) =>
  universalComponent('one', Overlay, { ...props, placement: 'bottom' }),
)
