import { expect, test } from '@playwright/test'

test('gallery state requests controlled changes and clamps a shrinking list', async ({ page }) => {
  await page.goto('/lightbox?gallerystate&controlled')
  const state = page.getByTestId('gallery-state')
  const requests = page.getByTestId('gallery-requests')
  await page.getByRole('button', { name: 'Request last' }).click()
  await expect(requests).toHaveText('index:2,open:true')
  await expect(state).toHaveText('false:0:Color grid:3')
  await page.getByRole('button', { name: 'Accept last and open' }).click()
  await expect(state).toHaveText('true:2:Sample video:3')
  await page.getByRole('button', { name: 'Remove later items' }).click()
  await expect(state).toHaveText('true:0:Color grid:1')
  await page.getByRole('button', { name: 'Remove all items' }).click()
  await expect(state).toHaveText('true:0:none:0')
  await page.getByRole('button', { name: 'Request last' }).click()
  await expect(requests).toHaveText('index:2,open:true')
})

test('uncontrolled gallery applies requests and ignores navigation past the end', async ({ page }) => {
  await page.goto('/lightbox?gallerystate')
  const state = page.getByTestId('gallery-state')
  const requests = page.getByTestId('gallery-requests')
  await page.getByRole('button', { name: 'Request last' }).click()
  await expect(state).toHaveText('true:2:Sample video:3')
  await expect(requests).toHaveText('index:2,open:true')
  await page.getByRole('button', { name: 'Request next' }).click()
  await expect(requests).toHaveText('index:2,open:true')
  await page.getByRole('button', { name: 'Request close' }).click()
  await expect(state).toHaveText('false:2:Sample video:3')
  await expect(requests).toHaveText('index:2,open:true,open:false')
})

async function openGestureViewer(page) {
  const wasm = page.waitForResponse((response) => response.url().includes('gestures-') && response.url().endsWith('.wasm'))
  await page.getByRole('button', { name: 'Open photos' }).click()
  await wasm
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
}

