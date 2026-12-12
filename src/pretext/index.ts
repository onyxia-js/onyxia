import {
  prepare as upstreamPrepare,
  prepareWithSegments as upstreamPrepareWithSegments,
} from '@chenglou/pretext'

import type { PrepareOptions } from '@chenglou/pretext'
import { backend } from './backend'

export type {
  LayoutCursor,
  LayoutLine,
  LayoutLineRange,
  LayoutLinesResult,
  LayoutResult,
  LineStats,
  PreparedText,
  PreparedTextWithSegments,
  PrepareOptions,
  WordBreakMode,
} from '@chenglou/pretext'

export {
  clearCache,
  layout,
  layoutNextLine,
  layoutNextLineRange,
  layoutWithLines,
  materializeLineRange,
  measureLineStats,
  measureNaturalWidth,
  setLocale,
  walkLineRanges,
} from '@chenglou/pretext'

/** Report whether this host can measure text. */
export function getPretextCapabilities(): {
  supported: boolean
  reason?: string
} {
  return backend.capability()
}

/**
 * Prepare text once for repeated width-dependent layouts.
 * @platform web ios macos
 */
export function prepare(text: string, font: string, options?: PrepareOptions) {
  const cleanup = backend.ensure()

  try {
    return upstreamPrepare(text, font, options)
  } finally {
    cleanup()
  }
}

/**
 * Prepare text with segment data for line materialization and custom rendering.
 * @platform web ios macos
 */
export function prepareWithSegments(
  text: string,
  font: string,
  options?: PrepareOptions,
) {
  const cleanup = backend.ensure()

  try {
    return upstreamPrepareWithSegments(text, font, options)
  } finally {
    cleanup()
  }
}
