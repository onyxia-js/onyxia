import { expect, open, test } from 'one/test'

test('a blocking image reveals its boundary after loading', async () => {
  const app = await open('/blocking-image')
  await app.getByRole('button', { name: 'Load image' }).tap()
  await expect(app.getByRole('status')).toHaveText('Loading image…')
  await expect(app.getByText('Image details')).toHaveCount(0)
  await app.clock.advance(1500)
  await expect(app.getByRole('image', { name: 'Sample image' })).toExist()
  await expect(app.getByText('Image details')).toExist()
  await expect(app.getByRole('status')).toHaveCount(0)
}, { targets: ['web'] })

test('a failed image load reaches the error boundary', async () => {
  const app = await open('/blocking-image')
  await app.getByRole('button', { name: 'Load broken image' }).tap()
  await app.clock.advance(1500)
  await expect(app.getByRole('alert')).toHaveText('Could not load the image.')
  await expect(app.getByText('Image details')).toHaveCount(0)
}, { targets: ['web'] })
