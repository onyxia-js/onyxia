import { NSString as FoundationString } from 'one/macos/Foundation'
import {
  NSString as AppKitString,
  NSFont,
  NSFontManager,
} from 'one/macos/AppKit'

import { installNativeMeasurement, type NativeFont } from './native-measurement'

function fontFor(font: NativeFont) {
  const system = ['system-ui', '-apple-system', 'sans-serif'].includes(
    font.family.toLowerCase(),
  )

  const weights = [-0.8, -0.6, -0.4, 0, 0.23, 0.3, 0.4, 0.56, 0.62]
  const managerWeights = [1, 2, 3, 5, 6, 8, 9, 10, 12]
  const index = Math.max(0, Math.min(8, Math.round(font.weight / 100) - 1))
  const manager = NSFontManager.shared
  let result = system
    ? NSFont.systemFontOfSizeWeight(font.size, weights[index])
    : manager.font(
        font.family.toLowerCase() === 'serif'
          ? 'Times New Roman'
          : font.family.toLowerCase() === 'monospace'
            ? 'Menlo'
            : font.family,
        font.italic ? ['italicFontMask'] : [],
        managerWeights[index],
        font.size,
      )

  if (!result) {
    throw new RangeError(`Native font family is unavailable: ${font.family}`)
  }

  if (system && font.italic) {
    result = manager.convertToHaveTrait(result, ['italicFontMask'])
  }

  return result
}

export const backend = {
  capability: () => ({ supported: true, reason: undefined }),
  ensure() {
    return installNativeMeasurement(
      (text, font) =>
        AppKitString.prototype.size.call(
          FoundationString.initString(text) as unknown as AppKitString,
          new Map([['NSFont', fontFor(font)]]),
        ).width,
    )
  },
}
