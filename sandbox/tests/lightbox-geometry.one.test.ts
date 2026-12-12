import { expect, open, test } from 'one/test'

test('measures inline thumbnail styling and ancestor clipping', async () => {
  const app = await open('/lightbox-geometry')
  await app.getByRole('button', { name: 'Measure thumbnail' }).tap()
  const geometry = JSON.parse(await app.getByTestId('geometry').text())
  expect(geometry.radius).toBe(12)
  expect(geometry.objectFit).toBe('contain')
  expect(geometry.objectPosition).toEqual([0, 1])
  expect(geometry.visible.w < geometry.image.w).toBe(true)
  expect(geometry.visible.h < geometry.image.h).toBe(true)
}, { targets: ['headless', 'ios'] })
