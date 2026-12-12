import { One } from 'one'

function webMeasurementAvailable() {
  if (One.platform !== 'web') {
    return false
  }

  try {
    const globals = globalThis as unknown as {
      OffscreenCanvas?: new (
        width: number,
        height: number,
      ) => { getContext(kind: string): unknown }
      document?: {
        createElement?: (tag: string) => { getContext(kind: string): unknown }
      }
    }

    const Canvas = globals.OffscreenCanvas

    if (typeof Canvas === 'function' && new Canvas(1, 1).getContext('2d')) {
      return true
    }

    const document = globals.document

    return (
      !!document &&
      typeof document.createElement === 'function' &&
      !!document.createElement('canvas').getContext('2d')
    )
  } catch {
    return false
  }
}

export const backend = {
  capability: () => {
    const supported = webMeasurementAvailable()

    return {
      supported,
      reason: supported
        ? undefined
        : `Text measurement is unavailable on ${One.platform}.`,
    }
  },
  ensure(): () => void {
    if (!webMeasurementAvailable()) {
      throw new Error(`Text measurement is unavailable on ${One.platform}.`)
    }

    return () => {}
  },
}
