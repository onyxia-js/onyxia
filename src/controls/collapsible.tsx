import { Collapsible as OneCollapsible } from 'one/ui'
import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../cx/index.js'
import styles from './controls.module.css'

/** A single section that can be opened or closed. */
export type CollapsibleProps = Pick<
  ComponentProps<typeof OneCollapsible.Root>,
  'open' | 'defaultOpen' | 'onOpenChange' | 'disabled' | 'id'
> & {
  /** Content of the button that toggles the panel. */
  trigger: ReactNode
  /** Content shown inside the open panel. */
  children: ReactNode
  /** Retains the panel and its local state while closed. */
  keepMounted?: boolean
  /** Extra CSS class on the outer section. */
  className?: string
}

export function DisclosureChevron() {
  return (
    <svg
      aria-hidden
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={styles.disclosureChevron}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

/** A themed disclosure built on One's accessible trigger and panel. */
export function Collapsible({
  trigger,
  children,
  keepMounted,
  className,
  ...props
}: CollapsibleProps) {
  return (
    <OneCollapsible.Root
      {...props}
      className={cx(styles.disclosure, className)}
    >
      <OneCollapsible.Trigger
        className={cx(styles.box, styles.disclosureTrigger)}
      >
        {trigger}
        <DisclosureChevron />
      </OneCollapsible.Trigger>
      <OneCollapsible.Panel
        keepMounted={keepMounted}
        className={styles.disclosurePanel}
      >
        {children}
      </OneCollapsible.Panel>
    </OneCollapsible.Root>
  )
}
