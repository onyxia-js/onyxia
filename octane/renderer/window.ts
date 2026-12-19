// Keep host row geometry and window calculations in one place. Offscreen
// spacers preserve total scroll extent as the rendered range changes.
export const rowHeight = 52

export function rowWindow(count: number, offset: number, height: number, overscan = 3) {
  if (!Number.isFinite(height) || height <= 0 || !Number.isSafeInteger(overscan) || overscan < 0) {
    throw RangeError('Expected a positive height and nonnegative integer overscan')
  }

  const top = Math.max(0, Math.min(offset, count * rowHeight - height))
  const first = Math.max(0, Math.floor(top / rowHeight) - overscan)
  const end = Math.min(count, Math.ceil((top + height) / rowHeight) + overscan)

  return { first, end, before: first * rowHeight, after: (count - end) * rowHeight }
}
