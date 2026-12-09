import { expect, open, test } from 'one/test'

test('the counter increments', async () => {
  const app = await open('/smooth-corners')
  await app.getByRole('button', { name: 'Count 0' }).tap()
  await expect(app.getByRole('button', { name: 'Count 1' })).toExist()
})

test('smooth corners clip the hit area and follow the button size', async () => {
  const app = await open('/smooth-corners')
  const first = app.getByRole('button', { name: 'Count 0' })
  const corner = { locator: first, x: 2, y: 2 }
  await app.clock.advance(100)
  await app.touch([
    { phase: 'down', atMs: 0, point: corner },
    { phase: 'up', atMs: 40, point: corner },
  ])
  await expect(first).toExist()

  await first.tap()
  const second = app.getByRole('button', { name: 'Count 1' })
  await app.clock.advance(100)
  const expandedEdge = { locator: second, x: 148, y: 28 }
  await app.touch([
    { phase: 'down', atMs: 0, point: expandedEdge },
    { phase: 'up', atMs: 40, point: expandedEdge },
  ])
  await expect(app.getByRole('button', { name: 'Count 2' })).toExist()
}, { targets: ['headless', 'ios'] })
