import { expect, open, test } from 'one/test'

test('returns focus to the configured target', async () => {
  const app = await open('/lightbox-focus')
  await app.getByRole('button', { name: 'Open gallery' }).tap()
  await app.clock.settle()
  await app.getByRole('button', { name: 'Close' }).tap()
  await app.clock.settle()
  expect((await app.native('return-target')).element?.focused).toBe(true)
}, { targets: ['ios'] })
