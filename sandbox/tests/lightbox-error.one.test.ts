import { expect, open, test } from 'one/test'

test('reports a failed image and retries without closing', async () => {
  const app = await open('/lightbox-error')
  await app.getByRole('button', { name: 'Open broken image' }).tap()
  await app.clock.settle()
  await expect(app.getByRole('button', { name: 'Reintentar' })).toExist()
  await expect(app.getByRole('alert', { name: 'No se pudo cargar.' })).toExist()
  await expect(app.getByTestId('errors')).toHaveText('1')
  await app.getByRole('button', { name: 'Reintentar' }).tap()
  await app.clock.settle()
  await expect(app.getByTestId('errors')).toHaveText('2')
  await expect(app.getByRole('dialog', { name: 'Media viewer' })).toExist()
}, { targets: ['headless', 'ios'] })


test('an empty image source reports failure and can be retried', async () => {
  const app = await open('/lightbox-error')
  await app.getByRole('button', { name: 'Open empty image' }).tap()
  await app.clock.settle()
  await expect(app.getByRole('alert', { name: 'No se pudo cargar.' })).toExist()
  await expect(app.getByTestId('errors')).toHaveText('1')
  await app.getByRole('button', { name: 'Reintentar' }).tap()
  await app.clock.settle()
  await expect(app.getByTestId('errors')).toHaveText('2')
}, { targets: ['headless', 'ios'] })
