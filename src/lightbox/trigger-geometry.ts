import { intersect, objectPosition, type Rect } from './math'

type TriggerGeometry = {
  trigger: Rect
  image?: Rect
  visible?: Rect
  radius?: number
  objectFit?: 'cover' | 'contain'
  objectPosition?: readonly [number, number]
}

const rectOf = (element: Element): Rect => {
  const rect = element.getBoundingClientRect()
  return { x: rect.left, y: rect.top, w: rect.width, h: rect.height }
}

/** Measure the thumbnail and any clipping that the host exposes. */
export function measureTrigger(trigger: HTMLElement): TriggerGeometry {
  const triggerRect = rectOf(trigger)
  const owner = trigger.ownerDocument as unknown as {
    defaultView?: {
      getComputedStyle(element: Element): {
        overflowX: string
        overflowY: string
        objectFit: string
        objectPosition: string
        borderTopLeftRadius: string
      }
    }
  } | null
  const view = owner?.defaultView
  const styleOf = view?.getComputedStyle?.bind(view)

  // Native One hosts may expose geometry without browser-style computed CSS.
  if (!styleOf) return { trigger: triggerRect }

  const image =
    trigger.tagName?.toLowerCase() === 'img'
      ? trigger
      : trigger.querySelector?.('img')
  const imageRect = image ? rectOf(image) : triggerRect
  const imageStyle = image ? styleOf(image) : null
  let visible = intersect(triggerRect, imageRect)

  for (
    let parent = image?.parentElement ?? trigger.parentElement;
    parent;
    parent = parent.parentElement
  ) {
    const style = styleOf(parent)
    const box = rectOf(parent)
    const clipsX = !['visible', 'unset', ''].includes(style.overflowX)
    const clipsY = !['visible', 'unset', ''].includes(style.overflowY)
    if (clipsX || clipsY) {
      visible = intersect(visible, {
        x: clipsX ? box.x : visible.x,
        y: clipsY ? box.y : visible.y,
        w: clipsX ? box.w : visible.w,
        h: clipsY ? box.h : visible.h,
      })
    }
  }

  function radius(value: string, box: Rect) {
    const number = Number.parseFloat(value)
    if (!Number.isFinite(number)) return 0
    return value.endsWith('%')
      ? (number * Math.min(box.w, box.h)) / 100
      : number
  }

  return {
    trigger: triggerRect,
    image: imageRect,
    visible,
    radius: Math.max(
      radius(styleOf(trigger).borderTopLeftRadius, triggerRect),
      image ? radius(styleOf(image).borderTopLeftRadius, imageRect) : 0,
    ),
    objectFit:
      imageStyle?.objectFit === 'contain' ||
      imageStyle?.objectFit === 'scale-down'
        ? 'contain'
        : 'cover',
    objectPosition: imageStyle
      ? objectPosition(imageStyle.objectPosition)
      : [0.5, 0.5],
  }
}
