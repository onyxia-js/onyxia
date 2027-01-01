import { expect, open, test } from 'one/test'

test(
  'selecting a sample session updates the project bar and log source',
  async () => {
    const app = await open('/')

    await expect(app.getByText('Preview')).toExist()
    await app.getByRole('tab', { name: 'Sessions' }).tap()
    await app.getByRole('button', { name: 'One Sandbox iOS' }).tap()
    await expect(app.getByRole('button', { name: 'App session, iOS One Sandbox' })).toExist()
    await app.getByRole('tab', { name: 'Logs' }).tap()
    await expect(app.getByText('[app] Started One Sandbox on iOS')).toExist()
  },
  { targets: ['web'] },
)
