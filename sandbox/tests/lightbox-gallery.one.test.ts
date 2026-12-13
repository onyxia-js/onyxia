import { expect, open, test } from 'one/test'

test('opens the selected gallery tile and navigates with the custom toolbar', async () => {
  const app = await open('/lightbox')
  await app.getByRole('button', { name: 'Open landscape' }).tap()
  await app.clock.settle()
  await expect(app.getByText('2 / 3')).toExist()
  await app.getByRole('button', { name: 'Previous' }).tap()
  await app.clock.settle()
  await expect(app.getByText('1 / 3')).toExist()
  await app.getByRole('button', { name: 'Close' }).tap()
  await app.clock.settle()
  await expect(app.getByRole('button', { name: 'Open landscape' })).toExist()
}, { targets: ['headless'] })
