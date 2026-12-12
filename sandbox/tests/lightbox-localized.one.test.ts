import { expect, open, test } from 'one/test'

test('localizes controls and exposes a rich caption', async () => {
  const app = await open('/lightbox-localized')
  await app.getByRole('button', { name: 'Abrir' }).tap()
  await expect(app.getByRole('dialog', { name: 'Galería' })).toExist()
  await expect(app.getByRole('button', { name: 'Mostrar Cuadrícula' })).toExist()
  await expect(app.getByRole('link', { name: 'Autora' })).toExist()
  await app.getByRole('button', { name: 'Siguiente' }).tap()
  await app.clock.settle()
  await expect(app.getByRole('alert')).toHaveCount(0)
  await expect(app.getByRole('image', { name: 'Segunda cuadrícula' })).toExist()
  await app.getByRole('button', { name: 'Cerrar' }).tap()
  await app.clock.settle()
  await expect(app.getByRole('dialog', { name: 'Galería' })).toHaveCount(0)
}, { targets: ['headless', 'ios'] })