test('opens, navigates, zooms, and returns focus', async ({ page }) => {
  await page.goto('/lightbox')
  const opener = page.getByRole('button', { name: 'Open photos' })
  await opener.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(page.getByRole('img', { name: 'Color grid', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(page.getByRole('img', { name: 'Color grid', exact: true })).toHaveCSS('transform', /matrix\(1\.5/)
  await page.getByRole('button', { name: 'Next' }).click()
  await expect(page.getByRole('img', { name: 'Second color grid' })).toBeVisible()
  await expect(dialog.getByText('2 / 3')).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(dialog.getByText('1 / 3')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(opener).toBeFocused()
})

test('dragging horizontally changes slides', async ({ page }) => {
  await page.goto('/lightbox')
  await openGestureViewer(page)
  const image = page.getByRole('img', { name: 'Color grid', exact: true })
  await expect(image).toBeVisible()
  const box = await image.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 10, y, { steps: 2 })
  await page.mouse.move(x - 180, y, { steps: 6 })
  await page.mouse.up()
  await expect(page.getByRole('img', { name: 'Second color grid' })).toBeVisible()
})


test('shows a playable video in a mixed gallery', async ({ page }) => {
  await page.goto('/lightbox')
  await page.getByRole('button', { name: 'Open photos' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  const video = page.locator('video[aria-label="Sample video"]')
  await expect(video).toBeVisible()
  await expect.poll(() => video.evaluate((node) => node.readyState)).toBeGreaterThan(0)
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeDisabled()
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect.poll(() => video.evaluate((node) => node.currentTime)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(video).toHaveCount(0)
})

test('opens at a selected item and reopens at the requested index', async ({ page }) => {
  await page.goto('/lightbox')
  await page.getByRole('button', { name: 'Open second photo' }).click()
  await expect(page.getByRole('img', { name: 'Second color grid' })).toBeVisible()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByRole('button', { name: 'Open photos' }).click()
  await expect(page.getByRole('img', { name: 'Color grid', exact: true })).toBeVisible()
})

test('window blur cancels an in-progress drag', async ({ page }) => {
  await page.goto('/lightbox')
  await openGestureViewer(page)
  const image = page.getByRole('img', { name: 'Color grid', exact: true })
  const box = await image.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 100, y, { steps: 5 })
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.mouse.move(x - 200, y, { steps: 5 })
  await page.mouse.up()
  await expect(image).toBeVisible()
  await expect(page.getByText('1 / 3')).toBeVisible()
})

test('thumbnails select media and track drag progress', async ({ page }) => {
  await page.goto('/lightbox')
  await openGestureViewer(page)
  const first = page.getByRole('button', { name: 'Show Color grid' })
  const second = page.getByRole('button', { name: 'Show Second color grid' })
  await expect(first).toHaveAttribute('aria-current', 'true')
  await second.click()
  await expect(second).toHaveAttribute('aria-current', 'true')
  await expect(page.getByRole('img', { name: 'Second color grid' })).toBeVisible()
  await first.click()
  const marker = page.locator('[class*=thumbnailIndicator]')
  const before = await marker.boundingBox()
  const firstBox = await first.boundingBox()
  expect(Math.abs(before.x - firstBox.x)).toBeLessThan(1)
  expect(Math.abs(before.y - firstBox.y)).toBeLessThan(1)
  const image = page.getByRole('img', { name: 'Color grid', exact: true })
  const box = await image.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 150, y, { steps: 10 })
  await expect.poll(async () => (await marker.boundingBox()).x).toBeGreaterThan(before.x)
  await expect(page.locator('img[aria-hidden="true"]')).toHaveCount(1)
  await page.mouse.up()
})

test('the thumbnail strip keeps a selected item in view', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/lightbox?many=1')
  await page.getByRole('button', { name: 'Open last photo' }).click()
  const selected = page.getByRole('button', { name: 'Show Photo 12' })
  await expect(selected).toHaveAttribute('aria-current', 'true')
  const box = await selected.boundingBox()
  const viewport = await page.locator('[class*=thumbnailScroll]').boundingBox()
  expect(box.x).toBeGreaterThanOrEqual(viewport.x)
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.x + viewport.width)
})

test('custom controls can navigate and close the viewer', async ({ page }) => {
  await page.goto('/lightbox?custom=1')
  await page.getByRole('button', { name: 'Open photos' }).click()
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Custom next' }).click()
  await expect(page.getByRole('img', { name: 'Second color grid' })).toBeVisible()
  await page.getByRole('button', { name: 'Custom close' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('One ignores element blur while tracking a pointer', async ({ page }) => {
  await page.goto('/lightbox?gesture=1')
  const surface = page.getByText('Gesture surface')
  await expect.poll(() => surface.evaluate((node) => node.style.touchAction)).not.toBe('')
  await page.getByRole('button', { name: 'Focus before drag' }).focus()
  const box = await surface.boundingBox()
  await page.mouse.move(box.x + 200, box.y + 150)
  await page.mouse.down()
  await page.mouse.move(box.x + 50, box.y + 150, { steps: 8 })
  await page.mouse.up()
  await expect(page.locator('output')).toHaveText('ended')
})

test('morphs from a registered trigger and safely reverses on close', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/lightbox?morph=1')
  const trigger = page.getByRole('button', { name: 'Open photos' })
  const start = await trigger.boundingBox()
  await trigger.click()
  const clip = page.locator('[class*=morphClip]')
  await expect(clip).toHaveCount(1)
  const early = await clip.boundingBox()
  expect(early.width).toBeGreaterThanOrEqual(start.width - 1)
  await expect.poll(async () => (await clip.boundingBox())?.width ?? 0).toBeGreaterThan(early.width + 10)
  await expect(clip).toHaveCount(0)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(clip).toHaveCount(1)
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(trigger).toBeFocused()
})


test('reopening during exit keeps the new session open', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/lightbox?morph=1')
  const trigger = page.locator('button').filter({ hasText: 'Open photos' })
  await trigger.click()
  const clip = page.locator('[class*=morphClip]')
  await expect(clip).toHaveCount(0)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(clip).toHaveCount(1)
  await trigger.evaluate((node) => node.click())
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(clip).toHaveCount(0)
  await expect(page.getByRole('img', { name: 'Color grid', exact: true })).toBeVisible()
})

test('reduced motion opens and closes without a thumbnail animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/lightbox?morph=1&slowtransition=1')
  await page.getByRole('button', { name: 'Open photos' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.locator('[class*=morphClip]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('ignores zoom commands until the opening transition finishes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/lightbox?morph=1')
  await page.getByRole('button', { name: 'Open photos' }).click()
  const clip = page.locator('[class*=morphClip]')
  await expect(clip).toHaveCount(1)
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(clip).toHaveCount(0)
  const image = page.getByRole('img', { name: 'Color grid', exact: true })
  await expect(image).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)')
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(image).toHaveCSS('transform', /matrix\(1\.5/)
})

test('image taps toggle chrome and callers can prevent the default action', async ({ page }) => {
  await page.goto('/lightbox')
  await openGestureViewer(page)
  const close = page.getByRole('button', { name: 'Close', exact: true })
  const image = page.getByRole('img', { name: 'Color grid', exact: true })
  const box = await image.boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(close).toHaveCount(0)
  await page.getByRole('button', { name: 'Show controls' }).focus()
  await page.keyboard.press('Enter')
  await expect(close).toBeVisible()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(close).toHaveCount(0)
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(close).toBeVisible()
  await page.goto('/lightbox?preventTap=1')
  await openGestureViewer(page)
  const again = await page.getByRole('img', { name: 'Color grid', exact: true }).boundingBox()
  await page.mouse.click(again.x + again.width / 2, again.y + again.height / 2)
  await expect(page.getByRole('button', { name: 'Close', exact: true })).toBeVisible()
})

test('backdrop dismissal can be disabled', async ({ page }) => {
  await page.goto('/lightbox?nodismiss=1')
  await openGestureViewer(page)
  const image = page.getByRole('img', { name: 'Color grid', exact: true })
  await expect.poll(async () => (await image.boundingBox()).x).toBeGreaterThan(2)
  await page.mouse.click(2, 360)
  await page.waitForTimeout(450)
  await expect(page.getByRole('dialog')).toBeVisible()
})


test('wheel zoom changes the image scale when enabled', async ({ page }) => {
  await page.goto('/lightbox?wheel=1')
  await openGestureViewer(page)
  const image = page.getByRole('img', { name: 'Color grid', exact: true })
  const box = await image.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.keyboard.down('Control')
  await page.mouse.wheel(0, -200)
  await page.keyboard.up('Control')
  await expect.poll(() => image.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).a)).toBeGreaterThan(1)
})

test('backdrop tap closes by default and can be cancelled by the caller', async ({ page }) => {
  await page.goto('/lightbox')
  await openGestureViewer(page)
  const image = page.getByRole('img', { name: 'Color grid', exact: true })
  await expect.poll(async () => (await image.boundingBox()).x).toBeGreaterThan(2)
  await page.mouse.click(2, 360)
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.goto('/lightbox?preventTap=1')
  await openGestureViewer(page)
  await expect.poll(async () => (await page.getByRole('img', { name: 'Color grid', exact: true }).boundingBox()).x).toBeGreaterThan(2)
  await page.mouse.click(2, 360)
  await page.waitForTimeout(450)
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('disabling zoom keeps paging and disables zoom controls', async ({ page }) => {
  await page.goto('/lightbox?nozoom=1')
  await page.getByRole('button', { name: 'Open photos' }).click()
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeDisabled()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('img', { name: 'Second color grid' })).toBeVisible()
})

test('refits the image when the viewport changes size', async ({ page }) => {
  await page.goto('/lightbox')
  await page.getByRole('button', { name: 'Open photos' }).click()
  const image = page.getByRole('img', { name: 'Color grid', exact: true })
  await expect.poll(async () => (await image.boundingBox()).width).toBeGreaterThan(1000)
  await page.setViewportSize({ width: 500, height: 800 })
  await expect.poll(async () => Math.round((await image.boundingBox()).width)).toBe(500)
  await expect.poll(async () => Math.round((await image.boundingBox()).height)).toBe(313)
})

test('closing during entry does not allow its completion to reopen the viewer', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/lightbox?morph=1')
  await page.getByRole('button', { name: 'Open photos' }).click()
  const clip = page.locator('[class*=morphClip]')
  await expect(clip).toHaveCount(1)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.waitForTimeout(300)
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('a two-finger pinch zooms the image', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 600, height: 700 }, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  await page.goto('http://127.0.0.1:44012/lightbox')
  await openGestureViewer(page)
  const image = page.getByRole('img', { name: 'Color grid', exact: true })
  await expect(image).toBeVisible()
  const cdp = await context.newCDPSession(page)
  const point = (id, x, y) => ({ id, x, y, radiusX: 2, radiusY: 2, force: 1 })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(1, 250, 350)] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(1, 250, 350), point(2, 350, 350)] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(1, 200, 350), point(2, 400, 350)] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(1, 160, 350), point(2, 440, 350)] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect.poll(() => image.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).a)).toBeGreaterThan(1)
  await context.close()
})

