import type { PresentationMotion } from 'onyxia/controls/motion.js'
import type { Popover } from 'one/ui'
import { Preview } from 'onyxia/controls/popup.js'
import { type ComponentProps, useState } from 'react'

type HoverCardOptions = ComponentProps<typeof Popover.Root> &
  ComponentProps<typeof Popover.Trigger> & { defaultOpen?: boolean }

type HoverCardContentProps = ComponentProps<typeof Popover.Popup>

import type { ReactNode } from 'react'
import { cx } from 'onyxia/cx/index.js'
import styles from './controls.module.css'

/** A link and its optional hover or keyboard-focus preview. */
export type HoverCardProps = Pick<
  HoverCardOptions,
  'open' | 'defaultOpen' | 'onOpenChange' | 'delay' | 'closeDelay' | 'disabled'
> &
  Pick<HoverCardContentProps, 'side' | 'align' | 'sideOffset'> & {
    /** Bind live values to the preview surface. */
    motion?: PresentationMotion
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

/** Previews a link while leaving its normal navigation available. */
export function HoverCard({
  motion,
  href,
  children,
  content,
  label,
  className,
  triggerClassName,
  side = 'top',
  align = 'center',
  sideOffset = 6,
  open,
  defaultOpen = false,
  onOpenChange,
  disabled,
  delay,
  closeDelay,
}: HoverCardProps) {
  const [inner, setInner] = useState(defaultOpen)

  return (
    <Preview.Root
      disableFocus
      open={!disabled && (open ?? inner)}
      onOpenChange={(next, details) => {
        if (details.reason === 'trigger-press') {
          return
        }

        onOpenChange?.(next, details)
        if (!details.canceled) {
          setInner(next)
        }
      }}
    >
      <Preview.Trigger
        openOnHover={!disabled}
        delay={delay}
        closeDelay={closeDelay}
        render={
          <a href={href} className={triggerClassName}>
            {children}
          </a>
        }
      />
      <Preview.Viewport>
        <Preview.Popup
          motion={motion}
          {...{ side, align, sideOffset }}
          aria-label={label}
          className={cx(styles.surface, styles.hoverCard, className)}
        >
          {content}
        </Preview.Popup>
      </Preview.Viewport>
    </Preview.Root>
  )
}
