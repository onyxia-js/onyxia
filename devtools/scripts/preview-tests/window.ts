import { expect, open, test } from 'one/test'

test(
  'comparison isolates props, tweaks and state and resets each example',
  async () => {
    const app = await open({ path: '/', width: 1160, height: 760 })

    await app.clock.settle()
    await expect(app.getByText('Count 0')).toHaveCount(1)
    await expect(app.getByRole('button', { name: 'Inspect Primary' })).toHaveCount(0)
    await expect(app.getByText('components')).toHaveCount(0)
    await expect(app.getByText('macOS')).toHaveCount(0)
    await expect(app.getByTestId('preview-heading-props')).toExist()
    await expect(app.getByTestId('preview-heading-logs')).toHaveCount(0)
    await app.getByTestId('preview-field-start').fill('2')
    await app.getByTestId('preview-field-Step').fill('3')
    await app.getByText('Counter · Compare').tap()
    await app.clock.settle()
    await expect(app.getByText('Count 42')).toHaveCount(1)
    await expect(app.getByTestId('preview-field-Step')).toHaveCount(1)
    await app.getByText('Count 2').tap()
    await app.clock.settle()
    await expect(app.getByText('Count 5')).toHaveCount(1)
    await expect(app.getByText('Count 42')).toHaveCount(1)
    await app.getByText('Count 42').tap()
    await app.clock.settle()
    await expect(app.getByText('Count 43')).toHaveCount(1)
    await expect(app.getByText('Counter / Interactive')).toHaveCount(1)
    await expect(app.getByTestId('preview-heading-props')).toHaveCount(0)
    await expect(app.getByTestId('preview-heading-logs')).toExist()
    await expect(app.getByTestId('preview-field-start')).toHaveCount(0)
    await app.getByTestId('preview-field-Step').fill('2')
    await app.clock.settle()
    await app.getByText('Increment').tap()
    await app.clock.settle()
    await expect(app.getByText('Count 45')).toHaveCount(1)
    await app.getByRole('button', { name: 'Clear logs' }).tap()
    await app.clock.settle()
    await expect(app.getByTestId('preview-heading-logs')).toHaveCount(0)
    await expect(app.getByText('Count 45')).toHaveCount(1)
    await app.getByRole('button', { name: 'Inspect Primary' }).tap()
    await app.clock.settle()
    await expect(app.getByText('Incremented by 3')).toExist()
    await expect(app.getByText('Counter / Primary')).toHaveCount(1)
    await app.getByRole('button', { name: 'Revert start' }).tap()
    await app.getByRole('button', { name: 'Dark' }).tap()
    await app.clock.settle()
    await expect(app.getByText('Count 3')).toHaveCount(1)
    await expect(app.getByText('Count 45')).toHaveCount(1)
    await app.getByRole('button', { name: 'Reset Primary' }).tap()
    await app.clock.settle()
    await expect(app.getByText('Count 0')).toHaveCount(1)
    await expect(app.getByText('Count 45')).toHaveCount(1)
    await expect(app.getByText('Counter / Primary')).toHaveCount(1)
    await app.getByRole('button', { name: 'Increment' }).tap()
    await app.clock.settle()
    await expect(app.getByText('Count 1')).toHaveCount(1)
    await app.getByRole('button', { name: 'Reset all' }).tap()
    await app.clock.settle()
    await expect(app.getByText('Count 0')).toHaveCount(1)
    await expect(app.getByText('Count 42')).toHaveCount(1)
    await app.getByText('SaveButton · Compare').tap()
    await app.clock.settle()
    await expect(
      app.getByRole('button', { name: 'Save changes and return to workspace' }),
    ).toHaveCount(1)

    await expect(app.getByTestId('preview-heading-tweaks')).toHaveCount(0)
    await expect(app.getByTestId('preview-heading-actions')).toHaveCount(0)
    await expect(app.getByText('No CSS calls captured')).toHaveCount(0)
  },
  { targets: ['headless', 'web'] },
)