test('thumbnail transitions complete under React Strict Mode', async ({ page }) => {
  await page.goto('/lightbox?morph=1&strict=1')
  await page.getByRole('button', { name: 'Open photos' }).click()
  const clip = page.locator('[class*=morphClip]')
  await expect(clip).toHaveCount(1)
  await expect(clip).toHaveCount(0)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('the headless interaction hook drives app-owned rendering', async ({ page }) => {
  const wasm = page.waitForResponse((response) => response.url().includes('gestures-') && response.url().endsWith('.wasm'))
  await page.goto('/lightbox?headless=1')
  await wasm
  await page.getByRole('button', { name: 'Headless zoom' }).click()
  const image = page.getByRole('img', { name: 'Headless image' })
  await expect(image).toHaveCSS('transform', /matrix\(1\.5/)
})


test('measures image crop, rounded corners, and clipping ancestors', async ({ page }) => {
  await page.goto('/lightbox?geometry=1')
  await page.getByRole('button').click()
  const geometry = JSON.parse(await page.locator('output').textContent())
  expect(geometry.trigger).toEqual({ x: 40, y: 40, w: 100, h: 100 })
  expect(geometry.image).toEqual({ x: 40, y: 50, w: 100, h: 100 })
  expect(geometry.visible).toEqual({ x: 40, y: 50, w: 60, h: 80 })
  expect(geometry.radius).toBe(12)
  expect(geometry.objectFit).toBe('cover')
  expect(geometry.objectPosition).toEqual([0, 1])
})


test('passes responsive image candidates to the displayed image', async ({ page }) => {
  await page.goto('/lightbox')
  await page.getByRole('button', { name: 'Open photos' }).click()
  const image = page.getByRole('img', { name: 'Color grid', exact: true })
  await expect(image).toHaveAttribute('srcset', /640w$/)
  await expect(image).toHaveAttribute('sizes', '100vw')
})


test('keeps the selected trigger visible and can disable background scrolling', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/lightbox?scrollgallery')
  const scroll = page.getByTestId('gallery-scroll')
  await page.getByRole('button', { name: 'First trigger' }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect.poll(() => scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(500)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.goto('/lightbox?scrollgallery&noscroll')
  await page.getByRole('button', { name: 'First trigger' }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.waitForTimeout(250)
  expect(await scroll.evaluate((element) => element.scrollTop)).toBe(0)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  expect(await scroll.evaluate((element) => element.scrollTop)).toBe(0)
})

test('closing immediately after paging brings the selected trigger into view', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/lightbox?scrollgallery')
  const scroll = page.getByTestId('gallery-scroll')
  await page.getByRole('button', { name: 'First trigger' }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect.poll(() => scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(500)
})


test('continuous drag updates the media without re-rendering controls on each sample', async ({ page }) => {
  await page.goto('/lightbox?perf')
  await openGestureViewer(page)
  const image = page.getByRole('img', { name: 'Color grid', exact: true })
  const box = await image.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 30, y, { steps: 3 })
  await page.mouse.move(x - 60, y, { steps: 3 })
  await page.waitForTimeout(100)
  const before = await page.evaluate(() => window.lightboxControlRenders)
  await page.mouse.move(x - 130, y, { steps: 20 })
  const after = await page.evaluate(() => window.lightboxControlRenders)
  expect(after).toBe(before)
  await page.mouse.up()
})


test('headless motion values update an app-owned viewport without per-sample React renders', async ({ page }) => {
  await page.goto('/lightbox?headless&fast')
  const image = page.getByRole('img', { name: 'Headless image' })
  await page.getByRole('button', { name: 'Headless zoom' }).click()
  await expect(image).toHaveCSS('transform', /matrix\(1\.5/)
  await expect.poll(() => image.evaluate((node) => node.parentElement.style.touchAction)).not.toBe('')
  const box = await image.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 30, y, { steps: 3 })
  await page.mouse.move(x + 60, y, { steps: 3 })
  await page.waitForTimeout(100)
  const before = await page.evaluate(() => window.headlessRenders)
  const transform = await image.evaluate((node) => getComputedStyle(node).transform)
  await page.mouse.move(x + 100, y, { steps: 12 })
  await expect.poll(() => image.evaluate((node) => getComputedStyle(node).transform)).not.toBe(transform)
  expect(await page.evaluate(() => window.headlessRenders)).toBe(before)
  await page.mouse.up()
})

test('zoom springs to its target and reduced motion applies it immediately', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/lightbox')
  await openGestureViewer(page)
  const image = page.getByRole('img', { name: 'Color grid', exact: true })
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  const early = await image.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).a)
  expect(early).toBeLessThan(1.5)
  await expect.poll(() => image.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).a)).toBeCloseTo(1.5, 2)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/lightbox')
  await page.getByRole('button', { name: 'Open photos' }).click()
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await expect(image).toHaveCSS('transform', /matrix\(1\.5/)
})

test('a zoomed image continues moving after a fast pan release', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/lightbox')
  await openGestureViewer(page)
  const image = page.getByRole('img', { name: 'Color grid', exact: true })
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await expect.poll(() => image.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).a)).toBeCloseTo(1.5, 2)
  const box = await image.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 25, y, { steps: 2 })
  await page.mouse.move(x + 100, y, { steps: 3 })
  await page.mouse.up()
  const released = await image.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).e)
  await page.waitForTimeout(120)
  const later = await image.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).e)
  expect(later).toBeGreaterThan(released + 1)
})

