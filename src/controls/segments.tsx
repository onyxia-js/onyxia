import type { Value as MotionValue } from 'one/values'
import { useControlProgress } from 'onyxia/controls/motion.js'

import { useLayoutEffect } from 'react'
import { useWindowSize } from 'one'
import { useRef } from 'react'
import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'
import type { ControlOption } from 'onyxia/controls/select.js'

type Choices = {
  /** Accessible name of the choices. */
  label: string
  /** Controlled selected value. */
  value?: string
  /** Initial uncontrolled value. The first enabled option is the default. */
  defaultValue?: string
  /** Receives the selected value. */
  onValueChange?: (value: string) => void
  /** Disables all choices. */
  disabled?: boolean
  /** Lets the segments share the available width. */
  fill?: boolean
  /** Extra CSS class on the root. */
  className?: string
}

/** A single choice from a group of segments. */
export type SegmentedControlProps = Choices & {
  /** Displayed segments in order. */
  options: readonly ControlOption[]
  /** Name for form submission. */
  name?: string
}

/**
 * A segmented choice styled by Onyxia and backed by native radio inputs.
 *
 * @featured
 */
export function SegmentedControl({
  label,
  options,
  value,
  defaultValue,
  onValueChange,
  disabled,
  fill,
  name,
  className,
}: SegmentedControlProps) {
  const id = useId()
  const radioName = name ?? id
  const initialValue = defaultValue ?? options.find((item) => !item.disabled)?.value

  const [inner, setInner] = useState(initialValue)
  const selected = value ?? inner

  return (
    <fieldset
      className={cx(styles.segments, className)}
      data-fill={fill || undefined}
      disabled={disabled}
    >
      <legend className={styles.visuallyHidden}>{label}</legend>
      {options.map((item) => (
        <label
          key={item.value}
          className={styles.segment}
          data-disabled={item.disabled || disabled || undefined}
          data-selected={selected === item.value || undefined}
        >
          <input
            type="radio"
            name={radioName}
            value={item.value}
            className={styles.visuallyHidden}
            disabled={item.disabled}
            checked={selected === item.value}
            onChange={(event) => {
              if (event.currentTarget.checked) {
                if (value === undefined) {
                  setInner(item.value)
                }

                onValueChange?.(item.value)
              }
            }}
          />
          <span>{item.label}</span>
        </label>
      ))}
    </fieldset>
  )
}

/** A tab and its associated panel. */
export type TabOption = Omit<ControlOption, 'description'> & {
  /** Content of the tab panel. */
  panel: ReactNode
}

/** A tab list and its selection policy. */
export type TabsProps = Choices & {
  /** Render an indicator with animated offset and width in pixels. */
  renderIndicator?: (state: {
    /** Horizontal distance from the tab list start in pixels. */
    indicatorOffset: MotionValue<number>
    /** Selected tab width in pixels. */
    indicatorSize: MotionValue<number>
  }) => ReactNode
  /** Tabs and their panels in display order. */
  options: readonly TabOption[]
  /** Activates a tab when arrow-key navigation focuses it. Defaults to true. */
  activateOnFocus?: boolean
  /** Keeps inactive panels mounted for local component state. */
  keepMounted?: boolean
}

/**
 * A shared tab strip with roving focus and panel semantics.
 *
 * @featured
 */
export function Tabs({
  label,
  options,
  value,
  defaultValue,
  onValueChange,
  fill,
  disabled,
  className,
  renderIndicator,
  activateOnFocus = true,
  keepMounted,
}: TabsProps) {
  const id = useId()
  const [inner, setInner] = useState(defaultValue)
  const refs = useRef(new Map<string, HTMLButtonElement>())
  const enabled = options.filter((item) => !item.disabled)
  const selected = value ?? inner ?? enabled[0]?.value
  const list = useRef<HTMLDivElement>(null)
  const { width } = useWindowSize()
  const [bounds, setBounds] = useState({ offset: 0, size: 0 })

  useLayoutEffect(() => {
    if (!renderIndicator) {
      return
    }

    const measure = () => {
      const rect = refs.current.get(selected)?.getBoundingClientRect()
      const container = list.current?.getBoundingClientRect()

      if (rect && container) {
        setBounds((old) =>
          old.offset === rect.left - container.left && old.size === rect.width
            ? old
            : { offset: rect.left - container.left, size: rect.width },
        )
      }
    }

    measure()

    const frame = requestAnimationFrame(measure)

    return () => cancelAnimationFrame(frame)
  }, [selected, width, options, fill, renderIndicator])

  const indicatorOffset = useControlProgress(bounds.offset, 'reposition')
  const indicatorSize = useControlProgress(bounds.size, 'reposition')
  function select(next: string) {
    if (disabled || selected === next) {
      return
    }

    if (value === undefined) {
      setInner(next)
    }

    onValueChange?.(next)
  }

  return (
    <div className={cx(styles.tabs, className)}>
      <div
        ref={list}
        style={renderIndicator ? { position: 'relative' } : undefined}
        role="tablist"
        aria-label={label}
        className={styles.segments}
        data-fill={fill || undefined}
      >
        {options.map((item, index) => (
          <button
            type="button"
            role="tab"
            key={item.value}
            id={id + '-tab-' + index}
            aria-selected={selected === item.value}
            aria-controls={id + '-panel-' + index}
            tabIndex={selected === item.value ? 0 : -1}
            disabled={disabled || item.disabled}
            className={styles.segment}
            ref={(el) => {
              if (el) {
                refs.current.set(item.value, el)
              } else {
                refs.current.delete(item.value)
              }
            }}
            onClick={() => select(item.value)}
            onKeyDown={(event) => {
              const at = enabled.indexOf(item)
              const pos =
                event.key === 'ArrowRight'
                  ? at + 1
                  : event.key === 'ArrowLeft'
                    ? at - 1
                    : event.key === 'Home'
                      ? 0
                      : event.key === 'End'
                        ? enabled.length - 1
                        : undefined

              if (pos === undefined) {
                return
              }

              event.preventDefault()

              const next = enabled[(pos + enabled.length) % enabled.length]

              refs.current.get(next.value)?.focus()
              if (activateOnFocus) {
                select(next.value)
              }
            }}
          >
            {item.label}
          </button>
        ))}
        {renderIndicator?.({ indicatorOffset, indicatorSize })}
      </div>
      {options.map((item, index) =>
        keepMounted || selected === item.value ? (
          <div
            role="tabpanel"
            key={item.value}
            hidden={selected !== item.value}
            id={id + '-panel-' + index}
            aria-labelledby={id + '-tab-' + index}
          >
            {item.panel}
          </div>
        ) : null,
      )}
    </div>
  )
}
