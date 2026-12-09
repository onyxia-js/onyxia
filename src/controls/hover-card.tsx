import {
  type HoverCardContentProps,
  type HoverCardOptions,
  hoverCard,
} from '@ui-sdk/core/hover-card'

import type { ReactNode } from 'react'
import { createParts } from '../ui-sdk/index'
import styles from './controls.module.css'
import { classNames } from './editors'

/** A link and its optional hover or keyboard-focus preview. */
export type HoverCardProps = Pick<
  HoverCardOptions,
  'open' | 'defaultOpen' | 'onOpenChange' | 'delay' | 'closeDelay' | 'disabled'
> &
  Pick<HoverCardContentProps, 'side' | 'align' | 'sideOffset'> & {
    /** Destination reached by activating the trigger link. */
    href: string
    /** Content of the trigger link. */
    children: ReactNode
    /** Content shown in the preview. */
    content: ReactNode
    /** Accessible label of the preview. */
    label?: string
    /** Extra CSS class on the preview. */
    className?: string
    /** Extra CSS class on the trigger link. */
    triggerClassName?: string
  }

const HoverParts = createParts(hoverCard, {
  trigger: 'a',
  content: 'div',
})

/** Previews a link while leaving its normal navigation available. */
export function HoverCard({
  href,
  children,
  content,
  label,
  className,
  triggerClassName,
  side = 'top',
  align = 'center',
  sideOffset = 6,
  ...options
}: HoverCardProps) {
  return (
    <HoverParts.Root {...options}>
      <HoverParts.Trigger href={href} className={triggerClassName}>
        {children}
      </HoverParts.Trigger>
      <HoverParts.Content
        side={side}
        align={align}
        sideOffset={sideOffset}
        aria-label={label}
        className={classNames(styles.surface, styles.hoverCard, className)}
      >
        {content}
      </HoverParts.Content>
    </HoverParts.Root>
  )
}
