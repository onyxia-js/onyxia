// One resolves this generated per-symbol SDK module in native builds.
// @ts-expect-error One's generated per-symbol import is resolved by the One compiler.
import { NSString as FoundationString } from 'one/ios/Foundation/NSString'
import { NSString as UIKitString, UIFont } from 'one/ios/UIKit'
import { installNativeMeasurement, type NativeFont } from './native-measurement'

function fontFor(font: NativeFont) {
  const family = font.family.toLowerCase()
  const weights = [-0.8, -0.6, -0.4, 0, 0.23, 0.3, 0.4, 0.56, 0.62]
  const weight =
    weights[Math.max(0, Math.min(8, Math.round(font.weight / 100) - 1))]

  const system = ['system-ui', '-apple-system', 'sans-serif'].includes(family)
  let result = UIFont.systemFontOfSizeWeight(font.size, weight)

  if (!system) {
    const actualFamily =
      family === 'serif'
        ? 'Times New Roman'
        : family === 'monospace'
          ? 'Menlo'
          : font.family

    if (
      !UIFont.familyNames.some(
        (name) => name.toLowerCase() === actualFamily.toLowerCase(),
      )
    ) {
      throw new RangeError(`Native font family is unavailable: ${font.family}`)
    }

    result = UIFont.initDescriptorSize(
      result.fontDescriptor.withFamily(actualFamily),
      font.size,
    )
  }

  if (font.italic) {
    const traits = result.fontDescriptor.withSymbolicTraits([
      ...result.fontDescriptor.symbolicTraits,
      'traitItalic',
    ])

    if (!traits) {
      throw new RangeError(`Native italic font is unavailable: ${font.family}`)
    }

    result = UIFont.initDescriptorSize(traits, font.size)
  }

  return result
}

export const backend = {
  capability: () => ({ supported: true, reason: undefined }),
  ensure() {
    return installNativeMeasurement(
      (text, font) =>
        UIKitString.prototype.size.call(
          FoundationString.initString(text) as UIKitString,
          new Map([['NSFont', fontFor(font)]]),
        ).width,
    )
  },
}
