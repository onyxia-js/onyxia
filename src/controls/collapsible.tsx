import { collapsible } from '@ui-sdk/core/collapsible'
import type { ComponentProps, ReactNode } from 'react'
import { cx } from 'onyxia/cx/index.js'
import { createParts } from 'onyxia/ui-sdk/index.js'
import styles from './controls.module.css'

const CollapsibleParts = createParts(collapsible, {
  root: 'div',
  trigger: 'button',
  panel: 'div',
})

/** A single section that can be opened or closed. */
export type CollapsibleProps = Omit<
  ComponentProps<typeof CollapsibleParts.Root>,
  'children' | 'className'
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

/** An Onyxia-styled disclosure using shared keyboard and panel behavior. */
export function Collapsible({
  trigger,
  children,
  keepMounted,
  className,
  ...props
}: CollapsibleProps) {
  return (
    <CollapsibleParts.Root
      {...props}
      className={cx(styles.disclosure, className)}
    >
      <CollapsibleParts.Trigger
        className={cx(styles.box, styles.disclosureTrigger)}
      >
        {trigger}
        <DisclosureChevron />
      </CollapsibleParts.Trigger>
      <CollapsibleParts.Panel
        keepMounted={keepMounted}
        className={styles.disclosurePanel}
      >
        {children}
      </CollapsibleParts.Panel>
    </CollapsibleParts.Root>
  )
}
