import { expect, open, test } from 'one/test'

test('a blocking background reveals its content after the image is ready', async () => {
  const app = await open('/blocking-assets')
  await app.getByRole('button', { name: 'Load background' }).tap()
  await expect(app.getByRole('status')).toHaveText('Loading asset…')
  await expect(app.getByRole('heading', { name: 'Background ready' })).toHaveCount(0)
  await app.clock.advance(1500)
  await expect(app.getByRole('heading', { name: 'Background ready' })).toExist()
}, { targets: ['web'] })

test('blocking fonts reveal content after the font is registered', async () => {
  const app = await open('/blocking-assets')
  await app.getByRole('button', { name: 'Load font' }).tap()
  await expect(app.getByRole('status')).toHaveText('Loading asset…')
  await expect(app.getByText('Font ready')).toHaveCount(0)
  await app.clock.advance(1500)
  await expect(app.getByText('Font ready')).toExist()
}, { targets: ['web'] })

test('a blocking video poster reveals a player without waiting for video data', async () => {
  const app = await open('/blocking-assets')
  await app.getByRole('button', { name: 'Load video poster' }).tap()
  await expect(app.getByRole('status')).toHaveText('Loading asset…')
  await expect(app.getByTestId('video-preview')).toHaveCount(0)
  await app.clock.advance(1500)
  await expect(app.getByTestId('video-preview')).toExist()
  await expect(app.getByText('Video preview')).toExist()
}, { targets: ['web'] })

test('a video poster can reuse the ready background image', async () => {
  const app = await open('/blocking-assets')
  await app.getByRole('button', { name: 'Load background' }).tap()
  await app.clock.advance(1500)
  await expect(app.getByRole('heading', { name: 'Background ready' })).toExist()
  await app.getByRole('button', { name: 'Load video poster' }).tap()
  await expect(app.getByTestId('video-preview')).toExist()
  await expect(app.getByRole('status')).toHaveCount(0)
}, { targets: ['web'] })
