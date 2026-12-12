import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

const bundle = await readFile(new URL('../.one/sounds-browser/sounds-browser-entry.js', import.meta.url), 'utf8')
const wave = await readFile(new URL('../public/sounds/tap.wav', import.meta.url))

async function prepare(page) {
  await page.setContent('<button>Play</button>')
  await page.evaluate((base64) => {
    const binary = atob(base64)
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
    window.soundURL = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }))
  }, wave.toString('base64'))
  await page.addScriptTag({ type: 'module', content: bundle })
  await expect.poll(() => page.evaluate(() => window.soundResult?.error ?? window.soundResult?.ready)).toBe(true)
}

test('the public sound bank plays overlapping voices', async ({ page }) => {
  await prepare(page)
  await page.getByRole('button', { name: 'Play' }).click()
  await expect.poll(() => page.evaluate(() => window.soundResult.plays)).toEqual([true, true])
  const capabilities = await page.evaluate(() => {
    const result = window.soundBank.capabilities()
    window.soundBank.stop('tap')
    window.soundBank.dispose()
    return result
  })
  expect(capabilities).toMatchObject({ supported: true, userGestureRequired: true, maxVoices: 2 })
})

test('browser autoplay rejection is reported', async ({ page }) => {
  await prepare(page)
  await page.evaluate(() => {
    HTMLAudioElement.prototype.play = () => Promise.reject(new DOMException('Gesture required', 'NotAllowedError'))
  })
  await page.getByRole('button', { name: 'Play' }).click()
  await expect.poll(() => page.evaluate(() => window.soundResult.plays)).toEqual([false, false])
})