test('a page swipe settles before committing the next item', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/lightbox')
  await openGestureViewer(page)
  const image = page.getByRole('img', { name: 'Color grid', exact: true })
  const box = await image.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 25, y, { steps: 2 })
  await page.mouse.move(x - 180, y, { steps: 4 })
  await page.mouse.up()
  await expect(image).toBeVisible()
  const released = await image.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).e)
  await page.waitForTimeout(70)
  const during = await image.evaluate((node) => new DOMMatrix(getComputedStyle(node).transform).e)
  expect(during).toBeLessThan(released - 1)
  await expect(page.getByRole('img', { name: 'Second color grid', exact: true })).toBeVisible()
})

test('closing during a page transition cannot commit the old swipe after reopening', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/lightbox')
  await openGestureViewer(page)
  const image = page.getByRole('img', { name: 'Color grid', exact: true })
  const box = await image.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 25, y, { steps: 2 })
  await page.mouse.move(x - 180, y, { steps: 4 })
  await page.mouse.up()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await page.getByRole('button', { name: 'Open photos' }).click()
  await page.waitForTimeout(400)
  await expect(image).toBeVisible()
  await expect(page.getByRole('img', { name: 'Second color grid', exact: true })).toHaveCount(0)
})

test('video transport remains usable while swipes page from the video surface', async ({ page }) => {
  await page.goto('/lightbox')
  await openGestureViewer(page)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  const video = page.locator('video[aria-label="Sample video"]')
  await expect(video).toBeVisible()
  await expect.poll(() => video.evaluate((node) => node.readyState)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await expect.poll(() => video.evaluate((node) => node.currentTime)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  const slider = page.getByRole('slider', { name: 'Seek in seconds' })
  const thumb = await slider.boundingBox()
  const seek = await page.locator('[class*="seekTrack"]').boundingBox()
  const beforeSeek = await video.evaluate((node) => node.currentTime)
  const duration = await video.evaluate((node) => node.duration)
  await page.mouse.move(thumb.x + thumb.width / 2, thumb.y + thumb.height / 2)
  await page.mouse.down()
  await page.mouse.move(seek.x + seek.width * 0.8, seek.y + seek.height / 2, { steps: 6 })
  await page.mouse.up()
  await expect.poll(() => video.evaluate((node) => node.currentTime)).toBeGreaterThan(beforeSeek + duration * 0.15)
  await expect(video).toBeVisible()
  const box = await video.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 25, y, { steps: 2 })
  await page.mouse.move(x + 200, y, { steps: 6 })
  await page.mouse.up()
  const previous = page.getByRole('img', { name: 'Second color grid', exact: true })
  await expect(previous).toBeVisible()
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click()
  await expect(previous).toHaveCSS('transform', /matrix\(1\.5/)
})

test('dragging a video surface vertically dismisses the viewer', async ({ page }) => {
  await page.goto('/lightbox')
  await openGestureViewer(page)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  const video = page.locator('video[aria-label="Sample video"]')
  await expect(video).toBeVisible()
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const box = await video.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 3
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 25, { steps: 2 })
  await page.mouse.move(x, y + 200, { steps: 6 })
  await page.mouse.up()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})


test('video destinations show a poster during swipes and in thumbnails', async ({ page }) => {
  await page.goto('/lightbox?poster')
  await openGestureViewer(page)
  await expect(page.getByRole('button', { name: 'Show Sample video' }).locator('img')).toHaveAttribute('src', /^data:image/)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  const image = page.getByRole('img', { name: 'Second color grid', exact: true })
  const box = await image.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 25, y, { steps: 2 })
  await page.mouse.move(x - 160, y, { steps: 6 })
  await expect(page.locator('img[aria-hidden="true"]')).toHaveCount(2)
  await page.mouse.up()
  const video = page.locator('video[aria-label="Sample video"]')
  await expect(video).toBeVisible()
  await expect(video).toHaveAttribute('poster', /^data:image/)
})

test('video destinations without posters show a labeled swipe placeholder', async ({ page }) => {
  await page.goto('/lightbox')
  await openGestureViewer(page)
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  const image = page.getByRole('img', { name: 'Second color grid', exact: true })
  const box = await image.boundingBox()
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 25, y, { steps: 2 })
  await page.mouse.move(x - 160, y, { steps: 6 })
  await expect(page.locator('[class*="videoPreview"]')).toHaveText('Video')
  await page.mouse.up()
  await expect(page.locator('video[aria-label="Sample video"]')).toBeVisible()
})


