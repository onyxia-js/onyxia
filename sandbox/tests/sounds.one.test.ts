import { expect, open, test } from 'one/test'

test('loads and plays overlapping sound effects', async () => {
  const app = await open('/sounds')
  const ready = app.getByText('Sound ready')
  for (let attempt = 0; attempt < 100 && (await ready.count()) === 0; attempt++) {
    await new Promise<void>((resolve) => setTimeout(resolve, 100))
  }
  await expect(ready).toExist()
  await app.getByRole('button', { name: 'Play sounds' }).tap()
  const started = app.getByText('Sounds started')
  for (let attempt = 0; attempt < 100 && (await started.count()) === 0; attempt++) {
    await new Promise<void>((resolve) => setTimeout(resolve, 100))
  }
  await expect(started).toExist()
}, { targets: ['web', 'ios', 'android', 'macos', 'linux'] })
