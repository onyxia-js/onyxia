import { expect, test } from '@playwright/test'

test('timeline preview follows the track independently of playback and seek', async ({ page }) => {
  await page.clock.install({ time: 1000 })
  await page.goto('/slider-preview')
  const thumb = page.getByRole('slider', { name: 'Timeline' })
  const track = page.locator('.timelineTrack')
  const position = page.getByTestId('position')
  const preview = page.getByTestId('preview')
  const commit = page.getByTestId('commit')
  await expect(thumb).toHaveAttribute('aria-valuenow', '0.2')
  const box = (await track.boundingBox())!
  const x = box.x + box.width * 0.75
  const y = box.y + box.height / 2
  await page.clock.pauseAt(60000)
  await page.getByRole('button', { name: 'Play' }).press('Enter')
  await thumb.focus()
  await page.mouse.move(x, y)
  await expect(position).toHaveText('0.75')
  await page.clock.runFor(50)
  await expect(preview).toBeEmpty()
  await track.dispatchEvent('pointercancel', { pointerType: 'mouse' })
  await expect(position).toBeEmpty()
  await page.clock.runFor(150)
  await expect(preview).toBeEmpty()

  // The hit area extends above the thin track, but excludes the readout.
  await page.mouse.move(x, y - 8)
  await page.clock.runFor(120)
  await expect(preview).toHaveText('0.75')
  expect(Number(await thumb.getAttribute('aria-valuenow'))).toBeCloseTo(0.232, 2)
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
  await expect(commit).toBeEmpty()
  await expect(thumb).toBeFocused()
  await track.dispatchEvent('pointercancel', { pointerType: 'mouse' })
  await expect(preview).toBeEmpty()

  await page.clock.resume()
  await page.mouse.move(x, y)
  await expect(position).toHaveText('0.75')
  await page.mouse.move(x, y - 30)
  await expect(position).toBeEmpty()
  await page.mouse.click(x, y)
  await expect(commit).toHaveText('0.75')
  await expect(thumb).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(thumb).toHaveAttribute('aria-valuenow', '0.76')
  await expect(commit).toHaveText('0.76')
  await expect(thumb).toBeFocused()
})

test('vertical preview clamps captured moves and clears on touch release', async ({ page }) => {
  await page.goto('/slider-preview')
  const track = page.locator('.verticalTrack')
  const position = page.getByTestId('vertical')
  const box = (await track.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 4
  await page.mouse.move(x, y)
  await expect.poll(async () => Number(await position.textContent())).toBeCloseTo(0.75, 2)
  await page.mouse.down()
  await page.mouse.move(x, box.y - 10)
  await expect(position).toHaveText('1')
  await page.mouse.move(x, box.y + box.height + 10)
  await expect(position).toHaveText('0')
  await page.mouse.up()
  await expect(position).toBeEmpty()

  const touch = { pointerType: 'touch', pointerId: 3, clientX: x, clientY: y }
  await track.dispatchEvent('pointermove', touch)
  await expect.poll(async () => Number(await position.textContent())).toBeCloseTo(0.75, 2)
  await track.dispatchEvent('pointerup', touch)
  await expect(position).toBeEmpty()
})

test('inherited RTL reverses the fraction without snapping it to the step', async ({ page }) => {
  await page.goto('/slider-preview')
  const track = page.locator('.timelineTrack')
  await page.locator('main').evaluate(element => element.setAttribute('dir', 'rtl'))
  const box = (await track.boundingBox())!
  await page.mouse.move(box.x + box.width * 0.625, box.y + box.height / 2)
  await expect(page.getByTestId('position')).toHaveText('0.375')
  await expect(page.getByRole('slider', { name: 'Timeline' })).toHaveAttribute('aria-valuenow', '0.2')
})
