import { Rounded } from 'onyxia/polish/corners.js'
import type { Value as MotionValue } from 'one/values'
import { type PartMotion, useControlProgress } from 'onyxia/controls/motion.js'

import { Accordion as AccordionParts } from 'one/ui'
import type { ComponentProps, ReactNode } from 'react'
import { cx } from 'onyxia/cx/index.js'
import { DisclosureChevron } from 'onyxia/controls/collapsible.js'
import styles from './controls.module.css'

/** A named section inside a disclosure group. */
export type AccordionSection = {
  /** Bind the section trigger to animated expansion progress. */
  triggerMotion?: (expandProgress: MotionValue<number>) => PartMotion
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

/**
 * A group of expandable sections with shared state and keyboard behavior.
 *
 * @featured
 */
export function Accordion({ sections, label, className, ...props }: AccordionProps) {
  return (
    <AccordionParts.Root {...props} aria-label={label} className={cx(styles.accordion, className)}>
      {sections.map((section) => (
        <AccordionParts.Item
          key={section.value}
          value={section.value}
          disabled={section.disabled}
          className={styles.disclosure}
        >
          <AccordionParts.Header className={styles.accordionHeader}>
            <AccordionParts.Trigger
              render={
                section.triggerMotion
                  ? (part, state) => (
                      <SectionTrigger
                        part={part as import('one/jsx').JSX.IntrinsicElements['button']}
                        binding={section.triggerMotion!}
                        open={state.open}
                      />
                    )
                  : (part) => (
                      <Rounded.button
                        {...(part as import('one/jsx').JSX.IntrinsicElements['button'])}
                      />
                    )
              }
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

function SectionTrigger({
  binding,
  open,
  part,
}: {
  binding: NonNullable<AccordionSection['triggerMotion']>
  open: boolean
  part: import('one/jsx').JSX.IntrinsicElements['button']
}) {
  const progress = useControlProgress(open ? 1 : 0)

  return <Rounded.button {...part} motion={binding(progress)} />
}
