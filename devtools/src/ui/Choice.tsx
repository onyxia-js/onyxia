import { useWindowSize } from 'one'
import { useSelect } from 'onyxia/controls'
import { cx } from 'onyxia/cx'
import { composeProps } from 'onyxia/polish'
import { type Ref, useState } from 'react'
import { Icon } from './Icon.js'
import styles from './devtools.module.css'

type Scalar = string | number | boolean

export function Choice<V extends Scalar>({
  ref,
  label,
  options,
  value,
  onChange,
  disabled,
  focusableWhenDisabled,
  invalid,
  required,
  describedBy,
}: {
  ref?: Ref<HTMLButtonElement>
  label: string
  options: readonly V[]
  value: V | undefined
  onChange(value: NoInfer<V>): void
  disabled?: boolean
  focusableWhenDisabled?: boolean
  invalid?: boolean
  required?: boolean
  describedBy?: string
}) {
  const { height } = useWindowSize()
  const [placement, setPlacement] = useState<{ above: boolean; maxHeight: number; top?: number }>()
  const values = new Map([...new Set(options)].map((item) => [JSON.stringify(item), item]))
  const field = useSelect({
    label,
    disabled: disabled || !options.length,
    value: value === undefined ? null : JSON.stringify(value),
    options: Array.from(values, ([key, item]) => ({
      value: key,
      // Quote ambiguous strings so a numeric 2 and a text "2" remain distinguishable.
      label: typeof item === 'string' && (!item.trim() || values.has(item)) ? key : String(item),
    })),
    presentation: 'popover',
    onValueChange(key) {
      const next = values.get(key)

      if (next !== undefined) {
        onChange(next)
      }
    },
  })

  // useSelect blocks interaction. Keep the active trigger focused during a live update.
  const retainFocus = disabled && focusableWhenDisabled && options.length > 0
  const trigger = field.triggerProps.ref

  function position() {
    const button = trigger.current

    if (!button) {
      return
    }

    const rect = button.getBoundingClientRect()
    const bounds = button.closest?.('[data-choice-boundary]')?.getBoundingClientRect()
    const top = rect.top - Math.max(0, bounds?.top ?? 0)
    const bottom = Math.min(height, bounds?.bottom ?? height) - rect.bottom

    // In a short inspector the trigger can occupy half of the scroll area.
    // Let the menu cover it so even wrapped options have room to scroll.
    if (Math.max(top, bottom) < 56) {
      setPlacement({ above: false, top: -top, maxHeight: top + rect.height + bottom })
      return
    }

    const above = top > bottom && bottom < Math.min(240, values.size * 24 + 12)

    // Keep the list scrollable inside the inspector, clear of its fixed footer.
    setPlacement({
      above,
      maxHeight: Math.min(240, height * 0.4, (above ? top : bottom) - 4),
    })
  }

  return (
    <fieldset {...field.rootProps} aria-labelledby={undefined} className={styles.choice}>
      <button
        {...composeProps(field.triggerProps, { ref })}
        aria-labelledby={undefined}
        aria-label={label}
        disabled={retainFocus ? false : field.triggerProps.disabled}
        aria-disabled={retainFocus || undefined}
        tabIndex={retainFocus ? -1 : field.triggerProps.tabIndex}
        data-testid={`choice-trigger-${label}`}
        aria-invalid={invalid}
        aria-required={required}
        aria-describedby={[field.summaryProps.id, describedBy].filter(Boolean).join(' ')}
        className={cx(styles.button, styles.input, styles.choiceTrigger)}
        onClick={() => {
          if (!field.open) {
            position()
          }

          field.triggerProps.onClick()
        }}
        onKeyDown={(event) => {
          if (!field.open) {
            position()
          }

          field.triggerProps.onKeyDown(event)
        }}
      >
        <span {...field.summaryProps} className={styles.choiceText}>
          {field.summary || (value === undefined ? 'Choose…' : String(value))}
        </span>
        <Icon name="down" />
      </button>
      {field.open && (
        <div
          {...field.listProps}
          aria-labelledby={undefined}
          aria-label={label}
          style={{ maxHeight: placement?.maxHeight, top: placement?.top }}
          className={cx(styles.menu, styles.choiceList, placement?.above && styles.choiceAbove)}
        >
          {field.rows.map((row) => (
            <button
              key={row.key}
              {...row.props}
              data-testid={`choice-${label}-${row.label}`}
              className={cx(styles.button, styles.choiceItem)}
            >
              <span className={styles.choiceText}>{row.label}</span>
              {row.selected && <Icon name="check" />}
            </button>
          ))}
        </div>
      )}
    </fieldset>
  )
}
