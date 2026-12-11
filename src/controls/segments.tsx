import { tabs } from '@ui-sdk/core/tabs'
import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { cx } from 'onyxia/cx/index.js'
import { createParts } from 'onyxia/ui-sdk/index.js'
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
  const initialValue =
    defaultValue ?? options.find((item) => !item.disabled)?.value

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
  /** Tabs and their panels in display order. */
  options: readonly TabOption[]
  /** Activates a tab when arrow-key navigation focuses it. Defaults to true. */
  activateOnFocus?: boolean
  /** Keeps inactive panels mounted for local component state. */
  keepMounted?: boolean
}

const TabParts = createParts(tabs, {
  root: 'div',
  list: 'div',
  tab: 'button',
  panel: 'div',
})

/**
 * A shared tab strip with UI SDK's roving focus and panel semantics.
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
  activateOnFocus = true,
  keepMounted,
}: TabsProps) {
  return (
    <TabParts.Root
      className={cx(styles.tabs, className)}
      value={value}
      defaultValue={defaultValue}
      activation={activateOnFocus ? 'automatic' : 'manual'}
      onValueChange={(next) => {
        if (next != null) {
          onValueChange?.(next)
        }
      }}
    >
      <TabParts.List
        aria-label={label}
        className={styles.segments}
        data-fill={fill || undefined}
      >
        {options.map((item) => (
          <TabParts.Tab
            key={item.value}
            value={item.value}
            disabled={disabled || item.disabled}
            className={styles.segment}
          >
            {item.label}
          </TabParts.Tab>
        ))}
      </TabParts.List>
      {options.map((item) => (
        <TabParts.Panel
          key={item.value}
          value={item.value}
          keepMounted={keepMounted}
        >
          {item.panel}
        </TabParts.Panel>
      ))}
    </TabParts.Root>
  )
}
