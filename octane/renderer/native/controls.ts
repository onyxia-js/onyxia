import {
  defineUniversalComponent,
  universalPlan,
  universalValue,
  useRef,
  useState,
} from 'octane/universal/native'

// One's transaction host uses a press recognizer and an accessibility record
// for a switch. Keep the displayed value and the announced value in sync.
const toggle = universalPlan('one', {
  kind: 'host',
  type: 'box',
  bindings: [
    ['onPress', 0],
    ['switchState', 1],
  ],
  children: [{ kind: 'text', slot: 2 }],
})

export const Switch = defineUniversalComponent(
  'one',
  function Switch({
    label,
    checked,
    defaultChecked = false,
    disabled,
    readOnly,
    onCheckedChange,
    changeAction,
    onChangeError,
    'aria-label': ariaLabel,
  }) {
    const [inner, setInner] = useState(defaultChecked, 0)
    const [pending, setPending] = useState(false, 1)
    const busy = useRef(false, 2)
    const current = checked ?? inner
    const name = ariaLabel ?? label ?? 'Switch'
    async function change() {
      if (disabled || readOnly || busy.current) {
        return
      }

      const next = !current
      let canceled = false
      const details = {
        reason: 'press',
        event: undefined,
        cancel() {
          canceled = true
        },
        get canceled() {
          return canceled
        },
      }

      onCheckedChange?.(next, details)
      if (canceled) {
        return
      }

      setInner(next)
      if (!changeAction) {
        return
      }

      busy.current = true
      setPending(true)
      try {
        await changeAction(next)
      } catch (error) {
        setInner(current)
        if (checked !== undefined) {
          onCheckedChange?.(current, details)
        }

        onChangeError?.(error)
      } finally {
        busy.current = false
        setPending(false)
      }
    }

    return universalValue(toggle, [
      change,
      { label: name, checked: current, disabled: !!disabled || !!readOnly || pending },
      (label ?? name) + (current ? ' · On' : ' · Off'),
    ])
  },
)
