import {
  defineUniversalComponent,
  universalPlan,
  universalValue,
  universalComponent,
  useState,
  useRef,
} from 'octane/universal/native'

type Option = { value: string; label: string; description?: string; disabled?: boolean }
type Kind = 'radio' | 'multiple' | 'segments'
const group = universalPlan('one', {
  kind: 'host',
  type: 'box',
  bindings: [
    ['style', 0],
    ['className', 1],
  ],
  children: [
    { kind: 'host', type: 'div', bindings: [['style', 2]], children: [{ kind: 'text', slot: 3 }] },
    { kind: 'host', type: 'div', bindings: [['style', 4]], children: [{ kind: 'slot', slot: 5 }] },
  ],
})

const item = universalPlan('one', {
  kind: 'host',
  type: 'box',
  bindings: [
    ['onPress', 0],
    ['switchState', 1],
    ['style', 2],
  ],
  children: [{ kind: 'text', slot: 3 }],
})

const caption = { fontSize: 15, fontWeight: 600, color: '#293e56' }
const Choice = defineUniversalComponent('one', ({ press, state, horizontal, text }) =>
  universalValue(item, [
    press,
    state,
    {
      display: 'flex',
      justifyContent: 'center',
      minHeight: 44,
      padding: '8px 10px',
      boxSizing: 'border-box',
      ...(horizontal ? { flex: 1 } : {}),
      borderRadius: 10,
      backgroundColor: state.checked ? '#d2f6ea' : '#ffffff',
      border: state.checked ? '1px solid #08755e' : '1px solid #cbd6e4',
      color: state.checked ? '#075945' : '#283958',
      opacity: state.disabled ? 0.55 : 1,
    },
    text,
  ]),
)

function choices(kind: Kind) {
  return defineUniversalComponent('one', function Choices(props) {
    const { options, label, value, defaultValue, onValueChange, disabled, readOnly, className } =
      props

    const multiple = kind === 'multiple'
    const horizontal = kind === 'segments' || props.horizontal
    const [inner, setInner] = useState(
      defaultValue ??
        (multiple
          ? []
          : kind === 'segments'
            ? options.find((o: Option) => !o.disabled)?.value
            : null),
      0,
    )

    const token = useRef({}, 1)
    const selected = value === undefined ? inner : value
    const rows = options.map((option: Option, index: number) => {
      const checked = multiple ? selected.includes(option.value) : selected === option.value
      const blocked = !!(disabled || readOnly || option.disabled)
      function press() {
        if (blocked || (!multiple && checked)) {
          return
        }

        const next = !multiple
          ? option.value
          : checked
            ? selected.filter((s: string) => s !== option.value)
            : [...new Set([...selected, option.value])]

        if (value === undefined) {
          setInner(next)
        }

        onValueChange?.(next)
      }

      const text = option.label + (option.description ? '\n' + option.description : '')
      const state = {
        label: label + ', ' + text,
        disabled: blocked,
        checked,
        checkbox: multiple,
        radio: !multiple,
        group: token.current,
        index,
      }

      return universalComponent('one', Choice, { press, state, horizontal, text }, option.value)
    })

    return universalValue(group, [
      { display: 'flex', flexDirection: 'column', gap: 6 },
      className,
      caption,
      label,
      { display: 'flex', flexDirection: horizontal ? 'row' : 'column', gap: 6 },
      rows,
    ])
  })
}

export const RadioList = choices('radio')
export const CheckboxList = choices('multiple')
export const SegmentedControl = choices('segments')

const progress = universalPlan('one', {
  kind: 'host',
  type: 'box',
  bindings: [
    ['style', 0],
    ['className', 1],
    ['progress', 2],
  ],
  children: [
    { kind: 'text', slot: 3 },
    {
      kind: 'host',
      type: 'div',
      bindings: [['style', 4]],
      children: [{ kind: 'host', type: 'div', bindings: [['style', 5]] }],
    },
  ],
})

const colors = {
  accent: '#1565c0',
  success: '#08755e',
  warning: '#b65c00',
  error: '#c43d42',
  neutral: '#54667b',
}

export const ProgressBar = defineUniversalComponent(
  'one',
  ({
    label,
    value,
    min = 0,
    max = 100,
    variant = 'accent',
    className,
    hideLabel,
    showValue,
    format,
    locale,
    'aria-label': name,
  }) => {
    const share =
      value === null
        ? 0
        : max <= min
          ? Number(value >= max)
          : Math.min(1, Math.max(0, (value - min) / (max - min)))

    const formatted =
      value === null
        ? 'In progress'
        : new Intl.NumberFormat(locale, format ?? { style: 'percent' }).format(
            format ? value : share,
          )

    return universalValue(progress, [
      { display: 'flex', flexDirection: 'column', gap: 6 },
      className,
      { label: name ?? label, value: formatted },
      [!hideLabel && label, (showValue || value === null) && formatted].filter(Boolean).join(' · '),
      { height: 8, borderRadius: 4, backgroundColor: '#d5dfe8' },
      { height: 8, borderRadius: 4, width: share * 100 + '%', backgroundColor: colors[variant] },
    ])
  },
)
