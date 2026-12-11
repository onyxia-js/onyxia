import { accordion } from '@ui-sdk/core/accordion'
import type { ComponentProps, ReactNode } from 'react'
import { cx } from 'onyxia/cx/index.js'
import { createParts } from 'onyxia/ui-sdk/index.js'
import { DisclosureChevron } from 'onyxia/controls/collapsible.js'
import styles from './controls.module.css'

/** A named section inside a disclosure group. */
export type AccordionSection = {
  /** Unique identifier used in the list of open sections. */
  value: string
  /** Visible content of the section's trigger. */
  title: ReactNode
  /** Content available when this section is open. */
  children: ReactNode
  /** Disables this section's trigger. */
  disabled?: boolean
}

/** Open state and sections of a themed accordion. */
export type AccordionProps = Omit<
  ComponentProps<typeof AccordionParts.Root>,
  'children' | 'className' | 'aria-label'
> & {
  /** Sections in display and keyboard order. */
  sections: readonly AccordionSection[]
  /** Accessible name of the group. */
  label?: string
  /** Extra CSS class on the group. */
  className?: string
}

const AccordionParts = createParts(accordion, {
  root: 'div',
  item: 'div',
  header: 'div',
  trigger: 'button',
  panel: 'div',
})

/**
 * A group of expandable sections with shared state and keyboard behavior.
 *
 * @featured
 */
export function Accordion({
  sections,
  label,
  className,
  ...props
}: AccordionProps) {
  return (
    <AccordionParts.Root
      {...props}
      aria-label={label}
      className={cx(styles.accordion, className)}
    >
      {sections.map((section) => (
        <AccordionParts.Item
          key={section.value}
          value={section.value}
          disabled={section.disabled}
          className={styles.disclosure}
        >
          <AccordionParts.Header className={styles.accordionHeader}>
            <AccordionParts.Trigger
              className={cx(styles.box, styles.disclosureTrigger)}
            >
              {section.title}
              <DisclosureChevron />
            </AccordionParts.Trigger>
          </AccordionParts.Header>
          <AccordionParts.Panel className={styles.disclosurePanel}>
            {section.children}
          </AccordionParts.Panel>
        </AccordionParts.Item>
      ))}
    </AccordionParts.Root>
  )
}
