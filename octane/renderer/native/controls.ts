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
    ['style', 3],
    ['className', 4],
  ],
  children: [{ kind: 'text', slot: 2 }],
})

export const Switch = defineUniversalComponent(
  'one',
  function Switch({
    label,
    style,
    className,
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
      style,
      className,
    ])
  },
)

const checkbox = universalPlan('one', {
  kind: 'host',
  type: 'box',
  bindings: [
    ['onPress', 0],
    ['switchState', 1],
    ['style', 2],
    ['className', 4],
  ],
  children: [{ kind: 'text', slot: 3 }],
})

export const CheckboxInput = defineUniversalComponent(
  'one',
  function CheckboxInput({
    label,
    description,
    checked,
    defaultChecked = false,
    indeterminate = false,
    disabled,
    readOnly,
    onChange,
    onClick,
    style,
    className,
    'aria-label': ariaLabel,
    name,
    value = 'on',
  }) {
    const [inner, setInner] = useState(defaultChecked, 0)
    const current = checked ?? inner
    const title = ariaLabel ?? label

    if (
      typeof title !== 'string' ||
      typeof label !== 'string' ||
      (description != null && typeof description !== 'string')
    ) {
      throw Error('Native CheckboxInput requires text labels and descriptions')
    }

    function press() {
      if (disabled) {
        return
      }

      const target = { name, value, checked: !current, indeterminate: false }
      const event = {
        target,
        currentTarget: target,
        defaultPrevented: !!readOnly,
        preventDefault() {
          this.defaultPrevented = true
        },
      }

      onClick?.(event)
      if (event.defaultPrevented) {
        return
      }

      setInner(!current)
      onChange?.(event)
    }

    return universalValue(checkbox, [
      press,
      {
        checkbox: true,
        label: description ? title + ', ' + description : title,
        checked: current,
        mixed: indeterminate,
        disabled: !!disabled || !!readOnly,
      },
      style,
      label +
        ' · ' +
        (indeterminate ? 'Mixed' : current ? 'Checked' : 'Unchecked') +
        (description ? '\n' + description : ''),
      className,
    ])
  },
)
