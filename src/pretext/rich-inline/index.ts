import { prepareRichInline as upstreamPrepareRichInline } from '@chenglou/pretext/rich-inline'
import type {
  RichInlineBox,
  RichInlineItem,
  RichInlineOptions,
} from '@chenglou/pretext/rich-inline'

import { backend } from '../backend'

export type {
  PreparedRichInline,
  RichInlineBox,
  RichInlineCursor,
  RichInlineFragment,
  RichInlineFragmentRange,
  RichInlineItem,
  RichInlineLine,
  RichInlineLineRange,
  RichInlineOptions,
  RichInlineStats,
} from '@chenglou/pretext/rich-inline'

export {
  layoutNextRichInlineLineRange,
  materializeRichInlineLineRange,
  measureRichInlineStats,
  walkRichInlineLineRanges,
} from '@chenglou/pretext/rich-inline'

/**
 * Prepare mixed text and fixed-width inline boxes for repeated layout.
 * @platform web ios macos
 */
export function prepareRichInline(
  items: Array<RichInlineItem | RichInlineBox>,
  options?: RichInlineOptions,
) {
  const cleanup = backend.ensure()

  try {
    return upstreamPrepareRichInline(items, options)
  } finally {
    cleanup()
  }
}
