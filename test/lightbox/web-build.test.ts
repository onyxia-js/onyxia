import { expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

test('publishes the web image variant next to the native fallback', () => {
  const directory = resolve(import.meta.dir, '../../dist/lightbox')

  expect(existsSync(resolve(directory, 'media-image.js'))).toBe(true)
  expect(existsSync(resolve(directory, 'media-image.web.js'))).toBe(true)
})
