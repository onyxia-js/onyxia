import type {
  Crop,
  CropConstraints,
  CropHandle,
  ImageFrame,
  PercentCrop,
  PixelCrop,
  Size,
} from 'onyxia/image-crop/types.js'

const positive = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0)
const finite = (n: number) => (Number.isFinite(n) ? n : 0)
const clamp = (n: number, low: number, high: number) =>
  Math.min(Math.max(n, Math.min(low, high)), high)

/** Displayed image rectangle inside a centered contain-fit viewport. */
export function containFrame(view: Size, natural: Size): ImageFrame {
  const scale =
    natural.width > 0 && natural.height > 0
      ? Math.min(
          positive(view.width) / natural.width,
          positive(view.height) / natural.height,
        )
      : 0

  const width = positive(natural.width * scale),
    height = positive(natural.height * scale)

  return {
    x: (positive(view.width) - width) / 2,
    y: (positive(view.height) - height) / 2,
    width,
    height,
  }
}

function percentToPixels(percent: number, size: number) {
  const product = percent * size

  return Number.isFinite(product) ? product / 100 : (percent / 100) * size
}

/** Resolve any Crop to displayed pixels. Percent crops scale against
 *  `size` (the displayed image frame, not the component box). */
export function convertToPixelCrop(crop: Crop, size: Size): PixelCrop {
  const x = finite(crop.x)
  const y = finite(crop.y)
  const width = positive(crop.width)
  const height = positive(crop.height)

  if (crop.unit === 'px') {
    return { unit: 'px', x, y, width, height }
  }

  const imageWidth = positive(size.width)
  const imageHeight = positive(size.height)

  return {
    unit: 'px',
    x: percentToPixels(x, imageWidth),
    y: percentToPixels(y, imageHeight),
    width: percentToPixels(width, imageWidth),
    height: percentToPixels(height, imageHeight),
  }
}

/** Resolve any Crop to percent-of-displayed-image coordinates. */
export function convertToPercentCrop(crop: Crop, size: Size): PercentCrop {
  const p = convertToPixelCrop(crop, size)

  return {
    unit: '%',
    x: size.width > 0 ? (p.x / size.width) * 100 : 0,
    y: size.height > 0 ? (p.y / size.height) * 100 : 0,
    width: size.width > 0 ? (p.width / size.width) * 100 : 0,
    height: size.height > 0 ? (p.height / size.height) * 100 : 0,
  }
}

/** Convert displayed-image coordinates to natural pixels for a separate pixel exporter. */
export function toNaturalCrop(
  crop: Crop,
  displayed: Size,
  natural: Size,
): PixelCrop {
  const p = convertToPercentCrop(crop, displayed)

  return convertToPixelCrop(p, natural)
}

/** Convert natural-image pixels back to a displayed-pixel crop — the
 *  inverse of toNaturalCrop. */
export function fromNaturalCrop(
  crop: PixelCrop,
  natural: Size,
  displayed: Size,
): PixelCrop {
  return convertToPixelCrop(convertToPercentCrop(crop, natural), displayed)
}

/** Clamp external controlled input. Impossible minimums yield to bounds/maxima. */
export function constrainCrop(
  crop: Crop,
  size: Size,
  limits: CropConstraints = {},
): PixelCrop {
  const p = convertToPixelCrop(crop, size)
  const maxW = Math.min(
    positive(size.width),
    limits.maxWidth === undefined ? Infinity : positive(limits.maxWidth),
  )

  const maxH = Math.min(
    positive(size.height),
    limits.maxHeight === undefined ? Infinity : positive(limits.maxHeight),
  )

  let width = clamp(p.width, positive(limits.minWidth ?? 0), maxW)
  let height = clamp(p.height, positive(limits.minHeight ?? 0), maxH)
  const aspect = positive(limits.aspect ?? 0)

  if (aspect) {
    width = clamp(
      width,
      Math.max(
        positive(limits.minWidth ?? 0),
        positive(limits.minHeight ?? 0) * aspect,
      ),
      Math.min(maxW, maxH * aspect),
    )

    height = Math.min(maxH, width / aspect)
  }

  return {
    unit: 'px',
    x: clamp(p.x, 0, positive(size.width) - width),
    y: clamp(p.y, 0, positive(size.height) - height),
    width,
    height,
  }
}

/**
 * Create the largest centered crop allowed by the image size and constraints.
 *
 * @featured
 */
export function createCenteredCrop(
  size: Size,
  limits: CropConstraints = {},
): PixelCrop {
  const crop = constrainCrop({ unit: 'px', x: 0, y: 0, ...size }, size, limits)

  return {
    ...crop,
    x: (positive(size.width) - crop.width) / 2,
    y: (positive(size.height) - crop.height) / 2,
  }
}