test('localizes built-in controls and renders an interactive rich caption', async ({ page }) => {
  await page.goto('/lightbox?locale')
  await page.getByRole('button', { name: 'Open photos' }).click()
  const dialog = page.getByRole('dialog', { name: 'Galería' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('1 de 3')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Cerrar' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Anterior' })).toBeDisabled()
  await expect(dialog.getByRole('button', { name: 'Acercar' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Alejar' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Mostrar 1: Color grid' })).toHaveClass(/appThumbnail/)
  await expect(dialog.locator('.appIndicator')).toBeVisible()
  await expect(dialog.getByRole('link', { name: 'Autora' })).toHaveAttribute('href', '/creator')
  const input = dialog.getByRole('textbox', { name: 'Nota' })
  await input.focus()
  await input.evaluate((node) => node.setSelectionRange(1, 1))
  await page.keyboard.press('ArrowRight')
  expect(await input.evaluate((node) => node.selectionStart)).toBe(2)
  await expect(dialog.getByText('1 de 3')).toBeVisible()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await expect(dialog.getByRole('group', { name: 'Controles de vídeo' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Reproducir' })).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Mostrar 3: Sample video' })).toContainText('Vídeo')
  await dialog.getByRole('button', { name: 'Cerrar' }).click()
  await expect(dialog).toHaveCount(0)
})

test('video seek keys do not page the gallery', async ({ page }) => {
  await page.goto('/lightbox')
  await page.getByRole('button', { name: 'Open last photo' }).click()
  const video = page.locator('video[aria-label="Sample video"]')
  await expect(video).toBeVisible()
  await expect.poll(() => video.evaluate((node) => node.readyState)).toBeGreaterThan(0)
  const slider = page.getByRole('slider', { name: 'Seek in seconds' })
  await slider.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(async () => Number(await slider.getAttribute('aria-valuenow'))).toBeGreaterThan(0)
  await page.keyboard.press('ArrowLeft')
  await expect(video).toBeVisible()
  await expect(page.getByRole('img', { name: 'Second color grid', exact: true })).toHaveCount(0)
})


test('reports a failed image and retries without dismissing the viewer', async ({ page }) => {
  let calls = 0
  let release
  const pending = new Promise((resolve) => { release = resolve })
  await page.route('**/flaky.svg', async (route) => {
    calls++
    if (calls === 1) {
      await pending
      await route.fulfill({ status: 503, body: 'unavailable', headers: { 'Cache-Control': 'no-store' } })
    } else {
      await route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="blue"/></svg>', headers: { 'Cache-Control': 'no-store' } })
    }
  })
  await page.goto('/lightbox?broken')
  await page.getByRole('button', { name: 'Open photos' }).click()
  await expect(page.getByRole('status')).toHaveText('Loading image…')
  release()
  await expect(page.getByRole('alert')).toHaveText('Image could not be loaded.')
  expect(await page.evaluate(() => window.imageErrors)).toEqual([{ src: '/flaky.svg', index: 0 }])
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByRole('img', { name: 'Color grid', exact: true })).toBeVisible()
  await expect.poll(() => calls).toBe(2)
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('a late image failure does not affect a newer selection', async ({ page }) => {
  let release
  const pending = new Promise((resolve) => { release = resolve })
  await page.route('**/flaky.svg', async (route) => {
    await pending
    await route.fulfill({ status: 503, body: 'unavailable' }).catch(() => {})
  })
  await page.goto('/lightbox?broken')
  await page.getByRole('button', { name: 'Open photos' }).click()
  await expect(page.getByRole('status')).toHaveText('Loading image…')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('img', { name: 'Second color grid', exact: true })).toBeVisible()
  release()
  await page.waitForTimeout(100)
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(await page.evaluate(() => window.imageErrors ?? [])).toEqual([])
})

test('a failed item reports a new failure after leaving and returning', async ({ page }) => {
  await page.route('**/flaky.svg', (route) => route.fulfill({ status: 503, body: 'unavailable', headers: { 'Cache-Control': 'no-store' } }))
  await page.goto('/lightbox?broken')
  await page.getByRole('button', { name: 'Open photos' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('img', { name: 'Second color grid', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Previous', exact: true }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.imageErrors?.length ?? 0)).toBe(2)
})


test('an empty image source fails promptly instead of loading forever', async ({ page }) => {
  await page.goto('/lightbox?empty')
  await page.getByRole('button', { name: 'Open photos' }).click()
  await expect(page.getByRole('alert')).toHaveText('Image could not be loaded.')
  await expect.poll(() => page.evaluate(() => window.imageErrors?.length ?? 0)).toBe(1)
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect.poll(() => page.evaluate(() => window.imageErrors?.length ?? 0)).toBe(2)
  await expect(page.getByRole('status')).toHaveCount(0)
})

test('the backdrop follows thumbnail opening and closing progress', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/lightbox?morph=1')
  await page.getByRole('button', { name: 'Open photos' }).click()
  const backdrop = page.locator('[class*="backdrop"]')
  await expect(backdrop).toHaveCount(1)
  await expect(page.locator('[class*=morphClip]')).toHaveCount(1)
  const early = await backdrop.evaluate((node) => Number(getComputedStyle(node).opacity))
  expect(early).toBeLessThan(1)
  await expect.poll(() => backdrop.evaluate((node) => Number(getComputedStyle(node).opacity))).toBeGreaterThan(0.99)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect.poll(() => backdrop.evaluate((node) => Number(getComputedStyle(node).opacity))).toBeLessThan(0.9)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})



test('returns focus to an app-selected element after closing', async ({ page }) => {
  await page.goto('/lightbox?finalfocus')
  await page.getByRole('button', { name: 'Open photos' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Gallery heading' })).toBeFocused()
})


test('applies the configured transition to opening and closing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/lightbox?morph=1&slowtransition=1')
  await page.getByRole('button', { name: 'Open photos' }).click()
  const clip = page.locator('[class*=morphClip]')
  await expect(clip).toHaveCount(1)
  await page.waitForTimeout(350)
  await expect(clip).toHaveCount(1)
  await expect(clip).toHaveCount(0, { timeout: 3000 })
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(clip).toHaveCount(1)
  await page.waitForTimeout(350)
  await expect(clip).toHaveCount(1)
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 3000 })
})

test('zero-duration transitions complete immediately', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/lightbox?morph=1&instanttransition=1')
  await page.getByRole('button', { name: 'Open photos' }).click()
  await expect(page.locator('[class*=morphClip]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})


test('supports spring thumbnail transitions in both directions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/lightbox?morph=1&springtransition=1')
  const clip = page.locator('[class*=morphClip]')
  await page.getByRole('button', { name: 'Open photos' }).click()
  await expect(clip).toHaveCount(1)
  await expect(clip).toHaveCount(0, { timeout: 5000 })
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(clip).toHaveCount(1)
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 5000 })
})


