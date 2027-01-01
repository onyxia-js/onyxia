import { expect, open, test } from 'one/test'

const path = '/devtools-host'

test(
  'Gallery sends the selected file and bytes to the save dialog and handles cancellation',
  async () => {
    const app = await open({
      path,
      fetch: {
        'https://gallery.invalid/': {
          body: JSON.stringify({
            project: 'Example',
            entries: [
              {
                id: 'home',
                title: 'Home',
                group: 'Screens',
                media: 'home.png',
                kind: 'shot',
                output: 'home.png',
                source: 'app.tsx',
                platform: 'web',
                appearance: 'light',
                status: 'ready',
                updated: 1,
              },
            ],
          }),
        },
        'https://gallery.invalid/home.png': { body: 'PNG' },
      },
    })

    const button = (name: string) => app.getByRole('button', { name })

    await button('Catalog').tap()
    await app.clock.settle()
    await button('Home').tap()
    await button('Export').tap()
    await app.clock.settle()
    await expect(app.getByTestId('receipt')).toHaveText('home.png 80,78,71')
    await expect(app.getByText('Export cancelled.')).toExist()
    await button('Export').tap()
    await app.clock.settle()
    await expect(app.getByText('Exported')).toExist()
  },
  { targets: ['headless'] },
)

test(
  'empty component window can be pinned and unpinned',
  async () => {
    const app = await open({ path, width: 1160, height: 740 })

    await app.getByText('Empty previews').tap()
    await expect(app.getByText('Add a .preview.tsx file to get started.')).toExist()

    const pin = app.getByRole('button', { name: 'Keep on top' })

    await pin.tap()
    await expect(app.getByTestId('window-level')).toHaveText('floating')
    await pin.tap()
    await expect(app.getByTestId('window-level')).toHaveText('normal')
  },
  { targets: ['headless'] },
)

test(
  'preview recovers from a missing example and requests the selected source',
  async () => {
    const app = await open({
      path,
      width: 1160,
      height: 740,
      fetch: {
        'https://preview.invalid/?source=components%2FWorking.preview.tsx': { status: 204 },
      },
    })

    const button = (name: string) => app.getByRole('button', { name })

    await button('Examples').tap()
    await app.clock.settle()
    await expect(app.getByRole('alert')).toHaveText('Error: Missing Removed')
    await button('Open source').tap()
    await app.clock.settle()
    await expect(app.getByText('Cannot open source')).toExist()
    await button('Working').tap()
    await app.clock.settle()
    await expect(app.getByRole('alert')).toHaveCount(0)
    await button('Open source').tap()
    await app.clock.settle()
    await expect(app.getByText('Cannot open source')).toHaveCount(0)
  },
  { targets: ['headless'] },
)

test(
  'a preview with more than two choices edits and reverts the chosen option',
  async () => {
    const app = await open({ path: path + '?inputs', width: 1160, height: 740 })
    const button = (name: string) => app.getByRole('button', { name })

    await button('Examples').tap()
    await button('Working').tap()
    await app.clock.settle()
    await expect(app.getByRole('combobox', { name: 'size' })).toExist()
    await button('Select last option').tap()
    await expect(app.getByText('Size large')).toExist()
    await button('Revert size').tap()
    await expect(app.getByText('Size medium')).toExist()
  },
  { targets: ['web'] },
)
