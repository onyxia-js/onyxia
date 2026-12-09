import styles from './controls.module.css'
import { Radio, RadioGroup } from 'one/ui'
import { tabs } from '@ui-sdk/core/tabs'
import type { ReactNode } from 'react'
import { createParts } from '../ui-sdk/index'
import type { ControlOption } from './select'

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
}

/** A single choice from a group of segments. */
export type SegmentedControlProps = Choices & {
  /** Displayed segments in order. */
  options: readonly ControlOption[]
  /** Name for form submission. */
  name?: string
}

/** A shared segmented choice with One's radio selection and arrow-key navigation. */
export function SegmentedControl({
  label,
  options,
  defaultValue,
  fill,
  ...props
}: SegmentedControlProps) {
  return (
    <RadioGroup
      {...props}
      defaultValue={
        defaultValue ?? options.find((item) => !item.disabled)?.value
      }
      aria-label={label}
      className={styles['ox-control-segments']}
      data-fill={fill || undefined}
    >
      {options.map((item) => (
        <Radio.Root
          key={item.value}
          value={item.value}
          disabled={item.disabled}
          className={styles['ox-control-segment']}
        >
          {item.label}
        </Radio.Root>
      ))}
    </RadioGroup>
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

/** A shared tab strip with UI SDK's roving focus and panel semantics. */
export function Tabs({
  label,
  options,
  value,
  defaultValue,
  onValueChange,
  fill,
  disabled,
  activateOnFocus = true,
  keepMounted,
}: TabsProps) {
  return (
    <TabParts.Root
      className={styles['ox-control-tabs']}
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
        className={styles['ox-control-segments']}
        data-fill={fill || undefined}
      >
        {options.map((item) => (
          <TabParts.Tab
            key={item.value}
            value={item.value}
            disabled={disabled || item.disabled}
            className={styles['ox-control-segment']}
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