test(
  'macOS opens the component window and mounts the comparison',
  async () => {
    const app = await open('/')

    await expect(app.getByRole('window', { name: 'Component Previews' })).toExist()
    await expect(app.getByRole('button', { name: 'Keep on top' })).toExist()
    await expect(app.getByText('Count 0')).toExist()
    await app.getByText('Counter · Compare').tap()
    await app.clock.settle()
    await expect(app.getByText('Count 42')).toExist()
    await app.getByText('Count 42').tap()
    await app.clock.settle()
    await expect(app.getByText('Counter / Interactive')).toExist()
    await expect(app.getByText('Count 43')).toExist()
    await app.getByRole('button', { name: 'Dark' }).tap()
    await app.clock.settle()
    await expect(app.getByText('Count 43')).toExist()
    await app.getByRole('textbox', { name: 'Search' }).fill('missing')
    await expect(app.getByText('No matching previews')).toExist()
    await app.getByRole('button', { name: 'Clear search' }).tap()
    await expect(app.getByText('Counter · Compare')).toExist()
    await expect(app.getByText('Count 43')).toExist()
    await app.getByRole('button', { name: 'Reset Interactive' }).tap()
    await app.clock.settle()
    await expect(app.getByText('Count 42')).toExist()
    await app.getByText('Count 42').tap()
    await app.clock.settle()
    await expect(app.getByText('Count 43')).toExist()
    await app.getByRole('button', { name: 'Reload' }).tap()
    for (let i = 0; i < 50 && !(await app.getByText('Count 42').count()); i++) {
      await app.clock.advance(100)
    }

    await expect(app.getByText('Count 42')).toExist()
    await expect(app.getByText('Reload failed')).toHaveCount(0)
  },
  { targets: ['macos'] },
)

test(
  'search filters examples without resetting the canvas, and string props revert',
  async () => {
    const app = await open({ path: '/', width: 840, height: 480 })
    const search = app.getByRole('textbox', { name: 'Search' })

    await app.clock.settle()
    await app.getByText('Count 0').tap()
    await search.fill('unmatched')
    await expect(app.getByText('No matching previews')).toExist()
    await expect(app.getByText('Count 1')).toExist()
    await app.getByRole('button', { name: 'Clear search' }).tap()
    await expect(app.getByText('Counter · Compare')).toExist()
    await expect(app.getByText('Count 1')).toExist()
    await search.fill('  LONG label  ')
    await expect(app.getByText('Counter · Compare')).toHaveCount(0)
    await app.getByRole('button', { name: 'Long Label' }).tap()
    await app.clock.settle()
    await expect(app.getByText('SaveButton / Long Label')).toExist()
    await expect(app.getByText('components/SaveButton.preview.tsx:14')).toExist()

    const variant = app.getByTestId('choice-trigger-variant')

    await expect(variant).toHaveText('secondary')
    await variant.tap()
    await app.getByRole('option', { name: 'primary' }).tap()
    await expect(variant).toHaveText('primary')
    await app.getByRole('switch', { name: 'disabled' }).tap()
    await app.getByRole('button', { name: 'Revert disabled' }).tap()
    await app.getByRole('button', { name: 'Revert variant' }).tap()
    await expect(variant).toHaveText('secondary')

    const children = app.getByRole('textbox', { name: 'children' })

    await children.fill('Publish\nand return')

    const rendered = await app.getByTestId('components/SaveButton#LongLabel').text()

    expect(rendered.replace(/\s+/g, ' ').includes('Publish and return')).toBe(true)
    await children.fill('Publish')
    await app.getByRole('button', { name: 'Publish' }).tap()
    await app.clock.settle()
    await expect(app.getByText('Preview saved')).toExist()
    await app.getByRole('button', { name: 'Revert children' }).tap()
    await expect(
      app.getByRole('button', { name: 'Save changes and return to workspace' }),
    ).toExist()

    await search.fill('')
    await expect(app.getByText('Counter · Compare')).toExist()
  },
  { targets: ['headless', 'web'] },
)

test(
  'single preview tracks recorded CSS classes as tone changes and reverts',
  async () => {
    const app = await open({ path: '/', width: 840, height: 480 })

    await app.clock.settle()

    const styleCall = app.getByTestId('preview-style-call')

    const classes = app.getByRole('button', { name: 'Classes at Counter.preview.tsx' })
    const collapsed = await styleCall.text()

    expect(collapsed.includes('styles.blue')).toBe(true)
    await classes.tap()
    expect((await styleCall.text()).length > collapsed.length).toBe(true)
    await expect(app.getByRole('button', { name: 'Copy classes at Counter.preview.tsx' })).toExist()
    await classes.tap()
    expect(await styleCall.text()).toBe(collapsed)
    await app.getByRole('button', { name: 'tone red' }).tap()
    await app.clock.settle()
    expect((await styleCall.text()).includes('styles.red')).toBe(true)
    await app.getByRole('button', { name: 'Revert tone' }).tap()
    await app.clock.settle()
    expect((await styleCall.text()).includes('styles.blue')).toBe(true)
  },
  { targets: ['headless', 'web'] },
)

