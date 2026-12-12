/** A platform font resolved from a CSS font shorthand. */
export interface NativeFont {
  family: string
  size: number
  weight: number
  italic: boolean
}

const fontPattern =
  /^(?:(italic|oblique)\s+)?(?:(normal|bold|[1-9]00)\s+)?(\d+(?:\.\d+)?)px\s+(.+)$/i

export function parseNativeFont(font: string): NativeFont {
  const match = fontPattern.exec(font.trim())

  if (!match) {
    throw new RangeError(`Unsupported native font: ${font}`)
  }

  const size = Number(match[3])

  if (!(size > 0) || !Number.isFinite(size)) {
    throw new RangeError(`Invalid native font size: ${font}`)
  }

  const family = match[4]
    .split(',')[0]
    .trim()
    .replace(/^(['"])(.*)\1$/, '$2')

  if (!family) {
    throw new RangeError(`Missing native font family: ${font}`)
  }

  const weight = match[2]?.toLowerCase()

  return {
    family,
    size,
    weight:
      weight === 'bold'
        ? 700
        : weight && weight !== 'normal'
          ? Number(weight)
          : 400,
    italic: !!match[1],
  }
}

/** Install Pretext's documented non-browser measurement hook. */
export function installNativeMeasurement(
  measure: (text: string, font: NativeFont) => number,
) {
  const globals = globalThis as typeof globalThis & {
    OffscreenCanvas?: unknown
  }

  const existingCanvas = typeof globals.OffscreenCanvas === 'function'
  class MeasurementContext {
    font = '10px sans-serif'
    measureText(text: string) {
      const width = measure(text, parseNativeFont(this.font))

      if (!Number.isFinite(width) || width < 0) {
        throw new Error('Native text measurement returned an invalid width')
      }

      return { width }
    }
  }

  class MeasurementCanvas {
    getContext(kind: string) {
      return kind === '2d' ? new MeasurementContext() : null
    }
  }

  const original = Object.getOwnPropertyDescriptor(globals, 'OffscreenCanvas')
  const documentDescriptor = Object.getOwnPropertyDescriptor(
    globals,
    'document',
  )

  if (documentDescriptor && !documentDescriptor.configurable) {
    throw new Error('Native document cannot be isolated for text measurement')
  }

  if (documentDescriptor) {
    Object.defineProperty(globals, 'document', {
      configurable: true,
      value: undefined,
    })
  }

  try {
    if (!existingCanvas) {
      Object.defineProperty(globals, 'OffscreenCanvas', {
        configurable: true,
        writable: true,
        value: MeasurementCanvas,
      })
    }
  } catch (error) {
    if (documentDescriptor) {
      Object.defineProperty(globals, 'document', documentDescriptor)
    }

    throw error
  }

  return () => {
    if (documentDescriptor) {
      Object.defineProperty(globals, 'document', documentDescriptor)
    }

    if (!existingCanvas) {
      if (original) {
        Object.defineProperty(globals, 'OffscreenCanvas', original)
      } else {
        Reflect.deleteProperty(globals, 'OffscreenCanvas')
      }
    }
  }
}