test('does not start an opening transition after a dimensionless image fails', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.route('**/flaky.svg', (route) => route.fulfill({ status: 503, body: 'unavailable' }))
  await page.goto('/lightbox?broken&nodimensions&morph=1&slowtransition=1')
  await page.getByRole('button', { name: 'Open photos' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  expect(await page.locator('[class*=morphClip]').count()).toBe(0)
  await expect(page.getByRole('img', { name: 'Second color grid' })).toBeVisible()
})

test('changing selection while an image loads cancels the pending opening transition', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  let release
  const pending = new Promise((resolve) => { release = resolve })
  await page.route('**/flaky.svg', async (route) => {
    await pending
    await route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" />' }).catch(() => {})
  })
  await page.goto('/lightbox?broken&nodimensions&morph=1&slowtransition=1')
  await page.getByRole('button', { name: 'Open photos' }).click()
  await expect(page.getByRole('status')).toHaveText('Loading image…')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  expect(await page.locator('[class*=morphClip]').count()).toBe(0)
  await expect(page.getByRole('img', { name: 'Second color grid' })).toBeVisible()
  release()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Open photos' }).click()
  await expect(page.locator('[class*=morphClip]')).toHaveCount(1)
})


test('allows app-owned video transport controls', async ({ page }) => {
  await page.goto('/lightbox?customvideo')
  await page.getByRole('button', { name: 'Open last photo' }).click()
  await expect(page.getByRole('button', { name: 'Custom play' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Custom play' }).click()
  await expect.poll(() => page.locator('video').evaluate((node) => node.paused)).toBe(false)
})


test('can hide the video transport', async ({ page }) => {
  await page.goto('/lightbox?hidevideo')
  await page.getByRole('button', { name: 'Open last photo' }).click()
  await expect(page.locator('video')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toHaveCount(0)
})


test('headless zoom state updates with motion-only rendering', async ({ page }) => {
  await page.goto('/lightbox?headless&fast')
  await expect(page.getByTestId('headless-zoom-state')).toHaveText('Fit')
  await page.getByRole('button', { name: 'Headless zoom' }).click()
  await expect(page.getByTestId('headless-zoom-state')).toHaveText('Zoomed')
  await page.getByRole('button', { name: 'Headless reset' }).click()
  await expect(page.getByTestId('headless-zoom-state')).toHaveText('Fit')
})

test('composed sidebar shares thumbnail transition, paging and focus restoration', async ({ page }) => {
  await page.goto('/lightbox?composed')
  await page.addStyleTag({ content: '.composedViewport.composedViewport { right: 140px; }' })
  const trigger = page.getByRole('button', { name: 'Open composed gallery' })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: 'Composed gallery' })
  await expect(dialog).toBeVisible()
  const image = dialog.getByRole('img', { name: 'Color grid' })
  await expect(image).toHaveCSS('opacity', '1')
  const box = await image.boundingBox()
  if (!box) throw new Error('Expected the fitted image to have bounds')

  const x = box.x + box.width * 0.75
  const y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 300, y, { steps: 10 })
  await page.mouse.up()
  await expect(dialog.getByRole('button', { name: 'Show Second color grid' })).toHaveAttribute('aria-current', 'true')
  await dialog.getByRole('button', { name: 'Close' }).click()
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()
})

test('presentations keep app CSS, keyboard dismissal and focus restoration', async ({ page }) => {
  await page.goto('/lightbox?presentations')
  for (const [label, role] of [
    ['Open preferences', 'dialog'],
    ['Open inspector', 'dialog'],
    ['Delete draft', 'alertdialog'],
    ['Actions', 'menu'],
    ['More details', 'dialog'],
  ]) {
    const trigger = page.getByRole('button', { name: label, exact: true })
    await trigger.click()
    const surface = page.getByRole(role)
    await expect(surface).toHaveCSS('background-color', 'rgb(245, 248, 252)')
    await expect(surface).toHaveCSS('border-top-left-radius', '17px')
    await page.keyboard.press('Escape')
    await expect(surface).toHaveCount(0)
    await expect(trigger).toBeFocused()
  }
})

test('context actions and previews render in the app', async ({ page }) => {
  await page.goto('/lightbox?presentations')
  await page.getByRole('button', { name: 'Draft context actions' }).click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Archive draft' }).click()
  await expect(page.getByTestId('last-action')).toHaveText('Archived')
  await page.getByRole('button', { name: 'About sync' }).focus()
  await expect(page.getByRole('tooltip')).toContainText('Saved changes')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await page.getByRole('link', { name: 'Browse controls' }).hover()
  await expect(page.getByText('Inputs, selections, and shared controls.')).toBeVisible()
})

test('presentation motion retains a closing dialog and reverses without remounting', async ({page}) => {
  await page.goto('/lightbox?motionprobe')
  await page.getByText('Show').click()
  const dialog = page.locator('[role="dialog"]')
  await expect(dialog).toHaveCSS('opacity', '1')
  await expect(dialog).not.toHaveCSS('transform', 'none')
  await dialog.evaluate(node => node.dataset.identity = 'first')
  await page.getByText('Reverse').click()
  await expect(dialog).toHaveCSS('opacity', '1')
  await page.waitForTimeout(700)
  await expect(dialog).toHaveAttribute('data-identity', 'first')
  await page.getByText('Close').click()
  await expect(dialog.locator('..')).toHaveAttribute('aria-hidden','true')
  await expect(dialog).toHaveCount(0)
  await page.getByText('Notify').click()
  await expect(page.locator('li')).toHaveCSS('opacity','1')
  await page.getByText('Dismiss all').click()
  await expect(page.locator('li')).toHaveAttribute('aria-hidden','true')
  await expect(page.locator('li')).toHaveCount(0)
})

test('presentation motion respects reduced motion and tracks sheet displacement', async ({page}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/lightbox?motionprobe')
  await page.getByText('Show').click()
  await expect(page.getByRole('dialog')).toHaveCSS('transform','none')
  await page.getByText('Close').click()
  expect(await page.locator('[role="dialog"]').count()).toBe(0)
  await page.goto('/lightbox?presentations')
  // One loads the gesture runtime asynchronously on the first binding.
  const ready = page.waitForResponse(response => response.url().endsWith('.wasm'))
  await page.getByText('Open inspector').click()
  await (await ready).finished()
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const sheet = page.getByRole('dialog')
  const handle = await page.getByText('Inspector',{exact:true}).boundingBox()
  const before = await sheet.boundingBox()
  await page.mouse.move(handle.x+5,handle.y+5)
  await page.mouse.down()
  await page.mouse.move(handle.x+5,handle.y+90,{steps: 8})
  await expect.poll(async () => (await sheet.boundingBox()).y-before.y).toBeGreaterThan(40)
  await page.mouse.up()
  await expect(sheet).toHaveCount(0)
})

test('part bindings follow checked, slider, expansion and tab state', async ({page}) => {
  await page.goto('/lightbox?partsprobe')
  const toggle = page.getByRole('switch')
  await expect(toggle.locator('span').first()).toHaveCSS('opacity','0')
  await toggle.click()
  await expect(toggle.locator('span').first()).toHaveCSS('opacity','1')
  const thumb = page.getByRole('slider')
  await expect(thumb).toHaveCSS('opacity','0.35')
  await thumb.press('End')
  await expect(thumb).toHaveCSS('opacity','1')
  const trigger = page.getByText('Expand')
  await trigger.click()
  await expect(trigger).toHaveCSS('transform','matrix(1, 0, 0, 1, 1, 0)')
  const second = page.getByRole('tab', {name:'Second'})
  await second.click()
  const tab = await second.boundingBox()
  await expect.poll(async () => Math.round((await page.getByTestId('indicator').boundingBox()).x)).toBe(Math.round(tab.x))
})

test('sheet scroll hands off to a content drag at the top without a jump', async ({ page }) => {
  await page.goto('/lightbox?presentations')
  await page.getByText('Open inspector').click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toHaveCSS('opacity', '1')
  const content = page.getByText('Inspect the active selection.')
  await content.evaluate(node => { node.style.height = '1200px' })
  await sheet.evaluate(node => { node.scrollTop = 100 })
  const start = await sheet.boundingBox()
  await page.mouse.move(start.x+50, start.y+90)
  await page.mouse.down()
  await page.mouse.move(start.x+50, start.y+180, {steps: 6})
  expect((await sheet.boundingBox()).y).toBe(start.y)
  await sheet.evaluate(node => { node.scrollTop = 0 })
  await page.mouse.move(start.x+50, start.y+230, {steps: 5})
  await expect.poll(async () => (await sheet.boundingBox()).y-start.y).toBeCloseTo(50,0)
  await page.mouse.move(start.x+50, start.y+540, {steps: 10})
  await page.mouse.up()
  await expect(sheet).toHaveCount(0)
})

test('sheet content accepts a mobile pull and leaves horizontal touches alone', async ({ browser }) => {
  const page = await browser.newPage({ hasTouch: true, isMobile: true, viewport: {width:390,height:844} })
  try {
    await page.goto('/lightbox?presentations')
    await page.getByText('Open inspector').tap()
    const sheet = page.getByRole('dialog')
    await expect(sheet).toHaveCSS('opacity','1')
    const body = await page.getByText('Inspect the active selection.').boundingBox()
    const client = await page.context().newCDPSession(page)
    const touch = (type,dx=0,dy=0) => client.send('Input.dispatchTouchEvent', {
      type, touchPoints: type === 'touchEnd' ? [] : [{x:body.x+30+dx,y:body.y+4+dy}]
    })
    await touch('touchStart')
    await touch('touchMove',80,4)
    await touch('touchEnd')
    await expect(sheet).toBeVisible()
    await touch('touchStart')
    for (let y=10;y<=100;y+=10) await touch('touchMove',0,y)
    await touch('touchEnd')
    await expect(sheet).toHaveCount(0)
  } finally {
    await page.close()
  }
})

test('a continuous touch scrolls a nested region before pulling the sheet', async ({browser}) => {
  const page = await browser.newPage({ hasTouch:true,isMobile:true,viewport:{width:390,height:844} })
  try {
    await page.goto('/lightbox?presentations')
    await page.getByText('Open inspector').tap()
    const sheet = page.getByRole('dialog')
    await expect(sheet).toHaveCSS('opacity','1')
    const content = page.getByText('Inspect the active selection.')
    await content.evaluate(node => {
      node.style.height='360px'
      node.style.overflowY='auto'
      const spacer=document.createElement('span')
      spacer.style.display='block'
      spacer.style.height='900px'
      node.append(spacer)
      node.scrollTop=120
    })
    const body = await content.boundingBox()
    const start = await sheet.boundingBox()
    const client = await page.context().newCDPSession(page)
    const touch = (type,y) => client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:body.x+60,y:body.y+10+y}]})
    await touch('touchStart',0)
    for(let y=10;y<=80;y+=10) await touch('touchMove',y)
    expect(await content.evaluate(node=>node.scrollTop)).toBeGreaterThan(0)
    expect((await sheet.boundingBox()).y).toBe(start.y)
    for(let y=90;y<=260;y+=10) await touch('touchMove',y)
    await expect.poll(()=>content.evaluate(node=>node.scrollTop)).toBe(0)
    await expect.poll(async()=>(await sheet.boundingBox()).y-start.y).toBeGreaterThan(60)
    await touch('touchEnd')
  } finally {
    await page.close()
  }
})

