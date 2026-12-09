import { expect, open, test } from 'one/test'

test('chart exposes named marks and activates a negative bar', async () => {
  const app = await open('/charts')
  const january = app.getByRole('button', { name: 'Jan: 12' })
  for (let attempt = 0; attempt < 10 && (await january.count()) === 0; attempt++) {
    await app.clock.advance(100)
  }
  await expect(january).toExist()
  await expect(app.getByRole('button', { name: 'Mar: 18' })).toExist()
  await app.getByRole('button', { name: 'Feb: -5' }).tap()
  await app.clock.settle()
  const status = app.getByRole('status')
  if (await status.count()) {
    await expect(status).toHaveText('Selected Feb: -5')
  } else {
    await expect(app.getByText('Selected Feb: -5')).toExist()
  }
})
