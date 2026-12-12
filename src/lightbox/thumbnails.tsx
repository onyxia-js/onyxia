import { useDeriveFields, type Value } from 'one/values'
import { useLayoutEffect, useRef, useState } from 'react'
import type { Rect } from './math'
import { thumbnailBox } from './thumbnail-layout'
import styles from './viewer.module.css'

type ThumbnailItem = {
  src: string
  alt: string
  poster?: string
  type?: 'image' | 'video'
}

type ThumbnailStripProps = {
  items: readonly ThumbnailItem[]
  index: number
  trackOffset: Value<number>
  viewportWidth: number
  onSelect(index: number): void
}

/** Thumbnail selection whose indicator follows fractional page progress. */
export function ThumbnailStrip({
  items,
  index,
  trackOffset,
  viewportWidth,
  onSelect,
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
  }, [items, viewportWidth])

  useLayoutEffect(() => {
    const viewport = scroll.current
    const selected = buttons.current.get(index)

    if (!viewport || !selected) {
      return
    }

    const bounds = viewport.getBoundingClientRect()
    const box = selected.getBoundingClientRect()

    if (box.left < bounds.left) {
      viewport.scrollLeft += box.left - bounds.left
    } else if (box.right > bounds.right) {
      viewport.scrollLeft += box.right - bounds.right
    }
  }, [index, items])

  return (
    <div ref={scroll} className={styles.thumbnailScroll}>
      <div ref={row} className={styles.thumbnailRow}>
        {items.map((item, itemIndex) => (
          <button
            key={`${item.src}:${itemIndex}`}
            type="button"
            ref={(node) => {
              if (node) {
                buttons.current.set(itemIndex, node)
              } else {
                buttons.current.delete(itemIndex)
              }
            }}
            className={styles.thumbnail}
            aria-label={`Show ${item.alt}`}
            aria-current={itemIndex === index ? 'true' : undefined}
            onClick={() => onSelect(itemIndex)}
          >
            {item.type === 'video' && !item.poster ? (
              'Video'
            ) : (
              <img
                src={item.type === 'video' ? item.poster : item.src}
                alt=""
                className={styles.thumbnailImage}
              />
            )}
          </button>
        ))}
        {boxes.size > 0 && (
          <div
            aria-hidden="true"
            className={styles.thumbnailIndicator}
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
