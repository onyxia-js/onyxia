import { Accordion as OneAccordion } from 'one/ui'
import type { ComponentProps, ReactNode } from 'react'
import { cx } from '../cx/index.js'
import { DisclosureChevron } from './collapsible'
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

/** Open state, sections, and focus behavior of a themed accordion. */
export type AccordionProps = Pick<
  ComponentProps<typeof OneAccordion.Root>,
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'multiple'
  | 'disabled'
  | 'loopFocus'
  | 'keepMounted'
> & {
  /** Sections in display and keyboard order. */
  sections: readonly AccordionSection[]
  /** Accessible name of the group. */
  label?: string
  /** Extra CSS class on the group. */
  className?: string
}

/**
 * A group of collapsible sections with shared One keyboard navigation.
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
    <OneAccordion.Root
      {...props}
      aria-label={label}
      className={cx(styles.accordion, className)}
    >
      {sections.map((section) => (
        <OneAccordion.Item
          key={section.value}
          value={section.value}
          disabled={section.disabled}
          className={styles.disclosure}
        >
          <OneAccordion.Header className={styles.accordionHeader}>
            <OneAccordion.Trigger
              className={cx(styles.box, styles.disclosureTrigger)}
            >
              {section.title}
              <DisclosureChevron />
            </OneAccordion.Trigger>
          </OneAccordion.Header>
          <OneAccordion.Panel className={styles.disclosurePanel}>
            {section.children}
          </OneAccordion.Panel>
        </OneAccordion.Item>
      ))}
    </OneAccordion.Root>
  )
}
