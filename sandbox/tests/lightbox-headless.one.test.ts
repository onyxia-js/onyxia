import { expect, open, test } from 'one/test'

test('headless zoom state updates without continuous React motion', async () => {
  const app = await open('/lightbox-headless')
  await app.clock.settle()
  await expect(app.getByRole('button', { name: 'Image fits' })).toExist()
  await app.getByRole('button', { name: 'Zoom in' }).tap()
  await app.clock.settle()
  await expect(app.getByRole('button', { name: 'Reset enlarged image' })).toExist()
  await app.getByRole('button', { name: 'Reset enlarged image' }).tap()
  await app.clock.settle()
  await expect(app.getByRole('button', { name: 'Image fits' })).toExist()
}, { targets: ['headless'] })
