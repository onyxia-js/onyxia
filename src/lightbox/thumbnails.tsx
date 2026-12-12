import { useLayoutEffect, useRef, useState } from 'react'
import type { Rect } from './math'
import { thumbnailBox } from './thumbnail-layout'
import styles from './viewer.module.css'

type ThumbnailItem = { src: string; alt: string; type?: 'image' | 'video' }

type ThumbnailStripProps = {
  items: readonly ThumbnailItem[]
  index: number
  progress: number
  onSelect(index: number): void
}

/** Thumbnail selection whose indicator follows fractional page progress. */
export function ThumbnailStrip({
  items,
  index,
  progress,
  onSelect,
}: ThumbnailStripProps) {
  const scroll = useRef<HTMLDivElement | null>(null)
  const row = useRef<HTMLDivElement | null>(null)
  const buttons = useRef(new Map<number, HTMLButtonElement>())
  const [indicator, setIndicator] = useState<Rect | null>(null)

  useLayoutEffect(() => {
    const origin = row.current?.getBoundingClientRect()

    if (!origin) {
      return
    }

    const boxes = new Map<number, Rect>()

    for (const [key, button] of buttons.current) {
      const box = button.getBoundingClientRect()

      if (box.width && box.height) {
        boxes.set(key, {
          x: box.left - origin.left,
          y: box.top - origin.top,
          w: box.width,
          h: box.height,
        })
      }
    }

    const next = thumbnailBox(boxes, progress)

    setIndicator((previous) =>
      previous?.x === next?.x &&
      previous?.y === next?.y &&
      previous?.w === next?.w &&
      previous?.h === next?.h
        ? previous
        : next,
    )
  }, [items, progress])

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
            {item.type === 'video' ? (
              'Video'
            ) : (
              <img src={item.src} alt="" className={styles.thumbnailImage} />
            )}
          </button>
        ))}
        {indicator && (
          <div
            aria-hidden="true"
            className={styles.thumbnailIndicator}
            style={{
              left: indicator.x,
              top: indicator.y,
              width: indicator.w,
              height: indicator.h,
            }}
          />
        )}
      </div>
    </div>
  )
}
