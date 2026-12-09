import { expect, open, test } from 'one/test'

test('rich text exposes HTML and supports formatting and undo through app-owned controls', async () => {
  const app = await open('/richtext')
  await expect(app.getByRole('textbox', { name: 'Document' })).toExist()
  await app.getByRole('button', { name: 'Heading' }).tap()
  await app.getByText('Document HTML').tap()
  await expect(app.getByTestId('document-html')).toHaveText(
    '<h2>Select a word and try <strong>formatting</strong> it.</h2>',
  )
  await app.getByRole('button', { name: 'Undo' }).tap()
  await expect(app.getByTestId('document-html')).toHaveText(
    '<p>Select a word and try <strong>formatting</strong> it.</p>',
  )
}, { targets: ['web'] })