test(
  'disabled actions, bounded tweaks and failed host requests preserve edits',
  async () => {
    const app = await open({ path: '/', width: 840, height: 480 })

    await app.clock.settle()
    await app.getByRole('switch', { name: 'disabled' }).tap()
    await app.clock.settle()
    await expect(app.getByTestId('preview-heading-actions')).toHaveCount(0)
    await expect(app.getByRole('button', { name: 'Increment' })).toHaveCount(0)
    await app.getByRole('button', { name: 'Revert disabled' }).tap()
    await app.clock.settle()
    await app.getByTestId('preview-field-Step').fill('20')
    await app.clock.settle()
    await app.getByRole('button', { name: 'Increment' }).tap()
    await app.clock.settle()
    await expect(app.getByText('Count 10')).toExist()
    await expect(app.getByText('Incremented by 10')).toExist()
    await app.getByRole('button', { name: 'Revert Step' }).tap()
    await app.clock.settle()
    await app.getByRole('button', { name: 'Increment' }).tap()
    await app.clock.settle()
    await expect(app.getByText('Count 11')).toExist()
    // Headless runs reject requests without stubs, keeping this away from the host editor.
    await app.getByRole('button', { name: 'Open source' }).tap()
    await app.clock.settle()
    await expect(app.getByText('Cannot open source')).toExist()
    await app.getByRole('button', { name: 'Reload' }).tap()
    await app.clock.settle()
    await expect(app.getByText('Reload failed')).toExist()
    await expect(app.getByText('Count 11')).toExist()
  },
  { targets: ['headless'] },
)

test(
  'custom frame sizes and appearance follow all examples while commands stay in single mode',
  async () => {
    const app = await open({ path: '/', width: 1160, height: 760 })
    const frame = (name: string) => app.getByRole('group', { name })

    await app.clock.settle()
    await expect(frame('Primary, 480 by 320, light')).toExist()
    await app.getByRole('button', { name: 'Interactive' }).tap()
    await app.clock.settle()
    await app.getByRole('button', { name: 'Double starting value' }).tap()
    await app.clock.settle()
    await expect(app.getByText('Count 84')).toExist()
    await expect(app.getByText('Double starting value · succeeded')).toExist()
    await app.getByText('Counter · Compare').tap()
    await app.clock.settle()
    await expect(frame('Primary, 300 by 320, light')).toExist()
    await expect(app.getByText('Double starting value')).toHaveCount(0)
    await expect(app.getByText('Styles · window')).toHaveCount(0)
    await app.getByRole('spinbutton', { name: 'Width' }).fill('212')
    await app.getByRole('spinbutton', { name: 'Height' }).fill('156')
    await app.getByRole('button', { name: 'Dark' }).tap()
    await app.clock.settle()
    for (const name of ['Primary', 'Interactive', 'Disabled']) {
      await expect(frame(name + ', 212 by 156, dark')).toExist()
    }

    await app.getByRole('button', { name: 'Light' }).tap()
    await app.getByRole('button', { name: 'Inspect Disabled' }).tap()
    await app.clock.settle()
    await expect(frame('Disabled, 212 by 156, light')).toExist()
    await expect(app.getByText('Counter / Disabled')).toExist()
    await expect(app.getByTestId('preview-heading-logs')).toHaveCount(0)
    await expect(app.getByText('No messages')).toHaveCount(0)
    await expect(app.getByText('No actions')).toHaveCount(0)
    await expect(app.getByTestId('preview-heading-actions')).toHaveCount(0)
    await expect(app.getByRole('button', { name: 'Increment' })).toHaveCount(0)
    await app.getByRole('button', { name: 'Inspect Interactive' }).tap()
    await app.clock.settle()
    await expect(app.getByText('Double starting value · succeeded')).toExist()
    await expect(app.getByText('Count 84')).toExist()
  },
  { targets: ['headless', 'web'] },
)

test(
  'Fit width adapts large frames, restores custom dimensions and preserves live state',
  async () => {
    const app = await open({ path: '/', width: 840, height: 480 })
    const fit = app.getByRole('button', { name: 'Fit width' })
    const width = app.getByRole('spinbutton', { name: 'Width' })
    const frame = (size: number) =>
      app.getByRole('group', { name: 'Primary, ' + size + ' by 320, light' })

    await app.clock.settle()
    await expect(frame(322)).toExist()
    await app.getByText('Count 0').tap()
    await fit.tap()
    await app.clock.settle()
    await expect(frame(480)).toExist()
    await fit.tap()
    await app.clock.settle()
    await expect(frame(322)).toExist()
    await app.getByText('Count 1').tap()
    await expect(app.getByText('Count 2')).toExist()
    await app.getByText('Counter · Compare').tap()
    await expect(frame(300)).toExist()
    await width.fill('560')
    await expect(frame(560)).toExist()
    await fit.tap()
    await app.clock.settle()
    await expect(frame(322)).toExist()
    await app.getByRole('button', { name: 'Inspect Interactive' }).tap()
    await expect(app.getByText('Counter / Interactive')).toExist()
    await fit.tap()
    await expect(frame(560)).toExist()
    await expect(app.getByText('Count 2')).toExist()
  },
  { targets: ['web'] },
)