test('sheet grows from its lower stop and stays anchored while expanding', async ({page}) => {
  await page.goto('/lightbox?motionprobe')
  await page.getByText('Open stops').click()
  const sheet=page.getByRole('dialog')
  await expect(sheet).toHaveCSS('opacity','1')
  const start=await sheet.boundingBox()
  expect(start.height).toBe(220)
  await page.mouse.move(start.x+70,start.y+75)
  await page.mouse.down()
  await page.mouse.move(start.x+70,start.y-85,{steps:10})
  await expect.poll(async()=>(await sheet.boundingBox()).height).toBeGreaterThan(360)
  const moved=await sheet.boundingBox()
  expect(moved.y+moved.height).toBeCloseTo(start.y+start.height,0)
  await page.mouse.up()
  await expect.poll(async()=>(await sheet.boundingBox()).height).toBeCloseTo(440,0)
})

test('a short sheet pull fades the backdrop and springs back', async ({ page }) => {
  await page.goto('/lightbox?motionprobe')
  await page.getByText('Open stops').click()
  const sheet = page.getByRole('dialog')
  const backdrop = page.locator('[data-modal-backdrop]')
  await expect(backdrop).toHaveCSS('opacity', '1')
  const start = await sheet.boundingBox()
  await page.mouse.move(start.x + 70, start.y + 80)
  await page.mouse.down()
  for (let delta = 5; delta <= 40; delta += 5) {
    await page.mouse.move(start.x + 70, start.y + 80 + delta)
    await page.waitForTimeout(35)
  }
  await expect.poll(() => backdrop.evaluate(node => Number(getComputedStyle(node).opacity))).toBeLessThan(0.9)
  await page.mouse.up()
  await expect(backdrop).toHaveCSS('opacity', '1')
  await expect.poll(async () => (await sheet.boundingBox()).y).toBeCloseTo(start.y, 0)
})

