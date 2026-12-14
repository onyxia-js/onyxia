import { useDeriveFields, type Value } from 'one/values'
import {
  Fragment,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import type { Rect } from './math'
import { thumbnailBox } from './thumbnail-layout'
import styles from './viewer.module.css'

type ThumbnailItem = {
  src: string
  alt: string
  poster?: string
  type?: 'image' | 'video'
}

/** Attributes to forward to a replacement thumbnail button. */
export interface LightboxThumbnailButtonProps {
  /** Prevents a thumbnail from submitting an enclosing form. */
  type: 'button'
  /** Registers the button for selection scrolling and indicator measurement. */
  ref(node: HTMLButtonElement | null): void
  /** Viewer and app classes for the thumbnail. */
  className: string
  /** Accessible name of the media item. */
  'aria-label': string
  /** Identifies the current item. */
  'aria-current'?: 'true'
  /** Selects the item. */
  onClick(): void
  /** Item preview or app-provided contents. */
  children: ReactNode
}

type ThumbnailStripProps = {
  items: readonly ThumbnailItem[]
  index: number
  trackOffset: Value<number>
  viewportWidth: number
  onSelect(index: number): void
  label(alt: string, index: number): string
  videoPlaceholder: string
  unstyled?: boolean
  className?: string
  orientation?: 'horizontal' | 'vertical'
  renderButton?: (
    props: LightboxThumbnailButtonProps,
    state: { index: number; selected: boolean },
  ) => ReactNode
  renderThumbnail?: (
    item: ThumbnailItem,
    index: number,
    selected: boolean,
  ) => ReactNode
  classNames?: {
    thumbnailScroll?: string
    thumbnailRow?: string
    thumbnail?: string
    thumbnailImage?: string
    thumbnailIndicator?: string
  }
}

function partClass(...classes: (string | false | undefined)[]): string {
  return classes.filter(Boolean).join(' ')
}

/** Thumbnail selection whose indicator follows fractional page progress. */
export function ThumbnailStrip({
  items,
  index,
  trackOffset,
  viewportWidth,
  onSelect,
  label,
  videoPlaceholder,
  classNames,
  className,
  orientation = 'horizontal',
  unstyled,
  renderThumbnail,
  renderButton,
}: ThumbnailStripProps) {
  const scroll = useRef<HTMLDivElement | null>(null)
  const row = useRef<HTMLDivElement | null>(null)
  const buttons = useRef(new Map<number, HTMLButtonElement>())
  const [boxes, setBoxes] = useState<Map<number, Rect>>(() => new Map())
  const indicator = useDeriveFields(() => {
    const progress =
      index - (viewportWidth ? trackOffset.get() / viewportWidth : 0)

    const box = thumbnailBox(boxes, progress)

    return {
      x: box?.x ?? 0,
      y: box?.y ?? 0,
      width: box?.w ?? 0,
      height: box?.h ?? 0,
    }
  }, [boxes, index, trackOffset, viewportWidth])

  useLayoutEffect(() => {
    const origin = row.current?.getBoundingClientRect()

    if (!origin) {
      return
    }

    const next = new Map<number, Rect>()

    for (const [key, button] of buttons.current) {
      const box = button.getBoundingClientRect()

      if (box.width && box.height) {
        next.set(key, {
          x: box.left - origin.left,
          y: box.top - origin.top,
          w: box.width,
          h: box.height,
        })
      }
    }

    setBoxes(next)
  }, [items, viewportWidth, orientation])

  useLayoutEffect(() => {
    const viewport = scroll.current
    const selected = buttons.current.get(index)

    if (!viewport || !selected) {
      return
    }

    const bounds = viewport.getBoundingClientRect()
    const box = selected.getBoundingClientRect()

    if (orientation === 'vertical') {
      if (box.top < bounds.top) {
        viewport.scrollTop += box.top - bounds.top
      } else if (box.bottom > bounds.bottom) {
        viewport.scrollTop += box.bottom - bounds.bottom
      }
    } else if (box.left < bounds.left) {
      viewport.scrollLeft += box.left - bounds.left
    } else if (box.right > bounds.right) {
      viewport.scrollLeft += box.right - bounds.right
    }
  }, [index, items, orientation])

  return (
    <div
      ref={scroll}
      className={partClass(
        orientation === 'vertical'
          ? styles.verticalThumbnailScroll
          : styles.thumbnailScroll,
        classNames?.thumbnailScroll,
        className,
      )}
    >
      <div
        ref={row}
        className={partClass(
          styles.thumbnailRow,
          orientation === 'vertical' && styles.verticalThumbnailRow,
          classNames?.thumbnailRow,
        )}
      >
        {items.map((item, itemIndex) => {
          const selected = itemIndex === index
          const children = renderThumbnail ? (
            renderThumbnail(item, itemIndex, selected)
          ) : item.type === 'video' && !item.poster ? (
            videoPlaceholder
          ) : (
            <img
              src={item.type === 'video' ? item.poster : item.src || undefined}
              alt=""
              className={partClass(
                styles.thumbnailImage,
                classNames?.thumbnailImage,
              )}
            />
          )

          const props: LightboxThumbnailButtonProps = {
            type: 'button',
            ref(node) {
              if (node) {
                buttons.current.set(itemIndex, node)
              } else {
                buttons.current.delete(itemIndex)
              }
            },
            className: partClass(
              styles.thumbnail,
              !unstyled && styles.thumbnailTheme,
              classNames?.thumbnail,
            ),
            'aria-label': label(item.alt, itemIndex),
            'aria-current': selected ? 'true' : undefined,
            onClick: () => onSelect(itemIndex),
            children,
          }

          const key = `${item.src}:${itemIndex}`

          return renderButton ? (
            <Fragment key={key}>
              {renderButton(props, { index: itemIndex, selected })}
            </Fragment>
          ) : (
            <button key={key} {...props} type="button" />
          )
        })}
        {boxes.size > 0 && (
          <div
            aria-hidden="true"
            className={partClass(
              styles.thumbnailIndicator,
              !unstyled && styles.thumbnailIndicatorTheme,
              classNames?.thumbnailIndicator,
            )}
            motion={{
              translateX: indicator.x,
              translateY: indicator.y,
              width: indicator.width,
              height: indicator.height,
            }}
          />
        )}
      </div>
    </div>
  )
}