test(
  'macOS keeps fitted controls clickable and restores the requested width',
  async () => {
    const app = await open('/')
    const fit = app.getByRole('button', { name: 'Fit width' })
    const width = app.getByRole('textbox', { name: 'Width' })

    await expect(app.getByText('Count 0')).toExist()
    await width.fill('960')
    await fit.tap()
    await app.clock.settle()

    const fitted = Number(await width.text())

    expect(fitted > 0 && fitted < 960).toBe(true)
    await app.getByText('Count 0').tap()
    await app.clock.settle()
    await expect(app.getByText('Count 1')).toExist()
    await fit.tap()
    await app.clock.settle()
    await expect(width).toHaveText('960')
    await expect(app.getByText('Count 1')).toExist()
  },
  { targets: ['macos'] },
)

test(
  'preview commands validate arguments, explain blocked actions and recover when ready',
  async () => {
    const app = await open('/')
    const button = (name: string) => app.getByRole('button', { name })
    const args = app.getByRole('textbox', { name: 'start' })
    const blocked = app.getByText('Set a nonzero starting value first.')

    await button('Interactive').tap()
    await app.clock.settle()
    await button('Configure Set starting value').tap()
    await button('Run Set starting value').tap()
    await expect(app.getByText('Enter a value for start.')).toExist()
    await args.fill('7.5')
    await button('Run Set starting value').tap()
    await app.clock.settle()
    await expect(app.getByText('Enter a whole number.')).toExist()
    await args.fill('7')
    await expect(app.getByText('Enter a whole number.')).toHaveCount(0)
    await button('Cancel').tap()
    await expect(args).toHaveCount(0)
    await expect(app.getByText('Count 42')).toExist()

    await button('Configure Set starting value').tap()
    await args.fill('0')
    await button('Run Set starting value').tap()
    await app.clock.settle()
    await expect(app.getByText('Count 0')).toExist()
    await expect(blocked).toExist()
    await button('Configure Set starting value').tap()
    await args.fill('7')
    await button('Run Set starting value').tap()
    await app.clock.settle()
    await expect(blocked).toHaveCount(0)
    await button('Double starting value').tap()
    await app.clock.settle()
    await expect(app.getByText('Count 14')).toExist()
  },
  { targets: ['headless', 'web', 'macos'] },
)

test(
  'component search accepts the source path, export name and words in any order',
  async () => {
    const app = await open({ path: '/', width: 840, height: 480 })
    const search = app.getByRole('textbox', { name: 'Search' })
    const button = (name: string) => app.getByRole('button', { name })

    await app.clock.settle()
    await app.getByText('Count 0').tap()
    await search.fill('components/SaveButton.preview.tsx')
    await expect(button('SaveButton · Compare')).toExist()
    await expect(button('Counter · Compare')).toHaveCount(0)
    await search.fill('components/SaveButton.preview.tsx:14')
    await expect(button('Long Label')).toExist()
    await expect(button('Primary')).toHaveCount(0)
    await search.fill('LongLabel')
    await expect(button('Long Label')).toExist()
    await expect(button('Disabled')).toHaveCount(0)
    await search.fill('LABEL   Save button')
    await expect(button('Long Label')).toExist()
    await expect(button('Primary')).toHaveCount(0)
    await expect(app.getByText('Count 1')).toExist()
  },
  { targets: ['headless', 'web'] },
)

test(
  'preview styles follow the mounted example after navigation and comparison',
  async () => {
    const app = await open({ path: '/', width: 840, height: 480 })
    const button = (name: string) => app.getByRole('button', { name })
    const call = app.getByTestId('preview-style-call')

    await app.clock.settle()
    expect((await call.text()).includes('styles.blue')).toBe(true)
    await button('Long Label').tap()
    await app.clock.settle()
    await expect(call).toHaveCount(0)
    await button('Counter · Compare').tap()
    await app.clock.settle()
    await app.getByText('Count 0').tap()
    await expect(call).toHaveCount(0)
    await app.getByRole('textbox', { name: 'Search' }).fill('Counter')
    await button('Primary').tap()
    await app.clock.settle()
    await expect(app.getByText('Count 1')).toExist()
    await expect(button('Inspect Primary')).toHaveCount(0)
    await expect(app.getByText('styles.counter + styles.red')).toHaveCount(0)
    await button('tone red').tap()
    await app.clock.settle()
    expect((await call.text()).includes('styles.red')).toBe(true)
    await button('Revert tone').tap()
    await app.clock.settle()
    expect((await call.text()).includes('styles.blue')).toBe(true)
    await expect(app.getByText('Count 1')).toExist()
  },
  { targets: ['headless', 'web'] },
)
