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

test('stacked bar activation identifies the original series and value', async () => {
  const app = await open('/chart-series')
  const stack = app.getByRole('button', { name: 'Stack bars' })
  for (let attempt = 0; attempt < 10 && (await stack.count()) === 0; attempt++) {
    await app.clock.advance(100)
  }
  await stack.tap()
  await expect(app.getByRole('button', { name: 'Group bars' })).toExist()
  await app.getByRole('button', { name: 'Actual, Feb: -4' }).tap()
  await app.clock.settle()
  const status = app.getByRole('status')
  if (await status.count()) {
    await expect(status).toHaveText('Selected Actual, Feb: -4')
  } else {
    await expect(app.getByText('Selected Actual, Feb: -4')).toExist()
  }
})

test('each plot kind exposes values for accessible activation', async () => {
  const app = await open('/chart-plots')
  const details = app.getByRole('button', { name: 'Chart data' })
  for (let attempt = 0; attempt < 10 && (await details.count()) === 0; attempt++) {
    await app.clock.advance(100)
  }
  for (const kind of ['line', 'area', 'scatter', 'pie']) {
    await app.getByRole('button', { name: kind }).tap()
    await details.tap()
    const value = app.getByRole('button', { name: 'Visits, 2: 12' })
    await expect(value).toExist()
    await value.tap()
    const status = app.getByRole('status')
    if (await status.count()) {
      await expect(status).toHaveText('Selected day 2: 12')
    } else {
      await expect(app.getByText('Selected day 2: 12')).toExist()
    }
    await details.tap()
  }
})
