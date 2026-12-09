import { definePrimitive } from '@ui-sdk/core'
import { toggle } from '@ui-sdk/core/toggle'
import { createParts } from 'onyxia/ui-sdk'
import { useRef, useState } from 'react'

const counter = definePrimitive({
  name: 'counter',
  state: () => ({ count: 0 }),
  api: () => ({}),
  slots: (slot) => ({
    increment: slot({
      attrs: () => ({ type: 'button' }),
      press: ({ store }) => store.set({ count: store.get().count + 1 }),
    }),
    'count-label': slot<object, { count: number }>({
      state: ({ count }) => ({ count }),
    }),
  }),
})

const Counter = createParts(counter, {
  increment: 'button',
  'count-label': 'output',
})
const { Root: Toggle } = createParts(toggle, { root: 'button' })

export default function UiSdkExample() {
  const [pressed, setPressed] = useState(false)
  const [locked, setLocked] = useState(false)
  const [record, setRecord] = useState('')
  const button = useRef<One.Element>(null)

  return (
    <main>
      <Counter.Root>
        <Counter.Increment
          ref={button}
          onClick={(event) => {
            if (event.currentTarget === button.current) {
              setRecord(event.currentTarget.tagName)
            }
            if (locked) event.preventDefault()
          }}
          style={{ minHeight: 44 }}
        >
          Increment
        </Counter.Increment>
        <Counter.CountLabel data-testid="count">
          {({ count }) => `Count ${count}`}
        </Counter.CountLabel>
      </Counter.Root>
      <button type="button" onClick={() => setLocked(true)}>
        Lock controls
      </button>
      <p data-testid="record">{record}</p>
      <fieldset>
        <Toggle
          data-testid="mute"
          disabled={locked}
          pressed={pressed}
          onPressedChange={setPressed}
        >
          {({ disabled, pressed }) => {
            if (disabled) return 'Sound control disabled'
            return pressed ? 'Restore sound' : 'Mute'
          }}
        </Toggle>
      </fieldset>
      <button type="button" onClick={() => setPressed(false)}>
        Reset mute
      </button>
    </main>
  )
}
