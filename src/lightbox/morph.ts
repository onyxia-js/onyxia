import { fit, intersect, lerpVisual, type Rect, type Visual } from './math'

type MorphGeometry = {
  /** Bounds of the opening image or thumbnail in window coordinates. */
  trigger: Rect
  /** Bounds of the thumbnail image when it differs from its trigger. */
  image?: Rect
  /** Bounds of the lightbox viewport in window coordinates. */
  viewport: Rect
  imageWidth: number
  imageHeight: number
  /** Visible portion of the trigger after ancestor clipping, in window coordinates. */
  visible?: Rect
  radius?: number
  objectFit?: 'cover' | 'contain'
  objectPosition?: readonly [number, number]
}

const finiteRect = (rect: Rect) =>
  [rect.x, rect.y, rect.w, rect.h].every(Number.isFinite) &&
  rect.w > 0 &&
  rect.h > 0

/** Calculates a window-relative thumbnail transition without owning a host or animation. */
export function createMorphPlan(
  geometry: MorphGeometry,
): { from: Visual; to: Visual; sample(progress: number): Visual } | null {
  const { trigger, viewport, imageWidth, imageHeight } = geometry

  if (
    !finiteRect(trigger) ||
    !finiteRect(viewport) ||
    !Number.isFinite(imageWidth) ||
    !Number.isFinite(imageHeight) ||
    imageWidth <= 0 ||
    imageHeight <= 0
  ) {
    return null
  }

  if (geometry.visible && !finiteRect(geometry.visible)) {
    return null
  }

  const visible = intersect(
    intersect(trigger, viewport),
    geometry.visible ?? trigger,
  )

  if (visible.w <= 0 || visible.h <= 0) {
    return null
  }

  const image = geometry.image ?? trigger

  if (!finiteRect(image)) {
    return null
  }

  const aspect = imageWidth / imageHeight
  const [positionX, positionY] = geometry.objectPosition ?? [0.5, 0.5]
  const mode = geometry.objectFit ?? 'cover'
  const drawn = fit(aspect, image, mode, positionX, positionY)
  const clip = mode === 'contain' ? intersect(visible, drawn) : visible

  if (clip.w <= 0 || clip.h <= 0) {
    return null
  }

  const local = (rect: Rect): Rect => ({
    ...rect,
    x: rect.x - viewport.x,
    y: rect.y - viewport.y,
  })

  const radius = Number.isFinite(geometry.radius)
    ? Math.max(0, geometry.radius ?? 0)
    : 0

  const from: Visual = {
    img: local(drawn),
    clip: local(clip),
    radius: Math.min(radius, clip.w / 2, clip.h / 2),
    opacity: 1,
  }

  const frame = fit(aspect, { x: 0, y: 0, w: viewport.w, h: viewport.h })
  const to: Visual = { img: frame, clip: frame, radius: 0, opacity: 1 }

  return {
    from,
    to,
    sample: (progress) =>
      lerpVisual(from, to, Math.max(0, Math.min(1, progress))),
  }
}
