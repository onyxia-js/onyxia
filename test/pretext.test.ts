import { afterEach, describe, expect, test } from 'bun:test'
import {
  clearCache,
  layoutWithLines,
  prepareWithSegments,
  setLocale,
} from '@chenglou/pretext'

import {
  measureRichInlineStats,
  prepareRichInline,
} from '@chenglou/pretext/rich-inline'

import {
  installNativeMeasurement,
  parseNativeFont,
} from '../src/pretext/native-measurement'

let restore: (() => void) | undefined

afterEach(() => {
  restore?.()
  restore = undefined
  clearCache()
  setLocale()
})

describe('pretext native measurement adapter', () => {
  test('rejects font syntax and sizes that cannot be resolved', () => {
    expect(parseNativeFont('italic 700 16px "Helvetica Neue", serif')).toEqual({
      family: 'Helvetica Neue',
      size: 16,
      weight: 700,
      italic: true,
    })

    expect(() => parseNativeFont('1rem system-ui')).toThrow(RangeError)
    expect(() => parseNativeFont('0px serif')).toThrow(RangeError)
  })

  test('prepares reusable lines and rich inline content with a width provider', () => {
    restore = installNativeMeasurement(
      (text, font) => ([...text].length * font.size) / 2,
    )

    const prepared = prepareWithSegments('hello world', '16px system-ui')
    const narrow = layoutWithLines(prepared, 48, 20)
    const wide = layoutWithLines(prepared, 200, 20)

    expect(narrow.lineCount).toBeGreaterThan(wide.lineCount)
    expect(wide.lines[0].text).toBe('hello world')

    const rich = prepareRichInline([
      { text: 'Hi ', font: '16px system-ui' },
      { width: 20 },
      { text: 'there', font: '16px system-ui' },
    ])

    expect(measureRichInlineStats(rich, 40).lineCount).toBeGreaterThan(1)
  })

  test('rejects invalid platform widths and restores the temporary global', () => {
    const before = Object.getOwnPropertyDescriptor(
      globalThis,
      'OffscreenCanvas',
    )

    restore = installNativeMeasurement(() => Number.NaN)

    const Canvas = globalThis.OffscreenCanvas

    expect(() => new Canvas(1, 1).getContext('2d')?.measureText('a')).toThrow(
      'invalid width',
    )

    restore()
    restore = undefined
    expect(
      Object.getOwnPropertyDescriptor(globalThis, 'OffscreenCanvas'),
    ).toEqual(before)
  })
})