function clippedAxis(
  offset: number,
  extent: number,
  length: number,
  unit: Crop['unit'],
): [number, number] {
  const limit = unit === '%' ? 100 : length
  const origin = finite(offset)
  const start = clamp(origin, 0, limit)
  const end = clamp(origin + positive(extent), 0, limit)

  // Scale each edge once, so a whole-pixel percentage boundary does not
  // grow by a pixel after two separately scaled values are added.
  return unit === '%'
    ? [percentToPixels(start, length), percentToPixels(end, length)]
    : [start, end]
}

/**
 * Clip to the original image and round outward to whole pixels. Returns null when the clipped selection is empty.
 *
 * @featured
 */
export function getCropPixelBounds(crop: Crop, size: Size): PixelCrop | null {
  const width = Math.floor(positive(size.width))
  const height = Math.floor(positive(size.height))
  const [left, right] = clippedAxis(crop.x, crop.width, width, crop.unit)
  const [top, bottom] = clippedAxis(crop.y, crop.height, height, crop.unit)

  if (right <= left || bottom <= top) {
    return null
  }

  const x = Math.floor(left)
  const y = Math.floor(top)

  return {
    unit: 'px',
    x,
    y,
    width: Math.ceil(right) - x,
    height: Math.ceil(bottom) - y,
  }
}

/**
 * Move or resize from a frozen origin using cumulative deltas in the same pixel space as `size`.
 * With an aspect lock, a corner follows the closest point on its fixed-ratio diagonal.
 */
export function dragCrop(
  start: Crop,
  handle: CropHandle,
  dx: number,
  dy: number,
  size: Size,
  limits: CropConstraints = {},
): PixelCrop {
  const p = constrainCrop(start, size, limits)
  const frameW = positive(size.width),
    frameH = positive(size.height)

  dx = finite(dx)
  dy = finite(dy)
  if (handle === 'move') {
    return {
      ...p,
      x: clamp(p.x + dx, 0, frameW - p.width),
      y: clamp(p.y + dy, 0, frameH - p.height),
    }
  }

  const west = handle.includes('w'),
    east = handle.includes('e')

  const north = handle.includes('n'),
    south = handle.includes('s')

  // Corners anchor their opposite corner; side handles anchor the opposite
  // edge midpoint under aspect lock, so the other axis expands symmetrically.
  const ax = west ? p.x + p.width : east ? p.x : p.x + p.width / 2
  const ay = north ? p.y + p.height : south ? p.y : p.y + p.height / 2
  const boundW = west ? ax : east ? frameW - ax : 2 * Math.min(ax, frameW - ax)
  const boundH = north
    ? ay
    : south
      ? frameH - ay
      : 2 * Math.min(ay, frameH - ay)

  const maxW = Math.min(
    boundW,
    limits.maxWidth === undefined ? Infinity : positive(limits.maxWidth),
  )

  const maxH = Math.min(
    boundH,
    limits.maxHeight === undefined ? Infinity : positive(limits.maxHeight),
  )

  const widthDelta = west ? -dx : east ? dx : 0
  const heightDelta = north ? -dy : south ? dy : 0
  let width = p.width + widthDelta
  let height = p.height + heightDelta
  const aspect = positive(limits.aspect ?? 0)

  if (aspect) {
    if (!west && !east) {
      width = p.width + heightDelta * aspect
    } else if (north || south) {
      const x = Math.min(1, aspect)
      const y = Math.min(1, 1 / aspect)
      const distance = (widthDelta * x + heightDelta * y) / (x * x + y * y)

      width = p.width + distance * x
    }

    width = clamp(
      width,
      Math.max(
        positive(limits.minWidth ?? 0),
        positive(limits.minHeight ?? 0) * aspect,
      ),
      Math.max(0, Math.min(maxW, maxH * aspect)),
    )

    height = Math.max(0, Math.min(maxH, width / aspect))
  } else {
    width = clamp(width, positive(limits.minWidth ?? 0), Math.max(0, maxW))
    height = clamp(height, positive(limits.minHeight ?? 0), Math.max(0, maxH))
  }

  // Offset the original edges by the size change. Rebuilding an unchanged
  // edge from its midpoint can move it across an integer export boundary.
  const shiftX = p.width - width
  const shiftY = p.height - height

  return {
    unit: 'px',
    x: clamp(p.x + (west ? shiftX : east ? 0 : shiftX / 2), 0, frameW - width),
    y: clamp(
      p.y + (north ? shiftY : south ? 0 : shiftY / 2),
      0,
      frameH - height,
    ),
    width,
    height,
  }
}
