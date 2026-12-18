import { expect, open, test } from 'one/test'

test('the sandbox loads the published workspace and styles panels', async () => {
  const app = await open('/devtools-preview')
  for (const name of ['Tweaks', 'Actions', 'Sessions', 'Logs', 'Styles']) {
    await expect(app.getByRole('tab', { name })).toExist()
  }
})