test('nested modal owns Escape and restores its parent trigger', async ({page}) => {
  await page.goto('/lightbox?stackprobe')
  await page.getByText('Show sheet').click()
  const trigger = page.getByRole('button', {name: 'Open confirmation'})
  await trigger.click()
  await expect(page.getByRole('textbox', {name:'Reason'})).toBeFocused()
  const backdrop = page.locator('[data-modal-backdrop]').last()
  await expect.poll(async () => (await backdrop.boundingBox()).height).toBe(page.viewportSize().height)
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await expect(page.getByRole('dialog', {name:'Editor'})).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('Show sheet')).toBeFocused()
})

test('keyboard inset follows One viewport updates and resets on dismissal', async ({page}) => {
  await page.goto('/lightbox?stackprobe')
  await page.getByText('Show sheet').click()
  await page.getByRole('textbox', {name:'Note'}).focus()
  const panel = page.getByRole('dialog')
  const bottom = async () => panel.evaluate(node=>node.getBoundingClientRect().bottom)
  await expect(panel).toHaveCSS('opacity','1')
  await page.getByRole('textbox',{name:'Note'}).evaluate(input => { input.style.marginTop='460px' })
  const start = await bottom()
  const resize = height => page.evaluate(height => {
    Object.defineProperty(visualViewport,'height',{value:height,configurable:true})
    visualViewport.dispatchEvent(new Event('resize'))
  },height)
  await resize(start-250)
  await expect.poll(bottom).toBeCloseTo(start-250,0)
  await expect.poll(() => page.getByRole('textbox',{name:'Note'}).evaluate(input=>input.getBoundingClientRect().bottom)).toBeLessThanOrEqual(start-250)
  await resize(start)
  await expect.poll(bottom).toBeCloseTo(start,0)
})

test('swipe notification dismisses one toast and keeps the other active', async ({page}) => {
  await page.goto('/lightbox?motionprobe')
  const notify=page.getByText('Notify',{exact:true})
  await notify.click()
  await notify.click()
  const rows=page.locator('li')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toHaveCSS('opacity','1')
  const rect=await rows.first().boundingBox()
  await page.mouse.move(rect.x+8,rect.y+12)
  await page.mouse.down()
  await page.mouse.move(rect.x+rect.width-4,rect.y+12,{steps:10})
  await page.mouse.up()
  await expect(rows).toHaveCount(1)
  await page.getByRole('button',{name:'Dismiss notification'}).click()
  await expect(rows).toHaveCount(0)
})

test('presentation recipe preserves reduced motion', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/lightbox?stackprobe')
  await page.getByText('Show sheet').click()
  await page.getByText('Open confirmation').click()
  await expect(page.getByRole('dialog',{name:'Confirmation'})).toHaveCSS('transform','none')
})

test('presentation recipe anchors the popover and AutoSize tracks intrinsic changes', async ({page}) => {
  await page.goto('/lightbox?stackprobe')
  await page.getByText('Show preview').click()
  const panel=page.getByRole('dialog')
  await expect(panel).toHaveCSS('opacity','1')
  await expect.poll(()=>panel.evaluate(node => getComputedStyle(node).transformOrigin.split(' ')[1])).toBe('0px')
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await page.getByText('Resize').click()
  const initial=await panel.boundingBox()
  await page.getByText('Toggle extra').click()
  await expect.poll(async()=>(await panel.boundingBox()).height-initial.height).toBeCloseTo(180,0)
  await page.getByText('Toggle extra').click()
  await expect.poll(async()=>(await panel.boundingBox()).height).toBeCloseTo(initial.height,0)
})
