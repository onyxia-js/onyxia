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
  const styleOf =
    view?.getComputedStyle?.bind(view) ??
    (typeof window === 'undefined'
      ? undefined
      : window.getComputedStyle?.bind(window))

  // Some hosts expose geometry without computed CSS.
  if (!styleOf) {
    return { trigger: triggerRect }
  }

  const image =
    trigger.tagName?.toLowerCase() === 'img'
      ? trigger
      : trigger.querySelector?.('img')

  const imageRect = image ? rectOf(image) : triggerRect
  const read = (
    element: Element,
    key:
      | 'overflowX'
      | 'overflowY'
      | 'objectFit'
      | 'objectPosition'
      | 'borderTopLeftRadius',
    css: string,
    shorthand?: string,
  ) => {
    const computed = styleOf(element)[key]

    return (
      computed ||
      element.style?.getPropertyValue?.(css) ||
      (shorthand ? element.style?.getPropertyValue?.(shorthand) : '') ||
      ''
    )
  }

  let visible = intersect(triggerRect, imageRect)

  for (
    let parent = image?.parentElement ?? trigger.parentElement;
    parent;
    parent = parent.parentElement
  ) {
    const box = rectOf(parent)
    const clipsX = !['visible', 'unset', ''].includes(
      read(parent, 'overflowX', 'overflow-x', 'overflow'),
    )

    const clipsY = !['visible', 'unset', ''].includes(
      read(parent, 'overflowY', 'overflow-y', 'overflow'),
    )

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

    if (!Number.isFinite(number)) {
      return 0
    }

    return value.split(/\s+/)[0]?.endsWith('%')
      ? (number * Math.min(box.w, box.h)) / 100
      : number
  }

  return {
    trigger: triggerRect,
    image: imageRect,
    visible,
    radius: Math.max(
      radius(
        read(
          trigger,
          'borderTopLeftRadius',
          'border-top-left-radius',
          'border-radius',
        ),
        triggerRect,
      ),
      image
        ? radius(
            read(
              image,
              'borderTopLeftRadius',
              'border-top-left-radius',
              'border-radius',
            ),
            imageRect,
          )
        : 0,
    ),
    objectFit:
      image &&
      ['contain', 'scale-down'].includes(read(image, 'objectFit', 'object-fit'))
        ? 'contain'
        : 'cover',
    objectPosition: image
      ? objectPosition(read(image, 'objectPosition', 'object-position'))
      : [0.5, 0.5],
  }
}
