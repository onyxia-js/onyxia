import { expect, open, test } from 'one/test'

test('opens, zooms, pages, and closes on Android', async () => {
  const app = await open('/lightbox-probe')
  await app.clock.advance(500)
  await app.getByRole('button', { name: 'Open photos' }).tap()
  await app.clock.advance(800)
  await expect(app.getByText('First photo')).toExist()
  await app.getByRole('button', { name: 'Zoom in' }).tap()
  await app.clock.advance(400)
  await app.getByRole('button', { name: 'Next' }).tap()
  await app.clock.advance(700)
  await expect(app.getByText('Second photo')).toExist()
  await app.getByRole('button', { name: 'Close' }).tap()
  await app.clock.advance(500)
  await expect(app.getByRole('button', { name: 'Close' })).toHaveCount(0)
  await expect(app.getByRole('button', { name: 'Open photos' })).toExist()
}, { targets: ['android'] })

test('pages and dismisses by dragging on Android', async () => {
  const configuredSerial = process.env.ONYXIA_ANDROID_SERIAL
  if (!configuredSerial) throw new Error('Set ONYXIA_ANDROID_SERIAL to the test device serial')
  const serial: string = configuredSerial
  const size = Bun.spawn(['adb', '-s', serial, 'shell', 'wm', 'size'], { stdout: 'pipe' })
  const output = await new Response(size.stdout).text()
  expect(await size.exited).toBe(0)
  const dimensions = [...output.matchAll(/(?:Physical|Override) size: (\d+)x(\d+)/g)].at(-1)
  if (!dimensions) throw new Error('Could not determine Android display size')
  const width = Number(dimensions[1])
  const height = Number(dimensions[2])
  async function swipe(x1: number, y1: number, x2: number, y2: number) {
    const coordinates = [x1 * width, y1 * height, x2 * width, y2 * height].map((value) => String(Math.round(value)))
    const gesture = Bun.spawn(['adb', '-s', serial, 'shell', 'input', 'swipe', ...coordinates, '300'])
    expect(await gesture.exited).toBe(0)
  }
  const app = await open('/lightbox-probe')
  await app.clock.advance(500)
  await app.getByRole('button', { name: 'Open photos' }).tap()
  await app.clock.advance(800)
  await swipe(0.79, 0.49, 0.20, 0.49)
  await app.clock.advance(700)
  await expect(app.getByText('Second photo')).toExist()
  await swipe(0.50, 0.33, 0.50, 0.82)
  await app.clock.advance(700)
  await expect(app.getByRole('button', { name: 'Close' })).toHaveCount(0)
  await expect(app.getByRole('button', { name: 'Open photos' })).toExist()
}, { targets: ['android'] })
